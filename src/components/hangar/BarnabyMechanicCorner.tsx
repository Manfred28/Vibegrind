import { Wrench } from 'lucide-react';
import { useState } from 'react';
import { HANGAR_ASSETS } from './hangarAssets';

interface BarnabyMechanicCornerProps {
  line: string;
  bayLabel: string;
  onPoke: () => void;
}

export function BarnabyMechanicCorner({
  line,
  bayLabel,
  onPoke,
}: BarnabyMechanicCornerProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="relative rounded-xl border border-[#D4A048]/40 bg-gradient-to-r from-[#1D150F]/95 via-[#17120E]/92 to-[#121622]/90 shadow-[inset_0_1px_0_rgba(255,236,184,0.14),0_6px_18px_rgba(0,0,0,0.45)] px-3 py-2 sm:px-4 sm:py-2.5 flex items-center gap-3 overflow-hidden">
      {/* Subtle warm workshop lamp highlight on Barnaby's side */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-8 -top-10 w-44 h-44 rounded-full opacity-35"
        style={{
          background:
            'radial-gradient(circle, rgba(245, 176, 65, 0.36) 0%, transparent 70%)',
        }}
      />

      {/* Clickable Painted Barnaby Mechanic Portrait */}
      <button
        type="button"
        onClick={onPoke}
        title="Click Barnaby for a hangar tip"
        aria-label="Talk to Barnaby the Mechanic"
        className="group relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border-2 border-[#D4A048]/75 hover:border-[#FDE047] bg-[#241A11] shadow-[0_4px_12px_rgba(0,0,0,0.65)] shrink-0 cursor-pointer transition-transform active:scale-95"
      >
        {!imgFailed ? (
          <img
            src={HANGAR_ASSETS.barnabyMechanic}
            alt="Barnaby the Winghound holding a brass wrench inside the hangar"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-[50%_28%] scale-[1.12] group-hover:scale-[1.17] transition-transform duration-200"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#3A2716] to-[#1A120B] text-[#F5B041]">
            <Wrench className="w-6 h-6" />
          </div>
        )}
        {/* Tiny brass corner bolts */}
        <span className="pointer-events-none absolute top-1 left-1 w-1 h-1 rounded-full bg-[#FEF3C7]/70" />
        <span className="pointer-events-none absolute top-1 right-1 w-1 h-1 rounded-full bg-[#FEF3C7]/70" />
      </button>

      {/* Speech Plate */}
      <div className="relative z-10 min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[11px] leading-none mb-1">
          <span className="font-display font-bold text-[#F5C563] tracking-wide">
            Barnaby
          </span>
          <span aria-hidden="true" className="text-[#785C34]">·</span>
          <span className="text-[#C8B89C] font-medium">{bayLabel}</span>
        </div>
        <p className="text-xs sm:text-[13px] text-[#F4EFE6] leading-snug">
          &ldquo;{line}&rdquo;
        </p>
      </div>
    </div>
  );
}
