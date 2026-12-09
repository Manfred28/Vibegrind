import { AlertTriangle, ChevronRight, Eye, Hammer, Lock, X } from 'lucide-react';
import { useState } from 'react';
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
  HANGAR_ASSETS,
  MODULE_KIND_RING_STYLES,
  WORKSHOP_RARITY_TEXT,
} from './hangarAssets';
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
  B: 'text-[#D6C9B4]',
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
  const [mountImgFailed, setMountImgFailed] = useState(false);
  const [hoveredSlotIdx, setHoveredSlotIdx] = useState<number | null>(null);

  const isSlotOrbActive =
    !readOnly && activeOrbId !== null && activeOrbId !== 'add_socket';
  const activeOrbMeta = activeOrbId ? CRAFT_ORB_META[activeOrbId] : null;
  const decayedSlotIndices = Object.keys(castPlan.slotCalibrationLag ?? {})
    .map((k) => Number(k))
    .filter((idx) => Number.isInteger(idx))
    .sort((a, b) => a - b);
  const firstDecayedSlotIndex =
    decayedSlotIndices.length > 0 ? decayedSlotIndices[0] : null;
  const saturatedSlotIndices = Object.keys(castPlan.slotModifierSaturation ?? {})
    .map((k) => Number(k))
    .filter((idx) => Number.isInteger(idx))
    .sort((a, b) => a - b);

  // Dynamically scale circle diameter & rail tightness so 8–10 sockets fit on ONE single barrel row
  const slotCount = equippedWeapon.totalSlots;
  const socketSizing =
    slotCount >= 9
      ? {
          diameter: 'w-[48px] h-[48px] sm:w-[50px] sm:h-[50px]',
          iconSize: 24,
          colClass: 'w-[74px] sm:w-[78px] lg:w-auto lg:flex-1 lg:max-w-[92px]',
          connectorMt: 'mt-[21px] sm:mt-[22px]',
          connectorW: 'w-2 sm:w-2.5',
        }
      : slotCount >= 7
        ? {
            diameter: 'w-[54px] h-[54px] sm:w-[56px] sm:h-[56px]',
            iconSize: 28,
            colClass: 'w-[84px] sm:w-[90px] lg:w-auto lg:flex-1 lg:max-w-[104px]',
            connectorMt: 'mt-[24px] sm:mt-[25px]',
            connectorW: 'w-2.5 sm:w-3',
          }
        : {
            diameter: 'w-[62px] h-[62px] sm:w-[66px] sm:h-[66px]',
            iconSize: 34,
            colClass: 'w-[94px] sm:w-[106px]',
            connectorMt: 'mt-[28px] sm:mt-[30px]',
            connectorW: 'w-3.5 sm:w-4',
          };

  return (
    <section className="space-y-2.5">
      {/* Inspection Preview Banner */}
      {isInspectingPreview && (
        <div className="px-3.5 py-2 rounded-xl bg-[#1E1A14]/95 border border-[#D4A048]/65 shadow-lg shadow-black/45 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <Eye className="w-4 h-4 text-[#F5C563] shrink-0" />
            <span className="font-semibold text-[#FAF2E2]">
              Previewing {equippedWeapon.name}
            </span>
            <span className="text-[#CFC4B0]">
              Mounted weapon unchanged until equipped.
              {previewOverflowCount > 0 && (
                <strong className="text-amber-300 ml-1">
                  {previewOverflowCount} slotted module
                  {previewOverflowCount === 1 ? '' : 's'} would move to cargo.
                </strong>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {canEquipInspected && onEquipInspectedWeapon && (
              <button
                type="button"
                onClick={onEquipInspectedWeapon}
                className="wh-btn-brass min-h-[32px] px-3.5 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Mount Weapon
              </button>
            )}
            {onCancelInspect && (
              <button
                type="button"
                onClick={onCancelInspect}
                className="wh-btn-steel min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Back to Mounted
              </button>
            )}
          </div>
        </div>
      )}

      {/* High-Visibility Void-Decay Warning Strip */}
      {decayedSlotIndices.length > 0 && !isInspectingPreview && (
        <div className="px-3.5 py-2 rounded-xl bg-[#20132B]/95 border border-purple-400/75 shadow-lg shadow-purple-950/45 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <div className="min-w-0 leading-snug">
              <span className="font-semibold text-purple-200">
                Void-Decay ({decayedSlotIndices.length} socket
                {decayedSlotIndices.length === 1 ? '' : 's'})
              </span>
              <span className="text-[#DCE4F0] ml-1.5">
                Support modules more than 20 iLvl behind your Endless Dark weapon/projectile lose bonus power and add minor volley drag.
              </span>
            </div>
          </div>
          {!readOnly && onJumpToForge && (
            <button
              type="button"
              onClick={onJumpToForge}
              className="wh-btn-arcane min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>Open Forge</span>
            </button>
          )}
        </div>
      )}

      {/* Barrel Saturation Notice (4th+ stacked modifier feeding the same projectile) */}
      {saturatedSlotIndices.length > 0 && !isInspectingPreview && (
        <div className="px-3.5 py-2 rounded-xl bg-[#241A10]/95 border border-amber-500/60 shadow-lg shadow-black/45 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="min-w-0 leading-snug">
              <span className="font-semibold text-amber-200">
                Barrel Saturation ({saturatedSlotIndices.length} socket
                {saturatedSlotIndices.length === 1 ? '' : 's'})
              </span>
              <span className="text-[#DED3C1] ml-1.5">
                Stacking 4+ modifiers onto the same projectile tapers each extra support (#4: 80%, #5: 65%, #6: 50%). Split supports across a Trigger chain for full power.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Active Selection Bar */}
      {!readOnly && (selectedCargoId || selectedSlot !== null) && (
        <div className="px-3.5 py-2 rounded-xl bg-[#241B11]/95 border border-[#F5B041]/70 shadow-md shadow-black/45 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#F8EEDB] font-medium">
            {selectedCargoId
              ? 'Click any open brass socket along the barrel to seat this module'
              : `Socket #${(selectedSlot ?? 0) + 1} selected — click another socket to swap, or pick a crate below`}
          </span>
          <div className="flex items-center gap-2">
            {selectedCargoId && (
              <button
                type="button"
                onClick={() => {
                  onQuickEquipModule(selectedCargoId);
                  onClearSelection();
                }}
                className="wh-btn-brass min-h-[32px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Quick Seat
              </button>
            )}
            {selectedSlot !== null && openSlots[selectedSlot] && (
              <button
                type="button"
                onClick={() => {
                  onUnequipSlot(selectedSlot);
                  onClearSelection();
                }}
                className="wh-btn-crimson min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Eject
              </button>
            )}
            <button
              type="button"
              onClick={onClearSelection}
              className="wh-btn-steel min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          CENTERPIECE: PAINTED BIPLANE WEAPON MOUNT WITH SINGLE-ROW ROUND SOCKETS
         ===================================================================== */}
      <div className="relative rounded-2xl border border-[#A67C3E]/55 bg-[#120E0B] shadow-[0_14px_34px_rgba(0,0,0,0.7)] overflow-hidden">
        {/* Painted 1930s Biplane Nose & Horizontal Ordnance Cannon Backdrop */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {!mountImgFailed ? (
            <img
              src={HANGAR_ASSETS.planeMount}
              alt="Barnaby's crimson-and-brass biplane nose and horizontal cannon mount resting on hangar trestles"
              referrerPolicy="no-referrer"
              onError={() => setMountImgFailed(true)}
              className="w-full h-full object-cover object-[42%_48%] hangar-engine-hum opacity-90"
            />
          ) : (
            <div
              className="w-full h-full"
              style={{
                background:
                  'radial-gradient(ellipse at 35% 50%, rgba(153, 27, 27, 0.35), rgba(18, 14, 11, 0.96) 72%)',
              }}
            />
          )}

          {/* Warm overhead hangar lamp glow */}
          <div
            aria-hidden="true"
            className="absolute inset-0 hangar-lamp-breath"
            style={{
              background:
                'radial-gradient(ellipse at 52% 0%, rgba(253, 211, 108, 0.2), transparent 56%)',
            }}
          />

          {/* Soft vignette protecting top/bottom text while keeping the painted plane & barrel clearly visible */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#0D0A08]/82 via-[#100D0B]/28 to-[#0B0B0F]/92"
          />
        </div>

        {/* TOP HEADER OVERLAY (no boxed cards — direct engraved brass typography) */}
        <div className="relative z-10 px-4 sm:px-5 pt-3 pb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <WeaponIcon archetypeId={equippedWeapon.archetypeId} size={28} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-[#FAF2E2] drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                  {equippedWeapon.name}
                </h3>
                <ItemLevelBadge level={equippedWeapon.itemLevel} size="xs" />
                {isInspectingPreview && (
                  <span className="text-[11px] font-mono-tabular font-semibold text-[#F5C563]">
                    Preview
                  </span>
                )}
              </div>
              {equippedWeapon.specialtyName && (
                <div className="text-[11px] text-teal-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] leading-snug mt-0.5">
                  <strong className="text-teal-300">{equippedWeapon.specialtyName}</strong>
                  {equippedWeapon.specialtySummary && (
                    <span className="text-[#D4E3EE] ml-1.5">
                      · {equippedWeapon.specialtySummary}
                    </span>
                  )}
                </div>
              )}
              {actEval && (
                <div className="text-[11px] font-mono-tabular text-[#E3D8C5] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] leading-tight mt-0.5">
                  Act {actEval.actNumber} Tier{' '}
                  <strong className={TIER_TEXT_CLASSES[actEval.tier]}>
                    {actEval.tier}
                  </strong>{' '}
                  <span className="text-[#C7BA9F]">
                    · {actEval.verdictLabel} · {actEval.singleTargetDps} DPS · ~{actEval.actBossTtkSec}s Boss
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-[#EFE5D1] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
            <span className="text-[#F5C563] font-bold">
              {(
                castPlan.blocks.length / Math.max(0.05, castPlan.totalCycleDuration)
              ).toFixed(1)}
              /s
            </span>
            {castPlan.blocks.length > 1 && (
              <>
                <span aria-hidden="true" className="text-[#8B7351]">·</span>
                <span>{castPlan.totalCycleDuration.toFixed(2)}s volley</span>
              </>
            )}
            <span aria-hidden="true" className="text-[#8B7351]">·</span>
            <span>Burst ~{castPlan.estimatedBurst}</span>
            {castPlan.maxDepth > 0 && (
              <>
                <span aria-hidden="true" className="text-[#8B7351]">·</span>
                <span className="text-violet-300">Depth {castPlan.maxDepth}/3</span>
              </>
            )}
          </div>
        </div>

        {/* ===================================================================
            COMPACT SINGLE-ROW ROUND SOCKETS OVER THE MOUNTED GUN BARREL
           =================================================================== */}
        <div className="relative z-10 px-3 sm:px-5 pt-4 pb-5 sm:pt-6 sm:pb-7">
          <div className="flex items-center justify-between gap-2 mb-3 text-[10.5px] font-mono-tabular text-[#E5D2AE] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
            <span>Breech · Fires Left → Right</span>
            <span className="hidden sm:inline text-[#C9BA9F]">
              Drag, click to swap, or right-click to eject
            </span>
          </div>

          {/* Always ONE clean horizontal barrel rail (lg+ fits all 8–10 slots without wrapping; mobile scrolls smoothly) */}
          <div className="relative flex flex-nowrap items-start justify-start lg:justify-center overflow-x-auto lg:overflow-x-visible pb-1 pt-2 hangar-scroll">
            {Array.from({ length: slotCount }).map((_, idx) => {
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
              const calLag = slottedMod
                ? castPlan.slotCalibrationLag?.[idx]
                : undefined;
              const satInfo = slottedMod
                ? castPlan.slotModifierSaturation?.[idx]
                : undefined;
              const kindStyle = slottedMod
                ? MODULE_KIND_RING_STYLES[slottedMod.kind]
                : null;
              const formatted = slottedMod
                ? formatModuleStatLines(slottedMod)
                : null;
              const orbValidation =
                isSlotOrbActive && activeOrbId
                  ? isLocked
                    ? validateOrbOnLockedSlot(activeOrbId, equippedWeapon, idx)
                    : validateOrbOnOpenSlot(
                        activeOrbId,
                        equippedWeapon,
                        idx,
                        openSlots[idx]
                      )
                  : null;
              const isValidOrbTarget = Boolean(orbValidation?.valid);

              const ringStateClass = isSlotOrbActive
                ? isValidOrbTarget && activeOrbMeta
                  ? `${activeOrbMeta.borderClass} ring-2 ring-purple-300/80 shadow-[0_0_16px_rgba(192,132,252,0.5)] cursor-pointer`
                  : 'border-[#3A3530] opacity-40 cursor-not-allowed'
                : isTutorialTarget
                  ? 'border-[#FDE047] ring-2 ring-[#F5B041]/90 shadow-[0_0_18px_rgba(245,176,65,0.65)] cursor-pointer'
                  : isSelected
                    ? 'border-[#FDE047] ring-2 ring-[#F5B041] shadow-[0_0_18px_rgba(245,176,65,0.65)] scale-105 cursor-pointer'
                    : isValidTapTarget
                      ? 'border-[#F5B041] ring-1 ring-[#D4A048]/70 shadow-[0_0_14px_rgba(212,160,72,0.45)] cursor-pointer'
                      : calLag
                        ? 'border-amber-400 ring-1 ring-purple-400/80 shadow-[0_0_14px_rgba(192,132,252,0.45)] cursor-pointer'
                        : satInfo
                          ? 'border-amber-400/85 ring-1 ring-amber-500/55 shadow-[0_0_12px_rgba(245,158,11,0.35)] cursor-pointer'
                          : isUnused
                            ? 'border-amber-500/50 opacity-70 hover:opacity-100 cursor-pointer'
                            : isLocked
                              ? 'border-[#E5B45D] shadow-[0_0_12px_rgba(212,160,72,0.34)] cursor-pointer'
                              : kindStyle
                                ? `${kindStyle.ringClass} cursor-pointer`
                                : 'border-dashed border-[#9C8057]/65 hover:border-[#F5C563] cursor-pointer';

              const shortStatLine = isUnused
                ? 'Needs shot'
                : calLag
                  ? `-${Math.round((1 - calLag.efficiencyMult) * 100)}% lag`
                  : satInfo
                    ? `${Math.round(satInfo.effectivenessMult * 100)}% eff (#${satInfo.ordinal})`
                    : formatted
                      ? formatted.coreLines[0] ?? ''
                      : '';

              return (
                <div
                  key={idx}
                  className={`flex items-start shrink-0 lg:shrink ${
                    slotCount >= 7 ? 'lg:flex-1 lg:min-w-0' : ''
                  }`}
                >
                  <div
                    className={`flex flex-col items-center min-w-0 ${socketSizing.colClass}`}
                  >
                    {/* ROUND RECESSED MECHANICAL SOCKET */}
                    <div
                      data-tutorial-target={
                        isTutorialTarget
                          ? 'ordnance-tutorial-slot'
                          : firstDecayedSlotIndex === idx
                            ? 'void-decay-slot'
                            : undefined
                      }
                      title={
                        satInfo
                          ? `Barrel Saturation: modifier #${satInfo.ordinal} on this projectile runs at ${Math.round(satInfo.effectivenessMult * 100)}% effectiveness. Split across a Trigger chain for 100%.`
                          : undefined
                      }
                      draggable={
                        !readOnly && !isSlotOrbActive && !isLocked && Boolean(slottedMod)
                      }
                      onDragStart={() =>
                        onSetDragPayload({ source: 'slot', slotIndex: idx })
                      }
                      onDragOver={(e) => {
                        if (!readOnly && !isSlotOrbActive && !isLocked) {
                          e.preventDefault();
                        }
                      }}
                      onDrop={() => onDropOnSlot(idx)}
                      onClick={() => {
                        if (isSlotOrbActive && onApplyOrbToSlot) {
                          onApplyOrbToSlot(idx, isLocked);
                          return;
                        }
                        onSlotClick(idx);
                      }}
                      onMouseEnter={() => {
                        setHoveredSlotIdx(idx);
                        onHoverModule(slottedMod);
                      }}
                      onMouseLeave={() => {
                        setHoveredSlotIdx(null);
                        onHoverModule(null);
                      }}
                      onContextMenu={(e) => {
                        if (!readOnly && !isSlotOrbActive && !isLocked && slottedMod) {
                          e.preventDefault();
                          onUnequipSlot(idx);
                        }
                      }}
                      className={`group relative ${socketSizing.diameter} rounded-full border-[2.5px] wh-socket-well flex items-center justify-center transition-all duration-150 ${ringStateClass}`}
                    >
                      {/* Tutorial Callout Tag */}
                      {isTutorialTarget && !isSlotOrbActive && (
                        <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 z-20 px-2 py-0.5 rounded bg-[#F5B041] text-[#140D05] text-[9px] font-mono-tabular font-bold uppercase tracking-wide whitespace-nowrap shadow-md">
                          2. Click Socket
                        </span>
                      )}

                      {/* Subtle Inner Machined Ring */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-[3px] rounded-full border border-[#F5D28B]/18"
                      />

                      {/* Slot Index Stamp (Top-Left of Circle) */}
                      <span
                        className={`pointer-events-none absolute -top-1.5 -left-1 z-10 min-w-[18px] h-[17px] px-1 rounded-full border text-[8.5px] font-mono-tabular font-bold flex items-center justify-center shadow ${
                          depth > 0 && slottedMod && !isUnused
                            ? 'bg-[#22152E] border-violet-400/80 text-violet-200'
                            : isLocked
                              ? 'bg-[#2C1E0E] border-[#E5B45D] text-[#FDE047]'
                              : 'bg-[#171310] border-[#7E6138] text-[#E6D6BC]'
                        }`}
                      >
                        {idx + 1}
                        {depth > 0 && slottedMod && !isUnused ? `T${depth}` : ''}
                      </span>

                      {/* Locked Padlock OR Quick Eject Button (Top-Right of Circle) */}
                      {isLocked ? (
                        <span
                          title="Riveted Innate Module"
                          className="pointer-events-none absolute -top-1.5 -right-1 z-10 w-[18px] h-[18px] rounded-full bg-[#2E200E] border border-[#F5B041] flex items-center justify-center shadow"
                        >
                          <Lock className="w-2.5 h-2.5 text-[#FDE047]" />
                        </span>
                      ) : (
                        slottedMod &&
                        !readOnly && (
                          <button
                            type="button"
                            aria-label={`Remove slot ${idx + 1}`}
                            title="Eject module to cargo"
                            onClick={(e) => {
                              e.stopPropagation();
                              onUnequipSlot(idx);
                              if (selectedSlot === idx) onClearSelection();
                            }}
                            className="absolute -top-1.5 -right-1 z-10 w-[18px] h-[18px] rounded-full bg-[#1C1414]/95 hover:bg-rose-700 border border-[#6E5643] hover:border-rose-300 text-[#D6C5B2] hover:text-white flex items-center justify-center transition-colors cursor-pointer shadow opacity-80 group-hover:opacity-100"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        )
                      )}

                      {/* Center Module Icon or Empty Socket Chamber */}
                      {slottedMod ? (
                        <div className="relative flex items-center justify-center group-hover:scale-105 transition-transform">
                          <ModuleIcon
                            module={slottedMod}
                            size={socketSizing.iconSize}
                            framed={false}
                          />
                        </div>
                      ) : (
                        <span className="text-xs font-mono-tabular text-[#8E744F]/75">
                          +
                        </span>
                      )}

                      {/* Compact Rim iLvl / Saturation Stamp */}
                      {slottedMod && (
                        <span
                          className={`pointer-events-none absolute -bottom-1.5 left-1/2 -translate-x-1/2 z-10 px-1 rounded text-[8.5px] font-mono-tabular font-bold leading-tight whitespace-nowrap shadow ${
                            calLag
                              ? 'bg-purple-950 text-amber-200 border border-amber-400/80'
                              : satInfo
                                ? 'bg-[#2C1B0B] text-amber-200 border border-amber-400/80'
                                : 'bg-[#120F0C]/95 text-[#E5D7BE]'
                          }`}
                        >
                          {calLag ? (
                            <span className="inline-flex items-center gap-0.5">
                              <AlertTriangle className="w-2 h-2 text-amber-300" />
                              L{slottedMod.itemLevel}
                            </span>
                          ) : satInfo ? (
                            `${Math.round(satInfo.effectivenessMult * 100)}%`
                          ) : (
                            `L${slottedMod.itemLevel}`
                          )}
                        </span>
                      )}
                    </div>

                    {/* CLEAN FLOATING LABEL (NO RECTANGULAR BOX) DIRECTLY BENEATH EACH SOCKET */}
                    <div className="mt-2.5 w-full px-0.5 text-center">
                      {slottedMod ? (
                        <>
                          <div
                            className={`text-[10px] font-semibold leading-tight truncate drop-shadow-[0_1px_3px_rgba(0,0,0,0.98)] ${
                              kindStyle ? kindStyle.badgeTextClass : 'text-[#F5EFE2]'
                            }`}
                            title={slottedMod.name}
                          >
                            {slottedMod.name}
                          </div>
                          <div
                            className={`text-[9px] font-mono-tabular leading-tight truncate mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.98)] ${
                              isUnused
                                ? 'text-amber-300'
                                : calLag || satInfo
                                  ? 'text-amber-200'
                                  : 'text-[#DCD1BC]'
                            }`}
                            title={shortStatLine}
                          >
                            {shortStatLine}
                          </div>
                        </>
                      ) : (
                        <div className="text-[9.5px] font-mono-tabular text-[#9A876B] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                          Open
                        </div>
                      )}
                    </div>
                  </div>

                  {/* SLIM BRASS FEED CONDUIT BETWEEN ADJACENT SOCKETS */}
                  {idx < slotCount - 1 && (
                    <div
                      aria-hidden="true"
                      className={`flex items-center -mx-0.5 shrink-0 ${socketSizing.connectorMt}`}
                    >
                      <div
                        className={`h-[3.5px] ${socketSizing.connectorW} rounded-full bg-gradient-to-b from-[#E7BC6A] to-[#7D5317] shadow-[0_1px_3px_rgba(0,0,0,0.8)] relative flex items-center justify-center`}
                      >
                        <ChevronRight className="w-3 h-3 text-[#FFF5D6] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]" />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* STREAMLINED BOTTOM TELEMETRY & LIVE MODULE INSPECTOR STRIP */}
        <div className="relative z-10 px-4 sm:px-5 py-2.5 bg-gradient-to-t from-[#0A0B0F]/95 via-[#0E0D0C]/85 to-transparent space-y-1">
          {castPlan.summaryLines.map((line, i) => (
            <div
              key={i}
              className="text-[11.5px] font-mono-tabular text-[#E5DAC6] leading-snug"
            >
              {line}
            </div>
          ))}

          {castPlan.warnings.map((w, i) => (
            <div key={i} className="text-[11px] text-amber-300/95">
              {w}
            </div>
          ))}

          {/* Fixed-height inspector readout for hovered/selected socket or crate module */}
          <div className="pt-1.5 border-t border-[#D4A048]/18 min-h-[34px] flex flex-col justify-center">
            {inspectedModule ? (
              (() => {
                const inspectedMeta = RARITY_META[inspectedModule.rarity];
                const fmt = formatModuleStatLines(inspectedModule);
                const activeInspectedSlot = hoveredSlotIdx ?? selectedSlot;
                const inspectedSat =
                  activeInspectedSlot !== null
                    ? castPlan.slotModifierSaturation?.[activeInspectedSlot]
                    : undefined;
                return (
                  <div className="text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug">
                    <ModuleIcon module={inspectedModule} size={20} />
                    <span className="font-semibold text-[#FAF2E2]">
                      {inspectedModule.name}
                    </span>
                    <ItemLevelBadge level={inspectedModule.itemLevel} size="xs" />
                    <span className={KIND_ACCENTS[inspectedModule.kind]}>
                      {KIND_LABELS[inspectedModule.kind]}
                    </span>
                    <span className={WORKSHOP_RARITY_TEXT[inspectedModule.rarity]}>
                      · {inspectedMeta.label}
                    </span>
                    {inspectedSat && (
                      <>
                        <span aria-hidden="true" className="text-[#594B38]">·</span>
                        <span className="font-mono-tabular font-semibold text-amber-300">
                          Barrel Saturation #{inspectedSat.ordinal} ({Math.round(inspectedSat.effectivenessMult * 100)}% eff)
                        </span>
                      </>
                    )}
                    <span aria-hidden="true" className="text-[#594B38]">·</span>
                    <span className="font-mono-tabular text-[#E5DEC9]">
                      {fmt.coreLines.join(' · ')}
                    </span>
                    {fmt.bonusLines.length > 0 && (
                      <>
                        <span aria-hidden="true" className="text-[#594B38]">·</span>
                        <span className="font-mono-tabular text-emerald-300">
                          {fmt.bonusLines.join(' · ')}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true" className="text-[#594B38]">·</span>
                    <span className="text-[#B8B0A0]">
                      {inspectedModule.summary}
                    </span>
                  </div>
                );
              })()
            ) : (
              <div className="text-[11px] text-[#9A8E7C]">
                Hover or tap any round barrel socket or cargo crate below to inspect full chain stats.
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
