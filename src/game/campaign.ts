import {
  ALL_MODULE_ARCHETYPES,
  createModuleItem,
  createWeaponItem,
  EXPERIMENTAL_MODULE_ARCHETYPES,
  MODULE_BLUEPRINTS,
} from './catalog';
import {
  createEmptyDefenseState,
  createPowerCubeItem,
  createRelicItem,
  DEFAULT_GRID_COLS,
  DEFAULT_GRID_ROWS,
} from './defenseCatalog';
import {
  ACT_BOSS_CHASE_CHANCE,
  ACT_BOSS_CHASE_MAX_BONUS,
  ACT_BOSS_CHASE_MIN_BONUS,
  ENDLESS_BOSS_CHASE_MAX_BONUS,
  ENDLESS_BOSS_CHASE_MIN_BONUS,
  ENDLESS_DARK_LEVEL_CAP,
  EnemyArchetypeKind,
  getActLevelRange,
  getStageAreaLevel,
} from './progression';
import { getMawAreaLevel, isMawBossDepth } from './mawUpgrades';
import {
  clampEternalLightCrown,
  ETERNAL_LIGHT_MAX_STAGE,
  ETERNAL_LIGHT_NON_APEX_ILVL_CAP,
  formatEternalLightStageId,
  getApexSolariusDropIlvlRange,
  getEternalLightAreaLevel,
  getEternalLightCrownMeta,
  parseEternalLightStageId,
} from './eternalLight';
import {
  DefenseGridState,
  DefensiveRelicItem,
  DropBias,
  EternalLightCrown,
  ModuleItem,
  PowerCubeItem,
  Rarity,
  WeaponItem,
} from './types';
import { getNewWaveModifierNamesForAct } from './waveModifiers';

export type LootCategory = 'weapon' | 'module' | 'cube';

export interface StageConfig {
  id: string; // e.g. 'act1-1' or 'dark-1'..'dark-50'
  actNumber: number;
  stageIndex: 1 | 2 | 3 | 4;
  code: string; // e.g. '1-1' or 'D-1'..'D-50'
  name: string;
  subtitle: string;
  biomeId:
    | 'twilight_airspace'
    | 'cinder_caverns'
    | 'molten_core'
    | 'ashen_sanctum'
    | 'endless_dark'
    | 'final_maw'
    | 'eternal_light';
  /** Stepped Area Level (Campaign Acts 1–4: Lv 1–40; Endless Dark: Lv 41–90; Eternal Light: Lv 91–140). */
  areaLevel: number;
  isBossStage: boolean;
  /** Number of combat waves before the finale wave (sub-stage: 2–3, boss stage: 3, Spire: 4). */
  preFinaleWaves: number;
  /** Total waves including finale Miniboss/Boss wave. */
  totalWaves: number;
  /** Primary mob emphasized in this sub-stage's spawns. */
  emphasisEnemyKind?: Exclude<
    EnemyArchetypeKind,
    | 'treasure_cat'
    | 'boss_zeppelin'
    | 'boss_arachne'
    | 'boss_ignis'
    | 'boss_purrdition'
    | 'boss_nyx_void'
    | 'boss_vault_king'
    | 'boss_maw_leviathan'
    | 'boss_solarius_light'
  >;
  emphasisLabel: string;
  /** Finale threat kind (amplified mob for sub-stages, Act/Void/Maw/Light Boss for boss stages). */
  finaleEnemyKind: Exclude<EnemyArchetypeKind, 'treasure_cat'>;
  finaleName: string;
  dropBias: DropBias;
  dropBiasLabel: string;
  dropBiasDetail: string;
  /** Chance for finale Miniboss/Boss modules & cubes to roll chase bonus iLvl above areaLevel. */
  finalePlusOneChance: number;
  /** Minimum chase iLvl bonus on finale modules/cubes (+1 on Minibosses, +5 on Act Bosses, +3 on Dark Bosses). */
  finaleChaseBonusMin: number;
  /** Maximum chase iLvl bonus on finale modules/cubes (+1 on Minibosses, +9 on Act Bosses, +6 on Dark Bosses). */
  finaleChaseBonusMax: number;
  /** Endless Dark endgame stage metadata (Stages 1–50, Lv 41–90). */
  isEndlessDark?: boolean;
  endlessDepth?: number;
  darkStratum?: 1 | 2 | 3 | 4 | 5;
  bossEvolutionTier?: 1 | 2 | 3 | 4 | 5;
  /** True on Endless Dark mid-stratum stages (D-5, D-15, D-25, D-35, D-45) featuring Void-Touched T2 Act Bosses / Pinnacle Vault King. */
  isTier2Boss?: boolean;
  /** True during a Final Maw infinite descent sortie. */
  isFinalMaw?: boolean;
  mawDepth?: number;
  /** Twin Endgame: The Eternal Light Radiant Spire metadata (L-1..L-10 × Crowns I–V, Lv 91–140). */
  isEternalLight?: boolean;
  lightStageIndex?: number;
  lightCrown?: EternalLightCrown;
  /** Solarius boss variant: 1 = L-5 Solar Herald, 2 = L-10 Crown of Dawn. */
  solariusAspect?: 1 | 2;
  /** Act pools represented by this stage's fixed Tier-2 guest pack (empty for Depths 1–14). */
  tier2PoolActs?: number[];
  /** Deterministic Tier-2 guest pack fixed to this Endless Dark map (Depth 15+). */
  tier2PackKinds?: Array<
    Exclude<
      EnemyArchetypeKind,
      | 'treasure_cat'
      | 'boss_zeppelin'
      | 'boss_arachne'
      | 'boss_ignis'
      | 'boss_purrdition'
      | 'boss_nyx_void'
      | 'boss_vault_king'
      | 'boss_maw_leviathan'
      | 'boss_solarius_light'
      | 'void_sphynx'
      | 'void_maine_coon'
      | 'void_tuxedo'
      | 'eldritch_mawcat'
      | 'eldritch_ocular'
      | 'light_seraph_ragdoll'
      | 'light_bastion_shorthair'
      | 'light_oracle_birman'
    >
  >;
  /** Human-readable name for the fixed Tier-2 guest pack on this map (Depth 15+). */
  tier2PackLabel?: string;
  /** Reserved seam for endgame activities. */
  activityTag?: 'bounty' | 'final_maw' | 'eternal_light' | null;
}

export interface ActUnlockSummary {
  actNumber: number;
  headline: string;
  projectiles: string[];
  triggers: string[];
  modifiers: string[];
  multicasts: string[];
  waveEvents: string[];
}

export interface ActConfig {
  actNumber: number;
  name: string;
  themeLabel: string;
  biomeId: 'twilight_airspace' | 'cinder_caverns' | 'molten_core' | 'ashen_sanctum';
  /** Starting Area Level of the Act (e.g. 1, 11, 21, 31). */
  areaLevel: number;
  minAreaLevel: number;
  maxAreaLevel: number;
  isEscalatedRepeat: boolean;
  accentHex: string;
  stages: [StageConfig, StageConfig, StageConfig, StageConfig];
  unlocks: ActUnlockSummary;
}

// ==================== TIGHT ACT-GATED ORDNANCE UNLOCKS ====================
// Act 1: Rivet/Flak On-Kill core + half of unchosen plan combo (Arc Spark) & modifier (Homing Seeker).
// Act 2: Other half of unchosen combo (Incendiary Flare) & modifier (Rapid Fire) + Sawtooth, On Hit, Fuse, Ricochet, Deadeye, Double Shot.
// Act 3+: Full ordnance catalog unlocked.

export const ACT_1_UNLOCKS = {
  projectiles: ['rivet_bolt', 'flak_canister', 'arc_spark'],
  triggers: ['on_kill_trigger'],
  modifiers: ['heavy_brass', 'piercing_nose', 'whisker_seeker', 'corkscrew_rifling'],
  multicasts: [] as string[],
};

export const ACT_2_NEW_UNLOCKS = {
  projectiles: ['incendiary_flare', 'sawtooth_disc'],
  triggers: ['on_hit_trigger', 'fuse_timer_trigger'],
  modifiers: ['rapid_breech', 'ricochet_rim', 'deadeye_lens'],
  multicasts: ['twin_barrel', 'wingtip_pods'],
};

export const ACT_3_NEW_UNLOCKS = {
  projectiles: ['napalm_canister', 'clockwork_mine', 'magma_mortar'],
  triggers: ['on_expire_trigger', 'on_crit_trigger'],
  modifiers: ['heavy_drift', 'sniper_choke', 'thermal_overpressure'],
  multicasts: ['tri_fan'],
};

export const ACT_4_NEW_UNLOCKS = {
  projectiles: [
    'gyro_glaive',
    'magneto_snare',
    'soul_shard_lance',
    'dive_siren',
    'carbon_beam',
    'propwash_chaff',
  ],
  triggers: ['on_bounce_trigger'],
  modifiers: ['splitting_fork'],
  multicasts: ['brass_nova'],
};

const ACT_1_SET = new Set([
  ...ACT_1_UNLOCKS.projectiles,
  ...ACT_1_UNLOCKS.triggers,
  ...ACT_1_UNLOCKS.modifiers,
  ...ACT_1_UNLOCKS.multicasts,
]);

const ACT_2_SET = new Set([
  ...ACT_1_SET,
  ...ACT_2_NEW_UNLOCKS.projectiles,
  ...ACT_2_NEW_UNLOCKS.triggers,
  ...ACT_2_NEW_UNLOCKS.modifiers,
  ...ACT_2_NEW_UNLOCKS.multicasts,
]);

const ACT_3_SET = new Set([
  ...ACT_2_SET,
  ...ACT_3_NEW_UNLOCKS.projectiles,
  ...ACT_3_NEW_UNLOCKS.triggers,
  ...ACT_3_NEW_UNLOCKS.modifiers,
  ...ACT_3_NEW_UNLOCKS.multicasts,
]);

// ==================== PACED EXPERIMENTAL ORDNANCE UNLOCKS (5 TIERS) ====================
// When the Experimental Ordnance Pool toggle is ON, remaining experimental modules unlock progressively
// alongside the campaign mechanics and synergies they pair with rather than flooding Act 1:
//   Act 1 (+1): Twin-Target Tether rework (Cable-Cutter Bolas)
//   Act 2 (+1): Cavern curtains & melee dives (Clockwork Escort)
//   Act 3 (+4): Armor Shells & Thermal debut (Rivet-Drill, Thermite Jacket, Concussive Rivet, Delayed Afterburner)
//   Act 4 (+2): High-slot locked puzzles & zone arcs (Static Coil, Retro-Link Coupler)
//   Endless Dark / Act 5+ (+1): Fatigue shatter cascades (Brittle Primer)
export interface ExperimentalUnlockTier {
  actNumber: number;
  label: string;
  rationale: string;
  moduleIds: string[];
}

export const EXPERIMENTAL_UNLOCK_TIERS: ExperimentalUnlockTier[] = [
  {
    actNumber: 1,
    label: 'Act 1 · Early Toybox',
    rationale: 'Early Cryo & Corrosive primers plus twin-target Tether geometry',
    moduleIds: ['cable_bolas', 'hoarfrost_needle', 'vitriol_ampoule'],
  },
  {
    actNumber: 2,
    label: 'Act 2 · Cinder Caverns',
    rationale: 'Escort orbitals, sweeping acid plumes, and elemental primer coatings',
    moduleIds: ['clockwork_orbital', 'caustic_bellows', 'cryo_spire', 'vitriol_coating'],
  },
  {
    actNumber: 3,
    label: 'Act 3 · Molten Core',
    rationale: 'Unlocks alongside Enemy Armor Shells, Glacial Pincers, and Blight-Wasp payoffs',
    moduleIds: [
      'glacial_pincer',
      'blight_wasp',
      'thermite_jacket',
      'concussive_rivet',
      'delayed_afterburner',
      'brittle_primer',
    ],
  },
  {
    actNumber: 4,
    label: 'Act 4 · Ashen Sanctum',
    rationale: 'High-slot elemental triggers & chemical catalysts for multi-stage chains',
    moduleIds: ['static_coil', 'on_shatter_trigger', 'alkahest_catalyst'],
  },
  {
    actNumber: 5,
    label: 'Endless Dark+ (Act 5+)',
    rationale: 'All experimental Cryo & Corrosive ordnance unlocked for apex endgame testing',
    moduleIds: [],
  },
];

