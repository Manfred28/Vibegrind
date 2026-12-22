/**
 * Drains the spawn queue and advances waves once they are cleared.
 */
import { soundEngine } from '../audio';
import { buildFinalMawStageConfig } from '../campaign';
import { ENEMY_ARCHETYPES } from '../enemyRegistry';
import { WORLD_H, WORLD_W, spawnFloatingText } from '../engineState';
import { isMawBossDepth } from '../mawUpgrades';
import { spawnEnemy } from './enemySpawner';
import { emitHudSnapshot } from './hudSnapshot';
import { spawnModifierBonusCrate } from './lootSystem';
import { getActiveModifierHandler, getBountyWaveModifierHandler } from './modifierHandlers';
import type { EngineRuntime } from './runtime';
import {
  SPAWN_WARNING_SEC,
  nextSquadSpawn,
  pickArenaSpawnEdge,
  pickSafeEdgeSpawnPoint,
  resolveOpenEdge,
} from './spawnDirector';
import { bankFloorSeals } from './stageFlow';
import { buildRunStats } from './telemetryBuilder';
import { countAliveRegularWaveEnemies, getDynamicSpawnRateMult } from './wavePacing';
import { setupWave } from './waveSetup';

/** Ticks pending edge-spawn warnings and spawns each unit when its chevron countdown ends. */
function updateSpawnWarnings(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  for (let i = w.spawnWarnings.length - 1; i >= 0; i -= 1) {
    const sw = w.spawnWarnings[i];
    sw.timer -= dt;
    if (sw.timer <= 0) {
      w.spawnWarnings.splice(i, 1);
      spawnEnemy(
        rt,
        sw.kind,
        sw.isElite,
        sw.edge,
        { x: sw.x, y: sw.y },
        Boolean(sw.isMiniboss),
        sw.minibossName,
        Boolean(sw.isTier2),
        undefined,
        undefined,
        sw.anchorBearing
      );
    }
  }
}

