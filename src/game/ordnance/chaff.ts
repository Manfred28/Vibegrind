/**
 * Propwash Chaff: the only player ordnance allowed to remove enemy bullets (`ORD-R2`).
 */
import { EngineWorldState, PlayerBullet, spawnParticle } from '../engineState';

/** Propwash Chaff Wave: chance-based clearing of standard enemy projectiles (diluted by multishot/triggers, capped at 6/sec globally) */
export function clearEnemyBulletsWithChaff(world: EngineWorldState, b: PlayerBullet): void {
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
}
