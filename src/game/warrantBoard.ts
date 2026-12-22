import { getBountySchematicCandidates, type SchematicProgress } from './schematics';
/**
 * Warrant Board: Sealed Writs, offers, Standing, Contested Claims and Faction Counters
 * (BOUNTY_FORGE_WORKSHOP.md §3.2, §4, §7). Phase 2.
 *
 * Every function here is pure: it takes a `WarrantBoardState` and returns a new one,
 * with an optional seeded `rng`. React state wiring lives in `useSortieLoadout.ts`;
 * the UI is `src/components/WarrantBoardModal.tsx`.
 *
 * Lifecycle:
 *   warrant drop / Bazaar purchase / free first warrant → `grantSealedWrits` (cap 5, overflow → Scrip)
 *   → `unsealWrit` rolls 3 offers from 3 distinct factions (4 at Post R5), persisted on the writ
 *   → `acceptOffer` turns 1 offer into an active contract (writ consumed; others discarded)
 *   → clear/fail → `applyContractResult` (Standing, rank-ups, Indemnity)
 */
import { sanitizePendingCalibration } from './forgeNotes';
import { getBazaarWarrantPrice, getCurrencyLevelScale, roundScrip } from './bazaar';
import { createBountyContract, getBountyPillarForStageId, nextBountyUid } from './bounties';
import { getDarkContractStageIds } from './bountyPillars';
import { pickAdvertisedTools } from './factionToolPools';
import {
  ALL_FACTION_IDS,
  FACTIONS,
  type FactionId,
  isFactionId,
  pickFactionLine,
  pickFactionPillarLine,
} from './factions';
import { ENDLESS_DARK_LEVEL_FLOOR } from './progression';
import type {
  BountyContract,
  BountyPillar,
  BountyRunScaling,
  BountyVariant,
  CompiledMawBonuses,
  ForgeNoteId,
  ForgeProgressState,
  PendingWrit,
  WarrantBoardState,
} from './types';
import { sanitizeBountyContracts } from './bounties';

// ==================== CONSTANTS ====================

/** Sealed + pending writs a pilot may hold (§4.1). */
export const MAX_HELD_WRITS = 5;
export const BASE_OFFERS_PER_WRIT = 3;
/** Hard cap on offers per writ (Post R5 + Rook's Tips, §5.3a). */
export const MAX_OFFERS_PER_WRIT = 5;
export const CONTESTED_CLAIM_CHANCE = 0.15;
/** The slighted faction's win-back applies within this many writs (§4.7). */
export const WINBACK_WRIT_WINDOW = 3;
export const WRIT_OVERFLOW_SCRIP_BASE = 40;
export const BURN_REFUND_FRACTION = 0.25;
export const REROUTE_SCRIP_BASE = 60;
export const REQUISITION_SCRIP_BASE = 180;
/** Underwriters R5 Indemnity charges over this many Underwriters contracts. */
export const INDEMNITY_INTERVAL = 3;

/** Standing thresholds for ranks 1–5 (§3.2). */
export const STANDING_RANK_THRESHOLDS: readonly number[] = [0, 20, 50, 90, 140];
export const MAX_STANDING_RANK = 5;
export const COUNTER_UNLOCK_RANK = 3;
export const DOUBLE_ADVERTISED_RANK = 4;
export const SIGNATURE_RANK = 5;

// ==================== STATE ====================

export function createEmptyStanding(): Record<FactionId, number> {
  return { post: 0, underwriters: 0, treasury: 0, baron: 0 };
}

export function createInitialWarrantBoard(seed?: {
  rivalEncounters?: number;
  everHeld?: boolean;
}): WarrantBoardState {
  return {
    sealedWrits: 0,
    pendingWrits: [],
    standing: createEmptyStanding(),
    caseFiles: {},
    rival: {
      encounters: Math.max(0, Math.floor(seed?.rivalEncounters ?? 0)),
      downed: 0,
      escapedWithCrates: 0,
      arcComplete: false,
      writsSinceTip: 0,
    },
    indemnityCounter: 0,
    capstoneComplete: false,
    everHeld: Boolean(seed?.everHeld),
    totalWritsUnsealed: 0,
  };
}

const VALID_FORGE_NOTES = new Set<ForgeNoteId>([
  'rivet_reclaim',
  'graftwork',
  'infusion',
  'swap_ledger',
  'the_seal',
]);

export function createInitialForgeProgress(): ForgeProgressState {
  return { notesRecovered: [] };
}

export function sanitizeForgeProgress(raw: unknown): ForgeProgressState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return createInitialForgeProgress();
  const r = raw as { notesRecovered?: unknown; pendingCalibration?: unknown; bountyStrongboxIlvlReached?: unknown };
  const notes = Array.isArray(r.notesRecovered) ? r.notesRecovered : [];
  const seen = new Set<ForgeNoteId>();
  for (const n of notes) {
    if (typeof n === 'string' && VALID_FORGE_NOTES.has(n as ForgeNoteId)) seen.add(n as ForgeNoteId);
  }
  const out: ForgeProgressState = { notesRecovered: [...seen] };
  const pending = sanitizePendingCalibration(r.pendingCalibration);
  if (pending) out.pendingCalibration = pending;
  const strongboxIlvl = safeCount(r.bountyStrongboxIlvlReached, 140);
  if (strongboxIlvl > 0) out.bountyStrongboxIlvlReached = strongboxIlvl;
  return out;
}

