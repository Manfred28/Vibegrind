/**
 * Faction Forge tool pools (BOUNTY_FORGE_WORKSHOP.md §4.3, §6.2).
 *
 * - The **faction pool** is the §6.2 base weight table with that faction's specialties
 *   multiplied by ×3. Bonus rolls on clear and combat drops into the strongbox draw from it.
 * - **Advertised tools** are fixed at offer time and drawn from the specialty list only
 *   (weighted by base weight, so Socket Punch and Infusion Core stay rare even for their
 *   own faction). The Baron's specialty list is Gyro-Aligner plus a wildcard slot that
 *   rolls any tool from the base table.
 *
 * Everything here is pure and takes an optional seeded `rng`.
 */
import { FORGE_TOOL_BASE_WEIGHTS, rollWeightedForgeTool, rollRandomCraftOrb } from './craftOrbs';
import { FACTIONS, type FactionId } from './factions';
import type { BountyContract, CraftOrbId } from './types';

export const FACTION_SPECIALTY_POOL_MULT = 3;

/** Faction pool weights: §6.2 base weights, specialties ×3. */
export function getFactionToolPool(factionId: FactionId): Record<CraftOrbId, number> {
  const pool = { ...FORGE_TOOL_BASE_WEIGHTS };
  for (const tool of FACTIONS[factionId].specialtyTools) {
    pool[tool] = FORGE_TOOL_BASE_WEIGHTS[tool] * FACTION_SPECIALTY_POOL_MULT;
  }
  return pool;
}

/** Normalised probability of each tool in a faction pool (UI hints and tests). */
export function getFactionToolPoolOdds(factionId: FactionId): Record<CraftOrbId, number> {
  const pool = getFactionToolPool(factionId);
  let total = 0;
  for (const w of Object.values(pool)) total += w;
  const out = {} as Record<CraftOrbId, number>;
  for (const [id, w] of Object.entries(pool) as Array<[CraftOrbId, number]>) {
    out[id] = total > 0 ? w / total : 0;
  }
  return out;
}

export function rollFactionPoolTool(factionId: FactionId, rng: () => number = Math.random): CraftOrbId {
  return rollWeightedForgeTool(getFactionToolPool(factionId), rng);
}

/**
 * Picks one advertised tool for an offer from the faction specialty list. For the Baron,
 * the wildcard is an extra entry weighted like Gyro-Aligner (a 50/50 split) that rolls any
 * tool from the base table, still fixed at offer time.
 */
export function pickAdvertisedTool(factionId: FactionId, rng: () => number = Math.random): CraftOrbId {
  const faction = FACTIONS[factionId];
  const weights: Partial<Record<CraftOrbId, number>> = {};
  for (const tool of faction.specialtyTools) {
    weights[tool] = FORGE_TOOL_BASE_WEIGHTS[tool];
  }
  if (faction.wildcardTool) {
    let specialtyTotal = 0;
    for (const w of Object.values(weights)) specialtyTotal += w ?? 0;
    // Wildcard slot weighted equal to the whole specialty list.
    if (rng() * (specialtyTotal * 2) >= specialtyTotal) {
      return rollWeightedForgeTool(FORGE_TOOL_BASE_WEIGHTS, rng);
    }
  }
  return rollWeightedForgeTool(weights, rng);
}

export function pickAdvertisedTools(
  factionId: FactionId,
  count: number,
  rng: () => number = Math.random
): CraftOrbId[] {
  const out: CraftOrbId[] = [];
  for (let i = 0; i < Math.max(0, Math.floor(count)); i += 1) {
    out.push(pickAdvertisedTool(factionId, rng));
  }
  return out;
}

/** True for v2 contracts (save v5+). Legacy contracts keep the old random-orb payout rules. */
export function isV2Contract(contract: Pick<BountyContract, 'advertisedTools'>): boolean {
  return Array.isArray(contract.advertisedTools);
}

/**
 * Combat tool drop during a Bounty sortie: same odds as before, rolled from the issuing
 * faction's pool for v2 contracts, or the global §6.2 pool for legacy contracts.
 */
export function rollBountyCombatTool(
  contract: Pick<BountyContract, 'advertisedTools' | 'factionId'> | null | undefined,
  rng: () => number = Math.random
): CraftOrbId {
  if (contract && isV2Contract(contract) && contract.factionId) {
    return rollFactionPoolTool(contract.factionId, rng);
  }
  return rollRandomCraftOrb(rng);
}
