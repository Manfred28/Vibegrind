import {
  getItemLevelScale,
  getItemPowerScale,
  RarityRollSource,
  rollRarityForSource,
} from './progression';
import {
  CubeSynergyId,
  CubeSynergyTrait,
  DefenseGridState,
  DefensiveRelicItem,
  PowerCubeItem,
  PowerCubeType,
  Rarity,
  RelicId,
  RelicRole,
} from './types';

export const DEFAULT_GRID_ROWS = 3;
export const DEFAULT_GRID_COLS = 3;
export const RELIC_SLOT_COUNT = 3;

/** Relics are tabled to BACKLOG.md (endgame 1-relic cap + scaling redesign). */
export const BOSS_RELIC_DROP_CHANCE = 0;

let nextDefenseUid = 1;
function makeDefenseUid(prefix: string): string {
  nextDefenseUid += 1;
  return `${prefix}_${nextDefenseUid}_${Math.random().toString(36).slice(2, 6)}`;
}

export interface CubeTypeMeta {
  id: PowerCubeType;
  label: string;
  shortLabel: string;
  hex: string;
  textClass: string;
  borderClass: string;
  bgClass: string;
}

export const CUBE_TYPE_META: Record<PowerCubeType, CubeTypeMeta> = {
  armor: {
    id: 'armor',
    label: 'Armor Plate',
    shortLabel: 'Armor',
    hex: '#F59E0B',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-500/65',
    bgClass: 'bg-amber-950/35',
  },
  evasion: {
    id: 'evasion',
    label: 'Evasion Gyro',
    shortLabel: 'Evasion',
    hex: '#34D399',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-500/65',
    bgClass: 'bg-emerald-950/35',
  },
  shield: {
    id: 'shield',
    label: 'Shield Capacitor',
    shortLabel: 'Shield',
    hex: '#38BDF8',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400/65',
    bgClass: 'bg-sky-950/35',
  },
  hull: {
    id: 'hull',
    label: 'Hull Ribbing',
    shortLabel: 'Hull',
    hex: '#FB7185',
    textClass: 'text-rose-300',
    borderClass: 'border-rose-400/65',
    bgClass: 'bg-rose-950/35',
  },
};

export const ALL_CUBE_TYPES: PowerCubeType[] = ['armor', 'evasion', 'shield', 'hull'];

/** Chance for a dropped Power Cube to roll a spatial Synergy Trait (not every cube rolls one). */
export const SYNERGY_ROLL_CHANCE: Record<Rarity, number> = {
  standard: 0.25,
  brass: 0.5,
  ace: 0.7,
  warden: 0.8,
  mythic: 0.85,
};

/** Compensating base-stat multiplier for Plain High-Output cubes without a synergy trait. */
export const PLAIN_CUBE_STAT_BOOST: Record<Rarity, number> = {
  standard: 1.25,
  brass: 1.25,
  ace: 1.25,
  warden: 1.25,
  mythic: 1.25,
};

export interface CubeSynergyBlueprint extends CubeSynergyTrait {
  cubeType: PowerCubeType;
}

