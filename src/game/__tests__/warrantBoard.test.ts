import { describe, expect, it } from 'vitest';
import { getBountyBonusToolChance } from '../bounties';
import {
  BOUNTY_ENCOUNTER_MODEL,
  estimateLegacyToolsPerClear,
  estimateV2ToolsPerClear,
  resolveV2ToolPayout,
} from '../bountyRewards';
import { createWeaponItem } from '../catalog';
import { ALL_CRAFT_ORB_IDS, FORGE_TOOL_BASE_WEIGHTS, sanitizeCraftOrbInventory } from '../craftOrbs';
import {
  getFactionToolPool,
  getFactionToolPoolOdds,
  pickAdvertisedTool,
  rollFactionPoolTool,
} from '../factionToolPools';
import { ALL_FACTION_IDS, FACTIONS, type FactionId } from '../factions';
import { migrateCampaignSave } from '../persistence/saveMigration';
import { CAMPAIGN_SAVE_VERSION } from '../persistence/storageKeys';
import { clearRecentWarrantEvents, getRecentWarrantEvents, trackWarrantEvent } from '../telemetry';
import type { BountyContract, BountyVariant, CraftOrbId, WarrantBoardState } from '../types';
import {
  acceptOffer,
  addStandingToAll,
  applyContractResult,
  CONTESTED_CLAIM_CHANCE,
  createInitialWarrantBoard,
  getAdvertisedToolCountForRank,
  getBurnRefund,
  getHeldWritCount,
  getOffersPerWrit,
  getStandingGain,
  getStandingRank,
  getTemperWardenIlvlStep,
  getWritOverflowScrip,
  grantSealedWrits,
  hasBullionGrade,
  isCounterOpen,
  MAX_HELD_WRITS,
  offerRequisitionSlip,
  recordRivalEvent,
  rerouteWrit,
  rollWritOffers,
  sanitizeWarrantBoard,
  selectIndemnityItems,
  STANDING_RANK_THRESHOLDS,
  unsealWrit,
} from '../warrantBoard';

/** Deterministic mulberry32 rng. */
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
  'dark-1', 'dark-2', 'dark-3', 'dark-4', 'dark-5',
];

function boardWithStanding(standing: Partial<Record<FactionId, number>>): WarrantBoardState {
  const b = createInitialWarrantBoard();
  return { ...b, standing: { ...b.standing, ...standing } };
}

function unsealOne(board: WarrantBoardState, seed: number, active: BountyContract[] = []) {
  const granted = grantSealedWrits(board, 1).board;
  const res = unsealWrit(granted, { clearedStageIds: CLEARED, activeBounties: active, rng: seeded(seed) });
  if (!res.ok) throw new Error(`unseal failed: ${res.reason}`);
  return res;
}

