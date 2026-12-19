import { describe, expect, it } from 'vitest';
import {
  getBossRushRoundCount,
  getBossRushRoundHpScale,
  isIncompatibleMutatorPair,
  resolveFailedBountyAttempt,
  resolveForcedSecondaryMutator,
  sanitizeBountyContracts,
} from '../bounties';
import {
  acceptCaseStep,
  applyCaseStepClear,
  areCapstonePrereqsComplete,
  buildCaseStepContract,
  CAPSTONE_REACH_BEST_DEPTH,
  CASE_FILE_ORDER,
  CASE_FILES,
  type CaseContext,
  devCompleteAllCaseFiles,
  devJumpToCaseStep,
  getCapstoneSecondaryChoices,
  getCaseFileViews,
  getCaseStepScripReward,
  getPendingCaseFactionIds,
  isRivalArcUnlocked,
  resolveCaseStageId,
} from '../caseFiles';
import { hasForgeNote } from '../craftOrbs';
import { grantForgeNote } from '../forgeNotes';
import type { BountyContract, WarrantBoardState } from '../types';
import {
  createInitialForgeProgress,
  createInitialWarrantBoard,
  grantSealedWrits,
  MAX_OFFERS_PER_WRIT,
  ROOK_TIP_INTERVAL,
  rollWritOffers,
  sanitizeWarrantBoard,
  unsealWrit,
} from '../warrantBoard';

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

const CLEARED = [
  'act1-1', 'act1-2', 'act1-3', 'act1-4',
  'act2-1', 'act2-2', 'act2-3', 'act2-4',
  'act3-1', 'act3-2', 'act3-3', 'act3-4',
  'act4-1', 'act4-2', 'act4-3', 'act4-4',
  'dark-1', 'dark-2', 'dark-3', 'dark-12', 'dark-7',
];

function ctx(active: BountyContract[] = [], mawBest = 0): CaseContext {
  return { clearedStageIds: CLEARED, activeBounties: active, mawBestClearedDepth: mawBest };
}

function withStanding(board: WarrantBoardState, standing: Partial<WarrantBoardState['standing']>): WarrantBoardState {
  return { ...board, standing: { ...board.standing, ...standing } };
}

function view(board: WarrantBoardState, fileId: string, c: CaseContext = ctx()) {
  const v = getCaseFileViews(board, c).find((x) => x.file.id === fileId);
  if (!v) throw new Error(`no view ${fileId}`);
  return v;
}

function clearAll(board: WarrantBoardState, fileId: keyof typeof CASE_FILES): WarrantBoardState {
  let b = board;
  for (const s of CASE_FILES[fileId].steps) b = applyCaseStepClear(b, s.id)!.board;
  return b;
}

