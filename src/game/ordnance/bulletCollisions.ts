/**
 * Arena walls, enemy overlap and proximity fuses.
 */
import { soundEngine } from '../audio';
import {
  CELL_SIZE,
  EnemyUnit,
  EngineWorldState,
  GRID_COLS,
  GRID_ROWS,
  PlayerBullet,
  spawnExplosionParticles,
} from '../engineState';
import type { BulletFlightKind } from './bulletFlight';
import { applyBulletHit } from './bulletHit';
import { isTargetOnRehitIcd, recordTargetRehitIcd, releasePlayerBullet } from './bulletPool';
import { fireBounceTriggers, fireExpireTriggers, triggerBulletOnKill } from './bulletTriggers';
import { applyCorrosiveStatus } from './corrosiveStatus';
import { applyRimeAndShatter } from './cryoStatus';
import { detonateFlakAirburst, detonateSkyMine } from './detonations';
import { fireTriggerPayload } from './emitCast';
import { dealEnemyDamage, shouldFireTriggerOnEnemy } from './enemyDamage';

/** Bounces, reverses or culls a bullet at the arena edge. Returns false when it was culled. */
export function resolveArenaWalls(
  world: EngineWorldState,
  b: PlayerBullet,
  kind: BulletFlightKind,
  onEnemyDeath: (e: EnemyUnit) => void
): boolean {
  const isOrbiting = kind === 'orbiting';
  const isGlacialPincer = kind === 'pincer';
  const isCryoSpire = kind === 'spire';
  const isBallLightning = kind === 'ball';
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
      return false;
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
        return false;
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
        return false;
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
  return true;
}

/** Applies direct hits. Returns true when the bullet is spent. */
export function hitOverlappingEnemies(
  world: EngineWorldState,
  b: PlayerBullet,
  kind: BulletFlightKind,
  onEnemyDeath: (e: EnemyUnit) => void
): boolean {
  const isOrbiting = kind === 'orbiting';
  const isGlacialPincer = kind === 'pincer';
  const isCryoSpire = kind === 'spire';
  const isBallLightning = kind === 'ball';
  let consumed = false;

  if (b.chaffClearCap > 0 || b.bellowsMaxRadius > 0) {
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

  return consumed;
}

/** Clockwork Sky-Mine proximity sensor detonation once armed */
export function tryMineProximityBlast(
  world: EngineWorldState,
  b: PlayerBullet,
  onEnemyDeath: (e: EnemyUnit) => void
): boolean {
  if (!b.isShrapnel && b.mineArmed && b.mineTriggerRadius > 0) {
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
        return true;
      }
    }
  }
  return false;
}

/** Flak Canister proximity airburst when grazing near an enemy without direct contact (only when no pierce remains) */
export function tryFlakProximityBurst(
  world: EngineWorldState,
  b: PlayerBullet,
  onEnemyDeath: (e: EnemyUnit) => void
): boolean {
  if (!b.isShrapnel && b.pierce <= 0 && b.proximityRadius > 0 && b.age > 0.08) {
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
        return true;
      }
    }
  }
  return false;
}
