import {
  getItemLevelScale,
  getItemPowerScale,
  ITEM_LEVEL_STEP_ENDLESS,
  RarityRollSource,
  rollRarityForSource,
} from './progression';
import {
  CubeBonusAffix,
  CubeBonusStatKey,
  CubeSynergyId,
  CubeSynergyTrait,
  DefenseGridState,
  DefensiveRelicItem,
  PowerCubeItem,
  PowerCubeType,
  Rarity,
  RelicId,
  RelicImprint,
  RelicImprintStatKey,
  RelicRank,
  RelicRole,
} from './types';

export const DEFAULT_GRID_ROWS = 3;
export const DEFAULT_GRID_COLS = 3;
/** Single build-defining Keystone Relic slot (endgame 1-slot cap). */
export const RELIC_SLOT_COUNT = 1;

/** Campaign Acts 1–4 and Endless Dark remain 0% Relic drop; Eternal Light & Maw M-10+ Charybdis drop Keystones explicitly. */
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
    bonusText: '+36% ES · +8% Rate',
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
    baseArmor: 68,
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
    baseEvasion: 72,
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
    baseShield: 24,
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

/** Enemy damage growth per level in Endless Dark (Lv 41-90), see `getEnemyDamageScale`. */
const ENDLESS_ENEMY_DAMAGE_STEP = Math.pow(1.21, 1 / 10);

/**
 * Extra growth for cube stats across Endless Dark, so current cubes keep pace with enemy damage.
 * Items gain 1.6% per level there while enemy damage gains 1.9%. Holds its Lv 90 value above.
 * See docs/decisions/0018-endless-defence-and-live-pilots.md
 */
export function getEndlessCubeCatchUp(itemLevel: number): number {
  const endlessLevels = Math.max(0, Math.min(90, Math.floor(itemLevel)) - 40);
  return Math.pow(ENDLESS_ENEMY_DAMAGE_STEP / ITEM_LEVEL_STEP_ENDLESS, endlessLevels);
}

/** Item Power Scale of a cube's main stat. */
function getCubePowerScale(itemLevel: number, rarity: Rarity): number {
  return getItemPowerScale(itemLevel, rarity) * getEndlessCubeCatchUp(itemLevel);
}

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
    getCubePowerScale(safeLevel, rarity) *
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

export function rollCubeBonusAffixCount(rarity: Rarity, rng: () => number = Math.random): number {
  if (rarity === 'standard') return 0;
  if (rarity === 'brass') return 1;
  if (rarity === 'ace') return rng() < 0.62 ? 2 : 3;
  if (rarity === 'warden') return rng() < 0.55 ? 3 : 4;
  return 4;
}

interface CubeAffixSpec {
  stat: CubeBonusStatKey;
  /** Nominal value at a per-affix scale (stored as the amount added to the cube field). */
  compute: (scale: number) => number;
  label: (value: number) => string;
}

/** Order matters: the drop roller shuffles this list (RNG call order stays stable). */
export const CUBE_AFFIX_SPECS: CubeAffixSpec[] = [
  { stat: 'armorAdd', compute: (s) => Math.round(14 * s), label: (v) => `+${Math.round(v)} Armor` },
  { stat: 'evasionAdd', compute: (s) => Math.round(16 * s), label: (v) => `+${Math.round(v)} Evasion` },
  { stat: 'shieldAdd', compute: (s) => Math.round(9 * s), label: (v) => `+${Math.round(v)} Max ES` },
  { stat: 'hullAdd', compute: (s) => Math.round(10 * s), label: (v) => `+${Math.round(v)} Max Hull` },
  {
    stat: 'esRechargeRateMult',
    compute: (s) => Math.min(20, Math.round(7 * Math.pow(s, 0.5))) / 100,
    label: (v) => `+${Math.round(v * 100)}% ES Recharge`,
  },
  {
    stat: 'esRechargeDelayDelta',
    compute: (s) => -Number(Math.min(0.45, 0.18 * Math.pow(s, 0.4)).toFixed(2)),
    label: (v) => `-${Math.abs(v).toFixed(2)}s ES Delay`,
  },
];

