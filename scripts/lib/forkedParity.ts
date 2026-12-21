/**
 * Forked Frame vs. Standard 9-Slot parity harness.
 * See docs/decisions/0013-forked-frames-branching-lanes.md
 *
 * 1. Beam-search each frame, then hill-climb the most promising and most diverse results.
 * 2. Re-rank those finalists in the live 60 Hz scenario simulator, because the static model alone
 *    cannot see shared population caps, overkill, or spawn-budget pressure from parallel lanes.
 * 3. Compare the best live build per scenario, plus how far static drifts from live on each frame.
 *
 * Both frame types go through exactly the same search, climb and finalist budget.
 */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { evaluateCastPlan } from '../../src/game/balanceAnalyzer';
import { getWeaponTopology } from '../../src/game/catalog';
import { compileCastPlan } from '../../src/game/chainCompiler';
import type { CastNode, CastPlan } from '../../src/game/types';
import {
  buildOpenSlots,
  climbBuild,
  formatComboCodes,
  makeOpenWeapon,
  sweepBeamSearch,
} from './buildSearch';
import { geometricMean, median } from './metrics';
import { runScenarioSimulation } from './scenarios';

export const FORKED_PARITY_SCENARIOS = ['boss', 'pack_front', 'ring_360'] as const;
export type ForkedParityScenario = (typeof FORKED_PARITY_SCENARIOS)[number];

/** Acceptance bands for `best forked live / best Std9 live`. */
export const FORKED_PARITY_GATES: Record<ForkedParityScenario, { min: number; max: number }> = {
  boss: { min: 0.8, max: 1.1 },
  pack_front: { min: 0.8, max: 1.1 },
  ring_360: { min: 0, max: 1.3 },
};
/** Forked static-vs-live drift may exceed linear drift by at most this many percentage points. */
export const FORKED_DRIFT_MARGIN_PTS = 15;
export const FORKED_PARITY_ITEM_LEVELS = [55, 90] as const;
export const FORKED_PARITY_SEEDS = [1337, 1434, 1531] as const;

const STD9_ARCHETYPE = 'clockwork_rotary';
const FORKED_ARCHETYPES = ['wishbone_manifold', 'trident_manifold'] as const;
const BEAM_WIDTH = 36;
const FINALISTS_PER_AXIS = 7;

export interface LiveFinalist {
  codes: string;
  staticSt: number;
  staticSw: number;
  live: Record<ForkedParityScenario, number>;
  bossDriftPct: number;
  packDriftPct: number;
  peakActiveBullets: number;
  sawNaN: boolean;
}

export interface FrameParityResult {
  archetypeId: string;
  itemLevel: number;
  finalists: LiveFinalist[];
  /** Median absolute static-vs-live drift across finalists, in percentage points. */
  bossDriftPct: number;
  packDriftPct: number;
}

export interface ForkedParityRow {
  archetypeId: string;
  itemLevel: number;
  ratios: Record<ForkedParityScenario, number>;
  bossDriftDeltaPts: number;
  packDriftDeltaPts: number;
  failures: string[];
}

export function bestLive(frame: FrameParityResult, sc: ForkedParityScenario): LiveFinalist {
  return frame.finalists.reduce((a, b) => (b.live[sc] > a.live[sc] ? b : a));
}

/** True when some node really splits into every lane (rather than falling back to a plain row). */
export function firesAllLanes(plan: CastPlan, laneCount: number): boolean {
  const visit = (node: CastNode): boolean =>
    new Set(node.triggers.map((t) => t.laneIndex).filter((l) => l !== undefined)).size ===
      laneCount || node.triggers.some((t) => visit(t.payload));
  return plan.blocks.some(visit);
}

