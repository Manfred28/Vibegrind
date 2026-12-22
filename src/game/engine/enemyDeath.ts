/**
 * Kill handling.
 */
import { soundEngine } from '../audio';
import { SOUL_SHARD_KILL_ICD_SEC, getScaledEnemyAttack } from '../defenseCompiler';
import { awardFinalMawBossRewards } from '../enemies/mawBoss';
import { ENEMY_ARCHETYPES } from '../enemyRegistry';
import {
  EnemyUnit,
  EngineWorldState,
  hasActiveBountyMutator,
  spawnExplosionParticles,
  spawnFloatingText,
} from '../engineState';
import { triggerCorrosiveContagion } from '../ordnanceCombat';
import { isActBossKind } from '../radioChatter';
import { spawnBiomeDeathBurst } from '../unitAnimations';
import {
  dropConvoyPodSpoils,
  dropEternalLightRewards,
  dropMawRewards,
  dropRivalSpoils,
  rollCraftOrbDrop,
  rollStageDrops,
  spawnScriptedTutorialDrops,
} from './deathRewards';
import type { EngineRuntime } from './runtime';

/** Scores a kill, runs on-kill effects and hands out the rewards for the current game mode. */
export function handleEnemyDeath(rt: EngineRuntime, e: EnemyUnit): void {
  const w = rt.world;
  // Deferred removal: flag now, compact at the end of the tick (see compactEnemies).
  if (e.pendingRemoval) return;
  e.pendingRemoval = true;

  w.kills += 1;
  w.score += e.scoreValue;

  applyOnKillRelics(w);

  const handler = ENEMY_ARCHETYPES[e.kind];
  soundEngine.playEnemyExplode(handler.isBoss);
  spawnBiomeDeathBurst(w, e, handler.isBoss);
  triggerCorrosiveContagion(w, e, (victim) => handleEnemyDeath(rt, victim));

  if (isActBossKind(e.kind) && !e.isMiniboss) {
    rt.callbacks.onBossDefeated?.({
      bossKind: e.kind,
      evolutionTier: e.bossEvolutionTier,
    });
  }

  spawnVolatileEliteBlast(w, e);

  // Specialized M-20+ Sunken Apex guest boss hijack: full Maw Boss Chase Drops!
  if (e.sunkenApex && w.isFinalMawRun && !w.isSandboxRun) {
    awardFinalMawBossRewards(
      e,
      rt.enemyBehaviorCtx,
      (e.minibossName ?? 'SUNKEN APEX').toUpperCase()
    );
    return;
  }

  if (e.isConvoyPod && w.activeBounty) {
    dropConvoyPodSpoils(w, w.activeBounty, e);
    return;
  }
  if (e.isBountyRival && w.activeBounty) {
    dropRivalSpoils(rt, w.activeBounty, e);
    return;
  }

  rollCraftOrbDrop(w, e);

  if (handler.onDeath && handler.onDeath(e, rt.enemyBehaviorCtx)) {
    // Tri-Ace Warrant (Boss Rush): Rounds 1 & 2 advance to the next boss instead of ending the stage!
    if (
      w.activeBounty?.contract.variant === 'boss_rush' &&
      w.wave < w.totalStageWaves
    ) {
      w.bossLootWindowSec = 0;
      w.waveClearGraceSec = 1.6;
      spawnFloatingText(
        w,
        e.x,
        e.y - 36,
        `BOSS ${w.wave}/${w.totalStageWaves} DOWN · NEXT ACE INBOUND!`,
        '#FDE047',
        1.3
      );
    }
    return;
  }

  if (w.isEternalLightRun && !w.isSandboxRun) {
    dropEternalLightRewards(w, e);
    return;
  }
  if (w.isFinalMawRun && !w.isSandboxRun) {
    dropMawRewards(w, e);
    return;
  }
  if (spawnScriptedTutorialDrops(rt, e)) return;
  rollStageDrops(w, e);
}

function applyOnKillRelics(w: EngineWorldState): void {
  // Clockwork Siphon relic: 28% chance on kill to restore 4% Max ES + 2% Max Hull (0.35s throttle)
  if (
    w.defenseProfile.hasClockworkSiphon &&
    w.player.siphonThrottleTimer <= 0 &&
    Math.random() < 0.28
  ) {
    w.player.siphonThrottleTimer = 0.35;
    const pot = Math.min(1.45, w.defenseProfile.activeRelicPotencyMult || 1);
    if (w.player.maxShield > 0 && w.player.shield < w.player.maxShield) {
      const esGain = Math.max(3, Math.round(w.player.maxShield * 0.04 * pot));
      w.player.shield = Math.min(w.player.maxShield, w.player.shield + esGain);
    }
    if (w.player.hp < w.player.maxHp) {
      const hpGain = Math.max(2, Math.round(w.player.maxHp * 0.02 * pot));
      w.player.hp = Math.min(w.player.maxHp, w.player.hp + hpGain);
    }
    spawnExplosionParticles(w, w.player.x, w.player.y, '#38BDF8', 5);
  }

  // Crimson Soul-Shard relic: 22% chance on kill to restore 4% Hull & 4% ES (0.8s ICD)
  if (
    w.defenseProfile.hasCrimsonSoulShard &&
    w.player.soulShardCooldown <= 0 &&
    Math.random() < 0.22
  ) {
    w.player.soulShardCooldown = SOUL_SHARD_KILL_ICD_SEC;
    const pot = Math.min(1.45, w.defenseProfile.activeRelicPotencyMult || 1);
    if (w.player.hp < w.player.maxHp) {
      const hpGain = Math.max(2, Math.round(w.player.maxHp * 0.04 * pot));
      w.player.hp = Math.min(w.player.maxHp, w.player.hp + hpGain);
    }
    if (w.player.maxShield > 0 && w.player.shield < w.player.maxShield) {
      const esGain = Math.max(3, Math.round(w.player.maxShield * 0.04 * pot));
      w.player.shield = Math.min(w.player.maxShield, w.player.shield + esGain);
    }
    spawnExplosionParticles(w, w.player.x, w.player.y, '#F43F5E', 6);
  }
}

/** Volatile Elites Bounty mutator: slain Elites & Minibosses drop a telegraphed blast ring + radial ember volley */
function spawnVolatileEliteBlast(w: EngineWorldState, e: EnemyUnit): void {
  const handler = ENEMY_ARCHETYPES[e.kind];
  if (
    hasActiveBountyMutator(w, 'volatile_elites') &&
    (e.isElite || e.isMiniboss) &&
    !e.isConvoyPod &&
    !handler.isBoss
  ) {
    const blastAtk = getScaledEnemyAttack('body_collision', e.level, true);
    const emberAtk = getScaledEnemyAttack('warlock_bolt', e.level, true);
    const isMini = Boolean(e.isMiniboss);
    w.volatileBlasts.push({
      x: e.x,
      y: e.y,
      radius: isMini ? 122 : 96,
      age: 0,
      duration: isMini ? 1.02 : 0.94,
      damage: Math.round(blastAtk.damage * (isMini ? 1.25 : 1.15)),
      accuracy: blastAtk.accuracy,
      shrapnelCount: isMini ? 8 : 6,
      shrapnelAngleOffset: Math.atan2(w.player.y - e.y, w.player.x - e.x),
      shrapnelSpeed: isMini ? 245 : 225,
      shrapnelDamage: Math.round(emberAtk.damage * (isMini ? 1.05 : 0.9)),
    });
  }
}
