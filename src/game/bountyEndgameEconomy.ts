/**
 * Phase 4 audit model (BOUNTY_FORGE_WORKSHOP.md §8.4, §10 Q6): how much do endgame Bounties add
 * to an A-tier pilot's hourly Abyssal Shards / Solar Seals, over mixed play at the writ rates
 * of §8.1? Target band: +15–25% per currency.
 *
 * Analytic, not a simulation (the headless harness doesn't run full Maw descents). Shared by
 * `npm run balance` and `src/game/__tests__/bountyPillars.test.ts`. Assumptions are explicit
 * fields of `ENDGAME_ECONOMY_ASSUMPTIONS` so the balance report prints them.
 *
 * Model: the pilot farms one pillar. Each pillar run rolls the writ table per cleared stage /
 * depth (shared pity, steady state). Every writ becomes one contract on the same pillar
 * (offers spread across pillars, so one is always there) and displaces run time. Contract
 * sorties never roll writs. Hourly rate with Bounties:
 *   (S_run + w · p_clear · X) / (T_run + w · T_contract)   vs   S_run / T_run
 * where w = writs per run and X = strongbox extras per contract.
 */
import {
  getContractStrongboxExtras,
  getMawContractStageIds,
  LIGHT_CONTRACT_SEAL_MULT,
  MAW_CONTRACT_SHARD_MULT,
  PILLAR_WARRANT_PITY_MAX_STEPS,
  getStageWarrantChance,
} from './bountyPillars';
import { formatEternalLightStageId, getEternalLightMobSealDrop, getEternalLightStageSealReward } from './eternalLight';
import { getMawBossShardJackpot, getMawDepthWaveShardPool, isMawBossDepth } from './mawUpgrades';
import type { EternalLightCrown } from './types';

export const ENDGAME_ECONOMY_ASSUMPTIONS = {
  /** A-tier one-attempt clear rate on contracts (failure forfeits the extras). */
  contractClearRate: 0.85,
  maw: {
    /** Mid-endgame descent: Drop-Winch R2 start, extract after the M-20 Charybdis. */
    startDepth: 11,
    endDepth: 20,
    bestClearedDepth: 20,
    tauntTier: 1 as 0 | 1 | 2 | 3,
    /** Shard Yield refit R4 (+60%). Applies to contracts too; taunt/catalysts/bargains don't. */
    shardYieldMult: 1.6,
    harvestDepthSec: 75,
    charybdisDepthSec: 150,
    runOverheadSec: 60,
    /** One Charybdis-depth contract sortie (1 wave + boss, briefing, debrief). */
    contractSec: 270,
  },
  light: {
    crown: 3 as EternalLightCrown,
    /** Repeat clears of L-1..L-9 in rotation (L-10 is Signet-gated, rolls no writ). */
    stages: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    runSec: 270,
    runOverheadSec: 45,
    contractSec: 285,
    /** Kills per normal clear feeding per-kill Seal drops. */
    regularKills: 30,
    eliteKills: 5,
    /**
     * Stage-clear Seals are credited twice in the current code (engine `bankFloorSeals(true)`
     * pickup + `recordStageClear`); the model reproduces the live rate (see docs/decisions/0008).
     */
    stageRewardCreditedTimes: 2,
  },
} as const;

/** Steady-state expected writs per run for a repeating sequence of stages (shared pity). */
export function expectedWritsPerCycle(
  stages: ReadonlyArray<Parameters<typeof getStageWarrantChance>[0]>,
  warmupCycles = 40
): number {
  // Distribution over pity steps 0..MAX (beyond MAX the chance no longer grows).
  let dist = new Array(PILLAR_WARRANT_PITY_MAX_STEPS + 1).fill(0);
  dist[0] = 1;
  let writs = 0;
  for (let cycle = 0; cycle <= warmupCycles; cycle += 1) {
    writs = 0;
    for (const stage of stages) {
      const next = new Array(dist.length).fill(0);
      for (let k = 0; k < dist.length; k += 1) {
        if (dist[k] === 0) continue;
        const p = getStageWarrantChance(stage, k) ?? 0;
        writs += dist[k] * p;
        next[0] += dist[k] * p;
        next[Math.min(dist.length - 1, k + 1)] += dist[k] * (1 - p);
      }
      dist = next;
    }
  }
  return writs;
}

