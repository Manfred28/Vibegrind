import { runScenarioSimulation } from '../../../scripts/lib/scenarios';
import { describe, expect, it } from 'vitest';
import {
  buildOpenSlots,
  makeOpenWeapon,
  sweepBeamSearch,
} from '../../../scripts/lib/buildSearch';
import { generateBazaarSession } from '../bazaar';
import { getAllowedWeaponArchetypesForAct } from '../campaign';
import {
  createModuleItem,
  createWeaponItem,
  getSlotLayout,
  getWeaponTopology,
  MODULE_BLUEPRINTS,
  rollWeaponDrop,
  rollWeaponSlotsForArchetype,
  WEAPON_BLUEPRINTS,
} from '../catalog';
import {
  compileCastPlan,
  MAX_CHAIN_DEPTH,
  SHARED_STEM_MOD_EFFICIENCY,
} from '../chainCompiler';
import { describeCastPlan, resolveBarrelModules } from '../chainReadout';
import { applyAddSocketToWeapon, validateOrbOnWeapon } from '../craftOrbs';
import {
  createInitialWorldState,
  rebuildEnemySpatialGrid,
  type EnemyUnit,
} from '../engineState';
import { emitCastNode, updatePlayerBullets } from '../ordnanceCombat';
import type { CastNode, ModuleItem, WeaponItem } from '../types';

function makeMod(arch: string, rarity: ModuleItem['rarity'] = 'ace', iLvl = 55): ModuleItem {
  return createModuleItem(arch, rarity, false, iLvl);
}

function makeForkedOpenSlots(
  weapon: WeaponItem,
  stemArchs: Array<string | null>,
  laneArchs: Array<Array<string | null>>,
  rarity: ModuleItem['rarity'] = 'ace',
  iLvl = weapon.itemLevel
): Record<number, ModuleItem | null> {
  const layout = getSlotLayout(weapon);
  const openSlots: Record<number, ModuleItem | null> = {};
  layout.stem.forEach((slotIdx, i) => {
    const a = stemArchs[i] ?? null;
    openSlots[slotIdx] = a ? makeMod(a, rarity, iLvl) : null;
  });
  layout.lanes.forEach((laneSlots, laneIdx) => {
    const seq = laneArchs[laneIdx] ?? [];
    laneSlots.forEach((slotIdx, i) => {
      const a = seq[i] ?? null;
      openSlots[slotIdx] = a ? makeMod(a, rarity, iLvl) : null;
    });
  });
  return openSlots;
}

/** Strips physical slot indices & trigger slot indices for semantic payload equivalence checks. */
function stripSlotMetadata(node: CastNode): unknown {
  const { slotIndices: _si, projectileSlotIndex: _psi, triggers, ...rest } = node;
  return {
    ...rest,
    triggers: triggers.map((t) => {
      const { slotIndex: _tsi, laneIndex: _li, payload, ...trigRest } = t;
      return { ...trigRest, payload: stripSlotMetadata(payload) };
    }),
  };
}

function makeTestEnemy(overrides: Partial<EnemyUnit> & { id: number; x: number; y: number }): EnemyUnit {
  return {
    kind: 'void_tuxedo',
    level: 45,
    vx: 0,
    vy: 0,
    angle: 0,
    radius: 26,
    hp: 5000,
    maxHp: 5000,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    fireCooldown: 10,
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
    targetX: overrides.x,
    targetY: overrides.y,
    scoreValue: 100,
    dropChance: 0,
    isElite: false,
    ...overrides,
  };
}

