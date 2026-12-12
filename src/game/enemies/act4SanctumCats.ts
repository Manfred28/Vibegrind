import { soundEngine } from '../audio';
import { getScaledEnemyAttack } from '../defenseCompiler';
import {
  clearEnemyBulletsNear,
  ENEMY_BULLET_RADII,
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
  drawWingbeatWhoosh,
} from '../unitAnimations';
import {
  computeLeadAngle,
  drawUnitSpriteWithFlash,
  handleMinibossDeathIfApplicable,
  hasOtherLivingBoss,
  initStandardEdgeSpawn,
  spawnCanonicalBossSpoils,
  tryClaimMobTelegraphWindow,
} from './shared';
import type { EnemyArchetypeHandler } from './types';

// ==================== ACT 4: THE ASHEN SANCTUM (BRIMSTONE DEMON-CATS) ====================

/**
 * Brimstone Shrieker-Imp: Winged gothic demon-cat ambush fiend that tears open a telegraphed
 * crimson shadow-rift, blinks across the flank (never telefragging: strictly >= 135px from Barnaby),
 * detonates an X-shaped hell-ember cross at departure, and snaps an ember burst on arrival.
 * Miniboss (Rakan-hiss the Cursed) chains 2 rapid shadow-blinks AND emits retaliatory spark-bolts!
 */