const EXPERIMENTAL_UNLOCK_ACT_BY_ID: Record<string, number> = (() => {
  const map: Record<string, number> = {};
  for (const tier of EXPERIMENTAL_UNLOCK_TIERS) {
    for (const id of tier.moduleIds) {
      map[id] = tier.actNumber;
    }
  }
  return map;
})();

export function getExperimentalUnlockAct(archetypeId: string): number {
  return EXPERIMENTAL_UNLOCK_ACT_BY_ID[archetypeId] ?? 5;
}

export function getUnlockedExperimentalModuleIdsForAct(actNumber: number): string[] {
  const act = Math.max(1, Math.floor(actNumber));
  const unlocked: string[] = [];
  const seen = new Set<string>();
  for (const tier of EXPERIMENTAL_UNLOCK_TIERS) {
    if (tier.actNumber <= act) {
      for (const id of tier.moduleIds) {
        if (MODULE_BLUEPRINTS[id]?.isExperimental && !seen.has(id)) {
          unlocked.push(id);
          seen.add(id);
        }
      }
    }
  }
  // Safety net: any future experimental module without an explicit tier unlocks in Endless Dark (Act 5+)
  if (act >= 5) {
    for (const id of EXPERIMENTAL_MODULE_ARCHETYPES) {
      if (!seen.has(id)) {
        unlocked.push(id);
        seen.add(id);
      }
    }
  }
  return unlocked;
}

export function getUnlockedModuleIdsForAct(
  actNumber: number,
  includeExperimental = false
): string[] {
  const act = Math.max(1, Math.floor(actNumber));
  const base =
    act === 1
      ? Array.from(ACT_1_SET)
      : act === 2
        ? Array.from(ACT_2_SET)
        : act === 3
          ? Array.from(ACT_3_SET)
          : [...ALL_MODULE_ARCHETYPES];
  return includeExperimental
    ? [...base, ...getUnlockedExperimentalModuleIdsForAct(act)]
    : base;
}

export function getActUnlockSummary(actNumber: number): ActUnlockSummary {
  const act = Math.max(1, Math.floor(actNumber));
  const namesOf = (ids: string[]) =>
    ids.map((id) => MODULE_BLUEPRINTS[id]?.name ?? id);
  const waveEvents = getNewWaveModifierNamesForAct(act);

  if (act === 1) {
    return {
      actNumber: 1,
      headline: 'Act 1 Core Pool · 3-Slot On-Kill Chains (No Wave Events)',
      projectiles: namesOf(ACT_1_UNLOCKS.projectiles),
      triggers: namesOf(ACT_1_UNLOCKS.triggers),
      modifiers: namesOf(ACT_1_UNLOCKS.modifiers),
      multicasts: [],
      waveEvents: [],
    };
  }
  if (act === 2) {
    return {
      actNumber: 2,
      headline: 'Act 2 Unlocks · Cavern Ordnance, Double Shot & Gilded Baron Bazaar',
      projectiles: namesOf(ACT_2_NEW_UNLOCKS.projectiles),
      triggers: namesOf(ACT_2_NEW_UNLOCKS.triggers),
      modifiers: namesOf(ACT_2_NEW_UNLOCKS.modifiers),
      multicasts: namesOf(ACT_2_NEW_UNLOCKS.multicasts),
      waveEvents,
    };
  }

  const range = getActLevelRange(act);
  if (act === 3) {
    return {
      actNumber: 3,
      headline: `Act 3 Molten Combos · Thermal Ordnance & Triple Volley (Lv ${range.min}–${range.max})`,
      projectiles: namesOf(ACT_3_NEW_UNLOCKS.projectiles),
      triggers: namesOf(ACT_3_NEW_UNLOCKS.triggers),
      modifiers: namesOf(ACT_3_NEW_UNLOCKS.modifiers),
      multicasts: namesOf(ACT_3_NEW_UNLOCKS.multicasts),
      waveEvents,
    };
  }

  if (act === 4) {
    return {
      actNumber: 4,
      headline: `Act 4 Sanctum Combos · Soul-Shard & Bounce Arsenal (Lv ${range.min}–${range.max})`,
      projectiles: namesOf(ACT_4_NEW_UNLOCKS.projectiles),
      triggers: namesOf(ACT_4_NEW_UNLOCKS.triggers),
      modifiers: namesOf(ACT_4_NEW_UNLOCKS.modifiers),
      multicasts: namesOf(ACT_4_NEW_UNLOCKS.multicasts),
      waveEvents,
    };
  }

  return {
    actNumber: act,
    headline: `Act ${act} Escalation · Full 30-Module Ordnance Catalog (Lv ${range.min}–${range.max})`,
    projectiles: [],
    triggers: [],
    modifiers: [],
    multicasts: [],
    waveEvents,
  };
}

// ==================== STRONG TARGETED DROP BIAS ====================
// Drops roll Category FIRST (Weapon vs Module vs Cube), then roll item/cube type within that category.

export const DROP_BIAS_WEIGHTS: Record<
  DropBias,
  { weapon: number; module: number; cube: number }
> = {
  weapon: { weapon: 22, module: 68, cube: 10 },
  projectile: { weapon: 4, module: 88, cube: 8 },
  module: { weapon: 4, module: 88, cube: 8 },
  defense: { weapon: 4, module: 29, cube: 67 },
  boss: { weapon: 10, module: 72, cube: 18 },
};

/** Hard per-stage cap so no single stage dumps 2+ weapon chassis on the floor. */
export const MAX_WEAPONS_PER_STAGE = 1;
/** Guaranteed weapon drop after 11 consecutive non-weapon drops across stages (~1-2 weapons/Act). */
export const WEAPON_DROUGHT_LIMIT = 11;
/** Guaranteed attack projectile module after 4 consecutive non-projectile module drops. */
export const PROJECTILE_DROUGHT_LIMIT = 4;
/** Guaranteed trigger module after 4 consecutive non-trigger module drops. */
export const TRIGGER_DROUGHT_LIMIT = 4;

export function getDropBiasBreakdown(bias: DropBias): {
  weaponPct: number;
  modulePct: number;
  cubePct: number;
} {
  const w = DROP_BIAS_WEIGHTS[bias];
  const total = Math.max(1, w.weapon + w.module + w.cube);
  const weaponPct = Math.round((w.weapon / total) * 100);
  const modulePct = Math.round((w.module / total) * 100);
  const cubePct = Math.max(0, 100 - weaponPct - modulePct);
  return { weaponPct, modulePct, cubePct };
}

export function formatDropBiasDetail(bias: DropBias): string {
  switch (bias) {
    case 'projectile':
      return 'Higher chance of Projectile modules dropping';
    case 'module':
      return 'Higher chance of Modifiers & Triggers dropping';
    case 'weapon':
      return 'Higher chance of Weapon Chassis dropping';
    case 'defense':
      return 'Higher chance of Defense Cubes dropping';
    case 'boss':
      return 'Boss Spoils: higher rarity & chance for next-Act item levels';
  }
}

export function formatDevStageHoverLines(stage: StageConfig): string[] {
  const { weaponPct, modulePct, cubePct } = getDropBiasBreakdown(stage.dropBias);
  const subBiasNote =
    stage.dropBias === 'projectile'
      ? ' (bias: projectile)'
      : stage.dropBias === 'module'
        ? ' (bias: support)'
        : '';
  const chasePct = Math.round(stage.finalePlusOneChance * 100);
  const maxCap = stage.isEndlessDark ? ENDLESS_DARK_LEVEL_CAP : 999;
  const chaseMin = Math.min(maxCap, stage.areaLevel + stage.finaleChaseBonusMin);
  const chaseMax = Math.min(maxCap, stage.areaLevel + stage.finaleChaseBonusMax);
  const chaseRange = chaseMin === chaseMax ? `iLvl ${chaseMin}` : `iLvl ${chaseMin}–${chaseMax}`;
  const t2Note = stage.tier2PackLabel
    ? ` · T2 Pack: ${stage.tier2PackLabel}`
    : '';
  const weaponCapNote = stage.isEndlessDark
    ? `Wpn Lv ${Math.max(41, stage.areaLevel - 2)}–${Math.min(ENDLESS_DARK_LEVEL_CAP, stage.areaLevel + 2)}`
    : `Wpn cap ≤ Lv ${stage.areaLevel}`;
  return [
    `Waves: ${stage.preFinaleWaves}W + ${stage.isBossStage ? 'Boss' : 'Miniboss'} (${stage.finaleName})`,
    `Focus: ${stage.emphasisLabel}${t2Note} · Area Lv ${stage.areaLevel}`,
    `Weights: ${modulePct}% Mod${subBiasNote} · ${cubePct}% Cube · ${weaponPct}% Wpn`,
    `Finale Chase: ${chasePct}% → ${chaseRange} (${weaponCapNote})`,
  ];
}

export function pickDropCategoryForBias(
  bias: DropBias,
  dropsSinceWeapon = 0,
  stageWeaponsSpawned = 0
): LootCategory {
  const allowWeapon = stageWeaponsSpawned < MAX_WEAPONS_PER_STAGE;
  if (allowWeapon && dropsSinceWeapon >= WEAPON_DROUGHT_LIMIT) {
    return 'weapon';
  }
  const w = DROP_BIAS_WEIGHTS[bias];
  const weaponWeight = allowWeapon ? w.weapon : 0;
  const total = weaponWeight + w.module + w.cube;
  let r = Math.random() * total;
  r -= weaponWeight;
  if (weaponWeight > 0 && r <= 0) return 'weapon';
  r -= w.module;
  if (r <= 0) return 'module';
  return 'cube';
}

export function resolveModuleDroughtKind(
  moduleDropsSinceProjectile: number,
  moduleDropsSinceTrigger: number
): 'projectile' | 'trigger' | undefined {
  const needProj = moduleDropsSinceProjectile >= PROJECTILE_DROUGHT_LIMIT;
  const needTrig = moduleDropsSinceTrigger >= TRIGGER_DROUGHT_LIMIT;
  if (needProj && needTrig) {
    return moduleDropsSinceTrigger > moduleDropsSinceProjectile ? 'trigger' : 'projectile';
  }
  if (needProj) return 'projectile';
  if (needTrig) return 'trigger';
  return undefined;
}

// ==================== ACT & STAGE GENERATOR ====================