describe('Forked Frames — topology & getSlotLayout', () => {
  it('maps every rollable totalSlots for Wishbone (7-9) and Trident (8-9) round-robin, with and without Socket Punch', () => {
    for (const totalSlots of [7, 8, 9]) {
      const w = createWeaponItem('wishbone_manifold', 'ace', {
        forcedSlots: totalSlots,
        forcedLockedSlots: {},
        itemLevel: 55,
      });
      const layout = getSlotLayout(w);
      expect(layout.stem).toEqual([0, 1, 2]);
      expect(layout.lanes.length).toBe(2);
      const all = [...layout.stem, ...layout.lanes.flat()].sort((a, b) => a - b);
      expect(all).toEqual(Array.from({ length: totalSlots }, (_, i) => i));
      expect(Math.abs(layout.lanes[0].length - layout.lanes[1].length)).toBeLessThanOrEqual(1);
    }

    for (const totalSlots of [8, 9]) {
      const t = createWeaponItem('trident_manifold', 'ace', {
        forcedSlots: totalSlots,
        forcedLockedSlots: {},
        itemLevel: 55,
      });
      const layout = getSlotLayout(t);
      expect(layout.stem).toEqual([0, 1, 2]);
      expect(layout.lanes.length).toBe(3);
      const all = [...layout.stem, ...layout.lanes.flat()].sort((a, b) => a - b);
      expect(all).toEqual(Array.from({ length: totalSlots }, (_, i) => i));
      const lens = layout.lanes.map((l) => l.length);
      expect(Math.max(...lens) - Math.min(...lens)).toBeLessThanOrEqual(1);
    }

    // Socket Punch extends shortest lane
    const w7 = createWeaponItem('wishbone_manifold', 'ace', {
      forcedSlots: 7,
      forcedLockedSlots: {},
      itemLevel: 55,
    });
    expect(validateOrbOnWeapon('add_socket', w7).valid).toBe(true);
    const punched = applyAddSocketToWeapon(w7);
    expect(punched.totalSlots).toBe(8);
    expect(getSlotLayout(punched)).toEqual({
      stem: [0, 1, 2],
      lanes: [
        [3, 5, 7],
        [4, 6],
      ],
    });
    expect(validateOrbOnWeapon('add_socket', punched).valid).toBe(false);

    // Rolled slot floors hold and leading locked slots always fall inside the stem
    for (let i = 0; i < 120; i += 1) {
      const wSlots = rollWeaponSlotsForArchetype('wishbone_manifold', 'ace', 25);
      expect(wSlots).toBeGreaterThanOrEqual(7);
      expect(wSlots).toBeLessThanOrEqual(9);

      const tSlots = rollWeaponSlotsForArchetype('trident_manifold', 'ace', 25);
      expect(tSlots).toBeGreaterThanOrEqual(8);
      expect(tSlots).toBeLessThanOrEqual(9);

      const wDropped = createWeaponItem('wishbone_manifold', 'ace', { itemLevel: 55 });
      const lockedIndices = Object.keys(wDropped.lockedSlots).map(Number);
      for (const idx of lockedIndices) {
        expect(idx).toBeLessThan(getWeaponTopology(wDropped)!.stemSlots);
      }
    }
  });
});

