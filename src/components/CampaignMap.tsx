import {
  ArrowLeft,
  ArrowRight,
  Bug,
  CheckCircle2,
  Compass,
  Crosshair,
  Download,
  PackageCheck,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  BOUNTY_MUTATORS,
  BOUNTY_VARIANT_LABELS,
  MAX_ACTIVE_BOUNTIES,
} from '../game/bounties';
import { CRAFT_ORB_META } from '../game/craftOrbs';
import type { SortieDebriefBanner } from '../hooks/useWinghoundEngine';
import {
  getActConfig,
  getEndlessDarkStageConfig,
  getEndlessDarkStratum,
  getStageById,
  getStageConfig,
  StageConfig,
} from '../game/campaign';
import type { FarmingRecommendation } from '../game/farmingAdvisor';
import { BIOME_BACKGROUND_URLS, getEndlessDarkBackdropUrl } from '../game/sprites';
import {
  BountyContract,
  BountyVariant,
  CastPlan,
  CompiledDefenseProfile,
  WeaponItem,
} from '../game/types';
import { AdminTelemetryPanel } from './AdminTelemetryPanel';
import { BountySealIcon } from './BountySealIcon';
import { BrassScripIcon } from './BrassScripIcon';
import { CraftOrbIcon } from './CraftOrbIcon';
import { DescentMapCanvas } from './DescentMapCanvas';
import { ITEM_ICON_META, ItemTypeIcon } from './ItemTypeIcon';
import { SpotlightTutorialOverlay } from './SpotlightTutorialOverlay';

const DEV_HOVER_STORAGE_KEY = 'winghound_dev_hover_info_v1';

