/**
 * Endless Dark Schematics (ORD plan Phase 2, decision record 0012).
 *
 * Schematics are the Endless Dark's persistent progression track. Each schematic unlocks one
 * ordnance module. Tiers open as the pilot clears Endless Dark depths (D-5, D-10, ... D-50);
 * schematics are bought with Brass Scrip at the Hangar Drafting Table, claimed with free
 * veteran picks, or won as advertised warrant (Bounty) rewards.
 *
 * Rules:
 * - A schematic module never drops, never appears in the Bazaar, and never comes out of any
 *   generator until the pilot owns its schematic (`isModuleInDropPool` is the only gate).
 * - Owning an *item* of a schematic module does not grant the schematic; owned items stay usable.
 *
 * This file must not import `catalog.ts` or `campaign.ts` (both import it).
 */

export interface SchematicDef {
  /** Stable save id, e.g. 'schem_hoarfrost_needle'. */
  id: string;
  /** MODULE_BLUEPRINTS key the schematic unlocks. */
  archetypeId: string;
  /** Endless Dark depth whose clear opens this schematic's tier. */
  tierDepth: SchematicTierDepth;
}

export const SCHEMATIC_TIER_DEPTHS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50] as const;
export type SchematicTierDepth = (typeof SCHEMATIC_TIER_DEPTHS)[number];

const def = (archetypeId: string, tierDepth: SchematicTierDepth): SchematicDef => ({
  id: `schem_${archetypeId}`,
  archetypeId,
  tierDepth,
});

/**
 * The Endless Dark arsenal. The campaign (Acts 1–4) teaches the core lanes with Fire,
 * Lightning and physical ordnance; the Endless Dark adds two full status families (Ice:
 * Chill/Freeze/Shatter, Acid: Corroded/Contagion/Hull Boil) plus four advanced specialists
 * (Searchlight, Magneto-Snare, Delayed Afterburner, Clockwork Escort).
 *
 * Ordering rule: each element's enabler arrives before its payoff, the two elements
 * alternate so every tier adds something to a build already in progress, and Nyx depths
 * carry thematic pieces (D-10 Searchlight in the dark, D-20 Snare for the Gravity Well).
 * D-50 is reserved for new archetypes from the ordnance expansion plan.
 */
export const SCHEMATICS: readonly SchematicDef[] = [
  def('hoarfrost_needle', 5),
  def('vitriol_ampoule', 5),
  def('carbon_beam', 10),
  def('brittle_primer', 10),
  def('caustic_bellows', 15),
  def('vitriol_coating', 15),
  def('magneto_snare', 20),
  def('cryo_spire', 20),
  def('glacial_pincer', 25),
  def('delayed_afterburner', 25),
  def('blight_wasp', 30),
  def('clockwork_orbital', 35),
  def('on_shatter_trigger', 40),
  def('alkahest_catalyst', 45),
];

const SCHEMATIC_BY_ID = new Map(SCHEMATICS.map((s) => [s.id, s]));
const SCHEMATIC_BY_ARCHETYPE = new Map(SCHEMATICS.map((s) => [s.archetypeId, s]));

/** Module archetypes that are gated behind a schematic. */
export const SCHEMATIC_MODULE_IDS: ReadonlySet<string> = new Set(
  SCHEMATICS.map((s) => s.archetypeId)
);

export function getSchematicById(id: string): SchematicDef | undefined {
  return SCHEMATIC_BY_ID.get(id);
}

export function getSchematicForArchetype(archetypeId: string): SchematicDef | undefined {
  return SCHEMATIC_BY_ARCHETYPE.get(archetypeId);
}

export function isSchematicModule(archetypeId: string): boolean {
  return SCHEMATIC_MODULE_IDS.has(archetypeId);
}

export function getSchematicsForTier(depth: number): SchematicDef[] {
  return SCHEMATICS.filter((s) => s.tierDepth === depth);
}

