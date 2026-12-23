/**
 * `EngineWorldState` and the player, input, loot and callback types around it.
 */
import type { StageConfig } from '../campaign';
import type { StageDropTelemetry } from '../playtestTypes';
import type {
  BountyBossKind,
  BountyContract,
  BountyMutatorId,
  BountyRunScaling,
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
  WaveModifierId,
  WeaponItem,
  WeaponSpecialtyId,
} from '../types';
import type { WaveModifierSpec } from '../waveModifiers';
import type { ArenaBounds } from './arenaBounds';
import type { ArcBolt, BlastRing, CloudPuff, FloatingText, Particle } from './effectTypes';
import type { EnemyBullet } from './enemyBullets';
import type {
  EnemyHookState,
  EnemyKind,
  EnemyUnit,
  EngineActBossKind,
  SpawnEdge,
  SpawnEdgeWarning,
  TreasureCatTracker,
  WaveSpawnEntry,
} from './enemyTypes';
import type {
  BossBeamHazard,
  CrackedBaronDock,
  EmpSquallHazard,
  FlakHazardZone,
  HaloMineHazard,
  HeistFlareHazard,
  HoldZoneState,
  LavaFissureHazard,
  MawEchoPhantomState,
  MawJawRailHazard,
  MawLanternHazard,
  MawVortexHazard,
  PrismPylonHazard,
  PrismTripwireHazard,
  RuneSealHazard,
  SanctuaryZoneHazard,
  SirenBeaconHazard,
  SolarSundialHazard,
  StormEyeHazard,
  TwinLinkConduitHazard,
  VaultLockboxHazard,
  VolatileBlastHazard,
  WebSlowHazard,
} from './hazardTypes';
import type {
  DelayedMythicCast,
  FireZone,
  PlayerBeam,
  PlayerBullet,
  SirenDrop,
  VortexZone,
} from './ordnanceTypes';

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
  vaultLockboxes: VaultLockboxHazard[];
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
  stageLastDamageSource: string | null;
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
