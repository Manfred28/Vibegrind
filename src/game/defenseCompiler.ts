import {
  getRelicPotencyMult,
  getRelicRank,
  RELIC_IMPRINT_APEX_MULT,
  RELIC_SLOT_COUNT,
} from './defenseCatalog';
import {
  getEnemyAccuracyScale,
  getEnemyDamageScale,
} from './progression';
import {
  CellSynergyStatus,
  CompiledDefenseProfile,
  CompiledMawBonuses,
  DefenseGridState,
  DefensiveRelicItem,
  PowerCubeItem,
  PowerCubeType,
  RelicId,
} from './types';

// ==================== CANONICAL DEFENSE CONSTANTS ====================

export const BASE_HULL_HP = 100;
export const BASE_ES_RECHARGE_DELAY = 4.8; // seconds out of fire before ES starts regenerating
export const MIN_ES_RECHARGE_DELAY = 1.4;
export const BASE_ES_RECHARGE_RATIO = 0.11; // 11% of Max ES per second base

/** Hard caps strictly below 100% — invulnerability is mathematically impossible. */
export const BASE_ARMOR_CAP = 0.85;
export const IRONCLAD_ARMOR_CAP = 0.9;
export const BASE_EVASION_CAP = 0.8;
export const GHOSTWING_EVASION_CAP = 0.85;
export const ABSOLUTE_DEFENSE_CAP = 0.92;

export const AEGIS_FUSE_COOLDOWN_SEC = 14;
export const SILK_SCARF_COOLDOWN_SEC = 22;
export const SILK_SCARF_AWAKENED_COOLDOWN_SEC = 16;
export const CORE_MANTLE_COOLDOWN_SEC = 16;
export const CORE_MANTLE_BLAST_RADIUS = 140;
export const CORE_MANTLE_AWAKENED_BLAST_RADIUS = 185;
export const SOLAR_ASTROLABE_PULSE_COOLDOWN_SEC = 5;
export const SOLAR_ASTROLABE_PULSE_RADIUS = 190;
export const CATHEDRAL_REFRACTOR_COOLDOWN_SEC = 14;
export const CATHEDRAL_REFRACTOR_WAVE_RADIUS = 160;
export const SOUL_SHARD_KILL_ICD_SEC = 0.8;
export const HEAVY_HIT_RAW_THRESHOLD = 28;
export const IRONCLAD_FLAT_POST_ARMOR_DR = 0; // Replaced by endgame-scaled percentPostArmorDR
export const TRICORE_SYNERGY_AMPLIFY = 1.35;

// ==================== CANONICAL ENEMY ATTACK PROFILES ====================

export type EnemyAttackKind =
  | 'tabby_pellet'
  | 'calico_bomb'
  | 'siamese_needle'
  | 'spider_lunge'
  | 'spider_venom'
  | 'spider_web'
  | 'spider_fang'
  | 'arachne_heavy'
  | 'magma_spark'
  | 'magma_glob'
  | 'slag_lance'
  | 'ignis_heavy'
  | 'lava_fissure'
  | 'imp_ember'
  | 'gargoyle_lance'
  | 'warlock_bolt'
  | 'warlock_rune'
  | 'purrdition_nova'
  | 'purrdition_hose'
  | 'purrdition_heavy'
  | 'void_shard'
  | 'void_orb'
  | 'void_lance'
  | 'void_slash'
  | 'void_well'
  | 'eldritch_jaw'
  | 'eldritch_gaze'
  | 'nyx_volley'
  | 'nyx_beam'
  | 'nyx_heavy'
  | 'nyx_sanctuary'
  | 'void_mite_dive'
  | 'void_locust_spore'
  | 'boss_spread'
  | 'boss_heavy'
  | 'boss_mega_ball'
  | 'vault_coin'
  | 'rook_card'
  | 'rook_strafe'
  | 'vault_bullion'
  | 'vault_seal'
  | 'maw_lantern_orb'
  | 'maw_jaw_fang'
  | 'maw_heavy'
  | 'light_prism_wire'
  | 'light_sun_disc'
  | 'light_halo_mine'
  | 'light_solar_sickle'
  | 'solarius_prism_beam'
  | 'solarius_pendulum'
  | 'solarius_heavy'
  | 'body_collision';

export interface EnemyAttackSpec {
  baseDamage: number;
  baseAccuracy: number;
  isHeavy: boolean;
  isBoss: boolean;
}

