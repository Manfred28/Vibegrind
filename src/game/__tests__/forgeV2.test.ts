import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createModuleItem,
  createMythicModuleItem,
  createWeaponItem,
  getModuleAffixRange,
  moduleAffixValueToUnits,
} from '../catalog';
import { getCraftItemLevelCap, getHighestLootIlvlReached } from '../craftCap';
import {
  applyCubeCalibrationChoice,
  applyGraftToCube,
  applyGraftToModule,
  applyInfusionToCube,
  applyInfusionToModule,
  applyInfusionToWeapon,
  applyLockUpgradeToWeaponSlot,
  applyModuleCalibrationChoice,
  applyUpgradeOrbToModule,
  applyUpgradeOrbToPowerCube,
  CRAFT_ORB_META,
  DEFAULT_FORGE_CONTEXT,
  FORGE_TOOL_BASE_WEIGHTS,
  type ForgeCraftContext,
  getCalibrationHeldStats,
  GRAFT_RANGE_PERCENTILE,
  isForgeToolTechniqueKnown,
  reclaimRivetedModule,
  rollCubeCalibrationCandidates,
  rollModuleCalibrationCandidates,
  rollRandomCraftOrb,
  validateCalibratorHold,
  validateCubeGraft,
  validateModuleGraft,
  validateModuleInfusion,
  validateOrbOnModule,
  validateWeaponInfusion,
  WEAPON_MASTERWORK_VALUES,
} from '../craftOrbs';
import {
  createPowerCubeItem,
  getCubeBonusAffixes,
  MASTERWORK_GLYPH,
} from '../defenseCatalog';
import { compileDefenseProfile } from '../defenseCompiler';
import { FORGE_NOTE_META, FORGE_NOTE_ORDER, grantForgeNote, sanitizePendingCalibration } from '../forgeNotes';
import {
  applyMasterworkToCube,
  applyMasterworkToModule,
  applyMasterworkToWeapon,
  getMasterworkScripCost,
  MASTERWORK_AFFIX_MULT,
  sanitizeCubeForgeFields,
  sanitizeModuleForgeFields,
  sanitizeWeaponForgeFields,
  spendMasterworkCost,
  validateModuleMasterwork,
  validateWeaponMasterwork,
} from '../masterwork';
import { applyForgeSwap, getSwapRatio, validateForgeSwap } from '../swapTable';
import { clearRecentForgeEvents, getRecentForgeEvents, trackForgeEvent } from '../telemetry';
import type {
  CraftOrbInventory,
  ForgeNoteId,
  ModuleBonusStatKey,
  ModuleItem,
  PowerCubeItem,
  Rarity,
  WeaponItem,
} from '../types';
import { sanitizeForgeProgress } from '../warrantBoard';
import { migrateCampaignSave } from '../persistence/saveMigration';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ALL_NOTES: ForgeNoteId[] = ['rivet_reclaim', 'graftwork', 'infusion', 'swap_ledger', 'the_seal'];
const ctxWith = (over: Partial<ForgeCraftContext> = {}): ForgeCraftContext => ({
  ...DEFAULT_FORGE_CONTEXT,
  notes: ALL_NOTES,
  ...over,
});

/** A module whose affixes are exactly `stats` (built through the real roller). */
function moduleWith(
  archetypeId: string,
  rarity: Rarity,
  itemLevel: number,
  minAffixes: number,
  seed = 1
): ModuleItem {
  // Re-roll until the module carries at least `minAffixes` (Ace rolls 2–3).
  for (let i = 0; i < 200; i += 1) {
    const m = createModuleItem(archetypeId, rarity, true, itemLevel);
    if ((m.bonusStats ?? []).length >= minAffixes) return { ...m, id: `mod-${seed}-${i}` };
  }
  throw new Error('could not roll module');
}

function cubeWith(rarity: Rarity, itemLevel: number, minAffixes: number, type: 'armor' | 'shield' = 'armor'): PowerCubeItem {
  for (let i = 0; i < 200; i += 1) {
    const c = createPowerCubeItem(type, rarity, { allowAffix: true, itemLevel, synergyId: null });
    if ((c.bonusAffixes ?? []).length >= minAffixes) return c;
  }
  throw new Error('could not roll cube');
}

