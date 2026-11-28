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
  damageMult?: number;
  speedMult?: number;
  pierceAdd?: number;
  bounceAdd?: number;
  homingAdd?: number;
  spreadAddDeg?: number;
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
    summary:
      'Precision marksman slug that accelerates in flight with a 22% Deadeye Crit chance (1.65× dmg).',
    cooldownDelta: 0.14,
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
    summary:
      'Proximity-fused airburst shell that pops near cats (68px blast) and sprays 4 shrapnel splinters.',
    cooldownDelta: 0.23,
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
    summary:
      'Fast signal flare that Ignites struck cats for 3s (55% dmg/s; highest burn wins) and deals +20% vs burning targets.',
    cooldownDelta: 0.19,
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
    summary:
      'Magneto-bolt that chains jagged lightning to 2 nearby cats (145px) or discharges +15% Static Overload vs lone foes.',
    cooldownDelta: 0.12,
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
    summary:
      'Whirling steel blade that pierces armor, rebounds 3× off walls, clears hit-lock on bounce, and ramps +20% dmg per bounce.',
    cooldownDelta: 0.27,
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
    summary:
      'Low-impact fuel drum that bursts on hit or fuse into an 84px lingering fire zone (3.0s DoT; overlapping clouds cap at 1.45×).',
    cooldownDelta: 0.27,
    projectileType: 'napalm',
    baseDamage: 13,
    baseSpeed: 450,
    bulletRadius: 8,
    lifetime: 1.05,
    baseSpreadDeg: 5,
    explosionRadius: 52,
    zoneRadius: 84,
    zoneDuration: 3.0,
    zoneDpsMult: 1.65,
    zoneTickInterval: 0.25,
  },

  // --- MODIFIERS (5) ---
  heavy_brass: {
    archetypeId: 'heavy_brass',
    kind: 'modifier',
    name: 'Heavy Brass',
    shortCode: 'HVY',
    summary: '+48% next-shot damage, slightly heavier muzzle speed.',
    cooldownDelta: 0.04,
    damageMult: 1.48,
    speedMult: 0.86,
  },
  whisker_seeker: {
    archetypeId: 'whisker_seeker',
    kind: 'modifier',
    name: 'Whisker-Seeker',
    shortCode: 'HOM',
    summary: 'Adds smooth target homing to the next shot.',
    cooldownDelta: 0.03,
    homingAdd: 4.4,
    damageMult: 1.05,
  },
  piercing_nose: {
    archetypeId: 'piercing_nose',
    kind: 'modifier',
    name: 'Piercing Nose',
    shortCode: 'PRC',
    summary: '+2 target pierce, +5% damage, and +18% velocity on the next shot.',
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
    summary: '+2 arena edge rebounds and +12% damage on the next shot.',
    cooldownDelta: 0.02,
    bounceAdd: 2,
    damageMult: 1.12,
  },
  rapid_breech: {
    archetypeId: 'rapid_breech',
    kind: 'modifier',
    name: 'Rapid Breech',
    shortCode: 'RPD',
    summary: '-0.06s weapon cycle time and +15% speed (+4° spread) on the next shot.',
    cooldownDelta: -0.06,
    speedMult: 1.15,
    spreadAddDeg: 4,
  },

  // --- MULTICASTS (3) ---
  twin_barrel: {
    archetypeId: 'twin_barrel',
    kind: 'multicast',
    name: 'Twin Barrel',
    shortCode: '2×',
    summary: 'Splits the next shot into a 2-round salvo (0.85× dmg per round, scales with rarity).',
    cooldownDelta: 0.05,
    castCount: 2,
    castPattern: 'fan',
    damageMult: 0.85,
    spreadAddDeg: 10,
  },
  tri_fan: {
    archetypeId: 'tri_fan',
    kind: 'multicast',
    name: 'Tri-Fan',
    shortCode: '3×',
    summary: 'Fans the next shot into a 3-round spread (0.75× dmg per round, scales with rarity).',
    cooldownDelta: 0.09,
    castCount: 3,
    castPattern: 'fan',
    damageMult: 0.75,
    spreadAddDeg: 20,
  },
  brass_nova: {
    archetypeId: 'brass_nova',
    kind: 'multicast',
    name: 'Brass Nova',
    shortCode: '6×',
    summary: 'Erupts the next shot in a 6-way 360° ring (0.65× dmg per round, scales with rarity).',
    cooldownDelta: 0.14,
    castCount: 6,
    castPattern: 'ring',
    damageMult: 0.65,
    spreadAddDeg: 0,
  },

  // --- TRIGGERS (3) ---
  on_hit_trigger: {
    archetypeId: 'on_hit_trigger',
    kind: 'trigger',
    name: 'On-Hit Detonator',
    shortCode: 'HIT→',
    summary: 'Casts the following payload on every hit at 0.75× base payload damage (scales with rarity).',
    cooldownDelta: 0.06,
    triggerEvent: 'onHit',
    triggerDamageMult: 0.75,
  },
  on_kill_trigger: {
    archetypeId: 'on_kill_trigger',
    kind: 'trigger',
    name: 'On-Kill Chain',
    shortCode: 'KIL→',
    summary: 'On a killing blow, fires the following payload toward the next cat at 2.20× base damage (scales with rarity).',
    cooldownDelta: 0.04,
    triggerEvent: 'onKill',
    triggerDamageMult: 2.2,
  },
  fuse_timer_trigger: {
    archetypeId: 'fuse_timer_trigger',
    kind: 'trigger',
    name: '0.45s Fuse Timer',
    shortCode: 'T45→',
    summary: 'After 0.45s in flight, fires the following payload at 1.00× base damage (scales with rarity).',
    cooldownDelta: 0.05,
    triggerEvent: 'onTimer',
    triggerDelay: 0.45,
    triggerDamageMult: 1.0,
  },
};

