import { BookOpen, ChevronDown, Lock } from 'lucide-react';
import { useState } from 'react';
import { FORGE_NOTE_META, FORGE_NOTE_ORDER } from '../../../game/forgeNotes';
import type { ForgeNoteId } from '../../../game/types';
import { Term } from '../../Term';

/**
 * "Buster's Forge Notes" drawer (§6.4). Shown only once the first page is recovered (§0.3).
 * Until *The Seal* is found it also carries the single locked line for the Masterwork bench.
 */
export function ForgeNotesDrawer({ notes }: { notes: readonly ForgeNoteId[] }) {
  const [open, setOpen] = useState(false);
  const recovered = FORGE_NOTE_ORDER.filter((id) => notes.includes(id)).length;
  return (
    <section className="rounded-xl border border-[#7E5D33]/55 bg-[#17110A]/90">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-2 cursor-pointer"
      >
        <span className="inline-flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#F5C563]" />
          <span className="font-display text-sm font-bold text-[#FAF2E2]">Buster&rsquo;s Forge Notes</span>
          <span className="text-xs text-[#C7B79C]">
            <span className="font-mono-tabular">{recovered}/{FORGE_NOTE_ORDER.length}</span> pages
          </span>
        </span>
        <ChevronDown className={`w-4 h-4 text-[#C7B79C] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-3.5 pb-3.5 space-y-2">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
            {FORGE_NOTE_ORDER.map((id) => {
              const meta = FORGE_NOTE_META[id];
              const found = notes.includes(id);
              return found ? (
                <article
                  key={id}
                  className="relative rounded-md p-3 bg-[#EADBB8] text-[#2B1D0E] shadow-[2px_3px_0_rgba(0,0,0,0.45)] rotate-[-0.4deg]"
                  style={{ clipPath: 'polygon(0 2%, 4% 0, 96% 1%, 100% 4%, 99% 97%, 95% 100%, 3% 99%, 0 95%)' }}
                >
                  <h4 className="font-display text-[13px] font-bold">{meta.title}</h4>
                  <div className="mt-1 space-y-0.5 font-serif italic text-[12px] leading-snug">
                    {meta.page.map((line) => (
                      <p key={line}>{line}</p>
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs font-semibold text-[#5B3A12] leading-snug">{meta.unlocks}</p>
                </article>
              ) : (
                <article
                  key={id}
                  className="rounded-md p-3 border border-dashed border-[#5A4527]/80 bg-[#110E0B]/80 text-[#A89A84]"
                >
                  <h4 className="font-display text-[13px] font-bold inline-flex items-center gap-1.5">
                    <Lock className="w-3 h-3" /> Missing page
                  </h4>
                  <p className="mt-1 text-xs leading-snug">Torn out. Rumoured to turn up in: {meta.source}.</p>
                </article>
              );
            })}
          </div>
          {!notes.includes('the_seal') && (
            <p className="text-xs text-[#C7B79C] leading-snug">
              <Lock className="inline w-3 h-3 mr-1 -mt-0.5" />
              <Term id="masterwork">Masterwork</Term> bench, the Winghound Seal: locked until Buster&rsquo;s last page turns up.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
