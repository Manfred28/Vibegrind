import { soundEngine } from './audio';
import { pickDropCategoryForBias } from './campaign';
import { BOSS_RELIC_DROP_CHANCE } from './defenseCatalog';
import { getScaledEnemyAttack } from './defenseCompiler';
import {
  clearEnemyBulletsNear,
  ENEMY_BULLET_RADII,
  EnemyKind,
  EnemyUnit,
  EngineWorldState,
  MAX_WEB_SLOW_ZONES,
  SpawnEdge,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnExplosionParticles,
  spawnFloatingText,
  spawnParticle,
  WORLD_H,
  WORLD_W,
} from './engineState';
import {
  ENEMY_DROP_RATES,
  RarityRollSource,
  rollStageDropItemLevel,
} from './progression';
import type { EnemyBulletStyle, SpriteAtlas } from './sprites';
import type { Rarity } from './types';
import {
  computeHitJolt,
  computeRecoilKinematics,
  computeSpawnScale,
  drawBossPhaseDamageOverlay,
  drawFlickeringWisps,
  drawMuzzleFlash,
  drawSpiderLegs,
  drawSpinningPropBlur,
  drawWingbeatWhoosh,
} from './unitAnimations';

/**
 * Prevents multiple regular/elite mobs from launching sub-second telegraphs on the exact same frame.
 * Minibosses and Act Bosses bypass this stagger so boss fights remain crisp and reactive.
 */
function tryClaimMobTelegraphWindow(
  world: EngineWorldState,
  enemy: EnemyUnit,
  staggerSec = 0.36
): boolean {
  if (enemy.isMiniboss) return true;
  if (world.mobTelegraphStaggerTimer > 0) return false;
  let activeMobTelegraphs = 0;
  for (let i = 0; i < world.enemies.length; i += 1) {
    const other = world.enemies[i];
    if (other.id === enemy.id || other.hp <= 0 || other.isMiniboss) continue;
    if (
      other.dashState === 'telegraph' ||
      other.dashState === 'hook_telegraph'
    ) {
      activeMobTelegraphs += 1;
    }
  }
  if (activeMobTelegraphs >= 2) return false;
  world.mobTelegraphStaggerTimer = staggerSec;
  return true;
}

/**
 * Draws an enemy/boss sprite with a toned-down translucent white hit-flash overlay
 * instead of replacing the entire sprite with 100% solid white (especially gentle on Act Bosses).
 */
function drawUnitSpriteWithFlash(
  ctx: CanvasRenderingContext2D,
  sprite: SpriteAtlas['units'][EnemyKind],
  ox: number,
  oy: number,
  drawW: number,
  drawH: number,
  hitFlashSec: number,
  isBoss = false
): void {
  ctx.drawImage(sprite.canvas, ox, oy, drawW, drawH);
  if (hitFlashSec > 0) {
    const frac = Math.min(1, hitFlashSec / 0.09);
    const maxAlpha = isBoss ? 0.16 : 0.32;
    ctx.save();
    ctx.globalAlpha = frac * maxAlpha;
    ctx.drawImage(sprite.hitFlash, ox, oy, drawW, drawH);
    ctx.restore();
  }
}

/**
 * Computes a damped predictive lead angle toward Barnaby's flight velocity so
 * simply orbiting/circling a miniboss doesn't blank all aimed volleys.
 */
function computeLeadAngle(
  e: EnemyUnit,
  world: EngineWorldState,
  projectileSpeed: number,
  leadFactor = 0.65
): number {
  const p = world.player;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const dist = Math.hypot(dx, dy);
  const travelSec = Math.min(0.75, dist / Math.max(140, projectileSpeed));
  const predX = Math.max(24, Math.min(WORLD_W - 24, p.x + p.vx * travelSec * leadFactor));
  const predY = Math.max(24, Math.min(WORLD_H - 24, p.y + p.vy * travelSec * leadFactor));
  return Math.atan2(predY - e.y, predX - e.x);
}

/** Smoothly steers an angle toward a target angle at up to maxDeltaRad radians. */
function steerAngleToward(current: number, target: number, maxDeltaRad: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxDeltaRad) return target;
  return current + Math.sign(diff) * maxDeltaRad;
}

export interface EnemySpawnContext {
  world: EngineWorldState;
  edge: SpawnEdge;
  forcedPos?: { x: number; y: number };
}

export interface EnemySpawnInit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  treasureDir?: 1 | -1;
  treasureBaseY?: number;
}

export interface EnemyBehaviorContext {
  world: EngineWorldState;
  spawnEnemy: (
    kind: EnemyKind,
    isElite?: boolean,
    edge?: SpawnEdge,
    forcedPos?: { x: number; y: number },
    isMiniboss?: boolean,
    minibossName?: string
  ) => void;
  spawnPhysicalLoot: (
    x: number,
    y: number,
    kind: 'weapon' | 'module' | 'cube' | 'relic',
    itemLevel: number,
    source: RarityRollSource,
    minRarity?: Rarity,
    luckBoost?: number
  ) => void;
  onBaronDefeated?: (x: number, y: number, level: number) => void;
}

export interface EnemyArchetypeHandler {
  kind: EnemyKind;
  isBoss: boolean;
  usesFixedDropChance: boolean;
  dealsBodyCollisionDamage: boolean;
  getRadius: (isElite: boolean, isMiniboss?: boolean) => number;
  getScoreValue: (isElite: boolean, isMiniboss?: boolean) => number;
  getBaseDropChance: (isElite: boolean, isMiniboss?: boolean) => number;
  getInitialFireCooldown: () => number;
  initSpawn: (ctx: EnemySpawnContext) => EnemySpawnInit;
  update: (
    e: EnemyUnit,
    ctx: EnemyBehaviorContext,
    dt: number,
    angleToPlayer: number,
    isFlanker: boolean,
    canFire: boolean
  ) => 'keep' | 'remove';
  onDeath?: (e: EnemyUnit, ctx: EnemyBehaviorContext) => boolean;
  drawUnderlay?: (
    ctx: CanvasRenderingContext2D,
    e: EnemyUnit,
    totalTime: number,
    projectileOutlines: boolean
  ) => void;
  drawSprite: (
    ctx: CanvasRenderingContext2D,
    e: EnemyUnit,
    sprite: SpriteAtlas['units'][EnemyKind],
    flash: boolean,
    totalTime: number
  ) => void;
  drawProceduralFallback: (
    ctx: CanvasRenderingContext2D,
    e: EnemyUnit,
    flash: boolean
  ) => void;
}

function initStandardEdgeSpawn(
  edge: SpawnEdge,
  forcedPos: { x: number; y: number } | undefined,
  topTargetY: number
): EnemySpawnInit {
  let x = 150 + Math.random() * (WORLD_W - 300);
  let y = -44;
  let targetX = x;
  let targetY = topTargetY;

  if (edge !== 'top') {
    if (forcedPos) {
      x = forcedPos.x;
      y = forcedPos.y;
    } else if (edge === 'left') {
      x = -38;
      y = 110 + Math.random() * (WORLD_H - 240);
    } else if (edge === 'right') {
      x = WORLD_W + 38;
      y = 110 + Math.random() * (WORLD_H - 240);
    } else {
      x = 130 + Math.random() * (WORLD_W - 260);
      y = WORLD_H + 38;
    }
    targetX = Math.max(130, Math.min(WORLD_W - 130, x + (WORLD_W * 0.5 - x) * 0.45));
    targetY =
      edge === 'bottom'
        ? 240 + Math.random() * 170
        : Math.max(95, Math.min(WORLD_H - 180, y + (Math.random() - 0.5) * 80));
  }

  return { x, y, vx: 0, vy: 60, targetX, targetY };
}

function rollFinaleDropLevel(
  e: EnemyUnit,
  world: EngineWorldState,
  isActBoss: boolean,
  kind: 'weapon' | 'module' | 'cube' | 'relic'
): number {
  // STRICT RULE: Weapons NEVER drop above monster level (extra slots trivialize content).
  // Modules and Power Cubes roll with intra-Act variance (+5..+9 next-Act chase on Act Bosses).
  if (world.activeStage) {
    return rollStageDropItemLevel(
      world.activeStage.actNumber,
      world.activeStage.stageIndex,
      e.level,
      kind,
      'boss',
      isActBoss
    );
  }
  if (kind === 'weapon' || kind === 'relic') {
    return e.level;
  }
  const chaseChance = isActBoss ? 0.45 : 0.25;
  if (Math.random() >= chaseChance) return e.level;
  if (isActBoss) {
    return e.level + 5 + Math.floor(Math.random() * 5);
  }
  return e.level + 1;
}

function spawnCanonicalBossSpoils(
  e: EnemyUnit,
  ctx: EnemyBehaviorContext,
  primaryOffset: { dx: number; dy: number },
  bonusOffset: { dx: number; dy: number },
  relicOffset: { dx: number; dy: number },
  isActBoss = true
): void {
  const bias = ctx.world.activeStage?.dropBias ?? 'boss';
  const primaryKind = pickDropCategoryForBias(
    bias,
    ctx.world.dropsSinceWeapon,
    ctx.world.stageWeaponsSpawned
  );
  const primaryLevel = rollFinaleDropLevel(e, ctx.world, isActBoss, primaryKind);

  ctx.spawnPhysicalLoot(
    e.x + primaryOffset.dx,
    e.y + primaryOffset.dy,
    primaryKind,
    primaryLevel,
    isActBoss ? 'boss' : 'elite',
    'brass',
    isActBoss ? 0.25 : 0.3
  );

  // Minibosses drop 1 guaranteed spoil; Act Bosses have a modest 25% bonus spoil chance
  const bonusChance = isActBoss ? ENEMY_DROP_RATES.boss_bonus : 0;
  if (bonusChance > 0 && Math.random() < bonusChance) {
    const altKinds = (['weapon', 'module', 'cube'] as const).filter(
      (k) => k !== primaryKind && (k !== 'weapon' || ctx.world.stageWeaponsSpawned === 0)
    );
    const bonusKind = altKinds[Math.floor(Math.random() * altKinds.length)];
    const bonusLevel = rollFinaleDropLevel(e, ctx.world, isActBoss, bonusKind);
    ctx.spawnPhysicalLoot(
      e.x + bonusOffset.dx,
      e.y + bonusOffset.dy,
      bonusKind,
      bonusLevel,
      'boss_bonus'
    );
  }

  if (isActBoss && Math.random() < BOSS_RELIC_DROP_CHANCE) {
    ctx.spawnPhysicalLoot(
      e.x + relicOffset.dx,
      e.y + relicOffset.dy,
      'relic',
      e.level,
      'boss'
    );
  }
}

