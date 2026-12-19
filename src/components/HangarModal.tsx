import { ArrowLeft, Hammer, Lock, Rocket } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { evaluateBuildForAct } from '../game/balanceAnalyzer';
import { compileCastPlan } from '../game/chainCompiler';
import { getTotalCraftOrbCount } from '../game/craftOrbs';
import { evaluateBuildClearGuidance } from '../game/farmingAdvisor';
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
  WeaponItem,
} from '../game/types';
import { resolveWeaponOpenSlots } from '../hooks/useSortieLoadout';
import { BrassScripIcon } from './BrassScripIcon';
import { DefenseBay } from './DefenseBay';
import { BarnabyMechanicCorner } from './hangar/BarnabyMechanicCorner';
import { ForgeWorkbench, type ForgeV2Bindings } from './hangar/ForgeWorkbench';
import {
  BarnabyHangarMood,
  HANGAR_ASSETS,
  pickBarnabyLine,
  resolveHangarFrontierTier,
} from './hangar/hangarAssets';
import { DragOrdnancePayload } from './hangar/moduleFormatting';
import { OrdnanceCargoPanel } from './hangar/OrdnanceCargoPanel';
import { OrdnanceChainBench } from './hangar/OrdnanceChainBench';
import { WeaponChassisRack } from './hangar/WeaponChassisRack';
import { ItemTypeIcon } from './ItemTypeIcon';
import { SolarSealIcon } from './SolarSealIcon';
import { SpotlightTutorialOverlay } from './SpotlightTutorialOverlay';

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
  solarSeals?: number;
  eternalLightUnlocked?: boolean;
  finalMawUnlocked?: boolean;
  highestUnlockedAct?: number;
  onToggleRelicLock?: (relicId: string) => void;
  onSalvageRelicForSeals?: (relicId: string) => void;
  onAwakenRelic?: (relicItemId: string) => { ok: boolean; message: string };
  onEtchRelicImprints?: (
    relicItemId: string,
    lockedImprintId?: string | null
  ) => { ok: boolean; message: string };
  playerGuidanceEnabled?: boolean;
  onDisablePlayerGuidance?: () => void;
  onClose: () => void;
  launchLabel?: string;
  onLaunchSortie?: () => void;
  showOrdnanceTutorial?: boolean;
  onSkipOrdnanceTutorial?: () => void;
  showDefenseTutorial?: boolean;
  onSkipDefenseTutorial?: () => void;
  craftOrbs: CraftOrbInventory;
  forgeUnlocked?: boolean;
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
  forgeV2?: ForgeV2Bindings;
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
  showExtraDetails?: boolean;
}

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
  solarSeals = 0,
  eternalLightUnlocked = false,
  finalMawUnlocked = false,
  highestUnlockedAct,
  onToggleRelicLock,
  onSalvageRelicForSeals,
  onAwakenRelic,
  onEtchRelicImprints,
  playerGuidanceEnabled = true,
  onDisablePlayerGuidance,
  onClose,
  launchLabel,
  onLaunchSortie,
  showOrdnanceTutorial = false,
  onSkipOrdnanceTutorial,
  showDefenseTutorial = false,
  onSkipDefenseTutorial,
  craftOrbs,
  forgeUnlocked = false,
  showOrbTutorial = false,
  onDismissOrbTutorial,
  showVoidDecayTutorial = false,
  onDismissVoidDecayTutorial,
  onApplyCraftOrbToWeapon,
  onApplyCraftOrbToLockedSlot,
  onApplyCraftOrbToModule,
  forgeV2,
  onApplyCraftOrbLockUpgrade,
  onApplyCraftOrbToCube,
  showExtraDetails = false,
}: HangarModalProps) {
  const readOnly = mode === 'mid_run_locked';
  const decayedSlotCount = Object.keys(castPlan.slotCalibrationLag ?? {}).length;
  const isForgeVisible =
    forgeUnlocked ||
    getTotalCraftOrbCount(craftOrbs) > 0 ||
    solarSeals > 0 ||
    relicCargo.length > 0 ||
    equippedRelics.some(Boolean);

  const [activeBay, setActiveBay] = useState<'ordnance' | 'defense' | 'forge'>(
    'ordnance'
  );
  const [focusForgeRelicId, setFocusForgeRelicId] = useState<string | null>(null);
  const [cargoFilter, setCargoFilter] = useState<'all' | ModuleKind>('all');
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [selectedCargoId, setSelectedCargoId] = useState<string | null>(null);
  const [hoveredModule, setHoveredModule] = useState<ModuleItem | null>(null);
  const [hoveredSlotIndex, setHoveredSlotIndex] = useState<number | null>(null);
  const [pinnedInspectModule, setPinnedInspectModule] =
    useState<ModuleItem | null>(null);
  const [pinnedSlotIndex, setPinnedSlotIndex] = useState<number | null>(null);
  const [dragPayload, setDragPayload] = useState<DragOrdnancePayload>(null);
  const [inspectedWeaponId, setInspectedWeaponId] = useState<string | null>(
    null
  );
  const [defenseCubeSelected, setDefenseCubeSelected] = useState<boolean>(false);
  const [backdropFailed, setBackdropFailed] = useState<boolean>(false);
  const workshopScrollRef = useRef<HTMLDivElement | null>(null);

  const frontierTier = resolveHangarFrontierTier({
    areaLevel,
    eternalLightUnlocked,
    mawUnlocked: finalMawUnlocked,
    endlessDarkUnlocked: (highestUnlockedAct ?? 1) >= 5,
    highestUnlockedAct,
  });

  const initialBarnabyMood: BarnabyHangarMood = readOnly
    ? 'locked'
    : decayedSlotCount > 0
      ? 'void_decay'
      : isMidStageHangar
        ? 'mid_stage'
        : 'preflight';
  const [barnabyMood, setBarnabyMood] =
    useState<BarnabyHangarMood>(initialBarnabyMood);
  const [barnabyLine, setBarnabyLine] = useState<string>(() =>
    pickBarnabyLine(initialBarnabyMood, undefined, frontierTier)
  );

  const sayBarnaby = (mood: BarnabyHangarMood) => {
    setBarnabyMood(mood);
    setBarnabyLine((prev) => pickBarnabyLine(mood, prev, frontierTier));
  };

  // Note: scroll position is reset synchronously inside handleSwitchBay / handleOpenForgeForRelic
  // before React re-renders, so it never overrides SpotlightTutorialOverlay's scrollIntoView.

  // Celebrate when player activates a new defense synergy!
  const prevActiveSynergiesRef = useRef<number>(
    defenseProfile.activeSynergyCount
  );
  useEffect(() => {
    if (
      activeBay === 'defense' &&
      defenseProfile.activeSynergyCount > prevActiveSynergiesRef.current
    ) {
      sayBarnaby('defense_synergy');
    }
    prevActiveSynergiesRef.current = defenseProfile.activeSynergyCount;
  }, [activeBay, defenseProfile.activeSynergyCount]);

  useEffect(() => {
    if (!inspectedWeaponId) return;
    const stillExists = weapons.some(
      (w) => w.id === inspectedWeaponId && w.id !== equippedWeapon.id
    );
    if (!stillExists || activeBay !== 'ordnance') {
      setInspectedWeaponId(null);
    }
  }, [activeBay, equippedWeapon.id, inspectedWeaponId, weapons]);

  const handleSwitchBay = (nextBay: 'ordnance' | 'defense' | 'forge') => {
    if (nextBay === 'forge' && !isForgeVisible) return;
    setActiveBay(nextBay);
    if (nextBay !== 'forge') {
      setFocusForgeRelicId(null);
    }
    if (workshopScrollRef.current) {
      workshopScrollRef.current.scrollTop = 0;
    }
    if (nextBay === 'defense') {
      sayBarnaby('defense_bay');
    } else if (nextBay === 'forge') {
      sayBarnaby('forge_bay');
    } else if (decayedSlotCount > 0) {
      sayBarnaby('void_decay');
    } else if (clearGuidance && !readOnly) {
      sayBarnaby('low_wave_clear');
    } else {
      sayBarnaby(readOnly ? 'locked' : isMidStageHangar ? 'mid_stage' : 'preflight');
    }
  };

  const handleOpenForgeForRelic = (relicId: string) => {
    setFocusForgeRelicId(relicId);
    setActiveBay('forge');
    if (workshopScrollRef.current) {
      workshopScrollRef.current.scrollTop = 0;
    }
    sayBarnaby('forge_bay');
  };

  const handleSelectWeapon = (weaponId: string) => {
    setInspectedWeaponId(null);
    setSelectedSlot(null);
    setSelectedCargoId(null);
    setPinnedInspectModule(null);
    onSelectWeapon(weaponId);
    sayBarnaby('equip_weapon');
  };

  const handleInspectWeapon = (weaponId: string | null) => {
    setInspectedWeaponId(weaponId);
    setSelectedSlot(null);
    setSelectedCargoId(null);
    setPinnedInspectModule(null);
  };

  const handleScrapWeapon = (weaponId: string) => {
    onScrapWeapon(weaponId);
    sayBarnaby('salvage');
  };

  const handleScrapModule = (moduleId: string) => {
    if (selectedCargoId === moduleId) {
      setSelectedCargoId(null);
    }
    if (pinnedInspectModule?.id === moduleId) {
      setPinnedInspectModule(null);
    }
    onScrapModule(moduleId);
    sayBarnaby('salvage');
  };

  const handleScrapCube = (cubeId: string) => {
    onScrapCube(cubeId);
    sayBarnaby('salvage');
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
    const previewPlan = compileCastPlan(
      inspectedWeapon,
      resolved.nextOpen,
      undefined,
      undefined,
      areaLevel
    );
    return {
      weapon: inspectedWeapon,
      openSlots: resolved.nextOpen,
      castPlan: previewPlan,
      overflowCount: resolved.restoredFromMemory ? 0 : resolved.overflowCount,
    };
  }, [areaLevel, cargo, equippedWeapon, inspectedWeapon, openSlots, weaponLoadouts]);

  const activeBenchWeapon = inspectionPreview
    ? inspectionPreview.weapon
    : equippedWeapon;
  const activeBenchOpenSlots = inspectionPreview
    ? inspectionPreview.openSlots
    : openSlots;
  const activeBenchCastPlan = inspectionPreview
    ? inspectionPreview.castPlan
    : castPlan;
  const benchReadOnly = readOnly || Boolean(inspectionPreview);

  const handleSlotClick = (slotIndex: number) => {
    const slotted =
      activeBenchWeapon.lockedSlots[slotIndex] ??
      activeBenchOpenSlots[slotIndex] ??
      null;

    if (benchReadOnly) {
      setPinnedInspectModule(slotted);
      setPinnedSlotIndex(slotted ? slotIndex : null);
      return;
    }
    if (equippedWeapon.lockedSlots[slotIndex]) {
      setPinnedInspectModule(slotted);
      setPinnedSlotIndex(slotIndex);
      setSelectedSlot(null);
      setSelectedCargoId(null);
      return;
    }

    if (selectedCargoId) {
      const incoming = cargo.find((m) => m.id === selectedCargoId) ?? null;
      onAssignSlot(slotIndex, selectedCargoId);
      setPinnedInspectModule(incoming);
      setPinnedSlotIndex(incoming ? slotIndex : null);
      setSelectedCargoId(null);
      setSelectedSlot(null);
      sayBarnaby('slot_module');
      return;
    }

    if (selectedSlot !== null) {
      if (selectedSlot === slotIndex) {
        setSelectedSlot(null);
        setPinnedInspectModule(slotted);
        setPinnedSlotIndex(slotted ? slotIndex : null);
      } else {
        const movedFrom = activeBenchOpenSlots[selectedSlot] ?? null;
        onSwapSlots(selectedSlot, slotIndex);
        setSelectedSlot(null);
        // Keep inspecting whichever module landed in the target socket (or came back to origin)
        if (movedFrom) {
          setPinnedInspectModule(movedFrom);
          setPinnedSlotIndex(slotIndex);
        } else if (slotted) {
          setPinnedInspectModule(slotted);
          setPinnedSlotIndex(selectedSlot);
        } else {
          setPinnedInspectModule(null);
          setPinnedSlotIndex(null);
        }
        sayBarnaby('slot_module');
      }
      return;
    }

    setPinnedInspectModule(slotted);
    setPinnedSlotIndex(slotted ? slotIndex : null);
    setSelectedSlot(slotIndex);
  };

  const handleCargoClick = (mod: ModuleItem) => {
    setPinnedInspectModule(mod);
    setPinnedSlotIndex(null);
    if (readOnly) return;
    if (selectedSlot !== null && !equippedWeapon.lockedSlots[selectedSlot]) {
      const targetIdx = selectedSlot;
      onAssignSlot(targetIdx, mod.id);
      setPinnedInspectModule(mod);
      setPinnedSlotIndex(targetIdx);
      setSelectedSlot(null);
      setSelectedCargoId(null);
      sayBarnaby('slot_module');
      return;
    }
    if (selectedCargoId === mod.id) {
      onQuickEquipModule(mod.id);
      setSelectedCargoId(null);
      sayBarnaby('slot_module');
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
        const moved = activeBenchOpenSlots[dragPayload.slotIndex] ?? null;
        onSwapSlots(dragPayload.slotIndex, targetSlot);
        setPinnedInspectModule(moved);
        setPinnedSlotIndex(moved ? targetSlot : null);
        sayBarnaby('slot_module');
      }
    } else {
      const incoming = cargo.find((m) => m.id === dragPayload.moduleId) ?? null;
      onAssignSlot(targetSlot, dragPayload.moduleId);
      setPinnedInspectModule(incoming);
      setPinnedSlotIndex(incoming ? targetSlot : null);
      sayBarnaby('slot_module');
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
        ? activeBenchWeapon.lockedSlots[selectedSlot] ??
          activeBenchOpenSlots[selectedSlot] ??
          null
        : pinnedInspectModule);

  const inspectedSlotIndex: number | null =
    hoveredModule !== null
      ? hoveredSlotIndex
      : selectedCargoId
        ? null
        : selectedSlot !== null
          ? selectedSlot
          : pinnedSlotIndex;

  const defenseCargoCount = cubeCargo.length + relicCargo.length;
  // Progressive disclosure: the Defense bay appears once the player owns any Power Cube or
  // Keystone Relic (crated or installed). Derived from inventory, so nothing new is persisted.
  const isDefenseVisible =
    activeBay === 'defense' ||
    defenseCargoCount > 0 ||
    defenseGrid.cells.some(Boolean) ||
    equippedRelics.some(Boolean);
  const slottedModuleKinds = useMemo(() => {
    const kinds = new Set<ModuleKind>();
    for (let i = 0; i < equippedWeapon.totalSlots; i += 1) {
      const mod = equippedWeapon.lockedSlots[i] ?? openSlots[i] ?? null;
      if (mod) kinds.add(mod.kind);
    }
    return Array.from(kinds);
  }, [equippedWeapon, openSlots]);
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
        effectiveStageIndex,
        {
          areaLevelOverride: areaLevel,
          isEndlessDark: areaLevel >= 41,
          defenseProfile,
        }
      ),
    [
      activeBenchCastPlan,
      activeBenchWeapon,
      areaLevel,
      defenseProfile,
      effectiveAct,
      effectiveStageIndex,
    ]
  );

  const activeFilledSlotCount = useMemo(() => {
    const lockedCount = Object.values(activeBenchWeapon.lockedSlots).filter(Boolean).length;
    const openCount = Object.values(activeBenchOpenSlots).filter(Boolean).length;
    return lockedCount + openCount;
  }, [activeBenchOpenSlots, activeBenchWeapon.lockedSlots]);

  const clearGuidance = useMemo(
    () =>
      playerGuidanceEnabled
        ? evaluateBuildClearGuidance(
            actEval.singleTargetDps,
            actEval.swarmDps,
            activeFilledSlotCount
          )
        : null,
    [actEval.singleTargetDps, actEval.swarmDps, activeFilledSlotCount, playerGuidanceEnabled]
  );

  const warnedLowClearRef = useRef(false);
  useEffect(() => {
    if (
      activeBay === 'ordnance' &&
      !readOnly &&
      decayedSlotCount === 0 &&
      clearGuidance &&
      !warnedLowClearRef.current
    ) {
      warnedLowClearRef.current = true;
      sayBarnaby('low_wave_clear');
    } else if (!clearGuidance) {
      warnedLowClearRef.current = false;
    }
  }, [activeBay, clearGuidance, decayedSlotCount, readOnly]);

  // Interactive click-to-advance Ordnance tutorial target computation
  let tutorialHighlightModuleId: string | null = null;
  let tutorialHighlightSlotIndex: number | null = null;
  if (
    showOrdnanceTutorial &&
    !readOnly &&
    activeBay === 'ordnance' &&
    cargo.length > 0
  ) {
    if (!selectedCargoId) {
      const preferred =
        cargo.find((m) => m.archetypeId === 'on_hit_trigger') ??
        cargo.find((m) => m.triggerEvent === 'onHit') ??
        cargo[0];
      tutorialHighlightModuleId = preferred.id;
    } else {
      // Guide players to replace On Kill in socket 2 with their newly dropped On Hit trigger
      let onKillSlotIdx: number | null = null;
      let firstEmptyIdx: number | null = null;
      let firstOpenTriggerIdx: number | null = null;
      for (let i = 0; i < equippedWeapon.totalSlots; i++) {
        if (equippedWeapon.lockedSlots[i]) continue;
        const mod = openSlots[i];
        if (
          onKillSlotIdx === null &&
          (mod?.archetypeId === 'on_kill_trigger' || mod?.triggerEvent === 'onKill')
        ) {
          onKillSlotIdx = i;
        }
        if (firstEmptyIdx === null && !mod) {
          firstEmptyIdx = i;
        }
        if (firstOpenTriggerIdx === null && mod?.kind === 'trigger') {
          firstOpenTriggerIdx = i;
        }
      }
      tutorialHighlightSlotIndex =
        onKillSlotIdx ?? firstEmptyIdx ?? firstOpenTriggerIdx;
    }
  }
  const highlightDefenseTab =
    !showOrdnanceTutorial &&
    showDefenseTutorial &&
    !readOnly &&
    activeBay === 'ordnance' &&
    cubeCargo.length > 0;
  const totalCraftOrbs = getTotalCraftOrbCount(craftOrbs);
  const highlightForgeTab =
    showOrbTutorial && !readOnly && totalCraftOrbs > 0 && activeBay !== 'forge';

  // Unified priority spotlight tutorial state inside Hangar
  const activeSpotlight = (() => {
    if (readOnly) return null;

    if (showOrdnanceTutorial && activeBay === 'ordnance' && cargo.length > 0) {
      if (!selectedCargoId) {
        return {
          targetSelector: '[data-tutorial-target="ordnance-tutorial-module"]',
          stepLabel: 'Ordnance Chain · Step 1 of 2',
          title: 'Select On Hit from Cargo Crates',
          body: 'Your gun currently fires Rivet Bolt → On Kill → Arc Spark. Click the highlighted On Hit trigger below so you can replace On Kill and fire Arc Spark on every hit!',
          accent: 'sky' as const,
          onSkip: () => onSkipOrdnanceTutorial?.(),
        };
      }
      return {
        targetSelector: '[data-tutorial-target="ordnance-tutorial-slot"]',
        stepLabel: 'Ordnance Chain · Step 2 of 2',
        title: 'Replace On Kill in Socket 2',
        body: 'Now click the highlighted On Kill socket on Barnaby’s gun to swap in On Hit. Your chain becomes Rivet Bolt → On Hit → Arc Spark — firing on every impact, even against bosses.',
        accent: 'sky' as const,
        onSkip: () => onSkipOrdnanceTutorial?.(),
      };
    }

    if (showDefenseTutorial && cubeCargo.length > 0) {
      if (activeBay !== 'defense') {
        return {
          targetSelector: '[data-tutorial-target="hangar-defense-tab"]',
          stepLabel: 'Defense Bulkhead · Step 1 of 3',
          title: 'Open the Defense Bay',
          body: 'Click the highlighted Defense tab to bolt your new Energy Shield Power Cube into the airframe bulkhead.',
          accent: 'emerald' as const,
          onSkip: () => onSkipDefenseTutorial?.(),
        };
      }
      return {
        targetSelector: '[data-tutorial-target="defense-tutorial-active"]',
        stepLabel: defenseCubeSelected
          ? 'Defense Bulkhead · Step 3 of 3'
          : 'Defense Bulkhead · Step 2 of 3',
        title: defenseCubeSelected
          ? 'Bolt Energy Shield into Bulkhead'
          : 'Pick Your Energy Shield Cube',
        body: defenseCubeSelected
          ? 'Click the highlighted bulkhead cell to install your Shield Coil. Energy Shield absorbs incoming fire first and recharges automatically when you avoid hits!'
          : 'Click the highlighted Shield Coil crate below. Plain (+25%) cubes deliver full output in any bulkhead bay.',
        accent: 'emerald' as const,
        onSkip: () => onSkipDefenseTutorial?.(),
      };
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
        body: 'In Endless Dark, support modules more than 5 item levels behind your weapon, projectile, or stage level suffer Void-Decay — a gentle ramp that grows steeper the further behind you fall (about -10% at 10 levels behind, -25% at 15, -40% at 20, -60% at 30).',
        detailNote: isForgeVisible
          ? 'Swap in higher-iLvl drops from deeper stages, or upgrade favorite modules in the Forge tab using Temper Flux.'
          : 'Swap in higher-iLvl drops from deeper stages to clear Void-Decay.',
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
          body: 'You earned a Forge Tool! Click the highlighted Forge tab to upgrade item rarity, raise item level, add sockets, or retune Power Cube synergies.',
          accent: 'amethyst' as const,
          onSkip: () => onDismissOrbTutorial?.(),
        };
      }
      return {
        targetSelector: '[data-tutorial-target="forge-target-picker"]',
        stepLabel: 'Craft Forge · Step 2 of 2',
        title: 'Pick Gear to Preview Before → After',
        body: 'Choose a Forge Tool above, then click any eligible Weapon, Module, or Power Cube here to inspect exact Before → After stats before striking.',
        ctaLabel: 'Got It',
        onCta: () => onDismissOrbTutorial?.(),
        accent: 'amethyst' as const,
        onSkip: () => onDismissOrbTutorial?.(),
      };
    }

    return null;
  })();

  const baySubtitle =
    activeBay === 'ordnance'
      ? 'Ordnance & Barrel Rigging'
      : activeBay === 'defense'
        ? 'Airframe Bulkhead Bay'
        : 'Brass Anvil & Forge Corner';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#06080E] p-0 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Hangar Workshop"
    >
      <div className="relative w-full h-full flex flex-col rounded-none bg-[#110D0A] border-0 overflow-hidden">
        {/* PAINTED 1930s AVIATION HANGAR INTERIOR BACKDROP */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {!backdropFailed && (
            <img
              src={HANGAR_ASSETS.workshopBackdrop}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() => setBackdropFailed(true)}
              className="w-full h-full object-cover object-center scale-[1.06] opacity-34"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#110D09]/88 via-[#110D0A]/80 to-[#0B0C11]/94"
          />
          {/* Subtle warm tungsten lamp wash from top */}
          <div
            aria-hidden="true"
            className="absolute inset-0 hangar-lamp-breath"
            style={{
              background:
                'radial-gradient(ellipse at 50% 0%, rgba(245, 176, 65, 0.16), transparent 55%)',
            }}
          />
        </div>

        {/* TOP RIVETED WORKSHOP HEADER BAR */}
        <header className="relative z-10 shrink-0 px-3 sm:px-6 py-2.5 sm:py-3 border-b-2 border-[#7E5B2B]/55 bg-gradient-to-b from-[#1F170F]/95 to-[#140F0B]/95 shadow-[0_4px_14px_rgba(0,0,0,0.45)] flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
          {/* Row 1 on mobile (Left cluster on desktop: Back to Chart + Title) */}
          <div className="flex items-center justify-between gap-2.5 min-w-0">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              {mode === 'preflight' && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back to Chart"
                  className="wh-btn-steel min-h-[40px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-[#E2E8F0] hover:text-[#FFF8E7] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span>Chart</span>
                </button>
              )}
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2.5 min-w-0">
                <h2 className="font-display text-lg sm:text-2xl font-bold text-[#FAF2E2] tracking-wide leading-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.7)] whitespace-nowrap truncate">
                  Winghound Hangar
                </h2>
                <span className="text-[11px] sm:text-xs font-mono-tabular text-[#C9B38D] leading-tight whitespace-nowrap">
                  {mode === 'preflight'
                    ? 'Campaign Base'
                    : mode === 'mid_run_locked'
                      ? 'Locked in Flight'
                      : isMidStageHangar
                        ? 'Mid-Stage Pit Stop'
                        : 'Post-Stage Refit'}
                </span>
              </div>
            </div>

            {/* Mobile-only right controls on Row 1 */}
            <div className="flex sm:hidden items-center gap-1.5 shrink-0">
              <div
                title="Brass Scrip — earned by salvaging spare gear or cracking the Gilded Baron"
                className="min-h-[40px] px-2.5 py-1 rounded-lg bg-[#0D0A08]/95 border border-[#D4A048]/55 flex items-center gap-1 text-xs font-mono-tabular font-bold text-[#FDE047]"
              >
                <BrassScripIcon size={13} />
                <span>{brassScrip.toLocaleString()}</span>
              </div>

              {mode === 'preflight' && onLaunchSortie ? (
                <button
                  type="button"
                  onClick={onLaunchSortie}
                  className="wh-btn-brass min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
                >
                  <Rocket className="w-3.5 h-3.5" />
                  <span>{launchLabel ?? 'Launch'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="wh-btn-brass min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  {isMidStageHangar ? 'Resume' : 'Done'}
                </button>
              )}
            </div>
          </div>

          {/* Row 2 on mobile (Right cluster on desktop) */}
          <div className="flex items-center justify-between sm:justify-end flex-wrap gap-2 sm:gap-2.5">
            {/* Desktop Brass Scrip & Solar Seals Purse */}
            <div className="hidden sm:flex items-center gap-1.5">
              <div
                title="Brass Scrip — earned by salvaging spare gear or cracking the Gilded Baron"
                className="min-h-[40px] px-3 py-1 rounded-lg bg-[#0D0A08]/95 border border-[#D4A048]/55 shadow-[inset_0_2px_6px_rgba(0,0,0,0.75)] flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-[#FDE047]"
              >
                <BrassScripIcon size={15} />
                <span>{brassScrip.toLocaleString()}</span>
              </div>
              {(eternalLightUnlocked || solarSeals > 0) && (
                <div
                  title="Solar Seals — earned in The Eternal Light to Awaken Keystone Relics and etch Celestial Imprints"
                  className="min-h-[40px] px-3 py-1 rounded-lg bg-[#1A1308]/95 border border-[#F5C563]/60 shadow-[inset_0_2px_6px_rgba(0,0,0,0.75)] flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-[#FEF08A]"
                >
                  <SolarSealIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{solarSeals.toLocaleString()}</span>
                </div>
              )}
            </div>

            {/* Bolted Brass Bay Selector Switch */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0C0907]/95 border border-[#6E5027]/65 shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)] flex-1 sm:flex-none">
              <button
                type="button"
                onClick={() => handleSwitchBay('ordnance')}
                className={`flex-1 sm:flex-none justify-center min-h-[40px] sm:min-h-[36px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  activeBay === 'ordnance'
                    ? 'bg-gradient-to-b from-[#F2CA74] to-[#C28D33] text-[#160E05] shadow-[0_2px_6px_rgba(0,0,0,0.5)]'
                    : 'text-[#CFC2AC] hover:text-[#FAF2E2]'
                }`}
              >
                <ItemTypeIcon
                  type="weapon"
                  className="w-3.5 h-3.5"
                  inheritColor={activeBay === 'ordnance'}
                />
                <span>Weapons</span>
              </button>
              {isDefenseVisible && (
              <button
                type="button"
                data-tutorial-target="hangar-defense-tab"
                onClick={() => handleSwitchBay('defense')}
                className={`relative flex-1 sm:flex-none justify-center min-h-[40px] sm:min-h-[36px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  activeBay === 'defense'
                    ? 'bg-gradient-to-b from-[#F2CA74] to-[#C28D33] text-[#160E05] shadow-[0_2px_6px_rgba(0,0,0,0.5)]'
                    : highlightDefenseTab
                      ? 'bg-emerald-950/75 text-emerald-200 border border-emerald-400 ring-2 ring-emerald-400/80 shadow-[0_0_14px_rgba(52,211,153,0.45)]'
                      : 'text-[#CFC2AC] hover:text-[#FAF2E2]'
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
                      activeBay === 'defense'
                        ? 'text-[#160E05]/80'
                        : 'text-emerald-300'
                    }`}
                  >
                    ({defenseCargoCount})
                  </span>
                )}
              </button>
              )}
              {isForgeVisible && (
                <button
                  type="button"
                  data-tutorial-target="hangar-forge-tab"
                  onClick={() => handleSwitchBay('forge')}
                  className={`relative flex-1 sm:flex-none justify-center min-h-[40px] sm:min-h-[36px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                    activeBay === 'forge'
                      ? 'bg-gradient-to-b from-[#F2CA74] to-[#C28D33] text-[#160E05] shadow-[0_2px_6px_rgba(0,0,0,0.5)]'
                      : highlightForgeTab
                        ? 'bg-purple-950/75 text-purple-200 border border-purple-400 ring-2 ring-purple-400/80 shadow-[0_0_14px_rgba(192,132,252,0.45)]'
                        : 'text-[#CFC2AC] hover:text-[#FAF2E2]'
                  }`}
                >
                  <Hammer className="w-3.5 h-3.5 shrink-0" />
                  <span>Forge</span>
                  {totalCraftOrbs > 0 && (
                    <span
                      className={`text-[10px] font-mono-tabular ${
                        activeBay === 'forge'
                          ? 'text-[#160E05]/80'
                          : 'text-purple-300'
                      }`}
                    >
                      ({totalCraftOrbs})
                    </span>
                  )}
                </button>
              )}
            </div>

            {/* Desktop Primary CTA */}
            {mode === 'preflight' && onLaunchSortie ? (
              <button
                type="button"
                onClick={onLaunchSortie}
                className="wh-btn-brass hidden sm:inline-flex items-center justify-center gap-1.5 min-h-[40px] px-5 py-2 rounded-lg text-sm font-bold cursor-pointer whitespace-nowrap"
              >
                <Rocket className="w-4 h-4" />
                <span>{launchLabel ?? 'Launch'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="wh-btn-brass hidden sm:inline-flex items-center justify-center min-h-[40px] px-5 py-2 rounded-lg text-sm font-bold cursor-pointer whitespace-nowrap"
              >
                {isMidStageHangar ? 'Resume Flight' : 'Done'}
              </button>
            )}
          </div>
        </header>

        {/* MAIN WORKSHOP FLOOR */}
        <div
          ref={workshopScrollRef}
          className="relative z-10 flex-1 min-h-0 overflow-y-auto touch-pan-y overscroll-y-contain hangar-scroll px-3.5 sm:px-6 py-3.5 sm:py-4 space-y-4"
        >
          {readOnly && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#2A1812]/95 border border-amber-400/60 text-xs text-[#F5E6CE] flex flex-wrap items-center gap-2 shadow-md shadow-black/35">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 font-mono-tabular font-bold uppercase tracking-wide text-[10.5px] text-amber-300 shrink-0">
                <Lock className="w-3 h-3" />
                <span>Weapon Setup Locked</span>
              </span>
              <span>
                Inspect-only during this sortie — weapons, modules, and defense cubes cannot be changed until return. Collected drops stay safe in cargo.
              </span>
            </div>
          )}

          {/* BARNABY MECHANIC WORKSHOP PRESENCE */}
          <BarnabyMechanicCorner
            line={barnabyLine}
            bayLabel={baySubtitle}
            mood={barnabyMood}
            onPoke={() => sayBarnaby('poke')}
          />

          {isForgeVisible && activeBay === 'forge' ? (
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
              relicCargo={relicCargo}
              solarSeals={solarSeals}
              eternalLightUnlocked={eternalLightUnlocked}
              focusRelicId={focusForgeRelicId}
              defenseProfile={defenseProfile}
              showOrbTutorial={showOrbTutorial}
              onDismissOrbTutorial={onDismissOrbTutorial}
              onApplyCraftOrbToWeapon={onApplyCraftOrbToWeapon}
              onApplyCraftOrbToLockedSlot={onApplyCraftOrbToLockedSlot}
              onApplyCraftOrbToModule={onApplyCraftOrbToModule}
              onApplyCraftOrbLockUpgrade={onApplyCraftOrbLockUpgrade}
              onApplyCraftOrbToCube={onApplyCraftOrbToCube}
              forgeV2={forgeV2}
              onAwakenRelic={onAwakenRelic}
              onEtchRelicImprints={onEtchRelicImprints}
              onForgeSuccess={() => sayBarnaby('forge_strike')}
            />
          ) : activeBay === 'defense' ? (
            <>
              {showDefenseTutorial && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#0F1E24]/95 border border-emerald-400/50 text-xs text-[#E2E8F0] flex flex-wrap items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <span className="font-semibold text-emerald-300 mr-1.5">
                      Bulkhead Tip:
                    </span>
                    <span>
                      Bolt your{' '}
                      <strong className="text-sky-300">Shield Coil</strong> into any bulkhead bay to add a recharging{' '}
                      <strong className="text-[#F4EFE6]">Energy Shield</strong> over your Hull — later cubes with Synergy traits unlock extra bonuses in matching positions.
                    </span>
                  </div>
                  {onSkipDefenseTutorial && (
                    <button
                      type="button"
                      onClick={onSkipDefenseTutorial}
                      className="wh-btn-steel shrink-0 px-3 py-1 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap"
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
                solarSeals={solarSeals}
                eternalLightUnlocked={eternalLightUnlocked}
                profile={defenseProfile}
                onAssignCubeCell={onAssignCubeCell}
                onSwapCubeCells={onSwapCubeCells}
                onUnequipCubeCell={onUnequipCubeCell}
                onQuickEquipCube={onQuickEquipCube}
                onToggleCubeLock={onToggleCubeLock}
                onScrapCube={handleScrapCube}
                onAssignRelicSlot={onAssignRelicSlot}
                onUnequipRelicSlot={onUnequipRelicSlot}
                onQuickEquipRelic={onQuickEquipRelic}
                onToggleRelicLock={onToggleRelicLock}
                onSalvageRelicForSeals={(relicId) => {
                  onSalvageRelicForSeals?.(relicId);
                  sayBarnaby('salvage');
                }}
                onOpenForgeForRelic={handleOpenForgeForRelic}
                showDefenseTutorial={showDefenseTutorial}
                onTutorialStepChange={setDefenseCubeSelected}
                showExtraDetails={showExtraDetails}
              />
            </>
          ) : (
            <>
              {showOrdnanceTutorial && cargo.length > 0 && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#0F1B2B]/95 border border-sky-400/50 text-xs text-[#E2E8F0] flex flex-wrap items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <span className="font-semibold text-sky-300 mr-1.5">
                      Chain Briefing:
                    </span>
                    <span>
                      {selectedCargoId ? (
                        <>
                          Now click the{' '}
                          <strong className="text-sky-200">
                            highlighted On Kill socket
                          </strong>{' '}
                          above to replace it with{' '}
                          <strong className="text-[#F4EFE6]">On Hit</strong>!
                        </>
                      ) : (
                        <>
                          Click the{' '}
                          <strong className="text-sky-200">
                            highlighted On Hit crate
                          </strong>{' '}
                          below, then swap it over{' '}
                          <strong className="text-[#F4EFE6]">On Kill</strong> to chain{' '}
                          <strong className="text-[#F4EFE6]">
                            Rivet Bolt → On Hit → Arc Spark
                          </strong>
                          .
                        </>
                      )}
                    </span>
                  </div>
                  {onSkipOrdnanceTutorial && (
                    <button
                      type="button"
                      onClick={onSkipOrdnanceTutorial}
                      className="wh-btn-steel shrink-0 px-3 py-1 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Got it
                    </button>
                  )}
                </div>
              )}

              {/* TOP: ARMORY WEAPON SHELVES */}
              <WeaponChassisRack
                weapons={weapons}
                equippedWeapon={equippedWeapon}
                openSlots={openSlots}
                inspectedWeaponId={inspectedWeaponId}
                readOnly={readOnly}
                activeOrbId={null}
                onInspectWeapon={handleInspectWeapon}
                onEquipWeapon={handleSelectWeapon}
                onApplyOrbToWeapon={() => {}}
                onToggleWeaponLock={onToggleWeaponLock}
                onScrapWeapon={handleScrapWeapon}
                showExtraDetails={showExtraDetails}
              />

              {/* MIDDLE: BIPLANE MOUNTED WEAPON WITH ROUND ORDNANCE SOCKETS */}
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
                inspectedSlotIndex={inspectedSlotIndex}
                onSlotClick={handleSlotClick}
                onApplyOrbToSlot={() => {}}
                onDropOnSlot={handleDropOnSlot}
                onSetDragPayload={setDragPayload}
                onQuickEquipModule={(modId) => {
                  onQuickEquipModule(modId);
                  sayBarnaby('slot_module');
                }}
                onUnequipSlot={onUnequipSlot}
                onClearSelection={() => {
                  setSelectedSlot(null);
                  setSelectedCargoId(null);
                  setPinnedInspectModule(null);
                  setPinnedSlotIndex(null);
                }}
                onHoverModule={(mod, slotIdx) => {
                  setHoveredModule(mod);
                  setHoveredSlotIndex(mod ? (slotIdx ?? null) : null);
                }}
                onJumpToForge={
                  isForgeVisible ? () => handleSwitchBay('forge') : undefined
                }
                clearGuidance={clearGuidance}
                onDisablePlayerGuidance={onDisablePlayerGuidance}
                showExtraDetails={showExtraDetails}
              />

              {/* BOTTOM: STENCILED WOODEN CARGO CRATES */}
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
                onHoverModule={(mod) => {
                  setHoveredModule(mod);
                  setHoveredSlotIndex(null);
                }}
                slottedKinds={slottedModuleKinds}
              />
            </>
          )}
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