const statsOf = (m: { bonusStats?: Array<{ stat: string }> }) => (m.bonusStats ?? []).map((s) => s.stat);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Temper Flux keeps affixes (§6.1)', () => {
  it('preserves every existing module affix across each rarity step and adds only the new slots', () => {
    const rng = mulberry32(7);
    let mod = createModuleItem('heavy_brass', 'standard', true, 40);
    expect(mod.bonusStats ?? []).toHaveLength(0);
    mod = { ...mod, locked: true };

    const brass = applyUpgradeOrbToModule(mod, DEFAULT_FORGE_CONTEXT, rng);
    expect(brass.rarity).toBe('brass');
    expect(brass.bonusStats).toHaveLength(1);
    expect(brass.locked).toBe(true);
    expect(brass.id).toBe(mod.id);

    const ace = applyUpgradeOrbToModule(brass, DEFAULT_FORGE_CONTEXT, rng);
    expect(ace.rarity).toBe('ace');
    expect(statsOf(ace).slice(0, 1)).toEqual(statsOf(brass));
    expect([2, 3]).toContain(ace.bonusStats!.length);

    const warden = applyUpgradeOrbToModule(ace, DEFAULT_FORGE_CONTEXT, rng);
    expect(warden.rarity).toBe('warden');
    expect(statsOf(warden).slice(0, statsOf(ace).length)).toEqual(statsOf(ace));
    expect(warden.bonusStats!.length).toBe(Math.max(3, ace.bonusStats!.length));
    // Kept affixes are rescaled to the new rarity, never shrunk.
    for (const s of ace.bonusStats!) {
      const after = warden.bonusStats!.find((w) => w.stat === s.stat)!;
      expect(Math.abs(after.value)).toBeGreaterThanOrEqual(Math.abs(s.value));
    }
    expect(warden.locked).toBe(true);
  });

  it('Brass→Ace adds 2 affixes about 38% of the time', () => {
    const rng = mulberry32(99);
    const brass = moduleWith('rivet_bolt', 'brass', 30, 1);
    let twoAdded = 0;
    const n = 600;
    for (let i = 0; i < n; i += 1) {
      const ace = applyUpgradeOrbToModule(brass, DEFAULT_FORGE_CONTEXT, rng);
      if (ace.bonusStats!.length === 3) twoAdded += 1;
    }
    expect(twoAdded / n).toBeGreaterThan(0.3);
    expect(twoAdded / n).toBeLessThan(0.46);
  });

  it('applies the affixes it lists to the module stats (rebuild matches bonusStats)', () => {
    const rng = mulberry32(3);
    const brass = moduleWith('rivet_bolt', 'brass', 20, 1);
    const ace = applyUpgradeOrbToModule(brass, DEFAULT_FORGE_CONTEXT, rng);
    const base = createModuleItem('rivet_bolt', 'ace', false, 20);
    const dmg = ace.bonusStats!.find((s) => s.stat === 'damageMult');
    if (dmg) {
      expect(ace.baseDamage).toBeCloseTo(Number((base.baseDamage! * (1 + dmg.value)).toFixed(1)), 1);
    } else {
      expect(ace.baseDamage).toBe(base.baseDamage);
    }
  });

  it('adds +3 iLvl at Sky Warden (+5 with Bullion Grade) and respects the dynamic cap', () => {
    const warden = moduleWith('heavy_brass', 'warden', 90, 3);
    expect(applyUpgradeOrbToModule(warden).itemLevel).toBe(93);
    expect(applyUpgradeOrbToModule(warden, ctxWith({ wardenIlvlStep: 5 })).itemLevel).toBe(95);
    const atCap = { ...warden, itemLevel: 96 };
    expect(validateOrbOnModule('upgrade_mod', atCap).valid).toBe(false);
    expect(applyUpgradeOrbToModule(atCap, ctxWith({ itemLevelCap: 120 })).itemLevel).toBe(99);
    expect(statsOf(applyUpgradeOrbToModule(warden))).toEqual(statsOf(warden));
  });

  it('skips mythic-aspect modules', () => {
    const mythic = createMythicModuleItem('anvil_breaker', 90, true);
    expect(validateOrbOnModule('upgrade_mod', mythic).valid).toBe(false);
    expect(applyUpgradeOrbToModule(mythic)).toBe(mythic);
  });

  it('preserves cube affixes across each rarity step (identity, synergy and lock kept)', () => {
    const rng = mulberry32(11);
    let cube: PowerCubeItem = { ...cubeWith('brass', 50, 1), locked: true };
    const brassAffixes = getCubeBonusAffixes(cube)!;
    const ace = applyUpgradeOrbToPowerCube(cube, DEFAULT_FORGE_CONTEXT, rng);
    expect(ace.rarity).toBe('ace');
    expect(ace.bonusAffixes!.slice(0, 1).map((a) => [a.stat, a.value])).toEqual(
      brassAffixes.map((a) => [a.stat, a.value])
    );
    expect([2, 3]).toContain(ace.bonusAffixes!.length);
    cube = ace;
    const warden = applyUpgradeOrbToPowerCube(cube, DEFAULT_FORGE_CONTEXT, rng);
    expect(warden.bonusAffixes!.slice(0, ace.bonusAffixes!.length).map((a) => a.stat)).toEqual(
      ace.bonusAffixes!.map((a) => a.stat)
    );
    expect([3, 4]).toContain(warden.bonusAffixes!.length);
    expect(warden.locked).toBe(true);
    expect(warden.isPlainBoosted).toBe(true);
    // Field totals match base + affixes.
    const base = createPowerCubeItem('armor', 'warden', { allowAffix: false, itemLevel: 50, synergyId: null });
    const armorAffix = warden.bonusAffixes!.filter((a) => a.stat === 'armorAdd').reduce((s, a) => s + a.value, 0);
    expect(warden.armorAdd).toBe(base.armorAdd + armorAffix);
  });

  it('reads legacy cubes that only carry an affix label', () => {
    const cube = cubeWith('ace', 60, 2, 'shield');
    const legacy: PowerCubeItem = { ...cube };
    delete legacy.bonusAffixes;
    const parsed = getCubeBonusAffixes(legacy)!;
    expect(parsed.map((a) => [a.stat, a.value])).toEqual(cube.bonusAffixes!.map((a) => [a.stat, a.value]));
    const upgraded = applyUpgradeOrbToPowerCube(legacy, DEFAULT_FORGE_CONTEXT, mulberry32(5));
    expect(upgraded.bonusAffixes!.slice(0, parsed.length).map((a) => a.stat)).toEqual(parsed.map((a) => a.stat));
  });

  it('Rivet-Seal keeps affixes too and tags the module riveted', () => {
    const weapon = createWeaponItem('sopwith_rivet', 'ace', { forcedSlots: 5, forcedLockedSlots: {}, itemLevel: 40 });
    const mod = moduleWith('heavy_brass', 'brass', 40, 1);
    const { rivetedModule } = applyLockUpgradeToWeaponSlot(weapon, 2, mod, DEFAULT_FORGE_CONTEXT, mulberry32(1));
    expect(rivetedModule.rarity).toBe('ace');
    expect(rivetedModule.itemLevel).toBe(44);
    expect(statsOf(rivetedModule)[0]).toBe(statsOf(mod)[0]);
    expect(rivetedModule.affixLabel).toMatch(/Rivet-Sealed$/);
  });
});

