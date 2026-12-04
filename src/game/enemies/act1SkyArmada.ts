import { soundEngine } from '../audio';
import { getScaledEnemyAttack } from '../defenseCompiler';
import {
  clearEnemyBulletsNear,
  ENEMY_BULLET_RADII,
  spawnEnemyBullet,
  spawnFloatingText,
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
  drawSpinningPropBlur,
} from '../unitAnimations';
import {
  computeLeadAngle,
  countLivingBossEscorts,
  drawUnitSpriteWithFlash,
  handleMinibossDeathIfApplicable,
  initStandardEdgeSpawn,
  spawnCanonicalBossSpoils,
} from './shared';
import { BOSS_ESCORT_RESPAWN_SEC } from './types';
import type { EnemyArchetypeHandler } from './types';

// ==================== ACT 1: SKY ARMADA ====================

export const tabbyScoutHandler: EnemyArchetypeHandler = {
  kind: 'tabby_scout',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 34 : isElite ? 26 : 20),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1200 : isElite ? 350 : 120),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.tabby_scout,
  getInitialFireCooldown: () => 1.3 + Math.random() * 0.8,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 120 + Math.random() * 120),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    const isMiniCharging = Boolean(e.isMiniboss && e.telegraphTimer > 0);
    if (isMiniCharging) {
      e.vx *= 0.86;
      e.vy *= 0.86;
    } else {
      const desiredX = Math.max(
        70,
        Math.min(
          WORLD_W - 70,
          e.targetX +
            Math.sin(e.stateTimer * (e.isMiniboss ? 1.35 : 1.05) * e.orbitDir) *
              (e.isMiniboss ? 200 : 135)
        )
      );
      const desiredY = e.targetY + Math.sin(e.stateTimer * 0.7) * 18;
      const nextVx = (desiredX - e.x) * 2.2;
      const nextVy = (desiredY - e.y) * 2.4;
      const maxSpd = e.isMiniboss ? 175 : 128;
      const mag = Math.hypot(nextVx, nextVy);
      if (mag > maxSpd) {
        e.vx = (nextVx / mag) * maxSpd;
        e.vy = (nextVy / mag) * maxSpd;
      } else {
        e.vx = nextVx;
        e.vy = nextVy;
      }
    }
    e.x = isFlanker
      ? e.x + e.vx * dt
      : Math.max(40, Math.min(WORLD_W - 40, e.x + e.vx * dt));
    e.y = isFlanker
      ? Math.max(40, Math.min(WORLD_H - 50, e.y + e.vy * dt))
      : Math.min(WORLD_H * 0.55, e.y + e.vy * dt);
    if (isFlanker && e.stateTimer > 0.65) {
      e.x = Math.max(40, Math.min(WORLD_W - 40, e.x));
    }
    e.angle = isMiniCharging ? e.telegraphAngle : angleToPlayer;

    if (canFire && e.y > 28 && e.x > 24 && e.x < WORLD_W - 24 && e.y < WORLD_H - 24) {
      e.fireCooldown -= dt;
      const windupSec = e.isMiniboss ? 0.42 : 0.28;
      if (e.fireCooldown <= windupSec && e.telegraphTimer === 0) {
        e.telegraphTimer = windupSec;
        e.telegraphAngle = angleToPlayer;
        if (e.isMiniboss) {
          soundEngine.playThermalCharge();
        }
      }
      if (e.telegraphTimer > 0) {
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
        // Track Barnaby with mild velocity lead during first half of miniboss charge, then lock cleanly
        if (e.isMiniboss && e.telegraphTimer > 0.16) {
          e.telegraphAngle = computeLeadAngle(e, ctx.world, 220 + e.level * 8, 0.55);
        }
      }
      if (e.fireCooldown <= 0) {
        e.fireCooldown = e.isMiniboss
          ? Math.max(0.95, 1.32 - e.level * 0.04)
          : Math.max(1.35, 2.05 - ctx.world.wave * 0.08);
        const base = e.isMiniboss ? e.telegraphAngle : angleToPlayer;
        e.telegraphTimer = 0;
        const spd = (e.isMiniboss ? 220 : 175) + e.level * 8;
        const atk = getScaledEnemyAttack('tabby_pellet', e.level, e.isElite || Boolean(e.isMiniboss));
        if (e.isMiniboss) {
          e.spiralAngle += 1;
          if (Math.floor(e.spiralAngle) % 2 === 0) {
            // 5-orb aimed fan
            for (const off of [-0.36, -0.18, 0, 0.18, 0.36]) {
              spawnEnemyBullet(
                ctx.world,
                e.x + Math.cos(base + off) * 24,
                e.y + Math.sin(base + off) * 24,
                base + off,
                spd,
                ENEMY_BULLET_RADII.crimson_orb,
                'crimson_orb',
                atk
              );
            }
          } else {
            // 8-way radial burst + aimed center orb
            for (let s = 0; s < 8; s += 1) {
              const a = base + (s / 8) * Math.PI * 2;
              spawnEnemyBullet(
                ctx.world,
                e.x + Math.cos(a) * 20,
                e.y + Math.sin(a) * 20,
                a,
                spd * 0.86,
                ENEMY_BULLET_RADII.crimson_orb,
                'crimson_orb',
                atk
              );
            }
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base) * 24,
              e.y + Math.sin(base) * 24,
              base,
              spd + 40,
              ENEMY_BULLET_RADII.crimson_orb,
              'crimson_orb',
              atk
            );
          }
        } else if (e.isElite) {
          for (const off of [-0.18, 0, 0.18]) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base + off) * 20,
              e.y + Math.sin(base + off) * 20,
              base + off,
              spd,
              ENEMY_BULLET_RADII.crimson_orb,
              'crimson_orb',
              atk
            );
          }
        } else {
          for (const off of [-0.08, 0.08]) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base + off) * 18,
              e.y + Math.sin(base + off) * 18,
              base + off,
              spd,
              ENEMY_BULLET_RADII.crimson_orb,
              'crimson_orb',
              atk
            );
          }
        }
      }
    }
    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawUnderlay(ctx, e) {
    if (!e.isMiniboss || e.telegraphTimer <= 0) return;
    const prog = 1 - Math.min(1, e.telegraphTimer / 0.42);
    const nextIsFan = Math.floor(e.spiralAngle + 1) % 2 === 0;
    ctx.save();

    // Converging amber-crimson charge ring around the Ace Tabby Wing-Leader
    const ringR = e.radius + 26 - prog * 18;
    ctx.strokeStyle = `rgba(251, 191, 36, ${(0.42 + prog * 0.5).toFixed(2)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(e.x, e.y, ringR, 0, Math.PI * 2);
    ctx.stroke();

    if (nextIsFan) {
      // 5-ray aimed fan preview cone
      const coneLen = 135 + prog * 70;
      ctx.fillStyle = `rgba(245, 158, 11, ${(0.07 + prog * 0.13).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.arc(e.x, e.y, coneLen, e.telegraphAngle - 0.36, e.telegraphAngle + 0.36);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = `rgba(253, 224, 71, ${(0.45 + prog * 0.45).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 5]);
      for (const off of [-0.36, 0, 0.36]) {
        const a = e.telegraphAngle + off;
        ctx.beginPath();
        ctx.moveTo(e.x + Math.cos(a) * 18, e.y + Math.sin(a) * 18);
        ctx.lineTo(e.x + Math.cos(a) * coneLen, e.y + Math.sin(a) * coneLen);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    } else {
      // 8-spoke radial burst preview + emphasized aimed center ray
      const spokeLen = 78 + prog * 44;
      ctx.strokeStyle = `rgba(248, 113, 113, ${(0.38 + prog * 0.48).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      for (let s = 0; s < 8; s += 1) {
        const a = e.telegraphAngle + (s / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(e.x + Math.cos(a) * 18, e.y + Math.sin(a) * 18);
        ctx.lineTo(e.x + Math.cos(a) * spokeLen, e.y + Math.sin(a) * spokeLen);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(254, 240, 138, ${(0.55 + prog * 0.4).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(e.x + Math.cos(e.telegraphAngle) * 20, e.y + Math.sin(e.telegraphAngle) * 20);
      ctx.lineTo(
        e.x + Math.cos(e.telegraphAngle) * (spokeLen + 52),
        e.y + Math.sin(e.telegraphAngle) * (spokeLen + 52)
      );
      ctx.stroke();
    }
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawW = e.isMiniboss ? 128 : e.isElite ? 94 : 78;
    const drawH = drawW * aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 4.5);
    const hit = computeHitJolt(e);
    const bank = Math.max(-0.18, Math.min(0.18, -e.vx * 0.0011));
    const rot = e.angle - Math.PI / 2 + bank + Math.sin(totalTime * 5.6 + e.id) * 0.045;
    const hum = Math.sin(totalTime * 15 + e.id) * 0.024;
    const crouch = e.telegraphTimer > 0 ? 0.075 : 0;

    ctx.rotate(rot);
    ctx.translate(hit.jitterX, rec.kickY);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + hum + crouch),
      spawnS * rec.scaleY * hit.scaleY * (1 - hum * 0.7 - crouch)
    );

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    // Spinning brass collar propeller blur at nose
    drawSpinningPropBlur(ctx, 0, oy + drawH * 0.9, drawW * 0.16, totalTime, e.id * 2.1, 52);

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.88, rec.flashFrac, '#F59E0B', e.isMiniboss ? 13 : 9);
    }

    if (e.telegraphTimer > 0) {
      const chargeScale = e.isMiniboss ? 1 + (1 - Math.min(1, e.telegraphTimer / 0.42)) * 0.5 : 1;
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, oy + drawH * 0.86, (e.isMiniboss ? 7.5 : 5.2) * chargeScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, oy + drawH * 0.86, (e.isMiniboss ? 3.2 : 2.5) * chargeScale, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.5 : e.isElite ? 1.22 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#475569';
    ctx.strokeStyle = e.isElite || e.isMiniboss ? '#F59E0B' : '#94A3B8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(4, -20);
    ctx.lineTo(-6, -18);
    ctx.lineTo(-6, 18);
    ctx.lineTo(4, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#FFFFFF' : '#D97706';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
  },
};

export const calicoBomberHandler: EnemyArchetypeHandler = {
  kind: 'calico_bomber',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 40 : isElite ? 31 : 26),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1400 : isElite ? 500 : 240),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.calico_bomber,
  getInitialFireCooldown: () => 1.35 + Math.random() * 0.9,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 105 + Math.random() * 105),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    const dy = e.targetY - e.y;
    e.vy = Math.abs(dy) > 4 ? Math.max(-75, Math.min(85, dy * 2.0)) : 0;
    const cruiseSpeed = e.isMiniboss ? 92 : 68;
    if (Math.abs(dy) < 28) {
      e.vx = e.orbitDir * cruiseSpeed;
      if (e.x < 110) e.orbitDir = 1;
      if (e.x > WORLD_W - 110) e.orbitDir = -1;
    } else if (isFlanker) {
      e.vx = Math.max(-85, Math.min(85, (e.targetX - e.x) * 1.8));
    } else {
      e.vx *= 0.92;
    }
    e.x =
      isFlanker && e.stateTimer <= 0.75
        ? e.x + e.vx * dt
        : Math.max(60, Math.min(WORLD_W - 60, e.x + e.vx * dt));
    e.y += e.vy * dt;
    e.angle = Math.PI / 2;

    if (canFire && e.y > 36 && e.x > 30 && e.x < WORLD_W - 30 && e.y < WORLD_H - 30) {
      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0) {
        e.fireCooldown = e.isMiniboss
          ? Math.max(0.95, 1.32 - e.level * 0.05)
          : Math.max(1.35, 2.05 - ctx.world.wave * 0.08);
        const spd = (e.isMiniboss ? 192 : 162) + e.level * 6;
        const base = e.isMiniboss ? computeLeadAngle(e, ctx.world, spd, 0.6) : angleToPlayer;
        const atk = getScaledEnemyAttack('calico_bomb', e.level, e.isElite || Boolean(e.isMiniboss));
        if (e.isMiniboss) {
          // Ironclad Calico Heavy: 7-yarn predictive fan + 8-way radial ring to punish orbiting
          e.spiralAngle += 1;
          for (let k = -3; k <= 3; k += 1) {
            spawnEnemyBullet(
              ctx.world,
              e.x + k * 8,
              e.y + 18,
              base + k * 0.15,
              spd,
              ENEMY_BULLET_RADII.amber_yarn,
              'amber_yarn',
              atk
            );
          }
          const ringOffset = Math.floor(e.spiralAngle) % 2 === 0 ? 0.2 : 0.59;
          for (let s = 0; s < 8; s += 1) {
            const a = base + (s / 8) * Math.PI * 2 + ringOffset;
            spawnEnemyBullet(
              ctx.world,
              e.x,
              e.y + 10,
              a,
              spd * 0.74,
              ENEMY_BULLET_RADII.amber_yarn,
              'amber_yarn',
              atk
            );
          }
        } else if (e.isElite) {
          for (const off of [-0.28, -0.14, 0, 0.14, 0.28]) {
            spawnEnemyBullet(
              ctx.world,
              e.x,
              e.y + 14,
              base + off,
              spd,
              ENEMY_BULLET_RADII.amber_yarn,
              'amber_yarn',
              atk
            );
          }
        } else {
          for (const off of [-0.14, 0, 0.14]) {
            spawnEnemyBullet(
              ctx.world,
              e.x,
              e.y + 12,
              base + off,
              spd,
              ENEMY_BULLET_RADII.amber_yarn,
              'amber_yarn',
              atk
            );
          }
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
    const drawW = e.isMiniboss ? 148 : e.isElite ? 114 : 96;
    const drawH = drawW * aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 6);
    const hit = computeHitJolt(e);
    const rot =
      Math.max(-0.22, Math.min(0.22, -e.vx * 0.0022)) +
      Math.sin(totalTime * 3.4 + e.id) * 0.03;
    const chugY = Math.sin(totalTime * 5.2 + e.id) * 2.4;
    const throb = Math.sin(totalTime * 9.5 + e.id) * 0.022;

    ctx.rotate(rot);
    ctx.translate(hit.jitterX, chugY + rec.kickY);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + throb),
      spawnS * rec.scaleY * hit.scaleY * (1 - throb * 0.6)
    );

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    // Twin port & starboard spinning bomber wing propellers
    const propX = drawW * 0.27;
    const propY = oy + drawH * 0.72;
    drawSpinningPropBlur(ctx, -propX, propY, drawW * 0.13, totalTime, e.id, 48);
    drawSpinningPropBlur(ctx, propX, propY, drawW * 0.13, totalTime, e.id + 1.9, 48);

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.88, rec.flashFrac, '#FB923C', e.isMiniboss ? 15 : 11);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#E2E8F0';
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  },
};

