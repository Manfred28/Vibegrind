import { Map, RotateCcw } from 'lucide-react';
import { StageConfig } from '../game/campaign';
import { RunStats, VisualSettings } from '../game/types';
import { ITEM_ICON_META, ItemTypeIcon } from './ItemTypeIcon';
import { VisualClarityControls } from './VisualClarityControls';

interface EndModalProps {
  stage: StageConfig;
  stats: RunStats;
  visualSettings: VisualSettings;
  onToggleProjectileOutlines: () => void;
  onChangePlayerOpacity: (opacity: number) => void;
  autoAimEnabled: boolean;
  onToggleAutoAim: () => void;
  musicMuted: boolean;
  onToggleMusicMute: () => void;
  radioChatterEnabled: boolean;
  onToggleRadioChatter: () => void;
  onResume: () => void;
  onReturnMap: () => void;
  onReturnTitle: () => void;
  showBulletVisibilityTip?: boolean;
  onDismissBulletVisibilityTip?: () => void;
  isBountyRun?: boolean;
  isSandboxRun?: boolean;
  onSandboxJumpPhase?: (phase: 1 | 2 | 3) => void;
  onSandboxRestart?: () => void;
}

const PILOT_PORTRAIT_URL =
  './src/assets/images/barnaby_pilot_portrait_1795805155837.jpg';

