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
  | 'treasure_cat'
  | 'boss_zeppelin'
  | 'boss_arachne';

export const RARITY_ORDER: Rarity[] = ['standard', 'brass', 'ace', 'mythic'];

/**
 * +34% compounding power per Item Level.
 * Paired with uniform ~14% rarity steps (1.00 / 1.14 / 1.30 / 1.48):
 *   iLvl (L+1) Tier R is strictly stronger than iLvl L Tier R (+34%)
 *   AND clearly stronger than iLvl L Tier (R+1) (+17.5%), ensuring higher-iLvl upgrades
 *   decisively outpace obsolete low-iLvl gear as Acts escalate.
 */
export const ITEM_LEVEL_STEP = 1.34;

/**
 * Enemy level (and dropped Item Level) is tied to Campaign Acts (or 5-wave Endless Tiers):
 *   - Act 1: Area Lv 1 (early game onboarding)
 *   - Act 2: Area Lv 2 (early-mid transition)
 *   - Act 3+: Area Lv 3+ (demands active gearing up; weapons strictly capped at monster level)
 */
export function getEnemyLevel(
  wave: number,
  _isElite = false,
  _isBoss = false
): number {
  const safeWave = Math.max(1, Math.floor(wave));
  return Math.floor((safeWave - 1) / 5) + 1;
}

/** Flat compounding Item Level multiplier: 1.34^(iLvl - 1). */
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
 * Preserves `iLvl (L+1) Tier R > iLvl L Tier (R+1)` on every item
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
  tabby_scout: 74,
  calico_bomber: 158,
  siamese_sniper: 104,
  spider_skitter: 80,
  spider_weaver: 150,
  spider_fang: 110,
  treasure_cat: 980, // Fast, chunky loot smuggler escorted by 1–3 Elite bodyguards
  boss_zeppelin: 3600, // Upgraded Act 1 finale Baron von Whiskers
  boss_arachne: 3950, // Act 2 finale Crystal Spidercat Matriarch
};

/**
 * Campaign per-Act HP escalation (2.35× per Area Level):
 * Acts 1–2 remain forgiving early game, while Act 3+ (5.52× HP) punishes leftover iLvl 1 builds
 * so players must actively upgrade Weapons, Ordnance Modules, and Power Cubes.
 */
export function getEnemyHpScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  return Math.pow(2.35, lvl - 1);
}

/**
 * Per-Act Damage escalation (1.62× per Area Level).
 */
export function getEnemyDamageScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  return Math.pow(1.62, lvl - 1);
}

/**
 * Enemy Accuracy scales at 1.62× per Area Level — matching Damage scaling so
 * a fixed Evasion or Armor rating loses effectiveness meaningfully in higher Acts.
 */
export function getEnemyAccuracyScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  return Math.pow(1.62, lvl - 1);
}

export function getCanonicalEnemyHp(
  kind: EnemyArchetypeKind,
  enemyLevel: number,
  isElite = false,
  isMiniboss = false
): number {
  const base = ENEMY_BASE_HP[kind];
  const scale = getEnemyHpScale(enemyLevel);
  const isActBoss = kind === 'boss_zeppelin' || kind === 'boss_arachne';
  if (isMiniboss && !isActBoss) {
    // Substantially beefy Miniboss duels (~11.5× mob HP, floored at 950 base HP at Lv 1)
    return Math.round(Math.max(base * 11.5, 950) * scale);
  }
  const eliteMult = isElite && !isActBoss ? 2.15 : 1.0;
  return Math.round(base * scale * eliteMult);
}

// ==================== TIGHTENED LOOT ECONOMY (~1–2 DROPS / STAGE) ====================

export const ENEMY_DROP_RATES = {
  tabby_scout: 0.018,
  siamese_sniper: 0.022,
  calico_bomber: 0.024,
  spider_skitter: 0.02,
  spider_weaver: 0.024,
  spider_fang: 0.022,
  elite: 0.12,
  miniboss_primary: 1.0,
  boss_primary: 1.0,
  boss_bonus: 0.25,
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
 * ~0.4–0.85 random drops + 1.0 guaranteed Miniboss/Boss spoil = ~1.4–1.9 total drops/stage.
 * Minibosses, Act Bosses, Treasure Cat, and event clear caches bypass this soft cap.
 */
export function getStageDropDiminishingMult(dropsSoFarThisStage: number): number {
  if (dropsSoFarThisStage <= 0) return 1.0;
  if (dropsSoFarThisStage === 1) return 0.35;
  return 0.08;
}

/**
 * Legacy helper retained for balance telemetry compatibility; delegates to per-stage tapering.
 */
export function getWaveDropDiminishingMult(dropsSoFar: number, _waveNum = 1): number {
  return getStageDropDiminishingMult(dropsSoFar);
}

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
    ace: 16,
    mythic: 2,
  },
  boss: {
    standard: 0,
    brass: 26,
    ace: 62,
    mythic: 12,
  },
  boss_bonus: {
    standard: 15,
    brass: 55,
    ace: 26,
    mythic: 4,
  },
};

export function rollRarityForSource(
  source: RarityRollSource,
  minRarity?: Rarity,
  luckBoost = 0
): Rarity {
  const baseWeights = SOURCE_RARITY_WEIGHTS[source];
  const luck = Math.max(0, Math.min(1, luckBoost));

  // Optional modifier luck shifts a fraction of Standard weight upward into Brass/Ace
  const shiftedStandard = baseWeights.standard * luck;
  const weights: Record<Rarity, number> = {
    standard: baseWeights.standard - shiftedStandard,
    brass: baseWeights.brass + shiftedStandard * 0.72,
    ace: baseWeights.ace + shiftedStandard * 0.25 + (source === 'elite' ? luck * 6 : 0),
    mythic: baseWeights.mythic + shiftedStandard * 0.03 + (source === 'elite' ? luck * 2 : 0),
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
    const minIdx = RARITY_ORDER.indexOf(minRarity);
    const curIdx = RARITY_ORDER.indexOf(picked);
    if (curIdx < minIdx) return minRarity;
  }

  return picked;
}
