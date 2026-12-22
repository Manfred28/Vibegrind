/**
 * Per-tick enemy behaviour, phase shifts and body contact.
 */
import { getScaledEnemyAttack } from '../defenseCompiler';
import { updateBossAimAxis, updateBossCloseQuarters } from '../enemies/shared';
import { updateSunkenApexCustomMove } from '../enemies/sunkenApex';
import { ENEMY_ARCHETYPES } from '../enemyRegistry';
import {
  EnemyUnit,
  PLAYER_BODY_CONTACT_RADIUS,
  spawnBlastRing,
  spawnExplosionParticles,
  spawnFloatingText,
} from '../engineState';
import { isActBossKind } from '../radioChatter';
import { emitBossPhaseDamageParticles } from '../unitAnimations';
import { updateBountyRival } from './bountyRival';
import { handleEnemyDeath } from './enemyDeath';
import { damagePlayer } from './playerDamage';
import type { EngineRuntime } from './runtime';
import { getWaveMobCadenceRelax } from './wavePacing';

export function updateEnemies(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  const p = w.player;

  for (let i = w.enemies.length - 1; i >= 0; i -= 1) {
    const e = w.enemies[i];
    if (!e) continue;
    if (e.hp <= 0) {
      handleEnemyDeath(rt, e);
      continue;
    }
    const isFrozen = (e.frozenTimer ?? 0) > 0;
    const chillStacks =
      (e.rimeStacks ?? 0) > 0 && (e.rimeTimer ?? 0) > 0
        ? Math.min(5, e.rimeStacks ?? 0)
        : 0;
    const chillMult = chillStacks > 0 ? Math.pow(0.92, chillStacks) : 1;
    const effectiveDt = dt * chillMult;

    if (!isFrozen) {
      e.stateTimer += effectiveDt;
    }
    decayEnemyTimers(e, dt);

    // Frozen non-boss enemies stop moving, do not fire, and pause their behavior timers
    if (isFrozen) {
      e.vx = 0;
      e.vy = 0;
      continue;
    }

    const dxToP = p.x - e.x;
    const dyToP = p.y - e.y;
    const angleToP = Math.atan2(dyToP, dxToP);
    const canFire = (e.entryGraceTimer ?? 0) <= 0 && w.bossIntroHoldTimer <= 0;

    const handler = ENEMY_ARCHETYPES[e.kind];

    // During the silent first-intro arrival beat, glide arriving bosses smoothly onto their patrol anchor without firing
    if (w.bossIntroHoldTimer > 0 && handler.isBoss && !e.isMiniboss) {
      e.x += (e.targetX - e.x) * Math.min(1, dt * 2.6);
      e.y += (e.targetY - e.y) * Math.min(1, dt * 3.4);
      e.angle = Math.PI / 2;
      continue;
    }

    if (e.isBountyRival) {
      updateBountyRival(rt, e, effectiveDt, angleToP, canFire);
      continue;
    }

    // 360° arena: top-anchored bosses track Barnaby's bearing for curtains and punish parking above / on the hull.
    // Rook (`boss_rook`) roams and tracks his own bearing; he is never top-anchored.
    if (handler.isBoss && !e.isMiniboss && e.kind !== 'boss_rook') {
      updateBossAimAxis(e, w, dt);
      if (!e.phaseSetpieceActive && (e.invulnTimer ?? 0) <= 0) {
        updateBossCloseQuarters(e, w, dt, canFire);
      }
    }

    const prevPhase = e.phase;
    const prevActiveEnemyBullets = w.activeEnemyBulletCount;
    const prevDashState = e.dashState;
    const prevBaronStatus =
      e.kind === 'treasure_cat' ? w.treasureTracker?.status : undefined;
    const prevFissuresLen = w.lavaFissures.length;
    const prevSealsLen = w.runeSeals.length;
    // Bosses are never frozen, and Frostbound slows only boss bullet emission cooldowns by 25% (never telegraphs/hazards)
    const handlerDt = handler.isBoss ? dt : effectiveDt;
    const isFrostboundBoss = handler.isBoss && (e.frostboundTimer ?? 0) > 0;
    const preFireCooldown = e.fireCooldown;
    w.activeEnemyUpdateKind = e.kind;
    const outcome = handler.update(
      e,
      rt.enemyBehaviorCtx,
      handlerDt,
      angleToP,
      canFire
    );
    w.activeEnemyUpdateKind = null;
    if (isFrostboundBoss && w.activeEnemyBulletCount === prevActiveEnemyBullets && e.fireCooldown < preFireCooldown) {
      // Restore 25% of fireCooldown decrement so Frostbound slows boss bullet emission by 25% without touching telegraphs/hazards
      e.fireCooldown += (preFireCooldown - e.fireCooldown) * 0.25;
    }
    for (let fi = prevFissuresLen; fi < w.lavaFissures.length; fi += 1) {
      if (!w.lavaFissures[fi].ownerKind) w.lavaFissures[fi].ownerKind = e.kind;
      if (w.activeBounty) {
        w.lavaFissures[fi].duration = Number((w.lavaFissures[fi].duration * 1.08).toFixed(3));
      }
    }
    for (let si = prevSealsLen; si < w.runeSeals.length; si += 1) {
      if (!w.runeSeals[si].ownerKind) w.runeSeals[si].ownerKind = e.kind;
      if (w.activeBounty) {
        w.runeSeals[si].duration = Number((w.runeSeals[si].duration * 1.08).toFixed(3));
      }
    }

    if (e.phase > prevPhase) {
      e.phaseShiftTimer = 0.65;
    }
    if (w.activeEnemyBulletCount > prevActiveEnemyBullets) {
      e.recoilTimer = handler.isBoss ? 0.16 : 0.19;
      // Relax regular wave mob volley cadence so non-S builds aren't flooded before bosses,
      // while keeping bosses, minibosses, and tight intra-burst rhythms crisp.
      if (!handler.isBoss && !e.isMiniboss && e.fireCooldown >= 0.45) {
        e.fireCooldown *= getWaveMobCadenceRelax(w.activeStage, Boolean(w.activeBounty));
      }
    } else if (
      prevDashState !== e.dashState &&
      (e.dashState === 'lunge' || e.dashState === 'hook_active')
    ) {
      e.recoilTimer = 0.2;
    }
    if (handler.isBoss && e.phase >= 2) {
      emitBossPhaseDamageParticles(w, e, dt);
    }

    if (
      isActBossKind(e.kind) &&
      !e.isMiniboss &&
      e.phase > prevPhase &&
      (e.phase === 2 || e.phase === 3)
    ) {
      rt.callbacks.onBossPhaseShift?.({
        bossKind: e.kind,
        phase: e.phase,
        evolutionTier: e.bossEvolutionTier,
      });
    }

    if (
      e.kind === 'treasure_cat' &&
      prevBaronStatus !== 'escaped' &&
      w.treasureTracker?.status === 'escaped'
    ) {
      rt.callbacks.onBaronEscaped?.();
    }

    // Special Bounty / Deep Maw unit behaviors:
    if (e.isStalker) {
      e.stalkerRetreatTimer = Math.max(0, (e.stalkerRetreatTimer ?? 6.5) - dt);
      if (e.stalkerRetreatTimer <= 0 || e.hp <= Math.ceil(e.maxHp * 0.26)) {
        spawnBlastRing(w, e.x, e.y, 95, '#A855F7', false);
        spawnExplosionParticles(w, e.x, e.y, '#C084FC', 14);
        spawnFloatingText(
          w,
          e.x,
          e.y - 24,
          'STALKER WARPED OUT!',
          '#C084FC',
          1.15
        );
        e.pendingRemoval = true;
        continue;
      }
    }

    if (e.isConvoyPod) {
      const barge = w.enemies.find((u) => u.isConvoyBarge && u.hp > 0);
      if (!barge) {
        handleEnemyDeath(rt, e);
        continue;
      }
      const orbitAng = w.totalTime * 0.95 + ((e.convoyPodIndex ?? 0) / 3) * Math.PI * 2;
      const desiredX = barge.x + Math.cos(orbitAng) * 108;
      const desiredY = barge.y + Math.sin(orbitAng) * 76;
      e.x += (desiredX - e.x) * Math.min(1, 8 * dt);
      e.y += (desiredY - e.y) * Math.min(1, 8 * dt);
      e.vx = 0;
      e.vy = 0;
      e.angle = angleToP;
      continue;
    }

    if (e.sunkenApex) {
      updateSunkenApexCustomMove(e, rt.enemyBehaviorCtx, dt, angleToP);
    }

    if (outcome === 'remove') {
      e.pendingRemoval = true;
      continue;
    }

    applyBodyContact(rt, e);
  }
}

