import {
  getCooldownPowerScale,
  getItemPowerScale,
  getModifierPowerScale,
  getSoftPowerScale,
  getTriggerPowerScale,
  getWeaponChassisPowerScale,
  LEVELS_PER_ACT,
  RarityRollSource,
  rollRarityForSource,
} from './progression';
import {
  ModuleBonusStat,
  ModuleBonusStatKey,
  ModuleItem,
  ModuleKind,
  MythicModuleAspectId,
  MythicWeaponAspectId,
  Rarity,
  SlotLayout,
  WeaponItem,
  WeaponSpecialtyId,
  WeaponTopology,
} from './types';

import { SCHEMATIC_MODULE_IDS } from './schematics';

let idCounter = 1;
export function nextUid(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${idCounter}_${Math.floor(Math.random() * 10000)}`;
}

interface ModuleBlueprint {
  archetypeId: string;
  kind: ModuleItem['kind'];
  isExperimental?: boolean;
  name: string;
  shortCode: string;
  summary: string;
  cooldownDelta: number;
  attackSpeedMult?: number;
  projectileType?: ModuleItem['projectileType'];
  baseDamage?: number;
  baseSpeed?: number;
  bulletRadius?: number;
  lifetime?: number;
  baseSpreadDeg?: number;
  basePierce?: number;
  baseBounces?: number;
  explosionRadius?: number;
  // Projectile signature mechanics
  critChance?: number;
  critMult?: number;
  accelMult?: number;
  proximityRadius?: number;
  shrapnelCount?: number;
  shrapnelDamageMult?: number;
  igniteDpsMult?: number;
  igniteDuration?: number;
  burningBonusMult?: number;
  chainJumps?: number;
  chainRange?: number;
  chainFalloff?: number;
  loneBonusMult?: number;
  bounceDamageRamp?: number;
  bounceSpeedRamp?: number;
  maxBounceStacks?: number;
  zoneRadius?: number;
  zoneDuration?: number;
  zoneDpsMult?: number;
  zoneTickInterval?: number;
  returnApexSec?: number;
  returnDamageBonus?: number;
  mineArmDelay?: number;
  mineTriggerRadius?: number;
  vortexRadius?: number;
  vortexDuration?: number;
  vortexPullSpeed?: number;
  vortexDpsMult?: number;
  vortexBossBonusMult?: number;
  slagSplitCount?: number;
  slagDamageMult?: number;
  scorchedDuration?: number;
  scorchedBonusMult?: number;
  sunderDuration?: number;
  sunderBonusMult?: number;
  wispCount?: number;
  wispDamageMult?: number;
  // Experimental projectile signature mechanics
  beamRange?: number;
  beamWidth?: number;
  orbitRadius?: number;
  orbitAngularSpeed?: number;
  orbitMaxActive?: number;
  orbitHitCooldown?: number;
  sirenDropDelay?: number;
  chaffClearCap?: number;
  chaffClearChance?: number;
  chaffDamagePerClear?: number;
  // Cryo & Corrosive signature mechanics
  rimeStacksOnHit?: number;
  rimeFractureCount?: number;
  rimeFractureDmgMult?: number;
  spireRadius?: number;
  spirePulseCount?: number;
  spirePulseInterval?: number;
  spireNovaShards?: number;
  pincerArcSpanPx?: number;
  pincerClapBonusMult?: number;
  pincerShatterPotency?: number;
  shatterBonusMult?: number;
  shatterSplintersAdd?: number;
  corrosiveStacksOnHit?: number;
  corrosiveDpsMult?: number;
  corrosiveSplashRadius?: number;
  bellowsMaxRadius?: number;
  waspSwarmCount?: number;
  waspCorrodedBonusPerStack?: number;
  corrosiveTickSpeedMult?: number;
  corrosiveBoilMult?: number;
  chargeOnHit?: number;
  ballZapInterval?: number;
  ballZapRange?: number;
  ballZapTargets?: number;
  ballZapDamageMult?: number;
  ballMaxActive?: number;
  maxBounceTriggers?: number;
  applyDirection?: ModuleItem['applyDirection'];
  damageMult?: number;
  speedMult?: number;
  pierceAdd?: number;
  bounceAdd?: number;
  homingAdd?: number;
  homingMaxTurnDeg?: number;
  spreadAddDeg?: number;
  spreadMult?: number;
  critChanceAdd?: number;
  critMultAdd?: number;
  lifetimeMult?: number;
  aoeMult?: number;
  armorShredMult?: number;
  forkCount?: number;
  forkDamageMult?: number;
  // Experimental modifier stats
  anchorDamageBonus?: number;
  anchorAttackSpeedBonus?: number;
  corkscrewAmplitude?: number;
  corkscrewFrequency?: number;
  afterburnerDelay?: number;
  afterburnerSpeedMult?: number;
  afterburnerDamageBonus?: number;
  thermiteIgniteDpsMult?: number;
  thermiteIgniteDuration?: number;
  concussiveVulnBonus?: number;
  staticChainJumps?: number;
  staticChainRange?: number;
  staticChainDamageMult?: number;
  castCount?: number;
  castPattern?: ModuleItem['castPattern'];
  wingtipSpanPx?: number;
  wingtipConvergeDeg?: number;
  triggerEvent?: ModuleItem['triggerEvent'];
  triggerDelay?: number;
  triggerDamageMult?: number;
  pulseIntervalSec?: number;
  zonePulseIntervalSec?: number;
  maxPulses?: number;
}

export const MODULE_BLUEPRINTS: Record<string, ModuleBlueprint> = {
  // --- PROJECTILES (11 Distinct Identities Across Close / Mid / Long Ranges) ---
  rivet_bolt: {
    archetypeId: 'rivet_bolt',
    kind: 'projectile',
    name: 'Rivet Bolt',
    shortCode: 'RVT',
    summary: 'Long Range · 22% Crit (1.65×) · Accelerates',
    cooldownDelta: 0.16,
    attackSpeedMult: 1.0,
    projectileType: 'rivet',
    baseDamage: 16,
    baseSpeed: 740,
    bulletRadius: 5,
    lifetime: 1.45,
    baseSpreadDeg: 1.8,
    critChance: 0.22,
    critMult: 1.65,
    accelMult: 0.18,
  },
  flak_canister: {
    archetypeId: 'flak_canister',
    kind: 'projectile',
    name: 'Flak Canister',
    shortCode: 'FLK',
    summary: 'Close shotgun burst that shatters into 5 shrapnel fragments',
    cooldownDelta: 0.21,
    attackSpeedMult: 0.72,
    projectileType: 'flak',
    baseDamage: 24,
    baseSpeed: 620,
    bulletRadius: 7.5,
    lifetime: 0.46,
    baseSpreadDeg: 7.5,
    explosionRadius: 72,
    proximityRadius: 36,
    shrapnelCount: 5,
    shrapnelDamageMult: 0.34,
  },
  incendiary_flare: {
    archetypeId: 'incendiary_flare',
    kind: 'projectile',
    name: 'Incendiary Flare',
    shortCode: 'FLR',
    summary: 'Ignites targets for 3s and deals bonus damage to burning foes',
    cooldownDelta: 0.2,
    attackSpeedMult: 0.85,
    projectileType: 'flare',
    baseDamage: 19,
    baseSpeed: 650,
    bulletRadius: 6.2,
    lifetime: 1.18,
    baseSpreadDeg: 3.5,
    igniteDpsMult: 0.55,
    igniteDuration: 3.0,
    burningBonusMult: 0.2,
  },
  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  arc_spark: {
    archetypeId: 'arc_spark',
    kind: 'projectile',
    name: 'Arc Spark',
    shortCode: 'ARC',
    summary: 'Crackling bolt · Chains to 2 foes · Applies Charge (crits Discharge nearby foes)',
    cooldownDelta: 0.18,
    attackSpeedMult: 1.2,
    projectileType: 'arc',
    baseDamage: 12.5,
    baseSpeed: 880,
    bulletRadius: 5,
    lifetime: 0.72,
    baseSpreadDeg: 4.5,
    chainJumps: 2,
    chainRange: 145,
    chainFalloff: 0.8,
    loneBonusMult: 0.15,
    chargeOnHit: 1,
  },
  ball_lightning: {
    archetypeId: 'ball_lightning',
    kind: 'projectile',
    name: 'Ball Lightning',
    shortCode: 'BAL',
    summary:
      'Slow storm orb (Max 3, ignores walls) · Zaps 2 foes in 120px every 0.30s · Applies Charge & crits Discharge',
    cooldownDelta: 0.46,
    attackSpeedMult: 0.58,
    projectileType: 'ball_lightning',
    baseDamage: 24,
    baseSpeed: 140,
    bulletRadius: 11,
    lifetime: 3.0,
    baseSpreadDeg: 4,
    basePierce: 0,
    baseBounces: 0,
    critChance: 0.16,
    critMult: 1.6,
    chargeOnHit: 1,
    ballZapInterval: 0.3,
    ballZapRange: 120,
    ballZapTargets: 2,
    ballZapDamageMult: 0.45,
    ballMaxActive: 3,
  },
  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  sawtooth_disc: {
    archetypeId: 'sawtooth_disc',
    kind: 'projectile',
    name: 'Sawtooth Disc',
    shortCode: 'SAW',
    summary: 'Ricochets off the sky boundary twice, gaining power on each bounce',
    cooldownDelta: 0.215,
    attackSpeedMult: 0.58,
    projectileType: 'sawtooth',
    baseDamage: 17,
    baseSpeed: 620,
    bulletRadius: 7.2,
    lifetime: 1.75,
    baseSpreadDeg: 3.5,
    basePierce: 1,
    baseBounces: 2,
    bounceDamageRamp: 0.34,
    bounceSpeedRamp: 0.1,
    maxBounceStacks: 2,
  },
  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  napalm_canister: {
    archetypeId: 'napalm_canister',
    kind: 'projectile',
    name: 'Napalm Canister',
    shortCode: 'NAP',
    summary: 'Lobs a burning canister that leaves a roaring fire cloud',
    cooldownDelta: 0.3,
    attackSpeedMult: 0.34,
    projectileType: 'napalm',
    baseDamage: 17,
    baseSpeed: 470,
    bulletRadius: 8,
    lifetime: 0.88,
    baseSpreadDeg: 5,
    explosionRadius: 68,
    zoneRadius: 92,
    zoneDuration: 3.6,
    zoneDpsMult: 2.75,
    zoneTickInterval: 0.25,
  },
  gyro_glaive: {
    archetypeId: 'gyro_glaive',
    kind: 'projectile',
    name: 'Gyro-Glaive',
    shortCode: 'GLV',
    summary: 'Piercing brass boomerang that hits harder on the return arc',
    cooldownDelta: 0.25,
    attackSpeedMult: 0.56,
    projectileType: 'glaive',
    baseDamage: 14,
    baseSpeed: 600,
    bulletRadius: 8.2,
    lifetime: 1.5,
    baseSpreadDeg: 3.5,
    basePierce: 2,
    returnApexSec: 0.56,
    returnDamageBonus: 0.25,
  },
  clockwork_mine: {
    archetypeId: 'clockwork_mine',
    kind: 'projectile',
    name: 'Clockwork Sky-Mine',
    shortCode: 'MNE',
    summary: 'Deploys a hovering proximity mine that detonates in a heavy blast',
    cooldownDelta: 0.24,
    attackSpeedMult: 0.54,
    projectileType: 'mine',
    baseDamage: 35,
    baseSpeed: 485,
    bulletRadius: 8.2,
    lifetime: 6.2,
    baseSpreadDeg: 5,
    explosionRadius: 88,
    mineArmDelay: 0.38,
    mineTriggerRadius: 58,
  },
  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  magneto_snare: {
    archetypeId: 'magneto_snare',
    kind: 'projectile',
    name: 'Magneto-Snare',
    shortCode: 'VTX',
    summary: 'Deploys a gravity well that drags foes inward and crushes bosses',
    cooldownDelta: 0.235,
    attackSpeedMult: 0.56,
    projectileType: 'vortex',
    baseDamage: 18,
    baseSpeed: 540,
    bulletRadius: 7.4,
    lifetime: 0.96,
    baseSpreadDeg: 4,
    vortexRadius: 58,
    vortexDuration: 2.4,
    vortexPullSpeed: 54,
    vortexDpsMult: 1.56,
    vortexBossBonusMult: 0.24,
  },
  magma_mortar: {
    archetypeId: 'magma_mortar',
    kind: 'projectile',
    name: 'Magma Mortar',
    shortCode: 'MGM',
    summary: 'Heavy mortar shell that splits into 3 embers and scorches foes',
    cooldownDelta: 0.245,
    attackSpeedMult: 0.51,
    projectileType: 'mortar',
    baseDamage: 31,
    baseSpeed: 480,
    bulletRadius: 7.8,
    lifetime: 0.96,
    baseSpreadDeg: 5,
    explosionRadius: 64,
    slagSplitCount: 3,
    slagDamageMult: 0.52,
    scorchedDuration: 3.0,
    scorchedBonusMult: 0.26,
  },
  soul_shard_lance: {
    archetypeId: 'soul_shard_lance',
    kind: 'projectile',
    name: 'Soul-Shard Lance',
    shortCode: 'SOL',
    summary: 'Long Range · Pierce 1 · Sunder (+18%) · 2 Wisps · 0.66× Rate',
    cooldownDelta: 0.22,
    attackSpeedMult: 0.66,
    projectileType: 'soul_lance',
    baseDamage: 21,
    baseSpeed: 800,
    bulletRadius: 6,
    lifetime: 1.45,
    baseSpreadDeg: 2.2,
    basePierce: 1,
    sunderDuration: 3.5,
    sunderBonusMult: 0.18,
    wispCount: 2,
    wispDamageMult: 0.3,
  },

  // --- MODIFIERS (10) ---
  heavy_brass: {
    archetypeId: 'heavy_brass',
    kind: 'modifier',
    name: 'Heavy Shot',
    shortCode: 'HVY',
    summary: '+48% Dmg · -14% Spd',
    cooldownDelta: 0.04,
    damageMult: 1.48,
    speedMult: 0.86,
  },
  whisker_seeker: {
    archetypeId: 'whisker_seeker',
    kind: 'modifier',
    name: 'Homing Seeker',
    shortCode: 'HOM',
    summary: 'Gentle Homing (~17° curve · Stackable) · +10% Spd · +8% Crit',
    cooldownDelta: 0.02,
    homingAdd: 0.9,
    homingMaxTurnDeg: 17,
    speedMult: 1.1,
    critChanceAdd: 0.08,
  },
  piercing_nose: {
    archetypeId: 'piercing_nose',
    kind: 'modifier',
    name: 'Piercing Tip',
    shortCode: 'PRC',
    summary: '+2 Pierce · +75% Armor Dmg · +18% Spd · -4% Dmg',
    cooldownDelta: 0.03,
    damageMult: 0.96,
    pierceAdd: 2,
    armorShredMult: 0.75,
    speedMult: 1.18,
  },
  ricochet_rim: {
    archetypeId: 'ricochet_rim',
    kind: 'modifier',
    name: 'Ricochet Rim',
    shortCode: 'RIC',
    summary: '+3 Bounces · +22% Dmg · +6% Life',
    cooldownDelta: 0.02,
    bounceAdd: 3,
    damageMult: 1.22,
    lifetimeMult: 1.06,
  },
  rapid_breech: {
    archetypeId: 'rapid_breech',
    kind: 'modifier',
    name: 'Rapid Fire',
    shortCode: 'RPD',
    summary: '+28% Attack Speed · -50ms · +15% Spd',
    cooldownDelta: -0.05,
    attackSpeedMult: 1.28,
    speedMult: 1.15,
    spreadAddDeg: 4,
  },
  deadeye_lens: {
    archetypeId: 'deadeye_lens',
    kind: 'modifier',
    name: 'Deadeye Lens',
    shortCode: 'CRT',
    summary: '+28% Crit · +0.55× Crit Dmg · -5° Spread',
    cooldownDelta: 0.02,
    critChanceAdd: 0.28,
    critMultAdd: 0.55,
    spreadAddDeg: -5,
  },
  sniper_choke: {
    archetypeId: 'sniper_choke',
    kind: 'modifier',
    name: 'Sniper Choke',
    shortCode: 'CHK',
    summary: 'Tight Fan (0.40×) · +28% Spd · +28% Dmg · +10% Crit',
    cooldownDelta: 0.015,
    spreadAddDeg: -14,
    spreadMult: 0.4,
    speedMult: 1.28,
    damageMult: 1.28,
    critChanceAdd: 0.1,
  },
  heavy_drift: {
    archetypeId: 'heavy_drift',
    kind: 'modifier',
    name: 'Heavy Drift',
    shortCode: 'DRF',
    summary: 'Slows shots for heavier punch, wider blasts, and longer reach',
    cooldownDelta: 0.075,
    speedMult: 0.45,
    lifetimeMult: 1.65,
    damageMult: 1.48,
    aoeMult: 1.28,
  },
  splitting_fork: {
    archetypeId: 'splitting_fork',
    kind: 'modifier',
    name: 'Splitting Fork',
    shortCode: 'FRK',
    summary: 'Splits into 3 fragments on impact with a primary damage boost',
    cooldownDelta: 0.02,
    damageMult: 1.08,
    forkCount: 3,
    forkDamageMult: 0.75,
  },
  thermal_overpressure: {
    archetypeId: 'thermal_overpressure',
    kind: 'modifier',
    name: 'Thermal Overpressure',
    shortCode: 'OVP',
    summary: 'Heavy bonus vs burning foes and wider blasts',
    cooldownDelta: 0,
    burningBonusMult: 0.7,
    aoeMult: 1.32,
    speedMult: 0.94,
  },

  // --- MULTICASTS (3) ---
  twin_barrel: {
    archetypeId: 'twin_barrel',
    kind: 'multicast',
    name: 'Double Shot',
    shortCode: '2×',
    summary: 'Fires a twin fan (stacked volleys add +1 shot)',
    cooldownDelta: 0.035,
    castCount: 2,
    castPattern: 'fan',
    damageMult: 0.86,
    spreadAddDeg: 10,
  },
  tri_fan: {
    archetypeId: 'tri_fan',
    kind: 'multicast',
    name: 'Triple Fan',
    shortCode: '3×',
    summary: 'Fires a 3-shot fan (stacked volleys add +2 shots)',
    cooldownDelta: 0.09,
    castCount: 3,
    castPattern: 'fan',
    damageMult: 0.7,
    spreadAddDeg: 20,
  },
  brass_nova: {
    archetypeId: 'brass_nova',
    kind: 'multicast',
    name: '6-Way Nova',
    shortCode: '6×',
    summary: 'Fires a 6-shot ring burst all around your airframe',
    cooldownDelta: 0.14,
    castCount: 6,
    castPattern: 'ring',
    damageMult: 0.48,
    spreadAddDeg: 0,
  },

  // --- TRIGGERS (6) ---
  on_hit_trigger: {
    archetypeId: 'on_hit_trigger',
    kind: 'trigger',
    name: 'On Hit',
    shortCode: 'HIT→',
    summary: 'Fires the next socket on hit or blast pulse',
    cooldownDelta: 0.045,
    triggerEvent: 'onHit',
    triggerDamageMult: 0.98,
  },
  on_kill_trigger: {
    archetypeId: 'on_kill_trigger',
    kind: 'trigger',
    name: 'On Kill',
    shortCode: 'KIL→',
    summary: 'Unleashes a twin burst whenever a foe goes down',
    cooldownDelta: 0.04,
    triggerEvent: 'onKill',
    triggerDamageMult: 2.68,
  },
  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  fuse_timer_trigger: {
    archetypeId: 'fuse_timer_trigger',
    kind: 'trigger',
    name: 'Pulse Relay',
    shortCode: 'PLS→',
    summary: 'Pulses the next socket mid-flight or inside blast zones (up to 3×)',
    cooldownDelta: 0.04,
    triggerEvent: 'onTimer',
    triggerDelay: 0.55,
    pulseIntervalSec: 0.55,
    zonePulseIntervalSec: 0.75,
    maxPulses: 3,
    triggerDamageMult: 0.86,
  },
  on_crit_trigger: {
    archetypeId: 'on_crit_trigger',
    kind: 'trigger',
    name: 'On Crit',
    shortCode: 'CRT→',
    summary: 'Fires the next socket whenever a shot lands a Critical Hit',
    cooldownDelta: 0.03,
    triggerEvent: 'onCrit',
    triggerDamageMult: 2.2,
  },
  on_expire_trigger: {
    archetypeId: 'on_expire_trigger',
    kind: 'trigger',
    name: 'On Expire',
    shortCode: 'EXP→',
    summary: 'Fires the next socket as the shot or blast zone fades out',
    cooldownDelta: 0.05,
    triggerEvent: 'onExpire',
    triggerDamageMult: 1.28,
  },
  on_bounce_trigger: {
    archetypeId: 'on_bounce_trigger',
    kind: 'trigger',
    name: 'On Bounce',
    shortCode: 'BNC→',
    summary: 'Fires the next socket on a sky-boundary ricochet (up to 2×)',
    cooldownDelta: 0.045,
    triggerEvent: 'onBounce',
    triggerDamageMult: 0.94,
    maxBounceTriggers: 2,
  },

  // --- SPECIALTY PROJECTILES ---
  carbon_beam: {
    archetypeId: 'carbon_beam',
    kind: 'projectile',
    name: 'Carbon-Arc Searchlight',
    shortCode: 'RAY',
    summary: 'Instant piercing beam · 1 Wall Reflection (55% bank-hit) · High Crit',
    cooldownDelta: 0.3,
    attackSpeedMult: 0.88,
    projectileType: 'beam',
    baseDamage: 21,
    baseSpeed: 980,
    bulletRadius: 11,
    lifetime: 0.9,
    baseSpreadDeg: 1.2,
    basePierce: 99,
    baseBounces: 1,
    explosionRadius: 0,
    critChance: 0.15,
    critMult: 1.65,
    beamRange: 880,
    beamWidth: 15,
  },
  // See docs/decisions/0002-experimental-ordnance-and-maw-chassis-balance.md
  clockwork_orbital: {
    archetypeId: 'clockwork_orbital',
    kind: 'projectile',
    name: 'Clockwork Escort',
    shortCode: 'ORB',
    summary: 'Orbits Barnaby 4.4s (Max 3) · Excess flings at target (+35%) · Pulse carrier',
    cooldownDelta: 0.28,
    attackSpeedMult: 0.88,
    projectileType: 'orbital',
    baseDamage: 19,
    baseSpeed: 580,
    bulletRadius: 13,
    lifetime: 4.4,
    baseSpreadDeg: 0,
    basePierce: 1,
    baseBounces: 0,
    explosionRadius: 0,
    critChance: 0.08,
    critMult: 1.5,
    orbitRadius: 92,
    orbitAngularSpeed: 3.8,
    orbitMaxActive: 3,
    orbitHitCooldown: 0.48,
  },
  dive_siren: {
    archetypeId: 'dive_siren',
    kind: 'projectile',
    name: 'Dive-Siren Shell',
    shortCode: 'SRN',
    summary: 'Sky-drop artillery on aim (0.36s) · Bypasses blockers · +65% Armor Shred',
    cooldownDelta: 0.36,
    attackSpeedMult: 0.84,
    projectileType: 'siren',
    baseDamage: 29,
    baseSpeed: 620,
    bulletRadius: 12,
    lifetime: 0.36,
    baseSpreadDeg: 4,
    basePierce: 0,
    baseBounces: 0,
    explosionRadius: 74,
    critChance: 0.09,
    critMult: 1.55,
    armorShredMult: 0.65,
    sirenDropDelay: 0.36,
  },
  propwash_chaff: {
    archetypeId: 'propwash_chaff',
    kind: 'projectile',
    name: 'Propwash Chaff Wave',
    shortCode: 'CHF',
    summary: 'Wide wave · 45% chance to clear ≤2 enemy shots (+22% Dmg ea; lower w/ Multishot)',
    cooldownDelta: 0.32,
    attackSpeedMult: 0.88,
    projectileType: 'chaff',
    baseDamage: 18,
    baseSpeed: 520,
    bulletRadius: 21,
    lifetime: 0.68,
    baseSpreadDeg: 6,
    basePierce: 2,
    baseBounces: 0,
    explosionRadius: 0,
    critChance: 0.06,
    critMult: 1.45,
    chaffClearCap: 2,
    chaffClearChance: 0.45,
    chaffDamagePerClear: 0.22,
  },

  // --- CRYO PROJECTILES (3 · Chill -> Freeze / Frostbound at 5 Stacks; Shatter on Frozen Crit/Heavy) ---
  hoarfrost_needle: {
    archetypeId: 'hoarfrost_needle',
    kind: 'projectile',
    name: 'Hoarfrost Needle',
    shortCode: 'ICE',
    summary: 'Rapid glacial dart · Stacks Chill (+2 on Crit) · Fractures splinters on Freeze or Shatter',
    cooldownDelta: 0.16,
    attackSpeedMult: 1.06,
    projectileType: 'hoarfrost',
    baseDamage: 11.5,
    baseSpeed: 840,
    bulletRadius: 5.5,
    lifetime: 1.35,
    baseSpreadDeg: 1.6,
    basePierce: 0,
    baseBounces: 0,
    critChance: 0.14,
    critMult: 1.6,
    rimeStacksOnHit: 1,
    rimeFractureCount: 2,
    rimeFractureDmgMult: 0.3,
  },
  cryo_spire: {
    archetypeId: 'cryo_spire',
    kind: 'projectile',
    name: 'Cryo-Spire Beacon',
    shortCode: 'SPR',
    summary: 'Hovering crystal pylon (Max 3) · Anchors at aim · 3 Hex Chill rings + 6-shard nova',
    cooldownDelta: 0.27,
    attackSpeedMult: 0.62,
    projectileType: 'cryo_spire',
    baseDamage: 13.5,
    baseSpeed: 640,
    bulletRadius: 10,
    lifetime: 2.3,
    baseSpreadDeg: 3.0,
    basePierce: 0,
    baseBounces: 0,
    critChance: 0.08,
    critMult: 1.55,
    rimeStacksOnHit: 1,
    spireRadius: 116,
    spirePulseCount: 3,
    spirePulseInterval: 0.62,
    spireNovaShards: 6,
  },
  glacial_pincer: {
    archetypeId: 'glacial_pincer',
    kind: 'projectile',
    name: 'Glacial Pincers',
    shortCode: 'PNC',
    summary: 'Twin curved ice-scythes snap shut at aim · Clap Freezes 3+ Chill or Shatters Frozen (1.28×)',
    cooldownDelta: 0.27,
    attackSpeedMult: 0.78,
    projectileType: 'glacial_pincer',
    baseDamage: 9.3,
    baseSpeed: 640,
    bulletRadius: 8.5,
    lifetime: 0.85,
    baseSpreadDeg: 2.5,
    basePierce: 1,
    baseBounces: 0,
    explosionRadius: 62,
    critChance: 0.12,
    critMult: 1.65,
    rimeStacksOnHit: 1,
    pincerArcSpanPx: 68,
    pincerClapBonusMult: 0.92,
    pincerShatterPotency: 1.28,
  },

  // --- CORROSIVE PROJECTILES (3 · Corroded +3%/stack Vuln, Contagion & Hull Boil) ---
  vitriol_ampoule: {
    archetypeId: 'vitriol_ampoule',
    kind: 'projectile',
    name: 'Vitriol Ampoule',
    shortCode: 'VTR',
    summary: 'Acid vial (+2 Corroded: +3%/stack vuln & DoT) · Spreads on kill · Hull Boil at 5',
    cooldownDelta: 0.18,
    attackSpeedMult: 0.96,
    projectileType: 'vitriol',
    baseDamage: 14.2,
    baseSpeed: 710,
    bulletRadius: 6.2,
    lifetime: 1.25,
    baseSpreadDeg: 2.8,
    basePierce: 0,
    baseBounces: 0,
    critChance: 0.08,
    critMult: 1.55,
    armorShredMult: 0.3,
    corrosiveStacksOnHit: 2,
    corrosiveDpsMult: 0.36,
    corrosiveSplashRadius: 46,
  },
  caustic_bellows: {
    archetypeId: 'caustic_bellows',
    kind: 'projectile',
    name: 'Caustic Bellows',
    shortCode: 'CST',
    summary: 'Mid-range billowing acid plume (~300px) · Pierces packs w/ Corrosion & melts Armor',
    cooldownDelta: 0.24,
    attackSpeedMult: 0.76,
    projectileType: 'caustic_bellows',
    baseDamage: 11.5,
    baseSpeed: 620,
    bulletRadius: 15,
    lifetime: 0.72,
    baseSpreadDeg: 5.5,
    basePierce: 99,
    baseBounces: 0,
    critChance: 0.06,
    critMult: 1.5,
    armorShredMult: 0.55,
    corrosiveStacksOnHit: 1,
    corrosiveDpsMult: 0.3,
    bellowsMaxRadius: 48,
  },
  blight_wasp: {
    archetypeId: 'blight_wasp',
    kind: 'projectile',
    name: 'Blight-Wasp Swarm',
    shortCode: 'WSP',
    summary: '3 acid hornets · Hunt Corroded (+18%/stack) · Lead Alpha primes (≤2) & triggers',
    cooldownDelta: 0.23,
    attackSpeedMult: 0.8,
    projectileType: 'blight_wasp',
    baseDamage: 4.65,
    baseSpeed: 560,
    bulletRadius: 6.2,
    lifetime: 1.85,
    baseSpreadDeg: 18,
    basePierce: 0,
    baseBounces: 0,
    critChance: 0.08,
    critMult: 1.55,
    corrosiveStacksOnHit: 1,
    corrosiveDpsMult: 0.22,
    waspSwarmCount: 3,
    waspCorrodedBonusPerStack: 0.18,
  },

  // --- SPECIALTY MODIFIERS & ELEMENTAL SUPPORTS ---
  corkscrew_rifling: {
    archetypeId: 'corkscrew_rifling',
    kind: 'modifier',
    name: 'Corkscrew Rifling',
    shortCode: 'SPN',
    summary: 'Helical wave flight · +22% Dmg · +24% Life · +14% Sweep/AoE',
    cooldownDelta: 0,
    damageMult: 1.22,
    speedMult: 0.92,
    lifetimeMult: 1.24,
    aoeMult: 1.14,
    corkscrewAmplitude: 22,
    corkscrewFrequency: 14,
  },
  delayed_afterburner: {
    archetypeId: 'delayed_afterburner',
    kind: 'modifier',
    name: 'Delayed Afterburner',
    shortCode: 'AFB',
    summary: 'Hovers 0.28s then ignites (1.85× Spd, +44% Dmg) · Banks volleys',
    cooldownDelta: 0,
    afterburnerDelay: 0.28,
    afterburnerSpeedMult: 1.85,
    afterburnerDamageBonus: 0.44,
  },
  thermite_jacket: {
    archetypeId: 'thermite_jacket',
    kind: 'modifier',
    name: 'Thermite Jacket',
    shortCode: 'THM',
    summary: '+10% Dmg · Grants Ignite (32%/s) · Unlocks Thermal Overpressure',
    cooldownDelta: 0,
    damageMult: 1.1,
    thermiteIgniteDpsMult: 0.32,
    thermiteIgniteDuration: 2.4,
  },
  concussive_rivet: {
    archetypeId: 'concussive_rivet',
    kind: 'modifier',
    name: 'Concussive Rivet',
    shortCode: 'CNV',
    summary: '+18% Dmg · +55% Armor Shred · +30% vs Armor-Broken, Sundered, or Staggered',
    cooldownDelta: 0,
    damageMult: 1.18,
    armorShredMult: 0.55,
    concussiveVulnBonus: 0.3,
  },
  static_coil: {
    archetypeId: 'static_coil',
    kind: 'modifier',
    name: 'Conductive Coil',
    shortCode: 'STC',
    summary: 'Applies Charge (crits Discharge 35% to nearby foes) · +6% Crit · +1 Static Arc jump · +8% Dmg',
    cooldownDelta: 0,
    damageMult: 1.08,
    critChanceAdd: 0.06,
    chargeOnHit: 1,
    staticChainJumps: 1,
    staticChainRange: 135,
    staticChainDamageMult: 0.32,
  },
  brittle_primer: {
    archetypeId: 'brittle_primer',
    kind: 'modifier',
    name: 'Rime Primer',
    shortCode: 'RIM',
    summary: 'Grants +2 Chill per hit (5× Freezes; bosses Frostbound) · +2 Ice Shards on Shatter · +12% Dmg',
    cooldownDelta: 0,
    damageMult: 1.12,
    rimeStacksOnHit: 2,
    shatterSplintersAdd: 2,
  },
  on_shatter_trigger: {
    archetypeId: 'on_shatter_trigger',
    kind: 'trigger',
    name: 'On Shatter',
    shortCode: 'SHT→',
    summary: 'Fires the next socket whenever a Frozen enemy Shatters (on Crit, heavy hit, or Pincer Clap)',
    cooldownDelta: 0.035,
    triggerEvent: 'onShatter',
    triggerDamageMult: 1.85,
  },
  vitriol_coating: {
    archetypeId: 'vitriol_coating',
    kind: 'modifier',
    name: 'Vitriol Coating',
    shortCode: 'VIT',
    summary: '+6% Dmg · Grants +1 Corroded (+3%/stack vuln, Contagion & Hull Boil) · +20% Armor',
    cooldownDelta: 0.015,
    damageMult: 1.06,
    armorShredMult: 0.2,
    corrosiveStacksOnHit: 1,
    corrosiveDpsMult: 0.3,
  },
  alkahest_catalyst: {
    archetypeId: 'alkahest_catalyst',
    kind: 'modifier',
    name: 'Alkahest Catalyst',
    shortCode: 'ALK',
    summary: '+10% Dmg · +45% Armor · Corroded ticks +70% faster & superheated Acid Boils at 3+ stacks',
    cooldownDelta: 0,
    damageMult: 1.1,
    armorShredMult: 0.45,
    corrosiveTickSpeedMult: 0.7,
    corrosiveBoilMult: 1.25,
  },

  // --- GRADUATED MULTICASTS / FORMATIONS ---
  wingtip_pods: {
    archetypeId: 'wingtip_pods',
    kind: 'multicast',
    name: 'Wingtip Pods',
    shortCode: 'WTP',
    summary: 'Twin converging wingtip pylons (±34px) · Tight spread · Stacked adds +1 pod',
    cooldownDelta: 0.05,
    castCount: 2,
    castPattern: 'wingtip',
    wingtipSpanPx: 34,
    wingtipConvergeDeg: 4.2,
    damageMult: 0.85,
    spreadMult: 0.72,
    spreadAddDeg: 2,
  },
};

/** All module blueprints (experimental flag retired in Phase 1; Decision Record 0011). */
export const ALL_MODULE_ARCHETYPES = Object.keys(MODULE_BLUEPRINTS);

/**
 * Fallback drop pool when a generator is called without an explicit allowed list: every module
 * except schematic-gated ones (`schematics.ts`). Unowned schematics must never drop.
 */
export const DEFAULT_DROP_MODULE_ARCHETYPES: readonly string[] = ALL_MODULE_ARCHETYPES.filter(
  (id) => !SCHEMATIC_MODULE_IDS.has(id)
);

/** Chance for Brass+ modules to roll bonus extra-stat affixes (guaranteed on Brass+). */
export const MODULE_AFFIX_CHANCE: Record<Rarity, number> = {
  standard: 0,
  brass: 1,
  ace: 1,
  warden: 1,
  mythic: 1,
};

export const MODIFIER_AFFIX_CHANCE: Record<Rarity, number> = {
  standard: 0,
  brass: 1,
  ace: 1,
  warden: 1,
  mythic: 1,
};

const RARITY_RANK: Record<Rarity, number> = {
  standard: 0,
  brass: 1,
  ace: 2,
  warden: 3,
  mythic: 4,
};

/**
 * Rarity-driven bonus modifier count across ALL module kinds:
 *  - Standard:     0 bonus modifiers
 *  - Brass-Forged: 1 bonus modifier (always)
 *  - Ace-Grade:    2–3 bonus modifiers
 *  - Sky Warden:   3 bonus modifiers (Epic — consistent 3-affix roll without runaway 4-affix spikes)
 *  - Legendary:    4 bonus modifiers
 */
export function rollRarityBonusStatCount(rarity: Rarity): number {
  if (rarity === 'standard') return 0;
  if (rarity === 'brass') return 1;
  if (rarity === 'ace') return Math.random() < 0.62 ? 2 : 3;
  if (rarity === 'warden') return 3;
  return 4;
}

/**
 * Weighted distinct-stat picker so rare chase affixes (like +1 Pierce) stay special
 * and don't undermine the Piercing Tip modifier's identity.
 */
export function pickWeightedDistinctStats(
  entries: Array<{ stat: ModuleBonusStatKey; weight: number }>,
  count: number,
  rng: () => number = Math.random
): ModuleBonusStatKey[] {
  const remaining = entries.filter((e) => e.weight > 0);
  const chosen: ModuleBonusStatKey[] = [];
  const target = Math.min(count, remaining.length);
  for (let n = 0; n < target; n += 1) {
    let totalWeight = 0;
    for (const entry of remaining) totalWeight += entry.weight;
    let r = rng() * totalWeight;
    let pickedIdx = remaining.length - 1;
    for (let i = 0; i < remaining.length; i += 1) {
      r -= remaining[i].weight;
      if (r <= 0) {
        pickedIdx = i;
        break;
      }
    }
    chosen.push(remaining[pickedIdx].stat);
    remaining.splice(pickedIdx, 1);
  }
  return chosen;
}

// ==================== MODULE BONUS AFFIXES (table-driven; shared by drops & the Forge) ====================

/** Roll range per affix stat, in display units (% for multipliers, ms for cast delay). */
interface ModuleAffixRangeSpec {
  baseCap: number;
  hardMax: number;
  minUnits: number;
}

const MODIFIER_AFFIX_RANGES: Partial<Record<ModuleBonusStatKey, ModuleAffixRangeSpec>> = {
  damageMult: { baseCap: 8, hardMax: 26, minUnits: 4 },
  attackSpeedMult: { baseCap: 6, hardMax: 20, minUnits: 3 },
  critChanceAdd: { baseCap: 5, hardMax: 18, minUnits: 3 },
  speedMult: { baseCap: 8, hardMax: 26, minUnits: 5 },
  aoeMult: { baseCap: 7, hardMax: 22, minUnits: 5 },
};

const NON_MODIFIER_AFFIX_RANGES: Partial<Record<ModuleBonusStatKey, ModuleAffixRangeSpec>> = {
  damageMult: { baseCap: 7, hardMax: 22, minUnits: 4 },
  attackSpeedMult: { baseCap: 6, hardMax: 18, minUnits: 3 },
  critChanceAdd: { baseCap: 5, hardMax: 16, minUnits: 3 },
  speedMult: { baseCap: 8, hardMax: 24, minUnits: 5 },
  aoeMult: { baseCap: 7, hardMax: 20, minUnits: 5 },
  cooldownDelta: { baseCap: 12, hardMax: 34, minUnits: 6 },
};

/** Fraction of the ceiling where an affix roll range starts. */
export const MODULE_AFFIX_FLOOR_FRACTION = 0.72;

function getModuleAffixCapScale(kind: ModuleKind, itemLevel: number, rarity: Rarity): number {
  const rarityRank = RARITY_RANK[rarity];
  // Smooth continuous iLvl scaling across Lv 1–90 (preserves Act 1 iLvl 1–8 curve, keeps scaling through Endless Dark)
  const lvlStep =
    itemLevel <= 8 ? Math.max(0, itemLevel - 1) : 7 + (Math.min(90, itemLevel) - 8) * 0.085;
  // Joint iLvl + Rarity multiplier defining the roll floor and value ceiling
  return kind === 'modifier'
    ? 1 + lvlStep * 0.14 + rarityRank * 0.16
    : 1 + lvlStep * 0.12 + rarityRank * 0.14;
}

/**
 * Roll range of one affix stat in display units (`floor..ceiling`), or `null` for fixed
 * affixes (+1 Pierce) and stats this module kind never rolls.
 */
export function getModuleAffixRange(
  kind: ModuleKind,
  stat: ModuleBonusStatKey,
  itemLevel: number,
  rarity: Rarity
): { floor: number; ceiling: number; minUnits: number } | null {
  const spec = (kind === 'modifier' ? MODIFIER_AFFIX_RANGES : NON_MODIFIER_AFFIX_RANGES)[stat];
  if (!spec) return null;
  const ceiling = Math.min(spec.hardMax, spec.baseCap * getModuleAffixCapScale(kind, itemLevel, rarity));
  return { floor: ceiling * MODULE_AFFIX_FLOOR_FRACTION, ceiling, minUnits: spec.minUnits };
}

/** Converts display units (pct / ms) to the stored `ModuleBonusStat.value`. */
export function moduleAffixUnitsToValue(stat: ModuleBonusStatKey, units: number): number {
  if (stat === 'pierceAdd') return Math.max(1, Math.round(units));
  if (stat === 'cooldownDelta') return -Math.round(units) / 1000;
  return Math.round(units) / 100;
}

/** Converts a stored `ModuleBonusStat.value` back to display units (pct / ms / pierce). */
export function moduleAffixValueToUnits(stat: ModuleBonusStatKey, value: number): number {
  if (stat === 'pierceAdd') return Math.round(value);
  if (stat === 'cooldownDelta') return Math.round(Math.abs(value) * 1000);
  return Math.round(value * 100);
}

export function formatModuleAffixLabel(stat: ModuleBonusStatKey, value: number): string {
  const units = moduleAffixValueToUnits(stat, value);
  switch (stat) {
    case 'damageMult':
      return `+${units}% Dmg`;
    case 'attackSpeedMult':
      return `+${units}% Attack Speed`;
    case 'critChanceAdd':
      return `+${units}% Crit`;
    case 'speedMult':
      return `+${units}% Spd`;
    case 'aoeMult':
      return `+${units}% AoE`;
    case 'cooldownDelta':
      return `-${units}ms Cast Delay`;
    case 'pierceAdd':
    default:
      return `+${units} Pierce`;
  }
}

/**
 * Rolls one affix value at a rarity/iLvl. `percentile` (0..1) pins the roll inside the range
 * (Graft uses 0.75); otherwise one `rng()` call is consumed. +1 Pierce is fixed and consumes none.
 */
export function rollModuleAffixValue(
  kind: ModuleKind,
  stat: ModuleBonusStatKey,
  itemLevel: number,
  rarity: Rarity,
  rng: () => number = Math.random,
  percentile?: number
): number {
  if (stat === 'pierceAdd') return 1;
  const range = getModuleAffixRange(kind, stat, itemLevel, rarity);
  if (!range) return 0;
  const t = percentile !== undefined ? Math.max(0, Math.min(1, percentile)) : rng();
  const units = Math.max(range.minUnits, Math.round(range.floor + t * (range.ceiling - range.floor)));
  return moduleAffixUnitsToValue(stat, units);
}

/**
 * Rescales an affix value to a new rarity/iLvl, keeping its relative position in the range
 * (so a Masterwork ×1.5 or a top roll stays proportionally strong). Fixed affixes are unchanged.
 */
export function rescaleModuleAffixValue(
  kind: ModuleKind,
  stat: ModuleBonusStatKey,
  value: number,
  from: { itemLevel: number; rarity: Rarity },
  to: { itemLevel: number; rarity: Rarity }
): number {
  if (stat === 'pierceAdd') return value;
  const a = getModuleAffixRange(kind, stat, from.itemLevel, from.rarity);
  const b = getModuleAffixRange(kind, stat, to.itemLevel, to.rarity);
  if (!a || !b || a.ceiling <= 0) return value;
  const units = moduleAffixValueToUnits(stat, value);
  const scaled = Math.max(b.minUnits, Math.round((units * b.ceiling) / a.ceiling));
  return moduleAffixUnitsToValue(stat, scaled);
}

/** Affix stats a module can roll (weights match drops). Graft and Calibrator use the same pool. */
export function getModuleAffixPool(
  item: Pick<
    ModuleItem,
    | 'kind'
    | 'archetypeId'
    | 'projectileType'
    | 'explosionRadius'
    | 'zoneRadius'
    | 'vortexRadius'
    | 'proximityRadius'
    | 'spireRadius'
    | 'bellowsMaxRadius'
    | 'corrosiveSplashRadius'
  >
): Array<{ stat: ModuleBonusStatKey; weight: number }> {
  if (item.kind === 'modifier') {
    return [
      { stat: 'damageMult', weight: 1.0 },
      { stat: 'attackSpeedMult', weight: 1.0 },
      { stat: 'critChanceAdd', weight: 1.0 },
      ...(item.archetypeId === 'heavy_drift'
        ? []
        : [{ stat: 'speedMult' as ModuleBonusStatKey, weight: 1.0 }]),
      { stat: 'aoeMult', weight: 0.9 },
      // Keep +1 Pierce very rare (~2% roll) and never rolled onto Piercing Tip itself
      ...(item.archetypeId === 'piercing_nose'
        ? []
        : [{ stat: 'pierceAdd' as ModuleBonusStatKey, weight: 0.12 }]),
    ];
  }
  if (item.kind === 'projectile') {
    const hasAoe = Boolean(
      item.explosionRadius ||
        item.zoneRadius ||
        item.vortexRadius ||
        item.proximityRadius ||
        item.spireRadius ||
        item.bellowsMaxRadius ||
        item.corrosiveSplashRadius
    );
    const allowPierce =
      item.projectileType !== 'mine' &&
      item.projectileType !== 'vortex' &&
      item.projectileType !== 'cryo_spire' &&
      item.projectileType !== 'caustic_bellows';
    return [
      { stat: 'damageMult', weight: 1.0 },
      { stat: 'attackSpeedMult', weight: 1.0 },
      { stat: 'critChanceAdd', weight: 0.95 },
      { stat: 'speedMult', weight: 0.9 },
      ...(hasAoe ? [{ stat: 'aoeMult' as ModuleBonusStatKey, weight: 0.95 }] : []),
      ...(allowPierce ? [{ stat: 'pierceAdd' as ModuleBonusStatKey, weight: 0.12 }] : []),
    ];
  }
  if (item.kind === 'multicast') {
    return [
      { stat: 'damageMult', weight: 1.0 },
      { stat: 'attackSpeedMult', weight: 1.0 },
      { stat: 'critChanceAdd', weight: 0.9 },
      { stat: 'speedMult', weight: 0.9 },
      { stat: 'aoeMult', weight: 0.85 },
      { stat: 'pierceAdd', weight: 0.12 },
    ];
  }
  // trigger
  return [
    { stat: 'damageMult', weight: 1.0 },
    { stat: 'attackSpeedMult', weight: 1.0 },
    { stat: 'cooldownDelta', weight: 0.95 },
    { stat: 'pierceAdd', weight: 0.14 },
  ];
}

/**
 * Applies one bonus affix to a module (mutates the item's stat fields) and returns its record.
 * Drops, Temper, Calibrator, Graft, Infusion and Masterwork all go through here, so a rebuilt
 * module always carries exactly the stats its `bonusStats` list says.
 */
export function applyModuleBonusStat(
  item: ModuleItem,
  stat: ModuleBonusStatKey,
  value: number
): ModuleBonusStat {
  const label = formatModuleAffixLabel(stat, value);
  const isModifier = item.kind === 'modifier';
  if (stat === 'damageMult') {
    const factor = 1 + value;
    if (!isModifier && item.kind === 'projectile' && item.baseDamage) {
      item.baseDamage = Number((item.baseDamage * factor).toFixed(1));
    } else if (!isModifier && item.kind === 'trigger' && item.triggerDamageMult !== undefined) {
      item.triggerDamageMult = Number((item.triggerDamageMult * factor).toFixed(3));
    } else {
      item.bonusDamageAdd = Number(((item.bonusDamageAdd ?? 0) + value).toFixed(4));
    }
  } else if (stat === 'attackSpeedMult') {
    item.attackSpeedMult = Number(((item.attackSpeedMult ?? 1) * (1 + value)).toFixed(3));
  } else if (stat === 'critChanceAdd') {
    if (!isModifier && item.kind === 'projectile') {
      item.critChance = Number(Math.min(0.75, (item.critChance ?? 0) + value).toFixed(4));
      if (!item.critMult || item.critMult <= 1) item.critMult = 1.55;
    } else {
      item.critChanceAdd = Number(Math.min(0.65, (item.critChanceAdd ?? 0) + value).toFixed(4));
    }
  } else if (stat === 'speedMult') {
    const mult = 1 + value;
    if (!isModifier && item.kind === 'projectile' && item.baseSpeed) {
      item.baseSpeed = Math.round(item.baseSpeed * mult);
    } else {
      item.speedMult = Number(((item.speedMult ?? 1) * mult).toFixed(3));
    }
  } else if (stat === 'aoeMult') {
    const mult = 1 + value;
    if (!isModifier && item.kind === 'projectile') {
      if (item.explosionRadius) item.explosionRadius = Math.round(item.explosionRadius * mult);
      if (item.zoneRadius) item.zoneRadius = Math.min(115, Math.round(item.zoneRadius * mult));
      if (item.vortexRadius) item.vortexRadius = Math.min(78, Math.round(item.vortexRadius * mult));
      if (item.proximityRadius) item.proximityRadius = Math.round(item.proximityRadius * mult);
    } else {
      item.aoeMult = Number(((item.aoeMult ?? 1) * mult).toFixed(3));
    }
  } else if (stat === 'cooldownDelta') {
    item.cooldownDelta = Number(Math.max(0.01, item.cooldownDelta + value).toFixed(3));
  } else if (stat === 'pierceAdd') {
    if (!isModifier && item.kind === 'projectile') {
      item.basePierce = (item.basePierce ?? 0) + value;
    } else {
      item.pierceAdd = (item.pierceAdd ?? 0) + value;
    }
  }
  return { stat, value, label };
}

/**
 * Rolls the rarity-driven bonus affixes for a freshly created module. RNG call order matches the
 * pre-Forge-v2 roller (count, picks, then one value per non-Pierce stat) so seeded outputs are stable.
 */
function rollModuleBonusStats(
  item: ModuleItem,
  itemLevel: number,
  rarity: Rarity
): ModuleBonusStat[] {
  const count = rollRarityBonusStatCount(rarity);
  if (count <= 0) return [];
  const chosen = pickWeightedDistinctStats(getModuleAffixPool(item), count);
  const rolled: ModuleBonusStat[] = [];
  for (const stat of chosen) {
    const value = rollModuleAffixValue(item.kind, stat, itemLevel, rarity);
    rolled.push(applyModuleBonusStat(item, stat, value));
  }
  return rolled;
}

export function createModuleItem(
  archetypeId: string,
  rarity: Rarity = 'standard',
  rollAffix = true,
  itemLevel = 1
): ModuleItem {
  const bp = MODULE_BLUEPRINTS[archetypeId] ?? MODULE_BLUEPRINTS.rivet_bolt;
  const safeLevel = Math.max(1, Math.floor(itemLevel));
  const totalScale = getItemPowerScale(safeLevel, rarity);
  const softScale = getSoftPowerScale(safeLevel, rarity);
  const modScale =
    bp.kind === 'modifier' ? getModifierPowerScale(safeLevel, rarity) : softScale;
  const cdScale = getCooldownPowerScale(safeLevel, rarity);

  // Scale >=1 modifier damage multipliers upward, and scale multicast per-shot multipliers
  // monotonically with iLvl & rarity toward a strict sub-1.0 ceiling so high-iLvl Double Shot /
  // Triple Fan / 6-Way Nova drops remain exciting upgrades without ever flipping their per-shot
  // penalty into an additive damage bonus.
  let scaledDamageMult: number | undefined;
  if (bp.damageMult !== undefined) {
    if (bp.kind === 'multicast') {
      const ceiling = Math.min(0.95, bp.damageMult * 1.18);
      const progress = 1 - Math.pow(Math.max(1, totalScale), -0.32);
      scaledDamageMult = Number(
        (bp.damageMult + (ceiling - bp.damageMult) * progress).toFixed(4)
      );
    } else {
      scaledDamageMult =
        bp.damageMult >= 1
          ? Number(Math.min(2.6, 1 + (bp.damageMult - 1) * modScale).toFixed(4))
          : bp.damageMult;
    }
  }

  const scaledSpeedMult =
    bp.speedMult !== undefined
      ? bp.speedMult > 1
        ? Number(Math.min(2.0, 1 + (bp.speedMult - 1) * modScale).toFixed(3))
        : bp.speedMult
      : undefined;

  const trigScale = getTriggerPowerScale(safeLevel, rarity);
  const scaledTriggerDmgMult =
    bp.triggerDamageMult !== undefined
      ? Number((bp.triggerDamageMult * trigScale).toFixed(3))
      : undefined;

  // Cooldown scales monotonically with itemLevel & rarity:
  // - Triggers & Multicasts shed cycle overhead
  // - Rapid Breech (negative cooldownDelta) stays untouched on its existing softScale curve
  let scaledCooldown = bp.cooldownDelta;
  if (bp.kind === 'trigger' || bp.kind === 'multicast') {
    scaledCooldown = Number(Math.max(0.015, bp.cooldownDelta * cdScale).toFixed(3));
  } else if (bp.cooldownDelta < 0) {
    scaledCooldown = Number(
      Math.max(-0.14, bp.cooldownDelta * Math.min(2.2, softScale)).toFixed(3)
    );
  }

  const scaledAttackSpeedMult =
    bp.attackSpeedMult !== undefined
      ? bp.kind === 'modifier' && bp.attackSpeedMult > 1
        ? Number((1 + (bp.attackSpeedMult - 1) * softScale).toFixed(3))
        : bp.attackSpeedMult
      : undefined;

  const item: ModuleItem = {
    id: nextUid('mod'),
    archetypeId: bp.archetypeId,
    kind: bp.kind,
    rarity,
    itemLevel: safeLevel,
    name: bp.name,
    shortCode: bp.shortCode,
    summary: bp.summary,
    isExperimental: bp.isExperimental,
    cooldownDelta: scaledCooldown,
    attackSpeedMult: scaledAttackSpeedMult,
    projectileType: bp.projectileType,
    baseDamage: bp.baseDamage
      ? Number((bp.baseDamage * totalScale).toFixed(1))
      : undefined,
    baseSpeed: bp.baseSpeed ? Math.round(bp.baseSpeed * (1 + (softScale - 1) * 0.25)) : undefined,
    bulletRadius: bp.bulletRadius,
    lifetime: bp.lifetime,
    baseSpreadDeg: bp.baseSpreadDeg,
    basePierce: bp.basePierce,
    baseBounces: bp.baseBounces,
    explosionRadius: bp.explosionRadius
      ? Math.round(bp.explosionRadius * (1 + (softScale - 1) * 0.16))
      : undefined,
    critChance: bp.critChance,
    critMult: bp.critMult,
    accelMult: bp.accelMult,
    proximityRadius: bp.proximityRadius,
    shrapnelCount: bp.shrapnelCount,
    shrapnelDamageMult: bp.shrapnelDamageMult,
    igniteDpsMult: bp.igniteDpsMult,
    igniteDuration: bp.igniteDuration,
    burningBonusMult: bp.burningBonusMult
      ? bp.kind === 'modifier'
        ? Number(Math.min(1.45, bp.burningBonusMult * modScale).toFixed(4))
        : bp.burningBonusMult
      : undefined,
    chainJumps: bp.chainJumps,
    chainRange: bp.chainRange,
    chainFalloff: bp.chainFalloff,
    loneBonusMult: bp.loneBonusMult,
    bounceDamageRamp: bp.bounceDamageRamp,
    bounceSpeedRamp: bp.bounceSpeedRamp,
    maxBounceStacks: bp.maxBounceStacks,
    zoneRadius: bp.zoneRadius
      ? Math.min(115, Math.round(bp.zoneRadius * (1 + (softScale - 1) * 0.14)))
      : undefined,
    zoneDuration: bp.zoneDuration,
    zoneDpsMult: bp.zoneDpsMult,
    zoneTickInterval: bp.zoneTickInterval,
    returnApexSec: bp.returnApexSec,
    returnDamageBonus: bp.returnDamageBonus,
    mineArmDelay: bp.mineArmDelay,
    mineTriggerRadius: bp.mineTriggerRadius,
    vortexRadius: bp.vortexRadius
      ? Math.min(72, Math.round(bp.vortexRadius * (1 + (softScale - 1) * 0.1)))
      : undefined,
    vortexDuration: bp.vortexDuration,
    vortexPullSpeed: bp.vortexPullSpeed,
    vortexDpsMult: bp.vortexDpsMult,
    vortexBossBonusMult: bp.vortexBossBonusMult,
    slagSplitCount: bp.slagSplitCount,
    slagDamageMult: bp.slagDamageMult,
    scorchedDuration: bp.scorchedDuration,
    scorchedBonusMult: bp.scorchedBonusMult,
    sunderDuration: bp.sunderDuration,
    sunderBonusMult: bp.sunderBonusMult,
    wispCount: bp.wispCount,
    wispDamageMult: bp.wispDamageMult,
    beamRange: bp.beamRange,
    beamWidth: bp.beamWidth
      ? Math.min(20, Math.round(bp.beamWidth * (1 + (softScale - 1) * 0.12)))
      : undefined,
    orbitRadius: bp.orbitRadius,
    orbitAngularSpeed: bp.orbitAngularSpeed,
    orbitMaxActive: bp.orbitMaxActive,
    orbitHitCooldown: bp.orbitHitCooldown,
    sirenDropDelay: bp.sirenDropDelay,
    chaffClearCap: bp.chaffClearCap
      ? Math.min(3, bp.chaffClearCap + (softScale >= 1.65 ? 1 : 0))
      : undefined,
    chaffClearChance: bp.chaffClearChance,
    chaffDamagePerClear: bp.chaffDamagePerClear,
    rimeStacksOnHit: bp.rimeStacksOnHit,
    rimeFractureCount: bp.rimeFractureCount,
    rimeFractureDmgMult: bp.rimeFractureDmgMult,
    spireRadius: bp.spireRadius
      ? Math.min(138, Math.round(bp.spireRadius * (1 + (softScale - 1) * 0.12)))
      : undefined,
    spirePulseCount: bp.spirePulseCount,
    spirePulseInterval: bp.spirePulseInterval,
    spireNovaShards: bp.spireNovaShards,
    pincerArcSpanPx: bp.pincerArcSpanPx,
    pincerClapBonusMult: bp.pincerClapBonusMult,
    pincerShatterPotency: bp.pincerShatterPotency,
    shatterBonusMult: bp.shatterBonusMult
      ? Number(Math.min(0.62, bp.shatterBonusMult * (1 + (softScale - 1) * 0.35)).toFixed(4))
      : undefined,
    shatterSplintersAdd: bp.shatterSplintersAdd,
    corrosiveStacksOnHit: bp.corrosiveStacksOnHit,
    corrosiveDpsMult: bp.corrosiveDpsMult
      ? bp.kind === 'modifier'
        ? Number(Math.min(0.56, bp.corrosiveDpsMult * (1 + (softScale - 1) * 0.4)).toFixed(4))
        : bp.corrosiveDpsMult
      : undefined,
    corrosiveSplashRadius: bp.corrosiveSplashRadius
      ? Math.min(64, Math.round(bp.corrosiveSplashRadius * (1 + (softScale - 1) * 0.14)))
      : undefined,
    bellowsMaxRadius: bp.bellowsMaxRadius
      ? Math.min(64, Math.round(bp.bellowsMaxRadius * (1 + (softScale - 1) * 0.14)))
      : undefined,
    waspSwarmCount: bp.waspSwarmCount,
    waspCorrodedBonusPerStack: bp.waspCorrodedBonusPerStack,
    corrosiveTickSpeedMult: bp.corrosiveTickSpeedMult
      ? Number(Math.min(0.6, bp.corrosiveTickSpeedMult * (1 + (softScale - 1) * 0.35)).toFixed(4))
      : undefined,
    corrosiveBoilMult: bp.corrosiveBoilMult
      ? Number(Math.min(0.95, bp.corrosiveBoilMult * (1 + (softScale - 1) * 0.32)).toFixed(4))
      : undefined,
    chargeOnHit: bp.chargeOnHit,
    ballZapInterval: bp.ballZapInterval,
    ballZapRange: bp.ballZapRange
      ? Math.min(150, Math.round(bp.ballZapRange * (1 + (softScale - 1) * 0.1)))
      : undefined,
    ballZapTargets: bp.ballZapTargets,
    ballZapDamageMult: bp.ballZapDamageMult,
    ballMaxActive: bp.ballMaxActive,
    maxBounceTriggers: bp.maxBounceTriggers,
    applyDirection: bp.applyDirection,
    damageMult: scaledDamageMult,
    speedMult: scaledSpeedMult,
    // Cap Piercing Tip cleanly at +2..+3 Pierce (avoid wasted +7/+9 Pierce); scaling power moves into armorShredMult!
    pierceAdd: bp.pierceAdd
      ? Math.min(3, bp.pierceAdd + (totalScale >= 2.8 ? 1 : 0))
      : undefined,
    // Cap Ricochet Rim bounces cleanly (+3..+6) while scaling lifetime gently with iLvl
    bounceAdd: bp.bounceAdd
      ? bp.bounceAdd + Math.min(3, Math.floor(Math.max(0, totalScale - 1) / 1.1))
      : undefined,
    armorShredMult: bp.armorShredMult
      ? bp.kind === 'modifier'
        ? Number(Math.min(2.4, bp.armorShredMult * modScale).toFixed(4))
        : bp.armorShredMult
      : undefined,
    homingAdd: bp.homingAdd
      ? Number(Math.min(1.85, bp.homingAdd * (1 + (modScale - 1) * 0.22)).toFixed(3))
      : undefined,
    homingMaxTurnDeg: bp.homingMaxTurnDeg
      ? Math.min(28, Math.round(bp.homingMaxTurnDeg * (1 + (modScale - 1) * 0.14)))
      : undefined,
    spreadAddDeg: bp.spreadAddDeg,
    spreadMult: bp.spreadMult,
    critChanceAdd: bp.critChanceAdd
      ? Number((0.72 - (0.72 - bp.critChanceAdd) / modScale).toFixed(4))
      : undefined,
    critMultAdd: bp.critMultAdd
      ? Number(Math.min(1.35, bp.critMultAdd * modScale).toFixed(4))
      : undefined,
    lifetimeMult: bp.lifetimeMult
      ? Number(Math.min(2.75, 1 + (bp.lifetimeMult - 1) * modScale).toFixed(3))
      : undefined,
    aoeMult: bp.aoeMult
      ? Number(Math.min(1.95, 1 + (bp.aoeMult - 1) * modScale).toFixed(3))
      : undefined,
    forkCount: bp.forkCount,
    forkDamageMult: bp.forkDamageMult
      ? Number((0.95 - (0.95 - bp.forkDamageMult) / modScale).toFixed(4))
      : undefined,
    anchorDamageBonus: bp.anchorDamageBonus
      ? Number(Math.min(0.46, bp.anchorDamageBonus * (1 + (softScale - 1) * 0.45)).toFixed(4))
      : undefined,
    anchorAttackSpeedBonus: bp.anchorAttackSpeedBonus
      ? Number(Math.min(0.38, bp.anchorAttackSpeedBonus * (1 + (softScale - 1) * 0.4)).toFixed(4))
      : undefined,
    corkscrewAmplitude: bp.corkscrewAmplitude,
    corkscrewFrequency: bp.corkscrewFrequency,
    afterburnerDelay: bp.afterburnerDelay,
    afterburnerSpeedMult: bp.afterburnerSpeedMult,
    afterburnerDamageBonus: bp.afterburnerDamageBonus
      ? Number((0.74 - (0.74 - bp.afterburnerDamageBonus) / modScale).toFixed(4))
      : undefined,
    thermiteIgniteDpsMult: bp.thermiteIgniteDpsMult
      ? Number(Math.min(0.54, bp.thermiteIgniteDpsMult * (1 + (softScale - 1) * 0.45)).toFixed(4))
      : undefined,
    thermiteIgniteDuration: bp.thermiteIgniteDuration,
    concussiveVulnBonus: bp.concussiveVulnBonus
      ? Number(Math.min(0.48, bp.concussiveVulnBonus * (1 + (softScale - 1) * 0.45)).toFixed(4))
      : undefined,
    staticChainJumps: bp.staticChainJumps
      ? Math.min(3, bp.staticChainJumps + (totalScale >= 3.2 ? 1 : 0))
      : undefined,
    staticChainRange: bp.staticChainRange
      ? Math.min(175, Math.round(bp.staticChainRange * (1 + (softScale - 1) * 0.12)))
      : undefined,
    staticChainDamageMult: bp.staticChainDamageMult
      ? Number(Math.min(0.62, bp.staticChainDamageMult * (1 + (softScale - 1) * 0.42)).toFixed(4))
      : undefined,
    castCount: bp.castCount,
    castPattern: bp.castPattern,
    wingtipSpanPx: bp.wingtipSpanPx,
    wingtipConvergeDeg: bp.wingtipConvergeDeg,
    triggerEvent: bp.triggerEvent,
    triggerDelay: bp.triggerDelay,
    pulseIntervalSec: bp.pulseIntervalSec,
    // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
    zonePulseIntervalSec: bp.zonePulseIntervalSec
      ? safeLevel >= 41
        ? Number(Math.max(0.65, bp.zonePulseIntervalSec * Math.pow(cdScale, 0.65)).toFixed(2))
        : bp.zonePulseIntervalSec
      : undefined,
    maxPulses: bp.maxPulses,
    triggerDamageMult:
      scaledTriggerDmgMult !== undefined && bp.archetypeId === 'fuse_timer_trigger' && safeLevel >= 41
        ? Number((scaledTriggerDmgMult * (1 + Math.min(0.14, (safeLevel - 40) * 0.0035))).toFixed(3))
        : scaledTriggerDmgMult,
  };

  if (rollAffix) {
    const bonusStats = rollModuleBonusStats(item, safeLevel, rarity);
    if (bonusStats.length > 0) {
      item.bonusStats = bonusStats;
      item.affixLabel = bonusStats.map((s) => s.label).join(' · ');
    }
  }

  return item;
}

interface WeaponBlueprint {
  archetypeId: string;
  name: string;
  subtitle: string;
  damageMult: number;
  cadenceMult: number;
  velocityMult: number;
  spreadDeg: number;
  overchargeBonus: number;
  /** Optional slot offset relative to standard frame slot roll (e.g. -1 or -2 for compact high-stat archetypes). */
  slotOffset?: number;
  /** Optional explicit minimum/maximum slot caps for specialized chassis. */
  minSlotsFloor?: number;
  maxSlotsCap?: number;
  /** Optional specialized build-around chassis identity (gated behind Maw Blueprint unlocks). */
  chassisSpecialty?: WeaponSpecialtyId;
  specialtySummary?: string;
  /** Optional branching slot topology (undefined = standard linear row). */
  topology?: WeaponTopology;
  /** Thematic module pool used ONLY when this weapon rolls random locked slots (0..3). */
  lockAffinityPool: string[];
}

export const WEAPON_BLUEPRINTS: Record<string, WeaponBlueprint> = {
  sopwith_rivet: {
    archetypeId: 'sopwith_rivet',
    name: 'Sopwith Twin-Rivet',
    subtitle: 'Balanced',
    damageMult: 1.0,
    cadenceMult: 1.0,
    velocityMult: 1.0,
    spreadDeg: 3,
    overchargeBonus: 0.1,
    lockAffinityPool: [
      'rivet_bolt',
      'rapid_breech',
      'twin_barrel',
      'on_hit_trigger',
      'deadeye_lens',
    ],
  },
  brimstone_flak: {
    archetypeId: 'brimstone_flak',
    name: 'Brimstone Carbine',
    subtitle: 'Heavy Scatter',
    damageMult: 1.24,
    cadenceMult: 0.86,
    velocityMult: 0.94,
    spreadDeg: 7,
    overchargeBonus: 0.15,
    lockAffinityPool: [
      'flak_canister',
      'napalm_canister',
      'clockwork_mine',
      'magma_mortar',
      'heavy_brass',
      'heavy_drift',
      'thermal_overpressure',
      'incendiary_flare',
      'on_kill_trigger',
      'on_expire_trigger',
    ],
  },
  valkyrie_seeker: {
    archetypeId: 'valkyrie_seeker',
    name: 'Valkyrie Repeater',
    subtitle: 'Rapid Attack Speed',
    damageMult: 0.96,
    cadenceMult: 1.22,
    velocityMult: 1.08,
    spreadDeg: 5,
    overchargeBonus: 0.15,
    lockAffinityPool: [
      'whisker_seeker',
      'arc_spark',
      'gyro_glaive',
      'rapid_breech',
      'splitting_fork',
      'on_hit_trigger',
    ],
  },
  galeforce_twin: {
    archetypeId: 'galeforce_twin',
    name: 'Gale-Force Twin',
    subtitle: 'High Velocity',
    damageMult: 1.04,
    cadenceMult: 1.06,
    velocityMult: 1.22,
    spreadDeg: 4,
    overchargeBonus: 0.18,
    lockAffinityPool: [
      'twin_barrel',
      'piercing_nose',
      'rivet_bolt',
      'ricochet_rim',
      'deadeye_lens',
      'sniper_choke',
      'on_crit_trigger',
      'on_bounce_trigger',
    ],
  },
  sparkcoil_detonator: {
    archetypeId: 'sparkcoil_detonator',
    name: 'Spark-Coil Detonator',
    subtitle: 'Overcharge',
    damageMult: 1.08,
    cadenceMult: 1.1,
    velocityMult: 1.15,
    spreadDeg: 4,
    overchargeBonus: 0.25,
    lockAffinityPool: [
      'arc_spark',
      'magneto_snare',
      'clockwork_mine',
      'soul_shard_lance',
      'on_hit_trigger',
      'fuse_timer_trigger',
      'on_expire_trigger',
      'on_bounce_trigger',
      'brass_nova',
    ],
  },
  clockwork_rotary: {
    archetypeId: 'clockwork_rotary',
    name: 'Clockwork Rotary',
    subtitle: 'Rapid Heavy',
    damageMult: 1.12,
    cadenceMult: 1.12,
    velocityMult: 1.16,
    spreadDeg: 6,
    overchargeBonus: 0.28,
    lockAffinityPool: [
      'tri_fan',
      'on_kill_trigger',
      'on_crit_trigger',
      'on_bounce_trigger',
      'sawtooth_disc',
      'gyro_glaive',
      'soul_shard_lance',
      'piercing_nose',
      'splitting_fork',
    ],
  },
  // --- SPECIALIZED CHASSIS ARCHETYPES (Full iLvl slot parity, no lower-slot penalties) ---
  bullpup_breech: {
    archetypeId: 'bullpup_breech',
    name: 'Bulldog Hand-Cannon',
    subtitle: 'Heavy Punch',
    damageMult: 1.28,
    cadenceMult: 0.88,
    velocityMult: 1.12,
    spreadDeg: 2.0,
    overchargeBonus: 0.25,
    lockAffinityPool: [
      'heavy_brass',
      'deadeye_lens',
      'rivet_bolt',
      'flak_canister',
      'clockwork_mine',
      'magma_mortar',
      'thermal_overpressure',
      'sawtooth_disc',
    ],
  },
  spitfire_micro: {
    archetypeId: 'spitfire_micro',
    name: 'Spitfire Repeater',
    subtitle: 'Hyper Rate',
    damageMult: 0.94,
    cadenceMult: 1.28,
    velocityMult: 1.18,
    spreadDeg: 2.8,
    overchargeBonus: 0.22,
    lockAffinityPool: [
      'rapid_breech',
      'arc_spark',
      'incendiary_flare',
      'whisker_seeker',
      'twin_barrel',
      'on_hit_trigger',
    ],
  },
  monolith_rail: {
    archetypeId: 'monolith_rail',
    name: 'Monolith Rail-Bore',
    subtitle: 'Precision',
    damageMult: 1.22,
    cadenceMult: 1.02,
    velocityMult: 1.38,
    spreadDeg: 1.2,
    overchargeBonus: 0.28,
    lockAffinityPool: [
      'sniper_choke',
      'deadeye_lens',
      'piercing_nose',
      'rivet_bolt',
      'gyro_glaive',
      'soul_shard_lance',
      'on_crit_trigger',
      'on_bounce_trigger',
    ],
  },
  wishbone_manifold: {
    archetypeId: 'wishbone_manifold',
    name: 'Wishbone Twin-Manifold',
    subtitle: 'Forked 2-Lane',
    damageMult: 1.0,
    cadenceMult: 1.0,
    velocityMult: 1.0,
    spreadDeg: 3.5,
    overchargeBonus: 0.14,
    minSlotsFloor: 7,
    maxSlotsCap: 9,
    topology: {
      kind: 'forked',
      stemSlots: 3,
      laneCount: 2,
      shapeId: 'wishbone',
    },
    lockAffinityPool: [
      'rivet_bolt',
      'flak_canister',
      'twin_barrel',
      'heavy_brass',
      'on_hit_trigger',
      'fuse_timer_trigger',
    ],
  },
  trident_manifold: {
    archetypeId: 'trident_manifold',
    name: 'Trident Tri-Manifold',
    subtitle: 'Forked 3-Lane',
    damageMult: 1.0,
    cadenceMult: 1.0,
    velocityMult: 1.0,
    spreadDeg: 4.0,
    overchargeBonus: 0.16,
    minSlotsFloor: 8,
    maxSlotsCap: 9,
    topology: {
      kind: 'forked',
      stemSlots: 3,
      laneCount: 3,
      shapeId: 'trident',
    },
    lockAffinityPool: [
      'rivet_bolt',
      'flak_canister',
      'twin_barrel',
      'heavy_brass',
      'on_hit_trigger',
      'fuse_timer_trigger',
    ],
  },
  // --- MAW-UNLOCKED SPECIALIZED CHASSIS ARCHETYPES (4 Build-Around Endgame Frames) ---
  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  // See docs/decisions/0002-experimental-ordnance-and-maw-chassis-balance.md
  compact_powerhouse: {
    archetypeId: 'compact_powerhouse',
    name: "Ace's Pocket Howitzer",
    subtitle: 'Compact Powerhouse',
    damageMult: 2.65,
    cadenceMult: 1.28,
    velocityMult: 1.2,
    spreadDeg: 1.8,
    overchargeBonus: 0.2,
    minSlotsFloor: 4,
    maxSlotsCap: 5,
    chassisSpecialty: 'compact_powerhouse',
    specialtySummary: '4–5 Slot Cap · Heavy Chassis Punch · +25% Crit Mult · Zero Calibration Lag',
    lockAffinityPool: [
      'rivet_bolt',
      'flak_canister',
      'sawtooth_disc',
      'soul_shard_lance',
      'heavy_brass',
      'deadeye_lens',
      'sniper_choke',
      'twin_barrel',
    ],
  },
  thermal_igniter: {
    archetypeId: 'thermal_igniter',
    name: 'Furnace-Core Igniter',
    subtitle: 'Thermal Chassis',
    damageMult: 1.34,
    cadenceMult: 1.18,
    velocityMult: 1.06,
    spreadDeg: 3.0,
    overchargeBonus: 0.18,
    minSlotsFloor: 8,
    maxSlotsCap: 9,
    chassisSpecialty: 'thermal_igniter',
    specialtySummary: 'Primary Hits Ignite (20%/s) · +25% Burn & Scorch · +12% Dmg vs Burning',
    lockAffinityPool: [
      'incendiary_flare',
      'napalm_canister',
      'magma_mortar',
      'thermal_overpressure',
      'heavy_brass',
      'on_hit_trigger',
      'fuse_timer_trigger',
    ],
  },
  blast_broadhead: {
    archetypeId: 'blast_broadhead',
    name: 'Siege-Mortar Broadhead',
    subtitle: 'Blast & Zone Chassis',
    damageMult: 1.28,
    cadenceMult: 1.09,
    velocityMult: 0.98,
    spreadDeg: 4.0,
    overchargeBonus: 0.22,
    minSlotsFloor: 8,
    maxSlotsCap: 9,
    chassisSpecialty: 'blast_broadhead',
    specialtySummary: '+18% Blast & Zone Radius · +15% Zone Duration · 0.38s Zone Trigger ICD',
    lockAffinityPool: [
      'flak_canister',
      'napalm_canister',
      'clockwork_mine',
      'magneto_snare',
      'magma_mortar',
      'heavy_drift',
      'fuse_timer_trigger',
      'on_expire_trigger',
    ],
  },
  heavy_ten_bore: {
    archetypeId: 'heavy_ten_bore',
    name: 'Dreadnought Ten-Bore',
    subtitle: '10-Slot Pinnacle',
    damageMult: 1.0,
    cadenceMult: 0.88,
    velocityMult: 1.04,
    spreadDeg: 4.5,
    overchargeBonus: 0.24,
    minSlotsFloor: 9,
    maxSlotsCap: 10,
    chassisSpecialty: 'heavy_ten_bore',
    specialtySummary: '10-Slot Heavy Ceiling · -25% Trigger Cast-Time Drag · Payloads Overload 1.5× Later · Heavy Recoil Cadence',
    lockAffinityPool: [
      'on_hit_trigger',
      'on_crit_trigger',
      'fuse_timer_trigger',
      'on_bounce_trigger',
      'tri_fan',
      'rivet_bolt',
      'arc_spark',
      'sawtooth_disc',
      'soul_shard_lance',
    ],
  },
};

export const SPECIALIZED_WEAPON_ARCHETYPES: WeaponSpecialtyId[] = [
  'compact_powerhouse',
  'thermal_igniter',
  'blast_broadhead',
  'heavy_ten_bore',
];

export const WEAPON_SPECIALTY_SPECS: Record<
  WeaponSpecialtyId,
  { label: string; minSlots: number; maxSlots: number; summary: string }
> = {
  compact_powerhouse: {
    label: WEAPON_BLUEPRINTS.compact_powerhouse.name,
    minSlots: WEAPON_BLUEPRINTS.compact_powerhouse.minSlotsFloor ?? 4,
    maxSlots: WEAPON_BLUEPRINTS.compact_powerhouse.maxSlotsCap ?? 5,
    summary: WEAPON_BLUEPRINTS.compact_powerhouse.specialtySummary ?? '',
  },
  thermal_igniter: {
    label: WEAPON_BLUEPRINTS.thermal_igniter.name,
    minSlots: WEAPON_BLUEPRINTS.thermal_igniter.minSlotsFloor ?? 8,
    maxSlots: WEAPON_BLUEPRINTS.thermal_igniter.maxSlotsCap ?? 9,
    summary: WEAPON_BLUEPRINTS.thermal_igniter.specialtySummary ?? '',
  },
  blast_broadhead: {
    label: WEAPON_BLUEPRINTS.blast_broadhead.name,
    minSlots: WEAPON_BLUEPRINTS.blast_broadhead.minSlotsFloor ?? 8,
    maxSlots: WEAPON_BLUEPRINTS.blast_broadhead.maxSlotsCap ?? 9,
    summary: WEAPON_BLUEPRINTS.blast_broadhead.specialtySummary ?? '',
  },
  heavy_ten_bore: {
    label: WEAPON_BLUEPRINTS.heavy_ten_bore.name,
    minSlots: WEAPON_BLUEPRINTS.heavy_ten_bore.minSlotsFloor ?? 9,
    maxSlots: WEAPON_BLUEPRINTS.heavy_ten_bore.maxSlotsCap ?? 10,
    summary: WEAPON_BLUEPRINTS.heavy_ten_bore.specialtySummary ?? '',
  },
};

export const SPECIALIZED_WEAPON_SET = new Set<string>(SPECIALIZED_WEAPON_ARCHETYPES);

/** Regular campaign & Endless Dark weapon archetypes (capped at 9 slots). */
export const STANDARD_WEAPON_ARCHETYPES = Object.keys(WEAPON_BLUEPRINTS).filter(
  (id) => !SPECIALIZED_WEAPON_SET.has(id)
);

export const ALL_WEAPON_ARCHETYPES = STANDARD_WEAPON_ARCHETYPES;
export const ALL_WEAPON_ARCHETYPES_WITH_SPECIALIZED = Object.keys(WEAPON_BLUEPRINTS);

export const ACT_1_WEAPON_ARCHETYPES: readonly string[] = [
  'sopwith_rivet',
  'brimstone_flak',
  'valkyrie_seeker',
  'galeforce_twin',
  'sparkcoil_detonator',
  'bullpup_breech',
  'spitfire_micro',
];

/**
 * Returns the branching topology for a weapon (or archetype ID), or undefined for standard linear frames.
 * Topology is always derived from the blueprint — never persisted on WeaponItem.
 */
export function getWeaponTopology(
  weaponOrArchetype: Pick<WeaponItem, 'archetypeId'> | string
): WeaponTopology | undefined {
  const id = typeof weaponOrArchetype === 'string' ? weaponOrArchetype : weaponOrArchetype.archetypeId;
  return WEAPON_BLUEPRINTS[id]?.topology;
}

/**
 * Pure slot layout mapper for any weapon and totalSlots count.
 * - Linear frames: all slots in `stem`, `lanes: []`.
 * - Forked frames: first `stemSlots` indices in `stem`, remaining indices distributed round-robin
 *   across `lanes` (0, 1, ..., laneCount - 1, 0, ...) so Socket Punch always extends the shortest lane.
 */
export function getSlotLayout(
  weapon: Pick<WeaponItem, 'archetypeId' | 'totalSlots'>
): SlotLayout {
  const totalSlots = Math.max(0, Math.floor(weapon.totalSlots));
  const topology = getWeaponTopology(weapon);
  if (!topology || topology.kind !== 'forked') {
    const stem: number[] = [];
    for (let i = 0; i < totalSlots; i += 1) {
      stem.push(i);
    }
    return { stem, lanes: [] };
  }

  const stemCount = Math.min(totalSlots, Math.max(0, topology.stemSlots));
  const stem: number[] = [];
  for (let i = 0; i < stemCount; i += 1) {
    stem.push(i);
  }
  const lanes: number[][] = Array.from({ length: topology.laneCount }, () => []);
  for (let i = stemCount; i < totalSlots; i += 1) {
    const laneIdx = (i - stemCount) % topology.laneCount;
    lanes[laneIdx].push(i);
  }
  return { stem, lanes };
}

/**
 * Standard weapon archetype pool allowed for a given campaign Act (1 = Act 1, 2 = Act 2, ...).
 * Forked Frames (Wishbone / Trident) are gated to Act 3+.
 * Re-exported from `campaign.ts` alongside `getAllowedModuleIdsForAct`.
 */
export function getAllowedWeaponArchetypesForAct(actNumber: number): string[] {
  const act = Math.max(1, Math.floor(actNumber));
  if (act <= 1) return [...ACT_1_WEAPON_ARCHETYPES];
  if (act < 3) {
    return STANDARD_WEAPON_ARCHETYPES.filter((id) => !WEAPON_BLUEPRINTS[id]?.topology);
  }
  return [...STANDARD_WEAPON_ARCHETYPES];
}

export const STANDARD_MAX_WEAPON_SLOTS = 9;
export const MAX_WEAPON_SLOTS = 10;
export const MAX_RANDOM_WEAPON_LOCKS = 3;
export const MAX_PINNACLE_WEAPON_LOCKS = 4;
export const LOCKED_SLOT_ILVL_BONUS = 3;

export function getWeaponMaxSlots(
  weaponOrArchetype: Pick<WeaponItem, 'archetypeId' | 'maxSlots' | 'totalSlots'> | string
): number {
  if (typeof weaponOrArchetype === 'string') {
    const bp = WEAPON_BLUEPRINTS[weaponOrArchetype];
    return bp?.maxSlotsCap ?? STANDARD_MAX_WEAPON_SLOTS;
  }
  const bp = WEAPON_BLUEPRINTS[weaponOrArchetype.archetypeId];
  const specCap = weaponOrArchetype.maxSlots ?? bp?.maxSlotsCap ?? STANDARD_MAX_WEAPON_SLOTS;
  // Grandfather pre-1.15.0 10-slot regular weapons cleanly without stripping slots
  return Math.max(specCap, weaponOrArchetype.totalSlots);
}

export function getLockedSlotIlvlBonus(itemLevel: number): number {
  return itemLevel >= 41 ? 4 : LOCKED_SLOT_ILVL_BONUS;
}

export function getMaxRandomWeaponLocks(totalSlots: number): number {
  if (totalSlots <= 5) return Math.min(1, Math.max(0, totalSlots - 3));
  const cap = totalSlots >= 9 ? MAX_PINNACLE_WEAPON_LOCKS : MAX_RANDOM_WEAPON_LOCKS;
  return Math.min(cap, Math.max(0, totalSlots - 2));
}

function rollWeighted(entries: Array<[number, number]>): number {
  let total = 0;
  for (const [, weight] of entries) total += weight;
  let r = Math.random() * total;
  for (const [value, weight] of entries) {
    r -= weight;
    if (r <= 0) return value;
  }
  return entries[entries.length - 1][0];
}

/**
 * Smoothly stepped Item Level weapon slot progression on the 10-levels-per-Act ladder:
 *  - iLvl 1–10  (Act 1):  3 slots
 *  - iLvl 11–14 (Early Act 2): 3–4 slots
 *  - iLvl 15–20 (Mid/Late Act 2): 4 slots (never 3 slots at iLvl 15+!)
 *  - iLvl 21–24 (Early Act 3): 4–5 slots
 *  - iLvl 25–30 (Mid/Late Act 3): 5 slots
 *  - iLvl 31–34 (Early Act 4): 5–6 slots
 *  - iLvl 35–40 (Mid/Late Act 4): 6 slots
 *  - iLvl 41–44 (Early Act 5): 6–7 slots, iLvl 45–50: 7 slots
 *  - iLvl 51–54 (Early Act 6): 7–8 slots, iLvl 55–60: 8 slots
 *  - iLvl 61+   (Act 7+): regular frames cap cleanly at 8–9 slots (10 slots reserved for Dreadnought Ten-Bore!)
 */
export function rollWeaponSlotCount(rarity: Rarity, itemLevel = 1): number {
  const lvl = Math.max(1, Math.floor(itemLevel));

  if (lvl <= 10) return 3;

  const rollBand = (low: number, high: number): number => {
    if (rarity === 'standard') return rollWeighted([[low, 70], [high, 30]]);
    if (rarity === 'brass') return rollWeighted([[low, 45], [high, 55]]);
    if (rarity === 'ace') return rollWeighted([[low, 20], [high, 80]]);
    if (rarity === 'warden') return rollWeighted([[low, 8], [high, 92]]);
    return high;
  };

  if (lvl <= 14) return rollBand(3, 4);
  if (lvl <= 20) return 4;
  if (lvl <= 24) return rollBand(4, 5);
  if (lvl <= 30) return 5;
  if (lvl <= 34) return rollBand(5, 6);
  if (lvl <= 40) return 6;
  if (lvl <= 44) return rollBand(6, 7);
  if (lvl <= 50) return 7;
  if (lvl <= 54) return rollBand(7, 8);
  if (lvl <= 60) return 8;

  // iLvl 61+ (Deep Endless Dark & beyond): regular chassis standardize at 8–9 slots
  if (rarity === 'standard') return rollWeighted([[8, 85], [9, 15]]);
  if (rarity === 'brass') return rollWeighted([[8, 55], [9, 45]]);
  if (rarity === 'ace') return rollWeighted([[8, 25], [9, 75]]);
  if (rarity === 'warden') return rollWeighted([[8, 10], [9, 90]]);
  return 9;
}

/**
 * Resolves weapon slot count for both regular (max 9) and Specialized Weapon Chassis
 * (Compact Powerhouse 4–5, Thermal/Blast 8–9, Heavy Ten-Bore 9–10).
 */
export function rollWeaponSlotsForArchetype(
  archetypeId: string,
  rarity: Rarity,
  itemLevel = 1
): number {
  const bp = WEAPON_BLUEPRINTS[archetypeId];
  if (bp?.chassisSpecialty === 'compact_powerhouse') {
    if (rarity === 'warden' || rarity === 'mythic') return 5;
    return Math.random() < 0.72 ? 5 : 4;
  }
  if (bp?.chassisSpecialty === 'heavy_ten_bore') {
    if (rarity === 'warden' || rarity === 'mythic') return 10;
    return Math.random() < 0.65 ? 10 : 9;
  }
  if (bp?.chassisSpecialty === 'thermal_igniter' || bp?.chassisSpecialty === 'blast_broadhead') {
    if (rarity === 'warden' || rarity === 'mythic') return 9;
    return Math.random() < 0.7 ? 9 : 8;
  }
  const cap = bp?.maxSlotsCap ?? STANDARD_MAX_WEAPON_SLOTS;
  const floor = bp?.minSlotsFloor ?? 3;
  return Math.max(floor, Math.min(cap, rollWeaponSlotCount(rarity, itemLevel)));
}

/**
 * Rolls 0 to 3 locked innate modules (up to 4 on 9–10 slot pinnacle frames).
 * Locked slots ALWAYS progress contiguously from the beginning (0, 1, 2...)
 * and NEVER lock the penultimate or final slot (`maxAllowedLocks <= totalSlots - 2`),
 * guaranteeing open trailing slots for player customization.
 * Every riveted locked module receives a built-in +1 iLvl bonus above the weapon's own level.
 */
function rollRandomLockedSlots(
  bp: WeaponBlueprint,
  totalSlots: number,
  rarity: Rarity,
  itemLevel: number,
  allowedModuleIds?: string[]
): Record<number, ModuleItem> {
  const baseMaxLocks = getMaxRandomWeaponLocks(totalSlots);
  const maxAllowedLocks =
    bp.topology?.kind === 'forked'
      ? Math.min(baseMaxLocks, bp.topology.stemSlots)
      : baseMaxLocks;
  const lockWeights: Array<[number, number]> =
    totalSlots >= 9
      ? [
          [0, 32],
          [1, 30],
          [2, 20],
          [3, 12],
          [4, 6],
        ]
      : [
          [0, 42],
          [1, 34],
          [2, 16],
          [3, 8],
        ];
  const lockCount = Math.min(maxAllowedLocks, rollWeighted(lockWeights));

  const lockedSlots: Record<number, ModuleItem> = {};
  if (lockCount <= 0) return lockedSlots;

  const allowedSet: ReadonlySet<string> =
    allowedModuleIds && allowedModuleIds.length > 0
      ? new Set(allowedModuleIds)
      : new Set(DEFAULT_DROP_MODULE_ARCHETYPES);
  const globalPool = ALL_MODULE_ARCHETYPES.filter((id) => allowedSet.has(id));
  const affinityPool = bp.lockAffinityPool.filter((id) => allowedSet.has(id));
  const fullPool = [...affinityPool, ...globalPool];
  const lockIlvlBonus = getLockedSlotIlvlBonus(itemLevel);
  const boostedLevel = itemLevel + lockIlvlBonus;

  let hasLockedProjectileBefore = false;
  let prevWasTrigger = false;
  let prevWasProjectile = false;

  // Walk left-to-right across contiguous leading slots 0 .. lockCount - 1.
  // Because lockCount <= totalSlots - 2, at least 2 open slots always follow.
  for (let pos = 0; pos < lockCount; pos += 1) {
    const allowTrigger = pos > 0 && hasLockedProjectileBefore && !prevWasTrigger;
    // Keep back-to-back riveted projectiles very rare (~5% gate * pool projectile share ≈ 1–2% effective)
    const avoidBackToBackProjectile = prevWasProjectile && Math.random() >= 0.05;
    const useAffinity = affinityPool.length > 0 && Math.random() < 0.72;
    const rawPool = useAffinity ? affinityPool : fullPool;

    const filterSlotCandidates = (pool: string[], excludeProjectiles: boolean) =>
      pool.filter((id) => {
        const kind = MODULE_BLUEPRINTS[id]?.kind;
        if (!kind) return false;
        if (kind === 'trigger' && !allowTrigger) return false;
        if (excludeProjectiles && kind === 'projectile') return false;
        return true;
      });

    let validPool = filterSlotCandidates(rawPool, avoidBackToBackProjectile);
    if (validPool.length === 0 && avoidBackToBackProjectile) {
      validPool = filterSlotCandidates(fullPool, true);
    }
    const fallbackPool = filterSlotCandidates(globalPool, avoidBackToBackProjectile);
    const unrestrictedFallback = filterSlotCandidates(globalPool, false);
    const pickPool =
      validPool.length > 0
        ? validPool
        : fallbackPool.length > 0
          ? fallbackPool
          : unrestrictedFallback.length > 0
            ? unrestrictedFallback
            : ['rivet_bolt'];
    const arch = pickPool[Math.floor(Math.random() * pickPool.length)];

    const mod = createModuleItem(arch, rarity, false, boostedLevel);
    mod.affixLabel = `+${lockIlvlBonus} iLvl Riveted`;
    lockedSlots[pos] = mod;

    if (mod.kind === 'projectile') {
      hasLockedProjectileBefore = true;
    }
    prevWasTrigger = mod.kind === 'trigger';
    prevWasProjectile = mod.kind === 'projectile';
  }

  return lockedSlots;
}

export interface CreateWeaponOptions {
  forcedSlots?: number;
  forcedLockedSlots?: Record<number, ModuleItem>;
  itemLevel?: number;
  allowedModuleIds?: string[];
}

export function createWeaponItem(
  archetypeId: string,
  rarity: Rarity = 'standard',
  options?: CreateWeaponOptions
): WeaponItem {
  const bp = WEAPON_BLUEPRINTS[archetypeId] ?? WEAPON_BLUEPRINTS.sopwith_rivet;
  const safeLevel = Math.max(1, Math.floor(options?.itemLevel ?? 1));
  const totalSlots =
    options?.forcedSlots ?? rollWeaponSlotsForArchetype(bp.archetypeId, rarity, safeLevel);

  const chassisScale = getWeaponChassisPowerScale(safeLevel, rarity);
  const softScale = getSoftPowerScale(safeLevel, rarity);
  const cdScale = getCooldownPowerScale(safeLevel, rarity);

  const lockedSlots =
    options?.forcedLockedSlots !== undefined
      ? options.forcedLockedSlots
      : rollRandomLockedSlots(bp, totalSlots, rarity, safeLevel, options?.allowedModuleIds);

  const scaledCadence = Number((bp.cadenceMult / cdScale).toFixed(3));
  const scaledCooldown = Number((1 / scaledCadence).toFixed(3));

  const maxSlots = Math.max(totalSlots, bp.maxSlotsCap ?? STANDARD_MAX_WEAPON_SLOTS);

  return {
    id: nextUid('wpn'),
    archetypeId: bp.archetypeId,
    rarity,
    itemLevel: safeLevel,
    name: bp.name,
    subtitle: bp.subtitle,
    totalSlots,
    maxSlots,
    chassisSpecialty: bp.chassisSpecialty,
    specialtyName: bp.chassisSpecialty ? bp.subtitle : undefined,
    specialtySummary: bp.specialtySummary,
    socketPunched: false,
    slotOffset: bp.slotOffset,
    baseStats: {
      damageMult: Number((bp.damageMult * chassisScale).toFixed(3)),
      cadenceMult: scaledCadence,
      cooldownMult: scaledCooldown,
      velocityMult: Number(
        (bp.velocityMult * (1 + (softScale - 1) * 0.3)).toFixed(3)
      ),
      spreadDeg: bp.spreadDeg,
      overchargeBonus: Number(
        (bp.overchargeBonus + Math.min(0.6, (softScale - 1) * 0.22)).toFixed(2)
      ),
    },
    lockedSlots,
  };
}

export function rollModuleDrop(
  itemLevel: number,
  source: RarityRollSource = 'regular',
  minRarity?: Rarity,
  luckBoost = 0,
  allowedModuleIds?: string[],
  forceKind?: ModuleItem['kind'],
  moduleKindBias?: 'projectile' | 'support',
  wardenChanceBoost = 0
): ModuleItem {
  const safeLevel = Math.max(1, Math.floor(itemLevel));
  const rarity = rollRarityForSource(source, minRarity, luckBoost, wardenChanceBoost);
  const allowedSet: ReadonlySet<string> =
    allowedModuleIds && allowedModuleIds.length > 0
      ? new Set(allowedModuleIds)
      : new Set(DEFAULT_DROP_MODULE_ARCHETYPES);

  const filterAllowed = (ids: string[]) => ids.filter((id) => allowedSet.has(id));

  const triggers = filterAllowed([
    'on_hit_trigger',
    'on_kill_trigger',
    'fuse_timer_trigger',
    'on_crit_trigger',
    'on_expire_trigger',
    'on_bounce_trigger',
    'on_shatter_trigger',
  ]);
  const multicasts = filterAllowed([
    'twin_barrel',
    'wingtip_pods',
    'tri_fan',
    'brass_nova',
  ]);
  const modifiers = filterAllowed([
    'heavy_brass',
    'whisker_seeker',
    'piercing_nose',
    'corkscrew_rifling',
    'ricochet_rim',
    'rapid_breech',
    'deadeye_lens',
    'sniper_choke',
    'heavy_drift',
    'splitting_fork',
    'thermal_overpressure',
    'delayed_afterburner',
    'thermite_jacket',
    'concussive_rivet',
    'static_coil',
    'brittle_primer',
    'vitriol_coating',
    'alkahest_catalyst',
  ]);
  const projectiles = filterAllowed([
    'rivet_bolt',
    'flak_canister',
    'incendiary_flare',
    'arc_spark',
    'ball_lightning',
    'sawtooth_disc',
    'napalm_canister',
    'gyro_glaive',
    'clockwork_mine',
    'magneto_snare',
    'magma_mortar',
    'soul_shard_lance',
    'dive_siren',
    'carbon_beam',
    'propwash_chaff',
    'clockwork_orbital',
    'hoarfrost_needle',
    'cryo_spire',
    'glacial_pincer',
    'vitriol_ampoule',
    'caustic_bellows',
    'blight_wasp',
  ]);

  if (forceKind === 'trigger' && triggers.length > 0) {
    const arch = triggers[Math.floor(Math.random() * triggers.length)];
    return createModuleItem(arch, rarity, true, safeLevel);
  }
  if (forceKind === 'modifier' && modifiers.length > 0) {
    const arch = modifiers[Math.floor(Math.random() * modifiers.length)];
    return createModuleItem(arch, rarity, true, safeLevel);
  }
  if (forceKind === 'multicast' && multicasts.length > 0) {
    const arch = multicasts[Math.floor(Math.random() * multicasts.length)];
    return createModuleItem(arch, rarity, true, safeLevel);
  }
  if (forceKind === 'projectile' && projectiles.length > 0) {
    const arch = projectiles[Math.floor(Math.random() * projectiles.length)];
    return createModuleItem(arch, rarity, true, safeLevel);
  }

  // Weight only categories that actually have unlocked modules in this Act.
  // Dedicated '+Attack Mods' maps strongly weight Projectiles; '+Modules' maps favor Modifiers/Triggers/Multicasts.
  const weights =
    moduleKindBias === 'projectile'
      ? { trigger: 12, modifier: 10, projectile: 72, multicast: 6 }
      : moduleKindBias === 'support'
        ? { trigger: 36, modifier: 42, projectile: 8, multicast: 14 }
        : { trigger: 30, modifier: 30, projectile: 26, multicast: 14 };

  const buckets: Array<{ weight: number; pool: string[] }> = [];
  if (triggers.length > 0) buckets.push({ weight: weights.trigger, pool: triggers });
  if (modifiers.length > 0) buckets.push({ weight: weights.modifier, pool: modifiers });
  if (projectiles.length > 0) buckets.push({ weight: weights.projectile, pool: projectiles });
  if (multicasts.length > 0) buckets.push({ weight: weights.multicast, pool: multicasts });

  let chosenPool = projectiles.length > 0 ? projectiles : ['rivet_bolt'];
  if (buckets.length > 0) {
    const totalWeight = buckets.reduce((acc, b) => acc + b.weight, 0);
    let r = Math.random() * totalWeight;
    for (const bucket of buckets) {
      r -= bucket.weight;
      if (r <= 0) {
        chosenPool = bucket.pool;
        break;
      }
    }
  }

  const arch = chosenPool[Math.floor(Math.random() * chosenPool.length)];
  return createModuleItem(arch, rarity, true, safeLevel);
}

export function rollWeaponDrop(
  itemLevel: number,
  source: RarityRollSource = 'regular',
  minRarity?: Rarity,
  luckBoost = 0,
  allowedModuleIds?: string[],
  wardenChanceBoost = 0,
  unlockedSpecialties?: WeaponSpecialtyId[]
): WeaponItem {
  const safeLevel = Math.max(1, Math.floor(itemLevel));
  const rarity = rollRarityForSource(source, minRarity, luckBoost, wardenChanceBoost);
  if (
    unlockedSpecialties &&
    unlockedSpecialties.length > 0 &&
    safeLevel >= 41 &&
    Math.random() < 0.28
  ) {
    const spec =
      unlockedSpecialties[Math.floor(Math.random() * unlockedSpecialties.length)];
    return createWeaponItem(spec, rarity, { itemLevel: safeLevel, allowedModuleIds });
  }
  const actNumber = Math.floor((safeLevel - 1) / LEVELS_PER_ACT) + 1;
  const pool = getAllowedWeaponArchetypesForAct(actNumber);
  const arch = pool[Math.floor(Math.random() * pool.length)];
  return createWeaponItem(arch, rarity, { itemLevel: safeLevel, allowedModuleIds });
}

/**
 * Rolls a high-impact Maw Boss chase Specialized Weapon Chassis (or falls back to
 * a Sky Warden/Ace standard chassis if no Specialized Blueprint has been unlocked yet).
 */
export function rollSpecializedWeaponDrop(
  itemLevel: number,
  unlockedSpecialties: WeaponSpecialtyId[],
  options?: {
    forcedSpecialty?: WeaponSpecialtyId;
    wardenChanceBoost?: number;
    allowedModuleIds?: string[];
  }
): WeaponItem {
  const safeLevel = Math.max(41, Math.floor(itemLevel));
  const rarity = rollRarityForSource(
    'boss',
    'ace',
    0.35,
    Math.max(0.18, options?.wardenChanceBoost ?? 0.22)
  );
  const spec =
    options?.forcedSpecialty ??
    (unlockedSpecialties.length > 0
      ? unlockedSpecialties[Math.floor(Math.random() * unlockedSpecialties.length)]
      : undefined);
  const fallbackPool = getAllowedWeaponArchetypesForAct(
    Math.floor((safeLevel - 1) / LEVELS_PER_ACT) + 1
  );
  const archetypeId =
    spec ?? fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
  return createWeaponItem(archetypeId, rarity, {
    itemLevel: safeLevel,
    allowedModuleIds: options?.allowedModuleIds,
  });
}

export interface StarterKit {
  weapons: WeaponItem[];
  equippedWeaponId: string;
  openSlots: Record<number, ModuleItem | null>;
  cargo: ModuleItem[];
}

export function createStarterKit(): StarterKit {
  // Single starter weapon with 3 fully customizable open slots (no locked modules) at iLvl 1
  const starterWeapon = createWeaponItem('sopwith_rivet', 'standard', {
    forcedSlots: 3,
    forcedLockedSlots: {},
    itemLevel: 1,
  });

  // Fresh campaign start: ready-to-fire starter chain (Rivet Bolt -> On Kill -> Arc Spark) + empty cargo
  const rivet = createModuleItem('rivet_bolt', 'standard', false, 1);
  const onKill = createModuleItem('on_kill_trigger', 'standard', false, 1);
  const arcSpark = createModuleItem('arc_spark', 'standard', false, 1);

  return {
    weapons: [starterWeapon],
    equippedWeaponId: starterWeapon.id,
    openSlots: {
      0: rivet,
      1: onKill,
      2: arcSpark,
    },
    cargo: [],
  };
}

// ==================== EXPERIMENTAL MYTHIC CHASE ASPECTS (4 MODULES + 3 WEAPONS) ====================

export interface MythicModuleAspectSpec {
  id: MythicModuleAspectId;
  baseArchetypeId: string;
  name: string;
  shortCode: string;
  aspectName: string;
  summary: string;
  aspectSummary: string;
}

export const MYTHIC_MODULE_ASPECTS: Record<MythicModuleAspectId, MythicModuleAspectSpec> = {
  anvil_breaker: {
    id: 'anvil_breaker',
    baseArchetypeId: 'heavy_brass',
    name: 'Anvil-Breaker Shot',
    shortCode: 'ANV',
    aspectName: 'Anvil-Breaker',
    summary:
      'Unique Mythic · Heavy impact · Hits apply 1.5s Fracture (+12% dmg taken) & +40% Armor Shred',
    aspectSummary:
      'Direct hits apply 1.5s Fracture (+12% dmg taken, non-stacking) & +40% Armor Shred · Limit 1',
  },
  ripple_feed: {
    id: 'ripple_feed',
    baseArchetypeId: 'twin_barrel',
    name: 'Ripple-Feed Twin',
    shortCode: 'RPL',
    aspectName: 'Ripple-Feed',
    summary:
      'Unique Mythic · Fires 2 straight shots 0.07s apart in a tight sequential burst',
    aspectSummary:
      'Fires 2 straight shots 0.07s sequentially in a tight stream (higher damage & tighter spread) · Limit 1',
  },
  skewer_lance: {
    id: 'skewer_lance',
    baseArchetypeId: 'piercing_nose',
    name: 'Skewer Lance Tip',
    shortCode: 'SKW',
    aspectName: 'Skewer Lance',
    summary:
      'Unique Mythic · Pierces foes · +14% dmg per enemy pierced (cap +42%) & +16% dmg vs Elites & Bosses',
    aspectSummary:
      '+14% dmg per enemy pierced (cap +42%) & +16% dmg vs Elites & Bosses · Limit 1',
  },
  resonant_relay: {
    id: 'resonant_relay',
    baseArchetypeId: 'on_hit_trigger',
    name: 'Resonant Relay',
    shortCode: 'RES',
    aspectName: 'Resonant Relay',
    summary:
      'Unique Mythic · On-Hit payload gains +1 Pierce & +16% dmg vs Burning, Sundered, Broken, or Fractured foes',
    aspectSummary:
      'Triggered payload gains +1 Pierce & +16% dmg vs Burning, Sundered, Armor-Broken, or Fractured targets · Limit 1',
  },
};

export const ALL_MYTHIC_MODULE_ASPECT_IDS: MythicModuleAspectId[] = [
  'anvil_breaker',
  'ripple_feed',
  'skewer_lance',
  'resonant_relay',
];

export interface MythicWeaponAspectSpec {
  id: MythicWeaponAspectId;
  preferredArchetypes: string[];
  name: string;
  subtitle: string;
  aspectName: string;
  aspectSummary: string;
}

export const MYTHIC_WEAPON_ASPECTS: Record<MythicWeaponAspectId, MythicWeaponAspectSpec> = {
  twin_echo_breech: {
    id: 'twin_echo_breech',
    preferredArchetypes: ['galeforce_twin', 'sopwith_rivet', 'monolith_rail'],
    name: 'Twin-Echo Breech',
    subtitle: 'Mythic Echo Chassis',
    aspectName: 'Twin-Echo Breech',
    aspectSummary:
      'Every 4th volley fires a staggered 0.08s non-triggering ghost echo of Block 1 at 55% dmg',
  },
  overbore_vent: {
    id: 'overbore_vent',
    preferredArchetypes: ['brimstone_flak', 'bullpup_breech', 'sky_howitzer'],
    name: 'Overbore Vent-Manifold',
    subtitle: 'Mythic Vent Chassis',
    aspectName: 'Overbore Vent-Manifold',
    aspectSummary:
      'Every 8th cast vents a free 6-bolt forward-converging slag barrage (0.85× volley-scaled primary dmg)',
  },
  apex_capacitor: {
    id: 'apex_capacitor',
    preferredArchetypes: ['valkyrie_seeker', 'spitfire_micro', 'aether_carousel'],
    name: 'Apex Capacitor Frame',
    subtitle: 'Mythic Capacitor Chassis',
    aspectName: 'Apex Capacitor Frame',
    aspectSummary:
      'Overcharge Compression or every 8th Critical Hit grants 1.5s of +12% Cadence & +18% Crit Mult',
  },
};

export const ALL_MYTHIC_WEAPON_ASPECT_IDS: MythicWeaponAspectId[] = [
  'twin_echo_breech',
  'overbore_vent',
  'apex_capacitor',
];

/**
 * Creates one of the 4 strictly-better Unique-Per-Mythic Ordnance Modules.
 * Enforces unique-per-aspect in both Hangar equip and chainCompiler.
 */
export function createMythicModuleItem(
  aspectId: MythicModuleAspectId,
  itemLevel: number,
  rollAffix = true
): ModuleItem {
  const spec = MYTHIC_MODULE_ASPECTS[aspectId];
  const safeLevel = Math.max(1, Math.floor(itemLevel));
  const item = createModuleItem(spec.baseArchetypeId, 'mythic', rollAffix, safeLevel);
  item.name = spec.name;
  item.shortCode = spec.shortCode;
  item.summary = spec.summary;
  item.mythicAspectId = spec.id;
  item.mythicAspectName = spec.aspectName;
  item.mythicAspectSummary = spec.aspectSummary;

  if (aspectId === 'anvil_breaker') {
    item.fractureDuration = 1.5;
    item.fractureBonusMult = 0.12;
    item.armorShredMult = Number(((item.armorShredMult ?? 0) + 0.4).toFixed(4));
  } else if (aspectId === 'ripple_feed') {
    item.rippleStaggerSec = 0.07;
    item.spreadAddDeg = 2;
    item.damageMult = Math.max(item.damageMult ?? 0.84, 0.84);
  } else if (aspectId === 'skewer_lance') {
    item.pierceDamageRamp = 0.14;
    item.pierceDamageRampMax = 0.42;
    item.eliteBossBonusMult = 0.16;
  } else if (aspectId === 'resonant_relay') {
    item.resonantPayloadPierceAdd = 1;
    item.resonantStatusBonusMult = 0.16;
  }

  return item;
}

export function rollMythicModuleDrop(itemLevel: number): ModuleItem {
  const aspectId =
    ALL_MYTHIC_MODULE_ASPECT_IDS[
      Math.floor(Math.random() * ALL_MYTHIC_MODULE_ASPECT_IDS.length)
    ] ?? 'anvil_breaker';
  return createMythicModuleItem(aspectId, itemLevel, true);
}

/**
 * Creates one of the 3 very-rare Legendary Weapon Chassis (full slot ceiling, zero drawback, bespoke firing aspect).
 */
export function createMythicWeaponItem(
  aspectId: MythicWeaponAspectId,
  itemLevel: number,
  options?: CreateWeaponOptions
): WeaponItem {
  const spec = MYTHIC_WEAPON_ASPECTS[aspectId];
  const arch =
    spec.preferredArchetypes[Math.floor(Math.random() * spec.preferredArchetypes.length)] ??
    'sopwith_rivet';
  const safeLevel = Math.max(1, Math.floor(itemLevel));
  const wpn = createWeaponItem(arch, 'mythic', {
    ...options,
    itemLevel: safeLevel,
  });
  wpn.name = spec.name;
  wpn.subtitle = spec.subtitle;
  wpn.mythicAspectId = spec.id;
  wpn.mythicAspectName = spec.aspectName;
  wpn.mythicAspectSummary = spec.aspectSummary;
  return wpn;
}

export function rollMythicWeaponDrop(
  itemLevel: number,
  allowedModuleIds?: string[]
): WeaponItem {
  const aspectId =
    ALL_MYTHIC_WEAPON_ASPECT_IDS[
      Math.floor(Math.random() * ALL_MYTHIC_WEAPON_ASPECT_IDS.length)
    ] ?? 'twin_echo_breech';
  return createMythicWeaponItem(aspectId, itemLevel, { allowedModuleIds });
}
