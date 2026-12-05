/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BazaarModal } from './components/BazaarModal';
import { CampaignMap } from './components/CampaignMap';
import { EndModal } from './components/EndModal';
import { HangarModal } from './components/HangarModal';
import { HudOverlay } from './components/HudOverlay';
import { RadioChatterOverlay } from './components/RadioChatterOverlay';
import { TitleScreen } from './components/TitleScreen';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { evaluateBuildForAct } from './game/balanceAnalyzer';
import {
  getEndlessDarkStageConfig,
  getHighestUnlockedDarkStage,
  getStageById,
  getStageConfig,
  isEndlessDarkUnlocked,
  isStageUnlocked,
  StageConfig,
} from './game/campaign';
import { getTotalCraftOrbCount } from './game/craftOrbs';
import { computeFarmingRecommendation } from './game/farmingAdvisor';
import type { PlaytestStageRecord } from './game/playtestTypes';
import type { BountyVariant } from './game/types';
import { usePlaytestLogger } from './hooks/usePlaytestLogger';
import { useSavedProgress } from './hooks/useSavedProgress';
import { useSortieLoadout } from './hooks/useSortieLoadout';
import { useWinghoundEngine } from './hooks/useWinghoundEngine';

interface RecentDefeatSnapshot {
  stageId: string;
  waveReached: number;
  totalWaves: number;
  damageTakenHull: number;
  hitsTaken: number;
  durationSec: number;
}

