/**
 * 360° Arena Spawn Director
 * -------------------------
 * Winghound's combat is a full 360° arena: Barnaby starts in the centre and regular enemies
 * arrive from all four edges. This module owns the fairness rules for that:
 *
 *  - Edge choice (`pickArenaSpawnEdge`): stage-weighted (Act 1 opens top-heavy, Act 3+ is even),
 *    avoids the edge Barnaby is hugging, and never spawns through canyon / ceiling walls.
 *  - Entry point (`pickSafeEdgeSpawnPoint`): just outside the visible `arenaBounds`, at least
 *    `SAFE_SPAWN_BUFFER_PX` from Barnaby.
 *  - Warnings: every edge spawn shows a `SPAWN_WARNING_SEC` chevron before the unit enters
 *    (ticked in `updateSpawnWarnings`, drawn by `rendering/spawnWarningsRenderer.ts`).
 *  - Hover anchors (`pickStandoffPoint`): a point on a ring around Barnaby, biased toward the
 *    enemy's entry side, clamped inside the arena and outside the HUD corners.
 *
 * Keep these rules generic: off-screen and behind-the-player spawns are the main fairness risk
 * in a 360° arena, so no archetype should bypass them without a documented reason.
 */
import type { EngineWorldState, SpawnEdge } from '../engineState';
import { WORLD_H, WORLD_W } from '../engineState';

/** Minimum distance between Barnaby and a fresh edge entry point. */
export const SAFE_SPAWN_BUFFER_PX = 220;
/** Duration of the edge chevron shown before every regular edge spawn. */
export const SPAWN_WARNING_SEC = 0.9;
/** Fire-lock after entering, on top of the warning (universal for all edges). */
export const ENTRY_GRACE_SEC = 0.65;
/** How far outside the visible arena units are placed when they spawn. */
export const SPAWN_EDGE_OUTSET_PX = 40;
/** Barnaby within this distance of an edge makes that edge unlikely to spawn (no "spawned on my face"). */
export const EDGE_HUG_AVOID_PX = 180;

export const ALL_SPAWN_EDGES: readonly SpawnEdge[] = ['top', 'right', 'bottom', 'left'];

