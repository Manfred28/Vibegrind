/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CampaignMap } from './components/CampaignMap';
import { EndModal } from './components/EndModal';
import { HangarModal } from './components/HangarModal';
import { HudOverlay } from './components/HudOverlay';
import { TitleScreen } from './components/TitleScreen';
import { isStageUnlocked } from './game/campaign';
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
  } = useSavedProgress();

  const loadout = useSortieLoadout();

  const run = useWinghoundEngine({
    visualSettings,
    castPlan: loadout.castPlan,
    defenseProfile: loadout.defenseProfile,
    ownedRelicIds: loadout.ownedRelicIds,
    selectedStageId: loadout.selectedStageId,
    recordHighScores,
    toggleMute,
    markCampaignActive: loadout.markCampaignActive,
    recordPendingLoot: loadout.recordPendingLoot,
    bankPendingStageLoot: loadout.bankPendingStageLoot,
    discardPendingStageLoot: loadout.discardPendingStageLoot,
    recordStageClear: loadout.recordStageClear,
  });

  const canLaunchSelectedFromPreflight = isStageUnlocked(
    run.currentSelectedStage,
    loadout.highestUnlockedAct,
    loadout.clearedStageIds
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
            defenseCargoCount={loadout.cubeCargo.length + loadout.relicCargo.length}
            onSelectAct={loadout.selectAct}
            onSelectStage={loadout.selectStage}
            onLaunchStage={run.launchStage}
            onOpenHangar={run.openHangarFromMap}
            onReturnTitle={run.returnTitle}
            onResetCampaign={loadout.resetCampaign}
            onDevJumpAct={loadout.applyDevActJump}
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
          isTouchDevice={run.isTouchDevice}
          touchFocus={run.touchFocus}
          toasts={run.toasts}
          visualSettings={visualSettings}
          onOpenHangar={run.openHangarMidRun}
          onTogglePause={run.togglePause}
          onToggleMute={toggleMute}
          onToggleProjectileOutlines={toggleProjectileOutlines}
          onChangePlayerOpacity={changePlayerOpacity}
          onToggleTouchFocus={run.toggleTouchFocus}
          onFinishBossLootEarly={run.finishBossLootEarly}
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
          pendingStageLoot={loadout.pendingStageLoot}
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
          bankedLoot={run.lastBankedLoot}
          pendingLootCount={loadout.pendingStageLoot.length}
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
        />
      )}
    </main>
  );
}
