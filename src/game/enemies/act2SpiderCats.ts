import { soundEngine } from '../audio';
import { getScaledEnemyAttack } from '../defenseCompiler';
import {
  clearEnemyBulletsNear,
  ENEMY_BULLET_RADII,
  MAX_WEB_SLOW_ZONES,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnExplosionParticles,
  spawnFloatingText,
  spawnParticle,
  WORLD_H,
  WORLD_W,
} from '../engineState';
import { ENEMY_DROP_RATES } from '../progression';
import type { EnemyBulletStyle } from '../sprites';
import {
  computeHitJolt,
  computeRecoilKinematics,
  computeSpawnScale,
  drawBossPhaseDamageOverlay,
  drawMuzzleFlash,
  drawSpiderLegs,
} from '../unitAnimations';
import {
  computeLeadAngle,
  countLivingBossEscorts,
  drawUnitSpriteWithFlash,
  handleMinibossDeathIfApplicable,
  hasOtherLivingBoss,
  initStandardEdgeSpawn,
  spawnCanonicalBossSpoils,
  steerAngleToward,
  tryClaimMobTelegraphWindow,
} from './shared';
import type { EnemyArchetypeHandler } from './types';

// ==================== ACT 2: CAVERN SPIDERCATS ====================

/**
 * Skitter-Cat: Melee dash-and-dodge hunter!
 * Approaches mid-range -> glowing 0.55s dash telegraph -> rapid melee lunge ->
 * nimble perpendicular evasive dodge step before resetting.
 * Miniboss (Brood-Skitter Matron) chains 2 consecutive lunges and trails venom droplets!
 */
export const spiderSkitterHandler: EnemyArchetypeHandler = {
  kind: 'spider_skitter',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 34 : isElite ? 25 : 20),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1300 : isElite ? 380 : 140),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.spider_skitter,
  getInitialFireCooldown: () => 1.0 + Math.random() * 0.7,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 130 + Math.random() * 140),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    const p = ctx.world.player;
    if (!e.dashState) {
      e.dashState = 'approach';
      e.dashTimer = 1.05 + Math.random() * 0.55;
      e.dashChainLeft = 0;
    }

    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;

    if (e.dashState === 'approach') {
      // Skitter toward striking range (~230px) with slight lateral zig-zag
      const perpX = -dy / dist;
      const perpY = dx / dist;
      const zig = Math.sin(e.stateTimer * 5.2 + e.id) * 65 * e.orbitDir;
      const chaseSpeed = e.isMiniboss ? 195 : 165;
      const desiredVx = (dx / dist) * chaseSpeed + perpX * zig;
      const desiredVy = (dy / dist) * chaseSpeed + perpY * zig;
      e.vx += (desiredVx - e.vx) * Math.min(1, 5.5 * dt);
      e.vy += (desiredVy - e.vy) * Math.min(1, 5.5 * dt);
      e.angle = angleToPlayer;
      e.dashTimer = (e.dashTimer ?? 1) - dt;

      if (canFire && e.y > 40 && e.x > 40 && e.x < WORLD_W - 40 && (e.dashTimer <= 0 || dist < 340)) {
        if (!tryClaimMobTelegraphWindow(ctx.world, e, 0.36)) {
          e.dashTimer = 0.28 + Math.random() * 0.22;
        } else {
          e.dashState = 'telegraph';
          e.dashTimer = e.isMiniboss ? 0.42 : 0.46;
          e.telegraphTimer = e.dashTimer;
          e.telegraphAngle = angleToPlayer;
          e.dashChainLeft = e.isMiniboss ? 1 : e.isTier2 ? 1 : 0;
          e.vx *= 0.25;
          e.vy *= 0.25;
        }
      }
    } else if (e.dashState === 'telegraph') {
      e.vx *= 0.84;
      e.vy *= 0.84;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.telegraphTimer = Math.max(0, e.dashTimer);
      // Track player with subtle lead during first half of telegraph, then lock lane cleanly
      if (e.dashTimer > 0.21) {
        const previewSpeed = e.isMiniboss ? 595 : e.isElite || e.isTier2 ? 545 : 505;
        e.telegraphAngle = computeLeadAngle(e, ctx.world, previewSpeed, 0.28);
      }
      e.angle = e.telegraphAngle;

      if (e.dashTimer <= 0) {
        e.dashState = 'lunge';
        e.dashTimer = e.isMiniboss ? 0.68 : 0.64;
        const lungeSpeed = e.isMiniboss ? 595 : e.isElite || e.isTier2 ? 545 : 505;
        e.dashVx = Math.cos(e.telegraphAngle) * lungeSpeed;
        e.dashVy = Math.sin(e.telegraphAngle) * lungeSpeed;
        e.vx = e.dashVx;
        e.vy = e.dashVy;
        e.fireCooldown = 0.14;
        spawnExplosionParticles(ctx.world, e.x, e.y, '#C084FC', 8);
        if (e.isTier2 && (e.dashChainLeft ?? 0) === 0) {
          // Void-Touched Skitter-Cat: releases a 3-Void-Shard departure snap on its chained lunge!
          const snapAtk = getScaledEnemyAttack('spider_venom', e.level, e.isElite);
          for (const off of [-0.4, 0, 0.4]) {
            spawnEnemyBullet(
              ctx.world,
              e.x,
              e.y,
              e.telegraphAngle + Math.PI + off,
              185,
              ENEMY_BULLET_RADII.void_shard,
              'void_shard',
              snapAtk,
              3.2
            );
          }
        }
      }
    } else if (e.dashState === 'lunge') {
      e.vx = e.dashVx ?? 0;
      e.vy = e.dashVy ?? 0;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.angle = e.telegraphAngle;

      // Miniboss, Elites & T2 veterans shed droplets along the lunge trail (Void-Orbs on T2!)
      if (e.isMiniboss || e.isElite || e.isTier2) {
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0) {
          e.fireCooldown = e.isMiniboss ? 0.13 : 0.22;
          const atk = getScaledEnemyAttack('spider_venom', e.level, e.isElite || Boolean(e.isMiniboss));
          const backAngle = e.telegraphAngle + Math.PI + (Math.random() - 0.5) * 0.7;
          const trailStyle: EnemyBulletStyle = e.isTier2 ? 'void_orb' : 'venom_orb';
          spawnEnemyBullet(
            ctx.world,
            e.x,
            e.y,
            backAngle,
            105,
            ENEMY_BULLET_RADII[trailStyle],
            trailStyle,
            atk,
            3.2
          );
        }
      }

      if (e.dashTimer <= 0) {
        if ((e.dashChainLeft ?? 0) > 0) {
          // Brood-Skitter Matron chains a second quick telegraph + lunge!
          e.dashChainLeft = (e.dashChainLeft ?? 1) - 1;
          e.dashState = 'telegraph';
          e.dashTimer = 0.3;
          e.telegraphTimer = 0.3;
          e.telegraphAngle = angleToPlayer;
          e.vx *= 0.2;
          e.vy *= 0.2;
        } else {
          // Execute a crisp evasive sidestep/back-hop dodge perpendicular to Barnaby's aim!
          if (e.isMiniboss) {
            const atk = getScaledEnemyAttack('spider_venom', e.level, true);
            for (let s = 0; s < 5; s += 1) {
              const a = angleToPlayer + (s / 5) * Math.PI * 2;
              spawnEnemyBullet(
                ctx.world,
                e.x,
                e.y,
                a,
                165,
                ENEMY_BULLET_RADII.venom_orb,
                'venom_orb',
                atk,
                3.6
              );
            }
          }
          e.dashState = 'dodge';
          e.dashTimer = 0.44;
          const dodgeSide = Math.random() < 0.5 ? 1 : -1;
          const perpAngle = angleToPlayer + dodgeSide * (Math.PI * 0.58);
          const dodgeSpd = e.isMiniboss ? 310 : 285;
          e.dashVx = Math.cos(perpAngle) * dodgeSpd;
          e.dashVy = Math.sin(perpAngle) * dodgeSpd;
          e.orbitDir = dodgeSide;
          spawnParticle(ctx.world, e.x, e.y, -e.dashVx * 0.2, -e.dashVy * 0.2, 4.5, 0.26, '#E879F9', 0.9);
        }
      }
    } else {
      // 'dodge' evasive sidestep decays smoothly before resuming approach
      e.vx = (e.dashVx ?? 0) * Math.max(0.2, (e.dashTimer ?? 0) / 0.44);
      e.vy = (e.dashVy ?? 0) * Math.max(0.2, (e.dashTimer ?? 0) / 0.44);
      e.angle = angleToPlayer;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      if (e.dashTimer <= 0) {
        e.dashState = 'approach';
        e.dashTimer = e.isMiniboss ? 0.78 : 1.25 + Math.random() * 0.55;
      }
    }

    e.x = isFlanker && e.stateTimer <= 0.65
      ? e.x + e.vx * dt
      : Math.max(36, Math.min(WORLD_W - 36, e.x + e.vx * dt));
    e.y = isFlanker && e.stateTimer <= 0.65
      ? e.y + e.vy * dt
      : Math.max(36, Math.min(WORLD_H - 42, e.y + e.vy * dt));

    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawUnderlay(ctx, e, totalTime) {
    if (e.dashState !== 'telegraph' || e.telegraphTimer <= 0) return;
    const maxT = e.isMiniboss ? 0.42 : 0.46;
    const progress = 1 - Math.min(1, e.telegraphTimer / maxT);
    ctx.save();
    ctx.strokeStyle = `rgba(244, 63, 94, ${0.42 + progress * 0.5})`;
    ctx.lineWidth = e.isMiniboss ? 4 : 2.8;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(
      e.x + Math.cos(e.telegraphAngle) * 340,
      e.y + Math.sin(e.telegraphAngle) * 340
    );
    ctx.stroke();
    ctx.setLineDash([]);

    // Pulsing pounce halo
    const pulse = 1 + Math.sin(totalTime * 22) * 0.1;
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(e.x, e.y, (e.radius + 8) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawW = e.isMiniboss ? 132 : e.isElite ? 100 : 84;
    const drawH = drawW * aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 4.5);
    const hit = computeHitJolt(e);
    const isLunging = e.dashState === 'lunge';
    const isCrouching = e.dashState === 'telegraph';
    const skitterWobble = isLunging
      ? 0
      : isCrouching
        ? Math.sin(totalTime * 34 + e.id) * 0.05
        : Math.sin(totalTime * 16 + e.id) * 0.08;

    ctx.rotate(e.angle - Math.PI / 2 + skitterWobble);
    ctx.translate(hit.jitterX, rec.kickY + (isCrouching ? -4 : 0));
    const stretchX = isLunging ? 0.86 : isCrouching ? 1.14 : 1;
    const stretchY = isLunging ? 1.22 : isCrouching ? 0.86 : 1;
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * stretchX,
      spawnS * rec.scaleY * hit.scaleY * stretchY
    );

    // Subtle articulated spider-rig struts skittering beneath the brass saddle
    drawSpiderLegs(ctx, e, totalTime, {
      pairs: 3,
      bodyRx: drawW * 0.19,
      legLen: drawW * 0.24,
      strokeHex: '#7E22CE',
      highlightHex: '#E879F9',
      speedMult: isLunging ? 1.6 : 1.15,
      lungeTuck: isLunging,
      telegraphCrouch: isCrouching,
    });

    // Crisp violet lunge speed-streaks streaming behind during dash
    if (isLunging) {
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.72)';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-drawW * 0.24, -drawH * 0.15);
      ctx.lineTo(-drawW * 0.24, -drawH * 0.68);
      ctx.moveTo(drawW * 0.24, -drawH * 0.15);
      ctx.lineTo(drawW * 0.24, -drawH * 0.68);
      ctx.stroke();
    }

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    const frameIdx =
      isLunging || (e.recoilTimer ?? 0) > 0
        ? 2
        : isCrouching
          ? 1
          : Math.floor(totalTime * 8.5 + e.id) % 2;
    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      ox,
      oy,
      drawW,
      drawH,
      e.hitFlash,
      false,
      Boolean(e.isTier2),
      frameIdx
    );
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.2 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#581C87';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  },
};

