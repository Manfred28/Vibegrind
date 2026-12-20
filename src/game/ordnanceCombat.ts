import { soundEngine } from './audio';
import { MAX_CHAIN_DEPTH } from './chainCompiler';
import { getScaledEnemyAttack } from './defenseCompiler';
import {
  acquireSirenDrop,
  CELL_SIZE,
  ENEMY_BULLET_RADII,
  EnemyUnit,
  EngineWorldState,
  findNearestEnemy,
  GRID_COLS,
  GRID_ROWS,
  hasActiveBountyMutator,
  MAX_ACTIVE_MINES,
  MAX_BOLA_TETHERS,
  MAX_FIRE_ZONES,
  MAX_SIREN_DROPS,
  MAX_SPAWNS_PER_FRAME,
  MAX_VORTEX_ZONES,
  NAPALM_OVERLAP_CAP,
  NAPALM_TICK_INTERVAL,
  PLAYER_BULLET_CAP,
  PlayerBullet,
  resetPlayerBulletExperimentalFields,
  spawnArcBolt,
  spawnBlastRing,
  spawnCorrosiveSplashParticles,
  spawnCryoShatterParticles,
  spawnEnemyBullet,
  spawnExplosionParticles,
  spawnFireZone,
  spawnFloatingText,
  spawnOrRefreshBolaTether,
  spawnParticle,
  spawnPlayerBeam,
  spawnVortexZone,
  VORTEX_TICK_INTERVAL,
  WORLD_H,
  WORLD_W,
} from './engineState';
import {
  ENEMY_ARMOR_BROKEN_DURATION,
  ENEMY_ARMOR_BROKEN_VULN,
  ENEMY_ARMOR_INTACT_DR,
  isSwarmEnemyKind,
  SWARM_TRIGGER_ICD_SEC,
  SWARM_TRIGGER_PROC_COEFF,
} from './progression';
import { isActBossKind } from './radioChatter';
import { isBossKind } from './enemies/enemyMeta';
import type { CastNode, ProjectileArchetype, TriggerBinding } from './types';

// See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
/** Single-target Boss overlap cap for Magneto-Snare vortices (swarms retain full 1.45× cap & pull). */
export const VORTEX_BOSS_OVERLAP_CAP = 1.15;
/** Per-target re-hit ICD for bouncing/returning projectiles to prevent wall-camp multi-frame hits. */
export const SAW_REHIT_ICD_SEC = 0.22;
/** Minimum interval between On-Bounce trigger fires from the same bullet (stops corner double-frame spikes). */
export const BOUNCE_TRIGGER_ICD_SEC = 0.16;
/** Deep Endless Dark (D-15+) spawn-in ward DR so elites/bosses survive to fire their opening volley. */
const SPAWN_WARD_DR = 0.75;

function isTargetOnRehitIcd(b: PlayerBullet, enemyId: number, nowSec: number): boolean {
  for (let i = 0; i < b.rehitCooldownIds.length; i += 1) {
    if (b.rehitCooldownIds[i] === enemyId) {
      return nowSec < b.rehitCooldownUntil[i];
    }
  }
  return false;
}

function recordTargetRehitIcd(
  b: PlayerBullet,
  enemyId: number,
  nowSec: number,
  icdSec = SAW_REHIT_ICD_SEC
): void {
  const until = nowSec + icdSec;
  for (let i = 0; i < b.rehitCooldownIds.length; i += 1) {
    if (b.rehitCooldownIds[i] === enemyId) {
      b.rehitCooldownUntil[i] = until;
      return;
    }
  }
  b.rehitCooldownIds.push(enemyId);
  b.rehitCooldownUntil.push(until);
}

function shouldFireTriggerOnEnemy(world: EngineWorldState, enemy: EnemyUnit): boolean {
  if (!isSwarmEnemyKind(enemy.kind)) return true;
  if (world.swarmTriggerIcd > 0) return false;
  if (Math.random() >= SWARM_TRIGGER_PROC_COEFF) return false;
  world.swarmTriggerIcd = SWARM_TRIGGER_ICD_SEC;
  return true;
}

function acquirePlayerBullet(world: EngineWorldState): PlayerBullet | null {
  for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
    if (!world.playerBullets[i].active) {
      world.activePlayerBulletCount += 1;
      return world.playerBullets[i];
    }
  }
  return null;
}

function releasePlayerBullet(world: EngineWorldState, b: PlayerBullet): void {
  if (b.active) {
    b.active = false;
    world.activePlayerBulletCount = Math.max(0, world.activePlayerBulletCount - 1);
    if (b.projectileType === 'mine') {
      world.activeMineCount = Math.max(0, world.activeMineCount - 1);
    }
  }
}

function pointToSegmentDistSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 <= 0.0001) {
    const ox = px - x1;
    const oy = py - y1;
    return ox * ox + oy * oy;
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  const ox = px - cx;
  const oy = py - cy;
  return ox * ox + oy * oy;
}

function applyConcussiveVulnBonus(
  enemy: EnemyUnit,
  dmg: number,
  concussiveVulnBonus: number
): number {
  if (
    concussiveVulnBonus > 0 &&
    (enemy.armorBrokenTimer > 0 || enemy.sunderTimer > 0 || (enemy.staggerTimer ?? 0) > 0)
  ) {
    return Math.round(dmg * (1 + concussiveVulnBonus));
  }
  return dmg;
}

const MAX_ACTIVE_SPIRES = 3;

function spawnCryoSplinters(
  world: EngineWorldState,
  originX: number,
  originY: number,
  baseAngle: number,
  count: number,
  shardDmg: number,
  depth: number,
  sourceArchetype: ProjectileArchetype,
  ignoreEnemyId: number,
  coneHalfRad?: number
): void {
  const safeCount = Math.max(0, Math.min(8, Math.round(count)));
  if (safeCount <= 0 || shardDmg <= 0) return;
  for (let s = 0; s < safeCount; s += 1) {
    if (world.spawnsThisFrame >= MAX_SPAWNS_PER_FRAME) break;
    const slot = acquirePlayerBullet(world);
    if (!slot) break;
    world.spawnsThisFrame += 1;
    let shardAngle: number;
    if (coneHalfRad !== undefined) {
      const frac = safeCount > 1 ? s / (safeCount - 1) - 0.5 : 0;
      shardAngle = baseAngle + frac * coneHalfRad * 2 + (Math.random() - 0.5) * 0.08;
    } else {
      shardAngle = baseAngle + (s / safeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
    }
    const shardSpd = 640 + Math.random() * 90;

    slot.active = true;
    resetPlayerBulletExperimentalFields(slot);
    slot.x = originX;
    slot.y = originY;
    slot.originX = originX;
    slot.originY = originY;
    slot.vfxSeed = Math.random() * 100;
    slot.angle = shardAngle;
    slot.launchAngle = shardAngle;
    slot.speed = shardSpd;
    slot.baseSpeed = shardSpd;
    slot.vx = Math.cos(shardAngle) * shardSpd;
    slot.vy = Math.sin(shardAngle) * shardSpd;
    slot.radius = 4.2;
    slot.damage = Math.max(2, Math.round(shardDmg));
    slot.baseDamage = slot.damage;
    slot.pierce = 0;
    slot.bounces = 0;
    slot.bounceStacks = 0;
    slot.homing = 0;
    slot.homingMaxTurnRad = 0;
    slot.homingTurnUsedRad = 0;
    slot.lifetime = 0.52;
    slot.age = 0;
    slot.explosionRadius = 0;
    slot.projectileType = 'hoarfrost';
    slot.sourceArchetype = sourceArchetype;
    slot.isShrapnel = true;
    slot.critChance = 0;
    slot.critMult = 1;
    slot.accelMult = 0;
    slot.proximityRadius = 0;
    slot.shrapnelCount = 0;
    slot.shrapnelDamageMult = 0;
    slot.igniteDpsMult = 0;
    slot.igniteDuration = 0;
    slot.burningBonusMult = 0;
    slot.chainJumps = 0;
    slot.chainRange = 0;
    slot.chainFalloff = 0;
    slot.loneBonusMult = 0;
    slot.bounceDamageRamp = 0;
    slot.bounceSpeedRamp = 0;
    slot.maxBounceStacks = 0;
    slot.zoneRadius = 0;
    slot.zoneDuration = 0;
    slot.zoneDpsMult = 0;
    slot.returnApexSec = 0;
    slot.returnDamageBonus = 0;
    slot.hasReversed = false;
    slot.mineArmDelay = 0;
    slot.mineTriggerRadius = 0;
    slot.mineArmed = false;
    slot.vortexRadius = 0;
    slot.vortexDuration = 0;
    slot.vortexPullSpeed = 0;
    slot.vortexDpsMult = 0;
    slot.vortexBossBonusMult = 0;
    slot.forkCount = 0;
    slot.forkDamageMult = 0;
    slot.forkDepth = 1;
    slot.slagSplitCount = 0;
    slot.slagDamageMult = 0;
    slot.scorchedDuration = 0;
    slot.scorchedBonusMult = 0;
    slot.sunderDuration = 0;
    slot.sunderBonusMult = 0;
    slot.wispCount = 0;
    slot.wispDamageMult = 0;
    slot.armorShredMult = 0;
    slot.bounceTriggersUsed = 0;
    slot.depth = depth;
    slot.overchargeLevel = 0;
    slot.triggers = [];
    slot.timerFired = true;
    slot.expireFired = true;
    slot.onKillProcs = 0;
    slot.lastHitEnemyId = ignoreEnemyId;
    slot.hitEnemyIds.length = 0;
    if (ignoreEnemyId >= 0) slot.hitEnemyIds.push(ignoreEnemyId);
  }
}

export const FREEZE_BASE_DURATIONS = {
  regular: 1.2,
  elite: 0.72,
  miniboss: 0.42,
} as const;
export const FREEZE_DR_MULTS = [1, 0.5, 0.25] as const;
export const FREEZE_DR_WINDOW_SEC = 10.0;
export const FROSTBOUND_DURATION_SEC = 1.5;
export const FROSTBOUND_IMMUNITY_SEC = 6.0;
export const SHATTER_HP_THRESHOLD = 0.12;
export const CHARGE_MAX_STACKS = 3;
export const CHARGE_DURATION_SEC = 4.0;
export const DISCHARGE_RADIUS_PX = 180;
export const DISCHARGE_DAMAGE_MULT = 0.35;

/**
 * Lightning Charge status: stacks up to 3 (4s decay).
 * Any crit from any source on a Charged enemy triggers Discharge (crit spread).
 */
export function applyChargeStatus(
  world: EngineWorldState,
  enemy: EnemyUnit,
  stacksToAdd: number
): void {
  if (stacksToAdd <= 0 || enemy.hp <= 0) return;
  const prev = enemy.chargeStacks ?? 0;
  enemy.chargeStacks = Math.min(CHARGE_MAX_STACKS, prev + stacksToAdd);
  enemy.chargeTimer = CHARGE_DURATION_SEC;
  world.metrics.statusAppsTotal += 1;
}

/**
 * Lightning Discharge: triggered on any non-secondary crit against a Charged enemy.
 * Arcs to up to `chargeStacks` nearby living enemies within 180px for 35% of the crit damage each,
 * then consumes all Charge stacks. Secondary damage (ORD-R12): never crits, never applies Charge,
 * never fires triggers.
 */
export function triggerChargeDischarge(
  world: EngineWorldState,
  sourceEnemy: EnemyUnit,
  critDamage: number,
  sourceArchetype: ProjectileArchetype,
  depth: number,
  overcharged: boolean,
  onEnemyDeath?: (e: EnemyUnit) => void
): number {
  const stacks = sourceEnemy.chargeStacks ?? 0;
  if (stacks <= 0 || (sourceEnemy.chargeTimer ?? 0) <= 0 || critDamage <= 0) return 0;

  sourceEnemy.chargeStacks = 0;
  sourceEnemy.chargeTimer = 0;

  const maxTargets = Math.min(CHARGE_MAX_STACKS, stacks);
  const candidates: Array<{ enemy: EnemyUnit; dist2: number }> = [];
  for (let i = 0; i < world.enemies.length; i += 1) {
    const other = world.enemies[i];
    if (!other || other.id === sourceEnemy.id || other.hp <= 0) continue;
    const dx = other.x - sourceEnemy.x;
    const dy = other.y - sourceEnemy.y;
    const r = DISCHARGE_RADIUS_PX + other.radius * 0.5;
    const d2 = dx * dx + dy * dy;
    if (d2 <= r * r) {
      candidates.push({ enemy: other, dist2: d2 });
    }
  }
  if (candidates.length === 0) return 0;

  candidates.sort((a, b) => a.dist2 - b.dist2);
  const dischargeDmg = Math.max(2, Math.round(critDamage * DISCHARGE_DAMAGE_MULT));
  let hitCount = 0;

  for (let i = 0; i < candidates.length && hitCount < maxTargets; i += 1) {
    const target = candidates[i].enemy;
    if (target.hp <= 0) continue;
    hitCount += 1;
    dealEnemyDamage(world, target, dischargeDmg, sourceArchetype, depth, 'secondary', false);
    target.hitFlash = Math.max(target.hitFlash, 0.1);
    spawnArcBolt(world, sourceEnemy.x, sourceEnemy.y, target.x, target.y, overcharged);
    spawnExplosionParticles(world, target.x, target.y, '#7DD3FC', 4);
    if (target.hp <= 0 && onEnemyDeath) {
      onEnemyDeath(target);
    }
  }

  if (hitCount > 0) {
    spawnBlastRing(
      world,
      sourceEnemy.x,
      sourceEnemy.y,
      Math.max(28, sourceEnemy.radius + 14),
      overcharged ? '#6EE7B7' : '#38BDF8',
      true
    );
  }
  return hitCount;
}

/**
 * Cryo Chill, Freeze (with DR), Boss Frostbound, and Frozen-Only Shatter handler.
 * - Chill (rimeStacks, max 5, 5s decay): -8% move speed and -8% fire rate per stack.
 * - At 5 Chill stacks (or 3+ on Glacial Pincer focal clap):
 *   - Non-bosses Freeze (1.2s regular / 0.72s elite / 0.42s miniboss) with DR [1, 0.5, 0.25, immune] over 10s.
 *   - Bosses never Freeze; they become Frostbound (1.5s of 25% slower bullet emission, then 6s immunity).
 * - Shatter triggers ONLY on an already-Frozen enemy via a Crit, a heavy hit (>= 12% maxHp),
 *   or Glacial Pincer focal clap. Ends freeze early, bursts stored Chill power (secondary, ORD-R12),
 *   and immediately sets Freeze DR to immune (level 3, 10s) so shatter-refreeze loops cannot happen.
 */
export function applyRimeAndShatter(
  world: EngineWorldState,
  enemy: EnemyUnit,
  baseDmg: number,
  isCrit: boolean,
  rimeStacksToAdd: number,
  shatterBonusMult: number,
  shatterSplintersAdd: number,
  forceShatter: boolean,
  shatterPotencyMult: number,
  archetype: ProjectileArchetype,
  depth: number,
  triggers: TriggerBinding[],
  aimAngle: number,
  onEnemyDeath?: (e: EnemyUnit) => void,
  rootShotId = 0
): boolean {
  const wasFrozen = (enemy.frozenTimer ?? 0) > 0;
  const heavyHit = enemy.maxHp > 0 && baseDmg >= enemy.maxHp * SHATTER_HP_THRESHOLD;

  // 1. Shatter: ONLY against an already-Frozen enemy on Crit, heavy hit (>=12% maxHp), or Glacial Pincer clap
  if (wasFrozen && enemy.hp > 0 && (isCrit || heavyHit || forceShatter)) {
    const stored = Math.min(
      Math.max(10, baseDmg * 5.2),
      Math.max(baseDmg * 1.4, enemy.rimeStoredPower ?? 0)
    );
    const potency = Math.max(0.5, shatterPotencyMult || 1);
    const mult = (0.34 + Math.max(0, shatterBonusMult)) * potency;
    const shatterDmg = Math.max(5, Math.round(stored * mult));

    enemy.frozenTimer = 0;
    enemy.rimeStacks = 0;
    enemy.rimeStoredPower = 0;
    enemy.rimeTimer = 0;
    // Shatter immediately puts enemy into Freeze DR immunity so shatter-refreeze loops cannot happen
    enemy.freezeDrLevel = 3;
    enemy.freezeDrTimer = FREEZE_DR_WINDOW_SEC;
    // Thaw safety: never fire sooner than 0.4s after leaving freeze, and restart interrupted telegraphs
    enemy.fireCooldown = Math.max(enemy.fireCooldown, 0.4);
    if (enemy.telegraphTimer > 0) {
      enemy.telegraphTimer = 0;
    }

    dealEnemyDamage(world, enemy, shatterDmg, archetype, depth, 'secondary', false);
    enemy.hitFlash = 0.14;

    const splinterCount = 3 + Math.min(4, Math.max(0, Math.round(shatterSplintersAdd)));
    const splinterDmg = Math.max(3, Math.round(shatterDmg * 0.18));
    spawnCryoSplinters(
      world,
      enemy.x,
      enemy.y,
      aimAngle + Math.PI * 0.25,
      splinterCount,
      splinterDmg,
      depth,
      archetype,
      enemy.id
    );

    spawnBlastRing(
      world,
      enemy.x,
      enemy.y,
      Math.max(40, enemy.radius + 26),
      '#67E8F9',
      true,
      'hex'
    );
    spawnCryoShatterParticles(world, enemy.x, enemy.y, 14);
    spawnFloatingText(
      world,
      enemy.x,
      enemy.y - enemy.radius - 16,
      `SHATTER! ${shatterDmg}`,
      '#67E8F9',
      1.1
    );
    soundEngine.playCryoShatter();

    // Fire On-Shatter triggers (pass ignoreEnemyId = -1 so payloads can strike the shattered target)
    if (triggers.length > 0 && shouldFireTriggerOnEnemy(world, enemy)) {
      const nextT = findNearestEnemy(world, enemy.x, enemy.y, enemy.id);
      const triggerAim = nextT ? Math.atan2(nextT.y - enemy.y, nextT.x - enemy.x) : aimAngle;
      for (const trig of triggers) {
        if (trig.event === 'onShatter') {
          fireTriggerPayload(
            world,
            trig,
            enemy.x,
            enemy.y,
            triggerAim,
            -1,
            onEnemyDeath ?? (() => {}),
            rootShotId
          );
        }
      }
    }

    if (enemy.hp <= 0 && onEnemyDeath) {
      onEnemyDeath(enemy);
    }
    return true;
  }

  // 2. Apply fresh Chill stacks if not currently Frozen
  if (rimeStacksToAdd > 0 && enemy.hp > 0 && !wasFrozen) {
    const prevStacks = enemy.rimeStacks ?? 0;
    const nextStacks = Math.min(5, prevStacks + rimeStacksToAdd);
    const added = Math.max(0, nextStacks - prevStacks);
    enemy.rimeStacks = nextStacks;
    enemy.rimeTimer = 5.0;
    world.metrics.statusAppsTotal += 1;
    if (added > 0) {
      enemy.rimeStoredPower = (enemy.rimeStoredPower ?? 0) + baseDmg * added;
    } else {
      enemy.rimeStoredPower = Math.max(
        enemy.rimeStoredPower ?? 0,
        Math.round(baseDmg * 4.5)
      );
    }
  }

  // 3. Freeze (non-boss) or Frostbound (boss) at 5 Chill stacks (or 3+ on Glacial Pincers clap)
  const stacksNow = enemy.rimeStacks ?? 0;
  const shouldTriggerFreeze =
    !wasFrozen && enemy.hp > 0 && (stacksNow >= 5 || (forceShatter && stacksNow >= 3));

  if (shouldTriggerFreeze) {
    if (isBossKind(enemy.kind)) {
      // Bosses never Freeze — apply Frostbound (1.5s of 25% slower bullet emission, then 6s immunity)
      if ((enemy.frostboundTimer ?? 0) <= 0 && (enemy.frostboundImmunityTimer ?? 0) <= 0) {
        enemy.frostboundTimer = FROSTBOUND_DURATION_SEC;
        spawnBlastRing(
          world,
          enemy.x,
          enemy.y,
          Math.max(46, enemy.radius + 18),
          '#7DD3FC',
          true,
          'hex'
        );
        spawnFloatingText(
          world,
          enemy.x,
          enemy.y - enemy.radius - 14,
          'FROSTBOUND',
          '#7DD3FC',
          0.96
        );
      }
      enemy.rimeStacks = 0;
      enemy.rimeTimer = 0;
      enemy.rimeStoredPower = 0;
    } else {
      const drLevel = (enemy.freezeDrTimer ?? 0) > 0 ? (enemy.freezeDrLevel ?? 0) : 0;
      if (drLevel < 3) {
        const baseDur = enemy.isMiniboss
          ? FREEZE_BASE_DURATIONS.miniboss
          : enemy.isElite
            ? FREEZE_BASE_DURATIONS.elite
            : FREEZE_BASE_DURATIONS.regular;
        const dur = baseDur * FREEZE_DR_MULTS[drLevel];
        enemy.frozenTimer = dur;
        enemy.freezeDrLevel = drLevel + 1;
        enemy.freezeDrTimer = FREEZE_DR_WINDOW_SEC;
        enemy.rimeStacks = 0;
        enemy.rimeTimer = 0;
        if (enemy.telegraphTimer > 0) {
          enemy.telegraphTimer = 0;
        }
        spawnBlastRing(
          world,
          enemy.x,
          enemy.y,
          Math.max(30, enemy.radius + 14),
          '#38BDF8',
          true,
          'hex'
        );
        spawnCryoShatterParticles(world, enemy.x, enemy.y, 7);
        spawnFloatingText(
          world,
          enemy.x,
          enemy.y - enemy.radius - 12,
          'FROZEN',
          '#38BDF8',
          0.92
        );
      } else {
        // Immune under Freeze DR: clear stacks without freezing
        enemy.rimeStacks = 0;
        enemy.rimeTimer = 0;
        enemy.rimeStoredPower = 0;
      }
    }
  }

  return false;
}

/**
 * Corrosive status handler: stacks up to 5 Corroded (+3% universal damage taken/stack,
 * stacking Acid DoT with 1.45x Armor Melt), plus Hull Boil at 5 stacks on surviving foes
 * (or early Acid Boil at 3+ stacks with Alkahest Catalyst).
 */
export function applyCorrosiveStatus(
  world: EngineWorldState,
  enemy: EnemyUnit,
  hitDmg: number,
  stacksToAdd: number,
  dpsMult: number,
  tickSpeedMult: number,
  boilMult: number,
  archetype: ProjectileArchetype,
  depth: number,
  onEnemyDeath?: (e: EnemyUnit) => void,
  maxStacks = 5
): void {
  if (stacksToAdd <= 0 || enemy.hp <= 0) return;

  const prevStacks = enemy.corrodedStacks ?? 0;
  const effectiveCap = Math.max(prevStacks, Math.min(5, maxStacks));
  const nextStacks = Math.min(effectiveCap, prevStacks + stacksToAdd);
  enemy.corrodedStacks = nextStacks;
  enemy.corrodedTimer = 4.5;
  enemy.corrodedContagionDone = false;
  world.metrics.statusAppsTotal += 1;

  const alkahestDpsLift = boilMult > 0 ? 1 + Math.min(0.35, boilMult * 0.25) : 1;
  const baseDps = Math.max(4, hitDmg * Math.max(0.22, dpsMult || 0.3) * alkahestDpsLift);
  enemy.corrodedDps = Math.max(enemy.corrodedDps ?? 0, baseDps);
  if (tickSpeedMult > 0) {
    enemy.corrodedTickSpeedMult = Math.max(enemy.corrodedTickSpeedMult ?? 0, tickSpeedMult);
  }

  const boilIcd = enemy.corrodedBoilIcd ?? 0;
  if (enemy.hp > 0 && boilIcd <= 0) {
    if (nextStacks >= 5) {
      enemy.corrodedBoilIcd = boilMult > 0 ? 0.62 : 1.05;
      const boilDmg = Math.max(
        6,
        Math.round((enemy.corrodedDps ?? baseDps) * (0.9 + Math.max(0, boilMult) * 0.95))
      );
      dealEnemyDamage(world, enemy, boilDmg, archetype, depth, 'secondary', false, 1.45);
      enemy.hitFlash = 0.11;
      spawnBlastRing(
        world,
        enemy.x,
        enemy.y,
        Math.max(42, enemy.radius + 24),
        '#84CC16',
        true,
        'acid'
      );
      spawnCorrosiveSplashParticles(world, enemy.x, enemy.y, 12);
      spawnFloatingText(
        world,
        enemy.x,
        enemy.y - enemy.radius - 14,
        `HULL BOIL! ${boilDmg}`,
        '#A3E635',
        1.06
      );
      soundEngine.playAcidSizzle();

      if (boilMult > 0) {
        const splashRad = 72;
        const splashDmg = Math.max(4, Math.round(boilDmg * 0.6));
        const boilTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
        for (let i = boilTargets.length - 1; i >= 0; i -= 1) {
          const other = boilTargets[i];
          if (!other || other.id === enemy.id || other.hp <= 0) continue;
          const dx = other.x - enemy.x;
          const dy = other.y - enemy.y;
          const effR = splashRad + other.radius * 0.4;
          if (dx * dx + dy * dy <= effR * effR) {
            dealEnemyDamage(world, other, splashDmg, archetype, depth, 'secondary', false, 1.45);
            other.hitFlash = 0.08;
            other.corrodedStacks = Math.min(5, (other.corrodedStacks ?? 0) + 1);
            other.corrodedTimer = Math.max(other.corrodedTimer ?? 0, 4.0);
            other.corrodedDps = Math.max(other.corrodedDps ?? 0, baseDps * 0.85);
            other.corrodedContagionDone = false;
            if (other.hp <= 0 && onEnemyDeath) onEnemyDeath(other);
          }
        }
      }

      if (enemy.hp <= 0 && onEnemyDeath) {
        onEnemyDeath(enemy);
      }
    } else if (boilMult > 0 && nextStacks >= 3) {
      enemy.corrodedBoilIcd = 0.65;
      const boilDmg = Math.max(5, Math.round((enemy.corrodedDps ?? baseDps) * (0.92 * boilMult)));
      dealEnemyDamage(world, enemy, boilDmg, archetype, depth, 'secondary', false, 1.45);
      enemy.hitFlash = 0.09;
      const splashRad = 72;
      const splashDmg = Math.max(3, Math.round(boilDmg * 0.65));
      const boilTargets2 = world.enemies; // safe: enemy removal is deferred to compactEnemies()
      for (let i = boilTargets2.length - 1; i >= 0; i -= 1) {
        const other = boilTargets2[i];
        if (!other || other.id === enemy.id || other.hp <= 0) continue;
        const dx = other.x - enemy.x;
        const dy = other.y - enemy.y;
        const effR = splashRad + other.radius * 0.4;
        if (dx * dx + dy * dy <= effR * effR) {
          dealEnemyDamage(world, other, splashDmg, archetype, depth, 'secondary', false, 1.45);
          other.hitFlash = 0.07;
          other.corrodedStacks = Math.min(5, (other.corrodedStacks ?? 0) + 1);
          other.corrodedTimer = Math.max(other.corrodedTimer ?? 0, 4.0);
          other.corrodedDps = Math.max(other.corrodedDps ?? 0, baseDps * 0.85);
          other.corrodedContagionDone = false;
          if (other.hp <= 0 && onEnemyDeath) onEnemyDeath(other);
        }
      }
      spawnBlastRing(world, enemy.x, enemy.y, splashRad, '#84CC16', true, 'acid');
      spawnCorrosiveSplashParticles(world, enemy.x, enemy.y, 10);
      soundEngine.playAcidSizzle();
      if (enemy.hp <= 0 && onEnemyDeath) {
        onEnemyDeath(enemy);
      }
    }
  }
}

/**
 * Corrosive Death Contagion: when any Corroded enemy dies, it bursts in a caustic splash
 * and spreads (stacks - 1, min 1) Corroded stacks to up to 3 nearby living foes.
 */
export function triggerCorrosiveContagion(
  world: EngineWorldState,
  victim: EnemyUnit,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  if (
    victim.corrodedContagionDone ||
    (victim.corrodedStacks ?? 0) <= 0 ||
    (victim.corrodedTimer ?? 0) <= 0
  ) {
    return;
  }
  victim.corrodedContagionDone = true;

  const victimStacks = Math.max(1, Math.min(5, victim.corrodedStacks ?? 1));
  const spreadStacks = Math.max(1, victimStacks - 1);
  const spreadDps = Math.max(6, (victim.corrodedDps ?? 12) * 0.9);
  const splashDmg = Math.max(4, Math.round(spreadDps * (0.65 + victimStacks * 0.16)));
  const rad = 92;

  spawnBlastRing(world, victim.x, victim.y, rad, '#A3E635', true, 'acid');
  spawnCorrosiveSplashParticles(world, victim.x, victim.y, 13);
  soundEngine.playAcidSizzle();

  const candidates: Array<{ foe: EnemyUnit; d2: number }> = [];
  for (let i = 0; i < world.enemies.length; i += 1) {
    const foe = world.enemies[i];
    if (foe.id === victim.id || foe.hp <= 0) continue;
    const dx = foe.x - victim.x;
    const dy = foe.y - victim.y;
    const effR = rad + foe.radius * 0.45;
    const d2 = dx * dx + dy * dy;
    if (d2 <= effR * effR) {
      candidates.push({ foe, d2 });
    }
  }
  candidates.sort((a, b) => a.d2 - b.d2);

  const spreadCount = Math.min(3, candidates.length);
  for (let c = 0; c < spreadCount; c += 1) {
    const foe = candidates[c].foe;
    if (foe.hp <= 0) continue;
    dealEnemyDamage(world, foe, splashDmg, 'vitriol', 0, 'secondary', false, 1.45);
    foe.hitFlash = Math.max(foe.hitFlash, 0.08);
    if (foe.hp > 0) {
      foe.corrodedStacks = Math.min(5, Math.max(foe.corrodedStacks ?? 0, spreadStacks) + (foe.corrodedStacks ? 1 : 0));
      foe.corrodedTimer = Math.max(foe.corrodedTimer ?? 0, 4.2);
      foe.corrodedDps = Math.max(foe.corrodedDps ?? 0, spreadDps);
      if ((victim.corrodedTickSpeedMult ?? 0) > 0) {
        foe.corrodedTickSpeedMult = Math.max(
          foe.corrodedTickSpeedMult ?? 0,
          victim.corrodedTickSpeedMult ?? 0
        );
      }
      foe.corrodedContagionDone = false;
    } else {
      onEnemyDeath(foe);
    }
  }
}

function triggerStaticCoilArcs(
  world: EngineWorldState,
  originEnemy: EnemyUnit,
  baseDmg: number,
  jumps: number,
  range: number,
  dmgMult: number,
  archetype: ProjectileArchetype,
  depth: number,
  overcharged: boolean,
  onEnemyDeath?: (e: EnemyUnit) => void
): void {
  if (jumps <= 0 || range <= 0 || dmgMult <= 0) return;
  const visited = new Set<number>([originEnemy.id]);
  let fromX = originEnemy.x;
  let fromY = originEnemy.y;
  const range2 = range * range;
  let arcDmg = Math.max(2, Math.round(baseDmg * dmgMult));

  for (let j = 0; j < jumps; j += 1) {
    let best: EnemyUnit | null = null;
    let bestD2 = range2;
    for (let i = 0; i < world.enemies.length; i += 1) {
      const cand = world.enemies[i];
      if (cand.hp <= 0 || visited.has(cand.id)) continue;
      const dx = cand.x - fromX;
      const dy = cand.y - fromY;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = cand;
      }
    }
    if (!best) break;
    visited.add(best.id);
    const sunderAmp = best.sunderTimer > 0 ? 1 + best.sunderBonus : 1;
    dealEnemyDamage(
      world,
      best,
      Math.max(2, Math.round(arcDmg * sunderAmp)),
      archetype,
      depth,
      'secondary',
      false
    );
    best.hitFlash = Math.max(best.hitFlash, 0.06);
    spawnArcBolt(world, fromX, fromY, best.x, best.y, overcharged);
    spawnExplosionParticles(world, best.x, best.y, '#7DD3FC', 3);
    fromX = best.x;
    fromY = best.y;
    arcDmg = Math.max(2, Math.round(arcDmg * 0.8));
    if (best.hp <= 0 && onEnemyDeath) {
      onEnemyDeath(best);
    }
  }
}

