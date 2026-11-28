import { soundEngine } from './audio';
import { rollModuleDrop, rollWeaponDrop } from './catalog';
import { MAX_CHAIN_DEPTH } from './chainCompiler';
import {
  BOSS_RELIC_DROP_CHANCE,
  CUBE_TYPE_META,
  createEmptyDefenseState,
  rollPowerCubeDrop,
  rollRelicDrop,
} from './defenseCatalog';
import {
  AEGIS_FUSE_COOLDOWN_SEC,
  BASE_HULL_HP,
  compileDefenseProfile,
  computeArmorMitigation,
  computeEvadeChance,
  computePostArmorDamage,
  getScaledEnemyAttack,
  SILK_SCARF_COOLDOWN_SEC,
  stepEvasionEntropy,
} from './defenseCompiler';
import {
  ENEMY_DROP_RATES,
  getCanonicalEnemyHp,
  getEnemyLevel,
  RarityRollSource,
} from './progression';
import { createSpriteAtlas, EnemyBulletStyle, SpriteAtlas } from './sprites';
import {
  CastNode,
  CastPlan,
  CompiledDefenseProfile,
  DefensiveRelicItem,
  HudSnapshot,
  ModuleItem,
  PowerCubeItem,
  ProjectileArchetype,
  RARITY_META,
  Rarity,
  RelicId,
  RunStats,
  TriggerBinding,
  WeaponItem,
} from './types';

export const WORLD_W = 1280;
export const WORLD_H = 720;

const PLAYER_BULLET_CAP = 2000;
const ENEMY_BULLET_CAP = 1200;
const PARTICLE_CAP = 1000;
const FLOATING_TEXT_CAP = 70;
const MAX_SPAWNS_PER_FRAME = 140;

const CELL_SIZE = 64;
const GRID_COLS = Math.ceil(WORLD_W / CELL_SIZE);
const GRID_ROWS = Math.ceil(WORLD_H / CELL_SIZE);

interface PlayerBullet {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  radius: number;
  damage: number;
  pierce: number;
  bounces: number;
  homing: number;
  lifetime: number;
  age: number;
  explosionRadius: number;
  projectileType: ProjectileArchetype;
  depth: number;
  overchargeLevel: number;
  triggers: TriggerBinding[];
  timerFired: boolean;
  lastHitEnemyId: number;
}

interface EnemyBullet {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  lifetime: number;
  style: EnemyBulletStyle;
  damage: number;
  accuracy: number;
  isHeavy: boolean;
  isBoss: boolean;
}

type EnemyKind = 'tabby_scout' | 'calico_bomber' | 'siamese_sniper' | 'boss_zeppelin';

interface EnemyUnit {
  id: number;
  kind: EnemyKind;
  level: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  stateTimer: number;
  telegraphTimer: number;
  telegraphAngle: number;
  hitFlash: number;
  phase: 1 | 2 | 3;
  spiralAngle: number;
  orbitDir: number;
  targetX: number;
  targetY: number;
  scoreValue: number;
  dropChance: number;
  isElite: boolean;
}

interface LootDrop {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  kind: 'weapon' | 'module' | 'cube' | 'relic';
  rarity: Rarity;
  itemLevel?: number;
  label: string;
  weapon?: WeaponItem;
  module?: ModuleItem;
  cube?: PowerCubeItem;
  relic?: DefensiveRelicItem;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  maxAge: number;
  color: string;
  drag: number;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  age: number;
  maxAge: number;
  scale: number;
}

interface CloudPuff {
  x: number;
  y: number;
  rx: number;
  ry: number;
  speed: number;
  alpha: number;
  warm: boolean;
}

export type CollectedLootPayload =
  | { kind: 'weapon'; weapon: WeaponItem }
  | { kind: 'module'; module: ModuleItem }
  | { kind: 'cube'; cube: PowerCubeItem }
  | { kind: 'relic'; relic: DefensiveRelicItem };

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onLootCollected: (item: CollectedLootPayload) => void;
  onGameOver: (stats: RunStats) => void;
  onVictoryReady: (stats: RunStats) => void;
}

