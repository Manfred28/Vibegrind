import {
  getUnlockedModuleIdsForAct,
} from './campaign';
import {
  createModuleItem,
  createWeaponItem,
  MODULE_BLUEPRINTS,
  STANDARD_WEAPON_ARCHETYPES,
} from './catalog';
import {
  ALL_CUBE_TYPES,
  createPowerCubeItem,
} from './defenseCatalog';
import { getActLevelRange } from './progression';
import { getActiveSchematicModuleIds, SchematicProgress } from './schematics';
import {
  CompiledMawBonuses,
  ModuleItem,
  PowerCubeItem,
  PowerCubeType,
  Rarity,
  WeaponItem,
} from './types';

export const BARON_BAZAAR_BACKDROP_URL =
  './src/assets/images/baron_bazaar_backdrop_1796303224782.jpg';

export const BAZAAR_MAX_REROLLS = 1;
export const BAZAAR_SHELF_SIZE = 6;
export const BAZAAR_WEAPON_SLOT_CHANCE = 0.5;

export type SalvageCategory = 'weapon' | 'module' | 'cube';
export type BazaarSlotKind = 'weapon' | 'projectile' | 'support' | 'cube';

export const SALVAGE_BASE = 12;

export const SALVAGE_RARITY_MULT: Record<Rarity, number> = {
  standard: 1.0,
  brass: 2.0,
  ace: 3.8,
  warden: 5.4,
  mythic: 7.0,
};

export const SALVAGE_CATEGORY_MULT: Record<SalvageCategory, number> = {
  module: 1.0,
  cube: 1.0,
  weapon: 1.5,
};

export const SHOP_PRICE_BASE = 36;

export const SHOP_RARITY_MULT: Record<Rarity, number> = {
  standard: 1.0,
  brass: 1.65,
  ace: 2.75,
  warden: 3.9,
  mythic: 5.0,
};

export const SHOP_CATEGORY_MULT: Record<BazaarSlotKind, number> = {
  support: 1.0,
  cube: 1.05,
  projectile: 1.15,
  weapon: 1.35,
};

/**
 * Exponential Brass Scrip value curve: 2.0x per 10 Item Levels (+7.18% per iLvl).
 * Keeps Act 1 loot genuinely useful in Act 2 (~55-70% of Act 2 value) while naturally
 * eroding early-Act stockpiles to ~10-20% purchasing power by Act 4.
 */
export function getCurrencyLevelScale(itemLevel: number): number {
  const safeLvl = Math.max(1, Math.floor(itemLevel));
  return Math.pow(2, (safeLvl - 1) / 10);
}

/** Rounds large scrip prices cleanly to multiples of 5 while keeping small early values exact. */
export function roundScrip(raw: number): number {
  if (raw >= 50) {
    return Math.max(5, Math.round(raw / 5) * 5);
  }
  return Math.max(1, Math.round(raw));
}

export function getItemSalvageValue(
  itemLevel: number,
  rarity: Rarity,
  category: SalvageCategory
): number {
  const raw =
    SALVAGE_BASE *
    getCurrencyLevelScale(itemLevel) *
    SALVAGE_RARITY_MULT[rarity] *
    SALVAGE_CATEGORY_MULT[category];
  return Math.max(1, Math.round(raw));
}

export function getWeaponSalvageValue(weapon: WeaponItem): number {
  return getItemSalvageValue(weapon.itemLevel, weapon.rarity, 'weapon');
}

export function getModuleSalvageValue(mod: ModuleItem): number {
  return getItemSalvageValue(mod.itemLevel, mod.rarity, 'module');
}

export function getCubeSalvageValue(cube: PowerCubeItem): number {
  return getItemSalvageValue(cube.itemLevel, cube.rarity, 'cube');
}

export type SalvageScope = 'all' | 'weapon' | 'module' | 'cube';

export type BulkSalvageFilter =
  | {
      mode: 'rarities';
      rarities: ReadonlyArray<Rarity>;
    }
  | {
      mode: 'max_ilvl';
      /** Inclusive iLvl ceiling (e.g. areaLevel - 5 or areaLevel - 10). */
      maxItemLevel: number;
      /** Protect Legendary (mythic) gear from bulk salvage. Defaults to true. */
      excludeMythic?: boolean;
    };

export interface BulkSalvageSelection {
  weaponIds: string[];
  moduleIds: string[];
  cubeIds: string[];
  count: number;
  scrip: number;
}

