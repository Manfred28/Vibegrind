/**
 * Forked Frame vs. Standard 9-Slot parity harness.
 * See docs/decisions/0013-forked-frames-branching-lanes.md and 0016-casual-walls-and-honest-ratings.md
 *
 * 1. Deal the same random crate of modules to every frame.
 * 2. Tune each frame from that crate with the Hangar's own build advisor, as a player would.
 * 3. Fly whole stages in the 60 Hz simulator: a limited number of enemies arriving at the live pace,
 *    then a boss. The score is how fast the stage is over.
 *
 * An endless pack is deliberately not used: it rewards damage no real stage has targets for.
 */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { evaluateBuildForAct } from '../../src/game/balanceAnalyzer';
import { suggestBuildImprovement } from '../../src/game/buildAdvisor';
import {
  createModuleItem,
  DEFAULT_DROP_MODULE_ARCHETYPES,
  getSlotLayout,
  getWeaponTopology,
} from '../../src/game/catalog';
import { compileCastPlan } from '../../src/game/chainCompiler';
import { getCanonicalEnemyHp } from '../../src/game/progression';
import type { CastNode, CastPlan, ModuleItem, ModuleKind, WeaponItem } from '../../src/game/types';
import { makeOpenWeapon } from './buildSearch';
import { geometricMean, median } from './metrics';
import { runScenarioSimulation } from './scenarios';

/**
 * Acceptance band for `standard stage time / forked stage time` (median crate). Tighter below than the
 * old raw-DPS band: arrival pacing is the same for every frame, so stage time moves less than damage.
 */
export const FORKED_PARITY_BAND = { min: 0.85, max: 1.1 } as const;
export const FORKED_PARITY_ITEM_LEVELS = [55, 90] as const;
/** 1 = enemies at the gear's own level; 2 = gear that has fallen behind, where weak frames show. */
export const FORKED_PARITY_ENEMY_HP = [1, 2] as const;

const STD9_ARCHETYPE = 'clockwork_rotary';
const FORKED_ARCHETYPES = ['wishbone_manifold', 'trident_manifold'] as const;
const CRATE_SEEDS = [11, 23, 37, 53, 71, 97] as const;
const CRATE_SIZE = 36;
const STARTS_PER_CRATE = 4;
const MAX_ADVISOR_STEPS = 12;
/** Shape of a live Endless Dark stage: about 100 enemies over five waves. */
const STAGE = { waves: 5, perWave: 20, spacingSec: 0.75, waveGapSec: 2.5 } as const;
const STAGE_TIME_LIMIT_SEC = 240;

type OpenSlots = Record<number, ModuleItem | null>;

export interface FrameParityResult {
  archetypeId: string;
  itemLevel: number;
  /** Seconds to finish the stage, per enemy HP multiplier, per crate. */
  stageSec: number[][];
  bossDps: number[];
  /** Boss DPS the Hangar shows for the same builds. */
  ratedBossDps: number[];
  sawNaN: boolean;
}

