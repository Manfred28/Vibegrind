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
  applyCorrosiveStatus,
  applyRimeAndShatter,
  resolveBulletFuseKind,
  triggerCorrosiveContagion,
  updateFireZonesAndStatus,
  updateSirenDrops,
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
    dirty.rimeStacksOnHit = 2;
    dirty.spireRadius = 116;
    dirty.pincerSide = -1;
    dirty.corrosiveStacksOnHit = 2;
    dirty.bellowsMaxRadius = 64;
    dirty.waspCorrodedBonusPerStack = 0.14;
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

    const spire = { ...createDefaultPlayerBullet(), spireRadius: 116 };
    expect(resolveBulletFuseKind(spire)).toBe('cryoSpire');

    const shrapnel = { ...flak, isShrapnel: true };
    expect(resolveBulletFuseKind(shrapnel)).toBeNull();
  });
});

describe('Cryo Rime/Shatter & Corrosive status mechanics', () => {
  it('chills up to 5 stacks to Freeze non-bosses, and Shatters only Frozen targets on Crit or heavy hit', () => {
    const world = createInitialWorldState();
    const target = makeTestEnemy({ id: 501, x: 420, y: 260, hp: 5000, maxHp: 5000 });
    world.enemies.push(target);

    // 2 Chill stacks, non-crit -> NO shatter, NOT frozen
    const b1 = applyRimeAndShatter(world, target, 100, false, 2, 0, 0, false, 1, 'hoarfrost', 0, [], 0);
    expect(b1).toBe(false);
    expect(target.rimeStacks).toBe(2);
    expect(target.frozenTimer ?? 0).toBe(0);

    // Another +2 Chill stacks (total 4), non-crit -> STILL NO shatter, NOT frozen
    const b2 = applyRimeAndShatter(world, target, 100, false, 2, 0, 0, false, 1, 'hoarfrost', 0, [], 0);
    expect(b2).toBe(false);
    expect(target.rimeStacks).toBe(4);
    expect(target.frozenTimer ?? 0).toBe(0);

    // +1 more stack reaches 5 -> FREEZES target (does NOT pop Shatter on a light non-crit)
    const b3 = applyRimeAndShatter(world, target, 100, false, 1, 0, 0, false, 1, 'hoarfrost', 0, [], 0);
    expect(b3).toBe(false);
    expect(target.frozenTimer ?? 0).toBeGreaterThan(0);

    // Critical Hit against Frozen target -> SHATTER pops, clears freeze & applies DR immunity!
    const hpBeforeShatter = target.hp;
    const critPop = applyRimeAndShatter(world, target, 100, true, 0, 0, 0, false, 1, 'hoarfrost', 0, [], 0);
    expect(critPop).toBe(true);
    expect(target.rimeStacks).toBe(0);
    expect(target.frozenTimer ?? 0).toBe(0);
    expect(target.freezeDrLevel).toBe(3);
    expect(target.hp).toBeLessThan(hpBeforeShatter);

    // Non-frozen enemy with 1 Chill stack hit by Crit -> does NOT shatter (Phase 1 CC rule)
    const unchilled = makeTestEnemy({ id: 502, x: 460, y: 260, hp: 5000, maxHp: 5000 });
    world.enemies.push(unchilled);
    applyRimeAndShatter(world, unchilled, 100, false, 1, 0, 0, false, 1, 'hoarfrost', 0, [], 0);
    const nonFrozenCrit = applyRimeAndShatter(world, unchilled, 100, true, 0, 0, 0, false, 1, 'hoarfrost', 0, [], 0);
    expect(nonFrozenCrit).toBe(false);
  });

  it('applies Corroded stacking DoT, Hull Boil at 5 stacks, and Contagion spread on death', () => {
    const world = createInitialWorldState();
    const victim = makeTestEnemy({ id: 601, x: 400, y: 260, hp: 2000, maxHp: 2000 });
    const neighbor = makeTestEnemy({ id: 602, x: 460, y: 260, hp: 2000, maxHp: 2000 });
    world.enemies.push(victim, neighbor);

    // Build 3 stacks -> no Hull Boil yet without Alkahest
    applyCorrosiveStatus(world, victim, 100, 3, 0.34, 0, 0, 'vitriol', 0);
    expect(victim.corrodedStacks).toBe(3);
    expect(victim.hp).toBe(2000);

    // Reach 5 stacks -> Hull Boil burst damages victim
    applyCorrosiveStatus(world, victim, 100, 2, 0.34, 0, 0, 'vitriol', 0);
    expect(victim.corrodedStacks).toBe(5);
    expect(victim.hp).toBeLessThan(2000);

    // Contagion on death spreads Corroded stacks to nearby enemies
    triggerCorrosiveContagion(world, victim, () => {});
    expect(neighbor.corrodedStacks ?? 0).toBeGreaterThanOrEqual(2);
    expect(neighbor.hp).toBeLessThan(2000);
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

  it('updateSirenDrops with Static Coil survives mid-blast enemy splices without crashing or double-hitting', () => {
    const world = createInitialWorldState();
    // Place 5 low-HP enemies inside the Dive-Siren blast + Static Coil chain range
    for (let i = 1; i <= 5; i += 1) {
      world.enemies.push(
        makeTestEnemy({
          id: i,
          x: 400 + i * 18,
          y: 300,
          hp: 10,
          maxHp: 100,
        })
      );
    }

    const sd = world.sirenDrops[0];
    sd.active = true;
    sd.age = 0.5;
    sd.delay = 0.4;
    sd.targetX = 445;
    sd.targetY = 300;
    sd.radius = 120;
    sd.damage = 120;
    sd.staticChainJumps = 3;
    sd.staticChainRange = 160;
    sd.staticChainDamageMult = 0.4;
    sd.triggers = [];

    const onEnemyDeath = vi.fn((e: EnemyUnit) => {
      const idx = world.enemies.findIndex((u) => u.id === e.id);
      if (idx >= 0) world.enemies.splice(idx, 1);
    });

    expect(() => updateSirenDrops(world, 0.016, onEnemyDeath)).not.toThrow();
    expect(world.enemies).toHaveLength(0);
    expect(onEnemyDeath).toHaveBeenCalledTimes(5);
  });
});


