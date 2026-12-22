/**
 * Area detonations: Flak, Napalm, Sky-Mine, Magneto-Snare and Magma Mortar.
 */
import { soundEngine } from '../audio';
import {
  EnemyUnit,
  EngineWorldState,
  MAX_SPAWNS_PER_FRAME,
  PlayerBullet,
  resetPlayerBulletExperimentalFields,
  spawnBlastRing,
  spawnExplosionParticles,
  spawnFireZone,
  spawnVortexZone,
} from '../engineState';
import type { TriggerBinding } from '../types';
import { acquirePlayerBullet } from './bulletPool';
import { fireZoneExpireTriggers } from './bulletTriggers';
import { applyCorrosiveStatus } from './corrosiveStatus';
import { applyRimeAndShatter } from './cryoStatus';
import { dealEnemyDamage } from './enemyDamage';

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

export function detonateFlakAirburst(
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
      resetPlayerBulletExperimentalFields(slot);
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

export function detonateNapalmCanister(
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

export function detonateSkyMine(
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

export function deployMagnetoVortex(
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

export function detonateMagmaMortar(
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
      resetPlayerBulletExperimentalFields(slot);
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
