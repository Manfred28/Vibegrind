/**
 * Shared 8-Scenario Live 60Hz Harness (Phase 0 · ORD-R9).
 *
 * Strictly module-agnostic: actors are placed and moved purely by ScenarioId,
 * never by projectile archetype or module ID.
 * Shared across `scenarioAudit.ts`, `playtest.ts`, `comboAudit.ts`, and `elementalBalanceAudit.ts`.
 */
import { buildDevBTierKitForDarkDepth } from '../../src/game/campaign';
import {
  compileDefenseProfile,
  computeEvadeChance,
  computeShieldAndHullHit,
  getScaledEnemyAttack,
  stepEvasionEntropy,
} from '../../src/game/defenseCompiler';
import {
  clearWorldPools,
  createInitialWorldState,
  ENEMY_BULLET_CAP,
  EnemyKind,
  EnemyUnit,
  EngineWorldState,
  PLAYER_BULLET_CAP,
  PLAYER_HITBOX_RADIUS,
  rebuildEnemySpatialGrid,
  spawnEnemyBullet,
  WORLD_H,
  WORLD_W,
} from '../../src/game/engineState';
import type { EnemyBulletStyle } from '../../src/game/sprites';
import { isBossKind } from '../../src/game/enemies/enemyMeta';
import type { ScenarioId } from '../../src/game/moduleRoles';
import {
  emitCastNode,
  triggerCorrosiveContagion,
  updateDelayedMythicCasts,
  updateFireZonesAndStatus,
  updatePlayerBullets,
  updateSirenDrops,
} from '../../src/game/ordnanceCombat';
import { getEnemyHpScale } from '../../src/game/progression';
import type { CastPlan } from '../../src/game/types';
import { collectScenarioMetrics, type ScenarioRunMetrics } from './metrics';

export type ScenarioPilotMode = 'scripted' | 'bot';

export interface ScenarioDef {
  id: ScenarioId;
  label: string;
  pilotMode: ScenarioPilotMode;
  useSurvivalScore: boolean;
  durationSec: number;
  packSize: number;
  isBossPrimary: boolean;
}

export const SCENARIOS: Record<ScenarioId, ScenarioDef> = {
  boss: {
    id: 'boss',
    label: 'Boss',
    pilotMode: 'scripted',
    useSurvivalScore: false,
    durationSec: 12,
    packSize: 0,
    isBossPrimary: true,
  },
  pack_front: {
    id: 'pack_front',
    label: 'Front Pack',
    pilotMode: 'scripted',
    useSurvivalScore: false,
    durationSec: 14,
    packSize: 8,
    isBossPrimary: false,
  },
  ring_360: {
    id: 'ring_360',
    label: '360° Swarm',
    pilotMode: 'bot',
    useSurvivalScore: true,
    durationSec: 14,
    packSize: 12,
    isBossPrimary: false,
  },
  divers: {
    id: 'divers',
    label: 'Divers',
    pilotMode: 'bot',
    useSurvivalScore: true,
    durationSec: 14,
    packSize: 10,
    isBossPrimary: false,
  },
  armored: {
    id: 'armored',
    label: 'Armored',
    pilotMode: 'scripted',
    useSurvivalScore: false,
    durationSec: 14,
    packSize: 4,
    isBossPrimary: false,
  },
  snipers: {
    id: 'snipers',
    label: 'Snipers',
    pilotMode: 'bot',
    useSurvivalScore: true,
    durationSec: 14,
    packSize: 5,
    isBossPrimary: false,
  },
  bullet_hell: {
    id: 'bullet_hell',
    label: 'Bullet Hell',
    pilotMode: 'bot',
    useSurvivalScore: true,
    durationSec: 12,
    packSize: 0,
    isBossPrimary: true,
  },
  boss_adds: {
    id: 'boss_adds',
    label: 'Boss + Adds',
    pilotMode: 'scripted',
    useSurvivalScore: false,
    durationSec: 14,
    packSize: 6,
    isBossPrimary: true,
  },
};

export interface ScenarioEnemyOptions {
  armor?: number;
  level?: number;
  isElite?: boolean;
  isMiniboss?: boolean;
  fireCooldown?: number;
  orbitDir?: number;
}

/**
 * Single unified scenario enemy factory (ORD-R9 — replaces duplicate makeDummyEnemy / makeArenaEnemy copies).
 */
export function makeScenarioEnemy(
  id: number,
  kind: EnemyKind,
  x: number,
  y: number,
  radius: number,
  hp: number,
  opts?: ScenarioEnemyOptions
): EnemyUnit {
  const armor = opts?.armor ?? 0;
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
    armor,
    maxArmor: armor,
    armorBrokenTimer: 0,
    level: opts?.level ?? 55,
    scoreValue: 100,
    fireCooldown: opts?.fireCooldown ?? 99,
    stateTimer: 0,
    phase: 1,
    angle: Math.PI / 2,
    spiralAngle: 0,
    orbitDir: opts?.orbitDir ?? 0,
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
    rimeStacks: 0,
    rimeTimer: 0,
    rimeStoredPower: 0,
    frozenTimer: 0,
    freezeDrLevel: 0,
    freezeDrTimer: 0,
    frostboundTimer: 0,
    frostboundImmunityTimer: 0,
    chargeStacks: 0,
    chargeTimer: 0,
    isElite: Boolean(opts?.isElite),
    isMiniboss: Boolean(opts?.isMiniboss),
    isTier2: false,
    dropChance: 0,
    telegraphTimer: 0,
    telegraphAngle: Math.PI / 2,
  };
}

export function installSeededRandom(seed: number): () => void {
  const orig = Math.random;
  let s = seed >>> 0;
  Math.random = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  return () => {
    Math.random = orig;
  };
}

