import { AlertTriangle, ChevronLeft, ChevronRight, Lock, X } from 'lucide-react';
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
import { ItemRarityBadge } from '../ItemRarityBadge';
import { MODULE_KIND_RING_STYLES } from './hangarAssets';
import {
  DragOrdnancePayload,
  formatModuleStatLines,
} from './moduleFormatting';
import { ModuleIcon } from './ModuleIcon';

export interface SocketSizing {
  diameter: string;
  iconSize: number;
  colClass: string;
  connectorMt: string;
  connectorW: string;
}

export interface SlotRowProps {
  slotIndices: number[];
  totalSlotCount: number;
  socketSizing: SocketSizing;
  equippedWeapon: WeaponItem;
  openSlots: Record<number, ModuleItem | null>;
  castPlan: CastPlan;
  readOnly: boolean;
  selectedSlot: number | null;
  selectedCargoId: string | null;
  activeOrbId?: CraftOrbId | null;
  tutorialHighlightSlotIndex?: number | null;
  firstDecayedSlotIndex: number | null;
  onSlotClick: (slotIndex: number) => void;
  onApplyOrbToSlot?: (slotIndex: number, isLocked: boolean) => void;
  onDropOnSlot: (targetSlot: number) => void;
  onSetDragPayload: (payload: DragOrdnancePayload) => void;
  onUnequipSlot: (slotIndex: number) => void;
  onClearSelection: () => void;
  onHoverModule: (mod: ModuleItem | null, slotIndex?: number | null) => void;
  sharedModSlotSet?: ReadonlySet<number>;
  sharedModEfficiencyPct?: number;
  splitTriggerSlotIndex?: number | null;
  className?: string;
}

