import { AlertTriangle, ArrowRight, Check, Flame, Lock, Sparkles, Unlock, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  formatRelicImprintLabel,
  getNextRelicAwakeningCost,
  getRelicPotencyMult,
  getRelicRank,
  MAX_RELIC_RANK,
  RELIC_BLUEPRINTS,
  RELIC_IMPRINT_LOCKED_REROLL_COST,
  RELIC_IMPRINT_REROLL_COST,
} from '../../game/defenseCatalog';
import { DefensiveRelicItem } from '../../game/types';
import { RelicIcon } from '../defense/RelicIcon';
import { SolarSealIcon } from '../SolarSealIcon';
import { ForgeSparkBurst, SOLAR_FORGE_PALETTE } from './ForgeSparkBurst';

interface KeystoneRelicForgePanelProps {
  readOnly: boolean;
  equippedRelics: Array<DefensiveRelicItem | null>;
  relicCargo: DefensiveRelicItem[];
  solarSeals: number;
  initialSelectedRelicId?: string | null;
  onAwakenRelic?: (relicItemId: string) => { ok: boolean; message: string };
  onEtchRelicImprints?: (
    relicItemId: string,
    lockedImprintId?: string | null
  ) => { ok: boolean; message: string };
  onForgeSuccess?: () => void;
}

