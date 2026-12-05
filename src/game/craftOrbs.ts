import { createModuleItem, MAX_WEAPON_SLOTS } from './catalog';
import {
  CraftOrbId,
  CraftOrbInventory,
  ModuleItem,
  RARITY_META,
  Rarity,
  WeaponItem,
} from './types';

export const MAX_CRAFTED_ITEM_LEVEL = 96;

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
  targetKind: 'weapon' | 'locked_slot' | 'module' | 'open_slot';
  shortRule: string;
  targetingHint: string;
}

/** Ordered strictly by descending rarity (rarest first). */
export const CRAFT_ORB_ORDER: CraftOrbId[] = [
  'add_socket',
  'remove_locked_mod',
  'upgrade_mod',
  'reroll_mod',
  'lock_upgrade_mod',
];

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
    shortRule: 'Add +1 open slot to a weapon chassis (max 10)',
    targetingHint: 'Click any weapon chassis under 10 slots to punch +1 open slot.',
  },
  remove_locked_mod: {
    id: 'remove_locked_mod',
    name: 'Rivet-Breaker Torch',
    shortName: 'Unrivet',
    rarityTier: 'Epic',
    rarity: 'warden',
    dropWeight: 14,
    accentHex: '#FB923C',
    textClass: 'text-orange-300',
    borderClass: 'border-orange-400/75',
    bgClass: 'bg-orange-950/40',
    targetKind: 'locked_slot',
    shortRule: 'Strip 1 riveted locked slot into an open slot',
    targetingHint: 'Click a riveted (locked) slot on your equipped weapon to clear it.',
  },
  upgrade_mod: {
    id: 'upgrade_mod',
    name: 'Temper Forge',
    shortName: 'Temper',
    rarityTier: 'Rare',
    rarity: 'ace',
    dropWeight: 24,
    accentHex: '#38BDF8',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400/70',
    bgClass: 'bg-sky-950/40',
    targetKind: 'module',
    shortRule: '+1 Rarity (up to Sky Warden) or +3 iLvl if already Sky Warden',
    targetingHint: 'Click any Open-Slot or Cargo module to temper its rarity or iLvl.',
  },
  reroll_mod: {
    id: 'reroll_mod',
    name: 'Flux Caliper',
    shortName: 'Reroll',
    rarityTier: 'Rare',
    rarity: 'ace',
    dropWeight: 26,
    accentHex: '#F59E0B',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-400/70',
    bgClass: 'bg-amber-950/40',
    targetKind: 'module',
    shortRule: 'Reroll all bonus affixes on a Brass+ module',
    targetingHint: 'Click any Brass-Forged, Ace-Grade, or Sky Warden module to reroll its affixes.',
  },
  lock_upgrade_mod: {
    id: 'lock_upgrade_mod',
    name: 'Rivet-Seal Forge',
    shortName: 'Seal +4',
    rarityTier: 'Rare',
    rarity: 'ace',
    dropWeight: 28,
    accentHex: '#F43F5E',
    textClass: 'text-rose-300',
    borderClass: 'border-rose-400/70',
    bgClass: 'bg-rose-950/40',
    targetKind: 'open_slot',
    shortRule: 'Rivet a slotted module onto weapon for +4 iLvl & +1 Rarity',
    targetingHint: 'Click a filled open slot on your equipped weapon to permanently rivet & supercharge it.',
  },
};

export function createEmptyCraftOrbInventory(): CraftOrbInventory {
  return {
    add_socket: 0,
    remove_locked_mod: 0,
    upgrade_mod: 0,
    reroll_mod: 0,
    lock_upgrade_mod: 0,
  };
}

export function sanitizeCraftOrbInventory(
  raw?: Partial<Record<string, unknown>> | null
): CraftOrbInventory {
  const clean = createEmptyCraftOrbInventory();
  if (!raw || typeof raw !== 'object') return clean;
  for (const id of CRAFT_ORB_ORDER) {
    const val = raw[id];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      clean[id] = Math.min(999, Math.floor(val));
    }
  }
  return clean;
}

export function getTotalCraftOrbCount(inv: CraftOrbInventory): number {
  let total = 0;
  for (const id of CRAFT_ORB_ORDER) {
    total += inv[id] ?? 0;
  }
  return total;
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
    return { valid: false, preview: '', reason: 'Target is not a weapon chassis.' };
  }
  if (weapon.totalSlots >= MAX_WEAPON_SLOTS) {
    return {
      valid: false,
      preview: '',
      reason: `Already at max ${MAX_WEAPON_SLOTS} slots`,
    };
  }
  return {
    valid: true,
    preview: `${weapon.totalSlots} Slots → ${weapon.totalSlots + 1} Slots`,
  };
}

export function validateOrbOnLockedSlot(
  orbId: CraftOrbId,
  weapon: WeaponItem,
  slotIndex: number
): CraftValidation {
  if (orbId !== 'remove_locked_mod') {
    return { valid: false, preview: '', reason: 'Requires Rivet-Breaker Torch.' };
  }
  const locked = weapon.lockedSlots[slotIndex];
  if (!locked) {
    return { valid: false, preview: '', reason: 'Slot is not riveted.' };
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
        reason: `Max Sky Warden iLvl ${MAX_CRAFTED_ITEM_LEVEL}`,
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
        reason: 'Standard modules have no bonus affixes',
      };
    }
    return {
      valid: true,
      preview: `Reroll ${RARITY_META[mod.rarity].label} bonus affixes`,
    };
  }

  return { valid: false, preview: '', reason: 'Incompatible orb for module.' };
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
    return { valid: false, preview: '', reason: 'Incompatible orb.' };
  }
  if (weapon.lockedSlots[slotIndex]) {
    return { valid: false, preview: '', reason: 'Slot is already riveted' };
  }
  if (!mod) {
    return { valid: false, preview: '', reason: 'Slot a module here first' };
  }
  if (countUnlockedSlots(weapon) <= 1) {
    return {
      valid: false,
      preview: '',
      reason: 'Weapon must keep at least 1 open slot',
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

// ==================== PURE CRAFTING MUTATORS ====================

export function applyAddSocketToWeapon(weapon: WeaponItem): WeaponItem {
  if (weapon.totalSlots >= MAX_WEAPON_SLOTS) return weapon;
  return {
    ...weapon,
    totalSlots: weapon.totalSlots + 1,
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
  const nextRarity = getNextCraftRarity(mod.rarity);
  const targetRarity = nextRarity ?? mod.rarity;
  const targetLevel = nextRarity
    ? mod.itemLevel
    : Math.min(MAX_CRAFTED_ITEM_LEVEL, mod.itemLevel + 3);
  const rebuilt = createModuleItem(mod.archetypeId, targetRarity, true, targetLevel);
  return {
    ...rebuilt,
    id: mod.id,
  };
}

export function applyRerollOrbToModule(mod: ModuleItem): ModuleItem {
  if (mod.rarity === 'standard') return mod;
  let candidate = createModuleItem(mod.archetypeId, mod.rarity, true, mod.itemLevel);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (candidate.affixLabel !== mod.affixLabel) break;
    candidate = createModuleItem(mod.archetypeId, mod.rarity, true, mod.itemLevel);
  }
  return {
    ...candidate,
    id: mod.id,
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
