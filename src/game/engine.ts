import { soundEngine } from './audio';
import { getBaronKillPurse } from './bazaar';
import { BIOME_ACT_REGISTRY, BiomeActConfig, DEFAULT_BIOME_ACT } from './biomes';
import {
  getStageConfig,
  getUnlockedModuleIdsForAct,
  pickDropCategoryForBias,
  resolveModuleDroughtKind,
  StageConfig,
} from './campaign';
import { createModuleItem, rollModuleDrop, rollWeaponDrop } from './catalog';
import { createPowerCubeItem, rollPowerCubeDrop, rollRelicDrop } from './defenseCatalog';
import {
  AEGIS_FUSE_COOLDOWN_SEC,
  computeArmorMitigation,
  computeEvadeChance,
  computeShieldAndHullHit,
  CORE_MANTLE_BLAST_RADIUS,
  CORE_MANTLE_COOLDOWN_SEC,
  getScaledEnemyAttack,
  HEAVY_HIT_RAW_THRESHOLD,
  SILK_SCARF_COOLDOWN_SEC,
  SOUL_SHARD_KILL_ICD_SEC,
  stepEvasionEntropy,
} from './defenseCompiler';
import { ENEMY_ARCHETYPES, EnemyBehaviorContext } from './enemyRegistry';
import {
  clearEnemyBulletsNear,
  clearWorldPools,
  CollectedLootPayload,
  createInitialWorldState,
  ENEMY_BULLET_CAP,
  ENEMY_BULLET_RADII,
  EnemyKind,
  EnemyUnit,
  EngineCallbacks,
  EngineWorldState,
  PLAYER_HITBOX_RADIUS,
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
  updateFireZonesAndStatus,
  updatePlayerBullets,
} from './ordnanceCombat';
import {
  computeStageAnomalyFlags,
  PlaytestStageRecord,
} from './playtestTypes';
import {
  getCanonicalEnemyHp,
  getEnemyLevel,
  getStageDropDiminishingMult,
  getWaveDropDensityScale,
  RarityRollSource,
  rollStageDropItemLevel,
} from './progression';
import { isActBossKind } from './radioChatter';
import { renderGameWorld } from './renderer';
import { createSpriteAtlas, SpriteAtlas } from './sprites';
import {
  CastPlan,
  CompiledDefenseProfile,
  RARITY_META,
  Rarity,
  RelicId,
  RunStats,
  VisualSettings,
} from './types';
import {
  emitBossPhaseDamageParticles,
  spawnBiomeDeathBurst,
} from './unitAnimations';
import {
  BALANCE_VERSION,
  BUILD_ID,
  detectBuildChannel,
  GAME_VERSION,
} from './version';
import {
  rollWaveModifier,
  WAVE_MODIFIER_HANDLERS,
  WaveModifierContext,
  WaveModifierHandler,
} from './waveModifiers';