function safeCount(raw: unknown, max = 1_000_000): number {
  return typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.min(max, Math.floor(raw))) : 0;
}

/** Sanitizes an untrusted `warrantBoard` payload (always returns a valid state). */
export function sanitizeWarrantBoard(raw: unknown): WarrantBoardState {
  const base = createInitialWarrantBoard();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const r = raw as Record<string, unknown>;

  const standing = createEmptyStanding();
  if (r.standing && typeof r.standing === 'object' && !Array.isArray(r.standing)) {
    for (const id of ALL_FACTION_IDS) {
      standing[id] = safeCount((r.standing as Record<string, unknown>)[id], 99_999);
    }
  }

  const pendingWrits: PendingWrit[] = [];
  if (Array.isArray(r.pendingWrits)) {
    for (const w of r.pendingWrits) {
      if (!w || typeof w !== 'object') continue;
      const pw = w as Record<string, unknown>;
      const offers = sanitizeBountyContracts(pw.offers, MAX_OFFERS_PER_WRIT);
      if (offers.length === 0) continue;
      pendingWrits.push({
        id: typeof pw.id === 'string' && pw.id.length > 0 ? pw.id.slice(0, 64) : nextWritId(),
        offers,
        rerolled: pw.rerolled === true || undefined,
        createdAt: typeof pw.createdAt === 'number' ? pw.createdAt : Date.now(),
      });
      if (pendingWrits.length >= MAX_HELD_WRITS) break;
    }
  }
  const sealedWrits = Math.min(MAX_HELD_WRITS - pendingWrits.length, safeCount(r.sealedWrits, MAX_HELD_WRITS));

  const caseFiles: WarrantBoardState['caseFiles'] = {};
  if (r.caseFiles && typeof r.caseFiles === 'object' && !Array.isArray(r.caseFiles)) {
    for (const [id, v] of Object.entries(r.caseFiles as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue;
      const cf = v as { clearedSteps?: unknown; completed?: unknown };
      caseFiles[id.slice(0, 64)] = {
        clearedSteps: Array.isArray(cf.clearedSteps)
          ? cf.clearedSteps.filter((s): s is string => typeof s === 'string').slice(0, 8)
          : [],
        completed: cf.completed === true,
      };
    }
  }

  const rivalRaw =
    r.rival && typeof r.rival === 'object' && !Array.isArray(r.rival)
      ? (r.rival as Record<string, unknown>)
      : {};

  let winback: WarrantBoardState['winback'];
  if (r.winback && typeof r.winback === 'object') {
    const wb = r.winback as { factionId?: unknown; writsRemaining?: unknown };
    const remaining = safeCount(wb.writsRemaining, WINBACK_WRIT_WINDOW);
    if (isFactionId(wb.factionId) && remaining > 0) {
      winback = { factionId: wb.factionId, writsRemaining: remaining };
    }
  }

  let requisition: WarrantBoardState['requisition'];
  if (r.requisition && typeof r.requisition === 'object') {
    const price = safeCount((r.requisition as { price?: unknown }).price, 10_000_000);
    if (price > 0) requisition = { price };
  }

  return {
    sealedWrits,
    pendingWrits,
    standing,
    caseFiles,
    rival: {
      encounters: safeCount(rivalRaw.encounters),
      downed: safeCount(rivalRaw.downed),
      escapedWithCrates: safeCount(rivalRaw.escapedWithCrates),
      arcComplete: rivalRaw.arcComplete === true,
      writsSinceTip: safeCount(rivalRaw.writsSinceTip),
    },
    indemnityCounter: safeCount(r.indemnityCounter, INDEMNITY_INTERVAL),
    capstoneComplete: r.capstoneComplete === true,
    ...(winback ? { winback } : {}),
    everHeld: r.everHeld === true || sealedWrits > 0 || pendingWrits.length > 0,
    ...(requisition ? { requisition } : {}),
    totalWritsUnsealed: safeCount(r.totalWritsUnsealed),
  };
}

let writUidCounter = 1;
function nextWritId(): string {
  writUidCounter += 1;
  return `writ_${Date.now().toString(36)}_${writUidCounter}_${Math.floor(Math.random() * 9999)}`;
}

// ==================== STANDING ====================

export function getStandingRank(standing: number): number {
  let rank = 1;
  for (let i = 0; i < STANDING_RANK_THRESHOLDS.length; i += 1) {
    if (standing >= STANDING_RANK_THRESHOLDS[i]) rank = i + 1;
  }
  return rank;
}

export function getFactionRank(board: Pick<WarrantBoardState, 'standing'>, factionId: FactionId): number {
  return getStandingRank(board.standing[factionId] ?? 0);
}

/** Standing threshold of the next rank, or `null` at rank 5. */
export function getNextRankThreshold(standing: number): number | null {
  const rank = getStandingRank(standing);
  return rank >= MAX_STANDING_RANK ? null : STANDING_RANK_THRESHOLDS[rank];
}

/** Progress within the current rank band, 0..1 (1 at rank 5). */
export function getRankProgress(standing: number): number {
  const rank = getStandingRank(standing);
  if (rank >= MAX_STANDING_RANK) return 1;
  const lo = STANDING_RANK_THRESHOLDS[rank - 1];
  const hi = STANDING_RANK_THRESHOLDS[rank];
  return Math.max(0, Math.min(1, (standing - lo) / (hi - lo)));
}

/** Standing gained on a clear (§3.2). Failures and retreats grant 0 and never subtract. */
export function getStandingGain(
  variant: BountyVariant,
  options: { heistDoubled?: boolean; authored?: boolean } = {}
): number {
  if (options.authored) return 25;
  if (variant === 'boss_rush') return 16;
  if (variant === 'black_market_heist') return options.heistDoubled ? 16 : 14;
  if (variant === 'double_boss') return 14;
  if (variant === 'stalker_hunt' || variant === 'convoy_intercept') return 12;
  return 10;
}

export interface RankPerk {
  rank: number;
  /** Short label for the Standing bar's "next" hint. */
  label: string;
  detail: string;
}

/** Shared rank unlocks (§3.2), Case File parts included (Phase 5). */
export const SHARED_RANK_PERKS: readonly RankPerk[] = [
  { rank: 1, label: 'Contracts on writs', detail: 'This issuer appears on your writs.' },
  {
    rank: 2,
    label: 'Case File, part 1',
    detail: "Posts part 1 of this issuer's Case File. Dossiers gain a second, more personal line.",
  },
  { rank: 3, label: 'Counter + Case File part 2', detail: "Opens this issuer's counter and posts Case File part 2." },
  {
    rank: 4,
    label: 'Case File finale + 2 tools',
    detail: 'Posts the Case File finale (a page of Buster\'s Forge Notes). Contracts advertise 2 guaranteed tools.',
  },
  { rank: 5, label: 'Signature perk', detail: "Unlocks this issuer's signature perk." },
];

export const FACTION_SIGNATURE_PERKS: Record<FactionId, { name: string; detail: string; available: boolean }> = {
  post: { name: 'Franked Writs', detail: 'Every writ shows 4 offers instead of 3.', available: true },
  underwriters: {
    name: 'Indemnity',
    detail: 'Once per 3 Underwriters contracts, a failure returns half the strongbox gear.',
    available: true,
  },
  treasury: {
    name: 'Bullion Grade',
    detail: 'Temper Flux on Sky Warden gear adds +5 iLvl instead of +3.',
    available: true,
  },
  baron: {
    name: 'Preferred Client',
    detail: 'Better chosen-trade ratios at the Swap Table (3:1 common, 6:1 rare).',
    available: true,
  },
};

export const FACTION_COUNTERS: Record<FactionId, { name: string; detail: string; available: boolean }> = {
  post: { name: 'Re-route', detail: "Re-roll one pending writ's offers (once per writ).", available: true },
  underwriters: {
    name: 'Appraisal',
    detail: "Preview an offer's guaranteed gear count and top possible iLvl. Free.",
    available: true,
  },
  treasury: {
    name: 'Requisition',
    detail: 'Buy 1 Temper Flux per Endless Dark Bazaar visit.',
    available: true,
  },
  baron: { name: 'Swap Table', detail: 'Trade unwanted Forge Tools: any 3 for 1 random, or name the tool with the Swap Ledger.', available: true },
};

/** Next perk this faction unlocks, or `null` at rank 5. */
export function getNextRankPerk(factionId: FactionId, standing: number): RankPerk | null {
  const rank = getStandingRank(standing);
  if (rank >= MAX_STANDING_RANK) return null;
  const shared = SHARED_RANK_PERKS[rank];
  if (shared.rank === SIGNATURE_RANK) {
    return { ...shared, label: FACTION_SIGNATURE_PERKS[factionId].name, detail: FACTION_SIGNATURE_PERKS[factionId].detail };
  }
  return shared;
}

export function getAdvertisedToolCountForRank(rank: number): number {
  return rank >= DOUBLE_ADVERTISED_RANK ? 2 : 1;
}

export function getOffersPerWrit(board: Pick<WarrantBoardState, 'standing'>): number {
  const post = getFactionRank(board, 'post') >= SIGNATURE_RANK ? 1 : 0;
  return Math.min(MAX_OFFERS_PER_WRIT, BASE_OFFERS_PER_WRIT + post);
}

export function isCounterOpen(board: Pick<WarrantBoardState, 'standing'>, factionId: FactionId): boolean {
  return getFactionRank(board, factionId) >= COUNTER_UNLOCK_RANK;
}

/** Treasury R5 Bullion Grade: Temper Flux at Sky Warden reads this. */
export function hasBullionGrade(board: Pick<WarrantBoardState, 'standing'> | undefined | null): boolean {
  return Boolean(board) && getFactionRank(board as WarrantBoardState, 'treasury') >= SIGNATURE_RANK;
}

/** iLvl added by Temper Flux on Sky Warden gear (+3, or +5 with Treasury Bullion Grade). */
export function getTemperWardenIlvlStep(board: Pick<WarrantBoardState, 'standing'> | undefined | null): number {
  return hasBullionGrade(board) ? 5 : 3;
}

/** Baron R5 Preferred Client: better chosen-trade ratios at the Swap Table. */
export function hasPreferredClient(board: Pick<WarrantBoardState, 'standing'> | undefined | null): boolean {
  return Boolean(board) && getFactionRank(board as WarrantBoardState, 'baron') >= SIGNATURE_RANK;
}

// ==================== WRITS ====================

export function getHeldWritCount(board: Pick<WarrantBoardState, 'sealedWrits' | 'pendingWrits'>): number {
  return board.sealedWrits + board.pendingWrits.length;
}

export function getWritOverflowScrip(frontierLevel: number): number {
  return roundScrip(WRIT_OVERFLOW_SCRIP_BASE * getCurrencyLevelScale(frontierLevel));
}

/** Frontier area level for Scrip scaling: the deepest unlocked Endless Dark depth (41..90). */
export function getWarrantFrontierLevel(highestUnlockedDarkDepth: number): number {
  return ENDLESS_DARK_LEVEL_FLOOR - 1 + Math.max(1, Math.min(50, Math.floor(highestUnlockedDarkDepth)));
}

/**
 * Adds Sealed Writs up to the 5-writ cap. Extra writs convert to Scrip (`overflow` count;
 * the caller pays `overflow × getWritOverflowScrip` and shows a toast).
 */
export function grantSealedWrits(
  board: WarrantBoardState,
  count = 1
): { board: WarrantBoardState; granted: number; overflow: number } {
  const want = Math.max(0, Math.floor(count));
  const room = Math.max(0, MAX_HELD_WRITS - getHeldWritCount(board));
  const granted = Math.min(room, want);
  return {
    board: { ...board, sealedWrits: board.sealedWrits + granted, everHeld: board.everHeld || want > 0 },
    granted,
    overflow: want - granted,
  };
}

export interface RollOffersParams {
  clearedStageIds: string[];
  activeBounties: BountyContract[];
  rng?: () => number;
  /** Dev tools: force every offer's contract type. */
  forcedVariant?: BountyVariant;
  /**
   * Endgame contract stages (Phase 4, §8.2; built by `buildBountyStagePools`): Charybdis depths
   * among the last 15 cleared Maw depths and cleared Spire stages 1–9 of the highest Crown.
   * When any are present, a writ's offers spread across the eligible pillars.
   */
  pillarStageIds?: { maw?: readonly string[]; light?: readonly string[] };
  /**
   * Factions with a posted or active authored Case File step (Phase 5, §4.1): their step is
   * offered on its own, so writs skip them (keeping at least 2 offers on a writ).
   */
  excludeFactionIds?: readonly FactionId[];
  /**
   * Endless Dark Schematics (decision record 0012). When present, an offer on an Endless Dark,
   * Final Maw or Eternal Light stage may advertise one schematic (max 1 per writ). `exclude`
   * lists schematics already advertised on active contracts or other pending writs.
   */
  schematics?: { progress: SchematicProgress; exclude?: readonly string[] };
}

/** Chance that an eligible writ offers a schematic on one of its endgame contracts. */
export const SCHEMATIC_OFFER_CHANCE = 0.2;

/** Whether a contract stage may carry an advertised schematic (Endless Dark, Maw, Spire). */
export function isSchematicRewardStage(stageId: string): boolean {
  return stageId.startsWith('dark-') || getBountyPillarForStageId(stageId) !== 'dark';
}

/**
 * Post-pass on a rolled writ: with `SCHEMATIC_OFFER_CHANCE` per eligible offer (max one per
 * writ), advertise an unowned schematic from an open tier or the next locked tier. Runs after
 * every other roll so seeded writ rolls without `schematics` are unchanged.
 */
function applySchematicAdvertising(
  offers: BountyContract[],
  params: RollOffersParams,
  rng: () => number
): void {
  if (!params.schematics) return;
  for (const offer of offers) {
    if (offer.caseStepId || !isSchematicRewardStage(offer.stageId)) continue;
    if (rng() >= SCHEMATIC_OFFER_CHANCE) continue;
    const candidates = getBountySchematicCandidates(
      params.schematics.progress,
      params.clearedStageIds,
      params.schematics.exclude ?? []
    );
    if (candidates.length === 0) return;
    offer.advertisedSchematic = candidates[Math.floor(rng() * candidates.length)].id;
    return;
  }
}

/** Rook's Tips (§5.3a): after his arc, every Nth unsealed writ gets an extra offer. */
export const ROOK_TIP_INTERVAL = 5;
/** Writs never drop below this many offers when Case File factions are excluded. */
export const MIN_OFFERS_WITH_EXCLUSIONS = 2;

function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pickRivalFaction(
  primary: FactionId,
  usedFactions: ReadonlySet<FactionId>,
  rng: () => number
): FactionId {
  const unused = ALL_FACTION_IDS.filter((f) => f !== primary && !usedFactions.has(f));
  const pool = unused.length > 0 ? unused : ALL_FACTION_IDS.filter((f) => f !== primary);
  // Treasury vs. Baron is the natural rivalry (§4.7): prefer it when available.
  const natural: FactionId | null = primary === 'treasury' ? 'baron' : primary === 'baron' ? 'treasury' : null;
  if (natural && pool.includes(natural) && rng() < 0.5) return natural;
  return pool[Math.floor(rng() * pool.length)] ?? pool[0];
}

/**
 * Rolls the offers for one writ (pure). Factions are distinct and uniform among the four;
 * each offer uses its faction's variant weights, the existing mutator rules and
 * `getPrimaryBossKindForStage`; stages are distinct and avoid active contracts.
 * Applies a pending win-back to the first offer from that faction and rolls a 15%
 * Contested Claim. Returns fewer offers only when there aren't enough eligible stages.
 */
export function rollWritOffers(
  board: WarrantBoardState,
  params: RollOffersParams
): { offers: BountyContract[]; winbackApplied: boolean; contested: boolean } {
  const rng = params.rng ?? Math.random;
  const count = getOffersPerWrit(board);
  const excluded = new Set(params.excludeFactionIds ?? []);
  let factions: FactionId[];
  if (excluded.size === 0) {
    factions = shuffled(ALL_FACTION_IDS, rng).slice(0, Math.min(count, ALL_FACTION_IDS.length));
  } else {
    const open = shuffled(ALL_FACTION_IDS.filter((f) => !excluded.has(f)), rng);
    const topUp = shuffled(ALL_FACTION_IDS.filter((f) => excluded.has(f)), rng);
    const want = Math.min(count, ALL_FACTION_IDS.length);
    factions = open.slice(0, want);
    while (factions.length < Math.min(want, MIN_OFFERS_WITH_EXCLUSIONS) && topUp.length > 0) {
      factions.push(topUp.shift() as FactionId);
    }
  }
  const offers: BountyContract[] = [];
  const usedStages: string[] = [];
  let winbackApplied = false;

  // Phase 4: Act/Endless Dark stages come from the cleared list (Spire/Maw ids have their own
  // pools); with no endgame pools this is exactly the Phase 2 roll (same rng consumption).
  const darkPool = getDarkContractStageIds(params.clearedStageIds);
  const endgamePools: Array<[BountyPillar, readonly string[]]> = (
    [
      ['maw', params.pillarStageIds?.maw ?? []],
      ['light', params.pillarStageIds?.light ?? []],
    ] as Array<[BountyPillar, readonly string[]]>
  ).filter(([, ids]) => ids.length > 0);
  const poolByPillar: Record<BountyPillar, readonly string[]> = {
    dark: darkPool,
    maw: params.pillarStageIds?.maw ?? [],
    light: params.pillarStageIds?.light ?? [],
  };
  // Offers cycle through the eligible pillars in a shuffled order, so an endgame writ usually
  // posts one contract per pillar (a real choice: Shards, Seals or Endless Dark gear).
  const pillarOrder: BountyPillar[] =
    endgamePools.length === 0
      ? ['dark']
      : shuffled(
          [...(darkPool.length > 0 ? (['dark'] as BountyPillar[]) : []), ...endgamePools.map(([p]) => p)],
          rng
        );
  const allStages = [...darkPool, ...endgamePools.flatMap(([, ids]) => ids)];

  for (const [offerIdx, factionId] of factions.entries()) {
    const rank = getFactionRank(board, factionId);
    const tools = pickAdvertisedTools(factionId, getAdvertisedToolCountForRank(rank), rng);
    const isWinback = !winbackApplied && board.winback?.factionId === factionId;
    if (isWinback) {
      tools.push(...pickAdvertisedTools(factionId, 1, rng));
      winbackApplied = true;
    }
    const contractOptions = {
      factionId,
      advertisedTools: tools,
      excludeStageIds: usedStages,
      forcedVariant: params.forcedVariant,
      allowReplaceWhenForced: true,
      maxActiveBounties: 99,
      rng,
    };
    const preferredPillar = pillarOrder[offerIdx % pillarOrder.length];
    let offer = createBountyContract([...poolByPillar[preferredPillar]], params.activeBounties, contractOptions);
    if (!offer && endgamePools.length > 0) {
      // Preferred pillar is out of free stages: fall back to any eligible stage.
      offer = createBountyContract(allStages, params.activeBounties, contractOptions);
    }
    if (!offer) break;
    usedStages.push(offer.stageId);
    const pillar = getBountyPillarForStageId(offer.stageId);
    offer.offerLine =
      (isWinback
        ? pickFactionLine(factionId, 'winback', { markName: offer.markName, rng })
        : pickFactionPillarLine(factionId, pillar, 'offer', { markName: offer.markName, rng })) ?? undefined;
    if (isWinback) offer.winback = true;
    offers.push(offer);
  }

  let contested = false;
  if (offers.length >= 2 && rng() < CONTESTED_CLAIM_CHANCE) {
    // Never contest the win-back offer: that faction is already making amends.
    const candidates = offers.map((o, i) => (o.winback ? -1 : i)).filter((i) => i >= 0);
    if (candidates.length > 0) {
      const idx = candidates[Math.floor(rng() * candidates.length)];
      const primary = offers[idx];
      const primaryFaction = primary.factionId ?? 'post';
      const used = new Set<FactionId>(offers.map((o) => o.factionId ?? 'post'));
      const rival = pickRivalFaction(primaryFaction, used, rng);
      const rivalTools = pickAdvertisedTools(rival, getAdvertisedToolCountForRank(getFactionRank(board, rival)), rng);
      primary.contested = {
        factionId: rival,
        advertisedTools: rivalTools,
        offerLine:
          pickFactionPillarLine(rival, getBountyPillarForStageId(primary.stageId), 'offer', {
            markName: primary.markName,
            rng,
          }) ?? undefined,
      };
      contested = true;
    }
  }

  applySchematicAdvertising(offers, params, rng);
  return { offers, winbackApplied, contested };
}

/** Steps the win-back window after a writ is unsealed (applied or expired). */
function advanceWinback(
  winback: WarrantBoardState['winback'],
  applied: boolean
): WarrantBoardState['winback'] {
  if (!winback || applied) return undefined;
  const remaining = winback.writsRemaining - 1;
  return remaining > 0 ? { ...winback, writsRemaining: remaining } : undefined;
}

/**
 * Rook's Tips (§5.3a): one extra offer from a random faction (preferring one not already on the
 * writ), never contested and never authored. Respects the 5-offer hard cap.
 */
export function rollRookTipOffer(
  board: WarrantBoardState,
  params: RollOffersParams,
  existing: readonly BountyContract[]
): BountyContract | null {
  if (existing.length >= MAX_OFFERS_PER_WRIT) return null;
  const rng = params.rng ?? Math.random;
  const onWrit = new Set(existing.map((o) => o.factionId ?? 'post'));
  const fresh = ALL_FACTION_IDS.filter((f) => !onWrit.has(f));
  const pool = fresh.length > 0 ? fresh : [...ALL_FACTION_IDS];
  const factionId = pool[Math.floor(rng() * pool.length)] ?? 'post';
  const darkPool = getDarkContractStageIds(params.clearedStageIds);
  const allStages = [...darkPool, ...(params.pillarStageIds?.maw ?? []), ...(params.pillarStageIds?.light ?? [])];
  const offer = createBountyContract(allStages, params.activeBounties, {
    factionId,
    advertisedTools: pickAdvertisedTools(factionId, getAdvertisedToolCountForRank(getFactionRank(board, factionId)), rng),
    excludeStageIds: existing.map((o) => o.stageId),
    forcedVariant: params.forcedVariant,
    allowReplaceWhenForced: true,
    maxActiveBounties: 99,
    rng,
  });
  if (!offer) return null;
  offer.rookTip = true;
  offer.offerLine =
    pickFactionPillarLine(factionId, getBountyPillarForStageId(offer.stageId), 'offer', {
      markName: offer.markName,
      rng,
    }) ?? undefined;
  return offer;
}

export type UnsealResult =
  | {
      ok: true;
      board: WarrantBoardState;
      writ: PendingWrit;
      contested: boolean;
      /** Set when Rook's Tips added an offer to this writ (the caller plays his radio line). */
      rookTip?: { factionId: FactionId; markName?: string };
    }
  | { ok: false; reason: 'no_sealed_writs' | 'no_eligible_stages'; board: WarrantBoardState };

/** Unseals one Sealed Writ: rolls its offers and keeps them pending on the writ (§4.1). */
export function unsealWrit(board: WarrantBoardState, params: RollOffersParams): UnsealResult {
  if (board.sealedWrits <= 0) return { ok: false, reason: 'no_sealed_writs', board };
  const rolled = rollWritOffers(board, params);
  if (rolled.offers.length === 0) return { ok: false, reason: 'no_eligible_stages', board };
  // Rook's Tips (§5.3a): post-arc, every 5th unsealed writ gets an extra offer.
  const writsSinceTip = board.rival.writsSinceTip + 1;
  let tip: BountyContract | null = null;
  if (board.rival.arcComplete && writsSinceTip >= ROOK_TIP_INTERVAL) {
    tip = rollRookTipOffer(board, params, rolled.offers);
  }
  const offers = tip ? [...rolled.offers, tip] : rolled.offers;
  const writ: PendingWrit = { id: nextWritId(), offers, createdAt: Date.now() };
  const next: WarrantBoardState = {
    ...board,
    sealedWrits: board.sealedWrits - 1,
    pendingWrits: [...board.pendingWrits, writ],
    totalWritsUnsealed: board.totalWritsUnsealed + 1,
    rival: { ...board.rival, writsSinceTip: tip ? 0 : writsSinceTip },
  };
  const winback = advanceWinback(board.winback, rolled.winbackApplied);
  if (winback) next.winback = winback;
  else delete next.winback;
  return {
    ok: true,
    board: next,
    writ,
    contested: rolled.contested,
    ...(tip ? { rookTip: { factionId: tip.factionId ?? 'post', markName: tip.markName } } : {}),
  };
}

/** Adds a writ with pre-rolled offers directly (dev tools: force a contract type). */
export function addPendingWrit(board: WarrantBoardState, offers: BountyContract[]): WarrantBoardState {
  if (offers.length === 0) return board;
  const writ: PendingWrit = { id: nextWritId(), offers, createdAt: Date.now() };
  const pendingWrits = [...board.pendingWrits, writ].slice(-MAX_HELD_WRITS);
  const sealedWrits = Math.min(board.sealedWrits, MAX_HELD_WRITS - pendingWrits.length);
  return { ...board, pendingWrits, sealedWrits, everHeld: true };
}

export type AcceptResult =
  | {
      ok: true;
      board: WarrantBoardState;
      contract: BountyContract;
      slightedFactionId?: FactionId;
    }
  | {
      ok: false;
      reason: 'board_full' | 'unknown_writ' | 'unknown_offer' | 'stage_taken' | 'invalid_side';
      board: WarrantBoardState;
    };

export const BOARD_FULL_MESSAGE = 'Board full: serve or burn a warrant first.';

/**
 * Accepts one offer from a pending writ. The writ is consumed and the other offers are
 * discarded. For a Contested Claim, `chosenFactionId` picks the side: the chosen faction
 * becomes the issuer (its advertised tools are paid), the other gets nothing and opens a
 * win-back window (§4.7).
 */
export function acceptOffer(
  board: WarrantBoardState,
  params: {
    writId: string;
    offerId: string;
    activeBounties: BountyContract[];
    maxActiveBounties: number;
    chosenFactionId?: FactionId;
    now?: number;
  }
): AcceptResult {
  if (params.activeBounties.length >= params.maxActiveBounties) {
    return { ok: false, reason: 'board_full', board };
  }
  const writ = board.pendingWrits.find((w) => w.id === params.writId);
  if (!writ) return { ok: false, reason: 'unknown_writ', board };
  const offer = writ.offers.find((o) => o.id === params.offerId);
  if (!offer) return { ok: false, reason: 'unknown_offer', board };
  if (params.activeBounties.some((b) => b.stageId === offer.stageId)) {
    return { ok: false, reason: 'stage_taken', board };
  }

  const primaryFaction = offer.factionId ?? 'post';
  let contract: BountyContract = { ...offer };
  let slightedFactionId: FactionId | undefined;
  if (offer.contested) {
    const chosen = params.chosenFactionId ?? primaryFaction;
    if (chosen !== primaryFaction && chosen !== offer.contested.factionId) {
      return { ok: false, reason: 'invalid_side', board };
    }
    if (chosen === primaryFaction) {
      slightedFactionId = offer.contested.factionId;
    } else {
      slightedFactionId = primaryFaction;
      contract = {
        ...contract,
        factionId: chosen,
        advertisedTools: [...offer.contested.advertisedTools],
        offerLine: offer.contested.offerLine,
        winback: undefined,
      };
    }
    delete contract.contested;
    contract.slightedFactionId = slightedFactionId;
  }
  contract.createdAt = params.now ?? Date.now();
  contract.id = nextBountyUid();

  const next: WarrantBoardState = {
    ...board,
    pendingWrits: board.pendingWrits.filter((w) => w.id !== writ.id),
    everHeld: true,
  };
  if (slightedFactionId) {
    next.winback = { factionId: slightedFactionId, writsRemaining: WINBACK_WRIT_WINDOW };
  }
  return { ok: true, board: next, contract, slightedFactionId };
}

/** Post R3 Re-route: re-roll a pending writ's offers once per writ. */
export function rerouteWrit(
  board: WarrantBoardState,
  writId: string,
  params: RollOffersParams
): { ok: boolean; board: WarrantBoardState; reason?: 'locked' | 'unknown_writ' | 'already_rerouted' | 'no_eligible_stages' } {
  if (!isCounterOpen(board, 'post')) return { ok: false, board, reason: 'locked' };
  const writ = board.pendingWrits.find((w) => w.id === writId);
  if (!writ) return { ok: false, board, reason: 'unknown_writ' };
  if (writ.rerolled) return { ok: false, board, reason: 'already_rerouted' };
  // A re-route keeps any win-back marker untouched (it was already spent or not on this writ).
  const rolled = rollWritOffers({ ...board, winback: undefined }, params);
  if (rolled.offers.length === 0) return { ok: false, board, reason: 'no_eligible_stages' };
  return {
    ok: true,
    board: {
      ...board,
      pendingWrits: board.pendingWrits.map((w) =>
        w.id === writId ? { ...w, offers: rolled.offers, rerolled: true } : w
      ),
    },
  };
}

export function getRerouteCost(frontierLevel: number): number {
  return roundScrip(REROUTE_SCRIP_BASE * getCurrencyLevelScale(frontierLevel));
}

/** Burn refund: 25% of a writ's Bazaar price (Maw warrant discount applies). */
export function getBurnRefund(frontierLevel: number, mawBonuses?: CompiledMawBonuses): number {
  return Math.max(1, Math.floor(getBazaarWarrantPrice(frontierLevel, mawBonuses) * BURN_REFUND_FRACTION));
}

export function getRequisitionPrice(areaLevel: number): number {
  return roundScrip(REQUISITION_SCRIP_BASE * getCurrencyLevelScale(areaLevel));
}

/** An Endless Dark Bazaar visit posts a Requisition slip when the Treasury counter is open. */
export function offerRequisitionSlip(board: WarrantBoardState, areaLevel: number): WarrantBoardState {
  if (!isCounterOpen(board, 'treasury') || areaLevel < ENDLESS_DARK_LEVEL_FLOOR) return board;
  return { ...board, requisition: { price: getRequisitionPrice(areaLevel) } };
}

// ==================== RESULTS ====================

export interface ContractResultOutcome {
  board: WarrantBoardState;
  factionId: FactionId;
  gain: number;
  standingBefore: number;
  standingAfter: number;
  rankBefore: number;
  rankAfter: number;
  /** True when Underwriters Indemnity pays out on this failure. */
  indemnityPaid: boolean;
}

/**
 * Applies a served contract's result: Standing on clear (never negative), rank tracking,
 * and the Underwriters R5 Indemnity charge. Legacy contracts earn Standing too (their
 * backfilled issuer), so migrated saves aren't left behind.
 */
export function applyContractResult(
  board: WarrantBoardState,
  params: {
    contract: Pick<BountyContract, 'factionId' | 'variant' | 'caseStepId'>;
    cleared: boolean;
    heistDoubled?: boolean;
  }
): ContractResultOutcome {
  const factionId = params.contract.factionId ?? 'post';
  const before = board.standing[factionId] ?? 0;
  const gain = params.cleared
    ? getStandingGain(params.contract.variant, {
        heistDoubled: params.heistDoubled,
        authored: Boolean(params.contract.caseStepId),
      })
    : 0;
  const after = before + gain;
  const rankBefore = getStandingRank(before);
  const rankAfter = getStandingRank(after);
  let indemnityCounter = board.indemnityCounter;
  let indemnityPaid = false;
  if (factionId === 'underwriters') {
    if (rankBefore >= SIGNATURE_RANK) {
      const charged = indemnityCounter >= INDEMNITY_INTERVAL - 1;
      if (!params.cleared && charged) {
        indemnityPaid = true;
        indemnityCounter = 0;
      } else {
        indemnityCounter = Math.min(INDEMNITY_INTERVAL - 1, indemnityCounter + 1);
      }
    }
    // Reaching R5 starts the Indemnity charged.
    if (rankBefore < SIGNATURE_RANK && rankAfter >= SIGNATURE_RANK) {
      indemnityCounter = INDEMNITY_INTERVAL - 1;
    }
  }
  return {
    board: {
      ...board,
      standing: { ...board.standing, [factionId]: after },
      indemnityCounter,
    },
    factionId,
    gain,
    standingBefore: before,
    standingAfter: after,
    rankBefore,
    rankAfter,
    indemnityPaid,
  };
}

/** Indemnity returns half the strongbox gear (rounded down), best iLvl first. */
export function selectIndemnityItems<T extends { itemLevel?: number }>(items: readonly T[]): T[] {
  const keep = Math.floor(items.length / 2);
  if (keep <= 0) return [];
  return [...items]
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => (b.item.itemLevel ?? 0) - (a.item.itemLevel ?? 0) || a.idx - b.idx)
    .slice(0, keep)
    .map((e) => e.item);
}