export const CUBE_SYNERGY_BLUEPRINTS: Record<CubeSynergyId, CubeSynergyBlueprint> = {
  riveted_seam: {
    id: 'riveted_seam',
    cubeType: 'armor',
    name: 'Riveted Seam',
    shortHint: 'Adj. Armor',
    conditionText: 'Adjacent to Armor',
    bonusText: '+38% Armor',
  },
  bulkhead_core: {
    id: 'bulkhead_core',
    cubeType: 'armor',
    name: 'Bulkhead Core',
    shortHint: 'Interior',
    conditionText: 'Interior cell',
    bonusText: '+45% Armor · +16 Hull',
  },
  composite_brace: {
    id: 'composite_brace',
    cubeType: 'armor',
    name: 'Composite Brace',
    shortHint: '2+ Diff. Adj.',
    conditionText: 'Adjacent to 2+ types',
    bonusText: '+35% Armor · +3% ES',
  },
  wingtip_slipstream: {
    id: 'wingtip_slipstream',
    cubeType: 'evasion',
    name: 'Wingtip Slipstream',
    shortHint: 'Corner',
    conditionText: 'Any corner',
    bonusText: '+42% Evasion',
  },
  drafting_pair: {
    id: 'drafting_pair',
    cubeType: 'evasion',
    name: 'Drafting Pair',
    shortHint: 'Adj. Evasion',
    conditionText: 'Adjacent to Evasion',
    bonusText: '+35% Evasion',
  },
  featherweight_edge: {
    id: 'featherweight_edge',
    cubeType: 'evasion',
    name: 'Featherweight Edge',
    shortHint: 'Edge, No ARM',
    conditionText: 'Edge, no adjacent Armor',
    bonusText: '+36% Evasion · +8% ES Rate',
  },
  capacitor_link: {
    id: 'capacitor_link',
    cubeType: 'shield',
    name: 'Capacitor Link',
    shortHint: 'Adj. Shield',
    conditionText: 'Adjacent to Shield',
    bonusText: '+36% ES · +12% Rate',
  },
  aegis_conductor: {
    id: 'aegis_conductor',
    cubeType: 'shield',
    name: 'Aegis Conductor',
    shortHint: '2+ SHD/HUL',
    conditionText: 'Adjacent to 2+ Shield/Hull',
    bonusText: '+44% ES · -0.35s Delay',
  },
  tri_phase_coil: {
    id: 'tri_phase_coil',
    cubeType: 'shield',
    name: 'Tri-Phase Coil',
    shortHint: '3 Types in Line',
    conditionText: '3+ types in row or col',
    bonusText: '+32% ES · +14 Hull',
  },
  reinforced_frame: {
    id: 'reinforced_frame',
    cubeType: 'hull',
    name: 'Reinforced Frame',
    shortHint: '3+ Adj.',
    conditionText: 'Adjacent to 3+ cubes',
    bonusText: '+45% Hull · +12% Armor',
  },
  cross_spar_anchor: {
    id: 'cross_spar_anchor',
    cubeType: 'hull',
    name: 'Cross-Spar Anchor',
    shortHint: 'Adj. ARM & SHD',
    conditionText: 'Adjacent to Armor & Shield',
    bonusText: '+40% Hull · +18 ES',
  },
  twin_keel_mount: {
    id: 'twin_keel_mount',
    cubeType: 'hull',
    name: 'Twin-Keel Mount',
    shortHint: 'Adj. Hull',
    conditionText: 'Adjacent to Hull',
    bonusText: '+35% Hull · +0.8/s Regen',
  },
};

export const SYNERGIES_BY_CUBE_TYPE: Record<PowerCubeType, CubeSynergyId[]> = {
  armor: ['riveted_seam', 'bulkhead_core', 'composite_brace'],
  evasion: ['wingtip_slipstream', 'drafting_pair', 'featherweight_edge'],
  shield: ['capacitor_link', 'aegis_conductor', 'tri_phase_coil'],
  hull: ['reinforced_frame', 'cross_spar_anchor', 'twin_keel_mount'],
};

interface CubeBlueprint {
  name: string;
  shortCode: string;
  baseArmor: number;
  baseEvasion: number;
  baseShield: number;
  baseHull: number;
  baseEsRateMult: number;
  summaryForValue: (val: number) => string;
}

const CUBE_BLUEPRINTS: Record<PowerCubeType, CubeBlueprint> = {
  armor: {
    name: 'Armor Plate',
    shortCode: 'ARM',
    baseArmor: 52,
    baseEvasion: 0,
    baseShield: 0,
    baseHull: 0,
    baseEsRateMult: 0,
    summaryForValue: (v) => `+${v} Armor`,
  },
  evasion: {
    name: 'Evasion Gyro',
    shortCode: 'EVA',
    baseArmor: 0,
    baseEvasion: 52,
    baseShield: 0,
    baseHull: 0,
    baseEsRateMult: 0,
    summaryForValue: (v) => `+${v} Evasion`,
  },
  shield: {
    name: 'Shield Coil',
    shortCode: 'SHD',
    baseArmor: 0,
    baseEvasion: 0,
    baseShield: 28,
    baseHull: 0,
    baseEsRateMult: 0.03,
    summaryForValue: (v) => `+${v} Max Shield · +3% Rate`,
  },
  hull: {
    name: 'Hull Frame',
    shortCode: 'HUL',
    baseArmor: 0,
    baseEvasion: 0,
    baseShield: 0,
    baseHull: 32,
    baseEsRateMult: 0,
    summaryForValue: (v) => `+${v} Max Hull`,
  },
};

