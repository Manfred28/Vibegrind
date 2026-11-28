import { useCallback, useEffect, useMemo, useState } from 'react';
import { soundEngine } from '../game/audio';
import { RunStats, SavedProgress, VisualSettings } from '../game/types';

const STORAGE_KEY = 'winghound_progress_v1';

function clampPlayerOpacity(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 1.0;
  return Number(Math.max(0.3, Math.min(1.0, raw)).toFixed(2));
}

function loadSavedProgress(): SavedProgress {
  const defaults: SavedProgress = {
    bestScore: 0,
    bestWave: 0,
    muted: false,
    projectileOutlines: false,
    playerProjectileOpacity: 1.0,
  };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      bestWave: typeof parsed.bestWave === 'number' ? parsed.bestWave : 0,
      muted: Boolean(parsed.muted),
      projectileOutlines: Boolean(parsed.projectileOutlines),
      playerProjectileOpacity: clampPlayerOpacity(parsed.playerProjectileOpacity),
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

export function useSavedProgress() {
  const [saved, setSaved] = useState<SavedProgress>(() => loadSavedProgress());

  const visualSettings = useMemo<VisualSettings>(
    () => ({
      projectileOutlines: saved.projectileOutlines,
      playerProjectileOpacity: saved.playerProjectileOpacity,
    }),
    [saved.projectileOutlines, saved.playerProjectileOpacity]
  );

  // Sync mute state into SoundEngine on mount & toggle
  useEffect(() => {
    soundEngine.setMuted(saved.muted);
  }, [saved.muted]);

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
      const next = { ...prev, playerProjectileOpacity: clamped };
      saveProgress(next);
      return next;
    });
  }, []);

  return {
    saved,
    visualSettings,
    recordHighScores,
    toggleMute,
    toggleProjectileOutlines,
    changePlayerOpacity,
  };
}