export function isIndemnityCharged(board: Pick<WarrantBoardState, 'indemnityCounter' | 'standing'>): boolean {
  return (
    getFactionRank(board, 'underwriters') >= SIGNATURE_RANK &&
    board.indemnityCounter >= INDEMNITY_INTERVAL - 1
  );
}

/** Rook counters (§5.3). */
export function recordRivalEvent(
  board: WarrantBoardState,
  event: 'arrival' | 'snatched' | 'defeated' | 'escaped',
  stolenCount: number
): WarrantBoardState {
  const rival = { ...board.rival };
  if (event === 'arrival') rival.encounters += 1;
  else if (event === 'defeated') rival.downed += 1;
  else if (event === 'escaped' && stolenCount > 0) rival.escapedWithCrates += 1;
  else return board;
  return { ...board, rival };
}

/** Dev cheat: +N Standing to every faction (rank tracking via the usual helpers). */
export function addStandingToAll(board: WarrantBoardState, amount: number): WarrantBoardState {
  const standing = { ...board.standing };
  let indemnityCounter = board.indemnityCounter;
  for (const id of ALL_FACTION_IDS) {
    const before = standing[id];
    standing[id] = Math.max(0, before + Math.floor(amount));
    if (id === 'underwriters' && getStandingRank(before) < SIGNATURE_RANK && getStandingRank(standing[id]) >= SIGNATURE_RANK) {
      indemnityCounter = INDEMNITY_INTERVAL - 1;
    }
  }
  return { ...board, standing, indemnityCounter, everHeld: true };
}