export function KeystoneRelicForgePanel({
  readOnly,
  equippedRelics,
  relicCargo,
  solarSeals,
  initialSelectedRelicId = null,
  onAwakenRelic,
  onEtchRelicImprints,
  onForgeSuccess,
}: KeystoneRelicForgePanelProps) {
  const allRelics = useMemo(() => {
    const out: Array<{ relic: DefensiveRelicItem; isEquipped: boolean }> = [];
    for (const r of equippedRelics) {
      if (r) out.push({ relic: r, isEquipped: true });
    }
    for (const r of relicCargo) {
      out.push({ relic: r, isEquipped: false });
    }
    return out;
  }, [equippedRelics, relicCargo]);

  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialSelectedRelicId ?? allRelics[0]?.relic.id ?? null
  );
  const [lockedImprintId, setLockedImprintId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [strikeId, setStrikeId] = useState(0);
  const [anvilFlash, setAnvilFlash] = useState(false);

  useEffect(() => {
    if (!anvilFlash) return;
    const t = window.setTimeout(() => setAnvilFlash(false), 460);
    return () => window.clearTimeout(t);
  }, [anvilFlash]);

  useEffect(() => {
    if (initialSelectedRelicId) {
      setSelectedId(initialSelectedRelicId);
      setLockedImprintId(null);
      setFeedback(null);
    }
  }, [initialSelectedRelicId]);

  // Keep selectedId pointing to a valid relic
  const selectedEntry = useMemo(() => {
    if (allRelics.length === 0) return null;
    return (
      allRelics.find((e) => e.relic.id === selectedId) ?? allRelics[0] ?? null
    );
  }, [allRelics, selectedId]);

  const relic = selectedEntry?.relic ?? null;
  const rank = relic ? getRelicRank(relic) : 1;
  const bp = relic ? RELIC_BLUEPRINTS[relic.relicId] : null;
  const nextCost = relic ? getNextRelicAwakeningCost(rank) : null;
  const curPotencyPct = Math.round((getRelicPotencyMult(rank) - 1) * 100);
  const nextRank = rank < MAX_RELIC_RANK ? rank + 1 : MAX_RELIC_RANK;
  const nextPotencyPct = Math.round((getRelicPotencyMult(nextRank) - 1) * 100);
  const isSolarApex = rank >= 5;

  // Clear locked imprint if it no longer exists on the selected relic or rank < 4
  const activeLockedImprintId =
    relic &&
    rank >= 4 &&
    lockedImprintId &&
    (relic.imprints ?? []).some((i) => i.id === lockedImprintId)
      ? lockedImprintId
      : null;

  const etchCost = activeLockedImprintId
    ? RELIC_IMPRINT_LOCKED_REROLL_COST
    : RELIC_IMPRINT_REROLL_COST;

  const canAwaken =
    !readOnly &&
    Boolean(relic) &&
    nextCost !== null &&
    solarSeals >= nextCost &&
    Boolean(onAwakenRelic);

  const canEtch =
    !readOnly &&
    Boolean(relic) &&
    solarSeals >= etchCost &&
    Boolean(onEtchRelicImprints);

  const handleAwaken = () => {
    if (!relic || !onAwakenRelic || !canAwaken) return;
    const res = onAwakenRelic(relic.id);
    setFeedback(res);
    if (res.ok) {
      setAnvilFlash(true);
      setStrikeId((id) => id + 1);
      onForgeSuccess?.();
    }
  };

  const handleEtch = () => {
    if (!relic || !onEtchRelicImprints || !canEtch) return;
    const res = onEtchRelicImprints(relic.id, activeLockedImprintId);
    setFeedback(res);
    if (res.ok) {
      setAnvilFlash(true);
      setStrikeId((id) => id + 1);
      onForgeSuccess?.();
    }
  };

  return (
    <div className="space-y-4">
      {/* Solar Seal Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2.5">
          <h3 className="font-display text-sm sm:text-base font-bold text-[#FAF2E2]">
            Keystone Relic Awakening &amp; Imprints
          </h3>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-[#FCE8B2]">
            <SolarSealIcon size={15} />
            <span>{solarSeals.toLocaleString()}</span>
            <span className="text-[#A8967B] font-normal">Solar Seals</span>
          </span>
        </div>
        <span className="text-xs text-[#C7B79C]">
          Rank 3 unlocks Secondary Twist · Rank 4 unlocks 2nd Imprint · Rank 5 amplifies Imprints 1.25×
        </span>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`px-3 py-2 rounded-md border flex items-center justify-between gap-2 text-xs ${
            feedback.ok
              ? 'bg-emerald-950/45 border-emerald-400/50 text-emerald-200'
              : 'bg-rose-950/45 border-rose-500/50 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {feedback.ok ? (
              <Check className="w-3.5 h-3.5 shrink-0 text-emerald-300" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-300" />
            )}
            <span className="leading-snug truncate">{feedback.message}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setFeedback(null)}
            className="p-0.5 text-current opacity-70 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {allRelics.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#6B522F]/70 bg-[#140F0B]/85 px-6 py-10 text-center space-y-1.5">
          <div className="font-display text-sm font-bold text-[#FAF2E2]">
            No Keystone Relics Owned Yet
          </div>
          <p className="text-xs text-[#A8987F] max-w-md mx-auto leading-relaxed">
            Clear Stages L-5 and L-10 in The Eternal Light (guaranteed dupe-protected drop on first clear per Solar Crown) or defeat Charybdis at Maw M-10+ to claim Keystone Relics.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* LEFT: OWNED KEYSTONE RELIC LIST */}
          <section className="lg:col-span-5 rounded-xl bg-[#140F0B]/88 border border-[#7E5D33]/45 p-3.5 space-y-2.5">
            <div className="text-xs font-semibold text-[#F4EFE6]">
              1. Select Keystone Relic ({allRelics.length})
            </div>

            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1 hangar-scroll">
              {allRelics.map(({ relic: item, isEquipped }) => {
                const r = getRelicRank(item);
                const chosen = relic?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      setLockedImprintId(null);
                      setFeedback(null);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors flex items-start justify-between gap-2.5 cursor-pointer ${
                      chosen
                        ? 'bg-[#221A10] border-[#F6D57A] ring-1 ring-[#F6D57A]/60'
                        : 'bg-[#141A26]/85 border-[#2C364A] hover:border-[#D4A048]/60'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <RelicIcon relicId={item.relicId} size={34} className="mt-0.5" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold text-[#FFF6DC] truncate">
                            {item.name}
                          </span>
                          {item.locked && (
                            <Lock className="w-3 h-3 text-[#D4A048] shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] text-[#C7B596] mt-0.5">
                          {isEquipped ? 'Equipped · ' : 'Vault · '}
                          Rank <span className="font-mono-tabular">{r}/5</span> · {item.routeTag}
                        </div>
                        <div className="text-xs text-[#9AA5B8] truncate mt-0.5">
                          {(item.imprints ?? [])
                            .map((imp) => formatRelicImprintLabel(imp, r >= 5))
                            .join(' · ')}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-mono-tabular font-bold shrink-0 ${
                        r >= 5 ? 'text-[#FDE047]' : 'text-emerald-300'
                      }`}
                    >
                      R{r}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* RIGHT: AWAKEN & IMPRINT ANVIL */}
          {relic && bp && (
            <section
              className={`lg:col-span-7 relative overflow-hidden rounded-xl bg-gradient-to-b from-[#1B140C]/95 to-[#120E0A]/96 border p-4 space-y-4 shadow-[0_12px_28px_rgba(0,0,0,0.45)] transition-colors duration-200 ${
                anvilFlash ? 'border-[#FDE047] forge-anvil-recoil' : 'border-[#B6853D]/55'
              }`}
            >
              <ForgeSparkBurst strikeId={strikeId} palette={SOLAR_FORGE_PALETTE} />
              {/* Relic Title Header */}
              <div className="relative z-10 flex items-start gap-3">
                <RelicIcon relicId={relic.relicId} size={46} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h4 className="font-display text-base font-bold text-[#FFF6DC]">
                      {relic.name}
                    </h4>
                    <span className="text-xs font-mono-tabular font-bold text-[#F6D57A]">
                      Rank {rank}/{MAX_RELIC_RANK}
                    </span>
                    <span className="text-xs text-[#A8967B]">
                      · {relic.routeTag}
                      {selectedEntry?.isEquipped ? ' · Equipped' : ' · Vaulted'}
                    </span>
                  </div>
                  <p className="text-xs text-[#E5DEC9] leading-snug mt-1">
                    {relic.summary}
                  </p>
                </div>
              </div>

              {/* AWAKENING SECTION (RANK 1 -> 5) */}
              <div className="rounded-lg border border-[#7E5D33]/55 bg-[#120E09]/85 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#FCE8B2]">
                    <Flame className="w-4 h-4 text-[#F5B041]" />
                    <span>Awaken Keystone Rank</span>
                  </div>
                  <span className="text-[11px] text-[#C7B596]">
                    {nextCost === null ? 'Solar Apex Reached' : (
                      <>Next: Rank <span className="font-mono-tabular">{nextRank}</span></>
                    )}
                  </span>
                </div>

                {nextCost !== null ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2.5 items-stretch text-xs">
                      <div className="rounded-md bg-[#18130D] border border-[#3F3120] p-2.5 space-y-1">
                        <div className="text-[11px] text-[#9AA5B8]">
                          Current · Rank <span className="font-mono-tabular">{rank}</span>
                        </div>
                        <div className="font-semibold text-[#FAF2E2]">
                          {curPotencyPct === 0
                            ? 'Base Potency (100%)'
                            : `+${curPotencyPct}% Core Potency`}
                        </div>
                        <div className="text-xs text-[#A8987F]">
                          {rank >= 3 ? `Twist Active: ${bp.twistTitle}` : 'Twist Locked (R3)'}
                        </div>
                      </div>

                      <div className="flex items-center justify-center">
                        <ArrowRight className="w-4 h-4 text-[#D4A048] rotate-90 sm:rotate-0" />
                      </div>

                      <div className="rounded-md bg-[#20180D] border border-[#D4A048]/65 p-2.5 space-y-1">
                        <div className="text-[11px] text-[#F6D57A] font-semibold">
                          Awakened · Rank <span className="font-mono-tabular">{nextRank}</span>
                        </div>
                        <div className="font-semibold text-emerald-300">
                          <span className="font-mono-tabular">+{nextPotencyPct}%</span> Core Potency
                        </div>
                        <div className="text-xs text-[#FCE8B2] leading-snug">
                          {nextRank === 2 && 'Boosts core Keystone stat values to 115%'}
                          {nextRank === 3 &&
                            `Unlocks ${bp.twistTitle}: ${bp.twistSummary}`}
                          {nextRank === 4 &&
                            'Unlocks 2nd Celestial Imprint slot & rolls a fresh 2nd trait'}
                          {nextRank === 5 &&
                            'Solar Apex: amplifies all etched Celestial Imprints by 1.25×'}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canAwaken}
                      onClick={handleAwaken}
                      className={`w-full min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap ${
                        canAwaken
                          ? 'wh-btn-brass cursor-pointer'
                          : 'bg-[#1A1A20]/90 text-[#736D65] border border-[#35302B] cursor-not-allowed'
                      }`}
                    >
                      <SolarSealIcon size={15} />
                      <span>
                        {readOnly
                          ? 'Forge Locked in Flight'
                          : solarSeals < nextCost
                            ? `Need ${nextCost.toLocaleString()} Solar Seals (Have ${solarSeals.toLocaleString()})`
                            : `Awaken to Rank ${nextRank} · ${nextCost.toLocaleString()} Solar Seals`}
                      </span>
                    </button>
                  </>
                ) : (
                  <div className="rounded-md bg-[#221A0E]/80 border border-[#F6D57A]/45 px-3 py-2.5 text-xs text-[#FCE8B2] space-y-1">
                    <div className="font-semibold">
                      Rank 5 Solar Apex Complete (+45% Core Potency · 1.25× Imprint Power)
                    </div>
                    <div className="text-xs text-[#D7C7A8]">
                      {bp.twistTitle}: {bp.twistSummary}
                    </div>
                  </div>
                )}
              </div>

              {/* CELESTIAL IMPRINT ETCHING SECTION */}
              <div className="rounded-lg border border-[#7E5D33]/55 bg-[#120E09]/85 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#FCE8B2]">
                    <Sparkles className="w-4 h-4 text-emerald-300" />
                    <span>Celestial Imprints</span>
                  </div>
                  <span className="text-xs text-[#9AA5B8]">
                    {rank >= 4
                      ? 'Click lock to preserve 1 Imprint (190 Seals)'
                      : 'Unlock 2nd Imprint & Lock at Rank 4'}
                  </span>
                </div>

                <div className="space-y-2">
                  {(relic.imprints ?? []).map((imp, idx) => {
                    const isLocked = activeLockedImprintId === imp.id;
                    return (
                      <div
                        key={imp.id}
                        className={`rounded-md border px-3 py-2 flex items-center justify-between gap-2.5 ${
                          isLocked
                            ? 'bg-[#241B0E] border-[#F6D57A]/80'
                            : 'bg-[#17120D] border-[#3F3120]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] text-[#9AA5B8]">
                            Imprint <span className="font-mono-tabular">#{idx + 1}</span>
                            {isSolarApex ? ' · Solar Apex 1.25×' : ''}
                          </div>
                          <div className="text-xs font-semibold text-emerald-300 truncate">
                            {formatRelicImprintLabel(imp, isSolarApex)}
                          </div>
                        </div>

                        {rank >= 4 && !readOnly && (
                          <button
                            type="button"
                            onClick={() =>
                              setLockedImprintId((prev) =>
                                prev === imp.id ? null : imp.id
                              )
                            }
                            className={`min-h-[30px] px-2.5 rounded border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                              isLocked
                                ? 'bg-[#362610] border-[#F6D57A] text-[#FDE047]'
                                : 'bg-[#140F0B] border-[#594429] text-[#C7B596] hover:border-[#D4A048]'
                            }`}
                          >
                            {isLocked ? (
                              <>
                                <Lock className="w-3 h-3" />
                                <span>Locked</span>
                              </>
                            ) : (
                              <>
                                <Unlock className="w-3 h-3" />
                                <span>Lock</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={!canEtch}
                  onClick={handleEtch}
                  className={`w-full min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap ${
                    canEtch
                      ? 'bg-gradient-to-b from-[#2B374C] to-[#1C2536] hover:from-[#34435C] hover:to-[#243046] border border-[#8BA3C7]/60 text-[#F4EFE6] cursor-pointer'
                      : 'bg-[#1A1A20]/90 text-[#736D65] border border-[#35302B] cursor-not-allowed'
                  }`}
                >
                  <SolarSealIcon size={14} />
                  <span>
                    {readOnly
                      ? 'Forge Locked in Flight'
                      : solarSeals < etchCost
                        ? `Need ${etchCost} Solar Seals to Etch`
                        : activeLockedImprintId
                          ? `Etch Unlocked Imprint (1 Locked) · ${etchCost} Solar Seals`
                          : `Etch Fresh Celestial Imprint${rank >= 4 ? 's' : ''} · ${etchCost} Solar Seals`}
                  </span>
                </button>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
