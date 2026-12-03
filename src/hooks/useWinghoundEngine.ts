import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import {
  getNextStageConfig,
  getStageById,
  getStageConfig,
  StageConfig,
} from '../game/campaign';
import { BASE_HULL_HP } from '../game/defenseCompiler';
import { CollectedLootPayload, WinghoundEngine } from '../game/engine';
import type { PlaytestStageRecord } from '../game/playtestTypes';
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
  hasCoreMantle: false,
  coreMantleCooldownSec: 0,
  wave: 1,
  totalWaves: 3,
  stageId: 'act1-1',
  stageLabel: '1-1 · Cloudline Patrol',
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
  webSlowed: false,
  activeBlockIndex: 0,
  dropsOnField: 0,
  boss: null,
  waveModifier: null,
  bossLootWindowSec: 0,
  waveBannerText: null,
  lootCollectedCount: 0,
  pendingStageLootCount: 0,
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
  autoAimEnabled: boolean;
  castPlan: CastPlan;
  defenseProfile: CompiledDefenseProfile;
  ownedRelicIds: RelicId[];
  selectedStageId: string;
  recordHighScores: (stats: RunStats) => void;
  toggleMute: () => void;
  toggleAutoAim: () => void;
  markCampaignActive: () => void;
  collectLootImmediate: (
    payload: CollectedLootPayload
  ) => Omit<PickupToast, 'id' | 'timestamp'>;
  clearStageLootLog: () => void;
  recordStageClear: (stage: StageConfig, stats: RunStats) => void;
  getLoadoutTelemetryMeta: (stage: StageConfig) => {
    loadoutSummary: string;
    weaponIlvl: number;
    avgLoadoutIlvl: number;
    buildTier?: string;
    buildDps?: number;
  };
  onRecordStageTelemetry: (record: PlaytestStageRecord) => void;
}