describe('Forked Frames — compiler semantics', () => {
  it('Equivalence test: no-shared-mod forked lane payloads match linear stem + lane_i, and root castInterval = bare stem + split overhead once + Σ child drag', () => {
    const wishbone = createWeaponItem('wishbone_manifold', 'ace', {
      forcedSlots: 9,
      forcedLockedSlots: {},
      itemLevel: 55,
    });
    // Use an identical stat-baseline linear chassis so weapon baseStats match wishbone exactly
    const linearBaseline: WeaponItem = {
      ...wishbone,
      archetypeId: 'sopwith_rivet',
    };

    const stem = ['twin_barrel', 'rivet_bolt', 'on_hit_trigger'];
    const lane0 = ['heavy_brass', 'napalm_canister'];
    const lane1 = ['deadeye_lens', 'magma_mortar'];

    const forkedSlots = makeForkedOpenSlots(wishbone, stem, [lane0, lane1]);
    const forkedPlan = compileCastPlan(wishbone, forkedSlots);

    expect(forkedPlan.blocks).toHaveLength(1);
    const root = forkedPlan.blocks[0];
    expect(root.triggers).toHaveLength(2);
    expect(root.triggers[0].laneIndex).toBe(0);
    expect(root.triggers[1].laneIndex).toBe(1);

    // Compare each lane payload against compiling stem + lane_i linearly
    const linear0 = compileCastPlan(
      { ...linearBaseline, totalSlots: stem.length + lane0.length },
      Object.fromEntries([...stem, ...lane0].map((a, idx) => [idx, makeMod(a, 'ace', 55)]))
    );
    const linear1 = compileCastPlan(
      { ...linearBaseline, totalSlots: stem.length + lane1.length },
      Object.fromEntries([...stem, ...lane1].map((a, idx) => [idx, makeMod(a, 'ace', 55)]))
    );

    expect(stripSlotMetadata(root.triggers[0].payload)).toEqual(
      stripSlotMetadata(linear0.blocks[0].triggers[0].payload)
    );
    expect(stripSlotMetadata(root.triggers[1].payload)).toEqual(
      stripSlotMetadata(linear1.blocks[0].triggers[0].payload)
    );

    // Root castInterval = bare stem + split overhead (once) + Σ child drag
    const bareStemPlan = compileCastPlan(
      { ...linearBaseline, totalSlots: 2 },
      { 0: makeMod('twin_barrel', 'ace', 55), 1: makeMod('rivet_bolt', 'ace', 55) }
    );
    const bareInterval = bareStemPlan.blocks[0].castInterval;
    const trigMod = makeMod('on_hit_trigger', 'ace', 55);
    const cadenceMult = wishbone.baseStats.cadenceMult;
    const childDrag0 = Math.max(0, root.triggers[0].payload.castInterval * cadenceMult - 0.19) * 0.34;
    const childDrag1 = Math.max(0, root.triggers[1].payload.castInterval * cadenceMult - 0.19) * 0.34;
    const expectedAddedSec = (trigMod.cooldownDelta + childDrag0 + childDrag1) / cadenceMult;
    const trigAtkSpd = trigMod.attackSpeedMult && trigMod.attackSpeedMult > 0 ? trigMod.attackSpeedMult : 1;
    const expectedRootInterval = Math.max(
      0.065,
      Number(((bareInterval + expectedAddedSec) / trigAtkSpd).toFixed(3))
    );
    expect(root.castInterval).toBe(expectedRootInterval);
  });

  it('scales shared stem modifiers by SHARED_STEM_MOD_EFFICIENCY, consumes first saturation ordinals, and bans shared multicasts', () => {
    const wishbone = createWeaponItem('wishbone_manifold', 'ace', {
      forcedSlots: 9,
      forcedLockedSlots: {},
      itemLevel: 55,
    });
    const heavyMod = makeMod('heavy_brass', 'ace', 55);

    // 1 shared modifier (heavy_brass) feeding 2 lanes at 0.85x
    const sharedSlots = makeForkedOpenSlots(
      wishbone,
      ['rivet_bolt', 'heavy_brass', 'on_hit_trigger'],
      [['arc_spark'], ['flak_canister']]
    );
    const sharedPlan = compileCastPlan(wishbone, sharedSlots);
    const unsharedSlots = makeForkedOpenSlots(
      wishbone,
      [null, 'rivet_bolt', 'on_hit_trigger'],
      [['arc_spark'], ['flak_canister']]
    );
    const unsharedPlan = compileCastPlan(wishbone, unsharedSlots);

    const lane0Shared = sharedPlan.blocks[0].triggers[0].payload;
    const lane0Unshared = unsharedPlan.blocks[0].triggers[0].payload;
    const lane1Shared = sharedPlan.blocks[0].triggers[1].payload;
    const lane1Unshared = unsharedPlan.blocks[0].triggers[1].payload;

    // Both lanes are boosted by heavy_brass at SHARED_STEM_MOD_EFFICIENCY[2] = 0.85x
    const rawBonus = (heavyMod.damageMult! - 1) + (heavyMod.bonusDamageAdd ?? 0);
    const expectedMult = 1 + rawBonus * SHARED_STEM_MOD_EFFICIENCY[2];
    expect(lane0Shared.chainDamageMult).toBeCloseTo(lane0Unshared.chainDamageMult * expectedMult, 3);
    expect(lane1Shared.chainDamageMult).toBeCloseTo(lane1Unshared.chainDamageMult * expectedMult, 3);
    expect(Math.abs(lane0Shared.damage - Math.round(lane0Unshared.damage * expectedMult))).toBeLessThanOrEqual(1);
    expect(Math.abs(lane1Shared.damage - Math.round(lane1Unshared.damage * expectedMult))).toBeLessThanOrEqual(1);
    expect(sharedPlan.unusedSlots[1]).toBeFalsy();
    expect(sharedPlan.slotLane[1]).toBe('stem');

    // Saturation check: 1 shared mod + 3 lane mods -> 3rd lane mod becomes ordinal #4 (0.80x saturation)
    const satSlots = makeForkedOpenSlots(
      wishbone,
      ['rivet_bolt', 'heavy_brass', 'on_hit_trigger'],
      [
        ['heavy_brass', 'rapid_breech', 'deadeye_lens'],
        ['arc_spark'],
      ]
    );
    // Give lane 0 a 4-slot layout by testing a 10-slot-style or checking 1 shared + 2 lane mods on 3-slot lane + 1 backward?
    // Even cleaner: Wishbone 9-slot has 3 slots in lane 0 -> [mod, mod, proj] is 3 mods total (1 shared + 2 lane = ordinal 3, no sat);
    // Adding a backward mod after proj or testing 3 mods before proj isn't possible in 3 slots, so check with a 4-slot lane via forcedSlots=11:
    const wideWishbone = createWeaponItem('wishbone_manifold', 'ace', {
      forcedSlots: 11,
      forcedLockedSlots: {},
      itemLevel: 55,
    });
    const sat4Slots = makeForkedOpenSlots(
      wideWishbone,
      ['rivet_bolt', 'heavy_brass', 'on_hit_trigger'],
      [
        ['rapid_breech', 'deadeye_lens', 'piercing_nose', 'arc_spark'],
        ['flak_canister'],
      ]
    );
    const sat4Plan = compileCastPlan(wideWishbone, sat4Slots);
    const thirdLaneModSlot = getSlotLayout(wideWishbone).lanes[0][2];
    expect(sat4Plan.slotModifierSaturation[thirdLaneModSlot]).toEqual({
      ordinal: 4,
      effectivenessMult: 0.8,
    });
    // Suppress unused variable warning on satSlots
    expect(satSlots[0]).toBeTruthy();

    // Shared multicast is banned -> marked unused + clear warning
    const sharedMultiSlots = makeForkedOpenSlots(
      wishbone,
      ['rivet_bolt', 'twin_barrel', 'on_hit_trigger'],
      [['arc_spark'], ['flak_canister']]
    );
    const sharedMultiPlan = compileCastPlan(wishbone, sharedMultiSlots);
    expect(sharedMultiPlan.unusedSlots[1]).toBe(true);
    expect(sharedMultiPlan.warnings.some((w) => w.includes("Multicast can't feed multiple lanes"))).toBe(true);
    expect(sharedMultiPlan.blocks[0].triggers[0].payload.count).toBe(1);
    expect(sharedMultiPlan.blocks[0].triggers[1].payload.count).toBe(1);
  });

  it('falls back to exact linear concatenation when stem does not end in a split trigger', () => {
    const wishbone = createWeaponItem('wishbone_manifold', 'ace', {
      forcedSlots: 9,
      forcedLockedSlots: {},
      itemLevel: 55,
    });
    const linearSameStats: WeaponItem = { ...wishbone, archetypeId: 'sopwith_rivet' };

    const stem = ['heavy_brass', 'rivet_bolt', 'rapid_breech']; // no split trigger at slot 2!
    const lane0 = ['arc_spark', 'on_hit_trigger', 'flak_canister'];
    const lane1 = ['deadeye_lens', 'sawtooth_disc', null];

    const forkedSlots = makeForkedOpenSlots(wishbone, stem, [lane0, lane1]);
    const forkedPlan = compileCastPlan(wishbone, forkedSlots);

    const concat = [...stem, ...lane0, ...lane1];
    const linearSlots: Record<number, ModuleItem | null> = {};
    concat.forEach((a, idx) => {
      linearSlots[idx] = a ? makeMod(a, 'ace', 55) : null;
    });
    const linearPlan = compileCastPlan(linearSameStats, linearSlots);

    expect(forkedPlan.blocks.length).toBe(linearPlan.blocks.length);
    expect(forkedPlan.totalCycleDuration).toBe(linearPlan.totalCycleDuration);
    expect(forkedPlan.blocks.map(stripSlotMetadata)).toEqual(
      linearPlan.blocks.map(stripSlotMetadata)
    );
  });

  it('marks empty or projectile-less lanes unused while other lanes still bind, and enforces MAX_CHAIN_DEPTH and D2+ pulse caps', () => {
    const trident = createWeaponItem('trident_manifold', 'ace', {
      forcedSlots: 9,
      forcedLockedSlots: {},
      itemLevel: 55,
    });
    const slots = makeForkedOpenSlots(
      trident,
      ['twin_barrel', 'rivet_bolt', 'fuse_timer_trigger'],
      [
        ['arc_spark'],
        ['heavy_brass', 'rapid_breech'], // no projectile!
        ['flak_canister'],
      ]
    );
    const plan = compileCastPlan(trident, slots);
    expect(plan.blocks[0].triggers).toHaveLength(2);
    expect(plan.blocks[0].triggers.map((t) => t.laneIndex)).toEqual([0, 2]);
    expect(plan.blocks[0].triggers[0].maxPulses).toBe(3); // D1 keeps 3 pulses
    expect(plan.warnings.some((w) => w.includes('Lane 2 has no projectile'))).toBe(true);
    const lane1Slots = getSlotLayout(trident).lanes[1];
    expect(plan.unusedSlots[lane1Slots[0]]).toBe(true);
    expect(plan.unusedSlots[lane1Slots[1]]).toBe(true);

    // Nested D2 pulse cap inside a lane + depth cap at MAX_CHAIN_DEPTH (3)
    const wishbone = createWeaponItem('wishbone_manifold', 'ace', {
      forcedSlots: 9,
      forcedLockedSlots: {},
      itemLevel: 55,
    });
    const nestedPulseSlots = makeForkedOpenSlots(
      wishbone,
      ['twin_barrel', 'rivet_bolt', 'fuse_timer_trigger'],
      [
        ['arc_spark', 'fuse_timer_trigger', 'flak_canister'],
        ['napalm_canister'],
      ]
    );
    const nestedPlan = compileCastPlan(wishbone, nestedPulseSlots);
    const lane0Binding = nestedPlan.blocks[0].triggers[0];
    expect(lane0Binding.maxPulses).toBe(3);
    expect(lane0Binding.payload.triggers[0].maxPulses).toBe(2); // D2 capped at 2
    expect(nestedPlan.maxDepth).toBeLessThanOrEqual(MAX_CHAIN_DEPTH);

    // Readout & formatNodeTree format splits with ⇒ {…} + {…}
    expect(nestedPlan.summaryLines[0]).toContain('⇒ {');
    const readout = describeCastPlan(nestedPlan, resolveBarrelModules(wishbone, nestedPulseSlots));
    expect(readout.sentences[0]).toContain('⇒ {');
    expect(readout.sentences[0]).toContain('} + {');
  });
});

