import {
  Anchor,
  Check,
  Compass,
  Crosshair,
  Flame,
  Layers,
  Lock,
  Shield,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { WEAPON_SPECIALTY_SPECS } from '../game/catalog';
import {
  getMawAreaLevel,
  getMawBossChassisDropChance,
  getMawBossShardJackpot,
  getMawDepthWaveShardPool,
  getMawShardDepthMultiplier,
  getMawUpgradesForTrack,
  getUnlockedStartDepthOptions,
  MAW_ALTAR_BACKDROP_URL,
  MAW_CHARYBDIS_PORTRAIT_URL,
  MAW_TAUNT_TIERS,
  MAW_TRACK_META,
  MAW_TRACK_ORDER,
  MAW_VOID_INVERSION_BANNER_URL,
  MAW_VOID_INVERSION_DEPTH,
  validateMawUpgradePurchase,
} from '../game/mawUpgrades';
import {
  CompiledMawBonuses,
  MawProgressState,
  MawUpgradeId,
  MawUpgradeTrackId,
} from '../game/types';

export interface FinalMawModalProps {
  mawProgress: MawProgressState;
  compiledBonuses: CompiledMawBonuses;
  onSelectStartDepth: (depth: number) => void;
  onSelectTauntTier: (tier: 0 | 1 | 2 | 3) => void;
  onPurchaseUpgrade: (id: MawUpgradeId) => { ok: boolean; message: string };
  onLaunchDescent: (startDepth: number, tauntTier: 0 | 1 | 2 | 3) => void;
  onOpenHangar?: () => void;
  onClose: () => void;
  initialTab?: 'console' | 'ledger';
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

const SPECIALTY_IDS = [
  'compact_powerhouse',
  'thermal_igniter',
  'blast_broadhead',
  'heavy_ten_bore',
] as const;

export function FinalMawModal({
  mawProgress,
  compiledBonuses,
  onSelectStartDepth,
  onSelectTauntTier,
  onPurchaseUpgrade,
  onLaunchDescent,
  onOpenHangar,
  onClose,
  initialTab = 'console',
}: FinalMawModalProps) {
  const [activeTab, setActiveTab] = useState<'console' | 'ledger'>(initialTab);
  const [activeTrack, setActiveTrack] = useState<MawUpgradeTrackId>('descent');
  const [backdropFailed, setBackdropFailed] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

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
  const estWaveShards = getMawDepthWaveShardPool(
    selectedStart,
    compiledBonuses.shardYieldMult,
    selectedTaunt
  );
  const estBossJackpot = getMawBossShardJackpot(
    nextBossDepth,
    compiledBonuses.shardYieldMult,
    selectedTaunt
  );
  const nextBossChassisChancePct = Math.round(
    getMawBossChassisDropChance(
      nextBossDepth,
      selectedTaunt,
      compiledBonuses.wardenLuckAdd
    ) * 100
  );

  const trackUpgrades = getMawUpgradesForTrack(activeTrack);
  const milestoneUpgrades = trackUpgrades.filter(
    (u) => u.kind === 'milestone' || u.kind === 'blueprint'
  );
  const statUpgrades = trackUpgrades.filter((u) => u.kind === 'stat');
  const priorityBlueprint = mawProgress.pendingBlueprintPriority[0] ?? null;
  const unlockedSpecCount = compiledBonuses.unlockedSpecialties.length;

  const handleBuy = (id: MawUpgradeId) => {
    const res = onPurchaseUpgrade(id);
    setNotice({ ok: res.ok, text: res.message });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#03060B]/88 p-0 sm:p-5 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="The Final Maw Descent Console"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full h-full sm:h-auto max-w-[1040px] sm:max-h-[92vh] flex flex-col rounded-none sm:rounded-2xl bg-[#070B12] border-0 sm:border-2 border-teal-400/50 shadow-[0_24px_72px_rgba(0,0,0,0.92)] overflow-hidden"
      >
        {/* ATMOSPHERIC PAINTED BATHYSPHERE ALTAR BACKDROP */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {!backdropFailed ? (
            <img
              src={MAW_ALTAR_BACKDROP_URL}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() => setBackdropFailed(true)}
              className="w-full h-full object-cover object-center scale-105 opacity-40"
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
            className="absolute inset-0 bg-gradient-to-b from-[#060B12]/78 via-[#070D16]/76 to-[#05080F]/92"
          />
        </div>

        {/* TOP HEADER */}
        <header className="relative z-10 shrink-0 px-4 sm:px-6 py-3 border-b border-teal-400/30 bg-[#070E18]/92 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#0D2129] border border-teal-400/55 flex items-center justify-center shrink-0 shadow">
              <AbyssalShardIcon className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg sm:text-2xl font-bold text-[#F4EFE6] leading-tight">
                  The Final Maw
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-[#0E1D27] border border-teal-400/35 font-mono-tabular text-[10.5px] font-semibold text-teal-200">
                  Lv 91+
                </span>
              </div>
              <div className="text-[11px] font-mono-tabular text-[#9BB0C4] flex flex-wrap items-center gap-x-2.5 mt-0.5">
                <span>
                  Best:{' '}
                  <strong className="text-[#FAF2E2]">
                    {mawProgress.bestClearedDepth > 0
                      ? `M-${mawProgress.bestClearedDepth}`
                      : 'Uncharted'}
                  </strong>
                </span>
                <span aria-hidden="true" className="text-teal-500/50">·</span>
                <span>
                  Charybdis Slain:{' '}
                  <strong className="text-[#F5C563]">{mawProgress.bossClears}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live Abyssal Shard Balance */}
            <div
              title="Abyssal Shards — spent on permanent Maw Refits & Blueprints"
              className="min-h-[38px] px-3 py-1 rounded-lg bg-[#0B1921] border border-teal-400/55 flex items-center gap-1.5 font-mono-tabular"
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
                <span>Descent</span>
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
                <span>Refit Ledger</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Final Maw Console"
              className="wh-btn-steel w-9 h-9 rounded-lg inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* BODY */}
        <div className="relative z-10 flex-1 overflow-y-auto hangar-scroll px-4 sm:px-6 py-4 space-y-4">
          {notice && (
            <div
              className={`px-3.5 py-2 rounded-lg border flex items-center justify-between gap-2 text-xs ${
                notice.ok
                  ? 'bg-teal-950/80 border-teal-400/55 text-teal-100'
                  : 'bg-rose-950/75 border-rose-400/55 text-rose-100'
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
              {/* TOP GRID: DROP-WINCH LAUNCH FLOOR + TAUNT TIER */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Starting Depth (Drop-Winch) */}
                <section className="lg:col-span-7 rounded-xl bg-[#0A121D]/90 backdrop-blur-[2px] border border-teal-500/35 p-4 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-[#F4EFE6]">
                        Launch Floor · Drop-Winch
                      </h3>
                      <p className="text-xs text-[#9BB0C4] mt-0.5">
                        Deeper floors yield richer Abyssal Shards. Upgrade the Drop-Winch to start deeper.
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
                          className={`min-h-[46px] px-3 py-1.5 rounded-lg border text-left transition-all cursor-pointer ${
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
                        Launch
                      </div>
                      <div className="text-sm font-bold text-teal-200">
                        M-{selectedStart} · Lv {startAreaLevel}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wide text-[#8DA2B8]">
                        Est. Floor
                      </div>
                      <div className="text-sm font-bold text-[#F5C563]">
                        ~{estWaveShards.toLocaleString()} Shards
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wide text-[#8DA2B8]">
                        Boss (M-{nextBossDepth})
                      </div>
                      <div className="text-sm font-bold text-amber-200">
                        ~{estBossJackpot.toLocaleString()} jackpot
                      </div>
                    </div>
                  </div>
                </section>

                {/* Taunt Resonance Tier */}
                <section className="lg:col-span-5 rounded-xl bg-[#0A121D]/90 backdrop-blur-[2px] border border-[#D4A048]/35 p-4 space-y-3">
                  <div>
                    <h3 className="font-display text-sm sm:text-base font-bold text-[#F4EFE6]">
                      Taunt Resonance
                    </h3>
                    <p className="text-xs text-[#9BB0C4] mt-0.5">
                      Boost hostile threat for bonus Shards &amp; Boss Orbs.
                    </p>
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
                                    ? ` · +${Math.round(spec.orbBonusChance * 100)}% Orb`
                                    : ''
                                }`
                              : 'Unlock in Descent'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* BOTTOM GRID: CHARYBDIS & SPECIALIZED CHASSIS + VOID INVERSION HORIZON */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Charybdis & Specialized Weapon Chassis */}
                <section className="lg:col-span-7 rounded-xl bg-[#0A121D]/90 backdrop-blur-[2px] border border-[#28394E] p-4 space-y-3">
                  <div className="flex items-center gap-3.5">
                    <div className="w-16 h-16 rounded-xl overflow-hidden border border-[#D4A048]/65 bg-[#0D1E26] shrink-0 shadow-md">
                      <img
                        src={MAW_CHARYBDIS_PORTRAIT_URL}
                        alt="Leviathan-Cat Charybdis"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-display text-sm sm:text-base font-bold text-[#F4EFE6]">
                          Charybdis &amp; Chassis Blueprints
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTrack('foundry');
                            setActiveTab('ledger');
                          }}
                          className="text-[11px] font-mono-tabular font-semibold text-[#F5C563] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          {unlockedSpecCount}/4 Unlocked · Foundry →
                        </button>
                      </div>
                      <div className="text-xs text-[#B6C7D8] leading-snug space-y-0.5">
                        <div>
                          <span className="text-teal-300 font-semibold">Waves:</span> Pure Shards (zero gear clutter).{' '}
                          <span className="text-[#F5C563] font-semibold">Every 5th floor:</span> Charybdis drops 5× Shards, Craft Orbs &amp; rare Chase Chassis ({nextBossChassisChancePct}%).
                        </div>
                        <div className="text-[11px] text-[#8DA2B8]">
                          All 4 blueprints can be unlocked — once unlocked, they drop as rare chase chassis from Charybdis &amp; Eternal Light.
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {SPECIALTY_IDS.map((specId) => {
                      const meta = WEAPON_SPECIALTY_SPECS[specId];
                      const unlocked = compiledBonuses.unlockedSpecialties.includes(specId);
                      const isPriority = priorityBlueprint === specId;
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
                              className={`font-mono-tabular text-[10px] shrink-0 ${
                                isPriority
                                  ? 'text-[#FDE047]'
                                  : unlocked
                                    ? 'text-teal-300'
                                    : 'text-[#64748B]'
                              }`}
                            >
                              {isPriority
                                ? 'Next Chassis Drop'
                                : unlocked
                                  ? `${meta.minSlots}–${meta.maxSlots} Slots`
                                  : 'Locked'}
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
                <section className="lg:col-span-5 rounded-xl bg-[#0A121D]/90 backdrop-blur-[2px] border border-amber-400/35 overflow-hidden flex flex-col justify-between">
                  {/* Bespoke Void Inversion Artwork Header */}
                  <div className="relative h-28 sm:h-32 w-full overflow-hidden border-b border-amber-400/25">
                    <img
                      src={MAW_VOID_INVERSION_BANNER_URL}
                      alt="Void Inversion Fissure"
                      className={`w-full h-full object-cover object-center transition-all ${
                        mawProgress.eternalLightBreached
                          ? 'brightness-105 saturate-110'
                          : 'brightness-75 saturate-75'
                      }`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A121D] via-[#0A121D]/35 to-transparent" />
                    <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-end justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#F5C563]">
                          <Compass className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {mawProgress.eternalLightBreached
                              ? 'Void Inversion Breached'
                              : `Milestone · M-${MAW_VOID_INVERSION_DEPTH}`}
                          </span>
                        </div>
                        <h3 className="font-display text-base font-bold text-[#FAF2E2] leading-tight">
                          {compiledBonuses.eternalLightGateReady
                            ? 'The Eternal Light Primed'
                            : mawProgress.eternalLightBreached
                              ? 'Forge the Celestial Compass'
                              : 'Pierce the Trench Floor'}
                        </h3>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 pt-3 flex-1 flex flex-col justify-between gap-3">
                    <p className="text-xs text-[#C2D1E0] leading-snug">
                      {compiledBonuses.eternalLightGateReady
                        ? 'Celestial Compass active (+12% vs Maw Bosses). Your Bulkhead, Refits & unlocked Chassis are ready for The Eternal Light.'
                        : mawProgress.eternalLightBreached
                          ? 'Depth M-10 cracked into celestial light. Buy the Celestial Compass in Abyssal Descent for +12% vs Maw Bosses.'
                          : `Defeat Charybdis at Depth M-${MAW_VOID_INVERSION_DEPTH} to trigger Void Inversion and unlock the Celestial Compass.`}
                    </p>

                    {/* Active Passive Refit Readout */}
                    <div className="pt-2.5 border-t border-[#1F2D40] grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] font-mono-tabular text-[#C2D1E0]">
                      <div>
                        <span className="text-[#8DA2B8]">Bulkhead: </span>
                        <strong className="text-sky-300">
                          {compiledBonuses.targetGridRows}×{compiledBonuses.targetGridCols}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#8DA2B8]">Damage: </span>
                        <strong className="text-amber-300">
                          +{Math.round((compiledBonuses.damageMult - 1) * 100)}%
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#8DA2B8]">Shards: </span>
                        <strong className="text-teal-300">
                          +{Math.round((compiledBonuses.shardYieldMult - 1) * 100)}%
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#8DA2B8]">Lag Grace: </span>
                        <strong className="text-purple-300">
                          {20 + compiledBonuses.calibrationGraceAdd} iLvl
                        </strong>
                      </div>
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
                  const active = activeTrack === trackId;
                  return (
                    <button
                      key={trackId}
                      type="button"
                      onClick={() => setActiveTrack(trackId)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-[#10202C] border-teal-300 ring-1 ring-teal-300/60'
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
                        </span>
                      </div>
                      <p className="text-[10.5px] text-[#8DA2B8] mt-1 leading-snug line-clamp-1">
                        {meta.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Structural Milestones & Blueprints */}
              {milestoneUpgrades.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular uppercase tracking-wider text-[#F5C563]">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {activeTrack === 'foundry'
                          ? 'Specialized Chassis Blueprints'
                          : 'Structural Milestones'}
                      </span>
                    </span>
                    {activeTrack === 'foundry' && (
                      <span className="text-[10.5px] normal-case tracking-normal text-teal-200/90">
                        All 4 unlockable · Drop from Charybdis &amp; Eternal Light
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {milestoneUpgrades.map((spec) => {
                      const check = validateMawUpgradePurchase(mawProgress, spec.id);
                      const pct = spec.maxRank > 1 ? (check.currentRank / spec.maxRank) * 100 : 0;
                      return (
                        <div
                          key={spec.id}
                          className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 ${
                            check.isMaxed
                              ? 'bg-[#0E1E24]/92 border-teal-400/50'
                              : check.canBuy
                                ? 'bg-[#131C28]/95 border-[#D4A048]/70'
                                : 'bg-[#0B121C]/88 border-[#202E40]'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="font-display text-sm font-bold text-[#FAF2E2]">
                                {spec.name}
                              </div>
                              <span className="font-mono-tabular text-[11px] text-teal-300 shrink-0">
                                {spec.maxRank > 1
                                  ? `${check.currentRank}/${spec.maxRank}`
                                  : check.isMaxed
                                    ? 'Unlocked'
                                    : spec.shortTag}
                              </span>
                            </div>
                            {spec.maxRank > 1 && (
                              <div className="h-1 rounded-full bg-[#152232] overflow-hidden">
                                <div
                                  className="h-full bg-gradient-to-r from-teal-400 to-[#F5C563] transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            )}
                            <p className="text-xs text-[#A8BCCF] leading-snug">
                              {spec.description}
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1D2B3D]">
                            <div className="font-mono-tabular text-[11px] text-teal-200 min-w-0 truncate">
                              {spec.formatRankEffect(check.currentRank)}
                              {!check.isMaxed && spec.maxRank > 1 && (
                                <span className="text-[#F5C563]">
                                  {' '}→ {spec.formatRankEffect(check.currentRank + 1)}
                                </span>
                              )}
                            </div>
                            {check.isMaxed ? (
                              <span className="inline-flex items-center gap-1 text-xs font-mono-tabular font-bold text-teal-300 shrink-0">
                                <Check className="w-3.5 h-3.5" />
                                <span>Active</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={!check.canBuy}
                                onClick={() => handleBuy(spec.id)}
                                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-mono-tabular font-bold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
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
                    Refit Ranks
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {statUpgrades.map((spec) => {
                      const check = validateMawUpgradePurchase(mawProgress, spec.id);
                      const pct = (check.currentRank / spec.maxRank) * 100;
                      return (
                        <div
                          key={spec.id}
                          className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 ${
                            check.isMaxed
                              ? 'bg-[#0E1E24]/92 border-teal-400/45'
                              : check.canBuy
                                ? 'bg-[#0E1824]/95 border-teal-400/50'
                                : 'bg-[#0B121C]/88 border-[#202E40]'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="font-display text-sm font-bold text-[#FAF2E2]">
                                {spec.name}
                              </div>
                              <span className="font-mono-tabular text-[11px] text-[#F5C563] shrink-0">
                                {check.currentRank}/{spec.maxRank}
                              </span>
                            </div>
                            <div className="h-1 rounded-full bg-[#152232] overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-teal-400 to-cyan-300 transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <p className="text-xs text-[#A8BCCF] leading-snug">
                              {spec.description}
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1D2B3D]">
                            <div className="font-mono-tabular text-[11px] text-teal-200 min-w-0 truncate">
                              {spec.formatRankEffect(check.currentRank)}
                              {!check.isMaxed && (
                                <span className="text-[#F5C563]">
                                  {' '}→ {spec.formatRankEffect(check.currentRank + 1)}
                                </span>
                              )}
                            </div>
                            {check.isMaxed ? (
                              <span className="inline-flex items-center gap-1 text-xs font-mono-tabular font-bold text-teal-300 shrink-0">
                                <Check className="w-3.5 h-3.5" />
                                <span>Maxed</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={!check.canBuy}
                                onClick={() => handleBuy(spec.id)}
                                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-mono-tabular font-bold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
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
          <div className="flex items-center gap-2.5 text-xs text-[#9BB0C4]">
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
            <span className="hidden sm:inline font-mono-tabular text-[11px] text-teal-200/80">
              All Shards &amp; drops are kept permanently — nothing is lost if you fall.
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
