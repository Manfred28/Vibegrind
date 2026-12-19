import { describe, expect, it } from 'vitest';
import { getUnlockedModuleIdsForAct } from '../campaign';
import { ALL_MODULE_ARCHETYPES, MODULE_BLUEPRINTS } from '../catalog';
import {
  ALL_SCENARIO_IDS,
  getScenarioAnswersFromPool,
  MODULE_ROLES,
  SCENARIO_FIRST_ACT,
} from '../moduleRoles';

describe('module role inventory (ORD-R1 / Phase 0.6)', () => {
  it('has a 1:1 mapping with MODULE_BLUEPRINTS', () => {
    const bpIds = [...ALL_MODULE_ARCHETYPES].sort();
    const roleIds = Object.keys(MODULE_ROLES).sort();
    expect(roleIds).toEqual(bpIds);

    for (const id of roleIds) {
      expect(MODULE_ROLES[id].archetypeId).toBe(id);
      expect(MODULE_ROLES[id].identity.trim().length).toBeGreaterThan(10);
      expect(MODULE_ROLES[id].lever.trim().length).toBeGreaterThan(3);
    }
  });

  it('enforces generalist/specialist strongIn and weakIn invariants', () => {
    const validSet = new Set<string>(ALL_SCENARIO_IDS);
    for (const [id, role] of Object.entries(MODULE_ROLES)) {
      for (const sc of role.strongIn) expect(validSet.has(sc)).toBe(true);
      for (const sc of role.weakIn) expect(validSet.has(sc)).toBe(true);

      if (role.role === 'generalist') {
        expect(role.strongIn, `${id} generalist strongIn`).toEqual([]);
        expect(role.weakIn, `${id} generalist weakIn`).toEqual([]);
      } else {
        expect(role.strongIn.length, `${id} must claim at least 1 strongIn`).toBeGreaterThan(0);
        expect(role.weakIn.length, `${id} must declare at least 1 weakIn`).toBeGreaterThan(0);
        const overlap = role.strongIn.filter((sc) => role.weakIn.includes(sc));
        expect(overlap, `${id} strongIn/weakIn must not overlap`).toEqual([]);
      }
    }
  });

  it('ensures every active Act 1–4 threat scenario has at least one unlocked specialist projectile answer (§2.3)', () => {
    const isProjectile = (id: string) => MODULE_BLUEPRINTS[id]?.kind === 'projectile';
    for (let act = 1; act <= 4; act += 1) {
      const pool = getUnlockedModuleIdsForAct(act);
      for (const sc of ALL_SCENARIO_IDS) {
        if (SCENARIO_FIRST_ACT[sc] > act) continue;
        const answers = getScenarioAnswersFromPool(sc, pool, isProjectile);
        expect(
          answers.length,
          `Act ${act} must unlock >=1 specialist projectile for ${sc}`
        ).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('ensures no module blueprint uses an experimental flag and ball_lightning unlocks in Act 2 (ORD-R8)', () => {
    for (const [id, bp] of Object.entries(MODULE_BLUEPRINTS)) {
      expect((bp as { isExperimental?: boolean }).isExperimental, `${id} isExperimental`).toBeUndefined();
    }
    expect(getUnlockedModuleIdsForAct(2)).toContain('ball_lightning');
    expect(getUnlockedModuleIdsForAct(1)).not.toContain('ball_lightning');
  });
});
