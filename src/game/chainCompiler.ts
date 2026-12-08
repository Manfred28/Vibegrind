import { computeModuleCalibrationLag } from './progression';
import {
  CastNode,
  CastPlan,
  ModuleItem,
  MulticastPattern,
  SlotCalibrationLag,
  TriggerBinding,
  WeaponItem,
} from './types';

export const MAX_CHAIN_DEPTH = 3;
export const BASE_CYCLE_RESET_SEC = 0.03;
const TRIGGER_DRAG_REF_SEC = 0.19;
const TRIGGER_DRAG_RATIO = 0.42;
const TRIGGER_DEPTH_ATTENUATION: Record<number, number> = {
  1: 1.0,
  2: 0.76,
  3: 0.54,
};

interface IndexedModule {
  slotIndex: number;
  module: ModuleItem;
}

interface PendingModifiers {
  additiveDamageBonus: number; // sum of positive +Dmg% bonuses (additive pool)
  damagePenaltyMult: number; // product of <1 multiplicative penalties (e.g. Double Shot 0.84x)
  calibrationDamageMult: number; // Endless Dark outdated-support calibration drag (1.0 in Acts 1-4)
  speedMult: number;
  attackSpeedBonusAdd: number; // additive pool of positive +Attack Speed% bonuses (curved via DR)
  attackSpeedPenaltyMult: number; // product of <1 slow penalties
  cooldownPenaltySum: number; // positive cooldown drag (seconds)
  cooldownReductionSum: number; // positive magnitude of negative cooldownDelta (curved via DR)
  pierceAdd: number;
  bounceAdd: number;
  homingAdd: number;
  homingMaxTurnDeg: number;
  spreadAddDeg: number;
  spreadMult: number;
  critChanceAdd: number;
  critMultAdd: number;
  lifetimeMult: number;
  aoeMult: number;
  burningBonusMultAdd: number;
  armorShredMultAdd: number;
  forkCount: number;
  forkDamageMult: number;
  count: number;
  multicastApplied: number;
  pattern: MulticastPattern;
  slotIndices: number[];
}

function createEmptyModifiers(): PendingModifiers {
  return {
    additiveDamageBonus: 0,
    damagePenaltyMult: 1,
    calibrationDamageMult: 1,
    speedMult: 1,
    attackSpeedBonusAdd: 0,
    attackSpeedPenaltyMult: 1,
    cooldownPenaltySum: 0,
    cooldownReductionSum: 0,
    pierceAdd: 0,
    bounceAdd: 0,
    homingAdd: 0,
    homingMaxTurnDeg: 0,
    spreadAddDeg: 0,
    spreadMult: 1,
    critChanceAdd: 0,
    critMultAdd: 0,
    lifetimeMult: 1,
    aoeMult: 1,
    burningBonusMultAdd: 0,
    armorShredMultAdd: 0,
    forkCount: 0,
    forkDamageMult: 0,
    count: 1,
    multicastApplied: 0,
    pattern: 'single',
    slotIndices: [],
  };
}

/**
 * Diminishing-returns AoE scaling curve specifically for Magneto-Snare Gravity Wells
 * so stacked AoE items meaningfully grow the well without blanketing the arena.
 */
export function applyVortexAoeDiminishingReturns(aoeMult: number): number {
  if (aoeMult <= 1) return aoeMult;
  const extra = aoeMult - 1;
  return 1 + extra / (1 + extra * 0.9);
}

/**
 * Smooth hyperbolic diminishing returns for stacked positive Attack Speed bonuses.
 */
export function applyAttackSpeedDiminishingReturns(bonusSum: number): number {
  if (bonusSum <= 0) return 0;
  return bonusSum / (1 + bonusSum * 0.42);
}

/**
 * Smooth diminishing returns for stacked flat cooldown reductions beyond -45ms.
 */
export function applyCooldownReductionDiminishingReturns(reductionSum: number): number {
  if (reductionSum <= 0.045) return Math.max(0, reductionSum);
  const extra = reductionSum - 0.045;
  return 0.045 + extra / (1 + extra * 8);
}

/**
 * Smooth diminishing returns for stacked Crit Chance bonuses beyond +45%.
 */
export function applyCritChanceDiminishingReturns(critChanceAdd: number): number {
  if (critChanceAdd <= 0.45) return Math.max(0, critChanceAdd);
  const extra = critChanceAdd - 0.45;
  return 0.45 + extra / (1 + extra * 1.6);
}

/**
 * Smooth diminishing returns for stacked Crit Multiplier bonuses beyond +0.55x.
 */
export function applyCritMultDiminishingReturns(critMultAdd: number): number {
  if (critMultAdd <= 0.55) return Math.max(0, critMultAdd);
  const extra = critMultAdd - 0.55;
  return 0.55 + extra / (1 + extra * 1.05);
}

function getWeaponCadenceMult(weapon: WeaponItem): number {
  if (weapon.baseStats.cadenceMult && weapon.baseStats.cadenceMult > 0) {
    return weapon.baseStats.cadenceMult;
  }
  return weapon.baseStats.cooldownMult > 0 ? 1 / weapon.baseStats.cooldownMult : 1;
}

function getProjectileRawFloor(projectileType: CastNode['projectileType']): number {
  if (projectileType === 'napalm') return 0.38;
  if (projectileType === 'vortex') return 0.26;
  if (projectileType === 'mine') return 0.24;
  if (projectileType === 'mortar') return 0.24;
  return 0.09;
}

function isForwardModifierOrMulticast(item: ModuleItem): boolean {
  return (
    (item.kind === 'modifier' || item.kind === 'multicast') &&
    (item.applyDirection ?? 'forward') === 'forward'
  );
}

