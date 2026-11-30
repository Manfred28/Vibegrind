import {
  ALL_MODULE_ARCHETYPES,
  createModuleItem,
  createWeaponItem,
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
  biomeId: 'twilight_airspace' | 'cinder_caverns' | 'molten_core';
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
    'treasure_cat' | 'boss_zeppelin' | 'boss_arachne' | 'boss_ignis'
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
  /** Maximum chase iLvl bonus on finale modules/cubes (+1 on Minibosses, +2 on Act Bosses). */
  finaleChaseBonusMax: 1 | 2;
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
  biomeId: 'twilight_airspace' | 'cinder_caverns' | 'molten_core';
  /** Starting Area Level of the Act (e.g. 1, 11, 21). */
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
      headline: 'Act 2 Unlocks · Cavern Ordnance, Double Shot & First Wave Events',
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

  const act4Projectiles = ALL_MODULE_ARCHETYPES.filter(
    (id) => !ACT_3_SET.has(id) && MODULE_BLUEPRINTS[id]?.kind === 'projectile'
  );
  const act4Triggers = ALL_MODULE_ARCHETYPES.filter(
    (id) => !ACT_3_SET.has(id) && MODULE_BLUEPRINTS[id]?.kind === 'trigger'
  );
  const act4Modifiers = ALL_MODULE_ARCHETYPES.filter(
    (id) => !ACT_3_SET.has(id) && MODULE_BLUEPRINTS[id]?.kind === 'modifier'
  );
  const act4Multicasts = ALL_MODULE_ARCHETYPES.filter(
    (id) => !ACT_3_SET.has(id) && MODULE_BLUEPRINTS[id]?.kind === 'multicast'
  );

  return {
    actNumber: act,
    headline:
      act === 4
        ? `Act 4 Full Arsenal · Complete Ordnance Catalog (Lv ${range.min}–${range.max})`
        : `Act ${act} Escalation · Full Ordnance Catalog (Lv ${range.min}–${range.max})`,
    projectiles: namesOf(act4Projectiles),
    triggers: namesOf(act4Triggers),
    modifiers: namesOf(act4Modifiers),
    multicasts: namesOf(act4Multicasts),
    waveEvents,
  };
}

// ==================== SOFT DROP BIAS ====================

const DROP_BIAS_WEIGHTS: Record<DropBias, { weapon: number; module: number; cube: number }> = {
  weapon: { weapon: 55, module: 25, cube: 20 },
  module: { weapon: 20, module: 55, cube: 25 },
  defense: { weapon: 20, module: 25, cube: 55 },
  boss: { weapon: 34, module: 33, cube: 33 },
};

export function pickDropCategoryForBias(bias: DropBias): LootCategory {
  const w = DROP_BIAS_WEIGHTS[bias];
  const total = w.weapon + w.module + w.cube;
  let r = Math.random() * total;
  r -= w.weapon;
  if (r <= 0) return 'weapon';
  r -= w.module;
  if (r <= 0) return 'module';
  return 'cube';
}

// ==================== ACT & STAGE GENERATOR ====================