const CUBE_AFFIX_SPEC_BY_STAT = new Map<CubeBonusStatKey, CubeAffixSpec>(
  CUBE_AFFIX_SPECS.map((s) => [s.stat, s])
);

export const ALL_CUBE_BONUS_STATS: CubeBonusStatKey[] = CUBE_AFFIX_SPECS.map((s) => s.stat);

/** Per-affix scale: iLvl-driven, moderated when a cube carries 2+ affixes. */
export function getCubeAffixScale(itemLevel: number, affixCount: number): number {
  const safeLevel = Math.max(1, Math.floor(itemLevel));
  return (
    Math.pow(getItemLevelScale(safeLevel), 0.72) *
    getEndlessCubeCatchUp(safeLevel) *
    (affixCount >= 2 ? 0.78 : 0.92)
  );
}

/** Deterministic affix value for a cube at an iLvl with a given total affix count. */
export function computeCubeAffixValue(
  stat: CubeBonusStatKey,
  itemLevel: number,
  affixCount: number
): number {
  const spec = CUBE_AFFIX_SPEC_BY_STAT.get(stat);
  return spec ? spec.compute(getCubeAffixScale(itemLevel, affixCount)) : 0;
}

/** Rounds a raw cube affix amount to its field's precision. */
export function roundCubeAffixValue(stat: CubeBonusStatKey, value: number): number {
  if (stat === 'esRechargeRateMult') return Math.round(value * 100) / 100;
  if (stat === 'esRechargeDelayDelta') return Number(value.toFixed(2));
  return Math.round(value);
}

export function formatCubeAffixLabel(stat: CubeBonusStatKey, value: number): string {
  const spec = CUBE_AFFIX_SPEC_BY_STAT.get(stat);
  return spec ? spec.label(value) : '';
}

/**
 * Rescales a cube affix amount to a new iLvl, keeping its ratio to the nominal value (so a
 * Masterwork ×1.5 stays ×1.5). The count multiplier is held constant: a rarity bump that adds
 * affixes never shrinks the ones you already have.
 */
export function rescaleCubeAffixValue(
  stat: CubeBonusStatKey,
  value: number,
  fromLevel: number,
  toLevel: number
): number {
  const a = computeCubeAffixValue(stat, fromLevel, 2);
  const b = computeCubeAffixValue(stat, toLevel, 2);
  if (a === 0) return value;
  return roundCubeAffixValue(stat, (value * b) / a);
}

/** Adds one affix to a cube (mutates the cube field) and returns its record. */
export function applyCubeBonusAffix(
  cube: PowerCubeItem,
  stat: CubeBonusStatKey,
  value: number
): CubeBonusAffix {
  const v = roundCubeAffixValue(stat, value);
  if (stat === 'esRechargeRateMult') {
    cube.esRechargeRateMult = Number((cube.esRechargeRateMult + v).toFixed(2));
  } else if (stat === 'esRechargeDelayDelta') {
    cube.esRechargeDelayDelta = Number((cube.esRechargeDelayDelta + v).toFixed(2));
  } else {
    cube[stat] += v;
  }
  return { stat, value: v, label: formatCubeAffixLabel(stat, v) };
}

const LEGACY_CUBE_LABEL_PATTERNS: Array<{ re: RegExp; stat: CubeBonusStatKey; toValue: (n: number) => number }> = [
  { re: /^\+(\d+) Armor$/, stat: 'armorAdd', toValue: (n) => n },
  { re: /^\+(\d+) Evasion$/, stat: 'evasionAdd', toValue: (n) => n },
  { re: /^\+(\d+) Max ES$/, stat: 'shieldAdd', toValue: (n) => n },
  { re: /^\+(\d+) Max Hull$/, stat: 'hullAdd', toValue: (n) => n },
  { re: /^\+(\d+)% ES Recharge$/, stat: 'esRechargeRateMult', toValue: (n) => n / 100 },
  { re: /^-(\d+(?:\.\d+)?)s ES Delay$/, stat: 'esRechargeDelayDelta', toValue: (n) => -n },
];