export const ENEMY_ATTACK_SPECS: Record<EnemyAttackKind, EnemyAttackSpec> = {
  tabby_pellet: {
    baseDamage: 12,
    baseAccuracy: 410,
    isHeavy: false,
    isBoss: false,
  },
  calico_bomb: {
    baseDamage: 20,
    baseAccuracy: 430,
    isHeavy: false,
    isBoss: false,
  },
  siamese_needle: {
    baseDamage: 30,
    baseAccuracy: 490,
    isHeavy: true,
    isBoss: false,
  },
  spider_lunge: {
    baseDamage: 40,
    baseAccuracy: 470,
    isHeavy: true,
    isBoss: false,
  },
  spider_venom: {
    baseDamage: 14,
    baseAccuracy: 410,
    isHeavy: false,
    isBoss: false,
  },
  spider_web: {
    baseDamage: 19,
    baseAccuracy: 430,
    isHeavy: false,
    isBoss: false,
  },
  spider_fang: {
    baseDamage: 30,
    baseAccuracy: 490,
    isHeavy: true,
    isBoss: false,
  },
  arachne_heavy: {
    baseDamage: 31,
    baseAccuracy: 360,
    isHeavy: true,
    isBoss: true,
  },
  magma_spark: {
    baseDamage: 15,
    baseAccuracy: 425,
    isHeavy: false,
    isBoss: false,
  },
  magma_glob: {
    baseDamage: 22,
    baseAccuracy: 440,
    isHeavy: false,
    isBoss: false,
  },
  slag_lance: {
    baseDamage: 31,
    baseAccuracy: 495,
    isHeavy: true,
    isBoss: false,
  },
  ignis_heavy: {
    baseDamage: 32,
    baseAccuracy: 365,
    isHeavy: true,
    isBoss: true,
  },
  lava_fissure: {
    baseDamage: 29,
    baseAccuracy: 370,
    isHeavy: true,
    isBoss: true,
  },
  imp_ember: {
    baseDamage: 14,
    baseAccuracy: 425,
    isHeavy: false,
    isBoss: false,
  },
  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  gargoyle_lance: {
    baseDamage: 22,
    baseAccuracy: 475,
    isHeavy: false,
    isBoss: false,
  },
  warlock_bolt: {
    baseDamage: 17,
    baseAccuracy: 445,
    isHeavy: false,
    isBoss: false,
  },
  warlock_rune: {
    baseDamage: 22,
    baseAccuracy: 385,
    isHeavy: true,
    isBoss: false,
  },
  purrdition_nova: {
    baseDamage: 16,
    baseAccuracy: 365,
    isHeavy: false,
    isBoss: true,
  },
  purrdition_hose: {
    baseDamage: 21,
    baseAccuracy: 395,
    isHeavy: false,
    isBoss: true,
  },
  purrdition_heavy: {
    baseDamage: 31,
    baseAccuracy: 395,
    isHeavy: true,
    isBoss: true,
  },
  void_shard: {
    baseDamage: 15,
    baseAccuracy: 430,
    isHeavy: false,
    isBoss: false,
  },
  void_orb: {
    baseDamage: 22,
    baseAccuracy: 445,
    isHeavy: false,
    isBoss: false,
  },
  void_lance: {
    baseDamage: 29,
    baseAccuracy: 495,
    isHeavy: true,
    isBoss: false,
  },
  // Tuxedo's mid-dash rakes: chip damage, so the telegraphed finishing Void-Lance is the hit to dodge.
  // See docs/decisions/0016-casual-walls-and-honest-ratings.md
  void_slash: {
    baseDamage: 13,
    baseAccuracy: 445,
    isHeavy: false,
    isBoss: false,
  },
  void_well: {
    baseDamage: 30,
    baseAccuracy: 410,
    isHeavy: true,
    isBoss: false,
  },
  eldritch_jaw: {
    baseDamage: 21,
    baseAccuracy: 455,
    isHeavy: false,
    isBoss: false,
  },
  eldritch_gaze: {
    baseDamage: 28,
    baseAccuracy: 495,
    isHeavy: true,
    isBoss: false,
  },
  nyx_volley: {
    baseDamage: 17,
    baseAccuracy: 375,
    isHeavy: false,
    isBoss: true,
  },
  nyx_beam: {
    baseDamage: 25,
    baseAccuracy: 410,
    isHeavy: true,
    isBoss: true,
  },
  nyx_heavy: {
    baseDamage: 32,
    baseAccuracy: 400,
    isHeavy: true,
    isBoss: true,
  },
  nyx_sanctuary: {
    // Out-of-safe-zone Eclipse pulse. Toned down from 44/460: it ticks every 0.62s for 5–6s,
    // so a late dash into the safe pocket should sting, not delete the run.
    baseDamage: 28,
    baseAccuracy: 430,
    isHeavy: true,
    isBoss: true,
  },
  void_mite_dive: {
    baseDamage: 15,
    baseAccuracy: 415,
    isHeavy: false,
    isBoss: false,
  },
  void_locust_spore: {
    baseDamage: 12,
    baseAccuracy: 395,
    isHeavy: false,
    isBoss: false,
  },
  boss_spread: {
    baseDamage: 14,
    baseAccuracy: 330,
    isHeavy: false,
    isBoss: true,
  },
  boss_heavy: {
    baseDamage: 30,
    baseAccuracy: 350,
    isHeavy: true,
    isBoss: true,
  },
  boss_mega_ball: {
    baseDamage: 44,
    baseAccuracy: 375,
    isHeavy: true,
    isBoss: true,
  },
  /** Rook Calloway: aimed card volleys and decoy-crate bursts. */
  rook_card: {
    baseDamage: 18,
    baseAccuracy: 400,
    isHeavy: false,
    isBoss: true,
  },
  /** Rook Calloway: strafing-lane needles (short-lived, fill the telegraphed strip). */
  rook_strafe: {
    baseDamage: 24,
    baseAccuracy: 420,
    isHeavy: false,
    isBoss: true,
  },
  vault_coin: {
    baseDamage: 17,
    baseAccuracy: 380,
    isHeavy: false,
    isBoss: true,
  },
  vault_bullion: {
    baseDamage: 31,
    baseAccuracy: 410,
    isHeavy: true,
    isBoss: true,
  },
  vault_seal: {
    baseDamage: 30,
    baseAccuracy: 395,
    isHeavy: true,
    isBoss: true,
  },
  maw_lantern_orb: {
    baseDamage: 18,
    baseAccuracy: 385,
    isHeavy: false,
    isBoss: true,
  },
  maw_jaw_fang: {
    baseDamage: 24,
    baseAccuracy: 405,
    isHeavy: false,
    isBoss: true,
  },
  maw_heavy: {
    baseDamage: 33,
    baseAccuracy: 410,
    isHeavy: true,
    isBoss: true,
  },
  light_prism_wire: {
    baseDamage: 24,
    baseAccuracy: 445,
    isHeavy: false,
    isBoss: false,
  },
  light_sun_disc: {
    baseDamage: 20,
    baseAccuracy: 455,
    isHeavy: false,
    isBoss: false,
  },
  light_halo_mine: {
    baseDamage: 27,
    baseAccuracy: 430,
    isHeavy: true,
    isBoss: false,
  },
  light_solar_sickle: {
    baseDamage: 18,
    baseAccuracy: 465,
    isHeavy: false,
    isBoss: false,
  },
  solarius_prism_beam: {
    baseDamage: 26,
    baseAccuracy: 415,
    isHeavy: true,
    isBoss: true,
  },
  solarius_pendulum: {
    baseDamage: 18,
    baseAccuracy: 385,
    isHeavy: false,
    isBoss: true,
  },
  solarius_heavy: {
    baseDamage: 33,
    baseAccuracy: 415,
    isHeavy: true,
    isBoss: true,
  },
  body_collision: {
    baseDamage: 26,
    baseAccuracy: 430,
    isHeavy: true,
    isBoss: false,
  },
};

export function getScaledEnemyAttack(
  kind: EnemyAttackKind,
  enemyLevel: number,
  isElite = false
): { damage: number; accuracy: number; isHeavy: boolean; isBoss: boolean } {
  const spec = ENEMY_ATTACK_SPECS[kind];
  const dmgScale = getEnemyDamageScale(enemyLevel) * (isElite && !spec.isBoss ? 1.18 : 1);
  const accScale = getEnemyAccuracyScale(enemyLevel) * (isElite && !spec.isBoss ? 1.15 : 1);
  return {
    damage: Math.round(spec.baseDamage * dmgScale),
    accuracy: Math.round(spec.baseAccuracy * accScale),
    isHeavy: spec.isHeavy,
    isBoss: spec.isBoss,
  };
}

// ==================== PURE POE DEFENSE FORMULAS ====================

/**
 * Path of Exile diminishing-returns Armor formula:
 *   mitigation = clamp(armor / (armor + 10 * rawDamage), 0, cap)
 * Strictly capped below 100%. Strong against small rapid hits, weaker vs massive sniper/boss hits,
 * and naturally drops as Area Level raises incoming enemy damage.
 */
export function computeArmorMitigation(
  armor: number,
  rawDamage: number,
  armorCap = BASE_ARMOR_CAP
): number {
  const safeArmor = Math.max(0, armor);
  const safeDmg = Math.max(1, rawDamage);
  const safeCap = Math.min(ABSOLUTE_DEFENSE_CAP, Math.max(0, armorCap));
  if (safeArmor <= 0) return 0;
  return Math.min(safeCap, safeArmor / (safeArmor + 10 * safeDmg));
}

/**
 * Path of Exile Evasion rating vs Enemy Accuracy formula:
 *   evadeChance = clamp(evasion / (evasion + accuracy), 0, cap)
 * Strictly capped below 100%.
 */