export function computeCubePrimaryBaseValue(
  cubeType: PowerCubeType,
  rarity: Rarity,
  itemLevel: number,
  isPlainBoosted: boolean
): number {
  const safeLevel = Math.max(1, Math.floor(itemLevel));
  const bp = CUBE_BLUEPRINTS[cubeType];
  const base =
    cubeType === 'armor'
      ? bp.baseArmor
      : cubeType === 'evasion'
        ? bp.baseEvasion
        : cubeType === 'shield'
          ? bp.baseShield
          : bp.baseHull;
  const scale =
    getItemPowerScale(safeLevel, rarity) *
    (isPlainBoosted ? PLAIN_CUBE_STAT_BOOST[rarity] : 1.0);
  return Math.round(base * scale);
}

export function formatCubeSummary(
  cubeType: PowerCubeType,
  primaryValue: number
): string {
  return CUBE_BLUEPRINTS[cubeType].summaryForValue(primaryValue);
}

/** Chance for Brass+ Power Cubes to roll bonus modifiers (Brass = 1, Ace = 2–3, Sky Warden = 3–4, Legendary = 4). */
export const CUBE_AFFIX_CHANCE: Record<Rarity, number> = {
  standard: 0,
  brass: 1,
  ace: 1,
  warden: 1,
  mythic: 1,
};

function rollCubeBonusAffixCount(rarity: Rarity): number {
  if (rarity === 'standard') return 0;
  if (rarity === 'brass') return 1;
  if (rarity === 'ace') return Math.random() < 0.62 ? 2 : 3;
  if (rarity === 'warden') return Math.random() < 0.55 ? 3 : 4;
  return 4;
}

interface CubeSecondaryAffix {
  apply: (cube: PowerCubeItem, affixScale: number) => string;
}

const CUBE_AFFIXES: CubeSecondaryAffix[] = [
  {
    apply: (c, s) => {
      const val = Math.round(14 * s);
      c.armorAdd += val;
      return `+${val} Armor`;
    },
  },
  {
    apply: (c, s) => {
      const val = Math.round(16 * s);
      c.evasionAdd += val;
      return `+${val} Evasion`;
    },
  },
  {
    apply: (c, s) => {
      const val = Math.round(9 * s);
      c.shieldAdd += val;
      return `+${val} Max ES`;
    },
  },
  {
    apply: (c, s) => {
      const val = Math.round(10 * s);
      c.hullAdd += val;
      return `+${val} Max Hull`;
    },
  },
  {
    apply: (c, s) => {
      const pct = Math.min(20, Math.round(7 * Math.pow(s, 0.5)));
      c.esRechargeRateMult += pct / 100;
      return `+${pct}% ES Recharge`;
    },
  },
  {
    apply: (c, s) => {
      const sec = Number(Math.min(0.45, 0.18 * Math.pow(s, 0.4)).toFixed(2));
      c.esRechargeDelayDelta -= sec;
      return `-${sec.toFixed(2)}s ES Delay`;
    },
  },
];

export interface CreateCubeOptions {
  allowAffix?: boolean;
  /** Pass a specific CubeSynergyId to force it, `null` to force a Plain High-Output cube, or omit to roll by rarity. */
  synergyId?: CubeSynergyId | null;
  itemLevel?: number;
}

