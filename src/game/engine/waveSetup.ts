/**
 * Entry point for starting a wave, plus regular waves and swarm packs.
 */
import { soundEngine } from '../audio';
import { getEndlessDarkStratum, getStageConfig } from '../campaign';
import type { StageConfig } from '../campaign';
import { EnemyKind, EngineWorldState, SpawnEdge, hasActiveBountyMutator } from '../engineState';
import { WAVE_MODIFIER_HANDLERS, WaveModifierHandler, rollWaveModifier } from '../waveModifiers';
import type { WaveModifierSpec } from '../waveModifiers';
import { setupBossRushRound, setupBountyWave } from './bountyWaveSetup';
import { setupFinaleWave } from './finaleSetup';
import { resetWorldHazards } from './hazardRegistry';
import { setupMawWave } from './mawWaveSetup';
import { getBountyWaveModifierHandler } from './modifierHandlers';
import type { EngineRuntime } from './runtime';

export function setupWave(rt: EngineRuntime, waveNum: number): void {
  const w = rt.world;
  const stage = w.activeStage ?? getStageConfig(1, 1);
  w.waveSpawnQueue = [];
  w.waveSpawnTimer = 0.4;
  w.webSlowZones = [];
  w.player.webSlowed = false;
  w.player.webSlowMult = 1;
  w.waveClearDelay = 0;
  w.waveClearGraceSec = 2.0;
  w.holdZone = null;
  w.treasureTracker = null;
  w.crackedBaron = null;
  w.awaitingBazaarWaveAdvance = false;
  w.spawnWarnings = [];
  w.spawnSquad = null;
  w.flakZones = [];
  w.flakCooldown = 0;
  const prevStormEye = hasActiveBountyMutator(w, 'eye_of_storm') ? w.stormEye : null;
  resetWorldHazards(w);
  if (prevStormEye) {
    w.stormEye = prevStormEye;
  }
  w.modifierClearCrateAwarded = false;
  w.waveRegularDropsSpawned = 0;

  if (w.isFinalMawRun && !w.isSandboxRun) {
    setupMawWave(rt, stage, waveNum);
    return;
  }
  const bounty = w.activeBounty;
  if (bounty && bounty.contract.variant === 'boss_rush') {
    setupBossRushRound(rt, bounty, waveNum);
    return;
  }
  if (waveNum >= w.totalStageWaves) {
    setupFinaleWave(rt, waveNum);
    return;
  }
  setupRegularWave(rt, stage, waveNum);
}

function setupRegularWave(rt: EngineRuntime, stage: StageConfig, waveNum: number): void {
  const w = rt.world;
  const bounty = w.activeBounty;
  const totalWaves = w.totalStageWaves;
  const areaLevel = bounty ? bounty.scaling.enemyLevel : stage.areaLevel;
  // Active Bounties & Eternal Light replace random Sky Events (pure celestial choreography in Eternal Light)
  const modifier =
    bounty || stage.isEternalLight
      ? null
      : rollWaveModifier(
        waveNum,
        w.lastWaveModifierId,
        w.campaignModifierCount,
        totalWaves,
        stage.actNumber,
        w.stageModifierTriggered,
        {
          stageIndex: stage.stageIndex,
          seenInAct: w.baronSeenInActs.includes(stage.actNumber),
          dryStagesInAct: w.baronDryStagesInAct[stage.actNumber] ?? 0,
          stageAlreadyCleared: w.activeStageAlreadyCleared,
        }
      );
  w.activeWaveModifier = modifier;
  const modHandler = modifier
    ? WAVE_MODIFIER_HANDLERS[modifier.id]
    : getBountyWaveModifierHandler(w);

  if (bounty) {
    setupBountyWave(rt, bounty, waveNum);
  } else if (modifier && modHandler) {
    w.lastWaveModifierId = modifier.id;
    w.campaignModifierCount += 1;
    w.stageModifierTriggered = true;
    w.stageWaveEvents.push(modifier.id);
    w.waveBannerText = `${stage.code} · Wave ${waveNum}/${totalWaves} · ${modifier.name}`;
    w.waveBannerTimer = 2.1;
    soundEngine.playWaveModifierAlert(modHandler.alertTone);
  } else {
    w.waveBannerText = `${stage.code} ${stage.name} · Wave ${waveNum}/${totalWaves} · Lv ${areaLevel}`;
    w.waveBannerTimer = 1.8;
  }

  if (modHandler && modHandler.setupWave(rt.modifierCtx, waveNum)) {
    return;
  }

  queueRegularSpawns(rt, stage, waveNum, modifier, modHandler);
  if (stage.isEndlessDark && (stage.endlessDepth ?? 0) >= 21) {
    queueSwarmPack(w, stage, waveNum);
  }
}

