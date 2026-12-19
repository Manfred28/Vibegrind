import { describe, expect, it } from 'vitest';
import {
  BOUNTY_LOOT_HARD_CAP,
  computeBountyScaling,
  computeBountyScalingForFrontier,
  createBountyContract,
  getBountyPillarForStageId,
  getBountyStalkerKindForStage,
  getContractScalingFrontier,
  getPrimaryBossKindForStage,
  isBountyEligibleStageId,
  sanitizeBountyContracts,
} from '../bounties';
import {
  buildBountyStagePools,
  getContractStrongboxExtras,
  getLightContractStageIds,
  getMawContractStageIds,
  getStageWarrantChance,
  LIGHT_CONTRACT_SEAL_MULT,
  MAW_CONTRACT_SHARD_MULT,
  rollStageWarrant,
} from '../bountyPillars';
import { ENDGAME_CURRENCY_BAND, estimateLightSealBand, estimateMawShardBand } from '../bountyEndgameEconomy';
import { buildFinalMawStageConfig, getEndlessDarkStageConfig, getEternalLightStageConfig, getStageById } from '../campaign';
import { createDefaultEternalLightProgress, getEternalLightStageSealReward } from '../eternalLight';
import { getMawBossShardJackpot } from '../mawUpgrades';
import type { CompiledMawBonuses, EternalLightProgressState } from '../types';
import { createInitialWarrantBoard, grantSealedWrits, rollWritOffers, unsealWrit } from '../warrantBoard';

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CLEARED = ['act1-1', 'act1-4', 'act2-4', 'act3-4', 'act4-4', 'dark-1', 'dark-2', 'dark-5', 'dark-10'];

function lightProgress(cleared: Partial<Record<1 | 2 | 3 | 4 | 5, number[]>>, highest: 1 | 2 | 3 | 4 | 5): EternalLightProgressState {
  const base = createDefaultEternalLightProgress();
  return { ...base, highestUnlockedCrown: highest, clearedByCrown: { ...base.clearedByCrown, ...cleared } };
}

describe('Phase 4 · writ drop table & shared pity (§8.1)', () => {
  it('uses the per-pillar base chances and +4.5% shared pity up to +27%', () => {
    expect(getStageWarrantChance(buildFinalMawStageConfig(10), 0)).toBeCloseTo(0.3);
    expect(getStageWarrantChance(buildFinalMawStageConfig(11), 0)).toBeCloseTo(0.05);
    expect(getStageWarrantChance(buildFinalMawStageConfig(11), 2)).toBeCloseTo(0.14);
    expect(getStageWarrantChance(buildFinalMawStageConfig(11), 99)).toBeCloseTo(0.05 + 0.27);
    expect(getStageWarrantChance(getEternalLightStageConfig(5, 2), 0)).toBeCloseTo(0.22);
    expect(getStageWarrantChance(getEternalLightStageConfig(9, 2), 0)).toBeCloseTo(0.22);
    expect(getStageWarrantChance(getEternalLightStageConfig(3, 2), 1)).toBeCloseTo(0.105);
    // Endless Dark keeps getWarrantDropChance (boss stages: boss source, others: elite source).
    expect(getStageWarrantChance(getEndlessDarkStageConfig(10), 0)).toBeCloseTo(0.16);
    expect(getStageWarrantChance(getEndlessDarkStageConfig(7), 0)).toBeCloseTo(0.042);
  });

  it('never rolls on L-10 or campaign Acts, and leaves pity untouched there', () => {
    expect(getStageWarrantChance(getEternalLightStageConfig(10, 3), 4)).toBeNull();
    expect(getStageWarrantChance(getStageById('act2-4'), 4)).toBeNull();
    const r = rollStageWarrant(getEternalLightStageConfig(10, 1), 3, () => 0);
    expect(r).toEqual({ eligible: false, granted: false, chance: 0, nextStagesSinceWarrant: 3 });
  });

  it('shares pity across pillars (seeded sequence)', () => {
    let pity = 0;
    const rng = () => 0.99; // always dry
    pity = rollStageWarrant(getEndlessDarkStageConfig(12), pity, rng).nextStagesSinceWarrant;
    pity = rollStageWarrant(buildFinalMawStageConfig(12), pity, rng).nextStagesSinceWarrant;
    pity = rollStageWarrant(getEternalLightStageConfig(2, 1), pity, rng).nextStagesSinceWarrant;
    expect(pity).toBe(3);
    // A Maw harvest depth after 3 dry stages from other pillars: 5% + 13.5%.
    expect(getStageWarrantChance(buildFinalMawStageConfig(13), pity)).toBeCloseTo(0.185);
    const hit = rollStageWarrant(buildFinalMawStageConfig(13), pity, () => 0.1);
    expect(hit.granted).toBe(true);
    expect(hit.nextStagesSinceWarrant).toBe(0);
    // Deterministic for a seed.
    const a = Array.from({ length: 20 }, (_, i) => rollStageWarrant(buildFinalMawStageConfig(i + 1), i % 7, seeded(9)).granted);
    const b = Array.from({ length: 20 }, (_, i) => rollStageWarrant(buildFinalMawStageConfig(i + 1), i % 7, seeded(9)).granted);
    expect(a).toEqual(b);
  });
});