/** Strips the Masterwork glyph suffix from a single affix label. */
function stripMasterworkSuffix(label: string): string {
  return label.replace(/\s*✪.*$/, '').trim();
}

/**
 * Structured affixes of a cube. Cubes from older saves only carry `affixLabel`, whose parts are
 * deterministic, so they parse back exactly. Returns `null` when a legacy label can't be read.
 */
export function getCubeBonusAffixes(
  cube: Pick<PowerCubeItem, 'bonusAffixes' | 'affixLabel' | 'mythicAspectId'>
): CubeBonusAffix[] | null {
  if (Array.isArray(cube.bonusAffixes)) return cube.bonusAffixes;
  if (cube.mythicAspectId) return [];
  if (!cube.affixLabel) return [];
  const out: CubeBonusAffix[] = [];
  for (const rawPart of cube.affixLabel.split(' · ')) {
    const part = stripMasterworkSuffix(rawPart);
    const match = LEGACY_CUBE_LABEL_PATTERNS.find((p) => p.re.test(part));
    if (!match) return null;
    const n = Number(match.re.exec(part)?.[1] ?? NaN);
    if (!Number.isFinite(n)) return null;
    const value = roundCubeAffixValue(match.stat, match.toValue(n));
    out.push({ stat: match.stat, value, label: formatCubeAffixLabel(match.stat, value) });
  }
  return out;
}

/** Glyph used for Buster's Winghound Seal (Masterwork) in plain-text labels. */
export const MASTERWORK_GLYPH = '✪';

export function composeCubeAffixLabel(
  affixes: CubeBonusAffix[],
  masterworkAffix?: CubeBonusStatKey
): string | undefined {
  if (affixes.length === 0) return undefined;
  return affixes
    .map((a) => (a.stat === masterworkAffix ? `${a.label} ${MASTERWORK_GLYPH} Masterwork` : a.label))
    .join(' · ');
}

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
  const totalScale = getCubePowerScale(safeLevel, rarity);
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
    const perAffixScale = getCubeAffixScale(safeLevel, affixCount);
    const pool = [...CUBE_AFFIX_SPECS];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    const affixes: CubeBonusAffix[] = [];
    for (let k = 0; k < Math.min(affixCount, pool.length); k += 1) {
      affixes.push(applyCubeBonusAffix(cube, pool[k].stat, pool[k].compute(perAffixScale)));
    }
    cube.bonusAffixes = affixes;
    cube.affixLabel = composeCubeAffixLabel(affixes);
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

// ==================== MYTHIC DEFENSE POWER CUBE (PRISM CONDUIT · WITH DRAWBACK) ====================

export const PRISM_CONDUIT_SYNERGY_AMP = 0.6;

/**
 * Creates the Mythic Prism Conduit Defense Power Cube.
 * Drawback: carries ZERO base defense stats (0 Hull / Armor / Shield / Evasion & no affixes).
 * Payoff: counts as all 4 defense pillars for orthogonally adjacent synergy checks and amplifies
 * adjacent cubes' active synergy bonuses by +60% (Unique Equipped: Limit 1 in Defense Bay).
 */
export function createPrismConduitCube(itemLevel: number): PowerCubeItem {
  const safeLevel = Math.max(1, Math.floor(itemLevel));
  return {
    id: makeDefenseUid('cube_prism'),
    cubeType: 'shield',
    rarity: 'mythic',
    itemLevel: safeLevel,
    name: 'Prism Conduit',
    shortCode: 'PRM',
    summary: '0 Base Stats · Wildcard Adj. Pillar · +60% Adj. Synergies',
    primaryValue: 0,
    isPlainBoosted: false,
    synergy: undefined,
    affixLabel: 'Drawback: 0 Base Stats · Limit 1',
    armorAdd: 0,
    evasionAdd: 0,
    shieldAdd: 0,
    hullAdd: 0,
    esRechargeRateMult: 0,
    esRechargeDelayDelta: 0,
    mythicAspectId: 'prism_conduit',
    mythicAspectName: 'Prism Conduit',
    mythicAspectSummary:
      '0 Base Stats · Counts as all 4 defense pillars for adjacent cubes & amplifies adjacent active synergies by +60% (Limit 1)',
    prismAdjacentSynergyAmp: PRISM_CONDUIT_SYNERGY_AMP,
  };
}

