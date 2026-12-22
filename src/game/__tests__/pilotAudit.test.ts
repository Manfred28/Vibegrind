import { describe, expect, it } from 'vitest';
import { flyDarkDepth } from '../../../scripts/lib/livePilot';
import { findWalls, instantKillShare, type DepthSummary, type PilotFlight } from '../../../scripts/lib/pilotGates';
import { getPilotIds, getPilotLoadout } from '../../../scripts/lib/pilotLoadouts';

const row = (depth: number, clearRate: number): DepthSummary => ({
  depth,
  clearRate,
  flights: 40,
  finalWaveRate: clearRate,
  avgSec: 100,
  avgAlive: 5,
  damagePerMin: 2000,
  topSource: 'void_tuxedo',
  topSourceShare: 0.3,
});

describe('pilot audit', () => {
  it('flies a real stage to its end and repeats exactly for the same seed', () => {
    const loadout = getPilotLoadout('strong-a', 25);
    const first = flyDarkDepth(loadout, 25, 1);
    expect(first.outcome).not.toBe('timeout');
    expect(first.frameErrors).toEqual([]);
    expect(first.mobKills).toBeGreaterThan(20);
    expect(first.damageDealt).toBeGreaterThan(0);
    expect(flyDarkDepth(loadout, 25, 1)).toEqual(first);
  }, 30_000);

  it('keeps using the deepest recorded gear past the end of a climb', () => {
    expect(getPilotIds('casual')).toHaveLength(4);
    expect(getPilotLoadout('casual-a', 40).depth).toBe(35);
    expect(getPilotLoadout('strong-a', 33).depth).toBe(30);
  });

  it('flags a lone hard depth but not a steady slope', () => {
    const slope = [0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3].map((rate, i) => row(30 + i, rate));
    expect(findWalls(slope)).toEqual([]);
    const wall = slope.map((r) => (r.depth === 33 ? row(33, 0.08) : r));
    expect(findWalls(wall).map((w) => w.depth)).toEqual([33]);
  });

  it('counts instant kills across flights', () => {
    const flight = (mobKills: number, instantKills: number) =>
      ({ result: { mobKills, instantKills } }) as PilotFlight;
    expect(instantKillShare([flight(90, 5), flight(10, 5)])).toBeCloseTo(0.1);
    expect(instantKillShare([])).toBe(0);
  });
});
