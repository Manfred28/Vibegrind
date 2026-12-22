import { SchematicRewardNote } from './hangar/SchematicChip';
import { getSchematicsForTier } from '../game/schematics';
import { MODULE_BLUEPRINTS } from '../game/catalog';
import { CaseFileDebriefNote } from './CaseFileDebriefNote';
import type { CaseFileId } from '../game/caseFiles';
import { StrongboxExtrasNote, WritStampNote } from './WritStampNote';
import type { ForgeNoteId } from '../game/types';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  PackageCheck,
  Settings,
  ShieldAlert,
  Wrench,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  BOUNTY_MUTATORS,
  BOUNTY_VARIANT_LABELS,
  getContractIssuer,
  getContractSealTooltip,
  getContractVariantLabel,
} from '../game/bounties';
import { summarizeVoidDecay } from '../game/chainCompiler';
import { CRAFT_ORB_META } from '../game/craftOrbs';
import type { SortieDebriefBanner } from '../hooks/useWinghoundEngine';
import {
  getActConfig,
  getEndlessDarkStratum,
  getStageById,
  StageConfig,
} from '../game/campaign';
import {
  formatEternalLightStageId,
  getEternalLightCrownMeta,
  getHighestUnlockedLightStage,
} from '../game/eternalLight';
import type { FarmingRecommendation } from '../game/farmingAdvisor';
import { FACTIONS } from '../game/factions';
import { getSortieFlightLogStamp } from '../game/radioChatter';
import { BIOME_BACKGROUND_URLS, getEndlessDarkBackdropUrl } from '../game/sprites';
import {
  BountyContract,
  BountyVariant,
  CastPlan,
  CompiledDefenseProfile,
  EternalLightCrown,
  EternalLightProgressState,
  MawProgressState,
  SortieMode,
  VisualSettings,
  WeaponItem,
} from '../game/types';
import { BountySealIcon } from './BountySealIcon';
import { FactionCrest, FactionIssuerBadge } from './FactionCrest';
import { BrassScripIcon } from './BrassScripIcon';
import { EternalLightSpirePanel } from './campaign/EternalLightSpirePanel';
import { CraftOrbIcon } from './CraftOrbIcon';
import { DescentMapCanvas } from './DescentMapCanvas';
import { AbyssalShardIcon } from './AbyssalShardIcon';
import { ITEM_ICON_META, ItemTypeIcon } from './ItemTypeIcon';
import { isDevSandboxEnabled } from '../game/version';
import { SettingsModal } from './SettingsModal';
import { SolarSealIcon } from './SolarSealIcon';
import { useSettings } from '../contexts/SettingsContext';
import { STORAGE_KEYS } from '../game/persistence/storageKeys';
import {
  BOUNTY_SPOTLIGHT_COPY,
  STAGE_ONE_COMBAT_COPY,
} from '../game/tutorialCopy';
import { SpotlightTutorialOverlay } from './SpotlightTutorialOverlay';

