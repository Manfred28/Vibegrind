import { AlertTriangle, ArrowDown, ArrowRight, Check, Lock, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CRAFT_ORB_META,
  CRAFT_ORB_ORDER,
  LOCKED_TECHNIQUE_TOOL_IDS,
  TECHNIQUE_UNKNOWN_LABEL,
  getTotalCraftOrbCount,
  getWeaponMaxSlotCap,
  projectCubeCraft,
  projectModuleCraft,
  validateOrbOnLockedSlot,
  validateOrbOnModule,
  validateOrbOnOpenSlot,
  validateOrbOnPowerCube,
  validateOrbOnWeapon,
} from '../../game/craftOrbs';
import {
  CUBE_SYNERGY_BLUEPRINTS,
  CUBE_TYPE_META,
  SYNERGIES_BY_CUBE_TYPE,
} from '../../game/defenseCatalog';
import {
  CompiledDefenseProfile,
  CraftOrbId,
  CraftOrbInventory,
  CubeSynergyId,
  DefenseGridState,
  DefensiveRelicItem,
  ModuleItem,
  PowerCubeItem,
  RARITY_META,
  WeaponItem,
} from '../../game/types';
import { CraftOrbIcon } from '../CraftOrbIcon';
import { PowerCubeIcon } from '../defense/CubeGlyph';
import { ItemLevelBadge } from '../ItemLevelBadge';
import { ItemRarityBadge } from '../ItemRarityBadge';
import { SolarSealIcon } from '../SolarSealIcon';
import { ForgeSparkBurst, getForgeSparkPalette } from './ForgeSparkBurst';
import { HANGAR_ASSETS, WORKSHOP_RARITY_TEXT } from './hangarAssets';
import { KeystoneRelicForgePanel } from './KeystoneRelicForgePanel';
import { ModuleIcon } from './ModuleIcon';
import { WeaponIcon } from './WeaponIcon';

type TargetCategory = 'weapons' | 'modules' | 'cubes';

type ForgeTarget =
  | { kind: 'weapon'; weaponId: string }
  | { kind: 'locked_slot'; slotIndex: number }
  | { kind: 'open_slot'; slotIndex: number; moduleId: string }
  | { kind: 'cargo_module'; moduleId: string }
  | { kind: 'grid_cube'; cellIndex: number; cubeId: string }
  | { kind: 'cargo_cube'; cubeId: string };

interface ForgeFeedback {
  ok: boolean;
  message: string;
}

interface ForgeWorkbenchProps {
  readOnly: boolean;
  craftOrbs: CraftOrbInventory;
  weapons: WeaponItem[];
  equippedWeapon: WeaponItem;
  openSlots: Record<number, ModuleItem | null>;
  cargo: ModuleItem[];
  defenseGrid: DefenseGridState;
  cubeCargo: PowerCubeItem[];
  equippedRelics: Array<DefensiveRelicItem | null>;
  relicCargo?: DefensiveRelicItem[];
  solarSeals?: number;
  eternalLightUnlocked?: boolean;
  focusRelicId?: string | null;
  defenseProfile: CompiledDefenseProfile;
  showOrbTutorial?: boolean;
  onDismissOrbTutorial?: () => void;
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
  onAwakenRelic?: (relicItemId: string) => { ok: boolean; message: string };
  onEtchRelicImprints?: (
    relicItemId: string,
    lockedImprintId?: string | null
  ) => { ok: boolean; message: string };
  onForgeSuccess?: () => void;
}

function getDefaultCategoryForOrb(orbId: CraftOrbId, current: TargetCategory): TargetCategory {
  const kind = CRAFT_ORB_META[orbId].targetKind;
  if (kind === 'weapon' || kind === 'locked_slot' || kind === 'open_slot') {
    return 'weapons';
  }
  if (kind === 'cube') {
    return 'cubes';
  }
  if (current === 'modules' || current === 'cubes') return current;
  return 'modules';
}

function getAllowedCategoriesForOrb(orbId: CraftOrbId): TargetCategory[] {
  const kind = CRAFT_ORB_META[orbId].targetKind;
  if (kind === 'weapon' || kind === 'locked_slot' || kind === 'open_slot') {
    return ['weapons'];
  }
  if (kind === 'cube') {
    return ['cubes'];
  }
  return ['modules', 'cubes'];
}

function formatGridCellLabel(cellIndex: number, cols: number): string {
  const r = Math.floor(cellIndex / cols) + 1;
  const c = (cellIndex % cols) + 1;
  return `Grid R${r}·C${c}`;
}

function formatSignedDelta(before: number, after: number): string | null {
  const diff = Math.round(after - before);
  if (diff === 0) return null;
  return diff > 0 ? `+${diff}` : `${diff}`;
}

