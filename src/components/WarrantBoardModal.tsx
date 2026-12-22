import { SchematicChip } from './hangar/SchematicChip';
import { BookOpen, Flame, FolderOpen, Lock, MailOpen, Navigation, RefreshCw, Scale, Shuffle, Stamp, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  BOUNTY_MUTATORS,
  getBountyPillarForStageId,
  getContractPrimaryBossKind,
  getContractVariantLabel,
} from '../game/bounties';
import { BOUNTY_PILLAR_META, getContractStrongboxExtras } from '../game/bountyPillars';
import { AbyssalShardIcon } from './AbyssalShardIcon';
import { SolarSealIcon } from './SolarSealIcon';
import { getStageById } from '../game/campaign';
import { CRAFT_ORB_META } from '../game/craftOrbs';
import { ALL_FACTION_IDS, FACTIONS, type FactionId, getMarkHullClass } from '../game/factions';
import type { BountyContract, BountyMutatorId, CraftOrbId, CraftOrbInventory, ForgeNoteId, WarrantBoardState } from '../game/types';
import {
  buildPostedCaseOffer,
  CAPSTONE_SEALED_LINE,
  type CaseFileView,
  findCaseStep,
  getCapstoneSecondaryChoices,
} from '../game/caseFiles';
import { FORGE_NOTE_META } from '../game/forgeNotes';
import { RADIO_SPEAKERS } from '../game/radioChatter';
import type { SwapOffer, SwapRequest } from '../game/swapTable';
import {
  FACTION_COUNTERS,
  FACTION_SIGNATURE_PERKS,
  getFactionRank,
  getHeldWritCount,
  getNextRankPerk,
  getNextRankThreshold,
  getRankProgress,
  getStandingGain,
  isCounterOpen,
  isIndemnityCharged,
  MAX_HELD_WRITS,
  type OfferAppraisal,
} from '../game/warrantBoard';
import { BountySealIcon } from './BountySealIcon';
import { BrassScripIcon } from './BrassScripIcon';
import { CraftOrbIcon } from './CraftOrbIcon';
import { FactionCrest } from './FactionCrest';
import { SwapTableModal } from './SwapTableModal';
import { Term } from './Term';

export interface WarrantBoardModalProps {
  board: WarrantBoardState;
  activeBounties: BountyContract[];
  maxActiveBounties: number;
  maxAttempts: number;
  brassScrip: number;
  rerouteCost: number;
  burnRefund: number;
  onClose: () => void;
  onUnseal: () => { ok: boolean; message?: string };
  onAccept: (
    writId: string,
    offerId: string,
    chosenFactionId?: FactionId
  ) => { ok: boolean; message?: string };
  onBurn: (contractId: string) => { ok: boolean; refund: number };
  onReroute: (writId: string) => { ok: boolean; message?: string };
  onBuyRequisition: () => { ok: boolean; message?: string };
  onLocate: (stageId: string) => void;
  /** Underwriters Appraisal (R3): strongbox preview for an offer. */
  appraise: (offer: BountyContract) => OfferAppraisal;
  /** Baron R3 counter: the Swap Table (§6.3). */
  craftOrbs?: CraftOrbInventory;
  forgeNotes?: readonly ForgeNoteId[];
  preferredClient?: boolean;
  onForgeSwap?: (offer: SwapOffer, request: SwapRequest) => { ok: boolean; message: string };
  /** Maw Shard Yield refit multiplier (Maw contract strongbox Shards scale with it). */
  shardYieldMult?: number;
  /** Case Files (Phase 5): one view per file (posted steps become free pinned offers). */
  caseFileViews?: readonly CaseFileView[];
  onAcceptCaseStep?: (stepId: string, secondaryMutatorId?: BountyMutatorId) => { ok: boolean; message?: string };
  /** What an advertised schematic would pay now (`previewSchematicPayout`); null hides the chip. */
  previewSchematicPayout?: (advertisedId: string) => 'advertised' | 'substitute' | null;
}

interface Feedback {
  ok: boolean;
  text: string;
}

const CORK_BG =
  'radial-gradient(ellipse at 20% 0%, rgba(212,160,72,0.10), transparent 55%), radial-gradient(circle at 1px 1px, rgba(255,226,170,0.05) 1px, transparent 0) 0 0 / 14px 14px, linear-gradient(180deg, #1C140D 0%, #140F0A 60%, #0E0B08 100%)';