function handleMinibossDeathIfApplicable(
  e: EnemyUnit,
  ctx: EnemyBehaviorContext
): boolean {
  if (!e.isMiniboss) return false;
  const world = ctx.world;
  world.hitstopTimer = 0.055;
  world.shakeMagnitude = 11;
  world.bossesDefeated += 1;
  clearEnemyBulletsNear(world, WORLD_W * 0.5, WORLD_H * 0.5, 2000);
  spawnBlastRing(world, e.x, e.y, 92, '#F5B041', true);
  spawnFloatingText(
    world,
    e.x,
    e.y - 24,
    `${(e.minibossName ?? 'MINIBOSS').toUpperCase()} DOWN!`,
    '#34D399',
    1.35
  );

  spawnCanonicalBossSpoils(
    e,
    ctx,
    { dx: -24, dy: 12 },
    { dx: 30, dy: 18 },
    { dx: 0, dy: 44 },
    false
  );

  // Give player a crisp 6.5s physical scoop window before stage clear banks spoils
  world.bossLootWindowSec = 6.5;
  world.victoryEmittedForBoss = false;
  world.waveBannerText = 'Target Eliminated — Scoop Stage Spoils!';
  world.waveBannerTimer = 3.6;
  return true;
}

// ==================== ACT 1: SKY ARMADA ====================

const tabbyScoutHandler: EnemyArchetypeHandler = {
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

const calicoBomberHandler: EnemyArchetypeHandler = {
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

const siameseSniperHandler: EnemyArchetypeHandler = {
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

// ==================== ACT 2: CAVERN SPIDERCATS ====================

/**
 * Skitter-Cat: Melee dash-and-dodge hunter!
 * Approaches mid-range -> glowing 0.55s dash telegraph -> rapid melee lunge ->
 * nimble perpendicular evasive dodge step before resetting.
 * Miniboss (Brood-Skitter Matron) chains 2 consecutive lunges and trails venom droplets!
 */
const spiderSkitterHandler: EnemyArchetypeHandler = {
  kind: 'spider_skitter',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 34 : isElite ? 25 : 20),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1300 : isElite ? 380 : 140),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.spider_skitter,
  getInitialFireCooldown: () => 1.0 + Math.random() * 0.7,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 130 + Math.random() * 140),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    const p = ctx.world.player;
    if (!e.dashState) {
      e.dashState = 'approach';
      e.dashTimer = 1.05 + Math.random() * 0.55;
      e.dashChainLeft = 0;
    }

    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;

    if (e.dashState === 'approach') {
      // Skitter toward striking range (~230px) with slight lateral zig-zag
      const perpX = -dy / dist;
      const perpY = dx / dist;
      const zig = Math.sin(e.stateTimer * 5.2 + e.id) * 65 * e.orbitDir;
      const chaseSpeed = e.isMiniboss ? 195 : 165;
      const desiredVx = (dx / dist) * chaseSpeed + perpX * zig;
      const desiredVy = (dy / dist) * chaseSpeed + perpY * zig;
      e.vx += (desiredVx - e.vx) * Math.min(1, 5.5 * dt);
      e.vy += (desiredVy - e.vy) * Math.min(1, 5.5 * dt);
      e.angle = angleToPlayer;
      e.dashTimer = (e.dashTimer ?? 1) - dt;

      if (canFire && e.y > 40 && e.x > 40 && e.x < WORLD_W - 40 && (e.dashTimer <= 0 || dist < 340)) {
        if (!tryClaimMobTelegraphWindow(ctx.world, e, 0.36)) {
          e.dashTimer = 0.28 + Math.random() * 0.22;
        } else {
          e.dashState = 'telegraph';
          e.dashTimer = e.isMiniboss ? 0.42 : 0.46;
          e.telegraphTimer = e.dashTimer;
          e.telegraphAngle = angleToPlayer;
          e.dashChainLeft = e.isMiniboss ? 1 : 0;
          e.vx *= 0.25;
          e.vy *= 0.25;
        }
      }
    } else if (e.dashState === 'telegraph') {
      e.vx *= 0.84;
      e.vy *= 0.84;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.telegraphTimer = Math.max(0, e.dashTimer);
      // Track player slightly during first half of telegraph, then lock lane cleanly
      if (e.dashTimer > 0.21) {
        e.telegraphAngle = angleToPlayer;
      }
      e.angle = e.telegraphAngle;

      if (e.dashTimer <= 0) {
        e.dashState = 'lunge';
        e.dashTimer = e.isMiniboss ? 0.68 : 0.64;
        const lungeSpeed = e.isMiniboss ? 595 : e.isElite ? 545 : 505;
        e.dashVx = Math.cos(e.telegraphAngle) * lungeSpeed;
        e.dashVy = Math.sin(e.telegraphAngle) * lungeSpeed;
        e.vx = e.dashVx;
        e.vy = e.dashVy;
        e.fireCooldown = 0.14;
        spawnExplosionParticles(ctx.world, e.x, e.y, '#C084FC', 8);
      }
    } else if (e.dashState === 'lunge') {
      e.vx = e.dashVx ?? 0;
      e.vy = e.dashVy ?? 0;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.angle = e.telegraphAngle;

      // Miniboss & Elites shed venomous droplets along the lunge trail
      if (e.isMiniboss || e.isElite) {
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0) {
          e.fireCooldown = e.isMiniboss ? 0.13 : 0.22;
          const atk = getScaledEnemyAttack('spider_venom', e.level, e.isElite || Boolean(e.isMiniboss));
          const backAngle = e.telegraphAngle + Math.PI + (Math.random() - 0.5) * 0.7;
          spawnEnemyBullet(
            ctx.world,
            e.x,
            e.y,
            backAngle,
            105,
            ENEMY_BULLET_RADII.venom_orb,
            'venom_orb',
            atk,
            3.2
          );
        }
      }

      if (e.dashTimer <= 0) {
        if ((e.dashChainLeft ?? 0) > 0) {
          // Brood-Skitter Matron chains a second quick telegraph + lunge!
          e.dashChainLeft = (e.dashChainLeft ?? 1) - 1;
          e.dashState = 'telegraph';
          e.dashTimer = 0.3;
          e.telegraphTimer = 0.3;
          e.telegraphAngle = angleToPlayer;
          e.vx *= 0.2;
          e.vy *= 0.2;
        } else {
          // Execute a crisp evasive sidestep/back-hop dodge perpendicular to Barnaby's aim!
          if (e.isMiniboss) {
            const atk = getScaledEnemyAttack('spider_venom', e.level, true);
            for (let s = 0; s < 5; s += 1) {
              const a = angleToPlayer + (s / 5) * Math.PI * 2;
              spawnEnemyBullet(
                ctx.world,
                e.x,
                e.y,
                a,
                165,
                ENEMY_BULLET_RADII.venom_orb,
                'venom_orb',
                atk,
                3.6
              );
            }
          }
          e.dashState = 'dodge';
          e.dashTimer = 0.44;
          const dodgeSide = Math.random() < 0.5 ? 1 : -1;
          const perpAngle = angleToPlayer + dodgeSide * (Math.PI * 0.58);
          const dodgeSpd = e.isMiniboss ? 310 : 285;
          e.dashVx = Math.cos(perpAngle) * dodgeSpd;
          e.dashVy = Math.sin(perpAngle) * dodgeSpd;
          e.orbitDir = dodgeSide;
          spawnParticle(ctx.world, e.x, e.y, -e.dashVx * 0.2, -e.dashVy * 0.2, 4.5, 0.26, '#E879F9', 0.9);
        }
      }
    } else {
      // 'dodge' evasive sidestep decays smoothly before resuming approach
      e.vx = (e.dashVx ?? 0) * Math.max(0.2, (e.dashTimer ?? 0) / 0.44);
      e.vy = (e.dashVy ?? 0) * Math.max(0.2, (e.dashTimer ?? 0) / 0.44);
      e.angle = angleToPlayer;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      if (e.dashTimer <= 0) {
        e.dashState = 'approach';
        e.dashTimer = e.isMiniboss ? 0.78 : 1.25 + Math.random() * 0.55;
      }
    }

    e.x = isFlanker && e.stateTimer <= 0.65
      ? e.x + e.vx * dt
      : Math.max(36, Math.min(WORLD_W - 36, e.x + e.vx * dt));
    e.y = isFlanker && e.stateTimer <= 0.65
      ? e.y + e.vy * dt
      : Math.max(36, Math.min(WORLD_H - 42, e.y + e.vy * dt));

    return 'keep';
  },

  onDeath(e, ctx) {
    return handleMinibossDeathIfApplicable(e, ctx);
  },

  drawUnderlay(ctx, e, totalTime) {
    if (e.dashState !== 'telegraph' || e.telegraphTimer <= 0) return;
    const maxT = e.isMiniboss ? 0.42 : 0.46;
    const progress = 1 - Math.min(1, e.telegraphTimer / maxT);
    ctx.save();
    ctx.strokeStyle = `rgba(244, 63, 94, ${0.42 + progress * 0.5})`;
    ctx.lineWidth = e.isMiniboss ? 4 : 2.8;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(
      e.x + Math.cos(e.telegraphAngle) * 340,
      e.y + Math.sin(e.telegraphAngle) * 340
    );
    ctx.stroke();
    ctx.setLineDash([]);

    // Pulsing pounce halo
    const pulse = 1 + Math.sin(totalTime * 22) * 0.1;
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(e.x, e.y, (e.radius + 8) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawW = e.isMiniboss ? 124 : e.isElite ? 92 : 76;
    const drawH = drawW * aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 4.5);
    const hit = computeHitJolt(e);
    const isLunging = e.dashState === 'lunge';
    const isCrouching = e.dashState === 'telegraph';
    const skitterWobble = isLunging
      ? 0
      : isCrouching
        ? Math.sin(totalTime * 34 + e.id) * 0.05
        : Math.sin(totalTime * 16 + e.id) * 0.08;

    ctx.rotate(e.angle - Math.PI / 2 + skitterWobble);
    ctx.translate(hit.jitterX, rec.kickY + (isCrouching ? -4 : 0));
    const stretchX = isLunging ? 0.86 : isCrouching ? 1.14 : 1;
    const stretchY = isLunging ? 1.22 : isCrouching ? 0.86 : 1;
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * stretchX,
      spawnS * rec.scaleY * hit.scaleY * stretchY
    );

    // 4 pairs of articulated skittering chitinous spider legs beneath carapace
    drawSpiderLegs(ctx, e, totalTime, {
      pairs: 4,
      bodyRx: drawW * 0.24,
      legLen: drawW * 0.34,
      strokeHex: '#7E22CE',
      highlightHex: '#E879F9',
      speedMult: isLunging ? 1.6 : 1.15,
      lungeTuck: isLunging,
      telegraphCrouch: isCrouching,
    });

    // Crisp violet lunge speed-streaks streaming behind during dash
    if (isLunging) {
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.72)';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-drawW * 0.24, -drawH * 0.15);
      ctx.lineTo(-drawW * 0.24, -drawH * 0.68);
      ctx.moveTo(drawW * 0.24, -drawH * 0.15);
      ctx.lineTo(drawW * 0.24, -drawH * 0.68);
      ctx.stroke();
    }

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.2 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#581C87';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  },
};