// ==================== 1-SLOT KEYSTONE RELICS (13 UNIQUE · RANK 1–5 AWAKENING) ====================

export const MAX_RELIC_RANK: RelicRank = 5;

/** Solar Seal cost to awaken a Keystone Relic to the target Rank (2..5). */
export const RELIC_AWAKENING_COSTS: Record<2 | 3 | 4 | 5, number> = {
  2: 240,
  3: 560,
  4: 1100,
  5: 1950,
};

/** Potency multiplier scaling the Keystone Relic's core stat values across Ranks 1–5. */
export const RELIC_POTENCY_BY_RANK: Record<RelicRank, number> = {
  1: 1.0,
  2: 1.15,
  3: 1.2, // Unlocks unique Secondary Keystone Twist
  4: 1.35, // Unlocks 2nd Celestial Imprint slot
  5: 1.45, // Solar Apex: +25% Celestial Imprint amplification
};

export const RELIC_IMPRINT_APEX_MULT = 1.25;
export const RELIC_IMPRINT_REROLL_COST = 95;
export const RELIC_IMPRINT_LOCKED_REROLL_COST = 190;
export const RELIC_BASE_SALVAGE_SEALS = 120;

export function getRelicRank(relic?: DefensiveRelicItem | null): RelicRank {
  const raw = relic?.rank ?? 1;
  return Math.max(1, Math.min(5, Math.floor(raw))) as RelicRank;
}

export function getRelicPotencyMult(rank: number): number {
  const r = Math.max(1, Math.min(5, Math.floor(rank))) as RelicRank;
  return RELIC_POTENCY_BY_RANK[r];
}

export function getRelicImprintSlotCount(rank: number): number {
  return rank >= 4 ? 2 : 1;
}

export function getNextRelicAwakeningCost(rank: number): number | null {
  const next = Math.floor(rank) + 1;
  if (next < 2 || next > 5) return null;
  return RELIC_AWAKENING_COSTS[next as 2 | 3 | 4 | 5];
}

export function getRelicSalvageSeals(relic: DefensiveRelicItem): number {
  const r = getRelicRank(relic);
  let invested = 0;
  for (let tier = 2; tier <= r; tier += 1) {
    invested += RELIC_AWAKENING_COSTS[tier as 2 | 3 | 4 | 5];
  }
  return RELIC_BASE_SALVAGE_SEALS + Math.round(invested * 0.4);
}

export interface RelicImprintBlueprint {
  statKey: RelicImprintStatKey;
  baseValue: number;
  formatLabel: (val: number) => string;
  formatShort: (val: number) => string;
}

