import { describe, expect, it } from 'vitest';
import { createInitialWorldState, type EnemyUnit } from '../engineState';
import { applyRimeAndShatter, updateFireZonesAndStatus } from '../ordnanceCombat';

function makeEnemy(overrides: Partial<EnemyUnit> & { id: number }): EnemyUnit {
  return {
    kind: 'tabby_scout',
    level: 45,
    x: 500,
    y: 260,
    vx: 0,
    vy: 0,
    angle: 0,
    radius: 22,
    hp: 5000,
    maxHp: 5000,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    fireCooldown: 0.1,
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
    targetX: 500,
    targetY: 260,
    scoreValue: 100,
    dropChance: 0,
    isElite: false,
    ...overrides,
  };
}

describe('Cryo Chill, Freeze DR, Boss Frostbound & Shatter (Phase 1 §5.1 / ORD-R3)', () => {
  it('follows Freeze DR progression 1.2s -> 0.6s -> 0.3s -> immune, and resets after 10s', () => {
    const world = createInitialWorldState();
    const mob = makeEnemy({ id: 1, fireCooldown: 0.05, telegraphTimer: 0.7 });
    world.enemies.push(mob);

    // Freeze #1 -> 1.2s, clears stacks, restarts interrupted telegraph
    applyRimeAndShatter(world, mob, 50, false, 5, 0, 0, false, 1, 'hoarfrost', 0, [], 0);
    expect(mob.frozenTimer).toBeCloseTo(1.2, 2);
    expect(mob.freezeDrLevel).toBe(1);
    expect(mob.freezeDrTimer).toBeCloseTo(10, 2);
    expect(mob.rimeStacks).toBe(0);
    expect(mob.telegraphTimer).toBe(0);

    // Tick through thaw -> fireCooldown must be clamped to >= 0.4s on thaw
    updateFireZonesAndStatus(world, 1.25, () => {});
    expect(mob.frozenTimer ?? 0).toBe(0);
    expect(mob.fireCooldown).toBeGreaterThanOrEqual(0.4);

    // Freeze #2 -> 0.6s (0.5x DR)
    applyRimeAndShatter(world, mob, 50, false, 5, 0, 0, false, 1, 'hoarfrost', 0, [], 0);
    expect(mob.frozenTimer).toBeCloseTo(0.6, 2);
    expect(mob.freezeDrLevel).toBe(2);
    updateFireZonesAndStatus(world, 0.65, () => {});

    // Freeze #3 -> 0.3s (0.25x DR)
    applyRimeAndShatter(world, mob, 50, false, 5, 0, 0, false, 1, 'hoarfrost', 0, [], 0);
    expect(mob.frozenTimer).toBeCloseTo(0.3, 2);
    expect(mob.freezeDrLevel).toBe(3);
    updateFireZonesAndStatus(world, 0.35, () => {});

    // Attempt #4 while DR immune -> cannot freeze!
    applyRimeAndShatter(world, mob, 50, false, 5, 0, 0, false, 1, 'hoarfrost', 0, [], 0);
    expect(mob.frozenTimer ?? 0).toBe(0);
    expect(mob.freezeDrLevel).toBe(3);

    // Wait >10s for DR immunity reset -> next 5 stacks freezes for full 1.2s again
    updateFireZonesAndStatus(world, 10.2, () => {});
    expect(mob.freezeDrLevel).toBe(0);
    expect(mob.freezeDrTimer ?? 0).toBe(0);
    applyRimeAndShatter(world, mob, 50, false, 5, 0, 0, false, 1, 'hoarfrost', 0, [], 0);
    expect(mob.frozenTimer).toBeCloseTo(1.2, 2);
  });

  it('never freezes bosses; applies Frostbound (1.5s) followed by 6s Frostbound immunity', () => {
    const world = createInitialWorldState();
    const boss = makeEnemy({ id: 2, kind: 'boss_zeppelin', hp: 50000, maxHp: 50000 });
    world.enemies.push(boss);

    applyRimeAndShatter(world, boss, 200, true, 5, 0, 0, false, 1, 'hoarfrost', 0, [], 0);
    expect(boss.frozenTimer ?? 0).toBe(0);
    expect(boss.frostboundTimer).toBeCloseTo(1.5, 2);
    expect(boss.rimeStacks).toBe(0);

    // Let Frostbound expire -> enters 6s immunity
    updateFireZonesAndStatus(world, 1.55, () => {});
    expect(boss.frostboundTimer ?? 0).toBe(0);
    expect(boss.frostboundImmunityTimer ?? 0).toBeGreaterThan(5.5);

    // While immune, 5 Chill stacks do NOT re-apply Frostbound or freeze
    applyRimeAndShatter(world, boss, 200, true, 5, 0, 0, false, 1, 'hoarfrost', 0, [], 0);
    expect(boss.frozenTimer ?? 0).toBe(0);
    expect(boss.frostboundTimer ?? 0).toBe(0);
  });

  it('only Shatters Frozen targets (on crit or >=12% max HP hit), ending freeze and granting immediate DR immunity', () => {
    const world = createInitialWorldState();
    const mob = makeEnemy({ id: 3, hp: 1000, maxHp: 1000 });
    world.enemies.push(mob);

    // Freeze at 5 stacks
    applyRimeAndShatter(world, mob, 40, false, 5, 0, 0, false, 1, 'hoarfrost', 0, [], 0);
    expect(mob.frozenTimer ?? 0).toBeGreaterThan(0);

    // Small non-crit hit (<12% max HP) does NOT shatter
    const smallHit = applyRimeAndShatter(world, mob, 50, false, 0, 0, 0, false, 1, 'hoarfrost', 0, [], 0);
    expect(smallHit).toBe(false);
    expect(mob.frozenTimer ?? 0).toBeGreaterThan(0);

    // Heavy hit (>=12% max HP = 120+) SHATTERS immediately, ends freeze, sets DR immune (level 3, 10s), and enforces thaw cooldown >=0.4s
    const hpBefore = mob.hp;
    const heavyPop = applyRimeAndShatter(world, mob, 150, false, 0, 0, 0, false, 1, 'hoarfrost', 0, [], 0);
    expect(heavyPop).toBe(true);
    expect(mob.frozenTimer ?? 0).toBe(0);
    expect(mob.freezeDrLevel).toBe(3);
    expect(mob.freezeDrTimer).toBeCloseTo(10, 2);
    expect(mob.fireCooldown).toBeGreaterThanOrEqual(0.4);
    expect(mob.hp).toBeLessThan(hpBefore);
  });
});
