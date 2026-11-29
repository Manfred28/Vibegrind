import { Crosshair, Lock, Package, Shield } from 'lucide-react';
import { useState } from 'react';
import type { CollectedLootPayload } from '../game/engine';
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
import { DragOrdnancePayload } from './hangar/moduleFormatting';
import { OrdnanceCargoPanel } from './hangar/OrdnanceCargoPanel';
import { OrdnanceChainBench } from './hangar/OrdnanceChainBench';
import { WeaponChassisRack } from './hangar/WeaponChassisRack';
import { VisualClarityControls } from './VisualClarityControls';

interface HangarModalProps {
  mode: 'preflight' | 'mid_run_open' | 'mid_run_locked';
  isMidStageHangar: boolean;
  sortieMode: SortieMode;
  areaLevel: number;
  weapons: WeaponItem[];
  equippedWeapon: WeaponItem;
  openSlots: Record<number, ModuleItem | null>;
  cargo: ModuleItem[];
  pendingStageLoot: CollectedLootPayload[];
  castPlan: CastPlan;
  defenseGrid: DefenseGridState;
  cubeCargo: PowerCubeItem[];
  equippedRelics: Array<DefensiveRelicItem | null>;
  relicCargo: DefensiveRelicItem[];
  defenseProfile: CompiledDefenseProfile;
  onSelectWeapon: (weaponId: string) => void;
  onAssignSlot: (slotIndex: number, moduleId: string) => void;
  onSwapSlots: (fromSlot: number, toSlot: number) => void;
  onUnequipSlot: (slotIndex: number) => void;
  onQuickEquipModule: (moduleId: string) => void;
  onScrapWeapon: (weaponId: string) => void;
  onScrapModule: (moduleId: string) => void;
  onScrapCube: (cubeId: string) => void;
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
  launchLabel?: string;
  onLaunchSortie?: () => void;
}

const PILOT_PORTRAIT_URL =
  './src/assets/images/barnaby_pilot_portrait_1795805155837.jpg';

