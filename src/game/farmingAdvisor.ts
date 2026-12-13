import { evaluateBuildForAct } from './balanceAnalyzer';
import {
  getActConfig,
  getEndlessDarkStageConfig,
  getEternalLightStageConfig,
  isStageUnlocked,
  StageConfig,
} from './campaign';
import { clampEternalLightCrown } from './eternalLight';
import {
  CastPlan,
  CompiledDefenseProfile,
  DefenseGridState,
  DropBias,
  ModuleItem,
  WeaponItem,
} from './types';

export type FarmingGapKind = 'weapon' | 'defense' | 'module' | 'projectile';

export interface FarmingRecommendation {
  recommendedStage: StageConfig;
  gapKind: FarmingGapKind;
  headline: string;
  detail: string;
  targetIlvl: number;
  isRepeat: boolean;
}

export interface BuildClearGuidance {
  headline: string;
  detail: string;
  swarmToSingleRatio: number;
}

/**
 * Evaluates whether a build with 3+ slotted modules is heavily single-target skewed
 * (swarm DPS < 1.15x single-target DPS) and returns a calm Hangar coaching suggestion
 * recommending splash, pierce, chain, fork, or zone modules for smoother wave clear.
 */
export function evaluateBuildClearGuidance(
  singleTargetDps: number,
  swarmDps: number,
  filledSlotCount: number
): BuildClearGuidance | null {
  if (filledSlotCount < 3 || singleTargetDps <= 0) return null;
  const ratio = swarmDps / Math.max(1, singleTargetDps);
  if (ratio >= 1.15) return null;

  return {
    headline: 'Low Wave-Clear Coverage',
    detail:
      'Strong boss focus, light pack clear — try bolting on Piercing Tip, Chain/Fork, Splash/Flak ordnance, or an On-Kill trigger to sweep dense squadrons faster.',
    swarmToSingleRatio: Number(ratio.toFixed(2)),
  };
}

export interface FarmingAdvisorInput {
  targetStage: StageConfig;
  highestUnlockedAct: number;
  clearedStageIds: string[];
  equippedWeapon: WeaponItem;
  openSlots: Record<number, ModuleItem | null>;
  castPlan: CastPlan;
  defenseGrid: DefenseGridState;
  defenseProfile: CompiledDefenseProfile;
  /** Optional defeat metrics from the most recent failed attempt. */
  lastDefeatStats?: {
    stageId: string;
    waveReached: number;
    totalWaves: number;
    damageTakenHull: number;
    hitsTaken: number;
    durationSec: number;
  };
}

function findBestFarmStageInAct(
  actNumber: number,
  preferredBiases: DropBias[],
  highestUnlockedAct: number,
  clearedStageIds: string[],
  excludeStageId?: string
): StageConfig | null {
  const act = getActConfig(actNumber);

  // Prefer cleared stages first so farming feels reliable, then unlocked stages
  for (const bias of preferredBiases) {
    const clearedMatch = act.stages.find(
      (s) =>
        s.dropBias === bias &&
        s.id !== excludeStageId &&
        clearedStageIds.includes(s.id)
    );
    if (clearedMatch) return clearedMatch;
  }

  for (const bias of preferredBiases) {
    const unlockedMatch = act.stages.find(
      (s) =>
        s.dropBias === bias &&
        s.id !== excludeStageId &&
        isStageUnlocked(s, highestUnlockedAct, clearedStageIds)
    );
    if (unlockedMatch) return unlockedMatch;
  }

  // Fallback to previous Act's matching bias if current Act has no matching unlocked sub-stage
  if (actNumber > 1) {
    const prevAct = getActConfig(actNumber - 1);
    for (const bias of preferredBiases) {
      const prevMatch = prevAct.stages.find(
        (s) => s.dropBias === bias && clearedStageIds.includes(s.id)
      );
      if (prevMatch) return prevMatch;
    }
    // Or previous Act's Boss Spoils stage if cleared
    const prevBoss = prevAct.stages[3];
    if (clearedStageIds.includes(prevBoss.id)) return prevBoss;
  }

  // Final fallback: earliest cleared or unlocked non-boss stage in this Act
  return (
    act.stages.find(
      (s) => !s.isBossStage && s.id !== excludeStageId && clearedStageIds.includes(s.id)
    ) ??
    act.stages.find(
      (s) =>
        !s.isBossStage &&
        s.id !== excludeStageId &&
        isStageUnlocked(s, highestUnlockedAct, clearedStageIds)
    ) ??
    null
  );
}