/**
 * Crystal-Web Weaver: Mid-range cavern artillery spidercat knitting luminous silk-orb arcs.
 * NOTE: The generated spider_weaver sprite faces UP in raw pixels, so we rotate by `Math.PI`!
 */
const spiderWeaverHandler: EnemyArchetypeHandler = {
  kind: 'spider_weaver',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 40 : isElite ? 30 : 25),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1450 : isElite ? 520 : 250),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.spider_weaver,
  getInitialFireCooldown: () => 1.3 + Math.random() * 0.85,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 112 + Math.random() * 105),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    const dy = e.targetY - e.y;
    e.vy = Math.abs(dy) > 4 ? Math.max(-72, Math.min(82, dy * 1.9)) : 0;
    const cruiseSpeed = e.isMiniboss ? 90 : 66;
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

    if (canFire && e.y > 34 && e.x > 30 && e.x < WORLD_W - 30 && e.y < WORLD_H - 30) {
      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0) {
        e.fireCooldown = e.isMiniboss
          ? Math.max(1.35, 1.85 - e.level * 0.05)
          : Math.max(1.9, 2.85 - ctx.world.wave * 0.08);
        const atk = getScaledEnemyAttack('spider_web', e.level, e.isElite || Boolean(e.isMiniboss));
        const spd = (e.isMiniboss ? 170 : 148) + e.level * 6;
        if (e.isMiniboss) {
          // Spore-Weaver Alpha: 8-way rotating crystal-silk ring + aimed center bolus
          e.spiralAngle += 0.35;
          for (let s = 0; s < 8; s += 1) {
            const a = e.spiralAngle + (s / 8) * Math.PI * 2;
            spawnEnemyBullet(
              ctx.world,
              e.x,
              e.y,
              a,
              spd,
              ENEMY_BULLET_RADII.silk_bolus,
              'silk_bolus',
              atk
            );
          }
          const lead = computeLeadAngle(e, ctx.world, spd + 45, 0.6);
          for (const off of [-0.14, 0, 0.14]) {
            spawnEnemyBullet(
              ctx.world,
              e.x,
              e.y,
              lead + off,
              spd + 45,
              ENEMY_BULLET_RADII.venom_orb,
              'venom_orb',
              atk
            );
          }
        } else {
          // 3-shot luminous crystal-web fan (5-shot for Elites)
          const count = e.isElite ? 5 : 3;
          const span = e.isElite ? 0.72 : 0.44;
          for (let k = 0; k < count; k += 1) {
            const off = (k / (count - 1) - 0.5) * span;
            spawnEnemyBullet(
              ctx.world,
              e.x,
              e.y + 10,
              angleToPlayer + off,
              spd,
              ENEMY_BULLET_RADII.silk_bolus,
              'silk_bolus',
              atk
            );
          }
        }

        // Sticky Silk Web Slow Zone: Weavers knit lingering cobweb patches near Barnaby's flight lane
        e.hookCycleCount = (e.hookCycleCount ?? 0) + 1;
        const shouldWeaveStickyZone =
          e.isMiniboss || e.isElite || e.hookCycleCount % 2 === 0;
        if (shouldWeaveStickyZone) {
          const p = ctx.world.player;
          const leadX = Math.max(
            90,
            Math.min(WORLD_W - 90, p.x + p.vx * 0.35 + (Math.random() - 0.5) * 34)
          );
          const leadY = Math.max(
            110,
            Math.min(WORLD_H - 90, p.y + p.vy * 0.35 + (Math.random() - 0.5) * 34)
          );
          if (ctx.world.webSlowZones.length >= MAX_WEB_SLOW_ZONES) {
            ctx.world.webSlowZones.shift();
          }
          ctx.world.webSlowZones.push({
            x: leadX,
            y: leadY,
            radius: e.isMiniboss ? 94 : e.isElite ? 82 : 74,
            age: 0,
            telegraphSec: 0.42,
            duration: e.isMiniboss ? 6.5 : 5.5,
            slowMult: 0.38,
            seed: Math.random() * Math.PI * 2,
          });
          spawnExplosionParticles(ctx.world, leadX, leadY, '#C084FC', 6);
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
    const drawW = e.isMiniboss ? 148 : e.isElite ? 112 : 94;
    const drawH = drawW * aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.5);
    const hit = computeHitJolt(e);
    const pulse = Math.sin(totalTime * 5.2 + e.id) * 0.045;
    // Raw spider_weaver art faces UP (-Y) -> rotate +Math.PI/2 from angle (180° flip vs south-facing sprites)
    ctx.rotate(e.angle + Math.PI / 2 + Math.sin(totalTime * 3.8 + e.id) * 0.04);
    ctx.translate(hit.jitterX, -rec.kickY);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + pulse),
      spawnS * rec.scaleY * hit.scaleY * (1 - pulse * 0.7)
    );

    // 3 pairs of articulated violet weaver legs (invertedForward = true because raw sprite faces UP)
    drawSpiderLegs(ctx, e, totalTime, {
      pairs: 3,
      bodyRx: drawW * 0.25,
      legLen: drawW * 0.34,
      strokeHex: '#6B21A8',
      highlightHex: '#F0ABFC',
      speedMult: 0.9,
      invertedForward: true,
    });

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    if (rec.flashFrac > 0.15) {
      ctx.save();
      ctx.translate(0, oy + drawH * 0.1);
      ctx.scale(1, -1);
      drawMuzzleFlash(ctx, 0, 0, rec.flashFrac, '#C084FC', e.isMiniboss ? 14 : 10);
      ctx.restore();
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#7E22CE';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
  },
};

/**
 * Gloom-Fang Ambusher: Agile cavern stalker with violet crystal laser lock & lance bolts.
 */
const spiderFangHandler: EnemyArchetypeHandler = {
  kind: 'spider_fang',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 34 : isElite ? 25 : 20),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1400 : isElite ? 470 : 220),
  getBaseDropChance: (isElite, isMiniboss) =>
    isMiniboss
      ? ENEMY_DROP_RATES.miniboss_primary
      : isElite
        ? ENEMY_DROP_RATES.elite
        : ENEMY_DROP_RATES.spider_fang,
  getInitialFireCooldown: () => 1.25 + Math.random() * 0.85,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 84 + Math.random() * 84),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    if (e.telegraphTimer > 0) {
      e.vx *= 0.85;
      e.vy *= 0.85;
    } else {
      const dx = e.targetX - e.x;
      const dy = e.targetY - e.y;
      const cap = e.isMiniboss ? 185 : 135;
      e.vx = Math.max(-cap, Math.min(cap, dx * 2.4));
      e.vy = Math.max(-cap, Math.min(cap, dy * 2.4));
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
      if (e.fireCooldown <= 0.5 && e.telegraphTimer === 0) {
        e.telegraphTimer = 0.5;
        e.telegraphAngle = angleToPlayer;
      }
      if (e.telegraphTimer > 0) {
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
        if (e.isMiniboss && e.telegraphTimer > 0.22) {
          e.telegraphAngle = computeLeadAngle(e, ctx.world, 475 + e.level * 12, 0.48);
        }
      }
      if (e.fireCooldown <= 0) {
        e.fireCooldown = e.isMiniboss
          ? Math.max(1.25, 1.65 - e.level * 0.05)
          : Math.max(2.05, 2.9 - ctx.world.wave * 0.07);
        const base = e.telegraphAngle;
        e.telegraphTimer = 0;
        const spd = 475 + e.level * 12;
        const atk = getScaledEnemyAttack('spider_fang', e.level, e.isElite || Boolean(e.isMiniboss));
        if (e.isMiniboss) {
          for (const off of [-0.24, -0.12, 0, 0.12, 0.24]) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base) * 22,
              e.y + Math.sin(base) * 22,
              base + off,
              off === 0 ? spd * 1.1 : spd,
              ENEMY_BULLET_RADII.crystal_fang,
              'crystal_fang',
              atk
            );
          }
        } else if (e.isElite) {
          for (const off of [-0.08, 0.08]) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base) * 20,
              e.y + Math.sin(base) * 20,
              base + off,
              spd,
              ENEMY_BULLET_RADII.crystal_fang,
              'crystal_fang',
              atk
            );
          }
        } else {
          spawnEnemyBullet(
            ctx.world,
            e.x + Math.cos(base) * 20,
            e.y + Math.sin(base) * 20,
            base,
            spd,
            ENEMY_BULLET_RADII.crystal_fang,
            'crystal_fang',
            atk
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
    ctx.save();
    ctx.strokeStyle = projectileOutlines
      ? `rgba(232, 121, 249, ${0.5 + (1 - e.telegraphTimer / 0.5) * 0.45})`
      : `rgba(192, 132, 252, ${0.38 + (1 - e.telegraphTimer / 0.5) * 0.55})`;
    ctx.lineWidth = e.isMiniboss ? 2.6 : 2.0;
    ctx.setLineDash([7, 5]);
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
    const drawH = e.isMiniboss ? 142 : e.isElite ? 110 : 92;
    const drawW = drawH / aspect;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 7);
    const hit = computeHitJolt(e);
    const aiming = e.telegraphTimer > 0;
    const crouch = aiming ? Math.min(1, 1 - e.telegraphTimer / 0.85) : 0;

    ctx.rotate(e.angle - Math.PI / 2 + (aiming ? 0 : Math.sin(totalTime * 6 + e.id) * 0.035));
    ctx.translate(hit.jitterX, rec.kickY - crouch * 4);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + crouch * 0.11),
      spawnS * rec.scaleY * hit.scaleY * (1 - crouch * 0.12)
    );

    // 3 pairs of stalking venom-fang legs crouching low while charging
    drawSpiderLegs(ctx, e, totalTime, {
      pairs: 3,
      bodyRx: drawW * 0.24,
      legLen: drawW * 0.34,
      strokeHex: '#581C87',
      highlightHex: '#E879F9',
      speedMult: 0.95,
      telegraphCrouch: aiming,
    });

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    // Glowing violet venom mandible flare during telegraph charge
    if (aiming) {
      const r = 4.5 + crouch * 5.5;
      ctx.fillStyle = 'rgba(232, 121, 249, 0.85)';
      ctx.beginPath();
      ctx.arc(-5, oy + drawH * 0.84, r * 0.65, 0, Math.PI * 2);
      ctx.arc(5, oy + drawH * 0.84, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, oy + drawH * 0.86, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.9, rec.flashFrac, '#E879F9', e.isMiniboss ? 15 : 11);
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isMiniboss ? 1.45 : e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);
    ctx.fillStyle = flash ? '#FFFFFF' : '#A21CAF';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-10, -16);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-10, 16);
    ctx.closePath();
    ctx.fill();
  },
};

