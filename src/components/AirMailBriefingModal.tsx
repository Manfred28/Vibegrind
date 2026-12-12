import { Play, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AirMailBriefingSpec } from '../game/airMailBriefings';
import { HANGAR_ASSETS } from './hangar/hangarAssets';
import { SpeakerPortrait } from './RadioChatterOverlay';

export interface AirMailBriefingModalProps {
  briefing: AirMailBriefingSpec;
  onProceed: () => void;
  onCancel: () => void;
}

export function AirMailBriefingModal({
  briefing,
  onProceed,
  onCancel,
}: AirMailBriefingModalProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [clipboardBgFailed, setClipboardBgFailed] = useState(false);

  useEffect(() => {
    setHeroImgFailed(false);
  }, [briefing.imageUrl]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onProceed();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel, onProceed]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06080E]/86 p-3 sm:p-5 select-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="airmail-briefing-title"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[560px] rounded-2xl bg-[#14100C] border-2 border-[#C7923E]/70 shadow-[0_24px_64px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col"
      >
        {/* Top Illustrated Realm Header */}
        <div
          className="relative h-44 sm:h-52 w-full overflow-hidden border-b border-[#7E5B2B]/55"
          style={{ background: briefing.fallbackGradient }}
        >
          {!heroImgFailed && (
            <img
              src={briefing.imageUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#14100C] via-[#14100C]/35 to-[#090B12]/55"
          />

          {/* Top-right Close / Return */}
          <button
            type="button"
            onClick={onCancel}
            aria-label="Return to Campaign Map"
            className="absolute top-3 right-3 z-10 w-9 h-9 rounded-lg bg-[#0B0E17]/80 hover:bg-[#161C2C] border border-[#9E7739]/55 text-[#E5D7BE] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C563]"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Bottom-aligned Stamp + Realm Title */}
          <div className="absolute inset-x-0 bottom-0 z-10 px-5 pb-3.5 pt-8">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.14em] text-[#DFC9A1]">
              <span style={{ color: briefing.accentHex }}>
                {briefing.dispatchCode}
              </span>
              <span aria-hidden="true" className="text-[#8E7752]">
                ·
              </span>
              <span>{briefing.altitudeStamp}</span>
              <span aria-hidden="true" className="text-[#8E7752]">
                ·
              </span>
              <span>{briefing.sectorStamp}</span>
            </div>
            <h2
              id="airmail-briefing-title"
              className="font-display text-2xl sm:text-[26px] font-bold text-[#FAF2E2] leading-tight mt-0.5 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]"
            >
              {briefing.title}
            </h2>
          </div>
        </div>

        {/* Lower Cockpit Clipboard Dispatch Body */}
        <div className="relative px-5 py-4 sm:px-6 sm:py-5">
          {!clipboardBgFailed && (
            <img
              src={HANGAR_ASSETS.cockpitClipboard}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() => setClipboardBgFailed(true)}
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-22"
            />
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#17120D]/92 via-[#13100D]/94 to-[#0D111A]/96"
          />

          <div className="relative z-10 space-y-4">
            <div className="flex items-start gap-3.5 sm:gap-4">
              <div className="mt-0.5 shrink-0">
                <SpeakerPortrait
                  speakerId="barnaby"
                  mood={briefing.mood}
                  sizeClass="w-16 h-16 sm:w-[72px] sm:h-[72px]"
                  speaking
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B8A485]">
                  <span className="font-bold text-[#F5B041]">Barnaby</span>
                  <span aria-hidden="true" className="text-[#6E5C43]">
                    ·
                  </span>
                  <span>Flight Log</span>
                </div>
                <p className="text-sm sm:text-[15px] leading-relaxed text-[#F4EFE6]">
                  &ldquo;{briefing.body}&rdquo;
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#5B4326]/55 flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono-tabular text-[11px] text-[#9E9484]">
                Space / Enter to launch · Esc to return
              </span>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onCancel}
                  className="wh-btn-steel min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C563]"
                >
                  Back
                </button>
                <button
                  type="button"
                  autoFocus
                  onClick={onProceed}
                  className="wh-btn-brass min-h-[44px] px-5 py-2 rounded-lg font-display font-bold text-sm tracking-wide inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C563]"
                >
                  <Play className="w-4 h-4 fill-current text-[#231405]" />
                  <span>{briefing.ctaLabel}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