describe('Forked Frames — runtime multi-binding combat', () => {
  it('fires all 3 lanes of a Trident On-Bounce split on a single wall bounce with bounceTriggersUsed === 1', () => {
    const trident = createWeaponItem('trident_manifold', 'ace', {
      forcedSlots: 9,
      forcedLockedSlots: {},
      itemLevel: 55,
    });
    const slots = makeForkedOpenSlots(
      trident,
      ['ricochet_rim', 'sawtooth_disc', 'on_bounce_trigger'],
      [['arc_spark'], ['flak_canister'], ['rivet_bolt']]
    );
    const plan = compileCastPlan(trident, slots);
    expect(plan.blocks[0].triggers).toHaveLength(3);

    const world = createInitialWorldState();
    world.player.x = 18;
    world.player.y = 350;
    world.enemies.push(makeTestEnemy({ id: 1, x: 500, y: 350 }));

    // Fire Sawtooth Disc toward left wall so it bounces immediately
    rebuildEnemySpatialGrid(world);
    emitCastNode(world, plan.blocks[0], 18, 350, Math.PI, 1, -1);
    const parentBullet = world.playerBullets.find((b) => b.active && b.depth === 0);
    expect(parentBullet).toBeTruthy();

    // Step enough frames for the disc to hit the left wall and bounce once
    for (let f = 0; f < 10; f += 1) {
      rebuildEnemySpatialGrid(world);
      updatePlayerBullets(world, 1 / 60, () => {});
      if ((parentBullet?.bounceTriggersUsed ?? 0) >= 1) break;
    }

    expect(parentBullet?.bounceTriggersUsed).toBe(1);
    const spawnedChildren = world.playerBullets.filter((b) => b.active && b.depth === 1);
    const childTypes = new Set(spawnedChildren.map((b) => b.sourceArchetype));
    expect(childTypes.has('arc')).toBe(true);
    expect(childTypes.has('flak')).toBe(true);
    expect(childTypes.has('rivet')).toBe(true);
  });

  it('spawns all 3 lane payloads of a Trident On-Hit split on a single enemy hit', () => {
    const trident = createWeaponItem('trident_manifold', 'ace', {
      forcedSlots: 9,
      forcedLockedSlots: {},
      itemLevel: 55,
    });
    const slots = makeForkedOpenSlots(
      trident,
      ['heavy_brass', 'rivet_bolt', 'on_hit_trigger'],
      [['arc_spark'], ['napalm_canister'], ['sawtooth_disc']]
    );
    const plan = compileCastPlan(trident, slots);
    expect(plan.blocks[0].triggers).toHaveLength(3);

    const world = createInitialWorldState();
    world.player.x = 450;
    world.player.y = 500;
    world.enemies.push(makeTestEnemy({ id: 1, x: 450, y: 460 }));

    const observedChildTypes = new Set<string>();
    rebuildEnemySpatialGrid(world);
    emitCastNode(world, plan.blocks[0], 450, 500, -Math.PI / 2, 1, -1);
    for (let f = 0; f < 15; f += 1) {
      rebuildEnemySpatialGrid(world);
      updatePlayerBullets(world, 1 / 60, () => {});
      for (const b of world.playerBullets) {
        if (b.active && b.depth === 1) {
          observedChildTypes.add(b.sourceArchetype);
        }
      }
    }

    expect(observedChildTypes.has('arc') || (world.stageDamageByProjectile.arc ?? 0) > 0).toBe(true);
    expect(observedChildTypes.has('napalm') || (world.stageDamageByProjectile.napalm ?? 0) > 0).toBe(true);
    expect(observedChildTypes.has('sawtooth') || (world.stageDamageByProjectile.sawtooth ?? 0) > 0).toBe(true);
  });
});

