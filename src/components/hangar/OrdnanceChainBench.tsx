import { AlertTriangle, ArrowRight, Eye, Hammer, Lock, X } from 'lucide-react';
import type { ActBuildEvaluation } from '../../game/balanceAnalyzer';
import {
  CRAFT_ORB_META,
  validateOrbOnLockedSlot,
  validateOrbOnOpenSlot,
} from '../../game/craftOrbs';
import {
  CastPlan,
  CraftOrbId,
  ModuleItem,
  RARITY_META,
  WeaponItem,
} from '../../game/types';
import { ItemLevelBadge } from '../ItemLevelBadge';
import {
  DragOrdnancePayload,
  formatModuleStatLines,
  KIND_ACCENTS,
  KIND_LABELS,
} from './moduleFormatting';
import { ModuleIcon } from './ModuleIcon';
import { WeaponIcon } from './WeaponIcon';

interface OrdnanceChainBenchProps {
  equippedWeapon: WeaponItem;
  openSlots: Record<number, ModuleItem | null>;
  castPlan: CastPlan;
  actEval?: ActBuildEvaluation;
  readOnly: boolean;
  isInspectingPreview?: boolean;
  previewOverflowCount?: number;
  canEquipInspected?: boolean;
  onEquipInspectedWeapon?: () => void;
  onCancelInspect?: () => void;
  selectedSlot: number | null;
  selectedCargoId: string | null;
  activeOrbId?: CraftOrbId | null;
  tutorialHighlightSlotIndex?: number | null;
  inspectedModule: ModuleItem | null;
  onSlotClick: (slotIndex: number) => void;
  onApplyOrbToSlot?: (slotIndex: number, isLocked: boolean) => void;
  onDropOnSlot: (targetSlot: number) => void;
  onSetDragPayload: (payload: DragOrdnancePayload) => void;
  onQuickEquipModule: (moduleId: string) => void;
  onUnequipSlot: (slotIndex: number) => void;
  onClearSelection: () => void;
  onHoverModule: (mod: ModuleItem | null) => void;
  onJumpToForge?: () => void;
}

const TIER_TEXT_CLASSES: Record<ActBuildEvaluation['tier'], string> = {
  'S+': 'text-rose-300',
  S: 'text-amber-300',
  A: 'text-emerald-300',
  B: 'text-sky-300',
  C: 'text-slate-300',
  D: 'text-rose-400',
};