export function updateWaveSpawner(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  const modHandler =
    getActiveModifierHandler(rt.world) ?? getBountyWaveModifierHandler(rt.world);
  updateSpawnWarnings(rt, dt);

  if (w.waveSpawnQueue.length > 0) {
    const aliveRegular = countAliveRegularWaveEnemies(w.enemies);
    const spawnRateMult = getDynamicSpawnRateMult(aliveRegular, w.waveSpawnQueue[0]);
    w.waveSpawnTimer -= dt * spawnRateMult;
    while (w.waveSpawnQueue.length > 0 && w.waveSpawnTimer <= 0) {
      const next = w.waveSpawnQueue.shift()!;
      // 360° arena: entries without an authored edge pick one now (Barnaby's current position
      // matters for edge-hug avoidance), and walled edges are remapped to open ones.
      const deferred = modHandler?.onQueuePop?.(rt.modifierCtx, next) ?? false;
      const handlerForNext = ENEMY_ARCHETYPES[next.kind];
      const usesEdgeWarning =
        !deferred &&
        next.swarmPackId === undefined &&
        !(handlerForNext.isBoss && !next.isMiniboss) &&
        next.kind !== 'treasure_cat';
      // Unauthored regular spawns arrive as squadrons (shared edge + clustered hover anchors);
      // authored edges (swarm modifier, escorts) keep their own layout.
      const squadSlot = usesEdgeWarning && next.edge === undefined ? nextSquadSpawn(w) : null;
      const edge = squadSlot?.edge ?? resolveOpenEdge(w, next.edge ?? pickArenaSpawnEdge(w));
      if (usesEdgeWarning) {
        // Every regular edge spawn gets a chevron warning and a safe entry point (>= 220px from Barnaby).
        const pos = squadSlot ?? pickSafeEdgeSpawnPoint(w, edge);
        w.spawnWarnings.push({
          edge,
          x: pos.x,
          y: pos.y,
          anchorBearing: squadSlot?.bearing,
          kind: next.kind,
          isElite: Boolean(next.isElite),
          isTier2: Boolean(next.isTier2),
          isMiniboss: next.isMiniboss,
          minibossName: next.minibossName,
          timer: SPAWN_WARNING_SEC,
          maxTimer: SPAWN_WARNING_SEC,
        });
      } else if (!deferred) {
        spawnEnemy(
          rt,
          next.kind,
          next.isElite,
          edge,
          undefined,
          next.isMiniboss,
          next.minibossName,
          next.isTier2,
          next.bossEvolutionTier,
          next.swarmPackId !== undefined
            ? {
                packId: next.swarmPackId,
                ribbonIndex: next.swarmRibbonIndex,
                dir: next.swarmDir,
              }
            : undefined
        );
      }
      w.waveSpawnTimer = w.waveSpawnQueue[0]?.delay ?? 0;
    }
    return;
  }

  const modifierBlocking = modHandler ? modHandler.isBlockingWaveClear(w) : false;

  if (w.awaitingMawBossDecision) {
    return;
  }

  if (
    w.enemies.length === 0 &&
    w.spawnWarnings.length === 0 &&
    w.bossLootWindowSec <= 0 &&
    !modifierBlocking
  ) {
    // If finale wave already resolved and emitted victory, stop advancing
    if (w.victoryEmittedForBoss) {
      return;
    }
    if (w.activeWaveModifier?.guaranteedClearCrate && !w.modifierClearCrateAwarded) {
      w.modifierClearCrateAwarded = true;
      spawnModifierBonusCrate(
        w,
        WORLD_W * 0.5,
        WORLD_H * 0.48,
        `${w.activeWaveModifier.name.toUpperCase()} — CACHE DROPPED!`
      );
      soundEngine.playBeaconSecured();
      w.waveClearGraceSec = Math.max(w.waveClearGraceSec, 3.2);
    }

    if (w.activeWaveModifier) {
      w.activeWaveModifier = null;
      w.waveBannerText = null;
      w.waveBannerTimer = 0;
    }

    // If the Gilded Baron was cracked this wave, pause auto-advance in a calm post-wave sky
    // so the player can scoop loot, shop the Bazaar, or tune their Hangar before Next Wave.
    if (w.crackedBaron) {
      if (!w.awaitingBazaarWaveAdvance) {
        w.awaitingBazaarWaveAdvance = true;
        w.waveClearDelay = 0;
        spawnFloatingText(
          w,
          w.crackedBaron.x,
          w.crackedBaron.y - 54,
          'BARON BAZAAR OPEN! [E] OR CLICK',
          '#FDE047',
          1.22
        );
        emitHudSnapshot(rt);
      }
      return;
    }

    w.waveClearDelay += dt;
    if (w.waveClearDelay >= w.waveClearGraceSec) {
      w.waveClearDelay = 0;
      if (w.wave < w.totalStageWaves) {
        w.wave += 1;
        setupWave(rt, w.wave);
      } else if (w.isFinalMawRun && !w.isSandboxRun && !isMawBossDepth(w.mawDepth)) {
        // Seamless endless depth advance between non-boss Maw depths (floor shards stay on screen to scoop!)
        const clearedDepth = w.mawDepth;
        rt.callbacks.onMawDepthCleared?.({
          depth: clearedDepth,
          shardsBankedFromDepth: w.mawShardsCurrentDepth,
          wasBossDepth: false,
        });
        w.mawDepth += 1;
        w.mawShardsCurrentDepth = 0;
        w.mawBossDefeatedThisDepth = false;
        w.player.shield = w.player.maxShield;
        w.player.esDelayTimer = 0;
        w.player.hp = Math.min(
          w.player.maxHp,
          Math.round(w.player.hp + w.player.maxHp * 0.1)
        );
        const nextStage = buildFinalMawStageConfig(w.mawDepth);
        w.activeStage = nextStage;
        w.totalStageWaves = nextStage.totalWaves;
        w.wave = 1;
        soundEngine.playMawSonarPing();
        setupWave(rt, 1);
        emitHudSnapshot(rt);
      } else {
        // Safeguard if finale cleared without triggering loot window
        if (w.isEternalLightRun && !w.isSandboxRun) {
          bankFloorSeals(rt, true);
        }
        w.victoryEmittedForBoss = true;
        rt.paused = true;
        rt.callbacks.onVictoryReady(buildRunStats(rt.world, true));
      }
    }
  }
}