const DEV_HOVER_STORAGE_KEY = STORAGE_KEYS.DEV_HOVER_INFO;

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
  maxActiveBounties?: number;
  finalMawUnlocked?: boolean;
  mawProgress?: MawProgressState;
  unseenMawUnlockCount?: number;
  onOpenFinalMaw?: () => void;
  eternalLightUnlocked?: boolean;
  eternalLightProgress?: EternalLightProgressState;
  onSelectEternalLightCrown?: (crown: EternalLightCrown) => void;
  onSelectAct: (actNumber: number) => void;
  onSelectStage: (stageId: string) => void;
  onLaunchStage: (stage: StageConfig) => void;
  onOpenHangar: () => void;
  onReturnTitle: () => void;
  onResetCampaign: () => void;
  onDevJumpAct: (targetAct: number) => void;
  onDevJumpDark: (depth: number) => void;
  onDevUnlockFinalMaw?: () => void;
  onDevUnlockEternalLight?: () => void;
  onDevGrantAllRelicsAndSeals?: () => void;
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
  onDevFightCharybdis?: (
    depth: 5 | 10 | 15 | 25 | 35,
    useBenchmarkKit: boolean,
    startPhase: 1 | 2 | 3
  ) => void;
  onDevFightSolarius?: (
    aspect: 1 | 2,
    crown: 1 | 3 | 5,
    useBenchmarkKit: boolean,
    startPhase: 1 | 2 | 3
  ) => void;
  onDevSpawnBounty: (variant: BountyVariant) => void;
  onDevGrantWrit?: () => void;
  onDevAddStanding?: () => void;
  onDevUnlockAllSchematics?: () => void;
  /** Dev (Phase 5): post a Case File step (file + part). */
  onDevJumpCaseStep?: (fileId: CaseFileId, stepIndex: number) => void;
  /** Dev (Phase 5): close the four issuer files + Rook's arc (capstone testing). */
  onDevCompleteCaseFiles?: () => void;
  /** Dev (Phase 5): launch the accepted Case File contract straight at its finale wave. */
  onDevServeCaseFinale?: () => void;
  /** Warrant Board header entry (progressive disclosure: null until a writ or contract was held). */
  warrantBoardEntry?: { sealedWrits: number; pendingWrits: number; onOpen: () => void } | null;
  onDevGrantTestOrbs: () => void;
  onDevGrantForgeNote?: (id: ForgeNoteId) => void;
  forgeNotesRecovered?: readonly ForgeNoteId[];
  onDevGrantForgeKit?: () => void;
  onDevGrantMythicKit: () => void;
  onResetTutorials?: () => void;
  showBountyTutorial?: boolean;
  onDismissBountyTutorial?: () => void;
  playtestRecordCount: number;
  uploadedSessionCount: number;
  lastUploadError?: string | null;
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
  /** Emphasize the debrief Hangar button after first-ever 1-1 clear. */
  emphasizeDebriefHangar?: boolean;
  // Sortie Mode & Visibility Tip
  sortieMode: SortieMode;
  showBulletVisibilityTip?: boolean;
  onDismissBulletVisibilityTip?: () => void;
  onChangeSortieMode: (mode: SortieMode) => void;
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
  maxActiveBounties,
  finalMawUnlocked = false,
  mawProgress,
  unseenMawUnlockCount = 0,
  onOpenFinalMaw,
  eternalLightUnlocked = false,
  eternalLightProgress,
  onSelectEternalLightCrown,
  onSelectAct,
  onSelectStage,
  onLaunchStage,
  onOpenHangar,
  onReturnTitle,
  onResetCampaign,
  onDevJumpAct,
  onDevJumpDark,
  onDevUnlockFinalMaw,
  onDevUnlockEternalLight,
  onDevGrantAllRelicsAndSeals,
  onDevFightBoss,
  onDevFightTier2Boss,
  onDevFightNyx,
  onDevFightCharybdis,
  onDevFightSolarius,
  onDevSpawnBounty,
  onDevGrantWrit,
  onDevAddStanding,
  onDevUnlockAllSchematics,
  onDevJumpCaseStep,
  onDevCompleteCaseFiles,
  onDevServeCaseFinale,
  warrantBoardEntry = null,
  onDevGrantTestOrbs,
  onDevGrantForgeNote,
  forgeNotesRecovered,
  onDevGrantForgeKit,
  onDevGrantMythicKit,
  onResetTutorials,
  showBountyTutorial = false,
  onDismissBountyTutorial,
  playtestRecordCount,
  uploadedSessionCount,
  lastUploadError = null,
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
  emphasizeDebriefHangar = false,
  sortieMode,
  showBulletVisibilityTip = false,
  onDismissBulletVisibilityTip,
  onChangeSortieMode,
}: CampaignMapProps) {
  const {
    saved: { playerGuidanceEnabled, showExtraDetails },
  } = useSettings();
  const [showSettings, setShowSettings] = useState(false);
  const devSandboxEnabled = isDevSandboxEnabled();
  const [devHoverInfoPref, setDevHoverInfo] = useState<boolean>(loadDevHoverPreference);
  const devHoverInfo = devSandboxEnabled && devHoverInfoPref;
  const [dismissedHighDecayTip, setDismissedHighDecayTip] = useState(false);
  const [focusStageRequest, setFocusStageRequest] = useState<{
    stageId: string;
    nonce: number;
  } | null>(null);
  const voidDecay = summarizeVoidDecay(castPlan.slotCalibrationLag);
  const showHighDecayTip =
    playerGuidanceEnabled &&
    voidDecay.totalDecayPct >= 50 &&
    !dismissedHighDecayTip;

  const navigateToBountyStage = (stageId: string) => {
    const stageCfg = getStageById(stageId);
    // Maw contracts are served from the Final Maw console (Phase 4).
    if (stageCfg.isFinalMaw) {
      onOpenFinalMaw?.();
      return;
    }
    if (!stageCfg.isEndlessDark && !stageCfg.isEternalLight) {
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
  const isEternalLightSelected = Boolean(
    selectedStageRaw.isEternalLight && eternalLightUnlocked && eternalLightProgress
  );
  const selectedStage = isEternalLightSelected
    ? selectedStageRaw
    : selectedStageRaw.isEndlessDark
      ? selectedStageRaw
      : selectedStageRaw.actNumber === act.actNumber
        ? selectedStageRaw
        : act.stages[0];

  const isEndlessSelected = Boolean(selectedStage.isEndlessDark);
  const darkStratum =
    isEndlessSelected && selectedStage.endlessDepth
      ? getEndlessDarkStratum(selectedStage.endlessDepth)
      : null;
  const lightCrownMeta = isEternalLightSelected
    ? getEternalLightCrownMeta(
        selectedStage.lightCrown ?? eternalLightProgress?.selectedCrown ?? 1
      )
    : null;
  const activeBiomeId = selectedStage.biomeId;

  const isVoidBiome = activeBiomeId === 'endless_dark';
  const isCelestialBiome = activeBiomeId === 'eternal_light';
  const isCavernAct = activeBiomeId === 'cinder_caverns';
  const isVolcanicAct = activeBiomeId === 'molten_core';
  const isSanctumAct = activeBiomeId === 'ashen_sanctum';
  const accentText = isCelestialBiome
    ? 'text-[#FCE8B2]'
    : isVoidBiome
      ? 'text-indigo-300'
      : isCavernAct
        ? 'text-purple-300'
        : isVolcanicAct
          ? 'text-orange-300'
          : isSanctumAct
            ? 'text-rose-300'
            : 'text-[#F5B041]';

  const handleToggleEternalLightRealm = () => {
    if (!eternalLightProgress) return;
    if (isEternalLightSelected) {
      onSelectStage('dark-50');
      return;
    }
    const crown = eternalLightProgress.selectedCrown;
    const highestOpen = Math.max(
      1,
      getHighestUnlockedLightStage(eternalLightProgress, crown)
    );
    onSelectStage(formatEternalLightStageId(highestOpen, crown));
  };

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

  return (
    <div
      className="relative w-full h-full flex flex-col overflow-hidden bg-[#090E1A] text-[#F4EFE6] select-none"
    >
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

      <div className="relative z-10 flex-1 min-h-0 flex flex-col">
        {/* TOP NAVIGATION HEADER (FULL-WIDTH, SIMPLIFIED) */}
        <header className="shrink-0 px-4 sm:px-6 py-2.5 border-b border-[#222B3C] bg-[#0B101D]/94 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onReturnTitle}
              aria-label="Back to Title Screen"
              className="wh-btn-steel flex items-center justify-center w-10 h-10 rounded-lg text-[#E2E8F0] hover:text-[#FFF8E7] cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="font-display text-lg sm:text-xl font-bold text-[#F4EFE6] leading-tight truncate">
              {isEternalLightSelected && lightCrownMeta
                ? `The Eternal Light · Crown ${lightCrownMeta.roman}`
                : isEndlessSelected && darkStratum
                  ? `The Endless Dark · Stratum ${darkStratum.roman}`
                  : act.name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              title="Brass Scrip — spend at the Gilded Baron Bazaar"
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#16120D]/90 border border-[#D4A048]/55 shadow-[inset_0_1px_0_rgba(255,232,163,0.16)] flex items-center gap-1.5 text-xs sm:text-sm font-mono-tabular font-semibold text-[#FDE047] whitespace-nowrap"
            >
              <BrassScripIcon size={15} />
              <span>{brassScrip.toLocaleString()}</span>
            </div>

            {finalMawUnlocked && onOpenFinalMaw && (
              <button
                type="button"
                onClick={onOpenFinalMaw}
                title="Open The Final Maw Descent Console"
                className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-display font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-md shadow-black/40 ${
                  unseenMawUnlockCount > 0
                    ? 'bg-[#0F2730]/95 hover:bg-[#163945] border-[#F5C563] text-[#FFF8E7]'
                    : 'bg-[#0C212A]/95 hover:bg-[#133240] border-teal-400/70 hover:border-teal-300 text-teal-100'
                }`}
              >
                <AbyssalShardIcon className="w-4 h-4 shrink-0" />
                <span>Final Maw</span>
                <span className="font-mono-tabular text-[11px] font-bold text-[#F5C563]">
                  {(mawProgress?.abyssalShards ?? 0).toLocaleString()}
                </span>
                {unseenMawUnlockCount > 0 && (
                  <span className="font-mono-tabular text-[11px] font-bold text-[#FDE047]">
                    · {unseenMawUnlockCount} New
                  </span>
                )}
              </button>
            )}

            {eternalLightUnlocked && eternalLightProgress && (
              <button
                type="button"
                onClick={handleToggleEternalLightRealm}
                title="Switch to The Eternal Light Radiant Spire"
                className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-display font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-md shadow-black/40 ${
                  isEternalLightSelected
                    ? 'bg-gradient-to-b from-[#3A2B13] to-[#23190B] border-[#FFF2C2] text-[#FFFDF5] ring-1 ring-[#F6D57A]/70'
                    : 'bg-[#211A0E]/95 hover:bg-[#2F2413] border-[#F6D57A]/70 hover:border-[#FFF2C2] text-[#FCE8B2]'
                }`}
              >
                <SolarSealIcon size={15} />
                <span>Eternal Light</span>
                <span className="font-mono-tabular text-[11px] font-bold text-[#FFF2C2]">
                  {eternalLightProgress.solarSeals.toLocaleString()}
                </span>
              </button>
            )}

            {warrantBoardEntry && (
              <button
                type="button"
                data-tutorial-target="warrant-board-button"
                aria-label="Warrant Board"
                onClick={warrantBoardEntry.onOpen}
                title="Open the Warrant Board: unseal writs, pick contracts, check issuer Standing"
                className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-display font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-md shadow-black/40 ${
                  warrantBoardEntry.sealedWrits + warrantBoardEntry.pendingWrits > 0
                    ? 'bg-[#2A1016]/95 hover:bg-[#3A1520] border-[#F5C563] text-[#FFF1E6]'
                    : 'bg-[#1D0F14]/95 hover:bg-[#2A141B] border-rose-400/60 text-rose-100'
                }`}
              >
                <BountySealIcon variant="standard" className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline">Warrant Board</span>
                <span className="xl:hidden">Writs</span>
                {warrantBoardEntry.sealedWrits + warrantBoardEntry.pendingWrits > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-[#F5C563]/20 border border-[#F5C563]/60 text-[11px] font-mono-tabular font-bold text-[#FDE68A]">
                    {warrantBoardEntry.sealedWrits + warrantBoardEntry.pendingWrits}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenHangar}
              className="wh-btn-brass min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-display font-bold tracking-wide flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-4 h-4 text-[#231405]" />
              <span>Hangar</span>
              {totalUnstashedCargo > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#1F1306]/25 border border-[#3B2309]/40 text-[11px] font-mono-tabular font-bold text-[#1A1005]">
                  {totalUnstashedCargo}
                </span>
              )}
            </button>

            {voidDecay.decayedSlotCount > 0 && (
              <button
                type="button"
                onClick={onOpenHangar}
                title={`${voidDecay.decayedSlotCount} equipped module${voidDecay.decayedSlotCount === 1 ? '' : 's'} suffering Void-Decay (-${voidDecay.totalDecayPct}% total) — click to inspect in Hangar`}
                className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-[#2B0E47]/95 hover:bg-[#3A145E] border border-purple-400 text-xs font-mono-tabular font-bold text-purple-100 flex items-center gap-1.5 shadow-[0_0_12px_rgba(168,85,247,0.45)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
                <span>Decay -{voidDecay.totalDecayPct}%</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowSettings(true)}
              aria-haspopup="dialog"
              aria-expanded={showSettings}
              title="Settings"
              className={`wh-btn-steel min-h-[40px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                devHoverInfo ? 'border-[#D4A048]/80 text-[#FDE68A]' : ''
              }`}
            >
              <Settings className="w-4 h-4 text-[#E5B85C]" />
              <span className="hidden sm:inline">Settings</span>
              {devHoverInfo && (
                <span className="font-mono-tabular text-[10px] text-sky-300">
                  · Dev
                </span>
              )}
            </button>
          </div>
        </header>

        {/* COMPACT OPTIONAL STRIPS (POST-SORTIE / GUIDANCE / ACTIVE BOUNTIES) */}
        {(lastSortieDebrief ||
          showHighDecayTip ||
          (playerGuidanceEnabled && (farmingRecommendation || (showFarmingTip && act.actNumber === 1))) ||
          activeBounties.length > 0) && (
          <div className="shrink-0 bg-[#0B101C]/95 border-b border-[#222B3C] px-4 sm:px-6 py-2 flex flex-col gap-2">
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
              ? `${bountyMeta.title} Cleared · Strongbox Opened`
              : conqueredEndlessDark
                ? 'The Endless Dark Conquered!'
                : unlockedEndlessDark
                  ? 'Act 4 Cleared · The Endless Dark Unlocked!'
                  : unlockedAct
                    ? `Act ${stage.actNumber} Cleared · Act ${unlockedAct} Unlocked!`
                    : `${stage.isEndlessDark ? 'Depth' : 'Stage'} ${stage.code} Cleared`
            : bountyOutcome && bountyMeta
              ? bountyOutcome.contractPreserved
                ? `${bountyMeta.title} Failed · ${bountyOutcome.attemptsRemaining ?? 1} Retry Left (Strongbox Forfeited)`
                : `${bountyMeta.title} Failed · Strongbox Forfeited`
              : `Biplane Downed on ${stage.code} · Wave ${stats.waveReached}/${stage.totalWaves}`;

          return (
            <div
              className={`rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-lg shadow-black/35 ${
                isVictory
                  ? bountyOutcome
                    ? 'bg-[#161124] border-purple-400/55'
                    : 'bg-[#0F1B1A] border-emerald-400/50'
                  : bountyOutcome?.contractPreserved
                    ? 'bg-[#1D1510] border-amber-400/60'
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
                  <span className="text-xs text-[#9AA5B8]">
                    {stage.name} · <span className="font-mono-tabular">{(stats.durationSec ?? 0).toFixed(1)}s</span> ·{' '}
                    <span className="font-mono-tabular">{stats.kills}</span> kills
                  </span>
                  {totalDrops > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300">
                      <PackageCheck className="w-3.5 h-3.5 shrink-0" />
                      <span><span className="font-mono-tabular">{totalDrops}</span> drop{totalDrops === 1 ? '' : 's'} kept</span>
                    </span>
                  )}
                  {bountyOutcome?.cleared && bountyOutcome.escrowScrip > 0 && (
                    <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold text-[#FDE047]">
                      <BrassScripIcon size={12} />
                      <span>+{bountyOutcome.escrowScrip.toLocaleString()}</span>
                    </span>
                  )}
                </div>

                <div className="text-xs text-[#C8B99D]/90 leading-snug">
                  {getSortieFlightLogStamp({
                    outcome,
                    isBossStage: stage.isBossStage,
                    bountyCleared: Boolean(bountyOutcome?.cleared),
                    bountyFactionId: bountyOutcome
                      ? getContractIssuer(bountyOutcome).factionId
                      : undefined,
                    bountyMarkName: bountyOutcome?.markName,
                    hullRemainingRatio: stats.hullRemainingRatio,
                  })}
                </div>

                {bountyOutcome?.issuerLine && (() => {
                  const issuer = getContractIssuer(bountyOutcome);
                  return (
                    <div className="flex items-start gap-1.5 text-xs leading-snug">
                      <span
                        className="w-4 h-4 mt-px shrink-0 rounded-[3px] overflow-hidden border"
                        style={{ borderColor: `${issuer.accentHex}99` }}
                      >
                        <FactionCrest crestId={FACTIONS[issuer.factionId].crestId} />
                      </span>
                      <span className="text-[#E9DFCB]">
                        <span className="font-semibold" style={{ color: issuer.accentHex }}>
                          {issuer.issuerName}:
                        </span>{' '}
                        &ldquo;{bountyOutcome.issuerLine}&rdquo;
                      </span>
                    </div>
                  );
                })()}

                {bountyOutcome?.caseFile && <CaseFileDebriefNote caseFile={bountyOutcome.caseFile} />}

                {bountyOutcome?.cleared && typeof bountyOutcome.standingGain === 'number' && bountyOutcome.standingGain > 0 && (() => {
                  const issuer = getContractIssuer(bountyOutcome);
                  return (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="text-emerald-200">
                        <span className="font-mono-tabular">+{bountyOutcome.standingGain}</span> Standing · {FACTIONS[issuer.factionId].name} (<span className="font-mono-tabular">{bountyOutcome.standingAfter}</span>)
                      </span>
                      {bountyOutcome.rankUp && (
                        <span className="px-1.5 py-0.5 rounded bg-[#F5C563]/15 border border-[#F5C563]/60 text-[11px] text-[#FDE68A] font-bold uppercase tracking-wide">
                          Rank <span className="font-mono-tabular">{bountyOutcome.rankUp.rank}</span> reached
                        </span>
                      )}
                    </div>
                  );
                })()}
                {bountyOutcome?.rankUp?.line && (
                  <div className="text-xs leading-snug text-[#FDE68A]">
                    &ldquo;{bountyOutcome.rankUp.line}&rdquo;
                  </div>
                )}
                {bountyOutcome && (bountyOutcome.strongboxShards || bountyOutcome.strongboxSeals) ? (
                  <div className="text-xs leading-snug">
                    <StrongboxExtrasNote outcome={bountyOutcome} />
                  </div>
                ) : null}
                {bountyOutcome?.schematicReward && (
                  <div className="text-xs leading-snug">
                    <SchematicRewardNote outcome={bountyOutcome} />
                  </div>
                )}
                {isVictory &&
                  stage.isEndlessDark &&
                  stage.endlessDepth !== undefined &&
                  getSchematicsForTier(stage.endlessDepth).length > 0 && (
                    <div className="text-xs leading-snug text-sky-100">
                      New schematics at the Drafting Table:{' '}
                      {getSchematicsForTier(stage.endlessDepth)
                        .map((sd) => MODULE_BLUEPRINTS[sd.archetypeId]?.name ?? sd.archetypeId)
                        .join(', ')}
                      .
                    </div>
                  )}
                {stats.writStamp && stats.writStamp.rolled > 0 && (
                  <WritStampNote stamp={stats.writStamp} compact />
                )}
                {bountyOutcome?.slighted && (
                  <div className="text-xs leading-snug text-[#C8B99D]">
                    <span className="font-semibold" style={{ color: FACTIONS[bountyOutcome.slighted.factionId].accentHex }}>
                      {FACTIONS[bountyOutcome.slighted.factionId].issuerName}:
                    </span>{' '}
                    &ldquo;{bountyOutcome.slighted.line}&rdquo;
                  </div>
                )}

                {earnedOrbs.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-[#9AA5B8]">Forge Tools Secured:</span>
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
                {emphasizeDebriefHangar &&
                  (lastSortieDebrief.firstStageOneClear ||
                    lastSortieDebrief.stage.id === 'act1-1') && (
                    <div className="text-xs font-semibold text-[#FDE047]">
                      {STAGE_ONE_COMBAT_COPY.debriefHangarHint}
                    </div>
                  )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {(totalDrops > 0 ||
                  earnedOrbs.length > 0 ||
                  emphasizeDebriefHangar) && (
                  <button
                    type="button"
                    data-testid={
                      emphasizeDebriefHangar
                        ? 'debrief-hangar-emphasized'
                        : 'debrief-hangar-button'
                    }
                    onClick={onOpenHangar}
                    className={`wh-btn-brass min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      emphasizeDebriefHangar
                        ? 'ring-2 ring-[#FDE047] shadow-[0_0_16px_rgba(245,176,65,0.65)] animate-pulse'
                        : ''
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5 text-[#231405]" />
                    <span>Hangar</span>
                  </button>
                )}
                {onDismissDebrief && (
                  <button
                    type="button"
                    onClick={onDismissDebrief}
                    aria-label="Dismiss debrief"
                    className="wh-btn-steel min-h-[34px] px-2 py-1 rounded-lg text-xs text-[#9AA5B8] hover:text-[#F4EFE6] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })()}

        {/* HIGH VOID-DECAY FLIGHT TIP (50%+ total decay, gated by unified Player Guidance toggle) */}
        {showHighDecayTip && (
          <div className="rounded-xl bg-[#1D0B30]/95 border border-purple-400/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg shadow-purple-950/50">
            <div className="min-w-0 space-y-0.5 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular font-bold uppercase tracking-wide text-fuchsia-300">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Flight Tip · High Void-Decay (-{voidDecay.totalDecayPct}% Total across{' '}
                  {voidDecay.decayedSlotCount}{' '}
                  {voidDecay.decayedSlotCount === 1 ? 'Module' : 'Modules'})
                </span>
              </div>
              <p className="text-xs sm:text-sm text-purple-100 leading-snug">
                Support modules lagging behind your weapon, projectile, or stage level are losing power to Void-Decay.
                Open the <strong className="text-fuchsia-200">Hangar</strong> to swap in higher-iLvl drops or upgrade
                favorite modules in the <strong className="text-purple-200">Forge</strong> with Temper Flux.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenHangar}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 border border-fuchsia-300/75 text-xs font-bold text-white flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-md"
              >
                <Wrench className="w-3.5 h-3.5 shrink-0" />
                <span>Open Hangar</span>
              </button>
              <button
                type="button"
                onClick={() => setDismissedHighDecayTip(true)}
                className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#2A1344] hover:bg-[#3A1C5C] border border-purple-400/50 text-xs font-semibold text-purple-200 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Got it
              </button>
            </div>
          </div>
        )}

        {/* TARGETED FARMING SIGNPOSTING (gated by unified Player Guidance toggle) */}
        {playerGuidanceEnabled && farmingRecommendation && (
          <div className="rounded-xl bg-[#151822] border border-[#D4A048]/55 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg shadow-black/35">
            <div className="min-w-0 space-y-0.5 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular font-semibold uppercase tracking-wide text-[#F5B041]">
                <Compass className="w-3.5 h-3.5 shrink-0" />
                <span>Suggested Sortie · {farmingRecommendation.headline}</span>
              </div>
              <p className="text-xs sm:text-sm text-[#E2E8F0] leading-snug">
                {farmingRecommendation.detail}{' '}
                <strong className={ITEM_ICON_META[farmingRecommendation.recommendedStage.dropBias].colorClass}>
                  {farmingRecommendation.recommendedStage.code}{' '}
                  {farmingRecommendation.recommendedStage.name} (
                  {farmingRecommendation.recommendedStage.dropBiasLabel})
                </strong>{' '}
                is a strong sortie for upgrades.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const target = farmingRecommendation.recommendedStage;
                  if (
                    !target.isEndlessDark &&
                    !target.isEternalLight &&
                    target.actNumber !== selectedAct
                  ) {
                    onSelectAct(target.actNumber);
                  }
                  onSelectStage(target.id);
                }}
                className="wh-btn-brass min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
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
                  className="wh-btn-steel min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs text-[#CBD5E1] hover:text-[#F4EFE6] cursor-pointer whitespace-nowrap"
                >
                  Dismiss
                </button>
              )}
            </div>
          </div>
        )}

        {/* REPEATABLE MODULE FARMING TIP (gated by unified Player Guidance toggle) */}
        {playerGuidanceEnabled && !farmingRecommendation && showFarmingTip && act.actNumber === 1 && (
          <div className="rounded-xl bg-[#0F1B28] border border-sky-400/55 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg shadow-black/35">
            <div className="min-w-0 space-y-0.5">
              <div className="text-[11px] font-mono-tabular font-semibold uppercase tracking-wide text-sky-300">
                Flight Tip · Re-fly Stages for Gear
              </div>
              <p className="text-xs sm:text-sm text-[#E2E8F0] leading-snug">
                Need extra modifiers or new projectiles for your firing chain? Re-fly cleared stages like{' '}
                <strong className="text-sky-300">1-2 Flak Corridor (+Modules)</strong> or{' '}
                <strong className="text-orange-300">1-1 Cloudline Patrol (+Projectiles)</strong>{' '}
                anytime to haul in fresh drops.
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

        {/* SLIM ACTIVE BOUNTY NAVIGATION RIBBON */}
        {activeBounties.length > 0 && (
          <section
            data-tutorial-target="bounty-banner"
            aria-label="Active Bounty Contracts"
            className="flex flex-wrap items-center gap-2 py-0.5"
          >
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-rose-200/90 shrink-0">
              <BountySealIcon
                variant={activeBounties[0].variant}
                className="w-3.5 h-3.5 shrink-0"
              />
              <span>Bounties</span>
            </span>

            <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
              {activeBounties.map((bounty) => {
                const stg = getStageById(bounty.stageId);
                const variantMeta = getContractVariantLabel(bounty);
                const mutatorMeta = BOUNTY_MUTATORS[bounty.mutatorId];
                const isSelectedBounty = selectedStage.id === bounty.stageId;
                const maxTries = 1 + (mawProgress?.upgrades.bounty_second_wind ?? 0);
                const triesLeft = Math.max(1, maxTries - Math.max(0, bounty.failedAttempts ?? 0));
                const issuer = getContractIssuer(bounty);
                const tooltipText = `${stg.code} ${stg.name} · ${getContractSealTooltip(bounty)} · ${mutatorMeta.name}: ${mutatorMeta.shortRule} (${variantMeta.badge} · ${triesLeft}/${maxTries} ${maxTries === 1 ? 'try' : 'tries'} · Keep loot on clear)`;
                return (
                  <button
                    key={bounty.id}
                    type="button"
                    title={tooltipText}
                    onClick={() => {
                      navigateToBountyStage(bounty.stageId);
                      if (showBountyTutorial) onDismissBountyTutorial?.();
                    }}
                    className={`inline-flex items-center gap-1.5 min-h-[30px] px-2.5 py-1 rounded-md border text-xs transition-colors cursor-pointer whitespace-nowrap ${
                      isSelectedBounty
                        ? bounty.variant === 'double_boss'
                          ? 'bg-[#251335] border-purple-300 text-[#FFFBEB]'
                          : 'bg-[#291220] border-rose-400 text-[#FFFBEB]'
                        : bounty.variant === 'double_boss'
                          ? 'bg-[#1A1024]/95 border-purple-400/50 hover:border-purple-300 text-[#E9D5FF]'
                          : 'bg-[#1D0F18]/95 border-rose-500/50 hover:border-rose-300 text-[#FFE4E6]'
                    }`}
                  >
                    <BountySealIcon
                      variant={bounty.variant}
                      className="w-3.5 h-3.5 shrink-0"
                    />
                    <span className="font-mono-tabular font-bold text-[#FFFBEB]">
                      {stg.code}
                    </span>
                    <span aria-hidden="true" className="text-white/30">·</span>
                    <FactionIssuerBadge
                      compact
                      crestId={FACTIONS[issuer.factionId].crestId}
                      issuerName={issuer.issuerName}
                      accentHex={issuer.accentHex}
                      markName={bounty.markName}
                    />
                    <span aria-hidden="true" className="text-white/30">·</span>
                    <span
                      className="font-semibold"
                      style={{ color: mutatorMeta.accentHex }}
                    >
                      {mutatorMeta.name}
                    </span>
                    {bounty.variant !== 'standard' && (
                      <>
                        <span aria-hidden="true" className="text-white/30">·</span>
                        <span
                          className="font-mono-tabular text-[10.5px] font-semibold"
                          style={{ color: variantMeta.accentHex }}
                        >
                          {variantMeta.badge}
                        </span>
                      </>
                    )}
                    {maxTries > 1 && (
                      <span className="font-mono-tabular text-[10.5px] text-amber-200/90">
                        ({triesLeft}/{maxTries})
                      </span>
                    )}
                    <ArrowRight className="w-3 h-3 text-rose-200/80 shrink-0" />
                  </button>
                );
              })}
            </div>
          </section>
        )}
          </div>
        )}

        {/* FULL-SCREEN ILLUSTRATED MAP: ETERNAL LIGHT RADIANT SPIRE OR CAMPAIGN/ENDLESS DARK DESCENT */}
        <section
          className="flex-1 min-h-0 flex flex-col relative"
          aria-label={
            isEternalLightSelected
              ? 'The Eternal Light Radiant Spire Map'
              : 'Campaign Descent Map'
          }
        >
          {isEternalLightSelected && eternalLightProgress ? (
            <EternalLightSpirePanel
              lightProgress={eternalLightProgress}
              solarSignets={mawProgress?.solarSignets ?? 0}
              unseenMawUnlockCount={unseenMawUnlockCount}
              selectedStage={selectedStage}
              equippedWeapon={equippedWeapon}
              castPlan={castPlan}
              defenseProfile={defenseProfile}
              devHoverInfo={devHoverInfo}
              finalMawUnlocked={finalMawUnlocked}
              onSelectCrown={(crown) => onSelectEternalLightCrown?.(crown)}
              onSelectStage={onSelectStage}
              onLaunchStage={onLaunchStage}
              onReturnToCampaignChart={() => onSelectStage('dark-50')}
              onOpenFinalMaw={onOpenFinalMaw}
              activeBounties={activeBounties}
              maxAttempts={1 + (mawProgress?.upgrades.bounty_second_wind ?? 0)}
            />
          ) : (
            <DescentMapCanvas
              highestUnlockedAct={highestUnlockedAct}
              clearedStageIds={clearedStageIds}
              selectedAct={act.actNumber}
              selectedStage={selectedStage}
              activeBounties={activeBounties}
              equippedWeapon={equippedWeapon}
              castPlan={castPlan}
              defenseProfile={defenseProfile}
              showFarmingTip={playerGuidanceEnabled && showFarmingTip}
              devHoverInfo={devHoverInfo}
              showExtraDetails={showExtraDetails}
              focusStageRequest={focusStageRequest}
              finalMawUnlocked={finalMawUnlocked}
              mawProgress={mawProgress}
              onOpenFinalMaw={onOpenFinalMaw}
              onSelectAct={onSelectAct}
              onSelectStage={onSelectStage}
              onLaunchStage={onLaunchStage}
            />
          )}
        </section>
      </div>

      {/* SETTINGS & DEV SANDBOX MODAL */}
      {showSettings && (
        <SettingsModal
          onClose={() => setShowSettings(false)}
          sortieMode={sortieMode}
          showBulletVisibilityTip={showBulletVisibilityTip}
          onDismissBulletVisibilityTip={onDismissBulletVisibilityTip}
          onChangeSortieMode={onChangeSortieMode}
          onResetCampaign={onResetCampaign}
          onResetTutorials={onResetTutorials}
          activeBounties={activeBounties}
          maxActiveBounties={maxActiveBounties}
          devHoverInfo={devHoverInfo}
          onToggleDevHoverInfo={handleToggleDevHover}
          onDevJumpAct={onDevJumpAct}
          onDevJumpDark={onDevJumpDark}
          onDevUnlockFinalMaw={onDevUnlockFinalMaw}
          onDevUnlockEternalLight={onDevUnlockEternalLight}
          onDevGrantAllRelicsAndSeals={onDevGrantAllRelicsAndSeals}
          onDevFightBoss={onDevFightBoss}
          onDevFightTier2Boss={onDevFightTier2Boss}
          onDevFightNyx={onDevFightNyx}
          onDevFightCharybdis={onDevFightCharybdis}
          onDevFightSolarius={onDevFightSolarius}
          onDevSpawnBounty={onDevSpawnBounty}
          onDevGrantWrit={onDevGrantWrit}
          onDevAddStanding={onDevAddStanding}
          onDevUnlockAllSchematics={onDevUnlockAllSchematics}
          onDevJumpCaseStep={onDevJumpCaseStep}
          onDevCompleteCaseFiles={onDevCompleteCaseFiles}
          onDevServeCaseFinale={onDevServeCaseFinale}
          onDevGrantTestOrbs={onDevGrantTestOrbs}
          onDevGrantForgeNote={onDevGrantForgeNote}
          forgeNotesRecovered={forgeNotesRecovered}
          onDevGrantForgeKit={onDevGrantForgeKit}
          onDevGrantMythicKit={onDevGrantMythicKit}
          playtestRecordCount={playtestRecordCount}
          uploadedSessionCount={uploadedSessionCount}
          lastUploadError={lastUploadError}
          onExportPlaytestMd={onExportPlaytestMd}
          onExportPlaytestJson={onExportPlaytestJson}
          onClearPlaytestLog={onClearPlaytestLog}
        />
      )}

      {/* BOUNTY SPOTLIGHT TUTORIAL: first writ → Warrant Board; first contract → chart ribbon */}
      {warrantBoardEntry && warrantBoardEntry.sealedWrits + warrantBoardEntry.pendingWrits > 0 && activeBounties.length === 0 ? (
        <SpotlightTutorialOverlay
          active={showBountyTutorial && !showSettings}
          targetSelector='[data-tutorial-target="warrant-board-button"]'
          stepLabel={BOUNTY_SPOTLIGHT_COPY.warrantBoardWrit.stepLabel}
          title={BOUNTY_SPOTLIGHT_COPY.warrantBoardWrit.title}
          body={BOUNTY_SPOTLIGHT_COPY.warrantBoardWrit.body}
          detailNote={BOUNTY_SPOTLIGHT_COPY.warrantBoardWrit.detailNote}
          ctaLabel={BOUNTY_SPOTLIGHT_COPY.warrantBoardWrit.ctaLabel}
          onCta={() => {
            warrantBoardEntry.onOpen();
          }}
          onSkip={() => onDismissBountyTutorial?.()}
          accent="rose"
          zIndexClass="z-30"
        />
      ) : (
        <SpotlightTutorialOverlay
          active={showBountyTutorial && activeBounties.length > 0 && !showSettings}
          targetSelector='[data-tutorial-target="bounty-banner"]'
          stepLabel={BOUNTY_SPOTLIGHT_COPY.activeChartBounty.stepLabel}
          title={BOUNTY_SPOTLIGHT_COPY.activeChartBounty.title}
          body={BOUNTY_SPOTLIGHT_COPY.activeChartBounty.body}
          detailNote={BOUNTY_SPOTLIGHT_COPY.activeChartBounty.detailNote}
          ctaLabel={BOUNTY_SPOTLIGHT_COPY.activeChartBounty.ctaLabel}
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
      )}
    </div>
  );
}