export function computeEvadeChance(
  evasion: number,
  enemyAccuracy: number,
  evasionCap = BASE_EVASION_CAP
): number {
  const safeEv = Math.max(0, evasion);
  const safeAcc = Math.max(1, enemyAccuracy);
  const safeCap = Math.min(ABSOLUTE_DEFENSE_CAP, Math.max(0, evasionCap));
  if (safeEv <= 0) return 0;
  return Math.min(safeCap, safeEv / (safeEv + safeAcc));
}

/**
 * Authentic PoE Deterministic Entropy step for Evasion.
 * Eliminates frustrating RNG hit streaks while converging tightly to exact evadeChance.
 */
export function stepEvasionEntropy(
  currentEntropy: number,
  evadeChance: number
): { hit: boolean; nextEntropy: number } {
  const clampedEvade = Math.max(0, Math.min(ABSOLUTE_DEFENSE_CAP, evadeChance));
  const hitChance = Math.max(1, Math.round((1 - clampedEvade) * 100));
  const next = currentEntropy + hitChance;
  if (next >= 100) {
    return { hit: true, nextEntropy: next - 100 };
  }
  return { hit: false, nextEntropy: next };
}

/**
 * Computes post-Armor & post-Relic hit damage for a single landed hit against Hull.
 */
export function computePostArmorDamage(
  profile: CompiledDefenseProfile,
  rawDamage: number,
  isHeavy: boolean,
  isBoss: boolean
): number {
  const mit = computeArmorMitigation(profile.armor, rawDamage, profile.armorCap);
  let dmg = rawDamage * (1 - mit);
  if (profile.percentPostArmorDR > 0) {
    dmg *= 1 - Math.min(0.35, profile.percentPostArmorDR);
  }
  if (profile.flatPostArmorDR > 0) {
    dmg = Math.max(1, dmg - profile.flatPostArmorDR);
  }
  if (isHeavy || isBoss || rawDamage >= HEAVY_HIT_RAW_THRESHOLD) {
    dmg *= profile.heavyHitDamageMult;
  }
  return Math.max(1, Math.round(dmg));
}

export interface ShieldHullHitResolution {
  shieldAbsorbed: number;
  shieldBroke: boolean;
  hullDamage: number;
}

/**
 * Resolves a single landed hit against Energy Shield FIRST (NOT mitigated by Armor),
 * then applies PoE Armor mitigation & post-armor DR exclusively to any overflow
 * damage that reaches Hull (using full rawDamage as the Armor hit-size denominator).
 */
export function computeShieldAndHullHit(
  profile: CompiledDefenseProfile,
  currentShield: number,
  rawDamage: number,
  isHeavy: boolean,
  isBoss: boolean
): ShieldHullHitResolution {
  const heavyMult =
    isHeavy || isBoss || rawDamage >= HEAVY_HIT_RAW_THRESHOLD
      ? profile.heavyHitDamageMult
      : 1.0;
  const incoming = Math.max(1, rawDamage * heavyMult);

  const safeShield = Math.max(0, currentShield);
  const shieldAbsorbed = safeShield > 0 ? Math.min(safeShield, incoming) : 0;
  const shieldBroke = safeShield > 0 && safeShield - shieldAbsorbed <= 0.0001;
  const overflowRaw = Math.max(0, incoming - shieldAbsorbed);

  if (overflowRaw <= 0.0001) {
    return {
      shieldAbsorbed: Math.min(safeShield, Math.max(1, Math.round(shieldAbsorbed))),
      shieldBroke,
      hullDamage: 0,
    };
  }

  // Armor applies ONLY to Hull damage, evaluated against the full raw hit magnitude
  const mit = computeArmorMitigation(profile.armor, rawDamage, profile.armorCap);
  let hullDmg = overflowRaw * (1 - mit);
  if (profile.percentPostArmorDR > 0) {
    hullDmg *= 1 - Math.min(0.35, profile.percentPostArmorDR);
  }
  if (profile.flatPostArmorDR > 0) {
    hullDmg = Math.max(1, hullDmg - profile.flatPostArmorDR);
  }

  return {
    shieldAbsorbed: safeShield > 0 ? safeShield : 0,
    shieldBroke,
    hullDamage: Math.max(1, Math.round(hullDmg)),
  };
}

// ==================== CUBE-OWNED SPATIAL SYNERGY EVALUATOR ====================

interface NeighborEntry {
  idx: number;
  cube: PowerCubeItem;
}

function getOrthogonalNeighbors(
  cells: Array<PowerCubeItem | null>,
  r: number,
  c: number,
  rows: number,
  cols: number
): NeighborEntry[] {
  const out: NeighborEntry[] = [];
  const coords: Array<[number, number]> = [
    [r - 1, c],
    [r + 1, c],
    [r, c - 1],
    [r, c + 1],
  ];
  for (const [nr, nc] of coords) {
    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
      const nIdx = nr * cols + nc;
      const nb = cells[nIdx];
      if (nb) out.push({ idx: nIdx, cube: nb });
    }
  }
  return out;
}

interface SynergyEvalResult {
  active: boolean;
  linkedCellIndices: number[];
  primaryBonusPct: number;
  hullFlatAdd: number;
  shieldFlatAdd: number;
  armorPctAdd: number;
  shieldPctAdd: number;
  esRateMultAdd: number;
  esDelayDelta: number;
  hullRegenAdd: number;
}

const INACTIVE_SYNERGY: SynergyEvalResult = {
  active: false,
  linkedCellIndices: [],
  primaryBonusPct: 0,
  hullFlatAdd: 0,
  shieldFlatAdd: 0,
  armorPctAdd: 0,
  shieldPctAdd: 0,
  esRateMultAdd: 0,
  esDelayDelta: 0,
  hullRegenAdd: 0,
};

function isPrismConduitCube(cube: PowerCubeItem): boolean {
  return cube.mythicAspectId === 'prism_conduit';
}

function neighborMatchesPillar(cube: PowerCubeItem, pillar: PowerCubeType): boolean {
  return isPrismConduitCube(cube) || cube.cubeType === pillar;
}