function resetExperimentalBulletFields(slot: PlayerBullet): void {
  resetPlayerBulletExperimentalFields(slot);
}

function partitionZoneTriggers(b: PlayerBullet): {
  deferredExpire: TriggerBinding[];
  hitTriggers: TriggerBinding[];
  critTriggers: TriggerBinding[];
  pulseTriggers: TriggerBinding[];
} {
  if (b.isShrapnel || b.triggers.length === 0) {
    return { deferredExpire: [], hitTriggers: [], critTriggers: [], pulseTriggers: [] };
  }
  const deferredExpire: TriggerBinding[] = [];
  const hitTriggers: TriggerBinding[] = [];
  const critTriggers: TriggerBinding[] = [];
  const pulseTriggers: TriggerBinding[] = [];
  for (let i = 0; i < b.triggers.length; i += 1) {
    const t = b.triggers[i];
    if (t.event === 'onExpire' && !b.expireFired) deferredExpire.push(t);
    else if (t.event === 'onHit') hitTriggers.push(t);
    else if (t.event === 'onCrit') critTriggers.push(t);
    else if (t.event === 'onTimer') pulseTriggers.push(t);
  }
  if (deferredExpire.length > 0) {
    b.expireFired = true;
  }
  return { deferredExpire, hitTriggers, critTriggers, pulseTriggers };
}

function dealEnemyDamage(
  world: EngineWorldState,
  enemy: EnemyUnit,
  dmg: number,
  archetype?: ProjectileArchetype,
  depth = 0,
  category: 'direct' | 'secondary' | 'dotZone' = 'direct',
  countHit = false,
  armorBonusMult = 1
): void {
  if (dmg <= 0 || enemy.hp <= 0) return;

  // Silent pre-boss first-intro arrival beat: prevent stray in-flight projectiles or DoTs from chipping the boss
  if (world.bossIntroHoldTimer > 0 && isActBossKind(enemy.kind) && !enemy.isMiniboss) {
    return;
  }

  // Boss Phase-Transition Invulnerability (Arch-Baroness Nyx Sanctuary setpieces)
  if ((enemy.invulnTimer ?? 0) > 0) {
    if (Math.random() < 0.14) {
      const a = Math.random() * Math.PI * 2;
      spawnParticle(
        world,
        enemy.x + Math.cos(a) * (enemy.radius + 14),
        enemy.y + Math.sin(a) * (enemy.radius + 14),
        Math.cos(a) * 120,
        Math.sin(a) * 120,
        2.4,
        0.18,
        '#FDE68A',
        0.9,
        'spark'
      );
    }
    return;
  }

  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  // Deep Endless Dark (D-15+) brief spawn-in ward DR on elites/minibosses/bosses
  const spawnWardMult = (enemy.spawnWardTimer ?? 0) > 0 ? 1 - SPAWN_WARD_DR : 1;

  // Post-Setpiece Stagger Punish multiplier (+35% damage taken on Nyx/Solarius after stagger)
  const staggerMult =
    (enemy.staggerTimer ?? 0) > 0 ? Math.max(1, enemy.staggerDamageMult ?? 1.35) : 1;
  const mawBossMult =
    enemy.kind === 'boss_maw_leviathan' || enemy.sunkenApex
      ? (world.castPlan?.mawBossDamageMult ?? 1) * (world.isFinalMawRun ? world.mawCatalystBossDamageMult : 1)
      : 1;
  const solariusBossMult =
    enemy.kind === 'boss_solarius_light'
      ? (world.castPlan?.solariusBossDamageMult ?? 1)
      : 1;
  const mawCatalystDmgMult = world.isFinalMawRun ? world.mawCatalystDamageMult : 1;
  const isBossOrMini = isActBossKind(enemy.kind) || Boolean(enemy.isMiniboss);
  const imprintBossMult = isBossOrMini ? (world.defenseProfile.imprintBossDamageMult || 1) : 1;
  const refractorActive =
    world.defenseProfile.hasCathedralRefractor &&
    world.player.maxShield > 0 &&
    world.player.shield / world.player.maxShield >= 0.6;
  const refractorMult = refractorActive
    ? 1 + world.defenseProfile.cathedralRefractorDamageBonus
    : 1;
  const aetherArcMult =
    world.defenseProfile.aetherDynamoAwakened &&
    world.player.maxShield > 0 &&
    world.player.shield < world.player.maxShield &&
    world.player.esDelayTimer <= 0
      ? 1.12
      : 1;
  const overdriveMult = hasActiveBountyMutator(world, 'overdrive_airspace') ? 1.25 : 1;
  const empOverchargeMult = world.empOverchargeTimer > 0 ? 1.2 : 1;
  // Corroded universal hull-melt vulnerability: +3% damage taken per stack (up to +15% at 5 stacks)
  const corrodedVulnMult =
    (enemy.corrodedStacks ?? 0) > 0 && (enemy.corrodedTimer ?? 0) > 0
      ? 1 + Math.min(5, enemy.corrodedStacks ?? 0) * 0.03
      : 1;
  const combinedMult =
    staggerMult *
    mawBossMult *
    solariusBossMult *
    mawCatalystDmgMult *
    imprintBossMult *
    refractorMult *
    aetherArcMult *
    spawnWardMult *
    overdriveMult *
    empOverchargeMult *
    corrodedVulnMult;
  const scaledDmg =
    combinedMult !== 1 ? Math.max(1, Math.round(dmg * combinedMult)) : dmg;

  // Guard Nyx phase-transition HP thresholds (67% and 34%) so burst builds trigger both setpieces cleanly,
  // and prevent pre-finale Stalker ambushes from dying before their finale showdown.
  let hpFloor = 0;
  if (enemy.isStalker) {
    hpFloor = Math.max(1, Math.floor(enemy.maxHp * 0.25));
  } else if (enemy.kind === 'boss_nyx_void') {
    const done = enemy.phaseSetpieceDone ?? 0;
    if (done < 2 && enemy.phase < 2) {
      hpFloor = Math.max(1, Math.floor(enemy.maxHp * 0.665));
    } else if (done < 3 && enemy.phase < 3) {
      hpFloor = Math.max(1, Math.floor(enemy.maxHp * 0.335));
    }
  }

  let effective = 0;

  if (enemy.armor > 0) {
    // Intact Armor applies modest 22% DR to all hits; Piercing deals bonus damage against Armor rather than ignoring DR outright.
    const mitigated = Math.max(1, Math.round(scaledDmg * (1 - ENEMY_ARMOR_INTACT_DR)));
    const armorDmg = Math.max(1, Math.round(mitigated * Math.max(1, armorBonusMult)));
    if (armorDmg < enemy.armor) {
      enemy.armor -= armorDmg;
      effective = armorDmg;
    } else {
      // ARMOR BREAK! Shatter shell, apply brief Exposed vulnerability (+25% dmg taken), and carry overflow into HP.
      const brokenAmt = enemy.armor;
      enemy.armor = 0;
      enemy.armorBrokenTimer = ENEMY_ARMOR_BROKEN_DURATION;
      world.stageArmorBreaks += 1;

      const overflowRatio = Math.max(0, (armorDmg - brokenAmt) / Math.max(1, armorDmg));
      const hpOverflow =
        overflowRatio > 0
          ? Math.max(1, Math.round(mitigated * overflowRatio * (1 + ENEMY_ARMOR_BROKEN_VULN)))
          : 0;
      const nextHp = Math.max(hpFloor, enemy.hp - hpOverflow);
      const hpEffective = Math.max(0, enemy.hp - nextHp);
      enemy.hp = nextHp;
      effective = brokenAmt + hpEffective;

      soundEngine.playArmorBreak();
      spawnBlastRing(world, enemy.x, enemy.y, Math.max(30, enemy.radius + 18), '#CBD5E1', true);
      spawnExplosionParticles(world, enemy.x, enemy.y, '#CBD5E1', 10);
      spawnExplosionParticles(world, enemy.x, enemy.y, '#FDE68A', 6);
      spawnFloatingText(world, enemy.x, enemy.y - enemy.radius - 14, 'ARMOR BREAK!', '#E2E8F0', 1.08);
    }
  } else {
    const finalDmg =
      enemy.armorBrokenTimer > 0
        ? Math.max(1, Math.round(scaledDmg * (1 + ENEMY_ARMOR_BROKEN_VULN)))
        : scaledDmg;
    const nextHp = Math.max(hpFloor, enemy.hp - finalDmg);
    effective = Math.max(0, enemy.hp - nextHp);
    enemy.hp = nextHp;
  }

  world.stageDamageDealt += effective;
  if (isActBossKind(enemy.kind) || enemy.isMiniboss) {
    world.stageBossDamageDealt += effective;
    // Clockwork Siphon Rank 3 Twist (Boss Leech Gear): every 24 hits on Boss/Miniboss restores 4% ES + 2% Hull (2.5s ICD)
    if (world.defenseProfile.clockworkSiphonAwakened && countHit) {
      world.player.clockworkBossHits += 1;
      if (world.player.clockworkBossHits >= 24 && world.player.siphonThrottleTimer <= 0) {
        world.player.clockworkBossHits = 0;
        world.player.siphonThrottleTimer = 2.5;
        if (world.player.maxShield > 0 && world.player.shield < world.player.maxShield) {
          const esGain = Math.max(4, Math.round(world.player.maxShield * 0.04));
          world.player.shield = Math.min(world.player.maxShield, world.player.shield + esGain);
        }
        if (world.player.hp < world.player.maxHp) {
          const hpGain = Math.max(2, Math.round(world.player.maxHp * 0.02));
          world.player.hp = Math.min(world.player.maxHp, world.player.hp + hpGain);
        }
        spawnExplosionParticles(world, world.player.x, world.player.y, '#38BDF8', 6);
      }
    }
  }
  if (archetype) {
    world.stageDamageByProjectile[archetype] =
      (world.stageDamageByProjectile[archetype] ?? 0) + effective;
    if (countHit) {
      world.stageHitsByProjectile[archetype] =
        (world.stageHitsByProjectile[archetype] ?? 0) + 1;
    }
  }
  const dIdx = Math.max(0, Math.min(3, Math.floor(depth)));
  world.stageDamageByDepth[dIdx] += effective;
  world.stageDamageByCategory[category] += effective;
}

export interface EmitCastOptions {
  damageScale?: number;
  suppressTriggers?: boolean;
  isGhost?: boolean;
  singleShotOnly?: boolean;
  skipRippleQueue?: boolean;
  rootShotId?: number;
}

/**
 * Ticks Mythic delayed casts (Ripple-Feed sequential twin shots & Twin-Echo ghost volleys)
 * plus Apex Capacitor Overcharge surge timer.
 */
export function updateDelayedMythicCasts(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath?: (e: EnemyUnit) => void
): void {
  if (world.apexCapacitorSurgeTimer > 0) {
    world.apexCapacitorSurgeTimer = Math.max(0, world.apexCapacitorSurgeTimer - dt);
  }
  if (world.delayedMythicCasts.length === 0) return;

  for (let i = world.delayedMythicCasts.length - 1; i >= 0; i -= 1) {
    const entry = world.delayedMythicCasts[i];
    entry.delay -= dt;
    if (entry.delay > 0) continue;
    world.delayedMythicCasts.splice(i, 1);

    const p = world.player;
    const originX = entry.fixedOrigin
      ? (entry.fixedX ?? p.x)
      : p.x + Math.cos(p.aimAngle) * 20 + entry.originOffsetX;
    const originY = entry.fixedOrigin
      ? (entry.fixedY ?? p.y)
      : p.y + Math.sin(p.aimAngle) * 20 + entry.originOffsetY;
    const aimAngle = entry.fixedOrigin ? (entry.fixedAngle ?? p.aimAngle) : p.aimAngle;

    emitCastNode(
      world,
      entry.node,
      originX,
      originY,
      aimAngle,
      entry.spreadScale,
      -1,
      onEnemyDeath,
      {
        damageScale: entry.damageScale,
        suppressTriggers: entry.suppressTriggers,
        isGhost: entry.isGhost,
        singleShotOnly: entry.singleShotOnly,
        skipRippleQueue: true,
      }
    );
  }
}

/**
 * Overbore Vent-Manifold Mythic Chassis passive:
 * Every 8th cast vents a free 6-bolt forward-converging slag barrage
 * (0.85x volley-scaled primary damage, non-triggering, +1 Pierce).
 */
export function fireOverboreVentBurst(
  world: EngineWorldState,
  primaryDamage: number,
  primaryCount = 1,
  _onEnemyDeath?: (e: EnemyUnit) => void
): void {
  const p = world.player;
  const volleyScale = Math.sqrt(Math.min(3, Math.max(1, primaryCount)));
  const ventDamage = Math.max(4, Math.round(primaryDamage * 0.85 * volleyScale));
  const boltCount = 6;
  // 4 tight forward-converging slag bolts (-14°, -4.5°, +4.5°, +14°) + 2 sweeping flank bolts (±38°)
  const fanOffsetsDeg = [-38, -14, -4.5, 4.5, 14, 38];

  spawnBlastRing(world, p.x, p.y, 64, '#34D399', true);
  spawnExplosionParticles(world, p.x, p.y, '#6EE7B7', 10);

  for (let i = 0; i < boltCount; i += 1) {
    const slot = acquirePlayerBullet(world);
    if (!slot) break;
    const ang = p.aimAngle + ((fanOffsetsDeg[i] ?? 0) * Math.PI) / 180;
    const spd = 720;

    slot.active = true;
    resetExperimentalBulletFields(slot);
    slot.x = p.x + Math.cos(ang) * 16;
    slot.y = p.y + Math.sin(ang) * 16;
    slot.originX = slot.x;
    slot.originY = slot.y;
    slot.vfxSeed = Math.random() * 100;
    slot.angle = ang;
    slot.launchAngle = ang;
    slot.speed = spd;
    slot.baseSpeed = spd;
    slot.vx = Math.cos(ang) * spd;
    slot.vy = Math.sin(ang) * spd;
    slot.radius = 6.2;
    slot.damage = ventDamage;
    slot.baseDamage = ventDamage;
    slot.pierce = 1;
    slot.bounces = 0;
    slot.bounceStacks = 0;
    slot.homing = 0;
    slot.homingMaxTurnRad = 0;
    slot.homingTurnUsedRad = 0;
    slot.lifetime = 0.72;
    slot.age = 0;
    slot.explosionRadius = 0;
    slot.projectileType = 'mortar';
    slot.sourceArchetype = 'mortar';
    slot.isShrapnel = false;
    slot.isMythicGhost = true;
    slot.critChance = 0.14;
    slot.critMult = 1.6;
    slot.accelMult = 1;
    slot.proximityRadius = 0;
    slot.shrapnelCount = 0;
    slot.shrapnelDamageMult = 0;
    slot.igniteDpsMult = 0;
    slot.igniteDuration = 0;
    slot.burningBonusMult = 0;
    slot.chainJumps = 0;
    slot.chainRange = 0;
    slot.chainFalloff = 0.7;
    slot.loneBonusMult = 0;
    slot.bounceDamageRamp = 0;
    slot.bounceSpeedRamp = 0;
    slot.maxBounceStacks = 0;
    slot.zoneRadius = 0;
    slot.zoneDuration = 0;
    slot.zoneDpsMult = 0;
    slot.zoneTriggerIcdSec = 0.45;
    slot.returnApexSec = 0;
    slot.returnDamageBonus = 0;
    slot.hasReversed = false;
    slot.mineArmDelay = 0;
    slot.mineTriggerRadius = 0;
    slot.mineArmed = false;
    slot.vortexRadius = 0;
    slot.vortexDuration = 0;
    slot.vortexPullSpeed = 0;
    slot.vortexDpsMult = 0;
    slot.vortexBossBonusMult = 0;
    slot.forkCount = 0;
    slot.forkDamageMult = 0;
    slot.forkDepth = 0;
    slot.slagSplitCount = 0;
    slot.slagDamageMult = 0;
    slot.scorchedDuration = 0;
    slot.scorchedBonusMult = 0;
    slot.sunderDuration = 0;
    slot.sunderBonusMult = 0;
    slot.wispCount = 0;
    slot.wispDamageMult = 0;
    slot.armorShredMult = 0.25;
    slot.bounceTriggersUsed = 0;
    slot.depth = 1;
    slot.overchargeLevel = 1;
    slot.triggers = [];
    slot.timerFired = false;
    slot.pulseTimer = 0;
    slot.pulsesFired = 0;
    slot.expireFired = false;
    slot.onKillProcs = 0;
    slot.lastHitEnemyId = -1;
    slot.hitEnemyIds.length = 0;
  }
}

/**
 * Emits a compiled CastNode into the fixed PlayerBullet pool.
 * Implements Overcharge Compression whenever pool or per-frame spawn budget is saturated
 * so extreme Noita trigger cascades hold 60fps while preserving full ARPG damage scaling.
 */
