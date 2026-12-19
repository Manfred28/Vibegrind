/**
 * Masterwork: Buster's Winghound Seal (BOUNTY_FORGE_WORKSHOP.md §6.5).
 *
 * A deliberate, deterministic upgrade on top of Sky Warden (no sixth rarity tier):
 * - Modules / Power Cubes: one chosen bonus affix becomes Masterwork (value × MASTERWORK_AFFIX_MULT,
 *   baked in; the spec's ×1.5 was tuned to ×1.3 by the §6.5 balance gate).
 * - Weapons: one chosen base stat (damage / cadence / overcharge). Slot counts never change.
 * Max one Masterwork per item; Sky Warden only; mythic-aspect items excluded.
 * Cost per stamp: 1 Infusion Core + 1 Socket Punch + 300 Brass Scrip × currency level scale.
 * Gated on the *The Seal* Forge Note.
 */
import { getCurrencyLevelScale, roundScrip } from './bazaar';
import { moduleAffixUnitsToValue, moduleAffixValueToUnits } from './catalog';
import {
  applyWeaponMasterworkStat,
  CraftValidation,
  DEFAULT_FORGE_CONTEXT,
  ForgeCraftContext,
  hasForgeNote,
  rebuildCubeWithAffixes,
  rebuildModuleWithAffixes,
  WEAPON_MASTERWORK_VALUES,
} from './craftOrbs';
import {
  ALL_CUBE_BONUS_STATS,
  getCubeBonusAffixes,
  roundCubeAffixValue,
} from './defenseCatalog';
import type {
  CraftOrbId,
  CraftOrbInventory,
  CubeBonusStatKey,
  ModuleBonusStatKey,
  ModuleItem,
  PowerCubeItem,
  WeaponItem,
  WeaponMasterworkStat,
} from './types';

/** Tuned from the spec’s ×1.5 by the §6.5 balance gate (see docs/decisions/0007). */
export const MASTERWORK_AFFIX_MULT = 1.3;
export const MASTERWORK_BASE_SCRIP = 300;
export const MASTERWORK_TOOL_COST: Partial<Record<CraftOrbId, number>> = {
  infusion_core: 1,
  add_socket: 1,
};

export const WEAPON_MASTERWORK_OPTIONS: Array<{
  stat: WeaponMasterworkStat;
  label: string;
  detail: string;
}> = [
  {
    stat: 'damage',
    label: 'Damage',
    detail: `+${Math.round((WEAPON_MASTERWORK_VALUES.damageMult - 1) * 100)}% weapon damage`,
  },
  {
    stat: 'cadence',
    label: 'Cadence',
    detail: `+${Math.round((WEAPON_MASTERWORK_VALUES.cadenceMult - 1) * 100)}% weapon cadence`,
  },
  {
    stat: 'overcharge',
    label: 'Overcharge',
    detail: `+${WEAPON_MASTERWORK_VALUES.overchargeAdd.toFixed(2)} overcharge bonus`,
  },
];

export function getMasterworkScripCost(itemLevel: number): number {
  return roundScrip(MASTERWORK_BASE_SCRIP * getCurrencyLevelScale(itemLevel));
}

export interface MasterworkWallet {
  craftOrbs: CraftOrbInventory;
  brassScrip: number;
}

function hasMasterwork(item: ModuleItem | PowerCubeItem | WeaponItem): boolean {
  return 'baseStats' in item ? Boolean(item.masterwork) : Boolean(item.masterworkAffix);
}

/** Shared eligibility: note, Sky Warden, not mythic, max one, cost covered. */
export function validateMasterworkEligibility(
  item: ModuleItem | PowerCubeItem | WeaponItem,
  wallet: MasterworkWallet | null,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): CraftValidation {
  if (!hasForgeNote(ctx, 'the_seal')) return { valid: false, preview: '', reason: "Needs Buster's Seal" };
  if (item.mythicAspectId) return { valid: false, preview: '', reason: 'Mythic gear is fixed' };
  if (item.rarity !== 'warden') return { valid: false, preview: '', reason: 'Sky Warden only' };
  if (hasMasterwork(item)) return { valid: false, preview: '', reason: 'Already sealed (1/1)' };
  if (wallet) {
    for (const [id, n] of Object.entries(MASTERWORK_TOOL_COST) as Array<[CraftOrbId, number]>) {
      if ((wallet.craftOrbs[id] ?? 0) < n) return { valid: false, preview: '', reason: 'Needs 1 Infusion Core + 1 Socket Punch' };
    }
    if (wallet.brassScrip < getMasterworkScripCost(item.itemLevel)) {
      return { valid: false, preview: '', reason: 'Not enough Brass Scrip' };
    }
  }
  return { valid: true, preview: 'Ready for the Seal' };
}

