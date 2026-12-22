/**
 * Unified 8-Scenario Ordnance Audit & Calibration CLI (Phase 0 · ORD-R1/R3/R6/R9).
 *
 * Evaluates every module in `MODULE_BLUEPRINTS` across the 8 content-shaped scenarios
 * defined in `scripts/lib/scenarios.ts`, computes combined clear scores
 * (`throughputRatio × clamp(survivalRatio, 0.5, 2.0)^K_SURVIVAL`), checks Gates G1–G10,
 * and optionally regenerates `src/game/balanceCalibration.generated.json`.
 *
 * Usage:
 *   npm run scenario-audit
 *   npm run scenario-audit -- --fast
 *   npm run scenario-audit -- --seeds=5 --strict
 *   npm run scenario-audit -- --module=hoarfrost_needle,ball_lightning --strict
 *   npm run scenario-audit -- --write-calibration
 *   npm run scenario-audit -- --write-baseline   # accept today's failures
 *
 * Known failures are listed in `scripts/fixtures/scenarioAuditBaseline.json`. A standard run fails
 * only on a failure that is not listed, or one that got more than 10% worse.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateCastPlan } from '../src/game/balanceAnalyzer';
import balanceCalibrationSeed from '../src/game/balanceCalibration.generated.json';
import { createModuleItem, createWeaponItem, MODULE_BLUEPRINTS } from '../src/game/catalog';
import { compileCastPlan } from '../src/game/chainCompiler';
import {
  ALL_SCENARIO_IDS,
  MODULE_ROLES,
  type ModuleRole,
  type ScenarioId,
} from '../src/game/moduleRoles';
import type { CastPlan, ModuleItem, ModuleKind } from '../src/game/types';
import {
  collectScenarioMetrics as _unused,
  computeClearScore,
  geometricMean,
  median,
  type ScenarioRunMetrics,
} from './lib/metrics';
import { buildForkedSlots, FORKED_PRESETS } from './lib/forkedPresets';
import { runScenarioSimulation, SCENARIOS } from './lib/scenarios';

void _unused;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CALIBRATION_OUT_PATH = path.resolve(
  __dirname,
  '../src/game/balanceCalibration.generated.json'
);

const BASELINE_PATH = path.resolve(__dirname, 'fixtures/scenarioAuditBaseline.json');
/** How much worse a known failure may get before it counts as a regression. */
const BASELINE_TOLERANCE = 1.1;

const DEFAULT_SEEDS = 3;
const REF_LEVEL = 55;
const REF_PAYLOAD_IDS = [
  'rivet_bolt',
  'flak_canister',
  'arc_spark',
  'napalm_canister',
  'soul_shard_lance',
] as const;

interface CliOptions {
  strict: boolean;
  writeCalibration: boolean;
  writeBaseline: boolean;
  fast: boolean;
  seeds: number;
  durationOverrideSec?: number;
  moduleFilter: Set<string> | null;
  includeSupports: boolean;
}

function parseArgs(argv: string[]): CliOptions {
  let strict = false;
  let writeCalibration = false;
  let writeBaseline = false;
  let fast = false;
  let seeds = DEFAULT_SEEDS;
  let durationOverrideSec: number | undefined;
  let moduleFilter: Set<string> | null = null;
  let includeSupports = true;

  for (const arg of argv) {
    if (arg === '--strict') strict = true;
    else if (arg === '--write-calibration') writeCalibration = true;
    else if (arg === '--write-baseline') writeBaseline = true;
    else if (arg === '--fast') {
      fast = true;
      seeds = 1;
      durationOverrideSec = 8;
    } else if (arg === '--projectiles-only') {
      includeSupports = false;
    } else if (arg.startsWith('--seeds=')) {
      const n = Number(arg.slice('--seeds='.length));
      if (Number.isFinite(n) && n >= 1) seeds = Math.floor(n);
    } else if (arg.startsWith('--duration=')) {
      const d = Number(arg.slice('--duration='.length));
      if (Number.isFinite(d) && d >= 2) durationOverrideSec = d;
    } else if (arg.startsWith('--module=')) {
      const raw = arg.slice('--module='.length);
      const ids = raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (ids.length > 0) moduleFilter = new Set(ids);
    }
  }

  return {
    strict,
    writeCalibration,
    writeBaseline,
    fast,
    seeds,
    durationOverrideSec,
    moduleFilter,
    includeSupports,
  };
}