function findBestFarmStageInEndlessDark(
  targetDepth: number,
  preferredBiases: DropBias[],
  clearedStageIds: string[],
  excludeStageId?: string
): StageConfig | null {
  const maxScan = Math.max(1, targetDepth);
  // Look backwards through nearby cleared Endless Dark stages for a matching drop bias
  for (const bias of preferredBiases) {
    for (let d = maxScan; d >= Math.max(1, maxScan - 12); d -= 1) {
      const candidate = getEndlessDarkStageConfig(d);
      if (
        candidate.id !== excludeStageId &&
        candidate.dropBias === bias &&
        clearedStageIds.includes(candidate.id)
      ) {
        return candidate;
      }
    }
  }
  // Fallback: nearest cleared non-boss Endless Dark stage below targetDepth
  for (let d = maxScan - 1; d >= 1; d -= 1) {
    const candidate = getEndlessDarkStageConfig(d);
    if (!candidate.isBossStage && clearedStageIds.includes(candidate.id)) {
      return candidate;
    }
  }
  // If stuck on Depth 1 before clearing any Dark stage, recommend Act 4-3 or 4-4
  return getActConfig(4).stages[2];
}

function findBestFarmStageInEternalLight(
  stageNum: number,
  crown: number,
  preferredBiases: DropBias[],
  clearedStageIds: string[],
  excludeStageId?: string
): StageConfig | null {
  const safeCrown = clampEternalLightCrown(crown);
  for (const bias of preferredBiases) {
    for (let s = stageNum; s >= 1; s -= 1) {
      const candidate = getEternalLightStageConfig(s, safeCrown);
      if (
        candidate.id !== excludeStageId &&
        candidate.dropBias === bias &&
        clearedStageIds.includes(candidate.id)
      ) {
        return candidate;
      }
    }
  }
  for (let s = stageNum - 1; s >= 1; s -= 1) {
    const candidate = getEternalLightStageConfig(s, safeCrown);
    if (!candidate.isBossStage && clearedStageIds.includes(candidate.id)) {
      return candidate;
    }
  }
  if (safeCrown > 1) {
    return getEternalLightStageConfig(9, clampEternalLightCrown(safeCrown - 1));
  }
  return getEternalLightStageConfig(1, 1);
}

/**
 * Evaluates Barnaby's current build against `targetStage` and returns a concise,
 * plain-language targeted farming suggestion when the pilot hits a wall or enters
 * a Boss/late-Act encounter visibly behind the Act gear curve.
 */
