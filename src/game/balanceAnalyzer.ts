import { getCanonicalEnemyHp } from './progression';
import { CastNode, CastPlan, WeaponItem } from './types';

export type PowerTier = 'S+' | 'S' | 'A' | 'B' | 'C' | 'D';
export type SlotBracket = '3-slot' | '4-5-slot' | '6-8-slot';

/**
 * Canonical enemy HP benchmarks derived directly from progression.ts Enemy Level scaling:
 *   - Wave 1 Tabby Scout (Lv 1): 46 HP
 *   - Wave 3 Calico Bomber (Lv 3): 152 HP
 *   - Avg Wave 3-4 Swarm enemy (Lv 3-4): ~118 HP (5-cat formation)
 *   - Wave 5 Baron von Whiskers (Lv 7 Boss): 1,814 HP
 *   - Wave 10 Dreadnought Mk.2 (Lv 12 Boss): 4,904 HP
 */
export const BENCHMARK_HP = {
  wave1Tabby: getCanonicalEnemyHp('tabby_scout', 1, false),
  wave3Calico: getCanonicalEnemyHp('calico_bomber', 3, false),
  swarmAvgEnemy: Math.round(
    (getCanonicalEnemyHp('tabby_scout', 3, false) +
      getCanonicalEnemyHp('calico_bomber', 3, false) +
      getCanonicalEnemyHp('siamese_sniper', 4, false)) /
      3
  ),
  swarmPackSize: 5,
  wave5Boss: getCanonicalEnemyHp('boss_zeppelin', 7, false),
  wave10Boss: getCanonicalEnemyHp('boss_zeppelin', 12, false),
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

function evaluateNodeSingleTarget(node: CastNode): {
  damagePerCast: number;
  projectilesPerCast: number;
} {
  const contact = getSingleTargetContactFactor(node);
  const directHits = node.count * contact;
  // Against 1 single boss target: pierce & splash do not hit extra enemies
  let damage = directHits * node.damage;
  let projectiles = node.count;

  for (const trig of node.triggers) {
    const child = evaluateNodeSingleTarget(trig.payload);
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

    damage += procCount * child.damagePerCast;
    projectiles += procCount * child.projectilesPerCast;
  }

  return { damagePerCast: damage, projectilesPerCast: projectiles };
}

function evaluateNodeSwarm(node: CastNode): {
  damagePerCast: number;
  projectilesPerCast: number;
} {
  const contact = getSwarmContactFactor(node);
  const contactedRounds = node.count * contact;

  // Pierce hits additional lined-up cats inside a 5-cat formation
  const pierceTargets = Math.min(
    BENCHMARK_HP.swarmPackSize,
    1 + node.pierce * 0.55
  );
  // Splash hits nearby neighbors at 55% splash damage (mirrors engine.ts line 1515)
  const splashExtraTargets =
    node.explosionRadius > 0
      ? Math.min(3.0, (node.explosionRadius / 45) * 1.35)
      : 0;
  const splashMult = 1 + splashExtraTargets * 0.55;

  const damagePerContactedRound = node.damage * pierceTargets * splashMult;
  let damage = contactedRounds * damagePerContactedRound;
  let projectiles = node.count;

  for (const trig of node.triggers) {
    const child = evaluateNodeSwarm(trig.payload);
    let procCount = 0;

    if (trig.event === 'onHit') {
      // On-Hit triggers on every enemy impact (including pierced targets!)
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

    damage += procCount * child.damagePerCast;
    projectiles += procCount * child.projectilesPerCast;
  }

  return { damagePerCast: damage, projectilesPerCast: projectiles };
}

/**
 * Calibrated DPS thresholds per slot bracket so early 3-slot combos and endgame
 * 8-slot Legendary builds are each graded accurately against their intended game stage.
 *
 * Reference Boss HP (Wave 5 Baron von Whiskers): 1,450 HP
 *   - 3-slot Standard A-tier (~95-145 ST DPS) -> ~10-15s boss TTK
 *   - 4-5-slot Mid A-tier (~180-320 ST DPS)   -> ~4.5-8s boss TTK
 *   - 6-8-slot Endgame A-tier (~380-750 DPS)  -> scales into Endless Escalation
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
  const fullCycleDuration = plan.fireInterval * blockCount;
  const cyclesPerSec = 1 / Math.max(0.05, fullCycleDuration);

  let stDamagePerCycle = 0;
  let stProjPerCycle = 0;
  let swarmDamagePerCycle = 0;
  let swarmProjPerCycle = 0;

  for (const blk of plan.blocks) {
    const st = evaluateNodeSingleTarget(blk);
    stDamagePerCycle += st.damagePerCast;
    stProjPerCycle += st.projectilesPerCast;

    const sw = evaluateNodeSwarm(blk);
    swarmDamagePerCycle += sw.damagePerCast;
    swarmProjPerCycle += sw.projectilesPerCast;
  }

  const singleTargetDps = Math.round(stDamagePerCycle * cyclesPerSec);
  const swarmDps = Math.round(swarmDamagePerCycle * cyclesPerSec);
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