function makeReferenceWeapon() {
  return createWeaponItem('clockwork_rotary', 'ace', {
    forcedSlots: 8,
    forcedLockedSlots: {},
    itemLevel: REF_LEVEL,
  });
}

function buildPlan(slotIds: string[]): CastPlan {
  const weapon = makeReferenceWeapon();
  const slotted: Record<number, ModuleItem | null> = {};
  for (let i = 0; i < slotIds.length; i += 1) {
    slotted[i] = createModuleItem(slotIds[i], 'ace', false, REF_LEVEL);
  }
  return compileCastPlan(weapon, slotted);
}

function aggregateMetrics(runs: ScenarioRunMetrics[]): ScenarioRunMetrics {
  return {
    elapsedSec: median(runs.map((r) => r.elapsedSec)),
    damageDealt: median(runs.map((r) => r.damageDealt)),
    dps: median(runs.map((r) => r.dps)),
    kills: median(runs.map((r) => r.kills)),
    timeToClear: median(runs.map((r) => r.timeToClear)),
    throughput: median(runs.map((r) => r.throughput)),
    hullDamageTaken: median(runs.map((r) => r.hullDamageTaken)),
    enemyShotsFired: median(runs.map((r) => r.enemyShotsFired)),
    contactHits: median(runs.map((r) => r.contactHits)),
    childVolleysP50: median(runs.map((r) => r.childVolleysP50)),
    childVolleysP95: Math.max(...runs.map((r) => r.childVolleysP95)),
    childVolleysMax: Math.max(...runs.map((r) => r.childVolleysMax)),
    statusAppsPerSec: median(runs.map((r) => r.statusAppsPerSec)),
    freezeUptimeRegular: Math.max(...runs.map((r) => r.freezeUptimeRegular)),
    bulletsSlowed: median(runs.map((r) => r.bulletsSlowed)),
    angleCoverageDeg: median(runs.map((r) => r.angleCoverageDeg)),
    peakActiveBullets: Math.max(...runs.map((r) => r.peakActiveBullets)),
    sawNaN: runs.some((r) => r.sawNaN),
  };
}

function runAveraged(
  plan: CastPlan,
  scenarioId: ScenarioId,
  seeds: number,
  durationOverrideSec?: number
): ScenarioRunMetrics {
  const runs: ScenarioRunMetrics[] = [];
  for (let s = 0; s < seeds; s += 1) {
    runs.push(
      runScenarioSimulation(plan, scenarioId, 1337 + s * 97, {
        level: REF_LEVEL,
        durationSec: durationOverrideSec,
      })
    );
  }
  return aggregateMetrics(runs);
}

interface ModuleScenarioResult {
  archetypeId: string;
  name: string;
  kind: ModuleKind;
  projectileType?: string;
  role: ModuleRole;
  metrics: Record<ScenarioId, ScenarioRunMetrics>;
  clearScores: Record<ScenarioId, number>;
  geoMeanScore: number;
  carrierP95Volleys: number;
  carrierStatusPerSec: number;
  hasNaN: boolean;
}

interface GateFinding {
  gate: string;
  archetypeId: string;
  detail: string;
  severity: 'fail' | 'warn';
  scenario?: ScenarioId;
  /** How far past the limit, larger is worse. Omitted for yes/no gates. */
  size?: number;
}

const findingKey = (f: GateFinding) => [f.gate, f.archetypeId, f.scenario].filter(Boolean).join(' ');

/** Failures that are not in the accepted baseline, or grew past its tolerance. */
function findRegressions(fails: GateFinding[], baseline: Record<string, number>): GateFinding[] {
  return fails.filter((f) => {
    const known = baseline[findingKey(f)];
    return known === undefined || (f.size ?? 1) > known * BASELINE_TOLERANCE;
  });
}

function clampRatio(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 1;
  return Number(Math.max(0.25, Math.min(4.0, val)).toFixed(4));
}

