/**
 * Flies whole stages in the real `WinghoundEngine` with a human-like automated pilot: it reacts
 * late, misses some bullets, leads targets with a wobble and holds the arena objectives.
 *
 * Unlike the scenarios in `scenarios.ts`, enemies shoot back, so this measures survival.
 */
import { evaluateBuildForAct } from '../../src/game/balanceAnalyzer';
import {
  computeBountyScalingForFrontier,
  createBountyContract,
  getContractScalingFrontier,
} from '../../src/game/bounties';
import type { StageConfig } from '../../src/game/campaign';
import { getEndlessDarkStageConfig } from '../../src/game/campaign';
import { compileCastPlan } from '../../src/game/chainCompiler';
import { WinghoundEngine } from '../../src/game/engine';
import type { EngineCallbacks, EngineWorldState, EnemyUnit } from '../../src/game/engineState';
import type { BountyVariant, CastPlan } from '../../src/game/types';
import { isActBossKind } from '../../src/game/radioChatter';
import { createStubCanvas, installStubDom, type StubDom } from './headlessEngine';
import type { PilotLoadout } from './pilotLoadouts';
import { installSeededRandom } from './scenarios';

const DT = 1 / 60;
/** Flights still running after this long count as failed; real stages end in 1-4 minutes. */
const FLIGHT_CAP_SEC = 420;

/** Frames between steering decisions, and between changes of aiming error. */
const DECISION_FRAMES = 9;
const AIM_WOBBLE_FRAMES = 20;
/** How far off the pilot aims, as a share of the distance to the target (total width). */
const AIM_WOBBLE = 0.24;
/** The pilot sees bullets where they were this long ago. */
const REACTION_SEC = 0.25;
const BULLET_SIGHT_RANGE = 230;
/** Share of nearby bullets the pilot notices at all. */
const NOTICE_SHARE = 0.8;
const PLAYER_SPEED = 290;
const PREFERRED_RANGE = 250;

export interface FlightResult {
  outcome: 'clear' | 'death' | 'timeout';
  elapsedSec: number;
  wave: number;
  totalWaves: number;
  reachedFinalWave: boolean;
  bossSec: number;
  bossDamage: number;
  damageDealt: number;
  damageTaken: Record<string, number>;
  /** Time-averaged number of living enemies. */
  avgAlive: number;
  /** Non-boss enemies removed, and how many of them died within 0.1s of the first hit. */
  mobKills: number;
  instantKills: number;
  frameErrors: string[];
}

type Point = { x: number; y: number };

const isBoss = (e: EnemyUnit) => isActBossKind(e.kind) || Boolean(e.isMiniboss);

class Pilot {
  private frame = 0;
  private wobble: Point = { x: 0, y: 0 };
  private orbitDir = 1;
  private orbitTicks = 0;
  private readonly held = new Set<string>();
  private readonly ringStartRadius = new Map<object, number>();

  constructor(
    private readonly world: EngineWorldState,
    private readonly dom: StubDom
  ) {}

  tick(): void {
    const target = this.pickTarget();
    if (target) this.aimAt(target);
    if (this.frame % DECISION_FRAMES === 0) this.steer(target);
    this.frame += 1;
  }

