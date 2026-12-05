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
  | 'void_sphynx'
  | 'void_maine_coon'
  | 'void_tuxedo'
  | 'treasure_cat'
  | 'boss_zeppelin'
  | 'boss_arachne'
  | 'boss_ignis'
  | 'boss_purrdition'
  | 'boss_nyx_void';

export const RARITY_ORDER: Rarity[] = ['standard', 'brass', 'ace', 'warden', 'mythic'];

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
/** Gentler endgame iLvl slope above Lv 40 (+1.6% per iLvl, ~+17.2% per 10 levels) across Endless Dark Lv 41–90. */
export const ITEM_LEVEL_STEP_ENDLESS = 1.016;
export const ENDLESS_DARK_LEVEL_FLOOR = 41;
export const ENDLESS_DARK_LEVEL_CAP = 90;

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

/**
 * Flat compounding Item Level multiplier:
 *   - Lv 1–40 (Campaign Acts 1–4): 1.028^(iLvl - 1) (~1.318× per 10 levels) — untouched.
 *   - Lv 41–90 (The Endless Dark): gentler +1.6%/Lv slope (~1.172× per 10 levels) so 50 stages scale cleanly.
 */
export function getItemLevelScale(itemLevel: number): number {
  const lvl = Math.max(1, Math.floor(itemLevel));
  if (lvl <= 40) {
    return Math.pow(ITEM_LEVEL_STEP, lvl - 1);
  }
  return Math.pow(ITEM_LEVEL_STEP, 39) * Math.pow(ITEM_LEVEL_STEP_ENDLESS, lvl - 40);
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
  void_sphynx: 80,
  void_maine_coon: 152,
  void_tuxedo: 106,
  treasure_cat: 520, // Gilded Baron slow heavy cargo barge (catch-up Bazaar encounter, debuts Act 2 Lv 11+)
  boss_zeppelin: 1480, // Calibrated for Lv 10 Act 1 finale (~3,156 HP at 1-4)
  boss_arachne: 1750, // Calibrated for Lv 20 Act 2 finale (~8,667 HP at 2-4)
  boss_ignis: 1920, // Calibrated for Lv 30 Act 3 finale (~22,045 HP at 3-4)
  boss_purrdition: 2100, // Calibrated for Lv 40 Act 4 finale (~56,000 HP at 4-4)
  boss_nyx_void: 2260, // Arch-Baroness Nyx (scales smoothly across Dark Stages 10, 20, 30, 40, 50)
};

/**
 * Continuous per-level HP escalation:
 *   - Lv 1–40 (Campaign Acts 1–4): 2.32× per 10 levels (~+8.8%/Lv) — untouched.
 *   - Lv 41–90 (The Endless Dark): gentler 1.52× per 10 levels (~+4.3%/Lv).
 */
export function getEnemyHpScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  if (lvl <= 40) {
    return Math.pow(2.32, (lvl - 1) / LEVELS_PER_ACT);
  }
  return Math.pow(2.32, 39 / LEVELS_PER_ACT) * Math.pow(1.52, (lvl - 40) / LEVELS_PER_ACT);
}

/**
 * Continuous per-level Damage escalation:
 *   - Lv 1–40: 1.58× per 10 levels (~+4.7%/Lv) — untouched.
 *   - Lv 41–90: gentler 1.24× per 10 levels (~+2.2%/Lv).
 */
export function getEnemyDamageScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  if (lvl <= 40) {
    return Math.pow(1.58, (lvl - 1) / LEVELS_PER_ACT);
  }
  return Math.pow(1.58, 39 / LEVELS_PER_ACT) * Math.pow(1.24, (lvl - 40) / LEVELS_PER_ACT);
}

/**
 * Enemy Accuracy scales in lockstep with Enemy Damage:
 *   - Lv 1–40: 1.58× per 10 levels — untouched.
 *   - Lv 41–90: gentler 1.24× per 10 levels.
 */
export function getEnemyAccuracyScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  if (lvl <= 40) {
    return Math.pow(1.58, (lvl - 1) / LEVELS_PER_ACT);
  }
  return Math.pow(1.58, 39 / LEVELS_PER_ACT) * Math.pow(1.24, (lvl - 40) / LEVELS_PER_ACT);
}

