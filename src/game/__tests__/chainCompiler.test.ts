import { describe, expect, it } from 'vitest';
import { createModuleItem, createWeaponItem } from '../catalog';
import {
  MAX_CHAIN_DEPTH,
  applyAttackSpeedDiminishingReturns,
  applyCooldownReductionDiminishingReturns,
  applyCritChanceDiminishingReturns,
  applyVortexAoeDiminishingReturns,
  compileCastPlan,
  getModifierSaturationWeight,
} from '../chainCompiler';

describe('chainCompiler', () => {
  it('compiles an empty weapon into a safe fallback primer block', () => {
    const weapon = createWeaponItem('sopwith_rivet', 'standard', {
      forcedSlots: 4,
      forcedLockedSlots: {},
      itemLevel: 10,
    });
    const plan = compileCastPlan(weapon, {});
    expect(plan.blocks.length).toBeGreaterThanOrEqual(1);
    expect(plan.blocks[0].damage).toBeGreaterThan(0);
    expect(plan.maxDepth).toBe(0);
  });

  it('applies upstream modifiers to the following projectile block', () => {
    const weapon = createWeaponItem('sopwith_rivet', 'standard', {
      forcedSlots: 4,
      forcedLockedSlots: {},
      itemLevel: 20,
    });
    const baseShot = createModuleItem('rivet_bolt', 'standard', false, 20);
    const dmgMod = createModuleItem('heavy_brass', 'brass', false, 20);

    const plainPlan = compileCastPlan(weapon, { 0: baseShot });
    const buffedPlan = compileCastPlan(weapon, { 0: dmgMod, 1: baseShot });

    expect(buffedPlan.blocks[0].damage).toBeGreaterThan(
      plainPlan.blocks[0].damage
    );
  });

  it('compiles trigger chains with depth <= MAX_CHAIN_DEPTH', () => {
    const weapon = createWeaponItem('sopwith_rivet', 'ace', {
      forcedSlots: 8,
      forcedLockedSlots: {},
      itemLevel: 40,
    });
    const p1 = createModuleItem('rivet_bolt', 'standard', false, 40);
    const t1 = createModuleItem('on_hit_trigger', 'standard', false, 40);
    const p2 = createModuleItem('rivet_bolt', 'standard', false, 40);
    const t2 = createModuleItem('on_hit_trigger', 'standard', false, 40);
    const p3 = createModuleItem('rivet_bolt', 'standard', false, 40);
    const t3 = createModuleItem('on_hit_trigger', 'standard', false, 40);
    const p4 = createModuleItem('rivet_bolt', 'standard', false, 40);

    const plan = compileCastPlan(weapon, {
      0: p1,
      1: t1,
      2: p2,
      3: t2,
      4: p3,
      5: t3,
      6: p4,
    });

    expect(plan.maxDepth).toBeGreaterThanOrEqual(1);
    expect(plan.maxDepth).toBeLessThanOrEqual(MAX_CHAIN_DEPTH);
    expect(plan.blocks[0].triggers.length).toBeGreaterThan(0);
  });

  it('enforces diminishing returns curves and modifier saturation', () => {
    expect(getModifierSaturationWeight(0)).toBe(1.0);
    expect(getModifierSaturationWeight(5)).toBeLessThan(1.0);
    expect(getModifierSaturationWeight(99)).toBeGreaterThan(0);

    expect(applyAttackSpeedDiminishingReturns(0)).toBe(0);
    expect(applyAttackSpeedDiminishingReturns(2.0)).toBeLessThan(2.0);

    expect(applyCooldownReductionDiminishingReturns(0)).toBe(0);
    expect(applyCooldownReductionDiminishingReturns(0.95)).toBeLessThan(0.95);

    expect(applyCritChanceDiminishingReturns(0)).toBe(0);
    expect(applyCritChanceDiminishingReturns(1.5)).toBeLessThan(1.5);

    expect(applyVortexAoeDiminishingReturns(1.0)).toBe(1.0);
    expect(applyVortexAoeDiminishingReturns(3.0)).toBeLessThan(3.0);
  });
});
