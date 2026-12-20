import { describe, expect, it } from 'vitest';
import { generateBazaarSession, rerollBazaarSession } from '../bazaar';
import { resolveBountyClearSpoils } from '../bountyRewards';
import { computeBountyScaling, sanitizeBountyContracts } from '../bounties';
import {
  ACT_1_UNLOCKS,
  getAllowedModuleIdsForAct,
  getStageById,
  getUnlockedModuleIdsForAct,
} from '../campaign';
import {
  ALL_MODULE_ARCHETYPES,
  createModuleItem,
  createWeaponItem,
  DEFAULT_DROP_MODULE_ARCHETYPES,
  MODULE_BLUEPRINTS,
  rollModuleDrop,
  rollWeaponDrop,
} from '../catalog';
import { compileMawUpgrades, createInitialMawProgress } from '../mawUpgrades';
import { MODULE_ROLES } from '../moduleRoles';
import { migrateCampaignSave } from '../persistence/saveMigration';
import {
  claimSchematicWithVeteranPick,
  createAllOwnedSchematicProgress,
  createInitialSchematicProgress,
  estimateEndlessScripPerClear,
  getBountySchematicCandidates,
  getNextSchematicTier,
  getPopulatedSchematicTierDepths,
  getSchematicById,
  getSchematicPrice,
  getUnlockedSchematicTierDepths,
  grantSchematic,
  isModuleInDropPool,
  purchaseSchematic,
  reconcileSchematicProgress,
  sanitizeSchematicProgress,
  SCHEMATIC_MODULE_IDS,
  SCHEMATIC_PRICE_CLEARS,
  SCHEMATIC_TIER_DEPTHS,
  SCHEMATICS,
  type SchematicProgress,
  previewSchematicPayout,
  resolveSchematicPayout,
} from '../schematics';
import { createInitialWarrantBoard, isSchematicRewardStage, rollWritOffers } from '../warrantBoard';
import type { ModuleItem, WeaponItem } from '../types';

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function withSeededRandom<T>(seed: number, fn: () => T): T {
  const original = Math.random;
  Math.random = seeded(seed);
  try {
    return fn();
  } finally {
    Math.random = original;
  }
}

const CAMPAIGN_CLEARED = [
  'act1-1', 'act1-2', 'act1-3', 'act1-4',
  'act2-1', 'act2-2', 'act2-3', 'act2-4',
  'act3-1', 'act3-2', 'act3-3', 'act3-4',
  'act4-1', 'act4-2', 'act4-3', 'act4-4',
];
const darkCleared = (upTo: number) =>
  Array.from({ length: upTo }, (_, i) => `dark-${i + 1}`);

function weaponModules(w: WeaponItem): ModuleItem[] {
  return Object.values(w.lockedSlots ?? {});
}

describe('schematic catalog', () => {
  it('points every schematic at a real module, once, on a valid tier', () => {
    const archetypes = SCHEMATICS.map((s) => s.archetypeId);
    expect(new Set(archetypes).size).toBe(archetypes.length);
    for (const s of SCHEMATICS) {
      expect(MODULE_BLUEPRINTS[s.archetypeId], s.archetypeId).toBeDefined();
      expect(MODULE_ROLES[s.archetypeId], s.archetypeId).toBeDefined();
      expect(SCHEMATIC_TIER_DEPTHS).toContain(s.tierDepth);
      expect(getSchematicById(s.id)).toBe(s);
    }
  });

  it('keeps schematic modules out of every campaign Act pool', () => {
    for (let act = 1; act <= 6; act += 1) {
      for (const id of getUnlockedModuleIdsForAct(act)) {
        expect(SCHEMATIC_MODULE_IDS.has(id), `act ${act}: ${id}`).toBe(false);
      }
    }
    expect(getUnlockedModuleIdsForAct(5).length).toBe(ALL_MODULE_ARCHETYPES.length - SCHEMATICS.length);
  });

  it('has Cable-Cutter Bolas cut from the catalog', () => {
    expect(MODULE_BLUEPRINTS.cable_bolas).toBeUndefined();
    expect(ALL_MODULE_ARCHETYPES).not.toContain('cable_bolas');
  });

  it('keeps the Act 1 pool small for new pilots', () => {
    expect(ACT_1_UNLOCKS.projectiles).toEqual(['rivet_bolt', 'flak_canister', 'arc_spark']);
  });

  it('places each element enabler before its payoff', () => {
    const depth = (id: string) => SCHEMATICS.find((s) => s.archetypeId === id)!.tierDepth;
    expect(depth('hoarfrost_needle')).toBeLessThan(depth('glacial_pincer'));
    expect(depth('hoarfrost_needle')).toBeLessThan(depth('on_shatter_trigger'));
    expect(depth('vitriol_ampoule')).toBeLessThan(depth('blight_wasp'));
    expect(depth('vitriol_ampoule')).toBeLessThan(depth('alkahest_catalyst'));
  });
});

