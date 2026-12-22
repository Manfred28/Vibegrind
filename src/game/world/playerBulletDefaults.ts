/**
 * Defaults for pooled `PlayerBullet` slots. Every new bullet field must be reset here.
 */
import type { PlayerBullet } from './ordnanceTypes';

/**
 * Resets all experimental / specialty projectile fields on a pooled PlayerBullet in-place
 * (zero allocations on the hot combat path).
 */
export function resetPlayerBulletExperimentalFields(slot: PlayerBullet): void {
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