function ToolChips({ tools, size = 'w-4 h-4' }: { tools: readonly CraftOrbId[]; size?: string }) {
  if (tools.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {tools.map((t, i) => (
        <span
          key={`${t}-${i}`}
          title={`${CRAFT_ORB_META[t].name}: ${CRAFT_ORB_META[t].shortRule}`}
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] font-semibold ${CRAFT_ORB_META[t].borderClass} ${CRAFT_ORB_META[t].bgClass} ${CRAFT_ORB_META[t].textClass}`}
        >
          <CraftOrbIcon orbId={t} className={`${size} shrink-0`} />
          <span className="whitespace-nowrap">{CRAFT_ORB_META[t].name}</span>
        </span>
      ))}
    </span>
  );
}

function Pin({ color = '#E25A4A' }: { color?: string }) {
  return (
    <span
      aria-hidden="true"
      className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full border border-black/50 shadow-[0_2px_3px_rgba(0,0,0,0.6)]"
      style={{ background: `radial-gradient(circle at 35% 35%, #fff8, ${color} 55%)` }}
    />
  );
}

function StandingBar({ standing, accentHex }: { standing: number; accentHex: string }) {
  const pct = Math.round(getRankProgress(standing) * 100);
  return (
    <div className="h-1.5 w-full rounded-full bg-black/45 border border-white/10 overflow-hidden" aria-hidden="true">
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: accentHex }} />
    </div>
  );
}

/**
 * Warrant Board (BOUNTY_FORGE_WORKSHOP.md §4.6): a brass-and-cork pinboard reachable from
 * the Campaign Map. Sealed writs, pending offers (incl. Contested Claims), active contracts
 * with Burn, Standing bars with next-rank perks, Faction Counters and a Case File placeholder.
 * Scrolls as one column on phones (~844×390) and splits into two columns from `lg`.
 */
export function WarrantBoardModal({
  previewSchematicPayout = () => 'advertised',
  board,
  activeBounties,
  maxActiveBounties,
  maxAttempts,
  brassScrip,
  rerouteCost,
  burnRefund,
  onClose,
  onUnseal,
  onAccept,
  onBurn,
  onReroute,
  onBuyRequisition,
  onLocate,
  appraise,
  craftOrbs,
  forgeNotes = [],
  preferredClient = false,
  onForgeSwap,
  shardYieldMult = 1,
  caseFileViews = [],
  onAcceptCaseStep,
}: WarrantBoardModalProps) {
  const [capstoneChoice, setCapstoneChoice] = useState<BountyMutatorId | null>(null);
  const [openFileId, setOpenFileId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [swapOpen, setSwapOpen] = useState(false);
  const [confirmBurnId, setConfirmBurnId] = useState<string | null>(null);
  const [appraisedIds, setAppraisedIds] = useState<Set<string>>(() => new Set());
  const held = getHeldWritCount(board);
  const atCap = activeBounties.length >= maxActiveBounties;
  const appraisalOpen = isCounterOpen(board, 'underwriters');
  const rerouteOpen = isCounterOpen(board, 'post');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const report = (res: { ok: boolean; message?: string }, okText: string) => {
    setFeedback({ ok: res.ok, text: res.ok ? okText : res.message ?? 'Not possible right now.' });
  };

  const sortedFactions = useMemo(() => ALL_FACTION_IDS, []);

  /** Phase 4: which pillar the contract sits in, and the level it scales from. */
  const renderPillarBadge = (stageId: string) => {
    const pillar = getBountyPillarForStageId(stageId);
    const meta = BOUNTY_PILLAR_META[pillar];
    const stage = getStageById(stageId);
    return (
      <span
        title={pillar === 'dark' ? `${meta.label} · scales with your Endless Dark frontier` : `${meta.label} · contract scales from Lv ${stage.areaLevel}`}
        className="px-1.5 py-0.5 rounded bg-black/50 border font-bold tracking-wide"
        style={{ borderColor: `${meta.accentHex}99`, color: meta.accentHex }}
      >
        {meta.badge}
        {pillar !== 'dark' ? ` · Lv ${stage.areaLevel}` : ''}
      </span>
    );
  };

  /** §8.4 strongbox extras shown next to the advertised tools. */
  const renderExtras = (stageId: string) => {
    const extras = getContractStrongboxExtras(stageId, { shardYieldMult });
    if (extras.shards <= 0 && extras.seals <= 0) return null;
    return (
      <span
        title="Added to the strongbox. Kept only if you clear the contract."
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-white/15 bg-black/35 text-[11px] font-semibold"
      >
        {extras.shards > 0 ? (
          <span className="inline-flex items-center gap-0.5 text-teal-200">
            <AbyssalShardIcon className="w-3 h-3" />
            <span className="font-mono-tabular">+{extras.shards.toLocaleString()}</span> Shards
          </span>
        ) : (
          <span className="inline-flex items-center gap-0.5 text-[#FCE8B2]">
            <SolarSealIcon size={11} />
            <span className="font-mono-tabular">+{extras.seals.toLocaleString()}</span> Seals
          </span>
        )}
      </span>
    );
  };

  const renderOfferMeta = (offer: BountyContract) => {
    const stage = getStageById(offer.stageId);
    const variant = getContractVariantLabel(offer);
    const mutator = BOUNTY_MUTATORS[offer.mutatorId];
    return (
      <div className="flex flex-wrap items-center gap-1 text-[11px]">
        {renderPillarBadge(offer.stageId)}
        <span className="px-1.5 py-0.5 rounded bg-black/40 border border-[#7E5B2B]/70 text-[#F0DDB8] font-mono-tabular font-bold">
          {stage.code}
        </span>
        <span
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/40 border"
          style={{ borderColor: `${variant.accentHex}88`, color: variant.accentHex }}
        >
          <BountySealIcon variant={offer.variant} className="w-3 h-3 shrink-0" />
          {variant.title}
        </span>
        <span
          title={mutator.shortRule}
          className="px-1.5 py-0.5 rounded bg-black/40 border"
          style={{ borderColor: `${mutator.accentHex}77`, color: mutator.accentHex }}
        >
          {mutator.name}
        </span>
      </div>
    );
  };

  const renderStandingGain = (offer: BountyContract) => {
    const gain = getStandingGain(offer.variant);
    const doubled = offer.variant === 'black_market_heist' ? getStandingGain(offer.variant, { heistDoubled: true }) : null;
    return (
      <span className="text-xs text-emerald-200/90 whitespace-nowrap">
        <span className="font-mono-tabular">
          +{gain}
          {doubled ? `/${doubled}` : ''}
        </span>{' '}
        <Term id="standing">Standing</Term>
      </span>
    );
  };

  const renderLevels = (offer: BountyContract) => {
    const a = appraise(offer);
    return (
      <div className="text-xs text-[#C8B99D]">
        Enemies Lv <span className="font-mono-tabular">{a.enemyLevel}</span> · Loot iLvl{' '}
        <span className="font-mono-tabular">{a.lootMinIlvl}–{a.lootMaxIlvl}</span>
      </div>
    );
  };

  const renderAppraisal = (offer: BountyContract) => {
    if (!appraisalOpen) return null;
    if (!appraisedIds.has(offer.id)) {
      return (
        <button
          type="button"
          onClick={() => setAppraisedIds((prev) => new Set(prev).add(offer.id))}
          className="inline-flex items-center gap-1 text-xs text-sky-200 hover:text-sky-100 underline decoration-dotted cursor-pointer"
        >
          <Scale className="w-3 h-3" /> Appraise
        </button>
      );
    }
    const a = appraise(offer);
    return (
      <span className="text-xs text-sky-200/95">
        Appraisal: <span className="font-mono-tabular">{a.guaranteedGear}+</span> gear (up to{' '}
        <span className="font-mono-tabular">{a.maxGear}</span>) · top iLvl{' '}
        <span className="font-mono-tabular">{a.topIlvl}</span>
      </span>
    );
  };

  const renderSingleOffer = (writId: string, offer: BountyContract) => {
    const faction = FACTIONS[offer.factionId ?? 'post'];
    const hull = getMarkHullClass(getContractPrimaryBossKind(offer));
    const stage = getStageById(offer.stageId);
    return (
      <article
        key={offer.id}
        className="relative rounded-lg border bg-[#F3E6C8]/[0.04] p-3 flex flex-col gap-2 shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
        style={{ borderColor: `${faction.accentHex}77` }}
      >
        <Pin color={faction.accentHex} />
        <header className="flex items-start gap-2">
          <span className="w-9 h-9 shrink-0 rounded-md overflow-hidden border" style={{ borderColor: `${faction.accentHex}AA` }}>
            <FactionCrest crestId={faction.crestId} title={`${faction.name} crest`} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider truncate" style={{ color: faction.accentHex }}>
              {faction.issuerName}
            </div>
            <h4 className="font-display text-sm font-bold text-[#FAF2E2] leading-tight">
              Wanted: the <span className="text-[#FDE68A]">{offer.markName}</span>
            </h4>
            <div className="text-xs text-[#C8B99D] truncate">
              {hull} · {stage.name}
            </div>
          </div>
          {offer.winback && (
            <span className="shrink-0 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/50 text-[11px] font-semibold uppercase text-emerald-200">
              Win-back
            </span>
          )}
        </header>
        {renderOfferMeta(offer)}
        {offer.offerLine && (
          <p className="text-xs italic leading-snug text-[#E9DFCB]">&ldquo;{offer.offerLine}&rdquo;</p>
        )}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-xs text-[#A8977A]">Pays:</span>
          <ToolChips tools={offer.advertisedTools ?? []} />
          {offer.advertisedSchematic && (
            <SchematicChip
              schematicId={offer.advertisedSchematic}
              payout={previewSchematicPayout(offer.advertisedSchematic)}
            />
          )}
          {renderExtras(offer.stageId)}
          {renderStandingGain(offer)}
        </div>
        {renderLevels(offer)}
        {renderAppraisal(offer)}
        <button
          type="button"
          disabled={atCap}
          onClick={() => report(onAccept(writId, offer.id), `Stamped: the ${offer.markName} is yours to serve.`)}
          className="wh-btn-brass mt-auto min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Stamp className="w-3.5 h-3.5 text-[#231405]" />
          {atCap ? 'Board full' : 'Accept writ'}
        </button>
      </article>
    );
  };

  const renderContestedOffer = (writId: string, offer: BountyContract) => {
    const contested = offer.contested;
    if (!contested) return renderSingleOffer(writId, offer);
    const sides: Array<{ factionId: FactionId; tools: CraftOrbId[]; line?: string }> = [
      { factionId: offer.factionId ?? 'post', tools: offer.advertisedTools ?? [], line: offer.offerLine },
      { factionId: contested.factionId, tools: contested.advertisedTools, line: contested.offerLine },
    ];
    const hull = getMarkHullClass(getContractPrimaryBossKind(offer));
    const stage = getStageById(offer.stageId);
    return (
      <article
        key={offer.id}
        className="relative rounded-lg border border-[#E25A4A]/70 bg-[#2A0D0D]/25 p-3 flex flex-col gap-2 shadow-[0_6px_14px_rgba(0,0,0,0.45)] sm:col-span-2"
      >
        <Pin />
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="font-display text-sm font-bold text-[#FAF2E2] leading-tight">
            Contested Claim: the <span className="text-[#FDE68A]">{offer.markName}</span>
          </h4>
          <span className="text-xs text-[#C8B99D]">
            {hull} · {stage.name}
          </span>
        </div>
        {renderOfferMeta(offer)}
        <p className="text-xs text-[#D8C7A6]">
          Two issuers claim this hull. Serve the writ for one: they pay and earn the Standing. The other
          gets nothing and loses nothing, but will want you back.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {sides.map((side, idx) => {
            const f = FACTIONS[side.factionId];
            return (
              <div
                key={side.factionId}
                className={`rounded-md border p-2.5 flex flex-col gap-1.5 bg-black/25 ${idx === 1 ? 'sm:border-l-2' : ''}`}
                style={{ borderColor: `${f.accentHex}88` }}
              >
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 shrink-0 rounded overflow-hidden border" style={{ borderColor: `${f.accentHex}AA` }}>
                    <FactionCrest crestId={f.crestId} title={`${f.name} crest`} />
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-wide truncate" style={{ color: f.accentHex }}>
                    {f.issuerName}
                  </span>
                </div>
                {side.line && <p className="text-xs italic leading-snug text-[#E9DFCB]">&ldquo;{side.line}&rdquo;</p>}
                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolChips tools={side.tools} />
                </div>
                <button
                  type="button"
                  disabled={atCap}
                  onClick={() =>
                    report(
                      onAccept(writId, offer.id, side.factionId),
                      `Served for ${f.shortName}. The ${offer.markName} is yours.`
                    )
                  }
                  className="wh-btn-brass min-h-[38px] px-3 py-1 rounded-lg text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Stamp className="w-3.5 h-3.5 text-[#231405]" />
                  {atCap ? 'Board full' : `Serve for ${f.shortName}`}
                </button>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {renderExtras(offer.stageId)}
          {renderStandingGain(offer)}
          {renderLevels(offer)}
        {renderAppraisal(offer)}
        </div>
      </article>
    );
  };

  /** A posted Case File step: a free, pinned authored offer (no writ needed). */
  const renderCaseOffer = (view: CaseFileView) => {
    const offer = buildPostedCaseOffer(view);
    const step = view.step;
    if (!step) return null;
    const faction = FACTIONS[view.file.factionId];
    const accent = view.file.kind === 'rival' ? '#F59E0B' : faction.accentHex;
    const total = view.file.steps.length;
    const isCapstone = view.file.kind === 'capstone';
    const choices = isCapstone ? getCapstoneSecondaryChoices(step) : [];
    if (!offer) {
      return (
        <article key={view.file.id} className="relative rounded-lg border border-dashed p-3 text-xs text-[#C8B99D]" style={{ borderColor: `${accent}77` }}>
          <Pin color={accent} />
          {view.file.title}: no free stage for part {step.index}. Serve or burn a contract first.
        </article>
      );
    }
    const stage = getStageById(offer.stageId);
    return (
      <article
        key={view.file.id}
        className={`relative rounded-lg border-2 bg-[#2A1C0C]/40 p-3 flex flex-col gap-2 shadow-[0_6px_14px_rgba(0,0,0,0.5)] ${isCapstone ? 'sm:col-span-2' : ''}`}
        style={{ borderColor: `${accent}AA` }}
      >
        <Pin color={accent} />
        <header className="flex items-start gap-2">
          <span className="w-9 h-9 shrink-0 rounded-md overflow-hidden border" style={{ borderColor: `${accent}AA` }}>
            <FactionCrest crestId={view.file.crestId} title={`${view.file.title} crest`} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider truncate" style={{ color: accent }}>
              <Term id="case_file">Case File</Term> · {view.file.title}
              {total > 1 ? ` · Part ${step.index}/${total}` : ''}
            </div>
            <h4 className="font-display text-sm font-bold text-[#FAF2E2] leading-tight">
              {step.title}: the <span className="text-[#FDE68A]">{offer.markName}</span>
            </h4>
            <div className="text-xs text-[#C8B99D] truncate">
              {step.rookArc ? 'black-lacquer racer' : getMarkHullClass(getContractPrimaryBossKind(offer))} · {stage.name}
            </div>
          </div>
          <span className="shrink-0 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/50 text-[11px] font-semibold uppercase text-emerald-200">
            Free
          </span>
        </header>
        {renderOfferMeta(offer)}
        {offer.offerLine && (
          <p className="text-xs italic leading-snug text-[#E9DFCB]">&ldquo;{offer.offerLine}&rdquo;</p>
        )}
        {isCapstone && (
          <fieldset className="rounded-md border border-[#7E5B2B]/70 bg-black/30 p-2 space-y-1.5">
            <legend className="px-1 text-[11px] font-semibold uppercase tracking-wider text-[#FDE68A]">
              Choose the second condition
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              {choices.map((m) => {
                const meta = BOUNTY_MUTATORS[m];
                const picked = capstoneChoice === m;
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={picked}
                    onClick={() => setCapstoneChoice(m)}
                    title={meta.shortRule}
                    className={`min-h-[40px] px-2 py-1.5 rounded-md border text-left text-xs leading-snug cursor-pointer ${picked ? 'bg-[#3A2A12] border-[#FDE68A]' : 'bg-black/30 border-white/15 hover:border-white/35'}`}
                    style={{ color: meta.accentHex }}
                  >
                    <span className="font-semibold">{meta.name}</span>
                    <span className="block text-[11px] text-[#C8B99D]">{meta.shortRule}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-xs text-[#A8977A]">Pays:</span>
          <ToolChips tools={offer.advertisedTools ?? []} />
          {renderExtras(offer.stageId)}
          {view.file.rewardForgeNoteId && step.index === total && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-amber-300/50 bg-amber-500/10 text-[11px] font-semibold text-amber-100">
              <BookOpen className="w-3 h-3" /> Note: {FORGE_NOTE_META[view.file.rewardForgeNoteId].title}
            </span>
          )}
          <span className="text-xs text-emerald-200/90 whitespace-nowrap">
            <span className="font-mono-tabular">+{getStandingGain(offer.variant, { authored: true })}</span>{' '}
            <Term id="standing">Standing</Term>
          </span>
        </div>
        <p className="text-xs text-[#A8977A]">Free to take. Uses an active slot. Failing keeps it on the board.</p>
        <button
          type="button"
          disabled={atCap || !onAcceptCaseStep || (isCapstone && !capstoneChoice)}
          onClick={() =>
            onAcceptCaseStep &&
            report(
              onAcceptCaseStep(step.id, isCapstone ? capstoneChoice ?? undefined : undefined),
              `Case taken: ${step.title}. Launch it from your chart.`
            )
          }
          className="wh-btn-brass mt-auto min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-display font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <FolderOpen className="w-3.5 h-3.5 text-[#231405]" />
          {atCap ? 'Board full' : isCapstone && !capstoneChoice ? 'Choose a condition' : 'Take the case'}
        </button>
      </article>
    );
  };

  /** The capstone, pinned and sealed until the pilot reaches M-5 (§5.4). */
  const renderSealedCapstone = (view: CaseFileView) => (
    <article
      key={view.file.id}
      className="relative rounded-lg border-2 border-[#7A1E1E] bg-[#E9D9B4] text-[#2A1A0C] p-3 flex items-center gap-3 shadow-[0_6px_16px_rgba(0,0,0,0.6)] sm:col-span-2"
    >
      <Pin />
      <span aria-hidden="true" className="w-11 h-11 shrink-0 rounded-full border-2 border-[#5E1414] bg-[#A52A2A] shadow-inner flex items-center justify-center text-[#F8D7C4] font-display font-black text-sm">
        7
      </span>
      <div className="min-w-0">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A1E1E]">Warrant No. 7 · sealed</div>
        <h4 className="font-display text-sm font-bold leading-tight">{view.file.title}</h4>
        <p className="text-xs italic">&ldquo;{CAPSTONE_SEALED_LINE}&rdquo;</p>
      </div>
    </article>
  );

  const postedCaseViews = caseFileViews.filter((v) => v.status === 'posted' || v.status === 'sealed');

  return (
    <div
      className="fixed inset-0 z-40 flex items-stretch justify-center bg-[#06080E]/88 select-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="warrant-board-title"
    >
      <div
        className="relative w-full max-w-[1280px] h-full flex flex-col overflow-hidden border-x border-[#7E5B2B]/40"
        style={{ background: CORK_BG }}
      >
        {/* HEADER */}
        <header className="shrink-0 px-3 sm:px-5 py-2 border-b border-[#7E5B2B]/50 bg-[#120D09]/92 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <BountySealIcon variant="standard" className="w-7 h-7 shrink-0" />
            <div className="min-w-0">
              <h2 id="warrant-board-title" className="font-display text-lg sm:text-xl font-bold text-[#FAF2E2] leading-tight">
                Warrant Board
              </h2>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#C8A66A] truncate">
                Winghound Post sorting office · No. 7
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="min-h-[34px] px-2.5 py-1 rounded-lg bg-black/40 border border-[#D4A048]/50 inline-flex items-center gap-1.5 text-xs font-mono-tabular text-[#FDE047]">
              <BrassScripIcon size={13} />
              {brassScrip.toLocaleString()}
            </span>
            <span className="min-h-[34px] px-2.5 py-1 rounded-lg bg-black/40 border border-rose-400/45 inline-flex items-center gap-1 text-xs text-rose-100">
              <Term id="writ">Writs</Term> <span className="font-mono-tabular">{held}/{MAX_HELD_WRITS}</span>
            </span>
            <span
              className={`min-h-[34px] px-2.5 py-1 rounded-lg bg-black/40 border inline-flex items-center gap-1 text-xs ${
                atCap ? 'border-amber-400/70 text-amber-200' : 'border-[#7E5B2B]/60 text-[#F0DDB8]'
              }`}
            >
              Active <span className="font-mono-tabular">{activeBounties.length}/{maxActiveBounties}</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Warrant Board"
              className="wh-btn-steel w-9 h-9 rounded-lg inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {feedback && (
          <div
            role="status"
            className={`shrink-0 mx-3 sm:mx-5 mt-2 px-3 py-1.5 rounded-md border text-xs flex items-center justify-between gap-2 ${
              feedback.ok
                ? 'bg-emerald-950/55 border-emerald-400/50 text-emerald-100'
                : 'bg-rose-950/55 border-rose-500/50 text-rose-100'
            }`}
          >
            <span className="truncate">{feedback.text}</span>
            <button type="button" aria-label="Dismiss" onClick={() => setFeedback(null)} className="cursor-pointer opacity-70 hover:opacity-100">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* BODY */}
        <div className="flex-1 min-h-0 overflow-y-auto hangar-scroll px-3 sm:px-5 py-3">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* LEFT: writs + offers + active */}
            <div className="lg:col-span-8 space-y-4">
              {/* Case Files on the board (free authored offers, Phase 5) */}
              {postedCaseViews.length > 0 && (
                <section aria-label="Case Files on the board" className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#F4EFE6]">
                      <Term id="case_file">Case Files</Term> on the board
                    </h3>
                    <span className="text-xs text-[#A8977A]">Posted free by the issuers. No writ needed.</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1.5">
                    {postedCaseViews.map((v) => (v.status === 'sealed' ? renderSealedCapstone(v) : renderCaseOffer(v)))}
                  </div>
                </section>
              )}

              {/* Sealed writs */}
              <section aria-label="Sealed writs" className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-[#F4EFE6]">
                    Sealed <Term id="writ">Writs</Term>
                  </h3>
                  <span className="text-xs text-[#A8977A]">
                    Unseal a writ to see its offers, then accept one.
                  </span>
                </div>
                {board.sealedWrits === 0 && board.pendingWrits.length > 0 ? (
                  <p className="text-xs text-[#A8977A]">All writs are open. Choose from the offers below.</p>
                ) : board.sealedWrits === 0 ? (
                  <p className="text-xs text-[#C8B99D] rounded-md border border-dashed border-[#7E5B2B]/60 px-3 py-2.5">
                    No writs on the board. Writs turn up after Endless Dark, Final Maw and Radiant Spire
                    clears, and the Gilded Baron sells one per Endless Dark visit.
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {Array.from({ length: board.sealedWrits }, (_, i) => (
                      <button
                        key={`sealed-${i}`}
                        type="button"
                        onClick={() => report(onUnseal(), 'Writ unsealed. Choose one contract below.')}
                        className="relative min-h-[52px] px-3 py-2 rounded-md bg-[#E9D9B4] hover:bg-[#F3E6C8] text-[#2A1A0C] border border-[#8C6A35] shadow-[0_4px_10px_rgba(0,0,0,0.5)] inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Pin />
                        <span
                          aria-hidden="true"
                          className="w-6 h-6 rounded-full border-2 border-[#7A1E1E] bg-[#A52A2A] shadow-inner"
                        />
                        <span className="text-xs font-display font-bold">Unseal writ</span>
                        <MailOpen className="w-3.5 h-3.5" />
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* Pending writs */}
              {board.pendingWrits.map((writ, wi) => (
                <section key={writ.id} aria-label={`Unsealed writ ${wi + 1}`} className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#F4EFE6]">
                      Unsealed writ{board.pendingWrits.length > 1 ? ` ${wi + 1}` : ''}: choose 1 of {writ.offers.length}
                    </h3>
                    {rerouteOpen && (
                      <button
                        type="button"
                        disabled={Boolean(writ.rerolled)}
                        onClick={() => report(onReroute(writ.id), 'Re-routed. Fresh offers posted.')}
                        title={FACTION_COUNTERS.post.detail}
                        className="wh-btn-steel min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <RefreshCw className="w-3 h-3" />
                        {writ.rerolled ? 'Re-routed' : 'Re-route'}
                        {!writ.rerolled && (
                          <span className="inline-flex items-center gap-0.5 font-mono-tabular text-[#FDE047]">
                            <BrassScripIcon size={11} />
                            {rerouteCost}
                          </span>
                        )}
                      </button>
                    )}
                  </div>
                  {atCap && (
                    <p className="text-xs text-amber-200">Board full: serve or burn a warrant first.</p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 pt-1.5">
                    {writ.offers.map((offer) =>
                      offer.contested ? renderContestedOffer(writ.id, offer) : renderSingleOffer(writ.id, offer)
                    )}
                  </div>
                </section>
              ))}

              {/* Active contracts */}
              <section aria-label="Active contracts" className="space-y-2">
                <h3 className="font-display text-sm font-bold text-[#F4EFE6]">
                  Active contracts ({activeBounties.length}/{maxActiveBounties})
                </h3>
                {activeBounties.length === 0 ? (
                  <p className="text-xs text-[#C8B99D]">None yet. Accepted writs are stamped onto your chart.</p>
                ) : (
                  <div className="space-y-1.5">
                    {activeBounties.map((c) => {
                      const f = FACTIONS[c.factionId ?? 'post'];
                      const stage = getStageById(c.stageId);
                      const tries = Math.max(1, maxAttempts - Math.max(0, c.failedAttempts ?? 0));
                      const confirming = confirmBurnId === c.id;
                      const authored = findCaseStep(c.caseStepId);
                      return (
                        <div
                          key={c.id}
                          className="rounded-md border bg-black/30 px-2.5 py-2 flex flex-wrap items-center gap-2"
                          style={{ borderColor: `${f.accentHex}66` }}
                        >
                          <span className="w-6 h-6 shrink-0 rounded overflow-hidden border" style={{ borderColor: `${f.accentHex}AA` }}>
                            <FactionCrest crestId={f.crestId} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs text-[#FAF2E2] truncate">
                              <span className="font-mono-tabular font-bold">{stage.code}</span> · the{' '}
                              <span className="text-[#FDE68A] font-semibold">{c.markName}</span>
                              <span className="text-[#A8977A]"> · {getContractVariantLabel(c).title} · {BOUNTY_MUTATORS[c.mutatorId].name}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              <span className="text-[11px]">{renderPillarBadge(c.stageId)}</span>
                              {renderExtras(c.stageId)}
                              {c.advertisedTools ? (
                                <ToolChips tools={c.advertisedTools} size="w-3.5 h-3.5" />
                              ) : (
                                <span className="text-xs text-[#A8977A]">Legacy writ: random tool payout</span>
                              )}
                              {c.advertisedSchematic && (
                                <SchematicChip
                                  schematicId={c.advertisedSchematic}
                                  payout={previewSchematicPayout(c.advertisedSchematic)}
                                />
                              )}
                              {authored ? (
                                <span className="text-[11px] text-amber-100 px-1.5 py-0.5 rounded border border-amber-300/50 bg-amber-500/10">
                                  Case File · {authored.file.title} · {authored.step.title}
                                </span>
                              ) : (
                                maxAttempts > 1 && (
                                  <span className="text-[11px] font-mono-tabular text-amber-200/90">
                                    {tries}/{maxAttempts} tries
                                  </span>
                                )
                              )}
                            </div>
                            {renderLevels(c)}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onLocate(c.stageId)}
                              className="wh-btn-steel min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Navigation className="w-3 h-3" /> Locate
                            </button>
                            {confirming ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const res = onBurn(c.id);
                                    setConfirmBurnId(null);
                                    setFeedback({
                                      ok: res.ok,
                                      text: !res.ok
                                        ? 'Could not burn that writ.'
                                        : authored
                                          ? 'Case set aside. It stays posted on the board.'
                                          : `Writ burned. +${res.refund} Brass Scrip refunded.`,
                                    });
                                  }}
                                  className="wh-btn-crimson min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Flame className="w-3 h-3" /> {authored ? 'Set aside' : `Burn (+${burnRefund})`}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmBurnId(null)}
                                  className="wh-btn-steel min-h-[34px] px-2 py-1 rounded-lg text-[11px] cursor-pointer"
                                >
                                  Keep
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmBurnId(c.id)}
                                title={
                                  authored
                                    ? 'Set this Case File step aside. It returns to the board, free.'
                                    : `Discard this contract for ${burnRefund} Brass Scrip (25% of a writ's price)`
                                }
                                className="wh-btn-steel min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Flame className="w-3 h-3 text-rose-300" /> {authored ? 'Set aside' : 'Burn'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                <p className="text-xs text-[#A8977A] leading-snug">
                  Locked loadout and one attempt. Everything picked up goes into the{' '}
                  <Term id="strongbox">strongbox</Term> and is kept only if you clear the run.
                </p>
              </section>
            </div>

            {/* RIGHT: factions + case files */}
            <aside className="lg:col-span-4 space-y-3" aria-label="Issuers">
              <h3 className="font-display text-sm font-bold text-[#F4EFE6]">
                Issuers &amp; <Term id="standing">Standing</Term>
              </h3>
              {sortedFactions.map((id) => {
                const f = FACTIONS[id];
                const standing = board.standing[id] ?? 0;
                const rank = getFactionRank(board, id);
                const next = getNextRankPerk(id, standing);
                const nextAt = getNextRankThreshold(standing);
                const counter = FACTION_COUNTERS[id];
                const counterOpen = isCounterOpen(board, id);
                const sig = FACTION_SIGNATURE_PERKS[id];
                return (
                  <div key={id} className="relative rounded-lg border bg-black/30 p-2.5 space-y-1.5" style={{ borderColor: `${f.accentHex}55` }}>
                    <div className="flex items-center gap-2">
                      <span className="w-9 h-9 shrink-0 rounded-md overflow-hidden border" style={{ borderColor: `${f.accentHex}AA` }}>
                        <FactionCrest crestId={f.crestId} title={`${f.name} crest`} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-semibold truncate" style={{ color: f.accentHex }}>
                            {f.name}
                          </span>
                          <span className="text-[11px] text-[#F0DDB8] shrink-0">
                            Rank <span className="font-mono-tabular">{rank}</span> ·{' '}
                            <span className="font-mono-tabular">
                              {standing}
                              {nextAt !== null ? `/${nextAt}` : ''}
                            </span>
                          </span>
                        </div>
                        <div className="text-xs text-[#A8977A] truncate">{f.issuerName}</div>
                      </div>
                    </div>
                    <StandingBar standing={standing} accentHex={f.accentHex} />
                    <div className="text-xs text-[#C8B99D] leading-snug">
                      {next ? (
                        <>
                          <span className="text-[#E9DFCB]">Next (Rank {next.rank}):</span> {next.label}
                        </>
                      ) : (
                        <>
                          <span className="text-[#FDE68A]">{sig.name}:</span> {sig.detail}
                          {id === 'underwriters' && (
                            <span className="text-sky-200"> {isIndemnityCharged(board) ? '(charged)' : '(recharging)'}</span>
                          )}
                        </>
                      )}
                    </div>
                    {/* Faction counter */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {!counterOpen ? (
                        <span className="inline-flex items-center gap-1 text-xs text-[#8C7B60]">
                          <Lock className="w-3 h-3" /> {counter.name} counter opens at Rank 3
                        </span>
                      ) : id === 'treasury' ? (
                        board.requisition ? (
                          <button
                            type="button"
                            disabled={brassScrip < board.requisition.price}
                            onClick={() => report(onBuyRequisition(), 'Requisition filled: +1 Temper Flux.')}
                            className="wh-btn-brass min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <CraftOrbIcon orbId="upgrade_mod" className="w-3.5 h-3.5" />
                            Requisition {CRAFT_ORB_META.upgrade_mod.name}
                            <span className="inline-flex items-center gap-0.5 font-mono-tabular">
                              <BrassScripIcon size={11} />
                              {board.requisition.price}
                            </span>
                          </button>
                        ) : (
                          <span className="text-xs text-[#C8B99D]">
                            Requisition: next slip arrives with your next Endless Dark Bazaar visit.
                          </span>
                        )
                      ) : id === 'baron' ? (
                        <button
                          type="button"
                          disabled={!craftOrbs || !onForgeSwap}
                          onClick={() => setSwapOpen(true)}
                          className="wh-btn-brass min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Shuffle className="w-3.5 h-3.5" />
                          Open the Swap Table{preferredClient ? ' · Preferred Client' : ''}
                        </button>
                      ) : (
                        <span className="text-xs text-emerald-200/90">
                          {counter.name} counter open: {counter.detail}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              <section aria-label="Case Files" className="rounded-lg border border-[#7E5B2B]/60 bg-black/25 p-2.5 space-y-2">
                <h4 className="font-display text-xs font-bold text-[#F0DDB8] inline-flex items-center gap-1.5">
                  <FolderOpen className="w-3.5 h-3.5" /> <Term id="case_file">Case Files</Term>
                </h4>
                {caseFileViews.length === 0 ? (
                  <p className="text-xs text-[#A8977A] leading-snug">Each issuer is sitting on a personal file.</p>
                ) : (
                  caseFileViews.map((v) => {
                    const accent = v.file.kind === 'rival' ? '#F59E0B' : FACTIONS[v.file.factionId].accentHex;
                    const total = v.file.steps.length;
                    const done = v.status === 'complete' ? total : v.clearedSteps.length;
                    const readable = v.file.steps.filter((st) => v.status === 'complete' || v.clearedSteps.includes(st.id));
                    const isOpen = openFileId === v.file.id;
                    const statusText =
                      v.status === 'complete'
                        ? 'Closed'
                        : v.status === 'active'
                          ? `Part ${v.step?.index ?? 1} accepted: launch it from your chart`
                          : v.status === 'posted'
                            ? `Part ${v.step?.index ?? 1} posted on the board`
                            : v.status === 'sealed'
                              ? 'Sealed: serve at the bottom of the dark (reach M-5)'
                              : v.lockReason ?? 'Locked';
                    return (
                      <div key={v.file.id} className="rounded-md border bg-black/25 p-2 space-y-1" style={{ borderColor: `${accent}55` }}>
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 shrink-0 rounded overflow-hidden border" style={{ borderColor: `${accent}AA` }}>
                            <FactionCrest crestId={v.file.crestId} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-xs font-semibold truncate" style={{ color: accent }}>
                                {v.file.title}
                              </span>
                              <span className="flex items-center gap-0.5 shrink-0" aria-label={`${done} of ${total} parts closed`}>
                                {v.file.steps.map((st, i) => (
                                  <span
                                    key={st.id}
                                    className="w-2.5 h-2.5 rounded-full border"
                                    style={{ borderColor: accent, background: i < done ? accent : 'transparent' }}
                                  />
                                ))}
                              </span>
                            </div>
                            <div className="text-xs text-[#A8977A] leading-snug">{statusText}</div>
                          </div>
                        </div>
                        {v.status !== 'complete' && done === 0 && (
                          <p className="text-xs text-[#C8B99D] leading-snug">{v.file.teaser}</p>
                        )}
                        {readable.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setOpenFileId(isOpen ? null : v.file.id)}
                            aria-expanded={isOpen}
                            className="text-xs text-sky-200 hover:text-sky-100 underline decoration-dotted cursor-pointer inline-flex items-center gap-1"
                          >
                            <BookOpen className="w-3 h-3" /> {isOpen ? 'Close the file' : 'Read the file'}
                          </button>
                        )}
                        {isOpen && (
                          <div className="space-y-1.5 pt-1 border-t border-white/10">
                            {readable.map((st) => (
                              <div key={st.id} className="space-y-0.5">
                                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#FDE68A]">
                                  {total > 1 ? `Part ${st.index} · ` : ''}
                                  {st.title}
                                </div>
                                {st.debriefClear.map((line, li) => (
                                  <p key={li} className="text-xs leading-snug text-[#E9DFCB]">
                                    <span className="font-semibold" style={{ color: RADIO_SPEAKERS[line.speaker].nameHex }}>
                                      {RADIO_SPEAKERS[line.speaker].name}:
                                    </span>{' '}
                                    {line.text}
                                  </p>
                                ))}
                              </div>
                            ))}
                            {v.status === 'complete' && (
                              <p className="text-xs italic text-amber-100/90 leading-snug">{v.file.revealSummary}</p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </section>
            </aside>
          </div>
        </div>
      </div>
      {swapOpen && craftOrbs && onForgeSwap && (
        <SwapTableModal
          craftOrbs={craftOrbs}
          notes={forgeNotes}
          preferredClient={preferredClient}
          onSwap={onForgeSwap}
          onClose={() => setSwapOpen(false)}
        />
      )}
    </div>
  );
}