describe('Case File specs (§5.1–§5.4)', () => {
  it('has four faction files, Rook and the capstone with 3/3/3/3/3/1 steps and the right notes', () => {
    expect(CASE_FILE_ORDER).toHaveLength(6);
    for (const id of CASE_FILE_ORDER) {
      const f = CASE_FILES[id];
      expect(f.steps.length).toBe(f.kind === 'capstone' ? 1 : 3);
      for (const s of f.steps) {
        expect(s.dossierLaunch.length).toBeGreaterThanOrEqual(2);
        expect(s.dossierLaunch.length).toBeLessThanOrEqual(4);
        expect(s.debriefClear.length).toBeGreaterThanOrEqual(2);
        expect(s.debriefClear.length).toBeLessThanOrEqual(4);
      }
    }
    expect(CASE_FILES.post_dead_letters.rewardForgeNoteId).toBe('rivet_reclaim');
    expect(CASE_FILES.underwriters_act_of_weather.rewardForgeNoteId).toBe('graftwork');
    expect(CASE_FILES.treasury_in_triplicate.rewardForgeNoteId).toBe('infusion');
    expect(CASE_FILES.baron_off_the_books.rewardForgeNoteId).toBe('swap_ledger');
    expect(CASE_FILES.capstone_warrant_7.rewardForgeNoteId).toBe('the_seal');
    expect(CASE_FILES.rival_calloways_ante.steps[2].firstClearReward.tools).toContain('add_socket');
    expect(CASE_FILES.capstone_warrant_7.steps[0].firstClearReward.tools).toEqual(['infusion_core']);
    expect(CASE_FILES.post_dead_letters.steps.map((s) => s.requiredRank)).toEqual([2, 3, 4]);
  });

  it('builds authored contracts with the §5.2 specifics (sanitizer round-trip keeps them)', () => {
    const uw3 = CASE_FILES.underwriters_act_of_weather.steps[2];
    const c1 = buildCaseStepContract(CASE_FILES.underwriters_act_of_weather, uw3, 'dark-12')!;
    expect(c1.variant).toBe('double_boss');
    expect(c1.companionBossKind).toBe('boss_nyx_void');
    const tr3 = buildCaseStepContract(CASE_FILES.treasury_in_triplicate, CASE_FILES.treasury_in_triplicate.steps[2], 'dark-12')!;
    expect(tr3.finaleBossKind).toBe('boss_vault_king');
    const ba3 = buildCaseStepContract(CASE_FILES.baron_off_the_books, CASE_FILES.baron_off_the_books.steps[2], 'dark-12')!;
    expect(ba3.heistPreDoubled).toBe(true);
    expect(ba3.mutatorId).toBe('twin_link');
    const duel = buildCaseStepContract(CASE_FILES.rival_calloways_ante, CASE_FILES.rival_calloways_ante.steps[2], 'dark-12')!;
    expect(duel.rookArc).toBe('duel');
    const [round] = sanitizeBountyContracts([c1, tr3, ba3, duel], 10).map((c) => c);
    expect(round.companionBossKind).toBe('boss_nyx_void');
    const all = sanitizeBountyContracts([c1, { ...tr3, stageId: 'dark-2' }, { ...ba3, stageId: 'dark-7' }, { ...duel, stageId: 'dark-3' }], 10);
    expect(all[1].finaleBossKind).toBe('boss_vault_king');
    expect(all[2].heistPreDoubled).toBe(true);
    expect(all[3].rookArc).toBe('duel');
    expect(all.every((c) => typeof c.caseStepId === 'string')).toBe(true);
  });

  it('builds the capstone: M-5 boss rush Nyx Form V -> Charybdis at 85%, Overcharged + chosen second', () => {
    const step = CASE_FILES.capstone_warrant_7.steps[0];
    const choices = getCapstoneSecondaryChoices(step);
    expect(choices).toHaveLength(3);
    expect(new Set(choices).size).toBe(3);
    for (const m of choices) {
      expect(isIncompatibleMutatorPair('overcharged_munitions', m)).toBe(false);
      expect(['canyon_corridor', 'low_ceiling', 'eye_of_storm', 'high_altitude', 'crosswind', 'swarm', 'twin_link', 'bounty_rival']).not.toContain(m);
    }
    const c = buildCaseStepContract(CASE_FILES.capstone_warrant_7, step, 'maw-5', { secondaryMutatorId: choices[1] })!;
    expect(c.stageId).toBe('maw-5');
    expect(c.variant).toBe('boss_rush');
    expect(c.mutatorId).toBe('overcharged_munitions');
    expect(c.bossRushKinds).toEqual(['boss_nyx_void', 'boss_maw_leviathan']);
    expect(c.bossEvolutionTiers).toEqual({ boss_nyx_void: 5 });
    expect(c.bossHpScales).toEqual({ boss_maw_leviathan: 0.85 });
    expect(resolveForcedSecondaryMutator(c)).toBe(choices[1]);
    const [s] = sanitizeBountyContracts([c]);
    expect(s.bossRushKinds).toEqual(['boss_nyx_void', 'boss_maw_leviathan']);
    expect(s.bossEvolutionTiers?.boss_nyx_void).toBe(5);
    expect(s.bossHpScales?.boss_maw_leviathan).toBe(0.85);
    expect(s.forcedSecondaryMutatorId).toBe(choices[1]);
    expect(getBossRushRoundCount(s)).toBe(2);
  });
});