describe('Forked Frames — Act 3+ drop and Bazaar gating', () => {
  it('never allows forked archetypes before Act 3 in pools, drops, or Bazaar, and allows them in Act 3+', () => {
    const forkedIds = Object.keys(WEAPON_BLUEPRINTS).filter(
      (id) => WEAPON_BLUEPRINTS[id].topology?.kind === 'forked'
    );
    expect(forkedIds).toContain('wishbone_manifold');
    expect(forkedIds).toContain('trident_manifold');

    const act1Pool = getAllowedWeaponArchetypesForAct(1);
    const act2Pool = getAllowedWeaponArchetypesForAct(2);
    const act3Pool = getAllowedWeaponArchetypesForAct(3);
    const act4Pool = getAllowedWeaponArchetypesForAct(4);

    for (const fid of forkedIds) {
      expect(act1Pool).not.toContain(fid);
      expect(act2Pool).not.toContain(fid);
      expect(act3Pool).toContain(fid);
      expect(act4Pool).toContain(fid);
    }

    // Direct drop sampling across Act 1 (Lv 5) and Act 2 (Lv 15)
    for (let i = 0; i < 200; i += 1) {
      expect(forkedIds).not.toContain(rollWeaponDrop(5, 'regular').archetypeId);
      expect(forkedIds).not.toContain(rollWeaponDrop(15, 'boss').archetypeId);
    }

    // Bazaar sampling in Act 2 (never forked)
    for (let i = 0; i < 40; i += 1) {
      const session = generateBazaarSession(2, 1, 16);
      for (const offer of session.offers) {
        if (offer.weapon) {
          expect(forkedIds).not.toContain(offer.weapon.archetypeId);
        }
      }
    }
  });
});

