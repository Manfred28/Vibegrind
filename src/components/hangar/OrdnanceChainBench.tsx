import { ArrowRight, Lock, X } from 'lucide-react';
import {
  CastPlan,
  ModuleItem,
  RARITY_META,
  WeaponItem,
} from '../../game/types';
import { ItemLevelBadge } from '../ItemLevelBadge';
import { DragOrdnancePayload, formatModuleStat } from './moduleFormatting';

interface OrdnanceChainBenchProps {
  equippedWeapon: WeaponItem;
  openSlots: Record<number, ModuleItem | null>;
  castPlan: CastPlan;
  readOnly: boolean;
  selectedSlot: number | null;
  selectedCargoId: string | null;
  inspectedModule: ModuleItem | null;
  onSlotClick: (slotIndex: number) => void;
  onDropOnSlot: (targetSlot: number) => void;
  onSetDragPayload: (payload: DragOrdnancePayload) => void;
  onQuickEquipModule: (moduleId: string) => void;
  onUnequipSlot: (slotIndex: number) => void;
  onClearSelection: () => void;
  onHoverModule: (mod: ModuleItem | null) => void;
}

export function OrdnanceChainBench({
  equippedWeapon,
  openSlots,
  castPlan,
  readOnly,
  selectedSlot,
  selectedCargoId,
  inspectedModule,
  onSlotClick,
  onDropOnSlot,
  onSetDragPayload,
  onQuickEquipModule,
  onUnequipSlot,
  onClearSelection,
  onHoverModule,
}: OrdnanceChainBenchProps) {
  return (
    <section className="pt-5 border-t border-[#222A3A]">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div className="flex items-baseline gap-2">
          <h3 className="text-sm font-semibold text-[#F4EFE6]">Chain</h3>
          <span className="text-xs text-[#9AA5B8]">{equippedWeapon.name}</span>
        </div>
        <div className="flex items-center gap-2.5 text-xs font-mono-tabular text-[#9AA5B8]">
          <span>
            {(
              castPlan.blocks.length / Math.max(0.05, castPlan.totalCycleDuration)
            ).toFixed(1)}
            /s
          </span>
          {castPlan.blocks.length > 1 && (
            <>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span>{castPlan.totalCycleDuration.toFixed(2)}s cycle</span>
            </>
          )}
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span>Burst ~{castPlan.estimatedBurst}</span>
          {castPlan.maxDepth > 0 && (
            <>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span>Depth {castPlan.maxDepth}/3</span>
            </>
          )}
        </div>
      </div>

      {/* Active Selection Bar */}
      {!readOnly && (selectedCargoId || selectedSlot !== null) && (
        <div className="mb-3 px-3 py-2 rounded-lg bg-[#1A2232] border border-[#D4A048]/55 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#F4EFE6]">
            {selectedCargoId
              ? 'Tap an open slot to equip'
              : `Slot #${(selectedSlot ?? 0) + 1} — tap a slot to swap or a module below`}
          </span>
          <div className="flex items-center gap-2">
            {selectedCargoId && (
              <button
                type="button"
                onClick={() => {
                  onQuickEquipModule(selectedCargoId);
                  onClearSelection();
                }}
                className="min-h-[36px] px-3 py-1 rounded-md bg-[#D4A048] text-[#0B111E] font-semibold cursor-pointer whitespace-nowrap"
              >
                Quick Equip
              </button>
            )}
            {selectedSlot !== null && openSlots[selectedSlot] && (
              <button
                type="button"
                onClick={() => {
                  onUnequipSlot(selectedSlot);
                  onClearSelection();
                }}
                className="min-h-[36px] px-3 py-1 rounded-md bg-rose-950/70 border border-rose-500/50 text-rose-200 font-semibold cursor-pointer whitespace-nowrap"
              >
                Remove
              </button>
            )}
            <button
              type="button"
              onClick={onClearSelection}
              className="min-h-[36px] px-3 py-1 rounded-md bg-[#0E131D] border border-[#333A48] text-[#CBD5E1] cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Horizontal Left-to-Right Slot Strip */}
      <div className="flex flex-nowrap sm:flex-wrap items-stretch gap-2 overflow-x-auto pb-1.5 sm:pb-0 hangar-scroll">
        {Array.from({ length: equippedWeapon.totalSlots }).map((_, idx) => {
          const lockedMod = equippedWeapon.lockedSlots[idx];
          const slottedMod = lockedMod ?? openSlots[idx] ?? null;
          const isLocked = Boolean(lockedMod);
          const isSelected = selectedSlot === idx;
          const isValidTapTarget =
            !readOnly &&
            !isLocked &&
            (selectedCargoId !== null ||
              (selectedSlot !== null && selectedSlot !== idx));
          const depth = castPlan.slotDepths[idx] ?? 0;
          const isUnused = Boolean(slottedMod && castPlan.unusedSlots[idx]);
          const modMeta = slottedMod ? RARITY_META[slottedMod.rarity] : null;

          return (
            <div key={idx} className="flex items-center gap-1.5 shrink-0">
              <div
                draggable={!readOnly && !isLocked && Boolean(slottedMod)}
                onDragStart={() =>
                  onSetDragPayload({ source: 'slot', slotIndex: idx })
                }
                onDragOver={(e) => {
                  if (!readOnly && !isLocked) e.preventDefault();
                }}
                onDrop={() => onDropOnSlot(idx)}
                onClick={() => onSlotClick(idx)}
                onMouseEnter={() => onHoverModule(slottedMod)}
                onMouseLeave={() => onHoverModule(null)}
                onContextMenu={(e) => {
                  if (!readOnly && !isLocked && slottedMod) {
                    e.preventDefault();
                    onUnequipSlot(idx);
                  }
                }}
                className={`relative ${
                  equippedWeapon.totalSlots >= 9 ? 'w-[112px]' : 'w-[124px]'
                } min-h-[96px] p-2.5 rounded-lg border flex flex-col justify-between transition-colors ${
                  isLocked
                    ? 'bg-[#1D1812] border-[#D4A048]/70 cursor-pointer'
                    : isSelected
                      ? 'bg-[#1F283A] border-[#F5B041] ring-1 ring-[#F5B041] cursor-pointer'
                      : isValidTapTarget
                        ? 'bg-[#192335] border-[#D4A048] cursor-pointer'
                        : isUnused
                          ? 'bg-[#171720] border-amber-500/45 opacity-65 hover:opacity-100 cursor-pointer'
                          : slottedMod && modMeta
                            ? `bg-[#161D2B] ${modMeta.borderClass} hover:border-[#F5B041]/80 cursor-pointer`
                            : 'bg-[#0E131D] border-dashed border-[#2C3547] hover:border-[#D4A048]/55 cursor-pointer'
                }`}
              >
                {/* Slot Top Line */}
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono-tabular">
                  <span className="text-[#64748B]">
                    #{idx + 1}
                    {depth > 0 && slottedMod && !isUnused ? ` · T${depth}` : ''}
                  </span>
                  {isLocked ? (
                    <Lock className="w-3 h-3 text-[#D4A048]" />
                  ) : (
                    slottedMod &&
                    !readOnly && (
                      <button
                        type="button"
                        aria-label={`Remove slot ${idx + 1}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onUnequipSlot(idx);
                          if (selectedSlot === idx) onClearSelection();
                        }}
                        className="p-0.5 text-[#64748B] hover:text-rose-300 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )
                  )}
                </div>

                {/* Slot Center */}
                {slottedMod && modMeta ? (
                  <div className="my-1">
                    <div
                      className={`text-xs font-semibold leading-tight truncate ${
                        slottedMod.rarity === 'standard'
                          ? 'text-[#F4EFE6]'
                          : modMeta.textClass
                      }`}
                    >
                      {slottedMod.name}
                    </div>
                    <div className="flex items-center gap-1 mt-1">
                      <ItemLevelBadge level={slottedMod.itemLevel} size="xs" />
                      <span className={`text-[9px] font-medium truncate ${modMeta.textClass}`}>
                        {modMeta.label}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="my-auto text-center text-[11px] text-[#475569]">
                    Open
                  </div>
                )}

                {/* Slot Bottom Stat */}
                <div
                  className={`text-[10px] font-mono-tabular truncate ${
                    isUnused ? 'text-amber-300 font-medium' : 'text-[#9AA5B8]'
                  }`}
                >
                  {isUnused
                    ? 'Unused'
                    : slottedMod
                      ? formatModuleStat(slottedMod)
                      : ''}
                </div>
              </div>

              {idx < equippedWeapon.totalSlots - 1 && (
                <ArrowRight
                  className="w-3.5 h-3.5 text-[#D4A048]/40 shrink-0"
                  aria-hidden="true"
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Compact Compiled Sequence & Hover Line */}
      <div className="mt-3 px-3.5 py-2.5 rounded-lg bg-[#0D121C] border border-[#222B3B] space-y-1">
        {castPlan.summaryLines.map((line, i) => (
          <div
            key={i}
            className="text-xs font-mono-tabular text-[#CBD5E1] leading-snug"
          >
            {line}
          </div>
        ))}

        {castPlan.warnings.map((w, i) => (
          <div key={i} className="text-[11px] text-amber-300/90">
            {w}
          </div>
        ))}

        {/* Always-rendered fixed-height inspector strip (prevents hover layout shift / flicker) */}
        <div className="pt-2 mt-2 border-t border-[#1F2736] min-h-[44px] flex flex-col justify-center">
          {inspectedModule ? (
            (() => {
              const inspectedMeta = RARITY_META[inspectedModule.rarity];
              const bonusText =
                inspectedModule.bonusStats && inspectedModule.bonusStats.length > 0
                  ? inspectedModule.bonusStats.map((b) => b.label).join(' · ')
                  : inspectedModule.affixLabel;
              return (
                <div className="text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug">
                  <span
                    className={`font-semibold ${
                      inspectedModule.rarity === 'standard'
                        ? 'text-[#F4EFE6]'
                        : inspectedMeta.textClass
                    }`}
                  >
                    {inspectedModule.name}
                  </span>
                  <span className={`text-[10px] font-medium ${inspectedMeta.textClass}`}>
                    {inspectedMeta.label}
                  </span>
                  <ItemLevelBadge level={inspectedModule.itemLevel} size="xs" />
                  <span aria-hidden="true" className="text-[#475569]">·</span>
                  <span className="font-mono-tabular text-[#CBD5E1]">
                    {inspectedModule.summary}
                  </span>
                  {bonusText && (
                    <>
                      <span aria-hidden="true" className="text-[#475569]">·</span>
                      <span className="text-emerald-300 font-mono-tabular">
                        {bonusText}
                      </span>
                    </>
                  )}
                </div>
              );
            })()
          ) : (
            <div className="text-[11px] text-[#64748B]">
              Hover or tap any slot or cargo module to inspect full stats.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
