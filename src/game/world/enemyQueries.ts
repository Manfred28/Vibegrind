/**
 * Enemy spatial grid, target lookup and deferred removal.
 */
import { CELL_SIZE, GRID_COLS, GRID_ROWS } from './constants';
import type { EnemyUnit } from './enemyTypes';
import type { EngineWorldState } from './worldTypes';

function clampGridIndex(cell: number, count: number): number {
  return Math.max(0, Math.min(count - 1, Math.floor(cell)));
}

export function rebuildEnemySpatialGrid(world: EngineWorldState): void {
  for (let i = 0; i < world.enemyGrid.length; i += 1) {
    world.enemyGrid[i].length = 0;
  }

  for (const e of world.enemies) {
    // Clamp both ends into the grid: High-Altitude Theater extends the arena past WORLD_W/H, and
    // projectile lookups clamp to the edge cells, so off-grid enemies must be filed there too.
    const minCol = clampGridIndex((e.x - e.radius) / CELL_SIZE, GRID_COLS);
    const maxCol = clampGridIndex((e.x + e.radius) / CELL_SIZE, GRID_COLS);
    const minRow = clampGridIndex((e.y - e.radius) / CELL_SIZE, GRID_ROWS);
    const maxRow = clampGridIndex((e.y + e.radius) / CELL_SIZE, GRID_ROWS);

    for (let r = minRow; r <= maxRow; r += 1) {
      const rowOff = r * GRID_COLS;
      for (let c = minCol; c <= maxCol; c += 1) {
        world.enemyGrid[rowOff + c].push(e);
      }
    }
  }
}

export function findNearestEnemy(
  world: EngineWorldState,
  x: number,
  y: number,
  excludeId = -1,
  excludeIds?: readonly number[]
): EnemyUnit | null {
  let best: EnemyUnit | null = null;
  let bestD2 = Infinity;
  for (const e of world.enemies) {
    if (e.hp <= 0 || e.id === excludeId) continue;
    if (excludeIds && excludeIds.length > 0 && excludeIds.includes(e.id)) continue;
    const dx = e.x - x;
    const dy = e.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = e;
    }
  }
  return best;
}

/**
 * Selects the best living target for predictive auto-aim and sky-drop lock-on:
 * prioritizes hittable (in-bounds and vulnerable) enemies over invulnerable or
 * still-entering off-screen enemies so Barnaby never wastes volleys into arena walls.
 */
export function findAutoAimTarget(
  world: EngineWorldState,
  x: number,
  y: number
): EnemyUnit | null {
  const ab = world.arenaBounds;
  let best: EnemyUnit | null = null;
  let bestTier = 99;
  let bestD2 = Infinity;

  for (let i = 0; i < world.enemies.length; i += 1) {
    const e = world.enemies[i];
    if (e.hp <= 0) continue;
    const pad = e.radius * 0.5;
    const inBounds =
      e.x >= ab.minX - pad &&
      e.x <= ab.maxX + pad &&
      e.y >= ab.minY - pad &&
      e.y <= ab.maxY + pad;
    const invuln = (e.invulnTimer ?? 0) > 0;
    const tier = inBounds ? (invuln ? 1 : 0) : invuln ? 3 : 2;

    if (tier > bestTier) continue;
    const dx = e.x - x;
    const dy = e.y - y;
    const d2 = dx * dx + dy * dy;
    if (tier < bestTier || d2 < bestD2) {
      bestTier = tier;
      bestD2 = d2;
      best = e;
    }
  }
  return best;
}

/** Removes every enemy flagged `pendingRemoval` in one pass (called once at the end of each engine tick). */
export function compactEnemies(world: EngineWorldState): void {
  const list = world.enemies;
  let write = 0;
  for (let read = 0; read < list.length; read += 1) {
    const e = list[read];
    if (!e.pendingRemoval) {
      list[write] = e;
      write += 1;
    }
  }
  list.length = write;
}

/** Live (not pending removal) enemy count — use instead of `world.enemies.length` inside a tick. */
export function countLiveEnemies(world: EngineWorldState): number {
  let n = 0;
  for (let i = 0; i < world.enemies.length; i += 1) {
    if (!world.enemies[i].pendingRemoval) n += 1;
  }
  return n;
}