function isBackwardModifierOrMulticast(item: ModuleItem): boolean {
  return (
    (item.kind === 'modifier' || item.kind === 'multicast') &&
    item.applyDirection === 'backward'
  );
}

function applyModifierToEnvelope(
  env: PendingModifiers,
  item: ModuleItem,
  slotIndex: number,
  referenceIlvl: number,
  slotCalibrationLag: Record<number, SlotCalibrationLag>
): void {
  env.slotIndices.push(slotIndex);

  const { gapIlvl, efficiencyMult } = computeModuleCalibrationLag(item.itemLevel, referenceIlvl);
  if (efficiencyMult < 1) {
    slotCalibrationLag[slotIndex] = { gapIlvl, efficiencyMult, referenceIlvl };
    const slotDrag = Math.max(0.8, 1 - (1 - efficiencyMult) * 0.2);
    env.calibrationDamageMult = Math.max(
      0.62,
      Number((env.calibrationDamageMult * slotDrag).toFixed(4))
    );
  }

  if (item.cooldownDelta < 0) {
    env.cooldownReductionSum += -item.cooldownDelta * efficiencyMult;
  } else if (item.cooldownDelta > 0) {
    env.cooldownPenaltySum += item.cooldownDelta;
  }

  if (item.attackSpeedMult && item.attackSpeedMult > 1) {
    env.attackSpeedBonusAdd += (item.attackSpeedMult - 1) * efficiencyMult;
  } else if (item.attackSpeedMult && item.attackSpeedMult > 0 && item.attackSpeedMult < 1) {
    env.attackSpeedPenaltyMult *= item.attackSpeedMult;
  }

  if (item.damageMult !== undefined) {
    if (item.damageMult >= 1) {
      env.additiveDamageBonus += (item.damageMult - 1) * efficiencyMult;
    } else if (item.damageMult > 0) {
      env.damagePenaltyMult *= item.damageMult;
    }
  }
  if (item.bonusDamageAdd) {
    env.additiveDamageBonus += item.bonusDamageAdd * efficiencyMult;
  }
  if (item.speedMult) env.speedMult *= item.speedMult;
  if (item.pierceAdd) env.pierceAdd += item.pierceAdd;
  if (item.bounceAdd) env.bounceAdd += item.bounceAdd;
  if (item.homingAdd) env.homingAdd += item.homingAdd;
  if (item.homingMaxTurnDeg) env.homingMaxTurnDeg += item.homingMaxTurnDeg;
  if (item.spreadAddDeg) env.spreadAddDeg += item.spreadAddDeg;
  if (item.spreadMult && item.spreadMult > 0) env.spreadMult *= item.spreadMult;
  if (item.critChanceAdd) env.critChanceAdd += item.critChanceAdd * efficiencyMult;
  if (item.critMultAdd) env.critMultAdd += item.critMultAdd * efficiencyMult;
  if (item.lifetimeMult && item.lifetimeMult > 0) env.lifetimeMult *= item.lifetimeMult;
  if (item.aoeMult && item.aoeMult > 0) env.aoeMult *= item.aoeMult;
  if (item.burningBonusMult && item.burningBonusMult > 0) {
    env.burningBonusMultAdd += item.burningBonusMult * efficiencyMult;
  }
  if (item.armorShredMult && item.armorShredMult > 0) {
    env.armorShredMultAdd += item.armorShredMult * efficiencyMult;
  }
  if (item.forkCount && item.forkCount > 0) {
    // Cap fork split count at 3 even if stacked; keep best forkDamageMult
    env.forkCount = Math.min(3, Math.max(env.forkCount, item.forkCount));
    env.forkDamageMult = Math.max(env.forkDamageMult, item.forkDamageMult ?? 0.58);
  }

  if (item.kind === 'multicast' && item.castCount) {
    // 1st multicast in a block delivers full count; stacked multicasts add bonus shots (castCount - 1)
    if (env.multicastApplied === 0) {
      env.count = Math.min(12, item.castCount);
    } else {
      env.count = Math.min(12, env.count + Math.max(1, item.castCount - 1));
    }
    env.multicastApplied += 1;
    if (efficiencyMult < 1) {
      env.damagePenaltyMult *= Math.sqrt(efficiencyMult);
    }
    if (item.castPattern === 'ring') {
      env.pattern = 'ring';
    } else if (env.pattern === 'single') {
      env.pattern = item.castPattern ?? 'fan';
    }
  }
}

function compileEnvelopeForProjectile(
  entries: IndexedModule[],
  referenceIlvl: number,
  slotCalibrationLag: Record<number, SlotCalibrationLag>
): PendingModifiers {
  const env = createEmptyModifiers();
  for (const entry of entries) {
    applyModifierToEnvelope(env, entry.module, entry.slotIndex, referenceIlvl, slotCalibrationLag);
  }
  return env;
}

/**
 * Extensibility hook: applies an explicit `applyDirection: 'backward'` modifier
 * onto an already-compiled preceding projectile node. Standard forward modifiers
 * never invoke this path.
 */