describe('tiers', () => {
  it('unlocks tiers only from cleared Endless Dark depths', () => {
    expect(getUnlockedSchematicTierDepths(CAMPAIGN_CLEARED)).toEqual([]);
    expect(getUnlockedSchematicTierDepths([...CAMPAIGN_CLEARED, ...darkCleared(4)])).toEqual([]);
    expect(getUnlockedSchematicTierDepths([...CAMPAIGN_CLEARED, ...darkCleared(12)])).toEqual([5, 10]);
  });

  it('reports the next populated tier and hides empty ones', () => {
    expect(getNextSchematicTier(CAMPAIGN_CLEARED)?.depth).toBe(5);
    expect(getNextSchematicTier(darkCleared(12))?.depth).toBe(15);
    const populated = getPopulatedSchematicTierDepths();
    expect(getNextSchematicTier(darkCleared(50))).toBeNull();
    for (const d of populated) expect(SCHEMATICS.some((s) => s.tierDepth === d)).toBe(true);
    expect(populated).not.toContain(50);
  });
});

describe('drop pool gate', () => {
  const owned = (ids: string[]): SchematicProgress => ({
    ...createInitialSchematicProgress(),
    owned: ids.map((a) => `schem_${a}`),
  });

  it('admits non-schematic modules always and schematic modules only when owned', () => {
    expect(isModuleInDropPool('rivet_bolt', null)).toBe(true);
    expect(isModuleInDropPool('hoarfrost_needle', null)).toBe(false);
    expect(isModuleInDropPool('hoarfrost_needle', owned([]))).toBe(false);
    expect(isModuleInDropPool('hoarfrost_needle', owned(['hoarfrost_needle']))).toBe(true);
  });

  it('builds Act pools with owned schematics joined on', () => {
    const pool = getAllowedModuleIdsForAct(5, owned(['carbon_beam']));
    expect(pool).toContain('carbon_beam');
    expect(pool).not.toContain('cryo_spire');
    expect(pool).not.toContain('hoarfrost_needle');
    expect(getAllowedModuleIdsForAct(5, createAllOwnedSchematicProgress()).length).toBe(ALL_MODULE_ARCHETYPES.length);
  });

  it('never rolls an unowned schematic module from any generator default', () => {
    expect(DEFAULT_DROP_MODULE_ARCHETYPES.some((id) => SCHEMATIC_MODULE_IDS.has(id))).toBe(false);
    withSeededRandom(7, () => {
      for (let i = 0; i < 600; i += 1) {
        expect(SCHEMATIC_MODULE_IDS.has(rollModuleDrop(60, 'boss').archetypeId)).toBe(false);
        expect(SCHEMATIC_MODULE_IDS.has(rollModuleDrop(60, 'elite', undefined, 0, getUnlockedModuleIdsForAct(5)).archetypeId)).toBe(false);
      }
      for (let i = 0; i < 150; i += 1) {
        const w = rollWeaponDrop(70, 'boss', 'ace', 0.3);
        for (const m of weaponModules(w)) expect(SCHEMATIC_MODULE_IDS.has(m.archetypeId), m.archetypeId).toBe(false);
        // Chassis whose lock affinity lists a schematic module (Magneto-Snare) still respect the gate.
        const rig = createWeaponItem('clockwork_rotary', 'ace', { itemLevel: 70 });
        for (const m of weaponModules(rig)) expect(SCHEMATIC_MODULE_IDS.has(m.archetypeId), m.archetypeId).toBe(false);
      }
    });
  });

  it('lets owned schematic modules drop', () => {
    const pool = getAllowedModuleIdsForAct(5, owned(['hoarfrost_needle']));
    let seen = false;
    withSeededRandom(11, () => {
      for (let i = 0; i < 800 && !seen; i += 1) {
        seen = rollModuleDrop(60, 'boss', undefined, 0, pool, 'projectile').archetypeId === 'hoarfrost_needle';
      }
    });
    expect(seen).toBe(true);
  });

  it('gates Bazaar shelves and rerolls', () => {
    withSeededRandom(3, () => {
      for (let i = 0; i < 80; i += 1) {
        let session = generateBazaarSession(5, 3, 60, undefined, false, null);
        session = rerollBazaarSession(session);
        for (const o of session.offers) {
          const mods = [...(o.module ? [o.module] : []), ...(o.weapon ? weaponModules(o.weapon) : [])];
          for (const m of mods) expect(SCHEMATIC_MODULE_IDS.has(m.archetypeId), m.archetypeId).toBe(false);
        }
      }
    });
    const ownedSession = generateBazaarSession(5, 3, 60, undefined, false, owned(['carbon_beam']));
    expect(ownedSession.schematicModuleIds).toEqual(['carbon_beam']);
  });

  it('gates bounty cache gear', () => {
    const stage = getStageById('dark-20');
    const scaling = computeBountyScaling(20, 'A');
    const maw = compileMawUpgrades(createInitialMawProgress());
    withSeededRandom(5, () => {
      for (let i = 0; i < 120; i += 1) {
        const res = resolveBountyClearSpoils({
          stage,
          variant: 'double_boss',
          scaling,
          escrowItemCount: 0,
          escrowOrbCount: 0,
          firstBountyOrbAwarded: true,
          mawBonuses: maw,
          allowedModuleIds: getAllowedModuleIdsForAct(5, null),
        });
        for (const p of res.bonusPayloads) {
          const mods = p.kind === 'module' ? [p.module] : p.kind === 'weapon' ? weaponModules(p.weapon) : [];
          for (const m of mods) expect(SCHEMATIC_MODULE_IDS.has(m.archetypeId), m.archetypeId).toBe(false);
        }
      }
    });
  });
});

