import { describe, expect, it } from 'vitest';
import { createInitialWorldState } from '../engineState';
import { HAZARD_REGISTRY, resetWorldHazards } from '../engine/hazardRegistry';

describe('hazardRegistry', () => {
  it('registers all 12 arena hazards with unique keys', () => {
    const keys = HAZARD_REGISTRY.map((h) => h.key);
    expect(keys.length).toBe(12);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('clears every registered hazard array and player webSlow state on reset', () => {
    const world = createInitialWorldState();
    world.lavaFissures.push({} as never);
    world.runeSeals.push({} as never);
    world.sanctuaryZones.push({} as never);
    world.mawLanterns.push({} as never);
    world.mawJawRails.push({} as never);
    world.haloMines.push({} as never);
    world.prismTripwires.push({} as never);
    world.prismPylons.push({} as never);
    world.volatileBlasts.push({} as never);
    world.webSlowZones.push({} as never);
    world.activeHooks.push({} as never);
    world.bossBeams.push({} as never);
    world.player.webSlowed = true;
    world.player.webSlowMult = 0.5;

    resetWorldHazards(world);

    expect(world.lavaFissures).toHaveLength(0);
    expect(world.runeSeals).toHaveLength(0);
    expect(world.sanctuaryZones).toHaveLength(0);
    expect(world.mawLanterns).toHaveLength(0);
    expect(world.mawJawRails).toHaveLength(0);
    expect(world.haloMines).toHaveLength(0);
    expect(world.prismTripwires).toHaveLength(0);
    expect(world.prismPylons).toHaveLength(0);
    expect(world.volatileBlasts).toHaveLength(0);
    expect(world.webSlowZones).toHaveLength(0);
    expect(world.activeHooks).toHaveLength(0);
    expect(world.bossBeams).toHaveLength(0);
    expect(world.player.webSlowed).toBe(false);
    expect(world.player.webSlowMult).toBe(1);
  });
});
