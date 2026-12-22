/**
 * Per-archetype flight behaviour, homing and movement.
 */
import {
  EnemyUnit,
  EngineWorldState,
  PlayerBullet,
  findNearestEnemy,
  spawnExplosionParticles,
} from '../engineState';
import { releasePlayerBullet } from './bulletPool';
import { detonateGlacialPincerClap, triggerCryoSpirePulse } from './cryoOrdnance';

/**
 * Resolved once per bullet per tick, before anything moves: a trigger fired mid-tick can detach an
 * orbiting escort, which must still finish this tick as an orbiter.
 */
export type BulletFlightKind = 'orbiting' | 'pincer' | 'spire' | 'ball' | 'standard';

export function resolveBulletFlightKind(b: PlayerBullet): BulletFlightKind {
  if (b.projectileType === 'orbital' && !b.orbitDetached) return 'orbiting';
  if (b.pincerSide !== 0) return 'pincer';
  if (b.spireRadius > 0) return 'spire';
  if (b.projectileType === 'ball_lightning') return 'ball';
  return 'standard';
}

/** Clockwork Escort: circles Barnaby and can re-hit after each cooldown. */
function orbitPlayer(world: EngineWorldState, b: PlayerBullet, dt: number): void {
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
}

/** Gyro-Glaive: smooth outbound deceleration, single apex reversal (+25% Return Cut), and return sweep */
function flyGlaive(world: EngineWorldState, b: PlayerBullet): void {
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
}

/** Clockwork Sky-Mine: launch forward, brake into hover, arm after delay */
function hoverMine(world: EngineWorldState, b: PlayerBullet, dt: number): void {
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
}

/** Glacial Pincers: twin scythe-blades bow outward along a sine arc and snap shut at focal distance! */
function sweepPincer(
  world: EngineWorldState,
  b: PlayerBullet,
  onEnemyDeath: (e: EnemyUnit) => void
): boolean {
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
    return false;
  }
  return true;
}

/** Cryo-Spire: travels swiftly to aim/target focus distance (or enemy contact), then anchors & emits 3 hex frost pulses! */
function deploySpire(
  world: EngineWorldState,
  b: PlayerBullet,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void
): boolean {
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
      return false;
    }
  }
  return true;
}

/** Caustic Bellows: expanding corrosive vapor plume that billows out & decelerates into a hanging mid-range cloud */
function billowBellows(b: PlayerBullet, dt: number): void {
  const expT = Math.min(1, b.age / Math.max(0.22, b.lifetime * 0.72));
  b.radius = b.bellowsBaseRadius + (b.bellowsMaxRadius - b.bellowsBaseRadius) * expT;
  b.speed *= Math.exp(-2.1 * dt);
  b.vx = Math.cos(b.angle) * b.speed;
  b.vy = Math.sin(b.angle) * b.speed;
}

/** Blight-Wasp Swarm: prioritizes Corroded targets first, weaving organically like hornets! */
function weaveWasp(world: EngineWorldState, b: PlayerBullet, dt: number): void {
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
}

/** Delayed Afterburner: slow hover stage -> explosive high-speed turbine ignition! */
function hoverThenIgnite(world: EngineWorldState, b: PlayerBullet): void {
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
}

/** Rivet Bolt smooth muzzle acceleration ramp */
function rampMuzzleSpeed(b: PlayerBullet): void {
  const t = Math.min(1, b.age / 0.35);
  b.speed = b.baseSpeed * (1 + b.accelMult * t);
  b.vx = Math.cos(b.angle) * b.speed;
  b.vy = Math.sin(b.angle) * b.speed;
}

/** Advances the archetype-specific flight state. Returns false when the bullet is done this tick. */
export function steerBullet(
  world: EngineWorldState,
  b: PlayerBullet,
  kind: BulletFlightKind,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void
): boolean {
  if (kind === 'orbiting') {
    orbitPlayer(world, b, dt);
  } else if (b.returnApexSec > 0) {
    flyGlaive(world, b);
  } else if (b.mineTriggerRadius > 0) {
    hoverMine(world, b, dt);
  } else if (kind === 'pincer') {
    return sweepPincer(world, b, onEnemyDeath);
  } else if (kind === 'spire') {
    return deploySpire(world, b, dt, onEnemyDeath);
  } else if (b.bellowsMaxRadius > 0) {
    billowBellows(b, dt);
  } else if (b.projectileType === 'blight_wasp') {
    weaveWasp(world, b, dt);
  } else if (b.afterburnerDelay > 0) {
    hoverThenIgnite(world, b);
  } else if (b.accelMult > 0 && b.age <= 0.4) {
    rampMuzzleSpeed(b);
  }
  return true;
}

/** Smooth homing toward nearest cat aircraft (skip while orbiting Barnaby, Glacial Pincers, Cryo-Spires, or Blight-Wasps) */
export function applyBulletHoming(
  world: EngineWorldState,
  b: PlayerBullet,
  kind: BulletFlightKind,
  dt: number
): void {
  const isOrbiting = kind === 'orbiting';
  const isGlacialPincer = kind === 'pincer';
  const isCryoSpire = kind === 'spire';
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
}

export function moveBullet(b: PlayerBullet, kind: BulletFlightKind, dt: number): void {
  const isOrbiting = kind === 'orbiting';
  const isGlacialPincer = kind === 'pincer';
  const isCryoSpire = kind === 'spire';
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
}
