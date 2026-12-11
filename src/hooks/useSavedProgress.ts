import { useCallback, useEffect, useMemo, useState } from 'react';
import { soundEngine } from '../game/audio';
import { sanitizeBountyContracts } from '../game/bounties';
import { getTotalCraftOrbCount, sanitizeCraftOrbInventory } from '../game/craftOrbs';
import { RELIC_SLOT_COUNT, sanitizeRelicItem } from '../game/defenseCatalog';
import { sanitizeEternalLightProgress } from '../game/eternalLight';
import { sanitizeMawProgress } from '../game/mawUpgrades';
import {
  CampaignSaveState,
  DefensiveRelicItem,
  RunStats,
  SavedProgress,
  VisualSettings,
} from '../game/types';

const STORAGE_KEY = 'winghound_progress_v1';
const CAMPAIGN_STORAGE_KEY = 'winghound_campaign_v3';

function clampPlayerOpacity(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 1.0;
  return Number(Math.max(0.3, Math.min(1.0, raw)).toFixed(2));
}

function loadSavedProgress(): SavedProgress {
  const defaults: SavedProgress = {
    bestScore: 0,
    bestWave: 0,
    muted: false,
    musicMuted: false,
    projectileOutlines: false,
    playerProjectileOpacity: 1.0,
    autoAimEnabled: false,
    tutorialCompleted: false,
    defenseTutorialCompleted: false,
    armorTutorialCompleted: false,
    orbTutorialCompleted: false,
    voidDecayTutorialCompleted: false,
    bountyShopTutorialCompleted: false,
    bountyTutorialCompleted: false,
    farmingTipDismissed: false,
    bulletVisibilityTipDismissed: false,
    telemetryEnabled: true,
    radioChatterEnabled: true,
    experimentalOrdnance: false,
    experimentalMythics: false,
    showExtraDetails: false,
    playerGuidanceEnabled: true,
  };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      bestWave: typeof parsed.bestWave === 'number' ? parsed.bestWave : 0,
      muted: Boolean(parsed.muted),
      musicMuted: Boolean(parsed.musicMuted),
      projectileOutlines: Boolean(parsed.projectileOutlines),
      playerProjectileOpacity: clampPlayerOpacity(parsed.playerProjectileOpacity),
      autoAimEnabled: Boolean(parsed.autoAimEnabled),
      tutorialCompleted: Boolean(parsed.tutorialCompleted),
      defenseTutorialCompleted: Boolean(parsed.defenseTutorialCompleted),
      armorTutorialCompleted: Boolean(parsed.armorTutorialCompleted),
      orbTutorialCompleted: Boolean(parsed.orbTutorialCompleted),
      voidDecayTutorialCompleted: Boolean(parsed.voidDecayTutorialCompleted),
      bountyShopTutorialCompleted: Boolean(parsed.bountyShopTutorialCompleted),
      bountyTutorialCompleted: Boolean(parsed.bountyTutorialCompleted),
      farmingTipDismissed: Boolean(parsed.farmingTipDismissed),
      bulletVisibilityTipDismissed: Boolean(parsed.bulletVisibilityTipDismissed),
      telemetryEnabled:
        typeof parsed.telemetryEnabled === 'boolean' ? parsed.telemetryEnabled : true,
      radioChatterEnabled:
        typeof parsed.radioChatterEnabled === 'boolean'
          ? parsed.radioChatterEnabled
          : true,
      experimentalOrdnance: Boolean(parsed.experimentalOrdnance),
      experimentalMythics: Boolean(parsed.experimentalMythics),
      showExtraDetails: Boolean(parsed.showExtraDetails),
      playerGuidanceEnabled:
        typeof parsed.playerGuidanceEnabled === 'boolean'
          ? parsed.playerGuidanceEnabled
          : true,
    };
  } catch {
    return defaults;
  }
}

function saveProgress(progress: SavedProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota / iframe restrictions
  }
}

