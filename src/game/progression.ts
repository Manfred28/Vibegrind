import { RARITY_META, Rarity } from './types';

export type DropSource = 'regular' | 'elite' | 'boss';
export type RarityRollSource = DropSource | 'boss_bonus';

export type EnemyArchetypeKind =
  | 'tabby_scout'
  | 'calico_bomber'
  | 'siamese_sniper'
  | 'spider_skitter'
  | 'spider_weaver'
  | 'spider_fang'
  | 'magma_lynx'
  | 'magma_tortie'
  | 'magma_caracal'
  | 'hell_imp'
  | 'hell_gargoyle'
  | 'hell_warlock'
  | 'treasure_cat'
  | 'boss_zeppelin'
  | 'boss_arachne'
  | 'boss_ignis'
  | 'boss_purrdition';

export const RARITY_ORDER: Rarity[] = ['standard', 'brass', 'ace', 'mythic'];

export const LEVELS_PER_ACT = 10;
export const STAGE_LEVEL_OFFSETS = [1, 4, 7, 10] as const;

/**
 * Returns the fixed stepped Area Level for a Campaign stage:
 *   Act 1 -> Lv 1, 4, 7, 10
 *   Act 2 -> Lv 11, 14, 17, 20
 *   Act 3 -> Lv 21, 24, 27, 30
 *   Act N -> (N - 1) * 10 + [1, 4, 7, 10]
 */
export function getStageAreaLevel(
  actNumber: number,
  stageIndex: 1 | 2 | 3 | 4
): number {
  const act = Math.max(1, Math.floor(actNumber));
  return (act - 1) * LEVELS_PER_ACT + STAGE_LEVEL_OFFSETS[stageIndex - 1];
}

export function getActLevelRange(actNumber: number): { min: number; max: number } {
  const act = Math.max(1, Math.floor(actNumber));
  return {
    min: (act - 1) * LEVELS_PER_ACT + 1,
    max: act * LEVELS_PER_ACT,
  };
}

/**
 * +2.8% compounding power per Item Level (~+32% per 10 levels / full Act).
 * Paired with exciting ~24% rarity steps (1.00 / 1.24 / 1.54 / 1.92):
 *   - Every +1 iLvl is strictly stronger within the same Rarity (+2.8%)
 *   - +1 Rarity (~+24%) equals ~8 item levels (so +8 iLvl beats +1 Rarity), meaning an
 *     iLvl 15 Ace-Grade (Rare) beats an iLvl 25 Standard (White) by ~17%, while next-Act
 *     iLvl 25 Brass-Forged still edges out last-Act iLvl 15 Ace for healthy Act-to-Act churn!
 */
export const ITEM_LEVEL_STEP = 1.028;

const ENDLESS_WAVE_LEVEL_OFFSETS = [1, 3, 5, 7, 10] as const;

/**
 * Enemy level (and dropped Item Level) mapped onto the 10-levels-per-Act ladder:
 *   - Waves 1–5 (Act 1 / Tier 1): Lv 1, 3, 5, 7, 10 (Baron at Lv 10)
 *   - Waves 6–10 (Act 2 / Tier 2): Lv 11, 13, 15, 17, 20 (Boss 2 at Lv 20)
 *   - Waves 11–15 (Act 3 / Tier 3): Lv 21, 23, 25, 27, 30 (Boss 3 at Lv 30)
 */
export function getEnemyLevel(
  wave: number,
  _isElite = false,
  _isBoss = false
): number {
  const safeWave = Math.max(1, Math.floor(wave));
  const tier = Math.floor((safeWave - 1) / 5);
  const offset = ENDLESS_WAVE_LEVEL_OFFSETS[(safeWave - 1) % 5];
  return tier * LEVELS_PER_ACT + offset;
}

/** Flat compounding Item Level multiplier: 1.028^(iLvl - 1) (~1.318× per 10 levels). */
export function getItemLevelScale(itemLevel: number): number {
  const lvl = Math.max(1, Math.floor(itemLevel));
  return Math.pow(ITEM_LEVEL_STEP, lvl - 1);
}

/**
 * Unified Item Power Scale combining Item Level and Rarity.
 * Used directly for flat-stat items (Projectile baseDamage, Power Cube stats).
 */
export function getItemPowerScale(itemLevel: number, rarity: Rarity): number {
  return getItemLevelScale(itemLevel) * RARITY_META[rarity].statScale;
}