describe('Calibrator (§6.1)', () => {
  it('rolls three distinct candidates and Hold appears in all three with its exact value', () => {
    const mod = moduleWith('heavy_brass', 'warden', 80, 3);
    const hold = mod.bonusStats![0];
    const cands = rollModuleCalibrationCandidates(mod, [hold.stat], mulberry32(21));
    expect(cands).toHaveLength(3);
    const sigs = new Set(cands.map((c) => c.map((a) => `${a.stat}:${a.value}`).sort().join('|')));
    expect(sigs.size).toBe(3);
    for (const c of cands) {
      expect(c.find((a) => a.stat === hold.stat)?.value).toBe(hold.value);
      expect(new Set(c.map((a) => a.stat)).size).toBe(c.length);
    }
    const chosen = applyModuleCalibrationChoice(mod, cands[1]);
    expect(chosen.rarity).toBe(mod.rarity);
    expect(chosen.itemLevel).toBe(mod.itemLevel);
    expect(statsOf(chosen).sort()).toEqual(cands[1].map((a) => a.stat).sort());
  });

  it('works on cubes and keeps rarity, iLvl and synergy', () => {
    const cube = cubeWith('warden', 70, 3);
    const hold = cube.bonusAffixes![0].stat;
    const cands = rollCubeCalibrationCandidates(cube, [hold], mulberry32(4));
    expect(cands).toHaveLength(3);
    for (const c of cands) expect(c.some((a) => a.stat === hold)).toBe(true);
    const out = applyCubeCalibrationChoice(cube, cands[0]);
    expect(out.rarity).toBe('warden');
    expect(out.itemLevel).toBe(70);
    expect(out.synergy).toEqual(cube.synergy);
  });

  it('validates Hold: must be a current affix, not on single-affix items, Masterwork is free', () => {
    expect(validateCalibratorHold(['damageMult'], 'damageMult').valid).toBe(false);
    expect(validateCalibratorHold(['damageMult', 'critChanceAdd'], 'aoeMult').valid).toBe(false);
    expect(validateCalibratorHold(['damageMult', 'critChanceAdd'], 'damageMult').valid).toBe(true);
    expect(validateCalibratorHold(['damageMult', 'critChanceAdd', 'aoeMult'], 'aoeMult', 'aoeMult').valid).toBe(false);
    expect(validateOrbOnModule('reroll_mod', createModuleItem('heavy_brass', 'standard', true, 5)).valid).toBe(false);
  });

  it('always holds the Masterwork affix for free', () => {
    const mod = moduleWith('heavy_brass', 'warden', 80, 3);
    const stat = mod.bonusStats!.find((s) => s.stat !== 'pierceAdd')!.stat;
    const sealed = applyMasterworkToModule(mod, stat, ctxWith());
    const held = getCalibrationHeldStats(sealed, null);
    expect(held).toEqual([stat]);
    const mwValue = sealed.bonusStats!.find((s) => s.stat === stat)!.value;
    for (const c of rollModuleCalibrationCandidates(sealed, held, mulberry32(8))) {
      expect(c.find((a) => a.stat === stat)?.value).toBe(mwValue);
      expect(applyModuleCalibrationChoice(sealed, c).masterworkAffix).toBe(stat);
    }
  });
});

