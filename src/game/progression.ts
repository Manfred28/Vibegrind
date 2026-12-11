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
  | 'eldritch_mawcat'
  | 'eldritch_ocular'
  | 'light_seraph_ragdoll'
  | 'light_bastion_shorthair'
  | 'light_oracle_birman'
  | 'void_mite'
  | 'void_locust'
  | 'treasure_cat'
  | 'boss_zeppelin'
  | 'boss_arachne'
  | 'boss_ignis'
  | 'boss_purrdition'
  | 'boss_nyx_void'
  | 'boss_maw_leviathan'
  | 'boss_solarius_light'
  | 'boss_vault_king';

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
/** Twin Endgame Eternal Light iLvl slope above Lv 90 (+1.2% per iLvl, ~+12.7% per Crown) across Lv 91–140. */
export const ITEM_LEVEL_STEP_LIGHT = 1.012;
export const ENDLESS_DARK_LEVEL_FLOOR = 41;
export const ENDLESS_DARK_LEVEL_CAP = 90;
export const ETERNAL_LIGHT_MAX_ILVL = 140;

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
 *   - Lv 41–90 (The Endless Dark): gentler +1.6%/Lv slope (~1.172× per 10 levels) — untouched.
 *   - Lv 91–140 (The Eternal Light Crowns I–V): smooth +1.2%/Lv endgame slope (~1.127× per Crown).
 */