export const RELIC_IMPRINT_BLUEPRINTS: ReadonlyArray<RelicImprintBlueprint> = [
  {
    statKey: 'cadenceMult',
    baseValue: 0.06,
    formatLabel: (v) => `+${Math.round(v * 100)}% Ordnance Cadence`,
    formatShort: (v) => `+${Math.round(v * 100)}% Cadence`,
  },
  {
    statKey: 'armorShredAdd',
    baseValue: 0.22,
    formatLabel: (v) => `+${Math.round(v * 100)}% Armor Shred`,
    formatShort: (v) => `+${Math.round(v * 100)}% Shred`,
  },
  {
    statKey: 'critMultAdd',
    baseValue: 0.18,
    formatLabel: (v) => `+${v.toFixed(2)}× Crit Multiplier`,
    formatShort: (v) => `+${v.toFixed(2)}× Crit`,
  },
  {
    statKey: 'triggerSpeedMult',
    baseValue: 0.1,
    formatLabel: (v) => `+${Math.round(v * 100)}% Trigger Payload Speed`,
    formatShort: (v) => `+${Math.round(v * 100)}% Trig Spd`,
  },
  {
    statKey: 'esRechargeRateMult',
    baseValue: 0.18,
    formatLabel: (v) => `+${Math.round(v * 100)}% ES Recharge Rate`,
    formatShort: (v) => `+${Math.round(v * 100)}% ES Rate`,
  },
  {
    statKey: 'maxHullMult',
    baseValue: 0.1,
    formatLabel: (v) => `+${Math.round(v * 100)}% Max Hull`,
    formatShort: (v) => `+${Math.round(v * 100)}% Hull`,
  },
  {
    statKey: 'synergyPotencyAdd',
    baseValue: 0.12,
    formatLabel: (v) => `+${Math.round(v * 100)}% Cube Synergy Potency`,
    formatShort: (v) => `+${Math.round(v * 100)}% Synergy`,
  },
  {
    statKey: 'bossDamageMult',
    baseValue: 0.08,
    formatLabel: (v) => `+${Math.round(v * 100)}% Boss & Miniboss Damage`,
    formatShort: (v) => `+${Math.round(v * 100)}% Boss Dmg`,
  },
  {
    statKey: 'mobilityPickupMult',
    baseValue: 0.07,
    formatLabel: (v) => `+${Math.round(v * 100)}% Flight Speed & +20% Pickup`,
    formatShort: (v) => `+${Math.round(v * 100)}% Speed`,
  },
  {
    statKey: 'defenseRatingMult',
    baseValue: 0.11,
    formatLabel: (v) => `+${Math.round(v * 100)}% Armor & Evasion Rating`,
    formatShort: (v) => `+${Math.round(v * 100)}% ARM/EVA`,
  },
];

export function formatRelicImprintLabel(
  imprint: RelicImprint,
  isSolarApex = false
): string {
  const bp = RELIC_IMPRINT_BLUEPRINTS.find((b) => b.statKey === imprint.statKey);
  const eff = imprint.value * (isSolarApex ? RELIC_IMPRINT_APEX_MULT : 1);
  return bp ? bp.formatLabel(eff) : imprint.label;
}

export function rollSingleRelicImprint(
  excludeStatKeys: Set<RelicImprintStatKey> = new Set(),
  rng: () => number = Math.random
): RelicImprint {
  const candidates = RELIC_IMPRINT_BLUEPRINTS.filter(
    (b) => !excludeStatKeys.has(b.statKey)
  );
  const pool = candidates.length > 0 ? candidates : RELIC_IMPRINT_BLUEPRINTS;
  const bp = pool[Math.floor(rng() * pool.length)];
  // Slight ±12% roll band around baseValue so etching feels exciting yet fair
  const rollMult = 0.88 + rng() * 0.24;
  const val = Number((bp.baseValue * rollMult).toFixed(4));
  return {
    id: makeDefenseUid(`imp_${bp.statKey}`),
    statKey: bp.statKey,
    label: bp.formatLabel(val),
    shortLabel: bp.formatShort(val),
    value: val,
    locked: false,
  };
}

export interface RelicBlueprint {
  relicId: RelicId;
  name: string;
  shortCode: string;
  role: RelicRole;
  routeTag: string;
  summary: string;
  twistTitle: string;
  twistSummary: string;
}

