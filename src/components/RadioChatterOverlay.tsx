import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { RADIO_SPEAKERS, RadioSpeakerId } from '../game/radioChatter';
import type { ActiveRadioDisplay } from '../hooks/useRadioChatter';

interface SpeakerPortraitProps {
  speakerId: RadioSpeakerId;
  sizeClass?: string;
}

export function SpeakerPortrait({
  speakerId,
  sizeClass = 'w-12 h-12',
}: SpeakerPortraitProps) {
  const speaker = RADIO_SPEAKERS[speakerId];
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [speaker.portraitUrl]);

  return (
    <div
      className={`${sizeClass} relative shrink-0 rounded-md overflow-hidden bg-[#0E131D] border`}
      style={{ borderColor: `${speaker.borderHex}90` }}
    >
      {!failed ? (
        <img
          src={speaker.portraitUrl}
          alt={`${speaker.name}, ${speaker.role}`}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-center scale-[1.12]"
        />
      ) : (
        <div
          className="w-full h-full flex items-center justify-center font-display font-bold text-sm"
          style={{
            color: speaker.nameHex,
            background:
              'radial-gradient(circle at 35% 30%, rgba(212,160,72,0.22), rgba(14,19,29,0.96))',
          }}
        >
          {speaker.initials}
        </div>
      )}
    </div>
  );
}

interface RadioChatterOverlayProps {
  chatter: ActiveRadioDisplay;
  isTouchDevice: boolean;
  onDismiss: () => void;
}

export function RadioChatterOverlay({
  chatter,
  isTouchDevice,
  onDismiss,
}: RadioChatterOverlayProps) {
  const speaker = RADIO_SPEAKERS[chatter.line.speaker];
  const remainingFrac = Math.max(
    0,
    Math.min(1, 1 - chatter.elapsedSec / Math.max(0.1, chatter.durationSec))
  );

  return (
    <div
      key={`${chatter.transmissionId}_${chatter.lineIndex}`}
      role="status"
      aria-live="polite"
      className="pointer-events-none radio-chatter-enter relative w-full max-w-full sm:max-w-[412px] rounded-lg bg-[#111622]/88 backdrop-blur-[3px] border overflow-hidden shadow-lg shadow-black/45"
      style={{ borderColor: `${speaker.borderHex}66` }}
    >
      <div className="flex items-start gap-2.5 px-2.5 py-2 sm:px-3 sm:py-2.5">
        <SpeakerPortrait
          speakerId={chatter.line.speaker}
          sizeClass="w-10 h-10 sm:w-12 sm:h-12"
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2 mb-0.5">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span
                className="font-display text-[12.5px] sm:text-[13px] font-semibold leading-tight truncate"
                style={{ color: speaker.nameHex }}
              >
                {speaker.name}
              </span>
              <span
                aria-hidden="true"
                className="hidden sm:inline text-[10px] text-[#475569]"
              >
                ·
              </span>
              <span className="hidden sm:inline text-[10.5px] text-[#9AA5B8] truncate">
                {speaker.role}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 text-[9.5px] font-mono-tabular text-[#9AA5B8]">
              {/* Subtle analog transceiver VU signal bars */}
              <span
                aria-hidden="true"
                className="inline-flex items-end gap-[2px] h-2.5 pr-0.5 opacity-80"
              >
                {[0, 140, 280, 90].map((delayMs, idx) => (
                  <span
                    key={idx}
                    className="radio-vu-bar w-[2px] h-full rounded-[0.5px]"
                    style={{
                      backgroundColor: speaker.borderHex,
                      animationDelay: `${delayMs}ms`,
                    }}
                  />
                ))}
              </span>
              {chatter.totalLines > 1 && (
                <span>
                  {chatter.lineIndex + 1}/{chatter.totalLines}
                </span>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDismiss();
                }}
                aria-label="Dismiss radio chatter"
                title={
                  isTouchDevice
                    ? 'Dismiss radio chatter'
                    : 'Dismiss radio chatter (X)'
                }
                className={`pointer-events-auto inline-flex items-center justify-center rounded text-[#CBD5E1] hover:text-[#F4EFE6] hover:bg-white/10 transition-colors cursor-pointer ${
                  isTouchDevice
                    ? 'w-8 h-8 -mr-1.5 -mt-1.5'
                    : 'w-6 h-6 -mr-1 -mt-0.5'
                }`}
              >
                <X className={isTouchDevice ? 'w-4 h-4' : 'w-3.5 h-3.5'} aria-hidden="true" />
              </button>
            </div>
          </div>

          <p className="text-[12px] sm:text-[12.5px] leading-[1.38] text-[#F4EFE6] tracking-[0.005em]">
            {chatter.line.text}
          </p>
        </div>
      </div>

      {/* Subtle compositor-only reading progress hairline */}
      <div className="w-full h-[2px] bg-[#1E2636]/75 overflow-hidden">
        <div
          className="h-full origin-left transition-transform duration-75 ease-linear"
          style={{
            backgroundColor: speaker.borderHex,
            transform: `scaleX(${remainingFrac})`,
          }}
        />
      </div>
    </div>
  );
}
