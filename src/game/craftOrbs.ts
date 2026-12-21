import {
  applyModuleBonusStat,
  createModuleItem,
  createMythicModuleItem,
  createWeaponItem,
  formatModuleAffixLabel,
  getModuleAffixPool,
  getSlotLayout,
  getWeaponMaxSlots,
  getWeaponTopology,
  pickWeightedDistinctStats,
  rescaleModuleAffixValue,
  rollModuleAffixValue,
} from './catalog';
export { getWeaponMaxSlots as getWeaponMaxSlotCap } from './catalog';
import {
  ALL_CUBE_BONUS_STATS,
  applyCubeBonusAffix,
  composeCubeAffixLabel,
  computeCubeAffixValue,
  computeCubePrimaryBaseValue,
  createPowerCubeItem,
  CUBE_SYNERGY_BLUEPRINTS,
  formatCubeSummary,
  getCubeBonusAffixes,
  MASTERWORK_GLYPH,
  rescaleCubeAffixValue,
  rollCubeBonusAffixCount,
  SYNERGIES_BY_CUBE_TYPE,
} from './defenseCatalog';
import { compileDefenseProfile } from './defenseCompiler';
import {
  CompiledDefenseProfile,
  CraftOrbId,
  CraftOrbInventory,
  CubeBonusAffix,
  CubeBonusStatKey,
  CubeSynergyId,
  CubeSynergyTrait,
  DefenseGridState,
  DefensiveRelicItem,
  ForgeAffixRecord,
  ModuleBonusStat,
  ModuleBonusStatKey,
  ModuleItem,
  PowerCubeItem,
  RARITY_META,
  Rarity,
  WeaponItem,
} from './types';
import type { ForgeNoteId } from './types';

/** Crafting iLvl floor of the dynamic cap (§6.6); `getCraftItemLevelCap` lives in `craftCap.ts`. */
export const BASE_CRAFT_ITEM_LEVEL_CAP = 96;
/** Hard ceiling of the dynamic crafting cap (§6.6), matching the 140 loot hard cap. */
export const MAX_CRAFT_ITEM_LEVEL_CAP = 140;

/**
 * Save-derived context every Forge v2 tool reads. Keep it small and pure: the hook builds it
 * from the save (`getCraftItemLevelCap`, `getTemperWardenIlvlStep`, Forge Notes).
 */
export interface ForgeCraftContext {
  /** Dynamic crafting iLvl ceiling (96..140, §6.6). */
  itemLevelCap: number;
  /** iLvl Temper Flux adds at Sky Warden (+3, or +5 with Treasury Bullion Grade). */
  wardenIlvlStep: number;
  /** Forge Notes recovered (gates Graft, Infusion, Rivet Reclaim, chosen swaps, Masterwork). */
  notes: readonly ForgeNoteId[];
}

export const DEFAULT_FORGE_CONTEXT: ForgeCraftContext = {
  itemLevelCap: BASE_CRAFT_ITEM_LEVEL_CAP,
  wardenIlvlStep: 3,
  notes: [],
};

export function hasForgeNote(ctx: Pick<ForgeCraftContext, 'notes'>, note: ForgeNoteId): boolean {
  return ctx.notes.includes(note);
}

export type CraftOrbTargetKind =
  | 'weapon'
  | 'locked_slot'
  | 'module_or_cube'
  | 'open_slot'
  | 'cube'
  /** Graft Torch: a same-kind donor's affix onto a module or cube (needs *Graftwork*). */
  | 'graft'
  /** Infusion Core: a higher-iLvl donor of the same category (needs *Infusion*). */
  | 'infusion';

export interface CraftOrbMeta {
  id: CraftOrbId;
  name: string;
  shortName: string;
  rarityTier: 'Epic' | 'Rare';
  rarity: Rarity;
  accentHex: string;
  textClass: string;
  borderClass: string;
  bgClass: string;
  targetKind: CraftOrbTargetKind;
  scopeLabel: string;
  isDestructive?: boolean;
  shortRule: string;
  targetingHint: string;
  /** Forge Note that unlocks this tool's technique (§6.4). */
  requiresNote?: ForgeNoteId;
}

/** Ordered by craft category for the Forge Satchel (all eight Forge Tools). */
export const CRAFT_ORB_ORDER: CraftOrbId[] = [
  'upgrade_mod',
  'reroll_mod',
  'graft',
  'infusion_core',
  'add_socket',
  'tune_cube_synergy',
  'lock_upgrade_mod',
  'remove_locked_mod',
];

/**
 * Tools whose technique comes from Buster's Forge Notes (§6.4). They still drop and can be
 * traded at the Swap Table before the note is found (D6.2); the Satchel flags them
 * "Technique unknown: recover Buster's notes" until then.
 */
export const LOCKED_TECHNIQUE_TOOL_IDS: CraftOrbId[] = ['graft', 'infusion_core'];

/** Every inventory key (sanitizers and totals iterate this). */
export const ALL_CRAFT_ORB_IDS: CraftOrbId[] = [...CRAFT_ORB_ORDER];

/** Copy shown on tools whose Forge Note is still missing (§6.2, D6.2). */
export const TECHNIQUE_UNKNOWN_LABEL = "Technique unknown: recover Buster's notes";

/**
 * §6.2 base weights: the global drop pool (`rollRandomCraftOrb`), faction pools (specialties ×3,
 * `getFactionToolPool`) and the Baron's "any" wildcard.
 */
export const FORGE_TOOL_BASE_WEIGHTS: Record<CraftOrbId, number> = {
  upgrade_mod: 18,
  reroll_mod: 20,
  lock_upgrade_mod: 16,
  remove_locked_mod: 12,
  tune_cube_synergy: 14,
  graft: 12,
  add_socket: 5,
  infusion_core: 3,
};