function decayEnemyTimers(e: EnemyUnit, dt: number): void {
  if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
  if (e.recoilTimer && e.recoilTimer > 0) {
    e.recoilTimer = Math.max(0, e.recoilTimer - dt);
  }
  if (e.spawnAnimTimer && e.spawnAnimTimer > 0) {
    e.spawnAnimTimer = Math.max(0, e.spawnAnimTimer - dt);
  }
  if (e.phaseShiftTimer && e.phaseShiftTimer > 0) {
    e.phaseShiftTimer = Math.max(0, e.phaseShiftTimer - dt);
  }
  if (e.entryGraceTimer && e.entryGraceTimer > 0) {
    e.entryGraceTimer = Math.max(0, e.entryGraceTimer - dt);
  }
  if (e.invulnTimer && e.invulnTimer > 0) {
    e.invulnTimer = Math.max(0, e.invulnTimer - dt);
  }
  if (e.spawnWardTimer && e.spawnWardTimer > 0) {
    e.spawnWardTimer = Math.max(0, e.spawnWardTimer - dt);
  }
  if (e.staggerTimer && e.staggerTimer > 0) {
    e.staggerTimer = Math.max(0, e.staggerTimer - dt);
  }
}

/** Direct collision with Barnaby's composite fuselage + wings hitbox. */
function applyBodyContact(rt: EngineRuntime, e: EnemyUnit): void {
  const w = rt.world;
  const p = w.player;
  const handler = ENEMY_ARCHETYPES[e.kind];
  if (
    handler.dealsBodyCollisionDamage &&
    !e.rook?.intangible &&
    p.invulnTimer <= 0 &&
    Math.hypot(p.x - e.x, p.y - e.y) < e.radius * 0.84 + PLAYER_BODY_CONTACT_RADIUS
  ) {
    const isSkitter = e.kind === 'spider_skitter';
    const isEliteOrMini = e.isElite || Boolean(e.isMiniboss);
    const ramAtk = getScaledEnemyAttack(
      isSkitter ? 'spider_lunge' : 'body_collision',
      e.level,
      isEliteOrMini
    );
    const lungeBonus =
      isSkitter && e.dashState === 'lunge'
        ? e.isMiniboss
          ? 1.4
          : 1.25
        : isSkitter && e.isMiniboss
          ? 1.2
          : 1.0;
    damagePlayer(
      rt,
      Math.round(ramAtk.damage * lungeBonus),
      ramAtk.accuracy,
      ramAtk.isHeavy,
      handler.isBoss || Boolean(e.isMiniboss),
      isSkitter && e.dashState === 'lunge' ? 'spider_skitter.lunge' : `${e.kind}.contact`
    );
  }
}
