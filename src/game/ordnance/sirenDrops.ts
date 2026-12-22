/**
 * Dive-Siren sky-drop countdown and impact.
 */
import { soundEngine } from '../audio';
import {
  EnemyUnit,
  EngineWorldState,
  MAX_SIREN_DROPS,
  findNearestEnemy,
  spawnBlastRing,
  spawnExplosionParticles,
} from '../engineState';
import { applyChargeStatus, triggerChargeDischarge, triggerStaticCoilArcs } from './chargeStatus';
import { applyCorrosiveStatus } from './corrosiveStatus';
import { applyRimeAndShatter } from './cryoStatus';
import { fireTriggerPayload } from './emitCast';
import { applyConcussiveVulnBonus, dealEnemyDamage, shouldFireTriggerOnEnemy } from './enemyDamage';

export function updateSirenDrops(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  for (let i = 0; i < MAX_SIREN_DROPS; i += 1) {
    const sd = world.sirenDrops[i];
    if (!sd.active) continue;
    sd.age += dt;
    if (sd.age < sd.delay) continue;

    sd.active = false;
    let triggerEmitted = false;
    let killsTriggered = 0;

    const sirenTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
    for (let ei = sirenTargets.length - 1; ei >= 0; ei -= 1) {
      const e = sirenTargets[ei];
      if (!e || e.hp <= 0) continue;
      const dx = e.x - sd.targetX;
      const dy = e.y - sd.targetY;
      const effR = sd.radius + e.radius * 0.45;
      if (dx * dx + dy * dy > effR * effR) continue;

      let hitDmg = sd.damage;
      let isCrit = false;
      if (sd.critChance > 0 && Math.random() < sd.critChance) {
        isCrit = true;
        hitDmg = Math.round(hitDmg * sd.critMult);
        soundEngine.playCritPing();
      }
      if (sd.burningBonusMult > 0 && (e.igniteTimer > 0 || e.scorchedTimer > 0)) {
        hitDmg = Math.round(hitDmg * (1 + sd.burningBonusMult));
      }
      if (e.sunderTimer > 0 && e.sunderBonus > 0) {
        hitDmg = Math.round(hitDmg * (1 + e.sunderBonus));
      }
      hitDmg = applyConcussiveVulnBonus(e, hitDmg, sd.concussiveVulnBonus);
      const armorBonusMult = sd.armorShredMult > 0 ? 1 + sd.armorShredMult : 1;

      dealEnemyDamage(world, e, hitDmg, 'siren', sd.depth, 'direct', true, armorBonusMult);
      e.hitFlash = isCrit ? 0.12 : 0.09;

      if (sd.igniteDpsMult > 0 && sd.igniteDuration > 0 && e.hp > 0) {
        const dotThermalMult = sd.burningBonusMult > 0 ? 1 + sd.burningBonusMult * 0.65 : 1;
        e.igniteDps = Math.max(e.igniteDps, hitDmg * sd.igniteDpsMult * dotThermalMult);
        e.igniteTimer = Math.max(e.igniteTimer, sd.igniteDuration);
      }

      if (sd.chargeOnHit > 0 && e.hp > 0) {
        applyChargeStatus(world, e, sd.chargeOnHit);
      }
      if (isCrit && e.hp > 0) {
        triggerChargeDischarge(world, e, hitDmg, 'siren', sd.depth, sd.overcharged, onEnemyDeath);
      }

      // Cryo Chill & Corrosive support application on Dive-Siren Shell
      applyRimeAndShatter(
        world,
        e,
        hitDmg,
        isCrit,
        sd.rimeStacksOnHit,
        sd.shatterBonusMult,
        sd.shatterSplintersAdd,
        false,
        1,
        'siren',
        sd.depth,
        sd.triggers,
        sd.angle,
        onEnemyDeath,
        sd.rootShotId
      );
      if (sd.corrosiveStacksOnHit > 0 && e.hp > 0) {
        applyCorrosiveStatus(
          world,
          e,
          hitDmg,
          sd.corrosiveStacksOnHit,
          sd.corrosiveDpsMult,
          sd.corrosiveTickSpeedMult,
          sd.corrosiveBoilMult,
          'siren',
          sd.depth,
          onEnemyDeath
        );
      }

      if (sd.staticChainJumps > 0) {
        triggerStaticCoilArcs(
          world,
          e,
          hitDmg,
          sd.staticChainJumps,
          sd.staticChainRange,
          sd.staticChainDamageMult,
          'siren',
          sd.depth,
          sd.overcharged,
          onEnemyDeath
        );
      }

      if (!triggerEmitted && sd.triggers.length > 0 && shouldFireTriggerOnEnemy(world, e)) {
        triggerEmitted = true;
        const aimA = Math.atan2(e.y - sd.targetY, e.x - sd.targetX) || sd.angle;
        for (const trig of sd.triggers) {
          if (trig.event === 'onHit') {
            fireTriggerPayload(world, trig, sd.targetX, sd.targetY, aimA, -1, onEnemyDeath, sd.rootShotId);
          } else if (trig.event === 'onCrit' && isCrit) {
            fireTriggerPayload(world, trig, sd.targetX, sd.targetY, aimA, -1, onEnemyDeath, sd.rootShotId);
          }
        }
      }

      if (e.hp <= 0) {
        if (killsTriggered < 2 && sd.triggers.length > 0 && shouldFireTriggerOnEnemy(world, e)) {
          killsTriggered += 1;
          for (const trig of sd.triggers) {
            if (trig.event === 'onKill') {
              const nextT = findNearestEnemy(world, e.x, e.y, e.id);
              const killAim = nextT ? Math.atan2(nextT.y - e.y, nextT.x - e.x) : sd.angle;
              fireTriggerPayload(world, trig, e.x, e.y, killAim, e.id, onEnemyDeath, sd.rootShotId);
            }
          }
        }
        onEnemyDeath(e);
      }
    }

    if (sd.triggers.length > 0) {
      for (const trig of sd.triggers) {
        if (trig.event === 'onExpire') {
          fireTriggerPayload(world, trig, sd.targetX, sd.targetY, sd.angle, -1, onEnemyDeath, sd.rootShotId);
        }
      }
    }
    sd.triggers = [];

    spawnBlastRing(world, sd.targetX, sd.targetY, sd.radius, '#FB923C', true, 'siren');
    spawnExplosionParticles(world, sd.targetX, sd.targetY, '#F5B041', 14);
    soundEngine.playAirburstPop();
  }
}
