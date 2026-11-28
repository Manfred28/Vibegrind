import { soundEngine } from './audio';
import { MAX_CHAIN_DEPTH } from './chainCompiler';
import {
  CELL_SIZE,
  EnemyUnit,
  EngineWorldState,
  findNearestEnemy,
  GRID_COLS,
  GRID_ROWS,
  MAX_FIRE_ZONES,
  MAX_SPAWNS_PER_FRAME,
  NAPALM_OVERLAP_CAP,
  NAPALM_TICK_INTERVAL,
  PLAYER_BULLET_CAP,
  PlayerBullet,
  spawnArcBolt,
  spawnBlastRing,
  spawnExplosionParticles,
  spawnFireZone,
  spawnParticle,
  WORLD_H,
  WORLD_W,
} from './engineState';
import type { CastNode, TriggerBinding } from './types';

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
  ignoreEnemyId: number
): void {
  if (node.depth > MAX_CHAIN_DEPTH) return;

  const requested = Math.max(1, node.count);
  const remainingBudget = Math.max(0, MAX_SPAWNS_PER_FRAME - world.spawnsThisFrame);
  const remainingPool = Math.max(0, PLAYER_BULLET_CAP - world.activePlayerBulletCount);
  const maxEmittable = Math.min(requested, remainingBudget, remainingPool);

  const overchargeBonus = world.castPlan?.overchargeBonus ?? 0.1;

  if (maxEmittable <= 0) {
    // Fold full overflow damage into an existing active player bullet near origin!
    world.overchargeEvents += 1;
    const foldedDamage = node.damage * requested * (1 + overchargeBonus);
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

  const compressed = maxEmittable < requested;
  const compressionRatio = compressed
    ? (requested / maxEmittable) * (1 + overchargeBonus)
    : 1;
  if (compressed) {
    world.overchargeEvents += 1;
  }

  const totalSpreadRad = ((node.spreadDeg * spreadScale) * Math.PI) / 180;

  for (let i = 0; i < maxEmittable; i += 1) {
    let angle = baseAngle;
    if (node.pattern === 'ring' && maxEmittable > 1) {
      angle = baseAngle + (i / maxEmittable) * Math.PI * 2;
    } else if (maxEmittable > 1) {
      const fanSpan = Math.max(totalSpreadRad, 0.16 * Math.min(maxEmittable - 1, 4));
      const t = i / (maxEmittable - 1) - 0.5;
      angle = baseAngle + t * fanSpan;
    } else if (totalSpreadRad > 0) {
      angle = baseAngle + (Math.random() - 0.5) * totalSpreadRad;
    }

    const slot = acquirePlayerBullet(world);
    if (!slot) break;

    world.spawnsThisFrame += 1;
    slot.active = true;
    slot.x = originX;
    slot.y = originY;
    slot.angle = angle;
    slot.speed = node.speed;
    slot.baseSpeed = node.speed;
    slot.vx = Math.cos(angle) * node.speed;
    slot.vy = Math.sin(angle) * node.speed;
    slot.radius = compressed ? node.radius * 1.25 : node.radius;
    const dmg = Math.max(2, Math.round(node.damage * compressionRatio));
    slot.damage = dmg;
    slot.baseDamage = dmg;
    slot.pierce = node.pierce;
    slot.bounces = node.bounces;
    slot.bounceStacks = 0;
    slot.homing = node.homing;
    slot.lifetime = node.lifetime;
    slot.age = 0;
    slot.explosionRadius = node.explosionRadius;
    slot.projectileType = node.projectileType;
    slot.isShrapnel = false;
    slot.critChance = node.critChance;
    slot.critMult = node.critMult;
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
    slot.depth = node.depth;
    slot.overchargeLevel = compressed ? 1 : 0;
    slot.triggers = node.triggers;
    slot.timerFired = false;
    slot.lastHitEnemyId = ignoreEnemyId;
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
  ignoreEnemyId: number
): void {
  emitCastNode(world, trig.payload, x, y, angle, 1.0, ignoreEnemyId);
  soundEngine.playTriggerCascade(trig.payload.depth);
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

  for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
    const other = world.enemies[i];
    if (other.id === directHitEnemyId || other.hp <= 0) continue;
    const dx = other.x - b.x;
    const dy = other.y - b.y;
    const effR = rad + other.radius * 0.45;
    if (dx * dx + dy * dy <= effR * effR || dx * dx + dy * dy <= splashR2) {
      other.hp -= splashDmg;
      other.hitFlash = 0.07;
      if (other.hp <= 0) {
        onEnemyDeath(other);
      }
    }
  }

  spawnBlastRing(world, b.x, b.y, rad, '#F5B041', true);
  spawnExplosionParticles(world, b.x, b.y, '#FBBF24', 11);
  soundEngine.playAirburstPop();

  // Spray 4 short-range non-triggering brass shrapnel splinters in a forward cone
  const count = Math.max(0, Math.min(6, b.shrapnelCount));
  if (count > 0 && b.shrapnelDamageMult > 0) {
    const shardDmg = Math.max(2, Math.round(b.damage * b.shrapnelDamageMult));
    const coneHalf = 0.62; // ~±35° forward fan
    for (let s = 0; s < count; s += 1) {
      if (world.spawnsThisFrame >= MAX_SPAWNS_PER_FRAME) break;
      const slot = acquirePlayerBullet(world);
      if (!slot) break;
      world.spawnsThisFrame += 1;
      const frac = count > 1 ? s / (count - 1) - 0.5 : 0;
      const shardAngle = b.angle + frac * coneHalf * 2 + (Math.random() - 0.5) * 0.14;
      const shardSpd = 610 + Math.random() * 90;

      slot.active = true;
      slot.x = b.x;
      slot.y = b.y;
      slot.angle = shardAngle;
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
      slot.lifetime = 0.25;
      slot.age = 0;
      slot.explosionRadius = 0;
      slot.projectileType = 'rivet';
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
      slot.depth = b.depth;
      slot.overchargeLevel = b.overchargeLevel;
      slot.triggers = [];
      slot.timerFired = true;
      slot.lastHitEnemyId = directHitEnemyId;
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

  for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
    const other = world.enemies[i];
    if (other.id === directHitEnemyId || other.hp <= 0) continue;
    const dx = other.x - b.x;
    const dy = other.y - b.y;
    const effR = popRad + other.radius * 0.4;
    if (dx * dx + dy * dy <= effR * effR) {
      other.hp -= popDmg;
      other.hitFlash = 0.06;
      if (other.hp <= 0) {
        onEnemyDeath(other);
      }
    }
  }

  const zoneDps = Math.max(4, b.damage * b.zoneDpsMult);
  spawnFireZone(
    world,
    b.x,
    b.y,
    b.zoneRadius,
    zoneDps,
    b.zoneDuration,
    b.overchargeLevel > 0
  );
  spawnBlastRing(world, b.x, b.y, b.zoneRadius * 0.92, '#EA580C', true);
  spawnExplosionParticles(world, b.x, b.y, '#FB923C', 10);
  soundEngine.playNapalmIgnite();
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
    best.hp -= currentDmg;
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
  let isCrit = false;

  // 1. Rivet Bolt: Precision Deadeye Crit (22% chance for 1.65×)
  if (!b.isShrapnel && b.critChance > 0 && Math.random() < b.critChance) {
    isCrit = true;
    hitDamage = Math.round(hitDamage * b.critMult);
    soundEngine.playCritPing();
  }

  // 2. Incendiary Flare: +20% Flare-Up bonus against already-burning targets
  let flaredUp = false;
  if (!b.isShrapnel && b.burningBonusMult > 0 && e.igniteTimer > 0) {
    flaredUp = true;
    hitDamage = Math.round(hitDamage * (1 + b.burningBonusMult));
  }

  e.hp -= hitDamage;
  e.hitFlash = isCrit ? 0.11 : 0.08;
  soundEngine.playHit();

  if (isCrit) {
    spawnExplosionParticles(world, b.x, b.y, '#FEF08A', 9);
  } else if (flaredUp) {
    spawnExplosionParticles(world, b.x, b.y, '#FB923C', 8);
  } else {
    spawnExplosionParticles(
      world,
      b.x,
      b.y,
      b.overchargeLevel > 0 ? '#34D399' : '#FCD34D',
      b.overchargeLevel > 0 ? 7 : 4
    );
  }

  // 3. Incendiary Flare: Apply/refresh target-sticking Ignite DoT (highest burn wins)
  if (!b.isShrapnel && b.igniteDpsMult > 0 && b.igniteDuration > 0 && e.hp > 0) {
    const igniteDps = hitDamage * b.igniteDpsMult;
    e.igniteDps = Math.max(e.igniteDps, igniteDps);
    e.igniteTimer = Math.max(e.igniteTimer, b.igniteDuration);
  }

  // 4. Arc Spark: True Chain Lightning Jumps (or +15% Static Overload vs lone target)
  if (!b.isShrapnel && b.chainJumps > 0 && b.chainRange > 0) {
    const jumped = performArcChainLightning(world, b, e, hitDamage, onEnemyDeath);
    if (jumped === 0 && b.loneBonusMult > 0 && e.hp > 0) {
      const overload = Math.max(1, Math.round(hitDamage * b.loneBonusMult));
      e.hp -= overload;
      spawnExplosionParticles(world, e.x, e.y, '#38BDF8', 6);
    }
  }

  // 5. Flak Canister: Airburst concussion blast + 4 forward shrapnel splinters
  if (!b.isShrapnel && b.proximityRadius > 0) {
    detonateFlakAirburst(world, b, e.id, true, onEnemyDeath);
  } else if (!b.isShrapnel && b.zoneRadius > 0) {
    // 6. Napalm Canister: Compact ignition burst + Lingering Fire Zone
    detonateNapalmCanister(world, b, e.id, true, onEnemyDeath);
  } else if (!b.isShrapnel && b.explosionRadius > 0) {
    // Generic fallback splash (if ever used)
    const splashR2 = b.explosionRadius * b.explosionRadius;
    const splashDmg = Math.round(hitDamage * 0.55);
    for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
      const other = world.enemies[i];
      if (other.id === e.id || other.hp <= 0) continue;
      const dx = other.x - b.x;
      const dy = other.y - b.y;
      if (dx * dx + dy * dy <= splashR2) {
        other.hp -= splashDmg;
        other.hitFlash = 0.07;
        if (other.hp <= 0) {
          onEnemyDeath(other);
        }
      }
    }
    spawnExplosionParticles(world, b.x, b.y, '#FB923C', 10);
  }

  // Fire On-Hit triggers (only for primary/triggered shots, never micro-shrapnel)
  if (!b.isShrapnel && b.triggers.length > 0) {
    for (const trig of b.triggers) {
      if (trig.event === 'onHit') {
        fireTriggerPayload(world, trig, b.x, b.y, b.angle, e.id);
      }
    }
  }

  // Check Kill + On-Kill triggers!
  if (e.hp <= 0) {
    if (!b.isShrapnel && b.triggers.length > 0) {
      for (const trig of b.triggers) {
        if (trig.event === 'onKill') {
          const nextTarget = findNearestEnemy(world, e.x, e.y, e.id);
          const aim = nextTarget
            ? Math.atan2(nextTarget.y - e.y, nextTarget.x - e.x)
            : b.angle;
          fireTriggerPayload(world, trig, e.x, e.y, aim, e.id);
        }
      }
    }
    onEnemyDeath(e);
  }
}

export function updatePlayerBullets(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
    const b = world.playerBullets[i];
    if (!b.active) continue;

    b.age += dt;
    if (b.age >= b.lifetime) {
      // Airburst Flak & Napalm Canister detonate cleanly at fuse end!
      if (!b.isShrapnel && b.proximityRadius > 0) {
        detonateFlakAirburst(world, b, -1, false, onEnemyDeath);
      } else if (!b.isShrapnel && b.zoneRadius > 0) {
        detonateNapalmCanister(world, b, -1, false, onEnemyDeath);
      }
      releasePlayerBullet(world, b);
      continue;
    }

    // Rivet Bolt smooth muzzle acceleration ramp
    if (b.accelMult > 0 && b.age <= 0.4) {
      const t = Math.min(1, b.age / 0.35);
      b.speed = b.baseSpeed * (1 + b.accelMult * t);
      b.vx = Math.cos(b.angle) * b.speed;
      b.vy = Math.sin(b.angle) * b.speed;
    }

    // Check 0.45s Fuse Timer triggers!
    if (!b.timerFired && b.triggers.length > 0) {
      for (const trig of b.triggers) {
        if (trig.event === 'onTimer' && b.age >= trig.delay) {
          b.timerFired = true;
          fireTriggerPayload(world, trig, b.x, b.y, b.angle, -1);
          spawnExplosionParticles(world, b.x, b.y, '#F5B041', 7);
        }
      }
    }

    // Smooth homing toward nearest cat aircraft
    if (b.homing > 0 && world.enemies.length > 0) {
      const target = findNearestEnemy(world, b.x, b.y, b.lastHitEnemyId);
      if (target) {
        const desired = Math.atan2(target.y - b.y, target.x - b.x);
        let diff = desired - b.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = b.homing * dt;
        b.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));
        b.vx = Math.cos(b.angle) * b.speed;
        b.vy = Math.sin(b.angle) * b.speed;
      }
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // Arena wall bounce or cull (Sawtooth Disc clears hit-lock & ramps damage/speed on bounce!)
    let bounced = false;
    if (b.x < 4 || b.x > WORLD_W - 4) {
      if (b.bounces > 0) {
        b.bounces -= 1;
        b.vx = -b.vx;
        b.x = Math.max(5, Math.min(WORLD_W - 5, b.x));
        b.angle = Math.atan2(b.vy, b.vx);
        bounced = true;
      } else {
        releasePlayerBullet(world, b);
        continue;
      }
    }
    if (b.y < 4 || b.y > WORLD_H - 4) {
      if (b.bounces > 0) {
        b.bounces -= 1;
        b.vy = -b.vy;
        b.y = Math.max(5, Math.min(WORLD_H - 5, b.y));
        b.angle = Math.atan2(b.vy, b.vx);
        bounced = true;
      } else {
        releasePlayerBullet(world, b);
        continue;
      }
    }

    if (bounced) {
      if (b.bounceDamageRamp > 0 && b.maxBounceStacks > 0) {
        b.lastHitEnemyId = -1; // Can slice back through the same boss/target!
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
    }

    // Spatial hash collision lookup (O(1) cell lookup!)
    const col = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(b.x / CELL_SIZE)));
    const row = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(b.y / CELL_SIZE)));
    const cell = world.enemyGrid[row * GRID_COLS + col];

    let consumed = false;
    for (let c = 0; c < cell.length; c += 1) {
      const e = cell[c];
      if (e.hp <= 0 || e.id === b.lastHitEnemyId) continue;

      const dx = b.x - e.x;
      const dy = b.y - e.y;
      const rr = b.radius + e.radius;
      if (dx * dx + dy * dy <= rr * rr) {
        b.lastHitEnemyId = e.id;
        applyBulletHit(world, b, e, onEnemyDeath);

        if (b.pierce > 0) {
          b.pierce -= 1;
        } else {
          consumed = true;
          break;
        }
      }
    }

    // Flak Canister proximity airburst when grazing near an enemy without direct contact
    if (!consumed && !b.isShrapnel && b.proximityRadius > 0 && b.age > 0.08) {
      for (let eIdx = 0; eIdx < world.enemies.length; eIdx += 1) {
        const e = world.enemies[eIdx];
        if (e.hp <= 0 || e.id === b.lastHitEnemyId) continue;
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const pr = b.proximityRadius + e.radius;
        if (dx * dx + dy * dy <= pr * pr) {
          detonateFlakAirburst(world, b, -1, false, onEnemyDeath);
          if (b.triggers.length > 0) {
            for (const trig of b.triggers) {
              if (trig.event === 'onHit') {
                fireTriggerPayload(world, trig, b.x, b.y, b.angle, -1);
              }
            }
          }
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
 * Advances lingering Napalm fire zones and target-sticking Flare Ignite DoTs.
 * Enforces the dampened overlap formula per enemy: 100% strongest + 30% 2nd + 15% 3rd (capped at 1.45×).
 */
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
    if (z.age >= z.duration) {
      z.active = false;
      continue;
    }
    anyActiveZone = true;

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

  for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
    const e = world.enemies[i];
    if (e.hp <= 0) continue;

    // 1. Incendiary Flare target-sticking Ignite ticks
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
        const burnDmg = Math.max(1, Math.round(e.igniteDps * NAPALM_TICK_INTERVAL));
        e.hp -= burnDmg;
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

    // 2. Napalm Lingering Fire Zone ticks with dampened overlap (100% + 30% + 15%, cap 1.45×)
    if (anyActiveZone) {
      e.napalmTickAccum += dt;
      if (e.napalmTickAccum >= NAPALM_TICK_INTERVAL) {
        e.napalmTickAccum -= NAPALM_TICK_INTERVAL;
        let top1 = 0;
        let top2 = 0;
        let top3 = 0;

        for (let zi = 0; zi < MAX_FIRE_ZONES; zi += 1) {
          const z = world.fireZones[zi];
          if (!z.active) continue;
          const dx = e.x - z.x;
          const dy = e.y - z.y;
          const hitR = z.radius + e.radius * 0.6;
          if (dx * dx + dy * dy <= hitR * hitR) {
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
          const effectiveDps = Math.min(
            top1 * NAPALM_OVERLAP_CAP,
            top1 + top2 * 0.3 + top3 * 0.15
          );
          const zoneDmg = Math.max(1, Math.round(effectiveDps * NAPALM_TICK_INTERVAL));
          e.hp -= zoneDmg;
          e.hitFlash = Math.max(e.hitFlash, 0.035);
          if (e.hp <= 0) {
            onEnemyDeath(e);
          }
        }
      }
    }
  }
}
