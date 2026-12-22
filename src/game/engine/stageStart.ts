/**
 * Launches a stage: resets the world and applies the options of each game mode.
 */
import { BIOME_ACT_REGISTRY, DEFAULT_BIOME_ACT } from '../biomes';
import {
  getBossRushRoundCount,
  pickCompatibleSecondaryMutator,
  resolveForcedSecondaryMutator,
} from '../bounties';
import { getAllowedModuleIdsForAct } from '../campaign';
import type { StageConfig } from '../campaign';
import {
  EngineWorldState,
  WORLD_H,
  WORLD_W,
  clearWorldPools,
  computeArenaBounds,
  hasActiveBountyMutator,
} from '../engineState';
import { compileActiveMawCatalysts } from '../mawUpgrades';
import {
  BountyContract,
  BountyRunScaling,
  CastPlan,
  CompiledDefenseProfile,
  CompiledMawBonuses,
  EternalLightCrown,
  MawCatalystId,
  RelicId,
  WeaponSpecialtyId,
} from '../types';
import { createStormEye } from './bountyRuntime';
import { resetWorldHazards } from './hazardRegistry';
import { emitHudSnapshot } from './hudSnapshot';
import type { EngineRuntime } from './runtime';
import { setupWave } from './waveSetup';

/** Mode-specific launch options for `startStage`. */
export interface StartStageOptions {
  startAtFinaleWave?: boolean;
  stageAlreadyCleared?: boolean;
  activeBounty?: { contract: BountyContract; scaling: BountyRunScaling };
  isSandboxRun?: boolean;
  sandboxStartPhase?: 1 | 2 | 3;
  experimentalMythics?: boolean;
  mawBonuses?: CompiledMawBonuses;
  unlockedSpecialties?: WeaponSpecialtyId[];
  mawRun?: {
    startDepth: number;
    tauntTier: 0 | 1 | 2 | 3;
    bonuses: CompiledMawBonuses;
    unlockedSpecialties: WeaponSpecialtyId[];
    pendingBlueprintPriority: WeaponSpecialtyId | null;
    priorBestDepth: number;
    priorVoidBreach: boolean;
    activeCatalysts?: MawCatalystId[];
  };
  lightRun?: {
    stageNum: number;
    crown: EternalLightCrown;
    isFirstClear: boolean;
    priorHighestCrown: EternalLightCrown;
    priorDefeatedCrown?: 0 | EternalLightCrown;
    pendingBlueprintPriority?: WeaponSpecialtyId | null;
    solariusAspect?: 1 | 2;
  };
  seenChatterIds?: ReadonlyArray<string>;
}