function evaluateSingleCubeSynergy(
  cells: Array<PowerCubeItem | null>,
  rows: number,
  cols: number,
  idx: number,
  cube: PowerCubeItem
): SynergyEvalResult {
  const trait = cube.synergy;
  if (!trait) return INACTIVE_SYNERGY;

  const r = Math.floor(idx / cols);
  const c = idx % cols;
  const isCorner = (r === 0 || r === rows - 1) && (c === 0 || c === cols - 1);
  const isEdge = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
  const isInterior = !isEdge;
  const neighbors = getOrthogonalNeighbors(cells, r, c, rows, cols);

  switch (trait.id) {
    case 'riveted_seam': {
      const matches = neighbors.filter((n) => neighborMatchesPillar(n.cube, 'armor'));
      if (matches.length === 0) return INACTIVE_SYNERGY;
      return {
        ...INACTIVE_SYNERGY,
        active: true,
        linkedCellIndices: matches.map((m) => m.idx),
        primaryBonusPct: 0.38,
      };
    }

    case 'bulkhead_core': {
      if (!isInterior) return INACTIVE_SYNERGY;
      return {
        ...INACTIVE_SYNERGY,
        active: true,
        linkedCellIndices: [],
        primaryBonusPct: 0.45,
        hullFlatAdd: 16,
      };
    }

    case 'composite_brace': {
      const distinctTypes = new Set<PowerCubeType>();
      let prismWildcards = 0;
      for (const n of neighbors) {
        if (isPrismConduitCube(n.cube)) {
          prismWildcards += 1;
        } else {
          distinctTypes.add(n.cube.cubeType);
        }
      }
      // Prism Conduit counts as all 4 defense pillars for adjacent checks (satisfies 2+ types with 1+ neighbors)
      const effectiveDistinct = distinctTypes.size + (prismWildcards > 0 ? 2 : 0);
      if (effectiveDistinct < 2) return INACTIVE_SYNERGY;
      return {
        ...INACTIVE_SYNERGY,
        active: true,
        linkedCellIndices: neighbors.map((n) => n.idx),
        primaryBonusPct: 0.35,
        shieldPctAdd: 0.03,
      };
    }

    case 'wingtip_slipstream': {
      if (!isCorner) return INACTIVE_SYNERGY;
      return {
        ...INACTIVE_SYNERGY,
        active: true,
        linkedCellIndices: [],
        primaryBonusPct: 0.42,
      };
    }

    case 'drafting_pair': {
      const matches = neighbors.filter((n) => neighborMatchesPillar(n.cube, 'evasion'));
      if (matches.length === 0) return INACTIVE_SYNERGY;
      return {
        ...INACTIVE_SYNERGY,
        active: true,
        linkedCellIndices: matches.map((m) => m.idx),
        primaryBonusPct: 0.35,
      };
    }

    case 'featherweight_edge': {
      // Prism Conduit is a neutral wildcard conduit and does not penalize Featherweight Edge's no-Armor check
      const hasAdjArmor = neighbors.some(
        (n) => !isPrismConduitCube(n.cube) && n.cube.cubeType === 'armor'
      );
      if (!isEdge || hasAdjArmor) return INACTIVE_SYNERGY;
      return {
        ...INACTIVE_SYNERGY,
        active: true,
        linkedCellIndices: neighbors
          .filter((n) => isPrismConduitCube(n.cube))
          .map((n) => n.idx),
        primaryBonusPct: 0.36,
        esRateMultAdd: 0.08,
      };
    }

    case 'capacitor_link': {
      const matches = neighbors.filter((n) => neighborMatchesPillar(n.cube, 'shield'));
      if (matches.length === 0) return INACTIVE_SYNERGY;
      return {
        ...INACTIVE_SYNERGY,
        active: true,
        linkedCellIndices: matches.map((m) => m.idx),
        primaryBonusPct: 0.36,
        esRateMultAdd: 0.08,
      };
    }

    case 'aegis_conductor': {
      const matches = neighbors.filter(
        (n) =>
          neighborMatchesPillar(n.cube, 'shield') ||
          neighborMatchesPillar(n.cube, 'hull')
      );
      if (matches.length < 2) return INACTIVE_SYNERGY;
      return {
        ...INACTIVE_SYNERGY,
        active: true,
        linkedCellIndices: matches.map((m) => m.idx),
        primaryBonusPct: 0.44,
        esDelayDelta: -0.35,
      };
    }

    case 'tri_phase_coil': {
      const rowTypes = new Set<PowerCubeType>();
      const rowLinked: number[] = [];
      let rowAdjPrism = false;
      for (let cc = 0; cc < cols; cc += 1) {
        const cellIdx = r * cols + cc;
        const item = cells[cellIdx];
        if (item) {
          if (isPrismConduitCube(item)) {
            if (Math.abs(cc - c) === 1) rowAdjPrism = true;
          } else {
            rowTypes.add(item.cubeType);
          }
          if (cellIdx !== idx) rowLinked.push(cellIdx);
        }
      }
      const colTypes = new Set<PowerCubeType>();
      const colLinked: number[] = [];
      let colAdjPrism = false;
      for (let rr = 0; rr < rows; rr += 1) {
        const cellIdx = rr * cols + c;
        const item = cells[cellIdx];
        if (item) {
          if (isPrismConduitCube(item)) {
            if (Math.abs(rr - r) === 1) colAdjPrism = true;
          } else {
            colTypes.add(item.cubeType);
          }
          if (cellIdx !== idx) colLinked.push(cellIdx);
        }
      }
      // Adjacent Prism Conduit fulfills missing pillar types in its orthogonal line
      const rowOk = rowTypes.size + (rowAdjPrism ? 2 : 0) >= 3;
      const colOk = colTypes.size + (colAdjPrism ? 2 : 0) >= 3;
      if (!rowOk && !colOk) return INACTIVE_SYNERGY;
      const linkedSet = new Set<number>([
        ...(rowOk ? rowLinked : []),
        ...(colOk ? colLinked : []),
      ]);
      return {
        ...INACTIVE_SYNERGY,
        active: true,
        linkedCellIndices: Array.from(linkedSet),
        primaryBonusPct: 0.32,
        hullFlatAdd: 14,
      };
    }

    case 'reinforced_frame': {
      if (neighbors.length < 3) return INACTIVE_SYNERGY;
      return {
        ...INACTIVE_SYNERGY,
        active: true,
        linkedCellIndices: neighbors.map((n) => n.idx),
        primaryBonusPct: 0.45,
        armorPctAdd: 0.12,
      };
    }

    case 'cross_spar_anchor': {
      const armorNeighbors = neighbors.filter((n) => neighborMatchesPillar(n.cube, 'armor'));
      const shieldNeighbors = neighbors.filter((n) => neighborMatchesPillar(n.cube, 'shield'));
      if (armorNeighbors.length === 0 || shieldNeighbors.length === 0) {
        return INACTIVE_SYNERGY;
      }
      const linkedSet = new Set<number>([
        ...armorNeighbors.map((n) => n.idx),
        ...shieldNeighbors.map((n) => n.idx),
      ]);
      return {
        ...INACTIVE_SYNERGY,
        active: true,
        linkedCellIndices: Array.from(linkedSet),
        primaryBonusPct: 0.4,
        shieldFlatAdd: 18,
      };
    }

    case 'twin_keel_mount': {
      const matches = neighbors.filter((n) => neighborMatchesPillar(n.cube, 'hull'));
      if (matches.length === 0) return INACTIVE_SYNERGY;
      return {
        ...INACTIVE_SYNERGY,
        active: true,
        linkedCellIndices: matches.map((m) => m.idx),
        primaryBonusPct: 0.35,
        hullRegenAdd: 0.8,
      };
    }
  }
}

// ==================== EXTENSIBLE ROWS × COLS GRID COMPILER ====================

/**
 * Compiles any rows × cols Power Cube Grid + 1-Slot Endgame Keystone Relic
 * (with Rank 1–5 Awakening potency, Rank 3 Secondary Twist, and Celestial Imprints)
 * into a deterministic CompiledDefenseProfile.
 */
