/**
 * Hitscan beam emitter.
 */
import { soundEngine } from '../audio';
import {
  EnemyUnit,
  EngineWorldState,
  WORLD_H,
  WORLD_W,
  findNearestEnemy,
  spawnExplosionParticles,
  spawnPlayerBeam,
} from '../engineState';
import { isActBossKind } from '../radioChatter';
import type { ResolvedCast } from './castTypes';
import { applyChargeStatus, triggerChargeDischarge, triggerStaticCoilArcs } from './chargeStatus';
import { applyCorrosiveStatus } from './corrosiveStatus';
import { applyRimeAndShatter } from './cryoStatus';
import { fireTriggerPayload } from './emitCast';
import { applyConcussiveVulnBonus, dealEnemyDamage, shouldFireTriggerOnEnemy } from './enemyDamage';

function pointToSegmentDistSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 <= 0.0001) {
    const ox = px - x1;
    const oy = py - y1;
    return ox * ox + oy * oy;
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  const ox = px - cx;
  const oy = py - cy;
  return ox * ox + oy * oy;
}

interface BeamPath {
  /** Vertices, one per wall bounce. */
  ptsX: number[];
  ptsY: number[];
  endAim: number;
}

/** Carbon-Arc Searchlight: hitscan beams that reflect off the arena edge. */
export function emitBeams(world: EngineWorldState, cast: ResolvedCast): void {
  const {
    node,
    originX,
    originY,
    baseAngle,
    requested,
    totalSpreadRad,
    fanFloorScale,
    conditionalDmgMult,
  } = cast;
  const beamCount = Math.min(requested, 8);
  const compressionMult =
    requested > beamCount ? (requested / beamCount) * (1 + (world.castPlan?.overchargeBonus ?? 0.1)) : 1;
  if (compressionMult > 1.01 && world.castPlan?.weaponMythicAspectId === 'apex_capacitor') {
    world.apexCapacitorSurgeTimer = 1.5;
  }
  const beamBaseDmg = Math.max(
    2,
    Math.round(node.damage * conditionalDmgMult * compressionMult)
  );
  const maxLen = Math.max(240, node.beamRange || 940);
  const halfWidth = Math.max(5, (node.beamWidth || 14) * 0.5);
  const maxBounces = Math.max(0, Math.min(3, node.bounces));
  const maxHitsPerBeam = Math.max(1, node.pierce + 1);

  const beamPerpX = -Math.sin(baseAngle);
  const beamPerpY = Math.cos(baseAngle);
  const beamWingSpan =
    node.pattern === 'wingtip' && node.wingtipSpanPx > 0
      ? node.wingtipSpanPx * (node.depth >= 1 ? 0.6 : 1)
      : 0;
  const beamConvergeRad = ((node.wingtipConvergeDeg || 0) * Math.PI) / 180;

  for (let i = 0; i < beamCount; i += 1) {
    let angle = baseAngle;
    let startX = originX;
    let startY = originY;
    if (node.pattern === 'ring' && beamCount > 1) {
      angle = baseAngle + (i / beamCount) * Math.PI * 2;
    } else if (node.pattern === 'wingtip' && beamCount > 1 && beamWingSpan > 0) {
      const side = (i / (beamCount - 1)) * 2 - 1; // -1 left wingtip -> +1 right wingtip
      startX = Math.max(12, Math.min(WORLD_W - 12, originX + beamPerpX * side * beamWingSpan));
      startY = Math.max(12, Math.min(WORLD_H - 12, originY + beamPerpY * side * beamWingSpan));
      angle = baseAngle - side * beamConvergeRad;
      if (totalSpreadRad > 0) {
        angle += (Math.random() - 0.5) * totalSpreadRad * 0.45;
      }
    } else if (beamCount > 1) {
      const fanSpan = Math.max(
        totalSpreadRad,
        0.16 * fanFloorScale * Math.min(beamCount - 1, 4)
      );
      const t = i / (beamCount - 1) - 0.5;
      angle = baseAngle + t * fanSpan;
    } else if (totalSpreadRad > 0) {
      angle = baseAngle + (Math.random() - 0.5) * totalSpreadRad;
    }

    world.stageShotsByProjectile.beam = (world.stageShotsByProjectile.beam ?? 0) + 1;

    const path = traceBeamPath(world, cast, startX, startY, angle, maxLen, maxBounces);
    spawnPlayerBeam(world, path.ptsX, path.ptsY, node.beamWidth || 14, compressionMult > 1.01);
    strikeBeamTargets(world, cast, path, {
      baseDamage: beamBaseDmg,
      halfWidth,
      maxHits: maxHitsPerBeam,
      overcharged: compressionMult > 1.01,
    });
    fireBeamEndTriggers(world, cast, path);
  }
}

