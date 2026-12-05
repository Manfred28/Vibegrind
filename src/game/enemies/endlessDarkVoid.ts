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
 * Void-Walker Sphynx: Celestial orbital stalker that glides smoothly along wide elliptical
 * astrolabe arcs and crystallizes a lingering Phase-Echo afterimage on the flank!
 * The Sphynx snaps a direct Void Shard volley while banking away, and 0.8s later its
 * shimmering Phase-Echo mirage fires a delayed Void Star crossfire crescent from the old angle.
 * Miniboss (Phase-Stalker Sphynx) drops faster 5-star echoes and reverses orbital vectors!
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
  getInitialFireCooldown: () => 0.85 + Math.random() * 0.55,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 130 + Math.random() * 110),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    const p = ctx.world.player;

    // Ambient obsidian-silver celestial motes trailing along the orbital path
    e.sparkleTimer = (e.sparkleTimer ?? 0) - dt;
    if (e.sparkleTimer <= 0 && e.y > 16) {
      e.sparkleTimer = (e.echoTimer ?? 0) > 0 ? 0.06 : 0.16;
      spawnParticle(
        ctx.world,
        e.x + (Math.random() - 0.5) * 18,
        e.y + (Math.random() - 0.5) * 14,
        -e.vx * 0.12 + (Math.random() - 0.5) * 18,
        -e.vy * 0.12 - 12,
        e.isMiniboss ? 2.9 : 2.1,
        0.34,
        (e.echoTimer ?? 0) > 0 ? '#FDE68A' : '#A78BFA',
        0.9,
        'spark'
      );
    }

    // Smooth elliptical astrolabe orbit in upper-mid airspace (zero teleport-blink!)
    const orbitRate = e.isMiniboss ? 1.28 : 1.04;
    e.spiralAngle += dt * orbitRate * e.orbitDir;
    const centerX = WORLD_W * 0.5;
    const centerY = e.isMiniboss ? 185 : 196;
    const radiusX = e.isMiniboss ? 395 : 355;
    const radiusY = e.isMiniboss ? 96 : 86;
    const desiredX = centerX + Math.cos(e.spiralAngle + e.id * 0.7) * radiusX;
    const desiredY = centerY + Math.sin(e.spiralAngle * 1.15 + e.id * 0.7) * radiusY;

    const toDx = desiredX - e.x;
    const toDy = desiredY - e.y;
    const maxSpd = e.isMiniboss ? 275 : 235;
    const rawVx = toDx * 2.8;
    const rawVy = toDy * 2.8;
    const rawMag = Math.hypot(rawVx, rawVy);
    const clampedVx = rawMag > maxSpd ? (rawVx / rawMag) * maxSpd : rawVx;
    const clampedVy = rawMag > maxSpd ? (rawVy / rawMag) * maxSpd : rawVy;
    e.vx += (clampedVx - e.vx) * Math.min(1, 5.2 * dt);
    e.vy += (clampedVy - e.vy) * Math.min(1, 5.2 * dt);

    e.x =
      isFlanker && e.stateTimer <= 0.65
        ? e.x + e.vx * dt
        : Math.max(46, Math.min(WORLD_W - 46, e.x + e.vx * dt));
    e.y =
      isFlanker && e.stateTimer <= 0.65
        ? e.y + e.vy * dt
        : Math.max(54, Math.min(WORLD_H * 0.54, e.y + e.vy * dt));
    e.angle = angleToPlayer;

    // 1) Resolve active Celestial Phase-Echo afterimage delayed crossfire shot!
    if ((e.echoTimer ?? 0) > 0 && e.echoX !== undefined && e.echoY !== undefined) {
      e.echoTimer = Math.max(0, (e.echoTimer ?? 0) - dt);
      const ex = e.echoX;
      const ey = e.echoY;
      // Gently track Barnaby during first half of echo charge, then lock angle fairly
      if ((e.echoTimer ?? 0) > (e.echoMaxTimer ?? 0.8) * 0.42) {
        e.echoAngle = Math.atan2(p.y - ey, p.x - ex);
      }

      if ((e.echoTimer ?? 0) === 0) {
        const atk = getScaledEnemyAttack(
          'void_shard',
          e.level,
          e.isElite || Boolean(e.isMiniboss)
        );
        const echoAim = e.echoAngle ?? Math.atan2(p.y - ey, p.x - ex);
        const starOffsets = e.isMiniboss
          ? [-0.36, -0.18, 0, 0.18, 0.36]
          : e.isElite || e.isTier2
            ? [-0.24, 0, 0.24]
            : [-0.18, 0, 0.18];
        const starSpd = e.isMiniboss ? 255 : 228;
        for (const off of starOffsets) {
          spawnEnemyBullet(
            ctx.world,
            ex,
            ey,
            echoAim + off,
            starSpd,
            ENEMY_BULLET_RADII.void_star,
            'void_star',
            atk,
            4.0
          );
        }
        soundEngine.playVoidBlink();
        spawnBlastRing(ctx.world, ex, ey, e.isMiniboss ? 52 : 38, '#FDE68A', false);
        spawnExplosionParticles(ctx.world, ex, ey, '#C4B5FD', 9);
        e.echoX = undefined;
        e.echoY = undefined;
      }
    }

    // 2) Crystallize a new Phase-Echo Mirage & snap a direct Void Shard volley while banking away!
    if (canFire && e.y > 42 && e.x > 42 && e.x < WORLD_W - 42 && (e.echoTimer ?? 0) <= 0) {
      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0) {
        if (!tryClaimMobTelegraphWindow(ctx.world, e, 0.26)) {
          e.fireCooldown = 0.2 + Math.random() * 0.16;
        } else {
          e.fireCooldown = e.isMiniboss
            ? 1.55
            : Math.max(1.85, 2.55 - ctx.world.wave * 0.06);
          e.recoilTimer = 0.15;

          // Crystallize lingering Celestial Phase-Echo right at current orbital position
          e.echoX = e.x;
          e.echoY = e.y;
          e.echoMaxTimer = e.isMiniboss ? 0.68 : 0.82;
          e.echoTimer = e.echoMaxTimer;
          e.echoAngle = angleToPlayer;
          spawnBlastRing(ctx.world, e.x, e.y, e.isMiniboss ? 42 : 30, '#A78BFA', false);

          // Direct immediate Void Shard snap from the moving Sphynx
          const atk = getScaledEnemyAttack(
            'void_shard',
            e.level,
            e.isElite || Boolean(e.isMiniboss)
          );
          const directAim = e.isMiniboss
            ? computeLeadAngle(e, ctx.world, 275, 0.45)
            : angleToPlayer;
          const directOffsets = e.isMiniboss
            ? [-0.22, 0, 0.22]
            : e.isElite || e.isTier2
              ? [-0.14, 0, 0.14]
              : [0];
          for (const off of directOffsets) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(directAim + off) * 16,
              e.y + Math.sin(directAim + off) * 16,
              directAim + off,
              e.isMiniboss ? 275 : 252,
              ENEMY_BULLET_RADII.void_shard,
              'void_shard',
              atk,
              3.8
            );
          }

          // Miniboss occasionally flips orbital spin to create unpredictable crossfire angles
          if (e.isMiniboss && Math.random() < 0.45) {
            e.orbitDir *= -1;
          }
        }
      }
    }

    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawUnderlay(ctx, e, totalTime) {
    ctx.save();
    const auraR = e.radius + 10 + Math.sin(totalTime * 8 + e.id) * 2.5;
    const auraGrad = ctx.createRadialGradient(e.x, e.y, 4, e.x, e.y, auraR);
    auraGrad.addColorStop(0, 'rgba(139, 92, 246, 0.26)');
    auraGrad.addColorStop(1, 'rgba(30, 27, 75, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(e.x, e.y, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Render active Celestial Phase-Echo Mirage + starlight tether back to moving Sphynx
    if ((e.echoTimer ?? 0) > 0 && e.echoX !== undefined && e.echoY !== undefined) {
      const maxT = e.echoMaxTimer ?? 0.82;
      const prog = 1 - Math.min(1, (e.echoTimer ?? 0) / maxT);
      const ex = e.echoX;
      const ey = e.echoY;
      const aim = e.echoAngle ?? Math.PI / 2;

      // Gossamer starlight tether linking Sphynx to its crystallized afterimage
      ctx.strokeStyle = `rgba(196, 181, 253, ${(0.28 * (1 - prog * 0.5)).toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);

      // Contracting golden astrolabe ring around the afterimage
      const ringR = Math.max(12, (e.radius + 20) * (1.28 - prog * 0.56));
      ctx.fillStyle = `rgba(109, 40, 217, ${(0.16 + prog * 0.22).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(ex, ey, ringR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(253, 230, 138, ${(0.55 + prog * 0.42).toFixed(2)})`;
      ctx.lineWidth = e.isMiniboss ? 2.4 : 1.9;
      ctx.beginPath();
      ctx.arc(ex, ey, ringR, 0, Math.PI * 2);
      ctx.stroke();

      // Translucent feline celestial mirage silhouette inside the ring
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(aim - Math.PI / 2);
      ctx.fillStyle = `rgba(221, 214, 254, ${(0.38 + prog * 0.35).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(-12, -10);
      ctx.lineTo(-4, -5);
      ctx.lineTo(0, -12);
      ctx.lineTo(4, -5);
      ctx.lineTo(12, -10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Short crisp crossfire aim chevron showing where the echo will snap
      const tipX = ex + Math.cos(aim) * (ringR + 14);
      const tipY = ey + Math.sin(aim) * (ringR + 14);
      ctx.strokeStyle = `rgba(253, 230, 138, ${(0.62 + prog * 0.36).toFixed(2)})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(ex + Math.cos(aim) * ringR, ey + Math.sin(aim) * ringR);
      ctx.lineTo(tipX, tipY);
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
    const hasEcho = (e.echoTimer ?? 0) > 0;
    const bank = Math.max(-0.24, Math.min(0.24, e.vx * 0.001));
    const wobble = Math.sin(totalTime * 10 + e.id) * 0.045;

    ctx.rotate(e.angle - Math.PI / 2 + bank * 0.35 + wobble);
    ctx.translate(hit.jitterX, rec.kickY);
    ctx.scale(spawnS * rec.scaleX * hit.scaleX, spawnS * rec.scaleY * hit.scaleY);

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    if (hasEcho) {
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, drawW * 0.34, totalTime * 3.5, totalTime * 3.5 + Math.PI * 1.25);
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
 * Eclipse Tuxedo Duelist: Aristocratic monocle-wearing fencing duelist!
 * Enters a brief En-Garde stance with a glinting monocle and lateral lunge corridor,
 * then executes high-speed sideways Fencing Dash-Ripostes across upper-mid airspace—
 * raking crisp straight Void-Lance fencing slashes mid-dash and finishing with a sharp
 * En-Garde Thrust! (Zero wavy ribbons; completely distinct from Act 4 Blood-Sigil Warlock.)
 * NOTE ORIENTATION: void_tuxedo sprite stands upright facing the viewer, so render upright!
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
  getInitialFireCooldown: () => 0.95 + Math.random() * 0.55,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 118 + Math.random() * 96),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    if (!e.dashState) {
      e.dashState = 'approach';
      e.dashTimer = 0.75 + Math.random() * 0.35;
      e.burstShotsLeft = 0;
    }

    if (e.dashState === 'approach') {
      // Poise at upper-mid dueling lane while waiting for next En-Garde riposte
      const dx = e.targetX - e.x;
      const dy = e.targetY - e.y;
      const cap = e.isMiniboss ? 175 : 135;
      e.vx = Math.max(-cap, Math.min(cap, dx * 2.2));
      e.vy = Math.max(-cap, Math.min(cap, dy * 2.4));
      e.angle = angleToPlayer;

      if (canFire && e.y > 40 && e.x > 42 && e.x < WORLD_W - 42) {
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0) {
          if (!tryClaimMobTelegraphWindow(ctx.world, e, 0.3)) {
            e.fireCooldown = 0.22 + Math.random() * 0.16;
          } else {
            // Choose lateral fencing dash direction across upper-mid arena
            const dir = e.x > WORLD_W * 0.5 ? -1 : 1;
            const dashDist = e.isMiniboss ? 380 : 310;
            const targetDashX = Math.max(96, Math.min(WORLD_W - 96, e.x + dir * dashDist));
            const targetDashY = Math.max(
              92,
              Math.min(245, e.y + (Math.random() - 0.5) * 44)
            );
            e.blinkTargetX = targetDashX;
            e.blinkTargetY = targetDashY;
            e.burstDir = dir;
            e.dashState = 'telegraph';
            e.dashTimer = e.isMiniboss ? 0.38 : 0.44;
            e.telegraphTimer = e.dashTimer;
            e.telegraphAngle = Math.atan2(targetDashY - e.y, targetDashX - e.x);
            e.vx *= 0.2;
            e.vy *= 0.2;
          }
        }
      }
    } else if (e.dashState === 'telegraph') {
      // Crisp En-Garde stance with monocle glint before lateral lunge
      e.vx *= 0.82;
      e.vy *= 0.82;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.telegraphTimer = Math.max(0, e.dashTimer);
      e.angle = angleToPlayer;

      if ((e.dashTimer ?? 0) <= 0) {
        e.telegraphTimer = 0;
        e.dashState = 'dash_slash';
        const dashDur = e.isMiniboss ? 0.64 : 0.58;
        e.dashTimer = dashDur;
        const tx = e.blinkTargetX ?? e.x;
        const ty = e.blinkTargetY ?? e.y;
        e.dashVx = (tx - e.x) / dashDur;
        e.dashVy = (ty - e.y) / dashDur;
        // Clamp lateral dash speed to a crisp, readable fencing streak
        const spdMag = Math.hypot(e.dashVx, e.dashVy) || 1;
        const targetSpd = e.isMiniboss ? 540 : 470;
        if (spdMag < targetSpd * 0.72) {
          e.dashVx = (e.burstDir ?? 1) * targetSpd;
          e.dashVy = 0;
        }
        e.burstShotsLeft = e.isMiniboss ? 5 : e.isElite || e.isTier2 ? 4 : 3;
        e.burstTimer = 0.08;
        soundEngine.playCleaverSlash();
        spawnExplosionParticles(ctx.world, e.x, e.y, '#FDE68A', 7);
      }
    } else {
      // 'dash_slash': rapid lateral fencing lunge raking sequential straight Void-Lances!
      e.vx = e.dashVx ?? 0;
      e.vy = e.dashVy ?? 0;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.angle = angleToPlayer;

      if ((e.burstShotsLeft ?? 0) > 0) {
        e.burstTimer = (e.burstTimer ?? 0) - dt;
        if ((e.burstTimer ?? 0) <= 0) {
          e.burstShotsLeft = (e.burstShotsLeft ?? 1) - 1;
          e.burstTimer = e.isMiniboss ? 0.11 : 0.15;
          e.recoilTimer = 0.1;
          const lanceAtk = getScaledEnemyAttack(
            'void_lance',
            e.level,
            e.isElite || Boolean(e.isMiniboss)
          );
          const spd = e.isMiniboss ? 410 : 378;
          const slashAim = e.isMiniboss
            ? computeLeadAngle(e, ctx.world, spd, 0.35)
            : angleToPlayer;
          // Crisp straight fencing slash lance fired mid-dash (zero sinusoidal wobble!)
          spawnEnemyBullet(
            ctx.world,
            e.x + Math.cos(slashAim) * 18,
            e.y + Math.sin(slashAim) * 18,
            slashAim,
            spd,
            ENEMY_BULLET_RADII.void_lance,
            'void_lance',
            lanceAtk,
            3.8
          );
          // Miniboss adds an angled flourish off-hand parry-shard
          if (e.isMiniboss) {
            const sideSign = ((e.burstShotsLeft ?? 0) % 2 === 0 ? 1 : -1) * 0.18;
            spawnEnemyBullet(
              ctx.world,
              e.x,
              e.y,
              slashAim + sideSign,
              spd * 0.92,
              ENEMY_BULLET_RADII.void_shard,
              'void_shard',
              lanceAtk,
              3.8
            );
          }
        }
      }

      // Silver-gold fencing speed-sparks trailing behind cape
      if (Math.random() < dt * 26) {
        spawnParticle(
          ctx.world,
          e.x,
          e.y,
          -e.vx * 0.18,
          (Math.random() - 0.5) * 28,
          2.2,
          0.22,
          Math.random() < 0.5 ? '#FDE68A' : '#DDD6FE',
          0.9,
          'spark'
        );
      }

      if ((e.dashTimer ?? 0) <= 0) {
        // En-Garde Riposte Finish Thrust at end of lateral lunge!
        const lanceAtk = getScaledEnemyAttack(
          'void_lance',
          e.level,
          e.isElite || Boolean(e.isMiniboss)
        );
        const finishSpd = e.isMiniboss ? 445 : 405;
        const thrustOffsets = e.isMiniboss
          ? [-0.16, 0, 0.16]
          : e.isElite || e.isTier2
            ? [-0.1, 0, 0.1]
            : [0];
        for (const off of thrustOffsets) {
          spawnEnemyBullet(
            ctx.world,
            e.x + Math.cos(angleToPlayer + off) * 18,
            e.y + Math.sin(angleToPlayer + off) * 18,
            angleToPlayer + off,
            finishSpd,
            ENEMY_BULLET_RADII.void_lance,
            'void_lance',
            lanceAtk,
            3.8
          );
        }
        e.recoilTimer = 0.16;
        spawnBlastRing(ctx.world, e.x, e.y, e.isMiniboss ? 48 : 32, '#FDE68A', false);
        e.dashState = 'approach';
        e.blinkTargetX = undefined;
        e.blinkTargetY = undefined;
        e.fireCooldown = e.isMiniboss
          ? 1.15
          : Math.max(1.55, 2.25 - ctx.world.wave * 0.06);
        e.targetX = Math.max(96, Math.min(WORLD_W - 96, e.x));
        e.targetY = 104 + Math.random() * 116;
      }
    }

    e.x =
      isFlanker && e.stateTimer <= 0.7
        ? e.x + e.vx * dt
        : Math.max(54, Math.min(WORLD_W - 54, e.x + e.vx * dt));
    e.y = isFlanker && e.stateTimer <= 0.7
      ? e.y + e.vy * dt
      : Math.max(54, Math.min(WORLD_H * 0.46, e.y + e.vy * dt));
    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawUnderlay(ctx, e, _totalTime, projectileOutlines) {
    if (
      e.dashState === 'telegraph' &&
      e.telegraphTimer > 0 &&
      e.blinkTargetX !== undefined &&
      e.blinkTargetY !== undefined
    ) {
      const maxT = e.isMiniboss ? 0.38 : 0.44;
      const prog = 1 - Math.min(1, e.telegraphTimer / maxT);
      ctx.save();
      // Sleek horizontal ivory-gold En-Garde fencing lunge corridor!
      ctx.strokeStyle = projectileOutlines
        ? `rgba(253, 230, 138, ${(0.52 + prog * 0.44).toFixed(2)})`
        : `rgba(221, 214, 254, ${(0.42 + prog * 0.5).toFixed(2)})`;
      ctx.lineWidth = e.isMiniboss ? 3.2 : 2.2;
      ctx.setLineDash([12, 6]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.blinkTargetX, e.blinkTargetY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Fencing destination chevron
      const ang = Math.atan2(e.blinkTargetY - e.y, e.blinkTargetX - e.x);
      ctx.strokeStyle = `rgba(253, 230, 138, ${(0.65 + prog * 0.35).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(
        e.blinkTargetX - Math.cos(ang - 0.55) * 14,
        e.blinkTargetY - Math.sin(ang - 0.55) * 14
      );
      ctx.lineTo(e.blinkTargetX, e.blinkTargetY);
      ctx.lineTo(
        e.blinkTargetX - Math.cos(ang + 0.55) * 14,
        e.blinkTargetY - Math.sin(ang + 0.55) * 14
      );
      ctx.stroke();
      ctx.restore();
    } else if (e.dashState === 'dash_slash') {
      // Crisp silver-violet fencing blade after-streak while slashing sideways
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.65)';
      ctx.lineWidth = e.isMiniboss ? 4.0 : 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x - e.vx * 0.14, e.y - e.vy * 0.14);
      ctx.stroke();
      ctx.restore();
    }
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawH = e.isMiniboss ? 150 : e.isElite ? 116 : 98;
    const drawW = drawH / aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.5);
    const hit = computeHitJolt(e);
    const aiming = e.dashState === 'telegraph' && e.telegraphTimer > 0;
    const dashing = e.dashState === 'dash_slash';
    const lean = dashing
      ? Math.max(-0.22, Math.min(0.22, e.vx * 0.00042))
      : Math.sin(totalTime * 3.8 + e.id) * 0.055;
    const bobY = dashing ? 0 : Math.sin(totalTime * 4.8 + e.id) * 3.0;
    const stretchX = dashing ? 1.14 : aiming ? 0.92 : 1;
    const stretchY = dashing ? 0.9 : aiming ? 1.06 : 1;

    // Rendered upright with aristocratic fencing lunge lean (matching upright portrait art!)
    ctx.rotate(lean);
    ctx.translate(hit.jitterX, bobY + rec.kickY);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * stretchX,
      spawnS * rec.scaleY * hit.scaleY * stretchY
    );

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    // Glinting brass monocle star-flare during En-Garde lunge telegraph
    if (aiming) {
      const prog = 1 - Math.min(1, e.telegraphTimer / (e.isMiniboss ? 0.38 : 0.44));
      const flare = 5.5 + prog * 7.5 + Math.sin(totalTime * 28) * 1.4;
      const mx = drawW * 0.09;
      const my = oy + drawH * 0.28;
      ctx.save();
      ctx.translate(mx, my);
      ctx.fillStyle = 'rgba(253, 230, 138, 0.94)';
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
//   Form I  (D-10): Eclipse crescent volleys, splitting void orbs, single Singularity Well, Void Sphynx escorts
//   Form II (D-20): + Twin/Triple Void Gravity Wells (under-layer gentle pull + telegraphed burst)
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
        // Step 2: Signature Void Gravity Wells (Form I introduces 1 well + Eclipse Ring; Form II+ escalates to 2-3 wells!)
        if (tier >= 2) {
          castVoidGravityWells(e.phase === 3 || tier >= 5 ? 3 : 2);
          e.fireCooldown = 0.85;
        } else {
          castVoidGravityWells(1);
          e.fireCooldown = 0.84;
          e.spiralAngle += 0.34;
          const spokes = e.phase === 3 ? 10 : 8;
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