export function evaluateParityFrame(archetypeId: string, itemLevel: number): FrameParityResult {
  const topology = getWeaponTopology(archetypeId);
  const weapon = makeOpenWeapon(archetypeId, 'ace', 9, itemLevel);
  const compile = (seq: string[]) =>
    compileCastPlan(weapon, buildOpenSlots(seq, 'ace', itemLevel));
  // Grade against level-appropriate enemy HP: the default Lv 1 reference wildly overrates On-Kill.
  const evaluate = (plan: CastPlan) => evaluateCastPlan(plan, weapon, itemLevel);
  const legal = (plan: CastPlan) => !topology || firesAllLanes(plan, topology.laneCount);

  const pool = sweepBeamSearch(weapon, 'ace', 9, BEAM_WIDTH, topology).map(({ archetypes }) => {
    const m = evaluate(compile(archetypes));
    return { seq: archetypes, st: m.singleTargetDps, sw: m.swarmDps };
  });
  const peakSt = Math.max(1, ...pool.map((b) => b.st));
  const peakSw = Math.max(1, ...pool.map((b) => b.sw));

  const axes: Array<(st: number, sw: number) => number> = [
    (st) => st,
    (_st, sw) => sw,
    (st, sw) => Math.sqrt((st / peakSt) * (sw / peakSw)),
  ];
  // One start per distinct trigger pattern keeps the live pool diverse; the static model has no
  // ring_360 axis, so without this the ring comparison is decided by accident.
  const triggerPattern = (seq: string[]) => seq.filter((id) => id.endsWith('_trigger')).join('|');
  const picked = new Map<string, string[]>();
  for (const axis of axes) {
    const starts = new Map<string, string[]>();
    for (const b of [...pool].sort((x, y) => axis(y.st, y.sw) - axis(x.st, x.sw))) {
      const key = triggerPattern(b.seq);
      if (!starts.has(key)) starts.set(key, b.seq);
      if (starts.size >= FINALISTS_PER_AXIS) break;
    }
    for (const start of starts.values()) {
      const climbed = climbBuild(weapon, 'ace', start, (plan) => {
        if (!legal(plan)) return 0;
        const m = evaluate(plan);
        return axis(m.singleTargetDps, m.swarmDps);
      });
      picked.set(climbed.join('|'), climbed);
    }
  }

  const finalists = [...picked.values()].map((seq): LiveFinalist => {
    const plan = compile(seq);
    const metrics = evaluate(plan);
    const live = {} as Record<ForkedParityScenario, number>;
    const dps = {} as Record<ForkedParityScenario, number>;
    let peakActiveBullets = 0;
    let sawNaN = false;
    for (const sc of FORKED_PARITY_SCENARIOS) {
      const runs = FORKED_PARITY_SEEDS.map((seed) =>
        runScenarioSimulation(plan, sc, seed, { level: itemLevel })
      );
      live[sc] = geometricMean(runs.map((r) => Math.max(0.01, r.throughput)));
      dps[sc] = geometricMean(runs.map((r) => Math.max(0.01, r.dps)));
      peakActiveBullets = Math.max(peakActiveBullets, ...runs.map((r) => r.peakActiveBullets));
      sawNaN ||= runs.some((r) => r.sawNaN);
    }
    const drift = (liveDps: number, staticDps: number) =>
      (liveDps / Math.max(1, staticDps) - 1) * 100;
    return {
      codes: formatComboCodes(seq),
      staticSt: metrics.singleTargetDps,
      staticSw: metrics.swarmDps,
      live,
      bossDriftPct: drift(dps.boss, metrics.singleTargetDps),
      packDriftPct: drift(dps.pack_front, metrics.swarmDps),
      peakActiveBullets,
      sawNaN,
    };
  });

  return {
    archetypeId,
    itemLevel,
    finalists,
    bossDriftPct: median(finalists.map((f) => Math.abs(f.bossDriftPct))),
    packDriftPct: median(finalists.map((f) => Math.abs(f.packDriftPct))),
  };
}

export function gradeForkedParity(frames: FrameParityResult[]): ForkedParityRow[] {
  return frames
    .filter((f) => f.archetypeId !== STD9_ARCHETYPE)
    .map((forked) => {
      const linear = frames.find(
        (f) => f.archetypeId === STD9_ARCHETYPE && f.itemLevel === forked.itemLevel
      );
      if (!linear) throw new Error(`No Std9 reference at iLvl ${forked.itemLevel}`);
      const ratios = {} as Record<ForkedParityScenario, number>;
      const failures: string[] = [];
      for (const sc of FORKED_PARITY_SCENARIOS) {
        ratios[sc] = bestLive(forked, sc).live[sc] / Math.max(0.01, bestLive(linear, sc).live[sc]);
        const { min, max } = FORKED_PARITY_GATES[sc];
        if (ratios[sc] < min || ratios[sc] > max) {
          failures.push(`${sc} ${ratios[sc].toFixed(2)}x outside ${min}-${max}`);
        }
      }
      const bossDriftDeltaPts = forked.bossDriftPct - linear.bossDriftPct;
      const packDriftDeltaPts = forked.packDriftPct - linear.packDriftPct;
      for (const [label, delta] of [
        ['boss', bossDriftDeltaPts],
        ['pack', packDriftDeltaPts],
      ] as const) {
        if (delta > FORKED_DRIFT_MARGIN_PTS) {
          failures.push(`${label} drift +${delta.toFixed(1)}pts vs linear`);
        }
      }
      if (forked.finalists.some((f) => f.sawNaN)) failures.push('NaN in live simulation');
      return {
        archetypeId: forked.archetypeId,
        itemLevel: forked.itemLevel,
        ratios,
        bossDriftDeltaPts,
        packDriftDeltaPts,
        failures,
      };
    });
}

function runFrameInChild(archetypeId: string, itemLevel: number): Promise<FrameParityResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [...process.execArgv, fileURLToPath(import.meta.url), '--frame', archetypeId, `${itemLevel}`],
      { stdio: ['ignore', 'pipe', 'inherit'] }
    );
    let out = '';
    child.stdout.on('data', (chunk) => (out += chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) reject(new Error(`Parity frame ${archetypeId}@${itemLevel} exited ${code}`));
      else resolve(JSON.parse(out) as FrameParityResult);
    });
  });
}

/** Each frame is an independent, seeded, deterministic job, so run them across CPU cores. */
export async function runForkedParity(): Promise<FrameParityResult[]> {
  const jobs = FORKED_PARITY_ITEM_LEVELS.flatMap((lvl) =>
    [STD9_ARCHETYPE, ...FORKED_ARCHETYPES].map((id) => ({ id, lvl }))
  );
  const results: FrameParityResult[] = new Array(jobs.length);
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const i = next++;
      results[i] = await runFrameInChild(jobs[i].id, jobs[i].lvl);
    }
  };
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(jobs.length, availableParallelism())) }, worker)
  );
  return results;
}

if (process.argv[2] === '--frame' && process.argv[1] === fileURLToPath(import.meta.url)) {
  process.stdout.write(JSON.stringify(evaluateParityFrame(process.argv[3], Number(process.argv[4]))));
}
