/**
 * Arena hazard state. Every hazard also needs a row in `HAZARD_REGISTRY`.
 */
import type { EnemyKind } from './enemyTypes';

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

export interface CrackedBaronDock {
  x: number;
  y: number;
  actNumber: number;
  stageIndex: 1 | 2 | 3 | 4;
  areaLevel: number;
  hovered: boolean;
  pulsePhase: number;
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

/** Grand Sovereign Bullion signature hazard: Rectangular Gilded Vault Lockbox that clamps shut and vents diagonal bullion bolts. */
export interface VaultLockboxHazard {
  ownerEnemyId: number;
  ownerKind?: EnemyKind;
  x: number;
  y: number;
  halfW: number;
  halfH: number;
  age: number;
  duration: number;
  damage: number;
  accuracy: number;
  ventBoltCount?: number;
  ventBoltDamage?: number;
  ventBoltSpeed?: number;
}