/** Tier depths that currently hold at least one schematic. */
export function getPopulatedSchematicTierDepths(): number[] {
  return SCHEMATIC_TIER_DEPTHS.filter((d) => SCHEMATICS.some((s) => s.tierDepth === d));
}

// ==================== SAVE STATE ====================

export interface SchematicProgress {
  /** Owned schematic ids. */
  owned: string[];
  /** Free claims remaining (granted for tiers cleared before they held schematics). */
  veteranPicks: number;
  /**
   * Schematic ids the pilot has been shown. A schematic that appears on a tier the pilot already
   * cleared, and that was never seen, grants one veteran pick for that tier.
   */
  seenSchematicIds: string[];
}

export function createInitialSchematicProgress(): SchematicProgress {
  return { owned: [], veteranPicks: 0, seenSchematicIds: [] };
}

function sanitizeIdList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const v of raw) {
    if (typeof v === 'string' && SCHEMATIC_BY_ID.has(v) && !out.includes(v)) out.push(v);
  }
  return out;
}

export function sanitizeSchematicProgress(raw: unknown): SchematicProgress {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createInitialSchematicProgress();
  }
  const rec = raw as Record<string, unknown>;
  const owned = sanitizeIdList(rec.owned);
  const picks =
    typeof rec.veteranPicks === 'number' && Number.isFinite(rec.veteranPicks)
      ? Math.max(0, Math.min(SCHEMATIC_TIER_DEPTHS.length, Math.floor(rec.veteranPicks)))
      : 0;
  // Seen ids may include ids that no longer exist; keep only known ones.
  const seenSchematicIds = sanitizeIdList(rec.seenSchematicIds);
  return { owned, veteranPicks: picks, seenSchematicIds };
}

// ==================== TIERS ====================

export function isSchematicTierUnlocked(
  depth: number,
  clearedStageIds: readonly string[]
): boolean {
  return clearedStageIds.includes(`dark-${depth}`);
}

export function getUnlockedSchematicTierDepths(clearedStageIds: readonly string[]): number[] {
  return getPopulatedSchematicTierDepths().filter((d) =>
    isSchematicTierUnlocked(d, clearedStageIds)
  );
}

/** The next populated tier the pilot has not opened yet, with the schematics it holds. */
export function getNextSchematicTier(
  clearedStageIds: readonly string[]
): { depth: number; schematics: SchematicDef[] } | null {
  for (const depth of getPopulatedSchematicTierDepths()) {
    if (!isSchematicTierUnlocked(depth, clearedStageIds)) {
      return { depth, schematics: getSchematicsForTier(depth) };
    }
  }
  return null;
}

/**
 * Grants one veteran pick per tier the pilot has already cleared that holds schematics the
 * pilot has never seen, then marks every current schematic as seen. Safe to call on every load:
 * a pilot who clears a tier normally after it was populated earns no pick (it was already seen).
 */
export function reconcileSchematicProgress(
  progress: SchematicProgress,
  clearedStageIds: readonly string[]
): SchematicProgress {
  const seen = new Set(progress.seenSchematicIds);
  const newlyPopulatedClearedTiers = new Set<number>();
  for (const s of SCHEMATICS) {
    if (seen.has(s.id)) continue;
    if (isSchematicTierUnlocked(s.tierDepth, clearedStageIds) && !progress.owned.includes(s.id)) {
      newlyPopulatedClearedTiers.add(s.tierDepth);
    }
  }
  const allIds = SCHEMATICS.map((s) => s.id);
  const unchanged =
    newlyPopulatedClearedTiers.size === 0 && allIds.every((id) => seen.has(id));
  if (unchanged) return progress;
  return {
    ...progress,
    veteranPicks: progress.veteranPicks + newlyPopulatedClearedTiers.size,
    seenSchematicIds: Array.from(new Set([...progress.seenSchematicIds, ...allIds])),
  };
}

// ==================== POOL GATE ====================

export function isSchematicOwned(progress: SchematicProgress | null | undefined, id: string): boolean {
  return Boolean(progress?.owned.includes(id));
}

