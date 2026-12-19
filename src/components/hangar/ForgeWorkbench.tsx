import { Stamp } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CRAFT_ORB_META,
  CRAFT_ORB_ORDER,
  DEFAULT_FORGE_CONTEXT,
  getCalibratorCost,
  getTotalCraftOrbCount,
  hasForgeNote,
  isForgeToolTechniqueKnown,
  projectCubeCraft,
  projectModuleCraft,
  TECHNIQUE_UNKNOWN_LABEL,
  validateCalibratorHold,
  validateCubeGraft,
  validateCubeInfusion,
  validateModuleGraft,
  validateModuleInfusion,
  validateOrbOnLockedSlot,
  validateOrbOnModule,
  validateOrbOnOpenSlot,
  validateOrbOnPowerCube,
  validateOrbOnWeapon,
  validateWeaponInfusion,
  type CraftValidation,
  type ForgeCraftContext,
} from '../../game/craftOrbs';
import {
  CUBE_SYNERGY_BLUEPRINTS,
  getCubeBonusAffixes,
  SYNERGIES_BY_CUBE_TYPE,
} from '../../game/defenseCatalog';
import { FORGE_NOTE_META } from '../../game/forgeNotes';
import {
  CompiledDefenseProfile,
  CraftOrbId,
  CraftOrbInventory,
  CubeBonusStatKey,
  CubeSynergyId,
  DefenseGridState,
  DefensiveRelicItem,
  ForgeAffixRecord,
  ModuleBonusStatKey,
  ModuleItem,
  PendingCalibration,
  PowerCubeItem,
  WeaponItem,
} from '../../game/types';
import { CraftOrbIcon } from '../CraftOrbIcon';
import { PowerCubeIcon } from '../defense/CubeGlyph';
import { SolarSealIcon } from '../SolarSealIcon';
import { ForgeNotesDrawer } from './forge/ForgeNotesDrawer';
import { ForgePreview, type GyroOptionPreview } from './forge/ForgePreview';
import {
  AffixChipRow,
  CalibrationChoicePanel,
  DonorList,
  type DonorEntry,
} from './forge/ForgeToolPanels';
import {
  getAllowedCategoriesForOrb,
  getDefaultCategoryForOrb,
  getResolvedTargetName,
  targetFitsOrb,
  type ForgeFeedback,
  type ForgeTarget,
  type ResolvedForgeTarget,
  type TargetCategory,
  type TargetCheck,
} from './forge/forgeTypes';
import { MasterworkBench } from './forge/MasterworkBench';
import { OrbPicker } from './forge/OrbPicker';
import { TargetPicker } from './forge/TargetPicker';
import { KeystoneRelicForgePanel } from './KeystoneRelicForgePanel';
import { ModuleIcon } from './ModuleIcon';
import { WeaponIcon } from './WeaponIcon';

type ActionResult = { ok: boolean; message: string };

/** Forge v2 state and actions (Phase 3). Optional so read-only callers can omit it. */
export interface ForgeV2Bindings {
  context: ForgeCraftContext;
  brassScrip: number;
  pendingCalibration?: PendingCalibration;
  onStartCalibration?: (kind: 'module' | 'cube', targetId: string, holdStat: string | null) => ActionResult;
  onResolveCalibration?: (choice: number | 'keep') => ActionResult;
  onApplyGraft?: (params: {
    targetKind: 'module' | 'cube';
    targetId: string;
    donorId: string;
    donorStat: string;
    replaceStat: string;
  }) => ActionResult;
  onApplyInfusion?: (params: {
    category: 'weapon' | 'module' | 'cube';
    targetId: string;
    donorId: string;
  }) => ActionResult;
  onApplyMasterwork?: (params: {
    category: 'weapon' | 'module' | 'cube';
    targetId: string;
    stat: string;
  }) => ActionResult;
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
  onApplyCraftOrbToWeapon?: (orbId: CraftOrbId, weaponId: string) => ActionResult;
  onApplyCraftOrbToLockedSlot?: (orbId: CraftOrbId, slotIndex: number) => ActionResult;
  onApplyCraftOrbToModule?: (
    orbId: CraftOrbId,
    moduleId: string,
    location: { type: 'cargo' } | { type: 'open_slot'; slotIndex: number }
  ) => ActionResult;
  onApplyCraftOrbLockUpgrade?: (slotIndex: number) => ActionResult;
  onApplyCraftOrbToCube?: (
    orbId: CraftOrbId,
    cubeId: string,
    location: { type: 'cargo' } | { type: 'grid'; cellIndex: number },
    targetSynergyId?: CubeSynergyId | null
  ) => ActionResult;
  onAwakenRelic?: (relicItemId: string) => ActionResult;
  onEtchRelicImprints?: (relicItemId: string, lockedImprintId?: string | null) => ActionResult;
  onForgeSuccess?: () => void;
  forgeV2?: ForgeV2Bindings;
}