describe('buying, claiming and shelving', () => {
  const cleared = [...CAMPAIGN_CLEARED, ...darkCleared(10)];

  it('buys an unlocked schematic for its price', () => {
    const def = getSchematicById('schem_hoarfrost_needle')!;
    const price = getSchematicPrice(def);
    const res = purchaseSchematic(createInitialSchematicProgress(), def.id, price, cleared);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.scripSpent).toBe(price);
      expect(res.progress.owned).toEqual([def.id]);
    }
    expect(purchaseSchematic(createInitialSchematicProgress(), def.id, price - 1, cleared)).toEqual({ ok: false, reason: 'scrip' });
  });

  it('refuses locked tiers, duplicates and unknown ids', () => {
    expect(purchaseSchematic(createInitialSchematicProgress(), 'schem_glacial_pincer', 1e12, cleared)).toEqual({ ok: false, reason: 'locked' });
    const ownedP = { ...createInitialSchematicProgress(), owned: ['schem_hoarfrost_needle'] };
    expect(purchaseSchematic(ownedP, 'schem_hoarfrost_needle', 1e12, cleared)).toEqual({ ok: false, reason: 'owned' });
    expect(purchaseSchematic(ownedP, 'schem_nope', 1e12, cleared)).toEqual({ ok: false, reason: 'unknown' });
  });

  it('spends veteran picks only on unlocked tiers', () => {
    const p = { ...createInitialSchematicProgress(), veteranPicks: 1 };
    expect(claimSchematicWithVeteranPick(p, 'schem_glacial_pincer', cleared)).toEqual({ ok: false, reason: 'locked' });
    const res = claimSchematicWithVeteranPick(p, 'schem_carbon_beam', cleared);
    expect(res.ok && res.progress.veteranPicks).toBe(0);
    expect(claimSchematicWithVeteranPick(createInitialSchematicProgress(), 'schem_carbon_beam', cleared)).toEqual({ ok: false, reason: 'no_picks' });
  });

  it('sanitizes unknown ids and drops retired fields', () => {
    const s = sanitizeSchematicProgress({
      owned: ['schem_carbon_beam', 'bogus', 'schem_carbon_beam'],
      shelved: ['schem_carbon_beam'],
      veteranPicks: -3,
      seenSchematicIds: ['x'],
    });
    expect(s).toEqual({ owned: ['schem_carbon_beam'], veteranPicks: 0, seenSchematicIds: [] });
  });
});