// ==================== TREASURE CAT ====================

export const TREASURE_CAT_SPEED = 56;

const treasureCatHandler: EnemyArchetypeHandler = {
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
    const treasureBaseY = 152 + Math.random() * 76;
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
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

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

// ==================== ACT 1 BOSS: BARON VON WHISKERS ====================

const BOSS_ESCORT_RESPAWN_SEC = 14.0;

const bossZeppelinHandler: EnemyArchetypeHandler = {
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
      const activeEscorts = world.enemies.filter((u) => u.id !== e.id && !ENEMY_ARCHETYPES[u.kind].isBoss).length;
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

// ==================== ACT 2 BOSS: ARACHNE VON SILK ====================

const bossArachneHandler: EnemyArchetypeHandler = {
  kind: 'boss_arachne',
  isBoss: true,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: () => 68,
  getScoreValue: () => 3400,
  getBaseDropChance: () => ENEMY_DROP_RATES.boss_primary,
  getInitialFireCooldown: () => 1.5,

  initSpawn() {
    return {
      x: WORLD_W * 0.5,
      y: -96,
      vx: 0,
      vy: 64,
      targetX: WORLD_W * 0.5,
      targetY: 150,
    };
  },

  update(e, ctx, dt) {
    const world = ctx.world;
    const hpRatio = e.hp / e.maxHp;
    const nextPhase: 1 | 2 | 3 = hpRatio <= 0.34 ? 3 : hpRatio <= 0.67 ? 2 : 1;

    if (nextPhase !== e.phase) {
      e.phase = nextPhase;
      soundEngine.playBossHorn();
      world.shakeMagnitude = 10;
      spawnFloatingText(world, e.x, e.y + 72, `Brood Phase ${e.phase}!`, '#C084FC', 1.3);
      clearEnemyBulletsNear(world, world.player.x, world.player.y, 185);
      if (e.phase === 2) {
        ctx.spawnEnemy('spider_skitter', false, 'left');
        ctx.spawnEnemy('spider_skitter', false, 'right');
        e.escortRespawnTimer = BOSS_ESCORT_RESPAWN_SEC;
      }
    }

    // Timer-based Skitter-Cat hatchling respawns once previous hatchlings are cleared
    if (e.phase >= 2) {
      const activeBrood = world.enemies.filter((u) => u.id !== e.id && !ENEMY_ARCHETYPES[u.kind].isBoss).length;
      if (activeBrood === 0) {
        e.escortRespawnTimer = (e.escortRespawnTimer ?? BOSS_ESCORT_RESPAWN_SEC) - dt;
        if (e.escortRespawnTimer <= 0) {
          ctx.spawnEnemy('spider_skitter', false, 'left');
          ctx.spawnEnemy('spider_skitter', false, 'right');
          e.escortRespawnTimer = BOSS_ESCORT_RESPAWN_SEC;
          spawnFloatingText(world, e.x, e.y + 64, 'HATCHLINGS EMERGING!', '#E879F9', 1.1);
        }
      } else {
        e.escortRespawnTimer = BOSS_ESCORT_RESPAWN_SEC;
      }
    }

    // Figure-eight cavern loom glide across the upper cavern vault
    const desiredX = WORLD_W * 0.5 + Math.sin(e.stateTimer * 0.64) * 330;
    const desiredY = 152 + Math.sin(e.stateTimer * 1.28) * 32;
    const prevX = e.x;
    const prevY = e.y;
    e.x += (desiredX - e.x) * Math.min(1, 2.2 * dt);
    e.y += (desiredY - e.y) * Math.min(1, 2.2 * dt);
    e.vx = (e.x - prevX) / Math.max(0.001, dt);
    e.vy = (e.y - prevY) / Math.max(0.001, dt);
    e.angle = Math.PI / 2 + Math.cos(e.stateTimer * 0.64) * 0.1;

    if (e.y < 60) return 'keep';

    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0) {
      const spreadAtk = getScaledEnemyAttack('spider_web', e.level);
      const heavyAtk = getScaledEnemyAttack('arachne_heavy', e.level);
      const prowX = e.x;
      const prowY = e.y + 38;
      const aimed = Math.atan2(world.player.y - prowY, world.player.x - prowX);

      if (e.phase === 1) {
        // Sweeping crystal-web curtain alternating with 3-fang amethyst lance volley
        e.fireCooldown = 0.84;
        e.spiralAngle += 1;
        if (Math.floor(e.spiralAngle) % 2 === 0) {
          const count = 7;
          for (let k = 0; k < count; k += 1) {
            const off = (k / (count - 1) - 0.5) * 1.25;
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              185,
              ENEMY_BULLET_RADII.silk_bolus,
              'silk_bolus',
              spreadAtk
            );
          }
        } else {
          for (const off of [-0.18, 0, 0.18]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              285,
              ENEMY_BULLET_RADII.crystal_fang,
              'crystal_fang',
              heavyAtk
            );
          }
        }
      } else if (e.phase === 2) {
        // Rotating 8-spoke silk loom ring + lead-aimed crystal fangs
        e.fireCooldown = 0.72;
        e.spiralAngle += 0.3;
        for (let s = 0; s < 8; s += 1) {
          const a = e.spiralAngle + (s / 8) * Math.PI * 2;
          spawnEnemyBullet(
            world,
            e.x,
            e.y + 10,
            a,
            174,
            ENEMY_BULLET_RADII.silk_bolus,
            'silk_bolus',
            spreadAtk
          );
        }
        const leadDist = Math.hypot(world.player.x - prowX, world.player.y - prowY);
        const leadTime = Math.min(0.6, leadDist / 300);
        const leadAim = Math.atan2(
          world.player.y + world.player.vy * leadTime * 0.55 - prowY,
          world.player.x + world.player.vx * leadTime * 0.55 - prowX
        );
        spawnEnemyBullet(
          world,
          prowX,
          prowY,
          aimed,
          295,
          ENEMY_BULLET_RADII.crystal_fang,
          'crystal_fang',
          heavyAtk
        );
        spawnEnemyBullet(
          world,
          prowX,
          prowY,
          leadAim,
          255,
          ENEMY_BULLET_RADII.venom_orb,
          'venom_orb',
          heavyAtk
        );
      } else {
        // Phase 3: Double-helix web spiral + relentless venom/crystal prow bursts
        e.fireCooldown = 0.62;
        e.spiralAngle += 0.36;
        const spokes = 10;
        for (let s = 0; s < spokes; s += 1) {
          const a =
            (s % 2 === 0 ? e.spiralAngle : -e.spiralAngle) + (s / spokes) * Math.PI * 2;
          const isFang = s % 2 === 0;
          const style: EnemyBulletStyle = isFang ? 'crystal_fang' : 'silk_bolus';
          spawnEnemyBullet(
            world,
            e.x,
            e.y + 12,
            a,
            isFang ? 245 : 178,
            ENEMY_BULLET_RADII[style],
            style,
            isFang ? heavyAtk : spreadAtk
          );
        }
        for (const off of [-0.15, 0, 0.15]) {
          spawnEnemyBullet(
            world,
            prowX,
            prowY,
            aimed + off,
            285,
            ENEMY_BULLET_RADII.venom_orb,
            'venom_orb',
            heavyAtk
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
    spawnExplosionParticles(world, e.x, e.y, '#C084FC', 46);
    spawnBlastRing(world, e.x, e.y, 130, '#E879F9', true);
    spawnFloatingText(world, e.x, e.y - 24, 'MATRIARCH VANQUISHED!', '#34D399', 1.45);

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
    world.waveBannerText = 'Web-Loom Vault Cleared — Collect Spoils!';
    world.waveBannerTimer = 4.0;
    return true;
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.5);
    const hit = computeHitJolt(e);
    const breath = Math.sin(totalTime * (3.4 + (e.phase - 1) * 1.4)) * 0.032;
    const shudder =
      (e.phaseShiftTimer ?? 0) > 0 ? Math.sin(totalTime * 55) * 4.5 : 0;

    ctx.rotate(e.angle - Math.PI / 2 + Math.sin(totalTime * 2.4) * 0.03);
    ctx.translate(hit.jitterX + shudder, rec.kickY);
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + breath),
      spawnS * rec.scaleY * hit.scaleY * (1 - breath * 0.65)
    );

    const drawW = 248;
    const drawH = drawW * aspect;
    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;

    if (e.phase >= 2) {
      const pulse = 0.24 + Math.sin(totalTime * (e.phase === 3 ? 11 : 6)) * 0.1;
      const glowGrad = ctx.createRadialGradient(0, 4, 24, 0, 4, 134);
      glowGrad.addColorStop(
        0,
        e.phase === 3 ? `rgba(232, 121, 249, ${pulse})` : `rgba(168, 85, 247, ${pulse})`
      );
      glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, 4, 134, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4 pairs of colossal articulated broodmother spider legs beneath thorax
    drawSpiderLegs(ctx, e, totalTime, {
      pairs: 4,
      bodyRx: 46,
      legLen: 68,
      strokeHex: '#581C87',
      highlightHex: e.phase === 3 ? '#F5D0FE' : '#E879F9',
      speedMult: 0.85 + (e.phase - 1) * 0.35,
    });

    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, true);

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.86, rec.flashFrac, '#E879F9', 16);
    }

    drawBossPhaseDamageOverlay(ctx, e, drawW, drawH, totalTime, 'cavern');
  },

  drawProceduralFallback(ctx, _e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#581C87';
    ctx.strokeStyle = '#E879F9';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 64, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },
};