export function getActConfig(actNumber: number): ActConfig {
  const act = Math.max(1, Math.floor(actNumber));
  const biomeSlot = (act - 1) % 4;
  const isEscalatedRepeat = act >= 5;
  const rankSuffix = act >= 5 ? ` · Mk.${Math.ceil(act / 4)}` : '';
  const levelRange = getActLevelRange(act);

  if (biomeSlot === 0) {
    // Act 1 (and Act 4, 7...): Twilight Airspace (Baron von Whiskers' Sky Armada)
    const stages: [StageConfig, StageConfig, StageConfig, StageConfig] = [
      {
        id: `act${act}-1`,
        actNumber: act,
        stageIndex: 1,
        code: `${act}-1`,
        name: 'Cloudline Patrol',
        subtitle: 'Tabby Scout sweeps & agile intercepts',
        biomeId: 'twilight_airspace',
        areaLevel: getStageAreaLevel(act, 1),
        isBossStage: false,
        preFinaleWaves: 2,
        totalWaves: 3,
        emphasisEnemyKind: 'tabby_scout',
        emphasisLabel: 'Tabby Scouts',
        finaleEnemyKind: 'tabby_scout',
        finaleName: `Ace Tabby Wing-Leader${rankSuffix}`,
        dropBias: 'projectile',
        dropBiasLabel: '+Projectiles',
        dropBiasDetail: formatDropBiasDetail('projectile'),
        finalePlusOneChance: 0.25,
        finaleChaseBonusMin: 1,
        finaleChaseBonusMax: 1,
      },
      {
        id: `act${act}-2`,
        actNumber: act,
        stageIndex: 2,
        code: `${act}-2`,
        name: 'Flak Corridor',
        subtitle: 'Heavy Calico bomber formations',
        biomeId: 'twilight_airspace',
        areaLevel: getStageAreaLevel(act, 2),
        isBossStage: false,
        preFinaleWaves: 2,
        totalWaves: 3,
        emphasisEnemyKind: 'calico_bomber',
        emphasisLabel: 'Calico Bombers',
        finaleEnemyKind: 'calico_bomber',
        finaleName: `Ironclad Calico Heavy${rankSuffix}`,
        dropBias: 'module',
        dropBiasLabel: '+Modules',
        dropBiasDetail: formatDropBiasDetail('module'),
        finalePlusOneChance: 0.25,
        finaleChaseBonusMin: 1,
        finaleChaseBonusMax: 1,
      },
      {
        id: `act${act}-3`,
        actNumber: act,
        stageIndex: 3,
        code: `${act}-3`,
        name: 'Sniper Ridge',
        subtitle: 'High-altitude Siamese marksman pickets',
        biomeId: 'twilight_airspace',
        areaLevel: getStageAreaLevel(act, 3),
        isBossStage: false,
        preFinaleWaves: 3,
        totalWaves: 4,
        emphasisEnemyKind: 'siamese_sniper',
        emphasisLabel: 'Siamese Snipers',
        finaleEnemyKind: 'siamese_sniper',
        finaleName: `Phantom Siamese Ace${rankSuffix}`,
        dropBias: 'defense',
        dropBiasLabel: '+Defense',
        dropBiasDetail: formatDropBiasDetail('defense'),
        finalePlusOneChance: 0.25,
        finaleChaseBonusMin: 1,
        finaleChaseBonusMax: 1,
      },
      {
        id: `act${act}-4`,
        actNumber: act,
        stageIndex: 4,
        code: `${act}-4`,
        name: 'Dreadnought Bastion',
        subtitle: '3 intense waves guarding the flagship',
        biomeId: 'twilight_airspace',
        areaLevel: getStageAreaLevel(act, 4),
        isBossStage: true,
        preFinaleWaves: 3,
        totalWaves: 4,
        emphasisLabel: 'Mixed Sky Armada',
        finaleEnemyKind: 'boss_zeppelin',
        finaleName: `Baron von Whiskers${rankSuffix}`,
        dropBias: 'boss',
        dropBiasLabel: 'Boss Spoils',
        dropBiasDetail: formatDropBiasDetail('boss'),
        finalePlusOneChance: ACT_BOSS_CHASE_CHANCE,
        finaleChaseBonusMin: ACT_BOSS_CHASE_MIN_BONUS,
        finaleChaseBonusMax: ACT_BOSS_CHASE_MAX_BONUS,
      },
    ];

    return {
      actNumber: act,
      name: isEscalatedRepeat ? `Act ${act}: Twilight Airspace${rankSuffix}` : 'Act 1: Twilight Airspace',
      themeLabel: 'Ironclaw Sky Armada',
      biomeId: 'twilight_airspace',
      areaLevel: levelRange.min,
      minAreaLevel: levelRange.min,
      maxAreaLevel: levelRange.max,
      isEscalatedRepeat,
      accentHex: '#F59E0B',
      stages,
      unlocks: getActUnlockSummary(act),
    };
  }

  if (biomeSlot === 1) {
    // Act 2 (and Act 5, 8...): Cinder Caverns (Cavern Spidercats)
    const stages: [StageConfig, StageConfig, StageConfig, StageConfig] = [
      {
        id: `act${act}-1`,
        actNumber: act,
        stageIndex: 1,
        code: `${act}-1`,
        name: 'Silk Chasm',
        subtitle: 'Melee Skitter-Cats darting from cave ledges',
        biomeId: 'cinder_caverns',
        areaLevel: getStageAreaLevel(act, 1),
        isBossStage: false,
        preFinaleWaves: 2,
        totalWaves: 3,
        emphasisEnemyKind: 'spider_skitter',
        emphasisLabel: 'Skitter-Cats',
        finaleEnemyKind: 'spider_skitter',
        finaleName: `Brood-Skitter Matron${rankSuffix}`,
        dropBias: 'weapon',
        dropBiasLabel: '+Weapons',
        dropBiasDetail: formatDropBiasDetail('weapon'),
        finalePlusOneChance: 0.25,
        finaleChaseBonusMin: 1,
        finaleChaseBonusMax: 1,
      },
      {
        id: `act${act}-2`,
        actNumber: act,
        stageIndex: 2,
        code: `${act}-2`,
        name: 'Quartz Shafts',
        subtitle: 'Crystal-Web Weavers knitting luminous nets',
        biomeId: 'cinder_caverns',
        areaLevel: getStageAreaLevel(act, 2),
        isBossStage: false,
        preFinaleWaves: 2,
        totalWaves: 3,
        emphasisEnemyKind: 'spider_weaver',
        emphasisLabel: 'Web Weavers',
        finaleEnemyKind: 'spider_weaver',
        finaleName: `Spore-Weaver Alpha${rankSuffix}`,
        dropBias: 'projectile',
        dropBiasLabel: '+Projectiles',
        dropBiasDetail: formatDropBiasDetail('projectile'),
        finalePlusOneChance: 0.25,
        finaleChaseBonusMin: 1,
        finaleChaseBonusMax: 1,
      },
      {
        id: `act${act}-3`,
        actNumber: act,
        stageIndex: 3,
        code: `${act}-3`,
        name: 'Obsidian Spire',
        subtitle: 'Gloom-Fang Ambushers lining crystal shots',
        biomeId: 'cinder_caverns',
        areaLevel: getStageAreaLevel(act, 3),
        isBossStage: false,
        preFinaleWaves: 3,
        totalWaves: 4,
        emphasisEnemyKind: 'spider_fang',
        emphasisLabel: 'Gloom-Fangs',
        finaleEnemyKind: 'spider_fang',
        finaleName: `Gloom-Fang Stalker${rankSuffix}`,
        dropBias: 'defense',
        dropBiasLabel: '+Defense',
        dropBiasDetail: formatDropBiasDetail('defense'),
        finalePlusOneChance: 0.25,
        finaleChaseBonusMin: 1,
        finaleChaseBonusMax: 1,
      },
      {
        id: `act${act}-4`,
        actNumber: act,
        stageIndex: 4,
        code: `${act}-4`,
        name: 'The Web-Loom Vault',
        subtitle: '3 intense waves guarding the Matriarch lair',
        biomeId: 'cinder_caverns',
        areaLevel: getStageAreaLevel(act, 4),
        isBossStage: true,
        preFinaleWaves: 3,
        totalWaves: 4,
        emphasisLabel: 'Spidercat Brood',
        finaleEnemyKind: 'boss_arachne',
        finaleName: `Arachne von Silk${rankSuffix}`,
        dropBias: 'boss',
        dropBiasLabel: 'Boss Spoils',
        dropBiasDetail: formatDropBiasDetail('boss'),
        finalePlusOneChance: ACT_BOSS_CHASE_CHANCE,
        finaleChaseBonusMin: ACT_BOSS_CHASE_MIN_BONUS,
        finaleChaseBonusMax: ACT_BOSS_CHASE_MAX_BONUS,
      },
    ];

    return {
      actNumber: act,
      name: isEscalatedRepeat ? `Act ${act}: Cinder Caverns${rankSuffix}` : 'Act 2: Cinder Caverns',
      themeLabel: 'Cavern Spidercat Brood',
      biomeId: 'cinder_caverns',
      areaLevel: levelRange.min,
      minAreaLevel: levelRange.min,
      maxAreaLevel: levelRange.max,
      isEscalatedRepeat,
      accentHex: '#C084FC',
      stages,
      unlocks: getActUnlockSummary(act),
    };
  }

  if (biomeSlot === 2) {
    // Act 3 (and Act 7, 11...): The Molten Core (Magma-Armored Forge-Guard)
    const stages: [StageConfig, StageConfig, StageConfig, StageConfig] = [
      {
        id: `act${act}-1`,
        actNumber: act,
        stageIndex: 1,
        code: `${act}-1`,
        name: 'Magma Conduit',
        subtitle: 'Cinder-Drake Lynxes swooping & breathing walls of fire',
        biomeId: 'molten_core',
        areaLevel: getStageAreaLevel(act, 1),
        isBossStage: false,
        preFinaleWaves: 2,
        totalWaves: 3,
        emphasisEnemyKind: 'magma_lynx',
        emphasisLabel: 'Cinder-Drake Lynxes',
        finaleEnemyKind: 'magma_lynx',
        finaleName: `Cinder-Drake Alpha${rankSuffix}`,
        dropBias: 'projectile',
        dropBiasLabel: '+Projectiles',
        dropBiasDetail: formatDropBiasDetail('projectile'),
        finalePlusOneChance: 0.25,
        finaleChaseBonusMin: 1,
        finaleChaseBonusMax: 1,
      },
      {
        id: `act${act}-2`,
        actNumber: act,
        stageIndex: 2,
        code: `${act}-2`,
        name: 'Slag Foundry',
        subtitle: 'Furnace Torties erupting 360° caldera flame-novas & magma mortars',
        biomeId: 'molten_core',
        areaLevel: getStageAreaLevel(act, 2),
        isBossStage: false,
        preFinaleWaves: 2,
        totalWaves: 3,
        emphasisEnemyKind: 'magma_tortie',
        emphasisLabel: 'Furnace Torties',
        finaleEnemyKind: 'magma_tortie',
        finaleName: `Crucible Matron${rankSuffix}`,
        dropBias: 'module',
        dropBiasLabel: '+Modules',
        dropBiasDetail: formatDropBiasDetail('module'),
        finalePlusOneChance: 0.25,
        finaleChaseBonusMin: 1,
        finaleChaseBonusMax: 1,
      },
      {
        id: `act${act}-3`,
        actNumber: act,
        stageIndex: 3,
        code: `${act}-3`,
        name: 'Obsidian Rift',
        subtitle: 'Pyro-Caracals weaving twin sinusoidal flame-serpent streams',
        biomeId: 'molten_core',
        areaLevel: getStageAreaLevel(act, 3),
        isBossStage: false,
        preFinaleWaves: 3,
        totalWaves: 4,
        emphasisEnemyKind: 'magma_caracal',
        emphasisLabel: 'Pyro-Caracals',
        finaleEnemyKind: 'magma_caracal',
        finaleName: `Solar-Mane Weaver${rankSuffix}`,
        dropBias: 'defense',
        dropBiasLabel: '+Defense',
        dropBiasDetail: formatDropBiasDetail('defense'),
        finalePlusOneChance: 0.25,
        finaleChaseBonusMin: 1,
        finaleChaseBonusMax: 1,
      },
      {
        id: `act${act}-4`,
        actNumber: act,
        stageIndex: 4,
        code: `${act}-4`,
        name: 'The Mantle Crucible',
        subtitle: '3 intense waves guarding the volcanic heart',
        biomeId: 'molten_core',
        areaLevel: getStageAreaLevel(act, 4),
        isBossStage: true,
        preFinaleWaves: 3,
        totalWaves: 4,
        emphasisLabel: 'Magma Forge-Guard',
        finaleEnemyKind: 'boss_ignis',
        finaleName: `Ignis von Vulcan${rankSuffix}`,
        dropBias: 'boss',
        dropBiasLabel: 'Boss Spoils',
        dropBiasDetail: formatDropBiasDetail('boss'),
        finalePlusOneChance: ACT_BOSS_CHASE_CHANCE,
        finaleChaseBonusMin: ACT_BOSS_CHASE_MIN_BONUS,
        finaleChaseBonusMax: ACT_BOSS_CHASE_MAX_BONUS,
      },
    ];

    return {
      actNumber: act,
      name: isEscalatedRepeat ? `Act ${act}: The Molten Core${rankSuffix}` : 'Act 3: The Molten Core',
      themeLabel: 'Molten Core Forge-Guard',
      biomeId: 'molten_core',
      areaLevel: levelRange.min,
      minAreaLevel: levelRange.min,
      maxAreaLevel: levelRange.max,
      isEscalatedRepeat,
      accentHex: '#F97316',
      stages,
      unlocks: getActUnlockSummary(act),
    };
  }

  // Act 4 (and Act 8, 12...): The Ashen Sanctum (Brimstone Demon-Cat Cult)
  const stages: [StageConfig, StageConfig, StageConfig, StageConfig] = [
    {
      id: `act${act}-1`,
      actNumber: act,
      stageIndex: 1,
      code: `${act}-1`,
      name: 'Cursed Cloister',
      subtitle: 'Brimstone Shrieker-Imps blinking through shadow rifts & ember crosses',
      biomeId: 'ashen_sanctum',
      areaLevel: getStageAreaLevel(act, 1),
      isBossStage: false,
      preFinaleWaves: 2,
      totalWaves: 3,
      emphasisEnemyKind: 'hell_imp',
      emphasisLabel: 'Brimstone Blink-Imps',
      finaleEnemyKind: 'hell_imp',
      finaleName: `Rakan-hiss the Cursed${rankSuffix}`,
      dropBias: 'weapon',
      dropBiasLabel: '+Weapons',
      dropBiasDetail: formatDropBiasDetail('weapon'),
      finalePlusOneChance: 0.25,
      finaleChaseBonusMin: 1,
      finaleChaseBonusMax: 1,
    },
    {
      id: `act${act}-2`,
      actNumber: act,
      stageIndex: 2,
      code: `${act}-2`,
      name: 'The Meat-Hook Nave',
      subtitle: 'Iron-Maw Gargoyles hurling crossing bone-scythes & cathedral chain-hooks',
      biomeId: 'ashen_sanctum',
      areaLevel: getStageAreaLevel(act, 2),
      isBossStage: false,
      preFinaleWaves: 2,
      totalWaves: 3,
      emphasisEnemyKind: 'hell_gargoyle',
      emphasisLabel: 'Iron-Maw Gargoyles',
      finaleEnemyKind: 'hell_gargoyle',
      finaleName: `The Scratcher${rankSuffix}`,
      dropBias: 'projectile',
      dropBiasLabel: '+Projectiles',
      dropBiasDetail: formatDropBiasDetail('projectile'),
      finalePlusOneChance: 0.25,
      finaleChaseBonusMin: 1,
      finaleChaseBonusMax: 1,
    },
    {
      id: `act${act}-3`,
      actNumber: act,
      stageIndex: 3,
      code: `${act}-3`,
      name: 'Crimson Reliquary',
      subtitle: 'Blood-Sigil Warlocks channeling pentagram seals & cursed blood-waves',
      biomeId: 'ashen_sanctum',
      areaLevel: getStageAreaLevel(act, 3),
      isBossStage: false,
      preFinaleWaves: 3,
      totalWaves: 4,
      emphasisEnemyKind: 'hell_warlock',
      emphasisLabel: 'Blood-Sigil Ritualists',
      finaleEnemyKind: 'hell_warlock',
      finaleName: `Arch-Tabby Mal-feline${rankSuffix}`,
      dropBias: 'defense',
      dropBiasLabel: '+Defense',
      dropBiasDetail: formatDropBiasDetail('defense'),
      finalePlusOneChance: 0.25,
      finaleChaseBonusMin: 1,
      finaleChaseBonusMax: 1,
    },
    {
      id: `act${act}-4`,
      actNumber: act,
      stageIndex: 4,
      code: `${act}-4`,
      name: 'Throne of Purr-dition',
      subtitle: '3 intense waves guarding the Crimson Sovereign',
      biomeId: 'ashen_sanctum',
      areaLevel: getStageAreaLevel(act, 4),
      isBossStage: true,
      preFinaleWaves: 3,
      totalWaves: 4,
      emphasisLabel: 'Brimstone Legion',
      finaleEnemyKind: 'boss_purrdition',
      finaleName: `Lord Purr-dition${rankSuffix}`,
      dropBias: 'boss',
      dropBiasLabel: 'Boss Spoils',
      dropBiasDetail: formatDropBiasDetail('boss'),
      finalePlusOneChance: ACT_BOSS_CHASE_CHANCE,
      finaleChaseBonusMin: ACT_BOSS_CHASE_MIN_BONUS,
      finaleChaseBonusMax: ACT_BOSS_CHASE_MAX_BONUS,
    },
  ];

  return {
    actNumber: act,
    name: isEscalatedRepeat ? `Act ${act}: The Ashen Sanctum${rankSuffix}` : 'Act 4: The Ashen Sanctum',
    themeLabel: 'Ashen Sanctum Demon-Cats',
    biomeId: 'ashen_sanctum',
    areaLevel: levelRange.min,
    minAreaLevel: levelRange.min,
    maxAreaLevel: levelRange.max,
    isEscalatedRepeat,
    accentHex: '#DC2626',
    stages,
    unlocks: getActUnlockSummary(act),
  };
}