describe('Graft Torch (§6.1)', () => {
  const ctx = ctxWith();

  it('needs Graftwork, same-kind donors, unlocked donors and no duplicates', () => {
    const target = moduleWith('heavy_brass', 'ace', 60, 2, 1);
    const donor = moduleWith('deadeye_lens', 'ace', 60, 2, 2);
    const replace = target.bonusStats![0].stat;
    const donorStat = donor.bonusStats!.find((s) => !statsOf(target).includes(s.stat) || s.stat === replace)?.stat;
    if (donorStat) {
      expect(validateModuleGraft(target, donor, donorStat, replace, DEFAULT_FORGE_CONTEXT).valid).toBe(false);
      expect(validateModuleGraft(target, donor, donorStat, replace, ctx).valid).toBe(true);
      expect(validateModuleGraft(target, { ...donor, locked: true }, donorStat, replace, ctx).reason).toMatch(/Salvage Locked/);
    }
    const projectile = moduleWith('rivet_bolt', 'ace', 60, 2, 3);
    expect(validateModuleGraft(target, projectile, projectile.bonusStats![0].stat, replace, ctx).reason).toMatch(/modifier module/);
    // Duplicate: copying a stat the target already has into another slot.
    const dup = target.bonusStats![1].stat;
    const donorWithDup: ModuleItem = { ...donor, bonusStats: [{ stat: dup, value: 0.1, label: 'x' }] };
    expect(validateModuleGraft(target, donorWithDup, dup, replace, ctx).reason).toMatch(/already has/);
  });

  it('copies the donor stat at the 75th percentile of the target range', () => {
    const target = moduleWith('heavy_brass', 'warden', 60, 3, 4);
    const replace = target.bonusStats![0].stat;
    const donorStat: ModuleBonusStatKey = (['damageMult', 'attackSpeedMult', 'critChanceAdd', 'aoeMult'] as ModuleBonusStatKey[]).find(
      (s) => !statsOf(target).includes(s) || s === replace
    )!;
    const out = applyGraftToModule(target, donorStat, replace);
    const range = getModuleAffixRange('modifier', donorStat, 60, 'warden')!;
    const expected = Math.max(range.minUnits, Math.round(range.floor + GRAFT_RANGE_PERCENTILE * (range.ceiling - range.floor)));
    expect(moduleAffixValueToUnits(donorStat, out.bonusStats!.find((s) => s.stat === donorStat)!.value)).toBe(expected);
    expect(statsOf(out)).not.toContain(replace === donorStat ? '__none__' : replace);
    expect(out.bonusStats).toHaveLength(target.bonusStats!.length);
  });

  it('cube graft needs the same pillar and lands the nominal value', () => {
    const target = cubeWith('ace', 60, 2, 'armor');
    const donor = cubeWith('ace', 60, 2, 'shield');
    const replace = target.bonusAffixes![0].stat;
    expect(validateCubeGraft(target, donor, donor.bonusAffixes![0].stat, replace, ctx).reason).toMatch(/same pillar/);
    const sameType = cubeWith('brass', 40, 1, 'armor');
    const donorStat = sameType.bonusAffixes![0].stat;
    const ok = validateCubeGraft(target, sameType, donorStat, replace, ctx);
    if (donorStat === replace || !target.bonusAffixes!.some((a) => a.stat === donorStat)) {
      expect(ok.valid).toBe(true);
      const out = applyGraftToCube(target, donorStat, replace);
      expect(out.bonusAffixes!.some((a) => a.stat === donorStat)).toBe(true);
    }
  });

  it("can't copy or overwrite a Masterwork affix", () => {
    const target = moduleWith('heavy_brass', 'warden', 80, 3, 5);
    const stat = target.bonusStats!.find((s) => s.stat !== 'pierceAdd')!.stat;
    const sealed = applyMasterworkToModule(target, stat, ctx);
    const donor = moduleWith('deadeye_lens', 'warden', 80, 3, 6);
    expect(validateModuleGraft(sealed, donor, donor.bonusStats![0].stat, stat, ctx).reason).toMatch(/overwritten/);
    const sealedDonor = applyMasterworkToModule(donor, donor.bonusStats!.find((s) => s.stat !== 'pierceAdd')!.stat, ctx);
    expect(
      validateModuleGraft(target, sealedDonor, sealedDonor.masterworkAffix!, target.bonusStats![0].stat, ctx).reason
    ).toMatch(/cannot be grafted/);
  });
});

