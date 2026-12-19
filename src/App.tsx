/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AirMailBriefingModal } from './components/AirMailBriefingModal';
import { BazaarModal } from './components/BazaarModal';
import { CampaignMap } from './components/CampaignMap';
import { EndModal } from './components/EndModal';
import { FinalMawModal } from './components/FinalMawModal';
import { HangarModal } from './components/HangarModal';
import { HudOverlay } from './components/HudOverlay';
import { RadioChatterOverlay } from './components/RadioChatterOverlay';
import { RotateToLandscapeOverlay } from './components/RotateToLandscapeOverlay';
import { TitleScreen } from './components/TitleScreen';
import { WarrantDossierModal } from './components/WarrantDossierModal';
import { WarrantBoardModal } from './components/WarrantBoardModal';
import { appraiseOffer, getBurnRefund, getFactionRank, getHeldWritCount, getRerouteCost, MAX_HELD_WRITS } from './game/warrantBoard';
import {
  computeBountyScalingForFrontier,
  getBountyMaxAttempts,
  getContractScalingFrontier,
  getMaxActiveBounties,
} from './game/bounties';
import { setWarrantTelemetryEnabled } from './game/telemetry';
import { evaluateDefenseMetrics } from './game/defenseCompiler';
import { SettingsProvider } from './contexts/SettingsContext';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type AirMailBriefingSpec,
  resolveAirMailBriefingForStageLaunch,
  resolveFinalMawBriefing,
  resolveVoidInversionBriefing,
} from './game/airMailBriefings';
import { evaluateBuildForAct } from './game/balanceAnalyzer';
import {
  buildWarrantDossier,
  FIRST_WARRANT_DOSSIER_ID,
  selectContractsNeedingDossier,
  shouldShowWarrantDossier,
  buildCaseDossier,
  type WarrantDossierSpec,
} from './game/warrantDossier';
import { getRookTipChatter } from './game/radioChatter';
import { FACTIONS } from './game/factions';
import {
  buildDevBTierKitForAct,
  buildDevBTierKitForDarkDepth,
  buildDevBTierKitForEndgameLevel,
  buildFinalMawStageConfig,
  type DevBTierKit,
  getEndlessDarkStageConfig,
  getEternalLightStageConfig,
  getHighestUnlockedDarkStage,
  getNextStageConfig,
  getStageById,
  getStageConfig,
  isStageUnlocked,
  StageConfig,
} from './game/campaign';
import { compileCastPlan } from './game/chainCompiler';
import { getTotalCraftOrbCount } from './game/craftOrbs';
import { compileDefenseProfile } from './game/defenseCompiler';
import {
  formatEternalLightStageId,
  getHighestUnlockedLightStage,
  isApexSolariusStage,
} from './game/eternalLight';
import {
  isDefenseTutorialReady,
  isStageOneComboTutorialReady,
} from './game/tutorialTriggers';
import { computeFarmingRecommendation } from './game/farmingAdvisor';
import type { PlaytestStageRecord } from './game/playtestTypes';
import type { BountyContract, BountyVariant, RelicId } from './game/types';
import { usePlaytestLogger } from './hooks/usePlaytestLogger';
import { useSavedProgress } from './hooks/useSavedProgress';
import { useSortieLoadout } from './hooks/useSortieLoadout';
import { useWinghoundEngine } from './hooks/useWinghoundEngine';
import { useLandscapeGate } from './hooks/useLandscapeGate';

function compileTransientSandboxLoadout(kit: DevBTierKit) {
  const weapon =
    kit.weapons.find((w) => w.id === kit.equippedWeaponId) ?? kit.weapons[0];
  const castPlan = compileCastPlan(weapon, kit.openSlots);
  const defenseProfile = compileDefenseProfile(
    kit.defenseGrid,
    kit.equippedRelics
  );
  const relicSet = new Set<RelicId>();
  for (const r of kit.equippedRelics) {
    if (r) relicSet.add(r.relicId);
  }
  for (const r of kit.relicCargo) {
    relicSet.add(r.relicId);
  }
  return {
    weapon,
    openSlots: kit.openSlots,
    defenseGrid: kit.defenseGrid,
    equippedRelics: kit.equippedRelics,
    castPlan,
    defenseProfile,
    ownedRelicIds: Array.from(relicSet),
  };
}

type TransientSandboxLoadout = ReturnType<typeof compileTransientSandboxLoadout>;

interface RecentDefeatSnapshot {
  stageId: string;
  waveReached: number;
  totalWaves: number;
  damageTakenHull: number;
  hitsTaken: number;
  durationSec: number;
}

