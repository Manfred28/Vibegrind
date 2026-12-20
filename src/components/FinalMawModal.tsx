import {
  Anchor,
  Check,
  Compass,
  Crosshair,
  Flame,
  KeyRound,
  Layers,
  Lock,
  Shield,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { WEAPON_SPECIALTY_SPECS } from '../game/catalog';
import {
  ALL_MAW_CATALYST_IDS,
  compileActiveMawCatalysts,
  getMawAreaLevel,
  getMawBossShardJackpot,
  getMawBossSignetDropChance,
  getMawDepthWaveShardPool,
  getMawMobSignetDropChance,
  getMawShardDepthMultiplier,
  getMawUpgradesForTrack,
  getUnlockedStartDepthOptions,
  MAW_ALTAR_BACKDROP_URL,
  MAW_CATALYST_SPECS,
  MAW_TAUNT_TIERS,
  MAW_TRACK_META,
  MAW_TRACK_ORDER,
  MAW_VOID_INVERSION_DEPTH,
  validateMawUpgradePurchase,
} from '../game/mawUpgrades';
import { CALIBRATION_LAG_GRACE_ILVL } from '../game/progression';
import {
  CompiledMawBonuses,
  EternalLightCrown,
  MawCatalystId,
  MawProgressState,
  MawUpgradeId,
  MawUpgradeTrackId,
} from '../game/types';

import { SolarSealIcon } from './SolarSealIcon';
import { StampedContractsStrip } from './campaign/StampedContractsStrip';
import type { BountyContract } from '../game/types';

export interface FinalMawModalProps {
  mawProgress: MawProgressState;
  compiledBonuses: CompiledMawBonuses;
  highestDefeatedCrown?: 0 | EternalLightCrown;
  unseenMawUnlockIds?: MawUpgradeId[];
  eternalLightUnlocked?: boolean;
  onEnterEternalLight?: () => void;
  onSelectStartDepth: (depth: number) => void;
  onSelectTauntTier: (tier: 0 | 1 | 2 | 3) => void;
  onToggleCatalyst?: (id: MawCatalystId) => void;
  onMarkUnlocksSeen?: (ids: MawUpgradeId[]) => void;
  onPurchaseUpgrade: (id: MawUpgradeId) => { ok: boolean; message: string };
  onLaunchDescent: (startDepth: number, tauntTier: 0 | 1 | 2 | 3) => void;
  onOpenHangar?: () => void;
  onClose: () => void;
  initialTab?: 'console' | 'ledger';
  /** Phase 4: active contracts (Maw ones are listed with a Serve button). */
  activeBounties?: readonly BountyContract[];
  maxAttempts?: number;
  /** Launch a stamped Maw contract (a single Charybdis-depth Bounty sortie, not a descent). */
  onServeContract?: (stageId: string) => void;
}

export function AbyssalShardIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M12 2L19 9.5L12 22L5 9.5L12 2Z"
        fill="url(#mawShardGrad)"
        stroke="#F5C563"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M12 2V22M5 9.5H19"
        stroke="#E0F2FE"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      <defs>
        <linearGradient id="mawShardGrad" x1="5" y1="2" x2="19" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5EEAD4" />
          <stop offset="55%" stopColor="#0D9488" />
          <stop offset="100%" stopColor="#134E4A" />
        </linearGradient>
      </defs>
    </svg>
  );
}

const TRACK_ICONS: Record<MawUpgradeTrackId, typeof Anchor> = {
  descent: Anchor,
  bulkhead: Shield,
  foundry: Flame,
  hunt: Crosshair,
};

const CROWN_ROMAN: Record<number, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
};

