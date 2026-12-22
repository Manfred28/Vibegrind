/**
 * The engine shell React talks to: canvas sizing, the frame loop, settings and the per-tick order.
 * Game logic lives in `engine/` as functions over a shared `EngineRuntime`.
 */
import { BiomeActConfig, DEFAULT_BIOME_ACT } from './biomes';
import { StageConfig, buildFinalMawStageConfig, getStageConfig } from './campaign';
import { updateBountyRuntime } from './engine/bountyRuntime';
import { handleEnemyDeath } from './engine/enemyDeath';
import { spawnEnemy } from './engine/enemySpawner';
import { updateEnemies } from './engine/enemyUpdate';
import { updateWorldHazards } from './engine/hazardRegistry';
import { DamagePlayerFn, updateEnemyBullets } from './engine/hazardsSystem';
import { emitHudSnapshot } from './engine/hudSnapshot';
import { spawnModifierBonusCrate, spawnPhysicalLoot, updateLootDrops } from './engine/lootSystem';
import { updateMawRuntime } from './engine/mawRuntime';
import { getActiveModifierHandler, getBountyWaveModifierHandler } from './engine/modifierHandlers';
import { damagePlayer } from './engine/playerDamage';
import { updatePlayer } from './engine/playerUpdate';
import { EngineRuntime } from './engine/runtime';
import { jumpSandboxBossPhase, restartSandboxBoss } from './engine/sandboxBoss';
import {
  bankFloorSeals,
  continueEndless,
  continueMawAfterBoss,
  dismissBazaarAndAdvanceWave,
  extractFromMaw,
  finishBossLootWindowEarly,
  handleBaronDefeated,
  handleCanvasWorldClick,
  resolveMawBossLootWindowEnd,
  updateCrackedBaron,
} from './engine/stageFlow';
import { StartStageOptions, startStage } from './engine/stageStart';
import {
  type StageTelemetryLoadoutMeta,
  buildRunStats,
  buildStageTelemetryRecord,
} from './engine/telemetryBuilder';
import { updateWaveSpawner } from './engine/waveSpawner';
import {
  CollectedLootPayload,
  EngineCallbacks,
  EngineWorldState,
  ViewportMetrics,
  WORLD_H,
  WORLD_W,
  compactEnemies,
  createInitialWorldState,
  rebuildEnemySpatialGrid,
  updateFloatingTexts,
  updateParticles,
  updateTransientFx,
  updateWorldClouds,
} from './engineState';
import { InputController } from './inputController';
import {
  updateDelayedMythicCasts,
  updateFireZonesAndStatus,
  updatePlayerBullets,
} from './ordnanceCombat';
import { type PlaytestStageRecord } from './playtestTypes';
import { isActBossKind } from './radioChatter';
import { renderGameWorld } from './renderer';
import { type SchematicProgress } from './schematics';
import { SpriteAtlas, createSpriteAtlas } from './sprites';
import {
  BountyMutatorId,
  CastPlan,
  CompiledDefenseProfile,
  CompiledMawBonuses,
  MawBargainId,
  MawCatalystId,
  RelicId,
  RunStats,
  VisualSettings,
  WeaponSpecialtyId,
} from './types';

export { WORLD_W, WORLD_H };
export type { CollectedLootPayload, EngineCallbacks };

export class WinghoundEngine {
  private readonly rt: EngineRuntime;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly atlas: SpriteAtlas;
  private readonly handleResizeBound: () => void;

  private rafId: number | null = null;
  private lastFrameTs = 0;