export const ALL_MODULE_ARCHETYPES = Object.keys(MODULE_BLUEPRINTS);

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
    damageMult: scaledDamageMult,
    speedMult: scaledSpeedMult,
    pierceAdd: bp.pierceAdd ? bp.pierceAdd + bonusUtilityStep : undefined,
    bounceAdd: bp.bounceAdd ? bp.bounceAdd + bonusUtilityStep : undefined,
    homingAdd: bp.homingAdd ? Number((bp.homingAdd * softScale).toFixed(2)) : undefined,
    spreadAddDeg: bp.spreadAddDeg,
    castCount: bp.castCount,
    castPattern: bp.castPattern,
    triggerEvent: bp.triggerEvent,
    triggerDelay: bp.triggerDelay,
    triggerDamageMult: scaledTriggerDmgMult,
  };

  // Roll crisp ARPG bonus affix for Brass+ items
  if (rollAffix && rarity !== 'standard') {
    const roll = Math.random();
    if (roll < 0.34) {
      const cdCut = rarity === 'mythic' ? 0.04 : rarity === 'ace' ? 0.03 : 0.02;
      item.cooldownDelta = Number((item.cooldownDelta - cdCut).toFixed(3));
      item.affixLabel = `Quick-Cycle (-${Math.round(cdCut * 1000)}ms)`;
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
      item.affixLabel = `Hot-Loaded (+${Math.round(dmgBoost * 100)}% Dmg)`;
    } else {
      const bonusPierce = rarity === 'mythic' ? 2 : 1;
      item.pierceAdd = (item.pierceAdd ?? 0) + bonusPierce;
      item.affixLabel = `Hardened Tip (+${bonusPierce} Pierce)`;
    }
  }

  return item;
}

interface WeaponBlueprint {
  archetypeId: string;
  name: string;
  subtitle: string;
  damageMult: number;
  cooldownMult: number;
  velocityMult: number;
  spreadDeg: number;
  overchargeBonus: number;
  /** Thematic module pool used ONLY when this weapon rolls random locked slots (0..3). */
  lockAffinityPool: string[];
}

