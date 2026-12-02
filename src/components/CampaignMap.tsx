import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Download,
  Info,
  Lock,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useState } from 'react';
import {
  getActConfig,
  getStageById,
  isStageUnlocked,
  StageConfig,
} from '../game/campaign';
import { BIOME_BACKGROUND_URLS } from '../game/sprites';
import {
  CastPlan,
  CompiledDefenseProfile,
  RARITY_META,
  WeaponItem,
} from '../game/types';
import { ItemLevelBadge } from './ItemLevelBadge';
import { ITEM_ICON_META, ItemTypeIcon } from './ItemTypeIcon';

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
  onSelectAct: (actNumber: number) => void;
  onSelectStage: (stageId: string) => void;
  onLaunchStage: (stage: StageConfig) => void;
  onOpenHangar: () => void;
  onReturnTitle: () => void;
  onResetCampaign: () => void;
  onDevJumpAct: (targetAct: number) => void;
  playtestRecordCount: number;
  onExportPlaytestMd: () => void;
  onExportPlaytestJson: () => void;
  onClearPlaytestLog: () => void;
  showFarmingTip?: boolean;
  onDismissFarmingTip?: () => void;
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
  onSelectAct,
  onSelectStage,
  onLaunchStage,
  onOpenHangar,
  onReturnTitle,
  onResetCampaign,
  onDevJumpAct,
  playtestRecordCount,
  onExportPlaytestMd,
  onExportPlaytestJson,
  onClearPlaytestLog,
  showFarmingTip = false,
  onDismissFarmingTip,
}: CampaignMapProps) {
  const [showTools, setShowTools] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [hoveredBiasStageId, setHoveredBiasStageId] = useState<string | null>(null);

  const act = getActConfig(selectedAct);
  const selectedStageRaw = getStageById(selectedStageId);
  const selectedStage =
    selectedStageRaw.actNumber === act.actNumber
      ? selectedStageRaw
      : act.stages[0];

  const selectedUnlocked = isStageUnlocked(
    selectedStage,
    highestUnlockedAct,
    clearedStageIds
  );
  const selectedCleared = clearedStageIds.includes(selectedStage.id);

  // Show unlocked acts plus the next locked Act as a visible goal (min 4 unique Campaign Acts shown)
  const visibleActCount = Math.max(4, highestUnlockedAct + 1);
  const visibleActs = Array.from({ length: visibleActCount }, (_, idx) => idx + 1);

  const isCavernAct = act.biomeId === 'cinder_caverns';
  const isVolcanicAct = act.biomeId === 'molten_core';
  const isSanctumAct = act.biomeId === 'ashen_sanctum';
  const accentText = isCavernAct
    ? 'text-purple-300'
    : isVolcanicAct
      ? 'text-orange-300'
      : isSanctumAct
        ? 'text-rose-300'
        : 'text-[#F5B041]';
  const accentBorder = isCavernAct
    ? 'border-purple-400/60'
    : isVolcanicAct
      ? 'border-orange-400/60'
      : isSanctumAct
        ? 'border-red-500/65'
        : 'border-[#D4A048]/60';
  const accentSoftBg = isCavernAct
    ? 'bg-purple-950/25'
    : isVolcanicAct
      ? 'bg-orange-950/25'
      : isSanctumAct
        ? 'bg-red-950/30'
        : 'bg-amber-950/20';

  const weaponMeta = RARITY_META[equippedWeapon.rarity];
  const totalUnstashedCargo = cargoCount + defenseCargoCount;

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
      {/* Subtle painted Act biome backdrop under a deep WCAG-safe scrim */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <img
          src={BIOME_BACKGROUND_URLS[act.biomeId]}
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover opacity-22 scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#090E1A]/80 via-[#090E1A]/82 to-[#090E1A]/94" />
      </div>

      {/* Subtle biome atmospheric top wash */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background: isCavernAct
            ? 'radial-gradient(ellipse at 50% -10%, rgba(168, 85, 247, 0.16), transparent 58%), radial-gradient(ellipse at 85% 95%, rgba(56, 189, 248, 0.08), transparent 48%)'
            : isVolcanicAct
              ? 'radial-gradient(ellipse at 50% -10%, rgba(249, 115, 22, 0.18), transparent 58%), radial-gradient(ellipse at 85% 95%, rgba(220, 38, 38, 0.1), transparent 48%)'
              : isSanctumAct
                ? 'radial-gradient(ellipse at 50% -10%, rgba(220, 38, 38, 0.2), transparent 58%), radial-gradient(ellipse at 85% 95%, rgba(217, 119, 6, 0.1), transparent 48%)'
                : 'radial-gradient(ellipse at 50% -10%, rgba(212, 160, 72, 0.15), transparent 58%), radial-gradient(ellipse at 85% 95%, rgba(225, 29, 72, 0.07), transparent 48%)',
        }}
      />

      <div className="relative z-10 max-w-[1160px] mx-auto px-4 sm:px-8 py-5 sm:py-7 flex flex-col gap-5">
        {/* TOP NAVIGATION HEADER */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#222B3C]">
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
              <div className="flex items-center gap-2 text-[11px] font-mono-tabular text-[#9AA5B8]">
                <span>Campaign Chart</span>
                <span aria-hidden="true">·</span>
                <span>{totalClears} Clears</span>
                <span aria-hidden="true">·</span>
                <span>{totalKills.toLocaleString()} Hostiles Downed</span>
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F4EFE6] leading-tight">
                {act.name}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
                showTools
                  ? 'bg-[#1D2536] border-sky-400/70 text-sky-300'
                  : 'bg-[#131924] border-[#2A3448] hover:border-[#475569] text-[#CBD5E1]'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Dev / Reset</span>
            </button>
          </div>
        </header>

        {/* DEVTOOL ACT SKIPPER, PLAYTEST LOG & CAMPAIGN RESET DRAWER */}
        {showTools && (
          <section className="rounded-xl bg-[#111723] border border-sky-500/40 p-4 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Dev Act Skipper · Loads a calibrated B-Tier Build for the chosen Act</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {[1, 2, 3, 4, 5].map((actNum) => {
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
                </div>
              </div>

              <div className="flex items-center gap-2.5 lg:border-l lg:border-[#242F44] lg:pl-4 shrink-0">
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
          </section>
        )}

        {/* ACT TABS ROW */}
        <nav
          aria-label="Campaign Acts"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2">
            {visibleActs.map((actNum) => {
              const cfg = getActConfig(actNum);
              const unlocked = actNum <= highestUnlockedAct;
              const isSelected = actNum === act.actNumber;
              const actStagesCleared = cfg.stages.filter((s) =>
                clearedStageIds.includes(s.id)
              ).length;
              const isCavernTab = cfg.biomeId === 'cinder_caverns';
              const isVolcanicTab = cfg.biomeId === 'molten_core';
              const isSanctumTab = cfg.biomeId === 'ashen_sanctum';

              return (
                <button
                  key={actNum}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectAct(actNum)}
                  className={`min-h-[44px] px-4 py-2 rounded-lg border text-left transition-colors flex items-center gap-2.5 ${
                    !unlocked
                      ? 'bg-[#0E131E] border-[#1F2736] text-[#64748B] cursor-not-allowed'
                      : isSelected
                        ? isCavernTab
                          ? 'bg-purple-950/45 border-purple-400 text-[#F4EFE6] cursor-pointer'
                          : isVolcanicTab
                            ? 'bg-orange-950/45 border-orange-400 text-[#F4EFE6] cursor-pointer'
                            : isSanctumTab
                              ? 'bg-red-950/50 border-red-400 text-[#F4EFE6] cursor-pointer'
                              : 'bg-amber-950/35 border-[#F5B041] text-[#F4EFE6] cursor-pointer'
                        : 'bg-[#131924] border-[#283246] hover:border-[#475569] text-[#CBD5E1] cursor-pointer'
                  }`}
                >
                  {!unlocked && <Lock className="w-3.5 h-3.5 text-[#64748B] shrink-0" />}
                  <div>
                    <div className="text-xs font-semibold leading-tight flex items-center gap-1.5">
                      <span>Act {actNum}</span>
                      <span className="font-mono-tabular text-[11px] opacity-80">
                        Lv {cfg.minAreaLevel}–{cfg.maxAreaLevel}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#9AA5B8] leading-tight mt-0.5">
                      {isCavernTab
                        ? 'Cinder Caverns'
                        : isVolcanicTab
                          ? 'The Molten Core'
                          : isSanctumTab
                            ? 'The Ashen Sanctum'
                            : 'Twilight Airspace'}
                      {unlocked && (
                        <span className="font-mono-tabular"> · {actStagesCleared}/4</span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="text-xs font-mono-tabular text-[#9AA5B8]">
            <span>{act.themeLabel}</span>
            <span aria-hidden="true"> · </span>
            <span className={accentText}>
              Area Levels {act.minAreaLevel}–{act.maxAreaLevel}
            </span>
          </div>
        </nav>

        {/* REPEATABLE MODULE FARMING TIP (shown after clearing first +Modules stage 1-2) */}
        {showFarmingTip && act.actNumber === 1 && (
          <div className="rounded-xl bg-[#0F1B28] border border-sky-400/55 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg shadow-black/35">
            <div className="min-w-0 space-y-0.5">
              <div className="text-[11px] font-mono-tabular font-semibold uppercase tracking-wide text-sky-300">
                Flight Tip · Repeat Stages for Targeted Drops
              </div>
              <p className="text-xs sm:text-sm text-[#E2E8F0] leading-snug">
                Need extra modifiers or new projectiles for your attack chain? Repeat cleared stages like{' '}
                <strong className="text-sky-300">1-2 Flak Corridor (+Modules)</strong> or{' '}
                <strong className="text-orange-300">1-1 Cloudline Patrol (+Attack Mods)</strong>{' '}
                anytime to farm heavily weighted drops.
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

        {/* 4-STAGE FLIGHT ROUTE (X-1 -> X-2 -> X-3 -> X-4 BOSS) */}
        <section aria-label="Act Stages">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {act.stages.map((stage, idx) => {
              const unlocked = isStageUnlocked(
                stage,
                highestUnlockedAct,
                clearedStageIds
              );
              const cleared = clearedStageIds.includes(stage.id);
              const isSelected = stage.id === selectedStage.id;
              const showingBiasTooltip = hoveredBiasStageId === stage.id;
              const highlightFarmingNode =
                showFarmingTip && stage.id === 'act1-2';

              return (
                <div key={stage.id} className="relative flex items-stretch">
                  <button
                    type="button"
                    onClick={() => onSelectStage(stage.id)}
                    className={`w-full text-left rounded-xl border p-4 transition-colors flex flex-col justify-between gap-3 cursor-pointer ${
                      highlightFarmingNode
                        ? 'bg-sky-950/35 border-sky-400 ring-2 ring-sky-400/50'
                        : isSelected
                          ? `${accentSoftBg} ${accentBorder} ring-1 ${
                              isCavernAct
                                ? 'ring-purple-400/35'
                                : isVolcanicAct
                                  ? 'ring-orange-400/35'
                                  : isSanctumAct
                                    ? 'ring-red-400/40'
                                    : 'ring-[#F5B041]/35'
                            }`
                          : unlocked
                            ? 'bg-[#131926] border-[#263044] hover:border-[#4B5A76]'
                            : 'bg-[#0E131D]/90 border-[#1E2534] opacity-70 hover:opacity-90'
                    }`}
                  >
                    {/* Stage Top Row: Code + Explicit Status */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-xs font-bold text-[#9AA5B8]">
                        STAGE {stage.code}
                      </span>

                      <span
                        className={`flex items-center gap-1 text-[11px] font-semibold ${
                          cleared
                            ? 'text-emerald-300'
                            : unlocked
                              ? accentText
                              : 'text-[#64748B]'
                        }`}
                      >
                        {cleared ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Cleared</span>
                          </>
                        ) : unlocked ? (
                          <>
                            <Play className="w-3 h-3 fill-current" />
                            <span>Ready</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3 h-3" />
                            <span>Locked</span>
                          </>
                        )}
                      </span>
                    </div>

                    {/* Stage Name & Emphasized Mob / Finale */}
                    <div>
                      <h2 className="font-display text-base font-bold text-[#F4EFE6] leading-snug">
                        {stage.name}
                      </h2>
                      <p className="text-xs text-[#9AA5B8] mt-1 leading-snug">
                        {stage.isBossStage
                          ? `3 intense waves · Boss: ${stage.finaleName}`
                          : `Focus: ${stage.emphasisLabel} · Miniboss`}
                      </p>
                    </div>

                    {/* Bottom Row: Soft Drop Bias Icon + Hover Info */}
                    <div className="pt-2.5 border-t border-[#222B3D] flex items-center justify-between gap-2 text-xs">
                      <div
                        className="relative flex items-center gap-1.5"
                        onMouseEnter={() => setHoveredBiasStageId(stage.id)}
                        onMouseLeave={() => setHoveredBiasStageId(null)}
                      >
                        <ItemTypeIcon
                          type={stage.dropBias}
                          className="w-3.5 h-3.5"
                        />
                        <span
                          className={`font-semibold ${ITEM_ICON_META[stage.dropBias].colorClass}`}
                        >
                          {stage.dropBiasLabel}
                        </span>
                        <Info className="w-3 h-3 text-[#64748B]" />

                        {showingBiasTooltip && (
                          <div className="pointer-events-none absolute left-0 bottom-full mb-2 w-[230px] z-30 rounded-lg bg-[#0B101B] border border-[#3B4863] px-3 py-2 text-[11px] text-[#E2E8F0] shadow-xl shadow-black/75 leading-snug">
                            {stage.dropBiasDetail}
                          </div>
                        )}
                      </div>

                      <span className="font-mono-tabular text-[11px] text-[#9AA5B8] shrink-0">
                        {stage.totalWaves}W · Lv {stage.areaLevel}
                      </span>
                    </div>
                  </button>

                  {idx < 3 && (
                    <ChevronRight
                      aria-hidden="true"
                      className="hidden lg:block w-4 h-4 text-[#475569] self-center -mr-2.5 ml-0.5 shrink-0"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* SELECTED STAGE BRIEFING + LAUNCH PANEL */}
        <section className="rounded-xl bg-[#121825] border border-[#283348] p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-8 space-y-3">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className={`font-mono-tabular text-xs font-bold ${accentText}`}>
                STAGE {selectedStage.code}
              </span>
              <h3 className="font-display text-xl font-bold text-[#F4EFE6]">
                {selectedStage.name}
              </h3>
              <span className="text-xs font-mono-tabular text-[#9AA5B8]">
                Area Lv {selectedStage.areaLevel}
              </span>
              {selectedCleared && (
                <span className="text-xs font-semibold text-emerald-300">
                  · Cleared (Repeatable for Drops)
                </span>
              )}
            </div>

            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              {selectedStage.subtitle}. Face{' '}
              <span className="text-[#F4EFE6] font-medium">
                {selectedStage.preFinaleWaves}{' '}
                {selectedStage.isBossStage ? 'intense combat waves' : 'combat waves'}
              </span>{' '}
              followed by{' '}
              <span className={selectedStage.isBossStage ? 'text-rose-300 font-semibold' : `${accentText} font-semibold`}>
                {selectedStage.finaleName}
              </span>{' '}
              ({Math.round(selectedStage.finalePlusOneChance * 100)}% chance for iLvl{' '}
              {selectedStage.finaleChaseBonusMax >= 2
                ? `${selectedStage.areaLevel + 1}–${selectedStage.areaLevel + 2}`
                : selectedStage.areaLevel + 1}{' '}
              chase modules/cubes; weapons capped at Lv {selectedStage.areaLevel}).
            </p>

            {/* Explicit Drop Bias & Loot Banking Rule Line */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#9AA5B8]">
              <span className="flex items-center gap-1.5">
                <ItemTypeIcon
                  type={selectedStage.dropBias}
                  className="w-3.5 h-3.5"
                />
                <span className="text-[#E2E8F0]">{selectedStage.dropBiasDetail}</span>
              </span>
              <span className="text-emerald-300/90">
                Drops are kept immediately and can be equipped mid-stage.
              </span>
            </div>
          </div>

          {/* Right: Current Loadout Snapshot + Launch CTA */}
          <div className="lg:col-span-4 flex flex-col gap-3 lg:border-l lg:border-[#242E42] lg:pl-5">
            <div className="text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#9AA5B8] inline-flex items-center gap-1.5">
                  <ItemTypeIcon type="weapon" className="w-3.5 h-3.5" />
                  <span>Equipped</span>
                </span>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={`font-semibold truncate ${weaponMeta.textClass}`}>
                    {equippedWeapon.name}
                  </span>
                  <ItemLevelBadge level={equippedWeapon.itemLevel} size="xs" />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 font-mono-tabular text-[#CBD5E1]">
                <span className="text-[#9AA5B8] font-sans inline-flex items-center gap-1.5">
                  <ItemTypeIcon type="defense" className="w-3.5 h-3.5" />
                  <span>Airframe</span>
                </span>
                <span>
                  {defenseProfile.maxHull} HP
                  {defenseProfile.maxShield > 0 ? ` · ${defenseProfile.maxShield} ES` : ''} ·{' '}
                  {castPlan.blocks.length} blk
                </span>
              </div>
            </div>

            {selectedUnlocked ? (
              <button
                type="button"
                onClick={() => onLaunchStage(selectedStage)}
                title={`${selectedCleared ? 'Repeat' : 'Launch'} Stage ${selectedStage.code} · Bonus: ${selectedStage.dropBiasLabel}`}
                className={`min-h-[48px] w-full px-5 py-3 rounded-lg font-semibold text-sm tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-lg shadow-black/35 ${
                  isCavernAct
                    ? 'bg-purple-400 hover:bg-purple-300 text-[#0B111E]'
                    : isVolcanicAct
                      ? 'bg-orange-400 hover:bg-orange-300 text-[#0B111E]'
                      : isSanctumAct
                        ? 'bg-rose-400 hover:bg-rose-300 text-[#0B111E]'
                        : 'bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E]'
                }`}
              >
                {selectedCleared ? (
                  <RotateCcw className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
                <span>
                  {selectedCleared ? `Repeat ${selectedStage.code}` : `Launch Stage ${selectedStage.code}`}
                </span>
                <span className="ml-0.5 pl-2 border-l border-[#0B111E]/25 inline-flex items-center gap-0.5 text-xs font-mono-tabular font-bold">
                  <span>+</span>
                  <ItemTypeIcon
                    type={selectedStage.dropBias}
                    className="w-3.5 h-3.5"
                    inheritColor
                  />
                </span>
              </button>
            ) : (
              <div className="min-h-[48px] w-full px-4 py-3 rounded-lg bg-[#0F141F] border border-[#242D3E] text-xs text-[#9AA5B8] flex items-center justify-center gap-2 text-center">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Clear the previous stage to unlock {selectedStage.code}</span>
              </div>
            )}
          </div>
        </section>

        {/* ACT UNLOCKS STRIP */}
        <section className="rounded-xl bg-[#0F1420] border border-[#212A3B] px-4 py-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
            <span className={`text-xs font-semibold ${accentText}`}>
              {act.unlocks.headline}
            </span>
            <span className="text-[11px] font-mono-tabular text-[#64748B]">
              Act {act.actNumber} Drop Pool
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <div className="flex items-start gap-1.5">
              <ItemTypeIcon type="projectile" className="w-3.5 h-3.5 mt-0.5" />
              <div>
                <span className="text-[#9AA5B8]">Projectiles: </span>
                <span className="text-[#E2E8F0]">
                  {act.unlocks.projectiles.length > 0
                    ? act.unlocks.projectiles.join(', ')
                    : 'All unlocked'}
                </span>
              </div>
            </div>
            <div className="flex items-start gap-1.5">
              <ItemTypeIcon type="trigger" className="w-3.5 h-3.5 mt-0.5" />
              <div>
                <span className="text-[#9AA5B8]">Triggers: </span>
                <span className="text-sky-300">
                  {act.unlocks.triggers.length > 0
                    ? act.unlocks.triggers.join(', ')
                    : 'All unlocked'}
                </span>
              </div>
            </div>
            <div className="flex items-start gap-1.5">
              <ItemTypeIcon type="modifier" className="w-3.5 h-3.5 mt-0.5" />
              <div>
                <span className="text-[#9AA5B8]">Modifiers: </span>
                <span className="text-emerald-300">
                  {act.unlocks.modifiers.length > 0
                    ? act.unlocks.modifiers.join(', ')
                    : 'All unlocked'}
                </span>
              </div>
            </div>
            <div className="flex items-start gap-1.5">
              <ItemTypeIcon type="multicast" className="w-3.5 h-3.5 mt-0.5" />
              <div>
                <span className="text-[#9AA5B8]">Multicast: </span>
                <span className="text-amber-300">
                  {act.unlocks.multicasts.length > 0
                    ? act.unlocks.multicasts.join(', ')
                    : 'Locked (unlocks Act 2)'}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-2 pt-2 border-t border-[#1D2536] text-xs">
            <span className="text-[#9AA5B8]">Rare Wave Events: </span>
            <span className={act.actNumber <= 1 ? 'text-[#9AA5B8]' : 'text-amber-300'}>
              {act.actNumber <= 1
                ? 'Disabled in Act 1 (unlocks progressively from Act 2)'
                : act.unlocks.waveEvents.length > 0
                  ? `+${act.unlocks.waveEvents.join(', ')}`
                  : 'All 5 Rare Events Active'}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