/** Axis-aligned world-space rectangle. */
export interface ArenaRect {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * Approximate world-space footprint of the always-on HUD panels (hull/shield card top-left,
 * ordnance strip bottom-left). Hover anchors are pushed out of these so enemies don't park
 * underneath UI where Barnaby can't read them.
 */
export const HUD_KEEP_OUT_RECTS: readonly ArenaRect[] = [
  { minX: 0, maxX: 330, minY: 0, maxY: 118 },
  { minX: 0, maxX: 470, minY: WORLD_H - 104, maxY: WORLD_H },
];

/** Top-centre encounter strip / flight briefing footprint: fades (not a spawn keep-out). */
export const HUD_TOP_CENTER_RECT: ArenaRect = {
  minX: WORLD_W * 0.5 - 270,
  maxX: WORLD_W * 0.5 + 270,
  minY: 0,
  maxY: 92,
};

type EdgeWeights = Record<SpawnEdge, number>;

/** Stage-weighted edge mix: Act 1 eases new players in from the top, Act 3+ is fully even. */
export function getStageEdgeWeights(world: EngineWorldState): EdgeWeights {
  const stage = world.activeStage;
  const even: EdgeWeights = { top: 1, right: 1, bottom: 1, left: 1 };
  if (!stage || world.activeBounty || world.isFinalMawRun || stage.isEndlessDark || stage.isEternalLight) {
    return even;
  }
  const act = stage.actNumber;
  const stageIndex = stage.stageIndex;
  if (act === 1) {
    // 55/15/15/15 at 1-1, easing toward ~40/20/20/20 by 1-4
    const top = stageIndex <= 1 ? 0.55 : stageIndex === 2 ? 0.5 : stageIndex === 3 ? 0.45 : 0.4;
    const side = (1 - top) / 3;
    return { top, right: side, bottom: side, left: side };
  }
  if (act === 2) {
    return { top: 0.34, right: 0.22, bottom: 0.22, left: 0.22 };
  }
  return even;
}

/** Edges that are open (not walls) for the active arena profile. */
export function isEdgeOpen(world: EngineWorldState, edge: SpawnEdge): boolean {
  const kind = world.arenaBounds.kind;
  if (kind === 'canyon_corridor' || kind === 'crushing_depth') {
    return edge === 'top' || edge === 'bottom';
  }
  if (kind === 'low_ceiling') {
    return edge === 'left' || edge === 'right';
  }
  return true;
}

/** Remaps a requested edge onto the nearest open edge for the active arena profile. */
export function resolveOpenEdge(world: EngineWorldState, edge: SpawnEdge): SpawnEdge {
  if (isEdgeOpen(world, edge)) return edge;
  const kind = world.arenaBounds.kind;
  if (kind === 'low_ceiling') {
    return world.player.x < WORLD_W * 0.5 ? 'right' : 'left';
  }
  return world.player.y < WORLD_H * 0.5 ? 'bottom' : 'top';
}

function distToEdge(world: EngineWorldState, edge: SpawnEdge): number {
  const ab = world.arenaBounds;
  const p = world.player;
  switch (edge) {
    case 'top':
      return p.y - ab.minY;
    case 'bottom':
      return ab.maxY - p.y;
    case 'left':
      return p.x - ab.minX;
    case 'right':
      return ab.maxX - p.x;
  }
}

/**
 * Picks a spawn edge for a regular wave enemy.
 * Weighted by stage, never a walled edge, and strongly avoids the edge Barnaby is hugging.
 */
export function pickArenaSpawnEdge(
  world: EngineWorldState,
  rng: () => number = Math.random
): SpawnEdge {
  const base = getStageEdgeWeights(world);
  let total = 0;
  const weights: EdgeWeights = { top: 0, right: 0, bottom: 0, left: 0 };
  for (const edge of ALL_SPAWN_EDGES) {
    if (!isEdgeOpen(world, edge)) continue;
    let wgt = base[edge];
    if (distToEdge(world, edge) < EDGE_HUG_AVOID_PX) wgt *= 0.15;
    weights[edge] = wgt;
    total += wgt;
  }
  if (total <= 0) return resolveOpenEdge(world, 'top');
  let roll = rng() * total;
  for (const edge of ALL_SPAWN_EDGES) {
    roll -= weights[edge];
    if (roll <= 0 && weights[edge] > 0) return edge;
  }
  return resolveOpenEdge(world, 'top');
}

/** A random entry point just outside the visible arena on the given edge (no fairness checks). */
export function randomEdgeEntryPoint(
  world: EngineWorldState,
  edge: SpawnEdge,
  rng: () => number = Math.random
): { x: number; y: number } {
  const ab = world.arenaBounds;
  const w = ab.maxX - ab.minX;
  const h = ab.maxY - ab.minY;
  const padX = Math.min(120, w * 0.12);
  const padY = Math.min(96, h * 0.14);
  switch (edge) {
    case 'top':
      return { x: ab.minX + padX + rng() * (w - padX * 2), y: ab.minY - SPAWN_EDGE_OUTSET_PX };
    case 'bottom':
      return { x: ab.minX + padX + rng() * (w - padX * 2), y: ab.maxY + SPAWN_EDGE_OUTSET_PX };
    case 'left':
      return { x: ab.minX - SPAWN_EDGE_OUTSET_PX, y: ab.minY + padY + rng() * (h - padY * 2) };
    case 'right':
      return { x: ab.maxX + SPAWN_EDGE_OUTSET_PX, y: ab.minY + padY + rng() * (h - padY * 2) };
  }
}

/** Entry point on `edge` at least `SAFE_SPAWN_BUFFER_PX` from Barnaby (best of 8 samples). */
export function pickSafeEdgeSpawnPoint(
  world: EngineWorldState,
  edge: SpawnEdge,
  rng: () => number = Math.random
): { x: number; y: number } {
  const p = world.player;
  let best = randomEdgeEntryPoint(world, edge, rng);
  let bestDistSq = -1;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const c = randomEdgeEntryPoint(world, edge, rng);
    const dSq = (c.x - p.x) * (c.x - p.x) + (c.y - p.y) * (c.y - p.y);
    if (dSq >= SAFE_SPAWN_BUFFER_PX * SAFE_SPAWN_BUFFER_PX) return c;
    if (dSq > bestDistSq) {
      bestDistSq = dSq;
      best = c;
    }
  }
  return best;
}

