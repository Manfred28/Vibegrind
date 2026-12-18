import { soundEngine } from '../audio';
import { getScaledEnemyAttack } from '../defenseCompiler';
import {
  ENEMY_BULLET_RADII,
  spawnEnemyBullet,
  spawnParticle,
  WORLD_H,
  WORLD_W,
} from '../engineState';
import { drawUnitSpriteWithFlash } from './shared';
import {
  isInsideArena,
  pickStandoffPoint,
  randomEdgeEntryPoint,
  resolveOpenEdge,
} from '../engine/spawnDirector';
import type { EnemyArchetypeHandler } from './types';

// ==================== DEEP ENDLESS DARK SWARM 1: VOID KITTEN-MITE ====================
// Fast fragile flank-diving swarm drones (Depth 21+). Enter in coordinated packs of 10-14
// from the arena edges, telegraph briefly with a bright amber nose glint, execute a curved
// melee dive pass, and bank outward to circle for another flank run.
// Strict 0.30x trigger proc coefficient + unified pack-clear loot roll prevents lag/loot floods.

export const voidMiteHandler: EnemyArchetypeHandler = {
  kind: 'void_mite',
  isBoss: false,
  isSwarmUnit: true,
  triggerProcCoeff: 0.3,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 26 : isElite ? 16 : 13),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1200 : isElite ? 110 : 42),
  getBaseDropChance: () => 0,
  getInitialFireCooldown: () => 0.45 + Math.random() * 0.45,

  initSpawn({ world, edge, forcedPos }) {
    // 360° entry from any open edge (bottom spawns used to be treated as top), diving inward toward Barnaby.
    const pos = forcedPos ?? randomEdgeEntryPoint(world, resolveOpenEdge(world, edge));
    const inward = Math.atan2(world.player.y - pos.y, world.player.x - pos.x);
    const perch = pickStandoffPoint(world, pos.x, pos.y, 180, 240);
    return {
      x: pos.x,
      y: pos.y,
      vx: Math.cos(inward) * 180,
      vy: Math.sin(inward) * 180,
      targetX: perch.x,
      targetY: perch.y,
    };
  },

  update(e, ctx, dt, angleToPlayer, canFire) {
    const world = ctx.world;
    const p = world.player;

    if (!e.dashState) {
      e.dashState = 'approach';
      e.dashTimer = 0.55 + Math.random() * 0.55;
    }

    if (e.dashState === 'approach') {
      // Curve briskly toward a perch ~225px off Barnaby on the side the mite approached from (any bearing)
      const ab = world.arenaBounds;
      const perchA =
        Math.atan2(e.targetY - p.y, e.targetX - p.x) + Math.sin(e.stateTimer * 3.2 + e.id) * 0.2;
      const desiredX = Math.max(ab.minX + 72, Math.min(ab.maxX - 72, p.x + Math.cos(perchA) * 225));
      const desiredY = Math.max(ab.minY + 78, Math.min(ab.maxY - 78, p.y + Math.sin(perchA) * 225));
      const dx = desiredX - e.x;
      const dy = desiredY - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = e.isMiniboss ? 225 : 208;
      e.vx += ((dx / dist) * speed - e.vx) * Math.min(1, 5.2 * dt);
      e.vy += ((dy / dist) * speed - e.vy) * Math.min(1, 5.2 * dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.angle = Math.atan2(e.vy, e.vx);

      e.dashTimer = Math.max(0, (e.dashTimer ?? 0.6) - dt);
      if (e.dashTimer <= 0 && canFire && isInsideArena(world, e.x, e.y, 36)) {
        e.dashState = 'telegraph';
        e.dashTimer = 0.44;
        e.telegraphTimer = 0.44;
        e.telegraphAngle = Math.atan2(p.y - e.y, p.x - e.x);
      }
    } else if (e.dashState === 'telegraph') {
      // Brief amber nose-glint lock-on before curved flank dive
      e.vx *= Math.pow(0.08, dt);
      e.vy *= Math.pow(0.08, dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.telegraphAngle = Math.atan2(p.y - e.y, p.x - e.x);
      e.angle = e.telegraphAngle;
      e.dashTimer = Math.max(0, (e.dashTimer ?? 0.44) - dt);
      e.telegraphTimer = e.dashTimer;

      if (e.dashTimer <= 0) {
        e.dashState = 'lunge';
        e.dashTimer = 0.86;
        const diveSpeed = e.isMiniboss ? 375 : 348;
        e.vx = Math.cos(e.telegraphAngle) * diveSpeed;
        e.vy = Math.sin(e.telegraphAngle) * diveSpeed;
        e.angle = e.telegraphAngle;

        // Fire a sparse diving dart (100% for solo/miniboss, 38% for swarm members)
        if (canFire && (e.isMiniboss || !e.swarmPackId || Math.random() < 0.38)) {
          const atk = getScaledEnemyAttack('void_mite_dive', e.level, e.isElite);
          spawnEnemyBullet(
            world,
            e.x + Math.cos(e.angle) * 12,
            e.y + Math.sin(e.angle) * 12,
            e.angle,
            235,
            ENEMY_BULLET_RADII.void_shard,
            'void_shard',
            atk,
            3.4
          );
        }
        if (Math.random() < 0.28) {
          soundEngine.playSwarmChitter();
        }
      }
    } else if (e.dashState === 'lunge') {
      // High-speed curved dive pass with gentle arc steering
      const curAngle = Math.atan2(e.vy, e.vx);
      let diff = angleToPlayer - curAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const maxTurn = 0.72 * dt;
      const nextAngle = curAngle + Math.max(-maxTurn, Math.min(maxTurn, diff));
      const spd = Math.hypot(e.vx, e.vy) || 348;
      e.vx = Math.cos(nextAngle) * spd;
      e.vy = Math.sin(nextAngle) * spd;
      e.x = Math.max(world.arenaBounds.minX + 18, Math.min(world.arenaBounds.maxX - 18, e.x + e.vx * dt));
      e.y = Math.max(world.arenaBounds.minY + 18, Math.min(world.arenaBounds.maxY - 18, e.y + e.vy * dt));
      e.angle = nextAngle;

      if (Math.random() < dt * 16) {
        spawnParticle(
          world,
          e.x - Math.cos(nextAngle) * 10,
          e.y - Math.sin(nextAngle) * 10,
          -e.vx * 0.18,
          -e.vy * 0.18,
          2.0,
          0.2,
          '#C4B5FD',
          0.9,
          'spark'
        );
      }

      e.dashTimer = Math.max(0, (e.dashTimer ?? 0.8) - dt);
      if (e.dashTimer <= 0) {
        e.dashState = 'dodge';
        e.dashTimer = 0.65;
        e.orbitDir = -e.orbitDir;
        const fresh = pickStandoffPoint(world, e.x, e.y, 200, 260);
        e.targetX = fresh.x;
        e.targetY = fresh.y;
      }
    } else {
      // Bank outward to a fresh perch on a new bearing around Barnaby for the next dive
      const bankX = e.targetX;
      const bankY = e.targetY;
      const dx = bankX - e.x;
      const dy = bankY - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      e.vx += ((dx / dist) * 232 - e.vx) * Math.min(1, 4.6 * dt);
      e.vy += ((dy / dist) * 232 - e.vy) * Math.min(1, 4.6 * dt);
      e.x = Math.max(world.arenaBounds.minX + 24, Math.min(world.arenaBounds.maxX - 24, e.x + e.vx * dt));
      e.y = Math.max(world.arenaBounds.minY + 24, Math.min(world.arenaBounds.maxY - 24, e.y + e.vy * dt));
      e.angle = Math.atan2(e.vy, e.vx);

      e.dashTimer = Math.max(0, (e.dashTimer ?? 0.65) - dt);
      if (e.dashTimer <= 0) {
        e.dashState = 'approach';
        e.dashTimer = 0.48 + Math.random() * 0.45;
      }
    }

    return 'keep';
  },

  drawUnderlay(ctx, e, totalTime) {
    if (e.dashState !== 'telegraph' || e.telegraphTimer <= 0) return;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.telegraphAngle);
    const pulse = 0.55 + 0.4 * Math.sin(totalTime * 28);
    ctx.strokeStyle = `rgba(253, 224, 71, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 2.0;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(135, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const spawnS = e.stateTimer < 0.25 ? 0.65 + (e.stateTimer / 0.25) * 0.35 : 1;
    const hitT = Math.min(1, Math.max(0, e.hitFlash / 0.08));
    const jitterX = hitT > 0 ? Math.sin(totalTime * 75 + e.id) * 2.5 * hitT : 0;
    const scaleX = 1 + 0.07 * hitT;
    const scaleY = 1 - 0.06 * hitT;
    const buzz = Math.sin(totalTime * 26 + e.id) * 0.06;

    ctx.rotate(e.angle - Math.PI / 2 + buzz);
    ctx.translate(jitterX, 0);
    ctx.scale(spawnS * scaleX, spawnS * scaleY);

    const drawW = e.isMiniboss ? 68 : e.isElite ? 44 : 36;
    const drawH = drawW * aspect;
    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;

    const miteFrame =
      e.dashState === 'lunge' || (e.recoilTimer ?? 0) > 0
        ? 2
        : Math.floor(totalTime * 16 + e.id) % 2;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false, false, miteFrame);
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E1B4B';
    ctx.strokeStyle = '#F5B041';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-9, -10);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-9, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = e.dashState === 'telegraph' ? '#FEF08A' : '#A78BFA';
    ctx.beginPath();
    ctx.arc(3, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  },
};

// ==================== DEEP ENDLESS DARK SWARM 2: ECLIPSE LOCUST ====================
// Synchronized cross-screen sinusoidal ribbon swarmers (Depth 21+). Stream across the sky
// in packs of 10-16, wrap cleanly across left<->right flanks to force lateral lane weaves,
// and shed sparse slow void_star spores. Rendered via crisp layered 1930s gouache Canvas craft.

export const voidLocustHandler: EnemyArchetypeHandler = {
  kind: 'void_locust',
  isBoss: false,
  isSwarmUnit: true,
  triggerProcCoeff: 0.3,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: (isElite, isMiniboss) => (isMiniboss ? 28 : isElite ? 17 : 14),
  getScoreValue: (isElite, isMiniboss) => (isMiniboss ? 1200 : isElite ? 115 : 46),
  getBaseDropChance: () => 0,
  getInitialFireCooldown: () => 0.85 + Math.random() * 0.75,

  initSpawn({ edge, forcedPos }) {
    if (forcedPos) {
      return {
        x: forcedPos.x,
        y: forcedPos.y,
        vx: 240,
        vy: 0,
        targetX: WORLD_W - 80,
        targetY: forcedPos.y,
      };
    }
    const fromRight = edge === 'right';
    const laneY = 145 + Math.random() * 240;
    return {
      x: fromRight ? WORLD_W + 24 : -24,
      y: laneY,
      vx: fromRight ? -268 : 268,
      vy: 0,
      targetX: fromRight ? -40 : WORLD_W + 40,
      targetY: laneY,
    };
  },

  update(e, ctx, dt, _angleToPlayer, canFire) {
    const world = ctx.world;
    const p = world.player;

    const dir: 1 | -1 = e.swarmDir ?? (e.vx < 0 ? -1 : 1);
    e.swarmDir = dir;
    const ribbonIdx = e.swarmRibbonIndex ?? (e.id % 12);
    const speedX = e.isMiniboss ? 285 : 264;
    const waveFreq = 3.2;
    const waveAmp = 135;

    // Synchronized sinusoidal ribbon flow gently biased toward Barnaby's altitude on wraps
    const baseY = e.targetY || 240;
    const waveVy = Math.cos(e.stateTimer * waveFreq + ribbonIdx * 0.34) * waveAmp;
    const driftVy = (baseY - e.y) * 1.15;

    e.vx = dir * speedX;
    e.vy = waveVy + driftVy;
    e.x += e.vx * dt;
    e.y = Math.max(46, Math.min(WORLD_H - 54, e.y + e.vy * dt));
    e.angle = Math.atan2(e.vy, e.vx);

    // Clean wrap-around across left <-> right arena borders, stepping into Barnaby's lane band
    if (dir > 0 && e.x > WORLD_W + 36) {
      e.swarmWrapCount = (e.swarmWrapCount ?? 0) + 1;
      e.swarmDir = -1;
      e.x = WORLD_W + 28;
      const laneBand = Math.max(115, Math.min(WORLD_H - 135, p.y + ((ribbonIdx % 5) - 2) * 34));
      e.targetY = laneBand;
      e.y = laneBand;
    } else if (dir < 0 && e.x < -36) {
      e.swarmWrapCount = (e.swarmWrapCount ?? 0) + 1;
      e.swarmDir = 1;
      e.x = -28;
      const laneBand = Math.max(115, Math.min(WORLD_H - 135, p.y + ((ribbonIdx % 5) - 2) * 34));
      e.targetY = laneBand;
      e.y = laneBand;
    }

    // Subtle violet wing-wake shimmer
    if (Math.random() < dt * 7) {
      spawnParticle(
        world,
        e.x - Math.cos(e.angle) * 12,
        e.y - Math.sin(e.angle) * 12,
        -e.vx * 0.12,
        -e.vy * 0.12,
        1.8,
        0.22,
        '#FDE68A',
        0.92,
        'dot'
      );
    }

    // Staggered sparse void_star spores so the ribbon creates readable dodge trails without spam
    e.fireCooldown -= dt;
    if (
      canFire &&
      e.fireCooldown <= 0 &&
      e.x > 48 &&
      e.x < WORLD_W - 48 &&
      e.y > 40 &&
      e.y < WORLD_H - 40
    ) {
      e.fireCooldown = e.isMiniboss ? 0.95 : 1.95 + (ribbonIdx % 4) * 0.22;
      const atk = getScaledEnemyAttack('void_locust_spore', e.level, e.isElite);
      const aim = Math.atan2(p.y - e.y, p.x - e.x);
      spawnEnemyBullet(
        world,
        e.x,
        e.y,
        aim,
        172,
        ENEMY_BULLET_RADII.void_star,
        'void_star',
        atk,
        4.4
      );
    }

    return 'keep';
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const spawnS = e.stateTimer < 0.25 ? 0.65 + (e.stateTimer / 0.25) * 0.35 : 1;
    const hitT = Math.min(1, Math.max(0, e.hitFlash / 0.08));
    const jitterX = hitT > 0 ? Math.sin(totalTime * 75 + e.id) * 2.5 * hitT : 0;
    const wingBeat = Math.sin(totalTime * 28 + e.id * 0.7) * 0.06;
    const scaleX = (1 + 0.07 * hitT) * (1 + wingBeat);
    const scaleY = (1 - 0.06 * hitT) * (1 - wingBeat * 0.5);

    ctx.rotate(e.angle - Math.PI / 2);
    ctx.translate(jitterX, 0);
    ctx.scale(spawnS * scaleX, spawnS * scaleY);

    const drawW = e.isMiniboss ? 74 : e.isElite ? 48 : 40;
    const drawH = drawW * aspect;
    const ox = -drawW * sprite.pivotX;
    const oy = -drawH * sprite.pivotY;

    const locustFrame =
      e.dashState === 'lunge' || (e.recoilTimer ?? 0) > 0
        ? 2
        : Math.floor(totalTime * 16 + e.id) % 2;
    drawUnitSpriteWithFlash(ctx, sprite, ox, oy, drawW, drawH, e.hitFlash, false, false, locustFrame);
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.rotate(e.angle);
    drawEclipseLocustCraft(ctx, e, flash, e.stateTimer);
  },
};

function drawEclipseLocustCraft(
  ctx: CanvasRenderingContext2D,
  e: { isElite: boolean; isMiniboss?: boolean; id: number },
  flash: boolean,
  totalTime: number
): void {
  const s = e.isMiniboss ? 1.85 : e.isElite ? 1.24 : 1.0;
  const wingBeat = Math.sin(totalTime * 28 + e.id * 0.7) * 0.22;

  ctx.save();
  ctx.scale(s, s);

  // 1. Translucent stained-glass violet-gold swept locust wings (upper & lower pair)
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * (0.26 + wingBeat));
    ctx.fillStyle = flash ? '#FFFFFF' : 'rgba(139, 92, 246, 0.72)';
    ctx.strokeStyle = flash ? '#FFFFFF' : '#FDE68A';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(3, side * 3);
    ctx.quadraticCurveTo(-5, side * 19, -17, side * 14);
    ctx.quadraticCurveTo(-12, side * 7, -3, side * 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Fine brass wing vein
    if (!flash) {
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.55)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(1, side * 4);
      ctx.lineTo(-13, side * 12);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Tapered obsidian-iron feline locust fuselage with dark ink outline
  ctx.fillStyle = flash ? '#FFFFFF' : '#181426';
  ctx.strokeStyle = flash ? '#FFFFFF' : '#09090E';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.quadraticCurveTo(8, -6.5, -6, -5.2);
  ctx.lineTo(-15, 0);
  ctx.lineTo(-6, 5.2);
  ctx.quadraticCurveTo(8, 6.5, 16, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // 3. Kintsugi tarnished-gold dorsal spine & swept cat-ear crest
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-12, 0);
    ctx.stroke();

    // Swept pointed brass cat ears behind prow
    ctx.fillStyle = '#B45309';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(8, side * 3.5);
      ctx.lineTo(2, side * 7.8);
      ctx.lineTo(1, side * 3.2);
      ctx.closePath();
      ctx.fill();
    }

    // 4. Glowing golden-violet cat-eye prow visor
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.ellipse(9.2, -2.1, 2.3, 1.1, 0.25, 0, Math.PI * 2);
    ctx.ellipse(9.2, 2.1, 2.3, 1.1, -0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