export const CRAFT_ORB_META: Record<CraftOrbId, CraftOrbMeta> = {
  upgrade_mod: {
    id: 'upgrade_mod',
    name: 'Temper Flux',
    shortName: 'Temper',
    rarityTier: 'Rare',
    rarity: 'ace',
    accentHex: '#38BDF8',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400/70',
    bgClass: 'bg-sky-950/40',
    targetKind: 'module_or_cube',
    scopeLabel: 'Module / Cube',
    shortRule: '+1 Rarity keeping every affix (adds the new slots), or +iLvl at Sky Warden',
    targetingHint: 'Select an Ordnance Module or Power Cube. Existing affixes stay; a rarity bump adds new ones.',
  },
  reroll_mod: {
    id: 'reroll_mod',
    name: 'Calibrator',
    shortName: 'Calibrate',
    rarityTier: 'Rare',
    rarity: 'ace',
    accentHex: '#F59E0B',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-400/70',
    bgClass: 'bg-amber-950/40',
    targetKind: 'module_or_cube',
    scopeLabel: 'Module / Cube',
    shortRule: 'Roll 3 affix sets side by side, then pick one or keep current',
    targetingHint: 'Select a Brass+ Module or Cube. Hold one affix (costs 2) to keep it in every candidate.',
  },
  graft: {
    id: 'graft',
    name: 'Graft Torch',
    shortName: 'Graft',
    rarityTier: 'Rare',
    rarity: 'ace',
    accentHex: '#5EEAD4',
    textClass: 'text-teal-200',
    borderClass: 'border-teal-300/70',
    bgClass: 'bg-teal-950/40',
    targetKind: 'graft',
    scopeLabel: 'Module / Cube',
    isDestructive: true,
    shortRule: 'Melt a same-kind donor to copy one chosen affix over one chosen affix',
    targetingHint: 'Select the item to improve, then a donor of the same kind (Module kind or Cube pillar) from Cargo.',
    requiresNote: 'graftwork',
  },
  infusion_core: {
    id: 'infusion_core',
    name: 'Infusion Core',
    shortName: 'Infuse',
    rarityTier: 'Epic',
    rarity: 'warden',
    accentHex: '#F0ABFC',
    textClass: 'text-fuchsia-200',
    borderClass: 'border-fuchsia-300/70',
    bgClass: 'bg-fuchsia-950/40',
    targetKind: 'infusion',
    scopeLabel: 'Any gear',
    isDestructive: true,
    shortRule: "Melt a higher-iLvl donor to raise an item's iLvl, keeping everything else",
    targetingHint: 'Select the item to raise, then a higher-iLvl donor of the same category.',
    requiresNote: 'infusion',
  },
  add_socket: {
    id: 'add_socket',
    name: 'Socket Punch',
    shortName: '+1 Slot',
    rarityTier: 'Epic',
    rarity: 'warden',
    accentHex: '#C084FC',
    textClass: 'text-purple-300',
    borderClass: 'border-purple-400/75',
    bgClass: 'bg-purple-950/45',
    targetKind: 'weapon',
    scopeLabel: 'Weapon',
    shortRule: 'Add +1 open slot to a weapon (max 1 punch per weapon, up to chassis cap)',
    targetingHint:
      'Select an unpunched weapon below its chassis slot cap (9 standard · 10 Heavy · 5 Compact).',
  },
  tune_cube_synergy: {
    id: 'tune_cube_synergy',
    name: 'Gyro-Aligner',
    shortName: 'Synergy',
    rarityTier: 'Rare',
    rarity: 'ace',
    accentHex: '#2DD4BF',
    textClass: 'text-teal-300',
    borderClass: 'border-teal-400/70',
    bgClass: 'bg-teal-950/40',
    targetKind: 'cube',
    scopeLabel: 'Power Cube',
    shortRule: 'Choose any pillar Synergy Trait or Plain +25% output on a Power Cube',
    targetingHint: 'Select any Defense Power Cube on your Grid or in Cargo to imprint its spatial synergy.',
  },
  lock_upgrade_mod: {
    id: 'lock_upgrade_mod',
    name: 'Rivet-Seal',
    shortName: 'Seal +4',
    rarityTier: 'Rare',
    rarity: 'ace',
    accentHex: '#F43F5E',
    textClass: 'text-rose-300',
    borderClass: 'border-rose-400/70',
    bgClass: 'bg-rose-950/40',
    targetKind: 'open_slot',
    scopeLabel: 'Open Slot',
    isDestructive: true,
    shortRule: 'Permanently rivet a slotted module for +4 iLvl & +1 Rarity (affixes kept)',
    targetingHint: 'Select a filled open slot on your equipped weapon to permanently rivet and supercharge it.',
  },
  remove_locked_mod: {
    id: 'remove_locked_mod',
    name: 'Rivet-Breaker',
    shortName: 'Unrivet',
    rarityTier: 'Rare',
    rarity: 'ace',
    accentHex: '#FB923C',
    textClass: 'text-orange-300',
    borderClass: 'border-orange-400/75',
    bgClass: 'bg-orange-950/40',
    targetKind: 'locked_slot',
    scopeLabel: 'Riveted Slot',
    isDestructive: true,
    shortRule: 'Strip 1 riveted slot into an empty open slot',
    targetingHint: 'Select a riveted (locked) slot on your equipped weapon to torch it open.',
  },
};

/** True when the tool's technique is known (always, unless it needs a missing Forge Note). */
export function isForgeToolTechniqueKnown(
  orbId: CraftOrbId,
  notes: readonly ForgeNoteId[]
): boolean {
  const note = CRAFT_ORB_META[orbId].requiresNote;
  return !note || notes.includes(note);
}

export function createEmptyCraftOrbInventory(): CraftOrbInventory {
  return {
    add_socket: 0,
    remove_locked_mod: 0,
    upgrade_mod: 0,
    reroll_mod: 0,
    lock_upgrade_mod: 0,
    tune_cube_synergy: 0,
    graft: 0,
    infusion_core: 0,
  };
}

export function sanitizeCraftOrbInventory(
  raw?: Partial<Record<string, unknown>> | null
): CraftOrbInventory {
  const clean = createEmptyCraftOrbInventory();
  if (!raw || typeof raw !== 'object') return clean;
  for (const id of ALL_CRAFT_ORB_IDS) {
    const val = raw[id];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      clean[id] = Math.min(999, Math.floor(val));
    }
  }
  return clean;
}

export function getTotalCraftOrbCount(inv: CraftOrbInventory): number {
  let total = 0;
  for (const id of ALL_CRAFT_ORB_IDS) {
    total += inv[id] ?? 0;
  }
  return total;
}

/** Weighted pick over a partial weight table (seedable; used by faction tool pools). */
export function rollWeightedForgeTool(
  weights: Partial<Record<CraftOrbId, number>>,
  rng: () => number = Math.random
): CraftOrbId {
  const entries = (Object.entries(weights) as Array<[CraftOrbId, number]>).filter(
    ([, w]) => typeof w === 'number' && w > 0
  );
  let total = 0;
  for (const [, w] of entries) total += w;
  if (total <= 0) return 'upgrade_mod';
  let r = rng() * total;
  for (const [id, w] of entries) {
    r -= w;
    if (r < 0) return id;
  }
  return entries[entries.length - 1][0];
}

/** Global Forge Tool drop (boss drops, legacy contracts): the §6.2 base weights. */
export function rollRandomCraftOrb(rng: () => number = Math.random): CraftOrbId {
  return rollWeightedForgeTool(FORGE_TOOL_BASE_WEIGHTS, rng);
}

export function getNextCraftRarity(rarity: Rarity): Rarity | null {
  if (rarity === 'standard') return 'brass';
  if (rarity === 'brass') return 'ace';
  if (rarity === 'ace') return 'warden';
  return null;
}

export function countUnlockedSlots(weapon: WeaponItem): number {
  let unlocked = 0;
  for (let i = 0; i < weapon.totalSlots; i += 1) {
    if (!weapon.lockedSlots[i]) unlocked += 1;
  }
  return unlocked;
}

// ==================== AFFIX REBUILD HELPERS (Temper keeps affixes, §6.1) ====================

const RIVET_SEALED_SUFFIX = 'Rivet-Sealed';
const RIVET_SEALED_BARE_LABEL = 'Rivet-Sealed (+4 iLvl)';

function isMythicModule(mod: ModuleItem): boolean {
  return mod.rarity === 'mythic' || Boolean(mod.mythicAspectId);
}

function isMythicCube(cube: PowerCubeItem): boolean {
  return cube.rarity === 'mythic' || Boolean(cube.mythicAspectId);
}

/** Trailing rivet descriptor of a riveted module's label (kept through rebuilds). */
function getRivetLabelSuffix(mod: ModuleItem): string | undefined {
  const label = mod.affixLabel ?? '';
  if (label === RIVET_SEALED_BARE_LABEL || label.endsWith(` · ${RIVET_SEALED_SUFFIX}`)) {
    return RIVET_SEALED_SUFFIX;
  }
  const m = /(\+\d+ iLvl Riveted)$/.exec(label);
  return m ? m[1] : undefined;
}