describe('Phase 4 · contract stages & bosses (§8.2)', () => {
  it('Maw pool = Charybdis depths among the last 15 cleared depths', () => {
    expect(getMawContractStageIds(4)).toEqual([]);
    expect(getMawContractStageIds(12)).toEqual(['maw-5', 'maw-10']);
    expect(getMawContractStageIds(31)).toEqual(['maw-20', 'maw-25', 'maw-30']);
  });

  it('Light pool = cleared stages 1–9 of the highest unlocked Crown, never L-10 or Solarius as target', () => {
    const lp = lightProgress({ 1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 2: [1, 2, 5, 10] }, 3);
    // Crown III has nothing cleared yet → falls back to Crown II.
    expect(getLightContractStageIds(lp)).toEqual(['light-1-c2', 'light-2-c2', 'light-5-c2']);
    const ids = getLightContractStageIds(lightProgress({ 1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] }, 1));
    expect(ids).not.toContain('light-10-c1');
    for (const id of ids) {
      expect(getPrimaryBossKindForStage(id)).not.toBe('boss_solarius_light');
    }
    // L-5 (Solarius Aspect I) borrows the act-boss cycle.
    expect(getPrimaryBossKindForStage('light-5-c1')).toBe('boss_zeppelin');
    expect(getPrimaryBossKindForStage('light-2-c3')).toBe('boss_arachne');
  });

  it('Maw contracts face Charybdis; companions and rush lineups never double it', () => {
    expect(getPrimaryBossKindForStage('maw-15')).toBe('boss_maw_leviathan');
    expect(getBountyStalkerKindForStage('maw-15')).toBe('boss_nyx_void');
    for (let seed = 1; seed < 40; seed += 1) {
      const dbl = createBountyContract(['maw-10'], [], { forcedVariant: 'double_boss', rng: seeded(seed) });
      expect(dbl!.companionBossKind).toBeDefined();
      expect(dbl!.companionBossKind).not.toBe('boss_maw_leviathan');
      const rush = createBountyContract(['maw-10'], [], { forcedVariant: 'boss_rush', rng: seeded(seed) });
      expect(rush!.bossRushKinds).toHaveLength(3);
      expect(rush!.bossRushKinds!.filter((k) => k === 'boss_maw_leviathan')).toHaveLength(1);
      expect(rush!.bossRushKinds![2]).toBe('boss_maw_leviathan');
    }
  });

  it('eligibility + sanitizer drop stale L-10 / harvest-depth contracts', () => {
    expect(isBountyEligibleStageId('light-10-c2')).toBe(false);
    expect(isBountyEligibleStageId('maw-11')).toBe(false);
    expect(isBountyEligibleStageId('maw-15')).toBe(true);
    expect(isBountyEligibleStageId('light-9-c5')).toBe(true);
    const out = sanitizeBountyContracts([
      { id: 'a', stageId: 'light-10-c1', variant: 'standard', mutatorId: 'swarm', createdAt: 1 },
      { id: 'b', stageId: 'maw-10', variant: 'boss_rush', mutatorId: 'flak_barrage', createdAt: 1, bossRushKinds: ['boss_ignis', 'boss_nyx_void', 'boss_maw_leviathan'] },
      { id: 'c', stageId: 'maw-15', variant: 'double_boss', mutatorId: 'flak_barrage', createdAt: 1, companionBossKind: 'boss_maw_leviathan' },
    ]);
    expect(out.map((c) => c.id)).toEqual(['b', 'c']);
    expect(out[0].bossRushKinds).toEqual(['boss_ignis', 'boss_nyx_void', 'boss_maw_leviathan']);
    expect(out[1].companionBossKind).toBeUndefined();
  });

  it('a writ spreads offers across eligible pillars; Endless-Dark-only rolls are unchanged', () => {
    const pools = buildBountyStagePools({
      clearedStageIds: [...CLEARED, 'light-1-c1'],
      mawProgress: { bestClearedDepth: 20 },
      lightProgress: lightProgress({ 1: [1, 2, 3, 4, 5, 6] }, 1),
    });
    expect(pools.dark).not.toContain('light-1-c1');
    for (let seed = 1; seed <= 25; seed += 1) {
      const { offers } = rollWritOffers(createInitialWarrantBoard(), {
        clearedStageIds: CLEARED,
        activeBounties: [],
        pillarStageIds: { maw: pools.maw, light: pools.light },
        rng: seeded(seed),
      });
      expect(offers).toHaveLength(3);
      expect(new Set(offers.map((o) => getBountyPillarForStageId(o.stageId))).size).toBe(3);
      for (const o of offers) expect(isBountyEligibleStageId(o.stageId)).toBe(true);
    }
    // Legacy: no endgame pools → identical to the Phase 2 roll (no extra rng draws).
    const board = grantSealedWrits(createInitialWarrantBoard(), 1).board;
    const a = unsealWrit(board, { clearedStageIds: CLEARED, activeBounties: [], rng: seeded(77) });
    const b = unsealWrit(board, { clearedStageIds: CLEARED, activeBounties: [], rng: seeded(77), pillarStageIds: { maw: [], light: [] } });
    expect(a.ok && b.ok).toBe(true);
    if (a.ok && b.ok) {
      expect(b.writ.offers.map((o) => [o.stageId, o.variant, o.mutatorId, o.markName])).toEqual(
        a.writ.offers.map((o) => [o.stageId, o.variant, o.mutatorId, o.markName])
      );
    }
  });
});