export const RELIC_BLUEPRINTS: Record<RelicId, RelicBlueprint> = {
  ironclad_bulwark: {
    relicId: 'ironclad_bulwark',
    name: 'Ironclad Bulwark',
    shortCode: 'BULW',
    role: 'route',
    routeTag: 'Armor',
    summary: '100% EVA → ARM · +26% Hull · 90% ARM cap · -6% post-armor dmg',
    twistTitle: 'Bastion Brace',
    twistSummary: 'Heavy hits clear nearby bullets (135px) & brace -10% dmg for 3s (14s CD)',
  },
  ghostwing_gyro: {
    relicId: 'ghostwing_gyro',
    name: 'Ghostwing Gyroscope',
    shortCode: 'GHST',
    role: 'route',
    routeTag: 'Evasion',
    summary: '50% ES → EVA (2.4×) · +26% EVA · 85% cap · +12% speed on evade',
    twistTitle: 'Slipstream Surge',
    twistSummary: 'Evading grants +10% Ordnance Cadence for 2.5s',
  },
  aether_dynamo: {
    relicId: 'aether_dynamo',
    name: 'Aether Dynamo',
    shortCode: 'DYNA',
    role: 'route',
    routeTag: 'Shield',
    summary: '+30% Max ES · +35% ES rate · Evade starts ES recharge',
    twistTitle: 'Arc Capacitor',
    twistSummary: 'While ES is actively recharging, gain +12% Ordnance Damage',
  },
  tricore_regulator: {
    relicId: 'tricore_regulator',
    name: 'Tri-Core Regulator',
    shortCode: 'TRIC',
    role: 'route',
    routeTag: 'Synergy',
    summary: '+35% Synergy potency · +4% ARM/EVA & +3% ES per active synergy',
    twistTitle: 'Harmonic Resonance',
    twistSummary: 'Every 3 active Cube Synergies add +5% Max Hull & +5% Boss Damage',
  },
  dreadnought_rivets: {
    relicId: 'dreadnought_rivets',
    name: 'Dreadnought Rivets',
    shortCode: 'RIVT',
    role: 'route',
    routeTag: 'Hull',
    summary: '+55% Max Hull · +2.4% Max Hull/s repair · Max ES = 0',
    twistTitle: 'Iron Hull Plate',
    twistSummary: 'Below 65% Hull: -10% incoming hit dmg & +1.6% Max Hull/s extra repair',
  },
  brass_aegis_fuse: {
    relicId: 'brass_aegis_fuse',
    name: 'Brass Aegis Fuse',
    shortCode: 'AEGS',
    role: 'standalone',
    routeTag: 'Safeguard',
    summary: 'On Shield break: block overflow & 1.1s safe pulse (14s CD)',
    twistTitle: 'Capacitor Reset',
    twistSummary: 'Shield break also restores 35% Max ES once the safe pulse finishes',
  },
  trench_coat_baffle: {
    relicId: 'trench_coat_baffle',
    name: 'Trench Coat Baffle',
    shortCode: 'BAFL',
    role: 'standalone',
    routeTag: 'Safeguard',
    summary: '-22% Heavy & Boss damage after Armor · +10% Max Hull',
    twistTitle: 'Flak Dampener',
    twistSummary: 'Heavy hits also cut follow-up light volley damage by 12% for 2.5s',
  },
  clockwork_siphon: {
    relicId: 'clockwork_siphon',
    name: 'Clockwork Siphon',
    shortCode: 'SIPH',
    role: 'standalone',
    routeTag: 'Safeguard',
    summary: '28% on kill: +4% Max ES & +2% Max Hull',
    twistTitle: 'Boss Leech Gear',
    twistSummary: 'Every 24 hits on a Boss/Miniboss triggers a Siphon restore (2.5s ICD)',
  },
  aces_silk_scarf: {
    relicId: 'aces_silk_scarf',
    name: "Ace's Silk Scarf",
    shortCode: 'SCRF',
    role: 'standalone',
    routeTag: 'Safeguard',
    summary: 'Auto-evade 1 hit every 22s · +35% pickup radius · +5% speed',
    twistTitle: "Ace's Riposte",
    twistSummary: 'Auto-evade cooldown drops to 16s & clears bullets in 120px on proc',
  },
  obsidian_core_mantle: {
    relicId: 'obsidian_core_mantle',
    name: 'Obsidian Core Mantle',
    shortCode: 'CORE',
    role: 'standalone',
    routeTag: 'Safeguard',
    summary: '+18% Armor & Max Hull · Heavy hit: 140px slag wave (16s CD)',
    twistTitle: 'Volcanic Counter-Wave',
    twistSummary: 'Slag wave expands to 185px & inflicts Scorched (+15% dmg taken, 4s)',
  },
  crimson_soul_shard: {
    relicId: 'crimson_soul_shard',
    name: 'Crimson Soul-Shard',
    shortCode: 'SOUL',
    role: 'route',
    routeTag: 'Shield',
    summary: '15% Max Hull → +2.2× Max ES · +22% ES rate · 22% on kill: +4% Hull & ES',
    twistTitle: 'Crimson Conduit',
    twistSummary: 'Above 70% Hull: +0.18× Crit Multiplier & -0.45s ES Recharge Delay',
  },
  solar_astrolabe: {
    relicId: 'solar_astrolabe',
    name: 'Solar Astrolabe',
    shortCode: 'ASTR',
    role: 'route',
    routeTag: 'Celestial',
    summary: 'Radiant Ward (-15% hit dmg while Shield holds) · +14% Max ES',
    twistTitle: 'Solar Meridian Pulse',
    twistSummary: 'Every 5s in combat, fires a piercing 190px solar pulse clearing nearby bullets',
  },
  cathedral_refractor: {
    relicId: 'cathedral_refractor',
    name: 'Cathedral Refractor',
    shortCode: 'REFR',
    role: 'route',
    routeTag: 'Celestial',
    summary: 'Above 60% ES: +14% Ordnance Damage & +25% Armor Shred',
    twistTitle: 'Refracted Aegis',
    twistSummary: 'On Shield break: 160px golden bullet-clear wave & -1.2s ES Delay (14s CD)',
  },
};

