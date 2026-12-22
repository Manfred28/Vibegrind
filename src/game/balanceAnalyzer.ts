import {
  ENEMY_ARMOR_BROKEN_DURATION,
  ENEMY_ARMOR_BROKEN_VULN,
  ENEMY_ARMOR_INTACT_DR,
  getCanonicalEnemyHp,
  getStageAreaLevel,
} from './progression';
import { MAX_ACTIVE_MINES } from './engineState';
import balanceCalibration from './balanceCalibration.generated.json';
import { CastNode, CastPlan, CompiledDefenseProfile, WeaponItem } from './types';

/**
 * Generated live-to-static parity calibration (docs/decisions/0011-ordnance-niche-rules-and-schematics.md).
 * Regenerate via `npm run scenario-audit -- --write-calibration`.
 */
export const BALANCE_CALIBRATION = balanceCalibration;

export type PowerTier = 'S+' | 'S' | 'A' | 'B' | 'C' | 'D';
export type SlotBracket = '3-slot' | '4-5-slot' | '6-8-slot' | '9-10-slot';

/**
 * Canonical enemy HP benchmarks derived directly from progression.ts 10-levels-per-Act scaling:
 *   - Stage 1-1 Campaign (Lv 1): Tabby Scout 74 HP · Siamese Sniper 104 HP · Calico Bomber 158 HP
 *   - Stage 1-4 / Wave 5 Boss — Baron von Whiskers (Lv 10): ~3,775 HP
 *   - Stage 2-4 / Wave 10 Boss (Lv 20): ~8,871 HP
 *   - Stage 5-4 / Wave 25 Boss (Lv 50): ~115,127 HP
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
  wave5Boss: getCanonicalEnemyHp('boss_zeppelin', 10, false),
  wave10Boss: getCanonicalEnemyHp('boss_zeppelin', 20, false),
  lv5Boss: getCanonicalEnemyHp('boss_zeppelin', 50, false),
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
  if (totalSlots <= 8) return '6-8-slot';
  return '9-10-slot';
}

function getSingleTargetContactFactor(node: CastNode): number {
  const cal = BALANCE_CALIBRATION.multicastContact;
  let factor: number;
  if (node.count <= 1 || node.pattern === 'single') {
    factor = cal.single ?? 1.0;
  } else if (node.pattern === 'ring') {
    // 360° nova hits only a slice of its ring against a single boss unless homing curves rounds back
    factor = cal.ring ?? 0.28;
  } else if (node.pattern === 'wingtip') {
    if (node.wingtipConvergeDeg > 0) {
      // Twin converging wingtip pylons cross at mid-range for stronger baseline boss contact than a diverging fan
      const baseWing = Math.min(0.93, cal.wingtip ?? 0.93);
      factor = node.count <= 3 ? baseWing : Math.max(0.75, baseWing - 0.08);
    } else {
      // Stacked Wingtip + Multicast disables convergence and widens spread (+10°)
      factor = node.spreadDeg <= 12 ? 0.84 : node.spreadDeg <= 22 ? 0.72 : 0.62;
    }
  } else if (node.rippleStaggerSec > 0 && node.count >= 2) {
    // Ripple-Feed Twin fires sequentially straight down the aim line (zero auto-tracking)
    factor = 0.96;
  } else if (node.count <= 3) {
    const baseFan = Math.max(0.81, Math.min(0.85, (cal.fan ?? 0.82) * 1.24));
    factor = node.spreadDeg <= 10 ? 0.94 : node.spreadDeg > 28 ? Math.max(0.66, baseFan - 0.1) : baseFan;
  } else {
    factor = node.spreadDeg <= 12 ? 0.86 : 0.6;
  }

  // Sniper Choke compresses fan spreads cleanly onto a single boss (never collapses 360° ring)
  if (node.pattern !== 'ring' && node.count > 1 && node.spreadMult > 0 && node.spreadMult < 0.88) {
    const chokeLift = 1 - node.spreadMult;
    factor = factor + (0.96 - factor) * chokeLift;
  }

  // Instant hitscan beam & sky-dropped siren maintain high single-target accuracy
  if (node.projectileType === 'beam' && node.count <= 1) {
    factor = Math.max(factor, 0.96);
  } else if (node.projectileType === 'siren') {
    if (node.count <= 1) {
      factor = Math.max(factor, 0.94);
    } else {
      const effectiveDrops = Math.min(6, node.count);
      const spreadR =
        node.pattern === 'wingtip' && node.wingtipSpanPx > 0
          ? Math.max(24, node.wingtipSpanPx * 1.15) * Math.max(0.55, node.spreadMult || 1)
          : Math.min(86, 36 + effectiveDrops * 9) * Math.max(0.45, node.spreadMult || 1);
      const blastR = Math.max(54, node.explosionRadius || 82);
      const ringOverlap = Math.max(
        0.68,
        Math.min(0.92, 0.96 - Math.max(0, spreadR - blastR * 0.55) / (blastR * 1.65))
      );
      factor = Math.max(factor, ringOverlap);
    }
  }

  if (node.homing > 0) {
    const turnRad = node.homingMaxTurnRad > 0 ? node.homingMaxTurnRad : node.homing * 0.25;
    const homingLift = Math.min(1, turnRad / (Math.PI * 0.5));
    factor = factor + (0.94 - factor) * homingLift * 0.85;
  } else if (node.bounces > 0 && node.pattern === 'ring') {
    factor = Math.min(0.52, factor + 0.07 * Math.min(2, node.bounces));
  }

  return Math.max(0.15, Math.min(1.0, factor));
}

/**
 * Share of bouncing Pulse Relay carriers still flying after their first contact. A ricochet only
 * lengthens the flight of rounds that miss or pierce; one that is spent on a target never pulses.
 * Measured on whole-frame live simulation, see docs/decisions/0017-pulse-relay-rating-and-fork-ratings.md
 */
function getBouncingPulseShare(node: CastNode, contact: number, isPack: boolean): number {
  if (node.returnApexSec > 0 || node.bounces <= 0) return 1;
  const spentPerContact = isPack ? [1, 0.75, 0.1] : [1, 0.25, 0];
  return Math.max(0.08, 1 - contact * spentPerContact[Math.min(2, Math.floor(node.pierce))]);
}

function getSwarmContactFactor(node: CastNode): number {
  let factor: number;
  if (node.count <= 1 || node.pattern === 'single') {
    factor = 1.0;
  } else if (node.pattern === 'ring') {
    factor = 0.76;
  } else if (node.pattern === 'wingtip') {
    factor = 0.9;
  } else {
    factor = 0.92;
  }

  if (node.homing > 0) {
    const turnRad = node.homingMaxTurnRad > 0 ? node.homingMaxTurnRad : node.homing * 0.25;
    const homingLift = Math.min(1, turnRad / (Math.PI * 0.45));
    factor = Math.min(0.98, factor + 0.14 * homingLift);
  }
  if (node.bounces > 0) {
    factor = Math.min(0.98, factor + 0.06 * Math.min(2, node.bounces));
  }

  return Math.max(0.25, Math.min(1.0, factor));
}

/** Mirrors engine.ts Napalm/Vortex top-3 overlapping zone cap: min(top1 * 1.45, top1 + top2 * 0.30 + top3 * 0.15) */
export const NAPALM_OVERLAP_CAP = 1.45;
// See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
/** Mirrors ordnanceCombat.ts Magneto-Snare single-target Boss overlap cap (swarms keep 1.45×). */
export const VORTEX_BOSS_OVERLAP_CAP = 1.15;

interface SingleTargetEval {
  damagePerCast: number;
  projectilesPerCast: number;
  /** Highest non-stacking Ignite DPS produced by this node or its triggered children */
  maxIgniteDps: number;
  /** Highest Corrosive Acid DoT DPS produced by this node or its triggered children */
  maxCorrosiveDps: number;
  /** Highest Scorched thermal amplification applied by this node or children */
  maxScorchedBonus: number;
  /** Highest Sunder universal amplification applied by this node or children */
  maxSunderBonus: number;
  /** Highest Corroded universal vulnerability bonus (up to +15% at 5 stacks) */
  maxCorrodedBonus: number;
  /** Overlapping Napalm fire zone DPS contributions on a single boss target */
  napalmZoneDpsEntries: Array<{ dps: number; activeZones: number }>;
  /** Overlapping Magneto-Snare vortex DPS contributions on a single boss target (with Boss Crush Pulse) */
  vortexZoneDpsEntries: Array<{ dps: number; activeZones: number }>;
}

interface SwarmEval {
  damagePerCast: number;
  projectilesPerCast: number;
  maxScorchedBonus: number;
  maxSunderBonus: number;
  maxCorrodedBonus: number;
  /** Active Napalm zone entries across a 5-cat swarm formation */
  napalmSwarmDpsEntries: Array<{ dps: number; expectedCoveredCats: number; activeZones: number }>;
  /** Active Magneto-Snare vortex entries across a 5-cat swarm formation */
  vortexSwarmDpsEntries: Array<{ dps: number; expectedCoveredCats: number; activeZones: number }>;
}

/**
 * Fraction of Sky-Mines released *away from the target* (Pulse Relay, wall bounces) that land a
 * blast live. They need to arm while the target keeps moving, and the engine force-detonates the
 * oldest mine past MAX_ACTIVE_MINES, so a fast remote spawner mostly wastes them. Mines spawned by
 * a contact trigger (On Hit / Crit / Expire) go off on the target and are not affected.
 * Calibrated in the live engine: docs/decisions/0014-live-calibrated-ratings-and-snare-pacing.md
 */
const REMOTE_MINE_LAND_RATE = 0.45;
const REMOTE_MINE_LAND_RATE_HOMING = 0.7;

function getMineCapThroughput(minesPerSec: number): number {
  return Math.min(1, MAX_ACTIVE_MINES / Math.max(1, minesPerSec));
}

function getPulseMineLandRate(payload: CastNode, minesPerSec: number): number {
  if (payload.mineTriggerRadius <= 0) return 1;
  return (
    (payload.homing > 0 ? REMOTE_MINE_LAND_RATE_HOMING : REMOTE_MINE_LAND_RATE) *
    getMineCapThroughput(minesPerSec)
  );
}

/** Share of ring-thrown lingering zones close enough to the target for their pulses to matter. */
const RING_ZONE_PULSE_REACH = 0.45;
/** Burn uptime left when the only fire is a lingering zone scattered by a 360° ring volley. */
const RING_ZONE_BURN_UPTIME = 0.4;

/** True when the node ignites its target reliably, not just with zones flung out by a 360° ring. */
function nodeHasReliableBurnSource(node: CastNode): boolean {
  if (node.igniteDuration > 0 || node.scorchedDuration > 0) return true;
  if (node.zoneDuration > 0 && node.pattern !== 'ring') return true;
  return node.triggers.some((trig) => nodeHasReliableBurnSource(trig.payload));
}

function nodeHasBurnSource(node: CastNode): boolean {
  if (node.igniteDuration > 0 || node.scorchedDuration > 0 || node.zoneDuration > 0) {
    return true;
  }
  for (const trig of node.triggers) {
    if (nodeHasBurnSource(trig.payload)) return true;
  }
  return false;
}

function chainHasBurnSource(plan: CastPlan): boolean {
  return plan.blocks.some((blk) => nodeHasBurnSource(blk));
}

function nodeHasSunderSource(node: CastNode): boolean {
  if (node.sunderDuration > 0 && node.sunderBonusMult > 0) return true;
  for (const trig of node.triggers) {
    if (nodeHasSunderSource(trig.payload)) return true;
  }
  return false;
}

