/**
 * Ball Lightning zap pulses and expiry re-aims.
 */
import { soundEngine } from '../audio';
import {
  EnemyUnit,
  EngineWorldState,
  PlayerBullet,
  WORLD_H,
  WORLD_W,
  findNearestEnemy,
  spawnArcBolt,
  spawnExplosionParticles,
  spawnParticle,
} from '../engineState';
import { fireBounceTriggers, triggerBulletOnKill } from './bulletTriggers';
import { applyChargeStatus, triggerChargeDischarge, triggerStaticCoilArcs } from './chargeStatus';
import { applyCorrosiveStatus } from './corrosiveStatus';
import { applyRimeAndShatter } from './cryoStatus';
import { fireTriggerPayload } from './emitCast';
import { applyConcussiveVulnBonus, dealEnemyDamage, shouldFireTriggerOnEnemy } from './enemyDamage';

/** ORD-R10: the Bounce modifier re-aims the orb at expiry instead of bouncing it off walls. */
export function reaimBallLightning(
  world: EngineWorldState,
  b: PlayerBullet,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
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
}

/** Ball Lightning periodic zap pulse (every 0.30s -> up to ballZapTargets within ballZapRange for 0.45x; can crit & apply Charge) */
export function tickBallLightning(
  world: EngineWorldState,
  b: PlayerBullet,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  if (b.ballZapInterval > 0) {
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
}
