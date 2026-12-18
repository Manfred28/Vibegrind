import { soundEngine } from '../audio';
import { pickDropCategoryForBias } from '../campaign';
import { getScaledEnemyAttack } from '../defenseCompiler';
import { BOSS_RELIC_DROP_CHANCE } from '../defenseCatalog';
import {
  clearEnemyBulletsNear,
  EnemyKind,
  EnemyUnit,
  ENEMY_BULLET_RADII,
  EngineWorldState,
  SpawnEdge,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnParticle,
  spawnFloatingText,
  WORLD_H,
  WORLD_W,
} from '../engineState';
import { ENEMY_DROP_RATES, rollStageDropItemLevel } from '../progression';
import type { SpriteAtlas } from '../sprites';
import type { EnemyBehaviorContext, EnemySpawnInit } from './types';
import {
  legacyTopYToStandoffRadius,
  pickSafeEdgeSpawnPoint,
  pickStandoffPoint,
  resolveOpenEdge,
} from '../engine/spawnDirector';

import { rollBountyDropItemLevel } from '../bounties';

const BOSS_ENEMY_KINDS: ReadonlySet<EnemyKind> = new Set<EnemyKind>([
  'boss_zeppelin',
  'boss_arachne',
  'boss_ignis',
  'boss_purrdition',
  'boss_nyx_void',
  'boss_vault_king',
  'boss_maw_leviathan',
]);

/** Returns true when another Act/Void/Vault boss is still alive (used for Double Boss Bounties). */
export function hasOtherLivingBoss(
  world: EngineWorldState,
  deadEnemyId: number
): boolean {
  for (let i = 0; i < world.enemies.length; i += 1) {
    const u = world.enemies[i];
    if (u.id !== deadEnemyId && u.hp > 0 && BOSS_ENEMY_KINDS.has(u.kind)) {
      return true;
    }
  }
  return false;
}

/** Counts non-boss escort units currently alive alongside an Act Boss. */
export function countLivingBossEscorts(
  world: EngineWorldState,
  bossId: number
): number {
  let count = 0;
  for (let i = 0; i < world.enemies.length; i += 1) {
    const u = world.enemies[i];
    if (u.id !== bossId && u.hp > 0 && !u.pendingRemoval && !BOSS_ENEMY_KINDS.has(u.kind)) {
      count += 1;
    }
  }
  return count;
}

/**
 * Prevents multiple regular/elite mobs from launching sub-second telegraphs on the exact same frame.
 * Minibosses and Act Bosses bypass this stagger so boss fights remain crisp and reactive.
 */
export function tryClaimMobTelegraphWindow(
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
 * Draws an enemy/boss sprite (or specific animation frame) with unified scale preservation
 * and a toned-down translucent white hit-flash overlay instead of 100% solid white.
 */
export function drawUnitSpriteWithFlash(
  ctx: CanvasRenderingContext2D,
  sprite: SpriteAtlas['units'][EnemyKind],
  ox: number,
  oy: number,
  drawW: number,
  drawH: number,
  hitFlashSec: number,
  isBoss = false,
  isTier2 = false,
  frameIndex?: number,
  flipX = false
): void {
  const frames = sprite.frames;
  const useFrame =
    frameIndex !== undefined &&
    frames !== undefined &&
    frames.length > 0 &&
    !(isTier2 && sprite.hasBespokeT2 && !frames[0]?.voidTouched);

  const pivotScreenX = ox + drawW * sprite.pivotX;
  const pivotScreenY = oy + drawH * sprite.pivotY;

  let sourceCanvas: HTMLCanvasElement;
  let flashCanvas: HTMLCanvasElement;
  let fx = ox;
  let fy = oy;
  let fw = drawW;
  let fh = drawH;

  if (useFrame) {
    const clampedIdx = Math.max(0, Math.min(frames.length - 1, frameIndex));
    const frame = frames[clampedIdx];
    sourceCanvas =
      isTier2 && frame.voidTouched ? frame.voidTouched : frame.canvas;
    flashCanvas = frame.hitFlash;

    // Unified pixels-per-world-unit scale based on the reference frame's height
    // so wide-wing poses (like Nyx Frame 1) expand smoothly without shrinking the torso.
    const pxScale = drawH / Math.max(1, sprite.height);
    fh = frame.height * pxScale;
    fw = Math.min(drawW * 1.55, frame.width * pxScale);
    fx = pivotScreenX - fw * sprite.pivotX;
    fy = pivotScreenY - fh * sprite.pivotY;
  } else {
    sourceCanvas =
      isTier2 && sprite.voidTouched ? sprite.voidTouched : sprite.canvas;
    flashCanvas = sprite.hitFlash;
  }

  if (flipX) {
    ctx.save();
    ctx.translate(pivotScreenX, 0);
    ctx.scale(-1, 1);
    ctx.translate(-pivotScreenX, 0);
  }

  ctx.drawImage(sourceCanvas, fx, fy, fw, fh);
  if (hitFlashSec > 0) {
    const frac = Math.min(1, hitFlashSec / 0.09);
    const maxAlpha = isBoss ? 0.16 : 0.32;
    ctx.save();
    ctx.globalAlpha = frac * maxAlpha;
    ctx.drawImage(flashCanvas, fx, fy, fw, fh);
    ctx.restore();
  }

  if (flipX) {
    ctx.restore();
  }
}

/**
 * Computes a damped predictive lead angle toward Barnaby's flight velocity so
 * simply orbiting/circling a miniboss doesn't blank all aimed volleys.
 */
export function computeLeadAngle(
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
export function steerAngleToward(
  current: number,
  target: number,
  maxDeltaRad: number
): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxDeltaRad) return target;
  return current + Math.sign(diff) * maxDeltaRad;
}