function chainHasSunderSource(plan: CastPlan): boolean {
  return plan.blocks.some((blk) => nodeHasSunderSource(blk));
}

function nodeHasRimeSource(node: CastNode): boolean {
  if (
    node.rimeStacksOnHit > 0 ||
    node.projectileType === 'hoarfrost' ||
    node.projectileType === 'cryo_spire' ||
    node.projectileType === 'glacial_pincer'
  ) {
    return true;
  }
  for (const trig of node.triggers) {
    if (nodeHasRimeSource(trig.payload)) return true;
  }
  return false;
}

function chainHasRimeSource(plan: CastPlan): boolean {
  return plan.blocks.some((blk) => nodeHasRimeSource(blk));
}

function nodeHasCorrosiveSource(node: CastNode): boolean {
  if (
    node.corrosiveStacksOnHit > 0 ||
    node.projectileType === 'vitriol' ||
    node.projectileType === 'caustic_bellows' ||
    node.projectileType === 'blight_wasp'
  ) {
    return true;
  }
  for (const trig of node.triggers) {
    if (nodeHasCorrosiveSource(trig.payload)) return true;
  }
  return false;
}

function chainHasCorrosiveSource(plan: CastPlan): boolean {
  return plan.blocks.some((blk) => nodeHasCorrosiveSource(blk));
}

function nodeHasCritSource(node: CastNode): boolean {
  if (node.critChance > 0) return true;
  for (const trig of node.triggers) {
    if (nodeHasCritSource(trig.payload)) return true;
  }
  return false;
}

function nodeHasFractureSource(node: CastNode): boolean {
  if (node.fractureDuration > 0 && node.fractureBonusMult > 0) return true;
  for (const trig of node.triggers) {
    if (nodeHasFractureSource(trig.payload)) return true;
  }
  return false;
}

function chainHasFractureSource(plan: CastPlan): boolean {
  return plan.blocks.some((blk) => nodeHasFractureSource(blk));
}

function getMaxFractureBonus(node: CastNode): number {
  let maxVal = node.fractureDuration > 0 ? node.fractureBonusMult : 0;
  for (const trig of node.triggers) {
    maxVal = Math.max(maxVal, getMaxFractureBonus(trig.payload));
  }
  return maxVal;
}

function nodeHasChargeSource(node: CastNode): boolean {
  if (
    node.chargeOnHit > 0 ||
    node.projectileType === 'arc' ||
    node.projectileType === 'ball_lightning'
  ) {
    return true;
  }
  for (const trig of node.triggers) {
    if (nodeHasChargeSource(trig.payload)) return true;
  }
  return false;
}

function chainHasChargeSource(plan: CastPlan): boolean {
  return plan.blocks.some((blk) => nodeHasChargeSource(blk));
}

interface ExperimentalEvalContext {
  hasBurnSource: boolean;
  /** 1 for dependable burns; lower when the only fire is ring-scattered zones. */
  burnReliability?: number;
  hasSunderSource: boolean;
  hasFractureSource?: boolean;
  hasRimeSource?: boolean;
  hasCorrosiveSource?: boolean;
  hasChargeSource?: boolean;
  hasCritShatter?: boolean;
  overchargeBonus?: number;
}

function getDirectHitSignatureMult(
  node: CastNode,
  isSingleTarget: boolean,
  ctx: ExperimentalEvalContext
): number {
  let mult = 1.0;

  // 1 & 2. Precision Deadeye Crit + Anchor Brace (stillness conditional damage)
  const stillness = isSingleTarget ? 0.42 : 0.35;
  const anchorDmgAdd = node.anchorDamageBonus > 0 ? node.anchorDamageBonus * stillness : 0;

  if (node.critChance > 0 && node.critMult > 1) {
    mult *= 1 + Math.min(0.95, node.critChance) * (node.critMult - 1);
  }
  if (anchorDmgAdd > 0) {
    mult *= 1 + anchorDmgAdd;
  }

  // 3. Delayed Afterburner (~88% of hits connect post-ignition at +damageBonus; ~12% pre-ignition at 0.85x)
  if (node.afterburnerDelay > 0 && node.afterburnerDamageBonus > 0) {
    mult *= 0.88 * (1 + node.afterburnerDamageBonus) + 0.12 * 0.85;
  }

  // 4. Incendiary Flare / Thermite Jacket / Thermal Overpressure: bonus vs Burning / Scorched targets.
  if (node.burningBonusMult > 0 && ctx.hasBurnSource) {
    const uptime = (isSingleTarget ? 0.85 : 0.55) * (ctx.burnReliability ?? 1);
    mult *= 1 + node.burningBonusMult * uptime;
  }

  // 5. Concussive Rivet: bonus vs Sundered, Armor-Broken, or Staggered targets
  if (node.concussiveVulnBonus > 0) {
    const vulnUptime = ctx.hasSunderSource
      ? isSingleTarget
        ? 0.82
        : 0.48
      : isSingleTarget
        ? 0.14
        : 0.06;
    mult *= 1 + node.concussiveVulnBonus * vulnUptime;
  }

  // 6. Arc Spark: Static Overload (+15% direct damage vs lone target with no chain neighbor)
  if (isSingleTarget && node.loneBonusMult > 0) {
    mult *= 1 + node.loneBonusMult;
  }

  // 7. Mythic Resonant Relay: +16% triggered payload dmg vs Burning, Sundered, Rimed, Corroded, or Fractured foes
  if (node.resonantStatusBonusMult > 0) {
    const hasPrimedStatus = Boolean(
      ctx.hasBurnSource ||
        ctx.hasSunderSource ||
        ctx.hasFractureSource ||
        ctx.hasRimeSource ||
        ctx.hasCorrosiveSource
    );
    const uptime = hasPrimedStatus ? (isSingleTarget ? 0.85 : 0.62) : isSingleTarget ? 0.12 : 0.08;
    mult *= 1 + node.resonantStatusBonusMult * uptime;
  }

  // 8. Corrosive Blight-Wasp bonus per Corroded stack (+14%/stack up to 5 stacks)
  if (node.waspCorrodedBonusPerStack > 0 && (ctx.hasCorrosiveSource || node.corrosiveStacksOnHit > 0)) {
    const avgStacks = isSingleTarget ? 3.2 : 2.1;
    mult *= 1 + node.waspCorrodedBonusPerStack * avgStacks;
  }

  // 9. Mythic Skewer Lance Tip: +14% damage per enemy pierced (cap +42%) in Swarm formations
  //    +16% damage vs Elites & Bosses (full uptime on Boss ST, ~20% elite share in Swarms)
  if (!isSingleTarget && node.pierceDamageRamp > 0 && node.pierce > 0) {
    const avgPriorPierces = Math.min(3, node.pierce * 0.5);
    const rampBonus = Math.min(node.pierceDamageRampMax, avgPriorPierces * node.pierceDamageRamp);
    mult *= 1 + rampBonus;
  }
  if (node.eliteBossBonusMult > 0) {
    const eliteBossUptime = isSingleTarget ? 1.0 : 0.2;
    mult *= 1 + node.eliteBossBonusMult * eliteBossUptime;
  }

  return mult;
}