/** Arena rect inset by margins (top margin keeps hover anchors below the top HUD band). */
export function getArenaInnerRect(
  world: EngineWorldState,
  marginX = 64,
  marginTop = 96,
  marginBottom = 72
): ArenaRect {
  const ab = world.arenaBounds;
  return {
    minX: ab.minX + marginX,
    maxX: ab.maxX - marginX,
    minY: ab.minY + marginTop,
    maxY: ab.maxY - marginBottom,
  };
}

function pushOutOfHud(x: number, y: number): { x: number; y: number } {
  for (const r of HUD_KEEP_OUT_RECTS) {
    if (x >= r.minX && x <= r.maxX && y >= r.minY && y <= r.maxY) {
      // Leave the rect along the cheaper axis
      const dxOut = r.maxX - x + 24;
      const dyOut = r.minY <= 0 ? r.maxY - y + 24 : y - r.minY + 24;
      if (dxOut < dyOut) {
        x = r.maxX + 24;
      } else {
        y = r.minY <= 0 ? r.maxY + 24 : r.minY - 24;
      }
    }
  }
  return { x, y };
}

/**
 * Picks a hover/standoff anchor on a ring around Barnaby, biased toward the side the enemy
 * came from (so it doesn't fly through him to reach the far side), clamped inside the arena
 * and outside the HUD corners.
 */
export const HIGH_ALTITUDE_STANDOFF_MULT = 1.15;

/** Standoff radius multiplier for the active arena (1.15 in High-Altitude Theater, else 1). */
export function getStandoffRangeMult(world: Pick<EngineWorldState, 'arenaBounds'>): number {
  return world.arenaBounds.kind === 'high_altitude' ? HIGH_ALTITUDE_STANDOFF_MULT : 1;
}

export function pickStandoffPoint(
  world: EngineWorldState,
  fromX: number,
  fromY: number,
  minR: number,
  maxR: number,
  rng: () => number = Math.random,
  /** Squadron bearing (radians from Barnaby). When set, anchors cluster tightly around it. */
  bearing?: number
): { x: number; y: number } {
  const p = world.player;
  const inner = getArenaInnerRect(world);
  // High-Altitude Theater: thin air, long sightlines; formations hold farther out.
  const rangeMult = getStandoffRangeMult(world);
  minR *= rangeMult;
  maxR *= rangeMult;
  const baseAng = bearing ?? Math.atan2(fromY - p.y, fromX - p.x);
  const firstJitter = bearing === undefined ? 1.1 : SQUAD_BEARING_JITTER * 2;
  let best = { x: (inner.minX + inner.maxX) * 0.5, y: (inner.minY + inner.maxY) * 0.5 };
  let bestScore = -Infinity;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const ang = baseAng + (rng() - 0.5) * (attempt < 6 ? firstJitter : 2.4);
    const r = minR + rng() * Math.max(0, maxR - minR);
    let x = Math.max(inner.minX, Math.min(inner.maxX, p.x + Math.cos(ang) * r));
    let y = Math.max(inner.minY, Math.min(inner.maxY, p.y + Math.sin(ang) * r));
    ({ x, y } = pushOutOfHud(x, y));
    x = Math.max(inner.minX, Math.min(inner.maxX, x));
    y = Math.max(inner.minY, Math.min(inner.maxY, y));
    const d = Math.hypot(x - p.x, y - p.y);
    const spacing = nearestAnchorDistance(world, x, y);
    if (d >= minR * 0.75 && spacing >= MIN_ANCHOR_SPACING_PX) return { x, y };
    // Fallback scoring: keep distance from Barnaby, then spacing from other anchors
    const score = Math.min(d, minR * 0.75) + Math.min(spacing, MIN_ANCHOR_SPACING_PX);
    if (score > bestScore) {
      bestScore = score;
      best = { x, y };
    }
  }
  return best;
}

