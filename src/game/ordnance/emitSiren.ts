/**
 * Sky-drop artillery emitter.
 */
import {
  EngineWorldState,
  WORLD_H,
  WORLD_W,
  acquireSirenDrop,
  findNearestEnemy,
} from '../engineState';
import type { ResolvedCast } from './castTypes';

/** Dive-Siren Shell: telegraphed sky-drop artillery at the aim point. */
export function emitSirenDrops(world: EngineWorldState, cast: ResolvedCast): void {
  const {
    node,
    originX,
    originY,
    baseAngle,
    ignoreEnemyId,
    requested,
    totalSpreadRad,
    conditionalDmgMult,
    resolvedCritChance,
    effectiveCritMult,
    effectiveTriggers,
    resolvedArmorShred,
    resolvedRootShotId,
  } = cast;
  const dropCount = Math.min(requested, 6);
  const compressionMult =
    requested > dropCount ? (requested / dropCount) * (1 + (world.castPlan?.overchargeBonus ?? 0.1)) : 1;
  const afterburnerMult =
    node.afterburnerDelay > 0 && node.afterburnerDamageBonus > 0
      ? 1 + node.afterburnerDamageBonus
      : 1;
  const dropDmg = Math.max(
    4,
    Math.round(node.damage * conditionalDmgMult * compressionMult * afterburnerMult)
  );
  const baseTarget =
    node.depth === 0 && (world.player.aimTargetX > 0 || world.player.aimTargetY > 0)
      ? { x: world.player.aimTargetX, y: world.player.aimTargetY }
      : (() => {
          const near = findNearestEnemy(world, originX, originY, ignoreEnemyId);
          return near
            ? { x: near.x, y: near.y }
            : {
                x: originX + Math.cos(baseAngle) * 260,
                y: originY + Math.sin(baseAngle) * 260,
              };
        })();

  for (let i = 0; i < dropCount; i += 1) {
    const sd = acquireSirenDrop(world);
    if (!sd) break;
    let tx = baseTarget.x;
    let ty = baseTarget.y;
    if (dropCount > 1) {
      if (node.pattern === 'wingtip' && node.wingtipSpanPx > 0) {
        const side = (i / (dropCount - 1)) * 2 - 1;
        const pX = -Math.sin(baseAngle);
        const pY = Math.cos(baseAngle);
        const bracketR = Math.max(24, node.wingtipSpanPx * 1.15) * Math.max(0.55, node.spreadMult || 1);
        tx += pX * side * bracketR;
        ty += pY * side * bracketR;
      } else {
        const ringA = baseAngle + (i / dropCount) * Math.PI * 2;
        const spreadR = Math.min(86, 36 + dropCount * 9) * Math.max(0.45, node.spreadMult || 1);
        tx += Math.cos(ringA) * spreadR;
        ty += Math.sin(ringA) * spreadR;
      }
    } else if (totalSpreadRad > 0.05) {
      tx += (Math.random() - 0.5) * 38;
      ty += (Math.random() - 0.5) * 38;
    }
    sd.active = true;
    sd.targetX = Math.max(44, Math.min(WORLD_W - 44, tx));
    sd.targetY = Math.max(44, Math.min(WORLD_H - 44, ty));
    sd.age = 0;
    sd.delay = Math.max(0.22, node.sirenDropDelay || 0.44);
    sd.radius = Math.max(54, node.explosionRadius || 82);
    sd.damage = dropDmg;
    sd.critChance = resolvedCritChance;
    sd.critMult = effectiveCritMult;
    sd.armorShredMult = resolvedArmorShred;
    sd.concussiveVulnBonus = node.concussiveVulnBonus;
    sd.burningBonusMult = node.burningBonusMult;
    sd.igniteDpsMult = node.igniteDpsMult;
    sd.igniteDuration = node.igniteDuration;
    sd.staticChainJumps = node.staticChainJumps;
    sd.staticChainRange = node.staticChainRange;
    sd.staticChainDamageMult = node.staticChainDamageMult;
    sd.chargeOnHit = node.chargeOnHit;
    sd.rimeStacksOnHit = node.rimeStacksOnHit;
    sd.shatterBonusMult = node.shatterBonusMult;
    sd.shatterSplintersAdd = node.shatterSplintersAdd;
    sd.corrosiveStacksOnHit = node.corrosiveStacksOnHit;
    sd.corrosiveDpsMult = node.corrosiveDpsMult;
    sd.corrosiveTickSpeedMult = node.corrosiveTickSpeedMult;
    sd.corrosiveBoilMult = node.corrosiveBoilMult;
    sd.overcharged = compressionMult > 1.01;
    if (sd.overcharged && world.castPlan?.weaponMythicAspectId === 'apex_capacitor') {
      world.apexCapacitorSurgeTimer = 1.5;
    }
    sd.depth = node.depth;
    sd.rootShotId = resolvedRootShotId;
    sd.sourceArchetype = 'siren';
    sd.triggers = effectiveTriggers;
    sd.angle = baseAngle;
    world.stageShotsByProjectile.siren = (world.stageShotsByProjectile.siren ?? 0) + 1;
  }
}