describe('veteran picks', () => {
  it('gives nothing on a fresh save and nothing for later normal clears', () => {
    const fresh = reconcileSchematicProgress(createInitialSchematicProgress(), []);
    expect(fresh.veteranPicks).toBe(0);
    expect(fresh.seenSchematicIds.length).toBe(SCHEMATICS.length);
    const later = reconcileSchematicProgress(fresh, [...CAMPAIGN_CLEARED, ...darkCleared(50)]);
    expect(later.veteranPicks).toBe(0);
  });

  it('gives one pick per populated tier a veteran already cleared', () => {
    const vet = reconcileSchematicProgress(createInitialSchematicProgress(), [...CAMPAIGN_CLEARED, ...darkCleared(50)]);
    expect(vet.veteranPicks).toBe(getPopulatedSchematicTierDepths().length);
    const mid = reconcileSchematicProgress(createInitialSchematicProgress(), [...CAMPAIGN_CLEARED, ...darkCleared(17)]);
    expect(mid.veteranPicks).toBe(3);
  });

  it('gives exactly one more pick when a later update adds schematics to a cleared tier', () => {
    const vet = reconcileSchematicProgress(createInitialSchematicProgress(), darkCleared(50));
    // Simulate an older save that had not seen the D-45 schematic yet.
    const older = { ...vet, veteranPicks: 0, seenSchematicIds: vet.seenSchematicIds.filter((id) => id !== 'schem_alkahest_catalyst') };
    expect(reconcileSchematicProgress(older, darkCleared(50)).veteranPicks).toBe(1);
    expect(reconcileSchematicProgress(older, darkCleared(40)).veteranPicks).toBe(0);
  });
});

