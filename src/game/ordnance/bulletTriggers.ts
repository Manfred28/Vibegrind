/**
 * Trigger dispatch (expire, bounce, kill, pulse) and on-hit child spawns.
 */
import {
  EnemyUnit,
  EngineWorldState,
  MAX_SPAWNS_PER_FRAME,
  PlayerBullet,
  findNearestEnemy,
  resetPlayerBulletExperimentalFields,
  spawnBlastRing,
  spawnExplosionParticles,
} from '../engineState';
import type { TriggerBinding } from '../types';
import { acquirePlayerBullet } from './bulletPool';
import { fireTriggerPayload } from './emitCast';
import { shouldFireTriggerOnEnemy } from './enemyDamage';

/** Minimum interval between On-Bounce trigger fires from the same bullet (stops corner double-frame spikes). */
export const BOUNCE_TRIGGER_ICD_SEC = 0.16;

export function fireExpireTriggers(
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

export function fireZoneExpireTriggers(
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

export function fireBounceTriggers(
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
    firedAny = true;
    const target = findNearestEnemy(world, b.x, b.y, -1);
    const resolvedAim = target
      ? Math.atan2(target.y - b.y, target.x - b.x)
      : aimAngle;
    fireTriggerPayload(world, trig, b.x, b.y, resolvedAim, -1, onEnemyDeath, b.rootShotId);
    spawnExplosionParticles(world, b.x, b.y, '#F43F5E', 6);
  }
  if (firedAny) {
    b.bounceTriggersUsed += 1;
    b.bounceTriggerIcd = BOUNCE_TRIGGER_ICD_SEC;
  }
}

export function spawnSoulWisps(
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
    resetPlayerBulletExperimentalFields(slot);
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
export function triggerBulletOnKill(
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
  let firedAnyKill = false;
  for (const trig of b.triggers) {
    if (trig.event !== 'onKill') continue;
    firedAnyKill = true;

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
  if (firedAnyKill) {
    b.onKillProcs += 1;
  }
}

export function spawnForkChildren(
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
    resetPlayerBulletExperimentalFields(slot);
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

export function tickBulletPulseTriggers(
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
