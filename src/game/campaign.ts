import {
  ALL_MODULE_ARCHETYPES,
  createModuleItem,
  createWeaponItem,
  MODULE_BLUEPRINTS,
} from './catalog';
import {
  createEmptyDefenseState,
  createPowerCubeItem,
  DEFAULT_GRID_COLS,
  DEFAULT_GRID_ROWS,
} from './defenseCatalog';
import {
  ACT_BOSS_CHASE_CHANCE,
  ACT_BOSS_CHASE_MAX_BONUS,
  ACT_BOSS_CHASE_MIN_BONUS,
  EnemyArchetypeKind,
  getActLevelRange,
  getStageAreaLevel,
} from './progression';
import {
  DefenseGridState,
  DefensiveRelicItem,
  DropBias,
  ModuleItem,
  PowerCubeItem,
  Rarity,
  WeaponItem,
} from './types';
import { getNewWaveModifierNamesForAct } from './waveModifiers';

export type LootCategory = 'weapon' | 'module' | 'cube';

export interface StageConfig {
  id: string; // e.g. 'act1-1'
  actNumber: number;
  stageIndex: 1 | 2 | 3 | 4;
  code: string; // e.g. '1-1'
  name: string;
  subtitle: string;
  biomeId: 'twilight_airspace' | 'cinder_caverns' | 'molten_core' | 'ashen_sanctum';
  /** Stepped Area Level within the Act's 10-level band (offsets +1, +4, +7, +10). */
  areaLevel: number;
  isBossStage: boolean;
  /** Number of combat waves before the finale wave (sub-stage: 2–3, boss stage: 3). */
  preFinaleWaves: number;
  /** Total waves including finale Miniboss/Boss wave. */
  totalWaves: number;
  /** Primary mob emphasized in this sub-stage's spawns. */
  emphasisEnemyKind?: Exclude<
    EnemyArchetypeKind,
    'treasure_cat' | 'boss_zeppelin' | 'boss_arachne' | 'boss_ignis' | 'boss_purrdition'
  >;
  emphasisLabel: string;
  /** Finale threat kind (amplified mob for X-1..X-3, Act Boss for X-4). */
  finaleEnemyKind: Exclude<EnemyArchetypeKind, 'treasure_cat'>;
  finaleName: string;
  dropBias: DropBias;
  dropBiasLabel: string;
  dropBiasDetail: string;
  /** Chance for finale Miniboss/Boss modules & cubes to roll chase bonus iLvl above areaLevel. */
  finalePlusOneChance: number;
  /** Minimum chase iLvl bonus on finale modules/cubes (+1 on Minibosses, +5 on Act Bosses). */
  finaleChaseBonusMin: number;
  /** Maximum chase iLvl bonus on finale modules/cubes (+1 on Minibosses, +9 on Act Bosses). */
  finaleChaseBonusMax: number;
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
  modifiers: ['heavy_brass', 'piercing_nose', 'whisker_seeker'],
  multicasts: [] as string[],
};

export const ACT_2_NEW_UNLOCKS = {
  projectiles: ['incendiary_flare', 'sawtooth_disc'],
  triggers: ['on_hit_trigger', 'fuse_timer_trigger'],
  modifiers: ['rapid_breech', 'ricochet_rim', 'deadeye_lens'],
  multicasts: ['twin_barrel'],
};

export const ACT_3_NEW_UNLOCKS = {
  projectiles: ['napalm_canister', 'clockwork_mine', 'magma_mortar'],
  triggers: ['on_expire_trigger', 'on_crit_trigger'],
  modifiers: ['heavy_drift', 'sniper_choke', 'thermal_overpressure'],
  multicasts: ['tri_fan'],
};

export const ACT_4_NEW_UNLOCKS = {
  projectiles: ['gyro_glaive', 'magneto_snare', 'soul_shard_lance'],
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

export function getUnlockedModuleIdsForAct(actNumber: number): string[] {
  const act = Math.max(1, Math.floor(actNumber));
  if (act === 1) return Array.from(ACT_1_SET);
  if (act === 2) return Array.from(ACT_2_SET);
  if (act === 3) return Array.from(ACT_3_SET);
  return [...ALL_MODULE_ARCHETYPES];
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
  const chaseMin = stage.areaLevel + stage.finaleChaseBonusMin;
  const chaseMax = stage.areaLevel + stage.finaleChaseBonusMax;
  const chaseRange = chaseMin === chaseMax ? `iLvl ${chaseMin}` : `iLvl ${chaseMin}–${chaseMax}`;
  return [
    `Waves: ${stage.preFinaleWaves}W + ${stage.isBossStage ? 'Boss' : 'Miniboss'} (${stage.finaleName})`,
    `Focus: ${stage.emphasisLabel} · Area Lv ${stage.areaLevel}`,
    `Weights: ${modulePct}% Mod${subBiasNote} · ${cubePct}% Cube · ${weaponPct}% Wpn`,
    `Finale Chase: ${chasePct}% → ${chaseRange} (Wpn cap ≤ Lv ${stage.areaLevel})`,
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

export function getStageConfig(actNumber: number, stageIndex: 1 | 2 | 3 | 4): StageConfig {
  const act = getActConfig(actNumber);
  return act.stages[stageIndex - 1];
}

export function getStageById(stageId: string): StageConfig {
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
  if (stage.actNumber > highestUnlockedAct) return false;
  if (stage.stageIndex === 1) return true;
  const prevId = `act${stage.actNumber}-${stage.stageIndex - 1}`;
  return clearedStageIds.includes(prevId);
}

export function getNextStageConfig(stage: StageConfig): StageConfig {
  if (stage.stageIndex < 4) {
    return getStageConfig(stage.actNumber, (stage.stageIndex + 1) as 1 | 2 | 3 | 4);
  }
  return getStageConfig(stage.actNumber + 1, 1);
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