function applyBackwardModifierToNode(
  node: CastNode,
  item: ModuleItem,
  slotIndex: number,
  weapon: WeaponItem
): void {
  node.slotIndices.push(slotIndex);
  if (item.damageMult !== undefined || item.bonusDamageAdd) {
    const posAdd = (item.damageMult && item.damageMult >= 1 ? item.damageMult - 1 : 0) + (item.bonusDamageAdd ?? 0);
    const pen = item.damageMult && item.damageMult < 1 ? item.damageMult : 1;
    const factor = Math.max(0.1, (1 + posAdd) * pen);
    node.chainDamageMult = Number((node.chainDamageMult * factor).toFixed(4));
    node.damage = Math.max(1, Math.round(node.damage * factor));
  }
  if (item.speedMult) {
    node.speed = Math.max(115, Math.round(node.speed * item.speedMult));
  }
  if (item.pierceAdd) node.pierce += item.pierceAdd;
  if (item.bounceAdd) node.bounces += item.bounceAdd;
  if (item.homingAdd) node.homing += item.homingAdd;
  if (item.homingMaxTurnDeg) {
    node.homingMaxTurnRad = Number(
      (node.homingMaxTurnRad + (item.homingMaxTurnDeg * Math.PI) / 180).toFixed(4)
    );
  }
  if (item.spreadAddDeg) {
    node.spreadDeg = Math.max(0, node.spreadDeg + item.spreadAddDeg);
  }
  if (item.spreadMult && item.spreadMult > 0) {
    node.spreadMult = Number((node.spreadMult * item.spreadMult).toFixed(3));
    node.spreadDeg = Math.max(0, Number((node.spreadDeg * item.spreadMult).toFixed(1)));
  }
  if (item.critChanceAdd) {
    node.critChance = Math.min(0.95, Number((node.critChance + item.critChanceAdd).toFixed(4)));
    if (node.critMult <= 1) node.critMult = 1.65;
  }
  if (item.critMultAdd) {
    node.critMult = Number(((node.critMult > 1 ? node.critMult : 1.55) + item.critMultAdd).toFixed(3));
  }
  if (item.lifetimeMult && item.lifetimeMult > 0) {
    node.lifetime = Number((node.lifetime * item.lifetimeMult).toFixed(2));
  }
  if (item.aoeMult && item.aoeMult > 0) {
    if (node.explosionRadius > 0) node.explosionRadius = Math.round(node.explosionRadius * item.aoeMult);
    if (node.zoneRadius > 0) node.zoneRadius = Math.min(115, Math.round(node.zoneRadius * item.aoeMult));
    if (node.vortexRadius > 0) {
      node.vortexRadius = Math.min(
        112,
        Math.round(node.vortexRadius * applyVortexAoeDiminishingReturns(item.aoeMult))
      );
    }
  }
  if (item.burningBonusMult && item.burningBonusMult > 0) {
    node.burningBonusMult = Number((node.burningBonusMult + item.burningBonusMult).toFixed(4));
  }
  if (item.armorShredMult && item.armorShredMult > 0) {
    node.armorShredMult = Number((node.armorShredMult + item.armorShredMult).toFixed(4));
  }
  if (item.forkCount && item.forkCount > 0) {
    node.forkCount = Math.min(3, Math.max(node.forkCount, item.forkCount));
    node.forkDamageMult = Math.max(node.forkDamageMult, item.forkDamageMult ?? 0.58);
  }
  if (item.kind === 'multicast' && item.castCount) {
    node.count = Math.min(18, node.count * item.castCount);
    if (item.castPattern === 'ring') {
      node.pattern = 'ring';
    } else if (node.pattern === 'single' && node.count > 1) {
      node.pattern = item.castPattern ?? 'fan';
    }
  }
  // Adjust node's own castInterval for explicit backward-applying modifiers
  const cadenceMult = getWeaponCadenceMult(weapon);
  const rawBase = node.castInterval * cadenceMult + item.cooldownDelta;
  const modRate = item.attackSpeedMult && item.attackSpeedMult > 0 ? item.attackSpeedMult : 1;
  const floor = getProjectileRawFloor(node.projectileType);
  node.castInterval = Math.max(
    0.065,
    Number((Math.max(floor, rawBase / modRate) / cadenceMult).toFixed(3))
  );
}