const ok = (label: string): TargetCheck => ({ valid: true, label });
const bad = (label: string): TargetCheck => ({ valid: false, label });
const fromValidation = (v: CraftValidation, label: string): TargetCheck =>
  v.valid ? ok(label) : bad(v.reason ?? 'Invalid');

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
  forgeV2,
}: ForgeWorkbenchProps) {
  const ctx = forgeV2?.context ?? DEFAULT_FORGE_CONTEXT;
  const notes = ctx.notes;
  const totalOrbs = getTotalCraftOrbCount(craftOrbs);
  const showRelicBench =
    eternalLightUnlocked ||
    solarSeals > 0 ||
    equippedRelics.some(Boolean) ||
    relicCargo.length > 0;
  const sealUnlocked = hasForgeNote(ctx, 'the_seal');
  const showStationSwitcher = showRelicBench || sealUnlocked;

  const [forgeMode, setForgeMode] = useState<'orbs' | 'relics' | 'seal'>(() =>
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
      if ((craftOrbs[id] ?? 0) > 0 && isForgeToolTechniqueKnown(id, notes)) return id;
    }
    return 'upgrade_mod';
    // Only the first render picks the starting tool.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [selectedOrbId, setSelectedOrbId] = useState<CraftOrbId>(initialOrb);
  const [category, setCategory] = useState<TargetCategory>(() =>
    getDefaultCategoryForOrb(initialOrb, 'modules')
  );
  const [target, setTarget] = useState<ForgeTarget | null>(null);
  const [selectedSynergyChoice, setSelectedSynergyChoice] = useState<CubeSynergyId | null>(null);
  const [holdStat, setHoldStat] = useState<string | null>(null);
  const [donorId, setDonorId] = useState<string | null>(null);
  const [donorStat, setDonorStat] = useState<string | null>(null);
  const [replaceStat, setReplaceStat] = useState<string | null>(null);
  const [confirmingDestructive, setConfirmingDestructive] = useState(false);
  const [feedback, setFeedback] = useState<ForgeFeedback | null>(null);
  const [forgeFlash, setForgeFlash] = useState(false);
  const [forgeStrike, setForgeStrike] = useState<{ id: number; orbId: CraftOrbId }>({
    id: 0,
    orbId: initialOrb,
  });
  const anvilSectionRef = useRef<HTMLElement | null>(null);
  const calibrationPanelRef = useRef<HTMLDivElement | null>(null);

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
  const techniqueKnown = isForgeToolTechniqueKnown(selectedOrbId, notes);
  const allowedCategories = useMemo(
    () => getAllowedCategoriesForOrb(selectedOrbId),
    [selectedOrbId]
  );

  // Keep category synchronized when switching tools
  useEffect(() => {
    if (!allowedCategories.includes(category)) {
      setCategory(getDefaultCategoryForOrb(selectedOrbId, category));
    }
  }, [allowedCategories, category, selectedOrbId]);

  // Reset step state whenever the tool or target changes
  useEffect(() => {
    setConfirmingDestructive(false);
  }, [selectedOrbId, target, selectedSynergyChoice, donorId, donorStat, replaceStat]);

  const resetStepState = () => {
    setHoldStat(null);
    setDonorId(null);
    setDonorStat(null);
    setReplaceStat(null);
  };

  // Trigger brief compositor-safe anvil flash & recoil on successful craft
  useEffect(() => {
    if (!forgeFlash) return;
    const t = window.setTimeout(() => setForgeFlash(false), 460);
    return () => window.clearTimeout(t);
  }, [forgeFlash]);

  const handleSelectOrb = (orbId: CraftOrbId) => {
    if (orbId !== selectedOrbId) resetStepState();
    setSelectedOrbId(orbId);
    setConfirmingDestructive(false);
    setFeedback(null);
    setCategory(getDefaultCategoryForOrb(orbId, category));
    if (target && !targetFitsOrb(orbId, target)) setTarget(null);
  };

  // Resolve current live target item from state (survives in-place updates after forging)
  const resolvedTarget = useMemo<ResolvedForgeTarget | null>(() => {
    if (!target) return null;
    if (target.kind === 'weapon') {
      const weapon = weapons.find((w) => w.id === target.weaponId) ?? null;
      return weapon ? { kind: 'weapon', weapon } : null;
    }
    if (target.kind === 'locked_slot') {
      const mod = equippedWeapon.lockedSlots[target.slotIndex] ?? null;
      return mod ? { kind: 'locked_slot', slotIndex: target.slotIndex, mod } : null;
    }
    if (target.kind === 'open_slot') {
      const mod = openSlots[target.slotIndex] ?? null;
      return mod && mod.id === target.moduleId
        ? { kind: 'open_slot', slotIndex: target.slotIndex, mod }
        : null;
    }
    if (target.kind === 'cargo_module') {
      const mod = cargo.find((m) => m.id === target.moduleId) ?? null;
      return mod ? { kind: 'cargo_module', mod } : null;
    }
    if (target.kind === 'grid_cube') {
      const cube = defenseGrid.cells[target.cellIndex] ?? null;
      return cube && cube.id === target.cubeId
        ? { kind: 'grid_cube', cellIndex: target.cellIndex, cube }
        : null;
    }
    const cube = cubeCargo.find((c) => c.id === target.cubeId) ?? null;
    return cube ? { kind: 'cargo_cube', cube } : null;
  }, [cargo, cubeCargo, defenseGrid.cells, equippedWeapon.lockedSlots, openSlots, target, weapons]);

  const targetModule =
    resolvedTarget && (resolvedTarget.kind === 'open_slot' || resolvedTarget.kind === 'cargo_module')
      ? resolvedTarget.mod
      : null;
  const targetCube =
    resolvedTarget && (resolvedTarget.kind === 'grid_cube' || resolvedTarget.kind === 'cargo_cube')
      ? resolvedTarget.cube
      : null;
  const targetWeapon = resolvedTarget?.kind === 'weapon' ? resolvedTarget.weapon : null;

  // When selecting a Cube while Gyro-Aligner is active, auto-pick the first different pillar synergy
  const selectTarget = (next: ForgeTarget) => {
    resetStepState();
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
    if (selectedOrbId !== 'tune_cube_synergy' || !targetCube) return;
    const pool = SYNERGIES_BY_CUBE_TYPE[targetCube.cubeType];
    const currentId = targetCube.synergy?.id ?? null;
    if (
      selectedSynergyChoice === currentId ||
      (selectedSynergyChoice !== null && !pool.includes(selectedSynergyChoice))
    ) {
      setSelectedSynergyChoice(pool.find((id) => id !== currentId) ?? null);
    }
  }, [targetCube, selectedOrbId, selectedSynergyChoice]);

  // ---------- donors (Graft Torch / Infusion Core) ----------

  const donorModule = donorId ? cargo.find((m) => m.id === donorId) ?? null : null;
  const donorCube = donorId ? cubeCargo.find((c) => c.id === donorId) ?? null : null;
  const donorWeapon = donorId ? weapons.find((w) => w.id === donorId) ?? null : null;

  const donorEntries = useMemo<DonorEntry[]>(() => {
    if (selectedOrbId === 'graft') {
      if (targetModule) {
        return cargo
          .filter((m) => m.id !== targetModule.id && m.kind === targetModule.kind && (m.bonusStats ?? []).length > 0)
          .map((m) => ({
            id: m.id,
            name: m.name,
            rarity: m.rarity,
            itemLevel: m.itemLevel,
            sub: m.affixLabel ?? '',
            icon: <ModuleIcon module={m} size={26} />,
            locked: m.locked,
            disabledReason: m.locked ? 'Salvage Locked' : m.mythicAspectId ? 'Mythic' : undefined,
          }));
      }
      if (targetCube) {
        return cubeCargo
          .filter((c) => c.id !== targetCube.id && c.cubeType === targetCube.cubeType && (getCubeBonusAffixes(c) ?? []).length > 0)
          .map((c) => ({
            id: c.id,
            name: c.name,
            rarity: c.rarity,
            itemLevel: c.itemLevel,
            sub: c.affixLabel ?? '',
            icon: <PowerCubeIcon type={c.cubeType} size={26} />,
            locked: c.locked,
            disabledReason: c.locked ? 'Salvage Locked' : c.mythicAspectId ? 'Mythic' : undefined,
          }));
      }
      return [];
    }
    if (selectedOrbId === 'infusion_core') {
      const higher = (lvl: number, base: number) => (lvl > base ? undefined : 'Not higher');
      if (targetModule) {
        return cargo
          .filter((m) => m.id !== targetModule.id && m.itemLevel > targetModule.itemLevel)
          .map((m) => ({
            id: m.id,
            name: m.name,
            rarity: m.rarity,
            itemLevel: m.itemLevel,
            sub: `${m.kind} · Cargo`,
            icon: <ModuleIcon module={m} size={26} />,
            locked: m.locked,
            disabledReason: m.locked ? 'Salvage Locked' : m.mythicAspectId ? 'Mythic' : higher(m.itemLevel, targetModule.itemLevel),
          }));
      }
      if (targetCube) {
        return cubeCargo
          .filter((c) => c.id !== targetCube.id && c.itemLevel > targetCube.itemLevel)
          .map((c) => ({
            id: c.id,
            name: c.name,
            rarity: c.rarity,
            itemLevel: c.itemLevel,
            sub: 'Cube Cargo',
            icon: <PowerCubeIcon type={c.cubeType} size={26} />,
            locked: c.locked,
            disabledReason: c.locked ? 'Salvage Locked' : c.mythicAspectId ? 'Mythic' : undefined,
          }));
      }
      if (targetWeapon) {
        return weapons
          .filter((w) => w.id !== targetWeapon.id && w.itemLevel > targetWeapon.itemLevel)
          .map((w) => ({
            id: w.id,
            name: w.name,
            rarity: w.rarity,
            itemLevel: w.itemLevel,
            sub: `${w.totalSlots} slots · Armory`,
            icon: <WeaponIcon archetypeId={w.archetypeId} size={26} />,
            locked: w.locked,
            disabledReason: w.locked
              ? 'Salvage Locked'
              : w.id === equippedWeapon.id
                ? 'Equipped'
                : w.mythicAspectId
                  ? 'Mythic'
                  : undefined,
          }));
      }
    }
    return [];
  }, [cargo, cubeCargo, equippedWeapon.id, selectedOrbId, targetCube, targetModule, targetWeapon, weapons]);

  // ---------- current target affixes (Calibrator Hold / Graft) ----------

  const targetAffixes = useMemo<ForgeAffixRecord[]>(
    () =>
      targetModule
        ? targetModule.bonusStats ?? []
        : targetCube
          ? getCubeBonusAffixes(targetCube) ?? []
          : [],
    [targetCube, targetModule]
  );
  const targetMasterwork = targetModule?.masterworkAffix ?? targetCube?.masterworkAffix;

  // ---------- validation of the (tool, target) pair ----------

  const currentValidation = useMemo<CraftValidation | null>(() => {
    if (!resolvedTarget) return null;
    if (!techniqueKnown) {
      const note = selectedMeta.requiresNote;
      return {
        valid: false,
        preview: '',
        reason: `${TECHNIQUE_UNKNOWN_LABEL}${note ? ` (${FORGE_NOTE_META[note].title})` : ''}`,
      };
    }
    if (selectedOrbId === 'graft') {
      if (targetModule) {
        return validateModuleGraft(
          targetModule,
          donorModule,
          donorStat as ModuleBonusStatKey | null,
          replaceStat as ModuleBonusStatKey | null,
          ctx
        );
      }
      if (targetCube) {
        return validateCubeGraft(
          targetCube,
          donorCube,
          donorStat as CubeBonusStatKey | null,
          replaceStat as CubeBonusStatKey | null,
          ctx
        );
      }
      return { valid: false, preview: '', reason: 'Graft targets a module or cube' };
    }
    if (selectedOrbId === 'infusion_core') {
      if (targetModule) return validateModuleInfusion(targetModule, donorModule, ctx);
      if (targetCube) return validateCubeInfusion(targetCube, donorCube, ctx);
      if (targetWeapon) return validateWeaponInfusion(targetWeapon, donorWeapon, ctx, equippedWeapon.id);
      return { valid: false, preview: '', reason: 'Not an Infusion target' };
    }
    if (selectedOrbId === 'reroll_mod') {
      const base = targetModule
        ? validateOrbOnModule('reroll_mod', targetModule, ctx)
        : targetCube
          ? validateOrbOnPowerCube('reroll_mod', targetCube, undefined, ctx)
          : null;
      if (!base || !base.valid) return base;
      const hold = validateCalibratorHold(
        targetAffixes.map((a) => a.stat),
        holdStat,
        targetMasterwork
      );
      if (!hold.valid) return hold;
      if (selectedOrbCount < getCalibratorCost(Boolean(holdStat))) {
        return { valid: false, preview: '', reason: 'Hold needs 2 Calibrators' };
      }
      return base;
    }
    if (resolvedTarget.kind === 'weapon') {
      return validateOrbOnWeapon(selectedOrbId, resolvedTarget.weapon);
    }
    if (resolvedTarget.kind === 'locked_slot') {
      return validateOrbOnLockedSlot(selectedOrbId, equippedWeapon, resolvedTarget.slotIndex, ctx);
    }
    if (resolvedTarget.kind === 'open_slot') {
      return validateOrbOnOpenSlot(selectedOrbId, equippedWeapon, resolvedTarget.slotIndex, resolvedTarget.mod, ctx);
    }
    if (resolvedTarget.kind === 'cargo_module') {
      return validateOrbOnModule(selectedOrbId, resolvedTarget.mod, ctx);
    }
    return validateOrbOnPowerCube(
      selectedOrbId,
      resolvedTarget.cube,
      selectedOrbId === 'tune_cube_synergy' ? selectedSynergyChoice : undefined,
      ctx
    );
  }, [
    ctx,
    donorCube,
    donorModule,
    donorStat,
    donorWeapon,
    equippedWeapon,
    holdStat,
    replaceStat,
    resolvedTarget,
    selectedMeta.requiresNote,
    selectedOrbCount,
    selectedOrbId,
    selectedSynergyChoice,
    targetAffixes,
    targetCube,
    targetMasterwork,
    targetModule,
    targetWeapon,
    techniqueKnown,
  ]);

  // Build deterministic Before -> After projection for the Anvil panel
  const moduleProjection = useMemo(() => {
    if (targetModule && (selectedOrbId === 'upgrade_mod' || selectedOrbId === 'lock_upgrade_mod')) {
      return projectModuleCraft(selectedOrbId, targetModule, ctx);
    }
    return null;
  }, [ctx, selectedOrbId, targetModule]);

  const cubeProjection = useMemo(() => {
    if (!resolvedTarget || !targetCube) return null;
    if (selectedOrbId === 'upgrade_mod' || selectedOrbId === 'tune_cube_synergy') {
      return projectCubeCraft(selectedOrbId, targetCube, {
        targetSynergyId: selectedOrbId === 'tune_cube_synergy' ? selectedSynergyChoice : undefined,
        gridContext:
          resolvedTarget.kind === 'grid_cube'
            ? { grid: defenseGrid, cellIndex: resolvedTarget.cellIndex, equippedRelics }
            : undefined,
        ctx,
      });
    }
    return null;
  }, [ctx, defenseGrid, equippedRelics, resolvedTarget, selectedOrbId, selectedSynergyChoice, targetCube]);

  // Pre-compute synergy activation previews for each of the Gyro-Aligner options on a cube
  const gyroOptionPreviews = useMemo<GyroOptionPreview[] | null>(() => {
    if (selectedOrbId !== 'tune_cube_synergy' || !resolvedTarget || !targetCube) return null;
    const cube = targetCube;
    const pool = SYNERGIES_BY_CUBE_TYPE[cube.cubeType];
    const gridContext =
      resolvedTarget.kind === 'grid_cube'
        ? { grid: defenseGrid, cellIndex: resolvedTarget.cellIndex, equippedRelics }
        : undefined;
    const options: GyroOptionPreview[] = pool.map((synId) => {
      const bp = CUBE_SYNERGY_BLUEPRINTS[synId];
      const proj = projectCubeCraft('tune_cube_synergy', cube, { targetSynergyId: synId, gridContext });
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
    const plainProj = projectCubeCraft('tune_cube_synergy', cube, { targetSynergyId: null, gridContext });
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
  }, [defenseGrid, equippedRelics, resolvedTarget, selectedOrbId, targetCube]);

  const toolCost = selectedOrbId === 'reroll_mod' ? getCalibratorCost(Boolean(holdStat)) : 1;
  const pending = forgeV2?.pendingCalibration;

  const canExecuteForge =
    !readOnly &&
    selectedOrbCount >= toolCost &&
    Boolean(resolvedTarget) &&
    Boolean(currentValidation?.valid) &&
    !(selectedOrbId === 'reroll_mod' && pending);

  const isDestructive = Boolean(selectedMeta.isDestructive);

  const executeForge = () => {
    if (!canExecuteForge || !resolvedTarget) return;

    if (isDestructive && !confirmingDestructive) {
      setConfirmingDestructive(true);
      return;
    }

    let result: ActionResult = { ok: false, message: 'Crafting handler unavailable.' };

    if (selectedOrbId === 'reroll_mod' && forgeV2?.onStartCalibration) {
      if (targetModule) result = forgeV2.onStartCalibration('module', targetModule.id, holdStat);
      else if (targetCube) result = forgeV2.onStartCalibration('cube', targetCube.id, holdStat);
      if (result.ok && typeof window !== 'undefined') {
        // The candidates render above the Satchel; bring them into view (phones scroll far below).
        window.setTimeout(() => {
          calibrationPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      }
    } else if (selectedOrbId === 'graft' && forgeV2?.onApplyGraft && donorId && donorStat && replaceStat) {
      const targetKind = targetModule ? 'module' : 'cube';
      const targetId = targetModule?.id ?? targetCube?.id ?? '';
      result = forgeV2.onApplyGraft({ targetKind, targetId, donorId, donorStat, replaceStat });
    } else if (selectedOrbId === 'infusion_core' && forgeV2?.onApplyInfusion && donorId) {
      const cat = targetModule ? 'module' : targetCube ? 'cube' : 'weapon';
      const targetId = targetModule?.id ?? targetCube?.id ?? targetWeapon?.id ?? '';
      result = forgeV2.onApplyInfusion({ category: cat, targetId, donorId });
    } else if (resolvedTarget.kind === 'weapon' && onApplyCraftOrbToWeapon) {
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
      result = onApplyCraftOrbToModule(selectedOrbId, resolvedTarget.mod.id, { type: 'cargo' });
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
      setDonorId(null);
      setDonorStat(null);
      setReplaceStat(null);
      setHoldStat(null);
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
        out.push({ cellIndex: i, cube, active: defenseProfile.cellSynergies[i]?.active ?? false });
      }
    }
    return out;
  }, [defenseGrid.cells, defenseProfile.cellSynergies]);

  const isSelectedTarget = (candidate: ForgeTarget): boolean => {
    if (!target || target.kind !== candidate.kind) return false;
    if (target.kind === 'weapon' && candidate.kind === 'weapon') return target.weaponId === candidate.weaponId;
    if (target.kind === 'locked_slot' && candidate.kind === 'locked_slot') return target.slotIndex === candidate.slotIndex;
    if (target.kind === 'open_slot' && candidate.kind === 'open_slot') {
      return target.slotIndex === candidate.slotIndex && target.moduleId === candidate.moduleId;
    }
    if (target.kind === 'cargo_module' && candidate.kind === 'cargo_module') return target.moduleId === candidate.moduleId;
    if (target.kind === 'grid_cube' && candidate.kind === 'grid_cube') {
      return target.cellIndex === candidate.cellIndex && target.cubeId === candidate.cubeId;
    }
    if (target.kind === 'cargo_cube' && candidate.kind === 'cargo_cube') return target.cubeId === candidate.cubeId;
    return false;
  };

  // ---------- per-row target checks (left column badges) ----------

  const unknown = bad('Technique unknown');
  const checkWeapon = (w: WeaponItem): TargetCheck => {
    if (selectedOrbId === 'infusion_core') {
      if (!techniqueKnown) return unknown;
      if (w.mythicAspectId) return bad('Mythic gear is fixed');
      if (w.itemLevel >= ctx.itemLevelCap) return bad(`At cap Lv ${ctx.itemLevelCap}`);
      return ok(selectedMeta.shortName);
    }
    const v = validateOrbOnWeapon(selectedOrbId, w);
    return v.valid ? ok(`${w.totalSlots} → ${w.totalSlots + 1}`) : bad(v.reason ?? 'Invalid');
  };
  const checkOpenSlot = (slotIndex: number, mod: ModuleItem): TargetCheck =>
    fromValidation(validateOrbOnOpenSlot(selectedOrbId, equippedWeapon, slotIndex, mod, ctx), '+1 Rarity · +4 iLvl');
  const checkModule = (mod: ModuleItem): TargetCheck => {
    if (!techniqueKnown) return unknown;
    if (selectedOrbId === 'graft') {
      if (mod.mythicAspectId || mod.rarity === 'mythic') return bad('Mythic gear is fixed');
      return (mod.bonusStats ?? []).length > 0 ? ok(selectedMeta.shortName) : bad('No affix to replace');
    }
    if (selectedOrbId === 'infusion_core') {
      if (mod.mythicAspectId || mod.rarity === 'mythic') return bad('Mythic gear is fixed');
      return mod.itemLevel >= ctx.itemLevelCap ? bad(`At cap Lv ${ctx.itemLevelCap}`) : ok(selectedMeta.shortName);
    }
    return fromValidation(validateOrbOnModule(selectedOrbId, mod, ctx), selectedMeta.shortName);
  };
  const checkCube = (cube: PowerCubeItem): TargetCheck => {
    if (!techniqueKnown) return unknown;
    if (selectedOrbId === 'graft') {
      if (cube.mythicAspectId || cube.rarity === 'mythic') return bad('Mythic gear is fixed');
      return (getCubeBonusAffixes(cube) ?? []).length > 0 ? ok(selectedMeta.shortName) : bad('No affix to replace');
    }
    if (selectedOrbId === 'infusion_core') {
      if (cube.mythicAspectId || cube.rarity === 'mythic') return bad('Mythic gear is fixed');
      return cube.itemLevel >= ctx.itemLevelCap ? bad(`At cap Lv ${ctx.itemLevelCap}`) : ok(selectedMeta.shortName);
    }
    return fromValidation(validateOrbOnPowerCube(selectedOrbId, cube, undefined, ctx), selectedMeta.shortName);
  };

  const weaponListMode: 'weapons' | 'locked' | 'open' =
    selectedMeta.targetKind === 'locked_slot'
      ? 'locked'
      : selectedMeta.targetKind === 'open_slot'
        ? 'open'
        : 'weapons';

  // ---------- tool-specific step panels ----------

  let toolPanel: React.ReactNode = null;
  let afterContent: React.ReactNode = null;
  if (resolvedTarget && techniqueKnown) {
    if (selectedOrbId === 'reroll_mod' && (targetModule || targetCube)) {
      toolPanel = (
        <div className="rounded-lg bg-[#140F0B]/88 border border-amber-400/40 px-3 py-2.5 space-y-1.5">
          <AffixChipRow
            title="Hold one affix in every candidate (costs 2 Calibrators)"
            chips={targetAffixes.map((a) => ({
              stat: a.stat,
              label: a.label,
              masterwork: a.stat === targetMasterwork,
              disabledReason: a.stat === targetMasterwork ? 'Masterwork is held for free' : undefined,
            }))}
            selected={holdStat}
            onSelect={setHoldStat}
            allowNone
            noneLabel="No Hold (1)"
          />
          {targetMasterwork && (
            <p className="text-[10.5px] text-sky-200/90">The Masterwork affix is held in every candidate for free.</p>
          )}
        </div>
      );
      afterContent = (
        <>
          <div className="text-xs font-semibold text-amber-200">3 candidate settings</div>
          <div className="text-[11px] text-[#F4EFE6] leading-snug">
            Compare them beside your current setting, then take one or keep what you have.
          </div>
          <div className="text-[11px] text-[#9AA5B8] leading-snug">
            Spends {toolCost} Calibrator{toolCost > 1 ? 's' : ''} · Rarity, iLvl &amp; trait unchanged
          </div>
        </>
      );
    } else if (selectedOrbId === 'graft' && (targetModule || targetCube)) {
      const donorAffixes: ForgeAffixRecord[] = donorModule
        ? donorModule.bonusStats ?? []
        : donorCube
          ? getCubeBonusAffixes(donorCube) ?? []
          : [];
      const donorMasterwork = donorModule?.masterworkAffix ?? donorCube?.masterworkAffix;
      toolPanel = (
        <div className="rounded-lg bg-[#140F0B]/88 border border-teal-300/40 px-3 py-2.5 space-y-2">
          <DonorList
            title={targetModule ? `Donor (${targetModule.kind} module from Cargo)` : 'Donor (same pillar cube from Cargo)'}
            emptyText="No same-kind donor with affixes in Cargo."
            entries={donorEntries}
            selectedId={donorId}
            onSelect={(id) => {
              setDonorId(id);
              setDonorStat(null);
            }}
          />
          {donorId && (
            <AffixChipRow
              title="Copy this affix from the donor"
              chips={donorAffixes.map((a) => ({
                stat: a.stat,
                label: a.label,
                masterwork: a.stat === donorMasterwork,
                disabledReason:
                  a.stat === donorMasterwork
                    ? 'Masterwork cannot be grafted'
                    : a.stat !== replaceStat && targetAffixes.some((t) => t.stat === a.stat)
                      ? 'Already on the target (replace that affix to re-roll it)'
                      : undefined,
              }))}
              selected={donorStat}
              onSelect={setDonorStat}
              accentClass="border-teal-300 bg-teal-950/50 ring-1 ring-teal-300/60"
            />
          )}
          <AffixChipRow
            title="Replace this affix on the target"
            chips={targetAffixes.map((a) => ({
              stat: a.stat,
              label: a.label,
              masterwork: a.stat === targetMasterwork,
              disabledReason: a.stat === targetMasterwork ? 'Masterwork cannot be overwritten' : undefined,
            }))}
            selected={replaceStat}
            onSelect={setReplaceStat}
            accentClass="border-rose-300 bg-rose-950/50 ring-1 ring-rose-300/60"
          />
        </div>
      );
      if (currentValidation?.valid) {
        afterContent = (
          <>
            <div className="text-xs font-semibold text-teal-200">{getResolvedTargetName(resolvedTarget)}</div>
            <div className="text-[11px] text-amber-100 leading-snug">{currentValidation.preview}</div>
            <div className="text-[11px] text-[#9AA5B8] leading-snug">Copied at the target&rsquo;s strong end of the range</div>
          </>
        );
      }
    } else if (selectedOrbId === 'infusion_core') {
      toolPanel = (
        <div className="rounded-lg bg-[#140F0B]/88 border border-fuchsia-300/40 px-3 py-2.5">
          <DonorList
            title="Donor (higher iLvl, same category)"
            emptyText="Nothing of this category with a higher iLvl in Cargo or the Armory."
            entries={donorEntries}
            selectedId={donorId}
            onSelect={setDonorId}
          />
        </div>
      );
      if (currentValidation?.valid) {
        afterContent = (
          <>
            <div className="text-xs font-semibold text-fuchsia-200">{getResolvedTargetName(resolvedTarget)}</div>
            <div className="text-[11px] text-emerald-300 font-mono-tabular font-semibold">{currentValidation.preview}</div>
            <div className="text-[11px] text-[#9AA5B8] leading-snug">Crafting cap: Lv {ctx.itemLevelCap}</div>
          </>
        );
      }
    }
  }

  const confirmMessage =
    selectedOrbId === 'lock_upgrade_mod'
      ? 'This permanently rivets the module onto your weapon chassis. You will need a Rivet-Breaker to remove it later.'
      : selectedOrbId === 'remove_locked_mod'
        ? hasForgeNote(ctx, 'rivet_reclaim')
          ? 'This reopens the slot. The riveted module goes back to Cargo intact.'
          : 'This permanently destroys the riveted module to reopen the slot.'
        : selectedOrbId === 'graft'
          ? `This melts the donor for good. ${donorModule?.name ?? donorCube?.name ?? 'It'} will be gone.`
          : `This melts the donor for good. ${donorModule?.name ?? donorCube?.name ?? donorWeapon?.name ?? 'It'} will be gone.`;
  const confirmLabel =
    selectedOrbId === 'lock_upgrade_mod'
      ? 'Confirm Permanent Seal'
      : selectedOrbId === 'remove_locked_mod'
        ? 'Confirm Unrivet'
        : selectedOrbId === 'graft'
          ? 'Confirm Graft'
          : 'Confirm Infusion';
  const strikeLabel =
    !techniqueKnown
      ? 'Technique unknown'
      : selectedOrbId === 'lock_upgrade_mod'
        ? 'Rivet-Seal Slot (+4 iLvl)'
        : selectedOrbId === 'remove_locked_mod'
          ? 'Unrivet Slot'
          : selectedOrbId === 'reroll_mod'
            ? pending
              ? 'Finish the pending choice first'
              : `Calibrate (${toolCost})`
            : `Strike with ${selectedMeta.name}`;

  // ---------- pending Calibrator choice (persists until resolved) ----------

  const pendingItem = useMemo(() => {
    if (!pending) return null;
    if (pending.targetKind === 'module') {
      const mod =
        cargo.find((m) => m.id === pending.targetId) ??
        Object.values(openSlots).find((m) => m?.id === pending.targetId) ??
        null;
      return mod ? { name: mod.name, current: mod.bonusStats ?? [], masterwork: mod.masterworkAffix } : null;
    }
    const cube =
      cubeCargo.find((c) => c.id === pending.targetId) ??
      defenseGrid.cells.find((c) => c?.id === pending.targetId) ??
      null;
    return cube
      ? { name: cube.name, current: getCubeBonusAffixes(cube) ?? [], masterwork: cube.masterworkAffix }
      : null;
  }, [cargo, cubeCargo, defenseGrid.cells, openSlots, pending]);

  const resolvePending = (choice: number | 'keep') => {
    if (!forgeV2?.onResolveCalibration) return;
    const res = forgeV2.onResolveCalibration(choice);
    setFeedback(res);
    if (res.ok && choice !== 'keep') {
      setForgeFlash(true);
      setForgeStrike((prev) => ({ id: prev.id + 1, orbId: 'reroll_mod' }));
      onForgeSuccess?.();
    }
  };

  const allModules = useMemo(
    () => [...equippedOpenModules.map((e) => e.mod), ...cargo],
    [cargo, equippedOpenModules]
  );
  const allCubes = useMemo(
    () => [...equippedGridCubes.map((e) => e.cube), ...cubeCargo],
    [cubeCargo, equippedGridCubes]
  );

  const stationButton = (active: boolean) =>
    `min-h-[36px] px-3.5 py-1.5 rounded-md text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
      active
        ? 'bg-gradient-to-b from-[#F0C872] to-[#C28D33] border-[#FAE1A4] text-[#160E05]'
        : 'bg-[#17120D] border-[#5B4326]/70 text-[#C7B79C] hover:border-[#D4A048] hover:text-[#FAF2E2]'
    }`;

  return (
    <div className="space-y-4">
      {/* Forge Station Switcher: Forge Tools · Winghound Seal · Keystone Relics */}
      {showStationSwitcher && (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[#5B4326]/45">
          <div className="inline-flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={() => setForgeMode('orbs')} className={stationButton(forgeMode === 'orbs')}>
              Forge Tools ({totalOrbs})
            </button>
            {sealUnlocked && (
              <button type="button" onClick={() => setForgeMode('seal')} className={stationButton(forgeMode === 'seal')}>
                <Stamp className="w-3.5 h-3.5" />
                <span>Winghound Seal</span>
              </button>
            )}
            {showRelicBench && (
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
                <span className="font-mono-tabular opacity-85">· {solarSeals.toLocaleString()}</span>
              </button>
            )}
          </div>
          <span className="text-[11px] font-mono-tabular text-[#A8967B]">
            {forgeMode === 'relics'
              ? 'Awaken Rank 1–5 & Etch Celestial Imprints'
              : forgeMode === 'seal'
                ? 'One Masterwork per Sky Warden piece'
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
      ) : sealUnlocked && forgeMode === 'seal' ? (
        <MasterworkBench
          readOnly={readOnly}
          context={ctx}
          craftOrbs={craftOrbs}
          brassScrip={forgeV2?.brassScrip ?? 0}
          weapons={weapons}
          modules={allModules}
          cubes={allCubes}
          onApplyMasterwork={forgeV2?.onApplyMasterwork}
          onForgeSuccess={onForgeSuccess}
        />
      ) : (
        <>
          {/* Scripted First-Tool Onboarding Banner */}
          {showOrbTutorial && !readOnly && totalOrbs > 0 && (
            <div className="px-4 py-3 rounded-lg bg-[#151428] border border-purple-400/55 text-xs text-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex items-center gap-2.5">
                <CraftOrbIcon orbId={selectedOrbId} className="w-6 h-6 shrink-0" />
                <div className="min-w-0 leading-relaxed">
                  <span className="font-semibold text-purple-300 mr-1.5">Forge Briefing:</span>
                  <span>
                    Pick a Forge Tool below, select an Ordnance Module, Weapon, or Defense Power Cube on the left, review the{' '}
                    <strong className="text-[#F4EFE6]">Before → After</strong> projection on the right, and strike the{' '}
                    <strong className="text-[#FDE047]">anvil</strong>.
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

          {pending && pendingItem && (
            <div ref={calibrationPanelRef} className="scroll-mt-2">
            <CalibrationChoicePanel
              key={`${pending.targetId}-${pending.candidates.map((c) => c.map((a) => a.label).join()).join('|')}`}
              itemName={pendingItem.name}
              current={pendingItem.current}
              candidates={pending.candidates}
              heldStats={pending.heldStats}
              masterworkStat={pendingItem.masterwork}
              onResolve={resolvePending}
              readOnly={readOnly}
            />
            </div>
          )}

          <OrbPicker
            craftOrbs={craftOrbs}
            totalOrbs={totalOrbs}
            notes={notes}
            selectedOrbId={selectedOrbId}
            onSelectOrb={handleSelectOrb}
            feedback={feedback}
            onDismissFeedback={() => setFeedback(null)}
          />

          {notes.length > 0 && <ForgeNotesDrawer notes={notes} />}

          {/* 2-COLUMN WORKBENCH SPLIT (LEFT: TARGET PICKER | RIGHT: PAINTED FORGE ANVIL STAGE) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <TargetPicker
              selectedMeta={selectedMeta}
              hint={!techniqueKnown ? TECHNIQUE_UNKNOWN_LABEL : undefined}
              category={category}
              allowedCategories={allowedCategories}
              onCategoryChange={(cat) => {
                setCategory(cat);
                setTarget(null);
                resetStepState();
              }}
              weaponListMode={weaponListMode}
              weapons={weapons}
              equippedWeapon={equippedWeapon}
              equippedOpenModules={equippedOpenModules}
              equippedLockedSlots={equippedLockedSlots}
              cargo={cargo}
              equippedGridCubes={equippedGridCubes}
              cubeCargo={cubeCargo}
              gridCols={defenseGrid.cols}
              checkWeapon={checkWeapon}
              checkOpenSlot={checkOpenSlot}
              checkModule={checkModule}
              checkCube={checkCube}
              isSelectedTarget={isSelectedTarget}
              selectTarget={selectTarget}
              banner={
                resolvedTarget
                  ? {
                      name: getResolvedTargetName(resolvedTarget),
                      reason: currentValidation && !currentValidation.valid ? currentValidation.reason : undefined,
                    }
                  : null
              }
              onViewAnvil={scrollToAnvil}
            />
            <ForgePreview
              anvilSectionRef={anvilSectionRef}
              forgeFlash={forgeFlash}
              forgeStrike={forgeStrike}
              selectedOrbId={selectedOrbId}
              selectedMeta={selectedMeta}
              selectedOrbCount={selectedOrbCount}
              resolvedTarget={resolvedTarget}
              currentValidation={currentValidation}
              moduleProjection={moduleProjection}
              cubeProjection={cubeProjection}
              gyroOptionPreviews={gyroOptionPreviews}
              selectedSynergyChoice={selectedSynergyChoice}
              setSelectedSynergyChoice={setSelectedSynergyChoice}
              defenseProfile={defenseProfile}
              gridCols={defenseGrid.cols}
              toolPanel={toolPanel}
              afterContent={afterContent}
              rivetReclaim={hasForgeNote(ctx, 'rivet_reclaim')}
              confirmingDestructive={confirmingDestructive && isDestructive}
              confirmMessage={confirmMessage}
              confirmLabel={confirmLabel}
              onCancelConfirm={() => setConfirmingDestructive(false)}
              strikeLabel={strikeLabel}
              canExecuteForge={canExecuteForge}
              executeForge={executeForge}
              readOnly={readOnly}
            />
          </div>
        </>
      )}
    </div>
  );
}
