/**
 * Headless driver for the real `WinghoundEngine` (not the hand-written `simulateStage` copy in
 * `playtest.ts`). Stubs the few DOM APIs the engine touches, steps `requestAnimationFrame` by hand
 * and folds everything observable into a digest, so a refactor can be checked for exact parity.
 */
import { createHash } from 'node:crypto';
import { soundEngine } from '../../src/game/audio';
import {
  ALL_BOUNTY_VARIANTS,
  ALL_BOUNTY_MUTATOR_IDS,
  computeBountyScalingForFrontier,
  createBountyContract,
  getContractScalingFrontier,
} from '../../src/game/bounties';
import {
  buildDevBTierKitForAct,
  buildDevBTierKitForDarkDepth,
  buildDevBTierKitForEndgameLevel,
  type DevBTierKit,
  getEndlessDarkStageConfig,
  getEternalLightStageConfig,
  getStageById,
  getStageConfig,
  type StageConfig,
} from '../../src/game/campaign';
import { createModuleItem, MODULE_BLUEPRINTS } from '../../src/game/catalog';
import { compileCastPlan } from '../../src/game/chainCompiler';
import { compileDefenseProfile } from '../../src/game/defenseCompiler';
import { WinghoundEngine } from '../../src/game/engine';
import type { EngineCallbacks, EngineWorldState } from '../../src/game/engineState';
import { compileMawUpgrades, createInitialMawProgress } from '../../src/game/mawUpgrades';
import type { CastPlan, WeaponItem } from '../../src/game/types';
import { installSeededRandom } from './scenarios';

const FRAME_MS = 1000 / 60;
/** How often the full world state is folded into the digest. */
const WORLD_HASH_INTERVAL = 90;

type Listener = (e: Record<string, unknown>) => void;

/** A canvas 2D context where every method is a no-op and every property is writable. */
function createStubContext(): CanvasRenderingContext2D {
  const noop = () => undefined;
  const gradient = { addColorStop: noop };
  const target: Record<string, unknown> = {
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    createConicGradient: () => gradient,
    createPattern: () => null,
    measureText: (text: string) => ({ width: text.length * 7 }),
    getImageData: (_x: number, _y: number, w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4),
    }),
  };
  return new Proxy(target, {
    get: (t, key) => (key in t ? t[key as string] : noop),
  }) as unknown as CanvasRenderingContext2D;
}

export function createStubCanvas() {
  const ctx = createStubContext();
  return {
    width: 1280,
    height: 720,
    style: {} as Record<string, string>,
    parentElement: { clientWidth: 1280, clientHeight: 720 },
    getContext: () => ctx,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
  };
}

export interface StubDom {
  /** Runs the pending animation frame `FRAME_MS` later. */
  step(): void;
  emit(type: string, event: Record<string, unknown>): void;
  restore(): void;
}

export function installStubDom(): StubDom {
  const g = globalThis as unknown as Record<string, unknown>;
  const listeners = new Map<string, Set<Listener>>();
  let now = 0;
  let pending: ((ts: number) => void) | null = null;
  const stubs: Record<string, unknown> = {
    window: {
      innerWidth: 1280,
      innerHeight: 720,
      devicePixelRatio: 1,
      addEventListener: (type: string, fn: Listener) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(fn);
      },
      removeEventListener: (type: string, fn: Listener) => listeners.get(type)?.delete(fn),
    },
    document: { createElement: createStubCanvas },
    // Sprites never finish loading, so the engine draws its baked fallbacks.
    Image: class {},
    performance: { now: () => now },
    requestAnimationFrame: (fn: (ts: number) => void) => {
      pending = fn;
      return 1;
    },
    cancelAnimationFrame: () => {
      pending = null;
    },
  };
  const saved = Object.keys(stubs).map(
    (key) => [key, Object.getOwnPropertyDescriptor(g, key)] as const
  );
  for (const [key, value] of Object.entries(stubs)) {
    Object.defineProperty(g, key, { value, configurable: true, writable: true });
  }
  return {
    step() {
      now += FRAME_MS;
      const fn = pending;
      pending = null;
      fn?.(now);
    },
    emit(type, event) {
      listeners.get(type)?.forEach((fn) => fn({ preventDefault: () => undefined, ...event }));
    },
    restore() {
      for (const [key, descriptor] of saved) {
        if (descriptor) Object.defineProperty(g, key, descriptor);
        else delete g[key];
      }
    },
  };
}

