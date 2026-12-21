import { evaluateCastPlan } from '../src/game/balanceAnalyzer';
import {
  ALL_MODULE_ARCHETYPES,
  MODULE_BLUEPRINTS,
  createModuleItem,
  createWeaponItem,
} from '../src/game/catalog';
import { compileCastPlan } from '../src/game/chainCompiler';
import {
  EnemyUnit,
  EngineWorldState,
  PLAYER_BULLET_CAP,
  WORLD_H,
  WORLD_W,
  createInitialWorldState,
  rebuildEnemySpatialGrid,
} from '../src/game/engineState';
import {
  emitCastNode,
  triggerCorrosiveContagion,
  updateFireZonesAndStatus,
  updatePlayerBullets,
} from '../src/game/ordnanceCombat';
import type { CastPlan, ModuleItem, Rarity, WeaponItem } from '../src/game/types';
import { buildForkedSlots, FORKED_PRESETS, type ForkedPreset } from './lib/forkedPresets';

// ==================== DETERMINISTIC PRNG ====================

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function installSeededRandom(seed: number): () => void {
  const original = Math.random;
  Math.random = createMulberry32(seed);
  return () => {
    Math.random = original;
  };
}

// ==================== 60HZ ARENA SIMULATOR ====================

interface ArenaSimResult {
  liveDps: number;
  damage: number;
  childDamage: number;
  childBulletsSpawned: number;
  kills: number;
  peakActiveBullets: number;
  capHitFrames: number;
  totalFrames: number;
  sawNaN: boolean;
}

function makeArenaEnemy(
  id: number,
  kind: 'boss_zeppelin' | 'tabby_scout',
  x: number,
  y: number,
  radius: number,
  hp: number
): EnemyUnit {
  return {
    id,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    radius,
    hp,
    maxHp: hp,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    level: 55,
    scoreValue: 100,
    fireCooldown: 99,
    stateTimer: 0,
    phase: 1,
    angle: Math.PI / 2,
    spiralAngle: 0,
    orbitDir: 0,
    targetX: x,
    targetY: y,
    hitFlash: 0,
    igniteDps: 0,
    igniteTimer: 0,
    igniteTickAccum: 0,
    napalmTickAccum: 0,
    scorchedTimer: 0,
    scorchedBonus: 0,
    sunderTimer: 0,
    sunderBonus: 0,
    isElite: false,
    isMiniboss: false,
    isTier2: false,
    dropChance: 0,
    telegraphTimer: 0,
    telegraphAngle: Math.PI / 2,
  };
}

function simulatePlan60Hz(
  plan: CastPlan,
  range: 'boss' | 'swarm',
  durationSec: number,
  seed: number,
  swarmHp: number
): ArenaSimResult {
  const restore = installSeededRandom(seed);
  try {
    const world: EngineWorldState = createInitialWorldState();
    world.castPlan = plan;
    const p = world.player;
    const rootBlock = plan.blocks[0];
    const projSpeed = Math.max(180, rootBlock?.speed ?? 520);

    const bossBaseY = 128;
    // Module-agnostic standoff (ORD-R9)
    const playerBaseY = 388;
    p.x = WORLD_W * 0.5;
    p.y = playerBaseY;
    p.aimAngle = -Math.PI / 2;
    p.fireTimer = 0;
    p.castBlockCursor = 0;

    let nextId = 1;
    const swarmAnchors = [
      { ox: -155, oy: 120, phase: 0.0 },
      { ox: 0, oy: 112, phase: 1.1 },
      { ox: 155, oy: 120, phase: 2.2 },
      { ox: -105, oy: 196, phase: 0.7 },
      { ox: 105, oy: 196, phase: 1.8 },
      { ox: 0, oy: 204, phase: 2.9 },
      { ox: -185, oy: 264, phase: 1.4 },
      { ox: 185, oy: 264, phase: 2.5 },
      { ox: 0, oy: 274, phase: 0.4 },
    ];

    const spawnSwarmSlot = (slotIdx: number, t: number): EnemyUnit => {
      const a = swarmAnchors[slotIdx];
      const x = WORLD_W * 0.5 + a.ox + Math.sin(t * 1.05 + a.phase) * 32;
      const y = a.oy + Math.cos(t * 0.8 + a.phase) * 18;
      const u = makeArenaEnemy(nextId++, 'tabby_scout', x, y, 22, swarmHp);
      u.orbitDir = slotIdx;
      return u;
    };

    if (range === 'boss') {
      world.enemies.push(
        makeArenaEnemy(nextId++, 'boss_zeppelin', WORLD_W * 0.5, bossBaseY, 52, 80_000_000)
      );
    } else {
      for (let i = 0; i < swarmAnchors.length; i += 1) {
        world.enemies.push(spawnSwarmSlot(i, 0));
      }
    }

    const dt = 1 / 60;
    const steps = Math.ceil(durationSec * 60);
    let elapsed = 0;
    let aimJitterTimer = 0;
    let aimJitterRad = 0;
    let kills = 0;
    let childBulletsSpawned = 0;
    let peakActiveBullets = 0;
    let capHitFrames = 0;
    let sawNaN = false;
    const prevActive = new Uint8Array(PLAYER_BULLET_CAP);

    const handleDeath = (e: EnemyUnit) => {
      const idx = world.enemies.findIndex((u) => u.id === e.id);
      if (idx === -1) return;
      if (range === 'boss') {
        e.hp = e.maxHp;
        return;
      }
      triggerCorrosiveContagion(world, e, handleDeath);
      kills += 1;
      const slotIdx = e.orbitDir % swarmAnchors.length;
      const curIdx = world.enemies.findIndex((u) => u.id === e.id);
      if (curIdx !== -1) {
        world.enemies[curIdx] = spawnSwarmSlot(slotIdx, elapsed);
      }
    };

    for (let step = 0; step < steps; step += 1) {
      elapsed += dt;
      world.totalTime = elapsed;
      world.spawnsThisFrame = 0;

      if (range === 'boss') {
        const b = world.enemies[0];
        const nextX = WORLD_W * 0.5 + Math.sin(elapsed * 0.65) * 165;
        const nextY = bossBaseY + Math.sin(elapsed * 1.0) * 18;
        b.vx = (nextX - b.x) / dt;
        b.vy = (nextY - b.y) / dt;
        b.x = nextX;
        b.y = nextY;
        const trackGain = 0.68;
        p.x = WORLD_W * 0.5 + (b.x - WORLD_W * 0.5) * trackGain + Math.sin(elapsed * 1.3) * 26;
        p.y = playerBaseY + Math.cos(elapsed * 0.75) * 16;
      } else {
        for (const e of world.enemies) {
          const a = swarmAnchors[e.orbitDir % swarmAnchors.length];
          const targetX = WORLD_W * 0.5 + a.ox + Math.sin(elapsed * 1.05 + a.phase) * 32;
          const targetY = a.oy + Math.cos(elapsed * 0.8 + a.phase) * 18;
          e.vx = (targetX - e.x) * 3.0;
          e.vy = (targetY - e.y) * 3.0;
          e.x = Math.max(40, Math.min(WORLD_W - 40, e.x + e.vx * dt));
          e.y = Math.max(60, Math.min(WORLD_H * 0.65, e.y + e.vy * dt));
        }
        const swarmPlayerY = 410;
        p.x = WORLD_W * 0.5 + Math.sin(elapsed * 0.9) * 105;
        p.y = swarmPlayerY + Math.cos(elapsed * 0.7) * 18;
      }

      aimJitterTimer -= dt;
      if (aimJitterTimer <= 0) {
        aimJitterTimer = 0.32;
        aimJitterRad = ((Math.random() * 2 - 1) * 4.5 * Math.PI) / 180;
      }

      let aimTarget = world.enemies[0];
      if (range === 'swarm' && world.enemies.length > 0) {
        let bestDist = Infinity;
        for (const e of world.enemies) {
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < bestDist) {
            bestDist = d;
            aimTarget = e;
          }
        }
      }
      if (aimTarget) {
        const dist = Math.hypot(aimTarget.x - p.x, aimTarget.y - p.y);
        const leadSec = Math.min(0.45, dist / projSpeed) * 0.88;
        const leadX = aimTarget.x + aimTarget.vx * leadSec;
        const leadY = aimTarget.y + aimTarget.vy * leadSec;
        p.aimAngle = Math.atan2(leadY - p.y, leadX - p.x) + aimJitterRad;
        p.aimTargetX = leadX;
        p.aimTargetY = leadY;
      }

      p.fireTimer -= dt;
      if (p.fireTimer <= 0 && world.castPlan && world.castPlan.blocks.length > 0) {
        const blocks = world.castPlan.blocks;
        const block = blocks[p.castBlockCursor % blocks.length];
        const nextCursor = (p.castBlockCursor + 1) % blocks.length;
        const wrapped = nextCursor === 0;
        p.castBlockCursor = nextCursor;
        p.fireTimer = Math.max(
          0.06,
          block.castInterval + (wrapped ? world.castPlan.cycleResetDelay : 0)
        );
        const noseX = p.x + Math.cos(p.aimAngle) * 20;
        const noseY = p.y + Math.sin(p.aimAngle) * 20;
        emitCastNode(world, block, noseX, noseY, p.aimAngle, 0.75, -1);
      }

      rebuildEnemySpatialGrid(world);
      updatePlayerBullets(world, dt, handleDeath);
      updateFireZonesAndStatus(world, dt, handleDeath);

      if (world.activePlayerBulletCount > peakActiveBullets) {
        peakActiveBullets = world.activePlayerBulletCount;
      }
      if (world.activePlayerBulletCount >= PLAYER_BULLET_CAP - 5) {
        capHitFrames += 1;
      }

      for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
        const b = world.playerBullets[i];
        const isNowActive = b.active ? 1 : 0;
        if (isNowActive) {
          if (
            !Number.isFinite(b.x) ||
            !Number.isFinite(b.y) ||
            !Number.isFinite(b.vx) ||
            !Number.isFinite(b.vy) ||
            !Number.isFinite(b.damage)
          ) {
            sawNaN = true;
          }
          if (!prevActive[i] && b.depth >= 1) {
            childBulletsSpawned += 1;
          }
        }
        prevActive[i] = isNowActive;
      }
    }

    if (!Number.isFinite(world.stageDamageDealt)) sawNaN = true;
    const childDamage =
      world.stageDamageByDepth[1] + world.stageDamageByDepth[2] + world.stageDamageByDepth[3];
    return {
      liveDps: Math.round(world.stageDamageDealt / durationSec),
      damage: Math.round(world.stageDamageDealt),
      childDamage: Math.round(childDamage),
      childBulletsSpawned,
      kills,
      peakActiveBullets,
      capHitFrames,
      totalFrames: steps,
      sawNaN,
    };
  } finally {
    restore();
  }
}

