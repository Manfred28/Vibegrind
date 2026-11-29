import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildDevBTierKitForAct,
  getNextStageConfig,
  getStageById,
  StageConfig,
} from '../game/campaign';
import { createStarterKit } from '../game/catalog';
import { compileCastPlan } from '../game/chainCompiler';
import {
  createEmptyDefenseState,
  RELIC_SLOT_COUNT,
} from '../game/defenseCatalog';
import { compileDefenseProfile } from '../game/defenseCompiler';
import type { CollectedLootPayload } from '../game/engine';
import {
  CampaignSaveState,
  DefenseGridState,
  DefensiveRelicItem,
  ModuleItem,
  PickupToast,
  PowerCubeItem,
  RelicId,
  RunStats,
  WeaponItem,
} from '../game/types';
import {
  clearCampaignSave,
  loadCampaignSave,
  saveCampaignState,
} from './useSavedProgress';

function buildFreshCampaignState(): CampaignSaveState {
  const starter = createStarterKit();
  const defense = createEmptyDefenseState();
  return {
    version: 2,
    highestUnlockedAct: 1,
    clearedStageIds: [],
    selectedAct: 1,
    selectedStageId: 'act1-1',
    weapons: starter.weapons,
    equippedWeaponId: starter.equippedWeaponId,
    openSlots: starter.openSlots,
    cargo: starter.cargo,
    defenseGrid: defense.grid,
    cubeCargo: defense.cubeCargo,
    equippedRelics: defense.equippedRelics,
    relicCargo: defense.relicCargo,
    totalClears: 0,
    totalKills: 0,
  };
}