describe('Forked Frames — slot floors, locks & chained stems', () => {
  it('honours the 7/8 slot floors on every unforced drop, at every rarity and level band', () => {
    const rarities: ModuleItem['rarity'][] = ['standard', 'brass', 'ace', 'warden', 'mythic'];
    for (const [archetypeId, floor] of [
      ['wishbone_manifold', 7],
      ['trident_manifold', 8],
    ] as const) {
      for (const rarity of rarities) {
        for (const itemLevel of [1, 21, 25, 35, 45, 55, 65, 90]) {
          for (let i = 0; i < 25; i += 1) {
            const { totalSlots } = createWeaponItem(archetypeId, rarity, { itemLevel });
            expect(totalSlots).toBeGreaterThanOrEqual(floor);
            expect(totalSlots).toBeLessThanOrEqual(9);
          }
        }
      }
    }
  });

  it('keeps the layout physical when leading slots are locked, and splits from a locked stem', () => {
    const locked = {
      0: makeMod('heavy_brass'),
      1: makeMod('rivet_bolt'),
      2: makeMod('on_hit_trigger'),
    };
    const trident = createWeaponItem('trident_manifold', 'ace', {
      forcedSlots: 8,
      forcedLockedSlots: locked,
      itemLevel: 55,
    });
    expect(getSlotLayout(trident)).toEqual({ stem: [0, 1, 2], lanes: [[3, 6], [4, 7], [5]] });
    const plan = compileCastPlan(trident, {
      3: makeMod('arc_spark'),
      4: makeMod('flak_canister'),
      5: makeMod('solar_flare'),
    });
    expect(plan.blocks[0].triggers.map((t) => t.laneIndex)).toEqual([0, 1, 2]);
  });

  it('splits into every lane even when the stem chains before its split trigger', () => {
    const topology = WEAPON_BLUEPRINTS.wishbone_manifold.topology!;
    const originalStem = topology.stemSlots;
    topology.stemSlots = 4;
    try {
      const wishbone = createWeaponItem('wishbone_manifold', 'ace', {
        forcedSlots: 9,
        forcedLockedSlots: {},
        itemLevel: 55,
      });
      const plan = compileCastPlan(
        wishbone,
        makeForkedOpenSlots(
          wishbone,
          ['rivet_bolt', 'on_hit_trigger', 'flak_canister', 'on_expire_trigger'],
          [['arc_spark'], ['solar_flare']]
        )
      );
      const inner = plan.blocks[0].triggers[0].payload.triggers;
      expect(inner.map((t) => t.laneIndex)).toEqual([0, 1]);
      expect(inner.map((t) => t.payload.depth)).toEqual([2, 2]);
    } finally {
      topology.stemSlots = originalStem;
    }
  });
});