export const ALL_RELIC_IDS: RelicId[] = Object.keys(RELIC_BLUEPRINTS) as RelicId[];

export function createRelicItem(
  relicId: RelicId,
  options?: { rank?: RelicRank; itemLevel?: number }
): DefensiveRelicItem {
  const bp = RELIC_BLUEPRINTS[relicId];
  const rank: RelicRank = options?.rank ?? 1;
  const neededImprints = getRelicImprintSlotCount(rank);
  const used = new Set<RelicImprintStatKey>();
  const imprints: RelicImprint[] = [];
  for (let i = 0; i < neededImprints; i += 1) {
    const imp = rollSingleRelicImprint(used);
    used.add(imp.statKey);
    imprints.push(imp);
  }
  return {
    id: makeDefenseUid(`relic_${relicId}`),
    relicId: bp.relicId,
    rarity: 'mythic',
    name: bp.name,
    shortCode: bp.shortCode,
    role: bp.role,
    routeTag: bp.routeTag,
    summary: bp.summary,
    rank,
    imprints,
    locked: false,
  };
}

export function sanitizeRelicItem(raw: DefensiveRelicItem): DefensiveRelicItem {
  const bp = RELIC_BLUEPRINTS[raw.relicId] ?? RELIC_BLUEPRINTS.ironclad_bulwark;
  const rank = getRelicRank(raw);
  const slotCount = getRelicImprintSlotCount(rank);
  const existingImprints = Array.isArray(raw.imprints) ? raw.imprints.slice(0, slotCount) : [];
  const used = new Set<RelicImprintStatKey>(existingImprints.map((i) => i.statKey));
  while (existingImprints.length < slotCount) {
    const imp = rollSingleRelicImprint(used);
    used.add(imp.statKey);
    existingImprints.push(imp);
  }
  const rest = { ...raw };
  delete rest.itemLevel;
  return {
    ...rest,
    relicId: bp.relicId,
    name: bp.name,
    shortCode: bp.shortCode,
    role: bp.role,
    routeTag: bp.routeTag,
    summary: bp.summary,
    rank,
    imprints: existingImprints,
    locked: Boolean(raw.locked),
  };
}

/**
 * Awakens a Keystone Relic by +1 Rank (up to Rank 5).
 * Automatically rolls a 2nd distinct Celestial Imprint upon reaching Rank 4.
 */