export interface ScenarioRuntimeState {
  id: ScenarioId;
  level: number;
  swarmHp: number;
  nextEnemyId: number;
  kills: number;
  addKills: number;
  bossDamage: number;
  addSpawnTimer: number;
  curtainTimer: number;
  curtainAngle: number;
  pilotStrafeDir: number;
  pilotSmoothedVx: number;
  pilotSmoothedVy: number;
  aimJitterTimer: number;
  aimJitterRad: number;
  preferredRangePx: number;
  angleBuckets: Set<number>;
}

/**
 * Computes a module-agnostic preferred standoff distance from the compiled cast plan's
 * physical speed × lifetime envelope (no module IDs or archetype branches, ORD-R9).
 */
export function computePlanPreferredRange(plan: CastPlan): number {
  const root = plan.blocks[0];
  if (!root) return 260;
  const reach =
    root.beamRange > 0
      ? root.beamRange * 0.55
      : root.orbitRadius > 0
        ? Math.max(105, root.orbitRadius + 30)
        : Math.max(120, root.speed * root.lifetime * 0.55);
  return Math.max(130, Math.min(310, reach));
}

function applyReferenceDefenseProfile(world: EngineWorldState, level: number): void {
  const depth = Math.max(1, Math.min(50, Math.round(level - 40)));
  const kit = buildDevBTierKitForDarkDepth(depth);
  const profile = compileDefenseProfile(kit.defenseGrid, kit.equippedRelics);
  world.defenseProfile = profile;
  world.player.maxHp = profile.maxHull;
  world.player.hp = profile.maxHull;
  world.player.maxShield = profile.maxShield;
  world.player.shield = profile.maxShield;
  world.player.invulnTimer = 0;
  world.player.esDelayTimer = 0;
  world.player.evasionEntropy = 0;
}

const PACK_FRONT_OFFSETS: ReadonlyArray<{ ox: number; oy: number; phase: number }> = [
  { ox: -54, oy: -42, phase: 0.0 },
  { ox: 0, oy: -52, phase: 0.8 },
  { ox: 54, oy: -42, phase: 1.6 },
  { ox: -60, oy: 6, phase: 2.4 },
  { ox: 0, oy: 0, phase: 3.2 },
  { ox: 60, oy: 6, phase: 4.0 },
  { ox: -36, oy: 48, phase: 4.8 },
  { ox: 36, oy: 48, phase: 5.6 },
];

export function setupScenario(
  world: EngineWorldState,
  id: ScenarioId,
  seed: number,
  opts?: { level?: number; swarmHpOverride?: number; preferredRangePx?: number }
): ScenarioRuntimeState {
  const restore = installSeededRandom(seed);
  try {
    clearWorldPools(world);
    world.enemies = [];
    world.stageDamageDealt = 0;

    const level = opts?.level ?? 55;
    const swarmHp = opts?.swarmHpOverride ?? Math.round(220 * getEnemyHpScale(level));
    applyReferenceDefenseProfile(world, level);

    const p = world.player;
    p.x = WORLD_W * 0.5;
    p.y = id === 'boss' || id === 'boss_adds' || id === 'bullet_hell' ? 428 : WORLD_H * 0.55;
    p.vx = 0;
    p.vy = 0;
    p.aimAngle = -Math.PI / 2;
    p.fireTimer = 0.02;
    p.castBlockCursor = 0;

    const state: ScenarioRuntimeState = {
      id,
      level,
      swarmHp,
      nextEnemyId: 1,
      kills: 0,
      addKills: 0,
      bossDamage: 0,
      addSpawnTimer: 3.0,
      curtainTimer: 0.25,
      curtainAngle: 0,
      pilotStrafeDir: 1,
      pilotSmoothedVx: 0,
      pilotSmoothedVy: 0,
      aimJitterTimer: 0,
      aimJitterRad: 0,
      preferredRangePx: opts?.preferredRangePx ?? 260,
      angleBuckets: new Set<number>(),
    };

    if (id === 'boss' || id === 'bullet_hell') {
      world.enemies.push(
        makeScenarioEnemy(
          state.nextEnemyId++,
          'boss_zeppelin',
          WORLD_W * 0.5,
          128,
          52,
          80_000_000,
          { level, fireCooldown: 0.5 }
        )
      );
    } else if (id === 'pack_front') {
      const cx = p.x;
      const cy = p.y - 260;
      for (let i = 0; i < PACK_FRONT_OFFSETS.length; i += 1) {
        const a = PACK_FRONT_OFFSETS[i];
        world.enemies.push(
          makeScenarioEnemy(
            state.nextEnemyId++,
            'tabby_scout',
            cx + a.ox,
            cy + a.oy,
            22,
            swarmHp,
            { level, orbitDir: i }
          )
        );
      }
    } else if (id === 'ring_360') {
      p.x = WORLD_W * 0.5;
      p.y = WORLD_H * 0.5;
      const count = 12;
      for (let i = 0; i < count; i += 1) {
        const ang = (i / count) * Math.PI * 2;
        const r = 180 + (i % 3) * 55;
        const u = makeScenarioEnemy(
          state.nextEnemyId++,
          'void_locust',
          p.x + Math.cos(ang) * r,
          p.y + Math.sin(ang) * r,
          20,
          Math.max(50, Math.round(swarmHp * 0.5)),
          { level, orbitDir: i, fireCooldown: 1.6 + (i % 4) * 0.45 }
        );
        u.orbitAngle = ang;
        u.orbitCenterX = r;
        world.enemies.push(u);
      }
    } else if (id === 'divers') {
      p.x = WORLD_W * 0.5;
      p.y = WORLD_H * 0.5;
      for (let i = 0; i < 10; i += 1) {
        world.enemies.push(spawnDiver(state, i));
      }
    } else if (id === 'armored') {
      const cx = p.x;
      const cy = p.y - 240;
      const totalEhp = Math.round(swarmHp * 2.5);
      const armor = Math.round(totalEhp * 0.6);
      const hp = Math.max(40, totalEhp - armor);
      const xs = [-135, -45, 45, 135];
      for (let i = 0; i < xs.length; i += 1) {
        world.enemies.push(
          makeScenarioEnemy(
            state.nextEnemyId++,
            'magma_tortie',
            cx + xs[i],
            cy + (i % 2 === 0 ? -18 : 18),
            26,
            hp,
            { level, armor, orbitDir: i }
          )
        );
      }
    } else if (id === 'snipers') {
      p.x = WORLD_W * 0.5;
      p.y = WORLD_H * 0.72;
      for (let i = 0; i < 5; i += 1) {
        const frac = i / 4 - 0.5;
        const ang = -Math.PI / 2 + frac * ((160 * Math.PI) / 180);
        const r = 420 + (i % 2) * 80;
        const sx = Math.max(70, Math.min(WORLD_W - 70, p.x + Math.cos(ang) * r));
        const sy = Math.max(70, Math.min(WORLD_H - 90, p.y + Math.sin(ang) * r));
        world.enemies.push(
          makeScenarioEnemy(
            state.nextEnemyId++,
            'siamese_sniper',
            sx,
            sy,
            22,
            Math.round(swarmHp * 0.9),
            { level, orbitDir: i, fireCooldown: 0.7 + i * 0.35 }
          )
        );
      }
    } else if (id === 'boss_adds') {
      world.enemies.push(
        makeScenarioEnemy(
          state.nextEnemyId++,
          'boss_zeppelin',
          WORLD_W * 0.5,
          128,
          52,
          80_000_000,
          { level, fireCooldown: 99 }
        )
      );
      for (let i = 0; i < 6; i += 1) {
        world.enemies.push(spawnBossAdd(state, i));
      }
    }

    return state;
  } finally {
    restore();
  }
}