export function emitCastNode(
  world: EngineWorldState,
  node: CastNode,
  originX: number,
  originY: number,
  baseAngle: number,
  spreadScale: number,
  ignoreEnemyId: number,
  onEnemyDeath?: (e: EnemyUnit) => void,
  options?: EmitCastOptions
): void {
  if (node.depth > MAX_CHAIN_DEPTH) return;

  let resolvedRootShotId = options?.rootShotId ?? 0;
  if (node.depth === 0 && !resolvedRootShotId && !options?.isGhost && !options?.skipRippleQueue) {
    resolvedRootShotId = world.nextRootShotId++;
    world.metrics.rootShotsFired += 1;
    world.metrics.childVolleysByRootShot.set(resolvedRootShotId, 0);
  } else if (node.depth > 0 && resolvedRootShotId > 0) {
    world.metrics.childVolleysByRootShot.set(
      resolvedRootShotId,
      (world.metrics.childVolleysByRootShot.get(resolvedRootShotId) ?? 0) + 1
    );
  }

  // Resolve Anchor Brace (scales with stillness).
  const anchorDmgAdd =
    node.anchorDamageBonus > 0
      ? node.anchorDamageBonus * Math.max(0, Math.min(1, world.player.stillnessRatio))
      : 0;
  const damageScale = options?.damageScale ?? 1;
  const conditionalDmgMult = (1 + anchorDmgAdd) * damageScale;
  const resolvedCritChance = Math.min(0.92, node.critChance);
  const apexCritMultBonus =
    world.castPlan?.weaponMythicAspectId === 'apex_capacitor' &&
    world.apexCapacitorSurgeTimer > 0
      ? 0.18
      : 0;
  const effectiveCritMult = node.critMult + apexCritMultBonus;
  const effectiveTriggers = options?.suppressTriggers ? [] : node.triggers;
  const refractorActive =
    world.defenseProfile.hasCathedralRefractor &&
    world.player.maxShield > 0 &&
    world.player.shield / world.player.maxShield >= 0.6;
  const resolvedArmorShred =
    node.armorShredMult +
    (refractorActive ? world.defenseProfile.cathedralRefractorArmorShredAdd || 0 : 0);
  const effectiveSpreadScale = spreadScale;

  let requested = options?.singleShotOnly ? 1 : Math.max(1, node.count);
  // Ripple-Feed Twin (Mythic): fires sequential straight twin stream (0.07s stagger, zero auto-tracking)
  if (
    !options?.skipRippleQueue &&
    !options?.singleShotOnly &&
    node.rippleStaggerSec > 0 &&
    requested >= 2 &&
    node.pattern !== 'ring' &&
    node.pattern !== 'wingtip' &&
    world.delayedMythicCasts.length < 16
  ) {
    requested -= 1;
    world.delayedMythicCasts.push({
      delay: node.rippleStaggerSec,
      node,
      spreadScale,
      damageScale,
      suppressTriggers: Boolean(options?.suppressTriggers),
      isGhost: Boolean(options?.isGhost),
      singleShotOnly: true,
      originOffsetX: 0,
      originOffsetY: 0,
      fixedOrigin: node.depth > 0,
      fixedX: originX,
      fixedY: originY,
      fixedAngle: baseAngle,
    });
  }
  const totalSpreadRad = ((node.spreadDeg * effectiveSpreadScale) * Math.PI) / 180;
  const fanFloorScale = Math.max(0.28, Math.min(1, node.spreadMult || 1));

  // ---- SPECIAL EXPERIMENTAL ARCHETYPE 1: CARBON-ARC SEARCHLIGHT (HITSCAN BEAM) ----
  if (node.projectileType === 'beam') {
    const beamCount = Math.min(requested, 8);
    const compressionMult =
      requested > beamCount ? (requested / beamCount) * (1 + (world.castPlan?.overchargeBonus ?? 0.1)) : 1;
    if (compressionMult > 1.01 && world.castPlan?.weaponMythicAspectId === 'apex_capacitor') {
      world.apexCapacitorSurgeTimer = 1.5;
    }
    const beamBaseDmg = Math.max(
      2,
      Math.round(node.damage * conditionalDmgMult * compressionMult)
    );
    const maxLen = Math.max(240, node.beamRange || 940);
    const halfWidth = Math.max(5, (node.beamWidth || 14) * 0.5);
    const maxBounces = Math.max(0, Math.min(3, node.bounces));
    const maxHitsPerBeam = Math.max(1, node.pierce + 1);

    const beamPerpX = -Math.sin(baseAngle);
    const beamPerpY = Math.cos(baseAngle);
    const beamWingSpan =
      node.pattern === 'wingtip' && node.wingtipSpanPx > 0
        ? node.wingtipSpanPx * (node.depth >= 1 ? 0.6 : 1)
        : 0;
    const beamConvergeRad = ((node.wingtipConvergeDeg || 0) * Math.PI) / 180;

    for (let i = 0; i < beamCount; i += 1) {
      let angle = baseAngle;
      let startX = originX;
      let startY = originY;
      if (node.pattern === 'ring' && beamCount > 1) {
        angle = baseAngle + (i / beamCount) * Math.PI * 2;
      } else if (node.pattern === 'wingtip' && beamCount > 1 && beamWingSpan > 0) {
        const side = (i / (beamCount - 1)) * 2 - 1; // -1 left wingtip -> +1 right wingtip
        startX = Math.max(12, Math.min(WORLD_W - 12, originX + beamPerpX * side * beamWingSpan));
        startY = Math.max(12, Math.min(WORLD_H - 12, originY + beamPerpY * side * beamWingSpan));
        angle = baseAngle - side * beamConvergeRad;
        if (totalSpreadRad > 0) {
          angle += (Math.random() - 0.5) * totalSpreadRad * 0.45;
        }
      } else if (beamCount > 1) {
        const fanSpan = Math.max(
          totalSpreadRad,
          0.16 * fanFloorScale * Math.min(beamCount - 1, 4)
        );
        const t = i / (beamCount - 1) - 0.5;
        angle = baseAngle + t * fanSpan;
      } else if (totalSpreadRad > 0) {
        angle = baseAngle + (Math.random() - 0.5) * totalSpreadRad;
      }

      world.stageShotsByProjectile.beam = (world.stageShotsByProjectile.beam ?? 0) + 1;

      const ptsX: number[] = [startX];
      const ptsY: number[] = [startY];
      let curX = startX;
      let curY = startY;
      let dx = Math.cos(angle);
      let dy = Math.sin(angle);
      let remLen = maxLen;
      let bounceTriggersEmitted = 0;

      for (let seg = 0; seg <= maxBounces && remLen > 8; seg += 1) {
        let tHit = remLen;
        let hitVertical = false;
        let hitHorizontal = false;
        if (dx > 0.0001) {
          const t = (WORLD_W - 6 - curX) / dx;
          if (t > 1 && t < tHit) {
            tHit = t;
            hitVertical = true;
            hitHorizontal = false;
          }
        } else if (dx < -0.0001) {
          const t = (6 - curX) / dx;
          if (t > 1 && t < tHit) {
            tHit = t;
            hitVertical = true;
            hitHorizontal = false;
          }
        }
        if (dy > 0.0001) {
          const t = (WORLD_H - 6 - curY) / dy;
          if (t > 1 && t < tHit) {
            tHit = t;
            hitHorizontal = true;
            hitVertical = false;
          }
        } else if (dy < -0.0001) {
          const t = (6 - curY) / dy;
          if (t > 1 && t < tHit) {
            tHit = t;
            hitHorizontal = true;
            hitVertical = false;
          }
        }

        const nextX = curX + dx * tHit;
        const nextY = curY + dy * tHit;
        ptsX.push(nextX);
        ptsY.push(nextY);
        curX = nextX;
        curY = nextY;
        remLen -= tHit;

        if ((hitVertical || hitHorizontal) && seg < maxBounces) {
          if (hitVertical) dx = -dx;
          if (hitHorizontal) dy = -dy;
          const bounceSparks = Math.max(
            0,
            Math.round(4 * Math.pow(world.playerProjectileOpacity, 1.5))
          );
          if (bounceSparks > 0) {
            spawnExplosionParticles(world, curX, curY, '#FEF08A', bounceSparks);
          }
          if (node.triggers.length > 0 && bounceTriggersEmitted < 2) {
            for (const trig of node.triggers) {
              if (trig.event !== 'onBounce') continue;
              const cap = Math.max(1, trig.maxBounceTriggers ?? 2);
              if (bounceTriggersEmitted >= cap) continue;
              bounceTriggersEmitted += 1;
              const reflTarget = findNearestEnemy(world, curX, curY, -1);
              const reflAim = reflTarget
                ? Math.atan2(reflTarget.y - curY, reflTarget.x - curX)
                : Math.atan2(dy, dx);
              fireTriggerPayload(
                world,
                trig,
                curX,
                curY,
                reflAim,
                -1,
                onEnemyDeath,
                resolvedRootShotId
              );
            }
          }
        } else {
          break;
        }
      }

      spawnPlayerBeam(world, ptsX, ptsY, node.beamWidth || 14, compressionMult > 1.01);

      // Collect enemies intersected across all segments (reflected bank-shots can re-hit once at 0.55x!)
      const hitCountByEnemy = new Map<number, number>();
      let hitsDone = 0;
      let hitTriggersEmitted = 0;

      for (let s = 0; s < ptsX.length - 1 && hitsDone < maxHitsPerBeam; s += 1) {
        const sx1 = ptsX[s];
        const sy1 = ptsY[s];
        const sx2 = ptsX[s + 1];
        const sy2 = ptsY[s + 1];
        const segHitSet = new Set<number>();
        const candidates: Array<{ enemy: EnemyUnit; dist2: number }> = [];
        for (let ei = 0; ei < world.enemies.length; ei += 1) {
          const e = world.enemies[ei];
          if (e.hp <= 0 || e.id === ignoreEnemyId || segHitSet.has(e.id)) continue;
          const prevHits = hitCountByEnemy.get(e.id) ?? 0;
          if (prevHits >= 2) continue;
          const r = halfWidth + e.radius;
          if (pointToSegmentDistSq(e.x, e.y, sx1, sy1, sx2, sy2) <= r * r) {
            const ox = e.x - sx1;
            const oy = e.y - sy1;
            candidates.push({ enemy: e, dist2: ox * ox + oy * oy });
          }
        }
        candidates.sort((a, b) => a.dist2 - b.dist2);

        for (let c = 0; c < candidates.length && hitsDone < maxHitsPerBeam; c += 1) {
          const e = candidates[c].enemy;
          if (e.hp <= 0) continue;
          const prevHits = hitCountByEnemy.get(e.id) ?? 0;
          segHitSet.add(e.id);
          hitCountByEnemy.set(e.id, prevHits + 1);
          hitsDone += 1;

          let hitDmg = prevHits > 0 ? Math.max(2, Math.round(beamBaseDmg * 0.55)) : beamBaseDmg;
          if (node.pierceDamageRamp > 0 && hitsDone > 1) {
            const rampBonus = Math.min(
              node.pierceDamageRampMax,
              (hitsDone - 1) * node.pierceDamageRamp
            );
            hitDmg = Math.round(hitDmg * (1 + rampBonus));
          }
          if (
            node.eliteBossBonusMult > 0 &&
            (isActBossKind(e.kind) || e.isMiniboss || e.isElite)
          ) {
            hitDmg = Math.round(hitDmg * (1 + node.eliteBossBonusMult));
          }
          let isCrit = false;
          if (resolvedCritChance > 0 && Math.random() < resolvedCritChance) {
            isCrit = true;
            hitDmg = Math.round(hitDmg * effectiveCritMult);
            soundEngine.playCritPing();
            if (world.castPlan?.weaponMythicAspectId === 'apex_capacitor') {
              world.apexCapacitorCritCounter += 1;
              if (world.apexCapacitorCritCounter >= 8) {
                world.apexCapacitorCritCounter = 0;
                world.apexCapacitorSurgeTimer = 1.5;
              }
            }
          }
          if (node.burningBonusMult > 0 && (e.igniteTimer > 0 || e.scorchedTimer > 0)) {
            hitDmg = Math.round(hitDmg * (1 + node.burningBonusMult));
          }
          if (e.sunderTimer > 0 && e.sunderBonus > 0) {
            hitDmg = Math.round(hitDmg * (1 + e.sunderBonus));
          }
          if ((e.fractureTimer ?? 0) > 0 && (e.fractureBonus ?? 0) > 0) {
            hitDmg = Math.round(hitDmg * (1 + (e.fractureBonus ?? 0)));
          }
          if (
            node.resonantStatusBonusMult > 0 &&
            (e.igniteTimer > 0 ||
              e.scorchedTimer > 0 ||
              e.sunderTimer > 0 ||
              e.armorBrokenTimer > 0 ||
              (e.fractureTimer ?? 0) > 0 ||
              (e.rimeStacks ?? 0) > 0 ||
              (e.corrodedStacks ?? 0) > 0)
          ) {
            hitDmg = Math.round(hitDmg * (1 + node.resonantStatusBonusMult));
          }
          hitDmg = applyConcussiveVulnBonus(e, hitDmg, node.concussiveVulnBonus);
          const armorBonusMult =
            node.pierce > 0 || resolvedArmorShred > 0
              ? 1 + Math.min(3, node.pierce) * 0.2 + resolvedArmorShred
              : 1;

          dealEnemyDamage(world, e, hitDmg, 'beam', node.depth, 'direct', true, armorBonusMult);
          e.hitFlash = isCrit ? 0.11 : 0.08;
          const beamHitSparks = Math.max(
            1,
            Math.round((isCrit ? 7 : 4) * Math.pow(world.playerProjectileOpacity, 1.4))
          );
          spawnExplosionParticles(world, e.x, e.y, isCrit ? '#FEF08A' : '#FDE68A', beamHitSparks);

          if (node.fractureDuration > 0 && node.fractureBonusMult > 0 && e.hp > 0) {
            e.fractureTimer = Math.max(e.fractureTimer ?? 0, node.fractureDuration);
            e.fractureBonus = Math.max(e.fractureBonus ?? 0, node.fractureBonusMult);
          }

          if (node.igniteDpsMult > 0 && node.igniteDuration > 0 && e.hp > 0) {
            const dotThermalMult = node.burningBonusMult > 0 ? 1 + node.burningBonusMult * 0.65 : 1;
            e.igniteDps = Math.max(e.igniteDps, hitDmg * node.igniteDpsMult * dotThermalMult);
            e.igniteTimer = Math.max(e.igniteTimer, node.igniteDuration);
            world.metrics.statusAppsTotal += 1;
          }

          if (node.chargeOnHit > 0 && e.hp > 0) {
            applyChargeStatus(world, e, node.chargeOnHit);
          }
          if (isCrit && e.hp > 0) {
            triggerChargeDischarge(
              world,
              e,
              hitDmg,
              'beam',
              node.depth,
              compressionMult > 1.01,
              onEnemyDeath
            );
          }

          const beamSegAim = Math.atan2(sy2 - sy1, sx2 - sx1);
          applyRimeAndShatter(
            world,
            e,
            hitDmg,
            isCrit,
            node.rimeStacksOnHit,
            node.shatterBonusMult,
            node.shatterSplintersAdd,
            false,
            1,
            'beam',
            node.depth,
            effectiveTriggers,
            beamSegAim,
            onEnemyDeath,
            resolvedRootShotId
          );
          if (node.corrosiveStacksOnHit > 0 && e.hp > 0) {
            applyCorrosiveStatus(
              world,
              e,
              hitDmg,
              node.corrosiveStacksOnHit,
              node.corrosiveDpsMult,
              node.corrosiveTickSpeedMult,
              node.corrosiveBoilMult,
              'beam',
              node.depth,
              onEnemyDeath
            );
          }

          if (node.staticChainJumps > 0) {
            triggerStaticCoilArcs(
              world,
              e,
              hitDmg,
              node.staticChainJumps,
              node.staticChainRange,
              node.staticChainDamageMult,
              'beam',
              node.depth,
              compressionMult > 1.01,
              onEnemyDeath
            );
          }

          if (
            effectiveTriggers.length > 0 &&
            hitTriggersEmitted < 2 &&
            shouldFireTriggerOnEnemy(world, e)
          ) {
            const segAim = Math.atan2(sy2 - sy1, sx2 - sx1);
            let fired = false;
            for (const trig of effectiveTriggers) {
              if (trig.event === 'onHit') {
                fireTriggerPayload(world, trig, e.x, e.y, segAim, e.id, onEnemyDeath);
                fired = true;
              } else if (trig.event === 'onCrit' && isCrit) {
                fireTriggerPayload(world, trig, e.x, e.y, segAim, e.id, onEnemyDeath);
                fired = true;
              }
            }
            if (fired) hitTriggersEmitted += 1;
          }

          if (e.hp <= 0) {
            if (effectiveTriggers.length > 0 && shouldFireTriggerOnEnemy(world, e)) {
              for (const trig of effectiveTriggers) {
                if (trig.event === 'onKill') {
                  const nextT = findNearestEnemy(world, e.x, e.y, e.id);
                  const killAim = nextT
                    ? Math.atan2(nextT.y - e.y, nextT.x - e.x)
                    : Math.atan2(sy2 - sy1, sx2 - sx1);
                  fireTriggerPayload(world, trig, e.x, e.y, killAim, e.id, onEnemyDeath);
                }
              }
            }
            if (onEnemyDeath) onEnemyDeath(e);
          }
        }
      }

      // Fire On-Expire at beam endpoint & Pulse Relay (onTimer) once at beam midpoint
      if (node.triggers.length > 0 && ptsX.length >= 2) {
        const endX = ptsX[ptsX.length - 1];
        const endY = ptsY[ptsY.length - 1];
        const endAim = Math.atan2(dy, dx);
        const midX = (ptsX[0] + ptsX[1]) * 0.5;
        const midY = (ptsY[0] + ptsY[1]) * 0.5;
        const midTarget = findNearestEnemy(world, midX, midY, -1);
        const midAim = midTarget
          ? Math.atan2(midTarget.y - midY, midTarget.x - midX)
          : Math.atan2(ptsY[1] - ptsY[0], ptsX[1] - ptsX[0]);
        for (const trig of node.triggers) {
          if (trig.event === 'onExpire') {
            fireTriggerPayload(world, trig, endX, endY, endAim, -1, onEnemyDeath);
          } else if (trig.event === 'onTimer') {
            fireTriggerPayload(world, trig, midX, midY, midAim, -1, onEnemyDeath);
          }
        }
      }
    }
    return;
  }

  // ---- SPECIAL EXPERIMENTAL ARCHETYPE 2: DIVE-SIREN SHELL (SKY-DROP ARTILLERY) ----
  if (node.projectileType === 'siren') {
    const dropCount = Math.min(requested, 6);
    const compressionMult =
      requested > dropCount ? (requested / dropCount) * (1 + (world.castPlan?.overchargeBonus ?? 0.1)) : 1;
    const afterburnerMult =
      node.afterburnerDelay > 0 && node.afterburnerDamageBonus > 0
        ? 1 + node.afterburnerDamageBonus
        : 1;
    const dropDmg = Math.max(
      4,
      Math.round(node.damage * conditionalDmgMult * compressionMult * afterburnerMult)
    );
    const baseTarget =
      node.depth === 0 && (world.player.aimTargetX > 0 || world.player.aimTargetY > 0)
        ? { x: world.player.aimTargetX, y: world.player.aimTargetY }
        : (() => {
            const near = findNearestEnemy(world, originX, originY, ignoreEnemyId);
            return near
              ? { x: near.x, y: near.y }
              : {
                  x: originX + Math.cos(baseAngle) * 260,
                  y: originY + Math.sin(baseAngle) * 260,
                };
          })();

    for (let i = 0; i < dropCount; i += 1) {
      const sd = acquireSirenDrop(world);
      if (!sd) break;
      let tx = baseTarget.x;
      let ty = baseTarget.y;
      if (dropCount > 1) {
        if (node.pattern === 'wingtip' && node.wingtipSpanPx > 0) {
          const side = (i / (dropCount - 1)) * 2 - 1;
          const pX = -Math.sin(baseAngle);
          const pY = Math.cos(baseAngle);
          const bracketR = Math.max(24, node.wingtipSpanPx * 1.15) * Math.max(0.55, node.spreadMult || 1);
          tx += pX * side * bracketR;
          ty += pY * side * bracketR;
        } else {
          const ringA = baseAngle + (i / dropCount) * Math.PI * 2;
          const spreadR = Math.min(86, 36 + dropCount * 9) * Math.max(0.45, node.spreadMult || 1);
          tx += Math.cos(ringA) * spreadR;
          ty += Math.sin(ringA) * spreadR;
        }
      } else if (totalSpreadRad > 0.05) {
        tx += (Math.random() - 0.5) * 38;
        ty += (Math.random() - 0.5) * 38;
      }
      sd.active = true;
      sd.targetX = Math.max(44, Math.min(WORLD_W - 44, tx));
      sd.targetY = Math.max(44, Math.min(WORLD_H - 44, ty));
      sd.age = 0;
      sd.delay = Math.max(0.22, node.sirenDropDelay || 0.44);
      sd.radius = Math.max(54, node.explosionRadius || 82);
      sd.damage = dropDmg;
      sd.critChance = resolvedCritChance;
      sd.critMult = effectiveCritMult;
      sd.armorShredMult = resolvedArmorShred;
      sd.concussiveVulnBonus = node.concussiveVulnBonus;
      sd.burningBonusMult = node.burningBonusMult;
      sd.igniteDpsMult = node.igniteDpsMult;
      sd.igniteDuration = node.igniteDuration;
      sd.staticChainJumps = node.staticChainJumps;
      sd.staticChainRange = node.staticChainRange;
      sd.staticChainDamageMult = node.staticChainDamageMult;
      sd.chargeOnHit = node.chargeOnHit;
      sd.rimeStacksOnHit = node.rimeStacksOnHit;
      sd.shatterBonusMult = node.shatterBonusMult;
      sd.shatterSplintersAdd = node.shatterSplintersAdd;
      sd.corrosiveStacksOnHit = node.corrosiveStacksOnHit;
      sd.corrosiveDpsMult = node.corrosiveDpsMult;
      sd.corrosiveTickSpeedMult = node.corrosiveTickSpeedMult;
      sd.corrosiveBoilMult = node.corrosiveBoilMult;
      sd.overcharged = compressionMult > 1.01;
      if (sd.overcharged && world.castPlan?.weaponMythicAspectId === 'apex_capacitor') {
        world.apexCapacitorSurgeTimer = 1.5;
      }
      sd.depth = node.depth;
      sd.rootShotId = resolvedRootShotId;
      sd.sourceArchetype = 'siren';
      sd.triggers = effectiveTriggers;
      sd.angle = baseAngle;
      world.stageShotsByProjectile.siren = (world.stageShotsByProjectile.siren ?? 0) + 1;
    }
    return;
  }

  const isGlacialPincer = node.projectileType === 'glacial_pincer';
  const isBlightWasp = node.projectileType === 'blight_wasp';
  const isCryoSpireCast = node.projectileType === 'cryo_spire';
  const isBallLightningCast = node.projectileType === 'ball_lightning';
  const subPerCast = isGlacialPincer
    ? 2
    : isBlightWasp
      ? Math.max(1, node.waspSwarmCount || 3)
      : 1;
  const effectiveRequested = requested * subPerCast;

  const remainingBudget = Math.max(0, MAX_SPAWNS_PER_FRAME - world.spawnsThisFrame);
  const remainingPool = Math.max(0, PLAYER_BULLET_CAP - world.activePlayerBulletCount);
  const perCastCap = isBlightWasp
    ? 9
    : isCryoSpireCast
      ? MAX_ACTIVE_SPIRES
      : isBallLightningCast
        ? 1
        : effectiveRequested;
  let maxEmittable = Math.min(effectiveRequested, perCastCap, remainingBudget, remainingPool);
  if (isGlacialPincer && maxEmittable >= 2) {
    maxEmittable = Math.floor(maxEmittable / 2) * 2;
  } else if (isGlacialPincer && maxEmittable < 2) {
    maxEmittable = 0;
  }

  const overchargeBonus = world.castPlan?.overchargeBonus ?? 0.1;

  if (maxEmittable <= 0) {
    // Fold full overflow damage into an existing active player bullet near origin!
    world.overchargeEvents += 1;
    if (world.castPlan?.weaponMythicAspectId === 'apex_capacitor') {
      world.apexCapacitorSurgeTimer = 1.5;
    }
    const foldedDamage =
      node.damage * conditionalDmgMult * requested * (1 + overchargeBonus);
    for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
      const b = world.playerBullets[i];
      if (b.active) {
        b.damage += Math.round(foldedDamage);
        b.overchargeLevel = Math.min(4, b.overchargeLevel + 1);
        break;
      }
    }
    return;
  }

  const compressed = maxEmittable < effectiveRequested;
  const compressionRatio = compressed
    ? isBallLightningCast
      ? Math.min(2.6, 1 + (effectiveRequested - 1) * 0.55)
      : (effectiveRequested / maxEmittable) * (1 + overchargeBonus)
    : 1;
  if (compressed && !isBallLightningCast) {
    world.overchargeEvents += 1;
    if (world.castPlan?.weaponMythicAspectId === 'apex_capacitor') {
      world.apexCapacitorSurgeTimer = 1.5;
    }
  }

  const perpX = -Math.sin(baseAngle);
  const perpY = Math.cos(baseAngle);
  const wingSpan =
    node.pattern === 'wingtip' && node.wingtipSpanPx > 0
      ? node.wingtipSpanPx * (node.depth >= 1 ? 0.6 : 1)
      : 0;
  const wingConvergeRad = ((node.wingtipConvergeDeg || 0) * Math.PI) / 180;

  // Compute Glacial Pincer / Cryo-Spire focal deploy distance once per cast
  let pincerFocusDist = 300;
  let pincerOriginX = originX;
  let pincerOriginY = originY;
  let spireFocusDist = 240;
  if (isGlacialPincer) {
    if (node.depth === 0 && (world.player.aimTargetX > 0 || world.player.aimTargetY > 0)) {
      pincerFocusDist = Math.hypot(
        world.player.aimTargetX - originX,
        world.player.aimTargetY - originY
      );
      pincerFocusDist = Math.max(155, Math.min(510, pincerFocusDist));
    } else {
      const near = findNearestEnemy(world, originX, originY, ignoreEnemyId);
      if (near) {
        pincerFocusDist = Math.max(120, Math.min(440, Math.hypot(near.x - originX, near.y - originY)));
      } else {
        pincerFocusDist = 135;
        pincerOriginX = Math.max(24, Math.min(WORLD_W - 24, originX - Math.cos(baseAngle) * pincerFocusDist));
        pincerOriginY = Math.max(24, Math.min(WORLD_H - 24, originY - Math.sin(baseAngle) * pincerFocusDist));
      }
    }
  } else if (isCryoSpireCast) {
    if (node.depth >= 1) {
      spireFocusDist = 24;
    } else if (world.player.aimTargetX > 0 || world.player.aimTargetY > 0) {
      spireFocusDist = Math.max(
        115,
        Math.min(380, Math.hypot(world.player.aimTargetX - originX, world.player.aimTargetY - originY))
      );
    } else {
      const near = findNearestEnemy(world, originX, originY, ignoreEnemyId);
      spireFocusDist = near
        ? Math.max(115, Math.min(380, Math.hypot(near.x - originX, near.y - originY)))
        : 245;
    }
  }

  const logicalPairs = isGlacialPincer ? Math.max(1, maxEmittable / 2) : maxEmittable;

  for (let i = 0; i < maxEmittable; i += 1) {
    let angle = baseAngle;
    let spawnX = isGlacialPincer ? pincerOriginX : originX;
    let spawnY = isGlacialPincer ? pincerOriginY : originY;
    const pincerSide: -1 | 0 | 1 = isGlacialPincer ? (i % 2 === 0 ? -1 : 1) : 0;
    const pairIdx = isGlacialPincer ? Math.floor(i / 2) : i;

    if (isGlacialPincer) {
      if (logicalPairs > 1) {
        const fanSpan = Math.max(totalSpreadRad, 0.22 * fanFloorScale * Math.min(logicalPairs - 1, 3));
        const t = pairIdx / (logicalPairs - 1) - 0.5;
        angle = baseAngle + t * fanSpan;
      } else if (totalSpreadRad > 0) {
        angle = baseAngle + (Math.random() - 0.5) * totalSpreadRad * 0.4;
      }
    } else if (isBlightWasp) {
      const frac = maxEmittable > 1 ? i / (maxEmittable - 1) - 0.5 : 0;
      const swarmSpread = Math.max(0.72, totalSpreadRad);
      angle = baseAngle + frac * swarmSpread + (Math.random() - 0.5) * 0.16;
    } else if (node.pattern === 'ring' && maxEmittable > 1) {
      angle = baseAngle + (i / maxEmittable) * Math.PI * 2;
    } else if (node.pattern === 'wingtip' && maxEmittable > 1 && wingSpan > 0) {
      const side = (i / (maxEmittable - 1)) * 2 - 1; // -1 left wingtip -> +1 right wingtip
      spawnX = Math.max(12, Math.min(WORLD_W - 12, originX + perpX * side * wingSpan));
      spawnY = Math.max(12, Math.min(WORLD_H - 12, originY + perpY * side * wingSpan));
      // Converge inward slightly so twin wingtip rounds cross at mid-range (~460px)
      angle = baseAngle - side * wingConvergeRad;
      if (totalSpreadRad > 0) {
        angle += (Math.random() - 0.5) * totalSpreadRad * 0.45;
      }
    } else if (maxEmittable > 1) {
      const fanSpan = Math.max(
        totalSpreadRad,
        0.16 * fanFloorScale * Math.min(maxEmittable - 1, 4)
      );
      const t = i / (maxEmittable - 1) - 0.5;
      angle = baseAngle + t * fanSpan;
    } else if (totalSpreadRad > 0) {
      angle = baseAngle + (Math.random() - 0.5) * totalSpreadRad;
    }

    // Enforce hard MAX_ACTIVE_MINES cap by scheduling oldest live mine for immediate fuse detonation
    if (node.projectileType === 'mine') {
      let liveMines = 0;
      let oldestMine: PlayerBullet | null = null;
      for (let m = 0; m < PLAYER_BULLET_CAP; m += 1) {
        const cand = world.playerBullets[m];
        if (cand.active && cand.projectileType === 'mine' && cand.age < cand.lifetime) {
          liveMines += 1;
          if (!oldestMine || cand.age > oldestMine.age) {
            oldestMine = cand;
          }
        }
      }
      if (liveMines >= MAX_ACTIVE_MINES && oldestMine) {
        oldestMine.age = oldestMine.lifetime;
      }
    }

    // Clockwork Escort hard orbital cap (default 5): evict oldest orbiting escort by flinging it at an enemy!
    if (node.projectileType === 'orbital') {
      const orbitCap = Math.max(2, node.orbitMaxActive || 5);
      let liveOrbitals = 0;
      let oldestOrb: PlayerBullet | null = null;
      for (let o = 0; o < PLAYER_BULLET_CAP; o += 1) {
        const cand = world.playerBullets[o];
        if (cand.active && cand.projectileType === 'orbital' && !cand.orbitDetached) {
          liveOrbitals += 1;
          if (!oldestOrb || cand.age > oldestOrb.age) {
            oldestOrb = cand;
          }
        }
      }
      if (liveOrbitals >= orbitCap && oldestOrb) {
        oldestOrb.orbitDetached = true;
        oldestOrb.damage = Math.max(3, Math.round(oldestOrb.damage * 1.35));
        oldestOrb.baseDamage = oldestOrb.damage;
        const target = findNearestEnemy(world, oldestOrb.x, oldestOrb.y, -1);
        const flingAngle = target
          ? Math.atan2(target.y - oldestOrb.y, target.x - oldestOrb.x)
          : baseAngle;
        oldestOrb.angle = flingAngle;
        oldestOrb.speed = 640;
        oldestOrb.baseSpeed = 640;
        oldestOrb.vx = Math.cos(flingAngle) * 640;
        oldestOrb.vy = Math.sin(flingAngle) * 640;
        oldestOrb.lifetime = oldestOrb.age + 1.15;
        oldestOrb.lastHitEnemyId = -1;
        oldestOrb.hitEnemyIds.length = 0;
        spawnExplosionParticles(world, oldestOrb.x, oldestOrb.y, '#FDE047', 6);
      }
    }

    // Cryo-Spire hard pylon cap (max 3): evict oldest spire cleanly with a compact collapse burst
    if (node.projectileType === 'cryo_spire') {
      let liveSpires = 0;
      let oldestSpire: PlayerBullet | null = null;
      for (let s = 0; s < PLAYER_BULLET_CAP; s += 1) {
        const cand = world.playerBullets[s];
        if (cand.active && cand.projectileType === 'cryo_spire' && cand.age < cand.lifetime) {
          liveSpires += 1;
          if (!oldestSpire || cand.age > oldestSpire.age) {
            oldestSpire = cand;
          }
        }
      }
      if (liveSpires >= MAX_ACTIVE_SPIRES && oldestSpire) {
        oldestSpire.spireNovaShards = 4;
        oldestSpire.damage = Math.max(2, Math.round(oldestSpire.damage * 0.56));
        oldestSpire.age = oldestSpire.lifetime;
      }
    }

    // Ball Lightning hard active cap (default 3): extras despawn the oldest orb cleanly
    if (node.projectileType === 'ball_lightning') {
      const ballCap = Math.max(1, node.ballMaxActive || 3);
      let liveBalls = 0;
      let oldestBall: PlayerBullet | null = null;
      for (let bi = 0; bi < PLAYER_BULLET_CAP; bi += 1) {
        const cand = world.playerBullets[bi];
        if (cand.active && cand.projectileType === 'ball_lightning') {
          liveBalls += 1;
          if (!oldestBall || cand.age > oldestBall.age) {
            oldestBall = cand;
          }
        }
      }
      if (liveBalls >= ballCap && oldestBall) {
        oldestBall.active = false;
        oldestBall.ballReaimBounces = 0;
        oldestBall.age = oldestBall.lifetime;
      }
    }

    const slot = acquirePlayerBullet(world);
    if (!slot) break;

    world.spawnsThisFrame += 1;
    slot.active = true;
    resetExperimentalBulletFields(slot);
    slot.x = spawnX;
    slot.y = spawnY;
    slot.originX = spawnX;
    slot.originY = spawnY;
    slot.vfxSeed = Math.random() * 100;
    slot.angle = angle;
    slot.launchAngle = angle;
    // Triggered Sky-Mines deploy near the triggering impact/bounce rather than flying 115px past the target
    const launchSpd =
      node.mineTriggerRadius > 0 && node.depth >= 1
        ? Math.max(95, Math.round(node.speed * 0.42))
        : node.speed;
    slot.speed = launchSpd;
    slot.baseSpeed = launchSpd;
    slot.vx = Math.cos(angle) * launchSpd;
    slot.vy = Math.sin(angle) * launchSpd;
    slot.radius = compressed ? node.radius * 1.25 : node.radius;
    const rawDmg = Math.max(
      2,
      Math.round(node.damage * conditionalDmgMult * compressionRatio)
    );
    const dmg = isGlacialPincer ? Math.max(2, Math.round(rawDmg * 0.42)) : rawDmg;
    slot.damage = dmg;
    slot.baseDamage = dmg;
    slot.pierce = node.pierce;
    slot.bounces =
      node.bounces + (hasActiveBountyMutator(world, 'ricochet_walls') ? 1 : 0);
    slot.bounceStacks = 0;
    slot.homing = node.homing;
    slot.homingMaxTurnRad = node.homingMaxTurnRad;
    slot.homingTurnUsedRad = 0;
    slot.lifetime = node.lifetime;
    slot.age = 0;
    slot.explosionRadius = node.explosionRadius;
    slot.projectileType = node.projectileType;
    slot.sourceArchetype = node.projectileType;
    slot.isShrapnel = false;
    world.stageShotsByProjectile[node.projectileType] =
      (world.stageShotsByProjectile[node.projectileType] ?? 0) + 1;
    slot.critChance = resolvedCritChance;
    slot.critMult = effectiveCritMult;
    slot.accelMult = node.accelMult;
    slot.proximityRadius = node.proximityRadius;
    slot.shrapnelCount = node.shrapnelCount;
    slot.shrapnelDamageMult = node.shrapnelDamageMult;
    slot.igniteDpsMult = node.igniteDpsMult;
    slot.igniteDuration = node.igniteDuration;
    slot.burningBonusMult = node.burningBonusMult;
    slot.chainJumps = node.chainJumps;
    slot.chainRange = node.chainRange;
    slot.chainFalloff = node.chainFalloff;
    slot.loneBonusMult = node.loneBonusMult;
    slot.bounceDamageRamp = node.bounceDamageRamp;
    slot.bounceSpeedRamp = node.bounceSpeedRamp;
    slot.maxBounceStacks = node.maxBounceStacks;
    slot.zoneRadius = node.zoneRadius;
    slot.zoneDuration = node.zoneDuration;
    slot.zoneDpsMult = node.zoneDpsMult;
    slot.zoneTriggerIcdSec = node.zoneTriggerIcdSec ?? 0.45;
    slot.returnApexSec = node.returnApexSec;
    slot.returnDamageBonus = node.returnDamageBonus;
    slot.hasReversed = false;
    slot.mineArmDelay = node.mineArmDelay;
    slot.mineTriggerRadius = node.mineTriggerRadius;
    slot.mineArmed = false;
    slot.vortexRadius = node.vortexRadius;
    slot.vortexDuration = node.vortexDuration;
    slot.vortexPullSpeed = node.vortexPullSpeed;
    slot.vortexDpsMult = node.vortexDpsMult;
    slot.vortexBossBonusMult = node.vortexBossBonusMult;
    slot.forkCount = node.forkCount;
    slot.forkDamageMult = node.forkDamageMult;
    slot.forkDepth = 0;
    slot.slagSplitCount = node.slagSplitCount;
    slot.slagDamageMult = node.slagDamageMult;
    slot.scorchedDuration = node.scorchedDuration;
    slot.scorchedBonusMult = node.scorchedBonusMult;
    slot.sunderDuration = node.sunderDuration;
    slot.sunderBonusMult = node.sunderBonusMult;
    slot.wispCount = node.wispCount;
    slot.wispDamageMult = node.wispDamageMult;
    slot.armorShredMult = resolvedArmorShred;
    slot.bounceTriggersUsed = 0;

    // Experimental projectile & modifier runtime fields
    slot.bolaHalfSpan = node.bolaHalfSpan;
    slot.spinAngle = angle + Math.PI * 0.5;
    slot.orbitRadius = node.orbitRadius;
    slot.orbitAngularSpeed = node.orbitAngularSpeed;
    slot.orbitAngle = angle + (maxEmittable > 1 ? (i / maxEmittable) * Math.PI * 2 : 0);
    slot.orbitHitCooldown = node.orbitHitCooldown || 0.34;
    if (node.projectileType === 'orbital') {
      slot.x = world.player.x + Math.cos(slot.orbitAngle) * slot.orbitRadius;
      slot.y = world.player.y + Math.sin(slot.orbitAngle) * slot.orbitRadius;
    }
    slot.chaffClearCap = node.chaffClearCap;
    slot.chaffClearChance = node.chaffClearChance;
    slot.chaffDamagePerClear = node.chaffDamagePerClear;
    slot.corkscrewAmplitude = node.corkscrewAmplitude;
    slot.corkscrewFrequency = node.corkscrewFrequency;
    slot.corkscrewPhase = i % 2 === 0 ? 0 : Math.PI;
    slot.afterburnerDelay = node.afterburnerDelay;
    slot.afterburnerSpeedMult = node.afterburnerSpeedMult || 1;
    slot.afterburnerDamageBonus = node.afterburnerDamageBonus;
    slot.concussiveVulnBonus = node.concussiveVulnBonus;
    slot.staticChainJumps = node.staticChainJumps;
    slot.staticChainRange = node.staticChainRange;
    slot.staticChainDamageMult = node.staticChainDamageMult;
    slot.chargeOnHit = node.chargeOnHit;
    slot.rootShotId = resolvedRootShotId;
    if (node.projectileType === 'ball_lightning') {
      slot.ballZapInterval = node.ballZapInterval || 0.3;
      slot.ballZapRange = node.ballZapRange || 120;
      const multicastExtraTargets = Math.max(0, Math.min(2, requested - 1));
      slot.ballZapTargets = Math.min(6, Math.max(1, (node.ballZapTargets || 2) + multicastExtraTargets));
      slot.ballZapDamageMult = node.ballZapDamageMult || 0.45;
      slot.ballZapTimer = slot.ballZapInterval * 0.5;
      // ORD-R10: Bounce modifier converts into expiry re-aims; orb ignores walls & has infinite pierce
      slot.ballReaimBounces = slot.bounces;
      slot.bounces = 0;
      slot.pierce = 999;
    }

    // Cryo & Corrosive experimental runtime fields
    slot.rimeStacksOnHit = node.rimeStacksOnHit;
    slot.rimeFractureCount = node.rimeFractureCount;
    slot.rimeFractureDmgMult = node.rimeFractureDmgMult;
    slot.spireRadius = node.spireRadius;
    slot.spirePulseInterval = node.spirePulseInterval || 0.62;
    slot.spirePulsesLeft = node.spirePulseCount;
    slot.spirePulseTimer = slot.spirePulseInterval * 0.85; // First hex pulse fires right after anchoring
    slot.spireAnchored = false;
    slot.spireNovaShards = node.spireNovaShards;
    slot.pincerSide = pincerSide;
    slot.pincerPairAngle = angle;
    slot.pincerTargetDist = isGlacialPincer
      ? pincerFocusDist
      : isCryoSpireCast
        ? spireFocusDist
        : 0;
    slot.pincerArcSpanPx = node.pincerArcSpanPx;
    slot.pincerClapBonusMult = node.pincerClapBonusMult;
    slot.pincerShatterPotency = node.pincerShatterPotency || 1;
    if (isGlacialPincer) {
      slot.pincerTravelTime = Math.max(0.28, pincerFocusDist / Math.max(320, launchSpd || 640));
      slot.lifetime = slot.pincerTravelTime + 0.08;
    }
    slot.pincerClapDone = false;
    slot.shatterBonusMult = node.shatterBonusMult;
    slot.shatterSplintersAdd = node.shatterSplintersAdd;
    // Blight-Wasp Swarm: lead Alpha hornet primes Corrosion and carries child triggers,
    // while wingmen hunt Corroded targets (+14%/stack) without multiplying trigger cascades.
    const isWaspWingman = isBlightWasp && i % subPerCast !== 0;
    slot.corrosiveStacksOnHit = isWaspWingman
      ? Math.max(0, node.corrosiveStacksOnHit - 1)
      : node.corrosiveStacksOnHit;
    slot.corrosiveDpsMult = node.corrosiveDpsMult;
    slot.corrosiveSplashRadius = node.corrosiveSplashRadius;
    slot.bellowsBaseRadius = slot.radius;
    slot.bellowsMaxRadius = node.bellowsMaxRadius;
    slot.waspCorrodedBonusPerStack = node.waspCorrodedBonusPerStack;
    slot.waspWeavePhase = Math.random() * Math.PI * 2;
    slot.corrosiveTickSpeedMult = node.corrosiveTickSpeedMult;
    slot.corrosiveBoilMult = node.corrosiveBoilMult;

    // Mythic Ordnance runtime fields
    slot.fractureDuration = node.fractureDuration;
    slot.fractureBonusMult = node.fractureBonusMult;
    slot.pierceDamageRamp = node.pierceDamageRamp;
    slot.pierceDamageRampMax = node.pierceDamageRampMax;
    slot.eliteBossBonusMult = node.eliteBossBonusMult;
    slot.piercesCompleted = 0;
    slot.resonantStatusBonusMult = node.resonantStatusBonusMult;
    slot.isMythicGhost = Boolean(options?.isGhost);

    slot.depth = node.depth;
    slot.overchargeLevel = compressed ? 1 : 0;
    slot.triggers = isWaspWingman ? [] : effectiveTriggers;
    slot.timerFired = false;
    slot.pulseTimer = 0;
    slot.pulsesFired = 0;
    slot.expireFired = false;
    slot.onKillProcs = 0;
    slot.lastHitEnemyId = ignoreEnemyId;
    slot.hitEnemyIds.length = 0;
    if (ignoreEnemyId >= 0) slot.hitEnemyIds.push(ignoreEnemyId);

    if (node.projectileType === 'mine') {
      world.activeMineCount += 1;
    } else if (
      node.projectileType === 'arc' &&
      world.activePlayerBulletCount < 240 &&
      i < 3
    ) {
      // Crackling muzzle spark when firing Arc Spark lightning
      const sparkA = angle + (Math.random() - 0.5) * 0.9;
      const sparkSpd = 90 + Math.random() * 110;
      spawnParticle(
        world,
        originX,
        originY,
        Math.cos(sparkA) * sparkSpd,
        Math.sin(sparkA) * sparkSpd,
        2.1,
        0.14,
        compressed ? '#6EE7B7' : '#7DD3FC',
        0.9
      );
    } else if (
      node.projectileType === 'caustic_bellows' &&
      world.activePlayerBulletCount < 240 &&
      i < 3
    ) {
      // Pressurized chartreuse mist jet at the muzzle when venting Caustic Bellows
      for (let pIdx = 0; pIdx < 2; pIdx += 1) {
        const ventA = angle + (Math.random() - 0.5) * 0.42;
        const ventSpd = 150 + Math.random() * 140;
        spawnParticle(
          world,
          originX,
          originY,
          Math.cos(ventA) * ventSpd,
          Math.sin(ventA) * ventSpd,
          3.2,
          0.22,
          pIdx === 0 ? '#BEF264' : '#84CC16',
          0.75
        );
      }
    }
  }

  if (world.activePlayerBulletCount > world.peakBullets) {
    world.peakBullets = world.activePlayerBulletCount;
  }
}

