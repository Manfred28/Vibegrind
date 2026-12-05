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
} from './shared';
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
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 110 + Math.random() * 125),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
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
        Math.random() < 0.5 ? '#FB923C' : '#FDE047',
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
    } else if (isFlanker && e.stateTimer < 0.85) {
      e.vx = Math.max(-210, Math.min(210, dxTarget * 2.2));
      e.vy = Math.max(-165, Math.min(165, dy * 2.0));
    } else {
      const strafeAmp = e.isMiniboss ? 240 : 195;
      e.vx = Math.sin(e.stateTimer * (e.isMiniboss ? 2.6 : 2.2) + e.id) * strafeAmp * e.orbitDir;
      e.vy = Math.max(-110, Math.min(125, dy * 1.9)) + Math.cos(e.stateTimer * 1.9 + e.id) * 26;
    }

    e.x =
      isFlanker && e.stateTimer <= 0.65
        ? e.x + e.vx * dt
        : Math.max(54, Math.min(WORLD_W - 54, e.x + e.vx * dt));
    if (isBreathing && (e.x <= 60 || e.x >= WORLD_W - 60)) {
      e.burstDir = -(e.burstDir ?? 1);
    }
    e.y =
      isFlanker && e.stateTimer <= 0.65
        ? e.y + e.vy * dt
        : Math.max(48, Math.min(WORLD_H * 0.52, e.y + e.vy * dt));
    e.angle = isBreathing || e.telegraphTimer > 0 ? e.telegraphAngle : angleToPlayer;

    if (canFire && e.y > 32 && e.x > 26 && e.x < WORLD_W - 26 && e.y < WORLD_H - 36) {
      // Active Dragon-Breath sweep pulses
      if ((e.burstShotsLeft ?? 0) > 0) {
        const baseSpd = Math.min(285, (e.isMiniboss ? 225 : 196) + e.level * 2.1);
        if (e.isMiniboss) {
          // Continuously track Barnaby with predictive lead during miniboss breath so orbiting cannot blank it!
          const desiredLead = computeLeadAngle(e, ctx.world, baseSpd, 0.6);
          e.telegraphAngle = steerAngleToward(e.telegraphAngle, desiredLead, 2.75 * dt);
        }
        e.burstTimer = (e.burstTimer ?? 0) - dt;
        if (e.burstTimer <= 0) {
          e.burstShotsLeft = (e.burstShotsLeft ?? 1) - 1;
          e.burstTimer = e.isMiniboss ? 0.13 : 0.16;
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
            // Sweeping feline fire-breath jet (staggered flame orbs painting a wall of fire)
            const totalPulses = e.isElite ? 4 : 3;
            const pulseIdx = totalPulses - 1 - (e.burstShotsLeft ?? 0);
            const fanOff = (pulseIdx / Math.max(1, totalPulses - 1) - 0.5) * 0.34 * (e.burstDir ?? 1);
            spawnEnemyBullet(
              ctx.world,
              muzzleX,
              muzzleY,
              e.telegraphAngle + fanOff,
              baseSpd + (pulseIdx % 2 === 0 ? 18 : -12),
              ENEMY_BULLET_RADII.pyro_ring_orb,
              'pyro_ring_orb',
              atk,
              4.6
            );
            if (e.isElite || e.isTier2) {
              spawnEnemyBullet(
                ctx.world,
                muzzleX,
                muzzleY,
                e.telegraphAngle + fanOff + 0.16 * (e.burstDir ?? 1),
                baseSpd - 16,
                ENEMY_BULLET_RADII.slag_shard,
                'slag_shard',
                atk,
                4.4
              );
            }
          }
          spawnExplosionParticles(ctx.world, muzzleX, muzzleY, '#F97316', 3);
        }
      } else {
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0.4 && e.telegraphTimer === 0) {
          e.telegraphTimer = 0.4;
          e.telegraphAngle = e.isMiniboss
            ? computeLeadAngle(e, ctx.world, 225 + e.level * 2.1, 0.65)
            : angleToPlayer;
          e.burstDir = e.x > WORLD_W * 0.5 ? -1 : 1;
          soundEngine.playThermalCharge();
        }
        if (e.telegraphTimer > 0) {
          e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
          if (e.isMiniboss && e.telegraphTimer > 0.12) {
            const lead = computeLeadAngle(e, ctx.world, 225 + e.level * 2.1, 0.65);
            e.telegraphAngle = steerAngleToward(e.telegraphAngle, lead, 4.5 * dt);
          }
        }
        if (e.fireCooldown <= 0) {
          e.telegraphTimer = 0;
          e.burstShotsLeft = e.isMiniboss
            ? 6
            : e.isElite
              ? e.isTier2 ? 5 : 4
              : e.isTier2 ? 4 : 3;
          e.burstTimer = 0;
          e.fireCooldown = e.isMiniboss
            ? 1.95
            : Math.max(2.35, 3.15 - ctx.world.wave * 0.08);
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
    // Glowing volcanic flame aura beneath the winged fire-drake lynx
    ctx.save();
    const auraR = e.radius + 14 + Math.sin(totalTime * 11 + e.id) * 3;
    const auraGrad = ctx.createRadialGradient(e.x, e.y, 4, e.x, e.y, auraR);
    auraGrad.addColorStop(0, 'rgba(251, 146, 60, 0.32)');
    auraGrad.addColorStop(0.6, 'rgba(234, 88, 12, 0.14)');
    auraGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(e.x, e.y, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Fiery dragon-breath cone telegraph right before exhaling fire-wall!
    if (e.telegraphTimer > 0) {
      const charge = 1 - Math.min(1, e.telegraphTimer / 0.4);
      const coneLen = (e.isMiniboss ? 220 : 150) * (0.45 + charge * 0.55);
      const halfCone = e.isMiniboss ? 0.34 : 0.24;
      ctx.translate(e.x, e.y);
      ctx.rotate(e.telegraphAngle);
      const coneGrad = ctx.createLinearGradient(0, 0, coneLen, 0);
      coneGrad.addColorStop(0, `rgba(254, 240, 138, ${(0.28 + charge * 0.32).toFixed(2)})`);
      coneGrad.addColorStop(0.55, `rgba(249, 115, 22, ${(0.18 + charge * 0.22).toFixed(2)})`);
      coneGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.arc(12, 0, coneLen, -halfCone, halfCone);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = `rgba(253, 224, 71, ${(0.45 + charge * 0.45).toFixed(2)})`;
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

    // Sweeping molten-ember wingbeat whoosh arcs behind drake wings
    drawWingbeatWhoosh(
      ctx,
      drawW * 0.48,
      -drawH * 0.04,
      beatSin,
      'rgba(251, 146, 60, 0.45)',
      2.3
    );

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    // Roaring flame plume at jaws while exhaling firestream
    if (isBreathing) {
      ctx.save();
      ctx.translate(0, oy + drawH * 0.86);
      ctx.scale(1, -1);
      drawFlickeringWisps(
        ctx,
        0,
        0,
        e.isMiniboss ? 28 : 20,
        e.isMiniboss ? 9 : 6.5,
        totalTime,
        e.id,
        'rgba(249, 115, 22, 0.8)',
        'rgba(254, 240, 138, 0.92)'
      );
      ctx.restore();
    } else if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.86, rec.flashFrac, '#F97316', 11);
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

/**
 * Furnace Tortie: Heavy volcanic caldera-cat that advances into mid-upper arena,
 * heats up its erupting back-crater with a glowing 360° circular pressure telegraph,
 * and pulses blazing radial fire-nova rings (alternating with splitting magma mortars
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
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 138 + Math.random() * 115),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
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
        Math.random() < 0.45 ? '#FEF08A' : '#F97316',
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
        if (e.x < 120) e.orbitDir = 1;
        if (e.x > WORLD_W - 120) e.orbitDir = -1;
      } else if (isFlanker) {
        e.vx = Math.max(-88, Math.min(88, (e.targetX - e.x) * 1.7));
      } else {
        e.vx *= 0.92;
      }
    }

    e.x =
      isFlanker && e.stateTimer <= 0.75
        ? e.x + e.vx * dt
        : Math.max(66, Math.min(WORLD_W - 66, e.x + e.vx * dt));
    e.y = Math.max(54, Math.min(WORLD_H * 0.58, e.y + e.vy * dt));
    e.angle = angleToPlayer;

    if (canFire && e.y > 34 && e.x > 30 && e.x < WORLD_W - 30 && e.y < WORLD_H - 36) {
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

        if (volleyNum % 2 === 0) {
          // 360° Radial Caldera Fire-Nova burst (T2 veterans add +3 extra spokes)
          const spokes = e.isMiniboss
            ? 14
            : (e.isElite ? 11 : 9) + (e.isTier2 ? 3 : 0);
          const orbSpd = Math.min(248, (e.isMiniboss ? 196 : 182) + e.level * 1.6);
          const rotOff = volleyNum * 0.24;
          for (let s = 0; s < spokes; s += 1) {
            const a = rotOff + (s / spokes) * Math.PI * 2;
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(a) * 14,
              e.y + Math.sin(a) * 14,
              a,
              orbSpd,
              ENEMY_BULLET_RADII.pyro_ring_orb,
              'pyro_ring_orb',
              atk,
              4.8
            );
          }
          if (e.isMiniboss || e.isElite) {
            // Second staggered inner ember ring for Elites (5 orbs) and Crucible Matron (10 orbs)
            const innerCount = e.isMiniboss ? 10 : 5;
            for (let s = 0; s < innerCount; s += 1) {
              const a = rotOff + ((s + 0.5) / innerCount) * Math.PI * 2;
              spawnEnemyBullet(
                ctx.world,
                e.x + Math.cos(a) * 10,
                e.y + Math.sin(a) * 10,
                a,
                orbSpd * 0.72,
                ENEMY_BULLET_RADII.magma_glob,
                'magma_glob',
                atk,
                5.0
              );
            }
          }
          spawnBlastRing(ctx.world, e.x, e.y, e.isMiniboss ? 98 : 72, '#F97316', false);
          spawnExplosionParticles(ctx.world, e.x, e.y, '#FB923C', 16);
          soundEngine.playLavaBurst();
        } else {
          // Alternating volcanic mortar lob + lava fissure eruption beneath Barnaby on Elites/Miniboss
          const globSpd = Math.min(205, 148 + e.level * 1.8);
          const splitSpec = {
            style: 'pyro_ring_orb' as EnemyBulletStyle,
            count: e.isMiniboss || e.isTier2 ? 6 : 5,
            speed: 170,
          };
          if (e.isMiniboss) {
            for (const off of [-0.28, 0.28]) {
              spawnEnemyBullet(
                ctx.world,
                e.x,
                e.y + 16,
                angleToPlayer + off,
                globSpd,
                ENEMY_BULLET_RADII.magma_glob,
                'magma_glob',
                atk,
                1.18,
                splitSpec
              );
            }
          } else {
            spawnEnemyBullet(
              ctx.world,
              e.x,
              e.y + 12,
              angleToPlayer,
              globSpd,
              ENEMY_BULLET_RADII.magma_glob,
              'magma_glob',
              atk,
              1.22,
              splitSpec
            );
          }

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
    ctx.save();
    // Ambient fiery furnace glow beneath the volcanic tortie
    const baseR = e.radius + 16 + Math.sin(totalTime * 8 + e.id) * 3;
    const baseGrad = ctx.createRadialGradient(e.x, e.y, 6, e.x, e.y, baseR);
    baseGrad.addColorStop(0, 'rgba(239, 68, 68, 0.34)');
    baseGrad.addColorStop(0.65, 'rgba(249, 115, 22, 0.16)');
    baseGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.arc(e.x, e.y, baseR, 0, Math.PI * 2);
    ctx.fill();

    // Expanding circular 360° Nova pressure telegraph ring before eruption
    if (e.telegraphTimer > 0) {
      const charge = 1 - Math.min(1, e.telegraphTimer / 0.48);
      const ringR = e.radius + 14 + charge * (e.isMiniboss ? 52 : 34);
      ctx.fillStyle = `rgba(249, 115, 22, ${(0.08 + charge * 0.18).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, ringR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(254, 240, 138, ${(0.5 + charge * 0.45).toFixed(2)})`;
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
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + furnaceSwell),
      spawnS * rec.scaleY * hit.scaleY * (1 + furnaceSwell * 0.85)
    );

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    // Glowing furnace vents pulsing hotter during 360° Nova charge
    if (novaCharge > 0) {
      ctx.save();
      ctx.globalAlpha = 0.45 + novaCharge * 0.45;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, drawW * (0.28 + novaCharge * 0.12), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.86, rec.flashFrac, '#FB923C', e.isMiniboss ? 16 : 12);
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
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 88 + Math.random() * 92),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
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
        Math.random() < 0.5 ? '#FEF08A' : '#FB923C',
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

    e.x =
      isFlanker && e.stateTimer <= 0.7
        ? e.x + e.vx * dt
        : Math.max(54, Math.min(WORLD_W - 54, e.x + e.vx * dt));
    e.y = isFlanker
      ? Math.max(46, Math.min(WORLD_H - 64, e.y + e.vy * dt))
      : Math.max(48, Math.min(WORLD_H * 0.48, e.y + e.vy * dt));
    e.angle = e.telegraphTimer > 0 || castingRibbon ? e.telegraphAngle : angleToPlayer;

    if (canFire && e.y > 30 && e.x > 28 && e.x < WORLD_W - 28 && e.y < WORLD_H - 28) {
      if ((e.burstShotsLeft ?? 0) > 0) {
        const spd = Math.min(280, (e.isMiniboss ? 225 : 200) + e.level * 1.9);
        if (e.isMiniboss) {
          const lead = computeLeadAngle(e, ctx.world, spd, 0.55);
          e.telegraphAngle = steerAngleToward(e.telegraphAngle, lead, 2.2 * dt);
        }
        e.burstTimer = (e.burstTimer ?? 0) - dt;
        if (e.burstTimer <= 0) {
          e.burstShotsLeft = (e.burstShotsLeft ?? 1) - 1;
          e.burstTimer = e.isMiniboss ? 0.15 : 0.19;
          const base = e.telegraphAngle;
          const atk = getScaledEnemyAttack('slag_lance', e.level, e.isElite || Boolean(e.isMiniboss));
          const waveAtk = { ...atk, damage: Math.max(10, Math.round(atk.damage * 0.78)), isHeavy: false };
          const perpX = -Math.sin(base);
          const perpY = Math.cos(base);
          const pawOffset = 14;
          const pulsePhase = (e.burstShotsLeft ?? 0) * 0.45;

          // Twin opposing-phase sinusoidal flame-serpents snaking from left & right fiery crescents!
          spawnEnemyBullet(
            ctx.world,
            e.x + Math.cos(base) * 18 + perpX * pawOffset,
            e.y + Math.sin(base) * 18 + perpY * pawOffset,
            base,
            spd,
            ENEMY_BULLET_RADII.pyro_ring_orb,
            'pyro_ring_orb',
            waveAtk,
            5.2,
            undefined,
            { amp: 44, freq: 5.4, phase: pulsePhase }
          );
          spawnEnemyBullet(
            ctx.world,
            e.x + Math.cos(base) * 18 - perpX * pawOffset,
            e.y + Math.sin(base) * 18 - perpY * pawOffset,
            base,
            spd,
            ENEMY_BULLET_RADII.pyro_ring_orb,
            'pyro_ring_orb',
            waveAtk,
            5.2,
            undefined,
            { amp: 44, freq: 5.4, phase: pulsePhase + Math.PI }
          );

          // Miniboss & T2 veterans also weave a central blazing lance ember down the spine of the twin helix
          if ((e.isMiniboss || e.isTier2) && (e.burstShotsLeft ?? 0) % 2 === 0) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base) * 22,
              e.y + Math.sin(base) * 22,
              base,
              spd * 1.24,
              ENEMY_BULLET_RADII.slag_shard,
              'slag_shard',
              atk,
              4.6
            );
          }

          if ((e.burstShotsLeft ?? 0) === 0) {
            // Relocate smoothly after finishing the wavy flame-ribbon weave
            e.targetX = 120 + Math.random() * (WORLD_W - 240);
            e.targetY = 74 + Math.random() * 145;
          }
        }
      } else {
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0.42 && e.telegraphTimer === 0) {
          e.telegraphTimer = 0.42;
          e.telegraphAngle = e.isMiniboss
            ? computeLeadAngle(e, ctx.world, 225 + e.level * 1.9, 0.55)
            : angleToPlayer;
          soundEngine.playThermalCharge();
        }
        if (e.telegraphTimer > 0) {
          e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
          if (e.isMiniboss && e.telegraphTimer > 0.14) {
            const lead = computeLeadAngle(e, ctx.world, 225 + e.level * 1.9, 0.55);
            e.telegraphAngle = steerAngleToward(e.telegraphAngle, lead, 3.8 * dt);
          }
        }
        if (e.fireCooldown <= 0) {
          e.telegraphTimer = 0;
          e.burstShotsLeft = e.isMiniboss
            ? 5
            : e.isElite
              ? e.isTier2 ? 4 : 3
              : e.isTier2 ? 3 : 2;
          e.burstTimer = 0;
          e.fireCooldown = e.isMiniboss
            ? 2.05
            : Math.max(2.35, 3.15 - ctx.world.wave * 0.08);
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
    // Swirling golden-orange flame-weaver aura & orbiting fire crescents around the Pyro-Caracal
    const spin = totalTime * 3.6 + e.id;
    const ringR = e.radius + 11;
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.42)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, ringR, spin, spin + 1.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(e.x, e.y, ringR, spin + Math.PI, spin + Math.PI + 1.35);
    ctx.stroke();

    // Wavy sinusoidal preview ribbon right before launching twin flame-serpents!
    if (e.telegraphTimer > 0) {
      const charge = 1 - Math.min(1, e.telegraphTimer / 0.42);
      const len = e.isMiniboss ? 290 : 210;
      const cos = Math.cos(e.telegraphAngle);
      const sin = Math.sin(e.telegraphAngle);
      const nx = -sin;
      const ny = cos;

      ctx.strokeStyle = `rgba(253, 224, 71, ${(0.35 + charge * 0.5).toFixed(2)})`;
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

    // Twin flickering solar-flame ear/tail wisps trailing behind the caracal mystic
    drawFlickeringWisps(
      ctx,
      -drawW * 0.22,
      oy + drawH * 0.2,
      20,
      5.5,
      totalTime,
      e.id * 1.7,
      'rgba(249, 115, 22, 0.72)',
      'rgba(254, 240, 138, 0.9)'
    );
    drawFlickeringWisps(
      ctx,
      drawW * 0.22,
      oy + drawH * 0.2,
      20,
      5.5,
      totalTime,
      e.id * 1.7 + 2.3,
      'rgba(249, 115, 22, 0.72)',
      'rgba(254, 240, 138, 0.9)'
    );

    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.88, rec.flashFrac, '#FDE047', e.isMiniboss ? 14 : 10);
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

    if (nextPhase !== e.phase) {
      e.phase = nextPhase;
      e.phaseShiftTimer = 1.05;
      e.telegraphTimer = 0;
      e.bossSlamState = 'none';
      e.bossSlamLocked = false;
      e.bossStepIndex = 0;
      e.bossLullTimer = 1.2;
      e.fireCooldown = 0.5;
      soundEngine.playBossHorn();
      world.shakeMagnitude = 12;
      spawnFloatingText(
        world,
        e.x,
        e.y + 74,
        e.phase === 2 ? 'BESSEMER OVERPRESSURE!' : 'CORE MELTDOWN!',
        '#FB923C',
        1.35
      );
      clearEnemyBulletsNear(world, world.player.x, world.player.y, 240);
    }

    const slamState = e.bossSlamState ?? 'none';

    // 1. Signature Special: VULCAN CRUCIBLE METEOR SLAM (Telegraph -> Plunge -> Shockwave -> Thruster Ascent!)
    if (slamState === 'telegraph') {
      const totalDur = Math.max(0.5, e.bossSpecialTelegraphMax ?? 0.94);
      e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
      const progress = 1 - e.telegraphTimer / totalDur;
      const slamR = e.bossSpecialRadius ?? 108;

      // Coil slightly upward while charging forge thrusters
      e.vx *= 0.85;
      e.vy = -22 * (1 - progress);
      e.y = Math.max(96, e.y + e.vy * dt);

      // Track Barnaby directly for first 35% of charge, then LOCK impact crater & spawn synced fissure!
      if (progress < 0.35 && !e.bossSlamLocked) {
        const tx = Math.max(115, Math.min(WORLD_W - 115, world.player.x + world.player.vx * 0.22));
        const ty = Math.max(340, Math.min(WORLD_H - 96, world.player.y + world.player.vy * 0.18));
        e.bossSlamTargetX = e.bossSlamTargetX !== undefined ? e.bossSlamTargetX + (tx - e.bossSlamTargetX) * Math.min(1, 9 * dt) : tx;
        e.bossSlamTargetY = e.bossSlamTargetY !== undefined ? e.bossSlamTargetY + (ty - e.bossSlamTargetY) * Math.min(1, 9 * dt) : ty;
      } else if (!e.bossSlamLocked) {
        e.bossSlamLocked = true;
        const lockX = e.bossSlamTargetX ?? world.player.x;
        const lockY = e.bossSlamTargetY ?? Math.max(360, world.player.y);
        const heavyAtk = getScaledEnemyAttack('ignis_heavy', e.level);
        const plungeDur = 0.36;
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
        e.bossSlamTimer = 0.36;
        soundEngine.playFurnaceBeamRoar();
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 8.0);
      }
      return 'keep';
    }

    if (slamState === 'plunge') {
      const plungeDur = 0.36;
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
        // ANVIL IMPACT! Radial volcanic shockwave + molten boulders + phase 2/3 flanking tremors!
        const spreadAtk = getScaledEnemyAttack('magma_spark', e.level);
        const heavyAtk = getScaledEnemyAttack('ignis_heavy', e.level);
        const fissureAtk = getScaledEnemyAttack('lava_fissure', e.level);
        const toPlayer = Math.atan2(world.player.y - e.y, world.player.x - e.x);
        const spokes = e.phase === 3 ? 14 : e.phase === 2 ? 12 : 10;

        for (let s = 0; s < spokes; s += 1) {
          const a = toPlayer + (s / spokes) * Math.PI * 2;
          const isShard = s % 2 === 0;
          const style: EnemyBulletStyle = isShard ? 'slag_shard' : 'pyro_ring_orb';
          spawnEnemyBullet(
            world,
            e.x + Math.cos(a) * 28,
            e.y + Math.sin(a) * 28,
            a,
            isShard ? 245 : 185,
            ENEMY_BULLET_RADII[style],
            style,
            isShard ? heavyAtk : spreadAtk,
            4.8
          );
        }

        // Phases 2 & 3 send 2 secondary seismic tremors rippling outward left & right from impact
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

        e.bossSlamState = 'recover';
        e.bossSlamStartX = e.x;
        e.bossSlamStartY = e.y;
        e.bossSlamTimer = 0.78;
        e.recoilTimer = 0.28;
        soundEngine.playLavaBurst();
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 14.0);
        spawnBlastRing(world, e.x, e.y, (e.bossSpecialRadius ?? 110) * 1.15, '#FB923C', false);
        spawnBlastRing(world, e.x, e.y, 76, '#FEF08A', false);
        spawnExplosionParticles(world, e.x, e.y, '#F97316', 28);
      }
      return 'keep';
    }

    if (slamState === 'recover') {
      const recDur = 0.78;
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

    // 3. Scripted per-phase choreography
    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0) {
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
        e.telegraphTimer = telegraphSec;
        e.bossSpecialTelegraphMax = telegraphSec;
        e.bossSpecialRadius = craterRadius;
        e.bossSlamTargetX = Math.max(115, Math.min(WORLD_W - 115, world.player.x));
        e.bossSlamTargetY = Math.max(340, Math.min(WORLD_H - 96, world.player.y));
        e.telegraphAngle = Math.atan2(e.bossSlamTargetY - e.y, e.bossSlamTargetX - e.x);
        soundEngine.playGiantCannonCharge();

        const castIdx = e.bossSpecialChatterCount ?? 0;
        spawnFloatingText(world, e.x, e.y + 72, 'CRUCIBLE METEOR SLAM!', '#FEF08A', 1.32);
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
          const fy = Math.max(
            260,
            Math.min(WORLD_H - 88, leadY + (k % 2 === 0 ? -22 : 30))
          );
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
          spawnFloatingText(world, e.x, e.y + 70, 'TECTONIC CALDERA!', '#FB923C', 1.28);
          if ((e.bossSpecialChatterCooldown ?? 0) <= 0) {
            ctx.onBossSpecialChatter?.('boss_ignis', 'tectonic_caldera', 0);
            e.bossSpecialChatterCooldown = 10;
          }
        }
      };

      if (e.phase === 1) {
        // Phase 1 ("Foundry Ignition"): Aimed Slag Fan + Twin Mortars -> Caldera Fissures + Slag Burst -> Meteor Slam -> Cooling Lull
        if (step === 0) {
          e.fireCooldown = 0.92;
          e.recoilTimer = 0.16;
          for (const off of [-0.4, -0.2, 0, 0.2, 0.4]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              256,
              ENEMY_BULLET_RADII.slag_shard,
              'slag_shard',
              heavyAtk
            );
          }
          for (const off of [-0.34, 0.34]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              170,
              ENEMY_BULLET_RADII.magma_glob,
              'magma_glob',
              globAtk,
              1.1,
              { style: 'pyro_ring_orb', count: 6, speed: 168 }
            );
          }
          e.bossStepIndex = 1;
        } else if (step === 1) {
          e.fireCooldown = 0.96;
          e.recoilTimer = 0.16;
          launchTectonicCaldera(2, 80, false);
          for (const off of [-0.18, 0, 0.18]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              268,
              ENEMY_BULLET_RADII.slag_shard,
              'slag_shard',
              heavyAtk
            );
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
        // Phase 2 ("Bessemer Overpressure"): Rolling 3-Fissure Caldera + Slag Fan -> Triple Mortars -> Meteor Slam -> Cooling Lull
        if (step === 0) {
          e.fireCooldown = 0.94;
          e.recoilTimer = 0.15;
          launchTectonicCaldera(3, 86, true);
          for (const off of [-0.36, -0.18, 0, 0.18, 0.36]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              276,
              ENEMY_BULLET_RADII.slag_shard,
              'slag_shard',
              heavyAtk
            );
          }
          e.bossStepIndex = 1;
        } else if (step === 1) {
          e.fireCooldown = 0.9;
          e.recoilTimer = 0.16;
          for (const off of [-0.42, 0, 0.42]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              178,
              ENEMY_BULLET_RADII.magma_glob,
              'magma_glob',
              globAtk,
              1.08,
              { style: 'pyro_ring_orb', count: 5, speed: 174 }
            );
          }
          e.bossStepIndex = 2;
        } else if (step === 2) {
          startCrucibleMeteorSlam(0.86, 112);
          e.bossStepIndex = 3;
        } else {
          e.bossLullTimer = 1.05;
          e.fireCooldown = 0.32;
          e.bossStepIndex = 0;
        }
      } else {
        // Phase 3 ("Core Meltdown"): 4-Fissure Grand Caldera + Slag Fan -> Furnace Pulse Ring + Mortar -> Grand Meteor Slam -> Cooling Lull
        if (step === 0) {
          e.fireCooldown = 0.92;
          e.recoilTimer = 0.16;
          launchTectonicCaldera(4, 92, true);
          for (const off of [-0.36, -0.18, 0, 0.18, 0.36]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              286,
              ENEMY_BULLET_RADII.slag_shard,
              'slag_shard',
              heavyAtk
            );
          }
          e.bossStepIndex = 1;
        } else if (step === 1) {
          e.fireCooldown = 0.86;
          e.recoilTimer = 0.14;
          const spokes = 12;
          for (let s = 0; s < spokes; s += 1) {
            const a = aimed + (s / spokes) * Math.PI * 2;
            spawnEnemyBullet(
              world,
              e.x,
              e.y + 14,
              a,
              196,
              ENEMY_BULLET_RADII.pyro_ring_orb,
              'pyro_ring_orb',
              spreadAtk
            );
          }
          spawnEnemyBullet(
            world,
            prowX,
            prowY,
            aimed,
            260,
            ENEMY_BULLET_RADII.magma_glob,
            'magma_glob',
            globAtk,
            1.02,
            { style: 'slag_shard', count: 6, speed: 196 }
          );
          e.bossStepIndex = 2;
        } else if (step === 2) {
          startCrucibleMeteorSlam(0.78, 120);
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

    ctx.save();
    // 1. Blazing molten flight-path rails connecting Ignis straight to his locked impact crater!
    const dx = tx - e.x;
    const dy = ty - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);
    const railHalf = 36;

    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(ang);
    const pathGrad = ctx.createLinearGradient(0, 0, dist, 0);
    pathGrad.addColorStop(0, `rgba(249, 115, 22, ${(0.08 + progress * 0.14).toFixed(2)})`);
    pathGrad.addColorStop(1, `rgba(254, 240, 138, ${(0.18 + progress * 0.22).toFixed(2)})`);
    ctx.fillStyle = pathGrad;
    ctx.fillRect(0, -railHalf, dist, railHalf * 2);

    ctx.strokeStyle = isLocked
      ? `rgba(255, 251, 235, ${(0.65 + flash * 0.3).toFixed(2)})`
      : 'rgba(251, 146, 60, 0.58)';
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

    // 2. Molten Anvil Impact Crater Crosshair at locked landing coordinates!
    const grad = ctx.createRadialGradient(tx, ty, 6, tx, ty, slamR);
    grad.addColorStop(0, `rgba(254, 240, 138, ${(0.22 + progress * 0.26).toFixed(2)})`);
    grad.addColorStop(0.62, `rgba(234, 88, 12, ${(0.18 + progress * 0.2).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(124, 45, 18, 0.04)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(tx, ty, slamR, 0, Math.PI * 2);
    ctx.fill();

    // Outer dark-ink & incandescent crater rim
    ctx.strokeStyle = '#1C1214';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(tx, ty, slamR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = isLocked
      ? `rgba(255, 251, 235, ${(0.72 + flash * 0.26).toFixed(2)})`
      : 'rgba(251, 146, 60, 0.75)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([12, 7]);
    ctx.lineDashOffset = -totalTime * 110;
    ctx.beginPath();
    ctx.arc(tx, ty, slamR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Converging inner white-hot impact ring shrinking toward touchdown
    const innerR = Math.max(10, slamR * (1 - progress * 0.85));
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.88)';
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

    if (e.phase >= 2 || isChargingSlam || isPlunging) {
      const pulse = 0.24 + Math.sin(totalTime * (e.phase === 3 || isPlunging ? 14 : 6)) * 0.1;
      const glowGrad = ctx.createRadialGradient(0, 4, 24, 0, 4, isPlunging ? 162 : 140);
      glowGrad.addColorStop(
        0,
        e.phase === 3 || isPlunging
          ? `rgba(251, 146, 60, ${pulse + 0.18})`
          : `rgba(234, 88, 12, ${pulse})`
      );
      glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, 4, isPlunging ? 162 : 140, 0, Math.PI * 2);
      ctx.fill();
    }

    // Twin dorsal/flank furnace vent flame plumes flaring hugely during Meteor Slam!
    const isLull = (e.bossLullTimer ?? 0) > 0;
    const plumeLen = isLull
      ? 16
      : isPlunging
        ? 72
        : 28 + (e.phase - 1) * 14 + (isChargingSlam ? 24 : 0);
    const plumeW = isLull ? 7 : isPlunging ? 16 : 9 + (e.phase - 1) * 2.5;
    drawFlickeringWisps(
      ctx,
      -drawW * 0.3,
      oy + drawH * 0.22,
      plumeLen,
      plumeW,
      totalTime,
      0.6,
      isLull ? 'rgba(203, 213, 225, 0.55)' : 'rgba(234, 88, 12, 0.82)',
      isLull ? 'rgba(241, 245, 249, 0.72)' : 'rgba(254, 240, 138, 0.94)'
    );
    drawFlickeringWisps(
      ctx,
      drawW * 0.3,
      oy + drawH * 0.22,
      plumeLen,
      plumeW,
      totalTime,
      3.1,
      isLull ? 'rgba(203, 213, 225, 0.55)' : 'rgba(234, 88, 12, 0.82)',
      isLull ? 'rgba(241, 245, 249, 0.72)' : 'rgba(254, 240, 138, 0.94)'
    );

    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, true);

    // Superheated prow meteor-ram bow-wave halo during plunge!
    if (isPlunging) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.92)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, oy + drawH * 0.76, drawW * 0.34, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.75)';
      ctx.lineWidth = 8.0;
      ctx.beginPath();
      ctx.arc(0, oy + drawH * 0.78, drawW * 0.39, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.88, rec.flashFrac, '#FB923C', 18);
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