function matchesBulkSalvageFilter(
  item: { locked?: boolean; rarity: Rarity; itemLevel: number },
  filter: BulkSalvageFilter,
  raritySet: Set<Rarity> | null
): boolean {
  if (item.locked) return false;
  if (filter.mode === 'rarities') {
    return raritySet !== null && raritySet.has(item.rarity);
  }
  if (filter.maxItemLevel < 1) return false;
  if (filter.excludeMythic !== false && item.rarity === 'mythic') return false;
  return item.itemLevel <= filter.maxItemLevel;
}

/**
 * Single source of truth for Bazaar quick-salvage previews and execution.
 * Never includes equipped gear (pass spare weapons only, or provide equippedWeaponId)
 * and always respects per-item salvage locks.
 */
export function selectBulkSalvageItems(params: {
  scope: SalvageScope;
  filter: BulkSalvageFilter;
  weapons: ReadonlyArray<WeaponItem>;
  equippedWeaponId?: string;
  modules: ReadonlyArray<ModuleItem>;
  cubes: ReadonlyArray<PowerCubeItem>;
}): BulkSalvageSelection {
  const { scope, filter, weapons, equippedWeaponId, modules, cubes } = params;
  const raritySet =
    filter.mode === 'rarities' ? new Set<Rarity>(filter.rarities) : null;

  if (filter.mode === 'rarities' && filter.rarities.length === 0) {
    return { weaponIds: [], moduleIds: [], cubeIds: [], count: 0, scrip: 0 };
  }
  if (filter.mode === 'max_ilvl' && filter.maxItemLevel < 1) {
    return { weaponIds: [], moduleIds: [], cubeIds: [], count: 0, scrip: 0 };
  }

  const weaponIds: string[] = [];
  const moduleIds: string[] = [];
  const cubeIds: string[] = [];
  let scrip = 0;

  if (scope === 'all' || scope === 'weapon') {
    for (const w of weapons) {
      if (equippedWeaponId && w.id === equippedWeaponId) continue;
      if (matchesBulkSalvageFilter(w, filter, raritySet)) {
        weaponIds.push(w.id);
        scrip += getWeaponSalvageValue(w);
      }
    }
  }

  if (scope === 'all' || scope === 'module') {
    for (const m of modules) {
      if (matchesBulkSalvageFilter(m, filter, raritySet)) {
        moduleIds.push(m.id);
        scrip += getModuleSalvageValue(m);
      }
    }
  }

  if (scope === 'all' || scope === 'cube') {
    for (const c of cubes) {
      if (matchesBulkSalvageFilter(c, filter, raritySet)) {
        cubeIds.push(c.id);
        scrip += getCubeSalvageValue(c);
      }
    }
  }

  return {
    weaponIds,
    moduleIds,
    cubeIds,
    count: weaponIds.length + moduleIds.length + cubeIds.length,
    scrip,
  };
}

/** Immediate Brass Scrip purse burst awarded when cracking open the Gilded Baron. */
export function getBaronKillPurse(
  areaLevel: number,
  mawBonuses?: CompiledMawBonuses
): number {
  return roundScrip(
    35 * getCurrencyLevelScale(areaLevel) * (mawBonuses?.scripYieldMult ?? 1)
  );
}

export function getBazaarItemPrice(
  itemLevel: number,
  rarity: Rarity,
  category: BazaarSlotKind
): number {
  const raw =
    SHOP_PRICE_BASE *
    getCurrencyLevelScale(itemLevel) *
    SHOP_RARITY_MULT[rarity] *
    SHOP_CATEGORY_MULT[category];
  return roundScrip(raw);
}

export function getBazaarRerollCost(areaLevel: number): number {
  return roundScrip(30 * getCurrencyLevelScale(areaLevel));
}

/**
 * Endgame Brass Scrip sink: Endless Dark (Lv 41+) Gilded Baron Bazaar visits
 * offer a single Bounty Warrant to stamp a new Bounty Contract onto a cleared stage.
 */
export function getBazaarWarrantPrice(
  areaLevel: number,
  mawBonuses?: CompiledMawBonuses
): number {
  return roundScrip(
    110 * getCurrencyLevelScale(areaLevel) * (mawBonuses?.warrantCostMult ?? 1)
  );
}

/**
 * Low chance for a single non-weapon slot on the Bazaar shelf to roll from early next Act
 * (`[nextActMin, nextActMin + 3]`), scaling higher when the Baron appears near the end of an Act.
 */