export function ForgeWorkbench({
  readOnly,
  craftOrbs,
  weapons,
  equippedWeapon,
  openSlots,
  cargo,
  defenseGrid,
  cubeCargo,
  equippedRelics,
  relicCargo = [],
  solarSeals = 0,
  eternalLightUnlocked = false,
  focusRelicId = null,
  defenseProfile,
  showOrbTutorial = false,
  onDismissOrbTutorial,
  onApplyCraftOrbToWeapon,
  onApplyCraftOrbToLockedSlot,
  onApplyCraftOrbToModule,
  onApplyCraftOrbLockUpgrade,
  onApplyCraftOrbToCube,
  onAwakenRelic,
  onEtchRelicImprints,
  onForgeSuccess,
}: ForgeWorkbenchProps) {
  const totalOrbs = getTotalCraftOrbCount(craftOrbs);
  const showRelicBench =
    eternalLightUnlocked ||
    solarSeals > 0 ||
    equippedRelics.some(Boolean) ||
    relicCargo.length > 0;

  const [forgeMode, setForgeMode] = useState<'orbs' | 'relics'>(() =>
    focusRelicId ? 'relics' : 'orbs'
  );

  useEffect(() => {
    if (focusRelicId) {
      setForgeMode('relics');
    }
  }, [focusRelicId]);

  const initialOrb = useMemo<CraftOrbId>(() => {
    if (showOrbTutorial && (craftOrbs.upgrade_mod ?? 0) > 0) return 'upgrade_mod';
    for (const id of CRAFT_ORB_ORDER) {
      if ((craftOrbs[id] ?? 0) > 0) return id;
    }
    return 'upgrade_mod';
  }, [craftOrbs, showOrbTutorial]);

  const [selectedOrbId, setSelectedOrbId] = useState<CraftOrbId>(initialOrb);
  const [category, setCategory] = useState<TargetCategory>(() =>
    getDefaultCategoryForOrb(initialOrb, 'modules')
  );
  const [target, setTarget] = useState<ForgeTarget | null>(null);
  const [selectedSynergyChoice, setSelectedSynergyChoice] = useState<
    CubeSynergyId | null
  >(null);
  const [confirmingDestructive, setConfirmingDestructive] = useState(false);
  const [feedback, setFeedback] = useState<ForgeFeedback | null>(null);
  const [forgeFlash, setForgeFlash] = useState(false);
  const [forgeStrike, setForgeStrike] = useState<{ id: number; orbId: CraftOrbId }>({
    id: 0,
    orbId: initialOrb,
  });
  const [anvilImgFailed, setAnvilImgFailed] = useState(false);
  const anvilSectionRef = useRef<HTMLElement | null>(null);

  const scrollToAnvil = () => {
    const el = anvilSectionRef.current;
    if (!el) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  const selectedMeta = CRAFT_ORB_META[selectedOrbId];
  const selectedOrbCount = craftOrbs[selectedOrbId] ?? 0;
  const allowedCategories = useMemo(
    () => getAllowedCategoriesForOrb(selectedOrbId),
    [selectedOrbId]
  );

  // Keep category synchronized when switching orbs
  useEffect(() => {
    if (!allowedCategories.includes(category)) {
      setCategory(getDefaultCategoryForOrb(selectedOrbId, category));
    }
  }, [allowedCategories, category, selectedOrbId]);

  // Clear destructive confirm state when orb or target changes
  useEffect(() => {
    setConfirmingDestructive(false);
  }, [selectedOrbId, target, selectedSynergyChoice]);

  // Trigger brief compositor-safe anvil flash & recoil on successful craft
  useEffect(() => {
    if (!forgeFlash) return;
    const t = window.setTimeout(() => setForgeFlash(false), 460);
    return () => window.clearTimeout(t);
  }, [forgeFlash]);

  const handleSelectOrb = (orbId: CraftOrbId) => {
    setSelectedOrbId(orbId);
    setConfirmingDestructive(false);
    setFeedback(null);
    const nextCat = getDefaultCategoryForOrb(orbId, category);
    setCategory(nextCat);
    // Clear target if it is no longer compatible with the new orb's target kind
    if (target) {
      const tk = CRAFT_ORB_META[orbId].targetKind;
      const keep =
        (tk === 'weapon' && target.kind === 'weapon') ||
        (tk === 'locked_slot' && target.kind === 'locked_slot') ||
        (tk === 'open_slot' && target.kind === 'open_slot') ||
        (tk === 'module_or_cube' &&
          (target.kind === 'open_slot' ||
            target.kind === 'cargo_module' ||
            target.kind === 'grid_cube' ||
            target.kind === 'cargo_cube')) ||
        (tk === 'cube' &&
          (target.kind === 'grid_cube' || target.kind === 'cargo_cube'));
      if (!keep) setTarget(null);
    }
  };

  // Resolve current live target item from state (survives in-place updates after forging!)
  const resolvedTarget = useMemo(() => {
    if (!target) return null;
    if (target.kind === 'weapon') {
      const weapon = weapons.find((w) => w.id === target.weaponId) ?? null;
      return weapon ? { kind: 'weapon' as const, weapon } : null;
    }
    if (target.kind === 'locked_slot') {
      const mod = equippedWeapon.lockedSlots[target.slotIndex] ?? null;
      return mod
        ? { kind: 'locked_slot' as const, slotIndex: target.slotIndex, mod }
        : null;
    }
    if (target.kind === 'open_slot') {
      const mod = openSlots[target.slotIndex] ?? null;
      return mod && mod.id === target.moduleId
        ? { kind: 'open_slot' as const, slotIndex: target.slotIndex, mod }
        : null;
    }
    if (target.kind === 'cargo_module') {
      const mod = cargo.find((m) => m.id === target.moduleId) ?? null;
      return mod ? { kind: 'cargo_module' as const, mod } : null;
    }
    if (target.kind === 'grid_cube') {
      const cube = defenseGrid.cells[target.cellIndex] ?? null;
      return cube && cube.id === target.cubeId
        ? { kind: 'grid_cube' as const, cellIndex: target.cellIndex, cube }
        : null;
    }
    const cube = cubeCargo.find((c) => c.id === target.cubeId) ?? null;
    return cube ? { kind: 'cargo_cube' as const, cube } : null;
  }, [cargo, cubeCargo, defenseGrid.cells, equippedWeapon.lockedSlots, openSlots, target, weapons]);

  // When selecting a Cube while Gyro-Aligner is active, auto-pick the first different pillar synergy
  const selectTarget = (next: ForgeTarget) => {
    setTarget(next);
    setConfirmingDestructive(false);
    setFeedback(null);
    if (next.kind === 'grid_cube' || next.kind === 'cargo_cube') {
      const cube =
        next.kind === 'grid_cube'
          ? defenseGrid.cells[next.cellIndex]
          : cubeCargo.find((c) => c.id === next.cubeId);
      if (cube) {
        const pool = SYNERGIES_BY_CUBE_TYPE[cube.cubeType];
        const currentId = cube.synergy?.id ?? null;
        const firstOther = pool.find((id) => id !== currentId) ?? null;
        setSelectedSynergyChoice(firstOther);
      }
    }
    // On stacked mobile/tablet layouts (< lg), scroll the Brass Anvil Forge into view smoothly
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.requestAnimationFrame(() => {
        scrollToAnvil();
      });
    }
  };

  // Keep Gyro-Aligner choice valid & non-identical after a successful tune
  useEffect(() => {
    if (
      selectedOrbId !== 'tune_cube_synergy' ||
      !resolvedTarget ||
      (resolvedTarget.kind !== 'grid_cube' && resolvedTarget.kind !== 'cargo_cube')
    ) {
      return;
    }
    const cube = resolvedTarget.cube;
    const pool = SYNERGIES_BY_CUBE_TYPE[cube.cubeType];
    const currentId = cube.synergy?.id ?? null;
    if (
      selectedSynergyChoice === currentId ||
      (selectedSynergyChoice !== null && !pool.includes(selectedSynergyChoice))
    ) {
      const fallback = pool.find((id) => id !== currentId) ?? null;
      setSelectedSynergyChoice(fallback);
    }
  }, [resolvedTarget, selectedOrbId, selectedSynergyChoice]);

  // Validation of currently selected (orb, target) pair
  const currentValidation = useMemo(() => {
    if (!resolvedTarget) return null;
    if (resolvedTarget.kind === 'weapon') {
      return validateOrbOnWeapon(selectedOrbId, resolvedTarget.weapon);
    }
    if (resolvedTarget.kind === 'locked_slot') {
      return validateOrbOnLockedSlot(
        selectedOrbId,
        equippedWeapon,
        resolvedTarget.slotIndex
      );
    }
    if (resolvedTarget.kind === 'open_slot') {
      return validateOrbOnOpenSlot(
        selectedOrbId,
        equippedWeapon,
        resolvedTarget.slotIndex,
        resolvedTarget.mod
      );
    }
    if (resolvedTarget.kind === 'cargo_module') {
      return validateOrbOnModule(selectedOrbId, resolvedTarget.mod);
    }
    return validateOrbOnPowerCube(
      selectedOrbId,
      resolvedTarget.cube,
      selectedOrbId === 'tune_cube_synergy' ? selectedSynergyChoice : undefined
    );
  }, [equippedWeapon, resolvedTarget, selectedOrbId, selectedSynergyChoice]);

  // Build deterministic Before -> After projection for the Anvil panel
  const moduleProjection = useMemo(() => {
    if (!resolvedTarget) return null;
    if (
      (resolvedTarget.kind === 'open_slot' || resolvedTarget.kind === 'cargo_module') &&
      (selectedOrbId === 'upgrade_mod' || selectedOrbId === 'lock_upgrade_mod')
    ) {
      return projectModuleCraft(selectedOrbId, resolvedTarget.mod);
    }
    return null;
  }, [resolvedTarget, selectedOrbId]);

  const cubeProjection = useMemo(() => {
    if (!resolvedTarget) return null;
    if (
      (resolvedTarget.kind === 'grid_cube' || resolvedTarget.kind === 'cargo_cube') &&
      (selectedOrbId === 'upgrade_mod' ||
        selectedOrbId === 'reroll_mod' ||
        selectedOrbId === 'tune_cube_synergy')
    ) {
      return projectCubeCraft(selectedOrbId, resolvedTarget.cube, {
        targetSynergyId:
          selectedOrbId === 'tune_cube_synergy' ? selectedSynergyChoice : undefined,
        gridContext:
          resolvedTarget.kind === 'grid_cube'
            ? {
                grid: defenseGrid,
                cellIndex: resolvedTarget.cellIndex,
                equippedRelics,
              }
            : undefined,
      });
    }
    return null;
  }, [defenseGrid, equippedRelics, resolvedTarget, selectedOrbId, selectedSynergyChoice]);

  // Pre-compute synergy activation previews for each of the 4 Gyro-Aligner options on an equipped Grid Cube
  const gyroOptionPreviews = useMemo(() => {
    if (
      selectedOrbId !== 'tune_cube_synergy' ||
      !resolvedTarget ||
      (resolvedTarget.kind !== 'grid_cube' && resolvedTarget.kind !== 'cargo_cube')
    ) {
      return null;
    }
    const cube = resolvedTarget.cube;
    const pool = SYNERGIES_BY_CUBE_TYPE[cube.cubeType];
    const gridContext =
      resolvedTarget.kind === 'grid_cube'
        ? { grid: defenseGrid, cellIndex: resolvedTarget.cellIndex, equippedRelics }
        : undefined;

    const options: Array<{
      id: CubeSynergyId | null;
      name: string;
      conditionText: string;
      bonusText: string;
      isCurrent: boolean;
      projectedPrimary: number;
      wouldBeActive?: boolean;
    }> = pool.map((synId) => {
      const bp = CUBE_SYNERGY_BLUEPRINTS[synId];
      const proj = projectCubeCraft('tune_cube_synergy', cube, {
        targetSynergyId: synId,
        gridContext,
      });
      return {
        id: synId,
        name: bp.name,
        conditionText: bp.conditionText,
        bonusText: bp.bonusText,
        isCurrent: cube.synergy?.id === synId,
        projectedPrimary: proj.nextPrimaryValue,
        wouldBeActive: proj.projectedSynergyActive,
      };
    });

    const plainProj = projectCubeCraft('tune_cube_synergy', cube, {
      targetSynergyId: null,
      gridContext,
    });
    options.push({
      id: null,
      name: 'Plain High-Output',
      conditionText: 'Works in any cell',
      bonusText: '+25% Base Stat',
      isCurrent: !cube.synergy,
      projectedPrimary: plainProj.nextPrimaryValue,
      wouldBeActive: undefined,
    });

    return options;
  }, [defenseGrid, equippedRelics, resolvedTarget, selectedOrbId]);

  const canExecuteForge =
    !readOnly &&
    selectedOrbCount > 0 &&
    Boolean(resolvedTarget) &&
    Boolean(currentValidation?.valid);

  const executeForge = () => {
    if (!canExecuteForge || !resolvedTarget) return;

    if (selectedMeta.isDestructive && !confirmingDestructive) {
      setConfirmingDestructive(true);
      return;
    }

    let result: { ok: boolean; message: string } = {
      ok: false,
      message: 'Crafting handler unavailable.',
    };

    if (resolvedTarget.kind === 'weapon' && onApplyCraftOrbToWeapon) {
      result = onApplyCraftOrbToWeapon(selectedOrbId, resolvedTarget.weapon.id);
    } else if (resolvedTarget.kind === 'locked_slot' && onApplyCraftOrbToLockedSlot) {
      result = onApplyCraftOrbToLockedSlot(selectedOrbId, resolvedTarget.slotIndex);
    } else if (
      resolvedTarget.kind === 'open_slot' &&
      selectedOrbId === 'lock_upgrade_mod' &&
      onApplyCraftOrbLockUpgrade
    ) {
      result = onApplyCraftOrbLockUpgrade(resolvedTarget.slotIndex);
    } else if (resolvedTarget.kind === 'open_slot' && onApplyCraftOrbToModule) {
      result = onApplyCraftOrbToModule(selectedOrbId, resolvedTarget.mod.id, {
        type: 'open_slot',
        slotIndex: resolvedTarget.slotIndex,
      });
    } else if (resolvedTarget.kind === 'cargo_module' && onApplyCraftOrbToModule) {
      result = onApplyCraftOrbToModule(selectedOrbId, resolvedTarget.mod.id, {
        type: 'cargo',
      });
    } else if (resolvedTarget.kind === 'grid_cube' && onApplyCraftOrbToCube) {
      result = onApplyCraftOrbToCube(
        selectedOrbId,
        resolvedTarget.cube.id,
        { type: 'grid', cellIndex: resolvedTarget.cellIndex },
        selectedOrbId === 'tune_cube_synergy' ? selectedSynergyChoice : undefined
      );
    } else if (resolvedTarget.kind === 'cargo_cube' && onApplyCraftOrbToCube) {
      result = onApplyCraftOrbToCube(
        selectedOrbId,
        resolvedTarget.cube.id,
        { type: 'cargo' },
        selectedOrbId === 'tune_cube_synergy' ? selectedSynergyChoice : undefined
      );
    }

    setConfirmingDestructive(false);
    setFeedback(result);
    if (result.ok) {
      setForgeFlash(true);
      setForgeStrike((prev) => ({ id: prev.id + 1, orbId: selectedOrbId }));
      onForgeSuccess?.();
      if (showOrbTutorial && onDismissOrbTutorial) {
        onDismissOrbTutorial();
      }
      if (
        resolvedTarget.kind === 'locked_slot' ||
        (resolvedTarget.kind === 'open_slot' && selectedOrbId === 'lock_upgrade_mod')
      ) {
        setTarget(null);
      }
    }
  };

  // Lists for the Target Gear Picker
  const equippedOpenModules = useMemo(() => {
    const out: Array<{ slotIndex: number; mod: ModuleItem }> = [];
    for (let i = 0; i < equippedWeapon.totalSlots; i += 1) {
      if (!equippedWeapon.lockedSlots[i] && openSlots[i]) {
        out.push({ slotIndex: i, mod: openSlots[i]! });
      }
    }
    return out;
  }, [equippedWeapon.lockedSlots, equippedWeapon.totalSlots, openSlots]);

  const equippedLockedSlots = useMemo(() => {
    const out: Array<{ slotIndex: number; mod: ModuleItem }> = [];
    for (let i = 0; i < equippedWeapon.totalSlots; i += 1) {
      if (equippedWeapon.lockedSlots[i]) {
        out.push({ slotIndex: i, mod: equippedWeapon.lockedSlots[i]! });
      }
    }
    return out;
  }, [equippedWeapon.lockedSlots, equippedWeapon.totalSlots]);

  const equippedGridCubes = useMemo(() => {
    const out: Array<{ cellIndex: number; cube: PowerCubeItem; active: boolean }> = [];
    for (let i = 0; i < defenseGrid.cells.length; i += 1) {
      const cube = defenseGrid.cells[i];
      if (cube) {
        out.push({
          cellIndex: i,
          cube,
          active: defenseProfile.cellSynergies[i]?.active ?? false,
        });
      }
    }
    return out;
  }, [defenseGrid.cells, defenseProfile.cellSynergies]);

  const isSelectedTarget = (candidate: ForgeTarget): boolean => {
    if (!target || target.kind !== candidate.kind) return false;
    if (target.kind === 'weapon' && candidate.kind === 'weapon') {
      return target.weaponId === candidate.weaponId;
    }
    if (target.kind === 'locked_slot' && candidate.kind === 'locked_slot') {
      return target.slotIndex === candidate.slotIndex;
    }
    if (target.kind === 'open_slot' && candidate.kind === 'open_slot') {
      return target.slotIndex === candidate.slotIndex && target.moduleId === candidate.moduleId;
    }
    if (target.kind === 'cargo_module' && candidate.kind === 'cargo_module') {
      return target.moduleId === candidate.moduleId;
    }
    if (target.kind === 'grid_cube' && candidate.kind === 'grid_cube') {
      return target.cellIndex === candidate.cellIndex && target.cubeId === candidate.cubeId;
    }
    if (target.kind === 'cargo_cube' && candidate.kind === 'cargo_cube') {
      return target.cubeId === candidate.cubeId;
    }
    return false;
  };

  return (
    <div className="space-y-4">
      {/* Forge Station Switcher: Craft Orbs vs Keystone Relic Awakening (Solar Seals) */}
      {showRelicBench && (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[#5B4326]/45">
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setForgeMode('orbs')}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-md text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                forgeMode === 'orbs'
                  ? 'bg-gradient-to-b from-[#F0C872] to-[#C28D33] border-[#FAE1A4] text-[#160E05]'
                  : 'bg-[#17120D] border-[#5B4326]/70 text-[#C7B79C] hover:border-[#D4A048] hover:text-[#FAF2E2]'
              }`}
            >
              Craft Orbs ({totalOrbs})
            </button>
            <button
              type="button"
              onClick={() => setForgeMode('relics')}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-md text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                forgeMode === 'relics'
                  ? 'bg-gradient-to-b from-[#F6D57A] to-[#C59134] border-[#FFF2C2] text-[#160E05]'
                  : 'bg-[#17120D] border-[#5B4326]/70 text-[#FCE8B2] hover:border-[#F6D57A]'
              }`}
            >
              <SolarSealIcon size={14} />
              <span>Keystone Relics</span>
              <span className="font-mono-tabular opacity-85">
                · {solarSeals.toLocaleString()}
              </span>
            </button>
          </div>
          <span className="text-[11px] font-mono-tabular text-[#A8967B]">
            {forgeMode === 'relics'
              ? 'Awaken Rank 1–5 & Etch Celestial Imprints'
              : 'Weapons · Ordnance Modules · Power Cubes'}
          </span>
        </div>
      )}

      {showRelicBench && forgeMode === 'relics' ? (
        <KeystoneRelicForgePanel
          readOnly={readOnly}
          equippedRelics={equippedRelics}
          relicCargo={relicCargo}
          solarSeals={solarSeals}
          initialSelectedRelicId={focusRelicId}
          onAwakenRelic={onAwakenRelic}
          onEtchRelicImprints={onEtchRelicImprints}
          onForgeSuccess={onForgeSuccess}
        />
      ) : (
      <>
      {/* Scripted First-Orb Onboarding Banner */}
      {showOrbTutorial && !readOnly && totalOrbs > 0 && (
        <div className="px-4 py-3 rounded-lg bg-[#151428] border border-purple-400/55 text-xs text-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2.5">
            <CraftOrbIcon orbId={selectedOrbId} className="w-6 h-6 shrink-0" />
            <div className="min-w-0 leading-relaxed">
              <span className="font-semibold text-purple-300 mr-1.5">
                Forge Briefing:
              </span>
              <span>
                Pick a Craft Orb below, select an Ordnance Module, Weapon, or Defense Power Cube on the left, review the{' '}
                <strong className="text-[#F4EFE6]">Before → After</strong> projection on the right, and click{' '}
                <strong className="text-[#FDE047]">Forge Item</strong>.
              </span>
            </div>
          </div>
          {onDismissOrbTutorial && (
            <button
              type="button"
              onClick={onDismissOrbTutorial}
              className="shrink-0 min-h-[34px] px-3 py-1 rounded-md bg-[#211E3A] hover:bg-[#2C274D] border border-purple-400/45 text-xs font-semibold text-purple-200 cursor-pointer whitespace-nowrap"
            >
              Got it
            </button>
          )}
        </div>
      )}

      {/* SECTION 1: 6-ORB SATCHEL (clean open bar, no heavy outer box) */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-0.5">
          <div className="flex items-baseline gap-2.5">
            <h3 className="font-display text-sm sm:text-base font-bold text-[#FAF2E2]">
              Craft Orb Satchel
            </h3>
            <span className="text-xs font-mono-tabular text-[#C7B79C]">
              {totalOrbs} banked
            </span>
          </div>
          <span className="text-xs text-[#C7B79C]">
            {totalOrbs === 0
              ? 'Earned from Endless Dark Bounty Contracts & rare Endless Dark Boss drops'
              : selectedMeta.shortRule}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {CRAFT_ORB_ORDER.map((orbId) => {
            const meta = CRAFT_ORB_META[orbId];
            const count = craftOrbs[orbId] ?? 0;
            const isSelected = selectedOrbId === orbId;
            return (
              <button
                key={orbId}
                type="button"
                onClick={() => handleSelectOrb(orbId)}
                className={`text-left px-2 sm:px-2.5 py-2 rounded-lg border transition-all flex items-center gap-1.5 sm:gap-2 min-h-[58px] cursor-pointer ${
                  isSelected
                    ? 'bg-gradient-to-b from-[#2E2214] to-[#1A130B] border-[#F5C563] ring-1 ring-[#F5B041]/60 shadow-md'
                    : count > 0
                      ? 'bg-[#17120D]/90 border-[#6B512D]/65 hover:border-[#D4A048] hover:bg-[#201810]'
                      : 'bg-[#110E0B]/75 border-[#3A2D1C]/50 opacity-55 hover:opacity-80'
                }`}
              >
                <CraftOrbIcon orbId={orbId} className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-1">
                    <span
                      className={`text-[11.5px] sm:text-xs font-semibold leading-tight break-words ${
                        count > 0 || isSelected ? meta.textClass : 'text-[#A89A84]'
                      }`}
                    >
                      {meta.name}
                    </span>
                    <span className="font-mono-tabular text-[11px] sm:text-xs font-bold text-[#FAF2E2] shrink-0">
                      ×{count}
                    </span>
                  </div>
                  <div className="text-[10px] sm:text-[10.5px] text-[#A89A84] truncate mt-0.5">
                    {meta.scopeLabel}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Forge v2 tools that drop before their technique is known (D6.2): listed, not usable. */}
        {LOCKED_TECHNIQUE_TOOL_IDS.some((id) => (craftOrbs[id] ?? 0) > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" aria-label="Tools awaiting a technique">
            {LOCKED_TECHNIQUE_TOOL_IDS.filter((id) => (craftOrbs[id] ?? 0) > 0).map((orbId) => {
              const meta = CRAFT_ORB_META[orbId];
              return (
                <div
                  key={orbId}
                  title={`${meta.name}: ${meta.shortRule}`}
                  className="px-2.5 py-2 rounded-lg border border-dashed border-[#5A4527]/70 bg-[#110E0B]/80 flex items-center gap-2 min-h-[52px]"
                >
                  <CraftOrbIcon orbId={orbId} className="w-6 h-6 shrink-0 opacity-70" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-1">
                      <span className={`text-xs font-semibold leading-tight ${meta.textClass}`}>{meta.name}</span>
                      <span className="font-mono-tabular text-xs font-bold text-[#FAF2E2] shrink-0">
                        ×{craftOrbs[orbId] ?? 0}
                      </span>
                    </div>
                    <div className="text-[10.5px] italic text-[#C7B79C] leading-snug mt-0.5">
                      {TECHNIQUE_UNKNOWN_LABEL}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Last Forge Feedback Strip */}
        {feedback && (
          <div
            className={`px-3 py-2 rounded-md border flex items-center justify-between gap-2 text-xs ${
              feedback.ok
                ? 'bg-emerald-950/45 border-emerald-400/50 text-emerald-200'
                : 'bg-rose-950/45 border-rose-500/50 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {feedback.ok ? (
                <Check className="w-3.5 h-3.5 shrink-0 text-emerald-300" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-300" />
              )}
              <span className="leading-snug truncate">{feedback.message}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss forge message"
              onClick={() => setFeedback(null)}
              className="p-0.5 text-current opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* SECTION 2: 2-COLUMN WORKBENCH SPLIT (LEFT: TARGET PICKER | RIGHT: PAINTED FORGE ANVIL STAGE) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* LEFT COLUMN (6 cols): TARGET GEAR PICKER */}
        <section
          data-tutorial-target="forge-target-picker"
          className="lg:col-span-6 rounded-xl bg-[#140F0B]/88 border border-[#7E5D33]/45 p-3.5 sm:p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#F4EFE6]">
                1. Select Target Gear
              </h3>
              <p className="text-xs text-[#9AA5B8] mt-0.5">{selectedMeta.targetingHint}</p>
            </div>

            {allowedCategories.length > 1 && (
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0A0E17] border border-[#283142] w-full sm:w-auto">
                {allowedCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      setTarget(null);
                    }}
                    className={`flex-1 sm:flex-none justify-center min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center ${
                      category === cat
                        ? 'bg-[#D4A048] text-[#0B111E]'
                        : 'text-[#CBD5E1] hover:text-[#F4EFE6]'
                    }`}
                  >
                    {cat === 'modules' ? 'Ordnance Modules' : 'Defense Power Cubes'}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Mobile/Tablet Immediate Selection Feedback + Quick Jump to Step 2 Anvil */}
          {resolvedTarget && (() => {
            const targetName =
              resolvedTarget.kind === 'weapon'
                ? resolvedTarget.weapon.name
                : resolvedTarget.kind === 'grid_cube' || resolvedTarget.kind === 'cargo_cube'
                  ? resolvedTarget.cube.name
                  : resolvedTarget.mod.name;
            return (
              <div
                data-testid="forge-mobile-selected-banner"
                className="lg:hidden px-3 py-2 rounded-lg bg-[#231A0F] border border-[#F5C563]/75 flex items-center justify-between gap-2 text-xs shadow-md"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-mono-tabular uppercase tracking-wide text-[#F5C563] font-bold">
                    On Anvil · {selectedMeta.name}
                  </div>
                  <div className="font-semibold text-[#FAF2E2] truncate">
                    {targetName}
                    {currentValidation && !currentValidation.valid && (
                      <span className="text-rose-300 font-normal ml-1.5">
                        ({currentValidation.reason})
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={scrollToAnvil}
                  className="wh-btn-brass shrink-0 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>View Anvil</span>
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })()}

          {/* WEAPONS / SLOTS LIST */}
          {category === 'weapons' && (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1 hangar-scroll">
              {selectedOrbId === 'add_socket' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-[#9AA5B8]">
                    Owned Weapon Chassis ({weapons.length})
                  </div>
                  {weapons.map((wpn) => {
                    const check = validateOrbOnWeapon(selectedOrbId, wpn);
                    const isEquipped = wpn.id === equippedWeapon.id;
                    const chosen = isSelectedTarget({ kind: 'weapon', weaponId: wpn.id });
                    const rarityMeta = RARITY_META[wpn.rarity];
                    return (
                      <button
                        key={wpn.id}
                        type="button"
                        onClick={() => selectTarget({ kind: 'weapon', weaponId: wpn.id })}
                        className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          chosen
                            ? 'bg-[#1D2436] border-[#D4A048] ring-1 ring-[#D4A048]/60'
                            : check.valid
                              ? 'bg-[#141A26] border-[#293449] hover:border-[#D4A048]/55'
                              : 'bg-[#10141F] border-[#1F2736] opacity-60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <WeaponIcon archetypeId={wpn.archetypeId} size={34} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-xs font-semibold truncate ${rarityMeta.textClass}`}>
                                {wpn.name}
                              </span>
                              <ItemLevelBadge level={wpn.itemLevel} size="xs" />
                              <ItemRarityBadge rarity={wpn.rarity} size="xs" />
                              {wpn.locked && (
                                <Lock className="w-3 h-3 text-[#D4A048] shrink-0" aria-label="Salvage locked" />
                              )}
                            </div>
                            <div className="text-[11px] text-[#9AA5B8] font-mono-tabular mt-0.5">
                              {isEquipped ? 'Equipped · ' : 'Armory · '}
                              {wpn.totalSlots} / {getWeaponMaxSlotCap(wpn)} Slots
                              {wpn.socketPunched ? ' · Punched 1/1' : ''}
                              {wpn.specialtyName ? ` · ${wpn.specialtyName}` : ''}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${
                            check.valid ? 'text-purple-300' : 'text-[#9AA5B8]'
                          }`}
                        >
                          {check.valid ? `${wpn.totalSlots} → ${wpn.totalSlots + 1}` : check.reason}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedOrbId === 'remove_locked_mod' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-[#9AA5B8]">
                    Riveted Slots on Equipped Weapon · {equippedWeapon.name}
                  </div>
                  {equippedLockedSlots.length === 0 ? (
                    <div className="px-3.5 py-6 rounded-lg bg-[#111622] border border-[#222B3D] text-center text-xs text-[#9AA5B8]">
                      Your equipped <strong className="text-[#F4EFE6]">{equippedWeapon.name}</strong> has no riveted (locked) innate slots. Switch weapons in the Weapons tab to unrivet another chassis.
                    </div>
                  ) : (
                    equippedLockedSlots.map(({ slotIndex, mod }) => {
                      const chosen = isSelectedTarget({ kind: 'locked_slot', slotIndex });
                      const rarityMeta = RARITY_META[mod.rarity];
                      return (
                        <button
                          key={`locked-${slotIndex}`}
                          type="button"
                          onClick={() => selectTarget({ kind: 'locked_slot', slotIndex })}
                          className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                            chosen
                              ? 'bg-[#221A18] border-orange-400 ring-1 ring-orange-400/60'
                              : 'bg-[#141A26] border-[#293449] hover:border-orange-400/60'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ModuleIcon module={mod} size={32} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`text-xs font-semibold truncate ${rarityMeta.textClass}`}>
                                  {mod.name}
                                </span>
                                <ItemLevelBadge level={mod.itemLevel} size="xs" />
                                <ItemRarityBadge rarity={mod.rarity} size="xs" />
                              </div>
                              <div className="text-[11px] text-[#9AA5B8] mt-0.5 truncate">
                                Slot #{slotIndex + 1} · Riveted · {mod.summary}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] font-mono-tabular font-semibold text-orange-300 whitespace-nowrap shrink-0">
                            Unrivet
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {selectedOrbId === 'lock_upgrade_mod' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-[#9AA5B8]">
                    Filled Open Slots on Equipped Weapon · {equippedWeapon.name}
                  </div>
                  {equippedOpenModules.length === 0 ? (
                    <div className="px-3.5 py-6 rounded-lg bg-[#111622] border border-[#222B3D] text-center text-xs text-[#9AA5B8]">
                      Slot a module into an open slot on <strong className="text-[#F4EFE6]">{equippedWeapon.name}</strong> in the Weapons tab to Rivet-Seal it.
                    </div>
                  ) : (
                    equippedOpenModules.map(({ slotIndex, mod }) => {
                      const check = validateOrbOnOpenSlot(
                        selectedOrbId,
                        equippedWeapon,
                        slotIndex,
                        mod
                      );
                      const chosen = isSelectedTarget({
                        kind: 'open_slot',
                        slotIndex,
                        moduleId: mod.id,
                      });
                      const rarityMeta = RARITY_META[mod.rarity];
                      return (
                        <button
                          key={`open-${slotIndex}-${mod.id}`}
                          type="button"
                          onClick={() =>
                            selectTarget({
                              kind: 'open_slot',
                              slotIndex,
                              moduleId: mod.id,
                            })
                          }
                          className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                            chosen
                              ? 'bg-[#25151E] border-rose-400 ring-1 ring-rose-400/60'
                              : check.valid
                                ? 'bg-[#141A26] border-[#293449] hover:border-rose-400/60'
                                : 'bg-[#10141F] border-[#1F2736] opacity-60'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ModuleIcon module={mod} size={32} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`text-xs font-semibold truncate ${rarityMeta.textClass}`}>
                                  {mod.name}
                                </span>
                                <ItemLevelBadge level={mod.itemLevel} size="xs" />
                                <ItemRarityBadge rarity={mod.rarity} size="xs" />
                              </div>
                              <div className="text-[11px] text-[#9AA5B8] mt-0.5 truncate">
                                Slot #{slotIndex + 1} · Open
                              </div>
                            </div>
                          </div>
                          <span
                            className={`text-[11px] font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${
                              check.valid ? 'text-rose-300' : 'text-[#9AA5B8]'
                            }`}
                          >
                            {check.valid ? '+1 Rarity · +4 iLvl' : check.reason}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {/* ORDNANCE MODULES LIST (EQUIPPED + CARGO) */}
          {category === 'modules' && (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1 hangar-scroll">
              {equippedOpenModules.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[#9AA5B8]">
                    Equipped on {equippedWeapon.name} ({equippedOpenModules.length})
                  </div>
                  {equippedOpenModules.map(({ slotIndex, mod }) => {
                    const check = validateOrbOnModule(selectedOrbId, mod);
                    const chosen = isSelectedTarget({
                      kind: 'open_slot',
                      slotIndex,
                      moduleId: mod.id,
                    });
                    const rarityMeta = RARITY_META[mod.rarity];
                    return (
                      <button
                        key={`eq-mod-${slotIndex}-${mod.id}`}
                        type="button"
                        onClick={() =>
                          selectTarget({
                            kind: 'open_slot',
                            slotIndex,
                            moduleId: mod.id,
                          })
                        }
                        className={`w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          chosen
                            ? 'bg-[#1D2436] border-[#D4A048] ring-1 ring-[#D4A048]/60'
                            : check.valid
                              ? 'bg-[#141A26] border-[#293449] hover:border-[#D4A048]/55'
                              : 'bg-[#10141F] border-[#1F2736] opacity-55'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ModuleIcon module={mod} size={30} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-xs font-semibold truncate ${rarityMeta.textClass}`}>
                                {mod.name}
                              </span>
                              <ItemLevelBadge level={mod.itemLevel} size="xs" />
                              <ItemRarityBadge rarity={mod.rarity} size="xs" />
                              {mod.locked && (
                                <Lock className="w-3 h-3 text-[#D4A048] shrink-0" aria-label="Salvage locked" />
                              )}
                            </div>
                            <div className="text-[11px] text-[#9AA5B8] truncate mt-0.5">
                              Slot #{slotIndex + 1}
                              {mod.affixLabel ? ` · ${mod.affixLabel}` : ''}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${
                            check.valid ? selectedMeta.textClass : 'text-[#9AA5B8]'
                          }`}
                        >
                          {check.valid ? selectedMeta.shortName : check.reason}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-[#9AA5B8]">
                  Ordnance Cargo ({cargo.length})
                </div>
                {cargo.length === 0 ? (
                  <div className="px-3 py-4 rounded-lg bg-[#111622] border border-[#222B3D] text-center text-xs text-[#9AA5B8]">
                    No spare Ordnance Modules in Cargo.
                  </div>
                ) : (
                  cargo.map((mod) => {
                    const check = validateOrbOnModule(selectedOrbId, mod);
                    const chosen = isSelectedTarget({ kind: 'cargo_module', moduleId: mod.id });
                    const rarityMeta = RARITY_META[mod.rarity];
                    return (
                      <button
                        key={`cargo-mod-${mod.id}`}
                        type="button"
                        onClick={() => selectTarget({ kind: 'cargo_module', moduleId: mod.id })}
                        className={`w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          chosen
                            ? 'bg-[#1D2436] border-[#D4A048] ring-1 ring-[#D4A048]/60'
                            : check.valid
                              ? 'bg-[#141A26] border-[#293449] hover:border-[#D4A048]/55'
                              : 'bg-[#10141F] border-[#1F2736] opacity-55'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ModuleIcon module={mod} size={30} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-xs font-semibold truncate ${rarityMeta.textClass}`}>
                                {mod.name}
                              </span>
                              <ItemLevelBadge level={mod.itemLevel} size="xs" />
                              <ItemRarityBadge rarity={mod.rarity} size="xs" />
                              {mod.locked && (
                                <Lock className="w-3 h-3 text-[#D4A048] shrink-0" aria-label="Salvage locked" />
                              )}
                            </div>
                            <div className="text-[11px] text-[#9AA5B8] truncate mt-0.5">
                              Cargo
                              {mod.affixLabel ? ` · ${mod.affixLabel}` : ''}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${
                            check.valid ? selectedMeta.textClass : 'text-[#9AA5B8]'
                          }`}
                        >
                          {check.valid ? selectedMeta.shortName : check.reason}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* DEFENSE POWER CUBES LIST (GRID + CARGO) */}
          {category === 'cubes' && (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1 hangar-scroll">
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-[#9AA5B8]">
                  Equipped on Defense Grid ({equippedGridCubes.length})
                </div>
                {equippedGridCubes.length === 0 ? (
                  <div className="px-3 py-4 rounded-lg bg-[#111622] border border-[#222B3D] text-center text-xs text-[#9AA5B8]">
                    No Power Cubes slotted on your Defense Grid yet.
                  </div>
                ) : (
                  equippedGridCubes.map(({ cellIndex, cube, active }) => {
                    const check = validateOrbOnPowerCube(selectedOrbId, cube);
                    const chosen = isSelectedTarget({
                      kind: 'grid_cube',
                      cellIndex,
                      cubeId: cube.id,
                    });
                    const rarityMeta = RARITY_META[cube.rarity];
                    const pillarMeta = CUBE_TYPE_META[cube.cubeType];
                    return (
                      <button
                        key={`grid-cube-${cellIndex}-${cube.id}`}
                        type="button"
                        onClick={() =>
                          selectTarget({ kind: 'grid_cube', cellIndex, cubeId: cube.id })
                        }
                        className={`w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          chosen
                            ? 'bg-[#1D2436] border-[#D4A048] ring-1 ring-[#D4A048]/60'
                            : check.valid
                              ? 'bg-[#141A26] border-[#293449] hover:border-[#D4A048]/55'
                              : 'bg-[#10141F] border-[#1F2736] opacity-55'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PowerCubeIcon
                            type={cube.cubeType}
                            size={32}
                            activeSynergy={active}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-xs font-semibold truncate ${rarityMeta.textClass}`}>
                                {cube.name}
                              </span>
                              <ItemLevelBadge level={cube.itemLevel} size="xs" />
                              <ItemRarityBadge rarity={cube.rarity} size="xs" />
                              {cube.locked && (
                                <Lock className="w-3 h-3 text-[#D4A048] shrink-0" aria-label="Salvage locked" />
                              )}
                            </div>
                            <div className="text-[11px] text-[#9AA5B8] truncate mt-0.5">
                              <span className={pillarMeta.textClass}>
                                {formatGridCellLabel(cellIndex, defenseGrid.cols)}
                              </span>
                              {' · '}
                              {cube.summary}
                              {' · '}
                              {cube.synergy
                                ? `${cube.synergy.name}${active ? ' (Active)' : ' (Inactive)'}`
                                : 'Plain +25%'}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${
                            check.valid ? selectedMeta.textClass : 'text-[#9AA5B8]'
                          }`}
                        >
                          {check.valid ? selectedMeta.shortName : check.reason}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-[#9AA5B8]">
                  Defense Cube Cargo ({cubeCargo.length})
                </div>
                {cubeCargo.length === 0 ? (
                  <div className="px-3 py-4 rounded-lg bg-[#111622] border border-[#222B3D] text-center text-xs text-[#9AA5B8]">
                    No spare Power Cubes in Cargo.
                  </div>
                ) : (
                  cubeCargo.map((cube) => {
                    const check = validateOrbOnPowerCube(selectedOrbId, cube);
                    const chosen = isSelectedTarget({ kind: 'cargo_cube', cubeId: cube.id });
                    const rarityMeta = RARITY_META[cube.rarity];
                    return (
                      <button
                        key={`cargo-cube-${cube.id}`}
                        type="button"
                        onClick={() => selectTarget({ kind: 'cargo_cube', cubeId: cube.id })}
                        className={`w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          chosen
                            ? 'bg-[#1D2436] border-[#D4A048] ring-1 ring-[#D4A048]/60'
                            : check.valid
                              ? 'bg-[#141A26] border-[#293449] hover:border-[#D4A048]/55'
                              : 'bg-[#10141F] border-[#1F2736] opacity-55'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PowerCubeIcon type={cube.cubeType} size={32} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-xs font-semibold truncate ${rarityMeta.textClass}`}>
                                {cube.name}
                              </span>
                              <ItemLevelBadge level={cube.itemLevel} size="xs" />
                              <ItemRarityBadge rarity={cube.rarity} size="xs" />
                              {cube.locked && (
                                <Lock className="w-3 h-3 text-[#D4A048] shrink-0" aria-label="Salvage locked" />
                              )}
                            </div>
                            <div className="text-[11px] text-[#9AA5B8] truncate mt-0.5">
                              Cargo · {cube.summary} ·{' '}
                              {cube.synergy ? cube.synergy.name : 'Plain +25%'}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${
                            check.valid ? selectedMeta.textClass : 'text-[#9AA5B8]'
                          }`}
                        >
                          {check.valid ? selectedMeta.shortName : check.reason}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </section>

        {/* RIGHT COLUMN (6 cols): PAINTED DIESELPUNK FORGE HEARTH & BRASS ANVIL STAGE */}
        <section
          ref={anvilSectionRef}
          className={`lg:col-span-6 scroll-mt-2 relative rounded-2xl bg-[#120C08] border overflow-hidden shadow-[0_14px_34px_rgba(0,0,0,0.72)] transition-colors duration-200 flex flex-col justify-between min-h-[380px] ${
            forgeFlash ? 'border-[#FDE047] forge-anvil-recoil' : 'border-[#B6853D]/65'
          }`}
        >
          {/* Full-Bleed Painted Dieselpunk Forge Hearth & Riveted Brass Anvil */}
          {!anvilImgFailed && (
            <img
              src={HANGAR_ASSETS.forgeAnvil}
              alt="Dieselpunk brass anvil beside a glowing coal furnace hearth and hanging aviation workshop tools"
              referrerPolicy="no-referrer"
              onError={() => setAnvilImgFailed(true)}
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-88"
            />
          )}
          {/* Warm furnace glow breathing on left hearth */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hangar-lamp-breath"
            style={{
              background:
                'radial-gradient(ellipse at 18% 55%, rgba(251, 146, 60, 0.24), transparent 52%)',
            }}
          />
          {/* Subtle top/bottom vignette keeping the coal hearth & brass anvil unmistakably visible */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0D0907]/82 via-[#120D09]/34 to-[#0B0A0C]/94"
          />

          {/* Compositor-only hammer impact flash, shockwave ring & orb-tinted ember sparks */}
          <ForgeSparkBurst
            strikeId={forgeStrike.id}
            palette={getForgeSparkPalette(forgeStrike.orbId)}
          />

          <div className="relative z-10 p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm sm:text-base font-bold text-[#FAF2E2] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
              2. Brass Anvil Forge
            </h3>
            <span className="text-xs font-mono-tabular text-[#F5C563] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              {selectedMeta.name} · ×{selectedOrbCount}
            </span>
          </div>

          {!resolvedTarget ? (
            <div className="my-auto py-10 px-4 text-center space-y-3">
              <div className="flex justify-center">
                <div className="w-16 h-16 rounded-full wh-socket-well border-2 border-[#D4A048]/80 flex items-center justify-center shadow-[0_0_24px_rgba(245,176,65,0.32)]">
                  <CraftOrbIcon orbId={selectedOrbId} className="w-10 h-10" />
                </div>
              </div>
              <div className="space-y-1 max-w-sm mx-auto">
                <div className={`font-display text-base font-bold drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] ${selectedMeta.textClass}`}>
                  {selectedMeta.name}
                </div>
                <div className="text-sm font-semibold text-[#FAF2E2] leading-snug drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                  {selectedMeta.shortRule}
                </div>
                <div className="text-[11px] font-mono-tabular text-[#DFD2BA] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                  Targets: {selectedMeta.scopeLabel} · Pick an item on the left to set it on the anvil
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* GYRO-ALIGNER DETERMINISTIC TRAIT SELECTOR */}
              {selectedOrbId === 'tune_cube_synergy' && gyroOptionPreviews && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-teal-300">
                    Choose Target Trait
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {gyroOptionPreviews.map((opt) => {
                      const picked = selectedSynergyChoice === opt.id;
                      const key = opt.id ?? 'plain';
                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={opt.isCurrent}
                          onClick={() => setSelectedSynergyChoice(opt.id)}
                          className={`text-left p-2.5 rounded-lg border transition-colors min-h-[64px] ${
                            opt.isCurrent
                              ? 'bg-[#111622] border-[#253044] opacity-55 cursor-not-allowed'
                              : picked
                                ? 'bg-teal-950/50 border-teal-400 ring-1 ring-teal-400/60 cursor-pointer'
                                : 'bg-[#141A26] border-[#2A354A] hover:border-teal-400/60 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-semibold text-[#F4EFE6] truncate">
                              {opt.name}
                            </span>
                            {opt.isCurrent ? (
                              <span className="text-[10px] font-mono-tabular text-[#9AA5B8] shrink-0">
                                Current
                              </span>
                            ) : opt.wouldBeActive !== undefined ? (
                              <span
                                className={`text-[10px] font-mono-tabular font-semibold shrink-0 ${
                                  opt.wouldBeActive ? 'text-emerald-300' : 'text-amber-300'
                                }`}
                              >
                                {opt.wouldBeActive ? 'Active Here' : 'Inactive Here'}
                              </span>
                            ) : null}
                          </div>
                          <div className="text-[11px] text-[#9AA5B8] mt-0.5 leading-snug">
                            {opt.conditionText} ·{' '}
                            <span className="text-teal-200">{opt.bonusText}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* BEFORE -> AFTER SIDE-BY-SIDE CARDS */}
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2 items-stretch">
                {/* BEFORE CARD */}
                <div className="rounded-lg bg-[#110D0A]/84 border border-[#7E5D33]/45 p-3 space-y-1.5 backdrop-blur-[1px]">
                  <div className="text-[11px] font-semibold text-[#9AA5B8]">Before</div>

                  {resolvedTarget.kind === 'weapon' && (
                    <>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`text-xs font-semibold ${WORKSHOP_RARITY_TEXT[resolvedTarget.weapon.rarity]}`}>
                          {resolvedTarget.weapon.name}
                        </span>
                        <ItemRarityBadge rarity={resolvedTarget.weapon.rarity} size="xs" />
                      </div>
                      <div className="text-[11px] text-[#CBD5E1] font-mono-tabular">
                        {resolvedTarget.weapon.totalSlots}/{getWeaponMaxSlotCap(resolvedTarget.weapon)} Slots
                        {resolvedTarget.weapon.socketPunched ? ' · Punched 1/1' : ''} · Lv {resolvedTarget.weapon.itemLevel}
                      </div>
                      {resolvedTarget.weapon.specialtyName && (
                        <div className="text-[11px] text-[#9AA5B8]">
                          {resolvedTarget.weapon.specialtyName}
                        </div>
                      )}
                    </>
                  )}

                  {resolvedTarget.kind === 'locked_slot' && (
                    <>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`text-xs font-semibold ${WORKSHOP_RARITY_TEXT[resolvedTarget.mod.rarity]}`}>
                          {resolvedTarget.mod.name}
                        </span>
                        <ItemRarityBadge rarity={resolvedTarget.mod.rarity} size="xs" />
                      </div>
                      <div className="text-[11px] text-[#CBD5E1] font-mono-tabular">
                        Slot #{resolvedTarget.slotIndex + 1} · Riveted · Lv {resolvedTarget.mod.itemLevel}
                      </div>
                      <div className="text-[11px] text-[#9AA5B8] leading-snug">
                        {resolvedTarget.mod.summary}
                      </div>
                    </>
                  )}

                  {(resolvedTarget.kind === 'open_slot' ||
                    resolvedTarget.kind === 'cargo_module') && (
                    <>
                      <div className={`text-xs font-semibold ${WORKSHOP_RARITY_TEXT[resolvedTarget.mod.rarity]}`}>
                        {resolvedTarget.mod.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#CBD5E1] font-mono-tabular">
                        <ItemRarityBadge rarity={resolvedTarget.mod.rarity} size="xs" />
                        <span>Lv {resolvedTarget.mod.itemLevel}</span>
                      </div>
                      <div className="text-[11px] text-[#9AA5B8] leading-snug">
                        {resolvedTarget.mod.summary}
                      </div>
                      {resolvedTarget.mod.affixLabel && (
                        <div className="text-[11px] text-amber-200/90 leading-snug">
                          {resolvedTarget.mod.affixLabel}
                        </div>
                      )}
                    </>
                  )}

                  {(resolvedTarget.kind === 'grid_cube' ||
                    resolvedTarget.kind === 'cargo_cube') && (
                    <>
                      <div className={`text-xs font-semibold ${WORKSHOP_RARITY_TEXT[resolvedTarget.cube.rarity]}`}>
                        {resolvedTarget.cube.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#CBD5E1] font-mono-tabular">
                        <ItemRarityBadge rarity={resolvedTarget.cube.rarity} size="xs" />
                        <span>Lv {resolvedTarget.cube.itemLevel}</span>
                      </div>
                      <div className="text-[11px] text-[#F4EFE6] font-mono-tabular">
                        {resolvedTarget.cube.summary}
                      </div>
                      <div className="text-[11px] text-[#9AA5B8] leading-snug">
                        {resolvedTarget.cube.synergy
                          ? `${resolvedTarget.cube.synergy.name} (${resolvedTarget.cube.synergy.shortHint})`
                          : 'Plain High-Output (+25%)'}
                      </div>
                      {resolvedTarget.cube.affixLabel && (
                        <div className="text-[11px] text-amber-200/90 leading-snug">
                          {resolvedTarget.cube.affixLabel}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* DIRECTIONAL ARROW */}
                <div className="flex items-center justify-center py-0.5 sm:py-0">
                  <ArrowRight className="w-4 h-4 text-[#D4A048] rotate-90 sm:rotate-0" />
                </div>

                {/* AFTER CARD */}
                <div
                  className={`rounded-lg border p-3 space-y-1.5 backdrop-blur-[1px] ${
                    currentValidation?.valid
                      ? 'bg-[#18120B]/88 border-[#D4A048]/65'
                      : 'bg-[#110D0A]/82 border-[#4A3822]/45 opacity-75'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-[#FDE047]">After</div>

                  {!currentValidation?.valid ? (
                    <div className="text-xs text-rose-300 leading-snug">
                      {currentValidation?.reason ?? 'Not eligible for this orb.'}
                    </div>
                  ) : resolvedTarget.kind === 'weapon' ? (
                    <>
                      <div className={`text-xs font-semibold ${WORKSHOP_RARITY_TEXT[resolvedTarget.weapon.rarity]}`}>
                        {resolvedTarget.weapon.name}
                      </div>
                      <div className="text-[11px] text-emerald-300 font-mono-tabular font-semibold">
                        {resolvedTarget.weapon.totalSlots + 1} Slots (+1 Open)
                      </div>
                      <div className="text-[11px] text-[#9AA5B8]">
                        Adds a trailing open ordnance slot
                      </div>
                    </>
                  ) : resolvedTarget.kind === 'locked_slot' ? (
                    <>
                      <div className="text-xs font-semibold text-orange-200">
                        Empty Open Slot #{resolvedTarget.slotIndex + 1}
                      </div>
                      <div className="text-[11px] text-rose-300 leading-snug">
                        Riveted module is permanently stripped and destroyed
                      </div>
                    </>
                  ) : (resolvedTarget.kind === 'open_slot' ||
                      resolvedTarget.kind === 'cargo_module') &&
                    selectedOrbId === 'reroll_mod' ? (
                    <>
                      <div className={`text-xs font-semibold ${WORKSHOP_RARITY_TEXT[resolvedTarget.mod.rarity]}`}>
                        {resolvedTarget.mod.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#CBD5E1] font-mono-tabular">
                        <ItemRarityBadge rarity={resolvedTarget.mod.rarity} size="xs" />
                        <span>Lv {resolvedTarget.mod.itemLevel}</span>
                      </div>
                      <div className="text-[11px] text-amber-200 leading-snug">
                        Fresh rolled bonus affixes (preserves Rarity, iLvl & Lock)
                      </div>
                    </>
                  ) : moduleProjection ? (
                    <>
                      <div className={`text-xs font-semibold ${WORKSHOP_RARITY_TEXT[moduleProjection.nextRarity]}`}>
                        {moduleProjection.basePreview.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-emerald-300 font-mono-tabular font-semibold">
                        <ItemRarityBadge rarity={moduleProjection.nextRarity} size="xs" />
                        <span>Lv {moduleProjection.nextItemLevel}</span>
                      </div>
                      <div className="text-[11px] text-[#F4EFE6] leading-snug">
                        {moduleProjection.basePreview.summary}
                      </div>
                      <div className="text-[11px] text-[#E6C792] leading-snug">
                        {moduleProjection.affixNote}
                      </div>
                    </>
                  ) : cubeProjection ? (
                    <>
                      <div className={`text-xs font-semibold ${WORKSHOP_RARITY_TEXT[cubeProjection.nextRarity]}`}>
                        {cubeProjection.projectedCube.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-emerald-300 font-mono-tabular font-semibold">
                        <ItemRarityBadge rarity={cubeProjection.nextRarity} size="xs" />
                        <span>Lv {cubeProjection.nextItemLevel}</span>
                      </div>
                      <div className="text-[11px] text-[#F4EFE6] font-mono-tabular">
                        {cubeProjection.projectedCube.summary}
                        {resolvedTarget.kind === 'grid_cube' ||
                        resolvedTarget.kind === 'cargo_cube'
                          ? (() => {
                              const d = formatSignedDelta(
                                resolvedTarget.cube.primaryValue,
                                cubeProjection.nextPrimaryValue
                              );
                              return d ? (
                                <span
                                  className={`ml-1.5 font-semibold ${
                                    d.startsWith('+') ? 'text-emerald-300' : 'text-amber-300'
                                  }`}
                                >
                                  ({d})
                                </span>
                              ) : null;
                            })()
                          : null}
                      </div>
                      <div className="text-[11px] text-amber-200 leading-snug">
                        {cubeProjection.nextSynergy
                          ? `${cubeProjection.nextSynergy.name} (${cubeProjection.nextSynergy.bonusText})`
                          : 'Plain High-Output (+25% Base Stat)'}
                      </div>
                      <div className="text-[11px] text-[#9AA5B8] leading-snug">
                        {cubeProjection.affixNote}
                      </div>
                    </>
                  ) : null}
                </div>
              </div>

              {/* LIVE DEFENSE GRID IMPACT PREVIEW (FOR EQUIPPED GRID CUBES) */}
              {resolvedTarget.kind === 'grid_cube' &&
                cubeProjection?.projectedGridProfile &&
                currentValidation?.valid && (
                  <div className="rounded-lg bg-[#140F0B]/88 border border-[#B6853D]/45 px-3 py-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#F6D58B]">
                        Live {formatGridCellLabel(resolvedTarget.cellIndex, defenseGrid.cols)} Impact
                      </span>
                      {cubeProjection.nextSynergy ? (
                        <span
                          className={`font-mono-tabular font-semibold ${
                            cubeProjection.projectedSynergyActive
                              ? 'text-emerald-300'
                              : 'text-amber-300'
                          }`}
                        >
                          {cubeProjection.projectedSynergyActive
                            ? 'Synergy Active'
                            : `Inactive — needs ${cubeProjection.nextSynergy.conditionText}`}
                        </span>
                      ) : (
                        <span className="font-mono-tabular text-[#CBD5E1]">
                          Always Active (+25%)
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono-tabular">
                      {(
                        [
                          ['ARM', defenseProfile.armor, cubeProjection.projectedGridProfile.armor],
                          ['EVA', defenseProfile.evasion, cubeProjection.projectedGridProfile.evasion],
                          ['SHD', defenseProfile.maxShield, cubeProjection.projectedGridProfile.maxShield],
                          ['HUL', defenseProfile.maxHull, cubeProjection.projectedGridProfile.maxHull],
                        ] as Array<[string, number, number]>
                      ).map(([label, before, after]) => {
                        const delta = formatSignedDelta(before, after);
                        return (
                          <div key={label} className="text-[#CBD5E1]">
                            <span className="text-[#9AA5B8] mr-1">{label}</span>
                            <span className="text-[#F4EFE6] font-semibold">{after}</span>
                            {delta && (
                              <span
                                className={`ml-1 ${
                                  delta.startsWith('+') ? 'text-emerald-300' : 'text-rose-300'
                                }`}
                              >
                                {delta}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

              {/* DESTRUCTIVE / PERMANENT TWO-STEP CONFIRMATION */}
              {confirmingDestructive && selectedMeta.isDestructive ? (
                <div className="rounded-lg bg-rose-950/50 border border-rose-400/70 p-3 space-y-2.5">
                  <div className="flex items-start gap-2 text-xs text-rose-100 leading-snug">
                    <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                    <span>
                      {selectedOrbId === 'lock_upgrade_mod'
                        ? 'This permanently rivets the module onto your weapon chassis. You will need a Rivet-Breaker Torch to remove it later.'
                        : 'This permanently destroys the riveted module to reopen the slot.'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={executeForge}
                      className="wh-btn-crimson flex-1 min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      {selectedOrbId === 'lock_upgrade_mod'
                        ? 'Confirm Permanent Seal'
                        : 'Confirm Permanent Unrivet'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingDestructive(false)}
                      className="wh-btn-steel min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!canExecuteForge}
                  onClick={executeForge}
                  className={`w-full min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap ${
                    canExecuteForge
                      ? 'wh-btn-brass cursor-pointer'
                      : 'bg-[#1A1A20]/90 text-[#736D65] border border-[#35302B] cursor-not-allowed'
                  }`}
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>
                    {readOnly
                      ? 'Forge Locked in Flight'
                      : selectedOrbCount <= 0
                        ? `No ${selectedMeta.name} Available`
                        : selectedOrbId === 'lock_upgrade_mod'
                          ? 'Rivet-Seal Slot (+4 iLvl)'
                          : selectedOrbId === 'remove_locked_mod'
                            ? 'Unrivet Slot'
                            : `Strike with ${selectedMeta.name}`}
                  </span>
                </button>
              )}
            </div>
          )}
          </div>
        </section>
      </div>
      </>
      )}
    </div>
  );
}
