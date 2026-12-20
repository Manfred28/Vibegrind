import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import { useForgeActions } from './useForgeActions';
import { CAMPAIGN_SAVE_VERSION } from '../game/persistence/storageKeys';
import {
  BazaarOffer,
  BulkSalvageFilter,
  getCubeSalvageValue,
  getModuleSalvageValue,
  getWeaponSalvageValue,
  SalvageScope,
  selectBulkSalvageItems,
} from '../game/bazaar';
import {
  buildDevBTierKitForAct,
  buildDevBTierKitForDarkDepth,
  getHighestUnlockedDarkStage,
  getLatestAccessibleStage,
  getNextStageConfig,
  getStageById,
  StageConfig,
} from '../game/campaign';
import {
  ALL_MYTHIC_MODULE_ASPECT_IDS,
  ALL_MYTHIC_WEAPON_ASPECT_IDS,
  createModuleItem,
  createMythicModuleItem,
  createMythicWeaponItem,
  createStarterKit,
  createWeaponItem,
} from '../game/catalog';
import { compileCastPlan } from '../game/chainCompiler';
import {
  acceptOffer,
  addPendingWrit,
  addStandingToAll,
  applyContractResult,
  BOARD_FULL_MESSAGE,
  createInitialForgeProgress,
  createInitialWarrantBoard,
  getBurnRefund,
  getFactionRankUpLine,
  getRerouteCost,
  getWarrantFrontierLevel,
  getWritOverflowScrip,
  grantSealedWrits,
  offerRequisitionSlip,
  recordRivalEvent,
  rerouteWrit,
  rollWritOffers,
  sanitizeForgeProgress,
  sanitizeWarrantBoard,
  unsealWrit,
  type ContractResultOutcome,
} from '../game/warrantBoard';
import { trackForgeEvent, trackWarrantEvent } from '../game/telemetry';
import { autoEquipStageOneOnHit } from '../game/tutorialTriggers';
import type { FactionId } from '../game/factions';
import {
  acceptCaseStep,
  applyCaseStepClear,
  type CaseContext,
  type CaseFileId,
  devCompleteAllCaseFiles,
  devJumpToCaseStep,
  findCaseStep,
  getCaseFileViews,
  getCaseStepScripReward,
  getPendingCaseFactionIds,
  CAPSTONE_REACH_BEST_DEPTH,
} from '../game/caseFiles';
import {
  ALL_RELIC_IDS,
  awakenRelicItem,
  createEmptyDefenseState,
  createPowerCubeItem,
  createPrismConduitCube,
  createRelicItem,
  etchRelicImprints,
  getNextRelicAwakeningCost,
  getRelicRank,
  getRelicSalvageSeals,
  RELIC_IMPRINT_LOCKED_REROLL_COST,
  RELIC_IMPRINT_REROLL_COST,
  RELIC_SLOT_COUNT,
} from '../game/defenseCatalog';
import { compileDefenseProfile } from '../game/defenseCompiler';
import type { CollectedLootPayload } from '../game/engine';
import {
  createBountyContract,
  getBountyMaxAttempts,
  resolveFailedBountyAttempt,
  getBountyPillarForStageId,
  getMaxActiveBounties,
} from '../game/bounties';
import {
  buildBountyStagePools,
  getStagePillar,
  rollStageWarrant as rollStageWarrantPure,
} from '../game/bountyPillars';
import {
  clampEternalLightCrown,
  createDefaultEternalLightProgress,
  formatEternalLightStageId,
  getEternalLightStageSealReward,
  isEternalLightUnlocked,
  sanitizeEternalLightProgress,
} from '../game/eternalLight';
import {
  applyMawUpgradePurchase,
  compileMawUpgrades,
  createInitialMawProgress,
  getUnlockedStartDepthOptions,
  getUnseenMawUnlockIds,
  isFinalMawUnlocked,
  MAW_CATALYST_SPECS,
  MAW_UPGRADE_SPECS,
  MAW_VOID_INVERSION_DEPTH,
  resizeDefenseGridPreservingCoords,
  sanitizeMawProgress,
  validateMawUpgradePurchase,
} from '../game/mawUpgrades';
import {
  applyAddSocketToWeapon,
  applyLockUpgradeToWeaponSlot,
  applyRemoveLockedSlotFromWeapon,
  applySynergyTunerToPowerCube,
  applyUpgradeOrbToModule,
  applyUpgradeOrbToPowerCube,
  CRAFT_ORB_META,
  ALL_CRAFT_ORB_IDS,
  createEmptyCraftOrbInventory,
  getTotalCraftOrbCount,
  hasForgeNote,
  reclaimRivetedModule,
  validateOrbOnLockedSlot,
  validateOrbOnModule,
  validateOrbOnOpenSlot,
  validateOrbOnPowerCube,
  validateOrbOnWeapon,
} from '../game/craftOrbs';
import {
  BountyContract,
  BountyMutatorId,
  BountyPillar,
  BountyVariant,
  CampaignSaveState,
  CaseFileDebriefSummary,
  CraftOrbId,
  CraftOrbInventory,
  CubeSynergyId,
  DefenseGridState,
  DefensiveRelicItem,
  EternalLightCrown,
  EternalLightProgressState,
  MawCatalystId,
  MawProgressState,
  MawUpgradeId,
  ModuleItem,
  PickupToast,
  PowerCubeItem,
  Rarity,
  RelicId,
  RunStats,
  WeaponItem,
  WeaponSpecialtyId,
} from '../game/types';
import {
  clearCampaignSave,
  loadCampaignSave,
  saveCampaignState,
} from './useSavedProgress';
import { ENDLESS_DARK_LEVEL_FLOOR } from '../game/progression';
import {
  claimSchematicWithVeteranPick,
  createAllOwnedSchematicProgress,
  createInitialSchematicProgress,
  getDarkDepthAreaLevel,
  getSchematicById,
  getSchematicDuplicateRefund,
  grantSchematic,
  purchaseSchematic,
  reconcileSchematicProgress,
  sanitizeSchematicProgress,
  SCHEMATIC_GRANT_RARITY,
  SchematicProgress,
  setSchematicShelved,
} from '../game/schematics';

export function resolveWeaponOpenSlots(
  currentWeapon: WeaponItem,
  currentOpenSlots: Record<number, ModuleItem | null>,
  cargo: ModuleItem[],
  targetWeapon: WeaponItem,
  savedLayout?: Record<number, string>
): {
  nextOpen: Record<number, ModuleItem | null>;
  nextCargo: ModuleItem[];
  overflowCount: number;
  restoredFromMemory: boolean;
} {
  const seated: ModuleItem[] = [];
  for (let i = 0; i < currentWeapon.totalSlots; i += 1) {
    if (!currentWeapon.lockedSlots[i] && currentOpenSlots[i]) {
      seated.push(currentOpenSlots[i]!);
    }
  }

  const openTargetIndices: number[] = [];
  for (let i = 0; i < targetWeapon.totalSlots; i += 1) {
    if (!targetWeapon.lockedSlots[i]) {
      openTargetIndices.push(i);
    }
  }

  const nextOpen: Record<number, ModuleItem | null> = {};
  for (const idx of openTargetIndices) {
    nextOpen[idx] = null;
  }

  // If this weapon has a remembered layout and at least one remembered module is still owned,
  // restore every remembered module back into its exact open slot from active slots + cargo.
  if (savedLayout && Object.keys(savedLayout).length > 0) {
    const available = new Map<string, ModuleItem>();
    for (const mod of seated) available.set(mod.id, mod);
    for (const mod of cargo) available.set(mod.id, mod);

    const usedIds = new Set<string>();
    let restoredCount = 0;
    for (const idx of openTargetIndices) {
      const rememberedId = savedLayout[idx];
      if (!rememberedId || usedIds.has(rememberedId)) continue;
      const found = available.get(rememberedId);
      if (found) {
        nextOpen[idx] = found;
        usedIds.add(found.id);
        restoredCount += 1;
      }
    }

    if (restoredCount > 0) {
      const unseatedPrev = seated.filter((m) => !usedIds.has(m.id));
      const remainingCargo = cargo.filter((m) => !usedIds.has(m.id));
      return {
        nextOpen,
        nextCargo: [...unseatedPrev, ...remainingCargo],
        overflowCount: unseatedPrev.length,
        restoredFromMemory: true,
      };
    }
  }

  // Fallback for brand-new weapons: smart right-aligned carryover when switching off locked chassis
  const prevLockedCount = Object.keys(currentWeapon.lockedSlots).length;
  const startOffset =
    prevLockedCount > 0 && openTargetIndices.length > seated.length
      ? openTargetIndices.length - seated.length
      : 0;

  const overflow: ModuleItem[] = [];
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

  return {
    nextOpen,
    nextCargo: overflow.length > 0 ? [...overflow, ...cargo] : cargo,
    overflowCount: overflow.length,
    restoredFromMemory: false,
  };
}

function buildFreshCampaignState(): CampaignSaveState {
  const starter = createStarterKit();
  const defense = createEmptyDefenseState();
  return {
    version: CAMPAIGN_SAVE_VERSION,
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
    brassScrip: 0,
    baronSeenInActs: [],
    baronDryStagesInAct: {},
    seenChatterIds: [],
    activeBounties: [],
    craftOrbs: createEmptyCraftOrbInventory(),
    stagesSinceWarrant: 0,
    firstBountyOrbAwarded: false,
    freeBountyGranted: false,
    forgeUnlocked: false,
    weaponLoadouts: {},
    mawProgress: createInitialMawProgress(),
    eternalLightProgress: createDefaultEternalLightProgress(),
    warrantBoard: createInitialWarrantBoard(),
    forgeProgress: createInitialForgeProgress(),
    schematics: reconcileSchematicProgress(createInitialSchematicProgress(), []),
  };
}

type NormalizedCampaignState = Required<CampaignSaveState>;
type StateUpdater<T> = T | ((prev: T) => T);

type CampaignAction =
  | {
      type: 'SET_FIELD';
      key: keyof NormalizedCampaignState;
      value: StateUpdater<NormalizedCampaignState[keyof NormalizedCampaignState]>;
    }
  | { type: 'REPLACE_ALL'; next: NormalizedCampaignState };

function campaignStateReducer(
  state: NormalizedCampaignState,
  action: CampaignAction
): NormalizedCampaignState {
  if (action.type === 'REPLACE_ALL') {
    return action.next;
  }
  const prevVal = state[action.key];
  const nextVal =
    typeof action.value === 'function'
      ? (action.value as (p: typeof prevVal) => typeof prevVal)(prevVal)
      : action.value;
  if (Object.is(prevVal, nextVal)) {
    return state;
  }
  return {
    ...state,
    [action.key]: nextVal,
  };
}

function normalizeInitialCampaignState(raw: CampaignSaveState): NormalizedCampaignState {
  const craftOrbs = raw.craftOrbs ?? createEmptyCraftOrbInventory();
  return {
    ...raw,
    version: CAMPAIGN_SAVE_VERSION,
    seenChatterIds: raw.seenChatterIds ?? [],
    activeBounties: raw.activeBounties ?? [],
    craftOrbs,
    stagesSinceWarrant: raw.stagesSinceWarrant ?? 0,
    firstBountyOrbAwarded: Boolean(raw.firstBountyOrbAwarded),
    freeBountyGranted: Boolean(raw.freeBountyGranted),
    forgeUnlocked:
      Boolean(raw.forgeUnlocked) ||
      getTotalCraftOrbCount(craftOrbs) > 0 ||
      Boolean(raw.firstBountyOrbAwarded),
    weaponLoadouts: raw.weaponLoadouts ?? {},
    mawProgress: sanitizeMawProgress(raw.mawProgress),
    eternalLightProgress: sanitizeEternalLightProgress(raw.eternalLightProgress),
    warrantBoard: sanitizeWarrantBoard(raw.warrantBoard),
    forgeProgress: sanitizeForgeProgress(raw.forgeProgress),
    schematics: reconcileSchematicProgress(
      sanitizeSchematicProgress(raw.schematics),
      raw.clearedStageIds ?? []
    ),
  };
}

