import { createEmptyDefenseState } from './defenseCatalog';
import { BASE_HULL_HP, compileDefenseProfile } from './defenseCompiler';
import type { EnemyBulletStyle } from './sprites';
import type {
  BountyBossKind,
  BountyContract,
  BountyMutatorId,
  BountyRunScaling,
  CastNode,
  CastPlan,
  CompiledDefenseProfile,
  CompiledMawBonuses,
  CraftOrbId,
  DefensiveRelicItem,
  EternalLightCrown,
  HudSnapshot,
  MawBargainId,
  MawCatalystId,
  MawEventId,
  ModuleItem,
  PowerCubeItem,
  ProjectileArchetype,
  Rarity,
  RelicId,
  RunStats,
  TriggerBinding,
  WaveModifierId,
  WeaponItem,
  WeaponSpecialtyId,
} from './types';
import { compileActiveMawBargains } from './mawDeepEvents';
import type { StageConfig } from './campaign';
import type { StageDropTelemetry } from './playtestTypes';
import type { WaveModifierSpec } from './waveModifiers';

export const WORLD_W = 1280;
export const WORLD_H = 720;

export interface ArenaBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  /** Visual & input zoom factor (< 1 zooms out for High-Altitude Theater, 1.0 = default). */
  cameraZoom: number;
  kind: 'standard' | 'canyon_corridor' | 'low_ceiling' | 'crushing_depth' | 'high_altitude';
}

export const DEFAULT_ARENA_BOUNDS: ArenaBounds = {
  minX: 0,
  maxX: WORLD_W,
  minY: 0,
  maxY: WORLD_H,
  cameraZoom: 1,
  kind: 'standard',
};

export const PLAYER_BULLET_CAP = 2000;
export const ENEMY_BULLET_CAP = 1200;
export const PARTICLE_CAP = 1000;
export const FLOATING_TEXT_CAP = 70;
export const MAX_FIRE_ZONES = 24;
export const MAX_VORTEX_ZONES = 6;
export const MAX_ACTIVE_MINES = 18;
export const MAX_ARC_BOLTS = 44;
export const MAX_BLAST_RINGS = 24;
export const MAX_PLAYER_BEAMS = 24;
export const MAX_SIREN_DROPS = 18;
export const MAX_BOLA_TETHERS = 12;
export const MAX_WEB_SLOW_ZONES = 6;
export const NAPALM_TICK_INTERVAL = 0.25;
export const VORTEX_TICK_INTERVAL = 0.3;
export const NAPALM_OVERLAP_CAP = 1.45;
export const MAX_SPAWNS_PER_FRAME = 140;
/** Brief silent arrival beat (~1.2s) on a boss's first-ever encounter so dialogue reads cleanly before firing begins. */
export const BOSS_INTRO_HOLD_SEC = 1.2;

export const CELL_SIZE = 64;
export const GRID_COLS = Math.ceil(WORLD_W / CELL_SIZE);
export const GRID_ROWS = Math.ceil(WORLD_H / CELL_SIZE);

/**
 * Barnaby's hitbox on the 70px biplane sprite: a fuselage core (the dog's torso) plus a short
 * rotated capsule over the inner wing roots. Wingtip reach is ~16.5px, under half the sprite's
 * half-width, so the outer wings are "skin": bullets crossing them trigger cosmetic skim
 * feedback (`PLAYER_SKIM_MARGIN`) instead of damage. The capsule rotates with the sprite so art
 * and hitbox always agree. (Was 10.8 / 19.5 / 5.8, ~25px reach.)
 */
export const PLAYER_HITBOX_RADIUS = 8;
export const PLAYER_WING_HALF_SPAN = 12.5;
export const PLAYER_WING_RADIUS = 4;
export const PLAYER_WING_FORWARD_OFFSET = 2.5;
/**
 * Extra distance beyond the hitbox where an enemy bullet visibly grazes the painted biplane.
 * A bullet inside this band that misses the hitbox triggers a one-off skim spark + quiet "whff"
 * so the overlap reads as a dodge instead of "it went through me". Purely cosmetic.
 */
export const PLAYER_SKIM_MARGIN = 13;
/**
 * Enemy body-contact (ram / lunge) radius around Barnaby's centre. Deliberately the old,
 * larger core size: a cat body visibly overlapping the biplane should connect, while small
 * bullets use the tight hitbox above. "Rams are big, bullets are small."
 */
export const PLAYER_BODY_CONTACT_RADIUS = 16;

/**
 * Returns the world-space endpoints of Barnaby's rotated biplane wing capsule.
 */
export function getPlayerWingEndpoints(p: Pick<PlayerState, 'x' | 'y' | 'aimAngle' | 'bank'>): {
  lx: number;
  ly: number;
  rx: number;
  ry: number;
} {
  const angle = p.aimAngle + (p.bank ?? 0) * 0.12;
  const fwdX = Math.cos(angle);
  const fwdY = Math.sin(angle);
  // Perpendicular wing axis
  const wingX = -fwdY;
  const wingY = fwdX;
  const bankSquash = 1 - Math.abs(p.bank ?? 0) * 0.11;
  const halfSpan = PLAYER_WING_HALF_SPAN * bankSquash;
  const cx = p.x + fwdX * PLAYER_WING_FORWARD_OFFSET;
  const cy = p.y + fwdY * PLAYER_WING_FORWARD_OFFSET;
  return {
    lx: cx - wingX * halfSpan,
    ly: cy - wingY * halfSpan,
    rx: cx + wingX * halfSpan,
    ry: cy + wingY * halfSpan,
  };
}

/**
 * Signed distance from world point (x, y) to Barnaby's composite biplane hitbox
 * (fuselage circle union rotated wing capsule). A circle of radius `r` hits Barnaby
 * iff `distToPlayerHitbox(p, x, y) <= r`.
 */
export function distToPlayerHitbox(
  p: Pick<PlayerState, 'x' | 'y' | 'aimAngle' | 'bank'>,
  x: number,
  y: number
): number {
  const fuselageDist = Math.hypot(x - p.x, y - p.y) - PLAYER_HITBOX_RADIUS;

  const { lx, ly, rx, ry } = getPlayerWingEndpoints(p);
  const abx = rx - lx;
  const aby = ry - ly;
  const abLenSq = abx * abx + aby * aby;
  let t = 0.5;
  if (abLenSq > 0.0001) {
    t = Math.max(0, Math.min(1, ((x - lx) * abx + (y - ly) * aby) / abLenSq));
  }
  const closestX = lx + abx * t;
  const closestY = ly + aby * t;
  const wingDist = Math.hypot(x - closestX, y - closestY) - PLAYER_WING_RADIUS;

  return Math.min(fuselageDist, wingDist);
}

/**
 * Checks whether a thick line segment (e.g. a boss sweeping beam) intersects
 * Barnaby's fuselage core or either wing.
 */
export function segmentHitsPlayerHitbox(
  p: Pick<PlayerState, 'x' | 'y' | 'aimAngle' | 'bank'>,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  halfWidth: number
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  const pointToSegDist = (px: number, py: number): number => {
    const t = lenSq > 0.0001 ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq)) : 0;
    const cx = x1 + dx * t;
    const cy = y1 + dy * t;
    return Math.hypot(px - cx, py - cy);
  };

  if (pointToSegDist(p.x, p.y) <= halfWidth + PLAYER_HITBOX_RADIUS) {
    return true;
  }
  const { lx, ly, rx, ry } = getPlayerWingEndpoints(p);
  const wingHitR = halfWidth + PLAYER_WING_RADIUS;
  if (pointToSegDist(lx, ly) <= wingHitR || pointToSegDist(rx, ry) <= wingHitR) {
    return true;
  }
  const mx = (lx + rx) * 0.5;
  const my = (ly + ry) * 0.5;
  return pointToSegDist(mx, my) <= wingHitR;
}

/**
 * Enemy bullet collision radii aligned honestly to the painted solid bodies in sprites.ts
 * (excluding only the soft feathered outer glow halo).
 */
export const ENEMY_BULLET_RADII: Record<EnemyBulletStyle, number> = {
  crimson_orb: 7.6,
  amber_yarn: 8.5,
  magenta_needle: 6.4,
  boss_diamond: 7.8,
  venom_orb: 7.4,
  silk_bolus: 8.4,
  crystal_fang: 6.5,
  magma_glob: 9.0,
  slag_shard: 6.5,
  pyro_ring_orb: 7.6,
  hell_ember: 7.6,
  bone_lance: 6.6,
  crimson_bolt: 7.0,
  void_shard: 6.8,
  void_orb: 8.8,
  void_lance: 7.0,
  void_star: 6.4,
  giant_yarn_ball: 168,
  gold_coin: 7.4,
  bullion_bar: 8.0,
  solar_disc: 8.2,
  solar_sickle: 7.4,
  prism_lance: 6.6,
  solar_orb: 7.6,
};

/** Global enemy projectile velocity tuning (+15% crisper bullet tempo across all foes). */
export const ENEMY_BULLET_SPEED_MULT = 1.15;

export interface PlayerBullet {
  active: boolean;
  x: number;
  y: number;
  originX: number;
  originY: number;
  vfxSeed: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  baseSpeed: number;
  radius: number;
  damage: number;
  baseDamage: number;
  pierce: number;
  bounces: number;
  bounceStacks: number;
  homing: number;
  homingMaxTurnRad: number;
  homingTurnUsedRad: number;
  lifetime: number;
  age: number;
  explosionRadius: number;
  projectileType: ProjectileArchetype;
  /** Originating projectile archetype for accurate DPS attribution (e.g. Flak shrapnel -> 'flak'). */
  sourceArchetype: ProjectileArchetype;
  isShrapnel: boolean;
  critChance: number;
  critMult: number;
  accelMult: number;
  proximityRadius: number;
  shrapnelCount: number;
  shrapnelDamageMult: number;
  igniteDpsMult: number;
  igniteDuration: number;
  burningBonusMult: number;
  chainJumps: number;
  chainRange: number;
  chainFalloff: number;
  loneBonusMult: number;
  bounceDamageRamp: number;
  bounceSpeedRamp: number;
  maxBounceStacks: number;
  zoneRadius: number;
  zoneDuration: number;
  zoneDpsMult: number;
  zoneTriggerIcdSec: number;
  returnApexSec: number;
  returnDamageBonus: number;
  hasReversed: boolean;
  launchAngle: number;
  mineArmDelay: number;
  mineTriggerRadius: number;
  mineArmed: boolean;
  vortexRadius: number;
  vortexDuration: number;
  vortexPullSpeed: number;
  vortexDpsMult: number;
  vortexBossBonusMult: number;
  forkCount: number;
  forkDamageMult: number;
  forkDepth: number;
  slagSplitCount: number;
  slagDamageMult: number;
  scorchedDuration: number;
  scorchedBonusMult: number;
  sunderDuration: number;
  sunderBonusMult: number;
  wispCount: number;
  wispDamageMult: number;
  armorShredMult: number;
  bounceTriggersUsed: number;
  // Experimental projectile & modifier runtime fields
  bolaHalfSpan: number;
  spinAngle: number;
  orbitRadius: number;
  orbitAngularSpeed: number;
  orbitAngle: number;
  orbitDetached: boolean;
  orbitHitCooldown: number;
  orbitHitResetTimer: number;
  chaffClearCap: number;
  chaffClearChance: number;
  chaffClearedCount: number;
  chaffDamagePerClear: number;
  // Cryo runtime fields
  rimeStacksOnHit: number;
  rimeFractureCount: number;
  rimeFractureDmgMult: number;
  spireRadius: number;
  spirePulseCount: number;
  spirePulseInterval: number;
  spirePulsesFired: number;
  spirePulsesLeft: number;
  spirePulseTimer: number;
  spireAnchored: boolean;
  spireNovaShards: number;
  pincerSide: number; // -1 left arc, +1 right arc, 0 inactive
  pincerPairAngle: number;
  pincerTravelTime: number;
  pincerArcSpanPx: number;
  pincerTargetDist: number;
  pincerClapDone: boolean;
  pincerClapBonusMult: number;
  pincerShatterPotency: number;
  shatterBonusMult: number;
  shatterSplintersAdd: number;
  // Corrosive runtime fields
  corrosiveStacksOnHit: number;
  corrosiveDpsMult: number;
  corrosiveSplashRadius: number;
  bellowsBaseRadius: number;
  bellowsMaxRadius: number;
  waspCorrodedBonusPerStack: number;
  waspWingPhase: number;
  waspWeavePhase: number;
  corrosiveTickSpeedMult: number;
  corrosiveBoilMult: number;
  corkscrewAmplitude: number;
  corkscrewFrequency: number;
  corkscrewPhase: number;
  corkscrewPrevOffset: number;
  afterburnerDelay: number;
  afterburnerSpeedMult: number;
  afterburnerDamageBonus: number;
  afterburnerIgnited: boolean;
  concussiveVulnBonus: number;
  staticChainJumps: number;
  staticChainRange: number;
  staticChainDamageMult: number;
  // Lightning Charge & Ball Lightning runtime fields (Phase 1 / ORD-R12)
  chargeOnHit: number;
  ballZapTimer: number;
  ballZapInterval: number;
  ballZapRange: number;
  ballZapTargets: number;
  ballZapDamageMult: number;
  ballReaimBounces: number;
  // Root-shot lineage ID for ORD-R6 proc budget telemetry (0 when unattributed)
  rootShotId: number;
  // Mythic Ordnance runtime fields
  fractureDuration: number;
  fractureBonusMult: number;
  pierceDamageRamp: number;
  pierceDamageRampMax: number;
  eliteBossBonusMult: number;
  piercesCompleted: number;
  resonantStatusBonusMult: number;
  isMythicGhost: boolean;
  depth: number;
  overchargeLevel: number;
  triggers: TriggerBinding[];
  timerFired: boolean;
  pulseTimer: number;
  pulsesFired: number;
  expireFired: boolean;
  onKillProcs: number;
  lastHitEnemyId: number;
  hitEnemyIds: number[];
  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  bounceTriggerIcd: number;
  rehitCooldownIds: number[];
  rehitCooldownUntil: number[];
}