/** Module affixes that can take the Seal (+1 Pierce is fixed and can't be sealed). */
export function getMasterworkableModuleStats(mod: ModuleItem): ModuleBonusStatKey[] {
  return (mod.bonusStats ?? []).map((s) => s.stat).filter((s) => s !== 'pierceAdd');
}

export function validateModuleMasterwork(
  mod: ModuleItem,
  stat: ModuleBonusStatKey | null | undefined,
  wallet: MasterworkWallet | null,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): CraftValidation {
  const base = validateMasterworkEligibility(mod, wallet, ctx);
  if (!base.valid) return base;
  if (getMasterworkableModuleStats(mod).length === 0) {
    return { valid: false, preview: '', reason: 'No affix can take the Seal' };
  }
  if (!stat) return { valid: false, preview: '', reason: 'Choose the affix to seal' };
  if (!getMasterworkableModuleStats(mod).includes(stat)) {
    return { valid: false, preview: '', reason: 'That affix cannot take the Seal' };
  }
  const before = mod.bonusStats!.find((s) => s.stat === stat)!;
  const after = projectModuleMasterwork(mod, stat).bonusStats!.find((s) => s.stat === stat)!;
  return { valid: true, preview: `${before.label} → ${after.label} · Masterwork` };
}

/** Masterwork value of a module affix (× MASTERWORK_AFFIX_MULT of the current value, whole display units). */
export function getMasterworkModuleValue(stat: ModuleBonusStatKey, value: number): number {
  const units = moduleAffixValueToUnits(stat, value);
  return moduleAffixUnitsToValue(stat, Math.round(units * MASTERWORK_AFFIX_MULT));
}

export function projectModuleMasterwork(mod: ModuleItem, stat: ModuleBonusStatKey): ModuleItem {
  const stats = (mod.bonusStats ?? []).map((s) =>
    s.stat === stat ? { stat: s.stat, value: getMasterworkModuleValue(s.stat, s.value) } : { stat: s.stat, value: s.value }
  );
  return rebuildModuleWithAffixes({ ...mod, masterworkAffix: stat }, mod.rarity, mod.itemLevel, stats);
}

export function applyMasterworkToModule(
  mod: ModuleItem,
  stat: ModuleBonusStatKey,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): ModuleItem {
  if (!validateModuleMasterwork(mod, stat, null, ctx).valid) return mod;
  return projectModuleMasterwork(mod, stat);
}

export function getMasterworkableCubeStats(cube: PowerCubeItem): CubeBonusStatKey[] {
  return (getCubeBonusAffixes(cube) ?? []).map((a) => a.stat).filter((s) => ALL_CUBE_BONUS_STATS.includes(s));
}

export function validateCubeMasterwork(
  cube: PowerCubeItem,
  stat: CubeBonusStatKey | null | undefined,
  wallet: MasterworkWallet | null,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): CraftValidation {
  const base = validateMasterworkEligibility(cube, wallet, ctx);
  if (!base.valid) return base;
  const affixes = getCubeBonusAffixes(cube);
  if (!affixes || affixes.length === 0) return { valid: false, preview: '', reason: 'No affix can take the Seal' };
  if (!stat) return { valid: false, preview: '', reason: 'Choose the affix to seal' };
  const before = affixes.find((a) => a.stat === stat);
  if (!before) return { valid: false, preview: '', reason: 'That affix cannot take the Seal' };
  const after = (projectCubeMasterwork(cube, stat).bonusAffixes ?? []).find((a) => a.stat === stat)!;
  return { valid: true, preview: `${before.label} → ${after.label} · Masterwork` };
}

