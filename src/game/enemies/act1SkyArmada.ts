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
  drawMuzzleFlash,
  drawSpinningPropBlur,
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
  initSpawn: ({ world, edge, forcedPos, anchorBearing }) =>
    initStandardEdgeSpawn(world, edge, forcedPos, 146 + Math.random() * 115, anchorBearing),

  update(e, ctx, dt, angleToPlayer, canFire) {
    const isMiniCharging = Boolean(e.isMiniboss && e.telegraphTimer > 0);
    if (isMiniCharging) {
      e.vx *= 0.86;
      e.vy *= 0.86;
    } else {
      const desiredX = Math.max(
        ctx.world.arenaBounds.minX + 70,
        Math.min(
          ctx.world.arenaBounds.maxX - 70,
          e.targetX +
            Math.sin(e.stateTimer * (e.isMiniboss ? 1.35 : 1.05) * e.orbitDir) *
              (e.isMiniboss ? 200 : 135)
        )
      );
      const desiredY = Math.max(ctx.world.arenaBounds.minY + 96, e.targetY + Math.sin(e.stateTimer * 0.7) * 18);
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
    e.x = clampArenaX(ctx.world, e.stateTimer, e.x + e.vx * dt, 0.65, 40, e.x);
    e.y = clampArenaY(ctx.world, e.stateTimer, e.y + e.vy * dt, 0.65, 40, 50, e.y);
    e.angle = isMiniCharging ? e.telegraphAngle : angleToPlayer;

    if (canFire && isInsideArena(ctx.world, e.x, e.y, 24)) {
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
        const leadSpd = Math.min(275, 225 + e.level * 2.0);
        // Track Barnaby with mild velocity lead during first half of miniboss charge, then lock cleanly
        if (e.isMiniboss && e.telegraphTimer > 0.16) {
          e.telegraphAngle = computeLeadAngle(e, ctx.world, leadSpd, 0.55);
        }
      }
      if (e.fireCooldown <= 0) {
        e.fireCooldown = e.isMiniboss
          ? Math.max(0.95, 1.32 - e.level * 0.04)
          : Math.max(1.35, 2.05 - ctx.world.wave * 0.08);
        // Mild velocity lead on regular pellets so straight-line gliding across the open arena gets punished
        const base = e.isMiniboss
          ? e.telegraphAngle
          : computeLeadAngle(e, ctx.world, Math.min(248, 192 + e.level * 2.0), 0.5);
        e.telegraphTimer = 0;
        const spd = Math.min(
          e.isMiniboss ? 275 : 248,
          (e.isMiniboss ? 225 : 192) + e.level * 2.0
        );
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
              spd + 32,
              ENEMY_BULLET_RADII.crimson_orb,
              'crimson_orb',
              atk
            );
          }
        } else if (e.isElite || e.isTier2) {
          const isVoid = Boolean(e.isTier2);
          const shotStyle: EnemyBulletStyle = isVoid ? 'void_shard' : 'crimson_orb';
          const offsets = e.isElite && isVoid ? [-0.24, -0.08, 0.08, 0.24] : [-0.16, 0, 0.16];
          for (const off of offsets) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base + off) * 20,
              e.y + Math.sin(base + off) * 20,
              base + off,
              spd + (isVoid ? 22 : 0),
              ENEMY_BULLET_RADII[shotStyle],
              shotStyle,
              atk
            );
          }
          if (e.isElite && isVoid) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base) * 16,
              e.y + Math.sin(base) * 16,
              base,
              spd * 0.86,
              ENEMY_BULLET_RADII.void_orb,
              'void_orb',
              atk
            );
          }
        } else {
          e.spiralAngle += 1;
          const offsets = Math.floor(e.spiralAngle) % 2 === 1 ? [0] : [-0.09, 0.09];
          for (const off of offsets) {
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
    const isFiring = (e.recoilTimer ?? 0) > 0 || e.telegraphTimer > 0;
    const frameIdx = isFiring ? 2 : Math.abs(e.vx) > 32 ? 0 : 1;
    const flipX = !isFiring && e.vx > 32;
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
      frameIdx,
      flipX
    );

    // Spinning brass collar propeller blur at nose
    drawSpinningPropBlur(ctx, 0, oy + drawH * 0.9, drawW * 0.16, totalTime, e.id * 2.1, 52);

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(
        ctx,
        0,
        oy + drawH * 0.88,
        rec.flashFrac,
        e.isTier2 ? '#C084FC' : '#F59E0B',
        e.isMiniboss ? 13 : 9
      );
    }

    if (e.telegraphTimer > 0) {
      const chargeScale = e.isMiniboss ? 1 + (1 - Math.min(1, e.telegraphTimer / 0.42)) * 0.5 : 1;
      ctx.fillStyle = e.isTier2 ? '#E879F9' : '#FDE047';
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



/** Calico Yarn-Snare Ring tuning (gentle Act 1 introduction of the notched ring-mine family). */
const CALICO_SNARE = {
  maxActivePerBomber: 1,
  /** Shared across the whole pack so stacked rings always leave a readable way out. */
  maxActiveTotal: 2,
  telegraphSec: 1.25,
  startRadius: 40,
  /** Small safe eye right in the very middle of the ring (clears startRadius - ringThickness/2 - PLAYER_HITBOX_RADIUS). */
  centerSafeRadius: 26,
  maxRadius: 175,
  maxRadiusElite: 205,
  expandSpeed: 95,
  ringThickness: 10,
  gapHalfAngle: 0.72, // ~82° walkable notch (oracle uses 52°)
  gapHalfAngleElite: 0.6, // ~69° walkable notch for elite
  gapOffset: 0.86, // notch sits just off Barnaby's straight line, so AFK gets clipped while a short nudge enters the gap
  standoffFromPlayer: 92,
  /** Seconds of Barnaby's velocity to lead the mine by (ring reaches him ~1.8s after the drop). */
  leadSec: 1.2,
} as const;

function dropCalicoYarnSnare(
  e: EnemyUnit,
  world: EngineWorldState,
  atk: { damage: number; accuracy: number }
): void {
  let active = 0;
  let activeTotal = 0;
  for (const m of world.haloMines) {
    if (m.ownerEnemyId === e.id) active += 1;
    if (m.ownerKind === 'calico_bomber') activeTotal += 1;
  }
  if (active >= CALICO_SNARE.maxActivePerBomber || activeTotal >= CALICO_SNARE.maxActiveTotal) return;
  const p = world.player;
  const ab = world.arenaBounds;
  // Seat the mine a short step from Barnaby, on the bomber's side, so the ring sweeps through him.
  const fromP = Math.atan2(e.y - p.y, e.x - p.x);
  const mx = Math.max(ab.minX + 60, Math.min(ab.maxX - 60, p.x + p.vx * CALICO_SNARE.leadSec + Math.cos(fromP) * CALICO_SNARE.standoffFromPlayer));
  const my = Math.max(ab.minY + 60, Math.min(ab.maxY - 60, p.y + p.vy * CALICO_SNARE.leadSec + Math.sin(fromP) * CALICO_SNARE.standoffFromPlayer));
  const leadX = p.x + p.vx * CALICO_SNARE.leadSec;
  const leadY = p.y + p.vy * CALICO_SNARE.leadSec;
  const toPlayer = Math.atan2(leadY - my, leadX - mx);
  world.haloMines.push({
    ownerEnemyId: e.id,
    ownerKind: 'calico_bomber',
    x: mx,
    y: my,
    currentRadius: CALICO_SNARE.startRadius,
    centerSafeRadius: CALICO_SNARE.centerSafeRadius,
    maxRadius: e.isElite ? CALICO_SNARE.maxRadiusElite : CALICO_SNARE.maxRadius,
    expandSpeed: CALICO_SNARE.expandSpeed,
    ringThickness: CALICO_SNARE.ringThickness,
    gapAngle: toPlayer + e.orbitDir * CALICO_SNARE.gapOffset,
    gapHalfAngle: e.isElite ? CALICO_SNARE.gapHalfAngleElite : CALICO_SNARE.gapHalfAngle,
    age: 0,
    telegraphSec: CALICO_SNARE.telegraphSec,
    damage: atk.damage,
    accuracy: atk.accuracy,
    isBoss: Boolean(e.isMiniboss),
  });
  spawnBlastRing(world, mx, my, CALICO_SNARE.startRadius, '#F5B041', false);
}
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
  initSpawn: ({ world, edge, forcedPos, anchorBearing }) =>
    initStandardEdgeSpawn(world, edge, forcedPos, 105 + Math.random() * 105, anchorBearing),

  update(e, ctx, dt, angleToPlayer, canFire) {
    const dy = e.targetY - e.y;
    e.vy = Math.abs(dy) > 4 ? Math.max(-75, Math.min(85, dy * 2.0)) : 0;
    const cruiseSpeed = e.isMiniboss ? 92 : 68;
    if (Math.abs(dy) < 28) {
      e.vx = e.orbitDir * cruiseSpeed;
      if (e.x < ctx.world.arenaBounds.minX + 110) e.orbitDir = 1;
      if (e.x > ctx.world.arenaBounds.maxX - 110) e.orbitDir = -1;
    } else {
      e.vx = Math.max(-85, Math.min(85, (e.targetX - e.x) * 1.8));
    }
    e.x = clampArenaX(ctx.world, e.stateTimer, e.x + e.vx * dt, 0.75, 60, e.x);
    e.y += e.vy * dt;
    e.angle = angleToPlayer;

    if (canFire && isInsideArena(ctx.world, e.x, e.y, 30)) {
      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0) {
        e.fireCooldown = e.isMiniboss
          ? Math.max(0.95, 1.32 - e.level * 0.05)
          : Math.max(1.35, 2.05 - ctx.world.wave * 0.08);
        const spd = Math.min(
          e.isMiniboss ? 265 : 245,
          (e.isMiniboss ? 215 : 196) + e.level * 2.0
        );
        const base = computeLeadAngle(e, ctx.world, spd, e.isMiniboss ? 0.72 : 0.84);
        const atk = getScaledEnemyAttack('calico_bomb', e.level, e.isElite || Boolean(e.isMiniboss));
        const isVoid = Boolean(e.isTier2);
        const yarnStyle: EnemyBulletStyle = isVoid ? 'void_shard' : 'amber_yarn';

        // Yarn-Snare Ring (replaces the old splitting flak canister, see Brief 03 / BACKLOG §9):
        // the bomber drops a yarn mine just short of Barnaby. It arms visibly, then releases ONE
        // expanding ring with a walkable notch offset from his straight line. One read: step into
        // the gap (or out-range it). Introduces the Eternal Light halo-mine family gently in Act 1.
        dropCalicoYarnSnare(e, ctx.world, atk);

        if (e.isMiniboss) {
          // Ironclad Calico Heavy: 7-yarn predictive fan + offset 8-way radial ring (plus the snare above)
          e.spiralAngle += 1;
          for (let k = -3; k <= 3; k += 1) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base) * 18 + k * 6,
              e.y + Math.sin(base) * 18,
              base + k * 0.14,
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
              e.y,
              a,
              spd * 0.74,
              ENEMY_BULLET_RADII.amber_yarn,
              'amber_yarn',
              atk
            );
          }
        } else {
          // Lead shot on Barnaby's predicted line plus a bracketing pair (same count as the old flak carpet)
          const offs = e.isElite ? [-0.24, -0.12, 0, 0.12, 0.24] : [-0.12, 0, 0.12];
          for (const off of offs) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base) * 16 + Math.sign(off) * 10,
              e.y + Math.sin(base) * 16,
              base + off,
              spd * (off > 0 ? 1.02 : off < 0 ? 0.9 : 1.06),
              ENEMY_BULLET_RADII[yarnStyle],
              yarnStyle,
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
    const frameIdx =
      (e.recoilTimer ?? 0) > 0 || e.telegraphTimer > 0
        ? 2
        : Math.sin(totalTime * 6.5 + e.id) > 0.15
          ? 0
          : 1;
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
      frameIdx
    );

    // Twin port & starboard spinning bomber wing propellers
    const propX = drawW * 0.27;
    const propY = oy + drawH * 0.72;
    drawSpinningPropBlur(ctx, -propX, propY, drawW * 0.13, totalTime, e.id, 48);
    drawSpinningPropBlur(ctx, propX, propY, drawW * 0.13, totalTime, e.id + 1.9, 48);

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(
        ctx,
        0,
        oy + drawH * 0.88,
        rec.flashFrac,
        e.isTier2 ? '#C084FC' : '#FB923C',
        e.isMiniboss ? 15 : 11
      );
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
  initSpawn: ({ world, edge, forcedPos, anchorBearing }) =>
    initStandardEdgeSpawn(world, edge, forcedPos, 78 + Math.random() * 75, anchorBearing),

  update(e, ctx, dt, angleToPlayer, canFire) {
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
    e.x = clampArenaX(ctx.world, e.stateTimer, e.x + e.vx * dt, 0.75, 56, e.x);
    e.y = clampArenaY(ctx.world, e.stateTimer, e.y + e.vy * dt, 0.7, 46, 64, e.y);
    e.angle = e.telegraphTimer > 0 ? e.telegraphAngle : angleToPlayer;

    if (canFire && isInsideArena(ctx.world, e.x, e.y, 28)) {
      e.fireCooldown -= dt;
      const aimLockSec = e.isMiniboss ? 0.62 : e.isTier2 ? 0.46 : 0.52;
      const spd = Math.min(360, 336 + e.level * 1.1);
      if (e.fireCooldown <= aimLockSec && e.telegraphTimer === 0) {
        e.telegraphTimer = aimLockSec;
        e.telegraphAngle = angleToPlayer;
      }
      if (e.telegraphTimer > 0) {
        e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
        if (e.isMiniboss && e.telegraphTimer > 0.34) {
          e.telegraphAngle = computeLeadAngle(e, ctx.world, spd, 0.42);
        }
      }
      if (e.fireCooldown <= 0) {
        e.fireCooldown = e.isMiniboss
          ? Math.max(1.2, 1.6 - e.level * 0.05)
          : Math.max(1.75, 2.45 - ctx.world.wave * 0.07);
        const base = e.telegraphAngle;
        e.telegraphTimer = 0;
        const atk = getScaledEnemyAttack('siamese_needle', e.level, e.isElite || Boolean(e.isMiniboss));
        if (e.isMiniboss) {
          for (const off of [-0.28, -0.14, 0, 0.14, 0.28]) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base) * 24,
              e.y + Math.sin(base) * 24,
              base + off,
              off === 0 ? spd * 1.08 : spd,
              ENEMY_BULLET_RADII.magenta_needle,
              'magenta_needle',
              atk
            );
          }
        } else if (e.isElite || e.isTier2) {
          const isVoid = Boolean(e.isTier2);
          const lanceStyle: EnemyBulletStyle = isVoid ? 'void_lance' : 'magenta_needle';
          for (const off of [-0.1, 0, 0.1]) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base) * 20,
              e.y + Math.sin(base) * 20,
              base + off,
              isVoid && off === 0 ? spd * 1.06 : spd,
              ENEMY_BULLET_RADII[lanceStyle],
              lanceStyle,
              atk
            );
          }
          if (isVoid) {
            spawnEnemyBullet(
              ctx.world,
              e.x + Math.cos(base) * 14,
              e.y + Math.sin(base) * 14,
              base,
              spd * 0.76,
              ENEMY_BULLET_RADII.void_shard,
              'void_shard',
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
        retargetStandoff(e, ctx.world, 115);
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
    const prog = 1 - Math.min(1, e.telegraphTimer / (e.isMiniboss ? 0.62 : e.isTier2 ? 0.46 : 0.52));
    ctx.strokeStyle = e.isTier2
      ? `rgba(216, 180, 254, ${(0.45 + prog * 0.5).toFixed(2)})`
      : projectileOutlines
        ? `rgba(248, 113, 113, ${(0.5 + prog * 0.45).toFixed(2)})`
        : `rgba(244, 63, 94, ${(0.35 + prog * 0.55).toFixed(2)})`;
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
    const frameIdx = (e.recoilTimer ?? 0) > 0 ? 2 : aiming ? 1 : 0;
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
      frameIdx
    );

    // Glinting monocle/barrel targeting reticle flare while sighting Barnaby
    if (aiming) {
      const flare = 5 + crouch * 7 + Math.sin(totalTime * 28) * 1.5;
      const my = oy + drawH * 0.86;
      ctx.save();
      ctx.translate(0, my);
      ctx.fillStyle = e.isTier2 ? 'rgba(232, 121, 249, 0.88)' : 'rgba(251, 113, 133, 0.85)';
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
      drawMuzzleFlash(
        ctx,
        0,
        oy + drawH * 0.9,
        rec.flashFrac,
        e.isTier2 ? '#C084FC' : '#FB7185',
        e.isMiniboss ? 15 : 11
      );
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

    if ((e.bossSpecialChatterCooldown ?? 0) > 0) {
      e.bossSpecialChatterCooldown = Math.max(0, (e.bossSpecialChatterCooldown ?? 0) - dt);
    }

    const isBusyInAction = e.telegraphTimer > 0 || (e.bossStreamTimer ?? 0) > 0;
    if (nextPhase > e.phase && !isBusyInAction) {
      e.phase = nextPhase;
      e.telegraphTimer = 0;
      e.bossStreamTimer = 0;
      e.bossStepIndex = 0;
      e.bossLullTimer = 1.2;
      e.fireCooldown = 0.25;
      soundEngine.playBossHorn();
      world.shakeMagnitude = 9;
      spawnFloatingText(
        world,
        e.x,
        e.y + 72,
        e.isTier2
          ? e.phase === 2
            ? 'Phase 2 · Eclipse Broadside!'
            : 'Phase 3 · Void Dreadnought!'
          : e.phase === 2
            ? 'Phase 2 · Full Throttle!'
            : 'Phase 3 · Pickelhaube Overdrive!',
        e.isTier2 ? '#E879F9' : '#F5B041',
        1.32
      );
      spawnExplosionParticles(world, e.x - 42, e.y + 12, e.isTier2 ? '#C084FC' : '#FEF3C7', 8);
      spawnExplosionParticles(world, e.x + 42, e.y + 12, e.isTier2 ? '#C084FC' : '#FEF3C7', 8);
    }

    const isChargingBall = e.telegraphTimer > 0;
    const isStreaming = (e.bossStreamTimer ?? 0) > 0;
    const isLull = (e.bossLullTimer ?? 0) > 0;
    const cruiseAmp = isChargingBall || isStreaming ? 155 : isLull ? 220 : 315;
    const desiredX = WORLD_W * 0.5 + Math.sin(e.stateTimer * 0.58) * cruiseAmp;
    const desiredY = (isChargingBall ? 140 : 148) + Math.sin(e.stateTimer * 1.1) * 20;
    const prevX = e.x;
    const prevY = e.y;
    const followSpeed = isChargingBall || isStreaming ? 1.15 : 2.0;
    e.x += (desiredX - e.x) * Math.min(1, followSpeed * dt);
    e.y += (desiredY - e.y) * Math.min(1, 2.0 * dt);
    e.vx = (e.x - prevX) / Math.max(0.001, dt);
    e.vy = (e.y - prevY) / Math.max(0.001, dt);
    e.angle = Math.PI / 2 + Math.cos(e.stateTimer * 0.58) * (isChargingBall ? 0.04 : 0.08);

    if (e.y < 60) return 'keep';

    const prowX = e.x;
    const prowY = e.y + 46;

    // 1. Intentional boiler-vent lull between heavy phases & after signature attacks
    if ((e.bossLullTimer ?? 0) > 0) {
      e.bossLullTimer = Math.max(0, (e.bossLullTimer ?? 0) - dt);
      if (Math.random() < dt * 14) {
        const side = Math.random() < 0.5 ? -1 : 1;
        spawnParticle(
          world,
          e.x + side * 62,
          e.y + 8,
          side * (45 + Math.random() * 45),
          -18 - Math.random() * 24,
          4.5 + Math.random() * 3.5,
          0.42,
          '#E7E5E4',
          0.92,
          'smoke'
        );
      }
      return 'keep';
    }

    // 1b. T2 Signature Continuous Eclipse Broadside Stream (active-following shifting corridor!)
    if ((e.bossStreamTimer ?? 0) > 0) {
      e.bossStreamTimer = Math.max(0, (e.bossStreamTimer ?? 0) - dt);
      e.bossStreamTick = (e.bossStreamTick ?? 0) - dt;
      if ((e.bossStreamTick ?? 0) <= 0) {
        const isFlagship = e.level >= 80;
        e.bossStreamTick = isFlagship ? 0.14 : 0.16;
        e.recoilTimer = 0.09;
        const dir = e.bossStreamDir ?? 1;
        const curSweep = (e.bossStreamAngle ?? 0) + dir * (isFlagship ? 0.14 : 0.12);
        e.bossStreamAngle = curSweep;
        const spreadAtk = getScaledEnemyAttack('boss_spread', e.level);
        const heavyAtk = getScaledEnemyAttack('boss_heavy', e.level);
        const gapAngle = (e.bossAimAxis ?? Math.PI * 0.5) + Math.sin(curSweep) * 0.52;
        const laneHalfGap = isFlagship ? 0.22 : 0.25;
        // Twin lateral triple-barrel turrets fire continuous sweeping curtains bracketing a moving safe lane
        for (const side of [-1, 1]) {
          const gunX = e.x + side * 70;
          const gunY = e.y + 18;
          for (let k = 0; k < 2; k += 1) {
            const a = gapAngle + side * (laneHalfGap + k * 0.24);
            const style: EnemyBulletStyle = k === 0 ? 'void_star' : 'void_shard';
            spawnEnemyBullet(
              world,
              gunX,
              gunY,
              a,
              215 + k * 28,
              ENEMY_BULLET_RADII[style],
              style,
              k === 0 ? heavyAtk : spreadAtk,
              4.6
            );
          }
        }
      }
      if ((e.bossStreamTimer ?? 0) === 0) {
        e.fireCooldown = 0.42;
      }
      return 'keep';
    }

    // 2. Signature Special Attack: Telegraphed Colossal Imperial Yarn-Ball Cannon!
    if (e.telegraphTimer > 0) {
      const totalDur = Math.max(0.4, e.bossSpecialTelegraphMax ?? 0.88);
      const prevTimer = e.telegraphTimer;
      e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
      const progress = 1 - e.telegraphTimer / totalDur;

      // Track Barnaby briskly for the first 34% of charge, then LOCK lane for honest reaction window!
      if (progress < 0.34) {
        const rawAim = Math.atan2(world.player.y - prowY, world.player.x - prowX);
        e.telegraphAngle = steerAngleToward(e.telegraphAngle, rawAim, 3.2 * dt);
      }

      // Phase 2/3 mid-charge flanking wing curtain so Barnaby weaves while clearing the Yarn-Ball lane
      const curtainMark = totalDur * 0.46;
      if (e.phase >= 2 && prevTimer > curtainMark && e.telegraphTimer <= curtainMark) {
        const spreadAtk = getScaledEnemyAttack('boss_spread', e.level);
        const curtainStyle: EnemyBulletStyle = e.isTier2 ? 'void_shard' : 'amber_yarn';
        for (const side of [-1, 1]) {
          const gunX = e.x + side * 68;
          const gunY = e.y + 18;
          for (const off of [0.34, 0.58]) {
            spawnEnemyBullet(
              world,
              gunX,
              gunY,
              e.telegraphAngle + side * off,
              186,
              ENEMY_BULLET_RADII[curtainStyle],
              curtainStyle,
              spreadAtk,
              4.6
            );
          }
        }
      }

      // Charging steam & ember draw-in around prow muzzle
      if (Math.random() < dt * 34) {
        const sparkAng = Math.random() * Math.PI * 2;
        const dist = 42 + Math.random() * 58;
        spawnParticle(
          world,
          prowX + Math.cos(sparkAng) * dist,
          prowY + Math.sin(sparkAng) * dist,
          -Math.cos(sparkAng) * 135,
          -Math.sin(sparkAng) * 135,
          3.0 + progress * 2.6,
          0.22,
          progress >= 0.34 ? '#FEF08A' : '#FB923C',
          0.95,
          'spark'
        );
      }

      if (e.telegraphTimer === 0) {
        const isFlagship = Boolean(e.isTier2 && e.level >= 80);
        const ballRadius = e.bossSpecialRadius ?? 168;
        const ballSpeed = e.phase === 3 ? 405 : e.phase === 2 ? 375 : 345;
        const ballAtk = getScaledEnemyAttack('boss_mega_ball', e.level);
        const launchAngle = e.telegraphAngle;

        if (isFlagship && e.phase >= 2) {
          // D-45 Eclipse Flagship signature: Twin Converging Eclipse Yarn-Balls bracketing a crisp weave corridor!
          const twinR = Math.round(ballRadius * 0.72);
          for (const side of [-1, 1]) {
            const twinA = launchAngle + side * 0.29;
            spawnEnemyBullet(
              world,
              prowX + side * 38 + Math.cos(twinA) * 20,
              prowY + Math.sin(twinA) * 20,
              twinA,
              ballSpeed * 0.96,
              twinR,
              'giant_yarn_ball',
              ballAtk,
              6.0,
              undefined,
              undefined,
              true
            );
          }
        } else {
          spawnEnemyBullet(
            world,
            prowX + Math.cos(launchAngle) * 26,
            prowY + Math.sin(launchAngle) * 26,
            launchAngle,
            ballSpeed,
            ballRadius,
            'giant_yarn_ball',
            ballAtk,
            6.0,
            undefined,
            undefined,
            true
          );
        }

        if (e.isTier2) {
          // Void-Touched Baron twist: twin flanking Void-Lance escort rails + staggered shard-wake flanks!
          const escortAtk = getScaledEnemyAttack('boss_heavy', e.level);
          const wakeAtk = getScaledEnemyAttack('boss_spread', e.level);
          for (const side of [-1, 1]) {
            spawnEnemyBullet(
              world,
              prowX + Math.cos(launchAngle + side * 0.4) * 26,
              prowY + Math.sin(launchAngle + side * 0.4) * 26,
              launchAngle + side * 0.4,
              ballSpeed * 0.94,
              ENEMY_BULLET_RADII.void_lance,
              'void_lance',
              escortAtk,
              5.0
            );
            spawnEnemyBullet(
              world,
              e.x + side * 68,
              e.y + 18,
              launchAngle + side * 0.24,
              220,
              ENEMY_BULLET_RADII.void_shard,
              'void_shard',
              wakeAtk,
              4.8
            );
          }
        }

        soundEngine.playGiantCannonBoom();
        e.recoilTimer = 0.28;
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 13.5);
        spawnBlastRing(world, prowX, prowY, ballRadius * 0.95, e.isTier2 ? '#C084FC' : '#F5B041', false);
        spawnExplosionParticles(world, prowX, prowY, e.isTier2 ? '#A855F7' : '#FB923C', 22);
        spawnExplosionParticles(world, prowX, prowY, e.isTier2 ? '#F5D0FE' : '#FEF08A', 12);

        // Clean breathing space that still overlaps the rolling ball with the next beat
        e.fireCooldown = e.phase === 1 ? 0.38 : 0.42;
      }
      return 'keep';
    }

    // 3. Scripted per-phase pattern state machine
    e.fireCooldown -= dt;
    if (e.fireCooldown <= 0) {
      const isVoid = Boolean(e.isTier2);
      const diamondStyle: EnemyBulletStyle = isVoid ? 'void_star' : 'boss_diamond';
      const orbStyle: EnemyBulletStyle = isVoid ? 'void_orb' : 'crimson_orb';
      const yarnStyle: EnemyBulletStyle = isVoid ? 'void_shard' : 'amber_yarn';
      const needleStyle: EnemyBulletStyle = isVoid ? 'void_lance' : 'magenta_needle';
      const spreadAtk = getScaledEnemyAttack('boss_spread', e.level);
      const heavyAtk = getScaledEnemyAttack('boss_heavy', e.level);
      const aimedAngle = Math.atan2(world.player.y - prowY, world.player.x - prowX);
      const step = e.bossStepIndex ?? 0;

      const startImperialYarnBall = (
        telegraphSec: number,
        radius: number
      ): void => {
        const castIdx = e.bossSpecialChatterCount ?? 0;
        const resolvedRadius = isVoid
          ? Math.min(234, Math.round(radius + (e.phase - 1) * 14 + castIdx * 16))
          : radius;
        e.telegraphTimer = telegraphSec;
        e.bossSpecialTelegraphMax = telegraphSec;
        e.bossSpecialRadius = resolvedRadius;
        e.telegraphAngle = aimedAngle;
        soundEngine.playGiantCannonCharge();

        spawnFloatingText(
          world,
          e.x,
          e.y + 70,
          isVoid
            ? castIdx >= 2
              ? 'COLOSSAL ECLIPSE BALL!'
              : 'ECLIPSE YARN-BALL!'
            : castIdx === 0
              ? 'TASTE MY BALL!'
              : 'IMPERIAL YARN-BALL!',
          isVoid ? '#E879F9' : '#FDE047',
          1.32
        );
        if (castIdx === 0 || (e.bossSpecialChatterCooldown ?? 0) <= 0) {
          ctx.onBossSpecialChatter?.('boss_zeppelin', 'imperial_yarn_ball', castIdx);
          e.bossSpecialChatterCooldown = 9.5;
        }
        e.bossSpecialChatterCount = castIdx + 1;
      };

      if (e.phase === 1) {
        // Phase 1 ("Imperial Broadside"): 5-step scripted cycle ending in Imperial Yarn-Ball + Lull
        if (step === 0) {
          // Step 0: 7-diamond aimed spread fan
          e.fireCooldown = 0.88;
          e.recoilTimer = 0.14;
          const fan = 7;
          for (let k = 0; k < fan; k += 1) {
            const offset = (k / (fan - 1) - 0.5) * 1.18;
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimedAngle + offset,
              210,
              ENEMY_BULLET_RADII[diamondStyle],
              diamondStyle,
              spreadAtk
            );
          }
          e.bossStepIndex = 1;
        } else if (step === 1) {
          // Step 1: 6-diamond bracket + 3-orb center burst
          e.fireCooldown = 0.9;
          e.recoilTimer = 0.16;
          for (const off of [-0.54, -0.34, -0.16, 0.16, 0.34, 0.54]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimedAngle + off,
              196,
              ENEMY_BULLET_RADII[diamondStyle],
              diamondStyle,
              spreadAtk
            );
          }
          for (const off of [-0.14, 0, 0.14]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimedAngle + off,
              264,
              ENEMY_BULLET_RADII[orbStyle],
              orbStyle,
              heavyAtk
            );
          }
          e.bossStepIndex = 2;
        } else if (step === 2) {
          // Step 2: T2 launches Continuous Eclipse Broadside Stream; T1 fires twin flank broadsides
          if (isVoid) {
            e.bossStreamTimer = e.level >= 80 ? 1.55 : 1.35;
            e.bossStreamTick = 0.01;
            e.bossStreamAngle = (e.bossStreamAngle ?? 0) + 0.5;
            e.bossStreamDir = world.player.x >= e.x ? 1 : -1;
            spawnFloatingText(world, e.x, e.y + 68, 'ECLIPSE BROADSIDE STREAM!', '#E879F9', 1.24);
          } else {
            e.fireCooldown = 0.92;
            e.recoilTimer = 0.14;
            for (const side of [-1, 1]) {
              const gunX = e.x + side * 66;
              const gunY = e.y + 20;
              for (let k = 0; k < 4; k += 1) {
                const a = (e.bossAimAxis ?? Math.PI * 0.5) + side * (0.14 + k * 0.15);
                spawnEnemyBullet(
                  world,
                  gunX,
                  gunY,
                  a,
                  182 + k * 14,
                  ENEMY_BULLET_RADII[yarnStyle],
                  yarnStyle,
                  spreadAtk
                );
              }
            }
          }
          e.bossStepIndex = 3;
        } else if (step === 3) {
          // Step 3: Signature Imperial Yarn-Ball!
          startImperialYarnBall(0.88, 162);
          e.bossStepIndex = 4;
        } else {
          // Step 4: Boiler-vent breathing lull before looping
          e.bossLullTimer = 1.15;
          e.fireCooldown = 0.35;
          e.bossStepIndex = 0;
        }
      } else if (e.phase === 2) {
        // Phase 2 ("Full-Throttle Turbine"): Pinwheels -> Twin-Turret Gate -> Yarn-Ball -> Flank Spread -> Lull
        if (step <= 2) {
          e.fireCooldown = 0.68;
          e.recoilTimer = 0.12;
          e.spiralAngle += 0.32;
          const spokes = 8;
          for (let s = 0; s < spokes; s += 1) {
            const a = e.spiralAngle + (s / spokes) * Math.PI * 2;
            spawnEnemyBullet(
              world,
              e.x,
              e.y + 10,
              a,
              184,
              ENEMY_BULLET_RADII[yarnStyle],
              yarnStyle,
              spreadAtk
            );
          }
          if (step === 1) {
            const leadAim = computeLeadAngle(e, world, 265, 0.55);
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimedAngle,
              274,
              ENEMY_BULLET_RADII[orbStyle],
              orbStyle,
              heavyAtk
            );
            if (Math.abs(leadAim - aimedAngle) > 0.05) {
              spawnEnemyBullet(
                world,
                prowX,
                prowY,
                leadAim,
                252,
                ENEMY_BULLET_RADII[diamondStyle],
                diamondStyle,
                spreadAtk
              );
            }
          }
          e.bossStepIndex = step + 1;
        } else if (step === 3) {
          // Step 3: T2 Continuous Eclipse Broadside Stream; T1 Twin-turret converging diamond broadsides
          if (isVoid) {
            e.bossStreamTimer = e.level >= 80 ? 1.65 : 1.42;
            e.bossStreamTick = 0.01;
            e.bossStreamAngle = (e.bossStreamAngle ?? 0) + 0.6;
            e.bossStreamDir = world.player.x >= e.x ? -1 : 1;
            spawnFloatingText(world, e.x, e.y + 68, 'ECLIPSE BROADSIDE STREAM!', '#E879F9', 1.24);
          } else {
            e.fireCooldown = 0.85;
            e.recoilTimer = 0.15;
            for (const side of [-1, 1]) {
              const gunX = e.x + side * 68;
              const gunY = e.y + 22;
              const gunAim = Math.atan2(world.player.y - gunY, world.player.x - gunX);
              for (const off of [-0.36, -0.14, 0.14, 0.36]) {
                spawnEnemyBullet(
                  world,
                  gunX,
                  gunY,
                  gunAim + off,
                  214,
                  ENEMY_BULLET_RADII[diamondStyle],
                  diamondStyle,
                  spreadAtk
                );
              }
            }
          }
          e.bossStepIndex = 4;
        } else if (step === 4) {
          // Step 4: Bigger, faster Imperial Yarn-Ball!
          startImperialYarnBall(0.8, 174);
          e.bossStepIndex = 5;
        } else if (step === 5) {
          // Step 5: Light flanking spread while the giant ball rolls downrange
          e.fireCooldown = 0.72;
          e.recoilTimer = 0.12;
          for (const off of [-0.72, -0.46, 0.46, 0.72]) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimedAngle + off,
              212,
              ENEMY_BULLET_RADII[orbStyle],
              orbStyle,
              spreadAtk
            );
          }
          e.bossStepIndex = 6;
        } else {
          // Step 6: Turbine-vent breathing lull
          e.bossLullTimer = 1.05;
          e.fireCooldown = 0.32;
          e.bossStepIndex = 0;
        }
      } else {
        // Phase 3 ("Pickelhaube Overdrive"): Counter-Helix -> Needle Broadside -> Grand Yarn-Ball -> Ring -> Lull
        if (step <= 2) {
          e.fireCooldown = 0.62;
          e.recoilTimer = 0.12;
          e.spiralAngle += 0.36;
          const spokes = 10;
          for (let s = 0; s < spokes; s += 1) {
            const a =
              (s % 2 === 0 ? e.spiralAngle : -e.spiralAngle) + (s / spokes) * Math.PI * 2;
            const isHeavyShot = s % 3 === 0;
            const style: EnemyBulletStyle = isHeavyShot ? diamondStyle : needleStyle;
            const spd = isHeavyShot ? 196 : 246;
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
          if (step === 1) {
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimedAngle,
              290,
              ENEMY_BULLET_RADII[orbStyle],
              orbStyle,
              heavyAtk
            );
          }
          e.bossStepIndex = step + 1;
        } else if (step === 3) {
          // Step 3: Crisp 5-shot aimed broadside
          e.fireCooldown = 0.78;
          e.recoilTimer = 0.16;
          for (const off of [-0.42, -0.21, 0, 0.21, 0.42]) {
            const isCenter = off === 0;
            const style: EnemyBulletStyle = isCenter ? orbStyle : needleStyle;
            spawnEnemyBullet(
              world,
              prowX,
              prowY,
              aimedAngle + off,
              isCenter ? 286 : 258,
              ENEMY_BULLET_RADII[style],
              style,
              isCenter ? heavyAtk : spreadAtk
            );
          }
          e.bossStepIndex = 4;
        } else if (step === 4) {
          // Step 4: Grand Imperial Yarn-Ball (largest & briskest!)
          startImperialYarnBall(0.72, 186);
          e.bossStepIndex = 5;
        } else if (step === 5) {
          // Step 5: Slow 8-way radial ring as ball clears center
          e.fireCooldown = 0.7;
          e.recoilTimer = 0.14;
          for (let s = 0; s < 8; s += 1) {
            const a = e.spiralAngle + (s / 8) * Math.PI * 2;
            spawnEnemyBullet(
              world,
              e.x,
              e.y + 14,
              a,
              174,
              ENEMY_BULLET_RADII[yarnStyle],
              yarnStyle,
              spreadAtk
            );
          }
          e.bossStepIndex = 6;
        } else {
          // Step 6: Overdrive boiler-vent lull
          e.bossLullTimer = 0.95;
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
    world.shakeMagnitude = 14;
    world.bossesDefeated += 1;
    if (!otherBossAlive) {
      world.runeSeals = world.runeSeals.filter((s) => !s.isVoidWell);
      clearEnemyBulletsNear(world, WORLD_W * 0.5, WORLD_H * 0.5, 2000);
    } else {
      clearEnemyBulletsNear(world, e.x, e.y, 260);
    }
    spawnFloatingText(world, e.x, e.y - 24, 'DREADNOUGHT DOWN!', '#34D399', 1.45);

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
      world.waveBannerText = 'Zeppelin Down — Fly to Collect Spoils!';
      world.waveBannerTimer = 4.0;
    } else {
      world.waveBannerText = 'One Boss Down — Finish the Remaining Boss!';
      world.waveBannerTimer = 3.2;
    }
    return true;
  },

  drawUnderlay(ctx, e, totalTime) {
    if (e.telegraphTimer <= 0) return;

    const totalDur = Math.max(0.4, e.bossSpecialTelegraphMax ?? 0.88);
    const progress = Math.max(0, Math.min(1, 1 - e.telegraphTimer / totalDur));
    const isLocked = progress >= 0.34;
    const halfW = (e.bossSpecialRadius ?? 168) * 0.95;
    const laneLen = 980;
    const prowX = e.x;
    const prowY = e.y + 46;
    const flash = isLocked ? 0.5 + 0.5 * Math.sin(totalTime * 26) : 0.25;

    ctx.save();
    ctx.translate(prowX, prowY);
    ctx.rotate(e.telegraphAngle);

    // 1. Translucent danger corridor wash matching the exact giant-ball hitbox width
    const isVoid = Boolean(e.isTier2);
    const washGrad = ctx.createLinearGradient(0, 0, laneLen, 0);
    const baseAlpha = isLocked ? 0.14 + progress * 0.14 + flash * 0.06 : 0.09 + progress * 0.09;
    washGrad.addColorStop(
      0,
      isVoid
        ? `rgba(168, 85, 247, ${(baseAlpha * 1.15).toFixed(3)})`
        : `rgba(244, 63, 94, ${(baseAlpha * 1.15).toFixed(3)})`
    );
    washGrad.addColorStop(
      0.55,
      isVoid
        ? `rgba(126, 34, 206, ${baseAlpha.toFixed(3)})`
        : `rgba(234, 88, 12, ${baseAlpha.toFixed(3)})`
    );
    washGrad.addColorStop(1, isVoid ? 'rgba(126, 34, 206, 0)' : 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = washGrad;
    ctx.fillRect(0, -halfW, laneLen, halfW * 2);

    // 2. Outer lane boundary rails (dashed while tracking, crisp glowing solid when locked!)
    ctx.strokeStyle = isLocked
      ? isVoid
        ? `rgba(245, 208, 254, ${(0.58 + flash * 0.34).toFixed(2)})`
        : `rgba(254, 240, 138, ${(0.58 + flash * 0.34).toFixed(2)})`
      : isVoid
        ? 'rgba(192, 132, 252, 0.55)'
        : 'rgba(251, 146, 60, 0.55)';
    ctx.lineWidth = isLocked ? 3.2 : 2.2;
    ctx.setLineDash(isLocked ? [18, 8] : [10, 10]);
    ctx.lineDashOffset = -totalTime * (isLocked ? 150 : 75);
    ctx.beginPath();
    ctx.moveTo(0, -halfW);
    ctx.lineTo(laneLen, -halfW);
    ctx.moveTo(0, halfW);
    ctx.lineTo(laneLen, halfW);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. Marching brass / void danger chevrons sweeping down the firing corridor
    const chevronSpacing = 128;
    const scroll = (totalTime * (isLocked ? 270 : 145)) % chevronSpacing;
    ctx.strokeStyle = isLocked
      ? isVoid
        ? `rgba(232, 121, 249, ${(0.46 + progress * 0.34).toFixed(2)})`
        : `rgba(254, 240, 138, ${(0.42 + progress * 0.34).toFixed(2)})`
      : isVoid
        ? 'rgba(192, 132, 252, 0.3)'
        : 'rgba(251, 191, 36, 0.28)';
    ctx.lineWidth = isLocked ? 4.0 : 2.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let dist = scroll + 56; dist < laneLen - 40; dist += chevronSpacing) {
      const fade = Math.max(0, 1 - dist / laneLen);
      ctx.globalAlpha = fade;
      const chevHalf = halfW * 0.52;
      ctx.beginPath();
      ctx.moveTo(dist - 22, -chevHalf);
      ctx.lineTo(dist + 16, 0);
      ctx.lineTo(dist - 22, chevHalf);
      ctx.stroke();
    }

    ctx.restore();
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const aspect = sprite.height / sprite.width;
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 5.5);
    const hit = computeHitJolt(e);
    const heaveY = Math.sin(totalTime * 2.5) * 3.8;
    const isCharging = e.telegraphTimer > 0;
    const chargeProg = isCharging
      ? Math.max(0, Math.min(1, 1 - e.telegraphTimer / Math.max(0.4, e.bossSpecialTelegraphMax ?? 0.88)))
      : 0;
    const shudder =
      (e.phaseShiftTimer ?? 0) > 0
        ? Math.sin(totalTime * 55) * 4.5
        : isCharging
          ? Math.sin(totalTime * (28 + chargeProg * 36)) * (1.2 + chargeProg * 2.6)
          : 0;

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
        e.isTier2
          ? e.phase === 3
            ? `rgba(232, 121, 249, ${pulse + 0.06})`
            : `rgba(168, 85, 247, ${pulse})`
          : e.phase === 3
            ? `rgba(244, 63, 94, ${pulse})`
            : `rgba(245, 158, 11, ${pulse})`
      );
      glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, 4, 128, 0, Math.PI * 2);
      ctx.fill();
    }

    const frameIdx =
      (e.recoilTimer ?? 0) > 0 || (e.phaseShiftTimer ?? 0) > 0
        ? 2
        : isCharging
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
      Boolean(e.isTier2),
      frameIdx
    );

    // Twin port & starboard dreadnought propeller blurs (T1 only — T2 has painted lateral turrets & rear nacelles)
    if (!e.isTier2) {
      const propSpeed = 42 + (e.phase - 1) * 16;
      drawSpinningPropBlur(ctx, -drawW * 0.34, oy + drawH * 0.62, 22, totalTime, 1.1, propSpeed);
      drawSpinningPropBlur(ctx, drawW * 0.34, oy + drawH * 0.62, 22, totalTime, 3.7, propSpeed);
    } else {
      const throb = 0.65 + 0.35 * Math.sin(totalTime * (12 + e.phase * 4));
      for (const side of [-1, 1]) {
        const nx = side * drawW * 0.16;
        const ny = oy + drawH * 0.12;
        const ng = ctx.createRadialGradient(nx, ny, 2, nx, ny, 20);
        ng.addColorStop(0, `rgba(245, 208, 254, ${(0.85 * throb).toFixed(2)})`);
        ng.addColorStop(0.55, `rgba(168, 85, 247, ${(0.45 * throb).toFixed(2)})`);
        ng.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.arc(nx, ny, 20, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Swelling crimson-brass (or Void-amethyst) Imperial Yarn-Ball charge orb at Baron's prow muzzle!
    if (isCharging) {
      const targetR = (e.bossSpecialRadius ?? 168) * 0.56;
      const orbR = 18 + chargeProg * (targetR - 18);
      const muzzleY = oy + drawH * 0.88;
      ctx.save();
      ctx.translate(0, muzzleY);

      const glow = ctx.createRadialGradient(0, 0, orbR * 0.2, 0, 0, orbR * 1.45);
      glow.addColorStop(0, e.isTier2 ? 'rgba(245, 208, 254, 0.92)' : 'rgba(254, 249, 195, 0.92)');
      glow.addColorStop(0.55, e.isTier2 ? 'rgba(168, 85, 247, 0.58)' : 'rgba(234, 88, 12, 0.55)');
      glow.addColorStop(1, e.isTier2 ? 'rgba(126, 34, 206, 0)' : 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, orbR * 1.45, 0, Math.PI * 2);
      ctx.fill();

      const orbGrad = ctx.createRadialGradient(-orbR * 0.25, -orbR * 0.25, 2, 0, 0, orbR);
      orbGrad.addColorStop(0, e.isTier2 ? '#FAF5FF' : '#FFFBEB');
      orbGrad.addColorStop(0.45, e.isTier2 ? '#A855F7' : '#F97316');
      orbGrad.addColorStop(1, e.isTier2 ? '#3B0764' : '#991B1B');
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.arc(0, 0, orbR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#16121A';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Spinning yarn-band preview ring tightening as cannon nears launch
      ctx.rotate(totalTime * (4 + chargeProg * 8));
      ctx.strokeStyle = e.isTier2 ? '#F5D0FE' : '#FEF08A';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, orbR * 0.68, 0.2, Math.PI * 1.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, orbR * 0.68, Math.PI + 0.2, Math.PI * 2.15);
      ctx.stroke();
      ctx.restore();
    }

    if (rec.flashFrac > 0.15) {
      drawMuzzleFlash(
        ctx,
        0,
        oy + drawH * 0.88,
        rec.flashFrac,
        e.isTier2 ? '#C084FC' : e.phase === 3 ? '#FB7185' : '#F5B041',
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