export function getSpecialDealChanceForStage(stageIndex: 1 | 2 | 3 | 4): number {
  if (stageIndex <= 1) return 0.08;
  if (stageIndex === 2) return 0.16;
  return 0.28;
}

export interface BazaarOffer {
  id: string;
  slotIndex: number;
  slotKind: BazaarSlotKind;
  price: number;
  purchased: boolean;
  isAceChase: boolean;
  /** True when non-weapon itemLevel exceeds current stage areaLevel. */
  isOverLeveled: boolean;
  /** True when non-weapon rolled an early next-Act import (`[nextActMin, nextActMin + 3]`). */
  isSpecialDeal: boolean;
  weapon?: WeaponItem;
  module?: ModuleItem;
  cube?: PowerCubeItem;
}

export interface BazaarWarrantOffer {
  price: number;
  purchased: boolean;
}

export interface BazaarSession {
  id: string;
  actNumber: number;
  stageIndex: 1 | 2 | 3 | 4;
  areaLevel: number;
  actMaxLevel: number;
  rerollCost: number;
  rerollsUsed: number;
  maxRerolls: number;
  offers: BazaarOffer[];
  /** Present ONLY in The Endless Dark (areaLevel >= 41) as a Brass Scrip sink. */
  warrantOffer?: BazaarWarrantOffer;
  /**
   * Owned, unshelved schematic modules at generation time (joined onto the Act's campaign
   * pool by the schematic gate). Kept on the session so rerolls use the same pool.
   */
  schematicModuleIds?: string[];
}

let bazaarUidCounter = 1;
function nextBazaarUid(prefix: string): string {
  bazaarUidCounter += 1;
  return `${prefix}_${bazaarUidCounter}_${Math.floor(Math.random() * 1e6)}`;
}

function randomInt(min: number, max: number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return lo + Math.floor(Math.random() * (hi - lo + 1));
}

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function pickDistinctFromPool<T>(pool: T[], used: Set<T>, fallback: T): T {
  const fresh = pool.filter((item) => !used.has(item));
  const source = fresh.length > 0 ? fresh : pool;
  if (source.length === 0) return fallback;
  const pick = source[Math.floor(Math.random() * source.length)];
  used.add(pick);
  return pick;
}

function buildRaritySpread(count: number, includeAceChase: boolean): Rarity[] {
  if (count <= 0) return [];
  const rarities: Rarity[] = [];
  if (includeAceChase) {
    rarities.push('ace');
  }
  const remaining = count - rarities.length;
  // Target 3-4 Brass + 1-2 Standard on a 6-slot shelf (roughly 70% Brass / 30% Standard)
  const brassTarget =
    count === 6 && includeAceChase
      ? Math.random() < 0.5
        ? 4
        : 3
      : Math.max(0, Math.round(remaining * 0.68));
  for (let i = 0; i < remaining; i += 1) {
    rarities.push(i < brassTarget ? 'brass' : 'standard');
  }
  return shuffleInPlace(rarities);
}

function rollNonWeaponShelfItemLevel(areaLevel: number, actMax: number): number {
  const lo = Math.max(1, Math.floor(areaLevel));
  const hi = Math.max(lo, Math.floor(actMax));
  if (lo >= hi) return hi;
  // Slightly skewed upward inside [areaLevel, actMax] so Bazaar finds feel crisp
  const u = Math.pow(Math.random(), 0.78);
  return Math.max(lo, Math.min(hi, Math.round(lo + u * (hi - lo))));
}

