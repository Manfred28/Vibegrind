import { getCanonicalEnemyHp } from './progression';
import { CastNode, CastPlan, WeaponItem } from './types';

export type PowerTier = 'S+' | 'S' | 'A' | 'B' | 'C' | 'D';
export type SlotBracket = '3-slot' | '4-5-slot' | '6-8-slot';

/**
 * Canonical enemy HP benchmarks derived directly from progression.ts Boss-Tier Level scaling:
 *   - Wave 1–5 Campaign (Lv 1 / iLvl 1 territory):
 *       Tabby Scout: 52 HP · Siamese Sniper: 78 HP · Calico Bomber: 120 HP
 *       Baron von Whiskers (Wave 5 Boss): 2,400 HP
 *   - Endless Tier 2 (Waves 6–10, Lv 2): Boss Mk.2: 4,920 HP
 *   - Endless Tier 5 (Waves 21–25, Lv 5): Tabby 918 HP · Boss Mk.5: 42,386 HP
 */
export const BENCHMARK_HP = {
  wave1Tabby: getCanonicalEnemyHp('tabby_scout', 1, false),
  wave3Calico: getCanonicalEnemyHp('calico_bomber', 1, false),
  swarmAvgEnemy: Math.round(
    (getCanonicalEnemyHp('tabby_scout', 1, false) +
      getCanonicalEnemyHp('calico_bomber', 1, false) +
      getCanonicalEnemyHp('siamese_sniper', 1, false)) /
      3
  ),
  swarmPackSize: 5,
  wave5Boss: getCanonicalEnemyHp('boss_zeppelin', 1, false),
  wave10Boss: getCanonicalEnemyHp('boss_zeppelin', 2, false),
  lv5Boss: getCanonicalEnemyHp('boss_zeppelin', 5, false),
} as const;

export interface ComboMetrics {
  weaponName: string;
  totalSlots: number;
  usedSlots: number;
  unusedSlotCount: number;
  slotBracket: SlotBracket;
  fireInterval: number;
  cyclesPerSec: number;
  projectilesPerSec: number;
  overchargeRisk: 'None' | 'Moderate' | 'High (Saturates)';
  singleTargetDps: number;
  swarmDps: number;
  bossTtkSec: number;
  wave1TabbyTtkSec: number;
  wave3CalicoTtkSec: number;
  slotEfficiencySingle: number;
  slotEfficiencySwarm: number;
  singleTier: PowerTier;
  swarmTier: PowerTier;
  overallTier: PowerTier;
  primaryRole: 'Boss / Single' | 'Swarm Clear' | 'Balanced';
  maxDepth: number;
  summaryLines: string[];
  warnings: string[];
}

export function getSlotBracket(totalSlots: number): SlotBracket {
  if (totalSlots <= 3) return '3-slot';
  if (totalSlots <= 5) return '4-5-slot';
  return '6-8-slot';
}

function getSingleTargetContactFactor(node: CastNode): number {
  let factor: number;
  if (node.count <= 1 || node.pattern === 'single') {
    factor = 1.0;
  } else if (node.pattern === 'ring') {
    // 360° nova hits only a slice of its ring against a single boss unless homing curves rounds back
    factor = 0.3;
  } else if (node.count <= 3) {
    factor = node.spreadDeg > 28 ? 0.72 : 0.82;
  } else {
    factor = 0.6;
  }

  if (node.homing > 0) {
    const homingLift = Math.min(1, node.homing / 5.5);
    factor = factor + (0.94 - factor) * homingLift * 0.85;
  } else if (node.bounces > 0 && node.pattern === 'ring') {
    factor = Math.min(0.55, factor + 0.08 * Math.min(2, node.bounces));
  }

  return Math.max(0.15, Math.min(1.0, factor));
}

function getSwarmContactFactor(node: CastNode): number {
  let factor: number;
  if (node.count <= 1 || node.pattern === 'single') {
    factor = 1.0;
  } else if (node.pattern === 'ring') {
    factor = 0.76;
  } else {
    factor = 0.92;
  }

  if (node.homing > 0) {
    factor = Math.min(0.98, factor + 0.14);
  }
  if (node.bounces > 0) {
    factor = Math.min(0.98, factor + 0.06 * Math.min(2, node.bounces));
  }

  return Math.max(0.25, Math.min(1.0, factor));
}

