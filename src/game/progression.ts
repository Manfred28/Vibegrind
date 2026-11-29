import { RARITY_META, Rarity } from './types';

export type DropSource = 'regular' | 'elite' | 'boss';
export type RarityRollSource = DropSource | 'boss_bonus';

export type EnemyArchetypeKind =
  | 'tabby_scout'
  | 'calico_bomber'
  | 'siamese_sniper'
  | 'treasure_cat'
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
 * Enemy level (and dropped Item Level) is tied to 5-wave Boss Tiers:
 *   - Initial Campaign (Waves 1–5, through Wave 5 Baron Boss): Lv 1 (iLvl 1 territory)
 *   - Endless Tier 2   (Waves 6–10, through Boss Mk.2):        Lv 2 (iLvl 2 territory)
 *   - Each subsequent Boss defeat raises the tier by +1:       Lv 3 (W11–15), Lv 4 (W16–20), Lv 5 (W21–25)...
 * Every Weapon, Ordnance Module, and Power Cube dropped inherits itemLevel = enemy.level.
 * Elites and Bosses reward better drop rates & rarities within their tier rather than jumping iLvl early.
 */
export function getEnemyLevel(
  wave: number,
  _isElite = false,
  _isBoss = false
): number {
  const safeWave = Math.max(1, Math.floor(wave));
  return Math.floor((safeWave - 1) / 5) + 1;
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
 * Stronger monotonic scaling curve for ordnance Modifiers ("stat sticks") so higher
 * iLvl and rarity drops deliver noticeably meatier primary stats while staying bounded.
 */
export function getModifierPowerScale(itemLevel: number, rarity: Rarity): number {
  return Math.pow(getItemPowerScale(itemLevel, rarity), 0.42);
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
  tabby_scout: 52,
  calico_bomber: 120,
  siamese_sniper: 78,
  treasure_cat: 860, // Fast, chunky loot smuggler escorted by 1–3 Elite bodyguards
  boss_zeppelin: 2400, // Lv 1 (W5 Baron): 2,400 HP; Lv 2 (W10): 4,920 HP; Lv 5 (W25): 42,386 HP
};

/**
 * Harsh per-tier HP escalation (2.05× per Boss Tier / Enemy Level):
 *   - Lv 1 (W1–W5):   1.00×  (tuned for iLvl 1 starter -> Brass/Ace 3–4s kits)
 *   - Lv 2 (W6–W10):  2.05×  (immediately demands post-Campaign upgrades)
 *   - Lv 5 (W21–W25): 17.66× (Tabby 918 HP, Calico 2,119 HP, Boss 42,386 HP — impossible to brute-force with starter kit)
 */
export function getEnemyHpScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  return Math.pow(2.05, lvl - 1);
}

/**
 * Harsh per-tier Damage escalation (1.42× per Level):
 *   - Lv 1 stays fair for dodging on a zero-cube starter hull (7.1 Tabby hits / 2.1 Boss Heavies)
 *   - Lv 3–5 punishes unmitigated hulls severely (1-shots on Lv 5 Heavies/Calicos) while PoE Armor/Evasion/ES grids hold steady
 */
export function getEnemyDamageScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  return Math.pow(1.42, lvl - 1);
}

/**
 * Enemy Accuracy scales at 1.42× per Area Level — matching Damage scaling so
 * a fixed Evasion or Armor rating smoothly loses % effectiveness at higher Area Levels
 * (e.g., 50% at Area Lv 1 -> 41% Lv 2 -> 33% Lv 3 -> 26% Lv 4 -> 20% Lv 5).
 */
export function getEnemyAccuracyScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  return Math.pow(1.42, lvl - 1);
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

/**
 * Normalizes regular/elite per-kill drop chance against Endless wave enemy density.
 * Campaign Waves 1–5 stay at 1.00× (~3–4 drops across the 5-wave act).
 * Endless Waves 6+ spawn 15–24 hostiles per wave (~2× campaign density), so we scale
 * per-kill drop rates down proportionally to prevent loot flooding from Endless W2 onward.
 */
export function getWaveDropDensityScale(waveNum: number): number {
  const w = Math.max(1, Math.floor(waveNum));
  if (w <= 5) return 1.0;
  const estWaveEnemies = Math.min(20, 3 + w * 2);
  // W6 (~15 mobs): 0.56×, W7 (~17 mobs): 0.49×, W8+ (~18–20 mobs): 0.42–0.46×
  const endlessTierDecay = w >= 11 ? 0.88 : 1.0;
  return Number(Math.max(0.36, Math.min(0.62, (8.4 / estWaveEnemies) * endlessTierDecay)).toFixed(3));
}

/**
 * Soft per-wave diminishing returns for non-boss kill drops so long Endless or Hold the Line
 * waves never shower the sky with 5+ random drops. Bosses, Treasure Cat, and clear caches bypass this.
 */
export function getWaveDropDiminishingMult(dropsSoFarThisWave: number, waveNum: number): number {
  if (dropsSoFarThisWave <= 0) return 1.0;
  if (waveNum <= 5) {
    return dropsSoFarThisWave === 1 ? 0.85 : dropsSoFarThisWave === 2 ? 0.45 : 0.2;
  }
  // Tighter Endless soft cap: 1st drop full rate, 2nd drop halved, 3rd+ sharply tapered
  if (dropsSoFarThisWave === 1) return 0.52;
  if (dropsSoFarThisWave === 2) return 0.22;
  return 0.08;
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