export interface DelayedMythicCast {
  delay: number;
  node: CastNode;
  spreadScale: number;
  damageScale: number;
  suppressTriggers: boolean;
  isGhost: boolean;
  singleShotOnly: boolean;
  originOffsetX: number;
  originOffsetY: number;
  fixedOrigin?: boolean;
  fixedX?: number;
  fixedY?: number;
  fixedAngle?: number;
}

export interface EvictedZoneExpirePayload {
  x: number;
  y: number;
  expireTriggers: TriggerBinding[];
  expireAimAngle: number;
}

export interface ZoneTriggerTransfer {
  hitTriggers?: TriggerBinding[];
  critTriggers?: TriggerBinding[];
  pulseTriggers?: TriggerBinding[];
  critChance?: number;
  hitIcdSec?: number;
  initialPulsesFired?: number;
  staticChainJumps?: number;
  staticChainRange?: number;
  staticChainDamageMult?: number;
}

export interface FireZone {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  dps: number;
  age: number;
  duration: number;
  overcharged: boolean;
  seed: number;
  expireTriggers: TriggerBinding[];
  expireAimAngle: number;
  hitTriggers: TriggerBinding[];
  critTriggers: TriggerBinding[];
  pulseTriggers: TriggerBinding[];
  critChance: number;
  hitIcdSec: number;
  hitIcdRemaining: number;
  pulseTimer: number;
  pulsesFired: number;
  staticChainJumps: number;
  staticChainRange: number;
  staticChainDamageMult: number;
  staticIcdRemaining: number;
}

export interface VortexZone {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  dps: number;
  pullSpeed: number;
  bossBonusMult: number;
  age: number;
  duration: number;
  tickAccum: number;
  overcharged: boolean;
  seed: number;
  expireTriggers: TriggerBinding[];
  expireAimAngle: number;
  hitTriggers: TriggerBinding[];
  critTriggers: TriggerBinding[];
  pulseTriggers: TriggerBinding[];
  critChance: number;
  hitIcdSec: number;
  hitIcdRemaining: number;
  pulseTimer: number;
  pulsesFired: number;
  staticChainJumps: number;
  staticChainRange: number;
  staticChainDamageMult: number;
  staticIcdRemaining: number;
}

export interface PlayerBeam {
  active: boolean;
  /** Up to 4 polyline points (max 3 reflections): x0,y0 -> x1,y1 -> x2,y2 -> x3,y3 -> x4,y4 */
  ptsX: number[];
  ptsY: number[];
  ptCount: number;
  width: number;
  age: number;
  maxAge: number;
  overcharged: boolean;
}

export interface SirenDrop {
  active: boolean;
  targetX: number;
  targetY: number;
  age: number;
  delay: number;
  radius: number;
  damage: number;
  critChance: number;
  critMult: number;
  armorShredMult: number;
  concussiveVulnBonus: number;
  burningBonusMult: number;
  igniteDpsMult: number;
  igniteDuration: number;
  staticChainJumps: number;
  staticChainRange: number;
  staticChainDamageMult: number;
  chargeOnHit: number;
  rimeStacksOnHit: number;
  shatterBonusMult: number;
  shatterSplintersAdd: number;
  corrosiveStacksOnHit: number;
  corrosiveDpsMult: number;
  corrosiveTickSpeedMult: number;
  corrosiveBoilMult: number;
  overcharged: boolean;
  depth: number;
  rootShotId: number;
  sourceArchetype: ProjectileArchetype;
  triggers: TriggerBinding[];
  angle: number;
}

export interface BolaTether {
  active: boolean;
  enemyAId: number;
  enemyBId: number;
  timer: number;
  maxTimer: number;
  sharePct: number;
  snapDamage: number;
  depth: number;
}

export interface ArcBolt {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  age: number;
  maxAge: number;
  overcharged: boolean;
  seed: number;
}

export type BlastRingShape =
  | 'circle'
  | 'hex'
  | 'acid'
  | 'clap'
  | 'flak'
  | 'napalm'
  | 'mine'
  | 'vortex'
  | 'magma'
  | 'siren';

export interface BlastRing {
  active: boolean;
  x: number;
  y: number;
  maxRadius: number;
  age: number;
  maxAge: number;
  color: string;
  isFriendly: boolean;
  shape: BlastRingShape;
}

export interface EnemyBullet {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseVx: number;
  baseVy: number;
  angle: number;
  radius: number;
  lifetime: number;
  style: EnemyBulletStyle;
  damage: number;
  accuracy: number;
  isHeavy: boolean;
  isBoss: boolean;
  splitStyle?: EnemyBulletStyle;
  splitCount?: number;
  splitSpeed?: number;
  /** Optional lateral sinusoidal wave motion (used by Act 3 Pyro-Caracal wavy flame streams). */
  waveAmp: number;
  waveFreq: number;
  wavePhase: number;
  waveAge: number;
  /** True for colossal sweeping projectiles that roll through Barnaby without vanishing on contact. */
  piercesPlayer: boolean;
  /** Guards piercing projectiles so a single giant sphere hits Barnaby at most once. */
  hasHitPlayer: boolean;
  /** Cosmetic near-miss: set once this bullet has grazed Barnaby's painted wings (skim spark fired). */
  skimmed: boolean;
  /** Enemy archetype that fired this projectile (for per-enemy telemetry attribution). */
  ownerKind?: EnemyKind;
  /** Optional single arena-wall ricochet count (Bastion Shorthair & Solarius Sun-Discs). */
  bouncesRemaining: number;
  /** Optional mid-lane brake & sharp curve kinematics (Oracle Birman Solar Sickles). */
  sickleBrakeAt: number;
  sickleAccelSpeed: number;
  sickleCurveRad: number;
  sickleAge: number;
  sickleCurved: boolean;
  /** Single-roll chaff immunity window so failed chaff clears cannot re-roll immediately. */
  chaffImmuneTimer: number;
}

export type EnemyKind =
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
  | 'void_mite'
  | 'void_locust'
  | 'light_seraph_ragdoll'
  | 'light_bastion_shorthair'
  | 'light_oracle_birman'
  | 'treasure_cat'
  | 'boss_zeppelin'
  | 'boss_arachne'
  | 'boss_ignis'
  | 'boss_purrdition'
  | 'boss_nyx_void'
  | 'boss_maw_leviathan'
  | 'boss_solarius_light'
  | 'boss_vault_king'
  /** Rook Calloway's Sable Lurcher: the roaming "Calloway's Ante" duel boss (Phase 5). */
  | 'boss_rook';

export type SpawnEdge = 'top' | 'left' | 'right' | 'bottom';

export interface HoldZoneState {
  x: number;
  y: number;
  radius: number;
  progress: number; // 0..1
  isPlayerInside: boolean;
  completed: boolean;
  intensityTier: 1 | 2 | 3;
  reinforceTimer: number;
  eliteSpawnedForTier2: boolean;
  tier3ElitesSpawned: number;
}

export interface TreasureCatTracker {
  spawned: boolean;
  spawnDelay: number;
  dir: 1 | -1;
  status: 'incoming' | 'active' | 'defeated' | 'escaped';
}

export interface CrackedBaronDock {
  x: number;
  y: number;
  actNumber: number;
  stageIndex: 1 | 2 | 3 | 4;
  areaLevel: number;
  hovered: boolean;
  pulsePhase: number;
}

/**
 * A pending regular edge spawn: the engine shows an edge chevron for `maxTimer` seconds,
 * then spawns the unit at (x, y) just outside the visible arena. See `engine/spawnDirector.ts`.
 */
export interface SpawnEdgeWarning {
  edge: SpawnEdge;
  x: number;
  y: number;
  kind: EnemyKind;
  isElite: boolean;
  isTier2?: boolean;
  isMiniboss?: boolean;
  minibossName?: string;
  /** Squadron bearing from Barnaby the unit's hover anchor clusters around. */
  anchorBearing?: number;
  timer: number;
  maxTimer: number;
}

export interface FlakHazardZone {
  x: number;
  y: number;
  radius: number;
  age: number;
  duration: number;
}

export interface LavaFissureHazard {
  x: number;
  y: number;
  radius: number;
  age: number;
  duration: number;
  damage: number;
  accuracy: number;
  ownerKind?: EnemyKind;
}

export interface RuneSealHazard {
  x: number;
  y: number;
  radius: number;
  age: number;
  duration: number;
  damage: number;
  accuracy: number;
  isBoneCage?: boolean;
  isCrimsonSmash?: boolean;
  isVoidWell?: boolean;
  pullStrength?: number;
  gateAngle?: number;
  gateRotSpeed?: number;
  ownerKind?: EnemyKind;
}

export interface WebSlowHazard {
  x: number;
  y: number;
  radius: number;
  age: number;
  telegraphSec: number;
  duration: number;
  slowMult: number;
  seed: number;
}

export interface EnemyHookState {
  id: number;
  ownerEnemyId: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  maxRange: number;
  traveled: number;
  state: 'extending' | 'pulling' | 'retracting';
  pullTimer: number;
  damage: number;
  accuracy: number;
}

export interface BossBeamHazard {
  ownerEnemyId: number;
  style: 'magma_furnace' | 'crimson_lightning' | 'void_astrolabe';
  originOffsetX: number;
  originOffsetY: number;
  x: number;
  y: number;
  angle: number;
  length: number;
  halfWidth: number;
  age: number;
  duration: number;
  sweepStartAngle: number;
  sweepEndAngle: number;
  damage: number;
  accuracy: number;
}

export interface SanctuaryZoneHazard {
  ownerEnemyId: number;
  ownerKind?: EnemyKind;
  kind: 'ring' | 'sector';
  x: number;
  y: number;
  /** Safe radius for 'ring' kind. */
  radius: number;
  /** Center angle of safe wedge for 'sector' kind. */
  sectorAngle: number;
  /** Half angular width (radians) of safe wedge for 'sector' kind (e.g. PI/4 => 90 deg total). */
  sectorHalfAngle: number;
  /** Radians per second rotation for 'sector' kind. */
  rotationSpeed: number;
  /** Inner exclusion radius around the boss core for 'sector' kind. */
  innerExclusionRadius: number;
  age: number;
  telegraphSec: number;
  duration: number;
  pulseInterval: number;
  pulseAccum: number;
  damage: number;
  accuracy: number;
  label?: string;
}

/** Leviathan-Cat Charybdis signature hazard 1: Bioluminescent Angler Lantern Lure & Notched Ring-Gate. */
export interface MawLanternHazard {
  ownerEnemyId: number;
  x: number;
  y: number;
  radius: number;
  /** Gentle radial lure pull strength (px/s) — never applies movement slow. */
  pullStrength: number;
  age: number;
  telegraphSec: number;
  /** Center angle of the guaranteed 42 deg safe gap in the emitted ring-gate. */
  gapAngle: number;
  gapHalfAngle: number;
  /** Optional safe-gap angular rotation speed (rad/s) for M-25+ Abyssal Twin-Lure mutation. */
  gapRotSpeed?: number;
  ringBulletCount: number;
  ringBulletSpeed: number;
  damage: number;
  accuracy: number;
}

/** Leviathan-Cat Charybdis signature hazard 2: Lateral or Vertical Maw Jaw-Snap Cross-Barrage telegraph rails. */
export interface MawJawRailHazard {
  ownerEnemyId: number;
  /** Target horizontal band Y coordinate (or center Y for vertical rails). */
  y: number;
  /** Optional center X coordinate when `axis === 'vertical'` (M-15+ Trench Undertow). */
  x?: number;
  /** Axis of jaw snap: 'horizontal' (left/right flanks) or 'vertical' (top/bottom plunges). */
  axis?: 'horizontal' | 'vertical';
  /** Band half-height (or half-width for vertical rails) for the jaw-snap telegraph lane. */
  halfHeight: number;
  age: number;
  telegraphSec: number;
  /** Number of fang projectiles launched from each arena flank. */
  fangCountPerSide: number;
  fangSpeed: number;
  /** Alternating lateral offset so consecutive snaps never stack on one corridor. */
  laneShiftY: number;
  damage: number;
  accuracy: number;
}

/** Deep Final Maw (M-11+) & Sunken Arachne hazard: Off-center whirlpool curving player & slow bullets. */
export interface MawVortexHazard {
  x: number;
  y: number;
  radius: number;
  /** Angular swirl strength (px/s). */
  swirlStrength: number;
  /** Gentle inward pull (px/s). */
  pullStrength: number;
  age: number;
  duration: number;
  dir: 1 | -1;
}

/** Deep Final Maw (M-11+) optional interactive relay: approach to trigger elite frenzy for 2× Shards + Orb luck. */
export interface SirenBeaconHazard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  age: number;
  maxAge: number;
  chargeSec: number;
  triggerRadius: number;
  state: 'drifting' | 'charging' | 'awakened' | 'expired';
}