describe('Sealed Writs', () => {
  it('caps held writs at 5 and converts overflow to Scrip', () => {
    let board = createInitialWarrantBoard();
    const first = grantSealedWrits(board, 3);
    expect(first.granted).toBe(3);
    expect(first.overflow).toBe(0);
    board = first.board;
    const second = grantSealedWrits(board, 4);
    expect(second.granted).toBe(2);
    expect(second.overflow).toBe(2);
    expect(getHeldWritCount(second.board)).toBe(MAX_HELD_WRITS);
    expect(second.board.everHeld).toBe(true);
    // Pending writs count toward the cap too.
    const unsealed = unsealWrit(second.board, { clearedStageIds: CLEARED, activeBounties: [], rng: seeded(1) });
    expect(unsealed.ok).toBe(true);
    if (unsealed.ok) {
      expect(getHeldWritCount(unsealed.board)).toBe(MAX_HELD_WRITS);
      expect(grantSealedWrits(unsealed.board, 1).overflow).toBe(1);
    }
    expect(getWritOverflowScrip(41)).toBeGreaterThanOrEqual(40);
  });

  it('unseals 3 offers from 3 distinct factions, 4 at Post Rank 5', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const res = unsealOne(createInitialWarrantBoard(), seed);
      const factions = res.writ.offers.map((o) => o.factionId);
      expect(res.writ.offers).toHaveLength(3);
      expect(new Set(factions).size).toBe(3);
      expect(new Set(res.writ.offers.map((o) => o.stageId)).size).toBe(3);
      for (const offer of res.writ.offers) {
        expect(offer.advertisedTools).toHaveLength(1);
        expect(offer.offerLine).toBeTruthy();
        expect(offer.markName && FACTIONS[offer.factionId!].markNames).toContain(offer.markName);
        expect(Object.keys(FACTIONS[offer.factionId!].variantWeights)).toContain(offer.variant);
      }
    }
    const postR5 = boardWithStanding({ post: STANDING_RANK_THRESHOLDS[4] });
    expect(getOffersPerWrit(postR5)).toBe(4);
    const res = unsealOne(postR5, 7);
    expect(res.writ.offers).toHaveLength(4);
    expect(new Set(res.writ.offers.map((o) => o.factionId)).size).toBe(4);
  });

  it('persists pending offers across a save round-trip (no reroll by reopening)', () => {
    const res = unsealOne(createInitialWarrantBoard(), 11);
    const reloaded = sanitizeWarrantBoard(JSON.parse(JSON.stringify(res.board)));
    expect(reloaded.pendingWrits).toHaveLength(1);
    expect(reloaded.pendingWrits[0].offers.map((o) => o.id)).toEqual(res.writ.offers.map((o) => o.id));
    expect(reloaded.pendingWrits[0].offers.map((o) => o.advertisedTools)).toEqual(
      res.writ.offers.map((o) => o.advertisedTools)
    );
    expect(reloaded.sealedWrits).toBe(0);
  });

  it('accepts one offer, consumes the writ and blocks at the active cap', () => {
    const res = unsealOne(createInitialWarrantBoard(), 3);
    const offer = res.writ.offers[0];
    const blocked = acceptOffer(res.board, {
      writId: res.writ.id,
      offerId: offer.id,
      activeBounties: [{ ...offer, id: 'a', stageId: 'act1-1' }, { ...offer, id: 'b', stageId: 'act1-2' }, { ...offer, id: 'c', stageId: 'act1-3' }],
      maxActiveBounties: 3,
    });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.reason).toBe('board_full');

    const accepted = acceptOffer(res.board, {
      writId: res.writ.id,
      offerId: offer.id,
      activeBounties: [],
      maxActiveBounties: 3,
      chosenFactionId: offer.contested ? offer.factionId : undefined,
    });
    expect(accepted.ok).toBe(true);
    if (accepted.ok) {
      expect(accepted.board.pendingWrits).toHaveLength(0);
      expect(accepted.contract.stageId).toBe(offer.stageId);
      expect(accepted.contract.advertisedTools).toEqual(offer.advertisedTools);
      expect(accepted.contract.id).not.toBe(offer.id);
    }
  });

  it('refunds 25% of the writ price on burn', () => {
    // 110 × level scale at Lv 41 = 110 × 2^4 = 1760 → 440.
    expect(getBurnRefund(41)).toBe(440);
  });

  it('re-routes a writ once at Post Rank 3', () => {
    const res = unsealOne(boardWithStanding({ post: 50 }), 5);
    expect(isCounterOpen(res.board, 'post')).toBe(true);
    const r1 = rerouteWrit(res.board, res.writ.id, { clearedStageIds: CLEARED, activeBounties: [], rng: seeded(99) });
    expect(r1.ok).toBe(true);
    expect(r1.board.pendingWrits[0].rerolled).toBe(true);
    const r2 = rerouteWrit(r1.board, res.writ.id, { clearedStageIds: CLEARED, activeBounties: [] });
    expect(r2.ok).toBe(false);
    expect(r2.reason).toBe('already_rerouted');
    const locked = rerouteWrit(unsealOne(createInitialWarrantBoard(), 5).board, 'x', { clearedStageIds: CLEARED, activeBounties: [] });
    expect(locked.reason).toBe('locked');
  });
});