/** Walks a beam to its end, bouncing off walls and firing On-Bounce triggers (max 2 per beam). */
function traceBeamPath(
  world: EngineWorldState,
  cast: ResolvedCast,
  startX: number,
  startY: number,
  angle: number,
  maxLen: number,
  maxBounces: number
): BeamPath {
  const { node, onEnemyDeath, resolvedRootShotId } = cast;
  const ptsX: number[] = [startX];
  const ptsY: number[] = [startY];
  let curX = startX;
  let curY = startY;
  let dx = Math.cos(angle);
  let dy = Math.sin(angle);
  let remLen = maxLen;
  let bounceTriggersEmitted = 0;

  for (let seg = 0; seg <= maxBounces && remLen > 8; seg += 1) {
    let tHit = remLen;
    let hitVertical = false;
    let hitHorizontal = false;
    if (dx > 0.0001) {
      const t = (WORLD_W - 6 - curX) / dx;
      if (t > 1 && t < tHit) {
        tHit = t;
        hitVertical = true;
        hitHorizontal = false;
      }
    } else if (dx < -0.0001) {
      const t = (6 - curX) / dx;
      if (t > 1 && t < tHit) {
        tHit = t;
        hitVertical = true;
        hitHorizontal = false;
      }
    }
    if (dy > 0.0001) {
      const t = (WORLD_H - 6 - curY) / dy;
      if (t > 1 && t < tHit) {
        tHit = t;
        hitHorizontal = true;
        hitVertical = false;
      }
    } else if (dy < -0.0001) {
      const t = (6 - curY) / dy;
      if (t > 1 && t < tHit) {
        tHit = t;
        hitHorizontal = true;
        hitVertical = false;
      }
    }

    const nextX = curX + dx * tHit;
    const nextY = curY + dy * tHit;
    ptsX.push(nextX);
    ptsY.push(nextY);
    curX = nextX;
    curY = nextY;
    remLen -= tHit;

    if ((hitVertical || hitHorizontal) && seg < maxBounces) {
      if (hitVertical) dx = -dx;
      if (hitHorizontal) dy = -dy;
      const bounceSparks = Math.max(
        0,
        Math.round(4 * Math.pow(world.playerProjectileOpacity, 1.5))
      );
      if (bounceSparks > 0) {
        spawnExplosionParticles(world, curX, curY, '#FEF08A', bounceSparks);
      }
      if (node.triggers.length > 0 && bounceTriggersEmitted < 2) {
        let firedAnyBounceTrig = false;
        const reflTarget = findNearestEnemy(world, curX, curY, -1);
        const reflAim = reflTarget
          ? Math.atan2(reflTarget.y - curY, reflTarget.x - curX)
          : Math.atan2(dy, dx);
        for (const trig of node.triggers) {
          if (trig.event !== 'onBounce') continue;
          const cap = Math.max(1, trig.maxBounceTriggers ?? 2);
          if (bounceTriggersEmitted >= cap) continue;
          firedAnyBounceTrig = true;
          fireTriggerPayload(
            world,
            trig,
            curX,
            curY,
            reflAim,
            -1,
            onEnemyDeath,
            resolvedRootShotId
          );
        }
        if (firedAnyBounceTrig) {
          bounceTriggersEmitted += 1;
        }
      }
    } else {
      break;
    }
  }

  return { ptsX, ptsY, endAim: Math.atan2(dy, dx) };
}