export class WinghoundEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private atlas: SpriteAtlas;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastFrameTs = 0;
  private paused = true;
  private running = false;

  // Viewport transform (letterboxed 16:9 logical arena inside full viewport)
  private viewScale = 1;
  private viewOffsetX = 0;
  private viewOffsetY = 0;
  private dpr = 1;

  // Input state (Keyboard + Mouse + Multi-Touch Virtual Sticks)
  private heldKeys = new Set<string>();
  private mouseWorldX = WORLD_W * 0.5;
  private mouseWorldY = WORLD_H * 0.25;
  private hasMouseMoved = false;
  private touchFocusActive = false;
  private usedTouchInput = false;
  private autoAimTargetId = -1;

  private moveTouch: {
    id: number;
    originX: number;
    originY: number;
    currX: number;
    currY: number;
    dx: number;
    dy: number;
  } | null = null;

  private aimTouch: {
    id: number;
    originX: number;
    originY: number;
    currX: number;
    currY: number;
    angle: number;
    engaged: boolean;
  } | null = null;

  // Player (Barnaby)
  private player = {
    x: WORLD_W * 0.25,
    y: WORLD_H * 0.5,
    vx: 0,
    vy: 0,
    aimAngle: 0,
    bank: 0,
    propAngle: 0,
    scarfPhase: 0,
    hp: BASE_HULL_HP,
    maxHp: BASE_HULL_HP,
    shield: 0,
    maxShield: 0,
    esDelayTimer: 0,
    evasionEntropy: 47,
    aegisCooldown: 0,
    scarfCooldown: 0,
    ghostwingBoostTimer: 0,
    siphonThrottleTimer: 0,
    shieldFlash: 0,
    evadeRingTimer: 0,
    invulnTimer: 0,
    fireTimer: 0,
    castBlockCursor: 0,
    hitFlash: 0,
  };

  // Compiled Weapon Chain & Defense Profile
  private castPlan: CastPlan | null = null;
  private defenseProfile: CompiledDefenseProfile = (() => {
    const empty = createEmptyDefenseState();
    return compileDefenseProfile(empty.grid, empty.equippedRelics);
  })();
  private ownedRelicIds = new Set<RelicId>();

  // Pre-allocated Fixed Pools
  private playerBullets: PlayerBullet[] = [];
  private enemyBullets: EnemyBullet[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private activePlayerBulletCount = 0;
  private activeEnemyBulletCount = 0;
  private spawnsThisFrame = 0;

  // Spatial hash grid for enemies
  private enemyGrid: EnemyUnit[][] = [];

  // Active gameplay entities
  private enemies: EnemyUnit[] = [];
  private lootDrops: LootDrop[] = [];
  private clouds: CloudPuff[] = [];

  // Wave & Progression state
  private nextEnemyId = 1;
  private nextLootId = 1;
  private wave = 1;
  private isEndless = false;
  private waveSpawnQueue: Array<{ kind: EnemyKind; delay: number; isElite?: boolean }> = [];
  private waveSpawnTimer = 0;
  private waveClearDelay = 0;
  private waveBannerText: string | null = null;
  private waveBannerTimer = 0;
  private bossLootWindowSec = 0;
  private victoryEmittedForBoss = false;

  // Juice & Metrics
  private hitstopTimer = 0;
  private shakeMagnitude = 0;
  private score = 0;
  private kills = 0;
  private lootCollectedCount = 0;
  private peakBullets = 0;
  private overchargeEvents = 0;
  private bossesDefeated = 0;
  private fpsSmoothed = 60;
  private hudEmitAccum = 0;
  private totalTime = 0;

  // Bound listeners for clean teardown
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleBlurBound: () => void;
  private handleMouseMoveBound: (e: MouseEvent) => void;
  private handlePointerDownBound: (e: PointerEvent) => void;
  private handlePointerMoveBound: (e: PointerEvent) => void;
  private handlePointerUpBound: (e: PointerEvent) => void;
  private handleResizeBound: () => void;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not initialize 2D rendering context');
    }
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.atlas = createSpriteAtlas();

    // Pre-allocate all fixed pools upfront (zero runtime GC churn)
    for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
      this.playerBullets.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        angle: 0,
        speed: 0,
        radius: 5,
        damage: 10,
        pierce: 0,
        bounces: 0,
        homing: 0,
        lifetime: 1,
        age: 0,
        explosionRadius: 0,
        projectileType: 'rivet',
        depth: 0,
        overchargeLevel: 0,
        triggers: [],
        timerFired: false,
        lastHitEnemyId: -1,
      });
    }

    for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
      this.enemyBullets.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        angle: 0,
        radius: 5,
        lifetime: 4,
        style: 'crimson_orb',
        damage: 14,
        accuracy: 110,
        isHeavy: false,
        isBoss: false,
      });
    }

    for (let i = 0; i < PARTICLE_CAP; i += 1) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        age: 0,
        maxAge: 0.4,
        color: '#F5B041',
        drag: 0.94,
      });
    }

    for (let i = 0; i < FLOATING_TEXT_CAP; i += 1) {
      this.floatingTexts.push({
        active: false,
        x: 0,
        y: 0,
        vy: -38,
        text: '',
        color: '#F4EFE6',
        age: 0,
        maxAge: 1.1,
        scale: 1,
      });
    }

    for (let i = 0; i < GRID_COLS * GRID_ROWS; i += 1) {
      this.enemyGrid.push([]);
    }

    this.initClouds();

    this.handleKeyDownBound = this.onKeyDown.bind(this);
    this.handleKeyUpBound = this.onKeyUp.bind(this);
    this.handleBlurBound = this.onWindowBlur.bind(this);
    this.handleMouseMoveBound = this.onMouseMove.bind(this);
    this.handlePointerDownBound = this.onPointerDown.bind(this);
    this.handlePointerMoveBound = this.onPointerMove.bind(this);
    this.handlePointerUpBound = this.onPointerUp.bind(this);
    this.handleResizeBound = this.resize.bind(this);

    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('blur', this.handleBlurBound);
    window.addEventListener('mousemove', this.handleMouseMoveBound);
    this.canvas.addEventListener('pointerdown', this.handlePointerDownBound, { passive: false });
    window.addEventListener('pointermove', this.handlePointerMoveBound, { passive: false });
    window.addEventListener('pointerup', this.handlePointerUpBound);
    window.addEventListener('pointercancel', this.handlePointerUpBound);
    window.addEventListener('resize', this.handleResizeBound);

    this.resize();
    this.startLoop();
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('blur', this.handleBlurBound);
    window.removeEventListener('mousemove', this.handleMouseMoveBound);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDownBound);
    window.removeEventListener('pointermove', this.handlePointerMoveBound);
    window.removeEventListener('pointerup', this.handlePointerUpBound);
    window.removeEventListener('pointercancel', this.handlePointerUpBound);
    window.removeEventListener('resize', this.handleResizeBound);
  }

  public setCastPlan(plan: CastPlan): void {
    this.castPlan = plan;
    if (this.player.castBlockCursor >= plan.blocks.length) {
      this.player.castBlockCursor = 0;
    }
  }

  public setDefenseProfile(
    profile: CompiledDefenseProfile,
    ownedRelics?: RelicId[]
  ): void {
    const prevMaxHp = Math.max(1, this.player.maxHp);
    const prevMaxShield = this.player.maxShield;
    const hpRatio = this.player.hp / prevMaxHp;

    this.defenseProfile = profile;
    if (ownedRelics) {
      this.ownedRelicIds = new Set(ownedRelics);
    }

    // Scale current Hull proportionally when Max Hull changes mid-run (prevents free-heal exploits)
    this.player.maxHp = profile.maxHull;
    this.player.hp = Math.max(
      1,
      Math.min(profile.maxHull, Math.round(hpRatio * profile.maxHull))
    );

    // Energy Shield starts full if newly gained from 0, else scales cleanly
    this.player.maxShield = profile.maxShield;
    if (profile.maxShield <= 0) {
      this.player.shield = 0;
    } else if (prevMaxShield <= 0) {
      this.player.shield = profile.maxShield;
    } else {
      const esRatio = this.player.shield / prevMaxShield;
      this.player.shield = Math.min(
        profile.maxShield,
        Math.round(esRatio * profile.maxShield)
      );
    }

    if (this.running) {
      this.emitHudSnapshot();
    }
  }

  public setTouchFocus(active: boolean): void {
    this.touchFocusActive = active;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.heldKeys.clear();
      this.moveTouch = null;
      this.aimTouch = null;
    }
  }

  public startNewRun(
    plan: CastPlan,
    defenseProfile?: CompiledDefenseProfile,
    ownedRelics?: RelicId[]
  ): void {
    this.castPlan = plan;
    if (defenseProfile) {
      this.defenseProfile = defenseProfile;
    }
    this.ownedRelicIds = new Set(ownedRelics ?? []);

    this.clearPools();
    this.enemies = [];
    this.lootDrops = [];

    this.player.x = WORLD_W * 0.5;
    this.player.y = WORLD_H * 0.82;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.aimAngle = -Math.PI / 2;
    this.player.bank = 0;
    this.player.maxHp = this.defenseProfile.maxHull;
    this.player.hp = this.defenseProfile.maxHull;
    this.player.maxShield = this.defenseProfile.maxShield;
    this.player.shield = this.defenseProfile.maxShield;
    this.player.esDelayTimer = 0;
    this.player.evasionEntropy = Math.floor(Math.random() * 100);
    this.player.aegisCooldown = 0;
    this.player.scarfCooldown = 0;
    this.player.ghostwingBoostTimer = 0;
    this.player.siphonThrottleTimer = 0;
    this.player.shieldFlash = 0;
    this.player.evadeRingTimer = 0;
    this.player.invulnTimer = 1.4;
    this.player.fireTimer = 0.1;
    this.player.castBlockCursor = 0;
    this.player.hitFlash = 0;
    this.autoAimTargetId = -1;

    this.wave = 1;
    this.isEndless = false;
    this.score = 0;
    this.kills = 0;
    this.lootCollectedCount = 0;
    this.peakBullets = 0;
    this.overchargeEvents = 0;
    this.bossesDefeated = 0;
    this.bossLootWindowSec = 0;
    this.victoryEmittedForBoss = false;
    this.hitstopTimer = 0;
    this.shakeMagnitude = 0;
    this.running = true;
    this.paused = false;

    this.setupWave(1);
    this.emitHudSnapshot();
  }

  public continueEndless(): void {
    this.isEndless = true;
    this.bossLootWindowSec = 0;
    this.victoryEmittedForBoss = false;
    // Restore 35% Hull integrity & full Energy Shield on entering Endless Escalation
    this.player.hp = Math.min(
      this.player.maxHp,
      Math.round(this.player.hp + this.player.maxHp * 0.35)
    );
    this.player.shield = this.player.maxShield;
    this.player.esDelayTimer = 0;
    this.wave += 1;
    this.setupWave(this.wave);
    this.running = true;
    this.paused = false;
    this.emitHudSnapshot();
  }

  public finishBossLootWindowEarly(): void {
    if (this.bossLootWindowSec > 0 && !this.victoryEmittedForBoss) {
      this.bossLootWindowSec = 0;
      this.victoryEmittedForBoss = true;
      this.paused = true;
      this.callbacks.onVictoryReady(this.getRunStats());
    }
  }

  public getRunStats(): RunStats {
    return {
      waveReached: this.wave,
      kills: this.kills,
      score: this.score,
      lootCollected: this.lootCollectedCount,
      peakBullets: this.peakBullets,
      overchargeEvents: this.overchargeEvents,
      bossesDefeated: this.bossesDefeated,
    };
  }

  private clearPools(): void {
    for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) this.playerBullets[i].active = false;
    for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) this.enemyBullets[i].active = false;
    for (let i = 0; i < PARTICLE_CAP; i += 1) this.particles[i].active = false;
    for (let i = 0; i < FLOATING_TEXT_CAP; i += 1) this.floatingTexts[i].active = false;
    this.activePlayerBulletCount = 0;
    this.activeEnemyBulletCount = 0;
  }

  private initClouds(): void {
    this.clouds = [];
    for (let i = 0; i < 18; i += 1) {
      this.clouds.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        rx: 75 + Math.random() * 145,
        ry: 28 + Math.random() * 52,
        speed: 10 + Math.random() * 24,
        alpha: 0.04 + Math.random() * 0.06,
        warm: i % 3 === 0,
      });
    }
  }

  private resize(): void {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(w * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(h * this.dpr));
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;

    // Fit 1280x720 wide arena with subtle breathing margin
    const scaleX = w / WORLD_W;
    const scaleY = h / WORLD_H;
    this.viewScale = Math.min(scaleX, scaleY);
    this.viewOffsetX = (w - WORLD_W * this.viewScale) * 0.5;
    this.viewOffsetY = (h - WORLD_H * this.viewScale) * 0.5;
  }

  private onKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      if (this.running && !this.paused) {
        e.preventDefault();
      }
    }
    this.heldKeys.add(code);
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.heldKeys.delete(e.code);
  }

  private onWindowBlur(): void {
    this.heldKeys.clear();
    this.moveTouch = null;
    this.aimTouch = null;
  }

  private onMouseMove(e: MouseEvent): void {
    if (this.usedTouchInput) return;
    const rect = this.canvas.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const wx = (localX - this.viewOffsetX) / this.viewScale;
    const wy = (localY - this.viewOffsetY) / this.viewScale;
    this.mouseWorldX = Math.max(0, Math.min(WORLD_W, wx));
    this.mouseWorldY = Math.max(0, Math.min(WORLD_H, wy));
    this.hasMouseMoved = true;
  }

  private onPointerDown(e: PointerEvent): void {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    if (!this.running || this.paused) return;

    e.preventDefault();
    this.usedTouchInput = true;
    this.hasMouseMoved = false;

    const rect = this.canvas.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const isLeftHalf = localX < rect.width * 0.5;

    if (isLeftHalf && !this.moveTouch) {
      this.moveTouch = {
        id: e.pointerId,
        originX: localX,
        originY: localY,
        currX: localX,
        currY: localY,
        dx: 0,
        dy: 0,
      };
    } else if (!isLeftHalf && !this.aimTouch) {
      this.aimTouch = {
        id: e.pointerId,
        originX: localX,
        originY: localY,
        currX: localX,
        currY: localY,
        angle: this.player.aimAngle,
        engaged: false,
      };
    } else if (!this.moveTouch) {
      this.moveTouch = {
        id: e.pointerId,
        originX: localX,
        originY: localY,
        currX: localX,
        currY: localY,
        dx: 0,
        dy: 0,
      };
    }
  }

  private onPointerMove(e: PointerEvent): void {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;

    const rect = this.canvas.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const maxRadius = 58;

    if (this.moveTouch && e.pointerId === this.moveTouch.id) {
      e.preventDefault();
      const rawDx = localX - this.moveTouch.originX;
      const rawDy = localY - this.moveTouch.originY;
      const dist = Math.hypot(rawDx, rawDy);
      const clampedDist = Math.min(maxRadius, dist);
      const scale = dist > 0.001 ? clampedDist / dist : 0;

      this.moveTouch.currX = this.moveTouch.originX + rawDx * scale;
      this.moveTouch.currY = this.moveTouch.originY + rawDy * scale;

      // Apply subtle 6px deadzone for crisp micro-dodging
      if (dist > 6) {
        const mag = Math.min(1, (dist - 6) / (maxRadius - 6));
        this.moveTouch.dx = (rawDx / dist) * mag;
        this.moveTouch.dy = (rawDy / dist) * mag;
      } else {
        this.moveTouch.dx = 0;
        this.moveTouch.dy = 0;
      }
      return;
    }

    if (this.aimTouch && e.pointerId === this.aimTouch.id) {
      e.preventDefault();
      const rawDx = localX - this.aimTouch.originX;
      const rawDy = localY - this.aimTouch.originY;
      const dist = Math.hypot(rawDx, rawDy);
      const clampedDist = Math.min(maxRadius, dist);
      const scale = dist > 0.001 ? clampedDist / dist : 0;

      this.aimTouch.currX = this.aimTouch.originX + rawDx * scale;
      this.aimTouch.currY = this.aimTouch.originY + rawDy * scale;

      if (dist > 10) {
        this.aimTouch.angle = Math.atan2(rawDy, rawDx);
        this.aimTouch.engaged = true;
      }
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (this.moveTouch && e.pointerId === this.moveTouch.id) {
      this.moveTouch = null;
    }
    if (this.aimTouch && e.pointerId === this.aimTouch.id) {
      this.aimTouch = null;
    }
  }

  private startLoop(): void {
    this.lastFrameTs = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastFrameTs) / 1000;
      this.lastFrameTs = now;
      const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);

      if (rawDt > 0.001) {
        const instFps = 1 / rawDt;
        this.fpsSmoothed = this.fpsSmoothed * 0.92 + Math.min(120, instFps) * 0.08;
      }

      if (this.running && !this.paused) {
        this.update(dt);
      } else {
        // Gentle cloud drift even while paused/title background
        this.updateClouds(dt * 0.35);
      }

      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private setupWave(waveNum: number): void {
    this.waveSpawnQueue = [];
    this.waveSpawnTimer = 0.4;
    this.waveClearDelay = 0;

    const isBossWave = waveNum % 5 === 0;
    const baseLevel = getEnemyLevel(waveNum, false, false);
    const bossLevel = getEnemyLevel(waveNum, false, true);

    if (isBossWave) {
      this.waveBannerText =
        waveNum === 5
          ? `Wave 5 · Baron von Whiskers (Lv ${bossLevel})`
          : `Wave ${waveNum} · Dreadnought Mk.${Math.floor(waveNum / 5)} (Lv ${bossLevel})`;
      this.waveBannerTimer = 2.8;
      soundEngine.playBossHorn();
      this.waveSpawnQueue.push({ kind: 'boss_zeppelin', delay: 0.9 });
      this.waveSpawnQueue.push({ kind: 'tabby_scout', delay: 3.0 });
      this.waveSpawnQueue.push({ kind: 'tabby_scout', delay: 0.6 });
    } else {
      this.waveBannerText = this.isEndless
        ? `Escalation Wave ${waveNum} · Lv ${baseLevel}`
        : `Wave ${waveNum} of 5 · Lv ${baseLevel}`;
      this.waveBannerTimer = 2.0;

      const baseCount = Math.min(18, 3 + waveNum * 2);
      for (let i = 0; i < baseCount; i += 1) {
        const r = Math.random();
        let kind: EnemyKind = 'tabby_scout';
        if (waveNum >= 2 && r > 0.68) kind = 'calico_bomber';
        if (waveNum >= 3 && r > 0.82) kind = 'siamese_sniper';
        const isElite = i === baseCount - 1 && waveNum >= 2;
        this.waveSpawnQueue.push({
          kind,
          delay: i === 0 ? 0.5 : Math.max(0.42, 1.15 - waveNum * 0.07),
          isElite,
        });
      }
    }
  }

  private spawnEnemy(kind: EnemyKind, isElite = false): void {
    const isBoss = kind === 'boss_zeppelin';
    const level = getEnemyLevel(this.wave, isElite, isBoss);

    // All enemies enter cleanly from the top edge of the wide arena
    let x = 150 + Math.random() * (WORLD_W - 300);
    let y = -44;
    let targetX = x;
    let targetY = 120 + Math.random() * 125;

    if (kind === 'calico_bomber') {
      targetY = 105 + Math.random() * 105;
    } else if (kind === 'siamese_sniper') {
      targetY = 78 + Math.random() * 75;
    } else if (isBoss) {
      x = WORLD_W * 0.5;
      y = -96;
      targetX = WORLD_W * 0.5;
      targetY = 146;
    }

    const hp = getCanonicalEnemyHp(kind, level, isElite);
    let radius = isElite ? 26 : 20;
    let scoreValue = isElite ? 350 : 120;
    let dropChance: number = isElite
      ? ENEMY_DROP_RATES.elite
      : ENEMY_DROP_RATES.tabby_scout;

    if (kind === 'calico_bomber') {
      radius = isElite ? 31 : 26;
      scoreValue = isElite ? 500 : 240;
      dropChance = isElite ? ENEMY_DROP_RATES.elite : ENEMY_DROP_RATES.calico_bomber;
    } else if (kind === 'siamese_sniper') {
      radius = isElite ? 25 : 20;
      scoreValue = isElite ? 450 : 210;
      dropChance = isElite ? ENEMY_DROP_RATES.elite : ENEMY_DROP_RATES.siamese_sniper;
    } else if (isBoss) {
      radius = 66;
      scoreValue = 2500;
      dropChance = ENEMY_DROP_RATES.boss_primary;
    }

    this.enemies.push({
      id: this.nextEnemyId++,
      kind,
      level,
      x,
      y,
      vx: 0,
      vy: 60,
      angle: Math.PI / 2,
      radius,
      hp,
      maxHp: hp,
      fireCooldown: isBoss ? 1.8 : 1.3 + Math.random() * 0.9,
      stateTimer: 0,
      telegraphTimer: 0,
      telegraphAngle: Math.PI / 2,
      hitFlash: 0,
      phase: 1,
      spiralAngle: Math.random() * Math.PI * 2,
      orbitDir: Math.random() < 0.5 ? 1 : -1,
      targetX,
      targetY,
      scoreValue,
      dropChance,
      isElite,
    });
  }

  private update(dt: number): void {
    this.totalTime += dt;
    this.spawnsThisFrame = 0;

    if (this.shakeMagnitude > 0) {
      this.shakeMagnitude = Math.max(0, this.shakeMagnitude - dt * 28);
    }
    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
      if (this.waveBannerTimer === 0) this.waveBannerText = null;
    }

    // Brief tactile hitstop on heavy impacts
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticles(dt * 0.35);
      return;
    }

    this.updateClouds(dt);
    this.updatePlayer(dt);
    this.updateWaveSpawner(dt);
    this.rebuildEnemySpatialGrid();
    this.updateEnemies(dt);
    this.updatePlayerBullets(dt);
    this.updateEnemyBullets(dt);
    this.updateLootDrops(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    // Boss physical loot collection grace window
    if (this.bossLootWindowSec > 0) {
      this.bossLootWindowSec = Math.max(0, this.bossLootWindowSec - dt);
      if (this.bossLootWindowSec === 0 && !this.victoryEmittedForBoss) {
        this.victoryEmittedForBoss = true;
        this.paused = true;
        this.callbacks.onVictoryReady(this.getRunStats());
      }
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }
  }

  private updateClouds(dt: number): void {
    // Scroll clouds top-to-bottom so the sky matches flying upward into incoming squadrons
    for (const c of this.clouds) {
      c.y += c.speed * 1.15 * dt;
      if (c.y - c.ry > WORLD_H + 20) {
        c.y = -c.ry - 20;
        c.x = Math.random() * WORLD_W;
      }
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const focus =
      this.touchFocusActive ||
      this.heldKeys.has('ShiftLeft') ||
      this.heldKeys.has('ShiftRight');

    let moveX = 0;
    let moveY = 0;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) moveY -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) moveY += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) moveX -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) moveX += 1;

    if (moveX !== 0 || moveY !== 0) {
      const len = Math.hypot(moveX, moveY);
      moveX /= len;
      moveY /= len;
    } else if (this.moveTouch) {
      // Analog left-thumb virtual stick vector (0..1 magnitude)
      moveX = this.moveTouch.dx;
      moveY = this.moveTouch.dy;
    }

    const speedMult =
      this.defenseProfile.moveSpeedMult * (p.ghostwingBoostTimer > 0 ? 1.12 : 1.0);
    const maxSpeed = (focus ? 148 : 335) * speedMult;
    const accel = 16;
    p.vx += (moveX * maxSpeed - p.vx) * Math.min(1, accel * dt);
    p.vy += (moveY * maxSpeed - p.vy) * Math.min(1, accel * dt);

    p.x = Math.max(24, Math.min(WORLD_W - 24, p.x + p.vx * dt));
    p.y = Math.max(24, Math.min(WORLD_H - 24, p.y + p.vy * dt));

    // Aim 360°: right touch stick -> mouse -> predictive target-leading auto-aim!
    let usingAutoAim = false;
    this.autoAimTargetId = -1;

    if (this.aimTouch && this.aimTouch.engaged) {
      p.aimAngle = this.aimTouch.angle;
    } else if (this.hasMouseMoved && !this.usedTouchInput) {
      p.aimAngle = Math.atan2(this.mouseWorldY - p.y, this.mouseWorldX - p.x);
    } else if (this.enemies.length > 0) {
      const nearest = this.findNearestEnemy(p.x, p.y);
      if (nearest) {
        usingAutoAim = true;
        this.autoAimTargetId = nearest.id;
        // Predict target intercept using primary projectile velocity so moving cats get hit reliably
        const leadSpeed = Math.max(360, this.castPlan?.blocks[0]?.speed ?? 650);
        const dist = Math.hypot(nearest.x - p.x, nearest.y - p.y);
        const travelTime = Math.min(0.6, dist / leadSpeed);
        const predX = nearest.x + nearest.vx * travelTime * 0.92;
        const predY = nearest.y + nearest.vy * travelTime * 0.92;
        const desired = Math.atan2(predY - p.y, predX - p.x);

        let diff = desired - p.aimAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.aimAngle += diff * Math.min(1, 28 * dt);
      }
    } else {
      // Face cleanly upward toward incoming top-edge airspace when sky is clear
      const desired = -Math.PI / 2;
      let diff = desired - p.aimAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.aimAngle += diff * Math.min(1, 8 * dt);
    }

    // Visual banking based on lateral strafe relative to heading
    const perpSpeed = -Math.sin(p.aimAngle) * p.vx + Math.cos(p.aimAngle) * p.vy;
    const targetBank = Math.max(-1, Math.min(1, perpSpeed / 260));
    p.bank += (targetBank - p.bank) * Math.min(1, 10 * dt);
    p.propAngle += dt * 42;
    p.scarfPhase += dt * (11 + Math.hypot(p.vx, p.vy) * 0.03);

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (p.shieldFlash > 0) p.shieldFlash = Math.max(0, p.shieldFlash - dt);
    if (p.evadeRingTimer > 0) p.evadeRingTimer = Math.max(0, p.evadeRingTimer - dt);
    if (p.aegisCooldown > 0) p.aegisCooldown = Math.max(0, p.aegisCooldown - dt);
    if (p.scarfCooldown > 0) p.scarfCooldown = Math.max(0, p.scarfCooldown - dt);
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
      } else if (this.defenseProfile.esRechargeRate > 0) {
        p.shield = Math.min(
          p.maxShield,
          p.shield + this.defenseProfile.esRechargeRate * dt
        );
      }
    }

    // Passive Hull regeneration (Pure Hull Veins & Dreadnought Rivets)
    if (this.defenseProfile.hullRegenPerSec > 0 && p.hp < p.maxHp && p.hp > 0) {
      p.hp = Math.min(p.maxHp, p.hp + this.defenseProfile.hullRegenPerSec * dt);
    }

    // Subtle propeller exhaust puffs
    if (Math.random() < dt * 20) {
      const tailX = p.x - Math.cos(p.aimAngle) * 18;
      const tailY = p.y - Math.sin(p.aimAngle) * 18;
      this.spawnParticle(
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

    // Auto-fire along 360° aim vector
    p.fireTimer -= dt;
    if (p.fireTimer <= 0 && this.castPlan && this.castPlan.blocks.length > 0) {
      const block = this.castPlan.blocks[p.castBlockCursor % this.castPlan.blocks.length];
      p.castBlockCursor = (p.castBlockCursor + 1) % this.castPlan.blocks.length;
      p.fireTimer = this.castPlan.fireInterval;

      const noseX = p.x + Math.cos(p.aimAngle) * 20;
      const noseY = p.y + Math.sin(p.aimAngle) * 20;
      const spreadScale = focus ? 0.55 : usingAutoAim ? 0.65 : 1.0;

      this.emitCastNode(block, noseX, noseY, p.aimAngle, spreadScale, -1);
      soundEngine.playShot(block.projectileType);
    }
  }

  /**
   * Emits a compiled CastNode into the fixed PlayerBullet pool.
   * Implements Overcharge Compression whenever pool or per-frame spawn budget is saturated
   * so extreme Noita trigger cascades hold 60fps while preserving full ARPG damage scaling.
   */
  private emitCastNode(
    node: CastNode,
    originX: number,
    originY: number,
    baseAngle: number,
    spreadScale: number,
    ignoreEnemyId: number
  ): void {
    if (node.depth > MAX_CHAIN_DEPTH) return;

    const requested = Math.max(1, node.count);
    const remainingBudget = Math.max(0, MAX_SPAWNS_PER_FRAME - this.spawnsThisFrame);
    const remainingPool = Math.max(0, PLAYER_BULLET_CAP - this.activePlayerBulletCount);
    const maxEmittable = Math.min(requested, remainingBudget, remainingPool);

    const overchargeBonus = this.castPlan?.overchargeBonus ?? 0.1;

    if (maxEmittable <= 0) {
      // Fold full overflow damage into an existing active player bullet near origin!
      this.overchargeEvents += 1;
      const foldedDamage = node.damage * requested * (1 + overchargeBonus);
      for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
        const b = this.playerBullets[i];
        if (b.active) {
          b.damage += Math.round(foldedDamage);
          b.overchargeLevel = Math.min(4, b.overchargeLevel + 1);
          break;
        }
      }
      return;
    }

    const compressed = maxEmittable < requested;
    const compressionRatio = compressed
      ? (requested / maxEmittable) * (1 + overchargeBonus)
      : 1;
    if (compressed) {
      this.overchargeEvents += 1;
    }

    const totalSpreadRad = ((node.spreadDeg * spreadScale) * Math.PI) / 180;

    for (let i = 0; i < maxEmittable; i += 1) {
      let angle = baseAngle;
      if (node.pattern === 'ring' && maxEmittable > 1) {
        angle = baseAngle + (i / maxEmittable) * Math.PI * 2;
      } else if (maxEmittable > 1) {
        const fanSpan = Math.max(totalSpreadRad, 0.16 * Math.min(maxEmittable - 1, 4));
        const t = i / (maxEmittable - 1) - 0.5;
        angle = baseAngle + t * fanSpan;
      } else if (totalSpreadRad > 0) {
        angle = baseAngle + (Math.random() - 0.5) * totalSpreadRad;
      }

      const slot = this.acquirePlayerBullet();
      if (!slot) break;

      this.spawnsThisFrame += 1;
      slot.active = true;
      slot.x = originX;
      slot.y = originY;
      slot.angle = angle;
      slot.speed = node.speed;
      slot.vx = Math.cos(angle) * node.speed;
      slot.vy = Math.sin(angle) * node.speed;
      slot.radius = compressed ? node.radius * 1.25 : node.radius;
      slot.damage = Math.max(2, Math.round(node.damage * compressionRatio));
      slot.pierce = node.pierce;
      slot.bounces = node.bounces;
      slot.homing = node.homing;
      slot.lifetime = node.lifetime;
      slot.age = 0;
      slot.explosionRadius = node.explosionRadius;
      slot.projectileType = node.projectileType;
      slot.depth = node.depth;
      slot.overchargeLevel = compressed ? 1 : 0;
      slot.triggers = node.triggers;
      slot.timerFired = false;
      slot.lastHitEnemyId = ignoreEnemyId;
    }

    if (this.activePlayerBulletCount > this.peakBullets) {
      this.peakBullets = this.activePlayerBulletCount;
    }
  }

  private acquirePlayerBullet(): PlayerBullet | null {
    for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
      if (!this.playerBullets[i].active) {
        this.activePlayerBulletCount += 1;
        return this.playerBullets[i];
      }
    }
    return null;
  }

  private releasePlayerBullet(b: PlayerBullet): void {
    if (b.active) {
      b.active = false;
      this.activePlayerBulletCount = Math.max(0, this.activePlayerBulletCount - 1);
    }
  }

  private spawnEnemyBullet(
    x: number,
    y: number,
    angle: number,
    speed: number,
    radius: number,
    style: EnemyBulletStyle,
    attack: { damage: number; accuracy: number; isHeavy: boolean; isBoss: boolean },
    lifetime = 6.5
  ): void {
    for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
      const b = this.enemyBullets[i];
      if (!b.active) {
        b.active = true;
        b.x = x;
        b.y = y;
        b.angle = angle;
        b.vx = Math.cos(angle) * speed;
        b.vy = Math.sin(angle) * speed;
        b.radius = radius;
        b.style = style;
        b.damage = attack.damage;
        b.accuracy = attack.accuracy;
        b.isHeavy = attack.isHeavy;
        b.isBoss = attack.isBoss;
        b.lifetime = lifetime;
        this.activeEnemyBulletCount += 1;
        return;
      }
    }
  }

  private updateWaveSpawner(dt: number): void {
    if (this.waveSpawnQueue.length > 0) {
      this.waveSpawnTimer -= dt;
      if (this.waveSpawnTimer <= 0) {
        const next = this.waveSpawnQueue.shift()!;
        this.spawnEnemy(next.kind, next.isElite);
        this.waveSpawnTimer = this.waveSpawnQueue[0]?.delay ?? 0;
      }
      return;
    }

    // Check if wave is cleared (and not waiting on boss spoils window)
    if (this.enemies.length === 0 && this.bossLootWindowSec <= 0) {
      this.waveClearDelay += dt;
      if (this.waveClearDelay >= 2.0) {
        this.waveClearDelay = 0;
        this.wave += 1;
        this.setupWave(this.wave);
      }
    }
  }

  private rebuildEnemySpatialGrid(): void {
    for (let i = 0; i < this.enemyGrid.length; i += 1) {
      this.enemyGrid[i].length = 0;
    }

    for (const e of this.enemies) {
      const minCol = Math.max(0, Math.floor((e.x - e.radius) / CELL_SIZE));
      const maxCol = Math.min(GRID_COLS - 1, Math.floor((e.x + e.radius) / CELL_SIZE));
      const minRow = Math.max(0, Math.floor((e.y - e.radius) / CELL_SIZE));
      const maxRow = Math.min(GRID_ROWS - 1, Math.floor((e.y + e.radius) / CELL_SIZE));

      for (let r = minRow; r <= maxRow; r += 1) {
        const rowOff = r * GRID_COLS;
        for (let c = minCol; c <= maxCol; c += 1) {
          this.enemyGrid[rowOff + c].push(e);
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const p = this.player;

    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i];
      e.stateTimer += dt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      const dxToP = p.x - e.x;
      const dyToP = p.y - e.y;
      const angleToP = Math.atan2(dyToP, dxToP);
      const distToP = Math.hypot(dxToP, dyToP) || 1;

      if (e.kind === 'tabby_scout') {
        // Predictable top-entry descent into a calm horizontal sine patrol lane
        const desiredX = Math.max(
          70,
          Math.min(
            WORLD_W - 70,
            e.targetX + Math.sin(e.stateTimer * 1.05 * e.orbitDir) * 135
          )
        );
        const desiredY = e.targetY + Math.sin(e.stateTimer * 0.7) * 18;
        const nextVx = (desiredX - e.x) * 2.2;
        const nextVy = (desiredY - e.y) * 2.4;
        const maxSpd = 128;
        const mag = Math.hypot(nextVx, nextVy);
        if (mag > maxSpd) {
          e.vx = (nextVx / mag) * maxSpd;
          e.vy = (nextVy / mag) * maxSpd;
        } else {
          e.vx = nextVx;
          e.vy = nextVy;
        }
        e.x = Math.max(40, Math.min(WORLD_W - 40, e.x + e.vx * dt));
        e.y = Math.min(WORLD_H * 0.55, e.y + e.vy * dt);
        e.angle = angleToP;

        if (e.y > 28) {
          e.fireCooldown -= dt;
          if (e.fireCooldown <= 0.35 && e.telegraphTimer === 0) {
            e.telegraphTimer = 0.35;
            e.telegraphAngle = angleToP;
          }
          if (e.telegraphTimer > 0) {
            e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
          }
          if (e.fireCooldown <= 0) {
            // First enemy type: 1 basic aimed projectile with calmer cooldown
            e.fireCooldown = Math.max(1.85, 2.9 - this.wave * 0.09);
            e.telegraphTimer = 0;
            const base = angleToP;
            const spd = 165 + e.level * 7;
            const atk = getScaledEnemyAttack('tabby_pellet', e.level);
            this.spawnEnemyBullet(
              e.x + Math.cos(base) * 18,
              e.y + Math.sin(base) * 18,
              base,
              spd,
              5.2,
              'crimson_orb',
              atk
            );
          }
        }
      } else if (e.kind === 'calico_bomber') {
        // Steady top-entry descent then predictable side-to-side bomber patrol
        const dy = e.targetY - e.y;
        e.vy = Math.abs(dy) > 4 ? Math.max(-75, Math.min(85, dy * 2.0)) : 0;
        const cruiseSpeed = 68;
        if (Math.abs(dy) < 28) {
          e.vx = e.orbitDir * cruiseSpeed;
          if (e.x < 110) e.orbitDir = 1;
          if (e.x > WORLD_W - 110) e.orbitDir = -1;
        } else {
          e.vx *= 0.92;
        }
        e.x = Math.max(60, Math.min(WORLD_W - 60, e.x + e.vx * dt));
        e.y += e.vy * dt;
        e.angle = Math.PI / 2;

        if (e.y > 36) {
          e.fireCooldown -= dt;
          if (e.fireCooldown <= 0) {
            // Second enemy type: crisp double projectile salvo with longer cooldown
            e.fireCooldown = Math.max(1.75, 2.75 - this.wave * 0.08);
            const base = angleToP;
            const spd = 155 + e.level * 6;
            const atk = getScaledEnemyAttack('calico_bomb', e.level);
            const perpX = -Math.sin(base) * 13;
            const perpY = Math.cos(base) * 13;
            this.spawnEnemyBullet(
              e.x + perpX,
              e.y + perpY,
              base - 0.07,
              spd,
              5.8,
              'amber_yarn',
              atk
            );
            this.spawnEnemyBullet(
              e.x - perpX,
              e.y - perpY,
              base + 0.07,
              spd,
              5.8,
              'amber_yarn',
              atk
            );
          }
        }
      } else if (e.kind === 'siamese_sniper') {
        // Enters from top to a fixed upper perch, stays steady while aiming, then shifts lane
        if (e.telegraphTimer > 0) {
          e.vx *= 0.85;
          e.vy *= 0.85;
        } else {
          const dx = e.targetX - e.x;
          const dy = e.targetY - e.y;
          e.vx = Math.max(-110, Math.min(110, dx * 2.1));
          e.vy = Math.max(-110, Math.min(110, dy * 2.1));
        }
        e.x = Math.max(56, Math.min(WORLD_W - 56, e.x + e.vx * dt));
        e.y = Math.min(WORLD_H * 0.42, e.y + e.vy * dt);
        e.angle = e.telegraphTimer > 0 ? e.telegraphAngle : angleToP;

        if (e.y > 32) {
          e.fireCooldown -= dt;
          if (e.fireCooldown <= 0.72 && e.telegraphTimer === 0) {
            e.telegraphTimer = 0.72;
            e.telegraphAngle = angleToP;
          }
          if (e.telegraphTimer > 0) {
            e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
          }
          if (e.fireCooldown <= 0) {
            e.fireCooldown = Math.max(2.4, 3.35 - this.wave * 0.07);
            const base = e.telegraphAngle;
            e.telegraphTimer = 0;
            // High-velocity precision sniper needle (respect the 0.72s sightline!)
            const spd = 490 + e.level * 12;
            const atk = getScaledEnemyAttack('siamese_needle', e.level);
            if (e.isElite) {
              for (const off of [-0.075, 0.075]) {
                this.spawnEnemyBullet(
                  e.x + Math.cos(base) * 20,
                  e.y + Math.sin(base) * 20,
                  base + off,
                  spd,
                  4.6,
                  'magenta_needle',
                  atk
                );
              }
            } else {
              this.spawnEnemyBullet(
                e.x + Math.cos(base) * 20,
                e.y + Math.sin(base) * 20,
                base,
                spd,
                4.6,
                'magenta_needle',
                atk
              );
            }
            // Predictable lane shift after firing
            e.targetX = 140 + Math.random() * (WORLD_W - 280);
          }
        }
      } else if (e.kind === 'boss_zeppelin') {
        this.updateBossZeppelin(e, dt, angleToP);
      }

      // Check direct collision with Barnaby's tiny cockpit hitbox
      if (p.invulnTimer <= 0) {
        const hitDist = e.radius * 0.78 + 4.2;
        if (dxToP * dxToP + dyToP * dyToP < hitDist * hitDist) {
          const ramAtk = getScaledEnemyAttack('body_collision', e.level);
          this.damagePlayer(
            ramAtk.damage,
            ramAtk.accuracy,
            ramAtk.isHeavy,
            e.kind === 'boss_zeppelin'
          );
        }
      }
    }
  }

  private updateBossZeppelin(e: EnemyUnit, dt: number, angleToP: number): void {
    const hpRatio = e.hp / e.maxHp;
    const nextPhase: 1 | 2 | 3 = hpRatio <= 0.34 ? 3 : hpRatio <= 0.67 ? 2 : 1;

    if (nextPhase !== e.phase) {
      e.phase = nextPhase;
      soundEngine.playBossHorn();
      this.shakeMagnitude = 9;
      this.spawnFloatingText(e.x, e.y + 72, `Phase ${e.phase}!`, '#F5B041', 1.3);
      // Brief bullet clear near player on phase shift for fair cadence
      this.clearEnemyBulletsNear(this.player.x, this.player.y, 180);
      if (e.phase === 2) {
        this.spawnEnemy('tabby_scout', false);
        this.spawnEnemy('tabby_scout', false);
      }
    }

    // Majestic predictable top-sky horizontal patrol facing downward toward Barnaby
    const desiredX = WORLD_W * 0.5 + Math.sin(e.stateTimer * 0.52) * 300;
    const desiredY = 146 + Math.sin(e.stateTimer * 1.04) * 22;
    const prevX = e.x;
    const prevY = e.y;
    e.x += (desiredX - e.x) * Math.min(1, 1.8 * dt);
    e.y += (desiredY - e.y) * Math.min(1, 1.8 * dt);
    e.vx = (e.x - prevX) / Math.max(0.001, dt);
    e.vy = (e.y - prevY) / Math.max(0.001, dt);
    e.angle = Math.PI / 2 + Math.cos(e.stateTimer * 0.52) * 0.08;

    if (e.y < 60) return;

    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0) {
      const spreadAtk = getScaledEnemyAttack('boss_spread', e.level);
      const heavyAtk = getScaledEnemyAttack('boss_heavy', e.level);

      if (e.phase === 1) {
        // Sweeping 5-shot heavy diamond arc from lower prow
        e.fireCooldown = 1.05;
        e.spiralAngle += 0.28;
        const fan = 5;
        for (let k = 0; k < fan; k += 1) {
          const offset = (k / (fan - 1) - 0.5) * 1.15;
          this.spawnEnemyBullet(
            e.x,
            e.y + 42,
            angleToP + offset + Math.sin(e.spiralAngle) * 0.14,
            175,
            5.8,
            'boss_diamond',
            heavyAtk
          );
        }
      } else if (e.phase === 2) {
        // Rotating 6-spoke ring + 1 aimed heavy prow shot
        e.fireCooldown = 0.82;
        e.spiralAngle += 0.28;
        const spokes = 6;
        for (let s = 0; s < spokes; s += 1) {
          const a = e.spiralAngle + (s / spokes) * Math.PI * 2;
          this.spawnEnemyBullet(e.x, e.y + 10, a, 165, 5.5, 'amber_yarn', spreadAtk);
        }
        this.spawnEnemyBullet(e.x, e.y + 34, angleToP, 260, 5.4, 'crimson_orb', heavyAtk);
      } else {
        // Phase 3: Alternating 8-spoke curtain
        e.fireCooldown = 0.68;
        e.spiralAngle += 0.34;
        const spokes = 8;
        for (let s = 0; s < spokes; s += 1) {
          const a =
            (s % 2 === 0 ? e.spiralAngle : -e.spiralAngle) +
            (s / spokes) * Math.PI * 2;
          const isHeavyShot = s % 2 === 0;
          const style: EnemyBulletStyle = isHeavyShot ? 'boss_diamond' : 'magenta_needle';
          const spd = isHeavyShot ? 175 : 235;
          this.spawnEnemyBullet(
            e.x,
            e.y + 12,
            a,
            spd,
            5.2,
            style,
            isHeavyShot ? heavyAtk : spreadAtk
          );
        }
      }
    }
  }

  private updatePlayerBullets(dt: number): void {
    for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
      const b = this.playerBullets[i];
      if (!b.active) continue;

      b.age += dt;
      if (b.age >= b.lifetime) {
        this.releasePlayerBullet(b);
        continue;
      }

      // Check 0.45s Fuse Timer triggers!
      if (!b.timerFired && b.triggers.length > 0) {
        for (const trig of b.triggers) {
          if (trig.event === 'onTimer' && b.age >= trig.delay) {
            b.timerFired = true;
            this.fireTriggerPayload(trig, b.x, b.y, b.angle, -1);
            this.spawnExplosionParticles(b.x, b.y, '#F5B041', 7);
          }
        }
      }

      // Smooth homing toward nearest cat aircraft
      if (b.homing > 0 && this.enemies.length > 0) {
        const target = this.findNearestEnemy(b.x, b.y, b.lastHitEnemyId);
        if (target) {
          const desired = Math.atan2(target.y - b.y, target.x - b.x);
          let diff = desired - b.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const maxTurn = b.homing * dt;
          b.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));
          b.vx = Math.cos(b.angle) * b.speed;
          b.vy = Math.sin(b.angle) * b.speed;
        }
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Arena wall bounce or cull
      if (b.x < 4 || b.x > WORLD_W - 4) {
        if (b.bounces > 0) {
          b.bounces -= 1;
          b.vx = -b.vx;
          b.x = Math.max(5, Math.min(WORLD_W - 5, b.x));
          b.angle = Math.atan2(b.vy, b.vx);
          this.spawnExplosionParticles(b.x, b.y, '#FDE68A', 4);
        } else {
          this.releasePlayerBullet(b);
          continue;
        }
      }
      if (b.y < 4 || b.y > WORLD_H - 4) {
        if (b.bounces > 0) {
          b.bounces -= 1;
          b.vy = -b.vy;
          b.y = Math.max(5, Math.min(WORLD_H - 5, b.y));
          b.angle = Math.atan2(b.vy, b.vx);
          this.spawnExplosionParticles(b.x, b.y, '#FDE68A', 4);
        } else {
          this.releasePlayerBullet(b);
          continue;
        }
      }

      // Spatial hash collision lookup ($O(1)$ cell lookup!)
      const col = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(b.x / CELL_SIZE)));
      const row = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(b.y / CELL_SIZE)));
      const cell = this.enemyGrid[row * GRID_COLS + col];

      let consumed = false;
      for (let c = 0; c < cell.length; c += 1) {
        const e = cell[c];
        if (e.hp <= 0 || e.id === b.lastHitEnemyId) continue;

        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const rr = b.radius + e.radius;
        if (dx * dx + dy * dy <= rr * rr) {
          b.lastHitEnemyId = e.id;
          this.applyBulletHit(b, e);

          if (b.pierce > 0) {
            b.pierce -= 1;
          } else {
            consumed = true;
            break;
          }
        }
      }

      if (consumed) {
        this.releasePlayerBullet(b);
      }
    }
  }

  private applyBulletHit(b: PlayerBullet, e: EnemyUnit): void {
    e.hp -= b.damage;
    e.hitFlash = 0.08;
    soundEngine.playHit();

    this.spawnExplosionParticles(
      b.x,
      b.y,
      b.overchargeLevel > 0 ? '#34D399' : '#FCD34D',
      b.overchargeLevel > 0 ? 7 : 4
    );

    // Optional splash radius (Flak Canister / Incendiary Flare)
    if (b.explosionRadius > 0) {
      const splashR2 = b.explosionRadius * b.explosionRadius;
      const splashDmg = Math.round(b.damage * 0.55);
      for (const other of this.enemies) {
        if (other.id === e.id || other.hp <= 0) continue;
        const dx = other.x - b.x;
        const dy = other.y - b.y;
        if (dx * dx + dy * dy <= splashR2) {
          other.hp -= splashDmg;
          other.hitFlash = 0.07;
          if (other.hp <= 0) {
            this.handleEnemyDeath(other);
          }
        }
      }
      this.spawnExplosionParticles(b.x, b.y, '#FB923C', 10);
    }

    // Fire On-Hit triggers!
    if (b.triggers.length > 0) {
      for (const trig of b.triggers) {
        if (trig.event === 'onHit') {
          this.fireTriggerPayload(trig, b.x, b.y, b.angle, e.id);
        }
      }
    }

    // Check Kill + On-Kill triggers!
    if (e.hp <= 0) {
      if (b.triggers.length > 0) {
        for (const trig of b.triggers) {
          if (trig.event === 'onKill') {
            const nextTarget = this.findNearestEnemy(e.x, e.y, e.id);
            const aim = nextTarget
              ? Math.atan2(nextTarget.y - e.y, nextTarget.x - e.x)
              : b.angle;
            this.fireTriggerPayload(trig, e.x, e.y, aim, e.id);
          }
        }
      }
      this.handleEnemyDeath(e);
    }
  }

  private fireTriggerPayload(
    trig: TriggerBinding,
    x: number,
    y: number,
    angle: number,
    ignoreEnemyId: number
  ): void {
    this.emitCastNode(trig.payload, x, y, angle, 1.0, ignoreEnemyId);
    soundEngine.playTriggerCascade(trig.payload.depth);
  }

  private handleEnemyDeath(e: EnemyUnit): void {
    const idx = this.enemies.findIndex((u) => u.id === e.id);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);

    this.kills += 1;
    this.score += e.scoreValue;

    // Clockwork Siphon relic: 25% chance on kill to restore 3% Max ES (min 3) + 1 Hull HP (0.35s throttle)
    if (
      this.defenseProfile.hasClockworkSiphon &&
      this.player.siphonThrottleTimer <= 0 &&
      Math.random() < 0.25
    ) {
      this.player.siphonThrottleTimer = 0.35;
      if (this.player.maxShield > 0 && this.player.shield < this.player.maxShield) {
        const esGain = Math.max(3, Math.round(this.player.maxShield * 0.03));
        this.player.shield = Math.min(this.player.maxShield, this.player.shield + esGain);
      }
      if (this.player.hp < this.player.maxHp) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
      }
      this.spawnExplosionParticles(this.player.x, this.player.y, '#38BDF8', 5);
    }

    const isBoss = e.kind === 'boss_zeppelin';
    soundEngine.playEnemyExplode(isBoss);
    this.spawnExplosionParticles(
      e.x,
      e.y,
      isBoss ? '#F5B041' : '#FB7185',
      isBoss ? 48 : e.isElite ? 24 : 14
    );

    if (isBoss) {
      this.hitstopTimer = 0.065;
      this.shakeMagnitude = 14;
      this.bossesDefeated += 1;
      // Clear remaining enemy bullets on boss destruction for celebratory spoils scoop!
      this.clearEnemyBulletsNear(WORLD_W * 0.5, WORLD_H * 0.5, 2000);
      this.spawnFloatingText(e.x, e.y - 24, 'DREADNOUGHT DOWN!', '#34D399', 1.45);

      // Tightened Boss Spoils:
      //  - 1 guaranteed high-iLvl primary drop (itemLevel = boss.level, 74% Ace/Legendary!)
      //  - 35% chance for a 2nd bonus drop from a different gear category
      //  - Independent 8% Boss-only chase roll for a timeless Legendary Defensive Relic
      const primaryRoll = Math.random();
      const primaryKind: 'weapon' | 'module' | 'cube' =
        primaryRoll < 0.3 ? 'weapon' : primaryRoll < 0.68 ? 'module' : 'cube';
      this.spawnPhysicalLoot(e.x - 28, e.y + 14, primaryKind, e.level, 'boss');

      if (Math.random() < ENEMY_DROP_RATES.boss_bonus) {
        const altKinds = (['weapon', 'module', 'cube'] as const).filter(
          (k) => k !== primaryKind
        );
        const bonusKind = altKinds[Math.floor(Math.random() * altKinds.length)];
        this.spawnPhysicalLoot(e.x + 36, e.y + 22, bonusKind, e.level, 'boss_bonus');
      }

      if (Math.random() < BOSS_RELIC_DROP_CHANCE) {
        this.spawnPhysicalLoot(e.x, e.y + 56, 'relic', e.level, 'boss');
      }

      // Give the player an 8-second physical collection window to fly & scoop the boss's drops!
      this.bossLootWindowSec = 8.0;
      this.victoryEmittedForBoss = false;
      this.waveBannerText = 'Zeppelin Down — Fly to Collect Spoils!';
      this.waveBannerTimer = 4.0;
      return;
    }

    if (e.isElite) {
      this.hitstopTimer = 0.038;
      this.shakeMagnitude = 6.5;
      if (Math.random() < e.dropChance) {
        const roll = Math.random();
        if (roll < 0.4) {
          this.spawnPhysicalLoot(e.x, e.y, 'cube', e.level, 'elite');
        } else if (roll < 0.6) {
          this.spawnPhysicalLoot(e.x, e.y, 'weapon', e.level, 'elite');
        } else {
          this.spawnPhysicalLoot(e.x, e.y, 'module', e.level, 'elite');
        }
      }
      return;
    }

    // Standard cat drop roll (scarce physical drops on field — no vacuum!)
    // Strictly inherits itemLevel = enemy.level and rolls on the lower-quality regular table.
    if (Math.random() < e.dropChance) {
      const roll = Math.random();
      if (roll < 0.12) {
        this.spawnPhysicalLoot(e.x, e.y, 'weapon', e.level, 'regular');
      } else if (roll < 0.54) {
        this.spawnPhysicalLoot(e.x, e.y, 'cube', e.level, 'regular');
      } else {
        this.spawnPhysicalLoot(e.x, e.y, 'module', e.level, 'regular');
      }
    }
  }

  private spawnPhysicalLoot(
    x: number,
    y: number,
    kind: 'weapon' | 'module' | 'cube' | 'relic',
    itemLevel: number,
    source: RarityRollSource,
    minRarity?: Rarity
  ): void {
    const cx = Math.max(52, Math.min(WORLD_W - 52, x));
    const cy = Math.max(52, Math.min(WORLD_H - 52, y));
    const driftAngle = Math.random() * Math.PI * 2;
    const driftSpeed = 10 + Math.random() * 8;

    if (kind === 'weapon') {
      const weapon = rollWeaponDrop(itemLevel, source, minRarity);
      this.lootDrops.push({
        id: this.nextLootId++,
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
      const cube = rollPowerCubeDrop(itemLevel, source, minRarity);
      this.lootDrops.push({
        id: this.nextLootId++,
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
      const relic = rollRelicDrop(this.ownedRelicIds);
      this.lootDrops.push({
        id: this.nextLootId++,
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
      const module = rollModuleDrop(itemLevel, source, minRarity);
      this.lootDrops.push({
        id: this.nextLootId++,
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
    const p = this.player;
    const playerHitR = 4.2;

    for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
      const b = this.enemyBullets[i];
      if (!b.active) continue;

      b.lifetime -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (
        b.lifetime <= 0 ||
        b.x < -30 ||
        b.x > WORLD_W + 30 ||
        b.y < -30 ||
        b.y > WORLD_H + 30
      ) {
        b.active = false;
        this.activeEnemyBulletCount = Math.max(0, this.activeEnemyBulletCount - 1);
        continue;
      }

      if (p.invulnTimer <= 0) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const rr = b.radius * 0.72 + playerHitR;
        if (dx * dx + dy * dy <= rr * rr) {
          b.active = false;
          this.activeEnemyBulletCount = Math.max(0, this.activeEnemyBulletCount - 1);
          this.damagePlayer(b.damage, b.accuracy, b.isHeavy, b.isBoss);
        }
      }
    }
  }

  private handleOnEvadeRelics(): void {
    const p = this.player;
    if (this.defenseProfile.hasGhostwingBurst) {
      p.ghostwingBoostTimer = 1.6;
    }
    if (this.defenseProfile.hasAetherDynamo && p.maxShield > 0) {
      p.esDelayTimer = 0;
    }
  }

  private damagePlayer(
    rawDamage: number,
    enemyAccuracy: number,
    isHeavy: boolean,
    isBoss: boolean
  ): void {
    const p = this.player;
    const prof = this.defenseProfile;

    // [1] Ace's Silk Scarf Auto-Evade (25s cooldown)
    if (prof.hasSilkScarf && p.scarfCooldown <= 0) {
      p.scarfCooldown = SILK_SCARF_COOLDOWN_SEC;
      p.evadeRingTimer = 0.42;
      soundEngine.playEvade();
      this.spawnFloatingText(p.x, p.y - 22, 'SCARF EVADE', '#34D399', 1.05);
      this.spawnExplosionParticles(p.x, p.y, '#34D399', 10);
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
        p.evadeRingTimer = 0.34;
        soundEngine.playEvade();
        this.spawnFloatingText(p.x, p.y - 20, 'EVADE', '#34D399', 0.95);
        this.spawnExplosionParticles(p.x, p.y, '#6EE7B7', 7);
        this.handleOnEvadeRelics();
        return;
      }
    }

    // [3] PoE Armor Mitigation (hit-size sensitive, strictly < 100%) + Flat/Heavy reductions
    const postArmorDmg = computePostArmorDamage(prof, rawDamage, isHeavy, isBoss);

    // Any landed hit resets the Energy Shield recharge delay timer
    p.esDelayTimer = prof.esRechargeDelay;

    let remainingDmg = postArmorDmg;

    // [4] Energy Shield Buffer Absorb
    if (p.shield > 0) {
      const prevShield = p.shield;
      const absorbed = Math.min(prevShield, remainingDmg);
      p.shield = Math.max(0, prevShield - absorbed);
      remainingDmg -= absorbed;
      p.shieldFlash = 0.24;

      const shieldBroke = prevShield > 0 && p.shield <= 0;
      soundEngine.playShieldAbsorb(shieldBroke);
      this.spawnExplosionParticles(p.x, p.y, '#38BDF8', shieldBroke ? 16 : 9);

      // Brass Aegis Fuse: block all overflow damage on shield break + 1.0s safety pulse (14s CD)
      if (shieldBroke && prof.hasAegisFuse && p.aegisCooldown <= 0) {
        p.aegisCooldown = AEGIS_FUSE_COOLDOWN_SEC;
        p.invulnTimer = 1.0;
        this.shakeMagnitude = 7;
        this.clearEnemyBulletsNear(p.x, p.y, 130);
        this.spawnFloatingText(p.x, p.y - 24, 'AEGIS FUSE!', '#38BDF8', 1.15);
        return;
      }

      // If shield absorbed the entire hit cleanly, give brief graze i-frame & cobalt readout
      if (remainingDmg <= 0) {
        p.invulnTimer = 0.35;
        this.shakeMagnitude = Math.max(this.shakeMagnitude, 4.5);
        this.spawnFloatingText(
          p.x,
          p.y - 18,
          `-${Math.round(absorbed)} ES`,
          '#38BDF8',
          0.95
        );
        return;
      }
    }

    // [5] Hull HP Loss + tactile impact juice
    const hullLoss = Math.max(1, Math.round(remainingDmg));
    p.hp = Math.max(0, p.hp - hullLoss);
    p.invulnTimer = 0.55;
    p.hitFlash = 0.24;
    this.hitstopTimer = hullLoss >= 25 ? 0.05 : 0.028;
    this.shakeMagnitude = Math.min(13, 5 + hullLoss * 0.22);
    soundEngine.playPlayerHit();
    this.spawnExplosionParticles(p.x, p.y, '#FB3640', 14);
    this.spawnFloatingText(p.x, p.y - 20, `-${hullLoss}`, '#FB7185', 1.05);
    this.clearEnemyBulletsNear(p.x, p.y, 85);

    if (p.hp <= 0) {
      this.running = false;
      this.paused = true;
      this.emitHudSnapshot();
      this.callbacks.onGameOver(this.getRunStats());
    }
  }

  private clearEnemyBulletsNear(cx: number, cy: number, radius: number): void {
    const r2 = radius * radius;
    for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
      const b = this.enemyBullets[i];
      if (!b.active) continue;
      const dx = b.x - cx;
      const dy = b.y - cy;
      if (dx * dx + dy * dy <= r2) {
        b.active = false;
        this.activeEnemyBulletCount = Math.max(0, this.activeEnemyBulletCount - 1);
        this.spawnParticle(b.x, b.y, 0, 0, 3, 0.22, '#FDA4AF', 0.9);
      }
    }
  }

  /**
   * Strictly physical loot collection — NO wave-clear or map-wide vacuum.
   * Players must fly through fire lanes within 42px (or +35% with Ace's Silk Scarf) before drops expire.
   */
  private updateLootDrops(dt: number): void {
    const p = this.player;
    const pickupRadius = 42 * this.defenseProfile.pickupRadiusMult;
    const pickupR2 = pickupRadius * pickupRadius;

    for (let i = this.lootDrops.length - 1; i >= 0; i -= 1) {
      const drop = this.lootDrops[i];
      drop.age += dt;
      if (drop.age >= drop.maxAge) {
        this.lootDrops.splice(i, 1);
        continue;
      }

      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      if (drop.x < 34 || drop.x > WORLD_W - 34) drop.vx = -drop.vx;
      if (drop.y < 34 || drop.y > WORLD_H - 34) drop.vy = -drop.vy;

      const dx = p.x - drop.x;
      const dy = p.y - drop.y;
      if (dx * dx + dy * dy <= pickupR2) {
        this.lootDrops.splice(i, 1);
        this.lootCollectedCount += 1;
        this.score +=
          drop.kind === 'relic' ? 250 : drop.kind === 'weapon' ? 150 : 65;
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
        this.spawnFloatingText(
          drop.x,
          drop.y - 12,
          `${prefix}${drop.label}${levelSuffix}`,
          meta.hex,
          drop.kind === 'weapon' || drop.kind === 'relic' ? 1.15 : 1.0
        );
        this.spawnExplosionParticles(drop.x, drop.y, meta.hex, 12);

        if (drop.kind === 'weapon' && drop.weapon) {
          this.callbacks.onLootCollected({ kind: 'weapon', weapon: drop.weapon });
        } else if (drop.kind === 'module' && drop.module) {
          this.callbacks.onLootCollected({ kind: 'module', module: drop.module });
        } else if (drop.kind === 'cube' && drop.cube) {
          this.callbacks.onLootCollected({ kind: 'cube', cube: drop.cube });
        } else if (drop.kind === 'relic' && drop.relic) {
          this.ownedRelicIds.add(drop.relic.relicId);
          this.callbacks.onLootCollected({ kind: 'relic', relic: drop.relic });
        }
      }
    }
  }

  private findNearestEnemy(x: number, y: number, excludeId = -1): EnemyUnit | null {
    let best: EnemyUnit | null = null;
    let bestD2 = Infinity;
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.id === excludeId) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxAge: number,
    color: string,
    drag = 0.93
  ): void {
    for (let i = 0; i < PARTICLE_CAP; i += 1) {
      const pt = this.particles[i];
      if (!pt.active) {
        pt.active = true;
        pt.x = x;
        pt.y = y;
        pt.vx = vx;
        pt.vy = vy;
        pt.size = size;
        pt.age = 0;
        pt.maxAge = maxAge;
        pt.color = color;
        pt.drag = drag;
        return;
      }
    }
  }

  private spawnExplosionParticles(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 55 + Math.random() * 210;
      this.spawnParticle(
        x,
        y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        2.2 + Math.random() * 3.4,
        0.24 + Math.random() * 0.34,
        color,
        0.92
      );
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1
  ): void {
    for (let i = 0; i < FLOATING_TEXT_CAP; i += 1) {
      const ft = this.floatingTexts[i];
      if (!ft.active) {
        ft.active = true;
        ft.x = Math.max(90, Math.min(WORLD_W - 90, x));
        ft.y = Math.max(40, Math.min(WORLD_H - 40, y));
        ft.vy = -34;
        ft.text = text;
        ft.color = color;
        ft.age = 0;
        ft.maxAge = 1.25;
        ft.scale = scale;
        return;
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < PARTICLE_CAP; i += 1) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      pt.age += dt;
      if (pt.age >= pt.maxAge) {
        pt.active = false;
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      const damp = Math.pow(pt.drag, dt * 60);
      pt.vx *= damp;
      pt.vy *= damp;
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = 0; i < FLOATING_TEXT_CAP; i += 1) {
      const ft = this.floatingTexts[i];
      if (!ft.active) continue;
      ft.age += dt;
      if (ft.age >= ft.maxAge) {
        ft.active = false;
        continue;
      }
      ft.y += ft.vy * dt;
    }
  }

  private emitHudSnapshot(): void {
    const bossEntity = this.enemies.find((e) => e.kind === 'boss_zeppelin');
    const waveEnemyLevel = getEnemyLevel(this.wave, false, false);
    const refAtk = getScaledEnemyAttack('tabby_pellet', waveEnemyLevel);
    const lightMit = computeArmorMitigation(
      this.defenseProfile.armor,
      refAtk.damage,
      this.defenseProfile.armorCap
    );
    const evadeChance = computeEvadeChance(
      this.defenseProfile.evasion,
      refAtk.accuracy,
      this.defenseProfile.evasionCap
    );

    this.callbacks.onHudUpdate({
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      shield: Math.ceil(this.player.shield),
      maxShield: this.player.maxShield,
      shieldRecharging:
        this.player.maxShield > 0 &&
        this.player.shield < this.player.maxShield &&
        this.player.esDelayTimer <= 0,
      shieldDelayRemaining: Number(this.player.esDelayTimer.toFixed(1)),
      armor: this.defenseProfile.armor,
      armorLightMitPct: Math.round(lightMit * 100),
      evasion: this.defenseProfile.evasion,
      evadePct: Math.round(evadeChance * 100),
      hasAegisFuse: this.defenseProfile.hasAegisFuse,
      aegisCooldownSec: Number(this.player.aegisCooldown.toFixed(1)),
      hasSilkScarf: this.defenseProfile.hasSilkScarf,
      scarfCooldownSec: Number(this.player.scarfCooldown.toFixed(1)),
      wave: this.wave,
      waveEnemyLevel,
      isEndless: this.isEndless,
      enemiesRemaining: this.enemies.length + this.waveSpawnQueue.length,
      score: this.score,
      kills: this.kills,
      activePlayerBullets: this.activePlayerBulletCount,
      activeEnemyBullets: this.activeEnemyBulletCount,
      peakBullets: this.peakBullets,
      overchargeEvents: this.overchargeEvents,
      fps: Math.round(this.fpsSmoothed),
      focusActive:
        this.touchFocusActive ||
        this.heldKeys.has('ShiftLeft') ||
        this.heldKeys.has('ShiftRight'),
      activeBlockIndex: this.castPlan
        ? this.player.castBlockCursor % Math.max(1, this.castPlan.blocks.length)
        : 0,
      dropsOnField: this.lootDrops.length,
      boss: bossEntity
        ? {
            name: 'Baron von Whiskers · Brass Dreadnought',
            level: bossEntity.level,
            hp: Math.max(0, bossEntity.hp),
            maxHp: bossEntity.maxHp,
            phase: bossEntity.phase,
          }
        : null,
      bossLootWindowSec: this.bossLootWindowSec,
      waveBannerText: this.waveBannerText,
      lootCollectedCount: this.lootCollectedCount,
    });
  }

  // ==================== RENDERING ====================

  private render(): void {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // Outer twilight sky bleed
    ctx.fillStyle = '#090E1A';
    ctx.fillRect(0, 0, cw, ch);

    // Apply DPR + viewport fit + decaying camera shake
    const shakeX =
      this.shakeMagnitude > 0.1
        ? (Math.random() - 0.5) * 2 * this.shakeMagnitude
        : 0;
    const shakeY =
      this.shakeMagnitude > 0.1
        ? (Math.random() - 0.5) * 2 * this.shakeMagnitude
        : 0;

    ctx.scale(this.dpr, this.dpr);
    ctx.translate(
      this.viewOffsetX + shakeX * this.viewScale,
      this.viewOffsetY + shakeY * this.viewScale
    );
    ctx.scale(this.viewScale, this.viewScale);

    // Clip to 1280x720 wide sky arena
    ctx.beginPath();
    ctx.rect(0, 0, WORLD_W, WORLD_H);
    ctx.clip();

    this.renderSkyArena(ctx);
    this.renderLootDrops(ctx);
    this.renderEnemies(ctx);
    this.renderPlayerBullets(ctx);
    this.renderPlayer(ctx);
    this.renderEnemyBullets(ctx);
    this.renderParticles(ctx);
    this.renderFloatingTexts(ctx);
    this.renderAimReticle(ctx);

    // Subtle brass arena perimeter line
    ctx.strokeStyle = 'rgba(212, 160, 72, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, WORLD_W - 2, WORLD_H - 2);

    ctx.restore();

    // Render screen-space floating virtual joysticks cleanly outside world clip
    this.renderTouchSticks(ctx);
  }

  private renderTouchSticks(ctx: CanvasRenderingContext2D): void {
    if (!this.running || this.paused) return;
    if (!this.moveTouch && !this.aimTouch) return;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    if (this.moveTouch) {
      const { originX, originY, currX, currY } = this.moveTouch;
      ctx.strokeStyle = 'rgba(212, 160, 72, 0.45)';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(originX, originY, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(245, 176, 65, 0.72)';
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(currX, currY, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (this.aimTouch) {
      const { originX, originY, currX, currY } = this.aimTouch;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.48)';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(originX, originY, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.strokeStyle = '#F0F9FF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(currX, currY, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private renderSkyArena(ctx: CanvasRenderingContext2D): void {
    // Rich vintage dusk-cobalt to warm horizon gradient (60% calm dark canvas)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    skyGrad.addColorStop(0, '#0D1526');
    skyGrad.addColorStop(0.68, '#162138');
    skyGrad.addColorStop(1, '#262335');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Faint aviation navigation chart grid lines
    ctx.strokeStyle = 'rgba(212, 160, 72, 0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 160; x < WORLD_W; x += 160) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_H);
    }
    for (let y = 120; y < WORLD_H; y += 120) {
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_W, y);
    }
    ctx.stroke();

    // Subtle center compass rose ring
    ctx.strokeStyle = 'rgba(212, 160, 72, 0.055)';
    ctx.beginPath();
    ctx.arc(WORLD_W * 0.5, WORLD_H * 0.5, 190, 0, Math.PI * 2);
    ctx.stroke();

    // Drifting twilight & warm golden cloud banks
    for (const c of this.clouds) {
      ctx.fillStyle = c.warm
        ? `rgba(217, 152, 82, ${c.alpha})`
        : `rgba(148, 175, 214, ${c.alpha})`;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderLootDrops(ctx: CanvasRenderingContext2D): void {
    for (const drop of this.lootDrops) {
      const meta = RARITY_META[drop.rarity];
      const remaining = drop.maxAge - drop.age;
      const urgent = remaining <= 6;
      const pulse = 1 + Math.sin(this.totalTime * (urgent ? 14 : 5)) * 0.14;

      ctx.save();
      ctx.translate(drop.x, drop.y);

      // Urgency countdown arc in final 6s so players feel real risk-reward pressure!
      if (urgent) {
        const frac = Math.max(0, remaining / 6);
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 22, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = `${meta.hex}55`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 18 * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (drop.kind === 'weapon') {
        // Ornate hexagonal brass Weapon Chassis Crate
        ctx.fillStyle = '#1B2230';
        ctx.strokeStyle = meta.hex;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let k = 0; k < 6; k += 1) {
          const a = (k / 6) * Math.PI * 2 - Math.PI / 6;
          const r = 13.5 * pulse;
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Crossed barrel glyph inside
        ctx.fillStyle = meta.hex;
        ctx.fillRect(-6, -2, 12, 4);
        ctx.fillStyle = '#FFFBEB';
        ctx.fillRect(-2, -5, 4, 10);
      } else if (drop.kind === 'relic') {
        // Gleaming emerald-rimmed octagonal Legendary Defensive Relic medallion
        ctx.fillStyle = '#0F2520';
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let k = 0; k < 8; k += 1) {
          const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
          const r = 14.5 * pulse;
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner golden crest
        ctx.fillStyle = '#F5B041';
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(6.5, 0);
        ctx.lineTo(0, 7);
        ctx.lineTo(-6.5, 0);
        ctx.closePath();
        ctx.fill();
      } else if (drop.kind === 'cube' && drop.cube) {
        // Faceted square Power Cube crate tinted by defense pillar
        const cubeColor = CUBE_TYPE_META[drop.cube.cubeType].hex;
        ctx.fillStyle = '#141B29';
        ctx.strokeStyle = meta.hex;
        ctx.lineWidth = 2.1;
        ctx.fillRect(-9.5, -9.5, 19, 19);
        ctx.strokeRect(-9.5, -9.5, 19, 19);

        // Inner beveled power core
        ctx.fillStyle = cubeColor;
        ctx.fillRect(-5, -5, 10, 10);
        ctx.fillStyle = '#FFFBEB';
        ctx.fillRect(-2, -2, 4, 4);
      } else {
        // Diamond brass blueprint canister for Ordnance Modules
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#18202E';
        ctx.strokeStyle = meta.hex;
        ctx.lineWidth = 2;
        ctx.fillRect(-8.5, -8.5, 17, 17);
        ctx.strokeRect(-8.5, -8.5, 17, 17);
        ctx.fillStyle = meta.hex;
        ctx.fillRect(-3.5, -3.5, 7, 7);
      }

      ctx.restore();

      // Crisp label beneath physical drops (scarce drops deserve clear iLvl + rarity readability)
      ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = meta.hex;
      const lvlTag = drop.itemLevel !== undefined ? `iLvl ${drop.itemLevel} · ` : '';
      const text =
        drop.kind === 'weapon'
          ? `WEAPON · ${lvlTag}${drop.label}`
          : drop.kind === 'relic'
            ? `RELIC · ${drop.label}`
            : drop.kind === 'cube'
              ? `CUBE · ${lvlTag}${drop.label}`
              : `${lvlTag}${drop.label}`;
      ctx.fillText(text, drop.x, drop.y + 30);
    }
  }

  private renderPlayer(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    const focus =
      this.touchFocusActive ||
      this.heldKeys.has('ShiftLeft') ||
      this.heldKeys.has('ShiftRight');

    // Blink softly during post-hit invulnerability
    if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.45;
    } else {
      ctx.save();
    }

    ctx.translate(p.x, p.y);

    const barnabySprite = this.atlas.units.player_barnaby;
    if (barnabySprite.ready) {
      // Barnaby sprite is illustrated facing UP (12 o'clock) -> align to p.aimAngle
      ctx.rotate(p.aimAngle + Math.PI / 2);
      const bankSquash = 1 - Math.abs(p.bank) * 0.11;
      ctx.scale(bankSquash, 1);

      const drawW = 70;
      const drawH = drawW * (barnabySprite.height / barnabySprite.width);
      const ox = -drawW * barnabySprite.pivotX;
      const oy = -drawH * barnabySprite.pivotY;

      // Subtle spinning brass prop shimmer right ahead of Barnaby's nose
      const propLen = 11 + Math.sin(p.propAngle) * 2.5;
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.55)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-propLen, oy + 4);
      ctx.lineTo(propLen, oy + 4);
      ctx.stroke();

      ctx.drawImage(
        p.hitFlash > 0 ? barnabySprite.hitFlash : barnabySprite.canvas,
        ox,
        oy,
        drawW,
        drawH
      );
    } else {
      // Instant procedural fallback during initial image decode
      ctx.rotate(p.aimAngle);

      ctx.strokeStyle = '#F4EFE6';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.quadraticCurveTo(
        -15,
        Math.sin(p.scarfPhase) * 6,
        -26,
        Math.cos(p.scarfPhase * 1.2) * 8
      );
      ctx.stroke();

      const wingSpan = 24 * (1 - Math.abs(p.bank) * 0.16);

      ctx.fillStyle = '#991B1B';
      ctx.beginPath();
      ctx.moveTo(-14, -9);
      ctx.lineTo(-22, -10);
      ctx.lineTo(-22, 10);
      ctx.lineTo(-14, 9);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = p.hitFlash > 0 ? '#FFFFFF' : '#B91C1C';
      ctx.strokeStyle = '#D4A048';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-5, -wingSpan, 13, wingSpan * 2, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F4EFE6';
      ctx.beginPath();
      ctx.arc(1.5, -wingSpan + 6.5, 3.2, 0, Math.PI * 2);
      ctx.arc(1.5, wingSpan - 6.5, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = p.hitFlash > 0 ? '#FFFFFF' : '#C68B36';
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(21, 0);
      ctx.quadraticCurveTo(14, -6.5, -18, -4.5);
      ctx.lineTo(-20, 0);
      ctx.lineTo(-18, 4.5);
      ctx.quadraticCurveTo(14, 6.5, 21, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#3B2820';
      ctx.beginPath();
      ctx.arc(-2, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.ellipse(-3, -5.2, 3.2, 1.8, -0.35, 0, Math.PI * 2);
      ctx.ellipse(-3, 5.2, 3.2, 1.8, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(1.2, -2, 1.5, 0, Math.PI * 2);
      ctx.arc(1.2, 2, 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(244, 239, 230, 0.65)';
      ctx.lineWidth = 2.2;
      const propLen = 10 + Math.sin(p.propAngle) * 2;
      ctx.beginPath();
      ctx.moveTo(22, -propLen);
      ctx.lineTo(22, propLen);
      ctx.stroke();
    }

    ctx.restore();

    // Active Energy Shield cobalt shimmer ring around Barnaby's biplane
    if (p.maxShield > 0 && p.shield > 0) {
      const esFrac = Math.max(0.15, p.shield / p.maxShield);
      const recharging = p.shield < p.maxShield && p.esDelayTimer <= 0;
      const pulseAlpha =
        p.shieldFlash > 0
          ? 0.72
          : recharging
            ? 0.24 + Math.sin(this.totalTime * 9) * 0.1
            : 0.14 + esFrac * 0.16;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulseAlpha.toFixed(2)})`;
      ctx.lineWidth = p.shieldFlash > 0 ? 2.8 : 1.7;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Crisp emerald slipstream burst when Evading an incoming shot
    if (p.evadeRingTimer > 0) {
      const prog = 1 - p.evadeRingTimer / 0.42;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.strokeStyle = `rgba(52, 211, 153, ${Math.max(0, (1 - prog) * 0.8).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 22 + prog * 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Bullet-hell Focus Mode hitbox indicator (exact 4.2px core!)
    if (focus) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.strokeStyle = 'rgba(244, 239, 230, 0.78)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 14, this.totalTime * 2, this.totalTime * 2 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderEnemies(ctx: CanvasRenderingContext2D): void {
    for (const e of this.enemies) {
      // Subtle brass target-lock ring when predictive auto-aim is actively tracking
      if (this.usedTouchInput && e.id === this.autoAimTargetId) {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(this.totalTime * 1.4);
        ctx.strokeStyle = 'rgba(245, 176, 65, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Elite brass halo ring beneath ace felines
      if (e.isElite && e.kind !== 'boss_zeppelin') {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(-this.totalTime * 0.9);
        ctx.strokeStyle = 'rgba(245, 176, 65, 0.65)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Sniper sightline telegraph drawn underneath cats
      if (e.kind === 'siamese_sniper' && e.telegraphTimer > 0) {
        ctx.save();
        ctx.strokeStyle = `rgba(244, 63, 94, ${0.35 + (1 - e.telegraphTimer / 0.72) * 0.55})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(
          e.x + Math.cos(e.telegraphAngle) * 760,
          e.y + Math.sin(e.telegraphAngle) * 760
        );
        ctx.stroke();
        ctx.restore();
      }

      const sprite = this.atlas.units[e.kind];
      const flash = e.hitFlash > 0;

      ctx.save();
      ctx.translate(e.x, e.y);

      if (sprite.ready) {
        this.drawEnemyCatSprite(ctx, e, sprite, flash);
      } else {
        ctx.rotate(e.angle);
        if (e.kind === 'boss_zeppelin') {
          this.drawBossZeppelin(ctx, e, flash);
        } else if (e.kind === 'tabby_scout') {
          this.drawTabbyScout(ctx, e, flash);
        } else if (e.kind === 'calico_bomber') {
          this.drawCalicoBomber(ctx, e, flash);
        } else {
          this.drawSiameseSniper(ctx, e, flash);
        }
      }

      ctx.restore();

      // Compact HP bar & Enemy Level readout (Elites always display their +1 Lv; regular enemies show Lv on damage)
      if (e.kind !== 'boss_zeppelin') {
        const bw = Math.max(40, e.radius * 1.9);
        const bx = e.x - bw * 0.5;
        const by = e.y - e.radius - 26;
        if (e.hp < e.maxHp) {
          ctx.fillStyle = 'rgba(11, 17, 30, 0.82)';
          ctx.fillRect(bx, by, bw, 4.5);
          ctx.fillStyle = e.isElite ? '#F59E0B' : '#FB3640';
          ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4.5);
        }
        if (e.isElite || e.hp < e.maxHp) {
          ctx.font = '600 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = e.isElite ? '#F5B041' : 'rgba(226, 232, 240, 0.85)';
          ctx.fillText(
            e.isElite ? `ELITE Lv ${e.level}` : `Lv ${e.level}`,
            e.x,
            by - 4
          );
        }
      }
    }
  }

  /**
   * Renders canonical "Cats First, Planes Second" sprites (DESIGN_BIBLE.md §5).
   * All enemy sprites are illustrated facing straight DOWN (6 o'clock = +PI/2),
   * so rotating by (angle - PI/2) keeps every cat's face, ears, and goggles upright.
   */
  private drawEnemyCatSprite(
    ctx: CanvasRenderingContext2D,
    e: EnemyUnit,
    sprite: SpriteAtlas['units'][EnemyKind],
    flash: boolean
  ): void {
    const aspect = sprite.height / sprite.width;

    if (e.kind === 'boss_zeppelin') {
      ctx.rotate(e.angle - Math.PI / 2);
      const drawW = 236;
      const drawH = drawW * aspect;
      const ox = -drawW * sprite.pivotX;
      const oy = -drawH * sprite.pivotY;

      // Subtle phase-reactive dreadnought pressure aura behind Baron
      if (e.phase >= 2) {
        const pulse = 0.22 + Math.sin(this.totalTime * (e.phase === 3 ? 11 : 6)) * 0.1;
        const glowGrad = ctx.createRadialGradient(0, 4, 24, 0, 4, 128);
        glowGrad.addColorStop(
          0,
          e.phase === 3 ? `rgba(244, 63, 94, ${pulse})` : `rgba(245, 158, 11, ${pulse})`
        );
        glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(0, 4, 128, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.drawImage(
        flash ? sprite.hitFlash : sprite.canvas,
        ox,
        oy,
        drawW,
        drawH
      );
      return;
    }

    let drawW = 78;
    let drawH = drawW * aspect;
    let rot = e.angle - Math.PI / 2;

    if (e.kind === 'tabby_scout') {
      drawW = e.isElite ? 94 : 78;
      drawH = drawW * aspect;
      // Gently clamp extreme rotation so Tabby's fierce pouncing face stays legible
      const sway = Math.sin(this.totalTime * 5 + e.id) * 0.04;
      rot += sway;
    } else if (e.kind === 'calico_bomber') {
      drawW = e.isElite ? 114 : 96;
      drawH = drawW * aspect;
      // Chunky loaf-bomber cruises upright facing downward with a gentle banking lean
      rot = Math.max(-0.22, Math.min(0.22, -e.vx * 0.0022));
    } else if (e.kind === 'siamese_sniper') {
      drawH = e.isElite ? 114 : 96;
      drawW = drawH / aspect;
    }

    ctx.rotate(rot);

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;

    ctx.drawImage(
      flash ? sprite.hitFlash : sprite.canvas,
      ox,
      oy,
      drawW,
      drawH
    );

    // Tabby muzzle windup telegraph right under its brass collar prop
    if (e.kind === 'tabby_scout' && e.telegraphTimer > 0) {
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, oy + drawH * 0.86, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, oy + drawH * 0.86, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawTabbyScout(
    ctx: CanvasRenderingContext2D,
    e: EnemyUnit,
    flash: boolean
  ): void {
    const s = e.isElite ? 1.22 : 1.0;
    ctx.scale(s, s);

    ctx.fillStyle = flash ? '#FFFFFF' : '#475569';
    ctx.strokeStyle = e.isElite ? '#F59E0B' : '#94A3B8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(4, -20);
    ctx.lineTo(-6, -18);
    ctx.lineTo(-6, 18);
    ctx.lineTo(4, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#FFFFFF' : '#D97706';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = flash ? '#FFFFFF' : '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(6, -5);
    ctx.lineTo(13, -11);
    ctx.lineTo(12, -2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6, 5);
    ctx.lineTo(13, 11);
    ctx.lineTo(12, 2);
    ctx.closePath();
    ctx.fill();

    if (e.telegraphTimer > 0) {
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(17, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawCalicoBomber(
    ctx: CanvasRenderingContext2D,
    e: EnemyUnit,
    flash: boolean
  ): void {
    const s = e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);

    ctx.fillStyle = flash ? '#FFFFFF' : '#334155';
    ctx.strokeStyle = e.isElite ? '#F59E0B' : '#CBD5E1';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-8, -28, 16, 56, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#FFFFFF' : '#E2E8F0';
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!flash) {
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.arc(-5, -5, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(5, 5, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = flash ? '#FFFFFF' : '#B45309';
    ctx.beginPath();
    ctx.moveTo(10, -8);
    ctx.lineTo(19, -15);
    ctx.lineTo(18, -4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, 8);
    ctx.lineTo(19, 15);
    ctx.lineTo(18, 4);
    ctx.closePath();
    ctx.fill();
  }

  private drawSiameseSniper(
    ctx: CanvasRenderingContext2D,
    e: EnemyUnit,
    flash: boolean
  ): void {
    const s = e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);

    ctx.fillStyle = flash ? '#FFFFFF' : '#F1E6D6';
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-10, -18);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-10, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#FFFFFF' : '#451A03';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(6, -6);
    ctx.lineTo(6, 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(11, -2.5, 1.7, 0, Math.PI * 2);
    ctx.arc(11, 2.5, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawBossZeppelin(
    ctx: CanvasRenderingContext2D,
    e: EnemyUnit,
    flash: boolean
  ): void {
    ctx.fillStyle = flash ? '#FFFFFF' : '#991B1B';
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-58, -14);
    ctx.lineTo(-88, -46);
    ctx.lineTo(-78, 0);
    ctx.lineTo(-88, 46);
    ctx.lineTo(-58, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const hullGrad = ctx.createLinearGradient(0, -48, 0, 48);
    hullGrad.addColorStop(0, flash ? '#FFFFFF' : '#E3B25E');
    hullGrad.addColorStop(0.5, flash ? '#FFFFFF' : '#9B6B28');
    hullGrad.addColorStop(1, flash ? '#FFFFFF' : '#523412');
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(153, 27, 27, 0.8)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-26, -40);
    ctx.lineTo(-26, 40);
    ctx.moveTo(14, -42);
    ctx.lineTo(14, 42);
    ctx.stroke();

    ctx.fillStyle = flash ? '#FFFFFF' : '#B47B2B';
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(32, -26);
    ctx.lineTo(54, -52);
    ctx.lineTo(56, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(32, 26);
    ctx.lineTo(54, 52);
    ctx.lineTo(56, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle =
      e.phase === 3 ? '#F43F5E' : e.phase === 2 ? '#FB923C' : '#FDE047';
    ctx.beginPath();
    ctx.ellipse(48, -11, 7, 4, -0.25, 0, Math.PI * 2);
    ctx.ellipse(48, 11, 7, 4, 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(64, -10);
    ctx.lineTo(78, -22);
    ctx.moveTo(66, -4);
    ctx.lineTo(82, -10);
    ctx.moveTo(64, 10);
    ctx.lineTo(78, 22);
    ctx.moveTo(66, 4);
    ctx.lineTo(82, 10);
    ctx.stroke();
  }

  private renderPlayerBullets(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
      const b = this.playerBullets[i];
      if (!b.active) continue;

      const stamp =
        b.overchargeLevel > 0
          ? this.atlas.playerOvercharged[b.projectileType]
          : this.atlas.player[b.projectileType];
      const half = stamp.width * 0.5;

      if (b.projectileType === 'flak') {
        // Circular stamp needs zero rotation matrix cost!
        ctx.drawImage(stamp, b.x - half, b.y - half);
      } else {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(
          b.projectileType === 'sawtooth' ? b.age * 16 : b.angle
        );
        ctx.drawImage(stamp, -half, -half);
        ctx.restore();
      }
    }
  }

  private renderEnemyBullets(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
      const b = this.enemyBullets[i];
      if (!b.active) continue;

      const stamp = this.atlas.enemy[b.style];
      const half = stamp.width * 0.5;

      if (b.style === 'crimson_orb' || b.style === 'amber_yarn') {
        ctx.drawImage(stamp, b.x - half, b.y - half);
      } else {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        ctx.drawImage(stamp, -half, -half);
        ctx.restore();
      }
    }
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < PARTICLE_CAP; i += 1) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      const alpha = Math.max(0, 1 - pt.age / pt.maxAge);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D): void {
    ctx.textAlign = 'center';
    for (let i = 0; i < FLOATING_TEXT_CAP; i += 1) {
      const ft = this.floatingTexts[i];
      if (!ft.active) continue;
      const alpha = Math.max(0, 1 - Math.pow(ft.age / ft.maxAge, 1.8));
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(13 * ft.scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = 'rgba(11, 17, 30, 0.85)';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  private renderAimReticle(ctx: CanvasRenderingContext2D): void {
    if (!this.running || this.paused || !this.hasMouseMoved || this.usedTouchInput) return;
    const x = this.mouseWorldX;
    const y = this.mouseWorldY;

    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(212, 160, 72, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(-7, 0);
    ctx.moveTo(7, 0);
    ctx.lineTo(16, 0);
    ctx.moveTo(0, -16);
    ctx.lineTo(0, -7);
    ctx.moveTo(0, 7);
    ctx.lineTo(0, 16);
    ctx.stroke();

    ctx.fillStyle = '#F5B041';
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