export function useSortieLoadout() {
  const initialLoaded = useMemo(() => {
    const existing = loadCampaignSave();
    return {
      hadSave: existing !== null,
      state: normalizeInitialCampaignState(existing ?? buildFreshCampaignState()),
    };
  }, []);

  const [hasSavedCampaign, setHasSavedCampaign] = useState<boolean>(
    initialLoaded.hadSave
  );

  // Single unified persisted CampaignSaveState reducer (replaces 27 separate useStates)
  const [campaign, dispatchCampaign] = useReducer(
    campaignStateReducer,
    initialLoaded.state
  );

  const useFieldSetter = <K extends keyof NormalizedCampaignState>(key: K) =>
    useCallback(
      (value: StateUpdater<NormalizedCampaignState[K]>) => {
        dispatchCampaign({
          type: 'SET_FIELD',
          key,
          value: value as StateUpdater<
            NormalizedCampaignState[keyof NormalizedCampaignState]
          >,
        });
      },
      [key]
    );

  const {
    highestUnlockedAct,
    clearedStageIds,
    selectedAct,
    selectedStageId,
    totalClears,
    totalKills,
    brassScrip,
    baronSeenInActs,
    baronDryStagesInAct,
    seenChatterIds,
    activeBounties,
    craftOrbs,
    stagesSinceWarrant,
    firstBountyOrbAwarded,
    freeBountyGranted,
    forgeUnlocked,
    weapons,
    equippedWeaponId,
    openSlots,
    weaponLoadouts,
    cargo,
    defenseGrid,
    cubeCargo,
    equippedRelics,
    relicCargo,
    mawProgress,
    eternalLightProgress,
    warrantBoard,
    forgeProgress,
    schematics,
  } = campaign;

  const setHighestUnlockedAct = useFieldSetter('highestUnlockedAct');
  const setClearedStageIds = useFieldSetter('clearedStageIds');
  const setSelectedAct = useFieldSetter('selectedAct');
  const setSelectedStageId = useFieldSetter('selectedStageId');
  const setTotalClears = useFieldSetter('totalClears');
  const setTotalKills = useFieldSetter('totalKills');
  const setBrassScrip = useFieldSetter('brassScrip');
  const setBaronSeenInActs = useFieldSetter('baronSeenInActs');
  const setBaronDryStagesInAct = useFieldSetter('baronDryStagesInAct');
  const setSeenChatterIds = useFieldSetter('seenChatterIds');
  const setActiveBounties = useFieldSetter('activeBounties');
  const setCraftOrbs = useFieldSetter('craftOrbs');
  const setStagesSinceWarrant = useFieldSetter('stagesSinceWarrant');
  const setFirstBountyOrbAwarded = useFieldSetter('firstBountyOrbAwarded');
  const setFreeBountyGranted = useFieldSetter('freeBountyGranted');
  const setForgeUnlocked = useFieldSetter('forgeUnlocked');
  const setWeapons = useFieldSetter('weapons');
  const setEquippedWeaponId = useFieldSetter('equippedWeaponId');
  const setOpenSlots = useFieldSetter('openSlots');
  const setWeaponLoadouts = useFieldSetter('weaponLoadouts');
  const setCargo = useFieldSetter('cargo');
  const setDefenseGrid = useFieldSetter('defenseGrid');
  const setCubeCargo = useFieldSetter('cubeCargo');
  const setEquippedRelics = useFieldSetter('equippedRelics');
  const setRelicCargo = useFieldSetter('relicCargo');
  const setMawProgress = useFieldSetter('mawProgress');
  const setEternalLightProgress = useFieldSetter('eternalLightProgress');
  const setWarrantBoard = useFieldSetter('warrantBoard');
  const setForgeProgress = useFieldSetter('forgeProgress');
  const setSchematics = useFieldSetter('schematics');
  const schematicsRef = useRef(schematics);
  schematicsRef.current = schematics;
  // Latest Warrant Board for synchronous read-modify-write from engine callbacks.
  const warrantBoardRef = useRef(warrantBoard);
  warrantBoardRef.current = warrantBoard;
  const commitWarrantBoard = useCallback(
    (next: typeof warrantBoard) => {
      warrantBoardRef.current = next;
      setWarrantBoard(next);
      setHasSavedCampaign(true);
    },
    [setWarrantBoard]
  );

  // Stage drop log for end-of-stage summary only; all drops enter permanent inventory immediately.
  const [stageLootLog, setStageLootLog] = useState<CollectedLootPayload[]>([]);

  const compiledMawBonuses = useMemo(
    () => compileMawUpgrades(mawProgress),
    [mawProgress]
  );

  const finalMawUnlocked = useMemo(
    () => isFinalMawUnlocked(clearedStageIds, mawProgress),
    [clearedStageIds, mawProgress]
  );

  const eternalLightUnlocked = useMemo(
    () => isEternalLightUnlocked(compiledMawBonuses, eternalLightProgress),
    [compiledMawBonuses, eternalLightProgress]
  );

  const unseenMawUnlockIds = useMemo(
    () => getUnseenMawUnlockIds(mawProgress, eternalLightProgress.highestDefeatedCrown),
    [eternalLightProgress.highestDefeatedCrown, mawProgress]
  );

  const equippedWeapon = useMemo(() => {
    return weapons.find((w) => w.id === equippedWeaponId) ?? weapons[0];
  }, [weapons, equippedWeaponId]);

  const defenseProfile = useMemo(() => {
    return compileDefenseProfile(defenseGrid, equippedRelics, compiledMawBonuses);
  }, [compiledMawBonuses, defenseGrid, equippedRelics]);

  const selectedStageAreaLevel = useMemo(() => {
    return getStageById(selectedStageId)?.areaLevel ?? 0;
  }, [selectedStageId]);

  const castPlan = useMemo(() => {
    return compileCastPlan(
      equippedWeapon,
      openSlots,
      compiledMawBonuses,
      defenseProfile,
      selectedStageAreaLevel
    );
  }, [
    compiledMawBonuses,
    defenseProfile,
    equippedWeapon,
    openSlots,
    selectedStageAreaLevel,
  ]);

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

  // Persist campaign state automatically whenever saved campaign is active
  const isFirstRenderRef = useRef(true);
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    if (!hasSavedCampaign) return;
    saveCampaignState(campaign);
  }, [hasSavedCampaign, campaign]);

  const markCampaignActive = useCallback(() => {
    setHasSavedCampaign(true);
  }, []);

  const selectAct = useCallback((actNumber: number) => {
    const clamped = Math.max(1, Math.min(4, Math.floor(actNumber)));
    setSelectedAct(clamped);
    setSelectedStageId(`act${clamped}-1`);
  }, []);

  const selectStage = useCallback((stageId: string) => {
    const cfg = getStageById(stageId);
    if (!cfg.isEndlessDark && !cfg.isEternalLight && !cfg.isFinalMaw) {
      setSelectedAct(Math.max(1, Math.min(4, cfg.actNumber)));
    }
    if (cfg.isEternalLight && cfg.lightCrown) {
      setEternalLightProgress((prev) =>
        prev.selectedCrown === cfg.lightCrown
          ? prev
          : { ...prev, selectedCrown: cfg.lightCrown! }
      );
    }
    setSelectedStageId(cfg.id);
  }, []);

  const markChatterSeen = useCallback((chatterId: string) => {
    setSeenChatterIds((prev) => (prev.includes(chatterId) ? prev : [...prev, chatterId]));
    setHasSavedCampaign(true);
  }, []);

  const equippedWeaponRef = useRef(equippedWeapon);
  equippedWeaponRef.current = equippedWeapon;
  const openSlotsRef = useRef(openSlots);
  openSlotsRef.current = openSlots;
  const cargoRef = useRef(cargo);
  cargoRef.current = cargo;

  // --- IMMEDIATE LOOT COLLECTION (KEPT PERMANENTLY & EQUIPPABLE MID-STAGE) ---

  const collectLootImmediate = useCallback(
    (
      payload: CollectedLootPayload,
      options?: { stageId?: string }
    ): Omit<PickupToast, 'id' | 'timestamp'> & { autoEquipped?: boolean } => {
      setStageLootLog((prev) => [...prev, payload]);
      setHasSavedCampaign(true);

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
      if (payload.kind === 'orb') {
        const meta = CRAFT_ORB_META[payload.craftOrbId];
        setCraftOrbs((prev) => ({
          ...prev,
          [payload.craftOrbId]: (prev[payload.craftOrbId] ?? 0) + 1,
        }));
        setForgeUnlocked(true);
        return {
          label: meta.name,
          rarity: meta.rarity,
          kind: 'orb',
        };
      }
      if (payload.kind === 'warrant') {
        return {
          label: 'Bounty Warrant',
          rarity: 'warden',
          kind: 'warrant',
        };
      }
      if (payload.kind === 'shard') {
        const amt = Math.max(1, Math.floor(payload.amount));
        setMawProgress((prev) => ({
          ...prev,
          abyssalShards: prev.abyssalShards + amt,
          totalShardsEarned: prev.totalShardsEarned + amt,
        }));
        return {
          label: `+${amt} Abyssal Shard${amt === 1 ? '' : 's'}`,
          rarity: 'warden',
          kind: 'shard',
        };
      }
      if (payload.kind === 'seal') {
        const amt = Math.max(1, Math.floor(payload.amount));
        setEternalLightProgress((prev) => ({
          ...prev,
          solarSeals: prev.solarSeals + amt,
          totalSolarSealsEarned: prev.totalSolarSealsEarned + amt,
        }));
        return {
          label: `+${amt} Solar Seal${amt === 1 ? '' : 's'}`,
          rarity: 'mythic',
          kind: 'seal',
        };
      }
      if (payload.kind === 'signet') {
        const amt = Math.max(1, Math.floor(payload.amount));
        setMawProgress((prev) => ({
          ...prev,
          solarSignets: prev.solarSignets + amt,
          totalSignetsEarned: prev.totalSignetsEarned + amt,
        }));
        return {
          label: amt > 1 ? `+${amt} Solar Signets (L-10 Key)` : 'Solar Signet (L-10 Apex Key)',
          rarity: 'mythic',
          kind: 'signet',
        };
      }
      if (payload.kind === 'catalyst') {
        const spec = MAW_CATALYST_SPECS[payload.catalystId];
        setMawProgress((prev) => ({
          ...prev,
          mawCatalysts: {
            ...prev.mawCatalysts,
            [payload.catalystId]: (prev.mawCatalysts[payload.catalystId] ?? 0) + 1,
          },
        }));
        return {
          label: `${spec.name} (Maw Catalyst)`,
          rarity: 'warden',
          kind: 'catalyst',
        };
      }
      if (
        payload.module.archetypeId === 'on_hit_trigger' &&
        options?.stageId === 'act1-1'
      ) {
        const res = autoEquipStageOneOnHit(
          equippedWeaponRef.current,
          openSlotsRef.current,
          cargoRef.current,
          payload.module
        );
        if (res.autoEquipped) {
          openSlotsRef.current = res.nextOpenSlots;
          cargoRef.current = res.nextCargo;
          setOpenSlots(res.nextOpenSlots);
          setCargo(res.nextCargo);
          return {
            label: `${payload.module.name} · Wired into Barrel!`,
            rarity: payload.module.rarity,
            kind: 'module',
            itemLevel: payload.module.itemLevel,
            autoEquipped: true,
          };
        }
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

  const clearStageLootLog = useCallback(() => {
    setStageLootLog([]);
  }, []);

  const recordStageClear = useCallback(
    (
      stage: StageConfig,
      stats: RunStats
    ): { firstStageOneClear: boolean; grantedStarterModuleName?: string } => {
      setHasSavedCampaign(true);
      // Phase 4: a Maw/Spire contract clear is a Bounty sortie, not pillar progress (no Crown
      // clears, no Seals beyond the strongbox, no `maw-N` ids in the cleared list).
      const endgameBountyClear = Boolean(stats.bountyOutcome) && Boolean(stage.isFinalMaw || stage.isEternalLight);
      const recordCleared = !endgameBountyClear;
      const isFirstStageOneClear =
        recordCleared &&
        stage.id === 'act1-1' &&
        !clearedStageIds.includes('act1-1');
      let grantedStarterModuleName: string | undefined;
      if (isFirstStageOneClear) {
        const guaranteedMod = createModuleItem('flak_canister', 'standard', false, 1);
        grantedStarterModuleName = guaranteedMod.name;
        setCargo((prev) => [guaranteedMod, ...prev]);
        setStageLootLog((prev) => [...prev, { kind: 'module', module: guaranteedMod }]);
      }
      const nextCleared = !recordCleared || clearedStageIds.includes(stage.id)
        ? clearedStageIds
        : [...clearedStageIds, stage.id];
      if (recordCleared) {
        setClearedStageIds((prev) =>
          prev.includes(stage.id) ? prev : [...prev, stage.id]
        );
      }
      setTotalClears((prev) => prev + 1);
      setTotalKills((prev) => prev + stats.kills);

      if (stage.isEternalLight && stage.lightStageIndex && !endgameBountyClear) {
        const crown = clampEternalLightCrown(stage.lightCrown ?? 1);
        const sNum = stage.lightStageIndex;
        setEternalLightProgress((prev) => {
          const prevList = prev.clearedByCrown[crown] ?? [];
          const isFirstOnCrown = !prevList.includes(sNum);
          const reward = getEternalLightStageSealReward(sNum, crown, isFirstOnCrown);
          const nextList = isFirstOnCrown
            ? [...prevList, sNum].sort((a, b) => a - b)
            : prevList;
          const unlockedNextCrown =
            sNum === 10 && crown >= prev.highestUnlockedCrown && crown < 5
              ? ((crown + 1) as EternalLightCrown)
              : prev.highestUnlockedCrown;
          const firstRelicKey = `c${crown}-s${sNum}`;
          const nextClaimed =
            stage.isBossStage && !prev.firstClearRelicsClaimed.includes(firstRelicKey)
              ? [...prev.firstClearRelicsClaimed, firstRelicKey]
              : prev.firstClearRelicsClaimed;
          return {
            ...prev,
            highestUnlockedCrown: unlockedNextCrown,
            highestDefeatedCrown:
              sNum === 10
                ? (Math.max(prev.highestDefeatedCrown, crown) as 0 | EternalLightCrown)
                : prev.highestDefeatedCrown,
            clearedByCrown: {
              ...prev.clearedByCrown,
              [crown]: nextList,
            },
            solarSeals: prev.solarSeals + reward.totalSeals,
            totalSolarSealsEarned: prev.totalSolarSealsEarned + reward.totalSeals,
            solariusClears: stage.isBossStage
              ? prev.solariusClears + 1
              : prev.solariusClears,
            solariusApexClears:
              sNum === 10 ? prev.solariusApexClears + 1 : prev.solariusApexClears,
            firstClearRelicsClaimed: nextClaimed,
          };
        });
      }

      const nextHighestAct =
        stage.isBossStage && !stage.isEndlessDark && !stage.isEternalLight && stage.actNumber < 4
          ? Math.max(highestUnlockedAct, Math.min(4, stage.actNumber + 1))
          : highestUnlockedAct;
      if (stage.isBossStage && !stage.isEndlessDark && !stage.isEternalLight && stage.actNumber < 4) {
        setHighestUnlockedAct((prev) =>
          Math.max(prev, Math.min(4, stage.actNumber + 1))
        );
      }

      // After clearing a Bounty (which may sit on an earlier Act stage), jump straight
      // back to the player's latest unlocked frontier map instead of the stage right after the bounty.
      const nextStage = stats.bountyOutcome
        ? getLatestAccessibleStage(nextHighestAct, nextCleared)
        : getNextStageConfig(stage);
      if (!nextStage.isEndlessDark && !nextStage.isEternalLight && !nextStage.isFinalMaw) {
        setSelectedAct(Math.max(1, Math.min(4, nextStage.actNumber)));
      }
      setSelectedStageId(nextStage.id);
      return {
        firstStageOneClear: isFirstStageOneClear,
        grantedStarterModuleName,
      };
    },
    [clearedStageIds, highestUnlockedAct]
  );

  const resetCampaign = useCallback(() => {
    clearCampaignSave();
    const fresh = buildFreshCampaignState();
    setStageLootLog([]);
    setHighestUnlockedAct(fresh.highestUnlockedAct);
    setClearedStageIds(fresh.clearedStageIds);
    setSelectedAct(fresh.selectedAct);
    setSelectedStageId(fresh.selectedStageId);
    setTotalClears(0);
    setTotalKills(0);
    setBrassScrip(0);
    setBaronSeenInActs([]);
    setBaronDryStagesInAct({});
    setSeenChatterIds([]);
    setActiveBounties([]);
    setCraftOrbs(createEmptyCraftOrbInventory());
    setStagesSinceWarrant(0);
    setFirstBountyOrbAwarded(false);
    setFreeBountyGranted(false);
    setForgeUnlocked(false);
    setWeapons(fresh.weapons);
    setEquippedWeaponId(fresh.equippedWeaponId);
    setOpenSlots(fresh.openSlots);
    setWeaponLoadouts({});
    setCargo(fresh.cargo);
    setDefenseGrid(fresh.defenseGrid);
    setCubeCargo(fresh.cubeCargo);
    setEquippedRelics(fresh.equippedRelics);
    setRelicCargo(fresh.relicCargo);
    setMawProgress(createInitialMawProgress());
    setEternalLightProgress(createDefaultEternalLightProgress());
    warrantBoardRef.current = createInitialWarrantBoard();
    setWarrantBoard(warrantBoardRef.current);
    setForgeProgress(createInitialForgeProgress());
    setHasSavedCampaign(false);
  }, []);

  const applyDevActJump = useCallback(
    (targetAct: number, stageIdOverride?: string) => {
      const kit = buildDevBTierKitForAct(targetAct);
      const nextStageId = stageIdOverride ?? kit.selectedStageId;
      setStageLootLog([]);
      setHighestUnlockedAct(kit.highestUnlockedAct);
      setClearedStageIds(kit.clearedStageIds);
      setSelectedAct(kit.actNumber);
      setSelectedStageId(nextStageId);
      setBrassScrip(kit.startingBrassScrip);
      setBaronSeenInActs([]);
      setBaronDryStagesInAct({});
      setWeapons(kit.weapons);
      setEquippedWeaponId(kit.equippedWeaponId);
      setOpenSlots(kit.openSlots);
      setWeaponLoadouts({});
      setCargo(kit.cargo);
      setDefenseGrid(kit.defenseGrid);
      setCubeCargo(kit.cubeCargo);
      setEquippedRelics(kit.equippedRelics);
      setRelicCargo(kit.relicCargo);
      setHasSavedCampaign(true);

      const nextWeapon =
        kit.weapons.find((w) => w.id === kit.equippedWeaponId) ?? kit.weapons[0];
      const nextCastPlan = compileCastPlan(nextWeapon, kit.openSlots);
      const nextDefenseProfile = compileDefenseProfile(
        kit.defenseGrid,
        kit.equippedRelics
      );
      const nextRelicIds = new Set<RelicId>();
      for (const r of kit.equippedRelics) {
        if (r) nextRelicIds.add(r.relicId);
      }
      for (const r of kit.relicCargo) {
        nextRelicIds.add(r.relicId);
      }
      return {
        castPlan: nextCastPlan,
        defenseProfile: nextDefenseProfile,
        ownedRelicIds: Array.from(nextRelicIds),
      };
    },
    []
  );

  const applyDevDarkJump = useCallback(
    (depth: number, stageIdOverride?: string) => {
      const kit = buildDevBTierKitForDarkDepth(depth);
      const nextStageId = stageIdOverride ?? kit.selectedStageId;
      setStageLootLog([]);
      setHighestUnlockedAct(4);
      setClearedStageIds(kit.clearedStageIds);
      setSelectedAct(4);
      setSelectedStageId(nextStageId);
      setBrassScrip(kit.startingBrassScrip);
      setBaronSeenInActs([]);
      setBaronDryStagesInAct({});
      setWeapons(kit.weapons);
      setEquippedWeaponId(kit.equippedWeaponId);
      setOpenSlots(kit.openSlots);
      setWeaponLoadouts({});
      setCargo(kit.cargo);
      setDefenseGrid(kit.defenseGrid);
      setCubeCargo(kit.cubeCargo);
      setEquippedRelics(kit.equippedRelics);
      setRelicCargo(kit.relicCargo);
      setHasSavedCampaign(true);

      const nextWeapon =
        kit.weapons.find((w) => w.id === kit.equippedWeaponId) ?? kit.weapons[0];
      const nextCastPlan = compileCastPlan(nextWeapon, kit.openSlots, compiledMawBonuses);
      const nextDefenseProfile = compileDefenseProfile(
        kit.defenseGrid,
        kit.equippedRelics,
        compiledMawBonuses
      );
      const nextRelicIds = new Set<RelicId>();
      for (const r of kit.equippedRelics) {
        if (r) nextRelicIds.add(r.relicId);
      }
      for (const r of kit.relicCargo) {
        nextRelicIds.add(r.relicId);
      }
      return {
        castPlan: nextCastPlan,
        defenseProfile: nextDefenseProfile,
        ownedRelicIds: Array.from(nextRelicIds),
      };
    },
    [compiledMawBonuses]
  );

  // --- THE FINAL MAW & ABYSSAL REFIT ACTIONS ---

  const recordMawDepthCleared = useCallback(
    (depth: number, wasBossDepth: boolean) => {
      const safeDepth = Math.max(1, Math.floor(depth));
      setMawProgress((prev) => ({
        ...prev,
        bestClearedDepth: Math.max(prev.bestClearedDepth, safeDepth),
        eternalLightBreached:
          prev.eternalLightBreached || safeDepth >= MAW_VOID_INVERSION_DEPTH,
        bossClears: wasBossDepth ? prev.bossClears + 1 : prev.bossClears,
      }));
      setHasSavedCampaign(true);
    },
    []
  );

  const consumeMawBlueprintPriority = useCallback((specialty: WeaponSpecialtyId) => {
    setMawProgress((prev) => ({
      ...prev,
      pendingBlueprintPriority: prev.pendingBlueprintPriority.filter(
        (s) => s !== specialty
      ),
    }));
    setHasSavedCampaign(true);
  }, []);

  const purchaseMawUpgrade = useCallback(
    (upgradeId: MawUpgradeId): { ok: boolean; message: string } => {
      const defeatedCrown = eternalLightProgress.highestDefeatedCrown;
      const check = validateMawUpgradePurchase(mawProgress, upgradeId, defeatedCrown);
      if (!check.canBuy) {
        return { ok: false, message: check.lockReason ?? 'Upgrade unavailable.' };
      }
      const next = applyMawUpgradePurchase(mawProgress, upgradeId, defeatedCrown);
      if (next === mawProgress) {
        return { ok: false, message: 'Could not apply Abyssal Refit.' };
      }
      setMawProgress(next);
      const nextBonuses = compileMawUpgrades(next);
      if (
        nextBonuses.targetGridRows > defenseGrid.rows ||
        nextBonuses.targetGridCols > defenseGrid.cols
      ) {
        setDefenseGrid((prev) =>
          resizeDefenseGridPreservingCoords(
            prev,
            nextBonuses.targetGridRows,
            nextBonuses.targetGridCols
          )
        );
      }
      setHasSavedCampaign(true);
      soundEngine.playCraftOrbStrike();
      const def = MAW_UPGRADE_SPECS[upgradeId];
      const rank = next.upgrades[upgradeId] ?? 1;
      return {
        ok: true,
        message: `${def.name} forged (Rank ${rank}/${def.maxRank}).`,
      };
    },
    [defenseGrid.cols, defenseGrid.rows, eternalLightProgress.highestDefeatedCrown, mawProgress]
  );

  const selectMawStartDepth = useCallback((depth: number) => {
    setMawProgress((prev) => {
      const options = getUnlockedStartDepthOptions(prev);
      const chosen = options.includes(depth) ? depth : options[options.length - 1] ?? 1;
      return { ...prev, selectedStartDepth: chosen };
    });
    setHasSavedCampaign(true);
  }, []);

  const selectMawTauntTier = useCallback((tier: 0 | 1 | 2 | 3) => {
    setMawProgress((prev) => {
      const maxTier = Math.min(3, prev.upgrades.maw_taunt_resonance ?? 0) as 0 | 1 | 2 | 3;
      const clamped = Math.max(0, Math.min(maxTier, tier)) as 0 | 1 | 2 | 3;
      return { ...prev, selectedTauntTier: clamped };
    });
    setHasSavedCampaign(true);
  }, []);

  const toggleMawCatalyst = useCallback((catalystId: MawCatalystId) => {
    setMawProgress((prev) => {
      const stock = prev.mawCatalysts[catalystId] ?? 0;
      const maxSlots = compileMawUpgrades(prev).maxCatalystSlots;
      if (prev.selectedMawCatalysts.includes(catalystId)) {
        return {
          ...prev,
          selectedMawCatalysts: prev.selectedMawCatalysts.filter((id) => id !== catalystId),
        };
      }
      if (stock <= 0) return prev;
      const nextSelected = [...prev.selectedMawCatalysts, catalystId];
      while (nextSelected.length > maxSlots) {
        nextSelected.shift();
      }
      return {
        ...prev,
        selectedMawCatalysts: nextSelected,
      };
    });
    setHasSavedCampaign(true);
  }, []);

  const consumeArmedMawCatalysts = useCallback((): MawCatalystId[] => {
    const maxSlots = compiledMawBonuses.maxCatalystSlots;
    const armed: MawCatalystId[] = [];
    for (const id of mawProgress.selectedMawCatalysts) {
      if (armed.length >= maxSlots) break;
      if ((mawProgress.mawCatalysts[id] ?? 0) > 0 && !armed.includes(id)) {
        armed.push(id);
      }
    }
    if (armed.length === 0) return [];
    setMawProgress((prev) => {
      const nextStock = { ...prev.mawCatalysts };
      for (const id of armed) {
        nextStock[id] = Math.max(0, (nextStock[id] ?? 0) - 1);
      }
      const nextSelected = prev.selectedMawCatalysts.filter((id) => (nextStock[id] ?? 0) > 0);
      return {
        ...prev,
        mawCatalysts: nextStock,
        selectedMawCatalysts: nextSelected,
      };
    });
    setHasSavedCampaign(true);
    return armed;
  }, [compiledMawBonuses.maxCatalystSlots, mawProgress.mawCatalysts, mawProgress.selectedMawCatalysts]);

  const consumeSolarSignet = useCallback((): boolean => {
    if (mawProgress.solarSignets < 1) return false;
    setMawProgress((prev) => ({
      ...prev,
      solarSignets: Math.max(0, prev.solarSignets - 1),
    }));
    setHasSavedCampaign(true);
    return true;
  }, [mawProgress.solarSignets]);

  const markMawUnlocksSeen = useCallback((ids: MawUpgradeId[]) => {
    if (ids.length === 0) return;
    setMawProgress((prev) => {
      const existing = new Set<MawUpgradeId>(prev.seenMawUnlockIds);
      let changed = false;
      for (const id of ids) {
        if (!existing.has(id)) {
          existing.add(id);
          changed = true;
        }
      }
      if (!changed) return prev;
      return {
        ...prev,
        seenMawUnlockIds: Array.from(existing),
      };
    });
    setHasSavedCampaign(true);
  }, []);

  const applyDevUnlockFinalMaw = useCallback(() => {
    const kit = buildDevBTierKitForDarkDepth(50);
    const clearedWithD50 = kit.clearedStageIds.includes('dark-50')
      ? kit.clearedStageIds
      : [...kit.clearedStageIds, 'dark-50'];
    const nextMaw: MawProgressState = {
      ...mawProgress,
      devUnlocked: true,
      abyssalShards: Math.max(mawProgress.abyssalShards, 5000),
      totalShardsEarned: Math.max(mawProgress.totalShardsEarned, 5000),
      solarSignets: Math.max(mawProgress.solarSignets, 2),
      totalSignetsEarned: Math.max(mawProgress.totalSignetsEarned, 2),
      mawCatalysts: {
        solar_prism: Math.max(mawProgress.mawCatalysts.solar_prism ?? 0, 2),
        seraphic_core: Math.max(mawProgress.mawCatalysts.seraphic_core ?? 0, 2),
        gilded_incense: Math.max(mawProgress.mawCatalysts.gilded_incense ?? 0, 2),
      },
    };
    const nextBonuses = compileMawUpgrades(nextMaw);
    const resizedGrid = resizeDefenseGridPreservingCoords(
      kit.defenseGrid,
      nextBonuses.targetGridRows,
      nextBonuses.targetGridCols
    );
    setStageLootLog([]);
    setHighestUnlockedAct(4);
    setClearedStageIds(clearedWithD50);
    setSelectedAct(4);
    setSelectedStageId('dark-50');
    setBrassScrip(Math.max(kit.startingBrassScrip, 2500));
    setWeapons(kit.weapons);
    setEquippedWeaponId(kit.equippedWeaponId);
    setOpenSlots(kit.openSlots);
    setWeaponLoadouts({});
    setCargo(kit.cargo);
    setDefenseGrid(resizedGrid);
    setCubeCargo(kit.cubeCargo);
    setEquippedRelics(kit.equippedRelics);
    setRelicCargo(kit.relicCargo);
    setMawProgress(nextMaw);
    setHasSavedCampaign(true);

    const nextWeapon =
      kit.weapons.find((w) => w.id === kit.equippedWeaponId) ?? kit.weapons[0];
    const nextCastPlan = compileCastPlan(nextWeapon, kit.openSlots, nextBonuses);
    const nextDefenseProfile = compileDefenseProfile(
      resizedGrid,
      kit.equippedRelics,
      nextBonuses
    );
    const nextRelicIds = new Set<RelicId>();
    for (const r of kit.equippedRelics) if (r) nextRelicIds.add(r.relicId);
    for (const r of kit.relicCargo) nextRelicIds.add(r.relicId);
    return {
      castPlan: nextCastPlan,
      defenseProfile: nextDefenseProfile,
      ownedRelicIds: Array.from(nextRelicIds),
    };
  }, [mawProgress]);

  // --- THE ETERNAL LIGHT & KEYSTONE RELIC AWAKENING / IMPRINT ACTIONS ---

  const selectEternalLightCrown = useCallback((crown: EternalLightCrown) => {
    setEternalLightProgress((prev) => {
      const clamped = clampEternalLightCrown(
        Math.min(prev.highestUnlockedCrown, crown)
      );
      if (prev.selectedCrown === clamped) return prev;
      return { ...prev, selectedCrown: clamped };
    });
    setHasSavedCampaign(true);
  }, []);

  const toggleRelicLock = useCallback((relicItemId: string) => {
    setEquippedRelics((prev) =>
      prev.map((r) => (r && r.id === relicItemId ? { ...r, locked: !r.locked } : r))
    );
    setRelicCargo((prev) =>
      prev.map((r) => (r.id === relicItemId ? { ...r, locked: !r.locked } : r))
    );
    setHasSavedCampaign(true);
  }, []);

  const salvageRelicForSeals = useCallback(
    (relicItemId: string): { ok: boolean; seals: number; message: string } => {
      const target = relicCargo.find((r) => r.id === relicItemId);
      if (!target) {
        return { ok: false, seals: 0, message: 'Unequip the Relic before salvaging.' };
      }
      if (target.locked) {
        return { ok: false, seals: 0, message: 'Relic is locked against salvage.' };
      }
      const seals = getRelicSalvageSeals(target);
      setRelicCargo((prev) => prev.filter((r) => r.id !== relicItemId));
      setEternalLightProgress((prev) => ({
        ...prev,
        solarSeals: prev.solarSeals + seals,
        totalSolarSealsEarned: prev.totalSolarSealsEarned + seals,
      }));
      setHasSavedCampaign(true);
      soundEngine.playCoinClink();
      return {
        ok: true,
        seals,
        message: `Salvaged ${target.name} for +${seals} Solar Seals.`,
      };
    },
    [relicCargo]
  );

  const awakenKeystoneRelic = useCallback(
    (relicItemId: string): { ok: boolean; message: string } => {
      const eqIdx = equippedRelics.findIndex((r) => r?.id === relicItemId);
      const target =
        eqIdx !== -1
          ? equippedRelics[eqIdx]
          : relicCargo.find((r) => r.id === relicItemId) ?? null;
      if (!target) {
        return { ok: false, message: 'Keystone Relic not found.' };
      }
      const rank = getRelicRank(target);
      const cost = getNextRelicAwakeningCost(rank);
      if (cost === null) {
        return { ok: false, message: `${target.name} is already Rank 5 (Solar Apex).` };
      }
      if (eternalLightProgress.solarSeals < cost) {
        return {
          ok: false,
          message: `Need ${cost} Solar Seals (have ${eternalLightProgress.solarSeals}).`,
        };
      }
      const upgraded = awakenRelicItem(target);
      if (eqIdx !== -1) {
        setEquippedRelics((prev) => {
          const next = prev.slice();
          next[eqIdx] = upgraded;
          return next;
        });
      } else {
        setRelicCargo((prev) =>
          prev.map((r) => (r.id === relicItemId ? upgraded : r))
        );
      }
      setEternalLightProgress((prev) => ({
        ...prev,
        solarSeals: Math.max(0, prev.solarSeals - cost),
      }));
      setHasSavedCampaign(true);
      soundEngine.playCraftOrbStrike();
      return {
        ok: true,
        message: `${upgraded.name} awakened to Rank ${upgraded.rank}!`,
      };
    },
    [equippedRelics, eternalLightProgress.solarSeals, relicCargo]
  );

  const etchKeystoneRelicImprints = useCallback(
    (
      relicItemId: string,
      lockedImprintId?: string | null
    ): { ok: boolean; message: string } => {
      const eqIdx = equippedRelics.findIndex((r) => r?.id === relicItemId);
      const target =
        eqIdx !== -1
          ? equippedRelics[eqIdx]
          : relicCargo.find((r) => r.id === relicItemId) ?? null;
      if (!target) {
        return { ok: false, message: 'Keystone Relic not found.' };
      }
      const rank = getRelicRank(target);
      const willLock =
        rank >= 4 &&
        Boolean(lockedImprintId) &&
        Boolean(target.imprints?.some((imp) => imp.id === lockedImprintId));
      const cost = willLock
        ? RELIC_IMPRINT_LOCKED_REROLL_COST
        : RELIC_IMPRINT_REROLL_COST;
      if (eternalLightProgress.solarSeals < cost) {
        return {
          ok: false,
          message: `Need ${cost} Solar Seals (have ${eternalLightProgress.solarSeals}).`,
        };
      }
      const { relic: etched } = etchRelicImprints(target, willLock ? lockedImprintId : null);
      if (eqIdx !== -1) {
        setEquippedRelics((prev) => {
          const next = prev.slice();
          next[eqIdx] = etched;
          return next;
        });
      } else {
        setRelicCargo((prev) =>
          prev.map((r) => (r.id === relicItemId ? etched : r))
        );
      }
      setEternalLightProgress((prev) => ({
        ...prev,
        solarSeals: Math.max(0, prev.solarSeals - cost),
      }));
      setHasSavedCampaign(true);
      soundEngine.playCraftOrbStrike();
      return {
        ok: true,
        message: `Etched fresh Celestial Imprints on ${etched.name}.`,
      };
    },
    [equippedRelics, eternalLightProgress.solarSeals, relicCargo]
  );

  const applyDevUnlockEternalLight = useCallback(() => {
    const kit = buildDevBTierKitForDarkDepth(50);
    const clearedWithD50 = kit.clearedStageIds.includes('dark-50')
      ? kit.clearedStageIds
      : [...kit.clearedStageIds, 'dark-50'];
    const nextMaw: MawProgressState = {
      ...mawProgress,
      devUnlocked: true,
      bestClearedDepth: Math.max(mawProgress.bestClearedDepth, 10),
      eternalLightBreached: true,
      abyssalShards: Math.max(mawProgress.abyssalShards, 6500),
      totalShardsEarned: Math.max(mawProgress.totalShardsEarned, 6500),
      solarSignets: Math.max(mawProgress.solarSignets, 3),
      totalSignetsEarned: Math.max(mawProgress.totalSignetsEarned, 3),
      mawCatalysts: {
        solar_prism: Math.max(mawProgress.mawCatalysts.solar_prism ?? 0, 2),
        seraphic_core: Math.max(mawProgress.mawCatalysts.seraphic_core ?? 0, 2),
        gilded_incense: Math.max(mawProgress.mawCatalysts.gilded_incense ?? 0, 2),
      },
      upgrades: {
        ...mawProgress.upgrades,
        bulkhead_3x4: Math.max(1, mawProgress.upgrades.bulkhead_3x4 ?? 0),
        celestial_compass: Math.max(1, mawProgress.upgrades.celestial_compass ?? 0),
      },
    };
    const nextBonuses = compileMawUpgrades(nextMaw);
    const resizedGrid = resizeDefenseGridPreservingCoords(
      kit.defenseGrid,
      nextBonuses.targetGridRows,
      nextBonuses.targetGridCols
    );
    const starterKeystone = createRelicItem('solar_astrolabe', { rank: 2, itemLevel: 95 });
    const spareKeystone = createRelicItem('cathedral_refractor', { rank: 1, itemLevel: 95 });
    const nextEquippedRelics: Array<DefensiveRelicItem | null> = [starterKeystone];
    const nextRelicCargo = [spareKeystone, ...relicCargo];

    const nextLight: EternalLightProgressState = {
      ...eternalLightProgress,
      devUnlocked: true,
      highestUnlockedCrown: Math.max(eternalLightProgress.highestUnlockedCrown, 3) as EternalLightCrown,
      selectedCrown: 1,
      solarSeals: Math.max(eternalLightProgress.solarSeals, 2500),
      totalSolarSealsEarned: Math.max(eternalLightProgress.totalSolarSealsEarned, 2500),
    };

    setStageLootLog([]);
    setHighestUnlockedAct(4);
    setClearedStageIds(clearedWithD50);
    setSelectedAct(4);
    setSelectedStageId(formatEternalLightStageId(1, 1));
    setBrassScrip(Math.max(kit.startingBrassScrip, 3000));
    setWeapons(kit.weapons);
    setEquippedWeaponId(kit.equippedWeaponId);
    setOpenSlots(kit.openSlots);
    setWeaponLoadouts({});
    setCargo(kit.cargo);
    setDefenseGrid(resizedGrid);
    setCubeCargo(kit.cubeCargo);
    setEquippedRelics(nextEquippedRelics);
    setRelicCargo(nextRelicCargo);
    setMawProgress(nextMaw);
    setEternalLightProgress(nextLight);
    setHasSavedCampaign(true);

    const nextWeapon =
      kit.weapons.find((w) => w.id === kit.equippedWeaponId) ?? kit.weapons[0];
    const nextDefenseProfile = compileDefenseProfile(
      resizedGrid,
      nextEquippedRelics,
      nextBonuses
    );
    const nextCastPlan = compileCastPlan(
      nextWeapon,
      kit.openSlots,
      nextBonuses,
      nextDefenseProfile
    );
    const nextRelicIds = new Set<RelicId>();
    for (const r of nextEquippedRelics) if (r) nextRelicIds.add(r.relicId);
    for (const r of nextRelicCargo) nextRelicIds.add(r.relicId);
    return {
      castPlan: nextCastPlan,
      defenseProfile: nextDefenseProfile,
      ownedRelicIds: Array.from(nextRelicIds),
    };
  }, [eternalLightProgress, mawProgress, relicCargo]);

  const grantDevAllRelicsAndSeals = useCallback(() => {
    const owned = new Set<RelicId>(ownedRelicIds);
    const toAdd: DefensiveRelicItem[] = [];
    for (const id of ALL_RELIC_IDS) {
      if (!owned.has(id)) {
        toAdd.push(createRelicItem(id, { rank: 1, itemLevel: 100 }));
      }
    }
    if (toAdd.length > 0) {
      setRelicCargo((prev) => [...toAdd, ...prev]);
    }
    setEternalLightProgress((prev) => ({
      ...prev,
      devUnlocked: true,
      highestUnlockedCrown: 5,
      solarSeals: prev.solarSeals + 4000,
      totalSolarSealsEarned: prev.totalSolarSealsEarned + 4000,
    }));
    setHasSavedCampaign(true);
    soundEngine.playLootPickup('mythic', true);
  }, [ownedRelicIds]);

  // --- WEAPON & ORDNANCE BENCH MUTATIONS ---

  const selectWeapon = useCallback(
    (nextWeaponId: string) => {
      if (nextWeaponId === equippedWeapon.id) return;
      const target = weapons.find((w) => w.id === nextWeaponId);
      if (!target) return;

      // Snapshot the outgoing weapon's open-slot layout so switching back restores it cleanly
      const outgoingSnapshot: Record<number, string> = {};
      for (let i = 0; i < equippedWeapon.totalSlots; i += 1) {
        if (!equippedWeapon.lockedSlots[i] && openSlots[i]) {
          outgoingSnapshot[i] = openSlots[i]!.id;
        }
      }

      const resolved = resolveWeaponOpenSlots(
        equippedWeapon,
        openSlots,
        cargo,
        target,
        weaponLoadouts[target.id]
      );

      setWeaponLoadouts((prev) => {
        const next = { ...prev };
        if (Object.keys(outgoingSnapshot).length > 0) {
          next[equippedWeapon.id] = outgoingSnapshot;
        } else {
          delete next[equippedWeapon.id];
        }
        return next;
      });
      setEquippedWeaponId(target.id);
      setOpenSlots(resolved.nextOpen);
      setCargo(resolved.nextCargo);
      setHasSavedCampaign(true);
    },
    [cargo, equippedWeapon, openSlots, weaponLoadouts, weapons]
  );

  const assignSlot = useCallback(
    (slotIndex: number, moduleId: string) => {
      if (equippedWeapon.lockedSlots[slotIndex]) return;
      const incoming = cargo.find((m) => m.id === moduleId);
      if (!incoming) return;

      // Unique-Per-Mythic: cannot stack two copies of the same Mythic module on one weapon.
      let displacedDuplicateOpenIdx: number | null = null;
      let displacedDuplicateMod: ModuleItem | null = null;
      if (incoming.mythicAspectId) {
        for (let i = 0; i < equippedWeapon.totalSlots; i += 1) {
          if (i === slotIndex) continue;
          const lockedMod = equippedWeapon.lockedSlots[i];
          if (lockedMod?.mythicAspectId === incoming.mythicAspectId) {
            // Same Mythic already riveted into a locked slot — cannot slot a duplicate
            return;
          }
          const openMod = openSlots[i];
          if (openMod?.mythicAspectId === incoming.mythicAspectId) {
            displacedDuplicateOpenIdx = i;
            displacedDuplicateMod = openMod;
          }
        }
      }

      const displaced = openSlots[slotIndex] ?? null;

      setOpenSlots((prev) => {
        const next = { ...prev, [slotIndex]: incoming };
        if (displacedDuplicateOpenIdx !== null) {
          next[displacedDuplicateOpenIdx] = null;
        }
        return next;
      });
      setCargo((prev) => {
        const withoutIncoming = prev.filter((m) => m.id !== moduleId);
        const returned: ModuleItem[] = [];
        if (displaced) returned.push(displaced);
        if (displacedDuplicateMod && displacedDuplicateMod.id !== displaced?.id) {
          returned.push(displacedDuplicateMod);
        }
        return returned.length > 0 ? [...returned, ...withoutIncoming] : withoutIncoming;
      });
      setHasSavedCampaign(true);
    },
    [cargo, equippedWeapon.lockedSlots, equippedWeapon.totalSlots, openSlots]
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
    (moduleId: string): boolean => {
      for (let i = 0; i < equippedWeapon.totalSlots; i += 1) {
        if (!equippedWeapon.lockedSlots[i] && !openSlots[i]) {
          assignSlot(i, moduleId);
          return true;
        }
      }
      // If all slots are full and quick-equipping a trigger (e.g. On Hit replacing On Kill),
      // swap cleanly into an existing open trigger slot.
      const incoming = cargo.find((m) => m.id === moduleId);
      if (incoming?.kind === 'trigger') {
        let fallbackTriggerIdx: number | null = null;
        for (let i = 0; i < equippedWeapon.totalSlots; i += 1) {
          if (equippedWeapon.lockedSlots[i]) continue;
          const slotted = openSlots[i];
          if (slotted?.archetypeId === 'on_kill_trigger') {
            assignSlot(i, moduleId);
            return true;
          }
          if (fallbackTriggerIdx === null && slotted?.kind === 'trigger') {
            fallbackTriggerIdx = i;
          }
        }
        if (fallbackTriggerIdx !== null) {
          assignSlot(fallbackTriggerIdx, moduleId);
          return true;
        }
      }
      return false;
    },
    [assignSlot, cargo, equippedWeapon.lockedSlots, equippedWeapon.totalSlots, openSlots]
  );

  // --- BRASS SCRIP SALVAGE & BAZAAR ECONOMY ACTIONS ---

  const addBrassScrip = useCallback((amount: number) => {
    const safe = Math.max(0, Math.floor(amount));
    if (safe <= 0) return;
    setBrassScrip((prev) => prev + safe);
    setHasSavedCampaign(true);
  }, []);

  const spendBrassScrip = useCallback(
    (amount: number): boolean => {
      const safe = Math.max(0, Math.floor(amount));
      if (safe <= 0) return true;
      if (brassScrip < safe) return false;
      setBrassScrip((prev) => Math.max(0, prev - safe));
      setHasSavedCampaign(true);
      return true;
    },
    [brassScrip]
  );

  const recordBaronSeenInAct = useCallback((actNumber: number) => {
    const act = Math.max(1, Math.floor(actNumber));
    setBaronSeenInActs((prev) => (prev.includes(act) ? prev : [...prev, act]));
    setBaronDryStagesInAct((prev) => ({ ...prev, [act]: 0 }));
    setHasSavedCampaign(true);
  }, []);

  const recordStageCompletedBaronPity = useCallback(
    (actNumber: number, sawBaronThisStage: boolean) => {
      const act = Math.max(1, Math.floor(actNumber));
      if (act <= 1) return;
      if (sawBaronThisStage) {
        recordBaronSeenInAct(act);
        return;
      }
      setBaronDryStagesInAct((prev) => ({
        ...prev,
        [act]: (prev[act] ?? 0) + 1,
      }));
      setHasSavedCampaign(true);
    },
    [recordBaronSeenInAct]
  );

  const addPurchasedBazaarOffer = useCallback((offer: BazaarOffer) => {
    if (offer.weapon) {
      setWeapons((prev) => [offer.weapon!, ...prev]);
    } else if (offer.module) {
      setCargo((prev) => [offer.module!, ...prev]);
    } else if (offer.cube) {
      setCubeCargo((prev) => [offer.cube!, ...prev]);
    }
    setHasSavedCampaign(true);
  }, []);

  const toggleWeaponLock = useCallback((weaponId: string) => {
    setWeapons((prev) =>
      prev.map((w) => (w.id === weaponId ? { ...w, locked: !w.locked } : w))
    );
    setHasSavedCampaign(true);
  }, []);

  const toggleModuleLock = useCallback((moduleId: string) => {
    setCargo((prev) =>
      prev.map((m) => (m.id === moduleId ? { ...m, locked: !m.locked } : m))
    );
    setHasSavedCampaign(true);
  }, []);

  const toggleCubeLock = useCallback((cubeId: string) => {
    setCubeCargo((prev) =>
      prev.map((c) => (c.id === cubeId ? { ...c, locked: !c.locked } : c))
    );
    setHasSavedCampaign(true);
  }, []);

  const scrapWeapon = useCallback(
    (weaponId: string): number => {
      if (weaponId === equippedWeapon.id || weapons.length <= 1) return 0;
      const target = weapons.find((w) => w.id === weaponId);
      if (!target || target.locked) return 0;
      const value = getWeaponSalvageValue(target);
      setWeapons((prev) => prev.filter((w) => w.id !== weaponId));
      setWeaponLoadouts((prev) => {
        if (!(weaponId in prev)) return prev;
        const next = { ...prev };
        delete next[weaponId];
        return next;
      });
      setBrassScrip((prev) => prev + value);
      setHasSavedCampaign(true);
      soundEngine.playCoinClink();
      return value;
    },
    [equippedWeapon.id, weapons]
  );

  const scrapModule = useCallback(
    (moduleId: string): number => {
      const target = cargo.find((m) => m.id === moduleId);
      if (!target || target.locked) return 0;
      const value = getModuleSalvageValue(target);
      setCargo((prev) => prev.filter((m) => m.id !== moduleId));
      setBrassScrip((prev) => prev + value);
      setHasSavedCampaign(true);
      soundEngine.playCoinClink();
      return value;
    },
    [cargo]
  );

  const scrapCube = useCallback(
    (cubeId: string): number => {
      const target = cubeCargo.find((c) => c.id === cubeId);
      if (!target || target.locked) return 0;
      const value = getCubeSalvageValue(target);
      setCubeCargo((prev) => prev.filter((c) => c.id !== cubeId));
      setBrassScrip((prev) => prev + value);
      setHasSavedCampaign(true);
      soundEngine.playCoinClink();
      return value;
    },
    [cubeCargo]
  );

  const bulkScrapSpare = useCallback(
    (
      scope: SalvageScope,
      filter: BulkSalvageFilter
    ): { count: number; scrip: number } => {
      const selection = selectBulkSalvageItems({
        scope,
        filter,
        weapons,
        equippedWeaponId: equippedWeapon.id,
        modules: cargo,
        cubes: cubeCargo,
      });

      if (selection.weaponIds.length > 0) {
        const ids = new Set(selection.weaponIds);
        setWeapons((prev) => prev.filter((w) => !ids.has(w.id)));
        setWeaponLoadouts((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const id of ids) {
            if (id in next) {
              delete next[id];
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }

      if (selection.moduleIds.length > 0) {
        const ids = new Set(selection.moduleIds);
        setCargo((prev) => prev.filter((m) => !ids.has(m.id)));
      }

      if (selection.cubeIds.length > 0) {
        const ids = new Set(selection.cubeIds);
        setCubeCargo((prev) => prev.filter((c) => !ids.has(c.id)));
      }

      if (selection.count > 0 && selection.scrip > 0) {
        setBrassScrip((prev) => prev + selection.scrip);
        setHasSavedCampaign(true);
        soundEngine.playCoinClink();
      }
      return { count: selection.count, scrip: selection.scrip };
    },
    [cargo, cubeCargo, equippedWeapon.id, weapons]
  );

  // --- DEFENSE BAY MUTATIONS (POWER CUBE GRID & 3 LEGENDARY RELIC SLOTS) ---

  const assignCubeCell = useCallback(
    (cellIndex: number, cubeId: string) => {
      if (cellIndex < 0 || cellIndex >= defenseGrid.cells.length) return;
      const incoming = cubeCargo.find((c) => c.id === cubeId);
      if (!incoming) return;

      // Limit 1 active Prism Conduit in Defense Bay: relocating replaces any existing Prism Conduit cleanly
      let displacedDuplicateIdx = -1;
      let displacedDuplicateCube: PowerCubeItem | null = null;
      if (incoming.mythicAspectId === 'prism_conduit') {
        displacedDuplicateIdx = defenseGrid.cells.findIndex(
          (c, idx) => idx !== cellIndex && c?.mythicAspectId === 'prism_conduit'
        );
        if (displacedDuplicateIdx !== -1) {
          displacedDuplicateCube = defenseGrid.cells[displacedDuplicateIdx];
        }
      }

      const displaced = defenseGrid.cells[cellIndex];
      setDefenseGrid((prev) => {
        const nextCells = prev.cells.slice();
        if (displacedDuplicateIdx !== -1) {
          nextCells[displacedDuplicateIdx] = null;
        }
        nextCells[cellIndex] = incoming;
        return { ...prev, cells: nextCells };
      });
      setCubeCargo((prev) => {
        const withoutIncoming = prev.filter((c) => c.id !== cubeId);
        const returned: PowerCubeItem[] = [];
        if (displaced) returned.push(displaced);
        if (displacedDuplicateCube && displacedDuplicateCube.id !== displaced?.id) {
          returned.push(displacedDuplicateCube);
        }
        return returned.length > 0 ? [...returned, ...withoutIncoming] : withoutIncoming;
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
      // Single Keystone slot: clicking a vaulted relic equips or swaps directly into Slot 0
      assignRelicSlot(0, relicItemId);
    },
    [assignRelicSlot]
  );

  // --- BOUNTY CONTRACTS, ESCROW COMMIT & CRAFT ORB FORGING ---

  const stampNewBounty = useCallback(
    (options?: {
      forcedVariant?: BountyVariant;
      forcedStageId?: string;
      source?: BountyContract['source'];
      allowReplaceWhenForced?: boolean;
    }): BountyContract | null => {
      const maxBounties = getMaxActiveBounties(compiledMawBonuses);
      const created = createBountyContract(clearedStageIds, activeBounties, {
        ...options,
        maxActiveBounties: maxBounties,
      });
      if (!created) return null;
      setActiveBounties((prev) => {
        const withoutSameStage = prev.filter((b) => b.stageId !== created.stageId);
        const trimmed =
          withoutSameStage.length >= maxBounties
            ? withoutSameStage.slice(1)
            : withoutSameStage;
        return [...trimmed, created];
      });
      setHasSavedCampaign(true);
      return created;
    },
    [activeBounties, clearedStageIds, compiledMawBonuses]
  );

  /** Free starter warrant (after Act 4): now a Sealed Writ on the Warrant Board. */
  const grantFreeStarterBounty = useCallback((): boolean => {
    if (freeBountyGranted || !clearedStageIds.includes('act4-4')) {
      return false;
    }
    setFreeBountyGranted(true);
    const res = grantSealedWrits(warrantBoardRef.current, 1);
    commitWarrantBoard(res.board);
    return res.granted > 0;
  }, [clearedStageIds, commitWarrantBoard, freeBountyGranted]);

  const consumeBountyContract = useCallback((contractId: string) => {
    setActiveBounties((prev) => prev.filter((b) => b.id !== contractId));
    setHasSavedCampaign(true);
  }, []);

  const recordBountyFailedAttempt = useCallback(
    (contractId: string): { preserved: boolean; attemptsRemaining: number } => {
      const maxAttempts = getBountyMaxAttempts(compiledMawBonuses);
      const target = activeBounties.find((b) => b.id === contractId);
      // Authored Case File steps ignore the attempt limit (D5.3): story is never lost to one run.
      const resolved = target
        ? resolveFailedBountyAttempt(target, maxAttempts)
        : { preserved: false, attemptsRemaining: 0, nextFailed: 1 };
      const { preserved, attemptsRemaining, nextFailed } = resolved;

      setActiveBounties((prev) => {
        if (!preserved) {
          return prev.filter((b) => b.id !== contractId);
        }
        return prev.map((b) =>
          b.id === contractId ? { ...b, failedAttempts: nextFailed } : b
        );
      });
      setHasSavedCampaign(true);
      return { preserved, attemptsRemaining };
    },
    [activeBounties, compiledMawBonuses]
  );

  // --- WARRANT BOARD (BOUNTY_FORGE_WORKSHOP.md §4) ---

  const warrantFrontierLevel = useMemo(
    () => getWarrantFrontierLevel(getHighestUnlockedDarkStage(clearedStageIds)),
    [clearedStageIds]
  );

  /**
   * Grants Sealed Writs (warrant drops, Bazaar purchases, the free first warrant).
   * Writs past the 5-writ cap convert to Scrip; the caller toasts `overflowScrip`.
   */
  const grantWarrantWrits = useCallback(
    (
      count: number,
      source: 'warrant_drop' | 'bazaar_purchase' | 'dev',
      pillar: BountyPillar = 'dark'
    ): { granted: number; overflowScrip: number } => {
      const res = grantSealedWrits(warrantBoardRef.current, count);
      commitWarrantBoard(res.board);
      const overflowScrip = res.overflow * getWritOverflowScrip(warrantFrontierLevel);
      if (overflowScrip > 0) setBrassScrip((prev) => prev + overflowScrip);
      trackWarrantEvent('writ_granted', { source, pillar, granted: res.granted, overflow: res.overflow });
      return { granted: res.granted, overflowScrip };
    },
    [commitWarrantBoard, warrantFrontierLevel]
  );

  /**
   * Phase 4 (§8.1): end-of-run writ roll for one cleared Endless Dark stage, Maw depth or
   * Spire stage, with the pity counter shared across pillars. Grants through
   * `grantWarrantWrits` (5-cap, overflow → Scrip).
   */
  const rollStageWarrant = useCallback(
    (stage: StageConfig): { eligible: boolean; granted: boolean; overflowScrip: number } => {
      const roll = rollStageWarrantPure(stage, stagesSinceWarrantRef.current);
      if (!roll.eligible) return { eligible: false, granted: false, overflowScrip: 0 };
      stagesSinceWarrantRef.current = roll.nextStagesSinceWarrant;
      setStagesSinceWarrant(roll.nextStagesSinceWarrant);
      setHasSavedCampaign(true);
      if (!roll.granted) return { eligible: true, granted: false, overflowScrip: 0 };
      const res = grantWarrantWrits(1, 'warrant_drop', getStagePillar(stage));
      return { eligible: true, granted: true, overflowScrip: res.overflowScrip };
    },
    [grantWarrantWrits]
  );

  /** Phase 4: an endgame contract strongbox may pay above the pillar's own loot iLvl. */
  const recordBountyStrongboxIlvl = useCallback(
    (itemLevel: number) => {
      const lv = Math.max(0, Math.min(140, Math.floor(itemLevel)));
      setForgeProgress((prev) =>
        lv > (prev.bountyStrongboxIlvlReached ?? 0) ? { ...prev, bountyStrongboxIlvlReached: lv } : prev
      );
      setHasSavedCampaign(true);
    },
    [setForgeProgress]
  );

  /** Endgame contract pools (§8.2) for the writ roller. */
  const pillarStageIds = useMemo(() => {
    const pools = buildBountyStagePools({
      clearedStageIds,
      mawProgress,
      lightProgress: eternalLightUnlocked ? eternalLightProgress : null,
    });
    return { maw: pools.maw, light: pools.light };
  }, [clearedStageIds, eternalLightProgress, eternalLightUnlocked, mawProgress]);

  // --- CASE FILES (Phase 5, §5): posting is derived from progress + context ---
  const caseContext = useMemo<CaseContext>(
    () => ({ clearedStageIds, activeBounties, mawBestClearedDepth: mawProgress.bestClearedDepth }),
    [activeBounties, clearedStageIds, mawProgress.bestClearedDepth]
  );
  const caseFileViews = useMemo(() => getCaseFileViews(warrantBoard, caseContext), [caseContext, warrantBoard]);
  const pendingCaseFactionIds = useMemo(
    () => getPendingCaseFactionIds(warrantBoard, caseContext),
    [caseContext, warrantBoard]
  );


  /**
   * Schematic advertising inputs for a writ roll: ownership plus every schematic already promised
   * by an active contract or another pending writ (so one schematic is never advertised twice).
   */
  const getWritSchematicParams = useCallback(
    (skipWritId?: string) => {
      const exclude = new Set<string>();
      for (const c of activeBounties) if (c.advertisedSchematic) exclude.add(c.advertisedSchematic);
      for (const w of warrantBoardRef.current.pendingWrits) {
        if (w.id === skipWritId) continue;
        for (const o of w.offers) if (o.advertisedSchematic) exclude.add(o.advertisedSchematic);
      }
      return { progress: schematicsRef.current, exclude: Array.from(exclude) };
    },
    [activeBounties]
  );

  const unsealSealedWrit = useCallback((): {
    ok: boolean;
    message?: string;
    rookTip?: { factionId: FactionId; markName?: string };
  } => {
    const res = unsealWrit(warrantBoardRef.current, {
      clearedStageIds,
      activeBounties,
      pillarStageIds,
      excludeFactionIds: pendingCaseFactionIds,
      schematics: getWritSchematicParams(),
    });
    if (!res.ok) {
      return {
        ok: false,
        message:
          res.reason === 'no_eligible_stages'
            ? 'No open stages to post a contract on.'
            : 'No Sealed Writs to open.',
      };
    }
    commitWarrantBoard(res.board);
    soundEngine.playWarrantStamp();
    trackWarrantEvent('writ_unsealed', {
      factions: res.writ.offers.map((o) => o.factionId ?? 'post'),
      pillars: res.writ.offers.map((o) => getBountyPillarForStageId(o.stageId)),
      contested: res.contested,
      offers: res.writ.offers.length,
      rookTip: Boolean(res.rookTip),
    });
    return { ok: true, rookTip: res.rookTip };
  }, [activeBounties, clearedStageIds, commitWarrantBoard, getWritSchematicParams, pendingCaseFactionIds, pillarStageIds]);

  const acceptWarrantOffer = useCallback(
    (
      writId: string,
      offerId: string,
      chosenFactionId?: FactionId
    ): { ok: boolean; message?: string; contract?: BountyContract } => {
      const res = acceptOffer(warrantBoardRef.current, {
        writId,
        offerId,
        activeBounties,
        maxActiveBounties: getMaxActiveBounties(compiledMawBonuses),
        chosenFactionId,
      });
      if (!res.ok) {
        return {
          ok: false,
          message:
            res.reason === 'board_full'
              ? BOARD_FULL_MESSAGE
              : res.reason === 'stage_taken'
                ? 'That stage already carries a warrant.'
                : 'That offer is no longer on the board.',
        };
      }
      commitWarrantBoard(res.board);
      setActiveBounties((prev) => [...prev, res.contract]);
      soundEngine.playWarrantStamp();
      trackWarrantEvent('contract_accepted', {
        faction: res.contract.factionId ?? 'post',
        pillar: getBountyPillarForStageId(res.contract.stageId),
        variant: res.contract.variant,
        mutator: res.contract.mutatorId,
        tools: res.contract.advertisedTools ?? [],
        contestedSide: res.slightedFactionId ? res.contract.factionId ?? 'post' : null,
      });
      return { ok: true, contract: res.contract };
    },
    [activeBounties, commitWarrantBoard, compiledMawBonuses]
  );

  /** Burns an active contract for 25% of a writ's Bazaar price (§4.1). */
  const burnBountyContract = useCallback(
    (contractId: string): { ok: boolean; refund: number } => {
      const target = activeBounties.find((b) => b.id === contractId);
      if (!target) return { ok: false, refund: 0 };
      // Case File steps were posted free, so setting one aside refunds nothing (it re-posts).
      const refund = target.caseStepId ? 0 : getBurnRefund(warrantFrontierLevel, compiledMawBonuses);
      setActiveBounties((prev) => prev.filter((b) => b.id !== contractId));
      setBrassScrip((prev) => prev + refund);
      setHasSavedCampaign(true);
      soundEngine.playCoinClink();
      trackWarrantEvent('contract_burned', {
        faction: target.factionId ?? 'post',
        pillar: getBountyPillarForStageId(target.stageId),
        variant: target.variant,
        refund,
      });
      return { ok: true, refund };
    },
    [activeBounties, compiledMawBonuses, warrantFrontierLevel]
  );

  /** Post R3 Re-route: re-roll a pending writ's offers once (Scrip × level scale). */
  const rerouteWarrantWrit = useCallback(
    (writId: string): { ok: boolean; message?: string } => {
      const cost = getRerouteCost(warrantFrontierLevel);
      if (brassScrip < cost) return { ok: false, message: 'Not enough Brass Scrip.' };
      const res = rerouteWrit(warrantBoardRef.current, writId, {
        clearedStageIds,
        activeBounties,
        pillarStageIds,
        excludeFactionIds: pendingCaseFactionIds,
        schematics: getWritSchematicParams(writId),
      });
      if (!res.ok) {
        return {
          ok: false,
          message: res.reason === 'already_rerouted' ? 'Already re-routed once.' : 'Re-route unavailable.',
        };
      }
      setBrassScrip((prev) => Math.max(0, prev - cost));
      commitWarrantBoard(res.board);
      soundEngine.playCoinClink();
      return { ok: true };
    },
    [activeBounties, brassScrip, clearedStageIds, commitWarrantBoard, getWritSchematicParams, pendingCaseFactionIds, pillarStageIds, warrantFrontierLevel]
  );

  /** Treasury R3 Requisition: spend the slip from the last Endless Dark Bazaar visit. */
  const buyRequisition = useCallback((): { ok: boolean; message?: string } => {
    const slip = warrantBoardRef.current.requisition;
    if (!slip) return { ok: false, message: 'No requisition slip waiting.' };
    if (brassScrip < slip.price) return { ok: false, message: 'Not enough Brass Scrip.' };
    setBrassScrip((prev) => Math.max(0, prev - slip.price));
    const next = { ...warrantBoardRef.current };
    delete next.requisition;
    commitWarrantBoard(next);
    setCraftOrbs((prev) => ({ ...prev, upgrade_mod: Math.min(999, (prev.upgrade_mod ?? 0) + 1) }));
    setForgeUnlocked(true);
    soundEngine.playCoinClink();
    return { ok: true };
  }, [brassScrip, commitWarrantBoard]);

  /** An Endless Dark Bazaar visit posts a fresh Requisition slip (Treasury R3+). */
  const postRequisitionSlip = useCallback(
    (areaLevel: number) => {
      const next = offerRequisitionSlip(warrantBoardRef.current, areaLevel);
      if (next !== warrantBoardRef.current) commitWarrantBoard(next);
    },
    [commitWarrantBoard]
  );

  /**
   * Applies a served contract's result (Standing, rank-ups, Indemnity) and returns the
   * outcome for the debrief. Synchronous so the engine can fold it into the run summary.
   */
  const recordWarrantContractResult = useCallback(
    (params: {
      contract: BountyContract;
      cleared: boolean;
      heistDoubled?: boolean;
      toolsGranted?: CraftOrbId[];
    }): ContractResultOutcome & { rankUpLine?: string } => {
      const outcome = applyContractResult(warrantBoardRef.current, params);
      commitWarrantBoard(outcome.board);
      const rankUpLine =
        outcome.rankAfter > outcome.rankBefore
          ? getFactionRankUpLine(outcome.factionId, outcome.rankAfter)
          : undefined;
      trackWarrantEvent('contract_result', {
        faction: outcome.factionId,
        pillar: getBountyPillarForStageId(params.contract.stageId),
        variant: params.contract.variant,
        result: params.cleared ? 'clear' : 'fail',
        standingAfter: outcome.standingAfter,
        tools: params.toolsGranted ?? [],
      });
      if (outcome.rankAfter > outcome.rankBefore) {
        trackWarrantEvent('rank_up', { faction: outcome.factionId, rank: outcome.rankAfter });
      }
      return { ...outcome, rankUpLine };
    },
    [commitWarrantBoard]
  );

  const recordWarrantRivalEvent = useCallback(
    (event: 'arrival' | 'snatched' | 'defeated' | 'escaped', stolenCount: number) => {
      const next = recordRivalEvent(warrantBoardRef.current, event, stolenCount);
      if (next !== warrantBoardRef.current) commitWarrantBoard(next);
    },
    [commitWarrantBoard]
  );

  const devAddStandingToAll = useCallback(
    (amount = 20) => {
      commitWarrantBoard(addStandingToAll(warrantBoardRef.current, amount));
    },
    [commitWarrantBoard]
  );

  /** Dev: a pending writ whose offers are all of one contract type (or a plain Sealed Writ). */
  const devGrantWarrantWrit = useCallback(
    (variant?: BountyVariant, clearedOverride?: string[]): boolean => {
      if (!variant) {
        return grantWarrantWrits(1, 'dev').granted > 0;
      }
      const rolled = rollWritOffers(warrantBoardRef.current, {
        clearedStageIds: clearedOverride ?? clearedStageIds,
        activeBounties,
        forcedVariant: variant,
        pillarStageIds,
        excludeFactionIds: pendingCaseFactionIds,
      });
      if (rolled.offers.length === 0) return false;
      commitWarrantBoard(addPendingWrit(warrantBoardRef.current, rolled.offers));
      return true;
    },
    [activeBounties, clearedStageIds, commitWarrantBoard, grantWarrantWrits, pendingCaseFactionIds, pillarStageIds]
  );

  /**
   * Dev: make the Warrant Board usable on a fresh save without a dev jump (which would reset
   * Brass Scrip and the kit). Marks Stage 1-1 cleared so a writ has a stage to post on.
   */
  const devEnsureWarrantBoardUsable = useCallback((): string[] => {
    if (clearedStageIds.length > 0) return clearedStageIds;
    setClearedStageIds(['act1-1']);
    setHasSavedCampaign(true);
    return ['act1-1'];
  }, [clearedStageIds, setClearedStageIds]);

  const addCraftOrb = useCallback((orbId: CraftOrbId, count = 1) => {
    const safe = Math.max(1, Math.floor(count));
    setCraftOrbs((prev) => ({
      ...prev,
      [orbId]: Math.min(999, (prev[orbId] ?? 0) + safe),
    }));
    setForgeUnlocked(true);
    setHasSavedCampaign(true);
  }, []);

  const grantTestCraftOrbs = useCallback(() => {
    setCraftOrbs((prev) => {
      const next = { ...prev };
      for (const id of ALL_CRAFT_ORB_IDS) {
        next[id] = Math.min(999, (next[id] ?? 0) + 2);
      }
      return next;
    });
    setForgeUnlocked(true);
    setHasSavedCampaign(true);
  }, []);

  /** Dev: Sky Warden targets + same-kind donors + higher-iLvl donors, tools and Scrip (Forge v2 testing). */
  const grantDevForgeKit = useCallback(() => {
    const lvl = 90;
    const modules = [
      createModuleItem('heavy_brass', 'warden', true, lvl),
      createModuleItem('heavy_brass', 'warden', true, lvl + 4),
      createModuleItem('twin_barrel', 'ace', true, lvl - 6),
      createModuleItem('deadeye_lens', 'brass', true, lvl - 10),
    ];
    const cubes = [
      createPowerCubeItem('armor', 'warden', { allowAffix: true, itemLevel: lvl }),
      createPowerCubeItem('armor', 'ace', { allowAffix: true, itemLevel: lvl + 4 }),
      createPowerCubeItem('shield', 'brass', { allowAffix: true, itemLevel: lvl - 8 }),
    ];
    const weapon = createWeaponItem('valkyrie_seeker', 'warden', { itemLevel: lvl + 5 });
    setCargo((prev) => [...modules, ...prev]);
    setCubeCargo((prev) => [...cubes, ...prev]);
    setWeapons((prev) => [weapon, ...prev]);
    setCraftOrbs((prev) => {
      const next = { ...prev };
      for (const id of ALL_CRAFT_ORB_IDS) next[id] = Math.min(999, (next[id] ?? 0) + 4);
      return next;
    });
    setBrassScrip((prev) => prev + 5_000_000);
    setForgeUnlocked(true);
    setHasSavedCampaign(true);
  }, []);

  const grantMythicPrototypeKit = useCallback(() => {
    const targetLevel = Math.max(105, equippedWeapon.itemLevel);
    const mythicMods = ALL_MYTHIC_MODULE_ASPECT_IDS.map((aspectId) =>
      createMythicModuleItem(aspectId, targetLevel)
    );
    const prismCube = createPrismConduitCube(targetLevel);
    const mythicWeapons = ALL_MYTHIC_WEAPON_ASPECT_IDS.map((aspectId) =>
      createMythicWeaponItem(aspectId, Math.min(90, targetLevel))
    );
    setCargo((prev) => [...mythicMods, ...prev]);
    setCubeCargo((prev) => [prismCube, ...prev]);
    setWeapons((prev) => [...mythicWeapons, ...prev]);
    setHasSavedCampaign(true);
    soundEngine.playLootPickup('mythic', true);
  }, [equippedWeapon.itemLevel]);

  const markFirstBountyOrbAwarded = useCallback(() => {
    setFirstBountyOrbAwarded(true);
    setHasSavedCampaign(true);
  }, []);

  const markFreeBountyGranted = useCallback(() => {
    setFreeBountyGranted(true);
    setHasSavedCampaign(true);
  }, []);

  // Shared writ pity (§8.1) read synchronously: a Maw run rolls several depths in a row.
  const stagesSinceWarrantRef = useRef(stagesSinceWarrant ?? 0);
  stagesSinceWarrantRef.current = stagesSinceWarrant ?? 0;

  const commitBountyEscrow = useCallback(
    (items: CollectedLootPayload[], orbs: CraftOrbId[], scrip: number) => {
      const addedWeapons: WeaponItem[] = [];
      const addedModules: ModuleItem[] = [];
      const addedCubes: PowerCubeItem[] = [];
      const addedRelics: DefensiveRelicItem[] = [];
      const orbCounts: Partial<Record<CraftOrbId, number>> = {};

      for (const payload of items) {
        if (payload.kind === 'weapon') addedWeapons.push(payload.weapon);
        else if (payload.kind === 'module') addedModules.push(payload.module);
        else if (payload.kind === 'cube') addedCubes.push(payload.cube);
        else if (payload.kind === 'relic') addedRelics.push(payload.relic);
        else if (payload.kind === 'orb') {
          orbCounts[payload.craftOrbId] = (orbCounts[payload.craftOrbId] ?? 0) + 1;
        }
      }
      for (const orbId of orbs) {
        orbCounts[orbId] = (orbCounts[orbId] ?? 0) + 1;
      }

      if (addedWeapons.length > 0) setWeapons((prev) => [...addedWeapons, ...prev]);
      if (addedModules.length > 0) setCargo((prev) => [...addedModules, ...prev]);
      if (addedCubes.length > 0) setCubeCargo((prev) => [...addedCubes, ...prev]);
      if (addedRelics.length > 0) setRelicCargo((prev) => [...addedRelics, ...prev]);
      if (Object.keys(orbCounts).length > 0) {
        setCraftOrbs((prev) => {
          const next = { ...prev };
          for (const [k, delta] of Object.entries(orbCounts) as Array<[CraftOrbId, number]>) {
            next[k] = Math.min(999, (next[k] ?? 0) + delta);
          }
          return next;
        });
        setForgeUnlocked(true);
      }
      if (scrip > 0) {
        setBrassScrip((prev) => prev + Math.floor(scrip));
      }
      setHasSavedCampaign(true);
    },
    []
  );

  const markCampaignSaved = useCallback(() => setHasSavedCampaign(true), []);

  // ==================== ENDLESS DARK SCHEMATICS (decision record 0012) ====================
  const commitSchematics = useCallback(
    (next: SchematicProgress) => {
      schematicsRef.current = next;
      setSchematics(next);
      setHasSavedCampaign(true);
    },
    [setSchematics]
  );

  /**
   * Item level for the module copy that comes with a schematic: the pilot's frontier (deepest
   * cleared Endless Dark depth, or a deeper endgame stage) or the equipped weapon's level,
   * whichever is higher, so the copy is usable at once and never Calibration-Lagged.
   */
  const getSchematicGrantLevel = useCallback((): number => {
    let frontier = ENDLESS_DARK_LEVEL_FLOOR;
    for (const id of clearedStageIds) {
      const m = /^dark-(\d+)$/.exec(id);
      if (m) frontier = Math.max(frontier, getDarkDepthAreaLevel(parseInt(m[1], 10)));
    }
    frontier = Math.max(frontier, equippedWeaponRef.current?.itemLevel ?? 1);
    return Math.max(1, Math.min(140, Math.floor(frontier)));
  }, [clearedStageIds]);

  const grantSchematicModuleCopy = useCallback(
    (schematicId: string) => {
      const def = getSchematicById(schematicId);
      if (!def) return;
      const copy = createModuleItem(def.archetypeId, SCHEMATIC_GRANT_RARITY, true, getSchematicGrantLevel());
      setCargo((prev) => [copy, ...prev]);
    },
    [getSchematicGrantLevel, setCargo]
  );

  const buySchematic = useCallback(
    (schematicId: string): { ok: boolean; reason?: string } => {
      const res = purchaseSchematic(schematicsRef.current, schematicId, brassScrip, clearedStageIds);
      if (!res.ok) return { ok: false, reason: res.reason };
      setBrassScrip((prev) => Math.max(0, prev - res.scripSpent));
      commitSchematics(res.progress);
      grantSchematicModuleCopy(schematicId);
      return { ok: true };
    },
    [brassScrip, clearedStageIds, commitSchematics, grantSchematicModuleCopy, setBrassScrip]
  );

  const claimSchematic = useCallback(
    (schematicId: string): { ok: boolean; reason?: string } => {
      const res = claimSchematicWithVeteranPick(schematicsRef.current, schematicId, clearedStageIds);
      if (!res.ok) return { ok: false, reason: res.reason };
      commitSchematics(res.progress);
      grantSchematicModuleCopy(schematicId);
      return { ok: true };
    },
    [clearedStageIds, commitSchematics, grantSchematicModuleCopy]
  );

  const toggleSchematicShelved = useCallback(
    (schematicId: string) => {
      const cur = schematicsRef.current;
      commitSchematics(
        setSchematicShelved(cur, schematicId, !cur.shelved.includes(schematicId))
      );
    },
    [commitSchematics]
  );

  /**
   * Warrant payout: grants an advertised schematic (tier locks ignored: early access) plus its
   * module copy, or converts a duplicate to Brass Scrip. Returns what happened for the debrief.
   */
  const awardSchematicReward = useCallback(
    (schematicId: string): { granted: boolean; refundScrip: number } => {
      const def = getSchematicById(schematicId);
      if (!def) return { granted: false, refundScrip: 0 };
      const res = grantSchematic(schematicsRef.current, schematicId);
      if (res.duplicate) {
        const refund = getSchematicDuplicateRefund(def);
        setBrassScrip((prev) => prev + refund);
        setHasSavedCampaign(true);
        return { granted: false, refundScrip: refund };
      }
      commitSchematics(res.progress);
      grantSchematicModuleCopy(schematicId);
      return { granted: true, refundScrip: 0 };
    },
    [commitSchematics, grantSchematicModuleCopy, setBrassScrip]
  );

  /** Dev tool: owns every schematic without granting module copies. */
  const devUnlockAllSchematics = useCallback(() => {
    commitSchematics(createAllOwnedSchematicProgress());
  }, [commitSchematics]);
  const forgeActions = useForgeActions({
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
    markSaved: markCampaignSaved,
  });
  const { forgeContext } = forgeActions;
  const recoverForgeNoteRef = useRef(forgeActions.recoverForgeNote);
  recoverForgeNoteRef.current = forgeActions.recoverForgeNote;

  /** Accepts a posted Case File step (free, takes an active slot). Capstone needs its 2nd condition. */
  const acceptCaseFileStep = useCallback(
    (stepId: string, secondaryMutatorId?: BountyMutatorId): { ok: boolean; message?: string; contract?: BountyContract } => {
      const res = acceptCaseStep(warrantBoardRef.current, caseContext, {
        stepId,
        maxActiveBounties: getMaxActiveBounties(compiledMawBonuses),
        secondaryMutatorId,
      });
      if (!res.ok) return { ok: false, message: res.message };
      setActiveBounties((prev) => [...prev, res.contract]);
      commitWarrantBoard({ ...warrantBoardRef.current, everHeld: true });
      soundEngine.playWarrantStamp();
      trackWarrantEvent('contract_accepted', {
        faction: res.contract.factionId ?? 'post',
        pillar: getBountyPillarForStageId(res.contract.stageId),
        variant: res.contract.variant,
        mutator: res.contract.mutatorId,
        tools: res.contract.advertisedTools ?? [],
        caseStep: stepId,
        secondary: secondaryMutatorId ?? null,
      });
      return { ok: true, contract: res.contract };
    },
    [caseContext, commitWarrantBoard, compiledMawBonuses]
  );

  /**
   * A cleared authored step: progress, first-clear Scrip, the Forge Note on a file's last step
   * (and Rook's post-arc switch / the capstone flag). Tools are paid through the contract's
   * advertised payout. Returns the debrief block, or `undefined` for non-authored contracts.
   */
  const recordCaseStepClear = useCallback(
    (contract: BountyContract, frontierLevel: number): CaseFileDebriefSummary | undefined => {
      if (!contract.caseStepId) return undefined;
      const outcome = applyCaseStepClear(warrantBoardRef.current, contract.caseStepId);
      if (!outcome) return undefined;
      const { file, step } = outcome;
      const base: CaseFileDebriefSummary = {
        fileId: file.id,
        fileTitle: file.title,
        stepId: step.id,
        stepIndex: step.index,
        stepTitle: step.title,
        lines: step.debriefClear.map((l) => ({ speaker: l.speaker, text: l.text })),
        fileCompleted: outcome.fileCompleted,
      };
      if (outcome.alreadyCleared) return base;
      commitWarrantBoard(outcome.board);
      const scrip = getCaseStepScripReward(step, frontierLevel);
      if (scrip > 0) setBrassScrip((prev) => prev + scrip);
      if (outcome.forgeNoteId) recoverForgeNoteRef.current(outcome.forgeNoteId, 'case_file');
      trackWarrantEvent('case_step_cleared', {
        file: file.id,
        step: step.id,
        fileCompleted: outcome.fileCompleted,
        note: outcome.forgeNoteId ?? null,
      });
      return {
        ...base,
        scrip,
        forgeNoteId: outcome.forgeNoteId,
        toolsGranted: [...step.firstClearReward.tools],
      };
    },
    [commitWarrantBoard, setBrassScrip]
  );

  /** Dev: posts `fileId` step `stepIndex` (lifts rank / opens gates; never touches other files). */
  const devJumpToCaseFileStep = useCallback(
    (fileId: CaseFileId, stepIndex: number) => {
      if (clearedStageIds.length === 0) setClearedStageIds(['act1-1']);
      if (fileId === 'capstone_warrant_7' && mawProgress.bestClearedDepth < CAPSTONE_REACH_BEST_DEPTH) {
        // Lets the capstone be served without a full descent (dev only).
        setMawProgress((prev) => ({ ...prev, bestClearedDepth: Math.max(prev.bestClearedDepth, CAPSTONE_REACH_BEST_DEPTH) }));
      }
      // Drop any active contract on this file so the step re-posts cleanly.
      setActiveBounties((prev) => prev.filter((b) => findCaseStep(b.caseStepId)?.file.id !== fileId));
      commitWarrantBoard(devJumpToCaseStep(warrantBoardRef.current, fileId, stepIndex));
    },
    [clearedStageIds.length, commitWarrantBoard, mawProgress.bestClearedDepth, setActiveBounties, setClearedStageIds, setMawProgress]
  );

  /** Dev: closes the four issuer files + Rook's arc (and grants their notes) so the capstone can be tested. */
  const devCompleteAllCaseFilesAction = useCallback(() => {
    if (clearedStageIds.length === 0) setClearedStageIds(['act1-1']);
    setActiveBounties((prev) => prev.filter((b) => !b.caseStepId || b.caseStepId === 'capstone_1'));
    commitWarrantBoard(devCompleteAllCaseFiles(warrantBoardRef.current));
    for (const note of ['rivet_reclaim', 'graftwork', 'infusion', 'swap_ledger'] as const) {
      recoverForgeNoteRef.current(note, 'dev');
    }
  }, [clearedStageIds.length, commitWarrantBoard, setActiveBounties, setClearedStageIds]);

  const applyCraftOrbToWeapon = useCallback(
    (orbId: CraftOrbId, weaponId: string): { ok: boolean; message: string } => {
      if ((craftOrbs[orbId] ?? 0) <= 0) {
        return { ok: false, message: 'No Forge Tools of that kind left.' };
      }
      const target = weapons.find((w) => w.id === weaponId);
      if (!target) return { ok: false, message: 'Weapon not found.' };
      const check = validateOrbOnWeapon(orbId, target);
      if (!check.valid) return { ok: false, message: check.reason ?? 'Invalid target.' };

      const upgraded = applyAddSocketToWeapon(target);
      setWeapons((prev) => prev.map((w) => (w.id === weaponId ? upgraded : w)));
      if (weaponId === equippedWeapon.id) {
        setOpenSlots((prev) => ({
          ...prev,
          [upgraded.totalSlots - 1]: null,
        }));
      }
      setCraftOrbs((prev) => ({ ...prev, [orbId]: Math.max(0, (prev[orbId] ?? 0) - 1) }));
      setHasSavedCampaign(true);
      soundEngine.playCraftOrbStrike();
      return { ok: true, message: `${upgraded.name}: ${check.preview}` };
    },
    [craftOrbs, equippedWeapon.id, weapons]
  );

  const applyCraftOrbToLockedSlot = useCallback(
    (orbId: CraftOrbId, slotIndex: number): { ok: boolean; message: string } => {
      if ((craftOrbs[orbId] ?? 0) <= 0) {
        return { ok: false, message: 'No Forge Tools of that kind left.' };
      }
      const check = validateOrbOnLockedSlot(orbId, equippedWeapon, slotIndex, forgeContext);
      if (!check.valid) return { ok: false, message: check.reason ?? 'Invalid target.' };

      // Rivet Reclaim (Forge Note): the freed module returns to cargo intact.
      const reclaimed = hasForgeNote(forgeContext, 'rivet_reclaim')
        ? reclaimRivetedModule(equippedWeapon, slotIndex)
        : null;
      if (reclaimed) setCargo((prev) => [reclaimed, ...prev]);
      const updatedWeapon = applyRemoveLockedSlotFromWeapon(equippedWeapon, slotIndex);
      setWeapons((prev) =>
        prev.map((w) => (w.id === equippedWeapon.id ? updatedWeapon : w))
      );
      setOpenSlots((prev) => ({ ...prev, [slotIndex]: null }));
      setCraftOrbs((prev) => ({ ...prev, [orbId]: Math.max(0, (prev[orbId] ?? 0) - 1) }));
      setHasSavedCampaign(true);
      soundEngine.playCraftOrbStrike();
      return { ok: true, message: check.preview };
    },
    [craftOrbs, equippedWeapon, forgeContext]
  );

  const applyCraftOrbToModule = useCallback(
    (
      orbId: CraftOrbId,
      moduleId: string,
      location: { type: 'cargo' } | { type: 'open_slot'; slotIndex: number }
    ): { ok: boolean; message: string } => {
      if ((craftOrbs[orbId] ?? 0) <= 0) {
        return { ok: false, message: 'No Forge Tools of that kind left.' };
      }
      const target =
        location.type === 'cargo'
          ? cargo.find((m) => m.id === moduleId)
          : openSlots[location.slotIndex] ?? null;
      if (!target) return { ok: false, message: 'Module not found.' };
      if (orbId !== 'upgrade_mod') {
        return { ok: false, message: `${CRAFT_ORB_META[orbId].name} has its own bench step.` };
      }
      const check = validateOrbOnModule(orbId, target, forgeContext);
      if (!check.valid) return { ok: false, message: check.reason ?? 'Invalid target.' };

      const forged = applyUpgradeOrbToModule(target, forgeContext);

      if (location.type === 'cargo') {
        setCargo((prev) => prev.map((m) => (m.id === moduleId ? forged : m)));
      } else {
        setOpenSlots((prev) => ({ ...prev, [location.slotIndex]: forged }));
      }
      setCraftOrbs((prev) => ({ ...prev, [orbId]: Math.max(0, (prev[orbId] ?? 0) - 1) }));
      setHasSavedCampaign(true);
      soundEngine.playCraftOrbStrike();
      trackForgeEvent('forge_craft', {
        tool: orbId,
        target: 'module',
        rarity: forged.rarity,
        itemLevel: forged.itemLevel,
      });
      return { ok: true, message: `${forged.name}: ${check.preview}` };
    },
    [cargo, craftOrbs, forgeContext, openSlots]
  );

  const applyCraftOrbLockUpgrade = useCallback(
    (slotIndex: number): { ok: boolean; message: string } => {
      const orbId: CraftOrbId = 'lock_upgrade_mod';
      if ((craftOrbs[orbId] ?? 0) <= 0) {
        return { ok: false, message: 'No Rivet-Seals left.' };
      }
      const slotted = openSlots[slotIndex];
      const check = validateOrbOnOpenSlot(orbId, equippedWeapon, slotIndex, slotted, forgeContext);
      if (!check.valid || !slotted) {
        return { ok: false, message: check.reason ?? 'Invalid target.' };
      }

      const { weapon: updatedWeapon, rivetedModule } = applyLockUpgradeToWeaponSlot(
        equippedWeapon,
        slotIndex,
        slotted,
        forgeContext
      );
      setWeapons((prev) =>
        prev.map((w) => (w.id === equippedWeapon.id ? updatedWeapon : w))
      );
      setOpenSlots((prev) => {
        const next = { ...prev };
        delete next[slotIndex];
        return next;
      });
      setWeaponLoadouts((prev) => {
        const saved = prev[equippedWeapon.id];
        if (!saved || !(slotIndex in saved)) return prev;
        const nextSaved = { ...saved };
        delete nextSaved[slotIndex];
        return { ...prev, [equippedWeapon.id]: nextSaved };
      });
      setCraftOrbs((prev) => ({ ...prev, [orbId]: Math.max(0, (prev[orbId] ?? 0) - 1) }));
      setHasSavedCampaign(true);
      soundEngine.playCraftOrbStrike();
      return { ok: true, message: `${rivetedModule.name}: ${check.preview}` };
    },
    [craftOrbs, equippedWeapon, forgeContext, openSlots]
  );

  const applyCraftOrbToCube = useCallback(
    (
      orbId: CraftOrbId,
      cubeId: string,
      location: { type: 'cargo' } | { type: 'grid'; cellIndex: number },
      targetSynergyId?: CubeSynergyId | null
    ): { ok: boolean; message: string } => {
      if ((craftOrbs[orbId] ?? 0) <= 0) {
        return { ok: false, message: 'No Forge Tools of that kind left.' };
      }
      const target =
        location.type === 'cargo'
          ? cubeCargo.find((c) => c.id === cubeId) ?? null
          : defenseGrid.cells[location.cellIndex] ?? null;
      if (!target || target.id !== cubeId) {
        return { ok: false, message: 'Power Cube not found.' };
      }
      if (orbId !== 'upgrade_mod' && orbId !== 'tune_cube_synergy') {
        return { ok: false, message: `${CRAFT_ORB_META[orbId].name} has its own bench step.` };
      }
      const check = validateOrbOnPowerCube(orbId, target, targetSynergyId, forgeContext);
      if (!check.valid) {
        return { ok: false, message: check.reason ?? 'Invalid target.' };
      }

      const forged =
        orbId === 'upgrade_mod'
          ? applyUpgradeOrbToPowerCube(target, forgeContext)
          : applySynergyTunerToPowerCube(target, targetSynergyId ?? null);

      if (location.type === 'cargo') {
        setCubeCargo((prev) => prev.map((c) => (c.id === cubeId ? forged : c)));
      } else {
        setDefenseGrid((prev) => {
          const nextCells = prev.cells.slice();
          nextCells[location.cellIndex] = forged;
          return { ...prev, cells: nextCells };
        });
      }
      setCraftOrbs((prev) => ({
        ...prev,
        [orbId]: Math.max(0, (prev[orbId] ?? 0) - 1),
      }));
      setHasSavedCampaign(true);
      soundEngine.playCraftOrbStrike();
      trackForgeEvent('forge_craft', {
        tool: orbId,
        target: 'cube',
        rarity: forged.rarity,
        itemLevel: forged.itemLevel,
      });
      return { ok: true, message: `${forged.name}: ${check.preview}` };
    },
    [craftOrbs, cubeCargo, defenseGrid.cells, forgeContext]
  );

  return {
    schematics,
    buySchematic,
    claimSchematic,
    toggleSchematicShelved,
    awardSchematicReward,
    devUnlockAllSchematics,
    // Campaign state
    hasSavedCampaign,
    highestUnlockedAct,
    clearedStageIds,
    selectedAct,
    selectedStageId,
    totalClears,
    totalKills,
    brassScrip,
    baronSeenInActs,
    baronDryStagesInAct,
    seenChatterIds,
    activeBounties,
    craftOrbs,
    stagesSinceWarrant,
    firstBountyOrbAwarded,
    freeBountyGranted,
    forgeUnlocked,
    markChatterSeen,
    markCampaignActive,
    selectAct,
    selectStage,
    recordStageClear,
    resetCampaign,
    applyDevActJump,
    applyDevDarkJump,
    // The Final Maw & Abyssal Refit Ledger
    mawProgress,
    compiledMawBonuses,
    finalMawUnlocked,
    unseenMawUnlockIds,
    recordMawDepthCleared,
    consumeMawBlueprintPriority,
    purchaseMawUpgrade,
    selectMawStartDepth,
    selectMawTauntTier,
    toggleMawCatalyst,
    consumeArmedMawCatalysts,
    consumeSolarSignet,
    markMawUnlocksSeen,
    applyDevUnlockFinalMaw,
    // The Eternal Light Twin Endgame & Keystone Relic Awakening
    eternalLightProgress,
    eternalLightUnlocked,
    selectEternalLightCrown,
    toggleRelicLock,
    salvageRelicForSeals,
    awakenKeystoneRelic,
    etchKeystoneRelicImprints,
    applyDevUnlockEternalLight,
    grantDevAllRelicsAndSeals,
    // Warrant Board (Phase 2)
    warrantBoard,
    forgeProgress,
    warrantFrontierLevel,
    grantWarrantWrits,
    unsealSealedWrit,
    acceptWarrantOffer,
    burnBountyContract,
    rerouteWarrantWrit,
    buyRequisition,
    postRequisitionSlip,
    recordWarrantContractResult,
    recordWarrantRivalEvent,
    devAddStandingToAll,
    devGrantWarrantWrit,
    devEnsureWarrantBoardUsable,
    // Case Files (Phase 5)
    caseContext,
    caseFileViews,
    acceptCaseFileStep,
    recordCaseStepClear,
    devJumpToCaseFileStep,
    devCompleteAllCaseFiles: devCompleteAllCaseFilesAction,
    // Bounties & Craft Orbs
    stampNewBounty,
    grantFreeStarterBounty,
    consumeBountyContract,
    recordBountyFailedAttempt,
    addCraftOrb,
    grantTestCraftOrbs,
    grantDevForgeKit,
    grantMythicPrototypeKit,
    markFirstBountyOrbAwarded,
    markFreeBountyGranted,
    rollStageWarrant,
    recordBountyStrongboxIlvl,
    commitBountyEscrow,
    applyCraftOrbToWeapon,
    applyCraftOrbToLockedSlot,
    applyCraftOrbToModule,
    applyCraftOrbLockUpgrade,
    applyCraftOrbToCube,
    // Forge v2 (Phase 3)
    ...forgeActions,
    // Brass Scrip & Bazaar
    addBrassScrip,
    spendBrassScrip,
    addPurchasedBazaarOffer,
    recordBaronSeenInAct,
    recordStageCompletedBaronPity,
    // Stage drop log & immediate ingestion
    stageLootLog,
    collectLootImmediate,
    clearStageLootLog,
    // Permanent inventory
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
    ownedRelicIds,
    // Bench mutations + Scrap + Salvage Locks
    selectWeapon,
    assignSlot,
    swapSlots,
    unequipSlot,
    quickEquipModule,
    toggleWeaponLock,
    toggleModuleLock,
    toggleCubeLock,
    scrapWeapon,
    scrapModule,
    scrapCube,
    bulkScrapSpare,
    assignCubeCell,
    swapCubeCells,
    unequipCubeCell,
    quickEquipCube,
    assignRelicSlot,
    unequipRelicSlot,
    quickEquipRelic,
  };
}