function rollBeamHitDamage(
  cast: ResolvedCast,
  world: EngineWorldState,
  e: EnemyUnit,
  baseDamage: number,
  prevHits: number,
  hitsDone: number
): { hitDmg: number; isCrit: boolean } {
  const { node, resolvedCritChance, effectiveCritMult } = cast;
  let hitDmg = prevHits > 0 ? Math.max(2, Math.round(baseDamage * 0.55)) : baseDamage;
  if (node.pierceDamageRamp > 0 && hitsDone > 1) {
    const rampBonus = Math.min(
      node.pierceDamageRampMax,
      (hitsDone - 1) * node.pierceDamageRamp
    );
    hitDmg = Math.round(hitDmg * (1 + rampBonus));
  }
  if (
    node.eliteBossBonusMult > 0 &&
    (isActBossKind(e.kind) || e.isMiniboss || e.isElite)
  ) {
    hitDmg = Math.round(hitDmg * (1 + node.eliteBossBonusMult));
  }
  let isCrit = false;
  if (resolvedCritChance > 0 && Math.random() < resolvedCritChance) {
    isCrit = true;
    hitDmg = Math.round(hitDmg * effectiveCritMult);
    soundEngine.playCritPing();
    if (world.castPlan?.weaponMythicAspectId === 'apex_capacitor') {
      world.apexCapacitorCritCounter += 1;
      if (world.apexCapacitorCritCounter >= 8) {
        world.apexCapacitorCritCounter = 0;
        world.apexCapacitorSurgeTimer = 1.5;
      }
    }
  }
  if (node.burningBonusMult > 0 && (e.igniteTimer > 0 || e.scorchedTimer > 0)) {
    hitDmg = Math.round(hitDmg * (1 + node.burningBonusMult));
  }
  if (e.sunderTimer > 0 && e.sunderBonus > 0) {
    hitDmg = Math.round(hitDmg * (1 + e.sunderBonus));
  }
  if ((e.fractureTimer ?? 0) > 0 && (e.fractureBonus ?? 0) > 0) {
    hitDmg = Math.round(hitDmg * (1 + (e.fractureBonus ?? 0)));
  }
  if (
    node.resonantStatusBonusMult > 0 &&
    (e.igniteTimer > 0 ||
      e.scorchedTimer > 0 ||
      e.sunderTimer > 0 ||
      e.armorBrokenTimer > 0 ||
      (e.fractureTimer ?? 0) > 0 ||
      (e.rimeStacks ?? 0) > 0 ||
      (e.corrodedStacks ?? 0) > 0)
  ) {
    hitDmg = Math.round(hitDmg * (1 + node.resonantStatusBonusMult));
  }
  hitDmg = applyConcussiveVulnBonus(e, hitDmg, node.concussiveVulnBonus);
  return { hitDmg, isCrit };
}