function fireTriggerPayload(
  world: EngineWorldState,
  trig: TriggerBinding,
  x: number,
  y: number,
  angle: number,
  ignoreEnemyId: number,
  onEnemyDeath: ((e: EnemyUnit) => void) | undefined,
  rootShotId = 0
): void {
  emitCastNode(
    world,
    trig.payload,
    x,
    y,
    angle,
    1.0,
    ignoreEnemyId,
    onEnemyDeath,
    rootShotId > 0 ? { rootShotId } : undefined
  );
  soundEngine.playTriggerCascade(trig.payload.depth);
}

function fireExpireTriggers(
  world: EngineWorldState,
  b: PlayerBullet,
  angle: number,
  ignoreEnemyId: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  if (b.expireFired || b.isShrapnel || b.triggers.length === 0) return;
  b.expireFired = true;
  for (const trig of b.triggers) {
    if (trig.event === 'onExpire') {
      fireTriggerPayload(world, trig, b.x, b.y, angle, ignoreEnemyId, onEnemyDeath, b.rootShotId);
    }
  }
}

function fireZoneExpireTriggers(
  world: EngineWorldState,
  x: number,
  y: number,
  fallbackAngle: number,
  triggers: TriggerBinding[],
  ringHex: string,
  ringRadius: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  if (triggers.length === 0) return;
  // Aim toward the nearest living enemy (ideal right after Magneto-Snare pulls a pack into the center)
  let aim = fallbackAngle;
  let bestDist2 = Infinity;
  for (let i = 0; i < world.enemies.length; i += 1) {
    const e = world.enemies[i];
    if (e.hp <= 0) continue;
    const dx = e.x - x;
    const dy = e.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDist2) {
      bestDist2 = d2;
      aim = d2 > 4 ? Math.atan2(dy, dx) : fallbackAngle;
    }
  }
  for (const trig of triggers) {
    fireTriggerPayload(world, trig, x, y, aim, -1, onEnemyDeath);
  }
  spawnBlastRing(world, x, y, ringRadius, ringHex, true);
  spawnExplosionParticles(world, x, y, ringHex, 9);
}

function fireBounceTriggers(
  world: EngineWorldState,
  b: PlayerBullet,
  aimAngle: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  if (b.isShrapnel || b.triggers.length === 0) return;
  if (b.bounceTriggerIcd > 0) return;
  let firedAny = false;
  for (const trig of b.triggers) {
    if (trig.event !== 'onBounce') continue;
    const cap = Math.max(1, trig.maxBounceTriggers ?? 2);
    if (b.bounceTriggersUsed >= cap) continue;
    b.bounceTriggersUsed += 1;
    firedAny = true;
    const target = findNearestEnemy(world, b.x, b.y, -1);
    const resolvedAim = target
      ? Math.atan2(target.y - b.y, target.x - b.x)
      : aimAngle;
    fireTriggerPayload(world, trig, b.x, b.y, resolvedAim, -1, onEnemyDeath, b.rootShotId);
    spawnExplosionParticles(world, b.x, b.y, '#F43F5E', 6);
  }
  if (firedAny) {
    b.bounceTriggerIcd = BOUNCE_TRIGGER_ICD_SEC;
  }
}

function spawnSoulWisps(
  world: EngineWorldState,
  b: PlayerBullet,
  originX: number,
  originY: number,
  ignoreEnemyId: number
): void {
  const count = Math.max(0, Math.min(3, b.wispCount));
  if (count <= 0 || b.wispDamageMult <= 0) return;
  const wispDmg = Math.max(2, Math.round(b.damage * b.wispDamageMult));

  for (let w = 0; w < count; w += 1) {
    if (world.spawnsThisFrame >= MAX_SPAWNS_PER_FRAME) break;
    const slot = acquirePlayerBullet(world);
    if (!slot) break;
    world.spawnsThisFrame += 1;

    const spreadAngle =
      b.angle + (w === 0 ? -0.65 : 0.65) + (Math.random() - 0.5) * 0.25;
    const wispSpd = 540 + Math.random() * 60;

    slot.active = true;
    resetExperimentalBulletFields(slot);
    slot.x = originX;
    slot.y = originY;
    slot.originX = originX;
    slot.originY = originY;
    slot.vfxSeed = Math.random() * 100;
    slot.angle = spreadAngle;
    slot.launchAngle = spreadAngle;
    slot.speed = wispSpd;
    slot.baseSpeed = wispSpd;
    slot.vx = Math.cos(spreadAngle) * wispSpd;
    slot.vy = Math.sin(spreadAngle) * wispSpd;
    slot.radius = 3.8;
    slot.damage = wispDmg;
    slot.baseDamage = wispDmg;
    slot.pierce = 0;
    slot.bounces = 0;
    slot.bounceStacks = 0;
    slot.homing = 8.5;
    slot.homingMaxTurnRad = 0;
    slot.homingTurnUsedRad = 0;
    slot.lifetime = 0.85;
    slot.age = 0;
    slot.explosionRadius = 0;
    slot.projectileType = 'soul_lance';
    slot.sourceArchetype = b.sourceArchetype || 'soul_lance';
    slot.isShrapnel = true;
    slot.critChance = 0;
    slot.critMult = 1;
    slot.accelMult = 0;
    slot.proximityRadius = 0;
    slot.shrapnelCount = 0;
    slot.shrapnelDamageMult = 0;
    slot.igniteDpsMult = 0;
    slot.igniteDuration = 0;
    slot.burningBonusMult = 0;
    slot.chainJumps = 0;
    slot.chainRange = 0;
    slot.chainFalloff = 0.75;
    slot.loneBonusMult = 0;
    slot.bounceDamageRamp = 0;
    slot.bounceSpeedRamp = 0;
    slot.maxBounceStacks = 0;
    slot.zoneRadius = 0;
    slot.zoneDuration = 0;
    slot.zoneDpsMult = 0;
    slot.returnApexSec = 0;
    slot.returnDamageBonus = 0;
    slot.hasReversed = false;
    slot.mineArmDelay = 0;
    slot.mineTriggerRadius = 0;
    slot.mineArmed = false;
    slot.vortexRadius = 0;
    slot.vortexDuration = 0;
    slot.vortexPullSpeed = 0;
    slot.vortexDpsMult = 0;
    slot.vortexBossBonusMult = 0;
    slot.forkCount = 0;
    slot.forkDamageMult = 0;
    slot.forkDepth = 1;
    slot.slagSplitCount = 0;
    slot.slagDamageMult = 0;
    slot.scorchedDuration = 0;
    slot.scorchedBonusMult = 0;
    slot.sunderDuration = 0;
    slot.sunderBonusMult = 0;
    slot.wispCount = 0;
    slot.wispDamageMult = 0;
    slot.armorShredMult = 0;
    slot.bounceTriggersUsed = 0;
    slot.depth = b.depth;
    slot.overchargeLevel = b.overchargeLevel;
    slot.triggers = [];
    slot.timerFired = true;
    slot.expireFired = true;
    slot.onKillProcs = 0;
    slot.lastHitEnemyId = ignoreEnemyId;
    slot.hitEnemyIds.length = 0;
    if (ignoreEnemyId >= 0) slot.hitEnemyIds.push(ignoreEnemyId);
  }
  spawnExplosionParticles(world, originX, originY, '#FFE4E6', 6);
}

const MAX_ON_KILL_PROCS_PER_BULLET = 3;

/**
 * Fires On-Kill triggers whenever the parent bullet secures a kill (direct, pierce,
 * splash detonation, or Arc chain jump), emitting a 2-shot burst per kill up to
 * MAX_ON_KILL_PROCS_PER_BULLET procs per parent bullet.
 */
function triggerBulletOnKill(
  world: EngineWorldState,
  b: PlayerBullet,
  victim: EnemyUnit,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  if (
    b.isShrapnel ||
    b.triggers.length === 0 ||
    b.onKillProcs >= MAX_ON_KILL_PROCS_PER_BULLET
  ) {
    return;
  }
  if (!shouldFireTriggerOnEnemy(world, victim)) return;
  for (const trig of b.triggers) {
    if (trig.event !== 'onKill') continue;
    if (b.onKillProcs >= MAX_ON_KILL_PROCS_PER_BULLET) break;
    b.onKillProcs += 1;

    const primaryTarget = findNearestEnemy(world, victim.x, victim.y, victim.id);
    const primaryAim = primaryTarget
      ? Math.atan2(primaryTarget.y - victim.y, primaryTarget.x - victim.x)
      : b.angle;
    const secondaryTarget = primaryTarget
      ? findNearestEnemy(world, primaryTarget.x, primaryTarget.y, primaryTarget.id)
      : null;
    const secondaryAim =
      secondaryTarget && secondaryTarget.id !== victim.id
        ? Math.atan2(secondaryTarget.y - victim.y, secondaryTarget.x - victim.x)
        : primaryAim + 0.24;

    fireTriggerPayload(world, trig, victim.x, victim.y, primaryAim, victim.id, onEnemyDeath, b.rootShotId);
    fireTriggerPayload(world, trig, victim.x, victim.y, secondaryAim, victim.id, onEnemyDeath, b.rootShotId);
    spawnExplosionParticles(world, victim.x, victim.y, '#F5B041', 6);
  }
}

function spawnForkChildren(
  world: EngineWorldState,
  b: PlayerBullet,
  hitEnemy: EnemyUnit
): void {
  if (b.isShrapnel || b.forkCount <= 0 || b.forkDepth >= 1) return;
  const count = Math.min(3, b.forkCount);
  const childDmg = Math.max(2, Math.round(b.damage * Math.max(0.25, b.forkDamageMult)));
  const remainingLife = Math.max(0.35, (b.lifetime - b.age) * 0.85);
  const angleOffsets = count === 3 ? [-0.45, 0, 0.45] : count === 2 ? [-0.42, 0.42] : [0];

  for (let f = 0; f < count; f += 1) {
    if (world.spawnsThisFrame >= MAX_SPAWNS_PER_FRAME) break;
    const slot = acquirePlayerBullet(world);
    if (!slot) break;
    world.spawnsThisFrame += 1;

    const childAngle = b.angle + angleOffsets[f];
    const childSpd = Math.max(260, b.speed);

    slot.active = true;
    resetExperimentalBulletFields(slot);
    slot.x = b.x;
    slot.y = b.y;
    slot.originX = b.x;
    slot.originY = b.y;
    slot.vfxSeed = Math.random() * 100;
    slot.angle = childAngle;
    slot.launchAngle = childAngle;
    slot.speed = childSpd;
    slot.baseSpeed = childSpd;
    slot.vx = Math.cos(childAngle) * childSpd;
    slot.vy = Math.sin(childAngle) * childSpd;
    slot.radius = Math.max(3.5, b.radius * 0.85);
    slot.damage = childDmg;
    slot.baseDamage = childDmg;
    slot.pierce = Math.max(0, b.pierce);
    // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
    slot.bounces = Math.min(1, Math.max(0, b.bounces));
    slot.bounceStacks = 0;
    slot.homing = b.homing;
    slot.homingMaxTurnRad = b.homingMaxTurnRad;
    slot.homingTurnUsedRad = 0;
    slot.lifetime = remainingLife;
    slot.age = 0;
    slot.explosionRadius = b.explosionRadius * 0.75;
    slot.projectileType = b.projectileType === 'mine' ? 'rivet' : b.projectileType;
    slot.sourceArchetype = b.sourceArchetype;
    slot.isShrapnel = false;
    slot.critChance = b.critChance;
    slot.critMult = b.critMult;
    slot.accelMult = 0;
    slot.proximityRadius = 0;
    slot.shrapnelCount = 0;
    slot.shrapnelDamageMult = 0;
    slot.igniteDpsMult = b.igniteDpsMult;
    slot.igniteDuration = b.igniteDuration;
    slot.burningBonusMult = b.burningBonusMult;
    slot.chainJumps = Math.max(0, b.chainJumps - 1);
    slot.chainRange = b.chainRange;
    slot.chainFalloff = b.chainFalloff;
    slot.loneBonusMult = b.loneBonusMult;
    slot.bounceDamageRamp = b.bounceDamageRamp;
    slot.bounceSpeedRamp = b.bounceSpeedRamp;
    slot.maxBounceStacks = b.maxBounceStacks;
    slot.zoneRadius = 0;
    slot.zoneDuration = 0;
    slot.zoneDpsMult = 0;
    slot.returnApexSec = 0;
    slot.returnDamageBonus = 0;
    slot.hasReversed = false;
    slot.mineArmDelay = 0;
    slot.mineTriggerRadius = 0;
    slot.mineArmed = false;
    slot.vortexRadius = 0;
    slot.vortexDuration = 0;
    slot.vortexPullSpeed = 0;
    slot.vortexDpsMult = 0;
    slot.vortexBossBonusMult = 0;
    slot.forkCount = 0;
    slot.forkDamageMult = 0;
    slot.forkDepth = b.forkDepth + 1; // Strict depth-1 recursion guard
    slot.slagSplitCount = 0;
    slot.slagDamageMult = 0;
    slot.scorchedDuration = b.scorchedDuration;
    slot.scorchedBonusMult = b.scorchedBonusMult;
    slot.sunderDuration = b.sunderDuration;
    slot.sunderBonusMult = b.sunderBonusMult;
    slot.wispCount = 0;
    slot.wispDamageMult = 0;
    slot.armorShredMult = b.armorShredMult;
    slot.bounceTriggersUsed = 0;
    slot.bolaHalfSpan = b.bolaHalfSpan > 0 ? Math.round(b.bolaHalfSpan * 0.78) : 0;
    slot.spinAngle = childAngle + Math.PI * 0.5;
    slot.concussiveVulnBonus = b.concussiveVulnBonus;
    slot.staticChainJumps = Math.max(0, b.staticChainJumps - 1);
    slot.staticChainRange = b.staticChainRange;
    slot.staticChainDamageMult = b.staticChainDamageMult;
    slot.rimeStacksOnHit = b.rimeStacksOnHit;
    slot.shatterBonusMult = b.shatterBonusMult;
    slot.shatterSplintersAdd = b.shatterSplintersAdd;
    slot.corrosiveStacksOnHit = b.corrosiveStacksOnHit;
    slot.corrosiveDpsMult = b.corrosiveDpsMult;
    slot.corrosiveTickSpeedMult = b.corrosiveTickSpeedMult;
    slot.corrosiveBoilMult = b.corrosiveBoilMult;
    slot.depth = b.depth;
    slot.overchargeLevel = b.overchargeLevel;
    slot.triggers = [];
    slot.timerFired = true;
    slot.expireFired = true;
    slot.onKillProcs = 0;
    slot.lastHitEnemyId = hitEnemy.id;
    slot.hitEnemyIds.length = 0;
    slot.hitEnemyIds.push(hitEnemy.id);
  }
}

function detonateFlakAirburst(
  world: EngineWorldState,
  b: PlayerBullet,
  directHitEnemyId: number,
  wasDirectHit: boolean,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const rad = Math.max(36, b.explosionRadius);
  const splashR2 = rad * rad;
  const splashMult = wasDirectHit ? 0.6 : 0.68;
  const splashDmg = Math.max(2, Math.round(b.damage * splashMult));

  const blastTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
  for (let i = blastTargets.length - 1; i >= 0; i -= 1) {
    const other = blastTargets[i];
    if (
      !other ||
      other.id === directHitEnemyId ||
      other.hp <= 0 ||
      b.hitEnemyIds.includes(other.id)
    ) {
      continue;
    }
    const dx = other.x - b.x;
    const dy = other.y - b.y;
    const effR = rad + other.radius * 0.45;
    if (dx * dx + dy * dy <= effR * effR || dx * dx + dy * dy <= splashR2) {
      const burnBoost =
        b.burningBonusMult > 0 && (other.igniteTimer > 0 || other.scorchedTimer > 0)
          ? 1 + b.burningBonusMult * 0.75
          : 1;
        dealEnemyDamage(
          world,
          other,
          Math.round(splashDmg * burnBoost),
          b.sourceArchetype,
          b.depth,
          'secondary',
          true
        );
        other.hitFlash = 0.07;
        if (b.rimeStacksOnHit > 0) {
          applyRimeAndShatter(
            world,
            other,
            Math.round(splashDmg * burnBoost),
            false,
            b.rimeStacksOnHit,
            b.shatterBonusMult,
            b.shatterSplintersAdd,
            false,
            1,
            b.sourceArchetype,
            b.depth,
            b.triggers,
            b.angle,
            onEnemyDeath
          );
        }
        if (b.corrosiveStacksOnHit > 0 && other.hp > 0) {
          applyCorrosiveStatus(
            world,
            other,
            Math.round(splashDmg * burnBoost),
            b.corrosiveStacksOnHit,
            b.corrosiveDpsMult,
            b.corrosiveTickSpeedMult,
            b.corrosiveBoilMult,
            b.sourceArchetype,
            b.depth,
            onEnemyDeath
          );
        }
        if (other.hp <= 0) {
          onEnemyDeath(other);
        }
      }
    }

  spawnBlastRing(world, b.x, b.y, rad, '#F5B041', true, 'flak');
  spawnExplosionParticles(world, b.x, b.y, '#FBBF24', 11);
  soundEngine.playAirburstPop();

  // Spray short-range non-triggering brass shrapnel pellets in a forward shotgun cone
  const count = Math.max(0, Math.min(6, b.shrapnelCount));
  if (count > 0 && b.shrapnelDamageMult > 0) {
    const shardDmg = Math.max(2, Math.round(b.damage * b.shrapnelDamageMult));
    const coneHalf = 0.68; // ~±39° punchy shotgun fan
    for (let s = 0; s < count; s += 1) {
      if (world.spawnsThisFrame >= MAX_SPAWNS_PER_FRAME) break;
      const slot = acquirePlayerBullet(world);
      if (!slot) break;
      world.spawnsThisFrame += 1;
      const frac = count > 1 ? s / (count - 1) - 0.5 : 0;
      const shardAngle = b.angle + frac * coneHalf * 2 + (Math.random() - 0.5) * 0.14;
      const shardSpd = 640 + Math.random() * 90;

      slot.active = true;
      resetExperimentalBulletFields(slot);
      slot.x = b.x;
      slot.y = b.y;
      slot.originX = b.x;
      slot.originY = b.y;
      slot.vfxSeed = Math.random() * 100;
      slot.angle = shardAngle;
      slot.launchAngle = shardAngle;
      slot.speed = shardSpd;
      slot.baseSpeed = shardSpd;
      slot.vx = Math.cos(shardAngle) * shardSpd;
      slot.vy = Math.sin(shardAngle) * shardSpd;
      slot.radius = 3.2;
      slot.damage = shardDmg;
      slot.baseDamage = shardDmg;
      slot.pierce = 0;
      slot.bounces = 0;
      slot.bounceStacks = 0;
      slot.homing = 0;
      slot.homingMaxTurnRad = 0;
      slot.homingTurnUsedRad = 0;
      slot.lifetime = 0.24;
      slot.age = 0;
      slot.explosionRadius = 0;
      slot.projectileType = 'rivet';
      slot.sourceArchetype = b.sourceArchetype || 'flak';
      slot.isShrapnel = true;
      slot.critChance = 0;
      slot.critMult = 1;
      slot.accelMult = 0;
      slot.proximityRadius = 0;
      slot.shrapnelCount = 0;
      slot.shrapnelDamageMult = 0;
      slot.igniteDpsMult = 0;
      slot.igniteDuration = 0;
      slot.burningBonusMult = 0;
      slot.chainJumps = 0;
      slot.chainRange = 0;
      slot.chainFalloff = 0.75;
      slot.loneBonusMult = 0;
      slot.bounceDamageRamp = 0;
      slot.bounceSpeedRamp = 0;
      slot.maxBounceStacks = 0;
      slot.zoneRadius = 0;
      slot.zoneDuration = 0;
      slot.zoneDpsMult = 0;
      slot.returnApexSec = 0;
      slot.returnDamageBonus = 0;
      slot.hasReversed = false;
      slot.mineArmDelay = 0;
      slot.mineTriggerRadius = 0;
      slot.mineArmed = false;
      slot.vortexRadius = 0;
      slot.vortexDuration = 0;
      slot.vortexPullSpeed = 0;
      slot.vortexDpsMult = 0;
      slot.vortexBossBonusMult = 0;
      slot.forkCount = 0;
      slot.forkDamageMult = 0;
      slot.forkDepth = 1;
      slot.slagSplitCount = 0;
      slot.slagDamageMult = 0;
      slot.scorchedDuration = 0;
      slot.scorchedBonusMult = 0;
      slot.sunderDuration = 0;
      slot.sunderBonusMult = 0;
      slot.wispCount = 0;
      slot.wispDamageMult = 0;
      slot.armorShredMult = 0;
      slot.bounceTriggersUsed = 0;
      slot.depth = b.depth;
      slot.overchargeLevel = b.overchargeLevel;
      slot.triggers = [];
      slot.timerFired = true;
      slot.expireFired = true;
      slot.onKillProcs = 0;
      slot.lastHitEnemyId = directHitEnemyId;
      slot.hitEnemyIds.length = 0;
      if (directHitEnemyId >= 0) slot.hitEnemyIds.push(directHitEnemyId);
      for (let h = 0; h < b.hitEnemyIds.length; h += 1) {
        const hid = b.hitEnemyIds[h];
        if (!slot.hitEnemyIds.includes(hid)) slot.hitEnemyIds.push(hid);
      }
    }
  }
}

function detonateNapalmCanister(
  world: EngineWorldState,
  b: PlayerBullet,
  directHitEnemyId: number,
  wasDirectHit: boolean,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const popRad = Math.max(32, b.explosionRadius);
  const popDmg = Math.max(2, Math.round(b.damage * (wasDirectHit ? 0.65 : 0.9)));

  const mortarTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
  for (let i = mortarTargets.length - 1; i >= 0; i -= 1) {
    const other = mortarTargets[i];
    if (
      !other ||
      other.id === directHitEnemyId ||
      other.hp <= 0 ||
      b.hitEnemyIds.includes(other.id)
    ) {
      continue;
    }
    const dx = other.x - b.x;
    const dy = other.y - b.y;
    const effR = popRad + other.radius * 0.4;
    if (dx * dx + dy * dy <= effR * effR) {
      const burnBoost =
        b.burningBonusMult > 0 && (other.igniteTimer > 0 || other.scorchedTimer > 0)
          ? 1 + b.burningBonusMult * 0.75
          : 1;
      dealEnemyDamage(
        world,
        other,
        Math.round(popDmg * burnBoost),
        b.sourceArchetype,
        b.depth,
        'secondary',
        true
      );
      other.hitFlash = 0.06;
      if (b.rimeStacksOnHit > 0) {
        applyRimeAndShatter(
          world,
          other,
          Math.round(popDmg * burnBoost),
          false,
          b.rimeStacksOnHit,
          b.shatterBonusMult,
          b.shatterSplintersAdd,
          false,
          1,
          b.sourceArchetype,
          b.depth,
          b.triggers,
          b.angle,
          onEnemyDeath
        );
      }
      if (b.corrosiveStacksOnHit > 0 && other.hp > 0) {
        applyCorrosiveStatus(
          world,
          other,
          Math.round(popDmg * burnBoost),
          b.corrosiveStacksOnHit,
          b.corrosiveDpsMult,
          b.corrosiveTickSpeedMult,
          b.corrosiveBoilMult,
          b.sourceArchetype,
          b.depth,
          onEnemyDeath
        );
      }
      if (other.hp <= 0) {
        onEnemyDeath(other);
      }
    }
  }

  // Thermal Overpressure amplifies Napalm Fire Zone DPS directly (making fire zones scale with OVP!)
  const zoneThermalMult = b.burningBonusMult > 0 ? 1 + b.burningBonusMult * 0.75 : 1;
  const zoneDps = Math.max(4, b.damage * b.zoneDpsMult * zoneThermalMult);
  // Hand off On-Expire, On-Hit, On-Crit, and Pulse Relay triggers to the lingering Fire Zone
  const {
    deferredExpire,
    hitTriggers: zoneHitTriggers,
    critTriggers: zoneCritTriggers,
    pulseTriggers: zonePulseTriggers,
  } = partitionZoneTriggers(b);
  const evicted = spawnFireZone(
    world,
    b.x,
    b.y,
    b.zoneRadius,
    zoneDps,
    b.zoneDuration,
    b.overchargeLevel > 0,
    deferredExpire,
    b.angle,
    {
      hitTriggers: zoneHitTriggers,
      critTriggers: zoneCritTriggers,
      pulseTriggers: zonePulseTriggers,
      critChance: b.critChance,
      hitIcdSec: b.zoneTriggerIcdSec || 0.45,
      initialPulsesFired: b.pulsesFired,
      staticChainJumps: b.staticChainJumps,
      staticChainRange: b.staticChainRange,
      staticChainDamageMult: b.staticChainDamageMult,
    }
  );
  if (evicted) {
    fireZoneExpireTriggers(
      world,
      evicted.x,
      evicted.y,
      evicted.expireAimAngle,
      evicted.expireTriggers,
      '#FB923C',
      46,
      onEnemyDeath
    );
  }
  spawnBlastRing(world, b.x, b.y, b.zoneRadius * 0.92, '#EA580C', true, 'napalm');
  spawnExplosionParticles(world, b.x, b.y, '#FB923C', 10);
  soundEngine.playNapalmIgnite();
}

