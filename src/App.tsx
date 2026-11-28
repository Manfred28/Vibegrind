/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EndModal } from './components/EndModal';
import { HangarModal } from './components/HangarModal';
import { HudOverlay } from './components/HudOverlay';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './game/audio';
import { createStarterKit } from './game/catalog';
import { compileCastPlan } from './game/chainCompiler';
import {
  createDefenseTestKit,
  createEmptyDefenseState,
  RELIC_SLOT_COUNT,
} from './game/defenseCatalog';
import { BASE_HULL_HP, compileDefenseProfile } from './game/defenseCompiler';
import { WinghoundEngine } from './game/engine';
import {
  DefenseGridState,
  DefensiveRelicItem,
  GamePhase,
  HudSnapshot,
  ModuleItem,
  PickupToast,
  PowerCubeItem,
  RelicId,
  RunStats,
  SavedProgress,
  SortieMode,
  VisualSettings,
  WeaponItem,
} from './game/types';

const STORAGE_KEY = 'winghound_progress_v1';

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

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<WinghoundEngine | null>(null);

  const [saved, setSaved] = useState<SavedProgress>(() => loadSavedProgress());
  const [sortieMode, setSortieMode] = useState<SortieMode>('open_bench');
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [hangarOrigin, setHangarOrigin] = useState<'title' | 'playing' | 'victory'>('playing');
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0
    );
  });
  const [touchFocus, setTouchFocus] = useState<boolean>(false);

  // Starter Weapons & Ordnance Inventory
  const starter = useMemo(() => createStarterKit(), []);
  const [weapons, setWeapons] = useState<WeaponItem[]>(starter.weapons);
  const [equippedWeaponId, setEquippedWeaponId] = useState<string>(starter.equippedWeaponId);
  const [openSlots, setOpenSlots] = useState<Record<number, ModuleItem | null>>(
    starter.openSlots
  );
  const [cargo, setCargo] = useState<ModuleItem[]>(starter.cargo);

  // Defense Inventory (True zero-start by default; optional Preflight Test Kit)
  const initialDefense = useMemo(() => createEmptyDefenseState(), []);
  const [useDefenseTestKit, setUseDefenseTestKit] = useState<boolean>(false);
  const [defenseGrid, setDefenseGrid] = useState<DefenseGridState>(initialDefense.grid);
  const [cubeCargo, setCubeCargo] = useState<PowerCubeItem[]>(initialDefense.cubeCargo);
  const [equippedRelics, setEquippedRelics] = useState<Array<DefensiveRelicItem | null>>(
    initialDefense.equippedRelics
  );
  const [relicCargo, setRelicCargo] = useState<DefensiveRelicItem[]>(
    initialDefense.relicCargo
  );

  // Live throttled HUD & Toasts
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [endStats, setEndStats] = useState<RunStats>(INITIAL_STATS);
  const [toasts, setToasts] = useState<PickupToast[]>([]);
  const toastIdRef = useRef(1);

  const equippedWeapon = useMemo(() => {
    return weapons.find((w) => w.id === equippedWeaponId) ?? weapons[0];
  }, [weapons, equippedWeaponId]);

  const castPlan = useMemo(() => {
    return compileCastPlan(equippedWeapon, openSlots);
  }, [equippedWeapon, openSlots]);

  const defenseProfile = useMemo(() => {
    return compileDefenseProfile(defenseGrid, equippedRelics);
  }, [defenseGrid, equippedRelics]);

  const ownedRelicIds = useMemo<RelicId[]>(() => {
    const ids = new Set<RelicId>();
    for (const r of equippedRelics) {
      if (r) ids.add(r.relicId);
    }
    for (const r of relicCargo) {
      ids.add(r.relicId);
    }
    return Array.from(ids);
  }, [equippedRelics, relicCargo]);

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

  // Sync visual clarity settings (subtle outlines & player shot opacity) into engine immediately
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
        if (payload.kind === 'weapon') {
          setWeapons((prev) => [payload.weapon, ...prev]);
          setToasts((prev) => [
            ...prev.slice(-4),
            {
              id,
              label: payload.weapon.name,
              rarity: payload.weapon.rarity,
              kind: 'weapon',
              itemLevel: payload.weapon.itemLevel,
              timestamp: Date.now(),
            },
          ]);
        } else if (payload.kind === 'cube') {
          setCubeCargo((prev) => [payload.cube, ...prev]);
          setToasts((prev) => [
            ...prev.slice(-4),
            {
              id,
              label: payload.cube.name,
              rarity: payload.cube.rarity,
              kind: 'cube',
              itemLevel: payload.cube.itemLevel,
              timestamp: Date.now(),
            },
          ]);
        } else if (payload.kind === 'relic') {
          setRelicCargo((prev) => [payload.relic, ...prev]);
          setToasts((prev) => [
            ...prev.slice(-4),
            {
              id,
              label: payload.relic.name,
              rarity: 'mythic',
              kind: 'relic',
              timestamp: Date.now(),
            },
          ]);
        } else {
          setCargo((prev) => [payload.module, ...prev]);
          setToasts((prev) => [
            ...prev.slice(-4),
            {
              id,
              label: payload.module.name,
              rarity: payload.module.rarity,
              kind: 'module',
              itemLevel: payload.module.itemLevel,
              timestamp: Date.now(),
            },
          ]);
        }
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
      projectileOutlines: saved.projectileOutlines,
      playerProjectileOpacity: saved.playerProjectileOpacity,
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

  const handleToggleMute = useCallback(() => {
    setSaved((prev) => {
      const next = { ...prev, muted: !prev.muted };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleToggleProjectileOutlines = useCallback(() => {
    setSaved((prev) => {
      const next = { ...prev, projectileOutlines: !prev.projectileOutlines };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleChangePlayerOpacity = useCallback((opacity: number) => {
    const clamped = clampPlayerOpacity(opacity);
    setSaved((prev) => {
      const next = { ...prev, playerProjectileOpacity: clamped };
      saveProgress(next);
      return next;
    });
  }, []);

  const resetInventoryForFreshRun = useCallback((withTestKit = false) => {
    const kit = createStarterKit();
    setWeapons(kit.weapons);
    setEquippedWeaponId(kit.equippedWeaponId);
    setOpenSlots(kit.openSlots);
    setCargo(kit.cargo);

    const def = withTestKit ? createDefenseTestKit() : createEmptyDefenseState();
    setDefenseGrid(def.grid);
    setCubeCargo(def.cubeCargo);
    setEquippedRelics(def.equippedRelics);
    setRelicCargo(def.relicCargo);
    setUseDefenseTestKit(withTestKit);
    setToasts([]);

    const freshPlan = compileCastPlan(kit.weapons[0], kit.openSlots);
    const freshDefense = compileDefenseProfile(def.grid, def.equippedRelics);
    const ownedIds: RelicId[] = [
      ...def.equippedRelics.filter((r): r is DefensiveRelicItem => Boolean(r)),
      ...def.relicCargo,
    ].map((r) => r.relicId);
    return { freshPlan, freshDefense, ownedIds };
  }, []);

  const handleToggleDefenseTestKit = useCallback(() => {
    setUseDefenseTestKit((prev) => {
      const next = !prev;
      const bundle = next ? createDefenseTestKit() : createEmptyDefenseState();
      setDefenseGrid(bundle.grid);
      setCubeCargo(bundle.cubeCargo);
      setEquippedRelics(bundle.equippedRelics);
      setRelicCargo(bundle.relicCargo);
      return next;
    });
  }, []);

  const handleTakeOffFresh = useCallback(() => {
    soundEngine.unlock();
    const { freshPlan, freshDefense, ownedIds } = resetInventoryForFreshRun(false);
    setTouchFocus(false);
    setPhase('PLAYING');
    engineRef.current?.startNewRun(freshPlan, freshDefense, ownedIds);
  }, [resetInventoryForFreshRun]);

  const handleLaunchFromPreflight = useCallback(() => {
    soundEngine.unlock();
    setToasts([]);
    setTouchFocus(false);
    setPhase('PLAYING');
    engineRef.current?.startNewRun(castPlan, defenseProfile, ownedRelicIds);
  }, [castPlan, defenseProfile, ownedRelicIds]);

  const handleOpenPreflight = useCallback(() => {
    soundEngine.unlock();
    setHangarOrigin('title');
    setPhase('PREFLIGHT');
    engineRef.current?.setPaused(true);
  }, []);

  const handleOpenHangarMidRun = useCallback(() => {
    setHangarOrigin('playing');
    setPhase('HANGAR');
    engineRef.current?.setPaused(true);
  }, []);

  const handleOpenHangarFromVictory = useCallback(() => {
    setHangarOrigin('victory');
    setPhase('HANGAR');
    engineRef.current?.setPaused(true);
  }, []);

  const handleCloseHangar = useCallback(() => {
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

  const handleTogglePause = useCallback(() => {
    if (phase === 'PLAYING') {
      setEndStats(engineRef.current?.getRunStats() ?? INITIAL_STATS);
      setPhase('PAUSED');
      engineRef.current?.setPaused(true);
    } else if (phase === 'PAUSED') {
      setPhase('PLAYING');
      engineRef.current?.setPaused(false);
    }
  }, [phase]);

  const handleContinueEndless = useCallback(() => {
    soundEngine.unlock();
    setPhase('PLAYING');
    engineRef.current?.setCastPlan(castPlan);
    engineRef.current?.continueEndless();
  }, [castPlan]);

  const handleRestartSortie = useCallback(() => {
    soundEngine.unlock();
    if (sortieMode === 'locked_loadout') {
      // Keep collected weapons/modules/defenses across refits or let player configure pre-flight
      setHangarOrigin('title');
      setPhase('PREFLIGHT');
      engineRef.current?.setPaused(true);
      return;
    }
    const { freshPlan, freshDefense, ownedIds } = resetInventoryForFreshRun(false);
    setPhase('PLAYING');
    engineRef.current?.startNewRun(freshPlan, freshDefense, ownedIds);
  }, [resetInventoryForFreshRun, sortieMode]);

  const handleReturnTitle = useCallback(() => {
    setPhase('TITLE_MENU');
    engineRef.current?.setPaused(true);
  }, []);

  // --- WEAPON & ORDNANCE BENCH MUTATIONS ---

  const handleSelectWeapon = useCallback(
    (nextWeaponId: string) => {
      if (nextWeaponId === equippedWeapon.id) return;
      const target = weapons.find((w) => w.id === nextWeaponId);
      if (!target) return;

      // Preserve currently slotted open modules into matching open slots of the new chassis;
      // overflow modules return safely to Cargo Hold!
      const seated: ModuleItem[] = [];
      for (let i = 0; i < equippedWeapon.totalSlots; i += 1) {
        if (!equippedWeapon.lockedSlots[i] && openSlots[i]) {
          seated.push(openSlots[i]!);
        }
      }

      const nextOpen: Record<number, ModuleItem | null> = {};
      const overflow: ModuleItem[] = [];
      let cursor = 0;

      for (let i = 0; i < target.totalSlots; i += 1) {
        if (target.lockedSlots[i]) continue;
        if (cursor < seated.length) {
          nextOpen[i] = seated[cursor];
          cursor += 1;
        } else {
          nextOpen[i] = null;
        }
      }
      while (cursor < seated.length) {
        overflow.push(seated[cursor]);
        cursor += 1;
      }

      setEquippedWeaponId(target.id);
      setOpenSlots(nextOpen);
      if (overflow.length > 0) {
        setCargo((prev) => [...overflow, ...prev]);
      }
    },
    [equippedWeapon, openSlots, weapons]
  );

  const handleAssignSlot = useCallback(
    (slotIndex: number, moduleId: string) => {
      if (equippedWeapon.lockedSlots[slotIndex]) return;
      const incoming = cargo.find((m) => m.id === moduleId);
      if (!incoming) return;

      const displaced = openSlots[slotIndex] ?? null;

      setOpenSlots((prev) => ({
        ...prev,
        [slotIndex]: incoming,
      }));
      setCargo((prev) => {
        const withoutIncoming = prev.filter((m) => m.id !== moduleId);
        return displaced ? [displaced, ...withoutIncoming] : withoutIncoming;
      });
    },
    [cargo, equippedWeapon.lockedSlots, openSlots]
  );

  const handleSwapSlots = useCallback(
    (fromSlot: number, toSlot: number) => {
      if (
        equippedWeapon.lockedSlots[fromSlot] ||
        equippedWeapon.lockedSlots[toSlot]
      ) {
        return;
      }
      setOpenSlots((prev) => ({
        ...prev,
        [fromSlot]: prev[toSlot] ?? null,
        [toSlot]: prev[fromSlot] ?? null,
      }));
    },
    [equippedWeapon.lockedSlots]
  );

  const handleUnequipSlot = useCallback(
    (slotIndex: number) => {
      if (equippedWeapon.lockedSlots[slotIndex]) return;
      const existing = openSlots[slotIndex];
      if (!existing) return;

      setOpenSlots((prev) => ({
        ...prev,
        [slotIndex]: null,
      }));
      setCargo((prev) => [existing, ...prev]);
    },
    [equippedWeapon.lockedSlots, openSlots]
  );

  const handleQuickEquipModule = useCallback(
    (moduleId: string) => {
      for (let i = 0; i < equippedWeapon.totalSlots; i += 1) {
        if (!equippedWeapon.lockedSlots[i] && !openSlots[i]) {
          handleAssignSlot(i, moduleId);
          return;
        }
      }
    },
    [equippedWeapon.lockedSlots, equippedWeapon.totalSlots, handleAssignSlot, openSlots]
  );

  // --- DEFENSE BAY MUTATIONS (POWER CUBE GRID & 3 LEGENDARY RELIC SLOTS) ---

  const handleAssignCubeCell = useCallback(
    (cellIndex: number, cubeId: string) => {
      if (cellIndex < 0 || cellIndex >= defenseGrid.cells.length) return;
      const incoming = cubeCargo.find((c) => c.id === cubeId);
      if (!incoming) return;

      const displaced = defenseGrid.cells[cellIndex];
      setDefenseGrid((prev) => {
        const nextCells = prev.cells.slice();
        nextCells[cellIndex] = incoming;
        return { ...prev, cells: nextCells };
      });
      setCubeCargo((prev) => {
        const withoutIncoming = prev.filter((c) => c.id !== cubeId);
        return displaced ? [displaced, ...withoutIncoming] : withoutIncoming;
      });
    },
    [cubeCargo, defenseGrid.cells]
  );

  const handleSwapCubeCells = useCallback((fromIndex: number, toIndex: number) => {
    setDefenseGrid((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.cells.length ||
        toIndex >= prev.cells.length
      ) {
        return prev;
      }
      const nextCells = prev.cells.slice();
      const tmp = nextCells[fromIndex];
      nextCells[fromIndex] = nextCells[toIndex];
      nextCells[toIndex] = tmp;
      return { ...prev, cells: nextCells };
    });
  }, []);

  const handleUnequipCubeCell = useCallback(
    (cellIndex: number) => {
      const existing = defenseGrid.cells[cellIndex];
      if (!existing) return;
      setDefenseGrid((prev) => {
        const nextCells = prev.cells.slice();
        nextCells[cellIndex] = null;
        return { ...prev, cells: nextCells };
      });
      setCubeCargo((prev) => [existing, ...prev]);
    },
    [defenseGrid.cells]
  );

  const handleQuickEquipCube = useCallback(
    (cubeId: string) => {
      const emptyIdx = defenseGrid.cells.findIndex((c) => c === null);
      if (emptyIdx !== -1) {
        handleAssignCubeCell(emptyIdx, cubeId);
      }
    },
    [defenseGrid.cells, handleAssignCubeCell]
  );

  const handleAssignRelicSlot = useCallback(
    (slotIndex: number, relicItemId: string) => {
      if (slotIndex < 0 || slotIndex >= RELIC_SLOT_COUNT) return;
      const incoming = relicCargo.find((r) => r.id === relicItemId);
      if (!incoming) return;

      // Enforce unique relic rule: cannot equip duplicate relicId in another slot
      const duplicateInOtherSlot = equippedRelics.some(
        (r, idx) => idx !== slotIndex && r?.relicId === incoming.relicId
      );
      if (duplicateInOtherSlot) return;

      const displaced = equippedRelics[slotIndex];
      setEquippedRelics((prev) => {
        const next = prev.slice();
        next[slotIndex] = incoming;
        return next;
      });
      setRelicCargo((prev) => {
        const withoutIncoming = prev.filter((r) => r.id !== relicItemId);
        return displaced ? [displaced, ...withoutIncoming] : withoutIncoming;
      });
    },
    [equippedRelics, relicCargo]
  );

  const handleUnequipRelicSlot = useCallback(
    (slotIndex: number) => {
      const existing = equippedRelics[slotIndex];
      if (!existing) return;
      setEquippedRelics((prev) => {
        const next = prev.slice();
        next[slotIndex] = null;
        return next;
      });
      setRelicCargo((prev) => [existing, ...prev]);
    },
    [equippedRelics]
  );

  const handleQuickEquipRelic = useCallback(
    (relicItemId: string) => {
      const emptySlot = equippedRelics.findIndex((r) => r === null);
      if (emptySlot !== -1) {
        handleAssignRelicSlot(emptySlot, relicItemId);
      }
    },
    [equippedRelics, handleAssignRelicSlot]
  );

  // Global Keyboard Shortcuts (Tab / E for Hangar, Esc for Pause, Enter/Space on Title)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyM') {
        handleToggleMute();
        return;
      }

      if (phase === 'TITLE_MENU') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          if (sortieMode === 'locked_loadout') {
            handleOpenPreflight();
          } else {
            handleTakeOffFresh();
          }
        }
        return;
      }

      if (phase === 'PLAYING') {
        if (e.code === 'Tab' || e.code === 'KeyE') {
          e.preventDefault();
          handleOpenHangarMidRun();
        } else if (e.code === 'Escape') {
          e.preventDefault();
          handleTogglePause();
        } else if (e.code === 'Enter' && hud.bossLootWindowSec > 0) {
          e.preventDefault();
          engineRef.current?.finishBossLootWindowEarly();
        }
        return;
      }

      if (phase === 'HANGAR') {
        if (e.code === 'Tab' || e.code === 'KeyE' || e.code === 'Escape') {
          e.preventDefault();
          handleCloseHangar();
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
          handleTogglePause();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleCloseHangar,
    handleOpenHangarMidRun,
    handleOpenPreflight,
    handleTakeOffFresh,
    handleToggleMute,
    handleTogglePause,
    hud.bossLootWindowSec,
    phase,
    sortieMode,
  ]);

  const hangarModalMode: 'preflight' | 'mid_run_open' | 'mid_run_locked' =
    phase === 'PREFLIGHT'
      ? 'preflight'
      : hangarOrigin === 'victory'
        ? 'mid_run_open'
        : sortieMode === 'locked_loadout'
          ? 'mid_run_locked'
          : 'mid_run_open';

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#090E1A]">
      {/* Isolated 60fps Canvas Viewport (always mounted so ref & pools stay clean) */}
      <div className="absolute inset-0 touch-none">
        <canvas
          ref={canvasRef}
          className="block w-full h-full cursor-crosshair touch-none"
        />
      </div>

      {/* Title Screen */}
      {phase === 'TITLE_MENU' && (
        <div className="absolute inset-0 z-20">
          <TitleScreen
            sortieMode={sortieMode}
            onChangeSortieMode={setSortieMode}
            onTakeOff={handleTakeOffFresh}
            onOpenPreflight={handleOpenPreflight}
            saved={saved}
            muted={saved.muted}
            isTouchDevice={isTouchDevice}
            visualSettings={visualSettings}
            onToggleMute={handleToggleMute}
            onToggleProjectileOutlines={handleToggleProjectileOutlines}
            onChangePlayerOpacity={handleChangePlayerOpacity}
          />
        </div>
      )}

      {/* Low-Occlusion Combat HUD */}
      {(phase === 'PLAYING' || phase === 'HANGAR' || phase === 'PAUSED') && (
        <HudOverlay
          hud={hud}
          weapon={equippedWeapon}
          openSlots={openSlots}
          castPlan={castPlan}
          sortieMode={sortieMode}
          muted={saved.muted}
          isTouchDevice={isTouchDevice}
          touchFocus={touchFocus}
          toasts={toasts}
          visualSettings={visualSettings}
          onOpenHangar={handleOpenHangarMidRun}
          onTogglePause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onToggleProjectileOutlines={handleToggleProjectileOutlines}
          onChangePlayerOpacity={handleChangePlayerOpacity}
          onToggleTouchFocus={() => setTouchFocus((prev) => !prev)}
          onFinishBossLootEarly={() =>
            engineRef.current?.finishBossLootWindowEarly()
          }
        />
      )}

      {/* Pre-Flight or Mid-Run Hangar & Ordnance/Defense Workbench */}
      {(phase === 'PREFLIGHT' || phase === 'HANGAR') && (
        <HangarModal
          mode={hangarModalMode}
          sortieMode={sortieMode}
          weapons={weapons}
          equippedWeapon={equippedWeapon}
          openSlots={openSlots}
          cargo={cargo}
          castPlan={castPlan}
          defenseGrid={defenseGrid}
          cubeCargo={cubeCargo}
          equippedRelics={equippedRelics}
          relicCargo={relicCargo}
          defenseProfile={defenseProfile}
          useDefenseTestKit={useDefenseTestKit}
          onToggleDefenseTestKit={
            phase === 'PREFLIGHT' ? handleToggleDefenseTestKit : undefined
          }
          onSelectWeapon={handleSelectWeapon}
          onAssignSlot={handleAssignSlot}
          onSwapSlots={handleSwapSlots}
          onUnequipSlot={handleUnequipSlot}
          onQuickEquipModule={handleQuickEquipModule}
          onAssignCubeCell={handleAssignCubeCell}
          onSwapCubeCells={handleSwapCubeCells}
          onUnequipCubeCell={handleUnequipCubeCell}
          onQuickEquipCube={handleQuickEquipCube}
          onAssignRelicSlot={handleAssignRelicSlot}
          onUnequipRelicSlot={handleUnequipRelicSlot}
          onQuickEquipRelic={handleQuickEquipRelic}
          visualSettings={visualSettings}
          onToggleProjectileOutlines={handleToggleProjectileOutlines}
          onChangePlayerOpacity={handleChangePlayerOpacity}
          onClose={handleCloseHangar}
          onLaunchSortie={
            phase === 'PREFLIGHT' ? handleLaunchFromPreflight : undefined
          }
        />
      )}

      {/* Pause, Victory, and Game Over Modals */}
      {(phase === 'PAUSED' || phase === 'VICTORY' || phase === 'GAME_OVER') && (
        <EndModal
          variant={phase}
          stats={endStats}
          visualSettings={visualSettings}
          onToggleProjectileOutlines={handleToggleProjectileOutlines}
          onChangePlayerOpacity={handleChangePlayerOpacity}
          onResume={phase === 'PAUSED' ? handleTogglePause : undefined}
          onContinueEndless={
            phase === 'VICTORY' ? handleContinueEndless : undefined
          }
          onOpenHangar={handleOpenHangarFromVictory}
          onRestart={handleRestartSortie}
          onReturnTitle={handleReturnTitle}
        />
      )}
    </main>
  );
}
