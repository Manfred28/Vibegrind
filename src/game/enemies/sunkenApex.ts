import { soundEngine } from '../audio';
import { getScaledEnemyAttack } from '../defenseCompiler';
import {
  ENEMY_BULLET_RADII,
  EnemyUnit,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnFloatingText,
} from '../engineState';
import {
  getCumulativeMawMutations,
  SUNKEN_APEX_SPECS,
  type SunkenApexBossKind,
} from '../mawDeepEvents';
import type { EnemyBehaviorContext } from './types';

function isSunkenApexKind(kind: EnemyUnit['kind']): kind is SunkenApexBossKind {
  return kind in SUNKEN_APEX_SPECS;
}

/**
 * Runs the bespoke abyssal custom move for M-20+ Sunken Apex guest hijack bosses.
 * Every eligible guest boss executes a unique Maw-themed signature pattern on a
 * readable cadence so Sunken Apex encounters feel truly distinct from campaign fights.
 */
export function updateSunkenApexCustomMove(
  e: EnemyUnit,
  ctx: EnemyBehaviorContext,
  dt: number,
  angleToPlayer: number
): void {
  if (!e.sunkenApex || e.isStalker || e.hp <= 0) return;
  if (!isSunkenApexKind(e.kind)) return;

  const world = ctx.world;
  const ab = world.arenaBounds;
  if (e.y < ab.minY + 60) return;

  if (e.sunkenApexAbilityTimer === undefined) {
    e.sunkenApexAbilityTimer = 5.2;
  }
  e.sunkenApexAbilityTimer -= dt;
  if (e.sunkenApexAbilityTimer > 0) return;

  const mawDepth = Math.max(20, world.mawDepth);
  const paceScale = 1 + Math.min(0.2, (mawDepth - 20) * 0.008);
  e.sunkenApexAbilityTimer = Math.max(5.8, 7.6 / paceScale);

  const spec = SUNKEN_APEX_SPECS[e.kind];
  const activeMuts = getCumulativeMawMutations(mawDepth);
  const hasRotatingNotch = activeMuts.includes('abyssal_twin_lure');
  const centerX = (ab.minX + ab.maxX) * 0.5;
  const padX = Math.min(145, (ab.maxX - ab.minX) * 0.22);

  soundEngine.playMawSonarPing();
  spawnBlastRing(world, e.x, e.y, 112, '#2DD4BF', false);
  spawnFloatingText(
    world,
    e.x,
    e.y - e.radius - 18,
    `${spec.customMoveName.toUpperCase()}!`,
    '#2DD4BF',
    1.18
  );

  if (e.kind === 'boss_zeppelin') {
    // Barnacle Dreadnought: Abyssal Depth-Charge Broadside (2 flanking notched ring-gates)
    const atk = getScaledEnemyAttack('maw_lantern_orb', e.level);
    for (const side of [-1, 1]) {
      const lx = Math.max(
        ab.minX + padX,
        Math.min(ab.maxX - padX, world.player.x + side * 175)
      );
      const ly = Math.max(
        ab.minY + 195,
        Math.min(ab.maxY - 175, world.player.y - 110)
      );
      const toPlayer = Math.atan2(world.player.y - ly, world.player.x - lx);
      world.mawLanterns.push({
        ownerEnemyId: e.id,
        x: lx,
        y: ly,
        radius: 72,
        pullStrength: 34,
        age: 0,
        telegraphSec: 0.96,
        gapAngle: toPlayer + side * 0.52,
        gapHalfAngle: (22 * Math.PI) / 180,
        gapRotSpeed: hasRotatingNotch ? side * 0.55 : 0,
        ringBulletCount: 16,
        ringBulletSpeed: 205 * paceScale,
        damage: atk.damage,
        accuracy: atk.accuracy,
      });
    }
    return;
  }

  if (e.kind === 'boss_arachne') {
    // Trench-Silk Widow: Abyssal Silk Maelstrom (whirlpool + tidal void_star burst)
    if (world.mawVortexes.length < 2) {
      const vx = Math.max(
        ab.minX + 160,
        Math.min(ab.maxX - 160, (world.player.x + centerX) * 0.5)
      );
      const vy = Math.max(
        ab.minY + 210,
        Math.min(ab.maxY - 170, world.player.y - 45)
      );
      world.mawVortexes.push({
        x: vx,
        y: vy,
        radius: 175,
        pullStrength: 64,
        swirlStrength: 82,
        age: 0,
        duration: 5.5,
        dir: Math.random() < 0.5 ? 1 : -1,
      });
    }
    const atk = getScaledEnemyAttack('maw_lantern_orb', e.level);
    for (let i = 0; i < 6; i += 1) {
      const a = angleToPlayer + (i / 5 - 0.5) * 1.1;
      spawnEnemyBullet(
        world,
        e.x + Math.cos(a) * 34,
        e.y + Math.sin(a) * 34,
        a,
        228 * paceScale,
        ENEMY_BULLET_RADII.void_star,
        'void_star',
        atk,
        5.2
      );
    }
    return;
  }

  if (e.kind === 'boss_ignis') {
    // Hydrothermal Drake: Trench Vent Jaw-Snap (crossed horizontal + vertical jaw rails)
    const fangAtk = getScaledEnemyAttack('maw_jaw_fang', e.level);
    const clampedY = Math.max(ab.minY + 185, Math.min(ab.maxY - 50, world.player.y));
    const clampedX = Math.max(ab.minX + 80, Math.min(ab.maxX - 80, world.player.x));
    world.mawJawRails.push({
      ownerEnemyId: e.id,
      y: clampedY,
      axis: 'horizontal',
      halfHeight: 50,
      age: 0,
      telegraphSec: 0.92,
      fangCountPerSide: 3,
      fangSpeed: 340 * paceScale,
      laneShiftY: 16,
      damage: fangAtk.damage,
      accuracy: fangAtk.accuracy,
    });
    world.mawJawRails.push({
      ownerEnemyId: e.id,
      y: (ab.minY + ab.maxY) * 0.5,
      x: clampedX,
      axis: 'vertical',
      halfHeight: 50,
      age: 0,
      telegraphSec: 0.96,
      fangCountPerSide: 3,
      fangSpeed: 330 * paceScale,
      laneShiftY: -16,
      damage: fangAtk.damage,
      accuracy: fangAtk.accuracy,
    });
    return;
  }

  if (e.kind === 'boss_purrdition') {
    // Drowned Sovereign: Abyssal Undertow Sigil (rotating lantern gate + crescent tidal fan)
    const atk = getScaledEnemyAttack('maw_lantern_orb', e.level);
    const lx = Math.max(ab.minX + padX, Math.min(ab.maxX - padX, world.player.x));
    const ly = Math.max(ab.minY + 195, Math.min(ab.maxY - 175, world.player.y - 104));
    const toPlayer = Math.atan2(world.player.y - ly, world.player.x - lx);
    world.mawLanterns.push({
      ownerEnemyId: e.id,
      x: lx,
      y: ly,
      radius: 76,
      pullStrength: 42,
      age: 0,
      telegraphSec: 0.92,
      gapAngle: toPlayer + 0.52,
      gapHalfAngle: (21 * Math.PI) / 180,
      gapRotSpeed: 0.64,
      ringBulletCount: 18,
      ringBulletSpeed: 214 * paceScale,
      damage: atk.damage,
      accuracy: atk.accuracy,
    });
    for (let i = 0; i < 7; i += 1) {
      const frac = i / 6 - 0.5;
      const a = angleToPlayer + frac * 1.05;
      spawnEnemyBullet(
        world,
        e.x + Math.cos(a) * 38,
        e.y + 18 + Math.sin(a) * 28,
        a,
        (225 + (1 - Math.abs(frac) * 2) * 32) * paceScale,
        ENEMY_BULLET_RADII.void_star,
        'void_star',
        atk,
        5.4
      );
    }
    return;
  }

  // boss_nyx_void — Abyssal Eclipse Nyx: Eclipse Lantern Convergence (counter-rotating twin gates)
  const atk = getScaledEnemyAttack('maw_lantern_orb', e.level);
  for (let i = 0; i < 2; i += 1) {
    const side = i === 0 ? -1 : 1;
    const lx = Math.max(
      ab.minX + padX,
      Math.min(ab.maxX - padX, centerX + side * Math.min(220, (ab.maxX - ab.minX) * 0.24))
    );
    const ly = Math.max(ab.minY + 210, Math.min(ab.maxY - 185, world.player.y - 95));
    const toPlayer = Math.atan2(world.player.y - ly, world.player.x - lx);
    world.mawLanterns.push({
      ownerEnemyId: e.id,
      x: lx,
      y: ly,
      radius: 76,
      pullStrength: 40,
      age: 0,
      telegraphSec: 0.9,
      gapAngle: toPlayer + side * 0.48,
      gapHalfAngle: (21 * Math.PI) / 180,
      gapRotSpeed: side * 0.68,
      ringBulletCount: 18,
      ringBulletSpeed: 218 * paceScale,
      damage: atk.damage,
      accuracy: atk.accuracy,
    });
  }
}
