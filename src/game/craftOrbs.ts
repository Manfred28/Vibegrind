import { createModuleItem, createMythicModuleItem, getWeaponMaxSlots } from './catalog';
export { getWeaponMaxSlots as getWeaponMaxSlotCap } from './catalog';
import {
  computeCubePrimaryBaseValue,
  createPowerCubeItem,
  CUBE_SYNERGY_BLUEPRINTS,
  formatCubeSummary,
  SYNERGIES_BY_CUBE_TYPE,
} from './defenseCatalog';
import { compileDefenseProfile } from './defenseCompiler';
import {
  CompiledDefenseProfile,
  CraftOrbId,
  CraftOrbInventory,
  CubeSynergyId,
  CubeSynergyTrait,
  DefenseGridState,
  DefensiveRelicItem,
  ModuleItem,
  PowerCubeItem,
  RARITY_META,
  Rarity,
  WeaponItem,
} from './types';
import type { ForgeNoteId } from './types';

export const MAX_CRAFTED_ITEM_LEVEL = 96;

export type CraftOrbTargetKind =
  | 'weapon'
  | 'locked_slot'
  | 'module_or_cube'
  | 'open_slot'
  | 'cube'
  /** Forge v2 tools whose technique comes from Buster's Forge Notes (Phase 3). Not usable yet. */
  | 'technique_locked';