/** Mirrors engine.ts Napalm top-3 overlapping zone cap: min(top1 * 1.45, top1 + top2 * 0.30 + top3 * 0.15) */
export const NAPALM_OVERLAP_CAP = 1.45;

interface SingleTargetEval {
  damagePerCast: number;
  projectilesPerCast: number;
  /** Highest non-stacking Ignite DPS produced by this node or its triggered children */
  maxIgniteDps: number;
  /** Overlapping Napalm fire zone DPS contributions on a single boss target */
  napalmZoneDpsEntries: Array<{ dps: number; activeZones: number }>;
}

interface SwarmEval {
  damagePerCast: number;
  projectilesPerCast: number;
  /** Active Napalm zone entries across a 5-cat swarm formation */
  napalmSwarmDpsEntries: Array<{ dps: number; expectedCoveredCats: number; activeZones: number }>;
}

function getDirectHitSignatureMult(node: CastNode, isSingleTarget: boolean): number {
  let mult = 1.0;

  // 1. Rivet Bolt: Deadeye Crit (e.g., 22% chance for 1.65x -> 1.143x expected)
  if (node.critChance > 0 && node.critMult > 1) {
    mult *= 1 + node.critChance * (node.critMult - 1);
  }

  // 3. Incendiary Flare: +20% Flare-Up direct damage vs already-burning targets
  // Bosses stay burning ~85% of a sustained fight; swarm cats ~35% before dying
  if (node.burningBonusMult > 0) {
    const uptime = isSingleTarget ? 0.85 : 0.35;
    mult *= 1 + node.burningBonusMult * uptime;
  }

  // 4. Arc Spark: Static Overload (+15% direct damage vs lone target with no chain neighbor)
  if (isSingleTarget && node.loneBonusMult > 0) {
    mult *= 1 + node.loneBonusMult;
  }

  return mult;
}

function evaluateNodeSingleTarget(
  node: CastNode,
  cyclesPerSec: number,
  parentProcScale = 1
): SingleTargetEval {
  const contact = getSingleTargetContactFactor(node);
  const directHits = node.count * contact;
  const sigMult = getDirectHitSignatureMult(node, true);

  // Base direct impact damage (Flak shrapnel skips directHitEnemyId in engine.ts so it does not double-hit a lone boss)
  let perHitDmg = node.damage * sigMult;

  // 5. Sawtooth Disc: wall bounce clears hit-lock & ramps +20% dmg/bounce (capped at maxBounceStacks)
  // Realistic single-boss rebound re-hit probability (~0.24 baseline, up to ~0.42 with extra bounces/homing)
  if (node.bounceDamageRamp > 0 && node.bounces > 0) {
    const bounceRehitChance = Math.min(
      0.42,
      0.16 + Math.min(3, node.bounces) * 0.04 + (node.homing > 0 ? 0.12 : 0)
    );
    const avgBounceMult = 1 + node.bounceDamageRamp * Math.min(node.maxBounceStacks || 3, 1.25);
    perHitDmg += node.damage * bounceRehitChance * avgBounceMult;
  }

  let damage = directHits * perHitDmg;
  let projectiles = node.count;

  // 3. Incendiary Flare: non-stacking Ignite (highest burn DPS wins, refreshes duration)
  let maxIgniteDps =
    node.igniteDpsMult > 0 && directHits > 0
      ? node.damage * node.igniteDpsMult
      : 0;

  // 6. Napalm Canister: lingering fire zone (detonates on hit or fuse; multicast zones overlap on boss)
  const napalmZoneDpsEntries: Array<{ dps: number; activeZones: number }> = [];
  if (node.zoneRadius > 0 && node.zoneDpsMult > 0 && node.zoneDuration > 0) {
    // Zones spawned per second on/near the boss (direct hits + proximity fuse bursts)
    const bossZoneHitRate = Math.min(1, contact + 0.12);
    const activeZones = node.count * bossZoneHitRate * parentProcScale * cyclesPerSec * node.zoneDuration;
    if (activeZones > 0) {
      napalmZoneDpsEntries.push({
        dps: node.damage * node.zoneDpsMult,
        activeZones,
      });
    }
  }

  for (const trig of node.triggers) {
    let procCount = 0;
    if (trig.event === 'onHit') {
      procCount = directHits;
    } else if (trig.event === 'onTimer') {
      // 0.45s Fuse detonates mid-flight for every parent projectile regardless of hit
      procCount = node.count;
    } else if (trig.event === 'onKill') {
      // Single-Target / Boss sustained DPS: On-Kill does not proc during the fight
      procCount = 0;
    }

    if (procCount > 0) {
      const child = evaluateNodeSingleTarget(
        trig.payload,
        cyclesPerSec,
        parentProcScale * procCount
      );
      damage += procCount * child.damagePerCast;
      projectiles += procCount * child.projectilesPerCast;
      if (child.maxIgniteDps > maxIgniteDps) {
        maxIgniteDps = child.maxIgniteDps;
      }
      napalmZoneDpsEntries.push(...child.napalmZoneDpsEntries);
    }
  }

  return {
    damagePerCast: damage,
    projectilesPerCast: projectiles,
    maxIgniteDps,
    napalmZoneDpsEntries,
  };
}

