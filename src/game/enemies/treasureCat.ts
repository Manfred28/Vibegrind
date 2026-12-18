import { soundEngine } from '../audio';
import { pickDropCategoryForBias } from '../campaign';
import { BOSS_RELIC_DROP_CHANCE } from '../defenseCatalog';
import {
  spawnBlastRing,
  spawnExplosionParticles,
  spawnFloatingText,
  spawnParticle,
  WORLD_W,
} from '../engineState';
import { ENEMY_DROP_RATES } from '../progression';
import {
  computeHitJolt,
  computeSpawnScale,
  drawSpinningPropBlur,
} from '../unitAnimations';
import { drawUnitSpriteWithFlash, rollFinaleDropLevel } from './shared';
import { TREASURE_CAT_SPEED } from './types';
import type { EnemyArchetypeHandler } from './types';

// ==================== TREASURE CAT ====================


export const treasureCatHandler: EnemyArchetypeHandler = {
  kind: 'treasure_cat',
  isBoss: false,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: false,
  getRadius: () => 34,
  getScoreValue: () => 1600,
  getBaseDropChance: () => ENEMY_DROP_RATES.boss_primary,
  getInitialFireCooldown: () => 1.35 + Math.random() * 0.9,

  initSpawn({ world }) {
    const treasureDir: 1 | -1 = world.treasureTracker?.dir ?? (Math.random() < 0.5 ? 1 : -1);
    const x = treasureDir > 0 ? -46 : WORLD_W + 46;
    // 360° arena: cross at any altitude (keeps clear of the top HUD band and bottom ordnance strip)
    const ab = world.arenaBounds;
    const treasureBaseY = ab.minY + 140 + Math.random() * Math.max(40, ab.maxY - ab.minY - 260);
    return {
      x,
      y: treasureBaseY,
      vx: treasureDir * TREASURE_CAT_SPEED,
      vy: 0,
      targetX: treasureDir > 0 ? WORLD_W + 90 : -90,
      targetY: treasureBaseY,
      treasureDir,
      treasureBaseY,
    };
  },

  update(e, ctx, dt) {
    const dir = e.treasureDir ?? 1;
    const cruiseSpeed = TREASURE_CAT_SPEED;
    const baseY = e.treasureBaseY ?? 180;
    e.vx = dir * cruiseSpeed;
    const targetY = baseY + Math.sin(e.stateTimer * 2.6) * 26;
    e.vy = (targetY - e.y) * 4.0;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.angle = Math.PI / 2 - dir * 0.12;

    e.sparkleTimer = (e.sparkleTimer ?? 0) - dt;
    if (e.sparkleTimer <= 0) {
      e.sparkleTimer = 0.13;
      spawnParticle(
        ctx.world,
        e.x - dir * 16 + (Math.random() - 0.5) * 14,
        e.y + (Math.random() - 0.5) * 14,
        -dir * (24 + Math.random() * 24),
        12 + Math.random() * 22,
        2.4 + Math.random() * 1.8,
        0.55 + Math.random() * 0.25,
        Math.random() < 0.5 ? '#FDE047' : '#F5B041',
        0.94
      );
    }

    if ((dir > 0 && e.x > WORLD_W + 64) || (dir < 0 && e.x < -64)) {
      if (ctx.world.treasureTracker) {
        ctx.world.treasureTracker.status = 'escaped';
      }
      ctx.world.waveBannerText = null;
      ctx.world.waveBannerTimer = 0;
      spawnFloatingText(
        ctx.world,
        WORLD_W * 0.5,
        126,
        'Gilded Baron Escaped!',
        '#F59E0B',
        1.18
      );
      return 'remove';
    }
    return 'keep';
  },

  onDeath(e, ctx) {
    const world = ctx.world;
    world.hitstopTimer = 0.055;
    world.shakeMagnitude = 11;
    world.waveBannerText = null;
    world.waveBannerTimer = 0;
    spawnExplosionParticles(world, e.x, e.y, '#FDE047', 42);
    spawnBlastRing(world, e.x, e.y, 92, '#F5B041', true);
    soundEngine.playTreasureJackpot();

    if (world.treasureTracker) {
      world.treasureTracker.status = 'defeated';
    }

    // Credit immediate Brass Scrip purse & spawn the cracked Baron barge dock (opens Bazaar after wave clear)
    ctx.onBaronDefeated?.(e.x, e.y, e.level);

    // 1 guaranteed Brass+ spoil crate alongside the Scrip purse & 6-slot Bazaar (weapons strictly capped at e.level)
    const bias = world.activeStage?.dropBias ?? 'boss';
    const firstKind = pickDropCategoryForBias(
      bias,
      world.dropsSinceWeapon,
      world.stageWeaponsSpawned
    );
    const firstLevel = rollFinaleDropLevel(e, world, true, firstKind);
    ctx.spawnPhysicalLoot(e.x + 28, e.y + 18, firstKind, firstLevel, 'boss', 'brass', 0.45);

    if (Math.random() < Math.min(0.95, BOSS_RELIC_DROP_CHANCE * 1.6)) {
      ctx.spawnPhysicalLoot(e.x, e.y + 42, 'relic', e.level, 'boss');
    }

    world.waveClearGraceSec = Math.max(world.waveClearGraceSec, 3.8);
    return true;
  },

  drawUnderlay(ctx, e, totalTime) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const pulse = 0.24 + Math.sin(totalTime * 6) * 0.08;
    const glow = ctx.createRadialGradient(0, 0, 14, 0, 0, e.radius + 30);
    glow.addColorStop(0, `rgba(253, 224, 71, ${pulse + 0.14})`);
    glow.addColorStop(0.6, `rgba(245, 176, 65, ${pulse * 0.6})`);
    glow.addColorStop(1, 'rgba(245, 176, 65, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 30, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(totalTime * 1.1);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawW = 118;
    const drawH = drawW * aspect;
    const spawnS = computeSpawnScale(e);
    const hit = computeHitJolt(e);
    const bobY = Math.sin(totalTime * 4.6 + e.id) * 3.5;
    const panicTilt = e.hitFlash > 0 ? Math.sin(totalTime * 45) * 0.1 : 0;
    const rot = -(e.treasureDir ?? 1) * 0.1 + Math.sin(totalTime * 4.2) * 0.055 + panicTilt;

    ctx.rotate(rot);
    ctx.translate(hit.jitterX, bobY);
    ctx.scale(spawnS * hit.scaleX, spawnS * hit.scaleY);

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    const treasureFrame =
      e.hitFlash > 0 || e.hp < e.maxHp * 0.65 || (e.recoilTimer ?? 0) > 0
        ? 2
        : e.hp < e.maxHp || Math.abs(e.vx) > 45
          ? 1
          : 0;
    const treasureFlipX = treasureFrame === 1 && (e.treasureDir ?? 1) < 0;
    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      ox,
      oy,
      drawW,
      drawH,
      e.hitFlash,
      false,
      false,
      treasureFrame,
      treasureFlipX
    );

    // Spinning brass cargo propeller at nose
    drawSpinningPropBlur(ctx, 0, oy + drawH * 0.87, 17, totalTime, e.id, 54);

    // Twinkling 4-point gold bullion glints around saddlebags
    for (let k = 0; k < 3; k += 1) {
      const pulse = 0.5 + 0.5 * Math.sin(totalTime * 5.2 + k * 2.1);
      if (pulse < 0.35) continue;
      const gx = k === 0 ? -drawW * 0.28 : k === 1 ? drawW * 0.29 : 4;
      const gy = k === 2 ? -drawH * 0.22 : drawH * 0.05;
      const sz = 2.8 + pulse * 4.2;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.globalAlpha = Math.min(1, (pulse - 0.3) * 1.4);
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(0, -sz);
      ctx.lineTo(sz * 0.24, -sz * 0.24);
      ctx.lineTo(sz, 0);
      ctx.lineTo(sz * 0.24, sz * 0.24);
      ctx.lineTo(0, sz);
      ctx.lineTo(-sz * 0.24, sz * 0.24);
      ctx.lineTo(-sz, 0);
      ctx.lineTo(-sz * 0.24, -sz * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  },

  drawProceduralFallback(ctx, _e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#F3D299';
    ctx.beginPath();
    ctx.ellipse(2, 0, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  },
};
