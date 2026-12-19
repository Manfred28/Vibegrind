import { AlertTriangle, ArrowRight, Lock, Minus, Plus, Shuffle, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CRAFT_ORB_META, CRAFT_ORB_ORDER } from '../game/craftOrbs';
import { FORGE_NOTE_META } from '../game/forgeNotes';
import {
  countSwapOffer,
  getSwapRatio,
  isChosenSwapUnlocked,
  SWAP_COMMON_TOOLS,
  SWAP_RARE_TOOLS,
  validateForgeSwap,
  type SwapOffer,
  type SwapRequest,
} from '../game/swapTable';
import type { CraftOrbId, CraftOrbInventory, ForgeNoteId } from '../game/types';
import { CraftOrbIcon } from './CraftOrbIcon';
import { Term } from './Term';

interface SwapTableModalProps {
  craftOrbs: CraftOrbInventory;
  notes: readonly ForgeNoteId[];
  preferredClient: boolean;
  onSwap: (offer: SwapOffer, request: SwapRequest) => { ok: boolean; message: string };
  onClose: () => void;
}

/** The Gilded Baron's Swap Table (§6.3): trade unwanted Forge Tools. */
export function SwapTableModal({ craftOrbs, notes, preferredClient, onSwap, onClose }: SwapTableModalProps) {
  const ctx = useMemo(() => ({ notes, preferredClient }), [notes, preferredClient]);
  const chosenUnlocked = isChosenSwapUnlocked(ctx);
  const [mode, setMode] = useState<'random' | 'chosen'>('random');
  const [chosenTool, setChosenTool] = useState<CraftOrbId>('upgrade_mod');
  const [offer, setOffer] = useState<SwapOffer>({});
  const [confirming, setConfirming] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const request: SwapRequest = mode === 'random' ? { mode: 'random' } : { mode: 'chosen', tool: chosenTool };
  const ratio = getSwapRatio(request, ctx);
  const given = countSwapOffer(offer);
  const validation = validateForgeSwap(craftOrbs, offer, request, ctx);
  const owned = CRAFT_ORB_ORDER.filter((id) => (craftOrbs[id] ?? 0) > 0);

  const bump = (id: CraftOrbId, delta: number) => {
    setConfirming(false);
    setFeedback(null);
    setOffer((prev) => {
      const cur = prev[id] ?? 0;
      const next = Math.max(0, Math.min(craftOrbs[id] ?? 0, cur + delta));
      if (delta > 0 && ratio !== null && countSwapOffer(prev) >= ratio) return prev;
      const out = { ...prev, [id]: next };
      if (next === 0) delete out[id];
      return out;
    });
  };

  const switchMode = (m: 'random' | 'chosen') => {
    setMode(m);
    setOffer({});
    setConfirming(false);
    setFeedback(null);
  };

  const submit = () => {
    if (!validation.valid) return;
    if (!confirming) {
      setConfirming(true);
      return;
    }
    const res = onSwap(offer, request);
    setFeedback(res);
    setConfirming(false);
    if (res.ok) setOffer({});
  };

  const givenSummary = (Object.entries(offer) as Array<[CraftOrbId, number]>)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => `${n}× ${CRAFT_ORB_META[id].name}`)
    .join(', ');
  const receiveSummary =
    mode === 'random' ? '1 random tool (no Socket Punch or Infusion Core)' : `1× ${CRAFT_ORB_META[chosenTool].name}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06080E]/88 p-2 sm:p-4 select-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="swap-table-title"
    >
      <div className="relative w-full max-w-[860px] max-h-full overflow-y-auto hangar-scroll rounded-2xl border border-[#B6853D]/70 bg-gradient-to-b from-[#1C1309] to-[#0F0B07] shadow-[0_18px_44px_rgba(0,0,0,0.75)]">
        <header className="sticky top-0 z-10 px-4 py-2.5 border-b border-[#7E5B2B]/50 bg-[#140E08] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 id="swap-table-title" className="font-display text-base font-bold text-[#FDE68A] inline-flex items-center gap-2">
              <Shuffle className="w-4 h-4" /> The Swap Table
            </h2>
            <p className="text-[11px] text-[#C7B79C] italic leading-snug">
              &ldquo;Name the part and I&rsquo;ll find it. Cash on the barrel, friend, and the barrel is your satchel.&rdquo;
            </p>
          </div>
          <button
            type="button"
            aria-label="Close Swap Table"
            onClick={onClose}
            className="wh-btn-steel min-h-[38px] min-w-[38px] rounded-lg inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-3 sm:p-4 space-y-3">
          {/* Trade type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => switchMode('random')}
              className={`text-left p-2.5 rounded-lg border min-h-[56px] cursor-pointer ${
                mode === 'random' ? 'bg-amber-950/50 border-amber-300 ring-1 ring-amber-300/60' : 'bg-[#141A26]/90 border-[#3A4560] hover:border-amber-300/60'
              }`}
            >
              <div className="text-xs font-bold text-[#FAF2E2]">Any 3 → 1 random</div>
              <div className="text-[11px] text-[#9AA5B8]">Baron&rsquo;s pick. Never a Socket Punch or Infusion Core.</div>
            </button>
            <button
              type="button"
              disabled={!chosenUnlocked}
              onClick={() => switchMode('chosen')}
              className={`text-left p-2.5 rounded-lg border min-h-[56px] ${
                !chosenUnlocked
                  ? 'bg-[#10141F]/80 border-[#2A3142] opacity-70 cursor-not-allowed'
                  : mode === 'chosen'
                    ? 'bg-amber-950/50 border-amber-300 ring-1 ring-amber-300/60 cursor-pointer'
                    : 'bg-[#141A26]/90 border-[#3A4560] hover:border-amber-300/60 cursor-pointer'
              }`}
            >
              <div className="text-xs font-bold text-[#FAF2E2] inline-flex items-center gap-1.5">
                {!chosenUnlocked && <Lock className="w-3 h-3" />} Name the tool
              </div>
              <div className="text-[11px] text-[#9AA5B8]">
                {chosenUnlocked
                  ? `${preferredClient ? '3:1 common · 6:1 rare (Preferred Client)' : '4:1 common · 8:1 rare'}`
                  : `Needs Buster's ${FORGE_NOTE_META.swap_ledger.title}.`}
              </div>
            </button>
          </div>

          {mode === 'chosen' && chosenUnlocked && (
            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-[#F6D58B]">Tool you want</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {[...SWAP_COMMON_TOOLS, ...SWAP_RARE_TOOLS].map((id) => {
                  const r = getSwapRatio({ mode: 'chosen', tool: id }, ctx);
                  const sel = chosenTool === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setChosenTool(id);
                        setOffer({});
                        setConfirming(false);
                      }}
                      className={`px-2 py-1.5 rounded-lg border flex items-center gap-1.5 min-h-[44px] cursor-pointer ${
                        sel ? 'bg-amber-950/50 border-amber-300 ring-1 ring-amber-300/60' : 'bg-[#17120D]/90 border-[#6B512D]/65 hover:border-[#D4A048]'
                      }`}
                    >
                      <CraftOrbIcon orbId={id} className="w-5 h-5 shrink-0" />
                      <span className={`text-[11px] font-semibold leading-tight ${CRAFT_ORB_META[id].textClass}`}>{CRAFT_ORB_META[id].name}</span>
                      <span className="ml-auto text-[10.5px] font-mono-tabular text-[#C7B79C]">{r}:1</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tools on the table */}
          <div className="space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#F6D58B]">
                Put <Term id="forge_tool">Forge Tools</Term> on the table
              </span>
              <span className="text-[11px] font-mono-tabular text-[#FAF2E2]">
                {given} / {ratio ?? '—'}
              </span>
            </div>
            {owned.length === 0 ? (
              <div className="px-3 py-4 rounded-lg bg-[#111622] border border-[#222B3D] text-center text-xs text-[#9AA5B8]">
                Your satchel is empty.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {owned.map((id) => {
                  const n = offer[id] ?? 0;
                  const isTarget = mode === 'chosen' && id === chosenTool;
                  return (
                    <div
                      key={id}
                      className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-2 ${
                        n > 0 ? 'bg-[#2A1E0E]/90 border-[#D4A048]/80' : 'bg-[#141A26]/80 border-[#293449]'
                      } ${isTarget ? 'opacity-50' : ''}`}
                    >
                      <CraftOrbIcon orbId={id} className="w-6 h-6 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className={`text-xs font-semibold truncate ${CRAFT_ORB_META[id].textClass}`}>{CRAFT_ORB_META[id].name}</div>
                        <div className="text-[10.5px] font-mono-tabular text-[#9AA5B8]">have {craftOrbs[id] ?? 0}</div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Take one ${CRAFT_ORB_META[id].name} back`}
                        disabled={n <= 0}
                        onClick={() => bump(id, -1)}
                        className="wh-btn-steel min-h-[36px] min-w-[36px] rounded-md inline-flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-5 text-center font-mono-tabular text-sm font-bold text-[#FAF2E2]">{n}</span>
                      <button
                        type="button"
                        aria-label={`Put one ${CRAFT_ORB_META[id].name} on the table`}
                        disabled={isTarget || n >= (craftOrbs[id] ?? 0) || (ratio !== null && given >= ratio)}
                        onClick={() => bump(id, 1)}
                        className="wh-btn-steel min-h-[36px] min-w-[36px] rounded-md inline-flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {confirming ? (
            <div className="rounded-lg bg-rose-950/50 border border-rose-400/70 p-3 space-y-2.5">
              <div className="flex items-start gap-2 text-xs text-rose-100 leading-snug">
                <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                <span>
                  You give <strong>{givenSummary}</strong> <ArrowRight className="inline w-3 h-3" /> you get{' '}
                  <strong>{receiveSummary}</strong>. No take-backs.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={submit} className="wh-btn-crimson flex-1 min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold cursor-pointer">
                  Confirm Trade
                </button>
                <button type="button" onClick={() => setConfirming(false)} className="wh-btn-steel min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={!validation.valid}
              onClick={submit}
              className={`w-full min-h-[44px] rounded-lg text-sm font-bold ${
                validation.valid ? 'wh-btn-brass cursor-pointer' : 'bg-[#1A1A20]/90 text-[#736D65] border border-[#35302B] cursor-not-allowed'
              }`}
            >
              {validation.valid ? `Trade for ${receiveSummary}` : validation.reason}
            </button>
          )}

          {feedback && (
            <div className={`px-3 py-2 rounded-md border text-xs ${feedback.ok ? 'bg-emerald-950/45 border-emerald-400/50 text-emerald-200' : 'bg-rose-950/45 border-rose-500/50 text-rose-200'}`}>
              {feedback.message}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
