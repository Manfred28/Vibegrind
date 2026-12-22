import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { evaluateBuildForAct } from '../game/balanceAnalyzer';
import type { BazaarSession } from '../game/bazaar';
import { describeCastPlan, resolveBarrelModules } from '../game/chainReadout';
import { getTotalCraftOrbCount } from '../game/craftOrbs';
import {
  buildArmorFirstSightTransmission,
  type RadioTransmission,
} from '../game/radioChatter';
import { trackTutorialEvent } from '../game/telemetry';
import type { FirstSeenSpotlightId } from '../game/tutorialCopy';
import {
  isDefenseTutorialReady,
  isFirstHangarLessonReady,
  isStageOneComboTutorialReady,
  pickFirstHangarLessonTarget,
  type FirstHangarLessonTarget,
} from '../game/tutorialTriggers';
import type {
  BountyContract,
  CastPlan,
  CraftOrbInventory,
  DefenseGridState,
  GamePhase,
  HudSnapshot,
  ModuleItem,
  PowerCubeItem,
  SavedProgress,
  VisualSettings,
  WarrantBoardState,
  WeaponItem,
} from '../game/types';
import { getHeldWritCount } from '../game/warrantBoard';

export type FirstHangarLessonStep = 'idle' | 'readout' | 'goal' | 'done';

export interface FirstHangarBuildSnapshot {
  sentences: string[];
  singleTargetDps: number;
  swarmDps: number;
  shotsPerSecond: number;
}

export interface FirstHangarLessonState {
  step: FirstHangarLessonStep;
  hintRevealed: boolean;
  wrongActionDetected: boolean;
  suggestedTarget: FirstHangarLessonTarget | null;
  beforeSnapshot: FirstHangarBuildSnapshot | null;
  afterSnapshot: FirstHangarBuildSnapshot | null;
  onAdvanceToGoal: () => void;
  onWrongAction: () => void;
  onDismissDone: () => void;
  onSkip: () => void;
}

export interface UseTutorialsParams {
  saved: SavedProgress;
  visualSettings: VisualSettings;
  phase: GamePhase;
  hud: HudSnapshot;
  clearedStageIds: string[];
  equippedWeapon: WeaponItem;
  openSlots: Record<number, ModuleItem | null>;
  cargo: ModuleItem[];
  castPlan: CastPlan;
  defenseGrid: DefenseGridState;
  cubeCargo: PowerCubeItem[];
  craftOrbs: CraftOrbInventory;
  activeBounties: BountyContract[];
  warrantBoard: WarrantBoardState;
  bazaarSession: BazaarSession | null;
  enqueueChatter: (tx: RadioTransmission) => void;
  markTutorialCompleted: () => void;
  markDefenseTutorialCompleted: () => void;
  markArmorTutorialCompleted: () => void;
  markOrbTutorialCompleted: () => void;
  markVoidDecayTutorialCompleted: () => void;
  markBountyShopTutorialCompleted: () => void;
  markBountyTutorialCompleted: () => void;
  markSpotlightSeen: (spotlightId: string) => void;
  dismissBulletVisibilityTip: () => void;
  resetAllTutorials: () => void;
  assignSlot: (slotIndex: number, moduleId: string) => void;
  quickEquipModule: (moduleId: string) => boolean | void;
  swapSlots: (fromSlot: number, toSlot: number) => void;
  assignCubeCell: (cellIndex: number, cubeId: string) => void;
  quickEquipCube: (cubeId: string) => void;
}

const FIRST_HANGAR_HINT_DELAY_MS = 8000;

function captureBuildSnapshot(
  weapon: WeaponItem,
  openSlots: Record<number, ModuleItem | null>,
  castPlan: CastPlan
): FirstHangarBuildSnapshot {
  const readout = describeCastPlan(
    castPlan,
    resolveBarrelModules(weapon, openSlots)
  );
  const evalAct1 = evaluateBuildForAct(castPlan, weapon, 1);
  const shotsPerSecond =
    castPlan.fireInterval > 0 ? Number((1 / castPlan.fireInterval).toFixed(2)) : 0;
  return {
    sentences: readout.sentences,
    singleTargetDps: Math.round(evalAct1.singleTargetDps),
    swarmDps: Math.round(evalAct1.swarmDps),
    shotsPerSecond,
  };
}

