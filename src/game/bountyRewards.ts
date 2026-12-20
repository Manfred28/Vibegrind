import {
  getBountyBonusToolChance,
  getBountyClearOrbChance,
  getBountyCombatOrbDropChance,
  getConvoyPodToolChance,
  rollBountyDropItemLevel,
} from './bounties';
import { isV2Contract, rollFactionPoolTool } from './factionToolPools';
import type { FactionId } from './factions';
import { pickDropCategoryForBias, StageConfig } from './campaign';
import { rollModuleDrop, rollWeaponDrop } from './catalog';
import { rollRandomCraftOrb } from './craftOrbs';
import { rollPowerCubeDrop } from './defenseCatalog';
import type { CollectedLootPayload } from './engineState';
import type {
  BountyContract,
  BountyPillar,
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
  /**
   * The served contract. v2 contracts (with `advertisedTools`) get their guaranteed tools plus
   * one faction-pool bonus roll (§4.3); legacy contracts keep the old random-orb rules.
   */
  contract?: Pick<BountyContract, 'advertisedTools' | 'factionId'>;
  /**
   * Module drop pool for cache gear (campaign catalog + owned schematics, built by
   * `getAllowedModuleIdsForAct`). Omitted = campaign catalog only (no schematic modules).
   */
  allowedModuleIds?: string[];
  rng?: () => number;
}

export interface BountyClearSpoilsResult {
  bonusPayloads: CollectedLootPayload[];
  cacheGear: RunDropSummary[];
  cacheOrbs: CraftOrbId[];
  scriptedFirstOrb: boolean;
  /** Guaranteed tools included in `cacheOrbs` (v2 contracts; empty for legacy). */
  advertisedTools: CraftOrbId[];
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
  contract,
  allowedModuleIds,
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