function evaluateNodeSwarm(
  node: CastNode,
  cyclesPerSec: number,
  parentProcScale = 1
): SwarmEval {
  const contact = getSwarmContactFactor(node);
  const contactedRounds = node.count * contact;
  const sigMult = getDirectHitSignatureMult(node, false);

  // Pierce hits additional lined-up cats inside a 5-cat formation
  const pierceTargets = Math.min(
    BENCHMARK_HP.swarmPackSize,
    1 + node.pierce * 0.55
  );

  // Radial airburst/blast splash (Flak 68px airburst @ 62% splash; Napalm small 46px burst @ 45%)
  const isFlak = node.projectileType === 'flak';
  const splashScale = isFlak ? 0.62 : 0.48;
  const splashExtraTargets =
    node.explosionRadius > 0
      ? Math.min(3.2, (node.explosionRadius / 45) * 1.35)
      : 0;
  const splashMult = 1 + splashExtraTargets * splashScale;

  // 2. Flak Canister: 4 short-range non-triggering shrapnel splinters (~55% connect in a pack)
  const shrapnelBonus =
    node.shrapnelCount > 0 && node.shrapnelDamageMult > 0
      ? node.shrapnelCount * 0.55 * node.shrapnelDamageMult
      : 0;

  // 4. Arc Spark: chains jagged lightning to up to 2 nearby cats with 0.75x falloff (non-triggering)
  let arcChainMult = 1.0;
  if (node.chainJumps > 0 && node.chainFalloff > 0) {
    let jumpSum = 0;
    let fall = node.chainFalloff;
    for (let j = 0; j < node.chainJumps; j += 1) {
      jumpSum += fall;
      fall *= node.chainFalloff;
    }
    // ~85% average availability of nearby cats within 145px chain radius
    arcChainMult += jumpSum * 0.85;
  }

  // 5. Sawtooth Disc: bounces back across lanes with +22% damage ramp per bounce
  let bounceSwarmMult = 1.0;
  if (node.bounceDamageRamp > 0 && node.bounces > 0) {
    const expectedReboundPasses = Math.min(2.0, node.bounces * 0.24);
    const avgBounceDmg = 1 + node.bounceDamageRamp * Math.min(node.maxBounceStacks || 3, 1.5);
    bounceSwarmMult = 1 + expectedReboundPasses * avgBounceDmg * 0.42;
  }

  // 3. Incendiary Flare: Ignite ticks ~1.6s on average before a swarm cat dies
  const flareSwarmBurnMult =
    node.igniteDpsMult > 0 ? node.igniteDpsMult * Math.min(1.6, node.igniteDuration) : 0;

  const damagePerContactedRound =
    node.damage *
    (sigMult * pierceTargets * splashMult * arcChainMult * bounceSwarmMult +
      shrapnelBonus +
      flareSwarmBurnMult);

  let damage = contactedRounds * damagePerContactedRound;
  let projectiles = node.count;

  // 6. Napalm Canister: blankets multiple lanes across a 5-cat formation
  const napalmSwarmDpsEntries: SwarmEval['napalmSwarmDpsEntries'] = [];
  if (node.zoneRadius > 0 && node.zoneDpsMult > 0 && node.zoneDuration > 0) {
    // Single 84px-radius (168px-wide) cloud covers ~2.7 cats in formation; multicast fans blanket up to all 5 cats
    const radiusCoverage = Math.min(3.5, (node.zoneRadius / 36) * 1.15);
    const spreadCoverage = Math.min(
      BENCHMARK_HP.swarmPackSize,
      radiusCoverage * (1 + Math.min(2.4, (node.count - 1) * 0.6))
    );
    const activeZones = node.count * contact * parentProcScale * cyclesPerSec * node.zoneDuration;
    if (activeZones > 0) {
      napalmSwarmDpsEntries.push({
        dps: node.damage * node.zoneDpsMult,
        expectedCoveredCats: spreadCoverage,
        activeZones,
      });
    }
  }

  for (const trig of node.triggers) {
    let procCount = 0;

    if (trig.event === 'onHit') {
      // On-Hit triggers on every direct/pierced impact (never from shrapnel, arc jumps, or DoT ticks)
      procCount = contactedRounds * pierceTargets;
    } else if (trig.event === 'onTimer') {
      // 0.45s Fuse triggers once per parent projectile in flight
      procCount = node.count;
    } else if (trig.event === 'onKill') {
      // Expected kills generated by this parent volley across average Wave 3-4 enemies
      const expectedKills = Math.min(
        contactedRounds * pierceTargets,
        damage / BENCHMARK_HP.swarmAvgEnemy
      );
      procCount = expectedKills;
    }

    if (procCount > 0) {
      const child = evaluateNodeSwarm(
        trig.payload,
        cyclesPerSec,
        parentProcScale * procCount
      );
      damage += procCount * child.damagePerCast;
      projectiles += procCount * child.projectilesPerCast;
      napalmSwarmDpsEntries.push(...child.napalmSwarmDpsEntries);
    }
  }

  return {
    damagePerCast: damage,
    projectilesPerCast: projectiles,
    napalmSwarmDpsEntries,
  };
}