function detonateSkyMine(
  world: EngineWorldState,
  b: PlayerBullet,
  directHitEnemyId: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const rad = Math.max(54, b.explosionRadius);
  const blastDmg = Math.max(4, Math.round(b.damage));

  const mineTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
  for (let i = mineTargets.length - 1; i >= 0; i -= 1) {
    const other = mineTargets[i];
    if (!other || other.id === directHitEnemyId || other.hp <= 0) continue;
    const dx = other.x - b.x;
    const dy = other.y - b.y;
    const effR = rad + other.radius * 0.48;
    if (dx * dx + dy * dy <= effR * effR) {
      dealEnemyDamage(world, other, blastDmg, b.sourceArchetype, b.depth, 'secondary', true);
      other.hitFlash = 0.08;
      if (b.rimeStacksOnHit > 0) {
        applyRimeAndShatter(
          world,
          other,
          blastDmg,
          false,
          b.rimeStacksOnHit,
          b.shatterBonusMult,
          b.shatterSplintersAdd,
          false,
          1,
          b.sourceArchetype,
          b.depth,
          b.triggers,
          b.angle,
          onEnemyDeath
        );
      }
      if (b.corrosiveStacksOnHit > 0 && other.hp > 0) {
        applyCorrosiveStatus(
          world,
          other,
          blastDmg,
          b.corrosiveStacksOnHit,
          b.corrosiveDpsMult,
          b.corrosiveTickSpeedMult,
          b.corrosiveBoilMult,
          b.sourceArchetype,
          b.depth,
          onEnemyDeath
        );
      }
      if (other.hp <= 0) {
        onEnemyDeath(other);
      }
    }
  }

  spawnBlastRing(world, b.x, b.y, rad, '#F59E0B', true, 'mine');
  spawnExplosionParticles(world, b.x, b.y, '#FBBF24', 13);
  soundEngine.playAirburstPop();
}

function deployMagnetoVortex(
  world: EngineWorldState,
  b: PlayerBullet,
  directHitEnemyId: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const popRad = Math.max(28, b.vortexRadius * 0.52);
  const popDmg = Math.max(2, Math.round(b.damage * 0.55));

  const vortexTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
  for (let i = vortexTargets.length - 1; i >= 0; i -= 1) {
    const other = vortexTargets[i];
    if (
      !other ||
      other.id === directHitEnemyId ||
      other.hp <= 0 ||
      b.hitEnemyIds.includes(other.id)
    ) {
      continue;
    }
    const dx = other.x - b.x;
    const dy = other.y - b.y;
    const effR = popRad + other.radius * 0.4;
    if (dx * dx + dy * dy <= effR * effR) {
      dealEnemyDamage(world, other, popDmg, b.sourceArchetype, b.depth, 'secondary', true);
      other.hitFlash = 0.06;
      if (other.hp <= 0) {
        onEnemyDeath(other);
      }
    }
  }

  const vortexDps = Math.max(4, b.damage * Math.max(0.5, b.vortexDpsMult));
  // Transfer On-Expire, On-Hit, On-Crit, and Pulse Relay triggers to the Gravity Well
  const {
    deferredExpire,
    hitTriggers: zoneHitTriggers,
    critTriggers: zoneCritTriggers,
    pulseTriggers: zonePulseTriggers,
  } = partitionZoneTriggers(b);
  const evicted = spawnVortexZone(
    world,
    b.x,
    b.y,
    b.vortexRadius,
    vortexDps,
    b.vortexPullSpeed,
    b.vortexBossBonusMult,
    b.vortexDuration,
    b.overchargeLevel > 0,
    deferredExpire,
    b.angle,
    {
      hitTriggers: zoneHitTriggers,
      critTriggers: zoneCritTriggers,
      pulseTriggers: zonePulseTriggers,
      critChance: b.critChance,
      hitIcdSec: b.zoneTriggerIcdSec || 0.45,
      initialPulsesFired: b.pulsesFired,
      staticChainJumps: b.staticChainJumps,
      staticChainRange: b.staticChainRange,
      staticChainDamageMult: b.staticChainDamageMult,
    }
  );
  if (evicted) {
    fireZoneExpireTriggers(
      world,
      evicted.x,
      evicted.y,
      evicted.expireAimAngle,
      evicted.expireTriggers,
      '#38BDF8',
      50,
      onEnemyDeath
    );
  }
  spawnBlastRing(world, b.x, b.y, b.vortexRadius * 0.88, '#38BDF8', true, 'vortex');
  spawnExplosionParticles(world, b.x, b.y, '#7DD3FC', 10);
  soundEngine.playTriggerCascade(Math.min(3, b.depth + 1));
}

function detonateMagmaMortar(
  world: EngineWorldState,
  b: PlayerBullet,
  directHitEnemyId: number,
  wasDirectHit: boolean,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const rad = Math.max(48, b.explosionRadius);
  const splashDmg = Math.max(3, Math.round(b.damage * (wasDirectHit ? 0.62 : 0.78)));

  const splashTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
  for (let i = splashTargets.length - 1; i >= 0; i -= 1) {
    const other = splashTargets[i];
    if (!other || other.hp <= 0) continue;
    const dx = other.x - b.x;
    const dy = other.y - b.y;
    const effR = rad + other.radius * 0.45;
    if (other.id === directHitEnemyId || dx * dx + dy * dy <= effR * effR) {
      if (b.scorchedDuration > 0 && b.scorchedBonusMult > 0) {
        other.scorchedTimer = Math.max(other.scorchedTimer, b.scorchedDuration);
        other.scorchedBonus = Math.max(other.scorchedBonus, b.scorchedBonusMult);
      }
      if (other.id !== directHitEnemyId && !b.hitEnemyIds.includes(other.id)) {
        const burnBoost =
          b.burningBonusMult > 0 && (other.igniteTimer > 0 || other.scorchedTimer > 0)
            ? 1 + b.burningBonusMult * 0.75
            : 1;
        dealEnemyDamage(
          world,
          other,
          Math.round(splashDmg * burnBoost),
          b.sourceArchetype,
          b.depth,
          'secondary',
          true
        );
        other.hitFlash = 0.08;
        if (b.rimeStacksOnHit > 0) {
          applyRimeAndShatter(
            world,
            other,
            Math.round(splashDmg * burnBoost),
            false,
            b.rimeStacksOnHit,
            b.shatterBonusMult,
            b.shatterSplintersAdd,
            false,
            1,
            b.sourceArchetype,
            b.depth,
            b.triggers,
            b.angle,
            onEnemyDeath
          );
        }
        if (b.corrosiveStacksOnHit > 0 && other.hp > 0) {
          applyCorrosiveStatus(
            world,
            other,
            Math.round(splashDmg * burnBoost),
            b.corrosiveStacksOnHit,
            b.corrosiveDpsMult,
            b.corrosiveTickSpeedMult,
            b.corrosiveBoilMult,
            b.sourceArchetype,
            b.depth,
            onEnemyDeath
          );
        }
        if (other.hp <= 0) {
          onEnemyDeath(other);
        }
      }
    }
  }

  spawnBlastRing(world, b.x, b.y, rad, '#F97316', true, 'magma');
  spawnExplosionParticles(world, b.x, b.y, '#FB923C', 13);
  soundEngine.playLavaBurst();

  // Burst into bouncing molten slag embers (non-triggering, 1 wall bounce)
  const count = Math.max(0, Math.min(5, b.slagSplitCount));
  if (count > 0 && b.slagDamageMult > 0) {
    const emberDmg = Math.max(2, Math.round(b.damage * b.slagDamageMult));
    const baseRot = b.angle + Math.PI * 0.25;
    for (let s = 0; s < count; s += 1) {
      if (world.spawnsThisFrame >= MAX_SPAWNS_PER_FRAME) break;
      const slot = acquirePlayerBullet(world);
      if (!slot) break;
      world.spawnsThisFrame += 1;
      const emberAngle = baseRot + (s / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
      const emberSpd = 460 + Math.random() * 85;

      slot.active = true;
      resetExperimentalBulletFields(slot);
      slot.x = b.x;
      slot.y = b.y;
      slot.originX = b.x;
      slot.originY = b.y;
      slot.vfxSeed = Math.random() * 100;
      slot.angle = emberAngle;
      slot.launchAngle = emberAngle;
      slot.speed = emberSpd;
      slot.baseSpeed = emberSpd;
      slot.vx = Math.cos(emberAngle) * emberSpd;
      slot.vy = Math.sin(emberAngle) * emberSpd;
      slot.radius = 4.2;
      slot.damage = emberDmg;
      slot.baseDamage = emberDmg;
      slot.pierce = 0;
      slot.bounces = 1;
      slot.bounceStacks = 0;
      slot.homing = 0;
      slot.homingMaxTurnRad = 0;
      slot.homingTurnUsedRad = 0;
      slot.lifetime = 0.45;
      slot.age = 0;
      slot.explosionRadius = 0;
      slot.projectileType = 'flare';
      slot.sourceArchetype = b.sourceArchetype || 'mortar';
      slot.isShrapnel = true;
      slot.critChance = 0;
      slot.critMult = 1;
      slot.accelMult = 0;
      slot.proximityRadius = 0;
      slot.shrapnelCount = 0;
      slot.shrapnelDamageMult = 0;
      slot.igniteDpsMult = 0;
      slot.igniteDuration = 0;
      slot.burningBonusMult = 0;
      slot.chainJumps = 0;
      slot.chainRange = 0;
      slot.chainFalloff = 0.75;
      slot.loneBonusMult = 0;
      slot.bounceDamageRamp = 0;
      slot.bounceSpeedRamp = 0;
      slot.maxBounceStacks = 0;
      slot.zoneRadius = 0;
      slot.zoneDuration = 0;
      slot.zoneDpsMult = 0;
      slot.returnApexSec = 0;
      slot.returnDamageBonus = 0;
      slot.hasReversed = false;
      slot.mineArmDelay = 0;
      slot.mineTriggerRadius = 0;
      slot.mineArmed = false;
      slot.vortexRadius = 0;
      slot.vortexDuration = 0;
      slot.vortexPullSpeed = 0;
      slot.vortexDpsMult = 0;
      slot.vortexBossBonusMult = 0;
      slot.forkCount = 0;
      slot.forkDamageMult = 0;
      slot.forkDepth = 1;
      slot.slagSplitCount = 0;
      slot.slagDamageMult = 0;
      slot.scorchedDuration = 0;
      slot.scorchedBonusMult = 0;
      slot.sunderDuration = 0;
      slot.sunderBonusMult = 0;
      slot.wispCount = 0;
      slot.wispDamageMult = 0;
      slot.armorShredMult = 0;
      slot.bounceTriggersUsed = 0;
      slot.depth = b.depth;
      slot.overchargeLevel = b.overchargeLevel;
      slot.triggers = [];
      slot.timerFired = true;
      slot.expireFired = true;
      slot.onKillProcs = 0;
      slot.lastHitEnemyId = directHitEnemyId;
      slot.hitEnemyIds.length = 0;
      if (directHitEnemyId >= 0) slot.hitEnemyIds.push(directHitEnemyId);
    }
  }
}

function performArcChainLightning(
  world: EngineWorldState,
  b: PlayerBullet,
  primary: EnemyUnit,
  baseHitDmg: number,
  onEnemyDeath: (e: EnemyUnit) => void
): number {
  const visited = new Set<number>([primary.id]);
  let fromX = primary.x;
  let fromY = primary.y;
  let currentDmg = baseHitDmg;
  const range2 = b.chainRange * b.chainRange;
  let jumpsDone = 0;

  for (let j = 0; j < b.chainJumps; j += 1) {
    let best: EnemyUnit | null = null;
    let bestD2 = range2;
    for (let i = 0; i < world.enemies.length; i += 1) {
      const cand = world.enemies[i];
      if (cand.hp <= 0 || visited.has(cand.id)) continue;
      const dx = cand.x - fromX;
      const dy = cand.y - fromY;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = cand;
      }
    }
    if (!best) break;

    visited.add(best.id);
    currentDmg = Math.max(2, Math.round(currentDmg * b.chainFalloff));
    const sunderAmp = best.sunderTimer > 0 ? 1 + best.sunderBonus : 1;
    dealEnemyDamage(
      world,
      best,
      Math.max(2, Math.round(currentDmg * sunderAmp)),
      b.sourceArchetype,
      b.depth,
      'secondary',
      true
    );
    best.hitFlash = 0.08;
    spawnArcBolt(world, fromX, fromY, best.x, best.y, b.overchargeLevel > 0);
    spawnExplosionParticles(world, best.x, best.y, '#38BDF8', 4);

    fromX = best.x;
    fromY = best.y;
    jumpsDone += 1;

    if (best.hp <= 0) {
      onEnemyDeath(best);
    }
  }

  return jumpsDone;
}

function applyBulletHit(
  world: EngineWorldState,
  b: PlayerBullet,
  e: EnemyUnit,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  let hitDamage = b.damage;
  // Bastion British Shorthair: Rotating Frontal Solar Shield Arc deflects non-piercing frontal hits (Piercing, Beams, AoE & flanks bypass cleanly!)
  if (
    e.kind === 'light_bastion_shorthair' &&
    e.shieldArcAngle !== undefined &&
    e.shieldArcHalf !== undefined &&
    b.pierce <= 0 &&
    !b.isShrapnel &&
    b.projectileType !== 'beam'
  ) {
    const impactAngle = Math.atan2(b.y - e.y, b.x - e.x);
    let diff = impactAngle - e.shieldArcAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) <= e.shieldArcHalf) {
      hitDamage = Math.max(1, Math.round(hitDamage * 0.25));
      spawnExplosionParticles(world, b.x, b.y, '#FEF08A', 4);
      if (Math.random() < 0.25) {
        soundEngine.playSunDiscRicochet();
      }
    }
  }
  // Delayed Afterburner pre-ignition strike penalty (rewards timing the hover-to-boost launch)
  if (!b.isShrapnel && b.afterburnerDelay > 0 && !b.afterburnerIgnited) {
    hitDamage = Math.max(2, Math.round(hitDamage * 0.85));
  }
  let isCrit = false;

  // 1. Precision Deadeye Crit (Rivet Bolt innate or Deadeye Lens modifier)
  if (!b.isShrapnel && b.critChance > 0 && Math.random() < b.critChance) {
    isCrit = true;
    hitDamage = Math.round(hitDamage * b.critMult);
    soundEngine.playCritPing();
    if (world.castPlan?.weaponMythicAspectId === 'apex_capacitor') {
      world.apexCapacitorCritCounter += 1;
      if (world.apexCapacitorCritCounter >= 8) {
        world.apexCapacitorCritCounter = 0;
        world.apexCapacitorSurgeTimer = 1.5;
      }
    }
  }

  // 1b. Skewer Lance Tip (Mythic): +14% dmg per enemy pierced (cap +42%) & +16% dmg vs Elites & Bosses
  if (!b.isShrapnel && b.pierceDamageRamp > 0 && b.piercesCompleted > 0) {
    const rampBonus = Math.min(
      b.pierceDamageRampMax,
      b.piercesCompleted * b.pierceDamageRamp
    );
    hitDamage = Math.round(hitDamage * (1 + rampBonus));
  }
  if (
    !b.isShrapnel &&
    b.eliteBossBonusMult > 0 &&
    (isActBossKind(e.kind) || e.isMiniboss || e.isElite)
  ) {
    hitDamage = Math.round(hitDamage * (1 + b.eliteBossBonusMult));
  }

  // 2. Thermal / Incendiary bonus against already-Burning or Scorched targets
  let flaredUp = false;
  if (!b.isShrapnel && b.burningBonusMult > 0 && (e.igniteTimer > 0 || e.scorchedTimer > 0)) {
    flaredUp = true;
    hitDamage = Math.round(hitDamage * (1 + b.burningBonusMult));
  }

  // 2b. Universal Sunder vulnerability, Mythic Anvil-Breaker Fracture, Resonant Relay & Concussive Rivet punish
  if (e.sunderTimer > 0 && e.sunderBonus > 0) {
    hitDamage = Math.round(hitDamage * (1 + e.sunderBonus));
  }
  if ((e.fractureTimer ?? 0) > 0 && (e.fractureBonus ?? 0) > 0) {
    hitDamage = Math.round(hitDamage * (1 + (e.fractureBonus ?? 0)));
  }
  if (
    !b.isShrapnel &&
    b.resonantStatusBonusMult > 0 &&
    (e.igniteTimer > 0 ||
      e.scorchedTimer > 0 ||
      e.sunderTimer > 0 ||
      e.armorBrokenTimer > 0 ||
      (e.fractureTimer ?? 0) > 0 ||
      (e.rimeStacks ?? 0) > 0 ||
      (e.corrodedStacks ?? 0) > 0)
  ) {
    hitDamage = Math.round(hitDamage * (1 + b.resonantStatusBonusMult));
  }
  // Blight-Wasp Swarm: +14% bonus damage per Corroded stack on the victim!
  if (!b.isShrapnel && b.waspCorrodedBonusPerStack > 0 && (e.corrodedStacks ?? 0) > 0) {
    const stacks = Math.min(5, e.corrodedStacks ?? 0);
    hitDamage = Math.round(hitDamage * (1 + stacks * b.waspCorrodedBonusPerStack));
  }
  if (!b.isShrapnel && b.concussiveVulnBonus > 0) {
    hitDamage = applyConcussiveVulnBonus(e, hitDamage, b.concussiveVulnBonus);
  }

  // 2c. Piercing / Armor-Shred bonus damage specifically against intact Enemy Armor Shells
  const hitHadArmor = e.armor > 0;
  const armorBonusMult =
    !b.isShrapnel && (b.pierce > 0 || b.armorShredMult > 0)
      ? 1 + Math.min(3, b.pierce) * 0.2 + b.armorShredMult
      : 1;

  dealEnemyDamage(
    world,
    e,
    hitDamage,
    b.sourceArchetype,
    b.depth,
    b.isShrapnel ? 'secondary' : 'direct',
    true,
    armorBonusMult
  );
  if (!b.isShrapnel && hitDamage > 0) {
    // Cable-Cutter Bolas Twin-Target Tether: echo shared direct damage across any taut steel wire!
    for (let ti = 0; ti < MAX_BOLA_TETHERS; ti += 1) {
      const tether = world.bolaTethers[ti];
      if (!tether.active) continue;
      let partnerId = -1;
      if (tether.enemyAId === e.id) partnerId = tether.enemyBId;
      else if (tether.enemyBId === e.id) partnerId = tether.enemyAId;
      if (partnerId === -1) continue;
      const partner = world.enemies.find((u) => u.id === partnerId && u.hp > 0);
      if (!partner) continue;
      const shared = Math.max(1, Math.round(hitDamage * tether.sharePct));
      dealEnemyDamage(world, partner, shared, 'bolas', tether.depth, 'secondary', false, 1);
      partner.hitFlash = Math.max(partner.hitFlash, 0.06);
      if (partner.hp <= 0) {
        onEnemyDeath(partner);
      }
    }
  }
  e.hitFlash = isCrit ? 0.11 : 0.08;
  soundEngine.playHit();

  // Rakan-hiss the Cursed (Act 4-1 Miniboss): emits 3 short-CD retaliatory spark-bolts when struck!
  if (
    e.kind === 'hell_imp' &&
    e.isMiniboss &&
    e.hp > 0 &&
    (e.retaliationCooldown ?? 0) <= 0
  ) {
    e.retaliationCooldown = 1.15;
    const sparkAtk = getScaledEnemyAttack('warlock_bolt', e.level, true);
    const toPlayer = Math.atan2(world.player.y - e.y, world.player.x - e.x);
    for (let s = -1; s <= 1; s += 1) {
      spawnEnemyBullet(
        world,
        e.x,
        e.y,
        toPlayer + s * 0.42,
        195,
        ENEMY_BULLET_RADII.crimson_bolt,
        'crimson_bolt',
        { ...sparkAtk, damage: Math.round(sparkAtk.damage * 0.72) },
        3.2,
        undefined,
        undefined,
        false,
        e.kind
      );
    }
    spawnExplosionParticles(world, e.x, e.y, '#FCA5A5', 6);
  }

  if (hitHadArmor && armorBonusMult > 1.05) {
    spawnExplosionParticles(world, b.x, b.y, '#BAE6FD', 7);
  } else if (isCrit) {
    spawnExplosionParticles(world, b.x, b.y, '#FEF08A', 9);
  } else if (
    b.projectileType === 'hoarfrost' ||
    b.projectileType === 'cryo_spire' ||
    b.projectileType === 'glacial_pincer'
  ) {
    spawnCryoShatterParticles(world, b.x, b.y, b.isShrapnel ? 3 : 5);
  } else if (b.projectileType === 'caustic_bellows') {
    spawnCorrosiveSplashParticles(world, e.x, e.y, 6);
    spawnBlastRing(world, e.x, e.y, Math.max(22, e.radius + 9), '#A3E635', true, 'acid', 0.18);
  } else if (b.projectileType === 'vitriol' || b.projectileType === 'blight_wasp') {
    spawnCorrosiveSplashParticles(world, b.x, b.y, 5);
  } else if (flaredUp) {
    spawnExplosionParticles(world, b.x, b.y, '#FB923C', 8);
  } else {
    spawnExplosionParticles(
      world,
      b.x,
      b.y,
      b.overchargeLevel > 0 ? '#34D399' : b.projectileType === 'soul_lance' ? '#FDA4AF' : '#FCD34D',
      b.overchargeLevel > 0 ? 7 : 4
    );
  }

  // 3. Incendiary Flare / Magma Mortar / Soul-Shard Lance status debuffs
  // Thermal Overpressure amplifies Ignite DoT intensity too!
  if (!b.isShrapnel && b.igniteDpsMult > 0 && b.igniteDuration > 0 && e.hp > 0) {
    const dotThermalMult = b.burningBonusMult > 0 ? 1 + b.burningBonusMult * 0.65 : 1;
    const igniteDps = hitDamage * b.igniteDpsMult * dotThermalMult;
    e.igniteDps = Math.max(e.igniteDps, igniteDps);
    e.igniteTimer = Math.max(e.igniteTimer, b.igniteDuration);
    world.metrics.statusAppsTotal += 1;
  }
  if (!b.isShrapnel && b.scorchedDuration > 0 && b.scorchedBonusMult > 0 && e.hp > 0) {
    e.scorchedTimer = Math.max(e.scorchedTimer, b.scorchedDuration);
    e.scorchedBonus = Math.max(e.scorchedBonus, b.scorchedBonusMult);
    world.metrics.statusAppsTotal += 1;
  }
  if (!b.isShrapnel && b.sunderDuration > 0 && b.sunderBonusMult > 0 && e.hp > 0) {
    e.sunderTimer = Math.max(e.sunderTimer, b.sunderDuration);
    e.sunderBonus = Math.max(e.sunderBonus, b.sunderBonusMult);
    world.metrics.statusAppsTotal += 1;
  }
  if (!b.isShrapnel && b.fractureDuration > 0 && b.fractureBonusMult > 0 && e.hp > 0) {
    e.fractureTimer = Math.max(e.fractureTimer ?? 0, b.fractureDuration);
    e.fractureBonus = Math.max(e.fractureBonus ?? 0, b.fractureBonusMult);
    world.metrics.statusAppsTotal += 1;
  }

  const handleBulletKill = (victim: EnemyUnit): void => {
    triggerBulletOnKill(world, b, victim, onEnemyDeath);
    onEnemyDeath(victim);
  };

  // 3b. Lightning Charge application & Crit Discharge (secondary spread, ORD-R12)
  if (!b.isShrapnel && b.chargeOnHit > 0 && e.hp > 0) {
    applyChargeStatus(world, e, b.chargeOnHit);
  }
  if (!b.isShrapnel && isCrit && e.hp > 0) {
    triggerChargeDischarge(
      world,
      e,
      hitDamage,
      b.sourceArchetype,
      b.depth,
      b.overchargeLevel > 0,
      handleBulletKill
    );
  }

  // 4. Arc Spark: True Chain Lightning Jumps (or +15% Static Overload vs lone target)
  if (!b.isShrapnel && b.chainJumps > 0 && b.chainRange > 0) {
    const jumped = performArcChainLightning(world, b, e, hitDamage, handleBulletKill);
    if (jumped === 0) {
      const isOvercharged = b.overchargeLevel > 0;
      if (b.loneBonusMult > 0 && e.hp > 0) {
        const overload = Math.max(1, Math.round(hitDamage * b.loneBonusMult));
        dealEnemyDamage(world, e, overload, b.sourceArchetype, b.depth, 'secondary', false);
      }
      // Visible lone-target lightning crackle (2 crisp arcs + ring + sparks) so point-blank
      // On-Hit -> Arc Spark procs read unmistakably even without a second enemy in chainRange.
      const baseAngle = Math.random() * Math.PI * 2;
      const span = Math.max(38, e.radius + 26);
      for (let k = 0; k < 2; k += 1) {
        const a1 = baseAngle + k * (Math.PI * 0.52);
        const a2 = a1 + Math.PI * (0.78 + Math.random() * 0.44);
        spawnArcBolt(
          world,
          e.x + Math.cos(a1) * (span * 0.55),
          e.y + Math.sin(a1) * (span * 0.55),
          e.x + Math.cos(a2) * span,
          e.y + Math.sin(a2) * span,
          isOvercharged
        );
      }
      spawnBlastRing(
        world,
        e.x,
        e.y,
        Math.max(26, e.radius + 16),
        isOvercharged ? '#6EE7B7' : '#38BDF8',
        true
      );
      spawnExplosionParticles(world, e.x, e.y, '#7DD3FC', 8);
    }
  }

  // 4b. Conductive Coil modifier: non-triggering static jumps from direct hits
  if (!b.isShrapnel && b.staticChainJumps > 0 && b.staticChainRange > 0) {
    triggerStaticCoilArcs(
      world,
      e,
      hitDamage,
      b.staticChainJumps,
      b.staticChainRange,
      b.staticChainDamageMult,
      b.sourceArchetype,
      b.depth,
      b.overchargeLevel > 0,
      handleBulletKill
    );
  }

  // 4c. Cryo Chill, Freeze (DR), Frostbound & Frozen-only Shatter
  if (!b.isShrapnel) {
    const rimeAdd =
      b.rimeStacksOnHit > 0
        ? b.projectileType === 'hoarfrost' && isCrit
          ? b.rimeStacksOnHit + 1
          : b.rimeStacksOnHit
        : 0;
    const wasFrozen = (e.frozenTimer ?? 0) > 0;
    const wasFrostbound = (e.frostboundTimer ?? 0) > 0;
    const didShatter = applyRimeAndShatter(
      world,
      e,
      hitDamage,
      isCrit,
      rimeAdd,
      b.shatterBonusMult,
      b.shatterSplintersAdd,
      false,
      1,
      b.sourceArchetype,
      b.depth,
      b.triggers,
      b.angle,
      handleBulletKill,
      b.rootShotId
    );
    const didFreezeOrFrostbind =
      (!wasFrozen && (e.frozenTimer ?? 0) > 0) ||
      (!wasFrostbound && (e.frostboundTimer ?? 0) > 0);
    // Hoarfrost Needle signature: fracturing rear-cone ice splinters trigger on Freeze or Shatter
    if (
      b.rimeFractureCount > 0 &&
      b.rimeFractureDmgMult > 0 &&
      (didShatter || didFreezeOrFrostbind)
    ) {
      spawnCryoSplinters(
        world,
        e.x,
        e.y,
        b.angle,
        b.rimeFractureCount,
        Math.max(3, Math.round(hitDamage * b.rimeFractureDmgMult)),
        b.depth,
        b.sourceArchetype,
        e.id,
        0.38
      );
    }
  }

  // 4d. Corrosive status & Vitriol Ampoule caustic splash (clamp DoT seed to prevent Overcharge-folded mega-DoT cascades)
  if (!b.isShrapnel && b.corrosiveStacksOnHit > 0) {
    const statusSeedDmg = Math.min(hitDamage, Math.max(4, Math.round(b.baseDamage * 2.2)));
    // Native Blight-Wasp Alpha hornets self-prime up to 2 Corroded stacks (3 with Alkahest Catalyst for 3-stack Acid Boil); dedicated primers or Vitriol Coating push to 5!
    const maxCorrStacks =
      b.projectileType === 'blight_wasp' && b.corrosiveStacksOnHit <= 1
        ? b.corrosiveBoilMult > 0
          ? 3
          : 2
        : 5;
    applyCorrosiveStatus(
      world,
      e,
      statusSeedDmg,
      b.corrosiveStacksOnHit,
      b.corrosiveDpsMult,
      b.corrosiveTickSpeedMult,
      b.corrosiveBoilMult,
      b.sourceArchetype,
      b.depth,
      handleBulletKill,
      maxCorrStacks
    );
    if (b.corrosiveSplashRadius > 0) {
      const sRad = b.corrosiveSplashRadius;
      const splashDmg = Math.max(2, Math.round(hitDamage * 0.35));
      const corrSplashTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
      for (let i = corrSplashTargets.length - 1; i >= 0; i -= 1) {
        const other = corrSplashTargets[i];
        if (!other || other.id === e.id || other.hp <= 0) continue;
        const dx = other.x - e.x;
        const dy = other.y - e.y;
        const effR = sRad + other.radius * 0.4;
        if (dx * dx + dy * dy <= effR * effR) {
          dealEnemyDamage(world, other, splashDmg, b.sourceArchetype, b.depth, 'secondary', false, 1.45);
          other.hitFlash = 0.06;
          applyCorrosiveStatus(
            world,
            other,
            hitDamage,
            1,
            b.corrosiveDpsMult,
            b.corrosiveTickSpeedMult,
            b.corrosiveBoilMult,
            b.sourceArchetype,
            b.depth,
            handleBulletKill
          );
          if (other.hp <= 0) {
            handleBulletKill(other);
          }
        }
      }
      spawnBlastRing(world, e.x, e.y, sRad, '#84CC16', true, 'acid');
      spawnCorrosiveSplashParticles(world, e.x, e.y, 9);
      soundEngine.playAcidSizzle();
    }
  }

  // Aim vector toward struck target for reliable boss/single-target trigger delivery
  const dxAim = e.x - b.x;
  const dyAim = e.y - b.y;
  const hitAim = dxAim * dxAim + dyAim * dyAim > 4 ? Math.atan2(dyAim, dxAim) : b.angle;

  // 5. Payload Detonations (Flak, Napalm, Clockwork Sky-Mine, Magneto-Snare, or fallback splash)
  // Piercing canisters/mortars/vortexes only deploy their AoE payload on final impact (or fuse end),
  // preventing pierce modifiers from spawning overlapping AoE carpets on every pierced enemy.
  // Glacial Pincers reserve their explosionRadius strictly for their focal Clap convergence!
  let detonatedPayload = false;
  const shouldDetonatePayload =
    !b.isShrapnel &&
    b.pincerSide === 0 &&
    b.spireRadius <= 0 &&
    (b.pierce <= 0 || b.mineTriggerRadius > 0);
  if (shouldDetonatePayload && b.proximityRadius > 0) {
    detonateFlakAirburst(world, b, e.id, true, handleBulletKill);
    detonatedPayload = true;
  } else if (shouldDetonatePayload && b.zoneRadius > 0) {
    detonateNapalmCanister(world, b, e.id, true, handleBulletKill);
    detonatedPayload = true;
  } else if (shouldDetonatePayload && b.mineTriggerRadius > 0) {
    detonateSkyMine(world, b, e.id, handleBulletKill);
    detonatedPayload = true;
  } else if (shouldDetonatePayload && b.vortexRadius > 0) {
    deployMagnetoVortex(world, b, e.id, handleBulletKill);
    detonatedPayload = true;
  } else if (shouldDetonatePayload && b.slagSplitCount > 0) {
    detonateMagmaMortar(world, b, e.id, true, handleBulletKill);
    detonatedPayload = true;
  } else if (shouldDetonatePayload && b.explosionRadius > 0) {
    const splashR2 = b.explosionRadius * b.explosionRadius;
    const splashDmg = Math.round(hitDamage * 0.55);
    const expSplashTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
    for (let i = expSplashTargets.length - 1; i >= 0; i -= 1) {
      const other = expSplashTargets[i];
      if (!other || other.id === e.id || other.hp <= 0) continue;
      const dx = other.x - b.x;
      const dy = other.y - b.y;
      if (dx * dx + dy * dy <= splashR2) {
        dealEnemyDamage(world, other, splashDmg, b.sourceArchetype, b.depth, 'secondary', true);
        other.hitFlash = 0.07;
        if (other.hp <= 0) {
          handleBulletKill(other);
        }
      }
    }
    spawnExplosionParticles(world, b.x, b.y, '#FB923C', 10);
  }

  // 6. Splitting Fork: spawn angled daughter rounds strictly once on first impact (depth-1 guard)
  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  if (!b.isShrapnel && b.forkCount > 0 && b.forkDepth < 1) {
    spawnForkChildren(world, b, e);
    b.forkCount = 0;
  }

  // 6b. Soul-Shard Lance Bone-Wisps on Crit or Direct Kill
  if (!b.isShrapnel && b.wispCount > 0 && (isCrit || e.hp <= 0)) {
    spawnSoulWisps(world, b, e.x, e.y, e.hp <= 0 ? e.id : -1);
  }

  // 7. Fire On-Hit & On-Crit triggers (never micro-shrapnel; Caustic Bellows caps at 2 trigger procs per plume; throttled on Depth 21+ swarm packs)
  const bellowsTriggerAllowed = b.bellowsMaxRadius <= 0 || b.bounceTriggersUsed < 2;
  if (
    !b.isShrapnel &&
    b.triggers.length > 0 &&
    bellowsTriggerAllowed &&
    shouldFireTriggerOnEnemy(world, e)
  ) {
    let firedAnyHitTrig = false;
    for (const trig of b.triggers) {
      if (trig.event === 'onHit') {
        fireTriggerPayload(world, trig, b.x, b.y, hitAim, -1, onEnemyDeath, b.rootShotId);
        firedAnyHitTrig = true;
      } else if (trig.event === 'onCrit' && isCrit) {
        fireTriggerPayload(world, trig, b.x, b.y, hitAim, -1, onEnemyDeath, b.rootShotId);
        firedAnyHitTrig = true;
      }
    }
    if (firedAnyHitTrig && b.bellowsMaxRadius > 0) {
      b.bounceTriggersUsed += 1;
    }
  }

  // Fire On-Expire once if this impact detonated a canister/mine/vortex (or consumed last pierce — except orbiting Clockwork Escort, Cryo-Spire, or sweeping Glacial Pincers!)
  const isOrbitingEscort = b.projectileType === 'orbital' && !b.orbitDetached;
  const isSpireOrPincer = b.spireRadius > 0 || b.pincerSide !== 0;
  if ((detonatedPayload || b.pierce <= 0) && !isOrbitingEscort && !isSpireOrPincer) {
    fireExpireTriggers(world, b, hitAim, -1, onEnemyDeath);
  }

  // 8. Check Direct Kill + On-Kill triggers!
  if (e.hp <= 0) {
    handleBulletKill(e);
  }
}