// ==================== HELPERS ====================

function buildSlots(moduleIds: string[], rarity: Rarity, itemLevel: number): Record<number, ModuleItem | null> {
  const slots: Record<number, ModuleItem | null> = {};
  moduleIds.forEach((id, idx) => {
    slots[idx] = createModuleItem(id, rarity, false, itemLevel);
  });
  return slots;
}

function makeWeapon(slotCount: number, rarity: Rarity, itemLevel: number): WeaponItem {
  return createWeaponItem('clockwork_rotary', rarity, {
    forcedSlots: Math.max(3, slotCount),
    forcedLockedSlots: {},
    itemLevel,
  });
}

function formatChainCodes(moduleIds: string[]): string {
  return moduleIds.map((id) => MODULE_BLUEPRINTS[id]?.shortCode ?? id).join(' ');
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function driftPct(live: number, stat: number): number {
  if (stat <= 0) return live > 0 ? 999 : 0;
  return Math.round(((live - stat) / stat) * 100);
}

// ==================== SUITE A: AUTO-DISCOVERED PAIRWISE MATRIX ====================

interface PairwiseRow {
  projId: string;
  trigId: string;
  staticBoss: number;
  liveBoss: number;
  bossDrift: number;
  staticSwarm: number;
  liveSwarm: number;
  swarmDrift: number;
  childSpawnsBoss: number;
  childSpawnsSwarm: number;
  deadPairExpected: boolean;
  issue: string | null;
}

function runPairwiseMatrix(): {
  rows: PairwiseRow[];
  hardFailures: string[];
  driftWarnings: string[];
} {
  const projectiles = ALL_MODULE_ARCHETYPES.filter((id) => MODULE_BLUEPRINTS[id].kind === 'projectile');
  const triggers = ALL_MODULE_ARCHETYPES.filter((id) => MODULE_BLUEPRINTS[id].kind === 'trigger');

  const itemLevel = 25;
  const rarity: Rarity = 'ace';
  const weapon = makeWeapon(4, rarity, itemLevel);
  const rows: PairwiseRow[] = [];
  const hardFailures: string[] = [];
  const driftWarnings: string[] = [];

  for (let pIdx = 0; pIdx < projectiles.length; pIdx += 1) {
    const projId = projectiles[pIdx];
    const projBp = MODULE_BLUEPRINTS[projId];
    const payloadId = projId === 'arc_spark' ? 'rivet_bolt' : 'arc_spark';

    // Baseline static without trigger (for verifying dead-pairing static delta === 0)
    const barePlan = compileCastPlan(weapon, buildSlots([projId], rarity, itemLevel));
    const bareStatic = evaluateCastPlan(barePlan, weapon);

    for (let tIdx = 0; tIdx < triggers.length; tIdx += 1) {
      const trigId = triggers[tIdx];
      const trigBp = MODULE_BLUEPRINTS[trigId];
      const seed = 4100 + pIdx * 37 + tIdx * 7;

      const isZeroBounceDead =
        trigBp.triggerEvent === 'onBounce' && (projBp.baseBounces ?? 0) <= 0;
      const isNonCryoShatterDead =
        trigBp.triggerEvent === 'onShatter' && (projBp.rimeStacksOnHit ?? 0) <= 0;
      const isDeadPair = isZeroBounceDead || isNonCryoShatterDead;

      // For On-Crit liveness (and Cryo On-Shatter), add Deadeye Lens so crits trigger reliably
      const comboIds =
        trigBp.triggerEvent === 'onCrit' ||
        (trigBp.triggerEvent === 'onShatter' && !isNonCryoShatterDead)
          ? ['deadeye_lens', projId, trigId, payloadId]
          : [projId, trigId, payloadId];
      const plan = compileCastPlan(weapon, buildSlots(comboIds, rarity, itemLevel));
      const stat = evaluateCastPlan(plan, weapon);

      const boss = simulatePlan60Hz(plan, 'boss', 4.5, seed, 600);
      // Give Cryo On-Shatter swarm targets enough HP to survive 5 Chill stacks -> Freeze -> Crit Shatter
      const swarmHpForPair = trigBp.triggerEvent === 'onShatter' ? 1100 : 240;
      const swarm = simulatePlan60Hz(plan, 'swarm', 4.5, seed + 1, swarmHpForPair);

      const isShortFlightPulse =
        trigBp.triggerEvent === 'onTimer' &&
        (projBp.zoneDuration ?? 0) <= 0 &&
        (projBp.vortexDuration ?? 0) <= 0 &&
        (projBp.returnApexSec ?? 0) <= 0 &&
        (projBp.baseBounces ?? 0) <= 0;
      const bDrift = driftPct(boss.liveDps, stat.singleTargetDps);
      const sDrift = driftPct(swarm.liveDps, stat.swarmDps);

      let issue: string | null = null;
      if (boss.sawNaN || swarm.sawNaN) {
        issue = 'NaN_DETECTED';
        hardFailures.push(`Pairwise ${projId} + ${trigId}: NaN detected in 60Hz simulation`);
      } else if (boss.capHitFrames >= 15 || swarm.capHitFrames >= 15) {
        issue = 'BULLET_CAP_SATURATION';
        hardFailures.push(
          `Pairwise ${projId} + ${trigId}: sustained bullet-cap saturation (boss=${boss.capHitFrames}f, swarm=${swarm.capHitFrames}f)`
        );
      } else if (isDeadPair) {
        // Dead 0-bounce or non-Cryo onShatter pairing must neither misfire in live physics nor gain phantom DPS in static model
        if (boss.childBulletsSpawned > 0 || swarm.childBulletsSpawned > 0) {
          issue = 'DEAD_PAIR_LIVE_MISFIRE';
          hardFailures.push(
            `Pairwise ${projId} (dead pair) + ${trigId}: misfired in live sim (boss=${boss.childBulletsSpawned}, swarm=${swarm.childBulletsSpawned})`
          );
        } else if (stat.singleTargetDps > bareStatic.singleTargetDps) {
          issue = 'DEAD_PAIR_PHANTOM_STATIC';
          hardFailures.push(
            `Pairwise ${projId} (dead pair) + ${trigId}: static model awarded phantom DPS (${stat.singleTargetDps} > bare ${bareStatic.singleTargetDps})`
          );
        }
      } else if (isShortFlightPulse) {
        // Short-flight non-zone projectiles hit targets before 0.55s pulse interval unless slowed with Heavy Drift
        // Static model must not award phantom pulses when live fires 0
        if (boss.childBulletsSpawned === 0 && stat.singleTargetDps > bareStatic.singleTargetDps * 1.1) {
          issue = 'SHORT_FLIGHT_PHANTOM_PULSE';
          hardFailures.push(
            `Pairwise ${projId} + ${trigId}: 0 live pulses in flight, but static awarded ${stat.singleTargetDps} vs bare ${bareStatic.singleTargetDps}`
          );
        }
      } else {
        // Active pairing liveness check
        const expectedSwarmLive = trigBp.triggerEvent === 'onKill' ? swarm.kills > 0 : true;
        const observedAnyChild =
          boss.childBulletsSpawned > 0 ||
          boss.childDamage > 0 ||
          swarm.childBulletsSpawned > 0 ||
          swarm.childDamage > 0;
        if (expectedSwarmLive && !observedAnyChild) {
          issue = 'UNWIRED_DEAD_TRIGGER';
          hardFailures.push(
            `Pairwise ${projId} + ${trigId} -> ${payloadId}: 0 child spawns/damage in both Boss & Swarm 60Hz sims`
          );
        }
      }

      if (!issue && Math.abs(bDrift) > 45 && stat.singleTargetDps >= 80) {
        driftWarnings.push(
          `[Pairwise Boss Drift] ${projBp.shortCode} ${trigBp.shortCode} ${MODULE_BLUEPRINTS[payloadId].shortCode}: Static=${stat.singleTargetDps} vs Live=${boss.liveDps} (${bDrift >= 0 ? '+' : ''}${bDrift}%)`
        );
      }

      rows.push({
        projId,
        trigId,
        staticBoss: stat.singleTargetDps,
        liveBoss: boss.liveDps,
        bossDrift: bDrift,
        staticSwarm: stat.swarmDps,
        liveSwarm: swarm.liveDps,
        swarmDrift: sDrift,
        childSpawnsBoss: boss.childBulletsSpawned,
        childSpawnsSwarm: swarm.childBulletsSpawned,
        deadPairExpected: isDeadPair,
        issue,
      });
    }
  }

  return { rows, hardFailures, driftWarnings };
}

// ==================== SUITE B: CURATED STRESS + SEEDED COMBINATORIAL FUZZER ====================

interface ComboSpec {
  /** Set for Forked Frame builds, whose `moduleIds` alone don't say which lane each module sits in. */
  forked?: ForkedPreset;
  label: string;
  category: 'curated' | 'fuzzed';
  template: string;
  moduleIds: string[];
  /** Curated builds can opt into strict model-parity gating */
  strictMaxUnderScoreRatio?: number;
}

interface ComboAuditRow {
  label: string;
  category: 'curated' | 'fuzzed';
  template: string;
  chainCode: string;
  staticBoss: number;
  liveBoss: number;
  bossDrift: number;
  staticSwarm: number;
  liveSwarm: number;
  swarmDrift: number;
  peakBullets: number;
  capHitFrames: number;
  sawNaN: boolean;
  flags: string[];
}

function generateFuzzedCombos(seed: number, count: number): ComboSpec[] {
  const rng = createMulberry32(seed);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];

  const projectiles = ALL_MODULE_ARCHETYPES.filter((id) => MODULE_BLUEPRINTS[id].kind === 'projectile');
  const triggers = ALL_MODULE_ARCHETYPES.filter((id) => MODULE_BLUEPRINTS[id].kind === 'trigger');
  const modifiers = ALL_MODULE_ARCHETYPES.filter((id) => MODULE_BLUEPRINTS[id].kind === 'modifier');
  const multicasts = ALL_MODULE_ARCHETYPES.filter((id) => MODULE_BLUEPRINTS[id].kind === 'multicast');
  const supports = [...modifiers, ...multicasts];

  // Weighted bounce-capable pool so fuzzer tests real onBounce synergies as well as general pairings
  const bounceCapable = projectiles.filter((id) => (MODULE_BLUEPRINTS[id].baseBounces ?? 0) > 0);

  const pickSupport = (allowMulticast: boolean): string =>
    allowMulticast ? pick(supports) : pick(modifiers);

  const specs: ComboSpec[] = [];
  for (let i = 0; i < count; i += 1) {
    const mode = i % 4;
    const mods: string[] = [];
    let template = '';

    if (mode === 0) {
      // 6-slot Depth-1 Trigger Engine
      template = '6s-D1';
      const t1 = pick(triggers);
      const p1 =
        t1 === 'on_bounce_trigger' && rng() < 0.7 && bounceCapable.length > 0
          ? pick(bounceCapable)
          : pick(projectiles);
      const p2 = pick(projectiles);
      mods.push(pickSupport(true));
      if (t1 === 'on_bounce_trigger' && (MODULE_BLUEPRINTS[p1].baseBounces ?? 0) === 0 && rng() < 0.75) {
        mods.push('ricochet_rim');
      } else {
        mods.push(pickSupport(rng() < 0.35));
      }
      mods.push(p1, t1, pickSupport(true), p2);
    } else if (mode === 1) {
      // 8-slot Heavy Depth-1 Engine
      template = '8s-D1';
      const t1 = pick(triggers);
      const p1 =
        t1 === 'on_bounce_trigger' && rng() < 0.7 && bounceCapable.length > 0
          ? pick(bounceCapable)
          : pick(projectiles);
      const p2 = pick(projectiles);
      mods.push(pickSupport(true), pickSupport(false), p1, t1, pickSupport(true), pickSupport(false), pickSupport(false), p2);
    } else if (mode === 2) {
      // 8-slot Depth-2 Trigger Cascade (P1 -> T1 -> P2 -> T2 -> P3)
      template = '8s-D2';
      const t1 = pick(triggers);
      const t2 = pick(triggers);
      const p1 =
        t1 === 'on_bounce_trigger' && rng() < 0.75 && bounceCapable.length > 0
          ? pick(bounceCapable)
          : pick(projectiles);
      const p2 =
        t2 === 'on_bounce_trigger' && rng() < 0.75 && bounceCapable.length > 0
          ? pick(bounceCapable)
          : pick(projectiles);
      const p3 = pick(projectiles);
      mods.push(pickSupport(true), p1, t1, pickSupport(true), p2, t2, pickSupport(false), p3);
    } else {
      // 6-8 slot Direct Hyper-Carry (no triggers, stacked modifiers & multicasts)
      template = '7s-Direct';
      const p1 = pick(projectiles);
      const supCount = 5 + (i % 2);
      let multiCount = 0;
      for (let s = 0; s < supCount; s += 1) {
        const allowM = multiCount < 2 && rng() < 0.35;
        const sup = pickSupport(allowM);
        if (MODULE_BLUEPRINTS[sup].kind === 'multicast') multiCount += 1;
        mods.push(sup);
      }
      mods.push(p1);
    }

    specs.push({
      label: `Fuzz-${String(i + 1).padStart(2, '0')}`,
      category: 'fuzzed',
      template,
      moduleIds: mods,
    });
  }

  return specs;
}