/**
 * Strictly monotonic sub-linear curve for multiplicative slots
 * (Weapon chassis damageMult, Multicasts, Triggers).
 * Preserves `iLvl (L+8) Tier R > iLvl L Tier (R+1)` and `iLvl (L+1) > iLvl L`
 * while preventing exponential runaway across stacked 5–8 slot chains.
 */
export function getSoftPowerScale(itemLevel: number, rarity: Rarity): number {
  return Math.pow(getItemPowerScale(itemLevel, rarity), 0.3);
}

/**
 * Stronger monotonic scaling curve for ordnance Modifiers ("stat sticks") so higher
 * iLvl and rarity drops deliver noticeably meatier primary stats while staying bounded.
 */
export function getModifierPowerScale(itemLevel: number, rarity: Rarity): number {
  return Math.pow(getItemPowerScale(itemLevel, rarity), 0.46);
}

/**
 * Strictly decreasing cycle-time multiplier for Weapon chassis & Trigger overhead.
 * Floored cleanly at 0.72x so high-iLvl chains stay crisp and readable at 60fps.
 */
export function getCooldownPowerScale(itemLevel: number, rarity: Rarity): number {
  return Math.max(0.72, Math.pow(getItemPowerScale(itemLevel, rarity), -0.09));
}

// ==================== LEVEL-DRIVEN ENEMY SCALING ====================

export const ENEMY_BASE_HP: Record<EnemyArchetypeKind, number> = {
  tabby_scout: 62,
  calico_bomber: 118,
  siamese_sniper: 80,
  spider_skitter: 66,
  spider_weaver: 122,
  spider_fang: 86,
  magma_lynx: 70,
  magma_tortie: 142,
  magma_caracal: 90,
  hell_imp: 74,
  hell_gargoyle: 136,
  hell_warlock: 96,
  treasure_cat: 646, // Fast, chunky loot smuggler escorted by 1–3 Elite bodyguards (debuts Act 2 Lv 11+)
  boss_zeppelin: 1480, // Calibrated for Lv 10 Act 1 finale (~3,156 HP at 1-4)
  boss_arachne: 1750, // Calibrated for Lv 20 Act 2 finale (~8,667 HP at 2-4)
  boss_ignis: 1920, // Calibrated for Lv 30 Act 3 finale (~22,045 HP at 3-4)
  boss_purrdition: 2450, // Calibrated for Lv 40 Act 4 finale (~65,300 HP at 4-4)
};

/**
 * Continuous per-level HP escalation (2.32× per 10 levels / ~+8.8% per single level):
 * Stages ramp smoothly inside each Act (1-1 Lv 1 = 1.00× -> 1-4 Lv 10 = 2.13×),
 * while Act 3 (Lv 21–30, 5.38×–11.48× HP) decisively punishes leftover iLvl 1 builds.
 */
export function getEnemyHpScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  return Math.pow(2.32, (lvl - 1) / LEVELS_PER_ACT);
}

/**
 * Continuous per-level Damage escalation (1.58× per 10 levels / ~+4.7% per single level).
 */
export function getEnemyDamageScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  return Math.pow(1.58, (lvl - 1) / LEVELS_PER_ACT);
}

/**
 * Enemy Accuracy scales at 1.58× per 10 levels — matching Damage scaling so
 * a fixed Evasion or Armor rating loses effectiveness smoothly as Area Level rises.
 */
export function getEnemyAccuracyScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  return Math.pow(1.58, (lvl - 1) / LEVELS_PER_ACT);
}

export function getCanonicalEnemyHp(
  kind: EnemyArchetypeKind,
  enemyLevel: number,
  isElite = false,
  isMiniboss = false
): number {
  let base = ENEMY_BASE_HP[kind];
  const scale = getEnemyHpScale(enemyLevel);
  const isActBoss =
    kind === 'boss_zeppelin' ||
    kind === 'boss_arachne' ||
    kind === 'boss_ignis' ||
    kind === 'boss_purrdition';
  // Act 5+ (Mk.2 looped biomes, Lv 41+): lift earlier-Act base HP to Act 4 parity so
  // crossing from 4-4 into 5-1 escalates smoothly instead of dipping to Act 1 base HP.
  if (enemyLevel >= 41) {
    if (isActBoss) {
      base = Math.max(base, 2350);
    } else if (kind === 'tabby_scout' || kind === 'spider_skitter' || kind === 'magma_lynx') {
      base = Math.max(base, 76);
    } else if (kind === 'calico_bomber' || kind === 'spider_weaver' || kind === 'magma_tortie') {
      base = Math.max(base, 138);
    } else if (kind === 'siamese_sniper' || kind === 'spider_fang' || kind === 'magma_caracal') {
      base = Math.max(base, 98);
    }
  }
  if (isMiniboss && !isActBoss) {
    // Substantially beefy Miniboss duels (~8.2× mob HP, floored at 660 base HP at Lv 1)
    return Math.round(Math.max(base * 8.2, 660) * scale);
  }
  const eliteMult = isElite && !isActBoss ? 2.15 : 1.0;
  return Math.round(base * scale * eliteMult);
}

