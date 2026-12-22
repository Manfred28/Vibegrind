/** Summaries and pass/fail rules for `npm run pilot-audit`. */
import type { FlightResult } from './livePilot';
import type { PilotGroup } from './pilotLoadouts';

export interface PilotFlight {
  group: PilotGroup;
  pilot: string;
  depth: number;
  seed: number;
  /** Hangar rating and boss DPS shown for this build at this depth. */
  rating: number;
  ratedBossDps: number;
  result: FlightResult;
}

export interface DepthSummary {
  depth: number;
  flights: number;
  clearRate: number;
  finalWaveRate: number;
  avgSec: number;
  avgAlive: number;
  damagePerMin: number;
  /** Enemy kind that dealt the most damage, and its share of all damage taken. */
  topSource: string;
  topSourceShare: number;
}

/** Strong builds may win often, but not by deleting enemies on contact (9% today, 20% before Overload). */
export const MAX_STRONG_INSTANT_KILL_SHARE = 0.13;

/** A depth is a wall when casual pilots clear it this much less often than its neighbours. */
export const WALL_GAP = 0.3;
const WALL_NEIGHBOURS = 3;

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export function summarizeDepths(flights: PilotFlight[]): DepthSummary[] {
  const depths = [...new Set(flights.map((f) => f.depth))].sort((a, b) => a - b);
  return depths.map((depth) => {
    const runs = flights.filter((f) => f.depth === depth).map((f) => f.result);
    const seconds = sum(runs.map((r) => r.elapsedSec));
    const byKind: Record<string, number> = {};
    for (const r of runs) {
      for (const [source, damage] of Object.entries(r.damageTaken)) {
        const kind = source.split('.')[0];
        byKind[kind] = (byKind[kind] ?? 0) + damage;
      }
    }
    const total = sum(Object.values(byKind));
    const [topSource, topDamage] = Object.entries(byKind).sort((a, b) => b[1] - a[1])[0] ?? ['-', 0];
    return {
      depth,
      flights: runs.length,
      clearRate: runs.filter((r) => r.outcome === 'clear').length / runs.length,
      finalWaveRate: runs.filter((r) => r.reachedFinalWave).length / runs.length,
      avgSec: seconds / runs.length,
      avgAlive: sum(runs.map((r) => r.avgAlive * r.elapsedSec)) / seconds,
      damagePerMin: total / (seconds / 60),
      topSource,
      topSourceShare: total > 0 ? topDamage / total : 0,
    };
  });
}

/** Compares each depth with the average of up to three depths on either side. */
export function findWalls(
  rows: DepthSummary[]
): { depth: number; clearRate: number; neighbourRate: number }[] {
  return rows.flatMap((row) => {
    const near = rows.filter(
      (r) => r !== row && Math.abs(r.depth - row.depth) <= WALL_NEIGHBOURS
    );
    if (near.length < 2) return [];
    const neighbourRate = sum(near.map((r) => r.clearRate)) / near.length;
    return neighbourRate - row.clearRate >= WALL_GAP
      ? [{ depth: row.depth, clearRate: row.clearRate, neighbourRate }]
      : [];
  });
}

export function instantKillShare(flights: PilotFlight[]): number {
  const kills = sum(flights.map((f) => f.result.mobKills));
  return kills > 0 ? sum(flights.map((f) => f.result.instantKills)) / kills : 0;
}

export interface RatingBand {
  label: string;
  flights: number;
  clearRate: number;
}

/** Clear rate per Hangar rating band, to check the labels in `chainReadout.ts`. */
export function clearRateByRating(flights: PilotFlight[]): RatingBand[] {
  const edges = [0, 0.92, 1.35, 2.8, 5, Infinity];
  return edges.slice(0, -1).flatMap((from, i) => {
    const to = edges[i + 1];
    const own = flights.filter((f) => f.rating >= from && f.rating < to);
    if (own.length === 0) return [];
    return [
      {
        label: to === Infinity ? `${from}+` : `${from}-${to}`,
        flights: own.length,
        clearRate: own.filter((f) => f.result.outcome === 'clear').length / own.length,
      },
    ];
  });
}

/** Median of rated boss DPS over the DPS pilots really dealt to bosses they fought for 5s or more. */
export function medianBossOverrating(flights: PilotFlight[]): number {
  const ratios = flights
    .filter((f) => f.result.bossSec >= 5 && f.result.bossDamage > 0)
    .map((f) => f.ratedBossDps / (f.result.bossDamage / f.result.bossSec))
    .sort((a, b) => a - b);
  return ratios.length > 0 ? ratios[Math.floor(ratios.length / 2)] : 0;
}