/** Stable JSON: keeps Sets, Maps and non-finite numbers, and skips inactive pool entries. */
function serializeState(value: unknown): string {
  return JSON.stringify(value, (key, v: unknown) => {
    if (key === 'fpsSmoothed') return undefined;
    // Item ids embed a process-wide counter (`cube_shield_103_71md`).
    if (key === 'id' && typeof v === 'string') return v.replace(/_\d+_/, '_#_');
    if (v instanceof Set) return { set: [...v] };
    if (v instanceof Map) return { map: [...v] };
    if (typeof v === 'number' && !Number.isFinite(v)) return String(v);
    if (Array.isArray(v) && v.length > 200) {
      return v.filter((x) => !(x && typeof x === 'object' && 'active' in x && !x.active));
    }
    return v;
  });
}

export interface EngineTraceCase {
  id: string;
  kit: DevBTierKit;
  start: (engine: WinghoundEngine, plan: CastPlan, kit: DevBTierKit) => void;
  /** Refill the pilot and bleed enemies so the run reaches boss phases, loot and stage clears. */
  immortal: boolean;
  /** Run mid-stage; used for sandbox phase jumps. */
  onFrame?: (engine: WinghoundEngine, frame: number) => void;
}

export interface EngineTraceResult {
  id: string;
  /** Digest after each `WORLD_HASH_INTERVAL` frames; the first mismatch locates a divergence. */
  checkpoints: string[];
  frameErrors: string[];
  events: Record<string, number>;
  kills: number;
  maxWave: number;
  playerFinite: boolean;
}

const ids = (kind: string) =>
  Object.keys(MODULE_BLUEPRINTS).filter((id) => MODULE_BLUEPRINTS[id].kind === kind);

/** Rotates through every projectile, trigger and modifier so ordnance code gets exercised. */
function buildRotatingPlan(weapon: WeaponItem, turn: number, itemLevel: number): CastPlan {
  const pick = (list: string[], offset: number) => list[(turn + offset) % list.length];
  const projectiles = ids('projectile');
  const chain = [
    pick(ids('modifier'), 0),
    pick(projectiles, 0),
    pick(ids('trigger'), 0),
    pick(projectiles, 7),
    pick(ids('trigger'), 3),
    pick(projectiles, 13),
  ];
  return compileCastPlan(
    weapon,
    Object.fromEntries(chain.map((id, i) => [i, createModuleItem(id, 'ace', false, itemLevel)]))
  );
}

/** Wears enemies down to a sliver over ~6s; the kill itself always comes from a real hit. */
function bleedEnemies(world: EngineWorldState): void {
  for (const e of world.enemies) {
    e.hp = Math.min(e.hp, Math.max(1, e.hp - e.maxHp * 0.016));
    e.armor = Math.max(0, e.armor - e.maxArmor * 0.016);
  }
}

