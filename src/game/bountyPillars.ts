/**
 * Bounties across the endgame (BOUNTY_FORGE_WORKSHOP.md §8, Phase 4).
 *
 * Pure helpers shared by the writ roller, the engine hook, the UI and the balance script:
 *  - contract stage pools per pillar (Endless Dark / Final Maw / Eternal Light, §8.2);
 *  - the end-of-run Sealed Writ drop table with shared pity (§8.1);
 *  - endgame strongbox extras: Abyssal Shards on Maw contracts, Solar Seals on Light
 *    contracts (§8.4), forfeited with the strongbox on failure.
 *
 * Every random roll takes an `rng` so tests and audits can seed it.
 */
import { getWarrantDropChance, getBountyPillarForStageId, isBountyEligibleStageId } from './bounties';
import { getStageById, type StageConfig } from './campaign';
import {
  formatEternalLightStageId,
  getEternalLightStageSealReward,
  parseEternalLightStageId,
} from './eternalLight';
import {
  getMawAreaLevel,
  getMawBossShardJackpot,
  getMawDepthWaveShardPool,
  isMawBossDepth,
  MAW_BOSS_DEPTH_INTERVAL,
} from './mawUpgrades';
import type { BountyPillar, EternalLightCrown, EternalLightProgressState, MawProgressState } from './types';

export { getBountyPillarForStageId };

// ==================== PILLAR META (UI) ====================

export const BOUNTY_PILLAR_META: Record<
  BountyPillar,
  { label: string; badge: string; accentHex: string; currencyLabel?: string }
> = {
  dark: { label: 'Endless Dark', badge: 'DARK', accentHex: '#A78BFA' },
  maw: { label: 'Final Maw', badge: 'MAW', accentHex: '#2DD4BF', currencyLabel: 'Abyssal Shards' },
  light: { label: 'Eternal Light', badge: 'SPIRE', accentHex: '#F6D57A', currencyLabel: 'Solar Seals' },
};

/** Area level shown on a contract badge (the level the contract scales from for maw/light). */
export function getContractStageAreaLevel(stageId: string): number {
  return getStageById(stageId).areaLevel;
}

// ==================== CONTRACT STAGE POOLS (§8.2) ====================

/** Maw contracts target a Charybdis depth among the player's last 15 cleared depths. */
export const MAW_CONTRACT_DEPTH_WINDOW = 15;

export function getMawContractStageIds(bestClearedDepth: number): string[] {
  const best = Math.max(0, Math.floor(bestClearedDepth));
  if (best < MAW_BOSS_DEPTH_INTERVAL) return [];
  const lowest = Math.max(1, best - MAW_CONTRACT_DEPTH_WINDOW + 1);
  const out: string[] = [];
  for (let d = lowest; d <= best; d += 1) {
    if (isMawBossDepth(d)) out.push(`maw-${d}`);
  }
  return out;
}

/**
 * Crown Light contracts are posted on: the highest unlocked Crown, falling back to the highest
 * Crown with a cleared stage 1–9 (a freshly unlocked Crown has nothing cleared yet).
 */
export function getLightContractCrown(
  lightProgress: Pick<EternalLightProgressState, 'highestUnlockedCrown' | 'clearedByCrown'>
): EternalLightCrown | null {
  for (let c = lightProgress.highestUnlockedCrown; c >= 1; c -= 1) {
    const cleared = lightProgress.clearedByCrown[c as EternalLightCrown] ?? [];
    if (cleared.some((s) => s >= 1 && s <= 9)) return c as EternalLightCrown;
  }
  return null;
}

/** Cleared Spire stages 1–9 of that Crown. Solarius' Crown of Dawn (L-10) is never a target. */
export function getLightContractStageIds(
  lightProgress: Pick<EternalLightProgressState, 'highestUnlockedCrown' | 'clearedByCrown'>
): string[] {
  const crown = getLightContractCrown(lightProgress);
  if (!crown) return [];
  const cleared = [...new Set(lightProgress.clearedByCrown[crown] ?? [])]
    .filter((s) => s >= 1 && s <= 9)
    .sort((a, b) => a - b);
  return cleared.map((s) => formatEternalLightStageId(s, crown));
}

