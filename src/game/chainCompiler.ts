import { getSlotLayout, getWeaponTopology } from './catalog';
import {
  CALIBRATION_LAG_START_ILVL,
  computeModuleCalibrationLag,
  computeStageVoidDecay,
} from './progression';
import {
  CastNode,
  CastPlan,
  CompiledDefenseProfile,
  CompiledMawBonuses,
  ModuleItem,
  MulticastPattern,
  MythicModuleAspectId,
  SlotCalibrationLag,
  SlotLane,
  SlotModifierSaturation,
  TriggerBinding,
  WeaponItem,
} from './types';

export const MAX_CHAIN_DEPTH = 3;
export const BASE_CYCLE_RESET_SEC = 0.03;
const TRIGGER_DRAG_REF_SEC = 0.19;
// See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
const TRIGGER_DRAG_RATIO = 0.34;
export const TRIGGER_DEPTH_ATTENUATION: Record<number, number> = {
  1: 1.0,
  2: 0.84,
  3: 0.64,
};

// See docs/decisions/0013-forked-frames-branching-lanes.md
export const BRANCH_WIDTH_ATTENUATION: Record<2 | 3, number> = {
  2: 1.0,
  3: 1.0,
};

export const SHARED_STEM_MOD_EFFICIENCY: Record<2 | 3, number> = {
  2: 0.85,
  3: 0.75,
};

// See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
/**
 * Per-projectile cross-modifier saturation weights (1-indexed modifier/multicast count
 * feeding the same projectile block). Mods #1–3 stay at 100% (preserving Acts 1–4 untouched);
 * mods #4+ taper smoothly so 6-mod direct stat-sticks don't outpace multi-stage trigger chains.
 */
export const MODIFIER_SATURATION_WEIGHTS = [1.0, 1.0, 1.0, 0.8, 0.65, 0.5, 0.4] as const;

export function getModifierSaturationWeight(ordinalInBlock: number): number {
  if (ordinalInBlock <= 3) return 1.0;
  const idx = Math.min(MODIFIER_SATURATION_WEIGHTS.length - 1, ordinalInBlock - 1);
  return MODIFIER_SATURATION_WEIGHTS[idx];
}

// See docs/decisions/0015-payload-overload-and-fixed-bounty-levels.md
/** Combined boost a triggered payload carries at full strength; only the excess is softened. */
export const PAYLOAD_OVERLOAD_THRESHOLD = 12;
/** The Dreadnought Ten-Bore is built for deep stacks: its payloads overload later. */
const TEN_BORE_OVERLOAD_THRESHOLD_MULT = 1.5;
const PAYLOAD_OVERLOAD_EXPONENT = 0.3;

/**
 * Damage multiplier for a triggered payload's combined boost (carrier shots × payload shots × damage
 * multipliers × fork splinters × average crit). Every payload module multiplies every other one, so
 * deep stacks run away while each module looks fair alone. The softened total still rises with the
 * boost, so adding a module that raises it never lowers damage.
 */
export function getPayloadOverloadMult(
  boost: number,
  threshold: number = PAYLOAD_OVERLOAD_THRESHOLD
): number {
  if (boost <= threshold) return 1;
  return Math.pow(boost / threshold, PAYLOAD_OVERLOAD_EXPONENT - 1);
}

/**
 * "vs Burning" bonus counted under the same overload curve. It is softened on its own rather than
 * folded into the payload's boost, so a target that is not burning is hit just as hard.
 */
export function getOverloadedBurningBonus(
  boost: number,
  bonus: number,
  threshold: number = PAYLOAD_OVERLOAD_THRESHOLD
): number {
  if (bonus <= 0) return bonus;
  const burningBoost = boost * (1 + bonus);
  return (
    ((1 + bonus) * getPayloadOverloadMult(burningBoost, threshold)) /
      getPayloadOverloadMult(boost, threshold) -
    1
  );
}

interface IndexedModule {
  slotIndex: number;
  module: ModuleItem;
  /** Optional efficiency multiplier for shared stem modifiers feeding multiple forked lanes (default 1). */
  sharedEfficiencyMult?: number;
}

interface PendingModifiers {
  additiveDamageBonus: number; // sum of positive +Dmg% bonuses (additive pool)
  damagePenaltyMult: number; // product of <1 multiplicative penalties (e.g. Double Shot 0.84x)
  calibrationDamageMult: number; // Endless Dark outdated-support calibration drag (1.0 in Acts 1-4)
  saturationDamageMult: number; // Per-projectile 4th+ stacked modifier barrel-load drag (1.0 for <=3 mods)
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
  // Experimental modifier envelope fields
  anchorDamageBonus: number;
  anchorAttackSpeedBonus: number;
  corkscrewAmplitude: number;
  corkscrewFrequency: number;
  afterburnerDelay: number;
  afterburnerSpeedMult: number;
  afterburnerDamageBonus: number;
  thermiteIgniteDpsMult: number;
  thermiteIgniteDuration: number;
  concussiveVulnBonus: number;
  staticChainJumps: number;
  staticChainRange: number;
  staticChainDamageMult: number;
  chargeOnHit: number;
  rimeStacksAdd: number;
  shatterBonusMult: number;
  shatterSplintersAdd: number;
  corrosiveStacksAdd: number;
  corrosiveDpsMult: number;
  corrosiveTickSpeedMult: number;
  corrosiveBoilMult: number;
  count: number;
  multicastApplied: number;
  pattern: MulticastPattern;
  wingtipSpanPx: number;
  wingtipConvergeDeg: number;
  fractureDuration: number;
  fractureBonusMult: number;
  rippleStaggerSec: number;
  pierceDamageRamp: number;
  pierceDamageRampMax: number;
  eliteBossBonusMult: number;
  mythicAspects: MythicModuleAspectId[];
  slotIndices: number[];
}