/** Hover anchors of live regular units stay at least this far apart so packs never stack. */
export const MIN_ANCHOR_SPACING_PX = 95;

function nearestAnchorDistance(world: EngineWorldState, x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i < world.enemies.length; i += 1) {
    const e = world.enemies[i];
    if (e.hp <= 0 || e.pendingRemoval) continue;
    const d = Math.hypot(e.targetX - x, e.targetY - y);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Squadrons: consecutive regular spawns without an authored edge share an edge and a bearing
 * from Barnaby, and hover close together (±`SQUAD_BEARING_JITTER` rad, i.e. ~±70px at a 350px
 * standoff). Keeps packs inside chain / splash / On Hit payload range (Arc Spark jumps 145px)
 * and reads as "a squadron is coming from the left" instead of a scattered ring.
 */
export const SQUAD_BEARING_JITTER = 0.32;
/** How far along the edge squadmates enter from the leader's entry point. */
export const SQUAD_ENTRY_SPREAD_PX = 110;

export interface SpawnSquadState {
  edge: SpawnEdge;
  bearing: number;
  entryX: number;
  entryY: number;
  remaining: number;
}

/** Squadron size: packs of 3 across the campaign; pairs in endgame modes (their waves are already dense). */
export function getSquadSize(world: EngineWorldState): number {
  const stage = world.activeStage;
  if (!stage || world.activeBounty || world.isFinalMawRun || stage.isEndlessDark || stage.isEternalLight) {
    return 2;
  }
  return 3;
}

/**
 * Returns the edge, entry point and anchor bearing for the next regular spawn, continuing the
 * current squadron or starting a new one (new edge via `pickArenaSpawnEdge`).
 */
export function nextSquadSpawn(
  world: EngineWorldState,
  rng: () => number = Math.random
): { edge: SpawnEdge; x: number; y: number; bearing: number } {
  const p = world.player;
  const squad = world.spawnSquad;
  if (squad && squad.remaining > 0 && isEdgeOpen(world, squad.edge)) {
    squad.remaining -= 1;
    const ab = world.arenaBounds;
    const alongX = squad.edge === 'top' || squad.edge === 'bottom';
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const off = (rng() - 0.5) * 2 * SQUAD_ENTRY_SPREAD_PX;
      const x = alongX ? Math.max(ab.minX + 60, Math.min(ab.maxX - 60, squad.entryX + off)) : squad.entryX;
      const y = alongX ? squad.entryY : Math.max(ab.minY + 60, Math.min(ab.maxY - 60, squad.entryY + off));
      if (Math.hypot(x - p.x, y - p.y) >= SAFE_SPAWN_BUFFER_PX) {
        return { edge: squad.edge, x, y, bearing: squad.bearing };
      }
    }
    const fallback = pickSafeEdgeSpawnPoint(world, squad.edge, rng);
    return { edge: squad.edge, ...fallback, bearing: squad.bearing };
  }
  const edge = pickArenaSpawnEdge(world, rng);
  const entry = pickSafeEdgeSpawnPoint(world, edge, rng);
  const bearing = Math.atan2(entry.y - p.y, entry.x - p.x);
  world.spawnSquad = {
    edge,
    bearing,
    entryX: entry.x,
    entryY: entry.y,
    remaining: getSquadSize(world) - 1,
  };
  return { edge, x: entry.x, y: entry.y, bearing };
}

