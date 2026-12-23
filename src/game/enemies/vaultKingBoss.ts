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
import {
  computeHitJolt,
  computeRecoilKinematics,
  computeSpawnScale,
  drawBossPhaseDamageOverlay,
  drawMuzzleFlash,
} from '../unitAnimations';
import {
  drawUnitSpriteWithFlash,
  hasOtherLivingBoss,
  spawnCanonicalBossSpoils,
  steerAngleToward,
} from './shared';
import type { EnemyArchetypeHandler } from './types';

/**
 * Grand Sovereign Bullion (`boss_vault_king`) — D-45 Pinnacle Gilded Vault Dreadnought.
 *
 * Cross-boss uniqueness contract (verified by `scripts/bossAudit.ts`):
 * - Solo apex boss (0 adds), 3 scripted phases (100-67% / 66-34% / 33-0%).
 * - Zero beams, zero giant projectiles, zero web slow zones, zero lava fissures,
 *   zero dive-slams, zero bone-cages, zero void wells, zero Maw hazards.
 * - Signature Mechanic 1: Continuous 4-Cannon Gilded Coin-Cascade Stream (active-following shifting corridor).
 * - Signature Mechanic 2: Vault-Door Bullion Lockbox (telegraphed heavy bullion_bar salvo layered with
 *   bespoke rectangular clamping Vault Lockboxes that vent diagonal bullion bolts).
 * - Signature Mechanic 3: Counter-Rotating Treasury Dial Spin (fast bullion spokes + slow gold coin rings).
 */