function getCuratedStressSpecs(): ComboSpec[] {
  return [
    ...FORKED_PRESETS.map(
      (preset): ComboSpec => ({
        label: preset.label,
        category: 'curated',
        template: 'curated-Forked',
        moduleIds: [...preset.stem, ...preset.lanes.flat()],
        forked: preset,
        strictMaxUnderScoreRatio: 1.5,
      })
    ),
    {
      label: 'v1.13 Outlier: SAW->BNC->3x+HOM+FLR->HIT->FLK',
      category: 'curated',
      template: 'curated-D2',
      moduleIds: [
        'sawtooth_disc',
        'on_bounce_trigger',
        'tri_fan',
        'whisker_seeker',
        'solar_flare',
        'on_hit_trigger',
        'flak_canister',
      ],
      strictMaxUnderScoreRatio: 1.45,
    },
    {
      label: 'v1.13 Outlier: CRT+SAW->BNC->HVY+2x+SOL',
      category: 'curated',
      template: 'curated-D1',
      moduleIds: [
        'deadeye_lens',
        'sawtooth_disc',
        'on_bounce_trigger',
        'heavy_brass',
        'twin_barrel',
        'soul_shard_lance',
      ],
      strictMaxUnderScoreRatio: 1.45,
    },
    {
      label: 'v1.13 Outlier: FLK->EXP->3x+HOM+SAW->BNC->RVT',
      category: 'curated',
      template: 'curated-D2',
      moduleIds: [
        'flak_canister',
        'on_expire_trigger',
        'tri_fan',
        'whisker_seeker',
        'sawtooth_disc',
        'on_bounce_trigger',
        'rivet_bolt',
      ],
      strictMaxUnderScoreRatio: 1.5,
    },
    {
      label: 'Bounce Mine Bank: 3x+RIC+SAW->BNC->MNE',
      category: 'curated',
      template: 'curated-D1',
      moduleIds: ['tri_fan', 'ricochet_rim', 'sawtooth_disc', 'on_bounce_trigger', 'clockwork_mine'],
      strictMaxUnderScoreRatio: 1.5,
    },
    {
      label: 'Double Bounce Cascade: 3x+RIC+SAW->BNC->SAW->BNC->HVY+MNE',
      category: 'curated',
      template: 'curated-D2',
      moduleIds: [
        'tri_fan',
        'ricochet_rim',
        'sawtooth_disc',
        'on_bounce_trigger',
        'sawtooth_disc',
        'on_bounce_trigger',
        'heavy_brass',
        'clockwork_mine',
      ],
      strictMaxUnderScoreRatio: 1.5,
    },
    {
      label: 'Dead-Bounce Guard: GLV->BNC->ARC',
      category: 'curated',
      template: 'curated-guard',
      moduleIds: ['gyro_glaive', 'on_bounce_trigger', 'arc_spark'],
      strictMaxUnderScoreRatio: 1.35,
    },
    {
      label: 'Active Glaive Bank: RIC+GLV->BNC->ARC',
      category: 'curated',
      template: 'curated-D1',
      moduleIds: ['ricochet_rim', 'gyro_glaive', 'on_bounce_trigger', 'arc_spark'],
      strictMaxUnderScoreRatio: 1.5,
    },
    {
      label: 'Baseline Non-Bounce: 3x+HVY+RVT->HIT->MNE',
      category: 'curated',
      template: 'curated-D1',
      moduleIds: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'clockwork_mine'],
      strictMaxUnderScoreRatio: 1.45,
    },
    {
      label: 'Fire Engine: OVP+MRT->EXP->OVP+NAP',
      category: 'curated',
      template: 'curated-D1',
      moduleIds: [
        'thermal_overpressure',
        'magma_mortar',
        'on_expire_trigger',
        'thermal_overpressure',
        'napalm_canister',
      ],
      strictMaxUnderScoreRatio: 1.55,
    },
    {
      label: 'Pulse Relay Zone: NAP->PLS->3x+ARC',
      category: 'curated',
      template: 'curated-D1',
      moduleIds: ['napalm_canister', 'fuse_timer_trigger', 'tri_fan', 'arc_spark'],
      strictMaxUnderScoreRatio: 1.55,
    },
    {
      label: 'Crit Snare Engine: CRT+CHK+3x+RVT->CRT->HVY+VTX',
      category: 'curated',
      template: 'curated-D1',
      moduleIds: [
        'deadeye_lens',
        'sniper_choke',
        'tri_fan',
        'rivet_bolt',
        'on_crit_trigger',
        'heavy_brass',
        'magneto_snare',
      ],
      strictMaxUnderScoreRatio: 1.45,
    },
    {
      label: 'Direct Choke Carry: 3x+2x+CHK+RPD+CRT+PRC+FLK',
      category: 'curated',
      template: 'curated-Direct',
      moduleIds: [
        'tri_fan',
        'twin_barrel',
        'sniper_choke',
        'rapid_breech',
        'deadeye_lens',
        'piercing_nose',
        'flak_canister',
      ],
      strictMaxUnderScoreRatio: 1.45,
    },
  ];
}

