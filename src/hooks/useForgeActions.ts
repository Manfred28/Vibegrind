/**
 * Forge v2 actions (BOUNTY_FORGE_WORKSHOP.md §6): Calibrator choice, Graft, Infusion,
 * Masterwork, the Swap Table and Forge Notes. All rules live in pure `src/game` modules;
 * this hook only locates items, spends tools, writes state and records telemetry.
 */
import { useCallback, useMemo } from 'react';
import { soundEngine } from '../game/audio';
import { getHighestUnlockedDarkStage } from '../game/campaign';
import { getCraftItemLevelCap } from '../game/craftCap';
import {
  applyCubeCalibrationChoice,
  applyGraftToCube,
  applyGraftToModule,
  applyInfusionToCube,
  applyInfusionToModule,
  applyInfusionToWeapon,
  applyModuleCalibrationChoice,
  CRAFT_ORB_META,
  ForgeCraftContext,
  getCalibrationHeldStats,
  getCalibratorCost,
  rollCubeCalibrationCandidates,
  rollModuleCalibrationCandidates,
  validateCalibratorHold,
  validateCubeGraft,
  validateCubeInfusion,
  validateModuleGraft,
  validateModuleInfusion,
  validateOrbOnModule,
  validateOrbOnPowerCube,
  validateWeaponInfusion,
} from '../game/craftOrbs';
import { getCubeBonusAffixes } from '../game/defenseCatalog';
import { FORGE_NOTE_META, grantForgeNote } from '../game/forgeNotes';
import {
  applyMasterworkToCube,
  applyMasterworkToModule,
  applyMasterworkToWeapon,
  spendMasterworkCost,
  validateCubeMasterwork,
  validateModuleMasterwork,
  validateWeaponMasterwork,
} from '../game/masterwork';
import { applyForgeSwap, SwapOffer, SwapRequest, validateForgeSwap } from '../game/swapTable';
import { trackForgeEvent } from '../game/telemetry';
import type {
  CraftOrbId,
  CraftOrbInventory,
  CubeBonusStatKey,
  DefenseGridState,
  EternalLightProgressState,
  ForgeNoteId,
  ForgeProgressState,
  MawProgressState,
  ModuleBonusStatKey,
  ModuleItem,
  PowerCubeItem,
  WarrantBoardState,
  WeaponItem,
  WeaponMasterworkStat,
} from '../game/types';
import { getTemperWardenIlvlStep, hasPreferredClient } from '../game/warrantBoard';

type Setter<T> = (value: T | ((prev: T) => T)) => void;

export interface ForgeActionResult {
  ok: boolean;
  message: string;
}

export type ForgeItemCategory = 'weapon' | 'module' | 'cube';

export interface ForgeActionsDeps {
  craftOrbs: CraftOrbInventory;
  brassScrip: number;
  weapons: WeaponItem[];
  equippedWeapon: WeaponItem;
  openSlots: Record<number, ModuleItem | null>;
  cargo: ModuleItem[];
  defenseGrid: DefenseGridState;
  cubeCargo: PowerCubeItem[];
  clearedStageIds: string[];
  mawProgress: MawProgressState;
  eternalLightProgress: EternalLightProgressState;
  warrantBoard: WarrantBoardState;
  forgeProgress: ForgeProgressState;
  setCraftOrbs: Setter<CraftOrbInventory>;
  setBrassScrip: Setter<number>;
  setWeapons: Setter<WeaponItem[]>;
  setWeaponLoadouts: Setter<Record<string, Record<number, string>>>;
  setOpenSlots: Setter<Record<number, ModuleItem | null>>;
  setCargo: Setter<ModuleItem[]>;
  setDefenseGrid: Setter<DefenseGridState>;
  setCubeCargo: Setter<PowerCubeItem[]>;
  setForgeProgress: Setter<ForgeProgressState>;
  setForgeUnlocked: Setter<boolean>;
  markSaved: () => void;
}

type ModuleLocation = { type: 'cargo' } | { type: 'open_slot'; slotIndex: number };
type CubeLocation = { type: 'cargo' } | { type: 'grid'; cellIndex: number };

