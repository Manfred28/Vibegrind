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

/** Boss-only Legendary Defensive Relic drop rate (<= 10% for long-term progression). */
export const BOSS_RELIC_DROP_CHANCE = 0.08;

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
  mythic: 0.85,
};

/** Compensating base-stat multiplier for Plain High-Output cubes without a synergy trait. */
export const PLAIN_CUBE_STAT_BOOST: Record<Rarity, number> = {
  standard: 1.25,
  brass: 1.25,
  ace: 1.25,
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
    conditionText: 'Adjacent (orthogonal) to another Armor cube.',
    bonusText: '+38% to this cube’s Armor',
  },
  bulkhead_core: {
    id: 'bulkhead_core',
    cubeType: 'armor',
    name: 'Bulkhead Core',
    shortHint: 'Interior Cell',
    conditionText: 'Slotted in an interior (non-edge) cell of the matrix.',
    bonusText: '+45% to this cube’s Armor & +16 Hull HP',
  },
  composite_brace: {
    id: 'composite_brace',
    cubeType: 'armor',
    name: 'Composite Brace',
    shortHint: '2+ Diff. Adj.',
    conditionText: 'Adjacent to 2+ different cube types.',
    bonusText: '+35% to this cube’s Armor & +3% Max ES',
  },
  wingtip_slipstream: {
    id: 'wingtip_slipstream',
    cubeType: 'evasion',
    name: 'Wingtip Slipstream',
    shortHint: 'Grid Corner',
    conditionText: 'Slotted in any corner of the matrix.',
    bonusText: '+42% to this cube’s Evasion',
  },
  drafting_pair: {
    id: 'drafting_pair',
    cubeType: 'evasion',
    name: 'Drafting Pair',
    shortHint: 'Adj. Evasion',
    conditionText: 'Adjacent (orthogonal) to another Evasion cube.',
    bonusText: '+35% to this cube’s Evasion',
  },
  featherweight_edge: {
    id: 'featherweight_edge',
    cubeType: 'evasion',
    name: 'Featherweight Edge',
    shortHint: 'Edge, No Armor',
    conditionText: 'On a grid edge with 0 adjacent Armor cubes.',
    bonusText: '+36% to this cube’s Evasion & +12% ES Recharge',
  },
  capacitor_link: {
    id: 'capacitor_link',
    cubeType: 'shield',
    name: 'Capacitor Link',
    shortHint: 'Adj. Shield',
    conditionText: 'Adjacent (orthogonal) to another Shield cube.',
    bonusText: '+36% to this cube’s Max ES & +18% ES Recharge',
  },
  aegis_conductor: {
    id: 'aegis_conductor',
    cubeType: 'shield',
    name: 'Aegis Conductor',
    shortHint: '2+ SHD/HUL Adj.',
    conditionText: 'Adjacent to 2+ Shield or Hull cubes.',
    bonusText: '+44% to this cube’s Max ES & -0.35s ES Delay',
  },
  tri_phase_coil: {
    id: 'tri_phase_coil',
    cubeType: 'shield',
    name: 'Tri-Phase Coil',
    shortHint: '3 Types in Line',
    conditionText: 'Same row or column contains 3+ distinct cube types.',
    bonusText: '+32% to this cube’s Max ES & +14 Hull HP',
  },
  reinforced_frame: {
    id: 'reinforced_frame',
    cubeType: 'hull',
    name: 'Reinforced Frame',
    shortHint: '3+ Adj. Cubes',
    conditionText: 'Adjacent to 3+ slotted cubes of any type.',
    bonusText: '+45% to this cube’s Hull HP & +12% Armor',
  },
  cross_spar_anchor: {
    id: 'cross_spar_anchor',
    cubeType: 'hull',
    name: 'Cross-Spar Anchor',
    shortHint: 'Adj. ARM & SHD',
    conditionText: 'Adjacent to both an Armor cube and a Shield cube.',
    bonusText: '+40% to this cube’s Hull HP & +18 Max ES',
  },
  twin_keel_mount: {
    id: 'twin_keel_mount',
    cubeType: 'hull',
    name: 'Twin-Keel Mount',
    shortHint: 'Adj. Hull',
    conditionText: 'Adjacent (orthogonal) to another Hull cube.',
    bonusText: '+35% to this cube’s Hull HP & +0.8/s Hull Regen',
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
    name: 'Riveted Brass Plate',
    shortCode: 'ARM',
    baseArmor: 54,
    baseEvasion: 0,
    baseShield: 0,
    baseHull: 0,
    baseEsRateMult: 0,
    summaryForValue: (v) =>
      `+${v} Armor rating. Crushes light rapid fire; diminishes vs heavy hits.`,
  },
  evasion: {
    name: 'Gyro-Fin Stabilizer',
    shortCode: 'EVA',
    baseArmor: 0,
    baseEvasion: 58,
    baseShield: 0,
    baseHull: 0,
    baseEsRateMult: 0,
    summaryForValue: (v) =>
      `+${v} Evasion rating. Deterministic entropy dodge against incoming fire.`,
  },
  shield: {
    name: 'Aether Capacitor',
    shortCode: 'SHD',
    baseArmor: 0,
    baseEvasion: 0,
    baseShield: 34,
    baseHull: 0,
    baseEsRateMult: 0.06,
    summaryForValue: (v) =>
      `+${v} Max Energy Shield buffer that absorbs damage and recharges out of fire.`,
  },
  hull: {
    name: 'Spruce & Steel Rib',
    shortCode: 'HUL',
    baseArmor: 0,
    baseEvasion: 0,
    baseShield: 0,
    baseHull: 32,
    baseEsRateMult: 0,
    summaryForValue: (v) =>
      `+${v} Max Hull HP. Solid airframe integrity against heavy salvos.`,
  },
};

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
      const pct = Math.min(30, Math.round(10 * Math.pow(s, 0.5)));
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

  if (allowAffix && (rarity === 'ace' || rarity === 'mythic')) {
    const affixScale = Math.pow(getItemLevelScale(safeLevel), 0.75);
    const affix = CUBE_AFFIXES[Math.floor(Math.random() * CUBE_AFFIXES.length)];
    cube.affixLabel = affix.apply(cube, affixScale);
  }

  return cube;
}