describe('Infusion Core (§6.1)', () => {
  const ctx = ctxWith({ itemLevelCap: 120 });

  it('raises a weapon to the donor iLvl keeping slots, rivets, punch and Masterwork', () => {
    const rivet = moduleWith('heavy_brass', 'ace', 84, 2);
    const weapon: WeaponItem = {
      ...createWeaponItem('valkyrie_seeker', 'warden', { forcedSlots: 8, forcedLockedSlots: { 0: rivet }, itemLevel: 80 }),
      socketPunched: true,
    };
    const sealed = applyMasterworkToWeapon(weapon, 'damage', ctx);
    const donor = createWeaponItem('valkyrie_seeker', 'ace', { itemLevel: 110 });
    expect(validateWeaponInfusion(sealed, donor, DEFAULT_FORGE_CONTEXT).valid).toBe(false);
    expect(validateWeaponInfusion(sealed, { ...donor, locked: true }, ctx).valid).toBe(false);
    expect(validateWeaponInfusion(sealed, donor, ctx, donor.id).reason).toMatch(/Unequip/);
    expect(validateWeaponInfusion(sealed, donor, ctx).valid).toBe(true);
    const out = applyInfusionToWeapon(sealed, 130, ctx);
    expect(out.itemLevel).toBe(120);
    expect(out.totalSlots).toBe(8);
    expect(out.maxSlots).toBe(sealed.maxSlots);
    expect(out.socketPunched).toBe(true);
    expect(out.masterworkStat).toBe('damage');
    expect(out.lockedSlots[0].archetypeId).toBe('heavy_brass');
    expect(out.lockedSlots[0].itemLevel).toBe(84 + 40);
    expect(statsOf(out.lockedSlots[0])).toEqual(statsOf(rivet));
    const plain = createWeaponItem('valkyrie_seeker', 'warden', { forcedSlots: 8, forcedLockedSlots: {}, itemLevel: 120 });
    expect(out.baseStats.damageMult).toBeCloseTo(plain.baseStats.damageMult * WEAPON_MASTERWORK_VALUES.damageMult, 2);
  });

  it('raises modules and cubes keeping affix identity and respects the cap', () => {
    const mod = moduleWith('heavy_brass', 'ace', 70, 2);
    const donor = createModuleItem('rivet_bolt', 'standard', false, 100);
    expect(validateModuleInfusion(mod, donor, ctx).valid).toBe(true);
    expect(validateModuleInfusion(mod, { ...donor, itemLevel: 60 }, ctx).valid).toBe(false);
    const out = applyInfusionToModule(mod, 140, ctx);
    expect(out.itemLevel).toBe(120);
    expect(out.rarity).toBe('ace');
    expect(statsOf(out)).toEqual(statsOf(mod));
    const cube = cubeWith('ace', 70, 2);
    const cubeOut = applyInfusionToCube(cube, 100, ctx);
    expect(cubeOut.itemLevel).toBe(100);
    expect(cubeOut.bonusAffixes!.map((a) => a.stat)).toEqual(cube.bonusAffixes!.map((a) => a.stat));
    expect(cubeOut.primaryValue).toBeGreaterThan(cube.primaryValue);
  });
});

describe('Rivet Reclaim', () => {
  it('returns the riveted module intact with the rivet tag dropped', () => {
    const rivet = { ...moduleWith('heavy_brass', 'ace', 50, 2), affixLabel: 'x · Rivet-Sealed' };
    const weapon = createWeaponItem('sopwith_rivet', 'ace', { forcedSlots: 5, forcedLockedSlots: { 1: rivet }, itemLevel: 46 });
    const freed = reclaimRivetedModule(weapon, 1)!;
    expect(freed.id).toBe(rivet.id);
    expect(freed.itemLevel).toBe(50);
    expect(statsOf(freed)).toEqual(statsOf(rivet));
    expect(freed.affixLabel).not.toMatch(/Rivet/);
    expect(reclaimRivetedModule(weapon, 3)).toBeNull();
  });
});

describe('Swap Table (§6.3)', () => {
  const inv = (over: Partial<CraftOrbInventory> = {}): CraftOrbInventory => ({
    add_socket: 0,
    remove_locked_mod: 0,
    upgrade_mod: 0,
    reroll_mod: 0,
    lock_upgrade_mod: 0,
    tune_cube_synergy: 0,
    graft: 0,
    infusion_core: 0,
    ...over,
  });

  it('ratios per unlock state', () => {
    const none = { notes: [] as ForgeNoteId[], preferredClient: false };
    const ledger = { notes: ['swap_ledger'] as ForgeNoteId[], preferredClient: false };
    const preferred = { notes: ['swap_ledger'] as ForgeNoteId[], preferredClient: true };
    expect(getSwapRatio({ mode: 'random' }, none)).toBe(3);
    expect(getSwapRatio({ mode: 'chosen', tool: 'upgrade_mod' }, none)).toBeNull();
    expect(getSwapRatio({ mode: 'chosen', tool: 'graft' }, ledger)).toBe(4);
    expect(getSwapRatio({ mode: 'chosen', tool: 'add_socket' }, ledger)).toBe(8);
    expect(getSwapRatio({ mode: 'chosen', tool: 'reroll_mod' }, preferred)).toBe(3);
    expect(getSwapRatio({ mode: 'chosen', tool: 'infusion_core' }, preferred)).toBe(6);
  });

  it('consumes exactly the offered tools and never gives Punch/Infusion at random', () => {
    const ctx = { notes: [] as ForgeNoteId[], preferredClient: false };
    const start = inv({ graft: 2, lock_upgrade_mod: 1 });
    expect(validateForgeSwap(start, { graft: 2 }, { mode: 'random' }, ctx).valid).toBe(false);
    const rng = mulberry32(2);
    for (let i = 0; i < 200; i += 1) {
      const res = applyForgeSwap(start, { graft: 2, lock_upgrade_mod: 1 }, { mode: 'random' }, ctx, rng)!;
      expect(res.inventory.graft).toBe(res.received === 'graft' ? 1 : 0);
      expect(res.inventory.lock_upgrade_mod).toBe(res.received === 'lock_upgrade_mod' ? 1 : 0);
      expect(['add_socket', 'infusion_core']).not.toContain(res.received);
    }
    const ledgerCtx = { notes: ['swap_ledger'] as ForgeNoteId[], preferredClient: false };
    const chosen = applyForgeSwap(inv({ upgrade_mod: 8 }), { upgrade_mod: 8 }, { mode: 'chosen', tool: 'add_socket' }, ledgerCtx)!;
    expect(chosen.inventory.add_socket).toBe(1);
    expect(chosen.inventory.upgrade_mod).toBe(0);
    expect(
      validateForgeSwap(inv({ upgrade_mod: 4 }), { upgrade_mod: 4 }, { mode: 'chosen', tool: 'upgrade_mod' }, ledgerCtx).valid
    ).toBe(false);
  });
});