export function useForgeActions(deps: ForgeActionsDeps) {
  const {
    craftOrbs,
    brassScrip,
    weapons,
    equippedWeapon,
    openSlots,
    cargo,
    defenseGrid,
    cubeCargo,
    clearedStageIds,
    mawProgress,
    eternalLightProgress,
    warrantBoard,
    forgeProgress,
    setCraftOrbs,
    setBrassScrip,
    setWeapons,
    setWeaponLoadouts,
    setOpenSlots,
    setCargo,
    setDefenseGrid,
    setCubeCargo,
    setForgeProgress,
    setForgeUnlocked,
    markSaved,
  } = deps;

  const forgeContext = useMemo<ForgeCraftContext>(
    () => ({
      itemLevelCap: getCraftItemLevelCap({
        highestUnlockedDarkStage: getHighestUnlockedDarkStage(clearedStageIds),
        mawBestClearedDepth: mawProgress.bestClearedDepth,
        eternalHighestDefeatedCrown: eternalLightProgress.highestDefeatedCrown,
        extraLootIlvlReached: forgeProgress.bountyStrongboxIlvlReached,
      }),
      wardenIlvlStep: getTemperWardenIlvlStep(warrantBoard),
      notes: forgeProgress.notesRecovered,
    }),
    [
      clearedStageIds,
      eternalLightProgress.highestDefeatedCrown,
      forgeProgress.bountyStrongboxIlvlReached,
      forgeProgress.notesRecovered,
      mawProgress.bestClearedDepth,
      warrantBoard,
    ]
  );

  const preferredClient = hasPreferredClient(warrantBoard);

  // ---------- item lookup / write-back ----------

  const findModule = useCallback(
    (id: string): { mod: ModuleItem; loc: ModuleLocation } | null => {
      const inCargo = cargo.find((m) => m.id === id);
      if (inCargo) return { mod: inCargo, loc: { type: 'cargo' } };
      for (const [k, m] of Object.entries(openSlots)) {
        if (m && m.id === id && !equippedWeapon.lockedSlots[Number(k)]) {
          return { mod: m, loc: { type: 'open_slot', slotIndex: Number(k) } };
        }
      }
      return null;
    },
    [cargo, equippedWeapon.lockedSlots, openSlots]
  );

  const findCube = useCallback(
    (id: string): { cube: PowerCubeItem; loc: CubeLocation } | null => {
      const inCargo = cubeCargo.find((c) => c.id === id);
      if (inCargo) return { cube: inCargo, loc: { type: 'cargo' } };
      const idx = defenseGrid.cells.findIndex((c) => c?.id === id);
      if (idx >= 0) return { cube: defenseGrid.cells[idx]!, loc: { type: 'grid', cellIndex: idx } };
      return null;
    },
    [cubeCargo, defenseGrid.cells]
  );

  const writeModule = useCallback(
    (next: ModuleItem, loc: ModuleLocation) => {
      if (loc.type === 'cargo') setCargo((prev) => prev.map((m) => (m.id === next.id ? next : m)));
      else setOpenSlots((prev) => ({ ...prev, [loc.slotIndex]: next }));
    },
    [setCargo, setOpenSlots]
  );

  const writeCube = useCallback(
    (next: PowerCubeItem, loc: CubeLocation) => {
      if (loc.type === 'cargo') setCubeCargo((prev) => prev.map((c) => (c.id === next.id ? next : c)));
      else
        setDefenseGrid((prev) => {
          const cells = prev.cells.slice();
          cells[loc.cellIndex] = next;
          return { ...prev, cells };
        });
    },
    [setCubeCargo, setDefenseGrid]
  );

  const spendTools = useCallback(
    (costs: Partial<Record<CraftOrbId, number>>) => {
      setCraftOrbs((prev) => {
        const next = { ...prev };
        for (const [id, n] of Object.entries(costs) as Array<[CraftOrbId, number]>) {
          next[id] = Math.max(0, (next[id] ?? 0) - n);
        }
        return next;
      });
    },
    [setCraftOrbs]
  );

  const pending = forgeProgress.pendingCalibration;

  /** The item a pending Calibrator choice belongs to (null when it was salvaged or moved away). */
  const pendingTarget = useMemo(() => {
    if (!pending) return null;
    if (pending.targetKind === 'module') {
      const found = findModule(pending.targetId);
      return found ? { kind: 'module' as const, ...found } : null;
    }
    const found = findCube(pending.targetId);
    return found ? { kind: 'cube' as const, ...found } : null;
  }, [findCube, findModule, pending]);

  // ---------- Calibrator ----------

  const startCalibration = useCallback(
    (targetKind: 'module' | 'cube', targetId: string, holdStat: string | null): ForgeActionResult => {
      if (pending && pendingTarget) return { ok: false, message: 'Finish the Calibrator choice on the bench first.' };
      const cost = getCalibratorCost(Boolean(holdStat));
      if ((craftOrbs.reroll_mod ?? 0) < cost) {
        return { ok: false, message: holdStat ? 'Hold needs 2 Calibrators.' : 'No Calibrators left.' };
      }
      if (targetKind === 'module') {
        const found = findModule(targetId);
        if (!found) return { ok: false, message: 'Module not found.' };
        const check = validateOrbOnModule('reroll_mod', found.mod, forgeContext);
        if (!check.valid) return { ok: false, message: check.reason ?? 'Invalid target.' };
        const hold = validateCalibratorHold(
          (found.mod.bonusStats ?? []).map((s) => s.stat),
          holdStat,
          found.mod.masterworkAffix
        );
        if (!hold.valid) return { ok: false, message: hold.reason ?? 'Invalid Hold.' };
        const heldStats = getCalibrationHeldStats(found.mod, holdStat);
        const candidates = rollModuleCalibrationCandidates(found.mod, heldStats);
        setForgeProgress((prev) => ({
          ...prev,
          pendingCalibration: { targetKind, targetId, heldStats, holdUsed: Boolean(holdStat), candidates },
        }));
      } else {
        const found = findCube(targetId);
        if (!found) return { ok: false, message: 'Power Cube not found.' };
        const check = validateOrbOnPowerCube('reroll_mod', found.cube, undefined, forgeContext);
        if (!check.valid) return { ok: false, message: check.reason ?? 'Invalid target.' };
        const hold = validateCalibratorHold(
          (getCubeBonusAffixes(found.cube) ?? []).map((a) => a.stat),
          holdStat,
          found.cube.masterworkAffix
        );
        if (!hold.valid) return { ok: false, message: hold.reason ?? 'Invalid Hold.' };
        const heldStats = getCalibrationHeldStats(found.cube, holdStat);
        const candidates = rollCubeCalibrationCandidates(found.cube, heldStats);
        setForgeProgress((prev) => ({
          ...prev,
          pendingCalibration: { targetKind, targetId, heldStats, holdUsed: Boolean(holdStat), candidates },
        }));
      }
      spendTools({ reroll_mod: cost });
      markSaved();
      soundEngine.playCraftOrbStrike();
      return { ok: true, message: 'Three settings on the bench. Pick one, or keep what you have.' };
    },
    [craftOrbs.reroll_mod, findCube, findModule, forgeContext, markSaved, pending, pendingTarget, setForgeProgress, spendTools]
  );

  const resolveCalibration = useCallback(
    (choice: number | 'keep'): ForgeActionResult => {
      if (!pending) return { ok: false, message: 'No Calibrator choice pending.' };
      const clear = () =>
        setForgeProgress((prev) => {
          const next = { ...prev };
          delete next.pendingCalibration;
          return next;
        });
      if (!pendingTarget) {
        clear();
        markSaved();
        return { ok: false, message: 'That item left the bench; the Calibrator setting was lost.' };
      }
      const candidate = choice === 'keep' ? null : pending.candidates[choice];
      if (choice !== 'keep' && !candidate) return { ok: false, message: 'Unknown candidate.' };
      let name: string;
      let rarity: string;
      let itemLevel: number;
      if (pendingTarget.kind === 'module') {
        const next = candidate ? applyModuleCalibrationChoice(pendingTarget.mod, candidate) : pendingTarget.mod;
        if (candidate) writeModule(next, pendingTarget.loc);
        name = next.name;
        rarity = next.rarity;
        itemLevel = next.itemLevel;
      } else {
        const next = candidate ? applyCubeCalibrationChoice(pendingTarget.cube, candidate) : pendingTarget.cube;
        if (candidate) writeCube(next, pendingTarget.loc);
        name = next.name;
        rarity = next.rarity;
        itemLevel = next.itemLevel;
      }
      clear();
      markSaved();
      trackForgeEvent('forge_craft', {
        tool: 'reroll_mod',
        target: pendingTarget.kind,
        rarity,
        itemLevel,
        choice: choice === 'keep' ? 'kept_current' : `candidate_${choice}`,
        holdUsed: pending.holdUsed,
      });
      if (candidate) soundEngine.playCraftOrbStrike();
      return {
        ok: true,
        message: candidate ? `${name}: calibrated to setting ${(choice as number) + 1}.` : `${name}: kept the current setting.`,
      };
    },
    [markSaved, pending, pendingTarget, setForgeProgress, writeCube, writeModule]
  );

  // ---------- Graft Torch ----------

  const applyGraft = useCallback(
    (params: {
      targetKind: 'module' | 'cube';
      targetId: string;
      donorId: string;
      donorStat: string;
      replaceStat: string;
    }): ForgeActionResult => {
      if ((craftOrbs.graft ?? 0) <= 0) return { ok: false, message: 'No Graft Torches left.' };
      if (params.targetKind === 'module') {
        const found = findModule(params.targetId);
        const donor = cargo.find((m) => m.id === params.donorId) ?? null;
        if (!found) return { ok: false, message: 'Module not found.' };
        const check = validateModuleGraft(
          found.mod,
          donor,
          params.donorStat as ModuleBonusStatKey,
          params.replaceStat as ModuleBonusStatKey,
          forgeContext
        );
        if (!check.valid) return { ok: false, message: check.reason ?? 'Invalid graft.' };
        const next = applyGraftToModule(found.mod, params.donorStat as ModuleBonusStatKey, params.replaceStat as ModuleBonusStatKey);
        writeModule(next, found.loc);
        setCargo((prev) => prev.filter((m) => m.id !== params.donorId));
        trackForgeEvent('forge_craft', { tool: 'graft', target: 'module', rarity: next.rarity, itemLevel: next.itemLevel, choice: params.donorStat });
        spendTools({ graft: 1 });
        markSaved();
        soundEngine.playCraftOrbStrike();
        return { ok: true, message: `${next.name}: ${check.preview}` };
      }
      const found = findCube(params.targetId);
      const donor = cubeCargo.find((c) => c.id === params.donorId) ?? null;
      if (!found) return { ok: false, message: 'Power Cube not found.' };
      const check = validateCubeGraft(
        found.cube,
        donor,
        params.donorStat as CubeBonusStatKey,
        params.replaceStat as CubeBonusStatKey,
        forgeContext
      );
      if (!check.valid) return { ok: false, message: check.reason ?? 'Invalid graft.' };
      const next = applyGraftToCube(found.cube, params.donorStat as CubeBonusStatKey, params.replaceStat as CubeBonusStatKey);
      writeCube(next, found.loc);
      setCubeCargo((prev) => prev.filter((c) => c.id !== params.donorId));
      trackForgeEvent('forge_craft', { tool: 'graft', target: 'cube', rarity: next.rarity, itemLevel: next.itemLevel, choice: params.donorStat });
      spendTools({ graft: 1 });
      markSaved();
      soundEngine.playCraftOrbStrike();
      return { ok: true, message: `${next.name}: ${check.preview}` };
    },
    [cargo, craftOrbs.graft, cubeCargo, findCube, findModule, forgeContext, markSaved, setCargo, setCubeCargo, spendTools, writeCube, writeModule]
  );

  // ---------- Infusion Core ----------

  const applyInfusion = useCallback(
    (params: { category: ForgeItemCategory; targetId: string; donorId: string }): ForgeActionResult => {
      if ((craftOrbs.infusion_core ?? 0) <= 0) return { ok: false, message: 'No Infusion Cores left.' };
      let result: ForgeActionResult;
      if (params.category === 'weapon') {
        const target = weapons.find((w) => w.id === params.targetId);
        const donor = weapons.find((w) => w.id === params.donorId) ?? null;
        if (!target) return { ok: false, message: 'Weapon not found.' };
        const check = validateWeaponInfusion(target, donor, forgeContext, equippedWeapon.id);
        if (!check.valid || !donor) return { ok: false, message: check.reason ?? 'Invalid infusion.' };
        const next = applyInfusionToWeapon(target, donor.itemLevel, forgeContext);
        setWeapons((prev) => prev.filter((w) => w.id !== donor.id).map((w) => (w.id === next.id ? next : w)));
        setWeaponLoadouts((prev) => {
          if (!(donor.id in prev)) return prev;
          const copy = { ...prev };
          delete copy[donor.id];
          return copy;
        });
        trackForgeEvent('forge_craft', { tool: 'infusion_core', target: 'weapon', rarity: next.rarity, itemLevel: next.itemLevel });
        result = { ok: true, message: `${next.name}: ${check.preview}` };
      } else if (params.category === 'module') {
        const found = findModule(params.targetId);
        const donor = cargo.find((m) => m.id === params.donorId) ?? null;
        if (!found) return { ok: false, message: 'Module not found.' };
        const check = validateModuleInfusion(found.mod, donor, forgeContext);
        if (!check.valid || !donor) return { ok: false, message: check.reason ?? 'Invalid infusion.' };
        const next = applyInfusionToModule(found.mod, donor.itemLevel, forgeContext);
        writeModule(next, found.loc);
        setCargo((prev) => prev.filter((m) => m.id !== donor.id));
        trackForgeEvent('forge_craft', { tool: 'infusion_core', target: 'module', rarity: next.rarity, itemLevel: next.itemLevel });
        result = { ok: true, message: `${next.name}: ${check.preview}` };
      } else {
        const found = findCube(params.targetId);
        const donor = cubeCargo.find((c) => c.id === params.donorId) ?? null;
        if (!found) return { ok: false, message: 'Power Cube not found.' };
        const check = validateCubeInfusion(found.cube, donor, forgeContext);
        if (!check.valid || !donor) return { ok: false, message: check.reason ?? 'Invalid infusion.' };
        const next = applyInfusionToCube(found.cube, donor.itemLevel, forgeContext);
        writeCube(next, found.loc);
        setCubeCargo((prev) => prev.filter((c) => c.id !== donor.id));
        trackForgeEvent('forge_craft', { tool: 'infusion_core', target: 'cube', rarity: next.rarity, itemLevel: next.itemLevel });
        result = { ok: true, message: `${next.name}: ${check.preview}` };
      }
      spendTools({ infusion_core: 1 });
      markSaved();
      soundEngine.playCraftOrbStrike();
      return result;
    },
    [cargo, craftOrbs.infusion_core, cubeCargo, equippedWeapon.id, findCube, findModule, forgeContext, markSaved, setCargo, setCubeCargo, setWeaponLoadouts, setWeapons, spendTools, weapons, writeCube, writeModule]
  );

  // ---------- Masterwork (Winghound Seal) ----------

  const applyMasterwork = useCallback(
    (params: { category: ForgeItemCategory; targetId: string; stat: string }): ForgeActionResult => {
      const wallet = { craftOrbs, brassScrip };
      let itemLevel = 0;
      let message = '';
      if (params.category === 'weapon') {
        const target = weapons.find((w) => w.id === params.targetId);
        if (!target) return { ok: false, message: 'Weapon not found.' };
        const check = validateWeaponMasterwork(target, params.stat as WeaponMasterworkStat, wallet, forgeContext);
        if (!check.valid) return { ok: false, message: check.reason ?? 'Not eligible.' };
        const next = applyMasterworkToWeapon(target, params.stat as WeaponMasterworkStat, forgeContext);
        setWeapons((prev) => prev.map((w) => (w.id === next.id ? next : w)));
        itemLevel = target.itemLevel;
        message = `${next.name}: ${check.preview}`;
      } else if (params.category === 'module') {
        const found = findModule(params.targetId);
        if (!found) return { ok: false, message: 'Module not found.' };
        const check = validateModuleMasterwork(found.mod, params.stat as ModuleBonusStatKey, wallet, forgeContext);
        if (!check.valid) return { ok: false, message: check.reason ?? 'Not eligible.' };
        const next = applyMasterworkToModule(found.mod, params.stat as ModuleBonusStatKey, forgeContext);
        writeModule(next, found.loc);
        itemLevel = found.mod.itemLevel;
        message = `${next.name}: ${check.preview}`;
      } else {
        const found = findCube(params.targetId);
        if (!found) return { ok: false, message: 'Power Cube not found.' };
        const check = validateCubeMasterwork(found.cube, params.stat as CubeBonusStatKey, wallet, forgeContext);
        if (!check.valid) return { ok: false, message: check.reason ?? 'Not eligible.' };
        const next = applyMasterworkToCube(found.cube, params.stat as CubeBonusStatKey, forgeContext);
        writeCube(next, found.loc);
        itemLevel = found.cube.itemLevel;
        message = `${next.name}: ${check.preview}`;
      }
      const after = spendMasterworkCost(wallet, itemLevel);
      setCraftOrbs(after.craftOrbs);
      setBrassScrip(after.brassScrip);
      markSaved();
      trackForgeEvent('masterwork_applied', { category: params.category, effect: params.stat, itemLevel });
      soundEngine.playCraftOrbStrike();
      return { ok: true, message };
    },
    [brassScrip, craftOrbs, findCube, findModule, forgeContext, markSaved, setBrassScrip, setCraftOrbs, setWeapons, weapons, writeCube, writeModule]
  );

  // ---------- Swap Table ----------

  const performForgeSwap = useCallback(
    (offer: SwapOffer, request: SwapRequest): ForgeActionResult & { received?: CraftOrbId } => {
      const ctx = { notes: forgeProgress.notesRecovered, preferredClient };
      const check = validateForgeSwap(craftOrbs, offer, request, ctx);
      if (!check.valid) return { ok: false, message: check.reason ?? 'Invalid trade.' };
      const res = applyForgeSwap(craftOrbs, offer, request, ctx);
      if (!res) return { ok: false, message: 'Invalid trade.' };
      setCraftOrbs(res.inventory);
      setForgeUnlocked(true);
      markSaved();
      trackForgeEvent('forge_swap', { given: offer, mode: request.mode, received: res.received });
      soundEngine.playCoinClink();
      return { ok: true, message: `Traded for 1 ${CRAFT_ORB_META[res.received].name}.`, received: res.received };
    },
    [craftOrbs, forgeProgress.notesRecovered, markSaved, preferredClient, setCraftOrbs, setForgeUnlocked]
  );

  // ---------- Forge Notes ----------

  const recoverForgeNote = useCallback(
    (id: ForgeNoteId, source: 'case_file' | 'dev' = 'case_file'): ForgeActionResult => {
      const res = grantForgeNote(forgeProgress, id);
      if (!res.granted) return { ok: false, message: 'Already recovered.' };
      setForgeProgress((prev) => grantForgeNote(prev, id).progress);
      setForgeUnlocked(true);
      markSaved();
      trackForgeEvent('forge_note_recovered', { note: id, source });
      return { ok: true, message: `Recovered Buster's note: ${FORGE_NOTE_META[id].title}.` };
    },
    [forgeProgress, markSaved, setForgeProgress, setForgeUnlocked]
  );

  return {
    forgeContext,
    preferredClient,
    pendingCalibrationTarget: pendingTarget,
    startCalibration,
    resolveCalibration,
    applyGraft,
    applyInfusion,
    applyMasterwork,
    performForgeSwap,
    recoverForgeNote,
  };
}
