import { describe, expect, it } from 'vitest';
import {
  ALL_BOUNTY_MUTATOR_IDS,
  ALL_BOUNTY_VARIANTS,
  BOUNTY_MUTATORS,
  BOUNTY_VARIANT_LABELS,
  computeBountyScaling,
  getBountyAttemptsRemaining,
  getBountyMaxAttempts,
  isIncompatibleMutatorPair,
  pickCompatibleSecondaryMutator,
  sanitizeBountyContracts,
} from '../bounties';
import { resolveBountyClearSpoils } from '../bountyRewards';
import { getStageConfig } from '../campaign';
import {
  computeArenaBounds,
  createInitialWorldState,
  WORLD_H,
  WORLD_W,
} from '../engineState';
import {
  compileActiveMawBargains,
  getCumulativeMawMutations,
  pickMawEventForDepth,
  rollMawBargainOffers,
  rollSunkenApexHijack,
  SUNKEN_APEX_BOSS_POOL,
  SUNKEN_APEX_SPECS,
} from '../mawDeepEvents';
import {
  applyMawUpgradePurchase,
  compileMawUpgrades,
  createInitialMawProgress,
  validateMawUpgradePurchase,
} from '../mawUpgrades';
import { getBountyRivalChatter } from '../radioChatter';
import type { BountyMutatorId } from '../types';

function makeBountyWorld(mutatorId: BountyMutatorId) {
  const world = createInitialWorldState();
  world.activeBounty = {
    contract: {
      id: 'test-bounty',
      stageId: 'act1-1',
      mutatorId,
      variant: 'standard',
      createdAt: 1,
      source: 'dev',
    },
    scaling: computeBountyScaling(60, 'A'),
    escrowItemCount: 0,
    escrowOrbCount: 0,
    escrowScrip: 0,
    secondaryMutatorId: null,
    heistDoubled: false,
    convoyPodsBroken: 0,
    convoyPodsTotal: 0,
    bossRushStage: 0,
    stalkerSpawnedOnWave: false,
    rivalSpawnedThisStage: false,
    rivalStolenCount: 0,
  };
  return world;
}

describe('Deep Final Maw expansion', () => {
  it('compiles Crushing Depth with modest +18% shards per stack and caps lateral inset', () => {
    const oneStack = compileActiveMawBargains(['crushing_depth']);
    expect(oneStack.shardMult).toBeCloseTo(1.18, 4);
    expect(oneStack.lateralInsetPx).toBe(90);

    const twoStacks = compileActiveMawBargains(['crushing_depth', 'crushing_depth']);
    expect(twoStacks.shardMult).toBeCloseTo(1.36, 4);
    expect(twoStacks.lateralInsetPx).toBe(180);

    // Stacks beyond maxStacks (2) should clamp cleanly
    const clamped = compileActiveMawBargains([
      'crushing_depth',
      'crushing_depth',
      'crushing_depth',
      'crushing_depth',
    ]);
    expect(clamped.shardMult).toBeCloseTo(1.36, 4);
    expect(clamped.lateralInsetPx).toBe(180);
  });

  it('compiles Predator Scent and Overclocked Lanterns bonuses cleanly', () => {
    const combined = compileActiveMawBargains([
      'predator_scent',
      'predator_scent',
      'overclocked_lanterns',
    ]);
    expect(combined.predatorScentStacks).toBe(2);
    expect(combined.extraBossOrbs).toBe(2);
    expect(combined.extraLanterns).toBe(1);
    expect(combined.chassisRelicLuckAdd).toBeCloseTo(0.12, 4);
  });

  it('offers only non-maxed Abyssal Bargains after boss floors', () => {
    const allOpen = rollMawBargainOffers(10, [], () => 0.2);
    expect(allOpen.length).toBeGreaterThanOrEqual(2);
    expect(allOpen.length).toBeLessThanOrEqual(3);

    const maxedTwo = rollMawBargainOffers(
      20,
      ['crushing_depth', 'crushing_depth', 'predator_scent', 'predator_scent'],
      () => 0.1
    );
    expect(maxedTwo).toEqual(['overclocked_lanterns']);
  });

  it('unlocks Charybdis depth mutations cumulatively every 10 levels at M-10, M-20, M-30, M-40, and M-50', () => {
    expect(getCumulativeMawMutations(5)).toEqual([]);
    expect(getCumulativeMawMutations(9)).toEqual([]);
    expect(getCumulativeMawMutations(10)).toEqual(['trench_undertow']);
    expect(getCumulativeMawMutations(20)).toEqual([
      'trench_undertow',
      'abyssal_twin_lure',
    ]);
    expect(getCumulativeMawMutations(30)).toEqual([
      'trench_undertow',
      'abyssal_twin_lure',
      'abyssal_eddy',
    ]);
    expect(getCumulativeMawMutations(40)).toEqual([
      'trench_undertow',
      'abyssal_twin_lure',
      'abyssal_eddy',
      'echo_leviathan',
    ]);
    expect(getCumulativeMawMutations(50)).toEqual([
      'trench_undertow',
      'abyssal_twin_lure',
      'abyssal_eddy',
      'echo_leviathan',
      'abyssal_maelstrom',
    ]);
  });

  it('only spawns dedicated Maw events at M-11+ and gates Blackout Trench to M-21+', () => {
    expect(pickMawEventForDepth(5, 1, () => 0.5)).toBeNull();
    expect(pickMawEventForDepth(10, 1, () => 0.5)).toBeNull();
    // Boss floors never trigger non-boss floor events
    expect(pickMawEventForDepth(15, 0, () => 0.5)).toBeNull();

    // Depth 12 has mod 2, matching legEventFloorOffset = 1 ((1 % 4) + 1 = 2)
    for (let i = 0; i < 20; i += 1) {
      const ev = pickMawEventForDepth(12, 1, () => i / 20);
      expect(ev).not.toBeNull();
      expect(ev).not.toBe('blackout_trench');
    }

    // At M-21+, blackout_trench is eligible in the pool
    const deepEvents = new Set(
      [0.05, 0.4, 0.85].map((r) => pickMawEventForDepth(22, 1, () => r))
    );
    expect(deepEvents.has('blackout_trench')).toBe(true);
  });

  it('guarantees Charybdis on every 10-level milestone (M-10..M-50) and rolls Sunken Apex hijacks on M-25/35/45+', () => {
    expect(rollSunkenApexHijack(15, () => 0.01)).toBeNull();
    expect(rollSunkenApexHijack(10, () => 0.01)).toBeNull();
    expect(rollSunkenApexHijack(20, () => 0.01)).toBeNull();
    expect(rollSunkenApexHijack(30, () => 0.01)).toBeNull();
    expect(rollSunkenApexHijack(40, () => 0.01)).toBeNull();
    expect(rollSunkenApexHijack(50, () => 0.01)).toBeNull();

    const hijackedKind = rollSunkenApexHijack(25, () => 0.05);
    expect(hijackedKind).not.toBeNull();
    expect(SUNKEN_APEX_SPECS[hijackedKind!].customMoveName.length).toBeGreaterThan(0);
    expect(rollSunkenApexHijack(35, () => 0.05)).not.toBeNull();
    expect(rollSunkenApexHijack(45, () => 0.05)).not.toBeNull();

    for (const kind of SUNKEN_APEX_BOSS_POOL) {
      const spec = SUNKEN_APEX_SPECS[kind];
      expect(spec.displayName.length).toBeGreaterThan(0);
      expect(spec.customMoveName.length).toBeGreaterThan(0);
      expect(spec.customMoveSummary.length).toBeGreaterThan(0);
    }
  });
});