// ==================== THE ENDLESS DARK (STAGES 1–50 · LV 41–90) ====================

export const ENDLESS_DARK_MAX_STAGE = 50;
/** First Endless Dark depth where fixed Tier-2 Act 1–4 guest packs begin appearing alongside Void squads. */
export const ENDLESS_DARK_T2_START_DEPTH = 15;

export type Tier2GuestEnemyKind =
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
  | 'hell_warlock';

const T2_KIND_TO_ACT: Record<Tier2GuestEnemyKind, number> = {
  tabby_scout: 1,
  calico_bomber: 1,
  siamese_sniper: 1,
  spider_skitter: 2,
  spider_weaver: 2,
  spider_fang: 2,
  magma_lynx: 3,
  magma_tortie: 3,
  magma_caracal: 3,
  hell_imp: 4,
  hell_gargoyle: 4,
  hell_warlock: 4,
};

interface FixedTier2PackSpec {
  kinds: Tier2GuestEnemyKind[];
  label: string;
}

/**
 * Deterministic fixed-to-map Tier-2 guest packs for Depths 15–50.
 * Each Endless Dark stage (Depth 15+) gets 1 cohesive fixed pack (often cross-Act mixes)
 * so every map has a recognizable tactical identity instead of random per-run rolls.
 */
const STRATUM_2_T2_PACKS: ReadonlyArray<FixedTier2PackSpec> = [
  // Depth 15 debut ("nothing makes sense anymore"): Sky Armada + Cavern Brood together in space
  { kinds: ['tabby_scout', 'spider_skitter'], label: 'T2 Armada & Skitter Pack' },
  { kinds: ['calico_bomber', 'siamese_sniper'], label: 'T2 Sky Bomber Picket' },
  { kinds: ['spider_weaver', 'spider_fang'], label: 'T2 Crystal Web Brood' },
  { kinds: ['tabby_scout', 'spider_fang'], label: 'T2 Scout & Fang Raiders' },
  { kinds: ['calico_bomber', 'spider_weaver'], label: 'T2 Heavy Flak & Weavers' },
  { kinds: ['siamese_sniper', 'spider_skitter'], label: 'T2 Snipers & Skitter Pack' },
];

const STRATUM_3_T2_PACKS: ReadonlyArray<FixedTier2PackSpec> = [
  { kinds: ['magma_lynx', 'tabby_scout'], label: 'T2 Cinder-Drake & Scouts' },
  { kinds: ['magma_tortie', 'calico_bomber'], label: 'T2 Furnace & Flak Heavies' },
  { kinds: ['magma_caracal', 'spider_fang'], label: 'T2 Pyro-Caracal & Fangs' },
  { kinds: ['magma_lynx', 'spider_weaver'], label: 'T2 Drake & Silk Weavers' },
  { kinds: ['magma_tortie', 'magma_caracal'], label: 'T2 Molten Forge-Guard' },
  { kinds: ['siamese_sniper', 'magma_caracal'], label: 'T2 Sniper & Flame Weavers' },
  { kinds: ['spider_skitter', 'magma_lynx'], label: 'T2 Cavern & Cinder Swarm' },
  { kinds: ['calico_bomber', 'magma_tortie'], label: 'T2 Caldera Bombardiers' },
  { kinds: ['magma_lynx', 'siamese_sniper'], label: 'T2 Scorch & Marksman Wing' },
  { kinds: ['magma_tortie', 'spider_fang'], label: 'T2 Crucible Ambush Pack' },
];

const STRATUM_4_5_T2_PACKS: ReadonlyArray<FixedTier2PackSpec> = [
  { kinds: ['hell_imp', 'spider_skitter'], label: 'T2 Blink-Imp & Skitters' },
  { kinds: ['hell_gargoyle', 'magma_tortie'], label: 'T2 Chain-Hook & Furnace Pack' },
  { kinds: ['hell_warlock', 'siamese_sniper'], label: 'T2 Warlock & Sniper Coven' },
  { kinds: ['hell_imp', 'magma_caracal'], label: 'T2 Rift-Imp & Flame Pack' },
  { kinds: ['hell_gargoyle', 'spider_weaver'], label: 'T2 Hook-Gargoyle & Weavers' },
  { kinds: ['hell_warlock', 'calico_bomber'], label: 'T2 Sigil & Heavy Bombers' },
  { kinds: ['hell_gargoyle', 'hell_imp'], label: 'T2 Sanctum Vanguard' },
  { kinds: ['hell_warlock', 'magma_lynx'], label: 'T2 Ritualist & Cinder Drakes' },
  { kinds: ['hell_gargoyle', 'tabby_scout'], label: 'T2 Iron-Maw & Scout Wing' },
  { kinds: ['hell_warlock', 'hell_gargoyle'], label: 'T2 High Sanctum Cohort' },
];

export function getFixedTier2PackForDepth(depth: number): FixedTier2PackSpec | null {
  if (depth < ENDLESS_DARK_T2_START_DEPTH) return null;
  if (depth <= 20) {
    return STRATUM_2_T2_PACKS[(depth - ENDLESS_DARK_T2_START_DEPTH) % STRATUM_2_T2_PACKS.length];
  }
  if (depth <= 30) {
    return STRATUM_3_T2_PACKS[(depth - 21) % STRATUM_3_T2_PACKS.length];
  }
  return STRATUM_4_5_T2_PACKS[(depth - 31) % STRATUM_4_5_T2_PACKS.length];
}

export interface EndlessDarkStratumMeta {
  stratum: 1 | 2 | 3 | 4 | 5;
  roman: 'I' | 'II' | 'III' | 'IV' | 'V';
  name: string;
  subtitle: string;
  depthStart: number;
  depthEnd: number;
  minLevel: number;
  maxLevel: number;
  tier2PoolActs: number[];
  t2MixRatio: number;
  nyxTitle: string;
  depthMetersLabel: string;
}

export const ENDLESS_DARK_STRATA: ReadonlyArray<EndlessDarkStratumMeta> = [
  {
    stratum: 1,
    roman: 'I',
    name: 'Outer Rim',
    subtitle: 'Pure Void patrols beyond the Sanctum breach',
    depthStart: 1,
    depthEnd: 10,
    minLevel: 41,
    maxLevel: 50,
    tier2PoolActs: [],
    t2MixRatio: 0,
    nyxTitle: 'Arch-Baroness Nyx · Form I (Eclipse Vanguard)',
    depthMetersLabel: '-4,500m',
  },
  {
    stratum: 2,
    roman: 'II',
    name: 'Twilight Echoes',
    subtitle: 'Abyssal Maw-Lynxes awaken alongside Tier-2 Cavern & Sky packs',
    depthStart: 11,
    depthEnd: 20,
    minLevel: 51,
    maxLevel: 60,
    tier2PoolActs: [1, 2],
    t2MixRatio: 0.36,
    nyxTitle: 'Arch-Baroness Nyx · Form II (Gravity Well)',
    depthMetersLabel: '-6,200m',
  },
  {
    stratum: 3,
    roman: 'III',
    name: 'Smoldering Abyss',
    subtitle: 'Ocular Rift-Siamese & Abyssal Maw-Lynxes join Tier-2 forge-guard',
    depthStart: 21,
    depthEnd: 30,
    minLevel: 61,
    maxLevel: 70,
    tier2PoolActs: [1, 2, 3],
    t2MixRatio: 0.45,
    nyxTitle: 'Arch-Baroness Nyx · Form III (Astrolabe Sovereign)',
    depthMetersLabel: '-8,000m',
  },
  {
    stratum: 4,
    roman: 'IV',
    name: 'Sanctum Ruin',
    subtitle: 'Eldritch abyssal brood & Tier-2 Ashen Sanctum chain-hook cultists',
    depthStart: 31,
    depthEnd: 40,
    minLevel: 71,
    maxLevel: 80,
    tier2PoolActs: [1, 2, 3, 4],
    t2MixRatio: 0.5,
    nyxTitle: 'Arch-Baroness Nyx · Form IV (Rift-Walker)',
    depthMetersLabel: '-9,900m',
  },
  {
    stratum: 5,
    roman: 'V',
    name: 'Event Horizon',
    subtitle: 'Pinnacle eldritch abyssal gauntlet toward the Eclipse Throne',
    depthStart: 41,
    depthEnd: 50,
    minLevel: 81,
    maxLevel: 90,
    tier2PoolActs: [1, 2, 3, 4],
    t2MixRatio: 0.55,
    nyxTitle: 'Arch-Baroness Nyx · Form V (Eclipse Ascendant)',
    depthMetersLabel: '-12,000m',
  },
];

