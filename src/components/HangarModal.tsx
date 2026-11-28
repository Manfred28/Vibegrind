import { ArrowRight, Crosshair, Lock, Shield, X } from 'lucide-react';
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
  VisualSettings,
  WeaponItem,
} from '../game/types';
import { DefenseBay } from './DefenseBay';
import { ItemLevelBadge } from './ItemLevelBadge';
import { VisualClarityControls } from './VisualClarityControls';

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
  visualSettings: VisualSettings;
  onToggleProjectileOutlines: () => void;
  onChangePlayerOpacity: (opacity: number) => void;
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
  modifier: 'text-slate-300',
  multicast: 'text-emerald-300',
  trigger: 'text-sky-300',
};

function formatModuleStat(mod: ModuleItem): string {
  if (mod.baseDamage) {
    const rate =
      mod.attackSpeedMult !== undefined && Math.abs(mod.attackSpeedMult - 1) >= 0.05
        ? `${mod.attackSpeedMult.toFixed(2)}× Rate`
        : '';
    if (rate && (mod.attackSpeedMult ?? 1) <= 0.75) {
      return `${mod.baseDamage} dmg · ${rate}`;
    }
    const trait = mod.critChance
      ? `${Math.round(mod.critChance * 100)}% Crit`
      : mod.zoneRadius
        ? `${mod.zoneRadius}px Zone`
        : mod.proximityRadius
          ? 'Airburst'
          : mod.igniteDuration
            ? 'Ignite'
            : mod.chainJumps
              ? `Chain ×${mod.chainJumps}`
              : mod.bounceDamageRamp
                ? 'Bounce+'
                : '';
    return trait ? `${mod.baseDamage} dmg · ${trait}` : `${mod.baseDamage} dmg`;
  }

  if (mod.kind === 'multicast' && mod.castCount) {
    return `${mod.castCount}× · ${(mod.damageMult ?? 1).toFixed(2)}× dmg`;
  }

  if (mod.kind === 'trigger' && mod.triggerDamageMult !== undefined) {
    return `${mod.triggerDamageMult.toFixed(2)}× dmg`;
  }

  // Dynamic live stats for modifiers
  const parts: string[] = [];
  if (mod.attackSpeedMult !== undefined && mod.attackSpeedMult > 1.02) {
    parts.push(`+${Math.round((mod.attackSpeedMult - 1) * 100)}% Rate`);
  }
  if (mod.homingAdd) parts.push('Homing');
  if (mod.pierceAdd) parts.push(`+${mod.pierceAdd} Pierce`);
  if (mod.bounceAdd) parts.push(`+${mod.bounceAdd} Bounce`);
  if (parts.length < 2 && mod.cooldownDelta < 0) {
    parts.push(`${Math.round(mod.cooldownDelta * 1000)}ms`);
  }
  if (mod.damageMult !== undefined && Math.abs(mod.damageMult - 1) >= 0.01) {
    const pct = Math.round((mod.damageMult - 1) * 100);
    parts.push(`${pct > 0 ? '+' : ''}${pct}% dmg`);
  }
  if (parts.length < 2 && mod.speedMult !== undefined && mod.speedMult > 1.02) {
    parts.push(`+${Math.round((mod.speedMult - 1) * 100)}% spd`);
  }
  return parts.slice(0, 2).join(' · ') || mod.summary;
}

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
  visualSettings,
  onToggleProjectileOutlines,
  onChangePlayerOpacity,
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

    if (selectedCargoId) {
      onAssignSlot(slotIndex, selectedCargoId);
      setSelectedCargoId(null);
      setSelectedSlot(null);
      return;
    }

    if (selectedSlot !== null) {
      if (selectedSlot === slotIndex) {
        setSelectedSlot(null);
      } else {
        onSwapSlots(selectedSlot, slotIndex);
        setSelectedSlot(null);
      }
      return;
    }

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

  const defenseCargoCount = cubeCargo.length + relicCargo.length;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070B14]/82 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Hangar Loadout"
    >
      <div className="w-full max-w-[1120px] max-h-[92vh] flex flex-col rounded-xl bg-[#121722] border border-[#D4A048]/40 shadow-2xl shadow-black/75 overflow-hidden">
        {/* TOP HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-b border-[#242C3C] bg-[#0E131D]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg overflow-hidden border border-[#D4A048]/50 bg-[#1D2432] shrink-0">
              <img
                src={PILOT_PORTRAIT_URL}
                alt="Barnaby"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover scale-110"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            </div>
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#F4EFE6] leading-tight">
                Hangar
              </h2>
              <span className="text-xs text-[#9AA5B8]">
                {mode === 'preflight'
                  ? 'Pre-Flight'
                  : mode === 'mid_run_locked'
                    ? 'Locked'
                    : 'Mid-Flight'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0A0E17] border border-[#283142]">
              <button
                type="button"
                onClick={() => setActiveBay('ordnance')}
                className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  activeBay === 'ordnance'
                    ? 'bg-[#D4A048] text-[#0B111E]'
                    : 'text-[#CBD5E1] hover:text-[#F4EFE6]'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>Weapons</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveBay('defense')}
                className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  activeBay === 'defense'
                    ? 'bg-[#D4A048] text-[#0B111E]'
                    : 'text-[#CBD5E1] hover:text-[#F4EFE6]'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Defense</span>
                {defenseCargoCount > 0 && (
                  <span
                    className={`text-[10px] font-mono-tabular ${
                      activeBay === 'defense' ? 'text-[#0B111E]/80' : 'text-emerald-300'
                    }`}
                  >
                    ({defenseCargoCount})
                  </span>
                )}
              </button>
            </div>

            {mode === 'preflight' && onLaunchSortie ? (
              <button
                type="button"
                onClick={onLaunchSortie}
                className="min-h-[40px] px-5 py-2 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Launch
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-5 py-2 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Resume
              </button>
            )}
          </div>
        </div>

        {/* MAIN BODY */}
        <div className="flex-1 overflow-y-auto hangar-scroll px-5 sm:px-6 py-5 space-y-6">
          {readOnly && (
            <div className="px-3.5 py-2 rounded-lg bg-[#1A202E] border border-[#D4A048]/35 text-xs text-[#CBD5E1] flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-[#D4A048] shrink-0" />
              <span>Loadout locked in flight — collected gear banks for after the boss.</span>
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
              {/* WEAPON CHASSIS */}
              <section>
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-sm font-semibold text-[#F4EFE6]">Weapon</h3>
                    <span className="text-xs font-mono-tabular text-[#64748B]">
                      {weapons.length}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-[#9AA5B8]">
                    <span>{equippedWeapon.baseStats.damageMult.toFixed(2)}× Dmg</span>
                    <span aria-hidden="true" className="text-[#475569]">·</span>
                    <span>{equippedWeapon.baseStats.cadenceMult.toFixed(2)}× Rate</span>
                    <span aria-hidden="true" className="text-[#475569]">·</span>
                    <span>{equippedWeapon.baseStats.velocityMult.toFixed(2)}× Spd</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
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
                        className={`text-left px-3.5 py-2.5 rounded-lg transition-colors flex flex-col gap-1.5 ${
                          isEquipped
                            ? 'bg-[#1D2536] border border-[#F5B041] ring-1 ring-[#F5B041]/30'
                            : 'bg-[#151B27] border border-[#283142] opacity-80 hover:opacity-100 hover:border-[#475569]'
                        } ${readOnly ? 'cursor-default' : 'cursor-pointer'}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`font-semibold text-sm truncate ${
                                wpn.rarity === 'standard' ? 'text-[#F4EFE6]' : meta.textClass
                              }`}
                            >
                              {wpn.name}
                            </span>
                            <ItemLevelBadge level={wpn.itemLevel} />
                          </div>
                          {isEquipped && (
                            <span className="text-[11px] font-mono-tabular font-semibold text-[#F5B041] shrink-0">
                              Active
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-[#9AA5B8]">
                          <span>
                            {wpn.totalSlots}s · {wpn.baseStats.damageMult.toFixed(2)}× Dmg · {wpn.baseStats.cadenceMult.toFixed(2)}× Rate
                          </span>
                          <span className="text-[#64748B] font-sans">
                            {lockedCount > 0 ? `${lockedCount} locked` : wpn.subtitle}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* ORDNANCE CHAIN */}
              <section className="pt-5 border-t border-[#222A3A]">
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-sm font-semibold text-[#F4EFE6]">Chain</h3>
                    <span className="text-xs text-[#9AA5B8]">{equippedWeapon.name}</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-xs font-mono-tabular text-[#9AA5B8]">
                    <span>{(castPlan.blocks.length / Math.max(0.05, castPlan.totalCycleDuration)).toFixed(1)}/s</span>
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
                            setSelectedCargoId(null);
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
                            setSelectedSlot(null);
                          }}
                          className="min-h-[36px] px-3 py-1 rounded-md bg-rose-950/70 border border-rose-500/50 text-rose-200 font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Remove
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSlot(null);
                          setSelectedCargoId(null);
                        }}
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
                            setDragPayload({ source: 'slot', slotIndex: idx })
                          }
                          onDragOver={(e) => {
                            if (!readOnly && !isLocked) e.preventDefault();
                          }}
                          onDrop={() => handleDropOnSlot(idx)}
                          onClick={() => handleSlotClick(idx)}
                          onMouseEnter={() => setHoveredModule(slottedMod)}
                          onMouseLeave={() => setHoveredModule(null)}
                          onContextMenu={(e) => {
                            if (!readOnly && !isLocked && slottedMod) {
                              e.preventDefault();
                              onUnequipSlot(idx);
                            }
                          }}
                          className={`relative w-[124px] min-h-[92px] p-2.5 rounded-lg border flex flex-col justify-between transition-colors ${
                            isLocked
                              ? 'bg-[#1D1812] border-[#D4A048]/70 cursor-not-allowed'
                              : isSelected
                                ? 'bg-[#1F283A] border-[#F5B041] ring-1 ring-[#F5B041] cursor-pointer'
                                : isValidTapTarget
                                  ? 'bg-[#192335] border-[#D4A048] cursor-pointer'
                                  : isUnused
                                    ? 'bg-[#171720] border-amber-500/45 opacity-65 hover:opacity-100 cursor-pointer'
                                    : slottedMod
                                      ? 'bg-[#161D2B] border-[#333E52] hover:border-[#D4A048]/70 cursor-pointer'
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
                                    if (selectedSlot === idx) setSelectedSlot(null);
                                  }}
                                  className="p-0.5 text-[#64748B] hover:text-rose-300 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )
                            )}
                          </div>

                          {/* Slot Center */}
                          {slottedMod ? (
                            <div className="my-1">
                              <div
                                className={`text-xs font-semibold leading-tight truncate ${
                                  slottedMod.rarity === 'standard'
                                    ? 'text-[#F4EFE6]'
                                    : modMeta?.textClass
                                }`}
                              >
                                {slottedMod.name}
                              </div>
                              <div className="flex items-center gap-1.5 mt-1">
                                <ItemLevelBadge level={slottedMod.itemLevel} size="xs" />
                                {slottedMod.affixLabel && (
                                  <span className="text-[9px] font-mono-tabular text-emerald-300 truncate">
                                    {slottedMod.affixLabel}
                                  </span>
                                )}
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

                  {hoveredModule && (
                    <div className="pt-1.5 mt-1.5 border-t border-[#1F2736] text-[11px] text-[#9AA5B8] flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#F4EFE6]">
                        {hoveredModule.name}
                      </span>
                      <span className="font-mono-tabular text-[#CBD5E1]">
                        {hoveredModule.summary}
                      </span>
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
              </section>

              {/* CARGO HOLD */}
              <section className="pt-5 border-t border-[#222A3A]">
                <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-sm font-semibold text-[#F4EFE6]">Cargo</h3>
                    <span className="text-xs font-mono-tabular text-[#64748B]">
                      {cargo.length}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0E131D] border border-[#252D3D]">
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
                  <div className="py-6 text-center text-xs text-[#64748B] rounded-lg border border-dashed border-[#262F40]">
                    No modules yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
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
                          onMouseLeave={() => setHoveredModule(null)}
                          className={`px-3 py-2.5 rounded-lg border transition-colors ${
                            isSelected
                              ? 'bg-[#1F283A] border-[#F5B041] ring-1 ring-[#F5B041]'
                              : 'bg-[#151B27] border-[#262F40] hover:border-[#D4A048]/65'
                          } ${readOnly ? 'opacity-85 cursor-default' : 'cursor-pointer'}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-xs font-semibold truncate ${
                                mod.rarity === 'standard' ? 'text-[#F4EFE6]' : meta.textClass
                              }`}
                            >
                              {mod.name}
                            </span>
                            <ItemLevelBadge level={mod.itemLevel} size="xs" />
                          </div>

                          <div className="flex items-center justify-between gap-2 mt-1 text-[11px]">
                            <span className="font-mono-tabular text-[#CBD5E1] truncate">
                              {formatModuleStat(mod)}
                            </span>
                            <span className={`shrink-0 text-[10px] ${KIND_ACCENTS[mod.kind]}`}>
                              {KIND_LABELS[mod.kind]}
                            </span>
                          </div>

                          {mod.affixLabel && (
                            <div className="mt-1 text-[10px] font-mono-tabular text-emerald-300 truncate">
                              {mod.affixLabel}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>

        {/* COMPACT BULLET VISUALS FOOTER */}
        <div className="px-5 sm:px-6 py-2.5 border-t border-[#242C3C] bg-[#0E131D]">
          <VisualClarityControls
            settings={visualSettings}
            onToggleOutlines={onToggleProjectileOutlines}
            onChangeOpacity={onChangePlayerOpacity}
            layout="inline"
            idPrefix="hangar"
          />
        </div>
      </div>
    </div>
  );
}