  private pickTarget(): EnemyUnit | null {
    const p = this.world.player;
    let best: EnemyUnit | null = null;
    let bestDist = Infinity;
    for (const e of this.world.enemies) {
      if (e.hp <= 0 || (e.invulnTimer ?? 0) > 0) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y) * (isBoss(e) ? 0.75 : 1);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private aimAt(target: EnemyUnit): void {
    const p = this.world.player;
    const dist = Math.hypot(target.x - p.x, target.y - p.y);
    if (this.frame % AIM_WOBBLE_FRAMES === 0) {
      this.wobble = {
        x: (Math.random() - 0.5) * dist * AIM_WOBBLE,
        y: (Math.random() - 0.5) * dist * AIM_WOBBLE,
      };
    }
    const lead = Math.min(0.5, dist / 700);
    // The stub canvas is exactly world sized, so only the arena zoom separates screen and world.
    const zoom = this.world.arenaBounds.cameraZoom || 1;
    this.dom.emit('mousemove', {
      clientX: 640 + (target.x + target.vx * lead + this.wobble.x - 640) * zoom,
      clientY: 360 + (target.y + target.vy * lead + this.wobble.y - 360) * zoom,
    });
  }

  private setKey(code: string, on: boolean): void {
    if (this.held.has(code) === on) return;
    if (on) this.held.add(code);
    else this.held.delete(code);
    this.dom.emit(on ? 'keydown' : 'keyup', { code, key: code });
  }

  /** Scores nine headings (eight directions and holding still) and presses the best one. */
  private steer(target: EnemyUnit | null): void {
    const w = this.world;
    const p = w.player;
    const ab = w.arenaBounds;
    const bullets = w.enemyBullets
      .filter(
        (b) =>
          b.active &&
          Math.hypot(b.x - p.x, b.y - p.y) < BULLET_SIGHT_RANGE &&
          (b.x * 7.3) % 1 < NOTICE_SHARE
      )
      .map((b) => ({
        x: b.x - b.vx * REACTION_SEC,
        y: b.y - b.vy * REACTION_SEC,
        vx: b.vx,
        vy: b.vy,
        radius: b.radius,
      }));
    const zones: { x: number; y: number; radius: number }[] = [
      ...w.flakZones,
      ...w.lavaFissures,
      ...w.runeSeals,
      ...w.volatileBlasts,
      ...w.webSlowZones,
      ...w.heistFlares,
    ].filter((z) => (z as { radius?: number }).radius) as never;
    for (const ring of w.haloMines) {
      if (!this.ringStartRadius.has(ring)) this.ringStartRadius.set(ring, ring.currentRadius);
    }
    this.orbitTicks += 1;
    if (this.orbitTicks > 40 + Math.random() * 60) {
      this.orbitTicks = 0;
      this.orbitDir = -this.orbitDir;
    }

    let best: Point = { x: 0, y: 0 };
    let bestScore = -Infinity;
    for (let i = 0; i < 9; i += 1) {
      const dx = i === 8 ? 0 : Math.round(Math.cos((i * Math.PI) / 4));
      const dy = i === 8 ? 0 : Math.round(Math.sin((i * Math.PI) / 4));
      const len = Math.hypot(dx, dy) || 1;
      let score = 0;
      for (const t of [0.12, 0.25, 0.4, 0.6]) {
        const travel = (PLAYER_SPEED * t) / len;
        const at = {
          x: Math.max(ab.minX + 24, Math.min(ab.maxX - 24, p.x + dx * travel)),
          y: Math.max(ab.minY + 24, Math.min(ab.maxY - 24, p.y + dy * travel)),
        };
        for (const b of bullets) {
          const gap = Math.hypot(b.x + b.vx * t - at.x, b.y + b.vy * t - at.y) - b.radius - 14;
          if (gap < 34) score -= ((34 - gap) / 10) * (1.3 - t);
        }
        for (const e of w.enemies) {
          const gap = Math.hypot(e.x + e.vx * t - at.x, e.y + e.vy * t - at.y) - e.radius;
          if (gap < 80) score -= (80 - gap) / 14;
        }
        for (const z of zones) {
          if (Math.hypot(z.x - at.x, z.y - at.y) - z.radius < 20) score -= 5;
        }
        score -= this.ringDanger(at, t);
        for (const beam of w.bossBeams) {
          const c = Math.cos(beam.angle);
          const s = Math.sin(beam.angle);
          const along = (at.x - beam.x) * c + (at.y - beam.y) * s;
          const across = Math.abs(-(at.x - beam.x) * s + (at.y - beam.y) * c);
          if (along > 0 && across < beam.halfWidth + 40) score -= 6;
        }
        for (const wall of [at.x - ab.minX, ab.maxX - at.x, at.y - ab.minY, ab.maxY - at.y]) {
          score -= Math.max(0, 70 - wall) / 30;
        }
        score -= this.objectivePull(at);
        if (target) {
          score -= Math.abs(Math.hypot(target.x - at.x, target.y - at.y) - PREFERRED_RANGE) / 110;
          const side = (at.x - p.x) * (target.y - p.y) - (at.y - p.y) * (target.x - p.x);
          score += Math.sign(side) * this.orbitDir * 0.15;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        best = { x: dx, y: dy };
      }
    }
    this.setKey('KeyD', best.x > 0);
    this.setKey('KeyA', best.x < 0);
    this.setKey('KeyS', best.y > 0);
    this.setKey('KeyW', best.y < 0);
  }

  /** Expanding rings: stay in the gap, or keep clear of the wave front. */
  private ringDanger(at: Point, t: number): number {
    let danger = 0;
    for (const ring of this.world.haloMines) {
      const age = ring.age - REACTION_SEC + t;
      if (age < 0) continue;
      const front =
        (this.ringStartRadius.get(ring) ?? 0) +
        Math.max(0, age - ring.telegraphSec) * ring.expandSpeed;
      const d = Math.hypot(at.x - ring.x, at.y - ring.y);
      if (d < (ring.centerSafeRadius || 0) * 0.8 || d > ring.maxRadius + 24) continue;
      const diff = Math.atan2(at.y - ring.y, at.x - ring.x) - ring.gapAngle;
      const off = Math.abs(Math.atan2(Math.sin(diff), Math.cos(diff)));
      if (off < ring.gapHalfAngle * 0.85) continue;
      if (d > front - 16) danger += 2.2 * (1.3 - t);
      if (Math.abs(d - front) < 26) danger += 5 * (1.3 - t);
    }
    return danger;
  }

  private objectivePull(at: Point): number {
    const w = this.world;
    const p = w.player;
    const pull = (q: Point, weight: number) => (Math.hypot(q.x - at.x, q.y - at.y) / 100) * weight;
    if (w.sanctuaryZones.length > 0) {
      const z = w.sanctuaryZones[0];
      const q =
        z.kind === 'sector'
          ? { x: z.x + Math.cos(z.sectorAngle) * 200, y: z.y + Math.sin(z.sectorAngle) * 200 }
          : z;
      return pull(q, 2.5);
    }
    if (w.stormEye) {
      const outside =
        Math.hypot(w.stormEye.x - at.x, w.stormEye.y - at.y) > (w.stormEye.radius || 200) * 0.7;
      return outside ? pull(w.stormEye, 2) : 0;
    }
    if (w.holdZone && !w.holdZone.completed) return pull(w.holdZone, 0.9);
    if (w.lootDrops.length > 0) {
      const near = w.lootDrops.reduce((a, b) =>
        Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? b : a
      );
      return pull(near, w.enemies.length > 0 ? 0.35 : 1);
    }
    return 0;
  }
}

function compileLoadoutPlan(loadout: PilotLoadout, areaLevel: number): CastPlan {
  return compileCastPlan(
    loadout.weapon,
    loadout.openSlots,
    undefined,
    loadout.defense,
    areaLevel
  );
}

/** What the Hangar shows for this build at a depth: overall ratio and boss DPS. */
export function rateLoadout(
  loadout: PilotLoadout,
  depth: number
): { rating: number; bossDps: number } {
  const stage = getEndlessDarkStageConfig(depth);
  const result = evaluateBuildForAct(
    compileLoadoutPlan(loadout, stage.areaLevel),
    loadout.weapon,
    stage.actNumber,
    undefined,
    { areaLevelOverride: stage.areaLevel, isEndlessDark: true }
  );
  return { rating: result.ratioToActTarget, bossDps: result.singleTargetDps };
}

function createBounty(stageId: string, depth: number, variant: BountyVariant) {
  const contract = createBountyContract([stageId], [], {
    forcedStageId: stageId,
    forcedVariant: variant,
  });
  if (!contract) throw new Error(`No ${variant} contract for ${stageId}`);
  return {
    contract,
    scaling: computeBountyScalingForFrontier(getContractScalingFrontier(stageId, depth)),
  };
}

/** Runs one stage to its end. Same loadout, stage and seed always give the same result. */
export function flyStage(
  loadout: PilotLoadout,
  stage: StageConfig,
  seed: number,
  bounty?: BountyVariant
): FlightResult {
  const dom = installStubDom();
  const restoreRandom = installSeededRandom(seed);
  const originalConsoleError = console.error;
  const frameErrors: string[] = [];
  console.error = (...args: unknown[]) => {
    frameErrors.push(args.map((a) => (a instanceof Error ? a.stack : String(a))).join(' '));
  };
  let engine: WinghoundEngine | null = null;
  try {
    let outcome: FlightResult['outcome'] = 'timeout';
    let done = false;
    const finish = (result: FlightResult['outcome']) => () => {
      if (!done) outcome = result;
      done = true;
    };
    const handlers: Record<string, () => void> = {
      onVictoryReady: finish('clear'),
      onGameOver: finish('death'),
    };
    const callbacks = new Proxy(
      {},
      { get: (_t, name) => handlers[String(name)] ?? (() => undefined) }
    ) as EngineCallbacks;
    engine = new WinghoundEngine(createStubCanvas() as unknown as HTMLCanvasElement, callbacks);
    const inner = engine as unknown as { world: EngineWorldState; update(dt: number): void };
    const world = inner.world;
    const activeBounty = bounty
      ? createBounty(stage.id, stage.endlessDepth ?? 1, bounty)
      : undefined;
    engine.startStage(
      stage,
      compileLoadoutPlan(loadout, activeBounty?.scaling.frontierLevel ?? stage.areaLevel),
      loadout.defense,
      loadout.relics.map((r) => r.relicId),
      undefined,
      { activeBounty }
    );

    const pilot = new Pilot(world, dom);
    const firstHit = new Map<number, { at: number; boss: boolean }>();
    let aliveSec = 0;
    let mobKills = 0;
    let instantKills = 0;
    let known = new Map<number, boolean>();
    while (!done && world.stageElapsedSec < FLIGHT_CAP_SEC) {
      pilot.tick();
      // Ticks the engine directly: the frame loop would also draw, which nothing here needs.
      inner.update(DT);
      if (world.awaitingBazaarWaveAdvance) engine.dismissBazaarAndAdvanceWave();

      const now = world.stageElapsedSec;
      const alive = new Map<number, boolean>();
      for (const e of world.enemies) {
        alive.set(e.id, isBoss(e));
        if (e.hp < e.maxHp && !firstHit.has(e.id)) firstHit.set(e.id, { at: now, boss: isBoss(e) });
      }
      for (const [id, boss] of known) {
        if (alive.has(id) || boss) continue;
        mobKills += 1;
        // Enemies removed in the tick that first hit them never appear damaged.
        if (now - (firstHit.get(id)?.at ?? now) < 0.1) instantKills += 1;
      }
      aliveSec += alive.size * DT;
      known = alive;
    }
    return {
      outcome,
      elapsedSec: world.stageElapsedSec,
      wave: world.wave,
      totalWaves: world.totalStageWaves,
      reachedFinalWave: world.wave >= world.totalStageWaves,
      bossSec: world.stageBossCombatElapsedSec,
      bossDamage: world.stageBossDamageDealt,
      damageDealt: world.stageDamageDealt,
      damageTaken: { ...world.stageDamageTakenBySource },
      avgAlive: aliveSec / Math.max(DT, world.stageElapsedSec),
      mobKills,
      instantKills,
      frameErrors,
    };
  } finally {
    engine?.destroy();
    console.error = originalConsoleError;
    restoreRandom();
    dom.restore();
  }
}

export function flyDarkDepth(
  loadout: PilotLoadout,
  depth: number,
  seed: number,
  bounty?: BountyVariant
): FlightResult {
  return flyStage(loadout, getEndlessDarkStageConfig(depth), seed, bounty);
}
