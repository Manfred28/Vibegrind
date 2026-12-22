import { describe, expect, it } from 'vitest';
import { evaluateBuildForAct } from '../balanceAnalyzer';
import { suggestBuildImprovement } from '../buildAdvisor';
import { createModuleItem, createWeaponItem } from '../catalog';
import {
  compileCastPlan,
  getOverloadedBurningBonus,
  getPayloadOverloadMult,
  PAYLOAD_OVERLOAD_THRESHOLD,
} from '../chainCompiler';
import { ModuleItem } from '../types';

const weapon = createWeaponItem('clockwork_rotary', 'ace', {
  forcedSlots: 9,
  forcedLockedSlots: {},
  itemLevel: 80,
});
const mod = (id: string) => createModuleItem(id, 'ace', false, 80);
const slotsOf = (ids: string[]): Record<number, ModuleItem | null> =>
  Object.fromEntries(Array.from({ length: 9 }, (_, i) => [i, ids[i] ? mod(ids[i]) : null]));
const payloadOf = (ids: string[]) =>
  compileCastPlan(weapon, slotsOf(ids)).blocks[0].triggers[0].payload;
const rate = (slots: Record<number, ModuleItem | null>) =>
  evaluateBuildForAct(compileCastPlan(weapon, slots), weapon, 8, 4, {
    areaLevelOverride: 80,
    isEndlessDark: true,
  }).ratioToActTarget;

describe('Payload overload', () => {
  it('leaves modest payloads alone and always rewards more boost', () => {
    expect(getPayloadOverloadMult(PAYLOAD_OVERLOAD_THRESHOLD)).toBe(1);
    let last = 0;
    for (let boost = 1; boost < 200; boost += 1) {
      const total = boost * getPayloadOverloadMult(boost);
      expect(total).toBeGreaterThan(last);
      last = total;
    }
  });

  it('softens a deep payload stack but not a plain one', () => {
    expect(payloadOf(['gyro_glaive', 'on_hit_trigger', 'heavy_brass', 'magma_mortar']).overloadMult).toBe(1);
    const stacked = payloadOf([
      'tri_fan', 'gyro_glaive', 'on_hit_trigger', 'heavy_brass', 'deadeye_lens', 'sniper_choke', 'tri_fan', 'magma_mortar',
    ]);
    expect(stacked.overloadMult).toBeLessThan(0.7);
  });

  it('counts vs-Burning bonuses under the same curve, leaving modest payloads alone', () => {
    expect(getOverloadedBurningBonus(2, 0.7)).toBeCloseTo(0.7, 6);
    const one = getOverloadedBurningBonus(40, 0.7);
    const two = getOverloadedBurningBonus(40, 1.4);
    expect(one).toBeLessThan(0.7);
    expect(one).toBeGreaterThan(0);
    expect(two).toBeGreaterThan(one);
  });

  it('never overloads shots fired straight from the barrel', () => {
    const plan = compileCastPlan(weapon, slotsOf(['tri_fan', 'heavy_brass', 'deadeye_lens', 'magma_mortar']));
    expect(plan.blocks[0].overloadMult).toBe(1);
  });
});

describe('Build advisor', () => {
  it('suggests a real gain from owned gear, using modules once and never the same slot twice', () => {
    const slots = slotsOf(['gyro_glaive', 'on_hit_trigger', 'homing_fins', 'magma_mortar']);
    const cargo = ['tri_fan', 'heavy_brass', 'sniper_choke'].map(mod);
    const suggestion = suggestBuildImprovement(weapon, slots, cargo, rate);
    expect(suggestion).not.toBeNull();
    const next = { ...slots };
    for (const step of suggestion!.steps) {
      if (step.kind === 'install') next[step.slotIndex] = step.incoming;
      else [next[step.fromSlot], next[step.toSlot]] = [next[step.toSlot], next[step.fromSlot]];
    }
    expect(rate(next)).toBeCloseTo(suggestion!.after, 5);
    expect(suggestion!.after).toBeGreaterThan(suggestion!.before * 1.08);
  });

  it('stays quiet when nothing helps', () => {
    expect(suggestBuildImprovement(weapon, slotsOf([]), [], () => 1)).toBeNull();
  });
});

describe('Pulse Relay rating', () => {
  const pulseGain = (carrier: string[]) => {
    const chain = [...carrier, 'fuse_timer_trigger', 'flak_canister'];
    return rate(slotsOf(chain)) / rate(slotsOf(carrier));
  };

  it('does not credit pulses to ricochet rounds that are spent on their first hit', () => {
    const plain = pulseGain(['rivet_bolt']);
    const ricochet = pulseGain(['ricochet_rim', 'rivet_bolt']);
    expect(ricochet).toBeLessThan(plain * 1.35);
  });

  it('still credits ricochet rounds that pierce and keep flying', () => {
    const spent = pulseGain(['ricochet_rim', 'rivet_bolt']);
    const piercing = pulseGain(['ricochet_rim', 'piercing_nose', 'rivet_bolt']);
    expect(piercing).toBeGreaterThan(spent * 1.3);
  });
});