export function HangarModal({
  mode,
  isMidStageHangar,
  areaLevel,
  weapons,
  equippedWeapon,
  openSlots,
  cargo,
  pendingStageLoot,
  castPlan,
  defenseGrid,
  cubeCargo,
  equippedRelics,
  relicCargo,
  defenseProfile,
  onSelectWeapon,
  onAssignSlot,
  onSwapSlots,
  onUnequipSlot,
  onQuickEquipModule,
  onScrapWeapon,
  onScrapModule,
  onScrapCube,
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
  launchLabel,
  onLaunchSortie,
}: HangarModalProps) {
  const readOnly = mode === 'mid_run_locked';
  const [activeBay, setActiveBay] = useState<'ordnance' | 'defense'>('ordnance');
  const [cargoFilter, setCargoFilter] = useState<'all' | ModuleKind>('all');
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [selectedCargoId, setSelectedCargoId] = useState<string | null>(null);
  const [hoveredModule, setHoveredModule] = useState<ModuleItem | null>(null);
  const [pinnedInspectModule, setPinnedInspectModule] =
    useState<ModuleItem | null>(null);
  const [dragPayload, setDragPayload] = useState<DragOrdnancePayload>(null);

  const handleSelectWeapon = (weaponId: string) => {
    setSelectedSlot(null);
    setSelectedCargoId(null);
    setPinnedInspectModule(null);
    onSelectWeapon(weaponId);
  };

  const handleScrapModule = (moduleId: string) => {
    if (selectedCargoId === moduleId) {
      setSelectedCargoId(null);
    }
    if (pinnedInspectModule?.id === moduleId) {
      setPinnedInspectModule(null);
    }
    onScrapModule(moduleId);
  };

  const handleSlotClick = (slotIndex: number) => {
    const slotted =
      equippedWeapon.lockedSlots[slotIndex] ?? openSlots[slotIndex] ?? null;
    setPinnedInspectModule(slotted);

    if (readOnly) return;
    if (equippedWeapon.lockedSlots[slotIndex]) {
      setSelectedSlot(null);
      setSelectedCargoId(null);
      return;
    }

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
    setPinnedInspectModule(mod);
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

  const inspectedModule: ModuleItem | null =
    hoveredModule ??
    (selectedCargoId
      ? cargo.find((m) => m.id === selectedCargoId) ?? null
      : selectedSlot !== null
        ? (equippedWeapon.lockedSlots[selectedSlot] ?? openSlots[selectedSlot] ?? null)
        : pinnedInspectModule);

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
                  ? 'Campaign Base'
                  : mode === 'mid_run_locked'
                    ? 'Locked in Flight'
                    : isMidStageHangar
                      ? 'Mid-Stage Bench'
                      : 'Post-Stage Refit'}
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

            {mode === 'preflight' && (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1A2130] hover:bg-[#232C40] border border-[#333E54] text-sm font-medium text-[#CBD5E1] hover:text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
              >
                Back to Map
              </button>
            )}

            {mode === 'preflight' && onLaunchSortie ? (
              <button
                type="button"
                onClick={onLaunchSortie}
                className="min-h-[40px] px-5 py-2 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {launchLabel ?? 'Launch'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-5 py-2 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {isMidStageHangar ? 'Resume' : 'Done'}
              </button>
            )}
          </div>
        </div>

        {/* MAIN BODY */}
        <div className="flex-1 overflow-y-auto hangar-scroll px-5 sm:px-6 py-5 space-y-6">
          {readOnly && (
            <div className="px-3.5 py-2 rounded-lg bg-[#1A202E] border border-[#D4A048]/35 text-xs text-[#CBD5E1] flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-[#D4A048] shrink-0" />
              <span>Loadout locked in flight — collected stage spoils bank once the stage is cleared.</span>
            </div>
          )}

          {/* Mid-Stage Pending Spoils Notice (Read-Only, Un-equippable until Stage Clear) */}
          {isMidStageHangar && pendingStageLoot.length > 0 && (
            <div className="px-3.5 py-2.5 rounded-lg bg-[#151B28] border border-amber-500/40 text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Stage Spoils Held ({pendingStageLoot.length}) — Equippable Once Stage Clears
                  </span>
                </span>
                <span className="text-[#9AA5B8] text-[11px]">
                  Lost if shot down
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono-tabular text-[#CBD5E1]">
                {pendingStageLoot.map((item, i) => {
                  const rarity =
                    item.kind === 'weapon'
                      ? item.weapon.rarity
                      : item.kind === 'module'
                        ? item.module.rarity
                        : item.kind === 'cube'
                          ? item.cube.rarity
                          : 'mythic';
                  const name =
                    item.kind === 'weapon'
                      ? item.weapon.name
                      : item.kind === 'module'
                        ? item.module.name
                        : item.kind === 'cube'
                          ? item.cube.name
                          : item.relic.name;
                  return (
                    <span key={i} className={RARITY_META[rarity].textClass}>
                      {name}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {activeBay === 'defense' ? (
            <DefenseBay
              readOnly={readOnly}
              areaLevel={areaLevel}
              grid={defenseGrid}
              cubeCargo={cubeCargo}
              equippedRelics={equippedRelics}
              relicCargo={relicCargo}
              profile={defenseProfile}
              onAssignCubeCell={onAssignCubeCell}
              onSwapCubeCells={onSwapCubeCells}
              onUnequipCubeCell={onUnequipCubeCell}
              onQuickEquipCube={onQuickEquipCube}
              onScrapCube={onScrapCube}
              onAssignRelicSlot={onAssignRelicSlot}
              onUnequipRelicSlot={onUnequipRelicSlot}
              onQuickEquipRelic={onQuickEquipRelic}
            />
          ) : (
            <>
              <WeaponChassisRack
                weapons={weapons}
                equippedWeapon={equippedWeapon}
                readOnly={readOnly}
                onSelectWeapon={handleSelectWeapon}
                onScrapWeapon={onScrapWeapon}
              />

              <OrdnanceChainBench
                equippedWeapon={equippedWeapon}
                openSlots={openSlots}
                castPlan={castPlan}
                readOnly={readOnly}
                selectedSlot={selectedSlot}
                selectedCargoId={selectedCargoId}
                inspectedModule={inspectedModule}
                onSlotClick={handleSlotClick}
                onDropOnSlot={handleDropOnSlot}
                onSetDragPayload={setDragPayload}
                onQuickEquipModule={onQuickEquipModule}
                onUnequipSlot={onUnequipSlot}
                onClearSelection={() => {
                  setSelectedSlot(null);
                  setSelectedCargoId(null);
                  setPinnedInspectModule(null);
                }}
                onHoverModule={setHoveredModule}
              />

              <OrdnanceCargoPanel
                cargo={cargo}
                cargoFilter={cargoFilter}
                onChangeFilter={setCargoFilter}
                readOnly={readOnly}
                selectedCargoId={selectedCargoId}
                onCargoClick={handleCargoClick}
                onScrapModule={handleScrapModule}
                onSetDragPayload={setDragPayload}
                onHoverModule={setHoveredModule}
              />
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