export function runEngineTrace(
  spec: EngineTraceCase,
  options: { seed: number; frames: number }
): EngineTraceResult {
  const dom = installStubDom();
  const restoreRandom = installSeededRandom(options.seed);
  const originalConsoleError = console.error;
  const hash = createHash('sha256');
  const checkpoints: string[] = [];
  const frameErrors: string[] = [];
  const events: Record<string, number> = {};

  const record = (name: string, args: unknown[]) => {
    events[name] = (events[name] ?? 0) + 1;
    hash.update(`${name}:${serializeState(args)}`);
  };
  // Sounds are part of the observable behaviour: record every call the engine makes.
  const sound = soundEngine as unknown as Record<string, unknown>;
  const soundMethods = Object.getOwnPropertyNames(Object.getPrototypeOf(soundEngine)).filter(
    (name) => name.startsWith('play')
  );
  for (const name of soundMethods) {
    sound[name] = (...args: unknown[]) => record(name, args);
  }
  console.error = (...args: unknown[]) => {
    frameErrors.push(args.map((a) => (a instanceof Error ? a.stack : String(a))).join(' '));
  };

  let engine: WinghoundEngine | null = null;
  try {
    const callbacks = new Proxy(
      {},
      { get: (_t, name) => (...args: unknown[]) => record(String(name), args) }
    ) as EngineCallbacks;
    engine = new WinghoundEngine(
      createStubCanvas() as unknown as HTMLCanvasElement,
      callbacks
    );
    engine.setAutoAimEnabled(true);
    const world = (engine as unknown as { world: EngineWorldState }).world;
    const weapon =
      spec.kit.weapons.find((x) => x.id === spec.kit.equippedWeaponId) ?? spec.kit.weapons[0];
    spec.start(engine, compileCastPlan(weapon, spec.kit.openSlots), spec.kit);

    const keys = ['KeyW', 'KeyD', 'KeyS', 'KeyA'];
    let maxWave = 1;
    for (let frame = 1; frame <= options.frames; frame += 1) {
      if (frame % 40 === 0) {
        const turn = frame / 40;
        dom.emit('keyup', { code: keys[(turn - 1) % 4] });
        dom.emit('keydown', { code: keys[turn % 4] });
      }
      if (frame % 150 === 0) {
        engine.setCastPlan(buildRotatingPlan(weapon, options.seed + frame / 150, weapon.itemLevel));
      }
      if (spec.immortal) {
        world.player.hp = world.player.maxHp;
        if (frame % 6 === 0) bleedEnemies(world);
      }
      spec.onFrame?.(engine, frame);
      dom.step();
      maxWave = Math.max(maxWave, world.wave);
      if (world.awaitingBazaarWaveAdvance) engine.dismissBazaarAndAdvanceWave();
      if (world.awaitingMawBossDecision) engine.continueMawAfterBoss(world.mawBargainOffers[0]);

      // The next random number shifts if any roll was added, removed or reordered.
      hash.update(String(Math.random()));
      if (frame % WORLD_HASH_INTERVAL === 0) {
        hash.update(serializeState(world));
        checkpoints.push(hash.copy().digest('hex').slice(0, 16));
      }
    }
    hash.update(serializeState(engine.getRunStats(true)));
    checkpoints.push(hash.digest('hex').slice(0, 16));
    const p = world.player;
    return {
      id: spec.id,
      checkpoints,
      frameErrors,
      events,
      kills: world.kills,
      maxWave,
      playerFinite: [p.x, p.y, p.hp, p.shield].every(Number.isFinite),
    };
  } finally {
    engine?.destroy();
    console.error = originalConsoleError;
    for (const name of soundMethods) delete sound[name];
    restoreRandom();
    dom.restore();
  }
}

function stageCase(
  id: string,
  stage: StageConfig,
  kit: DevBTierKit,
  options: Parameters<WinghoundEngine['startStage']>[5] = {},
  extra: Partial<EngineTraceCase> = {}
): EngineTraceCase {
  return {
    id,
    kit,
    immortal: true,
    start: (engine, plan, k) => {
      const relics = k.equippedRelics.filter((r) => r !== null);
      engine.startStage(
        stage,
        plan,
        compileDefenseProfile(k.defenseGrid, relics),
        relics.map((r) => r.relicId),
        undefined,
        options
      );
    },
    ...extra,
  };
}