export function startStage(
  rt: EngineRuntime,
  stage: StageConfig,
  plan: CastPlan,
  defenseProfile?: CompiledDefenseProfile,
  ownedRelics?: RelicId[],
  baronHistory?: { seenInActs: number[]; dryStagesInAct: Record<number, number> },
  options?: StartStageOptions
): void {
  const w = rt.world;
  rt.biome = BIOME_ACT_REGISTRY[stage.biomeId] ?? DEFAULT_BIOME_ACT;
  w.activeStage = stage;
  w.activeStageAlreadyCleared = Boolean(options?.stageAlreadyCleared);
  w.experimentalMythics = Boolean(options?.experimentalMythics);
  // Bounties unlock the full endgame module pool so Act 1-3 Bounty drops stay exciting
  // Campaign unlocks for the Act (Bounties: the full campaign catalog) plus owned
  // Endless Dark Schematics. Unowned schematic modules never drop (schematics.ts).
  w.allowedModuleIds = getAllowedModuleIdsForAct(
    options?.activeBounty ? 5 : stage.actNumber,
    rt.schematicProgress
  );
  w.biomeRegularKinds = rt.biome.regularEnemyKinds;
  w.totalStageWaves = stage.totalWaves;
  if (baronHistory) {
    w.baronSeenInActs = [...baronHistory.seenInActs];
    w.baronDryStagesInAct = { ...baronHistory.dryStagesInAct };
  }

  w.castPlan = plan;
  if (defenseProfile) {
    w.defenseProfile = defenseProfile;
  }
  w.ownedRelicIds = new Set(ownedRelics ?? []);

  clearWorldPools(w);
  w.enemies = [];
  w.lootDrops = [];

  resetPlayerForStage(w);
  w.autoAimTargetId = -1;

  const initialWave = options?.startAtFinaleWave ? stage.totalWaves : 1;
  w.wave = initialWave;
  w.isEndless = false;
  w.activeWaveModifier = null;
  w.lastWaveModifierId = null;
  w.campaignModifierCount = 0;
  w.stageModifierTriggered = false;
  w.holdZone = null;
  w.treasureTracker = null;
  w.crackedBaron = null;
  w.awaitingBazaarWaveAdvance = false;
  rt.canvas.style.cursor = '';
  w.spawnWarnings = [];
  w.spawnSquad = null;
  w.flakZones = [];
  w.flakCooldown = 0;
  resetWorldHazards(w);
  w.swarmTriggerIcd = 0;
  w.swarmPackRemaining = {};
  w.nextSwarmPackId = 1;
  w.isSandboxRun = Boolean(options?.isSandboxRun);
  w.sandboxStartPhase = options?.sandboxStartPhase ?? 1;
  w.bossIntroHoldTimer = 0;
  w.enableBossIntroHold = !w.isSandboxRun && options?.seenChatterIds !== undefined;
  w.bossIntroSeenIds = new Set(options?.seenChatterIds ?? []);
  w.modifierClearCrateAwarded = false;
  w.waveRegularDropsSpawned = 0;
  w.stageRegularDropsSpawned = 0;
  w.stageWeaponsSpawned = 0;
  w.scriptedTutorialDropSpawned = false;
  w.scriptedDefenseDropSpawned = false;
  w.scriptedTutorialCollectedCount = 0;
  w.scriptedDefenseCollectedCount = 0;
  w.scriptedAct3ArmorMobSpawned = false;
  w.stageElapsedSec = 0;
  w.stageCombatElapsedSec = 0;
  w.stageDamageDealt = 0;
  w.stageBossCombatElapsedSec = 0;
  w.stageBossDamageDealt = 0;
  w.stageDamageByProjectile = {};
  w.stageShotsByProjectile = {};
  w.stageHitsByProjectile = {};
  w.stageDamageByDepth = [0, 0, 0, 0];
  w.stageDamageByCategory = { direct: 0, secondary: 0, dotZone: 0 };
  w.stageDamageTakenRaw = 0;
  w.stageDamageTakenHull = 0;
  w.stageDamageTakenShield = 0;
  w.stageDamageTakenBySource = {};
  w.stageLastDamageSource = null;
  w.stageHitsTaken = 0;
  w.stageEvades = 0;
  w.stageMinHullPct = 100;
  w.stageWaveEvents = [];
  w.stageDropsSpawned = [];
  w.stageWeaponIlvlViolation = false;
  w.stageArmorBreaks = 0;
  w.mobTelegraphStaggerTimer = 0;
  initBountyRun(w, options);
  w.crosswindTimer = 0;
  w.crosswindDir = 0;
  w.crosswindStrength = 0;
  w.volatileBlasts = [];
  w.doubleBossSpecialStaggerTimer = 0;
  w.empSquallTimer = 4.6;
  w.empJamTimer = 0;
  w.empOverchargeTimer = 0;
  w.warrantDropContext = {
    eligible: false,
    stagesSinceWarrant: 0,
    droppedThisRun: false,
  };

  initMawRun(w, options);
  w.mawShardsRunTotal = 0;
  w.mawShardsCurrentDepth = 0;
  w.mawWaveShardsRemaining = 0;
  w.mawSignetsRunTotal = 0;
  w.mawStarterSignetGranted = false;
  w.mawBossDefeatedThisDepth = false;
  w.awaitingMawBossDecision = false;
  w.mawBossesSlainRun = 0;
  w.mawChassisDroppedRun = 0;
  w.mawOrbsDroppedRun = 0;
  w.mawFirstM10ClearTriggered = false;
  w.mawActiveEvent = null;
  w.mawLegEventOffset = 1 + Math.floor(Math.random() * 4);
  w.mawSirenTriggered = false;
  w.mawSonarTimer = 0;
  w.mawSonarPulseRadius = 0;
  w.mawActiveBargains = [];
  w.mawBargainOffers = [];
  w.mawSunkenApexName = null;
  w.mawEchoPhantom = null;

  // Recompute active arena bounds & clamp player spawn inside corridors/trenches
  w.arenaBounds = computeArenaBounds(w);
  w.player.x = Math.max(
    w.arenaBounds.minX + 48,
    Math.min(w.arenaBounds.maxX - 48, w.player.x)
  );
  w.player.y = Math.max(
    w.arenaBounds.minY + 48,
    Math.min(w.arenaBounds.maxY - 48, w.player.y)
  );

  initLightRun(w, stage, options);
  w.lightSealsRunTotal = 0;
  w.lightFirstClearBonusSeals = 0;
  w.lightRelicsDroppedRun = 0;
  w.lightCatalystsRunEarned = [];

  w.waveClearGraceSec = 2.0;
  w.score = 0;
  w.kills = 0;
  w.lootCollectedCount = 0;
  w.peakBullets = 0;
  w.overchargeEvents = 0;
  w.bossesDefeated = 0;
  w.bossLootWindowSec = 0;
  w.victoryEmittedForBoss = false;
  w.hitstopTimer = 0;
  w.shakeMagnitude = 0;
  rt.running = true;
  rt.paused = false;

  setupWave(rt, initialWave);
  if (hasActiveBountyMutator(w, 'eye_of_storm') && !w.stormEye) {
    w.stormEye = createStormEye(w.activeBounty?.scaling.enemyAttackLevel ?? stage.areaLevel);
  }
  emitHudSnapshot(rt);
}

