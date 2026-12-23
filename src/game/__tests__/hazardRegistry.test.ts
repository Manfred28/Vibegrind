import { describe, expect, it } from 'vitest';
import { createInitialWorldState } from '../engineState';
import { HAZARD_REGISTRY, resetWorldHazards } from '../engine/hazardRegistry';

describe('hazardRegistry', () => {
  it('registers all 20 arena hazards with unique keys', () => {
    const keys = HAZARD_REGISTRY.map((h) => h.key);
    expect(keys.length).toBe(20);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('clears every registered hazard array, stormEye, and player webSlow state on reset', () => {
    const world = createInitialWorldState();
    world.lavaFissures.push({} as never);
    world.runeSeals.push({} as never);
    world.sanctuaryZones.push({} as never);
    world.mawLanterns.push({} as never);
    world.mawJawRails.push({} as never);
    world.mawVortexes.push({} as never);
    world.sirenBeacons.push({} as never);
    world.heistFlares.push({} as never);
    world.stormEye = {
      x: 640,
      y: 360,
      targetX: 640,
      targetY: 360,
      radius: 260,
      minRadius: 170,
      shrinkRate: 4,
      driftSpeed: 30,
      tickAccum: 0.4,
      damage: 14,
      accuracy: 100,
    };
    world.empSqualls.push({} as never);
    world.twinLinkConduits.push({} as never);
    world.haloMines.push({} as never);
    world.prismTripwires.push({} as never);
    world.prismPylons.push({} as never);
    world.solarSundials.push({} as never);
    world.vaultLockboxes.push({} as never);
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
    expect(world.mawVortexes).toHaveLength(0);
    expect(world.sirenBeacons).toHaveLength(0);
    expect(world.heistFlares).toHaveLength(0);
    expect(world.stormEye).toBeNull();
    expect(world.empSqualls).toHaveLength(0);
    expect(world.twinLinkConduits).toHaveLength(0);
    expect(world.haloMines).toHaveLength(0);
    expect(world.prismTripwires).toHaveLength(0);
    expect(world.prismPylons).toHaveLength(0);
    expect(world.solarSundials).toHaveLength(0);
    expect(world.vaultLockboxes).toHaveLength(0);
    expect(world.volatileBlasts).toHaveLength(0);
    expect(world.webSlowZones).toHaveLength(0);
    expect(world.activeHooks).toHaveLength(0);
    expect(world.bossBeams).toHaveLength(0);
    expect(world.player.webSlowed).toBe(false);
    expect(world.player.webSlowMult).toBe(1);
  });
});