export function updateSirenDrops(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  for (let i = 0; i < MAX_SIREN_DROPS; i += 1) {
    const sd = world.sirenDrops[i];
    if (!sd.active) continue;
    sd.age += dt;
    if (sd.age < sd.delay) continue;

    sd.active = false;
    let triggerEmitted = false;
    let killsTriggered = 0;

    const sirenTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
    for (let ei = sirenTargets.length - 1; ei >= 0; ei -= 1) {
      const e = sirenTargets[ei];
      if (!e || e.hp <= 0) continue;
      const dx = e.x - sd.targetX;
      const dy = e.y - sd.targetY;
      const effR = sd.radius + e.radius * 0.45;
      if (dx * dx + dy * dy > effR * effR) continue;

      let hitDmg = sd.damage;
      let isCrit = false;
      if (sd.critChance > 0 && Math.random() < sd.critChance) {
        isCrit = true;
        hitDmg = Math.round(hitDmg * sd.critMult);
        soundEngine.playCritPing();
      }
      if (sd.burningBonusMult > 0 && (e.igniteTimer > 0 || e.scorchedTimer > 0)) {
        hitDmg = Math.round(hitDmg * (1 + sd.burningBonusMult));
      }
      if (e.sunderTimer > 0 && e.sunderBonus > 0) {
        hitDmg = Math.round(hitDmg * (1 + e.sunderBonus));
      }
      hitDmg = applyConcussiveVulnBonus(e, hitDmg, sd.concussiveVulnBonus);
      const armorBonusMult = sd.armorShredMult > 0 ? 1 + sd.armorShredMult : 1;

      dealEnemyDamage(world, e, hitDmg, 'siren', sd.depth, 'direct', true, armorBonusMult);
      e.hitFlash = isCrit ? 0.12 : 0.09;

      if (sd.igniteDpsMult > 0 && sd.igniteDuration > 0 && e.hp > 0) {
        const dotThermalMult = sd.burningBonusMult > 0 ? 1 + sd.burningBonusMult * 0.65 : 1;
        e.igniteDps = Math.max(e.igniteDps, hitDmg * sd.igniteDpsMult * dotThermalMult);
        e.igniteTimer = Math.max(e.igniteTimer, sd.igniteDuration);
      }

      if (sd.chargeOnHit > 0 && e.hp > 0) {
        applyChargeStatus(world, e, sd.chargeOnHit);
      }
      if (isCrit && e.hp > 0) {
        triggerChargeDischarge(world, e, hitDmg, 'siren', sd.depth, sd.overcharged, onEnemyDeath);
      }

      // Cryo Chill & Corrosive support application on Dive-Siren Shell
      applyRimeAndShatter(
        world,
        e,
        hitDmg,
        isCrit,
        sd.rimeStacksOnHit,
        sd.shatterBonusMult,
        sd.shatterSplintersAdd,
        false,
        1,
        'siren',
        sd.depth,
        sd.triggers,
        sd.angle,
        onEnemyDeath,
        sd.rootShotId
      );
      if (sd.corrosiveStacksOnHit > 0 && e.hp > 0) {
        applyCorrosiveStatus(
          world,
          e,
          hitDmg,
          sd.corrosiveStacksOnHit,
          sd.corrosiveDpsMult,
          sd.corrosiveTickSpeedMult,
          sd.corrosiveBoilMult,
          'siren',
          sd.depth,
          onEnemyDeath
        );
      }

      if (sd.staticChainJumps > 0) {
        triggerStaticCoilArcs(
          world,
          e,
          hitDmg,
          sd.staticChainJumps,
          sd.staticChainRange,
          sd.staticChainDamageMult,
          'siren',
          sd.depth,
          sd.overcharged,
          onEnemyDeath
        );
      }

      if (!triggerEmitted && sd.triggers.length > 0 && shouldFireTriggerOnEnemy(world, e)) {
        triggerEmitted = true;
        const aimA = Math.atan2(e.y - sd.targetY, e.x - sd.targetX) || sd.angle;
        for (const trig of sd.triggers) {
          if (trig.event === 'onHit') {
            fireTriggerPayload(world, trig, sd.targetX, sd.targetY, aimA, -1, onEnemyDeath, sd.rootShotId);
          } else if (trig.event === 'onCrit' && isCrit) {
            fireTriggerPayload(world, trig, sd.targetX, sd.targetY, aimA, -1, onEnemyDeath, sd.rootShotId);
          }
        }
      }

      if (e.hp <= 0) {
        if (killsTriggered < 2 && sd.triggers.length > 0 && shouldFireTriggerOnEnemy(world, e)) {
          killsTriggered += 1;
          for (const trig of sd.triggers) {
            if (trig.event === 'onKill') {
              const nextT = findNearestEnemy(world, e.x, e.y, e.id);
              const killAim = nextT ? Math.atan2(nextT.y - e.y, nextT.x - e.x) : sd.angle;
              fireTriggerPayload(world, trig, e.x, e.y, killAim, e.id, onEnemyDeath, sd.rootShotId);
            }
          }
        }
        onEnemyDeath(e);
      }
    }

    if (sd.triggers.length > 0) {
      for (const trig of sd.triggers) {
        if (trig.event === 'onExpire') {
          fireTriggerPayload(world, trig, sd.targetX, sd.targetY, sd.angle, -1, onEnemyDeath, sd.rootShotId);
        }
      }
    }
    sd.triggers = [];

    spawnBlastRing(world, sd.targetX, sd.targetY, sd.radius, '#FB923C', true, 'siren');
    spawnExplosionParticles(world, sd.targetX, sd.targetY, '#F5B041', 14);
    soundEngine.playAirburstPop();
  }
}

export type BulletFuseKind =
  | 'flak'
  | 'napalm'
  | 'skyMine'
  | 'vortex'
  | 'magmaMortar'
  | 'cryoSpire';

/**
 * Classifies a projectile's fuse-end detonation behavior so fuse dispatch uses an
 * explicit registry instead of ad-hoc field checks.
 */
export function resolveBulletFuseKind(b: PlayerBullet): BulletFuseKind | null {
  if (b.isShrapnel) return null;
  if (b.proximityRadius > 0) return 'flak';
  if (b.zoneRadius > 0) return 'napalm';
  if (b.mineTriggerRadius > 0) return 'skyMine';
  if (b.vortexRadius > 0) return 'vortex';
  if (b.slagSplitCount > 0) return 'magmaMortar';
  if (b.spireRadius > 0) return 'cryoSpire';
  return null;
}

type BulletFuseHandler = (
  world: EngineWorldState,
  b: PlayerBullet,
  onKill: (victim: EnemyUnit) => void
) => void;

function detonateCryoSpireExpiry(
  world: EngineWorldState,
  b: PlayerBullet,
  onKill: (victim: EnemyUnit) => void
): void {
  const rad = Math.max(64, Math.round(b.spireRadius * 0.72));
  const burstDmg = Math.max(4, Math.round(b.damage * 0.6));
  let centerEnemyId = -1;
  let centerDistSq = Infinity;
  const spireExpiryTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
  for (let i = spireExpiryTargets.length - 1; i >= 0; i -= 1) {
    const other = spireExpiryTargets[i];
    if (!other || other.hp <= 0) continue;
    const dx = other.x - b.x;
    const dy = other.y - b.y;
    const distSq = dx * dx + dy * dy;
    // Prevent all 6 expiry nova shards from shotgunning point-blank into a large boss hitbox
    if (other.radius >= 28) {
      const overlapR = other.radius + 18;
      if (distSq <= overlapR * overlapR && distSq < centerDistSq) {
        centerDistSq = distSq;
        centerEnemyId = other.id;
      }
    }
    const effR = rad + other.radius * 0.45;
    if (distSq <= effR * effR) {
      dealEnemyDamage(world, other, burstDmg, b.sourceArchetype, b.depth, 'secondary', false);
      other.hitFlash = 0.08;
      applyRimeAndShatter(
        world,
        other,
        burstDmg,
        false,
        Math.max(1, b.rimeStacksOnHit),
        b.shatterBonusMult,
        b.shatterSplintersAdd,
        false,
        1,
        b.sourceArchetype,
        b.depth,
        b.triggers,
        b.angle,
        onKill
      );
      if (other.hp <= 0) onKill(other);
    }
  }
  const shardCount = Math.max(0, Math.min(8, b.spireNovaShards));
  if (shardCount > 0) {
    const shardDmg = Math.max(4, Math.round(b.damage * 0.5));
    spawnCryoSplinters(
      world,
      b.x,
      b.y,
      b.angle + Math.PI / 6,
      shardCount,
      shardDmg,
      b.depth,
      b.sourceArchetype,
      centerEnemyId
    );
  }
  spawnBlastRing(world, b.x, b.y, rad, '#67E8F9', true, 'hex');
  spawnCryoShatterParticles(world, b.x, b.y, 16);
  soundEngine.playCryoShatter();
}

const BULLET_FUSE_HANDLERS: Record<BulletFuseKind, BulletFuseHandler> = {
  flak: (world, b, onKill) => detonateFlakAirburst(world, b, -1, false, onKill),
  napalm: (world, b, onKill) => detonateNapalmCanister(world, b, -1, false, onKill),
  skyMine: (world, b, onKill) => detonateSkyMine(world, b, -1, onKill),
  vortex: (world, b, onKill) => deployMagnetoVortex(world, b, -1, onKill),
  magmaMortar: (world, b, onKill) => detonateMagmaMortar(world, b, -1, false, onKill),
  cryoSpire: (world, b, onKill) => detonateCryoSpireExpiry(world, b, onKill),
};

function tickBulletPulseTriggers(
  world: EngineWorldState,
  b: PlayerBullet,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void,
  ringRadius: number,
  emitParticles: boolean
): void {
  if (b.isShrapnel || b.timerFired || b.triggers.length === 0) return;
  let hasTimerTrigger = false;
  let minInterval = 0.55;
  let maxPulses = 3;
  for (const trig of b.triggers) {
    if (trig.event === 'onTimer') {
      hasTimerTrigger = true;
      minInterval = Math.min(minInterval, trig.pulseIntervalSec ?? trig.delay ?? 0.55);
      maxPulses = Math.max(maxPulses, trig.maxPulses ?? 3);
    }
  }
  if (!hasTimerTrigger) return;
  b.pulseTimer += dt;
  if (b.pulseTimer >= minInterval && b.pulsesFired < maxPulses) {
    b.pulseTimer -= minInterval;
    b.pulsesFired += 1;
    if (b.pulsesFired >= maxPulses) {
      b.timerFired = true;
    }
    const target = findNearestEnemy(world, b.x, b.y, -1);
    const aimA = target ? Math.atan2(target.y - b.y, target.x - b.x) : b.angle;
    for (const trig of b.triggers) {
      if (trig.event === 'onTimer') {
        fireTriggerPayload(world, trig, b.x, b.y, aimA, -1, onEnemyDeath, b.rootShotId);
      }
    }
    spawnBlastRing(world, b.x, b.y, ringRadius, '#F5B041', true);
    if (emitParticles) {
      spawnExplosionParticles(world, b.x, b.y, '#F5B041', 6);
    }
  }
}

function triggerCryoSpirePulse(
  world: EngineWorldState,
  b: PlayerBullet,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const rad = Math.max(72, b.spireRadius || 112);
  const pulseBaseDmg = Math.max(3, Math.round(b.damage * 0.62));
  let hitTriggerFired = false;

  const handleSpireKill = (victim: EnemyUnit): void => {
    triggerBulletOnKill(world, b, victim, onEnemyDeath);
    onEnemyDeath(victim);
  };

  const spirePulseTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
  for (let ei = spirePulseTargets.length - 1; ei >= 0; ei -= 1) {
    const e = spirePulseTargets[ei];
    if (!e || e.hp <= 0) continue;
    const dx = e.x - b.x;
    const dy = e.y - b.y;
    const effR = rad + e.radius * 0.45;
    if (dx * dx + dy * dy > effR * effR) continue;

    let dmg = pulseBaseDmg;
    let isCrit = false;
    if (b.critChance > 0 && Math.random() < b.critChance) {
      isCrit = true;
      dmg = Math.round(dmg * b.critMult);
      soundEngine.playCritPing();
    }
    if (b.burningBonusMult > 0 && (e.igniteTimer > 0 || e.scorchedTimer > 0)) {
      dmg = Math.round(dmg * (1 + b.burningBonusMult));
    }
    if (e.sunderTimer > 0 && e.sunderBonus > 0) {
      dmg = Math.round(dmg * (1 + e.sunderBonus));
    }
    dmg = applyConcussiveVulnBonus(e, dmg, b.concussiveVulnBonus);
    const armorBonusMult = b.armorShredMult > 0 ? 1 + b.armorShredMult : 1;

    dealEnemyDamage(world, e, dmg, b.sourceArchetype, b.depth, 'secondary', true, armorBonusMult);
    e.hitFlash = Math.max(e.hitFlash, isCrit ? 0.1 : 0.06);

    applyRimeAndShatter(
      world,
      e,
      dmg,
      isCrit,
      Math.max(1, b.rimeStacksOnHit),
      b.shatterBonusMult,
      b.shatterSplintersAdd,
      false,
      1,
      b.sourceArchetype,
      b.depth,
      b.triggers,
      Math.atan2(e.y - b.y, e.x - b.x),
      handleSpireKill,
      b.rootShotId
    );

    if (b.chargeOnHit > 0 && e.hp > 0) {
      applyChargeStatus(world, e, b.chargeOnHit);
    }
    if (isCrit && e.hp > 0) {
      triggerChargeDischarge(
        world,
        e,
        dmg,
        b.sourceArchetype,
        b.depth,
        b.overchargeLevel > 0,
        handleSpireKill
      );
    }

    if (b.corrosiveStacksOnHit > 0 && e.hp > 0) {
      applyCorrosiveStatus(
        world,
        e,
        dmg,
        b.corrosiveStacksOnHit,
        b.corrosiveDpsMult,
        b.corrosiveTickSpeedMult,
        b.corrosiveBoilMult,
        b.sourceArchetype,
        b.depth,
        handleSpireKill
      );
    }

    if (b.staticChainJumps > 0 && e.hp > 0) {
      triggerStaticCoilArcs(
        world,
        e,
        dmg,
        b.staticChainJumps,
        b.staticChainRange,
        b.staticChainDamageMult,
        b.sourceArchetype,
        b.depth,
        b.overchargeLevel > 0,
        handleSpireKill
      );
    }

    if (!hitTriggerFired && b.triggers.length > 0 && shouldFireTriggerOnEnemy(world, e)) {
      hitTriggerFired = true;
      const aimA = Math.atan2(e.y - b.y, e.x - b.x);
      for (const trig of b.triggers) {
        if (trig.event === 'onHit') {
          fireTriggerPayload(world, trig, b.x, b.y, aimA, -1, onEnemyDeath, b.rootShotId);
        } else if (trig.event === 'onCrit' && isCrit) {
          fireTriggerPayload(world, trig, b.x, b.y, aimA, -1, onEnemyDeath, b.rootShotId);
        }
      }
    }

    if (e.hp <= 0) {
      handleSpireKill(e);
    }
  }

  spawnBlastRing(world, b.x, b.y, rad, '#38BDF8', true, 'hex');
  spawnCryoShatterParticles(world, b.x, b.y, 7);
}

function detonateGlacialPincerClap(
  world: EngineWorldState,
  b: PlayerBullet,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const rad = Math.max(48, b.explosionRadius || 56);
  // Restore full logical cast damage (each sweeping blade carries 0.42x) and apply Clap bonus (1.05x)
  const fullCastDmg = Math.round(b.baseDamage / 0.42);
  const clapBaseDmg = Math.max(6, Math.round(fullCastDmg * Math.max(0.85, b.pincerClapBonusMult || 1.05)));
  let triggerFired = false;

  const handleClapKill = (victim: EnemyUnit): void => {
    triggerBulletOnKill(world, b, victim, onEnemyDeath);
    onEnemyDeath(victim);
  };

  const pincerTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
  for (let ei = pincerTargets.length - 1; ei >= 0; ei -= 1) {
    const e = pincerTargets[ei];
    if (!e || e.hp <= 0) continue;
    const dx = e.x - b.x;
    const dy = e.y - b.y;
    const effR = rad + e.radius * 0.5;
    if (dx * dx + dy * dy > effR * effR) continue;

    let dmg = clapBaseDmg;
    let isCrit = false;
    if (b.critChance > 0 && Math.random() < b.critChance) {
      isCrit = true;
      dmg = Math.round(dmg * b.critMult);
      soundEngine.playCritPing();
    }
    if (b.burningBonusMult > 0 && (e.igniteTimer > 0 || e.scorchedTimer > 0)) {
      dmg = Math.round(dmg * (1 + b.burningBonusMult));
    }
    if (e.sunderTimer > 0 && e.sunderBonus > 0) {
      dmg = Math.round(dmg * (1 + e.sunderBonus));
    }
    dmg = applyConcussiveVulnBonus(e, dmg, b.concussiveVulnBonus);
    const armorBonusMult = b.armorShredMult > 0 ? 1 + b.armorShredMult : 1;

    dealEnemyDamage(world, e, dmg, b.sourceArchetype, b.depth, 'direct', true, armorBonusMult);
    e.hitFlash = 0.13;

    // Focal Glacial Clap Freezes a target with >=3 Chill stacks, or Shatters an already-Frozen target!
    applyRimeAndShatter(
      world,
      e,
      dmg,
      isCrit,
      Math.max(1, b.rimeStacksOnHit),
      b.shatterBonusMult,
      b.shatterSplintersAdd,
      true,
      b.pincerShatterPotency || 1.4,
      b.sourceArchetype,
      b.depth,
      b.triggers,
      b.pincerPairAngle,
      handleClapKill,
      b.rootShotId
    );
    if (b.chargeOnHit > 0 && e.hp > 0) {
      applyChargeStatus(world, e, b.chargeOnHit);
    }
    if (isCrit && e.hp > 0) {
      triggerChargeDischarge(
        world,
        e,
        dmg,
        b.sourceArchetype,
        b.depth,
        b.overchargeLevel > 0,
        handleClapKill
      );
    }

    if (b.corrosiveStacksOnHit > 0 && e.hp > 0) {
      applyCorrosiveStatus(
        world,
        e,
        dmg,
        b.corrosiveStacksOnHit,
        b.corrosiveDpsMult,
        b.corrosiveTickSpeedMult,
        b.corrosiveBoilMult,
        b.sourceArchetype,
        b.depth,
        handleClapKill
      );
    }

    if (!triggerFired && b.triggers.length > 0 && shouldFireTriggerOnEnemy(world, e)) {
      triggerFired = true;
      const aimA = b.pincerPairAngle;
      for (const trig of b.triggers) {
        if (trig.event === 'onHit') {
          fireTriggerPayload(world, trig, b.x, b.y, aimA, -1, onEnemyDeath, b.rootShotId);
        } else if (trig.event === 'onCrit' && isCrit) {
          fireTriggerPayload(world, trig, b.x, b.y, aimA, -1, onEnemyDeath, b.rootShotId);
        }
      }
    }

    if (e.hp <= 0) {
      handleClapKill(e);
    }
  }

  fireExpireTriggers(world, b, b.pincerPairAngle, -1, onEnemyDeath);
  spawnBlastRing(world, b.x, b.y, rad, '#A5F3FC', true, 'clap');
  spawnCryoShatterParticles(world, b.x, b.y, 16);
  soundEngine.playCryoShatter();
}

