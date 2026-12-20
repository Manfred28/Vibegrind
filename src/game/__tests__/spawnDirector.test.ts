import { describe, expect, it } from 'vitest';
import {
  clampArenaX,
  clampArenaY,
  clampEnteringAxis,
  getArenaInnerRect,
  isEdgeOpen,
  MIN_ANCHOR_SPACING_PX,
  nextSquadSpawn,
  pickArenaSpawnEdge,
  pickSafeEdgeSpawnPoint,
  pickStandoffPoint,
  resolveOpenEdge,
  SAFE_SPAWN_BUFFER_PX,
} from '../engine/spawnDirector';
import {
  compactEnemies,
  countLiveEnemies,
  createInitialWorldState,
  type EnemyUnit,
  WORLD_H,
  WORLD_W,
} from '../engineState';

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('360° arena spawn director', () => {
  it('never picks a walled edge for canyon / low-ceiling arenas', () => {
    const world = createInitialWorldState();
    const rng = seeded(7);
    world.arenaBounds = { minX: 320, maxX: WORLD_W - 320, minY: 0, maxY: WORLD_H, cameraZoom: 1, kind: 'canyon_corridor' };
    for (let i = 0; i < 200; i += 1) {
      const edge = pickArenaSpawnEdge(world, rng);
      expect(edge === 'top' || edge === 'bottom').toBe(true);
    }
    expect(resolveOpenEdge(world, 'left')).toMatch(/top|bottom/);

    world.arenaBounds = { minX: 0, maxX: WORLD_W, minY: 148, maxY: WORLD_H - 148, cameraZoom: 1, kind: 'low_ceiling' };
    for (let i = 0; i < 200; i += 1) {
      const edge = pickArenaSpawnEdge(world, rng);
      expect(isEdgeOpen(world, edge)).toBe(true);
      expect(edge === 'left' || edge === 'right').toBe(true);
    }
  });

  it('uses all four edges in an open arena and avoids the edge Barnaby hugs', () => {
    const world = createInitialWorldState();
    const rng = seeded(11);
    world.player.x = WORLD_W * 0.5;
    world.player.y = WORLD_H * 0.5;
    const seen = new Set<string>();
    for (let i = 0; i < 400; i += 1) seen.add(pickArenaSpawnEdge(world, rng));
    expect(seen.size).toBe(4);

    // Hug the left wall: left spawns become rare (weight x0.15)
    world.player.x = 40;
    let left = 0;
    for (let i = 0; i < 2000; i += 1) if (pickArenaSpawnEdge(world, rng) === 'left') left += 1;
    expect(left / 2000).toBeLessThan(0.1);
  });

  it('places entry points just outside the visible arena and at least the safe buffer from Barnaby when possible', () => {
    const world = createInitialWorldState();
    const rng = seeded(3);
    world.player.x = WORLD_W * 0.5;
    world.player.y = WORLD_H * 0.5;
    for (const edge of ['top', 'right', 'bottom', 'left'] as const) {
      for (let i = 0; i < 50; i += 1) {
        const pt = pickSafeEdgeSpawnPoint(world, edge, rng);
        const ab = world.arenaBounds;
        const outside = pt.x < ab.minX || pt.x > ab.maxX || pt.y < ab.minY || pt.y > ab.maxY;
        expect(outside).toBe(true);
        expect(Math.hypot(pt.x - world.player.x, pt.y - world.player.y)).toBeGreaterThanOrEqual(SAFE_SPAWN_BUFFER_PX);
      }
    }
  });

  it('keeps standoff anchors inside the playable inner rect', () => {
    const world = createInitialWorldState();
    const rng = seeded(5);
    const inner = getArenaInnerRect(world);
    for (let i = 0; i < 200; i += 1) {
      world.player.x = 60 + rng() * (WORLD_W - 120);
      world.player.y = 60 + rng() * (WORLD_H - 120);
      const a = pickStandoffPoint(world, -40, rng() * WORLD_H, 250, 340, rng);
      expect(a.x).toBeGreaterThanOrEqual(inner.minX);
      expect(a.x).toBeLessThanOrEqual(inner.maxX);
      expect(a.y).toBeGreaterThanOrEqual(inner.minY);
      expect(a.y).toBeLessThanOrEqual(inner.maxY);
    }
  });
});

