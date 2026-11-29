import { useCallback, useMemo, useState } from 'react';
import { createStarterKit } from '../game/catalog';
import { compileCastPlan } from '../game/chainCompiler';
import {
  createDefenseTestKit,
  createEmptyDefenseState,
  RELIC_SLOT_COUNT,
} from '../game/defenseCatalog';
import { compileDefenseProfile } from '../game/defenseCompiler';
import type { CollectedLootPayload } from '../game/engine';
import {
  CastPlan,
  CompiledDefenseProfile,
  DefenseGridState,
  DefensiveRelicItem,
  ModuleItem,
  PickupToast,
  PowerCubeItem,
  RelicId,
  WeaponItem,
} from '../game/types';

export interface FreshRunLoadout {
  freshPlan: CastPlan;
  freshDefense: CompiledDefenseProfile;
  ownedIds: RelicId[];
}

export function useSortieLoadout() {
  // Starter Weapons & Ordnance Inventory
  const starter = useMemo(() => createStarterKit(), []);
  const [weapons, setWeapons] = useState<WeaponItem[]>(starter.weapons);
  const [equippedWeaponId, setEquippedWeaponId] = useState<string>(
    starter.equippedWeaponId
  );
  const [openSlots, setOpenSlots] = useState<Record<number, ModuleItem | null>>(
    starter.openSlots
  );
  const [cargo, setCargo] = useState<ModuleItem[]>(starter.cargo);

  // Defense Inventory (True zero-start by default; optional Preflight Test Kit)
  const initialDefense = useMemo(() => createEmptyDefenseState(), []);
  const [useDefenseTestKit, setUseDefenseTestKit] = useState<boolean>(false);
  const [defenseGrid, setDefenseGrid] = useState<DefenseGridState>(initialDefense.grid);
  const [cubeCargo, setCubeCargo] = useState<PowerCubeItem[]>(initialDefense.cubeCargo);
  const [equippedRelics, setEquippedRelics] = useState<
    Array<DefensiveRelicItem | null>
  >(initialDefense.equippedRelics);
  const [relicCargo, setRelicCargo] = useState<DefensiveRelicItem[]>(
    initialDefense.relicCargo
  );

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
    return Array.from(ids);
  }, [equippedRelics, relicCargo]);

  const resetInventoryForFreshRun = useCallback(
    (withTestKit = false): FreshRunLoadout => {
      const kit = createStarterKit();
      setWeapons(kit.weapons);
      setEquippedWeaponId(kit.equippedWeaponId);
      setOpenSlots(kit.openSlots);
      setCargo(kit.cargo);

      const def = withTestKit ? createDefenseTestKit() : createEmptyDefenseState();
      setDefenseGrid(def.grid);
      setCubeCargo(def.cubeCargo);
      setEquippedRelics(def.equippedRelics);
      setRelicCargo(def.relicCargo);
      setUseDefenseTestKit(withTestKit);

      const freshPlan = compileCastPlan(kit.weapons[0], kit.openSlots);
      const freshDefense = compileDefenseProfile(def.grid, def.equippedRelics);
      const ownedIds: RelicId[] = [
        ...def.equippedRelics.filter((r): r is DefensiveRelicItem => Boolean(r)),
        ...def.relicCargo,
      ].map((r) => r.relicId);
      return { freshPlan, freshDefense, ownedIds };
    },
    []
  );

  const toggleDefenseTestKit = useCallback(() => {
    setUseDefenseTestKit((prev) => {
      const next = !prev;
      const bundle = next ? createDefenseTestKit() : createEmptyDefenseState();
      setDefenseGrid(bundle.grid);
      setCubeCargo(bundle.cubeCargo);
      setEquippedRelics(bundle.equippedRelics);
      setRelicCargo(bundle.relicCargo);
      return next;
    });
  }, []);

  const ingestLootDrop = useCallback(
    (payload: CollectedLootPayload): Omit<PickupToast, 'id' | 'timestamp'> => {
      if (payload.kind === 'weapon') {
        setWeapons((prev) => [payload.weapon, ...prev]);
        return {
          label: payload.weapon.name,
          rarity: payload.weapon.rarity,
          kind: 'weapon',
          itemLevel: payload.weapon.itemLevel,
        };
      }
      if (payload.kind === 'cube') {
        setCubeCargo((prev) => [payload.cube, ...prev]);
        return {
          label: payload.cube.name,
          rarity: payload.cube.rarity,
          kind: 'cube',
          itemLevel: payload.cube.itemLevel,
        };
      }
      if (payload.kind === 'relic') {
        setRelicCargo((prev) => [payload.relic, ...prev]);
        return {
          label: payload.relic.name,
          rarity: 'mythic',
          kind: 'relic',
        };
      }
      setCargo((prev) => [payload.module, ...prev]);
      return {
        label: payload.module.name,
        rarity: payload.module.rarity,
        kind: 'module',
        itemLevel: payload.module.itemLevel,
      };
    },
    []
  );

  // --- WEAPON & ORDNANCE BENCH MUTATIONS ---

  const selectWeapon = useCallback(
    (nextWeaponId: string) => {
      if (nextWeaponId === equippedWeapon.id) return;
      const target = weapons.find((w) => w.id === nextWeaponId);
      if (!target) return;

      // Preserve currently slotted open modules into matching open slots of the new chassis;
      // when moving from a chassis with locked slots into a chassis with more open slots,
      // place transferred modules at the tail end so the newly unlocked leading slots stay
      // open and easy to fill or replace. Overflow modules return safely to Cargo Hold.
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

      // Enforce unique relic rule: cannot equip duplicate relicId in another slot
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
    useDefenseTestKit,
    resetInventoryForFreshRun,
    toggleDefenseTestKit,
    ingestLootDrop,
    selectWeapon,
    assignSlot,
    swapSlots,
    unequipSlot,
    quickEquipModule,
    assignCubeCell,
    swapCubeCells,
    unequipCubeCell,
    quickEquipCube,
    assignRelicSlot,
    unequipRelicSlot,
    quickEquipRelic,
  };
}
