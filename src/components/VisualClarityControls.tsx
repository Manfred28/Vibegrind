import { VisualSettings } from '../game/types';

interface VisualClarityControlsProps {
  settings: VisualSettings;
  onToggleOutlines: () => void;
  onChangeOpacity: (opacity: number) => void;
  compact?: boolean;
}

export function VisualClarityControls({
  settings,
  onToggleOutlines,
  onChangeOpacity,
  compact = false,
}: VisualClarityControlsProps) {
  const opacityPct = Math.round(
    Math.max(30, Math.min(100, settings.playerProjectileOpacity * 100))
  );

  return (
    <div className={compact ? 'space-y-3' : 'space-y-3.5'}>
      {/* Toggleable Subtle Projectile & Ground AoE Outlines */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[#F4EFE6]">
            Projectile &amp; AoE Outlines
          </div>
          <div className="text-[11px] text-[#9AA5B8] leading-snug mt-0.5">
            Subtle <span className="text-emerald-300">green</span> on player shots &amp; AoEs
            {' · '}
            <span className="text-rose-300">red</span> on enemies
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={settings.projectileOutlines}
          aria-label="Toggle subtle projectile and AoE outlines"
          onClick={onToggleOutlines}
          className={`relative inline-flex items-center shrink-0 w-11 h-6 rounded-full border transition-colors cursor-pointer ${
            settings.projectileOutlines
              ? 'bg-emerald-500/35 border-emerald-400/80'
              : 'bg-[#1D2432] border-[#384357]'
          }`}
        >
          <span
            className={`inline-block w-4 h-4 rounded-full transition-transform ${
              settings.projectileOutlines
                ? 'translate-x-5 bg-emerald-300'
                : 'translate-x-1 bg-[#9AA5B8]'
            }`}
          />
        </button>
      </div>

      {/* Player Projectile & Friendly AoE Opacity Slider (30% - 100%) */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label
            htmlFor={compact ? 'hud-player-opacity-slider' : 'modal-player-opacity-slider'}
            className="text-xs font-semibold text-[#F4EFE6]"
          >
            Player Shot Opacity
          </label>
          <span className="text-xs font-mono-tabular font-semibold text-[#F5B041]">
            {opacityPct}%
          </span>
        </div>
        <input
          id={compact ? 'hud-player-opacity-slider' : 'modal-player-opacity-slider'}
          type="range"
          min={30}
          max={100}
          step={5}
          value={opacityPct}
          onChange={(e) => {
            const pct = Math.max(30, Math.min(100, Number(e.target.value) || 100));
            onChangeOpacity(Number((pct / 100).toFixed(2)));
          }}
          className="w-full h-2 rounded-lg appearance-none bg-[#1D2432] accent-[#D4A048] cursor-pointer"
        />
        <div className="flex items-center justify-between text-[10px] font-mono-tabular text-[#64748B] mt-1">
          <span>30% (Dim)</span>
          <span>Enemy shots stay 100%</span>
          <span>100%</span>
        </div>
      </div>
    </div>
  );
}
