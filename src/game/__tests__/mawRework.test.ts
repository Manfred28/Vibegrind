import { describe, expect, it } from 'vitest';
import { bossMawLeviathanHandler } from '../enemies/mawBoss';
import type { EnemyBehaviorContext } from '../enemies/types';
import { updateMawLanterns } from '../engine/hazardsSystem';
import {
  createInitialWorldState,
  WORLD_W,
  type EnemyUnit,
  type EngineWorldState,
} from '../engineState';
import { getCanonicalEnemyHp } from '../progression';

function spawnCharybdis(
  world: EngineWorldState,
  mawDepth = 5
): {
  boss: EnemyUnit;
  ctx: EnemyBehaviorContext;
} {
  world.isFinalMawRun = true;
  world.mawDepth = mawDepth;
  const init = bossMawLeviathanHandler.initSpawn({ world, edge: 'top' });
  const maxHp = getCanonicalEnemyHp('boss_maw_leviathan', 95, false, false);
  const boss: EnemyUnit = {
    id: world.nextEnemyId++,
    kind: 'boss_maw_leviathan',
    radius: bossMawLeviathanHandler.getRadius(false, false),
    hp: maxHp,
    maxHp,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    level: 95,
    scoreValue: bossMawLeviathanHandler.getScoreValue(false, false),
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
    y: 152,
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

describe('Leviathan-Cat Charybdis & M-10..M-50 Maw rework', () => {
  it('triggers instant frame-0 phase-opener attacks on P1->P2 and P2->P3 with zero busy stall', () => {
    const world = createInitialWorldState();
    const { boss, ctx } = spawnCharybdis(world, 5);

    // Put an active P1 jaw rail on screen to prove phase shift is NOT stalled by isBusyInAction
    bossMawLeviathanHandler.update(boss, ctx, 1 / 60, Math.PI / 2, false, true);
    expect(world.mawJawRails.length).toBeGreaterThanOrEqual(1);

    // Cross 67% HP -> instant P2 Lantern Awakened opener!
    boss.hp = Math.round(boss.maxHp * 0.66);
    bossMawLeviathanHandler.update(boss, ctx, 1 / 60, Math.PI / 2, false, true);

    expect(boss.phase).toBe(2);
    expect(boss.fireCooldown).toBe(0);
    expect(world.mawJawRails.length).toBe(0); // stale P1 rails purged
    expect(world.mawLanterns.length).toBeGreaterThanOrEqual(1);
    expect(world.enemyBullets.some((b) => b.active)).toBe(true);

    // Cross 34% HP -> instant P3 Maw Frenzy opener!
    boss.hp = Math.round(boss.maxHp * 0.33);
    bossMawLeviathanHandler.update(boss, ctx, 1 / 60, Math.PI / 2, false, true);

    expect(boss.phase).toBe(3);
    expect(boss.fireCooldown).toBe(0);
    expect(world.mawLanterns.length).toBe(0); // stale P2 lanterns purged
    expect(world.mawJawRails.length).toBeGreaterThanOrEqual(2);
    expect(
      world.enemyBullets.some((b) => b.active && b.style === 'boss_diamond')
    ).toBe(true);
  });

  it('keeps Phase 1 (Jaw-Snaps) and Phase 2 (Lanterns) distinct and combines them in Phase 3', () => {
    const runPhaseCycle = (phase: 1 | 2 | 3) => {
      const world = createInitialWorldState();
      const { boss, ctx } = spawnCharybdis(world, 5);
      boss.phase = phase;
      boss.hp = Math.round(boss.maxHp * (phase === 1 ? 0.95 : phase === 2 ? 0.55 : 0.2));
      const seen = {
        lanterns: false,
        jaws: false,
      };
      for (let step = 0; step < 360; step += 1) {
        boss.stateTimer += 1 / 60;
        bossMawLeviathanHandler.update(boss, ctx, 1 / 60, Math.PI / 2, false, true);
        if (world.mawLanterns.length > 0) seen.lanterns = true;
        if (world.mawJawRails.length > 0) seen.jaws = true;
      }
      return seen;
    };

    const p1 = runPhaseCycle(1);
    expect(p1.jaws).toBe(true);
    expect(p1.lanterns).toBe(false);

    const p2 = runPhaseCycle(2);
    expect(p2.lanterns).toBe(true);
    expect(p2.jaws).toBe(false);

    const p3 = runPhaseCycle(3);
    expect(p3.lanterns).toBe(true);
    expect(p3.jaws).toBe(true);
  });

  it('activates M-10 Trench Undertow orthogonal cross-jaws and M-20 rotating twin-lures that lock before burst', () => {
    // M-10: Phase 3 opener spawns intersecting horizontal + vertical jaw rails
    const w10 = createInitialWorldState();
    const { boss: b10, ctx: c10 } = spawnCharybdis(w10, 10);
    b10.phase = 2;
    b10.hp = Math.round(b10.maxHp * 0.33);
    bossMawLeviathanHandler.update(b10, c10, 1 / 60, Math.PI / 2, false, true);
    expect(w10.mawJawRails.some((r) => r.axis === 'horizontal')).toBe(true);
    expect(w10.mawJawRails.some((r) => r.axis === 'vertical')).toBe(true);

    // M-20: Phase 2 opener spawns flanked pair of rotating Lantern Ring-Gates that lock after 72% telegraph
    const w20 = createInitialWorldState();
    const { boss: b20, ctx: c20 } = spawnCharybdis(w20, 20);
    b20.hp = Math.round(b20.maxHp * 0.66);
    bossMawLeviathanHandler.update(b20, c20, 1 / 60, Math.PI / 2, false, true);
    expect(w20.mawLanterns.length).toBeGreaterThanOrEqual(2);
    expect(Math.abs(w20.mawLanterns[0].gapRotSpeed ?? 0)).toBeGreaterThan(0);

    const initialAngle = w20.mawLanterns[0].gapAngle;
    const lockStepCount = Math.ceil(w20.mawLanterns[0].telegraphSec * 0.75 * 60);
    for (let i = 0; i < lockStepCount; i += 1) {
      updateMawLanterns(w20, 1 / 60);
    }
    const lockedAngle = w20.mawLanterns[0].gapAngle;
    expect(lockedAngle).not.toBeCloseTo(initialAngle, 3);
    // Advance 6 more frames (still before detonation): angle must remain locked!
    for (let i = 0; i < 6; i += 1) {
      updateMawLanterns(w20, 1 / 60);
    }
    expect(w20.mawLanterns[0].gapAngle).toBeCloseTo(lockedAngle, 5);
  });

  it('escalates cleanly across M-30 Abyssal Eddy, M-40 Echo Leviathan, and M-50 Abyssal Maelstrom apex climax', () => {
    // M-30: Churns live trench vortex eddy on Phase 2 break (no Echo yet)
    const w30 = createInitialWorldState();
    const { boss: b30, ctx: c30 } = spawnCharybdis(w30, 30);
    b30.hp = Math.round(b30.maxHp * 0.66);
    bossMawLeviathanHandler.update(b30, c30, 1 / 60, Math.PI / 2, false, true);
    expect(w30.mawVortexes.length).toBe(1);
    expect(w30.mawEchoPhantom).toBeNull();

    // M-40: Churns eddy AND summons Echo Leviathan on Phase 2 break
    const w40 = createInitialWorldState();
    const { boss: b40, ctx: c40 } = spawnCharybdis(w40, 40);
    b40.hp = Math.round(b40.maxHp * 0.66);
    bossMawLeviathanHandler.update(b40, c40, 1 / 60, Math.PI / 2, false, true);
    expect(w40.mawVortexes.length).toBe(1);
    expect(w40.mawEchoPhantom?.active).toBe(true);
    expect(w40.mawEchoPhantom?.mirroredAction).toBe('tidal_fan');

    // M-50: Phase 3 Abyssal Maelstrom spawns twin counter-spiraling vortexes + dual-action maelstrom_combo Echo
    const w50 = createInitialWorldState();
    const { boss: b50, ctx: c50 } = spawnCharybdis(w50, 50);
    b50.phase = 2;
    b50.hp = Math.round(b50.maxHp * 0.33);
    bossMawLeviathanHandler.update(b50, c50, 1 / 60, Math.PI / 2, false, true);
    expect(w50.mawVortexes.length).toBe(2);
    expect(w50.mawVortexes[0].dir + w50.mawVortexes[1].dir).toBe(0);
    expect(w50.mawEchoPhantom?.active).toBe(true);
    expect(w50.mawEchoPhantom?.mirroredAction).toBe('maelstrom_combo');

    // Death must purge lanterns, jaws, vortexes, and echo phantom completely
    b50.hp = 0;
    bossMawLeviathanHandler.onDeath?.(b50, c50);
    expect(w50.mawLanterns).toHaveLength(0);
    expect(w50.mawJawRails).toHaveLength(0);
    expect(w50.mawVortexes).toHaveLength(0);
    expect(w50.mawEchoPhantom).toBeNull();
  });
});