/**
 * Evaluates dampened Napalm Fire Zone overlap on a single target (boss).
 * Mirrors engine.ts: top1 + top2 * 0.30 + top3 * 0.15, strictly capped at top1 * 1.45.
 */
function computeDampenedSingleTargetNapalmDps(
  entries: Array<{ dps: number; activeZones: number }>
): number {
  if (entries.length === 0) return 0;

  // Expand fractional active zones into sorted zone instances (top 3 strongest overlapping zones)
  const sorted = entries.slice().sort((a, b) => b.dps - a.dps);
  const top1Dps = sorted[0].dps;
  let totalZones = 0;
  const slots: number[] = [];

  for (const e of sorted) {
    totalZones += e.activeZones;
    const whole = Math.min(3, Math.floor(e.activeZones));
    for (let i = 0; i < whole && slots.length < 3; i += 1) {
      slots.push(e.dps);
    }
    const frac = e.activeZones - Math.floor(e.activeZones);
    if (frac > 0.01 && slots.length < 3) {
      slots.push(e.dps * frac);
    }
    if (slots.length >= 3) break;
  }

  if (totalZones <= 0 || slots.length === 0) return 0;
  const z1 = slots[0] ?? 0;
  const z2 = slots[1] ?? 0;
  const z3 = slots[2] ?? 0;
  const rawOverlap = z1 + z2 * 0.3 + z3 * 0.15;
  // Strictly enforce engine.ts 1.45x top-zone cap regardless of multicast/fire rate
  return Math.min(top1Dps * NAPALM_OVERLAP_CAP, rawOverlap);
}

/**
 * Evaluates Napalm Fire Zone DPS across a 5-cat swarm formation.
 * Multiple lanes benefit from wider coverage, while each individual cat is still
 * subject to the 1.45x overlap cap so swarm clear scales strongly without breaking.
 */
