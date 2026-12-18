import { useSettings } from '../contexts/SettingsContext';
import { VisualSettings } from '../game/types';

interface VisualClarityControlsProps {
  settings: VisualSettings;
  onToggleOutlines: () => void;
  onChangeOpacity: (opacity: number) => void;
  compact?: boolean;
  layout?: 'stacked' | 'inline';
  idPrefix?: string;
  highlightOpacitySlider?: boolean;
  onDismissOpacityHighlight?: () => void;
}

export function VisualClarityControls({
  settings,
  onToggleOutlines,
  onChangeOpacity,
  compact = false,
  layout = 'stacked',
  idPrefix = 'visual',
  highlightOpacitySlider = false,
  onDismissOpacityHighlight,
}: VisualClarityControlsProps) {
  const { toggleShowHitboxCore } = useSettings();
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
        <div
          className={`relative flex items-center gap-3 flex-1 min-w-[220px] max-w-[360px] transition-all ${
            highlightOpacitySlider
              ? 'px-2.5 py-1.5 rounded-lg bg-cyan-950/50 border border-cyan-400 ring-2 ring-cyan-400/75 shadow-[0_0_16px_rgba(34,211,238,0.4)]'
              : ''
          }`}
        >
          {highlightOpacitySlider && (
            <span className="pointer-events-none absolute -top-3 left-2.5 px-1.5 py-0.5 rounded bg-cyan-400 text-[#07131E] text-[9px] font-mono-tabular font-bold uppercase tracking-wide whitespace-nowrap shadow animate-pulse">
              Tip: Lower for Dense Volleys
            </span>
          )}
          <label
            htmlFor={sliderId}
            className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
              highlightOpacitySlider ? 'text-cyan-200' : 'text-[#F4EFE6]'
            }`}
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
            onPointerDown={() => {
              if (highlightOpacitySlider) onDismissOpacityHighlight?.();
            }}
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
            Shot &amp; Blast Outlines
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
          aria-label="Toggle subtle shot and blast outlines"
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

      {/* Optional hitbox overlay: shows exactly what can hurt Barnaby (outer wings are safe) */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[#F4EFE6]">Show Hitbox</div>
          <div className="text-[11px] text-[#9AA5B8] leading-snug mt-0.5">
            Only the small core and wing roots take hits; shots grazing the outer wings spark and miss.
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={settings.showHitboxCore}
          aria-label="Toggle hitbox overlay"
          onClick={toggleShowHitboxCore}
          className={`relative inline-flex items-center shrink-0 w-11 h-6 rounded-full border transition-colors cursor-pointer ${
            settings.showHitboxCore
              ? 'bg-emerald-500/35 border-emerald-400/80'
              : 'bg-[#1D2432] border-[#384357]'
          }`}
        >
          <span
            className={`inline-block w-4 h-4 rounded-full transition-transform ${
              settings.showHitboxCore ? 'translate-x-5 bg-emerald-300' : 'translate-x-1 bg-[#9AA5B8]'
            }`}
          />
        </button>
      </div>

      {/* Player Bullet & Friendly AoE Opacity Slider (30% - 100%) */}
      <div
        className={`relative transition-all ${
          highlightOpacitySlider
            ? 'p-2.5 rounded-lg bg-cyan-950/45 border border-cyan-400 ring-2 ring-cyan-400/75 shadow-[0_0_16px_rgba(34,211,238,0.38)]'
            : ''
        }`}
      >
        {highlightOpacitySlider && (
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[10px] font-mono-tabular font-bold uppercase tracking-wide text-cyan-300">
              Tip: Lower Shot Opacity for Dense Volleys
            </span>
            {onDismissOpacityHighlight && (
              <button
                type="button"
                onClick={onDismissOpacityHighlight}
                className="text-[10px] text-cyan-200/80 hover:text-cyan-100 underline cursor-pointer"
              >
                Dismiss
              </button>
            )}
          </div>
        )}
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label
            htmlFor={sliderId}
            className={`text-xs font-semibold ${
              highlightOpacitySlider ? 'text-cyan-200' : 'text-[#F4EFE6]'
            }`}
          >
            Friendly Shot Opacity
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
          onPointerDown={() => {
            if (highlightOpacitySlider) onDismissOpacityHighlight?.();
          }}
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
