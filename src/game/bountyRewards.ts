import {
  getBountyClearOrbChance,
  rollBountyDropItemLevel,
} from './bounties';
import { pickDropCategoryForBias, StageConfig } from './campaign';
import { rollModuleDrop, rollWeaponDrop } from './catalog';
import { rollRandomCraftOrb } from './craftOrbs';
import { rollPowerCubeDrop } from './defenseCatalog';
import type { CollectedLootPayload } from './engineState';
import type {
  BountyRunScaling,
  BountyVariant,
  CompiledMawBonuses,
  CraftOrbId,
  RunDropSummary,
} from './types';

export interface ResolveBountyClearSpoilsInput {
  stage: StageConfig;
  variant: BountyVariant;
  scaling: BountyRunScaling;
  escrowItemCount: number;
  escrowOrbCount: number;
  firstBountyOrbAwarded: boolean;
  mawBonuses: CompiledMawBonuses;
  heistDoubled?: boolean;
  rng?: () => number;
}

export interface BountyClearSpoilsResult {
  bonusPayloads: CollectedLootPayload[];
  cacheGear: RunDropSummary[];
  cacheOrbs: CraftOrbId[];
  scriptedFirstOrb: boolean;
}

/**
 * Pure, testable resolver for Bounty clear cache spoils (targeting 2–4 total items
 * across Escrow + Cache, or up to 6 when Black-Market Heist Double-or-Nothing is active)
 * and independent Craft Orb bonus rolls.
 */
export function resolveBountyClearSpoils({
  stage,
  variant,
  scaling,
  escrowItemCount,
  escrowOrbCount,
  firstBountyOrbAwarded,
  mawBonuses,
  heistDoubled = false,
  rng = Math.random,
}: ResolveBountyClearSpoilsInput): BountyClearSpoilsResult {
  const bonusPayloads: CollectedLootPayload[] = [];
  const cacheGear: RunDropSummary[] = [];
  const wardenBoost =
    scaling.wardenChanceBoost +
    (variant === 'boss_rush' ? 0.04 : 0) +
    (heistDoubled ? 0.05 : 0);
  const baseCacheRolls =
    variant === 'double_boss' || variant === 'boss_rush'
      ? 2
      : escrowItemCount < 1
        ? 2
        : 1;
  const extraCacheRoll =
    escrowItemCount + baseCacheRolls < 3 && rng() < 0.55 ? 1 : 0;
  const maxTotalItems = heistDoubled ? 6 : 4;
  const heistMultiplier = heistDoubled ? 2 : 1;
  const rawRolls = (baseCacheRolls + extraCacheRoll) * heistMultiplier;
  const totalCacheRolls = Math.max(
    1,
    Math.min(Math.max(1, maxTotalItems - escrowItemCount), rawRolls)
  );
  let cacheWeaponsRolled = 0;

  for (let r = 0; r < totalCacheRolls; r += 1) {
    const spoilKind = pickDropCategoryForBias(stage.dropBias, 0, cacheWeaponsRolled);
    const spoilIlvl = rollBountyDropItemLevel(scaling, 'boss', true);
    const effectiveWardenBoost = wardenBoost + mawBonuses.wardenLuckAdd;
    const bountySpecs = mawBonuses.bountySpecializedChassisUnlocked
      ? mawBonuses.unlockedSpecialties
      : undefined;

    if (spoilKind === 'weapon') {
      cacheWeaponsRolled += 1;
      const wItem = rollWeaponDrop(
        Math.min(spoilIlvl, scaling.lootMaxIlvl),
        'boss',
        'brass',
        0.24,
        undefined,
        effectiveWardenBoost,
        bountySpecs
      );
      bonusPayloads.push({ kind: 'weapon', weapon: wItem });
      cacheGear.push({
        kind: 'weapon',
        label: wItem.name,
        rarity: wItem.rarity,
        itemLevel: wItem.itemLevel,
        collected: true,
      });
    } else if (spoilKind === 'cube') {
      const cItem = rollPowerCubeDrop(
        spoilIlvl,
        'boss',
        'brass',
        0.24,
        effectiveWardenBoost
      );
      bonusPayloads.push({ kind: 'cube', cube: cItem });
      cacheGear.push({
        kind: 'cube',
        label: cItem.name,
        rarity: cItem.rarity,
        itemLevel: cItem.itemLevel,
        collected: true,
      });
    } else {
      const mItem = rollModuleDrop(
        spoilIlvl,
        'boss',
        'brass',
        0.24,
        undefined,
        undefined,
        undefined,
        effectiveWardenBoost
      );
      bonusPayloads.push({ kind: 'module', module: mItem });
      cacheGear.push({
        kind: 'module',
        label: mItem.name,
        rarity: mItem.rarity,
        itemLevel: mItem.itemLevel,
        collected: true,
      });
    }
  }

  // Independent Craft Orb reward rolls (target 0–2 total orbs per Bounty clear,
  // or up to 3 when Black-Market Heist Double-or-Nothing succeeds;
  // scripted 1st-ever Bounty clear awards 1 Temper Forge Orb for the crafting intro).
  const cacheOrbs: CraftOrbId[] = [];
  let scriptedFirstOrb = false;
  const maxOrbs = heistDoubled ? 3 : 2;
  if (!firstBountyOrbAwarded) {
    cacheOrbs.push('upgrade_mod');
    scriptedFirstOrb = true;
  } else if (escrowOrbCount < maxOrbs) {
    const baseOrbChance = getBountyClearOrbChance(variant, mawBonuses);
    const clearOrbChance =
      escrowOrbCount === 0
        ? Math.min(0.95, baseOrbChance + (heistDoubled ? 0.25 : 0))
        : baseOrbChance * (heistDoubled ? 0.72 : 0.45);
    if (rng() < clearOrbChance) {
      cacheOrbs.push(rollRandomCraftOrb());
    }
    if (
      escrowOrbCount + cacheOrbs.length < maxOrbs &&
      escrowOrbCount + cacheOrbs.length >= 1 &&
      rng() <
        (variant === 'boss_rush'
          ? 0.36
          : variant === 'double_boss'
            ? 0.28
            : heistDoubled
              ? 0.45
              : 0.16)
    ) {
      cacheOrbs.push(rollRandomCraftOrb());
    }
  }

  return {
    bonusPayloads,
    cacheGear,
    cacheOrbs,
    scriptedFirstOrb,
  };
}