function createEmptyModifiers(): PendingModifiers {
  return {
    additiveDamageBonus: 0,
    damagePenaltyMult: 1,
    calibrationDamageMult: 1,
    saturationDamageMult: 1,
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
    anchorDamageBonus: 0,
    anchorAttackSpeedBonus: 0,
    corkscrewAmplitude: 0,
    corkscrewFrequency: 0,
    afterburnerDelay: 0,
    afterburnerSpeedMult: 1,
    afterburnerDamageBonus: 0,
    thermiteIgniteDpsMult: 0,
    thermiteIgniteDuration: 0,
    concussiveVulnBonus: 0,
    staticChainJumps: 0,
    staticChainRange: 0,
    staticChainDamageMult: 0,
    chargeOnHit: 0,
    rimeStacksAdd: 0,
    shatterBonusMult: 0,
    shatterSplintersAdd: 0,
    corrosiveStacksAdd: 0,
    corrosiveDpsMult: 0,
    corrosiveTickSpeedMult: 0,
    corrosiveBoilMult: 0,
    count: 1,
    multicastApplied: 0,
    pattern: 'single',
    wingtipSpanPx: 0,
    wingtipConvergeDeg: 0,
    fractureDuration: 0,
    fractureBonusMult: 0,
    rippleStaggerSec: 0,
    pierceDamageRamp: 0,
    pierceDamageRampMax: 0,
    eliteBossBonusMult: 0,
    mythicAspects: [],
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

function getWeaponCadenceMult(
  weapon: WeaponItem,
  mawBonuses?: CompiledMawBonuses,
  defenseProfile?: CompiledDefenseProfile
): number {
  const base =
    weapon.baseStats.cadenceMult && weapon.baseStats.cadenceMult > 0
      ? weapon.baseStats.cadenceMult
      : weapon.baseStats.cooldownMult > 0
        ? 1 / weapon.baseStats.cooldownMult
        : 1;
  return (
    base *
    (mawBonuses?.cadenceMult ?? 1) *
    (defenseProfile?.imprintCadenceMult ?? 1)
  );
}

function getProjectileRawFloor(projectileType: CastNode['projectileType']): number {
  if (projectileType === 'napalm') return 0.38;
  if (projectileType === 'vortex') return 0.26;
  if (projectileType === 'chaff') return 0.26;
  if (projectileType === 'mine') return 0.24;
  if (projectileType === 'mortar') return 0.24;
  if (projectileType === 'siren') return 0.22;
  if (projectileType === 'cryo_spire') return 0.26;
  if (projectileType === 'glacial_pincer') return 0.22;
  if (projectileType === 'caustic_bellows') return 0.2;
  if (projectileType === 'blight_wasp') return 0.2;
  if (projectileType === 'orbital') return 0.2;
  if (projectileType === 'ball_lightning') return 0.22;
  if (projectileType === 'beam') return 0.16;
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

function resolveSlotVoidDecay(
  moduleIlvl: number,
  weaponProjRefIlvl: number,
  stageAreaAnchor: number,
  extraGraceIlvl: number
): { gapIlvl: number; efficiencyMult: number; referenceIlvl: number } {
  const weaponLag = computeModuleCalibrationLag(moduleIlvl, weaponProjRefIlvl, extraGraceIlvl);
  if (stageAreaAnchor >= CALIBRATION_LAG_START_ILVL) {
    const stageLag = computeStageVoidDecay(moduleIlvl, stageAreaAnchor, extraGraceIlvl);
    if (stageLag.efficiencyMult <= weaponLag.efficiencyMult) {
      return {
        gapIlvl: stageLag.gapIlvl,
        efficiencyMult: stageLag.efficiencyMult,
        referenceIlvl: stageAreaAnchor,
      };
    }
  }
  return {
    gapIlvl: weaponLag.gapIlvl,
    efficiencyMult: weaponLag.efficiencyMult,
    referenceIlvl: weaponProjRefIlvl,
  };
}

function applyModifierToEnvelope(
  env: PendingModifiers,
  item: ModuleItem,
  slotIndex: number,
  ordinalInBlock: number,
  referenceIlvl: number,
  slotCalibrationLag: Record<number, SlotCalibrationLag>,
  slotModifierSaturation: Record<number, SlotModifierSaturation>,
  calibrationGraceAdd = 0,
  calibrationImmune = false,
  stageAreaAnchor = 0,
  sharedEfficiencyMult = 1
): void {
  env.slotIndices.push(slotIndex);

  const {
    gapIlvl,
    efficiencyMult,
    referenceIlvl: effectiveRefIlvl,
  } = calibrationImmune
    ? { gapIlvl: 0, efficiencyMult: 1, referenceIlvl }
    : resolveSlotVoidDecay(item.itemLevel, referenceIlvl, stageAreaAnchor, calibrationGraceAdd);
  if (efficiencyMult < 1) {
    slotCalibrationLag[slotIndex] = {
      gapIlvl,
      efficiencyMult,
      referenceIlvl: effectiveRefIlvl,
    };
    const slotDrag = Math.max(0.8, 1 - (1 - efficiencyMult) * 0.2);
    env.calibrationDamageMult = Math.max(
      0.62,
      Number((env.calibrationDamageMult * slotDrag).toFixed(4))
    );
  }

  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  const satWeight = getModifierSaturationWeight(ordinalInBlock);
  if (satWeight < 1) {
    slotModifierSaturation[slotIndex] = {
      ordinal: ordinalInBlock,
      effectivenessMult: satWeight,
    };
    const satSlotDrag = Math.max(0.84, 1 - (1 - satWeight) * 0.26);
    env.saturationDamageMult = Math.max(
      0.66,
      Number((env.saturationDamageMult * satSlotDrag).toFixed(4))
    );
  }

  const statMult = efficiencyMult * satWeight * sharedEfficiencyMult;

  if (item.cooldownDelta < 0) {
    env.cooldownReductionSum += -item.cooldownDelta * statMult;
  } else if (item.cooldownDelta > 0) {
    env.cooldownPenaltySum += item.cooldownDelta;
  }

  if (item.attackSpeedMult && item.attackSpeedMult > 1) {
    env.attackSpeedBonusAdd += (item.attackSpeedMult - 1) * statMult;
  } else if (item.attackSpeedMult && item.attackSpeedMult > 0 && item.attackSpeedMult < 1) {
    env.attackSpeedPenaltyMult *= item.attackSpeedMult;
  }

  if (item.damageMult !== undefined) {
    if (item.damageMult >= 1) {
      env.additiveDamageBonus += (item.damageMult - 1) * statMult;
    } else if (item.damageMult > 0) {
      env.damagePenaltyMult *= item.damageMult;
    }
  }
  if (item.bonusDamageAdd) {
    env.additiveDamageBonus += item.bonusDamageAdd * statMult;
  }
  if (item.speedMult) env.speedMult *= item.speedMult;
  if (item.pierceAdd) env.pierceAdd += item.pierceAdd;
  if (item.bounceAdd) env.bounceAdd += item.bounceAdd;
  if (item.homingAdd) env.homingAdd += item.homingAdd;
  if (item.homingMaxTurnDeg) env.homingMaxTurnDeg += item.homingMaxTurnDeg;
  if (item.spreadAddDeg) env.spreadAddDeg += item.spreadAddDeg;
  if (item.spreadMult && item.spreadMult > 0) env.spreadMult *= item.spreadMult;
  if (item.critChanceAdd) env.critChanceAdd += item.critChanceAdd * statMult;
  if (item.critMultAdd) env.critMultAdd += item.critMultAdd * statMult;
  if (item.lifetimeMult && item.lifetimeMult > 0) env.lifetimeMult *= item.lifetimeMult;
  if (item.aoeMult && item.aoeMult > 0) env.aoeMult *= item.aoeMult;
  if (item.burningBonusMult && item.burningBonusMult > 0) {
    env.burningBonusMultAdd += item.burningBonusMult * statMult;
  }
  if (item.armorShredMult && item.armorShredMult > 0) {
    env.armorShredMultAdd += item.armorShredMult * statMult;
  }
  if (item.forkCount && item.forkCount > 0) {
    // Cap fork split count at 3 even if stacked; keep best forkDamageMult (scaled by saturation on 4th+ mod)
    env.forkCount = Math.min(3, Math.max(env.forkCount, item.forkCount));
    env.forkDamageMult = Math.max(
      env.forkDamageMult,
      Number(((item.forkDamageMult ?? 0.58) * (satWeight < 1 ? 0.5 + 0.5 * satWeight : 1)).toFixed(4))
    );
  }
  if (item.anchorDamageBonus && item.anchorDamageBonus > 0) {
    env.anchorDamageBonus = Math.min(0.95, env.anchorDamageBonus + item.anchorDamageBonus * statMult);
  }
  if (item.anchorAttackSpeedBonus && item.anchorAttackSpeedBonus > 0) {
    env.anchorAttackSpeedBonus = Math.min(
      0.75,
      env.anchorAttackSpeedBonus + item.anchorAttackSpeedBonus * statMult
    );
  }
  if (item.corkscrewAmplitude && item.corkscrewAmplitude > 0) {
    env.corkscrewAmplitude = Math.min(44, env.corkscrewAmplitude + item.corkscrewAmplitude * 0.85);
    env.corkscrewFrequency = Math.max(env.corkscrewFrequency, item.corkscrewFrequency ?? 14);
  }
  if (item.afterburnerDelay && item.afterburnerDelay > 0) {
    env.afterburnerDelay = Math.max(env.afterburnerDelay, item.afterburnerDelay);
    env.afterburnerSpeedMult = Math.min(
      2.5,
      Math.max(env.afterburnerSpeedMult, item.afterburnerSpeedMult ?? 1.85)
    );
    env.afterburnerDamageBonus = Math.min(
      0.85,
      env.afterburnerDamageBonus + (item.afterburnerDamageBonus ?? 0) * statMult
    );
  }
  if (item.thermiteIgniteDpsMult && item.thermiteIgniteDpsMult > 0) {
    env.thermiteIgniteDpsMult += item.thermiteIgniteDpsMult * statMult;
    env.thermiteIgniteDuration = Math.max(
      env.thermiteIgniteDuration,
      item.thermiteIgniteDuration ?? 2.4
    );
  }
  if (item.concussiveVulnBonus && item.concussiveVulnBonus > 0) {
    env.concussiveVulnBonus = Math.min(
      0.95,
      env.concussiveVulnBonus + item.concussiveVulnBonus * statMult
    );
  }
  if (item.staticChainJumps && item.staticChainJumps > 0) {
    env.staticChainJumps = Math.min(5, env.staticChainJumps + item.staticChainJumps);
    env.staticChainRange = Math.max(env.staticChainRange, item.staticChainRange ?? 130);
    env.staticChainDamageMult = Math.max(
      env.staticChainDamageMult,
      (item.staticChainDamageMult ?? 0.42) * statMult
    );
  }
  if (item.chargeOnHit && item.chargeOnHit > 0) {
    env.chargeOnHit = Math.min(2, env.chargeOnHit + item.chargeOnHit);
  }
  if (item.rimeStacksOnHit && item.rimeStacksOnHit > 0) {
    env.rimeStacksAdd = Math.min(2, env.rimeStacksAdd + item.rimeStacksOnHit);
  }
  if (item.shatterBonusMult && item.shatterBonusMult > 0) {
    env.shatterBonusMult = Math.min(
      0.95,
      env.shatterBonusMult + item.shatterBonusMult * statMult
    );
  }
  if (item.shatterSplintersAdd && item.shatterSplintersAdd > 0) {
    env.shatterSplintersAdd = Math.min(4, env.shatterSplintersAdd + item.shatterSplintersAdd);
  }
  if (item.corrosiveStacksOnHit && item.corrosiveStacksOnHit > 0) {
    env.corrosiveStacksAdd = Math.min(2, env.corrosiveStacksAdd + item.corrosiveStacksOnHit);
    env.corrosiveDpsMult = Math.max(
      env.corrosiveDpsMult,
      (item.corrosiveDpsMult ?? 0.34) * statMult
    );
  }
  if (item.corrosiveTickSpeedMult && item.corrosiveTickSpeedMult > 0) {
    env.corrosiveTickSpeedMult = Math.min(
      0.85,
      env.corrosiveTickSpeedMult + item.corrosiveTickSpeedMult * statMult
    );
  }
  if (item.corrosiveBoilMult && item.corrosiveBoilMult > 0) {
    env.corrosiveBoilMult = Math.min(
      1.15,
      Math.max(env.corrosiveBoilMult, item.corrosiveBoilMult * statMult)
    );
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
    if (item.wingtipSpanPx && item.wingtipSpanPx > 0) {
      env.wingtipSpanPx = Math.max(env.wingtipSpanPx, item.wingtipSpanPx);
    }
    if (item.wingtipConvergeDeg && item.wingtipConvergeDeg > 0) {
      env.wingtipConvergeDeg = Math.max(env.wingtipConvergeDeg, item.wingtipConvergeDeg);
    }
    if (item.castPattern === 'ring') {
      env.pattern = 'ring';
    } else if (item.castPattern === 'wingtip') {
      if (env.pattern !== 'ring') env.pattern = 'wingtip';
    } else if (env.pattern === 'single') {
      env.pattern = item.castPattern ?? 'fan';
    }
  }

  // Mythic Ordnance Aspect propagation (Unique-Per-Mythic enforced in compileCastPlan)
  if (item.fractureDuration && item.fractureDuration > 0 && item.fractureBonusMult) {
    env.fractureDuration = Math.max(env.fractureDuration, item.fractureDuration);
    env.fractureBonusMult = Math.max(env.fractureBonusMult, item.fractureBonusMult);
  }
  if (item.rippleStaggerSec && item.rippleStaggerSec > 0) {
    env.rippleStaggerSec = Math.max(env.rippleStaggerSec, item.rippleStaggerSec);
  }
  if (item.pierceDamageRamp && item.pierceDamageRamp > 0) {
    env.pierceDamageRamp = Math.max(env.pierceDamageRamp, item.pierceDamageRamp);
    env.pierceDamageRampMax = Math.max(
      env.pierceDamageRampMax,
      item.pierceDamageRampMax ?? 0.42
    );
  }
  if (item.eliteBossBonusMult && item.eliteBossBonusMult > 0) {
    env.eliteBossBonusMult = Math.max(env.eliteBossBonusMult, item.eliteBossBonusMult);
  }
  if (item.mythicAspectId && !env.mythicAspects.includes(item.mythicAspectId)) {
    env.mythicAspects.push(item.mythicAspectId);
  }
}

function compileEnvelopeForProjectile(
  entries: IndexedModule[],
  referenceIlvl: number,
  slotCalibrationLag: Record<number, SlotCalibrationLag>,
  slotModifierSaturation: Record<number, SlotModifierSaturation>,
  calibrationGraceAdd = 0,
  calibrationImmune = false,
  stageAreaAnchor = 0
): PendingModifiers {
  const env = createEmptyModifiers();
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    applyModifierToEnvelope(
      env,
      entry.module,
      entry.slotIndex,
      i + 1,
      referenceIlvl,
      slotCalibrationLag,
      slotModifierSaturation,
      calibrationGraceAdd,
      calibrationImmune,
      stageAreaAnchor,
      entry.sharedEfficiencyMult ?? 1
    );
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
  if (item.pierceAdd) {
    node.pierce += item.pierceAdd;
    if (node.projectileType === 'ball_lightning' && node.ballZapTargets > 0) {
      node.ballZapTargets = Math.min(6, node.ballZapTargets + item.pierceAdd);
    }
  }
  if (item.bounceAdd) node.bounces += item.bounceAdd;
  if (item.homingAdd) node.homing += item.homingAdd;
  if (item.chargeOnHit && item.chargeOnHit > 0) {
    node.chargeOnHit = Math.min(3, node.chargeOnHit + item.chargeOnHit);
  }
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
  bonusPierceFromTrigger = 0,
  mawBonuses?: CompiledMawBonuses,
  defenseProfile?: CompiledDefenseProfile,
  resonantStatusBonusFromTrigger = 0,
  parentMulticastCount = 1
): CastNode {
  const baseDamage = proj.baseDamage ?? 14;
  const baseSpeed = proj.baseSpeed ?? 640;
  const baseRadius = proj.bulletRadius ?? 5;
  const baseLife = proj.lifetime ?? 1.3;
  const baseSpread = proj.baseSpreadDeg ?? 3;

  // Positive modifier % Dmg bonuses combine additively; negative/multicast penalties, Endless Dark calibration drag,
  // and 4th+ modifier saturation multiply cleanly.
  const envDamageMult = Math.max(
    0.1,
    (1 + env.additiveDamageBonus) *
      env.damagePenaltyMult *
      env.calibrationDamageMult *
      env.saturationDamageMult
  );
  const rawChainDamageMult = inheritedDamageMult * envDamageMult;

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
  const cadenceMult = getWeaponCadenceMult(weapon, mawBonuses, defenseProfile);
  const castInterval = Math.max(
    0.065,
    Number((rawCastSec / cadenceMult).toFixed(3))
  );

  const specialty = weapon.chassisSpecialty;
  const isCompactPowerhouse = specialty === 'compact_powerhouse';
  const isThermalIgniter = specialty === 'thermal_igniter';
  const isBlastBroadhead = specialty === 'blast_broadhead';

  const effectiveCritChanceAdd = applyCritChanceDiminishingReturns(
    env.critChanceAdd + (mawBonuses?.critChanceAdd ?? 0)
  );
  const resolvedCritChance = Math.min(
    0.92,
    Number(((proj.critChance ?? 0) + effectiveCritChanceAdd).toFixed(4))
  );
  const baseCritMult = proj.critMult && proj.critMult > 1 ? proj.critMult : 1.55;
  const effectiveCritMultAdd = applyCritMultDiminishingReturns(
    env.critMultAdd +
      (isCompactPowerhouse ? 0.25 : 0) +
      (defenseProfile?.imprintCritMultAdd ?? 0) +
      (mawBonuses?.critMultAdd ?? 0)
  );
  const resolvedCritMult =
    resolvedCritChance > 0
      ? Number((baseCritMult + effectiveCritMultAdd).toFixed(3))
      : 1;

  const rawBurningBonus =
    (proj.burningBonusMult ?? 0) + env.burningBonusMultAdd + (isThermalIgniter ? 0.12 : 0);
  const payloadBoost =
    depth >= 1
      ? Math.max(1, parentMulticastCount) *
        env.count *
        rawChainDamageMult *
        (1 + env.forkCount * env.forkDamageMult) *
        (1 + resolvedCritChance * (resolvedCritMult - 1))
      : 1;
  const overloadThreshold =
    PAYLOAD_OVERLOAD_THRESHOLD *
    (specialty === 'heavy_ten_bore' ? TEN_BORE_OVERLOAD_THRESHOLD_MULT : 1);
  const overloadMult = getPayloadOverloadMult(payloadBoost, overloadThreshold);
  const chainDamageMult = Number((rawChainDamageMult * overloadMult).toFixed(4));

  // Stacking Wingtip Pods with another multicast (e.g. Triple Fan) widens the salvo instead of acting as a free Choke.
  const isStackedWingtip = env.multicastApplied >= 2 && env.pattern === 'wingtip';
  const resolvedSpreadMult = Math.max(0.25, Number(env.spreadMult.toFixed(3)));
  const rawSpread = Math.max(
    0,
    baseSpread + env.spreadAddDeg + weapon.baseStats.spreadDeg + (isStackedWingtip ? 10 : 0)
  );
  const resolvedSpreadDeg = Number((rawSpread * resolvedSpreadMult).toFixed(1));
  const resolvedWingtipConvergeDeg = isStackedWingtip ? 0 : env.wingtipConvergeDeg;

  // See docs/decisions/0002-experimental-ordnance-and-maw-chassis-balance.md
  const broadheadAoeFactor = isBlastBroadhead ? 1.18 : 1;
  const broadheadZoneDurFactor = isBlastBroadhead ? 1.15 : 1;
  const resolvedAoeMult = Math.min(
    isBlastBroadhead ? 2.0 : 1.85,
    Math.max(0.5, env.aoeMult * broadheadAoeFactor)
  );
  const resolvedLifetime = Number(
    Math.min(9.0, Math.max(0.25, baseLife * env.lifetimeMult + env.afterburnerDelay)).toFixed(2)
  );
  let resolvedIgniteDpsMult =
    env.thermiteIgniteDpsMult > 0
      ? proj.igniteDpsMult && proj.igniteDpsMult > 0
        ? Number((proj.igniteDpsMult * (1 + Math.min(0.65, env.thermiteIgniteDpsMult * 1.1))).toFixed(4))
        : Number(Math.min(0.9, env.thermiteIgniteDpsMult).toFixed(4))
      : proj.igniteDpsMult ?? 0;
  let resolvedIgniteDuration =
    env.thermiteIgniteDpsMult > 0
      ? Math.max(proj.igniteDuration ?? 0, env.thermiteIgniteDuration)
      : proj.igniteDuration ?? 0;
  if (isThermalIgniter) {
    if (depth === 0 && resolvedIgniteDpsMult <= 0) {
      resolvedIgniteDpsMult = 0.2;
      resolvedIgniteDuration = Math.max(resolvedIgniteDuration, 2.2);
    } else if (resolvedIgniteDpsMult > 0) {
      resolvedIgniteDpsMult = Number(Math.min(1.25, resolvedIgniteDpsMult * 1.25).toFixed(4));
    }
  }
  const zoneRadiusCap = isBlastBroadhead ? 124 : 115;
  const vortexRadiusCap = isBlastBroadhead ? 120 : 112;
  const resolvedZoneRadius = proj.zoneRadius
    ? Math.min(zoneRadiusCap, Math.round(proj.zoneRadius * resolvedAoeMult))
    : 0;
  const resolvedVortexRadius = proj.vortexRadius
    ? Math.min(
        vortexRadiusCap,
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
  const mawDamageMult = mawBonuses?.damageMult ?? 1;

  return {
    projectileType,
    projectileName: proj.name,
    damage: Math.max(
      1,
      Math.round(baseDamage * chainDamageMult * weapon.baseStats.damageMult * mawDamageMult)
    ),
    chainDamageMult,
    overloadMult: Number(overloadMult.toFixed(4)),
    speed: Math.max(
      115,
      Math.round(
        baseSpeed *
          env.speedMult *
          weapon.baseStats.velocityMult *
          (depth >= 1 ? defenseProfile?.imprintTriggerSpeedMult ?? 1 : 1)
      )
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
    igniteDpsMult: resolvedIgniteDpsMult,
    igniteDuration: resolvedIgniteDuration,
    burningBonusMult: Number(
      (depth >= 1
        ? getOverloadedBurningBonus(payloadBoost, rawBurningBonus, overloadThreshold)
        : rawBurningBonus
      ).toFixed(4)
    ),
    chainJumps: proj.chainJumps ?? 0,
    chainRange: proj.chainRange ?? 0,
    chainFalloff: proj.chainFalloff ?? 0.75,
    loneBonusMult: proj.loneBonusMult ?? 0,
    bounceDamageRamp: proj.bounceDamageRamp ?? 0,
    bounceSpeedRamp: proj.bounceSpeedRamp ?? 0,
    maxBounceStacks: proj.maxBounceStacks ?? 0,
    zoneRadius: resolvedZoneRadius,
    zoneDuration: proj.zoneDuration
      ? Number(
          (
            proj.zoneDuration *
            Math.min(1.5, Math.sqrt(env.lifetimeMult)) *
            broadheadZoneDurFactor
          ).toFixed(2)
        )
      : 0,
    zoneDpsMult: proj.zoneDpsMult
      ? Number((proj.zoneDpsMult * (isThermalIgniter ? 1.15 : 1)).toFixed(4))
      : 0,
    zoneTickInterval: proj.zoneTickInterval ?? 0.25,
    zoneTriggerIcdSec: isBlastBroadhead ? 0.38 : 0.45,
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
      ? Number(
          (
            proj.vortexDuration *
            Math.min(1.45, Math.sqrt(env.lifetimeMult)) *
            broadheadZoneDurFactor
          ).toFixed(2)
        )
      : 0,
    vortexPullSpeed: proj.vortexPullSpeed ?? 0,
    vortexDpsMult: proj.vortexDpsMult ?? 0,
    vortexBossBonusMult: proj.vortexBossBonusMult ?? 0,
    slagSplitCount: proj.slagSplitCount ?? 0,
    slagDamageMult: proj.slagDamageMult ?? 0,
    scorchedDuration: proj.scorchedDuration ?? 0,
    scorchedBonusMult: proj.scorchedBonusMult
      ? Number((proj.scorchedBonusMult * (isThermalIgniter ? 1.25 : 1)).toFixed(4))
      : 0,
    sunderDuration: proj.sunderDuration ?? 0,
    sunderBonusMult: proj.sunderBonusMult ?? 0,
    wispCount: proj.wispCount ?? 0,
    wispDamageMult: proj.wispDamageMult ?? 0,
    armorShredMult: Number(
      (
        (proj.armorShredMult ?? 0) +
        env.armorShredMultAdd +
        (mawBonuses?.armorShredAdd ?? 0) +
        (defenseProfile?.imprintArmorShredAdd ?? 0)
      ).toFixed(4)
    ),
    forkCount: env.forkCount,
    forkDamageMult: env.forkDamageMult,
    beamRange: proj.beamRange
      ? Math.min(1320, Math.round(proj.beamRange * Math.sqrt(env.lifetimeMult)))
      : 0,
    beamWidth: proj.beamWidth
      ? Math.min(28, Math.round(proj.beamWidth * Math.sqrt(resolvedAoeMult)))
      : 0,
    orbitRadius: proj.orbitRadius
      ? Math.min(115, Math.round(proj.orbitRadius * Math.sqrt(resolvedAoeMult)))
      : 0,
    orbitAngularSpeed: proj.orbitAngularSpeed ?? 0,
    orbitMaxActive: proj.orbitMaxActive ?? 0,
    orbitHitCooldown: proj.orbitHitCooldown ?? 0,
    sirenDropDelay: proj.sirenDropDelay ?? 0,
    chaffClearCap: proj.chaffClearCap
      ? Math.min(3, proj.chaffClearCap + (resolvedAoeMult >= 1.35 ? 1 : 0))
      : 0,
    chaffClearChance:
      proj.chaffClearCap && (proj.chaffClearChance ?? 0.45) > 0
        ? Number(
            Math.max(
              0.06,
              Math.min(
                0.6,
                (proj.chaffClearChance ?? 0.45) *
                  (env.count > 1 ? 1 / Math.pow(env.count, 0.75) : 1) *
                  (depth >= 1 ? 0.6 : 1)
              )
            ).toFixed(3)
          )
        : 0,
    chaffDamagePerClear: proj.chaffDamagePerClear ?? 0,
    rimeStacksOnHit: Math.min(3, (proj.rimeStacksOnHit ?? 0) + env.rimeStacksAdd),
    rimeFractureCount: proj.rimeFractureCount ?? 0,
    rimeFractureDmgMult: proj.rimeFractureDmgMult ?? 0,
    spireRadius: proj.spireRadius
      ? Math.min(165, Math.round(proj.spireRadius * Math.sqrt(resolvedAoeMult)))
      : 0,
    spirePulseCount: proj.spirePulseCount ?? 0,
    spirePulseInterval: proj.spirePulseInterval ?? 0,
    spireNovaShards: proj.spireNovaShards ?? 0,
    pincerArcSpanPx: proj.pincerArcSpanPx
      ? Math.max(
          28,
          Math.min(96, Math.round(proj.pincerArcSpanPx * Math.max(0.55, resolvedSpreadMult)))
        )
      : 0,
    pincerClapBonusMult: proj.pincerClapBonusMult ?? 0,
    pincerShatterPotency: proj.pincerShatterPotency ?? 0,
    shatterBonusMult: Number(env.shatterBonusMult.toFixed(4)),
    shatterSplintersAdd: env.shatterSplintersAdd,
    corrosiveStacksOnHit: Math.min(3, (proj.corrosiveStacksOnHit ?? 0) + env.corrosiveStacksAdd),
    corrosiveDpsMult:
      env.corrosiveDpsMult > 0
        ? proj.corrosiveDpsMult && proj.corrosiveDpsMult > 0
          ? Number(Math.min(0.85, proj.corrosiveDpsMult * 1.25).toFixed(4))
          : Number(env.corrosiveDpsMult.toFixed(4))
        : proj.corrosiveDpsMult ?? 0,
    corrosiveSplashRadius: proj.corrosiveSplashRadius
      ? Math.min(82, Math.round(proj.corrosiveSplashRadius * Math.sqrt(resolvedAoeMult)))
      : 0,
    bellowsMaxRadius: proj.bellowsMaxRadius
      ? Math.min(78, Math.round(proj.bellowsMaxRadius * Math.sqrt(resolvedAoeMult)))
      : 0,
    waspSwarmCount: proj.waspSwarmCount ?? 0,
    waspCorrodedBonusPerStack: proj.waspCorrodedBonusPerStack ?? 0,
    corrosiveTickSpeedMult: Number(env.corrosiveTickSpeedMult.toFixed(4)),
    corrosiveBoilMult: Number(env.corrosiveBoilMult.toFixed(4)),
    anchorDamageBonus: Number(env.anchorDamageBonus.toFixed(4)),
    anchorAttackSpeedBonus: Number(env.anchorAttackSpeedBonus.toFixed(4)),
    corkscrewAmplitude: Number(env.corkscrewAmplitude.toFixed(1)),
    corkscrewFrequency: env.corkscrewFrequency,
    afterburnerDelay: env.afterburnerDelay,
    afterburnerSpeedMult: env.afterburnerSpeedMult,
    afterburnerDamageBonus: Number(env.afterburnerDamageBonus.toFixed(4)),
    concussiveVulnBonus: Number(env.concussiveVulnBonus.toFixed(4)),
    staticChainJumps: env.staticChainJumps,
    staticChainRange: env.staticChainRange,
    staticChainDamageMult: Number(env.staticChainDamageMult.toFixed(4)),
    chargeOnHit: Math.min(
      3,
      (proj.chargeOnHit ?? (projectileType === 'arc' || projectileType === 'ball_lightning' ? 1 : 0)) +
        env.chargeOnHit
    ),
    ballZapInterval: proj.ballZapInterval ?? (projectileType === 'ball_lightning' ? 0.3 : 0),
    ballZapRange:
      proj.ballZapRange || projectileType === 'ball_lightning'
        ? Math.min(185, Math.round((proj.ballZapRange ?? 120) * Math.sqrt(resolvedAoeMult)))
        : 0,
    ballZapTargets:
      projectileType === 'ball_lightning'
        ? Math.min(6, (proj.ballZapTargets ?? 2) + env.pierceAdd)
        : 0,
    ballZapDamageMult: proj.ballZapDamageMult ?? (projectileType === 'ball_lightning' ? 0.45 : 0),
    ballMaxActive: proj.ballMaxActive ?? (projectileType === 'ball_lightning' ? 3 : 0),
    count: env.count,
    pattern:
      env.count > 1
        ? env.pattern === 'single'
          ? 'fan'
          : env.pattern
        : 'single',
    wingtipSpanPx: env.wingtipSpanPx,
    wingtipConvergeDeg: resolvedWingtipConvergeDeg,
    fractureDuration: env.fractureDuration,
    fractureBonusMult: Number(env.fractureBonusMult.toFixed(4)),
    rippleStaggerSec: env.rippleStaggerSec,
    pierceDamageRamp: Number(env.pierceDamageRamp.toFixed(4)),
    pierceDamageRampMax: Number(env.pierceDamageRampMax.toFixed(4)),
    eliteBossBonusMult: Number(env.eliteBossBonusMult.toFixed(4)),
    resonantStatusBonusMult: Number(resonantStatusBonusFromTrigger.toFixed(4)),
    mythicAspects: env.mythicAspects.length > 0 ? [...env.mythicAspects] : undefined,
    slotIndices: [...env.slotIndices, slotIndex],
    projectileSlotIndex: slotIndex,
    depth,
    castInterval,
    triggers: [],
  };
}

function buildEmptyWeaponFallbackPrimer(
  weapon: WeaponItem,
  mawBonuses?: CompiledMawBonuses,
  defenseProfile?: CompiledDefenseProfile
): CastNode {
  const cadenceMult = getWeaponCadenceMult(weapon, mawBonuses, defenseProfile);
  return {
    projectileType: 'rivet',
    projectileName: 'Brass Primer',
    damage: Math.max(
      1,
      Math.round(10 * weapon.baseStats.damageMult * (mawBonuses?.damageMult ?? 1))
    ),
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
    beamRange: 0,
    beamWidth: 0,
    orbitRadius: 0,
    orbitAngularSpeed: 0,
    orbitMaxActive: 0,
    orbitHitCooldown: 0,
    sirenDropDelay: 0,
    chaffClearCap: 0,
    chaffClearChance: 0,
    chaffDamagePerClear: 0,
    rimeStacksOnHit: 0,
    rimeFractureCount: 0,
    rimeFractureDmgMult: 0,
    spireRadius: 0,
    spirePulseCount: 0,
    spirePulseInterval: 0,
    spireNovaShards: 0,
    pincerArcSpanPx: 0,
    pincerClapBonusMult: 0,
    pincerShatterPotency: 0,
    shatterBonusMult: 0,
    shatterSplintersAdd: 0,
    corrosiveStacksOnHit: 0,
    corrosiveDpsMult: 0,
    corrosiveSplashRadius: 0,
    bellowsMaxRadius: 0,
    waspSwarmCount: 0,
    waspCorrodedBonusPerStack: 0,
    corrosiveTickSpeedMult: 0,
    corrosiveBoilMult: 0,
    anchorDamageBonus: 0,
    anchorAttackSpeedBonus: 0,
    corkscrewAmplitude: 0,
    corkscrewFrequency: 0,
    afterburnerDelay: 0,
    afterburnerSpeedMult: 1,
    afterburnerDamageBonus: 0,
    concussiveVulnBonus: 0,
    staticChainJumps: 0,
    staticChainRange: 0,
    staticChainDamageMult: 0,
    chargeOnHit: 0,
    ballZapInterval: 0,
    ballZapRange: 0,
    ballZapTargets: 0,
    ballZapDamageMult: 0,
    ballMaxActive: 0,
    count: 1,
    pattern: 'single',
    wingtipSpanPx: 0,
    wingtipConvergeDeg: 0,
    fractureDuration: 0,
    fractureBonusMult: 0,
    rippleStaggerSec: 0,
    pierceDamageRamp: 0,
    pierceDamageRampMax: 0,
    eliteBossBonusMult: 0,
    resonantStatusBonusMult: 0,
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

interface ForkedSplitContext {
  splitTriggerSlotIndex: number;
  laneItems: IndexedModule[][];
  laneCount: 2 | 3;
}

interface CompileContext {
  weapon: WeaponItem;
  mawBonuses?: CompiledMawBonuses;
  defenseProfile?: CompiledDefenseProfile;
  stageAreaAnchor: number;
  calibrationImmune: boolean;
  calibrationGraceAdd: number;
  warnings: string[];
  slotDepths: Record<number, number>;
  slotBlockIndex: Record<number, number>;
  slotLane: Record<number, SlotLane>;
  unusedSlots: Record<number, boolean>;
  slotCalibrationLag: Record<number, SlotCalibrationLag>;
  slotModifierSaturation: Record<number, SlotModifierSaturation>;
  forkedSplit?: ForkedSplitContext;
  physicalSlotLane?: Record<number, SlotLane>;
}

interface ResolvedTriggerBindingMeta {
  trigMult: number;
  trigLag: { gapIlvl: number; efficiencyMult: number; referenceIlvl: number };
  resolvedMaxPulses: number | undefined;
}

interface TriggerCastDrag {
  overheadSec: number;
  childDragSec: number;
  trigAtkSpd: number;
}

interface CompileProjectileGroupOptions {
  depth: number;
  blockIdx: number;
  lane: SlotLane;
  inheritedDamageMult: number;
  bonusPierceFromTrigger: number;
  resonantStatusBonusFromTrigger: number;
  parentMulticastCount: number;
}

function recordSlotPosition(
  ctx: CompileContext,
  slotIndex: number,
  depth: number,
  blockIdx: number,
  lane: SlotLane
): void {
  ctx.slotDepths[slotIndex] = depth;
  ctx.slotBlockIndex[slotIndex] = blockIdx;
  ctx.slotLane[slotIndex] = ctx.physicalSlotLane?.[slotIndex] ?? lane;
}

function markOrphanBackwardModifier(ctx: CompileContext, entry: IndexedModule): void {
  ctx.unusedSlots[entry.slotIndex] = true;
  ctx.warnings.push(
    `${entry.module.name} at Slot ${entry.slotIndex + 1} has no preceding projectile.`
  );
}

function markOrphanTrigger(ctx: CompileContext, entry: IndexedModule): void {
  ctx.unusedSlots[entry.slotIndex] = true;
  ctx.warnings.push(
    `${entry.module.name} at Slot ${entry.slotIndex + 1} needs a projectile before it to trigger from.`
  );
}

function computeTriggerBinding(
  ctx: CompileContext,
  trigEntry: IndexedModule,
  parentProjIlvl: number,
  childDepth: number
): ResolvedTriggerBindingMeta {
  const trigRefIlvl = Math.max(ctx.weapon.itemLevel, parentProjIlvl);
  const trigLag = ctx.calibrationImmune
    ? { gapIlvl: 0, efficiencyMult: 1, referenceIlvl: trigRefIlvl }
    : resolveSlotVoidDecay(
        trigEntry.module.itemLevel,
        trigRefIlvl,
        ctx.stageAreaAnchor,
        ctx.calibrationGraceAdd
      );
  if (trigLag.efficiencyMult < 1) {
    ctx.slotCalibrationLag[trigEntry.slotIndex] = {
      gapIlvl: trigLag.gapIlvl,
      efficiencyMult: trigLag.efficiencyMult,
      referenceIlvl: trigLag.referenceIlvl,
    };
  }

  const depthAtten = TRIGGER_DEPTH_ATTENUATION[childDepth] ?? 0.5;
  const rawTrigMult = getTriggerDamageMultiplier(trigEntry.module);
  const trigMult = Number((rawTrigMult * trigLag.efficiencyMult * depthAtten).toFixed(4));

  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  // Cap nested D2+ Pulse Relay to 2 pulses to prevent geometric 3x3 / 4x4 pulse runaway while D1 keeps full 3 pulses
  const resolvedMaxPulses =
    trigEntry.module.triggerEvent === 'onTimer' && trigEntry.module.maxPulses
      ? childDepth >= 2
        ? Math.min(2, trigEntry.module.maxPulses)
        : trigEntry.module.maxPulses
      : trigEntry.module.maxPulses;

  return { trigMult, trigLag, resolvedMaxPulses };
}

function computeTriggerCastDrag(
  ctx: CompileContext,
  trigMod: ModuleItem,
  trigLagEfficiency: number,
  childPayloads: CastNode[]
): TriggerCastDrag {
  // Propagate trigger overhead + heavy child payload cast-time drag onto parent block.
  // Dreadnought Ten-Bore specialized chassis trims trigger cast-time drag by 20%.
  const cadenceMult = getWeaponCadenceMult(ctx.weapon, ctx.mawBonuses, ctx.defenseProfile);
  const dragMult = ctx.weapon.chassisSpecialty === 'heavy_ten_bore' ? 0.75 : 1.0;
  let totalChildDrag = 0;
  for (const payload of childPayloads) {
    const childRawCast = payload.castInterval * cadenceMult;
    totalChildDrag +=
      Math.max(0, childRawCast - TRIGGER_DRAG_REF_SEC) * TRIGGER_DRAG_RATIO * dragMult;
  }
  const overheadSec = (trigMod.cooldownDelta * dragMult) / cadenceMult;
  const childDragSec = totalChildDrag / cadenceMult;
  const trigAtkSpd =
    trigMod.attackSpeedMult && trigMod.attackSpeedMult > 1
      ? 1 + (trigMod.attackSpeedMult - 1) * trigLagEfficiency
      : trigMod.attackSpeedMult && trigMod.attackSpeedMult > 0
        ? trigMod.attackSpeedMult
        : 1;
  return { overheadSec, childDragSec, trigAtkSpd };
}

function compileProjectileGroup(
  ctx: CompileContext,
  items: IndexedModule[],
  projCursor: number,
  pendingEntries: IndexedModule[],
  opts: CompileProjectileGroupOptions
): { node: CastNode; nextIdx: number } {
  const entry = items[projCursor];

  // Consume immediately following explicit backward modifiers (e.g. Retro-Link Coupler)
  // straight into this projectile's envelope so they share full additive +Dmg%, DR,
  // Endless Dark Calibration Lag, and 4th+ Modifier Saturation math cleanly.
  const backwardEntries: IndexedModule[] = [];
  let nextCursor = projCursor + 1;
  while (nextCursor < items.length && isBackwardModifierOrMulticast(items[nextCursor].module)) {
    const backEntry = items[nextCursor];
    recordSlotPosition(ctx, backEntry.slotIndex, opts.depth, opts.blockIdx, opts.lane);
    backwardEntries.push(backEntry);
    nextCursor += 1;
  }

  const refIlvl = Math.max(ctx.weapon.itemLevel, entry.module.itemLevel);
  const env = compileEnvelopeForProjectile(
    [...pendingEntries, ...backwardEntries],
    refIlvl,
    ctx.slotCalibrationLag,
    ctx.slotModifierSaturation,
    ctx.calibrationGraceAdd,
    ctx.calibrationImmune,
    ctx.stageAreaAnchor
  );
  const node = buildNodeFromProjectile(
    entry.module,
    entry.slotIndex,
    env,
    ctx.weapon,
    opts.depth,
    opts.inheritedDamageMult,
    opts.bonusPierceFromTrigger,
    ctx.mawBonuses,
    ctx.defenseProfile,
    opts.resonantStatusBonusFromTrigger,
    opts.parentMulticastCount
  );

  const parentTriggerCarry = Number(
    (opts.inheritedDamageMult * env.damagePenaltyMult * env.calibrationDamageMult).toFixed(4)
  );
  const afterTriggerCursor = attachTrailingTriggerIfPresent(
    ctx,
    node,
    entry.module.itemLevel,
    parentTriggerCarry,
    items,
    nextCursor,
    opts.depth,
    opts.blockIdx,
    opts.lane,
    opts.parentMulticastCount
  );

  return { node, nextIdx: afterTriggerCursor };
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
  ctx: CompileContext,
  node: CastNode,
  parentProjIlvl: number,
  parentTriggerCarryMult: number,
  items: IndexedModule[],
  startIdx: number,
  depth: number,
  blockIdx: number,
  lane: SlotLane,
  parentMulticastCount = 1
): number {
  let cursor = startIdx;

  // Optional extensibility: consume explicit backward-applying modifiers first
  while (cursor < items.length && isBackwardModifierOrMulticast(items[cursor].module)) {
    const backEntry = items[cursor];
    recordSlotPosition(ctx, backEntry.slotIndex, depth, blockIdx, lane);
    applyBackwardModifierToNode(node, backEntry.module, backEntry.slotIndex, ctx.weapon);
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
  recordSlotPosition(ctx, trigEntry.slotIndex, depth, blockIdx, lane);

  const childDepth = depth + 1;
  const { trigMult, trigLag, resolvedMaxPulses } = computeTriggerBinding(
    ctx,
    trigEntry,
    parentProjIlvl,
    childDepth
  );

  // Forked Frame split trigger path: stem's final slot is a trigger splitting into 2 or 3 parallel lanes.
  // The stem may itself chain (`P → T → P → T ⇒ lanes`), so match on slot, never on depth.
  if (
    ctx.forkedSplit &&
    trigEntry.slotIndex === ctx.forkedSplit.splitTriggerSlotIndex
  ) {
    const { laneItems, laneCount } = ctx.forkedSplit;
    const widthAtten = BRANCH_WIDTH_ATTENUATION[laneCount] ?? 1.0;
    const laneTrigMult = Number((trigMult * widthAtten).toFixed(4));
    const childInheritedMult = Number((parentTriggerCarryMult * laneTrigMult).toFixed(4));
    const sharedEff = SHARED_STEM_MOD_EFFICIENCY[laneCount] ?? 1.0;

    // Shared stem modifiers between stem projectile and split trigger feed every lane at
    // SHARED_STEM_MOD_EFFICIENCY; multicasts are banned in the shared position in v1 (§3.4).
    const forwardedSharedMods: IndexedModule[] = [];
    for (const m of interveningMods) {
      if (m.module.kind === 'multicast') {
        recordSlotPosition(ctx, m.slotIndex, depth, blockIdx, 'stem');
        ctx.unusedSlots[m.slotIndex] = true;
        ctx.warnings.push(
          `${m.module.name} at Slot ${m.slotIndex + 1} is unused — Multicast can't feed multiple lanes.`
        );
      } else {
        forwardedSharedMods.push({ ...m, sharedEfficiencyMult: sharedEff });
      }
    }

    const bonusPierce =
      (trigEntry.module.pierceAdd ?? 0) + (trigEntry.module.resonantPayloadPierceAdd ?? 0);
    const resonantBonus = trigEntry.module.resonantStatusBonusMult ?? 0;
    const nextParentMulticast = parentMulticastCount * node.count;
    const boundPayloads: CastNode[] = [];

    for (let laneIdx = 0; laneIdx < laneCount; laneIdx += 1) {
      const entries = laneItems[laneIdx] ?? [];
      if (entries.length === 0) {
        ctx.warnings.push(`Lane ${laneIdx + 1} has no projectile and will not fire.`);
        continue;
      }

      const nested = parseTriggerPayload(
        ctx,
        entries,
        0,
        childDepth,
        childInheritedMult,
        bonusPierce,
        forwardedSharedMods,
        blockIdx,
        laneIdx,
        resonantBonus,
        nextParentMulticast
      );

      if (nested.payload) {
        const binding: TriggerBinding = {
          event: trigEntry.module.triggerEvent ?? 'onHit',
          delay: trigEntry.module.triggerDelay ?? 0.55,
          damageMult: laneTrigMult,
          maxBounceTriggers: trigEntry.module.maxBounceTriggers,
          pulseIntervalSec: trigEntry.module.pulseIntervalSec,
          zonePulseIntervalSec: trigEntry.module.zonePulseIntervalSec,
          maxPulses: resolvedMaxPulses,
          resonantStatusBonusMult: trigEntry.module.resonantStatusBonusMult,
          slotIndex: trigEntry.slotIndex,
          triggerName: trigEntry.module.name,
          laneIndex: laneIdx,
          payload: nested.payload,
        };
        node.triggers.push(binding);
        boundPayloads.push(nested.payload);

        // Mark any leftover modules in this lane after the first payload chain as unused
        if (nested.nextIdx < entries.length) {
          const leftover = entries.slice(nested.nextIdx);
          for (const extra of leftover) {
            recordSlotPosition(ctx, extra.slotIndex, childDepth, blockIdx, laneIdx);
            ctx.unusedSlots[extra.slotIndex] = true;
          }
          const slotList = leftover.map((e) => `#${e.slotIndex + 1}`).join(', ');
          ctx.warnings.push(
            `Unused module(s) at Slot ${slotList} in Lane ${laneIdx + 1} — each lane fires one payload chain.`
          );
        }
      } else {
        for (const item of entries) {
          recordSlotPosition(ctx, item.slotIndex, childDepth, blockIdx, laneIdx);
          ctx.unusedSlots[item.slotIndex] = true;
        }
        ctx.warnings.push(`Lane ${laneIdx + 1} has no projectile and will not fire.`);
      }
    }

    if (boundPayloads.length > 0) {
      // Clear any unused flag that an empty/failed lane might have stamped onto shared stem modifiers
      for (const m of forwardedSharedMods) {
        delete ctx.unusedSlots[m.slotIndex];
      }
      const { overheadSec, childDragSec, trigAtkSpd } = computeTriggerCastDrag(
        ctx,
        trigEntry.module,
        trigLag.efficiencyMult,
        boundPayloads
      );
      const addedSec = overheadSec + childDragSec;
      node.castInterval = Math.max(
        0.065,
        Number(((node.castInterval + addedSec) / trigAtkSpd).toFixed(3))
      );
    } else {
      ctx.unusedSlots[trigEntry.slotIndex] = true;
      for (const m of forwardedSharedMods) {
        ctx.unusedSlots[m.slotIndex] = true;
      }
      ctx.warnings.push(
        `${trigEntry.module.name} at Slot ${trigEntry.slotIndex + 1} needs a projectile after it to fire.`
      );
    }

    return scan + 1;
  }

  // Triggered payloads inherit parent multicast/calibration penalties & prior trigger multipliers,
  // NEVER double-dipping the parent projectile's own positive +Dmg% modifiers (Heavy Shot, Choke, etc.).
  const childInheritedMult = Number((parentTriggerCarryMult * trigMult).toFixed(4));

  const nested = parseTriggerPayload(
    ctx,
    items,
    scan + 1,
    childDepth,
    childInheritedMult,
    (trigEntry.module.pierceAdd ?? 0) + (trigEntry.module.resonantPayloadPierceAdd ?? 0),
    interveningMods,
    blockIdx,
    lane,
    trigEntry.module.resonantStatusBonusMult ?? 0,
    parentMulticastCount * node.count
  );

  if (nested.payload) {
    const binding: TriggerBinding = {
      event: trigEntry.module.triggerEvent ?? 'onHit',
      delay: trigEntry.module.triggerDelay ?? 0.55,
      damageMult: trigMult,
      maxBounceTriggers: trigEntry.module.maxBounceTriggers,
      pulseIntervalSec: trigEntry.module.pulseIntervalSec,
      zonePulseIntervalSec: trigEntry.module.zonePulseIntervalSec,
      maxPulses: resolvedMaxPulses,
      resonantStatusBonusMult: trigEntry.module.resonantStatusBonusMult,
      slotIndex: trigEntry.slotIndex,
      triggerName: trigEntry.module.name,
      payload: nested.payload,
    };
    node.triggers.push(binding);

    const { overheadSec, childDragSec, trigAtkSpd } = computeTriggerCastDrag(
      ctx,
      trigEntry.module,
      trigLag.efficiencyMult,
      [nested.payload]
    );
    const addedSec = overheadSec + childDragSec;
    node.castInterval = Math.max(
      0.065,
      Number(((node.castInterval + addedSec) / trigAtkSpd).toFixed(3))
    );
  } else {
    ctx.unusedSlots[trigEntry.slotIndex] = true;
    for (const m of interveningMods) {
      ctx.unusedSlots[m.slotIndex] = true;
    }
    ctx.warnings.push(
      `${trigEntry.module.name} at Slot ${trigEntry.slotIndex + 1} needs a projectile after it to fire.`
    );
  }

  return nested.nextIdx;
}

function parseTriggerPayload(
  ctx: CompileContext,
  items: IndexedModule[],
  startIdx: number,
  depth: number,
  inheritedDamageMult: number,
  bonusPierceFromTrigger: number,
  forwardedMods: IndexedModule[],
  blockIdx: number,
  lane: SlotLane,
  resonantStatusBonusFromTrigger = 0,
  parentMulticastCount = 1
): { payload: CastNode | null; nextIdx: number } {
  if (depth > MAX_CHAIN_DEPTH) {
    for (const m of forwardedMods) {
      ctx.unusedSlots[m.slotIndex] = true;
    }
    for (let i = startIdx; i < items.length; i += 1) {
      ctx.unusedSlots[items[i].slotIndex] = true;
    }
    ctx.warnings.push(`Trigger depth exceeds cap (${MAX_CHAIN_DEPTH}); deeper slots ignored.`);
    return { payload: null, nextIdx: items.length };
  }

  const pendingEntries: IndexedModule[] = [];
  for (const m of forwardedMods) {
    recordSlotPosition(ctx, m.slotIndex, depth, blockIdx, lane);
    pendingEntries.push(m);
  }

  if (startIdx >= items.length) {
    for (const entry of pendingEntries) {
      ctx.unusedSlots[entry.slotIndex] = true;
    }
    return { payload: null, nextIdx: startIdx };
  }

  let cursor = startIdx;

  while (cursor < items.length) {
    const entry = items[cursor];
    recordSlotPosition(ctx, entry.slotIndex, depth, blockIdx, lane);

    if (isForwardModifierOrMulticast(entry.module)) {
      pendingEntries.push(entry);
      cursor += 1;
      continue;
    }

    if (isBackwardModifierOrMulticast(entry.module)) {
      // No preceding projectile at this trigger depth -> unused
      markOrphanBackwardModifier(ctx, entry);
      cursor += 1;
      continue;
    }

    if (entry.module.kind === 'projectile') {
      const { node, nextIdx } = compileProjectileGroup(ctx, items, cursor, pendingEntries, {
        depth,
        blockIdx,
        lane,
        inheritedDamageMult,
        bonusPierceFromTrigger,
        resonantStatusBonusFromTrigger,
        parentMulticastCount,
      });
      return { payload: node, nextIdx };
    }

    if (entry.module.kind === 'trigger') {
      // Orphaned back-to-back trigger with no preceding projectile at this depth:
      // NEVER invent a phantom Brass Primer. Mark the stray trigger unused and keep
      // forwarding pending modifiers to the next real payload projectile.
      markOrphanTrigger(ctx, entry);
      cursor += 1;
      continue;
    }

    // Defensive guard against unrecognized module entries
    cursor += 1;
  }

  // Only trailing modifiers existed after trigger with no projectile -> unused, do NOT wrap or invent payload
  if (pendingEntries.length > 0) {
    for (const entry of pendingEntries) {
      ctx.unusedSlots[entry.slotIndex] = true;
    }
    const slotList = pendingEntries.map((e) => `#${e.slotIndex + 1}`).join(', ');
    ctx.warnings.push(`Unused modifier(s) at Slot ${slotList} — no projectile follows.`);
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

function formatTriggerLabel(trig: TriggerBinding): string {
  return trig.event === 'onHit'
    ? `On-Hit (${trig.damageMult.toFixed(2)}×)`
    : trig.event === 'onKill'
      ? `On-Kill 2× (${trig.damageMult.toFixed(2)}×)`
      : trig.event === 'onCrit'
        ? `On-Crit (${trig.damageMult.toFixed(2)}×)`
        : trig.event === 'onExpire'
          ? `On-Expire (${trig.damageMult.toFixed(2)}×)`
          : trig.event === 'onBounce'
            ? `On-Bounce (${trig.damageMult.toFixed(2)}×)`
            : trig.event === 'onShatter'
              ? `On-Shatter (${trig.damageMult.toFixed(2)}×)`
              : `Pulse Relay ${(trig.pulseIntervalSec ?? trig.delay).toFixed(2)}s (${trig.damageMult.toFixed(2)}×)`;
}

function formatNodeTree(node: CastNode): string {
  const countPrefix =
    node.count > 1
      ? node.pattern === 'ring'
        ? `${node.count}× Ring `
        : node.pattern === 'wingtip'
          ? `${node.count}× Wingtip `
          : `${node.count}× `
      : '';
  const tags: string[] = [];
  if (node.critChance > 0) {
    tags.push(
      node.critMult > 1.76
        ? `Crit ${Math.round(node.critChance * 100)}% (${node.critMult.toFixed(2)}×)`
        : `Crit ${Math.round(node.critChance * 100)}%`
    );
  }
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
  if (node.beamRange > 0) tags.push(`Beam ${node.beamRange}px`);
  if (node.orbitRadius > 0) tags.push(`Orbit ×${node.orbitMaxActive}`);
  if (node.sirenDropDelay > 0) tags.push(`Drop ${node.sirenDropDelay.toFixed(2)}s`);
  if (node.chaffClearCap > 0) {
    tags.push(`${Math.round(node.chaffClearChance * 100)}% Clear ≤${node.chaffClearCap}`);
  }
  if (node.rimeStacksOnHit > 0) tags.push(`Chill +${node.rimeStacksOnHit}`);
  if (node.spireRadius > 0) tags.push(`Spire ${node.spireRadius}px`);
  if (node.pincerClapBonusMult > 0) tags.push(`Clap ${node.pincerClapBonusMult.toFixed(2)}×`);
  if (node.shatterBonusMult > 0) tags.push(`Shatter +${Math.round(node.shatterBonusMult * 100)}%`);
  if (node.corrosiveStacksOnHit > 0) tags.push(`Corrode +${node.corrosiveStacksOnHit}`);
  if (node.bellowsMaxRadius > 0) tags.push(`Plume ${node.bellowsMaxRadius}px`);
  if (node.waspSwarmCount > 0) tags.push(`Wasps ×${node.waspSwarmCount}`);
  if (node.corrosiveBoilMult > 0) tags.push('Acid Boil');
  if (node.anchorDamageBonus > 0) tags.push(`Anchor +${Math.round(node.anchorDamageBonus * 100)}%`);
  if (node.corkscrewAmplitude > 0) tags.push('Corkscrew');
  if (node.afterburnerDelay > 0) tags.push(`Boost +${Math.round(node.afterburnerDamageBonus * 100)}%`);
  if (node.concussiveVulnBonus > 0) tags.push(`Break +${Math.round(node.concussiveVulnBonus * 100)}%`);
  if (node.staticChainJumps > 0) tags.push(`Static ×${node.staticChainJumps}`);
  if (node.chargeOnHit > 0) tags.push(`Charge +${node.chargeOnHit}`);
  if (node.ballZapTargets > 0) tags.push(`Zap ×${node.ballZapTargets}`);
  if (node.fractureDuration > 0) tags.push(`Fracture +${Math.round(node.fractureBonusMult * 100)}%`);
  if (node.rippleStaggerSec > 0) tags.push('Ripple');
  if (node.pierceDamageRamp > 0) {
    tags.push(
      node.eliteBossBonusMult > 0
        ? `Skewer +${Math.round(node.pierceDamageRamp * 100)}%/P · +${Math.round(node.eliteBossBonusMult * 100)}% Boss`
        : `Skewer +${Math.round(node.pierceDamageRamp * 100)}%/P`
    );
  }
  if (node.resonantStatusBonusMult > 0) {
    tags.push(`Resonant +${Math.round(node.resonantStatusBonusMult * 100)}%`);
  }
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
  const isSplit =
    node.triggers.length > 1 &&
    node.triggers.every((t) => t.slotIndex === node.triggers[0].slotIndex);
  if (isSplit) {
    const label = formatTriggerLabel(node.triggers[0]);
    const lanesText = node.triggers.map((t) => `{${formatNodeTree(t.payload)}}`).join(' + ');
    str += `  →  ${label} ⇒ ${lanesText}`;
  } else {
    for (const trig of node.triggers) {
      str += `  →  ${formatTriggerLabel(trig)}  →  ${formatNodeTree(trig.payload)}`;
    }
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
 *  - On Forked Frames (Wishbone / Trident), if the stem's final slot is a Trigger preceded
 *    by a projectile in the stem, that Trigger splits into 2 or 3 parallel lane payloads.
 *    Otherwise, the frame compiles as the linear concatenation `stem ++ lane0 ++ lane1 ++ ...`.
 *  - Zero mid-chain phantom `Brass Primer` shots; an orphaned Trigger with no preceding
 *    projectile is marked unused while modifiers continue forward to the next projectile.
 *  - Modifiers never wrap/loop around from the end of a weapon.
 */
export function compileCastPlan(
  weapon: WeaponItem,
  openSlots: Record<number, ModuleItem | null>,
  mawBonuses?: CompiledMawBonuses,
  defenseProfile?: CompiledDefenseProfile,
  stageAreaLevel?: number
): CastPlan {
  const bySlot = new Map<number, IndexedModule>();
  const seenMythicAspects = new Set<MythicModuleAspectId>();
  const duplicateMythicSlots: Record<number, boolean> = {};
  const warnings: string[] = [];

  for (let i = 0; i < weapon.totalSlots; i += 1) {
    const mod = weapon.lockedSlots[i] ?? openSlots[i] ?? null;
    if (!mod) continue;
    if (mod.mythicAspectId) {
      if (seenMythicAspects.has(mod.mythicAspectId)) {
        duplicateMythicSlots[i] = true;
        warnings.push(
          `Duplicate Mythic (${mod.name}) at Slot ${i + 1} suppressed — Limit 1 of each Mythic Aspect per weapon.`
        );
        // Strip duplicate Mythic twist fields so same-Mythic stacking is impossible even if forced in save data
        const stripped: ModuleItem = {
          ...mod,
          mythicAspectId: undefined,
          fractureDuration: undefined,
          fractureBonusMult: undefined,
          rippleStaggerSec: undefined,
          pierceDamageRamp: undefined,
          pierceDamageRampMax: undefined,
          eliteBossBonusMult: undefined,
          resonantStatusBonusMult: undefined,
          resonantPayloadPierceAdd: undefined,
          armorShredMult:
            mod.mythicAspectId === 'anvil_breaker' && mod.armorShredMult
              ? Math.max(0, Number((mod.armorShredMult - 0.4).toFixed(4)))
              : mod.armorShredMult,
        };
        bySlot.set(i, { slotIndex: i, module: stripped });
        continue;
      }
      seenMythicAspects.add(mod.mythicAspectId);
    }
    bySlot.set(i, { slotIndex: i, module: mod });
  }

  const topology = getWeaponTopology(weapon);
  const layout = getSlotLayout(weapon);
  let ordered: IndexedModule[];
  let forkedSplit: ForkedSplitContext | undefined;
  let physicalSlotLane: Record<number, SlotLane> | undefined;

  if (topology?.kind === 'forked' && layout.stem.length > 0 && layout.lanes.length >= 2) {
    physicalSlotLane = {};
    for (const idx of layout.stem) {
      physicalSlotLane[idx] = 'stem';
    }
    layout.lanes.forEach((laneSlots, laneIdx) => {
      for (const idx of laneSlots) {
        physicalSlotLane![idx] = laneIdx;
      }
    });

    const stemItems = layout.stem
      .map((idx) => bySlot.get(idx))
      .filter((entry): entry is IndexedModule => Boolean(entry));
    const laneItems = layout.lanes.map((laneSlots) =>
      laneSlots
        .map((idx) => bySlot.get(idx))
        .filter((entry): entry is IndexedModule => Boolean(entry))
    );

    const lastStemSlotIdx = layout.stem[layout.stem.length - 1];
    const lastStemEntry = bySlot.get(lastStemSlotIdx);
    let hasStemSplit = false;
    if (lastStemEntry && lastStemEntry.module.kind === 'trigger') {
      // Stem's last block must end in `Projectile [forward mods...] Trigger` at the stem's final slot
      const beforeSplit = stemItems.slice(0, -1);
      for (let i = beforeSplit.length - 1; i >= 0; i -= 1) {
        const k = beforeSplit[i].module.kind;
        if (k === 'projectile') {
          hasStemSplit = true;
          break;
        }
        if (k === 'trigger') {
          break;
        }
      }
    }

    if (hasStemSplit) {
      ordered = stemItems;
      forkedSplit = {
        splitTriggerSlotIndex: lastStemSlotIdx,
        laneItems,
        laneCount: topology.laneCount,
      };
    } else {
      // No split trigger at stem's final slot -> compile as linear concatenation `stem ++ lane0 ++ lane1 ++ ...`
      ordered = [...stemItems, ...laneItems.flat()];
    }
  } else {
    ordered = [];
    for (let i = 0; i < weapon.totalSlots; i += 1) {
      const entry = bySlot.get(i);
      if (entry) ordered.push(entry);
    }
  }

  const ctx: CompileContext = {
    weapon,
    mawBonuses,
    defenseProfile,
    // In Endless Dark+ (Lv 41+), anchor Void-Decay to at least the stage's area level so camping an old weapon cannot dodge decay.
    stageAreaAnchor:
      stageAreaLevel && stageAreaLevel >= CALIBRATION_LAG_START_ILVL
        ? Math.floor(stageAreaLevel)
        : 0,
    calibrationImmune: weapon.chassisSpecialty === 'compact_powerhouse',
    calibrationGraceAdd: mawBonuses?.calibrationGraceAdd ?? 0,
    warnings,
    slotDepths: {},
    slotBlockIndex: {},
    slotLane: physicalSlotLane ? { ...physicalSlotLane } : {},
    unusedSlots: {},
    slotCalibrationLag: {},
    slotModifierSaturation: {},
    forkedSplit,
    physicalSlotLane,
  };
  const blocks: CastNode[] = [];

  let cursor = 0;
  let pendingEntries: IndexedModule[] = [];

  while (cursor < ordered.length) {
    const blockIdx = blocks.length;
    const entry = ordered[cursor];
    recordSlotPosition(ctx, entry.slotIndex, 0, blockIdx, 'stem');

    if (isForwardModifierOrMulticast(entry.module)) {
      pendingEntries.push(entry);
      cursor += 1;
      continue;
    }

    if (isBackwardModifierOrMulticast(entry.module)) {
      markOrphanBackwardModifier(ctx, entry);
      cursor += 1;
      continue;
    }

    if (entry.module.kind === 'projectile') {
      const { node, nextIdx } = compileProjectileGroup(ctx, ordered, cursor, pendingEntries, {
        depth: 0,
        blockIdx,
        lane: 'stem',
        inheritedDamageMult: 1,
        bonusPierceFromTrigger: 0,
        resonantStatusBonusFromTrigger: 0,
        parentMulticastCount: 1,
      });
      pendingEntries = [];
      cursor = nextIdx;
      blocks.push(node);
      continue;
    }

    if (entry.module.kind === 'trigger') {
      // Orphaned top-level trigger with no preceding projectile:
      // NEVER fabricate a phantom Brass Primer. Flag the trigger unused and preserve
      // pending forward modifiers so they continue cleanly onto the next real projectile.
      markOrphanTrigger(ctx, entry);
      cursor += 1;
      continue;
    }

    // Defensive guard against unrecognized module entries
    cursor += 1;
  }

  // Trailing modifiers/multicasts with no following projectile do NOT wrap or loop around.
  if (pendingEntries.length > 0) {
    for (const entry of pendingEntries) {
      ctx.unusedSlots[entry.slotIndex] = true;
    }
    const slotList = pendingEntries.map((e) => `#${e.slotIndex + 1}`).join(', ');
    ctx.warnings.push(
      `Trailing modifier(s) at Slot ${slotList} have no following projectile and will not fire.`
    );
  }

  if (blocks.length === 0) {
    blocks.push(buildEmptyWeaponFallbackPrimer(weapon, mawBonuses, defenseProfile));
    ctx.warnings.push('No projectile slotted — firing basic Brass Primer.');
  }

  const cadenceMult = getWeaponCadenceMult(weapon, mawBonuses, defenseProfile);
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
  const slotCompiledNodes: Record<number, CastNode> = {};
  let weightedCritSum = 0;
  let totalCritWeight = 0;
  let weightedCritMultSum = 0;
  let totalCritMultWeight = 0;

  const collectNodeStats = (node: CastNode, depthWeight: number) => {
    if (typeof node.projectileSlotIndex === 'number') {
      slotCompiledNodes[node.projectileSlotIndex] = node;
    }
    const shotWeight = Math.max(1, node.count) * depthWeight;
    weightedCritSum += node.critChance * shotWeight;
    totalCritWeight += shotWeight;
    if (node.critChance > 0) {
      const critShotWeight = node.critChance * shotWeight;
      weightedCritMultSum += node.critMult * critShotWeight;
      totalCritMultWeight += critShotWeight;
    }
    for (const trig of node.triggers) {
      collectNodeStats(trig.payload, depthWeight * 0.75);
    }
  };

  blocks.forEach((blk, idx) => {
    maxDepth = Math.max(maxDepth, getNodeMaxDepth(blk));
    estimatedBurst += estimateNodeBurst(blk);
    collectNodeStats(blk, 1);
    const prefix =
      blocks.length > 1
        ? `Volley ${idx + 1} (${blk.castInterval.toFixed(2)}s): `
        : `Primary (${totalCycleDuration.toFixed(2)}s): `;
    summaryLines.push(`${prefix}${formatNodeTree(blk)}`);
  });

  const overallCritChance =
    totalCritWeight > 0 ? Number((weightedCritSum / totalCritWeight).toFixed(4)) : 0;
  const overallCritMult =
    totalCritMultWeight > 0
      ? Number((weightedCritMultSum / totalCritMultWeight).toFixed(2))
      : 1.75;

  return {
    weaponId: weapon.id,
    weaponName: weapon.name,
    weaponMythicAspectId: weapon.mythicAspectId,
    fireInterval,
    cycleResetDelay,
    totalCycleDuration,
    overchargeBonus: Number(
      (weapon.baseStats.overchargeBonus + (mawBonuses?.overchargeBonusAdd ?? 0)).toFixed(3)
    ),
    mawBossDamageMult: mawBonuses?.mawBossDamageMult ?? 1,
    solariusBossDamageMult: mawBonuses?.solariusBossDamageMult ?? 1,
    blocks,
    maxDepth,
    estimatedBurst,
    overallCritChance,
    overallCritMult,
    slotCompiledNodes,
    slotDepths: ctx.slotDepths,
    slotBlockIndex: ctx.slotBlockIndex,
    slotLane: ctx.slotLane,
    unusedSlots: ctx.unusedSlots,
    duplicateMythicSlots:
      Object.keys(duplicateMythicSlots).length > 0 ? duplicateMythicSlots : undefined,
    slotCalibrationLag: ctx.slotCalibrationLag,
    slotModifierSaturation: ctx.slotModifierSaturation,
    summaryLines,
    warnings: ctx.warnings,
  };
}

export interface VoidDecaySummary {
  decayedSlotCount: number;
  /** Sum of per-slot Void-Decay penalty percentages across all lagging sockets (e.g. 25 + 30 = 55). */
  totalDecayPct: number;
  /** Highest single-slot Void-Decay penalty percentage (0 when no slots are decayed). */
  maxSlotDecayPct: number;
}

export function summarizeVoidDecay(
  slotCalibrationLag?: Record<number, SlotCalibrationLag>
): VoidDecaySummary {
  if (!slotCalibrationLag) {
    return { decayedSlotCount: 0, totalDecayPct: 0, maxSlotDecayPct: 0 };
  }
  const entries = Object.values(slotCalibrationLag);
  let totalDecayPct = 0;
  let maxSlotDecayPct = 0;
  for (const lag of entries) {
    const pct = Math.max(0, Math.round((1 - lag.efficiencyMult) * 100));
    totalDecayPct += pct;
    if (pct > maxSlotDecayPct) maxSlotDecayPct = pct;
  }
  return {
    decayedSlotCount: entries.length,
    totalDecayPct,
    maxSlotDecayPct,
  };
}

