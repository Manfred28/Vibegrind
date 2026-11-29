import { soundEngine } from './audio';
import { BOSS_RELIC_DROP_CHANCE } from './defenseCatalog';
import { getScaledEnemyAttack } from './defenseCompiler';
import {
  clearEnemyBulletsNear,
  ENEMY_BULLET_RADII,
  EnemyKind,
  EnemyUnit,
  EngineWorldState,
  SpawnEdge,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnExplosionParticles,
  spawnFloatingText,
  spawnParticle,
  WORLD_H,
  WORLD_W,
} from './engineState';
import { ENEMY_DROP_RATES, RarityRollSource } from './progression';
import type { EnemyBulletStyle, SpriteAtlas } from './sprites';
import type { Rarity } from './types';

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
    forcedPos?: { x: number; y: number }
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
}

/**
 * Self-contained Enemy & Boss Archetype Registry contract.
 * Adding a new enemy or boss requires adding a single handler entry to ENEMY_ARCHETYPES
 * (plus its sprite entry in sprites.ts and HP scaling in progression.ts).
 */
export interface EnemyArchetypeHandler {
  kind: EnemyKind;
  isBoss: boolean;
  /** Whether the unit bypasses modifier drop-chance multipliers (e.g., Boss / Treasure Cat). */
  usesFixedDropChance: boolean;
  dealsBodyCollisionDamage: boolean;
  getRadius: (isElite: boolean) => number;
  getScoreValue: (isElite: boolean) => number;
  getBaseDropChance: (isElite: boolean) => number;
  getInitialFireCooldown: () => number;
  initSpawn: (ctx: EnemySpawnContext) => EnemySpawnInit;
  /** Advances movement & weapon patterns. Return 'remove' to despawn without death rewards. */
  update: (
    e: EnemyUnit,
    ctx: EnemyBehaviorContext,
    dt: number,
    angleToPlayer: number,
    isFlanker: boolean,
    canFire: boolean
  ) => 'keep' | 'remove';
  /**
   * Optional custom death handler (Bosses, Treasure Cat, splitters).
   * Return true if death rewards/state were fully handled; false falls through to standard/elite rolls.
   */
  onDeath?: (e: EnemyUnit, ctx: EnemyBehaviorContext) => boolean;
  /** Optional underlay drawn directly below the unit (e.g., sniper sightline, bullion aura). */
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
    // Flankers steer into balanced combat lanes around the arena
    targetX = Math.max(130, Math.min(WORLD_W - 130, x + (WORLD_W * 0.5 - x) * 0.45));
    targetY =
      edge === 'bottom'
        ? 240 + Math.random() * 170
        : Math.max(95, Math.min(WORLD_H - 180, y + (Math.random() - 0.5) * 80));
  }

  return { x, y, vx: 0, vy: 60, targetX, targetY };
}

function spawnCanonicalBossSpoils(
  e: EnemyUnit,
  ctx: EnemyBehaviorContext,
  primaryOffset: { dx: number; dy: number },
  bonusOffset: { dx: number; dy: number },
  relicOffset: { dx: number; dy: number }
): void {
  // Tightened Boss Spoils:
  //  - 1 guaranteed high-iLvl primary drop (itemLevel = unit.level, 74% Ace/Legendary!)
  //  - 35% chance for a 2nd bonus drop from a different gear category
  //  - Independent 8% Boss-only chase roll for a timeless Legendary Defensive Relic
  const primaryRoll = Math.random();
  const primaryKind: 'weapon' | 'module' | 'cube' =
    primaryRoll < 0.3 ? 'weapon' : primaryRoll < 0.68 ? 'module' : 'cube';
  ctx.spawnPhysicalLoot(
    e.x + primaryOffset.dx,
    e.y + primaryOffset.dy,
    primaryKind,
    e.level,
    'boss'
  );

  if (Math.random() < ENEMY_DROP_RATES.boss_bonus) {
    const altKinds = (['weapon', 'module', 'cube'] as const).filter(
      (k) => k !== primaryKind
    );
    const bonusKind = altKinds[Math.floor(Math.random() * altKinds.length)];
    ctx.spawnPhysicalLoot(
      e.x + bonusOffset.dx,
      e.y + bonusOffset.dy,
      bonusKind,
      e.level,
      'boss_bonus'
    );
  }

  if (Math.random() < BOSS_RELIC_DROP_CHANCE) {
    ctx.spawnPhysicalLoot(
      e.x + relicOffset.dx,
      e.y + relicOffset.dy,
      'relic',
      e.level,
      'boss'
    );
  }
}