/** Act and Endless Dark stage ids from the cleared list (Spire/Maw ids belong to their own pools). */
export function getDarkContractStageIds(clearedStageIds: readonly string[]): string[] {
  return clearedStageIds.filter(
    (id) => getBountyPillarForStageId(id) === 'dark' && isBountyEligibleStageId(id)
  );
}

export interface BountyStagePools {
  dark: string[];
  maw: string[];
  light: string[];
}

export function buildBountyStagePools(params: {
  clearedStageIds: readonly string[];
  mawProgress?: Pick<MawProgressState, 'bestClearedDepth'> | null;
  lightProgress?: Pick<EternalLightProgressState, 'highestUnlockedCrown' | 'clearedByCrown'> | null;
}): BountyStagePools {
  return {
    dark: getDarkContractStageIds(params.clearedStageIds),
    maw: params.mawProgress ? getMawContractStageIds(params.mawProgress.bestClearedDepth) : [],
    light: params.lightProgress ? getLightContractStageIds(params.lightProgress) : [],
  };
}

// ==================== WRIT DROP TABLE (§8.1) ====================

/** End-of-run writ odds before pity (§8.1). The Endless Dark keeps `getWarrantDropChance`. */
export const PILLAR_WARRANT_BASE_CHANCE = {
  mawCharybdis: 0.3,
  mawHarvest: 0.05,
  lightHerald: 0.22,
  lightOther: 0.06,
} as const;
/** Shared pity: +4.5% per dry eligible stage, up to +27% (6 steps). */
export const PILLAR_WARRANT_PITY_STEP = 0.045;
export const PILLAR_WARRANT_PITY_MAX_STEPS = 6;

/**
 * Writ chance for clearing `stage` with `stagesSinceWarrant` dry stages behind it, or `null`
 * when the stage never rolls (Acts 1–4, Solarius' Crown of Dawn L-10). Endless Dark stages
 * roll `getWarrantDropChance` with the stage's finale as the source (boss stages `boss`,
 * miniboss stages `elite`), unchanged from Phase 2's tuning.
 */
export function getStageWarrantChance(
  stage: Partial<Pick<StageConfig, 'isFinalMaw' | 'mawDepth' | 'isEternalLight' | 'lightStageIndex' | 'isEndlessDark' | 'isBossStage'>>,
  stagesSinceWarrant: number
): number | null {
  const steps = Math.min(PILLAR_WARRANT_PITY_MAX_STEPS, Math.max(0, Math.floor(stagesSinceWarrant)));
  const pity = steps * PILLAR_WARRANT_PITY_STEP;
  if (stage.isFinalMaw) {
    const depth = Math.max(1, Math.floor(stage.mawDepth ?? 1));
    const base = isMawBossDepth(depth)
      ? PILLAR_WARRANT_BASE_CHANCE.mawCharybdis
      : PILLAR_WARRANT_BASE_CHANCE.mawHarvest;
    return Math.min(0.95, Number((base + pity).toFixed(4)));
  }
  if (stage.isEternalLight) {
    const s = Math.floor(stage.lightStageIndex ?? 1);
    if (s >= 10) return null;
    const base =
      s === 5 || s === 9 ? PILLAR_WARRANT_BASE_CHANCE.lightHerald : PILLAR_WARRANT_BASE_CHANCE.lightOther;
    return Math.min(0.95, Number((base + pity).toFixed(4)));
  }
  if (stage.isEndlessDark) {
    return getWarrantDropChance(stage.isBossStage ? 'boss' : 'elite', steps);
  }
  return null;
}

export interface StageWarrantRoll {
  /** False when the stage never rolls (pity is left untouched). */
  eligible: boolean;
  granted: boolean;
  chance: number;
  nextStagesSinceWarrant: number;
}