export function getEndlessDarkStratum(depth: number): EndlessDarkStratumMeta {
  const clamped = Math.max(1, Math.min(ENDLESS_DARK_MAX_STAGE, Math.floor(depth)));
  const idx = Math.min(4, Math.floor((clamped - 1) / 10));
  return ENDLESS_DARK_STRATA[idx];
}

const ENDLESS_STAGE_PREFIXES = [
  'Sable Drift',
  'Umbral Trench',
  'Astrolabe Wake',
  'Eclipse Shoal',
  'Hollow Meridian',
  'Nocturne Reach',
  'Starless Gorge',
  'Veiled Perigee',
  'Penumbra Gate',
] as const;

const ENDLESS_BOSS_NAMES: Record<1 | 2 | 3 | 4 | 5, { name: string; subtitle: string }> = {
  1: {
    name: 'First Eclipse Anchorage',
    subtitle: 'Arch-Baroness Nyx Form I · Orbital crescent volleys & Sphynx escorts',
  },
  2: {
    name: 'Well of Lost Bearings',
    subtitle: 'Arch-Baroness Nyx Form II · Singularity gravity wells & Void barrage',
  },
  3: {
    name: 'The Brass Meridian',
    subtitle: 'Arch-Baroness Nyx Form III · Twin sweeping astrolabe eclipse beams',
  },
  4: {
    name: 'Shattered Horizon Vault',
    subtitle: 'Arch-Baroness Nyx Form IV · Rift-step relocations & T2 Void retinue',
  },
  5: {
    name: 'Crown of the Endless Dark',
    subtitle: 'Arch-Baroness Nyx Form V · Pinnacle 3-phase Eclipse Dreadnought',
  },
};

const VOID_REGULAR_ROTATION: ReadonlyArray<{
  kind: 'void_sphynx' | 'void_maine_coon' | 'void_tuxedo' | 'eldritch_mawcat' | 'eldritch_ocular';
  label: string;
  minibossTitle: string;
  blurb: string;
  minDepth: number;
}> = [
  {
    kind: 'void_sphynx',
    label: 'Void-Walker Sphynxes',
    minibossTitle: 'Phase-Stalker Sphynx',
    blurb: 'Phase-slip Sphynx flankers & silver crescent shards',
    minDepth: 1,
  },
  {
    kind: 'void_maine_coon',
    label: 'Abyssal Maine Coons',
    minibossTitle: 'Dread-Mane Sovereign',
    blurb: 'Armored Maine Coons lobbing splitting singularity orbs',
    minDepth: 1,
  },
  {
    kind: 'void_tuxedo',
    label: 'Eclipse Tuxedo Duelists',
    minibossTitle: 'Monocle Ace of Null',
    blurb: 'Precision Tuxedo marksmen threading twin eclipse lances',
    minDepth: 1,
  },
  {
    kind: 'eldritch_mawcat',
    label: 'Abyssal Maw-Lynxes',
    minibossTitle: 'Maw-Archon Lynx',
    blurb: 'Eldritch fissure-fanged lynxes snapping converging pincer jaws',
    minDepth: 11,
  },
  {
    kind: 'eldritch_ocular',
    label: 'Ocular Rift-Siamese',
    minibossTitle: 'All-Seeing Rift-Siamese',
    blurb: 'Astral Siamese sentinels projecting flanking X-cross eye-relays',
    minDepth: 21,
  },
];

const ENDLESS_BIAS_CYCLE: ReadonlyArray<{ bias: DropBias; label: string }> = [
  { bias: 'projectile', label: '+Projectiles' },
  { bias: 'module', label: '+Modules' },
  { bias: 'defense', label: '+Defense' },
  { bias: 'weapon', label: '+Weapons' },
];

const ENDLESS_T2_MIDBOSS_SPECS: Record<
  1 | 2 | 3 | 4 | 5,
  {
    kind: 'boss_zeppelin' | 'boss_arachne' | 'boss_ignis' | 'boss_purrdition' | 'boss_vault_king';
    stageName: string;
    bossName: string;
    subtitle: string;
  }
> = {
  1: {
    kind: 'boss_zeppelin',
    stageName: 'Eclipse Dreadnought Wake',
    bossName: 'Void-Touched Baron von Whiskers',
    subtitle: 'T2 Void Boss · Continuous Eclipse Broadside streams & void-wake yarn-balls',
  },
  2: {
    kind: 'boss_arachne',
    stageName: 'Abyssal Web-Loom',
    bossName: 'Void-Touched Arachne von Silk',
    subtitle: 'T2 Void Boss · Rift-silk Echo Skewers, tripwire looms & void brood hatchlings',
  },
  3: {
    kind: 'boss_ignis',
    stageName: 'Null-Core Crucible',
    bossName: 'Void-Touched Ignis von Vulcan',
    subtitle: 'T2 Void Boss · Twin Crucible chain-slams & dorsal smokestack ember-rain',
  },
  4: {
    kind: 'boss_purrdition',
    stageName: 'Ashen Rift Throne',
    bossName: 'Void-Touched Lord Purr-dition',
    subtitle: 'T2 Void Boss · Forked twin Void-Astrolabe hoses & rotating-gate rift cages',
  },
  5: {
    kind: 'boss_vault_king',
    stageName: 'Gilded Vault Horizon',
    bossName: 'Grand Sovereign Bullion',
    subtitle: 'Pinnacle Vault Boss · 4-cannon gilded coin cascades & bullion lockbox seals guarding Nyx Form V',
  },
};

export function getEndlessDarkStageConfig(depth: number): StageConfig {
  const safeDepth = Math.max(1, Math.min(ENDLESS_DARK_MAX_STAGE, Math.floor(depth)));
  const stratum = getEndlessDarkStratum(safeDepth);
  const areaLevel = 40 + safeDepth;
  const isNyxBossStage = safeDepth % 10 === 0;
  const isMidVoidBossStage = safeDepth % 10 === 5;
  const evolutionTier = (Math.min(5, Math.ceil(safeDepth / 10)) as 1 | 2 | 3 | 4 | 5);
  const withinStratumIdx = ((safeDepth - 1) % 10); // 0..9
  const pseudoStageIndex = (isNyxBossStage || isMidVoidBossStage
    ? 4
    : Math.min(3, Math.floor(withinStratumIdx / 3) + 1)) as
    | 1
    | 2
    | 3
    | 4;
  const pseudoActNumber = 4 + stratum.stratum; // 5..9 for telemetry/loot progression context
  const fixedPack = getFixedTier2PackForDepth(safeDepth);
  const tier2PackKinds = fixedPack ? [...fixedPack.kinds] : [];
  const tier2PackLabel = fixedPack?.label;
  const tier2PoolActs = fixedPack
    ? Array.from(new Set(fixedPack.kinds.map((k) => T2_KIND_TO_ACT[k]))).sort((a, b) => a - b)
    : [];

  if (isNyxBossStage) {
    const bossMeta = ENDLESS_BOSS_NAMES[evolutionTier];
    return {
      id: `dark-${safeDepth}`,
      actNumber: pseudoActNumber,
      stageIndex: 4,
      code: `D-${safeDepth}`,
      name: bossMeta.name,
      subtitle: tier2PackLabel ? `${bossMeta.subtitle} · ${tier2PackLabel}` : bossMeta.subtitle,
      biomeId: 'endless_dark',
      areaLevel,
      isBossStage: true,
      preFinaleWaves: 4,
      totalWaves: 5,
      emphasisLabel: tier2PackLabel
        ? `Void Armada + ${tier2PackLabel}`
        : 'Pure Void Armada',
      finaleEnemyKind: 'boss_nyx_void',
      finaleName: stratum.nyxTitle,
      dropBias: 'boss',
      dropBiasLabel: 'Boss Spoils',
      dropBiasDetail: 'Boss Spoils: high rarity & chase iLvl up to Lv 90',
      finalePlusOneChance: ACT_BOSS_CHASE_CHANCE,
      finaleChaseBonusMin: ENDLESS_BOSS_CHASE_MIN_BONUS,
      finaleChaseBonusMax: ENDLESS_BOSS_CHASE_MAX_BONUS,
      isEndlessDark: true,
      endlessDepth: safeDepth,
      darkStratum: stratum.stratum,
      bossEvolutionTier: evolutionTier,
      tier2PoolActs,
      tier2PackKinds,
      tier2PackLabel,
      activityTag: null,
    };
  }

  if (isMidVoidBossStage) {
    const t2Boss = ENDLESS_T2_MIDBOSS_SPECS[evolutionTier];
    return {
      id: `dark-${safeDepth}`,
      actNumber: pseudoActNumber,
      stageIndex: 4,
      code: `D-${safeDepth}`,
      name: t2Boss.stageName,
      subtitle: tier2PackLabel ? `${t2Boss.subtitle} · ${tier2PackLabel}` : t2Boss.subtitle,
      biomeId: 'endless_dark',
      areaLevel,
      isBossStage: true,
      isTier2Boss: true,
      preFinaleWaves: 4,
      totalWaves: 5,
      emphasisLabel: tier2PackLabel
        ? `Void Armada + ${tier2PackLabel}`
        : 'Void-Touched Vanguard',
      finaleEnemyKind: t2Boss.kind,
      finaleName: t2Boss.bossName,
      dropBias: 'boss',
      dropBiasLabel: 'Void Boss',
      dropBiasDetail: 'T2 Void Boss Spoils: high rarity & chase iLvl up to Lv 90',
      finalePlusOneChance: ACT_BOSS_CHASE_CHANCE,
      finaleChaseBonusMin: ENDLESS_BOSS_CHASE_MIN_BONUS,
      finaleChaseBonusMax: ENDLESS_BOSS_CHASE_MAX_BONUS,
      isEndlessDark: true,
      endlessDepth: safeDepth,
      darkStratum: stratum.stratum,
      tier2PoolActs,
      tier2PackKinds,
      tier2PackLabel,
      activityTag: null,
    };
  }

  const availableFocusPool = VOID_REGULAR_ROTATION.filter((entry) => safeDepth >= entry.minDepth);
  const focus = availableFocusPool[(safeDepth - 1) % availableFocusPool.length];
  const biasEntry = ENDLESS_BIAS_CYCLE[(safeDepth - 1) % ENDLESS_BIAS_CYCLE.length];
  const prefix = ENDLESS_STAGE_PREFIXES[withinStratumIdx % ENDLESS_STAGE_PREFIXES.length];
  const t2Suffix = tier2PackLabel ? ` + ${tier2PackLabel}` : '';

  return {
    id: `dark-${safeDepth}`,
    actNumber: pseudoActNumber,
    stageIndex: pseudoStageIndex,
    code: `D-${safeDepth}`,
    name: `${prefix} ${stratum.roman}`,
    subtitle: `${focus.blurb}${t2Suffix}`,
    biomeId: 'endless_dark',
    areaLevel,
    isBossStage: false,
    preFinaleWaves: 4,
    totalWaves: 5,
    emphasisEnemyKind: focus.kind,
    emphasisLabel: focus.label,
    finaleEnemyKind: focus.kind,
    finaleName: `${focus.minibossTitle} · Depth ${safeDepth}`,
    dropBias: biasEntry.bias,
    dropBiasLabel: biasEntry.label,
    dropBiasDetail: formatDropBiasDetail(biasEntry.bias),
    finalePlusOneChance: 0.3,
    finaleChaseBonusMin: 1,
    finaleChaseBonusMax: 2,
    isEndlessDark: true,
    endlessDepth: safeDepth,
    darkStratum: stratum.stratum,
    tier2PoolActs,
    tier2PackKinds,
    tier2PackLabel,
    activityTag: null,
  };
}

