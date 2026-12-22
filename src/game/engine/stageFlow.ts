/**
 * Run progression between and after waves: loot banking, boss decisions, Bazaar docking.
 */
import { soundEngine } from '../audio';
import { getBaronKillPurse } from '../bazaar';
import { buildFinalMawStageConfig, getStageConfig } from '../campaign';
import {
  WORLD_H,
  WORLD_W,
  computeArenaBounds,
  spawnBlastRing,
  spawnExplosionParticles,
  spawnFloatingText,
  spawnParticle,
} from '../engineState';
import { getEternalLightStageSealReward } from '../eternalLight';
import { MAW_BARGAIN_SPECS, rollMawBargainOffers } from '../mawDeepEvents';
import { MAW_VOID_INVERSION_DEPTH } from '../mawUpgrades';
import { MawBargainId, MawCatalystId } from '../types';
import { emitHudSnapshot } from './hudSnapshot';
import type { EngineRuntime } from './runtime';
import { buildRunStats } from './telemetryBuilder';
import { setupWave } from './waveSetup';

export function bankFloorShards(rt: EngineRuntime): number {
  const w = rt.world;
  let banked = 0;
  let bankedSignets = 0;
  for (let i = w.lootDrops.length - 1; i >= 0; i -= 1) {
    const drop = w.lootDrops[i];
    if (drop.kind === 'shard') {
      banked += Math.max(1, Math.round(drop.shardAmount ?? 1));
      w.lootDrops.splice(i, 1);
    } else if (drop.kind === 'signet') {
      bankedSignets += Math.max(1, Math.round(drop.signetAmount ?? 1));
      w.lootDrops.splice(i, 1);
    }
  }
  if (banked > 0) {
    w.mawShardsRunTotal += banked;
    w.mawShardsCurrentDepth += banked;
    rt.callbacks.onLootCollected({ kind: 'shard', amount: banked });
  }
  if (bankedSignets > 0) {
    w.mawSignetsRunTotal += bankedSignets;
    rt.callbacks.onLootCollected({ kind: 'signet', amount: bankedSignets });
  }
  return banked;
}

export function bankFloorSeals(rt: EngineRuntime, stageCleared = false): number {
  const w = rt.world;
  let banked = 0;
  const bankedCatalysts: MawCatalystId[] = [];
  for (let i = w.lootDrops.length - 1; i >= 0; i -= 1) {
    const drop = w.lootDrops[i];
    if (drop.kind === 'seal') {
      banked += Math.max(1, Math.round(drop.sealAmount ?? 1));
      w.lootDrops.splice(i, 1);
    } else if (drop.kind === 'catalyst' && drop.catalystId) {
      bankedCatalysts.push(drop.catalystId);
      w.lootDrops.splice(i, 1);
    }
  }
  if (stageCleared && w.isEternalLightRun && !w.isSandboxRun) {
    const stageBonus = getEternalLightStageSealReward(
      w.lightStageIndex,
      w.lightCrown,
      w.lightFirstClearForStage
    );
    banked += stageBonus.totalSeals;
    w.lightFirstClearBonusSeals = stageBonus.firstClearBonus;
  }
  if (banked > 0) {
    w.lightSealsRunTotal += banked;
    rt.callbacks.onLootCollected({ kind: 'seal', amount: banked });
  }
  for (const catId of bankedCatalysts) {
    w.lightCatalystsRunEarned.push(catId);
    rt.callbacks.onLootCollected({ kind: 'catalyst', catalystId: catId });
  }
  return banked;
}

export function resolveMawBossLootWindowEnd(rt: EngineRuntime): void {
  const w = rt.world;
  bankFloorShards(rt);
  w.bossLootWindowSec = 0;
  rt.callbacks.onMawDepthCleared?.({
    depth: w.mawDepth,
    shardsBankedFromDepth: w.mawShardsCurrentDepth,
    wasBossDepth: true,
  });
  if (
    w.mawDepth >= MAW_VOID_INVERSION_DEPTH &&
    !w.mawPriorVoidBreach &&
    !w.mawFirstM10ClearTriggered
  ) {
    w.mawFirstM10ClearTriggered = true;
    rt.callbacks.onMawVoidInversionBreach?.(w.mawDepth);
  }
  w.mawBargainOffers = rollMawBargainOffers(w.mawDepth, w.mawActiveBargains);
  w.awaitingMawBossDecision = true;
  emitHudSnapshot(rt);
}

