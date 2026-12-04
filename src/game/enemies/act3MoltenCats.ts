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
  countLivingBossEscorts,
  drawUnitSpriteWithFlash,
  handleMinibossDeathIfApplicable,
  initStandardEdgeSpawn,
  spawnCanonicalBossSpoils,
  steerAngleToward,
} from './shared';
import { BOSS_ESCORT_RESPAWN_SEC } from './types';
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
            if (e.isElite) {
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
          e.burstShotsLeft = e.isMiniboss ? 6 : e.isElite ? 4 : 3;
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
          // 360° Radial Caldera Fire-Nova burst (buffed cadence, spoke density & inner staggered ring)!
          const spokes = e.isMiniboss ? 14 : e.isElite ? 11 : 9;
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
            count: e.isMiniboss ? 6 : 5,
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

          // Miniboss also weaves a central blazing lance ember down the spine of the twin helix
          if (e.isMiniboss && (e.burstShotsLeft ?? 0) % 2 === 0) {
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
          e.burstShotsLeft = e.isMiniboss ? 5 : e.isElite ? 3 : 2;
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
  getInitialFireCooldown: () => 1.5,

  initSpawn() {
    return {
      x: WORLD_W * 0.5,
      y: -96,
      vx: 0,
      vy: 62,
      targetX: WORLD_W * 0.5,
      targetY: 148,
    };
  },

  update(e, ctx, dt) {
    const world = ctx.world;
    const hpRatio = e.hp / e.maxHp;
    const nextPhase: 1 | 2 | 3 = hpRatio <= 0.34 ? 3 : hpRatio <= 0.67 ? 2 : 1;

    if (nextPhase !== e.phase) {
      e.phase = nextPhase;
      soundEngine.playBossHorn();
      world.shakeMagnitude = 11;
      spawnFloatingText(
        world,
        e.x,
        e.y + 74,
        e.phase === 2 ? 'TECTONIC VENTING!' : 'CORE MELTDOWN!',
        '#FB923C',
        1.35
      );
      clearEnemyBulletsNear(world, world.player.x, world.player.y, 195);
      if (e.phase === 2) {
        ctx.spawnEnemy('magma_lynx', false, 'left');
        ctx.spawnEnemy('magma_lynx', false, 'right');
        e.escortRespawnTimer = BOSS_ESCORT_RESPAWN_SEC;
      }
    }

    // Timer-based Ember Lynx flanker respawns in Phase 2 & 3 once cleared
    if (e.phase >= 2) {
      const activeEscorts = countLivingBossEscorts(world, e.id);
      if (activeEscorts === 0) {
        e.escortRespawnTimer = (e.escortRespawnTimer ?? BOSS_ESCORT_RESPAWN_SEC) - dt;
        if (e.escortRespawnTimer <= 0) {
          ctx.spawnEnemy('magma_lynx', false, 'left');
          ctx.spawnEnemy('magma_lynx', false, 'right');
          e.escortRespawnTimer = BOSS_ESCORT_RESPAWN_SEC;
          spawnFloatingText(world, e.x, e.y + 64, 'FORGE-GUARD INBOUND!', '#F97316', 1.1);
        }
      } else {
        e.escortRespawnTimer = BOSS_ESCORT_RESPAWN_SEC;
      }
    }

    const desiredX = WORLD_W * 0.5 + Math.sin(e.stateTimer * 0.62) * 320;
    const desiredY = 148 + Math.sin(e.stateTimer * 1.15) * 26;
    const prevX = e.x;
    const prevY = e.y;
    e.x += (desiredX - e.x) * Math.min(1, 2.1 * dt);
    e.y += (desiredY - e.y) * Math.min(1, 2.1 * dt);
    e.vx = (e.x - prevX) / Math.max(0.001, dt);
    e.vy = (e.y - prevY) / Math.max(0.001, dt);
    e.angle = Math.PI / 2 + Math.cos(e.stateTimer * 0.62) * 0.08;

    if (e.y < 60) return 'keep';

    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0) {
      const spreadAtk = getScaledEnemyAttack('magma_spark', e.level);
      const globAtk = getScaledEnemyAttack('magma_glob', e.level);
      const heavyAtk = getScaledEnemyAttack('ignis_heavy', e.level);
      const fissureAtk = getScaledEnemyAttack('lava_fissure', e.level);
      const prowX = e.x;
      const prowY = e.y + 42;
      const aimed = Math.atan2(world.player.y - prowY, world.player.x - prowX);

      if (e.phase === 1) {
        // Phase 1 (Forge Barrage): Alternating 7-orb fan and twin bursting magma mortar shells + center lance
        e.fireCooldown = 0.86;
        e.spiralAngle += 1;
        if (Math.floor(e.spiralAngle) % 2 === 0) {
          const count = 7;
          for (let k = 0; k < count; k += 1) {
            const off = (k / (count - 1) - 0.5) * 1.22;
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              212,
              ENEMY_BULLET_RADII.pyro_ring_orb,
              'pyro_ring_orb',
              spreadAtk
            );
          }
        } else {
          for (const off of [-0.28, 0.28]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              168,
              ENEMY_BULLET_RADII.magma_glob,
              'magma_glob',
              globAtk,
              1.25,
              { style: 'pyro_ring_orb', count: 5, speed: 170 }
            );
          }
          spawnEnemyBullet(
            world,
            prowX,
            prowY,
            aimed,
            290,
            ENEMY_BULLET_RADII.slag_shard,
            'slag_shard',
            heavyAtk
          );
        }
      } else if (e.phase === 2) {
        // Phase 2 (Tectonic Venting): Rotating 8-spoke pyro ring + aimed lance + periodic telegraphed lava fissures
        e.fireCooldown = 0.76;
        e.spiralAngle += 0.32;
        const volleyNum = Math.round(e.spiralAngle / 0.32);

        for (let s = 0; s < 8; s += 1) {
          const a = e.spiralAngle + (s / 8) * Math.PI * 2;
          spawnEnemyBullet(
            world,
            e.x,
            e.y + 12,
            a,
            184,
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
          296,
          ENEMY_BULLET_RADII.slag_shard,
          'slag_shard',
          heavyAtk
        );

        // Telegraph 2 under-layer lava fissures every 3rd volley (capped at 4 concurrent)
        if (volleyNum % 3 === 0 && world.lavaFissures.length <= 2) {
          const leadX = Math.max(96, Math.min(WORLD_W - 96, world.player.x + world.player.vx * 0.45));
          const leadY = Math.max(240, Math.min(WORLD_H - 76, world.player.y + world.player.vy * 0.45));
          const flankSide = world.player.x > WORLD_W * 0.5 ? -1 : 1;
          const flankX = Math.max(96, Math.min(WORLD_W - 96, leadX + flankSide * 190));
          const flankY = Math.max(240, Math.min(WORLD_H - 76, leadY + (Math.random() - 0.5) * 110));
          world.lavaFissures.push(
            {
              x: leadX,
              y: leadY,
              radius: 62,
              age: 0,
              duration: 1.1,
              damage: fissureAtk.damage,
              accuracy: fissureAtk.accuracy,
            },
            {
              x: flankX,
              y: flankY,
              radius: 62,
              age: 0,
              duration: 1.1,
              damage: fissureAtk.damage,
              accuracy: fissureAtk.accuracy,
            }
          );
          soundEngine.playThermalCharge();
        }
      } else {
        // Phase 3 (Core Meltdown): Counter-rotating 10-spoke double-helix + 3-lance prow + tectonic fissures
        e.fireCooldown = 0.66;
        e.spiralAngle += 0.36;
        const volleyNum = Math.round(e.spiralAngle / 0.36);

        const spokes = 10;
        for (let s = 0; s < spokes; s += 1) {
          const a =
            (s % 2 === 0 ? e.spiralAngle : -e.spiralAngle) + (s / spokes) * Math.PI * 2;
          const isLance = s % 2 === 0;
          const style: EnemyBulletStyle = isLance ? 'slag_shard' : 'pyro_ring_orb';
          spawnEnemyBullet(
            world,
            e.x,
            e.y + 12,
            a,
            isLance ? 248 : 186,
            ENEMY_BULLET_RADII[style],
            style,
            isLance ? heavyAtk : spreadAtk
          );
        }
        for (const off of [-0.17, 0, 0.17]) {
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

        if (volleyNum % 3 === 0 && world.lavaFissures.length <= 2) {
          const leadX = Math.max(96, Math.min(WORLD_W - 96, world.player.x + world.player.vx * 0.4));
          const leadY = Math.max(240, Math.min(WORLD_H - 76, world.player.y + world.player.vy * 0.4));
          const flankX = Math.max(
            96,
            Math.min(WORLD_W - 96, leadX + (world.player.x > WORLD_W * 0.5 ? -200 : 200))
          );
          const flankY = Math.max(240, Math.min(WORLD_H - 76, leadY - 60));
          world.lavaFissures.push(
            {
              x: leadX,
              y: leadY,
              radius: 66,
              age: 0,
              duration: 1.04,
              damage: fissureAtk.damage,
              accuracy: fissureAtk.accuracy,
            },
            {
              x: flankX,
              y: flankY,
              radius: 66,
              age: 0,
              duration: 1.04,
              damage: fissureAtk.damage,
              accuracy: fissureAtk.accuracy,
            }
          );
          soundEngine.playThermalCharge();
        }
      }
    }
    return 'keep';
  },

  onDeath(e, ctx) {
    const world = ctx.world;
    world.hitstopTimer = 0.065;
    world.shakeMagnitude = 15;
    world.bossesDefeated += 1;
    world.lavaFissures = [];
    clearEnemyBulletsNear(world, WORLD_W * 0.5, WORLD_H * 0.5, 2000);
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

    world.bossLootWindowSec = 8.0;
    world.victoryEmittedForBoss = false;
    world.waveBannerText = 'Mantle Crucible Cleared — Collect Spoils!';
    world.waveBannerTimer = 4.0;
    return true;
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 6);
    const hit = computeHitJolt(e);
    const throb = Math.sin(totalTime * (3.2 + (e.phase - 1) * 1.8)) * 0.03;
    const shudder =
      (e.phaseShiftTimer ?? 0) > 0 ? Math.sin(totalTime * 55) * 5 : 0;

    ctx.rotate(e.angle - Math.PI / 2 + Math.sin(totalTime * 1.8) * 0.02);
    ctx.translate(hit.jitterX + shudder, rec.kickY);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + throb),
      spawnS * rec.scaleY * hit.scaleY * (1 - throb * 0.5)
    );

    const drawW = 250;
    const drawH = drawW * aspect;
    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;

    if (e.phase >= 2) {
      const pulse = 0.24 + Math.sin(totalTime * (e.phase === 3 ? 11 : 6)) * 0.1;
      const glowGrad = ctx.createRadialGradient(0, 4, 24, 0, 4, 136);
      glowGrad.addColorStop(
        0,
        e.phase === 3 ? `rgba(249, 115, 22, ${pulse + 0.06})` : `rgba(234, 88, 12, ${pulse})`
      );
      glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, 4, 136, 0, Math.PI * 2);
      ctx.fill();
    }

    // Twin dorsal/flank furnace vent flame plumes intensifying in Phases 2 & 3
    const plumeLen = 28 + (e.phase - 1) * 14;
    const plumeW = 9 + (e.phase - 1) * 2.5;
    drawFlickeringWisps(
      ctx,
      -drawW * 0.3,
      oy + drawH * 0.22,
      plumeLen,
      plumeW,
      totalTime,
      0.6,
      'rgba(234, 88, 12, 0.78)',
      'rgba(254, 240, 138, 0.9)'
    );
    drawFlickeringWisps(
      ctx,
      drawW * 0.3,
      oy + drawH * 0.22,
      plumeLen,
      plumeW,
      totalTime,
      3.1,
      'rgba(234, 88, 12, 0.78)',
      'rgba(254, 240, 138, 0.9)'
    );

    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, true);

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
