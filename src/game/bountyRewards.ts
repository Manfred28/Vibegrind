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
 * across Escrow + Cache) and independent Craft Orb bonus rolls (0–2 orbs, with a
 * scripted Temper Forge Orb on a pilot's first-ever Bounty clear).
 */
export function resolveBountyClearSpoils({
  stage,
  variant,
  scaling,
  escrowItemCount,
  escrowOrbCount,
  firstBountyOrbAwarded,
  mawBonuses,
  rng = Math.random,
}: ResolveBountyClearSpoilsInput): BountyClearSpoilsResult {
  const bonusPayloads: CollectedLootPayload[] = [];
  const cacheGear: RunDropSummary[] = [];
  const wardenBoost = scaling.wardenChanceBoost;
  const baseCacheRolls =
    variant === 'double_boss' ? 2 : escrowItemCount < 1 ? 2 : 1;
  const extraCacheRoll =
    escrowItemCount + baseCacheRolls < 3 && rng() < 0.55 ? 1 : 0;
  const totalCacheRolls = Math.max(
    1,
    Math.min(Math.max(1, 4 - escrowItemCount), baseCacheRolls + extraCacheRoll)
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

  // Independent Craft Orb reward rolls (target 0–2 total orbs per Bounty clear;
  // scripted 1st-ever Bounty clear awards 1 Temper Forge Orb for the crafting intro).
  const cacheOrbs: CraftOrbId[] = [];
  let scriptedFirstOrb = false;
  if (!firstBountyOrbAwarded) {
    cacheOrbs.push('upgrade_mod');
    scriptedFirstOrb = true;
  } else if (escrowOrbCount < 2) {
    const baseOrbChance = getBountyClearOrbChance(variant, mawBonuses);
    const clearOrbChance = escrowOrbCount === 0 ? baseOrbChance : baseOrbChance * 0.45;
    if (rng() < clearOrbChance) {
      cacheOrbs.push(rollRandomCraftOrb());
    }
    if (
      escrowOrbCount + cacheOrbs.length === 1 &&
      rng() < (variant === 'double_boss' ? 0.28 : 0.16)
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