export function computeFarmingRecommendation(
  input: FarmingAdvisorInput
): FarmingRecommendation | null {
  const {
    targetStage,
    highestUnlockedAct,
    clearedStageIds,
    equippedWeapon,
    openSlots,
    castPlan,
    defenseGrid,
    defenseProfile,
    lastDefeatStats,
  } = input;

  const actNum = targetStage.actNumber;
  const targetIlvl = targetStage.areaLevel;

  const slottedModules = [
    ...Object.values(equippedWeapon.lockedSlots),
    ...Object.values(openSlots),
  ].filter((m): m is ModuleItem => Boolean(m));
  const slottedCubes = defenseGrid.cells.filter((c) => c !== null);

  const expectedSlotsForAct = Math.min(8, actNum + 2);
  const expectedCubesForAct = Math.min(8, actNum + 1);
  const openSlotVacancies = Math.max(0, equippedWeapon.totalSlots - slottedModules.length);

  const avgModuleIlvl =
    slottedModules.length > 0
      ? slottedModules.reduce((s, m) => s + m.itemLevel, 0) / slottedModules.length
      : 1;
  const avgCubeIlvl =
    slottedCubes.length > 0
      ? slottedCubes.reduce((s, c) => s + c.itemLevel, 0) / slottedCubes.length
      : 0;

  const actEval = evaluateBuildForAct(
    castPlan,
    equippedWeapon,
    actNum,
    targetStage.stageIndex,
    {
      areaLevelOverride: targetStage.areaLevel,
      isEndlessDark: Boolean(targetStage.isEndlessDark),
      defenseProfile,
    }
  );

  // Score each potential gear deficit (higher score = more urgent farming bottleneck)
  let weaponDeficit = 0;
  if (equippedWeapon.itemLevel <= targetIlvl - 6) {
    weaponDeficit += (targetIlvl - equippedWeapon.itemLevel) * 1.3;
  }
  if (actNum >= 2 && equippedWeapon.totalSlots < expectedSlotsForAct) {
    weaponDeficit += 8 * (expectedSlotsForAct - equippedWeapon.totalSlots);
  }

  let defenseDeficit = 0;
  if (slottedCubes.length < expectedCubesForAct) {
    defenseDeficit += (expectedCubesForAct - slottedCubes.length) * 6;
  }
  if (slottedCubes.length > 0 && avgCubeIlvl <= targetIlvl - 6) {
    defenseDeficit += (targetIlvl - avgCubeIlvl) * 1.15;
  }
  // Dying quickly with high hull damage taken signals survivability bottleneck
  if (
    lastDefeatStats &&
    lastDefeatStats.stageId === targetStage.id &&
    lastDefeatStats.hitsTaken > 0 &&
    lastDefeatStats.durationSec < 38
  ) {
    defenseDeficit += 7;
  }
  if (actNum >= 2 && defenseProfile.maxShield === 0 && defenseProfile.armor < 40) {
    defenseDeficit += 5;
  }

  let moduleDeficit = 0;
  if (openSlotVacancies > 0) {
    moduleDeficit += openSlotVacancies * 7;
  }
  if (avgModuleIlvl <= targetIlvl - 6) {
    moduleDeficit += (targetIlvl - avgModuleIlvl) * 1.2;
  }
  if (actEval.tier === 'D') moduleDeficit += 10;
  else if (actEval.tier === 'C') moduleDeficit += 5;

  const isDefeatContext =
    lastDefeatStats !== undefined && lastDefeatStats.stageId === targetStage.id;
  const maxDeficit = Math.max(weaponDeficit, defenseDeficit, moduleDeficit);

  // Outside a defeat screen, only show map signposting when the player is meaningfully
  // behind curve on a Boss/late-Act stage (or right after a recorded defeat).
  if (!isDefeatContext && maxDeficit < 8) {
    return null;
  }

  let gapKind: FarmingGapKind;
  let preferredBiases: DropBias[];
  let headline: string;
  let detail: string;

  if (defenseDeficit >= weaponDeficit && defenseDeficit >= moduleDeficit && defenseDeficit >= 5) {
    gapKind = 'defense';
    preferredBiases = ['defense', 'boss'];
    headline = 'Reinforce Airframe Defenses';
    detail =
      slottedCubes.length < expectedCubesForAct
        ? `Only ${slottedCubes.length} Power Cube${slottedCubes.length === 1 ? '' : 's'} fitted for Area Lv ${targetIlvl}. Farm extra Defense Cubes to boost Hull, Shield, or Armor.`
        : `Power Cubes average iLvl ${Math.round(avgCubeIlvl)} vs Lv ${targetIlvl} fire. Farm fresh Cubes to raise survivability.`;
  } else if (weaponDeficit >= moduleDeficit && weaponDeficit >= 6) {
    gapKind = 'weapon';
    preferredBiases = ['weapon', 'boss', 'projectile'];
    headline = 'Upgrade Weapon Chassis';
    detail =
      actNum >= 2 && equippedWeapon.totalSlots < expectedSlotsForAct
        ? `Your ${equippedWeapon.totalSlots}-slot Lv ${equippedWeapon.itemLevel} frame is behind Act ${actNum}. Farm a ${expectedSlotsForAct}-slot chassis closer to Lv ${targetIlvl}.`
        : `Weapon iLvl ${equippedWeapon.itemLevel} trails Area Lv ${targetIlvl}. Farm a higher-iLvl chassis for stronger base firepower.`;
  } else if (openSlotVacancies > 0 || moduleDeficit >= 5) {
    const needsProjectile =
      castPlan.blocks.length === 0 ||
      slottedModules.filter((m) => m.kind === 'projectile').length === 0;
    gapKind = needsProjectile ? 'projectile' : 'module';
    preferredBiases = needsProjectile
      ? ['projectile', 'module', 'boss']
      : ['module', 'projectile', 'boss'];
    headline = needsProjectile ? 'Farm Primary Ordnance' : 'Sharpen Ordnance Chain';
    detail =
      openSlotVacancies > 0
        ? `You have ${openSlotVacancies} open weapon slot${openSlotVacancies === 1 ? '' : 's'} unfilled. Farm modifiers & triggers to complete your chain.`
        : `Slotted ordnance averages iLvl ${Math.round(avgModuleIlvl)} (Tier ${actEval.tier}) for Lv ${targetIlvl}. Farm higher-iLvl modules to spike DPS.`;
  } else {
    // Player died on-curve: still offer the best repeatable stage in this Act
    gapKind = targetStage.isBossStage ? 'defense' : 'module';
    preferredBiases = targetStage.isBossStage
      ? ['defense', 'module', 'projectile', 'weapon']
      : ['module', 'projectile', 'defense', 'weapon'];
    headline = `Prep for ${targetStage.isBossStage ? targetStage.finaleName : `${targetStage.isEndlessDark ? 'Depth' : 'Stage'} ${targetStage.code}`}`;
    detail = targetStage.isEternalLight
      ? `Farm an earlier Radiant Spire tier for Solar Seals to Awaken your Keystone Relic, or run The Final Maw to upgrade your Bulkhead & Foundry Refits.`
      : targetStage.isEndlessDark
        ? `Repeat a nearby cleared Endless Dark stage to chase higher-rarity Lv ${Math.max(41, targetIlvl - 2)}–${Math.min(90, targetIlvl + 2)} drops before your next attempt.`
        : `Repeat a cleared Act ${actNum} stage to chase higher-rarity Lv ${Math.max(1, targetIlvl - 3)}–${targetIlvl} drops before your next attempt.`;
  }

  const recommendedStage =
    targetStage.isEternalLight && targetStage.lightStageIndex
      ? findBestFarmStageInEternalLight(
          targetStage.lightStageIndex,
          targetStage.lightCrown ?? 1,
          preferredBiases,
          clearedStageIds,
          targetStage.isBossStage ? targetStage.id : undefined
        )
      : targetStage.isEndlessDark && targetStage.endlessDepth
        ? findBestFarmStageInEndlessDark(
            targetStage.endlessDepth,
            preferredBiases,
            clearedStageIds,
            targetStage.isBossStage ? targetStage.id : undefined
          )
        : findBestFarmStageInAct(
            actNum,
            preferredBiases,
            highestUnlockedAct,
            clearedStageIds,
            targetStage.isBossStage ? targetStage.id : undefined
          );

  if (!recommendedStage) return null;

  return {
    recommendedStage,
    gapKind,
    headline,
    detail,
    targetIlvl: recommendedStage.areaLevel,
    isRepeat: clearedStageIds.includes(recommendedStage.id),
  };
}
