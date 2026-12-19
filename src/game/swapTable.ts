/**
 * The Gilded Baron's Swap Table (BOUNTY_FORGE_WORKSHOP.md §6.3): no dead tools.
 *
 * | Trade                                   | Base | Swap Ledger | Baron R5 (Preferred Client) |
 * | Any 3 → 1 random (no Punch / Infusion)  | 3:1  | 3:1         | 3:1                          |
 * | Any N → 1 chosen common tool            | —    | 4:1         | 3:1                          |
 * | Any N → 1 chosen Socket Punch/Infusion  | —    | 8:1         | 6:1                          |
 *
 * Chosen swaps need the *Swap Ledger* Forge Note; Preferred Client improves those ratios.
 * Pure and seedable.
 */
import {
  ALL_CRAFT_ORB_IDS,
  FORGE_TOOL_BASE_WEIGHTS,
  rollWeightedForgeTool,
} from './craftOrbs';
import type { CraftOrbId, CraftOrbInventory, ForgeNoteId } from './types';

export const SWAP_RANDOM_RATIO = 3;
export const SWAP_RARE_TOOLS: CraftOrbId[] = ['add_socket', 'infusion_core'];
export const SWAP_COMMON_TOOLS: CraftOrbId[] = [
  'upgrade_mod',
  'reroll_mod',
  'lock_upgrade_mod',
  'remove_locked_mod',
  'tune_cube_synergy',
  'graft',
];

/** Disclosure gate (§0.3): the Swap Table shows once the player owns this many tools. */
export const SWAP_TABLE_MIN_TOOLS_TO_SHOW = 3;

export interface SwapContext {
  notes: readonly ForgeNoteId[];
  /** Baron R5 Preferred Client. */
  preferredClient: boolean;
}

export type SwapRequest = { mode: 'random' } | { mode: 'chosen'; tool: CraftOrbId };

/** Tools given up in a trade, by id. */
export type SwapOffer = Partial<Record<CraftOrbId, number>>;

/** Random-swap pool: §6.2 base weights without Socket Punch and Infusion Core. */
export function getRandomSwapWeights(): Partial<Record<CraftOrbId, number>> {
  const out: Partial<Record<CraftOrbId, number>> = {};
  for (const id of ALL_CRAFT_ORB_IDS) {
    if (!SWAP_RARE_TOOLS.includes(id)) out[id] = FORGE_TOOL_BASE_WEIGHTS[id];
  }
  return out;
}

export function isChosenSwapUnlocked(ctx: SwapContext): boolean {
  return ctx.notes.includes('swap_ledger');
}

/** Tools required for a request, or `null` when that trade is still locked. */
export function getSwapRatio(request: SwapRequest, ctx: SwapContext): number | null {
  if (request.mode === 'random') return SWAP_RANDOM_RATIO;
  if (!isChosenSwapUnlocked(ctx)) return null;
  const rare = SWAP_RARE_TOOLS.includes(request.tool);
  if (ctx.preferredClient) return rare ? 6 : 3;
  return rare ? 8 : 4;
}

export function countSwapOffer(offer: SwapOffer): number {
  let total = 0;
  for (const v of Object.values(offer)) total += Math.max(0, Math.floor(v ?? 0));
  return total;
}

export interface SwapValidation {
  valid: boolean;
  reason?: string;
  ratio: number | null;
}

export function validateForgeSwap(
  inventory: CraftOrbInventory,
  offer: SwapOffer,
  request: SwapRequest,
  ctx: SwapContext
): SwapValidation {
  const ratio = getSwapRatio(request, ctx);
  if (ratio === null) return { valid: false, reason: "Chosen trades need Buster's Swap Ledger", ratio };
  for (const [id, n] of Object.entries(offer) as Array<[CraftOrbId, number]>) {
    const count = Math.max(0, Math.floor(n ?? 0));
    if (count <= 0) continue;
    if (!ALL_CRAFT_ORB_IDS.includes(id)) return { valid: false, reason: 'Unknown tool', ratio };
    if ((inventory[id] ?? 0) < count) return { valid: false, reason: 'Not enough tools', ratio };
    if (request.mode === 'chosen' && id === request.tool) {
      return { valid: false, reason: "Can't trade a tool for itself", ratio };
    }
  }
  const total = countSwapOffer(offer);
  if (total !== ratio) {
    return { valid: false, reason: `Put exactly ${ratio} tools on the table (${total} now)`, ratio };
  }
  return { valid: true, ratio };
}

export interface SwapResult {
  inventory: CraftOrbInventory;
  received: CraftOrbId;
}

/** Performs a validated trade; returns `null` if the trade is invalid. */
export function applyForgeSwap(
  inventory: CraftOrbInventory,
  offer: SwapOffer,
  request: SwapRequest,
  ctx: SwapContext,
  rng: () => number = Math.random
): SwapResult | null {
  if (!validateForgeSwap(inventory, offer, request, ctx).valid) return null;
  const next = { ...inventory };
  for (const [id, n] of Object.entries(offer) as Array<[CraftOrbId, number]>) {
    const count = Math.max(0, Math.floor(n ?? 0));
    if (count > 0) next[id] = Math.max(0, (next[id] ?? 0) - count);
  }
  const received =
    request.mode === 'chosen' ? request.tool : rollWeightedForgeTool(getRandomSwapWeights(), rng);
  next[received] = Math.min(999, (next[received] ?? 0) + 1);
  return { inventory: next, received };
}