export const bossVaultKingHandler: EnemyArchetypeHandler = {
  kind: 'boss_vault_king',
  isBoss: true,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: () => 74,
  getScoreValue: () => 6200,
  getBaseDropChance: () => ENEMY_DROP_RATES.boss_primary,
  getInitialFireCooldown: () => 1.25,

  initSpawn() {
    return {
      x: WORLD_W * 0.5,
      y: -102,
      vx: 0,
      vy: 64,
      targetX: WORLD_W * 0.5,
      targetY: 148,
      bossStepIndex: 0,
      bossLullTimer: 0,
      bossSpecialChatterCount: 0,
      bossSpecialChatterCooldown: 0,
    };
  },

  update(e, ctx, dt) {
    const world = ctx.world;
    const hpRatio = e.hp / Math.max(1, e.maxHp);
    const nextPhase: 1 | 2 | 3 = hpRatio <= 0.34 ? 3 : hpRatio <= 0.67 ? 2 : 1;

    if ((e.bossSpecialChatterCooldown ?? 0) > 0) {
      e.bossSpecialChatterCooldown = Math.max(0, (e.bossSpecialChatterCooldown ?? 0) - dt);
    }

    const isBusyInAction = e.telegraphTimer > 0 || (e.bossStreamTimer ?? 0) > 0;
    if (nextPhase > e.phase && !isBusyInAction) {
      e.phase = nextPhase;
      e.phaseShiftTimer = 1.05;
      e.telegraphTimer = 0;
      e.bossStreamTimer = 0;
      e.bossStepIndex = 0;
      e.bossLullTimer = 1.15;
      e.fireCooldown = 0.35;
      soundEngine.playBossHorn();
      world.shakeMagnitude = 12;
      spawnBlastRing(world, e.x, e.y, 138, '#FBBF24', false);
      spawnExplosionParticles(world, e.x, e.y, '#FDE047', 20);
      spawnFloatingText(
        world,
        e.x,
        e.y + 76,
        e.phase === 2 ? 'PHASE 2 · LIQUIDATION PROTOCOL!' : 'PHASE 3 · HOSTILE TAKEOVER!',
        '#FDE047',
        1.35
      );
    }

    const isChanneling = e.telegraphTimer > 0 || (e.bossStreamTimer ?? 0) > 0;
    const cruiseAmp = isChanneling ? 120 : 310;
    const desiredX = WORLD_W * 0.5 + Math.sin(e.stateTimer * 0.62) * cruiseAmp;
    const desiredY = 148 + Math.sin(e.stateTimer * 1.24) * (isChanneling ? 10 : 24);
    const prevX = e.x;
    const prevY = e.y;
    e.x += (desiredX - e.x) * Math.min(1, (isChanneling ? 1.2 : 2.3) * dt);
    e.y += (desiredY - e.y) * Math.min(1, 2.3 * dt);
    e.vx = (e.x - prevX) / Math.max(0.001, dt);
    e.vy = (e.y - prevY) / Math.max(0.001, dt);
    e.angle = Math.PI / 2 + Math.max(-0.14, Math.min(0.14, e.vx * 0.00042));

    if (e.y < 60) return 'keep';

    const prowX = e.x;
    const prowY = e.y + 46;
    const aimed = Math.atan2(world.player.y - prowY, world.player.x - prowX);

    // 1. Intentional Treasury-Audit breathing lull
    if ((e.bossLullTimer ?? 0) > 0) {
      e.bossLullTimer = Math.max(0, (e.bossLullTimer ?? 0) - dt);
      if (Math.random() < dt * 14) {
        const a = Math.random() * Math.PI * 2;
        spawnParticle(
          world,
          e.x + Math.cos(a) * 58,
          e.y + Math.sin(a) * 42,
          Math.cos(a) * 28,
          -24,
          3.0,
          0.36,
          '#FDE047',
          0.9,
          'spark'
        );
      }
      return 'keep';
    }

    // 1b. Signature Mechanic 1: Continuous 4-Cannon Gilded Coin-Cascade Stream (active-following shifting corridor!)
    if ((e.bossStreamTimer ?? 0) > 0) {
      e.bossStreamTimer = Math.max(0, (e.bossStreamTimer ?? 0) - dt);
      e.bossStreamTick = (e.bossStreamTick ?? 0) - dt;
      if ((e.bossStreamTick ?? 0) <= 0) {
        e.bossStreamTick = e.phase === 3 ? 0.13 : 0.15;
        e.recoilTimer = 0.08;
        const dir = e.bossStreamDir ?? 1;
        const sweep = (e.bossStreamAngle ?? 0) + dir * (e.phase === 3 ? 0.15 : 0.125);
        e.bossStreamAngle = sweep;
        const coinAtk = getScaledEnemyAttack('vault_coin', e.level);
        const bullionAtk = getScaledEnemyAttack('vault_bullion', e.level);
        const gapAngle = (e.bossAimAxis ?? Math.PI * 0.5) + Math.sin(sweep) * 0.54;
        const halfGap = e.phase === 3 ? 0.18 : 0.2;

        // 4 wing-mounted coin cannons (outer & inner port/starboard) fire sweeping brass coin curtains
        for (const side of [-1, 1]) {
          const innerX = e.x + side * 56;
          const outerX = e.x + side * 88;
          const gunY = e.y + 18;
          spawnEnemyBullet(
            world,
            innerX,
            gunY,
            gapAngle + side * halfGap,
            262,
            ENEMY_BULLET_RADII.gold_coin,
            'gold_coin',
            coinAtk,
            4.8
          );
          spawnEnemyBullet(
            world,
            outerX,
            gunY - 6,
            gapAngle + side * (halfGap + 0.24),
            238,
            ENEMY_BULLET_RADII.gold_coin,
            'gold_coin',
            coinAtk,
            4.8
          );
        }

        // Every ~3rd stream tick in Phase 2/3, fire a crisp aimed Bullion Bar down the moving corridor
        if (e.phase >= 2 && Math.floor((e.bossStreamTimer ?? 0) * 100) % 3 === 0) {
          spawnEnemyBullet(
            world,
            prowX,
            prowY,
            aimed,
            325,
            ENEMY_BULLET_RADII.bullion_bar,
            'bullion_bar',
            bullionAtk,
            4.5
          );
        }
      }
      if ((e.bossStreamTimer ?? 0) === 0) {
        e.fireCooldown = 0.34;
      }
      return 'keep';
    }

    // 2. Signature Mechanic 2: Vault-Door Bullion Lockbox (Telegraph -> Heavy Bullion Salvo + Flanking Vault Seals!)
    if (e.telegraphTimer > 0) {
      const totalDur = Math.max(0.45, e.bossSpecialTelegraphMax ?? 0.74);
      e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
      const progress = 1 - e.telegraphTimer / totalDur;

      if (progress < 0.36) {
        e.telegraphAngle = steerAngleToward(e.telegraphAngle, aimed, 3.8 * dt);
      }

      if (Math.random() < dt * 28) {
        const a = Math.random() * Math.PI * 2;
        const dist = 28 + Math.random() * 44;
        spawnParticle(
          world,
          prowX + Math.cos(a) * dist,
          prowY + Math.sin(a) * dist,
          -Math.cos(a) * 115,
          -Math.sin(a) * 115,
          2.8,
          0.22,
          progress >= 0.36 ? '#FFFBEB' : '#FBBF24',
          0.95,
          'spark'
        );
      }

      if (e.telegraphTimer === 0) {
        const bullionAtk = getScaledEnemyAttack('vault_bullion', e.level);
        const coinAtk = getScaledEnemyAttack('vault_coin', e.level);
        const launchA = e.telegraphAngle;
        const offsets =
          e.phase === 3
            ? [-0.46, -0.23, 0, 0.23, 0.46]
            : e.phase === 2
              ? [-0.36, -0.18, 0, 0.18, 0.36]
              : [-0.26, 0, 0.26];

        for (const off of offsets) {
          spawnEnemyBullet(
            world,
            prowX + Math.cos(launchA + off) * 20,
            prowY + Math.sin(launchA + off) * 20,
            launchA + off,
            352,
            ENEMY_BULLET_RADII.bullion_bar,
            'bullion_bar',
            bullionAtk,
            4.8
          );
        }
        // Interlocking slower gold coin wave right behind the bullion bars
        for (const off of [-0.32, -0.11, 0.11, 0.32]) {
          spawnEnemyBullet(
            world,
            prowX,
            prowY,
            launchA + off,
            234,
            ENEMY_BULLET_RADII.gold_coin,
            'gold_coin',
            coinAtk,
            4.8
          );
        }

        soundEngine.playGiantCannonBoom();
        e.recoilTimer = 0.24;
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 10.5);
        spawnBlastRing(world, prowX, prowY, 96, '#FBBF24', false);
        spawnExplosionParticles(world, prowX, prowY, '#FDE047', 18);
        e.fireCooldown = 0.38;
      }
      return 'keep';
    }

    // 3. Scripted per-phase choreography
    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0) {
      const coinAtk = getScaledEnemyAttack('vault_coin', e.level);
      const bullionAtk = getScaledEnemyAttack('vault_bullion', e.level);
      const sealAtk = getScaledEnemyAttack('vault_seal', e.level);
      const step = e.bossStepIndex ?? 0;

      const emitChatter = (attackId: string) => {
        const castIdx = e.bossSpecialChatterCount ?? 0;
        if (castIdx === 0 || (e.bossSpecialChatterCooldown ?? 0) <= 0) {
          ctx.onBossSpecialChatter?.('boss_vault_king', attackId, castIdx);
          e.bossSpecialChatterCooldown = 10.0;
        }
        e.bossSpecialChatterCount = castIdx + 1;
      };

      const startBullionLockbox = (telegraphSec: number, boxCount: number) => {
        e.telegraphTimer = telegraphSec;
        e.bossSpecialTelegraphMax = telegraphSec;
        e.telegraphAngle = aimed;
        soundEngine.playThermalCharge();

        // Spawn bespoke rectangular Gilded Vault Lockboxes with clean cardinal escape corridors
        const px = Math.max(150, Math.min(WORLD_W - 150, world.player.x + world.player.vx * 0.22));
        const py = Math.max(270, Math.min(WORLD_H - 115, world.player.y + world.player.vy * 0.18));
        const flankDir = px > WORLD_W * 0.5 ? -1 : 1;
        const placements =
          boxCount >= 2
            ? [
                { dx: 0, dy: 0, delay: 0, halfW: e.phase === 3 ? 106 : 100, halfH: 68 },
                { dx: flankDir * 224, dy: -16, delay: 0.3, halfW: 96, halfH: 64 },
              ]
            : [{ dx: 0, dy: 0, delay: 0, halfW: 112, halfH: 72 }];

        const baseDur = e.phase === 3 ? 0.94 : e.phase === 2 ? 1.0 : 1.06;
        for (let bi = 0; bi < placements.length; bi += 1) {
          if (world.vaultLockboxes.length >= 3) break;
          const slot = placements[bi];
          const lx = Math.max(slot.halfW + 32, Math.min(WORLD_W - slot.halfW - 32, px + slot.dx));
          const ly = Math.max(230 + slot.halfH, Math.min(WORLD_H - slot.halfH - 28, py + slot.dy));
          world.vaultLockboxes.push({
            ownerEnemyId: e.id,
            ownerKind: 'boss_vault_king',
            x: lx,
            y: ly,
            halfW: slot.halfW,
            halfH: slot.halfH,
            age: 0,
            duration: baseDur + slot.delay,
            damage: sealAtk.damage,
            accuracy: sealAtk.accuracy,
            ventBoltCount: 4,
            ventBoltDamage: bullionAtk.damage * 0.85,
            ventBoltSpeed: e.phase === 3 ? 196 : 178,
          });
        }

        spawnFloatingText(world, e.x, e.y + 72, 'BULLION LOCKBOX!', '#FDE047', 1.3);
        emitChatter('bullion_lockbox');
      };

      if (step === 0) {
        // Step 0: Aimed 4-Cannon Coin Fan + Center Bullion Bar
        e.fireCooldown = e.phase === 3 ? 0.72 : 0.84;
        e.recoilTimer = 0.14;
        const fan = e.phase === 3 ? 7 : 5;
        for (let k = 0; k < fan; k += 1) {
          const off = (k / (fan - 1) - 0.5) * 1.15;
          spawnEnemyBullet(
            world,
            prowX,
            prowY,
            aimed + off,
            232 + (k % 2) * 26,
            ENEMY_BULLET_RADII.gold_coin,
            'gold_coin',
            coinAtk
          );
        }
        for (const off of [-0.14, 0, 0.14]) {
          spawnEnemyBullet(
            world,
            prowX,
            prowY,
            aimed + off,
            292,
            ENEMY_BULLET_RADII.bullion_bar,
            'bullion_bar',
            bullionAtk
          );
        }
        e.bossStepIndex = 1;
      } else if (step === 1) {
        // Step 1: Continuous 4-Cannon Gilded Coin-Cascade Stream!
        e.bossStreamTimer = e.phase === 3 ? 1.85 : e.phase === 2 ? 1.65 : 1.45;
        e.bossStreamTick = 0.01;
        e.bossStreamAngle = (e.bossStreamAngle ?? 0) + 0.55;
        e.bossStreamDir = world.player.x >= e.x ? -1 : 1;
        spawnFloatingText(world, e.x, e.y + 70, 'GILDED COIN CASCADE!', '#FBBF24', 1.26);
        emitChatter('coin_cascade');
        e.bossStepIndex = 2;
      } else if (step === 2) {
        // Step 2: Counter-Rotating Treasury Dial Spin
        e.fireCooldown = e.phase === 3 ? 0.72 : 0.82;
        e.recoilTimer = 0.15;
        e.spiralAngle += 0.34;
        const spokes = e.phase === 3 ? 12 : e.phase === 2 ? 10 : 8;
        for (let s = 0; s < spokes; s += 1) {
          const a = (s % 2 === 0 ? e.spiralAngle : -e.spiralAngle) + (s / spokes) * Math.PI * 2;
          const isBar = s % 2 === 0;
          spawnEnemyBullet(
            world,
            e.x,
            e.y + 18,
            a,
            isBar ? 248 : 186,
            ENEMY_BULLET_RADII[isBar ? 'bullion_bar' : 'gold_coin'],
            isBar ? 'bullion_bar' : 'gold_coin',
            isBar ? bullionAtk : coinAtk,
            5.0
          );
        }
        e.bossStepIndex = 3;
      } else if (step === 3) {
        // Step 3: Signature Vault-Door Bullion Lockbox!
        startBullionLockbox(e.phase === 3 ? 0.76 : 0.84, e.phase >= 2 ? 2 : 1);
        e.bossStepIndex = 4;
      } else {
        // Step 4: Treasury-Audit breathing lull
        e.bossLullTimer = e.phase === 3 ? 0.92 : 1.05;
        e.fireCooldown = 0.3;
        e.bossStepIndex = 0;
      }
    }

    return 'keep';
  },

  onDeath(e, ctx) {
    const world = ctx.world;
    const otherBossAlive = hasOtherLivingBoss(world, e.id);
    world.hitstopTimer = 0.075;
    world.shakeMagnitude = 16;
    world.bossesDefeated += 1;
    world.vaultLockboxes = world.vaultLockboxes.filter(
      (lb) => lb.ownerEnemyId !== e.id && lb.ownerKind !== 'boss_vault_king'
    );
    world.runeSeals = world.runeSeals.filter((s) => s.ownerKind !== 'boss_vault_king');
    if (!otherBossAlive) {
      clearEnemyBulletsNear(world, WORLD_W * 0.5, WORLD_H * 0.5, 2000);
    } else {
      clearEnemyBulletsNear(world, e.x, e.y, 260);
    }
    spawnExplosionParticles(world, e.x, e.y, '#FBBF24', 44);
    spawnExplosionParticles(world, e.x, e.y, '#FEF08A', 24);
    spawnBlastRing(world, e.x, e.y, 154, '#FDE047', true);
    spawnFloatingText(world, e.x, e.y - 24, 'TREASURY LIQUIDATED!', '#34D399', 1.48);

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
      world.waveBannerText = 'Vault King Liquidated — Collect Pinnacle Spoils!';
      world.waveBannerTimer = 4.2;
    } else {
      world.waveBannerText = 'One Boss Down — Finish the Remaining Boss!';
      world.waveBannerTimer = 3.2;
    }
    return true;
  },

  drawUnderlay(ctx, e, totalTime) {
    if (e.telegraphTimer <= 0) return;
    const totalDur = Math.max(0.45, e.bossSpecialTelegraphMax ?? 0.84);
    const prog = Math.max(0, Math.min(1, 1 - e.telegraphTimer / totalDur));
    const isLocked = prog >= 0.36;
    const flash = isLocked ? 0.5 + 0.5 * Math.sin(totalTime * 28) : 0.25;
    const prowX = e.x;
    const prowY = e.y + 46;
    const laneLen = 920;

    ctx.save();
    // Converging brass vault-dial ring at prow
    const dialR = 64 * (1.2 - prog * 0.55);
    ctx.strokeStyle = isLocked
      ? `rgba(254, 240, 138, ${(0.7 + flash * 0.28).toFixed(2)})`
      : 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(prowX, prowY, dialR, 0, Math.PI * 2);
    ctx.stroke();

    // Sightline cone for the Bullion Lockbox salvo
    const spreadHalf = e.phase === 3 ? 0.46 : e.phase === 2 ? 0.36 : 0.26;
    const minA = e.telegraphAngle - spreadHalf;
    const maxA = e.telegraphAngle + spreadHalf;
    ctx.fillStyle = `rgba(251, 191, 36, ${(0.08 + prog * 0.14).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(prowX, prowY);
    ctx.arc(prowX, prowY, laneLen, minA, maxA);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = isLocked
      ? `rgba(254, 240, 138, ${(0.65 + flash * 0.3).toFixed(2)})`
      : 'rgba(251, 191, 36, 0.5)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([14, 8]);
    ctx.lineDashOffset = -totalTime * 180;
    ctx.beginPath();
    ctx.moveTo(prowX, prowY);
    ctx.lineTo(prowX + Math.cos(e.telegraphAngle) * laneLen, prowY + Math.sin(e.telegraphAngle) * laneLen);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.8);
    const hit = computeHitJolt(e);
    const heaveY = Math.sin(totalTime * 2.3) * 3.6;
    const isChanneling = e.telegraphTimer > 0 || (e.bossStreamTimer ?? 0) > 0;
    const shudder =
      (e.phaseShiftTimer ?? 0) > 0
        ? Math.sin(totalTime * 54) * 4.5
        : isChanneling
          ? Math.sin(totalTime * 36) * 1.8
          : 0;

    ctx.rotate(e.angle - Math.PI / 2 + Math.sin(totalTime * 1.8) * 0.024);
    ctx.translate(hit.jitterX + shudder, heaveY + rec.kickY);
    ctx.scale(spawnS * rec.scaleX * hit.scaleX, spawnS * rec.scaleY * hit.scaleY);

    const drawW = 264;
    const drawH = drawW * aspect;
    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;

    if (e.phase >= 2 || isChanneling) {
      const pulse = 0.22 + Math.sin(totalTime * (e.phase === 3 ? 11 : 6)) * 0.1;
      const glowGrad = ctx.createRadialGradient(0, 4, 24, 0, 4, 144);
      glowGrad.addColorStop(0, `rgba(251, 191, 36, ${pulse + 0.08})`);
      glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, 4, 144, 0, Math.PI * 2);
      ctx.fill();
    }

    const vaultFrame =
      (e.recoilTimer ?? 0) > 0 ||
      (e.phaseShiftTimer ?? 0) > 0 ||
      (e.bossStreamTimer ?? 0) > 0
        ? 2
        : e.telegraphTimer > 0 || e.fireCooldown < 0.45
          ? 1
          : 0;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, true, false, vaultFrame);

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.88, rec.flashFrac, '#FDE047', 16);
    }

    drawBossPhaseDamageOverlay(ctx, e, drawW, drawH, totalTime, 'brass');
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#B45309';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = e.phase === 3 ? '#FEF08A' : '#F59E0B';
    ctx.beginPath();
    ctx.arc(0, 14, 16, 0, Math.PI * 2);
    ctx.fill();
  },
};