function loadDevHoverPreference(): boolean {
  try {
    return window.localStorage.getItem(DEV_HOVER_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

interface CampaignMapProps {
  highestUnlockedAct: number;
  clearedStageIds: string[];
  selectedAct: number;
  selectedStageId: string;
  totalClears: number;
  totalKills: number;
  equippedWeapon: WeaponItem;
  castPlan: CastPlan;
  defenseProfile: CompiledDefenseProfile;
  cargoCount: number;
  defenseCargoCount: number;
  brassScrip: number;
  activeBounties: BountyContract[];
  onSelectAct: (actNumber: number) => void;
  onSelectStage: (stageId: string) => void;
  onLaunchStage: (stage: StageConfig) => void;
  onOpenHangar: () => void;
  onReturnTitle: () => void;
  onResetCampaign: () => void;
  onDevJumpAct: (targetAct: number) => void;
  onDevJumpDark: (depth: number) => void;
  onDevFightBoss: (
    actNumber: number,
    useBenchmarkKit: boolean,
    startPhase: 1 | 2 | 3
  ) => void;
  onDevFightTier2Boss: (
    depth: 5 | 15 | 25 | 35 | 45,
    useBenchmarkKit: boolean,
    startPhase: 1 | 2 | 3
  ) => void;
  onDevFightNyx: (
    depth: 10 | 20 | 30 | 40 | 50,
    useBenchmarkKit: boolean,
    startPhase: 1 | 2 | 3
  ) => void;
  onDevSpawnBounty: (variant: BountyVariant) => void;
  onDevGrantTestOrbs: () => void;
  onResetTutorials?: () => void;
  showBountyTutorial?: boolean;
  onDismissBountyTutorial?: () => void;
  playtestRecordCount: number;
  uploadedSessionCount: number;
  lastUploadError?: string | null;
  telemetryEnabled: boolean;
  onToggleTelemetry: () => void;
  onExportPlaytestMd: () => void;
  onExportPlaytestJson: () => void;
  onClearPlaytestLog: () => void;
  showFarmingTip?: boolean;
  onDismissFarmingTip?: () => void;
  farmingRecommendation?: FarmingRecommendation | null;
  onDismissRecommendation?: () => void;
  lastSortieDebrief?: SortieDebriefBanner | null;
  stageLootCount?: number;
  onDismissDebrief?: () => void;
}

export function CampaignMap({
  highestUnlockedAct,
  clearedStageIds,
  selectedAct,
  selectedStageId,
  totalClears,
  totalKills,
  equippedWeapon,
  castPlan,
  defenseProfile,
  cargoCount,
  defenseCargoCount,
  brassScrip,
  activeBounties,
  onSelectAct,
  onSelectStage,
  onLaunchStage,
  onOpenHangar,
  onReturnTitle,
  onResetCampaign,
  onDevJumpAct,
  onDevJumpDark,
  onDevFightBoss,
  onDevFightTier2Boss,
  onDevFightNyx,
  onDevSpawnBounty,
  onDevGrantTestOrbs,
  onResetTutorials,
  showBountyTutorial = false,
  onDismissBountyTutorial,
  playtestRecordCount,
  uploadedSessionCount,
  lastUploadError = null,
  telemetryEnabled,
  onToggleTelemetry,
  onExportPlaytestMd,
  onExportPlaytestJson,
  onClearPlaytestLog,
  showFarmingTip = false,
  onDismissFarmingTip,
  farmingRecommendation = null,
  onDismissRecommendation,
  lastSortieDebrief = null,
  stageLootCount = 0,
  onDismissDebrief,
}: CampaignMapProps) {
  const [showTools, setShowTools] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [tutorialsResetNotice, setTutorialsResetNotice] = useState(false);
  const [devHoverInfo, setDevHoverInfo] = useState<boolean>(loadDevHoverPreference);
  const [bossTestAutoKit, setBossTestAutoKit] = useState(true);
  const [bossTestStartPhase, setBossTestStartPhase] = useState<1 | 2 | 3>(1);
  const [focusStageRequest, setFocusStageRequest] = useState<{
    stageId: string;
    nonce: number;
  } | null>(null);

  const navigateToBountyStage = (stageId: string) => {
    const stageCfg = getStageById(stageId);
    if (!stageCfg.isEndlessDark) {
      onSelectAct(stageCfg.actNumber);
    }
    onSelectStage(stageCfg.id);
    setFocusStageRequest((prev) => ({
      stageId: stageCfg.id,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  };

  const act = getActConfig(selectedAct);
  const selectedStageRaw = getStageById(selectedStageId);
  const selectedStage = selectedStageRaw.isEndlessDark
    ? selectedStageRaw
    : selectedStageRaw.actNumber === act.actNumber
      ? selectedStageRaw
      : act.stages[0];

  const isEndlessSelected = Boolean(selectedStage.isEndlessDark);
  const darkStratum =
    isEndlessSelected && selectedStage.endlessDepth
      ? getEndlessDarkStratum(selectedStage.endlessDepth)
      : null;
  const activeBiomeId = selectedStage.biomeId;

  const isVoidBiome = activeBiomeId === 'endless_dark';
  const isCavernAct = activeBiomeId === 'cinder_caverns';
  const isVolcanicAct = activeBiomeId === 'molten_core';
  const isSanctumAct = activeBiomeId === 'ashen_sanctum';
  const accentText = isVoidBiome
    ? 'text-indigo-300'
    : isCavernAct
      ? 'text-purple-300'
      : isVolcanicAct
        ? 'text-orange-300'
        : isSanctumAct
          ? 'text-rose-300'
          : 'text-[#F5B041]';

  const totalUnstashedCargo = cargoCount + defenseCargoCount;

  const handleToggleDevHover = () => {
    setDevHoverInfo((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(DEV_HOVER_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  const handleResetClick = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setConfirmReset(false);
    setShowTools(false);
    onResetCampaign();
  };

  return (
    <div className="relative w-full h-full overflow-y-auto bg-[#090E1A] text-[#F4EFE6] select-none">
      {/* Subtle painted Act / Endless Dark 5-stage band backdrop under a deep WCAG-safe scrim */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden bg-[#04050A]">
        <img
          src={
            isVoidBiome
              ? getEndlessDarkBackdropUrl(selectedStage.endlessDepth ?? 1)
              : BIOME_BACKGROUND_URLS[activeBiomeId]
          }
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className={`w-full h-full object-cover scale-105 transition-opacity duration-300 ${
            isVoidBiome ? 'opacity-22' : 'opacity-18'
          }`}
        />
        <div
          className={`absolute inset-0 bg-gradient-to-b ${
            isVoidBiome
              ? (selectedStage.endlessDepth ?? 1) >= 31
                ? 'from-[#020206]/86 via-[#03030A]/88 to-[#010104]/96'
                : (selectedStage.endlessDepth ?? 1) >= 21
                  ? 'from-[#03050C]/84 via-[#040710]/86 to-[#020308]/95'
                  : 'from-[#050814]/80 via-[#060917]/84 to-[#03050D]/94'
              : 'from-[#090E1A]/82 via-[#090E1A]/86 to-[#090E1A]/95'
          }`}
        />
      </div>

      {/* Subtle biome atmospheric wash */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background: isVoidBiome
            ? (selectedStage.darkStratum ?? 1) === 5
              ? 'radial-gradient(ellipse at 50% -10%, rgba(212, 160, 72, 0.11), transparent 55%), radial-gradient(ellipse at 85% 95%, rgba(168, 85, 247, 0.06), transparent 48%)'
              : (selectedStage.darkStratum ?? 1) === 4
                ? 'radial-gradient(ellipse at 50% -10%, rgba(192, 132, 252, 0.10), transparent 55%), radial-gradient(ellipse at 85% 95%, rgba(45, 212, 191, 0.05), transparent 48%)'
                : (selectedStage.darkStratum ?? 1) === 3
                  ? 'radial-gradient(ellipse at 50% -10%, rgba(45, 212, 191, 0.10), transparent 55%), radial-gradient(ellipse at 85% 95%, rgba(99, 102, 241, 0.06), transparent 48%)'
                  : 'radial-gradient(ellipse at 50% -10%, rgba(148, 163, 214, 0.10), transparent 55%), radial-gradient(ellipse at 85% 95%, rgba(168, 85, 247, 0.06), transparent 48%)'
            : isCavernAct
              ? 'radial-gradient(ellipse at 50% -10%, rgba(168, 85, 247, 0.14), transparent 58%), radial-gradient(ellipse at 85% 95%, rgba(56, 189, 248, 0.06), transparent 48%)'
              : isVolcanicAct
                ? 'radial-gradient(ellipse at 50% -10%, rgba(249, 115, 22, 0.15), transparent 58%), radial-gradient(ellipse at 85% 95%, rgba(220, 38, 38, 0.08), transparent 48%)'
                : isSanctumAct
                  ? 'radial-gradient(ellipse at 50% -10%, rgba(220, 38, 38, 0.16), transparent 58%), radial-gradient(ellipse at 85% 95%, rgba(217, 119, 6, 0.08), transparent 48%)'
                  : 'radial-gradient(ellipse at 50% -10%, rgba(212, 160, 72, 0.14), transparent 58%), radial-gradient(ellipse at 85% 95%, rgba(225, 29, 72, 0.06), transparent 48%)',
        }}
      />

      <div className="relative z-10 max-w-[1060px] mx-auto px-4 sm:px-6 py-4 sm:py-5 flex flex-col gap-4">
        {/* TOP NAVIGATION HEADER */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#222B3C]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onReturnTitle}
              aria-label="Back to Title Screen"
              className="flex items-center justify-center w-11 h-11 rounded-lg bg-[#141A26] border border-[#2A3448] hover:border-[#D4A048] text-[#CBD5E1] hover:text-[#F4EFE6] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono-tabular text-[#9AA5B8]">
                <span>{isEndlessSelected ? 'Endless Dark Descent' : 'Campaign Chart'}</span>
                <span aria-hidden="true">·</span>
                <span>{totalClears} Clears</span>
                <span aria-hidden="true">·</span>
                <span>{totalKills.toLocaleString()} Hostiles Downed</span>
              </div>
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F4EFE6] leading-tight">
                  {isEndlessSelected && darkStratum
                    ? `The Endless Dark · Stratum ${darkStratum.roman}`
                    : act.name}
                </h1>
                <span className={`text-xs font-mono-tabular ${accentText}`}>
                  {isEndlessSelected && darkStratum
                    ? `Area Lv ${darkStratum.minLevel}–${darkStratum.maxLevel}`
                    : `Area Lv ${act.minAreaLevel}–${act.maxAreaLevel}`}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              title="Brass Scrip — spend at the Gilded Baron Bazaar"
              className="min-h-[44px] px-3 py-2 rounded-lg bg-[#131924] border border-[#D4A048]/45 flex items-center gap-1.5 text-xs sm:text-sm font-mono-tabular font-semibold text-[#FDE047] whitespace-nowrap"
            >
              <BrassScripIcon size={16} />
              <span>{brassScrip.toLocaleString()}</span>
            </div>

            <button
              type="button"
              onClick={onOpenHangar}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#151C2A] hover:bg-[#1C2538] border border-[#D4A048]/55 hover:border-[#F5B041] text-sm font-semibold text-[#F4EFE6] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-4 h-4 text-[#D4A048]" />
              <span>Hangar</span>
              {totalUnstashedCargo > 0 && (
                <span className="text-xs font-mono-tabular text-emerald-300">
                  ({totalUnstashedCargo})
                </span>
              )}
            </button>

            <button
              type="button"
              disabled={playtestRecordCount === 0}
              onClick={onExportPlaytestMd}
              title={
                playtestRecordCount > 0
                  ? `Export ${playtestRecordCount} logged stage run(s) as Markdown`
                  : 'Complete a stage to export run stats'
              }
              className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#131924] hover:bg-[#1B2435] disabled:opacity-45 disabled:cursor-not-allowed border border-[#2A3448] hover:border-emerald-400/75 text-xs font-semibold text-[#CBD5E1] hover:text-[#F4EFE6] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-emerald-300" />
              <span>Export Stats</span>
              {playtestRecordCount > 0 && (
                <span className="font-mono-tabular text-emerald-300">
                  ({playtestRecordCount})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowTools((prev) => !prev);
                setConfirmReset(false);
              }}
              aria-expanded={showTools}
              className={`min-h-[44px] px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                showTools || devHoverInfo
                  ? 'bg-[#1D2536] border-sky-400/70 text-sky-300'
                  : 'bg-[#131924] border-[#2A3448] hover:border-[#475569] text-[#CBD5E1]'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Dev / Reset</span>
              {devHoverInfo && (
                <span className="font-mono-tabular text-[10px] text-sky-300">
                  · Info
                </span>
              )}
            </button>
          </div>
        </header>

        {/* DEVTOOL ACT SKIPPER, DEV HOVER INSPECTOR, PLAYTEST LOG & CAMPAIGN RESET DRAWER */}
        {showTools && (
          <section className="rounded-xl bg-[#111723] border border-sky-500/40 p-4 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Dev Act Skipper · Loads a calibrated B-Tier Build for the chosen Act</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {[1, 2, 3, 4].map((actNum) => {
                    const preview = getActConfig(actNum);
                    return (
                      <button
                        key={actNum}
                        type="button"
                        onClick={() => {
                          onDevJumpAct(actNum);
                          setShowTools(false);
                          setConfirmReset(false);
                        }}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#182030] hover:bg-[#222D44] border border-[#32405B] hover:border-sky-400 text-xs font-semibold text-[#E2E8F0] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Jump Act {actNum}{' '}
                        <span className="font-mono-tabular text-[#9AA5B8]">
                          (Lv {preview.minAreaLevel}–{preview.maxAreaLevel})
                        </span>
                      </button>
                    );
                  })}
                  {([1, 15, 30, 50] as const).map((depth) => (
                    <button
                      key={`dark-${depth}`}
                      type="button"
                      onClick={() => {
                        onDevJumpDark(depth);
                        setShowTools(false);
                        setConfirmReset(false);
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#15182B] hover:bg-[#1E2340] border border-indigo-400/45 hover:border-indigo-300 text-xs font-semibold text-indigo-100 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Dark D-{depth}{' '}
                      <span className="font-mono-tabular text-indigo-300">
                        (Lv {40 + depth}{depth === 15 ? ' · T2' : ''})
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 lg:border-l lg:border-[#242F44] lg:pl-4 shrink-0">
                {onResetTutorials && (
                  <button
                    type="button"
                    onClick={() => {
                      onResetTutorials();
                      setTutorialsResetNotice(true);
                      window.setTimeout(() => setTutorialsResetNotice(false), 2400);
                    }}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg border border-sky-400/50 bg-[#141D2D] hover:bg-[#1C2A40] text-xs font-semibold text-sky-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{tutorialsResetNotice ? 'Tutorials Reset!' : 'Reset Tutorials'}</span>
                  </button>
                )}
                {confirmReset && (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs text-[#9AA5B8] hover:text-[#F4EFE6] cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleResetClick}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    confirmReset
                      ? 'bg-rose-600 border-rose-400 text-white hover:bg-rose-500'
                      : 'bg-[#181D29] border-rose-500/45 text-rose-300 hover:border-rose-400'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{confirmReset ? 'Confirm Full Reset' : 'Reset Campaign'}</span>
                </button>
              </div>
            </div>

            {/* Direct Boss Sandbox — zero-save-mutation, zero-telemetry boss arena */}
            <div className="pt-3 border-t border-[#222B3D] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F5B041]">
                  <Crosshair className="w-3.5 h-3.5 shrink-0" />
                  <span>Direct Boss Sandbox · Zero save mutation · Zero telemetry</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {/* Starting Phase Segmented Control */}
                  <div
                    role="group"
                    aria-label="Sandbox starting boss phase"
                    className="inline-flex items-center rounded-lg border border-[#32405B] bg-[#121826] p-0.5"
                  >
                    {([
                      { phase: 1 as const, label: 'P1 · 100%' },
                      { phase: 2 as const, label: 'P2 · 66%' },
                      { phase: 3 as const, label: 'P3 · 33%' },
                    ]).map((opt) => (
                      <button
                        key={opt.phase}
                        type="button"
                        onClick={() => setBossTestStartPhase(opt.phase)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-md text-[11px] font-mono-tabular font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          bossTestStartPhase === opt.phase
                            ? 'bg-sky-500/25 text-sky-200 border border-sky-400/70'
                            : 'text-[#9AA5B8] hover:text-[#F4EFE6] border border-transparent'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={bossTestAutoKit}
                    onClick={() => setBossTestAutoKit((prev) => !prev)}
                    className={`min-h-[38px] px-3 py-1 rounded-lg border text-xs font-mono-tabular font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      bossTestAutoKit
                        ? 'bg-amber-500/15 border-[#D4A048] text-[#F5B041]'
                        : 'bg-[#182030] border-[#32405B] hover:border-[#D4A048]/60 text-[#CBD5E1]'
                    }`}
                  >
                    {bossTestAutoKit
                      ? 'Kit: Calibrated Benchmark'
                      : 'Kit: Keep Current Loadout'}
                  </button>
                </div>
              </div>

              {/* Row 1: Campaign Act 1–4 Bosses */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#9AA5B8]">
                  Act 1–4 Campaign Bosses
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {[1, 2, 3, 4].map((actNum) => {
                    const bossStage = getStageConfig(actNum, 4);
                    return (
                      <button
                        key={bossStage.id}
                        type="button"
                        onClick={() => {
                          setShowTools(false);
                          setConfirmReset(false);
                          onDevFightBoss(actNum, bossTestAutoKit, bossTestStartPhase);
                        }}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#1B1917] hover:bg-[#2A221A] border border-[#D4A048]/45 hover:border-[#F5B041] text-xs font-semibold text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {bossStage.finaleName}{' '}
                        <span className="font-mono-tabular text-[#D4A048]">
                          ({bossStage.code} · Lv {bossStage.areaLevel})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 2: Tier-2 Void-Touched Act Bosses */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-amber-300/85">
                  Tier-2 Void-Touched Act Bosses
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {([
                    { depth: 5 as const, short: 'T2 Baron' },
                    { depth: 15 as const, short: 'T2 Arachne' },
                    { depth: 25 as const, short: 'T2 Ignis' },
                    { depth: 35 as const, short: 'T2 Purr-dition' },
                    { depth: 45 as const, short: 'T2 Baron Flagship' },
                  ]).map((entry) => {
                    const t2Stage = getEndlessDarkStageConfig(entry.depth);
                    return (
                      <button
                        key={t2Stage.id}
                        type="button"
                        onClick={() => {
                          setShowTools(false);
                          setConfirmReset(false);
                          onDevFightTier2Boss(
                            entry.depth,
                            bossTestAutoKit,
                            bossTestStartPhase
                          );
                        }}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#1D1628] hover:bg-[#2B1F3C] border border-amber-400/50 hover:border-amber-300 text-xs font-semibold text-amber-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {entry.short}{' '}
                        <span className="font-mono-tabular text-amber-300">
                          ({t2Stage.code} · Lv {t2Stage.areaLevel})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 3: Arch-Baroness Nyx Forms I–V */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-indigo-300/90">
                  Arch-Baroness Nyx · Forms I–V
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {([10, 20, 30, 40, 50] as const).map((depth) => {
                    const nyxStage = getEndlessDarkStageConfig(depth);
                    const roman = (['I', 'II', 'III', 'IV', 'V'] as const)[depth / 10 - 1];
                    return (
                      <button
                        key={nyxStage.id}
                        type="button"
                        onClick={() => {
                          setShowTools(false);
                          setConfirmReset(false);
                          onDevFightNyx(depth, bossTestAutoKit, bossTestStartPhase);
                        }}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#17152B] hover:bg-[#231F40] border border-indigo-400/50 hover:border-indigo-300 text-xs font-semibold text-indigo-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Nyx Form {roman}{' '}
                        <span className="font-mono-tabular text-indigo-300">
                          ({nyxStage.code} · Lv {nyxStage.areaLevel})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Dev Bounty & Craft Orb Sandbox */}
            <div className="pt-3 border-t border-[#222B3D] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-rose-300 inline-flex items-center gap-1.5">
                  <BountySealIcon variant="standard" className="w-4 h-4 shrink-0" />
                  <span>Dev Bounty &amp; Craft Orb Sandbox</span>
                </span>
                <span className="font-mono-tabular text-[11px] text-[#9AA5B8]">
                  Active Bounties: {activeBounties.length}/{MAX_ACTIVE_BOUNTIES}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDevSpawnBounty('standard');
                    setShowTools(false);
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#23101B] hover:bg-[#321526] border border-rose-500/60 text-xs font-semibold text-rose-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <BountySealIcon variant="standard" className="w-3.5 h-3.5 shrink-0" />
                  <span>Spawn Standard Bounty</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDevSpawnBounty('double_boss');
                    setShowTools(false);
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1F122B] hover:bg-[#2B193D] border border-purple-400/60 text-xs font-semibold text-purple-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <BountySealIcon variant="double_boss" className="w-3.5 h-3.5 shrink-0" />
                  <span>Spawn Twin-Crown Bounty</span>
                </button>
                <button
                  type="button"
                  onClick={onDevGrantTestOrbs}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#121D2D] hover:bg-[#1B2B42] border border-sky-400/55 text-xs font-semibold text-sky-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <CraftOrbIcon orbId="upgrade_mod" className="w-3.5 h-3.5 shrink-0" />
                  <span>Grant +2 All Craft Orbs</span>
                </button>
              </div>
            </div>

            {/* Dev Extra Hover Info Toggle */}
            <div className="pt-3 border-t border-[#222B3D] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[#CBD5E1]">
                <Bug className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span>
                  <strong className="text-sky-300">Dev Extra Hover Info</strong>
                  <span className="text-[#9AA5B8] ml-1.5">
                    Shows drop weight %, boss chase iLvl ranges, wave counts &amp; internal biome data on map hover
                  </span>
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={devHoverInfo}
                onClick={handleToggleDevHover}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-mono-tabular font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  devHoverInfo
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                    : 'bg-[#182030] border-[#32405B] hover:border-sky-400/60 text-[#9AA5B8]'
                }`}
              >
                {devHoverInfo ? 'ON · Dev Tooltips' : 'OFF (Default)'}
              </button>
            </div>

            {/* Playtest Log Export Row */}
            <div className="pt-3 border-t border-[#222B3D] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#CBD5E1]">
                <span className="font-semibold text-emerald-300">Playtest Log</span>
                <span aria-hidden="true" className="text-[#475569] mx-1.5">·</span>
                <span className="font-mono-tabular text-[#9AA5B8]">
                  {playtestRecordCount} stage{playtestRecordCount === 1 ? '' : 's'} recorded
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={playtestRecordCount === 0}
                  onClick={onExportPlaytestMd}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#182030] hover:bg-[#222D44] disabled:opacity-45 disabled:cursor-not-allowed border border-[#32405B] hover:border-emerald-400 text-xs font-semibold text-[#E2E8F0] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Export Log (.md)</span>
                </button>
                <button
                  type="button"
                  disabled={playtestRecordCount === 0}
                  onClick={onExportPlaytestJson}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#182030] hover:bg-[#222D44] disabled:opacity-45 disabled:cursor-not-allowed border border-[#32405B] hover:border-sky-400 text-xs font-semibold text-[#E2E8F0] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 text-sky-300" />
                  <span>Export JSON</span>
                </button>
                <button
                  type="button"
                  disabled={playtestRecordCount === 0}
                  onClick={onClearPlaytestLog}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#181D29] hover:bg-rose-950/40 disabled:opacity-45 disabled:cursor-not-allowed border border-[#2C3547] hover:border-rose-400/60 text-xs text-[#9AA5B8] hover:text-rose-300 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            </div>
            {/* Live Versioned Cloud Telemetry & Admin Export */}
            <AdminTelemetryPanel
              telemetryEnabled={telemetryEnabled}
              onToggleTelemetry={onToggleTelemetry}
              uploadedSessionCount={uploadedSessionCount}
              lastUploadError={lastUploadError}
            />
          </section>
        )}

        {/* NON-BLOCKING POST-SORTIE DEBRIEF STRIP (replaces blocking summary modal) */}
        {lastSortieDebrief && (() => {
          const { outcome, stage, stats, bountyOutcome, unlockedAct, unlockedEndlessDark, conqueredEndlessDark } = lastSortieDebrief;
          const isVictory = outcome === 'victory';
          const bountyMeta = bountyOutcome ? BOUNTY_VARIANT_LABELS[bountyOutcome.variant] : null;
          const earnedOrbs = bountyOutcome?.cleared
            ? [...bountyOutcome.escrowOrbs, ...bountyOutcome.cacheOrbs]
            : [];
          const totalDrops = bountyOutcome?.cleared
            ? bountyOutcome.escrowItems.length + bountyOutcome.cacheGear.length
            : stageLootCount;

          const headline = isVictory
            ? bountyOutcome && bountyMeta
              ? `${bountyMeta.title} Cleared · Escrow Released`
              : conqueredEndlessDark
                ? 'The Endless Dark Conquered!'
                : unlockedEndlessDark
                  ? 'Act 4 Cleared · The Endless Dark Unlocked!'
                  : unlockedAct
                    ? `Act ${stage.actNumber} Cleared · Act ${unlockedAct} Unlocked!`
                    : `${stage.isEndlessDark ? 'Depth' : 'Stage'} ${stage.code} Cleared`
            : bountyOutcome && bountyMeta
              ? `${bountyMeta.title} Failed · Escrow Forfeited`
              : `Biplane Downed on ${stage.code} · Wave ${stats.waveReached}/${stage.totalWaves}`;

          return (
            <div
              className={`rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-lg shadow-black/35 ${
                isVictory
                  ? bountyOutcome
                    ? 'bg-[#161124] border-purple-400/55'
                    : 'bg-[#0F1B1A] border-emerald-400/50'
                  : 'bg-[#1D1116] border-rose-500/50'
              }`}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs sm:text-sm">
                  {bountyOutcome ? (
                    <BountySealIcon variant={bountyOutcome.variant} className="w-4 h-4 shrink-0" />
                  ) : isVictory ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0" />
                  )}
                  <span
                    className={`font-display font-bold ${
                      isVictory
                        ? bountyOutcome
                          ? 'text-purple-200'
                          : 'text-emerald-200'
                        : 'text-rose-200'
                    }`}
                  >
                    {headline}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#9AA5B8]">
                    {stage.name} · {(stats.durationSec ?? 0).toFixed(1)}s · {stats.kills} kills
                  </span>
                  {totalDrops > 0 && (
                    <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold text-emerald-300">
                      <PackageCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>{totalDrops} drop{totalDrops === 1 ? '' : 's'} kept</span>
                    </span>
                  )}
                  {bountyOutcome?.cleared && bountyOutcome.escrowScrip > 0 && (
                    <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold text-[#FDE047]">
                      <BrassScripIcon size={12} />
                      <span>+{bountyOutcome.escrowScrip.toLocaleString()}</span>
                    </span>
                  )}
                </div>

                {earnedOrbs.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-[#9AA5B8]">Craft Orbs Secured:</span>
                    {earnedOrbs.map((orbId, idx) => {
                      const orbMeta = CRAFT_ORB_META[orbId];
                      return (
                        <span
                          key={`${orbId}-${idx}`}
                          className={`inline-flex items-center gap-1 font-semibold ${orbMeta.textClass}`}
                        >
                          <CraftOrbIcon orbId={orbId} className="w-3.5 h-3.5 shrink-0" />
                          <span>{orbMeta.name}</span>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {(totalDrops > 0 || earnedOrbs.length > 0) && (
                  <button
                    type="button"
                    onClick={onOpenHangar}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1A2232] hover:bg-[#232E44] border border-[#D4A048]/55 text-xs font-semibold text-[#F4EFE6] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Wrench className="w-3.5 h-3.5 text-[#D4A048]" />
                    <span>Hangar</span>
                  </button>
                )}
                {onDismissDebrief && (
                  <button
                    type="button"
                    onClick={onDismissDebrief}
                    aria-label="Dismiss debrief"
                    className="min-h-[34px] px-2 py-1 rounded-lg bg-[#161C29] hover:bg-[#212A3D] border border-[#2C364C] text-xs text-[#9AA5B8] hover:text-[#F4EFE6] transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })()}

        {/* TARGETED FARMING SIGNPOSTING (shown after Boss/Miniboss wall or when visibly behind Act curve) */}
        {farmingRecommendation && (
          <div className="rounded-xl bg-[#151822] border border-[#D4A048]/55 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg shadow-black/35">
            <div className="min-w-0 space-y-0.5 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular font-semibold uppercase tracking-wide text-[#F5B041]">
                <Compass className="w-3.5 h-3.5 shrink-0" />
                <span>Targeted Farm Route · {farmingRecommendation.headline}</span>
              </div>
              <p className="text-xs sm:text-sm text-[#E2E8F0] leading-snug">
                {farmingRecommendation.detail}{' '}
                <strong className={ITEM_ICON_META[farmingRecommendation.recommendedStage.dropBias].colorClass}>
                  {farmingRecommendation.recommendedStage.code}{' '}
                  {farmingRecommendation.recommendedStage.name} (
                  {farmingRecommendation.recommendedStage.dropBiasLabel})
                </strong>{' '}
                is your sharpest farm target (Lv {farmingRecommendation.targetIlvl}).
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const target = farmingRecommendation.recommendedStage;
                  if (!target.isEndlessDark && target.actNumber !== selectedAct) {
                    onSelectAct(target.actNumber);
                  }
                  onSelectStage(target.id);
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ItemTypeIcon
                  type={farmingRecommendation.recommendedStage.dropBias}
                  className="w-3.5 h-3.5"
                  inheritColor
                />
                <span>
                  Select {farmingRecommendation.recommendedStage.code}
                </span>
              </button>
              {onDismissRecommendation && (
                <button
                  type="button"
                  onClick={onDismissRecommendation}
                  className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#1A2130] hover:bg-[#242D40] border border-[#2F3B52] text-xs text-[#9AA5B8] hover:text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Dismiss
                </button>
              )}
            </div>
          </div>
        )}

        {/* REPEATABLE MODULE FARMING TIP (shown after clearing first +Modules stage 1-2) */}
        {!farmingRecommendation && showFarmingTip && act.actNumber === 1 && (
          <div className="rounded-xl bg-[#0F1B28] border border-sky-400/55 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg shadow-black/35">
            <div className="min-w-0 space-y-0.5">
              <div className="text-[11px] font-mono-tabular font-semibold uppercase tracking-wide text-sky-300">
                Flight Tip · Repeat Stages for Targeted Drops
              </div>
              <p className="text-xs sm:text-sm text-[#E2E8F0] leading-snug">
                Need extra modifiers or new projectiles for your attack chain? Repeat cleared stages like{' '}
                <strong className="text-sky-300">1-2 Flak Corridor (+Modules)</strong> or{' '}
                <strong className="text-orange-300">1-1 Cloudline Patrol (+Projectiles)</strong>{' '}
                anytime to farm targeted drops.
              </p>
            </div>
            {onDismissFarmingTip && (
              <button
                type="button"
                onClick={onDismissFarmingTip}
                className="shrink-0 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1A273B] hover:bg-[#243652] border border-sky-400/50 text-xs font-semibold text-sky-200 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Got it
              </button>
            )}
          </div>
        )}

        {/* PROMINENT CLICKABLE ACTIVE BOUNTY BANNER WITH MODIFIERS */}
        {activeBounties.length > 0 && (
          <section
            data-tutorial-target="bounty-banner"
            aria-label="Active Bounty Contracts"
            className="rounded-xl bg-[#180E1C] border border-rose-500/70 shadow-lg shadow-rose-950/35 p-3 sm:px-4 sm:py-3 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono-tabular font-bold uppercase tracking-wider text-rose-200">
                <BountySealIcon
                  variant={activeBounties[0].variant}
                  className="w-4 h-4 shrink-0"
                />
                <span>
                  Active Bounty Contract{activeBounties.length === 1 ? '' : `s (${activeBounties.length})`}
                </span>
                <span aria-hidden="true" className="text-rose-400/50">·</span>
                <span className="font-sans normal-case tracking-normal font-medium text-[#CBD5E1]">
                  Click a contract to jump to its stage on the chart
                </span>
              </div>
              <span className="text-[11px] font-mono-tabular text-amber-200/90">
                2–4 Gear + 0–2 Bonus Craft Orbs · 1 Attempt
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {activeBounties.map((bounty) => {
                const stg = getStageById(bounty.stageId);
                const variantMeta = BOUNTY_VARIANT_LABELS[bounty.variant];
                const mutatorMeta = BOUNTY_MUTATORS[bounty.mutatorId];
                const isSelectedBounty = selectedStage.id === bounty.stageId;
                return (
                  <button
                    key={bounty.id}
                    type="button"
                    onClick={() => {
                      navigateToBountyStage(bounty.stageId);
                      if (showBountyTutorial) onDismissBountyTutorial?.();
                    }}
                    className={`w-full text-left min-h-[52px] px-3 py-2 rounded-lg border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                      isSelectedBounty
                        ? bounty.variant === 'double_boss'
                          ? 'bg-[#251335] border-purple-300 ring-1 ring-purple-300/70'
                          : 'bg-[#291220] border-rose-400 ring-1 ring-rose-400/70'
                        : bounty.variant === 'double_boss'
                          ? 'bg-[#1D1128] border-purple-400/55 hover:border-purple-300 hover:bg-[#241533]'
                          : 'bg-[#21101B] border-rose-500/55 hover:border-rose-400 hover:bg-[#291321]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <BountySealIcon
                          variant={bounty.variant}
                          className="w-4 h-4 shrink-0"
                        />
                        <span className="font-mono-tabular font-bold text-[#FFFBEB]">
                          {stg.code} · {stg.name}
                        </span>
                        {bounty.variant === 'double_boss' && (
                          <span
                            className="font-mono-tabular text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-purple-950/90 border border-purple-400/60 text-purple-200"
                          >
                            2× BOSS
                          </span>
                        )}
                        <span aria-hidden="true" className="text-[#64748B]">·</span>
                        <span
                          className="font-semibold"
                          style={{ color: mutatorMeta.accentHex }}
                        >
                          {mutatorMeta.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#DCE4F0] leading-snug">
                        {mutatorMeta.shortRule}
                        <span className="text-rose-200/80 ml-1.5">
                          ({variantMeta.badge})
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-rose-200 whitespace-nowrap">
                      <span>Locate</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* ILLUSTRATED VERTICAL-DESCENT MAP WITH MERGED LAUNCH BAR & HOVER DROP POOLS */}
        <section aria-label="Campaign Descent Map">
          <DescentMapCanvas
            highestUnlockedAct={highestUnlockedAct}
            clearedStageIds={clearedStageIds}
            selectedAct={act.actNumber}
            selectedStage={selectedStage}
            activeBounties={activeBounties}
            equippedWeapon={equippedWeapon}
            castPlan={castPlan}
            defenseProfile={defenseProfile}
            showFarmingTip={showFarmingTip}
            devHoverInfo={devHoverInfo}
            focusStageRequest={focusStageRequest}
            onSelectAct={onSelectAct}
            onSelectStage={onSelectStage}
            onLaunchStage={onLaunchStage}
          />
        </section>
      </div>

      {/* BOUNTY SPOTLIGHT TUTORIAL (First Bounty Free) */}
      <SpotlightTutorialOverlay
        active={showBountyTutorial && activeBounties.length > 0 && !showTools}
        targetSelector='[data-tutorial-target="bounty-banner"]'
        stepLabel="Endless Dark · Bounty Contracts"
        title="Your First Bounty Is Free!"
        body="A complimentary Bounty Warrant has been stamped onto your chart. Click this banner anytime to jump straight to an active Bounty and inspect its stage modifier."
        detailNote="Bounties lock your loadout and hold drops in Escrow for one high-stakes attempt — clearing awards 2–4 gear items (including exclusive Sky Warden odds) plus 0–2 bonus Craft Orbs that never consume gear loot slots."
        ctaLabel="Locate Bounty"
        onCta={() => {
          if (activeBounties[0]) {
            navigateToBountyStage(activeBounties[0].stageId);
          }
          onDismissBountyTutorial?.();
        }}
        onSkip={() => onDismissBountyTutorial?.()}
        accent="rose"
        zIndexClass="z-40"
      />
    </div>
  );
}
