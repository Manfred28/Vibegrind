/**
 * Dynamic crafting iLvl ceiling (BOUNTY_FORGE_WORKSHOP.md §6.6).
 *
 * `max(96, highestLootIlvlReached)` capped at 140, where `highestLootIlvlReached` is the best
 * loot level the player has actually reached in any pillar:
 * - **Endless Dark**: the area level of the highest unlocked Dark stage (≤ 90, so the 96 floor wins);
 * - **The Final Maw**: the area level of the deepest cleared depth (`getMawAreaLevel`, 91 + depth − 1);
 * - **Eternal Light**: the top Apex Solarius drop iLvl of the highest defeated Crown (99..139).
 *
 * Pure function of save-derived inputs so Phase 4 (endgame Bounties) can add a contract term
 * without touching the Forge.
 */
import { getApexSolariusDropIlvlRange } from './eternalLight';
import { getMawAreaLevel } from './mawUpgrades';
import { ENDLESS_DARK_LEVEL_FLOOR } from './progression';
import type { EternalLightCrown } from './types';
import { BASE_CRAFT_ITEM_LEVEL_CAP, MAX_CRAFT_ITEM_LEVEL_CAP } from './craftOrbs';

export interface CraftCapInputs {
  /** `getHighestUnlockedDarkStage(clearedStageIds)` (0 when the Endless Dark is locked). */
  highestUnlockedDarkStage: number;
  /** `mawProgress.bestClearedDepth` (0 = none). */
  mawBestClearedDepth: number;
  /** `eternalLightProgress.highestDefeatedCrown` (0 = none). */
  eternalHighestDefeatedCrown: number;
  /**
   * Optional extra loot level already reached elsewhere (Phase 4: highest endgame Bounty
   * strongbox iLvl). Ignored when absent.
   */
  extraLootIlvlReached?: number;
}

export function getHighestLootIlvlReached(inputs: Partial<CraftCapInputs>): number {
  let best = 0;
  const dark = Math.floor(inputs.highestUnlockedDarkStage ?? 0);
  if (dark > 0) best = Math.max(best, ENDLESS_DARK_LEVEL_FLOOR - 1 + Math.min(50, dark));
  const depth = Math.floor(inputs.mawBestClearedDepth ?? 0);
  if (depth > 0) best = Math.max(best, getMawAreaLevel(depth));
  const crown = Math.floor(inputs.eternalHighestDefeatedCrown ?? 0);
  if (crown > 0) {
    best = Math.max(best, getApexSolariusDropIlvlRange(Math.min(5, crown) as EternalLightCrown).maxIlvl);
  }
  const extra = inputs.extraLootIlvlReached;
  if (typeof extra === 'number' && Number.isFinite(extra)) best = Math.max(best, Math.floor(extra));
  return best;
}

export function getCraftItemLevelCap(inputs: Partial<CraftCapInputs> = {}): number {
  return Math.min(
    MAX_CRAFT_ITEM_LEVEL_CAP,
    Math.max(BASE_CRAFT_ITEM_LEVEL_CAP, getHighestLootIlvlReached(inputs))
  );
}