export default function App() {
  const {
    saved,
    visualSettings,
    recordHighScores,
    toggleMute,
    toggleMusicMute,
    toggleProjectileOutlines,
    changePlayerOpacity,
    toggleAutoAim,
    markTutorialCompleted,
    markDefenseTutorialCompleted,
    markOrbTutorialCompleted,
    dismissFarmingTip,
    dismissBulletVisibilityTip,
    toggleTelemetry,
    toggleRadioChatter,
  } = useSavedProgress();

  const loadout = useSortieLoadout();
  const playtestLog = usePlaytestLogger(saved.telemetryEnabled);
  const [recentDefeat, setRecentDefeat] = useState<RecentDefeatSnapshot | null>(null);
  const [dismissedRecKey, setDismissedRecKey] = useState<string | null>(null);
  const [bulletTipTriggered, setBulletTipTriggered] = useState(false);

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
    (stage: StageConfig) => {
      const slottedModules = [
        ...Object.values(loadout.equippedWeapon.lockedSlots),
        ...Object.values(loadout.openSlots),
      ].filter((m): m is NonNullable<typeof m> => m !== null && m !== undefined);
      const slottedCubes = loadout.defenseGrid.cells.filter((c) => c !== null);
      const allLevels = [
        loadout.equippedWeapon.itemLevel,
        ...slottedModules.map((m) => m.itemLevel),
        ...slottedCubes.map((c) => c.itemLevel),
      ];
      const avgLoadoutIlvl =
        allLevels.reduce((s, n) => s + n, 0) / Math.max(1, allLevels.length);
      const actEval = evaluateBuildForAct(
        loadout.castPlan,
        loadout.equippedWeapon,
        stage.actNumber,
        stage.stageIndex,
        {
          areaLevelOverride: stage.areaLevel,
          isEndlessDark: Boolean(stage.isEndlessDark),
        }
      );
      const loadoutSummary = `${loadout.equippedWeapon.name} (Lv${loadout.equippedWeapon.itemLevel}/${loadout.equippedWeapon.totalSlots}s) · ${slottedModules.length}mod · ${slottedCubes.length}cube`;
      return {
        loadoutSummary,
        weaponIlvl: loadout.equippedWeapon.itemLevel,
        avgLoadoutIlvl,
        buildTier: actEval.tier,
        buildDps: actEval.singleTargetDps,
      };
    },
    [
      loadout.castPlan,
      loadout.defenseGrid.cells,
      loadout.equippedWeapon,
      loadout.openSlots,
    ]
  );

  const endlessDarkUnlocked = isEndlessDarkUnlocked(loadout.clearedStageIds);
  const highestUnlockedDarkDepth = Math.max(
    1,
    getHighestUnlockedDarkStage(loadout.clearedStageIds)
  );

  const getBuildTierForFrontier = useCallback(
    (frontierLevel: number): 'S' | 'A' | 'B' | 'C' | 'D' => {
      const ev = evaluateBuildForAct(
        loadout.castPlan,
        loadout.equippedWeapon,
        5,
        1,
        {
          areaLevelOverride: frontierLevel,
          isEndlessDark: true,
        }
      );
      return ev.tier === 'S+' ? 'S' : ev.tier;
    },
    [loadout.castPlan, loadout.equippedWeapon]
  );

  const run = useWinghoundEngine({
    visualSettings,
    autoAimEnabled: saved.autoAimEnabled,
    radioChatterEnabled: saved.radioChatterEnabled,
    castPlan: loadout.castPlan,
    equippedWeapon: loadout.equippedWeapon,
    defenseProfile: loadout.defenseProfile,
    ownedRelicIds: loadout.ownedRelicIds,
    selectedStageId: loadout.selectedStageId,
    baronSeenInActs: loadout.baronSeenInActs,
    baronDryStagesInAct: loadout.baronDryStagesInAct,
    seenChatterIds: loadout.seenChatterIds,
    activeBounties: loadout.activeBounties,
    firstBountyOrbAwarded: loadout.firstBountyOrbAwarded,
    highestUnlockedDarkDepth,
    isEndlessDarkUnlocked: endlessDarkUnlocked,
    getBuildTierForFrontier,
    stampNewBounty: loadout.stampNewBounty,
    consumeBountyContract: loadout.consumeBountyContract,
    commitBountyEscrow: loadout.commitBountyEscrow,
    markFirstBountyOrbAwarded: loadout.markFirstBountyOrbAwarded,
    recordBaronCrackedForAmbush: loadout.recordBaronCrackedForAmbush,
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
    getLoadoutTelemetryMeta,
    onRecordStageTelemetry: handleRecordStageTelemetry,
  });

  const slottedModuleCount =
    Object.values(loadout.equippedWeapon.lockedSlots).filter(Boolean).length +
    Object.values(loadout.openSlots).filter(Boolean).length;
  const slottedCubeCount = loadout.defenseGrid.cells.filter(Boolean).length;

  // Reliably auto-clear Stage 1-1 Ordnance tutorial as soon as player slots a 2nd module (any slot/swap) or clears 1-1
  useEffect(() => {
    if (
      !saved.tutorialCompleted &&
      (slottedModuleCount >= 2 || loadout.clearedStageIds.includes('act1-1'))
    ) {
      markTutorialCompleted();
    }
  }, [
    loadout.clearedStageIds,
    markTutorialCompleted,
    saved.tutorialCompleted,
    slottedModuleCount,
  ]);

  // Reliably auto-clear Defense Bay tutorial once player slots their synergy pair (2+ cubes) or clears Stage 1-2
  useEffect(() => {
    if (
      !saved.defenseTutorialCompleted &&
      (slottedCubeCount >= 2 ||
        (slottedCubeCount >= 1 &&
          loadout.cubeCargo.length === 0 &&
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
  ]);

  const handleOpenHangarMidRun = useCallback(() => {
    run.openHangarMidRun();
  }, [run]);

  const handleLaunchFarmStage = useCallback(
    (farmStage: StageConfig) => {
      if (!farmStage.isEndlessDark && farmStage.actNumber !== loadout.selectedAct) {
        loadout.selectAct(farmStage.actNumber);
      }
      loadout.selectStage(farmStage.id);
      run.launchStage(farmStage);
    },
    [loadout, run]
  );

  const handleDevFightBoss = useCallback(
    (actNumber: number, equipActBuild: boolean) => {
      const bossStage = getStageConfig(actNumber, 4);
      setRecentDefeat(null);
      if (equipActBuild) {
        const freshLoadout = loadout.applyDevActJump(actNumber, bossStage.id);
        run.launchStage(bossStage, {
          startAtFinaleWave: true,
          overrideLoadout: freshLoadout,
        });
      } else {
        loadout.selectStage(bossStage.id);
        run.launchStage(bossStage, { startAtFinaleWave: true });
      }
    },
    [loadout, run]
  );

  const handleDevFightNyx = useCallback(
    (depth: 10 | 20 | 30 | 40 | 50, equipBuild: boolean) => {
      const bossStage = getEndlessDarkStageConfig(depth);
      setRecentDefeat(null);
      if (equipBuild) {
        const freshLoadout = loadout.applyDevDarkJump(depth, bossStage.id);
        run.launchStage(bossStage, {
          startAtFinaleWave: true,
          overrideLoadout: freshLoadout,
        });
      } else {
        loadout.selectStage(bossStage.id);
        run.launchStage(bossStage, { startAtFinaleWave: true });
      }
    },
    [loadout, run]
  );

  const handleDevSpawnBounty = useCallback(
    (variant: BountyVariant) => {
      setRecentDefeat(null);
      let forcedStageId: string | undefined;
      if (loadout.clearedStageIds.length === 0) {
        loadout.applyDevDarkJump(1, 'act1-1');
        forcedStageId = 'act1-1';
      }
      const created = loadout.stampNewBounty({
        forcedVariant: variant,
        forcedStageId,
        source: 'dev',
        allowReplaceWhenForced: true,
      });
      if (created) {
        const stageCfg = getStageById(created.stageId);
        if (!stageCfg.isEndlessDark) {
          loadout.selectAct(stageCfg.actNumber);
        }
        loadout.selectStage(stageCfg.id);
      }
    },
    [loadout]
  );

  const defeatFarmingRecommendation = useMemo(() => {
    if (run.phase !== 'GAME_OVER') return null;
    return computeFarmingRecommendation({
      targetStage: run.activeStage,
      highestUnlockedAct: loadout.highestUnlockedAct,
      clearedStageIds: loadout.clearedStageIds,
      equippedWeapon: loadout.equippedWeapon,
      openSlots: loadout.openSlots,
      castPlan: loadout.castPlan,
      defenseGrid: loadout.defenseGrid,
      defenseProfile: loadout.defenseProfile,
      lastDefeatStats: recentDefeat ?? {
        stageId: run.activeStage.id,
        waveReached: run.endStats.waveReached,
        totalWaves: run.activeStage.totalWaves,
        damageTakenHull: run.endStats.damageTakenHull ?? 0,
        hitsTaken: run.endStats.hitsTaken ?? 0,
        durationSec: run.endStats.durationSec ?? 0,
      },
    });
  }, [
    loadout.castPlan,
    loadout.clearedStageIds,
    loadout.defenseGrid,
    loadout.defenseProfile,
    loadout.equippedWeapon,
    loadout.highestUnlockedAct,
    loadout.openSlots,
    recentDefeat,
    run.activeStage,
    run.endStats,
    run.phase,
  ]);

  const mapFarmingRecommendation = useMemo(() => {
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
  ]);

  const canLaunchSelectedFromPreflight = isStageUnlocked(
    run.currentSelectedStage,
    loadout.highestUnlockedAct,
    loadout.clearedStageIds
  );

  const showStageOneTutorial =
    !saved.tutorialCompleted &&
    slottedModuleCount < 2 &&
    !loadout.clearedStageIds.includes('act1-1');

  const showDefenseTutorial =
    !saved.defenseTutorialCompleted &&
    slottedCubeCount < 2 &&
    (loadout.clearedStageIds.includes('act1-1') || loadout.cubeCargo.length > 0);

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

  const showFarmingTip =
    !saved.farmingTipDismissed && loadout.clearedStageIds.includes('act1-2');

  const showOrbTutorial =
    !saved.orbTutorialCompleted && getTotalCraftOrbCount(loadout.craftOrbs) > 0;

  const selectedStageHasBounty = loadout.activeBounties.some(
    (b) => b.stageId === run.currentSelectedStage.id
  );

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#090E1A]">
      {/* Isolated 60fps Canvas Viewport (always mounted so ref & pools stay clean) */}
      <div className="absolute inset-0 touch-none">
        <canvas
          ref={run.canvasRef}
          className="block w-full h-full cursor-crosshair touch-none"
        />
      </div>

      {/* Title Screen */}
      {run.phase === 'TITLE_MENU' && (
        <div className="absolute inset-0 z-20">
          <TitleScreen
            sortieMode={run.sortieMode}
            onChangeSortieMode={run.setSortieMode}
            hasSavedCampaign={loadout.hasSavedCampaign}
            highestUnlockedAct={loadout.highestUnlockedAct}
            clearedStageCount={loadout.clearedStageIds.length}
            onEnterCampaign={run.openCampaignMap}
            onResetAndStartCampaign={() => {
              loadout.resetCampaign();
              setRecentDefeat(null);
              run.openCampaignMap();
            }}
            saved={saved}
            muted={saved.muted}
            musicMuted={saved.musicMuted}
            isTouchDevice={run.isTouchDevice}
            visualSettings={visualSettings}
            telemetryEnabled={saved.telemetryEnabled}
            radioChatterEnabled={saved.radioChatterEnabled}
            onToggleMute={toggleMute}
            onToggleMusicMute={toggleMusicMute}
            onToggleProjectileOutlines={toggleProjectileOutlines}
            onChangePlayerOpacity={changePlayerOpacity}
            onToggleTelemetry={toggleTelemetry}
            onToggleRadioChatter={toggleRadioChatter}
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
            defenseCargoCount={loadout.cubeCargo.length}
            brassScrip={loadout.brassScrip}
            activeBounties={loadout.activeBounties}
            baronCracksTowardAmbush={loadout.baronCracksTowardAmbush}
            onSelectAct={loadout.selectAct}
            onSelectStage={loadout.selectStage}
            onLaunchStage={run.launchStage}
            onOpenHangar={run.openHangarFromMap}
            onReturnTitle={run.returnTitle}
            onResetCampaign={() => {
              loadout.resetCampaign();
              setRecentDefeat(null);
            }}
            onDevJumpAct={(actNum) => {
              loadout.applyDevActJump(actNum);
              setRecentDefeat(null);
            }}
            onDevJumpDark={(depth) => {
              loadout.applyDevDarkJump(depth);
              setRecentDefeat(null);
            }}
            onDevFightBoss={handleDevFightBoss}
            onDevFightNyx={handleDevFightNyx}
            onDevSpawnBounty={handleDevSpawnBounty}
            onDevGrantTestOrbs={loadout.grantTestCraftOrbs}
            playtestRecordCount={playtestLog.recordCount}
            uploadedSessionCount={playtestLog.uploadedSessionCount}
            lastUploadError={playtestLog.lastUploadError}
            telemetryEnabled={saved.telemetryEnabled}
            onToggleTelemetry={toggleTelemetry}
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
          />
        </div>
      )}

      {/* Low-Occlusion Combat HUD */}
      {(run.phase === 'PLAYING' ||
        run.phase === 'HANGAR' ||
        run.phase === 'BAZAAR' ||
        run.phase === 'PAUSED') && (
        <HudOverlay
          hud={run.hud}
          weapon={loadout.equippedWeapon}
          openSlots={loadout.openSlots}
          castPlan={loadout.castPlan}
          sortieMode={run.sortieMode}
          muted={saved.muted}
          autoAimEnabled={saved.autoAimEnabled}
          isTouchDevice={run.isTouchDevice}
          touchFocus={run.touchFocus}
          toasts={run.toasts}
          onOpenHangar={handleOpenHangarMidRun}
          onOpenBazaar={run.bazaarSession ? run.openBazaar : undefined}
          onAdvanceBazaarWave={run.advanceWaveFromBazaar}
          onTogglePause={run.togglePause}
          onToggleMute={toggleMute}
          onToggleTouchFocus={run.toggleTouchFocus}
          onFinishBossLootEarly={run.finishBossLootEarly}
          showTutorial={showStageOneTutorial}
          onSkipTutorial={markTutorialCompleted}
          showDefenseTutorial={
            showDefenseTutorial &&
            (run.hud.stageId === 'act1-2' || loadout.cubeCargo.length > 0)
          }
          onSkipDefenseTutorial={markDefenseTutorialCompleted}
          showBulletVisibilityTip={showBulletVisibilityTip}
          onDismissBulletVisibilityTip={dismissBulletVisibilityTip}
          activeChatter={run.activeChatter}
          onDismissChatter={run.dismissChatter}
        />
      )}

      {/* Gilded Baron Bazaar Modal */}
      {run.phase === 'BAZAAR' && run.bazaarSession && (
        <BazaarModal
          session={run.bazaarSession}
          brassScrip={loadout.brassScrip}
          activeBountiesCount={loadout.activeBounties.length}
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
          onBulkScrap={loadout.bulkScrapSpare}
          onClose={run.closeBazaar}
          onDepartNextWave={run.advanceWaveFromBazaar}
        />
      )}

      {/* Campaign Base or Mid-Stage Hangar & Ordnance/Defense Workbench */}
      {(run.phase === 'PREFLIGHT' || run.phase === 'HANGAR') && (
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
          weapons={loadout.weapons}
          equippedWeapon={loadout.equippedWeapon}
          openSlots={loadout.openSlots}
          cargo={loadout.cargo}
          castPlan={loadout.castPlan}
          defenseGrid={loadout.defenseGrid}
          cubeCargo={loadout.cubeCargo}
          equippedRelics={loadout.equippedRelics}
          relicCargo={loadout.relicCargo}
          defenseProfile={loadout.defenseProfile}
          onSelectWeapon={loadout.selectWeapon}
          onAssignSlot={loadout.assignSlot}
          onSwapSlots={loadout.swapSlots}
          onUnequipSlot={loadout.unequipSlot}
          onQuickEquipModule={loadout.quickEquipModule}
          onScrapWeapon={loadout.scrapWeapon}
          onScrapModule={loadout.scrapModule}
          onScrapCube={loadout.scrapCube}
          onAssignCubeCell={loadout.assignCubeCell}
          onSwapCubeCells={loadout.swapCubeCells}
          onUnequipCubeCell={loadout.unequipCubeCell}
          onQuickEquipCube={loadout.quickEquipCube}
          onAssignRelicSlot={loadout.assignRelicSlot}
          onUnequipRelicSlot={loadout.unequipRelicSlot}
          onQuickEquipRelic={loadout.quickEquipRelic}
          visualSettings={visualSettings}
          onToggleProjectileOutlines={toggleProjectileOutlines}
          onChangePlayerOpacity={changePlayerOpacity}
          autoAimEnabled={saved.autoAimEnabled}
          onToggleAutoAim={toggleAutoAim}
          radioChatterEnabled={saved.radioChatterEnabled}
          onToggleRadioChatter={toggleRadioChatter}
          onClose={run.closeHangar}
          launchLabel={
            selectedStageHasBounty
              ? `Launch Bounty (${run.currentSelectedStage.code})`
              : `Launch ${run.currentSelectedStage.code}`
          }
          onLaunchSortie={
            run.phase === 'PREFLIGHT' && canLaunchSelectedFromPreflight
              ? () => run.launchStage(run.currentSelectedStage)
              : undefined
          }
          showOrdnanceTutorial={showStageOneTutorial}
          onSkipOrdnanceTutorial={markTutorialCompleted}
          showDefenseTutorial={showDefenseTutorial}
          onSkipDefenseTutorial={markDefenseTutorialCompleted}
          showBulletVisibilityTip={showBulletVisibilityTip}
          onDismissBulletVisibilityTip={dismissBulletVisibilityTip}
          craftOrbs={loadout.craftOrbs}
          showOrbTutorial={showOrbTutorial}
          onDismissOrbTutorial={markOrbTutorialCompleted}
          onApplyCraftOrbToWeapon={loadout.applyCraftOrbToWeapon}
          onApplyCraftOrbToLockedSlot={loadout.applyCraftOrbToLockedSlot}
          onApplyCraftOrbToModule={loadout.applyCraftOrbToModule}
          onApplyCraftOrbLockUpgrade={loadout.applyCraftOrbLockUpgrade}
        />
      )}

      {/* Pause, Stage Cleared, and Shot Down Modals */}
      {(run.phase === 'PAUSED' ||
        run.phase === 'VICTORY' ||
        run.phase === 'GAME_OVER') && (
        <EndModal
          variant={run.phase}
          stage={run.activeStage}
          stats={run.endStats}
          stageLoot={loadout.stageLootLog}
          visualSettings={visualSettings}
          onToggleProjectileOutlines={toggleProjectileOutlines}
          onChangePlayerOpacity={changePlayerOpacity}
          autoAimEnabled={saved.autoAimEnabled}
          onToggleAutoAim={toggleAutoAim}
          musicMuted={saved.musicMuted}
          onToggleMusicMute={toggleMusicMute}
          radioChatterEnabled={saved.radioChatterEnabled}
          onToggleRadioChatter={toggleRadioChatter}
          onResume={run.phase === 'PAUSED' ? run.togglePause : undefined}
          onNextStage={
            run.phase === 'VICTORY' ? run.launchNextStage : undefined
          }
          onOpenHangar={() =>
            run.openHangarFromEnd(
              run.phase === 'VICTORY' ? 'victory' : 'game_over'
            )
          }
          onRetryStage={run.retryActiveStage}
          onReturnMap={run.retreatToCampaignMap}
          onReturnTitle={run.returnTitle}
          onExportStatsMd={playtestLog.exportMarkdown}
          onExportStatsJson={playtestLog.exportJson}
          playtestRecordCount={playtestLog.recordCount}
          showFarmingTip={showFarmingTip}
          onDismissFarmingTip={dismissFarmingTip}
          showBulletVisibilityTip={showBulletVisibilityTip}
          onDismissBulletVisibilityTip={dismissBulletVisibilityTip}
          farmingRecommendation={defeatFarmingRecommendation}
          onLaunchFarmStage={handleLaunchFarmStage}
          isBountyRun={Boolean(run.hud.bountyInfo)}
        />
      )}

      {/* Keep ongoing Cockpit Radio Chatter visible & finishing cleanly on Stage Victory */}
      {run.phase === 'VICTORY' && run.activeChatter && (
        <div className="pointer-events-none fixed bottom-4 right-4 z-40 max-w-[calc(100vw-24px)] sm:max-w-[412px]">
          <RadioChatterOverlay
            chatter={run.activeChatter}
            isTouchDevice={run.isTouchDevice}
            onDismiss={run.dismissChatter}
          />
        </div>
      )}
    </main>
  );
}