describe('bounty schematic rewards', () => {
  const cleared = [...CAMPAIGN_CLEARED, ...darkCleared(12)];

  it('offers unowned schematics from open tiers plus the next tier only', () => {
    const p = { ...createInitialSchematicProgress(), owned: ['schem_hoarfrost_needle'] };
    const ids = getBountySchematicCandidates(p, cleared).map((s) => s.id).sort();
    expect(ids).toEqual(
      ['schem_vitriol_ampoule', 'schem_carbon_beam', 'schem_brittle_primer', 'schem_caustic_bellows', 'schem_vitriol_coating'].sort()
    );
    expect(getBountySchematicCandidates(p, cleared, ['schem_carbon_beam']).map((s) => s.id)).not.toContain('schem_carbon_beam');
  });

  it('grants early access once and reports duplicates', () => {
    const first = grantSchematic(createInitialSchematicProgress(), 'schem_caustic_bellows');
    expect(first.duplicate).toBe(false);
    expect(first.progress.owned).toEqual(['schem_caustic_bellows']);
    // Early access does not open the rest of the tier.
    expect(purchaseSchematic(first.progress, 'schem_vitriol_coating', 1e12, cleared)).toEqual({ ok: false, reason: 'locked' });
    expect(grantSchematic(first.progress, 'schem_caustic_bellows').duplicate).toBe(true);
  });

  it('never pays an owned schematic: pays the advertised one, an unowned substitute, or nothing', () => {
    const none = createInitialSchematicProgress();
    expect(resolveSchematicPayout(none, 'schem_carbon_beam', cleared)).toBe('schem_carbon_beam');
    expect(previewSchematicPayout(none, 'schem_carbon_beam', cleared)).toBe('advertised');

    const hasBeam = { ...none, owned: ['schem_carbon_beam'] };
    for (let seed = 1; seed <= 40; seed += 1) {
      const paid = resolveSchematicPayout(hasBeam, 'schem_carbon_beam', cleared, ['schem_brittle_primer'], seeded(seed));
      expect(paid).not.toBeNull();
      expect(hasBeam.owned).not.toContain(paid);
      expect(paid).not.toBe('schem_brittle_primer');
    }
    expect(previewSchematicPayout(hasBeam, 'schem_carbon_beam', cleared)).toBe('substitute');

    // Every reachable schematic owned (open tiers + next tier): nothing is paid or shown.
    const reachable = getBountySchematicCandidates(none, cleared).map((sd) => sd.id);
    const allReachable = { ...none, owned: reachable };
    expect(resolveSchematicPayout(allReachable, 'schem_carbon_beam', cleared)).toBeNull();
    expect(previewSchematicPayout(allReachable, 'schem_carbon_beam', cleared)).toBeNull();
    const everything = createAllOwnedSchematicProgress();
    expect(resolveSchematicPayout(everything, 'schem_carbon_beam', darkCleared(50))).toBeNull();
  });

  it('stops advertising schematics once every reachable one is owned', () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const { offers } = rollWritOffers(createInitialWarrantBoard(), {
        clearedStageIds: [...CAMPAIGN_CLEARED, ...darkCleared(50)],
        activeBounties: [],
        rng: seeded(seed),
        schematics: { progress: createAllOwnedSchematicProgress() },
      });
      expect(offers.every((o) => o.advertisedSchematic === undefined)).toBe(true);
    }
  });

  it('advertises at most one schematic per writ, on endgame stages, never an owned one', () => {
    let advertised = 0;
    const owned = { ...createInitialSchematicProgress(), owned: ['schem_hoarfrost_needle'] };
    for (let seed = 1; seed <= 200; seed += 1) {
      const { offers } = rollWritOffers(createInitialWarrantBoard(), {
        clearedStageIds: cleared,
        activeBounties: [],
        rng: seeded(seed),
        schematics: { progress: owned },
      });
      const withSchematic = offers.filter((o) => o.advertisedSchematic);
      expect(withSchematic.length).toBeLessThanOrEqual(1);
      for (const o of withSchematic) {
        advertised += 1;
        expect(isSchematicRewardStage(o.stageId)).toBe(true);
        expect(o.stageId.startsWith('act')).toBe(false);
        expect(o.advertisedSchematic).not.toBe('schem_hoarfrost_needle');
      }
    }
    expect(advertised).toBeGreaterThan(20);
  });

  it('leaves seeded writ rolls unchanged when schematics are not passed', () => {
    const a = rollWritOffers(createInitialWarrantBoard(), { clearedStageIds: cleared, activeBounties: [], rng: seeded(9) });
    expect(a.offers.every((o) => o.advertisedSchematic === undefined)).toBe(true);
  });

  it('round-trips advertisedSchematic through the contract sanitizer and drops unknown ids', () => {
    const [c] = sanitizeBountyContracts([
      { id: 'b1', stageId: 'dark-3', variant: 'standard', mutatorId: 'swarm', createdAt: 1, source: 'warrant_drop', advertisedTools: [], advertisedSchematic: 'schem_carbon_beam' },
    ]);
    expect(c.advertisedSchematic).toBe('schem_carbon_beam');
    const [d] = sanitizeBountyContracts([
      { id: 'b2', stageId: 'dark-4', variant: 'standard', mutatorId: 'swarm', createdAt: 1, source: 'warrant_drop', advertisedTools: [], advertisedSchematic: 'schem_bogus' },
    ]);
    expect(d.advertisedSchematic).toBeUndefined();
  });
});