/** Max turn rate (rad/s) of a boss curtain axis. Slower than Barnaby can circle at mid range, so flank-camping gets caught but the gap never snaps onto him. */
export const BOSS_AIM_AXIS_TURN_RATE = 0.7;

/**
 * 360° arena support for top-anchored bosses: slowly steers `e.bossAimAxis` toward Barnaby.
 * Curtains and lane fans that used to be centred on straight-down (PI/2) are centred on this axis instead,
 * so sitting beside or above the boss no longer escapes its patterns.
 */
export function updateBossAimAxis(e: EnemyUnit, world: EngineWorldState, dt: number): number {
  const target = Math.atan2(world.player.y - e.y, world.player.x - e.x);
  e.bossAimAxis = steerAngleToward(e.bossAimAxis ?? Math.PI * 0.5, target, BOSS_AIM_AXIS_TURN_RATE * dt);
  return e.bossAimAxis;
}

/** Close-quarters pulse tuning: a telegraphed hollow ring when Barnaby parks above or right on top of a boss. */
export const BOSS_CLOSE_QUARTERS = {
  /** Barnaby counts as "camping" when he is within boss radius + this pad (pressed against the hull; flak range is untouched)… */
  hugPad: 55,
  /** …or anywhere above the boss's hull line (smaller y) and within this horizontal span. */
  aboveSpanX: 240,
  /** Seconds of continuous camping before the pulse starts charging. */
  armSec: 1.1,
  /** Visible charge-up before the ring fires. */
  chargeSec: 0.75,
  /** Cooldown after a pulse. */
  cooldownSec: 2.6,
  spokes: 16,
  speed: 190,
} as const;

/**
 * Anti-cheese for top-anchored bosses in the 360° arena. If Barnaby hugs the boss or sits above it,
 * the boss charges a readable ring (sparks gather for 0.75s), then emits one ring of 16 slow orbs with
 * one spoke aimed straight at him. One clear read: sidestep between two orbs and get back into the arena.
 */
