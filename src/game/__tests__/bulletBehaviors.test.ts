import { describe, expect, it } from 'vitest';
import {
  createDefaultPlayerBullet,
  resetPlayerBulletExperimentalFields,
} from '../engineState';
import { resolveBulletFuseKind } from '../ordnanceCombat';

describe('bullet defaults & fuse behavior registry', () => {
  it('resets experimental bullet fields back to default factory parity', () => {
    const clean = createDefaultPlayerBullet();
    const dirty = createDefaultPlayerBullet();
    dirty.drillLatched = true;
    dirty.drillTargetId = 42;
    dirty.bolaHalfSpan = 28;
    dirty.orbitDetached = true;
    dirty.afterburnerIgnited = true;
    dirty.isMythicGhost = true;
    dirty.rehitCooldownIds.push(1, 2);
    dirty.rehitCooldownUntil.push(5, 6);

    resetPlayerBulletExperimentalFields(dirty);
    expect(dirty).toEqual(clean);
  });

  it('classifies every fuse-end detonation behavior and ignores shrapnel', () => {
    const base = createDefaultPlayerBullet();
    expect(resolveBulletFuseKind(base)).toBeNull();

    const flak = { ...createDefaultPlayerBullet(), proximityRadius: 48 };
    expect(resolveBulletFuseKind(flak)).toBe('flak');

    const napalm = { ...createDefaultPlayerBullet(), zoneRadius: 80 };
    expect(resolveBulletFuseKind(napalm)).toBe('napalm');

    const mine = { ...createDefaultPlayerBullet(), mineTriggerRadius: 44 };
    expect(resolveBulletFuseKind(mine)).toBe('skyMine');

    const vortex = { ...createDefaultPlayerBullet(), vortexRadius: 96 };
    expect(resolveBulletFuseKind(vortex)).toBe('vortex');

    const mortar = { ...createDefaultPlayerBullet(), slagSplitCount: 5 };
    expect(resolveBulletFuseKind(mortar)).toBe('magmaMortar');

    const shrapnel = { ...flak, isShrapnel: true };
    expect(resolveBulletFuseKind(shrapnel)).toBeNull();
  });
});