const tabbyScoutHandler: EnemyArchetypeHandler = {
  kind: 'tabby_scout',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite) => (isElite ? 26 : 20),
  getScoreValue: (isElite) => (isElite ? 350 : 120),
  getBaseDropChance: (isElite) =>
    isElite ? ENEMY_DROP_RATES.elite : ENEMY_DROP_RATES.tabby_scout,
  getInitialFireCooldown: () => 1.35 + Math.random() * 0.9,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 120 + Math.random() * 125),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    const desiredX = Math.max(
      70,
      Math.min(
        WORLD_W - 70,
        e.targetX + Math.sin(e.stateTimer * 1.05 * e.orbitDir) * 135
      )
    );
    const desiredY = e.targetY + Math.sin(e.stateTimer * 0.7) * 18;
    const nextVx = (desiredX - e.x) * 2.2;
    const nextVy = (desiredY - e.y) * 2.4;
    const maxSpd = 128;
    const mag = Math.hypot(nextVx, nextVy);
    if (mag > maxSpd) {
      e.vx = (nextVx / mag) * maxSpd;
      e.vy = (nextVy / mag) * maxSpd;
    } else {
      e.vx = nextVx;
      e.vy = nextVy;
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
    e.angle = angleToPlayer;

    if (canFire && e.y > 28 && e.x > 24 && e.x < WORLD_W - 24 && e.y < WORLD_H - 24) {
      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0.35 && e.telegraphTimer === 0) {
        e.telegraphTimer = 0.35;
        e.telegraphAngle = angleToPlayer;
      }
      if (e.telegraphTimer > 0) {
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
      }
      if (e.fireCooldown <= 0) {
        // First enemy type: 1 basic aimed projectile with calmer cooldown
        e.fireCooldown = Math.max(1.85, 2.9 - ctx.world.wave * 0.09);
        e.telegraphTimer = 0;
        const base = angleToPlayer;
        const spd = 165 + e.level * 7;
        const atk = getScaledEnemyAttack('tabby_pellet', e.level, e.isElite);
        spawnEnemyBullet(
          ctx.world,
          e.x + Math.cos(base) * 18,
          e.y + Math.sin(base) * 18,
          base,
          spd,
          ENEMY_BULLET_RADII.crimson_orb,
          'crimson_orb',
          atk
        );
      }
    }
    return 'keep';
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const drawW = e.isElite ? 94 : 78;
    const drawH = drawW * aspect;
    // Gently clamp extreme rotation so Tabby's fierce pouncing face stays legible
    const rot = e.angle - Math.PI / 2 + Math.sin(totalTime * 5 + e.id) * 0.04;
    ctx.rotate(rot);

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    ctx.drawImage(flash ? sprite.hitFlash : sprite.canvas, ox, oy, drawW, drawH);

    // Tabby muzzle windup telegraph right under its brass collar prop
    if (e.telegraphTimer > 0) {
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, oy + drawH * 0.86, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, oy + drawH * 0.86, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isElite ? 1.22 : 1.0;
    ctx.scale(s, s);

    ctx.fillStyle = flash ? '#FFFFFF' : '#475569';
    ctx.strokeStyle = e.isElite ? '#F59E0B' : '#94A3B8';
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

    ctx.fillStyle = flash ? '#FFFFFF' : '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(6, -5);
    ctx.lineTo(13, -11);
    ctx.lineTo(12, -2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6, 5);
    ctx.lineTo(13, 11);
    ctx.lineTo(12, 2);
    ctx.closePath();
    ctx.fill();

    if (e.telegraphTimer > 0) {
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(17, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  },
};

const calicoBomberHandler: EnemyArchetypeHandler = {
  kind: 'calico_bomber',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite) => (isElite ? 31 : 26),
  getScoreValue: (isElite) => (isElite ? 500 : 240),
  getBaseDropChance: (isElite) =>
    isElite ? ENEMY_DROP_RATES.elite : ENEMY_DROP_RATES.calico_bomber,
  getInitialFireCooldown: () => 1.35 + Math.random() * 0.9,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 105 + Math.random() * 105),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    // Steady descent then predictable side-to-side bomber patrol
    const dy = e.targetY - e.y;
    e.vy = Math.abs(dy) > 4 ? Math.max(-75, Math.min(85, dy * 2.0)) : 0;
    const cruiseSpeed = 68;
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
        // Second enemy type: crisp double projectile salvo with longer cooldown
        e.fireCooldown = Math.max(1.75, 2.75 - ctx.world.wave * 0.08);
        const base = angleToPlayer;
        const spd = 155 + e.level * 6;
        const atk = getScaledEnemyAttack('calico_bomb', e.level, e.isElite);
        const perpX = -Math.sin(base) * 13;
        const perpY = Math.cos(base) * 13;
        spawnEnemyBullet(
          ctx.world,
          e.x + perpX,
          e.y + perpY,
          base - 0.07,
          spd,
          ENEMY_BULLET_RADII.amber_yarn,
          'amber_yarn',
          atk
        );
        spawnEnemyBullet(
          ctx.world,
          e.x - perpX,
          e.y - perpY,
          base + 0.07,
          spd,
          ENEMY_BULLET_RADII.amber_yarn,
          'amber_yarn',
          atk
        );
      }
    }
    return 'keep';
  },

  drawSprite(ctx, e, sprite, flash) {
    const aspect = sprite.height / sprite.width;
    const drawW = e.isElite ? 114 : 96;
    const drawH = drawW * aspect;
    // Chunky loaf-bomber cruises upright facing downward with a gentle banking lean
    const rot = Math.max(-0.22, Math.min(0.22, -e.vx * 0.0022));
    ctx.rotate(rot);

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    ctx.drawImage(flash ? sprite.hitFlash : sprite.canvas, ox, oy, drawW, drawH);
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);

    ctx.fillStyle = flash ? '#FFFFFF' : '#334155';
    ctx.strokeStyle = e.isElite ? '#F59E0B' : '#CBD5E1';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-8, -28, 16, 56, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#FFFFFF' : '#E2E8F0';
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!flash) {
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.arc(-5, -5, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(5, 5, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = flash ? '#FFFFFF' : '#B45309';
    ctx.beginPath();
    ctx.moveTo(10, -8);
    ctx.lineTo(19, -15);
    ctx.lineTo(18, -4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, 8);
    ctx.lineTo(19, 15);
    ctx.lineTo(18, 4);
    ctx.closePath();
    ctx.fill();
  },
};

const siameseSniperHandler: EnemyArchetypeHandler = {
  kind: 'siamese_sniper',
  isBoss: false,
  usesFixedDropChance: false,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite) => (isElite ? 25 : 20),
  getScoreValue: (isElite) => (isElite ? 450 : 210),
  getBaseDropChance: (isElite) =>
    isElite ? ENEMY_DROP_RATES.elite : ENEMY_DROP_RATES.siamese_sniper,
  getInitialFireCooldown: () => 1.35 + Math.random() * 0.9,
  initSpawn: ({ edge, forcedPos }) =>
    initStandardEdgeSpawn(edge, forcedPos, 78 + Math.random() * 75),

  update(e, ctx, dt, angleToPlayer, isFlanker, canFire) {
    // Enters to a perch, stays steady while aiming, then shifts lane
    if (e.telegraphTimer > 0) {
      e.vx *= 0.85;
      e.vy *= 0.85;
    } else {
      const dx = e.targetX - e.x;
      const dy = e.targetY - e.y;
      e.vx = Math.max(-110, Math.min(110, dx * 2.1));
      e.vy = Math.max(-110, Math.min(110, dy * 2.1));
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
      if (e.fireCooldown <= 0.72 && e.telegraphTimer === 0) {
        e.telegraphTimer = 0.72;
        e.telegraphAngle = angleToPlayer;
      }
      if (e.telegraphTimer > 0) {
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
      }
      if (e.fireCooldown <= 0) {
        e.fireCooldown = Math.max(2.4, 3.35 - ctx.world.wave * 0.07);
        const base = e.telegraphAngle;
        e.telegraphTimer = 0;
        // High-velocity precision sniper needle (respect the 0.72s sightline!)
        const spd = 490 + e.level * 12;
        const atk = getScaledEnemyAttack('siamese_needle', e.level, e.isElite);
        if (e.isElite) {
          for (const off of [-0.075, 0.075]) {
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
        }
        // Predictable lane shift after firing
        e.targetX = 140 + Math.random() * (WORLD_W - 280);
      }
    }
    return 'keep';
  },

  drawUnderlay(ctx, e, _totalTime, projectileOutlines) {
    if (e.telegraphTimer <= 0) return;
    ctx.save();
    ctx.strokeStyle = projectileOutlines
      ? `rgba(248, 113, 113, ${0.5 + (1 - e.telegraphTimer / 0.72) * 0.45})`
      : `rgba(244, 63, 94, ${0.35 + (1 - e.telegraphTimer / 0.72) * 0.55})`;
    ctx.lineWidth = projectileOutlines ? 2.2 : 1.8;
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

  drawSprite(ctx, e, sprite, flash) {
    const aspect = sprite.height / sprite.width;
    const drawH = e.isElite ? 114 : 96;
    const drawW = drawH / aspect;
    ctx.rotate(e.angle - Math.PI / 2);

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    ctx.drawImage(flash ? sprite.hitFlash : sprite.canvas, ox, oy, drawW, drawH);
  },

  drawProceduralFallback(ctx, e, flash) {
    const s = e.isElite ? 1.18 : 1.0;
    ctx.scale(s, s);

    ctx.fillStyle = flash ? '#FFFFFF' : '#F1E6D6';
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-10, -18);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-10, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#FFFFFF' : '#451A03';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(6, -6);
    ctx.lineTo(6, 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(11, -2.5, 1.7, 0, Math.PI * 2);
    ctx.arc(11, 2.5, 1.7, 0, Math.PI * 2);
    ctx.fill();
  },
};

export const TREASURE_CAT_SPEED = 102;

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

    // Golden bullion coin sparkle trail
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

    // Check clean off-screen escape (non-punitive: forfeits boss spoils only)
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
        'Treasure Cat Escaped!',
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
    spawnExplosionParticles(world, e.x, e.y, '#FDE047', 38);
    spawnBlastRing(world, e.x, e.y, 88, '#F5B041', true);
    soundEngine.playTreasureJackpot();
    spawnFloatingText(world, e.x, e.y - 24, 'TREASURE CAT — BOSS SPOILS!', '#FDE047', 1.35);

    if (world.treasureTracker) {
      world.treasureTracker.status = 'defeated';
    }

    // Canonical Boss-level spoils: primary boss roll + 35% bonus 2nd drop + 8% Relic
    spawnCanonicalBossSpoils(
      e,
      ctx,
      { dx: -24, dy: 8 },
      { dx: 28, dy: 14 },
      { dx: 0, dy: 42 }
    );

    // Extra grace before wave advances so Barnaby can fly in and scoop the boss spoils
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
    // Plump Gilded Persian cruises upright with a subtle banking bob
    const rot = -(e.treasureDir ?? 1) * 0.1 + Math.sin(totalTime * 4.2) * 0.05;
    ctx.rotate(rot);

    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;
    ctx.drawImage(flash ? sprite.hitFlash : sprite.canvas, ox, oy, drawW, drawH);
  },

  drawProceduralFallback(ctx, _e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#991B1B';
    ctx.strokeStyle = '#F5B041';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-24, -10, 48, 20, 6);
    ctx.fill();
    ctx.stroke();

    // Overflowing leather bullion saddlebags
    ctx.fillStyle = flash ? '#FFFFFF' : '#78350F';
    ctx.beginPath();
    ctx.arc(-6, -20, 9, 0, Math.PI * 2);
    ctx.arc(-6, 20, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(-3, -20, 4.2, 0, Math.PI * 2);
    ctx.arc(-3, 20, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Plump cream-and-gold Persian body
    ctx.fillStyle = flash ? '#FFFFFF' : '#F3D299';
    ctx.strokeStyle = '#16121A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(2, 0, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Golden monocle highlight
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(13, 5, 4.5, 0, Math.PI * 2);
    ctx.stroke();
  },
};

const bossZeppelinHandler: EnemyArchetypeHandler = {
  kind: 'boss_zeppelin',
  isBoss: true,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: () => 66,
  getScoreValue: () => 2500,
  getBaseDropChance: () => ENEMY_DROP_RATES.boss_primary,
  getInitialFireCooldown: () => 1.8,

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

  update(e, ctx, dt, angleToPlayer) {
    const world = ctx.world;
    const hpRatio = e.hp / e.maxHp;
    const nextPhase: 1 | 2 | 3 = hpRatio <= 0.34 ? 3 : hpRatio <= 0.67 ? 2 : 1;

    if (nextPhase !== e.phase) {
      e.phase = nextPhase;
      soundEngine.playBossHorn();
      world.shakeMagnitude = 9;
      spawnFloatingText(world, e.x, e.y + 72, `Phase ${e.phase}!`, '#F5B041', 1.3);
      // Brief bullet clear near player on phase shift for fair cadence
      clearEnemyBulletsNear(world, world.player.x, world.player.y, 180);
      if (e.phase === 2) {
        ctx.spawnEnemy('tabby_scout', false);
        ctx.spawnEnemy('tabby_scout', false);
      }
    }

    // Majestic predictable top-sky horizontal patrol facing downward toward Barnaby
    const desiredX = WORLD_W * 0.5 + Math.sin(e.stateTimer * 0.52) * 300;
    const desiredY = 146 + Math.sin(e.stateTimer * 1.04) * 22;
    const prevX = e.x;
    const prevY = e.y;
    e.x += (desiredX - e.x) * Math.min(1, 1.8 * dt);
    e.y += (desiredY - e.y) * Math.min(1, 1.8 * dt);
    e.vx = (e.x - prevX) / Math.max(0.001, dt);
    e.vy = (e.y - prevY) / Math.max(0.001, dt);
    e.angle = Math.PI / 2 + Math.cos(e.stateTimer * 0.52) * 0.08;

    if (e.y < 60) return 'keep';

    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0) {
      const spreadAtk = getScaledEnemyAttack('boss_spread', e.level);
      const heavyAtk = getScaledEnemyAttack('boss_heavy', e.level);

      if (e.phase === 1) {
        // Phase 1: Alternating true center-aimed 5-diamond fan & bracket + high-speed center lance
        // Guarantees a stationary player must actively dodge every volley.
        e.fireCooldown = 0.96;
        e.spiralAngle += 1;
        const volleyNum = Math.floor(e.spiralAngle);
        const prowX = e.x;
        const prowY = e.y + 42;
        const aimedAngle = Math.atan2(world.player.y - prowY, world.player.x - prowX);

        if (volleyNum % 2 === 0) {
          const fan = 5;
          for (let k = 0; k < fan; k += 1) {
            const offset = (k / (fan - 1) - 0.5) * 1.02;
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimedAngle + offset,
              205,
              ENEMY_BULLET_RADII.boss_diamond,
              'boss_diamond',
              heavyAtk
            );
          }
        } else {
          // 4-shot flanking bracket + fast direct aimed lance down center
          for (const off of [-0.46, -0.17, 0.17, 0.46]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimedAngle + off,
              190,
              ENEMY_BULLET_RADII.boss_diamond,
              'boss_diamond',
              heavyAtk
            );
          }
          spawnEnemyBullet(
            world,
            prowX,
            prowY,
            aimedAngle,
            260,
            ENEMY_BULLET_RADII.crimson_orb,
            'crimson_orb',
            heavyAtk
          );
        }
      } else if (e.phase === 2) {
        // Phase 2: Rotating 6-spoke ring + twin aimed/lead prow shots
        e.fireCooldown = 0.8;
        e.spiralAngle += 0.28;
        const spokes = 6;
        for (let s = 0; s < spokes; s += 1) {
          const a = e.spiralAngle + (s / spokes) * Math.PI * 2;
          spawnEnemyBullet(
            world,
            e.x,
            e.y + 10,
            a,
            170,
            ENEMY_BULLET_RADII.amber_yarn,
            'amber_yarn',
            spreadAtk
          );
        }
        const prowX = e.x;
        const prowY = e.y + 34;
        const directAim = Math.atan2(world.player.y - prowY, world.player.x - prowX);
        const leadDist = Math.hypot(world.player.x - prowX, world.player.y - prowY);
        const leadTime = Math.min(0.65, leadDist / 285);
        const leadAim = Math.atan2(
          world.player.y + world.player.vy * leadTime * 0.55 - prowY,
          world.player.x + world.player.vx * leadTime * 0.55 - prowX
        );
        spawnEnemyBullet(
          world,
          prowX,
          prowY,
          directAim,
          268,
          ENEMY_BULLET_RADII.crimson_orb,
          'crimson_orb',
          heavyAtk
        );
        if (Math.abs(leadAim - directAim) > 0.05) {
          spawnEnemyBullet(
            world,
            prowX,
            prowY,
            leadAim,
            245,
            ENEMY_BULLET_RADII.boss_diamond,
            'boss_diamond',
            heavyAtk
          );
        }
      } else {
        // Phase 3: Alternating 8-spoke curtain + relentless aimed crimson prow fire
        e.fireCooldown = 0.68;
        e.spiralAngle += 0.34;
        const spokes = 8;
        for (let s = 0; s < spokes; s += 1) {
          const a =
            (s % 2 === 0 ? e.spiralAngle : -e.spiralAngle) + (s / spokes) * Math.PI * 2;
          const isHeavyShot = s % 2 === 0;
          const style: EnemyBulletStyle = isHeavyShot ? 'boss_diamond' : 'magenta_needle';
          const spd = isHeavyShot ? 180 : 240;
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
          280,
          ENEMY_BULLET_RADII.crimson_orb,
          'crimson_orb',
          heavyAtk
        );
        if (Math.floor(e.spiralAngle / 0.34) % 2 === 0) {
          for (const off of [-0.18, 0.18]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              directAim + off,
              250,
              ENEMY_BULLET_RADII.magenta_needle,
              'magenta_needle',
              spreadAtk
            );
          }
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
    // Clear remaining enemy bullets on boss destruction for celebratory spoils scoop!
    clearEnemyBulletsNear(world, WORLD_W * 0.5, WORLD_H * 0.5, 2000);
    spawnFloatingText(world, e.x, e.y - 24, 'DREADNOUGHT DOWN!', '#34D399', 1.45);

    spawnCanonicalBossSpoils(
      e,
      ctx,
      { dx: -28, dy: 14 },
      { dx: 36, dy: 22 },
      { dx: 0, dy: 56 }
    );

    // Give the player an 8-second physical collection window to fly & scoop the boss's drops!
    world.bossLootWindowSec = 8.0;
    world.victoryEmittedForBoss = false;
    world.waveBannerText = 'Zeppelin Down — Fly to Collect Spoils!';
    world.waveBannerTimer = 4.0;
    return true;
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    ctx.rotate(e.angle - Math.PI / 2);
    const drawW = 236;
    const drawH = drawW * aspect;
    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;

    // Subtle phase-reactive dreadnought pressure aura behind Baron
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

    ctx.drawImage(flash ? sprite.hitFlash : sprite.canvas, ox, oy, drawW, drawH);
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#991B1B';
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-58, -14);
    ctx.lineTo(-88, -46);
    ctx.lineTo(-78, 0);
    ctx.lineTo(-88, 46);
    ctx.lineTo(-58, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const hullGrad = ctx.createLinearGradient(0, -48, 0, 48);
    hullGrad.addColorStop(0, flash ? '#FFFFFF' : '#E3B25E');
    hullGrad.addColorStop(0.5, flash ? '#FFFFFF' : '#9B6B28');
    hullGrad.addColorStop(1, flash ? '#FFFFFF' : '#523412');
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(153, 27, 27, 0.8)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-26, -40);
    ctx.lineTo(-26, 40);
    ctx.moveTo(14, -42);
    ctx.lineTo(14, 42);
    ctx.stroke();

    ctx.fillStyle = flash ? '#FFFFFF' : '#B47B2B';
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(32, -26);
    ctx.lineTo(54, -52);
    ctx.lineTo(56, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(32, 26);
    ctx.lineTo(54, 52);
    ctx.lineTo(56, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle =
      e.phase === 3 ? '#F43F5E' : e.phase === 2 ? '#FB923C' : '#FDE047';
    ctx.beginPath();
    ctx.ellipse(48, -11, 7, 4, -0.25, 0, Math.PI * 2);
    ctx.ellipse(48, 11, 7, 4, 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(64, -10);
    ctx.lineTo(78, -22);
    ctx.moveTo(66, -4);
    ctx.lineTo(82, -10);
    ctx.moveTo(64, 10);
    ctx.lineTo(78, 22);
    ctx.moveTo(66, 4);
    ctx.lineTo(82, 10);
    ctx.stroke();
  },
};

export const ENEMY_ARCHETYPES: Record<EnemyKind, EnemyArchetypeHandler> = {
  tabby_scout: tabbyScoutHandler,
  calico_bomber: calicoBomberHandler,
  siamese_sniper: siameseSniperHandler,
  treasure_cat: treasureCatHandler,
  boss_zeppelin: bossZeppelinHandler,
};