function evaluateNodeSingleTarget(
  node: CastNode,
  cyclesPerSec: number,
  parentProcScale = 1,
  ctx: ExperimentalEvalContext = {
    hasBurnSource: false,
    hasSunderSource: false,
    hasRimeSource: false,
    hasCorrosiveSource: false,
    hasCritShatter: false,
  }
): SingleTargetEval {
  // Mirror ordnanceCombat.ts physical volley caps (beam <= 8, siren <= 6, blight_wasp <= 9) with Overcharge Compression
  const rawVolleyCount =
    node.projectileType === 'blight_wasp'
      ? node.count * Math.max(1, node.waspSwarmCount || 3)
      : node.count;
  const physicalCap =
    node.projectileType === 'beam'
      ? 8
      : node.projectileType === 'siren'
        ? 6
        : node.projectileType === 'blight_wasp'
          ? 9
          : rawVolleyCount;
  const effectiveCount = Math.min(rawVolleyCount, physicalCap);
  const compressionMult =
    rawVolleyCount > physicalCap
      ? (rawVolleyCount / physicalCap) * (1 + (ctx.overchargeBonus ?? 0.1))
      : 1;
  const effectiveDamage = node.damage * compressionMult;

  const contact =
    node.projectileType === 'blight_wasp'
      ? Math.max(0.92, getSingleTargetContactFactor(node))
      : node.projectileType === 'cryo_spire'
        ? 0.94
        : node.projectileType === 'glacial_pincer'
          ? Math.max(0.88, getSingleTargetContactFactor(node))
          : getSingleTargetContactFactor(node);
  const directHits = effectiveCount * contact;
  const sigMult = getDirectHitSignatureMult(node, true, ctx);

  // Base direct impact damage (Flak shrapnel skips directHitEnemyId in engine.ts so it does not double-hit a lone boss)
  let perHitDmg = effectiveDamage * sigMult;

  // 5. Sawtooth Disc: wall bounce clears hit-lock (subject to 0.22s re-hit ICD) & ramps damage per bounce
  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  if (node.bounceDamageRamp > 0 && node.bounces > 0) {
    const travelReach = Math.min(1.32, Math.max(0.55, (node.speed * node.lifetime) / 1020));
    const bounceRehitChance = Math.min(
      0.66,
      (0.24 + Math.min(3, node.bounces) * 0.055 + (node.homing > 0 ? 0.12 : 0)) * travelReach
    );
    const avgBounceMult = 1 + node.bounceDamageRamp * Math.min(node.maxBounceStacks || 2, 1.12);
    perHitDmg += node.damage * bounceRehitChance * avgBounceMult;
  }

  // 7. Gyro-Glaive: returning boomerang apex reverses back through the boss hitbox (+25% Return Cut)
  // Account for actual outbound reach (0.693 * speed * returnApexSec): wide unchoked low-speed fans lose uptime in live arenas.
  const glaiveReachPx = node.returnApexSec > 0 ? 0.693 * node.speed * node.returnApexSec : 0;
  const glaiveReachEff =
    node.returnApexSec > 0
      ? node.count > 1 && node.spreadDeg > 16 && node.homing <= 0 && glaiveReachPx < 305
        ? Math.max(0.52, glaiveReachPx / 330)
        : 1.0
      : 1.0;
  const glaiveReturnHits =
    node.returnApexSec > 0 ? (node.homing > 0 ? 0.94 : 0.85) * glaiveReachEff : 0;
  if (glaiveReturnHits > 0) {
    perHitDmg += node.damage * sigMult * glaiveReturnHits * (1 + node.returnDamageBonus);
  }

  // Splitting Fork: ±24° daughters mostly miss a lone boss unless Homing or Bounce brings them back
  // Proximity-detonating Sky-Mines explode on arm/proximity rather than forking on hit.
  if (node.forkCount > 0 && node.forkDamageMult > 0 && node.mineTriggerRadius <= 0) {
    const forkSingleRehit = node.homing > 0 ? 0.36 : node.bounces > 0 ? 0.14 : 0.04;
    perHitDmg += node.damage * sigMult * node.forkCount * node.forkDamageMult * forkSingleRehit;
  }

  // 10. Magma Mortar: 3 bouncing slag embers occasionally bank back into a lone boss (~7% rehit per ember)
  if (node.slagSplitCount > 0 && node.slagDamageMult > 0) {
    perHitDmg += node.damage * node.slagSplitCount * node.slagDamageMult * 0.07;
  }

  // 11. Soul-Shard Lance: homing bone-wisps spawned on Crit connect reliably against Boss (~85%)
  if (node.wispCount > 0 && node.wispDamageMult > 0 && node.critChance > 0) {
    perHitDmg +=
      node.damage *
      node.wispCount *
      node.wispDamageMult *
      Math.min(0.95, node.critChance) *
      0.85;
  }

  // 12. Experimental Cryo: Cryo-Spire Pylon (max 3 active; anchors at aim & pulses 3x 0.58x frost waves + expiry shatter nova)
  if (node.projectileType === 'cryo_spire') {
    const castsPerSec = Math.max(0.25, cyclesPerSec * parentProcScale * Math.max(1, effectiveCount));
    const maxSpires = 3;
    const avgLifeSec = Math.min(node.lifetime || 2.3, maxSpires / Math.max(0.3, castsPerSec));
    const pulseIv = Math.max(0.35, node.spirePulseInterval || 0.62);
    const pulses = Math.min(3, Math.max(1, Math.floor((avgLifeSec + 0.15) / pulseIv)));
    const spireTotalMult = pulses * 0.8 + (pulses >= 3 ? 0.78 : 0.48);
    perHitDmg = effectiveDamage * sigMult * spireTotalMult;
  }

  // 12b. Experimental Cryo: Glacial Pincers (twin sweeping 0.42x blades + 1.05x focal Clap + enhanced Shatter)
  if (node.projectileType === 'glacial_pincer') {
    const clapBonus = node.pincerClapBonusMult || 1.05;
    // Left + right sweeps (~1.05 combined boss contact) + focal clap (1.05x)
    perHitDmg = effectiveDamage * sigMult * (1.05 * 0.42 + clapBonus);
  }

  // 13. Experimental: Carbon-Arc Searchlight — wall-reflected beam segment can bank-hit boss at 0.55x
  if (node.projectileType === 'beam' && node.bounces > 0) {
    const bankChance = Math.min(0.68, node.bounces * 0.56);
    perHitDmg += effectiveDamage * sigMult * bankChance * 0.55;
  }

  // 14. Experimental: Clockwork Escort — excess orbitals beyond cap fling at target for 1.35x damage
  if (node.projectileType === 'orbital') {
    const orbitCap = Math.max(2, node.orbitMaxActive || 3);
    const castsPerSec = Math.max(0.3, cyclesPerSec * parentProcScale * Math.max(1, effectiveCount));
    const flingUptime = Math.max(0.35, Math.min(0.94, 1 - orbitCap / Math.max(orbitCap + 1, castsPerSec * 16)));
    perHitDmg = effectiveDamage * sigMult * (flingUptime * 1.35 * 0.88 + 0.12);
  }

  // 15. Experimental: Propwash Chaff Wave — chance-based bullet clearing amplifies damage per cleared shot
  if (
    node.projectileType === 'chaff' &&
    node.chaffClearCap > 0 &&
    node.chaffClearChance > 0 &&
    node.chaffDamagePerClear > 0
  ) {
    const avgCleared = Math.min(node.chaffClearCap, 2.2 * node.chaffClearChance);
    perHitDmg *= 1 + avgCleared * node.chaffDamagePerClear;
  }

  // 15b. Ball Lightning: slow drifting storm orb (cap 3 active, 1 orb/cast w/ multicast compression), zaps within 120px every 0.30s at 0.45x
  if (node.projectileType === 'ball_lightning') {
    const maxOrbs = Math.max(1, node.ballMaxActive || 3);
    const orbCastsPerSec = Math.max(0.2, cyclesPerSec * parentProcScale);
    const reaimBonus = node.bounces > 0 ? 1 + Math.min(2, node.bounces) * 0.25 : 1;
    const homingBonus = node.homing > 0 ? 1.18 : 1;
    const fullLifeSec = (node.lifetime || 3.0) * reaimBonus;
    const capLifeSec = maxOrbs / Math.max(0.2, orbCastsPerSec);
    // Saturate monotonically when casting faster than maxOrbs/lifetime so slower cadence never increases modeled DPS
    const activeRatio = Math.min(1, capLifeSec / fullLifeSec);
    const dwellInRangeSec = Math.max(0.25, 1.55 * reaimBonus * homingBonus * activeRatio);
    const zapInterval = Math.max(0.15, node.ballZapInterval || 0.3);
    const zapMult = node.ballZapDamageMult || 0.45;
    const expectedZaps = Math.max(0.8, dwellInRangeSec / zapInterval);
    const multicastFold =
      effectiveCount > 1
        ? Math.min(2.6, 1 + (effectiveCount - 1) * 0.55) / effectiveCount
        : 1;
    perHitDmg = effectiveDamage * sigMult * expectedZaps * zapMult * multicastFold;
  }

  // 16. Cryo Chill / Freeze / Shatter (Phase 1 §5.1):
  // Bosses NEVER freeze (they become Frostbound for -25% bullet rate) so lone bosses do NOT take Shatter bursts.
  const shatterRatePerHit = 0;

  // 17. Experimental Corrosive Hull Boil (at 5 stacks) & Alkahest Catalyst early Acid Boil (at 3+ stacks)
  if (node.corrosiveStacksOnHit > 0 || node.corrosiveBoilMult > 0) {
    const stacksPerHit = Math.max(0, node.corrosiveStacksOnHit);
    if (stacksPerHit > 0) {
      const hullBoilRate = Math.min(0.45, stacksPerHit / 5);
      perHitDmg += effectiveDamage * sigMult * 0.28 * hullBoilRate;
    }
    if (node.corrosiveBoilMult > 0 && (ctx.hasCorrosiveSource || stacksPerHit > 0)) {
      const earlyBoilRate = Math.min(0.75, Math.max(0.32, stacksPerHit / 3));
      perHitDmg += effectiveDamage * sigMult * node.corrosiveBoilMult * 0.55 * earlyBoilRate;
    }
  }

  let damage = directHits * glaiveReachEff * perHitDmg;
  let projectiles = effectiveCount;

  // 3. Incendiary Flare: non-stacking Ignite (highest burn DPS wins, refreshes duration)
  // Thermal Overpressure (burningBonusMult) amplifies Ignite DoT (+65% of burningBonus) and Fire Zones (+75%)
  const ovpDotMult = node.burningBonusMult > 0 ? 1 + node.burningBonusMult * 0.65 : 1;
  const ovpZoneMult = node.burningBonusMult > 0 ? 1 + node.burningBonusMult * 0.75 : 1;
  let maxIgniteDps =
    node.igniteDpsMult > 0 && directHits > 0
      ? effectiveDamage * node.igniteDpsMult * ovpDotMult
      : 0;
  // Corrosive Acid DoT (scales up to 5 stacks at 2.2x, accelerated & lifted by Alkahest Catalyst)
  const corrosiveSpeed = 1 + Math.max(0, node.corrosiveTickSpeedMult || 0);
  const alkahestPotency = node.corrosiveBoilMult > 0 ? 1 + Math.min(0.35, node.corrosiveBoilMult * 0.25) : 1;
  const corrDpsCoeff = Math.max(0.22, node.corrosiveDpsMult || 0.3);
  let maxCorrosiveDps =
    node.corrosiveStacksOnHit > 0 && directHits > 0
      ? effectiveDamage * corrDpsCoeff * 1.9 * corrosiveSpeed * alkahestPotency
      : 0;
  let maxScorchedBonus =
    node.scorchedDuration > 0 && directHits > 0
      ? node.scorchedBonusMult
      : 0;
  let maxSunderBonus =
    node.sunderDuration > 0 && directHits > 0
      ? node.sunderBonusMult
      : 0;
  // Universal Corroded vulnerability (+3%/stack, max +15% at 5 stacks; single-target averages ~4 stacks)
  let maxCorrodedBonus =
    node.corrosiveStacksOnHit > 0 && directHits > 0
      ? Math.min(0.15, Math.max(0.09, node.corrosiveStacksOnHit * 0.06))
      : 0;

  // 6. Napalm Canister: lingering fire zone (detonates on final impact or fuse; piercing canisters fly past a lone boss!)
  const pierceZoneEff =
    node.pierce > 0 ? (node.bounces > 0 || node.homing > 0 ? 0.22 : 0.14) : 1.0;
  const napalmZoneDpsEntries: Array<{ dps: number; activeZones: number }> = [];
  if (node.zoneRadius > 0 && node.zoneDpsMult > 0 && node.zoneDuration > 0) {
    const bossZoneHitRate = Math.min(1, contact + 0.12) * pierceZoneEff;
    const activeZones =
      effectiveCount * bossZoneHitRate * parentProcScale * cyclesPerSec * node.zoneDuration;
    if (activeZones > 0) {
      napalmZoneDpsEntries.push({
        dps: effectiveDamage * node.zoneDpsMult * ovpZoneMult * pierceZoneEff,
        activeZones,
      });
    }
  }

  // 9. Magneto-Snare: magnetic vortex shock zone (Bosses resist pull, take Crush Pulse; 1.15× boss overlap cap)
  const vortexZoneDpsEntries: Array<{ dps: number; activeZones: number }> = [];
  if (node.vortexRadius > 0 && node.vortexDpsMult > 0 && node.vortexDuration > 0) {
    const bossVortexHitRate = Math.min(1, contact + 0.15) * pierceZoneEff;
    const activeZones = Math.min(
      6,
      effectiveCount * bossVortexHitRate * parentProcScale * cyclesPerSec * node.vortexDuration
    );
    if (activeZones > 0) {
      vortexZoneDpsEntries.push({
        dps: effectiveDamage * node.vortexDpsMult * (1 + node.vortexBossBonusMult) * pierceZoneEff,
        activeZones,
      });
    }
  }

  const isDetonatingOrReturning =
    node.proximityRadius > 0 ||
    node.zoneRadius > 0 ||
    node.mineTriggerRadius > 0 ||
    node.vortexRadius > 0 ||
    node.slagSplitCount > 0 ||
    node.returnApexSec > 0 ||
    node.projectileType === 'siren' ||
    node.projectileType === 'cryo_spire' ||
    node.projectileType === 'glacial_pincer';
  const totalDirectEvents = directHits * glaiveReachEff * (1 + glaiveReturnHits);
  // Blight-Wasp Swarm: only the lead Alpha hornet of each 3-wasp pack carries child triggers (ordnanceCombat.ts)
  const waspSubCountSt =
    node.projectileType === 'blight_wasp' ? Math.max(1, node.waspSwarmCount || 3) : 1;
  const waspTriggerCountSt =
    node.projectileType === 'blight_wasp'
      ? Math.ceil(effectiveCount / waspSubCountSt)
      : effectiveCount;
  const waspTriggerScaleSt = waspTriggerCountSt / Math.max(1, effectiveCount);
  // Lingering AoE zones (Napalm FireZone / Magneto-Snare VortexZone) evaluate On-Hit & On-Crit
  // with a 0.22x proc coeff gated by a 0.45s per-zone ICD.
  // Magneto-Snare is hard-capped at 6 active vortices live, so high-cadence vortex spawning culls
  // older zones early and bounds each zone's effective trigger/pulse lifetime to `6 / spawnRate`.
  const vortexSpawnRateSt =
    node.vortexRadius > 0 && node.vortexDuration > 0
      ? Math.max(0.01, directHits * parentProcScale * cyclesPerSec)
      : 0;
  const zoneDurationSt =
    node.zoneRadius > 0 && node.zoneDuration > 0
      ? node.zoneDuration
      : node.vortexRadius > 0 && node.vortexDuration > 0
        ? Math.min(node.vortexDuration, 6 / vortexSpawnRateSt)
        : 0;
  const zoneIcdSt = Math.max(0.25, node.zoneTriggerIcdSec ?? 0.45);
  const zoneHitProcsSt =
    zoneDurationSt > 0
      ? directHits * pierceZoneEff * Math.min(2.6, (zoneDurationSt / zoneIcdSt) * 0.22 * 0.82)
      : 0;

  for (const trig of node.triggers) {
    let procCount = 0;
    const isTriggeredMine = trig.payload.mineTriggerRadius > 0;
    if (trig.event === 'onHit') {
      const mineArmEff = isTriggeredMine ? (trig.payload.homing > 0 ? 0.86 : 0.72) : 1.0;
      procCount = (totalDirectEvents * waspTriggerScaleSt + zoneHitProcsSt) * mineArmEff;
    } else if (trig.event === 'onCrit') {
      const mineArmEff = isTriggeredMine ? (trig.payload.homing > 0 ? 0.86 : 0.72) : 1.0;
      procCount =
        (totalDirectEvents * waspTriggerScaleSt + zoneHitProcsSt) *
        Math.max(0, Math.min(0.95, node.critChance)) *
        mineArmEff;
    } else if (trig.event === 'onTimer') {
      // Pulse Relay: pulses periodically mid-flight AND inside lingering AoE zones (up to maxPulses)
      const maxPulses = trig.maxPulses ?? 3;
      const pulseInterval = trig.pulseIntervalSec ?? trig.delay ?? 0.55;
      const zonePulseInterval = trig.zonePulseIntervalSec ?? 0.75;
      let expectedPulses: number;
      if (node.projectileType === 'beam') {
        // Carbon-Arc Searchlight emits exactly 1 midpoint Pulse Relay trigger per cast (ordnanceCombat.ts)
        expectedPulses = Math.min(maxPulses, 1);
      } else if (zoneDurationSt > 0) {
        // Deployed AoE zone pulses rhythmically toward nearest target
        expectedPulses = Math.min(maxPulses, Math.floor(zoneDurationSt / zonePulseInterval));
      } else {
        // Mid-flight projectile: only shots that stay alive >= pulseInterval emit mid-flight pulses
        const effectiveFlight =
          node.projectileType === 'orbital'
            ? Math.min(node.lifetime, (node.orbitMaxActive || 3) / Math.max(0.5, cyclesPerSec * Math.max(1, effectiveCount)))
            : node.projectileType === 'chaff'
              ? Math.min(node.lifetime * 0.72, 240 / Math.max(150, node.speed))
              : node.projectileType === 'cryo_spire'
                ? Math.min(node.lifetime || 2.3, 3 / Math.max(0.4, cyclesPerSec * Math.max(1, effectiveCount)))
                : node.projectileType === 'ball_lightning'
                  ? Math.min(node.lifetime || 3.2, (node.ballMaxActive || 3) / Math.max(0.3, cyclesPerSec * Math.max(1, effectiveCount)))
                  : node.returnApexSec > 0 || node.bounces > 0
                    ? node.lifetime * 0.82
                  : node.mineTriggerRadius > 0
                    ? Math.min(node.lifetime * 0.6, 220 / Math.max(120, node.speed))
                    : Math.min(
                        node.lifetime,
                        (285 + (node.pierce > 0 ? 160 : 0)) / Math.max(150, node.speed)
                      );
        expectedPulses =
          Math.min(maxPulses, Math.floor(effectiveFlight / Math.max(0.2, pulseInterval))) *
          getBouncingPulseShare(node, contact, false);
      }
      const align =
        zoneDurationSt > 0
          ? node.pattern === 'ring'
            ? RING_ZONE_PULSE_REACH
            : 0.94
          : node.pattern === 'ring'
            ? trig.payload.homing > 0
              ? Math.min(1, contact + 0.4)
              : Math.max(contact, 0.45)
            : 0.92;
      procCount = waspTriggerCountSt * expectedPulses * align;
      procCount *= getPulseMineLandRate(
        trig.payload,
        procCount * trig.payload.count * parentProcScale * cyclesPerSec
      );
    } else if (trig.event === 'onExpire') {
      // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
      // Detonating/returning projectiles always expire in-arena; straight 0-pierce rounds expire on impact.
      // Straight piercing rounds without bounces (e.g. Soul-Shard Lance) pierce a lone boss and exit the top wall!
      let baseExpiry: number;
      let align = 1.0;
      if (isDetonatingOrReturning) {
        baseExpiry = waspTriggerCountSt;
        if (node.pattern === 'ring') {
          align =
            trig.payload.homing > 0 ? Math.min(1, contact + 0.35) : Math.max(contact, 0.32);
        }
      } else if (node.pierce > 0) {
        const travelDist = node.speed * node.lifetime;
        if (node.bounces > 0) {
          baseExpiry = Math.min(node.count, waspTriggerCountSt) * 0.85;
          align = trig.payload.homing > 0 ? 0.78 : 0.5;
        } else if (travelDist <= 420) {
          baseExpiry =
            Math.min(node.count, waspTriggerCountSt) *
            Math.max(0.25, Math.min(0.92, 1 - (travelDist - 260) / 280));
          align = trig.payload.homing > 0 ? 0.82 : 0.58;
        } else {
          baseExpiry = directHits * waspTriggerScaleSt * 0.08;
          align = 0.5;
        }
      } else {
        baseExpiry = directHits * waspTriggerScaleSt;
      }
      procCount = baseExpiry * align;
    } else if (trig.event === 'onBounce') {
      // Triggers strictly on genuine wall ricochet (never on 0-bounce boomerang apex; capped at maxBounceTriggers).
      // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
      const cap = trig.maxBounceTriggers ?? 2;
      const travelDist = Math.max(0, node.speed * node.lifetime);
      const angleBonus =
        node.pattern === 'ring' ? 1.25 : node.count >= 2 || node.spreadDeg >= 12 ? 1.16 : 1.0;
      const reachBounces = Math.min(node.bounces, cap, Math.max(0.75, (travelDist * angleBonus) / 920));
      const bounceTriggers =
        node.bounces > 0
          ? node.pierce > 0
            ? reachBounces
            : Math.min(
                cap,
                Math.max(
                  0.2,
                  (1 - contact * 0.82) * reachBounces * 0.65 + 0.1 * Math.min(2, node.bounces / 2)
                )
              )
          : 0;
      const isWallMine = trig.payload.mineTriggerRadius > 0;
      let align = trig.payload.homing > 0 ? 0.94 : 0.84;
      if (node.pattern === 'ring') {
        align = trig.payload.homing > 0 ? 0.9 : 0.8;
      }
      if (isWallMine) {
        // Wall-spawned mines arm near the arena edge (far from center targets unless homing steers them inward)
        align *= trig.payload.homing > 0 ? 0.56 : 0.38;
      }
      procCount = Math.min(node.count, waspTriggerCountSt) * bounceTriggers * align;
    } else if (trig.event === 'onKill') {
      // Single-Target / Boss sustained DPS: On-Kill does not proc during the fight
      procCount = 0;
    } else if (trig.event === 'onShatter') {
      // Triggers strictly when this node shatters a Rimed target (5 stacks, Crit vs Rimed, or Glacial Pincer Clap)
      procCount = totalDirectEvents * waspTriggerScaleSt * shatterRatePerHit;
    }

    if (procCount > 0) {
      const child = evaluateNodeSingleTarget(
        trig.payload,
        cyclesPerSec,
        parentProcScale * procCount,
        ctx
      );
      damage += procCount * child.damagePerCast;
      projectiles += procCount * child.projectilesPerCast;
      if (child.maxIgniteDps > maxIgniteDps) {
        maxIgniteDps = child.maxIgniteDps;
      }
      if (child.maxCorrosiveDps > maxCorrosiveDps) {
        maxCorrosiveDps = child.maxCorrosiveDps;
      }
      if (child.maxScorchedBonus > maxScorchedBonus) {
        maxScorchedBonus = child.maxScorchedBonus;
      }
      if (child.maxSunderBonus > maxSunderBonus) {
        maxSunderBonus = child.maxSunderBonus;
      }
      if (child.maxCorrodedBonus > maxCorrodedBonus) {
        maxCorrodedBonus = child.maxCorrodedBonus;
      }
      napalmZoneDpsEntries.push(...child.napalmZoneDpsEntries);
      vortexZoneDpsEntries.push(...child.vortexZoneDpsEntries);
    }
  }

  return {
    damagePerCast: damage,
    projectilesPerCast: projectiles,
    maxIgniteDps,
    maxCorrosiveDps,
    maxScorchedBonus,
    maxSunderBonus,
    maxCorrodedBonus,
    napalmZoneDpsEntries,
    vortexZoneDpsEntries,
  };
}