function spawnDiver(state: ScenarioRuntimeState, slot: number): EnemyUnit {
  const edge = slot % 4;
  const x =
    edge === 0
      ? 120 + Math.random() * (WORLD_W - 240)
      : edge === 1
        ? WORLD_W - 40
        : edge === 2
          ? 120 + Math.random() * (WORLD_W - 240)
          : 40;
  const y =
    edge === 0
      ? 40
      : edge === 1
        ? 100 + Math.random() * (WORLD_H - 200)
        : edge === 2
          ? WORLD_H - 40
          : 100 + Math.random() * (WORLD_H - 200);
  const u = makeScenarioEnemy(
    state.nextEnemyId++,
    'spider_skitter',
    x,
    y,
    21,
    Math.max(50, Math.round(state.swarmHp * 0.6)),
    { level: state.level, orbitDir: slot, fireCooldown: 99 }
  );
  u.dashState = 'approach';
  u.dashTimer = 0.25 + (slot % 5) * 0.18;
  return u;
}

function spawnBossAdd(state: ScenarioRuntimeState, slot: number): EnemyUnit {
  const fromLeft = slot % 2 === 0;
  const x = fromLeft ? 70 : WORLD_W - 70;
  const y = 160 + (slot % 3) * 85;
  return makeScenarioEnemy(
    state.nextEnemyId++,
    'tabby_scout',
    x,
    y,
    22,
    state.swarmHp,
    { level: state.level, orbitDir: slot }
  );
}

/**
 * Updates enemy Freeze / Frostbound / Chill / Charge timers in headless scenario simulations
 * so Ice CC and Lightning Charge behave identically to the live game engine.
 */
export function tickEnemyStatusTimers(world: EngineWorldState, dt: number): void {
  for (const e of world.enemies) {
    if (e.hp <= 0) continue;
    const isRegular = !isBossKind(e.kind) && !e.isMiniboss;
    if (isRegular) {
      world.metrics.regularEnemySec += dt;
    }

    if ((e.frozenTimer ?? 0) > 0) {
      if (isRegular) world.metrics.regularFrozenSec += dt;
      e.frozenTimer = Math.max(0, (e.frozenTimer ?? 0) - dt);
      if (e.frozenTimer <= 0) {
        // Thaw safety rule (Phase 1 §5.1): never fire immediately on thaw; restart interrupted telegraphs
        e.fireCooldown = Math.max(e.fireCooldown, 0.4);
        if (e.telegraphTimer > 0) e.telegraphTimer = 0;
      }
    }

    if ((e.freezeDrTimer ?? 0) > 0) {
      e.freezeDrTimer = Math.max(0, (e.freezeDrTimer ?? 0) - dt);
      if (e.freezeDrTimer <= 0) {
        e.freezeDrLevel = 0;
      }
    }

    if ((e.frostboundTimer ?? 0) > 0) {
      e.frostboundTimer = Math.max(0, (e.frostboundTimer ?? 0) - dt);
      if (e.frostboundTimer <= 0) {
        e.frostboundImmunityTimer = Math.max(e.frostboundImmunityTimer ?? 0, 6.0);
      }
    } else if ((e.frostboundImmunityTimer ?? 0) > 0) {
      e.frostboundImmunityTimer = Math.max(0, (e.frostboundImmunityTimer ?? 0) - dt);
    }

    if ((e.chargeTimer ?? 0) > 0) {
      e.chargeTimer = Math.max(0, (e.chargeTimer ?? 0) - dt);
      if (e.chargeTimer <= 0) {
        e.chargeStacks = 0;
      }
    }
  }
}