export function rollPowerCubeDrop(
  itemLevel: number,
  source: RarityRollSource = 'regular',
  minRarity?: Rarity
): PowerCubeItem {
  const safeLevel = Math.max(1, Math.floor(itemLevel));
  const cubeType = ALL_CUBE_TYPES[Math.floor(Math.random() * ALL_CUBE_TYPES.length)];
  const rarity = rollRarityForSource(source, minRarity);
  return createPowerCubeItem(cubeType, rarity, {
    allowAffix: true,
    itemLevel: safeLevel,
  });
}

// ==================== LEGENDARY DEFENSIVE RELICS (9 UNIQUE) ====================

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
    routeTag: 'Armor Route',
    summary:
      'Converts 100% of Evasion into Armor, +25% Max Hull, raises Armor cap to 90%, and reduces all post-armor hits by 12 flat damage.',
  },
  ghostwing_gyro: {
    relicId: 'ghostwing_gyro',
    name: 'Ghostwing Gyroscope',
    shortCode: 'GHST',
    role: 'route',
    routeTag: 'Evasion Route',
    summary:
      'Converts 50% of Max Energy Shield into Evasion (2.4×), +25% Evasion, raises Evasion cap to 85%, and evading grants +12% speed.',
  },
  aether_dynamo: {
    relicId: 'aether_dynamo',
    name: 'Aether Dynamo',
    shortCode: 'DYNA',
    role: 'route',
    routeTag: 'Shield Route',
    summary:
      '+28% Max Energy Shield, +50% ES recharge rate, and evading a hit immediately starts Energy Shield recharge.',
  },
  tricore_regulator: {
    relicId: 'tricore_regulator',
    name: 'Tri-Core Regulator',
    shortCode: 'TRIC',
    role: 'route',
    routeTag: 'Synergy Grid',
    summary:
      'Amplifies active Cube Synergy bonuses by +35% and grants +12 Armor, +12 Evasion, and +9 Max ES per active Cube Synergy.',
  },
  dreadnought_rivets: {
    relicId: 'dreadnought_rivets',
    name: 'Dreadnought Rivets',
    shortCode: 'RIVT',
    role: 'route',
    routeTag: 'Hull Route',
    summary:
      '+55% Max Hull HP and +2.5 Hull HP/s passive repair, but disables Energy Shield (Max ES = 0).',
  },
  brass_aegis_fuse: {
    relicId: 'brass_aegis_fuse',
    name: 'Brass Aegis Fuse',
    shortCode: 'AEGS',
    role: 'standalone',
    routeTag: 'Standalone',
    summary:
      'When Energy Shield breaks (>0 → 0), blocks all overflow damage from that hit and triggers a 1.0s safety pulse (14s CD).',
  },
  trench_coat_baffle: {
    relicId: 'trench_coat_baffle',
    name: 'Trench Coat Baffle',
    shortCode: 'BAFL',
    role: 'standalone',
    routeTag: 'Standalone',
    summary:
      'Reduces incoming Heavy (≥28 raw dmg) and Boss damage by 22% after Armor mitigation.',
  },
  clockwork_siphon: {
    relicId: 'clockwork_siphon',
    name: 'Clockwork Siphon',
    shortCode: 'SIPH',
    role: 'standalone',
    routeTag: 'Standalone',
    summary:
      '25% chance on enemy kill to restore 3% of Max Energy Shield (min +3 ES) and +1 Hull HP (0.35s throttle).',
  },
  aces_silk_scarf: {
    relicId: 'aces_silk_scarf',
    name: "Ace's Silk Scarf",
    shortCode: 'SCRF',
    role: 'standalone',
    routeTag: 'Standalone',
    summary:
      'Auto-evades the next hit that would land every 25s, and increases physical loot pickup radius by +35%.',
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

  const equippedRelics: Array<DefensiveRelicItem | null> = [
    createRelicItem('tricore_regulator'),
    null,
    null,
  ];

  const relicCargo: DefensiveRelicItem[] = [
    createRelicItem('ironclad_bulwark'),
    createRelicItem('ghostwing_gyro'),
    createRelicItem('aether_dynamo'),
    createRelicItem('dreadnought_rivets'),
    createRelicItem('brass_aegis_fuse'),
    createRelicItem('trench_coat_baffle'),
    createRelicItem('clockwork_siphon'),
    createRelicItem('aces_silk_scarf'),
  ];

  return {
    grid: { rows, cols, cells },
    cubeCargo,
    equippedRelics,
    relicCargo,
  };
}