function queueRegularSpawns(
  rt: EngineRuntime,
  stage: StageConfig,
  waveNum: number,
  modifier: WaveModifierSpec | null,
  modHandler: WaveModifierHandler | null
): void {
  const w = rt.world;
  const bounty = w.activeBounty;
  const baseCount = rt.biome.getWaveBaseCount(waveNum, stage.isBossStage);
  const delayBase = rt.biome.getWaveBaseDelay(waveNum, stage.isBossStage);
  const stageDensityBonus = stage.stageIndex >= 3 ? 1 : 0;
  const earlyActTrim =
    !bounty && !stage.isEndlessDark && !stage.isEternalLight
      ? stage.actNumber === 1
        ? stage.stageIndex <= 2
          ? -2
          : -1
        : stage.actNumber === 2 && stage.stageIndex === 1
          ? -1
          : 0
      : 0;
  const earlyActDelayMult =
    !bounty && !stage.isEndlessDark && !stage.isEternalLight
      ? stage.actNumber === 1
        ? stage.stageIndex <= 2
          ? 1.24
          : 1.12
        : stage.actNumber === 2 && stage.stageIndex === 1
          ? 1.08
          : 1.0
      : 1.0;
  const stageDelayMult = 1 - stageDensityBonus * 0.025;
  const rawBase = Math.max(4, baseCount + stageDensityBonus + earlyActTrim);

  const bountyCountMult = hasActiveBountyMutator(w, 'swarm')
    ? 1.25
    : hasActiveBountyMutator(w, 'ace_squadron')
      ? 1.1
      : 1.0;
  const bountyDelayMult = hasActiveBountyMutator(w, 'swarm') ? 0.88 : 1.0;

  const scaledCount = Math.min(
    24,
    Math.max(
      rawBase,
      Math.round(rawBase * (modifier ? modifier.enemyCountMult : bountyCountMult))
    )
  );
  const scaledDelay = Math.max(
    0.38,
    delayBase *
      stageDelayMult *
      earlyActDelayMult *
      (modifier ? modifier.spawnDelayMult : bountyDelayMult)
  );

  const eliteIndices = modHandler?.selectEliteIndices
    ? modHandler.selectEliteIndices(waveNum, scaledCount)
    : pickEliteIndices(w, waveNum, scaledCount);

  const darkStratum =
    stage.isEndlessDark && stage.endlessDepth
      ? getEndlessDarkStratum(stage.endlessDepth)
      : null;
  const fixedT2Pack = stage.tier2PackKinds ?? [];
  const canSpawnTier2 = Boolean(
    stage.isEndlessDark &&
      darkStratum &&
      darkStratum.t2MixRatio > 0 &&
      fixedT2Pack.length > 0
  );
  const t2Stride = darkStratum && darkStratum.t2MixRatio >= 0.45 ? 2 : 3;
  let t2PackCursor = waveNum % Math.max(1, fixedT2Pack.length);

  // Pincer order: consecutive entries pair opposite edges (top+bottom, then left+right).
  const swarmEdges: SpawnEdge[] = ['top', 'bottom', 'left', 'right'];

  for (let i = 0; i < scaledCount; i += 1) {
    let kind: EnemyKind;
    let isTier2 = false;
    if (canSpawnTier2 && (i + waveNum) % t2Stride === 1) {
      kind = fixedT2Pack[t2PackCursor % fixedT2Pack.length];
      t2PackCursor += 1;
      isTier2 = true;
    } else if (stage.isEndlessDark && (stage.endlessDepth ?? 0) >= 11) {
      kind = pickEldritchKind(stage);
    } else {
      kind = rt.biome.pickWaveEnemyKind(waveNum, stage.emphasisEnemyKind);
    }
    // undefined = let the spawn director pick a stage-weighted edge when the entry pops
    const pickedEdge: SpawnEdge | undefined = modHandler?.pickSpawnEdge
      ? modHandler.pickSpawnEdge()
      : hasActiveBountyMutator(w, 'swarm')
        ? swarmEdges[(i + waveNum) % swarmEdges.length]
        : undefined;
    w.waveSpawnQueue.push({
      kind,
      delay: i === 0 ? 0.5 : scaledDelay,
      isElite: eliteIndices.has(i),
      isTier2,
      edge: pickedEdge,
    });
  }
}