export function isEndlessDarkUnlocked(clearedStageIds: string[]): boolean {
  return clearedStageIds.includes('act4-4');
}

/** Returns 0 if locked, or 1..50 for the deepest unlocked Endless Dark stage. */
export function getHighestUnlockedDarkStage(clearedStageIds: string[]): number {
  if (!isEndlessDarkUnlocked(clearedStageIds)) return 0;
  let maxCleared = 0;
  for (const id of clearedStageIds) {
    const m = /^dark-(\d+)$/.exec(id);
    if (m) {
      const d = parseInt(m[1], 10);
      if (d > maxCleared) maxCleared = d;
    }
  }
  return Math.min(ENDLESS_DARK_MAX_STAGE, maxCleared + 1);
}

export function getStageConfig(actNumber: number, stageIndex: 1 | 2 | 3 | 4): StageConfig {
  const act = getActConfig(actNumber);
  return act.stages[stageIndex - 1];
}

/**
 * Builds a StageConfig for a specific Final Maw infinite descent depth (M-1, M-2, ...).
 * Regular depths run 2 brisk Shard-harvest waves; every 5th depth pits Barnaby against
 * Leviathan-Cat Charybdis for Boss-Only Chase Drops.
 */
export function buildFinalMawStageConfig(depth: number): StageConfig {
  const safeDepth = Math.max(1, Math.floor(depth));
  const areaLevel = getMawAreaLevel(safeDepth);
  const isBoss = isMawBossDepth(safeDepth);
  const rotation: Array<{
    kind: 'eldritch_mawcat' | 'void_maine_coon' | 'eldritch_ocular' | 'void_sphynx' | 'void_tuxedo';
    label: string;
    title: string;
  }> = [
    { kind: 'eldritch_mawcat', label: 'Abyssal Maw-Lynxes', title: 'Trench Maw-Archon' },
    { kind: 'eldritch_ocular', label: 'Ocular Rift-Siamese', title: 'Abyssal Rift-Seer' },
    { kind: 'void_maine_coon', label: 'Abyssal Maine Coons', title: 'Hadal Dread-Mane' },
    { kind: 'void_sphynx', label: 'Void-Walker Sphynxes', title: 'Benthic Phase-Stalker' },
    { kind: 'void_tuxedo', label: 'Eclipse Tuxedo Duelists', title: 'Trench Monocle Ace' },
  ];
  const pick = rotation[(safeDepth - 1) % rotation.length];
  const tier2Pack = STRATUM_4_5_T2_PACKS[(safeDepth - 1) % STRATUM_4_5_T2_PACKS.length];

  return {
    id: `maw-${safeDepth}`,
    actNumber: 10,
    stageIndex: isBoss ? 4 : (((safeDepth - 1) % 3) + 1 as 1 | 2 | 3),
    code: `M-${safeDepth}`,
    name: isBoss ? `Charybdis Trench · M-${safeDepth}` : `Abyssal Descent · M-${safeDepth}`,
    subtitle: isBoss
      ? 'Leviathan-Cat Charybdis · Boss-Only Chase Drops & 5× Shard Jackpot'
      : `2 Abyssal Shard Waves · Zero Gear Clutter · Lv ${areaLevel}`,
    biomeId: 'final_maw',
    areaLevel,
    isBossStage: isBoss,
    preFinaleWaves: isBoss ? 1 : 2,
    totalWaves: 2,
    emphasisEnemyKind: isBoss ? undefined : pick.kind,
    emphasisLabel: isBoss ? 'Abyssal Vanguard' : pick.label,
    finaleEnemyKind: isBoss ? 'boss_maw_leviathan' : pick.kind,
    finaleName: isBoss
      ? `Leviathan-Cat Charybdis · M-${safeDepth}`
      : `${pick.title} · M-${safeDepth}`,
    dropBias: 'boss',
    dropBiasLabel: isBoss ? 'Maw Boss Chase' : 'Abyssal Shards',
    dropBiasDetail: isBoss
      ? 'Guaranteed Forge Tool(s), Specialized Weapon Chassis chance & 5× Shards'
      : 'Pure Abyssal Shard harvest (zero gear clutter)',
    finalePlusOneChance: 1.0,
    finaleChaseBonusMin: 2,
    finaleChaseBonusMax: 6,
    isEndlessDark: true,
    isFinalMaw: true,
    mawDepth: safeDepth,
    endlessDepth: 50,
    darkStratum: 5,
    tier2PoolActs: [1, 2, 3, 4],
    tier2PackKinds: [...tier2Pack.kinds],
    tier2PackLabel: tier2Pack.label,
    activityTag: 'final_maw',
  };
}

// ==================== THE ETERNAL LIGHT (RADIANT SPIRE · L-1..L-10 × CROWNS I–V) ====================

interface EternalLightStageSpec {
  stageNum: number;
  name: string;
  subtitle: string;
  isBoss: boolean;
  solariusAspect?: 1 | 2;
  emphasisKind?: 'light_seraph_ragdoll' | 'light_bastion_shorthair' | 'light_oracle_birman';
  emphasisLabel: string;
  finaleKind:
    | 'light_seraph_ragdoll'
    | 'light_bastion_shorthair'
    | 'light_oracle_birman'
    | 'boss_solarius_light';
  finaleTitle: string;
  dropBias: DropBias;
  dropBiasLabel: string;
}

const ETERNAL_LIGHT_SPIRE_SPECS: ReadonlyArray<EternalLightStageSpec> = [
  {
    stageNum: 1,
    name: 'Threshold Cloister',
    subtitle: 'Choir-Hawk Ragdolls anchoring delayed prism tripwire lattices',
    isBoss: false,
    emphasisKind: 'light_seraph_ragdoll',
    emphasisLabel: 'Choir-Hawk Ragdolls',
    finaleKind: 'light_seraph_ragdoll',
    finaleTitle: 'Cantor Ragdoll Seraph',
    dropBias: 'projectile',
    dropBiasLabel: 'Seals · Maw Catalysts',
  },
  {
    stageNum: 2,
    name: 'Sun-Buckler Nave',
    subtitle: 'Bastion Shorthairs deflecting frontal fire & banking ricochet sun-discs',
    isBoss: false,
    emphasisKind: 'light_bastion_shorthair',
    emphasisLabel: 'Bastion Shorthairs',
    finaleKind: 'light_bastion_shorthair',
    finaleTitle: 'Aegis-Marshal Shorthair',
    dropBias: 'defense',
    dropBiasLabel: 'Seals · Maw Catalysts',
  },
  {
    stageNum: 3,
    name: 'Astrolabe Gallery',
    subtitle: 'Oracle Birmans pulsing notched halo-mines & curving solar sickles',
    isBoss: false,
    emphasisKind: 'light_oracle_birman',
    emphasisLabel: 'Oracle Birmans',
    finaleKind: 'light_oracle_birman',
    finaleTitle: 'High Oracle Birman',
    dropBias: 'module',
    dropBiasLabel: 'Seals · Maw Catalysts',
  },
  {
    stageNum: 4,
    name: 'Refraction Belfry',
    subtitle: 'Mixed Celestial Choir converging prism lanes & buckler walls',
    isBoss: false,
    emphasisKind: 'light_seraph_ragdoll',
    emphasisLabel: 'Mixed Celestial Choir',
    finaleKind: 'light_bastion_shorthair',
    finaleTitle: 'Cathedral Bulwark Warden',
    dropBias: 'weapon',
    dropBiasLabel: 'Seals · Maw Catalysts',
  },
  {
    stageNum: 5,
    name: 'Herald’s Transept',
    subtitle: 'Arch-Seraph Solarius (Aspect I · Free) · Guaranteed Maw Catalyst & 1st-Clear Keystone Relic',
    isBoss: true,
    solariusAspect: 1,
    emphasisLabel: 'Solar Herald Vanguard',
    finaleKind: 'boss_solarius_light',
    finaleTitle: 'Arch-Seraph Solarius · Aspect I (Solar Herald)',
    dropBias: 'boss',
    dropBiasLabel: 'Keystone · Catalyst · iLvl ≤90',
  },
  {
    stageNum: 6,
    name: 'Gilded Rose-Window',
    subtitle: 'High-altitude Oracle halo-rings & banking sun-disc crossfire',
    isBoss: false,
    emphasisKind: 'light_oracle_birman',
    emphasisLabel: 'Oracle Birmans',
    finaleKind: 'light_oracle_birman',
    finaleTitle: 'Rose-Window Matriarch',
    dropBias: 'projectile',
    dropBiasLabel: 'Seals · Maw Catalysts',
  },
  {
    stageNum: 7,
    name: 'Sanctuary Buttress',
    subtitle: 'Armored Bastion formations locking mid-lane deflection corridors',
    isBoss: false,
    emphasisKind: 'light_bastion_shorthair',
    emphasisLabel: 'Bastion Shorthairs',
    finaleKind: 'light_bastion_shorthair',
    finaleTitle: 'Solar Phalanx Commander',
    dropBias: 'defense',
    dropBiasLabel: 'Seals · Maw Catalysts',
  },
  {
    stageNum: 8,
    name: 'Choir-Loft Meridian',
    subtitle: 'Rapid Choir-Hawk tripwire webs layered over Oracle sickles',
    isBoss: false,
    emphasisKind: 'light_seraph_ragdoll',
    emphasisLabel: 'Choir-Hawk Ragdolls',
    finaleKind: 'light_seraph_ragdoll',
    finaleTitle: 'Arch-Cantor Seraph',
    dropBias: 'module',
    dropBiasLabel: 'Seals · Maw Catalysts',
  },
  {
    stageNum: 9,
    name: 'Apse of Pure Gold',
    subtitle: 'Full Celestial Choir guard before the Crown of Dawn',
    isBoss: false,
    emphasisKind: 'light_oracle_birman',
    emphasisLabel: 'Full Celestial Choir',
    finaleKind: 'light_oracle_birman',
    finaleTitle: 'Grand Astrolabe Seer',
    dropBias: 'weapon',
    dropBiasLabel: 'Seals · Maw Catalysts',
  },
  {
    stageNum: 10,
    name: 'Crown of Dawn',
    subtitle: 'Arch-Seraph Solarius (Apex · 1 Solar Signet) · High-iLvl Loot Shower, Exclusive Chassis & Maw Unlocks',
    isBoss: true,
    solariusAspect: 2,
    emphasisLabel: 'Radiant Spire Guard',
    finaleKind: 'boss_solarius_light',
    finaleTitle: 'Arch-Seraph Solarius · Crown of Dawn',
    dropBias: 'boss',
    dropBiasLabel: '1 Signet · Apex Loot & Maw Unlocks',
  },
];

export function getEternalLightStageConfig(
  stageNum: number,
  crown: EternalLightCrown = 1
): StageConfig {
  const safeStage = Math.max(1, Math.min(ETERNAL_LIGHT_MAX_STAGE, Math.floor(stageNum)));
  const safeCrown = clampEternalLightCrown(crown);
  const spec = ETERNAL_LIGHT_SPIRE_SPECS[safeStage - 1];
  const crownMeta = getEternalLightCrownMeta(safeCrown);
  const areaLevel = getEternalLightAreaLevel(safeStage, safeCrown);
  const pseudoStageIndex = (spec.isBoss ? 4 : Math.min(3, Math.ceil((safeStage % 5) / 2))) as
    | 1
    | 2
    | 3
    | 4;

  return {
    id: formatEternalLightStageId(safeStage, safeCrown),
    actNumber: 10 + safeCrown, // 11..15 for telemetry context
    stageIndex: pseudoStageIndex,
    code: `L-${safeStage}`,
    name: spec.name,
    subtitle: `${spec.subtitle} · Crown ${crownMeta.roman} (${crownMeta.sealMult.toFixed(2).replace(/\.00$/, '')}× Seals)`,
    biomeId: 'eternal_light',
    areaLevel,
    isBossStage: spec.isBoss,
    preFinaleWaves: 4,
    totalWaves: 5,
    emphasisEnemyKind: spec.emphasisKind,
    emphasisLabel: spec.emphasisLabel,
    finaleEnemyKind: spec.finaleKind,
    finaleName: `${spec.finaleTitle} · Crown ${crownMeta.roman}`,
    dropBias: spec.dropBias,
    dropBiasLabel: spec.dropBiasLabel,
    dropBiasDetail:
      safeStage === 10
        ? (() => {
            const range = getApexSolariusDropIlvlRange(safeCrown);
            return `Requires 1 Solar Signet · Drops 5–6 items (iLvl ${range.minIlvl}–${range.maxIlvl}), Exclusive Chassis, 2× Maw Catalysts & Keystone Relic`;
          })()
        : spec.isBoss
          ? `Free Boss · Guaranteed 1× Maw Catalyst, Keystone Relic chase, Solar Seals & iLvl ≤${ETERNAL_LIGHT_NON_APEX_ILVL_CAP} drops`
          : `Solar Seals (${crownMeta.sealMult}× Crown ${crownMeta.roman}), Maw Catalysts & Miniboss Keystone Relic chase (no standard gear drops)`,
    finalePlusOneChance: spec.isBoss ? ACT_BOSS_CHASE_CHANCE : 0.35,
    finaleChaseBonusMin: spec.isBoss ? 2 : 1,
    finaleChaseBonusMax: spec.isBoss ? 4 : 2,
    isEndlessDark: false,
    isEternalLight: true,
    lightStageIndex: safeStage,
    lightCrown: safeCrown,
    solariusAspect: spec.solariusAspect,
    activityTag: 'eternal_light',
  };
}