export function composeModuleAffixLabel(
  stats: ModuleBonusStat[],
  masterworkAffix?: ModuleBonusStatKey,
  rivetSuffix?: string
): string | undefined {
  const parts = stats.map((s) =>
    s.stat === masterworkAffix ? `${s.label} ${MASTERWORK_GLYPH} Masterwork` : s.label
  );
  if (rivetSuffix) {
    if (parts.length === 0) {
      return rivetSuffix === RIVET_SEALED_SUFFIX ? RIVET_SEALED_BARE_LABEL : rivetSuffix;
    }
    parts.push(rivetSuffix);
  }
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

function buildModuleBase(mod: ModuleItem, rarity: Rarity, itemLevel: number): ModuleItem {
  return mod.mythicAspectId
    ? createMythicModuleItem(mod.mythicAspectId, itemLevel, false)
    : createModuleItem(mod.archetypeId, rarity, false, itemLevel);
}

/**
 * Rebuilds a module at a rarity/iLvl from its blueprint and re-applies an explicit affix list.
 * Identity (id, Salvage Lock, Masterwork, rivet label) is preserved.
 */
export function rebuildModuleWithAffixes(
  mod: ModuleItem,
  rarity: Rarity,
  itemLevel: number,
  stats: Array<Pick<ModuleBonusStat, 'stat' | 'value'>>,
  options?: { rivetSuffix?: string | null }
): ModuleItem {
  const base = buildModuleBase(mod, rarity, itemLevel);
  const applied = stats.map((s) => applyModuleBonusStat(base, s.stat, s.value));
  const masterworkAffix =
    mod.masterworkAffix && applied.some((a) => a.stat === mod.masterworkAffix)
      ? mod.masterworkAffix
      : undefined;
  const rivetSuffix =
    options?.rivetSuffix === null ? undefined : options?.rivetSuffix ?? getRivetLabelSuffix(mod);
  const out: ModuleItem = { ...base, id: mod.id };
  delete out.bonusStats;
  delete out.affixLabel;
  if (mod.locked) out.locked = true;
  if (applied.length > 0) out.bonusStats = applied;
  if (masterworkAffix) out.masterworkAffix = masterworkAffix;
  const label = composeModuleAffixLabel(applied, masterworkAffix, rivetSuffix);
  if (label) out.affixLabel = label;
  return out;
}

/** Existing affixes rescaled to a new rarity/iLvl (relative roll position preserved). */
function rescaleModuleStats(
  mod: ModuleItem,
  toRarity: Rarity,
  toLevel: number
): Array<Pick<ModuleBonusStat, 'stat' | 'value'>> {
  return (mod.bonusStats ?? []).map((s) => ({
    stat: s.stat,
    value: rescaleModuleAffixValue(
      mod.kind,
      s.stat,
      s.value,
      { itemLevel: mod.itemLevel, rarity: mod.rarity },
      { itemLevel: toLevel, rarity: toRarity }
    ),
  }));
}

/** Total affix count a module should reach on a Temper rarity bump (Ace: 2, or 3 at 38%). */
function rollModuleTemperTargetCount(toRarity: Rarity, rng: () => number): number {
  if (toRarity === 'brass') return 1;
  if (toRarity === 'ace') return rng() < 0.38 ? 3 : 2;
  if (toRarity === 'warden') return 3;
  return 0;
}

export const TEMPER_ACE_EXTRA_AFFIX_CHANCE = 0.38;

/**
 * Re-forges a module to a new rarity/iLvl keeping every existing affix (rescaled) and, on a
 * rarity bump, rolling only the newly granted slots.
 */
function reforgeModuleKeepingAffixes(
  mod: ModuleItem,
  toRarity: Rarity,
  toLevel: number,
  rng: () => number
): ModuleItem {
  const kept = rescaleModuleStats(mod, toRarity, toLevel);
  const stats = [...kept];
  if (toRarity !== mod.rarity) {
    const total = rollModuleTemperTargetCount(toRarity, rng);
    const add = Math.max(0, total - kept.length);
    if (add > 0) {
      const probe = buildModuleBase(mod, toRarity, toLevel);
      const taken = new Set(kept.map((k) => k.stat));
      const pool = getModuleAffixPool(probe).filter((e) => !taken.has(e.stat));
      for (const stat of pickWeightedDistinctStats(pool, add, rng)) {
        stats.push({ stat, value: rollModuleAffixValue(mod.kind, stat, toLevel, toRarity, rng) });
      }
    }
  }
  return rebuildModuleWithAffixes(mod, toRarity, toLevel, stats);
}

/** Cube base (no affixes) at a rarity/iLvl keeping type and synergy identity. */
function buildCubeBase(cube: PowerCubeItem, rarity: Rarity, itemLevel: number): PowerCubeItem {
  return createPowerCubeItem(cube.cubeType, rarity, {
    allowAffix: false,
    synergyId: cube.synergy ? cube.synergy.id : null,
    itemLevel,
  });
}

/** Rebuilds a cube at a rarity/iLvl and re-applies an explicit affix list (identity preserved). */
export function rebuildCubeWithAffixes(
  cube: PowerCubeItem,
  rarity: Rarity,
  itemLevel: number,
  affixes: Array<Pick<CubeBonusAffix, 'stat' | 'value'>>
): PowerCubeItem {
  const base = buildCubeBase(cube, rarity, itemLevel);
  const applied = affixes.map((a) => applyCubeBonusAffix(base, a.stat, a.value));
  const masterworkAffix =
    cube.masterworkAffix && applied.some((a) => a.stat === cube.masterworkAffix)
      ? cube.masterworkAffix
      : undefined;
  const out: PowerCubeItem = { ...base, id: cube.id };
  if (cube.locked) out.locked = true;
  out.bonusAffixes = applied;
  if (masterworkAffix) out.masterworkAffix = masterworkAffix;
  const label = composeCubeAffixLabel(applied, masterworkAffix);
  if (label) out.affixLabel = label;
  else delete out.affixLabel;
  return out;
}

function reforgeCubeKeepingAffixes(
  cube: PowerCubeItem,
  toRarity: Rarity,
  toLevel: number,
  rng: () => number
): PowerCubeItem {
  const existing = getCubeBonusAffixes(cube) ?? [];
  const kept = existing.map((a) => ({
    stat: a.stat,
    value: rescaleCubeAffixValue(a.stat, a.value, cube.itemLevel, toLevel),
  }));
  const affixes = [...kept];
  if (toRarity !== cube.rarity) {
    const total = rollCubeBonusAffixCount(toRarity, rng);
    const add = Math.max(0, total - kept.length);
    if (add > 0) {
      const taken = new Set(kept.map((k) => k.stat));
      const pool = shuffled(
        ALL_CUBE_BONUS_STATS.filter((s) => !taken.has(s)),
        rng
      );
      const newTotal = kept.length + Math.min(add, pool.length);
      for (const stat of pool.slice(0, add)) {
        affixes.push({ stat, value: computeCubeAffixValue(stat, toLevel, newTotal) });
      }
    }
  }
  return rebuildCubeWithAffixes(cube, toRarity, toLevel, affixes);
}

function shuffled<T>(items: T[], rng: () => number): T[] {
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool;
}

// ==================== VALIDATION & PREVIEW HELPERS ====================

export interface CraftValidation {
  valid: boolean;
  preview: string;
  reason?: string;
}

const invalid = (reason: string): CraftValidation => ({ valid: false, preview: '', reason });

/** Temper result level at Sky Warden (+3/+5, capped), or the same level on a rarity bump. */
export function getTemperResultLevel(
  rarity: Rarity,
  itemLevel: number,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): number {
  if (getNextCraftRarity(rarity)) return itemLevel;
  return Math.min(ctx.itemLevelCap, itemLevel + ctx.wardenIlvlStep);
}

export function validateOrbOnWeapon(
  orbId: CraftOrbId,
  weapon: WeaponItem
): CraftValidation {
  if (orbId !== 'add_socket') {
    return invalid('Requires Socket Punch');
  }
  if (weapon.socketPunched) {
    return invalid('Already Punched (1/1)');
  }
  const cap = getWeaponMaxSlots(weapon);
  if (weapon.totalSlots >= cap) {
    return invalid(`At Chassis Cap (${cap}/${cap})`);
  }
  const topology = getWeaponTopology(weapon);
  if (topology?.kind === 'forked') {
    const nextSlotIdx = weapon.totalSlots;
    const nextLayout = getSlotLayout({
      archetypeId: weapon.archetypeId,
      totalSlots: weapon.totalSlots + 1,
    });
    const targetLaneIdx = nextLayout.lanes.findIndex((lane) => lane.includes(nextSlotIdx));
    const laneNote = targetLaneIdx >= 0 ? `extends Lane ${targetLaneIdx + 1} · ` : '';
    return {
      valid: true,
      preview: `${weapon.totalSlots} Slots → ${weapon.totalSlots + 1} Slots (${laneNote}1/1 Punch · Cap ${cap})`,
    };
  }
  return {
    valid: true,
    preview: `${weapon.totalSlots} Slots → ${weapon.totalSlots + 1} Slots (1/1 Punch · Cap ${cap})`,
  };
}

export function validateOrbOnLockedSlot(
  orbId: CraftOrbId,
  weapon: WeaponItem,
  slotIndex: number,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): CraftValidation {
  if (orbId !== 'remove_locked_mod') {
    return invalid('Requires Rivet-Breaker');
  }
  const locked = weapon.lockedSlots[slotIndex];
  if (!locked) {
    return invalid('Slot is not riveted');
  }
  return {
    valid: true,
    preview: hasForgeNote(ctx, 'rivet_reclaim')
      ? `Unrivet ${locked.name} → Open Slot #${slotIndex + 1} · module returns to Cargo`
      : `Unrivet ${locked.name} → Open Slot #${slotIndex + 1}`,
  };
}

export function validateOrbOnModule(
  orbId: CraftOrbId,
  mod: ModuleItem,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): CraftValidation {
  if (orbId === 'upgrade_mod') {
    if (isMythicModule(mod)) {
      return invalid('Mythic (Drop-Only Cap)');
    }
    const nextRarity = getNextCraftRarity(mod.rarity);
    if (nextRarity) {
      return {
        valid: true,
        preview: `${RARITY_META[mod.rarity].label} → ${RARITY_META[nextRarity].label} · affixes kept`,
      };
    }
    if (mod.itemLevel >= ctx.itemLevelCap) {
      return invalid(`Max Lv ${ctx.itemLevelCap}`);
    }
    const nextLvl = getTemperResultLevel(mod.rarity, mod.itemLevel, ctx);
    return {
      valid: true,
      preview: `Sky Warden Lv ${mod.itemLevel} → Lv ${nextLvl}`,
    };
  }

  if (orbId === 'reroll_mod') {
    if (mod.rarity === 'standard' || !mod.bonusStats || mod.bonusStats.length === 0) {
      return invalid('Needs Brass+');
    }
    return {
      valid: true,
      preview: mod.mythicAspectId
        ? `Calibrate Mythic affixes (keeps ${mod.mythicAspectName ?? mod.name})`
        : `Calibrate ${RARITY_META[mod.rarity].label} bonus affixes`,
    };
  }

  return invalid('Incompatible tool');
}

export function validateOrbOnOpenSlot(
  orbId: CraftOrbId,
  weapon: WeaponItem,
  slotIndex: number,
  mod: ModuleItem | null | undefined,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): CraftValidation {
  if (orbId === 'upgrade_mod' || orbId === 'reroll_mod') {
    if (!mod) return invalid('Slot is empty');
    return validateOrbOnModule(orbId, mod, ctx);
  }
  if (orbId !== 'lock_upgrade_mod') {
    return invalid('Incompatible tool');
  }
  if (weapon.lockedSlots[slotIndex]) {
    return invalid('Already riveted');
  }
  if (!mod) {
    return invalid('Empty slot');
  }
  if (isMythicModule(mod)) {
    return invalid('Mythics cannot be riveted');
  }
  if (countUnlockedSlots(weapon) <= 1) {
    return invalid('Keep 1 Open Slot');
  }
  const nextRarity = getNextCraftRarity(mod.rarity) ?? mod.rarity;
  const nextLvl = getRivetSealResultLevel(mod.itemLevel, ctx);
  const rarityPart =
    nextRarity !== mod.rarity
      ? `${RARITY_META[mod.rarity].label} → ${RARITY_META[nextRarity].label}`
      : RARITY_META[mod.rarity].label;
  return {
    valid: true,
    preview: `${rarityPart} · Lv ${mod.itemLevel} → ${nextLvl} · Riveted`,
  };
}

/** Rivet-Seal adds +4 iLvl (never lowers an item already above the cap). */
export function getRivetSealResultLevel(
  itemLevel: number,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): number {
  return Math.max(itemLevel, Math.min(ctx.itemLevelCap, itemLevel + 4));
}

export function validateOrbOnPowerCube(
  orbId: CraftOrbId,
  cube: PowerCubeItem,
  targetSynergyId?: CubeSynergyId | null,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): CraftValidation {
  if (cube.mythicAspectId === 'prism_conduit') {
    return invalid('Mythic Conduit (Fixed)');
  }
  if (orbId === 'upgrade_mod') {
    if (cube.rarity === 'mythic') {
      return invalid('Mythic (Drop-Only Cap)');
    }
    if (getCubeBonusAffixes(cube) === null) {
      return invalid('Unreadable affixes');
    }
    const nextRarity = getNextCraftRarity(cube.rarity);
    if (nextRarity) {
      return {
        valid: true,
        preview: `${RARITY_META[cube.rarity].label} → ${RARITY_META[nextRarity].label} · affixes kept`,
      };
    }
    if (cube.itemLevel >= ctx.itemLevelCap) {
      return invalid(`Max Lv ${ctx.itemLevelCap}`);
    }
    const nextLvl = getTemperResultLevel(cube.rarity, cube.itemLevel, ctx);
    return {
      valid: true,
      preview: `Sky Warden Lv ${cube.itemLevel} → Lv ${nextLvl}`,
    };
  }

  if (orbId === 'reroll_mod') {
    if (cube.rarity === 'standard') {
      return invalid('Needs Brass+');
    }
    const affixes = getCubeBonusAffixes(cube);
    if (!affixes || affixes.length === 0) {
      return invalid(affixes ? 'No affixes to calibrate' : 'Unreadable affixes');
    }
    return {
      valid: true,
      preview: `Calibrate ${RARITY_META[cube.rarity].label} bonus affixes`,
    };
  }

  if (orbId === 'tune_cube_synergy') {
    if (targetSynergyId === undefined) {
      return {
        valid: true,
        preview: 'Choose pillar Synergy or Plain +25%',
      };
    }
    const currentId = cube.synergy?.id ?? null;
    if (targetSynergyId === currentId) {
      return invalid('Already has this trait');
    }
    if (targetSynergyId !== null) {
      const validIds = SYNERGIES_BY_CUBE_TYPE[cube.cubeType];
      if (!validIds.includes(targetSynergyId)) {
        return invalid('Synergy does not match cube pillar');
      }
      const nextName = CUBE_SYNERGY_BLUEPRINTS[targetSynergyId].name;
      return {
        valid: true,
        preview: `Imprint ${nextName}`,
      };
    }
    return {
      valid: true,
      preview: 'Convert to Plain High-Output (+25%)',
    };
  }

  return invalid('Incompatible tool');
}

// ==================== PURE CRAFTING MUTATORS ====================

export function applyAddSocketToWeapon(weapon: WeaponItem): WeaponItem {
  const cap = getWeaponMaxSlots(weapon);
  if (weapon.socketPunched || weapon.totalSlots >= cap) return weapon;
  return {
    ...weapon,
    totalSlots: weapon.totalSlots + 1,
    socketPunched: true,
  };
}

export function applyRemoveLockedSlotFromWeapon(
  weapon: WeaponItem,
  slotIndex: number
): WeaponItem {
  if (!weapon.lockedSlots[slotIndex]) return weapon;
  const nextLocked: Record<number, ModuleItem> = {};
  for (const [k, v] of Object.entries(weapon.lockedSlots)) {
    const idx = Number(k);
    if (idx !== slotIndex) {
      nextLocked[idx] = v;
    }
  }
  return {
    ...weapon,
    lockedSlots: nextLocked,
  };
}

/**
 * Rivet Reclaim (Forge Note): the module a Rivet-Breaker frees, returned to cargo intact
 * (same rarity, iLvl and affixes; the rivet tag is dropped from its label).
 */
export function reclaimRivetedModule(weapon: WeaponItem, slotIndex: number): ModuleItem | null {
  const mod = weapon.lockedSlots[slotIndex];
  if (!mod) return null;
  const stats = mod.bonusStats ?? [];
  const out: ModuleItem = { ...mod };
  delete out.affixLabel;
  const label = composeModuleAffixLabel(stats, mod.masterworkAffix);
  if (label) out.affixLabel = label;
  return out;
}

/**
 * Temper Flux on a module: +1 rarity keeping every existing affix (rescaled to the new rarity)
 * and rolling only the newly granted slots; at Sky Warden, +3 iLvl (+5 Bullion Grade) up to
 * the dynamic cap. Mythic-aspect modules are skipped.
 */
export function applyUpgradeOrbToModule(
  mod: ModuleItem,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT,
  rng: () => number = Math.random
): ModuleItem {
  if (isMythicModule(mod)) return mod;
  const nextRarity = getNextCraftRarity(mod.rarity);
  const targetRarity = nextRarity ?? mod.rarity;
  const targetLevel = getTemperResultLevel(mod.rarity, mod.itemLevel, ctx);
  if (!nextRarity && targetLevel <= mod.itemLevel) return mod;
  return reforgeModuleKeepingAffixes(mod, targetRarity, targetLevel, rng);
}

/** Legacy full reroll (fresh affix count and stats). Calibrator candidates build on this. */
export function applyRerollOrbToModule(mod: ModuleItem): ModuleItem {
  if (mod.rarity === 'standard') return mod;
  const buildCandidate = () =>
    mod.mythicAspectId
      ? createMythicModuleItem(mod.mythicAspectId, mod.itemLevel, true)
      : createModuleItem(mod.archetypeId, mod.rarity, true, mod.itemLevel);
  let candidate = buildCandidate();
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (candidate.affixLabel !== mod.affixLabel) break;
    candidate = buildCandidate();
  }
  return {
    ...candidate,
    id: mod.id,
    locked: mod.locked,
  };
}