function resetPlayerForStage(w: EngineWorldState): void {
  const p = w.player;
  // 360° arena: Barnaby starts in the centre (every arenaBounds profile is centred on the world).
  p.x = WORLD_W * 0.5;
  p.y = WORLD_H * 0.5;
  p.vx = 0;
  p.vy = 0;
  p.aimAngle = -Math.PI / 2;
  p.bank = 0;
  p.maxHp = w.defenseProfile.maxHull;
  p.hp = w.defenseProfile.maxHull;
  p.maxShield = w.defenseProfile.maxShield;
  p.shield = w.defenseProfile.maxShield;
  p.esDelayTimer = 0;
  p.evasionEntropy = Math.floor(Math.random() * 100);
  p.aegisCooldown = 0;
  p.scarfCooldown = 0;
  p.coreMantleCooldown = 0;
  p.soulShardCooldown = 0;
  p.ghostwingBoostTimer = 0;
  p.siphonThrottleTimer = 0;
  p.shieldFlash = 0;
  p.evadeRingTimer = 0;
  p.invulnTimer = 1.4;
  p.fireTimer = 0.1;
  p.castBlockCursor = 0;
  p.hitFlash = 0;
  p.recoilTimer = 0;
  p.webSlowed = false;
  p.webSlowMult = 1;
  p.stillnessRatio = 0;
  p.aimTargetX = p.x;
  p.aimTargetY = p.y - 220;
  p.solarAstrolabePulseCd = 0;
  p.cathedralRefractorCd = 0;
  p.ironcladBraceTimer = 0;
  p.trenchDampenTimer = 0;
  p.clockworkBossHits = 0;
  p.dreadnoughtUsedLowPlate = false;
}

function initBountyRun(w: EngineWorldState, options: StartStageOptions | undefined): void {
  w.activeBounty = options?.activeBounty
    ? {
        contract: options.activeBounty.contract,
        scaling: options.activeBounty.scaling,
        escrowItemCount: 0,
        escrowOrbCount: 0,
        escrowScrip: 0,
        secondaryMutatorId: null,
        heistDoubled: false,
        convoyPodsTotal: 0,
        convoyPodsBroken: 0,
        bossRushStage: 0,
        stalkerSpawnedOnWave: false,
        rivalSpawnedThisStage: false,
        rivalStolenCount: 0,
        rivalSnatchChatterSent: false,
        maxAttempts: 1 + Math.max(0, options.mawBonuses?.extraBountyAttempts ?? 0),
      }
    : null;
  if (w.activeBounty) {
    // Phase 5 authored options: a forced second mutator (capstone) is live from wave 1; a
    // pre-doubled Heist (Baron step 3) starts with the flare already claimed.
    const ab0 = w.activeBounty;
    const forcedSec = resolveForcedSecondaryMutator(ab0.contract);
    if (forcedSec) {
      ab0.secondaryMutatorId = forcedSec;
    }
    if (ab0.contract.variant === 'black_market_heist' && ab0.contract.heistPreDoubled) {
      ab0.heistDoubled = true;
      ab0.heistFlareSpawned = true;
      if (!ab0.secondaryMutatorId) {
        ab0.secondaryMutatorId = pickCompatibleSecondaryMutator(ab0.contract.mutatorId);
      }
    }
  }
  if (w.activeBounty?.contract.variant === 'boss_rush') {
    // One wave per rush round: 3 for random lineups, 2 for the authored capstone.
    w.totalStageWaves = getBossRushRoundCount(w.activeBounty.contract);
  } else if (w.activeBounty?.contract.variant === 'convoy_intercept') {
    w.totalStageWaves = 2;
  }
}