export function createPowerCubeItem(
  cubeType: PowerCubeType,
  rarity: Rarity,
  options: boolean | CreateCubeOptions = true
): PowerCubeItem {
  const opts: CreateCubeOptions =
    typeof options === 'boolean' ? { allowAffix: options } : options;
  const allowAffix = opts.allowAffix ?? true;
  const safeLevel = Math.max(1, Math.floor(opts.itemLevel ?? 1));

  let resolvedSynergyId: CubeSynergyId | null;
  if (opts.synergyId !== undefined) {
    resolvedSynergyId = opts.synergyId;
  } else {
    const chance = SYNERGY_ROLL_CHANCE[rarity];
    if (Math.random() < chance) {
      const pool = SYNERGIES_BY_CUBE_TYPE[cubeType];
      resolvedSynergyId = pool[Math.floor(Math.random() * pool.length)];
    } else {
      resolvedSynergyId = null;
    }
  }

  const isPlainBoosted = resolvedSynergyId === null;
  const bp = CUBE_BLUEPRINTS[cubeType];
  const totalScale = getItemPowerScale(safeLevel, rarity);
  const scale =
    totalScale * (isPlainBoosted ? PLAIN_CUBE_STAT_BOOST[rarity] : 1.0);

  const armorAdd = Math.round(bp.baseArmor * scale);
  const evasionAdd = Math.round(bp.baseEvasion * scale);
  const shieldAdd = Math.round(bp.baseShield * scale);
  const hullAdd = Math.round(bp.baseHull * scale);
  const primaryValue =
    cubeType === 'armor'
      ? armorAdd
      : cubeType === 'evasion'
        ? evasionAdd
        : cubeType === 'shield'
          ? shieldAdd
          : hullAdd;

  const synergyTrait: CubeSynergyTrait | undefined = resolvedSynergyId
    ? {
        id: CUBE_SYNERGY_BLUEPRINTS[resolvedSynergyId].id,
        name: CUBE_SYNERGY_BLUEPRINTS[resolvedSynergyId].name,
        shortHint: CUBE_SYNERGY_BLUEPRINTS[resolvedSynergyId].shortHint,
        conditionText: CUBE_SYNERGY_BLUEPRINTS[resolvedSynergyId].conditionText,
        bonusText: CUBE_SYNERGY_BLUEPRINTS[resolvedSynergyId].bonusText,
      }
    : undefined;

  const cube: PowerCubeItem = {
    id: makeDefenseUid(`cube_${cubeType}`),
    cubeType,
    rarity,
    itemLevel: safeLevel,
    name: bp.name,
    shortCode: bp.shortCode,
    summary: bp.summaryForValue(primaryValue),
    primaryValue,
    isPlainBoosted,
    synergy: synergyTrait,
    armorAdd,
    evasionAdd,
    shieldAdd,
    hullAdd,
    esRechargeRateMult: bp.baseEsRateMult,
    esRechargeDelayDelta: 0,
  };

  const affixCount = allowAffix ? rollCubeBonusAffixCount(rarity) : 0;
  if (affixCount > 0) {
    // Moderate per-affix scale slightly when rolling multiple affixes so Ace/Legendary feel rich without runaway EHP
    const perAffixScale =
      Math.pow(getItemLevelScale(safeLevel), 0.72) * (affixCount >= 2 ? 0.78 : 0.92);
    const pool = [...CUBE_AFFIXES];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    const labels: string[] = [];
    for (let k = 0; k < Math.min(affixCount, pool.length); k += 1) {
      labels.push(pool[k].apply(cube, perAffixScale));
    }
    cube.affixLabel = labels.join(' · ');
  }

  return cube;
}

export function rollPowerCubeDrop(
  itemLevel: number,
  source: RarityRollSource = 'regular',
  minRarity?: Rarity,
  luckBoost = 0,
  wardenChanceBoost = 0
): PowerCubeItem {
  const safeLevel = Math.max(1, Math.floor(itemLevel));
  const cubeType = ALL_CUBE_TYPES[Math.floor(Math.random() * ALL_CUBE_TYPES.length)];
  const rarity = rollRarityForSource(source, minRarity, luckBoost, wardenChanceBoost);
  return createPowerCubeItem(cubeType, rarity, {
    allowAffix: true,
    itemLevel: safeLevel,
  });
}

// ==================== LEGENDARY DEFENSIVE RELICS (11 UNIQUE) ====================

export interface RelicBlueprint {
  relicId: RelicId;
  name: string;
  shortCode: string;
  role: RelicRole;
  routeTag: string;
  summary: string;
}

