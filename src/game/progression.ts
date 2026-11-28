import { RARITY_META, Rarity } from './types';

export type DropSource = 'regular' | 'elite' | 'boss';
export type RarityRollSource = DropSource | 'boss_bonus';

export type EnemyArchetypeKind =
  | 'tabby_scout'
  | 'calico_bomber'
  | 'siamese_sniper'
  | 'boss_zeppelin';

export const RARITY_ORDER: Rarity[] = ['standard', 'brass', 'ace', 'mythic'];

/**
 * +20% compounding power per Item Level.
 * Paired with uniform ~14% rarity steps (1.00 / 1.14 / 1.30 / 1.48):
 *   iLvl (L+1) Tier R is strictly stronger than iLvl L Tier R (+20%)
 *   AND slightly stronger than iLvl L Tier (R+1) (+5.2% to +5.4%).
 */
export const ITEM_LEVEL_STEP = 1.2;

/**
 * Enemy level is directly tied to wave progression:
 *   - Regular squadron enemy: Wave N -> Lv N
 *   - Elite Ace enemy:        Wave N -> Lv N + 1
 *   - Boss Dreadnought:       Wave N -> Lv N + 2 (e.g., Wave 5 Baron = Lv 7)
 * Every Weapon, Ordnance Module, and Power Cube dropped inherits itemLevel = enemy.level.
 */
export function getEnemyLevel(
  wave: number,
  isElite = false,
  isBoss = false
): number {
  const base = Math.max(1, Math.floor(wave));
  if (isBoss) return base + 2;
  if (isElite) return base + 1;
  return base;
}

/** Flat compounding Item Level multiplier: 1.20^(iLvl - 1). */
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
 * (Weapon chassis damageMult, Modifiers, Multicasts, Triggers).
 * Preserves `iLvl (L+1) Tier R > iLvl L Tier (R+1)` on every item
 * while preventing exponential runaway across stacked 5–8 slot chains.
 */
export function getSoftPowerScale(itemLevel: number, rarity: Rarity): number {
  return Math.pow(getItemPowerScale(itemLevel, rarity), 0.25);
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
  tabby_scout: 46,
  calico_bomber: 102,
  siamese_sniper: 66,
  boss_zeppelin: 720, // Wave 5 (Lv 7): 2,747 HP; Wave 10 Endless Placeholder (Lv 12): 33,590 HP
};

export function getEnemyHpScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  // Campaign Waves 1-5 (Lv 1-7): smooth +25%/Lv; Endless Escalation (Lv 8+): steeper +65%/Lv to challenge 6-8 slot builds
  const campaignLevels = Math.min(lvl - 1, 6);
  const endlessLevels = Math.max(0, lvl - 7);
  return Math.pow(1.25, campaignLevels) * Math.pow(1.65, endlessLevels);
}

export function getEnemyDamageScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  return Math.pow(1.18, lvl - 1);
}

export function getEnemyAccuracyScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  return Math.pow(1.18, lvl - 1);
}

export function getCanonicalEnemyHp(
  kind: EnemyArchetypeKind,
  enemyLevel: number,
  isElite = false
): number {
  const base = ENEMY_BASE_HP[kind];
  const scale = getEnemyHpScale(enemyLevel);
  const eliteMult = isElite && kind !== 'boss_zeppelin' ? 2.0 : 1.0;
  return Math.round(base * scale * eliteMult);
}

// ==================== TIGHTENED LOOT ECONOMY ====================

/**
 * Tightened physical drop chances per defeated enemy.
 * Across Waves 1–4 (~29 regular mobs + 3 elites) + Wave 5 Boss:
 *   - Regular mobs: ~1.5 drops total (mostly Standard/Brass, 0% Legendary)
 *   - Elites:       ~0.75 drops total (+1 iLvl, mostly Brass/Ace)
 *   - Boss:         1 guaranteed primary drop (+2 iLvl, 74% Ace/Legendary!)
 *                   + 35% chance for 2nd bonus drop (~1.35 gear drops) + 8% Relic
 */
export const ENEMY_DROP_RATES = {
  tabby_scout: 0.045,
  siamese_sniper: 0.055,
  calico_bomber: 0.06,
  elite: 0.25,
  boss_primary: 1.0,
  boss_bonus: 0.35,
} as const;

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
  minRarity?: Rarity
): Rarity {
  const weights = SOURCE_RARITY_WEIGHTS[source];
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
