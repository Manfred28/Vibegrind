import { ChevronDown, Hammer, Lock, SlidersHorizontal } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { evaluateBuildForAct } from '../game/balanceAnalyzer';
import { compileCastPlan } from '../game/chainCompiler';
import { getTotalCraftOrbCount } from '../game/craftOrbs';
import {
  CastPlan,
  CompiledDefenseProfile,
  CraftOrbId,
  CraftOrbInventory,
  CubeSynergyId,
  DefenseGridState,
  DefensiveRelicItem,
  ModuleItem,
  ModuleKind,
  PowerCubeItem,
  SortieMode,
  VisualSettings,
  WeaponItem,
} from '../game/types';
import { BrassScripIcon } from './BrassScripIcon';
import { DefenseBay } from './DefenseBay';
import { ForgeWorkbench } from './hangar/ForgeWorkbench';
import { DragOrdnancePayload } from './hangar/moduleFormatting';
import { OrdnanceCargoPanel } from './hangar/OrdnanceCargoPanel';
import { OrdnanceChainBench } from './hangar/OrdnanceChainBench';
import { WeaponChassisRack } from './hangar/WeaponChassisRack';
import { ItemTypeIcon } from './ItemTypeIcon';
import { SpotlightTutorialOverlay } from './SpotlightTutorialOverlay';
import { VisualClarityControls } from './VisualClarityControls';
import { resolveWeaponOpenSlots } from '../hooks/useSortieLoadout';

interface HangarModalProps {
  mode: 'preflight' | 'mid_run_open' | 'mid_run_locked';
  isMidStageHangar: boolean;
  sortieMode: SortieMode;
  areaLevel: number;
  brassScrip: number;
  weapons: WeaponItem[];
  equippedWeapon: WeaponItem;
  openSlots: Record<number, ModuleItem | null>;
  weaponLoadouts?: Record<string, Record<number, string>>;
  cargo: ModuleItem[];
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
  onToggleWeaponLock?: (weaponId: string) => void;
  onToggleModuleLock?: (moduleId: string) => void;
  onToggleCubeLock?: (cubeId: string) => void;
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
  autoAimEnabled: boolean;
  onToggleAutoAim: () => void;
  radioChatterEnabled: boolean;
  onToggleRadioChatter: () => void;
  onClose: () => void;
  launchLabel?: string;
  onLaunchSortie?: () => void;
  showOrdnanceTutorial?: boolean;
  onSkipOrdnanceTutorial?: () => void;
  showDefenseTutorial?: boolean;
  onSkipDefenseTutorial?: () => void;
  showBulletVisibilityTip?: boolean;
  onDismissBulletVisibilityTip?: () => void;
  craftOrbs: CraftOrbInventory;
  showOrbTutorial?: boolean;
  onDismissOrbTutorial?: () => void;
  showVoidDecayTutorial?: boolean;
  onDismissVoidDecayTutorial?: () => void;
  onApplyCraftOrbToWeapon?: (
    orbId: CraftOrbId,
    weaponId: string
  ) => { ok: boolean; message: string };
  onApplyCraftOrbToLockedSlot?: (
    orbId: CraftOrbId,
    slotIndex: number
  ) => { ok: boolean; message: string };
  onApplyCraftOrbToModule?: (
    orbId: CraftOrbId,
    moduleId: string,
    location: { type: 'cargo' } | { type: 'open_slot'; slotIndex: number }
  ) => { ok: boolean; message: string };
  onApplyCraftOrbLockUpgrade?: (
    slotIndex: number
  ) => { ok: boolean; message: string };
  onApplyCraftOrbToCube?: (
    orbId: CraftOrbId,
    cubeId: string,
    location: { type: 'cargo' } | { type: 'grid'; cellIndex: number },
    targetSynergyId?: CubeSynergyId | null
  ) => { ok: boolean; message: string };
}

const PILOT_PORTRAIT_URL =
  './src/assets/images/barnaby_pilot_portrait_1795805155837.jpg';