/**
 * Owns all onboarding state, delayed-hint timers, non-blocking HUD callout flags,
 * generic first-seen spotlight tracking, and tutorial telemetry.
 *
 * By design, tutorials NEVER pause combat (`setCombatPaused` is never called here).
 */
export function useTutorials(params: UseTutorialsParams) {
  const {
    saved,
    visualSettings,
    phase,
    hud,
    clearedStageIds,
    equippedWeapon,
    openSlots,
    cargo,
    castPlan,
    defenseGrid,
    cubeCargo,
    craftOrbs,
    activeBounties,
    warrantBoard,
    bazaarSession,
    enqueueChatter,
    markTutorialCompleted,
    markDefenseTutorialCompleted,
    markArmorTutorialCompleted,
    markOrbTutorialCompleted,
    markVoidDecayTutorialCompleted,
    markBountyShopTutorialCompleted,
    markBountyTutorialCompleted,
    markSpotlightSeen,
    dismissBulletVisibilityTip,
    resetAllTutorials,
    assignSlot,
    quickEquipModule,
    swapSlots,
    assignCubeCell,
    quickEquipCube,
  } = params;

  const [tutorialsJustReset, setTutorialsJustReset] = useState(false);
  const [bulletTipTriggered, setBulletTipTriggered] = useState(false);
  const [armorTutorialTriggered, setArmorTutorialTriggered] = useState(false);
  const [stageOneHudDismissed, setStageOneHudDismissed] = useState(false);
  const [defensePickupNoticed, setDefensePickupNoticed] = useState(false);

  // First-Hangar goal-framed lesson state
  const [firstHangarStep, setFirstHangarStep] =
    useState<FirstHangarLessonStep>('idle');
  const [firstHangarHintRevealed, setFirstHangarHintRevealed] = useState(false);
  const [firstHangarWrongAction, setFirstHangarWrongAction] = useState(false);
  const [firstHangarBefore, setFirstHangarBefore] =
    useState<FirstHangarBuildSnapshot | null>(null);
  const [firstHangarAfter, setFirstHangarAfter] =
    useState<FirstHangarBuildSnapshot | null>(null);
  const firstHangarStartedAtRef = useRef<number | null>(null);
  const firstHangarGoalPendingSnapshotRef = useRef(false);
  const shownTelemetryKeysRef = useRef<Set<string>>(new Set());

  const emitShownOnce = useCallback((tutorialId: string, stepId: string) => {
    const key = `${tutorialId}:${stepId}`;
    if (shownTelemetryKeysRef.current.has(key)) return;
    shownTelemetryKeysRef.current.add(key);
    trackTutorialEvent('tutorial_shown', { tutorialId, stepId });
  }, []);

  const slottedCubeCount = useMemo(
    () => defenseGrid.cells.filter(Boolean).length,
    [defenseGrid.cells]
  );

  const hasSlottedOnHit = useMemo(() => {
    for (let i = 0; i < equippedWeapon.totalSlots; i += 1) {
      const mod = equippedWeapon.lockedSlots[i] ?? openSlots[i] ?? null;
      if (mod?.archetypeId === 'on_hit_trigger') return true;
    }
    return false;
  }, [equippedWeapon, openSlots]);

  // --- STAGE 1-1 NON-BLOCKING COMBAT HINT (clears immediately when On Hit auto-equips) ---
  const stageOneComboReady = isStageOneComboTutorialReady(hud);
  const showStageOneCombatHint =
    !saved.tutorialCompleted &&
    !stageOneHudDismissed &&
    phase === 'PLAYING' &&
    hud.stageId === 'act1-1' &&
    !hasSlottedOnHit &&
    !stageOneComboReady;

  useEffect(() => {
    if (showStageOneCombatHint) {
      emitShownOnce('stage1_first_flight', 'scoop_on_hit');
    }
  }, [emitShownOnce, showStageOneCombatHint]);

  // --- FIRST HANGAR VISIT LESSON (after clearing 1-1) ---
  const firstHangarLessonReady = useMemo(
    () =>
      isFirstHangarLessonReady({
        clearedStageIds,
        tutorialCompleted: saved.tutorialCompleted,
        tutorialsJustReset,
        cargoCount: cargo.length,
        weapon: equippedWeapon,
      }),
    [
      cargo.length,
      clearedStageIds,
      equippedWeapon,
      saved.tutorialCompleted,
      tutorialsJustReset,
    ]
  );

  const suggestedTarget = useMemo(
    () =>
      pickFirstHangarLessonTarget({
        weapon: equippedWeapon,
        openSlots,
        cargo,
      }),
    [cargo, equippedWeapon, openSlots]
  );

  // Enter Card 1 automatically when opening Hangar with the First Hangar lesson pending
  const isHangarOpen = phase === 'HANGAR' || phase === 'PREFLIGHT';
  useEffect(() => {
    if (!isHangarOpen) {
      if (firstHangarStep === 'done') {
        setFirstHangarStep('idle');
      }
      return;
    }
    if (firstHangarStep === 'idle' && firstHangarLessonReady) {
      setFirstHangarStep('readout');
      setFirstHangarHintRevealed(false);
      setFirstHangarWrongAction(false);
      setFirstHangarBefore(captureBuildSnapshot(equippedWeapon, openSlots, castPlan));
      setFirstHangarAfter(null);
      firstHangarStartedAtRef.current = Date.now();
      emitShownOnce('first_hangar', 'readout');
    }
  }, [
    castPlan,
    emitShownOnce,
    equippedWeapon,
    firstHangarLessonReady,
    firstHangarStep,
    isHangarOpen,
    openSlots,
  ]);

  // Delayed hint timer: reveal target highlight only after ~8s of inactivity in Card 2
  useEffect(() => {
    if (!isHangarOpen || firstHangarStep !== 'goal' || firstHangarHintRevealed) {
      return;
    }
    const timer = window.setTimeout(() => {
      setFirstHangarHintRevealed(true);
      trackTutorialEvent('tutorial_hint_revealed', {
        tutorialId: 'first_hangar',
        stepId: 'goal',
        reason: 'inactivity_timeout',
      });
    }, FIRST_HANGAR_HINT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [firstHangarHintRevealed, firstHangarStep, isHangarOpen]);

  // Capture the freshly compiled After snapshot right after the player completes Card 2
  useEffect(() => {
    if (!firstHangarGoalPendingSnapshotRef.current) return;
    firstHangarGoalPendingSnapshotRef.current = false;
    setFirstHangarAfter(captureBuildSnapshot(equippedWeapon, openSlots, castPlan));
  }, [castPlan, equippedWeapon, openSlots]);

  const advanceFirstHangarToGoal = useCallback(() => {
    if (firstHangarStep !== 'readout') return;
    setFirstHangarBefore(captureBuildSnapshot(equippedWeapon, openSlots, castPlan));
    setFirstHangarStep('goal');
    setFirstHangarHintRevealed(false);
    setFirstHangarWrongAction(false);
    trackTutorialEvent('tutorial_step_completed', {
      tutorialId: 'first_hangar',
      stepId: 'readout',
    });
    emitShownOnce('first_hangar', 'goal');
  }, [castPlan, emitShownOnce, equippedWeapon, firstHangarStep, openSlots]);

  const notifyFirstHangarWrongAction = useCallback(() => {
    if (firstHangarStep !== 'goal') return;
    setFirstHangarWrongAction(true);
    if (!firstHangarHintRevealed) {
      setFirstHangarHintRevealed(true);
      trackTutorialEvent('tutorial_hint_revealed', {
        tutorialId: 'first_hangar',
        stepId: 'goal',
        reason: 'wrong_action',
      });
    }
  }, [firstHangarHintRevealed, firstHangarStep]);

  const completeFirstHangarGoal = useCallback(() => {
    if (firstHangarStep !== 'goal' && firstHangarStep !== 'readout') return;
    const durationMs =
      firstHangarStartedAtRef.current !== null
        ? Math.max(0, Date.now() - firstHangarStartedAtRef.current)
        : 0;
    firstHangarGoalPendingSnapshotRef.current = true;
    setFirstHangarStep('done');
    setFirstHangarHintRevealed(false);
    setFirstHangarWrongAction(false);
    markTutorialCompleted();
    trackTutorialEvent('tutorial_step_completed', {
      tutorialId: 'first_hangar',
      stepId: 'goal',
    });
    trackTutorialEvent('tutorial_completed', {
      tutorialId: 'first_hangar',
      stepId: 'done',
      durationMs,
    });
  }, [firstHangarStep, markTutorialCompleted]);

  const dismissFirstHangarDone = useCallback(() => {
    setFirstHangarStep('idle');
  }, []);

  const skipFirstHangarLesson = useCallback(() => {
    const activeStep = firstHangarStep === 'idle' ? 'readout' : firstHangarStep;
    setFirstHangarStep('idle');
    setFirstHangarHintRevealed(false);
    setFirstHangarWrongAction(false);
    markTutorialCompleted();
    trackTutorialEvent('tutorial_skipped', {
      tutorialId: 'first_hangar',
      stepId: activeStep,
    });
  }, [firstHangarStep, markTutorialCompleted]);

  // --- STAGE 1-2 DEFENSE CALM-WINDOW HIGHLIGHT (NO COMBAT PAUSE) ---
  const showDefenseCalmHighlight = isDefenseTutorialReady({
    defenseTutorialCompleted: saved.defenseTutorialCompleted,
    tutorialsJustReset,
    slottedCubeCount,
    cubeCargoCount: cubeCargo.length,
    isPlaying: phase === 'PLAYING',
    hud,
  });

  // Show a single non-blocking HUD line when the Stage 1-2 shield cube is grabbed
  useEffect(() => {
    if (
      phase === 'PLAYING' &&
      hud.stageId === 'act1-2' &&
      !saved.defenseTutorialCompleted &&
      (hud.scriptedDefensePairCollected ?? 0) >= 1 &&
      !defensePickupNoticed
    ) {
      setDefensePickupNoticed(true);
      emitShownOnce('defense_stage', 'shield_cube_pickup');
    }
  }, [
    defensePickupNoticed,
    emitShownOnce,
    hud.scriptedDefensePairCollected,
    hud.stageId,
    phase,
    saved.defenseTutorialCompleted,
  ]);

  useEffect(() => {
    if (phase !== 'PLAYING' || saved.defenseTutorialCompleted) {
      setDefensePickupNoticed(false);
    }
  }, [phase, saved.defenseTutorialCompleted]);

  const showDefensePickupHudLine =
    phase === 'PLAYING' &&
    !saved.defenseTutorialCompleted &&
    (defensePickupNoticed || showDefenseCalmHighlight) &&
    slottedCubeCount === 0 &&
    cubeCargo.length > 0;

  // --- BULLET VISIBILITY TIP (NON-BLOCKING, NO PAUSE) ---
  useEffect(() => {
    if (
      !bulletTipTriggered &&
      !saved.bulletVisibilityTipDismissed &&
      visualSettings.playerProjectileOpacity > 0.75 &&
      hud.activePlayerBullets >= 20 &&
      hud.activePlayerBullets > hud.activeEnemyBullets
    ) {
      setBulletTipTriggered(true);
      emitShownOnce('bullet_visibility', 'hud_banner');
    }
  }, [
    bulletTipTriggered,
    emitShownOnce,
    hud.activePlayerBullets,
    hud.activeEnemyBullets,
    saved.bulletVisibilityTipDismissed,
    visualSettings.playerProjectileOpacity,
  ]);

  const showBulletVisibilityTip =
    bulletTipTriggered &&
    !saved.bulletVisibilityTipDismissed &&
    visualSettings.playerProjectileOpacity > 0.75;

  // --- ACT 3 ARMOR SHELL BRIEFING (NON-BLOCKING BANNER + RADIO LINE, NO PAUSE) ---
  useEffect(() => {
    if (
      !armorTutorialTriggered &&
      !saved.armorTutorialCompleted &&
      phase === 'PLAYING' &&
      hud.hasArmoredEnemyOnField
    ) {
      setArmorTutorialTriggered(true);
      emitShownOnce('armor_shell', 'first_sight');
      enqueueChatter(buildArmorFirstSightTransmission());
    }
  }, [
    armorTutorialTriggered,
    emitShownOnce,
    enqueueChatter,
    hud.hasArmoredEnemyOnField,
    phase,
    saved.armorTutorialCompleted,
  ]);

  useEffect(() => {
    if (saved.armorTutorialCompleted) return;
    if (tutorialsJustReset) {
      if ((hud.stageArmorBreaks ?? 0) >= 2) {
        markArmorTutorialCompleted();
        trackTutorialEvent('tutorial_completed', {
          tutorialId: 'armor_shell',
          stepId: 'broken',
        });
      }
      return;
    }
    const clearedAct3OrHigher = clearedStageIds.some(
      (id) =>
        id.startsWith('act3-') ||
        id.startsWith('act4-') ||
        id.startsWith('dark-')
    );
    if ((hud.stageArmorBreaks ?? 0) >= 2 || clearedAct3OrHigher) {
      markArmorTutorialCompleted();
      trackTutorialEvent('tutorial_completed', {
        tutorialId: 'armor_shell',
        stepId: 'broken',
      });
    }
  }, [
    clearedStageIds,
    hud.stageArmorBreaks,
    markArmorTutorialCompleted,
    saved.armorTutorialCompleted,
    tutorialsJustReset,
  ]);

  const showArmorTutorial =
    armorTutorialTriggered &&
    !saved.armorTutorialCompleted &&
    phase === 'PLAYING';

  // --- WRAPPED HANGAR MUTATIONS ---
  const handleHangarAssignSlot = useCallback(
    (slotIndex: number, moduleId: string) => {
      assignSlot(slotIndex, moduleId);
      if (firstHangarStep === 'goal' || firstHangarStep === 'readout') {
        completeFirstHangarGoal();
      }
    },
    [assignSlot, completeFirstHangarGoal, firstHangarStep]
  );

  const handleHangarQuickEquipModule = useCallback(
    (moduleId: string) => {
      const equipped = quickEquipModule(moduleId);
      if (equipped === false) {
        if (firstHangarStep === 'goal') {
          notifyFirstHangarWrongAction();
        }
        return;
      }
      if (firstHangarStep === 'goal' || firstHangarStep === 'readout') {
        completeFirstHangarGoal();
      }
    },
    [
      completeFirstHangarGoal,
      firstHangarStep,
      notifyFirstHangarWrongAction,
      quickEquipModule,
    ]
  );

  const handleHangarSwapSlots = useCallback(
    (fromSlot: number, toSlot: number) => {
      swapSlots(fromSlot, toSlot);
      if (firstHangarStep === 'goal') {
        notifyFirstHangarWrongAction();
      }
    },
    [firstHangarStep, notifyFirstHangarWrongAction, swapSlots]
  );

  const handleHangarAssignCubeCell = useCallback(
    (cellIndex: number, cubeId: string) => {
      assignCubeCell(cellIndex, cubeId);
      if (!saved.defenseTutorialCompleted) {
        markDefenseTutorialCompleted();
        markSpotlightSeen('hangar_defense_tab');
        trackTutorialEvent('tutorial_completed', {
          tutorialId: 'defense_stage',
          stepId: 'bolt_cube',
        });
      }
    },
    [
      assignCubeCell,
      markDefenseTutorialCompleted,
      markSpotlightSeen,
      saved.defenseTutorialCompleted,
    ]
  );

  const handleHangarQuickEquipCube = useCallback(
    (cubeId: string) => {
      quickEquipCube(cubeId);
      if (!saved.defenseTutorialCompleted) {
        markDefenseTutorialCompleted();
        markSpotlightSeen('hangar_defense_tab');
        trackTutorialEvent('tutorial_completed', {
          tutorialId: 'defense_stage',
          stepId: 'bolt_cube',
        });
      }
    },
    [
      markDefenseTutorialCompleted,
      markSpotlightSeen,
      quickEquipCube,
      saved.defenseTutorialCompleted,
    ]
  );

  // --- GENERIC FIRST-SEEN SPOTLIGHT TELEMETRY & PERSISTENCE ---
  const handleSpotlightShown = useCallback(
    (spotlightId: FirstSeenSpotlightId) => {
      emitShownOnce(`spotlight_${spotlightId}`, 'intro');
    },
    [emitShownOnce]
  );

  const handleDismissSpotlight = useCallback(
    (spotlightId: FirstSeenSpotlightId, skipped = false) => {
      markSpotlightSeen(spotlightId);
      if (spotlightId === 'hangar_defense_tab') {
        markDefenseTutorialCompleted();
      }
      trackTutorialEvent(skipped ? 'tutorial_skipped' : 'tutorial_completed', {
        tutorialId: `spotlight_${spotlightId}`,
        stepId: 'intro',
      });
    },
    [markDefenseTutorialCompleted, markSpotlightSeen]
  );

  // --- DISMISS / SKIP HANDLERS WITH TELEMETRY ---
  const handleSkipStageOneBriefing = useCallback(() => {
    setStageOneHudDismissed(true);
    markTutorialCompleted();
    trackTutorialEvent('tutorial_skipped', {
      tutorialId: 'stage1_first_flight',
      stepId: 'scoop_on_hit',
    });
  }, [markTutorialCompleted]);

  const handleSkipDefenseTutorial = useCallback(() => {
    setDefensePickupNoticed(false);
    markDefenseTutorialCompleted();
    markSpotlightSeen('hangar_defense_tab');
    trackTutorialEvent('tutorial_skipped', {
      tutorialId: 'defense_stage',
      stepId: 'hud_notice',
    });
  }, [markDefenseTutorialCompleted, markSpotlightSeen]);

  const handleDismissArmorTutorial = useCallback(() => {
    markArmorTutorialCompleted();
    trackTutorialEvent('tutorial_completed', {
      tutorialId: 'armor_shell',
      stepId: 'first_sight',
    });
  }, [markArmorTutorialCompleted]);

  const handleDismissBulletVisibilityTip = useCallback(() => {
    dismissBulletVisibilityTip();
    trackTutorialEvent('tutorial_completed', {
      tutorialId: 'bullet_visibility',
      stepId: 'hud_banner',
    });
  }, [dismissBulletVisibilityTip]);

  const handleDismissVoidDecayTutorial = useCallback(() => {
    markVoidDecayTutorialCompleted();
    trackTutorialEvent('tutorial_completed', {
      tutorialId: 'void_decay',
      stepId: 'intro',
    });
  }, [markVoidDecayTutorialCompleted]);

  const handleDismissOrbTutorial = useCallback(() => {
    markOrbTutorialCompleted();
    markSpotlightSeen('hangar_forge_tab');
    trackTutorialEvent('tutorial_completed', {
      tutorialId: 'forge',
      stepId: 'intro',
    });
  }, [markOrbTutorialCompleted, markSpotlightSeen]);

  const handleDismissBountyShopTutorial = useCallback(() => {
    markBountyShopTutorialCompleted();
    trackTutorialEvent('tutorial_completed', {
      tutorialId: 'bounty_shop',
      stepId: 'intro',
    });
  }, [markBountyShopTutorialCompleted]);

  const handleDismissBountyTutorial = useCallback(() => {
    markBountyTutorialCompleted();
    trackTutorialEvent('tutorial_completed', {
      tutorialId: 'bounty_board',
      stepId: 'intro',
    });
  }, [markBountyTutorialCompleted]);

  const handleResetTutorials = useCallback(() => {
    resetAllTutorials();
    setTutorialsJustReset(true);
    setArmorTutorialTriggered(false);
    setBulletTipTriggered(false);
    setStageOneHudDismissed(false);
    setDefensePickupNoticed(false);
    setFirstHangarStep('idle');
    setFirstHangarHintRevealed(false);
    setFirstHangarWrongAction(false);
    setFirstHangarBefore(null);
    setFirstHangarAfter(null);
    firstHangarStartedAtRef.current = null;
    shownTelemetryKeysRef.current.clear();
  }, [resetAllTutorials]);

  // --- REMAINING PROGRESSIVE TUTORIAL FLAGS ---
  const showFarmingTip =
    saved.playerGuidanceEnabled &&
    !saved.farmingTipDismissed &&
    clearedStageIds.includes('act1-2');

  const showOrbTutorial =
    !saved.orbTutorialCompleted && getTotalCraftOrbCount(craftOrbs) > 0;

  const showVoidDecayTutorial =
    !saved.voidDecayTutorialCompleted &&
    Object.keys(castPlan.slotCalibrationLag ?? {}).length > 0;

  const showBountyShopTutorial =
    !saved.bountyShopTutorialCompleted && Boolean(bazaarSession?.warrantOffer);

  const showBountyTutorial =
    !saved.bountyTutorialCompleted &&
    (activeBounties.length > 0 || getHeldWritCount(warrantBoard) > 0);

  const emphasizeDebriefHangar =
    !saved.tutorialCompleted && clearedStageIds.includes('act1-1');

  const firstHangarLesson: FirstHangarLessonState = useMemo(
    () => ({
      step: firstHangarStep,
      hintRevealed: firstHangarHintRevealed,
      wrongActionDetected: firstHangarWrongAction,
      suggestedTarget,
      beforeSnapshot: firstHangarBefore,
      afterSnapshot: firstHangarAfter,
      onAdvanceToGoal: advanceFirstHangarToGoal,
      onWrongAction: notifyFirstHangarWrongAction,
      onDismissDone: dismissFirstHangarDone,
      onSkip: skipFirstHangarLesson,
    }),
    [
      advanceFirstHangarToGoal,
      dismissFirstHangarDone,
      firstHangarAfter,
      firstHangarBefore,
      firstHangarHintRevealed,
      firstHangarStep,
      firstHangarWrongAction,
      notifyFirstHangarWrongAction,
      skipFirstHangarLesson,
      suggestedTarget,
    ]
  );

  return {
    // HUD non-blocking flags (zero combat pauses)
    showStageOneCombatHint,
    showDefensePickupHudLine,
    showDefenseCalmHighlight,
    showArmorTutorial,
    showBulletVisibilityTip,
    // Debrief emphasis
    emphasizeDebriefHangar,
    // Hangar First-Flight Lesson + First-Seen Spotlight Registry
    firstHangarLesson,
    seenSpotlights: saved.seenSpotlights,
    onSpotlightShown: handleSpotlightShown,
    onDismissSpotlight: handleDismissSpotlight,
    // Remaining Hangar / Map / Bazaar tutorials
    showFarmingTip,
    showOrbTutorial,
    showVoidDecayTutorial,
    showBountyShopTutorial,
    showBountyTutorial,
    // Wrapped Hangar mutations
    handleHangarAssignSlot,
    handleHangarQuickEquipModule,
    handleHangarSwapSlots,
    handleHangarAssignCubeCell,
    handleHangarQuickEquipCube,
    // Dismiss / Skip / Reset callbacks
    handleSkipStageOneBriefing,
    handleSkipDefenseTutorial,
    handleDismissArmorTutorial,
    handleDismissBulletVisibilityTip,
    handleDismissVoidDecayTutorial,
    handleDismissOrbTutorial,
    handleDismissBountyShopTutorial,
    handleDismissBountyTutorial,
    handleResetTutorials,
  };
}