/**
 * Crystal-Web Weaver: Mid-range cavern artillery spidercat knitting luminous silk-orb arcs.
 */
export const spiderWeaverHandler: EnemyArchetypeHandler = {
  kind: 'spider_weaver',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 40 : isElite ? 30 : 25),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1450 : isElite ? 520 : 250),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.spider_weaver,
  getInitialFireCooldown: () => 1.3 + Math.random() * 0.85,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 112 + Math.random() * 105),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    const dy = e.targetY - e.y;
    e.vy = Math.abs(dy) > 4 ? Math.max(-72, Math.min(82, dy * 1.9)) : 0;
    const cruiseSpeed = e.isMiniboss ? 90 : 66;
    if (Math.abs(dy) < 28) {
      e.vx = e.orbitDir * cruiseSpeed;
      if (e.x < 105) e.orbitDir = 1;
      if (e.x > WORLD_W - 105) e.orbitDir = -1;
    } else if (isFlanker) {
      e.vx = Math.max(-85, Math.min(85, (e.targetX - e.x) * 1.8));
    } else {
      e.vx *= 0.92;
    }
    e.x =
      isFlanker && e.stateTimer <= 0.75
        ? e.x + e.vx * dt
        : Math.max(58, Math.min(WORLD_W - 58, e.x + e.vx * dt));
    e.y += e.vy * dt;
    e.angle = angleToPlayer;

    if (canFire && e.y > 34 && e.x > 30 && e.x < WORLD_W - 30 && e.y < WORLD_H - 30) {
      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0) {
        e.fireCooldown = e.isMiniboss
          ? Math.max(1.35, 1.85 - e.level * 0.05)
          : Math.max(1.9, 2.85 - ctx.world.wave * 0.08);
        const atk = getScaledEnemyAttack('spider_web', e.level, e.isElite || Boolean(e.isMiniboss));
        const spd = Math.min(
          e.isMiniboss ? 250 : 235,
          (e.isMiniboss ? 195 : 178) + e.level * 2.2
        );
        if (e.isMiniboss) {
          // Spore-Weaver Alpha: 8-way rotating crystal-silk ring + aimed center bolus
          e.spiralAngle += 0.35;
          for (let s = 0; s < 8; s += 1) {
            const a = e.spiralAngle + (s / 8) * Math.PI * 2;
            spawnEnemyBullet(
              ctx.world,
              e.x,
              e.y,
              a,
              spd,
              ENEMY_BULLET_RADII.silk_bolus,
              'silk_bolus',
              atk
            );
          }
          const lead = computeLeadAngle(e, ctx.world, spd + 36, 0.6);
          for (const off of [-0.14, 0, 0.14]) {
            spawnEnemyBullet(
              ctx.world,
              e.x,
              e.y,
              lead + off,
              spd + 36,
              ENEMY_BULLET_RADII.venom_orb,
              'venom_orb',
              atk
            );
          }
        } else {
          // 3-shot luminous crystal-web fan (5-shot for Elites & Void-Touched T2 veterans; center Void-Orb splits into 3 Void-Shards!)
          const isVoid = Boolean(e.isTier2);
          const count = e.isElite || isVoid ? 5 : 3;
          const span = e.isElite || isVoid ? 0.72 : 0.44;
          const style: EnemyBulletStyle = isVoid ? 'void_orb' : 'silk_bolus';
          const centerSplit = isVoid
            ? { style: 'void_shard' as EnemyBulletStyle, count: 3, speed: 185 }
            : undefined;
          for (let k = 0; k < count; k += 1) {
            const off = (k / (count - 1) - 0.5) * span;
            const isCenter = isVoid && k === Math.floor(count / 2);
            spawnEnemyBullet(
              ctx.world,
              e.x,
              e.y + 10,
              angleToPlayer + off,
              spd + (isVoid ? 12 : 0),
              ENEMY_BULLET_RADII[style],
              style,
              atk,
              isCenter ? 1.25 : 6.5,
              isCenter ? centerSplit : undefined
            );
          }
        }

        // Sticky Silk Web Slow Zone: Weavers knit lingering cobweb patches near Barnaby's flight lane
        e.hookCycleCount = (e.hookCycleCount ?? 0) + 1;
        const shouldWeaveStickyZone =
          e.isMiniboss || e.isElite || Boolean(e.isTier2) || e.hookCycleCount % 2 === 0;
        if (shouldWeaveStickyZone) {
          const p = ctx.world.player;
          const leadX = Math.max(
            90,
            Math.min(WORLD_W - 90, p.x + p.vx * 0.35 + (Math.random() - 0.5) * 34)
          );
          const leadY = Math.max(
            110,
            Math.min(WORLD_H - 90, p.y + p.vy * 0.35 + (Math.random() - 0.5) * 34)
          );
          if (ctx.world.webSlowZones.length >= MAX_WEB_SLOW_ZONES) {
            ctx.world.webSlowZones.shift();
          }
          ctx.world.webSlowZones.push({
            x: leadX,
            y: leadY,
            radius: e.isMiniboss ? 82 : e.isElite ? 74 : 66,
            age: 0,
            telegraphSec: 0.42,
            duration: e.isMiniboss ? 5.4 : 4.6,
            slowMult: 0.72,
            seed: Math.random() * Math.PI * 2,
          });
          spawnExplosionParticles(ctx.world, leadX, leadY, '#C084FC', 6);
        }
      }
    }
    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawW = e.isMiniboss ? 148 : e.isElite ? 112 : 94;
    const drawH = drawW * aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.5);
    const hit = computeHitJolt(e);
    const pulse = Math.sin(totalTime * 5.2 + e.id) * 0.045;
    // v2 spider_weaver sprite faces straight DOWN (+Y, 6 o'clock), matching all standard enemies
    ctx.rotate(e.angle - Math.PI / 2 + Math.sin(totalTime * 3.8 + e.id) * 0.04);
    ctx.translate(hit.jitterX, rec.kickY);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + pulse),
      spawnS * rec.scaleY * hit.scaleY * (1 - pulse * 0.7)
    );

    // Subtle articulated weaver harness struts beneath the painted brass rig
    drawSpiderLegs(ctx, e, totalTime, {
      pairs: 3,
      bodyRx: drawW * 0.21,
      legLen: drawW * 0.25,
      strokeHex: '#6B21A8',
      highlightHex: '#F0ABFC',
      speedMult: 0.9,
    });

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    const weaverFrame = (e.recoilTimer ?? 0) > 0 ? 2 : e.telegraphTimer > 0 ? 1 : 0;
    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      ox,
      oy,
      drawW,
      drawH,
      e.hitFlash,
      false,
      Boolean(e.isTier2),
      weaverFrame
    );

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.88, rec.flashFrac, '#C084FC', e.isMiniboss ? 14 : 10);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#7E22CE';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
  },
};