/** Which spawns in the wave are elites when no Sky Event overrides the choice. */
function pickEliteIndices(
  w: EngineWorldState,
  waveNum: number,
  scaledCount: number
): Set<number> {
  const bounty = w.activeBounty;
  const eliteIndices = new Set<number>();
  if (waveNum >= 2 || Boolean(bounty)) {
    eliteIndices.add(scaledCount - 1);
  }
  if (Boolean(bounty) && scaledCount >= 6) {
    eliteIndices.add(Math.floor(scaledCount * 0.5));
  }
  if (hasActiveBountyMutator(w, 'ace_squadron')) {
    eliteIndices.add(Math.max(0, Math.floor(scaledCount * 0.25)));
    eliteIndices.add(Math.min(scaledCount - 1, Math.floor(scaledCount * 0.78)));
  }
  if (hasActiveBountyMutator(w, 'volatile_elites')) {
    eliteIndices.add(Math.max(0, Math.floor(scaledCount * 0.22)));
    eliteIndices.add(Math.min(scaledCount - 1, Math.floor(scaledCount * 0.72)));
  }
  return eliteIndices;
}

/** Void-native pick for Endless Dark depth 11+, favouring the stage emphasis unit. */
function pickEldritchKind(stage: StageConfig): EnemyKind {
  const depth = stage.endlessDepth ?? 11;
  const eldritchPool: EnemyKind[] =
    depth >= 21
      ? ['void_sphynx', 'void_maine_coon', 'void_tuxedo', 'eldritch_mawcat', 'eldritch_ocular']
      : ['void_sphynx', 'void_maine_coon', 'void_tuxedo', 'eldritch_mawcat'];
  if (stage.emphasisEnemyKind && Math.random() < 0.44) {
    return stage.emphasisEnemyKind;
  }
  if (depth >= 21 && Math.random() < 0.44) {
    return Math.random() < 0.52 ? 'eldritch_mawcat' : 'eldritch_ocular';
  }
  if (depth >= 11 && Math.random() < 0.34) {
    return 'eldritch_mawcat';
  }
  return eldritchPool[Math.floor(Math.random() * eldritchPool.length)];
}

/**
 * Deep Endless Dark (Depth 21+): inject 1 coordinated fragile swarm pack per pre-finale wave!
 * Alternates flanking melee-dive Void Mites (odd waves) and cross-screen Eclipse Locust ribbons (even waves).
 */
function queueSwarmPack(w: EngineWorldState, stage: StageConfig, waveNum: number): void {
  const depth = stage.endlessDepth ?? 21;
  const useLocustRibbon = waveNum % 2 === 0;
  const packId = w.nextSwarmPackId++;
  const swarmCount = useLocustRibbon
    ? Math.min(16, 10 + Math.floor((depth - 21) / 5))
    : Math.min(14, 10 + Math.floor((depth - 21) / 7));
  w.swarmPackRemaining[packId] = swarmCount;
  const locustEdge: SpawnEdge = waveNum % 4 === 0 ? 'right' : 'left';
  const locustDir: 1 | -1 = locustEdge === 'right' ? -1 : 1;

  for (let s = 0; s < swarmCount; s += 1) {
    w.waveSpawnQueue.push({
      kind: useLocustRibbon ? 'void_locust' : 'void_mite',
      delay: s === 0 ? 0.65 : useLocustRibbon ? 0.14 : 0.16,
      edge: useLocustRibbon ? locustEdge : s % 2 === 0 ? 'left' : 'right',
      swarmPackId: packId,
      swarmRibbonIndex: s,
      swarmDir: useLocustRibbon ? locustDir : undefined,
    });
  }
  soundEngine.playSwarmChitter();
}