function strikeBeamTargets(
  world: EngineWorldState,
  cast: ResolvedCast,
  path: BeamPath,
  beam: { baseDamage: number; halfWidth: number; maxHits: number; overcharged: boolean }
): void {
  const {
    node,
    ignoreEnemyId,
    onEnemyDeath,
    effectiveTriggers,
    resolvedArmorShred,
    resolvedRootShotId,
  } = cast;
  const { ptsX, ptsY } = path;
  const { baseDamage, halfWidth, maxHits, overcharged } = beam;
  // Collect enemies intersected across all segments (reflected bank-shots can re-hit once at 0.55x!)
  const hitCountByEnemy = new Map<number, number>();
  let hitsDone = 0;
  let hitTriggersEmitted = 0;

  for (let s = 0; s < ptsX.length - 1 && hitsDone < maxHits; s += 1) {
    const sx1 = ptsX[s];
    const sy1 = ptsY[s];
    const sx2 = ptsX[s + 1];
    const sy2 = ptsY[s + 1];
    const segHitSet = new Set<number>();
    const candidates: Array<{ enemy: EnemyUnit; dist2: number }> = [];
    for (let ei = 0; ei < world.enemies.length; ei += 1) {
      const e = world.enemies[ei];
      if (e.hp <= 0 || e.id === ignoreEnemyId || segHitSet.has(e.id)) continue;
      const prevHits = hitCountByEnemy.get(e.id) ?? 0;
      if (prevHits >= 2) continue;
      const r = halfWidth + e.radius;
      if (pointToSegmentDistSq(e.x, e.y, sx1, sy1, sx2, sy2) <= r * r) {
        const ox = e.x - sx1;
        const oy = e.y - sy1;
        candidates.push({ enemy: e, dist2: ox * ox + oy * oy });
      }
    }
    candidates.sort((a, b) => a.dist2 - b.dist2);

    for (let c = 0; c < candidates.length && hitsDone < maxHits; c += 1) {
      const e = candidates[c].enemy;
      if (e.hp <= 0) continue;
      const prevHits = hitCountByEnemy.get(e.id) ?? 0;
      segHitSet.add(e.id);
      hitCountByEnemy.set(e.id, prevHits + 1);
      hitsDone += 1;

      const { hitDmg, isCrit } = rollBeamHitDamage(cast, world, e, baseDamage, prevHits, hitsDone);
      const armorBonusMult =
        node.pierce > 0 || resolvedArmorShred > 0
          ? 1 + Math.min(3, node.pierce) * 0.2 + resolvedArmorShred
          : 1;

      dealEnemyDamage(world, e, hitDmg, 'beam', node.depth, 'direct', true, armorBonusMult);
      e.hitFlash = isCrit ? 0.11 : 0.08;
      const beamHitSparks = Math.max(
        1,
        Math.round((isCrit ? 7 : 4) * Math.pow(world.playerProjectileOpacity, 1.4))
      );
      spawnExplosionParticles(world, e.x, e.y, isCrit ? '#FEF08A' : '#FDE68A', beamHitSparks);

      if (node.fractureDuration > 0 && node.fractureBonusMult > 0 && e.hp > 0) {
        e.fractureTimer = Math.max(e.fractureTimer ?? 0, node.fractureDuration);
        e.fractureBonus = Math.max(e.fractureBonus ?? 0, node.fractureBonusMult);
      }

      if (node.igniteDpsMult > 0 && node.igniteDuration > 0 && e.hp > 0) {
        const dotThermalMult = node.burningBonusMult > 0 ? 1 + node.burningBonusMult * 0.65 : 1;
        e.igniteDps = Math.max(e.igniteDps, hitDmg * node.igniteDpsMult * dotThermalMult);
        e.igniteTimer = Math.max(e.igniteTimer, node.igniteDuration);
        world.metrics.statusAppsTotal += 1;
      }

      if (node.chargeOnHit > 0 && e.hp > 0) {
        applyChargeStatus(world, e, node.chargeOnHit);
      }
      if (isCrit && e.hp > 0) {
        triggerChargeDischarge(
          world,
          e,
          hitDmg,
          'beam',
          node.depth,
          overcharged,
          onEnemyDeath
        );
      }

      const beamSegAim = Math.atan2(sy2 - sy1, sx2 - sx1);
      applyRimeAndShatter(
        world,
        e,
        hitDmg,
        isCrit,
        node.rimeStacksOnHit,
        node.shatterBonusMult,
        node.shatterSplintersAdd,
        false,
        1,
        'beam',
        node.depth,
        effectiveTriggers,
        beamSegAim,
        onEnemyDeath,
        resolvedRootShotId
      );
      if (node.corrosiveStacksOnHit > 0 && e.hp > 0) {
        applyCorrosiveStatus(
          world,
          e,
          hitDmg,
          node.corrosiveStacksOnHit,
          node.corrosiveDpsMult,
          node.corrosiveTickSpeedMult,
          node.corrosiveBoilMult,
          'beam',
          node.depth,
          onEnemyDeath
        );
      }

      if (node.staticChainJumps > 0) {
        triggerStaticCoilArcs(
          world,
          e,
          hitDmg,
          node.staticChainJumps,
          node.staticChainRange,
          node.staticChainDamageMult,
          'beam',
          node.depth,
          overcharged,
          onEnemyDeath
        );
      }

      if (
        effectiveTriggers.length > 0 &&
        hitTriggersEmitted < 2 &&
        shouldFireTriggerOnEnemy(world, e)
      ) {
        const segAim = Math.atan2(sy2 - sy1, sx2 - sx1);
        let fired = false;
        for (const trig of effectiveTriggers) {
          if (trig.event === 'onHit') {
            fireTriggerPayload(world, trig, e.x, e.y, segAim, e.id, onEnemyDeath);
            fired = true;
          } else if (trig.event === 'onCrit' && isCrit) {
            fireTriggerPayload(world, trig, e.x, e.y, segAim, e.id, onEnemyDeath);
            fired = true;
          }
        }
        if (fired) hitTriggersEmitted += 1;
      }

      if (e.hp <= 0) {
        if (effectiveTriggers.length > 0 && shouldFireTriggerOnEnemy(world, e)) {
          for (const trig of effectiveTriggers) {
            if (trig.event === 'onKill') {
              const nextT = findNearestEnemy(world, e.x, e.y, e.id);
              const killAim = nextT
                ? Math.atan2(nextT.y - e.y, nextT.x - e.x)
                : Math.atan2(sy2 - sy1, sx2 - sx1);
              fireTriggerPayload(world, trig, e.x, e.y, killAim, e.id, onEnemyDeath);
            }
          }
        }
        if (onEnemyDeath) onEnemyDeath(e);
      }
    }
  }
}

/** Fires On-Expire at the beam endpoint and Pulse Relay (onTimer) once at the first midpoint. */
function fireBeamEndTriggers(world: EngineWorldState, cast: ResolvedCast, path: BeamPath): void {
  const { node, onEnemyDeath } = cast;
  const { ptsX, ptsY, endAim } = path;
  if (node.triggers.length === 0 || ptsX.length < 2) return;
  const endX = ptsX[ptsX.length - 1];
  const endY = ptsY[ptsY.length - 1];
  const midX = (ptsX[0] + ptsX[1]) * 0.5;
  const midY = (ptsY[0] + ptsY[1]) * 0.5;
  const midTarget = findNearestEnemy(world, midX, midY, -1);
  const midAim = midTarget
    ? Math.atan2(midTarget.y - midY, midTarget.x - midX)
    : Math.atan2(ptsY[1] - ptsY[0], ptsX[1] - ptsX[0]);
  for (const trig of node.triggers) {
    if (trig.event === 'onExpire') {
      fireTriggerPayload(world, trig, endX, endY, endAim, -1, onEnemyDeath);
    } else if (trig.event === 'onTimer') {
      fireTriggerPayload(world, trig, midX, midY, midAim, -1, onEnemyDeath);
    }
  }
}
