import { X } from 'lucide-react';
import { RELIC_SLOT_COUNT } from '../../game/defenseCatalog';
import { CompiledDefenseProfile, DefensiveRelicItem } from '../../game/types';
import { DefenseHoveredLine } from './CubeGlyph';
import { RelicIcon } from './RelicIcon';

interface RelicRackPanelProps {
  readOnly: boolean;
  equippedRelics: Array<DefensiveRelicItem | null>;
  profile: CompiledDefenseProfile;
  selectedRelicSlot: number | null;
  selectedRelicId: string | null;
  onRelicSlotClick: (slotIdx: number) => void;
  onUnequipRelicSlot: (slotIdx: number) => void;
  onHoverLine: (line: DefenseHoveredLine | null) => void;
}

export function RelicRackPanel({
  readOnly,
  equippedRelics,
  profile,
  selectedRelicSlot,
  selectedRelicId,
  onRelicSlotClick,
  onUnequipRelicSlot,
  onHoverLine,
}: RelicRackPanelProps) {
  return (
    <section>
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <h3 className="text-sm font-semibold text-[#F4EFE6]">Relics</h3>
        <span className="text-xs font-mono-tabular text-[#9AA5B8]">
          {profile.equippedRelics.length}/{RELIC_SLOT_COUNT}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {Array.from({ length: RELIC_SLOT_COUNT }).map((_, slotIdx) => {
          const relic = equippedRelics[slotIdx];
          const isSelected = selectedRelicSlot === slotIdx;
          const isTarget = !readOnly && selectedRelicId !== null;
          return (
            <div
              key={slotIdx}
              onClick={() => onRelicSlotClick(slotIdx)}
              onMouseEnter={() => {
                if (relic) {
                  onHoverLine({
                    title: `${relic.name} (${relic.routeTag})`,
                    detail: relic.summary,
                    accent: 'emerald',
                  });
                }
              }}
              onMouseLeave={() => onHoverLine(null)}
              className={`relative min-h-[88px] p-2.5 rounded-lg border flex flex-col justify-between transition-colors ${
                isSelected
                  ? 'bg-[#1D2B27] border-emerald-400 ring-1 ring-emerald-400 cursor-pointer'
                  : isTarget
                    ? 'bg-[#172826] border-[#D4A048] cursor-pointer'
                    : relic
                      ? 'bg-emerald-950/30 border-emerald-400/55 hover:border-emerald-300 cursor-pointer'
                      : 'bg-[#0E131D] border-dashed border-[#2C3547] hover:border-emerald-400/50 cursor-pointer'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-mono-tabular">
                <span className="text-emerald-300/90">
                  {relic ? relic.routeTag : `#${slotIdx + 1}`}
                </span>
                {relic && !readOnly && (
                  <button
                    type="button"
                    aria-label={`Remove relic ${slotIdx + 1}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onUnequipRelicSlot(slotIdx);
                    }}
                    className="p-0.5 text-[#64748B] hover:text-rose-300 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {relic ? (
                <div className="flex items-start gap-2 my-0.5">
                  <RelicIcon relicId={relic.relicId} size={26} className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[#F4EFE6] leading-tight truncate">
                      {relic.name}
                    </div>
                    <div className="text-[10px] text-[#9AA5B8] line-clamp-2 leading-snug mt-0.5">
                      {relic.summary}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="my-auto text-center text-[11px] text-[#475569]">
                  Empty
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