export function getCanonicalEnemyHp(
  kind: EnemyArchetypeKind,
  enemyLevel: number,
  isElite = false,
  isMiniboss = false,
  isTier2 = false
): number {
  let base = ENEMY_BASE_HP[kind];
  const scale = getEnemyHpScale(enemyLevel);
  const isActBoss =
    kind === 'boss_zeppelin' ||
    kind === 'boss_arachne' ||
    kind === 'boss_ignis' ||
    kind === 'boss_purrdition' ||
    kind === 'boss_nyx_void';
  // Lv 41+ (The Endless Dark): lift earlier-Act base HP to Act 4 / Void parity so
  // returning T2 Act 1–4 mobs escalate smoothly instead of dipping to Act 1 base HP.
  if (enemyLevel >= 41) {
    if (isActBoss) {
      base = Math.max(base, 2150);
    } else if (
      kind === 'tabby_scout' ||
      kind === 'spider_skitter' ||
      kind === 'magma_lynx' ||
      kind === 'hell_imp'
    ) {
      base = Math.max(base, 78);
    } else if (
      kind === 'calico_bomber' ||
      kind === 'spider_weaver' ||
      kind === 'magma_tortie' ||
      kind === 'hell_gargoyle'
    ) {
      base = Math.max(base, 144);
    } else if (
      kind === 'siamese_sniper' ||
      kind === 'spider_fang' ||
      kind === 'magma_caracal' ||
      kind === 'hell_warlock'
    ) {
      base = Math.max(base, 100);
    }
  }
  const tier2Mult = isTier2 && !isActBoss ? 1.12 : 1.0;
  if (isMiniboss && !isActBoss) {
    // Substantially beefy Miniboss duels (~8.2× mob HP, floored at 660 base HP at Lv 1)
    return Math.round(Math.max(base * 8.2, 660) * scale * tier2Mult);
  }
  const eliteMult = isElite && !isActBoss ? 2.15 : 1.0;
  return Math.round(base * scale * eliteMult * tier2Mult);
}

// ==================== LOOT ECONOMY (~1.9–2.3 DROPS / STAGE) & INTRA-ACT ILVL VARIANCE ====================

