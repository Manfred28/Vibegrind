/**
 * Live pilot audit: automated pilots fly recorded gear through Endless Dark in the real engine.
 *
 *   npm run pilot-audit                                  # casual D-25..40 + strong D-25..50
 *   npm run pilot-audit -- --group casual --depths 33-37 --flights 25
 *   npm run pilot-audit -- --bounty stalker_hunt         # fly a contract instead
 *   npm run pilot-audit -- --out before.json             # then change the game, and
 *   npm run pilot-audit -- --compare before.json         # show what moved
 *
 * Any gameplay change reshuffles the random numbers, so a before/after difference is only real
 * when it is well above the printed noise figure.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { BountyVariant } from '../src/game/types';
import { flyDarkDepth, rateLoadout, type FlightResult } from './lib/livePilot';
import { runSharded } from './lib/parallel';
import { getPilotIds, getPilotLoadout, type PilotGroup } from './lib/pilotLoadouts';
import {
  clearRateByRating,
  findWalls,
  instantKillShare,
  medianBossOverrating,
  MAX_STRONG_INSTANT_KILL_SHARE,
  summarizeDepths,
  type DepthSummary,
  type PilotFlight,
} from './lib/pilotGates';

const args = process.argv.slice(2);
const getArg = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

const bounty = getArg('bounty') as BountyVariant | undefined;

interface Job {
  group: PilotGroup;
  pilot: string;
  depth: number;
  seed: number;
}

function parseDepths(spec: string): number[] {
  return spec.split(',').flatMap((part) => {
    const [from, to = from] = part.split('-').map(Number);
    return Array.from({ length: to - from + 1 }, (_, i) => from + i);
  });
}

const DEFAULT_DEPTHS: Record<PilotGroup, string> = {
  casual: '25-40',
  strong: '25,30,35,40,45,50',
};
const DEFAULT_FLIGHTS: Record<PilotGroup, number> = { casual: 10, strong: 5 };

function buildJobs(): Job[] {
  const only = getArg('group') as PilotGroup | undefined;
  const jobs: Job[] = [];
  for (const group of only ? [only] : (['casual', 'strong'] as const)) {
    const flights = Number(getArg('flights') ?? DEFAULT_FLIGHTS[group]);
    for (const depth of parseDepths(getArg('depths') ?? DEFAULT_DEPTHS[group])) {
      for (const pilot of getPilotIds(group)) {
        for (let n = 1; n <= flights; n += 1) {
          jobs.push({ group, pilot, depth, seed: n * 1000 + depth });
        }
      }
    }
  }
  return jobs;
}

const pct = (n: number) => `${Math.round(n * 100)}%`;

function printDepths(rows: DepthSummary[], before?: DepthSummary[]): void {
  console.log('  depth  clears        final wave  sec  alive  damage/min  main source');
  for (const r of rows) {
    const old = before?.find((b) => b.depth === r.depth);
    const change = old ? ` (was ${pct(old.clearRate)})` : '';
    console.log(
      `  D-${r.depth}  ${`${pct(r.clearRate)} of ${r.flights}${change}`.padEnd(22)} ` +
        `${pct(r.finalWaveRate).padStart(4)}  ${r.avgSec.toFixed(0).padStart(4)}  ` +
        `${r.avgAlive.toFixed(1).padStart(4)}  ${Math.round(r.damagePerMin).toString().padStart(6)}  ` +
        `${r.topSource} ${pct(r.topSourceShare)}`
    );
  }
}

async function main(): Promise<void> {
  const startedAt = Date.now();
  const flights = await runSharded<PilotFlight>(fileURLToPath(import.meta.url), args);
  const comparePath = getArg('compare');
  const before = comparePath
    ? (JSON.parse(readFileSync(comparePath, 'utf8')) as PilotFlight[])
    : undefined;
  const problems: string[] = [];

  for (const group of ['casual', 'strong'] as const) {
    const own = flights.filter((f) => f.group === group);
    if (own.length === 0) continue;
    const rows = summarizeDepths(own);
    const beforeOwn = before?.filter((f) => f.group === group);
    const clears = own.filter((f) => f.result.outcome === 'clear').length;
    const perDepth = own.length / rows.length;
    console.log(
      `\n${group.toUpperCase()} pilots: ${clears}/${own.length} clears, ` +
        `noise per depth about ±${pct(1 / Math.sqrt(perDepth))}, ` +
        `${pct(instantKillShare(own))} of enemies die within 0.1s of the first hit`
    );
    printDepths(rows, beforeOwn && summarizeDepths(beforeOwn));

    if (group === 'casual') {
      for (const wall of findWalls(rows)) {
        problems.push(
          `casual wall at D-${wall.depth}: ${pct(wall.clearRate)} clears, neighbours ${pct(wall.neighbourRate)}`
        );
      }
    } else if (instantKillShare(own) > MAX_STRONG_INSTANT_KILL_SHARE) {
      problems.push(
        `strong builds delete the screen: ${pct(instantKillShare(own))} instant kills ` +
          `(limit ${pct(MAX_STRONG_INSTANT_KILL_SHARE)})`
      );
    }
  }

  console.log('\nHangar rating vs result (both groups):');
  for (const band of clearRateByRating(flights)) {
    console.log(`  ${band.label.padEnd(10)} ${pct(band.clearRate).padStart(4)} of ${band.flights}`);
  }
  console.log(`  Rated boss DPS is ${medianBossOverrating(flights).toFixed(1)}x the live figure (median)`);

  const broken = flights.filter(
    (f): f is PilotFlight & { result: FlightResult } =>
      f.result.frameErrors.length > 0 || f.result.outcome === 'timeout'
  );
  for (const f of broken.slice(0, 5)) {
    problems.push(
      `${f.pilot} D-${f.depth} seed ${f.seed}: ${f.result.frameErrors[0]?.split('\n')[0] ?? 'stage never ended'}`
    );
  }

  const out = getArg('out');
  if (out) writeFileSync(out, JSON.stringify(flights));
  console.log('');
  for (const p of problems) console.log(`[FAIL] ${p}`);
  console.log(
    `${problems.length > 0 ? 'FAILED' : 'OK'}: ${flights.length} flights in ` +
      `${Math.round((Date.now() - startedAt) / 1000)}s`
  );
  process.exit(problems.length > 0 ? 1 : 0);
}

const shard = getArg('shard');
if (shard) {
  const [index, count] = shard.split('/').map(Number);
  const flights: PilotFlight[] = buildJobs()
    .filter((_, i) => i % count === index)
    .map((job) => {
      const loadout = getPilotLoadout(job.pilot, job.depth);
      const { rating, bossDps } = rateLoadout(loadout, job.depth);
      return {
        ...job,
        rating,
        ratedBossDps: bossDps,
        result: flyDarkDepth(loadout, job.depth, job.seed, bounty),
      };
    });
  process.stdout.write(JSON.stringify(flights));
} else {
  await main();
}
