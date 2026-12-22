/**
 * Shared Scenario Metrics & Combined Clear-Score Calculator (Phase 0 · ORD-R1/R3/R6).
 */
import type { EngineWorldState } from '../../src/game/engineState';

/**
 * Survival exponent K in `clearScore = throughputRatio * clamp(survivalRatio, 0.5, 2.0)^K`.
 * Calibrated in Phase 0 so +1 Armor cube's incoming-damage reduction equals +1 Heavy Shot.
 */
export const K_SURVIVAL = 0.5;

export interface ScenarioRunMetrics {
  /** Simulated seconds flown; shorter than the scenario when a field stage is cleared early. */
  elapsedSec: number;
  damageDealt: number;
  dps: number;
  kills: number;
  /** Average seconds to clear one pack wave (for pack/swarm scenarios; 0 for pure boss). */
  timeToClear: number;
  /** Higher-is-better throughput metric (DPS for boss/bullet_hell, kills/s or combined for packs). */
  throughput: number;
  hullDamageTaken: number;
  enemyShotsFired: number;
  contactHits: number;
  childVolleysP50: number;
  childVolleysP95: number;
  childVolleysMax: number;
  statusAppsPerSec: number;
  freezeUptimeRegular: number;
  bulletsSlowed: number;
  /** Angular coverage (degrees) of Barnaby's vector to threats in 360° bot tests. */
  angleCoverageDeg: number;
  peakActiveBullets: number;
  sawNaN: boolean;
}

export function percentile(sortedValues: readonly number[], p: number): number {
  if (sortedValues.length === 0) return 0;
  const clamped = Math.max(0, Math.min(1, p));
  const idx = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.floor(clamped * (sortedValues.length - 1)))
  );
  return sortedValues[idx];
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) * 0.5;
}

export function geometricMean(values: readonly number[]): number {
  const valid = values.filter((v) => Number.isFinite(v) && v > 0);
  if (valid.length === 0) return 0;
  const logSum = valid.reduce((sum, v) => sum + Math.log(v), 0);
  return Math.exp(logSum / valid.length);
}

export function computeClearScore(
  throughput: number,
  medianThroughput: number,
  hullDamageTaken: number,
  medianHullTaken: number,
  useSurvival: boolean
): number {
  const safeMedT = Math.max(1e-6, medianThroughput);
  const throughputRatio = Math.max(0, throughput / safeMedT);
  if (!useSurvival) return throughputRatio;
  const survivalRatio = Math.max(1, medianHullTaken) / Math.max(1, hullDamageTaken);
  const clampedSurvival = Math.max(0.5, Math.min(2.0, survivalRatio));
  return throughputRatio * Math.pow(clampedSurvival, K_SURVIVAL);
}

export function collectScenarioMetrics(
  world: EngineWorldState,
  elapsedSec: number,
  kills: number,
  packSize: number,
  throughput: number,
  peakActiveBullets: number,
  sawNaN: boolean,
  angleCoverageDeg: number
): ScenarioRunMetrics {
  const safeTime = Math.max(0.1, elapsedSec);
  const childCounts = Array.from(world.metrics.childVolleysByRootShot.values()).sort(
    (a, b) => a - b
  );
  const childVolleysP50 = percentile(childCounts, 0.5);
  const childVolleysP95 = percentile(childCounts, 0.95);
  const childVolleysMax = childCounts.length > 0 ? childCounts[childCounts.length - 1] : 0;

  const freezeUptimeRegular =
    world.metrics.regularEnemySec > 0
      ? world.metrics.regularFrozenSec / world.metrics.regularEnemySec
      : 0;

  const clears = packSize > 0 ? kills / packSize : 0;
  const timeToClear = clears > 0 ? safeTime / clears : safeTime;

  return {
    elapsedSec,
    damageDealt: world.stageDamageDealt,
    dps: world.stageDamageDealt / safeTime,
    kills,
    timeToClear,
    throughput,
    hullDamageTaken: world.metrics.hullDamageTaken,
    enemyShotsFired: world.metrics.enemyShotsFired,
    contactHits: world.metrics.contactHits,
    childVolleysP50,
    childVolleysP95,
    childVolleysMax,
    statusAppsPerSec: world.metrics.statusAppsTotal / safeTime,
    freezeUptimeRegular,
    bulletsSlowed: world.metrics.bulletsSlowed,
    angleCoverageDeg,
    peakActiveBullets,
    sawNaN,
  };
}