/**
 * Rivet-Seal: permanently rivets a slotted module for +4 iLvl and +1 rarity. Forge v2 keeps its
 * affixes the same way Temper does (the old rebuild silently rerolled them).
 */
export function applyLockUpgradeToWeaponSlot(
  weapon: WeaponItem,
  slotIndex: number,
  mod: ModuleItem,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT,
  rng: () => number = Math.random
): { weapon: WeaponItem; rivetedModule: ModuleItem } {
  const nextRarity = getNextCraftRarity(mod.rarity) ?? mod.rarity;
  const nextLvl = getRivetSealResultLevel(mod.itemLevel, ctx);
  const reforged = reforgeModuleKeepingAffixes(mod, nextRarity, nextLvl, rng);
  const rivetedModule = rebuildModuleWithAffixes(
    reforged,
    reforged.rarity,
    reforged.itemLevel,
    reforged.bonusStats ?? [],
    { rivetSuffix: RIVET_SEALED_SUFFIX }
  );
  delete rivetedModule.locked;
  return {
    weapon: {
      ...weapon,
      lockedSlots: {
        ...weapon.lockedSlots,
        [slotIndex]: rivetedModule,
      },
    },
    rivetedModule,
  };
}

/**
 * Temper Flux on a Power Cube: +1 rarity keeping affixes (adds the new slots) or +iLvl at Sky
 * Warden. Preserves cubeType, synergy / Plain High-Output identity, id and Salvage Lock.
 */