/**
 * Gloom-Fang Ambusher: Act 2 Cinder Caverns ceiling-rappelling spider-cat!
 * Scuttles along the upper cavern rim, drops vertically down a glistening silk thread
 * into mid-upper airspace, snaps mid-air splitting Amethyst Crystal Bolas that burst
 * into cross-cavern shard fans, then reels rapidly back up to relocate.
 */
export const spiderFangHandler: EnemyArchetypeHandler = {
  kind: 'spider_fang',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 34 : isElite ? 25 : 20),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1400 : isElite ? 470 : 220),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.spider_fang,
  getInitialFireCooldown: () => 0.9 + Math.random() * 0.65,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 74 + Math.random() * 34),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    if (!e.dashState) {
      e.dashState = 'approach';
      e.rappelAnchorX = e.x;
      e.dashTimer = 0.55 + Math.random() * 0.35;
    }

    const ceilingY = e.isMiniboss ? 82 : 76;

    if (e.dashState === 'approach') {
      // Scuttle laterally along the cavern ceiling to the next rappel ambush perch
      const dx = e.targetX - e.x;
      const dy = ceilingY - e.y;
      const capX = e.isMiniboss ? 210 : 165;
      e.vx = Math.max(-capX, Math.min(capX, dx * 2.6));
      e.vy = Math.max(-130, Math.min(130, dy * 2.8));
      e.rappelAnchorX = e.x;
      e.angle = angleToPlayer;

      if (canFire && e.y > 28 && e.x > 46 && e.x < WORLD_W - 46) {
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && Math.abs(dx) < 90) {
          if (!tryClaimMobTelegraphWindow(ctx.world, e, 0.28)) {
            e.fireCooldown = 0.22 + Math.random() * 0.18;
          } else {
            e.dashState = 'rappel_drop';
            e.rappelAnchorX = e.x;
            e.targetY = e.isMiniboss
              ? 248 + Math.random() * 68
              : e.isTier2
                ? 195 + Math.random() * 68
                : 235 + Math.random() * 82;
            e.dashTimer = 0.62;
            e.telegraphTimer = 0.42;
            e.telegraphAngle = angleToPlayer;
            spawnParticle(ctx.world, e.x, 8, 0, 28, 3.0, 0.34, '#E879F9', 0.85);
          }
        }
      }
    } else if (e.dashState === 'rappel_drop') {
      // Drop vertically down the taut silk anchor thread with slight pendulum sway
      const anchorX = e.rappelAnchorX ?? e.x;
      const swayX = Math.sin(e.stateTimer * 9 + e.id) * 14;
      const desiredX = anchorX + swayX;
      e.vx = (desiredX - e.x) * 6.0;
      const dropSpd = e.isMiniboss ? 345 : 310;
      const remY = e.targetY - e.y;
      e.vy = remY > 8 ? Math.min(dropSpd, Math.max(120, remY * 4.2)) : 0;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
      e.telegraphAngle = angleToPlayer;
      e.angle = angleToPlayer;

      if (remY <= 12 || (e.dashTimer ?? 0) <= 0) {
        // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
        // Beat 1: Snap converging Twin Silk-Pincer darts framing Barnaby's lane (replaces generic split_orb!),
        // then hold briefly at rappel apex for Beat 2 (Delayed Web-Snap)!
        e.recoilTimer = 0.14;
        const atk = getScaledEnemyAttack('spider_fang', e.level, e.isElite || Boolean(e.isMiniboss));
        const isVoid = Boolean(e.isTier2);
        const isT2Mob = isVoid && !e.isMiniboss;
        const pincerAtk = {
          ...atk,
          damage: Math.max(10, Math.round(atk.damage * (isT2Mob ? 0.68 : 0.78))),
          isHeavy: false,
        };
        const dartSpd = isT2Mob
          ? Math.min(292, 255 + e.level * 1.0)
          : Math.min(308, 265 + e.level * 1.15);
        const base = computeLeadAngle(
          e,
          ctx.world,
          dartSpd,
          e.isMiniboss ? 0.72 : isT2Mob ? 0.62 : 0.78
        );
        const dartStyle: EnemyBulletStyle = isVoid ? 'void_shard' : 'crystal_fang';
        const perpX = -Math.sin(base);
        const perpY = Math.cos(base);

        // Converging twin silk-pincer darts scissor inward across Barnaby's vector
        const pincerPairs = e.isMiniboss ? [1, 2] : [1];
        for (const pIdx of pincerPairs) {
          const lat = 20 + pIdx * 10;
          const inward = pIdx === 1 ? 0.13 : 0.24;
          const pairSpd = pIdx === 1 ? dartSpd : dartSpd * 0.92;
          spawnEnemyBullet(
            ctx.world,
            e.x - perpX * lat,
            e.y - perpY * lat,
            base + inward,
            pairSpd,
            ENEMY_BULLET_RADII[dartStyle],
            dartStyle,
            pincerAtk,
            3.3
          );
          spawnEnemyBullet(
            ctx.world,
            e.x + perpX * lat,
            e.y + perpY * lat,
            base - inward,
            pairSpd,
            ENEMY_BULLET_RADII[dartStyle],
            dartStyle,
            pincerAtk,
            3.3
          );
        }

        spawnBlastRing(ctx.world, e.x, e.y, e.isMiniboss ? 46 : 30, '#E879F9', false);
        spawnExplosionParticles(ctx.world, e.x, e.y, '#C084FC', 6);

        // Enter Beat 2: taut silk-snap hold before launching the delayed web-snap fang!
        e.dashState = 'rappel_snap';
        e.dashTimer = e.isMiniboss ? 0.34 : 0.4;
        e.telegraphTimer = e.dashTimer;
        e.telegraphAngle = angleToPlayer;
      }
    } else if (e.dashState === 'rappel_snap') {
      // Hold poised on taut silk thread while locking the delayed Web-Snap fang
      const anchorX = e.rappelAnchorX ?? e.x;
      e.vx = (anchorX - e.x) * 5.0;
      e.vy *= 0.8;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.telegraphTimer = Math.max(0, e.dashTimer ?? 0);
      if ((e.dashTimer ?? 0) > 0.12) {
        const isT2Mob = Boolean(e.isTier2) && !e.isMiniboss;
        const snapSpd = isT2Mob
          ? Math.min(324, 300 + e.level * 0.9)
          : Math.min(342, 312 + e.level * 1.0);
        e.telegraphAngle = computeLeadAngle(
          e,
          ctx.world,
          snapSpd,
          e.isMiniboss ? 0.78 : isT2Mob ? 0.62 : 0.84
        );
      }
      e.angle = e.telegraphAngle;

      if ((e.dashTimer ?? 0) <= 0) {
        // Beat 2: Delayed Web-Snap — high-precision venom-crystal snap along the locked silk line!
        e.telegraphTimer = 0;
        e.recoilTimer = 0.2;
        const atk = getScaledEnemyAttack('spider_fang', e.level, e.isElite || Boolean(e.isMiniboss));
        const isVoid = Boolean(e.isTier2);
        const isT2Mob = isVoid && !e.isMiniboss;
        const snapSpd = isT2Mob
          ? Math.min(324, 300 + e.level * 0.9)
          : Math.min(342, 312 + e.level * 1.0);
        const base = e.telegraphAngle;
        const snapStyle: EnemyBulletStyle = isVoid ? 'void_lance' : 'crystal_fang';
        const coreAtk = isT2Mob
          ? { ...atk, damage: Math.max(12, Math.round(atk.damage * 0.84)) }
          : atk;

        // Core snap fang
        spawnEnemyBullet(
          ctx.world,
          e.x + Math.cos(base) * 20,
          e.y + Math.sin(base) * 20,
          base,
          snapSpd,
          ENEMY_BULLET_RADII[snapStyle],
          snapStyle,
          coreAtk,
          3.2
        );
        // Elites, Miniboss & T2 Void Fangs add flanking snap needles (T2 & Elite T2 flankers stay non-heavy reduced shards with cleaner dodge lanes)
        if (e.isMiniboss || e.isElite || isVoid) {
          const flankOffsets = e.isMiniboss
            ? [-0.18, -0.09, 0.09, 0.18]
            : isT2Mob
              ? [-0.2, 0.2]
              : [-0.13, 0.13];
          const flankAtk = isT2Mob
            ? { ...atk, damage: Math.max(10, Math.round(atk.damage * 0.55)), isHeavy: false }
            : atk;
          const flankSpd = snapSpd * (isT2Mob ? 0.86 : 0.94);
          for (const off of flankOffsets) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base + off) * 18,
              e.y + Math.sin(base + off) * 18,
              base + off,
              flankSpd,
              ENEMY_BULLET_RADII.crystal_fang,
              isVoid ? 'void_shard' : 'crystal_fang',
              flankAtk,
              3.2
            );
          }
        }

        spawnBlastRing(ctx.world, e.x, e.y, e.isMiniboss ? 54 : 36, '#F0ABFC', false);
        spawnExplosionParticles(ctx.world, e.x, e.y, '#F5D0FE', 9);

        // Reel back up the vertical silk line to the cavern ceiling
        e.dashState = 'rappel_reel';
        e.dashTimer = 0.65;
        e.fireCooldown = e.isMiniboss
          ? Math.max(0.86, 1.2 - e.level * 0.03)
          : Math.max(1.65, 2.3 - ctx.world.wave * 0.05);
      }
    } else {
      // 'rappel_reel': zip swiftly back up the vertical silk line, then choose new ceiling ambush lane
      const anchorX = e.rappelAnchorX ?? e.x;
      e.vx = (anchorX - e.x) * 5.0;
      const reelSpd = e.isMiniboss ? 320 : 285;
      const dyUp = ceilingY - e.y;
      e.vy = dyUp < -6 ? Math.max(-reelSpd, dyUp * 4.0) : 0;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.angle = angleToPlayer;

      if (e.y <= ceilingY + 14 || (e.dashTimer ?? 0) <= 0) {
        e.dashState = 'approach';
        // Relocate laterally away from previous ambush lane
        const minShift = 180;
        let nextX = 115 + Math.random() * (WORLD_W - 230);
        if (Math.abs(nextX - e.x) < minShift) {
          nextX = e.x < WORLD_W * 0.5 ? Math.min(WORLD_W - 115, e.x + 240) : Math.max(115, e.x - 240);
        }
        e.targetX = nextX;
        e.targetY = ceilingY;
      }
    }

    e.x =
      isFlanker && e.stateTimer <= 0.7
        ? e.x + e.vx * dt
        : Math.max(54, Math.min(WORLD_W - 54, e.x + e.vx * dt));
    e.y = isFlanker
      ? e.stateTimer <= 0.7
        ? e.y + e.vy * dt
        : Math.max(46, Math.min(WORLD_H - 48, e.y + e.vy * dt))
      : Math.max(46, Math.min(WORLD_H * 0.52, e.y + e.vy * dt));
    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawUnderlay(ctx, e, totalTime) {
    ctx.save();
    // Always render the shimmering overhead vertical cavern silk thread anchoring Gloom-Fang!
    const anchorX = e.rappelAnchorX ?? e.x;
    const isDropping = e.dashState === 'rappel_drop';
    const isSnapping = e.dashState === 'rappel_snap';
    const isReeling = e.dashState === 'rappel_reel';
    ctx.strokeStyle = isSnapping
      ? 'rgba(253, 224, 71, 0.85)'
      : isDropping
        ? 'rgba(245, 208, 254, 0.72)'
        : isReeling
          ? 'rgba(216, 180, 254, 0.58)'
          : 'rgba(192, 132, 252, 0.34)';
    ctx.lineWidth = isSnapping ? 2.4 : isDropping ? 2.1 : 1.35;
    ctx.beginPath();
    ctx.moveTo(anchorX, 0);
    ctx.lineTo(e.x, e.y - e.radius * 0.4);
    ctx.stroke();

    // Luminous crystal dewdrop beads twinkling along the silk rappel strand
    if (isDropping || isSnapping || isReeling) {
      const steps = 4;
      ctx.fillStyle = isSnapping ? 'rgba(254, 240, 138, 0.9)' : 'rgba(245, 208, 254, 0.8)';
      for (let k = 1; k < steps; k += 1) {
        const t = k / steps;
        const bx = anchorX + (e.x - anchorX) * t;
        const by = (e.y - e.radius * 0.4) * t;
        ctx.beginPath();
        ctx.arc(bx, by, 2.0 + Math.sin(totalTime * 12 + k) * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Delayed Web-Snap taut amethyst silk-tension sightline during Beat 2 hold
    if (isSnapping && e.telegraphTimer > 0) {
      const prog = 1 - Math.min(1, e.telegraphTimer / 0.38);
      const len = 185 + prog * 120;
      const sx = e.x + Math.cos(e.telegraphAngle) * (e.radius + 8);
      const sy = e.y + Math.sin(e.telegraphAngle) * (e.radius + 8);
      const ex = e.x + Math.cos(e.telegraphAngle) * len;
      const ey = e.y + Math.sin(e.telegraphAngle) * len;
      ctx.strokeStyle = `rgba(240, 171, 252, ${(0.45 + prog * 0.5).toFixed(2)})`;
      ctx.lineWidth = 1.6 + prog * 1.4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Contracting amethyst pincer halo during rappel drop
    if (isDropping && e.telegraphTimer > 0) {
      const prog = 1 - Math.min(1, e.telegraphTimer / 0.42);
      const haloR = Math.max(12, (e.radius + 22) * (1.2 - prog * 0.52));
      ctx.strokeStyle = `rgba(232, 121, 249, ${(0.45 + prog * 0.5).toFixed(2)})`;
      ctx.lineWidth = e.isMiniboss ? 2.6 : 1.9;
      ctx.beginPath();
      ctx.arc(e.x, e.y, haloR, 0, Math.PI * 2);
      ctx.stroke();

      // Short crystal-pincer drop chevrons pointing toward Barnaby
      const dist = e.radius + 12 + prog * 10;
      const cx = e.x + Math.cos(e.telegraphAngle) * dist;
      const cy = e.y + Math.sin(e.telegraphAngle) * dist;
      ctx.strokeStyle = `rgba(253, 224, 71, ${(0.55 + prog * 0.42).toFixed(2)})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(
        cx - Math.cos(e.telegraphAngle - 0.65) * 9,
        cy - Math.sin(e.telegraphAngle - 0.65) * 9
      );
      ctx.lineTo(cx, cy);
      ctx.lineTo(
        cx - Math.cos(e.telegraphAngle + 0.65) * 9,
        cy - Math.sin(e.telegraphAngle + 0.65) * 9
      );
      ctx.stroke();
    }
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawH = e.isMiniboss ? 148 : e.isElite ? 116 : 98;
    const drawW = drawH / aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 6.5);
    const hit = computeHitJolt(e);
    const isDropping = e.dashState === 'rappel_drop';
    const isReeling = e.dashState === 'rappel_reel';
    const crouch = isDropping ? Math.min(1, 1 - e.telegraphTimer / 0.42) : 0;

    ctx.rotate(e.angle - Math.PI / 2 + (isDropping ? 0 : Math.sin(totalTime * 6 + e.id) * 0.04));
    ctx.translate(hit.jitterX, rec.kickY - crouch * 3);
    const stretchX = isDropping ? 0.92 + crouch * 0.14 : isReeling ? 0.9 : 1;
    const stretchY = isDropping ? 1.12 - crouch * 0.16 : isReeling ? 1.14 : 1;
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * stretchX,
      spawnS * rec.scaleY * hit.scaleY * stretchY
    );

    // Subtle articulated rappel-rig struts behind the brass silk-spool harness
    drawSpiderLegs(ctx, e, totalTime, {
      pairs: 3,
      bodyRx: drawW * 0.2,
      legLen: drawW * 0.25,
      strokeHex: '#581C87',
      highlightHex: '#E879F9',
      speedMult: isDropping || isReeling ? 1.55 : 0.95,
      telegraphCrouch: isDropping,
    });

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    const fangFrame =
      (e.recoilTimer ?? 0) > 0 || isDropping
        ? 2
        : isReeling || e.telegraphTimer > 0
          ? 1
          : 0;
    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      ox,
      oy,
      drawW,
      drawH,
      e.hitFlash,
      false,
      Boolean(e.isTier2),
      fangFrame
    );

    // Glowing amethyst crystal-bola charging between mandibles during rappel drop
    if (isDropping) {
      const r = 4.5 + crouch * 5.8;
      ctx.fillStyle = 'rgba(232, 121, 249, 0.88)';
      ctx.beginPath();
      ctx.arc(0, oy + drawH * 0.85, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, oy + drawH * 0.85, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.9, rec.flashFrac, '#E879F9', e.isMiniboss ? 15 : 11);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#A21CAF';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-10, -16);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-10, 16);
    ctx.closePath();
    ctx.fill();
  },
};

// ==================== ACT 2 BOSS: ARACHNE VON SILK ====================

const ARACHNE_PERCHES = [
  { x: WORLD_W * 0.5, y: 148 },
  { x: WORLD_W * 0.24, y: 164 },
  { x: WORLD_W * 0.76, y: 164 },
  { x: WORLD_W * 0.36, y: 136 },
  { x: WORLD_W * 0.64, y: 136 },
] as const;

export const bossArachneHandler: EnemyArchetypeHandler = {
  kind: 'boss_arachne',
  isBoss: true,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: () => 68,
  getScoreValue: () => 3400,
  getBaseDropChance: () => ENEMY_DROP_RATES.boss_primary,
  getInitialFireCooldown: () => 1.35,

  initSpawn() {
    return {
      x: WORLD_W * 0.5,
      y: -96,
      vx: 0,
      vy: 66,
      targetX: WORLD_W * 0.5,
      targetY: 148,
      bossStepIndex: 0,
      bossLullTimer: 0,
      bossPerchIndex: 0,
      bossSpecialChatterCount: 0,
      bossSpecialChatterCooldown: 0,
    };
  },

  update(e, ctx, dt) {
    const world = ctx.world;
    const hpRatio = e.hp / e.maxHp;
    const nextPhase: 1 | 2 | 3 = hpRatio <= 0.34 ? 3 : hpRatio <= 0.67 ? 2 : 1;

    if ((e.bossSpecialChatterCooldown ?? 0) > 0) {
      e.bossSpecialChatterCooldown = Math.max(0, (e.bossSpecialChatterCooldown ?? 0) - dt);
    }

    const isBusyInAction =
      e.telegraphTimer > 0 ||
      (e.burstShotsLeft ?? 0) > 0 ||
      (e.bossStreamTimer ?? 0) > 0;
    if (nextPhase > e.phase && !isBusyInAction) {
      e.phase = nextPhase;
      e.phaseShiftTimer = 1.05;
      e.telegraphTimer = 0;
      e.bossSpecialLanes = undefined;
      e.burstShotsLeft = 0;
      e.bossStreamTimer = 0;
      e.echoTimer = 0;
      e.bossStepIndex = 0;
      e.bossLullTimer = 1.15;
      e.fireCooldown = 0.5;
      e.bossPerchIndex = 0;
      soundEngine.playBossHorn();
      world.shakeMagnitude = 10.5;
      spawnFloatingText(
        world,
        e.x,
        e.y + 72,
        e.isTier2
          ? e.phase === 2
            ? 'ABYSSAL TAPESTRY!'
            : 'ECLIPSE WIDOW FINALE!'
          : e.phase === 2
            ? "BROODMOTHER'S TAPESTRY!"
            : "WIDOW'S GRAND FINALE!",
        '#E879F9',
        1.32
      );
    }

    // Wall-to-wall cavern web-perch gliding (pauses tautly while weaving Crystal Silk-Trap Loom)
    const isCastingTrap =
      e.telegraphTimer > 0 ||
      (e.burstShotsLeft ?? 0) > 0 ||
      (e.bossStreamTimer ?? 0) > 0;
    const perch = ARACHNE_PERCHES[(e.bossPerchIndex ?? 0) % ARACHNE_PERCHES.length];
    const swayX = isCastingTrap ? 0 : Math.sin(e.stateTimer * 1.4) * 32;
    const swayY = isCastingTrap ? 0 : Math.cos(e.stateTimer * 2.1) * 14;
    const desiredX = perch.x + swayX;
    const desiredY = perch.y + swayY;
    const moveResponsiveness = isCastingTrap ? 1.4 : 3.2;
    const prevX = e.x;
    const prevY = e.y;
    e.x += (desiredX - e.x) * Math.min(1, moveResponsiveness * dt);
    e.y += (desiredY - e.y) * Math.min(1, moveResponsiveness * dt);
    e.vx = (e.x - prevX) / Math.max(0.001, dt);
    e.vy = (e.y - prevY) / Math.max(0.001, dt);
    e.angle = Math.PI / 2 + Math.max(-0.18, Math.min(0.18, e.vx * 0.00045));

    if (e.y < 60) return 'keep';

    const prowX = e.x;
    const prowY = e.y + 40;

    // 0. T2 Rift-Silk Echo Skewer resolution (delayed gap-shifted counter-volley!)
    if ((e.echoTimer ?? 0) > 0) {
      e.echoTimer = Math.max(0, (e.echoTimer ?? 0) - dt);
      if ((e.echoTimer ?? 0) === 0 && e.bossSpecialLanes && e.bossSpecialLanes.length >= 2) {
        const heavyAtk = getScaledEnemyAttack('arachne_heavy', e.level);
        const lanes = e.bossSpecialLanes;
        for (let i = 0; i < lanes.length - 1; i += 1) {
          const midA = (lanes[i] + lanes[i + 1]) * 0.5;
          spawnEnemyBullet(
            world,
            prowX + Math.cos(midA) * 18,
            prowY + Math.sin(midA) * 18,
            midA,
            318,
            ENEMY_BULLET_RADII.void_lance,
            'void_lance',
            heavyAtk,
            4.8
          );
        }
        soundEngine.playSilkLoomStrum();
        spawnBlastRing(world, prowX, prowY, 64, '#C084FC', false);
        e.bossSpecialLanes = undefined;
      }
    }

    // 1. Intentional Loom-Rewind / Brood-Tending breathing lull
    if ((e.bossLullTimer ?? 0) > 0) {
      e.bossLullTimer = Math.max(0, (e.bossLullTimer ?? 0) - dt);
      if (Math.random() < dt * 10) {
        const side = Math.random() < 0.5 ? -1 : 1;
        spawnParticle(
          world,
          e.x + side * 46,
          e.y + 8,
          side * 24,
          -22 - Math.random() * 20,
          3.4,
          0.38,
          '#E879F9',
          0.65,
          'web'
        );
      }
      return 'keep';
    }

    // 1b. Phase 3 Continuous Undulating Silk-Ribbon Stream (active-following living corridor!)
    if ((e.bossStreamTimer ?? 0) > 0) {
      e.bossStreamTimer = Math.max(0, (e.bossStreamTimer ?? 0) - dt);
      e.bossStreamTick = (e.bossStreamTick ?? 0) - dt;
      if ((e.bossStreamTick ?? 0) <= 0) {
        e.bossStreamTick = 0.16;
        e.recoilTimer = 0.08;
        const isVoid = Boolean(e.isTier2);
        const silkStyle: EnemyBulletStyle = isVoid ? 'void_orb' : 'silk_bolus';
        const spreadAtk = getScaledEnemyAttack('spider_web', e.level);
        const curPhase = (e.bossStreamAngle ?? 0) + (e.bossStreamDir ?? 1) * 0.11;
        e.bossStreamAngle = curPhase;
        const baseAim = Math.atan2(world.player.y - prowY, world.player.x - prowX);
        const sweepCenter = Math.max(0.32, Math.min(Math.PI - 0.32, baseAim + Math.sin(curPhase) * 0.32));
        for (const side of [-1, 1]) {
          const gx = e.x + side * 60;
          const gy = e.y + 24;
          for (const off of [0.16, 0.44]) {
            spawnEnemyBullet(
              world,
              gx,
              gy,
              sweepCenter + side * off,
              212,
              ENEMY_BULLET_RADII[silkStyle],
              silkStyle,
              spreadAtk,
              5.0,
              undefined,
              { amp: 22, freq: 5.2, phase: curPhase + (side > 0 ? 0 : Math.PI) }
            );
          }
        }
      }
      if ((e.bossStreamTimer ?? 0) === 0) {
        e.fireCooldown = 0.42;
      }
      return 'keep';
    }

    // 2. Signature Special Attack: Crystal Silk-Trap Loom -> Multi-Lane Amethyst Fang Skewer!
    if (e.telegraphTimer > 0) {
      const totalDur = Math.max(0.45, e.bossSpecialTelegraphMax ?? 0.8);
      e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
      const progress = 1 - e.telegraphTimer / totalDur;

      // Softly track Barnaby for the first 32%, then LOCK all fang-skewer lanes cleanly!
      if (progress < 0.32) {
        const rawAim = Math.atan2(world.player.y - prowY, world.player.x - prowX);
        const clampedAim = Math.max(0.18, Math.min(Math.PI - 0.18, rawAim));
        e.telegraphAngle = steerAngleToward(e.telegraphAngle, clampedAim, 3.6 * dt);
        const laneOffsets =
          e.phase === 1
            ? [-0.36, 0, 0.36]
            : [-0.56, -0.28, 0, 0.28, 0.56];
        e.bossSpecialLanes = laneOffsets.map((off) => e.telegraphAngle + off);
      }

      if (Math.random() < dt * 24) {
        const a = Math.random() * Math.PI * 2;
        const dist = 28 + Math.random() * 34;
        spawnParticle(
          world,
          prowX + Math.cos(a) * dist,
          prowY + Math.sin(a) * dist,
          -Math.cos(a) * 90,
          -Math.sin(a) * 90,
          2.6,
          0.22,
          progress >= 0.32 ? '#F5D0FE' : '#C084FC',
          0.9,
          'spark'
        );
      }

      if (e.telegraphTimer === 0) {
        e.burstShotsLeft = e.phase === 3 ? 4 : 3;
        e.burstTimer = 0.01;
        soundEngine.playCleaverSlash();
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 6.5);
        spawnBlastRing(world, prowX, prowY, 76, '#E879F9', false);
      }
      return 'keep';
    }

    // Rapid Amethyst Fang Skewer stream down the locked silk sightlines
    if ((e.burstShotsLeft ?? 0) > 0) {
      e.burstTimer = (e.burstTimer ?? 0) - dt;
      if ((e.burstTimer ?? 0) <= 0) {
        e.burstShotsLeft = (e.burstShotsLeft ?? 1) - 1;
        e.burstTimer = 0.095;
        e.recoilTimer = 0.11;
        const isVoid = Boolean(e.isTier2);
        const heavyAtk = getScaledEnemyAttack('arachne_heavy', e.level);
        const lanes = e.bossSpecialLanes ?? [e.telegraphAngle];
        const fangSpd = e.phase === 3 ? 355 : e.phase === 2 ? 335 : 310;
        // Phase 2/3 subtle alternating angular weave so a single static micro-step doesn't auto-dodge all 4 shots
        const weaveShift =
          e.phase >= 2 ? ((e.burstShotsLeft ?? 0) % 2 === 0 ? 0.06 : -0.06) : 0;
        for (let i = 0; i < lanes.length; i += 1) {
          const laneA = lanes[i] + weaveShift;
          const isOuter = i === 0 || i === lanes.length - 1;
          const isVoidOuterSplit = isVoid && isOuter && (e.burstShotsLeft ?? 0) === 0;
          const style: EnemyBulletStyle = isVoid
            ? isVoidOuterSplit
              ? 'void_orb'
              : e.phase === 3 && isOuter && (e.burstShotsLeft ?? 0) % 2 === 0
                ? 'void_star'
                : 'void_lance'
            : e.phase === 3 && isOuter && (e.burstShotsLeft ?? 0) % 2 === 0
              ? 'venom_orb'
              : 'crystal_fang';
          spawnEnemyBullet(
            world,
            prowX + Math.cos(laneA) * 16,
            prowY + Math.sin(laneA) * 16,
            laneA,
            style === 'venom_orb' || style === 'void_orb' ? fangSpd * 0.84 : fangSpd,
            ENEMY_BULLET_RADII[style],
            style,
            heavyAtk,
            isVoidOuterSplit ? 0.96 : 5.0,
            isVoidOuterSplit
              ? { style: 'void_shard' as EnemyBulletStyle, count: 4, speed: 196 }
              : undefined
          );
        }
        if ((e.burstShotsLeft ?? 0) === 0) {
          if (isVoid && e.phase >= 2) {
            // T2 Rift-Silk Echo Skewer: keep lanes briefly and snap a delayed gap-shifted counter-volley!
            e.echoTimer = 0.42;
          } else {
            e.bossSpecialLanes = undefined;
          }
          e.fireCooldown = 0.45;
        }
      }
      return 'keep';
    }

    // 3. Scripted per-phase choreography
    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0) {
      const isVoid = Boolean(e.isTier2);
      const silkStyle: EnemyBulletStyle = isVoid ? 'void_orb' : 'silk_bolus';
      const venomStyle: EnemyBulletStyle = isVoid ? 'void_star' : 'venom_orb';
      const fangStyle: EnemyBulletStyle = isVoid ? 'void_lance' : 'crystal_fang';
      const spreadAtk = getScaledEnemyAttack('spider_web', e.level);
      const heavyAtk = getScaledEnemyAttack('arachne_heavy', e.level);
      const aimed = Math.atan2(world.player.y - prowY, world.player.x - prowX);
      const step = e.bossStepIndex ?? 0;

      const advancePerch = (): void => {
        const nextIdx = ((e.bossPerchIndex ?? 0) + 1) % ARACHNE_PERCHES.length;
        e.bossPerchIndex = nextIdx;
      };

      const startSilkLoomTrap = (telegraphSec: number, webCount: number): void => {
        e.telegraphTimer = telegraphSec;
        e.bossSpecialTelegraphMax = telegraphSec;
        const clampedAim = Math.max(0.18, Math.min(Math.PI - 0.18, aimed));
        e.telegraphAngle = clampedAim;
        const laneOffsets =
          e.phase === 1
            ? [-0.36, 0, 0.36]
            : [-0.56, -0.28, 0, 0.28, 0.56];
        e.bossSpecialLanes = laneOffsets.map((off) => clampedAim + off);
        soundEngine.playSilkLoomStrum();

        // Deploy shimmering violet sticky web-zones around Barnaby's escape flanks (light playable 22% slow)
        const baseX = Math.max(150, Math.min(WORLD_W - 150, world.player.x + world.player.vx * 0.25));
        const baseY = Math.max(290, Math.min(WORLD_H - 110, world.player.y + world.player.vy * 0.2));
        const offsets =
          webCount >= 3
            ? [
                { dx: -155, dy: -22 },
                { dx: 155, dy: -22 },
                { dx: 0, dy: 52 },
              ]
            : [
                { dx: -138, dy: 10 },
                { dx: 138, dy: 10 },
              ];
        const placedWebs: Array<{ x: number; y: number }> = [];
        for (const o of offsets) {
          if (world.webSlowZones.length >= MAX_WEB_SLOW_ZONES) {
            world.webSlowZones.shift();
          }
          const wx = Math.max(110, Math.min(WORLD_W - 110, baseX + o.dx));
          const wy = Math.max(250, Math.min(WORLD_H - 84, baseY + o.dy));
          placedWebs.push({ x: wx, y: wy });
          world.webSlowZones.push({
            x: wx,
            y: wy,
            radius: e.phase === 3 ? 92 : 84,
            age: 0,
            telegraphSec: 0.44,
            duration: 4.0,
            slowMult: 0.78,
            seed: Math.random() * 100,
          });
        }

        // T2 Signature Twist: Rift-Tether Cross-Volley — web flanks snap slow tripwire beads across the loom!
        if (isVoid && placedWebs.length >= 2) {
          const wLeft = placedWebs[0];
          const wRight = placedWebs[1];
          const tripAtk = getScaledEnemyAttack('spider_web', e.level);
          for (let ti = 0; ti < 3; ti += 1) {
            const frac = (ti + 1) / 4;
            const tx = wLeft.x + (wRight.x - wLeft.x) * frac;
            const ty = wLeft.y + (wRight.y - wLeft.y) * frac - 120;
            spawnEnemyBullet(
              world,
              tx,
              Math.max(120, ty),
              Math.PI * 0.5,
              174,
              ENEMY_BULLET_RADII.void_shard,
              'void_shard',
              tripAtk,
              4.2
            );
          }
        }

        const castIdx = e.bossSpecialChatterCount ?? 0;
        spawnFloatingText(
          world,
          e.x,
          e.y + 68,
          isVoid ? 'VOID SILK-TRAP!' : 'CRYSTAL SILK-TRAP!',
          '#F5D0FE',
          1.3
        );
        if (castIdx === 0 || (e.bossSpecialChatterCooldown ?? 0) <= 0) {
          ctx.onBossSpecialChatter?.('boss_arachne', 'silk_loom_trap', castIdx);
          e.bossSpecialChatterCooldown = 9.5;
        }
        e.bossSpecialChatterCount = castIdx + 1;
      };

      const triggerBroodHatchBeat = (): boolean => {
        if (countLivingBossEscorts(world, e.id) > 0) return false;
        ctx.spawnEnemy('spider_skitter', false, 'left', undefined, false, undefined, isVoid);
        ctx.spawnEnemy('spider_skitter', false, 'right', undefined, false, undefined, isVoid);
        spawnBlastRing(world, e.x - 64, e.y + 24, 62, '#E879F9', false);
        spawnBlastRing(world, e.x + 64, e.y + 24, 62, '#E879F9', false);
        spawnExplosionParticles(world, e.x - 64, e.y + 24, '#C084FC', 12);
        spawnExplosionParticles(world, e.x + 64, e.y + 24, '#C084FC', 12);
        soundEngine.playSilkLoomStrum();
        spawnFloatingText(
          world,
          e.x,
          e.y + 66,
          isVoid ? 'VOID BROOD HATCH!' : 'BROOD HATCH!',
          '#E879F9',
          1.24
        );
        if ((e.bossSpecialChatterCooldown ?? 0) <= 0) {
          ctx.onBossSpecialChatter?.('boss_arachne', 'brood_hatch', 0);
          e.bossSpecialChatterCooldown = 10;
        }
        return true;
      };

      if (e.phase === 1) {
        // Phase 1 ("Velvet Embroidery"): Aimed 5-Bead Loom Curtain -> Staggered Weave + Center Fang -> Pincer Scissors -> Silk-Trap Loom -> Lull
        if (step === 0 || step === 1) {
          e.fireCooldown = 0.76;
          e.recoilTimer = 0.14;
          const offsets =
            step === 0
              ? [-0.56, -0.28, 0, 0.28, 0.56]
              : [-0.66, -0.4, -0.14, 0.14, 0.4, 0.66];
          for (const off of offsets) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              204,
              ENEMY_BULLET_RADII[silkStyle],
              silkStyle,
              spreadAtk
            );
          }
          if (step === 1) {
            // Crisp center fang forces a lateral micro-step between the staggered curtains
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed,
              278,
              ENEMY_BULLET_RADII[fangStyle],
              fangStyle,
              heavyAtk
            );
            advancePerch();
          }
          e.bossStepIndex = step + 1;
        } else if (step === 2) {
          // Step 2: Twin flanking fang pincer scissors converging on Barnaby
          e.fireCooldown = 0.84;
          e.recoilTimer = 0.15;
          for (const side of [-1, 1]) {
            const gx = e.x + side * 62;
            const gy = e.y + 24;
            const gAim = Math.atan2(world.player.y - gy, world.player.x - gx);
            for (const off of [-0.15, 0, 0.15]) {
              spawnEnemyBullet(
                world,
                gx,
                gy,
                gAim + off,
                276,
                ENEMY_BULLET_RADII[fangStyle],
                fangStyle,
                heavyAtk
              );
            }
          }
          e.bossStepIndex = 3;
        } else if (step === 3) {
          // Step 3: Signature Crystal Silk-Trap Loom (2 webs + 3-lane fang skewer)
          startSilkLoomTrap(0.82, 2);
          e.bossStepIndex = 4;
        } else {
          // Step 4: Loom-Rewind Lull & perch shift
          advancePerch();
          e.bossLullTimer = 1.1;
          e.fireCooldown = 0.34;
          e.bossStepIndex = 0;
        }
      } else if (e.phase === 2) {
        // Phase 2 ("Broodmother's Tapestry"): Aimed Cross-Stitch Weave -> Brood Hatch Beat -> 5-Lane Silk-Trap -> Lull
        if (step === 0 || step === 1) {
          e.fireCooldown = 0.72;
          e.recoilTimer = 0.13;
          const side = step === 0 ? -1 : 1;
          const gx = e.x + side * 64;
          const gy = e.y + 22;
          const gAim = Math.atan2(world.player.y - gy, world.player.x - gx);
          // Odd 7-bead aimed cross-stitch fan centered squarely on Barnaby
          for (let k = -3; k <= 3; k += 1) {
            spawnEnemyBullet(
              world,
              gx,
              gy,
              gAim + k * 0.18,
              194 + (Math.abs(k) % 2) * 24,
              ENEMY_BULLET_RADII[silkStyle],
              silkStyle,
              spreadAtk
            );
          }
          const leadAim = computeLeadAngle(e, world, 285, 0.5);
          for (const off of [-0.14, 0, 0.14]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              leadAim + off,
              278,
              ENEMY_BULLET_RADII[venomStyle],
              venomStyle,
              heavyAtk
            );
          }
          if (step === 1) advancePerch();
          e.bossStepIndex = step + 1;
        } else if (step === 2) {
          // Intentional Brood Hatch beat (spawns 2 Skitter-Cats ONLY if none alive, with breathing lull!)
          const hatched = triggerBroodHatchBeat();
          if (hatched) {
            advancePerch();
            e.bossLullTimer = 0.88;
            e.fireCooldown = 0.34;
          } else {
            // If brood is still alive, fire an aimed 5-orb fan instead of stacking more adds
            e.fireCooldown = 0.76;
            for (const off of [-0.36, -0.18, 0, 0.18, 0.36]) {
              spawnEnemyBullet(
                world,
                prowX,
                prowY,
                aimed + off,
                258,
                ENEMY_BULLET_RADII[venomStyle],
                venomStyle,
                heavyAtk
              );
            }
          }
          e.bossStepIndex = 3;
        } else if (step === 3) {
          // Signature: 3 web zones + 5-lane Amethyst Fang Skewer
          startSilkLoomTrap(0.76, 3);
          e.bossStepIndex = 4;
        } else {
          advancePerch();
          e.bossLullTimer = 1.02;
          e.fireCooldown = 0.32;
          e.bossStepIndex = 0;
        }
      } else {
        // Phase 3 ("Widow's Grand Finale"): Aimed Undulating Silk Ribbons -> Brood Hatch -> 5-Lane Grand Trap -> Lull
        if (step === 0) {
          e.fireCooldown = 0.66;
          e.recoilTimer = 0.13;
          // Aimed fluttering sine-wave silk ribbons from twin spinnerets
          for (const side of [-1, 1]) {
            const gx = e.x + side * 62;
            const gy = e.y + 24;
            const gAim = Math.atan2(world.player.y - gy, world.player.x - gx);
            for (let k = -1; k <= 2; k += 1) {
              const a = gAim + side * (k * 0.22);
              spawnEnemyBullet(
                world,
                gx,
                gy,
                a,
                200 + Math.abs(k) * 12,
                ENEMY_BULLET_RADII[silkStyle],
                silkStyle,
                spreadAtk,
                5.6,
                undefined,
                { amp: 24, freq: 5.4, phase: k * 0.9 }
              );
            }
          }
          // Crisp odd 3-fang burst straight down Barnaby's lane
          for (const off of [-0.18, 0, 0.18]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              296,
              ENEMY_BULLET_RADII[fangStyle],
              fangStyle,
              heavyAtk
            );
          }
          e.bossStepIndex = 1;
        } else if (step === 1) {
          // Step 1: Continuous Undulating Silk-Ribbon Stream (active-following sine corridor!)
          e.bossStreamTimer = isVoid ? 1.28 : 1.05;
          e.bossStreamTick = 0.01;
          e.bossStreamAngle = (e.bossStreamAngle ?? 0) + 0.4;
          e.bossStreamDir = world.player.x >= e.x ? 1 : -1;
          advancePerch();
          e.bossStepIndex = 2;
        } else if (step === 2) {
          const hatched = triggerBroodHatchBeat();
          if (hatched) {
            advancePerch();
            e.bossLullTimer = 0.84;
            e.fireCooldown = 0.3;
          } else {
            e.fireCooldown = 0.72;
            for (const off of [-0.38, -0.19, 0, 0.19, 0.38]) {
              spawnEnemyBullet(
                world,
                prowX,
                prowY,
                aimed + off,
                274,
                ENEMY_BULLET_RADII[venomStyle],
                venomStyle,
                heavyAtk
              );
            }
          }
          e.bossStepIndex = 3;
        } else if (step === 3) {
          // Grand Silk-Trap Loom: 3 webs + rapid 5-lane fang & venom skewer!
          startSilkLoomTrap(0.7, 3);
          e.bossStepIndex = 4;
        } else {
          advancePerch();
          e.bossLullTimer = 0.94;
          e.fireCooldown = 0.3;
          e.bossStepIndex = 0;
        }
      }
    }
    return 'keep';
  },

  onDeath(e, ctx) {
    const world = ctx.world;
    const otherBossAlive = hasOtherLivingBoss(world, e.id);
    world.hitstopTimer = 0.065;
    world.shakeMagnitude = 14;
    world.bossesDefeated += 1;
    world.webSlowZones = [];
    if (!otherBossAlive) {
      clearEnemyBulletsNear(world, WORLD_W * 0.5, WORLD_H * 0.5, 2000);
    } else {
      clearEnemyBulletsNear(world, e.x, e.y, 260);
    }
    spawnExplosionParticles(world, e.x, e.y, '#C084FC', 46);
    spawnBlastRing(world, e.x, e.y, 130, '#E879F9', true);
    spawnFloatingText(world, e.x, e.y - 24, 'MATRIARCH VANQUISHED!', '#34D399', 1.45);

    spawnCanonicalBossSpoils(
      e,
      ctx,
      { dx: -28, dy: 14 },
      { dx: 36, dy: 22 },
      { dx: 0, dy: 56 },
      true
    );

    if (!otherBossAlive) {
      world.bossLootWindowSec = 8.0;
      world.victoryEmittedForBoss = false;
      world.waveBannerText = 'Web-Loom Vault Cleared — Collect Spoils!';
      world.waveBannerTimer = 4.0;
    } else {
      world.waveBannerText = 'One Boss Down — Finish the Remaining Boss!';
      world.waveBannerTimer = 3.2;
    }
    return true;
  },

  drawUnderlay(ctx, e, totalTime) {
    ctx.save();
    // 1. Subtle luminous overhead silk anchor lines suspending Arachne from the cavern ceiling
    ctx.strokeStyle = 'rgba(216, 180, 254, 0.26)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(e.x - 42, e.y - 16);
    ctx.lineTo(e.x - 165, 0);
    ctx.moveTo(e.x + 42, e.y - 16);
    ctx.lineTo(e.x + 165, 0);
    ctx.stroke();

    // 2. Crystal Silk-Trap Loom multi-lane Amethyst Fang Skewer sightlines!
    if (e.telegraphTimer > 0 && e.bossSpecialLanes && e.bossSpecialLanes.length > 0) {
      const totalDur = Math.max(0.45, e.bossSpecialTelegraphMax ?? 0.8);
      const progress = Math.max(0, Math.min(1, 1 - e.telegraphTimer / totalDur));
      const isLocked = progress >= 0.32;
      const flash = isLocked ? 0.5 + 0.5 * Math.sin(totalTime * 28) : 0.25;
      const prowX = e.x;
      const prowY = e.y + 40;
      const laneLen = 920;

      for (const laneAngle of e.bossSpecialLanes) {
        const endX = prowX + Math.cos(laneAngle) * laneLen;
        const endY = prowY + Math.sin(laneAngle) * laneLen;

        // Soft amethyst danger ribbon along each skewer lane
        ctx.strokeStyle = isLocked
          ? `rgba(232, 121, 249, ${(0.22 + progress * 0.24 + flash * 0.14).toFixed(2)})`
          : 'rgba(192, 132, 252, 0.18)';
        ctx.lineWidth = isLocked ? 16 : 10;
        ctx.beginPath();
        ctx.moveTo(prowX, prowY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        // Crisp glowing silk laser core thread
        ctx.strokeStyle = isLocked
          ? `rgba(254, 240, 138, ${(0.72 + flash * 0.26).toFixed(2)})`
          : 'rgba(245, 208, 254, 0.65)';
        ctx.lineWidth = isLocked ? 2.6 : 1.6;
        ctx.setLineDash(isLocked ? [14, 6] : [8, 8]);
        ctx.lineDashOffset = -totalTime * (isLocked ? 180 : 90);
        ctx.beginPath();
        ctx.moveTo(prowX, prowY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.5);
    const hit = computeHitJolt(e);
    const breath = Math.sin(totalTime * (3.4 + (e.phase - 1) * 1.4)) * 0.032;
    const isCharging = e.telegraphTimer > 0;
    const shudder =
      (e.phaseShiftTimer ?? 0) > 0
        ? Math.sin(totalTime * 55) * 4.5
        : isCharging
          ? Math.sin(totalTime * 42) * 2.2
          : 0;

    ctx.rotate(e.angle - Math.PI / 2 + Math.sin(totalTime * 2.4) * 0.03);
    ctx.translate(hit.jitterX + shudder, rec.kickY);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + breath),
      spawnS * rec.scaleY * hit.scaleY * (1 - breath * 0.65)
    );

    const drawW = 248;
    const drawH = drawW * aspect;
    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;

    if (e.phase >= 2) {
      const pulse = 0.24 + Math.sin(totalTime * (e.phase === 3 ? 11 : 6)) * 0.1;
      const glowGrad = ctx.createRadialGradient(0, 4, 24, 0, 4, 134);
      glowGrad.addColorStop(
        0,
        e.phase === 3 ? `rgba(232, 121, 249, ${pulse})` : `rgba(168, 85, 247, ${pulse})`
      );
      glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, 4, 134, 0, Math.PI * 2);
      ctx.fill();
    }

    // Painted T1 & T2 Arachne sprites already include full 8-leg silhouettes — avoid double-limb overlay
    const frameIdx =
      (e.recoilTimer ?? 0) > 0 || (e.phaseShiftTimer ?? 0) > 0
        ? 2
        : isCharging
          ? 1
          : Math.sin(totalTime * (3.2 + (e.phase - 1) * 1.1)) > 0
            ? 0
            : 1;
    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      ox,
      oy,
      drawW,
      drawH,
      e.hitFlash,
      true,
      Boolean(e.isTier2),
      frameIdx
    );

    // Amethyst spinneret loom-glint while charging Crystal Silk-Trap!
    if (isCharging) {
      const chargeProg = Math.max(
        0,
        Math.min(1, 1 - e.telegraphTimer / Math.max(0.45, e.bossSpecialTelegraphMax ?? 0.8))
      );
      const r = 10 + chargeProg * 20;
      const muzzleY = oy + drawH * 0.86;
      const g = ctx.createRadialGradient(0, muzzleY, 2, 0, muzzleY, r * 1.5);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.45, 'rgba(245, 208, 254, 0.92)');
      g.addColorStop(1, 'rgba(192, 132, 252, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, muzzleY, r * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.86, rec.flashFrac, '#E879F9', 16);
    }

    drawBossPhaseDamageOverlay(ctx, e, drawW, drawH, totalTime, 'cavern');
  },

  drawProceduralFallback(ctx, _e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#581C87';
    ctx.strokeStyle = '#E879F9';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 64, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },
};