export function EndModal({
  stage,
  stats,
  visualSettings,
  onToggleProjectileOutlines,
  onChangePlayerOpacity,
  autoAimEnabled,
  onToggleAutoAim,
  musicMuted,
  onToggleMusicMute,
  radioChatterEnabled,
  onToggleRadioChatter,
  onResume,
  onReturnMap,
  onReturnTitle,
  showBulletVisibilityTip = false,
  onDismissBulletVisibilityTip,
  isBountyRun = false,
  isSandboxRun = false,
  onSandboxJumpPhase,
  onSandboxRestart,
}: EndModalProps) {
  const damageDealt = stats.damageDealt ?? 0;
  const hullTaken = stats.damageTakenHull ?? 0;
  const shieldTaken = stats.damageTakenShield ?? 0;
  const totalTaken = hullTaken + shieldTaken;
  const hitsTaken = stats.hitsTaken ?? 0;
  const durationSec = stats.durationSec ?? 0;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070B14]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Flight Paused"
    >
      <div className="w-full max-w-[560px] max-h-[90vh] overflow-y-auto rounded-xl bg-[#141923] border border-[#D4A048]/45 p-6 shadow-2xl shadow-black/70">
        <div className="flex items-center gap-4 mb-5">
          <div className="w-12 h-12 rounded-lg overflow-hidden border border-[#D4A048]/60 bg-[#1D2432] shrink-0">
            <img
              src={PILOT_PORTRAIT_URL}
              alt="Barnaby pilot emblem"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-110"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold text-[#F4EFE6]">
              Flight Paused
            </h2>
            <p className="text-xs text-[#9AA5B8] mt-0.5 leading-snug">
              {stage.isEndlessDark ? 'Depth' : 'Stage'} {stage.code} · {stage.name}
            </p>
          </div>
        </div>

        {/* Clean Tabular Flight Status */}
        <div className="grid grid-cols-3 gap-3 py-3.5 border-y border-[#262E3E] mb-4">
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Wave &amp; Time</div>
            <div className="text-sm font-mono-tabular font-semibold text-[#F4EFE6]">
              {stats.waveReached}/{stage.totalWaves} · {durationSec.toFixed(1)}s
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Damage Dealt</div>
            <div className="text-sm font-mono-tabular font-semibold text-[#F5B041]">
              {damageDealt.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Damage Taken</div>
            <div className="text-sm font-mono-tabular font-semibold text-rose-300">
              {totalTaken.toLocaleString()}
            </div>
            <div className="text-[10px] font-mono-tabular text-[#64748B]">
              {hullTaken}H · {shieldTaken}ES · {hitsTaken} hit{hitsTaken === 1 ? '' : 's'}
            </div>
          </div>
        </div>

        {/* Stage Bonus Hint */}
        <div className="mb-4 px-3 py-2 rounded-lg bg-[#0F141F] border border-[#242E42] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#CBD5E1] inline-flex items-center gap-1.5">
            <ItemTypeIcon type={stage.dropBias} className="w-3.5 h-3.5" />
            <span className={ITEM_ICON_META[stage.dropBias].colorClass}>
              {stage.dropBiasLabel}
            </span>
          </span>
          <span className="text-[#9AA5B8]">{stage.dropBiasDetail}</span>
        </div>

        {/* Combat Controls & Visual Clarity Settings during Pause */}
        <div className="pb-5 mb-5 border-b border-[#262E3E] space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#F4EFE6]">
                Predictive Auto-Aim (Q)
              </div>
              <div className="text-[11px] text-[#9AA5B8] leading-snug mt-0.5">
                Automatically tracks targets instead of aiming with cursor
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoAimEnabled}
              aria-label="Toggle predictive Auto-Aim"
              onClick={onToggleAutoAim}
              className={`relative inline-flex items-center shrink-0 w-11 h-6 rounded-full border transition-colors cursor-pointer ${
                autoAimEnabled
                  ? 'bg-[#D4A048]/35 border-[#F5B041]/80'
                  : 'bg-[#1D2432] border-[#384357]'
              }`}
            >
              <span
                className={`inline-block w-4 h-4 rounded-full transition-transform ${
                  autoAimEnabled
                    ? 'translate-x-5 bg-[#F5B041]'
                    : 'translate-x-1 bg-[#9AA5B8]'
                }`}
              />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#F4EFE6]">
                Cockpit Radio Chatter
              </div>
              <div className="text-[11px] text-[#9AA5B8] leading-snug mt-0.5">
                Story &amp; boss banter during flight (press X to dismiss)
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={radioChatterEnabled}
              aria-label="Toggle cockpit radio chatter"
              onClick={onToggleRadioChatter}
              className={`relative inline-flex items-center shrink-0 w-11 h-6 rounded-full border transition-colors cursor-pointer ${
                radioChatterEnabled
                  ? 'bg-emerald-500/35 border-emerald-400/80'
                  : 'bg-[#1D2432] border-[#384357]'
              }`}
            >
              <span
                className={`inline-block w-4 h-4 rounded-full transition-transform ${
                  radioChatterEnabled
                    ? 'translate-x-5 bg-emerald-300'
                    : 'translate-x-1 bg-[#9AA5B8]'
                }`}
              />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#F4EFE6]">
                Biome Music
              </div>
              <div className="text-[11px] text-[#9AA5B8] leading-snug mt-0.5">
                Adaptive 1930s aviation, boss &amp; bazaar soundtrack
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={!musicMuted}
              aria-label="Toggle biome music"
              onClick={onToggleMusicMute}
              className={`relative inline-flex items-center shrink-0 w-11 h-6 rounded-full border transition-colors cursor-pointer ${
                !musicMuted
                  ? 'bg-emerald-500/35 border-emerald-400/80'
                  : 'bg-[#1D2432] border-[#384357]'
              }`}
            >
              <span
                className={`inline-block w-4 h-4 rounded-full transition-transform ${
                  !musicMuted
                    ? 'translate-x-5 bg-emerald-300'
                    : 'translate-x-1 bg-[#9AA5B8]'
                }`}
              />
            </button>
          </div>

          <VisualClarityControls
            settings={visualSettings}
            onToggleOutlines={onToggleProjectileOutlines}
            onChangeOpacity={onChangePlayerOpacity}
            highlightOpacitySlider={showBulletVisibilityTip}
            onDismissOpacityHighlight={onDismissBulletVisibilityTip}
          />
        </div>

        {/* Direct Boss Sandbox Quick Controls on Pause */}
        {isSandboxRun && (
          <div className="mb-4 px-3.5 py-3 rounded-lg bg-[#0F1828] border border-sky-400/50 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono-tabular font-bold uppercase tracking-wide text-sky-300">
                Direct Boss Sandbox
              </span>
              <span className="text-[11px] text-[#9AA5B8]">
                Save &amp; telemetry disabled
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onSandboxRestart && (
                <button
                  type="button"
                  onClick={onSandboxRestart}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#162338] hover:bg-[#1E304D] border border-sky-400/55 text-xs font-semibold text-sky-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restart Boss</span>
                </button>
              )}
              {onSandboxJumpPhase &&
                ([1, 2, 3] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onSandboxJumpPhase(p)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#141D2D] hover:bg-[#1D2B42] border border-[#324563] hover:border-sky-400 text-xs font-mono-tabular font-semibold text-[#E2E8F0] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Jump Phase {p}
                  </button>
                ))}
            </div>
          </div>
        )}

        {/* Active Bounty Retreat Warning on Pause */}
        {isBountyRun && (
          <div className="mb-4 px-3 py-2 rounded-lg bg-[#231219] border border-rose-500/55 text-xs text-rose-100 leading-snug">
            <strong className="text-rose-300">Active Bounty Contract:</strong>{' '}
            Retreating consumes this one-attempt Bounty and forfeits all Escrow loot collected so far.
          </div>
        )}

        {/* Clear Single-Line Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="min-h-[42px] px-5 py-2.5 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            Resume
          </button>

          <button
            type="button"
            onClick={onReturnMap}
            className="min-h-[42px] px-4 py-2.5 rounded-lg bg-[#1D2432] hover:bg-[#273144] border border-[#333A48] text-sm font-medium text-[#CBD5E1] hover:text-[#F4EFE6] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Map className="w-3.5 h-3.5" />
            <span>Retreat to Map</span>
          </button>

          <button
            type="button"
            onClick={onReturnTitle}
            className="min-h-[42px] px-3.5 py-2.5 rounded-lg text-sm font-medium text-[#9AA5B8] hover:text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
}
