import type { SchematicProgress } from '../game/schematics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MusicTrackId, soundEngine } from '../game/audio';
import {
  BazaarOffer,
  BazaarSession,
  generateBazaarSession,
  rerollBazaarSession,
} from '../game/bazaar';
import {
  BOUNTY_MUTATORS,
  computeBountyScalingForFrontier,
  getBountyPillarForStageId,
  getContractScalingFrontier,
  getMaxActiveBounties,
  getContractFactionId,
} from '../game/bounties';
import { getContractStrongboxExtras, getStagePillar } from '../game/bountyPillars';
import { pickFactionLine } from '../game/factions';
import {
  getHeldWritCount,
  getSlightedLine,
  MAX_HELD_WRITS,
  selectIndemnityItems,
  type ContractResultOutcome,
} from '../game/warrantBoard';
import { resolveBountyClearSpoils } from '../game/bountyRewards';
import {
  buildFinalMawStageConfig,
  getAllowedModuleIdsForAct,
  ENDLESS_DARK_MAX_STAGE,
  getStageById,
  getStageConfig,
  StageConfig,
} from '../game/campaign';
import { compileCastPlan } from '../game/chainCompiler';
import { CRAFT_ORB_META } from '../game/craftOrbs';
import { BASE_HULL_HP, evaluateDefenseMetrics } from '../game/defenseCompiler';
import { CollectedLootPayload, WinghoundEngine } from '../game/engine';
import { isApexSolariusStage } from '../game/eternalLight';
import type { PlaytestStageRecord } from '../game/playtestTypes';
import {
  buildOnHitAutoEquipTransmission,
  buildShieldCubePickupTransmission,
  evaluateExceptionalDropChatter,
  getActIntroChatter,
  getBaronFlightChatter,
  getBossDefeatChatter,
  getBossIntroChatter,
  getBossPhaseChatter,
  getBossSpecialAttackChatter,
  getBountyRivalChatter,
  getDoubleBossIntroChatter,
  getEndlessDarkIntroChatter,
  getEternalLightIntroChatter,
  getMawIntroChatter,
  getMawVoidInversionChatter,
  getSealedWritFoundChatter,
  RadioTransmission,
} from '../game/radioChatter';
import {
  BountyContract,
  BountyOutcomeSummary,
  BountyRunScaling,
  BountyVariant,
  CastPlan,
  CompiledDefenseProfile,
  CompiledMawBonuses,
  MawBargainId,
  MawCatalystId,
  CaseFileDebriefSummary,
  CraftOrbId,
  EternalLightProgressState,
  GamePhase,
  HudSnapshot,
  MawProgressState,
  ModuleItem,
  PickupToast,
  Rarity,
  RelicId,
  RunDropSummary,
  RunStats,
  SortieMode,
  VisualSettings,
  WeaponItem,
  WeaponSpecialtyId,
  WarrantBoardState,
  WritStampSummary,
} from '../game/types';
import { useRadioChatter } from './useRadioChatter';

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
  webSlowed: false,
  activeBlockIndex: 0,
  dropsOnField: 0,
  boss: null,
  waveModifier: null,
  bossLootWindowSec: 0,
  waveBannerText: null,
  lootCollectedCount: 0,
  pendingStageLootCount: 0,
  crackedBaronActive: false,
  awaitingBazaarWaveAdvance: false,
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
  radioChatterEnabled: boolean;
  experimentalMythics: boolean;
  castPlan: CastPlan;
  equippedWeapon: WeaponItem;
  openSlots: Record<number, ModuleItem | null>;
  defenseProfile: CompiledDefenseProfile;
  ownedRelicIds: RelicId[];
  selectedStageId: string;
  clearedStageIds: string[];
  /** Endless Dark Schematic ownership (drop pool gate for engine, Bazaar and bounty caches). */
  schematics: SchematicProgress;
  /** Pays an advertised warrant schematic (grant + module copy, or duplicate Scrip refund). */
  awardSchematicReward: (schematicId: string) => { granted: boolean; refundScrip: number };
  baronSeenInActs: number[];
  baronDryStagesInAct: Record<number, number>;
  seenChatterIds: string[];
  activeBounties: BountyContract[];
  firstBountyOrbAwarded: boolean;
  freeBountyGranted: boolean;
  highestUnlockedDarkDepth: number;
  getBuildTierForFrontier: (frontierLevel: number) => {
    tier: 'S+' | 'S' | 'A' | 'B' | 'C' | 'D';
    powerRatio: number;
  };
  stampNewBounty: (options?: {
    forcedVariant?: BountyVariant;
    forcedStageId?: string;
    source?: BountyContract['source'];
    allowReplaceWhenForced?: boolean;
  }) => BountyContract | null;
  consumeBountyContract: (contractId: string) => void;
  recordBountyFailedAttempt: (contractId: string) => {
    preserved: boolean;
    attemptsRemaining: number;
  };
  commitBountyEscrow: (
    items: CollectedLootPayload[],
    orbs: CraftOrbId[],
    scrip: number
  ) => void;
  markFirstBountyOrbAwarded: () => void;
  markFreeBountyGranted: () => void;
  /** Warrant Board (Phase 2): writs, Standing and Rook counters. */
  warrantBoard: WarrantBoardState;
  grantWarrantWrits: (
    count: number,
    source: 'warrant_drop' | 'bazaar_purchase' | 'dev'
  ) => { granted: number; overflowScrip: number };
  recordWarrantContractResult: (params: {
    contract: BountyContract;
    cleared: boolean;
    heistDoubled?: boolean;
    toolsGranted?: CraftOrbId[];
  }) => ContractResultOutcome & { rankUpLine?: string };
  recordWarrantRivalEvent: (
    event: 'arrival' | 'snatched' | 'defeated' | 'escaped',
    stolenCount: number
  ) => void;
  /** Phase 5: records a cleared authored Case File step and returns its debrief block. */
  recordCaseStepClear?: (contract: BountyContract, frontierLevel: number) => CaseFileDebriefSummary | undefined;
  postRequisitionSlip: (areaLevel: number) => void;
  /**
   * Phase 4 (§8.1): rolls the end-of-run writ table for one cleared stage / Maw depth with the
   * shared pity counter and grants the writ. `eligible: false` for stages that never roll.
   */
  rollStageWarrant: (stage: StageConfig) => { eligible: boolean; granted: boolean; overflowScrip: number };
  /** Phase 4: highest gear iLvl paid by an endgame contract strongbox (crafting cap input). */
  recordBountyStrongboxIlvl: (itemLevel: number) => void;
  markChatterSeen: (id: string) => void;
  recordHighScores: (stats: RunStats) => void;
  toggleMute: () => void;
  toggleAutoAim: () => void;
  markCampaignActive: () => void;
  collectLootImmediate: (
    payload: CollectedLootPayload,
    options?: { stageId?: string }
  ) => Omit<PickupToast, 'id' | 'timestamp'> & { autoEquipped?: boolean };
  clearStageLootLog: () => void;
  recordStageClear: (
    stage: StageConfig,
    stats: RunStats
  ) => { firstStageOneClear: boolean; grantedStarterModuleName?: string };
  addBrassScrip: (amount: number) => void;
  spendBrassScrip: (amount: number) => boolean;
  addPurchasedBazaarOffer: (offer: BazaarOffer) => void;
  recordBaronSeenInAct: (actNumber: number) => void;
  recordStageCompletedBaronPity: (actNumber: number, sawBaronThisStage: boolean) => void;
  getLoadoutTelemetryMeta: (
    stage: StageConfig,
    bountyOverride?: { enemyLevel: number } | null
  ) => {
    loadoutSummary: string;
    weaponIlvl: number;
    avgLoadoutIlvl: number;
    buildTier?: string;
    buildDps?: number;
    buildSwarmDps?: number;
  };
  mawProgress: MawProgressState;
  compiledMawBonuses: CompiledMawBonuses;
  eternalLightProgress: EternalLightProgressState;
  recordMawDepthCleared: (depth: number, wasBossDepth: boolean) => void;
  consumeMawBlueprintPriority: (specialty: WeaponSpecialtyId) => void;
  consumeArmedMawCatalysts: () => MawCatalystId[];
  consumeSolarSignet: () => boolean;
  onRecordStageTelemetry: (record: PlaytestStageRecord) => void;
}

export interface SortieDebriefBanner {
  outcome: 'victory' | 'defeat';
  stage: StageConfig;
  stats: RunStats;
  bountyOutcome?: BountyOutcomeSummary;
  unlockedAct?: number;
  unlockedEndlessDark?: boolean;
  conqueredEndlessDark?: boolean;
  firstStageOneClear?: boolean;
  grantedStarterModuleName?: string;
}

