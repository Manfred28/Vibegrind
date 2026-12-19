import { AlertTriangle, Check, X } from 'lucide-react';
import {
  CRAFT_ORB_META,
  CRAFT_ORB_ORDER,
  isForgeToolTechniqueKnown,
  TECHNIQUE_UNKNOWN_LABEL,
} from '../../../game/craftOrbs';
import type { CraftOrbId, CraftOrbInventory, ForgeNoteId } from '../../../game/types';
import { CraftOrbIcon } from '../../CraftOrbIcon';
import { Term } from '../../Term';
import type { ForgeFeedback } from './forgeTypes';

interface OrbPickerProps {
  craftOrbs: CraftOrbInventory;
  totalOrbs: number;
  notes: readonly ForgeNoteId[];
  selectedOrbId: CraftOrbId;
  onSelectOrb: (orbId: CraftOrbId) => void;
  feedback: ForgeFeedback | null;
  onDismissFeedback: () => void;
}

/** Forge Tool Satchel: the eight tools, counts, and the last forge result strip. */
export function OrbPicker({
  craftOrbs,
  totalOrbs,
  notes,
  selectedOrbId,
  onSelectOrb,
  feedback,
  onDismissFeedback,
}: OrbPickerProps) {
  const selectedMeta = CRAFT_ORB_META[selectedOrbId];
  // Note-gated tools appear once one has dropped or the technique is known (progressive disclosure).
  const visibleTools = CRAFT_ORB_ORDER.filter(
    (id) => isForgeToolTechniqueKnown(id, notes) || (craftOrbs[id] ?? 0) > 0
  );
  return (
    <section className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-0.5">
        <div className="flex items-baseline gap-2.5">
          <h3 className="font-display text-sm sm:text-base font-bold text-[#FAF2E2]">
            <Term id="forge_tool">Forge Tool</Term> Satchel
          </h3>
          <span className="text-xs font-mono-tabular text-[#C7B79C]">{totalOrbs} banked</span>
        </div>
        <span className="text-xs text-[#C7B79C]">
          {totalOrbs === 0
            ? 'Earned from Endless Dark Bounty Contracts & rare Endless Dark Boss drops'
            : selectedMeta.shortRule}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {visibleTools.map((orbId) => {
          const meta = CRAFT_ORB_META[orbId];
          const count = craftOrbs[orbId] ?? 0;
          const isSelected = selectedOrbId === orbId;
          const known = isForgeToolTechniqueKnown(orbId, notes);
          return (
            <button
              key={orbId}
              type="button"
              onClick={() => onSelectOrb(orbId)}
              title={known ? meta.shortRule : `${meta.name}: ${TECHNIQUE_UNKNOWN_LABEL}`}
              className={`text-left px-2 sm:px-2.5 py-2 rounded-lg border transition-all flex items-center gap-1.5 sm:gap-2 min-h-[58px] cursor-pointer ${
                isSelected
                  ? 'bg-gradient-to-b from-[#2E2214] to-[#1A130B] border-[#F5C563] ring-1 ring-[#F5B041]/60 shadow-md'
                  : !known
                    ? 'bg-[#110E0B]/80 border-dashed border-[#5A4527]/70 hover:border-[#D4A048]'
                    : count > 0
                      ? 'bg-[#17120D]/90 border-[#6B512D]/65 hover:border-[#D4A048] hover:bg-[#201810]'
                      : 'bg-[#110E0B]/75 border-[#3A2D1C]/50 opacity-55 hover:opacity-80'
              }`}
            >
              <CraftOrbIcon
                orbId={orbId}
                className={`w-6 h-6 sm:w-7 sm:h-7 shrink-0 ${known ? '' : 'opacity-70'}`}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-1">
                  <span
                    className={`text-[11.5px] sm:text-xs font-semibold leading-tight break-words ${
                      count > 0 || isSelected ? meta.textClass : 'text-[#A89A84]'
                    }`}
                  >
                    {meta.name}
                  </span>
                  <span className="font-mono-tabular text-[11px] sm:text-xs font-bold text-[#FAF2E2] shrink-0">
                    ×{count}
                  </span>
                </div>
                <div
                  className={`text-[10px] sm:text-[10.5px] truncate mt-0.5 ${
                    known ? 'text-[#A89A84]' : 'italic text-[#C7B79C]'
                  }`}
                >
                  {known ? meta.scopeLabel : 'Technique unknown'}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`px-3 py-2 rounded-md border flex items-center justify-between gap-2 text-xs ${
            feedback.ok
              ? 'bg-emerald-950/45 border-emerald-400/50 text-emerald-200'
              : 'bg-rose-950/45 border-rose-500/50 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {feedback.ok ? (
              <Check className="w-3.5 h-3.5 shrink-0 text-emerald-300" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-300" />
            )}
            <span className="leading-snug truncate">{feedback.message}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss forge message"
            onClick={onDismissFeedback}
            className="p-0.5 text-current opacity-70 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </section>
  );
}