describe('Dynamic crafting cap (§6.6)', () => {
  it('is max(96, highest loot iLvl reached) capped at 140', () => {
    expect(getCraftItemLevelCap({})).toBe(96);
    expect(getCraftItemLevelCap({ highestUnlockedDarkStage: 50 })).toBe(96);
    expect(getHighestLootIlvlReached({ highestUnlockedDarkStage: 50 })).toBe(90);
    expect(getCraftItemLevelCap({ mawBestClearedDepth: 6 })).toBe(96);
    expect(getCraftItemLevelCap({ mawBestClearedDepth: 20 })).toBe(110);
    expect(getCraftItemLevelCap({ eternalHighestDefeatedCrown: 1 })).toBe(99);
    expect(getCraftItemLevelCap({ eternalHighestDefeatedCrown: 5 })).toBe(139);
    expect(getCraftItemLevelCap({ mawBestClearedDepth: 80, eternalHighestDefeatedCrown: 2 })).toBe(140);
    expect(getCraftItemLevelCap({ extraLootIlvlReached: 125 })).toBe(125);
  });
});

describe('Forge Notes (§6.4)', () => {
  it('has five pages with Buster-voice text free of game jargon', () => {
    expect(FORGE_NOTE_ORDER).toHaveLength(5);
    for (const id of FORGE_NOTE_ORDER) {
      const text = FORGE_NOTE_META[id].page.join(' ');
      expect(FORGE_NOTE_META[id].page.length).toBeGreaterThanOrEqual(2);
      expect(text).not.toMatch(/iLvl|item level|affix|rarity|Forge Tool|Masterwork|Scrip|!/i);
    }
  });

  it('grants once and gates techniques', () => {
    let progress = sanitizeForgeProgress(undefined);
    expect(isForgeToolTechniqueKnown('graft', progress.notesRecovered)).toBe(false);
    expect(isForgeToolTechniqueKnown('upgrade_mod', progress.notesRecovered)).toBe(true);
    const a = grantForgeNote(progress, 'graftwork');
    expect(a.granted).toBe(true);
    progress = a.progress;
    expect(grantForgeNote(progress, 'graftwork').granted).toBe(false);
    expect(isForgeToolTechniqueKnown('graft', progress.notesRecovered)).toBe(true);
    expect(CRAFT_ORB_META.infusion_core.requiresNote).toBe('infusion');
  });

  it('sanitizes a persisted Calibrator choice', () => {
    const good = {
      targetKind: 'module',
      targetId: 'mod-1',
      heldStats: ['damageMult'],
      holdUsed: true,
      candidates: [[{ stat: 'damageMult', value: 0.2, label: '+20% Dmg' }]],
    };
    expect(sanitizePendingCalibration(good)?.candidates).toHaveLength(1);
    expect(sanitizePendingCalibration({ ...good, targetKind: 'weapon' })).toBeUndefined();
    expect(sanitizePendingCalibration({ ...good, candidates: [[{ stat: 'x', value: 'nope' }]] })).toBeUndefined();
    const progress = sanitizeForgeProgress({ notesRecovered: ['graftwork', 'bogus'], pendingCalibration: good });
    expect(progress.notesRecovered).toEqual(['graftwork']);
    expect(progress.pendingCalibration?.targetId).toBe('mod-1');
  });
});