export const hellImpHandler: EnemyArchetypeHandler = {
  kind: 'hell_imp',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 34 : isElite ? 25 : 20),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1750 : isElite ? 480 : 185),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.hell_imp,
  getInitialFireCooldown: () => 0.95 + Math.random() * 0.65,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 118 + Math.random() * 120),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    const p = ctx.world.player;
    if (!e.dashState) {
      e.dashState = 'approach';
      e.dashTimer = 1.05 + Math.random() * 0.55;
      e.dashChainLeft = 0;
    }

    // Ambient brimstone hellfire sparks while hovering in the Ashen Sanctum
    e.sparkleTimer = (e.sparkleTimer ?? 0) - dt;
    if (e.sparkleTimer <= 0 && e.y > 16) {
      e.sparkleTimer = e.dashState === 'telegraph' ? 0.05 : 0.14;
      spawnParticle(
        ctx.world,
        e.x + (Math.random() - 0.5) * 20,
        e.y + (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 34,
        -24 - Math.random() * 26,
        e.isMiniboss ? 3.2 : 2.3,
        0.34,
        e.isTier2
          ? e.dashState === 'telegraph' ? '#F5D0FE' : '#A855F7'
          : e.dashState === 'telegraph' ? '#FCA5A5' : '#DC2626'
      );
    }

    const pickSafeBlinkDestination = () => {
      const side = Math.random() < 0.5 ? 1 : -1;
      const flankAngle = Math.atan2(e.y - p.y, e.x - p.x) + side * (0.95 + Math.random() * 0.65);
      const desiredDist = e.isMiniboss ? 255 + Math.random() * 70 : 270 + Math.random() * 80;
      let tx = Math.max(66, Math.min(WORLD_W - 66, p.x + Math.cos(flankAngle) * desiredDist));
      let ty = Math.max(66, Math.min(WORLD_H - 96, p.y + Math.sin(flankAngle) * desiredDist));
      // Hard safety guarantee: never blink within 245px of Barnaby (zero point-blank wing clip)
      const dToPlayer = Math.hypot(tx - p.x, ty - p.y) || 1;
      if (dToPlayer < 245) {
        const pushAngle = Math.atan2(ty - p.y, tx - p.x);
        tx = Math.max(66, Math.min(WORLD_W - 66, p.x + Math.cos(pushAngle) * 255));
        ty = Math.max(66, Math.min(WORLD_H - 96, p.y + Math.sin(pushAngle) * 255));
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
      const flutter = Math.sin(e.stateTimer * 6.8 + e.id) * 96 * e.orbitDir;
      const chaseSpeed = e.isMiniboss ? 215 : 148;
      const radialPush = dist < 175 ? -chaseSpeed * 0.55 : chaseSpeed;
      const desiredVx = (dx / dist) * radialPush + perpX * flutter;
      const desiredVy = (dy / dist) * radialPush + perpY * flutter;
      e.vx += (desiredVx - e.vx) * Math.min(1, 5.8 * dt);
      e.vy += (desiredVy - e.vy) * Math.min(1, 5.8 * dt);
      e.angle = angleToPlayer;
      e.dashTimer = (e.dashTimer ?? 1) - dt;

      if (canFire && e.y > 42 && e.x > 42 && e.x < WORLD_W - 42 && e.dashTimer <= 0) {
        if (!tryClaimMobTelegraphWindow(ctx.world, e, 0.34)) {
          e.dashTimer = 0.26 + Math.random() * 0.2;
        } else {
          e.dashState = 'telegraph';
          e.dashTimer = e.isMiniboss ? 0.58 : 0.68;
          e.telegraphTimer = e.dashTimer;
          e.dashChainLeft = e.isMiniboss ? 1 : e.isTier2 ? 1 : 0;
          pickSafeBlinkDestination();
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
        const atk = getScaledEnemyAttack('imp_ember', e.level, e.isElite || Boolean(e.isMiniboss));

        const isVoid = Boolean(e.isTier2);
        const crossStyle: EnemyBulletStyle = isVoid ? 'void_star' : 'hell_ember';
        const arrivalStyle: EnemyBulletStyle = isVoid ? 'void_shard' : 'hell_ember';
        const crossSpokes = e.isMiniboss ? 6 : 4;
        const crossStart = Math.PI * 0.25;
        for (let k = 0; k < crossSpokes; k += 1) {
          const a = crossStart + (k / crossSpokes) * Math.PI * 2;
          spawnEnemyBullet(ctx.world, oldX, oldY, a, e.isMiniboss ? 195 : 175, ENEMY_BULLET_RADII[crossStyle], crossStyle, atk, 3.6);
        }
        spawnBlastRing(ctx.world, oldX, oldY, e.isMiniboss ? 54 : 40, isVoid ? '#A855F7' : '#DC2626', false);
        spawnExplosionParticles(ctx.world, oldX, oldY, isVoid ? '#C084FC' : '#DC2626', 10);

        let destX = e.blinkTargetX ?? e.x;
        let destY = e.blinkTargetY ?? e.y;
        const arrivalDist = Math.hypot(destX - p.x, destY - p.y) || 1;
        if (arrivalDist < 235) {
          const away = Math.atan2(destY - p.y, destX - p.x);
          destX = Math.max(60, Math.min(WORLD_W - 60, p.x + Math.cos(away) * 245));
          destY = Math.max(60, Math.min(WORLD_H - 86, p.y + Math.sin(away) * 245));
        }
        e.x = destX;
        e.y = destY;
        spawnBlastRing(ctx.world, e.x, e.y, e.isMiniboss ? 48 : 34, isVoid ? '#F5D0FE' : '#FCA5A5', false);
        spawnExplosionParticles(ctx.world, e.x, e.y, isVoid ? '#E879F9' : '#FCA5A5', 10);

        const arrivalAim = Math.atan2(p.y - e.y, p.x - e.x);
        const offsets = e.isMiniboss ? [-0.4, -0.2, 0, 0.2, 0.4] : e.isElite || isVoid ? [-0.26, 0, 0.26] : [-0.24, 0, 0.24];
        for (const off of offsets) {
          spawnEnemyBullet(ctx.world, e.x, e.y, arrivalAim + off, e.isMiniboss ? 220 : isVoid ? 210 : 195, ENEMY_BULLET_RADII[arrivalStyle], arrivalStyle, atk, 3.8);
        }

        if ((e.dashChainLeft ?? 0) > 0) {
          e.dashChainLeft = (e.dashChainLeft ?? 1) - 1;
          e.dashState = 'telegraph';
          e.dashTimer = 0.56;
          e.telegraphTimer = 0.56;
          pickSafeBlinkDestination();
          e.telegraphAngle = Math.atan2(
            (e.blinkTargetY ?? e.y) - e.y,
            (e.blinkTargetX ?? e.x) - e.x
          );
        } else {
          e.dashState = 'dodge';
          e.dashTimer = 0.48;
          const side = Math.random() < 0.5 ? 1 : -1;
          const perpAngle = arrivalAim + side * Math.PI * 0.56;
          const dodgeSpd = e.isMiniboss ? 290 : 225;
          e.dashVx = Math.cos(perpAngle) * dodgeSpd;
          e.dashVy = Math.sin(perpAngle) * dodgeSpd;
          e.orbitDir = side;
        }
      }
    } else {
      e.vx = (e.dashVx ?? 0) * Math.max(0.2, (e.dashTimer ?? 0) / 0.48);
      e.vy = (e.dashVy ?? 0) * Math.max(0.2, (e.dashTimer ?? 0) / 0.48);
      e.angle = angleToPlayer;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      if (e.dashTimer <= 0) {
        e.dashState = 'approach';
        e.dashTimer = e.isMiniboss ? 1.25 : 1.95 + Math.random() * 0.65;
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
    const isVoid = Boolean(e.isTier2);
    ctx.save();
    const auraPulse = 1 + Math.sin(totalTime * 11 + e.id) * 0.1;
    const auraR = (e.radius + 9) * auraPulse;
    const auraGrad = ctx.createRadialGradient(e.x, e.y, 4, e.x, e.y, auraR);
    auraGrad.addColorStop(0, isVoid ? 'rgba(217, 174, 88, 0.24)' : 'rgba(220, 38, 38, 0.34)');
    auraGrad.addColorStop(1, isVoid ? 'rgba(15, 23, 42, 0)' : 'rgba(127, 29, 29, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(e.x, e.y, auraR, 0, Math.PI * 2);
    ctx.fill();

    if (e.dashState === 'telegraph' && e.telegraphTimer > 0 && e.blinkTargetX !== undefined && e.blinkTargetY !== undefined) {
      const maxT = e.isMiniboss ? 0.58 : 0.68;
      const prog = 1 - Math.min(1, e.telegraphTimer / maxT);
      const tx = e.blinkTargetX;
      const ty = e.blinkTargetY;

      ctx.strokeStyle = isVoid ? `rgba(216, 180, 254, ${0.46 + prog * 0.5})` : `rgba(248, 113, 113, ${0.42 + prog * 0.52})`;
      ctx.lineWidth = e.isMiniboss ? 3.0 : 2.2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      const xLen = 14 + prog * 14;
      ctx.strokeStyle = isVoid ? `rgba(245, 208, 254, ${0.5 + prog * 0.45})` : `rgba(252, 165, 165, ${0.48 + prog * 0.45})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(e.x - xLen, e.y - xLen);
      ctx.lineTo(e.x + xLen, e.y + xLen);
      ctx.moveTo(e.x + xLen, e.y - xLen);
      ctx.lineTo(e.x - xLen, e.y + xLen);
      ctx.stroke();

      const sigilR = Math.max(12, (e.radius + 16) * (1.25 - prog * 0.45));
      ctx.fillStyle = isVoid ? `rgba(147, 51, 234, ${0.16 + prog * 0.24})` : `rgba(185, 28, 28, ${0.14 + prog * 0.24})`;
      ctx.beginPath();
      ctx.arc(tx, ty, sigilR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isVoid ? `rgba(245, 208, 254, ${0.6 + prog * 0.38})` : `rgba(254, 202, 202, ${0.58 + prog * 0.4})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(tx, ty, sigilR, 0, Math.PI * 2);
      ctx.stroke();

      const d = sigilR * 0.48;
      ctx.beginPath();
      ctx.moveTo(tx, ty - d);
      ctx.lineTo(tx + d, ty);
      ctx.lineTo(tx, ty + d);
      ctx.lineTo(tx - d, ty);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawW = e.isMiniboss ? 128 : e.isElite ? 96 : 80;
    const drawH = drawW * aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 4.5);
    const hit = computeHitJolt(e);
    const isBlinking = e.dashState === 'telegraph';
    const beatSin = Math.sin(totalTime * 17.5 + e.id * 1.9);
    const wobble = isBlinking ? Math.sin(totalTime * 42) * 0.05 : Math.sin(totalTime * 16 + e.id) * 0.08;
    // Dramatic rift squeeze right before shadow-blink teleport!
    const riftSquishX = isBlinking ? 0.68 + Math.sin(totalTime * 36) * 0.06 : 1 + beatSin * 0.09;
    const riftSquishY = isBlinking ? 1.24 : 1 - beatSin * 0.045;

    ctx.rotate(e.angle - Math.PI / 2 + wobble);
    ctx.translate(hit.jitterX, rec.kickY + beatSin * 1.5);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * riftSquishX,
      spawnS * rec.scaleY * hit.scaleY * riftSquishY
    );

    if (!isBlinking) {
      drawWingbeatWhoosh(ctx, drawW * 0.46, -drawH * 0.04, beatSin, e.isTier2 ? 'rgba(192, 132, 252, 0.5)' : 'rgba(239, 68, 68, 0.46)', 2.1);
    }

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    const impFrame = (e.recoilTimer ?? 0) > 0 || isBlinking ? 2 : beatSin > 0 ? 1 : 0;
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
      impFrame
    );

    if (isBlinking) {
      ctx.strokeStyle = e.isTier2 ? 'rgba(245, 208, 254, 0.9)' : 'rgba(254, 240, 138, 0.85)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(0, -drawH * 0.52);
      ctx.lineTo(0, drawH * 0.52);
      ctx.stroke();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.86, rec.flashFrac, e.isTier2 ? '#C084FC' : '#EF4444', e.isMiniboss ? 13 : 9);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.2 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#B91C1C';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  },
};

/**
 * Iron-Maw Gargoyle: Gothic stone-and-iron cathedral brute firing Crossing Twin-Scythe
 * Bone-Cleavers that scissor across Barnaby's flight lane. Elites AND Miniboss (The Scratcher)
 * fire tethered Cathedral Chain-Hooks to yank Barnaby into close-quarters cleaver range!
 */
export const hellGargoyleHandler: EnemyArchetypeHandler = {
  kind: 'hell_gargoyle',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 40 : isElite ? 31 : 26),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1900 : isElite ? 580 : 285),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.hell_gargoyle,
  getInitialFireCooldown: () => 1.2 + Math.random() * 0.65,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 114 + Math.random() * 102),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    // Tier-2 Gargoyles (Endless Dark) also wield a faster Cathedral Chain-Hook!
    const canHook = Boolean(e.isMiniboss || e.isElite || e.isTier2);

    // Ambient dark ash & glowing crimson stone-crack embers
    e.sparkleTimer = (e.sparkleTimer ?? 0) - dt;
    if (e.sparkleTimer <= 0 && e.y > 16) {
      e.sparkleTimer = e.isMiniboss ? 0.1 : 0.18;
      spawnParticle(
        ctx.world,
        e.x + (Math.random() - 0.5) * 32,
        e.y + (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 20,
        14 + Math.random() * 20,
        2.5,
        0.42,
        Math.random() < 0.5 ? '#DC2626' : '#A8A29E'
      );
    }

    // Initialize hook cadence on Elites, Miniboss & T2 veterans ("AHHH... FRESH KIBBLE!")
    if (canHook && !e.dashState) {
      e.dashState = 'approach';
      e.dashTimer = e.isMiniboss ? 1.85 : e.isTier2 ? 2.25 : 3.2;
      e.hookCycleCount = 0;
      if (e.isMiniboss) {
        spawnFloatingText(ctx.world, e.x, Math.max(85, e.y + 42), 'AHHH... FRESH KIBBLE!', '#FCA5A5', 1.32);
        soundEngine.playCleaverSlash();
      }
    }

    // Cathedral Chain-Hook telegraph -> launches fast tethered claw projectile that yanks Barnaby in!
    if (canHook && e.dashState === 'hook_telegraph') {
      e.vx *= 0.8;
      e.vy *= 0.8;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.telegraphTimer = Math.max(0, e.dashTimer);
      if ((e.dashTimer ?? 0) > (e.isTier2 ? 0.14 : 0.18)) {
        e.telegraphAngle = angleToPlayer;
      }
      e.angle = e.telegraphAngle;
      if ((e.dashTimer ?? 0) <= 0) {
        e.dashState = 'hook_active';
        e.dashTimer = e.isMiniboss ? 1.35 : e.isTier2 ? 1.05 : 1.18;
        e.hookBurstRemaining = Math.max(0, (e.hookBurstRemaining ?? 1) - 1);
        e.hookLatched = false;
        const hookAtk = getScaledEnemyAttack('gargoyle_lance', e.level, true);
        const hookSpeed = e.isTier2
          ? e.isMiniboss ? 1060 : 980
          : e.isMiniboss ? 940 : 840;
        ctx.world.activeHooks.push({
          id: ctx.world.nextHookId++,
          ownerEnemyId: e.id,
          x: e.x + Math.cos(e.telegraphAngle) * 28,
          y: e.y + Math.sin(e.telegraphAngle) * 28,
          vx: Math.cos(e.telegraphAngle) * hookSpeed,
          vy: Math.sin(e.telegraphAngle) * hookSpeed,
          angle: e.telegraphAngle,
          speed: hookSpeed,
          maxRange: e.isMiniboss ? 600 : e.isTier2 ? 540 : 460,
          traveled: 0,
          state: 'extending',
          pullTimer: 0,
          damage: Math.round(hookAtk.damage * (e.isMiniboss ? 0.85 : 0.72)),
          accuracy: hookAtk.accuracy,
        });
        soundEngine.playCleaverSlash();
        spawnExplosionParticles(ctx.world, e.x, e.y, '#FCA5A5', 9);
      }
      e.x = Math.max(54, Math.min(WORLD_W - 54, e.x + e.vx * dt));
      e.y = Math.max(54, Math.min(WORLD_H - 68, e.y + e.vy * dt));
      return 'keep';
    }

    if (canHook && e.dashState === 'hook_active') {
      e.vx *= 0.85;
      e.vy *= 0.85;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.angle = angleToPlayer;
      const hasLiveHook = ctx.world.activeHooks.some((h) => h.ownerEnemyId === e.id);
      if (!hasLiveHook || (e.dashTimer ?? 0) <= 0) {
        const distToPlayer = Math.hypot(ctx.world.player.x - e.x, ctx.world.player.y - e.y);
        if (e.hookLatched || distToPlayer < 235) {
          const atk = getScaledEnemyAttack('gargoyle_lance', e.level, true);
          const punishStyle: EnemyBulletStyle = e.isTier2 ? 'void_lance' : 'bone_lance';
          const sweepSpan = e.isMiniboss ? [-1, 0, 1] : [-0.75, 0.75];
          for (const k of sweepSpan) {
            spawnEnemyBullet(ctx.world, e.x, e.y, angleToPlayer + k * 0.26, 232, ENEMY_BULLET_RADII[punishStyle], punishStyle, atk, 3.8);
          }
          soundEngine.playCleaverSlash();
          e.hookBurstRemaining = 0;
        }
        // Follow-up hook burst (2 consecutive for minibosses, single clean hook for elites/T2) if prior hook missed
        if (!e.hookLatched && (e.hookBurstRemaining ?? 0) > 0 && canFire) {
          e.dashState = 'hook_telegraph';
          e.dashTimer = e.isTier2 ? 0.36 : 0.4;
          e.telegraphTimer = e.dashTimer;
          e.telegraphAngle = angleToPlayer;
        } else {
          e.hookBurstRemaining = 0;
          e.hookLatched = false;
          e.dashState = 'approach';
          e.dashTimer = e.isMiniboss ? 2.4 : e.isTier2 ? 2.9 : 3.7;
          e.targetY = 128 + Math.random() * 90;
        }
      }
      e.x = Math.max(54, Math.min(WORLD_W - 54, e.x + e.vx * dt));
      e.y = Math.max(54, Math.min(WORLD_H - 68, e.y + e.vy * dt));
      return 'keep';
    }

    if (e.isMiniboss && e.dashState === 'telegraph') {
      e.vx *= 0.82;
      e.vy *= 0.82;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.telegraphTimer = Math.max(0, e.dashTimer);
      if ((e.dashTimer ?? 0) > 0.22) {
        e.telegraphAngle = angleToPlayer;
      }
      e.angle = e.telegraphAngle;
      if ((e.dashTimer ?? 0) <= 0) {
        e.dashState = 'lunge';
        e.dashTimer = 0.46;
        const chargeSpd = 545;
        e.dashVx = Math.cos(e.telegraphAngle) * chargeSpd;
        e.dashVy = Math.sin(e.telegraphAngle) * chargeSpd;
        e.vx = e.dashVx;
        e.vy = e.dashVy;
        soundEngine.playCleaverSlash();
        spawnExplosionParticles(ctx.world, e.x, e.y, '#FEF3C7', 10);
      }
      e.x = Math.max(54, Math.min(WORLD_W - 54, e.x + e.vx * dt));
      e.y = Math.max(54, Math.min(WORLD_H - 68, e.y + e.vy * dt));
      return 'keep';
    }

    if (e.isMiniboss && e.dashState === 'lunge') {
      e.vx = e.dashVx ?? 0;
      e.vy = e.dashVy ?? 0;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.angle = e.telegraphAngle;
      e.x = Math.max(54, Math.min(WORLD_W - 54, e.x + e.vx * dt));
      e.y = Math.max(54, Math.min(WORLD_H - 68, e.y + e.vy * dt));
      if ((e.dashTimer ?? 0) <= 0) {
        // Release 5-shard Bone-Lance crescent slash on cleaver-charge finish!
        const atk = getScaledEnemyAttack('gargoyle_lance', e.level, true);
        for (let k = -2; k <= 2; k += 1) {
          spawnEnemyBullet(
            ctx.world,
            e.x,
            e.y,
            angleToPlayer + k * 0.22,
            230,
            ENEMY_BULLET_RADII.bone_lance,
            'bone_lance',
            atk,
            4.0
          );
        }
        e.dashState = 'approach';
        e.dashTimer = 2.5;
        e.targetY = 128 + Math.random() * 90;
      }
      return 'keep';
    }

    const dy = e.targetY - e.y;
    e.vy = Math.abs(dy) > 4 ? Math.max(-72, Math.min(82, dy * 1.9)) : 0;
    const cruiseSpeed = e.isMiniboss ? 102 : 70;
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

    if (canFire && e.y > 36 && e.x > 30 && e.x < WORLD_W - 30 && e.y < WORLD_H - 30) {
      if (canHook) {
        e.dashTimer = (e.dashTimer ?? 2.4) - dt;
        if (e.dashTimer <= 0) {
          if (!tryClaimMobTelegraphWindow(ctx.world, e, 0.38)) {
            e.dashTimer = 0.32 + Math.random() * 0.2;
          } else {
            e.hookCycleCount = (e.hookCycleCount ?? 0) + 1;
            const useHook = !e.isMiniboss || e.hookCycleCount % 2 === 1;
            if (useHook) {
              e.dashState = 'hook_telegraph';
              e.dashTimer = e.isTier2 ? 0.5 : e.isMiniboss ? 0.56 : 0.6;
              e.telegraphTimer = e.dashTimer;
              e.telegraphAngle = angleToPlayer;
              e.hookBurstRemaining = e.isMiniboss ? 2 : 1;
              e.hookLatched = false;
              if (e.isMiniboss && (e.hookCycleCount === 1 || e.hookCycleCount % 4 === 1)) {
                spawnFloatingText(ctx.world, e.x, e.y - 34, 'CLAW HOOK!', '#FCA5A5', 1.15);
              }
            } else {
              e.dashState = 'telegraph';
              e.dashTimer = 0.52;
              e.telegraphTimer = 0.52;
              e.telegraphAngle = angleToPlayer;
            }
            return 'keep';
          }
        }
      }

      e.fireCooldown -= dt;
      // Brief curved bone-scythe arc windup telegraph before throwing predictive crossing cleavers
      // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
      const cleaverSpd = e.isMiniboss ? 286 : 268;
      if (e.fireCooldown <= 0.38 && e.telegraphTimer === 0) {
        e.telegraphTimer = 0.38;
        e.telegraphAngle = computeLeadAngle(e, ctx.world, cleaverSpd, 0.8);
      }
      if (e.telegraphTimer > 0 && (!e.dashState || e.dashState === 'approach')) {
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
        if (e.telegraphTimer > 0.16) {
          e.telegraphAngle = computeLeadAngle(e, ctx.world, cleaverSpd, 0.8);
        }
      }

      if (e.fireCooldown <= 0) {
        e.telegraphTimer = 0;
        e.spiralAngle += 1;
        e.fireCooldown = e.isMiniboss
          ? 1.65
          : Math.max(1.75, 2.2 - ctx.world.wave * 0.08);
        const atk = getScaledEnemyAttack('gargoyle_lance', e.level, e.isElite || Boolean(e.isMiniboss));
        const spd = cleaverSpd;
        const p = ctx.world.player;
        const distToPlayer = Math.hypot(p.x - e.x, p.y - e.y);
        const travelSec = Math.min(1.45, distToPlayer / (spd * 1.1));
        const predX = Math.max(40, Math.min(WORLD_W - 40, p.x + p.vx * travelSec * 0.82));
        const predY = Math.max(60, Math.min(WORLD_H - 40, p.y + p.vy * travelSec * 0.82));
        const aim = Math.atan2(predY - e.y, predX - e.x);
        const perpX = -Math.sin(aim);
        const perpY = Math.cos(aim);

        const isVoid = Boolean(e.isTier2);
        const cleaverStyle: EnemyBulletStyle = isVoid ? 'void_lance' : 'bone_lance';
        const pairs = e.isMiniboss ? [1, 2] : [1];
        for (const pIdx of pairs) {
          const offsetLat = 24 + pIdx * 12;
          const inwardAngle =
            pIdx === 1
              ? Math.max(0.06, Math.min(0.18, Math.atan2(offsetLat, Math.max(180, distToPlayer))))
              : 0.23;
          const pairSpd = pIdx === 1 ? spd : spd * 0.92;
          spawnEnemyBullet(ctx.world, e.x - perpX * offsetLat, e.y - perpY * offsetLat, aim + inwardAngle, pairSpd, ENEMY_BULLET_RADII[cleaverStyle], cleaverStyle, atk, 4.2);
          spawnEnemyBullet(ctx.world, e.x + perpX * offsetLat, e.y + perpY * offsetLat, aim - inwardAngle, pairSpd, ENEMY_BULLET_RADII[cleaverStyle], cleaverStyle, atk, 4.2);
        }
        // Elites, Miniboss, Void T2, and alternating regular Gargoyle volleys cleave down the predictive center seam
        if (e.isElite || e.isMiniboss || isVoid || Math.floor(e.spiralAngle) % 2 === 1) {
          const centerStyle: EnemyBulletStyle = isVoid ? 'void_shard' : 'bone_lance';
          spawnEnemyBullet(ctx.world, e.x + Math.cos(aim) * 18, e.y + Math.sin(aim) * 18, aim, spd * 1.04, ENEMY_BULLET_RADII[centerStyle], centerStyle, atk, 4.2);
        }
        soundEngine.playCleaverSlash();
      }
    }
    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawUnderlay(ctx, e, totalTime) {
    const isVoid = Boolean(e.isTier2);
    ctx.save();
    const glowR = e.radius + 10 + Math.sin(totalTime * 6 + e.id) * 2.5;
    const g = ctx.createRadialGradient(e.x, e.y, 4, e.x, e.y, glowR);
    g.addColorStop(0, isVoid ? 'rgba(217, 174, 88, 0.22)' : 'rgba(185, 28, 28, 0.28)');
    g.addColorStop(1, 'rgba(28, 25, 23, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(e.x, e.y, glowR, 0, Math.PI * 2);
    ctx.fill();

    if (e.telegraphTimer > 0) {
      if (e.dashState === 'hook_telegraph') {
        const maxT = isVoid ? 0.5 : e.isMiniboss ? 0.56 : 0.6;
        const prog = 1 - Math.min(1, e.telegraphTimer / maxT);
        const hookLen = e.isMiniboss ? 520 : isVoid ? 480 : 400;
        const endX = e.x + Math.cos(e.telegraphAngle) * hookLen;
        const endY = e.y + Math.sin(e.telegraphAngle) * hookLen;
        ctx.strokeStyle = isVoid ? `rgba(216, 180, 254, ${0.52 + prog * 0.45})` : `rgba(248, 113, 113, ${0.48 + prog * 0.48})`;
        ctx.lineWidth = e.isMiniboss ? 3.2 : 2.5;
        ctx.setLineDash([14, 7]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.setLineDash([]);
        const tipX = e.x + Math.cos(e.telegraphAngle) * (76 + prog * 170);
        const tipY = e.y + Math.sin(e.telegraphAngle) * (76 + prog * 170);
        ctx.strokeStyle = isVoid ? '#F5D0FE' : '#FEF3C7';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 10, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.dashState === 'telegraph') {
        ctx.strokeStyle = 'rgba(254, 243, 199, 0.85)';
        ctx.lineWidth = 4.2;
        ctx.setLineDash([12, 6]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(e.telegraphAngle) * 300, e.y + Math.sin(e.telegraphAngle) * 300);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        const prog = 1 - Math.min(1, e.telegraphTimer / 0.32);
        const arcR = e.radius + 14 + prog * 8;
        ctx.strokeStyle = isVoid ? `rgba(245, 208, 254, ${0.46 + prog * 0.48})` : `rgba(254, 243, 199, ${0.42 + prog * 0.5})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(e.x, e.y, arcR, e.telegraphAngle - 0.85, e.telegraphAngle + 0.85);
        ctx.stroke();
      }
    }
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawW = e.isMiniboss ? 156 : e.isElite ? 120 : 100;
    const drawH = drawW * aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 6);
    const hit = computeHitJolt(e);
    const isLunging = e.dashState === 'lunge';
    const isWindingUp = e.telegraphTimer > 0;
    const beatSin = Math.sin(totalTime * 8.2 + e.id);
    const rot = isLunging
      ? e.angle - Math.PI / 2
      : Math.max(-0.22, Math.min(0.22, -e.vx * 0.0022)) + Math.sin(totalTime * 3.1 + e.id) * 0.03;

    ctx.rotate(rot);
    ctx.translate(hit.jitterX, rec.kickY + (isWindingUp ? -4 : beatSin * 2));
    const stretchX = isLunging ? 0.88 : isWindingUp ? 1.1 : 1 + beatSin * 0.055;
    const stretchY = isLunging ? 1.18 : isWindingUp ? 0.9 : 1 - beatSin * 0.035;
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * stretchX,
      spawnS * rec.scaleY * hit.scaleY * stretchY
    );

    drawWingbeatWhoosh(ctx, drawW * 0.48, -drawH * 0.08, beatSin, e.isTier2 ? 'rgba(192, 132, 252, 0.48)' : 'rgba(220, 38, 38, 0.42)', 2.6);

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    const gargoyleFrame =
      isLunging || (e.recoilTimer ?? 0) > 0 ? 2 : isWindingUp ? 1 : 0;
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
      gargoyleFrame
    );

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.88, rec.flashFrac, e.isTier2 ? '#C084FC' : '#DC2626', e.isMiniboss ? 16 : 12);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#57534E';
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },
};

/**
 * Blood-Sigil Warlock: Levitating gothic Sphynx occultist surrounded by a rotating crimson-gold
 * ritual pentagram. Zero recycled sniper lasers — instead manifests delayed Blood-Sigil Rune Seals
 * beneath Barnaby while weaving counter-twisting sinusoidal Crimson Bolt curses!
 * Miniboss (Arch-Tabby Mal-feline): conjures triangular 3-seal rituals + twin braided occult waves!
 */
export const hellWarlockHandler: EnemyArchetypeHandler = {
  kind: 'hell_warlock',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 34 : isElite ? 25 : 21),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1850 : isElite ? 540 : 260),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.hell_warlock,
  getInitialFireCooldown: () => 1.2 + Math.random() * 0.8,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 86 + Math.random() * 90),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    // Ambient rising crimson rune motes
    e.sparkleTimer = (e.sparkleTimer ?? 0) - dt;
    if (e.sparkleTimer <= 0 && e.y > 16) {
      e.sparkleTimer = e.telegraphTimer > 0 ? 0.05 : 0.14;
      const a = Math.random() * Math.PI * 2;
      const r = e.radius + 8;
      spawnParticle(
        ctx.world,
        e.x + Math.cos(a) * r,
        e.y + Math.sin(a) * r,
        Math.cos(a) * 14,
        -22 - Math.random() * 20,
        2.4,
        0.38,
        e.isTier2
          ? e.telegraphTimer > 0 ? '#F5D0FE' : '#C084FC'
          : e.telegraphTimer > 0 ? '#FEF08A' : '#EF4444'
      );
    }

    if (e.telegraphTimer > 0) {
      e.vx *= 0.84;
      e.vy *= 0.84;
    } else {
      const dx = e.targetX - e.x;
      const dy = e.targetY - e.y;
      const cap = e.isMiniboss ? 180 : 134;
      e.vx = Math.max(-cap, Math.min(cap, dx * 2.2));
      e.vy = Math.max(-cap, Math.min(cap, dy * 2.2));
    }

    e.x =
      isFlanker && e.stateTimer <= 0.7
        ? e.x + e.vx * dt
        : Math.max(54, Math.min(WORLD_W - 54, e.x + e.vx * dt));
    e.y = isFlanker
      ? Math.max(46, Math.min(WORLD_H - 64, e.y + e.vy * dt))
      : Math.min(WORLD_H * 0.45, e.y + e.vy * dt);
    e.angle = angleToPlayer;

    if (canFire && e.y > 30 && e.x > 28 && e.x < WORLD_W - 28 && e.y < WORLD_H - 28) {
      e.fireCooldown -= dt;
      // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
      if (e.fireCooldown <= 0.54 && e.telegraphTimer === 0) {
        e.telegraphTimer = 0.54;
        e.telegraphAngle = angleToPlayer;
      }
      if (e.telegraphTimer > 0) {
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
      }
      if (e.fireCooldown <= 0) {
        e.fireCooldown = e.isMiniboss
          ? 2.35
          : Math.max(3.2, 4.0 - ctx.world.wave * 0.08);
        const base = angleToPlayer;
        e.telegraphTimer = 0;
        const boltAtk = getScaledEnemyAttack('warlock_bolt', e.level, e.isElite || Boolean(e.isMiniboss));
        const runeAtk = getScaledEnemyAttack('warlock_rune', e.level, e.isElite || Boolean(e.isMiniboss));
        const spd = Math.min(255, 205 + e.level * 1.2);
        const perpX = -Math.sin(base);
        const perpY = Math.cos(base);

        const isVoid = Boolean(e.isTier2);
        const curseStyle: EnemyBulletStyle = isVoid ? 'void_shard' : 'crimson_bolt';
        const braidPairs = e.isMiniboss ? 2 : 1;
        for (let bIdx = 0; bIdx < braidPairs; bIdx += 1) {
          // Primary pair shares a single centerline (lat=0, fanOff=0) so the two bolts weave
          // as a crisp symmetric double-helix instead of diverging into pinched mini double-weaves
          // that linger across the center lane. Miniboss outer pair fans wide onto the flanks.
          const lat = bIdx === 0 ? 0 : 10;
          const fanOff = bIdx === 0 ? 0 : 0.28;
          const waveAmp = bIdx === 0 ? 46 : 34;
          const waveFreq = bIdx === 0 ? 3.8 : 3.6;
          spawnEnemyBullet(ctx.world, e.x - perpX * lat, e.y - perpY * lat, base - fanOff, spd, ENEMY_BULLET_RADII[curseStyle], curseStyle, boltAtk, 4.2, undefined, { amp: waveAmp, freq: waveFreq, phase: 0 });
          spawnEnemyBullet(ctx.world, e.x + perpX * lat, e.y + perpY * lat, base + fanOff, spd, ENEMY_BULLET_RADII[curseStyle], curseStyle, boltAtk, 4.2, undefined, { amp: waveAmp, freq: waveFreq, phase: Math.PI });
        }

        e.spiralAngle += 1;
        const px = Math.max(96, Math.min(WORLD_W - 96, ctx.world.player.x + ctx.world.player.vx * 0.3));
        const py = Math.max(210, Math.min(WORLD_H - 76, ctx.world.player.y + ctx.world.player.vy * 0.3));
        if (e.isMiniboss) {
          if (ctx.world.runeSeals.length <= 2) {
            ctx.world.runeSeals.push(
              { x: px, y: py, radius: 54, age: 0, duration: 1.32, damage: runeAtk.damage, accuracy: runeAtk.accuracy },
              { x: Math.max(92, Math.min(WORLD_W - 92, px - 142)), y: Math.max(200, Math.min(WORLD_H - 72, py - 48)), radius: 48, age: 0, duration: 1.32, damage: runeAtk.damage, accuracy: runeAtk.accuracy },
              { x: Math.max(92, Math.min(WORLD_W - 92, px + 142)), y: Math.max(200, Math.min(WORLD_H - 72, py - 48)), radius: 48, age: 0, duration: 1.32, damage: runeAtk.damage, accuracy: runeAtk.accuracy }
            );
          }
        } else if (e.isElite || isVoid) {
          if (ctx.world.runeSeals.length < 3) {
            const side = ctx.world.player.x > WORLD_W * 0.5 ? -1 : 1;
            ctx.world.runeSeals.push(
              { x: px, y: py, radius: 50, age: 0, duration: 1.38, damage: runeAtk.damage, accuracy: runeAtk.accuracy },
              isVoid
                ? {
                    x: Math.max(96, Math.min(WORLD_W - 96, px + side * 155)),
                    y: Math.max(200, Math.min(WORLD_H - 76, py - 36)),
                    radius: 84,
                    age: 0,
                    duration: 1.95,
                    damage: Math.round(runeAtk.damage * 0.72),
                    accuracy: runeAtk.accuracy,
                    isVoidWell: true,
                    pullStrength: 96,
                  }
                : { x: Math.max(92, Math.min(WORLD_W - 92, px + side * 150)), y: Math.max(200, Math.min(WORLD_H - 72, py - 36)), radius: 46, age: 0, duration: 1.38, damage: runeAtk.damage, accuracy: runeAtk.accuracy }
            );
          }
        } else if (Math.floor(e.spiralAngle) % 2 === 1 && ctx.world.runeSeals.length < 3) {
          ctx.world.runeSeals.push({ x: px, y: py, radius: 46, age: 0, duration: 1.46, damage: runeAtk.damage, accuracy: runeAtk.accuracy });
        }

        spawnBlastRing(ctx.world, e.x, e.y, e.isMiniboss ? 64 : 46, isVoid ? '#C084FC' : '#DC2626', false);
        e.targetX = 120 + Math.random() * (WORLD_W - 240);
        e.targetY = 76 + Math.random() * 145;
      }
    }
    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawUnderlay(ctx, e, totalTime) {
    const isVoid = Boolean(e.isTier2);
    ctx.save();
    ctx.translate(e.x, e.y);
    const channeling = e.telegraphTimer > 0;
    const prog = channeling ? 1 - Math.min(1, e.telegraphTimer / 0.54) : 0;
    const spin = totalTime * (channeling ? 2.6 : 0.95) + e.id;
    const ringR = e.radius + (channeling ? 18 + prog * 6 : 13);

    ctx.rotate(spin);
    ctx.strokeStyle = channeling
      ? isVoid ? `rgba(245, 208, 254, ${0.58 + prog * 0.4})` : `rgba(254, 240, 138, ${0.55 + prog * 0.42})`
      : isVoid ? 'rgba(192, 132, 252, 0.52)' : 'rgba(220, 38, 38, 0.46)';
    ctx.lineWidth = channeling ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = channeling
      ? isVoid ? `rgba(192, 132, 252, ${0.65 + prog * 0.32})` : `rgba(239, 68, 68, ${0.62 + prog * 0.35})`
      : isVoid ? 'rgba(147, 51, 234, 0.45)' : 'rgba(185, 28, 28, 0.38)';
    ctx.lineWidth = channeling ? 1.8 : 1.2;
    ctx.beginPath();
    for (let k = 0; k <= 5; k += 1) {
      const idx = (k * 2) % 5;
      const a = (idx / 5) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * ringR;
      const py = Math.sin(a) * ringR;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    if (channeling) {
      const contractR = Math.max(8, ringR * (1.45 - prog * 0.95));
      ctx.strokeStyle = isVoid ? `rgba(232, 121, 249, ${0.44 + prog * 0.5})` : `rgba(252, 165, 165, ${0.4 + prog * 0.55})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, contractR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawH = e.isMiniboss ? 152 : e.isElite ? 118 : 100;
    const drawW = drawH / aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 4.5);
    const hit = computeHitJolt(e);
    const casting = e.telegraphTimer > 0;
    const sway = Math.sin(totalTime * 4.2 + e.id) * 0.06;
    const bobY = Math.sin(totalTime * 5.2 + e.id) * 3.8 + (casting ? -3.5 : 0);
    const swell = casting ? 0.06 + Math.sin(totalTime * 18) * 0.025 : 0;

    ctx.rotate(sway);
    ctx.translate(hit.jitterX, bobY + rec.kickY);
    ctx.scale(spawnS * rec.scaleX * hit.scaleX * (1 + swell), spawnS * rec.scaleY * hit.scaleY * (1 + swell));

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    const warlockFrame = (e.recoilTimer ?? 0) > 0 ? 2 : casting ? 1 : 0;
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
      warlockFrame
    );

    const orbitSpeed = casting ? 5.6 : 2.8;
    const orbitRx = drawW * 0.34;
    const orbitRy = drawH * 0.16;
    for (let k = 0; k < 2; k += 1) {
      const a = totalTime * orbitSpeed + e.id + k * Math.PI;
      const wx = Math.cos(a) * orbitRx;
      const wy = Math.sin(a) * orbitRy + drawH * 0.1;
      ctx.fillStyle = e.isTier2 ? 'rgba(168, 85, 247, 0.78)' : 'rgba(220, 38, 38, 0.72)';
      ctx.beginPath();
      ctx.arc(wx, wy, casting ? 5.2 : 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = e.isTier2 ? '#F5D0FE' : '#FEF3C7';
      ctx.beginPath();
      ctx.arc(wx, wy, casting ? 2.4 : 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.85, rec.flashFrac, e.isTier2 ? '#C084FC' : '#EF4444', e.isMiniboss ? 14 : 10);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#7F1D1D';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-10, -17);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-10, 17);
    ctx.closePath();
    ctx.fill();
  },
};

// ==================== ACT 4 BOSS: LORD PURR-DITION · THE CRIMSON SOVEREIGN ====================

export const bossPurrditionHandler: EnemyArchetypeHandler = {
  kind: 'boss_purrdition',
  isBoss: true,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: () => 72,
  getScoreValue: () => 5200,
  getBaseDropChance: () => ENEMY_DROP_RATES.boss_primary,
  getInitialFireCooldown: () => 1.35,

  initSpawn() {
    return {
      x: WORLD_W * 0.5,
      y: -98,
      vx: 0,
      vy: 62,
      targetX: WORLD_W * 0.5,
      targetY: 146,
      bossStepIndex: 0,
      bossLullTimer: 0,
      bossSpecialChatterCount: 0,
      bossSpecialChatterCooldown: 0,
    };
  },

  update(e, ctx, dt) {
    const world = ctx.world;
    const isVoid = Boolean(e.isTier2);
    const hpRatio = e.hp / e.maxHp;
    const nextPhase: 1 | 2 | 3 = hpRatio <= 0.34 ? 3 : hpRatio <= 0.67 ? 2 : 1;

    if ((e.bossSpecialChatterCooldown ?? 0) > 0) {
      e.bossSpecialChatterCooldown = Math.max(0, (e.bossSpecialChatterCooldown ?? 0) - dt);
    }

    const isBusyInAction =
      (e.hoseTimer ?? 0) > 0 ||
      e.telegraphTimer > 0 ||
      world.bossBeams.some((b) => b.ownerEnemyId === e.id);
    if (nextPhase > e.phase && !isBusyInAction) {
      e.phase = nextPhase;
      e.phaseShiftTimer = 1.05;
      e.hoseTimer = 0;
      e.telegraphTimer = 0;
      e.bossStepIndex = 0;
      e.bossLullTimer = 1.25;
      e.fireCooldown = 0.5;
      world.bossBeams = world.bossBeams.filter((b) => b.ownerEnemyId !== e.id);
      soundEngine.playBossHorn();
      world.shakeMagnitude = 12.5;
      spawnFloatingText(
        world,
        e.x,
        e.y + 76,
        isVoid
          ? e.phase === 2
            ? 'WRATH OF THE RIFT!'
            : 'VOID-CAGE SOVEREIGN!'
          : e.phase === 2
            ? 'WRATH OF THE SANCTUM!'
            : 'BONE-CAGE SOVEREIGN!',
        isVoid ? '#E879F9' : '#F87171',
        1.38
      );
    }

    // Majestic sovereign hover (plants near center-stage during Crimson Lightning Hose!)
    const isHosing = (e.hoseTimer ?? 0) > 0 || e.telegraphTimer > 0;
    const cruiseAmp = isHosing ? 90 : 300;
    const desiredX = WORLD_W * 0.5 + Math.sin(e.stateTimer * 0.58) * cruiseAmp;
    const desiredY = 146 + Math.sin(e.stateTimer * 1.1) * (isHosing ? 10 : 24);
    const prevX = e.x;
    const prevY = e.y;
    e.x += (desiredX - e.x) * Math.min(1, (isHosing ? 0.95 : 2.1) * dt);
    e.y += (desiredY - e.y) * Math.min(1, 2.1 * dt);
    e.vx = (e.x - prevX) / Math.max(0.001, dt);
    e.vy = (e.y - prevY) / Math.max(0.001, dt);
    e.angle = Math.PI / 2 + Math.cos(e.stateTimer * 0.58) * 0.07;

    if (e.y < 60) return 'keep';

    const prowX = e.x;
    const prowY = e.y + 42;
    const aimed = Math.atan2(world.player.y - prowY, world.player.x - prowX);

    // 1. Sovereign Flourish breathing lull (crimson ember aura crackles while wings settle)
    if ((e.bossLullTimer ?? 0) > 0) {
      e.bossLullTimer = Math.max(0, (e.bossLullTimer ?? 0) - dt);
      if (Math.random() < dt * 12) {
        const side = Math.random() < 0.5 ? -1 : 1;
        spawnParticle(
          world,
          e.x + side * 68,
          e.y + 6,
          side * 22,
          -26 - Math.random() * 24,
          3.2,
          0.35,
          '#FCA5A5',
          0.75,
          'spark'
        );
      }
      return 'keep';
    }

    // 2. Signature Special Attack: Sovereign Crimson Lightning Hose (Void-Touched upgrades to Void Astrolabe Hose + flanking Void Orbs!)
    if (e.telegraphTimer > 0) {
      e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
      if (Math.random() < dt * 28) {
        const a = Math.random() * Math.PI * 2;
        const dist = 26 + Math.random() * 40;
        spawnParticle(
          world,
          prowX + Math.cos(a) * dist,
          prowY + Math.sin(a) * dist,
          -Math.cos(a) * 115,
          -Math.sin(a) * 115,
          2.6,
          0.2,
          isVoid ? '#F5D0FE' : '#FEF08A',
          0.95,
          'spark'
        );
      }
      if (e.telegraphTimer === 0) {
        const hoseDur = e.phase === 3 ? 0.96 : e.phase === 2 ? 0.88 : 0.8;
        const sweepArc = e.phase === 3 ? 0.82 : e.phase === 2 ? 0.68 : 0.54; // 31° -> 39° -> 47°
        const dir = e.hoseSweepDir ?? 1;
        const baseA = e.hoseBaseAngle ?? aimed;
        const startA = baseA - sweepArc * 0.5 * dir;
        const endA = baseA + sweepArc * 0.5 * dir;
        const hoseAtk = getScaledEnemyAttack('purrdition_hose', e.level);

        if (isVoid && e.phase >= 2) {
          // T2 Signature Twist: Forked Twin Void-Astrolabe V-Beam matching his lightning-ribbed wings!
          const prongOffset = 0.34;
          for (const side of [-1, 1]) {
            world.bossBeams.push({
              ownerEnemyId: e.id,
              style: 'void_astrolabe',
              originOffsetX: side * 28,
              originOffsetY: 38,
              x: prowX + side * 28,
              y: prowY - 4,
              angle: startA + side * prongOffset,
              length: 980,
              halfWidth: e.phase === 3 ? 14 : 13,
              age: 0,
              duration: hoseDur,
              sweepStartAngle: startA + side * prongOffset,
              sweepEndAngle: endA + side * prongOffset,
              damage: Math.round(hoseAtk.damage * 0.82),
              accuracy: hoseAtk.accuracy,
            });
          }
        } else {
          world.bossBeams.push({
            ownerEnemyId: e.id,
            style: isVoid ? 'void_astrolabe' : 'crimson_lightning',
            originOffsetX: 0,
            originOffsetY: 42,
            x: prowX,
            y: prowY,
            angle: startA,
            length: 980,
            halfWidth: e.phase === 3 ? 23 : 20,
            age: 0,
            duration: hoseDur,
            sweepStartAngle: startA,
            sweepEndAngle: endA,
            damage: Math.round(hoseAtk.damage * 1.05),
            accuracy: hoseAtk.accuracy,
          });
        }

        // Void-Touched T2 twist: emit twin flanking Void-Orb pairs bracketing the sweeping astrolabe beam!
        if (isVoid) {
          const orbAtk = getScaledEnemyAttack('purrdition_nova', e.level);
          for (const off of [-0.78, -0.55, 0.55, 0.78]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              baseA + off,
              215,
              ENEMY_BULLET_RADII.void_orb,
              'void_orb',
              orbAtk
            );
          }
        }

        e.hoseTimer = hoseDur;
        e.recoilTimer = 0.24;
        soundEngine.playCrimsonHose();
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 8.5);
        spawnBlastRing(world, prowX, prowY, 84, isVoid ? '#C084FC' : '#EF4444', false);
      }
      return 'keep';
    }

    if ((e.hoseTimer ?? 0) > 0) {
      e.hoseTimer = Math.max(0, (e.hoseTimer ?? 0) - dt);
      world.shakeMagnitude = Math.max(world.shakeMagnitude, 2.4);
      if ((e.hoseTimer ?? 0) === 0) {
        e.fireCooldown = 0.48;
      }
      return 'keep';
    }

    // 3. Scripted per-phase choreography
    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0) {
      const novaAtk = getScaledEnemyAttack('purrdition_nova', e.level);
      const heavyAtk = getScaledEnemyAttack('purrdition_heavy', e.level);
      const runeAtk = getScaledEnemyAttack('warlock_rune', e.level);
      const step = e.bossStepIndex ?? 0;
      const emberStyle: EnemyBulletStyle = isVoid ? 'void_star' : 'hell_ember';
      const lanceStyle: EnemyBulletStyle = isVoid ? 'void_lance' : 'bone_lance';

      const startCrimsonLightningHose = (telegraphSec: number): void => {
        if (hasOtherLivingBoss(world, e.id)) {
          if (world.doubleBossSpecialStaggerTimer > 0) {
            e.fireCooldown = 0.65;
            return;
          }
          world.doubleBossSpecialStaggerTimer = 3.2;
        }
        const clampedAim = Math.max(0.45, Math.min(Math.PI - 0.45, aimed));
        e.telegraphTimer = telegraphSec;
        e.bossSpecialTelegraphMax = telegraphSec;
        e.bossSpecialRadius = 38;
        e.hoseBaseAngle = clampedAim;
        e.hoseSweepDir = world.player.x >= e.x ? -1 : 1;
        e.telegraphAngle = clampedAim;
        soundEngine.playThermalCharge();

        const castIdx = e.bossSpecialChatterCount ?? 0;
        spawnFloatingText(
          world,
          e.x,
          e.y + 72,
          isVoid ? 'FORKED VOID HOSE!' : 'CRIMSON LIGHTNING HOSE!',
          isVoid ? '#F5D0FE' : '#FEF08A',
          1.3
        );
        if (castIdx === 0 || (e.bossSpecialChatterCooldown ?? 0) <= 0) {
          ctx.onBossSpecialChatter?.('boss_purrdition', 'crimson_lightning', castIdx);
          e.bossSpecialChatterCooldown = 9.5;
        }
        e.bossSpecialChatterCount = castIdx + 1;
      };

      const castBoneCage = (): void => {
        if (world.runeSeals.some((s) => s.isBoneCage)) return;
        const cageX = Math.max(155, Math.min(WORLD_W - 155, world.player.x));
        const cageY = Math.max(255, Math.min(WORLD_H - 135, world.player.y));
        const gateRotSpeed = isVoid
          ? (e.phase === 3 ? 0.46 : 0.38) * (e.orbitDir >= 0 ? 1 : -1)
          : 0;
        world.runeSeals.push({
          x: cageX,
          y: cageY,
          radius: 136,
          age: 0,
          duration: 2.45,
          damage: runeAtk.damage,
          accuracy: runeAtk.accuracy,
          isBoneCage: true,
          gateAngle: Math.random() * Math.PI,
          gateRotSpeed,
        });
        soundEngine.playCleaverSlash();
        spawnFloatingText(
          world,
          e.x,
          e.y + 66,
          isVoid ? 'ROTATING RIFT-CAGE!' : 'BONE-CAGE SEAL!',
          isVoid ? '#E879F9' : '#FEF3C7',
          1.24
        );
      };

      const castCrimsonSmash = (
        radius: number,
        duration: number,
        dmgMult: number,
        label: string,
        announceChatter: boolean
      ): void => {
        if (world.runeSeals.some((s) => s.isCrimsonSmash)) return;
        const smashX = Math.max(170, Math.min(WORLD_W - 170, world.player.x + world.player.vx * 0.28));
        const smashY = Math.max(250, Math.min(WORLD_H - 140, world.player.y + world.player.vy * 0.28));
        world.runeSeals.push({
          x: smashX,
          y: smashY,
          radius,
          age: 0,
          duration,
          damage: Math.round(heavyAtk.damage * dmgMult),
          accuracy: heavyAtk.accuracy,
          isCrimsonSmash: true,
        });
        spawnFloatingText(world, smashX, smashY - 28, label, isVoid ? '#E879F9' : '#FCA5A5', 1.26);
        soundEngine.playThermalCharge();
        if (announceChatter && (e.bossSpecialChatterCooldown ?? 0) <= 0) {
          ctx.onBossSpecialChatter?.('boss_purrdition', 'bone_cage_smash', 0);
          e.bossSpecialChatterCooldown = 10;
        }
      };

      if (e.phase === 1) {
        // Phase 1 ("Sanctum Audience"): Gothic Cross-Nova -> Twin Wing-Barrage -> Crimson Lightning Hose -> Flourish Lull
        if (step === 0) {
          e.fireCooldown = 0.88;
          e.recoilTimer = 0.15;
          const spokes = 12;
          e.spiralAngle += 0.24;
          for (let s = 0; s < spokes; s += 1) {
            const a = e.spiralAngle + (s / spokes) * Math.PI * 2;
            spawnEnemyBullet(
              world,
              e.x,
              e.y + 12,
              a,
              186,
              ENEMY_BULLET_RADII[emberStyle],
              emberStyle,
              novaAtk
            );
          }
          for (const off of [-0.18, 0, 0.18]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              278,
              ENEMY_BULLET_RADII[lanceStyle],
              lanceStyle,
              heavyAtk
            );
          }
          e.bossStepIndex = 1;
        } else if (step === 1) {
          // Twin demon wingtip staggered cross-volleys leaving a crisp center dodge lane
          e.fireCooldown = 0.92;
          e.recoilTimer = 0.14;
          for (const side of [-1, 1]) {
            const wx = e.x + side * 82;
            const wy = e.y + 14;
            for (let k = 0; k < 4; k += 1) {
              const a = Math.PI * 0.5 + side * (0.12 + k * 0.16);
              spawnEnemyBullet(
                world,
                wx,
                wy,
                a,
                194 + k * 18,
                ENEMY_BULLET_RADII[emberStyle],
                emberStyle,
                novaAtk
              );
            }
          }
          e.bossStepIndex = 2;
        } else if (step === 2) {
          startCrimsonLightningHose(0.86);
          e.bossStepIndex = 3;
        } else {
          e.bossLullTimer = 1.15;
          e.fireCooldown = 0.35;
          e.bossStepIndex = 0;
        }
      } else if (e.phase === 2) {
        // Phase 2 ("Wrath of the Sanctum"): Crimson Smash + Nova -> Bone-Cage + Lances -> Crimson Lightning Hose -> Lull
        if (step === 0) {
          e.fireCooldown = 0.96;
          e.recoilTimer = 0.15;
          castCrimsonSmash(144, 1.12, 1.28, isVoid ? 'VOID SMASH!' : 'CRIMSON SMASH!', false);
          const spokes = 10;
          e.spiralAngle += 0.3;
          for (let s = 0; s < spokes; s += 1) {
            const a = e.spiralAngle + (s / spokes) * Math.PI * 2;
            spawnEnemyBullet(
              world,
              e.x,
              e.y + 12,
              a,
              188,
              ENEMY_BULLET_RADII[emberStyle],
              emberStyle,
              novaAtk
            );
          }
          e.bossStepIndex = 1;
        } else if (step === 1) {
          e.fireCooldown = 0.98;
          e.recoilTimer = 0.15;
          castBoneCage();
          for (const off of [-0.22, 0, 0.22]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              286,
              ENEMY_BULLET_RADII[lanceStyle],
              lanceStyle,
              heavyAtk
            );
          }
          e.bossStepIndex = 2;
        } else if (step === 2) {
          startCrimsonLightningHose(0.8);
          e.bossStepIndex = 3;
        } else {
          e.bossLullTimer = 1.05;
          e.fireCooldown = 0.32;
          e.bossStepIndex = 0;
        }
      } else {
        // Phase 3 ("Bone-Cage Sovereign"): Bone-Cage -> Sovereign Smash Combo -> Wing Salvo -> Grand Lightning Hose -> Lull
        if (step === 0) {
          // Beat 0: Cast Bone-Cage first so player spots the emerald exit gates!
          castBoneCage();
          e.fireCooldown = 0.56;
          e.recoilTimer = 0.14;
          for (const off of [-0.26, 0, 0.26]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              280,
              ENEMY_BULLET_RADII[lanceStyle],
              lanceStyle,
              heavyAtk
            );
          }
          e.bossStepIndex = 1;
        } else if (step === 1) {
          // Beat 1: Drop Sovereign Smash right after Bone-Cage—dash out the emerald gate!
          castCrimsonSmash(152, 1.08, 1.35, isVoid ? 'ECLIPSE SMASH!' : 'SOVEREIGN SMASH!', true);
          e.fireCooldown = 0.98;
          e.recoilTimer = 0.16;
          const spokes = 12;
          e.spiralAngle += 0.32;
          for (let s = 0; s < spokes; s += 1) {
            const a = e.spiralAngle + (s / spokes) * Math.PI * 2;
            const isLance = s % 3 === 0;
            const style: EnemyBulletStyle = isLance ? lanceStyle : emberStyle;
            spawnEnemyBullet(
              world,
              e.x,
              e.y + 12,
              a,
              isLance ? 244 : 188,
              ENEMY_BULLET_RADII[style],
              style,
              isLance ? heavyAtk : novaAtk
            );
          }
          e.bossStepIndex = 2;
        } else if (step === 2) {
          startCrimsonLightningHose(0.74);
          e.bossStepIndex = 3;
        } else {
          e.bossLullTimer = 0.95;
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
    world.hitstopTimer = 0.07;
    world.shakeMagnitude = 16;
    world.bossesDefeated += 1;
    world.runeSeals = [];
    world.bossBeams = world.bossBeams.filter((b) => b.ownerEnemyId !== e.id);
    if (!otherBossAlive) {
      clearEnemyBulletsNear(world, WORLD_W * 0.5, WORLD_H * 0.5, 2000);
    } else {
      clearEnemyBulletsNear(world, e.x, e.y, 260);
    }
    spawnExplosionParticles(world, e.x, e.y, '#DC2626', 54);
    spawnBlastRing(world, e.x, e.y, 150, '#F59E0B', true);
    spawnFloatingText(
      world,
      WORLD_W * 0.5,
      Math.max(110, e.y + 18),
      'The Crimson Soul-Shard shatters — there is no Catnip Level...',
      '#FEF3C7',
      1.18
    );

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
      world.waveBannerText = 'Ashen Sanctum Cleared — Collect Spoils!';
      world.waveBannerTimer = 4.2;
    } else {
      world.waveBannerText = 'One Boss Down — Finish the Remaining Boss!';
      world.waveBannerTimer = 3.2;
    }
    return true;
  },

  drawUnderlay(ctx, e, totalTime) {
    if (e.telegraphTimer <= 0) return;
    const isVoid = Boolean(e.isTier2);
    const prowX = e.x;
    const prowY = e.y + 42;
    const totalDur = Math.max(0.45, e.bossSpecialTelegraphMax ?? 0.68);
    const prog = 1 - Math.min(1, e.telegraphTimer / totalDur);
    const sweepArc = e.phase === 3 ? 0.82 : e.phase === 2 ? 0.68 : 0.54;
    const dir = e.hoseSweepDir ?? 1;
    const base = e.hoseBaseAngle ?? Math.PI / 2;
    const startA = base - sweepArc * 0.5 * dir;
    const endA = base + sweepArc * 0.5 * dir;
    const minA = Math.min(startA, endA);
    const maxA = Math.max(startA, endA);

    ctx.save();
    // Translucent Crimson (or Void-Amethyst) Lightning Hose danger cone telegraph
    ctx.fillStyle = isVoid
      ? `rgba(168, 85, 247, ${(0.1 + prog * 0.18).toFixed(2)})`
      : `rgba(220, 38, 38, ${(0.09 + prog * 0.17).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(prowX, prowY);
    ctx.arc(prowX, prowY, 720, minA, maxA);
    ctx.closePath();
    ctx.fill();

    // Crisp outer arc boundaries + highlighted starting ignition ray
    ctx.strokeStyle = isVoid
      ? `rgba(216, 180, 254, ${(0.48 + prog * 0.48).toFixed(2)})`
      : `rgba(252, 165, 165, ${(0.45 + prog * 0.5).toFixed(2)})`;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([12, 6]);
    ctx.beginPath();
    ctx.moveTo(prowX, prowY);
    ctx.lineTo(prowX + Math.cos(minA) * 720, prowY + Math.sin(minA) * 720);
    ctx.moveTo(prowX, prowY);
    ctx.lineTo(prowX + Math.cos(maxA) * 720, prowY + Math.sin(maxA) * 720);
    ctx.stroke();
    ctx.setLineDash([]);

    // Bright gold (or orchid-white) leading ray marking exact beam ignition edge & sweep direction
    ctx.strokeStyle = isVoid
      ? `rgba(245, 208, 254, ${(0.6 + prog * 0.38).toFixed(2)})`
      : `rgba(254, 240, 138, ${(0.55 + prog * 0.42).toFixed(2)})`;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(prowX, prowY);
    ctx.lineTo(prowX + Math.cos(startA) * 720, prowY + Math.sin(startA) * 720);
    ctx.stroke();

    const chargeR = 16 + prog * 20 + Math.sin(totalTime * 32) * 3;
    ctx.fillStyle = isVoid ? 'rgba(245, 208, 254, 0.92)' : 'rgba(254, 240, 138, 0.9)';
    ctx.beginPath();
    ctx.arc(prowX, prowY, chargeR * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const isVoid = Boolean(e.isTier2);
    const aspect = sprite.height / sprite.width;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 6);
    const hit = computeHitJolt(e);
    const isHosing = (e.hoseTimer ?? 0) > 0;
    const beatSin = Math.sin(totalTime * (4.6 + (e.phase - 1) * 2.2));
    const shudder =
      (e.phaseShiftTimer ?? 0) > 0
        ? Math.sin(totalTime * 55) * 5.2
        : isHosing || e.telegraphTimer > 0
          ? Math.sin(totalTime * 46) * 2.4
          : 0;

    ctx.rotate(e.angle - Math.PI / 2 + Math.sin(totalTime * 2.1) * 0.025);
    ctx.translate(hit.jitterX + shudder, beatSin * 3.2 + rec.kickY);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + beatSin * 0.045),
      spawnS * rec.scaleY * hit.scaleY * (1 - beatSin * 0.025)
    );

    const drawW = 258;
    const drawH = drawW * aspect;
    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;

    if (e.phase >= 2 || isHosing) {
      const pulse = 0.24 + Math.sin(totalTime * (e.phase === 3 || isHosing ? 12 : 6)) * 0.1;
      const glowGrad = ctx.createRadialGradient(0, 4, 26, 0, 4, 142);
      glowGrad.addColorStop(
        0,
        isVoid
          ? e.phase === 3 || isHosing
            ? `rgba(192, 132, 252, ${pulse + 0.12})`
            : `rgba(147, 51, 234, ${pulse + 0.04})`
          : e.phase === 3 || isHosing
            ? `rgba(220, 38, 38, ${pulse + 0.1})`
            : `rgba(185, 28, 28, ${pulse})`
      );
      glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, 4, 142, 0, Math.PI * 2);
      ctx.fill();
    }

    // Colossal beating sovereign demon-wing whoosh arcs
    drawWingbeatWhoosh(
      ctx,
      drawW * 0.52,
      -drawH * 0.06,
      beatSin,
      isVoid
        ? e.phase === 3
          ? 'rgba(245, 208, 254, 0.58)'
          : 'rgba(168, 85, 247, 0.52)'
        : e.phase === 3
          ? 'rgba(254, 202, 202, 0.56)'
          : 'rgba(220, 38, 38, 0.48)',
      3.4
    );

    const purrditionFrame =
      isHosing || (e.recoilTimer ?? 0) > 0 || (e.phaseShiftTimer ?? 0) > 0
        ? 2
        : e.telegraphTimer > 0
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
      true,
      isVoid,
      purrditionFrame
    );

    // Crackling lightning arcs at prow during telegraph OR live Lightning Hose!
    if (e.telegraphTimer > 0 || isHosing) {
      ctx.save();
      ctx.strokeStyle = isVoid ? '#F5D0FE' : '#FEF08A';
      ctx.lineWidth = 2.4;
      const jy = oy + drawH * 0.86;
      const jx = Math.sin(totalTime * 54) * 12;
      ctx.beginPath();
      ctx.moveTo(-22, jy - 8);
      ctx.lineTo(jx * 0.6, jy + 5);
      ctx.lineTo(22, jy - 8);
      ctx.stroke();
      ctx.restore();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(
        ctx,
        0,
        oy + drawH * 0.88,
        rec.flashFrac,
        isVoid ? (e.phase === 3 ? '#F5D0FE' : '#C084FC') : e.phase === 3 ? '#FEF08A' : '#EF4444',
        18
      );
    }

    drawBossPhaseDamageOverlay(ctx, e, drawW, drawH, totalTime, 'sanctum');
  },

  drawProceduralFallback(ctx, e, flash) {
    const isVoid = Boolean(e.isTier2);
    ctx.fillStyle = flash ? '#FFFFFF' : isVoid ? '#3B0764' : '#7F1D1D';
    ctx.strokeStyle = isVoid ? '#E879F9' : '#FEF3C7';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isVoid ? '#C084FC' : e.phase === 3 ? '#FEF08A' : '#DC2626';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
  },
};
