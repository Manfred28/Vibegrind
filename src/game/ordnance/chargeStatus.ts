/**
 * Lightning Charge / Discharge and Static Coil arcs.
 */
import {
  EnemyUnit,
  EngineWorldState,
  spawnArcBolt,
  spawnBlastRing,
  spawnExplosionParticles,
} from '../engineState';
import type { ProjectileArchetype } from '../types';
import { dealEnemyDamage } from './enemyDamage';

export const CHARGE_MAX_STACKS = 3;

export const CHARGE_DURATION_SEC = 4.0;

export const DISCHARGE_RADIUS_PX = 180;

export const DISCHARGE_DAMAGE_MULT = 0.35;

/**
 * Lightning Charge status: stacks up to 3 (4s decay).
 * Any crit from any source on a Charged enemy triggers Discharge (crit spread).
 */
export function applyChargeStatus(
  world: EngineWorldState,
  enemy: EnemyUnit,
  stacksToAdd: number
): void {
  if (stacksToAdd <= 0 || enemy.hp <= 0) return;
  const prev = enemy.chargeStacks ?? 0;
  enemy.chargeStacks = Math.min(CHARGE_MAX_STACKS, prev + stacksToAdd);
  enemy.chargeTimer = CHARGE_DURATION_SEC;
  world.metrics.statusAppsTotal += 1;
}

/**
 * Lightning Discharge: triggered on any non-secondary crit against a Charged enemy.
 * Arcs to up to `chargeStacks` nearby living enemies within 180px for 35% of the crit damage each,
 * then consumes all Charge stacks. Secondary damage (ORD-R12): never crits, never applies Charge,
 * never fires triggers.
 */
export function triggerChargeDischarge(
  world: EngineWorldState,
  sourceEnemy: EnemyUnit,
  critDamage: number,
  sourceArchetype: ProjectileArchetype,
  depth: number,
  overcharged: boolean,
  onEnemyDeath?: (e: EnemyUnit) => void
): number {
  const stacks = sourceEnemy.chargeStacks ?? 0;
  if (stacks <= 0 || (sourceEnemy.chargeTimer ?? 0) <= 0 || critDamage <= 0) return 0;

  sourceEnemy.chargeStacks = 0;
  sourceEnemy.chargeTimer = 0;

  const maxTargets = Math.min(CHARGE_MAX_STACKS, stacks);
  const candidates: Array<{ enemy: EnemyUnit; dist2: number }> = [];
  for (let i = 0; i < world.enemies.length; i += 1) {
    const other = world.enemies[i];
    if (!other || other.id === sourceEnemy.id || other.hp <= 0) continue;
    const dx = other.x - sourceEnemy.x;
    const dy = other.y - sourceEnemy.y;
    const r = DISCHARGE_RADIUS_PX + other.radius * 0.5;
    const d2 = dx * dx + dy * dy;
    if (d2 <= r * r) {
      candidates.push({ enemy: other, dist2: d2 });
    }
  }
  if (candidates.length === 0) return 0;

  candidates.sort((a, b) => a.dist2 - b.dist2);
  const dischargeDmg = Math.max(2, Math.round(critDamage * DISCHARGE_DAMAGE_MULT));
  let hitCount = 0;

  for (let i = 0; i < candidates.length && hitCount < maxTargets; i += 1) {
    const target = candidates[i].enemy;
    if (target.hp <= 0) continue;
    hitCount += 1;
    dealEnemyDamage(world, target, dischargeDmg, sourceArchetype, depth, 'secondary', false);
    target.hitFlash = Math.max(target.hitFlash, 0.1);
    spawnArcBolt(world, sourceEnemy.x, sourceEnemy.y, target.x, target.y, overcharged);
    spawnExplosionParticles(world, target.x, target.y, '#7DD3FC', 4);
    if (target.hp <= 0 && onEnemyDeath) {
      onEnemyDeath(target);
    }
  }

  if (hitCount > 0) {
    spawnBlastRing(
      world,
      sourceEnemy.x,
      sourceEnemy.y,
      Math.max(28, sourceEnemy.radius + 14),
      overcharged ? '#6EE7B7' : '#38BDF8',
      true
    );
  }
  return hitCount;
}

export function triggerStaticCoilArcs(
  world: EngineWorldState,
  originEnemy: EnemyUnit,
  baseDmg: number,
  jumps: number,
  range: number,
  dmgMult: number,
  archetype: ProjectileArchetype,
  depth: number,
  overcharged: boolean,
  onEnemyDeath?: (e: EnemyUnit) => void
): void {
  if (jumps <= 0 || range <= 0 || dmgMult <= 0) return;
  const visited = new Set<number>([originEnemy.id]);
  let fromX = originEnemy.x;
  let fromY = originEnemy.y;
  const range2 = range * range;
  let arcDmg = Math.max(2, Math.round(baseDmg * dmgMult));

  for (let j = 0; j < jumps; j += 1) {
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
    const sunderAmp = best.sunderTimer > 0 ? 1 + best.sunderBonus : 1;
    dealEnemyDamage(
      world,
      best,
      Math.max(2, Math.round(arcDmg * sunderAmp)),
      archetype,
      depth,
      'secondary',
      false
    );
    best.hitFlash = Math.max(best.hitFlash, 0.06);
    spawnArcBolt(world, fromX, fromY, best.x, best.y, overcharged);
    spawnExplosionParticles(world, best.x, best.y, '#7DD3FC', 3);
    fromX = best.x;
    fromY = best.y;
    arcDmg = Math.max(2, Math.round(arcDmg * 0.8));
    if (best.hp <= 0 && onEnemyDeath) {
      onEnemyDeath(best);
    }
  }
}