export function useSortieLoadout() {
  const initialLoaded = useMemo(() => {
    const existing = loadCampaignSave();
    return {
      hadSave: existing !== null,
      state: existing ?? buildFreshCampaignState(),
    };
  }, []);

  const [hasSavedCampaign, setHasSavedCampaign] = useState<boolean>(
    initialLoaded.hadSave
  );

  // Campaign progression state
  const [highestUnlockedAct, setHighestUnlockedAct] = useState<number>(
    initialLoaded.state.highestUnlockedAct
  );
  const [clearedStageIds, setClearedStageIds] = useState<string[]>(
    initialLoaded.state.clearedStageIds
  );
  const [selectedAct, setSelectedAct] = useState<number>(
    initialLoaded.state.selectedAct
  );
  const [selectedStageId, setSelectedStageId] = useState<string>(
    initialLoaded.state.selectedStageId
  );
  const [totalClears, setTotalClears] = useState<number>(
    initialLoaded.state.totalClears
  );
  const [totalKills, setTotalKills] = useState<number>(
    initialLoaded.state.totalKills
  );

  // Permanent Campaign Inventory (auto-saved to localStorage)
  const [weapons, setWeapons] = useState<WeaponItem[]>(initialLoaded.state.weapons);
  const [equippedWeaponId, setEquippedWeaponId] = useState<string>(
    initialLoaded.state.equippedWeaponId
  );
  const [openSlots, setOpenSlots] = useState<Record<number, ModuleItem | null>>(
    initialLoaded.state.openSlots
  );
  const [cargo, setCargo] = useState<ModuleItem[]>(initialLoaded.state.cargo);

  const [defenseGrid, setDefenseGrid] = useState<DefenseGridState>(
    initialLoaded.state.defenseGrid
  );
  const [cubeCargo, setCubeCargo] = useState<PowerCubeItem[]>(
    initialLoaded.state.cubeCargo
  );
  const [equippedRelics, setEquippedRelics] = useState<
    Array<DefensiveRelicItem | null>
  >(initialLoaded.state.equippedRelics);
  const [relicCargo, setRelicCargo] = useState<DefensiveRelicItem[]>(
    initialLoaded.state.relicCargo
  );

  // Mid-stage Pending Loot Buffer — drops cannot be equipped until the stage is cleared.
  // Dying or retreating cleanly discards this buffer, guaranteeing zero partial-state bugs.
  const [pendingStageLoot, setPendingStageLoot] = useState<CollectedLootPayload[]>([]);
  const pendingStageLootRef = useRef<CollectedLootPayload[]>([]);
  pendingStageLootRef.current = pendingStageLoot;

  const equippedWeapon = useMemo(() => {
    return weapons.find((w) => w.id === equippedWeaponId) ?? weapons[0];
  }, [weapons, equippedWeaponId]);

  const castPlan = useMemo(() => {
    return compileCastPlan(equippedWeapon, openSlots);
  }, [equippedWeapon, openSlots]);

  const defenseProfile = useMemo(() => {
    return compileDefenseProfile(defenseGrid, equippedRelics);
  }, [defenseGrid, equippedRelics]);

  const ownedRelicIds = useMemo<RelicId[]>(() => {
    const ids = new Set<RelicId>();
    for (const r of equippedRelics) {
      if (r) ids.add(r.relicId);
    }
    for (const r of relicCargo) {
      ids.add(r.relicId);
    }
    for (const pending of pendingStageLoot) {
      if (pending.kind === 'relic') {
        ids.add(pending.relic.relicId);
      }
    }
    return Array.from(ids);
  }, [equippedRelics, relicCargo, pendingStageLoot]);

  // Persist campaign state automatically whenever saved campaign is active
  const isFirstRenderRef = useRef(true);
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    if (!hasSavedCampaign) return;
    saveCampaignState({
      version: 2,
      highestUnlockedAct,
      clearedStageIds,
      selectedAct,
      selectedStageId,
      weapons,
      equippedWeaponId,
      openSlots,
      cargo,
      defenseGrid,
      cubeCargo,
      equippedRelics,
      relicCargo,
      totalClears,
      totalKills,
    });
  }, [
    hasSavedCampaign,
    highestUnlockedAct,
    clearedStageIds,
    selectedAct,
    selectedStageId,
    weapons,
    equippedWeaponId,
    openSlots,
    cargo,
    defenseGrid,
    cubeCargo,
    equippedRelics,
    relicCargo,
    totalClears,
    totalKills,
  ]);

  const markCampaignActive = useCallback(() => {
    setHasSavedCampaign(true);
  }, []);

  const selectAct = useCallback((actNumber: number) => {
    const clamped = Math.max(1, Math.floor(actNumber));
    setSelectedAct(clamped);
    setSelectedStageId(`act${clamped}-1`);
  }, []);

  const selectStage = useCallback((stageId: string) => {
    const cfg = getStageById(stageId);
    setSelectedAct(cfg.actNumber);
    setSelectedStageId(cfg.id);
  }, []);

  // --- PENDING STAGE LOOT LIFECYCLE (UN-EQUIPPABLE UNTIL STAGE CLEAR) ---

  const recordPendingLoot = useCallback(
    (payload: CollectedLootPayload): Omit<PickupToast, 'id' | 'timestamp'> => {
      pendingStageLootRef.current = [...pendingStageLootRef.current, payload];
      setPendingStageLoot(pendingStageLootRef.current);

      if (payload.kind === 'weapon') {
        return {
          label: payload.weapon.name,
          rarity: payload.weapon.rarity,
          kind: 'weapon',
          itemLevel: payload.weapon.itemLevel,
        };
      }
      if (payload.kind === 'cube') {
        return {
          label: payload.cube.name,
          rarity: payload.cube.rarity,
          kind: 'cube',
          itemLevel: payload.cube.itemLevel,
        };
      }
      if (payload.kind === 'relic') {
        return {
          label: payload.relic.name,
          rarity: 'mythic',
          kind: 'relic',
        };
      }
      return {
        label: payload.module.name,
        rarity: payload.module.rarity,
        kind: 'module',
        itemLevel: payload.module.itemLevel,
      };
    },
    []
  );

  const bankPendingStageLoot = useCallback((): CollectedLootPayload[] => {
    const banked = pendingStageLootRef.current;
    pendingStageLootRef.current = [];
    setPendingStageLoot([]);
    if (banked.length === 0) return [];

    const newWeapons: WeaponItem[] = [];
    const newModules: ModuleItem[] = [];
    const newCubes: PowerCubeItem[] = [];
    const newRelics: DefensiveRelicItem[] = [];

    for (const item of banked) {
      if (item.kind === 'weapon') newWeapons.push(item.weapon);
      else if (item.kind === 'module') newModules.push(item.module);
      else if (item.kind === 'cube') newCubes.push(item.cube);
      else if (item.kind === 'relic') newRelics.push(item.relic);
    }

    if (newWeapons.length > 0) {
      setWeapons((prev) => [...newWeapons, ...prev]);
    }
    if (newModules.length > 0) {
      setCargo((prev) => [...newModules, ...prev]);
    }
    if (newCubes.length > 0) {
      setCubeCargo((prev) => [...newCubes, ...prev]);
    }
    if (newRelics.length > 0) {
      setRelicCargo((prev) => [...newRelics, ...prev]);
    }
    setHasSavedCampaign(true);
    return banked;
  }, []);

  const discardPendingStageLoot = useCallback(() => {
    pendingStageLootRef.current = [];
    setPendingStageLoot([]);
  }, []);

  const recordStageClear = useCallback((stage: StageConfig, stats: RunStats) => {
    setHasSavedCampaign(true);
    setClearedStageIds((prev) =>
      prev.includes(stage.id) ? prev : [...prev, stage.id]
    );
    setTotalClears((prev) => prev + 1);
    setTotalKills((prev) => prev + stats.kills);

    if (stage.isBossStage) {
      setHighestUnlockedAct((prev) => Math.max(prev, stage.actNumber + 1));
    }

    const nextStage = getNextStageConfig(stage);
    setSelectedAct(nextStage.actNumber);
    setSelectedStageId(nextStage.id);
  }, []);

  const resetCampaign = useCallback(() => {
    clearCampaignSave();
    const fresh = buildFreshCampaignState();
    pendingStageLootRef.current = [];
    setPendingStageLoot([]);
    setHighestUnlockedAct(fresh.highestUnlockedAct);
    setClearedStageIds(fresh.clearedStageIds);
    setSelectedAct(fresh.selectedAct);
    setSelectedStageId(fresh.selectedStageId);
    setTotalClears(0);
    setTotalKills(0);
    setWeapons(fresh.weapons);
    setEquippedWeaponId(fresh.equippedWeaponId);
    setOpenSlots(fresh.openSlots);
    setCargo(fresh.cargo);
    setDefenseGrid(fresh.defenseGrid);
    setCubeCargo(fresh.cubeCargo);
    setEquippedRelics(fresh.equippedRelics);
    setRelicCargo(fresh.relicCargo);
    setHasSavedCampaign(false);
  }, []);

  const applyDevActJump = useCallback((targetAct: number) => {
    const kit = buildDevBTierKitForAct(targetAct);
    pendingStageLootRef.current = [];
    setPendingStageLoot([]);
    setHighestUnlockedAct(kit.highestUnlockedAct);
    setClearedStageIds(kit.clearedStageIds);
    setSelectedAct(kit.actNumber);
    setSelectedStageId(kit.selectedStageId);
    setWeapons(kit.weapons);
    setEquippedWeaponId(kit.equippedWeaponId);
    setOpenSlots(kit.openSlots);
    setCargo(kit.cargo);
    setDefenseGrid(kit.defenseGrid);
    setCubeCargo(kit.cubeCargo);
    setEquippedRelics(kit.equippedRelics);
    setRelicCargo(kit.relicCargo);
    setHasSavedCampaign(true);
  }, []);

  // --- WEAPON & ORDNANCE BENCH MUTATIONS ---

  const selectWeapon = useCallback(
    (nextWeaponId: string) => {
      if (nextWeaponId === equippedWeapon.id) return;
      const target = weapons.find((w) => w.id === nextWeaponId);
      if (!target) return;

      const prevLockedCount = Object.keys(equippedWeapon.lockedSlots).length;
      const seated: ModuleItem[] = [];
      for (let i = 0; i < equippedWeapon.totalSlots; i += 1) {
        if (!equippedWeapon.lockedSlots[i] && openSlots[i]) {
          seated.push(openSlots[i]!);
        }
      }

      const openTargetIndices: number[] = [];
      for (let i = 0; i < target.totalSlots; i += 1) {
        if (!target.lockedSlots[i]) {
          openTargetIndices.push(i);
        }
      }

      const nextOpen: Record<number, ModuleItem | null> = {};
      for (const idx of openTargetIndices) {
        nextOpen[idx] = null;
      }

      const overflow: ModuleItem[] = [];
      const startOffset =
        prevLockedCount > 0 && openTargetIndices.length > seated.length
          ? openTargetIndices.length - seated.length
          : 0;

      let cursor = 0;
      for (let pos = startOffset; pos < openTargetIndices.length; pos += 1) {
        if (cursor >= seated.length) break;
        nextOpen[openTargetIndices[pos]] = seated[cursor];
        cursor += 1;
      }
      while (cursor < seated.length) {
        overflow.push(seated[cursor]);
        cursor += 1;
      }

      setEquippedWeaponId(target.id);
      setOpenSlots(nextOpen);
      if (overflow.length > 0) {
        setCargo((prev) => [...overflow, ...prev]);
      }
      setHasSavedCampaign(true);
    },
    [equippedWeapon, openSlots, weapons]
  );

  const assignSlot = useCallback(
    (slotIndex: number, moduleId: string) => {
      if (equippedWeapon.lockedSlots[slotIndex]) return;
      const incoming = cargo.find((m) => m.id === moduleId);
      if (!incoming) return;

      const displaced = openSlots[slotIndex] ?? null;

      setOpenSlots((prev) => ({
        ...prev,
        [slotIndex]: incoming,
      }));
      setCargo((prev) => {
        const withoutIncoming = prev.filter((m) => m.id !== moduleId);
        return displaced ? [displaced, ...withoutIncoming] : withoutIncoming;
      });
      setHasSavedCampaign(true);
    },
    [cargo, equippedWeapon.lockedSlots, openSlots]
  );

  const swapSlots = useCallback(
    (fromSlot: number, toSlot: number) => {
      if (
        equippedWeapon.lockedSlots[fromSlot] ||
        equippedWeapon.lockedSlots[toSlot]
      ) {
        return;
      }
      setOpenSlots((prev) => ({
        ...prev,
        [fromSlot]: prev[toSlot] ?? null,
        [toSlot]: prev[fromSlot] ?? null,
      }));
      setHasSavedCampaign(true);
    },
    [equippedWeapon.lockedSlots]
  );

  const unequipSlot = useCallback(
    (slotIndex: number) => {
      if (equippedWeapon.lockedSlots[slotIndex]) return;
      const existing = openSlots[slotIndex];
      if (!existing) return;

      setOpenSlots((prev) => ({
        ...prev,
        [slotIndex]: null,
      }));
      setCargo((prev) => [existing, ...prev]);
      setHasSavedCampaign(true);
    },
    [equippedWeapon.lockedSlots, openSlots]
  );

  const quickEquipModule = useCallback(
    (moduleId: string) => {
      for (let i = 0; i < equippedWeapon.totalSlots; i += 1) {
        if (!equippedWeapon.lockedSlots[i] && !openSlots[i]) {
          assignSlot(i, moduleId);
          return;
        }
      }
    },
    [assignSlot, equippedWeapon.lockedSlots, equippedWeapon.totalSlots, openSlots]
  );

  // --- SCRAP ACTIONS ---
  // BACKLOG: Scrap currently removes obsolete lower-iLvl items for clean cargo management.
  // Future expansion: grant crafting scrap/alloy currency, bench rerolls, or salvage bonuses.

  const scrapWeapon = useCallback(
    (weaponId: string) => {
      if (weaponId === equippedWeapon.id || weapons.length <= 1) return;
      setWeapons((prev) => prev.filter((w) => w.id !== weaponId));
      setHasSavedCampaign(true);
    },
    [equippedWeapon.id, weapons.length]
  );

  const scrapModule = useCallback((moduleId: string) => {
    setCargo((prev) => prev.filter((m) => m.id !== moduleId));
    setHasSavedCampaign(true);
  }, []);

  const scrapCube = useCallback((cubeId: string) => {
    setCubeCargo((prev) => prev.filter((c) => c.id !== cubeId));
    setHasSavedCampaign(true);
  }, []);

  // --- DEFENSE BAY MUTATIONS (POWER CUBE GRID & 3 LEGENDARY RELIC SLOTS) ---

  const assignCubeCell = useCallback(
    (cellIndex: number, cubeId: string) => {
      if (cellIndex < 0 || cellIndex >= defenseGrid.cells.length) return;
      const incoming = cubeCargo.find((c) => c.id === cubeId);
      if (!incoming) return;

      const displaced = defenseGrid.cells[cellIndex];
      setDefenseGrid((prev) => {
        const nextCells = prev.cells.slice();
        nextCells[cellIndex] = incoming;
        return { ...prev, cells: nextCells };
      });
      setCubeCargo((prev) => {
        const withoutIncoming = prev.filter((c) => c.id !== cubeId);
        return displaced ? [displaced, ...withoutIncoming] : withoutIncoming;
      });
      setHasSavedCampaign(true);
    },
    [cubeCargo, defenseGrid.cells]
  );

  const swapCubeCells = useCallback((fromIndex: number, toIndex: number) => {
    setDefenseGrid((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.cells.length ||
        toIndex >= prev.cells.length
      ) {
        return prev;
      }
      const nextCells = prev.cells.slice();
      const tmp = nextCells[fromIndex];
      nextCells[fromIndex] = nextCells[toIndex];
      nextCells[toIndex] = tmp;
      return { ...prev, cells: nextCells };
    });
    setHasSavedCampaign(true);
  }, []);

  const unequipCubeCell = useCallback(
    (cellIndex: number) => {
      const existing = defenseGrid.cells[cellIndex];
      if (!existing) return;
      setDefenseGrid((prev) => {
        const nextCells = prev.cells.slice();
        nextCells[cellIndex] = null;
        return { ...prev, cells: nextCells };
      });
      setCubeCargo((prev) => [existing, ...prev]);
      setHasSavedCampaign(true);
    },
    [defenseGrid.cells]
  );

  const quickEquipCube = useCallback(
    (cubeId: string) => {
      const emptyIdx = defenseGrid.cells.findIndex((c) => c === null);
      if (emptyIdx !== -1) {
        assignCubeCell(emptyIdx, cubeId);
      }
    },
    [assignCubeCell, defenseGrid.cells]
  );

  const assignRelicSlot = useCallback(
    (slotIndex: number, relicItemId: string) => {
      if (slotIndex < 0 || slotIndex >= RELIC_SLOT_COUNT) return;
      const incoming = relicCargo.find((r) => r.id === relicItemId);
      if (!incoming) return;

      const duplicateInOtherSlot = equippedRelics.some(
        (r, idx) => idx !== slotIndex && r?.relicId === incoming.relicId
      );
      if (duplicateInOtherSlot) return;

      const displaced = equippedRelics[slotIndex];
      setEquippedRelics((prev) => {
        const next = prev.slice();
        next[slotIndex] = incoming;
        return next;
      });
      setRelicCargo((prev) => {
        const withoutIncoming = prev.filter((r) => r.id !== relicItemId);
        return displaced ? [displaced, ...withoutIncoming] : withoutIncoming;
      });
      setHasSavedCampaign(true);
    },
    [equippedRelics, relicCargo]
  );

  const unequipRelicSlot = useCallback(
    (slotIndex: number) => {
      const existing = equippedRelics[slotIndex];
      if (!existing) return;
      setEquippedRelics((prev) => {
        const next = prev.slice();
        next[slotIndex] = null;
        return next;
      });
      setRelicCargo((prev) => [existing, ...prev]);
      setHasSavedCampaign(true);
    },
    [equippedRelics]
  );

  const quickEquipRelic = useCallback(
    (relicItemId: string) => {
      const emptySlot = equippedRelics.findIndex((r) => r === null);
      if (emptySlot !== -1) {
        assignRelicSlot(emptySlot, relicItemId);
      }
    },
    [assignRelicSlot, equippedRelics]
  );

  return {
    // Campaign state
    hasSavedCampaign,
    highestUnlockedAct,
    clearedStageIds,
    selectedAct,
    selectedStageId,
    totalClears,
    totalKills,
    markCampaignActive,
    selectAct,
    selectStage,
    recordStageClear,
    resetCampaign,
    applyDevActJump,
    // Pending stage loot buffer
    pendingStageLoot,
    recordPendingLoot,
    bankPendingStageLoot,
    discardPendingStageLoot,
    // Permanent inventory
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
    ownedRelicIds,
    // Bench mutations + Scrap
    selectWeapon,
    assignSlot,
    swapSlots,
    unequipSlot,
    quickEquipModule,
    scrapWeapon,
    scrapModule,
    scrapCube,
    assignCubeCell,
    swapCubeCells,
    unequipCubeCell,
    quickEquipCube,
    assignRelicSlot,
    unequipRelicSlot,
    quickEquipRelic,
  };
}