export function HangarModal({
  mode,
  isMidStageHangar,
  areaLevel,
  brassScrip,
  weapons,
  equippedWeapon,
  openSlots,
  weaponLoadouts,
  cargo,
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
  onToggleWeaponLock,
  onToggleModuleLock,
  onToggleCubeLock,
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
  autoAimEnabled,
  onToggleAutoAim,
  radioChatterEnabled,
  onToggleRadioChatter,
  onClose,
  launchLabel,
  onLaunchSortie,
  showOrdnanceTutorial = false,
  onSkipOrdnanceTutorial,
  showDefenseTutorial = false,
  onSkipDefenseTutorial,
  showBulletVisibilityTip = false,
  onDismissBulletVisibilityTip,
  craftOrbs,
  showOrbTutorial = false,
  onDismissOrbTutorial,
  showVoidDecayTutorial = false,
  onDismissVoidDecayTutorial,
  onApplyCraftOrbToWeapon,
  onApplyCraftOrbToLockedSlot,
  onApplyCraftOrbToModule,
  onApplyCraftOrbLockUpgrade,
  onApplyCraftOrbToCube,
}: HangarModalProps) {
  const readOnly = mode === 'mid_run_locked';
  const [activeBay, setActiveBay] = useState<'ordnance' | 'defense' | 'forge'>('ordnance');
  const [cargoFilter, setCargoFilter] = useState<'all' | ModuleKind>('all');
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [selectedCargoId, setSelectedCargoId] = useState<string | null>(null);
  const [hoveredModule, setHoveredModule] = useState<ModuleItem | null>(null);
  const [pinnedInspectModule, setPinnedInspectModule] =
    useState<ModuleItem | null>(null);
  const [dragPayload, setDragPayload] = useState<DragOrdnancePayload>(null);
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState<boolean>(
    showBulletVisibilityTip
  );
  const [inspectedWeaponId, setInspectedWeaponId] = useState<string | null>(null);
  const [defenseCubeSelected, setDefenseCubeSelected] = useState<boolean>(false);

  useEffect(() => {
    if (!inspectedWeaponId) return;
    const stillExists = weapons.some(
      (w) => w.id === inspectedWeaponId && w.id !== equippedWeapon.id
    );
    if (!stillExists || activeBay !== 'ordnance') {
      setInspectedWeaponId(null);
    }
  }, [activeBay, equippedWeapon.id, inspectedWeaponId, weapons]);

  const handleSelectWeapon = (weaponId: string) => {
    setInspectedWeaponId(null);
    setSelectedSlot(null);
    setSelectedCargoId(null);
    setPinnedInspectModule(null);
    onSelectWeapon(weaponId);
  };

  const handleInspectWeapon = (weaponId: string | null) => {
    setInspectedWeaponId(weaponId);
    setSelectedSlot(null);
    setSelectedCargoId(null);
    setPinnedInspectModule(null);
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

  const inspectedWeapon = useMemo(
    () =>
      inspectedWeaponId && inspectedWeaponId !== equippedWeapon.id
        ? weapons.find((w) => w.id === inspectedWeaponId) ?? null
        : null,
    [equippedWeapon.id, inspectedWeaponId, weapons]
  );

  const inspectionPreview = useMemo(() => {
    if (!inspectedWeapon) return null;
    const resolved = resolveWeaponOpenSlots(
      equippedWeapon,
      openSlots,
      cargo,
      inspectedWeapon,
      weaponLoadouts?.[inspectedWeapon.id]
    );
    const previewPlan = compileCastPlan(inspectedWeapon, resolved.nextOpen);
    return {
      weapon: inspectedWeapon,
      openSlots: resolved.nextOpen,
      castPlan: previewPlan,
      overflowCount: resolved.restoredFromMemory ? 0 : resolved.overflowCount,
    };
  }, [cargo, equippedWeapon, inspectedWeapon, openSlots, weaponLoadouts]);

  const activeBenchWeapon = inspectionPreview ? inspectionPreview.weapon : equippedWeapon;
  const activeBenchOpenSlots = inspectionPreview ? inspectionPreview.openSlots : openSlots;
  const activeBenchCastPlan = inspectionPreview ? inspectionPreview.castPlan : castPlan;
  const benchReadOnly = readOnly || Boolean(inspectionPreview);

  const handleSlotClick = (slotIndex: number) => {
    const slotted =
      activeBenchWeapon.lockedSlots[slotIndex] ?? activeBenchOpenSlots[slotIndex] ?? null;
    setPinnedInspectModule(slotted);

    if (benchReadOnly) return;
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
        ? (activeBenchWeapon.lockedSlots[selectedSlot] ?? activeBenchOpenSlots[selectedSlot] ?? null)
        : pinnedInspectModule);

  const defenseCargoCount = cubeCargo.length;
  const effectiveAct = Math.max(1, Math.ceil(areaLevel / 10));
  const effectiveStageIndex = Math.min(
    4,
    Math.max(1, Math.round(((Math.max(1, areaLevel) - 1) % 10) / 3) + 1)
  ) as 1 | 2 | 3 | 4;
  const actEval = useMemo(
    () =>
      evaluateBuildForAct(
        activeBenchCastPlan,
        activeBenchWeapon,
        effectiveAct,
        effectiveStageIndex
      ),
    [activeBenchCastPlan, activeBenchWeapon, effectiveAct, effectiveStageIndex]
  );

  // Interactive click-to-advance Ordnance tutorial target computation
  let tutorialHighlightModuleId: string | null = null;
  let tutorialHighlightSlotIndex: number | null = null;
  if (showOrdnanceTutorial && !readOnly && activeBay === 'ordnance' && cargo.length > 0) {
    if (!selectedCargoId) {
      const preferred =
        cargo.find((m) => m.triggerEvent === 'onKill') ??
        cargo.find((m) => m.archetypeId === 'arc_spark') ??
        cargo[0];
      tutorialHighlightModuleId = preferred.id;
    } else {
      for (let i = 0; i < equippedWeapon.totalSlots; i++) {
        if (!equippedWeapon.lockedSlots[i] && !openSlots[i]) {
          tutorialHighlightSlotIndex = i;
          break;
        }
      }
    }
  }
  const highlightDefenseTab = showDefenseTutorial && !readOnly && activeBay === 'ordnance';
  const totalCraftOrbs = getTotalCraftOrbCount(craftOrbs);
  const highlightForgeTab =
    showOrbTutorial && !readOnly && totalCraftOrbs > 0 && activeBay !== 'forge';
  const decayedSlotCount = Object.keys(castPlan.slotCalibrationLag ?? {}).length;

  // Unified priority spotlight tutorial state inside Hangar
  const activeSpotlight = (() => {
    if (readOnly) return null;

    if (showOrdnanceTutorial && activeBay === 'ordnance' && cargo.length > 0) {
      if (!selectedCargoId) {
        return {
          targetSelector: '[data-tutorial-target="ordnance-tutorial-module"]',
          stepLabel: 'Ordnance Chain · Step 1 of 2',
          title: 'Select a Module from Cargo',
          body: 'Weapons fire slots left-to-right. Click the highlighted module below to pick it up so you can chain Rivet Bolt → On-Kill → Arc Spark.',
          accent: 'sky' as const,
          onSkip: () => onSkipOrdnanceTutorial?.(),
        };
      }
      return {
        targetSelector: '[data-tutorial-target="ordnance-tutorial-slot"]',
        stepLabel: 'Ordnance Chain · Step 2 of 2',
        title: 'Slot It into Your Chain',
        body: 'Now click the highlighted open slot above to install the module into your left-to-right firing sequence.',
        accent: 'sky' as const,
        onSkip: () => onSkipOrdnanceTutorial?.(),
      };
    }

    if (showDefenseTutorial) {
      if (activeBay !== 'defense') {
        return {
          targetSelector: '[data-tutorial-target="hangar-defense-tab"]',
          stepLabel: 'Defense Grid · Step 1 of 3',
          title: 'Open the Defense Bay',
          body: 'Click the highlighted Defense tab to socket your new Power Cubes and boost your Hull, Armor, Evasion, and Energy Shield.',
          accent: 'emerald' as const,
          onSkip: () => onSkipDefenseTutorial?.(),
        };
      }
      if (cubeCargo.length > 0) {
        return {
          targetSelector: '[data-tutorial-target="defense-tutorial-active"]',
          stepLabel: defenseCubeSelected
            ? 'Defense Grid · Step 3 of 3'
            : 'Defense Grid · Step 2 of 3',
          title: defenseCubeSelected
            ? 'Place Cube on the Grid'
            : 'Pick a Power Cube',
          body: defenseCubeSelected
            ? 'Click the highlighted grid cell to socket your Power Cube. Placing Bulkhead Core in the center and Riveted Seam beside it lights up both synergies!'
            : 'Click the highlighted Power Cube below. Synergy cubes unlock bonus stats when placed in their preferred grid positions.',
          accent: 'emerald' as const,
          onSkip: () => onSkipDefenseTutorial?.(),
        };
      }
    }

    if (
      showVoidDecayTutorial &&
      activeBay === 'ordnance' &&
      !inspectionPreview &&
      decayedSlotCount > 0
    ) {
      return {
        targetSelector: '[data-tutorial-target="void-decay-slot"]',
        stepLabel: 'Endless Dark · Gear Maintenance',
        title: 'Void-Decay on Lagging Modules',
        body: 'In Endless Dark, support modules more than 20 item levels behind your weapon or projectile suffer Void-Decay — weakening that module’s bonuses (or trigger payload multiplier) and adding minor volley drag.',
        detailNote:
          'Swap in higher-iLvl drops from deeper stages, or upgrade favorite modules in the Forge tab using Temper Forge Orbs.',
        ctaLabel: 'Got It',
        onCta: () => onDismissVoidDecayTutorial?.(),
        accent: 'amethyst' as const,
        onSkip: () => onDismissVoidDecayTutorial?.(),
      };
    }

    if (showOrbTutorial && totalCraftOrbs > 0) {
      if (activeBay !== 'forge') {
        return {
          targetSelector: '[data-tutorial-target="hangar-forge-tab"]',
          stepLabel: 'Craft Forge · Step 1 of 2',
          title: 'Open the Craft Forge',
          body: 'You earned a Craft Orb! Click the highlighted Forge tab to upgrade item rarity, raise item level, add sockets, or retune Power Cube synergies.',
          accent: 'amethyst' as const,
          onSkip: () => onDismissOrbTutorial?.(),
        };
      }
      return {
        targetSelector: '[data-tutorial-target="forge-target-picker"]',
        stepLabel: 'Craft Forge · Step 2 of 2',
        title: 'Pick Gear to Preview Before → After',
        body: 'Choose a Craft Orb above, then click any eligible Weapon, Module, or Power Cube here to inspect exact Before → After stats before striking.',
        ctaLabel: 'Got It',
        onCta: () => onDismissOrbTutorial?.(),
        accent: 'amethyst' as const,
        onSkip: () => onDismissOrbTutorial?.(),
      };
    }

    return null;
  })();

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#070B14]/86 p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Hangar Loadout"
    >
      <div className="w-full h-full sm:h-auto max-w-[1120px] sm:max-h-[92vh] flex flex-col rounded-none sm:rounded-xl bg-[#121722] border-0 sm:border border-[#D4A048]/40 shadow-2xl shadow-black/75 overflow-hidden">
        {/* TOP HEADER */}
        <div className="shrink-0 px-3 sm:px-6 py-2.5 sm:py-3.5 border-b border-[#242C3C] bg-[#0E131D] flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
          {/* Row 1 on mobile (Left cluster on desktop): Portrait + Title + (Mobile-only Scrip & Primary CTA) */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg overflow-hidden border border-[#D4A048]/50 bg-[#1D2432] shrink-0">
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
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2.5 min-w-0">
                <h2 className="font-display text-base sm:text-xl font-bold text-[#F4EFE6] leading-tight">
                  Hangar
                </h2>
                <span className="text-[11px] sm:text-xs text-[#9AA5B8] truncate">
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

            {/* Mobile-only right controls on Row 1: Scrip + Primary Action */}
            <div className="flex sm:hidden items-center gap-1.5 shrink-0">
              <div
                title="Brass Scrip — earned by salvaging spare gear or cracking the Gilded Baron"
                className="min-h-[38px] px-2.5 py-1 rounded-lg bg-[#0A0E17] border border-[#D4A048]/45 flex items-center gap-1 text-xs font-mono-tabular font-semibold text-[#FDE047]"
              >
                <BrassScripIcon size={13} />
                <span>{brassScrip.toLocaleString()}</span>
              </div>

              {mode === 'preflight' && onLaunchSortie ? (
                <button
                  type="button"
                  onClick={onLaunchSortie}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {launchLabel ?? 'Launch'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isMidStageHangar ? 'Resume' : 'Done'}
                </button>
              )}
            </div>
          </div>

          {/* Row 2 on mobile (Right cluster on desktop): Desktop Scrip, Weapons/Defense Switch, Back to Map, Mobile Settings Toggle, Desktop CTA */}
          <div className="flex items-center justify-between sm:justify-end flex-wrap gap-2 sm:gap-2.5">
            <div
              title="Brass Scrip — earned by salvaging spare gear or cracking the Gilded Baron"
              className="hidden sm:flex min-h-[38px] px-3 py-1 rounded-lg bg-[#0A0E17] border border-[#D4A048]/45 items-center gap-1.5 text-xs font-mono-tabular font-semibold text-[#FDE047]"
            >
              <BrassScripIcon size={15} />
              <span>{brassScrip.toLocaleString()}</span>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0A0E17] border border-[#283142] flex-1 sm:flex-none">
              <button
                type="button"
                onClick={() => setActiveBay('ordnance')}
                className={`flex-1 sm:flex-none justify-center min-h-[36px] px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  activeBay === 'ordnance'
                    ? 'bg-[#D4A048] text-[#0B111E]'
                    : 'text-[#CBD5E1] hover:text-[#F4EFE6]'
                }`}
              >
                <ItemTypeIcon
                  type="weapon"
                  className="w-3.5 h-3.5"
                  inheritColor={activeBay === 'ordnance'}
                />
                <span>Weapons</span>
              </button>
              <button
                type="button"
                data-tutorial-target="hangar-defense-tab"
                onClick={() => setActiveBay('defense')}
                className={`relative flex-1 sm:flex-none justify-center min-h-[36px] px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  activeBay === 'defense'
                    ? 'bg-[#D4A048] text-[#0B111E]'
                    : highlightDefenseTab
                      ? 'bg-emerald-950/60 text-emerald-200 border border-emerald-400 ring-2 ring-emerald-400/80 shadow-[0_0_14px_rgba(52,211,153,0.45)]'
                      : 'text-[#CBD5E1] hover:text-[#F4EFE6]'
                }`}
              >
                {highlightDefenseTab && (
                  <span className="pointer-events-none absolute -top-2.5 right-1 px-1.5 py-0.2 rounded bg-emerald-400 text-[#071318] text-[8.5px] font-mono-tabular font-bold uppercase tracking-wide shadow">
                    Click!
                  </span>
                )}
                <ItemTypeIcon
                  type="defense"
                  className="w-3.5 h-3.5"
                  inheritColor={activeBay === 'defense'}
                />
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
              <button
                type="button"
                data-tutorial-target="hangar-forge-tab"
                onClick={() => setActiveBay('forge')}
                className={`relative flex-1 sm:flex-none justify-center min-h-[36px] px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  activeBay === 'forge'
                    ? 'bg-[#D4A048] text-[#0B111E]'
                    : highlightForgeTab
                      ? 'bg-purple-950/60 text-purple-200 border border-purple-400 ring-2 ring-purple-400/80 shadow-[0_0_14px_rgba(192,132,252,0.45)]'
                      : 'text-[#CBD5E1] hover:text-[#F4EFE6]'
                }`}
              >
                <Hammer className="w-3.5 h-3.5 shrink-0" />
                <span>Forge</span>
                {totalCraftOrbs > 0 && (
                  <span
                    className={`text-[10px] font-mono-tabular ${
                      activeBay === 'forge' ? 'text-[#0B111E]/80' : 'text-purple-300'
                    }`}
                  >
                    ({totalCraftOrbs})
                  </span>
                )}
              </button>
            </div>

            {mode === 'preflight' && (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] sm:min-h-[40px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-[#1A2130] hover:bg-[#232C40] border border-[#333E54] text-xs sm:text-sm font-medium text-[#CBD5E1] hover:text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
              >
                Map
                <span className="hidden sm:inline"> · Back</span>
              </button>
            )}

            {/* Mobile-only compact Flight Controls drawer toggle (keeps bottom chrome collapsed by default) */}
            <button
              type="button"
              aria-expanded={mobileSettingsOpen}
              aria-label="Toggle Flight & Visual Settings"
              onClick={() => setMobileSettingsOpen((prev) => !prev)}
              className={`md:hidden min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                mobileSettingsOpen || showBulletVisibilityTip
                  ? 'bg-cyan-950/60 border-cyan-400/70 text-cyan-200'
                  : 'bg-[#1A2130] border-[#333E54] text-[#CBD5E1]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  mobileSettingsOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {/* Desktop-only Primary CTA */}
            {mode === 'preflight' && onLaunchSortie ? (
              <button
                type="button"
                onClick={onLaunchSortie}
                className="hidden sm:inline-flex items-center justify-center min-h-[40px] px-5 py-2 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {launchLabel ?? 'Launch'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="hidden sm:inline-flex items-center justify-center min-h-[40px] px-5 py-2 rounded-lg bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {isMidStageHangar ? 'Resume' : 'Done'}
              </button>
            )}
          </div>
        </div>

        {/* MAIN BODY */}
        <div className="flex-1 overflow-y-auto hangar-scroll px-3.5 sm:px-6 py-3.5 sm:py-5 space-y-4 sm:space-y-6">
          {readOnly && (
            <div className="px-3.5 py-2 rounded-lg bg-[#1A202E] border border-[#D4A048]/35 text-xs text-[#CBD5E1] flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-[#D4A048] shrink-0" />
              <span>Loadout locked in flight — collected drops are kept in Cargo.</span>
            </div>
          )}

          {activeBay === 'forge' ? (
            <ForgeWorkbench
              readOnly={readOnly}
              craftOrbs={craftOrbs}
              weapons={weapons}
              equippedWeapon={equippedWeapon}
              openSlots={openSlots}
              cargo={cargo}
              defenseGrid={defenseGrid}
              cubeCargo={cubeCargo}
              equippedRelics={equippedRelics}
              defenseProfile={defenseProfile}
              showOrbTutorial={showOrbTutorial}
              onDismissOrbTutorial={onDismissOrbTutorial}
              onApplyCraftOrbToWeapon={onApplyCraftOrbToWeapon}
              onApplyCraftOrbToLockedSlot={onApplyCraftOrbToLockedSlot}
              onApplyCraftOrbToModule={onApplyCraftOrbToModule}
              onApplyCraftOrbLockUpgrade={onApplyCraftOrbLockUpgrade}
              onApplyCraftOrbToCube={onApplyCraftOrbToCube}
            />
          ) : activeBay === 'defense' ? (
            <>
              {showDefenseTutorial && (
                <div className="px-3.5 py-2.5 rounded-lg bg-[#0F1B24] border border-emerald-400/45 text-xs text-[#E2E8F0] flex flex-wrap items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <span className="font-semibold text-emerald-300 mr-1.5">
                      Defense Grid Tip:
                    </span>
                    <span>
                      Try placing <strong className="text-[#F4EFE6]">Bulkhead Core</strong> in the{' '}
                      <strong className="text-amber-300">center cell</strong> and{' '}
                      <strong className="text-[#F4EFE6]">Riveted Seam</strong> directly beside it to trigger both slot bonuses at once — Plain (+25%) cubes work in any cell.
                    </span>
                  </div>
                  {onSkipDefenseTutorial && (
                    <button
                      type="button"
                      onClick={onSkipDefenseTutorial}
                      className="shrink-0 px-2.5 py-1 rounded bg-[#1A2633] hover:bg-[#233446] border border-emerald-400/40 text-[11px] font-semibold text-emerald-200 cursor-pointer whitespace-nowrap"
                    >
                      Got it
                    </button>
                  )}
                </div>
              )}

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
                onToggleCubeLock={onToggleCubeLock}
                onScrapCube={onScrapCube}
                onAssignRelicSlot={onAssignRelicSlot}
                onUnequipRelicSlot={onUnequipRelicSlot}
                onQuickEquipRelic={onQuickEquipRelic}
                showDefenseTutorial={showDefenseTutorial}
                onTutorialStepChange={setDefenseCubeSelected}
              />
            </>
          ) : (
            <>
              {showOrdnanceTutorial && cargo.length > 0 && (
                <div className="px-3.5 py-2.5 rounded-lg bg-[#0F1926] border border-sky-400/45 text-xs text-[#E2E8F0] flex flex-wrap items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <span className="font-semibold text-sky-300 mr-1.5">
                      Chain Briefing:
                    </span>
                    <span>
                      {selectedCargoId ? (
                        <>
                          Now click the <strong className="text-sky-200">highlighted slot</strong> above to equip it into your left-to-right chain!
                        </>
                      ) : (
                        <>
                          Slots fire left-to-right! Click the{' '}
                          <strong className="text-sky-200">highlighted module</strong> below to start chaining{' '}
                          <strong className="text-[#F4EFE6]">Rivet Bolt → On-Kill → Arc Spark</strong>.
                        </>
                      )}
                    </span>
                  </div>
                  {onSkipOrdnanceTutorial && (
                    <button
                      type="button"
                      onClick={onSkipOrdnanceTutorial}
                      className="shrink-0 px-2.5 py-1 rounded bg-[#1A2538] hover:bg-[#24334C] border border-sky-400/40 text-[11px] font-semibold text-sky-200 cursor-pointer whitespace-nowrap"
                    >
                      Got it
                    </button>
                  )}
                </div>
              )}

              <WeaponChassisRack
                weapons={weapons}
                equippedWeapon={equippedWeapon}
                inspectedWeaponId={inspectedWeaponId}
                readOnly={readOnly}
                activeOrbId={null}
                onInspectWeapon={handleInspectWeapon}
                onEquipWeapon={handleSelectWeapon}
                onApplyOrbToWeapon={() => {}}
                onToggleWeaponLock={onToggleWeaponLock}
                onScrapWeapon={onScrapWeapon}
              />

              <OrdnanceChainBench
                equippedWeapon={activeBenchWeapon}
                openSlots={activeBenchOpenSlots}
                castPlan={activeBenchCastPlan}
                actEval={actEval}
                readOnly={benchReadOnly}
                isInspectingPreview={Boolean(inspectionPreview)}
                previewOverflowCount={inspectionPreview?.overflowCount ?? 0}
                canEquipInspected={!readOnly && Boolean(inspectionPreview)}
                onEquipInspectedWeapon={
                  inspectionPreview
                    ? () => handleSelectWeapon(inspectionPreview.weapon.id)
                    : undefined
                }
                onCancelInspect={() => handleInspectWeapon(null)}
                selectedSlot={selectedSlot}
                selectedCargoId={selectedCargoId}
                activeOrbId={null}
                tutorialHighlightSlotIndex={
                  inspectionPreview ? null : tutorialHighlightSlotIndex
                }
                inspectedModule={inspectedModule}
                onSlotClick={handleSlotClick}
                onApplyOrbToSlot={() => {}}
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
                onJumpToForge={() => setActiveBay('forge')}
              />

              <OrdnanceCargoPanel
                cargo={cargo}
                cargoFilter={cargoFilter}
                onChangeFilter={setCargoFilter}
                readOnly={readOnly}
                selectedCargoId={selectedCargoId}
                activeOrbId={null}
                tutorialHighlightModuleId={tutorialHighlightModuleId}
                onCargoClick={handleCargoClick}
                onApplyOrbToCargo={() => {}}
                onToggleModuleLock={onToggleModuleLock}
                onScrapModule={handleScrapModule}
                onSetDragPayload={setDragPayload}
                onHoverModule={setHoveredModule}
              />
            </>
          )}
        </div>

        {/* COMPACT FLIGHT & VISUAL SETTINGS FOOTER (Collapsible on < md to protect mobile scroll height) */}
        <div
          className={`${
            mobileSettingsOpen ? 'flex' : 'hidden md:flex'
          } shrink-0 px-3.5 sm:px-6 py-2.5 border-t border-[#242C3C] bg-[#0E131D] flex-wrap items-center justify-between gap-x-6 gap-y-2.5`}
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {/* Auto-Aim (Q) Toggle */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                role="switch"
                aria-checked={autoAimEnabled}
                aria-label="Toggle predictive Auto-Aim"
                onClick={onToggleAutoAim}
                className={`relative inline-flex items-center shrink-0 w-10 h-5 rounded-full border transition-colors cursor-pointer ${
                  autoAimEnabled
                    ? 'bg-[#D4A048]/35 border-[#F5B041]/80'
                    : 'bg-[#1D2432] border-[#384357]'
                }`}
              >
                <span
                  className={`inline-block w-3.5 h-3.5 rounded-full transition-transform ${
                    autoAimEnabled
                      ? 'translate-x-5 bg-[#F5B041]'
                      : 'translate-x-0.5 bg-[#9AA5B8]'
                  }`}
                />
              </button>
              <span className="text-xs font-semibold text-[#F4EFE6] whitespace-nowrap">
                Auto-Aim <span className="text-[11px] font-mono-tabular font-normal text-[#9AA5B8]">(Q)</span>
              </span>
            </div>

            {/* Radio Chatter Toggle */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                role="switch"
                aria-checked={radioChatterEnabled}
                aria-label="Toggle cockpit radio chatter"
                onClick={onToggleRadioChatter}
                className={`relative inline-flex items-center shrink-0 w-10 h-5 rounded-full border transition-colors cursor-pointer ${
                  radioChatterEnabled
                    ? 'bg-emerald-500/35 border-emerald-400/80'
                    : 'bg-[#1D2432] border-[#384357]'
                }`}
              >
                <span
                  className={`inline-block w-3.5 h-3.5 rounded-full transition-transform ${
                    radioChatterEnabled
                      ? 'translate-x-5 bg-emerald-300'
                      : 'translate-x-0.5 bg-[#9AA5B8]'
                  }`}
                />
              </button>
              <span className="text-xs font-semibold text-[#F4EFE6] whitespace-nowrap">
                Radio Chatter
              </span>
            </div>
          </div>

          <div className="flex-1 min-w-[220px] sm:min-w-[260px]">
            <VisualClarityControls
              settings={visualSettings}
              onToggleOutlines={onToggleProjectileOutlines}
              onChangeOpacity={onChangePlayerOpacity}
              layout="inline"
              idPrefix="hangar"
              highlightOpacitySlider={showBulletVisibilityTip}
              onDismissOpacityHighlight={onDismissBulletVisibilityTip}
            />
          </div>
        </div>
      </div>

      {activeSpotlight && (
        <SpotlightTutorialOverlay
          active
          targetSelector={activeSpotlight.targetSelector}
          stepLabel={activeSpotlight.stepLabel}
          title={activeSpotlight.title}
          body={activeSpotlight.body}
          detailNote={activeSpotlight.detailNote}
          ctaLabel={activeSpotlight.ctaLabel}
          onCta={activeSpotlight.onCta}
          onSkip={activeSpotlight.onSkip}
          accent={activeSpotlight.accent}
          zIndexClass="z-50"
        />
      )}
    </div>
  );
}