describe('pricing', () => {
  it('costs SCHEMATIC_PRICE_CLEARS clears of Scrip at the tier depth, rising with depth', () => {
    for (const s of SCHEMATICS) {
      const clears = getSchematicPrice(s) / estimateEndlessScripPerClear(s.tierDepth);
      expect(clears).toBeGreaterThan(SCHEMATIC_PRICE_CLEARS - 0.1);
      expect(clears).toBeLessThan(SCHEMATIC_PRICE_CLEARS + 0.1);
    }
    const byDepth = [...SCHEMATICS].sort((a, b) => a.tierDepth - b.tierDepth).map(getSchematicPrice);
    for (let i = 1; i < byDepth.length; i += 1) expect(byDepth[i]).toBeGreaterThanOrEqual(byDepth[i - 1]);
  });
});

describe('save v6 migration', () => {
  function v5Save(cleared: string[], cargo: ModuleItem[] = []) {
    const weapon = createWeaponItem('sopwith_rivet', 'standard', { itemLevel: 60 });
    return {
      version: 5,
      highestUnlockedAct: 5,
      clearedStageIds: cleared,
      selectedAct: 4,
      selectedStageId: 'dark-1',
      weapons: [weapon],
      equippedWeaponId: weapon.id,
      openSlots: {},
      cargo,
      defenseGrid: { rows: 3, cols: 3, cells: Array(9).fill(null) },
    };
  }

  it('gives a fresh save empty schematics and a deep veteran one pick per cleared tier', () => {
    expect(migrateCampaignSave(v5Save(['act1-1']))!.schematics).toMatchObject({ owned: [], veteranPicks: 0 });
    const vet = migrateCampaignSave(v5Save([...CAMPAIGN_CLEARED, ...darkCleared(50)]))!;
    expect(vet.version).toBe(6);
    expect(vet.schematics!.veteranPicks).toBe(getPopulatedSchematicTierDepths().length);
  });

  it('converts saved Cable-Cutter Bolas items to Arc Spark, keeping id, level, rarity and lock', () => {
    const arc = createModuleItem('arc_spark', 'ace', false, 52);
    const bolas = { ...arc, id: 'mod_bolas_1', archetypeId: 'cable_bolas', name: 'Cable-Cutter Bolas', locked: true } as ModuleItem;
    const migrated = migrateCampaignSave(v5Save(['act1-1'], [bolas]))!;
    const converted = migrated.cargo.find((m) => m.id === 'mod_bolas_1')!;
    expect(converted.archetypeId).toBe('arc_spark');
    expect(converted.itemLevel).toBe(52);
    expect(converted.rarity).toBe('ace');
    expect(converted.locked).toBe(true);
  });

  it('is stable on reload (no extra picks on a second load)', () => {
    const first = migrateCampaignSave(v5Save([...CAMPAIGN_CLEARED, ...darkCleared(30)]))!;
    const second = migrateCampaignSave(JSON.parse(JSON.stringify(first)))!;
    expect(second.schematics!.veteranPicks).toBe(first.schematics!.veteranPicks);
  });
});