export function continueMawAfterBoss(rt: EngineRuntime, selectedBargainId?: MawBargainId): void {
  const w = rt.world;
  if (!w.isFinalMawRun || !w.awaitingMawBossDecision) return;
  bankFloorShards(rt);
  if (selectedBargainId && w.mawBargainOffers.includes(selectedBargainId)) {
    w.mawActiveBargains.push(selectedBargainId);
    const spec = MAW_BARGAIN_SPECS[selectedBargainId];
    spawnFloatingText(
      w,
      w.player.x,
      w.player.y - 38,
      `PACT SEALED · ${spec.name.toUpperCase()}`,
      spec.accentHex,
      1.22
    );
  }
  w.mawBargainOffers = [];
  w.mawSunkenApexName = null;
  w.mawActiveEvent = null;
  w.mawSirenTriggered = false;
  w.mawEchoPhantom = null;
  w.mawLegEventOffset = 1 + Math.floor(Math.random() * 4);

  const p = w.player;
  p.hp = Math.min(p.maxHp, Math.round(p.hp + p.maxHp * 0.35));
  p.shield = p.maxShield;
  p.esDelayTimer = 0;
  p.invulnTimer = 1.1;

  w.mawDepth += 1;
  w.mawShardsCurrentDepth = 0;
  w.mawBossDefeatedThisDepth = false;
  w.awaitingMawBossDecision = false;
  w.bossLootWindowSec = 0;
  w.victoryEmittedForBoss = false;

  w.arenaBounds = computeArenaBounds(w);
  p.x = Math.max(w.arenaBounds.minX + 36, Math.min(w.arenaBounds.maxX - 36, p.x));
  p.y = Math.max(w.arenaBounds.minY + 36, Math.min(w.arenaBounds.maxY - 36, p.y));

  const nextStage = buildFinalMawStageConfig(w.mawDepth);
  w.activeStage = nextStage;
  w.totalStageWaves = nextStage.totalWaves;
  w.wave = 1;
  soundEngine.playMawSonarPing();
  setupWave(rt, 1);
  rt.paused = false;
  emitHudSnapshot(rt);
}

export function extractFromMaw(rt: EngineRuntime): void {
  const w = rt.world;
  if (!w.isFinalMawRun) return;
  bankFloorShards(rt);
  w.awaitingMawBossDecision = false;
  w.bossLootWindowSec = 0;
  w.victoryEmittedForBoss = true;
  rt.paused = true;
  rt.running = false;
  emitHudSnapshot(rt);
  rt.callbacks.onVictoryReady(buildRunStats(rt.world, true));
}

export function continueEndless(rt: EngineRuntime): void {
  const w = rt.world;
  const p = w.player;
  w.isEndless = true;
  w.bossLootWindowSec = 0;
  w.victoryEmittedForBoss = false;
  p.hp = Math.min(p.maxHp, Math.round(p.hp + p.maxHp * 0.35));
  p.shield = p.maxShield;
  p.esDelayTimer = 0;
  w.wave += 1;
  setupWave(rt, w.wave);
  rt.running = true;
  rt.paused = false;
  emitHudSnapshot(rt);
}

export function finishBossLootWindowEarly(rt: EngineRuntime): void {
  const w = rt.world;
  if (w.bossLootWindowSec > 0 && !w.victoryEmittedForBoss) {
    if (w.isFinalMawRun && !w.isSandboxRun) {
      resolveMawBossLootWindowEnd(rt);
      return;
    }
    if (w.isEternalLightRun && !w.isSandboxRun) {
      bankFloorSeals(rt, true);
    }
    w.bossLootWindowSec = 0;
    w.victoryEmittedForBoss = true;
    rt.paused = true;
    rt.callbacks.onVictoryReady(buildRunStats(rt.world, true));
  }
}