export function updatePlayerBullets(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  // Advance global Propwash Chaff 1-second bullet-clear window
  world.chaffClearWindowTimer += dt;
  if (world.chaffClearWindowTimer >= 1.0) {
    world.chaffClearWindowTimer -= 1.0;
    world.chaffClearsThisSec = 0;
  }

  // Advance Dive-Siren artillery sky-drops cleanly within the bullet update pass
  updateSirenDrops(world, dt, onEnemyDeath);

  for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
    const b = world.playerBullets[i];
    if (!b.active) continue;

    b.age += dt;
    if (b.bounceTriggerIcd > 0) {
      b.bounceTriggerIcd = Math.max(0, b.bounceTriggerIcd - dt);
    }
    if (b.age >= b.lifetime) {
      // ORD-R10: Bounce modifier on Ball Lightning re-aims the orb at expiry instead of wall-bouncing
      if (b.projectileType === 'ball_lightning' && b.ballReaimBounces > 0) {
        b.ballReaimBounces -= 1;
        const reaimTarget = findNearestEnemy(world, b.x, b.y, -1);
        const reaimAngle = reaimTarget
          ? Math.atan2(reaimTarget.y - b.y, reaimTarget.x - b.x)
          : Math.atan2(WORLD_H * 0.5 - b.y, WORLD_W * 0.5 - b.x);
        b.angle = reaimAngle;
        b.vx = Math.cos(reaimAngle) * b.speed;
        b.vy = Math.sin(reaimAngle) * b.speed;
        b.age = Math.max(0, b.lifetime - 1.2);
        b.homingTurnUsedRad = 0;
        spawnExplosionParticles(world, b.x, b.y, '#7DD3FC', 6);
        fireBounceTriggers(world, b, reaimAngle, onEnemyDeath);
        continue;
      }
      const handleDetKill = (victim: EnemyUnit): void => {
        triggerBulletOnKill(world, b, victim, onEnemyDeath);
        onEnemyDeath(victim);
      };
      // Airburst Flak, Napalm, Sky-Mine, Magneto-Snare, Magma Mortar & Cryo-Spire detonate cleanly at fuse end!
      const fuseKind = resolveBulletFuseKind(b);
      if (fuseKind) {
        BULLET_FUSE_HANDLERS[fuseKind](world, b, handleDetKill);
      }
      const expireTarget = findNearestEnemy(world, b.x, b.y, -1);
      const expireAim = expireTarget
        ? Math.atan2(expireTarget.y - b.y, expireTarget.x - b.x)
        : b.angle;
      fireExpireTriggers(world, b, expireAim, -1, onEnemyDeath);
      releasePlayerBullet(world, b);
      continue;
    }

    // ---- CLOCKWORK ESCORT ORBITING STATE ----
    const isOrbiting = b.projectileType === 'orbital' && !b.orbitDetached;
    const isGlacialPincer = b.pincerSide !== 0;
    const isCryoSpire = b.spireRadius > 0;
    const isBallLightning = b.projectileType === 'ball_lightning';
    if (isOrbiting) {
      b.orbitAngle += b.orbitAngularSpeed * dt;
      b.x = world.player.x + Math.cos(b.orbitAngle) * b.orbitRadius;
      b.y = world.player.y + Math.sin(b.orbitAngle) * b.orbitRadius;
      b.angle = b.orbitAngle + Math.PI * 0.5;
      b.orbitHitResetTimer += dt;
      if (b.orbitHitResetTimer >= b.orbitHitCooldown) {
        b.orbitHitResetTimer -= b.orbitHitCooldown;
        b.lastHitEnemyId = -1;
        b.hitEnemyIds.length = 0;
      }
    } else if (b.returnApexSec > 0) {
      // Gyro-Glaive: smooth outbound deceleration, single apex reversal (+25% Return Cut), and return sweep
      if (!b.hasReversed) {
        if (b.age >= b.returnApexSec) {
          b.hasReversed = true;
          b.angle = b.angle + Math.PI;
          b.lastHitEnemyId = -1; // Allow single clean return cut through targets hit outbound
          b.hitEnemyIds.length = 0;
          b.homingTurnUsedRad = 0;
          if (b.returnDamageBonus > 0) {
            b.damage = Math.max(2, Math.round(b.damage * (1 + b.returnDamageBonus)));
          }
          b.speed = b.baseSpeed * 0.45;
          spawnExplosionParticles(world, b.x, b.y, '#FDE68A', 5);
        } else {
          const t = Math.min(1, b.age / b.returnApexSec);
          b.speed = b.baseSpeed * Math.max(0.08, 1 - 0.92 * t * t);
        }
      } else {
        const retT = Math.max(
          0,
          Math.min(
            1,
            (b.age - b.returnApexSec) / Math.max(0.25, b.returnApexSec * 0.85)
          )
        );
        b.speed = b.baseSpeed * (0.45 + 0.73 * retT);
      }
      b.vx = Math.cos(b.angle) * b.speed;
      b.vy = Math.sin(b.angle) * b.speed;
    } else if (b.mineTriggerRadius > 0) {
      // Clockwork Sky-Mine: launch forward, brake into hover, arm after delay
      b.speed *= Math.exp(-4.2 * dt);
      if (b.speed < 4) b.speed = 0;
      if (!b.mineArmed && b.age >= b.mineArmDelay) {
        b.mineArmed = true;
      }
      if (b.mineArmed && b.homing > 0 && world.enemies.length > 0) {
        const target = findNearestEnemy(world, b.x, b.y, -1);
        if (target) {
          b.angle = Math.atan2(target.y - b.y, target.x - b.x);
          b.speed = Math.min(92, 34 + b.homing * 14);
        }
      }
      b.vx = Math.cos(b.angle) * b.speed;
      b.vy = Math.sin(b.angle) * b.speed;
    } else if (isGlacialPincer) {
      // Glacial Pincers: twin scythe-blades bow outward along a sine arc and snap shut at focal distance!
      const travelT = Math.min(1, b.age / Math.max(0.18, b.pincerTravelTime));
      const fwdDist = travelT * b.pincerTargetDist;
      const latOffset = b.pincerSide * Math.sin(Math.PI * travelT) * b.pincerArcSpanPx;
      const fwdX = Math.cos(b.pincerPairAngle);
      const fwdY = Math.sin(b.pincerPairAngle);
      const pX = -fwdY;
      const pY = fwdX;
      const nextX = b.originX + fwdX * fwdDist + pX * latOffset;
      const nextY = b.originY + fwdY * fwdDist + pY * latOffset;
      const dxStep = nextX - b.x;
      const dyStep = nextY - b.y;
      if (dxStep * dxStep + dyStep * dyStep > 0.25) {
        b.angle = Math.atan2(dyStep, dxStep);
      }
      b.x = nextX;
      b.y = nextY;
      if (travelT >= 1) {
        if (b.pincerSide === 1 && !b.pincerClapDone) {
          b.pincerClapDone = true;
          detonateGlacialPincerClap(world, b, onEnemyDeath);
        }
        releasePlayerBullet(world, b);
        continue;
      }
    } else if (isCryoSpire) {
      // Cryo-Spire: travels swiftly to aim/target focus distance (or enemy contact), then anchors & emits 3 hex frost pulses!
      if (!b.spireAnchored) {
        const distFromOrigin = Math.hypot(b.x - b.originX, b.y - b.originY);
        const deployDist = Math.max(24, b.pincerTargetDist || 240);
        if (distFromOrigin >= deployDist || b.age >= 0.72) {
          b.speed = 0;
          b.spireAnchored = true;
        } else if (distFromOrigin >= deployDist * 0.78) {
          b.speed *= Math.exp(-9.0 * dt);
          if (b.speed < 24) {
            b.speed = 0;
            b.spireAnchored = true;
          }
        }
        b.vx = Math.cos(b.angle) * b.speed;
        b.vy = Math.sin(b.angle) * b.speed;
      } else {
        b.vx = 0;
        b.vy = 0;
      }
      if (b.spireAnchored) {
        b.spirePulseTimer += dt;
        if (b.spirePulsesLeft > 0 && b.spirePulseTimer >= b.spirePulseInterval) {
          b.spirePulseTimer -= b.spirePulseInterval;
          b.spirePulsesLeft -= 1;
          triggerCryoSpirePulse(world, b, onEnemyDeath);
        } else if (b.spirePulsesLeft <= 0 && b.spirePulseTimer >= 0.28) {
          b.age = b.lifetime;
          continue;
        }
      }
    } else if (b.bellowsMaxRadius > 0) {
      // Caustic Bellows: expanding corrosive vapor plume that billows out & decelerates into a hanging mid-range cloud
      const expT = Math.min(1, b.age / Math.max(0.22, b.lifetime * 0.72));
      b.radius = b.bellowsBaseRadius + (b.bellowsMaxRadius - b.bellowsBaseRadius) * expT;
      b.speed *= Math.exp(-2.1 * dt);
      b.vx = Math.cos(b.angle) * b.speed;
      b.vy = Math.sin(b.angle) * b.speed;
    } else if (b.projectileType === 'blight_wasp') {
      // Blight-Wasp Swarm: prioritizes Corroded targets first, weaving organically like hornets!
      if (world.enemies.length > 0) {
        let bestTarget: EnemyUnit | null = null;
        let bestScore = Infinity;
        for (let ei = 0; ei < world.enemies.length; ei += 1) {
          const cand = world.enemies[ei];
          if (cand.hp <= 0 || cand.id === b.lastHitEnemyId || b.hitEnemyIds.includes(cand.id)) {
            continue;
          }
          const dx = cand.x - b.x;
          const dy = cand.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 560) continue;
          const isCorr = (cand.corrodedStacks ?? 0) > 0 && (cand.corrodedTimer ?? 0) > 0;
          // Strongly prioritize Corroded enemies (effective distance bias)
          const score = isCorr ? dist * 0.42 : dist;
          if (score < bestScore) {
            bestScore = score;
            bestTarget = cand;
          }
        }
        if (bestTarget) {
          const desired = Math.atan2(bestTarget.y - b.y, bestTarget.x - b.x);
          let diff = desired - b.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const maxTurn = (6.8 + b.homing * 0.45) * dt;
          b.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));
        }
      }
      b.angle += Math.sin(b.age * 19 + b.waspWeavePhase) * 1.45 * dt;
      b.vx = Math.cos(b.angle) * b.speed;
      b.vy = Math.sin(b.angle) * b.speed;
    } else if (b.afterburnerDelay > 0) {
      // Delayed Afterburner: slow hover stage -> explosive high-speed turbine ignition!
      if (!b.afterburnerIgnited) {
        if (b.age < b.afterburnerDelay) {
          b.speed = b.baseSpeed * 0.18;
          b.vx = Math.cos(b.angle) * b.speed;
          b.vy = Math.sin(b.angle) * b.speed;
        } else {
          b.afterburnerIgnited = true;
          b.speed = b.baseSpeed * b.afterburnerSpeedMult;
          b.vx = Math.cos(b.angle) * b.speed;
          b.vy = Math.sin(b.angle) * b.speed;
          b.damage = Math.max(2, Math.round(b.baseDamage * (1 + b.afterburnerDamageBonus)));
          spawnExplosionParticles(world, b.x, b.y, '#FB923C', 5);
        }
      }
    } else if (b.accelMult > 0 && b.age <= 0.4) {
      // Rivet Bolt smooth muzzle acceleration ramp
      const t = Math.min(1, b.age / 0.35);
      b.speed = b.baseSpeed * (1 + b.accelMult * t);
      b.vx = Math.cos(b.angle) * b.speed;
      b.vy = Math.sin(b.angle) * b.speed;
    }

    // Ensure special-flight projectiles (Glaive, Mine, Pincer, Spire, Bellows, Wasp) still ignite Delayed Afterburner damage bonus
    if (b.afterburnerDelay > 0 && !b.afterburnerIgnited && b.age >= b.afterburnerDelay) {
      b.afterburnerIgnited = true;
      b.damage = Math.max(2, Math.round(b.baseDamage * (1 + b.afterburnerDamageBonus)));
      spawnExplosionParticles(world, b.x, b.y, '#FB923C', 5);
    }

    // Cable-Cutter Bolas continuous spin
    if (b.bolaHalfSpan > 0) {
      b.spinAngle += dt * 11.5;
    }

    // Check rhythmic Pulse Relay (onTimer) triggers mid-flight (up to maxPulses per shot)
    tickBulletPulseTriggers(world, b, dt, onEnemyDeath, 26, true);

    // Smooth homing toward nearest cat aircraft (skip while orbiting Barnaby, Glacial Pincers, Cryo-Spires, or Blight-Wasps)
    if (
      !isOrbiting &&
      !isGlacialPincer &&
      !isCryoSpire &&
      b.projectileType !== 'blight_wasp' &&
      b.homing > 0 &&
      b.mineTriggerRadius <= 0 &&
      (b.depth === 0 || b.isShrapnel || b.age >= 0.06) &&
      world.enemies.length > 0
    ) {
      const hasBudgetCap = !b.isShrapnel && b.homingMaxTurnRad > 0;
      const remainingBudget = hasBudgetCap
        ? Math.max(0, b.homingMaxTurnRad - b.homingTurnUsedRad)
        : Math.PI * 2;
      if (remainingBudget > 0.001) {
        const target = findNearestEnemy(world, b.x, b.y, b.lastHitEnemyId, b.hitEnemyIds);
        if (target) {
          const desired = Math.atan2(target.y - b.y, target.x - b.x);
          let diff = desired - b.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const maxTurn = Math.min(b.homing * dt, remainingBudget);
          const appliedTurn = Math.max(-maxTurn, Math.min(maxTurn, diff));
          b.angle += appliedTurn;
          if (hasBudgetCap) {
            b.homingTurnUsedRad += Math.abs(appliedTurn);
          }
          b.vx = Math.cos(b.angle) * b.speed;
          b.vy = Math.sin(b.angle) * b.speed;
        }
      }
    }

    if (!isOrbiting && !isGlacialPincer) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Corkscrew Rifling perpendicular sine weave
      if (b.corkscrewAmplitude > 0 && b.corkscrewFrequency > 0 && !isCryoSpire) {
        const nextOffset =
          Math.sin(b.age * b.corkscrewFrequency + b.corkscrewPhase) * b.corkscrewAmplitude;
        const deltaOffset = nextOffset - b.corkscrewPrevOffset;
        b.corkscrewPrevOffset = nextOffset;
        b.x += -Math.sin(b.angle) * deltaOffset;
        b.y += Math.cos(b.angle) * deltaOffset;
      }
    }

    // Propwash Chaff Wave: chance-based clearing of standard enemy projectiles (diluted by multishot/triggers, capped at 6/sec globally)
    if (
      !b.isShrapnel &&
      b.chaffClearCap > 0 &&
      b.chaffClearChance > 0 &&
      b.chaffClearedCount < b.chaffClearCap &&
      world.chaffClearsThisSec < 6 &&
      world.activeEnemyBulletCount > 0
    ) {
      const clearR = b.radius + 4;
      for (let ebi = 0; ebi < world.enemyBullets.length; ebi += 1) {
        if (b.chaffClearedCount >= b.chaffClearCap || world.chaffClearsThisSec >= 6) break;
        const eb = world.enemyBullets[ebi];
        if (!eb.active || eb.chaffImmuneTimer > 0) continue;
        // Heavy / boss signature projectiles are immune to chaff clearing
        if (
          eb.piercesPlayer ||
          eb.style === 'giant_yarn_ball' ||
          eb.style === 'boss_diamond' ||
          eb.style === 'void_orb' ||
          (eb.isHeavy && eb.isBoss)
        ) {
          continue;
        }
        const dx = eb.x - b.x;
        const dy = eb.y - b.y;
        const rSum = clearR + eb.radius;
        if (dx * dx + dy * dy <= rSum * rSum) {
          if (Math.random() < b.chaffClearChance) {
            eb.active = false;
            world.activeEnemyBulletCount = Math.max(0, world.activeEnemyBulletCount - 1);
            b.chaffClearedCount += 1;
            world.chaffClearsThisSec += 1;
            b.damage = Math.max(
              2,
              Math.round(
                b.baseDamage * (1 + Math.min(3, b.chaffClearedCount) * b.chaffDamagePerClear)
              )
            );
            spawnParticle(world, eb.x, eb.y, 0, -25, 3.2, 0.2, '#6EE7B7', 0.9, 'spark');
          } else {
            // Single-roll guard: failed clear grants brief immunity so multi-frame overlap or multishot fans cannot re-roll the same shot
            eb.chaffImmuneTimer = 0.55;
            spawnParticle(world, eb.x, eb.y, 0, -10, 1.8, 0.14, '#A7F3D0', 0.45, 'spark');
          }
        }
      }
    }

    // Subtle archetype-specific flight sparks (strictly gated for 60fps during bullet storms)
    if (!b.isShrapnel && world.activePlayerBulletCount < 180) {
      if (b.projectileType === 'flare' && Math.random() < dt * 16) {
        spawnParticle(
          world,
          b.x - Math.cos(b.angle) * 7,
          b.y - Math.sin(b.angle) * 7,
          -b.vx * 0.14 + (Math.random() - 0.5) * 42,
          -b.vy * 0.14 + (Math.random() - 0.5) * 42,
          2.1,
          0.22,
          Math.random() < 0.45 ? '#FEF08A' : '#FB923C',
          0.93
        );
      } else if (b.projectileType === 'napalm' && Math.random() < dt * 12) {
        spawnParticle(
          world,
          b.x - Math.cos(b.angle) * 6,
          b.y - Math.sin(b.angle) * 6,
          (Math.random() - 0.5) * 32,
          (Math.random() - 0.5) * 32,
          2.2,
          0.26,
          '#EA580C',
          0.94
        );
      } else if (b.projectileType === 'mortar' && Math.random() < dt * 14) {
        spawnParticle(
          world,
          b.x + (Math.random() - 0.5) * 6,
          b.y + (Math.random() - 0.5) * 6,
          -b.vx * 0.1 + (Math.random() - 0.5) * 38,
          -b.vy * 0.1 + (Math.random() - 0.5) * 38,
          2.3,
          0.28,
          Math.random() < 0.4 ? '#FDE68A' : '#F97316',
          0.93
        );
      } else if (b.projectileType === 'soul_lance' && Math.random() < dt * 13) {
        spawnParticle(
          world,
          b.x - Math.cos(b.angle) * 8,
          b.y - Math.sin(b.angle) * 8,
          (Math.random() - 0.5) * 28,
          (Math.random() - 0.5) * 28,
          1.9,
          0.24,
          '#FDA4AF',
          0.93
        );
      } else if (b.projectileType === 'arc' && Math.random() < dt * 11) {
        spawnParticle(
          world,
          b.x + (Math.random() - 0.5) * 8,
          b.y + (Math.random() - 0.5) * 8,
          (Math.random() - 0.5) * 75,
          (Math.random() - 0.5) * 75,
          1.7,
          0.14,
          b.overchargeLevel > 0 ? '#6EE7B7' : '#BAE6FD',
          0.88
        );
      } else if (b.projectileType === 'flak' && Math.random() < dt * 11) {
        spawnParticle(
          world,
          b.x - Math.cos(b.angle) * 9,
          b.y - Math.sin(b.angle) * 9,
          -b.vx * 0.08 + (Math.random() - 0.5) * 26,
          -b.vy * 0.08 + (Math.random() - 0.5) * 26,
          2.6,
          0.26,
          '#475569',
          0.93,
          'smoke'
        );
      } else if (b.projectileType === 'sawtooth' && b.bounceStacks > 0 && Math.random() < dt * (9 + b.bounceStacks * 6)) {
        spawnParticle(
          world,
          b.x + (Math.random() - 0.5) * 10,
          b.y + (Math.random() - 0.5) * 10,
          -b.vx * 0.16 + (Math.random() - 0.5) * 65,
          -b.vy * 0.16 + (Math.random() - 0.5) * 65,
          1.9,
          0.18,
          b.bounceStacks >= 2 ? '#FB923C' : '#FDE047',
          0.9,
          'spark'
        );
      } else if (b.projectileType === 'glaive' && b.hasReversed && Math.random() < dt * 13) {
        spawnParticle(
          world,
          b.x + (Math.random() - 0.5) * 8,
          b.y + (Math.random() - 0.5) * 8,
          -b.vx * 0.12 + (Math.random() - 0.5) * 40,
          -b.vy * 0.12 + (Math.random() - 0.5) * 40,
          1.8,
          0.2,
          '#FEF08A',
          0.91,
          'spark'
        );
      } else if (b.projectileType === 'hoarfrost' && Math.random() < dt * 13) {
        spawnParticle(
          world,
          b.x - Math.cos(b.angle) * 7,
          b.y - Math.sin(b.angle) * 7,
          (Math.random() - 0.5) * 32,
          (Math.random() - 0.5) * 32,
          2.2,
          0.22,
          Math.random() < 0.5 ? '#A5F3FC' : '#E0F2FE',
          0.9,
          'ice_crystal'
        );
      } else if (
        b.projectileType === 'cryo_spire' &&
        (b.spireAnchored || b.age >= 0.24) &&
        Math.random() < dt * 9
      ) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 12 + Math.random() * Math.max(40, (b.spireRadius || 105) * 0.72);
        spawnParticle(
          world,
          b.x + Math.cos(ang) * dist,
          b.y + Math.sin(ang) * dist,
          (Math.random() - 0.5) * 18,
          -18 - Math.random() * 20,
          2.1 + Math.random() * 1.1,
          0.36,
          Math.random() < 0.5 ? '#BAE6FD' : '#ECFEFF',
          0.92,
          'ice_crystal'
        );
      } else if (b.projectileType === 'vitriol' && Math.random() < dt * 12) {
        spawnParticle(
          world,
          b.x - Math.cos(b.angle) * 6,
          b.y - Math.sin(b.angle) * 6,
          (Math.random() - 0.5) * 26,
          -14 + (Math.random() - 0.5) * 20,
          2.3,
          0.26,
          '#A3E635',
          0.92,
          'acid_bubble'
        );
      } else if (b.projectileType === 'caustic_bellows' && Math.random() < dt * 15) {
        const ox = (Math.random() - 0.5) * b.radius * 1.1;
        const oy = (Math.random() - 0.5) * b.radius * 1.1;
        spawnParticle(
          world,
          b.x + ox,
          b.y + oy,
          (Math.random() - 0.5) * 22,
          -20 - Math.random() * 18,
          2.6 + Math.random() * 1.6,
          0.32,
          Math.random() < 0.5 ? '#A3E635' : '#4ADE80',
          0.93,
          'acid_bubble'
        );
      } else if (b.afterburnerDelay > 0 && b.afterburnerIgnited && Math.random() < dt * 18) {
        spawnParticle(
          world,
          b.x - Math.cos(b.angle) * 8,
          b.y - Math.sin(b.angle) * 8,
          -b.vx * 0.12 + (Math.random() - 0.5) * 26,
          -b.vy * 0.12 + (Math.random() - 0.5) * 26,
          2.2,
          0.18,
          '#FDE047',
          0.9
        );
      }
    }

    // Ball Lightning periodic zap pulse (every 0.30s -> up to ballZapTargets within ballZapRange for 0.45x; can crit & apply Charge)
    if (isBallLightning && b.ballZapInterval > 0) {
      b.ballZapTimer += dt;
      if (b.ballZapTimer >= b.ballZapInterval) {
        b.ballZapTimer -= b.ballZapInterval;
        const zapRange = b.ballZapRange || 120;
        const maxTargets = Math.max(1, b.ballZapTargets || 2);
        const candidates: Array<{ enemy: EnemyUnit; dist2: number }> = [];
        for (let ei = 0; ei < world.enemies.length; ei += 1) {
          const cand = world.enemies[ei];
          if (!cand || cand.hp <= 0) continue;
          const dx = cand.x - b.x;
          const dy = cand.y - b.y;
          const r = zapRange + cand.radius * 0.5;
          const d2 = dx * dx + dy * dy;
          if (d2 <= r * r) {
            candidates.push({ enemy: cand, dist2: d2 });
          }
        }
        candidates.sort((a, c) => a.dist2 - c.dist2);

        const handleZapKill = (victim: EnemyUnit): void => {
          triggerBulletOnKill(world, b, victim, onEnemyDeath);
          onEnemyDeath(victim);
        };
        let zapTriggerFired = false;
        const limit = Math.min(maxTargets, candidates.length);
        for (let zi = 0; zi < limit; zi += 1) {
          const target = candidates[zi].enemy;
          if (target.hp <= 0) continue;
          let zapDmg = Math.max(2, Math.round(b.damage * (b.ballZapDamageMult || 0.45)));
          let isCrit = false;
          if (b.critChance > 0 && Math.random() < b.critChance) {
            isCrit = true;
            zapDmg = Math.round(zapDmg * b.critMult);
            soundEngine.playCritPing();
          }
          if (b.burningBonusMult > 0 && (target.igniteTimer > 0 || target.scorchedTimer > 0)) {
            zapDmg = Math.round(zapDmg * (1 + b.burningBonusMult));
          }
          if (target.sunderTimer > 0 && target.sunderBonus > 0) {
            zapDmg = Math.round(zapDmg * (1 + target.sunderBonus));
          }
          zapDmg = applyConcussiveVulnBonus(target, zapDmg, b.concussiveVulnBonus);
          const armorBonusMult = b.armorShredMult > 0 ? 1 + b.armorShredMult : 1;

          dealEnemyDamage(world, target, zapDmg, 'ball_lightning', b.depth, 'direct', true, armorBonusMult);
          target.hitFlash = Math.max(target.hitFlash, isCrit ? 0.1 : 0.06);
          spawnArcBolt(world, b.x, b.y, target.x, target.y, b.overchargeLevel > 0);

          applyChargeStatus(world, target, Math.max(1, b.chargeOnHit));
          if (isCrit && target.hp > 0) {
            triggerChargeDischarge(
              world,
              target,
              zapDmg,
              'ball_lightning',
              b.depth,
              b.overchargeLevel > 0,
              handleZapKill
            );
          }
          if (b.igniteDpsMult > 0 && b.igniteDuration > 0 && target.hp > 0) {
            const dotThermalMult = b.burningBonusMult > 0 ? 1 + b.burningBonusMult * 0.65 : 1;
            target.igniteDps = Math.max(target.igniteDps, zapDmg * b.igniteDpsMult * dotThermalMult);
            target.igniteTimer = Math.max(target.igniteTimer, b.igniteDuration);
            world.metrics.statusAppsTotal += 1;
          }
          if (b.rimeStacksOnHit > 0 && target.hp > 0) {
            applyRimeAndShatter(
              world,
              target,
              zapDmg,
              isCrit,
              b.rimeStacksOnHit,
              b.shatterBonusMult,
              b.shatterSplintersAdd,
              false,
              1,
              'ball_lightning',
              b.depth,
              b.triggers,
              Math.atan2(target.y - b.y, target.x - b.x),
              handleZapKill,
              b.rootShotId
            );
          }
          if (b.corrosiveStacksOnHit > 0 && target.hp > 0) {
            applyCorrosiveStatus(
              world,
              target,
              zapDmg,
              b.corrosiveStacksOnHit,
              b.corrosiveDpsMult,
              b.corrosiveTickSpeedMult,
              b.corrosiveBoilMult,
              'ball_lightning',
              b.depth,
              handleZapKill
            );
          }
          if (b.staticChainJumps > 0 && target.hp > 0) {
            triggerStaticCoilArcs(
              world,
              target,
              zapDmg,
              b.staticChainJumps,
              b.staticChainRange,
              b.staticChainDamageMult,
              'ball_lightning',
              b.depth,
              b.overchargeLevel > 0,
              handleZapKill
            );
          }
          if (!zapTriggerFired && b.triggers.length > 0 && shouldFireTriggerOnEnemy(world, target)) {
            zapTriggerFired = true;
            const aimA = Math.atan2(target.y - b.y, target.x - b.x);
            for (const trig of b.triggers) {
              if (trig.event === 'onHit') {
                fireTriggerPayload(world, trig, b.x, b.y, aimA, -1, onEnemyDeath, b.rootShotId);
              } else if (trig.event === 'onCrit' && isCrit) {
                fireTriggerPayload(world, trig, b.x, b.y, aimA, -1, onEnemyDeath, b.rootShotId);
              }
            }
          }
          if (target.hp <= 0) {
            handleZapKill(target);
          }
        }
      }
      if (Math.random() < dt * 14) {
        spawnParticle(
          world,
          b.x + (Math.random() - 0.5) * 14,
          b.y + (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 60,
          (Math.random() - 0.5) * 60,
          2.0,
          0.16,
          b.overchargeLevel > 0 ? '#6EE7B7' : '#7DD3FC',
          0.9
        );
      }
    }

    // Arena wall bounce, outbound Gyro-Glaive wall-apex reversal, or cull (skip while orbiting Barnaby, sweeping Glacial Pincers, or wall-passing Ball Lightning)
    let bounced = false;
    let wallTriggeredApex = false;
    const ab = world.arenaBounds;
    if (isCryoSpire) {
      b.x = Math.max(ab.minX + 26, Math.min(ab.maxX - 26, b.x));
      b.y = Math.max(ab.minY + 26, Math.min(ab.maxY - 26, b.y));
    } else if (isBallLightning) {
      // Ball Lightning ignores arena walls; only cull if it drifts far outside the extended margin
      if (
        b.x < ab.minX - 240 ||
        b.x > ab.maxX + 240 ||
        b.y < ab.minY - 240 ||
        b.y > ab.maxY + 240
      ) {
        releasePlayerBullet(world, b);
        continue;
      }
    } else if (!isOrbiting && !isGlacialPincer) {
      if (b.x < ab.minX + 4 || b.x > ab.maxX - 4) {
        if (b.bounces > 0) {
          b.bounces -= 1;
          b.vx = -b.vx;
          b.x = Math.max(ab.minX + 5, Math.min(ab.maxX - 5, b.x));
          b.angle = Math.atan2(b.vy, b.vx);
          bounced = true;
        } else if (b.returnApexSec > 0 && !b.hasReversed) {
          b.x = Math.max(ab.minX + 5, Math.min(ab.maxX - 5, b.x));
          wallTriggeredApex = true;
        } else {
          releasePlayerBullet(world, b);
          continue;
        }
      }
      if (b.y < ab.minY + 4 || b.y > ab.maxY - 4) {
        if (b.bounces > 0) {
          b.bounces -= 1;
          b.vy = -b.vy;
          b.y = Math.max(ab.minY + 5, Math.min(ab.maxY - 5, b.y));
          b.angle = Math.atan2(b.vy, b.vx);
          bounced = true;
        } else if (b.returnApexSec > 0 && !b.hasReversed) {
          b.y = Math.max(ab.minY + 5, Math.min(ab.maxY - 5, b.y));
          wallTriggeredApex = true;
        } else {
          releasePlayerBullet(world, b);
          continue;
        }
      }
    }

    if (wallTriggeredApex) {
      b.hasReversed = true;
      b.returnApexSec = Math.min(b.returnApexSec, b.age);
      b.angle = b.angle + Math.PI;
      b.lastHitEnemyId = -1;
      b.hitEnemyIds.length = 0;
      b.homingTurnUsedRad = 0;
      if (b.returnDamageBonus > 0) {
        b.damage = Math.max(2, Math.round(b.damage * (1 + b.returnDamageBonus)));
      }
      b.speed = b.baseSpeed * 0.55;
      b.vx = Math.cos(b.angle) * b.speed;
      b.vy = Math.sin(b.angle) * b.speed;
      spawnExplosionParticles(world, b.x, b.y, '#FDE68A', 5);
    } else if (bounced) {
      b.homingTurnUsedRad = 0;
      if (b.returnApexSec > 0 && !b.hasReversed) {
        b.hasReversed = true;
        b.returnApexSec = Math.min(b.returnApexSec, b.age);
        b.lastHitEnemyId = -1;
        b.hitEnemyIds.length = 0;
        if (b.returnDamageBonus > 0) {
          b.damage = Math.max(2, Math.round(b.damage * (1 + b.returnDamageBonus)));
        }
        b.speed = Math.max(b.speed, b.baseSpeed * 0.55);
        b.vx = Math.cos(b.angle) * b.speed;
        b.vy = Math.sin(b.angle) * b.speed;
        spawnExplosionParticles(world, b.x, b.y, '#FDE68A', 6);
      } else if (b.bounceDamageRamp > 0 && b.maxBounceStacks > 0) {
        b.lastHitEnemyId = -1;
        b.hitEnemyIds.length = 0;
        b.bounceStacks = Math.min(b.maxBounceStacks, b.bounceStacks + 1);
        b.damage = Math.max(
          2,
          Math.round(b.baseDamage * (1 + b.bounceStacks * b.bounceDamageRamp))
        );
        b.speed = b.baseSpeed * (1 + b.bounceStacks * b.bounceSpeedRamp);
        b.vx = Math.cos(b.angle) * b.speed;
        b.vy = Math.sin(b.angle) * b.speed;
        soundEngine.playRicochetPing(b.bounceStacks);
        spawnExplosionParticles(world, b.x, b.y, '#FEF08A', 7);
      } else {
        spawnExplosionParticles(world, b.x, b.y, '#FDE68A', 4);
      }
      fireBounceTriggers(world, b, b.angle, onEnemyDeath);
    }

    let consumed = false;

    if (b.bolaHalfSpan > 0) {
      // Cable-Cutter Bolas: spinning twin-weight wire segment collision across full span!
      const cosS = Math.cos(b.spinAngle) * b.bolaHalfSpan;
      const sinS = Math.sin(b.spinAngle) * b.bolaHalfSpan;
      const x1 = b.x - cosS;
      const y1 = b.y - sinS;
      const x2 = b.x + cosS;
      const y2 = b.y + sinS;

      for (let ei = 0; ei < world.enemies.length; ei += 1) {
        const e = world.enemies[ei];
        if (e.hp <= 0 || e.id === b.lastHitEnemyId || b.hitEnemyIds.includes(e.id)) continue;
        const hitR = e.radius + 5.5;
        if (pointToSegmentDistSq(e.x, e.y, x1, y1, x2, y2) <= hitR * hitR) {
          b.lastHitEnemyId = e.id;
          b.hitEnemyIds.push(e.id);
          applyBulletHit(world, b, e, onEnemyDeath);
          if (b.hitEnemyIds.length >= 2) {
            const prevId = b.hitEnemyIds[b.hitEnemyIds.length - 2];
            spawnOrRefreshBolaTether(
              world,
              prevId,
              e.id,
              1.8,
              0.28,
              Math.max(4, Math.round(b.damage * 0.65)),
              b.depth
            );
          }
          if (b.pierce > 0) {
            b.pierce -= 1;
            b.piercesCompleted += 1;
            b.homingTurnUsedRad = 0;
          } else {
            consumed = true;
            break;
          }
        }
      }
    } else if (b.chaffClearCap > 0 || b.bellowsMaxRadius > 0) {
      // Propwash Chaff Wave & expanding Caustic Bellows: wide sweep check across enemy list (can cross grid boundaries)
      for (let ei = 0; ei < world.enemies.length; ei += 1) {
        const e = world.enemies[ei];
        if (e.hp <= 0 || e.id === b.lastHitEnemyId || b.hitEnemyIds.includes(e.id)) continue;
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const rr = b.radius + e.radius;
        if (dx * dx + dy * dy <= rr * rr) {
          b.lastHitEnemyId = e.id;
          b.hitEnemyIds.push(e.id);
          applyBulletHit(world, b, e, onEnemyDeath);
          if (b.pierce > 0) {
            b.pierce -= 1;
            b.piercesCompleted += 1;
          } else {
            consumed = true;
            break;
          }
        }
      }
    } else if (!isBallLightning && (!isCryoSpire || !b.spireAnchored)) {
      // Spatial hash collision lookup (O(1) cell lookup!)
      const col = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(b.x / CELL_SIZE)));
      const row = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(b.y / CELL_SIZE)));
      const cell = world.enemyGrid[row * GRID_COLS + col];

      for (let c = 0; c < cell.length; c += 1) {
        const e = cell[c];
        if (e.hp <= 0 || e.id === b.lastHitEnemyId) continue;
        if ((isOrbiting || isGlacialPincer) && b.hitEnemyIds.includes(e.id)) continue;
        // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
        if (isTargetOnRehitIcd(b, e.id, world.totalTime)) continue;

        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const rr = b.radius + e.radius;
        if (dx * dx + dy * dy <= rr * rr) {
          b.lastHitEnemyId = e.id;
          if (!b.hitEnemyIds.includes(e.id)) b.hitEnemyIds.push(e.id);
          if (b.bounces > 0 || b.bounceDamageRamp > 0 || b.returnApexSec > 0) {
            recordTargetRehitIcd(b, e.id, world.totalTime);
          }
          applyBulletHit(world, b, e, onEnemyDeath);

          if (isOrbiting) {
            // Orbiting Clockwork Escort sweeps cleanly without consuming itself!
            continue;
          } else if (isCryoSpire) {
            // Cryo-Spire anchors right onto impact coordinates and begins emitting hex frost pulses!
            b.spireAnchored = true;
            b.speed = 0;
            b.vx = 0;
            b.vy = 0;
            b.spirePulseTimer = Math.max(b.spirePulseTimer, b.spirePulseInterval * 0.72);
            break;
          } else if (isGlacialPincer) {
            // Glacial Pincer blades sweep through foes along their arc until converging at the focal Clap!
            if (b.pierce > 0) {
              b.pierce -= 1;
              b.piercesCompleted += 1;
            }
            continue;
          } else if (b.pierce > 0 && b.mineTriggerRadius <= 0) {
            b.pierce -= 1;
            b.piercesCompleted += 1;
            b.homingTurnUsedRad = 0;
          } else {
            consumed = true;
            break;
          }
        }
      }
    }

    // Clockwork Sky-Mine proximity sensor detonation once armed
    if (!consumed && !b.isShrapnel && b.mineArmed && b.mineTriggerRadius > 0) {
      for (let eIdx = 0; eIdx < world.enemies.length; eIdx += 1) {
        const e = world.enemies[eIdx];
        if (e.hp <= 0) continue;
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const pr = b.mineTriggerRadius + e.radius;
        if (dx * dx + dy * dy <= pr * pr) {
          const proxAim = Math.atan2(e.y - b.y, e.x - b.x);
          detonateSkyMine(world, b, -1, (victim) => {
            triggerBulletOnKill(world, b, victim, onEnemyDeath);
            onEnemyDeath(victim);
          });
          if (b.triggers.length > 0 && shouldFireTriggerOnEnemy(world, e)) {
            for (const trig of b.triggers) {
              if (trig.event === 'onHit') {
                fireTriggerPayload(world, trig, b.x, b.y, proxAim, -1, onEnemyDeath);
              }
            }
          }
          fireExpireTriggers(world, b, proxAim, -1, onEnemyDeath);
          consumed = true;
          break;
        }
      }
    }

    // Flak Canister proximity airburst when grazing near an enemy without direct contact (only when no pierce remains)
    if (!consumed && !b.isShrapnel && b.pierce <= 0 && b.proximityRadius > 0 && b.age > 0.08) {
      for (let eIdx = 0; eIdx < world.enemies.length; eIdx += 1) {
        const e = world.enemies[eIdx];
        if (e.hp <= 0 || e.id === b.lastHitEnemyId) continue;
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const pr = b.proximityRadius + e.radius;
        if (dx * dx + dy * dy <= pr * pr) {
          const proxAim = Math.atan2(e.y - b.y, e.x - b.x);
          const proxIsCrit = b.critChance > 0 && Math.random() < b.critChance;
          const proxPrimaryDmg = Math.max(
            2,
            Math.round(b.damage * 0.92 * (proxIsCrit && b.critMult > 1 ? b.critMult : 1))
          );
          dealEnemyDamage(world, e, proxPrimaryDmg, b.sourceArchetype, b.depth, 'direct', true);
          e.hitFlash = 0.08;
          applyRimeAndShatter(
            world,
            e,
            proxPrimaryDmg,
            proxIsCrit,
            b.rimeStacksOnHit,
            b.shatterBonusMult,
            b.shatterSplintersAdd,
            false,
            1,
            b.sourceArchetype,
            b.depth,
            b.triggers,
            proxAim,
            (victim) => {
              triggerBulletOnKill(world, b, victim, onEnemyDeath);
              onEnemyDeath(victim);
            }
          );
          if (b.corrosiveStacksOnHit > 0 && e.hp > 0) {
            applyCorrosiveStatus(
              world,
              e,
              proxPrimaryDmg,
              b.corrosiveStacksOnHit,
              b.corrosiveDpsMult,
              b.corrosiveTickSpeedMult,
              b.corrosiveBoilMult,
              b.sourceArchetype,
              b.depth,
              (victim) => {
                triggerBulletOnKill(world, b, victim, onEnemyDeath);
                onEnemyDeath(victim);
              }
            );
          }
          if (e.hp <= 0) {
            triggerBulletOnKill(world, b, e, onEnemyDeath);
            onEnemyDeath(e);
          }
          detonateFlakAirburst(world, b, e.id, false, (victim) => {
            triggerBulletOnKill(world, b, victim, onEnemyDeath);
            onEnemyDeath(victim);
          });
          if (b.triggers.length > 0 && shouldFireTriggerOnEnemy(world, e)) {
            for (const trig of b.triggers) {
              if (trig.event === 'onHit') {
                fireTriggerPayload(world, trig, b.x, b.y, proxAim, -1, onEnemyDeath);
              } else if (trig.event === 'onCrit' && proxIsCrit) {
                fireTriggerPayload(world, trig, b.x, b.y, proxAim, -1, onEnemyDeath);
              }
            }
          }
          fireExpireTriggers(world, b, proxAim, -1, onEnemyDeath);
          consumed = true;
          break;
        }
      }
    }

    if (consumed) {
      releasePlayerBullet(world, b);
    }
  }
}

