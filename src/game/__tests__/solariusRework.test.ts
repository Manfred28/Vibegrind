import { describe, expect, it } from 'vitest';
import { bossSolariusLightHandler } from '../enemies/solariusBoss';
import type { EnemyBehaviorContext } from '../enemies/types';
import { updateSolarSundials } from '../engine/hazardsSystem';
import {
  createInitialWorldState,
  WORLD_W,
  type EnemyUnit,
  type EngineWorldState,
} from '../engineState';
import { getCanonicalEnemyHp } from '../progression';

function spawnSolarius(world: EngineWorldState): {
  boss: EnemyUnit;
  ctx: EnemyBehaviorContext;
} {
  const init = bossSolariusLightHandler.initSpawn({ world, edge: 'top' });
  const maxHp = getCanonicalEnemyHp('boss_solarius_light', 100, false, false);
  const boss: EnemyUnit = {
    id: world.nextEnemyId++,
    kind: 'boss_solarius_light',
    radius: bossSolariusLightHandler.getRadius(false, false),
    hp: maxHp,
    maxHp,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    level: 100,
    scoreValue: bossSolariusLightHandler.getScoreValue(false, false),
    fireCooldown: 0,
    stateTimer: 0,
    phase: 1,
    angle: Math.PI / 2,
    spiralAngle: 0,
    orbitDir: 1,
    hitFlash: 0,
    igniteDps: 0,
    igniteTimer: 0,
    igniteTickAccum: 0,
    napalmTickAccum: 0,
    scorchedTimer: 0,
    scorchedBonus: 0,
    sunderTimer: 0,
    sunderBonus: 0,
    isElite: false,
    dropChance: 1,
    telegraphTimer: 0,
    telegraphAngle: Math.PI / 2,
    ...init,
    y: 148,
  };
  world.enemies.push(boss);
  world.player.x = WORLD_W * 0.5;
  world.player.y = 560;
  world.player.invulnTimer = 0;
  const ctx: EnemyBehaviorContext = {
    world,
    spawnEnemy: () => undefined,
    spawnPhysicalLoot: () => {},
  };
  return { boss, ctx };
}