export function updateBossCloseQuarters(
  e: EnemyUnit,
  world: EngineWorldState,
  dt: number,
  canFire: boolean
): void {
  const p = world.player;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const dist = Math.hypot(dx, dy);
  const camping =
    dist < e.radius + BOSS_CLOSE_QUARTERS.hugPad ||
    (p.y < e.y - 10 && Math.abs(dx) < BOSS_CLOSE_QUARTERS.aboveSpanX);

  const charge = e.bossCloseQuartersCharge ?? 0;
  if (charge > 0) {
    e.bossCloseQuartersCharge = Math.max(0, charge - dt);
    if (Math.random() < dt * 40) {
      const a = Math.random() * Math.PI * 2;
      const r = e.radius + 40 + Math.random() * 30;
      spawnParticle(
        world,
        e.x + Math.cos(a) * r,
        e.y + Math.sin(a) * r,
        -Math.cos(a) * 120,
        -Math.sin(a) * 120,
        3,
        0.24,
        '#FCA5A5',
        0.95,
        'spark'
      );
    }
    if ((e.bossCloseQuartersCharge ?? 0) === 0) {
      const atk = getScaledEnemyAttack('boss_spread', e.level);
      const toward = Math.atan2(dy, dx);
      for (let s = 0; s < BOSS_CLOSE_QUARTERS.spokes; s += 1) {
        const a = toward + (s / BOSS_CLOSE_QUARTERS.spokes) * Math.PI * 2;
        spawnEnemyBullet(
          world,
          e.x + Math.cos(a) * (e.radius * 0.6),
          e.y + Math.sin(a) * (e.radius * 0.6),
          a,
          BOSS_CLOSE_QUARTERS.speed,
          ENEMY_BULLET_RADII.crimson_orb,
          'crimson_orb',
          atk,
          3.2
        );
      }
      spawnBlastRing(world, e.x, e.y, e.radius + 60, '#F87171', false);
      soundEngine.playBossStaggerBreak();
      e.bossCloseQuartersTimer = -BOSS_CLOSE_QUARTERS.cooldownSec;
    }
    return;
  }

  let t = e.bossCloseQuartersTimer ?? 0;
  if (t < 0) {
    e.bossCloseQuartersTimer = Math.min(0, t + dt);
    return;
  }
  t = camping && canFire ? t + dt : Math.max(0, t - dt * 2);
  e.bossCloseQuartersTimer = t;
  if (t >= BOSS_CLOSE_QUARTERS.armSec) {
    e.bossCloseQuartersTimer = 0;
    e.bossCloseQuartersCharge = BOSS_CLOSE_QUARTERS.chargeSec;
    spawnFloatingText(world, e.x, e.y + e.radius + 18, 'TOO CLOSE!', '#FCA5A5', 0.9);
  }
}

/**
 * Standard 360° edge entry: spawn just outside the visible arena on `edge` (or at `forcedPos`,
 * which the engine's spawn-warning pipeline supplies), then hover around a standoff anchor on a
 * ring around Barnaby. `legacyTopTargetY` is the old top-down hover height (~74..330); it is
 * converted into a standoff radius so long-range archetypes still keep their distance.
 */
export function initStandardEdgeSpawn(
  world: EngineWorldState,
  edge: SpawnEdge,
  forcedPos: { x: number; y: number } | undefined,
  legacyTopTargetY: number
): EnemySpawnInit {
  const openEdge = resolveOpenEdge(world, edge);
  const { x, y } = forcedPos ?? pickSafeEdgeSpawnPoint(world, openEdge);
  const r = legacyTopYToStandoffRadius(legacyTopTargetY);
  const anchor = pickStandoffPoint(world, x, y, r * 0.85, r * 1.1);
  const inward = Math.atan2(anchor.y - y, anchor.x - x);
  return {
    x,
    y,
    vx: Math.cos(inward) * 60,
    vy: Math.sin(inward) * 60,
    targetX: anchor.x,
    targetY: anchor.y,
  };
}

/** Picks a fresh standoff anchor for a unit already in the arena (used by mid-life repositioning). */
export function retargetStandoff(
  e: EnemyUnit,
  world: EngineWorldState,
  legacyTopTargetY: number
): void {
  const r = legacyTopYToStandoffRadius(legacyTopTargetY);
  const anchor = pickStandoffPoint(world, e.x, e.y, r * 0.85, r * 1.1);
  e.targetX = anchor.x;
  e.targetY = anchor.y;
}

export function rollFinaleDropLevel(
  e: EnemyUnit,
  world: EngineWorldState,
  isActBoss: boolean,
  kind: 'weapon' | 'module' | 'cube' | 'relic'
): number {
  // Active Bounty runs use dynamic frontier/tier scaling envelope (B/A/S-tier can push beyond current Endless Dark Lv!)
  if (world.activeBounty) {
    if (kind === 'relic') return e.level;
    return rollBountyDropItemLevel(world.activeBounty.scaling, 'boss', isActBoss);
  }
  // STRICT RULE: Weapons NEVER drop above monster level (extra slots trivialize content).
  // Modules and Power Cubes roll with intra-Act variance (+5..+9 next-Act chase on Act Bosses).
  if (world.activeStage) {
    return rollStageDropItemLevel(
      world.activeStage.actNumber,
      world.activeStage.stageIndex,
      e.level,
      kind,
      'boss',
      isActBoss,
      Boolean(world.activeStage.isEndlessDark)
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

export function spawnCanonicalBossSpoils(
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

export function handleMinibossDeathIfApplicable(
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
