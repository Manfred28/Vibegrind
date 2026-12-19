import { CASE_FILE_ORDER, CASE_FILES, type CaseFileId } from '../game/caseFiles';
import { FORGE_NOTE_META, FORGE_NOTE_ORDER } from '../game/forgeNotes';
import type { ForgeNoteId } from '../game/types';
import {
  Bug,
  Compass,
  Crosshair,
  Download,
  Music,
  Radio,
  RotateCcw,
  Settings,
  Sliders,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { MAX_ACTIVE_BOUNTIES } from '../game/bounties';
import {
  EXPERIMENTAL_UNLOCK_TIERS,
  getActConfig,
  getEndlessDarkStageConfig,
  getStageConfig,
} from '../game/campaign';
import {
  EXPERIMENTAL_MODULE_ARCHETYPES,
  MODULE_BLUEPRINTS,
} from '../game/catalog';
import {
  getEternalLightAreaLevel,
  getEternalLightCrownMeta,
} from '../game/eternalLight';
import { getMawAreaLevel } from '../game/mawUpgrades';
import { useSettings } from '../contexts/SettingsContext';
import {
  BountyContract,
  BountyVariant,
  SortieMode,
} from '../game/types';
import { VERSION_COMPACT } from '../game/version';
import { AdminTelemetryPanel } from './AdminTelemetryPanel';
import { BountySealIcon } from './BountySealIcon';
import { CraftOrbIcon } from './CraftOrbIcon';
import { HANGAR_ASSETS } from './hangar/hangarAssets';
import { SolarSealIcon } from './SolarSealIcon';
import { VisualClarityControls } from './VisualClarityControls';

export interface SettingsModalProps {
  onClose: () => void;
  // Sortie Mode & Visibility Tip
  sortieMode: SortieMode;
  showBulletVisibilityTip?: boolean;
  onDismissBulletVisibilityTip?: () => void;
  onChangeSortieMode: (mode: SortieMode) => void;
  // Campaign & Tutorials
  onResetCampaign: () => void;
  onResetTutorials?: () => void;
  // Dev & Sandbox Tools
  activeBounties: BountyContract[];
  maxActiveBounties?: number;
  devHoverInfo: boolean;
  onToggleDevHoverInfo: () => void;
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
  /** Dev: a pending writ whose offers are all of `variant`. */
  onDevSpawnBounty: (variant: BountyVariant) => void;
  onDevGrantWrit?: () => void;
  onDevAddStanding?: () => void;
  /** Dev (Phase 5): post a Case File step (file + part). */
  onDevJumpCaseStep?: (fileId: CaseFileId, stepIndex: number) => void;
  /** Dev (Phase 5): close the four issuer files + Rook's arc (capstone testing). */
  onDevCompleteCaseFiles?: () => void;
  /** Dev (Phase 5): launch the accepted Case File contract straight at its finale wave. */
  onDevServeCaseFinale?: () => void;
  onDevGrantTestOrbs: () => void;
  /** Dev: recover one of Buster's Forge Notes (normally granted by Case Files). */
  onDevGrantForgeNote?: (id: ForgeNoteId) => void;
  forgeNotesRecovered?: readonly ForgeNoteId[];
  /** Dev: donor/target gear + tools + Scrip for testing Graft, Infusion and Masterwork. */
  onDevGrantForgeKit?: () => void;
  onDevGrantExperimentalKit: () => void;
  onDevGrantMythicKit?: () => void;
  // Playtest Log & Telemetry
  playtestRecordCount: number;
  uploadedSessionCount: number;
  lastUploadError?: string | null;
  onExportPlaytestMd: () => void;
  onExportPlaytestJson: () => void;
  onClearPlaytestLog: () => void;
}

export function SettingsModal({
  onClose,
  sortieMode,
  showBulletVisibilityTip = false,
  onDismissBulletVisibilityTip,
  onChangeSortieMode,
  onResetCampaign,
  onResetTutorials,
  activeBounties,
  maxActiveBounties = MAX_ACTIVE_BOUNTIES,
  devHoverInfo,
  onToggleDevHoverInfo,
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
  onDevJumpCaseStep,
  onDevCompleteCaseFiles,
  onDevServeCaseFinale,
  onDevGrantForgeNote,
  forgeNotesRecovered = [],
  onDevGrantForgeKit,
  onDevGrantTestOrbs,
  onDevGrantExperimentalKit,
  onDevGrantMythicKit,
  playtestRecordCount,
  uploadedSessionCount,
  lastUploadError = null,
  onExportPlaytestMd,
  onExportPlaytestJson,
  onClearPlaytestLog,
}: SettingsModalProps) {
  const {
    saved,
    visualSettings,
    toggleMute: onToggleMute,
    toggleMusicMute: onToggleMusicMute,
    toggleAutoAim: onToggleAutoAim,
    toggleRadioChatter: onToggleRadioChatter,
    toggleExtraDetails: onToggleExtraDetails,
    togglePlayerGuidance: onTogglePlayerGuidance,
    toggleProjectileOutlines: onToggleProjectileOutlines,
    changePlayerOpacity: onChangePlayerOpacity,
    toggleExperimentalOrdnance: onToggleExperimentalOrdnance,
    toggleExperimentalMythics: onToggleExperimentalMythics,
    toggleTelemetry: onToggleTelemetry,
  } = useSettings();
  const {
    muted,
    musicMuted,
    autoAimEnabled,
    radioChatterEnabled,
    showExtraDetails,
    playerGuidanceEnabled,
    experimentalOrdnance,
    experimentalMythics,
    telemetryEnabled,
  } = saved;
  const [activeTab, setActiveTab] = useState<'flight' | 'dev'>('flight');
  const [confirmReset, setConfirmReset] = useState(false);
  const [tutorialsResetNotice, setTutorialsResetNotice] = useState(false);
  const [experimentalGrantNotice, setExperimentalGrantNotice] = useState(false);
  const [mythicGrantNotice, setMythicGrantNotice] = useState(false);
  const [relicsGrantNotice, setRelicsGrantNotice] = useState(false);
  const [bossTestAutoKit, setBossTestAutoKit] = useState(true);
  const [bossTestStartPhase, setBossTestStartPhase] = useState<1 | 2 | 3>(1);
  const [clipboardBgFailed, setClipboardBgFailed] = useState(false);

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

  const handleResetClick = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setConfirmReset(false);
    onClose();
    onResetCampaign();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#06080E] p-0 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Winghound Settings"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full h-full flex flex-col rounded-none bg-[#130F0C] border-0 overflow-hidden"
      >
        {/* Vintage painted cockpit clipboard backdrop under high-contrast scrim */}
        {!clipboardBgFailed && (
          <img
            src={HANGAR_ASSETS.cockpitClipboard}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setClipboardBgFailed(true)}
            className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-26"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#1A1510]/86 via-[#131110]/88 to-[#0E111A]/94"
        />

        {/* TOP HEADER */}
        <header className="relative z-10 shrink-0 px-4 sm:px-6 py-3.5 border-b-2 border-[#7E5B2B]/50 bg-gradient-to-b from-[#231B12]/90 to-[#17120D]/90 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#2D2113] border border-[#D4A048]/60 flex items-center justify-center shrink-0">
              <Settings className="w-5 h-5 text-[#F5C563]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#FAF2E2] leading-tight">
                Settings &amp; Flight Log
              </h2>
              <div className="text-[11px] font-mono-tabular text-[#B8A485]">
                Audio · Visual Clarity · Controls · Dev Sandbox · {VERSION_COMPACT}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Tab Switch */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0D0A08] border border-[#6E5027]/65">
              <button
                type="button"
                onClick={() => setActiveTab('flight')}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'flight'
                    ? 'bg-gradient-to-b from-[#F2CA74] to-[#C28D33] text-[#160E05] shadow'
                    : 'text-[#CFC2AC] hover:text-[#FAF2E2]'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Flight &amp; Audio</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('dev')}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'dev'
                    ? 'bg-gradient-to-b from-[#7DD3FC] to-[#0284C7] text-[#071522] shadow'
                    : 'text-[#CFC2AC] hover:text-sky-200'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Dev &amp; Sandbox</span>
                {devHoverInfo && (
                  <span
                    className={`font-mono-tabular text-[10px] ${
                      activeTab === 'dev' ? 'text-[#071522]/80' : 'text-sky-300'
                    }`}
                  >
                    · ON
                  </span>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Settings"
              className="wh-btn-steel w-10 h-10 rounded-lg inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* BODY */}
        <div className="relative z-10 flex-1 overflow-y-auto hangar-scroll px-4 sm:px-6 py-4 sm:py-5 space-y-5">
          {activeTab === 'flight' ? (
            <>
              {/* AUDIO & COMMS */}
              <section className="rounded-xl bg-[#16120E]/92 border border-[#7E5B2B]/45 p-4 space-y-3.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-[#FAF2E2] pb-2 border-b border-[#5B4326]/45">
                  Audio &amp; Cockpit Radio
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Sound Effects */}
                  <div className="rounded-lg bg-[#0E1016]/90 border border-[#322B24] p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F4EFE6] flex items-center gap-1.5">
                        {muted ? (
                          <VolumeX className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5 text-[#F5C563] shrink-0" />
                        )}
                        <span>Sound Effects</span>
                      </div>
                      <div className="text-[11px] text-[#9E9484] mt-0.5">
                        Guns, flak &amp; hits (M)
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={!muted}
                      onClick={onToggleMute}
                      className={`min-h-[32px] px-3 py-1 rounded-md border text-xs font-mono-tabular font-bold transition-colors cursor-pointer shrink-0 ${
                        !muted
                          ? 'bg-emerald-500/20 border-emerald-400/80 text-emerald-200'
                          : 'bg-[#181B24] border-[#393F50] text-[#9AA5B8]'
                      }`}
                    >
                      {!muted ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  {/* Biome Music */}
                  <div className="rounded-lg bg-[#0E1016]/90 border border-[#322B24] p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F4EFE6] flex items-center gap-1.5">
                        <Music className="w-3.5 h-3.5 text-[#F5C563] shrink-0" />
                        <span>Biome Music</span>
                      </div>
                      <div className="text-[11px] text-[#9E9484] mt-0.5">
                        Adaptive 1930s score
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={!musicMuted}
                      onClick={onToggleMusicMute}
                      className={`min-h-[32px] px-3 py-1 rounded-md border text-xs font-mono-tabular font-bold transition-colors cursor-pointer shrink-0 ${
                        !musicMuted
                          ? 'bg-emerald-500/20 border-emerald-400/80 text-emerald-200'
                          : 'bg-[#181B24] border-[#393F50] text-[#9AA5B8]'
                      }`}
                    >
                      {!musicMuted ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  {/* Radio Chatter */}
                  <div className="rounded-lg bg-[#0E1016]/90 border border-[#322B24] p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F4EFE6] flex items-center gap-1.5">
                        <Radio className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                        <span>Radio Chatter</span>
                      </div>
                      <div className="text-[11px] text-[#9E9484] mt-0.5">
                        Boss banter &amp; realm briefings
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={radioChatterEnabled}
                      onClick={onToggleRadioChatter}
                      className={`min-h-[32px] px-3 py-1 rounded-md border text-xs font-mono-tabular font-bold transition-colors cursor-pointer shrink-0 ${
                        radioChatterEnabled
                          ? 'bg-emerald-500/20 border-emerald-400/80 text-emerald-200'
                          : 'bg-[#181B24] border-[#393F50] text-[#9AA5B8]'
                      }`}
                    >
                      {radioChatterEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>
              </section>

              {/* FLIGHT CONTROLS & SORTIE RULES */}
              <section className="rounded-xl bg-[#16120E]/92 border border-[#7E5B2B]/45 p-4 space-y-4">
                <h3 className="font-display text-sm sm:text-base font-bold text-[#FAF2E2] pb-2 border-b border-[#5B4326]/45">
                  Flight Controls &amp; Visual Clarity
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Auto-Aim & Mid-Stage Rule */}
                  <div className="space-y-3.5">
                    <div className="rounded-lg bg-[#0E1016]/90 border border-[#322B24] p-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#F4EFE6]">
                          Predictive Auto-Aim{' '}
                          <span className="font-mono-tabular text-[11px] text-[#A89B86]">
                            (Q)
                          </span>
                        </div>
                        <div className="text-[11px] text-[#9E9484] mt-0.5 leading-snug">
                          Automatically leads targets while you focus on dodging
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={autoAimEnabled}
                        onClick={onToggleAutoAim}
                        className={`min-h-[32px] px-3 py-1 rounded-md border text-xs font-mono-tabular font-bold transition-colors cursor-pointer shrink-0 ${
                          autoAimEnabled
                            ? 'bg-amber-500/20 border-[#F5B041] text-[#FDE047]'
                            : 'bg-[#181B24] border-[#393F50] text-[#9AA5B8]'
                        }`}
                      >
                        {autoAimEnabled ? 'ON' : 'OFF'}
                      </button>
                    </div>

                    {onTogglePlayerGuidance && (
                      <div className="rounded-lg bg-[#0E1016]/90 border border-[#322B24] p-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F4EFE6] flex items-center gap-1.5">
                            <Compass className="w-3.5 h-3.5 text-[#F5C563] shrink-0" />
                            <span>Build &amp; Farming Guidance</span>
                          </div>
                          <div className="text-[11px] text-[#9E9484] mt-0.5 leading-snug">
                            Targeted farm routes &amp; Hangar low wave-clear tips
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={playerGuidanceEnabled}
                          onClick={onTogglePlayerGuidance}
                          className={`min-h-[32px] px-3 py-1 rounded-md border text-xs font-mono-tabular font-bold transition-colors cursor-pointer shrink-0 ${
                            playerGuidanceEnabled
                              ? 'bg-emerald-500/20 border-emerald-400/80 text-emerald-200'
                              : 'bg-[#181B24] border-[#393F50] text-[#9AA5B8]'
                          }`}
                        >
                          {playerGuidanceEnabled ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    )}

                    <div className="rounded-lg bg-[#0E1016]/90 border border-[#322B24] p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F4EFE6]">
                          Mid-Stage Hangar Rule
                        </span>
                        <div className="inline-flex items-center p-0.5 rounded-lg bg-[#090B10] border border-[#4D3B23]">
                          <button
                            type="button"
                            onClick={() => onChangeSortieMode('open_bench')}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                              sortieMode === 'open_bench'
                                ? 'bg-[#D4A048] text-[#160E05]'
                                : 'text-[#B5A791] hover:text-[#FAF2E2]'
                            }`}
                          >
                            Open Bench
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeSortieMode('locked_loadout')}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                              sortieMode === 'locked_loadout'
                                ? 'bg-[#D4A048] text-[#160E05]'
                                : 'text-[#B5A791] hover:text-[#FAF2E2]'
                            }`}
                          >
                            Locked
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] text-[#9E9484] leading-snug">
                        {sortieMode === 'open_bench'
                          ? 'Swap weapons, barrel sockets, and freshly looted gear mid-flight.'
                          : 'Lock your build before launch; mid-stage Hangar is inspect-only.'}
                      </p>
                    </div>
                  </div>

                  {/* Bullet Outlines, Opacity & Extra Stat Details */}
                  <div className="space-y-3.5">
                    <div className="rounded-lg bg-[#0E1016]/90 border border-[#322B24] p-3.5">
                      <VisualClarityControls
                        settings={visualSettings}
                        onToggleOutlines={onToggleProjectileOutlines}
                        onChangeOpacity={onChangePlayerOpacity}
                        compact
                        idPrefix="map-settings"
                        highlightOpacitySlider={showBulletVisibilityTip}
                        onDismissOpacityHighlight={onDismissBulletVisibilityTip}
                      />
                    </div>

                    {onToggleExtraDetails && (
                      <div className="rounded-lg bg-[#0E1016]/90 border border-[#322B24] p-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F4EFE6]">
                            Extra Stat Details
                          </div>
                          <div className="text-[11px] text-[#9E9484] mt-0.5 leading-snug">
                            Show exact DPS, volley math, multipliers &amp; detailed combat readouts
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={showExtraDetails}
                          onClick={onToggleExtraDetails}
                          className={`min-h-[32px] px-3 py-1 rounded-md border text-xs font-mono-tabular font-bold transition-colors cursor-pointer shrink-0 ${
                            showExtraDetails
                              ? 'bg-emerald-500/20 border-emerald-400/80 text-emerald-200'
                              : 'bg-[#181B24] border-[#393F50] text-[#9AA5B8]'
                          }`}
                        >
                          {showExtraDetails ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* LOGBOOK & CAMPAIGN RESET */}
              <section className="rounded-xl bg-[#16120E]/92 border border-[#7E5B2B]/45 p-4 space-y-3">
                <h3 className="font-display text-sm sm:text-base font-bold text-[#FAF2E2] pb-2 border-b border-[#5B4326]/45">
                  Campaign Logbook &amp; Tutorials
                </h3>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-[#C7B9A3] leading-snug">
                    Replay onboarding spotlight briefings or wipe your saved campaign logbook to start fresh.
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {onResetTutorials && (
                      <button
                        type="button"
                        onClick={() => {
                          onResetTutorials();
                          setTutorialsResetNotice(true);
                          window.setTimeout(
                            () => setTutorialsResetNotice(false),
                            2400
                          );
                        }}
                        className="wh-btn-steel min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-sky-300" />
                        <span>
                          {tutorialsResetNotice
                            ? 'Tutorials Reset!'
                            : 'Reset Tutorials'}
                        </span>
                      </button>
                    )}

                    {confirmReset && (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="wh-btn-steel min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleResetClick}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        confirmReset ? 'wh-btn-crimson' : 'wh-btn-steel text-rose-200 border-rose-500/45 hover:border-rose-400'
                      }`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>
                        {confirmReset ? 'Confirm Full Reset' : 'Reset Campaign'}
                      </span>
                    </button>
                  </div>
                </div>
              </section>
            </>
          ) : (
            /* DEV & SANDBOX TAB */
            <div className="space-y-4">
              {/* Dev Act Skipper */}
              <section className="rounded-xl bg-[#111723]/95 border border-sky-500/40 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    Dev Act Skipper · Loads a calibrated B-Tier Build for the chosen Act
                  </span>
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
                          onClose();
                        }}
                        className="wh-btn-steel min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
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
                        onClose();
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#161930] hover:bg-[#202647] border border-indigo-400/50 hover:border-indigo-300 text-xs font-semibold text-indigo-100 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Dark D-{depth}{' '}
                      <span className="font-mono-tabular text-indigo-300">
                        (Lv {40 + depth}
                        {depth === 15 ? ' · T2' : ''})
                      </span>
                    </button>
                  ))}
                  {onDevUnlockFinalMaw && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onDevUnlockFinalMaw();
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0D232C] hover:bg-[#133340] border border-teal-400/70 hover:border-teal-300 text-xs font-semibold text-teal-100 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Unlock Final Maw{' '}
                      <span className="font-mono-tabular text-[#F5C563]">
                        (Lv 90 + 5,000 Shards)
                      </span>
                    </button>
                  )}
                  {onDevUnlockEternalLight && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onDevUnlockEternalLight();
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#251A0B] hover:bg-[#342410] border border-[#F5C563]/75 hover:border-[#FDE047] text-xs font-semibold text-[#FEF3C7] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <SolarSealIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Unlock Eternal Light{' '}
                        <span className="font-mono-tabular text-[#FDE047]">
                          (Lv 91 + Compass + 2,500 Seals)
                        </span>
                      </span>
                    </button>
                  )}
                  {onDevGrantAllRelicsAndSeals && (
                    <button
                      type="button"
                      onClick={() => {
                        onDevGrantAllRelicsAndSeals();
                        setRelicsGrantNotice(true);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1F170E] hover:bg-[#2E2113] border border-amber-400/60 hover:border-amber-300 text-xs font-semibold text-amber-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <SolarSealIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {relicsGrantNotice
                          ? 'Granted 13 Relics + 4,000 Seals!'
                          : 'Grant All 13 Relics + 4,000 Seals'}
                      </span>
                    </button>
                  )}
                </div>
              </section>

              {/* Direct Boss Sandbox */}
              <section className="rounded-xl bg-[#111723]/95 border border-[#D4A048]/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#F5B041]">
                    <Crosshair className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Direct Boss Sandbox · Zero save mutation · Zero telemetry
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      role="group"
                      aria-label="Sandbox starting boss phase"
                      className="inline-flex items-center rounded-lg border border-[#32405B] bg-[#0D131F] p-0.5"
                    >
                      {(
                        [
                          { phase: 1 as const, label: 'P1 · 100%' },
                          { phase: 2 as const, label: 'P2 · 66%' },
                          { phase: 3 as const, label: 'P3 · 33%' },
                        ]
                      ).map((opt) => (
                        <button
                          key={opt.phase}
                          type="button"
                          onClick={() => setBossTestStartPhase(opt.phase)}
                          className={`min-h-[32px] px-2.5 py-1 rounded-md text-[11px] font-mono-tabular font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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
                      className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-mono-tabular font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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
                  <div className="text-[11px] font-mono-tabular text-[#9AA5B8]">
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
                            onClose();
                            onDevFightBoss(
                              actNum,
                              bossTestAutoKit,
                              bossTestStartPhase
                            );
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1D1814] hover:bg-[#2C2218] border border-[#D4A048]/45 hover:border-[#F5B041] text-xs font-semibold text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
                  <div className="text-[11px] font-mono-tabular text-amber-300/85">
                    Tier-2 Void-Touched Act Bosses
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        { depth: 5 as const, short: 'T2 Baron' },
                        { depth: 15 as const, short: 'T2 Arachne' },
                        { depth: 25 as const, short: 'T2 Ignis' },
                        { depth: 35 as const, short: 'T2 Purr-dition' },
                        { depth: 45 as const, short: 'T2 Baron Flagship' },
                      ]
                    ).map((entry) => {
                      const t2Stage = getEndlessDarkStageConfig(entry.depth);
                      return (
                        <button
                          key={t2Stage.id}
                          type="button"
                          onClick={() => {
                            onClose();
                            onDevFightTier2Boss(
                              entry.depth,
                              bossTestAutoKit,
                              bossTestStartPhase
                            );
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1D1628] hover:bg-[#2B1F3C] border border-amber-400/50 hover:border-amber-300 text-xs font-semibold text-amber-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
                  <div className="text-[11px] font-mono-tabular text-indigo-300/90">
                    Arch-Baroness Nyx · Forms I–V
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {([10, 20, 30, 40, 50] as const).map((depth) => {
                      const nyxStage = getEndlessDarkStageConfig(depth);
                      const roman = (['I', 'II', 'III', 'IV', 'V'] as const)[
                        depth / 10 - 1
                      ];
                      return (
                        <button
                          key={nyxStage.id}
                          type="button"
                          onClick={() => {
                            onClose();
                            onDevFightNyx(
                              depth,
                              bossTestAutoKit,
                              bossTestStartPhase
                            );
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#17152B] hover:bg-[#231F40] border border-indigo-400/50 hover:border-indigo-300 text-xs font-semibold text-indigo-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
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

                {/* Row 4: The Final Maw · Leviathan-Cat Charybdis */}
                {onDevFightCharybdis && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-mono-tabular text-teal-300/90">
                      The Final Maw · Leviathan-Cat Charybdis
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {([5, 10, 15, 25, 35] as const).map((mawDepth) => (
                        <button
                          key={`maw-charybdis-${mawDepth}`}
                          type="button"
                          onClick={() => {
                            onClose();
                            onDevFightCharybdis(
                              mawDepth,
                              bossTestAutoKit,
                              bossTestStartPhase
                            );
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0C2029] hover:bg-[#13303D] border border-teal-400/55 hover:border-teal-300 text-xs font-semibold text-teal-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Charybdis{' '}
                          <span className="font-mono-tabular text-[#F5C563]">
                            (M-{mawDepth} · Lv {getMawAreaLevel(mawDepth)})
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Row 5: The Eternal Light · Arch-Seraph Solarius */}
                {onDevFightSolarius && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-mono-tabular text-[#FDE047]/90">
                      The Eternal Light · Arch-Seraph Solarius
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(
                        [
                          { aspect: 1 as const, crown: 1 as const, label: 'Solarius Aspect I' },
                          { aspect: 2 as const, crown: 1 as const, label: 'Crown of Dawn' },
                          { aspect: 2 as const, crown: 3 as const, label: 'Crown of Dawn' },
                          { aspect: 2 as const, crown: 5 as const, label: 'Crown of Dawn' },
                        ]
                      ).map((entry) => {
                        const stageNum = entry.aspect === 1 ? 5 : 10;
                        const cMeta = getEternalLightCrownMeta(entry.crown);
                        const lv = getEternalLightAreaLevel(stageNum, entry.crown);
                        return (
                          <button
                            key={`light-solarius-${entry.aspect}-c${entry.crown}`}
                            type="button"
                            onClick={() => {
                              onClose();
                              onDevFightSolarius(
                                entry.aspect,
                                entry.crown,
                                bossTestAutoKit,
                                bossTestStartPhase
                              );
                            }}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#241A0C] hover:bg-[#352611] border border-[#F5C563]/60 hover:border-[#FDE047] text-xs font-semibold text-[#FEF3C7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {entry.label}{' '}
                            <span className="font-mono-tabular text-[#FDE047]">
                              (L-{stageNum} · C{cMeta.roman} · Lv {lv})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>

              {/* Dev Bounty & Forge Tool Sandbox */}
              <section className="rounded-xl bg-[#111723]/95 border border-rose-500/35 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-rose-300 inline-flex items-center gap-1.5">
                    <BountySealIcon
                      variant="standard"
                      className="w-4 h-4 shrink-0"
                    />
                    <span>Dev Warrant Board &amp; Forge Sandbox</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#9AA5B8]">
                    Active Bounties: {activeBounties.length}/{maxActiveBounties}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onDevSpawnBounty('standard');
                      onClose();
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#23101B] hover:bg-[#321526] border border-rose-500/60 text-xs font-semibold text-rose-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <BountySealIcon
                      variant="standard"
                      className="w-3.5 h-3.5 shrink-0"
                    />
                    <span>Writ: Standard</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDevSpawnBounty('double_boss');
                      onClose();
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1F122B] hover:bg-[#2B193D] border border-purple-400/60 text-xs font-semibold text-purple-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <BountySealIcon
                      variant="double_boss"
                      className="w-3.5 h-3.5 shrink-0"
                    />
                    <span>Writ: Twin-Crown</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDevSpawnBounty('convoy_intercept');
                      onClose();
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#24190C] hover:bg-[#322211] border border-amber-400/60 text-xs font-semibold text-amber-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <BountySealIcon
                      variant="convoy_intercept"
                      className="w-3.5 h-3.5 shrink-0"
                    />
                    <span>Writ: Convoy</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDevSpawnBounty('boss_rush');
                      onClose();
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#261A09] hover:bg-[#38270D] border border-yellow-400/60 text-xs font-semibold text-yellow-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <BountySealIcon
                      variant="boss_rush"
                      className="w-3.5 h-3.5 shrink-0"
                    />
                    <span>Writ: Boss Rush</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDevSpawnBounty('stalker_hunt');
                      onClose();
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1B1330] hover:bg-[#261B44] border border-violet-400/60 text-xs font-semibold text-violet-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <BountySealIcon
                      variant="stalker_hunt"
                      className="w-3.5 h-3.5 shrink-0"
                    />
                    <span>Writ: Stalker</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDevSpawnBounty('black_market_heist');
                      onClose();
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#2B0F1A] hover:bg-[#3C1524] border border-rose-400/60 text-xs font-semibold text-rose-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <BountySealIcon
                      variant="black_market_heist"
                      className="w-3.5 h-3.5 shrink-0"
                    />
                    <span>Writ: Heist</span>
                  </button>
                  {onDevGrantWrit && (
                    <button
                      type="button"
                      onClick={onDevGrantWrit}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#23101B] hover:bg-[#321526] border border-amber-400/60 text-xs font-semibold text-amber-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <BountySealIcon variant="standard" className="w-3.5 h-3.5 shrink-0" />
                      <span>+1 Sealed Writ</span>
                    </button>
                  )}
                  {onDevAddStanding && (
                    <button
                      type="button"
                      onClick={onDevAddStanding}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#132018] hover:bg-[#1B2E22] border border-emerald-400/55 text-xs font-semibold text-emerald-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>+20 Standing (all issuers)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onDevGrantTestOrbs}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#121D2D] hover:bg-[#1B2B42] border border-sky-400/55 text-xs font-semibold text-sky-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <CraftOrbIcon
                      orbId="upgrade_mod"
                      className="w-3.5 h-3.5 shrink-0"
                    />
                    <span>Grant +2 All Forge Tools</span>
                  </button>
                  {onDevGrantForgeKit && (
                    <button
                      type="button"
                      onClick={onDevGrantForgeKit}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#121D2D] hover:bg-[#1B2B42] border border-fuchsia-400/55 text-xs font-semibold text-fuchsia-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <CraftOrbIcon orbId="infusion_core" className="w-3.5 h-3.5 shrink-0" />
                      <span>Forge test kit (gear + tools + Scrip)</span>
                    </button>
                  )}
                </div>
                {onDevJumpCaseStep && (
                  <div className="flex flex-wrap items-center gap-2" aria-label="Case File dev jumps">
                    <span className="text-[11px] text-[#9AA5B8]">Case Files (post step):</span>
                    {CASE_FILE_ORDER.map((fileId) =>
                      CASE_FILES[fileId].steps.map((step) => (
                        <button
                          key={step.id}
                          type="button"
                          onClick={() => onDevJumpCaseStep(fileId, step.index)}
                          title={`${CASE_FILES[fileId].title}: ${step.title}`}
                          className="min-h-[34px] px-2 py-1 rounded-lg bg-[#1D1710] hover:bg-[#2A2116] border border-rose-400/45 text-[11px] font-semibold text-rose-100 cursor-pointer whitespace-nowrap"
                        >
                          {CASE_FILES[fileId].title}
                          {CASE_FILES[fileId].steps.length > 1 ? ` ${step.index}` : ''}
                        </button>
                      ))
                    )}
                    {onDevCompleteCaseFiles && (
                      <button
                        type="button"
                        onClick={onDevCompleteCaseFiles}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#132018] hover:bg-[#1B2E22] border border-emerald-400/55 text-[11px] font-semibold text-emerald-100 cursor-pointer whitespace-nowrap"
                      >
                        Complete all Case Files (capstone test)
                      </button>
                    )}
                    {onDevServeCaseFinale && (
                      <button
                        type="button"
                        onClick={onDevServeCaseFinale}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#20131A] hover:bg-[#2E1A24] border border-amber-400/55 text-[11px] font-semibold text-amber-100 cursor-pointer whitespace-nowrap"
                      >
                        Serve accepted Case File at its finale
                      </button>
                    )}
                  </div>
                )}
                {onDevGrantForgeNote && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-[#9AA5B8]">Buster&rsquo;s Forge Notes:</span>
                    {FORGE_NOTE_ORDER.map((id) => {
                      const has = forgeNotesRecovered.includes(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          disabled={has}
                          onClick={() => onDevGrantForgeNote(id)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1D1710] hover:bg-[#2A2116] border border-amber-400/50 text-[11px] font-semibold text-amber-100 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                        >
                          {has ? '✓ ' : '+ '}
                          {FORGE_NOTE_META[id].title}
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Experimental Ordnance Lab */}
              <section className="rounded-xl bg-[#111723]/95 border border-amber-500/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2 text-xs text-[#CBD5E1] min-w-0 flex-1">
                    <Sparkles className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-amber-200">
                        {(() => {
                          let projCount = 0;
                          let modCount = 0;
                          let trigCount = 0;
                          for (const id of EXPERIMENTAL_MODULE_ARCHETYPES) {
                            const kind = MODULE_BLUEPRINTS[id]?.kind;
                            if (kind === 'projectile') projCount += 1;
                            else if (kind === 'trigger') trigCount += 1;
                            else modCount += 1;
                          }
                          const parts = [
                            `${projCount} Projectiles`,
                            `${modCount} Modifiers`,
                            ...(trigCount > 0 ? [`${trigCount} Trigger${trigCount === 1 ? '' : 's'}`] : []),
                          ];
                          return `Experimental Ordnance Pool (${parts.join(' · ')})`;
                        })()}
                      </div>
                      <p className="text-[11px] text-[#9AA5B8] mt-0.5 leading-snug">
                        Enables all {EXPERIMENTAL_MODULE_ARCHETYPES.length} experimental modules in combat drops &amp; Bazaar on a paced Act 1 → Act 4 unlock ladder (Cryo, Corrosive, Tether Bolas, Clockwork Escort &amp; specialty supports). OFF keeps drops 100% standard.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={experimentalOrdnance}
                    onClick={onToggleExperimentalOrdnance}
                    className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-mono-tabular font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      experimentalOrdnance
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#182030] border-[#32405B] hover:border-amber-400/60 text-[#9AA5B8]'
                    }`}
                  >
                    {experimentalOrdnance ? 'ON · Experimental' : 'OFF (Default)'}
                  </button>
                </div>
                <div className="rounded-lg bg-[#0C111C]/90 border border-[#243047] p-2.5 space-y-1.5">
                  <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-amber-300/90 font-semibold">
                    Paced Unlock Schedule (When Enabled)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1 text-[10.5px] leading-snug">
                    {EXPERIMENTAL_UNLOCK_TIERS.filter((tier) => tier.moduleIds.length > 0).map((tier) => (
                      <div key={tier.actNumber} className="text-[#9AA5B8]">
                        <span className="font-semibold text-[#E2E8F0]">
                          {tier.label}:
                        </span>{' '}
                        {tier.moduleIds
                          .map((id) => MODULE_BLUEPRINTS[id]?.name ?? id)
                          .join(', ')}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#222B3D]">
                  <span className="text-[11px] text-[#9AA5B8]">
                    Drop 1 iLvl-matched copy of all {EXPERIMENTAL_MODULE_ARCHETYPES.length} experimental modules directly into Hangar Cargo for immediate combo testing.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onDevGrantExperimentalKit();
                      setExperimentalGrantNotice(true);
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#241B10] hover:bg-[#332615] border border-amber-400/60 text-xs font-semibold text-amber-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Wrench className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>
                      {experimentalGrantNotice
                        ? `Granted +${EXPERIMENTAL_MODULE_ARCHETYPES.length} to Cargo!`
                        : `Grant Experimental Kit (${EXPERIMENTAL_MODULE_ARCHETYPES.length})`}
                    </span>
                  </button>
                </div>
              </section>

              {/* Experimental Mythic Chase Drops (Independent Endgame Prototype Toggle) */}
              {onToggleExperimentalMythics && (
                <section className="rounded-xl bg-[#0D1A18]/95 border border-emerald-400/45 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2 text-xs text-[#CBD5E1] min-w-0 flex-1">
                      <Sparkles className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-emerald-200">
                          Experimental Mythic Chase Drops (4 Modules · 1 Cube · 3 Weapons)
                        </div>
                        <p className="text-[11px] text-[#9AA5B8] mt-0.5 leading-snug">
                          Independent end-end-game chase pool: 4 Unique-Per-Mythic Ordnance Modules, 1 zero-stat Prism Conduit Defense Cube (+60% adjacent synergy), and 3 very rare Mythic Weapon Chassis. Never drops from Gilded Baron, Campaign, or standard Endless Dark.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={experimentalMythics}
                      onClick={onToggleExperimentalMythics}
                      className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-mono-tabular font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        experimentalMythics
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-[#131F22] border-[#2C4246] hover:border-emerald-400/60 text-[#9AA5B8]'
                      }`}
                    >
                      {experimentalMythics ? 'ON · Mythic Chase' : 'OFF (Default)'}
                    </button>
                  </div>
                  <div className="rounded-lg bg-[#091315]/90 border border-emerald-500/25 p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1 text-[10.5px] leading-snug text-[#9AA5B8]">
                    <div>
                      <span className="font-semibold text-emerald-200">
                        Deep Final Maw (M-20+ Charybdis):
                      </span>{' '}
                      4%→9% Unique Mythic Modules (Anvil-Breaker, Ripple-Feed, Skewer Lance, Resonant Relay)
                    </div>
                    <div>
                      <span className="font-semibold text-emerald-200">
                        Eternal Light (Crown IV–V Solarius):
                      </span>{' '}
                      5% / 9% Prism Conduit Defense Cube (0 base stats · wildcard all-4 · +60% adj synergy)
                    </div>
                    <div className="sm:col-span-2">
                      <span className="font-semibold text-emerald-200">
                        Apex Weapon Chassis (M-25+ Charybdis · Crown V Solarius):
                      </span>{' '}
                      Very rare 2.5%→5% Twin-Echo Breech, Overbore Vent-Manifold, and Apex Capacitor Frame
                    </div>
                  </div>
                  {onDevGrantMythicKit && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-500/20">
                      <span className="text-[11px] text-[#9AA5B8]">
                        Drop 1 iLvl-matched copy of all 8 Mythic prototypes (4 Modules, 1 Prism Conduit Cube, 3 Weapon Chassis) into Hangar Cargo for immediate testing.
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onDevGrantMythicKit();
                          setMythicGrantNotice(true);
                        }}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0E241E] hover:bg-[#14332A] border border-emerald-400/60 text-xs font-semibold text-emerald-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Wrench className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                        <span>
                          {mythicGrantNotice
                            ? 'Granted +8 Mythics to Cargo!'
                            : 'Grant Mythic Prototype Kit (8)'}
                        </span>
                      </button>
                    </div>
                  )}
                </section>
              )}

              {/* Dev Hover Info, Playtest Log & Cloud Telemetry */}
              <section className="rounded-xl bg-[#111723]/95 border border-[#2C374F] p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-[#CBD5E1] min-w-0 flex-1">
                    <Bug className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                    <span>
                      <strong className="text-sky-300">
                        Dev Extra Hover Info
                      </strong>
                      <span className="text-[#9AA5B8] ml-1.5">
                        Shows drop weight %, boss chase iLvl ranges, wave counts &amp; internal biome data on map hover
                      </span>
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={devHoverInfo}
                    onClick={onToggleDevHoverInfo}
                    className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-mono-tabular font-semibold transition-colors cursor-pointer whitespace-nowrap ${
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
                    <span className="font-semibold text-emerald-300">
                      Playtest Log
                    </span>
                    <span aria-hidden="true" className="text-[#475569] mx-1.5">
                      ·
                    </span>
                    <span className="font-mono-tabular text-[#9AA5B8]">
                      {playtestRecordCount} stage
                      {playtestRecordCount === 1 ? '' : 's'} recorded
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={playtestRecordCount === 0}
                      onClick={onExportPlaytestMd}
                      className="wh-btn-steel min-h-[36px] px-3 py-1 rounded-lg disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-300" />
                      <span>Export Log (.md)</span>
                    </button>
                    <button
                      type="button"
                      disabled={playtestRecordCount === 0}
                      onClick={onExportPlaytestJson}
                      className="wh-btn-steel min-h-[36px] px-3 py-1 rounded-lg disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5 text-sky-300" />
                      <span>Export JSON</span>
                    </button>
                    <button
                      type="button"
                      disabled={playtestRecordCount === 0}
                      onClick={onClearPlaytestLog}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#181D29] hover:bg-rose-950/40 disabled:opacity-45 disabled:cursor-not-allowed border border-[#2C3547] hover:border-rose-400/60 text-xs text-[#9AA5B8] hover:text-rose-300 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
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
            </div>
          )}
        </div>

        {/* FOOTER */}
        <footer className="relative z-10 shrink-0 px-4 sm:px-6 py-3 border-t border-[#5B4326]/50 bg-[#120E0B]/92 flex items-center justify-between gap-3">
          <span className="text-[11px] font-mono-tabular text-[#9A8B74]">
            All preferences save automatically to this browser.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="wh-btn-brass min-h-[38px] px-5 py-1.5 rounded-lg text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap"
          >
            Done
          </button>
        </footer>
      </div>
    </div>
  );
}