/** Endgame Bounty Mutator: Periodic sweeping lightning wall with a navigable copper grounding gap. */
export interface EmpSquallHazard {
  /** Axis of sweep: 'horizontal' line travels along Y; 'vertical' line travels along X. Sign of `speed` sets direction. */
  axis: 'horizontal' | 'vertical';
  /** Current sweep coordinate along the travel axis. */
  pos: number;
  /** Travel velocity along axis (px/s). */
  speed: number;
  /** Center coordinate of the copper grounding safe gap perpendicular to travel. */
  gapCenter: number;
  /** Half-width of the copper grounding safe gap (px). */
  gapHalfWidth: number;
  /** Telegraph countdown before sweep moves. */
  age: number;
  telegraphSec: number;
  halfThickness: number;
  damage: number;
  accuracy: number;
  triggeredPlayer: boolean;
}

/** Endgame Bounty Mutator: High-voltage volatile beam linking paired elites until one falls. */
export interface TwinLinkConduitHazard {
  enemyAId: number;
  enemyBId: number;
  age: number;
  telegraphSec: number;
  damage: number;
  accuracy: number;
  hitCooldown: number;
}

/** Endgame Bounty Variant (Black-Market Heist): Mid-stage crimson flare to double Escrow spoils & add 2nd Mutator. */
export interface HeistFlareHazard {
  x: number;
  y: number;
  radius: number;
  age: number;
  maxAge: number;
  chargeSec: number;
  state: 'active' | 'claimed' | 'expired';
}

/** Endgame Bounty Mutator (Eye of the Storm): Shrinking drifting circular calm pocket. */
export interface StormEyeHazard {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  radius: number;
  minRadius: number;
  shrinkRate: number;
  driftSpeed: number;
  tickAccum: number;
  damage: number;
  accuracy: number;
}

/** Deep Final Maw (M-40+ / M-50) Echo Leviathan phantom mirror state. */
export interface MawEchoPhantomState {
  active: boolean;
  x: number;
  y: number;
  age: number;
  telegraphSec: number;
  duration: number;
  mirroredAction: 'jaw_snap' | 'tidal_fan' | 'maelstrom_combo';
  fired: boolean;
  level: number;
}

/** Choir-Hawk Ragdoll & Solarius signature hazard: Delayed Prism Tripwire Lattice between paired brass pylons. */
export interface PrismTripwireHazard {
  ownerEnemyId: number;
  ownerKind?: EnemyKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  halfWidth: number;
  age: number;
  telegraphSec: number;
  activeSec: number;
  damage: number;
  accuracy: number;
  isBoss?: boolean;
  firedSound?: boolean;
}

/** Oracle Birman & Solarius signature hazard: Expanding Notched Halo-Mine with a walkable angular breach gap. */
export interface HaloMineHazard {
  ownerEnemyId: number;
  ownerKind?: EnemyKind;
  x: number;
  y: number;
  age: number;
  telegraphSec: number;
  currentRadius: number;
  maxRadius: number;
  expandSpeed: number;
  ringThickness: number;
  /** Center angle of the walkable safe breach gap in radians. */
  gapAngle: number;
  /** Half-angle width of the safe breach gap (radians, e.g. ~0.45-0.72 rad). */
  gapHalfAngle: number;
  /** Optional small safe zone radius in the very middle of the ring ("eye of the snare"). */
  centerSafeRadius?: number;
  damage: number;
  accuracy: number;
  isBoss?: boolean;
  hasHitPlayer?: boolean;
  chimePlayed?: boolean;
}

/** Arch-Seraph Solarius signature hazard: Stationary Stained-Glass Prism Relay casting telegraphed refracted rays. */
export interface PrismPylonHazard {
  ownerEnemyId: number;
  x: number;
  y: number;
  /** Locked ray direction in radians. */
  aimAngle: number;
  age: number;
  telegraphSec: number;
  duration: number;
  halfWidth?: number;
  damage: number;
  accuracy: number;
  fired?: boolean;
  firedSound?: boolean;
  isBoss?: boolean;
}

/** Arch-Seraph Solarius Phase 3 Zenith signature hazard: Rotating Astrolabe Sundial firing cardinal/diagonal solar spokes. */
export interface SolarSundialHazard {
  ownerEnemyId: number;
  x: number;
  y: number;
  /** Current rotation angle of spoke 0 in radians. */
  baseAngle: number;
  /** Angular rotation speed during early lock-on telegraph (rad/s); locks solid before ignition. */
  rotationSpeed: number;
  /** Number of evenly spaced radial spokes (typically 4). */
  spokeCount: number;
  /** Length of each solar spoke from sundial center in px. */
  spokeLength: number;
  /** Half-width of each active spoke hitbox in px. */
  halfWidth: number;
  age: number;
  telegraphSec: number;
  activeSec: number;
  damage: number;
  accuracy: number;
  fired?: boolean;
  isBoss?: boolean;
}

export interface WaveSpawnEntry {
  kind: EnemyKind;
  delay: number;
  isElite?: boolean;
  isMiniboss?: boolean;
  minibossName?: string;
  isTier2?: boolean;
  bossEvolutionTier?: 1 | 2 | 3 | 4 | 5;
  edge?: SpawnEdge;
  swarmPackId?: number;
  swarmRibbonIndex?: number;
  swarmDir?: 1 | -1;
}

export interface EnemyUnit {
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
  /** Optional endgame Armor Shell seated on top of HP (Endless Dark Lv 41+ heavies, elites, minibosses & bosses). */
  armor: number;
  maxArmor: number;
  /** Brief vulnerability timer (+25% damage taken from all sources) applied upon breaking Armor. */
  armorBrokenTimer: number;
  fireCooldown: number;
  stateTimer: number;
  telegraphTimer: number;
  telegraphAngle: number;
  hitFlash: number;
  igniteDps: number;
  igniteTimer: number;
  igniteTickAccum: number;
  napalmTickAccum: number;
  vortexTickAccum?: number;
  scorchedTimer: number;
  scorchedBonus: number;
  sunderTimer: number;
  sunderBonus: number;
  rimeStacks?: number;
  rimeTimer?: number;
  rimeStoredPower?: number;
  /** Phase 1 Ice CC: remaining freeze duration (non-bosses only). */
  frozenTimer?: number;
  /** Phase 1 Ice DR: 0, 1, 2 -> duration multipliers [1, 0.5, 0.25]; >=3 -> immune until freezeDrTimer expires. */
  freezeDrLevel?: number;
  freezeDrTimer?: number;
  /** Phase 1 Boss Ice CC: Frostbound reduced bullet-emission window (1.5s) + 6s immunity. */
  frostboundTimer?: number;
  frostboundImmunityTimer?: number;
  /** Phase 1 Lightning crit-spread: Charge stacks (max 3, 4s decay). */
  chargeStacks?: number;
  chargeTimer?: number;
  corrodedStacks?: number;
  corrodedTimer?: number;
  corrodedDps?: number;
  corrodedTickAccum?: number;
  corrodedTickSpeedMult?: number;
  corrodedBoilIcd?: number;
  corrodedContagionDone?: boolean;
  retaliationCooldown?: number;
  hoseTimer?: number;
  hoseSweepDir?: number;
  hoseBaseAngle?: number;
  phase: 1 | 2 | 3;
  spiralAngle: number;
  orbitDir: number;
  orbitCenterX?: number;
  orbitCenterY?: number;
  orbitAngle?: number;
  targetX: number;
  targetY: number;
  scoreValue: number;
  dropChance: number;
  isElite: boolean;
  isMiniboss?: boolean;
  minibossName?: string;
  isTier2?: boolean;
  bossEvolutionTier?: 1 | 2 | 3 | 4 | 5;
  escortRespawnTimer?: number;
  dashState?:
    | 'approach'
    | 'telegraph'
    | 'lunge'
    | 'dodge'
    | 'hook_telegraph'
    | 'hook_active'
    | 'rappel_drop'
    | 'rappel_snap'
    | 'rappel_reel'
    | 'dash_slash';
  dashTimer?: number;
  dashVx?: number;
  dashVy?: number;
  dashChainLeft?: number;
  hookCycleCount?: number;
  hookBurstRemaining?: number;
  hookLatched?: boolean;
  burstShotsLeft?: number;
  burstTimer?: number;
  burstDir?: number;
  spawnEdge?: SpawnEdge;
  entryGraceTimer?: number;
  /**
   * Set when the unit died or left the arena this frame. The unit stays in `world.enemies`
   * (with hp <= 0 or flagged) until `compactEnemies` runs at the end of the engine tick, so
   * no loop ever has the array spliced out from under it mid-iteration.
   */
  pendingRemoval?: boolean;
  treasureDir?: 1 | -1;
  treasureBaseY?: number;
  sparkleTimer?: number;
  blinkTargetX?: number;
  blinkTargetY?: number;
  /** Celestial Phase-Echo afterimage state (Void-Walker Sphynx delayed crossfire mirage). */
  echoX?: number;
  echoY?: number;
  echoTimer?: number;
  echoMaxTimer?: number;
  echoAngle?: number;
  /** Silk-rappel ceiling anchor X coordinate (Gloom-Fang Ambusher). */
  rappelAnchorX?: number;
  /** Scripted boss choreography & special attack state. */
  bossStepIndex?: number;
  bossLullTimer?: number;
  bossSpecialTelegraphMax?: number;
  bossSpecialRadius?: number;
  bossSpecialLanes?: number[];
  bossPerchIndex?: number;
  bossSlamState?: 'none' | 'telegraph' | 'plunge' | 'recover';
  bossSlamStartX?: number;
  bossSlamStartY?: number;
  bossSlamTargetX?: number;
  bossSlamTargetY?: number;
  bossSlamTimer?: number;
  bossSlamLocked?: boolean;
  bossSlamChainLeft?: number;
  bossStreamTimer?: number;
  bossStreamTick?: number;
  bossStreamAngle?: number;
  bossStreamDir?: number;
  /** 360° arena: slowly tracked bearing toward Barnaby that boss curtains/lane fans are centred on (falls back to PI/2). */
  bossAimAxis?: number;
  /** Close-quarters pulse state: punishes parking above / hugging a top-anchored boss. */
  bossCloseQuartersTimer?: number;
  bossCloseQuartersCharge?: number;
  bossSpecialChatterCount?: number;
  bossSpecialChatterCooldown?: number;
  /** Boss phase-transition invulnerability & post-setpiece stagger punish state (Arch-Baroness Nyx). */
  invulnTimer?: number;
  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  /** Deep Endless Dark (D-15+) brief spawn-in damage-reduction ward on elites/minibosses/bosses. */
  spawnWardTimer?: number;
  spawnWardMax?: number;
  staggerTimer?: number;
  staggerDamageMult?: number;
  phaseSetpieceDone?: 0 | 2 | 3;
  phaseSetpieceActive?: boolean;
  /** Deep Endless Dark swarm formation metadata (void_mite / void_locust). */
  swarmPackId?: number;
  swarmRibbonIndex?: number;
  swarmWrapCount?: number;
  swarmDir?: 1 | -1;
  /** Bastion British Shorthair rotating frontal Solar Shield arc (rad). */
  bastionShieldAngle?: number;
  bastionShieldHalfArc?: number;
  /** Visual-only animation timers (zero simulation/balance impact). */
  recoilTimer?: number;
  spawnAnimTimer?: number;
  phaseShiftTimer?: number;
  /** Bastion British Shorthair rotating frontal Solar Shield Arc. */
  shieldArcAngle?: number;
  shieldArcHalf?: number;
  /** Arch-Seraph Solarius Crown & Aspect state. */
  solariusCrown?: EternalLightCrown;
  solariusAspect?: 1 | 2;
  solariusPendulumDir?: 1 | -1;
  solariusChargeCue?: 'prism' | 'halo' | 'sundial' | 'choir';
  /** Anvil-Breaker Mythic Fracture debuff (non-stacking +dmg taken). */
  fractureTimer?: number;
  fractureBonus?: number;
  /** Deep Final Maw (M-20+) Sunken Apex specialized guest boss flags. */
  sunkenApex?: boolean;
  sunkenApexAbilityTimer?: number;
  sunkenApexMoveCount?: number;
  /** Deep Final Maw (M-40+) Echo Leviathan trigger tracker & Charybdis telegraph cue. */
  mawEchoTriggered?: boolean;
  mawEchoPhaseCount?: number;
  mawChargeCue?: 'jaw' | 'lantern' | 'vortex' | 'spiral';
  /** Endgame Bounty specialized encounter roles. */
  isStalker?: boolean;
  stalkerRetreatTimer?: number;
  isConvoyBarge?: boolean;
  isConvoyPod?: boolean;
  convoyPodIndex?: number;
  isBountyRival?: boolean;
  rivalStolenLoot?: LootDrop[];
  rivalEscapeTimer?: number;
  rivalMaxEscapeTimer?: number;
  rivalChasingLootId?: number;
  /** "Calloway's Ante" step 2: boosted snatch aggression (faster, longer stay, quicker volleys). */
  rivalRaid?: boolean;
  tetherPartnerId?: number;
  /** Rook Calloway duel state (`boss_rook`, Phase 5). See `enemies/rookDuelBoss.ts`. */
  rook?: RookDuelState;
}

/** One telegraphed strafing lane (a strip of width `halfWidth * 2` from A to B). */
export interface RookLane {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  halfWidth: number;
}

/** A decoy crate Rook drops in Phase 1; it bursts into a needle ring when he dives through it. */
export interface RookDecoyCrate {
  x: number;
  y: number;
  /** Seconds until it bursts on its own if Rook never reaches it. */
  fuse: number;
  maxFuse: number;
}

