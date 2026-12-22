/**
 * Sandbox boss runner controls.
 */
import { ENEMY_ARCHETYPES } from '../enemyRegistry';
import { WORLD_H, WORLD_W, clearEnemyBulletsNear, spawnFloatingText } from '../engineState';
import { resetWorldHazards } from './hazardRegistry';
import { emitHudSnapshot } from './hudSnapshot';
import type { EngineRuntime } from './runtime';
import { applySandboxBossPhase } from './sandboxPhase';
import { startStage } from './stageStart';

export function jumpSandboxBossPhase(rt: EngineRuntime, phase: 1 | 2 | 3): void {
  const w = rt.world;
  if (!w.isSandboxRun) return;
  w.sandboxStartPhase = phase;
  clearEnemyBulletsNear(w, WORLD_W * 0.5, WORLD_H * 0.5, 2000);
  resetWorldHazards(w);

  // Heal Barnaby cleanly so phase testing starts from a fair baseline
  w.player.hp = w.player.maxHp;
  w.player.shield = w.player.maxShield;
  w.player.invulnTimer = 0.8;

  const boss = w.enemies.find((e) => ENEMY_ARCHETYPES[e.kind].isBoss && e.hp > 0);
  if (!boss) {
    restartSandboxBoss(rt);
    return;
  }
  applySandboxBossPhase(boss, phase);
  spawnFloatingText(
    w,
    boss.x,
    boss.y + 72,
    `SANDBOX · PHASE ${phase}`,
    '#38BDF8',
    1.28
  );
  emitHudSnapshot(rt);
}

export function restartSandboxBoss(rt: EngineRuntime): void {
  const w = rt.world;
  if (!w.isSandboxRun || !w.activeStage || !w.castPlan) return;
  startStage(
    rt,
    w.activeStage,
    w.castPlan,
    w.defenseProfile,
    Array.from(w.ownedRelicIds),
    undefined,
    {
      startAtFinaleWave: true,
      isSandboxRun: true,
      sandboxStartPhase: w.sandboxStartPhase,
    }
  );
}
