import { Stamp, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { RADIO_SPEAKERS } from '../game/radioChatter';
import type { WarrantDossierSpec } from '../game/warrantDossier';
import { FactionCrest } from './FactionCrest';
import { HANGAR_ASSETS } from './hangar/hangarAssets';
import { SpeakerPortrait } from './RadioChatterOverlay';
import { Term } from './Term';

export interface WarrantDossierModalProps {
  dossier: WarrantDossierSpec;
  /** "Stamp the Chart": dismiss and jump to the contract's stage. */
  onStamp: () => void;
  /** Dismiss without navigating. */
  onClose: () => void;
}

/**
 * Warrant Dossier (BOUNTY_FORGE_WORKSHOP.md §4.5). Mount with `key={dossier.id}` so
 * image-failure state resets per dossier. Shares the Air-Mail Briefing
 * card's layout and palette, with a wax WARRANT stamp and the issuer's crest.
 */
export function WarrantDossierModal({ dossier, onStamp, onClose }: WarrantDossierModalProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [clipboardBgFailed, setClipboardBgFailed] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStamp();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onStamp]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06080E]/86 p-3 sm:p-5 select-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="warrant-dossier-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[560px] max-h-[94vh] rounded-2xl bg-[#14100C] border-2 shadow-[0_24px_64px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col"
        style={{ borderColor: `${dossier.accentHex}AA` }}
      >
        {/* Stage art header with WARRANT stamp */}
        <div
          className="relative h-[28vh] min-h-[96px] max-h-44 w-full shrink-0 overflow-hidden border-b border-[#7E5B2B]/55"
          style={{ background: dossier.fallbackGradient }}
        >
          {!heroImgFailed && (
            <img
              src={dossier.imageUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#14100C] via-[#14100C]/40 to-[#090B12]/55"
          />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close warrant dossier"
            className="absolute top-3 right-3 z-20 w-9 h-9 rounded-lg bg-[#0B0E17]/80 hover:bg-[#161C2C] border border-[#9E7739]/55 text-[#E5D7BE] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C563]"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Wax WARRANT stamp */}
          <div
            aria-hidden="true"
            className="absolute top-3.5 right-14 z-10 rotate-[6deg] px-2.5 py-1 rounded-sm border-2 font-display font-black text-sm tracking-[0.28em] uppercase bg-[#2A0D0D]/70"
            style={{ borderColor: '#E25A4A', color: '#F59A8A' }}
          >
            {dossier.stampLabel ?? 'Warrant'}
          </div>

          <div className="absolute inset-x-0 bottom-0 z-10 px-5 pb-3 pt-8 flex items-end gap-3">
            <div
              className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-md overflow-hidden border"
              style={{ borderColor: `${dossier.accentHex}AA` }}
            >
              <FactionCrest crestId={dossier.crestId} title={`${dossier.factionName} crest`} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.14em] text-[#DFC9A1]">
                <span style={{ color: dossier.accentHex }}>{dossier.factionName}</span>
                <span aria-hidden="true" className="text-[#8E7752]">·</span>
                <span>{dossier.stageCode}</span>
              </div>
              <h2
                id="warrant-dossier-title"
                className="font-display text-xl sm:text-2xl font-bold text-[#FAF2E2] leading-tight mt-0.5 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]"
              >
                Wanted: the <em className="not-italic" style={{ color: '#FDE68A' }}>{dossier.markName}</em>
              </h2>
              <div className="text-xs text-[#D8C7A6] leading-snug">
                <Term id="mark">Mark</Term>: {dossier.hullClass} over {dossier.stageName}
              </div>
              {dossier.caseFile && (
                <div className="text-[11px] font-mono-tabular uppercase tracking-[0.12em] text-[#FDE68A] mt-0.5">
                  <Term id="case_file">Case File</Term>: {dossier.caseFile.title} · {dossier.caseFile.stepLabel}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Clipboard body */}
        <div className="relative px-5 py-4 sm:px-6 sm:py-5 overflow-y-auto">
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

          <div className="relative z-10 space-y-3.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-tabular">
              <span className="px-1.5 py-0.5 rounded bg-[#1E1410] border border-[#7E5B2B]/70 text-[#F0DDB8]">
                {dossier.variantTitle}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-[#1E1410] border border-[#7E5B2B]/70 text-[#F0DDB8]">
                {dossier.mutatorName}
              </span>
              <span className="text-[#9E9484]">
                Issued by {dossier.issuerName}
              </span>
            </div>

            {dossier.lines.map((line, idx) => {
              const speaker = RADIO_SPEAKERS[line.speaker];
              const continues = idx > 0 && dossier.lines[idx - 1].speaker === line.speaker;
              return (
                <div
                  key={`${line.speaker}-${idx}`}
                  className={`flex items-start gap-3 ${continues ? '-mt-2' : ''}`}
                >
                  <div className="mt-0.5 shrink-0 w-11 sm:w-12">
                    {!continues && (
                      <SpeakerPortrait
                        speakerId={line.speaker}
                        mood={line.speaker === 'barnaby' ? 'talking' : 'neutral'}
                        sizeClass="w-11 h-11 sm:w-12 sm:h-12"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    {!continues && (
                      <div className="font-mono-tabular text-[11px] uppercase tracking-[0.12em]">
                        <span className="font-bold" style={{ color: speaker.nameHex }}>
                          {speaker.name}
                        </span>
                      </div>
                    )}
                    <p className="text-sm leading-relaxed text-[#F4EFE6]">&ldquo;{line.text}&rdquo;</p>
                  </div>
                </div>
              );
            })}

            <div className="pt-3 border-t border-[#5B4326]/55 flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono-tabular text-[11px] text-[#9E9484]">
                Space / Enter to {dossier.kind === 'case_file' ? 'launch' : 'stamp'} · Esc to close
              </span>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="wh-btn-steel min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C563]"
                >
                  Later
                </button>
                <button
                  type="button"
                  autoFocus
                  onClick={onStamp}
                  className="wh-btn-brass min-h-[44px] px-5 py-2 rounded-lg font-display font-bold text-sm tracking-wide inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C563]"
                >
                  <Stamp className="w-4 h-4 text-[#231405]" />
                  <span>{dossier.ctaLabel}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