// ==================== SUITE C: EXPERIMENTAL VS STANDARD 60HZ POWER AUDIT ====================

interface ExperimentalBenchmarkSpec {
  group: 'D1 Payload (3x+HVY+RVT->HIT->3x+X)' | 'D0 Carrier (3x+WTP+X+HVY->HIT->3x+SRN)' | 'Multicast Swap (X+HVY+RVT->HIT->3x+SRN)' | 'Modifier Swap (3x+X+SRN)' | 'Playtest v1.16.0 Signature Builds';
  label: string;
  isExperimental: boolean;
  moduleIds: string[];
}

function getExperimentalBenchmarkSpecs(): ExperimentalBenchmarkSpec[] {
  return [
    // C1: D1 Payload Shootout (identical 7-slot engine, swapping D1 payload)
    { group: 'D1 Payload (3x+HVY+RVT->HIT->3x+X)', label: 'STD: Rivet Bolt (RVT)', isExperimental: false, moduleIds: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'rivet_bolt'] },
    { group: 'D1 Payload (3x+HVY+RVT->HIT->3x+X)', label: 'STD: Arc Spark (ARC)', isExperimental: false, moduleIds: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'arc_spark'] },
    { group: 'D1 Payload (3x+HVY+RVT->HIT->3x+X)', label: 'STD: Flak Canister (FLK)', isExperimental: false, moduleIds: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'flak_canister'] },
    { group: 'D1 Payload (3x+HVY+RVT->HIT->3x+X)', label: 'STD: Soul-Shard Lance (SOL)', isExperimental: false, moduleIds: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'soul_lance'] },
    { group: 'D1 Payload (3x+HVY+RVT->HIT->3x+X)', label: 'P1: Ball Lightning (BLT)', isExperimental: true, moduleIds: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'ball_lightning'] },
    { group: 'D1 Payload (3x+HVY+RVT->HIT->3x+X)', label: 'GRAD: Clockwork Escort (ORB)', isExperimental: true, moduleIds: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'clockwork_orbital'] },
    { group: 'D1 Payload (3x+HVY+RVT->HIT->3x+X)', label: 'P1: Hoarfrost Needle (ICE)', isExperimental: true, moduleIds: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'hoarfrost_needle'] },
    { group: 'D1 Payload (3x+HVY+RVT->HIT->3x+X)', label: 'P1: Cryo-Spire Pylon (SPR)', isExperimental: true, moduleIds: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'cryo_spire'] },
    { group: 'D1 Payload (3x+HVY+RVT->HIT->3x+X)', label: 'P1: Glacial Pincers (PNC)', isExperimental: true, moduleIds: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'glacial_pincer'] },
    { group: 'D1 Payload (3x+HVY+RVT->HIT->3x+X)', label: 'GRAD: Vitriol Ampoule (VTR)', isExperimental: true, moduleIds: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'vitriol_ampoule'] },
    { group: 'D1 Payload (3x+HVY+RVT->HIT->3x+X)', label: 'GRAD: Caustic Bellows (CST)', isExperimental: true, moduleIds: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'caustic_bellows'] },
    { group: 'D1 Payload (3x+HVY+RVT->HIT->3x+X)', label: 'GRAD: Blight-Wasp Hive (WSP)', isExperimental: true, moduleIds: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'blight_wasp'] },
    { group: 'D1 Payload (3x+HVY+RVT->HIT->3x+X)', label: 'GRAD: Dive-Siren Shell (SRN)', isExperimental: true, moduleIds: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'dive_siren'] },
    { group: 'D1 Payload (3x+HVY+RVT->HIT->3x+X)', label: 'GRAD: Carbon-Arc Searchlight (RAY)', isExperimental: true, moduleIds: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'carbon_beam'] },
    { group: 'D1 Payload (3x+HVY+RVT->HIT->3x+X)', label: 'GRAD: Propwash Chaff Wave (CHF)', isExperimental: true, moduleIds: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'propwash_chaff'] },

    // C2: D0 Carrier Shootout (identical 7-slot trigger engine feeding 3x SRN)
    { group: 'D0 Carrier (3x+WTP+X+HVY->HIT->3x+SRN)', label: 'STD: Rivet Bolt (RVT)', isExperimental: false, moduleIds: ['tri_fan', 'wingtip_pods', 'rivet_bolt', 'heavy_brass', 'on_hit_trigger', 'tri_fan', 'dive_siren'] },
    { group: 'D0 Carrier (3x+WTP+X+HVY->HIT->3x+SRN)', label: 'STD: Magneto-Snare (VTX)', isExperimental: false, moduleIds: ['tri_fan', 'wingtip_pods', 'magneto_snare', 'heavy_brass', 'on_hit_trigger', 'tri_fan', 'dive_siren'] },
    { group: 'D0 Carrier (3x+WTP+X+HVY->HIT->3x+SRN)', label: 'STD: Flak Canister (FLK)', isExperimental: false, moduleIds: ['tri_fan', 'wingtip_pods', 'flak_canister', 'heavy_brass', 'on_hit_trigger', 'tri_fan', 'dive_siren'] },
    { group: 'D0 Carrier (3x+WTP+X+HVY->HIT->3x+SRN)', label: 'EXP: Propwash Chaff Wave (CHF)', isExperimental: true, moduleIds: ['tri_fan', 'wingtip_pods', 'propwash_chaff', 'heavy_brass', 'on_hit_trigger', 'tri_fan', 'dive_siren'] },
    { group: 'D0 Carrier (3x+WTP+X+HVY->HIT->3x+SRN)', label: 'EXP: Carbon-Arc Searchlight (RAY)', isExperimental: true, moduleIds: ['tri_fan', 'wingtip_pods', 'carbon_beam', 'heavy_brass', 'on_hit_trigger', 'tri_fan', 'dive_siren'] },
    { group: 'D0 Carrier (3x+WTP+X+HVY->HIT->3x+SRN)', label: 'EXP: Hoarfrost Needle (ICE)', isExperimental: true, moduleIds: ['tri_fan', 'wingtip_pods', 'hoarfrost_needle', 'heavy_brass', 'on_hit_trigger', 'tri_fan', 'dive_siren'] },
    { group: 'D0 Carrier (3x+WTP+X+HVY->HIT->3x+SRN)', label: 'EXP: Vitriol Ampoule (VTR)', isExperimental: true, moduleIds: ['tri_fan', 'wingtip_pods', 'vitriol_ampoule', 'heavy_brass', 'on_hit_trigger', 'tri_fan', 'dive_siren'] },
    { group: 'D0 Carrier (3x+WTP+X+HVY->HIT->3x+SRN)', label: 'EXP: Caustic Bellows (CST)', isExperimental: true, moduleIds: ['tri_fan', 'wingtip_pods', 'caustic_bellows', 'heavy_brass', 'on_hit_trigger', 'tri_fan', 'dive_siren'] },
    { group: 'D0 Carrier (3x+WTP+X+HVY->HIT->3x+SRN)', label: 'EXP: Blight-Wasp Hive (WSP)', isExperimental: true, moduleIds: ['tri_fan', 'wingtip_pods', 'blight_wasp', 'heavy_brass', 'on_hit_trigger', 'tri_fan', 'dive_siren'] },

    // C3: Multicast Swap (identical 6-slot D1 chain, swapping D0 multicast)
    { group: 'Multicast Swap (X+HVY+RVT->HIT->3x+SRN)', label: 'STD: Twin Barrel (2x)', isExperimental: false, moduleIds: ['twin_barrel', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'dive_siren'] },
    { group: 'Multicast Swap (X+HVY+RVT->HIT->3x+SRN)', label: 'STD: Triple Fan (3x)', isExperimental: false, moduleIds: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'dive_siren'] },
    { group: 'Multicast Swap (X+HVY+RVT->HIT->3x+SRN)', label: 'STD: Ripple-Feed Twin (RPL)', isExperimental: false, moduleIds: ['ripple_twin', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'dive_siren'] },
    { group: 'Multicast Swap (X+HVY+RVT->HIT->3x+SRN)', label: 'EXP: Wingtip Pods (WTP)', isExperimental: true, moduleIds: ['wingtip_pods', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'dive_siren'] },

    // C4: Single-Slot Modifier Swap (3x + MOD + SRN; <-RET placed after SRN)
    { group: 'Modifier Swap (3x+X+SRN)', label: 'STD: Heavy Brass (HVY)', isExperimental: false, moduleIds: ['tri_fan', 'heavy_brass', 'dive_siren'] },
    { group: 'Modifier Swap (3x+X+SRN)', label: 'STD: Rapid Breech (RPD)', isExperimental: false, moduleIds: ['tri_fan', 'rapid_breech', 'dive_siren'] },
    { group: 'Modifier Swap (3x+X+SRN)', label: 'STD: Deadeye Lens (CRT)', isExperimental: false, moduleIds: ['tri_fan', 'deadeye_lens', 'dive_siren'] },
    { group: 'Modifier Swap (3x+X+SRN)', label: 'STD: Sniper Choke (CHK)', isExperimental: false, moduleIds: ['tri_fan', 'sniper_choke', 'dive_siren'] },
    { group: 'Modifier Swap (3x+X+SRN)', label: 'EXP: Corkscrew Rifling (SPN)', isExperimental: true, moduleIds: ['tri_fan', 'corkscrew_rifling', 'dive_siren'] },
    { group: 'Modifier Swap (3x+X+SRN)', label: 'EXP: Delayed Afterburner (AFB)', isExperimental: true, moduleIds: ['tri_fan', 'delayed_afterburner', 'dive_siren'] },
    { group: 'Modifier Swap (3x+X+SRN)', label: 'EXP: Thermite Jacket (THM)', isExperimental: true, moduleIds: ['tri_fan', 'thermite_jacket', 'dive_siren'] },
    { group: 'Modifier Swap (3x+X+SRN)', label: 'EXP: Concussive Rivet (CNV)', isExperimental: true, moduleIds: ['tri_fan', 'concussive_rivet', 'dive_siren'] },
    { group: 'Modifier Swap (3x+X+SRN)', label: 'P1: Conductive Coil (STC)', isExperimental: true, moduleIds: ['tri_fan', 'static_coil', 'dive_siren'] },
    { group: 'Modifier Swap (3x+X+SRN)', label: 'P1: Chill Primer (RIM)', isExperimental: true, moduleIds: ['tri_fan', 'brittle_primer', 'dive_siren'] },
    { group: 'Modifier Swap (3x+X+SRN)', label: 'GRAD: Vitriol Coating (VIT)', isExperimental: true, moduleIds: ['tri_fan', 'vitriol_coating', 'dive_siren'] },
    { group: 'Modifier Swap (3x+X+SRN)', label: 'GRAD: Alkahest Catalyst (ALK)', isExperimental: true, moduleIds: ['tri_fan', 'alkahest_catalyst', 'dive_siren'] },

    // C5: Signature Builds (including Phase 1 Ice CC Stress, Lightning Discharge & Corrosive Hive)
    { group: 'Playtest v1.16.0 Signature Builds', label: 'D-6: 3x+WTP+RVT->HIT->HVY+3x+SRN', isExperimental: true, moduleIds: ['tri_fan', 'wingtip_pods', 'rivet_bolt', 'on_hit_trigger', 'heavy_brass', 'tri_fan', 'dive_siren'] },
    { group: 'Playtest v1.16.0 Signature Builds', label: 'Cryo: 3x+RIM+ICE->SHT->3x+PNC', isExperimental: true, moduleIds: ['tri_fan', 'brittle_primer', 'hoarfrost_needle', 'on_shatter_trigger', 'tri_fan', 'glacial_pincer'] },
    { group: 'Playtest v1.16.0 Signature Builds', label: 'Cryo Stress: 3x+2x+RIM+ICE (DR CC)', isExperimental: true, moduleIds: ['tri_fan', 'twin_barrel', 'brittle_primer', 'hoarfrost_needle'] },
    { group: 'Playtest v1.16.0 Signature Builds', label: 'Volt: 3x+CRT+STC+BLT->HIT->ARC', isExperimental: true, moduleIds: ['tri_fan', 'deadeye_lens', 'static_coil', 'ball_lightning', 'on_hit_trigger', 'arc_spark'] },
    { group: 'Playtest v1.16.0 Signature Builds', label: 'Corr: 3x+VIT+VTR->HIT->ALK+3x+WSP', isExperimental: true, moduleIds: ['tri_fan', 'vitriol_coating', 'vitriol_ampoule', 'on_hit_trigger', 'alkahest_catalyst', 'tri_fan', 'blight_wasp'] },
    { group: 'Playtest v1.16.0 Signature Builds', label: 'D-13: 3x+WTP+VTX+HVY->HIT->3x+RAY', isExperimental: true, moduleIds: ['tri_fan', 'wingtip_pods', 'magneto_snare', 'heavy_brass', 'on_hit_trigger', 'tri_fan', 'carbon_beam'] },
    { group: 'Playtest v1.16.0 Signature Builds', label: 'D-15: 3x+WTP+CHF+HVY->HIT->3x+CHK+RAY', isExperimental: true, moduleIds: ['tri_fan', 'wingtip_pods', 'propwash_chaff', 'heavy_brass', 'on_hit_trigger', 'tri_fan', 'sniper_choke', 'carbon_beam'] },
  ];
}