describe('Masterwork (§6.5)', () => {
  const ctx = ctxWith();

  it('is Sky Warden only, max one per item, mythic excluded and gated by The Seal', () => {
    const ace = moduleWith('heavy_brass', 'ace', 80, 2);
    expect(validateModuleMasterwork(ace, ace.bonusStats![0].stat, null, ctx).reason).toMatch(/Sky Warden/);
    const warden = moduleWith('heavy_brass', 'warden', 80, 3);
    const stat = warden.bonusStats!.find((s) => s.stat !== 'pierceAdd')!.stat;
    expect(validateModuleMasterwork(warden, stat, null, DEFAULT_FORGE_CONTEXT).valid).toBe(false);
    expect(validateModuleMasterwork(warden, stat, null, ctx).valid).toBe(true);
    const sealed = applyMasterworkToModule(warden, stat, ctx);
    expect(sealed.masterworkAffix).toBe(stat);
    expect(sealed.affixLabel).toContain(`${MASTERWORK_GLYPH} Masterwork`);
    const other = sealed.bonusStats!.find((s) => s.stat !== stat && s.stat !== 'pierceAdd');
    if (other) expect(validateModuleMasterwork(sealed, other.stat, null, ctx).reason).toMatch(/1\/1/);
    const mythic = createMythicModuleItem('anvil_breaker', 90, true);
    expect(validateModuleMasterwork({ ...mythic, rarity: 'warden' }, mythic.bonusStats![0].stat, null, ctx).valid).toBe(false);
  });

  it('multiplies the chosen affix by the Masterwork multiplier and survives Temper and Infusion', () => {
    const warden = moduleWith('heavy_brass', 'warden', 80, 3);
    const stat = warden.bonusStats!.find((s) => s.stat !== 'pierceAdd')!;
    const sealed = applyMasterworkToModule(warden, stat.stat, ctx);
    const units = moduleAffixValueToUnits(stat.stat, stat.value);
    expect(moduleAffixValueToUnits(stat.stat, sealed.bonusStats!.find((s) => s.stat === stat.stat)!.value)).toBe(
      Math.round(units * MASTERWORK_AFFIX_MULT)
    );
    const tempered = applyUpgradeOrbToModule(sealed, ctxWith({ itemLevelCap: 120 }));
    expect(tempered.itemLevel).toBe(83);
    expect(tempered.masterworkAffix).toBe(stat.stat);
    const infused = applyInfusionToModule(sealed, 110, ctxWith({ itemLevelCap: 120 }));
    expect(infused.masterworkAffix).toBe(stat.stat);
    expect(infused.itemLevel).toBe(110);
  });

  it('cube Masterwork shows in the compiled defense', () => {
    const cube = cubeWith('warden', 80, 3);
    const affix = cube.bonusAffixes!.find((a) => a.stat === 'armorAdd' || a.stat === 'hullAdd' || a.stat === 'evasionAdd' || a.stat === 'shieldAdd');
    if (!affix) return;
    const sealed = applyMasterworkToCube(cube, affix.stat, ctx);
    expect(sealed.masterworkAffix).toBe(affix.stat);
    const grid = (c: PowerCubeItem) => ({ rows: 1, cols: 1, cells: [c] });
    const before = compileDefenseProfile(grid(cube), [null]);
    const after = compileDefenseProfile(grid(sealed), [null]);
    const keyMap: Record<string, string> = { armorAdd: 'armor', hullAdd: 'maxHull', evasionAdd: 'evasion', shieldAdd: 'maxShield' };
    const key = keyMap[affix.stat] as
      | 'armor'
      | 'maxHull'
      | 'evasion'
      | 'maxShield';
    expect(after[key]).toBeGreaterThan(before[key]);
  });

  it('weapon Masterwork changes only the chosen base stat and never slots', () => {
    const weapon = createWeaponItem('heavy_ten_bore', 'warden', { itemLevel: 100 });
    for (const stat of ['damage', 'cadence', 'overcharge'] as const) {
      expect(validateWeaponMasterwork(weapon, stat, null, ctx).valid).toBe(true);
      const out = applyMasterworkToWeapon(weapon, stat, ctx);
      expect(out.totalSlots).toBe(weapon.totalSlots);
      expect(out.maxSlots).toBe(weapon.maxSlots);
      expect(out.masterwork).toBe(true);
      const b = weapon.baseStats;
      const a = out.baseStats;
      expect(a.velocityMult).toBe(b.velocityMult);
      expect(a.spreadDeg).toBe(b.spreadDeg);
      if (stat === 'damage') {
        expect(a.damageMult).toBeGreaterThan(b.damageMult);
        expect([a.cadenceMult, a.overchargeBonus]).toEqual([b.cadenceMult, b.overchargeBonus]);
      } else if (stat === 'cadence') {
        expect(a.cadenceMult).toBeGreaterThan(b.cadenceMult);
        expect(a.cooldownMult).toBeCloseTo(1 / a.cadenceMult, 3);
        expect([a.damageMult, a.overchargeBonus]).toEqual([b.damageMult, b.overchargeBonus]);
      } else {
        expect(a.overchargeBonus).toBeCloseTo(b.overchargeBonus + WEAPON_MASTERWORK_VALUES.overchargeAdd, 5);
        expect([a.damageMult, a.cadenceMult]).toEqual([b.damageMult, b.cadenceMult]);
      }
      expect(validateWeaponMasterwork(out, 'damage', null, ctx).reason).toMatch(/1\/1/);
    }
  });

  it('costs 1 Infusion Core + 1 Socket Punch + 300 Scrip × level scale', () => {
    const wallet = {
      craftOrbs: { add_socket: 1, infusion_core: 1 } as CraftOrbInventory,
      brassScrip: getMasterworkScripCost(80),
    };
    const after = spendMasterworkCost(wallet, 80);
    expect(after.craftOrbs.add_socket).toBe(0);
    expect(after.craftOrbs.infusion_core).toBe(0);
    expect(after.brassScrip).toBe(0);
    expect(getMasterworkScripCost(1)).toBe(300);
    const weapon = createWeaponItem('valkyrie_seeker', 'warden', { itemLevel: 80 });
    expect(validateWeaponMasterwork(weapon, 'damage', { ...wallet, brassScrip: 0 }, ctx).valid).toBe(false);
  });

  it('sanitizers drop mismatched Masterwork fields and keep valid ones', () => {
    const warden = moduleWith('heavy_brass', 'warden', 80, 3);
    const stat = warden.bonusStats!.find((s) => s.stat !== 'pierceAdd')!.stat;
    const sealed = applyMasterworkToModule(warden, stat, ctx);
    expect(sanitizeModuleForgeFields(sealed).masterworkAffix).toBe(stat);
    const absent = (['damageMult', 'attackSpeedMult', 'critChanceAdd', 'speedMult', 'aoeMult', 'pierceAdd', 'cooldownDelta'] as ModuleBonusStatKey[]).find(
      (k) => !statsOf(warden).includes(k)
    )!;
    expect(sanitizeModuleForgeFields({ ...warden, masterworkAffix: absent }).masterworkAffix).toBeUndefined();
    const weapon = applyMasterworkToWeapon(createWeaponItem('valkyrie_seeker', 'warden', { itemLevel: 80 }), 'cadence', ctx);
    expect(sanitizeWeaponForgeFields(weapon).masterworkStat).toBe('cadence');
    expect(sanitizeWeaponForgeFields({ ...weapon, masterworkStat: 'slots' as never }).masterwork).toBeUndefined();
    const cube = cubeWith('warden', 80, 3);
    expect(sanitizeCubeForgeFields({ ...cube, masterworkAffix: 'hullAdd' }).masterworkAffix).toBe(
      cube.bonusAffixes!.some((a) => a.stat === 'hullAdd') ? 'hullAdd' : undefined
    );
  });
});