export interface RookDuelState {
  mode: 'enter' | 'prowl' | 'dive_tell' | 'dive' | 'lane_tell' | 'strafe' | 'regroup';
  /** Seconds left in the current mode. */
  timer: number;
  modeMax: number;
  /** Prowl orbit angle around the arena centre. */
  orbit: number;
  /** Current dive line (edge entry -> through the locked target -> out the far edge). */
  dive?: { edge: SpawnEdge; ax: number; ay: number; bx: number; by: number; t: number; dur: number };
  /** Dives left in the current chain. */
  divesLeft: number;
  lanes: RookLane[];
  laneIndex: number;
  /** Strafe progress along the current lane, 0..1. */
  laneT: number;
  decoys: RookDecoyCrate[];
  /** Attack cycle counter (drives the phase's pattern order). */
  cycle: number;
  /** Seconds between aimed card volleys while prowling. */
  volleyTimer: number;
  /** True while repositioning off-screen: no body contact (never an untelegraphed ram). */
  intangible: boolean;
  /** Increments with every new dive or lane telegraph (boss-audit reads it). */
  tellSerial: number;
}

export interface VolatileBlastHazard {
  x: number;
  y: number;
  radius: number;
  age: number;
  duration: number;
  damage: number;
  accuracy: number;
  shrapnelCount?: number;
  shrapnelAngleOffset?: number;
  shrapnelSpeed?: number;
  shrapnelDamage?: number;
}

export interface ActiveBountyRuntime {
  contract: BountyContract;
  scaling: BountyRunScaling;
  escrowItemCount: number;
  escrowOrbCount: number;
  escrowScrip: number;
  secondaryMutatorId?: BountyMutatorId | null;
  heistDoubled?: boolean;
  heistFlareSpawned?: boolean;
  convoyPodsBroken?: number;
  convoyPodsTotal?: number;
  bossRushStage?: number;
  bossRushQueue?: BountyBossKind[];
  stalkerSpawnedOnWave?: boolean;
  rivalSpawnedThisStage?: boolean;
  rivalStolenCount?: number;
  rivalSnatchChatterSent?: boolean;
  maxAttempts?: number;
}

export interface LootDrop {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  kind:
    | 'weapon'
    | 'module'
    | 'cube'
    | 'relic'
    | 'orb'
    | 'warrant'
    | 'shard'
    | 'seal'
    | 'signet'
    | 'catalyst';
  rarity: Rarity;
  itemLevel?: number;
  label: string;
  weapon?: WeaponItem;
  module?: ModuleItem;
  cube?: PowerCubeItem;
  relic?: DefensiveRelicItem;
  craftOrbId?: CraftOrbId;
  shardAmount?: number;
  sealAmount?: number;
  signetAmount?: number;
  catalystId?: MawCatalystId;
  tutorialPair?: 'ordnance' | 'defense';
}

export type ParticleShape =
  | 'dot'
  | 'spark'
  | 'smoke'
  | 'feather'
  | 'shard'
  | 'coin'
  | 'web'
  | 'ice_crystal'
  | 'acid_bubble';

export interface Particle {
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
  shape: ParticleShape;
  angle: number;
  spin: number;
}

export interface FloatingText {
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

export interface CloudPuff {
  x: number;
  y: number;
  rx: number;
  ry: number;
  speed: number;
  alpha: number;
  warm: boolean;
}

export interface MoveTouchState {
  id: number;
  originX: number;
  originY: number;
  currX: number;
  currY: number;
  dx: number;
  dy: number;
}

export interface AimTouchState {
  id: number;
  originX: number;
  originY: number;
  currX: number;
  currY: number;
  angle: number;
  engaged: boolean;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimAngle: number;
  bank: number;
  propAngle: number;
  scarfPhase: number;
  /** Cosmetic skim feedback: brief wing flutter after a near-miss (seconds) and which wing (+1 right / -1 left). */
  skimFlutterTimer: number;
  skimFlutterSide: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  esDelayTimer: number;
  evasionEntropy: number;
  aegisCooldown: number;
  scarfCooldown: number;
  coreMantleCooldown: number;
  soulShardCooldown: number;
  ghostwingBoostTimer: number;
  siphonThrottleTimer: number;
  shieldFlash: number;
  evadeRingTimer: number;
  invulnTimer: number;
  fireTimer: number;
  castBlockCursor: number;
  hitFlash: number;
  recoilTimer: number;
  webSlowed: boolean;
  webSlowMult: number;
  stillnessRatio: number;
  aimTargetX: number;
  aimTargetY: number;
  // Session 12B: Keystone Relic & Awakened Rank 3 runtime trackers
  solarAstrolabePulseCd: number;
  cathedralRefractorCd: number;
  ironcladBraceTimer: number;
  trenchDampenTimer: number;
  clockworkBossHits: number;
  dreadnoughtUsedLowPlate: boolean;
}

export interface ViewportMetrics {
  viewScale: number;
  viewOffsetX: number;
  viewOffsetY: number;
  dpr: number;
}

export type CollectedLootPayload =
  | { kind: 'weapon'; weapon: WeaponItem }
  | { kind: 'module'; module: ModuleItem }
  | { kind: 'cube'; cube: PowerCubeItem }
  | { kind: 'relic'; relic: DefensiveRelicItem }
  | { kind: 'orb'; craftOrbId: CraftOrbId }
  | { kind: 'warrant' }
  | { kind: 'shard'; amount: number }
  | { kind: 'seal'; amount: number }
  | { kind: 'signet'; amount: number }
  | { kind: 'catalyst'; catalystId: MawCatalystId };

export type EngineActBossKind =
  | 'boss_zeppelin'
  | 'boss_arachne'
  | 'boss_ignis'
  | 'boss_purrdition'
  | 'boss_nyx_void'
  | 'boss_maw_leviathan'
  | 'boss_solarius_light'
  | 'boss_vault_king'
  | 'boss_rook';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onLootCollected: (item: CollectedLootPayload) => void;
  onGameOver: (stats: RunStats) => void;
  onVictoryReady: (stats: RunStats) => void;
  onBaronDefeated?: (payload: {
    actNumber: number;
    stageIndex: 1 | 2 | 3 | 4;
    areaLevel: number;
    scripPurse: number;
  }) => void;
  onBaronSpawned?: () => void;
  onBaronEscaped?: () => void;
  onBountyRivalEvent?: (payload: {
    event: 'arrival' | 'snatched' | 'defeated' | 'escaped';
    stolenCount: number;
  }) => void;
  onBossSpawned?: (payload: {
    bossKind: EngineActBossKind;
    evolutionTier?: 1 | 2 | 3 | 4 | 5;
  }) => void;
  onBossPhaseShift?: (payload: {
    bossKind: EngineActBossKind;
    phase: 2 | 3;
    evolutionTier?: 1 | 2 | 3 | 4 | 5;
  }) => void;
  onBossSpecialChatter?: (payload: {
    bossKind: EngineActBossKind;
    attackId: string;
    castIndex: number;
    evolutionTier?: 1 | 2 | 3 | 4 | 5;
  }) => void;
  onBossDefeated?: (payload: {
    bossKind: EngineActBossKind;
    evolutionTier?: 1 | 2 | 3 | 4 | 5;
  }) => void;
  onOpenBazaarRequested?: () => void;
  onMawDepthCleared?: (payload: {
    depth: number;
    shardsBankedFromDepth: number;
    wasBossDepth: boolean;
  }) => void;
  onMawBossChaseDrop?: (payload: {
    depth: number;
    specialtyConsumed?: WeaponSpecialtyId;
    chassisDropped: boolean;
    orbsDropped: number;
  }) => void;
  onMawVoidInversionBreach?: (depth: number) => void;
  onSolariusBlueprintConsumed?: (specialty: WeaponSpecialtyId) => void;
}

export interface EngineWorldState {
  player: PlayerState;
  castPlan: CastPlan | null;
  defenseProfile: CompiledDefenseProfile;
  ownedRelicIds: Set<RelicId>;

