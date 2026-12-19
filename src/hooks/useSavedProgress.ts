import { useCallback, useEffect, useMemo, useState } from 'react';
import { soundEngine } from '../game/audio';
import {
  clampPlayerOpacity,
  migrateCampaignSave,
  parseSavedProgress,
} from '../game/persistence/saveMigration';
import { STORAGE_KEYS } from '../game/persistence/storageKeys';
import {
  CampaignSaveState,
  RunStats,
  SavedProgress,
  VisualSettings,
} from '../game/types';

function loadSavedProgress(): SavedProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.PROGRESS);
    if (!raw) return parseSavedProgress(null);
    return parseSavedProgress(JSON.parse(raw));
  } catch {
    return parseSavedProgress(null);
  }
}

function saveProgress(progress: SavedProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(progress));
  } catch {
    // Ignore storage quota / iframe restrictions
  }
}

export function loadCampaignSave(): CampaignSaveState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.CAMPAIGN);
    if (!raw) return null;
    return migrateCampaignSave(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveCampaignState(state: CampaignSaveState): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.CAMPAIGN, JSON.stringify(state));
  } catch {
    // Ignore storage quota / iframe restrictions
  }
}

export function clearCampaignSave(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.CAMPAIGN);
  } catch {
    // Ignore storage quota / iframe restrictions
  }
}