describe('Phase 4 · scaling per pillar (§8.3)', () => {
  const TIERS = ['D', 'C', 'B', 'A', 'S'] as const;

  it('Endless Dark scaling is unchanged (wrapper == frontier form)', () => {
    for (const tier of TIERS) {
      const a = computeBountyScaling(25, tier, 1.5, 'B');
      const b = computeBountyScalingForFrontier({ frontierLevel: 65, pillar: 'dark' }, tier, 1.5, 'B');
      expect(a).toEqual(b);
      expect(a.lootMaxIlvl).toBeLessThanOrEqual(96);
    }
    expect(getContractScalingFrontier('act2-4', 30)).toEqual({ frontierLevel: 70, pillar: 'dark' });
  });

  it('Maw/Light scale from the contract stage area level with the same tier deltas', () => {
    expect(getContractScalingFrontier('maw-15', 10)).toEqual({ frontierLevel: 105, pillar: 'maw' });
    expect(getContractScalingFrontier('light-4-c3', 10)).toEqual({ frontierLevel: 114, pillar: 'light' });
    for (const tier of TIERS) {
      const dark = computeBountyScalingForFrontier({ frontierLevel: 70, pillar: 'dark' }, tier, 1.5, 'B');
      const maw = computeBountyScalingForFrontier({ frontierLevel: 105, pillar: 'maw' }, tier, 1.5, 'B');
      expect(maw.enemyLevel - maw.frontierLevel).toBe(dark.enemyLevel - dark.frontierLevel);
      expect(maw.lootMaxIlvl - maw.frontierLevel).toBe(dark.lootMaxIlvl - dark.frontierLevel);
      expect(maw.finaleChaseMax - maw.frontierLevel).toBe(dark.finaleChaseMax - dark.frontierLevel);
    }
  });

  it('honors the 140 loot ceiling (even with a maxed Overclock) and caps enemies at 148', () => {
    const overclock = { bountyEscalationRank: 10, bountyIlvlBonus: 50, bountyRarityLuckAdd: 0.4, bountyEnemyLevelBonus: 40 } as unknown as CompiledMawBonuses;
    for (const tier of ['A', 'S', 'S+'] as const) {
      const s = computeBountyScalingForFrontier({ frontierLevel: 140, pillar: 'light' }, tier, 4.4, 'S+', overclock);
      expect(s.lootMaxIlvl).toBeLessThanOrEqual(BOUNTY_LOOT_HARD_CAP);
      expect(s.finaleChaseMax).toBeLessThanOrEqual(BOUNTY_LOOT_HARD_CAP);
      expect(s.enemyLevel).toBeLessThanOrEqual(148);
      expect(s.enemyAttackLevel).toBeLessThanOrEqual(148);
    }
    // Deep Maw depths past Lv 140 clamp to the ceiling.
    expect(getContractScalingFrontier('maw-70', 1).frontierLevel).toBe(140);
  });
});