export function awakenRelicItem(relic: DefensiveRelicItem): DefensiveRelicItem {
  const clean = sanitizeRelicItem(relic);
  const curRank = getRelicRank(clean);
  if (curRank >= MAX_RELIC_RANK) return clean;
  const nextRank = (curRank + 1) as RelicRank;
  const imprints = (clean.imprints ?? []).map((imp) => ({ ...imp }));
  const targetSlots = getRelicImprintSlotCount(nextRank);
  const used = new Set<RelicImprintStatKey>(imprints.map((i) => i.statKey));
  while (imprints.length < targetSlots) {
    const rolled = rollSingleRelicImprint(used);
    used.add(rolled.statKey);
    imprints.push(rolled);
  }
  return {
    ...clean,
    rank: nextRank,
    imprints,
  };
}

/**
 * Etches / rerolls unlocked Celestial Imprints on a Keystone Relic.
 * On Rank 4+ Relics, at most 1 Imprint may be locked (preserved across rerolls).
 */
export function etchRelicImprints(
  relic: DefensiveRelicItem,
  lockedImprintId?: string | null
): { relic: DefensiveRelicItem; cost: number } {
  const clean = sanitizeRelicItem(relic);
  const rank = getRelicRank(clean);
  const slotCount = getRelicImprintSlotCount(rank);
  const current = clean.imprints ?? [];
  const canLock = rank >= 4 && Boolean(lockedImprintId);
  const lockedEntry = canLock
    ? current.find((imp) => imp.id === lockedImprintId) ?? null
    : null;

  const used = new Set<RelicImprintStatKey>();
  const nextImprints: RelicImprint[] = [];
  if (lockedEntry) {
    used.add(lockedEntry.statKey);
    nextImprints.push({ ...lockedEntry, locked: true });
  }
  while (nextImprints.length < slotCount) {
    const rolled = rollSingleRelicImprint(used);
    used.add(rolled.statKey);
    nextImprints.push(rolled);
  }
  const cost = lockedEntry
    ? RELIC_IMPRINT_LOCKED_REROLL_COST
    : RELIC_IMPRINT_REROLL_COST;
  return {
    relic: {
      ...clean,
      imprints: nextImprints,
    },
    cost,
  };
}

export function rollRelicDrop(
  ownedRelicIds: Set<RelicId> = new Set(),
  itemLevel = 95
): DefensiveRelicItem {
  const unowned = ALL_RELIC_IDS.filter((id) => !ownedRelicIds.has(id));
  const pool = unowned.length > 0 ? unowned : ALL_RELIC_IDS;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return createRelicItem(pick, { rank: 1, itemLevel });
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
 * 0 Power Cubes and 0 Keystone Relics, assembling their defense from Wave 1 sky drops.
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
 * both Cube-Owned Spatial Synergies (active glow vs inactive cues) and Plain High-Output cubes.
 */
export function createDefenseTestKit(
  rows = DEFAULT_GRID_ROWS,
  cols = DEFAULT_GRID_COLS
): DefenseInventoryBundle {
  const cells: Array<PowerCubeItem | null> = Array.from(
    { length: rows * cols },
    () => null
  );

  if (cells.length >= 5) {
    cells[0] = createPowerCubeItem('evasion', 'brass', {
      allowAffix: false,
      synergyId: 'wingtip_slipstream',
      itemLevel: 3,
    });
    cells[1] = createPowerCubeItem('armor', 'brass', {
      allowAffix: false,
      synergyId: 'riveted_seam',
      itemLevel: 3,
    });
    cells[2] = createPowerCubeItem('armor', 'brass', {
      allowAffix: false,
      synergyId: null,
      itemLevel: 3,
    });
    cells[4] = createPowerCubeItem('hull', 'ace', {
      allowAffix: false,
      synergyId: 'cross_spar_anchor',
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

  const equippedRelics: Array<DefensiveRelicItem | null> = Array.from(
    { length: RELIC_SLOT_COUNT },
    () => null
  );
  const relicCargo: DefensiveRelicItem[] = [];

  return {
    grid: { rows, cols, cells },
    cubeCargo,
    equippedRelics,
    relicCargo,
  };
}
