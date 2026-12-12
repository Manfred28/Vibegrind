import { pickDropCategoryForBias } from '../campaign';
import { BOSS_RELIC_DROP_CHANCE } from '../defenseCatalog';
import {
  clearEnemyBulletsNear,
  EnemyKind,
  EnemyUnit,
  EngineWorldState,
  SpawnEdge,
  spawnBlastRing,
  spawnFloatingText,
  WORLD_H,
  WORLD_W,
} from '../engineState';
import { ENEMY_DROP_RATES, rollStageDropItemLevel } from '../progression';
import type { SpriteAtlas } from '../sprites';
import type { EnemyBehaviorContext, EnemySpawnInit } from './types';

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
    if (u.id !== bossId && !BOSS_ENEMY_KINDS.has(u.kind)) {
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

export function initStandardEdgeSpawn(
  edge: SpawnEdge,
  forcedPos: { x: number; y: number } | undefined,
  topTargetY: number
): EnemySpawnInit {
  let x = 150 + Math.random() * (WORLD_W - 300);
  let y = -44;
  let targetX = x;
  // Keep top-cruising enemies cleanly below the top HUD / Flight Briefing band (~96px)
  let targetY = Math.max(132, topTargetY);

  if (edge !== 'top') {
    if (forcedPos) {
      x = forcedPos.x;
      y = forcedPos.y;
    } else if (edge === 'left') {
      x = -38;
      y = 132 + Math.random() * (WORLD_H - 260);
    } else if (edge === 'right') {
      x = WORLD_W + 38;
      y = 132 + Math.random() * (WORLD_H - 260);
    } else {
      x = 130 + Math.random() * (WORLD_W - 260);
      y = WORLD_H + 38;
    }
    targetX = Math.max(130, Math.min(WORLD_W - 130, x + (WORLD_W * 0.5 - x) * 0.45));
    targetY =
      edge === 'bottom'
        ? 240 + Math.random() * 170
        : Math.max(132, Math.min(WORLD_H - 180, y + (Math.random() - 0.5) * 80));
  }

  return { x, y, vx: 0, vy: 60, targetX, targetY };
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