export interface CurrencyBandResult {
  currency: 'shards' | 'seals';
  perRun: number;
  runSec: number;
  writsPerRun: number;
  extrasPerContract: number;
  contractSec: number;
  hourlyWithout: number;
  hourlyWith: number;
  /** Fractional increase (0.2 = +20%). */
  uplift: number;
}

export function estimateMawShardBand(mult = MAW_CONTRACT_SHARD_MULT): CurrencyBandResult {
  const a = ENDGAME_ECONOMY_ASSUMPTIONS.maw;
  let perRun = 0;
  let runSec = a.runOverheadSec;
  const stages: Array<Parameters<typeof getStageWarrantChance>[0]> = [];
  for (let d = a.startDepth; d <= a.endDepth; d += 1) {
    const boss = isMawBossDepth(d);
    // Charybdis depths pay the jackpot only (no harvest waves); harvest depths pay the wave pool.
    perRun += boss
      ? getMawBossShardJackpot(d, a.shardYieldMult, a.tauntTier)
      : getMawDepthWaveShardPool(d, a.shardYieldMult, a.tauntTier);
    runSec += boss ? a.charybdisDepthSec : a.harvestDepthSec;
    stages.push({ isFinalMaw: true, mawDepth: d });
  }
  const writsPerRun = expectedWritsPerCycle(stages);
  const contractIds = getMawContractStageIds(a.bestClearedDepth);
  const extras =
    contractIds.reduce(
      (sum, id) => sum + getContractStrongboxExtras(id, { shardYieldMult: a.shardYieldMult, mawShardMult: mult }).shards,
      0
    ) / Math.max(1, contractIds.length);
  return finishBand('shards', perRun, runSec, writsPerRun, extras, a.contractSec);
}

export function estimateLightSealBand(mult = LIGHT_CONTRACT_SEAL_MULT): CurrencyBandResult {
  const a = ENDGAME_ECONOMY_ASSUMPTIONS.light;
  let totalSeals = 0;
  let totalSec = 0;
  let totalExtras = 0;
  const stages: Array<Parameters<typeof getStageWarrantChance>[0]> = [];
  for (const s of a.stages) {
    const isHerald = s === 5;
    const stageReward = getEternalLightStageSealReward(s, a.crown, false).baseSeals * a.stageRewardCreditedTimes;
    const mobs =
      a.regularKills * getEternalLightMobSealDrop(a.crown, 'regular') +
      a.eliteKills * getEternalLightMobSealDrop(a.crown, 'elite') +
      getEternalLightMobSealDrop(a.crown, isHerald ? 'boss' : 'miniboss');
    totalSeals += stageReward + mobs;
    totalSec += a.runSec + a.runOverheadSec;
    totalExtras += getContractStrongboxExtras(formatEternalLightStageId(s, a.crown), { lightSealMult: mult }).seals;
    stages.push({ isEternalLight: true, lightStageIndex: s });
  }
  const n = a.stages.length;
  const writsPerRun = expectedWritsPerCycle(stages) / n;
  return finishBand('seals', totalSeals / n, totalSec / n, writsPerRun, totalExtras / n, a.contractSec);
}

function finishBand(
  currency: 'shards' | 'seals',
  perRun: number,
  runSec: number,
  writsPerRun: number,
  extrasPerContract: number,
  contractSec: number
): CurrencyBandResult {
  const p = ENDGAME_ECONOMY_ASSUMPTIONS.contractClearRate;
  const hourlyWithout = (perRun / runSec) * 3600;
  const hourlyWith = ((perRun + writsPerRun * p * extrasPerContract) / (runSec + writsPerRun * contractSec)) * 3600;
  return {
    currency,
    perRun,
    runSec,
    writsPerRun,
    extrasPerContract,
    contractSec,
    hourlyWithout,
    hourlyWith,
    uplift: hourlyWith / hourlyWithout - 1,
  };
}

export const ENDGAME_CURRENCY_BAND = { min: 0.15, max: 0.25 } as const;
