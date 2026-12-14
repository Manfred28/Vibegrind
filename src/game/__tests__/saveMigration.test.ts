import { describe, expect, it } from 'vitest';
import { createWeaponItem } from '../catalog';
import { createRelicItem } from '../defenseCatalog';
import {
  DEFAULT_SAVED_PROGRESS,
  migrateCampaignSave,
  parseSavedProgress,
} from '../persistence/saveMigration';
import { CAMPAIGN_SAVE_VERSION } from '../persistence/storageKeys';

describe('saveMigration', () => {
  it('parses and clamps SavedProgress with safe defaults', () => {
    expect(parseSavedProgress(null)).toEqual(DEFAULT_SAVED_PROGRESS);
    const parsed = parseSavedProgress({
      bestScore: 9999,
      muted: true,
      playerProjectileOpacity: 0.05,
      telemetryEnabled: false,
    });
    expect(parsed.bestScore).toBe(9999);
    expect(parsed.muted).toBe(true);
    expect(parsed.playerProjectileOpacity).toBe(0.3);
    expect(parsed.telemetryEnabled).toBe(false);
    expect(parsed.radioChatterEnabled).toBe(true);
  });

  it('migrates legacy v1 and v2 campaign saves forward to current version without wiping', () => {
    const weapon = createWeaponItem('sopwith_rivet', 'standard', { itemLevel: 5 });
    const legacyV1 = {
      version: 1,
      highestUnlockedAct: 2,
      clearedStageIds: ['act1-1', 'act1-4'],
      selectedAct: 2,
      selectedStageId: 'act2-1',
      weapons: [weapon],
      equippedWeaponId: weapon.id,
      openSlots: {},
      cargo: [],
      defenseGrid: { rows: 3, cols: 3, cells: Array(9).fill(null) },
    };

    const migrated = migrateCampaignSave(legacyV1);
    expect(migrated).not.toBeNull();
    expect(migrated?.version).toBe(CAMPAIGN_SAVE_VERSION);
    expect(migrated?.highestUnlockedAct).toBe(2);
    expect(migrated?.brassScrip).toBe(0);
    expect(migrated?.activeBounties).toEqual([]);
  });

  it('moves overflow legacy equippedRelics safely into relicCargo', () => {
    const weapon = createWeaponItem('sopwith_rivet', 'standard', { itemLevel: 50 });
    const r1 = createRelicItem('ironclad_bulwark');
    const r2 = createRelicItem('ghostwing_gyro');

    const migrated = migrateCampaignSave({
      version: CAMPAIGN_SAVE_VERSION,
      weapons: [weapon],
      equippedWeaponId: weapon.id,
      defenseGrid: { rows: 3, cols: 3, cells: Array(9).fill(null) },
      equippedRelics: [r1, r2],
      relicCargo: [],
    });

    expect(migrated).not.toBeNull();
    expect(migrated?.equippedRelics).toHaveLength(1);
    expect(migrated?.equippedRelics[0]?.relicId).toBe('ironclad_bulwark');
    expect(migrated?.relicCargo.some((r) => r.relicId === 'ghostwing_gyro')).toBe(true);
  });

  it('strips retired focus_gimbal, rivet_drill, and retro_link modules from openSlots, cargo, and weapon lockedSlots', () => {
    const weapon = createWeaponItem('sopwith_rivet', 'standard', { itemLevel: 12 });
    const retiredFocus = {
      id: 'mod_legacy_focus',
      archetypeId: 'focus_gimbal',
      name: 'Gyro Focus Gimbal',
      shortCode: 'FOC',
      kind: 'modifier' as const,
      rarity: 'ace' as const,
      itemLevel: 12,
      description: 'Retired',
    };
    const retiredDrill = {
      id: 'mod_legacy_drill',
      archetypeId: 'rivet_drill',
      name: 'Rivet-Drill Auger',
      shortCode: 'DRL',
      kind: 'projectile' as const,
      rarity: 'ace' as const,
      itemLevel: 12,
      description: 'Retired',
    };
    const retiredRetro = {
      id: 'mod_legacy_retro',
      archetypeId: 'retro_link',
      name: 'Retro-Link Coupler',
      shortCode: '←RET',
      kind: 'modifier' as const,
      rarity: 'ace' as const,
      itemLevel: 12,
      description: 'Retired',
    };
    const weaponWithRetiredLocked = {
      ...weapon,
      lockedSlots: {
        ...weapon.lockedSlots,
        0: retiredFocus,
      },
    };

    const migrated = migrateCampaignSave({
      version: CAMPAIGN_SAVE_VERSION,
      weapons: [weaponWithRetiredLocked],
      equippedWeaponId: weapon.id,
      openSlots: { 1: retiredDrill, 2: retiredRetro },
      cargo: [retiredFocus, retiredDrill, retiredRetro],
      defenseGrid: { rows: 3, cols: 3, cells: Array(9).fill(null) },
    });

    expect(migrated).not.toBeNull();
    expect(migrated?.cargo).toHaveLength(0);
    expect(migrated?.openSlots[1]).toBeNull();
    expect(migrated?.openSlots[2]).toBeNull();
    expect(migrated?.weapons[0]?.lockedSlots[0]).toBeUndefined();
  });

  it('rejects corrupt or unsupported future save versions cleanly', () => {
    expect(migrateCampaignSave(null)).toBeNull();
    expect(migrateCampaignSave({ version: 999 })).toBeNull();
    expect(
      migrateCampaignSave({
        version: CAMPAIGN_SAVE_VERSION,
        weapons: [],
        equippedWeaponId: 'missing',
        defenseGrid: { rows: 3, cols: 3, cells: [] },
      })
    ).toBeNull();
  });
});