export const siameseSniperHandler: EnemyArchetypeHandler = {
  kind: 'siamese_sniper',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 34 : isElite ? 25 : 20),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1350 : isElite ? 450 : 210),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.siamese_sniper,
  getInitialFireCooldown: () => 1.35 + Math.random() * 0.9,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 78 + Math.random() * 75),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    if (e.telegraphTimer > 0) {
      e.vx *= 0.85;
      e.vy *= 0.85;
    } else {
      const dx = e.targetX - e.x;
      const dy = e.targetY - e.y;
      const spdCap = e.isMiniboss ? 165 : 110;
      e.vx = Math.max(-spdCap, Math.min(spdCap, dx * 2.2));
      e.vy = Math.max(-spdCap, Math.min(spdCap, dy * 2.2));
    }
    e.x =
      isFlanker && e.stateTimer <= 0.75
        ? e.x + e.vx * dt
        : Math.max(56, Math.min(WORLD_W - 56, e.x + e.vx * dt));
    e.y = isFlanker
      ? Math.max(46, Math.min(WORLD_H - 64, e.y + e.vy * dt))
      : Math.min(WORLD_H * 0.42, e.y + e.vy * dt);
    e.angle = e.telegraphTimer > 0 ? e.telegraphAngle : angleToPlayer;

    if (canFire && e.y > 32 && e.x > 28 && e.x < WORLD_W - 28 && e.y < WORLD_H - 28) {
      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0.52 && e.telegraphTimer === 0) {
        e.telegraphTimer = 0.52;
        e.telegraphAngle = angleToPlayer;
      }
      if (e.telegraphTimer > 0) {
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
        if (e.isMiniboss && e.telegraphTimer > 0.24) {
          e.telegraphAngle = computeLeadAngle(e, ctx.world, 490 + e.level * 12, 0.48);
        }
      }
      if (e.fireCooldown <= 0) {
        e.fireCooldown = e.isMiniboss
          ? Math.max(1.2, 1.6 - e.level * 0.05)
          : Math.max(1.75, 2.45 - ctx.world.wave * 0.07);
        const base = e.telegraphAngle;
        e.telegraphTimer = 0;
        const spd = 490 + e.level * 12;
        const atk = getScaledEnemyAttack('siamese_needle', e.level, e.isElite || Boolean(e.isMiniboss));
        if (e.isMiniboss) {
          for (const off of [-0.22, -0.11, 0, 0.11, 0.22]) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base) * 24,
              e.y + Math.sin(base) * 24,
              base + off,
              off === 0 ? spd * 1.12 : spd,
              ENEMY_BULLET_RADII.magenta_needle,
              'magenta_needle',
              atk
            );
          }
        } else if (e.isElite) {
          for (const off of [-0.1, 0, 0.1]) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base) * 20,
              e.y + Math.sin(base) * 20,
              base + off,
              spd,
              ENEMY_BULLET_RADII.magenta_needle,
              'magenta_needle',
              atk
            );
          }
        } else {
          // Staggered twin-speed needle lance
          spawnEnemyBullet(
            ctx.world,
            e.x + Math.cos(base) * 20,
            e.y + Math.sin(base) * 20,
            base,
            spd,
            ENEMY_BULLET_RADII.magenta_needle,
            'magenta_needle',
            atk
          );
          spawnEnemyBullet(
            ctx.world,
            e.x + Math.cos(base) * 14,
            e.y + Math.sin(base) * 14,
            base,
            spd * 0.82,
            ENEMY_BULLET_RADII.magenta_needle,
            'magenta_needle',
            atk
          );
        }
        e.targetX = 140 + Math.random() * (WORLD_W - 280);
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
      ? `rgba(248, 113, 113, ${0.5 + (1 - e.telegraphTimer / 0.52) * 0.45})`
      : `rgba(244, 63, 94, ${0.35 + (1 - e.telegraphTimer / 0.52) * 0.55})`;
    ctx.lineWidth = e.isMiniboss ? 2.6 : projectileOutlines ? 2.2 : 1.8;
    ctx.setLineDash([8, 6]);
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
    const drawH = e.isMiniboss ? 148 : e.isElite ? 114 : 96;
    const drawW = drawH / aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 7.5);
    const hit = computeHitJolt(e);
    const aiming = e.telegraphTimer > 0;
    const crouch = aiming ? Math.min(1, 1 - e.telegraphTimer / 0.85) : 0;
    const flutter = aiming ? 0 : Math.sin(totalTime * 11 + e.id) * 0.03;

    ctx.rotate(e.angle - Math.PI / 2 + flutter);
    ctx.translate(hit.jitterX, rec.kickY - crouch * 4.5);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + crouch * 0.1),
      spawnS * rec.scaleY * hit.scaleY * (1 - crouch * 0.12)
    );

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    // Glinting monocle/barrel targeting reticle flare while sighting Barnaby
    if (aiming) {
      const flare = 5 + crouch * 7 + Math.sin(totalTime * 28) * 1.5;
      const my = oy + drawH * 0.86;
      ctx.save();
      ctx.translate(0, my);
      ctx.fillStyle = 'rgba(251, 113, 133, 0.85)';
      ctx.beginPath();
      ctx.moveTo(0, -flare);
      ctx.lineTo(flare * 0.25, -flare * 0.25);
      ctx.lineTo(flare, 0);
      ctx.lineTo(flare * 0.25, flare * 0.25);
      ctx.lineTo(0, flare);
      ctx.lineTo(-flare * 0.25, flare * 0.25);
      ctx.lineTo(-flare, 0);
      ctx.lineTo(-flare * 0.25, -flare * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, 2.6 + crouch * 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.9, rec.flashFrac, '#FB7185', e.isMiniboss ? 15 : 11);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#F1E6D6';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-10, -18);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-10, 18);
    ctx.closePath();
    ctx.fill();
  },
};