/**
 * Advances lingering Napalm fire zones, Magneto-Snare vortex gravity fields, and target-sticking Flare Ignite DoTs.
 * Enforces the dampened overlap formula per enemy for Napalm (100% + 30% + 15%, capped at 1.45×)
 * and smooth non-boss gravity grouping + Boss Crush Pulse (+20%) for Magneto-Snare vortices.
 */
const ZONE_TRIGGER_PROC_COEFF = 0.22;
const ZONE_TRIGGER_ICD_SEC = 0.45;

export function updateFireZonesAndStatus(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  let anyActiveZone = false;
  for (let i = 0; i < MAX_FIRE_ZONES; i += 1) {
    const z = world.fireZones[i];
    if (!z.active) continue;
    z.age += dt;
    if (z.hitIcdRemaining > 0) {
      z.hitIcdRemaining = Math.max(0, z.hitIcdRemaining - dt);
    }
    if (z.staticIcdRemaining > 0) {
      z.staticIcdRemaining = Math.max(0, z.staticIcdRemaining - dt);
    }
    if (z.age >= z.duration) {
      z.active = false;
      z.hitTriggers = [];
      z.critTriggers = [];
      z.pulseTriggers = [];
      if (z.expireTriggers.length > 0) {
        const pending = z.expireTriggers;
        z.expireTriggers = [];
        fireZoneExpireTriggers(
          world,
          z.x,
          z.y,
          z.expireAimAngle,
          pending,
          '#FB923C',
          z.radius * 0.68,
          onEnemyDeath
        );
      }
      continue;
    }
    anyActiveZone = true;

    // Pulse Relay ticking inside active Napalm Fire Zones
    if (z.pulseTriggers.length > 0) {
      const firstTrig = z.pulseTriggers[0];
      const maxPulses = firstTrig.maxPulses ?? 3;
      const interval = firstTrig.zonePulseIntervalSec ?? 0.75;
      if (z.pulsesFired < maxPulses) {
        z.pulseTimer += dt;
        if (z.pulseTimer >= interval) {
          z.pulseTimer -= interval;
          z.pulsesFired += 1;
          const target = findNearestEnemy(world, z.x, z.y, -1);
          const aimA = target ? Math.atan2(target.y - z.y, target.x - z.x) : z.expireAimAngle;
          for (const trig of z.pulseTriggers) {
            fireTriggerPayload(world, trig, z.x, z.y, aimA, -1, onEnemyDeath);
          }
          spawnBlastRing(world, z.x, z.y, z.radius * 0.52, '#F5B041', true);
          spawnExplosionParticles(world, z.x, z.y, '#F5B041', 5);
        }
      }
    }

    // Occasional quiet rising ember spark inside zone
    if (Math.random() < dt * 4.5) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * z.radius * 0.85;
      spawnParticle(
        world,
        z.x + Math.cos(a) * r,
        z.y + Math.sin(a) * r,
        (Math.random() - 0.5) * 18,
        -26 - Math.random() * 24,
        1.9,
        0.38,
        z.overcharged ? 'rgba(52, 211, 153, 0.7)' : 'rgba(251, 191, 36, 0.65)',
        0.96
      );
    }
  }

  // Advance Magneto-Snare Vortex Zones (max 6 concurrent; dampened overlap per enemy prevents boss stacking)
  let anyActiveVortex = false;
  for (let i = 0; i < MAX_VORTEX_ZONES; i += 1) {
    const vz = world.vortexZones[i];
    if (!vz.active) continue;
    vz.age += dt;
    if (vz.hitIcdRemaining > 0) {
      vz.hitIcdRemaining = Math.max(0, vz.hitIcdRemaining - dt);
    }
    if (vz.staticIcdRemaining > 0) {
      vz.staticIcdRemaining = Math.max(0, vz.staticIcdRemaining - dt);
    }
    if (vz.age >= vz.duration) {
      vz.active = false;
      vz.hitTriggers = [];
      vz.critTriggers = [];
      vz.pulseTriggers = [];
      if (vz.expireTriggers.length > 0) {
        const pending = vz.expireTriggers;
        vz.expireTriggers = [];
        fireZoneExpireTriggers(
          world,
          vz.x,
          vz.y,
          vz.expireAimAngle,
          pending,
          '#38BDF8',
          vz.radius * 0.78,
          onEnemyDeath
        );
      }
      continue;
    }
    anyActiveVortex = true;

    // Pulse Relay ticking inside active Magneto-Snare Vortex Zones
    if (vz.pulseTriggers.length > 0) {
      const firstTrig = vz.pulseTriggers[0];
      const maxPulses = firstTrig.maxPulses ?? 3;
      const interval = firstTrig.zonePulseIntervalSec ?? 0.75;
      if (vz.pulsesFired < maxPulses) {
        vz.pulseTimer += dt;
        if (vz.pulseTimer >= interval) {
          vz.pulseTimer -= interval;
          vz.pulsesFired += 1;
          const target = findNearestEnemy(world, vz.x, vz.y, -1);
          const aimA = target ? Math.atan2(target.y - vz.y, target.x - vz.x) : vz.expireAimAngle;
          for (const trig of vz.pulseTriggers) {
            fireTriggerPayload(world, trig, vz.x, vz.y, aimA, -1, onEnemyDeath);
          }
          spawnBlastRing(world, vz.x, vz.y, vz.radius * 0.56, '#7DD3FC', true);
          spawnExplosionParticles(world, vz.x, vz.y, '#7DD3FC', 5);
        }
      }
    }

    // Subtle inward magnetic coil spark
    if (Math.random() < dt * 5) {
      const a = Math.random() * Math.PI * 2;
      const r = vz.radius * (0.55 + Math.random() * 0.4);
      const px = vz.x + Math.cos(a) * r;
      const py = vz.y + Math.sin(a) * r;
      spawnParticle(
        world,
        px,
        py,
        -Math.cos(a) * 52 - Math.sin(a) * 32,
        -Math.sin(a) * 52 + Math.cos(a) * 32,
        1.8,
        0.32,
        vz.overcharged ? 'rgba(110, 231, 183, 0.72)' : 'rgba(125, 211, 252, 0.72)',
        0.95
      );
    }

    // Smooth gravity pull on non-boss enemies inside radius (Gilded Baron is immune to vortex CC)
    for (let ei = world.enemies.length - 1; ei >= 0; ei -= 1) {
      const e = world.enemies[ei];
      if (
        !e ||
        e.hp <= 0 ||
        e.kind === 'treasure_cat' ||
        isBossKind(e.kind)
      ) {
        continue;
      }
      const dx = vz.x - e.x;
      const dy = vz.y - e.y;
      const hitR = vz.radius + e.radius * 0.5;
      const d2 = dx * dx + dy * dy;
      if (d2 <= hitR * hitR && d2 > 196) {
        const dist = Math.sqrt(d2);
        const pullFactor = 0.45 + 0.55 * Math.min(1, dist / vz.radius);
        const step = Math.min(dist - 12, vz.pullSpeed * pullFactor * dt);
        const abV = world.arenaBounds;
        e.x = Math.max(abV.minX + 28, Math.min(abV.maxX - 28, e.x + (dx / dist) * step));
        e.y = Math.max(abV.minY + 28, Math.min(abV.maxY - 28, e.y + (dy / dist) * step));
      }
    }
  }

  // Periodic dampened magnetic shock ticks across active vortices (+bossBonusMult Crush Pulse vs Bosses)
  // Uses a per-enemy accumulator so staggered vortices never multiply global tick frequency.
  if (anyActiveVortex) {
    const vortexDotTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
    for (let ei = vortexDotTargets.length - 1; ei >= 0; ei -= 1) {
      const e = vortexDotTargets[ei];
      if (!e || e.hp <= 0) continue;
      e.vortexTickAccum = (e.vortexTickAccum ?? 0) + dt;
      if (e.vortexTickAccum < VORTEX_TICK_INTERVAL) continue;
      e.vortexTickAccum -= VORTEX_TICK_INTERVAL;

      let top1 = 0;
      let top2 = 0;
      let top3 = 0;
      let procZone: (typeof world.vortexZones)[number] | null = null;
      let staticZone: (typeof world.vortexZones)[number] | null = null;
      for (let vi = 0; vi < MAX_VORTEX_ZONES; vi += 1) {
        const vz = world.vortexZones[vi];
        if (!vz.active) continue;
        const dx = e.x - vz.x;
        const dy = e.y - vz.y;
        const hitR = vz.radius + e.radius * 0.55;
        if (dx * dx + dy * dy <= hitR * hitR) {
          if (
            !procZone &&
            vz.hitIcdRemaining <= 0 &&
            (vz.hitTriggers.length > 0 || vz.critTriggers.length > 0)
          ) {
            procZone = vz;
          }
          if (!staticZone && vz.staticChainJumps > 0 && vz.staticIcdRemaining <= 0) {
            staticZone = vz;
          }
          const isActBoss =
            e.kind === 'boss_zeppelin' ||
            e.kind === 'boss_arachne' ||
            e.kind === 'boss_ignis' ||
            e.kind === 'boss_purrdition' ||
            e.kind === 'boss_nyx_void' ||
            e.kind === 'boss_vault_king' ||
            e.kind === 'boss_maw_leviathan' ||
            e.kind === 'boss_solarius_light' ||
            e.kind === 'boss_rook';
          const bossMult = isActBoss ? 1 + vz.bossBonusMult : 1;
          const d = vz.dps * bossMult;
          if (d >= top1) {
            top3 = top2;
            top2 = top1;
            top1 = d;
          } else if (d >= top2) {
            top3 = top2;
            top2 = d;
          } else if (d > top3) {
            top3 = d;
          }
        }
      }
      if (top1 > 0) {
        const sunderMult = e.sunderTimer > 0 ? 1 + e.sunderBonus : 1;
        const isBossTarget =
          e.kind === 'boss_zeppelin' ||
          e.kind === 'boss_arachne' ||
          e.kind === 'boss_ignis' ||
          e.kind === 'boss_purrdition' ||
          e.kind === 'boss_nyx_void' ||
          e.kind === 'boss_vault_king' ||
          e.kind === 'boss_maw_leviathan' ||
          e.kind === 'boss_solarius_light' ||
          e.kind === 'boss_rook';
        // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
        const overlapDps = isBossTarget
          ? Math.min(top1 * VORTEX_BOSS_OVERLAP_CAP, top1 + top2 * 0.15)
          : Math.min(top1 * NAPALM_OVERLAP_CAP, top1 + top2 * 0.3 + top3 * 0.15);
        const effectiveDps = overlapDps * sunderMult;
        const tickDmg = Math.max(1, Math.round(effectiveDps * VORTEX_TICK_INTERVAL));
        dealEnemyDamage(world, e, tickDmg, 'vortex', 0, 'dotZone', false);
        e.hitFlash = Math.max(e.hitFlash, 0.035);

        if (staticZone && e.hp > 0) {
          staticZone.staticIcdRemaining = 0.5;
          triggerStaticCoilArcs(
            world,
            e,
            Math.max(4, Math.round(tickDmg * 1.45)),
            staticZone.staticChainJumps,
            staticZone.staticChainRange,
            staticZone.staticChainDamageMult,
            'vortex',
            0,
            staticZone.overcharged,
            onEnemyDeath
          );
        }

        if (procZone && Math.random() < ZONE_TRIGGER_PROC_COEFF && shouldFireTriggerOnEnemy(world, e)) {
          procZone.hitIcdRemaining = procZone.hitIcdSec || ZONE_TRIGGER_ICD_SEC;
          const aimA = Math.atan2(e.y - procZone.y, e.x - procZone.x);
          for (const trig of procZone.hitTriggers) {
            fireTriggerPayload(world, trig, procZone.x, procZone.y, aimA, -1, onEnemyDeath);
          }
          if (
            procZone.critTriggers.length > 0 &&
            procZone.critChance > 0 &&
            Math.random() < procZone.critChance
          ) {
            for (const trig of procZone.critTriggers) {
              fireTriggerPayload(world, trig, procZone.x, procZone.y, aimA, -1, onEnemyDeath);
            }
          }
        }

        if (e.hp <= 0) {
          onEnemyDeath(e);
        }
      }
    }
  }

  const dotTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
  for (let i = dotTargets.length - 1; i >= 0; i -= 1) {
    const e = dotTargets[i];
    if (!e || e.hp <= 0) continue;

    // 0. Scorched fire-vulnerability, Sunder universal-vulnerability, Mythic Fracture & retaliation cooldown decay
    const scorchedMult = e.scorchedTimer > 0 ? 1 + e.scorchedBonus : 1;
    const sunderMult = e.sunderTimer > 0 ? 1 + e.sunderBonus : 1;
    const fractureMult = (e.fractureTimer ?? 0) > 0 ? 1 + (e.fractureBonus ?? 0) : 1;
    if ((e.retaliationCooldown ?? 0) > 0) {
      e.retaliationCooldown = Math.max(0, (e.retaliationCooldown ?? 0) - dt);
    }
    if (e.scorchedTimer > 0) {
      e.scorchedTimer = Math.max(0, e.scorchedTimer - dt);
      if (Math.random() < dt * 4.5) {
        spawnParticle(
          world,
          e.x + (Math.random() - 0.5) * e.radius * 1.1,
          e.y + (Math.random() - 0.5) * e.radius * 0.9,
          (Math.random() - 0.5) * 18,
          -20 - Math.random() * 18,
          2.0,
          0.26,
          '#F97316',
          0.92
        );
      }
      if (e.scorchedTimer <= 0) {
        e.scorchedBonus = 0;
      }
    }
    if (e.sunderTimer > 0) {
      e.sunderTimer = Math.max(0, e.sunderTimer - dt);
      if (e.sunderTimer <= 0) {
        e.sunderBonus = 0;
      }
    }
    if ((e.fractureTimer ?? 0) > 0) {
      e.fractureTimer = Math.max(0, (e.fractureTimer ?? 0) - dt);
      if (e.fractureTimer <= 0) {
        e.fractureBonus = 0;
      }
    }
    if (e.armorBrokenTimer > 0) {
      e.armorBrokenTimer = Math.max(0, e.armorBrokenTimer - dt);
    }
    if ((e.rimeTimer ?? 0) > 0) {
      e.rimeTimer = Math.max(0, (e.rimeTimer ?? 0) - dt);
      if (Math.random() < dt * 3.5) {
        spawnParticle(
          world,
          e.x + (Math.random() - 0.5) * e.radius * 1.1,
          e.y + (Math.random() - 0.5) * e.radius * 0.9,
          (Math.random() - 0.5) * 18,
          12 + Math.random() * 14,
          2.0,
          0.26,
          '#A5F3FC',
          0.9,
          'ice_crystal'
        );
      }
      if (e.rimeTimer <= 0) {
        e.rimeStacks = 0;
        e.rimeStoredPower = 0;
      }
    }
    // Ice Freeze, Freeze DR, Boss Frostbound & Lightning Charge timers
    const isRegularEnemy = !isBossKind(e.kind) && !e.isMiniboss;
    if (isRegularEnemy) {
      world.metrics.regularEnemySec += dt;
    }
    if ((e.frozenTimer ?? 0) > 0) {
      if (isRegularEnemy) {
        world.metrics.regularFrozenSec += dt;
      }
      e.frozenTimer = Math.max(0, (e.frozenTimer ?? 0) - dt);
      if (Math.random() < dt * 4.0) {
        spawnParticle(
          world,
          e.x + (Math.random() - 0.5) * e.radius * 1.2,
          e.y + (Math.random() - 0.5) * e.radius * 1.1,
          (Math.random() - 0.5) * 12,
          8 + Math.random() * 10,
          2.2,
          0.24,
          '#67E8F9',
          0.92,
          'ice_crystal'
        );
      }
      if (e.frozenTimer <= 0) {
        // Thaw fairness guard: enemy never fires sooner than 0.4s after thawing, and interrupted telegraphs restart
        e.fireCooldown = Math.max(e.fireCooldown, 0.4);
        if (e.telegraphTimer > 0) {
          e.telegraphTimer = 0;
        }
        e.rimeStoredPower = 0;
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
        e.frostboundImmunityTimer = FROSTBOUND_IMMUNITY_SEC;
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
    if ((e.corrodedBoilIcd ?? 0) > 0) {
      e.corrodedBoilIcd = Math.max(0, (e.corrodedBoilIcd ?? 0) - dt);
    }

    // 1. Incendiary Flare target-sticking Ignite ticks (amplified by Scorched, Sunder & Fracture!)
    if (e.igniteTimer > 0) {
      e.igniteTimer = Math.max(0, e.igniteTimer - dt);
      e.igniteTickAccum += dt;
      if (Math.random() < dt * 7) {
        spawnParticle(
          world,
          e.x + (Math.random() - 0.5) * e.radius,
          e.y + (Math.random() - 0.5) * e.radius * 0.7,
          (Math.random() - 0.5) * 24,
          -35 - Math.random() * 22,
          2.1,
          0.3,
          '#FB923C',
          0.94
        );
      }
      if (e.igniteTickAccum >= NAPALM_TICK_INTERVAL) {
        e.igniteTickAccum -= NAPALM_TICK_INTERVAL;
        const burnDmg = Math.max(
          1,
          Math.round(e.igniteDps * scorchedMult * sunderMult * fractureMult * NAPALM_TICK_INTERVAL)
        );
        dealEnemyDamage(world, e, burnDmg, 'flare', 0, 'dotZone', false);
        e.hitFlash = Math.max(e.hitFlash, 0.035);
        if (e.hp <= 0) {
          onEnemyDeath(e);
          continue;
        }
      }
      if (e.igniteTimer <= 0) {
        e.igniteDps = 0;
        e.igniteTickAccum = 0;
      }
    }

    // 1b. Corroded stacking Acid DoT (1.45x Armor Melt, Alkahest tick-speed scaling, rising acid bubbles!)
    if ((e.corrodedTimer ?? 0) > 0 && (e.corrodedStacks ?? 0) > 0) {
      e.corrodedTimer = Math.max(0, (e.corrodedTimer ?? 0) - dt);
      const tickInterval = NAPALM_TICK_INTERVAL / (1 + Math.max(0, e.corrodedTickSpeedMult ?? 0));
      e.corrodedTickAccum = (e.corrodedTickAccum ?? 0) + dt;
      if (Math.random() < dt * (4 + (e.corrodedStacks ?? 1) * 1.4)) {
        spawnParticle(
          world,
          e.x + (Math.random() - 0.5) * e.radius * 1.1,
          e.y + (Math.random() - 0.5) * e.radius * 0.85,
          (Math.random() - 0.5) * 22,
          -28 - Math.random() * 22,
          2.2 + Math.random() * 1.1,
          0.3,
          Math.random() < 0.55 ? '#A3E635' : '#4ADE80',
          0.93,
          'acid_bubble'
        );
      }
      if (e.corrodedTickAccum >= tickInterval) {
        e.corrodedTickAccum -= tickInterval;
        const stacks = Math.max(1, Math.min(5, e.corrodedStacks ?? 1));
        const stackScale = 1 + (stacks - 1) * 0.3;
        const acidDmg = Math.max(
          1,
          Math.round((e.corrodedDps ?? 8) * stackScale * sunderMult * fractureMult * NAPALM_TICK_INTERVAL)
        );
        dealEnemyDamage(world, e, acidDmg, 'vitriol', 0, 'dotZone', false, 1.45);
        e.hitFlash = Math.max(e.hitFlash, 0.035);
        if (e.hp <= 0) {
          onEnemyDeath(e);
          continue;
        }
      }
      if ((e.corrodedTimer ?? 0) <= 0) {
        e.corrodedStacks = 0;
        e.corrodedDps = 0;
        e.corrodedTickAccum = 0;
        e.corrodedTickSpeedMult = 0;
      }
    }

    // 2. Napalm Lingering Fire Zone ticks with dampened overlap (amplified by Scorched & Sunder!)
    if (anyActiveZone) {
      e.napalmTickAccum += dt;
      if (e.napalmTickAccum >= NAPALM_TICK_INTERVAL) {
        e.napalmTickAccum -= NAPALM_TICK_INTERVAL;
        let top1 = 0;
        let top2 = 0;
        let top3 = 0;
        let procZone: (typeof world.fireZones)[number] | null = null;
        let staticZone: (typeof world.fireZones)[number] | null = null;

        for (let zi = 0; zi < MAX_FIRE_ZONES; zi += 1) {
          const z = world.fireZones[zi];
          if (!z.active) continue;
          const dx = e.x - z.x;
          const dy = e.y - z.y;
          const hitR = z.radius + e.radius * 0.6;
          if (dx * dx + dy * dy <= hitR * hitR) {
            if (
              !procZone &&
              z.hitIcdRemaining <= 0 &&
              (z.hitTriggers.length > 0 || z.critTriggers.length > 0)
            ) {
              procZone = z;
            }
            if (!staticZone && z.staticChainJumps > 0 && z.staticIcdRemaining <= 0) {
              staticZone = z;
            }
            const d = z.dps;
            if (d >= top1) {
              top3 = top2;
              top2 = top1;
              top1 = d;
            } else if (d >= top2) {
              top3 = top2;
              top2 = d;
            } else if (d > top3) {
              top3 = d;
            }
          }
        }

        if (top1 > 0) {
          const effectiveDps =
            Math.min(top1 * NAPALM_OVERLAP_CAP, top1 + top2 * 0.3 + top3 * 0.15) *
            scorchedMult *
            sunderMult *
            fractureMult;
          const zoneDmg = Math.max(1, Math.round(effectiveDps * NAPALM_TICK_INTERVAL));
          dealEnemyDamage(world, e, zoneDmg, 'napalm', 0, 'dotZone', false);
          e.hitFlash = Math.max(e.hitFlash, 0.035);

          // Electrified Napalm: Static Coil periodically discharges non-triggering arcs from burning foes!
          if (staticZone && e.hp > 0) {
            staticZone.staticIcdRemaining = 0.5;
            triggerStaticCoilArcs(
              world,
              e,
              Math.max(4, Math.round(zoneDmg * 1.45)),
              staticZone.staticChainJumps,
              staticZone.staticChainRange,
              staticZone.staticChainDamageMult,
              'napalm',
              0,
              staticZone.overcharged,
              onEnemyDeath
            );
          }

          if (
            procZone &&
            Math.random() < ZONE_TRIGGER_PROC_COEFF &&
            shouldFireTriggerOnEnemy(world, e)
          ) {
            procZone.hitIcdRemaining = procZone.hitIcdSec || ZONE_TRIGGER_ICD_SEC;
            const aimA = Math.atan2(e.y - procZone.y, e.x - procZone.x);
            for (const trig of procZone.hitTriggers) {
              fireTriggerPayload(world, trig, procZone.x, procZone.y, aimA, -1, onEnemyDeath);
            }
            if (
              procZone.critTriggers.length > 0 &&
              procZone.critChance > 0 &&
              Math.random() < procZone.critChance
            ) {
              for (const trig of procZone.critTriggers) {
                fireTriggerPayload(world, trig, procZone.x, procZone.y, aimA, -1, onEnemyDeath);
              }
            }
          }

          if (e.hp <= 0) {
            onEnemyDeath(e);
          }
        }
      }
    }
  }

  // Cable-Cutter Bolas Twin-Target Tethers: decay timer and trigger Snap Burst if one bound target falls
  for (let ti = 0; ti < MAX_BOLA_TETHERS; ti += 1) {
    const t = world.bolaTethers[ti];
    if (!t.active) continue;
    t.timer -= dt;
    if (t.timer <= 0) {
      t.active = false;
      continue;
    }
    let enemyA: EnemyUnit | undefined;
    let enemyB: EnemyUnit | undefined;
    for (let ei = 0; ei < world.enemies.length; ei += 1) {
      const u = world.enemies[ei];
      if (u.id === t.enemyAId) enemyA = u;
      else if (u.id === t.enemyBId) enemyB = u;
    }
    const aAlive = Boolean(enemyA && enemyA.hp > 0);
    const bAlive = Boolean(enemyB && enemyB.hp > 0);
    if (aAlive && bAlive) continue;
    // One or both fell — snap the wire!
    t.active = false;
    const survivor = aAlive ? enemyA : bAlive ? enemyB : undefined;
    if (survivor && t.snapDamage > 0) {
      dealEnemyDamage(world, survivor, t.snapDamage, 'bolas', t.depth, 'secondary', false, 1.25);
      survivor.hitFlash = Math.max(survivor.hitFlash, 0.12);
      spawnBlastRing(world, survivor.x, survivor.y, Math.max(22, survivor.radius + 10), '#7DD3FC', false);
      spawnExplosionParticles(world, survivor.x, survivor.y, '#FDE68A', 5);
      if (survivor.hp <= 0) {
        onEnemyDeath(survivor);
      }
    }
  }
}
