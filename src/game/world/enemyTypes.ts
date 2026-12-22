/**
 * Enemy units, their spawn queue entries and per-enemy behaviour state.
 */
import type { EternalLightCrown } from '../types';
import type { LootDrop } from './worldTypes';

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

export interface TreasureCatTracker {
  spawned: boolean;
  spawnDelay: number;
  dir: 1 | -1;
  status: 'incoming' | 'active' | 'defeated' | 'escaped';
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