describe('Authored contract engine options (sanitized)', () => {
  it('supports 2-round boss rushes with the last two round scales', () => {
    expect(getBossRushRoundHpScale(1, 3)).toBe(0.55);
    expect(getBossRushRoundHpScale(3, 3)).toBe(0.8);
    expect(getBossRushRoundHpScale(1, 2)).toBe(0.65);
    expect(getBossRushRoundHpScale(2, 2)).toBe(0.8);
    const [kept] = sanitizeBountyContracts([
      { id: 'x', stageId: 'dark-3', variant: 'boss_rush', mutatorId: 'armored_fleet', bossRushKinds: ['boss_ignis', 'boss_arachne'], createdAt: 1, source: 'dev' },
    ]);
    expect(kept.bossRushKinds).toEqual(['boss_ignis', 'boss_arachne']);
    const [rerolled] = sanitizeBountyContracts([
      { id: 'y', stageId: 'dark-3', variant: 'boss_rush', mutatorId: 'armored_fleet', bossRushKinds: ['boss_ignis'], createdAt: 1, source: 'dev' },
    ]);
    expect(rerolled.bossRushKinds).toHaveLength(3);
  });

  it('drops invalid authored fields', () => {
    const [c] = sanitizeBountyContracts([
      {
        id: 'z',
        stageId: 'dark-3',
        variant: 'standard',
        mutatorId: 'canyon_corridor',
        createdAt: 1,
        source: 'dev',
        bossEvolutionTiers: { boss_nyx_void: 9, nope: 3 },
        bossHpScales: { boss_maw_leviathan: 7 },
        forcedSecondaryMutatorId: 'low_ceiling', // geometry + geometry: incompatible
        finaleBossKind: 'boss_maw_leviathan', // Charybdis only in the Maw
        heistPreDoubled: true, // not a heist
        rookArc: 'boss',
      },
    ]);
    expect(c.bossEvolutionTiers).toEqual({ boss_nyx_void: 5 });
    expect(c.bossHpScales).toEqual({ boss_maw_leviathan: 1.5 });
    expect(c.forcedSecondaryMutatorId).toBeUndefined();
    expect(c.finaleBossKind).toBeUndefined();
    expect(c.heistPreDoubled).toBeUndefined();
    expect(c.rookArc).toBeUndefined();
  });

  it('authored steps ignore the attempt limit; random contracts still use it', () => {
    expect(resolveFailedBountyAttempt({ caseStepId: 'post_1' }, 1)).toMatchObject({ preserved: true });
    expect(resolveFailedBountyAttempt({ caseStepId: 'post_1', failedAttempts: 9 }, 1).preserved).toBe(true);
    expect(resolveFailedBountyAttempt({}, 1)).toMatchObject({ preserved: false, attemptsRemaining: 0 });
    expect(resolveFailedBountyAttempt({}, 2)).toMatchObject({ preserved: true, attemptsRemaining: 1 });
  });
});