function fmt(n: number): string {
  return n.toFixed(2).padStart(5);
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const startedAt = Date.now();
  const refWeapon = makeReferenceWeapon();

  const allBlueprints = Object.values(MODULE_BLUEPRINTS).filter((bp) => {
    if (!opts.includeSupports && bp.kind !== 'projectile') return false;
    if (opts.moduleFilter && !opts.moduleFilter.has(bp.archetypeId)) return false;
    return true;
  });

  console.log(
    `Winghound 8-Scenario Audit — ${allBlueprints.length} modules, ${opts.seeds} seed(s), ` +
      `${opts.fast ? 'fast (8s)' : 'standard'} mode, ${opts.strict ? 'STRICT' : 'report-only'}`
  );

  // Run baseline reference projectile (Rivet Bolt) to compare shot-reduction budget (G9)
  const baselinePlan = buildPlan(['tri_fan', 'heavy_brass', 'rivet_bolt']);
  const baselineMetrics = {} as Record<ScenarioId, ScenarioRunMetrics>;
  for (const sc of ALL_SCENARIO_IDS) {
    baselineMetrics[sc] = runAveraged(baselinePlan, sc, opts.seeds, opts.durationOverrideSec);
  }

  const results: ModuleScenarioResult[] = [];
  const findings: GateFinding[] = [];

  for (const bp of allBlueprints) {
    const role: ModuleRole = MODULE_ROLES[bp.archetypeId] ?? {
      archetypeId: bp.archetypeId,
      role: 'generalist',
      strongIn: [],
      weakIn: [],
      identity: '',
      lever: '',
    };

    const metrics = {} as Record<ScenarioId, ScenarioRunMetrics>;
    let carrierP95Volleys = 0;
    let carrierStatusPerSec = 0;
    let hasNaN = false;

    if (bp.kind === 'projectile') {
      const directPlan = buildPlan(['tri_fan', 'heavy_brass', bp.archetypeId]);
      for (const sc of ALL_SCENARIO_IDS) {
        const m = runAveraged(directPlan, sc, opts.seeds, opts.durationOverrideSec);
        metrics[sc] = m;
        if (m.sawNaN) hasNaN = true;
      }
      // Carrier harness for G8 proc budget: [PROJECTILE] -> HIT -> 3x -> RVT
      const carrierPlan = buildPlan([bp.archetypeId, 'on_hit_trigger', 'tri_fan', 'rivet_bolt']);
      const carrierRun = runScenarioSimulation(carrierPlan, 'pack_front', 1337, {
        level: REF_LEVEL,
        durationSec: Math.min(8, opts.durationOverrideSec ?? 8),
      });
      carrierP95Volleys = carrierRun.childVolleysP95;
      carrierStatusPerSec = carrierRun.statusAppsPerSec;
      if (carrierRun.sawNaN) hasNaN = true;
    } else if (bp.kind === 'modifier') {
      for (const sc of ALL_SCENARIO_IDS) {
        const payloadRuns = REF_PAYLOAD_IDS.map((pid) => {
          const p = buildPlan(['tri_fan', bp.archetypeId, pid]);
          return runScenarioSimulation(p, sc, 1337, {
            level: REF_LEVEL,
            durationSec: Math.min(opts.durationOverrideSec ?? 10, 10),
          });
        });
        const agg: ScenarioRunMetrics = {
          ...aggregateMetrics(payloadRuns),
          throughput: geometricMean(payloadRuns.map((r) => Math.max(0.01, r.throughput))),
          dps: geometricMean(payloadRuns.map((r) => Math.max(0.01, r.dps))),
        };
        metrics[sc] = agg;
        if (agg.sawNaN) hasNaN = true;
      }
      carrierP95Volleys = Math.max(...ALL_SCENARIO_IDS.map((sc) => metrics[sc].childVolleysP95));
      carrierStatusPerSec = Math.max(...ALL_SCENARIO_IDS.map((sc) => metrics[sc].statusAppsPerSec));
    } else {
      // Trigger harness: [PAYLOAD] -> [TRIGGER] -> 3x -> RVT
      const triggerPlan = buildPlan(['rivet_bolt', bp.archetypeId, 'tri_fan', 'rivet_bolt']);
      for (const sc of ALL_SCENARIO_IDS) {
        const m = runAveraged(triggerPlan, sc, opts.seeds, opts.durationOverrideSec);
        metrics[sc] = m;
        if (m.sawNaN) hasNaN = true;
      }
      carrierP95Volleys = Math.max(...ALL_SCENARIO_IDS.map((sc) => metrics[sc].childVolleysP95));
      carrierStatusPerSec = Math.max(...ALL_SCENARIO_IDS.map((sc) => metrics[sc].statusAppsPerSec));
    }

    results.push({
      archetypeId: bp.archetypeId,
      name: bp.name,
      kind: bp.kind,
      projectileType: bp.projectileType,
      role,
      metrics,
      clearScores: {
        boss: 1,
        pack_front: 1,
        ring_360: 1,
        divers: 1,
        armored: 1,
        snipers: 1,
        bullet_hell: 1,
        boss_adds: 1,
      },
      geoMeanScore: 1,
      carrierP95Volleys,
      carrierStatusPerSec,
      hasNaN,
    });
  }

  // Compute per-kind medians & clearScores
  const kinds: ModuleKind[] = ['projectile', 'modifier', 'trigger'];
  for (const kind of kinds) {
    const group = results.filter((r) => r.kind === kind);
    if (group.length === 0) continue;

    for (const sc of ALL_SCENARIO_IDS) {
      const def = SCENARIOS[sc];
      const throughputPool =
        kind === 'projectile'
          ? group.filter((r) => r.role.role !== 'utility').map((r) => r.metrics[sc].throughput)
          : group.map((r) => r.metrics[sc].throughput);
      const medT = median(throughputPool.length > 0 ? throughputPool : group.map((r) => r.metrics[sc].throughput));
      const medHull = median(group.map((r) => r.metrics[sc].hullDamageTaken));

      for (const r of group) {
        r.clearScores[sc] = computeClearScore(
          r.metrics[sc].throughput,
          medT,
          r.metrics[sc].hullDamageTaken,
          medHull,
          def.useSurvivalScore
        );
      }
    }

    for (const r of group) {
      r.geoMeanScore = geometricMean(ALL_SCENARIO_IDS.map((sc) => r.clearScores[sc]));
    }
  }

  // Evaluate Gates G1–G9 (report-only unless --strict)
  for (const r of results) {
    if (r.hasNaN) {
      findings.push({
        gate: 'NaN',
        archetypeId: r.archetypeId,
        detail: 'Simulation produced NaN metrics',
        severity: 'fail',
      });
    }

    // G1 Power
    const g1Floor = r.role.role === 'enabler' || r.role.role === 'payoff' ? 0.75 : 0.85;
    if (results.length >= 4 && (r.geoMeanScore < g1Floor || r.geoMeanScore > 1.15)) {
      findings.push({
        gate: 'G1',
        archetypeId: r.archetypeId,
        detail: `geoMean ${r.geoMeanScore.toFixed(2)} outside [${g1Floor.toFixed(2)}, 1.15]`,
        severity: 'fail',
        size: Math.max(r.geoMeanScore, 1 / Math.max(0.01, r.geoMeanScore)),
      });
    }

    // G3 Ceiling
    if (results.length >= 4) {
      for (const sc of ALL_SCENARIO_IDS) {
        if (r.clearScores[sc] > 1.6) {
          findings.push({
            gate: 'G3',
            archetypeId: r.archetypeId,
            detail: `${sc} clearScore ${r.clearScores[sc].toFixed(2)} > 1.60 ceiling`,
            severity: 'fail',
            scenario: sc,
            size: r.clearScores[sc],
          });
        }
      }
    }

    // G4 Weakness (specialists, payoffs, utility)
    if (
      results.length >= 4 &&
      (r.role.role === 'specialist' || r.role.role === 'payoff' || r.role.role === 'utility')
    ) {
      for (const sc of r.role.weakIn) {
        if (r.clearScores[sc] > 0.85) {
          findings.push({
            gate: 'G4',
            archetypeId: r.archetypeId,
            detail: `declared weakIn ${sc} scored ${r.clearScores[sc].toFixed(2)} (> 0.85)`,
            severity: 'warn',
          });
        }
      }
    }

    // G8 Proc budget (ORD-R6)
    if (r.carrierP95Volleys > 12) {
      findings.push({
        gate: 'G8',
        archetypeId: r.archetypeId,
        detail: `carrier childVolleysP95 ${r.carrierP95Volleys.toFixed(1)} > 12`,
        severity: 'fail',
        size: r.carrierP95Volleys,
      });
    }
    if (r.carrierStatusPerSec > 40) {
      findings.push({
        gate: 'G8',
        archetypeId: r.archetypeId,
        detail: `statusAppsPerSec ${r.carrierStatusPerSec.toFixed(1)} > 40`,
        severity: 'fail',
        size: r.carrierStatusPerSec,
      });
    }

    // G9 Suppression budget (ORD-R3)
    const maxFreeze = Math.max(...ALL_SCENARIO_IDS.map((sc) => r.metrics[sc].freezeUptimeRegular));
    if (maxFreeze > 0.35) {
      findings.push({
        gate: 'G9',
        archetypeId: r.archetypeId,
        detail: `freezeUptimeRegular ${maxFreeze.toFixed(2)} > 0.35`,
        severity: 'fail',
        size: maxFreeze,
      });
    }
    const basePackShots = baselineMetrics.pack_front.enemyShotsFired;
    if (basePackShots > 0 && r.metrics.pack_front.enemyShotsFired < basePackShots * 0.75) {
      findings.push({
        gate: 'G9',
        archetypeId: r.archetypeId,
        detail: `pack_front enemyShotsFired dropped below 75% of baseline`,
        severity: 'warn',
      });
    }
  }

  // G7 Non-dominance within same kind (only meaningful when full kind is present)
  for (const kind of kinds) {
    const group = results.filter((r) => r.kind === kind);
    if (group.length < 4) continue;
    for (let i = 0; i < group.length; i += 1) {
      for (let j = 0; j < group.length; j += 1) {
        if (i === j) continue;
        const a = group[i];
        const b = group[j];
        const dominates = ALL_SCENARIO_IDS.every(
          (sc) => a.clearScores[sc] >= 1.05 * b.clearScores[sc]
        );
        if (dominates) {
          findings.push({
            gate: 'G7',
            archetypeId: `${a.archetypeId}>${b.archetypeId}`,
            detail: `${a.archetypeId} >= 1.05× ${b.archetypeId} in all 8 scenarios`,
            severity: 'fail',
          });
        }
      }
    }
  }

  // Print compact matrix table
  console.log('\nModule                  Role        Geo   boss  pack  ring  dive  armr  snip  bhel  b+ad  p95v  frz');
  console.log('----------------------  ----------  ----  ----  ----  ----  ----  ----  ----  ----  ----  ----  ----');
  for (const r of results) {
    const idCol = r.archetypeId.padEnd(22).slice(0, 22);
    const roleCol = r.role.role.padEnd(10).slice(0, 10);
    const maxFrz = Math.max(...ALL_SCENARIO_IDS.map((sc) => r.metrics[sc].freezeUptimeRegular));
    console.log(
      `${idCol}  ${roleCol}  ${r.geoMeanScore.toFixed(2).padStart(4)} ` +
        `${fmt(r.clearScores.boss)} ${fmt(r.clearScores.pack_front)} ${fmt(r.clearScores.ring_360)} ` +
        `${fmt(r.clearScores.divers)} ${fmt(r.clearScores.armored)} ${fmt(r.clearScores.snipers)} ` +
        `${fmt(r.clearScores.bullet_hell)} ${fmt(r.clearScores.boss_adds)} ` +
        `${r.carrierP95Volleys.toFixed(1).padStart(5)} ${maxFrz.toFixed(2).padStart(4)}`
    );
  }

  // Forked Frame presets: reported apart from the module matrix so they never move module medians
  if (!opts.moduleFilter) {
    console.log('\nForked Frame presets (throughput)        boss    pack    ring    dive    armr    snip    bhel    b+ad   p95v  peakB');
    for (const preset of FORKED_PRESETS) {
      const weapon = createWeaponItem(preset.archetypeId, 'ace', {
        forcedSlots: 9,
        forcedLockedSlots: {},
        itemLevel: REF_LEVEL,
      });
      const plan = compileCastPlan(weapon, buildForkedSlots(weapon, preset.stem, preset.lanes));
      const runs = ALL_SCENARIO_IDS.map((sc) =>
        runAveraged(plan, sc, opts.seeds, opts.durationOverrideSec)
      );
      const p95 = Math.max(...runs.map((r) => r.childVolleysP95));
      const peak = Math.max(...runs.map((r) => r.peakActiveBullets));
      console.log(
        `${preset.label.padEnd(37)}${runs.map((r) => r.throughput.toFixed(0).padStart(8)).join('')}` +
          `${p95.toFixed(1).padStart(7)}${String(peak).padStart(7)}`
      );
      if (runs.some((r) => r.sawNaN)) {
        findings.push({ gate: 'NaN', archetypeId: preset.archetypeId, detail: 'Simulation produced NaN metrics', severity: 'fail' });
      }
      if (p95 > 12) {
        findings.push({ gate: 'G8', archetypeId: preset.archetypeId, detail: `preset childVolleysP95 ${p95.toFixed(1)} > 12`, severity: 'fail' });
      }
    }
  }

  // Optional calibration write
  if (opts.writeCalibration) {
    const nextCalibration = {
      generatedAt: new Date().toISOString(),
      version: '1.17.0',
      multicastContact: { ...balanceCalibrationSeed.multicastContact },
      projectiles: { ...balanceCalibrationSeed.projectiles } as Record<
        string,
        { bossLiveToStatic: number; packFrontLiveToStatic: number }
      >,
    };

    for (const r of results) {
      if (r.kind !== 'projectile' || !r.projectileType) continue;
      const plan = buildPlan(['tri_fan', 'heavy_brass', r.archetypeId]);
      const staticEval = evaluateCastPlan(plan, refWeapon, REF_LEVEL);
      const bossRatio = clampRatio(r.metrics.boss.dps / Math.max(1, staticEval.singleTargetDps));
      const packRatio = clampRatio(r.metrics.pack_front.dps / Math.max(1, staticEval.swarmDps));
      nextCalibration.projectiles[r.projectileType] = {
        bossLiveToStatic: bossRatio,
        packFrontLiveToStatic: packRatio,
      };
    }

    fs.writeFileSync(CALIBRATION_OUT_PATH, JSON.stringify(nextCalibration, null, 2) + '\n', 'utf8');
    console.log(`\nWrote calibration to ${path.relative(process.cwd(), CALIBRATION_OUT_PATH)}`);
  }

  const fails = findings.filter((f) => f.severity === 'fail');
  const warns = findings.filter((f) => f.severity === 'warn');
  console.log(
    `\nSummary: ${fails.length} fail(s), ${warns.length} warning(s) in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`
  );
  // The baseline only fits the standard run: other seeds, durations or module sets score differently.
  const isStandardRun =
    !opts.fast &&
    opts.seeds === DEFAULT_SEEDS &&
    opts.durationOverrideSec === undefined &&
    !opts.moduleFilter &&
    opts.includeSupports;
  if (opts.writeBaseline) {
    if (!isStandardRun) throw new Error('--write-baseline needs a standard run (no other options)');
    const next = Object.fromEntries(
      fails.map((f) => [findingKey(f), Number((f.size ?? 1).toFixed(3))])
    );
    fs.writeFileSync(BASELINE_PATH, JSON.stringify(next, null, 2) + '\n', 'utf8');
    console.log(`Accepted ${fails.length} known failure(s) in ${path.relative(process.cwd(), BASELINE_PATH)}`);
    return;
  }

  let shown = findings;
  if (isStandardRun && !opts.strict) {
    const baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8')) as Record<string, number>;
    const failKeys = new Set(fails.map(findingKey));
    const fixed = Object.keys(baseline).filter((key) => !failKeys.has(key));
    shown = findRegressions(fails, baseline);
    console.log(
      `${shown.length > 0 ? 'FAILED' : 'OK'}: ${shown.length} new or worse failure(s), ` +
        `${fails.length - shown.length} known`
    );
    if (fixed.length > 0) {
      console.log(`  ${fixed.length} known failure(s) no longer occur; run --write-baseline to drop them`);
    }
    if (shown.length > 0) process.exitCode = 1;
  }
  for (const f of shown.slice(0, 40)) {
    console.log(`  [${f.severity.toUpperCase()} ${f.gate}] ${f.archetypeId}: ${f.detail}`);
  }
  if (shown.length > 40) {
    console.log(`  ... and ${shown.length - 40} more finding(s)`);
  }

  if (opts.strict && fails.length > 0) {
    process.exitCode = 1;
  }
}

main();