export const WEAPON_BLUEPRINTS: Record<string, WeaponBlueprint> = {
  sopwith_rivet: {
    archetypeId: 'sopwith_rivet',
    name: 'Sopwith Twin-Rivet Mk.I',
    subtitle: 'Balanced wing-mount chassis with steady cadence and tight grouping.',
    damageMult: 1.0,
    cooldownMult: 1.0,
    velocityMult: 1.0,
    spreadDeg: 3,
    overchargeBonus: 0.1,
    lockAffinityPool: ['rivet_bolt', 'rapid_breech', 'twin_barrel', 'on_hit_trigger'],
  },
  brimstone_flak: {
    archetypeId: 'brimstone_flak',
    name: 'Brimstone Flak Carbine',
    subtitle: 'Heavy ordnance frame with +24% base damage and wide scatter.',
    damageMult: 1.24,
    cooldownMult: 1.12,
    velocityMult: 0.94,
    spreadDeg: 7,
    overchargeBonus: 0.15,
    lockAffinityPool: [
      'flak_canister',
      'napalm_canister',
      'heavy_brass',
      'incendiary_flare',
      'on_kill_trigger',
    ],
  },
  valkyrie_seeker: {
    archetypeId: 'valkyrie_seeker',
    name: 'Valkyrie Seeker Repeater',
    subtitle: 'Rapid-cycle lightweight receiver built for agile sustained fire.',
    damageMult: 0.96,
    cooldownMult: 0.82,
    velocityMult: 1.08,
    spreadDeg: 5,
    overchargeBonus: 0.15,
    lockAffinityPool: ['whisker_seeker', 'arc_spark', 'rapid_breech', 'on_hit_trigger'],
  },
  galeforce_twin: {
    archetypeId: 'galeforce_twin',
    name: 'Gale-Force Twin-Breech',
    subtitle: 'High-velocity twin barrel chassis tuned for fast long-range shots.',
    damageMult: 1.04,
    cooldownMult: 0.95,
    velocityMult: 1.22,
    spreadDeg: 4,
    overchargeBonus: 0.18,
    lockAffinityPool: ['twin_barrel', 'piercing_nose', 'rivet_bolt', 'ricochet_rim'],
  },
  sparkcoil_detonator: {
    archetypeId: 'sparkcoil_detonator',
    name: 'Spark-Coil Detonator',
    subtitle: 'Capacitor-fed frame with boosted Overcharge compression scaling.',
    damageMult: 1.08,
    cooldownMult: 0.92,
    velocityMult: 1.15,
    spreadDeg: 4,
    overchargeBonus: 0.25,
    lockAffinityPool: ['arc_spark', 'on_hit_trigger', 'fuse_timer_trigger', 'brass_nova'],
  },
  clockwork_rotary: {
    archetypeId: 'clockwork_rotary',
    name: 'Clockwork Ace Rotary',
    subtitle: 'Masterwork gatling chassis with elite cycle speed and Overcharge.',
    damageMult: 1.18,
    cooldownMult: 0.84,
    velocityMult: 1.16,
    spreadDeg: 6,
    overchargeBonus: 0.35,
    lockAffinityPool: ['tri_fan', 'on_kill_trigger', 'sawtooth_disc', 'piercing_nose'],
  },
};

export const ALL_WEAPON_ARCHETYPES = Object.keys(WEAPON_BLUEPRINTS);

export const MAX_RANDOM_WEAPON_LOCKS = 3;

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
 * Rolls weapon slot count (3 to 8).
 * Many weapons roll 3-4 slots; 8-slot frames are rare below Legendary
 * and significantly more likely at Legendary tier.
 */
function rollWeaponSlotCount(rarity: Rarity): number {
  if (rarity === 'standard') {
    return rollWeighted([
      [3, 65],
      [4, 30],
      [5, 5],
    ]);
  }
  if (rarity === 'brass') {
    return rollWeighted([
      [3, 35],
      [4, 40],
      [5, 20],
      [6, 5],
    ]);
  }
  if (rarity === 'ace') {
    return rollWeighted([
      [3, 12],
      [4, 24],
      [5, 30],
      [6, 22],
      [7, 9],
      [8, 3],
    ]);
  }
  // Legendary ('mythic')
  return rollWeighted([
    [5, 10],
    [6, 24],
    [7, 33],
    [8, 33],
  ]);
}

/**
 * Rolls 0 to 3 locked innate modules on a dropped weapon.
 * Many weapons roll 0 locked modules (pure open frame where everything can be modified).
 * Guarantees every locked modifier, multicast, or trigger has at least one open slot
 * or locked projectile AFTER it (and every locked trigger can have a projectile BEFORE it),
 * so weapons never spawn with unusable locked slots at the end.
 */