export function dismissBazaarAndAdvanceWave(rt: EngineRuntime): void {
  const w = rt.world;
  if (!w.awaitingBazaarWaveAdvance && !w.crackedBaron) return;
  if (w.crackedBaron) {
    spawnExplosionParticles(w, w.crackedBaron.x, w.crackedBaron.y, '#FDE047', 22);
    spawnBlastRing(w, w.crackedBaron.x, w.crackedBaron.y, 74, '#D4A048', true);
    spawnFloatingText(
      w,
      w.crackedBaron.x,
      w.crackedBaron.y - 26,
      'BARON BARGE DEPARTING!',
      '#F5B041',
      1.1
    );
  }
  w.crackedBaron = null;
  w.awaitingBazaarWaveAdvance = false;
  w.waveClearDelay = 0;
  rt.canvas.style.cursor = '';

  if (w.wave < w.totalStageWaves) {
    w.wave += 1;
    setupWave(rt, w.wave);
    rt.paused = false;
  } else if (!w.victoryEmittedForBoss) {
    w.victoryEmittedForBoss = true;
    rt.paused = true;
    rt.callbacks.onVictoryReady(buildRunStats(rt.world, true));
  }
  emitHudSnapshot(rt);
}

export function handleBaronDefeated(rt: EngineRuntime, x: number, y: number, level: number): void {
  const w = rt.world;
  const stage = w.activeStage ?? getStageConfig(1, 1);
  const scripPurse = getBaronKillPurse(level, w.mawBonuses ?? undefined);
  const dockX = Math.max(165, Math.min(WORLD_W - 165, x));
  const dockY = Math.max(145, Math.min(WORLD_H - 220, y));

  w.crackedBaron = {
    x: dockX,
    y: dockY,
    actNumber: stage.actNumber,
    stageIndex: stage.stageIndex,
    areaLevel: stage.areaLevel,
    hovered: false,
    pulsePhase: 0,
  };

  if (!w.baronSeenInActs.includes(stage.actNumber)) {
    w.baronSeenInActs.push(stage.actNumber);
  }
  w.baronDryStagesInAct[stage.actNumber] = 0;

  spawnFloatingText(
    w,
    dockX,
    dockY - 30,
    `+${scripPurse} BRASS SCRIP · BAZAAR READY!`,
    '#FDE047',
    1.32
  );

  rt.callbacks.onBaronDefeated?.({
    actNumber: stage.actNumber,
    stageIndex: stage.stageIndex,
    areaLevel: stage.areaLevel,
    scripPurse,
  });
  emitHudSnapshot(rt);
}

export function handleCanvasWorldClick(rt: EngineRuntime, worldX: number, worldY: number): boolean {
  const dock = rt.world.crackedBaron;
  if (!dock || !rt.world.awaitingBazaarWaveAdvance) return false;
  const dist = Math.hypot(worldX - dock.x, worldY - dock.y);
  if (dist <= 76) {
    rt.callbacks.onOpenBazaarRequested?.();
    return true;
  }
  return false;
}

export function updateCrackedBaron(rt: EngineRuntime, dt: number): void {
  const dock = rt.world.crackedBaron;
  if (!dock) {
    if (rt.canvas.style.cursor === 'pointer') {
      rt.canvas.style.cursor = '';
    }
    return;
  }
  dock.pulsePhase += dt;
  const view = rt.input.getView();
  if (rt.world.awaitingBazaarWaveAdvance && view.hasMouseMoved && !view.usedTouchInput) {
    dock.hovered = Math.hypot(view.mouseWorldX - dock.x, view.mouseWorldY - dock.y) <= 76;
  } else {
    dock.hovered = false;
  }
  rt.canvas.style.cursor = dock.hovered ? 'pointer' : '';

  // Occasional warm gold coin glints drifting upward from the cracked barge
  if (Math.random() < dt * 7.5) {
    const ang = Math.random() * Math.PI * 2;
    const dist = 10 + Math.random() * 34;
    spawnParticle(
      rt.world,
      dock.x + Math.cos(ang) * dist,
      dock.y + Math.sin(ang) * dist * 0.72,
      (Math.random() - 0.5) * 18,
      -18 - Math.random() * 24,
      2.0 + Math.random() * 1.8,
      0.55 + Math.random() * 0.4,
      Math.random() < 0.55 ? '#FDE047' : '#F5B041',
      0.95
    );
  }
}