function buildNodeFromProjectile(
  proj: ModuleItem,
  slotIndex: number,
  env: PendingModifiers,
  weapon: WeaponItem,
  depth: number,
  inheritedDamageMult: number,
  bonusPierceFromTrigger = 0
): CastNode {
  const baseDamage = proj.baseDamage ?? 14;
  const baseSpeed = proj.baseSpeed ?? 640;
  const baseRadius = proj.bulletRadius ?? 5;
  const baseLife = proj.lifetime ?? 1.3;
  const baseSpread = proj.baseSpreadDeg ?? 3;

  // Positive modifier % Dmg bonuses combine additively; negative/multicast penalties & Endless Dark calibration drag multiply truly.
  const envDamageMult = Math.max(
    0.1,
    (1 + env.additiveDamageBonus) * env.damagePenaltyMult * env.calibrationDamageMult
  );
  const chainDamageMult = Number((inheritedDamageMult * envDamageMult).toFixed(4));

  const projectileType = proj.projectileType ?? 'rivet';
  const projAttackSpeed = Math.max(0.15, proj.attackSpeedMult ?? 1.0);
  const projBaseCast = Math.max(0.08, proj.cooldownDelta) / projAttackSpeed;
  const effectiveAtkBonus = applyAttackSpeedDiminishingReturns(env.attackSpeedBonusAdd);
  const modRate = Math.max(0.25, (1 + effectiveAtkBonus) * env.attackSpeedPenaltyMult);
  const effectiveCdReduction = applyCooldownReductionDiminishingReturns(env.cooldownReductionSum);
  const netCooldownDelta = env.cooldownPenaltySum - effectiveCdReduction;
  const rawCastSec = Math.max(
    getProjectileRawFloor(projectileType),
    (projBaseCast + netCooldownDelta) / modRate
  );
  const cadenceMult = getWeaponCadenceMult(weapon);
  const castInterval = Math.max(
    0.065,
    Number((rawCastSec / cadenceMult).toFixed(3))
  );

  const effectiveCritChanceAdd = applyCritChanceDiminishingReturns(env.critChanceAdd);
  const resolvedCritChance = Math.min(
    0.92,
    Number(((proj.critChance ?? 0) + effectiveCritChanceAdd).toFixed(4))
  );
  const baseCritMult = proj.critMult && proj.critMult > 1 ? proj.critMult : 1.55;
  const effectiveCritMultAdd = applyCritMultDiminishingReturns(env.critMultAdd);
  const resolvedCritMult =
    resolvedCritChance > 0
      ? Number((baseCritMult + effectiveCritMultAdd).toFixed(3))
      : 1;

  const resolvedSpreadMult = Math.max(0.25, Number(env.spreadMult.toFixed(3)));
  const rawSpread = Math.max(0, baseSpread + env.spreadAddDeg + weapon.baseStats.spreadDeg);
  const resolvedSpreadDeg = Number((rawSpread * resolvedSpreadMult).toFixed(1));

  const resolvedAoeMult = Math.min(1.85, Math.max(0.5, env.aoeMult));
  const resolvedLifetime = Number(
    Math.min(9.0, Math.max(0.25, baseLife * env.lifetimeMult)).toFixed(2)
  );
  const resolvedZoneRadius = proj.zoneRadius
    ? Math.min(115, Math.round(proj.zoneRadius * resolvedAoeMult))
    : 0;
  const resolvedVortexRadius = proj.vortexRadius
    ? Math.min(
        112,
        Math.round(proj.vortexRadius * applyVortexAoeDiminishingReturns(resolvedAoeMult))
      )
    : 0;
  const baseHomingMaxTurnRad =
    env.homingMaxTurnDeg > 0
      ? Number(((env.homingMaxTurnDeg * Math.PI) / 180).toFixed(4))
      : env.homingAdd > 0
        ? Number(((17 * Math.PI) / 180).toFixed(4))
        : 0;
  // Triggered payloads already launch near/toward targets; dampen their homing curve so they aren't guaranteed hits.
  const triggerHomingScale = depth >= 1 ? 0.55 : 1;
  const resolvedHoming = Number((env.homingAdd * triggerHomingScale).toFixed(4));
  const resolvedHomingMaxTurnRad = Number(
    (baseHomingMaxTurnRad * triggerHomingScale).toFixed(4)
  );

  return {
    projectileType,
    projectileName: proj.name,
    damage: Math.max(
      1,
      Math.round(baseDamage * chainDamageMult * weapon.baseStats.damageMult)
    ),
    chainDamageMult,
    speed: Math.max(
      115,
      Math.round(baseSpeed * env.speedMult * weapon.baseStats.velocityMult)
    ),
    radius: baseRadius,
    lifetime: resolvedLifetime,
    pierce: (proj.basePierce ?? 0) + env.pierceAdd + bonusPierceFromTrigger,
    bounces: (proj.baseBounces ?? 0) + env.bounceAdd,
    homing: resolvedHoming,
    homingMaxTurnRad: resolvedHomingMaxTurnRad,
    spreadDeg: resolvedSpreadDeg,
    spreadMult: resolvedSpreadMult,
    explosionRadius: proj.explosionRadius
      ? Math.round(proj.explosionRadius * resolvedAoeMult)
      : 0,
    critChance: resolvedCritChance,
    critMult: resolvedCritMult,
    accelMult: proj.accelMult ?? 0,
    proximityRadius: proj.proximityRadius
      ? Math.round(proj.proximityRadius * Math.min(1.4, resolvedAoeMult))
      : 0,
    shrapnelCount: proj.shrapnelCount ?? 0,
    shrapnelDamageMult: proj.shrapnelDamageMult ?? 0,
    igniteDpsMult: proj.igniteDpsMult ?? 0,
    igniteDuration: proj.igniteDuration ?? 0,
    burningBonusMult: Number(((proj.burningBonusMult ?? 0) + env.burningBonusMultAdd).toFixed(4)),
    chainJumps: proj.chainJumps ?? 0,
    chainRange: proj.chainRange ?? 0,
    chainFalloff: proj.chainFalloff ?? 0.75,
    loneBonusMult: proj.loneBonusMult ?? 0,
    bounceDamageRamp: proj.bounceDamageRamp ?? 0,
    bounceSpeedRamp: proj.bounceSpeedRamp ?? 0,
    maxBounceStacks: proj.maxBounceStacks ?? 0,
    zoneRadius: resolvedZoneRadius,
    zoneDuration: proj.zoneDuration
      ? Number((proj.zoneDuration * Math.min(1.5, Math.sqrt(env.lifetimeMult))).toFixed(2))
      : 0,
    zoneDpsMult: proj.zoneDpsMult ?? 0,
    zoneTickInterval: proj.zoneTickInterval ?? 0.25,
    returnApexSec: proj.returnApexSec
      ? Number((proj.returnApexSec * Math.min(1.45, Math.sqrt(env.lifetimeMult))).toFixed(2))
      : 0,
    returnDamageBonus: proj.returnDamageBonus ?? 0,
    mineArmDelay: proj.mineArmDelay ?? 0,
    mineTriggerRadius: proj.mineTriggerRadius
      ? Math.round(proj.mineTriggerRadius * Math.min(1.4, resolvedAoeMult))
      : 0,
    vortexRadius: resolvedVortexRadius,
    vortexDuration: proj.vortexDuration
      ? Number((proj.vortexDuration * Math.min(1.45, Math.sqrt(env.lifetimeMult))).toFixed(2))
      : 0,
    vortexPullSpeed: proj.vortexPullSpeed ?? 0,
    vortexDpsMult: proj.vortexDpsMult ?? 0,
    vortexBossBonusMult: proj.vortexBossBonusMult ?? 0,
    slagSplitCount: proj.slagSplitCount ?? 0,
    slagDamageMult: proj.slagDamageMult ?? 0,
    scorchedDuration: proj.scorchedDuration ?? 0,
    scorchedBonusMult: proj.scorchedBonusMult ?? 0,
    sunderDuration: proj.sunderDuration ?? 0,
    sunderBonusMult: proj.sunderBonusMult ?? 0,
    wispCount: proj.wispCount ?? 0,
    wispDamageMult: proj.wispDamageMult ?? 0,
    armorShredMult: Number(env.armorShredMultAdd.toFixed(4)),
    forkCount: env.forkCount,
    forkDamageMult: env.forkDamageMult,
    count: env.count,
    pattern: env.count > 1 ? (env.pattern === 'single' ? 'fan' : env.pattern) : 'single',
    slotIndices: [...env.slotIndices, slotIndex],
    depth,
    castInterval,
    triggers: [],
  };
}

