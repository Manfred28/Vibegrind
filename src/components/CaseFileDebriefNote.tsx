import { BookOpen } from 'lucide-react';
import { FORGE_NOTE_META } from '../game/forgeNotes';
import { RADIO_SPEAKERS, type RadioSpeakerId } from '../game/radioChatter';
import type { CaseFileDebriefSummary } from '../game/types';
import { BrassScripIcon } from './BrassScripIcon';
import { Term } from './Term';

/**
 * Sortie debrief block for an authored Case File step (Phase 5): the step's debrief lines
 * (the reveal on a file's last step), first-clear Scrip and the recovered Forge Note.
 * Calm surface only (post-sortie), never in-combat text.
 */
export function CaseFileDebriefNote({ caseFile }: { caseFile: CaseFileDebriefSummary }) {
  return (
    <div className="rounded-lg border border-amber-300/45 bg-[#21170B]/80 px-2.5 py-2 space-y-1.5" aria-label="Case File debrief">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-[10.5px] font-mono-tabular uppercase tracking-wider text-[#FDE68A]">
          <Term id="case_file">Case File</Term> · {caseFile.fileTitle} · {caseFile.stepTitle}
        </span>
        {caseFile.fileCompleted && (
          <span className="px-1.5 py-0.5 rounded bg-[#F5C563]/15 border border-[#F5C563]/60 text-[10px] font-bold uppercase tracking-wide text-[#FDE68A]">
            File closed
          </span>
        )}
      </div>
      {caseFile.lines.map((line, i) => {
        const speaker = RADIO_SPEAKERS[line.speaker as RadioSpeakerId];
        return (
          <p key={i} className="text-[11.5px] leading-snug text-[#E9DFCB]">
            <span className="font-semibold" style={{ color: speaker?.nameHex ?? '#FDE68A' }}>
              {speaker?.name ?? line.speaker}:
            </span>{' '}
            &ldquo;{line.text}&rdquo;
          </p>
        );
      })}
      {(caseFile.scrip || caseFile.forgeNoteId) && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px]">
          {caseFile.scrip ? (
            <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-[#FDE047]">
              <BrassScripIcon size={12} />+{caseFile.scrip.toLocaleString()}
            </span>
          ) : null}
          {caseFile.forgeNoteId && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-amber-300/60 bg-amber-500/10 font-semibold text-amber-100">
              <BookOpen className="w-3 h-3" /> Buster&rsquo;s Forge Notes: {FORGE_NOTE_META[caseFile.forgeNoteId].title}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