export function OrdnanceChainBench({
  equippedWeapon,
  openSlots,
  castPlan,
  actEval,
  readOnly,
  isInspectingPreview = false,
  previewOverflowCount = 0,
  canEquipInspected = false,
  onEquipInspectedWeapon,
  onCancelInspect,
  selectedSlot,
  selectedCargoId,
  activeOrbId = null,
  tutorialHighlightSlotIndex = null,
  inspectedModule,
  onSlotClick,
  onApplyOrbToSlot,
  onDropOnSlot,
  onSetDragPayload,
  onQuickEquipModule,
  onUnequipSlot,
  onClearSelection,
  onHoverModule,
  onJumpToForge,
}: OrdnanceChainBenchProps) {
  const isSlotOrbActive =
    !readOnly && activeOrbId !== null && activeOrbId !== 'add_socket';
  const activeOrbMeta = activeOrbId ? CRAFT_ORB_META[activeOrbId] : null;
  const decayedSlotIndices = Object.keys(castPlan.slotCalibrationLag ?? {})
    .map((k) => Number(k))
    .filter((idx) => Number.isInteger(idx))
    .sort((a, b) => a - b);
  const firstDecayedSlotIndex = decayedSlotIndices.length > 0 ? decayedSlotIndices[0] : null;

  return (
    <section className="pt-5 border-t border-[#222A3A]">
      {isInspectingPreview && (
        <div className="mb-3 px-3.5 py-2.5 rounded-lg bg-[#0F1D2E] border border-sky-400/60 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <Eye className="w-4 h-4 text-sky-300 shrink-0" />
            <span className="font-semibold text-sky-200">
              Inspecting {equippedWeapon.name}
            </span>
            <span className="text-[#CBD5E1]">
              Preview only — your equipped slots are unchanged.
              {previewOverflowCount > 0 && (
                <strong className="text-amber-300 ml-1">
                  {previewOverflowCount} slotted module{previewOverflowCount === 1 ? '' : 's'} would move to cargo on equip.
                </strong>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {canEquipInspected && onEquipInspectedWeapon && (
              <button
                type="button"
                onClick={onEquipInspectedWeapon}
                className="min-h-[34px] px-3 py-1 rounded-md bg-[#D4A048] hover:bg-[#E5B45D] text-[#0B111E] font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Equip Weapon
              </button>
            )}
            {onCancelInspect && (
              <button
                type="button"
                onClick={onCancelInspect}
                className="min-h-[34px] px-3 py-1 rounded-md bg-[#162235] hover:bg-[#1E2E47] border border-sky-400/40 text-sky-100 font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Back to Equipped
              </button>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold text-[#F4EFE6]">
            {isInspectingPreview ? 'Chain Preview' : 'Chain'}
          </h3>
          <WeaponIcon archetypeId={equippedWeapon.archetypeId} size={22} />
          <span className="text-xs text-[#9AA5B8]">{equippedWeapon.name}</span>
          {actEval && (
            <>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span className="text-xs font-mono-tabular text-[#CBD5E1]">
                Act {actEval.actNumber} Tier{' '}
                <strong className={TIER_TEXT_CLASSES[actEval.tier]}>
                  {actEval.tier}
                </strong>{' '}
                <span className="text-[#9AA5B8]">
                  ({actEval.verdictLabel} · {actEval.singleTargetDps} DPS · ~{actEval.actBossTtkSec}s Boss)
                </span>
              </span>
            </>
          )}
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
              <span>{castPlan.totalCycleDuration.toFixed(2)}s volley</span>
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

      {/* High-Visibility Void-Decay Warning Strip when any equipped support module lags >20 iLvl in Endless Dark */}
      {decayedSlotIndices.length > 0 && !isInspectingPreview && (
        <div className="mb-3 px-3.5 py-2.5 rounded-lg bg-[#1E1328] border border-purple-400/75 shadow-md shadow-purple-950/40 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <div className="min-w-0 leading-snug">
              <span className="font-semibold text-purple-200">
                Void-Decay Detected ({decayedSlotIndices.length} slot{decayedSlotIndices.length === 1 ? '' : 's'})
              </span>
              <span className="text-[#DCE4F0] ml-1.5">
                Support modules more than 20 iLvl behind your Endless Dark weapon/projectile lose bonus power (and triggers lose triggered payload scaling) plus add minor volley drag. Replace with deeper drops or upgrade via Temper Forge.
              </span>
            </div>
          </div>
          {!readOnly && onJumpToForge && (
            <button
              type="button"
              onClick={onJumpToForge}
              className="min-h-[34px] px-3 py-1 rounded-md bg-purple-400 hover:bg-purple-300 text-[#0E091A] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>Open Forge</span>
            </button>
          )}
        </div>
      )}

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

      {/* Horizontal Left-to-Right Slot Strip — Enlarged Cards with Always-Visible Stats */}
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
          const isTutorialTarget =
            !readOnly && !isLocked && tutorialHighlightSlotIndex === idx;
          const depth = castPlan.slotDepths[idx] ?? 0;
          const isUnused = Boolean(slottedMod && castPlan.unusedSlots[idx]);
          const calLag = slottedMod ? castPlan.slotCalibrationLag?.[idx] : undefined;
          const modMeta = slottedMod ? RARITY_META[slottedMod.rarity] : null;
          const formatted = slottedMod ? formatModuleStatLines(slottedMod) : null;
          const orbValidation =
            isSlotOrbActive && activeOrbId
              ? isLocked
                ? validateOrbOnLockedSlot(activeOrbId, equippedWeapon, idx)
                : validateOrbOnOpenSlot(activeOrbId, equippedWeapon, idx, openSlots[idx])
              : null;
          const isValidOrbTarget = Boolean(orbValidation?.valid);

          return (
            <div key={idx} className="flex items-center gap-1.5 shrink-0">
              <div
                data-tutorial-target={
                  isTutorialTarget
                    ? 'ordnance-tutorial-slot'
                    : firstDecayedSlotIndex === idx
                      ? 'void-decay-slot'
                      : undefined
                }
                draggable={!readOnly && !isSlotOrbActive && !isLocked && Boolean(slottedMod)}
                onDragStart={() =>
                  onSetDragPayload({ source: 'slot', slotIndex: idx })
                }
                onDragOver={(e) => {
                  if (!readOnly && !isSlotOrbActive && !isLocked) e.preventDefault();
                }}
                onDrop={() => onDropOnSlot(idx)}
                onClick={() => {
                  if (isSlotOrbActive && onApplyOrbToSlot) {
                    onApplyOrbToSlot(idx, isLocked);
                    return;
                  }
                  onSlotClick(idx);
                }}
                onMouseEnter={() => onHoverModule(slottedMod)}
                onMouseLeave={() => onHoverModule(null)}
                onContextMenu={(e) => {
                  if (!readOnly && !isSlotOrbActive && !isLocked && slottedMod) {
                    e.preventDefault();
                    onUnequipSlot(idx);
                  }
                }}
                className={`relative ${
                  equippedWeapon.totalSlots >= 9 ? 'w-[144px]' : 'w-[164px]'
                } min-h-[124px] p-2.5 rounded-lg border flex flex-col justify-between transition-all ${
                  isSlotOrbActive
                    ? isValidOrbTarget && activeOrbMeta
                      ? `${activeOrbMeta.bgClass} ${activeOrbMeta.borderClass} ring-2 ring-purple-300/75 cursor-pointer`
                      : 'bg-[#101420] border-[#222A3A] opacity-40 cursor-not-allowed'
                    : isTutorialTarget
                      ? 'bg-sky-950/45 border-sky-400 ring-2 ring-sky-400/85 shadow-[0_0_18px_rgba(56,189,248,0.45)] cursor-pointer'
                      : isLocked
                        ? calLag
                          ? 'bg-[#22152C] border-purple-400 ring-1 ring-amber-400/75 cursor-pointer'
                          : 'bg-[#1D1812] border-[#D4A048]/70 cursor-pointer'
                        : isSelected
                          ? 'bg-[#1F283A] border-[#F5B041] ring-1 ring-[#F5B041] cursor-pointer'
                          : isValidTapTarget
                            ? 'bg-[#192335] border-[#D4A048] cursor-pointer'
                            : isUnused
                              ? 'bg-[#171720] border-amber-500/45 opacity-70 hover:opacity-100 cursor-pointer'
                              : calLag
                                ? 'bg-[#22152C] border-purple-400 ring-1 ring-amber-400/80 shadow-[0_0_14px_rgba(192,132,252,0.32)] hover:border-amber-300 cursor-pointer'
                                : slottedMod && modMeta
                                  ? `bg-[#161D2B] ${modMeta.borderClass} hover:border-[#F5B041]/80 cursor-pointer`
                                  : 'bg-[#0E131D] border-dashed border-[#2C3547] hover:border-[#D4A048]/55 cursor-pointer'
                }`}
              >
                {isTutorialTarget && !isSlotOrbActive && (
                  <span className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 px-2 py-0.5 rounded bg-sky-400 text-[#07131E] text-[9px] font-mono-tabular font-bold uppercase tracking-wide whitespace-nowrap shadow-md">
                    2. Click to Equip
                  </span>
                )}
                {/* Compact Header: Slot #, Kind, iLvl, Remove/Lock */}
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono-tabular">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-[#64748B]">
                      #{idx + 1}
                      {depth > 0 && slottedMod && !isUnused ? `·T${depth}` : ''}
                    </span>
                    {slottedMod && (
                      <ItemLevelBadge level={slottedMod.itemLevel} size="xs" />
                    )}
                  </div>
                  {isLocked ? (
                    <Lock className="w-3 h-3 text-[#D4A048] shrink-0" />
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
                        className="p-0.5 text-[#64748B] hover:text-rose-300 cursor-pointer shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )
                  )}
                </div>

                {/* Module Name + Fitting Projectile Icon + Always-Visible Full Core & Bonus Stats */}
                {slottedMod && modMeta && formatted ? (
                  <div className="flex-1 flex flex-col justify-between mt-1 gap-1.5">
                    <div className="flex items-start gap-2">
                      <ModuleIcon
                        module={slottedMod}
                        size={28}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-xs font-semibold leading-tight ${
                            slottedMod.rarity === 'standard'
                              ? 'text-[#F4EFE6]'
                              : modMeta.textClass
                          }`}
                        >
                          {slottedMod.name}
                        </div>
                        <div className="text-[10px] mt-0.5 flex items-center gap-1 text-[#9AA5B8]">
                          <span className={KIND_ACCENTS[slottedMod.kind]}>
                            {KIND_LABELS[slottedMod.kind]}
                          </span>
                          <span aria-hidden="true" className="text-[#475569]">·</span>
                          <span className={modMeta.textClass}>{modMeta.label}</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-0.5 pt-1 border-t border-[#222B3B]/80">
                      {isUnused ? (
                        <div className="text-[10px] font-mono-tabular text-amber-300 font-medium">
                          Unused (needs projectile after)
                        </div>
                      ) : (
                        <>
                          <div className="text-[10px] font-mono-tabular text-[#CBD5E1] leading-snug">
                            {formatted.coreLines.join(' · ')}
                          </div>
                          {formatted.bonusLines.length > 0 && (
                            <div className="text-[10px] font-mono-tabular text-emerald-300 leading-snug">
                              {formatted.bonusLines.join(' · ')}
                            </div>
                          )}
                          {calLag && (
                            <div
                              title={`Endless Dark Void-Decay: iLvl ${slottedMod.itemLevel} sits ${calLag.gapIlvl} levels behind Lv ${calLag.referenceIlvl} (20-iLvl grace window). Weakens this ${slottedMod.kind === 'trigger' ? 'trigger payload' : 'module\'s bonuses'} by -${Math.round((1 - calLag.efficiencyMult) * 100)}% and adds mild cast-block drag. Replace or Temper Forge to restore 100%.`}
                              className="mt-1 px-1.5 py-0.5 rounded bg-purple-950/90 border border-amber-400/70 text-[9.5px] font-mono-tabular font-bold text-amber-200 leading-tight inline-flex items-center gap-1"
                            >
                              <AlertTriangle className="w-2.5 h-2.5 text-amber-300 shrink-0" />
                              <span>
                                Void-Decay · -{Math.round((1 - calLag.efficiencyMult) * 100)}%{' '}
                                {slottedMod.kind === 'trigger' ? 'Trig Dmg' : 'Mod'}
                              </span>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="my-auto text-center text-[11px] text-[#475569]">
                    Open Slot
                  </div>
                )}

                {orbValidation?.valid && activeOrbMeta && (
                  <div
                    className={`mt-1.5 pt-1 border-t border-white/15 text-[9.5px] font-mono-tabular font-semibold leading-tight ${activeOrbMeta.textClass}`}
                  >
                    {orbValidation.preview}
                  </div>
                )}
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

      {/* Compact Compiled Sequence & Detail Line */}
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

        {/* Fixed-height inspector description strip (for module rule details) */}
        <div className="pt-1.5 mt-1.5 border-t border-[#1F2736] min-h-[34px] flex flex-col justify-center">
          {inspectedModule ? (
            (() => {
              const inspectedMeta = RARITY_META[inspectedModule.rarity];
              return (
                <div className="text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug">
                  <ModuleIcon module={inspectedModule} size={22} />
                  <span
                    className={`font-semibold ${
                      inspectedModule.rarity === 'standard'
                        ? 'text-[#F4EFE6]'
                        : inspectedMeta.textClass
                    }`}
                  >
                    {inspectedModule.name}
                  </span>
                  <span aria-hidden="true" className="text-[#475569]">·</span>
                  <span className="text-[#CBD5E1]">
                    {inspectedModule.summary}
                  </span>
                </div>
              );
            })()
          ) : (
            <div className="text-[11px] text-[#64748B]">
              Positive +Dmg% modifiers stack additively; multicast &amp; penalty multipliers remain multiplicative.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