function buildEmptyWeaponFallbackPrimer(weapon: WeaponItem): CastNode {
  const cadenceMult = getWeaponCadenceMult(weapon);
  return {
    projectileType: 'rivet',
    projectileName: 'Brass Primer',
    damage: Math.max(1, Math.round(10 * weapon.baseStats.damageMult)),
    chainDamageMult: 1,
    speed: Math.round(620 * weapon.baseStats.velocityMult),
    radius: 4.5,
    lifetime: 1.15,
    pierce: 0,
    bounces: 0,
    homing: 0,
    homingMaxTurnRad: 0,
    spreadDeg: weapon.baseStats.spreadDeg,
    spreadMult: 1,
    explosionRadius: 0,
    critChance: 0,
    critMult: 1,
    accelMult: 0,
    proximityRadius: 0,
    shrapnelCount: 0,
    shrapnelDamageMult: 0,
    igniteDpsMult: 0,
    igniteDuration: 0,
    burningBonusMult: 0,
    chainJumps: 0,
    chainRange: 0,
    chainFalloff: 0.75,
    loneBonusMult: 0,
    bounceDamageRamp: 0,
    bounceSpeedRamp: 0,
    maxBounceStacks: 0,
    zoneRadius: 0,
    zoneDuration: 0,
    zoneDpsMult: 0,
    zoneTickInterval: 0.25,
    returnApexSec: 0,
    returnDamageBonus: 0,
    mineArmDelay: 0,
    mineTriggerRadius: 0,
    vortexRadius: 0,
    vortexDuration: 0,
    vortexPullSpeed: 0,
    vortexDpsMult: 0,
    vortexBossBonusMult: 0,
    slagSplitCount: 0,
    slagDamageMult: 0,
    scorchedDuration: 0,
    scorchedBonusMult: 0,
    sunderDuration: 0,
    sunderBonusMult: 0,
    wispCount: 0,
    wispDamageMult: 0,
    armorShredMult: 0,
    forkCount: 0,
    forkDamageMult: 0,
    count: 1,
    pattern: 'single',
    slotIndices: [],
    depth: 0,
    castInterval: Math.max(0.08, Number((0.18 / cadenceMult).toFixed(3))),
    triggers: [],
  };
}

function getTriggerDamageMultiplier(triggerMod: ModuleItem): number {
  const posAdd =
    (triggerMod.damageMult && triggerMod.damageMult >= 1 ? triggerMod.damageMult - 1 : 0) +
    (triggerMod.bonusDamageAdd ?? 0);
  const pen = triggerMod.damageMult && triggerMod.damageMult < 1 ? triggerMod.damageMult : 1;
  return Number(((triggerMod.triggerDamageMult ?? 1) * (1 + posAdd) * pen).toFixed(4));
}

/**
 * Looks ahead after a compiled projectile node.
 * 1. Applies any explicitly backward-directed modifiers immediately following the projectile.
 * 2. Scans forward across standard (forward) modifiers/multicasts to check if a Trigger
 *    follows them:
 *      [Proj 1] [Mod/Multicast...] [Trigger] [Mod/Multicast...] [Proj 2]
 *    If a Trigger is found, resolves the Trigger internally onto `node` while forwarding
 *    all intervening modifiers strictly onto the triggered child payload (`Proj 2`),
 *    never modifying `Proj 1` backward and never synthesizing a phantom Brass Primer.
 */