describe('Posting and gating (§5.1)', () => {
  it('posts each faction step at its rank once the previous step is cleared', () => {
    let b = createInitialWarrantBoard();
    expect(view(b, 'post_dead_letters').status).toBe('locked');
    b = withStanding(b, { post: 20 });
    expect(view(b, 'post_dead_letters').status).toBe('posted');
    expect(view(b, 'post_dead_letters').step?.id).toBe('post_1');
    b = applyCaseStepClear(b, 'post_1')!.board;
    // Step 2 needs Rank 3 (50).
    expect(view(b, 'post_dead_letters').status).toBe('locked');
    expect(view(b, 'post_dead_letters').lockReason).toContain('Rank 3');
    b = withStanding(b, { post: 50 });
    expect(view(b, 'post_dead_letters').step?.id).toBe('post_2');
    expect(view(b, 'post_dead_letters').status).toBe('posted');
    // High rank never skips a step.
    const skip = withStanding(createInitialWarrantBoard(), { treasury: 140 });
    expect(view(skip, 'treasury_in_triplicate').step?.id).toBe('treasury_1');
  });

  it("resolves 'frontier' to the highest free Endless Dark stage at post time; fixed stages fall back", () => {
    const step = CASE_FILES.post_dead_letters.steps[1];
    expect(resolveCaseStageId(step, ctx())).toBe('dark-12');
    const busy = [{ id: 'a', stageId: 'dark-12', variant: 'standard', mutatorId: 'armored_fleet', createdAt: 0, source: 'dev' } as BountyContract];
    expect(resolveCaseStageId(step, ctx(busy))).toBe('dark-7');
    const fixed = CASE_FILES.post_dead_letters.steps[0];
    expect(resolveCaseStageId(fixed, ctx())).toBe('act1-4');
    const busyAct = [{ ...busy[0], stageId: 'act1-4' }];
    expect(resolveCaseStageId(fixed, ctx(busyAct))).toBe('act1-3');
  });

  it('accepts a posted step for free into an active slot, then shows it active (never contested)', () => {
    const b = withStanding(createInitialWarrantBoard(), { baron: 20 });
    const full = Array.from({ length: 3 }, (_, i) => ({ id: `f${i}`, stageId: `dark-${i + 1}`, variant: 'standard', mutatorId: 'armored_fleet', createdAt: 0, source: 'dev' }) as BountyContract);
    const blocked = acceptCaseStep(b, ctx(full), { stepId: 'baron_1', maxActiveBounties: 3 });
    expect(blocked.ok).toBe(false);
    const res = acceptCaseStep(b, ctx(), { stepId: 'baron_1', maxActiveBounties: 3 });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.contract.caseStepId).toBe('baron_1');
    expect(res.contract.contested).toBeUndefined();
    expect(res.contract.markName).toBe('Velvet Rebate');
    expect(view(b, 'baron_off_the_books', ctx([res.contract])).status).toBe('active');
    // Not posted twice.
    expect(acceptCaseStep(b, ctx([res.contract]), { stepId: 'baron_1', maxActiveBounties: 3 }).ok).toBe(false);
  });

  it('excludes factions with a posted/active step from writ offers, keeping >= 2 offers', () => {
    let b = withStanding(createInitialWarrantBoard(), { post: 20, underwriters: 20 });
    const pending = getPendingCaseFactionIds(b, ctx());
    expect(pending.sort()).toEqual(['post', 'underwriters']);
    for (let seed = 1; seed < 30; seed += 1) {
      const rolled = rollWritOffers(b, { clearedStageIds: CLEARED, activeBounties: [], rng: seeded(seed), excludeFactionIds: pending });
      expect(rolled.offers.length).toBeGreaterThanOrEqual(2);
      const factions = rolled.offers.map((o) => o.factionId);
      expect(factions).not.toContain('post');
      expect(factions).not.toContain('underwriters');
    }
    b = withStanding(b, { treasury: 20, baron: 20 });
    const all = getPendingCaseFactionIds(b, ctx());
    expect(all).toHaveLength(4);
    const thin = rollWritOffers(b, { clearedStageIds: CLEARED, activeBounties: [], rng: seeded(3), excludeFactionIds: all });
    expect(thin.offers.length).toBe(2);
  });
});

