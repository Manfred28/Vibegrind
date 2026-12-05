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
  computeLeadAngle,
  countLivingBossEscorts,
  drawUnitSpriteWithFlash,
  hasOtherLivingBoss,
  spawnCanonicalBossSpoils,
} from './shared';
import type { EnemyArchetypeHandler } from './types';

// ==================== BARON AMBUSH FINALE: GRAND SOVEREIGN BULLION ====================

/**
 * Grand Sovereign Bullion (`boss_vault_king`):
 * Colossal gilded flying bank-vault airship armored in crimson velvet, solid bullion bars,
 * and a spinning brass safe-combination wheel. Unlocked exclusively by the Gilded Baron
 * Ambush Bounty after cracking the Gilded Baron's contraband barge too many times.
 *
 * 3 Phases:
 * - Phase 1 (>67% HP): Mint-Press Coin Fan + telegraphed Bullion Rail Volley
 * - Phase 2 (<=67% HP): Vault-Seal Safe Corridor rings + Escort Tax-Collectors + Coin Mortar seals
 * - Phase 3 (<=34% HP): Sovereign Treasury Cascade (twin sweeping coin arcs with clear center lane
 *   + rapid Bullion Bars + Coin Mortar blast seals)
 */
export const bossVaultKingHandler: EnemyArchetypeHandler = {
  kind: 'boss_vault_king',
  isBoss: true,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: () => 76,
  getScoreValue: () => 7400,
  getBaseDropChance: () => 1.0,
  getInitialFireCooldown: () => 1.05,
  initSpawn: ({ forcedPos }) => ({
    x: forcedPos?.x ?? WORLD_W * 0.5,
    y: forcedPos?.y ?? -128,
    vx: 0,
    vy: 56,
    targetX: forcedPos?.x ?? WORLD_W * 0.5,
    targetY: 142,
  }),

  update(e, ctx, dt, angleToPlayer) {
    const world = ctx.world;
    const hpRatio = e.hp / Math.max(1, e.maxHp);
    const prevPhase = e.phase;
    e.phase = hpRatio <= 0.34 ? 3 : hpRatio <= 0.67 ? 2 : 1;

    if (e.phase > prevPhase) {
      e.bossStepIndex = 0;
      e.bossLullTimer = 0.55;
      e.telegraphTimer = 0;
      e.bossSpecialLanes = undefined;
      e.fireCooldown = 0.45;
      soundEngine.playVaultCoinVolley();
      spawnBlastRing(world, e.x, e.y, 138, '#FDE047', false);
      spawnExplosionParticles(world, e.x, e.y, '#F59E0B', 24);
      spawnFloatingText(
        world,
        e.x,
        e.y - 34,
        e.phase === 3 ? 'TREASURY OVERDRAFT!' : 'VAULT SEALS ENGAGED!',
        '#FDE047',
        1.32
      );
    }

    if ((e.bossSpecialChatterCooldown ?? 0) > 0) {
      e.bossSpecialChatterCooldown = Math.max(
        0,
        (e.bossSpecialChatterCooldown ?? 0) - dt
      );
    }

    // Majestic slow patrol across upper bank-vault lane
    const patrolSpan = world.activeBounty?.contract.variant === 'double_boss' ? 120 : 250;
    const desiredX =
      e.targetX + Math.sin(e.stateTimer * (0.48 + e.phase * 0.1)) * patrolSpan;
    const clampedDesiredX = Math.max(170, Math.min(WORLD_W - 170, desiredX));
    const desiredY = e.targetY + Math.sin(e.stateTimer * 1.15) * 18;
    e.vx = (clampedDesiredX - e.x) * 1.5;
    e.vy = (desiredY - e.y) * 1.75;
    e.x = Math.max(120, Math.min(WORLD_W - 120, e.x + e.vx * dt));
    e.y = Math.max(96, Math.min(240, e.y + e.vy * dt));
    e.angle = Math.PI / 2;

    // Wait until hull descends into arena before opening fire
    if (e.y < 102) return 'keep';

    if ((e.bossLullTimer ?? 0) > 0) {
      e.bossLullTimer = Math.max(0, (e.bossLullTimer ?? 0) - dt);
      return 'keep';
    }

    const prowX = e.x;
    const prowY = e.y + 48;
    const aimed = computeLeadAngle(e, world, 285, 0.45);
    const coinAtk = getScaledEnemyAttack('vault_coin', e.level);
    const bullionAtk = getScaledEnemyAttack('vault_bullion', e.level);
    const sealAtk = getScaledEnemyAttack('vault_seal', e.level);

    // 1. Resolve active Bullion Railgun telegraph
    if (e.telegraphTimer > 0 && e.bossSpecialLanes && e.bossSpecialLanes.length > 0) {
      e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
      if (Math.random() < dt * 16) {
        spawnParticle(
          world,
          prowX + (Math.random() - 0.5) * 44,
          prowY,
          (Math.random() - 0.5) * 40,
          28 + Math.random() * 45,
          2.6,
          0.26,
          '#FEF08A',
          0.92,
          'coin'
        );
      }
      if (e.telegraphTimer === 0) {
        for (const laneA of e.bossSpecialLanes) {
          for (let burst = 0; burst < 3; burst += 1) {
            spawnEnemyBullet(
              world,
              prowX + Math.cos(laneA) * (burst * 14),
              prowY + Math.sin(laneA) * (burst * 14),
              laneA,
              325 + burst * 24,
              ENEMY_BULLET_RADII.bullion_bar,
              'bullion_bar',
              bullionAtk,
              4.4
            );
          }
        }
        e.bossSpecialLanes = undefined;
        e.recoilTimer = 0.22;
        e.fireCooldown = e.phase === 3 ? 0.72 : 0.88;
        soundEngine.playVaultCoinVolley();
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 6.5);
        spawnBlastRing(world, prowX, prowY, 64, '#FDE047', false);
      }
      return 'keep';
    }

    const emitChatter = (attackId: string) => {
      const castIdx = e.bossSpecialChatterCount ?? 0;
      if (castIdx === 0 || (e.bossSpecialChatterCooldown ?? 0) <= 0) {
        ctx.onBossSpecialChatter?.('boss_vault_king', attackId, castIdx);
        e.bossSpecialChatterCooldown = 10.0;
      }
      e.bossSpecialChatterCount = castIdx + 1;
    };

    // 2. Scripted 3-Phase Treasury Choreography
    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0) {
      const step = e.bossStepIndex ?? 0;

      if (step === 0) {
        // Mint-Press Coin Fan (radial spread with readable dodge lanes)
        const count = e.phase === 3 ? 11 : e.phase === 2 ? 9 : 7;
        const span = e.phase === 3 ? 1.56 : 1.24;
        for (let k = 0; k < count; k += 1) {
          const off = (k / (count - 1) - 0.5) * span;
          spawnEnemyBullet(
            world,
            prowX,
            prowY,
            aimed + off,
            215 + (k % 2) * 24,
            ENEMY_BULLET_RADII.gold_coin,
            'gold_coin',
            coinAtk,
            4.8
          );
        }
        e.recoilTimer = 0.16;
        soundEngine.playCoinClink();
        e.fireCooldown = Math.max(0.68, 0.92 - e.phase * 0.08);
        e.bossStepIndex = 1;
      } else if (step === 1) {
        // Telegraphed Bullion Rail Volley (3-lane in Phase 1-2, 5-lane in Phase 3)
        const laneOffsets =
          e.phase === 3
            ? [-0.42, -0.21, 0, 0.21, 0.42]
            : [-0.26, 0, 0.26];
        e.bossSpecialLanes = laneOffsets.map((off) => angleToPlayer + off);
        e.telegraphTimer = e.phase === 3 ? 0.64 : 0.76;
        e.bossSpecialTelegraphMax = e.telegraphTimer;
        soundEngine.playThermalCharge();
        spawnFloatingText(world, e.x, e.y + 68, 'BULLION RAIL SALVO!', '#FDE047', 1.24);
        emitChatter('bullion_rail');
        e.bossStepIndex = 2;
      } else if (step === 2) {
        // Vault-Seal Safe Corridor Ring (rotating golden coin ring with generous escape gap)
        e.spiralAngle += 0.36;
        const spokes = e.phase === 3 ? 16 : 14;
        const gapIdx = Math.floor(((e.spiralAngle * 3) % spokes + spokes) % spokes);
        for (let s = 0; s < spokes; s += 1) {
          const distFromGap = Math.min(
            Math.abs(s - gapIdx),
            spokes - Math.abs(s - gapIdx)
          );
          if (distFromGap <= 1) continue; // Wide 3-spoke corridor
          const a = e.spiralAngle + (s / spokes) * Math.PI * 2;
          spawnEnemyBullet(
            world,
            e.x,
            e.y + 18,
            a,
            e.phase === 3 ? 212 : 192,
            ENEMY_BULLET_RADII.gold_coin,
            'gold_coin',
            coinAtk,
            5.2
          );
        }
        e.recoilTimer = 0.16;
        soundEngine.playVaultCoinVolley();
        e.fireCooldown = 0.88;
        e.bossStepIndex = 3;
      } else if (step === 3) {
        // Phase 2+: Coin Mortar Seals + Escort Tax-Collectors
        if (e.phase >= 2) {
          const p = world.player;
          const sealCount = e.phase === 3 ? 3 : 2;
          const offsets =
            sealCount === 3
              ? [
                  { dx: 0, dy: 0 },
                  { dx: -175, dy: -22 },
                  { dx: 175, dy: -22 },
                ]
              : [
                  { dx: -115, dy: 14 },
                  { dx: 115, dy: -16 },
                ];
          for (const off of offsets) {
            if (world.runeSeals.length >= 5) break;
            world.runeSeals.push({
              x: Math.max(96, Math.min(WORLD_W - 96, p.x + p.vx * 0.22 + off.dx)),
              y: Math.max(210, Math.min(WORLD_H - 82, p.y + p.vy * 0.18 + off.dy)),
              radius: e.phase === 3 ? 84 : 74,
              age: 0,
              duration: 1.35,
              damage: sealAtk.damage,
              accuracy: sealAtk.accuracy,
            });
          }
          soundEngine.playThermalCharge();
          spawnFloatingText(world, e.x, e.y + 68, 'FORECLOSURE SEALS!', '#F59E0B', 1.24);
          emitChatter('foreclosure_seals');

          if (countLivingBossEscorts(world, e.id) === 0) {
            ctx.spawnEnemy('void_tuxedo', false, 'left');
            ctx.spawnEnemy('tabby_scout', true, 'right');
          }
        } else {
          // Phase 1 fallback: crisp twin side-vault coin arcs
          for (const side of [-1, 1]) {
            for (let k = -1; k <= 1; k += 1) {
              spawnEnemyBullet(
                world,
                e.x + side * 66,
                e.y + 22,
                aimed + side * 0.22 + k * 0.13,
                235,
                ENEMY_BULLET_RADII.gold_coin,
                'gold_coin',
                coinAtk,
                4.5
              );
            }
          }
          soundEngine.playCoinClink();
        }
        e.fireCooldown = 0.92;
        e.bossStepIndex = 4;
      } else if (step === 4 && e.phase === 3) {
        // Phase 3 signature: Sovereign Treasury Cascade (twin sweeping coin arcs leaving center lane)
        for (const side of [-1, 1]) {
          for (let k = 0; k < 6; k += 1) {
            const a = Math.PI * 0.5 + side * (0.24 + k * 0.16);
            spawnEnemyBullet(
              world,
              e.x + side * 56,
              e.y + 26,
              a,
              210 + k * 14,
              k % 2 === 0 ? ENEMY_BULLET_RADII.gold_coin : ENEMY_BULLET_RADII.bullion_bar,
              k % 2 === 0 ? 'gold_coin' : 'bullion_bar',
              k % 2 === 0 ? coinAtk : bullionAtk,
              4.8
            );
          }
        }
        soundEngine.playVaultCoinVolley();
        spawnFloatingText(world, e.x, e.y + 72, 'TREASURY CASCADE!', '#FEF08A', 1.32);
        emitChatter('treasury_cascade');
        e.fireCooldown = 0.85;
        e.bossStepIndex = 5;
      } else {
        // Breathing lull so Barnaby can counter-punish
        e.bossLullTimer = e.phase === 3 ? 0.85 : 1.0;
        e.fireCooldown = 0.34;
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
    if (!otherBossAlive) {
      world.runeSeals = [];
      clearEnemyBulletsNear(world, WORLD_W * 0.5, WORLD_H * 0.5, 2000);
    } else {
      clearEnemyBulletsNear(world, e.x, e.y, 260);
    }
    spawnExplosionParticles(world, e.x, e.y, '#FDE047', 46);
    spawnExplosionParticles(world, e.x, e.y, '#E11D48', 24);
    spawnBlastRing(world, e.x, e.y, 150, '#FDE047', true);
    spawnFloatingText(
      world,
      e.x,
      e.y - 24,
      'SOVEREIGN VAULT CRACKED!',
      '#FDE047',
      1.48
    );

    spawnCanonicalBossSpoils(
      e,
      ctx,
      { dx: -32, dy: 14 },
      { dx: 36, dy: 22 },
      { dx: 0, dy: 56 },
      true
    );

    if (!otherBossAlive) {
      world.bossLootWindowSec = 8.0;
      world.victoryEmittedForBoss = false;
      world.waveBannerText = 'Grand Sovereign Bullion Cracked — Collect Spoils!';
      world.waveBannerTimer = 4.2;
    } else {
      world.waveBannerText = 'One Sovereign Down — Finish the Remaining Boss!';
      world.waveBannerTimer = 3.2;
    }
    return true;
  },

  drawUnderlay(ctx, e, totalTime) {
    ctx.save();

    // Rotating antique-brass safe-combination dial aura behind the vault hull
    const dialR = 96;
    const spin = totalTime * (e.phase === 3 ? 0.95 : 0.48);
    ctx.strokeStyle =
      e.phase === 3
        ? 'rgba(253, 224, 71, 0.36)'
        : 'rgba(212, 160, 72, 0.24)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(e.x, e.y, dialR, 0, Math.PI * 2);
    ctx.stroke();

    // 8 combination-dial brass notches rotating around the outer rim
    for (let i = 0; i < 8; i += 1) {
      const a = spin + (i / 8) * Math.PI * 2;
      const x1 = e.x + Math.cos(a) * (dialR - 7);
      const y1 = e.y + Math.sin(a) * (dialR - 7);
      const x2 = e.x + Math.cos(a) * (dialR + 6);
      const y2 = e.y + Math.sin(a) * (dialR + 6);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.55)' : 'rgba(225, 29, 72, 0.45)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Telegraphed Bullion Rail sightlines
    if (e.telegraphTimer > 0 && e.bossSpecialLanes && e.bossSpecialLanes.length > 0) {
      const totalDur = Math.max(0.4, e.bossSpecialTelegraphMax ?? 0.76);
      const prog = 1 - Math.min(1, e.telegraphTimer / totalDur);
      const flash = 0.5 + 0.5 * Math.sin(totalTime * 28);
      const ox = e.x;
      const oy = e.y + 48;

      for (const laneA of e.bossSpecialLanes) {
        const endX = ox + Math.cos(laneA) * 960;
        const endY = oy + Math.sin(laneA) * 960;

        ctx.strokeStyle = `rgba(245, 158, 11, ${(0.14 + prog * 0.22).toFixed(2)})`;
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        ctx.strokeStyle = `rgba(254, 240, 138, ${(0.62 + flash * 0.34).toFixed(2)})`;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([14, 7]);
        ctx.lineDashOffset = -totalTime * 210;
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
    const rec = computeRecoilKinematics(e, 5.2);
    const hit = computeHitJolt(e);
    const heaveY = Math.sin(totalTime * 2.0) * 3.4;
    const shudder =
      (e.phaseShiftTimer ?? 0) > 0
        ? Math.sin(totalTime * 50) * 4.0
        : e.telegraphTimer > 0
          ? Math.sin(totalTime * 32) * 1.4
          : 0;

    ctx.rotate(e.angle - Math.PI / 2 + Math.sin(totalTime * 1.5) * 0.02);
    ctx.translate(hit.jitterX + shudder, heaveY + rec.kickY);
    ctx.scale(spawnS * rec.scaleX * hit.scaleX, spawnS * rec.scaleY * hit.scaleY);

    const drawW = 264;
    const drawH = drawW * aspect;
    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;

    if (e.phase >= 2) {
      const pulse = 0.2 + Math.sin(totalTime * (e.phase === 3 ? 9 : 5)) * 0.09;
      const glowGrad = ctx.createRadialGradient(0, 6, 26, 0, 6, 138);
      glowGrad.addColorStop(
        0,
        e.phase === 3 ? `rgba(253, 224, 71, ${pulse})` : `rgba(245, 158, 11, ${pulse})`
      );
      glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, 6, 138, 0, Math.PI * 2);
      ctx.fill();
    }

    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, true);

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.88, rec.flashFrac, '#FEF08A', 16);
    }

    drawBossPhaseDamageOverlay(ctx, e, drawW, drawH, totalTime, 'brass');
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#78350F';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = e.phase === 3 ? '#FEF08A' : '#E11D48';
    ctx.beginPath();
    ctx.arc(0, 10, 18, 0, Math.PI * 2);
    ctx.fill();
  },
};