export default function App() {
  const settingsState = useSavedProgress();
  const {
    saved,
    visualSettings,
    recordHighScores,
    toggleMute,
    toggleAutoAim,
    markTutorialCompleted,
    markDefenseTutorialCompleted,
    markArmorTutorialCompleted,
    markOrbTutorialCompleted,
    markVoidDecayTutorialCompleted,
    markBountyShopTutorialCompleted,
    markBountyTutorialCompleted,
    resetAllTutorials,
    dismissFarmingTip,
    dismissBulletVisibilityTip,
    setPlayerGuidanceEnabled,
  } = settingsState;

  const loadout = useSortieLoadout();
  const playtestLog = usePlaytestLogger(saved.telemetryEnabled);
  const [recentDefeat, setRecentDefeat] = useState<RecentDefeatSnapshot | null>(null);
  const [dismissedRecKey, setDismissedRecKey] = useState<string | null>(null);
  const [bulletTipTriggered, setBulletTipTriggered] = useState(false);
  const [armorTutorialTriggered, setArmorTutorialTriggered] = useState(false);
  const [tutorialsJustReset, setTutorialsJustReset] = useState(false);
  const [defenseTutorialCubePlaced, setDefenseTutorialCubePlaced] = useState(false);
  const [mawModalOpen, setMawModalOpen] = useState(false);
  const [mawModalInitialTab, setMawModalInitialTab] = useState<'console' | 'ledger'>('console');
  const [pendingBriefing, setPendingBriefing] = useState<{
    briefing: AirMailBriefingSpec;
    action:
      | { kind: 'stage'; stage: StageConfig }
      | { kind: 'maw'; startDepth?: number; tauntTier?: 0 | 1 | 2 | 3 }
      | { kind: 'select_stage'; stageId: string };
  } | null>(null);
  const [sandboxOverrideLoadout, setSandboxOverrideLoadout] =
    useState<TransientSandboxLoadout | null>(null);
  // Warrant Board (Phase 2): opened from the Campaign Map.
  const [warrantBoardOpen, setWarrantBoardOpen] = useState(false);
  // Warrant Dossiers (§4.5): queued when a writ offer is accepted (a contract is created).
  const [dossierQueue, setDossierQueue] = useState<WarrantDossierSpec[]>([]);
  const [dossierSinceMs] = useState(() => Date.now());
  const dossierQueuedIdsRef = useRef(new Set<string>());
  const firstWarrantQueuedRef = useRef(false);
  // Authored Case File launch dossier (Phase 5): shown before launching, once per step.
  const [pendingCaseDossier, setPendingCaseDossier] = useState<{
    dossier: WarrantDossierSpec;
    stage: StageConfig;
  } | null>(null);

  const handleRecordStageTelemetry = useCallback(
    (record: PlaytestStageRecord) => {
      playtestLog.recordStage(record);
      if (record.outcome === 'death') {
        setRecentDefeat({
          stageId: record.stageId,
          waveReached: record.waveReached,
          totalWaves: record.totalWaves,
          damageTakenHull: record.damageTakenHull ?? 0,
          hitsTaken: record.hitsTaken,
          durationSec: record.durationSec,
        });
        setDismissedRecKey(null);
      } else if (record.outcome === 'clear') {
        setRecentDefeat((prev) => (prev?.stageId === record.stageId ? null : prev));
      }
    },
    [playtestLog]
  );

  const getLoadoutTelemetryMeta = useCallback(
    (
      stage: StageConfig,
      bountyOverride?: { enemyLevel: number } | null
    ) => {
      const slotTokens: string[] = [];
      const slottedModules: NonNullable<typeof loadout.openSlots[number]>[] = [];
      for (let i = 0; i < loadout.equippedWeapon.totalSlots; i += 1) {
        const mod = loadout.equippedWeapon.lockedSlots[i] ?? loadout.openSlots[i] ?? null;
        if (mod) {
          slottedModules.push(mod);
          slotTokens.push(mod.shortCode);
        } else {
          slotTokens.push('_');
        }
      }
      const slottedCubes = loadout.defenseGrid.cells.filter((c) => c !== null);
      const allLevels = [
        loadout.equippedWeapon.itemLevel,
        ...slottedModules.map((m) => m.itemLevel),
        ...slottedCubes.map((c) => c.itemLevel),
      ];
      const avgLoadoutIlvl =
        allLevels.reduce((s, n) => s + n, 0) / Math.max(1, allLevels.length);
      const isBounty = Boolean(bountyOverride);
      const actEval = evaluateBuildForAct(
        loadout.castPlan,
        loadout.equippedWeapon,
        isBounty ? 5 : stage.actNumber,
        isBounty ? 4 : stage.stageIndex,
        {
          areaLevelOverride: bountyOverride ? bountyOverride.enemyLevel : stage.areaLevel,
          isEndlessDark: isBounty || Boolean(stage.isEndlessDark),
          defenseProfile: loadout.defenseProfile,
        }
      );
      const chainTag = slotTokens.length > 0 ? ` [${slotTokens.join('·')}]` : '';
      const loadoutSummary = `${loadout.equippedWeapon.name} (Lv${loadout.equippedWeapon.itemLevel}/${loadout.equippedWeapon.totalSlots}s)${chainTag} · ${slottedCubes.length}cube`.slice(
        0,
        180
      );
      return {
        loadoutSummary,
        weaponIlvl: loadout.equippedWeapon.itemLevel,
        avgLoadoutIlvl,
        buildTier: actEval.tier,
        buildDps: actEval.singleTargetDps,
        buildSwarmDps: actEval.swarmDps,
      };
    },
    [
      loadout.castPlan,
      loadout.defenseGrid.cells,
      loadout.equippedWeapon,
      loadout.openSlots,
    ]
  );

  const highestUnlockedDarkDepth = Math.max(
    1,
    getHighestUnlockedDarkStage(loadout.clearedStageIds)
  );

  const getBuildTierForFrontier = useCallback(
    (
      frontierLevel: number
    ): { tier: 'S+' | 'S' | 'A' | 'B' | 'C' | 'D'; powerRatio: number } => {
      const ev = evaluateBuildForAct(
        loadout.castPlan,
        loadout.equippedWeapon,
        5,
        1,
        {
          areaLevelOverride: frontierLevel,
          isEndlessDark: true,
          defenseProfile: loadout.defenseProfile,
        }
      );
      const singleRatio = ev.singleTargetDps / Math.max(1, ev.targetSingleDps);
      // Anchor upward Bounty scaling primarily to boss single-target throughput so pure-swarm builds aren't walled
      const powerRatio = Math.min(ev.ratioToActTarget, singleRatio * 1.15);
      return { tier: ev.tier, powerRatio };
    },
    [loadout.castPlan, loadout.defenseProfile, loadout.equippedWeapon]
  );

  const run = useWinghoundEngine({
    visualSettings,
    autoAimEnabled: saved.autoAimEnabled,
    radioChatterEnabled: saved.radioChatterEnabled,
    experimentalOrdnance: saved.experimentalOrdnance,
    experimentalMythics: saved.experimentalMythics,
    castPlan: loadout.castPlan,
    equippedWeapon: loadout.equippedWeapon,
    openSlots: loadout.openSlots,
    defenseProfile: loadout.defenseProfile,
    ownedRelicIds: loadout.ownedRelicIds,
    selectedStageId: loadout.selectedStageId,
    clearedStageIds: loadout.clearedStageIds,
    baronSeenInActs: loadout.baronSeenInActs,
    baronDryStagesInAct: loadout.baronDryStagesInAct,
    seenChatterIds: loadout.seenChatterIds,
    activeBounties: loadout.activeBounties,
    firstBountyOrbAwarded: loadout.firstBountyOrbAwarded,
    freeBountyGranted: loadout.freeBountyGranted,
    highestUnlockedDarkDepth,
    getBuildTierForFrontier,
    stampNewBounty: loadout.stampNewBounty,
    consumeBountyContract: loadout.consumeBountyContract,
    recordBountyFailedAttempt: loadout.recordBountyFailedAttempt,
    commitBountyEscrow: loadout.commitBountyEscrow,
    markFirstBountyOrbAwarded: loadout.markFirstBountyOrbAwarded,
    markFreeBountyGranted: loadout.markFreeBountyGranted,
    warrantBoard: loadout.warrantBoard,
    grantWarrantWrits: loadout.grantWarrantWrits,
    recordWarrantContractResult: loadout.recordWarrantContractResult,
    recordCaseStepClear: loadout.recordCaseStepClear,
    recordWarrantRivalEvent: loadout.recordWarrantRivalEvent,
    postRequisitionSlip: loadout.postRequisitionSlip,
    rollStageWarrant: loadout.rollStageWarrant,
    recordBountyStrongboxIlvl: loadout.recordBountyStrongboxIlvl,
    markChatterSeen: loadout.markChatterSeen,
    recordHighScores,
    toggleMute,
    toggleAutoAim,
    markCampaignActive: loadout.markCampaignActive,
    collectLootImmediate: loadout.collectLootImmediate,
    clearStageLootLog: loadout.clearStageLootLog,
    recordStageClear: loadout.recordStageClear,
    addBrassScrip: loadout.addBrassScrip,
    spendBrassScrip: loadout.spendBrassScrip,
    addPurchasedBazaarOffer: loadout.addPurchasedBazaarOffer,
    recordBaronSeenInAct: loadout.recordBaronSeenInAct,
    recordStageCompletedBaronPity: loadout.recordStageCompletedBaronPity,
    mawProgress: loadout.mawProgress,
    compiledMawBonuses: loadout.compiledMawBonuses,
    eternalLightProgress: loadout.eternalLightProgress,
    recordMawDepthCleared: loadout.recordMawDepthCleared,
    consumeMawBlueprintPriority: loadout.consumeMawBlueprintPriority,
    consumeArmedMawCatalysts: loadout.consumeArmedMawCatalysts,
    consumeSolarSignet: loadout.consumeSolarSignet,
    getLoadoutTelemetryMeta,
    onRecordStageTelemetry: handleRecordStageTelemetry,
  });

  const needsLandscape = useLandscapeGate(
    run.phase === 'PLAYING',
    run.isTouchDevice,
    run.setCombatPaused
  );

  const slottedModules = [
    ...Object.values(loadout.equippedWeapon.lockedSlots),
    ...Object.values(loadout.openSlots),
  ].filter(Boolean);
  const slottedModuleCount = slottedModules.length;
  const hasSlottedOnHit = slottedModules.some(
    (m) => m?.archetypeId === 'on_hit_trigger' || m?.triggerEvent === 'onHit'
  );
  const slottedCubeCount = loadout.defenseGrid.cells.filter(Boolean).length;

  // Reliably auto-clear Stage 1-1 Ordnance tutorial as soon as player slots On Hit or clears 1-1
  useEffect(() => {
    if (tutorialsJustReset) return;
    if (
      !saved.tutorialCompleted &&
      (hasSlottedOnHit || loadout.clearedStageIds.includes('act1-1'))
    ) {
      markTutorialCompleted();
    }
  }, [
    hasSlottedOnHit,
    loadout.clearedStageIds,
    markTutorialCompleted,
    saved.tutorialCompleted,
    tutorialsJustReset,
  ]);

  // Reliably auto-clear Defense Bay tutorial once player slots their Energy Shield Power Cube or clears Stage 1-2
  useEffect(() => {
    if (tutorialsJustReset) return;
    if (
      !saved.defenseTutorialCompleted &&
      (slottedCubeCount >= 1 ||
        (loadout.cubeCargo.length === 0 &&
          loadout.clearedStageIds.includes('act1-2')))
    ) {
      markDefenseTutorialCompleted();
    }
  }, [
    loadout.clearedStageIds,
    loadout.cubeCargo.length,
    markDefenseTutorialCompleted,
    saved.defenseTutorialCompleted,
    slottedCubeCount,
    tutorialsJustReset,
  ]);

  const handleOpenHangarMidRun = useCallback(() => {
    run.openHangarMidRun();
  }, [run]);

  const handleDevFightBoss = useCallback(
    (actNumber: number, useBenchmarkKit: boolean, startPhase: 1 | 2 | 3) => {
      const bossStage = getStageConfig(actNumber, 4);
      setRecentDefeat(null);
      const overrideLoadout = useBenchmarkKit
        ? compileTransientSandboxLoadout(buildDevBTierKitForAct(actNumber))
        : undefined;
      setSandboxOverrideLoadout(overrideLoadout ?? null);
      run.launchStage(bossStage, {
        startAtFinaleWave: true,
        isSandboxRun: true,
        sandboxStartPhase: startPhase,
        overrideLoadout,
      });
    },
    [run]
  );

  const handleDevFightTier2Boss = useCallback(
    (
      depth: 5 | 15 | 25 | 35 | 45,
      useBenchmarkKit: boolean,
      startPhase: 1 | 2 | 3
    ) => {
      const bossStage = getEndlessDarkStageConfig(depth);
      setRecentDefeat(null);
      const overrideLoadout = useBenchmarkKit
        ? compileTransientSandboxLoadout(buildDevBTierKitForDarkDepth(depth))
        : undefined;
      setSandboxOverrideLoadout(overrideLoadout ?? null);
      run.launchStage(bossStage, {
        startAtFinaleWave: true,
        isSandboxRun: true,
        sandboxStartPhase: startPhase,
        overrideLoadout,
      });
    },
    [run]
  );

  const handleDevFightNyx = useCallback(
    (
      depth: 10 | 20 | 30 | 40 | 50,
      useBenchmarkKit: boolean,
      startPhase: 1 | 2 | 3
    ) => {
      const bossStage = getEndlessDarkStageConfig(depth);
      setRecentDefeat(null);
      const overrideLoadout = useBenchmarkKit
        ? compileTransientSandboxLoadout(buildDevBTierKitForDarkDepth(depth))
        : undefined;
      setSandboxOverrideLoadout(overrideLoadout ?? null);
      run.launchStage(bossStage, {
        startAtFinaleWave: true,
        isSandboxRun: true,
        sandboxStartPhase: startPhase,
        overrideLoadout,
      });
    },
    [run]
  );

  const handleDevFightCharybdis = useCallback(
    (
      depth: 5 | 10 | 15 | 25 | 35,
      useBenchmarkKit: boolean,
      startPhase: 1 | 2 | 3
    ) => {
      const mawBossStage = buildFinalMawStageConfig(depth);
      setRecentDefeat(null);
      setMawModalOpen(false);
      const overrideLoadout = useBenchmarkKit
        ? compileTransientSandboxLoadout(
            buildDevBTierKitForEndgameLevel(mawBossStage.areaLevel)
          )
        : undefined;
      setSandboxOverrideLoadout(overrideLoadout ?? null);
      run.launchStage(mawBossStage, {
        startAtFinaleWave: true,
        isSandboxRun: true,
        sandboxStartPhase: startPhase,
        overrideLoadout,
      });
    },
    [run]
  );

  const handleDevUnlockFinalMaw = useCallback(() => {
    loadout.applyDevUnlockFinalMaw();
    run.dismissSortieDebrief();
    setRecentDefeat(null);
    setMawModalOpen(true);
  }, [loadout, run]);

  const handleDevUnlockEternalLight = useCallback(() => {
    loadout.applyDevUnlockEternalLight();
    run.dismissSortieDebrief();
    setRecentDefeat(null);
    setMawModalOpen(false);
    loadout.selectStage(formatEternalLightStageId(1, 1));
  }, [loadout, run]);

  const handleDevGrantAllRelicsAndSeals = useCallback(() => {
    loadout.grantDevAllRelicsAndSeals();
  }, [loadout]);

  const handleDevFightSolarius = useCallback(
    (
      aspect: 1 | 2,
      crown: 1 | 3 | 5,
      useBenchmarkKit: boolean,
      startPhase: 1 | 2 | 3
    ) => {
      const stageNum = aspect === 1 ? 5 : 10;
      const solariusStage = getEternalLightStageConfig(stageNum, crown);
      setRecentDefeat(null);
      setMawModalOpen(false);
      const overrideLoadout = useBenchmarkKit
        ? compileTransientSandboxLoadout(
            buildDevBTierKitForEndgameLevel(solariusStage.areaLevel)
          )
        : undefined;
      setSandboxOverrideLoadout(overrideLoadout ?? null);
      run.launchStage(solariusStage, {
        startAtFinaleWave: true,
        isSandboxRun: true,
        sandboxStartPhase: startPhase,
        overrideLoadout,
      });
    },
    [run]
  );

  const airMailBriefingsEnabled =
    saved.radioChatterEnabled && saved.playerGuidanceEnabled;

  useEffect(() => {
    const fresh = selectContractsNeedingDossier(
      loadout.activeBounties,
      dossierSinceMs,
      dossierQueuedIdsRef.current
    );
    if (fresh.length === 0) return;
    let firstWarrantPending =
      !loadout.seenChatterIds.includes(FIRST_WARRANT_DOSSIER_ID) &&
      !firstWarrantQueuedRef.current;
    const specs: WarrantDossierSpec[] = [];
    for (const contract of fresh) {
      dossierQueuedIdsRef.current.add(contract.id);
      // Authored Case File steps show their own dossier on launch instead (§4.5).
      if (contract.caseStepId) continue;
      const isFirstWarrant = firstWarrantPending;
      if (!shouldShowWarrantDossier({ isFirstWarrant, briefingsEnabled: airMailBriefingsEnabled })) {
        continue;
      }
      const issuerRank = contract.factionId
        ? getFactionRank(loadout.warrantBoard, contract.factionId)
        : 1;
      specs.push(buildWarrantDossier(contract, { isFirstWarrant, issuerRank }));
      if (isFirstWarrant) {
        firstWarrantQueuedRef.current = true;
        firstWarrantPending = false;
      }
    }
    if (specs.length > 0) {
      setDossierQueue((prev) => [...prev, ...specs]);
    }
  }, [
    airMailBriefingsEnabled,
    dossierSinceMs,
    loadout.activeBounties,
    loadout.seenChatterIds,
    loadout.warrantBoard,
  ]);

  const visibleDossier = useMemo(() => {
    if (run.phase !== 'CAMPAIGN_MAP' || pendingBriefing || mawModalOpen) return null;
    return (
      dossierQueue.find((d) => loadout.activeBounties.some((c) => c.id === d.contractId)) ?? null
    );
  }, [dossierQueue, loadout.activeBounties, mawModalOpen, pendingBriefing, run.phase]);

  const dismissDossier = useCallback(
    (dossier: WarrantDossierSpec, navigate: boolean) => {
      if (dossier.seenId) loadout.markChatterSeen(dossier.seenId);
      setDossierQueue((prev) => prev.filter((d) => d.id !== dossier.id));
      if (navigate) {
        setWarrantBoardOpen(false);
        const stageCfg = getStageById(dossier.stageId);
        if (stageCfg.isFinalMaw) {
          setMawModalInitialTab('console');
          setMawModalOpen(true);
          return;
        }
        if (!stageCfg.isEndlessDark && !stageCfg.isEternalLight) {
          loadout.selectAct(stageCfg.actNumber);
        }
        loadout.selectStage(stageCfg.id);
      }
    },
    [loadout]
  );

  const handleLaunchStageWithBriefing = useCallback(
    (stage: StageConfig) => {
      const hasBounty = loadout.activeBounties.some((b) => b.stageId === stage.id);
      // Authored Case File dossier: once per step, even with briefings off (it carries the plot).
      const authored = loadout.activeBounties.find((b) => b.stageId === stage.id && b.caseStepId);
      if (authored) {
        const caseDossier = buildCaseDossier(authored);
        if (caseDossier?.seenId && !loadout.seenChatterIds.includes(caseDossier.seenId)) {
          setPendingCaseDossier({ dossier: caseDossier, stage });
          return;
        }
      }
      const briefing = resolveAirMailBriefingForStageLaunch({
        stage,
        seenChatterIds: loadout.seenChatterIds,
        briefingsEnabled: airMailBriefingsEnabled,
        isBountyRun: hasBounty,
      });
      if (briefing) {
        setPendingBriefing({
          briefing,
          action: { kind: 'stage', stage },
        });
        return;
      }
      run.launchStage(stage);
    },
    [airMailBriefingsEnabled, loadout.activeBounties, loadout.seenChatterIds, run]
  );

  const handleLaunchMawWithBriefing = useCallback(
    (startDepth?: number, tauntTier?: 0 | 1 | 2 | 3) => {
      setMawModalOpen(false);
      const briefing = resolveFinalMawBriefing(
        loadout.seenChatterIds,
        airMailBriefingsEnabled
      );
      if (briefing) {
        setPendingBriefing({
          briefing,
          action: { kind: 'maw', startDepth, tauntTier },
        });
        return;
      }
      run.launchMawRun(startDepth, tauntTier);
    },
    [airMailBriefingsEnabled, loadout.seenChatterIds, run]
  );

  const handleSelectStageWithBriefing = useCallback(
    (stageId: string) => {
      const targetStage = getStageById(stageId);
      const alreadyInLight = run.currentSelectedStage.isEternalLight;
      if (targetStage.isEternalLight && !alreadyInLight) {
        const voidBriefing = resolveVoidInversionBriefing(
          loadout.seenChatterIds,
          airMailBriefingsEnabled
        );
        if (voidBriefing) {
          setPendingBriefing({
            briefing: voidBriefing,
            action: { kind: 'select_stage', stageId },
          });
          return;
        }
      }
      loadout.selectStage(stageId);
    },
    [
      airMailBriefingsEnabled,
      loadout,
      run.currentSelectedStage.isEternalLight,
    ]
  );

  const handleEnterEternalLight = useCallback(() => {
    setMawModalOpen(false);
    const crown = loadout.eternalLightProgress.selectedCrown;
    const highest = getHighestUnlockedLightStage(loadout.eternalLightProgress, crown);
    const targetStageId = formatEternalLightStageId(highest, crown);
    const voidBriefing = resolveVoidInversionBriefing(
      loadout.seenChatterIds,
      airMailBriefingsEnabled
    );
    if (voidBriefing) {
      setPendingBriefing({
        briefing: voidBriefing,
        action: { kind: 'select_stage', stageId: targetStageId },
      });
      return;
    }
    loadout.selectStage(targetStageId);
  }, [airMailBriefingsEnabled, loadout]);

  const handleProceedPendingBriefing = useCallback(() => {
    if (!pendingBriefing) return;
    const { briefing, action } = pendingBriefing;
    loadout.markChatterSeen(briefing.id);
    setPendingBriefing(null);
    if (action.kind === 'stage') {
      run.launchStage(action.stage);
    } else if (action.kind === 'maw') {
      run.launchMawRun(action.startDepth, action.tauntTier);
    } else if (action.kind === 'select_stage') {
      loadout.selectStage(action.stageId);
    }
  }, [loadout, pendingBriefing, run]);

  /**
   * Dev: a pending writ whose offers are all of `variant` (Phase 2: dev cheats grant writs).
   * On a fresh save this only marks Stage 1-1 cleared (no dev jump, so Brass Scrip survives).
   */
  const handleDevSpawnBounty = useCallback(
    (variant: BountyVariant) => {
      setRecentDefeat(null);
      const cleared = loadout.devEnsureWarrantBoardUsable();
      if (loadout.devGrantWarrantWrit(variant, cleared)) setWarrantBoardOpen(true);
    },
    [loadout]
  );

  const handleDevGrantWrit = useCallback(() => {
    loadout.devEnsureWarrantBoardUsable();
    loadout.devGrantWarrantWrit();
  }, [loadout]);

  useEffect(() => {
    setWarrantTelemetryEnabled(saved.telemetryEnabled);
  }, [saved.telemetryEnabled]);

  const warrantBoardVisible =
    loadout.warrantBoard.everHeld || loadout.activeBounties.length > 0;

  /** Underwriters Appraisal: same scaling a launch would use (current build vs frontier). */
  const appraiseWarrantOffer = useCallback(
    (offer: BountyContract) => {
      const frontier = getContractScalingFrontier(offer.stageId, highestUnlockedDarkDepth);
      const frontierLv = frontier.frontierLevel;
      const buildEval = getBuildTierForFrontier(frontierLv);
      const defEval = evaluateDefenseMetrics(loadout.defenseProfile, frontierLv);
      const scaling = computeBountyScalingForFrontier(
        frontier,
        buildEval.tier,
        buildEval.powerRatio,
        defEval.overallTier,
        loadout.compiledMawBonuses
      );
      return appraiseOffer(offer, scaling);
    },
    [getBuildTierForFrontier, highestUnlockedDarkDepth, loadout]
  );

  const locateWarrantStage = useCallback(
    (stageId: string) => {
      setWarrantBoardOpen(false);
      const stageCfg = getStageById(stageId);
      // Maw contracts are served from the Final Maw console (they sit on a fixed depth).
      if (stageCfg.isFinalMaw) {
        setMawModalInitialTab('console');
        setMawModalOpen(true);
        return;
      }
      if (!stageCfg.isEndlessDark && !stageCfg.isEternalLight) {
        loadout.selectAct(stageCfg.actNumber);
      }
      loadout.selectStage(stageCfg.id);
    },
    [loadout]
  );

  const mapFarmingRecommendation = useMemo(() => {
    if (!saved.playerGuidanceEnabled) return null;
    if (run.phase !== 'CAMPAIGN_MAP') return null;
    const stage = run.currentSelectedStage;
    const shouldShowForStage =
      recentDefeat?.stageId === stage.id ||
      (stage.isBossStage && !loadout.clearedStageIds.includes(stage.id));
    if (!shouldShowForStage) return null;

    const rec = computeFarmingRecommendation({
      targetStage: stage,
      highestUnlockedAct: loadout.highestUnlockedAct,
      clearedStageIds: loadout.clearedStageIds,
      equippedWeapon: loadout.equippedWeapon,
      openSlots: loadout.openSlots,
      castPlan: loadout.castPlan,
      defenseGrid: loadout.defenseGrid,
      defenseProfile: loadout.defenseProfile,
      lastDefeatStats: recentDefeat ?? undefined,
    });
    if (!rec) return null;
    const recKey = `${stage.id}:${rec.recommendedStage.id}:${rec.gapKind}`;
    return dismissedRecKey === recKey ? null : rec;
  }, [
    dismissedRecKey,
    loadout.castPlan,
    loadout.clearedStageIds,
    loadout.defenseGrid,
    loadout.defenseProfile,
    loadout.equippedWeapon,
    loadout.highestUnlockedAct,
    loadout.openSlots,
    recentDefeat,
    run.currentSelectedStage,
    run.phase,
    saved.playerGuidanceEnabled,
  ]);

  const selectedStageRequiresMissingSignet =
    Boolean(run.currentSelectedStage.isEternalLight) &&
    isApexSolariusStage(run.currentSelectedStage.lightStageIndex ?? 0) &&
    loadout.mawProgress.solarSignets < 1;

  const canLaunchSelectedFromPreflight =
    !selectedStageRequiresMissingSignet &&
    isStageUnlocked(
      run.currentSelectedStage,
      loadout.highestUnlockedAct,
      loadout.clearedStageIds
    );

  const showStageOneTutorial =
    !saved.tutorialCompleted &&
    (tutorialsJustReset ||
      (!hasSlottedOnHit && !loadout.clearedStageIds.includes('act1-1')));

  const stageOneComboReady = isStageOneComboTutorialReady(run.hud);

  const showDefenseTutorial = isDefenseTutorialReady({
    defenseTutorialCompleted: saved.defenseTutorialCompleted,
    tutorialsJustReset,
    slottedCubeCount,
    cubeCargoCount: loadout.cubeCargo.length,
    isPlaying: run.phase === 'PLAYING',
    hud: run.hud,
  });

  // Trigger the Bullet Visibility tip once the player's build puts 20+ friendly shots in the sky
  useEffect(() => {
    if (
      !bulletTipTriggered &&
      !saved.bulletVisibilityTipDismissed &&
      visualSettings.playerProjectileOpacity > 0.75 &&
      (run.hud.activePlayerBullets >= 20 || run.hud.peakBullets >= 26)
    ) {
      setBulletTipTriggered(true);
    }
  }, [
    bulletTipTriggered,
    run.hud.activePlayerBullets,
    run.hud.peakBullets,
    saved.bulletVisibilityTipDismissed,
    visualSettings.playerProjectileOpacity,
  ]);

  const showBulletVisibilityTip =
    bulletTipTriggered &&
    !saved.bulletVisibilityTipDismissed &&
    visualSettings.playerProjectileOpacity > 0.75;

  // Trigger the Act 3 Armor Shell tutorial when the player first spots an armored hostile,
  // and auto-clear once they have shattered 2 Armor Shells or cleared any Act 3+ stage.
  useEffect(() => {
    if (
      !armorTutorialTriggered &&
      !saved.armorTutorialCompleted &&
      run.hud.hasArmoredEnemyOnField
    ) {
      setArmorTutorialTriggered(true);
    }
  }, [
    armorTutorialTriggered,
    run.hud.hasArmoredEnemyOnField,
    saved.armorTutorialCompleted,
  ]);

  useEffect(() => {
    if (saved.armorTutorialCompleted) return;
    if (tutorialsJustReset) {
      if ((run.hud.stageArmorBreaks ?? 0) >= 2) {
        markArmorTutorialCompleted();
      }
      return;
    }
    const clearedAct3OrHigher = loadout.clearedStageIds.some(
      (id) => id.startsWith('act3-') || id.startsWith('act4-') || id.startsWith('dark-')
    );
    if ((run.hud.stageArmorBreaks ?? 0) >= 2 || clearedAct3OrHigher) {
      markArmorTutorialCompleted();
    }
  }, [
    loadout.clearedStageIds,
    markArmorTutorialCompleted,
    run.hud.stageArmorBreaks,
    saved.armorTutorialCompleted,
    tutorialsJustReset,
  ]);

  const showArmorTutorial =
    armorTutorialTriggered &&
    !saved.armorTutorialCompleted &&
    run.phase === 'PLAYING';

  const showHudStageOneBanner =
    showStageOneTutorial && run.hud.stageId === 'act1-1';
  const hasActiveHudMenuTutorial =
    run.phase === 'PLAYING' &&
    !run.hud.boss &&
    run.hud.bossLootWindowSec <= 0 &&
    ((showHudStageOneBanner && stageOneComboReady) ||
      (!showHudStageOneBanner && showDefenseTutorial) ||
      (!showHudStageOneBanner &&
        !showDefenseTutorial &&
        !showArmorTutorial &&
        showBulletVisibilityTip));

  // Cleanly pause combat while any HUD spotlight / briefing tutorial is open, and resume on interaction or skip
  useEffect(() => {
    if (run.phase !== 'PLAYING') return;
    run.setCombatPaused(showArmorTutorial || hasActiveHudMenuTutorial);
  }, [hasActiveHudMenuTutorial, run.phase, run.setCombatPaused, showArmorTutorial]);

  const handleHangarAssignSlot = useCallback(
    (slotIndex: number, moduleId: string) => {
      loadout.assignSlot(slotIndex, moduleId);
      if (showStageOneTutorial) {
        markTutorialCompleted();
      }
    },
    [loadout, markTutorialCompleted, showStageOneTutorial]
  );

  const handleHangarQuickEquipModule = useCallback(
    (moduleId: string) => {
      loadout.quickEquipModule(moduleId);
      if (showStageOneTutorial) {
        markTutorialCompleted();
      }
    },
    [loadout, markTutorialCompleted, showStageOneTutorial]
  );

  const handleHangarSwapSlots = useCallback(
    (fromSlot: number, toSlot: number) => {
      loadout.swapSlots(fromSlot, toSlot);
      if (showStageOneTutorial && slottedModuleCount >= 2) {
        markTutorialCompleted();
      }
    },
    [loadout, markTutorialCompleted, showStageOneTutorial, slottedModuleCount]
  );

  const handleHangarAssignCubeCell = useCallback(
    (cellIndex: number, cubeId: string) => {
      const wasEmpty = !loadout.defenseGrid.cells[cellIndex];
      const nextSlottedCount = slottedCubeCount + (wasEmpty ? 1 : 0);
      const nextCargoCount = Math.max(0, loadout.cubeCargo.length - (wasEmpty ? 1 : 0));
      loadout.assignCubeCell(cellIndex, cubeId);
      if (showDefenseTutorial) {
        setDefenseTutorialCubePlaced(true);
        if (nextSlottedCount >= 1 || nextCargoCount === 0) {
          markDefenseTutorialCompleted();
        }
      }
    },
    [
      loadout,
      markDefenseTutorialCompleted,
      showDefenseTutorial,
      slottedCubeCount,
    ]
  );

  const handleHangarQuickEquipCube = useCallback(
    (cubeId: string) => {
      const hasEmptyCell = loadout.defenseGrid.cells.some((c) => !c);
      const nextSlottedCount = slottedCubeCount + (hasEmptyCell ? 1 : 0);
      const nextCargoCount = Math.max(
        0,
        loadout.cubeCargo.length - (hasEmptyCell ? 1 : 0)
      );
      loadout.quickEquipCube(cubeId);
      if (showDefenseTutorial) {
        setDefenseTutorialCubePlaced(true);
        if (nextSlottedCount >= 1 || nextCargoCount === 0) {
          markDefenseTutorialCompleted();
        }
      }
    },
    [
      loadout,
      markDefenseTutorialCompleted,
      showDefenseTutorial,
      slottedCubeCount,
    ]
  );

  // If the player placed a Power Cube during the Defense tutorial and leaves Hangar
  // (via button, Tab, or Escape), finish the tutorial so the Hangar highlight clears.
  useEffect(() => {
    if (run.phase === 'HANGAR') return;
    if (defenseTutorialCubePlaced) {
      if (showDefenseTutorial) {
        markDefenseTutorialCompleted();
      }
      setDefenseTutorialCubePlaced(false);
    }
  }, [
    defenseTutorialCubePlaced,
    markDefenseTutorialCompleted,
    run.phase,
    showDefenseTutorial,
  ]);

  const handleResetTutorials = useCallback(() => {
    resetAllTutorials();
    setTutorialsJustReset(true);
    setDefenseTutorialCubePlaced(false);
    setArmorTutorialTriggered(false);
    setBulletTipTriggered(false);
  }, [resetAllTutorials]);

  const showFarmingTip =
    saved.playerGuidanceEnabled &&
    !saved.farmingTipDismissed &&
    loadout.clearedStageIds.includes('act1-2');

  const showOrbTutorial =
    !saved.orbTutorialCompleted && getTotalCraftOrbCount(loadout.craftOrbs) > 0;

  const showVoidDecayTutorial =
    !saved.voidDecayTutorialCompleted &&
    Object.keys(loadout.castPlan.slotCalibrationLag ?? {}).length > 0;

  const showBountyShopTutorial =
    !saved.bountyShopTutorialCompleted &&
    Boolean(run.bazaarSession?.warrantOffer);

  const showBountyTutorial =
    !saved.bountyTutorialCompleted &&
    (loadout.activeBounties.length > 0 || getHeldWritCount(loadout.warrantBoard) > 0);

  const selectedStageHasBounty = loadout.activeBounties.some(
    (b) => b.stageId === run.currentSelectedStage.id
  );

  return (
    <SettingsProvider value={settingsState}>
    <main className="fixed inset-0 w-full h-full overflow-hidden bg-[#090E1A]">
      {/* Isolated 60fps Canvas Viewport (always mounted so ref & pools stay clean) */}
      <div className="absolute inset-0 touch-none">
        <canvas
          ref={run.canvasRef}
          className={`block w-full h-full touch-none ${
            run.phase === 'PLAYING' && !saved.autoAimEnabled && !run.isTouchDevice
              ? 'cursor-winghound-reticle'
              : 'cursor-default'
          }`}
        />
      </div>

      {/* Title Screen */}
      {run.phase === 'TITLE_MENU' && (
        <div className="absolute inset-0 z-20">
          <TitleScreen
            hasSavedCampaign={loadout.hasSavedCampaign}
            highestUnlockedAct={loadout.highestUnlockedAct}
            clearedStageCount={loadout.clearedStageIds.length}
            onEnterCampaign={run.openCampaignMap}
            onResetAndStartCampaign={() => {
              loadout.resetCampaign();
              setRecentDefeat(null);
              run.openCampaignMap();
            }}
            isTouchDevice={run.isTouchDevice}
          />
        </div>
      )}

      {/* Campaign Map Hub */}
      {run.phase === 'CAMPAIGN_MAP' && (
        <div className="absolute inset-0 z-20">
          <CampaignMap
            highestUnlockedAct={loadout.highestUnlockedAct}
            clearedStageIds={loadout.clearedStageIds}
            selectedAct={loadout.selectedAct}
            selectedStageId={loadout.selectedStageId}
            totalClears={loadout.totalClears}
            totalKills={loadout.totalKills}
            equippedWeapon={loadout.equippedWeapon}
            castPlan={loadout.castPlan}
            defenseProfile={loadout.defenseProfile}
            cargoCount={loadout.cargo.length}
            defenseCargoCount={loadout.cubeCargo.length + loadout.relicCargo.length}
            brassScrip={loadout.brassScrip}
            activeBounties={loadout.activeBounties}
            maxActiveBounties={loadout.compiledMawBonuses.maxActiveBounties}
            finalMawUnlocked={loadout.finalMawUnlocked}
            mawProgress={loadout.mawProgress}
            unseenMawUnlockCount={loadout.unseenMawUnlockIds.length}
            onOpenFinalMaw={() => {
              setMawModalInitialTab('console');
              setMawModalOpen(true);
            }}
            eternalLightUnlocked={loadout.eternalLightUnlocked}
            eternalLightProgress={loadout.eternalLightProgress}
            onSelectEternalLightCrown={loadout.selectEternalLightCrown}
            onSelectAct={loadout.selectAct}
            onSelectStage={handleSelectStageWithBriefing}
            onLaunchStage={handleLaunchStageWithBriefing}
            onOpenHangar={run.openHangarFromMap}
            onReturnTitle={run.returnTitle}
            onResetCampaign={() => {
              loadout.resetCampaign();
              run.dismissSortieDebrief();
              setRecentDefeat(null);
              setMawModalOpen(false);
              setPendingBriefing(null);
            }}
            onDevJumpAct={(actNum) => {
              loadout.applyDevActJump(actNum);
              run.dismissSortieDebrief();
              setRecentDefeat(null);
            }}
            onDevJumpDark={(depth) => {
              loadout.applyDevDarkJump(depth);
              run.dismissSortieDebrief();
              setRecentDefeat(null);
            }}
            onDevUnlockFinalMaw={handleDevUnlockFinalMaw}
            onDevUnlockEternalLight={handleDevUnlockEternalLight}
            onDevGrantAllRelicsAndSeals={handleDevGrantAllRelicsAndSeals}
            onDevFightBoss={handleDevFightBoss}
            onDevFightTier2Boss={handleDevFightTier2Boss}
            onDevFightNyx={handleDevFightNyx}
            onDevFightCharybdis={handleDevFightCharybdis}
            onDevFightSolarius={handleDevFightSolarius}
            onDevSpawnBounty={handleDevSpawnBounty}
            onDevGrantWrit={handleDevGrantWrit}
            onDevAddStanding={() => loadout.devAddStandingToAll(20)}
            onDevJumpCaseStep={(fileId, stepIndex) => {
              setRecentDefeat(null);
              loadout.devJumpToCaseFileStep(fileId, stepIndex);
              setWarrantBoardOpen(true);
            }}
            onDevServeCaseFinale={() => {
              // Dev: fly the accepted authored contract straight into its finale (e.g. the Rook duel).
              const c = loadout.activeBounties.find((b) => b.caseStepId);
              if (!c) return;
              setRecentDefeat(null);
              run.launchStage(getStageById(c.stageId), { startAtFinaleWave: true });
            }}
            onDevCompleteCaseFiles={() => {
              setRecentDefeat(null);
              loadout.devCompleteAllCaseFiles();
              setWarrantBoardOpen(true);
            }}
            warrantBoardEntry={
              warrantBoardVisible
                ? {
                    sealedWrits: loadout.warrantBoard.sealedWrits,
                    pendingWrits: loadout.warrantBoard.pendingWrits.length,
                    onOpen: () => setWarrantBoardOpen(true),
                  }
                : null
            }
            onDevGrantTestOrbs={loadout.grantTestCraftOrbs}
            onDevGrantForgeNote={(id) => loadout.recoverForgeNote(id, 'dev')}
            forgeNotesRecovered={loadout.forgeProgress.notesRecovered}
            onDevGrantForgeKit={loadout.grantDevForgeKit}
            onDevGrantExperimentalKit={loadout.grantExperimentalOrdnanceKit}
            onDevGrantMythicKit={loadout.grantMythicPrototypeKit}
            onResetTutorials={handleResetTutorials}
            showBountyTutorial={showBountyTutorial}
            onDismissBountyTutorial={markBountyTutorialCompleted}
            playtestRecordCount={playtestLog.recordCount}
            uploadedSessionCount={playtestLog.uploadedSessionCount}
            lastUploadError={playtestLog.lastUploadError}
            onExportPlaytestMd={playtestLog.exportMarkdown}
            onExportPlaytestJson={playtestLog.exportJson}
            onClearPlaytestLog={playtestLog.clearRecords}
            showFarmingTip={showFarmingTip}
            onDismissFarmingTip={dismissFarmingTip}
            farmingRecommendation={mapFarmingRecommendation}
            onDismissRecommendation={
              mapFarmingRecommendation
                ? () =>
                    setDismissedRecKey(
                      `${run.currentSelectedStage.id}:${mapFarmingRecommendation.recommendedStage.id}:${mapFarmingRecommendation.gapKind}`
                    )
                : undefined
            }
            lastSortieDebrief={run.lastSortieDebrief}
            stageLootCount={loadout.stageLootLog.length}
            onDismissDebrief={run.dismissSortieDebrief}
            sortieMode={run.sortieMode}
            showBulletVisibilityTip={showBulletVisibilityTip}
            onDismissBulletVisibilityTip={dismissBulletVisibilityTip}
            onChangeSortieMode={run.setSortieMode}
          />
        </div>
      )}

      {/* Low-Occlusion Combat HUD */}
      {(run.phase === 'PLAYING' ||
        run.phase === 'HANGAR' ||
        run.phase === 'BAZAAR' ||
        run.phase === 'PAUSED') && (() => {
        const activeSandboxOverride =
          run.isSandboxRun && sandboxOverrideLoadout ? sandboxOverrideLoadout : null;
        return (
          <HudOverlay
            hud={run.hud}
            onBriefingVisibleChange={run.setChatterHeld}
            weapon={activeSandboxOverride?.weapon ?? loadout.equippedWeapon}
            openSlots={activeSandboxOverride?.openSlots ?? loadout.openSlots}
            castPlan={activeSandboxOverride?.castPlan ?? loadout.castPlan}
            sortieMode={run.sortieMode}
            muted={saved.muted}
            autoAimEnabled={saved.autoAimEnabled}
            isTouchDevice={run.isTouchDevice}
            toasts={run.toasts}
            onOpenHangar={handleOpenHangarMidRun}
            onOpenBazaar={run.bazaarSession ? run.openBazaar : undefined}
            onAdvanceBazaarWave={run.advanceWaveFromBazaar}
            onTogglePause={run.togglePause}
            onToggleMute={toggleMute}
            onFinishBossLootEarly={run.finishBossLootEarly}
            showTutorial={showStageOneTutorial}
            onSkipTutorial={markTutorialCompleted}
            showDefenseTutorial={showDefenseTutorial}
            onSkipDefenseTutorial={markDefenseTutorialCompleted}
            showArmorTutorial={showArmorTutorial}
            onDismissArmorTutorial={markArmorTutorialCompleted}
            showBulletVisibilityTip={showBulletVisibilityTip}
            onDismissBulletVisibilityTip={dismissBulletVisibilityTip}
            isPlaying={run.phase === 'PLAYING'}
            activeChatter={run.activeChatter}
            onDismissChatter={run.dismissChatter}
            onSandboxJumpPhase={run.jumpSandboxBossPhase}
            onSandboxRestart={run.restartSandboxBoss}
            onContinueMawDeeper={run.continueMawAfterBoss}
            onExtractFromMaw={run.extractFromMaw}
            showExtraDetails={saved.showExtraDetails}
          />
        );
      })()}

      {/* Gilded Baron Bazaar Modal */}
      {run.phase === 'BAZAAR' && run.bazaarSession && (
        <BazaarModal
          session={run.bazaarSession}
          brassScrip={loadout.brassScrip}
          activeBountiesCount={loadout.activeBounties.length}
          maxActiveBounties={loadout.compiledMawBonuses.maxActiveBounties}
          heldWrits={getHeldWritCount(loadout.warrantBoard)}
          maxHeldWrits={MAX_HELD_WRITS}
          weapons={loadout.weapons}
          equippedWeapon={loadout.equippedWeapon}
          cargo={loadout.cargo}
          cubeCargo={loadout.cubeCargo}
          onBuyOffer={run.buyBazaarOffer}
          onBuyWarrant={run.buyBazaarWarrant}
          onReroll={run.rerollBazaar}
          onScrapWeapon={loadout.scrapWeapon}
          onScrapModule={loadout.scrapModule}
          onScrapCube={loadout.scrapCube}
          onToggleWeaponLock={loadout.toggleWeaponLock}
          onToggleModuleLock={loadout.toggleModuleLock}
          onToggleCubeLock={loadout.toggleCubeLock}
          onBulkScrap={loadout.bulkScrapSpare}
          onClose={run.closeBazaar}
          onDepartNextWave={run.advanceWaveFromBazaar}
          showExtraDetails={saved.showExtraDetails}
          showBountyShopTutorial={showBountyShopTutorial}
          onDismissBountyShopTutorial={markBountyShopTutorialCompleted}
          onSkipBountyTutorial={() => {
            markBountyShopTutorialCompleted();
            markBountyTutorialCompleted();
          }}
          craftOrbs={loadout.craftOrbs}
          forgeNotes={loadout.forgeProgress.notesRecovered}
          preferredClient={loadout.preferredClient}
          onForgeSwap={loadout.performForgeSwap}
        />
      )}

      {/* Campaign Base or Mid-Stage Hangar & Ordnance/Defense Workbench */}
      {(run.phase === 'PREFLIGHT' || run.phase === 'HANGAR') && (() => {
        const inspectSandboxOverride =
          run.phase === 'HANGAR' && run.isSandboxRun && sandboxOverrideLoadout
            ? sandboxOverrideLoadout
            : null;
        return (
        <HangarModal
          mode={run.hangarModalMode}
          isMidStageHangar={run.isMidStageHangar}
          sortieMode={run.sortieMode}
          areaLevel={
            run.phase === 'PREFLIGHT'
              ? run.currentSelectedStage.areaLevel
              : run.hud.waveEnemyLevel
          }
          brassScrip={loadout.brassScrip}
          weapons={
            inspectSandboxOverride ? [inspectSandboxOverride.weapon] : loadout.weapons
          }
          equippedWeapon={inspectSandboxOverride?.weapon ?? loadout.equippedWeapon}
          openSlots={inspectSandboxOverride?.openSlots ?? loadout.openSlots}
          weaponLoadouts={loadout.weaponLoadouts}
          cargo={loadout.cargo}
          castPlan={inspectSandboxOverride?.castPlan ?? loadout.castPlan}
          defenseGrid={inspectSandboxOverride?.defenseGrid ?? loadout.defenseGrid}
          cubeCargo={loadout.cubeCargo}
          equippedRelics={
            inspectSandboxOverride?.equippedRelics ?? loadout.equippedRelics
          }
          relicCargo={loadout.relicCargo}
          defenseProfile={
            inspectSandboxOverride?.defenseProfile ?? loadout.defenseProfile
          }
          onSelectWeapon={loadout.selectWeapon}
          onAssignSlot={handleHangarAssignSlot}
          onSwapSlots={handleHangarSwapSlots}
          onUnequipSlot={loadout.unequipSlot}
          onQuickEquipModule={handleHangarQuickEquipModule}
          onToggleWeaponLock={loadout.toggleWeaponLock}
          onToggleModuleLock={loadout.toggleModuleLock}
          onToggleCubeLock={loadout.toggleCubeLock}
          onScrapWeapon={loadout.scrapWeapon}
          onScrapModule={loadout.scrapModule}
          onScrapCube={loadout.scrapCube}
          onAssignCubeCell={handleHangarAssignCubeCell}
          onSwapCubeCells={loadout.swapCubeCells}
          onUnequipCubeCell={loadout.unequipCubeCell}
          onQuickEquipCube={handleHangarQuickEquipCube}
          onAssignRelicSlot={loadout.assignRelicSlot}
          onUnequipRelicSlot={loadout.unequipRelicSlot}
          onQuickEquipRelic={loadout.quickEquipRelic}
          solarSeals={loadout.eternalLightProgress.solarSeals}
          eternalLightUnlocked={loadout.eternalLightUnlocked}
          finalMawUnlocked={loadout.finalMawUnlocked}
          highestUnlockedAct={loadout.highestUnlockedAct}
          onToggleRelicLock={loadout.toggleRelicLock}
          onSalvageRelicForSeals={loadout.salvageRelicForSeals}
          onAwakenRelic={loadout.awakenKeystoneRelic}
          onEtchRelicImprints={loadout.etchKeystoneRelicImprints}
          playerGuidanceEnabled={saved.playerGuidanceEnabled}
          onDisablePlayerGuidance={() => setPlayerGuidanceEnabled(false)}
          onClose={run.closeHangar}
          launchLabel={
            selectedStageHasBounty
              ? `Launch Bounty (${run.currentSelectedStage.code})`
              : `Launch ${run.currentSelectedStage.code}`
          }
          onLaunchSortie={
            run.phase === 'PREFLIGHT' && canLaunchSelectedFromPreflight
              ? () => handleLaunchStageWithBriefing(run.currentSelectedStage)
              : undefined
          }
          showOrdnanceTutorial={showStageOneTutorial}
          onSkipOrdnanceTutorial={markTutorialCompleted}
          showDefenseTutorial={showDefenseTutorial}
          onSkipDefenseTutorial={markDefenseTutorialCompleted}
          craftOrbs={loadout.craftOrbs}
          forgeUnlocked={loadout.forgeUnlocked}
          showOrbTutorial={showOrbTutorial}
          onDismissOrbTutorial={markOrbTutorialCompleted}
          showVoidDecayTutorial={showVoidDecayTutorial}
          onDismissVoidDecayTutorial={markVoidDecayTutorialCompleted}
          onApplyCraftOrbToWeapon={loadout.applyCraftOrbToWeapon}
          onApplyCraftOrbToLockedSlot={loadout.applyCraftOrbToLockedSlot}
          onApplyCraftOrbToModule={loadout.applyCraftOrbToModule}
          onApplyCraftOrbLockUpgrade={loadout.applyCraftOrbLockUpgrade}
          onApplyCraftOrbToCube={loadout.applyCraftOrbToCube}
          forgeV2={{
            context: loadout.forgeContext,
            brassScrip: loadout.brassScrip,
            pendingCalibration: loadout.forgeProgress.pendingCalibration,
            onStartCalibration: loadout.startCalibration,
            onResolveCalibration: loadout.resolveCalibration,
            onApplyGraft: loadout.applyGraft,
            onApplyInfusion: loadout.applyInfusion,
            onApplyMasterwork: loadout.applyMasterwork,
          }}
          showExtraDetails={saved.showExtraDetails}
        />
        );
      })()}

      {/* The Final Maw Console & Abyssal Refit Ledger */}
      {run.phase === 'CAMPAIGN_MAP' && mawModalOpen && (
        <FinalMawModal
          mawProgress={loadout.mawProgress}
          compiledBonuses={loadout.compiledMawBonuses}
          highestDefeatedCrown={loadout.eternalLightProgress.highestDefeatedCrown}
          unseenMawUnlockIds={loadout.unseenMawUnlockIds}
          eternalLightUnlocked={loadout.eternalLightUnlocked}
          onEnterEternalLight={handleEnterEternalLight}
          onSelectStartDepth={loadout.selectMawStartDepth}
          onSelectTauntTier={loadout.selectMawTauntTier}
          onToggleCatalyst={loadout.toggleMawCatalyst}
          onMarkUnlocksSeen={loadout.markMawUnlocksSeen}
          onPurchaseUpgrade={loadout.purchaseMawUpgrade}
          onLaunchDescent={handleLaunchMawWithBriefing}
          activeBounties={loadout.activeBounties}
          maxAttempts={getBountyMaxAttempts(loadout.compiledMawBonuses)}
          onServeContract={(stageId) => {
            setMawModalOpen(false);
            handleLaunchStageWithBriefing(getStageById(stageId));
          }}
          onOpenHangar={() => {
            setMawModalOpen(false);
            run.openHangarFromMap();
          }}
          onClose={() => setMawModalOpen(false)}
          initialTab={mawModalInitialTab}
        />
      )}

      {/* Once-Per-Realm Air-Mail Briefing Dispatch Card */}
      {pendingBriefing && (
        <AirMailBriefingModal
          briefing={pendingBriefing.briefing}
          onProceed={handleProceedPendingBriefing}
          onCancel={() => setPendingBriefing(null)}
        />
      )}

      {/* Warrant Board (Campaign Map only) */}
      {warrantBoardOpen && run.phase === 'CAMPAIGN_MAP' && (
        <WarrantBoardModal
          board={loadout.warrantBoard}
          activeBounties={loadout.activeBounties}
          maxActiveBounties={getMaxActiveBounties(loadout.compiledMawBonuses)}
          maxAttempts={getBountyMaxAttempts(loadout.compiledMawBonuses)}
          brassScrip={loadout.brassScrip}
          rerouteCost={getRerouteCost(loadout.warrantFrontierLevel)}
          burnRefund={getBurnRefund(loadout.warrantFrontierLevel, loadout.compiledMawBonuses)}
          onClose={() => setWarrantBoardOpen(false)}
          onUnseal={() => {
            const res = loadout.unsealSealedWrit();
            // Rook's Tips (§5.3a): he introduces the extra offer over the radio.
            if (res.ok && res.rookTip) {
              run.enqueueChatter(
                getRookTipChatter(FACTIONS[res.rookTip.factionId].shortName, res.rookTip.markName)
              );
            }
            return res;
          }}
          caseFileViews={loadout.caseFileViews}
          onAcceptCaseStep={(stepId, secondary) => {
            const res = loadout.acceptCaseFileStep(stepId, secondary);
            if (res.ok && showBountyTutorial) markBountyTutorialCompleted();
            return res;
          }}
          onAccept={(writId, offerId, chosen) => {
            const res = loadout.acceptWarrantOffer(writId, offerId, chosen);
            if (res.ok && showBountyTutorial) markBountyTutorialCompleted();
            return res;
          }}
          onBurn={loadout.burnBountyContract}
          onReroute={loadout.rerouteWarrantWrit}
          onBuyRequisition={loadout.buyRequisition}
          onLocate={locateWarrantStage}
          appraise={appraiseWarrantOffer}
          craftOrbs={loadout.craftOrbs}
          forgeNotes={loadout.forgeProgress.notesRecovered}
          preferredClient={loadout.preferredClient}
          onForgeSwap={loadout.performForgeSwap}
          shardYieldMult={loadout.compiledMawBonuses.shardYieldMult}
        />
      )}

      {/* Authored Case File dossier on launch (Phase 5): Launch sortie / Later */}
      {pendingCaseDossier && run.phase === 'CAMPAIGN_MAP' && (
        <WarrantDossierModal
          key={pendingCaseDossier.dossier.id}
          dossier={pendingCaseDossier.dossier}
          onStamp={() => {
            const { dossier, stage } = pendingCaseDossier;
            if (dossier.seenId) loadout.markChatterSeen(dossier.seenId);
            setPendingCaseDossier(null);
            setWarrantBoardOpen(false);
            setMawModalOpen(false);
            run.launchStage(stage);
          }}
          onClose={() => setPendingCaseDossier(null)}
        />
      )}

      {/* Warrant Dossier (pre-sortie only; never shown over combat) */}
      {visibleDossier && (
        <WarrantDossierModal
          key={visibleDossier.id}
          dossier={visibleDossier}
          onStamp={() => dismissDossier(visibleDossier, true)}
          onClose={() => dismissDossier(visibleDossier, false)}
        />
      )}

      {needsLandscape && <RotateToLandscapeOverlay />}

      {/* Pause Modal */}
      {run.phase === 'PAUSED' && (
        <EndModal
          mode="paused"
          stage={run.activeStage}
          stats={run.endStats}
          onResume={run.togglePause}
          onReturnMap={run.retreatToCampaignMap}
          onReturnTitle={run.returnTitle}
          showBulletVisibilityTip={showBulletVisibilityTip}
          onDismissBulletVisibilityTip={dismissBulletVisibilityTip}
          isBountyRun={Boolean(run.hud.bountyInfo)}
          bountyRetriesAfterRetreat={
            run.hud.bountyInfo
              ? Math.max(
                  0,
                  (run.hud.bountyInfo.maxAttempts ?? 1) -
                    (run.hud.bountyInfo.attemptNumber ?? 1)
                )
              : 0
          }
          isSandboxRun={run.isSandboxRun}
          onSandboxJumpPhase={run.jumpSandboxBossPhase}
          onSandboxRestart={run.restartSandboxBoss}
        />
      )}

      {/* Final Maw Descent Debrief Modal (Victory Extraction or Defeat in Abyss) */}
      {(run.phase === 'VICTORY' || run.phase === 'GAME_OVER') &&
        run.endStats.mawOutcome && (
          <EndModal
            mode="maw_debrief"
            stage={run.activeStage}
            stats={run.endStats}
            onResume={run.openCampaignMap}
            onReturnMap={run.openCampaignMap}
            onReturnTitle={run.returnTitle}
            onOpenMawConsole={() => {
              run.openCampaignMap();
              setMawModalInitialTab('console');
              setMawModalOpen(true);
            }}
          />
        )}

      {/* The Eternal Light Spire Debrief Modal (Victory Clear or Defeat on Spire) */}
      {(run.phase === 'VICTORY' || run.phase === 'GAME_OVER') &&
        run.endStats.lightOutcome && (() => {
          const nextStage = getNextStageConfig(run.activeStage);
          const nextRequiresMissingSignet =
            Boolean(nextStage.isEternalLight) &&
            isApexSolariusStage(nextStage.lightStageIndex ?? 0) &&
            loadout.mawProgress.solarSignets < 1;
          const retryRequiresMissingSignet =
            Boolean(run.activeStage.isEternalLight) &&
            isApexSolariusStage(run.activeStage.lightStageIndex ?? 0) &&
            loadout.mawProgress.solarSignets < 1;
          const canAdvanceNext =
            run.endStats.lightOutcome.cleared &&
            nextStage.id !== run.activeStage.id &&
            !nextRequiresMissingSignet;
          return (
            <EndModal
              mode="light_debrief"
              stage={run.activeStage}
              stats={run.endStats}
              solarSignets={loadout.mawProgress.solarSignets}
              onResume={run.openCampaignMap}
              onReturnMap={run.openCampaignMap}
              onReturnTitle={run.returnTitle}
              nextLightStageLabel={
                canAdvanceNext ? `Ascend to ${nextStage.code}` : undefined
              }
              onLaunchNextLightStage={
                canAdvanceNext
                  ? () => {
                      if (nextStage.lightCrown) {
                        loadout.selectEternalLightCrown(nextStage.lightCrown);
                      }
                      loadout.selectStage(nextStage.id);
                      run.launchStage(nextStage);
                    }
                  : undefined
              }
              onRetryLightStage={
                retryRequiresMissingSignet
                  ? undefined
                  : () => run.launchStage(run.activeStage)
              }
              onOpenMawConsole={() => {
                run.openCampaignMap();
                setMawModalInitialTab(
                  (run.endStats.lightOutcome?.newlyUnlockedMawIds?.length ?? 0) > 0
                    ? 'ledger'
                    : 'console'
                );
                setMawModalOpen(true);
              }}
              onOpenHangarFromDebrief={() => {
                run.openCampaignMap();
                run.openHangarFromMap();
              }}
            />
          );
        })()}

      {/* Standard / Endless Dark / Bounty Defeat Screen */}
      {run.phase === 'GAME_OVER' &&
        !run.endStats.mawOutcome &&
        !run.endStats.lightOutcome && (
          <EndModal
            mode="defeat"
            stage={run.activeStage}
            stats={run.endStats}
            onResume={run.openCampaignMap}
            onReturnMap={run.openCampaignMap}
            onReturnTitle={run.returnTitle}
            onRetryStage={
              run.endStats.bountyOutcome &&
              !run.endStats.bountyOutcome.contractPreserved
                ? undefined
                : () => run.launchStage(run.activeStage)
            }
            onOpenHangarFromDebrief={() => {
              run.openCampaignMap();
              run.openHangarFromMap();
            }}
          />
        )}

      {/* Keep ongoing Cockpit Radio Chatter visible & finishing cleanly when returning to Map after Boss Clear */}
      {run.phase === 'CAMPAIGN_MAP' && run.activeChatter && (
        <div className="pointer-events-none fixed bottom-4 right-4 z-40 max-w-[calc(100vw-24px)] sm:max-w-[412px]">
          <RadioChatterOverlay
            chatter={run.activeChatter}
            isTouchDevice={run.isTouchDevice}
            onDismiss={run.dismissChatter}
          />
        </div>
      )}
    </main>
    </SettingsProvider>
  );
}