export function compileDefenseProfile(
  grid: DefenseGridState,
  relicSlots: Array<DefensiveRelicItem | null>,
  mawBonuses?: CompiledMawBonuses
): CompiledDefenseProfile {
  const rows = Math.max(1, grid.rows);
  const cols = Math.max(1, grid.cols);
  const totalCells = rows * cols;
  const cells = grid.cells;

  // Enforce strict 1-Slot Keystone Relic cap (takes first non-null relic up to RELIC_SLOT_COUNT)
  const equippedRelics: DefensiveRelicItem[] = [];
  const relicSet = new Set<RelicId>();
  for (const r of relicSlots) {
    if (r && !relicSet.has(r.relicId) && equippedRelics.length < RELIC_SLOT_COUNT) {
      relicSet.add(r.relicId);
      equippedRelics.push(r);
    }
  }

  const activeRelic = equippedRelics[0] ?? null;
  const activeRelicRank = activeRelic ? getRelicRank(activeRelic) : 0;
  const pot = activeRelic ? getRelicPotencyMult(activeRelicRank) : 1.0;
  const isAwakened = activeRelicRank >= 3;
  const isApex = activeRelicRank >= 5;

  const hasIronclad = relicSet.has('ironclad_bulwark');
  const hasGhostwing = relicSet.has('ghostwing_gyro');
  const hasAetherDynamo = relicSet.has('aether_dynamo');
  const hasTriCore = relicSet.has('tricore_regulator');
  const hasDreadnought = relicSet.has('dreadnought_rivets');
  const hasAegisFuse = relicSet.has('brass_aegis_fuse');
  const hasTrenchBaffle = relicSet.has('trench_coat_baffle');
  const hasClockworkSiphon = relicSet.has('clockwork_siphon');
  const hasSilkScarf = relicSet.has('aces_silk_scarf');
  const hasCoreMantle = relicSet.has('obsidian_core_mantle');
  const hasCrimsonSoulShard = relicSet.has('crimson_soul_shard');
  const hasSolarAstrolabe = relicSet.has('solar_astrolabe');
  const hasCathedralRefractor = relicSet.has('cathedral_refractor');

  // Compile Celestial Imprints on the active Keystone Relic (amplified 1.25× at Rank 5 Solar Apex)
  let impCadenceAdd = 0;
  let impArmorShredAdd = 0;
  let impCritMultAdd = 0;
  let impTriggerSpeedAdd = 0;
  let impEsRechargeRateAdd = 0;
  let impMaxHullAdd = 0;
  let impSynergyPotencyAdd = 0;
  let impBossDamageAdd = 0;
  let impMobilityAdd = 0;
  let impPickupAdd = 0;
  let impDefenseRatingAdd = 0;

  if (activeRelic && Array.isArray(activeRelic.imprints)) {
    const apexMult = isApex ? RELIC_IMPRINT_APEX_MULT : 1.0;
    const maxSlots = activeRelicRank >= 4 ? 2 : 1;
    for (const imp of activeRelic.imprints.slice(0, maxSlots)) {
      const val = imp.value * apexMult;
      switch (imp.statKey) {
        case 'cadenceMult':
          impCadenceAdd += val;
          break;
        case 'armorShredAdd':
          impArmorShredAdd += val;
          break;
        case 'critMultAdd':
          impCritMultAdd += val;
          break;
        case 'triggerSpeedMult':
          impTriggerSpeedAdd += val;
          break;
        case 'esRechargeRateMult':
          impEsRechargeRateAdd += val;
          break;
        case 'maxHullMult':
          impMaxHullAdd += val;
          break;
        case 'synergyPotencyAdd':
          impSynergyPotencyAdd += val;
          break;
        case 'bossDamageMult':
          impBossDamageAdd += val;
          break;
        case 'mobilityPickupMult':
          impMobilityAdd += val;
          impPickupAdd += 0.2 * apexMult;
          break;
        case 'defenseRatingMult':
          impDefenseRatingAdd += val;
          break;
      }
    }
  }

  const mawSynMult = mawBonuses?.synergyPotencyMult ?? 1.0;
  const triCoreSynMult = hasTriCore ? 1 + (TRICORE_SYNERGY_AMPLIFY - 1) * pot : 1.0;
  const synScale = (triCoreSynMult + impSynergyPotencyAdd) * mawSynMult;

  const cellMultipliers = new Array<number>(totalCells).fill(1);
  const cellSynergies: CellSynergyStatus[] = Array.from({ length: totalCells }, (_, idx) => ({
    cellIndex: idx,
    hasSynergy: false,
    active: false,
    linkedCellIndices: [],
  }));

  let slottedCubeCount = 0;
  let activeSynergyCount = 0;
  let totalSynergyCubes = 0;
  let plainCubeCount = 0;

  let hull = BASE_HULL_HP;
  let shield = 0;
  let armor = 0;
  let evasion = 0;
  let armorGlobalPct = 0;
  let shieldGlobalPct = 0;
  let esRechargeRateMult = 1.0 + impEsRechargeRateAdd;
  let esRechargeDelay = BASE_ES_RECHARGE_DELAY;
  let hullRegenPerSec = 0;

  // Track unique Prism Conduit index (Limit 1 active Prism Conduit in grid)
  let activePrismIdx = -1;
  for (let idx = 0; idx < totalCells; idx += 1) {
    const c = cells[idx];
    if (c && isPrismConduitCube(c)) {
      activePrismIdx = idx;
      break;
    }
  }

  // 1. Evaluate every slotted cube & its optional personal Synergy Trait
  for (let idx = 0; idx < totalCells; idx += 1) {
    const cube = cells[idx];
    if (!cube) continue;
    slottedCubeCount += 1;

    if (isPrismConduitCube(cube)) {
      // Prism Conduit drawback: contributes 0 base stats of its own
      cellMultipliers[idx] = 1;
      continue;
    }

    if (cube.synergy) {
      totalSynergyCubes += 1;
      const ev = evaluateSingleCubeSynergy(cells, rows, cols, idx, cube);
      // Check if orthogonally adjacent to the active Prism Conduit for +30% synergy amp
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      let prismAmp = 0;
      if (activePrismIdx >= 0) {
        const pr = Math.floor(activePrismIdx / cols);
        const pc = activePrismIdx % cols;
        if (Math.abs(r - pr) + Math.abs(c - pc) === 1) {
          const prismCube = cells[activePrismIdx];
          prismAmp = prismCube?.prismAdjacentSynergyAmp ?? 0.6;
        }
      }
      const cellSynScale = synScale * (1 + prismAmp);

      const linkedIndices =
        ev.active && prismAmp > 0 && !ev.linkedCellIndices.includes(activePrismIdx)
          ? [...ev.linkedCellIndices, activePrismIdx]
          : ev.linkedCellIndices;

      cellSynergies[idx] = {
        cellIndex: idx,
        hasSynergy: true,
        active: ev.active,
        trait: cube.synergy,
        linkedCellIndices: linkedIndices,
      };

      const mult = ev.active ? 1 + ev.primaryBonusPct * cellSynScale : 1;
      cellMultipliers[idx] = Number(mult.toFixed(2));

      armor += cube.armorAdd * (cube.cubeType === 'armor' ? mult : 1);
      evasion += cube.evasionAdd * (cube.cubeType === 'evasion' ? mult : 1);
      shield += cube.shieldAdd * (cube.cubeType === 'shield' ? mult : 1);
      hull += cube.hullAdd * (cube.cubeType === 'hull' ? mult : 1);

      if (ev.active) {
        activeSynergyCount += 1;
        hull += ev.hullFlatAdd * cellSynScale;
        shield += ev.shieldFlatAdd * cellSynScale;
        armorGlobalPct += ev.armorPctAdd * cellSynScale;
        shieldGlobalPct += ev.shieldPctAdd * cellSynScale;
        esRechargeRateMult += ev.esRateMultAdd * cellSynScale;
        esRechargeDelay += ev.esDelayDelta * cellSynScale;
        hullRegenPerSec += ev.hullRegenAdd * cellSynScale;
      }
    } else {
      plainCubeCount += 1;
      cellMultipliers[idx] = 1;
      armor += cube.armorAdd;
      evasion += cube.evasionAdd;
      shield += cube.shieldAdd;
      hull += cube.hullAdd;
    }

    esRechargeRateMult += cube.esRechargeRateMult;
    esRechargeDelay += cube.esRechargeDelayDelta;
  }

  // Mark the active Prism Conduit cell's synergy status so its UI lights up with linked neighbors
  if (activePrismIdx >= 0) {
    const pr = Math.floor(activePrismIdx / cols);
    const pc = activePrismIdx % cols;
    const adjNeighbors = getOrthogonalNeighbors(cells, pr, pc, rows, cols);
    const linkedActive = adjNeighbors
      .filter((n) => cellSynergies[n.idx]?.active)
      .map((n) => n.idx);
    cellSynergies[activePrismIdx] = {
      cellIndex: activePrismIdx,
      hasSynergy: true,
      active: linkedActive.length > 0,
      linkedCellIndices: linkedActive,
    };
    if (linkedActive.length > 0) {
      cellMultipliers[activePrismIdx] = Number(
        (1 + (cells[activePrismIdx]?.prismAdjacentSynergyAmp ?? 0.6)).toFixed(2)
      );
    }
  }

  if (armorGlobalPct > 0) armor *= 1 + armorGlobalPct;
  if (shieldGlobalPct > 0) shield *= 1 + shieldGlobalPct;

  let flatPostArmorDR = 0;
  let percentPostArmorDR = 0;
  let moveSpeedMult = 1.0 + impMobilityAdd;
  let pickupRadiusMult = 1.0 + impPickupAdd;

  // 2. Apply Endgame-Scaled Keystone Relic (Rank 1–5 potency + Rank 3 Secondary Twist)
  if (hasTriCore && activeSynergyCount > 0) {
    // Endgame percentage scaling per active synergy (capped cleanly for 4×4 grids)
    const armEvaPct = Math.min(0.65, activeSynergyCount * 0.04 * pot);
    const esPct = Math.min(0.5, activeSynergyCount * 0.03 * pot);
    armor *= 1 + armEvaPct;
    evasion *= 1 + armEvaPct;
    shield *= 1 + esPct;
    if (isAwakened) {
      const tiers = Math.floor(activeSynergyCount / 3);
      if (tiers > 0) {
        hull *= 1 + Math.min(0.25, tiers * 0.05);
        impBossDamageAdd += Math.min(0.2, tiers * 0.05);
      }
    }
  }

  if (hasIronclad) {
    armor += evasion;
    evasion = 0;
    hull *= 1 + 0.26 * pot;
    percentPostArmorDR += Math.min(0.14, 0.06 * pot);
  }

  if (hasGhostwing) {
    if (shield > 0) {
      const convertedEs = shield * 0.5;
      shield -= convertedEs;
      evasion += convertedEs * 2.4;
    }
    evasion *= 1 + 0.26 * pot;
  }

  if (hasAetherDynamo) {
    shield *= 1 + 0.3 * pot;
    esRechargeRateMult += 0.35 * pot;
  }

  if (hasDreadnought) {
    hull *= 1 + 0.55 * pot;
    shield = 0;
  }

  if (hasTrenchBaffle) {
    hull *= 1 + 0.1 * pot;
  }

  if (hasSilkScarf) {
    pickupRadiusMult += 0.35;
    moveSpeedMult += 0.05 * pot;
  }

  if (hasCoreMantle) {
    armor *= 1 + 0.18 * pot;
    hull *= 1 + 0.18 * pot;
  }

  if (hasCrimsonSoulShard) {
    const convertedHull = hull * 0.15;
    hull -= convertedHull;
    if (!hasDreadnought) {
      shield += convertedHull * (2.2 * Math.min(1.22, 1 + (pot - 1) * 0.5));
      esRechargeRateMult += 0.22 * pot;
    }
    if (isAwakened) {
      esRechargeDelay -= 0.45;
      impCritMultAdd += 0.18;
    }
  }

  if (hasSolarAstrolabe) {
    shield *= 1 + 0.14 * pot;
  }

  // Apply Celestial Imprint defense multipliers
  if (impMaxHullAdd > 0) hull *= 1 + impMaxHullAdd;
  if (impDefenseRatingAdd > 0) {
    armor *= 1 + impDefenseRatingAdd;
    evasion *= 1 + impDefenseRatingAdd;
  }

  // Apply Maw Airframe Bulkhead Refit bonuses (strictly preserving <100% PoE armor/evasion caps)
  if (mawBonuses) {
    if (mawBonuses.hullArmorMult > 1) {
      hull *= mawBonuses.hullArmorMult;
      armor *= mawBonuses.hullArmorMult;
    }
    if (mawBonuses.shieldEvasionMult > 1) {
      shield *= mawBonuses.shieldEvasionMult;
      evasion *= mawBonuses.shieldEvasionMult;
    }
    if (mawBonuses.esDelayDelta < 0) {
      esRechargeDelay += mawBonuses.esDelayDelta;
    }
  }

  const finalMaxHull = Math.max(40, Math.round(hull));
  const finalMaxShield = Math.max(0, Math.round(shield));
  const finalArmor = Math.max(0, Math.round(armor));
  const finalEvasion = Math.max(0, Math.round(evasion));

  // Endgame-scaled % Max Hull/s repair for Dreadnought Rivets (stays relevant at Lv 91–140!)
  if (hasDreadnought) {
    hullRegenPerSec += finalMaxHull * (0.024 * pot);
  }

  const finalEsDelay = Math.max(
    MIN_ES_RECHARGE_DELAY,
    Number(esRechargeDelay.toFixed(2))
  );
  const finalEsRate =
    finalMaxShield > 0
      ? Number(
          Math.max(4, finalMaxShield * BASE_ES_RECHARGE_RATIO * esRechargeRateMult).toFixed(1)
        )
      : 0;

  const armorCap = Math.min(
    ABSOLUTE_DEFENSE_CAP,
    hasIronclad ? IRONCLAD_ARMOR_CAP : BASE_ARMOR_CAP
  );
  const evasionCap = Math.min(
    ABSOLUTE_DEFENSE_CAP,
    hasGhostwing ? GHOSTWING_EVASION_CAP : BASE_EVASION_CAP
  );

  const heavyHitDamageMult = hasTrenchBaffle
    ? Math.max(0.68, Number((1 - 0.22 * pot).toFixed(3)))
    : 1.0;

  const solarAstrolabeWardDr = hasSolarAstrolabe
    ? Math.min(0.25, Number((0.15 * pot).toFixed(3)))
    : 0;
  const cathedralRefractorDamageBonus = hasCathedralRefractor
    ? Math.min(0.24, Number((0.14 * pot).toFixed(3)))
    : 0;
  const cathedralRefractorArmorShredAdd = hasCathedralRefractor
    ? Math.min(0.42, Number((0.25 * pot).toFixed(3)))
    : 0;

  return {
    gridRows: rows,
    gridCols: cols,
    maxHull: finalMaxHull,
    maxShield: finalMaxShield,
    armor: finalArmor,
    evasion: finalEvasion,
    armorCap,
    evasionCap,
    esRechargeDelay: finalEsDelay,
    esRechargeRate: finalEsRate,
    hullRegenPerSec: Number(hullRegenPerSec.toFixed(2)),
    flatPostArmorDR: Math.round(flatPostArmorDR),
    percentPostArmorDR: Number(Math.min(0.35, percentPostArmorDR).toFixed(4)),
    moveSpeedMult: Number(Math.min(1.35, moveSpeedMult).toFixed(3)),
    pickupRadiusMult: Number(Math.min(2.0, pickupRadiusMult).toFixed(3)),
    heavyHitDamageMult,
    hasAegisFuse,
    hasAetherDynamo,
    hasGhostwingBurst: hasGhostwing,
    hasClockworkSiphon,
    hasSilkScarf,
    hasCoreMantle,
    hasCrimsonSoulShard,
    hasSolarAstrolabe,
    hasCathedralRefractor,
    activeRelicRank,
    activeRelicPotencyMult: pot,
    ironcladAwakened: hasIronclad && isAwakened,
    ghostwingAwakened: hasGhostwing && isAwakened,
    aetherDynamoAwakened: hasAetherDynamo && isAwakened,
    tricoreAwakened: hasTriCore && isAwakened,
    dreadnoughtAwakened: hasDreadnought && isAwakened,
    aegisFuseAwakened: hasAegisFuse && isAwakened,
    trenchCoatAwakened: hasTrenchBaffle && isAwakened,
    clockworkSiphonAwakened: hasClockworkSiphon && isAwakened,
    silkScarfAwakened: hasSilkScarf && isAwakened,
    coreMantleAwakened: hasCoreMantle && isAwakened,
    crimsonSoulShardAwakened: hasCrimsonSoulShard && isAwakened,
    solarAstrolabeAwakened: hasSolarAstrolabe && isAwakened,
    cathedralRefractorAwakened: hasCathedralRefractor && isAwakened,
    solarAstrolabeWardDr,
    cathedralRefractorDamageBonus,
    cathedralRefractorArmorShredAdd,
    imprintCadenceMult: Number((1 + Math.min(0.25, impCadenceAdd)).toFixed(4)),
    imprintArmorShredAdd: Number(Math.min(0.6, impArmorShredAdd).toFixed(4)),
    imprintCritMultAdd: Number(Math.min(0.65, impCritMultAdd).toFixed(4)),
    imprintTriggerSpeedMult: Number((1 + Math.min(0.3, impTriggerSpeedAdd)).toFixed(4)),
    imprintBossDamageMult: Number((1 + Math.min(0.32, impBossDamageAdd)).toFixed(4)),
    cellMultipliers,
    cellSynergies,
    activeSynergyCount,
    totalSynergyCubes,
    plainCubeCount,
    slottedCubeCount,
    equippedRelics,
  };
}