export const RELIC_BLUEPRINTS: Record<RelicId, RelicBlueprint> = {
  ironclad_bulwark: {
    relicId: 'ironclad_bulwark',
    name: 'Ironclad Bulwark',
    shortCode: 'BULW',
    role: 'route',
    routeTag: 'Armor',
    summary: '100% EVA → ARM · +25% Hull · 90% ARM cap · -12 flat dmg',
  },
  ghostwing_gyro: {
    relicId: 'ghostwing_gyro',
    name: 'Ghostwing Gyroscope',
    shortCode: 'GHST',
    role: 'route',
    routeTag: 'Evasion',
    summary: '50% ES → EVA (2.4×) · +25% EVA · 85% cap · +12% speed on evade',
  },
  aether_dynamo: {
    relicId: 'aether_dynamo',
    name: 'Aether Dynamo',
    shortCode: 'DYNA',
    role: 'route',
    routeTag: 'Shield',
    summary: '+28% Max ES · +35% ES rate · Evade starts ES recharge',
  },
  tricore_regulator: {
    relicId: 'tricore_regulator',
    name: 'Tri-Core Regulator',
    shortCode: 'TRIC',
    role: 'route',
    routeTag: 'Synergy',
    summary: '+35% Synergy bonuses · +12 ARM/EVA & +9 ES per active synergy',
  },
  dreadnought_rivets: {
    relicId: 'dreadnought_rivets',
    name: 'Dreadnought Rivets',
    shortCode: 'RIVT',
    role: 'route',
    routeTag: 'Hull',
    summary: '+55% Max Hull · +2.5 HP/s repair · Max ES = 0',
  },
  brass_aegis_fuse: {
    relicId: 'brass_aegis_fuse',
    name: 'Brass Aegis Fuse',
    shortCode: 'AEGS',
    role: 'standalone',
    routeTag: 'Safeguard',
    summary: 'On Shield break: block overflow & 1s safe pulse (14s CD)',
  },
  trench_coat_baffle: {
    relicId: 'trench_coat_baffle',
    name: 'Trench Coat Baffle',
    shortCode: 'BAFL',
    role: 'standalone',
    routeTag: 'Safeguard',
    summary: '-22% Heavy (≥28) & Boss damage after Armor',
  },
  clockwork_siphon: {
    relicId: 'clockwork_siphon',
    name: 'Clockwork Siphon',
    shortCode: 'SIPH',
    role: 'standalone',
    routeTag: 'Safeguard',
    summary: '25% on kill: +3% ES (min +3) & +1 Hull',
  },
  aces_silk_scarf: {
    relicId: 'aces_silk_scarf',
    name: "Ace's Silk Scarf",
    shortCode: 'SCRF',
    role: 'standalone',
    routeTag: 'Safeguard',
    summary: 'Auto-evade 1 hit every 25s · +35% pickup radius',
  },
  obsidian_core_mantle: {
    relicId: 'obsidian_core_mantle',
    name: 'Obsidian Core Mantle',
    shortCode: 'CORE',
    role: 'standalone',
    routeTag: 'Safeguard',
    summary: '+18% Armor & Max Hull · Heavy hit: 140px slag wave (16s CD)',
  },
  crimson_soul_shard: {
    relicId: 'crimson_soul_shard',
    name: 'Crimson Soul-Shard',
    shortCode: 'SOUL',
    role: 'route',
    routeTag: 'Shield',
    summary: '15% Max Hull → +2.2× Max ES · +20% ES rate · 20% on kill: +4% Hull & ES',
  },
};

export const ALL_RELIC_IDS: RelicId[] = Object.keys(RELIC_BLUEPRINTS) as RelicId[];

export function createRelicItem(relicId: RelicId): DefensiveRelicItem {
  const bp = RELIC_BLUEPRINTS[relicId];
  return {
    id: makeDefenseUid(`relic_${relicId}`),
    relicId: bp.relicId,
    rarity: 'mythic',
    name: bp.name,
    shortCode: bp.shortCode,
    role: bp.role,
    routeTag: bp.routeTag,
    summary: bp.summary,
  };
}

export function rollRelicDrop(ownedRelicIds: Set<RelicId> = new Set()): DefensiveRelicItem {
  const unowned = ALL_RELIC_IDS.filter((id) => !ownedRelicIds.has(id));
  const pool = unowned.length > 0 ? unowned : ALL_RELIC_IDS;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return createRelicItem(pick);
}