describe('save round-trip (v5, no version bump)', () => {
  it('keeps Masterwork fields, structured cube affixes and a pending Calibrator choice', () => {
    const ctx = ctxWith();
    const weapon = applyMasterworkToWeapon(createWeaponItem('valkyrie_seeker', 'warden', { itemLevel: 90 }), 'overcharge', ctx);
    const warden = moduleWith('heavy_brass', 'warden', 90, 3);
    const mod = applyMasterworkToModule(warden, warden.bonusStats!.find((s) => s.stat !== 'pierceAdd')!.stat, ctx);
    const cube = cubeWith('warden', 90, 3);
    const sealedCube = applyMasterworkToCube(cube, cube.bonusAffixes![0].stat, ctx);
    const save = {
      version: 5,
      highestUnlockedAct: 4,
      clearedStageIds: [],
      selectedAct: 4,
      selectedStageId: 'act1-1',
      weapons: [weapon],
      equippedWeaponId: weapon.id,
      openSlots: { 0: mod },
      cargo: [mod],
      defenseGrid: { rows: 1, cols: 1, cells: [sealedCube] },
      cubeCargo: [sealedCube],
      forgeProgress: {
        notesRecovered: ['the_seal'],
        pendingCalibration: {
          targetKind: 'module',
          targetId: mod.id,
          heldStats: [mod.masterworkAffix],
          holdUsed: false,
          candidates: [mod.bonusStats],
        },
      },
    };
    const migrated = migrateCampaignSave(JSON.parse(JSON.stringify(save)))!;
    expect(migrated.weapons[0].masterworkStat).toBe('overcharge');
    expect(migrated.cargo[0].masterworkAffix).toBe(mod.masterworkAffix);
    expect(migrated.openSlots[0]?.masterworkAffix).toBe(mod.masterworkAffix);
    expect(migrated.cubeCargo[0].masterworkAffix).toBe(sealedCube.masterworkAffix);
    expect(migrated.cubeCargo[0].bonusAffixes).toHaveLength(sealedCube.bonusAffixes!.length);
    expect(migrated.defenseGrid.cells[0]?.masterworkAffix).toBe(sealedCube.masterworkAffix);
    expect(migrated.forgeProgress?.pendingCalibration?.targetId).toBe(mod.id);
  });
});

describe('Global drop pool and telemetry', () => {
  it('rollRandomCraftOrb follows the §6.2 base weights', () => {
    const rng = mulberry32(17);
    const counts: Record<string, number> = {};
    const n = 20000;
    for (let i = 0; i < n; i += 1) {
      const id = rollRandomCraftOrb(rng);
      counts[id] = (counts[id] ?? 0) + 1;
    }
    const total = Object.values(FORGE_TOOL_BASE_WEIGHTS).reduce((a, b) => a + b, 0);
    for (const [id, w] of Object.entries(FORGE_TOOL_BASE_WEIGHTS)) {
      expect((counts[id] ?? 0) / n).toBeCloseTo(w / total, 1);
    }
  });

  it('forge events respect the telemetry switch', () => {
    clearRecentForgeEvents();
    expect(trackForgeEvent('forge_craft', { tool: 'upgrade_mod' }, false)).toBeNull();
    expect(getRecentForgeEvents()).toHaveLength(0);
    const rec = trackForgeEvent('forge_swap', { received: 'graft' }, true);
    expect(rec?.kind).toBe('forge_event');
    expect(getRecentForgeEvents()).toHaveLength(1);
    clearRecentForgeEvents();
  });
});
