import { describe, expect, it } from 'vitest';
import { createPowerCubeItem, createPrismConduitCube } from '../defenseCatalog';
import {
  ABSOLUTE_DEFENSE_CAP,
  BASE_ARMOR_CAP,
  BASE_EVASION_CAP,
  BASE_HULL_HP,
  compileDefenseProfile,
  computeArmorMitigation,
  computeEvadeChance,
  computeShieldAndHullHit,
  evaluateDefenseMetrics,
  getScaledEnemyAttack,
  stepEvasionEntropy,
} from '../defenseCompiler';

describe('defenseCompiler', () => {
  it('returns clean baseline stats for an empty 3x3 grid', () => {
    const profile = compileDefenseProfile(
      { rows: 3, cols: 3, cells: Array(9).fill(null) },
      []
    );
    expect(profile.maxHull).toBe(BASE_HULL_HP);
    expect(profile.maxShield).toBe(0);
    expect(profile.armor).toBe(0);
    expect(profile.evasion).toBe(0);
    expect(profile.cellSynergies.every((c) => !c.active)).toBe(true);
  });

  it('bounds armor mitigation and evade chance below their caps', () => {
    expect(computeArmorMitigation(0, 100)).toBe(0);
    expect(computeArmorMitigation(1e6, 50)).toBeLessThanOrEqual(BASE_ARMOR_CAP);
    expect(computeArmorMitigation(1e6, 50, ABSOLUTE_DEFENSE_CAP)).toBeLessThanOrEqual(
      ABSOLUTE_DEFENSE_CAP
    );

    expect(computeEvadeChance(0, 100)).toBe(0);
    expect(computeEvadeChance(1e6, 50)).toBeLessThanOrEqual(BASE_EVASION_CAP);
  });

  it('resolves deterministic evasion entropy over repeated rolls', () => {
    let entropy = 0;
    let evades = 0;
    for (let i = 0; i < 20; i++) {
      const res = stepEvasionEntropy(entropy, 0.5);
      entropy = res.nextEntropy;
      if (!res.hit) evades++;
    }
    expect(evades).toBe(10);
  });

  it('absorbs damage with shield before spilling into hull', () => {
    const profile = compileDefenseProfile(
      {
        rows: 3,
        cols: 3,
        cells: [
          createPowerCubeItem('shield', 'ace', { itemLevel: 50 }),
          createPowerCubeItem('armor', 'ace', { itemLevel: 50 }),
          null,
          null,
          null,
          null,
          null,
          null,
          null,
        ],
      },
      []
    );
    const hit = computeShieldAndHullHit(
      profile,
      profile.maxShield,
      profile.maxShield + 30,
      false,
      false
    );
    expect(hit.shieldAbsorbed).toBeCloseTo(profile.maxShield, 5);
    expect(hit.shieldBroke).toBe(true);
    expect(hit.hullDamage).toBeGreaterThan(0);
  });

  it('activates Prism Conduit wildcard synergy amplification and grades EHP', () => {
    const cells = Array(9).fill(null);
    cells[0] = createPowerCubeItem('armor', 'warden', { itemLevel: 60 });
    cells[1] = createPrismConduitCube(60);
    cells[2] = createPowerCubeItem('hull', 'warden', { itemLevel: 60 });

    const profile = compileDefenseProfile({ rows: 3, cols: 3, cells }, []);
    expect(profile.maxHull).toBeGreaterThan(BASE_HULL_HP);
    expect(profile.armor).toBeGreaterThan(0);

    const metrics = evaluateDefenseMetrics(profile, 60);
    expect(metrics.compositeEhp).toBeGreaterThan(BASE_HULL_HP);
    expect(['S+', 'S', 'A', 'B', 'C', 'D']).toContain(metrics.overallTier);
  });

  it('keeps current-level cubes in step with enemy damage across Endless Dark', () => {
    const aceGrid = (level: number) =>
      compileDefenseProfile(
        {
          rows: 3,
          cols: 3,
          cells: (['armor', 'hull', 'shield', 'evasion', 'hull', 'armor', 'hull', 'shield', 'evasion'] as const).map(
            (type) => createPowerCubeItem(type, 'ace', { itemLevel: level, synergyId: null, allowAffix: false })
          ),
        },
        []
      );
    const at = (depth: number) => {
      const metrics = evaluateDefenseMetrics(aceGrid(40 + depth), 40 + depth);
      const hit = getScaledEnemyAttack('tabby_pellet', 40 + depth).damage;
      return { hits: metrics.compositeEhp / hit, tier: metrics.overallTier };
    };
    // The flat base hull does not grow, so a small loss is expected.
    expect(at(50).hits / at(25).hits).toBeGreaterThan(0.92);
    expect(at(50).tier).toBe(at(25).tier);
    // Gear left behind at D-25 must read worse at D-50.
    const stale = evaluateDefenseMetrics(aceGrid(65), 90);
    expect(['A', 'B', 'C', 'D']).toContain(stale.overallTier);
  });

  it('keeps Tuxedo dash slashes well below the telegraphed Void-Lance', () => {
    const slash = getScaledEnemyAttack('void_slash', 68);
    const lance = getScaledEnemyAttack('void_lance', 68);
    expect(slash.isHeavy).toBe(false);
    expect(lance.isHeavy).toBe(true);
    expect(slash.damage).toBeLessThanOrEqual(lance.damage * 0.5);
  });
});
