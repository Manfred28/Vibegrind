import { describe, expect, it } from 'vitest';
import { computeBountyScaling } from '../bounties';
import { resolveBountyClearSpoils } from '../bountyRewards';
import { getStageConfig } from '../campaign';
import { compileMawUpgrades, createInitialMawProgress } from '../mawUpgrades';

describe('bountyRewards', () => {
  const stage = getStageConfig(1, 1);
  const scaling = computeBountyScaling(50, 'A');
  const mawBonuses = compileMawUpgrades(createInitialMawProgress());

  it('awards a scripted Temper Forge Orb on first-ever bounty clear', () => {
    const res = resolveBountyClearSpoils({
      stage,
      variant: 'standard',
      scaling,
      escrowItemCount: 1,
      escrowOrbCount: 0,
      firstBountyOrbAwarded: false,
      mawBonuses,
      rng: () => 0.99,
    });
    expect(res.scriptedFirstOrb).toBe(true);
    expect(res.cacheOrbs).toEqual(['upgrade_mod']);
    expect(res.cacheGear.length).toBeGreaterThanOrEqual(1);
    expect(res.bonusPayloads.length).toBe(res.cacheGear.length);
  });

  it('respects the 4-item total cap and double-boss 2-roll baseline', () => {
    const doubleBoss = resolveBountyClearSpoils({
      stage,
      variant: 'double_boss',
      scaling,
      escrowItemCount: 1,
      escrowOrbCount: 0,
      firstBountyOrbAwarded: true,
      mawBonuses,
      rng: () => 0.99,
    });
    expect(doubleBoss.cacheGear.length).toBe(2);

    const highEscrow = resolveBountyClearSpoils({
      stage,
      variant: 'double_boss',
      scaling,
      escrowItemCount: 4,
      escrowOrbCount: 2,
      firstBountyOrbAwarded: true,
      mawBonuses,
      rng: () => 0.0,
    });
    expect(highEscrow.cacheGear.length).toBe(1);
    expect(highEscrow.cacheOrbs).toHaveLength(0);
  });

  it('rolls up to 2 bonus orbs when RNG passes both thresholds', () => {
    const lucky = resolveBountyClearSpoils({
      stage,
      variant: 'double_boss',
      scaling,
      escrowItemCount: 1,
      escrowOrbCount: 0,
      firstBountyOrbAwarded: true,
      mawBonuses,
      rng: () => 0.01,
    });
    expect(lucky.cacheOrbs.length).toBe(2);
    expect(lucky.scriptedFirstOrb).toBe(false);
  });
});