export { WORLD_W, WORLD_H };
export type { CollectedLootPayload, EngineCallbacks };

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
      spawnPhysicalLoot: this.spawnPhysicalLoot.bind(this),
      onBaronDefeated: this.handleBaronDefeated.bind(this),
    };

    this.modifierCtx = {
      world: this.world,
      spawnEnemy: this.spawnEnemy.bind(this),
      spawnModifierBonusCrate: this.spawnModifierBonusCrate.bind(this),
      damagePlayer: (raw, acc, heavy, boss) =>
        this.damagePlayer(raw, acc, heavy, boss, 'flak_barrage'),
    };

    this.handleEnemyDeathBound = this.handleEnemyDeath.bind(this);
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

  public startStage(
    stage: StageConfig,
    plan: CastPlan,
    defenseProfile?: CompiledDefenseProfile,
    ownedRelics?: RelicId[],
    baronHistory?: { seenInActs: number[]; dryStagesInAct: Record<number, number> }
  ): void {
    const w = this.world;
    this.biome = BIOME_ACT_REGISTRY[stage.biomeId] ?? DEFAULT_BIOME_ACT;
    w.activeStage = stage;
    w.allowedModuleIds = getUnlockedModuleIdsForAct(stage.actNumber);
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
    w.autoAimTargetId = -1;

    w.wave = 1;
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
    w.webSlowZones = [];
    w.activeHooks = [];
    w.modifierClearCrateAwarded = false;
    w.waveRegularDropsSpawned = 0;
    w.stageRegularDropsSpawned = 0;
    w.stageWeaponsSpawned = 0;
    w.scriptedTutorialDropSpawned = false;
    w.scriptedDefenseDropSpawned = false;
    w.stageElapsedSec = 0;
    w.stageCombatElapsedSec = 0;
    w.stageDamageDealt = 0;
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
    w.mobTelegraphStaggerTimer = 0;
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

    this.setupWave(1);
    this.emitHudSnapshot();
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
    const scripPurse = getBaronKillPurse(level);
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
    const w = this.world;
    const st = w.activeStage;
    return {
      waveReached: w.wave,
      kills: w.kills,
      score: w.score,
      lootCollected: w.lootCollectedCount,
      peakBullets: w.peakBullets,
      overchargeEvents: w.overchargeEvents,
      bossesDefeated: w.bossesDefeated,
      stageId: st?.id,
      stageName: st ? `${st.code} ${st.name}` : undefined,
      actNumber: st?.actNumber,
      stageIndex: st?.stageIndex,
      stageCleared,
      durationSec: Number(w.stageElapsedSec.toFixed(1)),
      combatSec: Number(w.stageCombatElapsedSec.toFixed(1)),
      damageDealt: Math.round(w.stageDamageDealt),
      effectiveDps:
        w.stageCombatElapsedSec > 0.5
          ? Math.round(w.stageDamageDealt / w.stageCombatElapsedSec)
          : undefined,
      damageByProjectile: { ...w.stageDamageByProjectile },
      damageByDepth: [...w.stageDamageByDepth] as [number, number, number, number],
      damageTakenRaw: Math.round(w.stageDamageTakenRaw),
      damageTakenHull: Math.round(w.stageDamageTakenHull),
      damageTakenShield: Math.round(w.stageDamageTakenShield),
      hitsTaken: w.stageHitsTaken,
      evades: w.stageEvades,
      drops: w.stageDropsSpawned.map((d) => ({
        kind: d.kind,
        label: d.label,
        rarity: d.rarity,
        itemLevel: d.itemLevel,
        collected: d.collected,
      })),
    };
  }

  public buildStageTelemetry(
    outcome: PlaytestStageRecord['outcome'],
    loadout: {
      loadoutSummary: string;
      weaponIlvl: number;
      avgLoadoutIlvl: number;
      buildTier?: string;
      buildDps?: number;
      deviceClass?: PlaytestStageRecord['deviceClass'];
    }
  ): PlaytestStageRecord {
    const w = this.world;
    const st = w.activeStage ?? getStageConfig(1, 1);
    const dropsByKind = { weapon: 0, module: 0, cube: 0, relic: 0 };
    let maxWeaponDropIlvl = 0;
    let maxModuleCubeDropIlvl = 0;
    let dropsCollectedTotal = 0;

    for (const d of w.stageDropsSpawned) {
      dropsByKind[d.kind] += 1;
      if (d.collected) dropsCollectedTotal += 1;
      if (d.kind === 'weapon') {
        maxWeaponDropIlvl = Math.max(maxWeaponDropIlvl, d.itemLevel);
      } else if (d.kind === 'module' || d.kind === 'cube') {
        maxModuleCubeDropIlvl = Math.max(maxModuleCubeDropIlvl, d.itemLevel);
      }
    }

    const endHullPct =
      w.player.maxHp > 0
        ? Math.max(0, Math.round((w.player.hp / w.player.maxHp) * 100))
        : 0;
    const combatSec = Number(w.stageCombatElapsedSec.toFixed(1));
    const effectiveDps =
      w.stageCombatElapsedSec > 0.5
        ? Math.round(w.stageDamageDealt / w.stageCombatElapsedSec)
        : 0;
    const dpsVsModelRatio =
      loadout.buildDps && loadout.buildDps > 0 && combatSec >= 2
        ? Number((effectiveDps / loadout.buildDps).toFixed(2))
        : undefined;
    const baseRec: Omit<PlaytestStageRecord, 'flags'> = {
      timestampIso: new Date().toISOString(),
      source: 'human',
      gameVersion: GAME_VERSION,
      balanceVersion: BALANCE_VERSION,
      buildId: BUILD_ID,
      channel: detectBuildChannel(),
      deviceClass: loadout.deviceClass,
      stageId: st.id,
      stageCode: st.code,
      stageName: st.name,
      actNumber: st.actNumber,
      areaLevel: st.areaLevel,
      outcome,
      durationSec: Number(w.stageElapsedSec.toFixed(1)),
      combatSec,
      waveReached: w.wave,
      totalWaves: w.totalStageWaves,
      kills: w.kills,
      damageDealt: Math.round(w.stageDamageDealt),
      effectiveDps,
      dpsVsModelRatio,
      damageByProjectile: { ...w.stageDamageByProjectile },
      shotsByProjectile: { ...w.stageShotsByProjectile },
      hitsByProjectile: { ...w.stageHitsByProjectile },
      damageByDepth: [...w.stageDamageByDepth] as [number, number, number, number],
      damageByCategory: { ...w.stageDamageByCategory },
      damageTakenRaw: Math.round(w.stageDamageTakenRaw),
      damageTakenHull: Math.round(w.stageDamageTakenHull),
      damageTakenShield: Math.round(w.stageDamageTakenShield),
      damageTakenBySource: { ...w.stageDamageTakenBySource },
      hitsTaken: w.stageHitsTaken,
      evades: w.stageEvades,
      minHullPct: Math.min(w.stageMinHullPct, endHullPct),
      endHullPct,
      waveEvents: [...w.stageWaveEvents],
      dropsSpawnedTotal: w.stageDropsSpawned.length,
      dropsCollectedTotal,
      dropsByKind,
      drops: w.stageDropsSpawned.map((d) => ({ ...d })),
      maxWeaponDropIlvl,
      maxModuleCubeDropIlvl,
      weaponIlvlViolation:
        w.stageWeaponIlvlViolation || maxWeaponDropIlvl > st.areaLevel,
      loadoutSummary: loadout.loadoutSummary,
      weaponIlvl: loadout.weaponIlvl,
      avgLoadoutIlvl: Number(loadout.avgLoadoutIlvl.toFixed(2)),
      buildTier: loadout.buildTier,
      buildDps: loadout.buildDps,
    };

    return {
      ...baseRec,
      flags: computeStageAnomalyFlags(baseRec),
    };
  }

  private getActiveModifierHandler(): WaveModifierHandler | null {
    const mod = this.world.activeWaveModifier;
    return mod ? WAVE_MODIFIER_HANDLERS[mod.id] : null;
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
        this.getActiveModifierHandler()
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
    w.activeHooks = [];
    w.modifierClearCrateAwarded = false;
    w.waveRegularDropsSpawned = 0;

    const totalWaves = stage.totalWaves;
    const areaLevel = stage.areaLevel;
    const isFinaleWave = waveNum >= totalWaves;

    if (isFinaleWave) {
      w.activeWaveModifier = null;
      soundEngine.playBossHorn();
      const escortKind = this.biome.regularEnemyKinds[0];

      if (stage.isBossStage) {
        w.waveBannerText = `${stage.finaleName} · Lv ${areaLevel}`;
        w.waveBannerTimer = 2.8;
        w.waveSpawnQueue.push({ kind: stage.finaleEnemyKind, delay: 0.9 });
        w.waveSpawnQueue.push({ kind: escortKind, delay: 2.8, edge: 'left' });
        w.waveSpawnQueue.push({ kind: escortKind, delay: 0.6, edge: 'right' });
      } else {
        w.waveBannerText = `Miniboss · ${stage.finaleName} (Lv ${areaLevel})`;
        w.waveBannerTimer = 2.6;
        w.waveSpawnQueue.push({
          kind: stage.finaleEnemyKind,
          delay: 0.85,
          isMiniboss: true,
          minibossName: stage.finaleName,
        });
        w.waveSpawnQueue.push({ kind: escortKind, delay: 1.8, edge: 'left' });
        w.waveSpawnQueue.push({ kind: escortKind, delay: 0.6, edge: 'right' });
      }
      return;
    }

    const modifier = rollWaveModifier(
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
      }
    );
    w.activeWaveModifier = modifier;
    const modHandler = modifier ? WAVE_MODIFIER_HANDLERS[modifier.id] : null;

    if (modifier && modHandler) {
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
    const stageDelayMult = 1 - stageDensityBonus * 0.025;
    const rawBase = baseCount + stageDensityBonus;

    const scaledCount = Math.min(
      25,
      Math.max(
        rawBase,
        Math.round(rawBase * (modifier ? modifier.enemyCountMult : 1.0))
      )
    );
    const scaledDelay = Math.max(
      0.34,
      delayBase * stageDelayMult * (modifier ? modifier.spawnDelayMult : 1.0)
    );

    let eliteIndices: Set<number>;
    if (modHandler?.selectEliteIndices) {
      eliteIndices = modHandler.selectEliteIndices(waveNum, scaledCount);
    } else {
      eliteIndices = new Set<number>();
      if (waveNum >= 2 || stage.isBossStage) {
        eliteIndices.add(scaledCount - 1);
      }
      if (stage.isBossStage && waveNum >= 3 && scaledCount >= 6) {
        eliteIndices.add(Math.floor(scaledCount * 0.5));
      }
    }

    for (let i = 0; i < scaledCount; i += 1) {
      const kind = this.biome.pickWaveEnemyKind(waveNum, stage.emphasisEnemyKind);
      w.waveSpawnQueue.push({
        kind,
        delay: i === 0 ? 0.5 : scaledDelay,
        isElite: eliteIndices.has(i),
        edge: modHandler?.pickSpawnEdge ? modHandler.pickSpawnEdge() : 'top',
      });
    }
  }

  private spawnEnemy(
    kind: EnemyKind,
    isElite = false,
    edge: SpawnEdge = 'top',
    forcedPos?: { x: number; y: number },
    isMiniboss = false,
    minibossName?: string
  ): void {
    const w = this.world;
    const handler = ENEMY_ARCHETYPES[kind];
    const level =
      w.activeStage?.areaLevel ?? getEnemyLevel(w.wave, isElite, handler.isBoss);
    const init = handler.initSpawn({ world: w, edge, forcedPos });

    const hp = getCanonicalEnemyHp(kind, level, isElite, isMiniboss);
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

    w.enemies.push({
      id: w.nextEnemyId++,
      kind,
      level,
      x: init.x,
      y: init.y,
      vx: init.vx,
      vy: init.vy,
      angle: Math.PI / 2,
      radius: handler.getRadius(isElite, isMiniboss),
      hp,
      maxHp: hp,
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
      spawnEdge: edge,
      entryGraceTimer: edge !== 'top' ? 0.65 : 0,
      treasureDir: init.treasureDir,
      treasureBaseY: init.treasureBaseY,
      sparkleTimer: 0,
      recoilTimer: 0,
      spawnAnimTimer: 0.32,
      phaseShiftTimer: 0,
    });

    if (isActBossKind(kind) && !isMiniboss) {
      this.callbacks.onBossSpawned?.({ bossKind: kind });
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
    }
    if (w.mobTelegraphStaggerTimer > 0) {
      w.mobTelegraphStaggerTimer = Math.max(0, w.mobTelegraphStaggerTimer - dt);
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
    this.updateWebSlowZones(dt);
    this.updatePlayer(dt);
    this.updateWaveSpawner(dt);
    this.getActiveModifierHandler()?.update(this.modifierCtx, dt);
    rebuildEnemySpatialGrid(w);
    this.updateEnemies(dt);
    this.updateEnemyHooks(dt);
    updatePlayerBullets(w, dt, this.handleEnemyDeathBound);
    updateFireZonesAndStatus(w, dt, this.handleEnemyDeathBound);
    this.updateEnemyBullets(dt);
    this.updateLavaFissures(dt);
    this.updateRuneSeals(dt);
    this.updateLootDrops(dt);
    this.updateCrackedBaron(dt);
    updateParticles(w, dt);
    updateTransientFx(w, dt);
    updateFloatingTexts(w, dt);

    // Boss / Miniboss physical loot collection grace window
    if (w.bossLootWindowSec > 0) {
      w.bossLootWindowSec = Math.max(0, w.bossLootWindowSec - dt);
      if (w.bossLootWindowSec === 0 && !w.victoryEmittedForBoss) {
        w.victoryEmittedForBoss = true;
        this.paused = true;
        this.callbacks.onVictoryReady(this.getRunStats(true));
      }
    }

    w.hudEmitAccum += dt;
    if (w.hudEmitAccum >= 0.08) {
      w.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }
  }

  private updateWebSlowZones(dt: number): void {
    const w = this.world;
    const p = w.player;
    p.webSlowed = false;
    if (w.webSlowZones.length === 0) return;

    for (let i = w.webSlowZones.length - 1; i >= 0; i -= 1) {
      const z = w.webSlowZones[i];
      z.age += dt;
      if (z.age >= z.duration) {
        w.webSlowZones.splice(i, 1);
        continue;
      }
      if (z.age >= z.telegraphSec) {
        const dx = p.x - z.x;
        const dy = p.y - z.y;
        const r = z.radius + PLAYER_HITBOX_RADIUS * 0.6;
        if (dx * dx + dy * dy <= r * r) {
          p.webSlowed = true;
        }
      }
    }
  }

  private updatePlayer(dt: number): void {
    const w = this.world;
    const p = w.player;
    const { moveX, moveY, focus, usingAutoAim } = this.input.computeMovementAndAim(
      w,
      dt
    );

    const webSlowMult = p.webSlowed ? 0.56 : 1.0;
    const speedMult =
      w.defenseProfile.moveSpeedMult *
      (p.ghostwingBoostTimer > 0 ? 1.12 : 1.0) *
      webSlowMult;
    const maxSpeed = (focus ? 148 : 335) * speedMult;
    const accel = 16;
    p.vx += (moveX * maxSpeed - p.vx) * Math.min(1, accel * dt);
    p.vy += (moveY * maxSpeed - p.vy) * Math.min(1, accel * dt);

    p.x = Math.max(24, Math.min(WORLD_W - 24, p.x + p.vx * dt));
    p.y = Math.max(24, Math.min(WORLD_H - 24, p.y + p.vy * dt));

    // Visual banking based on lateral strafe relative to heading
    const perpSpeed = -Math.sin(p.aimAngle) * p.vx + Math.cos(p.aimAngle) * p.vy;
    const targetBank = Math.max(-1, Math.min(1, perpSpeed / 260));
    p.bank += (targetBank - p.bank) * Math.min(1, 10 * dt);
    p.propAngle += dt * 42;
    p.scarfPhase += dt * (11 + Math.hypot(p.vx, p.vy) * 0.03);

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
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

    // Passive Hull regeneration (Pure Hull Veins & Dreadnought Rivets)
    if (w.defenseProfile.hullRegenPerSec > 0 && p.hp < p.maxHp && p.hp > 0) {
      p.hp = Math.min(p.maxHp, p.hp + w.defenseProfile.hullRegenPerSec * dt);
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

    // Auto-fire along 360° aim vector (suppressed during calm post-wave Bazaar dock)
    if (!w.awaitingBazaarWaveAdvance) {
      p.fireTimer -= dt;
      if (p.fireTimer <= 0 && w.castPlan && w.castPlan.blocks.length > 0) {
        const blocks = w.castPlan.blocks;
        const block = blocks[p.castBlockCursor % blocks.length];
        const nextCursor = (p.castBlockCursor + 1) % blocks.length;
        const wrapped = nextCursor === 0;
        p.castBlockCursor = nextCursor;
        p.fireTimer = Math.max(
          0.06,
          block.castInterval + (wrapped ? w.castPlan.cycleResetDelay : 0)
        );

        const noseX = p.x + Math.cos(p.aimAngle) * 20;
        const noseY = p.y + Math.sin(p.aimAngle) * 20;
        const spreadScale = focus ? 0.55 : usingAutoAim ? 0.65 : 1.0;

        emitCastNode(w, block, noseX, noseY, p.aimAngle, spreadScale, -1);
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

  private spawnModifierBonusCrate(
    x: number,
    y: number,
    label = 'WAVE CACHE DROPPED!'
  ): void {
    const w = this.world;
    const mod = w.activeWaveModifier;
    const bias = w.activeStage?.dropBias ?? 'boss';
    const baseLevel = w.activeStage?.areaLevel ?? getEnemyLevel(w.wave, false, false);
    const luck = mod?.rarityLuckBoost ?? 0.5;
    const count = Math.max(1, mod?.bonusCrateCount ?? 1);
    const minRarity = mod?.clearCrateMinRarity ?? 'brass';

    for (let i = 0; i < count; i += 1) {
      const kind = pickDropCategoryForBias(bias, w.dropsSinceWeapon, w.stageWeaponsSpawned);
      // STRICT RULE: Weapons never roll above area/monster level; modules & cubes roll with intra-Act variance
      const dropLevel = w.activeStage
        ? rollStageDropItemLevel(
            w.activeStage.actNumber,
            w.activeStage.stageIndex,
            baseLevel,
            kind,
            'boss',
            w.activeStage.isBossStage
          )
        : kind === 'weapon'
          ? baseLevel
          : Math.random() < 0.35
            ? baseLevel + 1
            : baseLevel;
      const offsetX = count === 1 ? 0 : (i - (count - 1) * 0.5) * 46;
      const offsetY = count === 1 ? 0 : (i % 2 === 0 ? -8 : 10);
      this.spawnPhysicalLoot(
        x + offsetX,
        y + offsetY,
        kind,
        dropLevel,
        'boss',
        minRarity,
        luck
      );
    }
    spawnFloatingText(w, x, y - 24, label, '#34D399', 1.25);
  }

  private updateWaveSpawner(dt: number): void {
    const w = this.world;
    const modHandler = this.getActiveModifierHandler();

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
            next.minibossName
          );
        }
        w.waveSpawnTimer = w.waveSpawnQueue[0]?.delay ?? 0;
      }
      return;
    }

    const modifierBlocking = modHandler ? modHandler.isBlockingWaveClear(w) : false;

    if (w.enemies.length === 0 && w.bossLootWindowSec <= 0 && !modifierBlocking) {
      // If finale wave already resolved and emitted victory, stop advancing
      if (w.victoryEmittedForBoss) {
        return;
      }
      if (w.activeWaveModifier?.guaranteedClearCrate && !w.modifierClearCrateAwarded) {
        w.modifierClearCrateAwarded = true;
        this.spawnModifierBonusCrate(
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
        } else {
          // Safeguard if finale cleared without triggering loot window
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
      const outcome = handler.update(
        e,
        this.enemyBehaviorCtx,
        dt,
        angleToP,
        isFlanker,
        canFire
      );

      if (e.phase > prevPhase) {
        e.phaseShiftTimer = 0.65;
      }
      if (w.activeEnemyBulletCount > prevActiveEnemyBullets) {
        e.recoilTimer = handler.isBoss ? 0.16 : 0.19;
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

      // Check direct collision with Barnaby's fuselage + inner wing-root core hitbox
      if (handler.dealsBodyCollisionDamage && p.invulnTimer <= 0) {
        const hitDist = e.radius * 0.84 + PLAYER_HITBOX_RADIUS;
        if (dxToP * dxToP + dyToP * dyToP < hitDist * hitDist) {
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
            isSkitter && e.dashState === 'lunge' ? 'spider_lunge' : `contact_${e.kind}`
          );
        }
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

    // Clockwork Siphon relic: 25% chance on kill to restore 3% Max ES (min 3) + 1 Hull HP (0.35s throttle)
    if (
      w.defenseProfile.hasClockworkSiphon &&
      w.player.siphonThrottleTimer <= 0 &&
      Math.random() < 0.25
    ) {
      w.player.siphonThrottleTimer = 0.35;
      if (w.player.maxShield > 0 && w.player.shield < w.player.maxShield) {
        const esGain = Math.max(3, Math.round(w.player.maxShield * 0.03));
        w.player.shield = Math.min(w.player.maxShield, w.player.shield + esGain);
      }
      if (w.player.hp < w.player.maxHp) {
        w.player.hp = Math.min(w.player.maxHp, w.player.hp + 1);
      }
      spawnExplosionParticles(w, w.player.x, w.player.y, '#38BDF8', 5);
    }

    // Crimson Soul-Shard relic: 20% chance on kill to restore 4% Hull & 4% ES (0.8s ICD)
    if (
      w.defenseProfile.hasCrimsonSoulShard &&
      w.player.soulShardCooldown <= 0 &&
      Math.random() < 0.2
    ) {
      w.player.soulShardCooldown = SOUL_SHARD_KILL_ICD_SEC;
      if (w.player.hp < w.player.maxHp) {
        const hpGain = Math.max(2, Math.round(w.player.maxHp * 0.04));
        w.player.hp = Math.min(w.player.maxHp, w.player.hp + hpGain);
      }
      if (w.player.maxShield > 0 && w.player.shield < w.player.maxShield) {
        const esGain = Math.max(3, Math.round(w.player.maxShield * 0.04));
        w.player.shield = Math.min(w.player.maxShield, w.player.shield + esGain);
      }
      spawnExplosionParticles(w, w.player.x, w.player.y, '#F43F5E', 6);
    }

    const handler = ENEMY_ARCHETYPES[e.kind];
    soundEngine.playEnemyExplode(handler.isBoss);
    spawnBiomeDeathBurst(w, e, handler.isBoss);

    if (isActBossKind(e.kind) && !e.isMiniboss) {
      this.callbacks.onBossDefeated?.({ bossKind: e.kind });
    }

    if (handler.onDeath && handler.onDeath(e, this.enemyBehaviorCtx)) {
      return;
    }

    // Guaranteed scripted Wave 1 drop on Stage 1-1 (persists even if player skips tutorial hints)
    if (
      w.activeStage?.id === 'act1-1' &&
      w.wave === 1 &&
      !w.scriptedTutorialDropSpawned &&
      (w.kills >= 2 || (w.enemies.length === 0 && w.waveSpawnQueue.length === 0))
    ) {
      w.scriptedTutorialDropSpawned = true;
      this.spawnScriptedTutorialModule(e.x, e.y);
      return;
    }

    // Guaranteed scripted Wave 1 Power Cube synergy pair on Stage 1-2 for the Defense Bay tutorial
    if (
      w.activeStage?.id === 'act1-2' &&
      w.wave === 1 &&
      !w.scriptedDefenseDropSpawned &&
      (w.kills >= 2 || (w.enemies.length === 0 && w.waveSpawnQueue.length === 0))
    ) {
      w.scriptedDefenseDropSpawned = true;
      this.spawnScriptedDefenseCubes(e.x, e.y);
      return;
    }

    const luckBoost = w.activeWaveModifier?.rarityLuckBoost ?? 0;
    const stageDiminish = getStageDropDiminishingMult(w.stageRegularDropsSpawned);
    const effectiveDropChance = e.dropChance * stageDiminish;
    const bias = w.activeStage?.dropBias ?? 'boss';

    if (e.isElite) {
      w.hitstopTimer = 0.038;
      w.shakeMagnitude = 6.5;
      if (Math.random() < effectiveDropChance) {
        w.waveRegularDropsSpawned += 1;
        w.stageRegularDropsSpawned += 1;
        const dropKind = pickDropCategoryForBias(bias, w.dropsSinceWeapon, w.stageWeaponsSpawned);
        const dropLevel = w.activeStage
          ? rollStageDropItemLevel(
              w.activeStage.actNumber,
              w.activeStage.stageIndex,
              e.level,
              dropKind,
              'elite',
              false
            )
          : e.level;
        this.spawnPhysicalLoot(e.x, e.y, dropKind, dropLevel, 'elite', undefined, luckBoost);
      }
      return;
    }

    if (Math.random() < effectiveDropChance) {
      w.waveRegularDropsSpawned += 1;
      w.stageRegularDropsSpawned += 1;
      const dropKind = pickDropCategoryForBias(bias, w.dropsSinceWeapon, w.stageWeaponsSpawned);
      const dropLevel = w.activeStage
        ? rollStageDropItemLevel(
            w.activeStage.actNumber,
            w.activeStage.stageIndex,
            e.level,
            dropKind,
            'regular',
            false
          )
        : e.level;
      this.spawnPhysicalLoot(e.x, e.y, dropKind, dropLevel, 'regular', undefined, luckBoost);
    }
  }

  private spawnScriptedTutorialModule(x: number, y: number): void {
    const w = this.world;
    // Count scripted pair toward stage regular drop diminishing so 1-1 doesn't flood with 4+ drops
    w.stageRegularDropsSpawned += 1;
    const cx = Math.max(110, Math.min(WORLD_W - 110, x));
    const cy = Math.max(84, Math.min(WORLD_H - 120, y));
    // Drop a ready-to-chain starter combo: On-Kill Trigger + Arc Spark (pairs directly with Rivet Bolt!)
    const scriptedPair: Array<{ archetypeId: string; offsetX: number; offsetY: number }> = [
      { archetypeId: 'on_kill_trigger', offsetX: -28, offsetY: -4 },
      { archetypeId: 'arc_spark', offsetX: 28, offsetY: 6 },
    ];
    for (const spec of scriptedPair) {
      const dropId = w.nextLootId++;
      const module = createModuleItem(spec.archetypeId, 'brass', true, 1);
      w.stageDropsSpawned.push({
        id: dropId,
        kind: 'module',
        itemLevel: module.itemLevel,
        rarity: module.rarity,
        label: module.name,
        collected: false,
      });
      w.lootDrops.push({
        id: dropId,
        x: cx + spec.offsetX,
        y: cy + spec.offsetY,
        vx: spec.offsetX * 0.14,
        vy: 6,
        age: 0,
        maxAge: 38,
        kind: 'module',
        rarity: module.rarity,
        itemLevel: module.itemLevel,
        label: module.name,
        module,
      });
    }
    spawnFloatingText(w, cx, cy - 26, 'COMBO DROPS! SCOOP BOTH', '#F5B041', 1.12);
    spawnExplosionParticles(w, cx, cy, '#F5B041', 14);
  }

  private spawnScriptedDefenseCubes(x: number, y: number): void {
    const w = this.world;
    // Count scripted pair toward stage regular drop diminishing so 1-2 doesn't flood with extra cubes
    w.stageRegularDropsSpawned += 1;
    const cx = Math.max(110, Math.min(WORLD_W - 110, x));
    const cy = Math.max(84, Math.min(WORLD_H - 120, y));
    // Drop a ready-to-synergize Brass Armor pair: Bulkhead Core (Center) + Riveted Seam (Adj. Armor)
    const scriptedPair: Array<{
      synergyId: 'bulkhead_core' | 'riveted_seam';
      offsetX: number;
      offsetY: number;
    }> = [
      { synergyId: 'bulkhead_core', offsetX: -28, offsetY: -4 },
      { synergyId: 'riveted_seam', offsetX: 28, offsetY: 6 },
    ];
    for (const spec of scriptedPair) {
      const dropId = w.nextLootId++;
      const cube = createPowerCubeItem('armor', 'brass', {
        allowAffix: false,
        synergyId: spec.synergyId,
        itemLevel: 3,
      });
      w.stageDropsSpawned.push({
        id: dropId,
        kind: 'cube',
        itemLevel: cube.itemLevel,
        rarity: cube.rarity,
        label: cube.name,
        collected: false,
      });
      w.lootDrops.push({
        id: dropId,
        x: cx + spec.offsetX,
        y: cy + spec.offsetY,
        vx: spec.offsetX * 0.14,
        vy: 6,
        age: 0,
        maxAge: 38,
        kind: 'cube',
        rarity: cube.rarity,
        itemLevel: cube.itemLevel,
        label: `${cube.name} (${cube.synergy?.name ?? 'Brass'})`,
        cube,
      });
    }
    spawnFloatingText(w, cx, cy - 26, 'DEFENSE CUBES! SCOOP BOTH', '#34D399', 1.12);
    spawnExplosionParticles(w, cx, cy, '#34D399', 14);
  }

  private spawnPhysicalLoot(
    x: number,
    y: number,
    kind: 'weapon' | 'module' | 'cube' | 'relic',
    itemLevel: number,
    source: RarityRollSource,
    minRarity?: Rarity,
    luckBoost = 0
  ): void {
    const w = this.world;
    const cx = Math.max(52, Math.min(WORLD_W - 52, x));
    const cy = Math.max(52, Math.min(WORLD_H - 52, y));
    const driftAngle = Math.random() * Math.PI * 2;
    const driftSpeed = 10 + Math.random() * 8;
    const allowedModules = w.allowedModuleIds.length > 0 ? w.allowedModuleIds : undefined;
    const areaCap = w.activeStage?.areaLevel ?? itemLevel;
    const dropId = w.nextLootId++;

    if (kind === 'weapon') {
      w.dropsSinceWeapon = 0;
      w.stageWeaponsSpawned += 1;
      // Defensive final hard-clamp: weapons can NEVER exceed the stage's monster level
      const clampedWeaponLevel = Math.max(1, Math.min(itemLevel, areaCap));
      const weapon = rollWeaponDrop(
        clampedWeaponLevel,
        source,
        minRarity,
        luckBoost,
        allowedModules
      );
      if (weapon.itemLevel > areaCap) {
        w.stageWeaponIlvlViolation = true;
      }
      w.stageDropsSpawned.push({
        id: dropId,
        kind: 'weapon',
        itemLevel: weapon.itemLevel,
        rarity: weapon.rarity,
        label: weapon.name,
        collected: false,
      });
      w.lootDrops.push({
        id: dropId,
        x: cx,
        y: cy,
        vx: Math.cos(driftAngle) * driftSpeed,
        vy: Math.sin(driftAngle) * driftSpeed,
        age: 0,
        maxAge: 26,
        kind: 'weapon',
        rarity: weapon.rarity,
        itemLevel: weapon.itemLevel,
        label: weapon.name,
        weapon,
      });
    } else if (kind === 'cube') {
      w.dropsSinceWeapon += 1;
      const cube = rollPowerCubeDrop(itemLevel, source, minRarity, luckBoost);
      w.stageDropsSpawned.push({
        id: dropId,
        kind: 'cube',
        itemLevel: cube.itemLevel,
        rarity: cube.rarity,
        label: cube.name,
        collected: false,
      });
      w.lootDrops.push({
        id: dropId,
        x: cx,
        y: cy,
        vx: Math.cos(driftAngle) * driftSpeed,
        vy: Math.sin(driftAngle) * driftSpeed,
        age: 0,
        maxAge: 26,
        kind: 'cube',
        rarity: cube.rarity,
        itemLevel: cube.itemLevel,
        label: cube.name,
        cube,
      });
    } else if (kind === 'relic') {
      const relic = rollRelicDrop(w.ownedRelicIds);
      w.stageDropsSpawned.push({
        id: dropId,
        kind: 'relic',
        itemLevel: areaCap,
        rarity: 'mythic',
        label: relic.name,
        collected: false,
      });
      w.lootDrops.push({
        id: dropId,
        x: cx,
        y: cy,
        vx: Math.cos(driftAngle) * driftSpeed,
        vy: Math.sin(driftAngle) * driftSpeed,
        age: 0,
        maxAge: 30,
        kind: 'relic',
        rarity: 'mythic',
        label: relic.name,
        relic,
      });
    } else {
      w.dropsSinceWeapon += 1;
      // Projectile + Trigger drought protection (priority to Projectile if both hit limit)
      const forcedModuleKind = resolveModuleDroughtKind(
        w.moduleDropsSinceProjectile,
        w.moduleDropsSinceTrigger
      );
      const stageBias = w.activeStage?.dropBias;
      const moduleKindBias =
        stageBias === 'projectile'
          ? 'projectile'
          : stageBias === 'module'
            ? 'support'
            : undefined;
      const module = rollModuleDrop(
        itemLevel,
        source,
        minRarity,
        luckBoost,
        allowedModules,
        forcedModuleKind,
        moduleKindBias
      );
      w.moduleDropsSinceProjectile =
        module.kind === 'projectile' ? 0 : w.moduleDropsSinceProjectile + 1;
      w.moduleDropsSinceTrigger =
        module.kind === 'trigger' ? 0 : w.moduleDropsSinceTrigger + 1;
      w.stageDropsSpawned.push({
        id: dropId,
        kind: 'module',
        itemLevel: module.itemLevel,
        rarity: module.rarity,
        label: module.name,
        collected: false,
      });
      w.lootDrops.push({
        id: dropId,
        x: cx,
        y: cy,
        vx: Math.cos(driftAngle) * driftSpeed,
        vy: Math.sin(driftAngle) * driftSpeed,
        age: 0,
        maxAge: 26,
        kind: 'module',
        rarity: module.rarity,
        itemLevel: module.itemLevel,
        label: module.name,
        module,
      });
    }
  }

  private updateEnemyBullets(dt: number): void {
    const w = this.world;
    const p = w.player;
    const playerHitR = PLAYER_HITBOX_RADIUS;

    for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
      const b = w.enemyBullets[i];
      if (!b.active) continue;

      b.lifetime -= dt;
      if (b.waveAmp > 0 && b.waveFreq > 0) {
        b.waveAge += dt;
        const baseSpd = Math.hypot(b.baseVx, b.baseVy) || 1;
        // Unit perpendicular vector to travel direction
        const perpX = -b.baseVy / baseSpd;
        const perpY = b.baseVx / baseSpd;
        const lateralVel =
          Math.cos(b.waveAge * b.waveFreq + b.wavePhase) * b.waveAmp * b.waveFreq;
        b.vx = b.baseVx + perpX * lateralVel;
        b.vy = b.baseVy + perpY * lateralVel;
        b.angle = Math.atan2(b.vy, b.vx);
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      const expiredByFuse = b.lifetime <= 0;
      const outOfBounds =
        b.x < -30 || b.x > WORLD_W + 30 || b.y < -30 || b.y > WORLD_H + 30;

      if (expiredByFuse || outOfBounds) {
        b.active = false;
        w.activeEnemyBulletCount = Math.max(0, w.activeEnemyBulletCount - 1);

        if (
          expiredByFuse &&
          !outOfBounds &&
          b.splitCount &&
          b.splitCount > 0 &&
          b.splitStyle
        ) {
          const splitStyle = b.splitStyle;
          const splitCount = b.splitCount;
          const splitSpeed = b.splitSpeed && b.splitSpeed > 0 ? b.splitSpeed : 172;
          const splitAtk = {
            damage: Math.max(4, Math.round(b.damage * 0.72)),
            accuracy: b.accuracy,
            isHeavy: false,
            isBoss: b.isBoss,
          };
          for (let s = 0; s < splitCount; s += 1) {
            const a = b.angle + (s / splitCount) * Math.PI * 2;
            spawnEnemyBullet(
              w,
              b.x,
              b.y,
              a,
              splitSpeed,
              ENEMY_BULLET_RADII[splitStyle],
              splitStyle,
              splitAtk,
              4.2
            );
          }
          spawnBlastRing(w, b.x, b.y, 44, '#F97316', false);
          spawnExplosionParticles(w, b.x, b.y, '#FB923C', 7);
          soundEngine.playLavaBurst();
        }
        continue;
      }

      if (p.invulnTimer <= 0) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const rr = b.radius * 0.95 + playerHitR;
        if (dx * dx + dy * dy <= rr * rr) {
          b.active = false;
          w.activeEnemyBulletCount = Math.max(0, w.activeEnemyBulletCount - 1);
          this.damagePlayer(
            b.damage,
            b.accuracy,
            b.isHeavy,
            b.isBoss,
            b.isBoss ? `boss_${b.style}` : `bullet_${b.style}`
          );
        }
      }
    }
  }

  private updateLavaFissures(dt: number): void {
    const w = this.world;
    if (w.lavaFissures.length === 0) return;
    const p = w.player;

    for (let i = w.lavaFissures.length - 1; i >= 0; i -= 1) {
      const f = w.lavaFissures[i];
      f.age += dt;
      if (f.age >= f.duration) {
        w.lavaFissures.splice(i, 1);
        spawnBlastRing(w, f.x, f.y, f.radius, '#F97316', false);
        spawnExplosionParticles(w, f.x, f.y, '#FB923C', 14);
        soundEngine.playLavaBurst();
        w.shakeMagnitude = Math.max(w.shakeMagnitude, 4.5);

        if (p.invulnTimer <= 0) {
          const dx = p.x - f.x;
          const dy = p.y - f.y;
          const hitR = f.radius + PLAYER_HITBOX_RADIUS;
          if (dx * dx + dy * dy <= hitR * hitR) {
            this.damagePlayer(f.damage, f.accuracy, true, true, 'lava_fissure');
          }
        }
      }
    }
  }

  private updateRuneSeals(dt: number): void {
    const w = this.world;
    if (w.runeSeals.length === 0) return;
    const p = w.player;

    for (let i = w.runeSeals.length - 1; i >= 0; i -= 1) {
      const s = w.runeSeals[i];
      s.age += dt;

      if (s.isBoneCage) {
        // Active Bone-Cage perimeter burns if Barnaby crosses the wall outside the two 56° exit gates
        if (s.age >= 0.48 && s.age < s.duration && p.invulnTimer <= 0) {
          const dx = p.x - s.x;
          const dy = p.y - s.y;
          const dist = Math.hypot(dx, dy);
          if (Math.abs(dist - s.radius) <= 13 + PLAYER_HITBOX_RADIUS) {
            const ang = Math.atan2(dy, dx);
            const gate = s.gateAngle ?? 0;
            const normDiff = (a: number, b: number) => {
              let d = (a - b) % (Math.PI * 2);
              if (d > Math.PI) d -= Math.PI * 2;
              if (d < -Math.PI) d += Math.PI * 2;
              return Math.abs(d);
            };
            const inGate =
              normDiff(ang, gate) <= 0.49 || normDiff(ang, gate + Math.PI) <= 0.49;
            if (!inGate) {
              this.damagePlayer(s.damage, s.accuracy, false, true, 'bone_cage');
            }
          }
        }
        if (s.age >= s.duration) {
          w.runeSeals.splice(i, 1);
          spawnBlastRing(w, s.x, s.y, s.radius, '#FEF3C7', false);
          spawnExplosionParticles(w, s.x, s.y, '#DC2626', 10);
        }
        continue;
      }

      // Lord Purr-dition's massive Crimson Smash AoE slam!
      if (s.isCrimsonSmash) {
        if (s.age >= s.duration) {
          w.runeSeals.splice(i, 1);
          spawnBlastRing(w, s.x, s.y, s.radius, '#DC2626', false);
          spawnBlastRing(w, s.x, s.y, s.radius * 0.62, '#FEF08A', false);
          spawnExplosionParticles(w, s.x, s.y, '#EF4444', 20);
          spawnExplosionParticles(w, s.x, s.y, '#FBBF24', 12);
          soundEngine.playAirburstPop();
          soundEngine.playLavaBurst();
          w.shakeMagnitude = Math.max(w.shakeMagnitude, 12.0);
          w.hitstopTimer = Math.max(w.hitstopTimer, 0.045);

          // Scatter 8 slow radial embers from the impact crater
          const emberAtk = {
            damage: Math.max(6, Math.round(s.damage * 0.42)),
            accuracy: s.accuracy,
            isHeavy: false,
            isBoss: true,
          };
          for (let k = 0; k < 8; k += 1) {
            const a = (k / 8) * Math.PI * 2 + 0.2;
            spawnEnemyBullet(
              w,
              s.x + Math.cos(a) * 18,
              s.y + Math.sin(a) * 18,
              a,
              155,
              ENEMY_BULLET_RADII.hell_ember,
              'hell_ember',
              emberAtk,
              3.4
            );
          }

          if (p.invulnTimer <= 0) {
            const dx = p.x - s.x;
            const dy = p.y - s.y;
            const hitR = s.radius + PLAYER_HITBOX_RADIUS;
            if (dx * dx + dy * dy <= hitR * hitR) {
              this.damagePlayer(s.damage, s.accuracy, true, true, 'crimson_smash');
            }
          }
        }
        continue;
      }

      // Standard delayed brimstone rune circle detonation
      if (s.age >= s.duration) {
        w.runeSeals.splice(i, 1);
        spawnBlastRing(w, s.x, s.y, s.radius, '#DC2626', false);
        spawnExplosionParticles(w, s.x, s.y, '#F87171', 12);
        soundEngine.playLavaBurst();
        w.shakeMagnitude = Math.max(w.shakeMagnitude, 4.0);

        if (p.invulnTimer <= 0) {
          const dx = p.x - s.x;
          const dy = p.y - s.y;
          const hitR = s.radius + PLAYER_HITBOX_RADIUS;
          if (dx * dx + dy * dy <= hitR * hitR) {
            this.damagePlayer(s.damage, s.accuracy, true, false, 'rune_seal');
          }
        }
      }
    }
  }

  private updateEnemyHooks(dt: number): void {
    const w = this.world;
    if (w.activeHooks.length === 0) return;
    const p = w.player;

    for (let i = w.activeHooks.length - 1; i >= 0; i -= 1) {
      const h = w.activeHooks[i];
      const owner = w.enemies.find((e) => e.id === h.ownerEnemyId && e.hp > 0);
      if (!owner) {
        w.activeHooks.splice(i, 1);
        continue;
      }

      if (h.state === 'extending') {
        const stepX = h.vx * dt;
        const stepY = h.vy * dt;
        h.x += stepX;
        h.y += stepY;
        h.traveled += Math.hypot(stepX, stepY);

        const dxP = p.x - h.x;
        const dyP = p.y - h.y;
        const latchR = 16 + PLAYER_HITBOX_RADIUS;
        if (dxP * dxP + dyP * dyP <= latchR * latchR) {
          h.state = 'pulling';
          h.pullTimer = 0.42;
          if (p.invulnTimer <= 0) {
            this.damagePlayer(h.damage, h.accuracy, false, false, 'claw_hook');
          }
          w.shakeMagnitude = Math.max(w.shakeMagnitude, 6.5);
          soundEngine.playCleaverSlash();
          spawnFloatingText(w, p.x, p.y - 24, 'HOOKED!', '#FCA5A5', 1.12);
          spawnExplosionParticles(w, p.x, p.y, '#FCA5A5', 10);
          continue;
        }

        if (
          h.traveled >= h.maxRange ||
          h.x < 16 ||
          h.x > WORLD_W - 16 ||
          h.y < 16 ||
          h.y > WORLD_H - 16
        ) {
          h.state = 'retracting';
        }
      } else if (h.state === 'pulling') {
        h.pullTimer -= dt;
        const dxO = owner.x - p.x;
        const dyO = owner.y - p.y;
        const distO = Math.hypot(dxO, dyO) || 1;
        const stopDist = owner.radius + 56;
        if (distO > stopDist) {
          const pullStep = Math.min(distO - stopDist, 540 * dt);
          p.x = Math.max(24, Math.min(WORLD_W - 24, p.x + (dxO / distO) * pullStep));
          p.y = Math.max(24, Math.min(WORLD_H - 24, p.y + (dyO / distO) * pullStep));
          p.vx *= 0.65;
          p.vy *= 0.65;
        }
        h.x = p.x;
        h.y = p.y;
        if (h.pullTimer <= 0 || distO <= stopDist + 4) {
          w.activeHooks.splice(i, 1);
        }
      } else {
        const dxO = owner.x - h.x;
        const dyO = owner.y - h.y;
        const distO = Math.hypot(dxO, dyO) || 1;
        const retractStep = 860 * dt;
        if (distO <= owner.radius + 14 || distO <= retractStep) {
          w.activeHooks.splice(i, 1);
        } else {
          h.x += (dxO / distO) * retractStep;
          h.y += (dyO / distO) * retractStep;
        }
      }
    }
  }

  private handleOnEvadeRelics(): void {
    const w = this.world;
    const p = w.player;
    if (w.defenseProfile.hasGhostwingBurst) {
      p.ghostwingBoostTimer = 1.6;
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

    // [1] Ace's Silk Scarf Auto-Evade (25s cooldown)
    if (prof.hasSilkScarf && p.scarfCooldown <= 0) {
      w.stageEvades += 1;
      p.scarfCooldown = SILK_SCARF_COOLDOWN_SEC;
      p.evadeRingTimer = 0.42;
      soundEngine.playEvade();
      spawnFloatingText(w, p.x, p.y - 22, 'SCARF EVADE', '#34D399', 1.05);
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

    w.stageHitsTaken += 1;
    w.stageDamageTakenRaw += rawDamage;

    // [2.5] Obsidian Core Mantle Safeguard: Heavy landed hit releases 140px slag wave (16s CD)
    if (
      prof.hasCoreMantle &&
      p.coreMantleCooldown <= 0 &&
      (isHeavy || isBoss || rawDamage >= HEAVY_HIT_RAW_THRESHOLD)
    ) {
      p.coreMantleCooldown = CORE_MANTLE_COOLDOWN_SEC;
      clearEnemyBulletsNear(w, p.x, p.y, CORE_MANTLE_BLAST_RADIUS);
      spawnBlastRing(w, p.x, p.y, CORE_MANTLE_BLAST_RADIUS, '#F97316', true);
      spawnExplosionParticles(w, p.x, p.y, '#FB923C', 14);
      spawnFloatingText(w, p.x, p.y - 26, 'CORE MANTLE!', '#FB923C', 1.15);
      soundEngine.playLavaBurst();
    }

    // Any landed hit resets the Energy Shield recharge delay timer
    p.esDelayTimer = prof.esRechargeDelay;

    // [3 & 4] Energy Shield absorbs raw unarmored damage FIRST; PoE Armor mitigates Hull overflow ONLY
    const hit = computeShieldAndHullHit(prof, p.shield, rawDamage, isHeavy, isBoss);

    if (hit.shieldAbsorbed > 0) {
      p.shield = Math.max(0, p.shield - hit.shieldAbsorbed);
      w.stageDamageTakenShield += hit.shieldAbsorbed;
      w.stageDamageTakenBySource[sourceLabel] =
        (w.stageDamageTakenBySource[sourceLabel] ?? 0) + hit.shieldAbsorbed;
      p.shieldFlash = 0.24;

      soundEngine.playShieldAbsorb(hit.shieldBroke);
      spawnExplosionParticles(w, p.x, p.y, '#38BDF8', hit.shieldBroke ? 16 : 9);

      // Brass Aegis Fuse: block all overflow damage on shield break + 1.0s safety pulse (14s CD)
      if (hit.shieldBroke && prof.hasAegisFuse && p.aegisCooldown <= 0) {
        p.aegisCooldown = AEGIS_FUSE_COOLDOWN_SEC;
        p.invulnTimer = 1.0;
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
      this.running = false;
      this.paused = true;
      this.emitHudSnapshot();
      this.callbacks.onGameOver(this.getRunStats());
    }
  }

  /**
   * Strictly physical loot collection — NO wave-clear or map-wide vacuum.
   * Players must fly through fire lanes within 42px (or +35% with Ace's Silk Scarf) before drops expire.
   */
  private updateLootDrops(dt: number): void {
    const w = this.world;
    const p = w.player;
    const pickupRadius = 42 * w.defenseProfile.pickupRadiusMult;
    const pickupR2 = pickupRadius * pickupRadius;

    for (let i = w.lootDrops.length - 1; i >= 0; i -= 1) {
      const drop = w.lootDrops[i];
      drop.age += dt;
      if (drop.age >= drop.maxAge) {
        w.lootDrops.splice(i, 1);
        continue;
      }

      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      if (drop.x < 34 || drop.x > WORLD_W - 34) drop.vx = -drop.vx;
      if (drop.y < 34 || drop.y > WORLD_H - 34) drop.vy = -drop.vy;

      const dx = p.x - drop.x;
      const dy = p.y - drop.y;
      if (dx * dx + dy * dy <= pickupR2) {
        w.lootDrops.splice(i, 1);
        w.lootCollectedCount += 1;
        const tracked = w.stageDropsSpawned.find((d) => d.id === drop.id);
        if (tracked) tracked.collected = true;
        w.score += drop.kind === 'relic' ? 250 : drop.kind === 'weapon' ? 150 : 65;
        soundEngine.playLootPickup(
          drop.rarity,
          drop.kind === 'weapon' || drop.kind === 'relic'
        );

        const meta = RARITY_META[drop.rarity];
        const prefix =
          drop.kind === 'weapon'
            ? 'WEAPON: '
            : drop.kind === 'relic'
              ? 'RELIC: '
              : drop.kind === 'cube'
                ? 'CUBE: '
                : '+ ';
        const levelSuffix =
          drop.itemLevel !== undefined ? ` (iLvl ${drop.itemLevel})` : '';
        spawnFloatingText(
          w,
          drop.x,
          drop.y - 12,
          `${prefix}${drop.label}${levelSuffix}`,
          meta.hex,
          drop.kind === 'weapon' || drop.kind === 'relic' ? 1.15 : 1.0
        );
        spawnExplosionParticles(w, drop.x, drop.y, meta.hex, 12);

        if (drop.kind === 'weapon' && drop.weapon) {
          this.callbacks.onLootCollected({ kind: 'weapon', weapon: drop.weapon });
        } else if (drop.kind === 'module' && drop.module) {
          this.callbacks.onLootCollected({ kind: 'module', module: drop.module });
        } else if (drop.kind === 'cube' && drop.cube) {
          this.callbacks.onLootCollected({ kind: 'cube', cube: drop.cube });
        } else if (drop.kind === 'relic' && drop.relic) {
          w.ownedRelicIds.add(drop.relic.relicId);
          this.callbacks.onLootCollected({ kind: 'relic', relic: drop.relic });
        }
      }
    }
  }

  private emitHudSnapshot(): void {
    const w = this.world;
    const p = w.player;
    const bossEntity = w.enemies.find(
      (e) => ENEMY_ARCHETYPES[e.kind].isBoss || e.isMiniboss
    );
    const stage = w.activeStage;
    const waveEnemyLevel =
      stage?.areaLevel ?? getEnemyLevel(w.wave, false, false);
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
      boss: bossEntity
        ? {
            name: bossEntity.isMiniboss
              ? (bossEntity.minibossName ?? stage?.finaleName ?? 'Miniboss')
              : (stage?.finaleName ?? this.biome.bossName),
            level: bossEntity.level,
            hp: Math.max(0, bossEntity.hp),
            maxHp: bossEntity.maxHp,
            phase: bossEntity.phase,
            isMiniboss: Boolean(bossEntity.isMiniboss),
          }
        : null,
      waveModifier:
        modHandler && !modHandler.shouldHideHud?.(w)
          ? modHandler.getHudInfo(w)
          : null,
      bossLootWindowSec: w.bossLootWindowSec,
      waveBannerText: w.waveBannerText,
      lootCollectedCount: w.lootCollectedCount,
      pendingStageLootCount: w.lootCollectedCount,
      crackedBaronActive: Boolean(w.crackedBaron),
      awaitingBazaarWaveAdvance: w.awaitingBazaarWaveAdvance,
    });
  }
}
