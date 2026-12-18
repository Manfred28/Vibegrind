import { describe, expect, it } from 'vitest';
import {
  getStandoffRangeMult,
  HIGH_ALTITUDE_STANDOFF_MULT,
  pickStandoffPoint,
} from '../engine/spawnDirector';
import {
  computeArenaBounds,
  createInitialWorldState,
  HIGH_ALTITUDE_ZOOM,
  WORLD_H,
  WORLD_W,
} from '../engineState';
import { getPincerEdgePair, WAVE_MODIFIERS } from '../waveModifiers';
import { BOUNTY_MUTATORS } from '../bounties';

describe('Pincer Swarm (v1.17.0 arena alignment)', () => {
  it('pairs opposite edges and alternates the axis per burst', () => {
    expect(getPincerEdgePair(0)).toEqual(['top', 'bottom']);
    expect(getPincerEdgePair(1)).toEqual(['left', 'right']);
    expect(getPincerEdgePair(2)).toEqual(['top', 'bottom']);
    expect(getPincerEdgePair(7)).toEqual(['left', 'right']);
  });

  it('no longer advertises a 360° swarm (every wave is 360° now)', () => {
    expect(WAVE_MODIFIERS.swarm.name).toBe('Pincer Swarm');
    expect(BOUNTY_MUTATORS.swarm.name).not.toContain('360');
  });
});

describe('High-Altitude Theater retune', () => {
  it('uses a readable 0.875 zoom with bounds that fill the viewport', () => {
    const world = createInitialWorldState();
    world.activeBounty = {
      contract: { id: 'x', stageId: 'dark-5', variant: 'standard', mutatorId: 'high_altitude', createdAt: 0, source: 'dev' },
    } as unknown as typeof world.activeBounty;
    const ab = computeArenaBounds(world);
    expect(ab.kind).toBe('high_altitude');
    expect(ab.cameraZoom).toBe(HIGH_ALTITUDE_ZOOM);
    expect((ab.maxX - ab.minX) * ab.cameraZoom).toBeCloseTo(WORLD_W, -1);
    expect((ab.maxY - ab.minY) * ab.cameraZoom).toBeCloseTo(WORLD_H, -1);
  });

  it('holds standoff rings farther out only in High-Altitude', () => {
    const world = createInitialWorldState();
    expect(getStandoffRangeMult(world)).toBe(1);
    world.arenaBounds = { ...world.arenaBounds, kind: 'high_altitude', minX: -91, maxX: WORLD_W + 91, minY: -51, maxY: WORLD_H + 51, cameraZoom: HIGH_ALTITUDE_ZOOM };
    expect(getStandoffRangeMult(world)).toBe(HIGH_ALTITUDE_STANDOFF_MULT);
    world.player.x = WORLD_W / 2;
    world.player.y = WORLD_H / 2;
    let i = 0;
    const rng = () => ((i++ * 0.37) % 1);
    const pt = pickStandoffPoint(world, WORLD_W / 2 + 300, WORLD_H / 2, 200, 220, rng);
    expect(Math.hypot(pt.x - world.player.x, pt.y - world.player.y)).toBeGreaterThanOrEqual(200 * 0.75);
  });
});