export interface CraftOrbMeta {
  id: CraftOrbId;
  name: string;
  shortName: string;
  rarityTier: 'Epic' | 'Rare';
  rarity: Rarity;
  dropWeight: number;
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

/** Ordered by rarity / craft category for the Forge Satchel. */
export const CRAFT_ORB_ORDER: CraftOrbId[] = [
  'add_socket',
  'upgrade_mod',
  'reroll_mod',
  'tune_cube_synergy',
  'remove_locked_mod',
  'lock_upgrade_mod',
];

/**
 * Forge v2 tools (§6.1) that can already drop and be advertised but whose technique is
 * still locked behind Buster's Forge Notes. The Satchel lists them as
 * "Technique unknown: recover Buster's notes" (D6.2). Phase 3 implements their effects.
 */
export const LOCKED_TECHNIQUE_TOOL_IDS: CraftOrbId[] = ['graft', 'infusion_core'];

/** Every inventory key, workbench tools first (sanitizers and totals iterate this). */
export const ALL_CRAFT_ORB_IDS: CraftOrbId[] = [...CRAFT_ORB_ORDER, ...LOCKED_TECHNIQUE_TOOL_IDS];

/** Copy shown on tools whose Forge Note is still missing (§6.2, D6.2). */
export const TECHNIQUE_UNKNOWN_LABEL = "Technique unknown: recover Buster's notes";

/**
 * §6.2 base weights for faction pools and the Baron's "any" wildcard. Faction pools
 * multiply that faction's specialties by ×3 (`getFactionToolPool`). The legacy global pool
 * (`rollRandomCraftOrb`, `dropWeight`) is untouched until Forge v2 (Phase 3).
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

/**
 * Rebalanced Session 10 drop weights (Sum = 100):
 * - Socket Punch (8): pinnacle chase orb
 * - Rivet-Breaker Torch (22) & Rivet-Seal Forge (22): 1:1 unlock/lock parity
 * - Temper Forge (15): rarer high-excitement rarity/iLvl spike (dual-use Module & Cube)
 * - Flux Caliper (18): steady affix tuning (dual-use Module & Cube)
 * - Gyro-Aligner (15): deterministic Defense Cube synergy solver
 */
export const CRAFT_ORB_META: Record<CraftOrbId, CraftOrbMeta> = {
  add_socket: {
    id: 'add_socket',
    name: 'Socket Punch',
    shortName: '+1 Slot',
    rarityTier: 'Epic',
    rarity: 'warden',
    dropWeight: 8,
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
  upgrade_mod: {
    id: 'upgrade_mod',
    name: 'Temper Forge',
    shortName: 'Temper',
    rarityTier: 'Rare',
    rarity: 'ace',
    dropWeight: 15,
    accentHex: '#38BDF8',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400/70',
    bgClass: 'bg-sky-950/40',
    targetKind: 'module_or_cube',
    scopeLabel: 'Module / Cube',
    shortRule: '+1 Rarity (up to Sky Warden) or +3 iLvl at Sky Warden',
    targetingHint: 'Select any Ordnance Module or Defense Power Cube to temper its rarity or iLvl.',
  },
  reroll_mod: {
    id: 'reroll_mod',
    name: 'Flux Caliper',
    shortName: 'Reroll',
    rarityTier: 'Rare',
    rarity: 'ace',
    dropWeight: 18,
    accentHex: '#F59E0B',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-400/70',
    bgClass: 'bg-amber-950/40',
    targetKind: 'module_or_cube',
    scopeLabel: 'Module / Cube',
    shortRule: 'Reroll all bonus affixes on a Brass+ Module or Power Cube',
    targetingHint: 'Select any Brass-Forged, Ace-Grade, or Sky Warden Module or Cube to reroll bonus affixes.',
  },
  tune_cube_synergy: {
    id: 'tune_cube_synergy',
    name: 'Gyro-Aligner',
    shortName: 'Synergy',
    rarityTier: 'Rare',
    rarity: 'ace',
    dropWeight: 15,
    accentHex: '#2DD4BF',
    textClass: 'text-teal-300',
    borderClass: 'border-teal-400/70',
    bgClass: 'bg-teal-950/40',
    targetKind: 'cube',
    scopeLabel: 'Power Cube',
    shortRule: 'Choose any pillar Synergy Trait or Plain +25% output on a Power Cube',
    targetingHint: 'Select any Defense Power Cube on your Grid or in Cargo to imprint its spatial synergy.',
  },
  remove_locked_mod: {
    id: 'remove_locked_mod',
    name: 'Rivet-Breaker Torch',
    shortName: 'Unrivet',
    rarityTier: 'Rare',
    rarity: 'ace',
    dropWeight: 22,
    accentHex: '#FB923C',
    textClass: 'text-orange-300',
    borderClass: 'border-orange-400/75',
    bgClass: 'bg-orange-950/40',
    targetKind: 'locked_slot',
    scopeLabel: 'Riveted Slot',
    isDestructive: true,
    shortRule: 'Permanently strip 1 riveted slot into an empty open slot',
    targetingHint: 'Select a riveted (locked) slot on your equipped weapon to torch it open.',
  },
  lock_upgrade_mod: {
    id: 'lock_upgrade_mod',
    name: 'Rivet-Seal Forge',
    shortName: 'Seal +4',
    rarityTier: 'Rare',
    rarity: 'ace',
    dropWeight: 22,
    accentHex: '#F43F5E',
    textClass: 'text-rose-300',
    borderClass: 'border-rose-400/70',
    bgClass: 'bg-rose-950/40',
    targetKind: 'open_slot',
    scopeLabel: 'Open Slot',
    isDestructive: true,
    shortRule: 'Permanently rivet a slotted module for +4 iLvl & +1 Rarity',
    targetingHint: 'Select a filled open slot on your equipped weapon to permanently rivet and supercharge it.',
  },
  graft: {
    id: 'graft',
    name: 'Graft Torch',
    shortName: 'Graft',
    rarityTier: 'Rare',
    rarity: 'ace',
    dropWeight: 0,
    accentHex: '#5EEAD4',
    textClass: 'text-teal-200',
    borderClass: 'border-teal-300/70',
    bgClass: 'bg-teal-950/40',
    targetKind: 'technique_locked',
    scopeLabel: 'Module / Cube',
    isDestructive: true,
    shortRule: 'Copy one chosen bonus affix from a sacrificed donor of the same kind',
    targetingHint: TECHNIQUE_UNKNOWN_LABEL,
    requiresNote: 'graftwork',
  },
  infusion_core: {
    id: 'infusion_core',
    name: 'Infusion Core',
    shortName: 'Infuse',
    rarityTier: 'Epic',
    rarity: 'warden',
    dropWeight: 0,
    accentHex: '#F0ABFC',
    textClass: 'text-fuchsia-200',
    borderClass: 'border-fuchsia-300/70',
    bgClass: 'bg-fuchsia-950/40',
    targetKind: 'technique_locked',
    scopeLabel: 'Any gear',
    isDestructive: true,
    shortRule: "Raise an item's iLvl to a sacrificed higher-iLvl donor's, keeping everything else",
    targetingHint: TECHNIQUE_UNKNOWN_LABEL,
    requiresNote: 'infusion',
  },
};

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

export function rollRandomCraftOrb(): CraftOrbId {
  let total = 0;
  for (const id of CRAFT_ORB_ORDER) total += CRAFT_ORB_META[id].dropWeight;
  let r = Math.random() * total;
  for (const id of CRAFT_ORB_ORDER) {
    r -= CRAFT_ORB_META[id].dropWeight;
    if (r <= 0) return id;
  }
  return 'lock_upgrade_mod';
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

// ==================== VALIDATION & PREVIEW HELPERS ====================

export interface CraftValidation {
  valid: boolean;
  preview: string;
  reason?: string;
}

export function validateOrbOnWeapon(
  orbId: CraftOrbId,
  weapon: WeaponItem
): CraftValidation {
  if (orbId !== 'add_socket') {
    return { valid: false, preview: '', reason: 'Requires Socket Punch' };
  }
  if (weapon.socketPunched) {
    return {
      valid: false,
      preview: '',
      reason: 'Already Punched (1/1)',
    };
  }
  const cap = getWeaponMaxSlots(weapon);
  if (weapon.totalSlots >= cap) {
    return {
      valid: false,
      preview: '',
      reason: `At Chassis Cap (${cap}/${cap})`,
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
  slotIndex: number
): CraftValidation {
  if (orbId !== 'remove_locked_mod') {
    return { valid: false, preview: '', reason: 'Requires Rivet-Breaker Torch' };
  }
  const locked = weapon.lockedSlots[slotIndex];
  if (!locked) {
    return { valid: false, preview: '', reason: 'Slot is not riveted' };
  }
  return {
    valid: true,
    preview: `Unrivet ${locked.name} → Open Slot #${slotIndex + 1}`,
  };
}

export function validateOrbOnModule(
  orbId: CraftOrbId,
  mod: ModuleItem
): CraftValidation {
  if (orbId === 'upgrade_mod') {
    if (mod.rarity === 'mythic' || mod.mythicAspectId) {
      return {
        valid: false,
        preview: '',
        reason: 'Mythic (Drop-Only Cap)',
      };
    }
    const nextRarity = getNextCraftRarity(mod.rarity);
    if (nextRarity) {
      return {
        valid: true,
        preview: `${RARITY_META[mod.rarity].label} → ${RARITY_META[nextRarity].label}`,
      };
    }
    if (mod.itemLevel >= MAX_CRAFTED_ITEM_LEVEL) {
      return {
        valid: false,
        preview: '',
        reason: `Max Lv ${MAX_CRAFTED_ITEM_LEVEL}`,
      };
    }
    const nextLvl = Math.min(MAX_CRAFTED_ITEM_LEVEL, mod.itemLevel + 3);
    return {
      valid: true,
      preview: `Sky Warden Lv ${mod.itemLevel} → Lv ${nextLvl}`,
    };
  }

  if (orbId === 'reroll_mod') {
    if (mod.rarity === 'standard') {
      return {
        valid: false,
        preview: '',
        reason: 'Needs Brass+',
      };
    }
    return {
      valid: true,
      preview: mod.mythicAspectId
        ? `Reroll Mythic affixes (keeps ${mod.mythicAspectName ?? mod.name})`
        : `Reroll ${RARITY_META[mod.rarity].label} bonus affixes`,
    };
  }

  return { valid: false, preview: '', reason: 'Incompatible orb' };
}

export function validateOrbOnOpenSlot(
  orbId: CraftOrbId,
  weapon: WeaponItem,
  slotIndex: number,
  mod: ModuleItem | null | undefined
): CraftValidation {
  if (orbId === 'upgrade_mod' || orbId === 'reroll_mod') {
    if (!mod) return { valid: false, preview: '', reason: 'Slot is empty' };
    return validateOrbOnModule(orbId, mod);
  }
  if (orbId !== 'lock_upgrade_mod') {
    return { valid: false, preview: '', reason: 'Incompatible orb' };
  }
  if (weapon.lockedSlots[slotIndex]) {
    return { valid: false, preview: '', reason: 'Already riveted' };
  }
  if (!mod) {
    return { valid: false, preview: '', reason: 'Empty slot' };
  }
  if (mod.rarity === 'mythic' || mod.mythicAspectId) {
    return { valid: false, preview: '', reason: 'Mythics cannot be riveted' };
  }
  if (countUnlockedSlots(weapon) <= 1) {
    return {
      valid: false,
      preview: '',
      reason: 'Keep 1 Open Slot',
    };
  }
  const nextRarity = getNextCraftRarity(mod.rarity) ?? mod.rarity;
  const nextLvl = Math.min(MAX_CRAFTED_ITEM_LEVEL, mod.itemLevel + 4);
  const rarityPart =
    nextRarity !== mod.rarity
      ? `${RARITY_META[mod.rarity].label} → ${RARITY_META[nextRarity].label}`
      : RARITY_META[mod.rarity].label;
  return {
    valid: true,
    preview: `${rarityPart} · Lv ${mod.itemLevel} → ${nextLvl} · Riveted`,
  };
}

export function validateOrbOnPowerCube(
  orbId: CraftOrbId,
  cube: PowerCubeItem,
  targetSynergyId?: CubeSynergyId | null
): CraftValidation {
  if (cube.mythicAspectId === 'prism_conduit') {
    return {
      valid: false,
      preview: '',
      reason: 'Mythic Conduit (Fixed)',
    };
  }
  if (orbId === 'upgrade_mod') {
    if (cube.rarity === 'mythic') {
      return {
        valid: false,
        preview: '',
        reason: 'Mythic (Drop-Only Cap)',
      };
    }
    const nextRarity = getNextCraftRarity(cube.rarity);
    if (nextRarity) {
      return {
        valid: true,
        preview: `${RARITY_META[cube.rarity].label} → ${RARITY_META[nextRarity].label}`,
      };
    }
    if (cube.itemLevel >= MAX_CRAFTED_ITEM_LEVEL) {
      return {
        valid: false,
        preview: '',
        reason: `Max Lv ${MAX_CRAFTED_ITEM_LEVEL}`,
      };
    }
    const nextLvl = Math.min(MAX_CRAFTED_ITEM_LEVEL, cube.itemLevel + 3);
    return {
      valid: true,
      preview: `Sky Warden Lv ${cube.itemLevel} → Lv ${nextLvl}`,
    };
  }

  if (orbId === 'reroll_mod') {
    if (cube.rarity === 'standard') {
      return {
        valid: false,
        preview: '',
        reason: 'Needs Brass+',
      };
    }
    return {
      valid: true,
      preview: `Reroll ${RARITY_META[cube.rarity].label} bonus affixes`,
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
      return {
        valid: false,
        preview: '',
        reason: 'Already has this trait',
      };
    }
    if (targetSynergyId !== null) {
      const validIds = SYNERGIES_BY_CUBE_TYPE[cube.cubeType];
      if (!validIds.includes(targetSynergyId)) {
        return {
          valid: false,
          preview: '',
          reason: 'Synergy does not match cube pillar',
        };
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

  return { valid: false, preview: '', reason: 'Incompatible orb' };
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

export function applyUpgradeOrbToModule(mod: ModuleItem): ModuleItem {
  if (mod.rarity === 'mythic' || mod.mythicAspectId) return mod;
  const nextRarity = getNextCraftRarity(mod.rarity);
  const targetRarity = nextRarity ?? mod.rarity;
  const targetLevel = nextRarity
    ? mod.itemLevel
    : Math.min(MAX_CRAFTED_ITEM_LEVEL, mod.itemLevel + 3);
  const rebuilt = createModuleItem(mod.archetypeId, targetRarity, true, targetLevel);
  return {
    ...rebuilt,
    id: mod.id,
    locked: mod.locked,
  };
}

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

export function applyLockUpgradeToWeaponSlot(
  weapon: WeaponItem,
  slotIndex: number,
  mod: ModuleItem
): { weapon: WeaponItem; rivetedModule: ModuleItem } {
  const nextRarity = getNextCraftRarity(mod.rarity) ?? mod.rarity;
  const nextLvl = Math.min(MAX_CRAFTED_ITEM_LEVEL, mod.itemLevel + 4);
  const rebuilt = createModuleItem(mod.archetypeId, nextRarity, true, nextLvl);
  const rivetedModule: ModuleItem = {
    ...rebuilt,
    id: mod.id,
    affixLabel: rebuilt.affixLabel
      ? `${rebuilt.affixLabel} · Rivet-Sealed`
      : 'Rivet-Sealed (+4 iLvl)',
  };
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
 * Temper Forge on a Defense Power Cube:
 * - Upgrades rarity (+1 tier up to Sky Warden) or bumps +3 iLvl at Sky Warden (cap 96).
 * - Strictly preserves cubeType, synergy / Plain High-Output identity, id, and salvage lock.
 */
export function applyUpgradeOrbToPowerCube(cube: PowerCubeItem): PowerCubeItem {
  const nextRarity = getNextCraftRarity(cube.rarity);
  const targetRarity = nextRarity ?? cube.rarity;
  const targetLevel = nextRarity
    ? cube.itemLevel
    : Math.min(MAX_CRAFTED_ITEM_LEVEL, cube.itemLevel + 3);
  const rebuilt = createPowerCubeItem(cube.cubeType, targetRarity, {
    allowAffix: true,
    synergyId: cube.synergy ? cube.synergy.id : null,
    itemLevel: targetLevel,
  });
  return {
    ...rebuilt,
    id: cube.id,
    locked: cube.locked,
  };
}

/**
 * Flux Caliper on a Defense Power Cube:
 * - Rerolls all bonus affixes on Brass+ cubes (attempting a distinct affix label).
 * - Strictly preserves cubeType, rarity, itemLevel, synergy / Plain High-Output, id, and salvage lock.
 */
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

// ==================== DETERMINISTIC BEFORE -> AFTER PREVIEWS ====================

export interface ModuleCraftProjection {
  nextRarity: Rarity;
  nextItemLevel: number;
  basePreview: ModuleItem;
  affixNote: string;
}

/**
 * Deterministic preview for Temper Forge or Rivet-Seal Forge on a ModuleItem
 * (without randomizing bonus affixes on render).
 */
export function projectModuleCraft(
  orbId: 'upgrade_mod' | 'lock_upgrade_mod',
  mod: ModuleItem
): ModuleCraftProjection {
  const nextRarity = getNextCraftRarity(mod.rarity) ?? mod.rarity;
  const nextItemLevel =
    orbId === 'lock_upgrade_mod'
      ? Math.min(MAX_CRAFTED_ITEM_LEVEL, mod.itemLevel + 4)
      : getNextCraftRarity(mod.rarity)
        ? mod.itemLevel
        : Math.min(MAX_CRAFTED_ITEM_LEVEL, mod.itemLevel + 3);
  const basePreview = createModuleItem(
    mod.archetypeId,
    nextRarity,
    false,
    nextItemLevel
  );
  const affixRange =
    nextRarity === 'standard'
      ? 'No bonus affixes'
      : nextRarity === 'brass'
        ? '1 fresh Brass bonus affix'
        : nextRarity === 'ace'
          ? '1–2 fresh Ace bonus affixes'
          : '2–3 fresh Sky Warden affixes';
  return {
    nextRarity,
    nextItemLevel,
    basePreview,
    affixNote:
      orbId === 'lock_upgrade_mod'
        ? `${affixRange} · Permanently Rivet-Sealed`
        : affixRange,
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
 * Deterministic preview for Temper Forge, Flux Caliper, or Gyro-Aligner on a PowerCubeItem.
 * When `gridContext` is supplied (for an equipped Grid Cube), also compiles the hypothetical
 * Defense Grid so the Workbench can show live stat deltas and whether a synergy lights up!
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
  }
): CubeCraftProjection {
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
    const affixRange =
      cube.rarity === 'brass'
        ? '1 fresh Brass bonus affix'
        : cube.rarity === 'ace'
          ? '2–3 fresh Ace bonus affixes'
          : '3–4 fresh Sky Warden affixes';
    affixNote = `Rerolls ${affixRange} · Preserves Rarity, iLvl & Trait`;
  } else {
    const nextRarity = getNextCraftRarity(cube.rarity) ?? cube.rarity;
    const nextLevel = getNextCraftRarity(cube.rarity)
      ? cube.itemLevel
      : Math.min(MAX_CRAFTED_ITEM_LEVEL, cube.itemLevel + 3);
    const nextPrimary = computeCubePrimaryBaseValue(
      cube.cubeType,
      nextRarity,
      nextLevel,
      cube.isPlainBoosted
    );
    const delta = nextPrimary - cube.primaryValue;
    projectedCube = {
      ...cube,
      rarity: nextRarity,
      itemLevel: nextLevel,
      primaryValue: nextPrimary,
      summary: formatCubeSummary(cube.cubeType, nextPrimary),
      armorAdd: cube.cubeType === 'armor' ? Math.max(0, cube.armorAdd + delta) : cube.armorAdd,
      evasionAdd:
        cube.cubeType === 'evasion' ? Math.max(0, cube.evasionAdd + delta) : cube.evasionAdd,
      shieldAdd: cube.cubeType === 'shield' ? Math.max(0, cube.shieldAdd + delta) : cube.shieldAdd,
      hullAdd: cube.cubeType === 'hull' ? Math.max(0, cube.hullAdd + delta) : cube.hullAdd,
    };
    const affixRange =
      nextRarity === 'brass'
        ? '1 fresh Brass bonus affix'
        : nextRarity === 'ace'
          ? '2–3 fresh Ace bonus affixes'
          : '3–4 fresh Sky Warden affixes';
    affixNote = `${affixRange} · Preserves ${
      cube.synergy ? cube.synergy.name : 'Plain +25%'
    }`;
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