// ==================== ACT 1 BOSS: BARON VON WHISKERS ====================


export const bossZeppelinHandler: EnemyArchetypeHandler = {
  kind: 'boss_zeppelin',
  isBoss: true,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: () => 66,
  getScoreValue: () => 2800,
  getBaseDropChance: () => ENEMY_DROP_RATES.boss_primary,
  getInitialFireCooldown: () => 1.5,

  initSpawn() {
    return {
      x: WORLD_W * 0.5,
      y: -96,
      vx: 0,
      vy: 60,
      targetX: WORLD_W * 0.5,
      targetY: 146,
    };
  },

  update(e, ctx, dt) {
    const world = ctx.world;
    const hpRatio = e.hp / e.maxHp;
    const nextPhase: 1 | 2 | 3 = hpRatio <= 0.34 ? 3 : hpRatio <= 0.67 ? 2 : 1;

    if (nextPhase !== e.phase) {
      e.phase = nextPhase;
      soundEngine.playBossHorn();
      world.shakeMagnitude = 9;
      spawnFloatingText(world, e.x, e.y + 72, `Phase ${e.phase}!`, '#F5B041', 1.3);
      clearEnemyBulletsNear(world, world.player.x, world.player.y, 180);
      if (e.phase === 2) {
        // Initial Phase 2 escort wingmen; subsequent respawns run on a cooldown timer once cleared
        ctx.spawnEnemy('tabby_scout', false, 'left');
        ctx.spawnEnemy('tabby_scout', false, 'right');
        e.escortRespawnTimer = BOSS_ESCORT_RESPAWN_SEC;
      }
    }

    // Timer-based escort respawns during Phase 2 & 3 ONLY once previous escorts are killed
    if (e.phase >= 2) {
      const activeEscorts = countLivingBossEscorts(world, e.id);
      if (activeEscorts === 0) {
        e.escortRespawnTimer = (e.escortRespawnTimer ?? BOSS_ESCORT_RESPAWN_SEC) - dt;
        if (e.escortRespawnTimer <= 0) {
          ctx.spawnEnemy('tabby_scout', false, 'left');
          ctx.spawnEnemy(e.phase === 3 ? 'calico_bomber' : 'tabby_scout', false, 'right');
          e.escortRespawnTimer = BOSS_ESCORT_RESPAWN_SEC;
          spawnFloatingText(world, e.x, e.y + 64, 'WINGMAN ESCORTS INBOUND!', '#F59E0B', 1.1);
        }
      } else {
        e.escortRespawnTimer = BOSS_ESCORT_RESPAWN_SEC;
      }
    }

    const desiredX = WORLD_W * 0.5 + Math.sin(e.stateTimer * 0.58) * 315;
    const desiredY = 146 + Math.sin(e.stateTimer * 1.1) * 22;
    const prevX = e.x;
    const prevY = e.y;
    e.x += (desiredX - e.x) * Math.min(1, 2.0 * dt);
    e.y += (desiredY - e.y) * Math.min(1, 2.0 * dt);
    e.vx = (e.x - prevX) / Math.max(0.001, dt);
    e.vy = (e.y - prevY) / Math.max(0.001, dt);
    e.angle = Math.PI / 2 + Math.cos(e.stateTimer * 0.58) * 0.08;

    if (e.y < 60) return 'keep';

    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0) {
      const spreadAtk = getScaledEnemyAttack('boss_spread', e.level);
      const heavyAtk = getScaledEnemyAttack('boss_heavy', e.level);

      if (e.phase === 1) {
        // Phase 1: 7-diamond aimed spread fan alternating with 6-diamond bracket + 3-orb heavy burst
        e.fireCooldown = 0.84;
        e.spiralAngle += 1;
        const volleyNum = Math.floor(e.spiralAngle);
        const prowX = e.x;
        const prowY = e.y + 42;
        const aimedAngle = Math.atan2(world.player.y - prowY, world.player.x - prowX);

        if (volleyNum % 2 === 0) {
          const fan = 7;
          for (let k = 0; k < fan; k += 1) {
            const offset = (k / (fan - 1) - 0.5) * 1.18;
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimedAngle + offset,
              212,
              ENEMY_BULLET_RADII.boss_diamond,
              'boss_diamond',
              spreadAtk
            );
          }
        } else {
          for (const off of [-0.54, -0.34, -0.16, 0.16, 0.34, 0.54]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimedAngle + off,
              196,
              ENEMY_BULLET_RADII.boss_diamond,
              'boss_diamond',
              spreadAtk
            );
          }
          for (const off of [-0.14, 0, 0.14]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimedAngle + off,
              268,
              ENEMY_BULLET_RADII.crimson_orb,
              'crimson_orb',
              heavyAtk
            );
          }
        }
      } else if (e.phase === 2) {
        e.fireCooldown = 0.7;
        e.spiralAngle += 0.28;
        const spokes = 8;
        for (let s = 0; s < spokes; s += 1) {
          const a = e.spiralAngle + (s / spokes) * Math.PI * 2;
          spawnEnemyBullet(
            world,
            e.x,
            e.y + 10,
            a,
            180,
            ENEMY_BULLET_RADII.amber_yarn,
            'amber_yarn',
            spreadAtk
          );
        }
        const prowX = e.x;
        const prowY = e.y + 34;
        const directAim = Math.atan2(world.player.y - prowY, world.player.x - prowX);
        const leadDist = Math.hypot(world.player.x - prowX, world.player.y - prowY);
        const leadTime = Math.min(0.65, leadDist / 290);
        const leadAim = Math.atan2(
          world.player.y + world.player.vy * leadTime * 0.6 - prowY,
          world.player.x + world.player.vx * leadTime * 0.6 - prowX
        );
        spawnEnemyBullet(
          world,
          prowX,
          prowY,
          directAim,
          275,
          ENEMY_BULLET_RADII.crimson_orb,
          'crimson_orb',
          heavyAtk
        );
        if (Math.abs(leadAim - directAim) > 0.04) {
          spawnEnemyBullet(
            world,
            prowX,
            prowY,
            leadAim,
            252,
            ENEMY_BULLET_RADII.boss_diamond,
            'boss_diamond',
            spreadAtk
          );
        }
      } else {
        e.fireCooldown = 0.6;
        e.spiralAngle += 0.34;
        const spokes = 10;
        for (let s = 0; s < spokes; s += 1) {
          const a =
            (s % 2 === 0 ? e.spiralAngle : -e.spiralAngle) + (s / spokes) * Math.PI * 2;
          const isHeavyShot = s % 3 === 0;
          const style: EnemyBulletStyle = isHeavyShot ? 'boss_diamond' : 'magenta_needle';
          const spd = isHeavyShot ? 195 : 248;
          spawnEnemyBullet(
            world,
            e.x,
            e.y + 12,
            a,
            spd,
            ENEMY_BULLET_RADII[style],
            style,
            isHeavyShot ? heavyAtk : spreadAtk
          );
        }
        const prowX = e.x;
        const prowY = e.y + 34;
        const directAim = Math.atan2(world.player.y - prowY, world.player.x - prowX);
        spawnEnemyBullet(
          world,
          prowX,
          prowY,
          directAim,
          292,
          ENEMY_BULLET_RADII.crimson_orb,
          'crimson_orb',
          heavyAtk
        );
        for (const off of [-0.18, 0.18]) {
          spawnEnemyBullet(
            world,
            prowX,
            prowY,
            directAim + off,
            264,
            ENEMY_BULLET_RADII.magenta_needle,
            'magenta_needle',
            spreadAtk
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
    spawnFloatingText(world, e.x, e.y - 24, 'DREADNOUGHT DOWN!', '#34D399', 1.45);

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
    world.waveBannerText = 'Zeppelin Down — Fly to Collect Spoils!';
    world.waveBannerTimer = 4.0;
    return true;
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.5);
    const hit = computeHitJolt(e);
    const heaveY = Math.sin(totalTime * 2.5) * 3.8;
    const shudder =
      (e.phaseShiftTimer ?? 0) > 0 ? Math.sin(totalTime * 55) * 4.5 : 0;

    ctx.rotate(e.angle - Math.PI / 2 + Math.sin(totalTime * 1.9) * 0.025);
    ctx.translate(hit.jitterX + shudder, heaveY + rec.kickY);
    ctx.scale(spawnS * rec.scaleX * hit.scaleX, spawnS * rec.scaleY * hit.scaleY);

    const drawW = 236;
    const drawH = drawW * aspect;
    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;

    if (e.phase >= 2) {
      const pulse = 0.22 + Math.sin(totalTime * (e.phase === 3 ? 11 : 6)) * 0.1;
      const glowGrad = ctx.createRadialGradient(0, 4, 24, 0, 4, 128);
      glowGrad.addColorStop(
        0,
        e.phase === 3 ? `rgba(244, 63, 94, ${pulse})` : `rgba(245, 158, 11, ${pulse})`
      );
      glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, 4, 128, 0, Math.PI * 2);
      ctx.fill();
    }

    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, true);

    // Twin port & starboard dreadnought propeller blurs (spin faster in Phase 2/3)
    const propSpeed = 42 + (e.phase - 1) * 16;
    drawSpinningPropBlur(ctx, -drawW * 0.34, oy + drawH * 0.62, 22, totalTime, 1.1, propSpeed);
    drawSpinningPropBlur(ctx, drawW * 0.34, oy + drawH * 0.62, 22, totalTime, 3.7, propSpeed);

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(
        ctx,
        0,
        oy + drawH * 0.88,
        rec.flashFrac,
        e.phase === 3 ? '#FB7185' : '#F5B041',
        16
      );
    }

    drawBossPhaseDamageOverlay(ctx, e, drawW, drawH, totalTime, 'brass');
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#9B6B28';
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = e.phase === 3 ? '#F43F5E' : '#FDE047';
    ctx.beginPath();
    ctx.arc(48, -10, 5, 0, Math.PI * 2);
    ctx.arc(48, 10, 5, 0, Math.PI * 2);
    ctx.fill();
  },
};
