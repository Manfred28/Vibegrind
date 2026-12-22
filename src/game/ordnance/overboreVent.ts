/**
 * Overbore Vent mythic aspect burst.
 */
import {
  EnemyUnit,
  EngineWorldState,
  resetPlayerBulletExperimentalFields,
  spawnBlastRing,
  spawnExplosionParticles,
} from '../engineState';
import { acquirePlayerBullet } from './bulletPool';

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
    resetPlayerBulletExperimentalFields(slot);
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