function initMawRun(w: EngineWorldState, options: StartStageOptions | undefined): void {
  const p = w.player;
  if (options?.mawRun && !w.isSandboxRun) {
    w.isFinalMawRun = true;
    w.mawDepth = Math.max(1, Math.floor(options.mawRun.startDepth));
    w.mawStartDepth = w.mawDepth;
    w.mawTauntTier = options.mawRun.tauntTier;
    w.mawBonuses = options.mawRun.bonuses;
    w.mawUnlockedSpecialties = [...options.mawRun.unlockedSpecialties];
    w.mawPendingBlueprintPriority = options.mawRun.pendingBlueprintPriority;
    w.mawPriorBestDepth = options.mawRun.priorBestDepth;
    w.mawPriorVoidBreach = options.mawRun.priorVoidBreach;
    w.mawActiveCatalysts = [...(options.mawRun.activeCatalysts ?? [])];
    const compiledCat = compileActiveMawCatalysts(
      w.mawActiveCatalysts,
      w.mawBonuses.catalystPotencyMult
    );
    w.mawCatalystDamageMult = compiledCat.mawDamageMult;
    w.mawCatalystBossDamageMult = compiledCat.mawBossDamageMult;
    if (compiledCat.mawDefenseMult > 1) {
      p.maxHp = Math.round(p.maxHp * compiledCat.mawDefenseMult);
      p.hp = p.maxHp;
      p.maxShield = Math.round(p.maxShield * compiledCat.mawDefenseMult);
      p.shield = p.maxShield;
    }
  } else {
    w.isFinalMawRun = false;
    w.mawDepth = 1;
    w.mawStartDepth = 1;
    w.mawTauntTier = 0;
    w.mawBonuses = options?.mawBonuses ?? null;
    w.mawUnlockedSpecialties = options?.unlockedSpecialties
      ? [...options.unlockedSpecialties]
      : [];
    w.mawPendingBlueprintPriority = null;
    w.mawPriorBestDepth = 0;
    w.mawPriorVoidBreach = false;
    w.mawActiveCatalysts = [];
    w.mawCatalystDamageMult = 1;
    w.mawCatalystBossDamageMult = 1;
  }
}

/**
 * A Spire contract (Phase 4) is a Bounty sortie on a Spire stage: the Spire's own economy
 * (Seals per kill, stage Seals, Catalysts, Relics, Crown cadence) stays off; the strongbox pays.
 */
function initLightRun(
  w: EngineWorldState,
  stage: StageConfig,
  options: StartStageOptions | undefined
): void {
  if ((stage.isEternalLight || options?.lightRun) && !options?.activeBounty) {
    w.isEternalLightRun = true;
    w.lightCrown = options?.lightRun?.crown ?? stage.lightCrown ?? 1;
    w.lightStageIndex = options?.lightRun?.stageNum ?? stage.lightStageIndex ?? 1;
    w.lightFirstClearForStage = Boolean(options?.lightRun?.isFirstClear);
    w.lightPriorHighestCrown = options?.lightRun?.priorHighestCrown ?? w.lightCrown;
    w.lightPriorDefeatedCrown = options?.lightRun?.priorDefeatedCrown ?? 0;
    w.lightPendingBlueprintPriority =
      options?.lightRun?.pendingBlueprintPriority ?? null;
    w.lightSolariusAspect =
      options?.lightRun?.solariusAspect ??
      stage.solariusAspect ??
      (w.lightStageIndex === 5 ? 1 : w.lightStageIndex === 10 ? 2 : undefined);
  } else {
    w.isEternalLightRun = false;
    w.lightCrown = 1;
    w.lightStageIndex = 1;
    w.lightFirstClearForStage = false;
    w.lightPriorHighestCrown = 1;
    w.lightPriorDefeatedCrown = 0;
    w.lightPendingBlueprintPriority = null;
    w.lightSolariusAspect = undefined;
  }
}