// ==================== INTERNAL EFFECTIVE HP & DEFENSE TIER ENGINE ====================
// Note: Used internally by automated balance & regression analysis (not player-facing UI).

export type DefensePowerTier = 'S+' | 'S' | 'A' | 'B' | 'C' | 'D';

export interface DefenseTierMetrics {
  swarmEhp: number;
  heavyEhp: number;
  compositeEhp: number;
  maxSafeHit: number;
  wave1ScoutHitsToDie: number;
  swarmArmorMitPct: number;
  heavyArmorMitPct: number;
  swarmEvadePct: number;
  heavyEvadePct: number;
  swarmTier: DefensePowerTier;
  heavyTier: DefensePowerTier;
  overallTier: DefensePowerTier;
  archetypeRole: 'Swarm Tank' | 'Boss / Heavy Tank' | 'Balanced Defense' | 'Baseline';
}

const DEFENSE_TIER_BANDS = {
  swarm: { sPlus: 5200, s: 2500, a: 1150, b: 650, c: 280 },
  heavy: { sPlus: 3200, s: 1650, a: 860, b: 520, c: 240 },
  composite: { sPlus: 4000, s: 2000, a: 960, b: 580, c: 260 },
} as const;

/**
 * How much harder enemies hit at a level than at Endless Dark D-1. The bands are set for the
 * campaign; without this, the EHP that earns S+ at D-1 would still read S+ at D-50.
 */