  // Pre-allocated zero-GC pools
  playerBullets: PlayerBullet[];
  enemyBullets: EnemyBullet[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  fireZones: FireZone[];
  vortexZones: VortexZone[];
  arcBolts: ArcBolt[];
  blastRings: BlastRing[];
  playerBeams: PlayerBeam[];
  sirenDrops: SirenDrop[];
  bolaTethers: BolaTether[];
  activePlayerBulletCount: number;
  activeEnemyBulletCount: number;
  activeMineCount: number;
  spawnsThisFrame: number;
  chaffClearsThisSec: number;
  chaffClearWindowTimer: number;

  // Spatial hash grid for enemies
  enemyGrid: EnemyUnit[][];

  // Active gameplay entities
  enemies: EnemyUnit[];
  lootDrops: LootDrop[];
  clouds: CloudPuff[];

  // Wave & Progression state
  activeStage: StageConfig | null;
  allowedModuleIds: string[];
  biomeRegularKinds: [EnemyKind, EnemyKind, EnemyKind];
  nextEnemyId: number;
  nextLootId: number;
  wave: number;
  totalStageWaves: number;
  isEndless: boolean;
  waveSpawnQueue: WaveSpawnEntry[];
  waveSpawnTimer: number;
  waveClearDelay: number;
  waveClearGraceSec: number;
  waveBannerText: string | null;
  waveBannerTimer: number;
  bossLootWindowSec: number;
  victoryEmittedForBoss: boolean;
  /** Silent pre-boss first-intro arrival hold timer (suppresses both player & boss firing so opening exchange reads cleanly). */
  bossIntroHoldTimer: number;
  enableBossIntroHold: boolean;
  bossIntroSeenIds: Set<string>;

  // Random Wave Modifiers ("Sky Events") runtime state
  activeWaveModifier: WaveModifierSpec | null;
  lastWaveModifierId: WaveModifierId | null;
  campaignModifierCount: number;
  stageModifierTriggered: boolean;
  holdZone: HoldZoneState | null;
  treasureTracker: TreasureCatTracker | null;
  crackedBaron: CrackedBaronDock | null;
  awaitingBazaarWaveAdvance: boolean;
  baronSeenInActs: number[];
  baronDryStagesInAct: Record<number, number>;
  /** Pending edge spawns with their visible chevron countdown (every regular edge spawn). */
  spawnWarnings: SpawnEdgeWarning[];
  /** Current regular-spawn squadron (shared edge + bearing); see `nextSquadSpawn` in engine/spawnDirector.ts. */
  spawnSquad: { edge: SpawnEdge; bearing: number; entryX: number; entryY: number; remaining: number } | null;
  flakZones: FlakHazardZone[];
  flakCooldown: number;
  lavaFissures: LavaFissureHazard[];
  runeSeals: RuneSealHazard[];
  webSlowZones: WebSlowHazard[];
  activeHooks: EnemyHookState[];
  bossBeams: BossBeamHazard[];
  sanctuaryZones: SanctuaryZoneHazard[];
  mawLanterns: MawLanternHazard[];
  mawJawRails: MawJawRailHazard[];
  prismTripwires: PrismTripwireHazard[];
  haloMines: HaloMineHazard[];
  prismPylons: PrismPylonHazard[];
  solarSundials: SolarSundialHazard[];
  nextHookId: number;
  /** Global ICD throttling Noita on-hit/on-kill triggers against fragile swarm packs (Depth 21+). */
  swarmTriggerIcd: number;
  /** Tracks remaining living members per swarm pack so pack completion rolls 1 unified loot drop. */
  swarmPackRemaining: Record<number, number>;
  nextSwarmPackId: number;
  /** Direct Boss Sandbox flags — suppresses save mutation & Firestore telemetry. */
  isSandboxRun: boolean;
  sandboxStartPhase: 1 | 2 | 3;
  modifierClearCrateAwarded: boolean;
  waveRegularDropsSpawned: number;
  stageRegularDropsSpawned: number;
  stageWeaponsSpawned: number;
  dropsSinceWeapon: number;
  moduleDropsSinceProjectile: number;
  moduleDropsSinceTrigger: number;
  scriptedTutorialDropSpawned: boolean;
  scriptedDefenseDropSpawned: boolean;
  scriptedTutorialCollectedCount: number;
  scriptedDefenseCollectedCount: number;
  scriptedAct3ArmorMobSpawned: boolean;
  activeStageAlreadyCleared: boolean;

  // Stage-level telemetry (shared by in-game logger & headless bot)
  stageElapsedSec: number;
  stageCombatElapsedSec: number;
  stageDamageDealt: number;
  stageBossCombatElapsedSec: number;
  stageBossDamageDealt: number;
  stageDamageByProjectile: Partial<Record<ProjectileArchetype, number>>;
  stageShotsByProjectile: Partial<Record<ProjectileArchetype, number>>;
  stageHitsByProjectile: Partial<Record<ProjectileArchetype, number>>;
  stageDamageByDepth: [number, number, number, number];
  stageDamageByCategory: { direct: number; secondary: number; dotZone: number };
  stageDamageTakenRaw: number;
  stageDamageTakenHull: number;
  stageDamageTakenShield: number;
  stageDamageTakenBySource: Record<string, number>;
  stageHitsTaken: number;
  stageEvades: number;
  stageMinHullPct: number;
  stageWaveEvents: WaveModifierId[];
  stageDropsSpawned: StageDropTelemetry[];
  stageWeaponIlvlViolation: boolean;
  stageArmorBreaks: number;
  /** Shared stagger cooldown preventing multiple non-boss mobs from starting sub-second telegraphs simultaneously. */
  mobTelegraphStaggerTimer: number;
  /** Transient EnemyKind currently executing handler.update(), used to stamp ownerKind onto spawned projectiles & hazards. */
  activeEnemyUpdateKind: EnemyKind | null;

  // Endgame Bounties runtime state
  activeBounty: ActiveBountyRuntime | null;
  arenaBounds: ArenaBounds;
  crosswindTimer: number;
  crosswindDir: -1 | 0 | 1;
  crosswindStrength: number;
  volatileBlasts: VolatileBlastHazard[];
  empSqualls: EmpSquallHazard[];
  empSquallTimer: number;
  empJamTimer: number;
  empOverchargeTimer: number;
  twinLinkConduits: TwinLinkConduitHazard[];
  heistFlares: HeistFlareHazard[];
  stormEye: StormEyeHazard | null;
  doubleBossSpecialStaggerTimer: number;
  warrantDropContext: {
    eligible: boolean;
    stagesSinceWarrant: number;
    droppedThisRun: boolean;
  };

  // The Final Maw endless descent runtime state
  isFinalMawRun: boolean;
  mawDepth: number;
  mawStartDepth: number;
  mawTauntTier: 0 | 1 | 2 | 3;
  mawBonuses: CompiledMawBonuses | null;
  mawShardsRunTotal: number;
  mawShardsCurrentDepth: number;
  mawWaveShardsRemaining: number;
  mawUnlockedSpecialties: WeaponSpecialtyId[];
  mawPendingBlueprintPriority: WeaponSpecialtyId | null;
  mawBossDefeatedThisDepth: boolean;
  awaitingMawBossDecision: boolean;
  mawBossesSlainRun: number;
  mawChassisDroppedRun: number;
  mawOrbsDroppedRun: number;
  mawFirstM10ClearTriggered: boolean;
  mawPriorBestDepth: number;
  mawPriorVoidBreach: boolean;
  // Deep Final Maw (M-11+) events, bargains, mutations & Sunken Apex state
  mawActiveBargains: MawBargainId[];
  mawBargainOffers: MawBargainId[];
  mawActiveEvent: MawEventId | null;
  mawLegEventOffset: number;
  mawSirenTriggered: boolean;
  mawSonarTimer: number;
  mawSonarPulseRadius: number;
  mawVortexes: MawVortexHazard[];
  sirenBeacons: SirenBeaconHazard[];
  mawEchoPhantom: MawEchoPhantomState | null;
  mawActiveCatalysts: MawCatalystId[];
  mawCatalystDamageMult: number;
  mawCatalystBossDamageMult: number;
  mawSignetsRunTotal: number;
  mawStarterSignetGranted: boolean;
  mawSunkenApexBoss: Exclude<BountyBossKind, 'boss_vault_king'> | null;
  mawSunkenApexName: string | null;

  // The Eternal Light Spire runtime state
  isEternalLightRun: boolean;
  lightCrown: EternalLightCrown;
  lightStageIndex: number;
  lightSealsRunTotal: number;
  lightFirstClearBonusSeals: number;
  lightRelicsDroppedRun: number;
  lightCatalystsRunEarned: MawCatalystId[];
  lightFirstClearForStage: boolean;
  lightPriorHighestCrown: EternalLightCrown;
  lightPriorDefeatedCrown: 0 | EternalLightCrown;
  lightPendingBlueprintPriority: WeaponSpecialtyId | null;
  lightSolariusAspect?: 1 | 2;

  // Experimental Mythics runtime state
  experimentalMythics: boolean;
  mythicVolleyCounter: number;
  apexCapacitorSurgeTimer: number;
  apexCapacitorCritCounter: number;
  delayedMythicCasts: DelayedMythicCast[];

  // Juice, Visual Settings & Metrics
  projectileOutlines: boolean;
  /** Visual aid: draw Barnaby's hitbox core and wing capsule (Settings → Visuals). */
  showHitboxCore: boolean;
  playerProjectileOpacity: number;
  autoAimTargetId: number;
  hitstopTimer: number;
  shakeMagnitude: number;
  score: number;
  kills: number;
  lootCollectedCount: number;
  peakBullets: number;
  overchargeEvents: number;
  bossesDefeated: number;
  fpsSmoothed: number;
  hudEmitAccum: number;
  totalTime: number;
  /** Monotonic root-shot ID counter for ORD-R6 proc budget telemetry. */
  nextRootShotId: number;
  /** Lightweight resettable combat metrics consumed by scenarioAudit (ORD-R6 / ORD-R3). */
  metrics: {
    rootShotsFired: number;
    childVolleysByRootShot: Map<number, number>;
    statusAppsTotal: number;
    enemyShotsFired: number;
    contactHits: number;
    bulletsSlowed: number;
    regularEnemySec: number;
    regularFrozenSec: number;
    hullDamageTaken: number;
  };
}

/**
 * Resets all experimental / specialty projectile fields on a pooled PlayerBullet in-place
 * (zero allocations on the hot combat path).
 */
export function resetPlayerBulletExperimentalFields(slot: PlayerBullet): void {
  slot.bolaHalfSpan = 0;
  slot.spinAngle = 0;
  slot.orbitRadius = 0;
  slot.orbitAngularSpeed = 0;
  slot.orbitAngle = 0;
  slot.orbitDetached = false;
  slot.orbitHitCooldown = 0.34;
  slot.orbitHitResetTimer = 0;
  slot.chaffClearCap = 0;
  slot.chaffClearChance = 0;
  slot.chaffClearedCount = 0;
  slot.chaffDamagePerClear = 0;
  slot.rimeStacksOnHit = 0;
  slot.rimeFractureCount = 0;
  slot.rimeFractureDmgMult = 0;
  slot.spireRadius = 0;
  slot.spirePulseCount = 0;
  slot.spirePulseInterval = 0;
  slot.spirePulsesFired = 0;
  slot.spirePulsesLeft = 0;
  slot.spirePulseTimer = 0;
  slot.spireAnchored = false;
  slot.spireNovaShards = 0;
  slot.pincerSide = 0;
  slot.pincerPairAngle = 0;
  slot.pincerTravelTime = 0;
  slot.pincerArcSpanPx = 0;
  slot.pincerTargetDist = 0;
  slot.pincerClapDone = false;
  slot.pincerClapBonusMult = 0;
  slot.pincerShatterPotency = 0;
  slot.shatterBonusMult = 0;
  slot.shatterSplintersAdd = 0;
  slot.corrosiveStacksOnHit = 0;
  slot.corrosiveDpsMult = 0;
  slot.corrosiveSplashRadius = 0;
  slot.bellowsBaseRadius = 0;
  slot.bellowsMaxRadius = 0;
  slot.waspCorrodedBonusPerStack = 0;
  slot.waspWingPhase = 0;
  slot.waspWeavePhase = 0;
  slot.corrosiveTickSpeedMult = 0;
  slot.corrosiveBoilMult = 0;
  slot.corkscrewAmplitude = 0;
  slot.corkscrewFrequency = 0;
  slot.corkscrewPhase = 0;
  slot.corkscrewPrevOffset = 0;
  slot.afterburnerDelay = 0;
  slot.afterburnerSpeedMult = 1;
  slot.afterburnerDamageBonus = 0;
  slot.afterburnerIgnited = false;
  slot.concussiveVulnBonus = 0;
  slot.staticChainJumps = 0;
  slot.staticChainRange = 0;
  slot.staticChainDamageMult = 0;
  slot.chargeOnHit = 0;
  slot.ballZapTimer = 0;
  slot.ballZapInterval = 0;
  slot.ballZapRange = 0;
  slot.ballZapTargets = 0;
  slot.ballZapDamageMult = 0;
  slot.ballReaimBounces = 0;
  slot.rootShotId = 0;
  slot.fractureDuration = 0;
  slot.fractureBonusMult = 0;
  slot.pierceDamageRamp = 0;
  slot.pierceDamageRampMax = 0;
  slot.eliteBossBonusMult = 0;
  slot.piercesCompleted = 0;
  slot.resonantStatusBonusMult = 0;
  slot.isMythicGhost = false;
  slot.bounceTriggerIcd = 0;
  slot.rehitCooldownIds.length = 0;
  slot.rehitCooldownUntil.length = 0;
}

/**
 * Single source of truth for pooled PlayerBullet default values.
 */
export function createDefaultPlayerBullet(): PlayerBullet {
  const slot: PlayerBullet = {
    active: false,
    x: 0,
    y: 0,
    originX: 0,
    originY: 0,
    vfxSeed: 0,
    vx: 0,
    vy: 0,
    angle: 0,
    speed: 0,
    baseSpeed: 0,
    radius: 5,
    damage: 10,
    baseDamage: 10,
    pierce: 0,
    bounces: 0,
    bounceStacks: 0,
    homing: 0,
    homingMaxTurnRad: 0,
    homingTurnUsedRad: 0,
    lifetime: 1,
    age: 0,
    explosionRadius: 0,
    projectileType: 'rivet',
    sourceArchetype: 'rivet',
    isShrapnel: false,
    critChance: 0,
    critMult: 1,
    accelMult: 0,
    proximityRadius: 0,
    shrapnelCount: 0,
    shrapnelDamageMult: 0,
    igniteDpsMult: 0,
    igniteDuration: 0,
    burningBonusMult: 0,
    chainJumps: 0,
    chainRange: 0,
    chainFalloff: 0.75,
    loneBonusMult: 0,
    bounceDamageRamp: 0,
    bounceSpeedRamp: 0,
    maxBounceStacks: 0,
    zoneRadius: 0,
    zoneDuration: 0,
    zoneDpsMult: 0,
    zoneTriggerIcdSec: 0.45,
    returnApexSec: 0,
    returnDamageBonus: 0,
    hasReversed: false,
    launchAngle: 0,
    mineArmDelay: 0,
    mineTriggerRadius: 0,
    mineArmed: false,
    vortexRadius: 0,
    vortexDuration: 0,
    vortexPullSpeed: 0,
    vortexDpsMult: 0,
    vortexBossBonusMult: 0,
    forkCount: 0,
    forkDamageMult: 0,
    forkDepth: 0,
    slagSplitCount: 0,
    slagDamageMult: 0,
    scorchedDuration: 0,
    scorchedBonusMult: 0,
    sunderDuration: 0,
    sunderBonusMult: 0,
    wispCount: 0,
    wispDamageMult: 0,
    armorShredMult: 0,
    bounceTriggersUsed: 0,
    bolaHalfSpan: 0,
    spinAngle: 0,
    orbitRadius: 0,
    orbitAngularSpeed: 0,
    orbitAngle: 0,
    orbitDetached: false,
    orbitHitCooldown: 0.34,
    orbitHitResetTimer: 0,
    chaffClearCap: 0,
    chaffClearChance: 0,
    chaffClearedCount: 0,
    chaffDamagePerClear: 0,
    rimeStacksOnHit: 0,
    rimeFractureCount: 0,
    rimeFractureDmgMult: 0,
    spireRadius: 0,
    spirePulseCount: 0,
    spirePulseInterval: 0,
    spirePulsesFired: 0,
    spirePulsesLeft: 0,
    spirePulseTimer: 0,
    spireAnchored: false,
    spireNovaShards: 0,
    pincerSide: 0,
    pincerPairAngle: 0,
    pincerTravelTime: 0,
    pincerArcSpanPx: 0,
    pincerTargetDist: 0,
    pincerClapDone: false,
    pincerClapBonusMult: 0,
    pincerShatterPotency: 0,
    shatterBonusMult: 0,
    shatterSplintersAdd: 0,
    corrosiveStacksOnHit: 0,
    corrosiveDpsMult: 0,
    corrosiveSplashRadius: 0,
    bellowsBaseRadius: 0,
    bellowsMaxRadius: 0,
    waspCorrodedBonusPerStack: 0,
    waspWingPhase: 0,
    waspWeavePhase: 0,
    corrosiveTickSpeedMult: 0,
    corrosiveBoilMult: 0,
    corkscrewAmplitude: 0,
    corkscrewFrequency: 0,
    corkscrewPhase: 0,
    corkscrewPrevOffset: 0,
    afterburnerDelay: 0,
    afterburnerSpeedMult: 1,
    afterburnerDamageBonus: 0,
    afterburnerIgnited: false,
    concussiveVulnBonus: 0,
    staticChainJumps: 0,
    staticChainRange: 0,
    staticChainDamageMult: 0,
    chargeOnHit: 0,
    ballZapTimer: 0,
    ballZapInterval: 0,
    ballZapRange: 0,
    ballZapTargets: 0,
    ballZapDamageMult: 0,
    ballReaimBounces: 0,
    rootShotId: 0,
    fractureDuration: 0,
    fractureBonusMult: 0,
    pierceDamageRamp: 0,
    pierceDamageRampMax: 0,
    eliteBossBonusMult: 0,
    piercesCompleted: 0,
    resonantStatusBonusMult: 0,
    isMythicGhost: false,
    depth: 0,
    overchargeLevel: 0,
    triggers: [],
    timerFired: false,
    pulseTimer: 0,
    pulsesFired: 0,
    expireFired: false,
    onKillProcs: 0,
    lastHitEnemyId: -1,
    hitEnemyIds: [],
    bounceTriggerIcd: 0,
    rehitCooldownIds: [],
    rehitCooldownUntil: [],
  };
  return slot;
}

export function createInitialWorldState(): EngineWorldState {
  const emptyDef = createEmptyDefenseState();
  const defenseProfile = compileDefenseProfile(emptyDef.grid, emptyDef.equippedRelics);

  const playerBullets: PlayerBullet[] = [];
  for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
    playerBullets.push(createDefaultPlayerBullet());
  }