export function applyUpgradeOrbToPowerCube(
  cube: PowerCubeItem,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT,
  rng: () => number = Math.random
): PowerCubeItem {
  if (isMythicCube(cube)) return cube;
  if (getCubeBonusAffixes(cube) === null) return cube;
  const nextRarity = getNextCraftRarity(cube.rarity);
  const targetRarity = nextRarity ?? cube.rarity;
  const targetLevel = getTemperResultLevel(cube.rarity, cube.itemLevel, ctx);
  if (!nextRarity && targetLevel <= cube.itemLevel) return cube;
  return reforgeCubeKeepingAffixes(cube, targetRarity, targetLevel, rng);
}

/** Legacy full cube reroll (kept for tooling); the Forge uses Calibrator candidates. */
export function applyRerollOrbToPowerCube(cube: PowerCubeItem): PowerCubeItem {
  if (cube.rarity === 'standard') return cube;
  const fixedSynergy = cube.synergy ? cube.synergy.id : null;
  let candidate = createPowerCubeItem(cube.cubeType, cube.rarity, {
    allowAffix: true,
    synergyId: fixedSynergy,
    itemLevel: cube.itemLevel,
  });
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (candidate.affixLabel !== cube.affixLabel) break;
    candidate = createPowerCubeItem(cube.cubeType, cube.rarity, {
      allowAffix: true,
      synergyId: fixedSynergy,
      itemLevel: cube.itemLevel,
    });
  }
  return {
    ...candidate,
    id: cube.id,
    locked: cube.locked,
  };
}

/**
 * Gyro-Aligner (Synergy Tuner) on a Defense Power Cube:
 * - Deterministically installs any pillar-valid CubeSynergyId, OR converts to Plain High-Output (null).
 * - Recalculates primary base stat cleanly while preserving all rolled secondary affixes and salvage lock.
 */
export function applySynergyTunerToPowerCube(
  cube: PowerCubeItem,
  targetSynergyId: CubeSynergyId | null
): PowerCubeItem {
  if (targetSynergyId !== null) {
    const validIds = SYNERGIES_BY_CUBE_TYPE[cube.cubeType];
    if (!validIds.includes(targetSynergyId)) return cube;
  }

  const nextPlain = targetSynergyId === null;
  const nextPrimary = computeCubePrimaryBaseValue(
    cube.cubeType,
    cube.rarity,
    cube.itemLevel,
    nextPlain
  );
  const delta = nextPrimary - cube.primaryValue;

  const nextSynergy: CubeSynergyTrait | undefined = targetSynergyId
    ? {
        id: CUBE_SYNERGY_BLUEPRINTS[targetSynergyId].id,
        name: CUBE_SYNERGY_BLUEPRINTS[targetSynergyId].name,
        shortHint: CUBE_SYNERGY_BLUEPRINTS[targetSynergyId].shortHint,
        conditionText: CUBE_SYNERGY_BLUEPRINTS[targetSynergyId].conditionText,
        bonusText: CUBE_SYNERGY_BLUEPRINTS[targetSynergyId].bonusText,
      }
    : undefined;

  return {
    ...cube,
    primaryValue: nextPrimary,
    summary: formatCubeSummary(cube.cubeType, nextPrimary),
    isPlainBoosted: nextPlain,
    synergy: nextSynergy,
    armorAdd: cube.cubeType === 'armor' ? Math.max(0, cube.armorAdd + delta) : cube.armorAdd,
    evasionAdd: cube.cubeType === 'evasion' ? Math.max(0, cube.evasionAdd + delta) : cube.evasionAdd,
    shieldAdd: cube.cubeType === 'shield' ? Math.max(0, cube.shieldAdd + delta) : cube.shieldAdd,
    hullAdd: cube.cubeType === 'hull' ? Math.max(0, cube.hullAdd + delta) : cube.hullAdd,
    locked: cube.locked,
  };
}

// ==================== CALIBRATOR (3 candidates + keep current, §6.1) ====================

export const CALIBRATOR_CANDIDATE_COUNT = 3;
export const CALIBRATOR_BASE_COST = 1;
/** Hold (lock one current affix into all three candidates) costs 2 Calibrators. */
export const CALIBRATOR_HOLD_COST = 2;

export function getCalibratorCost(holdUsed: boolean): number {
  return holdUsed ? CALIBRATOR_HOLD_COST : CALIBRATOR_BASE_COST;
}

function affixSignature(affixes: Array<{ stat: string; value: number }>): string {
  return affixes
    .map((a) => `${a.stat}:${a.value}`)
    .sort()
    .join('|');
}

/**
 * Validates a Calibrator Hold choice. `holdStat` must be a current affix; Masterwork is held for
 * free and can't be the paid Hold. Single-affix items can't Hold (every candidate would match).
 */
export function validateCalibratorHold(
  currentStats: string[],
  holdStat: string | null | undefined,
  masterworkStat?: string
): CraftValidation {
  if (!holdStat) return { valid: true, preview: 'No Hold' };
  if (!currentStats.includes(holdStat)) return invalid('Hold must be a current affix');
  if (holdStat === masterworkStat) return invalid('Masterwork is already held for free');
  const free = currentStats.filter((s) => s !== masterworkStat);
  if (free.length <= 1) return invalid('Nothing left to calibrate around a Hold');
  return { valid: true, preview: 'Hold' };
}

function rollDistinctCandidates<T extends { stat: string; value: number }>(
  current: T[],
  rollOne: () => T[]
): T[][] {
  const seen = new Set<string>([affixSignature(current)]);
  const out: T[][] = [];
  for (let i = 0; i < CALIBRATOR_CANDIDATE_COUNT; i += 1) {
    let candidate = rollOne();
    for (let attempt = 0; attempt < 16 && seen.has(affixSignature(candidate)); attempt += 1) {
      candidate = rollOne();
    }
    seen.add(affixSignature(candidate));
    out.push(candidate);
  }
  return out;
}

