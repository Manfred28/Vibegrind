import { soundEngine } from './audio';
import { getBaronKillPurse } from './bazaar';
import { BIOME_ACT_REGISTRY, BiomeActConfig, DEFAULT_BIOME_ACT } from './biomes';
import {
  BOUNTY_MUTATORS,
  getBountyCombatOrbDropChance,
  getEndlessDarkCombatOrbDropChance,
  getPrimaryBossKindForStage,
  rollBountyDropItemLevel,
} from './bounties';
import {
  buildFinalMawStageConfig,
  getEndlessDarkStratum,
  getStageConfig,
  getUnlockedModuleIdsForAct,
  pickDropCategoryForBias,
  StageConfig,
} from './campaign';
import { rollRandomCraftOrb } from './craftOrbs';
import {
  AEGIS_FUSE_COOLDOWN_SEC,
  CATHEDRAL_REFRACTOR_COOLDOWN_SEC,
  CATHEDRAL_REFRACTOR_WAVE_RADIUS,
  computeArmorMitigation,
  computeEvadeChance,
  computeShieldAndHullHit,
  CORE_MANTLE_AWAKENED_BLAST_RADIUS,
  CORE_MANTLE_BLAST_RADIUS,
  CORE_MANTLE_COOLDOWN_SEC,
  getScaledEnemyAttack,
  HEAVY_HIT_RAW_THRESHOLD,
  SILK_SCARF_AWAKENED_COOLDOWN_SEC,
  SILK_SCARF_COOLDOWN_SEC,
  SOLAR_ASTROLABE_PULSE_COOLDOWN_SEC,
  SOLAR_ASTROLABE_PULSE_RADIUS,
  SOUL_SHARD_KILL_ICD_SEC,
  stepEvasionEntropy,
} from './defenseCompiler';
import { ENEMY_ARCHETYPES, EnemyBehaviorContext } from './enemyRegistry';
import {
  DamagePlayerFn,
  updateBossBeams,
  updateEnemyBullets,
  updateEnemyHooks,
  updateHaloMines,
  updateLavaFissures,
  updateMawJawRails,
  updateMawLanterns,
  updatePrismPylons,
  updatePrismTripwires,
  updateRuneSeals,
  updateSanctuaryZones,
  updateVolatileBlasts,
  updateWebSlowZones,
} from './engine/hazardsSystem';
import {
  spawnAbyssalShardDrop,
  spawnCraftOrbDrop,
  spawnModifierBonusCrate,
  spawnPhysicalLoot,
  spawnScriptedDefenseCubes,
  spawnScriptedTutorialModule,
  spawnSolarSealDrop,
  updateLootDrops,
} from './engine/lootSystem';
import {
  getEternalLightCrownMeta,
  getEternalLightMobSealDrop,
  getEternalLightStageSealReward,
} from './eternalLight';
import {
  buildRunStats,
  buildStageTelemetryRecord,
  type StageTelemetryLoadoutMeta,
} from './engine/telemetryBuilder';
import {
  clearEnemyBulletsNear,
  clearWorldPools,
  CollectedLootPayload,
  createInitialWorldState,
  distToPlayerHitbox,
  ENEMY_BULLET_RADII,
  EnemyKind,
  EnemyUnit,
  EngineCallbacks,
  EngineWorldState,
  rebuildEnemySpatialGrid,
  SpawnEdge,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnExplosionParticles,
  spawnFloatingText,
  spawnParticle,
  updateFloatingTexts,
  updateParticles,
  updateTransientFx,
  updateWorldClouds,
  ViewportMetrics,
  WORLD_H,
  WORLD_W,
} from './engineState';
import { InputController } from './inputController';
import {
  emitCastNode,
  fireOverboreVentBurst,
  updateDelayedMythicCasts,
  updateFireZonesAndStatus,
  updatePlayerBullets,
} from './ordnanceCombat';
import type { PlaytestStageRecord } from './playtestTypes';
import {
  getCanonicalEnemyHp,
  getEnemyLevel,
  getStageDropDiminishingMult,
  getWaveDropDensityScale,
  rollEnemyArmor,
  rollStageDropItemLevel,
} from './progression';
import { isActBossKind } from './radioChatter';
import { renderGameWorld } from './renderer';
import { createSpriteAtlas, SpriteAtlas } from './sprites';
import {
  getMawAreaLevel,
  getMawDepthWaveShardPool,
  isMawBossDepth,
  MAW_TAUNT_TIERS,
  MAW_VOID_INVERSION_DEPTH,
} from './mawUpgrades';
import {
  BountyContract,
  BountyRunScaling,
  CastPlan,
  CompiledDefenseProfile,
  CompiledMawBonuses,
  EternalLightCrown,
  RelicId,
  RunStats,
  VisualSettings,
  WeaponSpecialtyId,
} from './types';
import {
  emitBossPhaseDamageParticles,
  spawnBiomeDeathBurst,
} from './unitAnimations';
import {
  rollWaveModifier,
  WAVE_MODIFIER_HANDLERS,
  WaveModifierContext,
  WaveModifierHandler,
} from './waveModifiers';

export { WORLD_W, WORLD_H };
export type { CollectedLootPayload, EngineCallbacks };

const VOID_REGULAR_KINDS = new Set<EnemyKind>([
  'void_sphynx',
  'void_maine_coon',
  'void_tuxedo',
  'eldritch_mawcat',
  'eldritch_ocular',
]);