describe('Phase 4 · endgame strongbox extras (§8.4)', () => {
  it('pays Shards on Maw and Seals on Light contracts, nothing elsewhere', () => {
    const maw = getContractStrongboxExtras('maw-10', { shardYieldMult: 1.3 });
    expect(maw.shards).toBe(Math.round(MAW_CONTRACT_SHARD_MULT * getMawBossShardJackpot(10, 1.3, 0)));
    expect(maw.seals).toBe(0);
    const light = getContractStrongboxExtras('light-6-c2');
    expect(light.seals).toBe(Math.round(LIGHT_CONTRACT_SEAL_MULT * getEternalLightStageSealReward(6, 2, false).baseSeals));
    expect(light.shards).toBe(0);
    expect(getContractStrongboxExtras('dark-12')).toEqual({ pillar: 'dark', shards: 0, seals: 0 });
  });

  it('lands Bounties in the 15–25% hourly band for both currencies (A-tier model)', () => {
    const maw = estimateMawShardBand();
    const light = estimateLightSealBand();
    expect(maw.uplift).toBeGreaterThanOrEqual(ENDGAME_CURRENCY_BAND.min);
    expect(maw.uplift).toBeLessThanOrEqual(ENDGAME_CURRENCY_BAND.max);
    expect(light.uplift).toBeGreaterThanOrEqual(ENDGAME_CURRENCY_BAND.min);
    expect(light.uplift).toBeLessThanOrEqual(ENDGAME_CURRENCY_BAND.max);
    // The spec defaults (1.5× / 1×) would not: they barely cover the time a contract takes.
    expect(estimateMawShardBand(1.5).uplift).toBeLessThan(ENDGAME_CURRENCY_BAND.min);
    expect(estimateLightSealBand(1).uplift).toBeLessThan(ENDGAME_CURRENCY_BAND.min);
  });
});