function sanitizeWeaponLoadouts(
  raw: unknown
): Record<string, Record<number, string>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, Record<number, string>> = {};
  for (const [weaponId, slots] of Object.entries(raw as Record<string, unknown>)) {
    if (!weaponId || !slots || typeof slots !== 'object' || Array.isArray(slots)) {
      continue;
    }
    const cleanSlots: Record<number, string> = {};
    for (const [slotKey, modId] of Object.entries(slots as Record<string, unknown>)) {
      const idx = Number(slotKey);
      if (Number.isInteger(idx) && idx >= 0 && typeof modId === 'string' && modId.length > 0) {
        cleanSlots[idx] = modId;
      }
    }
    if (Object.keys(cleanSlots).length > 0) {
      result[weaponId] = cleanSlots;
    }
  }
  return result;
}

export function loadCampaignSave(): CampaignSaveState | null {
  try {
    const raw = window.localStorage.getItem(CAMPAIGN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CampaignSaveState>;
    if (
      parsed.version !== 3 ||
      !Array.isArray(parsed.weapons) ||
      parsed.weapons.length === 0 ||
      typeof parsed.equippedWeaponId !== 'string' ||
      !parsed.defenseGrid ||
      !Array.isArray(parsed.defenseGrid.cells)
    ) {
      return null;
    }

    // Migrate legacy multi-slot equippedRelics cleanly to 1-Slot Keystone cap; overflow returns safely to relicCargo
    const rawEquipped = Array.isArray(parsed.equippedRelics)
      ? parsed.equippedRelics.filter((r): r is DefensiveRelicItem => Boolean(r))
      : [];
    const sanitizedEquipped = rawEquipped.map((r) => sanitizeRelicItem(r));
    const equippedRelics: Array<DefensiveRelicItem | null> = Array.from(
      { length: RELIC_SLOT_COUNT },
      (_, idx) => sanitizedEquipped[idx] ?? null
    );
    const overflowEquipped = sanitizedEquipped.slice(RELIC_SLOT_COUNT);
    const rawRelicCargo = Array.isArray(parsed.relicCargo)
      ? parsed.relicCargo.filter((r): r is DefensiveRelicItem => Boolean(r)).map((r) => sanitizeRelicItem(r))
      : [];
    const relicCargo = [...overflowEquipped, ...rawRelicCargo];

    return {
      version: 3,
      highestUnlockedAct:
        typeof parsed.highestUnlockedAct === 'number' &&
        Number.isFinite(parsed.highestUnlockedAct)
          ? Math.max(1, Math.floor(parsed.highestUnlockedAct))
          : 1,
      clearedStageIds: Array.isArray(parsed.clearedStageIds)
        ? parsed.clearedStageIds.filter((s): s is string => typeof s === 'string')
        : [],
      selectedAct:
        typeof parsed.selectedAct === 'number' && Number.isFinite(parsed.selectedAct)
          ? Math.max(1, Math.floor(parsed.selectedAct))
          : 1,
      selectedStageId:
        typeof parsed.selectedStageId === 'string' ? parsed.selectedStageId : 'act1-1',
      weapons: parsed.weapons,
      equippedWeaponId: parsed.equippedWeaponId,
      openSlots: parsed.openSlots ?? {},
      cargo: Array.isArray(parsed.cargo) ? parsed.cargo : [],
      defenseGrid: parsed.defenseGrid,
      cubeCargo: Array.isArray(parsed.cubeCargo) ? parsed.cubeCargo : [],
      equippedRelics,
      relicCargo,
      totalClears: typeof parsed.totalClears === 'number' ? parsed.totalClears : 0,
      totalKills: typeof parsed.totalKills === 'number' ? parsed.totalKills : 0,
      brassScrip:
        typeof parsed.brassScrip === 'number' && Number.isFinite(parsed.brassScrip)
          ? Math.max(0, Math.floor(parsed.brassScrip))
          : 0,
      baronSeenInActs: Array.isArray(parsed.baronSeenInActs)
        ? parsed.baronSeenInActs.filter(
            (n): n is number => typeof n === 'number' && Number.isFinite(n)
          )
        : [],
      baronDryStagesInAct:
        parsed.baronDryStagesInAct &&
        typeof parsed.baronDryStagesInAct === 'object' &&
        !Array.isArray(parsed.baronDryStagesInAct)
          ? (parsed.baronDryStagesInAct as Record<number, number>)
          : {},
      seenChatterIds: Array.isArray(parsed.seenChatterIds)
        ? parsed.seenChatterIds.filter((s): s is string => typeof s === 'string')
        : [],
      activeBounties: sanitizeBountyContracts(parsed.activeBounties),
      craftOrbs: sanitizeCraftOrbInventory(parsed.craftOrbs),
      stagesSinceWarrant:
        typeof parsed.stagesSinceWarrant === 'number' &&
        Number.isFinite(parsed.stagesSinceWarrant)
          ? Math.max(0, Math.floor(parsed.stagesSinceWarrant))
          : 0,
      firstBountyOrbAwarded: Boolean(parsed.firstBountyOrbAwarded),
      freeBountyGranted: Boolean(parsed.freeBountyGranted),
      forgeUnlocked:
        Boolean(parsed.forgeUnlocked) ||
        getTotalCraftOrbCount(sanitizeCraftOrbInventory(parsed.craftOrbs)) > 0 ||
        Boolean(parsed.firstBountyOrbAwarded),
      weaponLoadouts: sanitizeWeaponLoadouts(parsed.weaponLoadouts),
      mawProgress: sanitizeMawProgress(parsed.mawProgress),
      eternalLightProgress: sanitizeEternalLightProgress(parsed.eternalLightProgress),
    };
  } catch {
    return null;
  }
}

export function saveCampaignState(state: CampaignSaveState): void {
  try {
    window.localStorage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / iframe restrictions
  }
}

export function clearCampaignSave(): void {
  try {
    window.localStorage.removeItem(CAMPAIGN_STORAGE_KEY);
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
    }),
    [saved.projectileOutlines, saved.playerProjectileOpacity]
  );

  // Sync mute & music state into SoundEngine on mount & toggle
  useEffect(() => {
    soundEngine.setMuted(saved.muted);
  }, [saved.muted]);

  useEffect(() => {
    soundEngine.setMusicMuted(saved.musicMuted);
  }, [saved.musicMuted]);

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

  const toggleMute = useCallback(() => {
    setSaved((prev) => {
      const next = { ...prev, muted: !prev.muted };
      saveProgress(next);
      return next;
    });
  }, []);

  const toggleMusicMute = useCallback(() => {
    setSaved((prev) => {
      const next = { ...prev, musicMuted: !prev.musicMuted };
      saveProgress(next);
      return next;
    });
  }, []);

  const toggleProjectileOutlines = useCallback(() => {
    setSaved((prev) => {
      const next = { ...prev, projectileOutlines: !prev.projectileOutlines };
      saveProgress(next);
      return next;
    });
  }, []);

  const changePlayerOpacity = useCallback((opacity: number) => {
    const clamped = clampPlayerOpacity(opacity);
    setSaved((prev) => {
      const next = {
        ...prev,
        playerProjectileOpacity: clamped,
        bulletVisibilityTipDismissed: true,
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const toggleAutoAim = useCallback(() => {
    setSaved((prev) => {
      const next = { ...prev, autoAimEnabled: !prev.autoAimEnabled };
      saveProgress(next);
      return next;
    });
  }, []);

  const markTutorialCompleted = useCallback(() => {
    setSaved((prev) => {
      if (prev.tutorialCompleted) return prev;
      const next = { ...prev, tutorialCompleted: true };
      saveProgress(next);
      return next;
    });
  }, []);

  const markDefenseTutorialCompleted = useCallback(() => {
    setSaved((prev) => {
      if (prev.defenseTutorialCompleted) return prev;
      const next = { ...prev, defenseTutorialCompleted: true };
      saveProgress(next);
      return next;
    });
  }, []);

  const markArmorTutorialCompleted = useCallback(() => {
    setSaved((prev) => {
      if (prev.armorTutorialCompleted) return prev;
      const next = { ...prev, armorTutorialCompleted: true };
      saveProgress(next);
      return next;
    });
  }, []);

  const markOrbTutorialCompleted = useCallback(() => {
    setSaved((prev) => {
      if (prev.orbTutorialCompleted) return prev;
      const next = { ...prev, orbTutorialCompleted: true };
      saveProgress(next);
      return next;
    });
  }, []);

  const markVoidDecayTutorialCompleted = useCallback(() => {
    setSaved((prev) => {
      if (prev.voidDecayTutorialCompleted) return prev;
      const next = { ...prev, voidDecayTutorialCompleted: true };
      saveProgress(next);
      return next;
    });
  }, []);

  const markBountyShopTutorialCompleted = useCallback(() => {
    setSaved((prev) => {
      if (prev.bountyShopTutorialCompleted) return prev;
      const next = { ...prev, bountyShopTutorialCompleted: true };
      saveProgress(next);
      return next;
    });
  }, []);

  const markBountyTutorialCompleted = useCallback(() => {
    setSaved((prev) => {
      if (prev.bountyTutorialCompleted) return prev;
      const next = { ...prev, bountyTutorialCompleted: true };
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
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const dismissFarmingTip = useCallback(() => {
    setSaved((prev) => {
      if (prev.farmingTipDismissed) return prev;
      const next = { ...prev, farmingTipDismissed: true };
      saveProgress(next);
      return next;
    });
  }, []);

  const dismissBulletVisibilityTip = useCallback(() => {
    setSaved((prev) => {
      if (prev.bulletVisibilityTipDismissed) return prev;
      const next = { ...prev, bulletVisibilityTipDismissed: true };
      saveProgress(next);
      return next;
    });
  }, []);

  const toggleTelemetry = useCallback(() => {
    setSaved((prev) => {
      const next = { ...prev, telemetryEnabled: !prev.telemetryEnabled };
      saveProgress(next);
      return next;
    });
  }, []);

  const toggleRadioChatter = useCallback(() => {
    setSaved((prev) => {
      const next = { ...prev, radioChatterEnabled: !prev.radioChatterEnabled };
      saveProgress(next);
      return next;
    });
  }, []);

  const toggleExperimentalOrdnance = useCallback(() => {
    setSaved((prev) => {
      const next = { ...prev, experimentalOrdnance: !prev.experimentalOrdnance };
      saveProgress(next);
      return next;
    });
  }, []);

  const toggleExperimentalMythics = useCallback(() => {
    setSaved((prev) => {
      const next = { ...prev, experimentalMythics: !prev.experimentalMythics };
      saveProgress(next);
      return next;
    });
  }, []);

  const toggleExtraDetails = useCallback(() => {
    setSaved((prev) => {
      const next = { ...prev, showExtraDetails: !prev.showExtraDetails };
      saveProgress(next);
      return next;
    });
  }, []);

  const togglePlayerGuidance = useCallback(() => {
    setSaved((prev) => {
      const next = {
        ...prev,
        playerGuidanceEnabled: !prev.playerGuidanceEnabled,
        farmingTipDismissed: !prev.playerGuidanceEnabled ? false : prev.farmingTipDismissed,
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const setPlayerGuidanceEnabled = useCallback((enabled: boolean) => {
    setSaved((prev) => {
      if (prev.playerGuidanceEnabled === enabled) return prev;
      const next = {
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
    recordHighScores,
    toggleMute,
    toggleMusicMute,
    toggleProjectileOutlines,
    changePlayerOpacity,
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
    toggleTelemetry,
    toggleRadioChatter,
    toggleExperimentalOrdnance,
    toggleExperimentalMythics,
    toggleExtraDetails,
    togglePlayerGuidance,
    setPlayerGuidanceEnabled,
  };
}