export function getActConfig(actNumber: number): ActConfig {
  const act = Math.max(1, Math.floor(actNumber));
  const biomeSlot = (act - 1) % 3;
  const isEscalatedRepeat = act >= 4;
  const rankSuffix = act >= 4 ? ` · Mk.${Math.ceil(act / 3)}` : '';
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
        dropBias: 'weapon',
        dropBiasLabel: '+Weapons',
        dropBiasDetail: 'Soft drop bias: ~55% Weapons · 25% Modules · 20% Defense Cubes',
        finalePlusOneChance: 0.25,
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
        dropBiasDetail: 'Soft drop bias: ~55% Modules · 25% Defense Cubes · 20% Weapons',
        finalePlusOneChance: 0.25,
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
        dropBiasDetail: 'Soft drop bias: ~55% Defense Cubes · 25% Modules · 20% Weapons',
        finalePlusOneChance: 0.25,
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
        dropBiasDetail: 'Balanced high-rarity Boss spoils · 45% +1–2 iLvl chase · Relic chance',
        finalePlusOneChance: 0.45,
        finaleChaseBonusMax: 2,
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
        dropBiasDetail: 'Soft drop bias: ~55% Weapons · 25% Modules · 20% Defense Cubes',
        finalePlusOneChance: 0.25,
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
        dropBias: 'module',
        dropBiasLabel: '+Modules',
        dropBiasDetail: 'Soft drop bias: ~55% Modules · 25% Defense Cubes · 20% Weapons',
        finalePlusOneChance: 0.25,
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
        dropBiasDetail: 'Soft drop bias: ~55% Defense Cubes · 25% Modules · 20% Weapons',
        finalePlusOneChance: 0.25,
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
        dropBiasDetail: 'Balanced high-rarity Boss spoils · 45% +1–2 iLvl chase · Relic chance',
        finalePlusOneChance: 0.45,
        finaleChaseBonusMax: 2,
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

  // Act 3 (and Act 6, 9...): The Molten Core (Magma-Armored Forge-Guard)
  const stages: [StageConfig, StageConfig, StageConfig, StageConfig] = [
    {
      id: `act${act}-1`,
      actNumber: act,
      stageIndex: 1,
      code: `${act}-1`,
      name: 'Magma Conduit',
      subtitle: 'Ember Lynx raiders darting over lava vents',
      biomeId: 'molten_core',
      areaLevel: getStageAreaLevel(act, 1),
      isBossStage: false,
      preFinaleWaves: 2,
      totalWaves: 3,
      emphasisEnemyKind: 'magma_lynx',
      emphasisLabel: 'Ember Lynxes',
      finaleEnemyKind: 'magma_lynx',
      finaleName: `Cinder-Claw Stalker${rankSuffix}`,
      dropBias: 'weapon',
      dropBiasLabel: '+Weapons',
      dropBiasDetail: 'Soft drop bias: ~55% Weapons · 25% Modules · 20% Defense Cubes',
      finalePlusOneChance: 0.25,
      finaleChaseBonusMax: 1,
    },
    {
      id: `act${act}-2`,
      actNumber: act,
      stageIndex: 2,
      code: `${act}-2`,
      name: 'Slag Foundry',
      subtitle: 'Furnace Tortie cruisers lobbing bursting magma mortars',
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
      dropBiasDetail: 'Soft drop bias: ~55% Modules · 25% Defense Cubes · 20% Weapons',
      finalePlusOneChance: 0.25,
      finaleChaseBonusMax: 1,
    },
    {
      id: `act${act}-3`,
      actNumber: act,
      stageIndex: 3,
      code: `${act}-3`,
      name: 'Obsidian Rift',
      subtitle: 'Basalt Caracal snipers lining molten slag lances',
      biomeId: 'molten_core',
      areaLevel: getStageAreaLevel(act, 3),
      isBossStage: false,
      preFinaleWaves: 3,
      totalWaves: 4,
      emphasisEnemyKind: 'magma_caracal',
      emphasisLabel: 'Basalt Caracals',
      finaleEnemyKind: 'magma_caracal',
      finaleName: `Ash-Fang Sniper${rankSuffix}`,
      dropBias: 'defense',
      dropBiasLabel: '+Defense',
      dropBiasDetail: 'Soft drop bias: ~55% Defense Cubes · 25% Modules · 20% Weapons',
      finalePlusOneChance: 0.25,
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
      dropBiasDetail: 'Balanced high-rarity Boss spoils · 45% +1–2 iLvl chase · Relic chance',
      finalePlusOneChance: 0.45,
      finaleChaseBonusMax: 2,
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
}

/**
 * Generates a realistic, solid B-tier loadout calibrated for entering `targetAct`.
 * Strictly obeys the Act's unlocked module pool, iLvl slot ladder, and defense scaling.
 */
export function buildDevBTierKitForAct(targetAct: number): DevBTierKit {
  const act = Math.max(1, Math.min(6, Math.floor(targetAct)));
  const clearedStageIds: string[] = [];
  for (let a = 1; a < act; a += 1) {
    clearedStageIds.push(`act${a}-1`, `act${a}-2`, `act${a}-3`, `act${a}-4`);
  }

  // Mid-Act representative gear level (exact midpoint of the Act's 10-level band: Lv 5, 15, 25, 35...)
  const gearLevel = (act - 1) * 10 + 5;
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
    const chainTemplate = [
      'deadeye_lens',
      'twin_barrel',
      'rivet_bolt',
      'on_hit_trigger',
      'arc_spark',
      'on_kill_trigger',
      'flak_canister',
      'heavy_brass',
    ];
    for (let i = 0; i < slots; i += 1) {
      openSlots[i] = createModuleItem(chainTemplate[i], modRarity, true, gearLevel);
    }
    cargo.push(
      createModuleItem('tri_fan', modRarity, true, gearLevel),
      createModuleItem('sawtooth_disc', modRarity, true, gearLevel),
      createModuleItem('incendiary_flare', modRarity, true, gearLevel),
      createModuleItem('on_crit_trigger', modRarity, true, gearLevel),
      createModuleItem('sniper_choke', modRarity, true, gearLevel)
    );

    // 6-cube synergized defense matrix scaled to gearLevel
    defense.grid.cells[0] = createPowerCubeItem('evasion', cubeRarity, {
      allowAffix: true,
      synergyId: 'wingtip_slipstream',
      itemLevel: gearLevel,
    });
    defense.grid.cells[1] = createPowerCubeItem('armor', cubeRarity, {
      allowAffix: true,
      synergyId: 'riveted_seam',
      itemLevel: gearLevel,
    });
    defense.grid.cells[2] = createPowerCubeItem('armor', cubeRarity, {
      allowAffix: true,
      synergyId: null,
      itemLevel: gearLevel,
    });
    defense.grid.cells[3] = createPowerCubeItem('shield', cubeRarity, {
      allowAffix: true,
      synergyId: 'capacitor_link',
      itemLevel: gearLevel,
    });
    defense.grid.cells[4] = createPowerCubeItem('hull', cubeRarity, {
      allowAffix: true,
      synergyId: 'cross_spar_anchor',
      itemLevel: gearLevel,
    });
    defense.grid.cells[6] = createPowerCubeItem('shield', cubeRarity, {
      allowAffix: true,
      synergyId: 'capacitor_link',
      itemLevel: gearLevel,
    });

    // 1 defensive relic for Act 4–5, 2 relics for Act 6+
    defense.equippedRelics[0] = createRelicItem('brass_aegis_fuse');
    if (act >= 6) {
      defense.equippedRelics[1] = createRelicItem('trench_coat_baffle');
    }
  }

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
  };
}