  // Viewport transform (letterboxed 16:9 logical arena inside full viewport)
  private viewport: ViewportMetrics = {
    viewScale: 1,
    viewOffsetX: 0,
    viewOffsetY: 0,
    dpr: 1,
  };

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not initialize 2D rendering context');
    }
    this.ctx = ctx;
    this.atlas = createSpriteAtlas();
    this.rt = this.createRuntime(canvas, callbacks);

    this.handleResizeBound = this.resize.bind(this);
    window.addEventListener('resize', this.handleResizeBound);

    this.resize();
    this.startLoop();
  }

  private get world(): EngineWorldState {
    return this.rt.world;
  }

  /** Every callback below runs after construction, so closing over `rt` is safe. */
  private createRuntime(canvas: HTMLCanvasElement, callbacks: EngineCallbacks): EngineRuntime {
    const world = createInitialWorldState();
    const damagePlayerBound: DamagePlayerFn = (...args) => damagePlayer(rt, ...args);
    const rt: EngineRuntime = {
      world,
      canvas,
      callbacks,
      input: new InputController(
        canvas,
        () => this.getEffectiveViewport(),
        () => rt.running && !rt.paused,
        () => world.player.aimAngle,
        (x, y) => handleCanvasWorldClick(rt, x, y),
        () => world.arenaBounds
      ),
      biome: DEFAULT_BIOME_ACT,
      running: false,
      paused: true,
      schematicProgress: null,
      enemyBehaviorCtx: {
        world,
        spawnEnemy: (...args) => spawnEnemy(rt, ...args),
        spawnPhysicalLoot: (...args) => spawnPhysicalLoot(world, ...args),
        onBaronDefeated: (x, y, level) => handleBaronDefeated(rt, x, y, level),
        onBossSpecialChatter: (bossKind, attackId, castIndex) =>
          callbacks.onBossSpecialChatter?.({
            bossKind,
            attackId,
            castIndex,
            evolutionTier: world.activeStage?.bossEvolutionTier,
          }),
        onMawBossChaseDrop: (payload) => callbacks.onMawBossChaseDrop?.(payload),
        onSolariusBlueprintConsumed: (specialty) =>
          callbacks.onSolariusBlueprintConsumed?.(specialty),
      },
      modifierCtx: {
        world,
        spawnEnemy: (...args) => spawnEnemy(rt, ...args),
        spawnModifierBonusCrate: (x, y, label) => spawnModifierBonusCrate(world, x, y, label),
        damagePlayer: (raw, acc, heavy, boss) =>
          damagePlayer(rt, raw, acc, heavy, boss, 'flak_barrage'),
      },
      onEnemyDeath: (e) => handleEnemyDeath(rt, e),
      damagePlayer: damagePlayerBound,
    };
    return rt;
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.rt.input.destroy();
    window.removeEventListener('resize', this.handleResizeBound);
  }

  public setBiome(biome: BiomeActConfig): void {
    this.rt.biome = biome;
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

    if (this.rt.running) {
      emitHudSnapshot(this.rt);
    }
  }

  public setAutoAimEnabled(enabled: boolean): void {
    this.rt.input.setAutoAimEnabled(enabled);
  }

  public setVisualSettings(settings: VisualSettings): void {
    this.world.projectileOutlines = Boolean(settings.projectileOutlines);
    this.world.showHitboxCore = Boolean(settings.showHitboxCore);
    this.world.playerProjectileOpacity = Math.max(
      0.3,
      Math.min(1.0, Number(settings.playerProjectileOpacity) || 1.0)
    );
  }

  public setPaused(paused: boolean): void {
    this.rt.paused = paused;
    if (paused) {
      this.rt.input.clearActiveInputs();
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
    if (this.rt.running) {
      emitHudSnapshot(this.rt);
    }
  }

  public isBountyHeistDoubled(): boolean {
    return Boolean(this.world.activeBounty?.heistDoubled);
  }

  public getBountySecondaryMutator(): BountyMutatorId | null {
    return this.world.activeBounty?.secondaryMutatorId ?? null;
  }

  public setSchematicProgress(progress: SchematicProgress | null): void {
    this.rt.schematicProgress = progress;
  }

  public startStage(
    stage: StageConfig,
    plan: CastPlan,
    defenseProfile?: CompiledDefenseProfile,
    ownedRelics?: RelicId[],
    baronHistory?: { seenInActs: number[]; dryStagesInAct: Record<number, number> },
    options?: StartStageOptions
  ): void {
    startStage(this.rt, stage, plan, defenseProfile, ownedRelics, baronHistory, options);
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
      activeCatalysts?: MawCatalystId[];
      experimentalMythics?: boolean;
      seenChatterIds?: ReadonlyArray<string>;
    }
  ): void {
    const safeDepth = Math.max(1, Math.floor(startDepth));
    const stage = buildFinalMawStageConfig(safeDepth);
    this.startStage(stage, plan, defenseProfile, ownedRelics, undefined, {
      experimentalMythics: mawContext.experimentalMythics,
      mawBonuses: mawContext.bonuses,
      unlockedSpecialties: mawContext.unlockedSpecialties,
      seenChatterIds: mawContext.seenChatterIds,
      mawRun: {
        startDepth: safeDepth,
        tauntTier,
        bonuses: mawContext.bonuses,
        unlockedSpecialties: mawContext.unlockedSpecialties,
        pendingBlueprintPriority: mawContext.pendingBlueprintPriority,
        priorBestDepth: mawContext.priorBestDepth,
        priorVoidBreach: mawContext.priorVoidBreach,
        activeCatalysts: mawContext.activeCatalysts,
      },
    });
  }

  public continueMawAfterBoss(selectedBargainId?: MawBargainId): void {
    continueMawAfterBoss(this.rt, selectedBargainId);
  }

  public extractFromMaw(): void {
    extractFromMaw(this.rt);
  }

  public startNewRun(
    plan: CastPlan,
    defenseProfile?: CompiledDefenseProfile,
    ownedRelics?: RelicId[]
  ): void {
    this.startStage(getStageConfig(1, 1), plan, defenseProfile, ownedRelics);
  }

  public continueEndless(): void {
    continueEndless(this.rt);
  }

  public finishBossLootWindowEarly(): void {
    finishBossLootWindowEarly(this.rt);
  }

  public dismissBazaarAndAdvanceWave(): void {
    dismissBazaarAndAdvanceWave(this.rt);
  }

  public jumpSandboxBossPhase(phase: 1 | 2 | 3): void {
    jumpSandboxBossPhase(this.rt, phase);
  }

  public restartSandboxBoss(): void {
    restartSandboxBoss(this.rt);
  }

  public getSawBaronThisStage(): boolean {
    return this.world.stageWaveEvents.includes('treasure_cat');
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

  private getEffectiveViewport(): ViewportMetrics {
    const zoom = this.world.arenaBounds.cameraZoom || 1;
    if (zoom === 1) return this.viewport;
    const base = this.viewport;
    const zoomedScale = base.viewScale * zoom;
    const centerScreenX = base.viewOffsetX + WORLD_W * 0.5 * base.viewScale;
    const centerScreenY = base.viewOffsetY + WORLD_H * 0.5 * base.viewScale;
    return {
      dpr: base.dpr,
      viewScale: zoomedScale,
      viewOffsetX: centerScreenX - WORLD_W * 0.5 * zoomedScale,
      viewOffsetY: centerScreenY - WORLD_H * 0.5 * zoomedScale,
    };
  }

  private resize(): void {
    const parent = this.rt.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.rt.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.rt.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.rt.canvas.style.width = `${w}px`;
    this.rt.canvas.style.height = `${h}px`;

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
      try {
        const rawDt = (now - this.lastFrameTs) / 1000;
        this.lastFrameTs = now;
        const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);

        if (rawDt > 0.001) {
          const instFps = 1 / rawDt;
          this.world.fpsSmoothed =
            this.world.fpsSmoothed * 0.92 + Math.min(120, instFps) * 0.08;
        }

        if (this.rt.running && !this.rt.paused) {
          this.update(dt);
        } else {
          // Gentle cloud drift even while paused/title background
          updateWorldClouds(this.world, dt * 0.35);
        }

        renderGameWorld(
          this.ctx,
          this.rt.canvas.width,
          this.rt.canvas.height,
          this.world,
          this.atlas,
          this.rt.biome,
          this.getEffectiveViewport(),
          this.rt.input.getView(),
          { running: this.rt.running, paused: this.rt.paused },
          getActiveModifierHandler(this.world) ?? getBountyWaveModifierHandler(this.world)
        );
      } catch (err) {
        console.error('[WinghoundEngine] Frame error recovered:', err);
      } finally {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    const w = this.world;
    w.totalTime += dt;
    w.stageElapsedSec += dt;
    this.updateStageClocks(dt);

    // Brief tactile hitstop on heavy impacts
    if (w.hitstopTimer > 0) {
      w.hitstopTimer = Math.max(0, w.hitstopTimer - dt);
      updateParticles(w, dt * 0.35);
      return;
    }

    if (w.empJamTimer > 0) {
      w.empJamTimer = Math.max(0, w.empJamTimer - dt);
    }
    if (w.empOverchargeTimer > 0) {
      w.empOverchargeTimer = Math.max(0, w.empOverchargeTimer - dt);
    }
    updateWorldClouds(w, dt);
    updateWorldHazards(w, 'prePlayer', dt, this.rt.damagePlayer);
    updatePlayer(this.rt, dt);
    updateWaveSpawner(this.rt, dt);
    (getActiveModifierHandler(this.world) ?? getBountyWaveModifierHandler(this.world))?.update(
      this.rt.modifierCtx,
      dt
    );
    updateBountyRuntime(this.rt, dt);
    updateMawRuntime(this.rt, dt);
    rebuildEnemySpatialGrid(w);
    updateEnemies(this.rt, dt);
    updateWorldHazards(w, 'postEnemies', dt, this.rt.damagePlayer);
    updateDelayedMythicCasts(w, dt, this.rt.onEnemyDeath);
    updatePlayerBullets(w, dt, this.rt.onEnemyDeath);
    updateFireZonesAndStatus(w, dt, this.rt.onEnemyDeath);
    compactEnemies(w);
    updateEnemyBullets(w, dt, this.rt.damagePlayer);
    updateWorldHazards(w, 'postBullets', dt, this.rt.damagePlayer);
    updateLootDrops(w, dt, (payload) => {
      if (payload.kind !== 'shard' && payload.kind !== 'seal') {
        w.hudEmitAccum = 0;
        emitHudSnapshot(this.rt);
      }
      this.rt.callbacks.onLootCollected(payload);
    });
    updateCrackedBaron(this.rt, dt);
    updateParticles(w, dt);
    updateTransientFx(w, dt);
    updateFloatingTexts(w, dt);

    this.updateBossLootWindow(dt);

    // Single end-of-tick removal pass for everything flagged pendingRemoval this frame.
    compactEnemies(w);

    w.hudEmitAccum += dt;
    if (w.hudEmitAccum >= 0.08) {
      w.hudEmitAccum = 0;
      emitHudSnapshot(this.rt);
    }
  }

  private updateStageClocks(dt: number): void {
    const w = this.world;
    if (w.bossIntroHoldTimer > 0) {
      w.bossIntroHoldTimer = Math.max(0, w.bossIntroHoldTimer - dt);
    }
    if (w.enemies.length > 0) {
      w.stageCombatElapsedSec += dt;
      if (
        w.bossIntroHoldTimer <= 0 &&
        w.enemies.some((e) => e.hp > 0 && (isActBossKind(e.kind) || e.isMiniboss))
      ) {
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
  }

  /** Boss / miniboss loot collection grace window; ends the stage or Maw floor when it expires. */
  private updateBossLootWindow(dt: number): void {
    const w = this.world;
    if (w.bossLootWindowSec <= 0) return;
    if (w.isFinalMawRun && !w.isSandboxRun && w.lootDrops.length === 0 && w.bossLootWindowSec > 0.65) {
      w.bossLootWindowSec = 0.65;
    }
    w.bossLootWindowSec = Math.max(0, w.bossLootWindowSec - dt);
    if (w.bossLootWindowSec === 0 && !w.victoryEmittedForBoss) {
      if (w.isFinalMawRun && !w.isSandboxRun) {
        resolveMawBossLootWindowEnd(this.rt);
      } else {
        if (w.isEternalLightRun && !w.isSandboxRun) {
          bankFloorSeals(this.rt, true);
        }
        w.victoryEmittedForBoss = true;
        this.rt.paused = true;
        this.rt.callbacks.onVictoryReady(this.getRunStats(true));
      }
    }
  }
}