export function getItemLevelScale(itemLevel: number): number {
  const lvl = Math.max(1, Math.floor(itemLevel));
  if (lvl <= 40) {
    return Math.pow(ITEM_LEVEL_STEP, lvl - 1);
  }
  if (lvl <= 90) {
    return Math.pow(ITEM_LEVEL_STEP, 39) * Math.pow(ITEM_LEVEL_STEP_ENDLESS, lvl - 40);
  }
  return (
    Math.pow(ITEM_LEVEL_STEP, 39) *
    Math.pow(ITEM_LEVEL_STEP_ENDLESS, 50) *
    Math.pow(ITEM_LEVEL_STEP_LIGHT, lvl - 90)
  );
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

/**
 * Dedicated Weapon Chassis damage scaling curve:
 *  - Acts 1–4 (iLvl 1–40): `powerScale^0.34` (preserves Campaign Act 1–4 balance closely).
 *  - Endless Dark (iLvl 41–90): steeper `^0.64` exponent on the Endless Dark growth factor so
 *    upgrading a weapon chassis +10 iLvl delivers ~+11–12% real DPS instead of ~+6.6%.
 */
export function getWeaponChassisPowerScale(itemLevel: number, rarity: Rarity): number {
  const lvl = Math.max(1, Math.floor(itemLevel));
  if (lvl <= 40) {
    return Math.pow(getItemPowerScale(lvl, rarity), 0.34);
  }
  const base40 = Math.pow(getItemPowerScale(40, rarity), 0.34);
  if (lvl <= 90) {
    const edRatio = Math.pow(ITEM_LEVEL_STEP_ENDLESS, lvl - 40);
    return base40 * Math.pow(edRatio, 0.72);
  }
  const base90 = base40 * Math.pow(Math.pow(ITEM_LEVEL_STEP_ENDLESS, 50), 0.72);
  const lightRatio = Math.pow(ITEM_LEVEL_STEP_LIGHT, lvl - 90);
  return base90 * Math.pow(lightRatio, 0.72);
}

/**
 * Gently bounded monotonic scaling curve for Trigger payload multipliers (`^0.14`).
 * Keeps higher-iLvl/rarity triggers strictly stronger without causing geometric runaway
 * across 2–3 depth trigger cascades.
 */
export function getTriggerPowerScale(itemLevel: number, rarity: Rarity): number {
  return Math.pow(getItemPowerScale(itemLevel, rarity), 0.14);
}

export const CALIBRATION_LAG_START_ILVL = ENDLESS_DARK_LEVEL_FLOOR; // 41 — Acts 1–4 completely exempt
export const CALIBRATION_LAG_GRACE_ILVL = 5; // Stage Void-Decay: <=5 iLvl behind stage = 100% efficiency
export const CALIBRATION_LAG_MILD_BAND_ILVL = 5; // 6–10 iLvl behind stage = gentle warning ramp (-2%/iLvl -> 90% at 10)
export const CALIBRATION_LAG_MILD_PER_ILVL = 0.02; // -2% per iLvl in the mild band (6–10 behind)
export const CALIBRATION_LAG_STEEP_PER_ILVL = 0.05; // -5% per iLvl beyond 10 behind
export const CALIBRATION_LAG_FLOOR = 0.35; // soft floor (never disables mechanics, reached at 21+ iLvl behind stage)

/** Weapon-to-module calibration lag keeps a 20 iLvl chase-upgrade grace so equipping a +10/+20 weapon never regresses DPS. */
export const CALIBRATION_LAG_WEAPON_GRACE_ILVL = 20;
export const CALIBRATION_LAG_PER_ILVL = 0.02;
export const CALIBRATION_LAG_WEAPON_FLOOR = 0.55;

/**
 * Computes Endless Dark Stage-Anchored Void-Decay for a support module (modifier, multicast, or trigger)
 * against the active Endless Dark+ Stage Area Level.
 * Two-stage curve beyond grace:
 *   - 0..grace (default 5 iLvl behind stage): 100% efficiency
 *   - grace+1..grace+5 (default 6–10 iLvl behind stage): gentle -2%/iLvl (98% -> 90%)
 *   - grace+6+ (default 11+ iLvl behind stage): escalating -5%/iLvl down to 35% floor
 * Completely inactive in Campaign Acts 1–4 (`stageAreaLevel < 41`).
 */
export function computeStageVoidDecay(
  moduleIlvl: number,
  stageAreaLevel: number,
  extraGraceIlvl = 0
): { gapIlvl: number; efficiencyMult: number } {
  const ref = Math.max(1, Math.floor(stageAreaLevel));
  const mod = Math.max(1, Math.floor(moduleIlvl));
  const grace = CALIBRATION_LAG_GRACE_ILVL + Math.max(0, Math.floor(extraGraceIlvl));
  const gapIlvl = Math.max(0, ref - mod);
  if (ref < CALIBRATION_LAG_START_ILVL || gapIlvl <= grace) {
    return { gapIlvl, efficiencyMult: 1 };
  }
  const lagOver = gapIlvl - grace;
  const mildLevels = Math.min(CALIBRATION_LAG_MILD_BAND_ILVL, lagOver);
  const steepLevels = Math.max(0, lagOver - CALIBRATION_LAG_MILD_BAND_ILVL);
  const totalDrop =
    mildLevels * CALIBRATION_LAG_MILD_PER_ILVL +
    steepLevels * CALIBRATION_LAG_STEEP_PER_ILVL;
  const efficiencyMult = Math.max(
    CALIBRATION_LAG_FLOOR,
    Number((1 - totalDrop).toFixed(3))
  );
  return { gapIlvl, efficiencyMult };
}

/**
 * Computes weapon/projectile-anchored Calibration Lag for a support module (modifier, multicast, or trigger).
 * Uses a generous 20 iLvl grace window so equipping a higher-iLvl weapon/projectile drop never regresses DPS,
 * while still preventing Act 1 iLvl 1 support exploits on high-iLvl Endless Dark weapons.
 * Completely inactive in Campaign Acts 1–4 (`referenceIlvl < 41`).
 */
export function computeModuleCalibrationLag(
  moduleIlvl: number,
  referenceIlvl: number,
  extraGraceIlvl = 0
): { gapIlvl: number; efficiencyMult: number } {
  const ref = Math.max(1, Math.floor(referenceIlvl));
  const mod = Math.max(1, Math.floor(moduleIlvl));
  const grace = CALIBRATION_LAG_WEAPON_GRACE_ILVL + Math.max(0, Math.floor(extraGraceIlvl));
  const gapIlvl = Math.max(0, ref - mod);
  if (ref < CALIBRATION_LAG_START_ILVL || gapIlvl <= grace) {
    return { gapIlvl, efficiencyMult: 1 };
  }
  const lagOver = gapIlvl - grace;
  const efficiencyMult = Math.max(
    CALIBRATION_LAG_WEAPON_FLOOR,
    Number((1 - lagOver * CALIBRATION_LAG_PER_ILVL).toFixed(3))
  );
  return { gapIlvl, efficiencyMult };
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
  eldritch_mawcat: 118,
  eldritch_ocular: 102,
  light_seraph_ragdoll: 92, // Agile celestial prism tripwire skirmisher
  light_bastion_shorthair: 164, // Armored frontal solar-shield heavy
  light_oracle_birman: 112, // Mid-lane halo-mine & solar-sickle priestess
  void_mite: 19, // Fragile Depth 21+ swarm diver (~20% standard mob HP)
  void_locust: 21, // Fragile Depth 21+ cross-screen swarm ribbon (~22% standard mob HP)
  treasure_cat: 520, // Gilded Baron slow heavy cargo barge (catch-up Bazaar encounter, debuts Act 2 Lv 11+)
  boss_zeppelin: 1780, // Calibrated for Lv 10 Act 1 finale (~3,795 HP at 1-4)
  boss_arachne: 2080, // Calibrated for Lv 20 Act 2 finale (~10,300 HP at 2-4)
  boss_ignis: 2280, // Calibrated for Lv 30 Act 3 finale (~26,180 HP at 3-4)
  boss_purrdition: 2480, // Calibrated for Lv 40 Act 4 finale (~66,130 HP at 4-4)
  boss_nyx_void: 2620, // Arch-Baroness Nyx (scales smoothly across Dark Stages 10, 20, 30, 40, 50)
  boss_maw_leviathan: 2740, // Leviathan-Cat Charybdis (Maw-exclusive apex boss, M-5/10/15/...)
  boss_solarius_light: 2880, // Arch-Seraph Solarius (Eternal Light Twin Endgame pinnacle boss, L-5 & L-10)
  boss_vault_king: 2680, // Grand Sovereign Bullion (D-45 / Bounty gilded vault dreadnought)
};

/** Canonical trigger proc coefficient & global ICD throttling Noita trigger cascades on fragile swarm packs. */
export const SWARM_TRIGGER_PROC_COEFF = 0.3;
export const SWARM_TRIGGER_ICD_SEC = 0.08;

export function isSwarmEnemyKind(kind: EnemyArchetypeKind): boolean {
  return kind === 'void_mite' || kind === 'void_locust';
}

// See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
/**
 * Continuous per-level HP escalation:
 *   - Lv 1–40 (Campaign Acts 1–4): 2.32× per 10 levels (~+8.8%/Lv) — untouched.
 *   - Lv 41–60 (Endless Dark D-1–D-20): 1.52× per 10 levels (~+4.3%/Lv) — smooth Act 4 handoff.
 *   - Lv 61–90 (Deep Endless Dark D-21–D-50): 1.66× per 10 levels (~+5.2%/Lv) — keeps S+ rigs honest.
 *   - Lv 91–140 (The Eternal Light Crowns I–V): 1.44× per Crown (10 levels, ~+3.7%/Lv).
 */
export function getEnemyHpScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  if (lvl <= 40) {
    return Math.pow(2.32, (lvl - 1) / LEVELS_PER_ACT);
  }
  const base40 = Math.pow(2.32, 39 / LEVELS_PER_ACT);
  if (lvl <= 60) {
    return base40 * Math.pow(1.52, (lvl - 40) / LEVELS_PER_ACT);
  }
  const base60 = base40 * Math.pow(1.52, 20 / LEVELS_PER_ACT);
  if (lvl <= 90) {
    return base60 * Math.pow(1.66, (lvl - 60) / LEVELS_PER_ACT);
  }
  return (
    base60 *
    Math.pow(1.66, 30 / LEVELS_PER_ACT) *
    Math.pow(1.44, (lvl - 90) / LEVELS_PER_ACT)
  );
}