describe('advertised payouts and faction pools', () => {
  it('builds faction pools as §6.2 base weights with specialties ×3', () => {
    const post = getFactionToolPool('post');
    expect(post.add_socket).toBe(15);
    expect(post.lock_upgrade_mod).toBe(48);
    expect(post.upgrade_mod).toBe(FORGE_TOOL_BASE_WEIGHTS.upgrade_mod);
    const treasury = getFactionToolPool('treasury');
    expect(treasury.infusion_core).toBe(9);
    expect(treasury.upgrade_mod).toBe(54);
    for (const id of ALL_FACTION_IDS) {
      const odds = getFactionToolPoolOdds(id);
      expect(Object.values(odds).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    }
  });

  it('draws faction-pool rolls within tolerance of the weights (seeded)', () => {
    const rng = seeded(2024);
    const counts: Partial<Record<CraftOrbId, number>> = {};
    const N = 20000;
    for (let i = 0; i < N; i += 1) {
      const t = rollFactionPoolTool('underwriters', rng);
      counts[t] = (counts[t] ?? 0) + 1;
    }
    const odds = getFactionToolPoolOdds('underwriters');
    for (const id of ALL_CRAFT_ORB_IDS) {
      expect(Math.abs((counts[id] ?? 0) / N - odds[id])).toBeLessThan(0.012);
    }
  });

  it('advertises only specialties (Baron wildcard may roll anything)', () => {
    const rng = seeded(8);
    for (const id of ['post', 'underwriters', 'treasury'] as FactionId[]) {
      for (let i = 0; i < 300; i += 1) {
        expect(FACTIONS[id].specialtyTools).toContain(pickAdvertisedTool(id, rng));
      }
    }
    const baron = new Set<CraftOrbId>();
    for (let i = 0; i < 600; i += 1) baron.add(pickAdvertisedTool('baron', rng));
    expect(baron.has('tune_cube_synergy')).toBe(true);
    expect(baron.size).toBeGreaterThan(3);
  });

  it('guarantees advertised tools on clear and rolls the bonus from the faction pool', () => {
    const always = () => 0;
    const first = resolveV2ToolPayout({
      variant: 'standard',
      factionId: 'post',
      advertisedTools: ['add_socket'],
      firstBountyOrbAwarded: false,
      rng: always,
    });
    expect(first.tools).toEqual(['add_socket', 'upgrade_mod']);
    expect(first.scriptedFirstOrb).toBe(true);

    const hit = resolveV2ToolPayout({
      variant: 'boss_rush',
      factionId: 'treasury',
      advertisedTools: ['upgrade_mod', 'infusion_core'],
      firstBountyOrbAwarded: true,
      rng: seeded(1),
    });
    expect(hit.tools.slice(0, 2)).toEqual(['upgrade_mod', 'infusion_core']);
    expect(hit.advertisedTools).toEqual(['upgrade_mod', 'infusion_core']);
    expect(hit.tools.length).toBeGreaterThanOrEqual(2);
    expect(hit.tools.length).toBeLessThanOrEqual(3);

    const miss = resolveV2ToolPayout({
      variant: 'standard',
      factionId: 'post',
      advertisedTools: ['lock_upgrade_mod'],
      firstBountyOrbAwarded: true,
      rng: () => 0.99,
    });
    expect(miss.tools).toEqual(['lock_upgrade_mod']);
  });

  it('uses the §4.3 bonus odds (25–40%)', () => {
    const expected: Record<BountyVariant, number> = {
      standard: 0.25,
      black_market_heist: 0.28,
      convoy_intercept: 0.3,
      stalker_hunt: 0.3,
      double_boss: 0.35,
      boss_rush: 0.4,
    };
    for (const [v, p] of Object.entries(expected) as Array<[BountyVariant, number]>) {
      expect(getBountyBonusToolChance(v)).toBe(p);
    }
  });

  it('lands ~1.8 tools per clear at R1–3 and ~2.3 at R4 (analytic model, §10 Q4)', () => {
    // Global variant mix: factions are offered uniformly, so average their weights.
    const mix: Partial<Record<BountyVariant, number>> = {};
    for (const id of ALL_FACTION_IDS) {
      for (const [v, w] of Object.entries(FACTIONS[id].variantWeights) as Array<[BountyVariant, number]>) {
        mix[v] = (mix[v] ?? 0) + w / 400;
      }
    }
    let legacy = 0;
    let v2r1 = 0;
    let v2r4 = 0;
    for (const [v, share] of Object.entries(mix) as Array<[BountyVariant, number]>) {
      expect(BOUNTY_ENCOUNTER_MODEL[v]).toBeTruthy();
      legacy += share * estimateLegacyToolsPerClear(v);
      v2r1 += share * estimateV2ToolsPerClear(v, getAdvertisedToolCountForRank(1));
      v2r4 += share * estimateV2ToolsPerClear(v, getAdvertisedToolCountForRank(4));
    }
    // Reported in the PR / decision record.
    console.info(
      `[tools/clear] legacy=${legacy.toFixed(2)} v2(R1-3)=${v2r1.toFixed(2)} v2(R4+)=${v2r4.toFixed(2)}`
    );
    expect(v2r1).toBeGreaterThan(legacy);
    expect(v2r1).toBeGreaterThan(1.7);
    expect(v2r1).toBeLessThan(1.9);
    expect(v2r4 - v2r1).toBeCloseTo(1, 6);
  });
});

describe('Standing', () => {
  it('awards Standing per the §3.2 table and never subtracts', () => {
    expect(getStandingGain('standard')).toBe(10);
    expect(getStandingGain('stalker_hunt')).toBe(12);
    expect(getStandingGain('convoy_intercept')).toBe(12);
    expect(getStandingGain('double_boss')).toBe(14);
    expect(getStandingGain('black_market_heist')).toBe(14);
    expect(getStandingGain('black_market_heist', { heistDoubled: true })).toBe(16);
    expect(getStandingGain('boss_rush')).toBe(16);
    expect(getStandingGain('standard', { authored: true })).toBe(25);

    const board = boardWithStanding({ post: 15 });
    const fail = applyContractResult(board, { contract: { factionId: 'post', variant: 'standard' }, cleared: false });
    expect(fail.gain).toBe(0);
    expect(fail.board.standing.post).toBe(15);
    const clear = applyContractResult(board, { contract: { factionId: 'post', variant: 'standard' }, cleared: true });
    expect(clear.standingAfter).toBe(25);
    expect(clear.rankBefore).toBe(1);
    expect(clear.rankAfter).toBe(2);
  });

  it('uses thresholds 0/20/50/90/140 and unlocks rank effects', () => {
    expect([0, 19, 20, 49, 50, 89, 90, 139, 140, 999].map(getStandingRank)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
    expect(getAdvertisedToolCountForRank(3)).toBe(1);
    expect(getAdvertisedToolCountForRank(4)).toBe(2);
    const r4 = unsealOne(boardWithStanding({ post: 90, underwriters: 90, treasury: 90, baron: 90 }), 4);
    for (const o of r4.writ.offers) expect(o.advertisedTools).toHaveLength(2);
    expect(hasBullionGrade(boardWithStanding({ treasury: 139 }))).toBe(false);
    expect(getTemperWardenIlvlStep(boardWithStanding({ treasury: 140 }))).toBe(5);
    expect(getTemperWardenIlvlStep(null)).toBe(3);
  });

  it('pays Underwriters Indemnity once per 3 Underwriters contracts', () => {
    let board = boardWithStanding({ underwriters: 130 });
    // Clear into R5: Indemnity starts charged.
    let r = applyContractResult(board, { contract: { factionId: 'underwriters', variant: 'boss_rush' }, cleared: true });
    expect(r.rankAfter).toBe(5);
    board = r.board;
    const paid: boolean[] = [];
    for (let i = 0; i < 6; i += 1) {
      r = applyContractResult(board, { contract: { factionId: 'underwriters', variant: 'standard' }, cleared: false });
      paid.push(r.indemnityPaid);
      board = r.board;
    }
    expect(paid).toEqual([true, false, false, true, false, false]);
    // Other factions never touch it.
    const other = applyContractResult(board, { contract: { factionId: 'post', variant: 'standard' }, cleared: false });
    expect(other.indemnityPaid).toBe(false);
    expect(selectIndemnityItems([{ itemLevel: 50 }, { itemLevel: 70 }, { itemLevel: 60 }, { itemLevel: 40 }, { itemLevel: 80 }])).toEqual([
      { itemLevel: 80 },
      { itemLevel: 70 },
    ]);
  });

  it('opens the Treasury Requisition slip only at Rank 3 in the Endless Dark', () => {
    expect(offerRequisitionSlip(createInitialWarrantBoard(), 60).requisition).toBeUndefined();
    const r3 = boardWithStanding({ treasury: 50 });
    expect(offerRequisitionSlip(r3, 30).requisition).toBeUndefined();
    expect(offerRequisitionSlip(r3, 60).requisition?.price).toBeGreaterThan(0);
  });

  it('dev cheat adds Standing to every faction', () => {
    const b = addStandingToAll(createInitialWarrantBoard(), 20);
    for (const id of ALL_FACTION_IDS) expect(b.standing[id]).toBe(20);
  });
});

describe('Contested Claims', () => {
  it('contests ~15% of writs (seeded)', () => {
    let contested = 0;
    const N = 2000;
    const rng = seeded(77);
    for (let i = 0; i < N; i += 1) {
      const res = rollWritOffers(createInitialWarrantBoard(), { clearedStageIds: CLEARED, activeBounties: [], rng });
      if (res.contested) {
        contested += 1;
        const c = res.offers.find((o) => o.contested)!;
        expect(c.contested!.factionId).not.toBe(c.factionId);
      }
    }
    expect(Math.abs(contested / N - CONTESTED_CLAIM_CHANCE)).toBeLessThan(0.025);
  });

  function findContested(seedStart: number) {
    for (let seed = seedStart; seed < seedStart + 500; seed += 1) {
      const res = unsealOne(createInitialWarrantBoard(), seed);
      const offer = res.writ.offers.find((o) => o.contested);
      if (offer) return { res, offer };
    }
    throw new Error('no contested writ found');
  }

  it('rewards the chosen faction, leaves the other unchanged and applies win-back once within 3 writs', () => {
    const { res, offer } = findContested(1);
    const rival = offer.contested!.factionId;
    const primary = offer.factionId!;
    const accepted = acceptOffer(res.board, {
      writId: res.writ.id,
      offerId: offer.id,
      activeBounties: [],
      maxActiveBounties: 3,
      chosenFactionId: rival,
    });
    expect(accepted.ok).toBe(true);
    if (!accepted.ok) return;
    expect(accepted.contract.factionId).toBe(rival);
    expect(accepted.contract.advertisedTools).toEqual(offer.contested!.advertisedTools);
    expect(accepted.contract.slightedFactionId).toBe(primary);
    expect(accepted.contract.contested).toBeUndefined();
    expect(accepted.board.winback).toEqual({ factionId: primary, writsRemaining: 3 });

    const cleared = applyContractResult(accepted.board, { contract: accepted.contract, cleared: true });
    expect(cleared.board.standing[rival]).toBeGreaterThan(0);
    expect(cleared.board.standing[primary]).toBe(0);

    // Next writ that offers the slighted faction carries +1 tool and the win-back line, once.
    let board = cleared.board;
    let applied = 0;
    for (let seed = 900; seed < 960 && board.winback; seed += 1) {
      const next = unsealOne(board, seed);
      const wb = next.writ.offers.find((o) => o.winback);
      if (wb) {
        applied += 1;
        expect(wb.factionId).toBe(primary);
        expect(wb.advertisedTools).toHaveLength(2);
        expect(FACTIONS[primary].voice.winback?.map((l) => l.replace('{mark}', wb.markName!))).toContain(wb.offerLine);
      }
      board = next.board;
    }
    expect(applied).toBe(1);
    expect(board.winback).toBeUndefined();
  });

  it('expires win-back after 3 writs without the faction', () => {
    let board: WarrantBoardState = { ...createInitialWarrantBoard(), winback: { factionId: 'baron', writsRemaining: 3 } };
    let steps = 0;
    for (let seed = 1; seed < 400 && board.winback; seed += 1) {
      const rolled = rollWritOffers(board, { clearedStageIds: CLEARED, activeBounties: [], rng: seeded(seed) });
      if (rolled.offers.some((o) => o.factionId === 'baron')) continue; // find writs without the Baron
      const res = unsealWrit(grantSealedWrits(board, 1).board, { clearedStageIds: CLEARED, activeBounties: [], rng: seeded(seed) });
      if (!res.ok) continue;
      board = { ...res.board, pendingWrits: [] };
      steps += 1;
    }
    expect(steps).toBe(3);
    expect(board.winback).toBeUndefined();
  });
});

describe('Rook counters', () => {
  it('tracks encounters, downs and escapes with crates', () => {
    let b = createInitialWarrantBoard({ rivalEncounters: 2 });
    b = recordRivalEvent(b, 'arrival', 0);
    b = recordRivalEvent(b, 'defeated', 1);
    b = recordRivalEvent(b, 'escaped', 0);
    b = recordRivalEvent(b, 'escaped', 2);
    expect(b.rival).toMatchObject({ encounters: 3, downed: 1, escapedWithCrates: 1 });
  });
});

describe('save v5 migration', () => {
  it('migrates a v4 save with active bounties and orbs', () => {
    const weapon = createWeaponItem('sopwith_rivet', 'standard', { itemLevel: 60 });
    const v4 = {
      version: 4,
      highestUnlockedAct: 4,
      clearedStageIds: CLEARED,
      selectedAct: 4,
      selectedStageId: 'dark-1',
      weapons: [weapon],
      equippedWeaponId: weapon.id,
      openSlots: {},
      cargo: [],
      defenseGrid: { rows: 3, cols: 3, cells: Array(9).fill(null) },
      seenChatterIds: ['rook_encounter_1', 'rook_encounter_2', 'rook_encounter_3'],
      activeBounties: [
        { id: 'b1', stageId: 'act2-3', variant: 'double_boss', mutatorId: 'swarm', createdAt: 1, source: 'warrant_drop' },
      ],
      craftOrbs: { upgrade_mod: 3, add_socket: 1 },
      freeBountyGranted: true,
    };
    const migrated = migrateCampaignSave(v4);
    expect(migrated).not.toBeNull();
    expect(migrated!.version).toBe(CAMPAIGN_SAVE_VERSION);
    expect(CAMPAIGN_SAVE_VERSION).toBe(6);
    const c = migrated!.activeBounties![0];
    expect(c.factionId).toBe('underwriters');
    expect(c.markName).toBeTruthy();
    expect(c.advertisedTools).toBeUndefined(); // legacy payout rules until served
    expect(migrated!.craftOrbs).toMatchObject({ upgrade_mod: 3, add_socket: 1, graft: 0, infusion_core: 0 });
    expect(migrated!.warrantBoard).toMatchObject({
      sealedWrits: 0,
      pendingWrits: [],
      everHeld: true,
      standing: { post: 0, underwriters: 0, treasury: 0, baron: 0 },
    });
    expect(migrated!.warrantBoard!.rival.encounters).toBe(3);
    expect(migrated!.forgeProgress).toEqual({ notesRecovered: [] });
  });

  it('sanitizes the new inventory keys and garbage board payloads', () => {
    expect(sanitizeCraftOrbInventory({ graft: 2.7, infusion_core: -1 })).toMatchObject({ graft: 2, infusion_core: 0 });
    const b = sanitizeWarrantBoard({ sealedWrits: 99, standing: { post: -5, baron: 'x' }, winback: { factionId: 'nope' } });
    expect(b.sealedWrits).toBe(MAX_HELD_WRITS);
    expect(b.standing.post).toBe(0);
    expect(b.winback).toBeUndefined();
  });
});

describe('telemetry', () => {
  it('records warrant events only when telemetry is enabled', () => {
    clearRecentWarrantEvents();
    expect(trackWarrantEvent('writ_unsealed', { factions: ['post'] }, false)).toBeNull();
    expect(getRecentWarrantEvents()).toHaveLength(0);
    const rec = trackWarrantEvent('rank_up', { faction: 'post', rank: 2 }, true);
    expect(rec?.event).toBe('rank_up');
    expect(getRecentWarrantEvents()).toHaveLength(1);
  });
});