function getEndlessDamageGrowth(enemyLevel: number): number {
  return Math.max(1, getEnemyDamageScale(enemyLevel) / getEnemyDamageScale(41));
}

function gradeEhp(
  rawEhp: number,
  bands: { sPlus: number; s: number; a: number; b: number; c: number },
  damageGrowth: number
): DefensePowerTier {
  const ehp = rawEhp / damageGrowth;
  if (ehp >= bands.sPlus) return 'S+';
  if (ehp >= bands.s) return 'S';
  if (ehp >= bands.a) return 'A';
  if (ehp >= bands.b) return 'B';
  if (ehp >= bands.c) return 'C';
  return 'D';
}

function estimateEffectivePools(
  profile: CompiledDefenseProfile,
  windowSec = 12,
  isSwarm = false
): { hullPool: number; shieldPool: number } {
  const hullSustain = profile.hullRegenPerSec * windowSec * 0.75;

  let esSustain = 0;
  if (profile.maxShield > 0 && profile.esRechargeRate > 0) {
    const effectiveDelay = profile.hasAetherDynamo
      ? Math.max(0.6, profile.esRechargeDelay * 0.5)
      : profile.esRechargeDelay;
    const activeRechargeSec = Math.max(0, windowSec - effectiveDelay * 1.9);
    esSustain = Math.min(
      profile.maxShield * 1.35,
      activeRechargeSec * profile.esRechargeRate * 0.48
    );
  }

  // Clockwork Siphon provides modest chance-based sustain in Swarms (25% chance * ~1.1 kills/s)
  const siphonHull = profile.hasClockworkSiphon && isSwarm ? 1 * 0.25 * 10 : 0;
  const siphonEs =
    profile.hasClockworkSiphon && isSwarm && profile.maxShield > 0
      ? Math.max(3, profile.maxShield * 0.03) * 0.25 * 10
      : 0;

  // Brass Aegis Fuse absorbs ~1 overflow burst & gives 1.0s invulnerability pulse when ES exists
  const aegisBonus = profile.hasAegisFuse && profile.maxShield > 0 ? 38 : 0;

  // Ace's Silk Scarf negates 1 hit every 25s (~0.48 hits over 12s)
  const scarfBonus = profile.hasSilkScarf ? 18 : 0;

  // Obsidian Core Mantle erupts a 140px bullet-clearing slag wave after taking a heavy hit (16s CD)
  const coreMantleBonus = profile.hasCoreMantle ? 26 : 0;

  // Crimson Soul-Shard restores 4% Hull & 4% ES on 20% of kills (0.8s ICD)
  const soulShardHull =
    profile.hasCrimsonSoulShard && isSwarm ? profile.maxHull * 0.04 * 0.2 * 8 : 0;
  const soulShardEs =
    profile.hasCrimsonSoulShard && isSwarm && profile.maxShield > 0
      ? profile.maxShield * 0.04 * 0.2 * 8
      : 0;

  return {
    hullPool:
      profile.maxHull +
      hullSustain +
      siphonHull +
      scarfBonus +
      coreMantleBonus +
      soulShardHull,
    shieldPool: profile.maxShield + esSustain + siphonEs + aegisBonus + soulShardEs,
  };
}

