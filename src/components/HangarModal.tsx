import { ArrowRight, Crosshair, Lock, Shield, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import {
  CastPlan,
  CompiledDefenseProfile,
  DefenseGridState,
  DefensiveRelicItem,
  ModuleItem,
  ModuleKind,
  PowerCubeItem,
  RARITY_META,
  SortieMode,
  WeaponItem,
} from '../game/types';
import { DefenseBay } from './DefenseBay';
import { ItemLevelBadge } from './ItemLevelBadge';

interface HangarModalProps {
  mode: 'preflight' | 'mid_run_open' | 'mid_run_locked';
  sortieMode: SortieMode;
  weapons: WeaponItem[];
  equippedWeapon: WeaponItem;
  openSlots: Record<number, ModuleItem | null>;
  cargo: ModuleItem[];
  castPlan: CastPlan;
  defenseGrid: DefenseGridState;
  cubeCargo: PowerCubeItem[];
  equippedRelics: Array<DefensiveRelicItem | null>;
  relicCargo: DefensiveRelicItem[];
  defenseProfile: CompiledDefenseProfile;
  useDefenseTestKit: boolean;
  onToggleDefenseTestKit?: () => void;
  onSelectWeapon: (weaponId: string) => void;
  onAssignSlot: (slotIndex: number, moduleId: string) => void;
  onSwapSlots: (fromSlot: number, toSlot: number) => void;
  onUnequipSlot: (slotIndex: number) => void;
  onQuickEquipModule: (moduleId: string) => void;
  onAssignCubeCell: (cellIndex: number, cubeId: string) => void;
  onSwapCubeCells: (fromIndex: number, toIndex: number) => void;
  onUnequipCubeCell: (cellIndex: number) => void;
  onQuickEquipCube: (cubeId: string) => void;
  onAssignRelicSlot: (slotIndex: number, relicId: string) => void;
  onUnequipRelicSlot: (slotIndex: number) => void;
  onQuickEquipRelic: (relicId: string) => void;
  onClose: () => void;
  onLaunchSortie?: () => void;
}

const PILOT_PORTRAIT_URL =
  './src/assets/images/barnaby_pilot_portrait_1795805155837.jpg';

const KIND_LABELS: Record<ModuleKind, string> = {
  projectile: 'Projectile',
  modifier: 'Modifier',
  multicast: 'Multicast',
  trigger: 'Trigger',
};

const KIND_ACCENTS: Record<ModuleKind, string> = {
  projectile: 'text-amber-300',
  modifier: 'text-slate-200',
  multicast: 'text-emerald-300',
  trigger: 'text-sky-300',
};

export function HangarModal({
  mode,
  weapons,
  equippedWeapon,
  openSlots,
  cargo,
  castPlan,
  defenseGrid,
  cubeCargo,
  equippedRelics,
  relicCargo,
  defenseProfile,
  useDefenseTestKit,
  onToggleDefenseTestKit,
  onSelectWeapon,
  onAssignSlot,
  onSwapSlots,
  onUnequipSlot,
  onQuickEquipModule,
  onAssignCubeCell,
  onSwapCubeCells,
  onUnequipCubeCell,
  onQuickEquipCube,
  onAssignRelicSlot,
  onUnequipRelicSlot,
  onQuickEquipRelic,
  onClose,
  onLaunchSortie,
}: HangarModalProps) {
  const readOnly = mode === 'mid_run_locked';
  const [activeBay, setActiveBay] = useState<'ordnance' | 'defense'>('ordnance');
  const [cargoFilter, setCargoFilter] = useState<'all' | ModuleKind>('all');
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [selectedCargoId, setSelectedCargoId] = useState<string | null>(null);
  const [hoveredModule, setHoveredModule] = useState<ModuleItem | null>(null);
  const [dragPayload, setDragPayload] = useState<
    | { source: 'slot'; slotIndex: number }
    | { source: 'cargo'; moduleId: string }
    | null
  >(null);

  const filteredCargo =
    cargoFilter === 'all'
      ? cargo
      : cargo.filter((m) => m.kind === cargoFilter);

  const handleSlotClick = (slotIndex: number) => {
    if (readOnly) return;
    if (equippedWeapon.lockedSlots[slotIndex]) return;

    // If a cargo item was selected, place it directly into this open slot
    if (selectedCargoId) {
      onAssignSlot(slotIndex, selectedCargoId);
      setSelectedCargoId(null);
      setSelectedSlot(null);
      return;
    }

    // If another slot was selected, swap them!
    if (selectedSlot !== null) {
      if (selectedSlot === slotIndex) {
        setSelectedSlot(null);
      } else {
        onSwapSlots(selectedSlot, slotIndex);
        setSelectedSlot(null);
      }
      return;
    }

    // Otherwise select this slot (if occupied, user can swap or unequip)
    setSelectedSlot(slotIndex);
  };

  const handleCargoClick = (mod: ModuleItem) => {
    if (readOnly) return;
    if (selectedSlot !== null && !equippedWeapon.lockedSlots[selectedSlot]) {
      onAssignSlot(selectedSlot, mod.id);
      setSelectedSlot(null);
      setSelectedCargoId(null);
      return;
    }
    if (selectedCargoId === mod.id) {
      // Double-click / second click quick-equips into first empty open slot
      onQuickEquipModule(mod.id);
      setSelectedCargoId(null);
      return;
    }
    setSelectedCargoId(mod.id);
  };

  const handleDropOnSlot = (targetSlot: number) => {
    if (readOnly || !dragPayload) return;
    if (equippedWeapon.lockedSlots[targetSlot]) {
      setDragPayload(null);
      return;
    }
    if (dragPayload.source === 'slot') {
      if (dragPayload.slotIndex !== targetSlot) {
        onSwapSlots(dragPayload.slotIndex, targetSlot);
      }
    } else {
      onAssignSlot(targetSlot, dragPayload.moduleId);
    }
    setDragPayload(null);
    setSelectedSlot(null);
    setSelectedCargoId(null);
  };

  const weaponMeta = RARITY_META[equippedWeapon.rarity];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070B14]/82 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Hangar and Ordnance Workbench"
    >
      <div className="w-full max-w-[1140px] max-h-[92vh] flex flex-col rounded-xl bg-[#141923] border border-[#D4A048]/45 shadow-2xl shadow-black/70 overflow-hidden">
        {/* TOP HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-[#2A3242] bg-[#101520]">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg overflow-hidden border border-[#D4A048]/55 bg-[#1D2432] shrink-0">
              <img
                src={PILOT_PORTRAIT_URL}
                alt="Barnaby the Dog Ace"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover scale-110"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#F4EFE6] leading-tight">
                Ordnance Hangar &amp; Armory
              </h2>
              <div className="flex items-center gap-2 text-xs text-[#9AA5B8] mt-0.5">
                <span>
                  {mode === 'preflight'
                    ? 'Pre-Flight Outfitting'
                    : mode === 'mid_run_locked'
                      ? 'Locked Sortie · Inspection Only'
                      : 'Open Bench (POC) · Mid-Flight Refit'}
                </span>
                <span aria-hidden="true">·</span>
                <span>Order runs left-to-right</span>
              </div>
            </div>
          </div>

          {/* BAY SWITCHER + ACTION BUTTON */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0A0E17] border border-[#2B3446]">
              <button
                type="button"
                onClick={() => setActiveBay('ordnance')}
                className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  activeBay === 'ordnance'
                    ? 'bg-[#D4A048] text-[#0B111E]'
                    : 'text-[#CBD5E1] hover:text-[#F4EFE6]'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>Ordnance Chain</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveBay('defense')}
                className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  activeBay === 'defense'
                    ? 'bg-[#D4A048] text-[#0B111E]'
                    : 'text-[#CBD5E1] hover:text-[#F4EFE6]'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Defense Bay</span>
                {(cubeCargo.length > 0 || relicCargo.length > 0) && (
                  <span
                    className={`ml-0.5 text-[10px] font-mono-tabular ${
                      activeBay === 'defense' ? 'text-[#0B111E]/80' : 'text-emerald-300'
                    }`}
                  >
                    ({cubeCargo.length + relicCargo.length})
                  </span>
                )}
              </button>
            </div>

            {mode === 'preflight' && onLaunchSortie ? (
              <button
                type="button"
                onClick={onLaunchSortie}
                className="min-h-[42px] px-5 py-2 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Launch Sortie
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-5 py-2 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Resume Flight
              </button>
            )}
          </div>
        </div>

        {/* MAIN SCROLLABLE BODY */}
        <div className="flex-1 overflow-y-auto hangar-scroll p-6 space-y-6">
          {readOnly && (
            <div className="px-4 py-3 rounded-lg bg-[#1C2230] border border-[#D4A048]/35 text-xs text-[#E2E8F0] flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-[#D4A048] shrink-0" />
              <span>
                Your loadout is locked for this sortie. Weapons, modules, cubes, and relics scooped in the sky are banked below and ready to equip after the boss or on your next flight.
              </span>
            </div>
          )}

          {activeBay === 'defense' ? (
            <DefenseBay
              mode={mode}
              readOnly={readOnly}
              grid={defenseGrid}
              cubeCargo={cubeCargo}
              equippedRelics={equippedRelics}
              relicCargo={relicCargo}
              profile={defenseProfile}
              useTestKit={useDefenseTestKit}
              onToggleTestKit={onToggleDefenseTestKit}
              onAssignCubeCell={onAssignCubeCell}
              onSwapCubeCells={onSwapCubeCells}
              onUnequipCubeCell={onUnequipCubeCell}
              onQuickEquipCube={onQuickEquipCube}
              onAssignRelicSlot={onAssignRelicSlot}
              onUnequipRelicSlot={onUnequipRelicSlot}
              onQuickEquipRelic={onQuickEquipRelic}
            />
          ) : (
            <>

          {/* SECTION 1: WEAPON CHASSIS ARMORY */}
          <div className="rounded-lg bg-[#101520]/80 border border-[#242C3C] p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3.5">
              <div className="flex items-center gap-2.5">
                <h3 className="text-sm font-semibold text-[#F4EFE6]">
                  1. Weapon Chassis
                </h3>
                <span className="text-xs text-[#9AA5B8]">
                  ({weapons.length} in Armory)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-[#CBD5E1]">
                <span className="text-[#F5B041] font-semibold">Active Stats:</span>
                <ItemLevelBadge level={equippedWeapon.itemLevel} />
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span>{equippedWeapon.totalSlots} Slots</span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span>{equippedWeapon.baseStats.damageMult.toFixed(2)}× Dmg</span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span>{equippedWeapon.baseStats.cooldownMult.toFixed(2)}× Cycle</span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span>{equippedWeapon.baseStats.velocityMult.toFixed(2)}× Speed</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {weapons.map((wpn) => {
                const isEquipped = wpn.id === equippedWeapon.id;
                const meta = RARITY_META[wpn.rarity];
                const lockedCount = Object.keys(wpn.lockedSlots).length;
                return (
                  <button
                    key={wpn.id}
                    type="button"
                    disabled={readOnly}
                    onClick={() => onSelectWeapon(wpn.id)}
                    className={`relative text-left p-3.5 rounded-lg transition-all flex flex-col justify-between min-h-[104px] ${
                      isEquipped
                        ? 'bg-[#21293B] border-2 border-[#F5B041] ring-2 ring-[#F5B041]/30 shadow-lg shadow-black/40'
                        : 'bg-[#141A26] border border-[#2B3446] opacity-80 hover:opacity-100 hover:border-[#64748B]'
                    } ${readOnly ? 'cursor-default' : 'cursor-pointer'}`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-sm text-[#F4EFE6] truncate">
                            {wpn.name}
                          </span>
                          <ItemLevelBadge level={wpn.itemLevel} />
                        </div>
                        {isEquipped ? (
                          <span className="text-[11px] font-mono-tabular font-semibold text-[#F5B041] shrink-0">
                            Equipped
                          </span>
                        ) : (
                          <span className={`text-[11px] font-medium shrink-0 ${meta.textClass}`}>
                            {meta.label}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#9AA5B8] line-clamp-1">
                        {wpn.subtitle}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2.5 mt-2 border-t border-[#263042] text-[11px] font-mono-tabular text-[#CBD5E1]">
                      <div className="flex items-center gap-1.5">
                        <span>{wpn.totalSlots} slots</span>
                        <span aria-hidden="true" className="text-[#475569]">·</span>
                        <span>{lockedCount === 0 ? 'Open' : `${lockedCount} locked`}</span>
                        <span aria-hidden="true" className="text-[#475569]">·</span>
                        <span>{wpn.baseStats.damageMult.toFixed(2)}×</span>
                      </div>
                      {isEquipped && (
                        <span className={`text-[10px] font-sans font-medium ${meta.textClass}`}>
                          {meta.label}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SECTION 2: ORDERED ORDNANCE CHAIN */}
          <div className="rounded-lg bg-[#101520]/80 border border-[#242C3C] p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3.5">
              <div>
                <h3 className="text-sm font-semibold text-[#F4EFE6]">
                  2. Ordered Ordnance Chain ({equippedWeapon.name})
                </h3>
                <p className="text-xs text-[#9AA5B8] mt-0.5">
                  {readOnly
                    ? 'Locked chassis slots are riveted in brass; open slots execute left-to-right.'
                    : 'Tap or drag any open slot or module to place and swap. Place Modifiers/Multicasts before Projectiles, and Triggers right after a Projectile.'}
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-mono-tabular text-[#CBD5E1]">
                <span>Rate {(1 / castPlan.fireInterval).toFixed(1)} shots/s</span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span>Burst ~{castPlan.estimatedBurst}</span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span>Trigger Depth {castPlan.maxDepth}/3</span>
              </div>
            </div>

            {/* Mobile-Friendly Active Selection Action Bar */}
            {!readOnly && (selectedCargoId || selectedSlot !== null) && (
              <div className="mb-3 px-3.5 py-2.5 rounded-lg bg-[#1D2432] border border-[#D4A048]/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#F4EFE6]">
                  {selectedCargoId
                    ? 'Module selected — tap any highlighted Open Slot below to place it.'
                    : `Slot #${(selectedSlot ?? 0) + 1} selected — tap another Open Slot to swap, or pick a module from Cargo.`}
                </span>
                <div className="flex items-center gap-2">
                  {selectedCargoId && (
                    <button
                      type="button"
                      onClick={() => {
                        onQuickEquipModule(selectedCargoId);
                        setSelectedCargoId(null);
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-md bg-[#D4A048] text-[#0B111E] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Equip Next Open
                    </button>
                  )}
                  {selectedSlot !== null && openSlots[selectedSlot] && (
                    <button
                      type="button"
                      onClick={() => {
                        onUnequipSlot(selectedSlot);
                        setSelectedSlot(null);
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-md bg-rose-950/70 border border-rose-500/50 text-rose-200 font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Unequip Slot
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSlot(null);
                      setSelectedCargoId(null);
                    }}
                    className="min-h-[40px] px-3 py-1.5 rounded-md bg-[#111622] border border-[#333A48] text-[#CBD5E1] cursor-pointer whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Horizontal Left-to-Right Slot Strip (scrolls smoothly on phones) */}
            <div className="flex flex-nowrap sm:flex-wrap items-stretch gap-2 overflow-x-auto pb-2 sm:pb-0 hangar-scroll">
              {Array.from({ length: equippedWeapon.totalSlots }).map((_, idx) => {
                const lockedMod = equippedWeapon.lockedSlots[idx];
                const slottedMod = lockedMod ?? openSlots[idx] ?? null;
                const isLocked = Boolean(lockedMod);
                const isSelected = selectedSlot === idx;
                const isValidTapTarget =
                  !readOnly &&
                  !isLocked &&
                  ((selectedCargoId !== null) ||
                    (selectedSlot !== null && selectedSlot !== idx));
                const depth = castPlan.slotDepths[idx] ?? 0;
                const isUnused = Boolean(slottedMod && castPlan.unusedSlots[idx]);
                const modMeta = slottedMod ? RARITY_META[slottedMod.rarity] : null;

                return (
                  <div key={idx} className="flex items-center gap-1.5 shrink-0">
                    <div
                      draggable={!readOnly && !isLocked && Boolean(slottedMod)}
                      onDragStart={() =>
                        setDragPayload({ source: 'slot', slotIndex: idx })
                      }
                      onDragOver={(e) => {
                        if (!readOnly && !isLocked) e.preventDefault();
                      }}
                      onDrop={() => handleDropOnSlot(idx)}
                      onClick={() => handleSlotClick(idx)}
                      onMouseEnter={() => setHoveredModule(slottedMod)}
                      onContextMenu={(e) => {
                        if (!readOnly && !isLocked && slottedMod) {
                          e.preventDefault();
                          onUnequipSlot(idx);
                        }
                      }}
                      className={`relative w-[118px] min-h-[104px] p-2.5 rounded-lg border flex flex-col justify-between transition-colors ${
                        isLocked
                          ? 'bg-[#1F1A14] border-[#D4A048]/75 cursor-not-allowed'
                          : isSelected
                            ? 'bg-[#222B3D] border-[#F5B041] ring-1 ring-[#F5B041] cursor-pointer'
                            : isValidTapTarget
                              ? 'bg-[#1B2538] border-[#D4A048] cursor-pointer'
                              : isUnused
                                ? 'bg-[#181820] border-amber-500/45 opacity-65 hover:opacity-100 cursor-pointer'
                                : slottedMod
                                  ? 'bg-[#19202E] border-[#384357] hover:border-[#D4A048]/70 cursor-pointer'
                                  : 'bg-[#0F141F] border-dashed border-[#333D4F] hover:border-[#D4A048]/60 cursor-pointer'
                      }`}
                    >
                      {/* Slot top line */}
                      <div className="flex items-center justify-between gap-1 text-[10px] font-mono-tabular">
                        <span className="text-[#9AA5B8]">
                          #{idx + 1}
                          {depth > 0 && slottedMod && !isUnused ? ` · T${depth}` : ''}
                        </span>
                        {isLocked ? (
                          <span className="flex items-center gap-0.5 text-[#D4A048] font-semibold">
                            <Lock className="w-2.5 h-2.5" />
                            Innate
                          </span>
                        ) : (
                          slottedMod &&
                          !readOnly && (
                            <button
                              type="button"
                              aria-label={`Unequip slot ${idx + 1}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onUnequipSlot(idx);
                                if (selectedSlot === idx) setSelectedSlot(null);
                              }}
                              className="p-0.5 text-[#9AA5B8] hover:text-rose-300 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )
                        )}
                      </div>

                      {/* Slot center content */}
                      {slottedMod ? (
                        <div className="my-1">
                          <div className="text-xs font-semibold text-[#F4EFE6] leading-tight">
                            {slottedMod.name}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 text-[10px]">
                            <ItemLevelBadge level={slottedMod.itemLevel} size="xs" />
                            <span className={`font-sans truncate ${modMeta?.textClass}`}>
                              {modMeta?.label}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="my-auto text-center text-[11px] text-[#64748B]">
                          Open Slot
                        </div>
                      )}

                      {/* Slot bottom stat chip (clean unboxed mono) */}
                      <div
                        className={`text-[10px] font-mono-tabular truncate ${
                          isUnused ? 'text-amber-300 font-medium' : 'text-[#9AA5B8]'
                        }`}
                      >
                        {isUnused
                          ? 'Unused · No Shot'
                          : slottedMod
                            ? slottedMod.baseDamage
                              ? `${slottedMod.baseDamage} dmg${
                                  slottedMod.critChance
                                    ? ` · ${Math.round(slottedMod.critChance * 100)}% Crit`
                                    : slottedMod.zoneRadius
                                      ? ` · ${slottedMod.zoneRadius}px Zone`
                                      : slottedMod.proximityRadius
                                        ? ' · Airburst'
                                        : slottedMod.igniteDuration
                                          ? ' · Ignite'
                                          : slottedMod.chainJumps
                                            ? ` · Chain ×${slottedMod.chainJumps}`
                                            : slottedMod.bounceDamageRamp
                                              ? ' · Bounce+'
                                              : ''
                                }`
                              : slottedMod.castCount
                                ? `${slottedMod.castCount}× · ${(slottedMod.damageMult ?? 1).toFixed(2)}× dmg`
                                : slottedMod.triggerEvent
                                  ? `${
                                      slottedMod.triggerEvent === 'onHit'
                                        ? 'Hit'
                                        : slottedMod.triggerEvent === 'onKill'
                                          ? 'Kill'
                                          : '0.45s'
                                    } · ${(slottedMod.triggerDamageMult ?? 1).toFixed(2)}× dmg`
                                  : slottedMod.affixLabel ?? 'Modifier'
                            : 'Click / Drop'}
                      </div>
                    </div>

                    {idx < equippedWeapon.totalSlots - 1 && (
                      <ArrowRight
                        className="w-3.5 h-3.5 text-[#D4A048]/45 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Compiled Execution Plan Readout */}
            <div className="mt-3.5 p-3.5 rounded-lg bg-[#0E131D] border border-[#273042] space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#D4A048] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Compiled Firing Sequence
                </span>
                <div className={`flex items-center gap-1.5 text-[11px] ${weaponMeta.textClass}`}>
                  <span>{equippedWeapon.name}</span>
                  <ItemLevelBadge level={equippedWeapon.itemLevel} size="xs" />
                  <span aria-hidden="true" className="text-[#475569]">·</span>
                  <span>{weaponMeta.label}</span>
                </div>
              </div>

              {castPlan.summaryLines.map((line, i) => (
                <div
                  key={i}
                  className="text-xs font-mono-tabular text-[#E2E8F0] leading-relaxed"
                >
                  {line}
                </div>
              ))}

              {castPlan.warnings.map((w, i) => (
                <div key={i} className="text-xs text-amber-300/90">
                  Note: {w}
                </div>
              ))}

              {hoveredModule && (
                <div className="pt-2 mt-2 border-t border-[#222B3C] text-xs text-[#CBD5E1] flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#F4EFE6]">
                    {hoveredModule.name}
                  </span>
                  <ItemLevelBadge level={hoveredModule.itemLevel} size="xs" />
                  <span aria-hidden="true" className="text-[#475569]">·</span>
                  <span>{hoveredModule.summary}</span>
                  {hoveredModule.affixLabel && (
                    <>
                      <span aria-hidden="true" className="text-[#475569]">·</span>
                      <span className="text-emerald-300 font-mono-tabular">
                        {hoveredModule.affixLabel}
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* SECTION 3: CARGO HOLD (DROPPED MODULES) */}
          <div className="rounded-lg bg-[#101520]/80 border border-[#242C3C] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
              <div>
                <h3 className="text-sm font-semibold text-[#F4EFE6]">
                  3. Cargo Hold ({cargo.length} Unslotted Modules)
                </h3>
                <p className="text-xs text-[#9AA5B8]">
                  {readOnly
                    ? 'Modules collected during this sortie.'
                    : 'Drag onto an open slot, click to select then click a slot, or click twice to quick-equip.'}
                </p>
              </div>

              {/* Clean Segmented Filter Tabs */}
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0F141F] border border-[#293142]">
                {(['all', 'projectile', 'modifier', 'multicast', 'trigger'] as const).map(
                  (f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setCargoFilter(f)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        cargoFilter === f
                          ? 'bg-[#D4A048] text-[#0B111E]'
                          : 'text-[#9AA5B8] hover:text-[#F4EFE6]'
                      }`}
                    >
                      {f === 'all' ? 'All' : `${KIND_LABELS[f]}s`}
                    </button>
                  )
                )}
              </div>
            </div>

            {filteredCargo.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#9AA5B8] rounded-lg border border-dashed border-[#2A3242] bg-[#0F141F]/60">
                No modules in this category yet — down feline squadrons and fly over dropped brass canisters to collect more.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {filteredCargo.map((mod) => {
                  const meta = RARITY_META[mod.rarity];
                  const isSelected = selectedCargoId === mod.id;
                  return (
                    <div
                      key={mod.id}
                      draggable={!readOnly}
                      onDragStart={() =>
                        setDragPayload({ source: 'cargo', moduleId: mod.id })
                      }
                      onClick={() => handleCargoClick(mod)}
                      onMouseEnter={() => setHoveredModule(mod)}
                      className={`p-3 rounded-lg border transition-colors ${
                        isSelected
                          ? 'bg-[#222B3D] border-[#F5B041] ring-1 ring-[#F5B041]'
                          : 'bg-[#101520] border-[#293142] hover:border-[#D4A048]/65'
                      } ${readOnly ? 'opacity-85 cursor-default' : 'cursor-pointer'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F4EFE6] truncate">
                          {mod.name}
                        </span>
                        <ItemLevelBadge level={mod.itemLevel} />
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] mt-1">
                        <span className={KIND_ACCENTS[mod.kind]}>
                          {KIND_LABELS[mod.kind]}
                        </span>
                        <span aria-hidden="true" className="text-[#475569]">·</span>
                        <span className={meta.textClass}>{meta.label}</span>
                        <span aria-hidden="true" className="text-[#475569]">·</span>
                        <span className="font-mono-tabular text-[#9AA5B8]">{mod.shortCode}</span>
                        {mod.baseDamage ? (
                          <>
                            <span aria-hidden="true" className="text-[#475569]">·</span>
                            <span className="font-mono-tabular text-[#F4EFE6]">{mod.baseDamage} dmg</span>
                          </>
                        ) : mod.triggerDamageMult !== undefined ? (
                          <>
                            <span aria-hidden="true" className="text-[#475569]">·</span>
                            <span className="font-mono-tabular text-[#F4EFE6]">{mod.triggerDamageMult.toFixed(2)}×</span>
                          </>
                        ) : mod.damageMult !== undefined ? (
                          <>
                            <span aria-hidden="true" className="text-[#475569]">·</span>
                            <span className="font-mono-tabular text-[#F4EFE6]">{mod.damageMult.toFixed(2)}×</span>
                          </>
                        ) : null}
                      </div>

                      <p className="text-[11px] text-[#9AA5B8] mt-1.5 leading-snug line-clamp-2">
                        {mod.summary}
                      </p>

                      {mod.affixLabel && (
                        <div className="mt-1.5 text-[10px] font-mono-tabular text-emerald-300">
                          {mod.affixLabel}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
