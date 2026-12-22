/**
 * Rime, Freeze, Frostbound and Shatter.
 */
import { soundEngine } from '../audio';
import { isBossKind } from '../enemies/enemyMeta';
import {
  EnemyUnit,
  EngineWorldState,
  MAX_SPAWNS_PER_FRAME,
  findNearestEnemy,
  resetPlayerBulletExperimentalFields,
  spawnBlastRing,
  spawnCryoShatterParticles,
  spawnFloatingText,
} from '../engineState';
import type { ProjectileArchetype, TriggerBinding } from '../types';
import { acquirePlayerBullet } from './bulletPool';
import { fireTriggerPayload } from './emitCast';
import { dealEnemyDamage, shouldFireTriggerOnEnemy } from './enemyDamage';

export const FREEZE_BASE_DURATIONS = {
  regular: 1.2,
  elite: 0.72,
  miniboss: 0.42,
} as const;

export const FREEZE_DR_MULTS = [1, 0.5, 0.25] as const;

export const FREEZE_DR_WINDOW_SEC = 10.0;

export const FROSTBOUND_DURATION_SEC = 1.5;

export const FROSTBOUND_IMMUNITY_SEC = 6.0;

export const SHATTER_HP_THRESHOLD = 0.12;

export function spawnCryoSplinters(
  world: EngineWorldState,
  originX: number,
  originY: number,
  baseAngle: number,
  count: number,
  shardDmg: number,
  depth: number,
  sourceArchetype: ProjectileArchetype,
  ignoreEnemyId: number,
  coneHalfRad?: number
): void {
  const safeCount = Math.max(0, Math.min(8, Math.round(count)));
  if (safeCount <= 0 || shardDmg <= 0) return;
  for (let s = 0; s < safeCount; s += 1) {
    if (world.spawnsThisFrame >= MAX_SPAWNS_PER_FRAME) break;
    const slot = acquirePlayerBullet(world);
    if (!slot) break;
    world.spawnsThisFrame += 1;
    let shardAngle: number;
    if (coneHalfRad !== undefined) {
      const frac = safeCount > 1 ? s / (safeCount - 1) - 0.5 : 0;
      shardAngle = baseAngle + frac * coneHalfRad * 2 + (Math.random() - 0.5) * 0.08;
    } else {
      shardAngle = baseAngle + (s / safeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
    }
    const shardSpd = 640 + Math.random() * 90;

    slot.active = true;
    resetPlayerBulletExperimentalFields(slot);
    slot.x = originX;
    slot.y = originY;
    slot.originX = originX;
    slot.originY = originY;
    slot.vfxSeed = Math.random() * 100;
    slot.angle = shardAngle;
    slot.launchAngle = shardAngle;
    slot.speed = shardSpd;
    slot.baseSpeed = shardSpd;
    slot.vx = Math.cos(shardAngle) * shardSpd;
    slot.vy = Math.sin(shardAngle) * shardSpd;
    slot.radius = 4.2;
    slot.damage = Math.max(2, Math.round(shardDmg));
    slot.baseDamage = slot.damage;
    slot.pierce = 0;
    slot.bounces = 0;
    slot.bounceStacks = 0;
    slot.homing = 0;
    slot.homingMaxTurnRad = 0;
    slot.homingTurnUsedRad = 0;
    slot.lifetime = 0.52;
    slot.age = 0;
    slot.explosionRadius = 0;
    slot.projectileType = 'hoarfrost';
    slot.sourceArchetype = sourceArchetype;
    slot.isShrapnel = true;
    slot.critChance = 0;
    slot.critMult = 1;
    slot.accelMult = 0;
    slot.proximityRadius = 0;
    slot.shrapnelCount = 0;
    slot.shrapnelDamageMult = 0;
    slot.igniteDpsMult = 0;
    slot.igniteDuration = 0;
    slot.burningBonusMult = 0;
    slot.chainJumps = 0;
    slot.chainRange = 0;
    slot.chainFalloff = 0;
    slot.loneBonusMult = 0;
    slot.bounceDamageRamp = 0;
    slot.bounceSpeedRamp = 0;
    slot.maxBounceStacks = 0;
    slot.zoneRadius = 0;
    slot.zoneDuration = 0;
    slot.zoneDpsMult = 0;
    slot.returnApexSec = 0;
    slot.returnDamageBonus = 0;
    slot.hasReversed = false;
    slot.mineArmDelay = 0;
    slot.mineTriggerRadius = 0;
    slot.mineArmed = false;
    slot.vortexRadius = 0;
    slot.vortexDuration = 0;
    slot.vortexPullSpeed = 0;
    slot.vortexDpsMult = 0;
    slot.vortexBossBonusMult = 0;
    slot.forkCount = 0;
    slot.forkDamageMult = 0;
    slot.forkDepth = 1;
    slot.slagSplitCount = 0;
    slot.slagDamageMult = 0;
    slot.scorchedDuration = 0;
    slot.scorchedBonusMult = 0;
    slot.sunderDuration = 0;
    slot.sunderBonusMult = 0;
    slot.wispCount = 0;
    slot.wispDamageMult = 0;
    slot.armorShredMult = 0;
    slot.bounceTriggersUsed = 0;
    slot.depth = depth;
    slot.overchargeLevel = 0;
    slot.triggers = [];
    slot.timerFired = true;
    slot.expireFired = true;
    slot.onKillProcs = 0;
    slot.lastHitEnemyId = ignoreEnemyId;
    slot.hitEnemyIds.length = 0;
    if (ignoreEnemyId >= 0) slot.hitEnemyIds.push(ignoreEnemyId);
  }
}

/**
 * Cryo Chill, Freeze (with DR), Boss Frostbound, and Frozen-Only Shatter handler.
 * - Chill (rimeStacks, max 5, 5s decay): -8% move speed and -8% fire rate per stack.
 * - At 5 Chill stacks (or 3+ on Glacial Pincer focal clap):
 *   - Non-bosses Freeze (1.2s regular / 0.72s elite / 0.42s miniboss) with DR [1, 0.5, 0.25, immune] over 10s.
 *   - Bosses never Freeze; they become Frostbound (1.5s of 25% slower bullet emission, then 6s immunity).
 * - Shatter triggers ONLY on an already-Frozen enemy via a Crit, a heavy hit (>= 12% maxHp),
 *   or Glacial Pincer focal clap. Ends freeze early, bursts stored Chill power (secondary, ORD-R12),
 *   and immediately sets Freeze DR to immune (level 3, 10s) so shatter-refreeze loops cannot happen.
 */
export function applyRimeAndShatter(
  world: EngineWorldState,
  enemy: EnemyUnit,
  baseDmg: number,
  isCrit: boolean,
  rimeStacksToAdd: number,
  shatterBonusMult: number,
  shatterSplintersAdd: number,
  forceShatter: boolean,
  shatterPotencyMult: number,
  archetype: ProjectileArchetype,
  depth: number,
  triggers: TriggerBinding[],
  aimAngle: number,
  onEnemyDeath?: (e: EnemyUnit) => void,
  rootShotId = 0
): boolean {
  const wasFrozen = (enemy.frozenTimer ?? 0) > 0;
  const heavyHit = enemy.maxHp > 0 && baseDmg >= enemy.maxHp * SHATTER_HP_THRESHOLD;

  // 1. Shatter: ONLY against an already-Frozen enemy on Crit, heavy hit (>=12% maxHp), or Glacial Pincer clap
  if (wasFrozen && enemy.hp > 0 && (isCrit || heavyHit || forceShatter)) {
    const stored = Math.min(
      Math.max(10, baseDmg * 5.2),
      Math.max(baseDmg * 1.4, enemy.rimeStoredPower ?? 0)
    );
    const potency = Math.max(0.5, shatterPotencyMult || 1);
    const mult = (0.34 + Math.max(0, shatterBonusMult)) * potency;
    const shatterDmg = Math.max(5, Math.round(stored * mult));

    enemy.frozenTimer = 0;
    enemy.rimeStacks = 0;
    enemy.rimeStoredPower = 0;
    enemy.rimeTimer = 0;
    // Shatter immediately puts enemy into Freeze DR immunity so shatter-refreeze loops cannot happen
    enemy.freezeDrLevel = 3;
    enemy.freezeDrTimer = FREEZE_DR_WINDOW_SEC;
    // Thaw safety: never fire sooner than 0.4s after leaving freeze, and restart interrupted telegraphs
    enemy.fireCooldown = Math.max(enemy.fireCooldown, 0.4);
    if (enemy.telegraphTimer > 0) {
      enemy.telegraphTimer = 0;
    }

    dealEnemyDamage(world, enemy, shatterDmg, archetype, depth, 'secondary', false);
    enemy.hitFlash = 0.14;

    const splinterCount = 3 + Math.min(4, Math.max(0, Math.round(shatterSplintersAdd)));
    const splinterDmg = Math.max(3, Math.round(shatterDmg * 0.18));
    spawnCryoSplinters(
      world,
      enemy.x,
      enemy.y,
      aimAngle + Math.PI * 0.25,
      splinterCount,
      splinterDmg,
      depth,
      archetype,
      enemy.id
    );

    spawnBlastRing(
      world,
      enemy.x,
      enemy.y,
      Math.max(40, enemy.radius + 26),
      '#67E8F9',
      true,
      'hex'
    );
    spawnCryoShatterParticles(world, enemy.x, enemy.y, 14);
    spawnFloatingText(
      world,
      enemy.x,
      enemy.y - enemy.radius - 16,
      `SHATTER! ${shatterDmg}`,
      '#67E8F9',
      1.1
    );
    soundEngine.playCryoShatter();

    // Fire On-Shatter triggers (pass ignoreEnemyId = -1 so payloads can strike the shattered target)
    if (triggers.length > 0 && shouldFireTriggerOnEnemy(world, enemy)) {
      const nextT = findNearestEnemy(world, enemy.x, enemy.y, enemy.id);
      const triggerAim = nextT ? Math.atan2(nextT.y - enemy.y, nextT.x - enemy.x) : aimAngle;
      for (const trig of triggers) {
        if (trig.event === 'onShatter') {
          fireTriggerPayload(
            world,
            trig,
            enemy.x,
            enemy.y,
            triggerAim,
            -1,
            onEnemyDeath ?? (() => {}),
            rootShotId
          );
        }
      }
    }

    if (enemy.hp <= 0 && onEnemyDeath) {
      onEnemyDeath(enemy);
    }
    return true;
  }

  // 2. Apply fresh Chill stacks if not currently Frozen
  if (rimeStacksToAdd > 0 && enemy.hp > 0 && !wasFrozen) {
    const prevStacks = enemy.rimeStacks ?? 0;
    const nextStacks = Math.min(5, prevStacks + rimeStacksToAdd);
    const added = Math.max(0, nextStacks - prevStacks);
    enemy.rimeStacks = nextStacks;
    enemy.rimeTimer = 5.0;
    world.metrics.statusAppsTotal += 1;
    if (added > 0) {
      enemy.rimeStoredPower = (enemy.rimeStoredPower ?? 0) + baseDmg * added;
    } else {
      enemy.rimeStoredPower = Math.max(
        enemy.rimeStoredPower ?? 0,
        Math.round(baseDmg * 4.5)
      );
    }
  }

  // 3. Freeze (non-boss) or Frostbound (boss) at 5 Chill stacks (or 3+ on Glacial Pincers clap)
  const stacksNow = enemy.rimeStacks ?? 0;
  const shouldTriggerFreeze =
    !wasFrozen && enemy.hp > 0 && (stacksNow >= 5 || (forceShatter && stacksNow >= 3));

  if (shouldTriggerFreeze) {
    if (isBossKind(enemy.kind)) {
      // Bosses never Freeze — apply Frostbound (1.5s of 25% slower bullet emission, then 6s immunity)
      if ((enemy.frostboundTimer ?? 0) <= 0 && (enemy.frostboundImmunityTimer ?? 0) <= 0) {
        enemy.frostboundTimer = FROSTBOUND_DURATION_SEC;
        spawnBlastRing(
          world,
          enemy.x,
          enemy.y,
          Math.max(46, enemy.radius + 18),
          '#7DD3FC',
          true,
          'hex'
        );
        spawnFloatingText(
          world,
          enemy.x,
          enemy.y - enemy.radius - 14,
          'FROSTBOUND',
          '#7DD3FC',
          0.96
        );
      }
      enemy.rimeStacks = 0;
      enemy.rimeTimer = 0;
      enemy.rimeStoredPower = 0;
    } else {
      const drLevel = (enemy.freezeDrTimer ?? 0) > 0 ? (enemy.freezeDrLevel ?? 0) : 0;
      if (drLevel < 3) {
        const baseDur = enemy.isMiniboss
          ? FREEZE_BASE_DURATIONS.miniboss
          : enemy.isElite
            ? FREEZE_BASE_DURATIONS.elite
            : FREEZE_BASE_DURATIONS.regular;
        const dur = baseDur * FREEZE_DR_MULTS[drLevel];
        enemy.frozenTimer = dur;
        enemy.freezeDrLevel = drLevel + 1;
        enemy.freezeDrTimer = FREEZE_DR_WINDOW_SEC;
        enemy.rimeStacks = 0;
        enemy.rimeTimer = 0;
        if (enemy.telegraphTimer > 0) {
          enemy.telegraphTimer = 0;
        }
        spawnBlastRing(
          world,
          enemy.x,
          enemy.y,
          Math.max(30, enemy.radius + 14),
          '#38BDF8',
          true,
          'hex'
        );
        spawnCryoShatterParticles(world, enemy.x, enemy.y, 7);
        spawnFloatingText(
          world,
          enemy.x,
          enemy.y - enemy.radius - 12,
          'FROZEN',
          '#38BDF8',
          0.92
        );
      } else {
        // Immune under Freeze DR: clear stacks without freezing
        enemy.rimeStacks = 0;
        enemy.rimeTimer = 0;
        enemy.rimeStoredPower = 0;
      }
    }
  }

  return false;
}