function attachTrailingTriggerIfPresent(
  node: CastNode,
  parentProjIlvl: number,
  parentTriggerCarryMult: number,
  items: IndexedModule[],
  startIdx: number,
  weapon: WeaponItem,
  depth: number,
  slotDepths: Record<number, number>,
  slotBlockIndex: Record<number, number>,
  unusedSlots: Record<number, boolean>,
  slotCalibrationLag: Record<number, SlotCalibrationLag>,
  blockIdx: number,
  warnings: string[]
): number {
  let cursor = startIdx;

  // Optional extensibility: consume explicit backward-applying modifiers first
  while (cursor < items.length && isBackwardModifierOrMulticast(items[cursor].module)) {
    const backEntry = items[cursor];
    slotDepths[backEntry.slotIndex] = depth;
    slotBlockIndex[backEntry.slotIndex] = blockIdx;
    applyBackwardModifierToNode(node, backEntry.module, backEntry.slotIndex, weapon);
    cursor += 1;
  }

  // Look ahead across any forward modifiers/multicasts to see if a Trigger follows
  let scan = cursor;
  while (scan < items.length && isForwardModifierOrMulticast(items[scan].module)) {
    scan += 1;
  }

  if (scan >= items.length || items[scan].module.kind !== 'trigger') {
    // No trigger follows — leave `cursor` untouched so forward modifiers apply to the next cycle
    return cursor;
  }

  const interveningMods = items.slice(cursor, scan);
  const trigEntry = items[scan];
  slotDepths[trigEntry.slotIndex] = depth;
  slotBlockIndex[trigEntry.slotIndex] = blockIdx;

  const trigRefIlvl = Math.max(weapon.itemLevel, parentProjIlvl);
  const trigLag = computeModuleCalibrationLag(trigEntry.module.itemLevel, trigRefIlvl);
  if (trigLag.efficiencyMult < 1) {
    slotCalibrationLag[trigEntry.slotIndex] = {
      gapIlvl: trigLag.gapIlvl,
      efficiencyMult: trigLag.efficiencyMult,
      referenceIlvl: trigRefIlvl,
    };
  }

  const childDepth = depth + 1;
  const depthAtten = TRIGGER_DEPTH_ATTENUATION[childDepth] ?? 0.45;
  const rawTrigMult = getTriggerDamageMultiplier(trigEntry.module);
  const trigMult = Number((rawTrigMult * trigLag.efficiencyMult * depthAtten).toFixed(4));
  // Triggered payloads inherit parent multicast/calibration penalties & prior trigger multipliers,
  // NEVER double-dipping the parent projectile's own positive +Dmg% modifiers (Heavy Shot, Choke, etc.).
  const childInheritedMult = Number((parentTriggerCarryMult * trigMult).toFixed(4));

  const nested = parseTriggerPayload(
    items,
    scan + 1,
    weapon,
    childDepth,
    childInheritedMult,
    trigEntry.module.pierceAdd ?? 0,
    interveningMods,
    slotDepths,
    slotBlockIndex,
    unusedSlots,
    slotCalibrationLag,
    blockIdx,
    warnings
  );

  if (nested.payload) {
    const binding: TriggerBinding = {
      event: trigEntry.module.triggerEvent ?? 'onHit',
      delay: trigEntry.module.triggerDelay ?? 0.55,
      damageMult: trigMult,
      maxBounceTriggers: trigEntry.module.maxBounceTriggers,
      pulseIntervalSec: trigEntry.module.pulseIntervalSec,
      zonePulseIntervalSec: trigEntry.module.zonePulseIntervalSec,
      maxPulses: trigEntry.module.maxPulses,
      slotIndex: trigEntry.slotIndex,
      triggerName: trigEntry.module.name,
      payload: nested.payload,
    };
    node.triggers.push(binding);

    // Propagate trigger overhead + 35% of heavy child payload cast-time drag onto parent block
    const cadenceMult = getWeaponCadenceMult(weapon);
    const childRawCast = nested.payload.castInterval * cadenceMult;
    const childDrag = Math.max(0, childRawCast - TRIGGER_DRAG_REF_SEC) * TRIGGER_DRAG_RATIO;
    const addedSec = (trigEntry.module.cooldownDelta + childDrag) / cadenceMult;
    const trigAtkSpd =
      trigEntry.module.attackSpeedMult && trigEntry.module.attackSpeedMult > 1
        ? 1 + (trigEntry.module.attackSpeedMult - 1) * trigLag.efficiencyMult
        : trigEntry.module.attackSpeedMult && trigEntry.module.attackSpeedMult > 0
          ? trigEntry.module.attackSpeedMult
          : 1;
    node.castInterval = Math.max(
      0.065,
      Number(((node.castInterval + addedSec) / trigAtkSpd).toFixed(3))
    );
  } else {
    unusedSlots[trigEntry.slotIndex] = true;
    for (const m of interveningMods) {
      unusedSlots[m.slotIndex] = true;
    }
    warnings.push(
      `${trigEntry.module.name} at Slot ${trigEntry.slotIndex + 1} needs a projectile after it to fire.`
    );
  }

  return nested.nextIdx;
}

function parseTriggerPayload(
  items: IndexedModule[],
  startIdx: number,
  weapon: WeaponItem,
  depth: number,
  inheritedDamageMult: number,
  bonusPierceFromTrigger: number,
  forwardedMods: IndexedModule[],
  slotDepths: Record<number, number>,
  slotBlockIndex: Record<number, number>,
  unusedSlots: Record<number, boolean>,
  slotCalibrationLag: Record<number, SlotCalibrationLag>,
  blockIdx: number,
  warnings: string[]
): { payload: CastNode | null; nextIdx: number } {
  if (depth > MAX_CHAIN_DEPTH) {
    for (const m of forwardedMods) {
      unusedSlots[m.slotIndex] = true;
    }
    for (let i = startIdx; i < items.length; i += 1) {
      unusedSlots[items[i].slotIndex] = true;
    }
    warnings.push(`Trigger depth exceeds cap (${MAX_CHAIN_DEPTH}); deeper slots ignored.`);
    return { payload: null, nextIdx: items.length };
  }

  const pendingEntries: IndexedModule[] = [];
  for (const m of forwardedMods) {
    slotDepths[m.slotIndex] = depth;
    slotBlockIndex[m.slotIndex] = blockIdx;
    pendingEntries.push(m);
  }

  if (startIdx >= items.length) {
    for (const entry of pendingEntries) {
      unusedSlots[entry.slotIndex] = true;
    }
    return { payload: null, nextIdx: startIdx };
  }

  let cursor = startIdx;

  while (cursor < items.length) {
    const entry = items[cursor];
    slotDepths[entry.slotIndex] = depth;
    slotBlockIndex[entry.slotIndex] = blockIdx;

    if (isForwardModifierOrMulticast(entry.module)) {
      pendingEntries.push(entry);
      cursor += 1;
      continue;
    }

    if (isBackwardModifierOrMulticast(entry.module)) {
      // No preceding projectile at this trigger depth -> unused
      unusedSlots[entry.slotIndex] = true;
      warnings.push(
        `${entry.module.name} at Slot ${entry.slotIndex + 1} has no preceding projectile.`
      );
      cursor += 1;
      continue;
    }

    if (entry.module.kind === 'projectile') {
      const refIlvl = Math.max(weapon.itemLevel, entry.module.itemLevel);
      const env = compileEnvelopeForProjectile(pendingEntries, refIlvl, slotCalibrationLag);
      const node = buildNodeFromProjectile(
        entry.module,
        entry.slotIndex,
        env,
        weapon,
        depth,
        inheritedDamageMult,
        bonusPierceFromTrigger
      );
      cursor += 1;

      // Resolve any chained trigger (including [Mod...] + [Trigger] before next payload)
      const parentTriggerCarry = Number(
        (inheritedDamageMult * env.damagePenaltyMult * env.calibrationDamageMult).toFixed(4)
      );
      cursor = attachTrailingTriggerIfPresent(
        node,
        entry.module.itemLevel,
        parentTriggerCarry,
        items,
        cursor,
        weapon,
        depth,
        slotDepths,
        slotBlockIndex,
        unusedSlots,
        slotCalibrationLag,
        blockIdx,
        warnings
      );

      return { payload: node, nextIdx: cursor };
    }

    if (entry.module.kind === 'trigger') {
      // Orphaned back-to-back trigger with no preceding projectile at this depth:
      // NEVER invent a phantom Brass Primer. Mark the stray trigger unused and keep
      // forwarding pending modifiers to the next real payload projectile.
      unusedSlots[entry.slotIndex] = true;
      warnings.push(
        `${entry.module.name} at Slot ${entry.slotIndex + 1} needs a projectile before it to trigger from.`
      );
      cursor += 1;
      continue;
    }

    // Defensive guard against unrecognized module entries
    cursor += 1;
  }

  // Only trailing modifiers existed after trigger with no projectile -> unused, do NOT wrap or invent payload
  if (pendingEntries.length > 0) {
    for (const entry of pendingEntries) {
      unusedSlots[entry.slotIndex] = true;
    }
    const slotList = pendingEntries.map((e) => `#${e.slotIndex + 1}`).join(', ');
    warnings.push(`Unused modifier(s) at Slot ${slotList} — no projectile follows.`);
  }

  return { payload: null, nextIdx: cursor };
}