function createSingleOffer(params: {
  slotIndex: number;
  slotKind: BazaarSlotKind;
  rarity: Rarity;
  actNumber: number;
  areaLevel: number;
  actMin: number;
  actMax: number;
  isSpecialDeal: boolean;
  usedModuleArchs: Set<string>;
  usedCubeTypes: Set<PowerCubeType>;
  schematicModuleIds: string[];
}): BazaarOffer {
  const {
    slotIndex,
    slotKind,
    rarity,
    actNumber,
    areaLevel,
    actMin,
    actMax,
    isSpecialDeal,
    usedModuleArchs,
    usedCubeTypes,
    schematicModuleIds,
  } = params;
  const withSchematics = (ids: string[]): string[] => [
    ...ids,
    ...schematicModuleIds.filter((id) => !ids.includes(id)),
  ];

  const isAceChase = rarity === 'ace';

  // STRICT INVARIANT: Weapons NEVER exceed areaLevel and NEVER roll Special Deal
  if (slotKind === 'weapon') {
    const wpnMin = Math.max(actMin, areaLevel - 1);
    const wpnLevel = randomInt(wpnMin, areaLevel);
    const allowedModules = withSchematics(getUnlockedModuleIdsForAct(actNumber));
    const wpnPool =
      wpnLevel >= 11
        ? STANDARD_WEAPON_ARCHETYPES
        : [
            'sopwith_rivet',
            'brimstone_flak',
            'valkyrie_seeker',
            'galeforce_twin',
            'sparkcoil_detonator',
            'bullpup_breech',
            'spitfire_micro',
          ];
    const arch = wpnPool[Math.floor(Math.random() * wpnPool.length)];
    const weapon = createWeaponItem(arch, rarity, {
      itemLevel: wpnLevel,
      allowedModuleIds: allowedModules,
    });
    return {
      id: nextBazaarUid('offer'),
      slotIndex,
      slotKind: 'weapon',
      price: getBazaarItemPrice(weapon.itemLevel, weapon.rarity, 'weapon'),
      purchased: false,
      isAceChase,
      isOverLeveled: false,
      isSpecialDeal: false,
      weapon,
    };
  }

  // Non-weapon iLvl: either early next-Act Special Deal (`[actMax + 1, actMax + 4]`) or `[areaLevel, actMax]`
  const itemLevel = isSpecialDeal
    ? randomInt(actMax + 1, actMax + 4)
    : rollNonWeaponShelfItemLevel(areaLevel, actMax);
  const isOverLeveled = itemLevel > areaLevel;

  if (slotKind === 'cube') {
    const cubeType = pickDistinctFromPool(ALL_CUBE_TYPES, usedCubeTypes, 'armor');
    const cube = createPowerCubeItem(cubeType, rarity, {
      allowAffix: true,
      itemLevel,
    });
    return {
      id: nextBazaarUid('offer'),
      slotIndex,
      slotKind: 'cube',
      price: getBazaarItemPrice(cube.itemLevel, cube.rarity, 'cube'),
      purchased: false,
      isAceChase,
      isOverLeveled,
      isSpecialDeal,
      cube,
    };
  }

  // Projectile or Support module
  const curUnlocked = withSchematics(getUnlockedModuleIdsForAct(actNumber));
  const nextUnlocked = isSpecialDeal
    ? withSchematics(getUnlockedModuleIdsForAct(actNumber + 1))
    : curUnlocked;
  const curSet = new Set(curUnlocked);

  const isMatchingKind = (id: string): boolean => {
    const bp = MODULE_BLUEPRINTS[id];
    if (!bp) return false;
    return slotKind === 'projectile'
      ? bp.kind === 'projectile'
      : bp.kind !== 'projectile';
  };

  const fullKindPool = nextUnlocked.filter(isMatchingKind);
  const nextActNewPool = isSpecialDeal
    ? fullKindPool.filter((id) => !curSet.has(id))
    : [];
  const chosenPool =
    isSpecialDeal && nextActNewPool.length > 0 && Math.random() < 0.55
      ? nextActNewPool
      : fullKindPool;

  const fallbackId = slotKind === 'projectile' ? 'rivet_bolt' : 'heavy_brass';
  const arch = pickDistinctFromPool(chosenPool, usedModuleArchs, fallbackId);
  const mod = createModuleItem(arch, rarity, true, itemLevel);

  return {
    id: nextBazaarUid('offer'),
    slotIndex,
    slotKind,
    price: getBazaarItemPrice(mod.itemLevel, mod.rarity, slotKind),
    purchased: false,
    isAceChase,
    isOverLeveled,
    isSpecialDeal,
    module: mod,
  };
}

function buildShelfSlotKinds(): BazaarSlotKind[] {
  const extraNonWeaponChoices: BazaarSlotKind[] = ['projectile', 'support', 'cube'];
  const slot0: BazaarSlotKind =
    Math.random() < BAZAAR_WEAPON_SLOT_CHANCE
      ? 'weapon'
      : extraNonWeaponChoices[Math.floor(Math.random() * extraNonWeaponChoices.length)];

  return [slot0, 'projectile', 'projectile', 'support', 'support', 'cube'];
}