export function getEternalLightStagesForCrown(crown: EternalLightCrown): StageConfig[] {
  const safeCrown = clampEternalLightCrown(crown);
  const out: StageConfig[] = [];
  for (let s = 1; s <= ETERNAL_LIGHT_MAX_STAGE; s += 1) {
    out.push(getEternalLightStageConfig(s, safeCrown));
  }
  return out;
}

export function getStageById(stageId: string): StageConfig {
  const lightParsed = parseEternalLightStageId(stageId);
  if (lightParsed) {
    return getEternalLightStageConfig(lightParsed.stageNum, lightParsed.crown);
  }
  const mawMatch = /^maw-(\d+)$/.exec(stageId);
  if (mawMatch) {
    return buildFinalMawStageConfig(Math.max(1, parseInt(mawMatch[1], 10)));
  }
  const darkMatch = /^dark-(\d+)$/.exec(stageId);
  if (darkMatch) {
    const depth = Math.max(
      1,
      Math.min(ENDLESS_DARK_MAX_STAGE, parseInt(darkMatch[1], 10))
    );
    return getEndlessDarkStageConfig(depth);
  }
  const match = /^act(\d+)-([1-4])$/.exec(stageId);
  if (!match) return getStageConfig(1, 1);
  const actNum = Math.max(1, parseInt(match[1], 10));
  const stageIdx = Math.min(4, Math.max(1, parseInt(match[2], 10))) as 1 | 2 | 3 | 4;
  return getStageConfig(actNum, stageIdx);
}

export function isStageUnlocked(
  stage: StageConfig,
  highestUnlockedAct: number,
  clearedStageIds: string[]
): boolean {
  if (stage.isEternalLight && stage.lightStageIndex) {
    if (stage.lightStageIndex === 1) return true;
    const crown = stage.lightCrown ?? 1;
    return clearedStageIds.includes(formatEternalLightStageId(stage.lightStageIndex - 1, crown));
  }
  if (stage.isEndlessDark && stage.endlessDepth) {
    if (!isEndlessDarkUnlocked(clearedStageIds)) return false;
    if (stage.endlessDepth === 1) return true;
    return clearedStageIds.includes(`dark-${stage.endlessDepth - 1}`);
  }
  if (stage.actNumber > highestUnlockedAct) return false;
  if (stage.stageIndex === 1) return true;
  const prevId = `act${stage.actNumber}-${stage.stageIndex - 1}`;
  return clearedStageIds.includes(prevId);
}

export function getNextStageConfig(stage: StageConfig): StageConfig {
  if (stage.isEternalLight && stage.lightStageIndex) {
    const crown = stage.lightCrown ?? 1;
    if (stage.lightStageIndex < ETERNAL_LIGHT_MAX_STAGE) {
      return getEternalLightStageConfig(stage.lightStageIndex + 1, crown);
    }
    const nextCrown = clampEternalLightCrown(Math.min(5, crown + 1));
    return getEternalLightStageConfig(1, nextCrown);
  }
  if (stage.isEndlessDark && stage.endlessDepth) {
    return getEndlessDarkStageConfig(
      Math.min(ENDLESS_DARK_MAX_STAGE, stage.endlessDepth + 1)
    );
  }
  if (stage.actNumber === 4 && stage.stageIndex === 4) {
    return getEndlessDarkStageConfig(1);
  }
  if (stage.stageIndex < 4) {
    return getStageConfig(stage.actNumber, (stage.stageIndex + 1) as 1 | 2 | 3 | 4);
  }
  return getStageConfig(stage.actNumber + 1, 1);
}

/**
 * Returns the deepest currently accessible (frontier) stage across Campaign Acts 1–4
 * and The Endless Dark (Stages 1–50). Used to auto-scroll the Descent Map on open.
 */
export function getLatestAccessibleStage(
  highestUnlockedAct: number,
  clearedStageIds: string[]
): StageConfig {
  const darkFrontier = getHighestUnlockedDarkStage(clearedStageIds);
  if (darkFrontier > 0) {
    return getEndlessDarkStageConfig(darkFrontier);
  }
  const clampedAct = Math.max(1, Math.min(4, highestUnlockedAct));
  for (let s = 4; s >= 1; s -= 1) {
    const candidate = getStageConfig(clampedAct, s as 1 | 2 | 3 | 4);
    if (isStageUnlocked(candidate, clampedAct, clearedStageIds)) {
      return candidate;
    }
  }
  return getStageConfig(1, 1);
}

// ==================== DEVTOOL CURATED B-TIER ACT KITS ====================

export interface DevBTierKit {
  actNumber: number;
  highestUnlockedAct: number;
  clearedStageIds: string[];
  selectedStageId: string;
  weapons: WeaponItem[];
  equippedWeaponId: string;
  openSlots: Record<number, ModuleItem | null>;
  cargo: ModuleItem[];
  defenseGrid: DefenseGridState;
  cubeCargo: PowerCubeItem[];
  equippedRelics: Array<DefensiveRelicItem | null>;
  relicCargo: DefensiveRelicItem[];
  startingBrassScrip: number;
}

/**
 * Generates a realistic, solid B-tier loadout calibrated for entering `targetAct`.
 * Strictly obeys the Act's unlocked module pool, iLvl slot ladder, and defense scaling.
 */
export function buildDevBTierKitForAct(
  targetAct: number,
  stageIndex?: 1 | 2 | 3 | 4
): DevBTierKit {
  const act = Math.max(1, Math.min(6, Math.floor(targetAct)));
  const clearedStageIds: string[] = [];
  for (let a = 1; a < act; a += 1) {
    clearedStageIds.push(`act${a}-1`, `act${a}-2`, `act${a}-3`, `act${a}-4`);
  }

  // Stage-scaled gear level when stageIndex is supplied; otherwise mid-Act midpoint (Lv 5, 15, 25, 35...)
  const gearLevel = stageIndex
    ? getStageAreaLevel(act, stageIndex)
    : (act - 1) * 10 + 5;
  const mainRarity: Rarity = act <= 1 ? 'standard' : act <= 3 ? 'brass' : 'ace';
  const modRarity: Rarity = act <= 1 ? 'standard' : act <= 3 ? 'brass' : 'ace';
  const cubeRarity: Rarity = act <= 1 ? 'standard' : act <= 3 ? 'brass' : 'ace';

  const defense = createEmptyDefenseState(DEFAULT_GRID_ROWS, DEFAULT_GRID_COLS);
  const openSlots: Record<number, ModuleItem | null> = {};
  const cargo: ModuleItem[] = [];
  let weapon: WeaponItem;

  if (act === 1) {
    // Realistic mid-Act 1 B-tier: iLvl 5 3-slot Heavy -> Piercing -> Brass Rivet Bolt
    weapon = createWeaponItem('sopwith_rivet', 'brass', {
      forcedSlots: 3,
      forcedLockedSlots: {},
      itemLevel: gearLevel,
    });
    openSlots[0] = createModuleItem('heavy_brass', 'standard', false, gearLevel);
    openSlots[1] = createModuleItem('piercing_nose', 'standard', false, gearLevel);
    openSlots[2] = createModuleItem('rivet_bolt', 'brass', false, gearLevel);
    cargo.push(
      createModuleItem('arc_spark', 'standard', false, gearLevel),
      createModuleItem('flak_canister', 'standard', false, gearLevel),
      createModuleItem('on_kill_trigger', 'standard', false, gearLevel)
    );
    defense.grid.cells[0] = createPowerCubeItem('evasion', 'standard', {
      allowAffix: false,
      synergyId: 'wingtip_slipstream',
      itemLevel: gearLevel,
    });
    defense.grid.cells[1] = createPowerCubeItem('shield', 'standard', {
      allowAffix: false,
      synergyId: null,
      itemLevel: gearLevel,
    });
    defense.grid.cells[4] = createPowerCubeItem('hull', 'standard', {
      allowAffix: false,
      synergyId: null,
      itemLevel: gearLevel,
    });
  } else if (act === 2) {
    // Realistic Act 2 B-tier: iLvl 15 4-slot Brass Gale-Force Twin (Act 1+2 pool)
    weapon = createWeaponItem('galeforce_twin', 'brass', {
      forcedSlots: 4,
      forcedLockedSlots: {},
      itemLevel: gearLevel,
    });
    openSlots[0] = createModuleItem('twin_barrel', modRarity, false, gearLevel);
    openSlots[1] = createModuleItem('rivet_bolt', modRarity, false, gearLevel);
    openSlots[2] = createModuleItem('on_hit_trigger', modRarity, false, gearLevel);
    openSlots[3] = createModuleItem('arc_spark', modRarity, false, gearLevel);
    cargo.push(
      createModuleItem('sawtooth_disc', 'brass', false, gearLevel),
      createModuleItem('ricochet_rim', 'brass', false, gearLevel),
      createModuleItem('deadeye_lens', 'brass', false, gearLevel),
      createModuleItem('flak_canister', 'brass', false, gearLevel)
    );
    defense.grid.cells[0] = createPowerCubeItem('evasion', cubeRarity, {
      allowAffix: false,
      synergyId: 'wingtip_slipstream',
      itemLevel: gearLevel,
    });
    defense.grid.cells[1] = createPowerCubeItem('armor', cubeRarity, {
      allowAffix: false,
      synergyId: null,
      itemLevel: gearLevel,
    });
    defense.grid.cells[3] = createPowerCubeItem('shield', cubeRarity, {
      allowAffix: false,
      synergyId: null,
      itemLevel: gearLevel,
    });
    defense.grid.cells[4] = createPowerCubeItem('hull', cubeRarity, {
      allowAffix: false,
      synergyId: 'cross_spar_anchor',
      itemLevel: gearLevel,
    });
  } else if (act === 3) {
    // Realistic Act 3 B-tier ("some, not excessive, gearing up from A2 boss"):
    // 5-slot Brass iLvl 27 weapon + 5 Brass cubes (no guaranteed Boss Relic yet)
    weapon = createWeaponItem('sparkcoil_detonator', 'brass', {
      forcedSlots: 5,
      forcedLockedSlots: {},
      itemLevel: gearLevel,
    });
    openSlots[0] = createModuleItem('twin_barrel', 'brass', false, gearLevel);
    openSlots[1] = createModuleItem('rivet_bolt', 'brass', false, gearLevel);
    openSlots[2] = createModuleItem('on_hit_trigger', 'brass', false, gearLevel);
    openSlots[3] = createModuleItem('heavy_brass', 'brass', false, gearLevel);
    openSlots[4] = createModuleItem('arc_spark', 'brass', false, gearLevel);
    cargo.push(
      createModuleItem('magma_mortar', 'brass', false, gearLevel),
      createModuleItem('thermal_overpressure', 'brass', false, gearLevel),
      createModuleItem('napalm_canister', 'brass', false, gearLevel),
      createModuleItem('on_expire_trigger', 'brass', false, gearLevel),
      createModuleItem('tri_fan', 'brass', false, gearLevel)
    );
    defense.grid.cells[0] = createPowerCubeItem('evasion', 'brass', {
      allowAffix: false,
      synergyId: 'wingtip_slipstream',
      itemLevel: gearLevel,
    });
    defense.grid.cells[1] = createPowerCubeItem('armor', 'brass', {
      allowAffix: false,
      synergyId: 'riveted_seam',
      itemLevel: gearLevel,
    });
    defense.grid.cells[2] = createPowerCubeItem('armor', 'brass', {
      allowAffix: false,
      synergyId: null,
      itemLevel: gearLevel,
    });
    defense.grid.cells[3] = createPowerCubeItem('shield', 'brass', {
      allowAffix: false,
      synergyId: null,
      itemLevel: gearLevel,
    });
    defense.grid.cells[4] = createPowerCubeItem('hull', 'brass', {
      allowAffix: false,
      synergyId: 'cross_spar_anchor',
      itemLevel: gearLevel,
    });
  } else {
    // Act 4–6 B-tier: scales slot count along strict Act-band ladder (Act 4=6s, Act 5=7s, Act 6=8s)
    const slots = Math.min(8, act + 2);
    weapon = createWeaponItem('sparkcoil_detonator', mainRarity, {
      forcedSlots: slots,
      forcedLockedSlots: {},
      itemLevel: gearLevel,
    });
    const chainTemplate =
      slots <= 6
        ? [
            'deadeye_lens',
            'twin_barrel',
            'soul_shard_lance',
            'on_hit_trigger',
            'heavy_brass',
            'arc_spark',
          ]
        : slots === 7
          ? [
              'deadeye_lens',
              'twin_barrel',
              'soul_shard_lance',
              'on_hit_trigger',
              'sawtooth_disc',
              'on_bounce_trigger',
              'arc_spark',
            ]
          : [
              'deadeye_lens',
              'twin_barrel',
              'soul_shard_lance',
              'on_hit_trigger',
              'heavy_brass',
              'sawtooth_disc',
              'on_bounce_trigger',
              'arc_spark',
            ];
    for (let i = 0; i < slots; i += 1) {
      openSlots[i] = createModuleItem(chainTemplate[i], modRarity, false, gearLevel);
    }
    cargo.push(
      createModuleItem('gyro_glaive', modRarity, false, gearLevel),
      createModuleItem('on_bounce_trigger', modRarity, false, gearLevel),
      createModuleItem('splitting_fork', modRarity, false, gearLevel),
      createModuleItem('magneto_snare', modRarity, false, gearLevel),
      createModuleItem('brass_nova', modRarity, false, gearLevel)
    );

    // 6-cube balanced B-tier defense matrix scaled to gearLevel
    defense.grid.cells[0] = createPowerCubeItem('evasion', cubeRarity, {
      allowAffix: false,
      synergyId: 'wingtip_slipstream',
      itemLevel: gearLevel,
    });
    defense.grid.cells[1] = createPowerCubeItem('armor', cubeRarity, {
      allowAffix: false,
      synergyId: 'riveted_seam',
      itemLevel: gearLevel,
    });
    defense.grid.cells[2] = createPowerCubeItem('armor', cubeRarity, {
      allowAffix: false,
      synergyId: null,
      itemLevel: gearLevel,
    });
    defense.grid.cells[3] = createPowerCubeItem('shield', cubeRarity, {
      allowAffix: false,
      synergyId: null,
      itemLevel: gearLevel,
    });
    defense.grid.cells[4] = createPowerCubeItem('hull', cubeRarity, {
      allowAffix: false,
      synergyId: 'cross_spar_anchor',
      itemLevel: gearLevel,
    });
    defense.grid.cells[7] = createPowerCubeItem('hull', cubeRarity, {
      allowAffix: false,
      synergyId: 'twin_keel_mount',
      itemLevel: gearLevel,
    });
    if (stageIndex && stageIndex >= 3) {
      defense.grid.cells[6] = createPowerCubeItem('shield', cubeRarity, {
        allowAffix: false,
        synergyId: 'capacitor_link',
        itemLevel: gearLevel,
      });
    }

    // Relics are tabled to BACKLOG.md — Dev B-tier kits rely purely on Power Cubes.
  }

  const startingBrassScrip =
    act <= 1 ? 0 : act === 2 ? 240 : act === 3 ? 520 : act === 4 ? 1050 : 2000;

  return {
    actNumber: act,
    highestUnlockedAct: act,
    clearedStageIds,
    selectedStageId: `act${act}-1`,
    weapons: [weapon],
    equippedWeaponId: weapon.id,
    openSlots,
    cargo,
    defenseGrid: defense.grid,
    cubeCargo: defense.cubeCargo,
    equippedRelics: defense.equippedRelics,
    relicCargo: defense.relicCargo,
    startingBrassScrip,
  };
}