export function useWinghoundEngine({
  visualSettings,
  autoAimEnabled,
  castPlan,
  defenseProfile,
  ownedRelicIds,
  selectedStageId,
  recordHighScores,
  toggleMute,
  toggleAutoAim,
  markCampaignActive,
  collectLootImmediate,
  clearStageLootLog,
  recordStageClear,
  getLoadoutTelemetryMeta,
  onRecordStageTelemetry,
}: UseWinghoundEngineParams) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<WinghoundEngine | null>(null);
  const toastIdRef = useRef(1);

  const [sortieMode, setSortieMode] = useState<SortieMode>('open_bench');
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [activeStage, setActiveStage] = useState<StageConfig>(() =>
    getStageById(selectedStageId)
  );
  const [hangarOrigin, setHangarOrigin] = useState<
    'campaign_map' | 'playing' | 'victory' | 'game_over'
  >('campaign_map');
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

  // Latest-callback refs for the isolated 60fps canvas engine
  const activeStageRef = useRef(activeStage);
  activeStageRef.current = activeStage;
  const collectLootImmediateRef = useRef(collectLootImmediate);
  collectLootImmediateRef.current = collectLootImmediate;
  const recordStageClearRef = useRef(recordStageClear);
  recordStageClearRef.current = recordStageClear;
  const getLoadoutMetaRef = useRef(getLoadoutTelemetryMeta);
  getLoadoutMetaRef.current = getLoadoutTelemetryMeta;
  const onRecordTelemetryRef = useRef(onRecordStageTelemetry);
  onRecordTelemetryRef.current = onRecordStageTelemetry;
  const isTouchDeviceRef = useRef(isTouchDevice);
  isTouchDeviceRef.current = isTouchDevice;
  const telemetryLoggedForStageRef = useRef(false);

  // Sync visual clarity settings into engine immediately
  useEffect(() => {
    engineRef.current?.setVisualSettings(visualSettings);
  }, [visualSettings]);

  // Sync Auto-Aim preference into engine immediately
  useEffect(() => {
    engineRef.current?.setAutoAimEnabled(autoAimEnabled);
  }, [autoAimEnabled]);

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
        const toastMeta = collectLootImmediateRef.current(payload);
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
        // Shot down mid-stage: all collected drops remain permanently in Hangar
        if (!telemetryLoggedForStageRef.current) {
          telemetryLoggedForStageRef.current = true;
          onRecordTelemetryRef.current(
            engine.buildStageTelemetry('death', {
              ...getLoadoutMetaRef.current(activeStageRef.current),
              deviceClass: isTouchDeviceRef.current ? 'touch' : 'desktop',
            })
          );
        }
        setEndStats(stats);
        recordHighScores(stats);
        setPhase('GAME_OVER');
      },
      onVictoryReady: (stats) => {
        // Stage cleared: record progression and unlock next stage/Act
        if (!telemetryLoggedForStageRef.current) {
          telemetryLoggedForStageRef.current = true;
          onRecordTelemetryRef.current(
            engine.buildStageTelemetry('clear', {
              ...getLoadoutMetaRef.current(activeStageRef.current),
              deviceClass: isTouchDeviceRef.current ? 'touch' : 'desktop',
            })
          );
        }
        recordStageClearRef.current(activeStageRef.current, stats);
        setEndStats(stats);
        recordHighScores(stats);
        setPhase('VICTORY');
      },
    });

    engine.setVisualSettings({
      projectileOutlines: visualSettings.projectileOutlines,
      playerProjectileOpacity: visualSettings.playerProjectileOpacity,
    });
    engine.setAutoAimEnabled(autoAimEnabled);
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

  const openCampaignMap = useCallback(() => {
    soundEngine.unlock();
    markCampaignActive();
    engineRef.current?.setPaused(true);
    setPhase('CAMPAIGN_MAP');
  }, [markCampaignActive]);

  const launchStage = useCallback(
    (stage: StageConfig) => {
      soundEngine.unlock();
      markCampaignActive();
      clearStageLootLog();
      setActiveStage(stage);
      setToasts([]);
      setTouchFocus(false);
      telemetryLoggedForStageRef.current = false;
      setPhase('PLAYING');
      engineRef.current?.startStage(stage, castPlan, defenseProfile, ownedRelicIds);
    },
    [
      castPlan,
      clearStageLootLog,
      defenseProfile,
      markCampaignActive,
      ownedRelicIds,
    ]
  );

  const launchNextStage = useCallback(() => {
    const next = getNextStageConfig(activeStage);
    launchStage(next);
  }, [activeStage, launchStage]);

  const retryActiveStage = useCallback(() => {
    launchStage(activeStage);
  }, [activeStage, launchStage]);

  const openHangarFromMap = useCallback(() => {
    soundEngine.unlock();
    setHangarOrigin('campaign_map');
    setPhase('PREFLIGHT');
    engineRef.current?.setPaused(true);
  }, []);

  const openHangarMidRun = useCallback(() => {
    setHangarOrigin('playing');
    setPhase('HANGAR');
    engineRef.current?.setPaused(true);
  }, []);

  const openHangarFromEnd = useCallback(
    (origin: 'victory' | 'game_over') => {
      setHangarOrigin(origin);
      setPhase('HANGAR');
      engineRef.current?.setPaused(true);
    },
    []
  );

  const closeHangar = useCallback(() => {
    if (hangarOrigin === 'victory') {
      setPhase('VICTORY');
      return;
    }
    if (hangarOrigin === 'game_over') {
      setPhase('GAME_OVER');
      return;
    }
    if (hangarOrigin === 'campaign_map') {
      setPhase('CAMPAIGN_MAP');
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

  const retreatToCampaignMap = useCallback(() => {
    if (
      !telemetryLoggedForStageRef.current &&
      engineRef.current &&
      (phase === 'PAUSED' || phase === 'PLAYING' || phase === 'HANGAR')
    ) {
      telemetryLoggedForStageRef.current = true;
      onRecordTelemetryRef.current(
        engineRef.current.buildStageTelemetry('retreat', {
          ...getLoadoutMetaRef.current(activeStageRef.current),
          deviceClass: isTouchDeviceRef.current ? 'touch' : 'desktop',
        })
      );
    }
    engineRef.current?.setPaused(true);
    setPhase('CAMPAIGN_MAP');
  }, [phase]);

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

  // Global Keyboard Shortcuts (Tab / E for Hangar, Esc for Pause/Close, Enter on Title)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyM') {
        toggleMute();
        return;
      }

      if (phase === 'TITLE_MENU') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          openCampaignMap();
        }
        return;
      }

      if (phase === 'CAMPAIGN_MAP') {
        if (e.code === 'Tab' || e.code === 'KeyE') {
          e.preventDefault();
          openHangarFromMap();
        } else if (e.code === 'Escape') {
          e.preventDefault();
          returnTitle();
        }
        return;
      }

      if (phase === 'PLAYING') {
        if (e.code === 'Tab' || e.code === 'KeyE') {
          e.preventDefault();
          openHangarMidRun();
        } else if (e.code === 'KeyQ') {
          e.preventDefault();
          toggleAutoAim();
        } else if (e.code === 'Escape') {
          e.preventDefault();
          togglePause();
        } else if (e.code === 'Enter' && hud.bossLootWindowSec > 0) {
          e.preventDefault();
          engineRef.current?.finishBossLootWindowEarly();
        }
        return;
      }

      if (phase === 'HANGAR' || phase === 'PREFLIGHT') {
        if (e.code === 'Tab' || e.code === 'KeyE' || e.code === 'Escape') {
          e.preventDefault();
          closeHangar();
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
    openCampaignMap,
    openHangarFromMap,
    openHangarMidRun,
    phase,
    returnTitle,
    toggleAutoAim,
    toggleMute,
    togglePause,
  ]);

  const hangarModalMode: 'preflight' | 'mid_run_open' | 'mid_run_locked' =
    phase === 'PREFLIGHT'
      ? 'preflight'
      : hangarOrigin === 'victory' || hangarOrigin === 'game_over'
        ? 'mid_run_open'
        : sortieMode === 'locked_loadout'
          ? 'mid_run_locked'
          : 'mid_run_open';

  // Ensure initial stage matches selectedStageId if campaign was reset/dev-jumped while on map
  const currentSelectedStage = getStageById(selectedStageId) ?? getStageConfig(1, 1);

  return {
    canvasRef,
    sortieMode,
    setSortieMode,
    phase,
    activeStage,
    currentSelectedStage,
    hangarModalMode,
    isMidStageHangar: hangarOrigin === 'playing',
    isTouchDevice,
    touchFocus,
    hud,
    endStats,
    toasts,
    openCampaignMap,
    launchStage,
    launchNextStage,
    retryActiveStage,
    openHangarFromMap,
    openHangarMidRun,
    openHangarFromEnd,
    closeHangar,
    togglePause,
    retreatToCampaignMap,
    returnTitle,
    finishBossLootEarly,
    toggleTouchFocus,
  };
}