/**
 * Continuous per-level Damage escalation:
 *   - Lv 1–40: 1.58× per 10 levels (~+4.7%/Lv) — untouched.
 *   - Lv 41–90: gentler 1.21× per 10 levels (~+1.9%/Lv) — untouched.
 *   - Lv 91–140: 1.16× per Crown (10 levels) aligned with Lv 91–140 Cubes, Bulkhead & Awakened Relics.
 */
export function getEnemyDamageScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  if (lvl <= 40) {
    return Math.pow(1.58, (lvl - 1) / LEVELS_PER_ACT);
  }
  if (lvl <= 90) {
    return Math.pow(1.58, 39 / LEVELS_PER_ACT) * Math.pow(1.21, (lvl - 40) / LEVELS_PER_ACT);
  }
  return (
    Math.pow(1.58, 39 / LEVELS_PER_ACT) *
    Math.pow(1.21, 50 / LEVELS_PER_ACT) *
    Math.pow(1.16, (lvl - 90) / LEVELS_PER_ACT)
  );
}

/**
 * Enemy Accuracy scales in lockstep with Enemy Damage:
 *   - Lv 1–40: 1.58× per 10 levels — untouched.
 *   - Lv 41–90: gentler 1.21× per 10 levels — untouched.
 *   - Lv 91–140: 1.16× per Crown.
 */