interface ActiveBountyEscrowSession {
  contract: BountyContract;
  scaling: BountyRunScaling;
  escrowPayloads: CollectedLootPayload[];
  escrowOrbs: CraftOrbId[];
  escrowScrip: number;
  escrowItems: RunDropSummary[];
}

function getPayloadItemLevel(payload: CollectedLootPayload): number | null {
  if (payload.kind === 'weapon') return payload.weapon.itemLevel;
  if (payload.kind === 'module') return payload.module.itemLevel;
  if (payload.kind === 'cube') return payload.cube.itemLevel;
  return null;
}

function summarizePayload(payload: CollectedLootPayload): RunDropSummary | null {
  if (payload.kind === 'weapon') {
    return { kind: 'weapon', label: payload.weapon.name, rarity: payload.weapon.rarity, itemLevel: payload.weapon.itemLevel, collected: true };
  }
  if (payload.kind === 'module') {
    return { kind: 'module', label: payload.module.name, rarity: payload.module.rarity, itemLevel: payload.module.itemLevel, collected: true };
  }
  if (payload.kind === 'cube') {
    return { kind: 'cube', label: payload.cube.name, rarity: payload.cube.rarity, itemLevel: payload.cube.itemLevel, collected: true };
  }
  return null;
}

export function useWinghoundEngine({
  visualSettings,
  autoAimEnabled,
  radioChatterEnabled,
  experimentalMythics,
  schematics,
  awardSchematicReward,
  castPlan,
  equippedWeapon,
  openSlots,
  defenseProfile,
  ownedRelicIds,
  selectedStageId,
  clearedStageIds,
  baronSeenInActs,
  baronDryStagesInAct,
  seenChatterIds,
  activeBounties,
  firstBountyOrbAwarded,
  freeBountyGranted,
  highestUnlockedDarkDepth,
  getBuildTierForFrontier,
  stampNewBounty,
  consumeBountyContract,
  recordBountyFailedAttempt,
  commitBountyEscrow,
  markFirstBountyOrbAwarded,
  markFreeBountyGranted,
  warrantBoard,
  grantWarrantWrits,
  recordWarrantContractResult,
  recordWarrantRivalEvent,
  recordCaseStepClear,
  postRequisitionSlip,
  rollStageWarrant,
  recordBountyStrongboxIlvl,
  markChatterSeen,
  recordHighScores,
  toggleMute,
  toggleAutoAim,
  markCampaignActive,
  collectLootImmediate,
  clearStageLootLog,
  recordStageClear,
  addBrassScrip,
  spendBrassScrip,
  addPurchasedBazaarOffer,
  recordBaronSeenInAct,
  recordStageCompletedBaronPity,
  getLoadoutTelemetryMeta,
  mawProgress,
  compiledMawBonuses,
  eternalLightProgress,
  recordMawDepthCleared,
  consumeMawBlueprintPriority,
  consumeArmedMawCatalysts,
  consumeSolarSignet,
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
  const [hangarOrigin, setHangarOrigin] = useState<'campaign_map' | 'playing'>(
    'campaign_map'
  );
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0
    );
  });
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [endStats, setEndStats] = useState<RunStats>(INITIAL_STATS);
  const [lastSortieDebrief, setLastSortieDebrief] =
    useState<SortieDebriefBanner | null>(null);
  const [toasts, setToasts] = useState<PickupToast[]>([]);
  const [bazaarSession, setBazaarSession] = useState<BazaarSession | null>(null);

  // Latest-callback refs for the isolated 60fps canvas engine
  const activeStageRef = useRef(activeStage);
  activeStageRef.current = activeStage;
  const collectLootImmediateRef = useRef(collectLootImmediate);
  collectLootImmediateRef.current = collectLootImmediate;
  const recordStageClearRef = useRef(recordStageClear);
  recordStageClearRef.current = recordStageClear;
  const addBrassScripRef = useRef(addBrassScrip);
  addBrassScripRef.current = addBrassScrip;
  const recordBaronSeenInActRef = useRef(recordBaronSeenInAct);
  recordBaronSeenInActRef.current = recordBaronSeenInAct;
  const recordStageCompletedBaronPityRef = useRef(recordStageCompletedBaronPity);
  recordStageCompletedBaronPityRef.current = recordStageCompletedBaronPity;
  const bazaarSessionRef = useRef(bazaarSession);
  bazaarSessionRef.current = bazaarSession;
  const getLoadoutMetaRef = useRef(getLoadoutTelemetryMeta);
  getLoadoutMetaRef.current = getLoadoutTelemetryMeta;
  const onRecordTelemetryRef = useRef(onRecordStageTelemetry);
  onRecordTelemetryRef.current = onRecordStageTelemetry;
  const isTouchDeviceRef = useRef(isTouchDevice);
  isTouchDeviceRef.current = isTouchDevice;
  const telemetryLoggedForStageRef = useRef(false);
  const seenChatterIdsRef = useRef(seenChatterIds);
  seenChatterIdsRef.current = seenChatterIds;
  const clearedStageIdsRef = useRef(clearedStageIds);
  clearedStageIdsRef.current = clearedStageIds;
  const markChatterSeenRef = useRef(markChatterSeen);
  markChatterSeenRef.current = markChatterSeen;
  const equippedWeaponRef = useRef(equippedWeapon);
  equippedWeaponRef.current = equippedWeapon;
  const schematicsRef = useRef(schematics);
  schematicsRef.current = schematics;
  const awardSchematicRewardRef = useRef(awardSchematicReward);
  awardSchematicRewardRef.current = awardSchematicReward;
  useEffect(() => {
    engineRef.current?.setSchematicProgress(schematics);
  }, [schematics]);
  const experimentalMythicsRef = useRef(experimentalMythics);
  experimentalMythicsRef.current = experimentalMythics;
  const exceptionalDropQuippedRef = useRef(false);
  const actIntroTimerRef = useRef<number | null>(null);
  const activeStartAtFinaleRef = useRef(false);
  const isSandboxRunRef = useRef(false);
  const hasSandboxOverrideRef = useRef(false);
  const [isSandboxRun, setIsSandboxRun] = useState(false);

  // Bounty & Escrow refs (always fresh inside isolated 60fps canvas callbacks)
  const activeBountyRunRef = useRef<ActiveBountyEscrowSession | null>(null);
  const activeBountiesRef = useRef(activeBounties);
  activeBountiesRef.current = activeBounties;
  const firstBountyOrbAwardedRef = useRef(firstBountyOrbAwarded);
  firstBountyOrbAwardedRef.current = firstBountyOrbAwarded;
  const freeBountyGrantedRef = useRef(freeBountyGranted);
  freeBountyGrantedRef.current = freeBountyGranted;
  const stampNewBountyRef = useRef(stampNewBounty);
  stampNewBountyRef.current = stampNewBounty;
  const consumeBountyContractRef = useRef(consumeBountyContract);
  consumeBountyContractRef.current = consumeBountyContract;
  const recordBountyFailedAttemptRef = useRef(recordBountyFailedAttempt);
  recordBountyFailedAttemptRef.current = recordBountyFailedAttempt;
  const commitBountyEscrowRef = useRef(commitBountyEscrow);
  commitBountyEscrowRef.current = commitBountyEscrow;
  const markFirstBountyOrbAwardedRef = useRef(markFirstBountyOrbAwarded);
  markFirstBountyOrbAwardedRef.current = markFirstBountyOrbAwarded;
  const markFreeBountyGrantedRef = useRef(markFreeBountyGranted);
  markFreeBountyGrantedRef.current = markFreeBountyGranted;
  const warrantBoardRef = useRef(warrantBoard);
  warrantBoardRef.current = warrantBoard;
  const grantWarrantWritsRef = useRef(grantWarrantWrits);
  grantWarrantWritsRef.current = grantWarrantWrits;
  const recordWarrantContractResultRef = useRef(recordWarrantContractResult);
  recordWarrantContractResultRef.current = recordWarrantContractResult;
  const recordWarrantRivalEventRef = useRef(recordWarrantRivalEvent);
  recordWarrantRivalEventRef.current = recordWarrantRivalEvent;
  const recordCaseStepClearRef = useRef(recordCaseStepClear);
  recordCaseStepClearRef.current = recordCaseStepClear;
  const postRequisitionSlipRef = useRef(postRequisitionSlip);
  postRequisitionSlipRef.current = postRequisitionSlip;
  const rollStageWarrantRef = useRef(rollStageWarrant);
  rollStageWarrantRef.current = rollStageWarrant;
  const recordBountyStrongboxIlvlRef = useRef(recordBountyStrongboxIlvl);
  recordBountyStrongboxIlvlRef.current = recordBountyStrongboxIlvl;
  /** Writs rolled from Maw depth clears during the current Maw run (EndModal stamp). */
  const mawWritTallyRef = useRef<WritStampSummary | null>(null);

  /** Rolls one cleared stage/depth against the §8.1 table and folds it into a stamp. */
  const rollWritForClear = (stage: StageConfig, into: WritStampSummary | null): WritStampSummary | null => {
    const res = rollStageWarrantRef.current(stage);
    if (!res.eligible) return into;
    const next: WritStampSummary = into ?? { pillar: getStagePillar(stage), rolled: 0, granted: 0, overflowScrip: 0 };
    if (res.granted) {
      next.rolled += 1;
      if (res.overflowScrip > 0) next.overflowScrip += res.overflowScrip;
      else next.granted += 1;
      const id = toastIdRef.current++;
      setToasts((prev) => [
        ...prev.slice(-4),
        {
          id,
          kind: 'warrant',
          rarity: 'warden',
          label:
            res.overflowScrip > 0
              ? `Writ Case Full · +${res.overflowScrip} Brass Scrip`
              : 'Sealed Writ → Warrant Board',
          timestamp: Date.now(),
        },
      ]);
    }
    return next;
  };

  /**
   * Failed/retreated Bounty: records the result (0 Standing, telemetry) and pays the
   * Underwriters R5 Indemnity (half the strongbox gear) when charged. Returns the
   * returned items' summaries. Ref-only so it is stable inside the canvas callbacks.
   */
  const settleFailedWarrantRef = useRef((bountyRun: ActiveBountyEscrowSession): RunDropSummary[] => {
    const result = recordWarrantContractResultRef.current({
      contract: bountyRun.contract,
      cleared: false,
    });
    if (!result.indemnityPaid) return [];
    const gear = bountyRun.escrowPayloads
      .map((payload) => ({ payload, itemLevel: getPayloadItemLevel(payload) }))
      .filter((e) => e.itemLevel !== null) as Array<{ payload: CollectedLootPayload; itemLevel: number }>;
    const returned = selectIndemnityItems(gear);
    if (returned.length === 0) return [];
    commitBountyEscrowRef.current(
      returned.map((e) => e.payload),
      [],
      0
    );
    return returned.map((e) => summarizePayload(e.payload)).filter((x): x is RunDropSummary => Boolean(x));
  });
  const settleFailedWarrant = (bountyRun: ActiveBountyEscrowSession) =>
    settleFailedWarrantRef.current(bountyRun);
  const mawProgressRef = useRef(mawProgress);
  mawProgressRef.current = mawProgress;
  const eternalLightProgressRef = useRef(eternalLightProgress);
  eternalLightProgressRef.current = eternalLightProgress;
  const compiledMawBonusesRef = useRef(compiledMawBonuses);
  compiledMawBonusesRef.current = compiledMawBonuses;
  const recordMawDepthClearedRef = useRef(recordMawDepthCleared);
  recordMawDepthClearedRef.current = recordMawDepthCleared;
  const consumeMawBlueprintPriorityRef = useRef(consumeMawBlueprintPriority);
  consumeMawBlueprintPriorityRef.current = consumeMawBlueprintPriority;
  const isMawRunRef = useRef(false);

  const radio = useRadioChatter({
    enabled: radioChatterEnabled,
    isTicking: phase === 'PLAYING' || phase === 'CAMPAIGN_MAP',
  });
  const enqueueChatterRef = useRef(radio.enqueueChatter);
  enqueueChatterRef.current = radio.enqueueChatter;
  const interruptChatterRef = useRef(radio.interruptChatter);
  interruptChatterRef.current = radio.interruptChatter;
  const clearChatterRef = useRef(radio.clearChatter);
  clearChatterRef.current = radio.clearChatter;
  const lastBossSpecialChatterAtRef = useRef(0);

  const cancelPendingActIntro = useCallback(() => {
    if (actIntroTimerRef.current !== null) {
      window.clearTimeout(actIntroTimerRef.current);
      actIntroTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => cancelPendingActIntro();
  }, [cancelPendingActIntro]);

  // Sync visual clarity settings into engine immediately
  useEffect(() => {
    engineRef.current?.setVisualSettings(visualSettings);
  }, [visualSettings]);

  // Sync Auto-Aim preference into engine immediately
  useEffect(() => {
    engineRef.current?.setAutoAimEnabled(autoAimEnabled);
  }, [autoAimEnabled]);

  // Sync recompiled CastPlan immediately into the isolated 60fps engine (anchored to active stage/bounty level)
  useEffect(() => {
    if (isSandboxRunRef.current && hasSandboxOverrideRef.current) return;
    const activeAreaLv = Math.max(
      activeStage.areaLevel,
      activeBountyRunRef.current?.scaling.frontierLevel ?? 0
    );
    const anchoredPlan = compileCastPlan(
      equippedWeapon,
      openSlots,
      compiledMawBonusesRef.current,
      defenseProfile,
      activeAreaLv
    );
    engineRef.current?.setCastPlan(anchoredPlan);
  }, [activeStage.areaLevel, castPlan, defenseProfile, equippedWeapon, openSlots]);

  // Sync recompiled DefenseProfile immediately into the isolated 60fps engine
  useEffect(() => {
    if (isSandboxRunRef.current && hasSandboxOverrideRef.current) return;
    engineRef.current?.setDefenseProfile(defenseProfile, ownedRelicIds);
  }, [defenseProfile, ownedRelicIds]);

  // Dynamically detect touch if user taps screen later
  useEffect(() => {
    const onFirstTouch = () => setIsTouchDevice(true);
    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
    return () => window.removeEventListener('touchstart', onFirstTouch);
  }, []);

  // Unlock WebAudio cleanly on first user gesture so menu/biome music can begin
  useEffect(() => {
    const unlockOnce = () => {
      soundEngine.unlock();
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true, once: true });
    window.addEventListener('keydown', unlockOnce, { passive: true, once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Adaptive 1930s biome, boss, menu, and bazaar soundtrack selection + modal ducking
  const isBossActive = Boolean(hud.boss);
  useEffect(() => {
    let track: MusicTrackId = 'menu';
    if (phase === 'BAZAAR') {
      track = 'bazaar';
    } else if (
      phase === 'TITLE_MENU' ||
      phase === 'CAMPAIGN_MAP' ||
      phase === 'PREFLIGHT' ||
      phase === 'GAME_OVER'
    ) {
      track = 'menu';
    } else if (isBossActive) {
      track = 'boss';
    } else if (activeStage.isEternalLight) {
      track = 'eternal_light';
    } else if (activeStage.isEndlessDark) {
      track = 'endless_dark';
    } else {
      const act = activeStage.actNumber;
      track =
        act === 1 ? 'act1' : act === 2 ? 'act2' : act === 3 ? 'act3' : 'act4';
    }
    soundEngine.setMusicTrack(track);
    soundEngine.setMusicDuck(
      phase === 'PAUSED' || phase === 'HANGAR' || phase === 'GAME_OVER'
    );
  }, [
    activeStage.actNumber,
    activeStage.isEndlessDark,
    activeStage.isEternalLight,
    isBossActive,
    phase,
  ]);

  // Mount isolated Canvas engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new WinghoundEngine(canvas, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onLootCollected: (payload) => {
        if (isSandboxRunRef.current) return;
        const id = toastIdRef.current++;

        if (payload.kind === 'warrant') {
          // Phase 2: a warrant tube is a Sealed Writ, opened later on the Warrant Board.
          const res = grantWarrantWritsRef.current(1, 'warrant_drop');
          const overflow = res.granted === 0;
          setToasts((prev) => [
            ...prev.slice(-4),
            {
              id,
              kind: 'warrant',
              rarity: 'warden',
              label: overflow
                ? `Writ Case Full · +${res.overflowScrip} Brass Scrip`
                : 'Sealed Writ → Warrant Board',
              timestamp: Date.now(),
            },
          ]);
          enqueueChatterRef.current(getSealedWritFoundChatter(overflow));
          return;
        }

        // 2. Active Bounty Escrow diversion: hold all collected loot until victory!
        const bountyRun = activeBountyRunRef.current;
        if (bountyRun) {
          if (payload.kind === 'orb') {
            bountyRun.escrowOrbs.push(payload.craftOrbId);
            const meta = CRAFT_ORB_META[payload.craftOrbId];
            setToasts((prev) => [
              ...prev.slice(-4),
              {
                id,
                kind: 'orb',
                rarity: meta.rarity,
                label: `[ESCROW] ${meta.name}`,
                timestamp: Date.now(),
              },
            ]);
          } else {
            bountyRun.escrowPayloads.push(payload);
            const summary: RunDropSummary | null =
              payload.kind === 'weapon'
                ? {
                    kind: 'weapon',
                    label: payload.weapon.name,
                    rarity: payload.weapon.rarity,
                    itemLevel: payload.weapon.itemLevel,
                    collected: true,
                  }
                : payload.kind === 'module'
                  ? {
                      kind: 'module',
                      label: payload.module.name,
                      rarity: payload.module.rarity,
                      itemLevel: payload.module.itemLevel,
                      collected: true,
                    }
                  : payload.kind === 'cube'
                    ? {
                        kind: 'cube',
                        label: payload.cube.name,
                        rarity: payload.cube.rarity,
                        itemLevel: payload.cube.itemLevel,
                        collected: true,
                      }
                    : payload.kind === 'relic'
                      ? {
                          kind: 'relic',
                          label: payload.relic.name,
                          rarity: 'mythic',
                          itemLevel: bountyRun.scaling.enemyLevel,
                          collected: true,
                        }
                      : null;
            if (summary) {
              bountyRun.escrowItems.push(summary);
              setToasts((prev) => [
                ...prev.slice(-4),
                {
                  id,
                  kind: summary.kind,
                  rarity: summary.rarity,
                  label: `[ESCROW] ${summary.label}`,
                  itemLevel: summary.itemLevel,
                  timestamp: Date.now(),
                },
              ]);
            }
          }
          engine.syncBountyEscrowCounts(
            bountyRun.escrowPayloads.length,
            bountyRun.escrowOrbs.length,
            bountyRun.escrowScrip
          );
          return;
        }

        // 3. Normal non-Bounty sortie (and Final Maw / Eternal Light runs): immediate inventory ingestion
        const currentStageId = activeStageRef.current.id;
        const toastMeta = collectLootImmediateRef.current(payload, {
          stageId: currentStageId,
        });
        if (payload.kind !== 'shard' && payload.kind !== 'seal') {
          setToasts((prev) => [
            ...prev.slice(-4),
            {
              id,
              ...toastMeta,
              timestamp: Date.now(),
            },
          ]);
        }

        // Stage 1-1 scripted On Hit payoff: Barnaby celebrates immediately (bypasses briefing hold)
        // only when it actually auto-equipped into the barrel.
        if (
          payload.kind === 'module' &&
          payload.module.archetypeId === 'on_hit_trigger' &&
          currentStageId === 'act1-1'
        ) {
          if (toastMeta.autoEquipped) {
            interruptChatterRef.current(buildOnHitAutoEquipTransmission());
          }
          return;
        }

        // Stage 1-2 scripted Energy Shield cube pickup: single non-blocking radio line.
        if (
          payload.kind === 'cube' &&
          payload.cube.cubeType === 'shield' &&
          currentStageId === 'act1-2'
        ) {
          enqueueChatterRef.current(buildShieldCubePickupTransmission());
          return;
        }

        if (
          payload.kind === 'orb' ||
          payload.kind === 'shard' ||
          payload.kind === 'seal' ||
          payload.kind === 'signet' ||
          payload.kind === 'catalyst'
        ) {
          return;
        }

        const itemLevel =
          payload.kind === 'weapon'
            ? payload.weapon.itemLevel
            : payload.kind === 'module'
              ? payload.module.itemLevel
              : payload.kind === 'cube'
                ? payload.cube.itemLevel
                : activeStageRef.current.areaLevel + 5;
        const rarity =
          payload.kind === 'weapon'
            ? payload.weapon.rarity
            : payload.kind === 'module'
              ? payload.module.rarity
              : payload.kind === 'cube'
                ? payload.cube.rarity
                : 'mythic';

        const dropChatter = evaluateExceptionalDropChatter({
          kind: payload.kind,
          rarity,
          itemLevel,
          stageAreaLevel: activeStageRef.current.areaLevel,
          equippedWeaponIlvl: equippedWeaponRef.current.itemLevel,
          equippedWeaponSlots: equippedWeaponRef.current.totalSlots,
          weaponSlots:
            payload.kind === 'weapon' ? payload.weapon.totalSlots : undefined,
          alreadyQuippedThisStage: exceptionalDropQuippedRef.current,
          seenChatterIds: seenChatterIdsRef.current,
        });
        if (dropChatter) {
          exceptionalDropQuippedRef.current = true;
          if (dropChatter.markSeenId) {
            markChatterSeenRef.current(dropChatter.markSeenId);
          }
          enqueueChatterRef.current(dropChatter.transmission);
        }
      },
      onGameOver: (stats) => {
        const sandbox = isSandboxRunRef.current;
        if (!sandbox && !telemetryLoggedForStageRef.current) {
          telemetryLoggedForStageRef.current = true;
          recordStageCompletedBaronPityRef.current(
            activeStageRef.current.actNumber,
            engine.getSawBaronThisStage()
          );
          onRecordTelemetryRef.current(
            engine.buildStageTelemetry('death', {
              ...getLoadoutMetaRef.current(
                activeStageRef.current,
                activeBountyRunRef.current?.scaling ?? null
              ),
              deviceClass: isTouchDeviceRef.current ? 'touch' : 'desktop',
            })
          );
        }
        cancelPendingActIntro();
        clearChatterRef.current();
        setBazaarSession(null);

        // Active Bounty defeat: consume one attempt (preserving contract if Deep Maw retry remains) & forfeit Escrow!
        const bountyRun = sandbox ? null : activeBountyRunRef.current;
        let finalStats = stats;
        if (bountyRun) {
          const retryResult = recordBountyFailedAttemptRef.current(bountyRun.contract.id);
          const mutMeta = BOUNTY_MUTATORS[bountyRun.contract.mutatorId];
          const indemnityItems = settleFailedWarrant(bountyRun);
          const forfeitedExtras = getContractStrongboxExtras(bountyRun.contract.stageId, {
            shardYieldMult: compiledMawBonusesRef.current.shardYieldMult,
          });
          const outcome: BountyOutcomeSummary = {
            pillar: forfeitedExtras.pillar,
            strongboxShards: forfeitedExtras.shards || undefined,
            strongboxSeals: forfeitedExtras.seals || undefined,
            cleared: false,
            caseFileStep: bountyRun.contract.caseStepId ? true : undefined,
            contractPreserved: retryResult.preserved || undefined,
            attemptsRemaining: retryResult.preserved ? retryResult.attemptsRemaining : undefined,
            variant: bountyRun.contract.variant,
            factionId: getContractFactionId(bountyRun.contract),
            markName: bountyRun.contract.markName,
            issuerLine:
              pickFactionLine(getContractFactionId(bountyRun.contract), 'fail', {
                markName: bountyRun.contract.markName,
              }) ?? undefined,
            mutatorId: bountyRun.contract.mutatorId,
            mutatorName: mutMeta.name,
            scaledLevel: bountyRun.scaling.enemyLevel,
            escrowItems: [...bountyRun.escrowItems],
            escrowOrbs: [...bountyRun.escrowOrbs],
            escrowScrip: bountyRun.escrowScrip,
            cacheGear: [],
            cacheOrbs: [],
            scriptedFirstOrb: false,
            advertisedTools: bountyRun.contract.advertisedTools,
            indemnityItems: indemnityItems.length > 0 ? indemnityItems : undefined,
          };
          finalStats = { ...stats, bountyOutcome: outcome };
          activeBountyRunRef.current = null;
          setSortieMode('open_bench');
        }

        setEndStats(finalStats);
        if (!sandbox) {
          recordHighScores(finalStats);
        } else {
          isSandboxRunRef.current = false;
          hasSandboxOverrideRef.current = false;
          setIsSandboxRun(false);
          setSortieMode('open_bench');
        }
        const wasMawRun = isMawRunRef.current;
        isMawRunRef.current = false;
        if (wasMawRun && !sandbox && mawWritTallyRef.current) {
          finalStats = { ...finalStats, writStamp: mawWritTallyRef.current };
          mawWritTallyRef.current = null;
        }
        engine.setPaused(true);
        if (
          (wasMawRun && finalStats.mawOutcome) ||
          (activeStageRef.current.isEternalLight && finalStats.lightOutcome)
        ) {
          setPhase('GAME_OVER');
          return;
        }
        setLastSortieDebrief(null);
        setPhase('GAME_OVER');
      },
      onVictoryReady: (stats) => {
        const sandbox = isSandboxRunRef.current;
        // Stage cleared: record progression and unlock next stage/Act (suppressed in Sandbox!)
        if (!sandbox && !telemetryLoggedForStageRef.current) {
          telemetryLoggedForStageRef.current = true;
          recordStageCompletedBaronPityRef.current(
            activeStageRef.current.actNumber,
            engine.getSawBaronThisStage()
          );
          onRecordTelemetryRef.current(
            engine.buildStageTelemetry('clear', {
              ...getLoadoutMetaRef.current(
                activeStageRef.current,
                activeBountyRunRef.current?.scaling ?? null
              ),
              deviceClass: isTouchDeviceRef.current ? 'touch' : 'desktop',
            })
          );
        }
        cancelPendingActIntro();
        setBazaarSession(null);

        const bountyRun = sandbox ? null : activeBountyRunRef.current;
        let finalStats = stats;
        if (bountyRun) {
          // 1. Consume contract (one attempt)
          consumeBountyContractRef.current(bountyRun.contract.id);

          // 2. Roll Bounty Clear Spoils & independent Craft Orb rewards via pure resolver
          const heistDoubled = engine.isBountyHeistDoubled();
          const secondaryMutatorId = engine.getBountySecondaryMutator();
          const {
            bonusPayloads,
            cacheGear,
            cacheOrbs,
            scriptedFirstOrb,
            advertisedTools,
          } = resolveBountyClearSpoils({
            stage: activeStageRef.current,
            variant: bountyRun.contract.variant,
            scaling: bountyRun.scaling,
            escrowItemCount: bountyRun.escrowItems.length,
            escrowOrbCount: bountyRun.escrowOrbs.length,
            firstBountyOrbAwarded: firstBountyOrbAwardedRef.current,
            mawBonuses: compiledMawBonusesRef.current,
            heistDoubled,
            contract: bountyRun.contract,
            allowedModuleIds: getAllowedModuleIdsForAct(5, schematicsRef.current),
          });
          if (scriptedFirstOrb) {
            markFirstBountyOrbAwardedRef.current();
          }
          // §8.4 endgame strongbox extras: Shards (Maw) / Seals (Light), paid with the strongbox.
          const extras = getContractStrongboxExtras(bountyRun.contract.stageId, {
            shardYieldMult: compiledMawBonusesRef.current.shardYieldMult,
          });
          if (extras.shards > 0) collectLootImmediateRef.current({ kind: 'shard', amount: extras.shards });
          if (extras.seals > 0) collectLootImmediateRef.current({ kind: 'seal', amount: extras.seals });
          if (extras.pillar !== 'dark') {
            const topIlvl = Math.max(0, ...bountyRun.escrowItems.filter((d) => d.kind !== 'relic').map((d) => d.itemLevel), ...cacheGear.map((d) => d.itemLevel));
            if (topIlvl > 0) recordBountyStrongboxIlvlRef.current(topIlvl);
          }
          const standingResult = recordWarrantContractResultRef.current({
            contract: bountyRun.contract,
            cleared: true,
            heistDoubled,
            toolsGranted: [...bountyRun.escrowOrbs, ...cacheOrbs],
          });
          const slightedId = bountyRun.contract.slightedFactionId;
          const slightedLine = slightedId ? getSlightedLine(slightedId) : undefined;
          // Phase 5: authored Case File step (progress, Scrip, Forge Note, debrief lines).
          const caseFile = recordCaseStepClearRef.current?.(bountyRun.contract, bountyRun.scaling.frontierLevel);
          // Advertised Endless Dark Schematic (decision record 0012), paid once on clear.
          const advertisedSchematic = bountyRun.contract.advertisedSchematic;
          const schematicPayout = advertisedSchematic
            ? awardSchematicRewardRef.current(advertisedSchematic)
            : null;

          // 4. Release & permanently commit all Escrow drops + Bounty Spoils + Orbs
          commitBountyEscrowRef.current(
            [...bountyRun.escrowPayloads, ...bonusPayloads],
            [...bountyRun.escrowOrbs, ...cacheOrbs],
            bountyRun.escrowScrip
          );
          soundEngine.playEscrowUnlock();

          const mutMeta = BOUNTY_MUTATORS[bountyRun.contract.mutatorId];
          const secMutMeta = secondaryMutatorId
            ? BOUNTY_MUTATORS[secondaryMutatorId]
            : null;
          const outcome: BountyOutcomeSummary = {
            pillar: extras.pillar,
            strongboxShards: extras.shards || undefined,
            strongboxSeals: extras.seals || undefined,
            cleared: true,
            variant: bountyRun.contract.variant,
            factionId: getContractFactionId(bountyRun.contract),
            markName: bountyRun.contract.markName,
            issuerLine: caseFile
              ? undefined
              : pickFactionLine(getContractFactionId(bountyRun.contract), 'clear', {
                  markName: bountyRun.contract.markName,
                }) ?? undefined,
            caseFile,
            mutatorId: bountyRun.contract.mutatorId,
            mutatorName: mutMeta.name,
            secondaryMutatorId: secondaryMutatorId ?? undefined,
            secondaryMutatorName: secMutMeta?.name,
            heistDoubled: heistDoubled || undefined,
            scaledLevel: bountyRun.scaling.enemyLevel,
            escrowItems: [...bountyRun.escrowItems],
            escrowOrbs: [...bountyRun.escrowOrbs],
            escrowScrip: bountyRun.escrowScrip,
            cacheGear,
            cacheOrbs,
            scriptedFirstOrb,
            advertisedTools: advertisedTools.length > 0 ? advertisedTools : undefined,
            schematicReward:
              advertisedSchematic && schematicPayout
                ? { schematicId: advertisedSchematic, ...schematicPayout }
                : undefined,
            standingGain: standingResult.gain,
            standingAfter: standingResult.standingAfter,
            rankUp:
              standingResult.rankAfter > standingResult.rankBefore
                ? { rank: standingResult.rankAfter, line: standingResult.rankUpLine }
                : undefined,
            slighted: slightedId && slightedLine ? { factionId: slightedId, line: slightedLine } : undefined,
          };
          finalStats = { ...stats, bountyOutcome: outcome };
          activeBountyRunRef.current = null;
          setSortieMode('open_bench');
        }

        const wasMawRun = isMawRunRef.current;
        isMawRunRef.current = false;
        const clearedStage = activeStageRef.current;
        let firstStageOneClear = false;
        let grantedStarterModuleName: string | undefined;
        if (!sandbox) {
          // §8.1 end-of-run writ stamp: Maw depths rolled as they cleared; Endless Dark and
          // Spire stages roll once here. Bounty sorties never roll (nor advance pity).
          if (wasMawRun) {
            if (mawWritTallyRef.current) finalStats = { ...finalStats, writStamp: mawWritTallyRef.current };
            mawWritTallyRef.current = null;
          } else if (!bountyRun) {
            const stamp = rollWritForClear(clearedStage, null);
            if (stamp) finalStats = { ...finalStats, writStamp: stamp };
          }
          if (!wasMawRun) {
            const clearOutcome = recordStageClearRef.current(clearedStage, finalStats);
            firstStageOneClear = clearOutcome.firstStageOneClear;
            grantedStarterModuleName = clearOutcome.grantedStarterModuleName;
          }
          recordHighScores(finalStats);
        } else {
          isSandboxRunRef.current = false;
          hasSandboxOverrideRef.current = false;
          setIsSandboxRun(false);
          setSortieMode('open_bench');
        }
        setEndStats(finalStats);
        engine.setPaused(true);

        if (
          (wasMawRun && finalStats.mawOutcome) ||
          (clearedStage.isEternalLight && finalStats.lightOutcome)
        ) {
          setPhase('VICTORY');
          return;
        }

        const unlockedAct =
          !sandbox &&
          clearedStage.isBossStage &&
          !clearedStage.isEndlessDark &&
          clearedStage.actNumber < 4
            ? clearedStage.actNumber + 1
            : undefined;
        const unlockedEndlessDark =
          !sandbox &&
          clearedStage.isBossStage &&
          !clearedStage.isEndlessDark &&
          clearedStage.actNumber === 4;
        const conqueredEndlessDark =
          !sandbox &&
          Boolean(clearedStage.isEndlessDark) &&
          clearedStage.endlessDepth === ENDLESS_DARK_MAX_STAGE;

        setLastSortieDebrief({
          outcome: 'victory',
          stage: clearedStage,
          stats: finalStats,
          bountyOutcome: finalStats.bountyOutcome,
          unlockedAct,
          unlockedEndlessDark,
          conqueredEndlessDark,
          firstStageOneClear: firstStageOneClear || undefined,
          grantedStarterModuleName,
        });
        setPhase('CAMPAIGN_MAP');
      },
      onBaronSpawned: () => {
        const res = getBaronFlightChatter('arrival', seenChatterIdsRef.current);
        if (res.markSeenId) markChatterSeenRef.current(res.markSeenId);
        enqueueChatterRef.current(res.transmission);
      },
      onBaronEscaped: () => {
        const res = getBaronFlightChatter('escaped', seenChatterIdsRef.current);
        enqueueChatterRef.current(res.transmission);
      },
      onBountyRivalEvent: ({ event, stolenCount }) => {
        const res = getBountyRivalChatter(event, stolenCount, seenChatterIdsRef.current, {
          priorEncounters: warrantBoardRef.current.rival.encounters,
          arcComplete: warrantBoardRef.current.rival.arcComplete,
          pillar: activeBountyRunRef.current
            ? getBountyPillarForStageId(activeBountyRunRef.current.contract.stageId)
            : undefined,
        });
        recordWarrantRivalEventRef.current(event, stolenCount);
        res.markSeenIds?.forEach((id) => markChatterSeenRef.current(id));
        enqueueChatterRef.current(res.transmission);
      },
      onBaronDefeated: ({ actNumber, stageIndex, areaLevel, scripPurse }) => {
        if (isSandboxRunRef.current) return;
        addBrassScripRef.current(scripPurse);
        recordBaronSeenInActRef.current(actNumber);
        const session = generateBazaarSession(
          actNumber,
          stageIndex,
          areaLevel,
          compiledMawBonusesRef.current,
          !freeBountyGrantedRef.current,
          schematicsRef.current
        );
        setBazaarSession(session);
        postRequisitionSlipRef.current(areaLevel);
        const res = getBaronFlightChatter('cracked', seenChatterIdsRef.current);
        enqueueChatterRef.current(res.transmission);
        const id = toastIdRef.current++;
        setToasts((prev) => [
          ...prev.slice(-4),
          {
            id,
            kind: 'scrip',
            rarity: 'brass',
            label: `+${scripPurse} Brass Scrip · Bazaar Docked!`,
            timestamp: Date.now(),
          },
        ]);
      },
      onBossSpawned: ({ bossKind, evolutionTier }) => {
        lastBossSpecialChatterAtRef.current = 0;
        const res = getBossIntroChatter(
          bossKind,
          seenChatterIdsRef.current,
          evolutionTier
        );
        if (res.markSeenId) markChatterSeenRef.current(res.markSeenId);
        enqueueChatterRef.current(res.transmission);
      },
      onBossPhaseShift: ({ bossKind, phase: bossPhase }) => {
        enqueueChatterRef.current(getBossPhaseChatter(bossKind, bossPhase), {
          replaceQueuedPrefix: `${bossKind}_phase_`,
        });
      },
      onBossSpecialChatter: ({ bossKind, attackId, castIndex }) => {
        const now = Date.now();
        if (now - lastBossSpecialChatterAtRef.current < 12000) return;
        const tx = getBossSpecialAttackChatter(bossKind, attackId, castIndex);
        if (tx) {
          lastBossSpecialChatterAtRef.current = now;
          enqueueChatterRef.current(tx, { skipIfBusy: true });
        }
      },
      onBossDefeated: ({ bossKind, evolutionTier }) => {
        const res = getBossDefeatChatter(
          bossKind,
          seenChatterIdsRef.current,
          evolutionTier
        );
        if (res.markSeenId) markChatterSeenRef.current(res.markSeenId);
        // Clear any lingering mid-fight intro/phase/special chatter so only the defeat line plays
        interruptChatterRef.current(res.transmission);
      },
      onOpenBazaarRequested: () => {
        if (!bazaarSessionRef.current) return;
        engine.setPaused(true);
        soundEngine.playBazaarOpen();
        setPhase('BAZAAR');
      },
      onMawDepthCleared: ({ depth, wasBossDepth }) => {
        if (isSandboxRunRef.current) return;
        recordMawDepthClearedRef.current(depth, wasBossDepth);
        // §8.1: every cleared Maw depth rolls the writ table (granted now, stamped at run end).
        mawWritTallyRef.current = rollWritForClear(buildFinalMawStageConfig(depth), mawWritTallyRef.current);
      },
      onMawBossChaseDrop: ({ specialtyConsumed }) => {
        if (isSandboxRunRef.current) return;
        if (specialtyConsumed) {
          consumeMawBlueprintPriorityRef.current(specialtyConsumed);
        }
      },
      onSolariusBlueprintConsumed: (specialtyConsumed) => {
        if (isSandboxRunRef.current) return;
        consumeMawBlueprintPriorityRef.current(specialtyConsumed);
      },
      onMawVoidInversionBreach: () => {
        const res = getMawVoidInversionChatter(seenChatterIdsRef.current);
        if (!res) return;
        if (res.markSeenId) markChatterSeenRef.current(res.markSeenId);
        enqueueChatterRef.current(res.transmission);
      },
    });

    engine.setVisualSettings({
      projectileOutlines: visualSettings.projectileOutlines,
      playerProjectileOpacity: visualSettings.playerProjectileOpacity,
      showHitboxCore: visualSettings.showHitboxCore,
    });
    engine.setAutoAimEnabled(autoAimEnabled);
    engine.setSchematicProgress(schematicsRef.current);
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
    (
      stage: StageConfig,
      options?: {
        startAtFinaleWave?: boolean;
        isSandboxRun?: boolean;
        sandboxStartPhase?: 1 | 2 | 3;
        overrideLoadout?: {
          castPlan: CastPlan;
          defenseProfile: CompiledDefenseProfile;
          ownedRelicIds: RelicId[];
        };
      }
    ) => {
      const startAtFinaleWave = Boolean(options?.startAtFinaleWave);
      const sandbox = Boolean(options?.isSandboxRun);
      const sandboxStartPhase: 1 | 2 | 3 = options?.sandboxStartPhase ?? 1;

      // L-10 Apex Solarius consumes 1 Solar Signet on launch (bypassed in Sandbox)
      if (
        !sandbox &&
        stage.isEternalLight &&
        isApexSolariusStage(stage.lightStageIndex ?? 0)
      ) {
        if (!consumeSolarSignet()) {
          return;
        }
      }

      activeStartAtFinaleRef.current = startAtFinaleWave;
      isSandboxRunRef.current = sandbox;
      hasSandboxOverrideRef.current = Boolean(sandbox && options?.overrideLoadout);
      setIsSandboxRun(sandbox);

      const effectiveCastPlan = options?.overrideLoadout?.castPlan ?? castPlan;
      const effectiveDefenseProfile =
        options?.overrideLoadout?.defenseProfile ?? defenseProfile;
      const effectiveOwnedRelics =
        options?.overrideLoadout?.ownedRelicIds ?? ownedRelicIds;

      soundEngine.unlock();
      if (!sandbox) {
        markCampaignActive();
      }
      clearStageLootLog();
      cancelPendingActIntro();
      clearChatterRef.current();
      exceptionalDropQuippedRef.current = false;
      setBazaarSession(null);
      setLastSortieDebrief(null);
      setActiveStage(stage);
      setToasts([]);
      telemetryLoggedForStageRef.current = false;
      // Check if this stage carries an active Bounty Contract (suppressed in Sandbox!)
      const bountyContract = sandbox
        ? null
        : activeBountiesRef.current.find((b) => b.stageId === stage.id) ?? null;
      let activeBountyOption:
        | { contract: BountyContract; scaling: BountyRunScaling }
        | undefined;
      if (bountyContract) {
        // Phase 4: Maw/Light contracts scale off the contract stage's own area level.
        const frontier = getContractScalingFrontier(bountyContract.stageId, highestUnlockedDarkDepth);
        const frontierLv = frontier.frontierLevel;
        const buildEval = getBuildTierForFrontier(frontierLv);
        const defEval = evaluateDefenseMetrics(effectiveDefenseProfile, frontierLv);
        const scaling = computeBountyScalingForFrontier(
          frontier,
          buildEval.tier,
          buildEval.powerRatio,
          defEval.overallTier,
          compiledMawBonusesRef.current
        );
        activeBountyRunRef.current = {
          contract: bountyContract,
          scaling,
          escrowPayloads: [],
          escrowOrbs: [],
          escrowScrip: 0,
          escrowItems: [],
        };
        activeBountyOption = { contract: bountyContract, scaling };
        setSortieMode('locked_loadout');
      } else {
        activeBountyRunRef.current = null;
        setSortieMode(sandbox && options?.overrideLoadout ? 'locked_loadout' : 'open_bench');
      }

      isMawRunRef.current = false;
      mawWritTallyRef.current = null;
      const lp = eternalLightProgressRef.current;
      // A Spire contract is a Bounty sortie, not a Spire run: no Seals per kill, no Crown
      // progress, no Catalysts (the strongbox pays Seals instead, §8.4).
      const lightRunOption = stage.isEternalLight && !bountyContract
        ? (() => {
            const stageNum = stage.lightStageIndex ?? 1;
            const crown = stage.lightCrown ?? lp.selectedCrown;
            const cleared = lp.clearedByCrown[crown] ?? [];
            return {
              stageNum,
              crown,
              isFirstClear: !cleared.includes(stageNum),
              priorHighestCrown: lp.highestUnlockedCrown,
              priorDefeatedCrown: lp.highestDefeatedCrown,
              solariusAspect: stage.solariusAspect,
              pendingBlueprintPriority:
                mawProgressRef.current.pendingBlueprintPriority[0] ?? null,
            };
          })()
        : undefined;
      const launchAreaLevel = Math.max(
        stage.areaLevel,
        activeBountyOption?.scaling.frontierLevel ?? 0
      );
      const launchCastPlan =
        options?.overrideLoadout?.castPlan ??
        compileCastPlan(
          equippedWeapon,
          openSlots,
          compiledMawBonusesRef.current,
          effectiveDefenseProfile,
          launchAreaLevel
        );
      setPhase('PLAYING');
      engineRef.current?.startStage(
        stage,
        launchCastPlan,
        effectiveDefenseProfile,
        effectiveOwnedRelics,
        {
          seenInActs: baronSeenInActs,
          dryStagesInAct: baronDryStagesInAct,
        },
        {
          startAtFinaleWave,
          stageAlreadyCleared: clearedStageIdsRef.current.includes(stage.id),
          activeBounty: activeBountyOption,
          isSandboxRun: sandbox,
          sandboxStartPhase,
          experimentalMythics: experimentalMythicsRef.current,
          mawBonuses: compiledMawBonusesRef.current,
          unlockedSpecialties: compiledMawBonusesRef.current.unlockedSpecialties,
          lightRun: lightRunOption,
          seenChatterIds: seenChatterIdsRef.current,
        }
      );

      const scheduleStageIntroChatter = (
        tx: RadioTransmission,
        markSeenId?: string,
        delayMs = 240
      ) => {
        actIntroTimerRef.current = window.setTimeout(() => {
          actIntroTimerRef.current = null;
          if (markSeenId) {
            markChatterSeenRef.current(markSeenId);
          }
          enqueueChatterRef.current(tx);
        }, delayMs);
      };

      // Beginning-of-Act / Endless Dark / Eternal Light / Double Boss radio chatter
      if (bountyContract?.variant === 'double_boss' && startAtFinaleWave) {
        scheduleStageIntroChatter(getDoubleBossIntroChatter());
      } else if (
        !bountyContract &&
        stage.isEternalLight &&
        stage.lightStageIndex &&
        !startAtFinaleWave
      ) {
        const intro = getEternalLightIntroChatter(
          stage.lightStageIndex,
          stage.lightCrown ?? lp.selectedCrown,
          seenChatterIdsRef.current
        );
        if (intro) {
          scheduleStageIntroChatter(intro.transmission, intro.markSeenId);
        }
      } else if (
        !bountyContract &&
        stage.isEndlessDark &&
        stage.endlessDepth &&
        stage.darkStratum &&
        !startAtFinaleWave
      ) {
        const intro = getEndlessDarkIntroChatter(
          stage.endlessDepth,
          stage.darkStratum,
          seenChatterIdsRef.current
        );
        if (intro) {
          scheduleStageIntroChatter(intro.transmission, intro.markSeenId);
        }
      } else if (
        !bountyContract &&
        !stage.isEndlessDark &&
        !stage.isEternalLight &&
        stage.stageIndex === 1 &&
        !startAtFinaleWave
      ) {
        const intro = getActIntroChatter(
          stage.actNumber,
          seenChatterIdsRef.current
        );
        if (intro) {
          scheduleStageIntroChatter(intro.transmission, intro.markSeenId);
        }
      }
    },
    [
      baronDryStagesInAct,
      baronSeenInActs,
      cancelPendingActIntro,
      castPlan,
      clearStageLootLog,
      consumeSolarSignet,
      defenseProfile,
      equippedWeapon,
      getBuildTierForFrontier,
      highestUnlockedDarkDepth,
      markCampaignActive,
      openSlots,
      ownedRelicIds,
    ]
  );

  const launchMawRun = useCallback(
    (startDepth?: number, tauntTier?: 0 | 1 | 2 | 3) => {
      const maw = mawProgressRef.current;
      const bonuses = compiledMawBonusesRef.current;
      const depth = Math.max(1, Math.floor(startDepth ?? maw.selectedStartDepth));
      const taunt = (tauntTier ?? maw.selectedTauntTier) as 0 | 1 | 2 | 3;
      const stage = buildFinalMawStageConfig(depth);

      activeStartAtFinaleRef.current = false;
      isSandboxRunRef.current = false;
      hasSandboxOverrideRef.current = false;
      isMawRunRef.current = true;
      mawWritTallyRef.current = null;
      setIsSandboxRun(false);
      activeBountyRunRef.current = null;
      setSortieMode('open_bench');

      soundEngine.unlock();
      markCampaignActive();
      clearStageLootLog();
      cancelPendingActIntro();
      clearChatterRef.current();
      exceptionalDropQuippedRef.current = false;
      setBazaarSession(null);
      setLastSortieDebrief(null);
      setActiveStage(stage);
      setToasts([]);
      telemetryLoggedForStageRef.current = false;

      const mawCastPlan = compileCastPlan(
        equippedWeapon,
        openSlots,
        bonuses,
        defenseProfile,
        stage.areaLevel
      );
      const activeCatalysts = consumeArmedMawCatalysts();
      setPhase('PLAYING');
      engineRef.current?.startMawRun(
        depth,
        taunt,
        mawCastPlan,
        defenseProfile,
        ownedRelicIds,
        {
          bonuses,
          unlockedSpecialties: bonuses.unlockedSpecialties,
          pendingBlueprintPriority: maw.pendingBlueprintPriority[0] ?? null,
          priorBestDepth: maw.bestClearedDepth,
          priorVoidBreach: maw.eternalLightBreached,
          activeCatalysts,
          experimentalMythics: experimentalMythicsRef.current,
          seenChatterIds: seenChatterIdsRef.current,
        }
      );

      const mawIntro = getMawIntroChatter(depth, seenChatterIdsRef.current);
      actIntroTimerRef.current = window.setTimeout(() => {
        actIntroTimerRef.current = null;
        if (mawIntro.markSeenId) markChatterSeenRef.current(mawIntro.markSeenId);
        enqueueChatterRef.current(mawIntro.transmission);
      }, 240);
    },
    [
      cancelPendingActIntro,
      castPlan,
      clearStageLootLog,
      consumeArmedMawCatalysts,
      defenseProfile,
      equippedWeapon,
      markCampaignActive,
      openSlots,
      ownedRelicIds,
    ]
  );

  const continueMawAfterBoss = useCallback((bargainId?: MawBargainId) => {
    engineRef.current?.continueMawAfterBoss(bargainId);
  }, []);

  const extractFromMaw = useCallback(() => {
    engineRef.current?.extractFromMaw();
  }, []);

  const dismissSortieDebrief = useCallback(() => {
    setLastSortieDebrief(null);
  }, []);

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

  const closeHangar = useCallback(() => {
    if (hangarOrigin === 'campaign_map') {
      setPhase('CAMPAIGN_MAP');
      return;
    }
    setPhase('PLAYING');
    engineRef.current?.setPaused(false);
  }, [hangarOrigin]);

  const setCombatPaused = useCallback(
    (paused: boolean) => {
      if (phase !== 'PLAYING') return;
      engineRef.current?.setPaused(paused);
    },
    [phase]
  );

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
    const sandbox = isSandboxRunRef.current;
    if (
      !sandbox &&
      !telemetryLoggedForStageRef.current &&
      engineRef.current &&
      (phase === 'PAUSED' ||
        phase === 'PLAYING' ||
        phase === 'HANGAR' ||
        phase === 'BAZAAR')
    ) {
      telemetryLoggedForStageRef.current = true;
      recordStageCompletedBaronPityRef.current(
        activeStageRef.current.actNumber,
        engineRef.current.getSawBaronThisStage()
      );
      onRecordTelemetryRef.current(
        engineRef.current.buildStageTelemetry('retreat', {
          ...getLoadoutMetaRef.current(
            activeStageRef.current,
            activeBountyRunRef.current?.scaling ?? null
          ),
          deviceClass: isTouchDeviceRef.current ? 'touch' : 'desktop',
        })
      );
    }
    // Retreating from an active Bounty spends one attempt (preserving contract if a retry remains) and forfeits Escrow
    if (!sandbox && activeBountyRunRef.current) {
      recordBountyFailedAttemptRef.current(activeBountyRunRef.current.contract.id);
      settleFailedWarrant(activeBountyRunRef.current);
      activeBountyRunRef.current = null;
      setSortieMode('open_bench');
    }
    if (sandbox) {
      isSandboxRunRef.current = false;
      hasSandboxOverrideRef.current = false;
      setIsSandboxRun(false);
      setSortieMode('open_bench');
    }
    cancelPendingActIntro();
    clearChatterRef.current();
    setBazaarSession(null);
    setLastSortieDebrief(null);
    engineRef.current?.setPaused(true);
    setPhase('CAMPAIGN_MAP');
  }, [cancelPendingActIntro, phase]);

  const openBazaar = useCallback(() => {
    if (!bazaarSessionRef.current) return;
    engineRef.current?.setPaused(true);
    soundEngine.playBazaarOpen();
    setPhase('BAZAAR');
  }, []);

  const closeBazaar = useCallback(() => {
    setPhase('PLAYING');
    engineRef.current?.setPaused(false);
  }, []);

  const advanceWaveFromBazaar = useCallback(() => {
    setBazaarSession(null);
    setPhase('PLAYING');
    engineRef.current?.setPaused(false);
    engineRef.current?.dismissBazaarAndAdvanceWave();
  }, []);

  const buyBazaarOffer = useCallback(
    (offerId: string) => {
      const current = bazaarSessionRef.current;
      if (!current) return;
      const target = current.offers.find((o) => o.id === offerId);
      if (!target || target.purchased) return;
      if (!spendBrassScrip(target.price)) return;

      addPurchasedBazaarOffer(target);
      soundEngine.playCoinClink();
      setBazaarSession((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          offers: prev.offers.map((o) =>
            o.id === offerId ? { ...o, purchased: true } : o
          ),
        };
      });
    },
    [addPurchasedBazaarOffer, spendBrassScrip]
  );

  /** Bazaar warrant purchase (or the free first warrant): adds a Sealed Writ (§4.1). */
  const buyBazaarWarrant = useCallback((): { ok: boolean } => {
    const current = bazaarSessionRef.current;
    if (!current?.warrantOffer || current.warrantOffer.purchased) {
      return { ok: false };
    }
    if (getHeldWritCount(warrantBoardRef.current) >= MAX_HELD_WRITS) {
      return { ok: false };
    }
    const price = current.warrantOffer.price;
    if (price > 0 && !spendBrassScrip(price)) {
      return { ok: false };
    }
    grantWarrantWritsRef.current(1, 'bazaar_purchase');
    if (price === 0) {
      markFreeBountyGrantedRef.current();
    }
    soundEngine.playWarrantStamp();
    setBazaarSession((prev) => {
      if (!prev?.warrantOffer) return prev;
      return {
        ...prev,
        warrantOffer: { ...prev.warrantOffer, purchased: true },
      };
    });
    const id = toastIdRef.current++;
    setToasts((prev) => [
      ...prev.slice(-4),
      {
        id,
        kind: 'warrant',
        rarity: 'warden',
        label: 'Writ added to your Warrant Board',
        timestamp: Date.now(),
      },
    ]);
    return { ok: true };
  }, [spendBrassScrip]);

  const rerollBazaar = useCallback(() => {
    const current = bazaarSessionRef.current;
    if (!current || current.rerollsUsed >= current.maxRerolls) return;
    if (!spendBrassScrip(current.rerollCost)) return;

    soundEngine.playBazaarRestock();
    setBazaarSession((prev) => (prev ? rerollBazaarSession(prev) : prev));
  }, [spendBrassScrip]);

  const returnTitle = useCallback(() => {
    isSandboxRunRef.current = false;
    hasSandboxOverrideRef.current = false;
    setIsSandboxRun(false);
    setSortieMode('open_bench');
    cancelPendingActIntro();
    clearChatterRef.current();
    setBazaarSession(null);
    setLastSortieDebrief(null);
    setPhase('TITLE_MENU');
    engineRef.current?.setPaused(true);
  }, [cancelPendingActIntro]);

  const jumpSandboxBossPhase = useCallback((targetPhase: 1 | 2 | 3) => {
    if (!isSandboxRunRef.current) return;
    engineRef.current?.jumpSandboxBossPhase(targetPhase);
    setPhase('PLAYING');
    engineRef.current?.setPaused(false);
  }, []);

  const restartSandboxBoss = useCallback(() => {
    if (!isSandboxRunRef.current) return;
    clearChatterRef.current();
    engineRef.current?.restartSandboxBoss();
    setPhase('PLAYING');
    engineRef.current?.setPaused(false);
  }, []);

  const finishBossLootEarly = useCallback(() => {
    engineRef.current?.finishBossLootWindowEarly();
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
        } else if (e.code === 'KeyX' && radio.activeChatter) {
          e.preventDefault();
          radio.dismissChatter();
        } else if (e.code === 'Escape') {
          e.preventDefault();
          returnTitle();
        }
        return;
      }

      if (phase === 'PLAYING') {
        if (e.code === 'KeyE' && hud.awaitingBazaarWaveAdvance && bazaarSessionRef.current) {
          e.preventDefault();
          openBazaar();
        } else if (
          (e.code === 'Enter' || e.code === 'Space') &&
          hud.awaitingBazaarWaveAdvance
        ) {
          e.preventDefault();
          advanceWaveFromBazaar();
        } else if (e.code === 'Tab' || e.code === 'KeyE') {
          e.preventDefault();
          openHangarMidRun();
        } else if (e.code === 'KeyQ') {
          e.preventDefault();
          toggleAutoAim();
        } else if (e.code === 'KeyX') {
          if (radio.activeChatter) {
            e.preventDefault();
            radio.dismissChatter();
          }
        } else if (e.code === 'Escape') {
          e.preventDefault();
          togglePause();
        } else if (e.code === 'Enter' && hud.bossLootWindowSec > 0) {
          e.preventDefault();
          engineRef.current?.finishBossLootWindowEarly();
        }
        return;
      }

      if (phase === 'BAZAAR') {
        if (e.code === 'Escape' || e.code === 'KeyE') {
          e.preventDefault();
          closeBazaar();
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
        return;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    advanceWaveFromBazaar,
    closeBazaar,
    closeHangar,
    hud.awaitingBazaarWaveAdvance,
    hud.bossLootWindowSec,
    openBazaar,
    openCampaignMap,
    openHangarFromMap,
    openHangarMidRun,
    phase,
    radio,
    returnTitle,
    toggleAutoAim,
    toggleMute,
    togglePause,
  ]);

  const hangarModalMode: 'preflight' | 'mid_run_open' | 'mid_run_locked' =
    phase === 'PREFLIGHT'
      ? 'preflight'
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
    hud,
    endStats,
    lastSortieDebrief,
    dismissSortieDebrief,
    toasts,
    bazaarSession,
    activeChatter: radio.activeChatter,
    /** Calm-space transmissions (e.g. Rook's Tips on the Warrant Board, Phase 5). */
    enqueueChatter: radio.enqueueChatter,
    dismissChatter: radio.dismissChatter,
    setChatterHeld: radio.setChatterHeld,
    openCampaignMap,
    launchStage,
    launchMawRun,
    continueMawAfterBoss,
    extractFromMaw,
    openHangarFromMap,
    openHangarMidRun,
    closeHangar,
    openBazaar,
    closeBazaar,
    buyBazaarOffer,
    buyBazaarWarrant,
    rerollBazaar,
    advanceWaveFromBazaar,
    setCombatPaused,
    togglePause,
    retreatToCampaignMap,
    returnTitle,
    finishBossLootEarly,
    isSandboxRun,
    jumpSandboxBossPhase,
    restartSandboxBoss,
  };
}
