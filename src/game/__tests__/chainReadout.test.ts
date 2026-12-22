import { describe, expect, it } from 'vitest';
import { createModuleItem, createWeaponItem } from '../catalog';
import { compileCastPlan } from '../chainCompiler';
import {
  describeBuildRating,
  describeCastPlan,
  resolveBarrelModules,
  translateChainWarning,
} from '../chainReadout';
import type { ModuleItem } from '../types';

function buildWeapon(slots: number) {
  return createWeaponItem('sopwith_rivet', 'ace', {
    forcedSlots: slots,
    forcedLockedSlots: {},
    itemLevel: 20,
  });
}

function readout(slots: Record<number, ModuleItem | null>, totalSlots = 6) {
  const weapon = buildWeapon(totalSlots);
  const plan = compileCastPlan(weapon, slots);
  return describeCastPlan(plan, resolveBarrelModules(weapon, slots));
}

describe('chainReadout', () => {
  it('describes a multicast + trigger chain with the forwarded modifier in words', () => {
    const r = readout({
      0: createModuleItem('twin_barrel', 'standard', false, 20),
      1: createModuleItem('rivet_bolt', 'standard', false, 20),
      2: createModuleItem('on_hit_trigger', 'standard', false, 20),
      3: createModuleItem('heavy_brass', 'standard', false, 20),
      4: createModuleItem('arc_spark', 'standard', false, 20),
    });
    expect(r.sentences).toHaveLength(1);
    expect(r.sentences[0]).toMatch(/^Fires 2× Rivet Bolt\./);
    expect(r.sentences[0]).toMatch(/On hit → launches Arc Spark \(\+\d+% from Heavy Shot\)\./);
    expect(r.issues).toEqual([]);
  });

  it('flags a trigger with nothing after it as a dead slot in plain words', () => {
    const r = readout({
      0: createModuleItem('rivet_bolt', 'standard', false, 20),
      1: createModuleItem('heavy_brass', 'standard', false, 20),
      2: createModuleItem('rivet_bolt', 'standard', false, 20),
      3: createModuleItem('on_kill_trigger', 'standard', false, 20),
    });
    expect(r.sentences[0]).toBe('Fires Rivet Bolt.');
    expect(r.sentences[1]).toMatch(/^Then fires Rivet Bolt \(\+\d+% from Heavy Shot\)\. Then it repeats\.$/);
    expect(r.issues).toContain(
      'Slot 4 (On Kill) does nothing: Triggers need a projectile after them.'
    );
  });

  it('describes on-kill twin bursts and trailing modifiers', () => {
    const r = readout({
      0: createModuleItem('rivet_bolt', 'standard', false, 20),
      1: createModuleItem('on_kill_trigger', 'standard', false, 20),
      2: createModuleItem('arc_spark', 'standard', false, 20),
      3: createModuleItem('heavy_brass', 'standard', false, 20),
      4: createModuleItem('piercing_nose', 'standard', false, 20),
    });
    expect(r.sentences[0]).toBe('Fires Rivet Bolt. On kill → launches 2× Arc Spark.');
    expect(r.issues).toEqual([
      'Slots 4 and 5 do nothing: modifiers only boost a projectile placed after them.',
    ]);
  });

  it('explains an empty barrel and nested trigger chains', () => {
    expect(readout({}).sentences).toEqual([
      'No projectile slotted, so the gun fires a basic Brass Primer.',
    ]);
    expect(readout({}).issues).toEqual([]);

    const nested = readout(
      {
        0: createModuleItem('rivet_bolt', 'standard', false, 20),
        1: createModuleItem('on_hit_trigger', 'standard', false, 20),
        2: createModuleItem('rivet_bolt', 'standard', false, 20),
        3: createModuleItem('on_hit_trigger', 'standard', false, 20),
        4: createModuleItem('arc_spark', 'standard', false, 20),
      },
      6
    );
    expect(nested.sentences[0]).toBe(
      'Fires Rivet Bolt. On hit → launches Rivet Bolt, which on hit → launches Arc Spark.'
    );
  });

  it('translates orphaned triggers and rating tiers', () => {
    expect(
      translateChainWarning('On Hit at Slot 1 needs a projectile before it to trigger from.')
    ).toBe('Slot 1 (On Hit) does nothing: Triggers need a projectile before them.');
    expect(translateChainWarning('Something new')).toBe('Something new');
    expect(describeBuildRating({ tier: 'S', actNumber: 3, ratioToActTarget: 2 })).toBe('well ahead of Act 3');
    expect(describeBuildRating({ tier: 'D', actNumber: 1, ratioToActTarget: 0.3 })).toMatch(/^underpowered for Act 1/);
  });

  it('only calls an Endless Dark build ready when pilots usually clear with it', () => {
    const rate = (tier: 'B' | 'S' | 'S+', ratioToActTarget: number) =>
      describeBuildRating({ tier, actNumber: 4, ratioToActTarget }, true);
    expect(rate('B', 1.1)).toMatch(/^risky/);
    expect(rate('S', 2.2)).toMatch(/expect some losses$/);
    expect(rate('S+', 3.5)).toBe('ready for this depth');
    expect(rate('S+', 8)).toBe('far stronger than this depth needs');
  });
});