describe('Rewards and notes are granted once', () => {
  it('awards the Forge Note only on the last step, and only once', () => {
    let b = withStanding(createInitialWarrantBoard(), { post: 140 });
    const s1 = applyCaseStepClear(b, 'post_1')!;
    expect(s1.forgeNoteId).toBeUndefined();
    b = applyCaseStepClear(s1.board, 'post_2')!.board;
    const s3 = applyCaseStepClear(b, 'post_3')!;
    expect(s3.fileCompleted).toBe(true);
    expect(s3.forgeNoteId).toBe('rivet_reclaim');
    const again = applyCaseStepClear(s3.board, 'post_3')!;
    expect(again.alreadyCleared).toBe(true);
    expect(again.board).toBe(s3.board);
    expect(view(s3.board, 'post_dead_letters').status).toBe('complete');
    // The note grant itself is idempotent too.
    const p1 = grantForgeNote(createInitialForgeProgress(), 'rivet_reclaim');
    expect(p1.granted).toBe(true);
    expect(grantForgeNote(p1.progress, 'rivet_reclaim').granted).toBe(false);
  });

  it('scales first-clear Scrip by step and level', () => {
    const s = CASE_FILES.post_dead_letters.steps;
    expect(getCaseStepScripReward(s[2], 60)).toBeGreaterThan(getCaseStepScripReward(s[0], 60));
    expect(getCaseStepScripReward(s[0], 90)).toBeGreaterThan(getCaseStepScripReward(s[0], 45));
  });

  it('persists progress through the sanitizer', () => {
    const b = applyCaseStepClear(withStanding(createInitialWarrantBoard(), { post: 20 }), 'post_1')!.board;
    const round = sanitizeWarrantBoard(JSON.parse(JSON.stringify(b)));
    expect(round.caseFiles.post_dead_letters.clearedSteps).toEqual(['post_1']);
  });
});

describe("Rook's arc (§5.3)", () => {
  it('opens after Baron step 2 or 5 encounters, whichever first', () => {
    const base = createInitialWarrantBoard();
    expect(isRivalArcUnlocked(base)).toBe(false);
    expect(view(base, 'rival_calloways_ante').status).toBe('locked');
    const viaEncounters = { ...base, rival: { ...base.rival, encounters: 5 } };
    expect(isRivalArcUnlocked(viaEncounters)).toBe(true);
    expect(view(viaEncounters, 'rival_calloways_ante').status).toBe('posted');
    let viaBaron = applyCaseStepClear(base, 'baron_1')!.board;
    expect(isRivalArcUnlocked(viaBaron)).toBe(false);
    viaBaron = applyCaseStepClear(viaBaron, 'baron_2')!.board;
    expect(isRivalArcUnlocked(viaBaron)).toBe(true);
  });

  it('completing the arc switches Rook to post-arc and resets the tips counter', () => {
    let b = { ...createInitialWarrantBoard(), rival: { ...createInitialWarrantBoard().rival, encounters: 5, writsSinceTip: 9 } };
    b = clearAll(b, 'rival_calloways_ante');
    expect(b.rival.arcComplete).toBe(true);
    expect(b.rival.writsSinceTip).toBe(0);
  });
});