export function SlotRow({
  slotIndices,
  totalSlotCount,
  socketSizing,
  equippedWeapon,
  openSlots,
  castPlan,
  readOnly,
  selectedSlot,
  selectedCargoId,
  activeOrbId = null,
  tutorialHighlightSlotIndex = null,
  firstDecayedSlotIndex,
  onSlotClick,
  onApplyOrbToSlot,
  onDropOnSlot,
  onSetDragPayload,
  onUnequipSlot,
  onClearSelection,
  onHoverModule,
  sharedModSlotSet,
  sharedModEfficiencyPct,
  splitTriggerSlotIndex = null,
  className,
}: SlotRowProps) {
  const isSlotOrbActive =
    !readOnly && activeOrbId !== null && activeOrbId !== 'add_socket';
  const activeOrbMeta = activeOrbId ? CRAFT_ORB_META[activeOrbId] : null;

  return (
    <div
      className={
        className ??
        'relative flex flex-nowrap items-start justify-start lg:justify-center overflow-x-auto lg:overflow-x-visible pb-1 pt-5 hangar-scroll'
      }
    >
      {slotIndices.map((idx, posInRow) => {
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
        const lane = castPlan.slotLane?.[idx];
        const laneAriaText =
          typeof lane === 'number' ? `, lane ${lane + 1}` : '';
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
        const compiledSlotNode =
          slottedMod?.kind === 'projectile'
            ? castPlan.slotCompiledNodes?.[idx]
            : undefined;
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
              ? 'border-[#FDE047] ring-2 ring-[#F5B041] shadow-[0_0_20px_rgba(245,176,65,0.75)] scale-105 cursor-pointer'
              : isValidTapTarget
                ? 'border-[#F5B041] ring-1 ring-[#D4A048]/80 shadow-[0_0_14px_rgba(212,160,72,0.5)] cursor-pointer'
                : calLag
                  ? 'border-purple-400 ring-2 ring-fuchsia-500/85 bg-[#240B3B]/90 shadow-[inset_0_0_14px_rgba(192,132,252,0.35),0_0_18px_rgba(168,85,247,0.75)] cursor-pointer'
                  : satInfo
                    ? 'border-amber-400/85 ring-1 ring-amber-500/55 shadow-[0_0_12px_rgba(245,158,11,0.35)] cursor-pointer'
                    : isUnused
                      ? 'border-amber-500/50 opacity-75 hover:opacity-100 cursor-pointer'
                      : isLocked
                        ? 'border-[#F5C563] ring-2 ring-[#D4A048]/75 ring-offset-1 ring-offset-[#120E0A] bg-[#261A0C]/92 shadow-[inset_0_0_14px_rgba(245,176,65,0.32),0_0_16px_rgba(212,160,72,0.48)] cursor-pointer'
                        : kindStyle
                          ? `${kindStyle.ringClass} cursor-pointer`
                          : 'border-dashed border-[#9C8057]/65 hover:border-[#F5C563] cursor-pointer';

        const shortStatLine = isUnused
          ? slottedMod?.applyDirection === 'backward'
            ? 'Needs prior shot'
            : 'Needs shot'
          : calLag
            ? `-${Math.round((1 - calLag.efficiencyMult) * 100)}% decay`
            : satInfo
              ? `${Math.round(satInfo.effectivenessMult * 100)}% eff (#${satInfo.ordinal})`
              : formatted
                ? formatted.coreLines[0] ?? ''
                : '';

        const handleActivateSocket = () => {
          if (isSlotOrbActive && onApplyOrbToSlot) {
            onApplyOrbToSlot(idx, isLocked);
            return;
          }
          onSlotClick(idx);
        };

        const nextSlotIdx =
          posInRow < slotIndices.length - 1 ? slotIndices[posInRow + 1] : null;

        return (
          <div
            key={idx}
            className={`flex items-start shrink-0 lg:shrink ${
              totalSlotCount >= 7 ? 'lg:flex-1 lg:min-w-0' : ''
            }`}
          >
            <div
              role="button"
              tabIndex={0}
              data-socket-index={idx}
              data-socket-lane={lane ?? 'stem'}
              data-tutorial-target={
                isTutorialTarget
                  ? 'ordnance-tutorial-slot'
                  : firstDecayedSlotIndex === idx
                    ? 'void-decay-slot'
                    : undefined
              }
              aria-label={
                slottedMod
                  ? `Socket ${idx + 1}${laneAriaText}: ${slottedMod.name} (${RARITY_META[slottedMod.rarity].label}, item level ${slottedMod.itemLevel})${depth > 0 && !isUnused ? `, part of trigger ${depth}` : ''}${isUnused ? ', does nothing yet' : ''}${isLocked ? ' (Riveted)' : ''}${isSelected ? ' (Selected)' : ''}`
                  : `Socket ${idx + 1}${laneAriaText}: Empty${isSelected ? ' (Selected)' : ''}`
              }
              aria-pressed={isSelected}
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
              onClick={handleActivateSocket}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleActivateSocket();
                }
              }}
              onMouseEnter={() => onHoverModule(slottedMod, idx)}
              onMouseLeave={() => onHoverModule(null, null)}
              onFocus={() => {
                if (slottedMod) onHoverModule(slottedMod, idx);
              }}
              onBlur={() => onHoverModule(null, null)}
              onContextMenu={(e) => {
                if (!readOnly && !isSlotOrbActive && !isLocked && slottedMod) {
                  e.preventDefault();
                  onUnequipSlot(idx);
                }
              }}
              className={`group flex flex-col items-center min-w-0 cursor-pointer focus:outline-none ${socketSizing.colClass}`}
            >
              {/* ROUND RECESSED MECHANICAL SOCKET */}
              <div
                title={
                  calLag
                    ? `Void-Decay: -${Math.round((1 - calLag.efficiencyMult) * 100)}% module power (${calLag.gapIlvl} iLvl behind). Upgrade in Forge or swap higher-iLvl drop.`
                    : satInfo
                      ? `Barrel Saturation: modifier #${satInfo.ordinal} on this projectile runs at ${Math.round(satInfo.effectivenessMult * 100)}% effectiveness. Split across a Trigger chain for 100%.`
                      : isLocked
                        ? 'Riveted Innate Socket: permanently bolted into this weapon chassis'
                        : undefined
                }
                className={`relative ${socketSizing.diameter} rounded-full border-[2.5px] wh-socket-well flex items-center justify-center transition-all duration-150 ${ringStateClass}`}
              >
                {/* Tutorial Callout OR Selected State Pill */}
                {isTutorialTarget && !isSlotOrbActive ? (
                  <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 z-20 px-2 py-0.5 rounded bg-[#F5B041] text-[#140D05] text-[9px] font-mono-tabular font-bold uppercase tracking-wide whitespace-nowrap shadow-md">
                    2. Click Socket
                  </span>
                ) : isSelected && !isSlotOrbActive ? (
                  <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 z-20 px-2 py-0.5 rounded bg-[#FDE047] text-[#140D05] text-[9px] font-mono-tabular font-bold uppercase tracking-wide whitespace-nowrap shadow-md">
                    Selected
                  </span>
                ) : null}

                {/* Subtle Inner Machined Ring (tinted purple on Void-Decay, brass-plate on Riveted) */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-[3px] rounded-full border ${
                    calLag
                      ? 'border-purple-300/65 bg-purple-600/20'
                      : isLocked
                        ? 'border-[#F5C563]/65 bg-[#F5B041]/10'
                        : 'border-[#F5D28B]/18'
                  }`}
                />

                {/* Physical Brass Rivet Studs on Riveted Innate Sockets */}
                {isLocked && (
                  <>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1 left-1 z-10 w-2 h-2 rounded-full bg-gradient-to-br from-[#FEF08A] via-[#D4A048] to-[#5C3D12] border border-[#2B1B07] shadow-sm"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1 right-1 z-10 w-2 h-2 rounded-full bg-gradient-to-br from-[#FEF08A] via-[#D4A048] to-[#5C3D12] border border-[#2B1B07] shadow-sm"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-1 left-1 z-10 w-2 h-2 rounded-full bg-gradient-to-br from-[#FEF08A] via-[#D4A048] to-[#5C3D12] border border-[#2B1B07] shadow-sm"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-1 right-1 z-10 w-2 h-2 rounded-full bg-gradient-to-br from-[#FEF08A] via-[#D4A048] to-[#5C3D12] border border-[#2B1B07] shadow-sm"
                    />
                  </>
                )}

                {/* Slot Index Stamp (Top-Left of Circle) */}
                <span
                  className={`pointer-events-none absolute -top-1.5 -left-1 z-10 min-w-[18px] h-[17px] px-1 rounded-full border text-[8.5px] font-mono-tabular font-bold flex items-center justify-center shadow ${
                    depth > 0 && slottedMod && !isUnused
                      ? 'bg-[#22152E] border-violet-400/80 text-violet-200'
                      : isLocked
                        ? 'bg-[#3A250C] border-[#FDE047] text-[#FEF08A]'
                        : 'bg-[#171310] border-[#7E6138] text-[#E6D6BC]'
                  }`}
                >
                  {idx + 1}
                </span>

                {/* Locked Padlock OR Quick Eject Button (Top-Right of Circle — >=36px mobile hit area) */}
                {isLocked ? (
                  <span
                    title="Riveted Innate Module (permanently bolted into this weapon)"
                    className="pointer-events-none absolute -top-2 -right-1.5 z-10 w-5 h-5 rounded-full bg-[#3D270C] border-[1.5px] border-[#FDE047] flex items-center justify-center shadow-[0_0_8px_rgba(250,204,21,0.55)]"
                  >
                    <Lock className="w-3 h-3 text-[#FEF08A]" />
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
                      className="absolute -top-3.5 -right-3.5 sm:-top-2 sm:-right-2 z-20 w-9 h-9 sm:w-6 sm:h-6 rounded-full flex items-center justify-center cursor-pointer group/eject"
                    >
                      <span className="w-6 h-6 sm:w-5 sm:h-5 rounded-full bg-[#1C1414]/95 group-hover/eject:bg-rose-700 border border-[#7E634C] group-hover/eject:border-rose-300 text-[#E6D6C5] group-hover/eject:text-white flex items-center justify-center transition-colors shadow">
                        <X className="w-3 h-3 sm:w-2.5 sm:h-2.5" />
                      </span>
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
                  <span
                    className={`text-xs font-mono-tabular ${
                      isValidTapTarget
                        ? 'text-[#FDE047] font-bold'
                        : 'text-[#8E744F]/85'
                    }`}
                  >
                    +
                  </span>
                )}

                {/* Compact Rim iLvl / Saturation Stamp */}
                {slottedMod && (
                  <span
                    className={`pointer-events-none absolute -bottom-1.5 left-1/2 -translate-x-1/2 z-10 px-1.5 rounded text-[8.5px] font-mono-tabular font-bold leading-tight whitespace-nowrap shadow ${
                      calLag
                        ? 'bg-[#2B0F47] text-purple-100 border border-purple-400 shadow-[0_0_8px_rgba(192,132,252,0.65)]'
                        : satInfo
                          ? 'bg-[#2C1B0B] text-amber-200 border border-amber-400/80'
                          : isLocked
                            ? 'bg-[#2E1E0A] text-[#FEF08A] border border-[#E5B45D]/90'
                            : 'bg-[#120F0C]/95 text-[#E5D7BE]'
                    }`}
                  >
                    {calLag ? (
                      <span className="inline-flex items-center gap-0.5">
                        <AlertTriangle className="w-2.5 h-2.5 text-fuchsia-300" />
                        Lv {slottedMod.itemLevel}
                      </span>
                    ) : satInfo ? (
                      `${Math.round(satInfo.effectivenessMult * 100)}%`
                    ) : (
                      `Lv ${slottedMod.itemLevel}`
                    )}
                  </span>
                )}
              </div>

              {/* CLEAN FLOATING LABEL (CLICKABLE WITH SOCKET) DIRECTLY BENEATH EACH SOCKET */}
              <div className="mt-2.5 w-full px-0.5 text-center">
                {slottedMod ? (
                  <>
                    <div
                      className={`${
                        totalSlotCount >= 9 ? 'text-[9.5px]' : 'text-[10px]'
                      } font-semibold leading-[1.15] line-clamp-2 break-words drop-shadow-[0_1px_3px_rgba(0,0,0,0.98)] ${
                        kindStyle ? kindStyle.badgeTextClass : 'text-[#F5EFE2]'
                      }`}
                      title={slottedMod.name}
                    >
                      {slottedMod.name}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1">
                      <ItemRarityBadge
                        rarity={slottedMod.rarity}
                        size="2xs"
                        variant="short"
                      />
                      {splitTriggerSlotIndex === idx && !isUnused && (
                        <span
                          title="Split Trigger: launches every lane simultaneously."
                          className="inline-flex items-center px-1 py-[1px] rounded bg-[#14252E] border border-cyan-400/80 text-[7.5px] font-mono-tabular font-bold uppercase tracking-wider text-cyan-200 shadow-sm whitespace-nowrap"
                        >
                          Split
                        </span>
                      )}
                      {depth > 0 && !isUnused && !(sharedModSlotSet?.has(idx)) && (
                        <span
                          title={`Part of what Trigger ${depth} launches, not the gun's direct fire (chains stop at 3).`}
                          className="inline-flex items-center px-1 py-[1px] rounded bg-[#22152E] border border-violet-400/75 text-[7.5px] font-mono-tabular font-bold uppercase tracking-wider text-violet-200 shadow-sm whitespace-nowrap"
                        >
                          Trigger {depth}
                        </span>
                      )}
                      {isLocked && (
                        <span
                          title="Riveted Innate Module"
                          className="inline-flex items-center gap-0.5 px-1 py-[1px] rounded bg-[#2F200C] border border-[#F5B041]/85 text-[7.5px] font-mono-tabular font-bold uppercase tracking-wider text-[#FDE047] shadow-sm"
                        >
                          <Lock className="w-2 h-2 shrink-0" />
                          Riveted
                        </span>
                      )}
                    </div>
                    {sharedModSlotSet?.has(idx) && !isUnused && (
                      <div
                        className="text-[8.5px] font-mono-tabular leading-tight truncate mt-0.5 text-cyan-200 font-semibold drop-shadow-[0_1px_3px_rgba(0,0,0,0.98)]"
                        title={`Shared stem modifier: feeds every lane at ${sharedModEfficiencyPct ?? 85}% effectiveness.`}
                      >
                        feeds all lanes ({sharedModEfficiencyPct ?? 85}%)
                      </div>
                    )}
                    <div
                      className={`text-[9px] font-mono-tabular leading-tight truncate mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.98)] ${
                        isValidTapTarget
                          ? 'text-[#FDE047] font-semibold'
                          : isUnused
                            ? 'text-amber-300'
                            : calLag
                              ? 'text-purple-300 font-bold'
                              : satInfo
                                ? 'text-amber-200'
                                : 'text-[#DCD1BC]'
                      }`}
                      title={shortStatLine}
                    >
                      {isValidTapTarget ? 'Swap' : shortStatLine}
                    </div>
                    {compiledSlotNode &&
                      compiledSlotNode.critChance > 0 &&
                      !isUnused &&
                      !isValidTapTarget && (
                        <div
                          className="text-[8.5px] font-mono-tabular leading-tight truncate text-[#FDE047] drop-shadow-[0_1px_3px_rgba(0,0,0,0.98)]"
                          title={`Compiled Crit: ${Math.round(compiledSlotNode.critChance * 100)}% (${compiledSlotNode.critMult.toFixed(2)}×)`}
                        >
                          {Math.round(compiledSlotNode.critChance * 100)}% Crit
                          {compiledSlotNode.critMult > 1.76
                            ? ` · ${compiledSlotNode.critMult.toFixed(1)}×`
                            : ''}
                        </div>
                      )}
                  </>
                ) : (
                  <div
                    className={`text-[9.5px] font-mono-tabular drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                      isValidTapTarget
                        ? 'text-[#FDE047] font-semibold'
                        : 'text-[#9A876B]'
                    }`}
                  >
                    {isValidTapTarget
                      ? selectedCargoId
                        ? 'Seat here'
                        : 'Move here'
                      : 'Empty'}
                  </div>
                )}
              </div>
            </div>

            {/* SLIM BRASS FEED CONDUIT BETWEEN ADJACENT SOCKETS */}
            {nextSlotIdx !== null && (() => {
              const nextMod =
                equippedWeapon.lockedSlots[nextSlotIdx] ??
                openSlots[nextSlotIdx] ??
                null;
              const isBackwardFeed = nextMod?.applyDirection === 'backward';
              return (
                <div
                  aria-hidden="true"
                  className={`flex items-center -mx-0.5 shrink-0 ${socketSizing.connectorMt}`}
                >
                  <div
                    className={`h-[3.5px] ${socketSizing.connectorW} rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.8)] relative flex items-center justify-center ${
                      isBackwardFeed
                        ? 'bg-gradient-to-b from-violet-300 to-violet-700'
                        : 'bg-gradient-to-b from-[#E7BC6A] to-[#7D5317]'
                    }`}
                  >
                    {isBackwardFeed ? (
                      <ChevronLeft className="w-3 h-3 text-[#FDE047] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]" />
                    ) : (
                      <ChevronRight className="w-3 h-3 text-[#FFF5D6] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]" />
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        );
      })}
    </div>
  );
}