export function generateBazaarSession(
  actNumber: number,
  stageIndex: 1 | 2 | 3 | 4,
  areaLevel: number,
  mawBonuses?: CompiledMawBonuses,
  firstWarrantFree = false,
  schematics?: SchematicProgress | null
): BazaarSession {
  const schematicModuleIds = getActiveSchematicModuleIds(schematics);
  const safeAct = Math.max(1, Math.floor(actNumber));
  const safeArea = Math.max(1, Math.floor(areaLevel));
  const { min: actMin, max: actMax } = getActLevelRange(safeAct);

  const slotKinds = buildShelfSlotKinds();
  const rarities = buildRaritySpread(BAZAAR_SHELF_SIZE, true);

  // Max 1 Special Deal (early next-Act non-weapon import) per shelf
  const nonWeaponIndices = slotKinds
    .map((k, idx) => (k !== 'weapon' ? idx : -1))
    .filter((idx) => idx >= 0);
  const specialDealChance = getSpecialDealChanceForStage(stageIndex);
  const specialDealSlotIdx =
    nonWeaponIndices.length > 0 && Math.random() < specialDealChance
      ? nonWeaponIndices[Math.floor(Math.random() * nonWeaponIndices.length)]
      : -1;

  const usedModuleArchs = new Set<string>();
  const usedCubeTypes = new Set<PowerCubeType>();

  const offers: BazaarOffer[] = slotKinds.map((slotKind, idx) =>
    createSingleOffer({
      slotIndex: idx,
      slotKind,
      rarity: rarities[idx],
      actNumber: safeAct,
      areaLevel: safeArea,
      actMin,
      actMax,
      isSpecialDeal: idx === specialDealSlotIdx,
      usedModuleArchs,
      usedCubeTypes,
      schematicModuleIds,
    })
  );

  const warrantOffer: BazaarWarrantOffer | undefined =
    safeArea >= 41
      ? {
          price: firstWarrantFree
            ? 0
            : getBazaarWarrantPrice(safeArea, mawBonuses),
          purchased: false,
        }
      : undefined;

  return {
    id: nextBazaarUid('bazaar'),
    actNumber: safeAct,
    stageIndex,
    areaLevel: safeArea,
    actMaxLevel: actMax,
    rerollCost: getBazaarRerollCost(safeArea),
    rerollsUsed: 0,
    maxRerolls: BAZAAR_MAX_REROLLS,
    offers,
    warrantOffer,
    schematicModuleIds,
  };
}

/**
 * Restocks all unpurchased slots on the shelf (max 1 paid restock per Bazaar visit).
 * Already-purchased slots remain marked purchased so players never lose a slot or double-buy.
 */
export function rerollBazaarSession(session: BazaarSession): BazaarSession {
  if (session.rerollsUsed >= session.maxRerolls) {
    return session;
  }

  const { min: actMin, max: actMax } = getActLevelRange(session.actNumber);
  const freshKinds = buildShelfSlotKinds();
  const unpurchasedIndices = session.offers
    .map((o, idx) => (!o.purchased ? idx : -1))
    .filter((idx) => idx >= 0);

  if (unpurchasedIndices.length === 0) {
    return { ...session, rerollsUsed: session.rerollsUsed + 1 };
  }

  const rarities = buildRaritySpread(unpurchasedIndices.length, true);
  const nonWeaponUnpurchased = unpurchasedIndices.filter(
    (idx) => freshKinds[idx] !== 'weapon'
  );
  const specialDealChance = getSpecialDealChanceForStage(session.stageIndex);
  const specialDealSlotIdx =
    nonWeaponUnpurchased.length > 0 && Math.random() < specialDealChance
      ? nonWeaponUnpurchased[Math.floor(Math.random() * nonWeaponUnpurchased.length)]
      : -1;

  const usedModuleArchs = new Set<string>();
  const usedCubeTypes = new Set<PowerCubeType>();
  let rCursor = 0;

  const nextOffers = session.offers.map((existing, idx) => {
    if (existing.purchased) return existing;
    const rarity = rarities[rCursor] ?? 'brass';
    rCursor += 1;
    return createSingleOffer({
      slotIndex: idx,
      slotKind: freshKinds[idx],
      rarity,
      actNumber: session.actNumber,
      areaLevel: session.areaLevel,
      actMin,
      actMax,
      isSpecialDeal: idx === specialDealSlotIdx,
      usedModuleArchs,
      usedCubeTypes,
      schematicModuleIds: session.schematicModuleIds ?? [],
    });
  });

  return {
    ...session,
    rerollsUsed: session.rerollsUsed + 1,
    offers: nextOffers,
  };
}