export interface ForkedParityRow {
  archetypeId: string;
  itemLevel: number;
  /** One stage-speed ratio per FORKED_PARITY_ENEMY_HP entry. */
  stageRatios: number[];
  /** Informational: raw boss DPS on the same crates. */
  bossRatio: number;
  failures: string[];
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function dealCrate(seed: number, itemLevel: number): ModuleItem[] {
  const rng = seededRandom(seed);
  return Array.from({ length: CRATE_SIZE }, (_, i) => {
    const pool = DEFAULT_DROP_MODULE_ARCHETYPES;
    const mod = createModuleItem(
      pool[Math.floor(rng() * pool.length)],
      rng() < 0.5 ? 'ace' : 'brass',
      false,
      itemLevel
    );
    return { ...mod, id: `crate_${seed}_${i}` };
  });
}

/** A plausible first layout: shot, trigger, then boosted payloads (one per lane on forks). */
function layOutStart(weapon: WeaponItem, crate: ModuleItem[], rng: () => number): OpenSlots {
  const slots: OpenSlots = Object.fromEntries(
    Array.from({ length: weapon.totalSlots }, (_, i) => [i, null])
  );
  const used = new Set<string>();
  const fill = (slot: number, kind: ModuleKind) => {
    const options = crate.filter((m) => m.kind === kind && !used.has(m.id));
    const mod = options[Math.floor(rng() * options.length)];
    if (!mod) return;
    used.add(mod.id);
    slots[slot] = mod;
  };
  const opening: ModuleKind[] = ['modifier', 'projectile', 'trigger'];
  opening.forEach((kind, i) => fill(i, kind));
  const { lanes } = getSlotLayout(weapon);
  const rows = lanes.length > 0 ? lanes : [[3, 4, 5]];
  for (const row of rows) {
    row.forEach((slot, i) => fill(slot, i === row.length - 1 ? 'projectile' : 'modifier'));
  }
  return slots;
}

/** True when some node really splits into every lane (rather than falling back to a plain row). */
export function firesAllLanes(plan: CastPlan, laneCount: number): boolean {
  const visit = (node: CastNode): boolean =>
    new Set(node.triggers.map((t) => t.laneIndex).filter((l) => l !== undefined)).size ===
      laneCount || node.triggers.some((t) => visit(t.payload));
  return plan.blocks.some(visit);
}

function rateEndless(plan: CastPlan, weapon: WeaponItem) {
  return evaluateBuildForAct(plan, weapon, 5, undefined, {
    areaLevelOverride: weapon.itemLevel,
    isEndlessDark: true,
  });
}

function tuneFromCrate(weapon: WeaponItem, crate: ModuleItem[], seed: number): OpenSlots {
  const topology = getWeaponTopology(weapon);
  const rate = (slots: OpenSlots): number => {
    const plan = compileCastPlan(weapon, slots);
    if (topology && !firesAllLanes(plan, topology.laneCount)) return 0.0001;
    return rateEndless(plan, weapon).ratioToActTarget;
  };
  const rng = seededRandom(seed * 7919);
  let best = { slots: {} as OpenSlots, score: -1 };
  for (let start = 0; start < STARTS_PER_CRATE; start += 1) {
    let slots = layOutStart(weapon, crate, rng);
    for (let i = 0; i < MAX_ADVISOR_STEPS; i += 1) {
      const mounted = new Set(Object.values(slots).map((m) => m?.id));
      const spare = crate.filter((m) => !mounted.has(m.id));
      const suggestion = suggestBuildImprovement(weapon, slots, spare, rate);
      if (!suggestion) break;
      for (const step of suggestion.steps) {
        slots =
          step.kind === 'install'
            ? { ...slots, [step.slotIndex]: step.incoming }
            : { ...slots, [step.fromSlot]: slots[step.toSlot], [step.toSlot]: slots[step.fromSlot] };
      }
    }
    const score = rate(slots);
    if (score > best.score) best = { slots, score };
  }
  return best.slots;
}

/** The build a frame ends up with from one random crate. */
export function buildCrateLoadout(
  archetypeId: string,
  itemLevel: number,
  seed: number
): { weapon: WeaponItem; slots: OpenSlots } {
  const weapon = makeOpenWeapon(archetypeId, 'ace', 9, itemLevel);
  return { weapon, slots: tuneFromCrate(weapon, dealCrate(seed, itemLevel), seed) };
}

export function evaluateParityFrame(archetypeId: string, itemLevel: number): FrameParityResult {
  const builds = CRATE_SEEDS.map((seed) => buildCrateLoadout(archetypeId, itemLevel, seed));
  const plans = builds.map(({ weapon, slots }) => compileCastPlan(weapon, slots));
  const ratedBossDps = builds.map(
    ({ weapon }, i) => rateEndless(plans[i], weapon).singleTargetDps
  );
  let sawNaN = false;
  const stageSec = FORKED_PARITY_ENEMY_HP.map((hpMult) =>
    plans.map((plan, i) => {
      const run = runScenarioSimulation(plan, 'pack_front', CRATE_SEEDS[i], {
        level: itemLevel,
        durationSec: STAGE_TIME_LIMIT_SEC,
        field: {
          ...STAGE,
          enemyHp: getCanonicalEnemyHp('void_sphynx', itemLevel) * hpMult,
          finaleHp: getCanonicalEnemyHp('boss_nyx_void', itemLevel) * hpMult,
        },
      });
      sawNaN ||= run.sawNaN;
      return run.elapsedSec;
    })
  );
  const bossDps = plans.map(
    (plan, i) => runScenarioSimulation(plan, 'boss', CRATE_SEEDS[i], { level: itemLevel }).dps
  );
  return { archetypeId, itemLevel, stageSec, bossDps, ratedBossDps, sawNaN };
}

export function gradeForkedParity(frames: FrameParityResult[]): ForkedParityRow[] {
  return frames
    .filter((f) => f.archetypeId !== STD9_ARCHETYPE)
    .map((forked) => {
      const linear = frames.find(
        (f) => f.archetypeId === STD9_ARCHETYPE && f.itemLevel === forked.itemLevel
      );
      if (!linear) throw new Error(`No Std9 reference at iLvl ${forked.itemLevel}`);
      const failures: string[] = [];
      const stageRatios = FORKED_PARITY_ENEMY_HP.map((hpMult, h) => {
        // Median: one crate with no workable standard build must not decide the verdict.
        const ratio = median(linear.stageSec[h].map((sec, i) => sec / forked.stageSec[h][i]));
        if (ratio < FORKED_PARITY_BAND.min || ratio > FORKED_PARITY_BAND.max) {
          failures.push(
            `stage at ${hpMult}x HP ${ratio.toFixed(2)}x outside ${FORKED_PARITY_BAND.min}-${FORKED_PARITY_BAND.max}`
          );
        }
        return ratio;
      });
      if (forked.sawNaN) failures.push('NaN in live simulation');
      return {
        archetypeId: forked.archetypeId,
        itemLevel: forked.itemLevel,
        stageRatios,
        bossRatio: geometricMean(linear.bossDps.map((dps, i) => forked.bossDps[i] / Math.max(1, dps))),
        failures,
      };
    });
}

/** No tuned build may show more than this many times the boss DPS it deals in the simulator. */
export const MAX_BOSS_OVERRATING = 3;

/**
 * Rated over simulated boss DPS for every tuned crate, worst first. Tuned builds matter here:
 * the advisor steers towards whatever the Hangar overrates.
 */
export function getBossOverratings(frames: FrameParityResult[]): { label: string; ratio: number }[] {
  return frames
    .flatMap((f) =>
      f.ratedBossDps.map((rated, i) => ({
        label: `${f.archetypeId} iLvl ${f.itemLevel} crate ${CRATE_SEEDS[i]}`,
        ratio: rated / Math.max(1, f.bossDps[i]),
      }))
    )
    .sort((a, b) => b.ratio - a.ratio);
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