export function FinalMawModal({
  mawProgress,
  compiledBonuses,
  highestDefeatedCrown = 0,
  unseenMawUnlockIds = [],
  eternalLightUnlocked = false,
  onEnterEternalLight,
  onSelectStartDepth,
  onSelectTauntTier,
  onToggleCatalyst,
  onMarkUnlocksSeen,
  onPurchaseUpgrade,
  onLaunchDescent,
  onOpenHangar,
  onClose,
  initialTab = 'console',
  activeBounties = [],
  maxAttempts = 1,
  onServeContract,
}: FinalMawModalProps) {
  const [activeTab, setActiveTab] = useState<'console' | 'ledger'>(initialTab);
  const [activeTrack, setActiveTrack] = useState<MawUpgradeTrackId>(() => {
    if (initialTab === 'ledger' && unseenMawUnlockIds.length > 0) {
      for (const trackId of MAW_TRACK_ORDER) {
        if (getMawUpgradesForTrack(trackId).some((u) => unseenMawUnlockIds.includes(u.id))) {
          return trackId;
        }
      }
    }
    return 'descent';
  });
  const [backdropFailed, setBackdropFailed] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Snapshot unseen IDs when modal opens so NEW UNLOCK labels remain visible during this visit
  const [highlightedUnseenIds] = useState<Set<MawUpgradeId>>(
    () => new Set(unseenMawUnlockIds)
  );
  const viewedTrackIdsRef = useRef<Set<MawUpgradeId>>(new Set());

  useEffect(() => {
    if (activeTab !== 'ledger') return;
    const idsInTrack = getMawUpgradesForTrack(activeTrack)
      .map((u) => u.id)
      .filter((id) => unseenMawUnlockIds.includes(id));
    for (const id of idsInTrack) {
      viewedTrackIdsRef.current.add(id);
    }
  }, [activeTab, activeTrack, unseenMawUnlockIds]);

  useEffect(() => {
    return () => {
      if (viewedTrackIdsRef.current.size > 0 && onMarkUnlocksSeen) {
        onMarkUnlocksSeen(Array.from(viewedTrackIdsRef.current));
      }
    };
  }, [onMarkUnlocksSeen]);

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

  const startOptions = getUnlockedStartDepthOptions(mawProgress);
  const selectedStart = startOptions.includes(mawProgress.selectedStartDepth)
    ? mawProgress.selectedStartDepth
    : startOptions[0];
  const selectedTaunt = mawProgress.selectedTauntTier;
  const startAreaLevel = getMawAreaLevel(selectedStart);
  const nextBossDepth =
    selectedStart % 5 === 0
      ? selectedStart
      : Math.ceil(selectedStart / 5) * 5;

  const armedCatalysts = useMemo(
    () =>
      mawProgress.selectedMawCatalysts
        .filter((id) => (mawProgress.mawCatalysts[id] ?? 0) > 0)
        .slice(0, compiledBonuses.maxCatalystSlots),
    [compiledBonuses.maxCatalystSlots, mawProgress.mawCatalysts, mawProgress.selectedMawCatalysts]
  );
  const activeCatalystEffects = useMemo(
    () => compileActiveMawCatalysts(armedCatalysts, compiledBonuses.catalystPotencyMult),
    [armedCatalysts, compiledBonuses.catalystPotencyMult]
  );

  const effectiveShardYieldMult =
    compiledBonuses.shardYieldMult * activeCatalystEffects.shardMult;
  const estWaveShards = getMawDepthWaveShardPool(
    selectedStart,
    effectiveShardYieldMult,
    selectedTaunt
  );
  const estBossJackpot = getMawBossShardJackpot(
    nextBossDepth,
    effectiveShardYieldMult,
    selectedTaunt
  );
  const nextBossSignetChancePct = Math.round(
    getMawBossSignetDropChance(
      nextBossDepth,
      selectedTaunt,
      compiledBonuses.signetBossChanceAdd,
      activeCatalystEffects.signetBossMult
    ) * 100
  );
  const mobSignetPct = (
    getMawMobSignetDropChance(
      selectedStart,
      false,
      compiledBonuses.signetMobMult,
      activeCatalystEffects.signetMobMult
    ) * 100
  ).toFixed(2);
  const eliteSignetPct = (
    getMawMobSignetDropChance(
      selectedStart,
      true,
      compiledBonuses.signetMobMult,
      activeCatalystEffects.signetMobMult
    ) * 100
  ).toFixed(2);

  const trackUpgrades = getMawUpgradesForTrack(activeTrack);
  const milestoneUpgrades = trackUpgrades.filter(
    (u) => u.kind === 'milestone' || u.kind === 'blueprint'
  );
  const statUpgrades = trackUpgrades.filter((u) => u.kind === 'stat');
  const priorityBlueprint = mawProgress.pendingBlueprintPriority[0] ?? null;

  const handleBuy = (id: MawUpgradeId) => {
    const res = onPurchaseUpgrade(id);
    setNotice({ ok: res.ok, text: res.message });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#03060B] p-0 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="The Final Maw Descent Console"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full h-full flex flex-col rounded-none bg-[#070B12] border-0 overflow-hidden"
      >
        {/* ATMOSPHERIC PAINTED ABYSSAL ALTAR BACKDROP */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {!backdropFailed ? (
            <img
              src={MAW_ALTAR_BACKDROP_URL}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() => setBackdropFailed(true)}
              className="w-full h-full object-cover object-center scale-105 opacity-28"
            />
          ) : (
            <div
              className="w-full h-full"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 10%, rgba(20, 184, 166, 0.2), rgba(7, 11, 18, 0.98) 68%)',
              }}
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#060B12]/88 via-[#070D16]/86 to-[#05080F]/96"
          />
        </div>

        {/* TOP HEADER */}
        <header className="relative z-10 shrink-0 px-4 sm:px-6 py-3.5 border-b border-teal-400/30 bg-[#08101A]/90 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#0D2129] border border-teal-400/55 flex items-center justify-center shrink-0">
              <AbyssalShardIcon className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-2xl font-bold text-[#F4EFE6] leading-tight">
                The Final Maw
              </h2>
              <div className="text-[11px] font-mono-tabular text-teal-200/80 flex flex-wrap items-center gap-x-2">
                <span>Endless Abyssal Trench</span>
                <span aria-hidden="true" className="text-teal-500/60">·</span>
                <span>
                  Best:{' '}
                  {mawProgress.bestClearedDepth > 0
                    ? `M-${mawProgress.bestClearedDepth}`
                    : 'Uncharted'}
                </span>
                <span aria-hidden="true" className="text-teal-500/60">·</span>
                <span>Charybdis Slain: {mawProgress.bossClears}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live Solar Signet Key Balance */}
            <div
              title="Solar Signets — Maw-dropped keys required to challenge L-10 Apex Solarius in The Eternal Light"
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#1C160C] border border-[#F5C563]/60 flex items-center gap-1.5 font-mono-tabular"
            >
              <KeyRound className="w-4 h-4 text-[#FDE047] shrink-0" />
              <span className="text-sm font-bold text-[#FDE047]">
                {mawProgress.solarSignets.toLocaleString()}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-[#E5C989]">
                Signet{mawProgress.solarSignets === 1 ? '' : 's'}
              </span>
            </div>

            {/* Live Abyssal Shard Balance */}
            <div
              title="Abyssal Shards — spent on permanent Maw Refits & Blueprints"
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0B1921] border border-teal-400/55 flex items-center gap-1.5 font-mono-tabular"
            >
              <AbyssalShardIcon className="w-4 h-4 shrink-0" />
              <span className="text-sm font-bold text-teal-200">
                {mawProgress.abyssalShards.toLocaleString()}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-teal-300/75">
                Shards
              </span>
            </div>

            {/* Primary Tab Switch */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#050910] border border-teal-500/35">
              <button
                type="button"
                onClick={() => setActiveTab('console')}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'console'
                    ? 'bg-gradient-to-b from-teal-300 to-teal-500 text-[#041417] shadow'
                    : 'text-[#C8D4E2] hover:text-[#F4EFE6]'
                }`}
              >
                <Swords className="w-3.5 h-3.5" />
                <span>Descent Console</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ledger')}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'ledger'
                    ? 'bg-gradient-to-b from-[#F2CA74] to-[#C28D33] text-[#160E05] shadow'
                    : 'text-[#C8D4E2] hover:text-[#F5C563]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>
                  Refit Ledger
                  {unseenMawUnlockIds.length > 0 ? ` · ${unseenMawUnlockIds.length} New` : ''}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Final Maw Console"
              className="wh-btn-steel w-10 h-10 rounded-lg inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* BODY */}
        <div className="relative z-10 flex-1 overflow-y-auto hangar-scroll px-4 sm:px-6 py-4 sm:py-5 space-y-4">
          {notice && (
            <div
              className={`px-3.5 py-2 rounded-lg border flex items-center justify-between gap-2 text-xs ${
                notice.ok
                  ? 'bg-teal-950/75 border-teal-400/55 text-teal-100'
                  : 'bg-rose-950/70 border-rose-400/55 text-rose-100'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Dismiss notice"
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {activeTab === 'console' ? (
            <div className="space-y-4">
              {onServeContract && (
                <StampedContractsStrip
                  pillar="maw"
                  contracts={activeBounties}
                  maxAttempts={maxAttempts}
                  shardYieldMult={compiledBonuses.shardYieldMult}
                  onServe={(stageId) => {
                    onClose();
                    onServeContract(stageId);
                  }}
                />
              )}
              {/* TOP GRID: DROP-WINCH START FLOOR + TAUNT TIER */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Starting Depth (Drop-Winch) */}
                <section className="lg:col-span-7 rounded-xl bg-[#0B131E]/92 border border-teal-500/35 p-4 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-[#F4EFE6]">
                        Starting Floor · Abyssal Drop-Winch
                      </h3>
                      <p className="text-xs text-[#9BB0C4] mt-0.5">
                        Deeper floors scale Shard payouts exponentially (~1.16× per depth). Buy Drop-Winch ranks in the Ledger to launch deeper.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTrack('descent');
                        setActiveTab('ledger');
                      }}
                      className="text-[11px] font-mono-tabular font-semibold text-[#F5C563] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Upgrade Winch →
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {startOptions.map((depth) => {
                      const active = depth === selectedStart;
                      const mult = getMawShardDepthMultiplier(depth);
                      const lv = getMawAreaLevel(depth);
                      return (
                        <button
                          key={depth}
                          type="button"
                          onClick={() => onSelectStartDepth(depth)}
                          className={`min-h-[48px] px-3 py-2 rounded-lg border text-left transition-all cursor-pointer ${
                            active
                              ? 'bg-[#102933] border-teal-300 ring-1 ring-teal-300/70 text-[#F4EFE6]'
                              : 'bg-[#0C1420] border-[#25364A] hover:border-teal-400/60 text-[#CBD5E1]'
                          }`}
                        >
                          <div className="font-mono-tabular text-xs font-bold flex items-center gap-1.5">
                            <span className={active ? 'text-teal-200' : 'text-[#F4EFE6]'}>
                              M-{depth}
                            </span>
                            <span className="text-[10px] text-[#8DA2B8]">Lv {lv}</span>
                          </div>
                          <div className="font-mono-tabular text-[10.5px] text-[#F5C563] mt-0.5">
                            {mult.toFixed(2)}× Shards
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-[#1C2A3B] grid grid-cols-3 gap-3 text-xs font-mono-tabular">
                    <div>
                      <div className="text-[10px] uppercase tracking-wide text-[#8DA2B8]">
                        Launch Floor
                      </div>
                      <div className="text-sm font-bold text-teal-200">
                        M-{selectedStart} (Lv {startAreaLevel})
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wide text-[#8DA2B8]">
                        Est. Depth Yield
                      </div>
                      <div className="text-sm font-bold text-[#F5C563]">
                        ~{estWaveShards.toLocaleString()} / floor
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wide text-[#8DA2B8]">
                        Next Boss (M-{nextBossDepth})
                      </div>
                      <div className="text-sm font-bold text-amber-200">
                        ~{estBossJackpot.toLocaleString()} jackpot
                      </div>
                    </div>
                  </div>
                </section>

                {/* Taunt Resonance Tier */}
                <section className="lg:col-span-5 rounded-xl bg-[#0B131E]/92 border border-[#D4A048]/35 p-4 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-[#F4EFE6]">
                        Abyssal Taunt Resonance
                      </h3>
                      <p className="text-xs text-[#9BB0C4] mt-0.5">
                        Amplify hostiles for higher Shard extraction &amp; Boss Forge Tool odds.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {([0, 1, 2, 3] as const).map((tier) => {
                      const spec = MAW_TAUNT_TIERS[tier];
                      const unlocked = tier <= compiledBonuses.maxTauntTier;
                      const active = selectedTaunt === tier;
                      return (
                        <button
                          key={tier}
                          type="button"
                          disabled={!unlocked}
                          onClick={() => onSelectTauntTier(tier)}
                          className={`p-2.5 rounded-lg border text-left transition-all ${
                            !unlocked
                              ? 'bg-[#090F18] border-[#1D2838] opacity-55 cursor-not-allowed'
                              : active
                                ? 'bg-[#23190D] border-[#F5C563] ring-1 ring-[#F5C563]/65 cursor-pointer'
                                : 'bg-[#0D1521] border-[#2C3A4E] hover:border-[#D4A048]/70 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 text-xs font-bold">
                            <span className={active ? 'text-[#FDE047]' : 'text-[#F4EFE6]'}>
                              {spec.label}
                            </span>
                            {!unlocked && <Lock className="w-3 h-3 text-[#64748B]" />}
                          </div>
                          <div className="text-[10.5px] font-mono-tabular text-[#9BB0C4] mt-0.5 leading-snug">
                            {unlocked
                              ? `${spec.shardMult.toFixed(2).replace(/\.00$/, '')}× Shards${
                                  spec.orbBonusChance > 0
                                    ? ` · +${Math.round(spec.orbBonusChance * 100)}% Tool`
                                    : ''
                                }`
                              : 'Unlock in Descent Track'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* ETERNAL LIGHT RUN CATALYSTS TRAY */}
              <section className="rounded-xl bg-[#0B131E]/92 border border-[#F5C563]/40 p-4 space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm sm:text-base font-bold text-[#FAF2E2]">
                      Eternal Catalysts · Single-Run Boosters
                    </h3>
                    <p className="text-xs text-[#9BB0C4] mt-0.5">
                      Dropped in The Eternal Light and consumed on launch to boost this Maw run.
                      {compiledBonuses.catalystPotencyMult > 1 && (
                        <span className="text-teal-300 font-mono-tabular">
                          {' '}· Potency +{Math.round((compiledBonuses.catalystPotencyMult - 1) * 100)}%
                        </span>
                      )}
                    </p>
                  </div>
                  <span className="font-mono-tabular text-[11px] font-bold text-[#F5C563]">
                    Armed: {armedCatalysts.length}/{compiledBonuses.maxCatalystSlots} Slot
                    {compiledBonuses.maxCatalystSlots === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {ALL_MAW_CATALYST_IDS.map((catId) => {
                    const spec = MAW_CATALYST_SPECS[catId];
                    const stock = mawProgress.mawCatalysts[catId] ?? 0;
                    const armed = armedCatalysts.includes(catId);
                    const disabled = !armed && stock <= 0;
                    return (
                      <button
                        key={catId}
                        type="button"
                        disabled={disabled}
                        onClick={() => onToggleCatalyst?.(catId)}
                        className={`min-h-[64px] p-3 rounded-lg border text-left transition-all ${
                          armed
                            ? 'bg-[#211A0E] border-[#FDE047] ring-1 ring-[#FDE047]/65 cursor-pointer'
                            : disabled
                              ? 'bg-[#090F18] border-[#1D2838] opacity-55 cursor-not-allowed'
                              : 'bg-[#0D1623] border-[#2C3A4E] hover:border-[#F5C563]/75 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold">
                          <span style={{ color: armed ? '#FEF08A' : spec.accentHex }}>
                            {spec.name}
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[#E2E8F0]">
                            ×{stock}
                            {armed ? ' · ARMED' : ''}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#A8BCCF] mt-1 leading-snug">
                          {spec.summary}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* DESCENT RULES & SIGNET / SOLARIUS LOOP */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Solar Signet Key Drops & Solarius-Exclusive Blueprints */}
                <section className="lg:col-span-7 rounded-xl bg-[#0B131E]/92 border border-[#28394E] p-4 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-sm sm:text-base font-bold text-[#F4EFE6]">
                      Solar Signet Drops &amp; Solarius-Exclusive Chassis
                    </h3>
                    <span className="text-[11px] font-mono-tabular text-[#FDE047]">
                      M-{nextBossDepth} Boss Signet: {nextBossSignetChancePct}% · Mob {mobSignetPct}% / Elite {eliteSignetPct}%
                    </span>
                  </div>

                  <p className="text-xs text-[#C2D1E0] leading-relaxed">
                    Maw waves drop pure <strong className="text-teal-200">Abyssal Shards</strong> plus rare <strong className="text-[#FDE047]">Solar Signet</strong> keys. Every 5th floor spawns <strong className="text-[#F5C563]">Charybdis</strong> for a 5× Shard jackpot, Forge Tools, and a <strong className="text-[#FDE047]">{nextBossSignetChancePct}%</strong> Signet drop. Defeat L-10 Apex Solarius across Crowns I–III to unlock Specialized Chassis blueprints here — bought blueprints drop exclusively from L-10 Solarius.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {(
                      [
                        { id: 'heavy_ten_bore', crown: 1 },
                        { id: 'thermal_igniter', crown: 1 },
                        { id: 'blast_broadhead', crown: 2 },
                        { id: 'compact_powerhouse', crown: 3 },
                      ] as const
                    ).map(({ id: specId, crown }) => {
                      const meta = WEAPON_SPECIALTY_SPECS[specId];
                      const unlocked = compiledBonuses.unlockedSpecialties.includes(specId);
                      const isPriority = priorityBlueprint === specId;
                      const crownReady = highestDefeatedCrown >= crown;
                      return (
                        <div
                          key={specId}
                          className={`px-3 py-2 rounded-lg border text-xs ${
                            isPriority
                              ? 'bg-[#1D1810] border-[#F5C563]/80'
                              : unlocked
                                ? 'bg-[#0F1B24] border-teal-500/45'
                                : 'bg-[#09101A] border-[#1F2C3D] opacity-70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5 font-semibold">
                            <span className={unlocked ? 'text-[#FAF2E2]' : 'text-[#8DA2B8]'}>
                              {meta.label}
                            </span>
                            <span
                              className={`font-mono-tabular text-[10px] ${
                                isPriority
                                  ? 'text-[#FDE047]'
                                  : unlocked
                                    ? 'text-teal-300'
                                    : crownReady
                                      ? 'text-amber-200'
                                      : 'text-[#64748B]'
                              }`}
                            >
                              {isPriority
                                ? 'Next L-10 100%'
                                : unlocked
                                  ? 'Drops: L-10 Solarius'
                                  : crownReady
                                    ? 'Ready in Foundry'
                                    : `Crown ${CROWN_ROMAN[crown]} L-10`}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#9BB0C4] mt-0.5 leading-snug">
                            {meta.summary}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Void Inversion / Eternal Light Horizon + Active Refit Summary */}
                <section className="lg:col-span-5 rounded-xl bg-[#0B131E]/92 border border-amber-400/35 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-wider text-[#F5C563]">
                      <Compass className="w-4 h-4 shrink-0" />
                      <span>
                        {mawProgress.eternalLightBreached
                          ? 'Void Inversion Breached'
                          : `Milestone · Depth M-${MAW_VOID_INVERSION_DEPTH}`}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-[#FAF2E2]">
                      {compiledBonuses.eternalLightGateReady || eternalLightUnlocked
                        ? 'Twin Endgame · The Eternal Light Open'
                        : 'Pierce the Trench Floor'}
                    </h3>
                    <p className="text-xs text-[#C2D1E0] leading-relaxed">
                      {compiledBonuses.eternalLightGateReady || eternalLightUnlocked
                        ? 'L-1 through L-9 are free for Solar Seals & Maw Catalysts (L-5 gear caps at iLvl 90). Spend 1 Solar Signet to challenge L-10 Apex Solarius for high-iLvl loot showers, Exclusive Chassis, and Crown-tier Maw Altar unlocks.'
                        : `Defeat Charybdis at Depth M-${MAW_VOID_INVERSION_DEPTH} to breach into The Eternal Light and claim your guaranteed starter Solar Signet for L-10 Apex Solarius.`}
                    </p>
                    {(compiledBonuses.eternalLightGateReady || eternalLightUnlocked) &&
                      onEnterEternalLight && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onEnterEternalLight();
                          }}
                          className="wh-btn-brass w-full min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                        >
                          <SolarSealIcon size={14} />
                          <span>Ascend to The Eternal Light</span>
                        </button>
                      )}
                  </div>

                  {/* Active Passive Refit Readout */}
                  <div className="pt-3 border-t border-[#1F2D40] grid grid-cols-2 gap-2 text-[11px] font-mono-tabular text-[#C2D1E0]">
                    <div>
                      <span className="text-[#8DA2B8]">Bulkhead Grid: </span>
                      <strong className="text-sky-300">
                        {compiledBonuses.targetGridRows}×{compiledBonuses.targetGridCols}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#8DA2B8]">Ordnance Dmg: </span>
                      <strong className="text-amber-300">
                        +{Math.round((compiledBonuses.damageMult - 1) * 100)}%
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#8DA2B8]">Shard Yield: </span>
                      <strong className="text-teal-300">
                        +{Math.round((effectiveShardYieldMult - 1) * 100)}%
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#8DA2B8]">Calib. Grace: </span>
                      <strong className="text-purple-300">
                        {CALIBRATION_LAG_GRACE_ILVL + compiledBonuses.calibrationGraceAdd} iLvl
                      </strong>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          ) : (
            /* TAB 2: 4-TRACK ABYSSAL REFIT LEDGER */
            <div className="space-y-4">
              {/* Track Selector Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {MAW_TRACK_ORDER.map((trackId) => {
                  const meta = MAW_TRACK_META[trackId];
                  const Icon = TRACK_ICONS[trackId];
                  const items = getMawUpgradesForTrack(trackId);
                  const currentSum = items.reduce(
                    (s, u) => s + (mawProgress.upgrades[u.id] ?? 0),
                    0
                  );
                  const maxSum = items.reduce((s, u) => s + u.maxRank, 0);
                  const trackUnseenCount = items.filter((u) =>
                    highlightedUnseenIds.has(u.id)
                  ).length;
                  const active = activeTrack === trackId;
                  return (
                    <button
                      key={trackId}
                      type="button"
                      onClick={() => setActiveTrack(trackId)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-[#10202C] border-teal-300 ring-1 ring-teal-300/60'
                          : trackUnseenCount > 0
                            ? 'bg-[#111A26]/95 border-[#F5C563]/70 hover:border-[#FDE047]'
                            : 'bg-[#0B121D]/90 border-[#223246] hover:border-teal-400/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="inline-flex items-center gap-1.5 text-xs font-bold"
                          style={{ color: active ? meta.accentHex : '#E2E8F0' }}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span>{meta.label}</span>
                        </span>
                        <span className="font-mono-tabular text-[10.5px] text-[#9BB0C4]">
                          {currentSum}/{maxSum}
                          {trackUnseenCount > 0 && (
                            <span className="text-[#FDE047] font-bold">
                              {' '}· {trackUnseenCount} New
                            </span>
                          )}
                        </span>
                      </div>
                      <p className="text-[10.5px] text-[#8DA2B8] mt-1 leading-snug line-clamp-2">
                        {meta.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Structural Milestones & Blueprints */}
              {milestoneUpgrades.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-[11px] font-mono-tabular uppercase tracking-wider text-[#F5C563]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Structural Milestones &amp; Solarius-Exclusive Blueprints</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {milestoneUpgrades.map((spec) => {
                      const check = validateMawUpgradePurchase(
                        mawProgress,
                        spec.id,
                        highestDefeatedCrown
                      );
                      const isNewUnlock = highlightedUnseenIds.has(spec.id) && !check.isMaxed;
                      return (
                        <div
                          key={spec.id}
                          className={`p-3.5 rounded-xl border flex flex-col justify-between gap-3 ${
                            check.isMaxed
                              ? 'bg-[#0E1E24]/92 border-teal-400/50'
                              : isNewUnlock
                                ? 'bg-[#171E2A]/96 border-[#FDE047]/80'
                                : check.canBuy
                                  ? 'bg-[#131C28]/95 border-[#D4A048]/70'
                                  : 'bg-[#0B121C]/88 border-[#202E40]'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="font-display text-sm font-bold text-[#FAF2E2]">
                                {spec.name}
                                {isNewUnlock && (
                                  <span className="ml-2 font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#FDE047]">
                                    NEW UNLOCK
                                  </span>
                                )}
                              </div>
                              <span className="font-mono-tabular text-[11px] text-teal-300 shrink-0">
                                {spec.maxRank > 1
                                  ? `Rank ${check.currentRank}/${spec.maxRank}`
                                  : check.isMaxed
                                    ? 'Unlocked'
                                    : spec.shortTag}
                              </span>
                            </div>
                            <p className="text-xs text-[#A8BCCF] leading-snug">
                              {spec.description}
                            </p>
                            <div className="pt-1 font-mono-tabular text-[11px] text-teal-200">
                              {spec.formatRankEffect(check.currentRank)}
                              {!check.isMaxed && spec.maxRank > 1 && (
                                <span className="text-[#F5C563]">
                                  {' '}→ {spec.formatRankEffect(check.currentRank + 1)}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1D2B3D]">
                            <span className="font-mono-tabular text-[10.5px] text-[#8DA2B8]">
                              {check.isMaxed
                                ? 'Permanent unlock active'
                                : check.requiredDefeatedCrown
                                  ? `Crown ${CROWN_ROMAN[check.requiredDefeatedCrown]} L-10 Solarius${
                                      check.requiredDepth > 0 ? ` · Maw M-${check.requiredDepth}` : ''
                                    }`
                                  : check.requiredDepth > 0
                                    ? `Requires Maw M-${check.requiredDepth}`
                                    : 'Available from Maw M-1'}
                            </span>
                            {check.isMaxed ? (
                              <span className="inline-flex items-center gap-1 text-xs font-mono-tabular font-bold text-teal-300">
                                <Check className="w-3.5 h-3.5" />
                                <span>Active</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={!check.canBuy}
                                onClick={() => handleBuy(spec.id)}
                                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-mono-tabular font-bold inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                                  check.canBuy
                                    ? 'wh-btn-brass cursor-pointer'
                                    : 'bg-[#121A26] border border-[#263447] text-[#7D90A6] cursor-not-allowed'
                                }`}
                              >
                                {check.canBuy ? (
                                  <>
                                    <AbyssalShardIcon className="w-3.5 h-3.5 shrink-0" />
                                    <span>{check.cost.toLocaleString()}</span>
                                  </>
                                ) : (
                                  <>
                                    <Lock className="w-3 h-3 shrink-0" />
                                    <span>{check.lockReason}</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Escalating Stat Ranks */}
              {statUpgrades.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-teal-300/90">
                    Escalating Refit Ranks · Exponential Cost Scaling
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {statUpgrades.map((spec) => {
                      const check = validateMawUpgradePurchase(
                        mawProgress,
                        spec.id,
                        highestDefeatedCrown
                      );
                      const isNewUnlock = highlightedUnseenIds.has(spec.id) && !check.isMaxed;
                      return (
                        <div
                          key={spec.id}
                          className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 ${
                            check.isMaxed
                              ? 'bg-[#0E1E24]/92 border-teal-400/45'
                              : isNewUnlock
                                ? 'bg-[#171E2A]/96 border-[#FDE047]/80'
                                : check.canBuy
                                  ? 'bg-[#0E1824]/95 border-teal-400/50'
                                  : 'bg-[#0B121C]/88 border-[#202E40]'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="font-display text-sm font-bold text-[#FAF2E2]">
                                {spec.name}
                                {isNewUnlock && (
                                  <span className="ml-2 font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#FDE047]">
                                    NEW UNLOCK
                                  </span>
                                )}
                              </div>
                              <span className="font-mono-tabular text-[11px] text-[#F5C563] shrink-0">
                                Rank {check.currentRank}/{spec.maxRank}
                              </span>
                            </div>
                            <p className="text-xs text-[#A8BCCF] leading-snug">
                              {spec.description}
                            </p>
                            <div className="pt-1 font-mono-tabular text-[11px] text-teal-200">
                              {spec.formatRankEffect(check.currentRank)}
                              {!check.isMaxed && (
                                <span className="text-[#F5C563]">
                                  {' '}→ {spec.formatRankEffect(check.currentRank + 1)}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1D2B3D]">
                            <span className="font-mono-tabular text-[10.5px] text-[#8DA2B8]">
                              {check.isMaxed
                                ? 'Maximum rank reached'
                                : check.requiredDefeatedCrown
                                  ? `Crown ${CROWN_ROMAN[check.requiredDefeatedCrown]} L-10 Solarius`
                                  : check.requiredDepth > 0
                                    ? `Unlocks at Maw M-${check.requiredDepth}`
                                    : `Next rank cost: ${check.cost.toLocaleString()}`}
                            </span>
                            {check.isMaxed ? (
                              <span className="inline-flex items-center gap-1 text-xs font-mono-tabular font-bold text-teal-300">
                                <Check className="w-3.5 h-3.5" />
                                <span>Maxed</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={!check.canBuy}
                                onClick={() => handleBuy(spec.id)}
                                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-mono-tabular font-bold inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                                  check.canBuy
                                    ? 'bg-teal-400 hover:bg-teal-300 text-[#05181C] cursor-pointer'
                                    : 'bg-[#121A26] border border-[#263447] text-[#7D90A6] cursor-not-allowed'
                                }`}
                              >
                                {check.canBuy ? (
                                  <>
                                    <AbyssalShardIcon className="w-3.5 h-3.5 shrink-0" />
                                    <span>{check.cost.toLocaleString()}</span>
                                  </>
                                ) : (
                                  <>
                                    <Lock className="w-3 h-3 shrink-0" />
                                    <span>{check.lockReason}</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* FOOTER CTA BAR */}
        <footer className="relative z-10 shrink-0 px-4 sm:px-6 py-3 border-t border-teal-400/25 bg-[#060C14]/95 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#9BB0C4]">
            {onOpenHangar && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenHangar();
                }}
                className="wh-btn-steel min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Open Hangar
              </button>
            )}
            <span className="hidden sm:inline font-mono-tabular text-[11px]">
              Shards bank permanently on every cleared floor.
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="wh-btn-steel min-h-[40px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              Return to Chart
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onLaunchDescent(selectedStart, selectedTaunt);
              }}
              className="wh-btn-brass min-h-[40px] px-5 py-1.5 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Swords className="w-4 h-4 text-[#231405]" />
              <span>
                Descend into M-{selectedStart}
                {selectedTaunt > 0 ? ` · ${MAW_TAUNT_TIERS[selectedTaunt].label}` : ''}
              </span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