export const ENEMY_DROP_RATES = {
  tabby_scout: 0.028,
  siamese_sniper: 0.032,
  calico_bomber: 0.035,
  spider_skitter: 0.03,
  spider_weaver: 0.035,
  spider_fang: 0.032,
  magma_lynx: 0.03,
  magma_tortie: 0.035,
  magma_caracal: 0.032,
  hell_imp: 0.03,
  hell_gargoyle: 0.035,
  hell_warlock: 0.032,
  void_sphynx: 0.032,
  void_maine_coon: 0.038,
  void_tuxedo: 0.034,
  elite: 0.17,
  miniboss_primary: 1.0,
  boss_primary: 1.0,
  boss_bonus: 0.36,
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
 * CAMPAIGN ACTS 1–4 INVARIANT: Weapons NEVER exceed the stage's areaLevel (monster level cap),
 * rolling across `[max(actMin, areaLevel - 2), areaLevel]` weighted toward areaLevel.
 * ENDLESS DARK (Lv 41–90): Weapons, Modules, and Power Cubes can roll slightly below and slightly
 * above the current map (`[max(41, areaLevel - 2), min(90, areaLevel + 2)]`), with Nyx Boss finale
 * spoils retaining a 45% chase chance for `+3..+6` iLvl (capped at 90).
 */
export const ENDLESS_BOSS_CHASE_MIN_BONUS = 3;
export const ENDLESS_BOSS_CHASE_MAX_BONUS = 6;

export function rollStageDropItemLevel(
  actNumber: number,
  stageIndex: 1 | 2 | 3 | 4,
  areaLevel: number,
  kind: 'weapon' | 'module' | 'cube' | 'relic',
  source: RarityRollSource = 'regular',
  allowBossChaseAboveAct = false,
  isEndlessDark = false
): number {
  const safeArea = Math.max(1, Math.floor(areaLevel));
  if (kind === 'relic') return safeArea;

  const { min: actMin, max: actMax } = isEndlessDark
    ? { min: ENDLESS_DARK_LEVEL_FLOOR, max: ENDLESS_DARK_LEVEL_CAP }
    : getActLevelRange(actNumber);
  // Higher stage index & tougher enemies push the triangular roll closer to the upper bound
  const stageSkew = (stageIndex - 1) * 0.18; // 0.00, 0.18, 0.36, 0.54
  const sourceSkew =
    source === 'boss' ? 0.42 : source === 'boss_bonus' ? 0.3 : source === 'elite' ? 0.22 : 0;

  if (kind === 'weapon') {
    if (isEndlessDark) {
      const low = Math.max(ENDLESS_DARK_LEVEL_FLOOR, safeArea - 2);
      const high = Math.min(ENDLESS_DARK_LEVEL_CAP, safeArea + 2);
      if (low >= high) return high;
      const tri = (Math.random() + Math.random()) * 0.5;
      const shifted = Math.max(0, Math.min(1, tri + (stageSkew - 0.14) * 0.3 + sourceSkew * 0.32));
      return Math.max(low, Math.min(high, Math.round(low + shifted * (high - low))));
    }
    const low = Math.max(actMin, safeArea - 2);
    const high = safeArea;
    if (low >= high) return high;
    // Skewed roll inside [low..high], strongly leaning toward areaLevel on later stages / elites / bosses
    const u = Math.min(1, Math.pow(Math.random(), Math.max(0.32, 0.92 - stageSkew * 0.5 - sourceSkew * 0.55)));
    return Math.max(low, Math.min(high, Math.round(low + u * (high - low))));
  }

  // Boss finale chase:
  //   - Campaign Acts 1–4: 45% chance for next-Act upper-band chase iLvl (+5..+9)
  //   - Endless Dark Stages 10/20/30/40/50: 45% chance for +3..+6 iLvl, cleanly capped at Lv 90
  if (allowBossChaseAboveAct) {
    if (Math.random() < ACT_BOSS_CHASE_CHANCE) {
      const bonusMin = isEndlessDark ? ENDLESS_BOSS_CHASE_MIN_BONUS : ACT_BOSS_CHASE_MIN_BONUS;
      const bonusMax = isEndlessDark ? ENDLESS_BOSS_CHASE_MAX_BONUS : ACT_BOSS_CHASE_MAX_BONUS;
      const chaseLow = isEndlessDark
        ? Math.min(ENDLESS_DARK_LEVEL_CAP, safeArea + bonusMin)
        : safeArea + bonusMin;
      const chaseHigh = isEndlessDark
        ? Math.min(ENDLESS_DARK_LEVEL_CAP, safeArea + bonusMax)
        : safeArea + bonusMax;
      return chaseLow + Math.floor(Math.random() * (chaseHigh - chaseLow + 1));
    }
    const baseLow = Math.max(actMin, safeArea - 1);
    return baseLow + Math.floor(Math.random() * (safeArea - baseLow + 1));
  }

  // Modules & Power Cubes: intra-Act / Endless variance around areaLevel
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
// Sky Warden (Epic, 'warden') drops are strictly Bounty-exclusive (0 natural weight outside Bounties).
export const SOURCE_RARITY_WEIGHTS: Record<RarityRollSource, Record<Rarity, number>> = {
  regular: {
    standard: 78,
    brass: 20,
    ace: 2,
    warden: 0,
    mythic: 0,
  },
  elite: {
    standard: 28,
    brass: 53.5,
    ace: 18.5,
    warden: 0,
    mythic: 0,
  },
  boss: {
    standard: 0,
    brass: 27,
    ace: 73,
    warden: 0,
    mythic: 0,
  },
  boss_bonus: {
    standard: 15,
    brass: 56,
    ace: 29,
    warden: 0,
    mythic: 0,
  },
};

export function rollRarityForSource(
  source: RarityRollSource,
  minRarity?: Rarity,
  luckBoost = 0,
  wardenChanceBoost = 0
): Rarity {
  const baseWeights = SOURCE_RARITY_WEIGHTS[source];
  const luck = Math.max(0, Math.min(1, luckBoost));
  const wBoost = Math.max(0, Math.min(0.35, wardenChanceBoost));
  const allowWarden = wBoost > 0;

  // Optional modifier luck shifts a fraction of Standard weight upward into Brass/Ace.
  // Sky Warden (Epic) can ONLY roll during Bounties (wardenChanceBoost > 0).
  const shiftedStandard = baseWeights.standard * luck;
  const bountyWardenBase = allowWarden
    ? source === 'boss'
      ? 6.0
      : source === 'boss_bonus'
        ? 2.5
        : source === 'elite'
          ? 1.5
          : 0
    : 0;
  const wardenExtra = allowWarden
    ? wBoost * (source === 'boss' ? 100 : source === 'elite' ? 45 : source === 'boss_bonus' ? 60 : 12)
    : 0;
  const totalWardenWeight = bountyWardenBase + wardenExtra;
  const weights: Record<Rarity, number> = {
    standard: Math.max(0, baseWeights.standard - shiftedStandard),
    brass: baseWeights.brass + shiftedStandard * 0.72,
    ace: Math.max(
      1,
      baseWeights.ace +
        shiftedStandard * 0.28 +
        (source === 'elite' ? luck * 8 : 0) -
        totalWardenWeight * 0.45
    ),
    warden: totalWardenWeight,
    mythic: 0,
  };

  const total =
    weights.standard + weights.brass + weights.ace + weights.warden + weights.mythic;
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
    // Enforce Bounty-only Epic ceiling outside Bounties, and clamp tabled Legendary tier.
    const maxAllowed: Rarity = allowWarden ? 'warden' : 'ace';
    const maxIdx = RARITY_ORDER.indexOf(maxAllowed);
    const reqIdx = RARITY_ORDER.indexOf(minRarity);
    const effectiveMin = RARITY_ORDER[Math.min(reqIdx, maxIdx)];
    const minIdx = RARITY_ORDER.indexOf(effectiveMin);
    const curIdx = RARITY_ORDER.indexOf(picked);
    if (curIdx < minIdx) return effectiveMin;
  }

  return picked;
}