// ==================== ACT 3: MOLTEN CORE FLAME-CATS ====================

/**
 * Cinder-Drake Lynx: Winged cat-dragon prowler that sweeps horizontally across upper-mid lanes
 * and exhales a roaring sweeping jet / wall of fire! Miniboss (Cinder-Drake Alpha) glides wide
 * across the cavern exhaling a blazing fire-wall curtain with weaveable gaps.
 */
const magmaLynxHandler: EnemyArchetypeHandler = {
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
const magmaTortieHandler: EnemyArchetypeHandler = {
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
const magmaCaracalHandler: EnemyArchetypeHandler = {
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

const bossIgnisHandler: EnemyArchetypeHandler = {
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
      const activeEscorts = world.enemies.filter(
        (u) => u.id !== e.id && !ENEMY_ARCHETYPES[u.kind].isBoss
      ).length;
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

// ==================== ACT 4: THE ASHEN SANCTUM (BRIMSTONE DEMON-CATS) ====================

/**
 * Brimstone Shrieker-Imp: Winged gothic demon-cat ambush fiend that tears open a telegraphed
 * crimson shadow-rift, blinks across the flank (never telefragging: strictly >= 135px from Barnaby),
 * detonates an X-shaped hell-ember cross at departure, and snaps an ember burst on arrival.
 * Miniboss (Rakan-hiss the Cursed) chains 2 rapid shadow-blinks AND emits retaliatory spark-bolts!
 */
const hellImpHandler: EnemyArchetypeHandler = {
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
        e.dashState === 'telegraph' ? '#FCA5A5' : '#DC2626'
      );
    }

    const pickSafeBlinkDestination = () => {
      const side = Math.random() < 0.5 ? 1 : -1;
      const flankAngle = Math.atan2(e.y - p.y, e.x - p.x) + side * (0.95 + Math.random() * 0.65);
      const desiredDist = e.isMiniboss ? 215 + Math.random() * 65 : 225 + Math.random() * 80;
      let tx = Math.max(66, Math.min(WORLD_W - 66, p.x + Math.cos(flankAngle) * desiredDist));
      let ty = Math.max(66, Math.min(WORLD_H - 96, p.y + Math.sin(flankAngle) * desiredDist));
      // Hard safety guarantee: never blink within 140px of Barnaby (zero telefrags)
      const dToPlayer = Math.hypot(tx - p.x, ty - p.y) || 1;
      if (dToPlayer < 145) {
        const pushAngle = Math.atan2(ty - p.y, tx - p.x);
        tx = Math.max(66, Math.min(WORLD_W - 66, p.x + Math.cos(pushAngle) * 165));
        ty = Math.max(66, Math.min(WORLD_H - 96, p.y + Math.sin(pushAngle) * 165));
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
          e.dashTimer = e.isMiniboss ? 0.38 : 0.44;
          e.telegraphTimer = e.dashTimer;
          e.dashChainLeft = e.isMiniboss ? 1 : 0;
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

        // 1) Departure Rift X-Cross Hell-Ember eruption!
        const crossSpokes = e.isMiniboss ? 6 : 4;
        const crossStart = Math.PI * 0.25;
        for (let k = 0; k < crossSpokes; k += 1) {
          const a = crossStart + (k / crossSpokes) * Math.PI * 2;
          spawnEnemyBullet(
            ctx.world,
            oldX,
            oldY,
            a,
            e.isMiniboss ? 225 : 205,
            ENEMY_BULLET_RADII.hell_ember,
            'hell_ember',
            atk,
            3.6
          );
        }
        spawnBlastRing(ctx.world, oldX, oldY, e.isMiniboss ? 54 : 40, '#DC2626', false);
        spawnExplosionParticles(ctx.world, oldX, oldY, '#DC2626', 10);

        // 2) Execute Shadow-Blink to safe destination sigil
        let destX = e.blinkTargetX ?? e.x;
        let destY = e.blinkTargetY ?? e.y;
        const arrivalDist = Math.hypot(destX - p.x, destY - p.y) || 1;
        if (arrivalDist < 135) {
          const away = Math.atan2(destY - p.y, destX - p.x);
          destX = Math.max(60, Math.min(WORLD_W - 60, p.x + Math.cos(away) * 145));
          destY = Math.max(60, Math.min(WORLD_H - 86, p.y + Math.sin(away) * 145));
        }
        e.x = destX;
        e.y = destY;
        spawnBlastRing(ctx.world, e.x, e.y, e.isMiniboss ? 48 : 34, '#FCA5A5', false);
        spawnExplosionParticles(ctx.world, e.x, e.y, '#FCA5A5', 10);

        // 3) Arrival Crimson Ember Snap aimed at Barnaby
        const arrivalAim = Math.atan2(p.y - e.y, p.x - e.x);
        const offsets = e.isMiniboss
          ? [-0.32, -0.16, 0, 0.16, 0.32]
          : e.isElite
            ? [-0.2, 0, 0.2]
            : [-0.15, 0, 0.15];
        for (const off of offsets) {
          spawnEnemyBullet(
            ctx.world,
            e.x,
            e.y,
            arrivalAim + off,
            e.isMiniboss ? 260 : 238,
            ENEMY_BULLET_RADII.hell_ember,
            'hell_ember',
            atk,
            3.8
          );
        }

        if ((e.dashChainLeft ?? 0) > 0) {
          e.dashChainLeft = (e.dashChainLeft ?? 1) - 1;
          e.dashState = 'telegraph';
          e.dashTimer = 0.34;
          e.telegraphTimer = 0.34;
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
          const dodgeSpd = e.isMiniboss ? 310 : 240;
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
        e.dashTimer = e.isMiniboss ? 0.72 : 1.25 + Math.random() * 0.55;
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
    // Ambient glowing scarlet devil-aura beneath Shrieker-Imp
    const auraPulse = 1 + Math.sin(totalTime * 11 + e.id) * 0.1;
    const auraR = (e.radius + 9) * auraPulse;
    const auraGrad = ctx.createRadialGradient(e.x, e.y, 4, e.x, e.y, auraR);
    auraGrad.addColorStop(0, 'rgba(220, 38, 38, 0.34)');
    auraGrad.addColorStop(1, 'rgba(127, 29, 29, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(e.x, e.y, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Shadow-Blink Rift Tether + Pulsing Destination Sigil
    if (
      e.dashState === 'telegraph' &&
      e.telegraphTimer > 0 &&
      e.blinkTargetX !== undefined &&
      e.blinkTargetY !== undefined
    ) {
      const maxT = e.isMiniboss ? 0.38 : 0.44;
      const prog = 1 - Math.min(1, e.telegraphTimer / maxT);
      const tx = e.blinkTargetX;
      const ty = e.blinkTargetY;

      // Crackling crimson rift tether line
      ctx.strokeStyle = `rgba(248, 113, 113, ${0.42 + prog * 0.52})`;
      ctx.lineWidth = e.isMiniboss ? 3.0 : 2.2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      // Departure X-cross warning marks
      const xLen = 14 + prog * 14;
      ctx.strokeStyle = `rgba(252, 165, 165, ${0.48 + prog * 0.45})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(e.x - xLen, e.y - xLen);
      ctx.lineTo(e.x + xLen, e.y + xLen);
      ctx.moveTo(e.x + xLen, e.y - xLen);
      ctx.lineTo(e.x - xLen, e.y + xLen);
      ctx.stroke();

      // Destination shadow-rift sigil ring (contracts as blink nears)
      const sigilR = Math.max(12, (e.radius + 16) * (1.25 - prog * 0.45));
      ctx.fillStyle = `rgba(185, 28, 28, ${0.14 + prog * 0.24})`;
      ctx.beginPath();
      ctx.arc(tx, ty, sigilR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(254, 202, 202, ${0.58 + prog * 0.4})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(tx, ty, sigilR, 0, Math.PI * 2);
      ctx.stroke();

      // Inner diamond mark at destination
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
      drawWingbeatWhoosh(
        ctx,
        drawW * 0.46,
        -drawH * 0.04,
        beatSin,
        'rgba(239, 68, 68, 0.46)',
        2.1
      );
    }

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    // Bright crimson-ivory rift tear hairline during blink windup
    if (isBlinking) {
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(0, -drawH * 0.52);
      ctx.lineTo(0, drawH * 0.52);
      ctx.stroke();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.86, rec.flashFrac, '#EF4444', e.isMiniboss ? 13 : 9);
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
const hellGargoyleHandler: EnemyArchetypeHandler = {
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
    const canHook = Boolean(e.isMiniboss || e.isElite);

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

    // Initialize hook cadence on Elites & Miniboss ("AHHH... FRESH KIBBLE!")
    if (canHook && !e.dashState) {
      e.dashState = 'approach';
      e.dashTimer = e.isMiniboss ? 1.85 : 3.2;
      e.hookCycleCount = 0;
      if (e.isMiniboss) {
        spawnFloatingText(ctx.world, e.x, Math.max(85, e.y + 42), 'AHHH... FRESH KIBBLE!', '#FCA5A5', 1.32);
        soundEngine.playCleaverSlash();
      }
    }

    // Cathedral Chain-Hook telegraph -> launches tethered claw projectile that yanks Barnaby in!
    if (canHook && e.dashState === 'hook_telegraph') {
      e.vx *= 0.8;
      e.vy *= 0.8;
      e.dashTimer = (e.dashTimer ?? 0) - dt;
      e.telegraphTimer = Math.max(0, e.dashTimer);
      if ((e.dashTimer ?? 0) > 0.22) {
        e.telegraphAngle = angleToPlayer;
      }
      e.angle = e.telegraphAngle;
      if ((e.dashTimer ?? 0) <= 0) {
        e.dashState = 'hook_active';
        e.dashTimer = e.isMiniboss ? 1.75 : 1.45;
        const hookAtk = getScaledEnemyAttack('gargoyle_lance', e.level, true);
        const hookSpeed = e.isMiniboss ? 680 : 600;
        ctx.world.activeHooks.push({
          id: ctx.world.nextHookId++,
          ownerEnemyId: e.id,
          x: e.x + Math.cos(e.telegraphAngle) * 28,
          y: e.y + Math.sin(e.telegraphAngle) * 28,
          vx: Math.cos(e.telegraphAngle) * hookSpeed,
          vy: Math.sin(e.telegraphAngle) * hookSpeed,
          angle: e.telegraphAngle,
          speed: hookSpeed,
          maxRange: e.isMiniboss ? 560 : 420,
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
        if (distToPlayer < 235) {
          // Punish a successful hook reel-in with a crisp Bone-Lance cleaver swipe!
          const atk = getScaledEnemyAttack('gargoyle_lance', e.level, true);
          const sweepSpan = e.isMiniboss ? [-1, 0, 1] : [-0.75, 0.75];
          for (const k of sweepSpan) {
            spawnEnemyBullet(
              ctx.world,
              e.x,
              e.y,
              angleToPlayer + k * 0.24,
              250,
              ENEMY_BULLET_RADII.bone_lance,
              'bone_lance',
              atk,
              3.8
            );
          }
          soundEngine.playCleaverSlash();
        }
        e.dashState = 'approach';
        e.dashTimer = e.isMiniboss ? 2.1 : 3.4;
        e.targetY = 128 + Math.random() * 90;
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
            angleToPlayer + k * 0.2,
            245,
            ENEMY_BULLET_RADII.bone_lance,
            'bone_lance',
            atk,
            4.0
          );
        }
        e.dashState = 'approach';
        e.dashTimer = 2.3;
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
              e.dashTimer = e.isMiniboss ? 0.48 : 0.52;
              e.telegraphTimer = e.dashTimer;
              e.telegraphAngle = angleToPlayer;
              if (e.isMiniboss && (e.hookCycleCount === 1 || e.hookCycleCount % 4 === 1)) {
                spawnFloatingText(ctx.world, e.x, e.y - 34, 'CLAW HOOK!', '#FCA5A5', 1.15);
              }
            } else {
              e.dashState = 'telegraph';
              e.dashTimer = 0.45;
              e.telegraphTimer = 0.45;
              e.telegraphAngle = angleToPlayer;
            }
            return 'keep';
          }
        }
      }

      e.fireCooldown -= dt;
      // Brief curved bone-scythe arc windup telegraph before throwing crossing cleavers
      if (e.fireCooldown <= 0.32 && e.telegraphTimer === 0) {
        e.telegraphTimer = 0.32;
        e.telegraphAngle = angleToPlayer;
      }
      if (e.telegraphTimer > 0 && (!e.dashState || e.dashState === 'approach')) {
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
      }

      if (e.fireCooldown <= 0) {
        e.telegraphTimer = 0;
        e.fireCooldown = e.isMiniboss
          ? 1.55
          : Math.max(1.95, 2.75 - ctx.world.wave * 0.08);
        const atk = getScaledEnemyAttack('gargoyle_lance', e.level, e.isElite || Boolean(e.isMiniboss));
        const spd = e.isMiniboss ? 248 : 222;
        const aim = angleToPlayer;
        const perpX = -Math.sin(aim);
        const perpY = Math.cos(aim);

        // Signature Crossing Twin-Scythe Bone-Cleavers: launched from wide wing/claw offsets scissoring inward!
        const pairs = e.isMiniboss ? [1, 2] : [1];
        for (const pIdx of pairs) {
          const offsetLat = 20 + pIdx * 11;
          const inwardAngle = pIdx === 1 ? 0.14 : 0.28;
          const pairSpd = pIdx === 1 ? spd : spd * 0.92;
          // Left claw scissoring right across Barnaby's lane
          spawnEnemyBullet(
            ctx.world,
            e.x - perpX * offsetLat,
            e.y - perpY * offsetLat,
            aim + inwardAngle,
            pairSpd,
            ENEMY_BULLET_RADII.bone_lance,
            'bone_lance',
            atk,
            4.2
          );
          // Right claw scissoring left across Barnaby's lane
          spawnEnemyBullet(
            ctx.world,
            e.x + perpX * offsetLat,
            e.y + perpY * offsetLat,
            aim - inwardAngle,
            pairSpd,
            ENEMY_BULLET_RADII.bone_lance,
            'bone_lance',
            atk,
            4.2
          );
        }
        // Elites & Miniboss also cleave straight down the center seam
        if (e.isElite || e.isMiniboss) {
          spawnEnemyBullet(
            ctx.world,
            e.x + Math.cos(aim) * 18,
            e.y + Math.sin(aim) * 18,
            aim,
            spd * 1.06,
            ENEMY_BULLET_RADII.bone_lance,
            'bone_lance',
            atk,
            4.2
          );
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
    ctx.save();
    // Subtle dark crimson volcanic stone aura beneath Gargoyle
    const glowR = e.radius + 10 + Math.sin(totalTime * 6 + e.id) * 2.5;
    const g = ctx.createRadialGradient(e.x, e.y, 4, e.x, e.y, glowR);
    g.addColorStop(0, 'rgba(185, 28, 28, 0.28)');
    g.addColorStop(1, 'rgba(28, 25, 23, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(e.x, e.y, glowR, 0, Math.PI * 2);
    ctx.fill();

    if (e.telegraphTimer > 0) {
      if (e.dashState === 'hook_telegraph') {
        const maxT = e.isMiniboss ? 0.48 : 0.52;
        const prog = 1 - Math.min(1, e.telegraphTimer / maxT);
        const hookLen = e.isMiniboss ? 520 : 400;
        const endX = e.x + Math.cos(e.telegraphAngle) * hookLen;
        const endY = e.y + Math.sin(e.telegraphAngle) * hookLen;
        ctx.strokeStyle = `rgba(248, 113, 113, ${0.48 + prog * 0.48})`;
        ctx.lineWidth = e.isMiniboss ? 3.2 : 2.5;
        ctx.setLineDash([14, 7]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.setLineDash([]);
        const tipX = e.x + Math.cos(e.telegraphAngle) * (76 + prog * 170);
        const tipY = e.y + Math.sin(e.telegraphAngle) * (76 + prog * 170);
        ctx.strokeStyle = '#FEF3C7';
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
        ctx.lineTo(
          e.x + Math.cos(e.telegraphAngle) * 300,
          e.y + Math.sin(e.telegraphAngle) * 300
        );
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        // Curved twin ivory bone-scythe windup arcs around claws
        const prog = 1 - Math.min(1, e.telegraphTimer / 0.32);
        const arcR = e.radius + 14 + prog * 8;
        ctx.strokeStyle = `rgba(254, 243, 199, ${0.42 + prog * 0.5})`;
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

    drawWingbeatWhoosh(
      ctx,
      drawW * 0.48,
      -drawH * 0.08,
      beatSin,
      'rgba(220, 38, 38, 0.42)',
      2.6
    );

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.88, rec.flashFrac, '#DC2626', e.isMiniboss ? 16 : 12);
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
const hellWarlockHandler: EnemyArchetypeHandler = {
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
        e.telegraphTimer > 0 ? '#FEF08A' : '#EF4444'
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
      if (e.fireCooldown <= 0.48 && e.telegraphTimer === 0) {
        e.telegraphTimer = 0.48;
        e.telegraphAngle = angleToPlayer;
      }
      if (e.telegraphTimer > 0) {
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
      }
      if (e.fireCooldown <= 0) {
        e.fireCooldown = e.isMiniboss
          ? 1.65
          : Math.max(2.2, 2.95 - ctx.world.wave * 0.08);
        const base = angleToPlayer;
        e.telegraphTimer = 0;
        const boltAtk = getScaledEnemyAttack('warlock_bolt', e.level, e.isElite || Boolean(e.isMiniboss));
        const runeAtk = getScaledEnemyAttack('warlock_rune', e.level, e.isElite || Boolean(e.isMiniboss));
        const spd = Math.min(340, 248 + e.level * 1.8);
        const perpX = -Math.sin(base);
        const perpY = Math.cos(base);

        // Counter-twisting sinusoidal Crimson Bolt occult braid (distinct from Act 1/2 snipers!)
        const braidPairs = e.isMiniboss ? 2 : 1;
        for (let bIdx = 0; bIdx < braidPairs; bIdx += 1) {
          const lat = 16 + bIdx * 10;
          const fanOff = bIdx === 0 ? 0.05 : 0.22;
          const waveAmp = bIdx === 0 ? 112 : 88;
          const waveFreq = bIdx === 0 ? 6.2 : 5.4;
          spawnEnemyBullet(
            ctx.world,
            e.x - perpX * lat,
            e.y - perpY * lat,
            base - fanOff,
            spd,
            ENEMY_BULLET_RADII.crimson_bolt,
            'crimson_bolt',
            boltAtk,
            4.2,
            undefined,
            { amp: waveAmp, freq: waveFreq, phase: 0 }
          );
          spawnEnemyBullet(
            ctx.world,
            e.x + perpX * lat,
            e.y + perpY * lat,
            base + fanOff,
            spd,
            ENEMY_BULLET_RADII.crimson_bolt,
            'crimson_bolt',
            boltAtk,
            4.2,
            undefined,
            { amp: waveAmp, freq: waveFreq, phase: Math.PI }
          );
        }

        // Manifest delayed Blood-Sigil Rune Seals beneath Barnaby
        e.spiralAngle += 1;
        const px = Math.max(96, Math.min(WORLD_W - 96, ctx.world.player.x + ctx.world.player.vx * 0.3));
        const py = Math.max(210, Math.min(WORLD_H - 76, ctx.world.player.y + ctx.world.player.vy * 0.3));
        if (e.isMiniboss) {
          if (ctx.world.runeSeals.length <= 2) {
            // Arch-Tabby Mal-feline triangular 3-seal ritual
            ctx.world.runeSeals.push(
              {
                x: px,
                y: py,
                radius: 62,
                age: 0,
                duration: 1.14,
                damage: runeAtk.damage,
                accuracy: runeAtk.accuracy,
              },
              {
                x: Math.max(92, Math.min(WORLD_W - 92, px - 142)),
                y: Math.max(200, Math.min(WORLD_H - 72, py - 48)),
                radius: 56,
                age: 0,
                duration: 1.14,
                damage: runeAtk.damage,
                accuracy: runeAtk.accuracy,
              },
              {
                x: Math.max(92, Math.min(WORLD_W - 92, px + 142)),
                y: Math.max(200, Math.min(WORLD_H - 72, py - 48)),
                radius: 56,
                age: 0,
                duration: 1.14,
                damage: runeAtk.damage,
                accuracy: runeAtk.accuracy,
              }
            );
          }
        } else if (e.isElite) {
          if (ctx.world.runeSeals.length < 3) {
            const side = ctx.world.player.x > WORLD_W * 0.5 ? -1 : 1;
            ctx.world.runeSeals.push(
              {
                x: px,
                y: py,
                radius: 58,
                age: 0,
                duration: 1.2,
                damage: runeAtk.damage,
                accuracy: runeAtk.accuracy,
              },
              {
                x: Math.max(92, Math.min(WORLD_W - 92, px + side * 150)),
                y: Math.max(200, Math.min(WORLD_H - 72, py - 36)),
                radius: 54,
                age: 0,
                duration: 1.2,
                damage: runeAtk.damage,
                accuracy: runeAtk.accuracy,
              }
            );
          }
        } else if (Math.floor(e.spiralAngle) % 2 === 1 && ctx.world.runeSeals.length < 3) {
          ctx.world.runeSeals.push({
            x: px,
            y: py,
            radius: 56,
            age: 0,
            duration: 1.24,
            damage: runeAtk.damage,
            accuracy: runeAtk.accuracy,
          });
        }

        spawnBlastRing(ctx.world, e.x, e.y, e.isMiniboss ? 64 : 46, '#DC2626', false);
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
    ctx.save();
    ctx.translate(e.x, e.y);
    const channeling = e.telegraphTimer > 0;
    const prog = channeling ? 1 - Math.min(1, e.telegraphTimer / 0.48) : 0;
    const spin = totalTime * (channeling ? 2.6 : 0.95) + e.id;
    const ringR = e.radius + (channeling ? 18 + prog * 6 : 13);

    // Rotating gothic crimson-gold occult rune circle + inscribed 5-point star
    ctx.rotate(spin);
    ctx.strokeStyle = channeling
      ? `rgba(254, 240, 138, ${0.55 + prog * 0.42})`
      : 'rgba(220, 38, 38, 0.46)';
    ctx.lineWidth = channeling ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // 5-point occult pentagram inside circle
    ctx.strokeStyle = channeling
      ? `rgba(239, 68, 68, ${0.62 + prog * 0.35})`
      : 'rgba(185, 28, 28, 0.38)';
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

    // Contracting ritual convergence ring during cast windup
    if (channeling) {
      const contractR = Math.max(8, ringR * (1.45 - prog * 0.95));
      ctx.strokeStyle = `rgba(252, 165, 165, ${0.4 + prog * 0.55})`;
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
    ctx.scale(
      spawnS * rec.scaleX * hit.scaleX * (1 + swell),
      spawnS * rec.scaleY * hit.scaleY * (1 + swell)
    );

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false);

    // Twin orbiting crimson-gold occult wisps circling the warlock's paws
    const orbitSpeed = casting ? 5.6 : 2.8;
    const orbitRx = drawW * 0.34;
    const orbitRy = drawH * 0.16;
    for (let k = 0; k < 2; k += 1) {
      const a = totalTime * orbitSpeed + e.id + k * Math.PI;
      const wx = Math.cos(a) * orbitRx;
      const wy = Math.sin(a) * orbitRy + drawH * 0.1;
      ctx.fillStyle = 'rgba(220, 38, 38, 0.72)';
      ctx.beginPath();
      ctx.arc(wx, wy, casting ? 5.2 : 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(wx, wy, casting ? 2.4 : 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(ctx, 0, oy + drawH * 0.85, rec.flashFrac, '#EF4444', e.isMiniboss ? 14 : 10);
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

const bossPurrditionHandler: EnemyArchetypeHandler = {
  kind: 'boss_purrdition',
  isBoss: true,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: () => 72,
  getScoreValue: () => 5200,
  getBaseDropChance: () => ENEMY_DROP_RATES.boss_primary,
  getInitialFireCooldown: () => 1.5,

  initSpawn() {
    return {
      x: WORLD_W * 0.5,
      y: -98,
      vx: 0,
      vy: 62,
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
      world.shakeMagnitude = 12;
      spawnFloatingText(
        world,
        e.x,
        e.y + 76,
        e.phase === 2 ? 'CRIMSON LIGHTNING!' : 'BONE-CAGE SOVEREIGN!',
        '#F87171',
        1.38
      );
      clearEnemyBulletsNear(world, world.player.x, world.player.y, 200);
      e.hoseTimer = 0;
      e.telegraphTimer = 0;
      if (e.phase === 2) {
        ctx.spawnEnemy('hell_imp', false, 'left');
        ctx.spawnEnemy('hell_imp', false, 'right');
        e.escortRespawnTimer = BOSS_ESCORT_RESPAWN_SEC;
      }
    }

    // Timer-based Brimstone Imp-Cat flanker respawns in Phase 2 & 3
    if (e.phase >= 2) {
      const activeEscorts = world.enemies.filter(
        (u) => u.id !== e.id && !ENEMY_ARCHETYPES[u.kind].isBoss
      ).length;
      if (activeEscorts === 0) {
        e.escortRespawnTimer = (e.escortRespawnTimer ?? BOSS_ESCORT_RESPAWN_SEC) - dt;
        if (e.escortRespawnTimer <= 0) {
          ctx.spawnEnemy('hell_imp', false, 'left');
          ctx.spawnEnemy('hell_imp', false, 'right');
          e.escortRespawnTimer = BOSS_ESCORT_RESPAWN_SEC;
          spawnFloatingText(world, e.x, e.y + 64, 'BRIMSTONE IMPS SUMMONED!', '#DC2626', 1.1);
        }
      } else {
        e.escortRespawnTimer = BOSS_ESCORT_RESPAWN_SEC;
      }
    }

    // Smooth sovereign cruise (slows slightly during Crimson Lightning Hose telegraph/sweep)
    const isHosing = (e.hoseTimer ?? 0) > 0 || e.telegraphTimer > 0;
    const cruiseAmp = isHosing ? 140 : 310;
    const desiredX = WORLD_W * 0.5 + Math.sin(e.stateTimer * 0.6) * cruiseAmp;
    const desiredY = 146 + Math.sin(e.stateTimer * 1.1) * 24;
    const prevX = e.x;
    const prevY = e.y;
    e.x += (desiredX - e.x) * Math.min(1, (isHosing ? 1.1 : 2.1) * dt);
    e.y += (desiredY - e.y) * Math.min(1, 2.1 * dt);
    e.vx = (e.x - prevX) / Math.max(0.001, dt);
    e.vy = (e.y - prevY) / Math.max(0.001, dt);
    e.angle = Math.PI / 2 + Math.cos(e.stateTimer * 0.6) * 0.07;

    if (e.y < 60) return 'keep';

    const prowX = e.x;
    const prowY = e.y + 42;
    const aimed = Math.atan2(world.player.y - prowY, world.player.x - prowX);

    // Handle active Crimson Lightning Hose 0.58s telegraph -> 0.85s 40° sweeping beam!
    if (e.telegraphTimer > 0) {
      e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
      if (e.telegraphTimer === 0) {
        e.hoseTimer = 0.85;
        e.fireCooldown = 0.02;
        soundEngine.playCrimsonHose();
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 6);
      }
      return 'keep';
    }

    if ((e.hoseTimer ?? 0) > 0) {
      e.hoseTimer = Math.max(0, (e.hoseTimer ?? 0) - dt);
      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0) {
        e.fireCooldown = 0.085;
        const progress = 1 - (e.hoseTimer ?? 0) / 0.85;
        const sweepArc = 0.7; // ~40° arc
        const dir = e.hoseSweepDir ?? 1;
        const beamAngle =
          (e.hoseBaseAngle ?? aimed) + (progress - 0.5) * sweepArc * dir;
        const hoseAtk = getScaledEnemyAttack('purrdition_hose', e.level);
        spawnEnemyBullet(
          world,
          prowX + Math.cos(beamAngle) * 26,
          prowY + Math.sin(beamAngle) * 26,
          beamAngle,
          355,
          ENEMY_BULLET_RADII.crimson_bolt,
          'crimson_bolt',
          hoseAtk,
          3.4
        );
      }
      if ((e.hoseTimer ?? 0) === 0) {
        e.fireCooldown = 0.72;
      }
      return 'keep';
    }

    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0) {
      const novaAtk = getScaledEnemyAttack('purrdition_nova', e.level);
      const heavyAtk = getScaledEnemyAttack('purrdition_heavy', e.level);
      const runeAtk = getScaledEnemyAttack('warlock_rune', e.level);

      if (e.phase === 1) {
        // Phase 1: Expanding 12-orb Crimson Fire-Nova alternating with 3-shard Bone-Lance bursts
        e.fireCooldown = 0.88;
        e.spiralAngle += 1;
        if (Math.floor(e.spiralAngle) % 2 === 0) {
          const spokes = 12;
          const phaseRot = e.spiralAngle * 0.22;
          for (let s = 0; s < spokes; s += 1) {
            const a = phaseRot + (s / spokes) * Math.PI * 2;
            spawnEnemyBullet(
              world,
              e.x,
              e.y + 12,
              a,
              186,
              ENEMY_BULLET_RADII.hell_ember,
              'hell_ember',
              novaAtk
            );
          }
        } else {
          for (const off of [-0.18, 0, 0.18]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              282,
              ENEMY_BULLET_RADII.bone_lance,
              'bone_lance',
              heavyAtk
            );
          }
        }
      } else if (e.phase === 2) {
        // Phase 2: Alternates Crimson Fire-Nova, telegraphed Crimson Smash AoE, & Crimson Lightning Hose
        e.spiralAngle += 1;
        const step = Math.floor(e.spiralAngle) % 3;
        if (step === 2) {
          e.telegraphTimer = 0.58;
          e.hoseBaseAngle = aimed;
          e.hoseSweepDir = Math.random() < 0.5 ? 1 : -1;
          e.telegraphAngle = aimed - 0.35 * e.hoseSweepDir;
          soundEngine.playThermalCharge();
        } else {
          if (step === 1 && !world.runeSeals.some((s) => s.isCrimsonSmash)) {
            const smashX = Math.max(170, Math.min(WORLD_W - 170, world.player.x + world.player.vx * 0.32));
            const smashY = Math.max(250, Math.min(WORLD_H - 140, world.player.y + world.player.vy * 0.32));
            world.runeSeals.push({
              x: smashX,
              y: smashY,
              radius: 148,
              age: 0,
              duration: 1.05,
              damage: Math.round(heavyAtk.damage * 1.45),
              accuracy: heavyAtk.accuracy,
              isCrimsonSmash: true,
            });
            spawnFloatingText(world, smashX, smashY - 28, 'CRIMSON SMASH!', '#FCA5A5', 1.24);
            soundEngine.playThermalCharge();
          }
          e.fireCooldown = 0.78;
          const spokes = 10;
          for (let s = 0; s < spokes; s += 1) {
            const a = e.spiralAngle * 0.28 + (s / spokes) * Math.PI * 2;
            spawnEnemyBullet(
              world,
              e.x,
              e.y + 12,
              a,
              190,
              ENEMY_BULLET_RADII.hell_ember,
              'hell_ember',
              novaAtk
            );
          }
          spawnEnemyBullet(
            world,
            prowX,
            prowY,
            aimed,
            290,
            ENEMY_BULLET_RADII.bone_lance,
            'bone_lance',
            heavyAtk
          );
        }
      } else {
        // Phase 3: Bone-Cage Seal + Massive Crimson Smash AoE + Fire-Nova + Crimson Hose
        e.spiralAngle += 1;
        const step = Math.floor(e.spiralAngle) % 4;
        if (step === 1) {
          // Cast Bone-Cage Seal around Barnaby if none active
          const hasBoneCage = world.runeSeals.some((s) => s.isBoneCage);
          if (!hasBoneCage) {
            world.runeSeals.push({
              x: Math.max(155, Math.min(WORLD_W - 155, world.player.x)),
              y: Math.max(255, Math.min(WORLD_H - 135, world.player.y)),
              radius: 132,
              age: 0,
              duration: 2.35,
              damage: runeAtk.damage,
              accuracy: runeAtk.accuracy,
              isBoneCage: true,
              gateAngle: Math.random() * Math.PI,
            });
            soundEngine.playCleaverSlash();
          }
          e.fireCooldown = 0.72;
          for (const off of [-0.22, 0, 0.22]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimed + off,
              286,
              ENEMY_BULLET_RADII.bone_lance,
              'bone_lance',
              heavyAtk
            );
          }
        } else if (step === 3) {
          e.telegraphTimer = 0.58;
          e.hoseBaseAngle = aimed;
          e.hoseSweepDir = Math.random() < 0.5 ? 1 : -1;
          e.telegraphAngle = aimed - 0.35 * e.hoseSweepDir;
          soundEngine.playThermalCharge();
        } else {
          if (step === 2 && !world.runeSeals.some((s) => s.isCrimsonSmash)) {
            const smashX = Math.max(170, Math.min(WORLD_W - 170, world.player.x + world.player.vx * 0.28));
            const smashY = Math.max(245, Math.min(WORLD_H - 140, world.player.y + world.player.vy * 0.28));
            world.runeSeals.push({
              x: smashX,
              y: smashY,
              radius: 156,
              age: 0,
              duration: 0.98,
              damage: Math.round(heavyAtk.damage * 1.55),
              accuracy: heavyAtk.accuracy,
              isCrimsonSmash: true,
            });
            spawnFloatingText(world, smashX, smashY - 28, 'SOVEREIGN SMASH!', '#FEF08A', 1.28);
            soundEngine.playThermalCharge();
          }
          e.fireCooldown = 0.68;
          const spokes = 12;
          for (let s = 0; s < spokes; s += 1) {
            const a = e.spiralAngle * 0.3 + (s / spokes) * Math.PI * 2;
            const isLance = s % 3 === 0;
            const style: EnemyBulletStyle = isLance ? 'bone_lance' : 'hell_ember';
            spawnEnemyBullet(
              world,
              e.x,
              e.y + 12,
              a,
              isLance ? 240 : 188,
              ENEMY_BULLET_RADII[style],
              style,
              isLance ? heavyAtk : novaAtk
            );
          }
        }
      }
    }
    return 'keep';
  },

  onDeath(e, ctx) {
    const world = ctx.world;
    world.hitstopTimer = 0.07;
    world.shakeMagnitude = 16;
    world.bossesDefeated += 1;
    world.runeSeals = [];
    clearEnemyBulletsNear(world, WORLD_W * 0.5, WORLD_H * 0.5, 2000);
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

    world.bossLootWindowSec = 8.0;
    world.victoryEmittedForBoss = false;
    world.waveBannerText = 'Ashen Sanctum Cleared — Collect Spoils!';
    world.waveBannerTimer = 4.2;
    return true;
  },

  drawUnderlay(ctx, e, totalTime) {
    if (e.telegraphTimer <= 0) return;
    const prowX = e.x;
    const prowY = e.y + 42;
    const prog = 1 - Math.min(1, e.telegraphTimer / 0.58);
    const sweepArc = 0.7;
    const base = e.hoseBaseAngle ?? Math.PI / 2;
    const startA = base - sweepArc * 0.5;
    const endA = base + sweepArc * 0.5;

    ctx.save();
    // Translucent 40° Crimson Lightning Hose danger cone telegraph
    ctx.fillStyle = `rgba(220, 38, 38, ${(0.08 + prog * 0.16).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(prowX, prowY);
    ctx.arc(prowX, prowY, 640, startA, endA);
    ctx.closePath();
    ctx.fill();

    // Crisp outer arc lines + active leading sweep ray
    ctx.strokeStyle = `rgba(252, 165, 165, ${(0.45 + prog * 0.5).toFixed(2)})`;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(prowX, prowY);
    ctx.lineTo(prowX + Math.cos(startA) * 640, prowY + Math.sin(startA) * 640);
    ctx.moveTo(prowX, prowY);
    ctx.lineTo(prowX + Math.cos(endA) * 640, prowY + Math.sin(endA) * 640);
    ctx.stroke();
    ctx.setLineDash([]);

    const chargeR = 14 + prog * 16 + Math.sin(totalTime * 28) * 3;
    ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
    ctx.beginPath();
    ctx.arc(prowX, prowY, chargeR * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 6);
    const hit = computeHitJolt(e);
    const beatSin = Math.sin(totalTime * (4.6 + (e.phase - 1) * 2.2));
    const shudder =
      (e.phaseShiftTimer ?? 0) > 0 ? Math.sin(totalTime * 55) * 5.2 : 0;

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

    if (e.phase >= 2) {
      const pulse = 0.24 + Math.sin(totalTime * (e.phase === 3 ? 12 : 6)) * 0.1;
      const glowGrad = ctx.createRadialGradient(0, 4, 26, 0, 4, 142);
      glowGrad.addColorStop(
        0,
        e.phase === 3 ? `rgba(220, 38, 38, ${pulse + 0.08})` : `rgba(185, 28, 28, ${pulse})`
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
      e.phase === 3 ? 'rgba(254, 202, 202, 0.56)' : 'rgba(220, 38, 38, 0.48)',
      3.4
    );

    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, true);

    // Crackling crimson-gold lightning arcs at prow during telegraph or Lightning Hose
    if (e.telegraphTimer > 0 || (e.burstShotsLeft ?? 0) > 0) {
      ctx.save();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.0;
      const jy = oy + drawH * 0.86;
      const jx = Math.sin(totalTime * 48) * 10;
      ctx.beginPath();
      ctx.moveTo(-18, jy - 8);
      ctx.lineTo(jx * 0.6, jy + 4);
      ctx.lineTo(18, jy - 8);
      ctx.stroke();
      ctx.restore();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(
        ctx,
        0,
        oy + drawH * 0.88,
        rec.flashFrac,
        e.phase === 3 ? '#FEF08A' : '#EF4444',
        18
      );
    }

    drawBossPhaseDamageOverlay(ctx, e, drawW, drawH, totalTime, 'sanctum');
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#7F1D1D';
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = e.phase === 3 ? '#FEF08A' : '#DC2626';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
  },
};

export const ENEMY_ARCHETYPES: Record<EnemyKind, EnemyArchetypeHandler> = {
  tabby_scout: tabbyScoutHandler,
  calico_bomber: calicoBomberHandler,
  siamese_sniper: siameseSniperHandler,
  spider_skitter: spiderSkitterHandler,
  spider_weaver: spiderWeaverHandler,
  spider_fang: spiderFangHandler,
  magma_lynx: magmaLynxHandler,
  magma_tortie: magmaTortieHandler,
  magma_caracal: magmaCaracalHandler,
  hell_imp: hellImpHandler,
  hell_gargoyle: hellGargoyleHandler,
  hell_warlock: hellWarlockHandler,
  treasure_cat: treasureCatHandler,
  boss_zeppelin: bossZeppelinHandler,
  boss_arachne: bossArachneHandler,
  boss_ignis: bossIgnisHandler,
  boss_purrdition: bossPurrditionHandler,
};