/** Stats every module candidate keeps: the paid Hold plus the free Masterwork hold. */
export function getCalibrationHeldStats(
  item: { masterworkAffix?: string },
  holdStat?: string | null
): string[] {
  const held: string[] = [];
  if (item.masterworkAffix) held.push(item.masterworkAffix);
  if (holdStat && !held.includes(holdStat)) held.push(holdStat);
  return held;
}

/**
 * Rolls three distinct candidate affix sets for a module. Each set rolls its count like a fresh
 * drop of the module's rarity; held stats keep their exact current values.
 */
export function rollModuleCalibrationCandidates(
  mod: ModuleItem,
  heldStats: string[],
  rng: () => number = Math.random
): ModuleBonusStat[][] {
  const current = mod.bonusStats ?? [];
  const held = current.filter((s) => heldStats.includes(s.stat));
  const rarity = mod.rarity;
  const rollCount = (): number => {
    if (rarity === 'brass') return 1;
    if (rarity === 'ace') return rng() < 0.62 ? 2 : 3;
    if (rarity === 'warden') return 3;
    return 4;
  };
  const rollOne = (): ModuleBonusStat[] => {
    const total = Math.max(held.length, rollCount());
    const taken = new Set(held.map((h) => h.stat));
    const pool = getModuleAffixPool(mod).filter((e) => !taken.has(e.stat));
    const fresh = pickWeightedDistinctStats(pool, total - held.length, rng).map((stat) => {
      const value = rollModuleAffixValue(mod.kind, stat, mod.itemLevel, rarity, rng);
      return { stat, value, label: formatModuleAffixLabel(stat, value) };
    });
    return [...held.map((h) => ({ ...h })), ...fresh];
  };
  return rollDistinctCandidates(current, rollOne);
}

/** Rolls three distinct candidate affix sets for a cube (held stats keep their values). */
export function rollCubeCalibrationCandidates(
  cube: PowerCubeItem,
  heldStats: string[],
  rng: () => number = Math.random
): CubeBonusAffix[][] {
  const current = getCubeBonusAffixes(cube) ?? [];
  const held = current.filter((a) => heldStats.includes(a.stat));
  const rollOne = (): CubeBonusAffix[] => {
    const total = Math.max(held.length, rollCubeBonusAffixCount(cube.rarity, rng));
    const taken = new Set(held.map((h) => h.stat));
    const pool = shuffled(
      ALL_CUBE_BONUS_STATS.filter((s) => !taken.has(s)),
      rng
    );
    const picked = pool.slice(0, total - held.length);
    const count = held.length + picked.length;
    const fresh = picked.map((stat) => {
      const probe = { ...cube, esRechargeRateMult: 0, esRechargeDelayDelta: 0, armorAdd: 0, evasionAdd: 0, shieldAdd: 0, hullAdd: 0 };
      return applyCubeBonusAffix(probe, stat, computeCubeAffixValue(stat, cube.itemLevel, count));
    });
    return [...held.map((h) => ({ ...h })), ...fresh];
  };
  return rollDistinctCandidates(current, rollOne);
}

/** Applies a chosen module candidate (rarity, iLvl, identity and Masterwork preserved). */
export function applyModuleCalibrationChoice(
  mod: ModuleItem,
  candidate: Array<Pick<ForgeAffixRecord, 'stat' | 'value'>>
): ModuleItem {
  return rebuildModuleWithAffixes(
    mod,
    mod.rarity,
    mod.itemLevel,
    candidate.map((c) => ({ stat: c.stat as ModuleBonusStatKey, value: c.value }))
  );
}

/** Applies a chosen cube candidate (rarity, iLvl, synergy, identity and Masterwork preserved). */
export function applyCubeCalibrationChoice(
  cube: PowerCubeItem,
  candidate: Array<Pick<ForgeAffixRecord, 'stat' | 'value'>>
): PowerCubeItem {
  return rebuildCubeWithAffixes(
    cube,
    cube.rarity,
    cube.itemLevel,
    candidate.map((c) => ({ stat: c.stat as CubeBonusStatKey, value: c.value }))
  );
}

// ==================== GRAFT TORCH (§6.1, needs *Graftwork*) ====================

/** Graft re-rolls the copied affix at this point of the target's range (75th percentile). */
export const GRAFT_RANGE_PERCENTILE = 0.75;

export function validateModuleGraft(
  target: ModuleItem,
  donor: ModuleItem | null | undefined,
  donorStat: ModuleBonusStatKey | null | undefined,
  replaceStat: ModuleBonusStatKey | null | undefined,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): CraftValidation {
  if (!hasForgeNote(ctx, 'graftwork')) return invalid(TECHNIQUE_UNKNOWN_LABEL);
  if (isMythicModule(target)) return invalid('Mythic gear is fixed');
  const targetStats = target.bonusStats ?? [];
  if (targetStats.length === 0) return invalid('Target needs a bonus affix to replace');
  if (!donor) return invalid('Pick a donor module');
  if (donor.id === target.id) return invalid('Pick a different donor');
  if (donor.locked) return invalid('Donor is Salvage Locked');
  if (isMythicModule(donor)) return invalid('Mythic gear cannot be melted down');
  if (donor.kind !== target.kind) return invalid(`Donor must be a ${target.kind} module`);
  if (!donorStat) return invalid("Pick the donor's affix to copy");
  if (!replaceStat) return invalid('Pick the affix to replace');
  if (!(donor.bonusStats ?? []).some((s) => s.stat === donorStat)) return invalid('Donor lacks that affix');
  if (donor.masterworkAffix === donorStat) return invalid('A Masterwork affix cannot be grafted');
  if (!targetStats.some((s) => s.stat === replaceStat)) return invalid('Target lacks that affix');
  if (target.masterworkAffix === replaceStat) return invalid('A Masterwork affix cannot be overwritten');
  if (donorStat !== replaceStat && targetStats.some((s) => s.stat === donorStat)) {
    return invalid('Target already has that affix');
  }
  if (!getModuleAffixPool(target).some((e) => e.stat === donorStat)) {
    return invalid(`${target.name} cannot carry that affix`);
  }
  const value = rollModuleAffixValue(
    target.kind,
    donorStat,
    target.itemLevel,
    target.rarity,
    undefined,
    GRAFT_RANGE_PERCENTILE
  );
  const replaced = targetStats.find((s) => s.stat === replaceStat)!;
  return {
    valid: true,
    preview: `${replaced.label} → ${formatModuleAffixLabel(donorStat, value)} · donor melted`,
  };
}

/** Graft Torch on a module: replaces one affix with the donor's stat at the target's 75th pct. */
export function applyGraftToModule(
  target: ModuleItem,
  donorStat: ModuleBonusStatKey,
  replaceStat: ModuleBonusStatKey
): ModuleItem {
  const value = rollModuleAffixValue(
    target.kind,
    donorStat,
    target.itemLevel,
    target.rarity,
    undefined,
    GRAFT_RANGE_PERCENTILE
  );
  const stats = (target.bonusStats ?? []).map((s) =>
    s.stat === replaceStat ? { stat: donorStat, value } : { stat: s.stat, value: s.value }
  );
  return rebuildModuleWithAffixes(target, target.rarity, target.itemLevel, stats);
}