export function useSavedProgress() {
  const [saved, setSaved] = useState<SavedProgress>(() => loadSavedProgress());

  const visualSettings = useMemo<VisualSettings>(
    () => ({
      projectileOutlines: saved.projectileOutlines,
      playerProjectileOpacity: saved.playerProjectileOpacity,
      showHitboxCore: saved.showHitboxCore,
    }),
    [saved.projectileOutlines, saved.playerProjectileOpacity, saved.showHitboxCore]
  );

  // Sync mute & music state into SoundEngine on mount & toggle
  useEffect(() => {
    soundEngine.setMuted(saved.muted);
  }, [saved.muted]);

  useEffect(() => {
    soundEngine.setMusicMuted(saved.musicMuted);
  }, [saved.musicMuted]);

  type BooleanProgressKey = {
    [K in keyof SavedProgress]: SavedProgress[K] extends boolean ? K : never;
  }[keyof SavedProgress];

  const toggleSetting = useCallback((key: BooleanProgressKey) => {
    setSaved((prev) => {
      const next: SavedProgress = { ...prev, [key]: !prev[key] };
      saveProgress(next);
      return next;
    });
  }, []);

  const markFlag = useCallback((key: BooleanProgressKey) => {
    setSaved((prev) => {
      if (prev[key]) return prev;
      const next: SavedProgress = { ...prev, [key]: true };
      saveProgress(next);
      return next;
    });
  }, []);

  const recordHighScores = useCallback((stats: RunStats) => {
    setSaved((prev) => {
      const next: SavedProgress = {
        ...prev,
        bestScore: Math.max(prev.bestScore, stats.score),
        bestWave: Math.max(prev.bestWave, stats.waveReached),
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const toggleMute = useCallback(() => toggleSetting('muted'), [toggleSetting]);
  const toggleMusicMute = useCallback(() => toggleSetting('musicMuted'), [toggleSetting]);
  const toggleProjectileOutlines = useCallback(
    () => toggleSetting('projectileOutlines'),
    [toggleSetting]
  );
  const toggleShowHitboxCore = useCallback(() => toggleSetting('showHitboxCore'), [toggleSetting]);
  const toggleAutoAim = useCallback(() => toggleSetting('autoAimEnabled'), [toggleSetting]);
  const toggleTelemetry = useCallback(() => toggleSetting('telemetryEnabled'), [toggleSetting]);
  const toggleRadioChatter = useCallback(
    () => toggleSetting('radioChatterEnabled'),
    [toggleSetting]
  );
  const toggleExperimentalOrdnance = useCallback(
    () => toggleSetting('experimentalOrdnance'),
    [toggleSetting]
  );
  const toggleExperimentalMythics = useCallback(
    () => toggleSetting('experimentalMythics'),
    [toggleSetting]
  );
  const toggleExtraDetails = useCallback(
    () => toggleSetting('showExtraDetails'),
    [toggleSetting]
  );

  const changePlayerOpacity = useCallback((opacity: number) => {
    const clamped = clampPlayerOpacity(opacity);
    setSaved((prev) => {
      const next: SavedProgress = {
        ...prev,
        playerProjectileOpacity: clamped,
        bulletVisibilityTipDismissed: true,
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const markTutorialCompleted = useCallback(() => markFlag('tutorialCompleted'), [markFlag]);
  const markDefenseTutorialCompleted = useCallback(
    () => markFlag('defenseTutorialCompleted'),
    [markFlag]
  );
  const markArmorTutorialCompleted = useCallback(
    () => markFlag('armorTutorialCompleted'),
    [markFlag]
  );
  const markOrbTutorialCompleted = useCallback(
    () => markFlag('orbTutorialCompleted'),
    [markFlag]
  );
  const markVoidDecayTutorialCompleted = useCallback(
    () => markFlag('voidDecayTutorialCompleted'),
    [markFlag]
  );
  const markBountyShopTutorialCompleted = useCallback(
    () => markFlag('bountyShopTutorialCompleted'),
    [markFlag]
  );
  const markBountyTutorialCompleted = useCallback(
    () => markFlag('bountyTutorialCompleted'),
    [markFlag]
  );
  const dismissFarmingTip = useCallback(() => markFlag('farmingTipDismissed'), [markFlag]);
  const dismissBulletVisibilityTip = useCallback(
    () => markFlag('bulletVisibilityTipDismissed'),
    [markFlag]
  );

  const markSpotlightSeen = useCallback((spotlightId: string) => {
    if (!spotlightId) return;
    setSaved((prev) => {
      if (prev.seenSpotlights.includes(spotlightId)) return prev;
      const next: SavedProgress = {
        ...prev,
        seenSpotlights: [...prev.seenSpotlights, spotlightId],
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const resetAllTutorials = useCallback(() => {
    setSaved((prev) => {
      const next: SavedProgress = {
        ...prev,
        tutorialCompleted: false,
        defenseTutorialCompleted: false,
        armorTutorialCompleted: false,
        orbTutorialCompleted: false,
        voidDecayTutorialCompleted: false,
        bountyShopTutorialCompleted: false,
        bountyTutorialCompleted: false,
        farmingTipDismissed: false,
        bulletVisibilityTipDismissed: false,
        seenSpotlights: [],
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const togglePlayerGuidance = useCallback(() => {
    setSaved((prev) => {
      const nextEnabled = !prev.playerGuidanceEnabled;
      const next: SavedProgress = {
        ...prev,
        playerGuidanceEnabled: nextEnabled,
        farmingTipDismissed: nextEnabled ? false : prev.farmingTipDismissed,
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const setPlayerGuidanceEnabled = useCallback((enabled: boolean) => {
    setSaved((prev) => {
      if (prev.playerGuidanceEnabled === enabled) return prev;
      const next: SavedProgress = {
        ...prev,
        playerGuidanceEnabled: enabled,
        farmingTipDismissed: enabled ? false : prev.farmingTipDismissed,
      };
      saveProgress(next);
      return next;
    });
  }, []);

  return {
    saved,
    visualSettings,
    toggleSetting,
    recordHighScores,
    toggleMute,
    toggleMusicMute,
    toggleProjectileOutlines,
    toggleShowHitboxCore,
    changePlayerOpacity,
    toggleAutoAim,
    markTutorialCompleted,
    markDefenseTutorialCompleted,
    markArmorTutorialCompleted,
    markOrbTutorialCompleted,
    markVoidDecayTutorialCompleted,
    markBountyShopTutorialCompleted,
    markBountyTutorialCompleted,
    markSpotlightSeen,
    resetAllTutorials,
    dismissFarmingTip,
    dismissBulletVisibilityTip,
    toggleTelemetry,
    toggleRadioChatter,
    toggleExperimentalOrdnance,
    toggleExperimentalMythics,
    toggleExtraDetails,
    togglePlayerGuidance,
    setPlayerGuidanceEnabled,
  };
}

export type SavedProgressState = ReturnType<typeof useSavedProgress>;
