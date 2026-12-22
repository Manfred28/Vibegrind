import { Wrench } from 'lucide-react';
import { useState } from 'react';
import {
  BarnabyHangarMood,
  getBarnabyPortraitForMood,
} from './hangarAssets';

interface BarnabyMechanicCornerProps {
  line: string;
  bayLabel: string;
  mood?: BarnabyHangarMood;
  onPoke: () => void;
}

export function BarnabyMechanicCorner({
  line,
  bayLabel,
  mood = 'preflight',
  onPoke,
}: BarnabyMechanicCornerProps) {
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const portrait = getBarnabyPortraitForMood(mood);
  const imgFailed = Boolean(failedUrls[portrait.url]);

  return (
    <div
      title={`Barnaby (${bayLabel}): "${line}"`}
      className="hidden sm:flex relative rounded-lg border border-[#D4A048]/35 bg-gradient-to-r from-[#1D150F]/92 via-[#17120E]/90 to-[#121622]/88 shadow-[inset_0_1px_0_rgba(255,236,184,0.12),0_3px_10px_rgba(0,0,0,0.35)] px-2.5 py-1.5 items-center gap-2.5 overflow-hidden"
    >
      {/* Subtle warm workshop / forge-hearth highlight matching Barnaby's expression */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-8 -top-10 w-36 h-36 rounded-full opacity-35 transition-opacity duration-200"
        style={{
          background: `radial-gradient(circle, ${portrait.lampGlowRgba} 0%, transparent 70%)`,
        }}
      />

      {/* Compact Clickable Painted Barnaby Mechanic Portrait */}
      <button
        type="button"
        onClick={onPoke}
        title="Click Barnaby for a hangar tip"
        aria-label="Talk to Barnaby the Mechanic"
        className={`group relative w-8 h-8 rounded-lg overflow-hidden border-[1.5px] bg-[#241A11] shadow-sm shrink-0 cursor-pointer transition-all duration-200 active:scale-95 ${
          portrait.expression === 'forge_goggles'
            ? 'border-amber-400/90 hover:border-[#FEF08A]'
            : portrait.expression === 'proud_grin'
              ? 'border-[#F5C563]/90 hover:border-[#FEF08A]'
              : 'border-[#D4A048]/75 hover:border-[#FDE047]'
        }`}
      >
        {!imgFailed ? (
          <img
            key={portrait.url}
            src={portrait.url}
            alt={portrait.alt}
            referrerPolicy="no-referrer"
            onError={() =>
              setFailedUrls((prev) => ({ ...prev, [portrait.url]: true }))
            }
            className={`w-full h-full object-cover ${portrait.objectPositionClass} ${portrait.scaleClass} transition-transform duration-200`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#3A2716] to-[#1A120B] text-[#F5B041]">
            <Wrench className="w-4 h-4" />
          </div>
        )}
      </button>

      {/* Single-line Speech Strip */}
      <div className="relative z-10 min-w-0 flex-1 flex items-baseline gap-2 text-xs leading-snug">
        <span className="font-display font-bold text-[#F5C563] tracking-wide shrink-0">
          Barnaby
        </span>
        <span className="text-[#F4EFE6] truncate">
          &ldquo;{line}&rdquo;
        </span>
      </div>
    </div>
  );
}