// ==================== APPRAISAL (Underwriters counter) ====================

export interface OfferAppraisal {
  guaranteedGear: number;
  maxGear: number;
  topIlvl: number;
  /** Fixed for the contract, whatever build flies it. */
  enemyLevel: number;
  lootMinIlvl: number;
  lootMaxIlvl: number;
}

/**
 * Pure information for the Underwriters Appraisal counter (§4.4): the strongbox's
 * guaranteed gear count (cache rolls before any combat drops) and the top possible iLvl,
 * mirroring `resolveBountyClearSpoils`.
 */
export function appraiseOffer(
  offer: Pick<BountyContract, 'variant'>,
  scaling: Pick<BountyRunScaling, 'finaleChaseMax' | 'lootMinIlvl' | 'lootMaxIlvl' | 'enemyLevel'>
): OfferAppraisal {
  // Escrow + cache always totals at least 2 gear items; the cache tops up to 4 (6 for a doubled Heist).
  return {
    guaranteedGear: 2,
    maxGear: offer.variant === 'black_market_heist' ? 6 : 4,
    topIlvl: Math.max(scaling.finaleChaseMax, scaling.lootMaxIlvl),
    enemyLevel: scaling.enemyLevel,
    lootMinIlvl: scaling.lootMinIlvl,
    lootMaxIlvl: scaling.lootMaxIlvl,
  };
}

// ==================== HELPERS FOR UI ====================

export function getFactionRankUpLine(factionId: FactionId, rank: number): string | undefined {
  return pickFactionLine(factionId, 'rank_up', { rank }) ?? undefined;
}

export function getSlightedLine(factionId: FactionId, rng?: () => number): string | undefined {
  return pickFactionLine(factionId, 'slighted', { rng }) ?? undefined;
}

export function getFactionShortName(factionId: FactionId): string {
  return FACTIONS[factionId].shortName;
}