function evaluateNodeSwarm(
  node: CastNode,
  cyclesPerSec: number,
  parentProcScale = 1,
  ctx: ExperimentalEvalContext = {
    hasBurnSource: false,
    hasSunderSource: false,
    hasRimeSource: false,
    hasCorrosiveSource: false,
    hasCritShatter: false,
  },
  swarmAvgEnemyHp: number = BENCHMARK_HP.swarmAvgEnemy
): SwarmEval {
  const rawVolleyCount =
    node.projectileType === 'blight_wasp'
      ? node.count * Math.max(1, node.waspSwarmCount || 3)
      : node.count;
  const physicalCap =
    node.projectileType === 'beam'
      ? 8
      : node.projectileType === 'siren'
        ? 6
        : node.projectileType === 'blight_wasp'
          ? 9
          : rawVolleyCount;
  const effectiveCount = Math.min(rawVolleyCount, physicalCap);
  const compressionMult =
    rawVolleyCount > physicalCap
      ? (rawVolleyCount / physicalCap) * (1 + (ctx.overchargeBonus ?? 0.1))
      : 1;
  const effectiveDamage = node.damage * compressionMult;

  const contact = getSwarmContactFactor(node);
  const contactedRounds = effectiveCount * contact;
  const sigMult = getDirectHitSignatureMult(node, false, ctx);

  // Pierce hits additional lined-up cats inside a 5-cat formation.
  // Special spatial geometry for experimental wide/instant archetypes:
  //  - beam: narrow vertical ray hits ~1.05 column cats + angled wall bounce sweeps
  //  - chaff: wide crescent sweeps ~2.0+ cats across lanes with pierce
  // See docs/decisions/0002-experimental-ordnance-and-maw-chassis-balance.md
  let pierceTargets: number;
  if (node.projectileType === 'beam') {
    const widthScale = Math.max(0.85, Math.min(1.45, (node.beamWidth || 15) / 15));
    const bounceCleave = Math.min(2, node.bounces) * 0.85;
    const isChokedBeam = effectiveCount > 1 && node.spreadDeg < 10;
    const isParallelWingtipBeam =
      effectiveCount > 1 && node.pattern === 'wingtip' && node.wingtipConvergeDeg <= 0;
    const overlapDamp = isChokedBeam
      ? node.depth >= 1
        ? 0.78
        : 0.45
      : isParallelWingtipBeam && node.depth === 0
        ? 0.62
        : 1;
    pierceTargets = Math.min(
      BENCHMARK_HP.swarmPackSize,
      (1.15 + bounceCleave) * widthScale * overlapDamp
    );
  } else if (node.projectileType === 'chaff') {
    const widthBonus = Math.max(0.9, Math.min(1.35, (node.radius || 21) / 21));
    pierceTargets = Math.min(
      BENCHMARK_HP.swarmPackSize,
      (1.42 + Math.min(4, node.pierce) * 0.3) * widthBonus
    );
  } else if (node.projectileType === 'caustic_bellows') {
    const cloudScale = Math.max(0.9, Math.min(1.45, (node.bellowsMaxRadius || 64) / 64));
    pierceTargets = Math.min(BENCHMARK_HP.swarmPackSize, 2.75 * cloudScale);
  } else if (node.projectileType === 'cryo_spire') {
    pierceTargets = Math.min(BENCHMARK_HP.swarmPackSize, 2.5);
  } else if (node.projectileType === 'glacial_pincer') {
    pierceTargets = Math.min(BENCHMARK_HP.swarmPackSize, 1.55 + Math.min(2, node.pierce) * 0.25);
  } else if (node.projectileType === 'ball_lightning') {
    const maxOrbs = Math.max(1, node.ballMaxActive || 3);
    const orbCastsPerSec = Math.max(0.2, cyclesPerSec * parentProcScale);
    const reaimBonus = node.bounces > 0 ? 1 + Math.min(2, node.bounces) * 0.22 : 1;
    const fullLifeSec = (node.lifetime || 3.0) * reaimBonus;
    const capLifeSec = maxOrbs / Math.max(0.2, orbCastsPerSec);
    const activeRatio = Math.min(1, capLifeSec / fullLifeSec);
    const dwellSec = Math.max(0.3, 1.85 * reaimBonus * activeRatio);
    const zapInterval = Math.max(0.15, node.ballZapInterval || 0.3);
    const zapMult = node.ballZapDamageMult || 0.45;
    const multicastExtra = Math.max(0, Math.min(2, Math.round(effectiveCount) - 1));
    const targetsPerZap = Math.min(
      BENCHMARK_HP.swarmPackSize,
      Math.max(1, (node.ballZapTargets || 2) + multicastExtra)
    );
    const multicastFold =
      effectiveCount > 1
        ? Math.min(2.6, 1 + (effectiveCount - 1) * 0.55) / effectiveCount
        : 1;
    pierceTargets = Math.min(
      BENCHMARK_HP.swarmPackSize * 2.4,
      (dwellSec / zapInterval) * zapMult * targetsPerZap * multicastFold * 0.85
    );
  } else if (node.projectileType === 'blight_wasp') {
    // 3-hornet packs focus-fire Corroded foes and overkill in Swarm (~0.72 effective target contact per hornet)
    pierceTargets = Math.min(BENCHMARK_HP.swarmPackSize, 0.72 + node.pierce * 0.45);
  } else {
    pierceTargets = Math.min(BENCHMARK_HP.swarmPackSize, 1 + node.pierce * 0.55);
  }


  // Radial airburst/blast splash calibrated to 60Hz swarm spacing (Sky-Mine 0.85x; Siren 0.72x; Flak 0.62x; Napalm/Mortar 0.48x)
  const isFlak = node.projectileType === 'flak';
  const isMine = node.projectileType === 'mine';
  const isSiren = node.projectileType === 'siren';
  const ovpSplashMult =
    ctx.hasBurnSource && node.burningBonusMult > 0 && node.explosionRadius > 0
      ? 1 + node.burningBonusMult * 0.35
      : 1;
  const splashScale = (isMine ? 0.85 : isSiren ? 0.72 : isFlak ? 0.62 : 0.48) * ovpSplashMult;
  const splashExtraTargets =
    node.explosionRadius > 0
      ? Math.min(2.2, Math.max(0.15, (node.explosionRadius - 22) / 68))
      : 0;
  const splashMult = 1 + splashExtraTargets * splashScale;

  // 2. Flak Canister / 10. Magma Mortar: non-triggering shrapnel / bouncing slag embers (calibrated to 60Hz live hits)
  const shrapnelBonus =
    node.shrapnelCount > 0 && node.shrapnelDamageMult > 0
      ? node.shrapnelCount * 0.26 * node.shrapnelDamageMult
      : 0;
  const slagEmberBonus =
    node.slagSplitCount > 0 && node.slagDamageMult > 0
      ? node.slagSplitCount * 0.32 * node.slagDamageMult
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
    arcChainMult += jumpSum * 0.85;
  }

  // 5. Sawtooth Disc: bounces back across lanes with damage ramp per bounce (scales with travel reach)
  let bounceSwarmMult = 1.0;
  if (node.bounceDamageRamp > 0 && node.bounces > 0) {
    const travelReach = Math.min(1.4, Math.max(0.55, (node.speed * node.lifetime) / 950));
    const expectedReboundPasses = Math.min(2.2, node.bounces * 0.28 * travelReach);
    const avgBounceDmg = 1 + node.bounceDamageRamp * Math.min(node.maxBounceStacks || 2, 1.3);
    bounceSwarmMult = 1 + expectedReboundPasses * avgBounceDmg * 0.44;
  }

  // 7. Gyro-Glaive: outbound + return sweep across pack (+25% Return Cut on return pass)
  // Account for actual outbound reach on wide unchoked low-speed fans (matches ST reach efficiency)
  const glaiveSwarmReachPx = node.returnApexSec > 0 ? 0.693 * node.speed * node.returnApexSec : 0;
  const glaiveSwarmReachEff =
    node.returnApexSec > 0
      ? node.count > 1 && node.spreadDeg > 16 && node.homing <= 0 && glaiveSwarmReachPx < 305
        ? Math.max(0.52, glaiveSwarmReachPx / 330)
        : 1.0
      : 1.0;
  const glaiveReturnFactor = node.returnApexSec > 0 ? 0.85 * glaiveSwarmReachEff : 0;
  const glaiveSwarmMult =
    glaiveReturnFactor > 0 ? 1 + glaiveReturnFactor * (1 + node.returnDamageBonus) : 1.0;

  // 3. Incendiary Flare: Ignite ticks ~1.6s on average before a swarm cat dies
  const ovpDotMult = node.burningBonusMult > 0 ? 1 + node.burningBonusMult * 0.65 : 1;
  const ovpZoneMult = node.burningBonusMult > 0 ? 1 + node.burningBonusMult * 0.75 : 1;
  const flareSwarmBurnMult =
    node.igniteDpsMult > 0 ? node.igniteDpsMult * ovpDotMult * Math.min(1.6, node.igniteDuration) : 0;

  // Splitting Fork: 2 angled daughter rounds reliably cleave flanking swarm cats (depth-1)
  // Proximity-detonating Sky-Mines explode without forking on hit.
  const forkSwarmBonus =
    node.forkCount > 0 && node.forkDamageMult > 0 && node.mineTriggerRadius <= 0
      ? node.forkCount *
        0.82 *
        node.forkDamageMult *
        sigMult *
        Math.min(3.0, 1 + node.pierce * 0.45)
      : 0;

  // 11. Soul-Shard Lance: homing bone-wisps erupt on Crit or Kill in Swarms
  const wispProcRate =
    node.wispCount > 0 && node.wispDamageMult > 0
      ? Math.min(1, Math.max(0.38, node.critChance + 0.32))
      : 0;
  const boneWispBonus =
    wispProcRate > 0 ? node.wispCount * node.wispDamageMult * wispProcRate * 0.88 : 0;

  // Static Coil: adds non-triggering static chain arcs on direct hits in Swarms
  if (node.staticChainJumps > 0 && node.staticChainDamageMult > 0) {
    let staticSum = 0;
    let fall = node.staticChainDamageMult;
    for (let j = 0; j < node.staticChainJumps; j += 1) {
      staticSum += fall;
      fall *= 0.8;
    }
    arcChainMult += staticSum * 0.82;
  }

  // Cryo Hoarfrost rear fracture cone (3 rear crystal shards at 0.38x when hitting Rimed swarm foes)
  const hoarfrostSwarmBonus =
    node.rimeFractureCount > 0 && node.rimeFractureDmgMult > 0
      ? node.rimeFractureCount * node.rimeFractureDmgMult * 0.48 * sigMult
      : 0;

  // Cryo-Spire multi-pulse + expiry nova swarm scaling
  const cryoSpireSwarmMult = node.projectileType === 'cryo_spire' ? 1.62 : 1;

  // Glacial Pincers twin sweep + focal clap swarm scaling
  const glacialPincerSwarmMult = node.projectileType === 'glacial_pincer' ? 1.05 : 1;

  // Propwash Chaff cleared-bullet boost in Swarm (scaled by diluted clear chance)
  const chaffSwarmMult =
    node.projectileType === 'chaff' &&
    node.chaffClearCap > 0 &&
    node.chaffClearChance > 0 &&
    node.chaffDamagePerClear > 0
      ? 1 + Math.min(node.chaffClearCap, 1.7 * node.chaffClearChance) * node.chaffDamagePerClear
      : 1;

  // Clockwork Escort: flung gears + close-range orbiting cleave in Swarm
  const orbitalSwarmMult = node.projectileType === 'orbital' ? 1.18 : 1;

  // Lightning Charge Discharge (Phase 1 §5.2): crits on Charged targets arc 35% secondary damage to up to 1-3 neighbors (ORD-R12)
  let chargeDischargeSwarmBonus = 0;
  if ((ctx.hasChargeSource || node.chargeOnHit > 0) && node.critChance > 0) {
    const critRate = Math.min(0.95, node.critChance);
    const avgStacks = node.chargeOnHit > 0 ? 1.8 : 1.3;
    // 35% of crit hit damage arced to ~avgStacks nearby swarm targets (reduced by Discharge consuming stacks)
    chargeDischargeSwarmBonus = sigMult * critRate * 0.35 * avgStacks * 0.55;
  }

  // Cryo Frozen-only Shatter + ice splinters in Swarm (Phase 1 §5.1: 5 Chill -> Freeze, subject to DR, Shatter only on Frozen)
  let swarmShatterRate = 0;
  let cryoShatterSwarmBonus = 0;
  if (node.rimeStacksOnHit > 0 || node.projectileType === 'glacial_pincer') {
    const effectiveCrit = Math.min(0.95, node.critChance);
    const freezeRate = Math.min(0.45, Math.max(0, node.rimeStacksOnHit) / 5);
    const shatterTriggerProb =
      node.projectileType === 'glacial_pincer'
        ? 0.65
        : Math.min(0.85, 0.25 + effectiveCrit * 0.75);
    // Diminishing returns (1, 0.5, 0.25, immune) dampen sustained Shatter frequency across 10s
    swarmShatterRate = Math.min(0.35, freezeRate * shatterTriggerProb * 0.62);
    const shatterPotency =
      (node.projectileType === 'glacial_pincer' ? (node.pincerShatterPotency || 1.3) : 1.0) *
      (0.34 + (node.shatterBonusMult || 0));
    const extraShardsMult = 1 + (node.shatterSplintersAdd || 0) * 0.14;
    cryoShatterSwarmBonus =
      sigMult * 1.65 * shatterPotency * extraShardsMult * swarmShatterRate * Math.min(2.0, pierceTargets);
  }

  // Corrosive Acid DoT + Vitriol splash + Contagion death spread + Alkahest Acid Boil in Swarms
  const corrosiveSpeedSw = 1 + Math.max(0, node.corrosiveTickSpeedMult || 0);
  let corrosiveSwarmBonus = 0;
  if (node.corrosiveStacksOnHit > 0 || node.corrosiveBoilMult > 0) {
    const stacks = Math.max(0, node.corrosiveStacksOnHit);
    const dotPart = stacks > 0 ? 0.18 * stacks * corrosiveSpeedSw * Math.min(2.4, pierceTargets) : 0;
    const vitriolSplash = node.projectileType === 'vitriol' ? 0.5 * sigMult : 0;
    const contagionPart = stacks > 0 ? 0.36 * sigMult : 0;
    const boilPart =
      node.corrosiveBoilMult > 0 && (ctx.hasCorrosiveSource || stacks > 0)
        ? node.corrosiveBoilMult * 0.58 * sigMult
        : 0;
    corrosiveSwarmBonus = dotPart + vitriolSplash + contagionPart + boilPart;
  }

  // Piercing canisters/mortars detonate ONCE at final impact or fuse end (ordnanceCombat.ts),
  // so radial splash adds extra targets once rather than multiplying every pierced hit.
  const directAndSplashTargets =
    node.explosionRadius > 0
      ? pierceTargets + splashExtraTargets * splashScale
      : pierceTargets * splashMult;

  const damagePerContactedRound =
    effectiveDamage *
    (sigMult *
      directAndSplashTargets *
      arcChainMult *
      bounceSwarmMult *
      glaiveSwarmMult *
      cryoSpireSwarmMult *
      glacialPincerSwarmMult *
      chaffSwarmMult *
      orbitalSwarmMult +
      shrapnelBonus +
      slagEmberBonus +
      boneWispBonus +
      flareSwarmBurnMult +
      forkSwarmBonus +
      hoarfrostSwarmBonus +
      cryoShatterSwarmBonus +
      chargeDischargeSwarmBonus +
      corrosiveSwarmBonus);

  let damage = contactedRounds * glaiveSwarmReachEff * damagePerContactedRound;
  let projectiles = effectiveCount;
  let maxScorchedBonus = node.scorchedDuration > 0 && contactedRounds > 0 ? node.scorchedBonusMult : 0;
  let maxSunderBonus = node.sunderDuration > 0 && contactedRounds > 0 ? node.sunderBonusMult : 0;
  let maxCorrodedBonus =
    node.corrosiveStacksOnHit > 0 && contactedRounds > 0
      ? Math.min(0.15, Math.max(0.06, node.corrosiveStacksOnHit * 0.045))
      : 0;

  // 6. Napalm Canister: blankets multiple lanes across a 5-cat formation
  const napalmSwarmDpsEntries: SwarmEval['napalmSwarmDpsEntries'] = [];
  if (node.zoneRadius > 0 && node.zoneDpsMult > 0 && node.zoneDuration > 0) {
    const radiusCoverage = Math.min(3.5, (node.zoneRadius / 36) * 1.15);
    const spreadCoverage = Math.min(
      BENCHMARK_HP.swarmPackSize,
      radiusCoverage * (1 + Math.min(2.4, (node.count - 1) * 0.6))
    );
    const activeZones = node.count * contact * parentProcScale * cyclesPerSec * node.zoneDuration;
    if (activeZones > 0) {
      // Static Coil electrifies Napalm fire pools (0.50s ICD static jumps across burning swarm cats)
      const staticZoneAmp =
        node.staticChainJumps > 0 && node.staticChainDamageMult > 0
          ? 1 + Math.min(0.65, node.staticChainJumps * node.staticChainDamageMult * 0.35)
          : 1;
      napalmSwarmDpsEntries.push({
        dps: node.damage * node.zoneDpsMult * ovpZoneMult * staticZoneAmp,
        expectedCoveredCats: spreadCoverage,
        activeZones,
      });
    }
  }

  // 9. Magneto-Snare: wide 118px magnetic vortex actively pulls non-boss cats inward (high pack coverage)
  const vortexSwarmDpsEntries: SwarmEval['vortexSwarmDpsEntries'] = [];
  if (node.vortexRadius > 0 && node.vortexDpsMult > 0 && node.vortexDuration > 0) {
    const radiusCoverage = Math.min(4.6, (node.vortexRadius / 30) * 1.12);
    const spreadCoverage = Math.min(
      BENCHMARK_HP.swarmPackSize,
      radiusCoverage * (1 + Math.min(1.5, (node.count - 1) * 0.45))
    );
    const activeZones = Math.min(
      6,
      node.count * contact * parentProcScale * cyclesPerSec * node.vortexDuration
    );
    if (activeZones > 0) {
      // Static Coil electrifies Magneto-Snare gravity wells (pulled cats stay inside 130px arc range!)
      const staticVortexAmp =
        node.staticChainJumps > 0 && node.staticChainDamageMult > 0
          ? 1 + Math.min(0.75, node.staticChainJumps * node.staticChainDamageMult * 0.42)
          : 1;
      vortexSwarmDpsEntries.push({
        dps: node.damage * node.vortexDpsMult * staticVortexAmp,
        expectedCoveredCats: spreadCoverage,
        activeZones,
      });
    }
  }

  const isDetonatingOrReturning =
    node.proximityRadius > 0 ||
    node.zoneRadius > 0 ||
    node.mineTriggerRadius > 0 ||
    node.vortexRadius > 0 ||
    node.slagSplitCount > 0 ||
    node.returnApexSec > 0 ||
    node.projectileType === 'siren' ||
    node.projectileType === 'cryo_spire' ||
    node.projectileType === 'glacial_pincer';
  const hitEvents = contactedRounds * glaiveSwarmReachEff * pierceTargets * (1 + glaiveReturnFactor);
  // Blight-Wasp Swarm: only the lead Alpha hornet of each 3-wasp pack carries child triggers (ordnanceCombat.ts)
  const waspSubCountSw =
    node.projectileType === 'blight_wasp' ? Math.max(1, node.waspSwarmCount || 3) : 1;
  const waspTriggerCountSw =
    node.projectileType === 'blight_wasp'
      ? Math.ceil(effectiveCount / waspSubCountSw)
      : effectiveCount;
  const waspTriggerScaleSw = waspTriggerCountSw / Math.max(1, effectiveCount);
  // Mirror ordnanceCombat.ts hard cap of <= 2 onHit/onCrit trigger emissions per beam or Caustic Bellows plume
  const triggerableHitEvents =
    node.projectileType === 'beam' || node.projectileType === 'caustic_bellows'
      ? Math.min(hitEvents, contactedRounds * 2)
      : hitEvents * waspTriggerScaleSw;
  const vortexSpawnRateSw =
    node.vortexRadius > 0 && node.vortexDuration > 0
      ? Math.max(0.01, effectiveCount * contact * parentProcScale * cyclesPerSec)
      : 0;
  const zoneDurationSw =
    node.zoneRadius > 0 && node.zoneDuration > 0
      ? node.zoneDuration
      : node.vortexRadius > 0 && node.vortexDuration > 0
        ? Math.min(node.vortexDuration, 6 / vortexSpawnRateSw)
        : 0;
  const zoneIcdSw = Math.max(0.25, node.zoneTriggerIcdSec ?? 0.45);
  const zoneHitProcsSw =
    zoneDurationSw > 0
      ? contactedRounds * Math.min(3.4, (zoneDurationSw / zoneIcdSw) * 0.22 * 1.15)
      : 0;

  for (const trig of node.triggers) {
    let procCount = 0;
    const isTriggeredMineSw = trig.payload.mineTriggerRadius > 0;

    if (trig.event === 'onHit') {
      const effectiveSwarmHits = isTriggeredMineSw
        ? Math.min(triggerableHitEvents, contactedRounds * glaiveSwarmReachEff * 2.2) *
          (trig.payload.homing > 0 ? 0.72 : 0.5)
        : triggerableHitEvents;
      procCount = effectiveSwarmHits + zoneHitProcsSw;
    } else if (trig.event === 'onCrit') {
      const effectiveSwarmHits = isTriggeredMineSw
        ? Math.min(triggerableHitEvents, contactedRounds * glaiveSwarmReachEff * 2.2) *
          (trig.payload.homing > 0 ? 0.72 : 0.5)
        : triggerableHitEvents;
      procCount =
        (effectiveSwarmHits + zoneHitProcsSw) * Math.max(0, Math.min(0.95, node.critChance));
    } else if (trig.event === 'onTimer') {
      const maxPulses = trig.maxPulses ?? 3;
      const pulseInterval = trig.pulseIntervalSec ?? trig.delay ?? 0.55;
      const zonePulseInterval = trig.zonePulseIntervalSec ?? 0.75;
      const expectedPulses =
        node.projectileType === 'beam'
          ? Math.min(maxPulses, 1)
          : zoneDurationSw > 0
            ? Math.min(maxPulses, Math.floor(zoneDurationSw / zonePulseInterval))
            : Math.min(
                maxPulses,
                Math.floor(
                  (node.projectileType === 'orbital'
                    ? Math.min(
                        node.lifetime,
                        (node.orbitMaxActive || 3) / Math.max(0.5, cyclesPerSec * Math.max(1, effectiveCount))
                      )
                    : node.projectileType === 'chaff'
                      ? Math.min(node.lifetime * 0.72, 240 / Math.max(150, node.speed))
                      : node.projectileType === 'cryo_spire'
                        ? Math.min(node.lifetime || 2.3, 3 / Math.max(0.4, cyclesPerSec * Math.max(1, effectiveCount)))
                        : node.returnApexSec > 0 || node.bounces > 0
                          ? node.lifetime * 0.85
                          : node.mineTriggerRadius > 0
                            ? Math.min(node.lifetime * 0.6, 220 / Math.max(120, node.speed))
                            : Math.min(
                                node.lifetime,
                                (295 + (node.pierce > 0 ? 160 : 0)) / Math.max(150, node.speed)
                              )) / Math.max(0.2, pulseInterval)
                )
              ) * getBouncingPulseShare(node, contact, true);
      procCount =
        waspTriggerCountSw *
        expectedPulses *
        (zoneDurationSw > 0 && node.pattern === 'ring' ? RING_ZONE_PULSE_REACH : 1);
      procCount *= getPulseMineLandRate(
        trig.payload,
        procCount * trig.payload.count * parentProcScale * cyclesPerSec
      );
    } else if (trig.event === 'onExpire') {
      procCount = (isDetonatingOrReturning ? effectiveCount : contactedRounds) * waspTriggerScaleSw;
    } else if (trig.event === 'onBounce') {
      const cap = trig.maxBounceTriggers ?? 2;
      const travelDist = Math.max(0, node.speed * node.lifetime);
      const angleBonus =
        node.pattern === 'ring' ? 1.25 : node.count >= 2 || node.spreadDeg >= 12 ? 1.16 : 1.0;
      const reachBounces = Math.min(node.bounces, cap, Math.max(0.75, (travelDist * angleBonus) / 900));
      const bounceTriggers =
        node.bounces > 0
          ? node.pierce > 0
            ? reachBounces
            : Math.min(cap, Math.max(0.22, reachBounces * 0.36))
          : 0;
      const wallMineFactor = isTriggeredMineSw
        ? trig.payload.homing > 0
          ? 0.56
          : 0.38
        : 1.0;
      procCount = Math.min(node.count, waspTriggerCountSw) * bounceTriggers * wallMineFactor;
    } else if (trig.event === 'onKill') {
      // Scale kill expectation against actual reference-level swarm enemy HP and enforce engine's 3-procs/shot cap
      const expectedKills = Math.min(
        hitEvents,
        3 * node.count,
        damage / Math.max(1, swarmAvgEnemyHp)
      );
      procCount = expectedKills * waspTriggerScaleSw;
    } else if (trig.event === 'onShatter') {
      procCount = hitEvents * waspTriggerScaleSw * swarmShatterRate;
    }

    if (procCount > 0) {
      const child = evaluateNodeSwarm(
        trig.payload,
        cyclesPerSec,
        parentProcScale * procCount,
        ctx,
        swarmAvgEnemyHp
      );
      damage += procCount * child.damagePerCast;
      projectiles += procCount * child.projectilesPerCast;
      if (child.maxScorchedBonus > maxScorchedBonus) {
        maxScorchedBonus = child.maxScorchedBonus;
      }
      if (child.maxSunderBonus > maxSunderBonus) {
        maxSunderBonus = child.maxSunderBonus;
      }
      if (child.maxCorrodedBonus > maxCorrodedBonus) {
        maxCorrodedBonus = child.maxCorrodedBonus;
      }
      napalmSwarmDpsEntries.push(...child.napalmSwarmDpsEntries);
      vortexSwarmDpsEntries.push(...child.vortexSwarmDpsEntries);
    }
  }

  return {
    damagePerCast: damage,
    projectilesPerCast: projectiles,
    maxScorchedBonus,
    maxSunderBonus,
    maxCorrodedBonus,
    napalmSwarmDpsEntries,
    vortexSwarmDpsEntries,
  };
}