function runExperimentalPowerAudit(seed: number, itemLevel: number, rarity: Rarity): string[] {
  const specs = getExperimentalBenchmarkSpecs();
  const failures: string[] = [];
  const groups = Array.from(new Set(specs.map((s) => s.group)));

  console.log(`\n--- Suite C: Phase 1 & Graduated Module 60Hz Power Audit (Lv ${itemLevel} Ace) ---`);
  for (const group of groups) {
    const groupSpecs = specs.filter((s) => s.group === group);
    const results = groupSpecs.map((spec, idx) => {
      const weapon = makeWeapon(spec.moduleIds.length, rarity, itemLevel);
      const plan = compileCastPlan(weapon, buildSlots(spec.moduleIds, rarity, itemLevel));
      const stat = evaluateCastPlan(plan, weapon);
      const simSeed = seed + 40_000 + groups.indexOf(group) * 100 + idx * 7;
      const boss = simulatePlan60Hz(plan, 'boss', 6.5, simSeed, 4500);
      const swarm = simulatePlan60Hz(plan, 'swarm', 6.5, simSeed + 1, 1800);
      if (boss.sawNaN || swarm.sawNaN) {
        failures.push(`Suite C [${spec.label}]: NaN detected`);
      }
      return {
        spec,
        staticBoss: stat.singleTargetDps,
        liveBoss: boss.liveDps,
        bossDrift: driftPct(boss.liveDps, stat.singleTargetDps),
        staticSwarm: stat.swarmDps,
        liveSwarm: swarm.liveDps,
        swarmDrift: driftPct(swarm.liveDps, stat.swarmDps),
        peakB: Math.max(boss.peakActiveBullets, swarm.peakActiveBullets),
      };
    });

    const stdRows = results.filter((r) => !r.spec.isExperimental);
    const stdMedBoss = stdRows.length > 0 ? Math.max(1, median(stdRows.map((r) => r.liveBoss))) : 0;
    const stdMedSwarm = stdRows.length > 0 ? Math.max(1, median(stdRows.map((r) => r.liveSwarm))) : 0;

    console.log(`\n  [${group}]`);
    console.log(
      '  | Build                                    | Static ST | Live ST | vsStd | Drift  | Static SW | Live SW | vsStd | SWDrift |'
    );
    console.log(
      '  | ---------------------------------------- | --------- | ------- | ----- | ------ | --------- | ------- | ----- | ------- |'
    );
    for (const r of results) {
      const bRatio = stdMedBoss > 0 ? `${(r.liveBoss / stdMedBoss).toFixed(2)}x` : '-';
      const sRatio = stdMedSwarm > 0 ? `${(r.liveSwarm / stdMedSwarm).toFixed(2)}x` : '-';
      const bDriftStr = `${r.bossDrift >= 0 ? '+' : ''}${r.bossDrift}%`;
      const sDriftStr = `${r.swarmDrift >= 0 ? '+' : ''}${r.swarmDrift}%`;
      console.log(
        `  | ${r.spec.label.slice(0, 40).padEnd(40)} | ${String(r.staticBoss).padStart(9)} | ${String(r.liveBoss).padStart(7)} | ${bRatio.padStart(5)} | ${bDriftStr.padStart(6)} | ${String(r.staticSwarm).padStart(9)} | ${String(r.liveSwarm).padStart(7)} | ${sRatio.padStart(5)} | ${sDriftStr.padStart(7)} |`
      );
    }
  }

  return failures;
}

