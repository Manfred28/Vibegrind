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
  summarizeVoidDecay,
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

  it('anchors Endless Dark Void-Decay to stageAreaLevel even when camping an older weapon', () => {
    const weapon55 = createWeaponItem('sparkcoil_detonator', 'ace', {
      forcedSlots: 5,
      forcedLockedSlots: {},
      itemLevel: 55,
    });
    const slots = {
      0: createModuleItem('tri_fan', 'ace', false, 55),
      1: createModuleItem('arc_spark', 'ace', false, 55),
      2: createModuleItem('on_hit_trigger', 'ace', false, 55),
      3: createModuleItem('flak_canister', 'ace', false, 55),
    };

    const atLevel = compileCastPlan(weapon55, slots, undefined, undefined, 58);
    expect(Object.keys(atLevel.slotCalibrationLag)).toHaveLength(0);

    const campedDeep = compileCastPlan(weapon55, slots, undefined, undefined, 70);
    expect(campedDeep.slotCalibrationLag[0]?.efficiencyMult).toBe(0.75);
    expect(campedDeep.slotCalibrationLag[2]?.efficiencyMult).toBe(0.75);
    expect(campedDeep.blocks[0].triggers[0].payload.damage).toBeLessThan(
      atLevel.blocks[0].triggers[0].payload.damage
    );
  });

  it('passes the carrier volley penalty to payloads and widens stacked Wingtip Pods spread', () => {
    const weapon = createWeaponItem('sparkcoil_detonator', 'ace', {
      forcedSlots: 6,
      forcedLockedSlots: {},
      itemLevel: 55,
    });
    const soloWtp = compileCastPlan(weapon, {
      0: createModuleItem('wingtip_pods', 'ace', false, 55),
      1: createModuleItem('arc_spark', 'ace', false, 55),
    });
    const stackedWtp = compileCastPlan(weapon, {
      0: createModuleItem('tri_fan', 'ace', false, 55),
      1: createModuleItem('wingtip_pods', 'ace', false, 55),
      2: createModuleItem('arc_spark', 'ace', false, 55),
    });
    expect(soloWtp.blocks[0].wingtipConvergeDeg).toBeGreaterThan(0);
    expect(stackedWtp.blocks[0].wingtipConvergeDeg).toBe(0);
    expect(stackedWtp.blocks[0].spreadDeg).toBeGreaterThan(soloWtp.blocks[0].spreadDeg);

    const singleCarrierChain = compileCastPlan(weapon, {
      0: createModuleItem('arc_spark', 'ace', false, 55),
      1: createModuleItem('on_hit_trigger', 'ace', false, 55),
      2: createModuleItem('tri_fan', 'ace', false, 55),
      3: createModuleItem('flak_canister', 'ace', false, 55),
    });
    const doubleMulticastChain = compileCastPlan(weapon, {
      0: createModuleItem('tri_fan', 'ace', false, 55),
      1: createModuleItem('arc_spark', 'ace', false, 55),
      2: createModuleItem('on_hit_trigger', 'ace', false, 55),
      3: createModuleItem('tri_fan', 'ace', false, 55),
      4: createModuleItem('flak_canister', 'ace', false, 55),
    });
    const singleChildMult = singleCarrierChain.blocks[0].triggers[0].payload.chainDamageMult;
    const doubleChildMult = doubleMulticastChain.blocks[0].triggers[0].payload.chainDamageMult;
    // The child inherits part of the carrier volley's damage penalty; a two-multicast chain this short
    // stays under the overload threshold...
    expect(doubleChildMult).toBeLessThan(singleChildMult * 0.8);
    expect(doubleMulticastChain.blocks[0].triggers[0].payload.overloadMult).toBe(1);
    // ...and the three carriers still add up to more payload damage than one.
    expect(doubleChildMult * 3).toBeGreaterThan(singleChildMult * 1.2);
  });

  it('keeps back-to-back riveted projectiles very rare when rolling weapon locked slots', () => {
    let multiLockedWeapons = 0;
    let backToBackProjCount = 0;
    for (let i = 0; i < 600; i += 1) {
      const w = createWeaponItem('sopwith_rivet', 'ace', {
        forcedSlots: 8,
        itemLevel: 40,
      });
      const indices = Object.keys(w.lockedSlots)
        .map(Number)
        .sort((a, b) => a - b);
      if (indices.length >= 2) {
        multiLockedWeapons += 1;
        for (let k = 1; k < indices.length; k += 1) {
          if (
            w.lockedSlots[indices[k - 1]]?.kind === 'projectile' &&
            w.lockedSlots[indices[k]]?.kind === 'projectile'
          ) {
            backToBackProjCount += 1;
            break;
          }
        }
      }
    }
    expect(multiLockedWeapons).toBeGreaterThan(50);
    expect(backToBackProjCount / multiLockedWeapons).toBeLessThan(0.06);
  });

  it('summarizes Void-Decay total penalty percentage and max slot decay cleanly', () => {
    expect(summarizeVoidDecay(undefined)).toEqual({
      decayedSlotCount: 0,
      totalDecayPct: 0,
      maxSlotDecayPct: 0,
    });
    expect(summarizeVoidDecay({})).toEqual({
      decayedSlotCount: 0,
      totalDecayPct: 0,
      maxSlotDecayPct: 0,
    });
    expect(
      summarizeVoidDecay({
        0: { gapIlvl: 15, efficiencyMult: 0.75, referenceIlvl: 60 },
        3: { gapIlvl: 25, efficiencyMult: 0.55, referenceIlvl: 60 },
      })
    ).toEqual({
      decayedSlotCount: 2,
      totalDecayPct: 70,
      maxSlotDecayPct: 45,
    });
  });
});