// ==================== LOOT ECONOMY (~1.9–2.3 DROPS / STAGE) & INTRA-ACT ILVL VARIANCE ====================

export const ENEMY_DROP_RATES = {
  tabby_scout: 0.023,
  siamese_sniper: 0.027,
  calico_bomber: 0.029,
  spider_skitter: 0.025,
  spider_weaver: 0.029,
  spider_fang: 0.027,
  magma_lynx: 0.025,
  magma_tortie: 0.029,
  magma_caracal: 0.027,
  hell_imp: 0.025,
  hell_gargoyle: 0.029,
  hell_warlock: 0.027,
  elite: 0.145,
  miniboss_primary: 1.0,
  boss_primary: 1.0,
  boss_bonus: 0.32,
} as const;

/**
 * Normalizes regular/elite per-kill drop chance against Endless wave enemy density.
 * Campaign stages (waves 1–4) stay at 1.00×; higher-density Endless waves taper proportionally.
 */
export function getWaveDropDensityScale(waveNum: number): number {
  const w = Math.max(1, Math.floor(waveNum));
  if (w <= 5) return 1.0;
  const estWaveEnemies = Math.min(20, 3 + w * 2);
  const endlessTierDecay = w >= 11 ? 0.88 : 1.0;
  return Number(Math.max(0.36, Math.min(0.62, (8.4 / estWaveEnemies) * endlessTierDecay)).toFixed(3));
}

/**
 * Per-stage diminishing returns for non-finale kill drops so a typical stage yields
 * ~0.8–1.2 random drops + 1.0 guaranteed Miniboss/Boss spoil = ~1.9–2.3 total drops/stage.
 * Minibosses, Act Bosses, Treasure Cat, and event clear caches bypass this soft cap.
 */
export function getStageDropDiminishingMult(dropsSoFarThisStage: number): number {
  if (dropsSoFarThisStage <= 0) return 1.0;
  if (dropsSoFarThisStage === 1) return 0.44;
  return 0.14;
}

export const ACT_BOSS_CHASE_CHANCE = 0.45;
export const ACT_BOSS_CHASE_MIN_BONUS = 5;
export const ACT_BOSS_CHASE_MAX_BONUS = 9;

/**
 * Rolls an Item Level with intra-Act variance inside the Act's 10-level band,
 * with later stages (stageIndex 1 → 4) and tougher sources (regular → elite → boss)
 * leaning progressively toward higher levels in the Act.
 *
 * STRICT INVARIANT: Weapons NEVER exceed the stage's areaLevel (monster level cap),
 * rolling across `[max(actMin, areaLevel - 2), areaLevel]` weighted toward areaLevel.
 * Modules and Power Cubes vary across `[max(actMin, areaLevel - 2), min(actMax, areaLevel + 2)]`.
 * On Act Boss kills (`allowBossChaseAboveAct = true`), Modules and Power Cubes have a 45%
 * chase chance to roll in the upper half of the NEXT Act (`[areaLevel + 5, areaLevel + 9]`,
 * e.g. iLvl 15–19 from the Lv 10 Act 1 Boss).
 */
