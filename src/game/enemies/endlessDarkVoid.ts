import { soundEngine } from '../audio';
import { getScaledEnemyAttack } from '../defenseCompiler';
import {
  clearEnemyBulletsNear,
  ENEMY_BULLET_RADII,
  EnemyKind,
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
} from '../unitAnimations';
import {
  computeLeadAngle,
  countLivingBossEscorts,
  drawUnitSpriteWithFlash,
  handleMinibossDeathIfApplicable,
  hasOtherLivingBoss,
  initStandardEdgeSpawn,
  spawnCanonicalBossSpoils,
  tryClaimMobTelegraphWindow,
} from './shared';
import type { EnemyArchetypeHandler } from './types';

// ==================== THE ENDLESS DARK: VOID CAT ARMADA ====================

/**
 * Void-Walker Sphynx: Agile obsidian-silver flanker that tears open a crisp pale-silver
 * astrolabe destination ring (strictly >= 150px from Barnaby, zero telefrags), phase-slips
 * across the flank, and snaps a crescent fan of Void Shards.
 * Miniboss (Phase-Stalker Sphynx) chains 2 phase-slips and bursts a 6-point star on departure!
 */
export const voidSphynxHandler: EnemyArchetypeHandler = {
  kind: 'void_sphynx',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 34 : isElite ? 25 : 20),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 2100 : isElite ? 540 : 215),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.void_sphynx,
  getInitialFireCooldown: () => 0.95 + Math.random() * 0.65,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 114 + Math.random() * 124),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    const p = ctx.world.player;
    if (!e.dashState) {
      e.dashState = 'approach';
      e.dashTimer = 1.1 + Math.random() * 0.6;
      e.dashChainLeft = 0;
    }

    e.sparkleTimer = (e.sparkleTimer ?? 0) - dt;
    if (e.sparkleTimer <= 0 && e.y > 16) {
      e.sparkleTimer = e.dashState === 'telegraph' ? 0.05 : 0.16;
      spawnParticle(
        ctx.world,
        e.x + (Math.random() - 0.5) * 20,
        e.y + (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 26,
        -18 - Math.random() * 20,
        e.isMiniboss ? 3.0 : 2.1,
        0.34,
        e.dashState === 'telegraph' ? '#FDE68A' : '#A78BFA',
        0.92,
        'spark'
      );
    }

    const pickSafePhaseDestination = () => {
      const side = Math.random() < 0.5 ? 1 : -1;
      const flankAngle =
        Math.atan2(e.y - p.y, e.x - p.x) + side * (0.9 + Math.random() * 0.7);
      const desiredDist = e.isMiniboss
        ? 220 + Math.random() * 65
        : 235 + Math.random() * 80;
      let tx = Math.max(
        68,
        Math.min(WORLD_W - 68, p.x + Math.cos(flankAngle) * desiredDist)
      );
      let ty = Math.max(
        68,
        Math.min(WORLD_H - 96, p.y + Math.sin(flankAngle) * desiredDist)
      );
      // Hard safety floor: strictly >= 150px from Barnaby (zero telefrags)
      const dToPlayer = Math.hypot(tx - p.x, ty - p.y) || 1;
      if (dToPlayer < 155) {
        const pushAngle = Math.atan2(ty - p.y, tx - p.x);
        tx = Math.max(68, Math.min(WORLD_W - 68, p.x + Math.cos(pushAngle) * 170));
        ty = Math.max(68, Math.min(WORLD_H - 96, p.y + Math.sin(pushAngle) * 170));
      }
      e.blinkTargetX = tx;
      e.blinkTargetY = ty;
    };

    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;

    if (e.dashState === 'approach') {
      const perpX = -dy / dist;
      const perpY = dx / dist;
      const weave = Math.sin(e.stateTimer * 5.8 + e.id) * 105 * e.orbitDir;
      const chaseSpeed = e.isMiniboss ? 210 : 155;
      const radialPush = dist < 190 ? -chaseSpeed * 0.5 : chaseSpeed;
      const desiredVx = (dx / dist) * radialPush + perpX * weave;
      const desiredVy = (dy / dist) * radialPush + perpY * weave;
      e.vx += (desiredVx - e.vx) * Math.min(1, 5.5 * dt);
      e.vy += (desiredVy - e.vy) * Math.min(1, 5.5 * dt);
      e.angle = angleToPlayer;
      e.dashTimer = (e.dashTimer ?? 1) - dt;

      if (canFire && e.y > 42 && e.x > 42 && e.x < WORLD_W - 42 && e.dashTimer <= 0) {
        if (!tryClaimMobTelegraphWindow(ctx.world, e, 0.34)) {
          e.dashTimer = 0.28 + Math.random() * 0.2;
        } else {
          e.dashState = 'telegraph';
          e.dashTimer = e.isMiniboss ? 0.48 : 0.55;
          e.telegraphTimer = e.dashTimer;
          e.dashChainLeft = e.isMiniboss ? 1 : 0;
          pickSafePhaseDestination();
          e.telegraphAngle = Math.atan2(
            (e.blinkTargetY ?? e.y) - e.y,
            (e.blinkTargetX ?? e.x) - e.x
          );
          e.vx *= 0.2;
          e.vy *= 0.2;
        }
      }
    } else if (e.dashState === 'telegraph') {
      e.vx *= 0.84;
      e.vy *= 0.84;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.telegraphTimer = Math.max(0, e.dashTimer);
      e.angle = angleToPlayer;

      if (e.dashTimer <= 0) {
        const oldX = e.x;
        const oldY = e.y;
        const atk = getScaledEnemyAttack(
          'void_shard',
          e.level,
          e.isElite || Boolean(e.isMiniboss)
        );

        // Departure pulse (Miniboss sheds a 6-star eclipse burst; Elites shed 4 stars)
        if (e.isMiniboss || e.isElite) {
          const spokes = e.isMiniboss ? 6 : 4;
          for (let k = 0; k < spokes; k += 1) {
            const a = Math.PI * 0.25 + (k / spokes) * Math.PI * 2;
            spawnEnemyBullet(
              ctx.world,
              oldX,
              oldY,
              a,
              e.isMiniboss ? 215 : 195,
              ENEMY_BULLET_RADII.void_star,
              'void_star',
              atk,
              3.5
            );
          }
        }
        spawnBlastRing(ctx.world, oldX, oldY, e.isMiniboss ? 52 : 36, '#A78BFA', false);
        spawnExplosionParticles(ctx.world, oldX, oldY, '#C4B5FD', 8);

        // Execute safe Phase-Slip
        let destX = e.blinkTargetX ?? e.x;
        let destY = e.blinkTargetY ?? e.y;
        const arrivalDist = Math.hypot(destX - p.x, destY - p.y) || 1;
        if (arrivalDist < 150) {
          const away = Math.atan2(destY - p.y, destX - p.x);
          destX = Math.max(62, Math.min(WORLD_W - 62, p.x + Math.cos(away) * 162));
          destY = Math.max(62, Math.min(WORLD_H - 86, p.y + Math.sin(away) * 162));
        }
        e.x = destX;
        e.y = destY;
        e.recoilTimer = 0.16;
        soundEngine.playVoidBlink();
        spawnBlastRing(ctx.world, e.x, e.y, e.isMiniboss ? 46 : 32, '#FDE68A', false);
        spawnExplosionParticles(ctx.world, e.x, e.y, '#FDE68A', 8);

        // Arrival 3-bolt crescent fan (5-bolt on Elite/Miniboss)
        const arrivalAim = e.isMiniboss
          ? computeLeadAngle(e, ctx.world, 255, 0.5)
          : Math.atan2(p.y - e.y, p.x - e.x);
        const offsets = e.isMiniboss
          ? [-0.34, -0.17, 0, 0.17, 0.34]
          : e.isElite
            ? [-0.26, -0.13, 0, 0.13, 0.26]
            : [-0.18, 0, 0.18];
        for (const off of offsets) {
          spawnEnemyBullet(
            ctx.world,
            e.x,
            e.y,
            arrivalAim + off,
            e.isMiniboss ? 262 : 240,
            ENEMY_BULLET_RADII.void_shard,
            'void_shard',
            atk,
            4.0
          );
        }

        if ((e.dashChainLeft ?? 0) > 0) {
          e.dashChainLeft = (e.dashChainLeft ?? 1) - 1;
          e.dashState = 'telegraph';
          e.dashTimer = 0.42;
          e.telegraphTimer = 0.42;
          pickSafePhaseDestination();
          e.telegraphAngle = Math.atan2(
            (e.blinkTargetY ?? e.y) - e.y,
            (e.blinkTargetX ?? e.x) - e.x
          );
        } else {
          e.dashState = 'dodge';
          e.dashTimer = 0.46;
          const side = Math.random() < 0.5 ? 1 : -1;
          const perpAngle = arrivalAim + side * Math.PI * 0.54;
          const dodgeSpd = e.isMiniboss ? 295 : 230;
          e.dashVx = Math.cos(perpAngle) * dodgeSpd;
          e.dashVy = Math.sin(perpAngle) * dodgeSpd;
          e.orbitDir = side;
        }
      }
    } else {
      e.vx = (e.dashVx ?? 0) * Math.max(0.2, (e.dashTimer ?? 0) / 0.46);
      e.vy = (e.dashVy ?? 0) * Math.max(0.2, (e.dashTimer ?? 0) / 0.46);
      e.angle = angleToPlayer;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      if (e.dashTimer <= 0) {
        e.dashState = 'approach';
        e.dashTimer = e.isMiniboss ? 0.78 : 1.35 + Math.random() * 0.55;
      }
    }

    e.x =
      isFlanker && e.stateTimer <= 0.65
        ? e.x + e.vx * dt
        : Math.max(36, Math.min(WORLD_W - 36, e.x + e.vx * dt));
    e.y =
      isFlanker && e.stateTimer <= 0.65
        ? e.y + e.vy * dt
        : Math.max(36, Math.min(WORLD_H - 42, e.y + e.vy * dt));
    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawUnderlay(ctx, e, totalTime) {
    ctx.save();
    const auraR = e.radius + 10 + Math.sin(totalTime * 9 + e.id) * 2.5;
    const auraGrad = ctx.createRadialGradient(e.x, e.y, 4, e.x, e.y, auraR);
    auraGrad.addColorStop(0, 'rgba(139, 92, 246, 0.28)');
    auraGrad.addColorStop(1, 'rgba(30, 27, 75, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(e.x, e.y, auraR, 0, Math.PI * 2);
    ctx.fill();

    if (
      e.dashState === 'telegraph' &&
      e.telegraphTimer > 0 &&
      e.blinkTargetX !== undefined &&
      e.blinkTargetY !== undefined
    ) {
      const maxT = e.isMiniboss ? 0.48 : 0.55;
      const prog = 1 - Math.min(1, e.telegraphTimer / maxT);
      const tx = e.blinkTargetX;
      const ty = e.blinkTargetY;

      // Pale-silver astrolabe phase tether
      ctx.strokeStyle = `rgba(226, 232, 240, ${(0.35 + prog * 0.55).toFixed(2)})`;
      ctx.lineWidth = e.isMiniboss ? 2.6 : 1.9;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      // Contracting lunar destination ring
      const sigilR = Math.max(12, (e.radius + 18) * (1.28 - prog * 0.48));
      ctx.fillStyle = `rgba(91, 33, 182, ${(0.12 + prog * 0.22).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(tx, ty, sigilR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(253, 230, 138, ${(0.55 + prog * 0.42).toFixed(2)})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(tx, ty, sigilR, 0, Math.PI * 2);
      ctx.stroke();

      // Crescent ticks inside ring
      ctx.strokeStyle = `rgba(226, 232, 240, ${(0.5 + prog * 0.45).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(tx, ty, sigilR * 0.55, totalTime * 3, totalTime * 3 + Math.PI * 1.2);
      ctx.stroke();
    }
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawW = e.isMiniboss ? 128 : e.isElite ? 96 : 80;
    const drawH = drawW * aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 4.5);
    const hit = computeHitJolt(e);
    const isBlinking = e.dashState === 'telegraph';
    const wobble = isBlinking
      ? Math.sin(totalTime * 38) * 0.05
      : Math.sin(totalTime * 11 + e.id) * 0.055;
    const squishX = isBlinking ? 0.72 : 1;
    const squishY = isBlinking ? 1.2 : 1;

    ctx.rotate(e.angle - Math.PI / 2 + wobble);
    ctx.translate(hit.jitterX, rec.kickY);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * squishX,
      spawnS * rec.scaleY * hit.scaleY * squishY
    );

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    if (isBlinking) {
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.82)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, drawW * 0.34, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.86, rec.flashFrac, '#C084FC', e.isMiniboss ? 13 : 9);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.2 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#3B0764';
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(-14, -12);
    ctx.lineTo(0, -6);
    ctx.lineTo(14, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  },
};

/**
 * Abyssal Maine Coon: Heavy armored void anchor carrying a tarnished brass collar & gravity core.
 * Fires slow splitting Void Orbs that detonate into 6-way Void Star rings, and manifests a gentle
 * Void Gravity Well beneath Barnaby on Elites/Miniboss or when crowded closely.
 */
export const voidMaineCoonHandler: EnemyArchetypeHandler = {
  kind: 'void_maine_coon',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 42 : isElite ? 32 : 26),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 2300 : isElite ? 620 : 300),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.void_maine_coon,
  getInitialFireCooldown: () => 1.35 + Math.random() * 0.75,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 124 + Math.random() * 106),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    const dy = e.targetY - e.y;
    const charging = e.telegraphTimer > 0;

    e.sparkleTimer = (e.sparkleTimer ?? 0) - dt;
    if (e.sparkleTimer <= 0 && e.y > 16) {
      e.sparkleTimer = charging ? 0.06 : 0.17;
      const a = Math.random() * Math.PI * 2;
      spawnParticle(
        ctx.world,
        e.x + Math.cos(a) * e.radius * 0.75,
        e.y + Math.sin(a) * e.radius * 0.75,
        -Math.cos(a) * 26,
        -Math.sin(a) * 26,
        2.3,
        0.34,
        Math.random() < 0.5 ? '#FDE68A' : '#818CF8',
        0.92
      );
    }

    if (charging) {
      e.vx *= 0.85;
      e.vy *= 0.85;
    } else {
      e.vy = Math.abs(dy) > 4 ? Math.max(-70, Math.min(80, dy * 1.85)) : 0;
      const cruiseSpeed = e.isMiniboss ? 88 : 62;
      if (Math.abs(dy) < 30) {
        e.vx = e.orbitDir * cruiseSpeed;
        if (e.x < 115) e.orbitDir = 1;
        if (e.x > WORLD_W - 115) e.orbitDir = -1;
      } else if (isFlanker) {
        e.vx = Math.max(-85, Math.min(85, (e.targetX - e.x) * 1.7));
      } else {
        e.vx *= 0.92;
      }
    }

    e.x =
      isFlanker && e.stateTimer <= 0.75
        ? e.x + e.vx * dt
        : Math.max(64, Math.min(WORLD_W - 64, e.x + e.vx * dt));
    e.y = Math.max(54, Math.min(WORLD_H * 0.56, e.y + e.vy * dt));
    e.angle = angleToPlayer;

    if (canFire && e.y > 34 && e.x > 30 && e.x < WORLD_W - 30 && e.y < WORLD_H - 36) {
      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0.46 && e.telegraphTimer === 0) {
        e.telegraphTimer = 0.46;
        e.telegraphAngle = angleToPlayer;
        soundEngine.playThermalCharge();
      }
      if (e.telegraphTimer > 0) {
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
      }

      if (e.fireCooldown <= 0) {
        e.telegraphTimer = 0;
        e.fireCooldown = e.isMiniboss
          ? 1.75
          : Math.max(2.15, 2.85 - ctx.world.wave * 0.08);
        e.recoilTimer = 0.18;
        const orbAtk = getScaledEnemyAttack(
          'void_orb',
          e.level,
          e.isElite || Boolean(e.isMiniboss)
        );
        const wellAtk = getScaledEnemyAttack(
          'void_well',
          e.level,
          e.isElite || Boolean(e.isMiniboss)
        );
        const orbSpd = e.isMiniboss ? 168 : 150;
        const splitSpec = {
          style: 'void_star' as EnemyBulletStyle,
          count: e.isMiniboss ? 8 : 6,
          speed: 175,
        };

        if (e.isMiniboss) {
          for (const off of [-0.34, 0, 0.34]) {
            spawnEnemyBullet(
              ctx.world,
              e.x,
              e.y + 14,
              angleToPlayer + off,
              orbSpd,
              ENEMY_BULLET_RADII.void_orb,
              'void_orb',
              orbAtk,
              1.3,
              splitSpec
            );
          }
        } else if (e.isElite) {
          for (const off of [-0.22, 0.22]) {
            spawnEnemyBullet(
              ctx.world,
              e.x,
              e.y + 12,
              angleToPlayer + off,
              orbSpd,
              ENEMY_BULLET_RADII.void_orb,
              'void_orb',
              orbAtk,
              1.35,
              splitSpec
            );
          }
        } else {
          spawnEnemyBullet(
            ctx.world,
            e.x,
            e.y + 12,
            angleToPlayer,
            orbSpd,
            ENEMY_BULLET_RADII.void_orb,
            'void_orb',
            orbAtk,
            1.35,
            splitSpec
          );
        }

        // Drop a gentle under-layer Void Gravity Well if Elite/Miniboss or Barnaby crowds closely
        const p = ctx.world.player;
        const distToPlayer = Math.hypot(p.x - e.x, p.y - e.y);
        e.spiralAngle += 1;
        const shouldDropWell =
          (e.isMiniboss || e.isElite || distToPlayer < 260) &&
          Math.floor(e.spiralAngle) % (e.isMiniboss ? 1 : 2) === 0 &&
          ctx.world.runeSeals.length < 4;

        if (shouldDropWell) {
          const wx = Math.max(96, Math.min(WORLD_W - 96, p.x + p.vx * 0.28));
          const wy = Math.max(200, Math.min(WORLD_H - 80, p.y + p.vy * 0.28));
          ctx.world.runeSeals.push({
            x: wx,
            y: wy,
            radius: e.isMiniboss ? 82 : 68,
            age: 0,
            duration: 1.45,
            damage: wellAtk.damage,
            accuracy: wellAtk.accuracy,
            isVoidWell: true,
            pullStrength: e.isMiniboss ? 108 : 88,
          });
        }
        spawnBlastRing(ctx.world, e.x, e.y, e.isMiniboss ? 74 : 52, '#A78BFA', false);
      }
    }
    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawUnderlay(ctx, e, totalTime) {
    ctx.save();
    const baseR = e.radius + 14 + Math.sin(totalTime * 5 + e.id) * 2.5;
    const g = ctx.createRadialGradient(e.x, e.y, 6, e.x, e.y, baseR);
    g.addColorStop(0, 'rgba(99, 102, 241, 0.28)');
    g.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(e.x, e.y, baseR, 0, Math.PI * 2);
    ctx.fill();

    if (e.telegraphTimer > 0) {
      const prog = 1 - Math.min(1, e.telegraphTimer / 0.46);
      const r = e.radius + 12 + (1 - prog) * 24;
      ctx.strokeStyle = `rgba(253, 230, 138, ${(0.45 + prog * 0.5).toFixed(2)})`;
      ctx.lineWidth = e.isMiniboss ? 2.8 : 2.1;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r, totalTime * 2.4, totalTime * 2.4 + Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = `rgba(167, 139, 250, ${(0.4 + prog * 0.48).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r * 0.82, -totalTime * 2.8, -totalTime * 2.8 + Math.PI * 1.3);
      ctx.stroke();
    }
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawW = e.isMiniboss ? 156 : e.isElite ? 120 : 102;
    const drawH = drawW * aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.5);
    const hit = computeHitJolt(e);
    const charge = e.telegraphTimer > 0 ? Math.min(1, 1 - e.telegraphTimer / 0.46) : 0;
    const swell = Math.sin(totalTime * 4.4 + e.id) * 0.03 + charge * 0.09;

    ctx.rotate(
      Math.max(-0.2, Math.min(0.2, -e.vx * 0.002)) +
        Math.sin(totalTime * 2.8 + e.id) * 0.025
    );
    ctx.translate(hit.jitterX, rec.kickY);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + swell),
      spawnS * rec.scaleY * hit.scaleY * (1 + swell * 0.85)
    );

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.86, rec.flashFrac, '#A78BFA', e.isMiniboss ? 15 : 11);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#312E81';
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },
};

/**
 * Eclipse Tuxedo Duelist: Aristocratic monocle-wearing void sniper firing twin curving
 * sinusoidal Void Lances down locked ivory-violet sightlines.
 * NOTE ORIENTATION: void_tuxedo sprite stands upright facing the viewer (like hell_warlock),
 * so render upright with subtle aristocratic sway — NEVER flip upside down!
 */
export const voidTuxedoHandler: EnemyArchetypeHandler = {
  kind: 'void_tuxedo',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 34 : isElite ? 25 : 21),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 2200 : isElite ? 580 : 275),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.void_tuxedo,
  getInitialFireCooldown: () => 1.2 + Math.random() * 0.8,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 86 + Math.random() * 88),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    if (e.telegraphTimer > 0) {
      e.vx *= 0.84;
      e.vy *= 0.84;
    } else {
      const dx = e.targetX - e.x;
      const dy = e.targetY - e.y;
      const cap = e.isMiniboss ? 185 : 138;
      e.vx = Math.max(-cap, Math.min(cap, dx * 2.3));
      e.vy = Math.max(-cap, Math.min(cap, dy * 2.3));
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
      if (e.fireCooldown <= 0.54 && e.telegraphTimer === 0) {
        e.telegraphTimer = 0.54;
        e.telegraphAngle = angleToPlayer;
      }
      if (e.telegraphTimer > 0) {
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
        if (e.isMiniboss && e.telegraphTimer > 0.22) {
          e.telegraphAngle = computeLeadAngle(e, ctx.world, 340, 0.5);
        }
      }

      if (e.fireCooldown <= 0) {
        e.fireCooldown = e.isMiniboss
          ? 1.55
          : Math.max(2.05, 2.75 - ctx.world.wave * 0.07);
        const base = e.telegraphAngle;
        e.telegraphTimer = 0;
        e.recoilTimer = 0.16;
        const lanceAtk = getScaledEnemyAttack(
          'void_lance',
          e.level,
          e.isElite || Boolean(e.isMiniboss)
        );
        const spd = e.isMiniboss ? 355 : 315;
        const perpX = -Math.sin(base);
        const perpY = Math.cos(base);

        // Twin curving sinusoidal eclipse lances framing Barnaby's corridor
        const pairCount = e.isMiniboss ? 2 : 1;
        for (let b = 0; b < pairCount; b += 1) {
          const lat = 15 + b * 12;
          const fanOff = b === 0 ? 0.08 : 0.22;
          spawnEnemyBullet(
            ctx.world,
            e.x - perpX * lat,
            e.y - perpY * lat,
            base - fanOff,
            spd,
            ENEMY_BULLET_RADII.void_lance,
            'void_lance',
            lanceAtk,
            4.2,
            undefined,
            { amp: 68, freq: 5.2, phase: 0 }
          );
          spawnEnemyBullet(
            ctx.world,
            e.x + perpX * lat,
            e.y + perpY * lat,
            base + fanOff,
            spd,
            ENEMY_BULLET_RADII.void_lance,
            'void_lance',
            lanceAtk,
            4.2,
            undefined,
            { amp: 68, freq: 5.2, phase: Math.PI }
          );
        }

        // Elite & Miniboss thread a high-speed ivory-gold center lance down the middle
        if (e.isElite || e.isMiniboss) {
          spawnEnemyBullet(
            ctx.world,
            e.x + Math.cos(base) * 18,
            e.y + Math.sin(base) * 18,
            base,
            spd * 1.25,
            ENEMY_BULLET_RADII.void_lance,
            'void_lance',
            lanceAtk,
            4.0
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
    const prog = 1 - Math.min(1, e.telegraphTimer / 0.54);
    ctx.save();
    // Dual parallel ivory-violet twin-lance sightlines
    const perpX = -Math.sin(e.telegraphAngle) * 15;
    const perpY = Math.cos(e.telegraphAngle) * 15;
    ctx.strokeStyle = projectileOutlines
      ? `rgba(253, 230, 138, ${(0.5 + prog * 0.45).toFixed(2)})`
      : `rgba(196, 181, 253, ${(0.38 + prog * 0.55).toFixed(2)})`;
    ctx.lineWidth = e.isMiniboss ? 2.4 : 1.7;
    ctx.setLineDash([9, 6]);
    for (const sign of [-1, 1]) {
      const sx = e.x + perpX * sign;
      const sy = e.y + perpY * sign;
      const ang = e.telegraphAngle + sign * 0.08;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang) * 760, sy + Math.sin(ang) * 760);
      ctx.stroke();
    }
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawH = e.isMiniboss ? 150 : e.isElite ? 116 : 98;
    const drawW = drawH / aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.5);
    const hit = computeHitJolt(e);
    const aiming = e.telegraphTimer > 0;
    const sway = Math.sin(totalTime * 3.8 + e.id) * 0.055;
    const bobY = Math.sin(totalTime * 4.8 + e.id) * 3.0;

    // Rendered upright with subtle sway (matching generated portrait-upright art!)
    ctx.rotate(sway);
    ctx.translate(hit.jitterX, bobY + rec.kickY);
    ctx.scale(spawnS * rec.scaleX * hit.scaleX, spawnS * rec.scaleY * hit.scaleY);

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    // Glinting brass monocle flare while locking twin-lance corridor
    if (aiming) {
      const prog = 1 - Math.min(1, e.telegraphTimer / 0.54);
      const flare = 5 + prog * 7 + Math.sin(totalTime * 26) * 1.4;
      const mx = drawW * 0.09;
      const my = oy + drawH * 0.28;
      ctx.save();
      ctx.translate(mx, my);
      ctx.fillStyle = 'rgba(253, 230, 138, 0.9)';
      ctx.beginPath();
      ctx.moveTo(0, -flare);
      ctx.lineTo(flare * 0.24, -flare * 0.24);
      ctx.lineTo(flare, 0);
      ctx.lineTo(flare * 0.24, flare * 0.24);
      ctx.lineTo(0, flare);
      ctx.lineTo(-flare * 0.24, flare * 0.24);
      ctx.lineTo(-flare, 0);
      ctx.lineTo(-flare * 0.24, -flare * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.52, rec.flashFrac, '#FDE68A', e.isMiniboss ? 14 : 10);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E1B4B';
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },
};

// ==================== ENDLESS DARK EVOLVING BOSS: ARCH-BARONESS NYX ====================
// Appears every 10 Endless Dark stages (D-10, D-20, D-30, D-40, D-50) with evolutionTier 1..5:
//   Form I  (D-10): Eclipse crescent volleys, splitting void orbs, Void Sphynx escorts
//   Form II (D-20): + Void Gravity Wells (under-layer gentle pull + telegraphed burst)
//   Form III(D-30): + Twin Astrolabe Sweep Beams (non-player-aimed ignition lanes)
//   Form IV (D-40): + Rift-Step cross-arena relocations + Tier-2 Void-touched escorts
//   Form V  (D-50): Pinnacle 3-phase Eclipse Ascendant synthesis

const NYX_FORM_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'FORM I · ECLIPSE VANGUARD',
  2: 'FORM II · GRAVITY WELL',
  3: 'FORM III · ASTROLABE SOVEREIGN',
  4: 'FORM IV · RIFT-WALKER',
  5: 'FORM V · ECLIPSE ASCENDANT',
};

const NYX_T2_ESCORT_POOL: EnemyKind[] = [
  'tabby_scout',
  'spider_skitter',
  'magma_lynx',
  'hell_imp',
  'hell_gargoyle',
];

export const bossNyxVoidHandler: EnemyArchetypeHandler = {
  kind: 'boss_nyx_void',
  isBoss: true,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: () => 74,
  getScoreValue: () => 6800,
  getBaseDropChance: () => ENEMY_DROP_RATES.boss_primary,
  getInitialFireCooldown: () => 1.35,

  initSpawn() {
    return {
      x: WORLD_W * 0.5,
      y: -102,
      vx: 0,
      vy: 60,
      targetX: WORLD_W * 0.5,
      targetY: 148,
    };
  },

  update(e, ctx, dt) {
    const world = ctx.world;
    const tier = (e.bossEvolutionTier ?? 1) as 1 | 2 | 3 | 4 | 5;
    const hpRatio = e.hp / e.maxHp;
    const nextPhase: 1 | 2 | 3 = hpRatio <= 0.34 ? 3 : hpRatio <= 0.67 ? 2 : 1;

    if ((e.bossSpecialChatterCooldown ?? 0) > 0) {
      e.bossSpecialChatterCooldown = Math.max(
        0,
        (e.bossSpecialChatterCooldown ?? 0) - dt
      );
    }

    if (nextPhase !== e.phase) {
      e.phase = nextPhase;
      e.phaseShiftTimer = 1.05;
      e.hoseTimer = 0;
      e.telegraphTimer = 0;
      e.blinkTargetX = undefined;
      e.blinkTargetY = undefined;
      e.bossStepIndex = 0;
      e.bossLullTimer = 1.2;
      e.fireCooldown = 0.45;
      world.bossBeams = world.bossBeams.filter((b) => b.ownerEnemyId !== e.id);
      soundEngine.playBossHorn();
      world.shakeMagnitude = 12;
      spawnFloatingText(
        world,
        e.x,
        e.y + 76,
        e.phase === 2 ? 'ECLIPSE MERIDIAN!' : `${NYX_FORM_LABELS[tier]}!`,
        '#FDE68A',
        1.36
      );
      clearEnemyBulletsNear(world, world.player.x, world.player.y, 250);
    }

    // Majestic astrolabe hover (anchors calmly while beaming or rift-stepping)
    const isChanneling = (e.hoseTimer ?? 0) > 0 || e.telegraphTimer > 0;
    const cruiseAmp = isChanneling ? 70 : 300;
    const anchorX = e.targetX || WORLD_W * 0.5;
    const desiredX =
      tier >= 4
        ? Math.max(210, Math.min(WORLD_W - 210, anchorX + Math.sin(e.stateTimer * 0.72) * (isChanneling ? 35 : 160)))
        : WORLD_W * 0.5 + Math.sin(e.stateTimer * 0.56) * cruiseAmp;
    const desiredY = 148 + Math.sin(e.stateTimer * 1.05) * (isChanneling ? 8 : 22);
    const prevX = e.x;
    const prevY = e.y;
    e.x += (desiredX - e.x) * Math.min(1, (isChanneling ? 1.0 : 2.1) * dt);
    e.y += (desiredY - e.y) * Math.min(1, 2.1 * dt);
    e.vx = (e.x - prevX) / Math.max(0.001, dt);
    e.vy = (e.y - prevY) / Math.max(0.001, dt);
    e.angle = Math.PI / 2 + Math.max(-0.14, Math.min(0.14, e.vx * 0.0004));

    if (e.y < 60) return 'keep';

    const prowX = e.x;
    const prowY = e.y + 44;
    const aimed = Math.atan2(world.player.y - prowY, world.player.x - prowX);

    // 1. Intentional Celestial Alignment lull (fair DPS & breath window)
    if ((e.bossLullTimer ?? 0) > 0) {
      e.bossLullTimer = Math.max(0, (e.bossLullTimer ?? 0) - dt);
      if (Math.random() < dt * 12) {
        const a = Math.random() * Math.PI * 2;
        spawnParticle(
          world,
          e.x + Math.cos(a) * 62,
          e.y + Math.sin(a) * 44,
          Math.cos(a) * 18,
          -20,
          2.6,
          0.36,
          '#FDE68A',
          0.85,
          'spark'
        );
      }
      return 'keep';
    }

    // 2. Active Telegraph Resolution: either Rift-Step Blink (Form IV+) OR Twin Astrolabe Beams (Form III+)
    if (e.telegraphTimer > 0) {
      e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);

      if (e.blinkTargetX !== undefined && e.blinkTargetY !== undefined) {
        // Rift-Step Relocation windup (Form IV & V)
        if (e.telegraphTimer === 0) {
          const oldX = e.x;
          const oldY = e.y;
          spawnBlastRing(world, oldX, oldY, 96, '#A78BFA', false);
          spawnExplosionParticles(world, oldX, oldY, '#C4B5FD', 18);

          e.x = e.blinkTargetX;
          e.y = e.blinkTargetY;
          e.targetX = e.x;
          e.blinkTargetX = undefined;
          e.blinkTargetY = undefined;
          soundEngine.playVoidBlink();
          world.shakeMagnitude = Math.max(world.shakeMagnitude, 7.5);
          spawnBlastRing(world, e.x, e.y, 108, '#FDE68A', false);

          // Arrival radial crescent burst
          const volleyAtk = getScaledEnemyAttack('nyx_volley', e.level);
          const spokes = tier >= 5 ? 12 : 10;
          const arrAim = Math.atan2(world.player.y - e.y, world.player.x - e.x);
          for (let s = 0; s < spokes; s += 1) {
            const a = arrAim + (s / spokes) * Math.PI * 2;
            spawnEnemyBullet(
              world,
              e.x,
              e.y + 18,
              a,
              215,
              ENEMY_BULLET_RADII.void_shard,
              'void_shard',
              volleyAtk,
              4.6
            );
          }
          e.fireCooldown = 0.62;
        }
        return 'keep';
      }

      // Twin Astrolabe Sweep Beams windup (Form III+)
      if (Math.random() < dt * 26) {
        const a = Math.random() * Math.PI * 2;
        const d = 30 + Math.random() * 44;
        spawnParticle(
          world,
          prowX + Math.cos(a) * d,
          prowY + Math.sin(a) * d,
          -Math.cos(a) * 110,
          -Math.sin(a) * 110,
          2.6,
          0.22,
          '#FDE68A',
          0.95,
          'spark'
        );
      }

      if (e.telegraphTimer === 0) {
        const beamDur = tier >= 5 ? 1.15 : 1.02;
        const beamAtk = getScaledEnemyAttack('nyx_beam', e.level);
        const lanes = e.bossSpecialLanes ?? [Math.PI * 0.34, Math.PI * 0.66];
        const sweepSpan = tier >= 5 ? 0.56 : 0.46;

        // Twin sweeping Astrolabe beams sweep symmetrically inward/outward with a fair center/flank refuge!
        for (let i = 0; i < lanes.length; i += 1) {
          const startA = lanes[i];
          const dir = i === 0 ? 1 : -1;
          world.bossBeams.push({
            ownerEnemyId: e.id,
            style: 'void_astrolabe',
            originOffsetX: i === 0 ? -44 : 44,
            originOffsetY: 36,
            x: e.x + (i === 0 ? -44 : 44),
            y: e.y + 36,
            angle: startA,
            length: 980,
            halfWidth: tier >= 5 ? 21 : 18,
            age: 0,
            duration: beamDur,
            sweepStartAngle: startA,
            sweepEndAngle: startA + dir * sweepSpan,
            damage: beamAtk.damage,
            accuracy: beamAtk.accuracy,
          });
        }

        e.hoseTimer = beamDur;
        e.bossSpecialLanes = undefined;
        e.recoilTimer = 0.24;
        soundEngine.playVoidBeam();
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 8.5);
        spawnBlastRing(world, prowX, prowY, 92, '#FDE68A', false);
      }
      return 'keep';
    }

    if ((e.hoseTimer ?? 0) > 0) {
      e.hoseTimer = Math.max(0, (e.hoseTimer ?? 0) - dt);
      world.shakeMagnitude = Math.max(world.shakeMagnitude, 2.0);
      if ((e.hoseTimer ?? 0) === 0) {
        e.fireCooldown = 0.52;
      }
      return 'keep';
    }

    // 3. Scripted Evolving Boss Choreography (scales cleanly with evolutionTier 1..5 & phase 1..3)
    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0) {
      const volleyAtk = getScaledEnemyAttack('nyx_volley', e.level);
      const heavyAtk = getScaledEnemyAttack('nyx_heavy', e.level);
      const wellAtk = getScaledEnemyAttack('void_well', e.level);
      const step = e.bossStepIndex ?? 0;

      const emitChatter = (attackId: string) => {
        const castIdx = e.bossSpecialChatterCount ?? 0;
        if (castIdx === 0 || (e.bossSpecialChatterCooldown ?? 0) <= 0) {
          ctx.onBossSpecialChatter?.('boss_nyx_void', attackId, castIdx);
          e.bossSpecialChatterCooldown = 10.5;
        }
        e.bossSpecialChatterCount = castIdx + 1;
      };

      const summonEscortsIfClear = (): boolean => {
        if (countLivingBossEscorts(world, e.id) > 0) return false;
        if (tier >= 4) {
          const t2Pick =
            NYX_T2_ESCORT_POOL[Math.floor(Math.random() * NYX_T2_ESCORT_POOL.length)];
          ctx.spawnEnemy('void_sphynx', false, 'left');
          ctx.spawnEnemy(t2Pick, false, 'right', undefined, false, undefined, true);
        } else {
          ctx.spawnEnemy('void_sphynx', false, 'left');
          ctx.spawnEnemy('void_sphynx', false, 'right');
        }
        spawnFloatingText(world, e.x, e.y + 68, 'VOID RETINUE!', '#C4B5FD', 1.22);
        return true;
      };

      const castVoidGravityWells = (count: number) => {
        const p = world.player;
        const baseX = Math.max(130, Math.min(WORLD_W - 130, p.x + p.vx * 0.25));
        const baseY = Math.max(250, Math.min(WORLD_H - 96, p.y + p.vy * 0.22));
        const offsets =
          count >= 3
            ? [
                { dx: 0, dy: 0 },
                { dx: -175, dy: -26 },
                { dx: 175, dy: -26 },
              ]
            : count === 2
              ? [
                  { dx: -120, dy: 12 },
                  { dx: 120, dy: -18 },
                ]
              : [{ dx: 0, dy: 0 }];
        for (const off of offsets) {
          if (world.runeSeals.length >= 5) break;
          world.runeSeals.push({
            x: Math.max(100, Math.min(WORLD_W - 100, baseX + off.dx)),
            y: Math.max(210, Math.min(WORLD_H - 82, baseY + off.dy)),
            radius: tier >= 5 ? 88 : 78,
            age: 0,
            duration: 1.5,
            damage: wellAtk.damage,
            accuracy: wellAtk.accuracy,
            isVoidWell: true,
            pullStrength: tier >= 5 ? 120 : 96,
          });
        }
        soundEngine.playThermalCharge();
        spawnFloatingText(world, e.x, e.y + 70, 'SINGULARITY WELLS!', '#C4B5FD', 1.28);
        emitChatter('void_wells');
      };

      const startAstrolabeBeams = () => {
        if (hasOtherLivingBoss(world, e.id)) {
          if (world.doubleBossSpecialStaggerTimer > 0) {
            e.fireCooldown = 0.65;
            return;
          }
          world.doubleBossSpecialStaggerTimer = 3.2;
        }
        // Non-player-aimed symmetrical astrolabe ignition lanes (always readable safe zones!)
        const wideOut = Math.floor(e.spiralAngle) % 2 === 0;
        e.spiralAngle += 1;
        e.bossSpecialLanes = wideOut
          ? [Math.PI * 0.26, Math.PI * 0.74]
          : [Math.PI * 0.36, Math.PI * 0.64];
        e.telegraphTimer = tier >= 5 ? 0.78 : 0.88;
        e.bossSpecialTelegraphMax = e.telegraphTimer;
        soundEngine.playThermalCharge();
        spawnFloatingText(world, e.x, e.y + 72, 'ASTROLABE ECLIPSE BEAMS!', '#FDE68A', 1.32);
        emitChatter('astrolabe_beams');
      };

      const startRiftStep = () => {
        // Telegraphed cross-arena phase relocation to opposite upper perch
        const destX = e.x < WORLD_W * 0.5 ? WORLD_W * 0.76 : WORLD_W * 0.24;
        const destY = 136 + (e.phase === 3 ? 28 : 0);
        e.blinkTargetX = destX;
        e.blinkTargetY = destY;
        e.telegraphTimer = 0.68;
        e.bossSpecialTelegraphMax = 0.68;
        spawnFloatingText(world, e.x, e.y + 70, 'RIFT-STEP!', '#E2E8F0', 1.26);
        emitChatter('rift_step');
      };

      // Step 0: Crescent Eclipse Fan + Flanking Twin Lances
      if (step === 0) {
        e.fireCooldown = Math.max(0.68, 0.88 - e.phase * 0.06);
        e.recoilTimer = 0.14;
        const fanCount = e.phase === 3 ? 9 : e.phase === 2 ? 7 : 5;
        const fanSpan = e.phase === 3 ? 1.38 : 1.1;
        for (let k = 0; k < fanCount; k += 1) {
          const off = (k / (fanCount - 1) - 0.5) * fanSpan;
          spawnEnemyBullet(
            world,
            prowX,
            prowY,
            aimed + off,
            215 + (k % 2) * 26,
            ENEMY_BULLET_RADII.void_shard,
            'void_shard',
            volleyAtk
          );
        }
        for (const side of [-1, 1]) {
          spawnEnemyBullet(
            world,
            e.x + side * 64,
            e.y + 22,
            aimed + side * 0.12,
            285,
            ENEMY_BULLET_RADII.void_lance,
            'void_lance',
            heavyAtk,
            4.5,
            undefined,
            { amp: 48, freq: 5.0, phase: side > 0 ? 0 : Math.PI }
          );
        }
        e.bossStepIndex = 1;
      } else if (step === 1) {
        // Step 1: Splitting Singularity Orbs + Orbital Ring
        e.fireCooldown = 0.92;
        e.recoilTimer = 0.16;
        const splitSpec = {
          style: 'void_star' as EnemyBulletStyle,
          count: e.phase === 3 ? 8 : 6,
          speed: 182,
        };
        const orbOffsets = e.phase === 1 ? [-0.28, 0.28] : [-0.42, 0, 0.42];
        for (const off of orbOffsets) {
          spawnEnemyBullet(
            world,
            prowX,
            prowY,
            aimed + off,
            162,
            ENEMY_BULLET_RADII.void_orb,
            'void_orb',
            heavyAtk,
            1.32,
            splitSpec
          );
        }
        e.bossStepIndex = 2;
      } else if (step === 2) {
        // Step 2: Form II+ Void Gravity Wells (Form I fires a crisp counter-rotating Eclipse Ring)
        if (tier >= 2) {
          castVoidGravityWells(e.phase === 3 || tier >= 5 ? 3 : 2);
          e.fireCooldown = 0.85;
        } else {
          e.fireCooldown = 0.82;
          e.spiralAngle += 0.34;
          const spokes = e.phase === 3 ? 12 : 10;
          for (let s = 0; s < spokes; s += 1) {
            const a = e.spiralAngle + (s / spokes) * Math.PI * 2;
            spawnEnemyBullet(
              world,
              e.x,
              e.y + 12,
              a,
              196,
              ENEMY_BULLET_RADII.void_star,
              'void_star',
              volleyAtk
            );
          }
        }
        e.bossStepIndex = 3;
      } else if (step === 3) {
        // Step 3: Form III+ Twin Astrolabe Sweep Beams (Form I/II summon escorts or volley)
        if (tier >= 3) {
          startAstrolabeBeams();
        } else if (e.phase >= 2 && summonEscortsIfClear()) {
          e.fireCooldown = 0.9;
        } else {
          e.fireCooldown = 0.78;
          for (const off of [-0.36, -0.18, 0, 0.18, 0.36]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              270,
              ENEMY_BULLET_RADII.void_lance,
              'void_lance',
              heavyAtk
            );
          }
        }
        e.bossStepIndex = 4;
      } else if (step === 4) {
        // Step 4: Form IV+ Rift-Step Relocation & Phase 2/3 Escorts
        if (tier >= 4) {
          if (e.phase >= 2 && Math.random() < 0.5) {
            summonEscortsIfClear();
          }
          startRiftStep();
        } else if (e.phase >= 2 && summonEscortsIfClear()) {
          e.fireCooldown = 0.82;
        } else {
          e.fireCooldown = 0.76;
          e.spiralAngle += 0.42;
          for (let s = 0; s < 10; s += 1) {
            const a = e.spiralAngle + (s / 10) * Math.PI * 2;
            spawnEnemyBullet(
              world,
              e.x,
              e.y + 14,
              a,
              204,
              ENEMY_BULLET_RADII.void_shard,
              'void_shard',
              volleyAtk
            );
          }
        }
        e.bossStepIndex = 5;
      } else {
        // Step 5: Celestial Alignment breathing lull before next cycle
        e.bossLullTimer = tier >= 5 ? 0.92 : 1.08;
        e.fireCooldown = 0.34;
        e.bossStepIndex = 0;
      }
    }

    return 'keep';
  },

  onDeath(e, ctx) {
    const world = ctx.world;
    const otherBossAlive = hasOtherLivingBoss(world, e.id);
    const tier = (e.bossEvolutionTier ?? 1) as 1 | 2 | 3 | 4 | 5;
    world.hitstopTimer = 0.07;
    world.shakeMagnitude = 15;
    world.bossesDefeated += 1;
    world.bossBeams = world.bossBeams.filter((b) => b.ownerEnemyId !== e.id);
    world.runeSeals = world.runeSeals.filter((s) => !s.isVoidWell);
    if (!otherBossAlive) {
      clearEnemyBulletsNear(world, WORLD_W * 0.5, WORLD_H * 0.5, 2000);
    } else {
      clearEnemyBulletsNear(world, e.x, e.y, 260);
    }
    spawnExplosionParticles(world, e.x, e.y, '#C4B5FD', 42);
    spawnExplosionParticles(world, e.x, e.y, '#FDE68A', 26);
    spawnBlastRing(world, e.x, e.y, 145, '#FDE68A', true);
    spawnFloatingText(
      world,
      e.x,
      e.y - 24,
      tier === 5 ? 'ENDLESS DARK CONQUERED!' : `NYX FORM ${tier} BANISHED!`,
      '#34D399',
      1.48
    );

    spawnCanonicalBossSpoils(
      e,
      ctx,
      { dx: -30, dy: 14 },
      { dx: 38, dy: 22 },
      { dx: 0, dy: 56 },
      true
    );

    if (!otherBossAlive) {
      world.bossLootWindowSec = 8.0;
      world.victoryEmittedForBoss = false;
      world.waveBannerText =
        tier === 5
          ? 'Event Horizon Cleared — Collect Pinnacle Spoils!'
          : `Eclipse Dreadnought Form ${tier} Down — Collect Spoils!`;
      world.waveBannerTimer = 4.2;
    } else {
      world.waveBannerText = 'One Boss Down — Finish the Remaining Boss!';
      world.waveBannerTimer = 3.2;
    }
    return true;
  },

  drawUnderlay(ctx, e, totalTime) {
    ctx.save();
    const tier = (e.bossEvolutionTier ?? 1) as 1 | 2 | 3 | 4 | 5;

    // Rotating tarnished-brass astrolabe orbital rings (1 ring per evolution tier!)
    for (let rIdx = 0; rIdx < tier; rIdx += 1) {
      const ringR = 86 + rIdx * 16;
      const spin = totalTime * (0.35 + rIdx * 0.14) * (rIdx % 2 === 0 ? 1 : -1);
      ctx.strokeStyle =
        rIdx === tier - 1
          ? 'rgba(253, 230, 138, 0.34)'
          : 'rgba(196, 174, 128, 0.2)';
      ctx.lineWidth = rIdx === tier - 1 ? 1.8 : 1.2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, ringR, spin, spin + Math.PI * 1.65);
      ctx.stroke();

      // Tiny orbital eclipse node pip on each astrolabe ring
      const nodeX = e.x + Math.cos(spin) * ringR;
      const nodeY = e.y + Math.sin(spin) * ringR;
      ctx.fillStyle = rIdx % 2 === 0 ? '#FDE68A' : '#C4B5FD';
      ctx.beginPath();
      ctx.arc(nodeX, nodeY, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rift-Step destination ring telegraph (Form IV+)
    if (
      e.telegraphTimer > 0 &&
      e.blinkTargetX !== undefined &&
      e.blinkTargetY !== undefined
    ) {
      const prog = 1 - Math.min(1, e.telegraphTimer / Math.max(0.4, e.bossSpecialTelegraphMax ?? 0.68));
      const tx = e.blinkTargetX;
      const ty = e.blinkTargetY;
      ctx.strokeStyle = `rgba(253, 230, 138, ${(0.4 + prog * 0.5).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      const ringR = 76 * (1.25 - prog * 0.35);
      ctx.fillStyle = `rgba(91, 33, 182, ${(0.14 + prog * 0.22).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(tx, ty, ringR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(253, 230, 138, ${(0.62 + prog * 0.35).toFixed(2)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(tx, ty, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Twin Astrolabe Beam ignition lane telegraphs (Form III+)
    if (e.telegraphTimer > 0 && e.bossSpecialLanes && e.bossSpecialLanes.length > 0) {
      const prog =
        1 -
        Math.min(
          1,
          e.telegraphTimer / Math.max(0.4, e.bossSpecialTelegraphMax ?? 0.85)
        );
      const flash = 0.5 + 0.5 * Math.sin(totalTime * 26);
      for (let i = 0; i < e.bossSpecialLanes.length; i += 1) {
        const laneA = e.bossSpecialLanes[i];
        const ox = e.x + (i === 0 ? -44 : 44);
        const oy = e.y + 36;
        const endX = ox + Math.cos(laneA) * 980;
        const endY = oy + Math.sin(laneA) * 980;

        ctx.strokeStyle = `rgba(167, 139, 250, ${(0.18 + prog * 0.24 + flash * 0.1).toFixed(2)})`;
        ctx.lineWidth = 28;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        ctx.strokeStyle = `rgba(253, 230, 138, ${(0.65 + flash * 0.3).toFixed(2)})`;
        ctx.lineWidth = 2.6;
        ctx.setLineDash([16, 7]);
        ctx.lineDashOffset = -totalTime * 190;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.5);
    const hit = computeHitJolt(e);
    const heaveY = Math.sin(totalTime * 2.2) * 3.8;
    const isChanneling = e.telegraphTimer > 0 || (e.hoseTimer ?? 0) > 0;
    const shudder =
      (e.phaseShiftTimer ?? 0) > 0
        ? Math.sin(totalTime * 52) * 4.2
        : isChanneling
          ? Math.sin(totalTime * 34) * 1.6
          : 0;

    ctx.rotate(e.angle - Math.PI / 2 + Math.sin(totalTime * 1.8) * 0.025);
    ctx.translate(hit.jitterX + shudder, heaveY + rec.kickY);
    ctx.scale(spawnS * rec.scaleX * hit.scaleX, spawnS * rec.scaleY * hit.scaleY);

    const drawW = 258;
    const drawH = drawW * aspect;
    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;

    if (e.phase >= 2) {
      const pulse = 0.22 + Math.sin(totalTime * (e.phase === 3 ? 10 : 5.5)) * 0.1;
      const glowGrad = ctx.createRadialGradient(0, 4, 24, 0, 4, 140);
      glowGrad.addColorStop(
        0,
        e.phase === 3 ? `rgba(253, 230, 138, ${pulse})` : `rgba(139, 92, 246, ${pulse})`
      );
      glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, 4, 140, 0, Math.PI * 2);
      ctx.fill();
    }

    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, true);

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.88, rec.flashFrac, '#FDE68A', 16);
    }

    drawBossPhaseDamageOverlay(ctx, e, drawW, drawH, totalTime, 'void');
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E1B4B';
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 76, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = e.phase === 3 ? '#FDE68A' : '#A78BFA';
    ctx.beginPath();
    ctx.arc(0, 12, 16, 0, Math.PI * 2);
    ctx.fill();
  },
};
