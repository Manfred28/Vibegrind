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
  type EngineWorldState,
  type EnemyUnit,
} from '../engineState';
import { ENEMY_DROP_RATES } from '../progression';
import type { EnemyBulletStyle } from '../sprites';
import {
  computeHitJolt,
  computeRecoilKinematics,
  computeSpawnScale,
  drawBossPhaseDamageOverlay,
  drawFlickeringWisps,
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
  steerAngleToward,
  retargetStandoff,
} from './shared';
import { clampArenaX, clampArenaY, isInsideArena } from '../engine/spawnDirector';
import type { EnemyArchetypeHandler } from './types';

// ==================== ACT 3: MOLTEN CORE FLAME-CATS ====================

/**
 * Cinder-Drake Lynx: Winged cat-dragon prowler that sweeps horizontally across upper-mid lanes
 * and exhales a roaring sweeping jet / wall of fire! Miniboss (Cinder-Drake Alpha) glides wide
 * across the cavern exhaling a blazing fire-wall curtain with weaveable gaps.
 */
export const magmaLynxHandler: EnemyArchetypeHandler = {
  kind: 'magma_lynx',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 35 : isElite ? 26 : 21),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1550 : isElite ? 450 : 175),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.magma_lynx,
  getInitialFireCooldown: () => 1.05 + Math.random() * 0.7,
  initSpawn: ({ world, edge, forcedPos, anchorBearing }) =>
    initStandardEdgeSpawn(world, edge, forcedPos, 110 + Math.random() * 125, anchorBearing),

  update(e, ctx, dt, angleToPlayer, canFire) {
    const dy = e.targetY - e.y;
    const dxTarget = e.targetX - e.x;
    const isBreathing = (e.burstShotsLeft ?? 0) > 0;

    // Rising ambient flame-wing embers
    e.sparkleTimer = (e.sparkleTimer ?? 0) - dt;
    if (e.sparkleTimer <= 0) {
      e.sparkleTimer = isBreathing ? 0.05 : 0.14;
      spawnParticle(
        ctx.world,
        e.x + (Math.random() - 0.5) * e.radius * 1.4,
        e.y + (Math.random() - 0.5) * e.radius * 0.9,
        -e.vx * 0.15 + (Math.random() - 0.5) * 32,
        -28 - Math.random() * 35,
        2.2 + Math.random() * 2.4,
        0.26 + Math.random() * 0.18,
        e.isTier2
          ? Math.random() < 0.5 ? '#C084FC' : '#F5D0FE'
          : Math.random() < 0.5 ? '#FB923C' : '#FDE047',
        0.92
      );
    }

    if (isBreathing) {
      // Sweeping cat-dragon glide while exhaling a fiery curtain/breath arc!
      const sweepSpeed = e.isMiniboss ? 255 : e.isElite ? 205 : 175;
      e.vx = (e.burstDir ?? e.orbitDir) * sweepSpeed;
      e.vy = Math.sin(e.stateTimer * 5.2) * 32;
    } else if (e.telegraphTimer > 0) {
      // Brief crouched throat-charge hover before swooping breath
      e.vx *= 0.85;
      e.vy *= 0.85;
    } else if (e.stateTimer < 0.85) {
      e.vx = Math.max(-210, Math.min(210, dxTarget * 2.2));
      e.vy = Math.max(-165, Math.min(165, dy * 2.0));
    } else {
      const strafeAmp = e.isMiniboss ? 240 : 195;
      e.vx = Math.sin(e.stateTimer * (e.isMiniboss ? 2.6 : 2.2) + e.id) * strafeAmp * e.orbitDir;
      e.vy = Math.max(-110, Math.min(125, dy * 1.9)) + Math.cos(e.stateTimer * 1.9 + e.id) * 26;
    }

    e.x = clampArenaX(ctx.world, e.stateTimer, e.x + e.vx * dt, 0.65, 54, e.x);
    if (isBreathing && (e.x <= 60 || e.x >= WORLD_W - 60)) {
      e.burstDir = -(e.burstDir ?? 1);
    }
    e.y = clampArenaY(ctx.world, e.stateTimer, e.y + e.vy * dt, 0.65, 48, 48, e.y);
    e.angle = isBreathing || e.telegraphTimer > 0 ? e.telegraphAngle : angleToPlayer;

    if (canFire && isInsideArena(ctx.world, e.x, e.y, 26)) {
      // Active Dragon-Breath sweep pulses
      if ((e.burstShotsLeft ?? 0) > 0) {
        const baseSpd = Math.min(315, (e.isMiniboss ? 245 : 235) + e.level * 2.2);
        // Continuously steer dragon breath smoothly toward predicted intercept so constant sideways gliding gets caught
        const p = ctx.world.player;
        const distToP = Math.hypot(p.x - e.x, p.y - e.y);
        const leadSec = Math.min(1.45, distToP / (baseSpd * 1.14));
        const predX = Math.max(40, Math.min(WORLD_W - 40, p.x + p.vx * leadSec * (e.isMiniboss ? 0.72 : 0.92)));
        const predY = Math.max(60, Math.min(WORLD_H - 40, p.y + p.vy * leadSec * (e.isMiniboss ? 0.72 : 0.92)));
        const desiredLead = Math.atan2(predY - e.y, predX - e.x);
        e.telegraphAngle = steerAngleToward(
          e.telegraphAngle,
          desiredLead,
          (e.isMiniboss ? 3.2 : 3.6) * dt
        );
        e.burstTimer = (e.burstTimer ?? 0) - dt;
        if (e.burstTimer <= 0) {
          e.burstShotsLeft = (e.burstShotsLeft ?? 1) - 1;
          e.burstTimer = e.isMiniboss ? 0.13 : 0.14;
          const atk = getScaledEnemyAttack('magma_spark', e.level, e.isElite || Boolean(e.isMiniboss));
          const muzzleX = e.x + Math.cos(e.telegraphAngle) * 18;
          const muzzleY = e.y + Math.sin(e.telegraphAngle) * 18;

          if (e.isMiniboss) {
            // Tracking Cat-Dragon Fire Wall: aimed sweeping breath + flanking shards
            const sweepOff = ((e.burstShotsLeft ?? 0) - 2.5) * 0.065 * (e.burstDir ?? 1);
            for (const spread of [-0.24, 0, 0.24]) {
              spawnEnemyBullet(
                ctx.world,
                muzzleX,
                muzzleY,
                e.telegraphAngle + sweepOff + spread,
                baseSpd + (spread === 0 ? 32 : -6),
                ENEMY_BULLET_RADII.pyro_ring_orb,
                spread === 0 ? 'pyro_ring_orb' : 'slag_shard',
                atk,
                4.8
              );
            }
            // Final pulse unleashes a 10-way 360° ember defense ring so circling behind is punished
            if ((e.burstShotsLeft ?? 0) === 0) {
              for (let s = 0; s < 10; s += 1) {
                const ringAngle = e.telegraphAngle + (s / 10) * Math.PI * 2;
                spawnEnemyBullet(
                  ctx.world,
                  e.x,
                  e.y,
                  ringAngle,
                  baseSpd * 0.84,
                  ENEMY_BULLET_RADII.pyro_ring_orb,
                  'pyro_ring_orb',
                  atk,
                  4.2
                );
              }
              spawnBlastRing(ctx.world, e.x, e.y, 74, '#F97316', false);
            }
          } else {
            const isVoid = Boolean(e.isTier2);
            const jetStyle: EnemyBulletStyle = isVoid ? 'void_star' : 'pyro_ring_orb';
            const flankStyle: EnemyBulletStyle = isVoid ? 'void_shard' : 'slag_shard';
            const totalPulses = e.isElite ? (isVoid ? 5 : 4) : 4;
            const pulseIdx = totalPulses - 1 - (e.burstShotsLeft ?? 0);
            const fanOff = (pulseIdx / Math.max(1, totalPulses - 1) - 0.5) * 0.26 * (e.burstDir ?? 1);
            spawnEnemyBullet(
              ctx.world,
              muzzleX,
              muzzleY,
              e.telegraphAngle + fanOff,
              baseSpd + (pulseIdx % 2 === 0 ? 22 : -8),
              ENEMY_BULLET_RADII[jetStyle],
              jetStyle,
              atk,
              4.6
            );
            if (e.isElite || isVoid) {
              spawnEnemyBullet(
                ctx.world,
                muzzleX,
                muzzleY,
                e.telegraphAngle + fanOff + 0.14 * (e.burstDir ?? 1),
                baseSpd - 12,
                ENEMY_BULLET_RADII[flankStyle],
                flankStyle,
                atk,
                4.4
              );
            }
          }
          spawnExplosionParticles(ctx.world, muzzleX, muzzleY, e.isTier2 ? '#FDE68A' : '#F97316', 3);
        }
      } else {
        e.fireCooldown -= dt;
        const chargeSpd = Math.min(315, (e.isMiniboss ? 245 : 230) + e.level * 2.2);
        if (e.fireCooldown <= 0.4 && e.telegraphTimer === 0) {
          e.telegraphTimer = 0.4;
          e.telegraphAngle = computeLeadAngle(e, ctx.world, chargeSpd, e.isMiniboss ? 0.68 : 0.86);
          e.burstDir = e.x > WORLD_W * 0.5 ? -1 : 1;
          soundEngine.playThermalCharge();
        }
        if (e.telegraphTimer > 0) {
          e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
          if (e.telegraphTimer > 0.14) {
            const lead = computeLeadAngle(e, ctx.world, chargeSpd, e.isMiniboss ? 0.68 : 0.86);
            e.telegraphAngle = steerAngleToward(e.telegraphAngle, lead, 4.5 * dt);
          }
        }
        if (e.fireCooldown <= 0) {
          e.telegraphTimer = 0;
          e.burstShotsLeft = e.isMiniboss
            ? 6
            : e.isElite
              ? e.isTier2 ? 5 : 4
              : 4;
          e.burstTimer = 0;
          e.fireCooldown = e.isMiniboss
            ? 1.95
            : Math.max(2.15, 2.95 - ctx.world.wave * 0.08);
          soundEngine.playLavaBurst();
        }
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
    const auraR = e.radius + 14 + Math.sin(totalTime * 11 + e.id) * 3;
    const auraGrad = ctx.createRadialGradient(e.x, e.y, 4, e.x, e.y, auraR);
    auraGrad.addColorStop(0, isVoid ? 'rgba(192, 132, 252, 0.34)' : 'rgba(251, 146, 60, 0.32)');
    auraGrad.addColorStop(0.6, isVoid ? 'rgba(147, 51, 234, 0.16)' : 'rgba(234, 88, 12, 0.14)');
    auraGrad.addColorStop(1, isVoid ? 'rgba(126, 34, 206, 0)' : 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(e.x, e.y, auraR, 0, Math.PI * 2);
    ctx.fill();

    if (e.telegraphTimer > 0) {
      const charge = 1 - Math.min(1, e.telegraphTimer / 0.4);
      const coneLen = (e.isMiniboss ? 220 : 150) * (0.45 + charge * 0.55);
      const halfCone = e.isMiniboss ? 0.34 : 0.24;
      ctx.translate(e.x, e.y);
      ctx.rotate(e.telegraphAngle);
      const coneGrad = ctx.createLinearGradient(0, 0, coneLen, 0);
      coneGrad.addColorStop(0, isVoid ? `rgba(245, 208, 254, ${(0.28 + charge * 0.32).toFixed(2)})` : `rgba(254, 240, 138, ${(0.28 + charge * 0.32).toFixed(2)})`);
      coneGrad.addColorStop(0.55, isVoid ? `rgba(168, 85, 247, ${(0.2 + charge * 0.22).toFixed(2)})` : `rgba(249, 115, 22, ${(0.18 + charge * 0.22).toFixed(2)})`);
      coneGrad.addColorStop(1, isVoid ? 'rgba(126, 34, 206, 0)' : 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.arc(12, 0, coneLen, -halfCone, halfCone);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isVoid
        ? `rgba(232, 121, 249, ${(0.5 + charge * 0.42).toFixed(2)})`
        : `rgba(253, 224, 71, ${(0.45 + charge * 0.45).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(12 + Math.cos(-halfCone) * coneLen, Math.sin(-halfCone) * coneLen);
      ctx.moveTo(12, 0);
      ctx.lineTo(12 + Math.cos(halfCone) * coneLen, Math.sin(halfCone) * coneLen);
      ctx.stroke();
    }
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawW = e.isMiniboss ? 142 : e.isElite ? 106 : 86;
    const drawH = drawW * aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 4.5);
    const hit = computeHitJolt(e);
    const isBreathing = (e.burstShotsLeft ?? 0) > 0;
    const isCharging = e.telegraphTimer > 0;
    const beatSin = Math.sin(totalTime * (isBreathing ? 18 : 11.5) + e.id * 1.3);
    const swell = isCharging ? 0.08 : 0;

    ctx.rotate(e.angle - Math.PI / 2 + Math.sin(totalTime * 5 + e.id) * 0.04);
    ctx.translate(hit.jitterX, rec.kickY + beatSin * 1.8);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + beatSin * 0.075 + swell),
      spawnS * rec.scaleY * hit.scaleY * (1 - beatSin * 0.04 - swell * 0.5)
    );

    drawWingbeatWhoosh(ctx, drawW * 0.48, -drawH * 0.04, beatSin, e.isTier2 ? 'rgba(192, 132, 252, 0.5)' : 'rgba(251, 146, 60, 0.45)', 2.3);

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    const lynxFrame =
      isBreathing || (e.recoilTimer ?? 0) > 0
        ? 2
        : isCharging || beatSin > 0.25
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
      lynxFrame
    );

    if (isBreathing) {
      ctx.save();
      ctx.translate(0, oy + drawH * 0.86);
      ctx.scale(1, -1);
      drawFlickeringWisps(
        ctx, 0, 0, e.isMiniboss ? 28 : 20, e.isMiniboss ? 9 : 6.5, totalTime, e.id,
        e.isTier2 ? 'rgba(168, 85, 247, 0.85)' : 'rgba(249, 115, 22, 0.8)',
        e.isTier2 ? 'rgba(245, 208, 254, 0.94)' : 'rgba(254, 240, 138, 0.92)'
      );
      ctx.restore();
    } else if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.86, rec.flashFrac, e.isTier2 ? '#C084FC' : '#F97316', 11);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#C2410C';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-14, -13);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-14, 13);
    ctx.closePath();
    ctx.fill();
  },
};

type SlagWall = 'left' | 'right' | 'top' | 'bottom';

/**
 * Finds a single-bounce bank shot from the tortie to Barnaby off one arena wall (respecting
 * arenaBounds, so canyon walls count). Returns the launch angle and the wall impact point.
 */
function pickSlagBankShot(
  e: EnemyUnit,
  world: EngineWorldState,
  radius: number,
  exclude: SlagWall[]
): { angle: number; bx: number; by: number; wall: SlagWall } | null {
  const ab = world.arenaBounds;
  const p = world.player;
  const pad = Math.max(12, radius + 4);
  const walls: Array<{ wall: SlagWall; mx: number; my: number }> = [
    { wall: 'left', mx: 2 * (ab.minX + pad) - p.x, my: p.y },
    { wall: 'right', mx: 2 * (ab.maxX - pad) - p.x, my: p.y },
    { wall: 'top', mx: p.x, my: 2 * (ab.minY + pad) - p.y },
    { wall: 'bottom', mx: p.x, my: 2 * (ab.maxY - pad) - p.y },
  ];
  let best: { angle: number; bx: number; by: number; wall: SlagWall } | null = null;
  let bestLen = Infinity;
  for (const w of walls) {
    if (exclude.includes(w.wall)) continue;
    const dx = w.mx - e.x;
    const dy = w.my - e.y;
    let t: number;
    if (w.wall === 'left' || w.wall === 'right') {
      const wx = w.wall === 'left' ? ab.minX + pad : ab.maxX - pad;
      if (Math.abs(dx) < 1) continue;
      t = (wx - e.x) / dx;
    } else {
      const wy = w.wall === 'top' ? ab.minY + pad : ab.maxY - pad;
      if (Math.abs(dy) < 1) continue;
      t = (wy - e.y) / dy;
    }
    if (t <= 0.12 || t >= 0.92) continue;
    const bx = e.x + dx * t;
    const by = e.y + dy * t;
    // The bounce point must lie on the visible stretch of that wall, not in a corner
    const onSideWall = w.wall === 'left' || w.wall === 'right';
    if (onSideWall ? by < ab.minY + 40 || by > ab.maxY - 40 : bx < ab.minX + 40 || bx > ab.maxX - 40) {
      continue;
    }
    const len = Math.hypot(dx, dy);
    if (len < bestLen) {
      bestLen = len;
      best = { angle: Math.atan2(dy, dx), bx, by, wall: w.wall };
    }
  }
  return best;
}

/**
 * Furnace Tortie: Heavy volcanic caldera-cat that advances into mid-upper arena,
 * heats up its erupting back-crater with a glowing 360° circular pressure telegraph,
 * and pulses blazing radial fire-nova rings (alternating with wall-ricochet slag bank-shots
 * and lava fissures on Elites/Miniboss Crucible Matron).
 */
export const magmaTortieHandler: EnemyArchetypeHandler = {
  kind: 'magma_tortie',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 42 : isElite ? 32 : 26),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1700 : isElite ? 560 : 280),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.magma_tortie,
  getInitialFireCooldown: () => 1.4 + Math.random() * 0.75,
  initSpawn: ({ world, edge, forcedPos, anchorBearing }) =>
    initStandardEdgeSpawn(world, edge, forcedPos, 138 + Math.random() * 115, anchorBearing),

  update(e, ctx, dt, angleToPlayer, canFire) {
    const dy = e.targetY - e.y;
    const chargingNova = e.telegraphTimer > 0;

    // Smoldering kiln-ember sparks venting from caldera back
    e.sparkleTimer = (e.sparkleTimer ?? 0) - dt;
    if (e.sparkleTimer <= 0) {
      e.sparkleTimer = chargingNova ? 0.055 : 0.16;
      const a = Math.random() * Math.PI * 2;
      spawnParticle(
        ctx.world,
        e.x + Math.cos(a) * e.radius * 0.55,
        e.y + Math.sin(a) * e.radius * 0.55,
        Math.cos(a) * (chargingNova ? 48 : 22),
        Math.sin(a) * (chargingNova ? 48 : 22) - 18,
        2.5 + Math.random() * 2.5,
        0.3 + Math.random() * 0.2,
        e.isTier2
          ? Math.random() < 0.45 ? '#F5D0FE' : '#A855F7'
          : Math.random() < 0.45 ? '#FEF08A' : '#F97316',
        0.91
      );
    }

    if (chargingNova) {
      // Plants claws down while caldera glows red-hot before 360° nova eruption
      e.vx *= 0.86;
      e.vy *= 0.86;
    } else {
      e.vy = Math.abs(dy) > 4 ? Math.max(-72, Math.min(82, dy * 1.85)) : 0;
      const cruiseSpeed = e.isMiniboss ? 92 : 66;
      if (Math.abs(dy) < 32) {
        e.vx = e.orbitDir * cruiseSpeed;
        if (e.x < ctx.world.arenaBounds.minX + 120) e.orbitDir = 1;
        if (e.x > ctx.world.arenaBounds.maxX - 120) e.orbitDir = -1;
      } else {
        e.vx = Math.max(-88, Math.min(88, (e.targetX - e.x) * 1.7));
      }
    }

    e.x = clampArenaX(ctx.world, e.stateTimer, e.x + e.vx * dt, 0.75, 66, e.x);
    e.y = clampArenaY(ctx.world, e.stateTimer, e.y + e.vy * dt, 0.75, 54, 48, e.y);
    e.angle = angleToPlayer;

    if (canFire && isInsideArena(ctx.world, e.x, e.y, 30)) {
      e.fireCooldown -= dt;

      // Telegraph circular volcanic pressure ring 0.48s before 360° nova eruption
      const nextIsNova = Math.floor(e.spiralAngle) % 2 === 0;
      if (nextIsNova && e.fireCooldown <= 0.48 && e.telegraphTimer === 0) {
        e.telegraphTimer = 0.48;
        soundEngine.playThermalCharge();
      }
      if (e.telegraphTimer > 0) {
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
      }

      if (e.fireCooldown <= 0) {
        e.telegraphTimer = 0;
        e.fireCooldown = e.isMiniboss
          ? 1.52
          : Math.max(2.05, 2.75 - ctx.world.wave * 0.08);
        const atk = getScaledEnemyAttack('magma_glob', e.level, e.isElite || Boolean(e.isMiniboss));
        const volleyNum = Math.floor(e.spiralAngle);
        e.spiralAngle += 1;

        const isVoid = Boolean(e.isTier2);
        if (volleyNum % 2 === 0) {
          const spokes = e.isMiniboss ? 14 : (e.isElite ? 11 : 9) + (isVoid ? 1 : 0);
          const orbSpd = Math.min(248, (e.isMiniboss ? 196 : 182) + e.level * 1.6);
          const rotOff = volleyNum * 0.24;
          const outerStyle: EnemyBulletStyle = isVoid ? 'void_orb' : 'pyro_ring_orb';
          const innerStyle: EnemyBulletStyle = isVoid ? 'void_star' : 'magma_glob';
          for (let s = 0; s < spokes; s += 1) {
            const a = rotOff + (s / spokes) * Math.PI * 2;
            spawnEnemyBullet(ctx.world, e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14, a, orbSpd, ENEMY_BULLET_RADII[outerStyle], outerStyle, atk, 4.8);
          }
          if (e.isMiniboss || e.isElite || isVoid) {
            const innerCount = e.isMiniboss ? 10 : isVoid && !e.isElite ? 4 : 5;
            for (let s = 0; s < innerCount; s += 1) {
              const a = rotOff + ((s + 0.5) / innerCount) * Math.PI * 2;
              spawnEnemyBullet(ctx.world, e.x + Math.cos(a) * 10, e.y + Math.sin(a) * 10, a, orbSpd * 0.72, ENEMY_BULLET_RADII[innerStyle], innerStyle, atk, 5.0);
            }
          }
          spawnBlastRing(ctx.world, e.x, e.y, e.isMiniboss ? 98 : 72, isVoid ? '#C084FC' : '#F97316', false);
          spawnExplosionParticles(ctx.world, e.x, e.y, isVoid ? '#A855F7' : '#FB923C', 16);
          soundEngine.playLavaBurst();
        } else {
          // Slag Bank-Shot (replaces the old splitting magma mortar, see Brief 03 / BACKLOG §9):
          // a heavy slag saw aimed at Barnaby's mirror image across a wall, so it ricochets once
          // and comes back at him from a new angle. A wall glint marks the bounce point at launch.
          // One read: watch the glint, then step off the rebound line.
          const sawSpd = Math.min(215, 160 + e.level * 1.6);
          const sawStyle: EnemyBulletStyle = isVoid ? 'void_orb' : 'magma_glob';
          const shots = e.isMiniboss ? 2 : e.isElite ? 2 : 1;
          const usedWalls: SlagWall[] = [];
          for (let k = 0; k < shots; k += 1) {
            const bank = pickSlagBankShot(e, ctx.world, ENEMY_BULLET_RADII[sawStyle], usedWalls);
            if (bank) usedWalls.push(bank.wall);
            const aim = bank ? bank.angle : angleToPlayer + (k === 0 ? 0 : 0.3);
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(aim) * 16,
              e.y + Math.sin(aim) * 16,
              aim,
              sawSpd,
              ENEMY_BULLET_RADII[sawStyle],
              sawStyle,
              atk,
              5.2,
              undefined,
              undefined,
              false,
              undefined,
              { bouncesRemaining: 1 }
            );
            if (bank) {
              spawnBlastRing(ctx.world, bank.bx, bank.by, 30, isVoid ? '#C084FC' : '#FDBA74', false);
              spawnExplosionParticles(ctx.world, bank.bx, bank.by, isVoid ? '#E9D5FF' : '#FED7AA', 6);
            }
          }
          if (e.isMiniboss) {
            spawnEnemyBullet(ctx.world, e.x, e.y + 12, angleToPlayer, sawSpd * 0.9, ENEMY_BULLET_RADII[sawStyle], sawStyle, atk, 5.0);
          }
          soundEngine.playRicochetPing(1);

          if ((e.isElite || e.isMiniboss) && ctx.world.lavaFissures.length < 3) {
            const fissAtk = getScaledEnemyAttack('lava_fissure', e.level, Boolean(e.isMiniboss));
            const fx = Math.max(92, Math.min(WORLD_W - 92, ctx.world.player.x + ctx.world.player.vx * 0.35));
            const fy = Math.max(190, Math.min(WORLD_H - 76, ctx.world.player.y + ctx.world.player.vy * 0.35));
            ctx.world.lavaFissures.push({
              x: fx,
              y: fy,
              radius: e.isMiniboss ? 62 : 52,
              age: 0,
              duration: e.isMiniboss ? 1.12 : 1.22,
              damage: fissAtk.damage,
              accuracy: fissAtk.accuracy,
            });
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
    const isVoid = Boolean(e.isTier2);
    ctx.save();
    const baseR = e.radius + 16 + Math.sin(totalTime * 8 + e.id) * 3;
    const baseGrad = ctx.createRadialGradient(e.x, e.y, 6, e.x, e.y, baseR);
    baseGrad.addColorStop(0, isVoid ? 'rgba(217, 174, 88, 0.24)' : 'rgba(239, 68, 68, 0.34)');
    baseGrad.addColorStop(0.65, isVoid ? 'rgba(148, 163, 184, 0.1)' : 'rgba(249, 115, 22, 0.16)');
    baseGrad.addColorStop(1, isVoid ? 'rgba(15, 23, 42, 0)' : 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.arc(e.x, e.y, baseR, 0, Math.PI * 2);
    ctx.fill();

    if (e.telegraphTimer > 0) {
      const charge = 1 - Math.min(1, e.telegraphTimer / 0.48);
      const ringR = e.radius + 14 + charge * (e.isMiniboss ? 52 : 34);
      ctx.fillStyle = isVoid ? `rgba(168, 85, 247, ${(0.09 + charge * 0.18).toFixed(2)})` : `rgba(249, 115, 22, ${(0.08 + charge * 0.18).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, ringR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isVoid ? `rgba(245, 208, 254, ${(0.55 + charge * 0.42).toFixed(2)})` : `rgba(254, 240, 138, ${(0.5 + charge * 0.45).toFixed(2)})`;
      ctx.lineWidth = e.isMiniboss ? 3.0 : 2.1;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(e.x, e.y, ringR, totalTime * 2.4, totalTime * 2.4 + Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawW = e.isMiniboss ? 152 : e.isElite ? 118 : 98;
    const drawH = drawW * aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.5);
    const hit = computeHitJolt(e);
    const novaCharge = e.telegraphTimer > 0 ? Math.min(1, 1 - e.telegraphTimer / 0.85) : 0;
    const furnaceSwell = Math.sin(totalTime * (novaCharge > 0 ? 18 : 4.8) + e.id) * 0.035 + novaCharge * 0.13;

    ctx.rotate(e.angle - Math.PI / 2 + Math.sin(totalTime * 2.8 + e.id) * 0.03);
    ctx.translate(hit.jitterX, rec.kickY);
    ctx.scale(spawnS * rec.scaleX * hit.scaleX * (1 + furnaceSwell), spawnS * rec.scaleY * hit.scaleY * (1 + furnaceSwell * 0.85));

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    const tortieFrame = (e.recoilTimer ?? 0) > 0 ? 2 : e.telegraphTimer > 0 ? 1 : 0;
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
      tortieFrame
    );

    if (novaCharge > 0) {
      ctx.save();
      ctx.globalAlpha = 0.45 + novaCharge * 0.45;
      ctx.strokeStyle = e.isTier2 ? '#F5D0FE' : '#FEF08A';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, drawW * (0.28 + novaCharge * 0.12), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.86, rec.flashFrac, e.isTier2 ? '#C084FC' : '#FB923C', e.isMiniboss ? 16 : 12);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#7C2D12';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
  },
};

/**
 * Pyro-Caracal (Flame-Serpent Weaver): Replaces generic snipers with mystical wavy fire-magic!
 * Channels twin opposing-phase sinusoidal Flame-Serpent Streams that snake gracefully down
 * the arena in S-curves, forcing rhythmic lateral weaving. Miniboss (Solar-Mane Weaver)
 * conjures twin helix flame-serpents alternating with a sweeping solar flame crescent.
 */
export const magmaCaracalHandler: EnemyArchetypeHandler = {
  kind: 'magma_caracal',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 34 : isElite ? 25 : 21),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1600 : isElite ? 500 : 240),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.magma_caracal,
  getInitialFireCooldown: () => 1.15 + Math.random() * 0.75,
  initSpawn: ({ world, edge, forcedPos, anchorBearing }) =>
    initStandardEdgeSpawn(world, edge, forcedPos, 88 + Math.random() * 92, anchorBearing),

  update(e, ctx, dt, angleToPlayer, canFire) {
    const castingRibbon = (e.burstShotsLeft ?? 0) > 0;

    // Orbiting golden-orange spark motes from caracal flame-crescents
    e.sparkleTimer = (e.sparkleTimer ?? 0) - dt;
    if (e.sparkleTimer <= 0) {
      e.sparkleTimer = castingRibbon ? 0.05 : 0.14;
      const orbitA = e.stateTimer * 6 + e.id;
      spawnParticle(
        ctx.world,
        e.x + Math.cos(orbitA) * (e.radius + 6),
        e.y + Math.sin(orbitA) * (e.radius + 6),
        (Math.random() - 0.5) * 24,
        -24 - Math.random() * 24,
        2.0 + Math.random() * 2.0,
        0.26 + Math.random() * 0.16,
        e.isTier2
          ? Math.random() < 0.5 ? '#F5D0FE' : '#C084FC'
          : Math.random() < 0.5 ? '#FEF08A' : '#FB923C',
        0.92
      );
    }

    if (e.telegraphTimer > 0 || castingRibbon) {
      e.vx *= 0.86;
      e.vy *= 0.86;
    } else {
      const dx = e.targetX - e.x;
      const dy = e.targetY - e.y;
      const cap = e.isMiniboss ? 195 : 148;
      e.vx = Math.max(-cap, Math.min(cap, dx * 2.4));
      e.vy = Math.max(-cap, Math.min(cap, dy * 2.4));
    }

    e.x = clampArenaX(ctx.world, e.stateTimer, e.x + e.vx * dt, 0.7, 54, e.x);
    e.y = clampArenaY(ctx.world, e.stateTimer, e.y + e.vy * dt, 0.7, 46, 64, e.y);
    e.angle = e.telegraphTimer > 0 || castingRibbon ? e.telegraphAngle : angleToPlayer;

    if (canFire && isInsideArena(ctx.world, e.x, e.y, 28)) {
      if ((e.burstShotsLeft ?? 0) > 0) {
        const spd = Math.min(275, (e.isMiniboss ? 225 : 206) + e.level * 1.6);
        if (e.isMiniboss) {
          const lead = computeLeadAngle(e, ctx.world, spd, 0.55);
          e.telegraphAngle = steerAngleToward(e.telegraphAngle, lead, 2.2 * dt);
        }
        e.burstTimer = (e.burstTimer ?? 0) - dt;
        if (e.burstTimer <= 0) {
          e.burstShotsLeft = (e.burstShotsLeft ?? 1) - 1;
          // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
          e.burstTimer = e.isMiniboss ? 0.18 : 0.22;
          const base = e.telegraphAngle;
          const atk = getScaledEnemyAttack('slag_lance', e.level, e.isElite || Boolean(e.isMiniboss));
          const waveAtk = { ...atk, damage: Math.max(10, Math.round(atk.damage * 0.56)), isHeavy: false };
          const perpX = -Math.sin(base);
          const perpY = Math.cos(base);
          const pawOffset = 14;
          const pulsePhase = (e.burstShotsLeft ?? 0) * 0.45;

          const isVoid = Boolean(e.isTier2);
          const serpentStyle: EnemyBulletStyle = isVoid ? 'void_orb' : 'pyro_ring_orb';
          const spineStyle: EnemyBulletStyle = isVoid ? 'void_lance' : 'slag_shard';
          spawnEnemyBullet(ctx.world, e.x + Math.cos(base) * 18 + perpX * pawOffset, e.y + Math.sin(base) * 18 + perpY * pawOffset, base, spd, ENEMY_BULLET_RADII[serpentStyle], serpentStyle, waveAtk, 5.2, undefined, { amp: 36, freq: 5.2, phase: pulsePhase });
          spawnEnemyBullet(ctx.world, e.x + Math.cos(base) * 18 - perpX * pawOffset, e.y + Math.sin(base) * 18 - perpY * pawOffset, base, spd, ENEMY_BULLET_RADII[serpentStyle], serpentStyle, waveAtk, 5.2, undefined, { amp: 36, freq: 5.2, phase: pulsePhase + Math.PI });
          if ((e.isMiniboss || isVoid) && (e.burstShotsLeft ?? 0) % 2 === 0) {
            spawnEnemyBullet(ctx.world, e.x + Math.cos(base) * 22, e.y + Math.sin(base) * 22, base, spd * 1.24, ENEMY_BULLET_RADII[spineStyle], spineStyle, atk, 4.6);
          }

          if ((e.burstShotsLeft ?? 0) === 0) {
            // Relocate smoothly after finishing the wavy flame-ribbon weave
            retargetStandoff(e, ctx.world, 146);
          }
        }
      } else {
        e.fireCooldown -= dt;
        const chargeSpd = Math.min(275, (e.isMiniboss ? 225 : 206) + e.level * 1.6);
        if (e.fireCooldown <= 0.58 && e.telegraphTimer === 0) {
          e.telegraphTimer = 0.58;
          e.telegraphAngle = computeLeadAngle(e, ctx.world, chargeSpd, e.isMiniboss ? 0.58 : 0.6);
          soundEngine.playThermalCharge();
        }
        if (e.telegraphTimer > 0) {
          e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
          if (e.telegraphTimer > 0.22) {
            const lead = computeLeadAngle(e, ctx.world, chargeSpd, e.isMiniboss ? 0.58 : 0.6);
            e.telegraphAngle = steerAngleToward(e.telegraphAngle, lead, 3.8 * dt);
          }
        }
        if (e.fireCooldown <= 0) {
          e.telegraphTimer = 0;
          e.burstShotsLeft = e.isMiniboss
            ? 5
            : e.isElite
              ? e.isTier2 ? 4 : 3
              : 2;
          e.burstTimer = 0;
          e.fireCooldown = e.isMiniboss
            ? 2.2
            : Math.max(2.65, 3.45 - ctx.world.wave * 0.08);
        }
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
    const spin = totalTime * 3.6 + e.id;
    const ringR = e.radius + 11;
    ctx.strokeStyle = isVoid ? 'rgba(217, 174, 88, 0.48)' : 'rgba(251, 146, 60, 0.42)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, ringR, spin, spin + 1.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(e.x, e.y, ringR, spin + Math.PI, spin + Math.PI + 1.35);
    ctx.stroke();

    if (e.telegraphTimer > 0) {
      const charge = 1 - Math.min(1, e.telegraphTimer / 0.56);
      const len = e.isMiniboss ? 290 : 210;
      const cos = Math.cos(e.telegraphAngle);
      const sin = Math.sin(e.telegraphAngle);
      const nx = -sin;
      const ny = cos;

      ctx.strokeStyle = isVoid ? `rgba(232, 121, 249, ${(0.42 + charge * 0.48).toFixed(2)})` : `rgba(253, 224, 71, ${(0.35 + charge * 0.5).toFixed(2)})`;
      ctx.lineWidth = e.isMiniboss ? 2.4 : 1.7;
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        for (let step = 0; step <= 14; step += 1) {
          const t = step / 14;
          const dist = 16 + t * len;
          const wave = Math.sin(t * Math.PI * 2.5 - totalTime * 10) * 20 * sign * t;
          const px = e.x + cos * dist + nx * wave;
          const py = e.y + sin * dist + ny * wave;
          if (step === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawH = e.isMiniboss ? 152 : e.isElite ? 116 : 98;
    const drawW = drawH / aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 4.5);
    const hit = computeHitJolt(e);
    const hoverY = Math.sin(totalTime * 5.4 + e.id) * 3.2;

    ctx.rotate(e.angle - Math.PI / 2 + Math.sin(totalTime * 4.2 + e.id) * 0.045);
    ctx.translate(hit.jitterX, hoverY + rec.kickY);
    ctx.scale(spawnS * rec.scaleX * hit.scaleX, spawnS * rec.scaleY * hit.scaleY);

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    const wispOuter = e.isTier2 ? 'rgba(168, 85, 247, 0.78)' : 'rgba(249, 115, 22, 0.72)';
    const wispInner = e.isTier2 ? 'rgba(245, 208, 254, 0.92)' : 'rgba(254, 240, 138, 0.9)';
    drawFlickeringWisps(ctx, -drawW * 0.22, oy + drawH * 0.2, 20, 5.5, totalTime, e.id * 1.7, wispOuter, wispInner);
    drawFlickeringWisps(ctx, drawW * 0.22, oy + drawH * 0.2, 20, 5.5, totalTime, e.id * 1.7 + 2.3, wispOuter, wispInner);

    const caracalFrame =
      (e.recoilTimer ?? 0) > 0
        ? 2
        : e.telegraphTimer > 0 || Math.sin(totalTime * 5.4 + e.id) > 0.35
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
      caracalFrame
    );

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.88, rec.flashFrac, e.isTier2 ? '#C084FC' : '#FDE047', e.isMiniboss ? 14 : 10);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#9A3412';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-10, -18);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-10, 18);
    ctx.closePath();
    ctx.fill();
  },
};

// ==================== ACT 3 BOSS: IGNIS VON VULCAN ====================

export const bossIgnisHandler: EnemyArchetypeHandler = {
  kind: 'boss_ignis',
  isBoss: true,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: () => 70,
  getScoreValue: () => 4200,
  getBaseDropChance: () => ENEMY_DROP_RATES.boss_primary,
  getInitialFireCooldown: () => 1.35,

  initSpawn() {
    return {
      x: WORLD_W * 0.5,
      y: -96,
      vx: 0,
      vy: 62,
      targetX: WORLD_W * 0.5,
      targetY: 148,
      bossStepIndex: 0,
      bossLullTimer: 0,
      bossSlamState: 'none',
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
      (e.bossSlamState ?? 'none') !== 'none' ||
      (e.bossStreamTimer ?? 0) > 0;
    if (nextPhase > e.phase && !isBusyInAction) {
      e.phase = nextPhase;
      e.phaseShiftTimer = 1.05;
      e.telegraphTimer = 0;
      e.bossSlamState = 'none';
      e.bossSlamLocked = false;
      e.bossSlamChainLeft = 0;
      e.bossStreamTimer = 0;
      e.bossStepIndex = 0;
      e.bossLullTimer = 1.2;
      e.fireCooldown = 0.5;
      soundEngine.playBossHorn();
      world.shakeMagnitude = 12;
      spawnFloatingText(
        world,
        e.x,
        e.y + 74,
        e.isTier2
          ? e.phase === 2 ? 'NULL-CORE OVERPRESSURE!' : 'ECLIPSE MELTDOWN!'
          : e.phase === 2 ? 'BESSEMER OVERPRESSURE!' : 'CORE MELTDOWN!',
        e.isTier2 ? '#E879F9' : '#FB923C',
        1.35
      );
    }

    const slamState = e.bossSlamState ?? 'none';

    // 1. Signature Special: VULCAN CRUCIBLE METEOR SLAM (Telegraph -> Plunge -> Shockwave -> [T2 Chain-Slam] -> Thruster Ascent!)
    if (slamState === 'telegraph') {
      const totalDur = Math.max(0.5, e.bossSpecialTelegraphMax ?? 0.88);
      e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
      const progress = 1 - e.telegraphTimer / totalDur;
      const slamR = e.bossSpecialRadius ?? 108;

      // Coil slightly upward while charging forge thrusters
      e.vx *= 0.85;
      e.vy = -22 * (1 - progress);
      e.y = Math.max(96, e.y + e.vy * dt);

      // Track Barnaby directly for first 42% of charge, then LOCK impact crater & spawn synced fissure!
      if (progress < 0.42 && !e.bossSlamLocked) {
        const tx = Math.max(115, Math.min(WORLD_W - 115, world.player.x + world.player.vx * 0.22));
        const ty = Math.max(340, Math.min(WORLD_H - 96, world.player.y + world.player.vy * 0.18));
        e.bossSlamTargetX = e.bossSlamTargetX !== undefined ? e.bossSlamTargetX + (tx - e.bossSlamTargetX) * Math.min(1, 9 * dt) : tx;
        e.bossSlamTargetY = e.bossSlamTargetY !== undefined ? e.bossSlamTargetY + (ty - e.bossSlamTargetY) * Math.min(1, 9 * dt) : ty;
      } else if (!e.bossSlamLocked) {
        e.bossSlamLocked = true;
        const lockX = e.bossSlamTargetX ?? world.player.x;
        const lockY = e.bossSlamTargetY ?? Math.max(360, world.player.y);
        const heavyAtk = getScaledEnemyAttack('ignis_heavy', e.level);
        const plungeDur = 0.32;
        // Synced lava crater hazard detonates at the exact millisecond Ignis touches down!
        world.lavaFissures.push({
          x: lockX,
          y: lockY,
          radius: slamR,
          age: 0,
          duration: e.telegraphTimer + plungeDur,
          damage: Math.round(heavyAtk.damage * 0.92),
          accuracy: heavyAtk.accuracy,
        });
      }

      const tx = e.bossSlamTargetX ?? world.player.x;
      const ty = e.bossSlamTargetY ?? 520;
      e.telegraphAngle = Math.atan2(ty - e.y, tx - e.x);
      e.angle = e.telegraphAngle;

      // Draw-in thruster sparks around Ignis's hull
      if (Math.random() < dt * 34) {
        const a = Math.random() * Math.PI * 2;
        const dist = 36 + Math.random() * 48;
        spawnParticle(
          world,
          e.x + Math.cos(a) * dist,
          e.y + Math.sin(a) * dist,
          -Math.cos(a) * 125,
          -Math.sin(a) * 125,
          3.4,
          0.22,
          e.bossSlamLocked ? '#FFFBEB' : '#FB923C',
          0.95,
          'spark'
        );
      }

      if (e.telegraphTimer === 0) {
        e.bossSlamState = 'plunge';
        e.bossSlamStartX = e.x;
        e.bossSlamStartY = e.y;
        e.bossSlamTimer = 0.32;
        soundEngine.playFurnaceBeamRoar();
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 8.0);
      }
      return 'keep';
    }

    if (slamState === 'plunge') {
      const plungeDur = 0.32;
      e.bossSlamTimer = Math.max(0, (e.bossSlamTimer ?? 0) - dt);
      const t = 1 - e.bossSlamTimer / plungeDur;
      // Heavy kinetic acceleration curve (t^1.6) so the plunge feels explosive & weighty
      const ease = Math.pow(Math.max(0, Math.min(1, t)), 1.6);
      const sx = e.bossSlamStartX ?? e.x;
      const sy = e.bossSlamStartY ?? e.y;
      const tx = e.bossSlamTargetX ?? WORLD_W * 0.5;
      const ty = e.bossSlamTargetY ?? 520;
      const prevX = e.x;
      const prevY = e.y;
      e.x = sx + (tx - sx) * ease;
      e.y = sy + (ty - sy) * ease;
      e.vx = (e.x - prevX) / Math.max(0.001, dt);
      e.vy = (e.y - prevY) / Math.max(0.001, dt);
      e.angle = Math.atan2(ty - sy, tx - sx);

      // Blazing volcanic meteor wake trailing behind Ignis during plunge
      if (Math.random() < dt * 55) {
        spawnParticle(
          world,
          e.x + (Math.random() - 0.5) * 44,
          e.y + (Math.random() - 0.5) * 32,
          -e.vx * 0.15 + (Math.random() - 0.5) * 70,
          -e.vy * 0.15 + (Math.random() - 0.5) * 70,
          4.2 + Math.random() * 2.5,
          0.3,
          Math.random() < 0.5 ? '#FEF08A' : '#F97316',
          0.92,
          'spark'
        );
      }

      if (e.bossSlamTimer === 0) {
        const isVoid = Boolean(e.isTier2);
        const spreadAtk = getScaledEnemyAttack('magma_spark', e.level);
        const heavyAtk = getScaledEnemyAttack('ignis_heavy', e.level);
        const fissureAtk = getScaledEnemyAttack('lava_fissure', e.level);
        const toPlayer = Math.atan2(world.player.y - e.y, world.player.x - e.x);
        const spokes = e.phase === 3 ? 14 : e.phase === 2 ? 12 : 10;

        // Double-staggered shockwave: brisk inner shards + slower offset outer embers for a readable weave
        for (let s = 0; s < spokes; s += 1) {
          const a = toPlayer + (s / spokes) * Math.PI * 2;
          const isShard = s % 2 === 0;
          const style: EnemyBulletStyle = isVoid
            ? isShard ? 'void_lance' : 'void_star'
            : isShard ? 'slag_shard' : 'pyro_ring_orb';
          spawnEnemyBullet(world, e.x + Math.cos(a) * 28, e.y + Math.sin(a) * 28, a, isShard ? 255 : 172, ENEMY_BULLET_RADII[style], style, isShard ? heavyAtk : spreadAtk, 4.8);
        }

        if (e.phase >= 2) {
          for (const side of [-1, 1]) {
            if (world.lavaFissures.length >= 6) break;
            const fx = Math.max(108, Math.min(WORLD_W - 108, e.x + side * 175));
            const fy = Math.max(270, Math.min(WORLD_H - 88, e.y + (e.phase === 3 ? 28 : 0)));
            world.lavaFissures.push({
              x: fx,
              y: fy,
              radius: e.phase === 3 ? 88 : 80,
              age: 0,
              duration: 1.05,
              damage: Math.round(fissureAtk.damage * 0.85),
              accuracy: fissureAtk.accuracy,
            });
          }
        }

        // T2 Signature Twist: Twin Crucible Chain-Slam — immediately coil into a 2nd follow-up slam!
        if (isVoid && (e.bossSlamChainLeft ?? 0) > 0) {
          e.bossSlamChainLeft = (e.bossSlamChainLeft ?? 1) - 1;
          e.bossSlamState = 'telegraph';
          e.bossSlamLocked = false;
          e.telegraphTimer = 0.76;
          e.bossSpecialTelegraphMax = 0.76;
          e.bossSpecialRadius = Math.max(96, (e.bossSpecialRadius ?? 112) - 8);
          e.bossSlamTargetX = Math.max(115, Math.min(WORLD_W - 115, world.player.x));
          e.bossSlamTargetY = Math.max(340, Math.min(WORLD_H - 96, world.player.y));
          e.telegraphAngle = Math.atan2(e.bossSlamTargetY - e.y, e.bossSlamTargetX - e.x);
          spawnFloatingText(world, e.x, e.y - 36, 'AFTERSHOCK CHAIN-SLAM!', '#E879F9', 1.28);
          soundEngine.playGiantCannonCharge();
        } else {
          e.bossSlamState = 'recover';
          e.bossSlamStartX = e.x;
          e.bossSlamStartY = e.y;
          e.bossSlamTimer = 0.72;
        }

        e.recoilTimer = 0.28;
        soundEngine.playLavaBurst();
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 14.0);
        spawnBlastRing(world, e.x, e.y, (e.bossSpecialRadius ?? 110) * 1.15, isVoid ? '#C084FC' : '#FB923C', false);
        spawnBlastRing(world, e.x, e.y, 76, isVoid ? '#F5D0FE' : '#FEF08A', false);
        spawnExplosionParticles(world, e.x, e.y, isVoid ? '#A855F7' : '#F97316', 28);
      }
      return 'keep';
    }

    if (slamState === 'recover') {
      const recDur = 0.72;
      e.bossSlamTimer = Math.max(0, (e.bossSlamTimer ?? 0) - dt);
      const t = 1 - e.bossSlamTimer / recDur;
      // Hold dramatic impact crouch for first 20%, then jet smoothly back up to upper foundry gantry!
      const climbT = Math.max(0, (t - 0.2) / 0.8);
      const smooth = climbT * climbT * (3 - 2 * climbT);
      const sx = e.bossSlamStartX ?? e.x;
      const sy = e.bossSlamStartY ?? e.y;
      const homeX = Math.max(220, Math.min(WORLD_W - 220, sx));
      const homeY = 148;
      const prevX = e.x;
      const prevY = e.y;
      e.x = sx + (homeX - sx) * smooth;
      e.y = sy + (homeY - sy) * smooth;
      e.vx = (e.x - prevX) / Math.max(0.001, dt);
      e.vy = (e.y - prevY) / Math.max(0.001, dt);
      e.angle = Math.PI / 2;

      if (Math.random() < dt * 20) {
        spawnParticle(
          world,
          e.x + (Math.random() - 0.5) * 56,
          e.y + 24,
          (Math.random() - 0.5) * 40,
          75 + Math.random() * 40,
          5.0,
          0.35,
          '#CBD5E1',
          0.55,
          'smoke'
        );
      }

      if (e.bossSlamTimer === 0) {
        e.bossSlamState = 'none';
        e.bossSlamLocked = false;
        e.fireCooldown = 0.28;
      }
      return 'keep';
    }

    // Standard heavy foundry-gantry cruise across upper arena
    const desiredX = WORLD_W * 0.5 + Math.sin(e.stateTimer * 0.58) * 310;
    const desiredY = 148 + Math.sin(e.stateTimer * 0.95) * 20;
    const prevX = e.x;
    const prevY = e.y;
    e.x += (desiredX - e.x) * Math.min(1, 2.0 * dt);
    e.y += (desiredY - e.y) * Math.min(1, 2.0 * dt);
    e.vx = (e.x - prevX) / Math.max(0.001, dt);
    e.vy = (e.y - prevY) / Math.max(0.001, dt);
    e.angle = Math.PI / 2 + Math.cos(e.stateTimer * 0.58) * 0.06;

    if (e.y < 60) return 'keep';

    const prowX = e.x;
    const prowY = e.y + 44;

    // 2. Steam-Vent Cooling Lull (dorsal furnace vents billow white cooling steam — clear DPS window!)
    if ((e.bossLullTimer ?? 0) > 0) {
      e.bossLullTimer = Math.max(0, (e.bossLullTimer ?? 0) - dt);
      if (Math.random() < dt * 16) {
        const side = Math.random() < 0.5 ? -1 : 1;
        spawnParticle(
          world,
          e.x + side * 58,
          e.y - 12,
          side * (26 + Math.random() * 28),
          -50 - Math.random() * 40,
          5.5 + Math.random() * 3.5,
          0.48,
          '#E2E8F0',
          0.52,
          'smoke'
        );
      }
      return 'keep';
    }

    // 2b. T2 Signature Continuous Dorsal Smokestack Ember-Rain (sweeping active-following arc!)
    if ((e.bossStreamTimer ?? 0) > 0) {
      e.bossStreamTimer = Math.max(0, (e.bossStreamTimer ?? 0) - dt);
      e.bossStreamTick = (e.bossStreamTick ?? 0) - dt;
      if ((e.bossStreamTick ?? 0) <= 0) {
        e.bossStreamTick = 0.15;
        e.recoilTimer = 0.08;
        const dir = e.bossStreamDir ?? 1;
        const curSweep = (e.bossStreamAngle ?? 0) + dir * 0.13;
        e.bossStreamAngle = curSweep;
        const spreadAtk = getScaledEnemyAttack('magma_spark', e.level);
        const heavyAtk = getScaledEnemyAttack('ignis_heavy', e.level);
        const sweepA = (e.bossAimAxis ?? Math.PI * 0.5) + Math.sin(curSweep) * 0.55;
        for (const side of [-1, 1]) {
          const sx = e.x + side * 56;
          const sy = e.y - 8;
          spawnEnemyBullet(world, sx, sy, sweepA + side * 0.2, 224, ENEMY_BULLET_RADII.void_star, 'void_star', spreadAtk, 4.6);
          spawnEnemyBullet(world, sx, sy, sweepA + side * 0.48, 192, ENEMY_BULLET_RADII.void_lance, 'void_lance', heavyAtk, 4.6);
        }
      }
      if ((e.bossStreamTimer ?? 0) === 0) {
        e.fireCooldown = 0.36;
      }
      return 'keep';
    }

    // 3. Scripted per-phase choreography
    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0) {
      const isVoid = Boolean(e.isTier2);
      const shardStyle: EnemyBulletStyle = isVoid ? 'void_lance' : 'slag_shard';
      const globStyle: EnemyBulletStyle = isVoid ? 'void_orb' : 'magma_glob';
      const ringStyle: EnemyBulletStyle = isVoid ? 'void_star' : 'pyro_ring_orb';
      const spreadAtk = getScaledEnemyAttack('magma_spark', e.level);
      const globAtk = getScaledEnemyAttack('magma_glob', e.level);
      const heavyAtk = getScaledEnemyAttack('ignis_heavy', e.level);
      const fissureAtk = getScaledEnemyAttack('lava_fissure', e.level);
      const aimed = Math.atan2(world.player.y - prowY, world.player.x - prowX);
      const step = e.bossStepIndex ?? 0;

      const startCrucibleMeteorSlam = (telegraphSec: number, craterRadius: number): void => {
        if (hasOtherLivingBoss(world, e.id)) {
          if (world.doubleBossSpecialStaggerTimer > 0) {
            e.fireCooldown = 0.65;
            return;
          }
          world.doubleBossSpecialStaggerTimer = 3.0;
        }
        e.bossSlamState = 'telegraph';
        e.bossSlamLocked = false;
        e.bossSlamChainLeft = isVoid && e.phase >= 2 ? 1 : 0;
        e.telegraphTimer = telegraphSec;
        e.bossSpecialTelegraphMax = telegraphSec;
        e.bossSpecialRadius = craterRadius;
        e.bossSlamTargetX = Math.max(115, Math.min(WORLD_W - 115, world.player.x));
        e.bossSlamTargetY = Math.max(340, Math.min(WORLD_H - 96, world.player.y));
        e.telegraphAngle = Math.atan2(e.bossSlamTargetY - e.y, e.bossSlamTargetX - e.x);
        soundEngine.playGiantCannonCharge();

        const castIdx = e.bossSpecialChatterCount ?? 0;
        spawnFloatingText(world, e.x, e.y + 72, isVoid ? 'TWIN VOID METEOR SLAM!' : 'CRUCIBLE METEOR SLAM!', isVoid ? '#E879F9' : '#FEF08A', 1.32);
        if (castIdx === 0 || (e.bossSpecialChatterCooldown ?? 0) <= 0) {
          ctx.onBossSpecialChatter?.('boss_ignis', 'crucible_slam', castIdx);
          e.bossSpecialChatterCooldown = 9.5;
        }
        e.bossSpecialChatterCount = castIdx + 1;
      };

      const launchTectonicCaldera = (count: number, radius: number, announce: boolean): void => {
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 9.5);
        soundEngine.playThermalCharge();
        const leadX = Math.max(120, Math.min(WORLD_W - 120, world.player.x + world.player.vx * 0.35));
        const leadY = Math.max(270, Math.min(WORLD_H - 96, world.player.y + world.player.vy * 0.3));
        const marchDir = leadX > WORLD_W * 0.5 ? -1 : 1;

        for (let k = 0; k < count; k += 1) {
          if (world.lavaFissures.length >= 6) break;
          const fx = Math.max(110, Math.min(WORLD_W - 110, leadX + marchDir * k * 145));
          const fy = Math.max(260, Math.min(WORLD_H - 88, leadY + (k % 2 === 0 ? -22 : 30)));
          world.lavaFissures.push({
            x: fx,
            y: fy,
            radius,
            age: 0,
            duration: 1.14 + k * 0.24,
            damage: Math.round(fissureAtk.damage * 0.88),
            accuracy: fissureAtk.accuracy,
          });
        }
        if (announce) {
          spawnFloatingText(world, e.x, e.y + 70, isVoid ? 'NULL-CORE CALDERA!' : 'TECTONIC CALDERA!', isVoid ? '#E879F9' : '#FB923C', 1.28);
          if ((e.bossSpecialChatterCooldown ?? 0) <= 0) {
            ctx.onBossSpecialChatter?.('boss_ignis', 'tectonic_caldera', 0);
            e.bossSpecialChatterCooldown = 10;
          }
        }
      };

      if (e.phase === 1) {
        if (step === 0) {
          e.fireCooldown = 0.92;
          e.recoilTimer = 0.16;
          for (const off of [-0.4, -0.2, 0, 0.2, 0.4]) {
            spawnEnemyBullet(world, prowX, prowY, aimed + off, 256, ENEMY_BULLET_RADII[shardStyle], shardStyle, heavyAtk);
          }
          for (const off of [-0.34, 0.34]) {
            spawnEnemyBullet(world, prowX, prowY, aimed + off, 170, ENEMY_BULLET_RADII[globStyle], globStyle, globAtk, 1.1, { style: ringStyle, count: 6, speed: 168 });
          }
          e.bossStepIndex = 1;
        } else if (step === 1) {
          e.fireCooldown = 0.96;
          e.recoilTimer = 0.16;
          launchTectonicCaldera(2, 80, false);
          for (const off of [-0.18, 0, 0.18]) {
            spawnEnemyBullet(world, prowX, prowY, aimed + off, 268, ENEMY_BULLET_RADII[shardStyle], shardStyle, heavyAtk);
          }
          e.bossStepIndex = 2;
        } else if (step === 2) {
          startCrucibleMeteorSlam(0.94, 104);
          e.bossStepIndex = 3;
        } else {
          e.bossLullTimer = 1.15;
          e.fireCooldown = 0.35;
          e.bossStepIndex = 0;
        }
      } else if (e.phase === 2) {
        if (step === 0) {
          e.fireCooldown = 0.94;
          e.recoilTimer = 0.15;
          launchTectonicCaldera(3, 86, true);
          for (const off of [-0.36, -0.18, 0, 0.18, 0.36]) {
            spawnEnemyBullet(world, prowX, prowY, aimed + off, 276, ENEMY_BULLET_RADII[shardStyle], shardStyle, heavyAtk);
          }
          e.bossStepIndex = 1;
        } else if (step === 1) {
          if (isVoid) {
            e.bossStreamTimer = 1.2;
            e.bossStreamTick = 0.01;
            e.bossStreamAngle = (e.bossStreamAngle ?? 0) + 0.5;
            e.bossStreamDir = world.player.x >= e.x ? 1 : -1;
            spawnFloatingText(world, e.x, e.y + 68, 'SMOKESTACK EMBER-RAIN!', '#E879F9', 1.24);
          } else {
            e.fireCooldown = 0.9;
            e.recoilTimer = 0.16;
            for (const off of [-0.42, 0, 0.42]) {
              spawnEnemyBullet(world, prowX, prowY, aimed + off, 178, ENEMY_BULLET_RADII[globStyle], globStyle, globAtk, 1.08, { style: ringStyle, count: 5, speed: 174 });
            }
          }
          e.bossStepIndex = 2;
        } else if (step === 2) {
          startCrucibleMeteorSlam(0.84, 112);
          e.bossStepIndex = 3;
        } else {
          e.bossLullTimer = 1.05;
          e.fireCooldown = 0.32;
          e.bossStepIndex = 0;
        }
      } else {
        if (step === 0) {
          e.fireCooldown = 0.92;
          e.recoilTimer = 0.16;
          launchTectonicCaldera(4, 92, true);
          for (const off of [-0.36, -0.18, 0, 0.18, 0.36]) {
            spawnEnemyBullet(world, prowX, prowY, aimed + off, 286, ENEMY_BULLET_RADII[shardStyle], shardStyle, heavyAtk);
          }
          e.bossStepIndex = 1;
        } else if (step === 1) {
          if (isVoid) {
            e.bossStreamTimer = 1.32;
            e.bossStreamTick = 0.01;
            e.bossStreamAngle = (e.bossStreamAngle ?? 0) + 0.6;
            e.bossStreamDir = world.player.x >= e.x ? -1 : 1;
            spawnFloatingText(world, e.x, e.y + 68, 'SMOKESTACK EMBER-RAIN!', '#E879F9', 1.24);
          } else {
            e.fireCooldown = 0.86;
            e.recoilTimer = 0.14;
            const spokes = 12;
            for (let s = 0; s < spokes; s += 1) {
              const a = aimed + (s / spokes) * Math.PI * 2;
              spawnEnemyBullet(world, e.x, e.y + 14, a, 196, ENEMY_BULLET_RADII[ringStyle], ringStyle, spreadAtk);
            }
            spawnEnemyBullet(world, prowX, prowY, aimed, 260, ENEMY_BULLET_RADII[globStyle], globStyle, globAtk, 1.02, { style: 'slag_shard', count: 6, speed: 196 });
          }
          e.bossStepIndex = 2;
        } else if (step === 2) {
          startCrucibleMeteorSlam(0.84, 114);
          e.bossStepIndex = 3;
        } else {
          e.bossLullTimer = 0.96;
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
    world.shakeMagnitude = 15;
    world.bossesDefeated += 1;
    world.lavaFissures = [];
    world.bossBeams = world.bossBeams.filter((b) => b.ownerEnemyId !== e.id);
    if (!otherBossAlive) {
      world.runeSeals = world.runeSeals.filter((s) => !s.isVoidWell);
      clearEnemyBulletsNear(world, WORLD_W * 0.5, WORLD_H * 0.5, 2000);
    } else {
      clearEnemyBulletsNear(world, e.x, e.y, 260);
    }
    spawnExplosionParticles(world, e.x, e.y, '#F97316', 50);
    spawnBlastRing(world, e.x, e.y, 140, '#FB923C', true);
    spawnFloatingText(world, e.x, e.y - 24, 'VULCAN SHATTERED!', '#34D399', 1.45);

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
      world.waveBannerText = 'Mantle Crucible Cleared — Collect Spoils!';
      world.waveBannerTimer = 4.0;
    } else {
      world.waveBannerText = 'One Boss Down — Finish the Remaining Boss!';
      world.waveBannerTimer = 3.2;
    }
    return true;
  },

  drawUnderlay(ctx, e, totalTime) {
    const slamState = e.bossSlamState ?? 'none';
    if (slamState !== 'telegraph' && slamState !== 'plunge') return;
    const tx = e.bossSlamTargetX ?? e.x;
    const ty = e.bossSlamTargetY ?? e.y + 340;
    const slamR = e.bossSpecialRadius ?? 110;
    const totalDur = Math.max(0.5, e.bossSpecialTelegraphMax ?? 0.94);
    const progress =
      slamState === 'plunge'
        ? 1
        : Math.max(0, Math.min(1, 1 - e.telegraphTimer / totalDur));
    const isLocked = Boolean(e.bossSlamLocked) || slamState === 'plunge';
    const flash = isLocked ? 0.5 + 0.5 * Math.sin(totalTime * 30) : 0.25;

    const isVoid = Boolean(e.isTier2);
    ctx.save();
    const dx = tx - e.x;
    const dy = ty - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);
    const railHalf = 36;

    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(ang);
    const pathGrad = ctx.createLinearGradient(0, 0, dist, 0);
    pathGrad.addColorStop(0, isVoid ? `rgba(168, 85, 247, ${(0.1 + progress * 0.14).toFixed(2)})` : `rgba(249, 115, 22, ${(0.08 + progress * 0.14).toFixed(2)})`);
    pathGrad.addColorStop(1, isVoid ? `rgba(245, 208, 254, ${(0.2 + progress * 0.22).toFixed(2)})` : `rgba(254, 240, 138, ${(0.18 + progress * 0.22).toFixed(2)})`);
    ctx.fillStyle = pathGrad;
    ctx.fillRect(0, -railHalf, dist, railHalf * 2);

    ctx.strokeStyle = isLocked
      ? isVoid ? `rgba(250, 245, 255, ${(0.65 + flash * 0.3).toFixed(2)})` : `rgba(255, 251, 235, ${(0.65 + flash * 0.3).toFixed(2)})`
      : isVoid ? 'rgba(192, 132, 252, 0.62)' : 'rgba(251, 146, 60, 0.58)';
    ctx.lineWidth = isLocked ? 3.0 : 2.0;
    ctx.setLineDash([14, 8]);
    ctx.lineDashOffset = -totalTime * 240;
    ctx.beginPath();
    ctx.moveTo(0, -railHalf);
    ctx.lineTo(dist, -railHalf);
    ctx.moveTo(0, railHalf);
    ctx.lineTo(dist, railHalf);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    const grad = ctx.createRadialGradient(tx, ty, 6, tx, ty, slamR);
    grad.addColorStop(0, isVoid ? `rgba(245, 208, 254, ${(0.24 + progress * 0.26).toFixed(2)})` : `rgba(254, 240, 138, ${(0.22 + progress * 0.26).toFixed(2)})`);
    grad.addColorStop(0.62, isVoid ? `rgba(147, 51, 234, ${(0.2 + progress * 0.2).toFixed(2)})` : `rgba(234, 88, 12, ${(0.18 + progress * 0.2).toFixed(2)})`);
    grad.addColorStop(1, isVoid ? 'rgba(59, 7, 100, 0.04)' : 'rgba(124, 45, 18, 0.04)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(tx, ty, slamR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1C1214';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(tx, ty, slamR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = isLocked
      ? `rgba(255, 251, 235, ${(0.72 + flash * 0.26).toFixed(2)})`
      : isVoid ? 'rgba(216, 180, 254, 0.78)' : 'rgba(251, 146, 60, 0.75)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([12, 7]);
    ctx.lineDashOffset = -totalTime * 110;
    ctx.beginPath();
    ctx.arc(tx, ty, slamR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const innerR = Math.max(10, slamR * (1 - progress * 0.85));
    ctx.strokeStyle = isVoid ? 'rgba(245, 208, 254, 0.9)' : 'rgba(254, 240, 138, 0.88)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(tx, ty, innerR, 0, Math.PI * 2);
    ctx.stroke();

    // 4 industrial foundry anvil crosshair ticks
    for (let k = 0; k < 4; k += 1) {
      const a = k * (Math.PI / 2) + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(tx + Math.cos(a) * (slamR - 18), ty + Math.sin(a) * (slamR - 18));
      ctx.lineTo(tx + Math.cos(a) * (slamR + 10), ty + Math.sin(a) * (slamR + 10));
      ctx.stroke();
    }

    ctx.restore();
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 6);
    const hit = computeHitJolt(e);
    const slamState = e.bossSlamState ?? 'none';
    const isChargingSlam = slamState === 'telegraph';
    const isPlunging = slamState === 'plunge';
    const throb = Math.sin(totalTime * (3.2 + (e.phase - 1) * 1.8)) * 0.03;
    const shudder =
      (e.phaseShiftTimer ?? 0) > 0
        ? Math.sin(totalTime * 55) * 5
        : isChargingSlam
          ? Math.sin(totalTime * 50) * 3.0
          : 0;
    const diveStretchX = isPlunging ? 0.9 : isChargingSlam ? 1.07 : 1;
    const diveStretchY = isPlunging ? 1.15 : isChargingSlam ? 0.93 : 1;

    ctx.rotate(e.angle - Math.PI / 2 + Math.sin(totalTime * 1.8) * 0.02);
    ctx.translate(hit.jitterX + shudder, rec.kickY);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + throb) * diveStretchX,
      spawnS * rec.scaleY * hit.scaleY * (1 - throb * 0.5) * diveStretchY
    );

    const drawW = 250;
    const drawH = drawW * aspect;
    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;

    const isVoid = Boolean(e.isTier2);
    if (e.phase >= 2 || isChargingSlam || isPlunging) {
      const pulse = 0.24 + Math.sin(totalTime * (e.phase === 3 || isPlunging ? 14 : 6)) * 0.1;
      const glowGrad = ctx.createRadialGradient(0, 4, 24, 0, 4, isPlunging ? 162 : 140);
      glowGrad.addColorStop(
        0,
        isVoid
          ? e.phase === 3 || isPlunging ? `rgba(232, 121, 249, ${pulse + 0.18})` : `rgba(168, 85, 247, ${pulse})`
          : e.phase === 3 || isPlunging ? `rgba(251, 146, 60, ${pulse + 0.18})` : `rgba(234, 88, 12, ${pulse})`
      );
      glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, 4, isPlunging ? 162 : 140, 0, Math.PI * 2);
      ctx.fill();
    }

    const isLull = (e.bossLullTimer ?? 0) > 0;
    const plumeLen = isLull ? 16 : isPlunging ? 72 : 28 + (e.phase - 1) * 14 + (isChargingSlam ? 24 : 0);
    const plumeW = isLull ? 7 : isPlunging ? 16 : 9 + (e.phase - 1) * 2.5;
    const plumeOuter = isLull ? 'rgba(203, 213, 225, 0.55)' : isVoid ? 'rgba(168, 85, 247, 0.85)' : 'rgba(234, 88, 12, 0.82)';
    const plumeInner = isLull ? 'rgba(241, 245, 249, 0.72)' : isVoid ? 'rgba(245, 208, 254, 0.94)' : 'rgba(254, 240, 138, 0.94)';
    drawFlickeringWisps(ctx, -drawW * 0.3, oy + drawH * 0.22, plumeLen, plumeW, totalTime, 0.6, plumeOuter, plumeInner);
    drawFlickeringWisps(ctx, drawW * 0.3, oy + drawH * 0.22, plumeLen, plumeW, totalTime, 3.1, plumeOuter, plumeInner);

    const frameIdx =
      isPlunging || (e.recoilTimer ?? 0) > 0 || (e.phaseShiftTimer ?? 0) > 0
        ? 2
        : isChargingSlam || e.telegraphTimer > 0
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
      frameIdx
    );

    if (isPlunging) {
      ctx.save();
      ctx.strokeStyle = isVoid ? 'rgba(250, 245, 255, 0.92)' : 'rgba(255, 251, 235, 0.92)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, oy + drawH * 0.76, drawW * 0.34, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.strokeStyle = isVoid ? 'rgba(192, 132, 252, 0.78)' : 'rgba(249, 115, 22, 0.75)';
      ctx.lineWidth = 8.0;
      ctx.beginPath();
      ctx.arc(0, oy + drawH * 0.78, drawW * 0.39, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.88, rec.flashFrac, isVoid ? '#C084FC' : '#FB923C', 18);
    }

    drawBossPhaseDamageOverlay(ctx, e, drawW, drawH, totalTime, 'molten');
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#7C2D12';
    ctx.strokeStyle = '#FB923C';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 72, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = e.phase === 3 ? '#FEF08A' : '#F97316';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
  },
};
