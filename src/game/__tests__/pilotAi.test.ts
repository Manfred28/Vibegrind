import { describe, expect, it } from 'vitest';
import { createModuleItem, createWeaponItem } from '../catalog';
import { compileCastPlan } from '../chainCompiler';
import { runScenarioSimulation } from '../../../scripts/lib/scenarios';

describe('360° standoff pilot bot (Phase 0.2)', () => {
  it('covers more than 180° around threats in ring_360 without NaNs', () => {
    const weapon = createWeaponItem('clockwork_rotary', 'ace', {
      forcedSlots: 4,
      forcedLockedSlots: {},
      itemLevel: 45,
    });
    const plan = compileCastPlan(weapon, {
      0: createModuleItem('tri_fan', 'ace', false, 45),
      1: createModuleItem('heavy_brass', 'ace', false, 45),
      2: createModuleItem('rivet_bolt', 'ace', false, 45),
    });

    const metrics = runScenarioSimulation(plan, 'ring_360', 20261219, {
      level: 45,
      durationSec: 12,
    });

    expect(metrics.sawNaN).toBe(false);
    expect(metrics.angleCoverageDeg).toBeGreaterThan(180);
    expect(metrics.damageDealt).toBeGreaterThan(0);
  });
});