/**
 * Converts the legacy "hover this far below the top edge" Y (authored for the old top-down
 * layout, ~74..330px) into a standoff radius around Barnaby. Snipers that used to hug the top
 * edge keep their long range; brawlers that dropped low keep their short range.
 */
export function legacyTopYToStandoffRadius(topTargetY: number): number {
  return Math.max(200, Math.min(420, 210 + (330 - topTargetY) * 0.75));
}

/**
 * One-way entry clamp: while a unit is still outside `[minBound, maxBound]`, allow inward
 * progress without snapping when `entrySec` elapses, and prevent retreating further outward.
 * Once inside `[minBound, maxBound]`, clamp normally so the unit stays in the arena.
 */
export function clampEnteringAxis(
  next: number,
  prev: number,
  minBound: number,
  maxBound: number
): number {
  if (prev < minBound) {
    return next < prev ? prev : Math.min(next, maxBound);
  }
  if (prev > maxBound) {
    return next > prev ? prev : Math.max(next, minBound);
  }
  return Math.max(minBound, Math.min(maxBound, next));
}

/** Clamps a unit's next X to the arena smoothly (never snapping an entering unit inward). */
export function clampArenaX(
  world: EngineWorldState,
  stateTimer: number,
  nextX: number,
  entrySec: number,
  margin: number,
  prevX?: number
): number {
  const ab = world.arenaBounds;
  const minX = ab.minX + margin;
  const maxX = ab.maxX - margin;
  if (prevX !== undefined) {
    return clampEnteringAxis(nextX, prevX, minX, maxX);
  }
  if (stateTimer <= entrySec) return nextX;
  return Math.max(minX, Math.min(maxX, nextX));
}

/** Clamps a unit's next Y to the arena smoothly (never snapping an entering unit inward). */
export function clampArenaY(
  world: EngineWorldState,
  stateTimer: number,
  nextY: number,
  entrySec: number,
  marginTop: number,
  marginBottom = marginTop,
  prevY?: number
): number {
  const ab = world.arenaBounds;
  const minY = ab.minY + marginTop;
  const maxY = ab.maxY - marginBottom;
  if (prevY !== undefined) {
    return clampEnteringAxis(nextY, prevY, minY, maxY);
  }
  if (stateTimer <= entrySec) return nextY;
  return Math.max(minY, Math.min(maxY, nextY));
}

/** True when a point is inside the visible arena with the given inset (for "can fire" gates). */
export function isInsideArena(world: EngineWorldState, x: number, y: number, inset: number): boolean {
  const ab = world.arenaBounds;
  return x > ab.minX + inset && x < ab.maxX - inset && y > ab.minY + inset && y < ab.maxY - inset;
}

/** True when any live enemy or active enemy bullet overlaps the given rect (HUD fade-out cue). */
export function isDangerUnderRect(world: EngineWorldState, r: ArenaRect, pad = 18): boolean {
  for (let i = 0; i < world.enemies.length; i += 1) {
    const e = world.enemies[i];
    if (e.hp <= 0) continue;
    if (e.x + e.radius > r.minX - pad && e.x - e.radius < r.maxX + pad && e.y + e.radius > r.minY - pad && e.y - e.radius < r.maxY + pad) {
      return true;
    }
  }
  if (world.activeEnemyBulletCount === 0) return false;
  for (let i = 0; i < world.enemyBullets.length; i += 1) {
    const b = world.enemyBullets[i];
    if (!b.active) continue;
    if (b.x > r.minX - pad && b.x < r.maxX + pad && b.y > r.minY - pad && b.y < r.maxY + pad) return true;
  }
  return false;
}
