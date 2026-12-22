/**
 * Turns a compiled `CastNode` into live ordnance.
 *
 * Trigger payloads are casts themselves, so this module, the emitters and `cryoStatus` import each
 * other; `MAX_CHAIN_DEPTH` ends the recursion. Keep module-level code here free of calls.
 */
import { soundEngine } from '../audio';
import { MAX_CHAIN_DEPTH } from '../chainCompiler';
import { EnemyUnit, EngineWorldState } from '../engineState';
import type { CastNode, TriggerBinding } from '../types';
import type { EmitCastOptions, ResolvedCast } from './castTypes';
import { emitBeams } from './emitBeam';
import { emitBullets } from './emitBullets';
import { emitSirenDrops } from './emitSiren';

export function emitCastNode(
  world: EngineWorldState,
  node: CastNode,
  originX: number,
  originY: number,
  baseAngle: number,
  spreadScale: number,
  ignoreEnemyId: number,
  onEnemyDeath?: (e: EnemyUnit) => void,
  options?: EmitCastOptions
): void {
  if (node.depth > MAX_CHAIN_DEPTH) return;

  let resolvedRootShotId = options?.rootShotId ?? 0;
  if (node.depth === 0 && !resolvedRootShotId && !options?.isGhost && !options?.skipRippleQueue) {
    resolvedRootShotId = world.nextRootShotId++;
    world.metrics.rootShotsFired += 1;
    world.metrics.childVolleysByRootShot.set(resolvedRootShotId, 0);
  } else if (node.depth > 0 && resolvedRootShotId > 0) {
    world.metrics.childVolleysByRootShot.set(
      resolvedRootShotId,
      (world.metrics.childVolleysByRootShot.get(resolvedRootShotId) ?? 0) + 1
    );
  }

  // Resolve Anchor Brace (scales with stillness).
  const anchorDmgAdd =
    node.anchorDamageBonus > 0
      ? node.anchorDamageBonus * Math.max(0, Math.min(1, world.player.stillnessRatio))
      : 0;
  const damageScale = options?.damageScale ?? 1;
  const conditionalDmgMult = (1 + anchorDmgAdd) * damageScale;
  const resolvedCritChance = Math.min(0.92, node.critChance);
  const apexCritMultBonus =
    world.castPlan?.weaponMythicAspectId === 'apex_capacitor' &&
    world.apexCapacitorSurgeTimer > 0
      ? 0.18
      : 0;
  const effectiveCritMult = node.critMult + apexCritMultBonus;
  const effectiveTriggers = options?.suppressTriggers ? [] : node.triggers;
  const refractorActive =
    world.defenseProfile.hasCathedralRefractor &&
    world.player.maxShield > 0 &&
    world.player.shield / world.player.maxShield >= 0.6;
  const resolvedArmorShred =
    node.armorShredMult +
    (refractorActive ? world.defenseProfile.cathedralRefractorArmorShredAdd || 0 : 0);
  const effectiveSpreadScale = spreadScale;

  let requested = options?.singleShotOnly ? 1 : Math.max(1, node.count);
  // Ripple-Feed Twin (Mythic): fires sequential straight twin stream (0.07s stagger, zero auto-tracking)
  if (
    !options?.skipRippleQueue &&
    !options?.singleShotOnly &&
    node.rippleStaggerSec > 0 &&
    requested >= 2 &&
    node.pattern !== 'ring' &&
    node.pattern !== 'wingtip' &&
    world.delayedMythicCasts.length < 16
  ) {
    requested -= 1;
    world.delayedMythicCasts.push({
      delay: node.rippleStaggerSec,
      node,
      spreadScale,
      damageScale,
      suppressTriggers: Boolean(options?.suppressTriggers),
      isGhost: Boolean(options?.isGhost),
      singleShotOnly: true,
      originOffsetX: 0,
      originOffsetY: 0,
      fixedOrigin: node.depth > 0,
      fixedX: originX,
      fixedY: originY,
      fixedAngle: baseAngle,
    });
  }
  const totalSpreadRad = ((node.spreadDeg * effectiveSpreadScale) * Math.PI) / 180;
  const fanFloorScale = Math.max(0.28, Math.min(1, node.spreadMult || 1));

  const cast: ResolvedCast = {
    node,
    originX,
    originY,
    baseAngle,
    ignoreEnemyId,
    onEnemyDeath,
    requested,
    totalSpreadRad,
    fanFloorScale,
    conditionalDmgMult,
    resolvedCritChance,
    effectiveCritMult,
    effectiveTriggers,
    resolvedArmorShred,
    resolvedRootShotId,
    isGhost: Boolean(options?.isGhost),
  };
  if (node.projectileType === 'beam') {
    emitBeams(world, cast);
  } else if (node.projectileType === 'siren') {
    emitSirenDrops(world, cast);
  } else {
    emitBullets(world, cast);
  }
}

export function fireTriggerPayload(
  world: EngineWorldState,
  trig: TriggerBinding,
  x: number,
  y: number,
  angle: number,
  ignoreEnemyId: number,
  onEnemyDeath: ((e: EnemyUnit) => void) | undefined,
  rootShotId = 0
): void {
  emitCastNode(
    world,
    trig.payload,
    x,
    y,
    angle,
    1.0,
    ignoreEnemyId,
    onEnemyDeath,
    rootShotId > 0 ? { rootShotId } : undefined
  );
  soundEngine.playTriggerCascade(trig.payload.depth);
}

/**
 * Ticks Mythic delayed casts (Ripple-Feed sequential twin shots & Twin-Echo ghost volleys)
 * plus Apex Capacitor Overcharge surge timer.
 */
export function updateDelayedMythicCasts(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath?: (e: EnemyUnit) => void
): void {
  if (world.apexCapacitorSurgeTimer > 0) {
    world.apexCapacitorSurgeTimer = Math.max(0, world.apexCapacitorSurgeTimer - dt);
  }
  if (world.delayedMythicCasts.length === 0) return;

  for (let i = world.delayedMythicCasts.length - 1; i >= 0; i -= 1) {
    const entry = world.delayedMythicCasts[i];
    entry.delay -= dt;
    if (entry.delay > 0) continue;
    world.delayedMythicCasts.splice(i, 1);

    const p = world.player;
    const originX = entry.fixedOrigin
      ? (entry.fixedX ?? p.x)
      : p.x + Math.cos(p.aimAngle) * 20 + entry.originOffsetX;
    const originY = entry.fixedOrigin
      ? (entry.fixedY ?? p.y)
      : p.y + Math.sin(p.aimAngle) * 20 + entry.originOffsetY;
    const aimAngle = entry.fixedOrigin ? (entry.fixedAngle ?? p.aimAngle) : p.aimAngle;

    emitCastNode(
      world,
      entry.node,
      originX,
      originY,
      aimAngle,
      entry.spreadScale,
      -1,
      onEnemyDeath,
      {
        damageScale: entry.damageScale,
        suppressTriggers: entry.suppressTriggers,
        isGhost: entry.isGhost,
        singleShotOnly: entry.singleShotOnly,
        skipRippleQueue: true,
      }
    );
  }
}
