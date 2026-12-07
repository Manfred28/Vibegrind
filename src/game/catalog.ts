import {
  getCooldownPowerScale,
  getItemPowerScale,
  getModifierPowerScale,
  getSoftPowerScale,
  getTriggerPowerScale,
  getWeaponChassisPowerScale,
  RarityRollSource,
  rollRarityForSource,
} from './progression';
import {
  ModuleBonusStat,
  ModuleBonusStatKey,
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
  slagSplitCount?: number;
  slagDamageMult?: number;
  scorchedDuration?: number;
  scorchedBonusMult?: number;
  sunderDuration?: number;
  sunderBonusMult?: number;
  wispCount?: number;
  wispDamageMult?: number;
  maxBounceTriggers?: number;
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
  castCount?: number;
  castPattern?: ModuleItem['castPattern'];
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
    summary: 'Close Shotgun · 72px Airburst · 5 Shrapnel · 0.72× Rate',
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
    summary: 'Mid-Long · 3s Ignite (55%/s) · +20% vs Burn · 0.85× Rate',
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
  arc_spark: {
    archetypeId: 'arc_spark',
    kind: 'projectile',
    name: 'Arc Spark',
    shortCode: 'ARC',
    summary: 'Mid-Long · Chains ×2 (145px) · +15% vs Lone · 1.20× Rate',
    cooldownDelta: 0.18,
    attackSpeedMult: 1.2,
    projectileType: 'arc',
    baseDamage: 14,
    baseSpeed: 880,
    bulletRadius: 5,
    lifetime: 0.72,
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
    summary: 'Arena Ricochet · Pierce 1 · 2 Bounces (+32%) · 0.56× Rate',
    cooldownDelta: 0.24,
    attackSpeedMult: 0.56,
    projectileType: 'sawtooth',
    baseDamage: 16,
    baseSpeed: 520,
    bulletRadius: 7.2,
    lifetime: 1.75,
    baseSpreadDeg: 3.5,
    basePierce: 1,
    baseBounces: 2,
    bounceDamageRamp: 0.32,
    bounceSpeedRamp: 0.1,
    maxBounceStacks: 2,
  },
  napalm_canister: {
    archetypeId: 'napalm_canister',
    kind: 'projectile',
    name: 'Napalm Canister',
    shortCode: 'NAP',
    summary: 'Mid Lob · 92px Fire Zone (3.6s · 1.45× cap) · 0.34× Rate',
    cooldownDelta: 0.3,
    attackSpeedMult: 0.34,
    projectileType: 'napalm',
    baseDamage: 20,
    baseSpeed: 470,
    bulletRadius: 8,
    lifetime: 0.88,
    baseSpreadDeg: 5,
    explosionRadius: 68,
    zoneRadius: 92,
    zoneDuration: 3.6,
    zoneDpsMult: 2.45,
    zoneTickInterval: 0.25,
  },
  gyro_glaive: {
    archetypeId: 'gyro_glaive',
    kind: 'projectile',
    name: 'Gyro-Glaive',
    shortCode: 'GLV',
    summary: 'Close-Mid Boomerang · Pierce 2 · +25% Return · 0.56× Rate',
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
    summary: 'Close Trap · Hovering Mine (6.2s) · 88px Heavy Blast · 0.54× Attack Speed',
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
  magneto_snare: {
    archetypeId: 'magneto_snare',
    kind: 'projectile',
    name: 'Magneto-Snare',
    shortCode: 'VTX',
    summary: 'Mid Control · 58px Gravity Well (2.4s) · +42% vs Boss · 0.56× Rate',
    cooldownDelta: 0.235,
    attackSpeedMult: 0.56,
    projectileType: 'vortex',
    baseDamage: 20,
    baseSpeed: 540,
    bulletRadius: 7.4,
    lifetime: 0.96,
    baseSpreadDeg: 4,
    vortexRadius: 58,
    vortexDuration: 2.4,
    vortexPullSpeed: 54,
    vortexDpsMult: 1.44,
    vortexBossBonusMult: 0.42,
  },
  magma_mortar: {
    archetypeId: 'magma_mortar',
    kind: 'projectile',
    name: 'Magma Mortar',
    shortCode: 'MGM',
    summary: 'Mid Lob · 64px Slag Burst · 3 Embers · Scorches (+26%) · 0.51× Rate',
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
    summary: 'Gentle Homing (~22° curve · Stackable) · +10% Spd · +8% Crit',
    cooldownDelta: 0.02,
    homingAdd: 1.15,
    homingMaxTurnDeg: 22,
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
    summary: '-55% Spd · +65% Lifetime · +48% Dmg · +28% AoE · +75ms',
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
    summary: 'Splits ×3 on Impact (0.75× Dmg) · +8% Primary Dmg',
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
    summary: '+64% vs Burn & Fire DoTs · +30% AoE · -6% Spd',
    cooldownDelta: 0,
    burningBonusMult: 0.64,
    aoeMult: 1.3,
    speedMult: 0.94,
  },

  // --- MULTICASTS (3) ---
  twin_barrel: {
    archetypeId: 'twin_barrel',
    kind: 'multicast',
    name: 'Double Shot',
    shortCode: '2×',
    summary: '2× Fan · 0.86× Dmg (stacked multicasts add +1 shot)',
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
    summary: '3× Fan · 0.70× Dmg (stacked multicasts add +2 shots)',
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
    summary: '6× Ring · 0.48× Dmg (360° burst)',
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
    summary: 'Casts next shot on hit or AoE zone tick (0.98×)',
    cooldownDelta: 0.045,
    triggerEvent: 'onHit',
    triggerDamageMult: 0.98,
  },
  on_kill_trigger: {
    archetypeId: 'on_kill_trigger',
    kind: 'trigger',
    name: 'On Kill',
    shortCode: 'KIL→',
    summary: '2× burst on any kill (2.55×, up to 3×/shot)',
    cooldownDelta: 0.04,
    triggerEvent: 'onKill',
    triggerDamageMult: 2.55,
  },
  fuse_timer_trigger: {
    archetypeId: 'fuse_timer_trigger',
    kind: 'trigger',
    name: 'Pulse Relay',
    shortCode: 'PLS→',
    summary: 'Pulses next shot every 0.55s in flight or 0.75s in AoE zones (0.82×, max 3)',
    cooldownDelta: 0.04,
    triggerEvent: 'onTimer',
    triggerDelay: 0.55,
    pulseIntervalSec: 0.55,
    zonePulseIntervalSec: 0.75,
    maxPulses: 3,
    triggerDamageMult: 0.82,
  },
  on_crit_trigger: {
    archetypeId: 'on_crit_trigger',
    kind: 'trigger',
    name: 'On Crit',
    shortCode: 'CRT→',
    summary: 'Casts next shot on Crit or AoE zone Crit (2.20×)',
    cooldownDelta: 0.03,
    triggerEvent: 'onCrit',
    triggerDamageMult: 2.2,
  },
  on_expire_trigger: {
    archetypeId: 'on_expire_trigger',
    kind: 'trigger',
    name: 'On Expire',
    shortCode: 'EXP→',
    summary: 'Casts next shot when Shot or AoE Zone expires (1.28×)',
    cooldownDelta: 0.05,
    triggerEvent: 'onExpire',
    triggerDamageMult: 1.28,
  },
  on_bounce_trigger: {
    archetypeId: 'on_bounce_trigger',
    kind: 'trigger',
    name: 'On Bounce',
    shortCode: 'BNC→',
    summary: 'Casts next shot on wall bounce or return apex (1.32×, max 2/shot)',
    cooldownDelta: 0.035,
    triggerEvent: 'onBounce',
    triggerDamageMult: 1.32,
    maxBounceTriggers: 2,
  },
};

export const ALL_MODULE_ARCHETYPES = Object.keys(MODULE_BLUEPRINTS);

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
function pickWeightedDistinctStats(
  entries: Array<{ stat: ModuleBonusStatKey; weight: number }>,
  count: number
): ModuleBonusStatKey[] {
  const remaining = entries.filter((e) => e.weight > 0);
  const chosen: ModuleBonusStatKey[] = [];
  const target = Math.min(count, remaining.length);
  for (let n = 0; n < target; n += 1) {
    let totalWeight = 0;
    for (const entry of remaining) totalWeight += entry.weight;
    let r = Math.random() * totalWeight;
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

/**
 * Rolls 1–3 distinct secondary stats for a Modifier with roll ranges and value caps
 * jointly defined by Item Level and Rarity.
 */
function rollModifierBonusStats(
  item: ModuleItem,
  itemLevel: number,
  rarity: Rarity
): ModuleBonusStat[] {
  const count = rollRarityBonusStatCount(rarity);
  if (count <= 0) return [];

  const rarityRank = RARITY_RANK[rarity];
  // Smooth continuous iLvl scaling across Lv 1–90 (preserves Act 1 iLvl 1–8 curve, keeps scaling through Endless Dark)
  const lvlStep =
    itemLevel <= 8
      ? Math.max(0, itemLevel - 1)
      : 7 + (Math.min(90, itemLevel) - 8) * 0.085;
  // Joint iLvl + Rarity multiplier defining the roll floor and value ceiling
  const capScale = 1 + lvlStep * 0.14 + rarityRank * 0.16;

  const rollRange = (baseCap: number, hardMax: number): number => {
    const ceiling = Math.min(hardMax, baseCap * capScale);
    const floor = ceiling * 0.72;
    return floor + Math.random() * (ceiling - floor);
  };

  const pool: Array<{ stat: ModuleBonusStatKey; weight: number }> = [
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

  const chosen = pickWeightedDistinctStats(pool, count);
  const rolled: ModuleBonusStat[] = [];

  for (const stat of chosen) {
    if (stat === 'damageMult') {
      const pct = Math.max(4, Math.round(rollRange(8, 26)));
      item.bonusDamageAdd = Number(((item.bonusDamageAdd ?? 0) + pct / 100).toFixed(4));
      rolled.push({ stat, value: pct / 100, label: `+${pct}% Dmg` });
    } else if (stat === 'attackSpeedMult') {
      const pct = Math.max(3, Math.round(rollRange(6, 20)));
      const mult = 1 + pct / 100;
      item.attackSpeedMult = Number(((item.attackSpeedMult ?? 1) * mult).toFixed(3));
      rolled.push({ stat, value: pct / 100, label: `+${pct}% Attack Speed` });
    } else if (stat === 'critChanceAdd') {
      const pct = Math.max(3, Math.round(rollRange(5, 18)));
      item.critChanceAdd = Number(Math.min(0.65, (item.critChanceAdd ?? 0) + pct / 100).toFixed(4));
      rolled.push({ stat, value: pct / 100, label: `+${pct}% Crit` });
    } else if (stat === 'speedMult') {
      const pct = Math.max(5, Math.round(rollRange(8, 26)));
      const mult = 1 + pct / 100;
      item.speedMult = Number(((item.speedMult ?? 1) * mult).toFixed(3));
      rolled.push({ stat, value: pct / 100, label: `+${pct}% Spd` });
    } else if (stat === 'aoeMult') {
      const pct = Math.max(5, Math.round(rollRange(7, 22)));
      const mult = 1 + pct / 100;
      item.aoeMult = Number(((item.aoeMult ?? 1) * mult).toFixed(3));
      rolled.push({ stat, value: pct / 100, label: `+${pct}% AoE` });
    } else if (stat === 'pierceAdd') {
      const pierce = 1;
      item.pierceAdd = (item.pierceAdd ?? 0) + pierce;
      rolled.push({ stat, value: pierce, label: `+${pierce} Pierce` });
    }
  }

  return rolled;
}

/**
 * Rolls 1–3 distinct bonus modifiers for Projectiles, Multicasts, and Triggers
 * so Brass-Forged always has 1 modifier and Ace-Grade always has 2–3 modifiers.
 */
function rollNonModifierBonusStats(
  item: ModuleItem,
  itemLevel: number,
  rarity: Rarity
): ModuleBonusStat[] {
  const count = rollRarityBonusStatCount(rarity);
  if (count <= 0) return [];

  const rarityRank = RARITY_RANK[rarity];
  const lvlStep =
    itemLevel <= 8
      ? Math.max(0, itemLevel - 1)
      : 7 + (Math.min(90, itemLevel) - 8) * 0.085;
  const capScale = 1 + lvlStep * 0.12 + rarityRank * 0.14;

  const rollRange = (baseCap: number, hardMax: number): number => {
    const ceiling = Math.min(hardMax, baseCap * capScale);
    const floor = ceiling * 0.72;
    return floor + Math.random() * (ceiling - floor);
  };

  let pool: Array<{ stat: ModuleBonusStatKey; weight: number }> = [];
  if (item.kind === 'projectile') {
    const hasAoe = Boolean(
      item.explosionRadius || item.zoneRadius || item.vortexRadius || item.proximityRadius
    );
    const allowPierce =
      item.projectileType !== 'mine' && item.projectileType !== 'vortex';
    pool = [
      { stat: 'damageMult', weight: 1.0 },
      { stat: 'attackSpeedMult', weight: 1.0 },
      { stat: 'critChanceAdd', weight: 0.95 },
      { stat: 'speedMult', weight: 0.9 },
      ...(hasAoe ? [{ stat: 'aoeMult' as ModuleBonusStatKey, weight: 0.95 }] : []),
      ...(allowPierce ? [{ stat: 'pierceAdd' as ModuleBonusStatKey, weight: 0.12 }] : []),
    ];
  } else if (item.kind === 'multicast') {
    pool = [
      { stat: 'damageMult', weight: 1.0 },
      { stat: 'attackSpeedMult', weight: 1.0 },
      { stat: 'critChanceAdd', weight: 0.9 },
      { stat: 'speedMult', weight: 0.9 },
      { stat: 'aoeMult', weight: 0.85 },
      { stat: 'pierceAdd', weight: 0.12 },
    ];
  } else {
    // trigger
    pool = [
      { stat: 'damageMult', weight: 1.0 },
      { stat: 'attackSpeedMult', weight: 1.0 },
      { stat: 'cooldownDelta', weight: 0.95 },
      { stat: 'pierceAdd', weight: 0.14 },
    ];
  }

  const chosen = pickWeightedDistinctStats(pool, count);
  const rolled: ModuleBonusStat[] = [];

  for (const stat of chosen) {
    if (stat === 'damageMult') {
      const pct = Math.max(4, Math.round(rollRange(7, 22)));
      const factor = 1 + pct / 100;
      if (item.kind === 'projectile' && item.baseDamage) {
        item.baseDamage = Number((item.baseDamage * factor).toFixed(1));
      } else if (item.kind === 'trigger' && item.triggerDamageMult !== undefined) {
        item.triggerDamageMult = Number((item.triggerDamageMult * factor).toFixed(3));
      } else {
        item.bonusDamageAdd = Number(((item.bonusDamageAdd ?? 0) + pct / 100).toFixed(4));
      }
      rolled.push({ stat, value: pct / 100, label: `+${pct}% Dmg` });
    } else if (stat === 'attackSpeedMult') {
      const pct = Math.max(3, Math.round(rollRange(6, 18)));
      const mult = 1 + pct / 100;
      item.attackSpeedMult = Number(((item.attackSpeedMult ?? 1) * mult).toFixed(3));
      rolled.push({ stat, value: pct / 100, label: `+${pct}% Attack Speed` });
    } else if (stat === 'critChanceAdd') {
      const pct = Math.max(3, Math.round(rollRange(5, 16)));
      if (item.kind === 'projectile') {
        item.critChance = Number(Math.min(0.75, (item.critChance ?? 0) + pct / 100).toFixed(4));
        if (!item.critMult || item.critMult <= 1) item.critMult = 1.55;
      } else {
        item.critChanceAdd = Number(Math.min(0.65, (item.critChanceAdd ?? 0) + pct / 100).toFixed(4));
      }
      rolled.push({ stat, value: pct / 100, label: `+${pct}% Crit` });
    } else if (stat === 'speedMult') {
      const pct = Math.max(5, Math.round(rollRange(8, 24)));
      const mult = 1 + pct / 100;
      if (item.kind === 'projectile' && item.baseSpeed) {
        item.baseSpeed = Math.round(item.baseSpeed * mult);
      } else {
        item.speedMult = Number(((item.speedMult ?? 1) * mult).toFixed(3));
      }
      rolled.push({ stat, value: pct / 100, label: `+${pct}% Spd` });
    } else if (stat === 'aoeMult') {
      const pct = Math.max(5, Math.round(rollRange(7, 20)));
      const mult = 1 + pct / 100;
      if (item.kind === 'projectile') {
        if (item.explosionRadius) item.explosionRadius = Math.round(item.explosionRadius * mult);
        if (item.zoneRadius) item.zoneRadius = Math.min(115, Math.round(item.zoneRadius * mult));
        if (item.vortexRadius) item.vortexRadius = Math.min(78, Math.round(item.vortexRadius * mult));
        if (item.proximityRadius) item.proximityRadius = Math.round(item.proximityRadius * mult);
      } else {
        item.aoeMult = Number(((item.aoeMult ?? 1) * mult).toFixed(3));
      }
      rolled.push({ stat, value: pct / 100, label: `+${pct}% AoE` });
    } else if (stat === 'cooldownDelta') {
      const ms = Math.max(6, Math.round(rollRange(12, 34)));
      const sec = ms / 1000;
      item.cooldownDelta = Number(Math.max(0.01, item.cooldownDelta - sec).toFixed(3));
      rolled.push({ stat, value: -sec, label: `-${ms}ms Cast Delay` });
    } else if (stat === 'pierceAdd') {
      const pierce = 1;
      if (item.kind === 'projectile') {
        item.basePierce = (item.basePierce ?? 0) + pierce;
      } else {
        item.pierceAdd = (item.pierceAdd ?? 0) + pierce;
      }
      rolled.push({ stat, value: pierce, label: `+${pierce} Pierce` });
    }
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
    maxBounceTriggers: bp.maxBounceTriggers,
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
      ? Number(Math.min(2.4, bp.armorShredMult * modScale).toFixed(4))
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
    castCount: bp.castCount,
    castPattern: bp.castPattern,
    triggerEvent: bp.triggerEvent,
    triggerDelay: bp.triggerDelay,
    pulseIntervalSec: bp.pulseIntervalSec,
    zonePulseIntervalSec: bp.zonePulseIntervalSec,
    maxPulses: bp.maxPulses,
    triggerDamageMult: scaledTriggerDmgMult,
  };

  if (rollAffix) {
    const bonusStats =
      bp.kind === 'modifier'
        ? rollModifierBonusStats(item, safeLevel, rarity)
        : rollNonModifierBonusStats(item, safeLevel, rarity);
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
};

export const ALL_WEAPON_ARCHETYPES = Object.keys(WEAPON_BLUEPRINTS);

export const MAX_WEAPON_SLOTS = 10;
export const MAX_RANDOM_WEAPON_LOCKS = 3;
export const MAX_PINNACLE_WEAPON_LOCKS = 4;
export const LOCKED_SLOT_ILVL_BONUS = 3;

export function getLockedSlotIlvlBonus(itemLevel: number): number {
  return itemLevel >= 41 ? 4 : LOCKED_SLOT_ILVL_BONUS;
}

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
 *  - iLvl 61+   (Act 7+): 8–10 slots (floor 8, rare 9–10 on Ace/Legendary)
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

  // iLvl 61+ (Act 7+): pinnacle 8–10 slot chassis
  if (rarity === 'standard') return rollWeighted([[8, 85], [9, 15]]);
  if (rarity === 'brass') return rollWeighted([[8, 60], [9, 40]]);
  if (rarity === 'ace') return rollWeighted([[8, 25], [9, 55], [10, 20]]);
  if (rarity === 'warden') return rollWeighted([[8, 10], [9, 50], [10, 40]]);
  return rollWeighted([[9, 40], [10, 60]]);
}

/**
 * Resolves weapon slot count directly from Item Level and Rarity (no negative slot offsets).
 */
export function rollWeaponSlotsForArchetype(
  _archetypeId: string,
  rarity: Rarity,
  itemLevel = 1
): number {
  return Math.max(3, Math.min(MAX_WEAPON_SLOTS, rollWeaponSlotCount(rarity, itemLevel)));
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

  const allowedSet =
    allowedModuleIds && allowedModuleIds.length > 0 ? new Set(allowedModuleIds) : null;
  const globalPool = allowedSet
    ? ALL_MODULE_ARCHETYPES.filter((id) => allowedSet.has(id))
    : ALL_MODULE_ARCHETYPES;
  const affinityPool = allowedSet
    ? bp.lockAffinityPool.filter((id) => allowedSet.has(id))
    : bp.lockAffinityPool;
  const fullPool = [...affinityPool, ...globalPool];
  const lockIlvlBonus = getLockedSlotIlvlBonus(itemLevel);
  const boostedLevel = itemLevel + lockIlvlBonus;

  let hasLockedProjectileBefore = false;
  let prevWasTrigger = false;

  // Walk left-to-right across contiguous leading slots 0 .. lockCount - 1.
  // Because lockCount <= totalSlots - 2, at least 2 open slots always follow.
  for (let pos = 0; pos < lockCount; pos += 1) {
    const allowTrigger = pos > 0 && hasLockedProjectileBefore && !prevWasTrigger;
    const useAffinity = affinityPool.length > 0 && Math.random() < 0.72;
    const rawPool = useAffinity ? affinityPool : fullPool;

    const validPool = rawPool.filter((id) => {
      const kind = MODULE_BLUEPRINTS[id]?.kind;
      if (!kind) return false;
      if (kind === 'trigger' && !allowTrigger) return false;
      return true;
    });
    const fallbackPool = allowTrigger
      ? globalPool
      : globalPool.filter((id) => MODULE_BLUEPRINTS[id]?.kind !== 'trigger');
    const pickPool = validPool.length > 0 ? validPool : fallbackPool.length > 0 ? fallbackPool : ['rivet_bolt'];
    const arch = pickPool[Math.floor(Math.random() * pickPool.length)];

    const mod = createModuleItem(arch, rarity, false, boostedLevel);
    mod.affixLabel = `+${lockIlvlBonus} iLvl Riveted`;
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
  const allowedSet =
    allowedModuleIds && allowedModuleIds.length > 0 ? new Set(allowedModuleIds) : null;

  const filterAllowed = (ids: string[]) =>
    allowedSet ? ids.filter((id) => allowedSet.has(id)) : ids;

  const triggers = filterAllowed([
    'on_hit_trigger',
    'on_kill_trigger',
    'fuse_timer_trigger',
    'on_crit_trigger',
    'on_expire_trigger',
    'on_bounce_trigger',
  ]);
  const multicasts = filterAllowed(['twin_barrel', 'tri_fan', 'brass_nova']);
  const modifiers = filterAllowed([
    'heavy_brass',
    'whisker_seeker',
    'piercing_nose',
    'ricochet_rim',
    'rapid_breech',
    'deadeye_lens',
    'sniper_choke',
    'heavy_drift',
    'splitting_fork',
    'thermal_overpressure',
  ]);
  const projectiles = filterAllowed([
    'rivet_bolt',
    'flak_canister',
    'incendiary_flare',
    'arc_spark',
    'sawtooth_disc',
    'napalm_canister',
    'gyro_glaive',
    'clockwork_mine',
    'magneto_snare',
    'magma_mortar',
    'soul_shard_lance',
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
  wardenChanceBoost = 0
): WeaponItem {
  const safeLevel = Math.max(1, Math.floor(itemLevel));
  const rarity = rollRarityForSource(source, minRarity, luckBoost, wardenChanceBoost);
  const pool =
    safeLevel >= 11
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
  return createWeaponItem(arch, rarity, { itemLevel: safeLevel, allowedModuleIds });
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

  // Fresh campaign start: single slotted Rivet Bolt + completely empty cargo inventory
  const rivet = createModuleItem('rivet_bolt', 'standard', false, 1);

  return {
    weapons: [starterWeapon],
    equippedWeaponId: starterWeapon.id,
    openSlots: {
      0: rivet,
      1: null,
      2: null,
    },
    cargo: [],
  };
}