function computeSwarmNapalmDps(
  entries: Array<{ dps: number; expectedCoveredCats: number; activeZones: number }>
): number {
  if (entries.length === 0) return 0;
  const sorted = entries.slice().sort((a, b) => b.dps - a.dps);
  const topDps = sorted[0].dps;
  const maxCats = Math.min(
    BENCHMARK_HP.swarmPackSize,
    sorted.reduce((mx, e) => Math.max(mx, e.expectedCoveredCats), 0)
  );
  const totalZones = sorted.reduce((sum, e) => sum + e.activeZones, 0);
  // Average zones overlapping per covered cat
  const zonesPerCat = totalZones / Math.max(1, maxCats);
  const perCatOverlapMult =
    zonesPerCat <= 1
      ? Math.min(1, zonesPerCat)
      : Math.min(NAPALM_OVERLAP_CAP, 1 + Math.min(1, zonesPerCat - 1) * 0.3 + Math.max(0, Math.min(1, zonesPerCat - 2)) * 0.15);
  // Swarm enemies patrol through lingering lane fire zones (~88% dwell efficiency)
  return topDps * perCatOverlapMult * maxCats * 0.88;
}

/**
 * Calibrated DPS thresholds per slot bracket so early 3-slot combos and endgame
 * 8-slot Legendary builds are each graded accurately against their intended game stage.
 *
 * Reference Boss HP (Wave 5 Baron von Whiskers): 1,814 HP (Lv 7)
 *   - 3-slot Standard A-tier (~115-165 ST DPS) -> ~11-16s boss TTK
 *   - 4-5-slot Mid A-tier (~210-340 ST DPS)    -> ~5.3-8.6s boss TTK
 *   - 6-8-slot Endgame A-tier (~520-950 DPS)   -> scales into Endless Escalation
 */
const TIER_THRESHOLDS: Record<
  SlotBracket,
  {
    single: { sPlus: number; s: number; a: number; b: number; c: number };
    swarm: { sPlus: number; s: number; a: number; b: number; c: number };
  }
> = {
  '3-slot': {
    single: { sPlus: 240, s: 165, a: 115, b: 80, c: 55 },
    swarm: { sPlus: 460, s: 310, a: 210, b: 140, c: 90 },
  },
  '4-5-slot': {
    single: { sPlus: 520, s: 340, a: 210, b: 135, c: 85 },
    swarm: { sPlus: 1200, s: 760, a: 450, b: 270, c: 160 },
  },
  '6-8-slot': {
    single: { sPlus: 1600, s: 950, a: 520, b: 300, c: 170 },
    swarm: { sPlus: 4200, s: 2400, a: 1250, b: 680, c: 360 },
  },
};

function gradeDps(
  dps: number,
  bands: { sPlus: number; s: number; a: number; b: number; c: number }
): PowerTier {
  if (dps >= bands.sPlus) return 'S+';
  if (dps >= bands.s) return 'S';
  if (dps >= bands.a) return 'A';
  if (dps >= bands.b) return 'B';
  if (dps >= bands.c) return 'C';
  return 'D';
}

const TIER_RANK: Record<PowerTier, number> = {
  'S+': 6,
  S: 5,
  A: 4,
  B: 3,
  C: 2,
  D: 1,
};