    if (spoilKind === 'weapon') {
      cacheWeaponsRolled += 1;
      const wItem = rollWeaponDrop(
        Math.min(spoilIlvl, scaling.lootMaxIlvl),
        'boss',
        'brass',
        0.24,
        allowedModuleIds,
        effectiveWardenBoost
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
        allowedModuleIds,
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
  if (contract && isV2Contract(contract)) {
    const v2 = resolveV2ToolPayout({
      variant,
      factionId: contract.factionId ?? 'post',
      advertisedTools: contract.advertisedTools ?? [],
      firstBountyOrbAwarded,
      mawBonuses,
      heistDoubled,
      rng,
    });
    return {
      bonusPayloads,
      cacheGear,
      cacheOrbs: v2.tools,
      scriptedFirstOrb: v2.scriptedFirstOrb,
      advertisedTools: v2.advertisedTools,
    };
  }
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
    advertisedTools: [],
  };
}

export interface ResolveV2ToolPayoutInput {
  variant: BountyVariant;
  factionId: FactionId;
  advertisedTools: readonly CraftOrbId[];
  firstBountyOrbAwarded: boolean;
  mawBonuses?: CompiledMawBonuses;
  heistDoubled?: boolean;
  rng?: () => number;
}

/**
 * v2 strongbox tool payout (§4.3), pure and seedable:
 *  - every advertised tool, guaranteed;
 *  - the very first Bounty clear ever adds the scripted Temper Flux instead of the bonus roll;
 *  - otherwise one bonus roll at `getBountyBonusToolChance` from the faction pool
 *    (a doubled Heist rolls it twice: double or nothing).
 * Combat drops during the sortie are separate (escrowed) and also use the faction pool.
 */
export function resolveV2ToolPayout({
  variant,
  factionId,
  advertisedTools,
  firstBountyOrbAwarded,
  mawBonuses,
  heistDoubled = false,
  rng = Math.random,
}: ResolveV2ToolPayoutInput): { tools: CraftOrbId[]; advertisedTools: CraftOrbId[]; scriptedFirstOrb: boolean } {
  const advertised = [...advertisedTools];
  const tools: CraftOrbId[] = [...advertised];
  if (!firstBountyOrbAwarded) {
    tools.push('upgrade_mod');
    return { tools, advertisedTools: advertised, scriptedFirstOrb: true };
  }
  const chance = getBountyBonusToolChance(variant, mawBonuses);
  const rolls = heistDoubled ? 2 : 1;
  for (let i = 0; i < rolls; i += 1) {
    if (rng() < chance) tools.push(rollFactionPoolTool(factionId, rng));
  }
  return { tools, advertisedTools: advertised, scriptedFirstOrb: false };
}

// ==================== TOOLS-PER-CLEAR MODEL (§4.3 / §10 Q4 audit) ====================

/**
 * Assumed tool-dropping kills per cleared Bounty, by contract type (documented model, not a
 * simulation): `boss` counts finale bosses plus stage-end minibosses (both roll the `boss`
 * source), `elites` counts elite kills, `extraDrops` counts Convoy cargo pods (each rolls
 * `getConvoyPodToolChance`). Shared by the unit test and the balance report.
 */
export const BOUNTY_ENCOUNTER_MODEL: Record<
  BountyVariant,
  { boss: number; elites: number; extraDrops: number }
> = {
  standard: { boss: 1, elites: 4, extraDrops: 0 },
  stalker_hunt: { boss: 1.5, elites: 4, extraDrops: 0 },
  convoy_intercept: { boss: 1, elites: 3, extraDrops: 3 },
  double_boss: { boss: 2, elites: 0, extraDrops: 0 },
  boss_rush: { boss: 3, elites: 0, extraDrops: 0 },
  black_market_heist: { boss: 1, elites: 4, extraDrops: 0 },
};

/**
 * Phase 4: elite volume per pillar relative to the Endless Dark model. Maw contracts sit on
 * Charybdis depths (1 pre-finale wave instead of ~3–4); Spire stages run 4 pre-finale waves.
 * Bosses, Convoy pods and Tri-Ace rounds are unchanged (they come from the contract type).
 */
export const BOUNTY_PILLAR_ELITE_MULT: Record<BountyPillar, number> = { dark: 1, maw: 0.35, light: 1.25 };

/** Expected combat tool drops into the strongbox per clear (v2 contracts use the scaled odds). */
export function estimateCombatToolsPerClear(
  variant: BountyVariant,
  mawBonuses?: CompiledMawBonuses,
  v2Contract = false,
  pillar: BountyPillar = 'dark'
): number {
  const m = BOUNTY_ENCOUNTER_MODEL[variant];
  return (
    m.boss * getBountyCombatOrbDropChance('boss', variant, mawBonuses, v2Contract) +
    m.elites * BOUNTY_PILLAR_ELITE_MULT[pillar] * getBountyCombatOrbDropChance('elite', variant, mawBonuses, v2Contract) +
    m.extraDrops * getConvoyPodToolChance(v2Contract)
  );
}

/** Poisson-binomial count distribution (index = number of successes). */
function successDistribution(probs: number[]): number[] {
  let dist = [1];
  for (const p of probs) {
    const next = new Array(dist.length + 1).fill(0);
    for (let k = 0; k < dist.length; k += 1) {
      next[k] += dist[k] * (1 - p);
      next[k + 1] += dist[k] * p;
    }
    dist = next;
  }
  return dist;
}

/**
 * Expected tools per clear under the legacy (pre-v5) rules: combat drops plus the old
 * escrow-damped clear rolls of `resolveBountyClearSpoils` (non-Heist-doubled, post-tutorial).
 */
export function estimateLegacyToolsPerClear(
  variant: BountyVariant,
  mawBonuses?: CompiledMawBonuses
): number {
  const m = BOUNTY_ENCOUNTER_MODEL[variant];
  const bossP = getBountyCombatOrbDropChance('boss', variant, mawBonuses);
  const eliteP = getBountyCombatOrbDropChance('elite', variant, mawBonuses);
  const probs: number[] = [];
  const wholeBoss = Math.floor(m.boss);
  for (let i = 0; i < wholeBoss; i += 1) probs.push(bossP);
  if (m.boss > wholeBoss) probs.push(bossP * (m.boss - wholeBoss));
  for (let i = 0; i < m.elites; i += 1) probs.push(eliteP);
  for (let i = 0; i < m.extraDrops; i += 1) probs.push(getConvoyPodToolChance(false));
  const dist = successDistribution(probs);
  const base = getBountyClearOrbChance(variant, mawBonuses);
  const secondP = variant === 'boss_rush' ? 0.36 : variant === 'double_boss' ? 0.28 : 0.16;
  let clearExpected = 0;
  for (let k = 0; k < dist.length; k += 1) {
    if (k >= 2) continue;
    const p1 = k === 0 ? Math.min(0.95, base) : base * 0.45;
    // After the first roll: count = k + c1. The second roll needs count in [1, 2).
    let e = p1;
    const countIfHit = k + 1;
    const countIfMiss = k;
    if (countIfHit < 2 && countIfHit >= 1) e += p1 * secondP;
    if (countIfMiss < 2 && countIfMiss >= 1) e += (1 - p1) * secondP;
    clearExpected += dist[k] * e;
  }
  return estimateCombatToolsPerClear(variant, mawBonuses) + clearExpected;
}

/** Expected tools per clear under v2 rules (advertised + bonus roll + combat drops). */
export function estimateV2ToolsPerClear(
  variant: BountyVariant,
  advertisedCount: number,
  mawBonuses?: CompiledMawBonuses,
  pillar: BountyPillar = 'dark'
): number {
  return (
    advertisedCount +
    getBountyBonusToolChance(variant, mawBonuses) +
    estimateCombatToolsPerClear(variant, mawBonuses, true, pillar)
  );
}
