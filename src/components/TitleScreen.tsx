import { Eye, Map, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import keyArtUrl from '../assets/images/winghound_title_keyart_1795805156202.jpg';
import { SavedProgress, SortieMode, VisualSettings } from '../game/types';
import { VERSION_COMPACT } from '../game/version';
import { VisualClarityControls } from './VisualClarityControls';

if (typeof window !== 'undefined') {
  const preloadedKeyArt = new Image();
  preloadedKeyArt.src = keyArtUrl;
}

interface TitleScreenProps {
  sortieMode: SortieMode;
  onChangeSortieMode: (mode: SortieMode) => void;
  hasSavedCampaign: boolean;
  highestUnlockedAct: number;
  clearedStageCount: number;
  onEnterCampaign: () => void;
  onResetAndStartCampaign: () => void;
  saved: SavedProgress;
  muted: boolean;
  musicMuted: boolean;
  isTouchDevice: boolean;
  visualSettings: VisualSettings;
  telemetryEnabled: boolean;
  radioChatterEnabled: boolean;
  onToggleMute: () => void;
  onToggleMusicMute: () => void;
  onToggleProjectileOutlines: () => void;
  onChangePlayerOpacity: (opacity: number) => void;
  onToggleTelemetry: () => void;
  onToggleRadioChatter: () => void;
}

export function TitleScreen({
  sortieMode,
  onChangeSortieMode,
  hasSavedCampaign,
  highestUnlockedAct,
  clearedStageCount,
  onEnterCampaign,
  onResetAndStartCampaign,
  saved,
  muted,
  musicMuted,
  isTouchDevice,
  visualSettings,
  telemetryEnabled,
  radioChatterEnabled,
  onToggleMute,
  onToggleMusicMute,
  onToggleProjectileOutlines,
  onChangePlayerOpacity,
  onToggleTelemetry,
  onToggleRadioChatter,
}: TitleScreenProps) {
  const [showVisuals, setShowVisuals] = useState(false);
  const [confirmNewCampaign, setConfirmNewCampaign] = useState(false);
  const [artRetryCount, setArtRetryCount] = useState(0);
  const [artFailed, setArtFailed] = useState(false);
  const hasCustomVisuals =
    visualSettings.projectileOutlines || visualSettings.playerProjectileOpacity < 0.99;

  useEffect(() => {
    setArtFailed(false);
    setArtRetryCount(0);
  }, []);

  const heroArtSrc =
    artRetryCount > 0 ? `${keyArtUrl}${keyArtUrl.includes('?') ? '&' : '?'}r=${artRetryCount}` : keyArtUrl;

  return (
    <div className="relative w-full h-full overflow-y-auto overflow-x-hidden touch-pan-y bg-[#0B111E] select-none">
      {/* Illustrated Vintage Aviation Key-Art Backdrop with gentle sky drift */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#0F172A] via-[#1B263B] to-[#2B2028]">
        {!artFailed && (
          <img
            key={artRetryCount}
            src={heroArtSrc}
            alt="Barnaby piloting his brass-and-crimson biplane against feline airships at twilight"
            loading="eager"
            decoding="sync"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-100 animate-sky-drift"
            onLoad={() => {
              if (artFailed) setArtFailed(false);
            }}
            onError={() => {
              if (artRetryCount < 2) {
                window.setTimeout(() => {
                  setArtRetryCount((count) => count + 1);
                }, 120);
              } else {
                setArtFailed(true);
              }
            }}
          />
        )}
      </div>

      {/* Measured contrast scrim strictly protecting the left 45% negative space for legibility */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(9, 14, 26, 0.92) 0%, rgba(9, 14, 26, 0.72) 38%, rgba(9, 14, 26, 0.16) 68%, rgba(9, 14, 26, 0.08) 100%)',
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(9, 14, 26, 0.35) 0%, transparent 25%, transparent 78%, rgba(9, 14, 26, 0.84) 100%)',
        }}
      />

      {/* Minimal top-right visual clarity & audio toggles */}
      <div className="absolute top-6 right-7 z-20 flex items-center gap-2.5">
        {saved.bestScore > 0 && (
          <div className="hidden sm:flex items-center gap-1.5 h-10 px-3 rounded-lg bg-[#0D1320]/85 backdrop-blur-[2px] border border-[#D4A048]/40 text-xs text-[#E5DEC9] font-mono-tabular shadow-md shadow-black/45">
            <span className="text-[#C8BCA6]">High Score</span>
            <strong className="text-[#F5C563] font-bold">
              {saved.bestScore.toLocaleString()}
            </strong>
          </div>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowVisuals((v) => !v)}
            aria-label="Bullet outlines and opacity settings"
            aria-expanded={showVisuals}
            className={`flex items-center gap-2 h-10 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              showVisuals || hasCustomVisuals
                ? 'bg-[#1B2435]/95 border-emerald-400/80 text-emerald-300'
                : 'bg-[#151A24]/85 border-[#D4A048]/35 text-[#F4EFE6] hover:border-[#D4A048] hover:text-[#F5B041]'
            }`}
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span>Visuals</span>
          </button>

          {showVisuals && (
            <div className="absolute right-0 mt-2 w-[280px] rounded-xl bg-[#131823]/96 border border-[#D4A048]/45 p-4 shadow-2xl shadow-black/70 space-y-3.5">
              <VisualClarityControls
                settings={visualSettings}
                onToggleOutlines={onToggleProjectileOutlines}
                onChangeOpacity={onChangePlayerOpacity}
                compact
                idPrefix="title"
              />
              <div className="pt-3 border-t border-[#242E42] flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#E2E8F0]">
                    Biome Music
                  </div>
                  <div className="text-[10px] text-[#9AA5B8] leading-snug">
                    Adaptive 1930s aviation, boss &amp; bazaar score
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={!musicMuted}
                  onClick={onToggleMusicMute}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-mono-tabular font-semibold transition-colors cursor-pointer shrink-0 ${
                    !musicMuted
                      ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                      : 'bg-[#182030] border-[#32405B] text-[#9AA5B8]'
                  }`}
                >
                  {!musicMuted ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="pt-3 border-t border-[#242E42] flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#E2E8F0]">
                    Radio Chatter
                  </div>
                  <div className="text-[10px] text-[#9AA5B8] leading-snug">
                    Act story, boss &amp; drop banter (X to dismiss)
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={radioChatterEnabled}
                  onClick={onToggleRadioChatter}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-mono-tabular font-semibold transition-colors cursor-pointer shrink-0 ${
                    radioChatterEnabled
                      ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                      : 'bg-[#182030] border-[#32405B] text-[#9AA5B8]'
                  }`}
                >
                  {radioChatterEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="pt-3 border-t border-[#242E42] flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#E2E8F0]">
                    Balance Telemetry
                  </div>
                  <div className="text-[10px] text-[#9AA5B8] leading-snug">
                    Anonymous stage stats only (no PII)
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={telemetryEnabled}
                  onClick={onToggleTelemetry}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-mono-tabular font-semibold transition-colors cursor-pointer shrink-0 ${
                    telemetryEnabled
                      ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                      : 'bg-[#182030] border-[#32405B] text-[#9AA5B8]'
                  }`}
                >
                  {telemetryEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="flex items-center justify-center w-10 h-10 rounded-lg bg-[#151A24]/85 border border-[#D4A048]/35 text-[#F4EFE6] hover:border-[#D4A048] hover:text-[#F5B041] transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Left Focal Anchor: Bespoke SVG Title Lockup + Campaign Launch Controls */}
      <div className="relative z-10 h-full overflow-y-auto flex flex-col justify-between px-6 sm:px-14 py-7 sm:py-10 max-w-[600px]">
        {/* Top quiet aviation logbook line */}
        <div className="flex items-center gap-2.5 text-xs tracking-wide text-[#D4A048]/90">
          <span>360° Bullet-Hell</span>
          <span aria-hidden="true">·</span>
          <span>Modular Ordnance Campaign</span>
        </div>

        {/* Center Title Lockup & Actions */}
        <div className="my-auto py-6">
          {/* Bespoke Winged Brass Insignia SVG Lockup */}
          <svg
            viewBox="0 0 460 124"
            className="w-full max-w-[420px] h-auto mb-5"
            role="img"
            aria-label="Winghound"
          >
            <defs>
              <linearGradient id="brassTitleGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FDF2D0" />
                <stop offset="48%" stopColor="#E4B558" />
                <stop offset="100%" stopColor="#A97428" />
              </linearGradient>
            </defs>
            <path
              d="M 8 24 L 164 24 L 178 16 L 282 16 L 296 24 L 452 24"
              fill="none"
              stroke="#D4A048"
              strokeOpacity="0.65"
              strokeWidth="1.5"
            />
            <polygon points="230,7 238,16 230,25 222,16" fill="#D4A048" />
            <circle cx="230" cy="16" r="2.2" fill="#0B111E" />

            <text
              x="4"
              y="88"
              fontFamily="Fraunces, Georgia, serif"
              fontWeight="700"
              fontSize="66"
              letterSpacing="1.5"
              fill="url(#brassTitleGrad)"
            >
              WINGHOUND
            </text>

            <line
              x1="6"
              y1="108"
              x2="446"
              y2="108"
              stroke="#D4A048"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            <circle cx="12" cy="108" r="2.2" fill="#D4A048" />
            <circle cx="440" cy="108" r="2.2" fill="#D4A048" />
          </svg>

          <p className="text-[15px] leading-relaxed text-[#E2E8F0]/90 max-w-[42ch] mb-6">
            Chart sorties across Twilight Airspace and the Cinder Caverns, keep every drop immediately, and chain modules into sky-clearing builds.
          </p>

          {/* Saved Campaign Status Line */}
          {hasSavedCampaign && (
            <div className="mb-5 text-xs font-mono-tabular text-[#CBD5E1] flex items-center gap-2">
              <span className="text-emerald-300 font-semibold">Saved Logbook</span>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span>Act {highestUnlockedAct} Unlocked</span>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span>{clearedStageCount} Stages Cleared</span>
            </div>
          )}

          {/* Mid-Stage Hangar Rule Selector */}
          <div className="mb-7">
            <div className="text-xs font-medium text-[#9AA5B8] mb-2">
              Mid-Stage Bench Rule
            </div>
            <div className="inline-flex items-center p-1 rounded-lg bg-[#151A24]/90 border border-[#D4A048]/25">
              <button
                type="button"
                onClick={() => onChangeSortieMode('open_bench')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  sortieMode === 'open_bench'
                    ? 'bg-[#D4A048] text-[#0B111E]'
                    : 'text-[#CBD5E1] hover:text-[#F4EFE6]'
                }`}
              >
                Open Bench
              </button>
              <button
                type="button"
                onClick={() => onChangeSortieMode('locked_loadout')}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  sortieMode === 'locked_loadout'
                    ? 'bg-[#D4A048] text-[#0B111E]'
                    : 'text-[#CBD5E1] hover:text-[#F4EFE6]'
                }`}
              >
                Locked Loadout
              </button>
            </div>
            <p className="mt-2 text-xs text-[#9AA5B8]">
              {sortieMode === 'open_bench'
                ? 'Swap weapons, modules, and newly looted drops mid-flight.'
                : 'Lock your build before launch; inspect only mid-stage.'}
            </p>
          </div>

          {/* Primary Campaign CTA + Optional Reset */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onEnterCampaign}
              className="min-h-[48px] px-7 py-3 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] active:translate-y-[1px] text-[#0B111E] font-semibold text-sm tracking-wide flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-lg shadow-black/35"
            >
              <Map className="w-4 h-4" />
              <span>{hasSavedCampaign ? 'Continue Campaign' : 'Start Campaign'}</span>
            </button>

            {hasSavedCampaign && (
              <button
                type="button"
                onClick={() => {
                  if (!confirmNewCampaign) {
                    setConfirmNewCampaign(true);
                    return;
                  }
                  setConfirmNewCampaign(false);
                  onResetAndStartCampaign();
                }}
                onMouseLeave={() => setConfirmNewCampaign(false)}
                className={`min-h-[48px] px-4 py-3 rounded-lg border font-medium text-sm flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  confirmNewCampaign
                    ? 'bg-rose-600/90 border-rose-400 text-white'
                    : 'bg-[#151A24]/90 hover:bg-[#1D2432] border-[#333A48] hover:border-rose-400/60 text-[#CBD5E1]'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{confirmNewCampaign ? 'Confirm Reset' : 'New Campaign'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Single Flat Control-Hint Line */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#CBD5E1]/90 font-mono-tabular">
          {isTouchDevice ? (
            <>
              <span>Drag Left Move</span>
              <span aria-hidden="true">·</span>
              <span>Drag Right Aim (Auto-Fire)</span>
              <span aria-hidden="true">·</span>
              <span>Focus</span>
              <span aria-hidden="true">·</span>
              <span>Hangar</span>
            </>
          ) : (
            <>
              <span>WASD Move</span>
              <span aria-hidden="true">·</span>
              <span>Mouse Aim (Auto-Fire)</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#F5C563]">Q Auto-Aim</span>
              <span aria-hidden="true">·</span>
              <span>Shift Focus</span>
              <span aria-hidden="true">·</span>
              <span>Tab Hangar</span>
              <span aria-hidden="true">·</span>
              <span>Esc Pause</span>
            </>
          )}
        </div>
      </div>

      {/* Quiet Build Version Stamp */}
      <div className="pointer-events-none absolute bottom-4 right-5 z-10 text-[11px] font-mono-tabular text-[#9AA5B8]/75">
        {VERSION_COMPACT}
      </div>
    </div>
  );
}