function rollRandomLockedSlots(
  bp: WeaponBlueprint,
  totalSlots: number,
  rarity: Rarity,
  itemLevel: number
): Record<number, ModuleItem> {
  const maxAllowedLocks = Math.min(
    MAX_RANDOM_WEAPON_LOCKS,
    Math.max(0, totalSlots - 2)
  );
  // 3-slot weapons can have 0 or 1 lock; 4-slot up to 2; 5+ slot up to 3 max
  const lockCount = Math.min(
    maxAllowedLocks,
    rollWeighted([
      [0, 42],
      [1, 34],
      [2, 16],
      [3, 8],
    ])
  );

  const lockedSlots: Record<number, ModuleItem> = {};
  if (lockCount <= 0) return lockedSlots;

  const availablePositions = Array.from({ length: totalSlots }, (_, idx) => idx);
  const chosenSet = new Set<number>();
  for (let i = 0; i < lockCount; i += 1) {
    const pickIdx = Math.floor(Math.random() * availablePositions.length);
    chosenSet.add(availablePositions[pickIdx]);
    availablePositions.splice(pickIdx, 1);
  }

  const allProjectiles = ALL_MODULE_ARCHETYPES.filter(
    (id) => MODULE_BLUEPRINTS[id]?.kind === 'projectile'
  );
  const affinityProjectiles = bp.lockAffinityPool.filter(
    (id) => MODULE_BLUEPRINTS[id]?.kind === 'projectile'
  );
  const fullPool = [...bp.lockAffinityPool, ...ALL_MODULE_ARCHETYPES];

  // Walk right-to-left so we strictly know whether an open slot or locked projectile follows
  let hasProjectileOrOpenAfter = false;
  let nextSlotIsTrigger = false;

  for (let pos = totalSlots - 1; pos >= 0; pos -= 1) {
    if (!chosenSet.has(pos)) {
      // Open slot: player can always place a projectile here
      hasProjectileOrOpenAfter = true;
      nextSlotIsTrigger = false;
      continue;
    }

    // Check if at least one open slot or earlier slot exists before `pos` for trigger validity
    let hasOpenBefore = false;
    for (let k = 0; k < pos; k += 1) {
      if (!chosenSet.has(k)) {
        hasOpenBefore = true;
        break;
      }
    }

    const useAffinity = Math.random() < 0.72;
    const rawPool = useAffinity ? bp.lockAffinityPool : fullPool;

    let arch: string;
    if (!hasProjectileOrOpenAfter) {
      // End of weapon (or only locked non-projectiles after this): MUST lock a projectile!
      const projPool =
        useAffinity && affinityProjectiles.length > 0 ? affinityProjectiles : allProjectiles;
      arch = projPool[Math.floor(Math.random() * projPool.length)];
    } else {
      // Can lock projectile, modifier, multicast, or (only if valid predecessor & non-adjacent) trigger
      const allowTrigger = pos > 0 && hasOpenBefore && !nextSlotIsTrigger;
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
      arch = pickPool[Math.floor(Math.random() * pickPool.length)];
    }

    const mod = createModuleItem(arch, rarity, false, itemLevel);
    lockedSlots[pos] = mod;
    if (mod.kind === 'projectile') {
      hasProjectileOrOpenAfter = true;
    }
    nextSlotIsTrigger = mod.kind === 'trigger';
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
  const totalSlots = options?.forcedSlots ?? rollWeaponSlotCount(rarity);

  const softScale = getSoftPowerScale(safeLevel, rarity);
  const cdScale = getCooldownPowerScale(safeLevel, rarity);

  const lockedSlots =
    options?.forcedLockedSlots !== undefined
      ? options.forcedLockedSlots
      : rollRandomLockedSlots(bp, totalSlots, rarity, safeLevel);

  return {
    id: nextUid('wpn'),
    archetypeId: bp.archetypeId,
    rarity,
    itemLevel: safeLevel,
    name: bp.name,
    subtitle: bp.subtitle,
    totalSlots,
    baseStats: {
      damageMult: Number((bp.damageMult * softScale).toFixed(3)),
      cooldownMult: Number((bp.cooldownMult * cdScale).toFixed(3)),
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
  minRarity?: Rarity
): ModuleItem {
  const safeLevel = Math.max(1, Math.floor(itemLevel));
  const rarity = rollRarityForSource(source, minRarity);
  const roll = Math.random();
  let pool: string[];
  if (roll < 0.28) {
    pool = ['on_hit_trigger', 'on_kill_trigger', 'fuse_timer_trigger'];
  } else if (roll < 0.52) {
    pool = ['twin_barrel', 'tri_fan', 'brass_nova'];
  } else if (roll < 0.78) {
    pool = ['heavy_brass', 'whisker_seeker', 'piercing_nose', 'ricochet_rim', 'rapid_breech'];
  } else {
    pool = [
      'rivet_bolt',
      'flak_canister',
      'incendiary_flare',
      'arc_spark',
      'sawtooth_disc',
      'napalm_canister',
    ];
  }
  const arch = pool[Math.floor(Math.random() * pool.length)];
  return createModuleItem(arch, rarity, true, safeLevel);
}

export function rollWeaponDrop(
  itemLevel: number,
  source: RarityRollSource = 'regular',
  minRarity?: Rarity
): WeaponItem {
  const safeLevel = Math.max(1, Math.floor(itemLevel));
  const rarity = rollRarityForSource(source, minRarity);
  const pool =
    safeLevel >= 4
      ? ALL_WEAPON_ARCHETYPES
      : ['sopwith_rivet', 'brimstone_flak', 'valkyrie_seeker', 'galeforce_twin', 'sparkcoil_detonator'];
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