  const fireZones: FireZone[] = [];
  for (let i = 0; i < MAX_FIRE_ZONES; i += 1) {
    fireZones.push({
      active: false,
      x: 0,
      y: 0,
      radius: 82,
      dps: 14,
      age: 0,
      duration: 2.8,
      overcharged: false,
      seed: i * 1.37,
      expireTriggers: [],
      expireAimAngle: -Math.PI / 2,
      hitTriggers: [],
      critTriggers: [],
      pulseTriggers: [],
      critChance: 0,
      hitIcdSec: 0.45,
      hitIcdRemaining: 0,
      pulseTimer: 0,
      pulsesFired: 0,
      staticChainJumps: 0,
      staticChainRange: 0,
      staticChainDamageMult: 0,
      staticIcdRemaining: 0,
    });
  }

  const vortexZones: VortexZone[] = [];
  for (let i = 0; i < MAX_VORTEX_ZONES; i += 1) {
    vortexZones.push({
      active: false,
      x: 0,
      y: 0,
      radius: 58,
      dps: 14,
      pullSpeed: 52,
      bossBonusMult: 0.2,
      age: 0,
      duration: 2.2,
      tickAccum: 0,
      overcharged: false,
      seed: i * 1.91,
      expireTriggers: [],
      expireAimAngle: -Math.PI / 2,
      hitTriggers: [],
      critTriggers: [],
      pulseTriggers: [],
      critChance: 0,
      hitIcdSec: 0.45,
      hitIcdRemaining: 0,
      pulseTimer: 0,
      pulsesFired: 0,
      staticChainJumps: 0,
      staticChainRange: 0,
      staticChainDamageMult: 0,
      staticIcdRemaining: 0,
    });
  }

  const playerBeams: PlayerBeam[] = [];
  for (let i = 0; i < MAX_PLAYER_BEAMS; i += 1) {
    playerBeams.push({
      active: false,
      ptsX: [0, 0, 0, 0, 0],
      ptsY: [0, 0, 0, 0, 0],
      ptCount: 0,
      width: 14,
      age: 0,
      maxAge: 0.16,
      overcharged: false,
    });
  }

  const sirenDrops: SirenDrop[] = [];
  for (let i = 0; i < MAX_SIREN_DROPS; i += 1) {
    sirenDrops.push({
      active: false,
      targetX: 0,
      targetY: 0,
      age: 0,
      delay: 0.44,
      radius: 82,
      damage: 20,
      critChance: 0,
      critMult: 1.5,
      armorShredMult: 0.65,
      concussiveVulnBonus: 0,
      burningBonusMult: 0,
      igniteDpsMult: 0,
      igniteDuration: 0,
      staticChainJumps: 0,
      staticChainRange: 0,
      staticChainDamageMult: 0,
      chargeOnHit: 0,
      rimeStacksOnHit: 0,
      shatterBonusMult: 0,
      shatterSplintersAdd: 0,
      corrosiveStacksOnHit: 0,
      corrosiveDpsMult: 0,
      corrosiveTickSpeedMult: 0,
      corrosiveBoilMult: 0,
      overcharged: false,
      depth: 0,
      rootShotId: 0,
      sourceArchetype: 'siren',
      triggers: [],
      angle: -Math.PI / 2,
    });
  }

  const bolaTethers: BolaTether[] = [];
  for (let i = 0; i < MAX_BOLA_TETHERS; i += 1) {
    bolaTethers.push({
      active: false,
      enemyAId: -1,
      enemyBId: -1,
      timer: 0,
      maxTimer: 1.8,
      sharePct: 0.28,
      snapDamage: 0,
      depth: 0,
    });
  }

  const arcBolts: ArcBolt[] = [];
  for (let i = 0; i < MAX_ARC_BOLTS; i += 1) {
    arcBolts.push({
      active: false,
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 0,
      age: 0,
      maxAge: 0.14,
      overcharged: false,
      seed: i * 2.13,
    });
  }

  const blastRings: BlastRing[] = [];
  for (let i = 0; i < MAX_BLAST_RINGS; i += 1) {
    blastRings.push({
      active: false,
      x: 0,
      y: 0,
      maxRadius: 60,
      age: 0,
      maxAge: 0.24,
      color: '#F59E0B',
      isFriendly: true,
      shape: 'circle',
    });
  }

  const enemyBullets: EnemyBullet[] = [];
  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    enemyBullets.push({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      baseVx: 0,
      baseVy: 0,
      angle: 0,
      radius: 5,
      lifetime: 4,
      style: 'crimson_orb',
      damage: 14,
      accuracy: 110,
      isHeavy: false,
      isBoss: false,
      splitStyle: undefined,
      splitCount: 0,
      splitSpeed: 0,
      waveAmp: 0,
      waveFreq: 0,
      wavePhase: 0,
      waveAge: 0,
      piercesPlayer: false,
      hasHitPlayer: false,
      skimmed: false,
      ownerKind: undefined,
      bouncesRemaining: 0,
      sickleBrakeAt: 0,
      sickleAccelSpeed: 0,
      sickleCurveRad: 0,
      sickleAge: 0,
      sickleCurved: false,
      chaffImmuneTimer: 0,
    });
  }

  const particles: Particle[] = [];
  for (let i = 0; i < PARTICLE_CAP; i += 1) {
    particles.push({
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
      shape: 'dot',
      angle: 0,
      spin: 0,
    });
  }

  const floatingTexts: FloatingText[] = [];
  for (let i = 0; i < FLOATING_TEXT_CAP; i += 1) {
    floatingTexts.push({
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

  const enemyGrid: EnemyUnit[][] = [];
  for (let i = 0; i < GRID_COLS * GRID_ROWS; i += 1) {
    enemyGrid.push([]);
  }

  const world: EngineWorldState = {
    player: {
      x: WORLD_W * 0.25,
      y: WORLD_H * 0.5,
      vx: 0,
      vy: 0,
      aimAngle: 0,
      bank: 0,
      propAngle: 0,
      scarfPhase: 0,
      skimFlutterTimer: 0,
      skimFlutterSide: 1,
      hp: BASE_HULL_HP,
      maxHp: BASE_HULL_HP,
      shield: 0,
      maxShield: 0,
      esDelayTimer: 0,
      evasionEntropy: 47,
      aegisCooldown: 0,
      scarfCooldown: 0,
      coreMantleCooldown: 0,
      soulShardCooldown: 0,
      ghostwingBoostTimer: 0,
      siphonThrottleTimer: 0,
      shieldFlash: 0,
      evadeRingTimer: 0,
      invulnTimer: 0,
      fireTimer: 0,
      castBlockCursor: 0,
      hitFlash: 0,
      recoilTimer: 0,
      webSlowed: false,
      webSlowMult: 1,
      stillnessRatio: 0,
      aimTargetX: WORLD_W * 0.5,
      aimTargetY: WORLD_H * 0.35,
      solarAstrolabePulseCd: 0,
      cathedralRefractorCd: 0,
      ironcladBraceTimer: 0,
      trenchDampenTimer: 0,
      clockworkBossHits: 0,
      dreadnoughtUsedLowPlate: false,
    },
    castPlan: null,
    defenseProfile,
    ownedRelicIds: new Set<RelicId>(),
    playerBullets,
    enemyBullets,
    particles,
    floatingTexts,
    fireZones,
    vortexZones,
    arcBolts,
    blastRings,
    playerBeams,
    sirenDrops,
    bolaTethers,
    activePlayerBulletCount: 0,
    activeEnemyBulletCount: 0,
    activeMineCount: 0,
    spawnsThisFrame: 0,
    chaffClearsThisSec: 0,
    chaffClearWindowTimer: 0,
    enemyGrid,
    enemies: [],
    lootDrops: [],
    clouds: [],
    activeStage: null,
    allowedModuleIds: [],
    biomeRegularKinds: ['tabby_scout', 'calico_bomber', 'siamese_sniper'],
    nextEnemyId: 1,
    nextLootId: 1,
    wave: 1,
    totalStageWaves: 3,
    isEndless: false,
    waveSpawnQueue: [],
    waveSpawnTimer: 0,
    waveClearDelay: 0,
    waveClearGraceSec: 2.0,
    waveBannerText: null,
    waveBannerTimer: 0,
    bossLootWindowSec: 0,
    victoryEmittedForBoss: false,
    bossIntroHoldTimer: 0,
    enableBossIntroHold: false,
    bossIntroSeenIds: new Set<string>(),
    activeWaveModifier: null,
    lastWaveModifierId: null,
    campaignModifierCount: 0,
    stageModifierTriggered: false,
    holdZone: null,
    treasureTracker: null,
    crackedBaron: null,
    awaitingBazaarWaveAdvance: false,
    baronSeenInActs: [],
    baronDryStagesInAct: {},
    spawnWarnings: [],
    spawnSquad: null,
    flakZones: [],
    flakCooldown: 0,
    lavaFissures: [],
    runeSeals: [],
    webSlowZones: [],
    activeHooks: [],
    bossBeams: [],
    sanctuaryZones: [],
    mawLanterns: [],
    mawJawRails: [],
    prismTripwires: [],
    haloMines: [],
    prismPylons: [],
    solarSundials: [],
    nextHookId: 1,
    swarmTriggerIcd: 0,
    swarmPackRemaining: {},
    nextSwarmPackId: 1,
    isSandboxRun: false,
    sandboxStartPhase: 1,
    modifierClearCrateAwarded: false,
    waveRegularDropsSpawned: 0,
    stageRegularDropsSpawned: 0,
    stageWeaponsSpawned: 0,
    dropsSinceWeapon: 0,
    moduleDropsSinceProjectile: 0,
    moduleDropsSinceTrigger: 0,
    scriptedTutorialDropSpawned: false,
    scriptedDefenseDropSpawned: false,
    scriptedTutorialCollectedCount: 0,
    scriptedDefenseCollectedCount: 0,
    scriptedAct3ArmorMobSpawned: false,
    activeStageAlreadyCleared: false,
    stageElapsedSec: 0,
    stageCombatElapsedSec: 0,
    stageDamageDealt: 0,
    stageBossCombatElapsedSec: 0,
    stageBossDamageDealt: 0,
    stageDamageByProjectile: {},
    stageShotsByProjectile: {},
    stageHitsByProjectile: {},
    stageDamageByDepth: [0, 0, 0, 0],
    stageDamageByCategory: { direct: 0, secondary: 0, dotZone: 0 },
    stageDamageTakenRaw: 0,
    stageDamageTakenHull: 0,
    stageDamageTakenShield: 0,
    stageDamageTakenBySource: {},
    stageHitsTaken: 0,
    stageEvades: 0,
    stageMinHullPct: 100,
    stageWaveEvents: [],
    stageDropsSpawned: [],
    stageWeaponIlvlViolation: false,
    stageArmorBreaks: 0,
    mobTelegraphStaggerTimer: 0,
    activeEnemyUpdateKind: null,
    activeBounty: null,
    arenaBounds: { ...DEFAULT_ARENA_BOUNDS },
    crosswindTimer: 0,
    crosswindDir: 0,
    crosswindStrength: 0,
    volatileBlasts: [],
    empSqualls: [],
    empSquallTimer: 5.5,
    empJamTimer: 0,
    empOverchargeTimer: 0,
    twinLinkConduits: [],
    heistFlares: [],
    stormEye: null,
    doubleBossSpecialStaggerTimer: 0,
    warrantDropContext: {
      eligible: false,
      stagesSinceWarrant: 0,
      droppedThisRun: false,
    },
    isFinalMawRun: false,
    mawDepth: 1,
    mawStartDepth: 1,
    mawTauntTier: 0,
    mawBonuses: null,
    mawShardsRunTotal: 0,
    mawShardsCurrentDepth: 0,
    mawWaveShardsRemaining: 0,
    mawUnlockedSpecialties: [],
    mawPendingBlueprintPriority: null,
    mawBossDefeatedThisDepth: false,
    awaitingMawBossDecision: false,
    mawBossesSlainRun: 0,
    mawChassisDroppedRun: 0,
    mawOrbsDroppedRun: 0,
    mawFirstM10ClearTriggered: false,
    mawPriorBestDepth: 0,
    mawPriorVoidBreach: false,
    mawActiveBargains: [],
    mawBargainOffers: [],
    mawActiveEvent: null,
    mawLegEventOffset: 1,
    mawSirenTriggered: false,
    mawSonarTimer: 0,
    mawSonarPulseRadius: 0,
    mawVortexes: [],
    sirenBeacons: [],
    mawEchoPhantom: null,
    mawActiveCatalysts: [],
    mawCatalystDamageMult: 1,
    mawCatalystBossDamageMult: 1,
    mawSignetsRunTotal: 0,
    mawStarterSignetGranted: false,
    mawSunkenApexBoss: null,
    mawSunkenApexName: null,
    isEternalLightRun: false,
    lightCrown: 1,
    lightStageIndex: 1,
    lightSealsRunTotal: 0,
    lightFirstClearBonusSeals: 0,
    lightRelicsDroppedRun: 0,
    lightCatalystsRunEarned: [],
    lightFirstClearForStage: false,
    lightPriorHighestCrown: 1,
    lightPriorDefeatedCrown: 0,
    lightPendingBlueprintPriority: null,
    lightSolariusAspect: undefined,
    experimentalMythics: false,
    mythicVolleyCounter: 0,
    apexCapacitorSurgeTimer: 0,
    apexCapacitorCritCounter: 0,
    delayedMythicCasts: [],
    projectileOutlines: false,
    showHitboxCore: false,
    playerProjectileOpacity: 1.0,
    autoAimTargetId: -1,
    hitstopTimer: 0,
    shakeMagnitude: 0,
    score: 0,
    kills: 0,
    lootCollectedCount: 0,
    peakBullets: 0,
    overchargeEvents: 0,
    bossesDefeated: 0,
    fpsSmoothed: 60,
    hudEmitAccum: 0,
    totalTime: 0,
    nextRootShotId: 1,
    metrics: {
      rootShotsFired: 0,
      childVolleysByRootShot: new Map<number, number>(),
      statusAppsTotal: 0,
      enemyShotsFired: 0,
      contactHits: 0,
      bulletsSlowed: 0,
      regularEnemySec: 0,
      regularFrozenSec: 0,
      hullDamageTaken: 0,
    },
  };

  initWorldClouds(world);
  return world;
}

export function clearWorldPools(world: EngineWorldState): void {
  for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) world.playerBullets[i].active = false;
  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) world.enemyBullets[i].active = false;
  for (let i = 0; i < PARTICLE_CAP; i += 1) world.particles[i].active = false;
  for (let i = 0; i < FLOATING_TEXT_CAP; i += 1) world.floatingTexts[i].active = false;
  for (let i = 0; i < MAX_FIRE_ZONES; i += 1) {
    world.fireZones[i].active = false;
    world.fireZones[i].expireTriggers = [];
  }
  for (let i = 0; i < MAX_VORTEX_ZONES; i += 1) {
    world.vortexZones[i].active = false;
    world.vortexZones[i].expireTriggers = [];
  }
  for (let i = 0; i < MAX_ARC_BOLTS; i += 1) world.arcBolts[i].active = false;
  for (let i = 0; i < MAX_BLAST_RINGS; i += 1) world.blastRings[i].active = false;
  for (let i = 0; i < MAX_PLAYER_BEAMS; i += 1) world.playerBeams[i].active = false;
  for (let i = 0; i < MAX_SIREN_DROPS; i += 1) {
    world.sirenDrops[i].active = false;
    world.sirenDrops[i].triggers = [];
  }
  for (let i = 0; i < MAX_BOLA_TETHERS; i += 1) {
    world.bolaTethers[i].active = false;
  }
  world.activePlayerBulletCount = 0;
  world.activeEnemyBulletCount = 0;
  world.activeMineCount = 0;
  world.chaffClearsThisSec = 0;
  world.chaffClearWindowTimer = 0;
  world.mythicVolleyCounter = 0;
  world.apexCapacitorSurgeTimer = 0;
  world.apexCapacitorCritCounter = 0;
  world.delayedMythicCasts.length = 0;
  world.nextRootShotId = 1;
  world.metrics.rootShotsFired = 0;
  world.metrics.childVolleysByRootShot.clear();
  world.metrics.statusAppsTotal = 0;
  world.metrics.enemyShotsFired = 0;
  world.metrics.contactHits = 0;
  world.metrics.bulletsSlowed = 0;
  world.metrics.regularEnemySec = 0;
  world.metrics.regularFrozenSec = 0;
  world.metrics.hullDamageTaken = 0;
}