export function getEnemyChillMult(e: EnemyUnit): number {
  const stacks = Math.max(0, Math.min(5, e.rimeStacks ?? 0));
  if (stacks <= 0 || (e.rimeTimer ?? 0) <= 0) return 1;
  return Math.pow(0.92, stacks);
}

/**
 * 360° standoff bot steering (Phase 0.2): orbits the primary threat centroid at preferredRangePx,
 * dodges enemy bullets, respects arena margins, and tracks angular coverage around threats.
 */
export function compute360BotControl(
  world: EngineWorldState,
  state: ScenarioRuntimeState,
  dt: number
): { moveX: number; moveY: number; aimAngle: number } {
  const p = world.player;
  const living = world.enemies.filter((e) => e.hp > 0);
  if (living.length === 0) {
    return { moveX: 0, moveY: 0, aimAngle: p.aimAngle };
  }

  // Primary target = nearest living enemy (prioritizing bosses/divers)
  let primary = living[0];
  let bestScore = Infinity;
  let cx = 0;
  let cy = 0;
  for (const e of living) {
    cx += e.x;
    cy += e.y;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    const s = isBossKind(e.kind) ? d * 0.72 : d;
    if (s < bestScore) {
      bestScore = s;
      primary = e;
    }
  }
  cx /= living.length;
  cy /= living.length;

  let fx = 0;
  let fy = 0;

  // Bullet avoidance
  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = world.enemyBullets[i];
    if (!b.active) continue;
    const dx = p.x - b.x;
    const dy = p.y - b.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 190 || dist < 1) continue;
    const closing = (b.vx * dx + b.vy * dy) / dist;
    if (closing > -20) {
      const urgency = ((190 - dist) / 190) * 3.8;
      // Lateral sidestep perpendicular to bullet velocity + slight radial push
      const bSpd = Math.max(1, Math.hypot(b.vx, b.vy));
      const perpX = -b.vy / bSpd;
      const perpY = b.vx / bSpd;
      const side = perpX * dx + perpY * dy >= 0 ? 1 : -1;
      fx += (perpX * side * 0.75 + (dx / dist) * 0.35) * urgency;
      fy += (perpY * side * 0.75 + (dy / dist) * 0.35) * urgency;
    }
  }

  // Enemy body avoidance (critical in divers / ring_360)
  for (const e of living) {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy);
    const keepOut = e.radius + 78;
    if (dist < keepOut && dist > 0.5) {
      const push = ((keepOut - dist) / keepOut) * 3.2;
      fx += (dx / dist) * push;
      fy += (dy / dist) * push;
    }
  }

  // 360° Standoff Ring positioning around threat centroid (Phase 0.2)
  const anchorX = isBossKind(primary.kind) ? primary.x : cx;
  const anchorY = isBossKind(primary.kind) ? primary.y : cy;
  const toPlayerX = p.x - anchorX;
  const toPlayerY = p.y - anchorY;
  const distToAnchor = Math.max(1, Math.hypot(toPlayerX, toPlayerY));
  const rx = toPlayerX / distToAnchor;
  const ry = toPlayerY / distToAnchor;

  // Record angular sector (15° buckets) for >180° coverage validation
  const angleFromCentroid = Math.atan2(toPlayerY, toPlayerX);
  const bucket = Math.floor((((angleFromCentroid + Math.PI) / (Math.PI * 2)) * 24) % 24);
  state.angleBuckets.add(bucket);

  const desiredRange = state.preferredRangePx;
  const radialErr = (desiredRange - distToAnchor) / 120;
  fx += rx * Math.max(-1.2, Math.min(1.2, radialErr)) * 1.1;
  fy += ry * Math.max(-1.2, Math.min(1.2, radialErr)) * 1.1;

  // Tangential orbital strafe (~0.6 rad/s)
  const tx = -ry * state.pilotStrafeDir;
  const ty = rx * state.pilotStrafeDir;
  fx += tx * 1.15;
  fy += ty * 1.15;

  // Boss below-bias without parking on top
  if (isBossKind(primary.kind) && p.y < primary.y + 150) {
    fy += 1.4;
  }

  // Arena edge margins
  if (p.x < 96) {
    fx += ((96 - p.x) / 96) * 3.4;
    if (state.pilotStrafeDir < 0) state.pilotStrafeDir = 1;
  }
  if (p.x > WORLD_W - 96) {
    fx -= ((p.x - (WORLD_W - 96)) / 96) * 3.4;
    if (state.pilotStrafeDir > 0) state.pilotStrafeDir = -1;
  }
  if (p.y < 96) fy += ((96 - p.y) / 96) * 3.2;
  if (p.y > WORLD_H - 80) fy -= ((p.y - (WORLD_H - 80)) / 80) * 3.4;

  const mag = Math.hypot(fx, fy);
  const dx = mag > 0.12 ? fx / Math.max(1, mag) : 0;
  const dy = mag > 0.12 ? fy / Math.max(1, mag) : 0;

  const blend = Math.min(1, dt * 10);
  state.pilotSmoothedVx += (dx - state.pilotSmoothedVx) * blend;
  state.pilotSmoothedVy += (dy - state.pilotSmoothedVy) * blend;

  // Aim at primary target with slight human jitter
  state.aimJitterTimer -= dt;
  if (state.aimJitterTimer <= 0) {
    state.aimJitterTimer = 0.3 + Math.random() * 0.2;
    state.aimJitterRad = ((Math.random() * 2 - 1) * 3.5 * Math.PI) / 180;
  }
  const leadX = primary.x + primary.vx * 0.14;
  const leadY = primary.y + primary.vy * 0.14;
  const aimAngle = Math.atan2(leadY - p.y, leadX - p.x) + state.aimJitterRad;

  return { moveX: state.pilotSmoothedVx, moveY: state.pilotSmoothedVy, aimAngle };
}

