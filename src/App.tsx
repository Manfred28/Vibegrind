/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EndModal } from './components/EndModal';
import { HangarModal } from './components/HangarModal';
import { HudOverlay } from './components/HudOverlay';
import { TitleScreen } from './components/TitleScreen';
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
    recordHighScores,
    toggleMute,
    resetInventoryForFreshRun: loadout.resetInventoryForFreshRun,
    ingestLootDrop: loadout.ingestLootDrop,
  });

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
            onTakeOff={run.takeOffFresh}
            onOpenPreflight={run.openPreflight}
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

      {/* Pre-Flight or Mid-Run Hangar & Ordnance/Defense Workbench */}
      {(run.phase === 'PREFLIGHT' || run.phase === 'HANGAR') && (
        <HangarModal
          mode={run.hangarModalMode}
          sortieMode={run.sortieMode}
          areaLevel={run.phase === 'PREFLIGHT' ? 1 : run.hud.waveEnemyLevel}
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
          useDefenseTestKit={loadout.useDefenseTestKit}
          onToggleDefenseTestKit={
            run.phase === 'PREFLIGHT' ? loadout.toggleDefenseTestKit : undefined
          }
          onSelectWeapon={loadout.selectWeapon}
          onAssignSlot={loadout.assignSlot}
          onSwapSlots={loadout.swapSlots}
          onUnequipSlot={loadout.unequipSlot}
          onQuickEquipModule={loadout.quickEquipModule}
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
          onLaunchSortie={
            run.phase === 'PREFLIGHT' ? run.launchFromPreflight : undefined
          }
        />
      )}

      {/* Pause, Victory, and Game Over Modals */}
      {(run.phase === 'PAUSED' ||
        run.phase === 'VICTORY' ||
        run.phase === 'GAME_OVER') && (
        <EndModal
          variant={run.phase}
          stats={run.endStats}
          visualSettings={visualSettings}
          onToggleProjectileOutlines={toggleProjectileOutlines}
          onChangePlayerOpacity={changePlayerOpacity}
          onResume={run.phase === 'PAUSED' ? run.togglePause : undefined}
          onContinueEndless={
            run.phase === 'VICTORY' ? run.continueEndless : undefined
          }
          onOpenHangar={run.openHangarFromVictory}
          onRestart={run.restartSortie}
          onReturnTitle={run.returnTitle}
        />
      )}
    </main>
  );
}