/**
 * THE drop-pool gate. Non-schematic modules are always in the pool; a schematic module is in
 * the pool only when its schematic is owned.
 */
export function isModuleInDropPool(
  archetypeId: string,
  progress: SchematicProgress | null | undefined
): boolean {
  const s = SCHEMATIC_BY_ARCHETYPE.get(archetypeId);
  if (!s) return true;
  if (!progress) return false;
  return progress.owned.includes(s.id);
}

/** Filters a module archetype list through `isModuleInDropPool`. */
export function filterModulePoolBySchematics(
  archetypeIds: readonly string[],
  progress: SchematicProgress | null | undefined
): string[] {
  return archetypeIds.filter((id) => isModuleInDropPool(id, progress));
}

/** Owned schematic module archetypes (joined onto every drop pool). */
export function getActiveSchematicModuleIds(
  progress: SchematicProgress | null | undefined
): string[] {
  if (!progress) return [];
  return SCHEMATICS.filter((s) => progress.owned.includes(s.id)).map((s) => s.archetypeId);
}

/** A progress record that owns every schematic (balance harnesses, dev unlock-all). */
export function createAllOwnedSchematicProgress(): SchematicProgress {
  const ids = SCHEMATICS.map((s) => s.id);
  return { owned: ids, veteranPicks: 0, seenSchematicIds: ids };
}

// ==================== PRICING ====================

/**
 * Target cost of one schematic, in Endless Dark depth clears at its tier depth (plan §Phase 2).
 * A two-schematic tier costs ~7 clears, so the next tier is always in reach.
 */
export const SCHEMATIC_PRICE_CLEARS = 3.5;

/**
 * Measured median Brass Scrip earned per Endless Dark depth clear, expressed in units of
 * `2^((areaLevel - 1) / 10)` (the shared currency curve in `bazaar.ts`). Salvaging every
 * collected drop at its sell value plus the expected Gilded Baron purse.
 * Calibrated with `npm run scrip-audit` (B-tier preset, 7 seeds, D-5..D-45): overall median
 * 90 units, per-depth medians 71–145 (decision record 0012). Re-run after any loot, salvage
 * or Endless Dark pacing change.
 */
export const ENDLESS_SCRIP_PER_CLEAR_UNITS = 90;

/** Shared currency curve (mirrors `getCurrencyLevelScale` in bazaar.ts without importing it). */
function currencyScale(level: number): number {
  return Math.pow(2, (Math.max(1, Math.floor(level)) - 1) / 10);
}

/** Endless Dark area level for a depth (Lv 41 at D-1). */
export function getDarkDepthAreaLevel(depth: number): number {
  return 40 + Math.max(1, Math.min(50, Math.floor(depth)));
}

export function estimateEndlessScripPerClear(depth: number): number {
  return ENDLESS_SCRIP_PER_CLEAR_UNITS * currencyScale(getDarkDepthAreaLevel(depth));
}

function roundPrice(raw: number): number {
  return Math.max(5, Math.round(raw / 5) * 5);
}

export function getSchematicPrice(schematic: SchematicDef): number {
  return roundPrice(SCHEMATIC_PRICE_CLEARS * estimateEndlessScripPerClear(schematic.tierDepth));
}

// ==================== ACTIONS (pure) ====================

export type SchematicActionResult =
  | { ok: true; progress: SchematicProgress; scripSpent: number }
  | { ok: false; reason: 'unknown' | 'owned' | 'locked' | 'scrip' | 'no_picks' };

export function canAcquireSchematic(
  progress: SchematicProgress,
  id: string,
  clearedStageIds: readonly string[]
): 'ok' | 'unknown' | 'owned' | 'locked' {
  const s = SCHEMATIC_BY_ID.get(id);
  if (!s) return 'unknown';
  if (progress.owned.includes(id)) return 'owned';
  if (!isSchematicTierUnlocked(s.tierDepth, clearedStageIds)) return 'locked';
  return 'ok';
}