function applyPlayerDamageInScenario(
  world: EngineWorldState,
  rawDamage: number,
  accuracy: number,
  isHeavy: boolean,
  isBoss: boolean
): void {
  const p = world.player;
  if (p.invulnTimer > 0) return;
  const evadeChance = computeEvadeChance(
    world.defenseProfile.evasion,
    accuracy,
    world.defenseProfile.evasionCap
  );
  const ev = stepEvasionEntropy(p.evasionEntropy, evadeChance);
  p.evasionEntropy = ev.nextEntropy;
  if (!ev.hit) return;

  const res = computeShieldAndHullHit(
    world.defenseProfile,
    p.shield,
    rawDamage,
    isHeavy,
    isBoss
  );
  p.shield = Math.max(0, p.shield - res.shieldAbsorbed);
  p.esDelayTimer = world.defenseProfile.esRechargeDelay;
  if (res.hullDamage > 0) {
    world.metrics.hullDamageTaken += res.hullDamage;
    p.hp = Math.max(1, p.hp - res.hullDamage); // keep pilot alive to measure full-window damage taken
  }
  p.invulnTimer = 0.35;
}

export function stepScenario(
  world: EngineWorldState,
  state: ScenarioRuntimeState,
  t: number,
  dt: number
): void {
  const p = world.player;
  const def = SCENARIOS[state.id];

  // 1. Player movement & aiming
  if (def.pilotMode === 'bot') {
    const ctrl = compute360BotControl(world, state, dt);
    const moveSpeed = 305;
    p.vx = ctrl.moveX * moveSpeed;
    p.vy = ctrl.moveY * moveSpeed;
    p.x = Math.max(52, Math.min(WORLD_W - 52, p.x + p.vx * dt));
    p.y = Math.max(52, Math.min(WORLD_H - 52, p.y + p.vy * dt));
    p.aimAngle = ctrl.aimAngle;
  } else {
    // Deterministic scripted strafe (module-agnostic)
    const prevX = p.x;
    p.x = WORLD_W * 0.5 + Math.sin(t * 1.15) * 145;
    p.vx = (p.x - prevX) / Math.max(0.001, dt);
    p.vy = 0;

    // Aim at primary living target
    let target: EnemyUnit | null = null;
    let bestD = Infinity;
    for (const e of world.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      const score = isBossKind(e.kind) && state.id === 'boss' ? d * 0.5 : d;
      if (score < bestD) {
        bestD = score;
        target = e;
      }
    }
    if (target) {
      p.aimAngle = Math.atan2(target.y - p.y, target.x - p.x);
    } else {
      p.aimAngle = -Math.PI / 2;
    }
  }

  // Player shield regen & invuln tick
  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  if (p.esDelayTimer > 0) {
    p.esDelayTimer = Math.max(0, p.esDelayTimer - dt);
  } else if (p.shield < p.maxShield) {
    p.shield = Math.min(p.maxShield, p.shield + world.defenseProfile.esRechargeRate * dt);
  }

  // 2. Status timers (Freeze, Freeze DR, Frostbound, Charge, Chill) tick inside updateFireZonesAndStatus()

  // 3. Move enemies & emit scenario fire (skip movement/firing while Frozen!)
  const atk = getScaledEnemyAttack('tabby_pellet', state.level, false);
  const heavyAtk = getScaledEnemyAttack('body_collision', state.level, false);

  for (const e of world.enemies) {
    if (e.hp <= 0) continue;
    const isFrozen = (e.frozenTimer ?? 0) > 0;
    if (isFrozen) {
      e.vx = 0;
      e.vy = 0;
      continue;
    }
    const chillMult = getEnemyChillMult(e);
    const frostboundEmitMult = (e.frostboundTimer ?? 0) > 0 ? 0.75 : 1.0;
    e.stateTimer += dt * chillMult;

    if (state.id === 'boss' || (state.id === 'boss_adds' && isBossKind(e.kind))) {
      const targetX = WORLD_W * 0.5 + Math.sin(e.stateTimer * 0.95) * 165;
      const targetY = 128 + Math.cos(e.stateTimer * 0.65) * 18;
      e.vx = (targetX - e.x) / Math.max(0.001, dt);
      e.vy = (targetY - e.y) / Math.max(0.001, dt);
      e.x = targetX;
      e.y = targetY;
    } else if (state.id === 'bullet_hell' && isBossKind(e.kind)) {
      const targetX = WORLD_W * 0.5 + Math.sin(e.stateTimer * 0.75) * 140;
      const targetY = 132 + Math.cos(e.stateTimer * 0.5) * 14;
      e.vx = (targetX - e.x) / Math.max(0.001, dt);
      e.vy = (targetY - e.y) / Math.max(0.001, dt);
      e.x = targetX;
      e.y = targetY;
      state.curtainTimer -= dt * frostboundEmitMult;
      if (state.curtainTimer <= 0) {
        state.curtainTimer = 0.28;
        state.curtainAngle += 0.34;
        const bossAtk = getScaledEnemyAttack('boss_spread', state.level, true);
        for (let k = 0; k < 7; k += 1) {
          const ang = state.curtainAngle + (k / 7) * Math.PI * 2;
          const style: EnemyBulletStyle = k === 0 ? 'boss_diamond' : 'crimson_orb';
          spawnEnemyBullet(world, e.x, e.y, ang, 210, style === 'boss_diamond' ? 7 : 6, style, bossAtk, 5, undefined, undefined, false, e.kind);
          world.metrics.enemyShotsFired += 1;
        }
        // Aimed 3-way fan toward Barnaby
        const toP = Math.atan2(p.y - e.y, p.x - e.x);
        for (const off of [-0.18, 0, 0.18]) {
          spawnEnemyBullet(world, e.x, e.y, toP + off, 235, 6, 'amber_yarn', bossAtk, 4.5, undefined, undefined, false, e.kind);
          world.metrics.enemyShotsFired += 1;
        }
      }
    } else if (state.id === 'pack_front') {
      const slot = e.orbitDir % PACK_FRONT_OFFSETS.length;
      const a = PACK_FRONT_OFFSETS[slot];
      const tx = WORLD_W * 0.5 + a.ox + Math.sin(e.stateTimer * 1.05 + a.phase) * 30;
      const ty = p.y - 260 + a.oy + Math.cos(e.stateTimer * 0.8 + a.phase) * 20;
      e.vx = (tx - e.x) / Math.max(0.001, dt);
      e.vy = (ty - e.y) / Math.max(0.001, dt);
      e.x = tx;
      e.y = ty;
    } else if (state.id === 'armored') {
      const slot = e.orbitDir % 4;
      const xs = [-135, -45, 45, 135];
      const tx = WORLD_W * 0.5 + xs[slot] + Math.sin(e.stateTimer * 0.65 + slot) * 24;
      const ty = p.y - 240 + (slot % 2 === 0 ? -18 : 18) + Math.cos(e.stateTimer * 0.5 + slot) * 14;
      e.vx = (tx - e.x) / Math.max(0.001, dt);
      e.vy = (ty - e.y) / Math.max(0.001, dt);
      e.x = tx;
      e.y = ty;
    } else if (state.id === 'ring_360') {
      const orbitR = e.orbitCenterX ?? 240;
      e.orbitAngle = (e.orbitAngle ?? 0) + dt * 0.32 * chillMult;
      const tx = Math.max(48, Math.min(WORLD_W - 48, p.x + Math.cos(e.orbitAngle) * orbitR));
      const ty = Math.max(48, Math.min(WORLD_H - 48, p.y + Math.sin(e.orbitAngle) * orbitR));
      const dx = tx - e.x;
      const dy = ty - e.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const spd = Math.min(180 * chillMult, d * 3.0);
      e.vx = (dx / d) * spd;
      e.vy = (dy / d) * spd;
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      e.fireCooldown -= dt * chillMult;
      if (e.fireCooldown <= 0) {
        e.fireCooldown = 2.4;
        const ang = Math.atan2(p.y - e.y, p.x - e.x);
        spawnEnemyBullet(world, e.x, e.y, ang, 210, 5.5, 'crimson_orb', atk, 4.0, undefined, undefined, false, e.kind);
        world.metrics.enemyShotsFired += 1;
      }
    } else if (state.id === 'divers') {
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const diveSpd = 260 * chillMult;
      if (e.dashState === 'dodge') {
        e.dashTimer = (e.dashTimer ?? 0) - dt;
        e.vx = -(dx / dist) * diveSpd * 0.8;
        e.vy = -(dy / dist) * diveSpd * 0.8;
        if ((e.dashTimer ?? 0) <= 0) e.dashState = 'approach';
      } else {
        e.vx = (dx / dist) * diveSpd;
        e.vy = (dy / dist) * diveSpd;
      }
      e.x = Math.max(24, Math.min(WORLD_W - 24, e.x + e.vx * dt));
      e.y = Math.max(24, Math.min(WORLD_H - 24, e.y + e.vy * dt));

      if (Math.hypot(p.x - e.x, p.y - e.y) <= e.radius + PLAYER_HITBOX_RADIUS) {
        world.metrics.contactHits += 1;
        applyPlayerDamageInScenario(world, heavyAtk.damage, heavyAtk.accuracy, false, false);
        e.dashState = 'dodge';
        e.dashTimer = 0.9;
      }
    } else if (state.id === 'snipers') {
      e.vx = 0;
      e.vy = 0;
      e.fireCooldown -= dt * chillMult;
      if (e.fireCooldown <= 0) {
        e.fireCooldown = 2.0;
        const ang = Math.atan2(p.y - e.y, p.x - e.x);
        const snipeAtk = getScaledEnemyAttack('siamese_needle', state.level, false);
        spawnEnemyBullet(world, e.x, e.y, ang, 310, 5.5, 'magenta_needle', snipeAtk, 4.0, undefined, undefined, false, e.kind);
        world.metrics.enemyShotsFired += 1;
      }
    } else if (state.id === 'boss_adds' && !isBossKind(e.kind)) {
      const slot = e.orbitDir % 6;
      const tx = WORLD_W * 0.5 + (slot - 2.5) * 95 + Math.sin(e.stateTimer + slot) * 28;
      const ty = 225 + (slot % 2) * 58;
      const dx = tx - e.x;
      const dy = ty - e.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const spd = Math.min(165 * chillMult, d * 2.5);
      e.vx = (dx / d) * spd;
      e.vy = (dy / d) * spd;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    }
  }

  // Boss adds periodic trickle respawn
  if (state.id === 'boss_adds') {
    state.addSpawnTimer -= dt;
    if (state.addSpawnTimer <= 0) {
      state.addSpawnTimer = 3.0;
      const currentAdds = world.enemies.filter((u) => !isBossKind(u.kind)).length;
      if (currentAdds < 6) {
        world.enemies.push(spawnBossAdd(state, state.nextEnemyId));
      }
    }
  }

  // 4. Advance enemy bullets & check player hits
  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = world.enemyBullets[i];
    if (!b.active) continue;
    b.lifetime -= dt;
    if (b.lifetime <= 0) {
      b.active = false;
      continue;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < -80 || b.x > WORLD_W + 80 || b.y < -80 || b.y > WORLD_H + 80) {
      b.active = false;
      continue;
    }
    if (Math.hypot(b.x - p.x, b.y - p.y) <= b.radius + PLAYER_HITBOX_RADIUS) {
      applyPlayerDamageInScenario(world, b.damage, b.accuracy, b.isHeavy, Boolean(b.isBoss));
      if (!b.piercesPlayer) b.active = false;
    }
  }
}