describe('spawn squadrons', () => {
  it('keeps squadmates on one edge and their hover anchors clustered but never stacked', async () => {
    const { initStandardEdgeSpawn } = await import('../enemies/shared');
    const { getStageConfig } = await import('../campaign');
    const world = createInitialWorldState();
    world.activeStage = getStageConfig(1, 1);
    world.player.x = WORLD_W * 0.5;
    world.player.y = WORLD_H * 0.5;
    const rng = seeded(21);
    for (let trial = 0; trial < 40; trial += 1) {
      world.spawnSquad = null;
      world.enemies = [];
      const slots = [nextSquadSpawn(world, rng), nextSquadSpawn(world, rng), nextSquadSpawn(world, rng)];
      expect(new Set(slots.map((s) => s.edge)).size).toBe(1);
      for (const slot of slots) {
        const init = initStandardEdgeSpawn(world, slot.edge, { x: slot.x, y: slot.y }, 200, slot.bearing);
        for (const other of world.enemies) {
          expect(Math.hypot(other.targetX - init.targetX, other.targetY - init.targetY)).toBeGreaterThanOrEqual(
            MIN_ANCHOR_SPACING_PX * 0.5
          );
        }
        world.enemies.push({ id: world.enemies.length + 1, hp: 1, targetX: init.targetX, targetY: init.targetY } as unknown as EnemyUnit);
      }
      // A 4th spawn starts a new squadron
      nextSquadSpawn(world, rng);
      expect((world.spawnSquad as { remaining: number } | null)?.remaining).toBe(2);
    }
  });
});

describe('clampEnteringAxis / clampArenaX / clampArenaY', () => {
  it('allows entering units to move smoothly inward without snapping at entrySec and prevents retreating outward', () => {
    const world = createInitialWorldState();
    world.arenaBounds = { minX: 0, maxX: WORLD_W, minY: 0, maxY: WORLD_H, cameraZoom: 1, kind: 'standard' };

    // Entering from left (prevX = -10, margin = 60 -> minBound = 60) after entrySec has elapsed
    expect(clampArenaX(world, 1.2, -7, 0.75, 60, -10)).toBe(-7);
    // Attempting to retreat outward from left is pinned at prevX (never snaps to 60)
    expect(clampArenaX(world, 1.2, -14, 0.75, 60, -10)).toBe(-10);
    // Once inside [60, WORLD_W - 60], clamps normally
    expect(clampArenaX(world, 1.2, 55, 0.75, 60, 62)).toBe(60);
    expect(clampArenaX(world, 1.2, WORLD_W - 50, 0.75, 60, WORLD_W - 62)).toBe(WORLD_W - 60);

    // Entering from bottom (prevY = WORLD_H + 14, marginBottom = 50 -> maxBound = WORLD_H - 50)
    expect(clampArenaY(world, 0.9, WORLD_H + 11, 0.65, 40, 50, WORLD_H + 14)).toBe(WORLD_H + 11);
    expect(clampArenaY(world, 0.9, WORLD_H + 18, 0.65, 40, 50, WORLD_H + 14)).toBe(WORLD_H + 14);
    expect(clampArenaY(world, 0.9, WORLD_H - 45, 0.65, 40, 50, WORLD_H - 52)).toBe(WORLD_H - 50);

    // Direct helper check
    expect(clampEnteringAxis(5, 2, 40, 100)).toBe(5);
    expect(clampEnteringAxis(120, 2, 40, 100)).toBe(100);
  });
});

describe('deferred enemy removal', () => {
  it('compactEnemies drops only flagged units and preserves order', () => {
    const world = createInitialWorldState();
    world.enemies = [1, 2, 3, 4, 5].map((id) => ({ id, hp: 1, pendingRemoval: id % 2 === 0 }) as unknown as EnemyUnit);
    expect(countLiveEnemies(world)).toBe(3);
    compactEnemies(world);
    expect(world.enemies.map((e) => e.id)).toEqual([1, 3, 5]);
  });
});
