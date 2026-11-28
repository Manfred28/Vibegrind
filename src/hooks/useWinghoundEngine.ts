import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import { BASE_HULL_HP } from '../game/defenseCompiler';
import { CollectedLootPayload, WinghoundEngine } from '../game/engine';
import {
  CastPlan,
  CompiledDefenseProfile,
  GamePhase,
  HudSnapshot,
  PickupToast,
  RelicId,
  RunStats,
  SortieMode,
  VisualSettings,
} from '../game/types';
import type { FreshRunLoadout } from './useSortieLoadout';

const INITIAL_HUD: HudSnapshot = {
  hp: BASE_HULL_HP,
  maxHp: BASE_HULL_HP,
  shield: 0,
  maxShield: 0,
  shieldRecharging: false,
  shieldDelayRemaining: 0,
  armor: 0,
  armorLightMitPct: 0,
  evasion: 0,
  evadePct: 0,
  hasAegisFuse: false,
  aegisCooldownSec: 0,
  hasSilkScarf: false,
  scarfCooldownSec: 0,
  wave: 1,
  waveEnemyLevel: 1,
  isEndless: false,
  enemiesRemaining: 0,
  score: 0,
  kills: 0,
  activePlayerBullets: 0,
  activeEnemyBullets: 0,
  peakBullets: 0,
  overchargeEvents: 0,
  fps: 60,
  focusActive: false,
  activeBlockIndex: 0,
  dropsOnField: 0,
  boss: null,
  waveModifier: null,
  bossLootWindowSec: 0,
  waveBannerText: null,
  lootCollectedCount: 0,
};

const INITIAL_STATS: RunStats = {
  waveReached: 1,
  kills: 0,
  score: 0,
  lootCollected: 0,
  peakBullets: 0,
  overchargeEvents: 0,
  bossesDefeated: 0,
};

export interface UseWinghoundEngineParams {
  visualSettings: VisualSettings;
  castPlan: CastPlan;
  defenseProfile: CompiledDefenseProfile;
  ownedRelicIds: RelicId[];
  recordHighScores: (stats: RunStats) => void;
  toggleMute: () => void;
  resetInventoryForFreshRun: (withTestKit?: boolean) => FreshRunLoadout;
  ingestLootDrop: (
    payload: CollectedLootPayload
  ) => Omit<PickupToast, 'id' | 'timestamp'>;
}