export function initWorldClouds(world: EngineWorldState): void {
  world.clouds = [];
  for (let i = 0; i < 18; i += 1) {
    world.clouds.push({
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

export function updateWorldClouds(world: EngineWorldState, dt: number): void {
  // Scroll clouds top-to-bottom so the sky matches flying upward into incoming squadrons
  for (const c of world.clouds) {
    c.y += c.speed * 1.15 * dt;
    if (c.y - c.ry > WORLD_H + 20) {
      c.y = -c.ry - 20;
      c.x = Math.random() * WORLD_W;
    }
  }
}

export function rebuildEnemySpatialGrid(world: EngineWorldState): void {
  for (let i = 0; i < world.enemyGrid.length; i += 1) {
    world.enemyGrid[i].length = 0;
  }

  for (const e of world.enemies) {
    const minCol = Math.max(0, Math.floor((e.x - e.radius) / CELL_SIZE));
    const maxCol = Math.min(GRID_COLS - 1, Math.floor((e.x + e.radius) / CELL_SIZE));
    const minRow = Math.max(0, Math.floor((e.y - e.radius) / CELL_SIZE));
    const maxRow = Math.min(GRID_ROWS - 1, Math.floor((e.y + e.radius) / CELL_SIZE));

    for (let r = minRow; r <= maxRow; r += 1) {
      const rowOff = r * GRID_COLS;
      for (let c = minCol; c <= maxCol; c += 1) {
        world.enemyGrid[rowOff + c].push(e);
      }
    }
  }
}

export function findNearestEnemy(
  world: EngineWorldState,
  x: number,
  y: number,
  excludeId = -1,
  excludeIds?: readonly number[]
): EnemyUnit | null {
  let best: EnemyUnit | null = null;
  let bestD2 = Infinity;
  for (const e of world.enemies) {
    if (e.hp <= 0 || e.id === excludeId) continue;
    if (excludeIds && excludeIds.length > 0 && excludeIds.includes(e.id)) continue;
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

/**
 * Selects the best living target for predictive auto-aim and sky-drop lock-on:
 * prioritizes hittable (in-bounds and vulnerable) enemies over invulnerable or
 * still-entering off-screen enemies so Barnaby never wastes volleys into arena walls.
 */
export function findAutoAimTarget(
  world: EngineWorldState,
  x: number,
  y: number
): EnemyUnit | null {
  const ab = world.arenaBounds;
  let best: EnemyUnit | null = null;
  let bestTier = 99;
  let bestD2 = Infinity;

  for (let i = 0; i < world.enemies.length; i += 1) {
    const e = world.enemies[i];
    if (e.hp <= 0) continue;
    const pad = e.radius * 0.5;
    const inBounds =
      e.x >= ab.minX - pad &&
      e.x <= ab.maxX + pad &&
      e.y >= ab.minY - pad &&
      e.y <= ab.maxY + pad;
    const invuln = (e.invulnTimer ?? 0) > 0;
    const tier = inBounds ? (invuln ? 1 : 0) : invuln ? 3 : 2;

    if (tier > bestTier) continue;
    const dx = e.x - x;
    const dy = e.y - y;
    const d2 = dx * dx + dy * dy;
    if (tier < bestTier || d2 < bestD2) {
      bestTier = tier;
      bestD2 = d2;
      best = e;
    }
  }
  return best;
}

export function formatEnemyBulletSource(b: EnemyBullet): string {
  if (b.ownerKind) {
    if (b.style === 'giant_yarn_ball') {
      return `${b.ownerKind}.giant_yarn_ball`;
    }
    return `${b.ownerKind}.shot`;
  }
  return b.isBoss ? `boss_${b.style}` : `bullet_${b.style}`;
}

export function spawnEnemyBullet(
  world: EngineWorldState,
  x: number,
  y: number,
  angle: number,
  speed: number,
  radius: number,
  style: EnemyBulletStyle,
  attack: { damage: number; accuracy: number; isHeavy: boolean; isBoss: boolean },
  lifetime = 6.5,
  splitSpec?: { style: EnemyBulletStyle; count: number; speed: number },
  waveSpec?: { amp: number; freq: number; phase?: number },
  piercesPlayer = false,
  ownerKind?: EnemyKind,
  celestialSpec?: {
    bouncesRemaining?: number;
    sickleBrakeAt?: number;
    sickleAccelSpeed?: number;
    sickleCurveRad?: number;
  }
): void {
  const overcharged = hasActiveBountyMutator(world, 'overcharged_munitions');
  const effectiveSpeed = speed * ENEMY_BULLET_SPEED_MULT * (overcharged ? 1.16 : 1.0);
  const effectiveDamage = overcharged
    ? Math.max(1, Math.round(attack.damage * 1.14))
    : attack.damage;
  const ricochetExtra =
    attack.isHeavy &&
    !celestialSpec?.bouncesRemaining &&
    hasActiveBountyMutator(world, 'ricochet_walls')
      ? 1
      : 0;
  const bvx = Math.cos(angle) * effectiveSpeed;
  const bvy = Math.sin(angle) * effectiveSpeed;
  const resolvedOwner = ownerKind ?? world.activeEnemyUpdateKind ?? undefined;
  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = world.enemyBullets[i];
    if (!b.active) {
      b.active = true;
      b.x = x;
      b.y = y;
      b.angle = angle;
      b.vx = bvx;
      b.vy = bvy;
      b.baseVx = bvx;
      b.baseVy = bvy;
      b.radius = radius;
      b.style = style;
      b.damage = effectiveDamage;
      b.accuracy = attack.accuracy;
      b.isHeavy = attack.isHeavy;
      b.isBoss = attack.isBoss;
      b.lifetime = lifetime;
      b.splitStyle = splitSpec?.style;
      b.splitCount = splitSpec?.count ?? 0;
      b.splitSpeed = splitSpec?.speed ?? 0;
      b.waveAmp = waveSpec?.amp ?? 0;
      b.waveFreq = waveSpec?.freq ?? 0;
      b.wavePhase = waveSpec?.phase ?? 0;
      b.waveAge = 0;
      b.piercesPlayer = piercesPlayer;
      b.hasHitPlayer = false;
      b.skimmed = false;
      b.ownerKind = resolvedOwner;
      b.bouncesRemaining = (celestialSpec?.bouncesRemaining ?? 0) + ricochetExtra;
      b.sickleBrakeAt = celestialSpec?.sickleBrakeAt ?? 0;
      b.sickleAccelSpeed = celestialSpec?.sickleAccelSpeed ?? 0;
      b.sickleCurveRad = celestialSpec?.sickleCurveRad ?? 0;
      b.sickleAge = 0;
      b.sickleCurved = false;
      b.chaffImmuneTimer = 0;
      world.activeEnemyBulletCount += 1;
      world.metrics.enemyShotsFired += 1;
      return;
    }
  }
}

export function clearEnemyBulletsNear(
  world: EngineWorldState,
  cx: number,
  cy: number,
  radius: number
): void {
  const r2 = radius * radius;
  const isFullWipe = radius >= 300;
  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = world.enemyBullets[i];
    if (!b.active) continue;
    // Small on-hit invuln/relic clears should not vanish a colossal rolling boss sphere mid-flight
    if (!isFullWipe && b.piercesPlayer && b.radius >= 60) continue;
    const dx = b.x - cx;
    const dy = b.y - cy;
    if (dx * dx + dy * dy <= r2) {
      b.active = false;
      world.activeEnemyBulletCount = Math.max(0, world.activeEnemyBulletCount - 1);
      spawnParticle(world, b.x, b.y, 0, 0, 3, 0.22, '#FDA4AF', 0.9);
    }
  }
}

/** Removes every enemy flagged `pendingRemoval` in one pass (called once at the end of each engine tick). */
export function compactEnemies(world: EngineWorldState): void {
  const list = world.enemies;
  let write = 0;
  for (let read = 0; read < list.length; read += 1) {
    const e = list[read];
    if (!e.pendingRemoval) {
      list[write] = e;
      write += 1;
    }
  }
  list.length = write;
}

/** Live (not pending removal) enemy count — use instead of `world.enemies.length` inside a tick. */
export function countLiveEnemies(world: EngineWorldState): number {
  let n = 0;
  for (let i = 0; i < world.enemies.length; i += 1) {
    if (!world.enemies[i].pendingRemoval) n += 1;
  }
  return n;
}

export function spawnParticle(
  world: EngineWorldState,
  x: number,
  y: number,
  vx: number,
  vy: number,
  size: number,
  maxAge: number,
  color: string,
  drag = 0.93,
  shape: ParticleShape = 'dot',
  angle = 0,
  spin = 0
): void {
  for (let i = 0; i < PARTICLE_CAP; i += 1) {
    const pt = world.particles[i];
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
      pt.shape = shape;
      pt.angle = angle;
      pt.spin = spin;
      return;
    }
  }
}

export function spawnExplosionParticles(
  world: EngineWorldState,
  x: number,
  y: number,
  color: string,
  count: number
): void {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const spd = 55 + Math.random() * 210;
    spawnParticle(
      world,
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

export function spawnFloatingText(
  world: EngineWorldState,
  x: number,
  y: number,
  text: string,
  color: string,
  scale = 1
): void {
  for (let i = 0; i < FLOATING_TEXT_CAP; i += 1) {
    const ft = world.floatingTexts[i];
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

export function spawnFireZone(
  world: EngineWorldState,
  x: number,
  y: number,
  radius: number,
  dps: number,
  duration: number,
  overcharged: boolean,
  expireTriggers: TriggerBinding[] = [],
  expireAimAngle = -Math.PI / 2,
  zoneTriggers?: ZoneTriggerTransfer
): EvictedZoneExpirePayload | null {
  let slot: FireZone | null = null;
  let oldestIdx = 0;
  let oldestAge = -1;

  for (let i = 0; i < MAX_FIRE_ZONES; i += 1) {
    const z = world.fireZones[i];
    if (!z.active) {
      slot = z;
      break;
    }
    if (z.age > oldestAge) {
      oldestAge = z.age;
      oldestIdx = i;
    }
  }

  let evicted: EvictedZoneExpirePayload | null = null;
  if (!slot) {
    slot = world.fireZones[oldestIdx];
    if (slot.active && slot.expireTriggers.length > 0) {
      evicted = {
        x: slot.x,
        y: slot.y,
        expireTriggers: slot.expireTriggers,
        expireAimAngle: slot.expireAimAngle,
      };
    }
  }

  slot.active = true;
  slot.x = Math.max(24, Math.min(WORLD_W - 24, x));
  slot.y = Math.max(24, Math.min(WORLD_H - 24, y));
  slot.radius = Math.min(115, Math.max(48, radius));
  slot.dps = dps;
  slot.age = 0;
  slot.duration = duration;
  slot.overcharged = overcharged;
  slot.seed = Math.random() * 100;
  slot.expireTriggers = expireTriggers;
  slot.expireAimAngle = expireAimAngle;
  slot.hitTriggers = zoneTriggers?.hitTriggers ?? [];
  slot.critTriggers = zoneTriggers?.critTriggers ?? [];
  slot.pulseTriggers = zoneTriggers?.pulseTriggers ?? [];
  slot.critChance = zoneTriggers?.critChance ?? 0;
  slot.hitIcdSec = zoneTriggers?.hitIcdSec ?? 0.45;
  slot.hitIcdRemaining = 0.15;
  slot.pulseTimer = 0;
  slot.pulsesFired = zoneTriggers?.initialPulsesFired ?? 0;
  slot.staticChainJumps = zoneTriggers?.staticChainJumps ?? 0;
  slot.staticChainRange = zoneTriggers?.staticChainRange ?? 0;
  slot.staticChainDamageMult = zoneTriggers?.staticChainDamageMult ?? 0;
  slot.staticIcdRemaining = 0.25;
  return evicted;
}

export function spawnVortexZone(
  world: EngineWorldState,
  x: number,
  y: number,
  radius: number,
  dps: number,
  pullSpeed: number,
  bossBonusMult: number,
  duration: number,
  overcharged: boolean,
  expireTriggers: TriggerBinding[] = [],
  expireAimAngle = -Math.PI / 2,
  zoneTriggers?: ZoneTriggerTransfer
): EvictedZoneExpirePayload | null {
  let slot: VortexZone | null = null;
  let oldestIdx = 0;
  let oldestAge = -1;

  for (let i = 0; i < MAX_VORTEX_ZONES; i += 1) {
    const z = world.vortexZones[i];
    if (!z.active) {
      slot = z;
      break;
    }
    if (z.age > oldestAge) {
      oldestAge = z.age;
      oldestIdx = i;
    }
  }

  let evicted: EvictedZoneExpirePayload | null = null;
  if (!slot) {
    slot = world.vortexZones[oldestIdx];
    if (slot.active && slot.expireTriggers.length > 0) {
      evicted = {
        x: slot.x,
        y: slot.y,
        expireTriggers: slot.expireTriggers,
        expireAimAngle: slot.expireAimAngle,
      };
    }
  }

  slot.active = true;
  slot.x = Math.max(48, Math.min(WORLD_W - 48, x));
  slot.y = Math.max(48, Math.min(WORLD_H - 48, y));
  slot.radius = Math.min(112, Math.max(42, radius));
  slot.dps = dps;
  slot.pullSpeed = pullSpeed;
  slot.bossBonusMult = bossBonusMult;
  slot.age = 0;
  slot.duration = duration;
  slot.tickAccum = 0;
  slot.overcharged = overcharged;
  slot.seed = Math.random() * 100;
  slot.expireTriggers = expireTriggers;
  slot.expireAimAngle = expireAimAngle;
  slot.hitTriggers = zoneTriggers?.hitTriggers ?? [];
  slot.critTriggers = zoneTriggers?.critTriggers ?? [];
  slot.pulseTriggers = zoneTriggers?.pulseTriggers ?? [];
  slot.critChance = zoneTriggers?.critChance ?? 0;
  slot.hitIcdSec = zoneTriggers?.hitIcdSec ?? 0.45;
  slot.hitIcdRemaining = 0.15;
  slot.pulseTimer = 0;
  slot.pulsesFired = zoneTriggers?.initialPulsesFired ?? 0;
  slot.staticChainJumps = zoneTriggers?.staticChainJumps ?? 0;
  slot.staticChainRange = zoneTriggers?.staticChainRange ?? 0;
  slot.staticChainDamageMult = zoneTriggers?.staticChainDamageMult ?? 0;
  slot.staticIcdRemaining = 0.25;
  return evicted;
}

export function spawnPlayerBeam(
  world: EngineWorldState,
  ptsX: readonly number[],
  ptsY: readonly number[],
  width: number,
  overcharged: boolean
): void {
  let slot: PlayerBeam | null = null;
  let oldestIdx = 0;
  let oldestAge = -1;
  for (let i = 0; i < MAX_PLAYER_BEAMS; i += 1) {
    const bm = world.playerBeams[i];
    if (!bm.active) {
      slot = bm;
      break;
    }
    if (bm.age > oldestAge) {
      oldestAge = bm.age;
      oldestIdx = i;
    }
  }
  if (!slot) slot = world.playerBeams[oldestIdx];
  const count = Math.min(5, ptsX.length);
  slot.active = true;
  slot.ptCount = count;
  for (let k = 0; k < count; k += 1) {
    slot.ptsX[k] = ptsX[k];
    slot.ptsY[k] = ptsY[k];
  }
  slot.width = width;
  slot.age = 0;
  slot.maxAge = 0.17;
  slot.overcharged = overcharged;
}

export function acquireSirenDrop(world: EngineWorldState): SirenDrop | null {
  for (let i = 0; i < MAX_SIREN_DROPS; i += 1) {
    if (!world.sirenDrops[i].active) {
      return world.sirenDrops[i];
    }
  }
  return null;
}

export function spawnOrRefreshBolaTether(
  world: EngineWorldState,
  enemyAId: number,
  enemyBId: number,
  duration: number,
  sharePct: number,
  snapDamage: number,
  depth: number
): void {
  if (enemyAId === enemyBId || enemyAId <= 0 || enemyBId <= 0) return;
  let freeSlot: BolaTether | null = null;
  let oldestSlot = world.bolaTethers[0];
  for (let i = 0; i < MAX_BOLA_TETHERS; i += 1) {
    const t = world.bolaTethers[i];
    if (t.active) {
      if (
        (t.enemyAId === enemyAId && t.enemyBId === enemyBId) ||
        (t.enemyAId === enemyBId && t.enemyBId === enemyAId)
      ) {
        t.timer = duration;
        t.maxTimer = duration;
        t.sharePct = Math.max(t.sharePct, sharePct);
        t.snapDamage = Math.max(t.snapDamage, snapDamage);
        return;
      }
      if (t.timer < oldestSlot.timer) oldestSlot = t;
    } else if (!freeSlot) {
      freeSlot = t;
    }
  }
  const slot = freeSlot ?? oldestSlot;
  slot.active = true;
  slot.enemyAId = enemyAId;
  slot.enemyBId = enemyBId;
  slot.timer = duration;
  slot.maxTimer = duration;
  slot.sharePct = sharePct;
  slot.snapDamage = snapDamage;
  slot.depth = depth;
}

export function spawnArcBolt(
  world: EngineWorldState,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  overcharged: boolean
): void {
  for (let i = 0; i < MAX_ARC_BOLTS; i += 1) {
    const bolt = world.arcBolts[i];
    if (!bolt.active) {
      bolt.active = true;
      bolt.x1 = x1;
      bolt.y1 = y1;
      bolt.x2 = x2;
      bolt.y2 = y2;
      bolt.age = 0;
      bolt.maxAge = 0.14;
      bolt.overcharged = overcharged;
      bolt.seed = Math.random() * 100;
      return;
    }
  }
}

export function spawnBlastRing(
  world: EngineWorldState,
  x: number,
  y: number,
  maxRadius: number,
  color: string,
  isFriendly: boolean,
  shape: BlastRingShape = 'circle',
  maxAge = 0.24
): void {
  for (let i = 0; i < MAX_BLAST_RINGS; i += 1) {
    const ring = world.blastRings[i];
    if (!ring.active) {
      ring.active = true;
      ring.x = x;
      ring.y = y;
      ring.maxRadius = maxRadius;
      ring.age = 0;
      ring.maxAge = maxAge;
      ring.color = color;
      ring.isFriendly = isFriendly;
      ring.shape = shape;
      return;
    }
  }
}

export function spawnCryoShatterParticles(
  world: EngineWorldState,
  x: number,
  y: number,
  count = 12
): void {
  for (let i = 0; i < count; i += 1) {
    const a = (i / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
    const spd = 95 + Math.random() * 195;
    const isWhite = i % 3 === 0;
    spawnParticle(
      world,
      x + Math.cos(a) * 4,
      y + Math.sin(a) * 4,
      Math.cos(a) * spd,
      Math.sin(a) * spd,
      3.4 + Math.random() * 2.6,
      0.26 + Math.random() * 0.18,
      isWhite ? '#F0F9FF' : '#67E8F9',
      0.9,
      'ice_crystal',
      a,
      (Math.random() - 0.5) * 14
    );
  }
}

export function spawnCorrosiveSplashParticles(
  world: EngineWorldState,
  x: number,
  y: number,
  count = 10
): void {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const spd = 45 + Math.random() * 135;
    const isBubble = i % 2 === 0;
    spawnParticle(
      world,
      x + (Math.random() - 0.5) * 8,
      y + (Math.random() - 0.5) * 8,
      Math.cos(a) * spd,
      Math.sin(a) * spd - (isBubble ? 26 : 0),
      isBubble ? 3.2 + Math.random() * 2.8 : 2.3 + Math.random() * 1.6,
      isBubble ? 0.34 + Math.random() * 0.24 : 0.22 + Math.random() * 0.14,
      i % 3 === 0 ? '#D9F99D' : '#A3E635',
      isBubble ? 0.94 : 0.89,
      isBubble ? 'acid_bubble' : 'dot'
    );
  }
}

export function updateParticles(world: EngineWorldState, dt: number): void {
  for (let i = 0; i < PARTICLE_CAP; i += 1) {
    const pt = world.particles[i];
    if (!pt.active) continue;
    pt.age += dt;
    if (pt.age >= pt.maxAge) {
      pt.active = false;
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.spin !== 0) {
      pt.angle += pt.spin * dt;
    }
    const damp = Math.pow(pt.drag, dt * 60);
    pt.vx *= damp;
    pt.vy *= damp;
  }
}

export function updateFloatingTexts(world: EngineWorldState, dt: number): void {
  for (let i = 0; i < FLOATING_TEXT_CAP; i += 1) {
    const ft = world.floatingTexts[i];
    if (!ft.active) continue;
    ft.age += dt;
    if (ft.age >= ft.maxAge) {
      ft.active = false;
      continue;
    }
    ft.y += ft.vy * dt;
  }
}

export function updateTransientFx(world: EngineWorldState, dt: number): void {
  for (let i = 0; i < MAX_ARC_BOLTS; i += 1) {
    const bolt = world.arcBolts[i];
    if (!bolt.active) continue;
    bolt.age += dt;
    if (bolt.age >= bolt.maxAge) bolt.active = false;
  }

  for (let i = 0; i < MAX_BLAST_RINGS; i += 1) {
    const ring = world.blastRings[i];
    if (!ring.active) continue;
    ring.age += dt;
    if (ring.age >= ring.maxAge) ring.active = false;
  }

  for (let i = 0; i < MAX_PLAYER_BEAMS; i += 1) {
    const bm = world.playerBeams[i];
    if (!bm.active) continue;
    bm.age += dt;
    if (bm.age >= bm.maxAge) bm.active = false;
  }
}

/**
 * Checks whether a Bounty mutator is active as either the primary contract mutator
 * or the Black-Market Heist secondary mutator.
 */
export function hasActiveBountyMutator(
  world: EngineWorldState,
  mutatorId: BountyMutatorId
): boolean {
  const b = world.activeBounty;
  if (!b) return false;
  return b.contract.mutatorId === mutatorId || b.secondaryMutatorId === mutatorId;
}

export const HIGH_ALTITUDE_ZOOM = 0.875;
const HIGH_ALTITUDE_PAD_X = Math.round((WORLD_W / HIGH_ALTITUDE_ZOOM - WORLD_W) / 2);
const HIGH_ALTITUDE_PAD_Y = Math.round((WORLD_H / HIGH_ALTITUDE_ZOOM - WORLD_H) / 2);

/**
 * Computes effective playable arena bounds & camera zoom from active Bounty geometry
 * mutators (`canyon_corridor`, `low_ceiling`, `high_altitude`) or Maw `crushing_depth` bargains.
 */
export function computeArenaBounds(world: EngineWorldState): ArenaBounds {
  if (hasActiveBountyMutator(world, 'canyon_corridor')) {
    return {
      minX: 320,
      maxX: WORLD_W - 320, // 640px wide vertical canyon
      minY: 0,
      maxY: WORLD_H,
      cameraZoom: 1,
      kind: 'canyon_corridor',
    };
  }
  if (hasActiveBountyMutator(world, 'low_ceiling')) {
    return {
      minX: 0,
      maxX: WORLD_W,
      minY: 148,
      maxY: WORLD_H - 148, // ~424px tall horizontal trench
      cameraZoom: 1,
      kind: 'low_ceiling',
    };
  }
  if (hasActiveBountyMutator(world, 'high_altitude')) {
    // ~1.14× wide theater: zoom out to 0.875 so [-91..1371] x [-51..771] fits in 1280×720
    // (0.80 shrank sprites/bullets below the landscape-phone readability envelope).
    return {
      minX: -HIGH_ALTITUDE_PAD_X,
      maxX: WORLD_W + HIGH_ALTITUDE_PAD_X,
      minY: -HIGH_ALTITUDE_PAD_Y,
      maxY: WORLD_H + HIGH_ALTITUDE_PAD_Y,
      cameraZoom: HIGH_ALTITUDE_ZOOM,
      kind: 'high_altitude',
    };
  }
  if (world.isFinalMawRun && world.mawActiveBargains.length > 0) {
    const compiled = compileActiveMawBargains(world.mawActiveBargains);
    if (compiled.lateralInsetPx > 0) {
      return {
        minX: compiled.lateralInsetPx,
        maxX: WORLD_W - compiled.lateralInsetPx,
        minY: 0,
        maxY: WORLD_H,
        cameraZoom: 1,
        kind: 'crushing_depth',
      };
    }
  }
  return { ...DEFAULT_ARENA_BOUNDS };
}