export function purchaseSchematic(
  progress: SchematicProgress,
  id: string,
  brassScrip: number,
  clearedStageIds: readonly string[]
): SchematicActionResult {
  const check = canAcquireSchematic(progress, id, clearedStageIds);
  if (check !== 'ok') return { ok: false, reason: check };
  const price = getSchematicPrice(SCHEMATIC_BY_ID.get(id)!);
  if (brassScrip < price) return { ok: false, reason: 'scrip' };
  return { ok: true, progress: { ...progress, owned: [...progress.owned, id] }, scripSpent: price };
}

export function claimSchematicWithVeteranPick(
  progress: SchematicProgress,
  id: string,
  clearedStageIds: readonly string[]
): SchematicActionResult {
  const check = canAcquireSchematic(progress, id, clearedStageIds);
  if (check !== 'ok') return { ok: false, reason: check };
  if (progress.veteranPicks <= 0) return { ok: false, reason: 'no_picks' };
  return {
    ok: true,
    progress: {
      ...progress,
      owned: [...progress.owned, id],
      veteranPicks: progress.veteranPicks - 1,
    },
    scripSpent: 0,
  };
}

/**
 * Grants a schematic outside the shop (warrant payout). Ignores tier locks, so a bounty can
 * grant early access to a single schematic from the next locked tier.
 */
export function grantSchematic(
  progress: SchematicProgress,
  id: string
): { progress: SchematicProgress; duplicate: boolean } {
  if (!SCHEMATIC_BY_ID.has(id) || progress.owned.includes(id)) {
    return { progress, duplicate: true };
  }
  return { progress: { ...progress, owned: [...progress.owned, id] }, duplicate: false };
}

/**
 * Candidates a warrant offer may advertise: unowned schematics from unlocked tiers, plus the
 * next locked populated tier (early access). Excludes ids in `exclude` (already advertised).
 */
export function getBountySchematicCandidates(
  progress: SchematicProgress,
  clearedStageIds: readonly string[],
  exclude: readonly string[] = []
): SchematicDef[] {
  const next = getNextSchematicTier(clearedStageIds);
  return SCHEMATICS.filter((s) => {
    if (progress.owned.includes(s.id) || exclude.includes(s.id)) return false;
    if (isSchematicTierUnlocked(s.tierDepth, clearedStageIds)) return true;
    return next !== null && s.tierDepth === next.depth;
  });
}

/**
 * Which schematic a cleared warrant actually pays (never one the pilot already owns). The
 * advertised schematic if still unowned; otherwise another unowned candidate (open tiers or the
 * next tier, skipping ids promised by other contracts or pending writs, picked by `rng`); or
 * `null` once every reachable schematic is owned, in which case the contract pays no schematic.
 */
export function resolveSchematicPayout(
  progress: SchematicProgress,
  advertisedId: string,
  clearedStageIds: readonly string[],
  promisedElsewhere: readonly string[] = [],
  rng: () => number = Math.random
): string | null {
  if (SCHEMATIC_BY_ID.has(advertisedId) && !progress.owned.includes(advertisedId)) {
    return advertisedId;
  }
  const candidates = getBountySchematicCandidates(progress, clearedStageIds, promisedElsewhere);
  if (candidates.length === 0) return null;
  return candidates[Math.floor(rng() * candidates.length)].id;
}

/**
 * What an advertised warrant schematic will pay as things stand (for offer cards):
 * 'advertised' if still unowned, 'substitute' if owned but another unowned schematic is reachable,
 * or null once every reachable schematic is owned (the chip is hidden).
 */
export function previewSchematicPayout(
  progress: SchematicProgress,
  advertisedId: string,
  clearedStageIds: readonly string[]
): 'advertised' | 'substitute' | null {
  if (SCHEMATIC_BY_ID.has(advertisedId) && !progress.owned.includes(advertisedId)) return 'advertised';
  return getBountySchematicCandidates(progress, clearedStageIds).length > 0 ? 'substitute' : null;
}