function computeMaxSafeHit(profile: CompiledDefenseProfile): number {
  let lo = 1;
  let hi = 2000;
  for (let i = 0; i < 16; i += 1) {
    const mid = (lo + hi) * 0.5;
    const hit = computeShieldAndHullHit(
      profile,
      profile.maxShield,
      mid,
      mid >= HEAVY_HIT_RAW_THRESHOLD,
      true
    );
    const survives =
      profile.hasAegisFuse && profile.maxShield > 0
        ? mid < 1200 && (hit.shieldBroke || hit.hullDamage < profile.maxHull)
        : hit.hullDamage < profile.maxHull;
    if (survives) lo = mid;
    else hi = mid;
  }
  return Math.round(lo);
}

/**
 * Evaluates internal Swarm EHP, Heavy/Boss EHP, Composite EHP, and S+/S/A/B/C/D Defense Tiers
 * against canonical Enemy Level attack profiles.
 * Armor mitigates Hull ONLY; Energy Shield is mitigated by Evasion & heavy-hit relics only.
 */
export function evaluateDefenseMetrics(
  profile: CompiledDefenseProfile,
  referenceEnemyLevel = 1,
  heavyReferenceLevel?: number
): DefenseTierMetrics {
  const swarmAtk = getScaledEnemyAttack('tabby_pellet', referenceEnemyLevel);
  const heavyAtk = getScaledEnemyAttack(
    'boss_heavy',
    heavyReferenceLevel ?? referenceEnemyLevel
  );
  const wave1Scout = getScaledEnemyAttack('tabby_pellet', 1);

  const swarmMit = computeArmorMitigation(profile.armor, swarmAtk.damage, profile.armorCap);
  const heavyMit = computeArmorMitigation(profile.armor, heavyAtk.damage, profile.armorCap);

  const swarmPost = computePostArmorDamage(profile, swarmAtk.damage, false, false);
  const heavyPost = computePostArmorDamage(profile, heavyAtk.damage, true, true);
  const w1Post = computePostArmorDamage(profile, wave1Scout.damage, false, false);

  const swarmEvade = computeEvadeChance(
    profile.evasion,
    swarmAtk.accuracy,
    profile.evasionCap
  );
  const heavyEvade = computeEvadeChance(
    profile.evasion,
    heavyAtk.accuracy,
    profile.evasionCap
  );
  const w1Evade = computeEvadeChance(
    profile.evasion,
    wave1Scout.accuracy,
    profile.evasionCap
  );

  const mobilityFactor = 1 + (profile.moveSpeedMult - 1) * 0.5;

  const swarmPools = estimateEffectivePools(profile, 12, true);
  const heavyPools = estimateEffectivePools(profile, 12, false);

  // Armor applies strictly to Hull; Energy Shield takes unarmored damage (only Evasion & heavyMult apply)
  const swarmHullTakeRatio = (swarmPost / swarmAtk.damage) * (1 - swarmEvade);
  const heavyHullTakeRatio = (heavyPost / heavyAtk.damage) * (1 - heavyEvade);
  const swarmEsTakeRatio = 1 - swarmEvade;
  const heavyEsTakeRatio = profile.heavyHitDamageMult * (1 - heavyEvade);

  const swarmEhp = Math.round(
    (swarmPools.hullPool * mobilityFactor) / Math.max(0.04, swarmHullTakeRatio) +
      (swarmPools.shieldPool * mobilityFactor) / Math.max(0.15, swarmEsTakeRatio)
  );
  const heavyEhp = Math.round(
    (heavyPools.hullPool * mobilityFactor) / Math.max(0.05, heavyHullTakeRatio) +
      (heavyPools.shieldPool * mobilityFactor) / Math.max(0.12, heavyEsTakeRatio)
  );
  const compositeEhp = Math.round(Math.sqrt(swarmEhp * heavyEhp));

  const w1HitsOnEs = profile.maxShield / Math.max(1, wave1Scout.damage);
  const w1HitsOnHull = profile.maxHull / Math.max(1, w1Post);
  const wave1ScoutHitsToDie = Number(
    ((w1HitsOnEs + w1HitsOnHull) / Math.max(0.15, 1 - w1Evade)).toFixed(1)
  );

  const swarmGrowth = getEndlessDamageGrowth(referenceEnemyLevel);
  const heavyGrowth = getEndlessDamageGrowth(heavyReferenceLevel ?? referenceEnemyLevel);
  const swarmTier = gradeEhp(swarmEhp, DEFENSE_TIER_BANDS.swarm, swarmGrowth);
  const heavyTier = gradeEhp(heavyEhp, DEFENSE_TIER_BANDS.heavy, heavyGrowth);
  const overallTier = gradeEhp(compositeEhp, DEFENSE_TIER_BANDS.composite, swarmGrowth);

  const swNorm = swarmEhp / DEFENSE_TIER_BANDS.swarm.a;
  const hvNorm = heavyEhp / DEFENSE_TIER_BANDS.heavy.a;

  let archetypeRole: DefenseTierMetrics['archetypeRole'] = 'Balanced Defense';
  if (profile.slottedCubeCount === 0 && profile.equippedRelics.length === 0) {
    archetypeRole = 'Baseline';
  } else if (swNorm > hvNorm * 1.24) {
    archetypeRole = 'Swarm Tank';
  } else if (hvNorm > swNorm * 1.22) {
    archetypeRole = 'Boss / Heavy Tank';
  }

  return {
    swarmEhp,
    heavyEhp,
    compositeEhp,
    maxSafeHit: computeMaxSafeHit(profile),
    wave1ScoutHitsToDie,
    swarmArmorMitPct: Math.round(swarmMit * 100),
    heavyArmorMitPct: Math.round(heavyMit * 100),
    swarmEvadePct: Math.round(swarmEvade * 100),
    heavyEvadePct: Math.round(heavyEvade * 100),
    swarmTier,
    heavyTier,
    overallTier,
    archetypeRole,
  };
}
