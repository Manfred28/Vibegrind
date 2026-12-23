/**
 * World construction and pool resets.
 */
import { createEmptyDefenseState } from '../defenseCatalog';
import { BASE_HULL_HP, compileDefenseProfile } from '../defenseCompiler';
import type { RelicId } from '../types';
import { DEFAULT_ARENA_BOUNDS } from './arenaBounds';
import { initWorldClouds } from './clouds';
import {
  ENEMY_BULLET_CAP,
  FLOATING_TEXT_CAP,
  GRID_COLS,
  GRID_ROWS,
  MAX_ARC_BOLTS,
  MAX_BLAST_RINGS,
  MAX_FIRE_ZONES,
  MAX_PLAYER_BEAMS,
  MAX_SIREN_DROPS,
  MAX_VORTEX_ZONES,
  PARTICLE_CAP,
  PLAYER_BULLET_CAP,
  WORLD_H,
  WORLD_W,
} from './constants';
import type { ArcBolt, BlastRing, FloatingText, Particle } from './effectTypes';
import type { EnemyBullet } from './enemyBullets';
import type { EnemyUnit } from './enemyTypes';
import type { FireZone, PlayerBeam, PlayerBullet, SirenDrop, VortexZone } from './ordnanceTypes';
import { createDefaultPlayerBullet } from './playerBulletDefaults';
import type { EngineWorldState } from './worldTypes';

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
      vx: 0,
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
    vaultLockboxes: [],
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
    stageLastDamageSource: null,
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