describe('Capstone (§5.4)', () => {
  it('is sealed until M-5 is reached, then playable; clearing it grants The Seal', () => {
    let b = createInitialWarrantBoard();
    expect(view(b, 'capstone_warrant_7').status).toBe('locked');
    b = devCompleteAllCaseFiles(b);
    expect(areCapstonePrereqsComplete(b)).toBe(true);
    expect(view(b, 'capstone_warrant_7', ctx([], 0)).status).toBe('sealed');
    expect(view(b, 'capstone_warrant_7', ctx([], CAPSTONE_REACH_BEST_DEPTH - 1)).status).toBe('sealed');
    expect(acceptCaseStep(b, ctx([], 0), { stepId: 'capstone_1', maxActiveBounties: 3, secondaryMutatorId: getCapstoneSecondaryChoices()[0] }).ok).toBe(false);
    const reached = ctx([], CAPSTONE_REACH_BEST_DEPTH);
    expect(view(b, 'capstone_warrant_7', reached).status).toBe('posted');
    expect(view(b, 'capstone_warrant_7', reached).stageId).toBe('maw-5');
    // The second condition must be chosen, from the 3 on offer.
    expect(acceptCaseStep(b, reached, { stepId: 'capstone_1', maxActiveBounties: 3 }).ok).toBe(false);
    expect(acceptCaseStep(b, reached, { stepId: 'capstone_1', maxActiveBounties: 3, secondaryMutatorId: 'low_ceiling' }).ok).toBe(false);
    const res = acceptCaseStep(b, reached, { stepId: 'capstone_1', maxActiveBounties: 3, secondaryMutatorId: getCapstoneSecondaryChoices()[2] });
    expect(res.ok).toBe(true);
    const clear = applyCaseStepClear(b, 'capstone_1')!;
    expect(clear.board.capstoneComplete).toBe(true);
    expect(clear.forgeNoteId).toBe('the_seal');
    const forge = grantForgeNote(createInitialForgeProgress(), 'the_seal').progress;
    expect(hasForgeNote({ notes: forge.notesRecovered }, 'the_seal')).toBe(true);
  });

  it('dev jump posts any step without touching other files', () => {
    const b = devJumpToCaseStep(createInitialWarrantBoard(), 'treasury_in_triplicate', 3);
    const v = view(b, 'treasury_in_triplicate');
    expect(v.status).toBe('posted');
    expect(v.step?.id).toBe('treasury_3');
    expect(view(b, 'post_dead_letters').status).toBe('locked');
    const cap = devJumpToCaseStep(createInitialWarrantBoard(), 'capstone_warrant_7', 1);
    expect(view(cap, 'capstone_warrant_7', ctx([], CAPSTONE_REACH_BEST_DEPTH)).status).toBe('posted');
  });
});

describe("Rook's Tips (§5.3a)", () => {
  function arcDone(writsSinceTip = 0): WarrantBoardState {
    const b = createInitialWarrantBoard();
    return { ...b, rival: { ...b.rival, encounters: 7, arcComplete: true, writsSinceTip } };
  }

  it('adds an extra offer on every 5th writ after the arc, never before it', () => {
    let b = arcDone(0);
    const tipped: number[] = [];
    for (let i = 1; i <= 10; i += 1) {
      b = grantSealedWrits(b, 1).board;
      const res = unsealWrit(b, { clearedStageIds: CLEARED, activeBounties: [], rng: seeded(i) });
      if (!res.ok) throw new Error('unseal failed');
      if (res.rookTip) {
        tipped.push(i);
        expect(res.writ.offers.filter((o) => o.rookTip)).toHaveLength(1);
        expect(res.writ.offers.length).toBe(4);
      }
      b = { ...res.board, pendingWrits: [] };
    }
    expect(tipped).toEqual([ROOK_TIP_INTERVAL, ROOK_TIP_INTERVAL * 2]);
    // Before the arc: the counter runs but no tip ever lands.
    let pre = createInitialWarrantBoard();
    for (let i = 1; i <= 6; i += 1) {
      pre = grantSealedWrits(pre, 1).board;
      const res = unsealWrit(pre, { clearedStageIds: CLEARED, activeBounties: [], rng: seeded(i) });
      if (!res.ok) throw new Error('unseal failed');
      expect(res.rookTip).toBeUndefined();
      pre = { ...res.board, pendingWrits: [] };
    }
  });

  it('caps a writ at 5 offers with Post Rank 5, and the tip is never contested or authored', () => {
    for (let seed = 1; seed < 40; seed += 1) {
      const b = grantSealedWrits({ ...arcDone(ROOK_TIP_INTERVAL - 1), standing: { post: 140, underwriters: 0, treasury: 0, baron: 0 } }, 1).board;
      const res = unsealWrit(b, { clearedStageIds: CLEARED, activeBounties: [], rng: seeded(seed) });
      if (!res.ok) throw new Error('unseal failed');
      expect(res.writ.offers.length).toBeLessThanOrEqual(MAX_OFFERS_PER_WRIT);
      expect(res.writ.offers.length).toBe(5);
      const tip = res.writ.offers.find((o) => o.rookTip);
      expect(tip).toBeDefined();
      expect(tip?.contested).toBeUndefined();
      expect(tip?.caseStepId).toBeUndefined();
    }
  });
});