function estimateNodeBurst(node: CastNode): number {
  let total = node.count;
  for (const trig of node.triggers) {
    total += node.count * estimateNodeBurst(trig.payload);
  }
  return total;
}

function getNodeMaxDepth(node: CastNode): number {
  let max = node.depth;
  for (const trig of node.triggers) {
    max = Math.max(max, getNodeMaxDepth(trig.payload));
  }
  return max;
}

function formatNodeTree(node: CastNode): string {
  const countPrefix =
    node.count > 1
      ? node.pattern === 'ring'
        ? `${node.count}× Ring `
        : `${node.count}× `
      : '';
  const tags: string[] = [];
  if (node.critChance > 0) tags.push(`Crit ${Math.round(node.critChance * 100)}%`);
  if (node.proximityRadius > 0) tags.push(`Airburst ${node.explosionRadius}px`);
  if (node.igniteDuration > 0) tags.push(`Ignite ${node.igniteDuration.toFixed(0)}s`);
  if (node.chainJumps > 0) tags.push(`Chain ×${node.chainJumps}`);
  if (node.bounceDamageRamp > 0) {
    tags.push(`Bounce +${Math.round(node.bounceDamageRamp * 100)}%`);
  }
  if (node.zoneRadius > 0) tags.push(`Fire Zone ${node.zoneRadius}px`);
  if (node.returnApexSec > 0) tags.push(`Return +${Math.round(node.returnDamageBonus * 100)}%`);
  if (node.mineTriggerRadius > 0) tags.push(`Mine ${node.explosionRadius}px`);
  if (node.vortexRadius > 0) tags.push(`Vortex ${node.vortexRadius}px`);
  if (node.slagSplitCount > 0) tags.push(`Slag ×${node.slagSplitCount}`);
  if (node.scorchedDuration > 0) tags.push(`Scorch ${node.scorchedDuration.toFixed(0)}s`);
  if (node.sunderDuration > 0) {
    tags.push(`Sunder +${Math.round(node.sunderBonusMult * 100)}%`);
  }
  if (node.wispCount > 0) tags.push(`Wisps ×${node.wispCount}`);
  if (node.forkCount > 0) tags.push(`Fork ×${node.forkCount}`);
  if (node.spreadMult < 0.85) tags.push('Choked');
  if (node.homing > 0) tags.push('Homing');
  if (node.pierce > 0) tags.push(`+${node.pierce}P`);
  if (node.bounces > 0) tags.push(`+${node.bounces}B`);
  const tagText = tags.length > 0 ? ` [${tags.join(', ')}]` : '';
  const multNote =
    Math.abs(node.chainDamageMult - 1) >= 0.01
      ? ` · ${node.chainDamageMult.toFixed(2)}×`
      : '';

  let str = `${countPrefix}${node.projectileName}${tagText} (${node.damage} dmg${multNote})`;
  for (const trig of node.triggers) {
    const label =
      trig.event === 'onHit'
        ? `On-Hit (${trig.damageMult.toFixed(2)}×)`
        : trig.event === 'onKill'
          ? `On-Kill 2× (${trig.damageMult.toFixed(2)}×)`
          : trig.event === 'onCrit'
            ? `On-Crit (${trig.damageMult.toFixed(2)}×)`
            : trig.event === 'onExpire'
              ? `On-Expire (${trig.damageMult.toFixed(2)}×)`
              : trig.event === 'onBounce'
                ? `On-Bounce (${trig.damageMult.toFixed(2)}×)`
                : `Pulse Relay ${(trig.pulseIntervalSec ?? trig.delay).toFixed(2)}s (${trig.damageMult.toFixed(2)}×)`;
    str += `  →  ${label}  →  ${formatNodeTree(trig.payload)}`;
  }
  return str;
}