describe('Endgame Bounty expansion', () => {
  it('registers all 16 mutators and 6 variants cleanly', () => {
    expect(ALL_BOUNTY_MUTATOR_IDS.length).toBe(16);
    expect(ALL_BOUNTY_VARIANTS.length).toBe(6);
    for (const m of ALL_BOUNTY_MUTATOR_IDS) {
      expect(BOUNTY_MUTATORS[m]).toBeDefined();
    }
    for (const v of ALL_BOUNTY_VARIANTS) {
      expect(BOUNTY_VARIANT_LABELS[v]).toBeDefined();
    }
  });

  it('prevents incompatible arena-geometry mutator pairings on Black-Market Heist', () => {
    expect(isIncompatibleMutatorPair('canyon_corridor', 'low_ceiling')).toBe(true);
    expect(isIncompatibleMutatorPair('canyon_corridor', 'high_altitude')).toBe(true);
    expect(isIncompatibleMutatorPair('eye_of_storm', 'high_altitude')).toBe(true);
    expect(isIncompatibleMutatorPair('ricochet_walls', 'overdrive_airspace')).toBe(false);

    for (let i = 0; i < 30; i += 1) {
      const sec = pickCompatibleSecondaryMutator('canyon_corridor', () => i / 30);
      expect(sec).not.toBe('canyon_corridor');
      expect(isIncompatibleMutatorPair('canyon_corridor', sec)).toBe(false);
    }
  });

  it('computes arena bounds accurately for geometry mutators and Crushing Depth', () => {
    const standard = computeArenaBounds(createInitialWorldState());
    expect(standard).toMatchObject({
      minX: 0,
      maxX: WORLD_W,
      minY: 0,
      maxY: WORLD_H,
      cameraZoom: 1,
      kind: 'standard',
    });

    const canyon = computeArenaBounds(makeBountyWorld('canyon_corridor'));
    expect(canyon.maxX - canyon.minX).toBe(640);
    expect(canyon.cameraZoom).toBe(1);
    expect(canyon.kind).toBe('canyon_corridor');

    const lowCeiling = computeArenaBounds(makeBountyWorld('low_ceiling'));
    expect(lowCeiling.minY).toBe(148);
    expect(lowCeiling.maxY).toBe(WORLD_H - 148);
    expect(lowCeiling.kind).toBe('low_ceiling');

    const highAlt = computeArenaBounds(makeBountyWorld('high_altitude'));
    // v1.17.0 arena retune: 0.875 zoom (~1.14x area) keeps sprites legible on landscape phones
    expect(highAlt.minX).toBe(-91);
    expect(highAlt.maxX).toBe(WORLD_W + 91);
    expect(highAlt.minY).toBe(-51);
    expect(highAlt.maxY).toBe(WORLD_H + 51);
    expect(highAlt.cameraZoom).toBeCloseTo(0.875, 3);
    expect(highAlt.kind).toBe('high_altitude');

    const mawWorld = createInitialWorldState();
    mawWorld.isFinalMawRun = true;
    mawWorld.mawActiveBargains = ['crushing_depth', 'crushing_depth'];
    const crushing = computeArenaBounds(mawWorld);
    expect(crushing.minX).toBe(180);
    expect(crushing.maxX).toBe(WORLD_W - 180);
    expect(crushing.kind).toBe('crushing_depth');
  });

  it('grants doubled heist spoils and Tri-Ace Boss Rush rewards in resolveBountyClearSpoils', () => {
    const stage = getStageConfig(1, 1);
    const scaling = computeBountyScaling(60, 'A');
    const mawBonuses = compileMawUpgrades(createInitialMawProgress());

    const bossRush = resolveBountyClearSpoils({
      stage,
      variant: 'boss_rush',
      scaling,
      escrowItemCount: 1,
      escrowOrbCount: 0,
      firstBountyOrbAwarded: true,
      mawBonuses,
      rng: () => 0.99,
    });
    expect(bossRush.cacheGear.length).toBe(2);

    const heistDoubled = resolveBountyClearSpoils({
      stage,
      variant: 'black_market_heist',
      scaling,
      escrowItemCount: 1,
      escrowOrbCount: 0,
      firstBountyOrbAwarded: true,
      mawBonuses,
      heistDoubled: true,
      rng: () => 0.01,
    });
    expect(heistDoubled.cacheGear.length).toBeGreaterThanOrEqual(4);
    expect(heistDoubled.cacheOrbs.length).toBeGreaterThanOrEqual(2);
  });

  it('unlocks Duplicate Wax Seal at Maw M-15 for +1 Bounty attempt and preserves failedAttempts across save sanitization', () => {
    const baseMaw = createInitialMawProgress();
    expect(compileMawUpgrades(baseMaw).extraBountyAttempts).toBe(0);
    expect(getBountyMaxAttempts(compileMawUpgrades(baseMaw))).toBe(1);

    // Locked before M-15
    const locked = validateMawUpgradePurchase(
      { ...baseMaw, bestClearedDepth: 10, abyssalShards: 5000 },
      'bounty_second_wind'
    );
    expect(locked.canBuy).toBe(false);
    expect(locked.requiredDepth).toBe(15);

    // Purchasable at M-15 with 1400 Shards
    const readyMaw = { ...baseMaw, bestClearedDepth: 15, abyssalShards: 2000 };
    const purchased = applyMawUpgradePurchase(readyMaw, 'bounty_second_wind');
    const bonuses = compileMawUpgrades(purchased);
    expect(bonuses.extraBountyAttempts).toBe(1);
    expect(getBountyMaxAttempts(bonuses)).toBe(2);
    expect(getBountyAttemptsRemaining({ failedAttempts: 0 }, bonuses)).toBe(2);
    expect(getBountyAttemptsRemaining({ failedAttempts: 1 }, bonuses)).toBe(1);

    const sanitized = sanitizeBountyContracts([
      {
        id: 'b_retry',
        stageId: 'act1-4',
        variant: 'double_boss',
        mutatorId: 'bounty_rival',
        createdAt: 100,
        source: 'warrant_drop',
        failedAttempts: 1,
      },
    ]);
    expect(sanitized.length).toBe(1);
    expect(sanitized[0].failedAttempts).toBe(1);
  });

  it('produces first-sighting, repeat, snatched, defeated, and escaped radio chatter for Rook', () => {
    const first = getBountyRivalChatter('arrival', 0, []);
    expect(first.markSeenIds).toEqual(['rook_encounter_1', 'bounty_rival_first_sighting']);
    expect(first.transmission.lines.length).toBe(2);
    expect(first.transmission.lines[0].speaker).toBe('rook_calloway');

    const repeat = getBountyRivalChatter('arrival', 0, ['bounty_rival_first_sighting', 'rook_encounter_1']);
    expect(repeat.markSeenIds).toEqual(['rook_encounter_2']);
    expect(repeat.transmission.lines.length).toBe(1);

    const snatched = getBountyRivalChatter('snatched', 1, ['rook_encounter_1']);
    expect(snatched.transmission.lines[0].text.length).toBeGreaterThan(10);

    const defeatedWithStolen = getBountyRivalChatter('defeated', 2, ['rook_encounter_1']);
    expect(defeatedWithStolen.transmission.lines[1].text).toContain('All 2 crates back');

    const escapedWithStolen = getBountyRivalChatter('escaped', 1, ['rook_encounter_1']);
    expect(escapedWithStolen.transmission.lines[1].text).toContain('1 of our crate');
  });
});