/** Rolls one stage/depth clear against the table and advances the shared pity counter. */
export function rollStageWarrant(
  stage: Parameters<typeof getStageWarrantChance>[0],
  stagesSinceWarrant: number,
  rng: () => number = Math.random
): StageWarrantRoll {
  const chance = getStageWarrantChance(stage, stagesSinceWarrant);
  const current = Math.max(0, Math.floor(stagesSinceWarrant));
  if (chance === null) {
    return { eligible: false, granted: false, chance: 0, nextStagesSinceWarrant: current };
  }
  const granted = rng() < chance;
  return { eligible: true, granted, chance, nextStagesSinceWarrant: granted ? 0 : current + 1 };
}

/** Pillar a warrant roll belongs to (for the EndModal stamp and telemetry). */
export function getStagePillar(stage: Partial<Pick<StageConfig, 'isFinalMaw' | 'isEternalLight'>>): BountyPillar {
  if (stage.isFinalMaw) return 'maw';
  if (stage.isEternalLight) return 'light';
  return 'dark';
}

// ==================== STRONGBOX EXTRAS (§8.4) ====================

/**
 * Strongbox Abyssal Shards on a Maw contract = MULT × that depth's normal harvest yield (for a
 * Charybdis depth: its Shard jackpot at baseline taunt; Shard Yield refits apply). Spec default
 * was 1.5×; tuned in Phase 4 to land the 15–25% hourly band (`bountyEndgameEconomy.ts`,
 * `npm run balance`, docs/decisions/0008).
 */
export const MAW_CONTRACT_SHARD_MULT = 2.75;
/**
 * Strongbox Solar Seals on a Light contract = MULT × that stage's normal clear yield
 * (`getEternalLightStageSealReward(...).baseSeals` on that Crown, no first-clear bonus).
 * Spec default was 1×; tuned in Phase 4 (see above).
 */
export const LIGHT_CONTRACT_SEAL_MULT = 10;

export function getMawContractShardBase(depth: number, shardYieldMult = 1): number {
  const d = Math.max(1, Math.floor(depth));
  return isMawBossDepth(d)
    ? getMawBossShardJackpot(d, shardYieldMult, 0)
    : getMawDepthWaveShardPool(d, shardYieldMult, 0);
}

export function getLightContractSealBase(stageNum: number, crown: EternalLightCrown): number {
  return getEternalLightStageSealReward(stageNum, crown, false).baseSeals;
}

export interface ContractStrongboxExtras {
  pillar: BountyPillar;
  shards: number;
  seals: number;
}

export function getContractStrongboxExtras(
  stageId: string,
  options: { shardYieldMult?: number; mawShardMult?: number; lightSealMult?: number } = {}
): ContractStrongboxExtras {
  const pillar = getBountyPillarForStageId(stageId);
  if (pillar === 'maw') {
    const depth = parseInt(stageId.slice(4), 10);
    const mult = options.mawShardMult ?? MAW_CONTRACT_SHARD_MULT;
    return {
      pillar,
      shards: Math.max(0, Math.round(mult * getMawContractShardBase(depth, options.shardYieldMult ?? 1))),
      seals: 0,
    };
  }
  if (pillar === 'light') {
    const parsed = parseEternalLightStageId(stageId);
    if (!parsed) return { pillar, shards: 0, seals: 0 };
    const mult = options.lightSealMult ?? LIGHT_CONTRACT_SEAL_MULT;
    return {
      pillar,
      shards: 0,
      seals: Math.max(0, Math.round(mult * getLightContractSealBase(parsed.stageNum, parsed.crown))),
    };
  }
  return { pillar, shards: 0, seals: 0 };
}

/** Maw area level for a contract depth (badge helper; mirrors `buildFinalMawStageConfig`). */
export function getMawContractAreaLevel(depth: number): number {
  return getMawAreaLevel(depth);
}