export function rollStageDropItemLevel(
  actNumber: number,
  stageIndex: 1 | 2 | 3 | 4,
  areaLevel: number,
  kind: 'weapon' | 'module' | 'cube' | 'relic',
  source: RarityRollSource = 'regular',
  allowBossChaseAboveAct = false
): number {
  const safeArea = Math.max(1, Math.floor(areaLevel));
  if (kind === 'relic') return safeArea;

  const { min: actMin, max: actMax } = getActLevelRange(actNumber);
  // Higher stage index & tougher enemies push the triangular roll closer to the upper bound
  const stageSkew = (stageIndex - 1) * 0.18; // 0.00, 0.18, 0.36, 0.54
  const sourceSkew =
    source === 'boss' ? 0.42 : source === 'boss_bonus' ? 0.3 : source === 'elite' ? 0.22 : 0;

  if (kind === 'weapon') {
    const low = Math.max(actMin, safeArea - 2);
    const high = safeArea;
    if (low >= high) return high;
    // Skewed roll inside [low..high], strongly leaning toward areaLevel on later stages / elites / bosses
    const u = Math.min(1, Math.pow(Math.random(), Math.max(0.32, 0.92 - stageSkew * 0.5 - sourceSkew * 0.55)));
    return Math.max(low, Math.min(high, Math.round(low + u * (high - low))));
  }

  // Act Boss finale chase: 45% chance for next-Act upper-band chase iLvl (+5..+9, e.g. 15–19 for A1 Boss)
  if (allowBossChaseAboveAct) {
    if (Math.random() < ACT_BOSS_CHASE_CHANCE) {
      const chaseLow = safeArea + ACT_BOSS_CHASE_MIN_BONUS;
      const chaseHigh = safeArea + ACT_BOSS_CHASE_MAX_BONUS;
      return chaseLow + Math.floor(Math.random() * (chaseHigh - chaseLow + 1));
    }
    const baseLow = Math.max(actMin, safeArea - 1);
    return baseLow + Math.floor(Math.random() * (safeArea - baseLow + 1));
  }

  // Modules & Power Cubes: intra-Act variance around areaLevel
  const low = Math.max(actMin, safeArea - (source === 'boss' ? 1 : 2));
  const high = Math.min(actMax, safeArea + 2);
  if (low >= high) return high;

  // Center-weighted triangular distribution shifted upward by stage progression & source tier
  const tri = (Math.random() + Math.random()) * 0.5; // 0..1 peaking at 0.5
  const shifted = Math.max(0, Math.min(1, tri + (stageSkew - 0.16) * 0.35 + sourceSkew * 0.32));
  return Math.max(low, Math.min(high, Math.round(low + shifted * (high - low))));
}

/**
 * Legacy helper retained for balance telemetry compatibility; delegates to per-stage tapering.
 */
export function getWaveDropDiminishingMult(dropsSoFar: number, _waveNum = 1): number {
  return getStageDropDiminishingMult(dropsSoFar);
}

// Legendary (mythic) tier is tabled to BACKLOG.md until unique tailored effects are built.
// Natural drops currently cap at Ace-Grade ('ace').
export const SOURCE_RARITY_WEIGHTS: Record<RarityRollSource, Record<Rarity, number>> = {
  regular: {
    standard: 78,
    brass: 20,
    ace: 2,
    mythic: 0,
  },
  elite: {
    standard: 28,
    brass: 54,
    ace: 18,
    mythic: 0,
  },
  boss: {
    standard: 0,
    brass: 28,
    ace: 72,
    mythic: 0,
  },
  boss_bonus: {
    standard: 15,
    brass: 57,
    ace: 28,
    mythic: 0,
  },
};

export function rollRarityForSource(
  source: RarityRollSource,
  minRarity?: Rarity,
  luckBoost = 0
): Rarity {
  const baseWeights = SOURCE_RARITY_WEIGHTS[source];
  const luck = Math.max(0, Math.min(1, luckBoost));

  // Optional modifier luck shifts a fraction of Standard weight upward into Brass/Ace (mythic tabled)
  const shiftedStandard = baseWeights.standard * luck;
  const weights: Record<Rarity, number> = {
    standard: baseWeights.standard - shiftedStandard,
    brass: baseWeights.brass + shiftedStandard * 0.72,
    ace: baseWeights.ace + shiftedStandard * 0.28 + (source === 'elite' ? luck * 8 : 0),
    mythic: 0,
  };

  const total =
    weights.standard + weights.brass + weights.ace + weights.mythic;
  let r = Math.random() * total;
  let picked: Rarity = 'standard';

  for (const rarity of RARITY_ORDER) {
    r -= weights[rarity];
    if (r <= 0) {
      picked = rarity;
      break;
    }
  }

  if (minRarity) {
    // Clamp natural minRarity ceiling to 'ace' while Legendary tier is tabled
    const effectiveMin: Rarity = minRarity === 'mythic' ? 'ace' : minRarity;
    const minIdx = RARITY_ORDER.indexOf(effectiveMin);
    const curIdx = RARITY_ORDER.indexOf(picked);
    if (curIdx < minIdx) return effectiveMin;
  }

  return picked;
}
