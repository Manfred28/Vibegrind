import { RunStats, VisualSettings } from '../game/types';
import { VisualClarityControls } from './VisualClarityControls';

interface EndModalProps {
  variant: 'PAUSED' | 'VICTORY' | 'GAME_OVER';
  stats: RunStats;
  visualSettings: VisualSettings;
  onToggleProjectileOutlines: () => void;
  onChangePlayerOpacity: (opacity: number) => void;
  onResume?: () => void;
  onContinueEndless?: () => void;
  onOpenHangar: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

const PILOT_PORTRAIT_URL =
  './src/assets/images/barnaby_pilot_portrait_1795805155837.jpg';

export function EndModal({
  variant,
  stats,
  visualSettings,
  onToggleProjectileOutlines,
  onChangePlayerOpacity,
  onResume,
  onContinueEndless,
  onOpenHangar,
  onRestart,
  onReturnTitle,
}: EndModalProps) {
  const title =
    variant === 'VICTORY'
      ? 'Dreadnought Downed'
      : variant === 'PAUSED'
        ? 'Flight Paused'
        : 'Biplane Downed';

  const subtitle =
    variant === 'VICTORY'
      ? 'Baron von Whiskers retreats in smoke. Refit your collected weapons or push into Endless Escalation.'
      : variant === 'PAUSED'
        ? 'Engines idling over the twilight arena.'
        : 'Barnaby bailed out safely over friendly lines. Tune your chain and fly another sortie.';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070B14]/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-[520px] rounded-xl bg-[#141923] border border-[#D4A048]/45 p-7 shadow-2xl shadow-black/70">
        <div className="flex items-center gap-4 mb-5">
          <div className="w-14 h-14 rounded-lg overflow-hidden border border-[#D4A048]/60 bg-[#1D2432] shrink-0">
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
              {title}
            </h2>
            <p className="text-xs text-[#9AA5B8] mt-1 leading-relaxed">
              {subtitle}
            </p>
          </div>
        </div>

        {/* Clean Tabular Run Telemetry */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-4 border-y border-[#262E3E] mb-5">
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Wave Reached</div>
            <div className="text-lg font-mono-tabular font-semibold text-[#F4EFE6]">
              {stats.waveReached}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Score</div>
            <div className="text-lg font-mono-tabular font-semibold text-[#F5B041]">
              {stats.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Cats Downed</div>
            <div className="text-lg font-mono-tabular font-semibold text-[#F4EFE6]">
              {stats.kills}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Loot Scooped</div>
            <div className="text-lg font-mono-tabular font-semibold text-[#F4EFE6]">
              {stats.lootCollected}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Peak Active Shots</div>
            <div className="text-lg font-mono-tabular font-semibold text-sky-300">
              {stats.peakBullets}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9AA5B8]">Overcharges</div>
            <div className="text-lg font-mono-tabular font-semibold text-emerald-300">
              {stats.overchargeEvents}
            </div>
          </div>
        </div>

        {/* Combat Visual Clarity Controls during Pause */}
        {variant === 'PAUSED' && (
          <div className="pb-5 mb-5 border-b border-[#262E3E]">
            <VisualClarityControls
              settings={visualSettings}
              onToggleOutlines={onToggleProjectileOutlines}
              onChangeOpacity={onChangePlayerOpacity}
            />
          </div>
        )}

        {/* Clear Single-Line Action Buttons */}
        <div className="flex flex-wrap items-center gap-3">
          {variant === 'PAUSED' && onResume && (
            <button
              type="button"
              onClick={onResume}
              className="px-5 py-2.5 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Resume Flight
            </button>
          )}

          {variant === 'VICTORY' && onContinueEndless && (
            <button
              type="button"
              onClick={onContinueEndless}
              className="px-5 py-2.5 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Continue Endless Grind
            </button>
          )}

          {variant === 'VICTORY' && (
            <button
              type="button"
              onClick={onOpenHangar}
              className="px-4 py-2.5 rounded-lg bg-[#1D2432] hover:bg-[#273144] border border-[#D4A048]/45 text-sm font-medium text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
            >
              Refit in Hangar
            </button>
          )}

          {variant === 'GAME_OVER' && (
            <button
              type="button"
              onClick={onRestart}
              className="px-5 py-2.5 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Fly Again
            </button>
          )}

          {variant !== 'GAME_OVER' && (
            <button
              type="button"
              onClick={onRestart}
              className="px-4 py-2.5 rounded-lg bg-[#1D2432] hover:bg-[#273144] border border-[#333A48] text-sm font-medium text-[#CBD5E1] hover:text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
            >
              Restart Sortie
            </button>
          )}

          <button
            type="button"
            onClick={onReturnTitle}
            className="px-4 py-2.5 rounded-lg text-sm font-medium text-[#9AA5B8] hover:text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}
