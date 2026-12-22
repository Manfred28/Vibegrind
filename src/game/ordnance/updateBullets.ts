/**
 * Per-tick player bullet loop.
 */
import {
  EnemyUnit,
  EngineWorldState,
  PLAYER_BULLET_CAP,
  PlayerBullet,
  findNearestEnemy,
  spawnExplosionParticles,
} from '../engineState';
import { reaimBallLightning, tickBallLightning } from './ballLightning';
import {
  hitOverlappingEnemies,
  resolveArenaWalls,
  tryFlakProximityBurst,
  tryMineProximityBlast,
} from './bulletCollisions';
import {
  applyBulletHoming,
  moveBullet,
  resolveBulletFlightKind,
  steerBullet,
} from './bulletFlight';
import { spawnBulletFlightSparks } from './bulletFlightSparks';
import { BULLET_FUSE_HANDLERS, resolveBulletFuseKind } from './bulletFuses';
import { releasePlayerBullet } from './bulletPool';
import { fireExpireTriggers, tickBulletPulseTriggers, triggerBulletOnKill } from './bulletTriggers';
import { clearEnemyBulletsWithChaff } from './chaff';
import { updateSirenDrops } from './sirenDrops';

/** Fuse end: a Ball Lightning with re-aims left lives on, everything else detonates and is released. */
function expireBullet(
  world: EngineWorldState,
  b: PlayerBullet,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  if (b.projectileType === 'ball_lightning' && b.ballReaimBounces > 0) {
    reaimBallLightning(world, b, onEnemyDeath);
    return;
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
      expireBullet(world, b, onEnemyDeath);
      continue;
    }

    const kind = resolveBulletFlightKind(b);
    if (!steerBullet(world, b, kind, dt, onEnemyDeath)) continue;

    // Ensure special-flight projectiles (Glaive, Mine, Pincer, Spire, Bellows, Wasp) still ignite Delayed Afterburner damage bonus
    if (b.afterburnerDelay > 0 && !b.afterburnerIgnited && b.age >= b.afterburnerDelay) {
      b.afterburnerIgnited = true;
      b.damage = Math.max(2, Math.round(b.baseDamage * (1 + b.afterburnerDamageBonus)));
      spawnExplosionParticles(world, b.x, b.y, '#FB923C', 5);
    }

    // Check rhythmic Pulse Relay (onTimer) triggers mid-flight (up to maxPulses per shot)
    tickBulletPulseTriggers(world, b, dt, onEnemyDeath, 26, true);

    applyBulletHoming(world, b, kind, dt);
    moveBullet(b, kind, dt);
    clearEnemyBulletsWithChaff(world, b);
    spawnBulletFlightSparks(world, b, dt);
    if (kind === 'ball') tickBallLightning(world, b, dt, onEnemyDeath);
    if (!resolveArenaWalls(world, b, kind, onEnemyDeath)) continue;

    const consumed =
      hitOverlappingEnemies(world, b, kind, onEnemyDeath) ||
      tryMineProximityBlast(world, b, onEnemyDeath) ||
      tryFlakProximityBurst(world, b, onEnemyDeath);
    if (consumed) {
      releasePlayerBullet(world, b);
    }
  }
}