/**
 * Generates a realistic endgame B-tier kit calibrated for entering Endless Dark `depth` (1–50).
 * Clears Acts 1–4 plus all Dark stages prior to `depth`, and builds iLvl `40 + depth` Ace-Grade gear.
 */
export function buildDevBTierKitForDarkDepth(depth: number): DevBTierKit {
  const safeDepth = Math.max(1, Math.min(ENDLESS_DARK_MAX_STAGE, Math.floor(depth)));
  const gearLevel = 40 + safeDepth;
  const clearedStageIds: string[] = [];
  for (let a = 1; a <= 4; a += 1) {
    clearedStageIds.push(`act${a}-1`, `act${a}-2`, `act${a}-3`, `act${a}-4`);
  }
  for (let d = 1; d < safeDepth; d += 1) {
    clearedStageIds.push(`dark-${d}`);
  }

  const slots = safeDepth >= 45 ? 9 : safeDepth >= 30 ? 8 : safeDepth >= 15 ? 7 : 6;
  const weapon = createWeaponItem('sparkcoil_detonator', 'ace', {
    forcedSlots: slots,
    forcedLockedSlots: {},
    itemLevel: gearLevel,
  });

  const chainTemplate =
    slots === 6
      ? [
          'deadeye_lens',
          'twin_barrel',
          'soul_shard_lance',
          'on_hit_trigger',
          'heavy_brass',
          'arc_spark',
        ]
      : slots === 7
        ? [
            'deadeye_lens',
            'twin_barrel',
            'soul_shard_lance',
            'on_hit_trigger',
            'heavy_brass',
            'whisker_seeker',
            'arc_spark',
          ]
        : slots === 8
          ? [
              'deadeye_lens',
              'twin_barrel',
              'piercing_nose',
              'soul_shard_lance',
              'on_hit_trigger',
              'heavy_brass',
              'whisker_seeker',
              'arc_spark',
            ]
          : [
              'deadeye_lens',
              'twin_barrel',
              'piercing_nose',
              'soul_shard_lance',
              'on_hit_trigger',
              'heavy_brass',
              'whisker_seeker',
              'ricochet_rim',
              'arc_spark',
            ];

  const openSlots: Record<number, ModuleItem | null> = {};
  for (let i = 0; i < slots; i += 1) {
    openSlots[i] = createModuleItem(chainTemplate[i], 'ace', false, gearLevel);
  }

  const cargo: ModuleItem[] = [
    createModuleItem('gyro_glaive', 'ace', false, gearLevel),
    createModuleItem('splitting_fork', 'ace', false, gearLevel),
    createModuleItem('magneto_snare', 'ace', false, gearLevel),
    createModuleItem('brass_nova', 'ace', false, gearLevel),
    createModuleItem('tri_fan', 'ace', false, gearLevel),
  ];

  const defense = createEmptyDefenseState(DEFAULT_GRID_ROWS, DEFAULT_GRID_COLS);
  defense.grid.cells[0] = createPowerCubeItem('evasion', 'ace', {
    allowAffix: true,
    synergyId: 'wingtip_slipstream',
    itemLevel: gearLevel,
  });
  defense.grid.cells[1] = createPowerCubeItem('armor', 'ace', {
    allowAffix: true,
    synergyId: 'riveted_seam',
    itemLevel: gearLevel,
  });
  defense.grid.cells[2] = createPowerCubeItem('armor', 'ace', {
    allowAffix: true,
    synergyId: null,
    itemLevel: gearLevel,
  });
  defense.grid.cells[3] = createPowerCubeItem('shield', 'ace', {
    allowAffix: true,
    synergyId: 'capacitor_link',
    itemLevel: gearLevel,
  });
  defense.grid.cells[4] = createPowerCubeItem('hull', 'ace', {
    allowAffix: true,
    synergyId: 'cross_spar_anchor',
    itemLevel: gearLevel,
  });
  defense.grid.cells[5] = createPowerCubeItem('evasion', 'ace', {
    allowAffix: true,
    synergyId: 'drafting_pair',
    itemLevel: gearLevel,
  });
  defense.grid.cells[6] = createPowerCubeItem('shield', 'ace', {
    allowAffix: true,
    synergyId: 'aegis_conductor',
    itemLevel: gearLevel,
  });
  defense.grid.cells[7] = createPowerCubeItem('hull', 'ace', {
    allowAffix: true,
    synergyId: 'twin_keel_mount',
    itemLevel: gearLevel,
  });
  if (safeDepth >= 15) {
    defense.grid.cells[8] = createPowerCubeItem('evasion', 'ace', {
      allowAffix: true,
      synergyId: 'wingtip_slipstream',
      itemLevel: gearLevel,
    });
  }

  return {
    actNumber: 4 + Math.ceil(safeDepth / 10),
    highestUnlockedAct: 4,
    clearedStageIds,
    selectedStageId: `dark-${safeDepth}`,
    weapons: [weapon],
    equippedWeaponId: weapon.id,
    openSlots,
    cargo,
    defenseGrid: defense.grid,
    cubeCargo: defense.cubeCargo,
    equippedRelics: defense.equippedRelics,
    relicCargo: defense.relicCargo,
    startingBrassScrip: 1800 + safeDepth * 45,
  };
}

/**
 * Generates an area-level-matched Endgame benchmark kit (Lv 91–140) for Final Maw (Charybdis)
 * and Eternal Light (Solarius) Direct Boss Sandbox runs: 9-slot Sky Warden weapon + modules,
 * 4×4 Defense Bulkhead with 16 synergy cubes, and an awakened Keystone Relic.
 */
export function buildDevBTierKitForEndgameLevel(areaLevel: number): DevBTierKit {
  const gearLevel = Math.max(91, Math.min(140, Math.floor(areaLevel)));
  const base = buildDevBTierKitForDarkDepth(50);
  const rarity = gearLevel >= 100 ? 'warden' : 'ace';
  const weapon = createWeaponItem('sparkcoil_detonator', rarity, {
    forcedSlots: 9,
    forcedLockedSlots: {},
    itemLevel: gearLevel,
  });

  const chainTemplate = [
    'deadeye_lens',
    'twin_barrel',
    'piercing_nose',
    'soul_shard_lance',
    'on_hit_trigger',
    'heavy_brass',
    'sniper_choke',
    'tri_fan',
    'arc_spark',
  ];
  const openSlots: Record<number, ModuleItem | null> = {};
  for (let i = 0; i < 9; i += 1) {
    openSlots[i] = createModuleItem(chainTemplate[i], rarity, false, gearLevel);
  }

  // 4×4 Endgame Bulkhead with 16 active synergy cubes
  const defense = createEmptyDefenseState(4, 4);
  const types: Array<'armor' | 'hull' | 'shield' | 'evasion'> = [
    'armor',
    'hull',
    'shield',
    'evasion',
  ];
  for (let idx = 0; idx < 16; idx += 1) {
    const r = Math.floor(idx / 4);
    const c = idx % 4;
    const cubeType = types[(r + c) % 4];
    defense.grid.cells[idx] = createPowerCubeItem(cubeType, rarity, {
      allowAffix: true,
      synergyId: 'tri_phase_coil',
      itemLevel: gearLevel,
    });
  }
  const relicRank = (gearLevel >= 130 ? 5 : gearLevel >= 115 ? 4 : gearLevel >= 100 ? 3 : 2) as
    | 2
    | 3
    | 4
    | 5;
  defense.equippedRelics = [createRelicItem('brass_aegis_fuse', { rank: relicRank })];

  return {
    ...base,
    weapons: [weapon],
    equippedWeaponId: weapon.id,
    openSlots,
    defenseGrid: defense.grid,
    equippedRelics: defense.equippedRelics,
    relicCargo: [],
  };
}

