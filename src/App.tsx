/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CampaignMap } from './components/CampaignMap';
import { EndModal } from './components/EndModal';
import { HangarModal } from './components/HangarModal';
import { HudOverlay } from './components/HudOverlay';
import { TitleScreen } from './components/TitleScreen';
import { useCallback, useEffect } from 'react';
import { evaluateBuildForAct } from './game/balanceAnalyzer';
import { isStageUnlocked, StageConfig } from './game/campaign';
import { usePlaytestLogger } from './hooks/usePlaytestLogger';
import { useSavedProgress } from './hooks/useSavedProgress';
import { useSortieLoadout } from './hooks/useSortieLoadout';
import { useWinghoundEngine } from './hooks/useWinghoundEngine';

export default function App() {
  const {
    saved,
    visualSettings,
    recordHighScores,
    toggleMute,
    toggleProjectileOutlines,
    changePlayerOpacity,
    toggleAutoAim,
    markTutorialCompleted,
    markDefenseTutorialCompleted,
    dismissFarmingTip,
  } = useSavedProgress();

  const loadout = useSortieLoadout();
  const playtestLog = usePlaytestLogger();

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
        stage.stageIndex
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

  const run = useWinghoundEngine({
    visualSettings,
    autoAimEnabled: saved.autoAimEnabled,
    castPlan: loadout.castPlan,
    defenseProfile: loadout.defenseProfile,
    ownedRelicIds: loadout.ownedRelicIds,
    selectedStageId: loadout.selectedStageId,
    recordHighScores,
    toggleMute,
    toggleAutoAim,
    markCampaignActive: loadout.markCampaignActive,
    collectLootImmediate: loadout.collectLootImmediate,
    clearStageLootLog: loadout.clearStageLootLog,
    recordStageClear: loadout.recordStageClear,
    getLoadoutTelemetryMeta,
    onRecordStageTelemetry: playtestLog.recordStage,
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
        (slottedCubeCount >= 1 && loadout.cubeCargo.length === 0 && loadout.clearedStageIds.includes('act1-2')))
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

  const showFarmingTip =
    !saved.farmingTipDismissed && loadout.clearedStageIds.includes('act1-2');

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
              run.openCampaignMap();
            }}
            saved={saved}
            muted={saved.muted}
            isTouchDevice={run.isTouchDevice}
            visualSettings={visualSettings}
            onToggleMute={toggleMute}
            onToggleProjectileOutlines={toggleProjectileOutlines}
            onChangePlayerOpacity={changePlayerOpacity}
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
            onSelectAct={loadout.selectAct}
            onSelectStage={loadout.selectStage}
            onLaunchStage={run.launchStage}
            onOpenHangar={run.openHangarFromMap}
            onReturnTitle={run.returnTitle}
            onResetCampaign={loadout.resetCampaign}
            onDevJumpAct={loadout.applyDevActJump}
            playtestRecordCount={playtestLog.recordCount}
            onExportPlaytestMd={playtestLog.exportMarkdown}
            onExportPlaytestJson={playtestLog.exportJson}
            onClearPlaytestLog={playtestLog.clearRecords}
            showFarmingTip={showFarmingTip}
            onDismissFarmingTip={dismissFarmingTip}
          />
        </div>
      )}

      {/* Low-Occlusion Combat HUD */}
      {(run.phase === 'PLAYING' ||
        run.phase === 'HANGAR' ||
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
          visualSettings={visualSettings}
          onOpenHangar={handleOpenHangarMidRun}
          onTogglePause={run.togglePause}
          onToggleMute={toggleMute}
          onToggleAutoAim={toggleAutoAim}
          onToggleProjectileOutlines={toggleProjectileOutlines}
          onChangePlayerOpacity={changePlayerOpacity}
          onToggleTouchFocus={run.toggleTouchFocus}
          onFinishBossLootEarly={run.finishBossLootEarly}
          showTutorial={showStageOneTutorial}
          onSkipTutorial={markTutorialCompleted}
          showDefenseTutorial={
            showDefenseTutorial &&
            (run.hud.stageId === 'act1-2' || loadout.cubeCargo.length > 0)
          }
          onSkipDefenseTutorial={markDefenseTutorialCompleted}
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
          onClose={run.closeHangar}
          launchLabel={`Launch ${run.currentSelectedStage.code}`}
          onLaunchSortie={
            run.phase === 'PREFLIGHT' && canLaunchSelectedFromPreflight
              ? () => run.launchStage(run.currentSelectedStage)
              : undefined
          }
          showOrdnanceTutorial={showStageOneTutorial}
          onSkipOrdnanceTutorial={markTutorialCompleted}
          showDefenseTutorial={showDefenseTutorial}
          onSkipDefenseTutorial={markDefenseTutorialCompleted}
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
        />
      )}
    </main>
  );
}