describe('Arch-Seraph Solarius rework', () => {
  it('triggers immediate zero-delay phase-opener attacks on P1->P2 and P2->P3 transitions without stagger freezes', () => {
    const world = createInitialWorldState();
    const { boss, ctx } = spawnSolarius(world);

    // Trigger Phase 1 -> 2 crossing 67% HP
    boss.hp = Math.round(boss.maxHp * 0.66);
    bossSolariusLightHandler.update(boss, ctx, 1 / 60, Math.PI / 2, false, true);

    expect(boss.phase).toBe(2);
    expect(boss.fireCooldown).toBe(0);
    expect(boss.staggerTimer ?? 0).toBe(0);
    expect(world.haloMines.length).toBeGreaterThanOrEqual(1);
    expect(world.enemyBullets.some((b) => b.active)).toBe(true);

    // Trigger Phase 2 -> 3 crossing 34% HP
    boss.hp = Math.round(boss.maxHp * 0.33);
    bossSolariusLightHandler.update(boss, ctx, 1 / 60, Math.PI / 2, false, true);

    expect(boss.phase).toBe(3);
    expect(boss.fireCooldown).toBe(0);
    expect(boss.staggerTimer ?? 0).toBe(0);
    expect(world.prismPylons.length).toBe(3);
    expect(world.prismTripwires.length).toBe(3);
    expect(
      world.enemyBullets.some((b) => b.active && b.style === 'solar_disc')
    ).toBe(true);
  });

  it('keeps Phase 1 and Phase 2 mechanics distinct and combines them with Solar Sundials in Phase 3', () => {
    const runPhaseCycle = (phase: 1 | 2 | 3) => {
      const world = createInitialWorldState();
      const { boss, ctx } = spawnSolarius(world);
      boss.phase = phase;
      boss.hp = Math.round(boss.maxHp * (phase === 1 ? 0.95 : phase === 2 ? 0.55 : 0.2));
      const seen = {
        prisms: false,
        tripwires: false,
        halos: false,
        sundials: false,
        sickles: false,
      };
      for (let step = 0; step < 360; step += 1) {
        boss.stateTimer += 1 / 60;
        bossSolariusLightHandler.update(boss, ctx, 1 / 60, Math.PI / 2, false, true);
        if (world.prismPylons.length > 0) seen.prisms = true;
        if (world.prismTripwires.length > 0) seen.tripwires = true;
        if (world.haloMines.length > 0) seen.halos = true;
        if (world.solarSundials.length > 0) seen.sundials = true;
        if (world.enemyBullets.some((b) => b.active && b.style === 'solar_sickle')) {
          seen.sickles = true;
        }
      }
      return seen;
    };

    const p1 = runPhaseCycle(1);
    expect(p1.prisms).toBe(true);
    expect(p1.tripwires).toBe(true);
    expect(p1.halos).toBe(false);
    expect(p1.sundials).toBe(false);
    expect(p1.sickles).toBe(false);

    const p2 = runPhaseCycle(2);
    expect(p2.halos).toBe(true);
    expect(p2.sickles).toBe(true);
    expect(p2.prisms).toBe(false);
    expect(p2.tripwires).toBe(false);
    expect(p2.sundials).toBe(false);

    const p3 = runPhaseCycle(3);
    expect(p3.prisms).toBe(true);
    expect(p3.tripwires).toBe(true);
    expect(p3.halos).toBe(true);
    expect(p3.sundials).toBe(true);
    expect(p3.sickles).toBe(true);
  });

  it('locks Solar Astrolabe Sundial angle before ignition, damages along spokes, spares safe wedges, and purges when Solarius dies', () => {
    const world = createInitialWorldState();
    const { boss } = spawnSolarius(world);
    world.solarSundials.push({
      ownerEnemyId: boss.id,
      x: 500,
      y: 400,
      baseAngle: 0,
      rotationSpeed: 1.0,
      spokeCount: 4,
      spokeLength: 300,
      halfWidth: 10,
      age: 0,
      telegraphSec: 1.0,
      activeSec: 0.4,
      damage: 40,
      accuracy: 400,
      fired: false,
      isBoss: true,
    });

    let hits = 0;
    const damagePlayer = () => {
      hits += 1;
    };

    // Advance past 68% lock threshold; angle should freeze before ignition
    for (let i = 0; i < 45; i += 1) {
      updateSolarSundials(world, 1 / 60, damagePlayer);
    }
    const lockedAngle = world.solarSundials[0].baseAngle;
    for (let i = 0; i < 12; i += 1) {
      updateSolarSundials(world, 1 / 60, damagePlayer);
    }
    expect(world.solarSundials[0].baseAngle).toBeCloseTo(lockedAngle, 5);
    expect(hits).toBe(0);

    // Place player cleanly in the 45° safe wedge midway between spoke 0 and spoke 1 during ignition
    const safeAngle = lockedAngle + Math.PI / 4;
    world.player.x = 500 + Math.cos(safeAngle) * 140;
    world.player.y = 400 + Math.sin(safeAngle) * 140;
    for (let i = 0; i < 10; i += 1) {
      updateSolarSundials(world, 1 / 60, damagePlayer);
    }
    expect(world.solarSundials[0].fired).toBe(true);
    expect(hits).toBe(0);

    // Move player directly onto spoke 0 -> must take damage
    world.player.x = 500 + Math.cos(lockedAngle) * 140;
    world.player.y = 400 + Math.sin(lockedAngle) * 140;
    updateSolarSundials(world, 1 / 60, damagePlayer);
    expect(hits).toBe(1);

    // Kill owner -> sundial must purge immediately on next tick
    boss.hp = 0;
    updateSolarSundials(world, 1 / 60, damagePlayer);
    expect(world.solarSundials).toHaveLength(0);
  });
});