/**
 * A whole stage instead of an endless pack: enemies arrive at the pace the live game sends them, then
 * one finale target. Only meaningful with `pack_front`; the run ends when everything is dead.
 */
export interface FieldStageSpec {
  waves: number;
  perWave: number;
  spacingSec: number;
  waveGapSec: number;
  enemyHp: number;
  finaleHp: number;
}

export interface RunScenarioOptions {
  field?: FieldStageSpec;
  level?: number;
  durationSec?: number;
  swarmHpOverride?: number;
}

export function runScenarioSimulation(
  castPlan: CastPlan,
  scenarioId: ScenarioId,
  seed: number,
  opts?: RunScenarioOptions
): ScenarioRunMetrics {
  const restore = installSeededRandom(seed);
  try {
    const world = createInitialWorldState();
    world.castPlan = castPlan;
    const def = SCENARIOS[scenarioId];
    const durationSec = opts?.durationSec ?? def.durationSec;
    const preferredRangePx = computePlanPreferredRange(castPlan);
    const state = setupScenario(world, scenarioId, seed, {
      level: opts?.level ?? 55,
      swarmHpOverride: opts?.swarmHpOverride,
      preferredRangePx,
    });

    const field = opts?.field;
    if (field) world.enemies = [];
    let fieldWave = 1;
    let fieldSpawned = 0;
    let fieldTimer = 0.5;
    /** Sends the next arrival when due; returns false once the finale target is dead. */
    const stepField = (spec: FieldStageSpec, dtSec: number): boolean => {
      fieldTimer -= dtSec;
      const isFinale = fieldWave > spec.waves;
      const waveSize = isFinale ? 1 : spec.perWave;
      if (fieldSpawned >= waveSize) {
        if (world.enemies.length > 0) return true;
        if (isFinale) return false;
        fieldWave += 1;
        fieldSpawned = 0;
        fieldTimer = spec.waveGapSec;
        return true;
      }
      if (fieldTimer > 0) return true;
      const slot = isFinale ? 4 : fieldSpawned % PACK_FRONT_OFFSETS.length;
      world.enemies.push(
        makeScenarioEnemy(
          state.nextEnemyId++,
          isFinale ? 'void_maine_coon' : 'tabby_scout',
          WORLD_W * 0.5 + PACK_FRONT_OFFSETS[slot].ox,
          world.player.y - 260 + PACK_FRONT_OFFSETS[slot].oy,
          isFinale ? 36 : 22,
          isFinale ? spec.finaleHp : spec.enemyHp,
          { level: state.level, orbitDir: slot, isMiniboss: isFinale }
        )
      );
      fieldSpawned += 1;
      fieldTimer = spec.spacingSec;
      return true;
    };

    /**
     * Leads the nearest target with a slight hand wobble. Aiming at its current position lets a narrow
     * gun miss the same weaving enemy forever, which no player would do.
     */
    const aimLikePlayer = (shotSpeed: number): void => {
      const pilot = world.player;
      let target: EnemyUnit | null = null;
      let bestD = Infinity;
      for (const e of world.enemies) {
        const d = Math.hypot(e.x - pilot.x, e.y - pilot.y);
        if (e.hp > 0 && d < bestD) {
          bestD = d;
          target = e;
        }
      }
      if (!target) return;
      const lead = shotSpeed > 0 ? Math.min(0.6, bestD / shotSpeed) : 0;
      pilot.aimAngle =
        Math.atan2(target.y + target.vy * lead - pilot.y, target.x + target.vx * lead - pilot.x) +
        Math.sin(elapsed * 3.1) * 0.06;
    };

    const dt = 1 / 60;
    const steps = Math.ceil(durationSec * 60);
    let elapsed = 0;
    let peakActiveBullets = 0;
    let sawNaN = false;

    const handleDeath = (e: EnemyUnit) => {
      const idx = world.enemies.findIndex((u) => u.id === e.id);
      if (idx === -1) return;
      if (isBossKind(e.kind)) {
        e.hp = e.maxHp;
        return;
      }
      state.kills += 1;
      if (field) {
        world.enemies.splice(idx, 1);
        return;
      }
      if (scenarioId === 'boss_adds') {
        state.addKills += 1;
        world.enemies.splice(idx, 1);
        return;
      }
      if (scenarioId === 'pack_front') {
        const slot = e.orbitDir % PACK_FRONT_OFFSETS.length;
        const a = PACK_FRONT_OFFSETS[slot];
        world.enemies[idx] = makeScenarioEnemy(
          state.nextEnemyId++,
          'tabby_scout',
          WORLD_W * 0.5 + a.ox,
          world.player.y - 260 + a.oy,
          22,
          state.swarmHp,
          { level: state.level, orbitDir: slot }
        );
      } else if (scenarioId === 'armored') {
        const slot = e.orbitDir % 4;
        const xs = [-135, -45, 45, 135];
        const totalEhp = Math.round(state.swarmHp * 2.5);
        const armor = Math.round(totalEhp * 0.6);
        world.enemies[idx] = makeScenarioEnemy(
          state.nextEnemyId++,
          'magma_tortie',
          WORLD_W * 0.5 + xs[slot],
          world.player.y - 240 + (slot % 2 === 0 ? -18 : 18),
          26,
          Math.max(40, totalEhp - armor),
          { level: state.level, armor, orbitDir: slot }
        );
      } else if (scenarioId === 'ring_360') {
        const edge = state.nextEnemyId % 4;
        const rx = edge === 1 ? WORLD_W - 40 : edge === 3 ? 40 : 120 + Math.random() * (WORLD_W - 240);
        const ry = edge === 0 ? 40 : edge === 2 ? WORLD_H - 40 : 100 + Math.random() * (WORLD_H - 200);
        const u = makeScenarioEnemy(
          state.nextEnemyId++,
          'void_locust',
          rx,
          ry,
          20,
          Math.max(50, Math.round(state.swarmHp * 0.5)),
          { level: state.level, orbitDir: e.orbitDir, fireCooldown: 1.8 }
        );
        u.orbitAngle = Math.random() * Math.PI * 2;
        u.orbitCenterX = 180 + (e.orbitDir % 3) * 55;
        world.enemies[idx] = u;
      } else if (scenarioId === 'divers') {
        world.enemies[idx] = spawnDiver(state, e.orbitDir);
      } else if (scenarioId === 'snipers') {
        const slot = e.orbitDir % 5;
        const frac = slot / 4 - 0.5;
        const ang = -Math.PI / 2 + frac * ((160 * Math.PI) / 180);
        const r = 420 + (slot % 2) * 80;
        const sx = Math.max(70, Math.min(WORLD_W - 70, WORLD_W * 0.5 + Math.cos(ang) * r));
        const sy = Math.max(70, Math.min(WORLD_H - 90, WORLD_H * 0.72 + Math.sin(ang) * r));
        world.enemies[idx] = makeScenarioEnemy(
          state.nextEnemyId++,
          'siamese_sniper',
          sx,
          sy,
          22,
          Math.round(state.swarmHp * 0.9),
          { level: state.level, orbitDir: slot, fireCooldown: 1.5 }
        );
      }
    };

    const p = world.player;
    for (let step = 0; step < steps; step += 1) {
      if (field && !stepField(field, dt)) break;
      elapsed += dt;
      world.totalTime += dt;
      world.spawnsThisFrame = 0;

      stepScenario(world, state, elapsed, dt);
      if (field) aimLikePlayer(castPlan.blocks[0]?.speed ?? 0);

      // Fire root cast plan blocks
      if (castPlan.blocks.length > 0) {
        p.fireTimer -= dt;
        if (p.fireTimer <= 0) {
          const blocks = castPlan.blocks;
          const block = blocks[p.castBlockCursor % blocks.length];
          const nextCursor = (p.castBlockCursor + 1) % blocks.length;
          const wrapped = nextCursor === 0;
          p.castBlockCursor = nextCursor;
          const anchorSpeedScale = 1 + (block.anchorAttackSpeedBonus ?? 0) * p.stillnessRatio;
          p.fireTimer = Math.max(
            0.06,
            block.castInterval / anchorSpeedScale + (wrapped ? castPlan.cycleResetDelay : 0)
          );
          const noseX = p.x + Math.cos(p.aimAngle) * 20;
          const noseY = p.y + Math.sin(p.aimAngle) * 20;
          emitCastNode(
            world,
            block,
            noseX,
            noseY,
            p.aimAngle,
            0.75,
            -1,
            (dead) => {
              triggerCorrosiveContagion(world, dead, handleDeath);
              handleDeath(dead);
            }
          );
        }
      }

      rebuildEnemySpatialGrid(world);
      const dmgBefore = world.stageDamageDealt;
      const bossHpBefore =
        scenarioId === 'boss_adds'
          ? (world.enemies.find((u) => isBossKind(u.kind))?.hp ?? 0)
          : 0;
      const deathCb = (dead: EnemyUnit) => {
        triggerCorrosiveContagion(world, dead, handleDeath);
        handleDeath(dead);
      };
      updateDelayedMythicCasts(world, dt, deathCb);
      updatePlayerBullets(world, dt, deathCb);
      updateSirenDrops(world, dt, deathCb);
      updateFireZonesAndStatus(world, dt, deathCb);
      if (scenarioId === 'boss_adds') {
        const bossAfter = world.enemies.find((u) => isBossKind(u.kind));
        if (bossAfter && bossHpBefore > bossAfter.hp) {
          state.bossDamage += bossHpBefore - bossAfter.hp;
        }
      }
      if (!Number.isFinite(world.stageDamageDealt - dmgBefore)) sawNaN = true;

      let active = 0;
      for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
        const b = world.playerBullets[i];
        if (b.active) {
          active += 1;
          if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.damage)) {
            sawNaN = true;
          }
        }
      }
      if (active > peakActiveBullets) peakActiveBullets = active;
    }

    const dps = world.stageDamageDealt / Math.max(0.1, elapsed);
    // Throughput metric: DPS for boss/bullet_hell; effective kill-rate-weighted DPS for packs
    const throughput =
      scenarioId === 'boss' || scenarioId === 'bullet_hell'
        ? dps
        : scenarioId === 'boss_adds'
          ? state.bossDamage / Math.max(0.1, elapsed) * 0.5 +
            (state.addKills * state.swarmHp) / Math.max(0.1, elapsed) * 0.5
          : (state.kills > 0 ? (state.kills * state.swarmHp) / Math.max(0.1, elapsed) : dps * 0.5);

    const angleCoverageDeg = state.angleBuckets.size * 15;
    return collectScenarioMetrics(
      world,
      elapsed,
      state.kills,
      def.packSize,
      throughput,
      peakActiveBullets,
      sawNaN,
      angleCoverageDeg
    );
  } finally {
    restore();
  }
}
