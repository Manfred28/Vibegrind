import {
  getCooldownPowerScale,
  getItemPowerScale,
  getSoftPowerScale,
  RarityRollSource,
  rollRarityForSource,
} from './progression';
import {
  ModuleItem,
  Rarity,
  WeaponItem,
} from './types';

let idCounter = 1;
export function nextUid(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${idCounter}_${Math.floor(Math.random() * 10000)}`;
}

interface ModuleBlueprint {
  archetypeId: string;
  kind: ModuleItem['kind'];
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
  damageMult?: number;
  speedMult?: number;
  pierceAdd?: number;
  bounceAdd?: number;
  homingAdd?: number;
  spreadAddDeg?: number;
  spreadMult?: number;
  critChanceAdd?: number;
  critMultAdd?: number;
  lifetimeMult?: number;
  aoeMult?: number;
  forkCount?: number;
  forkDamageMult?: number;
  castCount?: number;
  castPattern?: ModuleItem['castPattern'];
  triggerEvent?: ModuleItem['triggerEvent'];
  triggerDelay?: number;
  triggerDamageMult?: number;
}

export const MODULE_BLUEPRINTS: Record<string, ModuleBlueprint> = {
  // --- PROJECTILES (6 Distinct Identities) ---
  rivet_bolt: {
    archetypeId: 'rivet_bolt',
    kind: 'projectile',
    name: 'Rivet Bolt',
    shortCode: 'RVT',
    summary: '22% Crit (1.65×) · Accelerates',
    cooldownDelta: 0.16,
    attackSpeedMult: 1.0,
    projectileType: 'rivet',
    baseDamage: 16,
    baseSpeed: 720,
    bulletRadius: 5,
    lifetime: 1.4,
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
    summary: '68px Airburst · 4 Shrapnel · 0.70× Rate',
    cooldownDelta: 0.21,
    attackSpeedMult: 0.7,
    projectileType: 'flak',
    baseDamage: 22,
    baseSpeed: 510,
    bulletRadius: 7.5,
    lifetime: 1.15,
    baseSpreadDeg: 6,
    explosionRadius: 68,
    proximityRadius: 34,
    shrapnelCount: 4,
    shrapnelDamageMult: 0.3,
  },
  incendiary_flare: {
    archetypeId: 'incendiary_flare',
    kind: 'projectile',
    name: 'Incendiary Flare',
    shortCode: 'FLR',
    summary: '3s Ignite (55%/s) · +20% vs Burning · 0.85× Rate',
    cooldownDelta: 0.2,
    attackSpeedMult: 0.85,
    projectileType: 'flare',
    baseDamage: 19,
    baseSpeed: 640,
    bulletRadius: 6.2,
    lifetime: 1.35,
    baseSpreadDeg: 3.5,
    igniteDpsMult: 0.55,
    igniteDuration: 3.0,
    burningBonusMult: 0.2,
  },
  arc_spark: {
    archetypeId: 'arc_spark',
    kind: 'projectile',
    name: 'Arc Spark',
    shortCode: 'ARC',
    summary: 'Chains ×2 (145px) · +15% vs Lone · 1.20× Rate',
    cooldownDelta: 0.18,
    attackSpeedMult: 1.2,
    projectileType: 'arc',
    baseDamage: 14,
    baseSpeed: 860,
    bulletRadius: 5,
    lifetime: 1.05,
    baseSpreadDeg: 4.5,
    chainJumps: 2,
    chainRange: 145,
    chainFalloff: 0.75,
    loneBonusMult: 0.15,
  },
  sawtooth_disc: {
    archetypeId: 'sawtooth_disc',
    kind: 'projectile',
    name: 'Sawtooth Disc',
    shortCode: 'SAW',
    summary: 'Pierce 2 · 3 Bounces (+20%) · 0.62× Rate',
    cooldownDelta: 0.22,
    attackSpeedMult: 0.62,
    projectileType: 'sawtooth',
    baseDamage: 22,
    baseSpeed: 520,
    bulletRadius: 8,
    lifetime: 2.3,
    baseSpreadDeg: 3,
    basePierce: 2,
    baseBounces: 3,
    bounceDamageRamp: 0.2,
    bounceSpeedRamp: 0.12,
    maxBounceStacks: 3,
  },
  napalm_canister: {
    archetypeId: 'napalm_canister',
    kind: 'projectile',
    name: 'Napalm Canister',
    shortCode: 'NAP',
    summary: '92px Fire Zone (3.6s · 1.45× cap) · 0.32× Rate',
    cooldownDelta: 0.31,
    attackSpeedMult: 0.32,
    projectileType: 'napalm',
    baseDamage: 18,
    baseSpeed: 450,
    bulletRadius: 8,
    lifetime: 1.05,
    baseSpreadDeg: 5,
    explosionRadius: 52,
    zoneRadius: 92,
    zoneDuration: 3.6,
    zoneDpsMult: 2.1,
    zoneTickInterval: 0.25,
  },
  gyro_glaive: {
    archetypeId: 'gyro_glaive',
    kind: 'projectile',
    name: 'Gyro-Glaive',
    shortCode: 'GLV',
    summary: 'Boomerang · Pierce 2 · +25% Return Cut · 0.56× Rate',
    cooldownDelta: 0.25,
    attackSpeedMult: 0.56,
    projectileType: 'glaive',
    baseDamage: 14,
    baseSpeed: 560,
    bulletRadius: 8.2,
    lifetime: 1.55,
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
    summary: 'Hovering Mine (3.6s) · 78px Blast · 0.54× Rate',
    cooldownDelta: 0.24,
    attackSpeedMult: 0.54,
    projectileType: 'mine',
    baseDamage: 27,
    baseSpeed: 420,
    bulletRadius: 7.8,
    lifetime: 3.6,
    baseSpreadDeg: 5,
    explosionRadius: 78,
    mineArmDelay: 0.42,
    mineTriggerRadius: 50,
  },
  magneto_snare: {
    archetypeId: 'magneto_snare',
    kind: 'projectile',
    name: 'Magneto-Snare',
    shortCode: 'VTX',
    summary: '122px Gravity Vortex (2.4s) · +35% vs Boss · 0.52× Rate',
    cooldownDelta: 0.24,
    attackSpeedMult: 0.52,
    projectileType: 'vortex',
    baseDamage: 17,
    baseSpeed: 520,
    bulletRadius: 7.4,
    lifetime: 0.95,
    baseSpreadDeg: 4,
    vortexRadius: 122,
    vortexDuration: 2.4,
    vortexPullSpeed: 155,
    vortexDpsMult: 1.25,
    vortexBossBonusMult: 0.35,
  },

  // --- MODIFIERS (9) ---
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
    summary: 'Target Homing · +5% Dmg',
    cooldownDelta: 0.03,
    homingAdd: 4.4,
    damageMult: 1.05,
  },
  piercing_nose: {
    archetypeId: 'piercing_nose',
    kind: 'modifier',
    name: 'Piercing Tip',
    shortCode: 'PRC',
    summary: '+2 Pierce · +18% Spd · +5% Dmg',
    cooldownDelta: 0.03,
    damageMult: 1.05,
    pierceAdd: 2,
    speedMult: 1.18,
  },
  ricochet_rim: {
    archetypeId: 'ricochet_rim',
    kind: 'modifier',
    name: 'Ricochet Rim',
    shortCode: 'RIC',
    summary: '+2 Bounces · +12% Dmg',
    cooldownDelta: 0.02,
    bounceAdd: 2,
    damageMult: 1.12,
  },
  rapid_breech: {
    archetypeId: 'rapid_breech',
    kind: 'modifier',
    name: 'Rapid Fire',
    shortCode: 'RPD',
    summary: '+24% Cast Rate · -50ms · +15% Spd',
    cooldownDelta: -0.05,
    attackSpeedMult: 1.24,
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
    summary: 'Tight Fan (0.42×) · +28% Spd · +16% Dmg',
    cooldownDelta: 0.03,
    spreadAddDeg: -14,
    spreadMult: 0.42,
    speedMult: 1.28,
    damageMult: 1.16,
  },
  heavy_drift: {
    archetypeId: 'heavy_drift',
    kind: 'modifier',
    name: 'Heavy Drift',
    shortCode: 'DRF',
    summary: '-32% Spd · +45% Life · +36% Dmg · +22% AoE',
    cooldownDelta: 0.04,
    speedMult: 0.68,
    lifetimeMult: 1.45,
    damageMult: 1.36,
    aoeMult: 1.22,
  },
  splitting_fork: {
    archetypeId: 'splitting_fork',
    kind: 'modifier',
    name: 'Splitting Fork',
    shortCode: 'FRK',
    summary: 'Splits ×2 on Impact (0.58× Dmg)',
    cooldownDelta: 0.05,
    forkCount: 2,
    forkDamageMult: 0.58,
  },

  // --- MULTICASTS (3) ---
  twin_barrel: {
    archetypeId: 'twin_barrel',
    kind: 'multicast',
    name: 'Double Shot',
    shortCode: '2×',
    summary: '2× Fan · 0.85× Dmg',
    cooldownDelta: 0.05,
    castCount: 2,
    castPattern: 'fan',
    damageMult: 0.85,
    spreadAddDeg: 10,
  },
  tri_fan: {
    archetypeId: 'tri_fan',
    kind: 'multicast',
    name: 'Triple Fan',
    shortCode: '3×',
    summary: '3× Fan · 0.75× Dmg',
    cooldownDelta: 0.09,
    castCount: 3,
    castPattern: 'fan',
    damageMult: 0.75,
    spreadAddDeg: 20,
  },
  brass_nova: {
    archetypeId: 'brass_nova',
    kind: 'multicast',
    name: '6-Way Nova',
    shortCode: '6×',
    summary: '6× Ring · 0.48× Dmg',
    cooldownDelta: 0.18,
    castCount: 6,
    castPattern: 'ring',
    damageMult: 0.48,
    spreadAddDeg: 0,
  },

  // --- TRIGGERS (5) ---
  on_hit_trigger: {
    archetypeId: 'on_hit_trigger',
    kind: 'trigger',
    name: 'On Hit',
    shortCode: 'HIT→',
    summary: 'Casts next shot on hit (0.90×)',
    cooldownDelta: 0.07,
    triggerEvent: 'onHit',
    triggerDamageMult: 0.9,
  },
  on_kill_trigger: {
    archetypeId: 'on_kill_trigger',
    kind: 'trigger',
    name: 'On Kill',
    shortCode: 'KIL→',
    summary: 'Casts next shot on kill (2.20×)',
    cooldownDelta: 0.04,
    triggerEvent: 'onKill',
    triggerDamageMult: 2.2,
  },
  fuse_timer_trigger: {
    archetypeId: 'fuse_timer_trigger',
    kind: 'trigger',
    name: '0.45s Fuse',
    shortCode: 'T45→',
    summary: 'Casts next shot after 0.45s',
    cooldownDelta: 0.08,
    triggerEvent: 'onTimer',
    triggerDelay: 0.45,
    triggerDamageMult: 1.0,
  },
  on_crit_trigger: {
    archetypeId: 'on_crit_trigger',
    kind: 'trigger',
    name: 'On Crit',
    shortCode: 'CRT→',
    summary: 'Casts next shot on Crit (2.35×)',
    cooldownDelta: 0.03,
    triggerEvent: 'onCrit',
    triggerDamageMult: 2.35,
  },
  on_expire_trigger: {
    archetypeId: 'on_expire_trigger',
    kind: 'trigger',
    name: 'On Expire',
    shortCode: 'EXP→',
    summary: 'Casts next shot on Expire/Blast (1.18×)',
    cooldownDelta: 0.05,
    triggerEvent: 'onExpire',
    triggerDamageMult: 1.18,
  },
};

export const ALL_MODULE_ARCHETYPES = Object.keys(MODULE_BLUEPRINTS);

/** Chance for Brass+ modules to roll a bonus extra-stat affix (modifiers roll slightly rarer). */
export const MODULE_AFFIX_CHANCE: Record<Rarity, number> = {
  standard: 0,
  brass: 0.3,
  ace: 0.55,
  mythic: 0.85,
};

export const MODIFIER_AFFIX_CHANCE: Record<Rarity, number> = {
  standard: 0,
  brass: 0.22,
  ace: 0.42,
  mythic: 0.72,
};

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
  const cdScale = getCooldownPowerScale(safeLevel, rarity);

  // Scale >=1 damage multipliers upward; for <1 multicast multipliers, higher power reduces the per-shot penalty
  let scaledDamageMult: number | undefined;
  if (bp.damageMult !== undefined) {
    scaledDamageMult =
      bp.damageMult >= 1
        ? Number((1 + (bp.damageMult - 1) * softScale).toFixed(4))
        : Number((1 - (1 - bp.damageMult) / softScale).toFixed(4));
  }

  const scaledSpeedMult =
    bp.speedMult !== undefined
      ? bp.speedMult > 1
        ? Number((1 + (bp.speedMult - 1) * softScale).toFixed(3))
        : bp.speedMult
      : undefined;

  const scaledTriggerDmgMult =
    bp.triggerDamageMult !== undefined
      ? Number((bp.triggerDamageMult * softScale).toFixed(3))
      : undefined;

  // Cooldown scales monotonically with itemLevel & rarity:
  // - Triggers & Multicasts shed cycle overhead
  // - Rapid Breech (negative cooldownDelta) shaves slightly more cycle time at higher iLvl/rarity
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

  const bonusUtilityStep = Math.floor(Math.max(0, totalScale - 1) / 0.65);

  const item: ModuleItem = {
    id: nextUid('mod'),
    archetypeId: bp.archetypeId,
    kind: bp.kind,
    rarity,
    itemLevel: safeLevel,
    name: bp.name,
    shortCode: bp.shortCode,
    summary: bp.summary,
    cooldownDelta: scaledCooldown,
    attackSpeedMult: scaledAttackSpeedMult,
    projectileType: bp.projectileType,
    baseDamage: bp.baseDamage ? Math.round(bp.baseDamage * totalScale) : undefined,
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
    burningBonusMult: bp.burningBonusMult,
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
      ? Math.min(148, Math.round(bp.vortexRadius * (1 + (softScale - 1) * 0.14)))
      : undefined,
    vortexDuration: bp.vortexDuration,
    vortexPullSpeed: bp.vortexPullSpeed,
    vortexDpsMult: bp.vortexDpsMult,
    vortexBossBonusMult: bp.vortexBossBonusMult,
    damageMult: scaledDamageMult,
    speedMult: scaledSpeedMult,
    pierceAdd: bp.pierceAdd ? bp.pierceAdd + bonusUtilityStep : undefined,
    bounceAdd: bp.bounceAdd ? bp.bounceAdd + bonusUtilityStep : undefined,
    homingAdd: bp.homingAdd ? Number((bp.homingAdd * softScale).toFixed(2)) : undefined,
    spreadAddDeg: bp.spreadAddDeg,
    spreadMult: bp.spreadMult,
    critChanceAdd: bp.critChanceAdd
      ? Number(Math.min(0.65, bp.critChanceAdd * softScale).toFixed(4))
      : undefined,
    critMultAdd: bp.critMultAdd
      ? Number((bp.critMultAdd * softScale).toFixed(4))
      : undefined,
    lifetimeMult: bp.lifetimeMult
      ? Number((1 + (bp.lifetimeMult - 1) * softScale).toFixed(3))
      : undefined,
    aoeMult: bp.aoeMult
      ? Number((1 + (bp.aoeMult - 1) * softScale).toFixed(3))
      : undefined,
    forkCount: bp.forkCount,
    forkDamageMult: bp.forkDamageMult
      ? Number(Math.min(0.95, bp.forkDamageMult * softScale).toFixed(4))
      : undefined,
    castCount: bp.castCount,
    castPattern: bp.castPattern,
    triggerEvent: bp.triggerEvent,
    triggerDelay: bp.triggerDelay,
    triggerDamageMult: scaledTriggerDmgMult,
  };

  // Roll rare bonus extra-stat affix for Brass+ items (modifiers roll slightly rarer)
  const affixChance =
    bp.kind === 'modifier'
      ? MODIFIER_AFFIX_CHANCE[rarity]
      : MODULE_AFFIX_CHANCE[rarity];
  if (rollAffix && affixChance > 0 && Math.random() < affixChance) {
    const roll = Math.random();
    if (roll < 0.34) {
      const cdCut = rarity === 'mythic' ? 0.04 : rarity === 'ace' ? 0.03 : 0.02;
      item.cooldownDelta = Number((item.cooldownDelta - cdCut).toFixed(3));
      item.affixLabel = `-${Math.round(cdCut * 1000)}ms Cycle`;
    } else if (roll < 0.68) {
      const dmgBoost = rarity === 'mythic' ? 0.24 : rarity === 'ace' ? 0.16 : 0.09;
      if (item.baseDamage) {
        item.baseDamage = Math.round(item.baseDamage * (1 + dmgBoost));
      } else if (item.kind === 'trigger' && item.triggerDamageMult !== undefined) {
        item.triggerDamageMult = Number(
          (item.triggerDamageMult * (1 + dmgBoost)).toFixed(3)
        );
      } else {
        item.damageMult = Number(((item.damageMult ?? 1) * (1 + dmgBoost)).toFixed(3));
      }
      item.affixLabel = `+${Math.round(dmgBoost * 100)}% Bonus Dmg`;
    } else {
      const bonusPierce = rarity === 'mythic' ? 2 : 1;
      item.pierceAdd = (item.pierceAdd ?? 0) + bonusPierce;
      item.affixLabel = `+${bonusPierce} Bonus Pierce`;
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
  /** Optional hard upper slot cap for compact archetypes (always >= 3). */
  maxSlotsCap?: number;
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
      'heavy_brass',
      'heavy_drift',
      'incendiary_flare',
      'on_kill_trigger',
      'on_expire_trigger',
    ],
  },
  valkyrie_seeker: {
    archetypeId: 'valkyrie_seeker',
    name: 'Valkyrie Repeater',
    subtitle: 'Rapid Cycle',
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
      'on_hit_trigger',
      'fuse_timer_trigger',
      'on_expire_trigger',
      'brass_nova',
    ],
  },
  clockwork_rotary: {
    archetypeId: 'clockwork_rotary',
    name: 'Clockwork Rotary',
    subtitle: 'Rapid Heavy',
    damageMult: 1.18,
    cadenceMult: 1.2,
    velocityMult: 1.16,
    spreadDeg: 6,
    overchargeBonus: 0.35,
    lockAffinityPool: [
      'tri_fan',
      'on_kill_trigger',
      'on_crit_trigger',
      'sawtooth_disc',
      'gyro_glaive',
      'piercing_nose',
      'splitting_fork',
    ],
  },
  // --- COMPACT / OFFSET-SLOT ARCHETYPES (Fewer slots, major chassis power compensation) ---
  bullpup_breech: {
    archetypeId: 'bullpup_breech',
    name: 'Bulldog Hand-Cannon',
    subtitle: 'Compact -2s · Heavy Punch',
    damageMult: 1.72,
    cadenceMult: 0.96,
    velocityMult: 1.18,
    spreadDeg: 2.0,
    overchargeBonus: 0.4,
    slotOffset: -2,
    maxSlotsCap: 6,
    lockAffinityPool: [
      'heavy_brass',
      'deadeye_lens',
      'rivet_bolt',
      'flak_canister',
      'clockwork_mine',
      'sawtooth_disc',
    ],
  },
  spitfire_micro: {
    archetypeId: 'spitfire_micro',
    name: 'Spitfire Micro-Repeater',
    subtitle: 'Compact -1s · Hyper Rate',
    damageMult: 1.06,
    cadenceMult: 1.48,
    velocityMult: 1.24,
    spreadDeg: 2.5,
    overchargeBonus: 0.3,
    slotOffset: -1,
    maxSlotsCap: 7,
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
    subtitle: 'Compact -2s · Precision',
    damageMult: 1.56,
    cadenceMult: 1.24,
    velocityMult: 1.45,
    spreadDeg: 1.0,
    overchargeBonus: 0.45,
    slotOffset: -2,
    maxSlotsCap: 5,
    lockAffinityPool: [
      'sniper_choke',
      'deadeye_lens',
      'piercing_nose',
      'rivet_bolt',
      'gyro_glaive',
      'on_crit_trigger',
    ],
  },
};

export const ALL_WEAPON_ARCHETYPES = Object.keys(WEAPON_BLUEPRINTS);

export const MAX_WEAPON_SLOTS = 10;
export const MAX_RANDOM_WEAPON_LOCKS = 3;
export const MAX_PINNACLE_WEAPON_LOCKS = 4;
export const LOCKED_SLOT_ILVL_BONUS = 1;

export function getMaxRandomWeaponLocks(totalSlots: number): number {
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
 * Rolls weapon slot count (3 to 10) scaled by both Rarity and Item Level:
 *  - iLvl 1 (Act I):    Std 3–4 · Brass 3–5 · Ace 4–6 · Leg 5–7
 *  - iLvl 2 (Tier 2):   Std 3–5 · Brass 4–6 · Ace 4–7 · Leg 6–8
 *  - iLvl 3–4 (Mid):    Std 4–5 · Brass 4–6 · Ace 5–8 · Leg 6–9 (rare 9-slot unlocks)
 *  - iLvl 5+ (Pinnacle):Std 4–6 · Brass 5–7 · Ace 6–9 · Leg 7–10 (rare 9–10 pinnacle frames)
 */
export function rollWeaponSlotCount(rarity: Rarity, itemLevel = 1): number {
  const lvl = Math.max(1, Math.floor(itemLevel));

  if (lvl <= 1) {
    if (rarity === 'standard') return rollWeighted([[3, 70], [4, 30]]);
    if (rarity === 'brass') return rollWeighted([[3, 32], [4, 48], [5, 20]]);
    if (rarity === 'ace') return rollWeighted([[4, 35], [5, 45], [6, 20]]);
    return rollWeighted([[5, 25], [6, 48], [7, 27]]);
  }

  if (lvl === 2) {
    if (rarity === 'standard') return rollWeighted([[3, 45], [4, 42], [5, 13]]);
    if (rarity === 'brass') return rollWeighted([[4, 45], [5, 40], [6, 15]]);
    if (rarity === 'ace') return rollWeighted([[4, 15], [5, 38], [6, 32], [7, 15]]);
    return rollWeighted([[6, 30], [7, 45], [8, 25]]);
  }

  if (lvl <= 4) {
    if (rarity === 'standard') return rollWeighted([[4, 65], [5, 35]]);
    if (rarity === 'brass') return rollWeighted([[4, 30], [5, 45], [6, 25]]);
    if (rarity === 'ace') return rollWeighted([[5, 22], [6, 38], [7, 28], [8, 12]]);
    return rollWeighted([[6, 15], [7, 32], [8, 36], [9, 17]]);
  }

  // Pinnacle iLvl 5+: unlocks 9-slot Ace & 9–10-slot Legendary chassis
  if (rarity === 'standard') return rollWeighted([[4, 35], [5, 45], [6, 20]]);
  if (rarity === 'brass') return rollWeighted([[5, 40], [6, 42], [7, 18]]);
  if (rarity === 'ace') return rollWeighted([[6, 25], [7, 38], [8, 25], [9, 12]]);
  return rollWeighted([[7, 16], [8, 32], [9, 32], [10, 20]]);
}

/**
 * Resolves weapon slot count applying any compact/offset archetype adjustments
 * (always clamped cleanly to [3, maxSlotsCap ?? MAX_WEAPON_SLOTS]).
 */
export function rollWeaponSlotsForArchetype(
  archetypeId: string,
  rarity: Rarity,
  itemLevel = 1
): number {
  const bp = WEAPON_BLUEPRINTS[archetypeId];
  const baseSlots = rollWeaponSlotCount(rarity, itemLevel);
  const offset = bp?.slotOffset ?? 0;
  const maxCap = Math.min(MAX_WEAPON_SLOTS, bp?.maxSlotsCap ?? MAX_WEAPON_SLOTS);
  return Math.max(3, Math.min(maxCap, baseSlots + offset));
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
  itemLevel: number
): Record<number, ModuleItem> {
  const maxAllowedLocks = getMaxRandomWeaponLocks(totalSlots);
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

  const fullPool = [...bp.lockAffinityPool, ...ALL_MODULE_ARCHETYPES];
  const boostedLevel = itemLevel + LOCKED_SLOT_ILVL_BONUS;

  let hasLockedProjectileBefore = false;
  let prevWasTrigger = false;

  // Walk left-to-right across contiguous leading slots 0 .. lockCount - 1.
  // Because lockCount <= totalSlots - 2, at least 2 open slots always follow.
  for (let pos = 0; pos < lockCount; pos += 1) {
    const allowTrigger = pos > 0 && hasLockedProjectileBefore && !prevWasTrigger;
    const useAffinity = Math.random() < 0.72;
    const rawPool = useAffinity ? bp.lockAffinityPool : fullPool;

    const validPool = rawPool.filter((id) => {
      const kind = MODULE_BLUEPRINTS[id]?.kind;
      if (!kind) return false;
      if (kind === 'trigger' && !allowTrigger) return false;
      return true;
    });
    const fallbackPool = allowTrigger
      ? ALL_MODULE_ARCHETYPES
      : ALL_MODULE_ARCHETYPES.filter((id) => MODULE_BLUEPRINTS[id]?.kind !== 'trigger');
    const pickPool = validPool.length > 0 ? validPool : fallbackPool;
    const arch = pickPool[Math.floor(Math.random() * pickPool.length)];

    const mod = createModuleItem(arch, rarity, false, boostedLevel);
    mod.affixLabel = `+${LOCKED_SLOT_ILVL_BONUS} iLvl Riveted`;
    lockedSlots[pos] = mod;

    if (mod.kind === 'projectile') {
      hasLockedProjectileBefore = true;
    }
    prevWasTrigger = mod.kind === 'trigger';
  }

  return lockedSlots;
}

export interface CreateWeaponOptions {
  forcedSlots?: number;
  forcedLockedSlots?: Record<number, ModuleItem>;
  itemLevel?: number;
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

  const softScale = getSoftPowerScale(safeLevel, rarity);
  const cdScale = getCooldownPowerScale(safeLevel, rarity);

  const lockedSlots =
    options?.forcedLockedSlots !== undefined
      ? options.forcedLockedSlots
      : rollRandomLockedSlots(bp, totalSlots, rarity, safeLevel);

  const scaledCadence = Number((bp.cadenceMult / cdScale).toFixed(3));
  const scaledCooldown = Number((1 / scaledCadence).toFixed(3));

  return {
    id: nextUid('wpn'),
    archetypeId: bp.archetypeId,
    rarity,
    itemLevel: safeLevel,
    name: bp.name,
    subtitle: bp.subtitle,
    totalSlots,
    slotOffset: bp.slotOffset,
    baseStats: {
      damageMult: Number((bp.damageMult * softScale).toFixed(3)),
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
  luckBoost = 0
): ModuleItem {
  const safeLevel = Math.max(1, Math.floor(itemLevel));
  const rarity = rollRarityForSource(source, minRarity, luckBoost);
  const roll = Math.random();
  let pool: string[];
  if (roll < 0.26) {
    pool = [
      'on_hit_trigger',
      'on_kill_trigger',
      'fuse_timer_trigger',
      'on_crit_trigger',
      'on_expire_trigger',
    ];
  } else if (roll < 0.44) {
    pool = ['twin_barrel', 'tri_fan', 'brass_nova'];
  } else if (roll < 0.74) {
    pool = [
      'heavy_brass',
      'whisker_seeker',
      'piercing_nose',
      'ricochet_rim',
      'rapid_breech',
      'deadeye_lens',
      'sniper_choke',
      'heavy_drift',
      'splitting_fork',
    ];
  } else {
    pool = [
      'rivet_bolt',
      'flak_canister',
      'incendiary_flare',
      'arc_spark',
      'sawtooth_disc',
      'napalm_canister',
      'gyro_glaive',
      'clockwork_mine',
      'magneto_snare',
    ];
  }
  const arch = pool[Math.floor(Math.random() * pool.length)];
  return createModuleItem(arch, rarity, true, safeLevel);
}

export function rollWeaponDrop(
  itemLevel: number,
  source: RarityRollSource = 'regular',
  minRarity?: Rarity,
  luckBoost = 0
): WeaponItem {
  const safeLevel = Math.max(1, Math.floor(itemLevel));
  const rarity = rollRarityForSource(source, minRarity, luckBoost);
  const pool =
    safeLevel >= 2
      ? ALL_WEAPON_ARCHETYPES
      : [
          'sopwith_rivet',
          'brimstone_flak',
          'valkyrie_seeker',
          'galeforce_twin',
          'sparkcoil_detonator',
          'bullpup_breech',
          'spitfire_micro',
        ];
  const arch = pool[Math.floor(Math.random() * pool.length)];
  return createWeaponItem(arch, rarity, { itemLevel: safeLevel });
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

  // Pre-seat a crisp 3-slot starter combo: Rivet Bolt -> On-Hit Detonator -> Arc Spark (iLvl 1)
  const rivet = createModuleItem('rivet_bolt', 'standard', false, 1);
  const onHit = createModuleItem('on_hit_trigger', 'standard', false, 1);
  const arc = createModuleItem('arc_spark', 'standard', false, 1);

  const cargo: ModuleItem[] = [
    createModuleItem('on_kill_trigger', 'standard', false, 1),
    createModuleItem('twin_barrel', 'standard', false, 1),
    createModuleItem('flak_canister', 'standard', false, 1),
    createModuleItem('napalm_canister', 'standard', false, 1),
  ];

  return {
    weapons: [starterWeapon],
    equippedWeaponId: starterWeapon.id,
    openSlots: {
      0: rivet,
      1: onHit,
      2: arc,
    },
    cargo,
  };
}