export function useWinghoundEngine({
  visualSettings,
  castPlan,
  defenseProfile,
  ownedRelicIds,
  recordHighScores,
  toggleMute,
  resetInventoryForFreshRun,
  ingestLootDrop,
}: UseWinghoundEngineParams) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<WinghoundEngine | null>(null);
  const toastIdRef = useRef(1);
  const ingestLootRef = useRef(ingestLootDrop);
  ingestLootRef.current = ingestLootDrop;

  const [sortieMode, setSortieMode] = useState<SortieMode>('open_bench');
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [hangarOrigin, setHangarOrigin] = useState<'title' | 'playing' | 'victory'>(
    'playing'
  );
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0
    );
  });
  const [touchFocus, setTouchFocus] = useState<boolean>(false);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [endStats, setEndStats] = useState<RunStats>(INITIAL_STATS);
  const [toasts, setToasts] = useState<PickupToast[]>([]);

  // Sync visual clarity settings into engine immediately
  useEffect(() => {
    engineRef.current?.setVisualSettings(visualSettings);
  }, [visualSettings]);

  // Sync recompiled CastPlan immediately into the isolated 60fps engine
  useEffect(() => {
    engineRef.current?.setCastPlan(castPlan);
  }, [castPlan]);

  // Sync recompiled DefenseProfile immediately into the isolated 60fps engine
  useEffect(() => {
    engineRef.current?.setDefenseProfile(defenseProfile, ownedRelicIds);
  }, [defenseProfile, ownedRelicIds]);

  // Sync touch focus toggle into engine & dynamically detect touch if user taps screen later
  useEffect(() => {
    engineRef.current?.setTouchFocus(touchFocus);
  }, [touchFocus]);

  useEffect(() => {
    const onFirstTouch = () => setIsTouchDevice(true);
    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
    return () => window.removeEventListener('touchstart', onFirstTouch);
  }, []);

  // Mount isolated Canvas engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new WinghoundEngine(canvas, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onLootCollected: (payload) => {
        const id = toastIdRef.current++;
        const toastMeta = ingestLootRef.current(payload);
        setToasts((prev) => [
          ...prev.slice(-4),
          {
            id,
            ...toastMeta,
            timestamp: Date.now(),
          },
        ]);
      },
      onGameOver: (stats) => {
        setEndStats(stats);
        recordHighScores(stats);
        setPhase('GAME_OVER');
      },
      onVictoryReady: (stats) => {
        setEndStats(stats);
        recordHighScores(stats);
        setPhase('VICTORY');
      },
    });

    engine.setVisualSettings({
      projectileOutlines: visualSettings.projectileOutlines,
      playerProjectileOpacity: visualSettings.playerProjectileOpacity,
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // Initial visual settings are applied on creation and kept in sync via dedicated effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordHighScores]);

  // Expire pickup toasts cleanly
  useEffect(() => {
    if (toasts.length === 0) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setToasts((prev) => prev.filter((t) => now - t.timestamp < 3600));
    }, 600);
    return () => window.clearInterval(timer);
  }, [toasts.length]);

  const takeOffFresh = useCallback(() => {
    soundEngine.unlock();
    const { freshPlan, freshDefense, ownedIds } = resetInventoryForFreshRun(false);
    setToasts([]);
    setTouchFocus(false);
    setPhase('PLAYING');
    engineRef.current?.startNewRun(freshPlan, freshDefense, ownedIds);
  }, [resetInventoryForFreshRun]);

  const launchFromPreflight = useCallback(() => {
    soundEngine.unlock();
    setToasts([]);
    setTouchFocus(false);
    setPhase('PLAYING');
    engineRef.current?.startNewRun(castPlan, defenseProfile, ownedRelicIds);
  }, [castPlan, defenseProfile, ownedRelicIds]);

  const openPreflight = useCallback(() => {
    soundEngine.unlock();
    setHangarOrigin('title');
    setPhase('PREFLIGHT');
    engineRef.current?.setPaused(true);
  }, []);

  const openHangarMidRun = useCallback(() => {
    setHangarOrigin('playing');
    setPhase('HANGAR');
    engineRef.current?.setPaused(true);
  }, []);

  const openHangarFromVictory = useCallback(() => {
    setHangarOrigin('victory');
    setPhase('HANGAR');
    engineRef.current?.setPaused(true);
  }, []);

  const closeHangar = useCallback(() => {
    if (hangarOrigin === 'victory') {
      setPhase('VICTORY');
      return;
    }
    if (hangarOrigin === 'title') {
      setPhase('TITLE_MENU');
      return;
    }
    setPhase('PLAYING');
    engineRef.current?.setPaused(false);
  }, [hangarOrigin]);

  const togglePause = useCallback(() => {
    if (phase === 'PLAYING') {
      setEndStats(engineRef.current?.getRunStats() ?? INITIAL_STATS);
      setPhase('PAUSED');
      engineRef.current?.setPaused(true);
    } else if (phase === 'PAUSED') {
      setPhase('PLAYING');
      engineRef.current?.setPaused(false);
    }
  }, [phase]);

  const continueEndless = useCallback(() => {
    soundEngine.unlock();
    setPhase('PLAYING');
    engineRef.current?.setCastPlan(castPlan);
    engineRef.current?.continueEndless();
  }, [castPlan]);

  const restartSortie = useCallback(() => {
    soundEngine.unlock();
    if (sortieMode === 'locked_loadout') {
      // Keep collected weapons/modules/defenses across refits or let player configure pre-flight
      setHangarOrigin('title');
      setPhase('PREFLIGHT');
      engineRef.current?.setPaused(true);
      return;
    }
    const { freshPlan, freshDefense, ownedIds } = resetInventoryForFreshRun(false);
    setToasts([]);
    setPhase('PLAYING');
    engineRef.current?.startNewRun(freshPlan, freshDefense, ownedIds);
  }, [resetInventoryForFreshRun, sortieMode]);

  const returnTitle = useCallback(() => {
    setPhase('TITLE_MENU');
    engineRef.current?.setPaused(true);
  }, []);

  const finishBossLootEarly = useCallback(() => {
    engineRef.current?.finishBossLootWindowEarly();
  }, []);

  const toggleTouchFocus = useCallback(() => {
    setTouchFocus((prev) => !prev);
  }, []);

  // Global Keyboard Shortcuts (Tab / E for Hangar, Esc for Pause, Enter/Space on Title)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyM') {
        toggleMute();
        return;
      }

      if (phase === 'TITLE_MENU') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          if (sortieMode === 'locked_loadout') {
            openPreflight();
          } else {
            takeOffFresh();
          }
        }
        return;
      }

      if (phase === 'PLAYING') {
        if (e.code === 'Tab' || e.code === 'KeyE') {
          e.preventDefault();
          openHangarMidRun();
        } else if (e.code === 'Escape') {
          e.preventDefault();
          togglePause();
        } else if (e.code === 'Enter' && hud.bossLootWindowSec > 0) {
          e.preventDefault();
          engineRef.current?.finishBossLootWindowEarly();
        }
        return;
      }

      if (phase === 'HANGAR') {
        if (e.code === 'Tab' || e.code === 'KeyE' || e.code === 'Escape') {
          e.preventDefault();
          closeHangar();
        }
        return;
      }

      if (phase === 'PREFLIGHT') {
        if (e.code === 'Escape') {
          e.preventDefault();
          setPhase('TITLE_MENU');
        }
        return;
      }

      if (phase === 'PAUSED') {
        if (e.code === 'Escape') {
          e.preventDefault();
          togglePause();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    closeHangar,
    hud.bossLootWindowSec,
    openHangarMidRun,
    openPreflight,
    phase,
    sortieMode,
    takeOffFresh,
    toggleMute,
    togglePause,
  ]);

  const hangarModalMode: 'preflight' | 'mid_run_open' | 'mid_run_locked' =
    phase === 'PREFLIGHT'
      ? 'preflight'
      : hangarOrigin === 'victory'
        ? 'mid_run_open'
        : sortieMode === 'locked_loadout'
          ? 'mid_run_locked'
          : 'mid_run_open';

  return {
    canvasRef,
    sortieMode,
    setSortieMode,
    phase,
    hangarModalMode,
    isTouchDevice,
    touchFocus,
    hud,
    endStats,
    toasts,
    takeOffFresh,
    launchFromPreflight,
    openPreflight,
    openHangarMidRun,
    openHangarFromVictory,
    closeHangar,
    togglePause,
    continueEndless,
    restartSortie,
    returnTitle,
    finishBossLootEarly,
    toggleTouchFocus,
  };
}