// ==================== DEFENSE STATE FACTORIES ====================

export interface DefenseInventoryBundle {
  grid: DefenseGridState;
  cubeCargo: PowerCubeItem[];
  equippedRelics: Array<DefensiveRelicItem | null>;
  relicCargo: DefensiveRelicItem[];
}

/**
 * Default true zero-start progression: players begin every normal sortie with
 * 0 Power Cubes and 0 Legendary Relics, assembling their defense from Wave 1 sky drops.
 */
export function createEmptyDefenseState(
  rows = DEFAULT_GRID_ROWS,
  cols = DEFAULT_GRID_COLS
): DefenseInventoryBundle {
  return {
    grid: {
      rows,
      cols,
      cells: Array.from({ length: rows * cols }, () => null),
    },
    cubeCargo: [],
    equippedRelics: Array.from({ length: RELIC_SLOT_COUNT }, () => null),
    relicCargo: [],
  };
}

/**
 * Opt-in Preflight Test Kit so players/testers can immediately experiment with
 * both Cube-Owned Spatial Synergies (active glow vs inactive cues), Plain High-Output
 * cubes, and Legendary Relics without grinding.
 */
export function createDefenseTestKit(
  rows = DEFAULT_GRID_ROWS,
  cols = DEFAULT_GRID_COLS
): DefenseInventoryBundle {
  const cells: Array<PowerCubeItem | null> = Array.from(
    { length: rows * cols },
    () => null
  );

  // Pre-slot 4 iLvl 3 showcase cubes demonstrating active synergy highlighting, a High-Output plain cube,
  // and one inactive synergy ready to be activated by slotting a Shield neighbor.
  if (cells.length >= 5) {
    cells[0] = createPowerCubeItem('evasion', 'brass', {
      allowAffix: false,
      synergyId: 'wingtip_slipstream', // ACTIVE in corner #1
      itemLevel: 3,
    });
    cells[1] = createPowerCubeItem('armor', 'brass', {
      allowAffix: false,
      synergyId: 'riveted_seam', // ACTIVE next to Armor in #3
      itemLevel: 3,
    });
    cells[2] = createPowerCubeItem('armor', 'brass', {
      allowAffix: false,
      synergyId: null, // Plain High-Output cube!
      itemLevel: 3,
    });
    cells[4] = createPowerCubeItem('hull', 'ace', {
      allowAffix: false,
      synergyId: 'cross_spar_anchor', // Needs Shield adjacent to light up!
      itemLevel: 3,
    });
  }

  const cubeCargo: PowerCubeItem[] = [
    createPowerCubeItem('shield', 'ace', { allowAffix: false, synergyId: 'aegis_conductor', itemLevel: 3 }),
    createPowerCubeItem('shield', 'brass', { allowAffix: false, synergyId: 'capacitor_link', itemLevel: 3 }),
    createPowerCubeItem('shield', 'ace', { allowAffix: false, synergyId: 'tri_phase_coil', itemLevel: 3 }),
    createPowerCubeItem('armor', 'ace', { allowAffix: false, synergyId: 'bulkhead_core', itemLevel: 3 }),
    createPowerCubeItem('armor', 'brass', { allowAffix: false, synergyId: 'composite_brace', itemLevel: 3 }),
    createPowerCubeItem('evasion', 'ace', { allowAffix: false, synergyId: 'drafting_pair', itemLevel: 3 }),
    createPowerCubeItem('evasion', 'brass', { allowAffix: false, synergyId: 'featherweight_edge', itemLevel: 3 }),
    createPowerCubeItem('hull', 'ace', { allowAffix: false, synergyId: 'reinforced_frame', itemLevel: 3 }),
    createPowerCubeItem('hull', 'brass', { allowAffix: false, synergyId: null, itemLevel: 3 }),
    createPowerCubeItem('evasion', 'ace', { allowAffix: false, synergyId: null, itemLevel: 3 }),
  ];

  const equippedRelics: Array<DefensiveRelicItem | null> = [null, null, null];
  const relicCargo: DefensiveRelicItem[] = [];

  return {
    grid: { rows, cols, cells },
    cubeCargo,
    equippedRelics,
    relicCargo,
  };
}