/**
 * Compiles a WeaponItem + its open-slot assignments into a deterministic
 * left-to-right CastPlan executed at 60fps with zero runtime allocations.
 *
 * Key invariants:
 *  - Modifiers & Multicasts strictly apply forward (never backward onto a prior projectile,
 *    unless a future module explicitly sets `applyDirection: 'backward'`).
 *  - `[Proj 1] [Mod/Multicast...] [Trigger] [Proj 2]` resolves `Trigger` internally onto
 *    `Proj 1` while forwarding the intervening modifiers cleanly onto `Proj 2`.
 *  - Zero mid-chain phantom `Brass Primer` shots; an orphaned Trigger with no preceding
 *    projectile is marked unused while modifiers continue forward to the next projectile.
 *  - Modifiers never wrap/loop around from the end of a weapon.
 */
export function compileCastPlan(
  weapon: WeaponItem,
  openSlots: Record<number, ModuleItem | null>
): CastPlan {
  const ordered: IndexedModule[] = [];

  for (let i = 0; i < weapon.totalSlots; i += 1) {
    const mod = weapon.lockedSlots[i] ?? openSlots[i] ?? null;
    if (mod) {
      ordered.push({ slotIndex: i, module: mod });
    }
  }

  const slotDepths: Record<number, number> = {};
  const slotBlockIndex: Record<number, number> = {};
  const unusedSlots: Record<number, boolean> = {};
  const slotCalibrationLag: Record<number, SlotCalibrationLag> = {};
  const blocks: CastNode[] = [];
  const warnings: string[] = [];

  let cursor = 0;
  let pendingEntries: IndexedModule[] = [];

  while (cursor < ordered.length) {
    const blockIdx = blocks.length;
    const entry = ordered[cursor];
    slotDepths[entry.slotIndex] = 0;
    slotBlockIndex[entry.slotIndex] = blockIdx;

    if (isForwardModifierOrMulticast(entry.module)) {
      pendingEntries.push(entry);
      cursor += 1;
      continue;
    }

    if (isBackwardModifierOrMulticast(entry.module)) {
      unusedSlots[entry.slotIndex] = true;
      warnings.push(
        `${entry.module.name} at Slot ${entry.slotIndex + 1} has no preceding projectile.`
      );
      cursor += 1;
      continue;
    }

    if (entry.module.kind === 'projectile') {
      const refIlvl = Math.max(weapon.itemLevel, entry.module.itemLevel);
      const env = compileEnvelopeForProjectile(pendingEntries, refIlvl, slotCalibrationLag);
      const node = buildNodeFromProjectile(
        entry.module,
        entry.slotIndex,
        env,
        weapon,
        0,
        1
      );
      pendingEntries = [];
      cursor += 1;

      const rootTriggerCarry = Number(
        (env.damagePenaltyMult * env.calibrationDamageMult).toFixed(4)
      );
      cursor = attachTrailingTriggerIfPresent(
        node,
        entry.module.itemLevel,
        rootTriggerCarry,
        ordered,
        cursor,
        weapon,
        0,
        slotDepths,
        slotBlockIndex,
        unusedSlots,
        slotCalibrationLag,
        blockIdx,
        warnings
      );

      blocks.push(node);
      continue;
    }

    if (entry.module.kind === 'trigger') {
      // Orphaned top-level trigger with no preceding projectile:
      // NEVER fabricate a phantom Brass Primer. Flag the trigger unused and preserve
      // pending forward modifiers so they continue cleanly onto the next real projectile.
      unusedSlots[entry.slotIndex] = true;
      warnings.push(
        `${entry.module.name} at Slot ${entry.slotIndex + 1} needs a projectile before it to trigger from.`
      );
      cursor += 1;
      continue;
    }

    // Defensive guard against unrecognized module entries
    cursor += 1;
  }

  // Trailing modifiers/multicasts with no following projectile do NOT wrap or loop around.
  if (pendingEntries.length > 0) {
    for (const entry of pendingEntries) {
      unusedSlots[entry.slotIndex] = true;
    }
    const slotList = pendingEntries.map((e) => `#${e.slotIndex + 1}`).join(', ');
    warnings.push(
      `Trailing modifier(s) at Slot ${slotList} have no following projectile and will not fire.`
    );
  }

  if (blocks.length === 0) {
    blocks.push(buildEmptyWeaponFallbackPrimer(weapon));
    warnings.push('No projectile slotted — firing basic Brass Primer.');
  }

  const cadenceMult = getWeaponCadenceMult(weapon);
  const cycleResetDelay = Number((BASE_CYCLE_RESET_SEC / cadenceMult).toFixed(3));
  const blockIntervalSum = blocks.reduce((sum, blk) => sum + blk.castInterval, 0);
  const totalCycleDuration = Math.max(
    0.075,
    Number((blockIntervalSum + cycleResetDelay).toFixed(3))
  );
  const fireInterval = Math.max(
    0.075,
    Number((totalCycleDuration / Math.max(1, blocks.length)).toFixed(3))
  );

  let maxDepth = 0;
  let estimatedBurst = 0;
  const summaryLines: string[] = [];

  blocks.forEach((blk, idx) => {
    maxDepth = Math.max(maxDepth, getNodeMaxDepth(blk));
    estimatedBurst += estimateNodeBurst(blk);
    const prefix =
      blocks.length > 1
        ? `Volley ${idx + 1} (${blk.castInterval.toFixed(2)}s): `
        : `Primary (${totalCycleDuration.toFixed(2)}s): `;
    summaryLines.push(`${prefix}${formatNodeTree(blk)}`);
  });

  return {
    weaponId: weapon.id,
    weaponName: weapon.name,
    fireInterval,
    cycleResetDelay,
    totalCycleDuration,
    overchargeBonus: weapon.baseStats.overchargeBonus,
    blocks,
    maxDepth,
    estimatedBurst,
    slotDepths,
    slotBlockIndex,
    unusedSlots,
    slotCalibrationLag,
    summaryLines,
    warnings,
  };
}