export function projectCubeMasterwork(cube: PowerCubeItem, stat: CubeBonusStatKey): PowerCubeItem {
  const affixes = (getCubeBonusAffixes(cube) ?? []).map((a) =>
    a.stat === stat
      ? { stat: a.stat, value: roundCubeAffixValue(a.stat, a.value * MASTERWORK_AFFIX_MULT) }
      : { stat: a.stat, value: a.value }
  );
  return rebuildCubeWithAffixes({ ...cube, masterworkAffix: stat }, cube.rarity, cube.itemLevel, affixes);
}

export function applyMasterworkToCube(
  cube: PowerCubeItem,
  stat: CubeBonusStatKey,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): PowerCubeItem {
  if (!validateCubeMasterwork(cube, stat, null, ctx).valid) return cube;
  return projectCubeMasterwork(cube, stat);
}

export function validateWeaponMasterwork(
  weapon: WeaponItem,
  stat: WeaponMasterworkStat | null | undefined,
  wallet: MasterworkWallet | null,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): CraftValidation {
  const base = validateMasterworkEligibility(weapon, wallet, ctx);
  if (!base.valid) return base;
  if (!stat) return { valid: false, preview: '', reason: 'Choose the base stat to seal' };
  const opt = WEAPON_MASTERWORK_OPTIONS.find((o) => o.stat === stat);
  if (!opt) return { valid: false, preview: '', reason: 'Unknown option' };
  return { valid: true, preview: `${opt.detail} · Masterwork` };
}

export function applyMasterworkToWeapon(
  weapon: WeaponItem,
  stat: WeaponMasterworkStat,
  ctx: ForgeCraftContext = DEFAULT_FORGE_CONTEXT
): WeaponItem {
  if (!validateWeaponMasterwork(weapon, stat, null, ctx).valid) return weapon;
  return applyWeaponMasterworkStat(weapon, stat);
}

/** Deducts the stamp cost from a wallet (call only after validation). */
export function spendMasterworkCost(wallet: MasterworkWallet, itemLevel: number): MasterworkWallet {
  const craftOrbs = { ...wallet.craftOrbs };
  for (const [id, n] of Object.entries(MASTERWORK_TOOL_COST) as Array<[CraftOrbId, number]>) {
    craftOrbs[id] = Math.max(0, (craftOrbs[id] ?? 0) - n);
  }
  return { craftOrbs, brassScrip: Math.max(0, wallet.brassScrip - getMasterworkScripCost(itemLevel)) };
}

// ==================== SAVE SANITIZING ====================

const VALID_WEAPON_MW = new Set<WeaponMasterworkStat>(['damage', 'cadence', 'overcharge']);

/** Drops Masterwork fields that don't match the item (unknown stat, affix no longer present). */
export function sanitizeModuleForgeFields<T extends ModuleItem | null | undefined>(mod: T): T {
  if (!mod || typeof mod !== 'object' || !mod.masterworkAffix) return mod;
  const ok = (mod.bonusStats ?? []).some((s) => s.stat === mod.masterworkAffix);
  if (ok) return mod;
  const out = { ...mod } as ModuleItem;
  delete out.masterworkAffix;
  return out as T;
}

export function sanitizeCubeForgeFields<T extends PowerCubeItem | null | undefined>(cube: T): T {
  if (!cube || typeof cube !== 'object') return cube;
  let out = cube as PowerCubeItem;
  if (out.bonusAffixes !== undefined && !Array.isArray(out.bonusAffixes)) {
    out = { ...out };
    delete out.bonusAffixes;
  }
  if (out.masterworkAffix) {
    const affixes = getCubeBonusAffixes(out) ?? [];
    if (!affixes.some((a) => a.stat === out.masterworkAffix)) {
      out = { ...out };
      delete out.masterworkAffix;
    }
  }
  return out as T;
}

export function sanitizeWeaponForgeFields<T extends WeaponItem | null | undefined>(weapon: T): T {
  if (!weapon || typeof weapon !== 'object') return weapon;
  const w = weapon as WeaponItem;
  if (!w.masterwork && !w.masterworkStat) return weapon;
  if (w.masterwork === true && w.masterworkStat && VALID_WEAPON_MW.has(w.masterworkStat)) return weapon;
  const out = { ...w };
  delete out.masterwork;
  delete out.masterworkStat;
  return out as T;
}