export function validateCubeGraft(
  target: PowerCubeItem,
  donor: PowerCubeItem | null | undefined,
  donorStat: CubeBonusStatKey | null | undefined,
  replaceStat: CubeBonusStatKey | null | undefined,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): CraftValidation {
  if (!hasForgeNote(ctx, 'graftwork')) return invalid(TECHNIQUE_UNKNOWN_LABEL);
  if (isMythicCube(target)) return invalid('Mythic gear is fixed');
  const targetAffixes = getCubeBonusAffixes(target);
  if (!targetAffixes) return invalid('Unreadable affixes');
  if (targetAffixes.length === 0) return invalid('Target needs a bonus affix to replace');
  if (!donor) return invalid('Pick a donor cube');
  if (donor.id === target.id) return invalid('Pick a different donor');
  if (donor.locked) return invalid('Donor is Salvage Locked');
  if (isMythicCube(donor)) return invalid('Mythic gear cannot be melted down');
  if (donor.cubeType !== target.cubeType) return invalid('Donor must be the same pillar');
  if (!donorStat) return invalid("Pick the donor's affix to copy");
  if (!replaceStat) return invalid('Pick the affix to replace');
  const donorAffixes = getCubeBonusAffixes(donor) ?? [];
  if (!donorAffixes.some((a) => a.stat === donorStat)) return invalid('Donor lacks that affix');
  if (donor.masterworkAffix === donorStat) return invalid('A Masterwork affix cannot be grafted');
  if (!targetAffixes.some((a) => a.stat === replaceStat)) return invalid('Target lacks that affix');
  if (target.masterworkAffix === replaceStat) return invalid('A Masterwork affix cannot be overwritten');
  if (donorStat !== replaceStat && targetAffixes.some((a) => a.stat === donorStat)) {
    return invalid('Target already has that affix');
  }
  const replaced = targetAffixes.find((a) => a.stat === replaceStat)!;
  const value = computeCubeAffixValue(donorStat, target.itemLevel, targetAffixes.length);
  const probe = { ...target, armorAdd: 0, evasionAdd: 0, shieldAdd: 0, hullAdd: 0, esRechargeRateMult: 0, esRechargeDelayDelta: 0 };
  const label = applyCubeBonusAffix(probe, donorStat, value).label;
  return { valid: true, preview: `${replaced.label} → ${label} · donor melted` };
}

/**
 * Graft Torch on a cube. Cube affix values are deterministic for an iLvl, so the copied affix
 * lands at the target's nominal value (the cube equivalent of the 75th-percentile roll).
 */
export function applyGraftToCube(
  target: PowerCubeItem,
  donorStat: CubeBonusStatKey,
  replaceStat: CubeBonusStatKey
): PowerCubeItem {
  const current = getCubeBonusAffixes(target) ?? [];
  const value = computeCubeAffixValue(donorStat, target.itemLevel, current.length);
  const affixes = current.map((a) =>
    a.stat === replaceStat ? { stat: donorStat, value } : { stat: a.stat, value: a.value }
  );
  return rebuildCubeWithAffixes(target, target.rarity, target.itemLevel, affixes);
}

// ==================== INFUSION CORE (§6.1, needs *Infusion*) ====================

function validateInfusionCommon(
  target: { id: string; itemLevel: number },
  donor: { id: string; itemLevel: number; locked?: boolean } | null | undefined,
  ctx: ForgeCraftContext
): CraftValidation | null {
  if (!hasForgeNote(ctx, 'infusion')) return invalid(TECHNIQUE_UNKNOWN_LABEL);
  if (!donor) return invalid('Pick a higher-iLvl donor');
  if (donor.id === target.id) return invalid('Pick a different donor');
  if (donor.locked) return invalid('Donor is Salvage Locked');
  if (target.itemLevel >= ctx.itemLevelCap) return invalid(`At crafting cap (Lv ${ctx.itemLevelCap})`);
  if (donor.itemLevel <= target.itemLevel) return invalid('Donor must be a higher iLvl');
  return null;
}

/** Infusion result level: the donor's iLvl, capped by the dynamic crafting cap. */
export function getInfusionResultLevel(
  targetLevel: number,
  donorLevel: number,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): number {
  return Math.max(targetLevel, Math.min(ctx.itemLevelCap, donorLevel));
}

export function validateModuleInfusion(
  target: ModuleItem,
  donor: ModuleItem | null | undefined,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): CraftValidation {
  if (isMythicModule(target)) return invalid('Mythic gear is fixed');
  const common = validateInfusionCommon(target, donor, ctx);
  if (common) return common;
  if (isMythicModule(donor!)) return invalid('Mythic gear cannot be melted down');
  const next = getInfusionResultLevel(target.itemLevel, donor!.itemLevel, ctx);
  return { valid: true, preview: `Lv ${target.itemLevel} → Lv ${next} · affixes kept · donor melted` };
}

/** Infusion on a module: new iLvl, same rarity, affixes rescaled to the new iLvl. */
export function applyInfusionToModule(
  target: ModuleItem,
  donorLevel: number,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): ModuleItem {
  const next = getInfusionResultLevel(target.itemLevel, donorLevel, ctx);
  if (next <= target.itemLevel || isMythicModule(target)) return target;
  return rebuildModuleWithAffixes(target, target.rarity, next, rescaleModuleStats(target, target.rarity, next));
}

export function validateCubeInfusion(
  target: PowerCubeItem,
  donor: PowerCubeItem | null | undefined,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): CraftValidation {
  if (isMythicCube(target)) return invalid('Mythic gear is fixed');
  if (getCubeBonusAffixes(target) === null) return invalid('Unreadable affixes');
  const common = validateInfusionCommon(target, donor, ctx);
  if (common) return common;
  if (isMythicCube(donor!)) return invalid('Mythic gear cannot be melted down');
  const next = getInfusionResultLevel(target.itemLevel, donor!.itemLevel, ctx);
  return { valid: true, preview: `Lv ${target.itemLevel} → Lv ${next} · affixes kept · donor melted` };
}

export function applyInfusionToCube(
  target: PowerCubeItem,
  donorLevel: number,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): PowerCubeItem {
  const next = getInfusionResultLevel(target.itemLevel, donorLevel, ctx);
  const affixes = getCubeBonusAffixes(target);
  if (next <= target.itemLevel || isMythicCube(target) || !affixes) return target;
  return rebuildCubeWithAffixes(
    target,
    target.rarity,
    next,
    affixes.map((a) => ({ stat: a.stat, value: rescaleCubeAffixValue(a.stat, a.value, target.itemLevel, next) }))
  );
}

export function validateWeaponInfusion(
  target: WeaponItem,
  donor: WeaponItem | null | undefined,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT,
  equippedWeaponId?: string
): CraftValidation {
  if (target.mythicAspectId) return invalid('Mythic gear is fixed');
  const common = validateInfusionCommon(target, donor, ctx);
  if (common) return common;
  if (donor!.mythicAspectId) return invalid('Mythic gear cannot be melted down');
  if (equippedWeaponId && donor!.id === equippedWeaponId) return invalid('Unequip the donor first');
  const next = getInfusionResultLevel(target.itemLevel, donor!.itemLevel, ctx);
  return {
    valid: true,
    preview: `Lv ${target.itemLevel} → Lv ${next} · slots, rivets & punch kept · donor melted`,
  };
}

/**
 * Infusion on a weapon: base stats rebuilt at the new iLvl (same rarity); slots, Socket Punch,
 * chassis cap and Masterwork stay. Riveted modules ride along (+same iLvl delta, affixes kept).
 */
export function applyInfusionToWeapon(
  target: WeaponItem,
  donorLevel: number,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): WeaponItem {
  const next = getInfusionResultLevel(target.itemLevel, donorLevel, ctx);
  if (next <= target.itemLevel || target.mythicAspectId) return target;
  const delta = next - target.itemLevel;
  const lockedSlots: Record<number, ModuleItem> = {};
  for (const [k, mod] of Object.entries(target.lockedSlots)) {
    const lvl = mod.itemLevel + delta;
    lockedSlots[Number(k)] = isMythicModule(mod)
      ? mod
      : rebuildModuleWithAffixes(mod, mod.rarity, lvl, rescaleModuleStats(mod, mod.rarity, lvl));
  }
  const rebuilt = createWeaponItem(target.archetypeId, target.rarity, {
    forcedSlots: target.totalSlots,
    forcedLockedSlots: lockedSlots,
    itemLevel: next,
  });
  const out: WeaponItem = {
    ...target,
    itemLevel: next,
    baseStats: rebuilt.baseStats,
    lockedSlots,
  };
  return out.masterworkStat ? applyWeaponMasterworkStat(out, out.masterworkStat) : out;
}

// ==================== WEAPON MASTERWORK STAT (shared with masterwork.ts) ====================

/**
 * Weapon Masterwork values (§6.5), tuned by the balance gate (no S+ archetype above its current
 * ceiling by more than 6%; see docs/decisions/0007). Applied on top of the rebuilt base stats.
 */