/** One case per game mode, bounty variant and sandbox boss. Call with a seeded RNG installed. */
export function buildEngineTraceCases(): EngineTraceCase[] {
  const cases: EngineTraceCase[] = [];

  for (const act of [1, 2, 3, 4]) {
    const kit = buildDevBTierKitForAct(act);
    cases.push(
      stageCase(`campaign-${act}-2`, getStageConfig(act, 2), kit),
      stageCase(`campaign-${act}-4-finale`, getStageConfig(act, 4), kit, {
        startAtFinaleWave: true,
        seenChatterIds: [],
      }),
      stageCase(
        `sandbox-act${act}-boss`,
        getStageConfig(act, 4),
        kit,
        { startAtFinaleWave: true, isSandboxRun: true, sandboxStartPhase: 1 },
        {
          onFrame: (engine, frame) => {
            if (frame === 300) engine.jumpSandboxBossPhase(2);
            if (frame === 600) engine.jumpSandboxBossPhase(3);
            if (frame === 900) engine.restartSandboxBoss();
          },
        }
      )
    );
  }
  cases.push(
    stageCase('campaign-1-1-mortal', getStageConfig(1, 1), buildDevBTierKitForAct(1), {}, {
      immortal: false,
    }),
    stageCase('dark-30-mortal', getEndlessDarkStageConfig(30), buildDevBTierKitForDarkDepth(5), {}, {
      immortal: false,
    })
  );

  for (const depth of [5, 18, 30, 45, 50]) {
    cases.push(
      stageCase(
        `dark-${depth}`,
        getEndlessDarkStageConfig(depth),
        buildDevBTierKitForDarkDepth(depth),
        { startAtFinaleWave: depth === 50 }
      )
    );
  }

  const endgameKit = buildDevBTierKitForEndgameLevel(130);
  const bonuses = compileMawUpgrades(createInitialMawProgress());
  for (const depth of [4, 5, 10, 13, 27]) {
    cases.push({
      id: `maw-${depth}`,
      kit: endgameKit,
      immortal: true,
      start: (engine, plan, kit) =>
        engine.startMawRun(depth, 2, plan, compileDefenseProfile(kit.defenseGrid, []), [], {
          bonuses,
          unlockedSpecialties: [],
          pendingBlueprintPriority: null,
          priorBestDepth: 0,
          priorVoidBreach: false,
          activeCatalysts: ['solar_prism'],
        }),
    });
  }

  for (const stageNum of [3, 5, 10]) {
    cases.push(
      stageCase(`light-${stageNum}`, getEternalLightStageConfig(stageNum, 2), endgameKit, {
        startAtFinaleWave: stageNum !== 3,
        lightRun: { stageNum, crown: 2, isFirstClear: true, priorHighestCrown: 2 },
      })
    );
  }

  const bountyStages = ['act1-2', 'act2-2', 'act3-2', 'dark-12'];
  const addBounty = (index: number, forced: Parameters<typeof createBountyContract>[2]) => {
    const forcedStageId = bountyStages[index % bountyStages.length];
    const contract = createBountyContract([forcedStageId], [], { forcedStageId, ...forced });
    if (!contract) throw new Error(`No bounty contract for ${JSON.stringify(forced)}`);
    const scaling = computeBountyScalingForFrontier(
      getContractScalingFrontier(contract.stageId, 12)
    );
    cases.push(
      stageCase(
        `bounty-${cases.length}-${contract.variant}-${contract.mutatorId}`,
        getStageById(contract.stageId),
        endgameKit,
        { activeBounty: { contract: { ...contract, id: 'trace', createdAt: 0 }, scaling } }
      )
    );
  };
  ALL_BOUNTY_VARIANTS.forEach((forcedVariant, i) => addBounty(i, { forcedVariant }));
  ALL_BOUNTY_MUTATOR_IDS.forEach((forcedMutatorId, i) =>
    addBounty(i + 1, { forcedVariant: 'standard', forcedMutatorId })
  );
  return cases;
}
