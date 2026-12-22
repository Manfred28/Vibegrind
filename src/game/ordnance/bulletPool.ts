/**
 * Pooled `PlayerBullet` slots and per-target re-hit cooldowns.
 */
import { EngineWorldState, PLAYER_BULLET_CAP, PlayerBullet } from '../engineState';

/** Per-target re-hit ICD for bouncing/returning projectiles to prevent wall-camp multi-frame hits. */
export const SAW_REHIT_ICD_SEC = 0.22;

export function isTargetOnRehitIcd(b: PlayerBullet, enemyId: number, nowSec: number): boolean {
  for (let i = 0; i < b.rehitCooldownIds.length; i += 1) {
    if (b.rehitCooldownIds[i] === enemyId) {
      return nowSec < b.rehitCooldownUntil[i];
    }
  }
  return false;
}

export function recordTargetRehitIcd(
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

export function acquirePlayerBullet(world: EngineWorldState): PlayerBullet | null {
  for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
    if (!world.playerBullets[i].active) {
      world.activePlayerBulletCount += 1;
      return world.playerBullets[i];
    }
  }
  return null;
}

export function releasePlayerBullet(world: EngineWorldState, b: PlayerBullet): void {
  if (b.active) {
    b.active = false;
    world.activePlayerBulletCount = Math.max(0, world.activePlayerBulletCount - 1);
    if (b.projectileType === 'mine') {
      world.activeMineCount = Math.max(0, world.activeMineCount - 1);
    }
  }
}