// ==================== CLI ENTRYPOINT ====================

function parseNumericArg(prefix: string, fallback: number): number {
  const found = process.argv.find((a) => a.startsWith(prefix));
  if (!found) return fallback;
  const parsed = Number(found.slice(prefix.length));
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

function main(): void {
  const seed = parseNumericArg('--seed=', 20261208);
  const fuzzCount = parseNumericArg('--count=', 48);
  const strictFuzzer = process.argv.includes('--strict');

  const startMs = Date.now();
  const projectiles = ALL_MODULE_ARCHETYPES.filter((id) => MODULE_BLUEPRINTS[id].kind === 'projectile');
  const triggers = ALL_MODULE_ARCHETYPES.filter((id) => MODULE_BLUEPRINTS[id].kind === 'trigger');

  console.log('\n================================================================================');
  console.log('WINGHOUND SCALABLE 60HZ COMBO PARITY & COMBINATORIAL FUZZER AUDIT');
  console.log('================================================================================');
  console.log(
    `Auto-discovered ${ALL_MODULE_ARCHETYPES.length} modules (${projectiles.length} projectiles × ${triggers.length} triggers = ${projectiles.length * triggers.length} pairwise tests) | Seed=${seed} | Fuzzed=${fuzzCount}`
  );

  // --- SUITE A ---
  const suiteA = runPairwiseMatrix();
  console.log(`\n--- Suite A: Auto-Discovered Pairwise Projectile × Trigger Matrix (${suiteA.rows.length} pairs) ---`);
  const deadPairs = suiteA.rows.filter((r) => r.deadPairExpected);
  console.log(
    `  Dead 0-Bounce Pairs Checked: ${deadPairs.length} (misfires=${deadPairs.filter((r) => r.issue !== null).length}) | Active Pairs Checked: ${suiteA.rows.length - deadPairs.length}`
  );
  if (suiteA.hardFailures.length === 0) {
    console.log('  [PASS] Zero NaN, zero cap saturation, zero dead-pair misfires, and 100% active trigger liveness.');
  } else {
    for (const f of suiteA.hardFailures) console.log(`  [FAIL] ${f}`);
  }
  if (suiteA.driftWarnings.length > 0) {
    console.log(`  Pairwise Drift Notes (${suiteA.driftWarnings.length} pairs with |Boss drift| > 45%):`);
    for (const w of suiteA.driftWarnings.slice(0, 8)) console.log(`    ${w}`);
    if (suiteA.driftWarnings.length > 8) {
      console.log(`    ...and ${suiteA.driftWarnings.length - 8} more.`);
    }
  }

  // --- SUITE B ---
  const itemLevel = 55;
  const rarity: Rarity = 'ace';
  const curated = getCuratedStressSpecs();
  // Sim seeds derive from position, so forked presets go last to keep every other row comparable.
  const specs = [
    ...curated.filter((s) => !s.forked),
    ...generateFuzzedCombos(seed, fuzzCount),
    ...curated.filter((s) => s.forked),
  ];
  const rows: ComboAuditRow[] = [];
  const suiteBFailures: string[] = [];

  for (let idx = 0; idx < specs.length; idx += 1) {
    const spec = specs[idx];
    const weapon = spec.forked
      ? createWeaponItem(spec.forked.archetypeId, rarity, {
          forcedSlots: 9,
          forcedLockedSlots: {},
          itemLevel,
        })
      : makeWeapon(spec.moduleIds.length, rarity, itemLevel);
    const plan = compileCastPlan(
      weapon,
      spec.forked
        ? buildForkedSlots(weapon, spec.forked.stem, spec.forked.lanes)
        : buildSlots(spec.moduleIds, rarity, itemLevel)
    );
    const stat = evaluateCastPlan(plan, weapon);

    const simSeed = seed + 9001 + idx * 17;
    const boss = simulatePlan60Hz(plan, 'boss', 6.5, simSeed, 4500);
    const swarm = simulatePlan60Hz(plan, 'swarm', 6.5, simSeed + 1, 1800);

    const bDrift = driftPct(boss.liveDps, stat.singleTargetDps);
    const sDrift = driftPct(swarm.liveDps, stat.swarmDps);
    const flags: string[] = [];

    if (boss.sawNaN || swarm.sawNaN) {
      flags.push('NaN');
      suiteBFailures.push(`${spec.label} [${formatChainCodes(spec.moduleIds)}]: NaN detected`);
    }
    const maxCapFrames = Math.max(boss.capHitFrames, swarm.capHitFrames);
    if (maxCapFrames >= Math.floor(boss.totalFrames * 0.4)) {
      flags.push(`CAP_SAT(${maxCapFrames}f)`);
      suiteBFailures.push(
        `${spec.label} [${formatChainCodes(spec.moduleIds)}]: sustained bullet-cap saturation (${maxCapFrames}/${boss.totalFrames} frames)`
      );
    }

    const liveToStaticBoss = stat.singleTargetDps > 0 ? boss.liveDps / stat.singleTargetDps : 1;
    if (spec.strictMaxUnderScoreRatio && liveToStaticBoss > spec.strictMaxUnderScoreRatio) {
      flags.push(`UNDER_SCORED(${liveToStaticBoss.toFixed(2)}×)`);
      suiteBFailures.push(
        `Curated Hidden-Power Drift: ${spec.label} -> Live=${boss.liveDps} vs Static=${stat.singleTargetDps} (${liveToStaticBoss.toFixed(2)}× > ${spec.strictMaxUnderScoreRatio}×)`
      );
    } else if (liveToStaticBoss > 1.55 && boss.liveDps >= 600) {
      flags.push(`UNDER_SCORED(${liveToStaticBoss.toFixed(2)}×)`);
      if (strictFuzzer) {
        suiteBFailures.push(
          `Strict Fuzzer Under-Score: ${spec.label} [${formatChainCodes(spec.moduleIds)}] -> Live=${boss.liveDps} vs Static=${stat.singleTargetDps} (${liveToStaticBoss.toFixed(2)}×)`
        );
      }
    }

    if (stat.singleTargetDps >= 600 && liveToStaticBoss < 0.35) {
      flags.push(`OVER_SCORED(${liveToStaticBoss.toFixed(2)}×)`);
    }

    rows.push({
      label: spec.label,
      category: spec.category,
      template: spec.template,
      chainCode: formatChainCodes(spec.moduleIds),
      staticBoss: stat.singleTargetDps,
      liveBoss: boss.liveDps,
      bossDrift: bDrift,
      staticSwarm: stat.swarmDps,
      liveSwarm: swarm.liveDps,
      swarmDrift: sDrift,
      peakBullets: Math.max(boss.peakActiveBullets, swarm.peakActiveBullets),
      capHitFrames: maxCapFrames,
      sawNaN: boss.sawNaN || swarm.sawNaN,
      flags,
    });
  }

  // Flag extreme live DPS outliers among fuzzed builds
  const fuzzedRows = rows.filter((r) => r.category === 'fuzzed');
  const medFuzzedBoss = Math.max(1, median(fuzzedRows.map((r) => r.liveBoss)));
  for (const r of fuzzedRows) {
    if (r.liveBoss > medFuzzedBoss * 3.2) {
      r.flags.push(`LIVE_OUTLIER(${(r.liveBoss / medFuzzedBoss).toFixed(1)}×med)`);
    }
  }

  console.log(`\n--- Suite B1: Curated Stress & Regression Combos (Lv ${itemLevel} Ace · 60Hz Boss & Swarm) ---`);
  console.log(
    '| Regression Build                                         | Static ST | Live ST | Drift  | Static SW | Live SW | PeakB | Status |'
  );
  console.log(
    '| -------------------------------------------------------- | --------- | ------- | ------ | --------- | ------- | ----- | ------ |'
  );
  for (const r of rows.filter((x) => x.category === 'curated')) {
    const dStr = `${r.bossDrift >= 0 ? '+' : ''}${r.bossDrift}%`;
    const status = r.flags.length > 0 ? r.flags.join(', ') : 'OK';
    console.log(
      `| ${r.label.slice(0, 56).padEnd(56)} | ${String(r.staticBoss).padStart(9)} | ${String(r.liveBoss).padStart(7)} | ${dStr.padStart(6)} | ${String(r.staticSwarm).padStart(9)} | ${String(r.liveSwarm).padStart(7)} | ${String(r.peakBullets).padStart(5)} | ${status} |`
    );
  }

  const underScored = fuzzedRows
    .filter((r) => r.flags.some((f) => f.startsWith('UNDER_SCORED')))
    .sort((a, b) => b.bossDrift - a.bossDrift);
  const overScored = fuzzedRows
    .filter((r) => r.flags.some((f) => f.startsWith('OVER_SCORED')))
    .sort((a, b) => a.bossDrift - b.bossDrift);
  const liveOutliers = [...fuzzedRows]
    .sort((a, b) => b.liveBoss - a.liveBoss)
    .slice(0, 5);

  console.log(
    `\n--- Suite B2: Seeded Combinatorial Fuzzer (${fuzzedRows.length} builds · Median Live Boss DPS = ${Math.round(medFuzzedBoss)}) ---`
  );
  console.log(
    `  Hidden-Power Under-Scored (>1.55×): ${underScored.length}/${fuzzedRows.length} | Phantom Over-Scored (<0.35×): ${overScored.length}/${fuzzedRows.length}`
  );
  console.log('  Top 5 Highest Live Boss DPS Fuzzed Combos:');
  for (const r of liveOutliers) {
    const dStr = `${r.bossDrift >= 0 ? '+' : ''}${r.bossDrift}%`;
    console.log(
      `    ${r.label} (${r.template}) [${r.chainCode}] -> Live=${r.liveBoss} (Static=${r.staticBoss}, ${dStr}, ${(r.liveBoss / medFuzzedBoss).toFixed(2)}×med, peak=${r.peakBullets})`
    );
  }
  if (underScored.length > 0) {
    console.log('  Hidden-Power Drift Watchlist (Live > 1.55× Static):');
    for (const r of underScored.slice(0, 6)) {
      console.log(
        `    ${r.label} (${r.template}) [${r.chainCode}] -> Live=${r.liveBoss} vs Static=${r.staticBoss} (+${r.bossDrift}%)`
      );
    }
  }
  if (overScored.length > 0) {
    console.log('  Over-Scored Watchlist (Live < 0.35× Static):');
    for (const r of overScored.slice(0, 6)) {
      console.log(
        `    ${r.label} (${r.template}) [${r.chainCode}] -> Live=${r.liveBoss} vs Static=${r.staticBoss} (${r.bossDrift}%)`
      );
    }
  }

  // --- SUITE C ---
  const suiteCFailures = runExperimentalPowerAudit(seed, itemLevel, rarity);

  const allFailures = [...suiteA.hardFailures, ...suiteBFailures, ...suiteCFailures];
  const elapsedSec = ((Date.now() - startMs) / 1000).toFixed(2);
  console.log('\n--- Combo Audit Gate Summary ---');
  if (allFailures.length === 0) {
    console.log(
      `  [PASS] All ${suiteA.rows.length} pairwise pairs + ${rows.length} multi-slot builds + ${getExperimentalBenchmarkSpecs().length} experimental head-to-head builds passed in ${elapsedSec}s.`
    );
    process.exit(0);
  } else {
    for (const f of allFailures) console.log(`  [FAIL] ${f}`);
    console.log(`  Completed with ${allFailures.length} failure(s) in ${elapsedSec}s.`);
    process.exit(1);
  }
}

main();
