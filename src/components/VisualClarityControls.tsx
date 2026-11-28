import { VisualSettings } from '../game/types';

interface VisualClarityControlsProps {
  settings: VisualSettings;
  onToggleOutlines: () => void;
  onChangeOpacity: (opacity: number) => void;
  compact?: boolean;
  layout?: 'stacked' | 'inline';
  idPrefix?: string;
}

export function VisualClarityControls({
  settings,
  onToggleOutlines,
  onChangeOpacity,
  compact = false,
  layout = 'stacked',
  idPrefix = 'visual',
}: VisualClarityControlsProps) {
  const opacityPct = Math.round(
    Math.max(30, Math.min(100, settings.playerProjectileOpacity * 100))
  );
  const sliderId = `${idPrefix}-player-opacity-slider`;

  if (layout === 'inline') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5">
        {/* Toggleable Subtle Bullet & Ground AoE Outlines */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={settings.projectileOutlines}
            aria-label="Toggle bullet and AoE outlines"
            onClick={onToggleOutlines}
            className={`relative inline-flex items-center shrink-0 w-10 h-5 rounded-full border transition-colors cursor-pointer ${
              settings.projectileOutlines
                ? 'bg-emerald-500/35 border-emerald-400/80'
                : 'bg-[#1D2432] border-[#384357]'
            }`}
          >
            <span
              className={`inline-block w-3.5 h-3.5 rounded-full transition-transform ${
                settings.projectileOutlines
                  ? 'translate-x-5 bg-emerald-300'
                  : 'translate-x-0.5 bg-[#9AA5B8]'
              }`}
            />
          </button>
          <div className="flex items-baseline gap-2 text-xs">
            <span className="font-semibold text-[#F4EFE6] whitespace-nowrap">
              Bullet Outlines
            </span>
            <span className="text-[11px] text-[#9AA5B8] whitespace-nowrap">
              <span className="text-emerald-300">Green</span> / <span className="text-rose-300">Red</span>
            </span>
          </div>
        </div>

        {/* Player Bullet & AoE Opacity Slider (30% - 100%) */}
        <div className="flex items-center gap-3 flex-1 min-w-[220px] max-w-[340px]">
          <label
            htmlFor={sliderId}
            className="text-xs font-semibold text-[#F4EFE6] whitespace-nowrap shrink-0"
          >
            Bullet Opacity
          </label>
          <input
            id={sliderId}
            type="range"
            min={30}
            max={100}
            step={5}
            value={opacityPct}
            onChange={(e) => {
              const pct = Math.max(30, Math.min(100, Number(e.target.value) || 100));
              onChangeOpacity(Number((pct / 100).toFixed(2)));
            }}
            className="flex-1 h-2 rounded-lg appearance-none bg-[#1D2432] accent-[#D4A048] cursor-pointer"
          />
          <span className="text-xs font-mono-tabular font-semibold text-[#F5B041] w-9 text-right shrink-0">
            {opacityPct}%
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={compact ? 'space-y-3' : 'space-y-3.5'}>
      {/* Toggleable Subtle Bullet & Ground AoE Outlines */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[#F4EFE6]">
            Bullet &amp; AoE Outlines
          </div>
          <div className="text-[11px] text-[#9AA5B8] leading-snug mt-0.5">
            <span className="text-emerald-300">Green</span> friendly
            {' · '}
            <span className="text-rose-300">Red</span> enemy
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={settings.projectileOutlines}
          aria-label="Toggle subtle bullet and AoE outlines"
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

      {/* Player Bullet & Friendly AoE Opacity Slider (30% - 100%) */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label
            htmlFor={sliderId}
            className="text-xs font-semibold text-[#F4EFE6]"
          >
            Player Bullet Opacity
          </label>
          <span className="text-xs font-mono-tabular font-semibold text-[#F5B041]">
            {opacityPct}%
          </span>
        </div>
        <input
          id={sliderId}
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
          <span>30%</span>
          <span>Enemies 100%</span>
          <span>100%</span>
        </div>
      </div>
    </div>
  );
}