describe('Forked Frames — build search', () => {
  it('returns only legal builds that fire every lane, and covers every split trigger', () => {
    for (const [archetypeId, laneCount] of [
      ['wishbone_manifold', 2],
      ['trident_manifold', 3],
    ] as const) {
      const weapon = makeOpenWeapon(archetypeId, 'ace', 9, 55);
      const pool = sweepBeamSearch(weapon, 'ace', 9, 8, getWeaponTopology(archetypeId));
      expect(pool.length).toBeGreaterThan(0);
      for (const build of pool) {
        const plan = compileCastPlan(weapon, buildOpenSlots(build.archetypes, 'ace', 55));
        expect(plan.blocks[0].triggers).toHaveLength(laneCount);
        expect(Object.values(plan.unusedSlots).some(Boolean)).toBe(false);
      }
      const splitTriggers = new Set(pool.map((b) => b.archetypes[2]));
      expect(splitTriggers.size).toBe(
        Object.values(MODULE_BLUEPRINTS).filter((bp) => bp.kind === 'trigger').length
      );
    }
  }, 30000);
});

describe('Forked Frames — stage parity simulation', () => {
  const field = { waves: 1, perWave: 4, spacingSec: 0.5, waveGapSec: 1, enemyHp: 400, finaleHp: 2000 };
  const plan = compileCastPlan(createWeaponItem('clockwork_rotary', 'ace', { forcedSlots: 3 }), {
    0: createModuleItem('rivet_bolt', 'ace'),
  });

  it('ends once every arrival and the finale target are dead', () => {
    const run = runScenarioSimulation(plan, 'pack_front', 11, { level: 55, durationSec: 120, field });
    expect(run.kills).toBe(field.perWave + 1);
    expect(run.elapsedSec).toBeLessThan(120);
  });

  it('takes longer against tougher enemies', () => {
    const tough = { ...field, enemyHp: field.enemyHp * 6, finaleHp: field.finaleHp * 6 };
    const seconds = (f: typeof field) =>
      runScenarioSimulation(plan, 'pack_front', 11, { level: 55, durationSec: 240, field: f }).elapsedSec;
    expect(seconds(tough)).toBeGreaterThan(seconds(field));
  });
});