export const WEAPON_MASTERWORK_VALUES = {
  damageMult: 1.05,
  cadenceMult: 1.05,
  overchargeAdd: 0.15,
} as const;

/** Bakes a weapon Masterwork stat into `baseStats` (cadence keeps `cooldownMult` in sync). */
export function applyWeaponMasterworkStat(
  weapon: WeaponItem,
  stat: 'damage' | 'cadence' | 'overcharge'
): WeaponItem {
  const b = weapon.baseStats;
  let baseStats = { ...b };
  if (stat === 'damage') {
    baseStats = { ...b, damageMult: Number((b.damageMult * WEAPON_MASTERWORK_VALUES.damageMult).toFixed(3)) };
  } else if (stat === 'cadence') {
    const cadenceMult = Number((b.cadenceMult * WEAPON_MASTERWORK_VALUES.cadenceMult).toFixed(3));
    baseStats = { ...b, cadenceMult, cooldownMult: Number((1 / cadenceMult).toFixed(3)) };
  } else {
    baseStats = { ...b, overchargeBonus: Number((b.overchargeBonus + WEAPON_MASTERWORK_VALUES.overchargeAdd).toFixed(2)) };
  }
  return { ...weapon, baseStats, masterwork: true, masterworkStat: stat };
}

// ==================== DETERMINISTIC BEFORE -> AFTER PREVIEWS ====================

export interface ModuleCraftProjection {
  nextRarity: Rarity;
  nextItemLevel: number;
  basePreview: ModuleItem;
  /** Existing affixes as they will read after the craft (rescaled values). */
  keptAffixes: ModuleBonusStat[];
  /** Number of fresh affixes the craft adds ("1" or "1–2"). */
  freshAffixNote: string | null;
  affixNote: string;
}

/**
 * Deterministic preview for Temper Flux or Rivet-Seal on a module: the base at the new
 * rarity/iLvl plus exactly which affixes persist (with rescaled values) and how many are added.
 */
export function projectModuleCraft(
  orbId: 'upgrade_mod' | 'lock_upgrade_mod',
  mod: ModuleItem,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): ModuleCraftProjection {
  const bump = getNextCraftRarity(mod.rarity);
  const nextRarity = bump ?? mod.rarity;
  const nextItemLevel =
    orbId === 'lock_upgrade_mod'
      ? getRivetSealResultLevel(mod.itemLevel, ctx)
      : getTemperResultLevel(mod.rarity, mod.itemLevel, ctx);
  const kept = rescaleModuleStats(mod, nextRarity, nextItemLevel);
  const basePreview = rebuildModuleWithAffixes(mod, nextRarity, nextItemLevel, kept, {
    rivetSuffix: orbId === 'lock_upgrade_mod' ? RIVET_SEALED_SUFFIX : undefined,
  });
  const keptAffixes = basePreview.bonusStats ?? [];
  let freshAffixNote: string | null = null;
  if (bump) {
    const n = keptAffixes.length;
    if (nextRarity === 'brass') freshAffixNote = n >= 1 ? null : '+1 fresh affix';
    else if (nextRarity === 'ace') {
      const lo = Math.max(0, 2 - n);
      const hi = Math.max(0, 3 - n);
      freshAffixNote = hi === 0 ? null : lo === hi ? `+${hi} fresh affix${hi > 1 ? 'es' : ''}` : `+${lo}–${hi} fresh affixes (${hi} at 38%)`;
    } else if (nextRarity === 'warden') {
      const add = Math.max(0, 3 - n);
      freshAffixNote = add > 0 ? `+${add} fresh affix${add > 1 ? 'es' : ''}` : null;
    }
  }
  const keptNote = keptAffixes.length > 0 ? `Keeps ${keptAffixes.length} affix${keptAffixes.length > 1 ? 'es' : ''}` : 'No affixes yet';
  const parts = [keptNote, freshAffixNote].filter(Boolean) as string[];
  if (orbId === 'lock_upgrade_mod') parts.push('Permanently Rivet-Sealed');
  return {
    nextRarity,
    nextItemLevel,
    basePreview,
    keptAffixes,
    freshAffixNote,
    affixNote: parts.join(' · '),
  };
}

export interface CubeCraftProjection {
  nextRarity: Rarity;
  nextItemLevel: number;
  nextPrimaryValue: number;
  nextIsPlainBoosted: boolean;
  nextSynergy?: CubeSynergyTrait;
  affixNote: string;
  projectedCube: PowerCubeItem;
  projectedGridProfile?: CompiledDefenseProfile;
  projectedSynergyActive?: boolean;
}

/**
 * Deterministic preview for Temper Flux, Calibrator, or Gyro-Aligner on a PowerCubeItem.
 * When `gridContext` is supplied (for an equipped Grid Cube), also compiles the hypothetical
 * Defense Grid so the Workbench can show live stat deltas and whether a synergy lights up.
 */
export function projectCubeCraft(
  orbId: 'upgrade_mod' | 'reroll_mod' | 'tune_cube_synergy',
  cube: PowerCubeItem,
  options?: {
    targetSynergyId?: CubeSynergyId | null;
    gridContext?: {
      grid: DefenseGridState;
      cellIndex: number;
      equippedRelics: Array<DefensiveRelicItem | null>;
    };
    ctx?: ForgeCraftContext;
  }
): CubeCraftProjection {
  const ctx = options?.ctx ?? DEFAULT_FORGE_CONTEXT;
  let projectedCube: PowerCubeItem;
  let affixNote: string;

  if (orbId === 'tune_cube_synergy') {
    const choice = options?.targetSynergyId ?? null;
    projectedCube = applySynergyTunerToPowerCube(cube, choice);
    affixNote = cube.affixLabel
      ? `Preserves affixes: ${cube.affixLabel}`
      : 'No bonus affixes (preserved)';
  } else if (orbId === 'reroll_mod') {
    projectedCube = { ...cube };
    affixNote = 'Three candidate sets to choose from · Preserves Rarity, iLvl & Trait';
  } else {
    const bump = getNextCraftRarity(cube.rarity);
    const nextRarity = bump ?? cube.rarity;
    const nextLevel = getTemperResultLevel(cube.rarity, cube.itemLevel, ctx);
    const existing = getCubeBonusAffixes(cube) ?? [];
    projectedCube = rebuildCubeWithAffixes(
      cube,
      nextRarity,
      nextLevel,
      existing.map((a) => ({ stat: a.stat, value: rescaleCubeAffixValue(a.stat, a.value, cube.itemLevel, nextLevel) }))
    );
    const n = existing.length;
    let fresh = '';
    if (bump === 'brass') fresh = n >= 1 ? '' : '+1 fresh affix';
    else if (bump === 'ace') fresh = n >= 3 ? '' : `+${Math.max(0, 2 - n)}–${3 - n} fresh affixes`;
    else if (bump === 'warden') fresh = n >= 4 ? '' : `+${Math.max(0, 3 - n)}–${4 - n} fresh affixes`;
    affixNote = [
      n > 0 ? `Keeps ${n} affix${n > 1 ? 'es' : ''}` : 'No affixes yet',
      fresh,
      `Preserves ${cube.synergy ? cube.synergy.name : 'Plain +25%'}`,
    ]
      .filter(Boolean)
      .join(' · ');
  }

  let projectedGridProfile: CompiledDefenseProfile | undefined;
  let projectedSynergyActive: boolean | undefined;

  if (options?.gridContext) {
    const { grid, cellIndex, equippedRelics } = options.gridContext;
    const nextCells = grid.cells.slice();
    nextCells[cellIndex] = projectedCube;
    projectedGridProfile = compileDefenseProfile(
      { ...grid, cells: nextCells },
      equippedRelics
    );
    projectedSynergyActive = projectedGridProfile.cellSynergies[cellIndex]?.active ?? false;
  }

  return {
    nextRarity: projectedCube.rarity,
    nextItemLevel: projectedCube.itemLevel,
    nextPrimaryValue: projectedCube.primaryValue,
    nextIsPlainBoosted: projectedCube.isPlainBoosted,
    nextSynergy: projectedCube.synergy,
    affixNote,
    projectedCube,
    projectedGridProfile,
    projectedSynergyActive,
  };
}
