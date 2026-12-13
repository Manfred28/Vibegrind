import { describe, expect, it, vi } from 'vitest';
import { createModuleItem, createWeaponItem } from '../catalog';
import { compileCastPlan } from '../chainCompiler';
import {
  createDefaultPlayerBullet,
  createInitialWorldState,
  findAutoAimTarget,
  resetPlayerBulletExperimentalFields,
  type EnemyUnit,
} from '../engineState';
import {
  resolveBulletFuseKind,
  updateFireZonesAndStatus,
} from '../ordnanceCombat';

function makeTestEnemy(overrides: Partial<EnemyUnit> & { id: number; x: number; y: number }): EnemyUnit {
  return {
    kind: 'void_tuxedo',
    level: 45,
    vx: 0,
    vy: 0,
    angle: 0,
    radius: 22,
    hp: 100,
    maxHp: 100,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    fireCooldown: 1,
    stateTimer: 0,
    telegraphTimer: 0,
    telegraphAngle: 0,
    hitFlash: 0,
    igniteDps: 0,
    igniteTimer: 0,
    igniteTickAccum: 0,
    napalmTickAccum: 0,
    scorchedTimer: 0,
    scorchedBonus: 0,
    sunderTimer: 0,
    sunderBonus: 0,
    phase: 1,
    spiralAngle: 0,
    orbitDir: 1,
    targetX: overrides.x,
    targetY: overrides.y,
    scoreValue: 100,
    dropChance: 0,
    isElite: false,
    ...overrides,
  };
}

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

describe('zone pulse triggers & auto-aim targeting', () => {
  it('invokes onEnemyDeath when a Napalm Pulse Relay Carbon-Arc beam kills an enemy', () => {
    const weapon = createWeaponItem('sopwith_rivet', 'ace', {
      forcedSlots: 4,
      forcedLockedSlots: {},
      itemLevel: 45,
    });
    const plan = compileCastPlan(weapon, {
      0: createModuleItem('napalm_canister', 'ace', false, 45),
      1: createModuleItem('fuse_timer_trigger', 'ace', false, 45),
      2: createModuleItem('carbon_beam', 'ace', false, 45),
    });

    const pulseTriggers = plan.blocks[0].triggers.filter((t) => t.event === 'onTimer');
    expect(pulseTriggers.length).toBeGreaterThan(0);

    const world = createInitialWorldState();
    const target = makeTestEnemy({ id: 101, x: 520, y: 300, hp: 5, maxHp: 100 });
    world.enemies.push(target);

    const zone = world.fireZones[0];
    zone.active = true;
    zone.x = 300;
    zone.y = 300;
    zone.radius = 60;
    zone.duration = 4.0;
    zone.age = 0;
    zone.dps = 10;
    zone.pulseTriggers = pulseTriggers;
    zone.pulseTimer = 0.74;
    zone.pulsesFired = 0;
    zone.expireAimAngle = 0;

    const onEnemyDeath = vi.fn((e: EnemyUnit) => {
      const idx = world.enemies.findIndex((u) => u.id === e.id);
      if (idx >= 0) world.enemies.splice(idx, 1);
    });

    updateFireZonesAndStatus(world, 0.05, onEnemyDeath);

    expect(target.hp).toBe(0);
    expect(onEnemyDeath).toHaveBeenCalledTimes(1);
    expect(onEnemyDeath).toHaveBeenCalledWith(target);
    expect(world.enemies).toHaveLength(0);
  });

  it('findAutoAimTarget ignores 0-HP enemies and prioritizes in-bounds vulnerable targets', () => {
    const world = createInitialWorldState();
    const ab = world.arenaBounds;
    const playerX = (ab.minX + ab.maxX) * 0.5;
    const playerY = (ab.minY + ab.maxY) * 0.5;

    const deadClosest = makeTestEnemy({ id: 1, x: playerX + 10, y: playerY, hp: 0 });
    const offscreenNear = makeTestEnemy({ id: 2, x: ab.minX - 60, y: playerY, hp: 80 });
    const invulnNear = makeTestEnemy({ id: 3, x: playerX + 40, y: playerY, hp: 80, invulnTimer: 1.2 });
    const validFar = makeTestEnemy({ id: 4, x: playerX + 180, y: playerY, hp: 80 });

    world.enemies.push(deadClosest, offscreenNear, invulnNear, validFar);
    expect(findAutoAimTarget(world, playerX, playerY)?.id).toBe(4);

    // Without valid vulnerable in-bounds targets, falls back to in-bounds invulnerable before off-screen
    world.enemies = [deadClosest, offscreenNear, invulnNear];
    expect(findAutoAimTarget(world, playerX, playerY)?.id).toBe(3);

    // When only 0-HP ghosts exist, returns null so auto-aim returns cleanly to idle
    world.enemies = [deadClosest];
    expect(findAutoAimTarget(world, playerX, playerY)).toBeNull();
  });
});