export function getEnemyAccuracyScale(enemyLevel: number): number {
  const lvl = Math.max(1, Math.floor(enemyLevel));
  if (lvl <= 40) {
    return Math.pow(1.58, (lvl - 1) / LEVELS_PER_ACT);
  }
  if (lvl <= 90) {
    return Math.pow(1.58, 39 / LEVELS_PER_ACT) * Math.pow(1.21, (lvl - 40) / LEVELS_PER_ACT);
  }
  return (
    Math.pow(1.58, 39 / LEVELS_PER_ACT) *
    Math.pow(1.21, 50 / LEVELS_PER_ACT) *
    Math.pow(1.16, (lvl - 90) / LEVELS_PER_ACT)
  );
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
    kind === 'boss_nyx_void' ||
    kind === 'boss_maw_leviathan' ||
    kind === 'boss_solarius_light' ||
    kind === 'boss_vault_king';
  // Lv 41+ (The Endless Dark): lift earlier-Act base HP to Act 4 / Void parity so
  // returning T2 Act 1–4 mobs escalate smoothly instead of dipping to Act 1 base HP.
  if (enemyLevel >= 41) {
    if (isActBoss) {
      base = Math.max(base, 2520);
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

/** Intact enemy Armor Shells apply modest damage reduction (22%); Piercing deals bonus damage against Armor rather than ignoring DR outright. */
export const ENEMY_ARMOR_INTACT_DR = 0.22;
/** Breaking an enemy's Armor Shell inflicts a brief Exposed / Armor-Broken vulnerability (+25% damage taken from all sources). */
export const ENEMY_ARMOR_BROKEN_VULN = 0.25;
export const ENEMY_ARMOR_BROKEN_DURATION = 3.5;

export interface EnemyArmorRollOptions {
  /** Overrides chance to 100% (used by Ironclad Plating Bounty & scripted Act 3 Armor intro mob). */
  forceArmor?: boolean;
  /** Explicit Act number (1–4 Campaign, 5+ Endless Dark); inferred from level if omitted. */
  actNumber?: number;
  /** Optional deterministic RNG hook for balance/audit tests. */
  rng?: () => number;
}

const HEAVY_ARMOR_CHASSIS_KINDS = new Set<EnemyArchetypeKind>([
  'calico_bomber',
  'magma_tortie',
  'hell_gargoyle',
  'void_maine_coon',
  'light_bastion_shorthair',
]);

/**
 * Returns the probability [0..1] that a spawned enemy carries a riveted Armor Shell:
 *  - Acts 1–2 (Lv 1–20): 0% (clean offense/defense onboarding)
 *  - Act 3 (Lv 21–30): STRICTLY regular mobs only (24% chance; elites, minibosses, and bosses stay 0%)
 *  - Act 4 (Lv 31–40): Chance-based across all classes (22% regular / 32% heavy / 40% elite / 35% boss & miniboss)
 *  - Endless Dark (Lv 41+): Chance-based for mobs/elites (28% regular / 42% heavy / 55% elite), guaranteed 100% for bosses & minibosses
 *  - Ironclad Plating Bounty (`forceArmor: true`): 100% for all combat hostiles (treasure_cat is always 0%).
 */
export function getEnemyArmorSpawnChance(
  kind: EnemyArchetypeKind,
  level: number,
  isElite: boolean,
  isMiniboss: boolean,
  options?: EnemyArmorRollOptions
): number {
  if (kind === 'treasure_cat' || isSwarmEnemyKind(kind)) return 0;
  if (options?.forceArmor) return 1.0;

  const inferredAct =
    level >= ENDLESS_DARK_LEVEL_FLOOR
      ? 5
      : Math.ceil(Math.max(1, level) / LEVELS_PER_ACT);
  const act = options?.actNumber ?? inferredAct;
  const isActBoss = kind.startsWith('boss_');

  if (act <= 2) return 0;

  // Act 3 introduces Armor Shells strictly on regular mobs (never elites, minibosses, or Boss Ignis)
  if (act === 3) {
    if (isActBoss || isMiniboss || isElite) return 0;
    return 0.24;
  }

  // Act 4 expands chance-based Armor Shells to every enemy class
  if (act === 4) {
    if (isActBoss || isMiniboss) return 0.35;
    if (isElite) return 0.4;
    return HEAVY_ARMOR_CHASSIS_KINDS.has(kind) ? 0.32 : 0.22;
  }

  // Endless Dark (Lv 41+): bosses & minibosses are always armored (100%); mobs & elites remain chance-based
  if (isActBoss || isMiniboss) return 1.0;
  if (isElite) return 0.55;
  return HEAVY_ARMOR_CHASSIS_KINDS.has(kind) ? 0.42 : 0.28;
}

/**
 * Returns the canonical Armor Shell pool size IF the given enemy spawns armored
 * (returns 0 if that enemy cannot spawn with armor in the current Act/options).
 */
export function getCanonicalEnemyArmor(
  kind: EnemyArchetypeKind,
  level: number,
  isElite: boolean,
  isMiniboss: boolean,
  maxHp: number,
  options?: EnemyArmorRollOptions
): number {
  const chance = getEnemyArmorSpawnChance(kind, level, isElite, isMiniboss, options);
  if (chance <= 0) return 0;
  const isActBoss = kind.startsWith('boss_');
  if (isActBoss || isMiniboss) {
    return Math.round(maxHp * 0.3);
  }
  if (isElite) {
    return Math.round(maxHp * 0.28);
  }
  return Math.round(maxHp * 0.22);
}

/**
 * Rolls whether a newly spawned enemy receives an Armor Shell and returns its Armor pool (0 if unarmored).
 */
export function rollEnemyArmor(
  kind: EnemyArchetypeKind,
  level: number,
  isElite: boolean,
  isMiniboss: boolean,
  maxHp: number,
  options?: EnemyArmorRollOptions
): number {
  const chance = getEnemyArmorSpawnChance(kind, level, isElite, isMiniboss, options);
  if (chance <= 0) return 0;
  const rng = options?.rng ?? Math.random;
  if (chance >= 1 || rng() < chance) {
    return getCanonicalEnemyArmor(kind, level, isElite, isMiniboss, maxHp, options);
  }
  return 0;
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
  eldritch_mawcat: 0.036,
  eldritch_ocular: 0.036,
  light_seraph_ragdoll: 0.035,
  light_bastion_shorthair: 0.04,
  light_oracle_birman: 0.037,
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
 * Per-stage diminishing returns for non-finale kill drops:
 *  - Campaign Acts 1–4 (3–4 waves): ~0.8–1.2 random drops + 1.0 guaranteed finale = ~1.9–2.3 drops/stage.
 *  - Endless Dark (5 waves): raised cap targeting ~2.4–3.0 total drops/stage.
 * Minibosses, Act Bosses, Treasure Cat, and event clear caches bypass this soft cap.
 */
export function getStageDropDiminishingMult(
  dropsSoFarThisStage: number,
  isEndlessDark = false
): number {
  if (isEndlessDark) {
    if (dropsSoFarThisStage <= 0) return 1.0;
    if (dropsSoFarThisStage === 1) return 0.72;
    if (dropsSoFarThisStage === 2) return 0.36;
    return 0.12;
  }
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
  isEndlessDark = false,
  isEternalLight = false
): number {
  const safeArea = Math.max(1, Math.floor(areaLevel));
  if (kind === 'relic') return safeArea;

  const { min: actMin, max: actMax } = isEternalLight
    ? { min: 91, max: ETERNAL_LIGHT_MAX_ILVL }
    : isEndlessDark
      ? { min: ENDLESS_DARK_LEVEL_FLOOR, max: ENDLESS_DARK_LEVEL_CAP }
      : getActLevelRange(actNumber);
  // Higher stage index & tougher enemies push the triangular roll closer to the upper bound
  const stageSkew = (stageIndex - 1) * 0.18; // 0.00, 0.18, 0.36, 0.54
  const sourceSkew =
    source === 'boss' ? 0.42 : source === 'boss_bonus' ? 0.3 : source === 'elite' ? 0.22 : 0;

  if (kind === 'weapon') {
    if (isEternalLight) {
      // Eternal Light strictly preserves the weapon.itemLevel <= areaLevel invariant
      const low = Math.max(91, safeArea - 2);
      const high = Math.min(ETERNAL_LIGHT_MAX_ILVL, safeArea);
      if (low >= high) return high;
      const u = Math.min(
        1,
        Math.pow(Math.random(), Math.max(0.32, 0.88 - stageSkew * 0.45 - sourceSkew * 0.5))
      );
      return Math.max(low, Math.min(high, Math.round(low + u * (high - low))));
    }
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
  //   - Eternal Light L-5/L-10 Solarius: 45% chance for +2..+4 iLvl, capped at Lv 140
  if (allowBossChaseAboveAct) {
    if (Math.random() < ACT_BOSS_CHASE_CHANCE) {
      const bonusMin = isEternalLight
        ? 2
        : isEndlessDark
          ? ENDLESS_BOSS_CHASE_MIN_BONUS
          : ACT_BOSS_CHASE_MIN_BONUS;
      const bonusMax = isEternalLight
        ? 4
        : isEndlessDark
          ? ENDLESS_BOSS_CHASE_MAX_BONUS
          : ACT_BOSS_CHASE_MAX_BONUS;
      const cap = isEternalLight
        ? ETERNAL_LIGHT_MAX_ILVL
        : isEndlessDark
          ? ENDLESS_DARK_LEVEL_CAP
          : 999;
      const chaseLow = Math.min(cap, safeArea + bonusMin);
      const chaseHigh = Math.min(cap, safeArea + bonusMax);
      return chaseLow + Math.floor(Math.random() * (chaseHigh - chaseLow + 1));
    }
    const baseLow = Math.max(actMin, safeArea - 1);
    return baseLow + Math.floor(Math.random() * (safeArea - baseLow + 1));
  }

  // Modules & Power Cubes: intra-Act / Endless / Light variance around areaLevel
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
