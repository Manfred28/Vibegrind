/**
 * Exact-parity check for refactors of the engine and ordnance code.
 *
 *   npm run engine-trace -- --out before.json      # on the base commit
 *   npm run engine-trace -- --compare before.json  # after the refactor
 *
 * Split over processes with `--shard 1/4` ... `--shard 4/4` (use one file per shard).
 *
 * Not a regression baseline: any intended gameplay change shifts the digests, so the file is
 * never committed.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import {
  buildEngineTraceCases,
  type EngineTraceResult,
  runEngineTrace,
} from './lib/headlessEngine';
import { installSeededRandom } from './lib/scenarios';

const args = process.argv.slice(2);
const getArg = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const frames = Number(getArg('frames') ?? 1800);
const seed = Number(getArg('seed') ?? 1);
const only = getArg('only');
const [shard, shards] = (getArg('shard') ?? '1/1').split('/').map(Number);

const restore = installSeededRandom(seed);
const cases = buildEngineTraceCases().filter(
  (c, i) => i % shards === shard - 1 && (!only || c.id.includes(only))
);
restore();

const results: EngineTraceResult[] = cases.map((c, i) =>
  runEngineTrace(c, { seed: seed + i, frames })
);
let failed = false;
for (const r of results) {
  if (r.frameErrors.length > 0 || !r.playerFinite) {
    failed = true;
    console.log(`[FAIL] ${r.id}: ${r.frameErrors.length} frame error(s) ${r.frameErrors[0] ?? ''}`);
  }
}

const out = getArg('out');
if (out) {
  writeFileSync(out, JSON.stringify({ frames, seed, results }, null, 1));
  console.log(`Wrote ${results.length} traces to ${out}`);
}

const compare = getArg('compare');
if (compare) {
  const base = JSON.parse(readFileSync(compare, 'utf8')) as {
    frames: number;
    seed: number;
    results: EngineTraceResult[];
  };
  if (base.frames !== frames || base.seed !== seed) {
    throw new Error(`Baseline used frames=${base.frames} seed=${base.seed}`);
  }
  for (const r of results) {
    const before = base.results.find((b) => b.id === r.id);
    const at = before ? r.checkpoints.findIndex((c, i) => c !== before.checkpoints[i]) : 0;
    if (at >= 0) {
      failed = true;
      console.log(`[DIFF] ${r.id}: ${before ? `first differs at checkpoint ${at}` : 'not in baseline'}`);
    }
  }
}

const total = (pick: (r: EngineTraceResult) => number) => results.reduce((n, r) => n + pick(r), 0);
console.log(
  `${failed ? 'FAILED' : 'OK'}: ${results.length} engine traces x ${frames} frames, ` +
    `${total((r) => r.kills)} kills, ${total((r) => r.events.onVictoryReady ?? 0)} victories, ` +
    `${total((r) => r.events.onGameOver ?? 0)} deaths`
);
process.exit(failed ? 1 : 0);