export function evaluateCastPlan(
  plan: CastPlan,
  weapon: WeaponItem
): ComboMetrics {
  const blockCount = Math.max(1, plan.blocks.length);
  const fullCycleDuration = Math.max(
    0.05,
    plan.totalCycleDuration > 0 ? plan.totalCycleDuration : plan.fireInterval * blockCount
  );
  const cyclesPerSec = 1 / fullCycleDuration;

  let stDamagePerCycle = 0;
  let stProjPerCycle = 0;
  let maxSingleIgniteDps = 0;
  const allSingleNapalmZones: Array<{ dps: number; activeZones: number }> = [];

  let swarmDamagePerCycle = 0;
  let swarmProjPerCycle = 0;
  const allSwarmNapalmZones: SwarmEval['napalmSwarmDpsEntries'] = [];

  for (const blk of plan.blocks) {
    const st = evaluateNodeSingleTarget(blk, cyclesPerSec, 1);
    stDamagePerCycle += st.damagePerCast;
    stProjPerCycle += st.projectilesPerCast;
    if (st.maxIgniteDps > maxSingleIgniteDps) {
      maxSingleIgniteDps = st.maxIgniteDps;
    }
    allSingleNapalmZones.push(...st.napalmZoneDpsEntries);

    const sw = evaluateNodeSwarm(blk, cyclesPerSec, 1);
    swarmDamagePerCycle += sw.damagePerCast;
    swarmProjPerCycle += sw.projectilesPerCast;
    allSwarmNapalmZones.push(...sw.napalmSwarmDpsEntries);
  }

  const singleNapalmDps = computeDampenedSingleTargetNapalmDps(allSingleNapalmZones);
  const swarmNapalmDps = computeSwarmNapalmDps(allSwarmNapalmZones);

  const singleTargetDps = Math.round(
    stDamagePerCycle * cyclesPerSec + maxSingleIgniteDps + singleNapalmDps
  );
  const swarmDps = Math.round(swarmDamagePerCycle * cyclesPerSec + swarmNapalmDps);
  const projectilesPerSec = Math.round(
    Math.max(stProjPerCycle, swarmProjPerCycle) * cyclesPerSec
  );

  // Count actively used vs unused slots
  const unusedSlotCount = Object.values(plan.unusedSlots).filter(Boolean).length;
  const occupiedIndices = new Set<number>();
  for (const blk of plan.blocks) {
    const collect = (n: CastNode) => {
      for (const s of n.slotIndices) occupiedIndices.add(s);
      for (const t of n.triggers) {
        occupiedIndices.add(t.slotIndex);
        collect(t.payload);
      }
    };
    collect(blk);
  }
  const usedSlots = Math.max(1, occupiedIndices.size);

  const bracket = getSlotBracket(weapon.totalSlots);
  const thresholds = TIER_THRESHOLDS[bracket];
  const singleTier = gradeDps(singleTargetDps, thresholds.single);
  const swarmTier = gradeDps(swarmDps, thresholds.swarm);
  const overallTier =
    TIER_RANK[singleTier] >= TIER_RANK[swarmTier] ? singleTier : swarmTier;

  // Determine natural build role based on normalized ratio against bracket A-tier baselines
  const stNorm = singleTargetDps / thresholds.single.a;
  const swNorm = swarmDps / thresholds.swarm.a;
  let primaryRole: ComboMetrics['primaryRole'] = 'Balanced';
  if (swNorm > stNorm * 1.28) primaryRole = 'Swarm Clear';
  else if (stNorm > swNorm * 1.22) primaryRole = 'Boss / Single';

  const overchargeRisk: ComboMetrics['overchargeRisk'] =
    projectilesPerSec >= 350
      ? 'High (Saturates)'
      : projectilesPerSec >= 120
        ? 'Moderate'
        : 'None';

  return {
    weaponName: weapon.name,
    totalSlots: weapon.totalSlots,
    usedSlots,
    unusedSlotCount,
    slotBracket: bracket,
    fireInterval: plan.fireInterval,
    cyclesPerSec: Number(cyclesPerSec.toFixed(2)),
    projectilesPerSec,
    overchargeRisk,
    singleTargetDps,
    swarmDps,
    bossTtkSec: Number(
      (BENCHMARK_HP.wave5Boss / Math.max(1, singleTargetDps)).toFixed(1)
    ),
    wave1TabbyTtkSec: Number(
      (BENCHMARK_HP.wave1Tabby / Math.max(1, singleTargetDps)).toFixed(2)
    ),
    wave3CalicoTtkSec: Number(
      (BENCHMARK_HP.wave3Calico / Math.max(1, singleTargetDps)).toFixed(2)
    ),
    slotEfficiencySingle: Math.round(singleTargetDps / usedSlots),
    slotEfficiencySwarm: Math.round(swarmDps / usedSlots),
    singleTier,
    swarmTier,
    overallTier,
    primaryRole,
    maxDepth: plan.maxDepth,
    summaryLines: plan.summaryLines,
    warnings: plan.warnings,
  };
}
