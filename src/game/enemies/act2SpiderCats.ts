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
  initStandardEdgeSpawn,
  spawnCanonicalBossSpoils,
  tryClaimMobTelegraphWindow,
} from './shared';
import { BOSS_ESCORT_RESPAWN_SEC } from './types';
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
          e.dashChainLeft = e.isMiniboss ? 1 : 0;
          e.vx *= 0.25;
          e.vy *= 0.25;
        }
      }
    } else if (e.dashState === 'telegraph') {
      e.vx *= 0.84;
      e.vy *= 0.84;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.telegraphTimer = Math.max(0, e.dashTimer);
      // Track player slightly during first half of telegraph, then lock lane cleanly
      if (e.dashTimer > 0.21) {
        e.telegraphAngle = angleToPlayer;
      }
      e.angle = e.telegraphAngle;

      if (e.dashTimer <= 0) {
        e.dashState = 'lunge';
        e.dashTimer = e.isMiniboss ? 0.68 : 0.64;
        const lungeSpeed = e.isMiniboss ? 595 : e.isElite ? 545 : 505;
        e.dashVx = Math.cos(e.telegraphAngle) * lungeSpeed;
        e.dashVy = Math.sin(e.telegraphAngle) * lungeSpeed;
        e.vx = e.dashVx;
        e.vy = e.dashVy;
        e.fireCooldown = 0.14;
        spawnExplosionParticles(ctx.world, e.x, e.y, '#C084FC', 8);
      }
    } else if (e.dashState === 'lunge') {
      e.vx = e.dashVx ?? 0;
      e.vy = e.dashVy ?? 0;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.angle = e.telegraphAngle;

      // Miniboss & Elites shed venomous droplets along the lunge trail
      if (e.isMiniboss || e.isElite) {
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0) {
          e.fireCooldown = e.isMiniboss ? 0.13 : 0.22;
          const atk = getScaledEnemyAttack('spider_venom', e.level, e.isElite || Boolean(e.isMiniboss));
          const backAngle = e.telegraphAngle + Math.PI + (Math.random() - 0.5) * 0.7;
          spawnEnemyBullet(
            ctx.world,
            e.x,
            e.y,
            backAngle,
            105,
            ENEMY_BULLET_RADII.venom_orb,
            'venom_orb',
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
    const drawW = e.isMiniboss ? 124 : e.isElite ? 92 : 76;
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

    // 4 pairs of articulated skittering chitinous spider legs beneath carapace
    drawSpiderLegs(ctx, e, totalTime, {
      pairs: 4,
      bodyRx: drawW * 0.24,
      legLen: drawW * 0.34,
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
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);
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
 * NOTE: The generated spider_weaver sprite faces UP in raw pixels, so we rotate by `Math.PI`!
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
        const spd = (e.isMiniboss ? 170 : 148) + e.level * 6;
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
          const lead = computeLeadAngle(e, ctx.world, spd + 45, 0.6);
          for (const off of [-0.14, 0, 0.14]) {
            spawnEnemyBullet(
              ctx.world,
              e.x,
              e.y,
              lead + off,
              spd + 45,
              ENEMY_BULLET_RADII.venom_orb,
              'venom_orb',
              atk
            );
          }
        } else {
          // 3-shot luminous crystal-web fan (5-shot for Elites)
          const count = e.isElite ? 5 : 3;
          const span = e.isElite ? 0.72 : 0.44;
          for (let k = 0; k < count; k += 1) {
            const off = (k / (count - 1) - 0.5) * span;
            spawnEnemyBullet(
              ctx.world,
              e.x,
              e.y + 10,
              angleToPlayer + off,
              spd,
              ENEMY_BULLET_RADII.silk_bolus,
              'silk_bolus',
              atk
            );
          }
        }

        // Sticky Silk Web Slow Zone: Weavers knit lingering cobweb patches near Barnaby's flight lane
        e.hookCycleCount = (e.hookCycleCount ?? 0) + 1;
        const shouldWeaveStickyZone =
          e.isMiniboss || e.isElite || e.hookCycleCount % 2 === 0;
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
            radius: e.isMiniboss ? 94 : e.isElite ? 82 : 74,
            age: 0,
            telegraphSec: 0.42,
            duration: e.isMiniboss ? 6.5 : 5.5,
            slowMult: 0.38,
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
    // Raw spider_weaver art faces UP (-Y) -> rotate +Math.PI/2 from angle (180° flip vs south-facing sprites)
    ctx.rotate(e.angle + Math.PI / 2 + Math.sin(totalTime * 3.8 + e.id) * 0.04);
    ctx.translate(hit.jitterX, -rec.kickY);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + pulse),
      spawnS * rec.scaleY * hit.scaleY * (1 - pulse * 0.7)
    );

    // 3 pairs of articulated violet weaver legs (invertedForward = true because raw sprite faces UP)
    drawSpiderLegs(ctx, e, totalTime, {
      pairs: 3,
      bodyRx: drawW * 0.25,
      legLen: drawW * 0.34,
      strokeHex: '#6B21A8',
      highlightHex: '#F0ABFC',
      speedMult: 0.9,
      invertedForward: true,
    });

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    if (rec.flashFrac > 0.15) {
      ctx.save();
      ctx.translate(0, oy + drawH * 0.1);
      ctx.scale(1, -1);
      drawMuzzleFlash(ctx, 0, 0, rec.flashFrac, '#C084FC', e.isMiniboss ? 14 : 10);
      ctx.restore();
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
 * Gloom-Fang Ambusher: Agile cavern stalker with violet crystal laser lock & lance bolts.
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
  getInitialFireCooldown: () => 1.25 + Math.random() * 0.85,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 84 + Math.random() * 84),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    if (e.telegraphTimer > 0) {
      e.vx *= 0.85;
      e.vy *= 0.85;
    } else {
      const dx = e.targetX - e.x;
      const dy = e.targetY - e.y;
      const cap = e.isMiniboss ? 185 : 135;
      e.vx = Math.max(-cap, Math.min(cap, dx * 2.4));
      e.vy = Math.max(-cap, Math.min(cap, dy * 2.4));
    }
    e.x =
      isFlanker && e.stateTimer <= 0.7
        ? e.x + e.vx * dt
        : Math.max(54, Math.min(WORLD_W - 54, e.x + e.vx * dt));
    e.y = isFlanker
      ? Math.max(46, Math.min(WORLD_H - 64, e.y + e.vy * dt))
      : Math.min(WORLD_H * 0.45, e.y + e.vy * dt);
    e.angle = e.telegraphTimer > 0 ? e.telegraphAngle : angleToPlayer;

    if (canFire && e.y > 30 && e.x > 28 && e.x < WORLD_W - 28 && e.y < WORLD_H - 28) {
      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0.5 && e.telegraphTimer === 0) {
        e.telegraphTimer = 0.5;
        e.telegraphAngle = angleToPlayer;
      }
      if (e.telegraphTimer > 0) {
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
        if (e.isMiniboss && e.telegraphTimer > 0.22) {
          e.telegraphAngle = computeLeadAngle(e, ctx.world, 475 + e.level * 12, 0.48);
        }
      }
      if (e.fireCooldown <= 0) {
        e.fireCooldown = e.isMiniboss
          ? Math.max(1.25, 1.65 - e.level * 0.05)
          : Math.max(2.05, 2.9 - ctx.world.wave * 0.07);
        const base = e.telegraphAngle;
        e.telegraphTimer = 0;
        const spd = 475 + e.level * 12;
        const atk = getScaledEnemyAttack('spider_fang', e.level, e.isElite || Boolean(e.isMiniboss));
        if (e.isMiniboss) {
          for (const off of [-0.24, -0.12, 0, 0.12, 0.24]) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base) * 22,
              e.y + Math.sin(base) * 22,
              base + off,
              off === 0 ? spd * 1.1 : spd,
              ENEMY_BULLET_RADII.crystal_fang,
              'crystal_fang',
              atk
            );
          }
        } else if (e.isElite) {
          for (const off of [-0.08, 0.08]) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base) * 20,
              e.y + Math.sin(base) * 20,
              base + off,
              spd,
              ENEMY_BULLET_RADII.crystal_fang,
              'crystal_fang',
              atk
            );
          }
        } else {
          spawnEnemyBullet(
            ctx.world,
            e.x + Math.cos(base) * 20,
            e.y + Math.sin(base) * 20,
            base,
            spd,
            ENEMY_BULLET_RADII.crystal_fang,
            'crystal_fang',
            atk
          );
        }
        e.targetX = 120 + Math.random() * (WORLD_W - 240);
        e.targetY = 74 + Math.random() * 145;
      }
    }
    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawUnderlay(ctx, e, _totalTime, projectileOutlines) {
    if (e.telegraphTimer <= 0) return;
    ctx.save();
    ctx.strokeStyle = projectileOutlines
      ? `rgba(232, 121, 249, ${0.5 + (1 - e.telegraphTimer / 0.5) * 0.45})`
      : `rgba(192, 132, 252, ${0.38 + (1 - e.telegraphTimer / 0.5) * 0.55})`;
    ctx.lineWidth = e.isMiniboss ? 2.6 : 2.0;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(
      e.x + Math.cos(e.telegraphAngle) * 760,
      e.y + Math.sin(e.telegraphAngle) * 760
    );
    ctx.stroke();
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawH = e.isMiniboss ? 142 : e.isElite ? 110 : 92;
    const drawW = drawH / aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 7);
    const hit = computeHitJolt(e);
    const aiming = e.telegraphTimer > 0;
    const crouch = aiming ? Math.min(1, 1 - e.telegraphTimer / 0.85) : 0;

    ctx.rotate(e.angle - Math.PI / 2 + (aiming ? 0 : Math.sin(totalTime * 6 + e.id) * 0.035));
    ctx.translate(hit.jitterX, rec.kickY - crouch * 4);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + crouch * 0.11),
      spawnS * rec.scaleY * hit.scaleY * (1 - crouch * 0.12)
    );

    // 3 pairs of stalking venom-fang legs crouching low while charging
    drawSpiderLegs(ctx, e, totalTime, {
      pairs: 3,
      bodyRx: drawW * 0.24,
      legLen: drawW * 0.34,
      strokeHex: '#581C87',
      highlightHex: '#E879F9',
      speedMult: 0.95,
      telegraphCrouch: aiming,
    });

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    // Glowing violet venom mandible flare during telegraph charge
    if (aiming) {
      const r = 4.5 + crouch * 5.5;
      ctx.fillStyle = 'rgba(232, 121, 249, 0.85)';
      ctx.beginPath();
      ctx.arc(-5, oy + drawH * 0.84, r * 0.65, 0, Math.PI * 2);
      ctx.arc(5, oy + drawH * 0.84, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, oy + drawH * 0.86, r * 0.42, 0, Math.PI * 2);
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

export const bossArachneHandler: EnemyArchetypeHandler = {
  kind: 'boss_arachne',
  isBoss: true,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: () => 68,
  getScoreValue: () => 3400,
  getBaseDropChance: () => ENEMY_DROP_RATES.boss_primary,
  getInitialFireCooldown: () => 1.5,

  initSpawn() {
    return {
      x: WORLD_W * 0.5,
      y: -96,
      vx: 0,
      vy: 64,
      targetX: WORLD_W * 0.5,
      targetY: 150,
    };
  },

  update(e, ctx, dt) {
    const world = ctx.world;
    const hpRatio = e.hp / e.maxHp;
    const nextPhase: 1 | 2 | 3 = hpRatio <= 0.34 ? 3 : hpRatio <= 0.67 ? 2 : 1;

    if (nextPhase !== e.phase) {
      e.phase = nextPhase;
      soundEngine.playBossHorn();
      world.shakeMagnitude = 10;
      spawnFloatingText(world, e.x, e.y + 72, `Brood Phase ${e.phase}!`, '#C084FC', 1.3);
      clearEnemyBulletsNear(world, world.player.x, world.player.y, 185);
      if (e.phase === 2) {
        ctx.spawnEnemy('spider_skitter', false, 'left');
        ctx.spawnEnemy('spider_skitter', false, 'right');
        e.escortRespawnTimer = BOSS_ESCORT_RESPAWN_SEC;
      }
    }

    // Timer-based Skitter-Cat hatchling respawns once previous hatchlings are cleared
    if (e.phase >= 2) {
      const activeBrood = countLivingBossEscorts(world, e.id);
      if (activeBrood === 0) {
        e.escortRespawnTimer = (e.escortRespawnTimer ?? BOSS_ESCORT_RESPAWN_SEC) - dt;
        if (e.escortRespawnTimer <= 0) {
          ctx.spawnEnemy('spider_skitter', false, 'left');
          ctx.spawnEnemy('spider_skitter', false, 'right');
          e.escortRespawnTimer = BOSS_ESCORT_RESPAWN_SEC;
          spawnFloatingText(world, e.x, e.y + 64, 'HATCHLINGS EMERGING!', '#E879F9', 1.1);
        }
      } else {
        e.escortRespawnTimer = BOSS_ESCORT_RESPAWN_SEC;
      }
    }

    // Figure-eight cavern loom glide across the upper cavern vault
    const desiredX = WORLD_W * 0.5 + Math.sin(e.stateTimer * 0.64) * 330;
    const desiredY = 152 + Math.sin(e.stateTimer * 1.28) * 32;
    const prevX = e.x;
    const prevY = e.y;
    e.x += (desiredX - e.x) * Math.min(1, 2.2 * dt);
    e.y += (desiredY - e.y) * Math.min(1, 2.2 * dt);
    e.vx = (e.x - prevX) / Math.max(0.001, dt);
    e.vy = (e.y - prevY) / Math.max(0.001, dt);
    e.angle = Math.PI / 2 + Math.cos(e.stateTimer * 0.64) * 0.1;

    if (e.y < 60) return 'keep';

    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0) {
      const spreadAtk = getScaledEnemyAttack('spider_web', e.level);
      const heavyAtk = getScaledEnemyAttack('arachne_heavy', e.level);
      const prowX = e.x;
      const prowY = e.y + 38;
      const aimed = Math.atan2(world.player.y - prowY, world.player.x - prowX);

      if (e.phase === 1) {
        // Sweeping crystal-web curtain alternating with 3-fang amethyst lance volley
        e.fireCooldown = 0.84;
        e.spiralAngle += 1;
        if (Math.floor(e.spiralAngle) % 2 === 0) {
          const count = 7;
          for (let k = 0; k < count; k += 1) {
            const off = (k / (count - 1) - 0.5) * 1.25;
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              185,
              ENEMY_BULLET_RADII.silk_bolus,
              'silk_bolus',
              spreadAtk
            );
          }
        } else {
          for (const off of [-0.18, 0, 0.18]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              285,
              ENEMY_BULLET_RADII.crystal_fang,
              'crystal_fang',
              heavyAtk
            );
          }
        }
      } else if (e.phase === 2) {
        // Rotating 8-spoke silk loom ring + lead-aimed crystal fangs
        e.fireCooldown = 0.72;
        e.spiralAngle += 0.3;
        for (let s = 0; s < 8; s += 1) {
          const a = e.spiralAngle + (s / 8) * Math.PI * 2;
          spawnEnemyBullet(
            world,
            e.x,
            e.y + 10,
            a,
            174,
            ENEMY_BULLET_RADII.silk_bolus,
            'silk_bolus',
            spreadAtk
          );
        }
        const leadDist = Math.hypot(world.player.x - prowX, world.player.y - prowY);
        const leadTime = Math.min(0.6, leadDist / 300);
        const leadAim = Math.atan2(
          world.player.y + world.player.vy * leadTime * 0.55 - prowY,
          world.player.x + world.player.vx * leadTime * 0.55 - prowX
        );
        spawnEnemyBullet(
          world,
          prowX,
          prowY,
          aimed,
          295,
          ENEMY_BULLET_RADII.crystal_fang,
          'crystal_fang',
          heavyAtk
        );
        spawnEnemyBullet(
          world,
          prowX,
          prowY,
          leadAim,
          255,
          ENEMY_BULLET_RADII.venom_orb,
          'venom_orb',
          heavyAtk
        );
      } else {
        // Phase 3: Double-helix web spiral + relentless venom/crystal prow bursts
        e.fireCooldown = 0.62;
        e.spiralAngle += 0.36;
        const spokes = 10;
        for (let s = 0; s < spokes; s += 1) {
          const a =
            (s % 2 === 0 ? e.spiralAngle : -e.spiralAngle) + (s / spokes) * Math.PI * 2;
          const isFang = s % 2 === 0;
          const style: EnemyBulletStyle = isFang ? 'crystal_fang' : 'silk_bolus';
          spawnEnemyBullet(
            world,
            e.x,
            e.y + 12,
            a,
            isFang ? 245 : 178,
            ENEMY_BULLET_RADII[style],
            style,
            isFang ? heavyAtk : spreadAtk
          );
        }
        for (const off of [-0.15, 0, 0.15]) {
          spawnEnemyBullet(
            world,
            prowX,
            prowY,
            aimed + off,
            285,
            ENEMY_BULLET_RADII.venom_orb,
            'venom_orb',
            heavyAtk
          );
        }
      }
    }
    return 'keep';
  },

  onDeath(e, ctx) {
    const world = ctx.world;
    world.hitstopTimer = 0.065;
    world.shakeMagnitude = 14;
    world.bossesDefeated += 1;
    clearEnemyBulletsNear(world, WORLD_W * 0.5, WORLD_H * 0.5, 2000);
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

    world.bossLootWindowSec = 8.0;
    world.victoryEmittedForBoss = false;
    world.waveBannerText = 'Web-Loom Vault Cleared — Collect Spoils!';
    world.waveBannerTimer = 4.0;
    return true;
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.5);
    const hit = computeHitJolt(e);
    const breath = Math.sin(totalTime * (3.4 + (e.phase - 1) * 1.4)) * 0.032;
    const shudder =
      (e.phaseShiftTimer ?? 0) > 0 ? Math.sin(totalTime * 55) * 4.5 : 0;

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

    // 4 pairs of colossal articulated broodmother spider legs beneath thorax
    drawSpiderLegs(ctx, e, totalTime, {
      pairs: 4,
      bodyRx: 46,
      legLen: 68,
      strokeHex: '#581C87',
      highlightHex: e.phase === 3 ? '#F5D0FE' : '#E879F9',
      speedMult: 0.85 + (e.phase - 1) * 0.35,
    });

    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, true);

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
