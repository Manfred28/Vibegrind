import { describe, expect, it } from 'vitest';
import {
  getCubeSalvageValue,
  getModuleSalvageValue,
  getWeaponSalvageValue,
  selectBulkSalvageItems,
} from '../bazaar';
import { createModuleItem, createWeaponItem } from '../catalog';
import { createPowerCubeItem } from '../defenseCatalog';

describe('Bazaar bulk salvage selection', () => {
  it('selects all unlocked non-Legendary spare items at or below areaLevel - 5 and - 10', () => {
    const equippedWeapon = createWeaponItem('clockwork_rotary', 'ace', {
      itemLevel: 10,
    });
    const oldAceWeapon = createWeaponItem('clockwork_rotary', 'ace', {
      itemLevel: 15,
    });
    const recentWardenWeapon = createWeaponItem('clockwork_rotary', 'warden', {
      itemLevel: 16,
    });
    const lockedOldWeapon = {
      ...createWeaponItem('clockwork_rotary', 'standard', {
        itemLevel: 5,
      }),
      locked: true,
    };
    const mythicOldWeapon = createWeaponItem('clockwork_rotary', 'mythic', {
      itemLevel: 10,
    });

    const modLv10Warden = createModuleItem('proj_rivet', 'warden', false, 10);
    const modLv14Brass = createModuleItem('proj_rivet', 'brass', false, 14);
    const modLv16Ace = createModuleItem('proj_rivet', 'ace', false, 16);

    const cubeLv9Standard = createPowerCubeItem('armor', 'standard', {
      itemLevel: 9,
    });
    const cubeLv15Ace = createPowerCubeItem('shield', 'ace', {
      itemLevel: 15,
    });

    const weapons = [
      equippedWeapon,
      oldAceWeapon,
      recentWardenWeapon,
      lockedOldWeapon,
      mythicOldWeapon,
    ];
    const modules = [modLv10Warden, modLv14Brass, modLv16Ace];
    const cubes = [cubeLv9Standard, cubeLv15Ace];

    const areaLevel = 20;

    // -5 iLvl => cutoff 15: includes oldAceWeapon (15), modLv10Warden (10), modLv14Brass (14),
    // cubeLv9Standard (9), cubeLv15Ace (15). Excludes equipped, locked, mythic, and iLvl > 15.
    const sel5 = selectBulkSalvageItems({
      scope: 'all',
      filter: { mode: 'max_ilvl', maxItemLevel: areaLevel - 5 },
      weapons,
      equippedWeaponId: equippedWeapon.id,
      modules,
      cubes,
    });
    expect(sel5.weaponIds).toEqual([oldAceWeapon.id]);
    expect(sel5.moduleIds).toEqual([modLv10Warden.id, modLv14Brass.id]);
    expect(sel5.cubeIds).toEqual([cubeLv9Standard.id, cubeLv15Ace.id]);
    expect(sel5.count).toBe(5);
    expect(sel5.scrip).toBe(
      getWeaponSalvageValue(oldAceWeapon) +
        getModuleSalvageValue(modLv10Warden) +
        getModuleSalvageValue(modLv14Brass) +
        getCubeSalvageValue(cubeLv9Standard) +
        getCubeSalvageValue(cubeLv15Ace)
    );

    // -10 iLvl => cutoff 10: includes modLv10Warden (10) and cubeLv9Standard (9) only.
    const sel10 = selectBulkSalvageItems({
      scope: 'all',
      filter: { mode: 'max_ilvl', maxItemLevel: areaLevel - 10 },
      weapons,
      equippedWeaponId: equippedWeapon.id,
      modules,
      cubes,
    });
    expect(sel10.weaponIds).toEqual([]);
    expect(sel10.moduleIds).toEqual([modLv10Warden.id]);
    expect(sel10.cubeIds).toEqual([cubeLv9Standard.id]);
    expect(sel10.count).toBe(2);
    expect(sel10.scrip).toBe(
      getModuleSalvageValue(modLv10Warden) +
        getCubeSalvageValue(cubeLv9Standard)
    );
  });

  it('returns empty selection when maxItemLevel is below 1 and respects scope filters', () => {
    const mod = createModuleItem('proj_rivet', 'standard', false, 1);
    const cube = createPowerCubeItem('hull', 'brass', { itemLevel: 1 });

    const lowArea = selectBulkSalvageItems({
      scope: 'all',
      filter: { mode: 'max_ilvl', maxItemLevel: 0 },
      weapons: [],
      modules: [mod],
      cubes: [cube],
    });
    expect(lowArea.count).toBe(0);
    expect(lowArea.scrip).toBe(0);

    const cubeOnly = selectBulkSalvageItems({
      scope: 'cube',
      filter: { mode: 'max_ilvl', maxItemLevel: 5 },
      weapons: [],
      modules: [mod],
      cubes: [cube],
    });
    expect(cubeOnly.moduleIds).toEqual([]);
    expect(cubeOnly.cubeIds).toEqual([cube.id]);
    expect(cubeOnly.count).toBe(1);
  });
});