/**
 * Evaluates dampened overlapping zone DPS on a single target (boss).
 * Mirrors engine.ts: top1 + top2 * 0.30 + top3 * 0.15, strictly capped at top1 * 1.45.
 */
function computeDampenedSingleTargetZoneDps(
  entries: Array<{ dps: number; activeZones: number }>,
  overlapCap = NAPALM_OVERLAP_CAP
): number {
  if (entries.length === 0) return 0;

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
  const rawOverlap =
    overlapCap <= 1.2 ? z1 + z2 * 0.15 : z1 + z2 * 0.3 + z3 * 0.15;
  return Math.min(top1Dps * overlapCap, rawOverlap);
}

/**
 * Evaluates lingering AoE zone DPS across a 5-cat swarm formation.
 * Multiple lanes benefit from wider coverage, while each individual cat is still
 * subject to the 1.45x overlap cap so swarm clear scales strongly without breaking.
 */
function computeSwarmZoneDps(
  entries: Array<{ dps: number; expectedCoveredCats: number; activeZones: number }>,
  dwellEfficiency = 0.88
): number {
  if (entries.length === 0) return 0;
  const sorted = entries.slice().sort((a, b) => b.dps - a.dps);
  const topDps = sorted[0].dps;
  const maxCats = Math.min(
    BENCHMARK_HP.swarmPackSize,
    sorted.reduce((mx, e) => Math.max(mx, e.expectedCoveredCats), 0)
  );
  const totalZones = sorted.reduce((sum, e) => sum + e.activeZones, 0);
  const zonesPerCat = totalZones / Math.max(1, maxCats);
  const perCatOverlapMult =
    zonesPerCat <= 1
      ? Math.min(1, zonesPerCat)
      : Math.min(
          NAPALM_OVERLAP_CAP,
          1 +
            Math.min(1, zonesPerCat - 1) * 0.3 +
            Math.max(0, Math.min(1, zonesPerCat - 2)) * 0.15
        );
  return topDps * perCatOverlapMult * maxCats * dwellEfficiency;
}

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
  '9-10-slot': {
    single: { sPlus: 3800, s: 2200, a: 1200, b: 680, c: 380 },
    swarm: { sPlus: 9500, s: 5400, a: 2800, b: 1500, c: 800 },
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
  weapon: WeaponItem,
  referenceLevel = 1,
  options?: {
    defenseProfile?: CompiledDefenseProfile;
    includeMawBossMult?: boolean;
  }
): ComboMetrics {
  const safeRefLv = Math.max(1, Math.floor(referenceLevel));
  const swarmAvgEnemyHp =
    safeRefLv <= 1
      ? BENCHMARK_HP.swarmAvgEnemy
      : Math.round(
          (getCanonicalEnemyHp('tabby_scout', safeRefLv, false) +
            getCanonicalEnemyHp('calico_bomber', safeRefLv, false) +
            getCanonicalEnemyHp('siamese_sniper', safeRefLv, false)) /
            3
        );
  const blockCount = Math.max(1, plan.blocks.length);
  const hasAnchorRate = plan.blocks.some((b) => (b.anchorAttackSpeedBonus ?? 0) > 0);
  let fullCycleDuration = Math.max(
    0.05,
    plan.totalCycleDuration > 0 ? plan.totalCycleDuration : plan.fireInterval * blockCount
  );
  if (hasAnchorRate && plan.blocks.length > 0) {
    const avgStillness = 0.4;
    let adjustedDur = 0;
    for (let bi = 0; bi < plan.blocks.length; bi += 1) {
      const b = plan.blocks[bi];
      const wrapped = bi === plan.blocks.length - 1;
      const scale = 1 + (b.anchorAttackSpeedBonus ?? 0) * avgStillness;
      adjustedDur += Math.max(0.06, b.castInterval / scale + (wrapped ? plan.cycleResetDelay : 0));
    }
    fullCycleDuration = Math.max(0.05, adjustedDur);
  }
  const cyclesPerSec = 1 / fullCycleDuration;

  let stDamagePerCycle = 0;
  let stProjPerCycle = 0;
  let maxSingleIgniteDps = 0;
  let maxSingleCorrosiveDps = 0;
  let maxSingleScorchedBonus = 0;
  let maxSingleSunderBonus = 0;
  let maxSingleCorrodedBonus = 0;
  const allSingleNapalmZones: Array<{ dps: number; activeZones: number }> = [];
  const allSingleVortexZones: Array<{ dps: number; activeZones: number }> = [];

  let swarmDamagePerCycle = 0;
  let swarmProjPerCycle = 0;
  let maxSwarmScorchedBonus = 0;
  let maxSwarmSunderBonus = 0;
  let maxSwarmCorrodedBonus = 0;
  const allSwarmNapalmZones: SwarmEval['napalmSwarmDpsEntries'] = [];
  const allSwarmVortexZones: SwarmEval['vortexSwarmDpsEntries'] = [];

  const evalCtx: ExperimentalEvalContext = {
    hasBurnSource: chainHasBurnSource(plan),
    burnReliability: plan.blocks.some((blk) => nodeHasReliableBurnSource(blk))
      ? 1
      : RING_ZONE_BURN_UPTIME,
    hasSunderSource: chainHasSunderSource(plan),
    hasFractureSource: chainHasFractureSource(plan),
    hasRimeSource: chainHasRimeSource(plan),
    hasCorrosiveSource: chainHasCorrosiveSource(plan),
    hasChargeSource: chainHasChargeSource(plan),
    hasCritShatter: plan.blocks.some((blk) => nodeHasCritSource(blk)),
    overchargeBonus: plan.overchargeBonus ?? 0.1,
  };
  let maxFractureBonus = 0;
  for (const blk of plan.blocks) {
    maxFractureBonus = Math.max(maxFractureBonus, getMaxFractureBonus(blk));
    const st = evaluateNodeSingleTarget(blk, cyclesPerSec, 1, evalCtx);
    stDamagePerCycle += st.damagePerCast;
    stProjPerCycle += st.projectilesPerCast;
    if (st.maxIgniteDps > maxSingleIgniteDps) {
      maxSingleIgniteDps = st.maxIgniteDps;
    }
    if (st.maxCorrosiveDps > maxSingleCorrosiveDps) {
      maxSingleCorrosiveDps = st.maxCorrosiveDps;
    }
    if (st.maxScorchedBonus > maxSingleScorchedBonus) {
      maxSingleScorchedBonus = st.maxScorchedBonus;
    }
    if (st.maxSunderBonus > maxSingleSunderBonus) {
      maxSingleSunderBonus = st.maxSunderBonus;
    }
    if (st.maxCorrodedBonus > maxSingleCorrodedBonus) {
      maxSingleCorrodedBonus = st.maxCorrodedBonus;
    }
    allSingleNapalmZones.push(...st.napalmZoneDpsEntries);
    allSingleVortexZones.push(...st.vortexZoneDpsEntries);

    const sw = evaluateNodeSwarm(blk, cyclesPerSec, 1, evalCtx, swarmAvgEnemyHp);
    swarmDamagePerCycle += sw.damagePerCast;
    swarmProjPerCycle += sw.projectilesPerCast;
    if (sw.maxScorchedBonus > maxSwarmScorchedBonus) {
      maxSwarmScorchedBonus = sw.maxScorchedBonus;
    }
    if (sw.maxSunderBonus > maxSwarmSunderBonus) {
      maxSwarmSunderBonus = sw.maxSunderBonus;
    }
    if (sw.maxCorrodedBonus > maxSwarmCorrodedBonus) {
      maxSwarmCorrodedBonus = sw.maxCorrodedBonus;
    }
    allSwarmNapalmZones.push(...sw.napalmSwarmDpsEntries);
    allSwarmVortexZones.push(...sw.vortexSwarmDpsEntries);
  }

  const singleScorchMult = 1 + maxSingleScorchedBonus * 0.85;
  const swarmScorchMult = 1 + maxSwarmScorchedBonus * 0.55;
  const singleSunderMult = 1 + maxSingleSunderBonus * 0.85;
  const swarmSunderMult = 1 + maxSwarmSunderBonus * 0.55;
  const singleCorrodedMult = 1 + maxSingleCorrodedBonus * 0.82;
  const swarmCorrodedMult = 1 + maxSwarmCorrodedBonus * 0.55;
  const singleFractureMult = 1 + maxFractureBonus * 0.85;
  const swarmFractureMult = 1 + maxFractureBonus * 0.55;
  const singleNapalmDps = computeDampenedSingleTargetZoneDps(allSingleNapalmZones, NAPALM_OVERLAP_CAP) * singleScorchMult;
  const singleVortexDps = computeDampenedSingleTargetZoneDps(allSingleVortexZones, VORTEX_BOSS_OVERLAP_CAP);
  const swarmNapalmDps = computeSwarmZoneDps(allSwarmNapalmZones, 0.88) * swarmScorchMult;
  const swarmVortexDps = computeSwarmZoneDps(allSwarmVortexZones, 0.94);

  const projectilesPerSec = Math.round(
    Math.max(stProjPerCycle, swarmProjPerCycle) * cyclesPerSec
  );

  // Mythic Weapon Chassis passive contribution (cleanly bounded)
  let mythicStBonusDps = 0;
  let mythicSwBonusDps = 0;
  let mythicChassisMult = 1;
  if (plan.weaponMythicAspectId === 'twin_echo_breech' && plan.blocks.length > 0) {
    // Every 4th volley fires a staggered 0.55x non-triggering ghost echo of Block 1
    const b0 = plan.blocks[0];
    const echoPerSec = (cyclesPerSec * blockCount) / 4;
    const baseHit = b0.damage * b0.count * getSingleTargetContactFactor(b0) * getDirectHitSignatureMult(b0, true, evalCtx);
    mythicStBonusDps = baseHit * 0.55 * echoPerSec;
    mythicSwBonusDps = b0.damage * b0.count * getSwarmContactFactor(b0) * getDirectHitSignatureMult(b0, false, evalCtx) * 0.55 * echoPerSec;
  } else if (plan.weaponMythicAspectId === 'overbore_vent' && plan.blocks.length > 0) {
    // Every 8th cast vents 6 forward-converging slag bolts at 0.85x volley-scaled Block 1 damage
    const b0 = plan.blocks[0];
    const ventPerSec = (cyclesPerSec * blockCount) / 8;
    const volleyScale = Math.sqrt(Math.min(3, Math.max(1, b0.count)));
    const boltDmg = b0.damage * 0.85 * volleyScale;
    mythicStBonusDps = boltDmg * 3.4 * ventPerSec;
    mythicSwBonusDps = boltDmg * 5.2 * ventPerSec;
  } else if (plan.weaponMythicAspectId === 'apex_capacitor') {
    // Overcharge Compression OR every 8th Critical Hit grants 1.5s of +12% Cadence & +18% Crit Multiplier
    const overchargeUptime = projectilesPerSec >= 350 ? 0.65 : projectilesPerSec >= 120 ? 0.3 : 0.05;
    const avgCritChance =
      plan.blocks.length > 0
        ? plan.blocks.reduce((sum, b) => sum + Math.max(0.05, b.critChance), 0) / plan.blocks.length
        : 0.1;
    const expectedCritsPerSec = projectilesPerSec * avgCritChance * 0.85;
    const critSurgeUptime = Math.min(0.75, (expectedCritsPerSec / 8) * 1.5);
    const surgeUptime = Math.max(overchargeUptime, critSurgeUptime);
    mythicChassisMult = 1 + surgeUptime * 0.16;
  }

  const dp = options?.defenseProfile;
  const imprintBossMult = dp && dp.imprintBossDamageMult > 1 ? dp.imprintBossDamageMult : 1;
  const refractorMult =
    dp?.hasCathedralRefractor && dp.cathedralRefractorDamageBonus > 0
      ? 1 + dp.cathedralRefractorDamageBonus * 0.75
      : 1;
  const dynamoMult = dp?.aetherDynamoAwakened ? 1 + 0.12 * 0.35 : 1;
  const mawBossMult =
    options?.includeMawBossMult && plan.mawBossDamageMult && plan.mawBossDamageMult > 1
      ? plan.mawBossDamageMult
      : 1;

  const singleTargetDps = Math.round(
    ((stDamagePerCycle * cyclesPerSec +
      mythicStBonusDps +
      maxSingleIgniteDps * singleScorchMult +
      maxSingleCorrosiveDps +
      singleNapalmDps +
      singleVortexDps) *
      singleSunderMult *
      singleCorrodedMult *
      singleFractureMult) *
      mythicChassisMult *
      imprintBossMult *
      refractorMult *
      dynamoMult *
      mawBossMult
  );
  const swarmDps = Math.round(
    ((swarmDamagePerCycle * cyclesPerSec +
      mythicSwBonusDps +
      swarmNapalmDps +
      swarmVortexDps) *
      swarmSunderMult *
      swarmCorrodedMult *
      swarmFractureMult) *
      mythicChassisMult *
      refractorMult *
      dynamoMult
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

export interface ActBuildEvaluation {
  actNumber: number;
  stageIndex?: 1 | 2 | 3 | 4;
  referenceLevel: number;
  actBossHp: number;
  singleTargetDps: number;
  swarmDps: number;
  targetSingleDps: number;
  targetSwarmDps: number;
  ratioToActTarget: number;
  actBossTtkSec: number;
  tier: PowerTier;
  verdictLabel: string;
  primaryRole: ComboMetrics['primaryRole'];
}

function getActBossKind(
  actNumber: number,
  isEndlessDark = false
): 'boss_zeppelin' | 'boss_arachne' | 'boss_ignis' | 'boss_purrdition' | 'boss_nyx_void' {
  if (isEndlessDark) return 'boss_nyx_void';
  const safeAct = Math.max(1, Math.floor(actNumber));
  const cycle = (safeAct - 1) % 4;
  if (cycle === 0) return 'boss_zeppelin';
  if (cycle === 1) return 'boss_arachne';
  if (cycle === 2) return 'boss_ignis';
  return 'boss_purrdition';
}

/** Rating past which Endless Dark pilots cleared about 95% of stages (ADR 0016). */
export const ENDLESS_OVERKILL_RATIO = 5;

/**
 * Evaluates a live player CastPlan + Weapon (with real iLvl, rarity, and rolled affixes)
 * directly against the selected Act (or specific Stage X-1..X-4 / Endless Dark Depth)
 * scaled Boss HP & Swarm benchmarks.
 * Target B-tier baseline: ~28s reference Boss TTK at that stage's area level.
 */
export function evaluateBuildForAct(
  plan: CastPlan,
  weapon: WeaponItem,
  actNumber: number,
  stageIndex?: 1 | 2 | 3 | 4,
  options?: {
    areaLevelOverride?: number;
    isEndlessDark?: boolean;
    defenseProfile?: CompiledDefenseProfile;
    includeMawBossMult?: boolean;
  }
): ActBuildEvaluation {
  const safeAct = Math.max(1, Math.floor(actNumber));
  const isEndlessDark = Boolean(options?.isEndlessDark);
  const referenceLevel =
    options?.areaLevelOverride !== undefined
      ? Math.max(1, Math.floor(options.areaLevelOverride))
      : stageIndex
        ? getStageAreaLevel(safeAct, stageIndex)
        : safeAct * 10;
  const metrics = evaluateCastPlan(plan, weapon, referenceLevel, {
    defenseProfile: options?.defenseProfile,
    includeMawBossMult: options?.includeMawBossMult,
  });
  const actBossHp = getCanonicalEnemyHp(
    getActBossKind(safeAct, isEndlessDark),
    referenceLevel,
    false
  );

  // Target B-tier baseline = 28s reference Boss TTK; swarm pack benchmark = 2.0x single target
  const targetSingleDps = Math.max(95, Math.round(actBossHp / 28));
  const targetSwarmDps = Math.round(targetSingleDps * 2.0);
  const singleRatio = metrics.singleTargetDps / targetSingleDps;
  const swarmRatio = metrics.swarmDps / targetSwarmDps;
  // Balanced 50/50 blend with symmetric guardrails so neither a boss-failing swarm rig
  // nor a wave-stalling pure-ST rig can grade S/S+ on one axis alone.
  const cappedSwarmRatio = Math.min(swarmRatio, Math.max(1.45, singleRatio * 2.2));
  const cappedSingleRatio = Math.min(singleRatio, Math.max(1.45, swarmRatio * 2.2));
  const ratio = cappedSingleRatio * 0.5 + cappedSwarmRatio * 0.5;

  let tier: PowerTier = 'D';
  let verdictLabel = 'Underpowered';
  // Endless Dark wording follows measured win rates (ADR 0016), not the campaign's tier names.
  if (ratio >= 2.8) {
    tier = 'S+';
    verdictLabel =
      isEndlessDark && ratio < ENDLESS_OVERKILL_RATIO ? 'Depth Ready' : 'Overkill';
  } else if (ratio >= 1.95) {
    tier = 'S';
    verdictLabel = isEndlessDark ? 'Contested' : 'Dominant';
  } else if (ratio >= 1.35) {
    tier = 'A';
    verdictLabel = isEndlessDark ? 'Contested' : 'Strong';
  } else if (ratio >= 0.92) {
    tier = 'B';
    verdictLabel = isEndlessDark
      ? 'Risky'
      : stageIndex && stageIndex < 4
        ? 'Stage Ready'
        : 'Act Ready';
  } else if (ratio >= 0.62) {
    tier = 'C';
    verdictLabel = 'Tight';
  }

  return {
    actNumber: safeAct,
    stageIndex,
    referenceLevel,
    actBossHp,
    singleTargetDps: metrics.singleTargetDps,
    swarmDps: metrics.swarmDps,
    targetSingleDps,
    targetSwarmDps,
    ratioToActTarget: Number(ratio.toFixed(2)),
    actBossTtkSec: Number((actBossHp / Math.max(1, metrics.singleTargetDps)).toFixed(1)),
    tier,
    verdictLabel,
    primaryRole: metrics.primaryRole,
  };
}

export interface ArmoredTargetEvaluation {
  unarmoredDps: number;
  weightedArmorBonusMult: number;
  armorBreakSec: number;
  totalTtkSec: number;
  effectiveArmoredDps: number;
  armorBreakDmgGainPct: number;
}

/**
 * Evaluates a build against an Endless Dark armored target (HP + Armor Shell).
 * Intact Armor applies ENEMY_ARMOR_INTACT_DR (22% DR) to ALL hits while Piercing / Armor-Shred
 * projectiles deal bonus damage specifically to the Armor pool (`1 + min(3, pierce) * 0.2 + armorShredMult`).
 * Shattering Armor opens a 3.5s Armor-Broken vulnerability window (+25% damage from all sources).
 */
export function evaluateArmoredTargetTtk(
  plan: CastPlan,
  weapon: WeaponItem,
  targetHp: number,
  targetArmor: number
): ArmoredTargetEvaluation {
  const metrics = evaluateCastPlan(plan, weapon);
  const baseDps = Math.max(1, metrics.singleTargetDps);

  // Estimate damage-weighted Armor Bonus multiplier across all nodes in the cast chain
  let weightSum = 0;
  let weightedBonusSum = 0;
  let weightedConcussiveSum = 0;
  const visitNode = (node: CastNode, scale: number) => {
    const nodeWeight = Math.max(1, node.damage * node.count * scale);
    const nodeArmorBonus =
      1 +
      Math.min(3, Math.max(0, node.pierce)) * 0.2 +
      Math.max(0, node.armorShredMult);
    weightSum += nodeWeight;
    weightedBonusSum += nodeWeight * nodeArmorBonus;
    weightedConcussiveSum += nodeWeight * Math.max(0, node.concussiveVulnBonus ?? 0);
    for (const trig of node.triggers) {
      if (trig.event !== 'onKill') {
        visitNode(trig.payload, scale * Math.max(0.4, node.count * 0.75));
      }
    }
  };
  for (const blk of plan.blocks) {
    visitNode(blk, 1);
  }
  const weightedArmorBonusMult = weightSum > 0 ? weightedBonusSum / weightSum : 1;
  const weightedConcussiveBonus = weightSum > 0 ? weightedConcussiveSum / weightSum : 0;

  if (targetArmor <= 0) {
    const ttk = targetHp / baseDps;
    return {
      unarmoredDps: baseDps,
      weightedArmorBonusMult: Number(weightedArmorBonusMult.toFixed(2)),
      armorBreakSec: 0,
      totalTtkSec: Number(ttk.toFixed(2)),
      effectiveArmoredDps: Math.round(baseDps),
      armorBreakDmgGainPct: 0,
    };
  }

  // Phase 1: Armor intact — all hits pass through ENEMY_ARMOR_INTACT_DR, piercing/shred deals bonus armor damage
  const armorDps = baseDps * (1 - ENEMY_ARMOR_INTACT_DR) * weightedArmorBonusMult;
  const armorBreakSec = targetArmor / Math.max(1, armorDps);

  // Phase 2: Armor shattered — brief ENEMY_ARMOR_BROKEN_DURATION window at +ENEMY_ARMOR_BROKEN_VULN (+ Concussive Rivet punish!)
  const brokenDps = baseDps * (1 + ENEMY_ARMOR_BROKEN_VULN) * (1 + weightedConcussiveBonus);
  const maxWindowDmg = brokenDps * ENEMY_ARMOR_BROKEN_DURATION;
  let hpTimeSec: number;
  if (targetHp <= maxWindowDmg) {
    hpTimeSec = targetHp / Math.max(1, brokenDps);
  } else {
    const remainingHp = targetHp - maxWindowDmg;
    hpTimeSec = ENEMY_ARMOR_BROKEN_DURATION + remainingHp / baseDps;
  }

  const totalTtkSec = armorBreakSec + hpTimeSec;
  const totalPool = targetHp + targetArmor;
  const effectiveArmoredDps = Math.round(totalPool / Math.max(0.1, totalTtkSec));
  const noBonusArmorSec = targetArmor / Math.max(1, baseDps * (1 - ENEMY_ARMOR_INTACT_DR));
  const noBonusTotalSec = noBonusArmorSec + hpTimeSec;
  const armorBreakDmgGainPct =
    noBonusTotalSec > 0 ? Math.round(((noBonusTotalSec - totalTtkSec) / noBonusTotalSec) * 100) : 0;

  return {
    unarmoredDps: baseDps,
    weightedArmorBonusMult: Number(weightedArmorBonusMult.toFixed(2)),
    armorBreakSec: Number(armorBreakSec.toFixed(2)),
    totalTtkSec: Number(totalTtkSec.toFixed(2)),
    effectiveArmoredDps,
    armorBreakDmgGainPct,
  };
}