export class WinghoundEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private atlas: SpriteAtlas;
  private callbacks: EngineCallbacks;
  private biome: BiomeActConfig = DEFAULT_BIOME_ACT;
  private world: EngineWorldState;
  private input: InputController;

  private rafId: number | null = null;
  private lastFrameTs = 0;
  private paused = true;
  private running = false;

  // Viewport transform (letterboxed 16:9 logical arena inside full viewport)
  private viewport: ViewportMetrics = {
    viewScale: 1,
    viewOffsetX: 0,
    viewOffsetY: 0,
    dpr: 1,
  };

  private handleResizeBound: () => void;
  private enemyBehaviorCtx: EnemyBehaviorContext;
  private modifierCtx: WaveModifierContext;
  private handleEnemyDeathBound: (e: EnemyUnit) => void;
  private damagePlayerBound: DamagePlayerFn;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not initialize 2D rendering context');
    }
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.atlas = createSpriteAtlas();
    this.world = createInitialWorldState();

    this.input = new InputController(
      this.canvas,
      () => this.viewport,
      () => this.running && !this.paused,
      () => this.world.player.aimAngle,
      this.handleCanvasWorldClick.bind(this)
    );

    this.enemyBehaviorCtx = {
      world: this.world,
      spawnEnemy: this.spawnEnemy.bind(this),
      spawnPhysicalLoot: (x, y, kind, itemLevel, source, minRarity, luckBoost) =>
        spawnPhysicalLoot(this.world, x, y, kind, itemLevel, source, minRarity, luckBoost),
      onBaronDefeated: this.handleBaronDefeated.bind(this),
      onBossSpecialChatter: (bossKind, attackId, castIndex) =>
        this.callbacks.onBossSpecialChatter?.({
          bossKind,
          attackId,
          castIndex,
          evolutionTier: this.world.activeStage?.bossEvolutionTier,
        }),
      onMawBossChaseDrop: (payload) =>
        this.callbacks.onMawBossChaseDrop?.(payload),
    };

    this.modifierCtx = {
      world: this.world,
      spawnEnemy: this.spawnEnemy.bind(this),
      spawnModifierBonusCrate: (x, y, label) =>
        spawnModifierBonusCrate(this.world, x, y, label),
      damagePlayer: (raw, acc, heavy, boss) =>
        this.damagePlayer(raw, acc, heavy, boss, 'flak_barrage'),
    };

    this.handleEnemyDeathBound = this.handleEnemyDeath.bind(this);
    this.damagePlayerBound = this.damagePlayer.bind(this);
    this.handleResizeBound = this.resize.bind(this);
    window.addEventListener('resize', this.handleResizeBound);

    this.resize();
    this.startLoop();
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input.destroy();
    window.removeEventListener('resize', this.handleResizeBound);
  }

  public setBiome(biome: BiomeActConfig): void {
    this.biome = biome;
  }

  public setCastPlan(plan: CastPlan): void {
    this.world.castPlan = plan;
    if (this.world.player.castBlockCursor >= plan.blocks.length) {
      this.world.player.castBlockCursor = 0;
    }
  }

  public setDefenseProfile(
    profile: CompiledDefenseProfile,
    ownedRelics?: RelicId[]
  ): void {
    const p = this.world.player;
    const prevMaxHp = Math.max(1, p.maxHp);
    const prevMaxShield = p.maxShield;
    const hpRatio = p.hp / prevMaxHp;

    this.world.defenseProfile = profile;
    if (ownedRelics) {
      this.world.ownedRelicIds = new Set(ownedRelics);
    }

    // Scale current Hull proportionally when Max Hull changes mid-run (prevents free-heal exploits)
    p.maxHp = profile.maxHull;
    p.hp = Math.max(1, Math.min(profile.maxHull, Math.round(hpRatio * profile.maxHull)));

    // Energy Shield starts full if newly gained from 0, else scales cleanly
    p.maxShield = profile.maxShield;
    if (profile.maxShield <= 0) {
      p.shield = 0;
    } else if (prevMaxShield <= 0) {
      p.shield = profile.maxShield;
    } else {
      const esRatio = p.shield / prevMaxShield;
      p.shield = Math.min(profile.maxShield, Math.round(esRatio * profile.maxShield));
    }

    if (this.running) {
      this.emitHudSnapshot();
    }
  }

  public setTouchFocus(active: boolean): void {
    this.input.setTouchFocus(active);
  }

  public setAutoAimEnabled(enabled: boolean): void {
    this.input.setAutoAimEnabled(enabled);
  }

  public setVisualSettings(settings: VisualSettings): void {
    this.world.projectileOutlines = Boolean(settings.projectileOutlines);
    this.world.playerProjectileOpacity = Math.max(
      0.3,
      Math.min(1.0, Number(settings.playerProjectileOpacity) || 1.0)
    );
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.input.clearActiveInputs();
    }
  }

  public setBaronHistory(
    seenInActs: number[],
    dryStagesInAct: Record<number, number>
  ): void {
    this.world.baronSeenInActs = [...seenInActs];
    this.world.baronDryStagesInAct = { ...dryStagesInAct };
  }

  public syncBountyEscrowCounts(
    escrowItemCount: number,
    escrowOrbCount: number,
    escrowScrip: number
  ): void {
    if (!this.world.activeBounty) return;
    this.world.activeBounty.escrowItemCount = escrowItemCount;
    this.world.activeBounty.escrowOrbCount = escrowOrbCount;
    this.world.activeBounty.escrowScrip = escrowScrip;
    if (this.running) {
      this.emitHudSnapshot();
    }
  }

  public startStage(
    stage: StageConfig,
    plan: CastPlan,
    defenseProfile?: CompiledDefenseProfile,
    ownedRelics?: RelicId[],
    baronHistory?: { seenInActs: number[]; dryStagesInAct: Record<number, number> },
    options?: {
      startAtFinaleWave?: boolean;
      stageAlreadyCleared?: boolean;
      activeBounty?: { contract: BountyContract; scaling: BountyRunScaling };
      isSandboxRun?: boolean;
      sandboxStartPhase?: 1 | 2 | 3;
      includeExperimental?: boolean;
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
      };
      lightRun?: {
        stageNum: number;
        crown: EternalLightCrown;
        isFirstClear: boolean;
        priorHighestCrown: EternalLightCrown;
        solariusAspect?: 1 | 2;
      };
    }
  ): void {
    const w = this.world;
    this.biome = BIOME_ACT_REGISTRY[stage.biomeId] ?? DEFAULT_BIOME_ACT;
    w.activeStage = stage;
    w.activeStageAlreadyCleared = Boolean(options?.stageAlreadyCleared);
    const incExp = Boolean(options?.includeExperimental);
    w.experimentalMythics = Boolean(options?.experimentalMythics);
    // Bounties unlock the full endgame module pool so Act 1-3 Bounty drops stay exciting
    w.allowedModuleIds = options?.activeBounty
      ? getUnlockedModuleIdsForAct(5, incExp)
      : getUnlockedModuleIdsForAct(stage.actNumber, incExp);
    w.biomeRegularKinds = this.biome.regularEnemyKinds;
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

    const p = w.player;
    p.x = WORLD_W * 0.5;
    p.y = WORLD_H * 0.82;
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
    p.focusActive = false;
    p.stillnessRatio = 0;
    p.aimTargetX = WORLD_W * 0.5;
    p.aimTargetY = WORLD_H * 0.35;
    p.solarAstrolabeHoldSec = 0;
    p.solarAstrolabePulseCd = 0;
    p.cathedralRefractorCd = 0;
    p.ironcladBraceTimer = 0;
    p.trenchDampenTimer = 0;
    p.clockworkBossHits = 0;
    p.dreadnoughtUsedLowPlate = false;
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
    this.canvas.style.cursor = '';
    w.swarmWarnings = [];
    w.flakZones = [];
    w.flakCooldown = 0;
    w.lavaFissures = [];
    w.runeSeals = [];
    w.sanctuaryZones = [];
    w.webSlowZones = [];
    w.activeHooks = [];
    w.bossBeams = [];
    w.mawLanterns = [];
    w.mawJawRails = [];
    w.prismTripwires = [];
    w.haloMines = [];
    w.prismPylons = [];
    w.swarmTriggerIcd = 0;
    w.swarmPackRemaining = {};
    w.nextSwarmPackId = 1;
    w.isSandboxRun = Boolean(options?.isSandboxRun);
    w.sandboxStartPhase = options?.sandboxStartPhase ?? 1;
    w.modifierClearCrateAwarded = false;
    w.waveRegularDropsSpawned = 0;
    w.stageRegularDropsSpawned = 0;
    w.stageWeaponsSpawned = 0;
    w.scriptedTutorialDropSpawned = false;
    w.scriptedDefenseDropSpawned = false;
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
    w.stageHitsTaken = 0;
    w.stageEvades = 0;
    w.stageMinHullPct = 100;
    w.stageWaveEvents = [];
    w.stageDropsSpawned = [];
    w.stageWeaponIlvlViolation = false;
    w.stageArmorBreaks = 0;
    w.mobTelegraphStaggerTimer = 0;
    w.activeBounty = options?.activeBounty
      ? {
          contract: options.activeBounty.contract,
          scaling: options.activeBounty.scaling,
          escrowItemCount: 0,
          escrowOrbCount: 0,
          escrowScrip: 0,
        }
      : null;
    w.crosswindTimer = 0;
    w.crosswindDir = 0;
    w.crosswindStrength = 0;
    w.volatileBlasts = [];
    w.doubleBossSpecialStaggerTimer = 0;
    w.warrantDropContext = {
      eligible: false,
      stagesSinceWarrant: 0,
      droppedThisRun: false,
    };

    // Final Maw endless descent state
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
    }
    w.mawShardsRunTotal = 0;
    w.mawShardsCurrentDepth = 0;
    w.mawWaveShardsRemaining = 0;
    w.mawBossDefeatedThisDepth = false;
    w.awaitingMawBossDecision = false;
    w.mawBossesSlainRun = 0;
    w.mawChassisDroppedRun = 0;
    w.mawOrbsDroppedRun = 0;
    w.mawFirstM10ClearTriggered = false;

    // The Eternal Light Spire runtime state
    if (stage.isEternalLight || options?.lightRun) {
      w.isEternalLightRun = true;
      w.lightCrown = options?.lightRun?.crown ?? stage.lightCrown ?? 1;
      w.lightStageIndex = options?.lightRun?.stageNum ?? stage.lightStageIndex ?? 1;
      w.lightFirstClearForStage = Boolean(options?.lightRun?.isFirstClear);
      w.lightPriorHighestCrown = options?.lightRun?.priorHighestCrown ?? w.lightCrown;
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
      w.lightSolariusAspect = undefined;
    }
    w.lightSealsRunTotal = 0;
    w.lightFirstClearBonusSeals = 0;
    w.lightRelicsDroppedRun = 0;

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
    this.running = true;
    this.paused = false;

    this.setupWave(initialWave);
    this.emitHudSnapshot();
  }

  public startMawRun(
    startDepth: number,
    tauntTier: 0 | 1 | 2 | 3,
    plan: CastPlan,
    defenseProfile: CompiledDefenseProfile,
    ownedRelics: RelicId[],
    mawContext: {
      bonuses: CompiledMawBonuses;
      unlockedSpecialties: WeaponSpecialtyId[];
      pendingBlueprintPriority: WeaponSpecialtyId | null;
      priorBestDepth: number;
      priorVoidBreach: boolean;
      includeExperimental?: boolean;
      experimentalMythics?: boolean;
    }
  ): void {
    const safeDepth = Math.max(1, Math.floor(startDepth));
    const stage = buildFinalMawStageConfig(safeDepth);
    this.startStage(stage, plan, defenseProfile, ownedRelics, undefined, {
      includeExperimental: mawContext.includeExperimental,
      experimentalMythics: mawContext.experimentalMythics,
      mawBonuses: mawContext.bonuses,
      unlockedSpecialties: mawContext.unlockedSpecialties,
      mawRun: {
        startDepth: safeDepth,
        tauntTier,
        bonuses: mawContext.bonuses,
        unlockedSpecialties: mawContext.unlockedSpecialties,
        pendingBlueprintPriority: mawContext.pendingBlueprintPriority,
        priorBestDepth: mawContext.priorBestDepth,
        priorVoidBreach: mawContext.priorVoidBreach,
      },
    });
  }

  private bankFloorShards(): number {
    const w = this.world;
    let banked = 0;
    for (let i = w.lootDrops.length - 1; i >= 0; i -= 1) {
      const drop = w.lootDrops[i];
      if (drop.kind === 'shard') {
        banked += Math.max(1, Math.round(drop.shardAmount ?? 1));
        w.lootDrops.splice(i, 1);
      }
    }
    if (banked > 0) {
      w.mawShardsRunTotal += banked;
      w.mawShardsCurrentDepth += banked;
      this.callbacks.onLootCollected({ kind: 'shard', amount: banked });
    }
    return banked;
  }

  private bankFloorSeals(stageCleared = false): number {
    const w = this.world;
    let banked = 0;
    for (let i = w.lootDrops.length - 1; i >= 0; i -= 1) {
      const drop = w.lootDrops[i];
      if (drop.kind === 'seal') {
        banked += Math.max(1, Math.round(drop.sealAmount ?? 1));
        w.lootDrops.splice(i, 1);
      }
    }
    if (stageCleared && w.isEternalLightRun && !w.isSandboxRun) {
      const stageBonus = getEternalLightStageSealReward(
        w.lightStageIndex,
        w.lightCrown,
        w.lightFirstClearForStage
      );
      banked += stageBonus.totalSeals;
      w.lightFirstClearBonusSeals = stageBonus.firstClearBonus;
    }
    if (banked > 0) {
      w.lightSealsRunTotal += banked;
      this.callbacks.onLootCollected({ kind: 'seal', amount: banked });
    }
    return banked;
  }

  private resolveMawBossLootWindowEnd(): void {
    const w = this.world;
    this.bankFloorShards();
    w.bossLootWindowSec = 0;
    this.callbacks.onMawDepthCleared?.({
      depth: w.mawDepth,
      shardsBankedFromDepth: w.mawShardsCurrentDepth,
      wasBossDepth: true,
    });
    if (
      w.mawDepth >= MAW_VOID_INVERSION_DEPTH &&
      !w.mawPriorVoidBreach &&
      !w.mawFirstM10ClearTriggered
    ) {
      w.mawFirstM10ClearTriggered = true;
      this.callbacks.onMawVoidInversionBreach?.(w.mawDepth);
    }
    w.awaitingMawBossDecision = true;
    this.emitHudSnapshot();
  }

  public continueMawAfterBoss(): void {
    const w = this.world;
    if (!w.isFinalMawRun || !w.awaitingMawBossDecision) return;
    this.bankFloorShards();
    const p = w.player;
    p.hp = Math.min(p.maxHp, Math.round(p.hp + p.maxHp * 0.35));
    p.shield = p.maxShield;
    p.esDelayTimer = 0;
    p.invulnTimer = 1.1;

    w.mawDepth += 1;
    w.mawShardsCurrentDepth = 0;
    w.mawBossDefeatedThisDepth = false;
    w.awaitingMawBossDecision = false;
    w.bossLootWindowSec = 0;
    w.victoryEmittedForBoss = false;

    const nextStage = buildFinalMawStageConfig(w.mawDepth);
    w.activeStage = nextStage;
    w.totalStageWaves = nextStage.totalWaves;
    w.wave = 1;
    soundEngine.playMawSonarPing();
    this.setupWave(1);
    this.paused = false;
    this.emitHudSnapshot();
  }

  public extractFromMaw(): void {
    const w = this.world;
    if (!w.isFinalMawRun) return;
    this.bankFloorShards();
    w.awaitingMawBossDecision = false;
    w.bossLootWindowSec = 0;
    w.victoryEmittedForBoss = true;
    this.paused = true;
    this.running = false;
    this.emitHudSnapshot();
    this.callbacks.onVictoryReady(this.getRunStats(true));
  }

  public startNewRun(
    plan: CastPlan,
    defenseProfile?: CompiledDefenseProfile,
    ownedRelics?: RelicId[]
  ): void {
    this.startStage(getStageConfig(1, 1), plan, defenseProfile, ownedRelics);
  }

  public continueEndless(): void {
    const w = this.world;
    const p = w.player;
    w.isEndless = true;
    w.bossLootWindowSec = 0;
    w.victoryEmittedForBoss = false;
    p.hp = Math.min(p.maxHp, Math.round(p.hp + p.maxHp * 0.35));
    p.shield = p.maxShield;
    p.esDelayTimer = 0;
    w.wave += 1;
    this.setupWave(w.wave);
    this.running = true;
    this.paused = false;
    this.emitHudSnapshot();
  }

  public finishBossLootWindowEarly(): void {
    const w = this.world;
    if (w.bossLootWindowSec > 0 && !w.victoryEmittedForBoss) {
      if (w.isFinalMawRun && !w.isSandboxRun) {
        this.resolveMawBossLootWindowEnd();
        return;
      }
      if (w.isEternalLightRun && !w.isSandboxRun) {
        this.bankFloorSeals(true);
      }
      w.bossLootWindowSec = 0;
      w.victoryEmittedForBoss = true;
      this.paused = true;
      this.callbacks.onVictoryReady(this.getRunStats(true));
    }
  }

  public dismissBazaarAndAdvanceWave(): void {
    const w = this.world;
    if (!w.awaitingBazaarWaveAdvance && !w.crackedBaron) return;
    if (w.crackedBaron) {
      spawnExplosionParticles(w, w.crackedBaron.x, w.crackedBaron.y, '#FDE047', 22);
      spawnBlastRing(w, w.crackedBaron.x, w.crackedBaron.y, 74, '#D4A048', true);
      spawnFloatingText(
        w,
        w.crackedBaron.x,
        w.crackedBaron.y - 26,
        'BARON BARGE DEPARTING!',
        '#F5B041',
        1.1
      );
    }
    w.crackedBaron = null;
    w.awaitingBazaarWaveAdvance = false;
    w.waveClearDelay = 0;
    this.canvas.style.cursor = '';

    if (w.wave < w.totalStageWaves) {
      w.wave += 1;
      this.setupWave(w.wave);
      this.paused = false;
    } else if (!w.victoryEmittedForBoss) {
      w.victoryEmittedForBoss = true;
      this.paused = true;
      this.callbacks.onVictoryReady(this.getRunStats(true));
    }
    this.emitHudSnapshot();
  }

  public getSawBaronThisStage(): boolean {
    return this.world.stageWaveEvents.includes('treasure_cat');
  }

  private handleBaronDefeated(x: number, y: number, level: number): void {
    const w = this.world;
    const stage = w.activeStage ?? getStageConfig(1, 1);
    const scripPurse = getBaronKillPurse(level, w.mawBonuses ?? undefined);
    const dockX = Math.max(165, Math.min(WORLD_W - 165, x));
    const dockY = Math.max(145, Math.min(WORLD_H - 220, y));

    w.crackedBaron = {
      x: dockX,
      y: dockY,
      actNumber: stage.actNumber,
      stageIndex: stage.stageIndex,
      areaLevel: stage.areaLevel,
      hovered: false,
      pulsePhase: 0,
    };

    if (!w.baronSeenInActs.includes(stage.actNumber)) {
      w.baronSeenInActs.push(stage.actNumber);
    }
    w.baronDryStagesInAct[stage.actNumber] = 0;

    spawnFloatingText(
      w,
      dockX,
      dockY - 30,
      `+${scripPurse} BRASS SCRIP · BAZAAR READY!`,
      '#FDE047',
      1.32
    );

    this.callbacks.onBaronDefeated?.({
      actNumber: stage.actNumber,
      stageIndex: stage.stageIndex,
      areaLevel: stage.areaLevel,
      scripPurse,
    });
    this.emitHudSnapshot();
  }

  private handleCanvasWorldClick(worldX: number, worldY: number): boolean {
    const dock = this.world.crackedBaron;
    if (!dock || !this.world.awaitingBazaarWaveAdvance) return false;
    const dist = Math.hypot(worldX - dock.x, worldY - dock.y);
    if (dist <= 76) {
      this.callbacks.onOpenBazaarRequested?.();
      return true;
    }
    return false;
  }

  public getRunStats(stageCleared = false): RunStats {
    return buildRunStats(this.world, stageCleared);
  }

  public buildStageTelemetry(
    outcome: PlaytestStageRecord['outcome'],
    loadout: StageTelemetryLoadoutMeta
  ): PlaytestStageRecord {
    return buildStageTelemetryRecord(this.world, outcome, loadout);
  }

  private getActiveModifierHandler(): WaveModifierHandler | null {
    const mod = this.world.activeWaveModifier;
    return mod ? WAVE_MODIFIER_HANDLERS[mod.id] : null;
  }

  /**
   * Returns the full-stage wave-event handler for Bounties whose mutator mirrors
   * a Sky Event (`swarm`, `flak_barrage`, `ace_squadron`, `crosswind` -> `hold_the_line`) —
   * without setting `activeWaveModifier` so Bounties never grant wave-event drop boosts or bonus clear crates.
   */
  private getBountyWaveModifierHandler(): WaveModifierHandler | null {
    const bounty = this.world.activeBounty;
    if (!bounty) return null;
    const mutId = bounty.contract.mutatorId;
    if (mutId === 'flak_barrage') return WAVE_MODIFIER_HANDLERS.flak_barrage;
    const isPreFinale = this.world.wave < this.world.totalStageWaves;
    if (!isPreFinale) return null;
    if (mutId === 'swarm') return WAVE_MODIFIER_HANDLERS.swarm;
    if (mutId === 'ace_squadron') return WAVE_MODIFIER_HANDLERS.ace_squadron;
    if (mutId === 'crosswind') return WAVE_MODIFIER_HANDLERS.hold_the_line;
    return null;
  }

  private resize(): void {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;

    // Fit 1280x720 wide arena with subtle breathing margin
    const scaleX = w / WORLD_W;
    const scaleY = h / WORLD_H;
    const viewScale = Math.min(scaleX, scaleY);
    this.viewport = {
      dpr,
      viewScale,
      viewOffsetX: (w - WORLD_W * viewScale) * 0.5,
      viewOffsetY: (h - WORLD_H * viewScale) * 0.5,
    };
  }

  private startLoop(): void {
    this.lastFrameTs = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastFrameTs) / 1000;
      this.lastFrameTs = now;
      const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);

      if (rawDt > 0.001) {
        const instFps = 1 / rawDt;
        this.world.fpsSmoothed =
          this.world.fpsSmoothed * 0.92 + Math.min(120, instFps) * 0.08;
      }

      if (this.running && !this.paused) {
        this.update(dt);
      } else {
        // Gentle cloud drift even while paused/title background
        updateWorldClouds(this.world, dt * 0.35);
      }

      renderGameWorld(
        this.ctx,
        this.canvas.width,
        this.canvas.height,
        this.world,
        this.atlas,
        this.biome,
        this.viewport,
        this.input.getView(),
        { running: this.running, paused: this.paused },
        this.getActiveModifierHandler() ?? this.getBountyWaveModifierHandler()
      );
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private setupWave(waveNum: number): void {
    const w = this.world;
    const stage = w.activeStage ?? getStageConfig(1, 1);
    w.waveSpawnQueue = [];
    w.waveSpawnTimer = 0.4;
    w.webSlowZones = [];
    w.player.webSlowed = false;
    w.player.webSlowMult = 1;
    w.waveClearDelay = 0;
    w.waveClearGraceSec = 2.0;
    w.holdZone = null;
    w.treasureTracker = null;
    w.crackedBaron = null;
    w.awaitingBazaarWaveAdvance = false;
    w.swarmWarnings = [];
    w.flakZones = [];
    w.flakCooldown = 0;
    w.lavaFissures = [];
    w.runeSeals = [];
    w.sanctuaryZones = [];
    w.mawLanterns = [];
    w.mawJawRails = [];
    w.prismTripwires = [];
    w.haloMines = [];
    w.prismPylons = [];
    w.activeHooks = [];
    w.volatileBlasts = [];
    w.modifierClearCrateAwarded = false;
    w.waveRegularDropsSpawned = 0;

    // Dedicated brisk Final Maw wave / boss cadence (zero Sky Events, pure Shard waves or solo Charybdis!)
    if (w.isFinalMawRun && !w.isSandboxRun) {
      w.activeWaveModifier = null;
      const mawLv = getMawAreaLevel(w.mawDepth);
      if (isMawBossDepth(w.mawDepth)) {
        soundEngine.playBossHorn();
        soundEngine.playMawSonarPing();
        w.waveBannerText = `FINAL MAW · M-${w.mawDepth} · LEVIATHAN-CAT CHARYBDIS (Lv ${mawLv})`;
        w.waveBannerTimer = 2.4;
        w.waveSpawnQueue.push({
          kind: 'boss_maw_leviathan',
          delay: 0.55,
        });
        return;
      }

      const totalDepthShards = getMawDepthWaveShardPool(
        w.mawDepth,
        w.mawBonuses?.shardYieldMult ?? 1,
        w.mawTauntTier
      );
      const wave1Share = Math.max(4, Math.floor(totalDepthShards * 0.45));
      w.mawWaveShardsRemaining =
        waveNum === 1 ? wave1Share : Math.max(4, totalDepthShards - wave1Share);
      w.waveBannerText = `FINAL MAW · M-${w.mawDepth} · Wave ${waveNum}/${stage.totalWaves} · Lv ${mawLv}`;
      w.waveBannerTimer = 1.5;
      w.waveClearGraceSec = 0.75;

      const count = Math.min(11, 7 + Math.floor(w.mawDepth / 8) + (waveNum === 2 ? 2 : 0));
      const delay = Math.max(0.24, 0.5 - Math.min(0.24, w.mawDepth * 0.01));
      const voidPool: EnemyKind[] = [
        'void_sphynx',
        'void_maine_coon',
        'void_tuxedo',
        'eldritch_mawcat',
        'eldritch_ocular',
      ];
      const t2Pool: EnemyKind[] = stage.tier2PackKinds ?? [
        'magma_caracal',
        'hell_gargoyle',
        'siamese_sniper',
      ];

      for (let i = 0; i < count; i += 1) {
        const useT2 = i % 3 === 1 && t2Pool.length > 0;
        const kind = useT2
          ? t2Pool[(i + w.mawDepth + waveNum) % t2Pool.length]
          : voidPool[(i * 2 + w.mawDepth + waveNum) % voidPool.length];
        const isElite = i === count - 1 || (waveNum === 2 && i === Math.floor(count * 0.5));
        const edge: SpawnEdge = i % 4 === 2 ? 'left' : i % 4 === 3 ? 'right' : 'top';
        w.waveSpawnQueue.push({
          kind,
          delay: i === 0 ? 0.25 : delay,
          isElite,
          isTier2: useT2,
          edge,
        });
      }
      return;
    }

    const totalWaves = stage.totalWaves;
    const bounty = w.activeBounty;
    const areaLevel = bounty ? bounty.scaling.enemyLevel : stage.areaLevel;
    const isFinaleWave = waveNum >= totalWaves;

    if (isFinaleWave) {
      w.activeWaveModifier = null;
      soundEngine.playBossHorn();
      const escortKind = this.biome.regularEnemyKinds[0];

      if (bounty && bounty.contract.variant === 'double_boss') {
        const primaryBoss = getPrimaryBossKindForStage(stage.id);
        const companionBoss = bounty.contract.companionBossKind ?? 'boss_nyx_void';
        // Cap Nyx Void-Sovereign inside Bounties to Form I or Form II so Twin-Crown arenas stay readable
        const evoTier = Math.min(
          2,
          Math.max(1, Math.ceil((areaLevel - 40) / 10))
        ) as 1 | 2;
        w.waveBannerText = `BOUNTY · Twin-Crown Dual Bosses (Lv ${areaLevel})`;
        w.waveBannerTimer = 3.2;
        this.spawnEnemy(
          primaryBoss,
          false,
          'top',
          { x: WORLD_W * 0.33, y: -115 },
          false,
          undefined,
          Boolean(stage.isEndlessDark && primaryBoss !== 'boss_nyx_void'),
          primaryBoss === 'boss_nyx_void' ? evoTier : undefined
        );
        this.spawnEnemy(
          companionBoss,
          false,
          'top',
          { x: WORLD_W * 0.67, y: -115 },
          false,
          undefined,
          Boolean(stage.isEndlessDark && companionBoss !== 'boss_nyx_void'),
          companionBoss === 'boss_nyx_void' ? evoTier : undefined
        );
      } else if (stage.isBossStage) {
        const isTier2Boss = Boolean(
          stage.isTier2Boss || (stage.isEndlessDark && stage.finaleEnemyKind !== 'boss_nyx_void')
        );
        const resolvedEvoTier =
          bounty && stage.finaleEnemyKind === 'boss_nyx_void' && stage.bossEvolutionTier
            ? (Math.min(2, stage.bossEvolutionTier) as 1 | 2)
            : stage.bossEvolutionTier;
        w.waveBannerText = isTier2Boss
          ? `VOID BOSS · ${stage.finaleName} · Lv ${areaLevel}`
          : `${stage.finaleName} · Lv ${areaLevel}`;
        w.waveBannerTimer = 2.8;
        w.waveSpawnQueue.push({
          kind: stage.finaleEnemyKind,
          delay: 0.9,
          isTier2: isTier2Boss,
          bossEvolutionTier: resolvedEvoTier,
        });
      } else {
        const minibossTier2 = Boolean(
          stage.isEndlessDark && !VOID_REGULAR_KINDS.has(stage.finaleEnemyKind)
        );
        w.waveBannerText = `Miniboss · ${stage.finaleName} (Lv ${areaLevel})`;
        w.waveBannerTimer = 2.6;
        w.waveSpawnQueue.push({
          kind: stage.finaleEnemyKind,
          delay: 0.85,
          isMiniboss: true,
          minibossName: stage.finaleName,
          isTier2: minibossTier2,
        });
        w.waveSpawnQueue.push({ kind: escortKind, delay: 1.8, edge: 'left' });
        w.waveSpawnQueue.push({ kind: escortKind, delay: 0.6, edge: 'right' });
      }
      if (bounty?.contract.mutatorId === 'flak_barrage') {
        WAVE_MODIFIER_HANDLERS.flak_barrage.setupWave(this.modifierCtx, waveNum);
      }
      return;
    }

    // Active Bounties & Eternal Light replace random Sky Events (pure celestial choreography in Eternal Light)
    const modifier =
      bounty || stage.isEternalLight
        ? null
        : rollWaveModifier(
          waveNum,
          w.lastWaveModifierId,
          w.campaignModifierCount,
          totalWaves,
          stage.actNumber,
          w.stageModifierTriggered,
          {
            stageIndex: stage.stageIndex,
            seenInAct: w.baronSeenInActs.includes(stage.actNumber),
            dryStagesInAct: w.baronDryStagesInAct[stage.actNumber] ?? 0,
            stageAlreadyCleared: w.activeStageAlreadyCleared,
          }
        );
    w.activeWaveModifier = modifier;
    const modHandler = modifier
      ? WAVE_MODIFIER_HANDLERS[modifier.id]
      : this.getBountyWaveModifierHandler();

    if (bounty) {
      const mut = BOUNTY_MUTATORS[bounty.contract.mutatorId];
      w.waveBannerText = `BOUNTY · Wave ${waveNum}/${totalWaves} · ${mut.name} (Lv ${areaLevel})`;
      w.waveBannerTimer = waveNum === 1 ? 3.2 : 2.1;
      if (waveNum === 1) {
        soundEngine.playWarrantStamp();
      }
    } else if (modifier && modHandler) {
      w.lastWaveModifierId = modifier.id;
      w.campaignModifierCount += 1;
      w.stageModifierTriggered = true;
      w.stageWaveEvents.push(modifier.id);
      w.waveBannerText = `${stage.code} · Wave ${waveNum}/${totalWaves} · ${modifier.name}`;
      w.waveBannerTimer = 2.1;
      soundEngine.playWaveModifierAlert(modHandler.alertTone);
    } else {
      w.waveBannerText = `${stage.code} ${stage.name} · Wave ${waveNum}/${totalWaves} · Lv ${areaLevel}`;
      w.waveBannerTimer = 1.8;
    }

    if (modHandler && modHandler.setupWave(this.modifierCtx, waveNum)) {
      return;
    }

    const baseCount = this.biome.getWaveBaseCount(waveNum, stage.isBossStage);
    const delayBase = this.biome.getWaveBaseDelay(waveNum, stage.isBossStage);
    // Slight mob density ramp nearing the end of each Act (Stage 1..4: +0/+0/+1/+2)
    const stageDensityBonus = stage.stageIndex >= 4 ? 2 : stage.stageIndex >= 3 ? 1 : 0;
    const earlyActTrim = !bounty && !stage.isEndlessDark && stage.actNumber === 1 && stage.stageIndex <= 2 ? -1 : 0;
    const earlyActDelayMult =
      !bounty && !stage.isEndlessDark && stage.actNumber === 1 && stage.stageIndex <= 2
        ? 1.15
        : 1.0;
    const stageDelayMult = 1 - stageDensityBonus * 0.025;
    const rawBase = Math.max(4, baseCount + stageDensityBonus + earlyActTrim);

    const bountyCountMult =
      bounty?.contract.mutatorId === 'swarm'
        ? 1.25
        : bounty?.contract.mutatorId === 'ace_squadron'
          ? 1.1
          : 1.0;
    const bountyDelayMult =
      bounty?.contract.mutatorId === 'swarm' ? 0.88 : 1.0;

    const scaledCount = Math.min(
      24,
      Math.max(
        rawBase,
        Math.round(rawBase * (modifier ? modifier.enemyCountMult : bountyCountMult))
      )
    );
    const scaledDelay = Math.max(
      0.38,
      delayBase *
        stageDelayMult *
        earlyActDelayMult *
        (modifier ? modifier.spawnDelayMult : bountyDelayMult)
    );

    let eliteIndices: Set<number>;
    if (modHandler?.selectEliteIndices) {
      eliteIndices = modHandler.selectEliteIndices(waveNum, scaledCount);
    } else {
      eliteIndices = new Set<number>();
      if (waveNum >= 2 || stage.isBossStage || Boolean(bounty)) {
        eliteIndices.add(scaledCount - 1);
      }
      if ((stage.isBossStage && waveNum >= 3 && scaledCount >= 6) || Boolean(bounty)) {
        eliteIndices.add(Math.floor(scaledCount * 0.5));
      }
      // Permanent Ace Escort Detail mutator adds extra veteran elites every wave
      if (bounty?.contract.mutatorId === 'ace_squadron') {
        eliteIndices.add(Math.max(0, Math.floor(scaledCount * 0.25)));
        eliteIndices.add(Math.min(scaledCount - 1, Math.floor(scaledCount * 0.78)));
      }
    }

    const darkStratum =
      stage.isEndlessDark && stage.endlessDepth
        ? getEndlessDarkStratum(stage.endlessDepth)
        : null;
    const fixedT2Pack = stage.tier2PackKinds ?? [];
    const canSpawnTier2 = Boolean(
      stage.isEndlessDark &&
        darkStratum &&
        darkStratum.t2MixRatio > 0 &&
        fixedT2Pack.length > 0
    );
    // Deterministic pack cadence: interleave the map's single fixed T2 guest pack cleanly into Void waves
    const t2Stride = darkStratum && darkStratum.t2MixRatio >= 0.45 ? 2 : 3;
    let t2PackCursor = waveNum % Math.max(1, fixedT2Pack.length);

    const swarmEdges: SpawnEdge[] = ['top', 'left', 'right', 'bottom'];

    for (let i = 0; i < scaledCount; i += 1) {
      let kind: EnemyKind;
      let isTier2 = false;
      if (canSpawnTier2 && (i + waveNum) % t2Stride === 1) {
        kind = fixedT2Pack[t2PackCursor % fixedT2Pack.length];
        t2PackCursor += 1;
        isTier2 = true;
      } else if (stage.isEndlessDark && (stage.endlessDepth ?? 0) >= 11) {
        const depth = stage.endlessDepth ?? 11;
        const eldritchPool: EnemyKind[] =
          depth >= 21
            ? ['void_sphynx', 'void_maine_coon', 'void_tuxedo', 'eldritch_mawcat', 'eldritch_ocular']
            : ['void_sphynx', 'void_maine_coon', 'void_tuxedo', 'eldritch_mawcat'];
        if (stage.emphasisEnemyKind && Math.random() < 0.44) {
          kind = stage.emphasisEnemyKind;
        } else if (depth >= 21 && Math.random() < 0.44) {
          kind = Math.random() < 0.52 ? 'eldritch_mawcat' : 'eldritch_ocular';
        } else if (depth >= 11 && Math.random() < 0.34) {
          kind = 'eldritch_mawcat';
        } else {
          kind = eldritchPool[Math.floor(Math.random() * eldritchPool.length)];
        }
      } else {
        kind = this.biome.pickWaveEnemyKind(waveNum, stage.emphasisEnemyKind);
      }
      const pickedEdge: SpawnEdge = modHandler?.pickSpawnEdge
        ? modHandler.pickSpawnEdge()
        : bounty?.contract.mutatorId === 'swarm'
          ? swarmEdges[(i + waveNum) % swarmEdges.length]
          : 'top';
      w.waveSpawnQueue.push({
        kind,
        delay: i === 0 ? 0.5 : scaledDelay,
        isElite: eliteIndices.has(i),
        isTier2,
        edge: pickedEdge,
      });
    }

    // Deep Endless Dark (Depth 21+): inject 1 coordinated fragile swarm pack per pre-finale wave!
    // Alternates flanking melee-dive Void Mites (odd waves) and cross-screen Eclipse Locust ribbons (even waves).
    if (stage.isEndlessDark && (stage.endlessDepth ?? 0) >= 21) {
      const depth = stage.endlessDepth ?? 21;
      const useLocustRibbon = waveNum % 2 === 0;
      const packId = w.nextSwarmPackId++;
      const swarmCount = useLocustRibbon
        ? Math.min(16, 10 + Math.floor((depth - 21) / 5))
        : Math.min(14, 10 + Math.floor((depth - 21) / 7));
      w.swarmPackRemaining[packId] = swarmCount;
      const locustEdge: SpawnEdge = waveNum % 4 === 0 ? 'right' : 'left';
      const locustDir: 1 | -1 = locustEdge === 'right' ? -1 : 1;

      for (let s = 0; s < swarmCount; s += 1) {
        w.waveSpawnQueue.push({
          kind: useLocustRibbon ? 'void_locust' : 'void_mite',
          delay: s === 0 ? 0.65 : useLocustRibbon ? 0.14 : 0.16,
          edge: useLocustRibbon ? locustEdge : s % 2 === 0 ? 'left' : 'right',
          swarmPackId: packId,
          swarmRibbonIndex: s,
          swarmDir: useLocustRibbon ? locustDir : undefined,
        });
      }
      soundEngine.playSwarmChitter();
    }
  }

  public jumpSandboxBossPhase(phase: 1 | 2 | 3): void {
    const w = this.world;
    if (!w.isSandboxRun) return;
    w.sandboxStartPhase = phase;
    clearEnemyBulletsNear(w, WORLD_W * 0.5, WORLD_H * 0.5, 2000);
    w.bossBeams = [];
    w.sanctuaryZones = [];
    w.mawLanterns = [];
    w.mawJawRails = [];
    w.prismTripwires = [];
    w.haloMines = [];
    w.prismPylons = [];
    w.runeSeals = [];
    w.lavaFissures = [];
    w.webSlowZones = [];
    w.player.webSlowed = false;
    w.player.webSlowMult = 1;

    // Heal Barnaby cleanly so phase testing starts from a fair baseline
    w.player.hp = w.player.maxHp;
    w.player.shield = w.player.maxShield;
    w.player.invulnTimer = 0.8;

    const boss = w.enemies.find((e) => ENEMY_ARCHETYPES[e.kind].isBoss && e.hp > 0);
    if (!boss) {
      this.restartSandboxBoss();
      return;
    }
    this.applySandboxBossPhase(boss, phase);
    spawnFloatingText(
      w,
      boss.x,
      boss.y + 72,
      `SANDBOX · PHASE ${phase}`,
      '#38BDF8',
      1.28
    );
    this.emitHudSnapshot();
  }

  public restartSandboxBoss(): void {
    const w = this.world;
    if (!w.isSandboxRun || !w.activeStage || !w.castPlan) return;
    this.startStage(
      w.activeStage,
      w.castPlan,
      w.defenseProfile,
      Array.from(w.ownedRelicIds),
      undefined,
      {
        startAtFinaleWave: true,
        isSandboxRun: true,
        sandboxStartPhase: w.sandboxStartPhase,
      }
    );
  }

  private applySandboxBossPhase(boss: EnemyUnit, phase: 1 | 2 | 3): void {
    boss.invulnTimer = 0;
    boss.staggerTimer = 0;
    boss.phaseSetpieceActive = false;
    boss.hoseTimer = 0;
    boss.telegraphTimer = 0;
    boss.bossLullTimer = 0;
    boss.bossStepIndex = 0;
    boss.fireCooldown = 0.45;
    if (phase === 1) {
      boss.hp = boss.maxHp;
      boss.armor = boss.maxArmor;
      boss.phase = 1;
      boss.phaseSetpieceDone = 0;
    } else if (phase === 2) {
      boss.armor = 0;
      boss.hp = Math.max(1, Math.ceil(boss.maxHp * 0.665));
      boss.phase = 1;
      boss.phaseSetpieceDone = 0;
    } else {
      boss.armor = 0;
      boss.hp = Math.max(1, Math.ceil(boss.maxHp * 0.335));
      boss.phase = 2;
      boss.phaseSetpieceDone = 2;
    }
  }

  private spawnEnemy(
    kind: EnemyKind,
    isElite = false,
    edge: SpawnEdge = 'top',
    forcedPos?: { x: number; y: number },
    isMiniboss = false,
    minibossName?: string,
    isTier2 = false,
    bossEvolutionTier?: 1 | 2 | 3 | 4 | 5,
    swarmMeta?: { packId?: number; ribbonIndex?: number; dir?: 1 | -1 }
  ): void {
    const w = this.world;
    const handler = ENEMY_ARCHETYPES[kind];
    const hpLevel =
      w.activeBounty?.scaling.enemyLevel ??
      w.activeStage?.areaLevel ??
      getEnemyLevel(w.wave, isElite, handler.isBoss);
    const attackLevel =
      w.activeBounty?.scaling.enemyAttackLevel ?? hpLevel;
    const init = handler.initSpawn({ world: w, edge, forcedPos });

    const baseHp = getCanonicalEnemyHp(kind, hpLevel, isElite, isMiniboss, isTier2);
    const mawTauntHpMult = w.isFinalMawRun
      ? MAW_TAUNT_TIERS[w.mawTauntTier].enemyHpMult
      : 1;
    // Double Boss Bounties scale each boss to 62% HP so dual encounters stay crisp and fair across all tiers
    const hp =
      w.activeBounty?.contract.variant === 'double_boss' && handler.isBoss
        ? Math.max(1, Math.round(baseHp * 0.62))
        : Math.max(1, Math.round(baseHp * mawTauntHpMult));
    const isArmoredBounty = w.activeBounty?.contract.mutatorId === 'armored_fleet';
    const isAct3IntroRegular =
      !w.scriptedAct3ArmorMobSpawned &&
      !w.activeBounty &&
      !w.activeStage?.isEndlessDark &&
      w.activeStage?.actNumber === 3 &&
      !isElite &&
      !isMiniboss &&
      !handler.isBoss &&
      kind !== 'treasure_cat';
    if (isAct3IntroRegular) {
      w.scriptedAct3ArmorMobSpawned = true;
    }
    const armor = rollEnemyArmor(kind, hpLevel, isElite, isMiniboss, hp, {
      forceArmor: isArmoredBounty || isAct3IntroRegular,
      actNumber: w.activeBounty
        ? 5
        : w.activeStage?.isEndlessDark
          ? 5
          : w.activeStage?.actNumber,
    });
    const modDropMult =
      handler.usesFixedDropChance || isMiniboss
        ? 1.0
        : (w.activeWaveModifier?.dropChanceMult ?? 1.0);
    const densityScale =
      handler.usesFixedDropChance || isMiniboss ? 1.0 : getWaveDropDensityScale(w.wave);
    const dropChance = Math.min(
      0.95,
      handler.getBaseDropChance(isElite, isMiniboss) * modDropMult * densityScale
    );

    // Deep Endless Dark (D-15+, Lv 55+) & Eternal Light brief Entry Ward (75% DR) prevents instant spawn-deletion before opening volleys
    const isDarkWardEligible =
      Boolean(
        w.activeStage?.isEndlessDark ||
          w.activeStage?.isEternalLight ||
          w.activeBounty ||
          w.isFinalMawRun
      ) &&
      hpLevel >= 55 &&
      (handler.isBoss || isMiniboss || isElite);
    const spawnWardSec = isDarkWardEligible
      ? handler.isBoss
        ? 2.2
        : isMiniboss
          ? 1.5
          : 1.0
      : 0;

    w.enemies.push({
      id: w.nextEnemyId++,
      kind,
      level: attackLevel,
      x: init.x,
      y: init.y,
      vx: init.vx,
      vy: init.vy,
      angle: Math.PI / 2,
      radius: handler.getRadius(isElite, isMiniboss),
      hp,
      maxHp: hp,
      armor,
      maxArmor: armor,
      armorBrokenTimer: 0,
      fireCooldown: handler.getInitialFireCooldown(),
      stateTimer: 0,
      telegraphTimer: 0,
      telegraphAngle: Math.PI / 2,
      hitFlash: 0,
      igniteDps: 0,
      igniteTimer: 0,
      igniteTickAccum: 0,
      napalmTickAccum: 0,
      scorchedTimer: 0,
      scorchedBonus: 0,
      sunderTimer: 0,
      sunderBonus: 0,
      phase: 1,
      spiralAngle: Math.random() * Math.PI * 2,
      orbitDir: Math.random() < 0.5 ? 1 : -1,
      targetX: init.targetX,
      targetY: init.targetY,
      scoreValue: handler.getScoreValue(isElite, isMiniboss),
      dropChance,
      isElite: isElite || isMiniboss,
      isMiniboss,
      minibossName,
      isTier2,
      bossEvolutionTier,
      spawnEdge: edge,
      entryGraceTimer: edge !== 'top' ? 0.65 : 0,
      spawnWardTimer: spawnWardSec,
      spawnWardMax: spawnWardSec,
      treasureDir: init.treasureDir,
      treasureBaseY: init.treasureBaseY,
      sparkleTimer: 0,
      swarmPackId: swarmMeta?.packId,
      swarmRibbonIndex: swarmMeta?.ribbonIndex,
      swarmDir: swarmMeta?.dir,
      recoilTimer: 0,
      spawnAnimTimer: 0.32,
      phaseShiftTimer: 0,
      solariusCrown: kind === 'boss_solarius_light' ? w.lightCrown : undefined,
      solariusAspect:
        kind === 'boss_solarius_light'
          ? (w.lightSolariusAspect ?? (w.lightStageIndex === 5 ? 1 : 2))
          : undefined,
    });

    const spawned = w.enemies[w.enemies.length - 1];
    if (w.isSandboxRun && handler.isBoss && !isMiniboss && w.sandboxStartPhase > 1) {
      this.applySandboxBossPhase(spawned, w.sandboxStartPhase);
    }

    if (isActBossKind(kind) && !isMiniboss) {
      this.callbacks.onBossSpawned?.({
        bossKind: kind,
        evolutionTier: bossEvolutionTier,
      });
    } else if (kind === 'treasure_cat') {
      this.callbacks.onBaronSpawned?.();
    }
  }

  private update(dt: number): void {
    const w = this.world;
    w.totalTime += dt;
    w.stageElapsedSec += dt;
    if (w.enemies.length > 0) {
      w.stageCombatElapsedSec += dt;
      if (w.enemies.some((e) => e.hp > 0 && (isActBossKind(e.kind) || e.isMiniboss))) {
        w.stageBossCombatElapsedSec += dt;
      }
    }
    if (w.mobTelegraphStaggerTimer > 0) {
      w.mobTelegraphStaggerTimer = Math.max(0, w.mobTelegraphStaggerTimer - dt);
    }
    if (w.doubleBossSpecialStaggerTimer > 0) {
      w.doubleBossSpecialStaggerTimer = Math.max(0, w.doubleBossSpecialStaggerTimer - dt);
    }
    if (w.swarmTriggerIcd > 0) {
      w.swarmTriggerIcd = Math.max(0, w.swarmTriggerIcd - dt);
    }
    w.spawnsThisFrame = 0;

    if (w.shakeMagnitude > 0) {
      w.shakeMagnitude = Math.max(0, w.shakeMagnitude - dt * 28);
    }
    if (w.waveBannerTimer > 0) {
      w.waveBannerTimer = Math.max(0, w.waveBannerTimer - dt);
      if (w.waveBannerTimer === 0) w.waveBannerText = null;
    }

    // Brief tactile hitstop on heavy impacts
    if (w.hitstopTimer > 0) {
      w.hitstopTimer = Math.max(0, w.hitstopTimer - dt);
      updateParticles(w, dt * 0.35);
      return;
    }

    updateWorldClouds(w, dt);
    updateWebSlowZones(w, dt);
    this.updatePlayer(dt);
    this.updateWaveSpawner(dt);
    (this.getActiveModifierHandler() ?? this.getBountyWaveModifierHandler())?.update(
      this.modifierCtx,
      dt
    );
    this.updateBountyRuntime(dt);
    rebuildEnemySpatialGrid(w);
    this.updateEnemies(dt);
    updateEnemyHooks(w, dt, this.damagePlayerBound);
    updateDelayedMythicCasts(w, dt, this.handleEnemyDeathBound);
    updatePlayerBullets(w, dt, this.handleEnemyDeathBound);
    updateFireZonesAndStatus(w, dt, this.handleEnemyDeathBound);
    updateEnemyBullets(w, dt, this.damagePlayerBound);
    updateBossBeams(w, dt, this.damagePlayerBound);
    updateLavaFissures(w, dt, this.damagePlayerBound);
    updateRuneSeals(w, dt, this.damagePlayerBound);
    updateSanctuaryZones(w, dt, this.damagePlayerBound);
    updateMawLanterns(w, dt);
    updateMawJawRails(w, dt);
    updatePrismTripwires(w, dt, this.damagePlayerBound);
    updateHaloMines(w, dt, this.damagePlayerBound);
    updatePrismPylons(w, dt, this.damagePlayerBound);
    updateVolatileBlasts(w, dt, this.damagePlayerBound);
    updateLootDrops(w, dt, this.callbacks.onLootCollected);
    this.updateCrackedBaron(dt);
    updateParticles(w, dt);
    updateTransientFx(w, dt);
    updateFloatingTexts(w, dt);

    // Boss / Miniboss physical loot collection grace window
    if (w.bossLootWindowSec > 0) {
      if (w.isFinalMawRun && !w.isSandboxRun && w.lootDrops.length === 0 && w.bossLootWindowSec > 0.65) {
        w.bossLootWindowSec = 0.65;
      }
      w.bossLootWindowSec = Math.max(0, w.bossLootWindowSec - dt);
      if (w.bossLootWindowSec === 0 && !w.victoryEmittedForBoss) {
        if (w.isFinalMawRun && !w.isSandboxRun) {
          this.resolveMawBossLootWindowEnd();
        } else {
          if (w.isEternalLightRun && !w.isSandboxRun) {
            this.bankFloorSeals(true);
          }
          w.victoryEmittedForBoss = true;
          this.paused = true;
          this.callbacks.onVictoryReady(this.getRunStats(true));
        }
      }
    }

    w.hudEmitAccum += dt;
    if (w.hudEmitAccum >= 0.08) {
      w.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }
  }

  private updatePlayer(dt: number): void {
    const w = this.world;
    const p = w.player;
    const { moveX, moveY, focus, usingAutoAim } = this.input.computeMovementAndAim(
      w,
      dt
    );

    const webSlowMult = p.webSlowed ? p.webSlowMult : 1.0;
    const speedMult =
      w.defenseProfile.moveSpeedMult *
      (p.ghostwingBoostTimer > 0 ? 1.12 : 1.0) *
      webSlowMult;
    const focusPenalty = focus ? (w.castPlan?.focusMoveSpeedMult ?? 1) : 1;
    const maxSpeed = (focus ? 142 * focusPenalty : 306) * speedMult;
    const targetVx = moveX * maxSpeed;
    const targetVy = moveY * maxSpeed;
    const isReversingOrBraking =
      (moveX === 0 && moveY === 0) || targetVx * p.vx + targetVy * p.vy < 0;
    const responseRate = isReversingOrBraking ? 8.8 : 11.4;
    const blend = Math.min(1, responseRate * dt);
    p.vx += (targetVx - p.vx) * blend;
    p.vy += (targetVy - p.vy) * blend;

    p.x = Math.max(24, Math.min(WORLD_W - 24, p.x + p.vx * dt));
    p.y = Math.max(24, Math.min(WORLD_H - 24, p.y + p.vy * dt));

    // Track Focus Mode & Anchor Brace stillness state (1.0 = stationary, 0.0 = >= 190 px/s)
    p.focusActive = focus;
    const currentSpeed = Math.hypot(p.vx, p.vy);
    p.stillnessRatio = Math.max(0, Math.min(1, 1 - currentSpeed / 190));

    // Track exact aim target point for sky-dropped ordnance (Dive-Siren Shell)
    const inputView = this.input.getView();
    if (!usingAutoAim && inputView.hasMouseMoved && !inputView.usedTouchInput) {
      p.aimTargetX = Math.max(36, Math.min(WORLD_W - 36, inputView.mouseWorldX));
      p.aimTargetY = Math.max(36, Math.min(WORLD_H - 36, inputView.mouseWorldY));
    } else {
      let targetEnemy =
        w.autoAimTargetId >= 0
          ? w.enemies.find((e) => e.id === w.autoAimTargetId && e.hp > 0)
          : undefined;
      if (!targetEnemy) {
        let bestDistSq = Infinity;
        for (let i = 0; i < w.enemies.length; i += 1) {
          const e = w.enemies[i];
          if (e.hp <= 0) continue;
          const d2 = (e.x - p.x) * (e.x - p.x) + (e.y - p.y) * (e.y - p.y);
          if (d2 < bestDistSq) {
            bestDistSq = d2;
            targetEnemy = e;
          }
        }
      }
      if (targetEnemy) {
        p.aimTargetX = Math.max(36, Math.min(WORLD_W - 36, targetEnemy.x));
        p.aimTargetY = Math.max(36, Math.min(WORLD_H - 36, targetEnemy.y));
      } else {
        p.aimTargetX = Math.max(
          36,
          Math.min(WORLD_W - 36, p.x + Math.cos(p.aimAngle) * 340)
        );
        p.aimTargetY = Math.max(
          36,
          Math.min(WORLD_H - 36, p.y + Math.sin(p.aimAngle) * 340)
        );
      }
    }

    // Visual banking based on lateral strafe relative to heading
    const perpSpeed = -Math.sin(p.aimAngle) * p.vx + Math.cos(p.aimAngle) * p.vy;
    const targetBank = Math.max(-1, Math.min(1, perpSpeed / 260));
    p.bank += (targetBank - p.bank) * Math.min(1, 10 * dt);
    p.propAngle += dt * 42;
    p.scarfPhase += dt * (11 + currentSpeed * 0.03);

    if (p.invulnTimer > 0) {
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      // Brass Aegis Fuse Rank 3 Twist (Capacitor Reset): restore 35% Max ES when safe pulse completes
      if (
        p.invulnTimer === 0 &&
        p.dreadnoughtUsedLowPlate &&
        w.defenseProfile.aegisFuseAwakened &&
        p.maxShield > 0
      ) {
        p.dreadnoughtUsedLowPlate = false;
        const esRestore = Math.round(p.maxShield * 0.35);
        p.shield = Math.min(p.maxShield, p.shield + esRestore);
        p.esDelayTimer = 0;
        spawnExplosionParticles(w, p.x, p.y, '#38BDF8', 10);
        spawnFloatingText(w, p.x, p.y - 24, `+${esRestore} ES RESET`, '#7DD3FC', 1.05);
      }
    }
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (p.recoilTimer > 0) p.recoilTimer = Math.max(0, p.recoilTimer - dt);
    if (p.shieldFlash > 0) p.shieldFlash = Math.max(0, p.shieldFlash - dt);
    if (p.evadeRingTimer > 0) p.evadeRingTimer = Math.max(0, p.evadeRingTimer - dt);
    if (p.aegisCooldown > 0) p.aegisCooldown = Math.max(0, p.aegisCooldown - dt);
    if (p.scarfCooldown > 0) p.scarfCooldown = Math.max(0, p.scarfCooldown - dt);
    if (p.coreMantleCooldown > 0) {
      p.coreMantleCooldown = Math.max(0, p.coreMantleCooldown - dt);
    }
    if (p.soulShardCooldown > 0) {
      p.soulShardCooldown = Math.max(0, p.soulShardCooldown - dt);
    }
    if (p.ghostwingBoostTimer > 0) {
      p.ghostwingBoostTimer = Math.max(0, p.ghostwingBoostTimer - dt);
    }
    if (p.siphonThrottleTimer > 0) {
      p.siphonThrottleTimer = Math.max(0, p.siphonThrottleTimer - dt);
    }
    if (p.solarAstrolabePulseCd > 0) {
      p.solarAstrolabePulseCd = Math.max(0, p.solarAstrolabePulseCd - dt);
    }
    if (p.cathedralRefractorCd > 0) {
      p.cathedralRefractorCd = Math.max(0, p.cathedralRefractorCd - dt);
    }
    if (p.ironcladBraceTimer > 0) {
      p.ironcladBraceTimer = Math.max(0, p.ironcladBraceTimer - dt);
    }
    if (p.trenchDampenTimer > 0) {
      p.trenchDampenTimer = Math.max(0, p.trenchDampenTimer - dt);
    }

    // Solar Astrolabe Rank 3 Twist (Solar Counter-Pulse): releasing Focus after 0.6s fires a piercing 190px pulse (5s ICD)
    if (w.defenseProfile.solarAstrolabeAwakened) {
      if (focus) {
        p.solarAstrolabeHoldSec += dt;
      } else {
        if (p.solarAstrolabeHoldSec >= 0.6 && p.solarAstrolabePulseCd <= 0) {
          p.solarAstrolabePulseCd = SOLAR_ASTROLABE_PULSE_COOLDOWN_SEC;
          clearEnemyBulletsNear(w, p.x, p.y, SOLAR_ASTROLABE_PULSE_RADIUS);
          spawnBlastRing(w, p.x, p.y, SOLAR_ASTROLABE_PULSE_RADIUS, '#FEF08A', true);
          spawnExplosionParticles(w, p.x, p.y, '#FDE047', 14);
          spawnFloatingText(w, p.x, p.y - 26, 'SOLAR PULSE!', '#FEF08A', 1.12);
          soundEngine.playPrismLock();
          const pulseDmg = Math.max(
            24,
            Math.round((w.castPlan?.blocks[0]?.damage ?? 36) * 3.0)
          );
          const radSq = SOLAR_ASTROLABE_PULSE_RADIUS * SOLAR_ASTROLABE_PULSE_RADIUS;
          for (let ei = w.enemies.length - 1; ei >= 0; ei -= 1) {
            const foe = w.enemies[ei];
            if (foe.hp <= 0 || (foe.invulnTimer ?? 0) > 0) continue;
            const dx = foe.x - p.x;
            const dy = foe.y - p.y;
            if (dx * dx + dy * dy <= radSq) {
              foe.hp = Math.max(0, foe.hp - pulseDmg);
              foe.hitFlash = 0.1;
              w.stageDamageDealt += pulseDmg;
              if (foe.hp <= 0) {
                this.handleEnemyDeath(foe);
              }
            }
          }
        }
        p.solarAstrolabeHoldSec = 0;
      }
    }

    // Energy Shield recharge delay & regeneration
    if (p.maxShield > 0 && p.shield < p.maxShield) {
      if (p.esDelayTimer > 0) {
        p.esDelayTimer = Math.max(0, p.esDelayTimer - dt);
      } else if (w.defenseProfile.esRechargeRate > 0) {
        p.shield = Math.min(
          p.maxShield,
          p.shield + w.defenseProfile.esRechargeRate * dt
        );
      }
    }

    // Passive Hull regeneration (Pure Hull Veins & Dreadnought Rivets + Rank 3 Iron Hull Plate)
    const lowHullBonusRegen =
      w.defenseProfile.dreadnoughtAwakened && p.hp < p.maxHp * 0.65
        ? p.maxHp * 0.016
        : 0;
    const totalHullRegen = w.defenseProfile.hullRegenPerSec + lowHullBonusRegen;
    if (totalHullRegen > 0 && p.hp < p.maxHp && p.hp > 0) {
      p.hp = Math.min(p.maxHp, p.hp + totalHullRegen * dt);
    }

    // Subtle propeller exhaust puffs
    if (Math.random() < dt * 20) {
      const tailX = p.x - Math.cos(p.aimAngle) * 18;
      const tailY = p.y - Math.sin(p.aimAngle) * 18;
      spawnParticle(
        w,
        tailX,
        tailY,
        -Math.cos(p.aimAngle) * 55 + (Math.random() - 0.5) * 20,
        -Math.sin(p.aimAngle) * 55 + (Math.random() - 0.5) * 20,
        2.6,
        0.26,
        'rgba(226, 232, 240, 0.45)',
        0.92
      );
    }

    // Auto-fire along 360° aim vector (suppressed during calm post-wave Bazaar dock or Maw Boss decision)
    if (!w.awaitingBazaarWaveAdvance && !w.awaitingMawBossDecision) {
      p.fireTimer -= dt;
      if (p.fireTimer <= 0 && w.castPlan && w.castPlan.blocks.length > 0) {
        const blocks = w.castPlan.blocks;
        const block = blocks[p.castBlockCursor % blocks.length];
        const nextCursor = (p.castBlockCursor + 1) % blocks.length;
        const wrapped = nextCursor === 0;
        p.castBlockCursor = nextCursor;
        const anchorSpeedScale =
          1 + (block.anchorAttackSpeedBonus ?? 0) * p.stillnessRatio;
        const ghostwingCadenceMult =
          w.defenseProfile.ghostwingAwakened && p.ghostwingBoostTimer > 0 ? 1.1 : 1;
        const apexCadenceMult =
          w.castPlan.weaponMythicAspectId === 'apex_capacitor' &&
          w.apexCapacitorSurgeTimer > 0
            ? 1.12
            : 1;
        const effectiveInterval =
          block.castInterval / (anchorSpeedScale * ghostwingCadenceMult * apexCadenceMult);
        p.fireTimer = Math.max(
          0.06,
          effectiveInterval + (wrapped ? w.castPlan.cycleResetDelay : 0)
        );

        const noseX = p.x + Math.cos(p.aimAngle) * 20;
        const noseY = p.y + Math.sin(p.aimAngle) * 20;
        const spreadScale = focus ? 0.55 : usingAutoAim ? 0.65 : 1.0;

        emitCastNode(
          w,
          block,
          noseX,
          noseY,
          p.aimAngle,
          spreadScale,
          -1,
          this.handleEnemyDeathBound
        );
        w.mythicVolleyCounter += 1;
        if (
          w.castPlan.weaponMythicAspectId === 'twin_echo_breech' &&
          w.mythicVolleyCounter % 4 === 0 &&
          w.delayedMythicCasts.length < 16
        ) {
          w.delayedMythicCasts.push({
            delay: 0.08,
            node: blocks[0],
            spreadScale,
            damageScale: 0.55,
            suppressTriggers: true,
            isGhost: true,
            singleShotOnly: false,
            originOffsetX: 0,
            originOffsetY: 0,
          });
        } else if (
          w.castPlan.weaponMythicAspectId === 'overbore_vent' &&
          w.mythicVolleyCounter % 8 === 0
        ) {
          fireOverboreVentBurst(
            w,
            blocks[0].damage,
            blocks[0].count,
            this.handleEnemyDeathBound
          );
        }
        p.recoilTimer = 0.11;
        soundEngine.playShot(block.projectileType);
      }
    }
  }

  private updateCrackedBaron(dt: number): void {
    const dock = this.world.crackedBaron;
    if (!dock) {
      if (this.canvas.style.cursor === 'pointer') {
        this.canvas.style.cursor = '';
      }
      return;
    }
    dock.pulsePhase += dt;
    const view = this.input.getView();
    if (this.world.awaitingBazaarWaveAdvance && view.hasMouseMoved && !view.usedTouchInput) {
      dock.hovered = Math.hypot(view.mouseWorldX - dock.x, view.mouseWorldY - dock.y) <= 76;
    } else {
      dock.hovered = false;
    }
    this.canvas.style.cursor = dock.hovered ? 'pointer' : '';

    // Occasional warm gold coin glints drifting upward from the cracked barge
    if (Math.random() < dt * 7.5) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 10 + Math.random() * 34;
      spawnParticle(
        this.world,
        dock.x + Math.cos(ang) * dist,
        dock.y + Math.sin(ang) * dist * 0.72,
        (Math.random() - 0.5) * 18,
        -18 - Math.random() * 24,
        2.0 + Math.random() * 1.8,
        0.55 + Math.random() * 0.4,
        Math.random() < 0.55 ? '#FDE047' : '#F5B041',
        0.95
      );
    }
  }

  private updateBountyRuntime(dt: number): void {
    const w = this.world;
    const bounty = w.activeBounty;
    if (!bounty) return;

    const mutatorId = bounty.contract.mutatorId;
    const p = w.player;

    // 1. Crosswind Hold: brisk, strong lateral wind gusts fighting your Hold-the-Line positioning
    if (mutatorId === 'crosswind') {
      w.crosswindTimer += dt;
      const cycle = 4.6;
      const gustDuration = 3.1;
      const phase = w.crosswindTimer % cycle;
      const cycleIdx = Math.floor(w.crosswindTimer / cycle);
      if (phase < gustDuration) {
        w.crosswindDir = cycleIdx % 2 === 0 ? 1 : -1;
        // Smooth bell-curve gust envelope
        const env = Math.sin((phase / gustDuration) * Math.PI);
        w.crosswindStrength = env;
        const pushSpeed = 185 * env * w.crosswindDir;
        p.x = Math.max(24, Math.min(WORLD_W - 24, p.x + pushSpeed * dt));
      } else {
        w.crosswindDir = 0;
        w.crosswindStrength = 0;
      }
    }
  }


  private updateWaveSpawner(dt: number): void {
    const w = this.world;
    const modHandler =
      this.getActiveModifierHandler() ?? this.getBountyWaveModifierHandler();

    if (w.waveSpawnQueue.length > 0) {
      w.waveSpawnTimer -= dt;
      while (w.waveSpawnQueue.length > 0 && w.waveSpawnTimer <= 0) {
        const next = w.waveSpawnQueue.shift()!;
        const edge = next.edge ?? 'top';
        const deferred = modHandler?.onQueuePop?.(this.modifierCtx, next) ?? false;
        if (!deferred) {
          this.spawnEnemy(
            next.kind,
            next.isElite,
            edge,
            undefined,
            next.isMiniboss,
            next.minibossName,
            next.isTier2,
            next.bossEvolutionTier,
            next.swarmPackId !== undefined
              ? {
                  packId: next.swarmPackId,
                  ribbonIndex: next.swarmRibbonIndex,
                  dir: next.swarmDir,
                }
              : undefined
          );
        }
        w.waveSpawnTimer = w.waveSpawnQueue[0]?.delay ?? 0;
      }
      return;
    }

    const modifierBlocking = modHandler ? modHandler.isBlockingWaveClear(w) : false;

    if (w.awaitingMawBossDecision) {
      return;
    }

    if (w.enemies.length === 0 && w.bossLootWindowSec <= 0 && !modifierBlocking) {
      // If finale wave already resolved and emitted victory, stop advancing
      if (w.victoryEmittedForBoss) {
        return;
      }
      if (w.activeWaveModifier?.guaranteedClearCrate && !w.modifierClearCrateAwarded) {
        w.modifierClearCrateAwarded = true;
        spawnModifierBonusCrate(
          w,
          WORLD_W * 0.5,
          WORLD_H * 0.48,
          `${w.activeWaveModifier.name.toUpperCase()} — CACHE DROPPED!`
        );
        soundEngine.playBeaconSecured();
        w.waveClearGraceSec = Math.max(w.waveClearGraceSec, 3.2);
      }

      if (w.activeWaveModifier) {
        w.activeWaveModifier = null;
        w.waveBannerText = null;
        w.waveBannerTimer = 0;
      }

      // If the Gilded Baron was cracked this wave, pause auto-advance in a calm post-wave sky
      // so the player can scoop loot, shop the Bazaar, or tune their Hangar before Next Wave.
      if (w.crackedBaron) {
        if (!w.awaitingBazaarWaveAdvance) {
          w.awaitingBazaarWaveAdvance = true;
          w.waveClearDelay = 0;
          spawnFloatingText(
            w,
            w.crackedBaron.x,
            w.crackedBaron.y - 54,
            'BARON BAZAAR OPEN! [E] OR CLICK',
            '#FDE047',
            1.22
          );
          this.emitHudSnapshot();
        }
        return;
      }

      w.waveClearDelay += dt;
      if (w.waveClearDelay >= w.waveClearGraceSec) {
        w.waveClearDelay = 0;
        if (w.wave < w.totalStageWaves) {
          w.wave += 1;
          this.setupWave(w.wave);
        } else if (w.isFinalMawRun && !w.isSandboxRun && !isMawBossDepth(w.mawDepth)) {
          // Seamless endless depth advance between non-boss Maw depths (floor shards stay on screen to scoop!)
          const clearedDepth = w.mawDepth;
          this.callbacks.onMawDepthCleared?.({
            depth: clearedDepth,
            shardsBankedFromDepth: w.mawShardsCurrentDepth,
            wasBossDepth: false,
          });
          w.mawDepth += 1;
          w.mawShardsCurrentDepth = 0;
          w.mawBossDefeatedThisDepth = false;
          w.player.shield = w.player.maxShield;
          w.player.esDelayTimer = 0;
          w.player.hp = Math.min(
            w.player.maxHp,
            Math.round(w.player.hp + w.player.maxHp * 0.1)
          );
          const nextStage = buildFinalMawStageConfig(w.mawDepth);
          w.activeStage = nextStage;
          w.totalStageWaves = nextStage.totalWaves;
          w.wave = 1;
          soundEngine.playMawSonarPing();
          this.setupWave(1);
          this.emitHudSnapshot();
        } else {
          // Safeguard if finale cleared without triggering loot window
          if (w.isEternalLightRun && !w.isSandboxRun) {
            this.bankFloorSeals(true);
          }
          w.victoryEmittedForBoss = true;
          this.paused = true;
          this.callbacks.onVictoryReady(this.getRunStats(true));
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const w = this.world;
    const p = w.player;

    for (let i = w.enemies.length - 1; i >= 0; i -= 1) {
      const e = w.enemies[i];
      e.stateTimer += dt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.recoilTimer && e.recoilTimer > 0) {
        e.recoilTimer = Math.max(0, e.recoilTimer - dt);
      }
      if (e.spawnAnimTimer && e.spawnAnimTimer > 0) {
        e.spawnAnimTimer = Math.max(0, e.spawnAnimTimer - dt);
      }
      if (e.phaseShiftTimer && e.phaseShiftTimer > 0) {
        e.phaseShiftTimer = Math.max(0, e.phaseShiftTimer - dt);
      }
      if (e.entryGraceTimer && e.entryGraceTimer > 0) {
        e.entryGraceTimer = Math.max(0, e.entryGraceTimer - dt);
      }
      if (e.invulnTimer && e.invulnTimer > 0) {
        e.invulnTimer = Math.max(0, e.invulnTimer - dt);
      }
      if (e.spawnWardTimer && e.spawnWardTimer > 0) {
        e.spawnWardTimer = Math.max(0, e.spawnWardTimer - dt);
      }
      if (e.staggerTimer && e.staggerTimer > 0) {
        e.staggerTimer = Math.max(0, e.staggerTimer - dt);
      }

      const dxToP = p.x - e.x;
      const dyToP = p.y - e.y;
      const angleToP = Math.atan2(dyToP, dxToP);
      const isFlanker = Boolean(e.spawnEdge && e.spawnEdge !== 'top');
      const canFire = (e.entryGraceTimer ?? 0) <= 0;

      const handler = ENEMY_ARCHETYPES[e.kind];
      const prevPhase = e.phase;
      const prevActiveEnemyBullets = w.activeEnemyBulletCount;
      const prevDashState = e.dashState;
      const prevBaronStatus =
        e.kind === 'treasure_cat' ? w.treasureTracker?.status : undefined;
      const prevFissuresLen = w.lavaFissures.length;
      const prevSealsLen = w.runeSeals.length;
      w.activeEnemyUpdateKind = e.kind;
      const outcome = handler.update(
        e,
        this.enemyBehaviorCtx,
        dt,
        angleToP,
        isFlanker,
        canFire
      );
      w.activeEnemyUpdateKind = null;
      for (let fi = prevFissuresLen; fi < w.lavaFissures.length; fi += 1) {
        if (!w.lavaFissures[fi].ownerKind) w.lavaFissures[fi].ownerKind = e.kind;
        if (w.activeBounty) {
          w.lavaFissures[fi].duration = Number((w.lavaFissures[fi].duration * 1.08).toFixed(3));
        }
      }
      for (let si = prevSealsLen; si < w.runeSeals.length; si += 1) {
        if (!w.runeSeals[si].ownerKind) w.runeSeals[si].ownerKind = e.kind;
        if (w.activeBounty) {
          w.runeSeals[si].duration = Number((w.runeSeals[si].duration * 1.08).toFixed(3));
        }
      }

      if (e.phase > prevPhase) {
        e.phaseShiftTimer = 0.65;
      }
      if (w.activeEnemyBulletCount > prevActiveEnemyBullets) {
        e.recoilTimer = handler.isBoss ? 0.16 : 0.19;
        // Relax regular wave mob volley cadence so non-S builds aren't flooded before bosses,
        // while keeping bosses, minibosses, and tight intra-burst rhythms crisp.
        if (!handler.isBoss && !e.isMiniboss && e.fireCooldown >= 0.45) {
          const isEarlyAct1 =
            !w.activeBounty &&
            !w.activeStage?.isEndlessDark &&
            w.activeStage?.actNumber === 1 &&
            (w.activeStage?.stageIndex ?? 4) <= 2;
          const waveCadenceRelax = isEarlyAct1
            ? 1.28
            : w.activeStage?.isEndlessDark
              ? 1.14
              : 1.18;
          e.fireCooldown *= waveCadenceRelax;
        }
      } else if (
        prevDashState !== e.dashState &&
        (e.dashState === 'lunge' || e.dashState === 'hook_active')
      ) {
        e.recoilTimer = 0.2;
      }
      if (handler.isBoss && e.phase >= 2) {
        emitBossPhaseDamageParticles(w, e, dt);
      }

      if (
        isActBossKind(e.kind) &&
        !e.isMiniboss &&
        e.phase > prevPhase &&
        (e.phase === 2 || e.phase === 3)
      ) {
        this.callbacks.onBossPhaseShift?.({
          bossKind: e.kind,
          phase: e.phase,
          evolutionTier: e.bossEvolutionTier,
        });
      }

      if (
        e.kind === 'treasure_cat' &&
        prevBaronStatus !== 'escaped' &&
        w.treasureTracker?.status === 'escaped'
      ) {
        this.callbacks.onBaronEscaped?.();
      }

      if (outcome === 'remove') {
        w.enemies.splice(i, 1);
        continue;
      }

      // Check direct collision with Barnaby's composite fuselage + wings hitbox
      if (
        handler.dealsBodyCollisionDamage &&
        p.invulnTimer <= 0 &&
        distToPlayerHitbox(p, e.x, e.y) < e.radius * 0.84
      ) {
          const isSkitter = e.kind === 'spider_skitter';
          const isEliteOrMini = e.isElite || Boolean(e.isMiniboss);
          const ramAtk = getScaledEnemyAttack(
            isSkitter ? 'spider_lunge' : 'body_collision',
            e.level,
            isEliteOrMini
          );
          const lungeBonus =
            isSkitter && e.dashState === 'lunge'
              ? e.isMiniboss
                ? 1.4
                : 1.25
              : isSkitter && e.isMiniboss
                ? 1.2
                : 1.0;
          this.damagePlayer(
            Math.round(ramAtk.damage * lungeBonus),
            ramAtk.accuracy,
            ramAtk.isHeavy,
            handler.isBoss || Boolean(e.isMiniboss),
            isSkitter && e.dashState === 'lunge' ? 'spider_skitter.lunge' : `${e.kind}.contact`
          );
      }
    }
  }

  private handleEnemyDeath(e: EnemyUnit): void {
    const w = this.world;
    const idx = w.enemies.findIndex((u) => u.id === e.id);
    if (idx === -1) return;
    w.enemies.splice(idx, 1);

    w.kills += 1;
    w.score += e.scoreValue;

    // Clockwork Siphon relic: 28% chance on kill to restore 4% Max ES + 2% Max Hull (0.35s throttle)
    if (
      w.defenseProfile.hasClockworkSiphon &&
      w.player.siphonThrottleTimer <= 0 &&
      Math.random() < 0.28
    ) {
      w.player.siphonThrottleTimer = 0.35;
      const pot = Math.min(1.45, w.defenseProfile.activeRelicPotencyMult || 1);
      if (w.player.maxShield > 0 && w.player.shield < w.player.maxShield) {
        const esGain = Math.max(3, Math.round(w.player.maxShield * 0.04 * pot));
        w.player.shield = Math.min(w.player.maxShield, w.player.shield + esGain);
      }
      if (w.player.hp < w.player.maxHp) {
        const hpGain = Math.max(2, Math.round(w.player.maxHp * 0.02 * pot));
        w.player.hp = Math.min(w.player.maxHp, w.player.hp + hpGain);
      }
      spawnExplosionParticles(w, w.player.x, w.player.y, '#38BDF8', 5);
    }

    // Crimson Soul-Shard relic: 22% chance on kill to restore 4% Hull & 4% ES (0.8s ICD)
    if (
      w.defenseProfile.hasCrimsonSoulShard &&
      w.player.soulShardCooldown <= 0 &&
      Math.random() < 0.22
    ) {
      w.player.soulShardCooldown = SOUL_SHARD_KILL_ICD_SEC;
      const pot = Math.min(1.45, w.defenseProfile.activeRelicPotencyMult || 1);
      if (w.player.hp < w.player.maxHp) {
        const hpGain = Math.max(2, Math.round(w.player.maxHp * 0.04 * pot));
        w.player.hp = Math.min(w.player.maxHp, w.player.hp + hpGain);
      }
      if (w.player.maxShield > 0 && w.player.shield < w.player.maxShield) {
        const esGain = Math.max(3, Math.round(w.player.maxShield * 0.04 * pot));
        w.player.shield = Math.min(w.player.maxShield, w.player.shield + esGain);
      }
      spawnExplosionParticles(w, w.player.x, w.player.y, '#F43F5E', 6);
    }

    const handler = ENEMY_ARCHETYPES[e.kind];
    soundEngine.playEnemyExplode(handler.isBoss);
    spawnBiomeDeathBurst(w, e, handler.isBoss);

    if (isActBossKind(e.kind) && !e.isMiniboss) {
      this.callbacks.onBossDefeated?.({
        bossKind: e.kind,
        evolutionTier: e.bossEvolutionTier,
      });
    }

    // Volatile Elites Bounty mutator: slain Elites drop a telegraphed crimson blast ring
    if (
      w.activeBounty?.contract.mutatorId === 'volatile_elites' &&
      e.isElite &&
      !handler.isBoss
    ) {
      const blastAtk = getScaledEnemyAttack('body_collision', e.level, true);
      w.volatileBlasts.push({
        x: e.x,
        y: e.y,
        radius: 78,
        age: 0,
        duration: 0.92,
        damage: Math.round(blastAtk.damage * 1.15),
        accuracy: blastAtk.accuracy,
      });
    }

    // Physical Craft Orb drops: primary rate inside Bounties (escrowed), very rare in non-Bounty Endless Dark
    // (Final Maw non-boss waves drop pure Abyssal Shards only; Charybdis handles Boss Chase Drops.)
    if (!w.isFinalMawRun && (handler.isBoss || e.isElite || e.isMiniboss)) {
      const orbSource = handler.isBoss || e.isMiniboss ? 'boss' : 'elite';
      const orbChance = w.activeBounty
        ? getBountyCombatOrbDropChance(
            orbSource,
            w.activeBounty.contract.variant,
            w.mawBonuses ?? undefined
          )
        : w.activeStage?.isEndlessDark
          ? getEndlessDarkCombatOrbDropChance(orbSource)
          : 0;
      if (orbChance > 0 && Math.random() < orbChance) {
        spawnCraftOrbDrop(w, e.x + 18, e.y - 12, rollRandomCraftOrb());
      }
    }

    if (handler.onDeath && handler.onDeath(e, this.enemyBehaviorCtx)) {
      return;
    }

    // Eternal Light Spire: drop physical Solar Seals on kills + Miniboss Keystone Relic / chase gear showcase
    if (w.isEternalLightRun && !w.isSandboxRun) {
      const sealTier = handler.isBoss
        ? 'boss'
        : e.isMiniboss
          ? 'miniboss'
          : e.isElite
            ? 'elite'
            : 'regular';
      const sealAmt = getEternalLightMobSealDrop(w.lightCrown, sealTier);
      if (sealAmt > 0) {
        spawnSolarSealDrop(w, e.x + 12, e.y + 8, sealAmt);
      }
      if (e.isMiniboss && !handler.isBoss) {
        const crownMeta = getEternalLightCrownMeta(w.lightCrown);
        const bias = w.activeStage?.dropBias ?? 'boss';
        const areaLv = w.activeStage?.areaLevel ?? e.level;
        for (let r = 0; r < 2; r += 1) {
          const dk = pickDropCategoryForBias(bias, w.dropsSinceWeapon, w.stageWeaponsSpawned);
          spawnPhysicalLoot(
            w,
            e.x + (r === 0 ? -34 : 34),
            e.y + 12,
            dk,
            areaLv,
            'boss',
            'ace',
            0.2 + crownMeta.wardenBoost
          );
        }
        if (Math.random() < crownMeta.minibossRelicChance) {
          spawnPhysicalLoot(w, e.x, e.y - 18, 'relic', areaLv, 'boss', 'mythic', 0.25);
          w.lightRelicsDroppedRun += 1;
        }
        w.bossLootWindowSec = 3.5;
        return;
      }
    }

    // Final Maw non-boss kills: zero regular gear clutter — pure glowing Abyssal Shard crystals!
    if (w.isFinalMawRun && !w.isSandboxRun) {
      const remainingInWave = w.enemies.length + w.waveSpawnQueue.length;
      if (w.mawWaveShardsRemaining > 0) {
        if (remainingInWave === 0) {
          const finalShare = w.mawWaveShardsRemaining;
          w.mawWaveShardsRemaining = 0;
          spawnAbyssalShardDrop(w, e.x, e.y, finalShare);
        } else if (e.isElite || Math.random() < 0.65) {
          const weight = e.isElite ? 1.8 : 1.0;
          const share = Math.max(
            1,
            Math.min(
              w.mawWaveShardsRemaining,
              Math.round((w.mawWaveShardsRemaining / (remainingInWave + 1)) * weight)
            )
          );
          w.mawWaveShardsRemaining = Math.max(0, w.mawWaveShardsRemaining - share);
          spawnAbyssalShardDrop(w, e.x, e.y, share);
        }
      }
      return;
    }

    // Guaranteed scripted Wave 1 drop on Stage 1-1 (persists even if player skips tutorial hints)
    if (
      !w.activeBounty &&
      w.activeStage?.id === 'act1-1' &&
      w.wave === 1 &&
      !w.scriptedTutorialDropSpawned &&
      (w.kills >= 2 || (w.enemies.length === 0 && w.waveSpawnQueue.length === 0))
    ) {
      w.scriptedTutorialDropSpawned = true;
      spawnScriptedTutorialModule(w, e.x, e.y);
      return;
    }

    // Guaranteed scripted Wave 1 Power Cube synergy pair on Stage 1-2 for the Defense Bay tutorial
    if (
      !w.activeBounty &&
      w.activeStage?.id === 'act1-2' &&
      w.wave === 1 &&
      !w.scriptedDefenseDropSpawned &&
      (w.kills >= 2 || (w.enemies.length === 0 && w.waveSpawnQueue.length === 0))
    ) {
      w.scriptedDefenseDropSpawned = true;
      spawnScriptedDefenseCubes(w, e.x, e.y);
      return;
    }

    const luckBoost = w.activeWaveModifier?.rarityLuckBoost ?? 0;
    const stageDiminish = getStageDropDiminishingMult(
      w.stageRegularDropsSpawned,
      Boolean(w.activeStage?.isEndlessDark || w.activeBounty)
    );
    const effectiveDropChance = e.dropChance * stageDiminish;
    const bias = w.activeStage?.dropBias ?? 'boss';

    if (e.isElite) {
      w.hitstopTimer = 0.038;
      w.shakeMagnitude = 6.5;
      if (Math.random() < effectiveDropChance) {
        w.waveRegularDropsSpawned += 1;
        w.stageRegularDropsSpawned += 1;
        const dropKind = pickDropCategoryForBias(bias, w.dropsSinceWeapon, w.stageWeaponsSpawned);
        const dropLevel = w.activeBounty
          ? rollBountyDropItemLevel(w.activeBounty.scaling, 'elite', false)
          : w.activeStage
            ? rollStageDropItemLevel(
                w.activeStage.actNumber,
                w.activeStage.stageIndex,
                e.level,
                dropKind,
                'elite',
                false,
                Boolean(w.activeStage.isEndlessDark)
              )
            : e.level;
        spawnPhysicalLoot(w, e.x, e.y, dropKind, dropLevel, 'elite', undefined, luckBoost);
      }
      return;
    }

    // Deep Endless Dark Swarm Pack completion: roll 1 unified drop when the final member falls
    if (e.swarmPackId !== undefined) {
      const rem = (w.swarmPackRemaining[e.swarmPackId] ?? 1) - 1;
      if (rem > 0) {
        w.swarmPackRemaining[e.swarmPackId] = rem;
        return;
      }
      delete w.swarmPackRemaining[e.swarmPackId];
      const packDropChance = Math.min(0.65, 0.36 * stageDiminish);
      if (Math.random() < packDropChance) {
        w.waveRegularDropsSpawned += 1;
        w.stageRegularDropsSpawned += 1;
        const dropKind = pickDropCategoryForBias(bias, w.dropsSinceWeapon, w.stageWeaponsSpawned);
        const dropLevel = w.activeBounty
          ? rollBountyDropItemLevel(w.activeBounty.scaling, 'regular', false)
          : w.activeStage
            ? rollStageDropItemLevel(
                w.activeStage.actNumber,
                w.activeStage.stageIndex,
                e.level,
                dropKind,
                'regular',
                false,
                Boolean(w.activeStage.isEndlessDark)
              )
            : e.level;
        spawnPhysicalLoot(w, e.x, e.y, dropKind, dropLevel, 'regular', undefined, luckBoost);
      }
      spawnFloatingText(w, e.x, e.y - 18, 'SWARM CLEARED!', '#C4B5FD', 1.04);
      return;
    }

    if (Math.random() < effectiveDropChance) {
      w.waveRegularDropsSpawned += 1;
      w.stageRegularDropsSpawned += 1;
      const dropKind = pickDropCategoryForBias(bias, w.dropsSinceWeapon, w.stageWeaponsSpawned);
      const dropLevel = w.activeBounty
        ? rollBountyDropItemLevel(w.activeBounty.scaling, 'regular', false)
        : w.activeStage
          ? rollStageDropItemLevel(
              w.activeStage.actNumber,
              w.activeStage.stageIndex,
              e.level,
              dropKind,
              'regular',
              false,
              Boolean(w.activeStage.isEndlessDark)
            )
          : e.level;
      spawnPhysicalLoot(w, e.x, e.y, dropKind, dropLevel, 'regular', undefined, luckBoost);
    }
  }

  private handleOnEvadeRelics(): void {
    const w = this.world;
    const p = w.player;
    if (w.defenseProfile.hasGhostwingBurst) {
      p.ghostwingBoostTimer = w.defenseProfile.ghostwingAwakened ? 2.5 : 1.6;
    }
    if (w.defenseProfile.hasAetherDynamo && p.maxShield > 0) {
      p.esDelayTimer = 0;
    }
  }

  private damagePlayer(
    rawDamage: number,
    enemyAccuracy: number,
    isHeavy: boolean,
    isBoss: boolean,
    sourceLabel = 'hazard'
  ): void {
    const w = this.world;
    const p = w.player;
    const prof = w.defenseProfile;
    let effectiveRawDamage = w.isFinalMawRun
      ? Math.max(1, Math.round(rawDamage * MAW_TAUNT_TIERS[w.mawTauntTier].enemyAtkMult))
      : rawDamage;

    // [1] Ace's Silk Scarf Auto-Evade (22s CD, or 16s + 120px clear at Rank 3 Ace's Riposte)
    if (prof.hasSilkScarf && p.scarfCooldown <= 0) {
      w.stageEvades += 1;
      p.scarfCooldown = prof.silkScarfAwakened
        ? SILK_SCARF_AWAKENED_COOLDOWN_SEC
        : SILK_SCARF_COOLDOWN_SEC;
      p.evadeRingTimer = 0.42;
      if (prof.silkScarfAwakened) {
        clearEnemyBulletsNear(w, p.x, p.y, 120);
        spawnBlastRing(w, p.x, p.y, 120, '#34D399', true);
      }
      soundEngine.playEvade();
      spawnFloatingText(
        w,
        p.x,
        p.y - 22,
        prof.silkScarfAwakened ? 'RIPOSTE EVADE!' : 'SCARF EVADE',
        '#34D399',
        1.05
      );
      spawnExplosionParticles(w, p.x, p.y, '#34D399', 10);
      this.handleOnEvadeRelics();
      return;
    }

    // [2] PoE Deterministic Entropy Evasion (strictly < 100%)
    if (prof.evasion > 0) {
      const evadeChance = computeEvadeChance(
        prof.evasion,
        enemyAccuracy,
        prof.evasionCap
      );
      const step = stepEvasionEntropy(p.evasionEntropy, evadeChance);
      p.evasionEntropy = step.nextEntropy;
      if (!step.hit) {
        w.stageEvades += 1;
        p.evadeRingTimer = 0.34;
        soundEngine.playEvade();
        spawnFloatingText(w, p.x, p.y - 20, 'EVADE', '#34D399', 0.95);
        spawnExplosionParticles(w, p.x, p.y, '#6EE7B7', 7);
        this.handleOnEvadeRelics();
        return;
      }
    }

    const isHeavyIncoming =
      isHeavy || isBoss || effectiveRawDamage >= HEAVY_HIT_RAW_THRESHOLD;

    // Conditional Keystone Relic DR reductions (all strictly capped & non-invulnerable)
    let conditionalDr = 0;
    if (prof.hasSolarAstrolabe && p.focusActive && prof.solarAstrolabeFocusDr > 0) {
      conditionalDr += prof.solarAstrolabeFocusDr;
    }
    if (prof.ironcladAwakened && p.ironcladBraceTimer > 0) {
      conditionalDr += 0.1;
    }
    if (prof.dreadnoughtAwakened && p.hp < p.maxHp * 0.65) {
      conditionalDr += 0.1;
    }
    if (prof.trenchCoatAwakened && !isHeavyIncoming && p.trenchDampenTimer > 0) {
      conditionalDr += 0.12;
    }
    if (conditionalDr > 0) {
      effectiveRawDamage = Math.max(
        1,
        Math.round(effectiveRawDamage * (1 - Math.min(0.45, conditionalDr)))
      );
    }

    w.stageHitsTaken += 1;
    w.stageDamageTakenRaw += effectiveRawDamage;

    // [2.4] Ironclad Bulwark Rank 3 Twist (Bastion Brace): heavy hit clears 135px bullets & braces -10% dmg for 3s (14s CD)
    if (prof.ironcladAwakened && isHeavyIncoming && p.coreMantleCooldown <= 0) {
      p.coreMantleCooldown = 14;
      p.ironcladBraceTimer = 3.0;
      clearEnemyBulletsNear(w, p.x, p.y, 135);
      spawnBlastRing(w, p.x, p.y, 135, '#F59E0B', true);
      spawnFloatingText(w, p.x, p.y - 26, 'BASTION BRACE!', '#FDE68A', 1.1);
    }

    // [2.45] Trench Coat Baffle Rank 3 Twist (Flak Dampener): heavy hits trigger 2.5s light-volley dampening
    if (prof.trenchCoatAwakened && isHeavyIncoming) {
      p.trenchDampenTimer = 2.5;
    }

    // [2.5] Obsidian Core Mantle Safeguard: Heavy landed hit releases 140px (185px + Scorched at R3) slag wave (16s CD)
    if (prof.hasCoreMantle && p.coreMantleCooldown <= 0 && isHeavyIncoming) {
      const blastR = prof.coreMantleAwakened
        ? CORE_MANTLE_AWAKENED_BLAST_RADIUS
        : CORE_MANTLE_BLAST_RADIUS;
      p.coreMantleCooldown = CORE_MANTLE_COOLDOWN_SEC;
      clearEnemyBulletsNear(w, p.x, p.y, blastR);
      if (prof.coreMantleAwakened) {
        const radSq = blastR * blastR;
        for (let ei = 0; ei < w.enemies.length; ei += 1) {
          const foe = w.enemies[ei];
          if (foe.hp <= 0) continue;
          const dx = foe.x - p.x;
          const dy = foe.y - p.y;
          if (dx * dx + dy * dy <= radSq) {
            foe.scorchedTimer = Math.max(foe.scorchedTimer, 4.0);
            foe.scorchedBonus = Math.max(foe.scorchedBonus, 0.15);
          }
        }
      }
      spawnBlastRing(w, p.x, p.y, blastR, '#F97316', true);
      spawnExplosionParticles(w, p.x, p.y, '#FB923C', 14);
      spawnFloatingText(w, p.x, p.y - 26, 'CORE MANTLE!', '#FB923C', 1.15);
      soundEngine.playLavaBurst();
    }

    // Any landed hit resets the Energy Shield recharge delay timer
    p.esDelayTimer = prof.esRechargeDelay;

    // [3 & 4] Energy Shield absorbs raw unarmored damage FIRST; PoE Armor mitigates Hull overflow ONLY
    const hit = computeShieldAndHullHit(prof, p.shield, effectiveRawDamage, isHeavy, isBoss);

    if (hit.shieldAbsorbed > 0) {
      p.shield = Math.max(0, p.shield - hit.shieldAbsorbed);
      w.stageDamageTakenShield += hit.shieldAbsorbed;
      w.stageDamageTakenBySource[sourceLabel] =
        (w.stageDamageTakenBySource[sourceLabel] ?? 0) + hit.shieldAbsorbed;
      p.shieldFlash = 0.24;

      soundEngine.playShieldAbsorb(hit.shieldBroke);
      spawnExplosionParticles(w, p.x, p.y, '#38BDF8', hit.shieldBroke ? 16 : 9);

      // Cathedral Refractor Rank 3 Twist (Refracted Aegis): on Shield break, 160px bullet-clear wave & -1.2s ES Delay (14s CD)
      if (
        hit.shieldBroke &&
        prof.cathedralRefractorAwakened &&
        p.cathedralRefractorCd <= 0
      ) {
        p.cathedralRefractorCd = CATHEDRAL_REFRACTOR_COOLDOWN_SEC;
        p.esDelayTimer = Math.max(0.4, p.esDelayTimer - 1.2);
        clearEnemyBulletsNear(w, p.x, p.y, CATHEDRAL_REFRACTOR_WAVE_RADIUS);
        spawnBlastRing(w, p.x, p.y, CATHEDRAL_REFRACTOR_WAVE_RADIUS, '#FEF08A', true);
        spawnFloatingText(w, p.x, p.y - 26, 'REFRACTED AEGIS!', '#FEF08A', 1.12);
        soundEngine.playPrismLock();
      }

      // Brass Aegis Fuse: block all overflow damage on shield break + 1.1s safety pulse (14s CD)
      if (hit.shieldBroke && prof.hasAegisFuse && p.aegisCooldown <= 0) {
        p.aegisCooldown = AEGIS_FUSE_COOLDOWN_SEC;
        p.invulnTimer = 1.1;
        if (prof.aegisFuseAwakened) {
          p.dreadnoughtUsedLowPlate = true;
        }
        w.shakeMagnitude = 7;
        clearEnemyBulletsNear(w, p.x, p.y, 130);
        spawnFloatingText(w, p.x, p.y - 24, 'AEGIS FUSE!', '#38BDF8', 1.15);
        return;
      }

      // If shield absorbed the entire hit cleanly, give brief graze i-frame & cobalt readout
      if (hit.hullDamage <= 0) {
        p.invulnTimer = 0.35;
        w.shakeMagnitude = Math.max(w.shakeMagnitude, 4.5);
        spawnFloatingText(
          w,
          p.x,
          p.y - 18,
          `-${Math.round(hit.shieldAbsorbed)} ES`,
          '#38BDF8',
          0.95
        );
        return;
      }
    }

    // [5] Hull HP Loss (Armor-mitigated overflow) + tactile impact juice
    const hullLoss = Math.max(1, hit.hullDamage);
    w.stageDamageTakenHull += hullLoss;
    w.stageDamageTakenBySource[sourceLabel] =
      (w.stageDamageTakenBySource[sourceLabel] ?? 0) + hullLoss;
    p.hp = Math.max(0, p.hp - hullLoss);
    if (p.maxHp > 0) {
      w.stageMinHullPct = Math.min(
        w.stageMinHullPct,
        Math.max(0, Math.round((p.hp / p.maxHp) * 100))
      );
    }
    p.invulnTimer = 0.55;
    p.hitFlash = 0.24;
    w.hitstopTimer = hullLoss >= 25 ? 0.05 : 0.028;
    w.shakeMagnitude = Math.min(13, 5 + hullLoss * 0.22);
    soundEngine.playPlayerHit();
    spawnExplosionParticles(w, p.x, p.y, '#FB3640', 14);
    spawnFloatingText(w, p.x, p.y - 20, `-${hullLoss}`, '#FB7185', 1.05);
    clearEnemyBulletsNear(w, p.x, p.y, 85);

    if (p.hp <= 0) {
      if (w.isFinalMawRun && !w.isSandboxRun) {
        this.bankFloorShards();
      }
      if (w.isEternalLightRun && !w.isSandboxRun) {
        this.bankFloorSeals(false);
      }
      this.running = false;
      this.paused = true;
      this.emitHudSnapshot();
      this.callbacks.onGameOver(this.getRunStats());
    }
  }

  private resolveBossDisplayName(e: EnemyUnit): string {
    if (e.isMiniboss) {
      return e.minibossName ?? this.world.activeStage?.finaleName ?? 'Miniboss';
    }
    const voidPrefix = e.isTier2 ? 'Void-Touched ' : '';
    if (e.kind === 'boss_zeppelin') return `${voidPrefix}Baron von Whiskers`;
    if (e.kind === 'boss_arachne') return `${voidPrefix}Arachne von Silk`;
    if (e.kind === 'boss_ignis') return `${voidPrefix}Ignis von Vulcan`;
    if (e.kind === 'boss_purrdition') return `${voidPrefix}Lord Purr-dition`;
    if (e.kind === 'boss_nyx_void') return 'Arch-Baroness Nyx';
    if (e.kind === 'boss_vault_king') return 'Grand Sovereign Bullion';
    if (e.kind === 'boss_maw_leviathan') return 'Leviathan-Cat Charybdis';
    if (e.kind === 'boss_solarius_light') {
      return e.solariusAspect === 1
        ? 'Arch-Seraph Solarius · Solar Herald'
        : 'Arch-Seraph Solarius · Crown of Dawn';
    }
    return this.world.activeStage?.finaleName ?? this.biome.bossName;
  }

  /**
   * Strictly physical loot collection — delegated to lootSystem.updateLootDrops.
   */
  private emitHudSnapshot(): void {
    const w = this.world;
    const p = w.player;
    const bossEntities = w.enemies.filter(
      (e) => ENEMY_ARCHETYPES[e.kind].isBoss || e.isMiniboss
    );
    const bossSnapshots = bossEntities.map((b) => ({
      name: this.resolveBossDisplayName(b),
      level: b.level,
      hp: Math.max(0, b.hp),
      maxHp: b.maxHp,
      armor: Math.max(0, b.armor),
      maxArmor: b.maxArmor,
      armorBroken: b.armorBrokenTimer > 0,
      phase: b.phase,
      isMiniboss: Boolean(b.isMiniboss),
      invulnerable: (b.invulnTimer ?? 0) > 0,
      invulnLabel:
        (b.invulnTimer ?? 0) > 0
          ? 'INVULNERABLE · SANCTUARY'
          : (b.spawnWardTimer ?? 0) > 0
            ? 'ENTRY WARD · 75% DR'
            : undefined,
      staggered: (b.staggerTimer ?? 0) > 0,
      staggerBonusPct:
        (b.staggerTimer ?? 0) > 0
          ? Math.round(((b.staggerDamageMult ?? 1.35) - 1) * 100)
          : undefined,
    }));
    const stage = w.activeStage;
    const waveEnemyLevel =
      w.activeBounty?.scaling.enemyAttackLevel ??
      w.activeBounty?.scaling.enemyLevel ??
      stage?.areaLevel ??
      getEnemyLevel(w.wave, false, false);
    const refAtk = getScaledEnemyAttack('tabby_pellet', waveEnemyLevel);
    const lightMit = computeArmorMitigation(
      w.defenseProfile.armor,
      refAtk.damage,
      w.defenseProfile.armorCap
    );
    const evadeChance = computeEvadeChance(
      w.defenseProfile.evasion,
      refAtk.accuracy,
      w.defenseProfile.evasionCap
    );
    const modHandler = this.getActiveModifierHandler();
    const bountyMutator = w.activeBounty
      ? BOUNTY_MUTATORS[w.activeBounty.contract.mutatorId]
      : null;

    this.callbacks.onHudUpdate({
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      shield: Math.ceil(p.shield),
      maxShield: p.maxShield,
      shieldRecharging:
        p.maxShield > 0 && p.shield < p.maxShield && p.esDelayTimer <= 0,
      shieldDelayRemaining: Number(p.esDelayTimer.toFixed(1)),
      armor: w.defenseProfile.armor,
      armorLightMitPct: Math.round(lightMit * 100),
      evasion: w.defenseProfile.evasion,
      evadePct: Math.round(evadeChance * 100),
      hasAegisFuse: w.defenseProfile.hasAegisFuse,
      aegisCooldownSec: Number(p.aegisCooldown.toFixed(1)),
      hasSilkScarf: w.defenseProfile.hasSilkScarf,
      scarfCooldownSec: Number(p.scarfCooldown.toFixed(1)),
      hasCoreMantle: w.defenseProfile.hasCoreMantle,
      coreMantleCooldownSec: Number(p.coreMantleCooldown.toFixed(1)),
      hasSolarAstrolabe: w.defenseProfile.hasSolarAstrolabe,
      solarAstrolabeCooldownSec: Number(p.solarAstrolabePulseCd.toFixed(1)),
      hasCathedralRefractor: w.defenseProfile.hasCathedralRefractor,
      cathedralRefractorActive:
        w.defenseProfile.hasCathedralRefractor &&
        p.maxShield > 0 &&
        p.shield / p.maxShield >= 0.6,
      cathedralRefractorCooldownSec: Number(p.cathedralRefractorCd.toFixed(1)),
      wave: w.wave,
      totalWaves: w.totalStageWaves,
      stageId: stage?.id ?? 'act1-1',
      stageLabel: stage ? `${stage.code} ${stage.name}` : '1-1 Cloudline Patrol',
      waveEnemyLevel,
      isEndless: w.isEndless,
      enemiesRemaining:
        w.enemies.length + w.waveSpawnQueue.length + w.swarmWarnings.length,
      score: w.score,
      kills: w.kills,
      activePlayerBullets: w.activePlayerBulletCount,
      activeEnemyBullets: w.activeEnemyBulletCount,
      peakBullets: w.peakBullets,
      overchargeEvents: w.overchargeEvents,
      fps: Math.round(w.fpsSmoothed),
      focusActive: this.input.isFocusActive(),
      webSlowed: p.webSlowed,
      activeBlockIndex: w.castPlan
        ? p.castBlockCursor % Math.max(1, w.castPlan.blocks.length)
        : 0,
      dropsOnField: w.lootDrops.length,
      boss: bossSnapshots[0] ?? null,
      bosses: bossSnapshots.length > 0 ? bossSnapshots : undefined,
      waveModifier:
        modHandler && !modHandler.shouldHideHud?.(w)
          ? modHandler.getHudInfo(w)
          : null,
      bountyInfo:
        w.activeBounty && bountyMutator
          ? {
              variant: w.activeBounty.contract.variant,
              mutatorId: w.activeBounty.contract.mutatorId,
              mutatorName: bountyMutator.name,
              mutatorShortRule: bountyMutator.shortRule,
              accentHex: bountyMutator.accentHex,
              escrowItemCount: w.activeBounty.escrowItemCount,
              escrowOrbCount: w.activeBounty.escrowOrbCount,
              escrowScrip: w.activeBounty.escrowScrip,
              scaledLevel: w.activeBounty.scaling.enemyLevel,
              scaledAttackLevel: w.activeBounty.scaling.enemyAttackLevel,
            }
          : null,
      bossLootWindowSec: w.bossLootWindowSec,
      waveBannerText: w.waveBannerText,
      lootCollectedCount: w.lootCollectedCount,
      pendingStageLootCount: w.lootCollectedCount,
      crackedBaronActive: Boolean(w.crackedBaron),
      awaitingBazaarWaveAdvance: w.awaitingBazaarWaveAdvance,
      hasArmoredEnemyOnField: w.enemies.some(
        (e) => e.maxArmor > 0 && (e.armor > 0 || e.armorBrokenTimer > 0)
      ),
      stageArmorBreaks: w.stageArmorBreaks,
      isSandboxRun: w.isSandboxRun,
      sandboxBossLabel: w.isSandboxRun
        ? `${stage?.finaleName ?? 'Boss'} · Start P${w.sandboxStartPhase}`
        : undefined,
      mawInfo:
        w.isFinalMawRun && !w.isSandboxRun
          ? {
              depth: w.mawDepth,
              areaLevel: getMawAreaLevel(w.mawDepth),
              startDepth: w.mawStartDepth,
              tauntTier: w.mawTauntTier,
              isBossDepth: isMawBossDepth(w.mawDepth),
              shardsThisRun: w.mawShardsRunTotal,
              depthsClearedThisRun: Math.max(
                0,
                w.mawDepth - w.mawStartDepth + (w.awaitingMawBossDecision ? 1 : 0)
              ),
              awaitingBossDecision: w.awaitingMawBossDecision,
              bossDepthJustCleared: w.awaitingMawBossDecision ? w.mawDepth : undefined,
              voidInversionJustBreached:
                w.awaitingMawBossDecision && w.mawFirstM10ClearTriggered,
            }
          : null,
      lightInfo:
        w.isEternalLightRun && !w.isSandboxRun
          ? {
              stageNum: w.lightStageIndex,
              crown: w.lightCrown,
              crownRoman: getEternalLightCrownMeta(w.lightCrown).roman,
              areaLevel: stage?.areaLevel ?? waveEnemyLevel,
              sealsThisRun: w.lightSealsRunTotal,
              sealMult: getEternalLightCrownMeta(w.lightCrown).sealMult,
              solariusAspect: w.lightSolariusAspect,
            }
          : null,
    });
  }
}
