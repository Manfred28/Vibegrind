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
      experimentalOrdnance: true,
      experimentalMythics: true,
    });
    expect(parsed.bestScore).toBe(9999);
    expect(parsed.muted).toBe(true);
    expect(parsed.playerProjectileOpacity).toBe(0.3);
    expect(parsed.telemetryEnabled).toBe(false);
    expect(parsed.radioChatterEnabled).toBe(true);
    expect(parsed.seenSpotlights).toEqual([]);
    expect('experimentalOrdnance' in parsed).toBe(false);
    expect(parsed.experimentalMythics).toBe(true);
  });

  it('derives seenSpotlights from legacy tutorial flags so veteran saves see no new tab spotlights', () => {
    const veteran = parseSavedProgress({
      tutorialCompleted: true,
      defenseTutorialCompleted: true,
      orbTutorialCompleted: true,
    });
    expect(veteran.seenSpotlights).toEqual(
      expect.arrayContaining([
        'hangar_defense_tab',
        'hangar_cargo_filters',
        'hangar_forge_tab',
      ])
    );

    const partial = parseSavedProgress({
      tutorialCompleted: true,
      defenseTutorialCompleted: false,
      orbTutorialCompleted: false,
    });
    expect(partial.seenSpotlights).toEqual(['hangar_cargo_filters']);

    // Explicit seenSpotlights array is preserved and deduplicated (including empty array after reset)
    const explicit = parseSavedProgress({
      tutorialCompleted: true,
      defenseTutorialCompleted: true,
      seenSpotlights: ['hangar_defense_tab', 'hangar_defense_tab'],
    });
    expect(explicit.seenSpotlights).toEqual(['hangar_defense_tab']);

    const resetState = parseSavedProgress({
      tutorialCompleted: false,
      defenseTutorialCompleted: false,
      seenSpotlights: [],
    });
    expect(resetState.seenSpotlights).toEqual([]);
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

  it('migrates v3 saves to v4: refunds retired bounty_blueprint_dispatch, derives defeated Crown, backfills starter Signet, and snapshots seen unlocks', () => {
    const weapon = createWeaponItem('sopwith_rivet', 'standard', { itemLevel: 90 });

    // Case A: Breached M-10 with 0 Apex clears and legacy bounty_blueprint_dispatch purchased
    const breachedV3 = {
      version: 3,
      highestUnlockedAct: 5,
      clearedStageIds: ['dark-50'],
      selectedAct: 5,
      selectedStageId: 'dark-50',
      weapons: [weapon],
      equippedWeaponId: weapon.id,
      openSlots: {},
      cargo: [],
      defenseGrid: { rows: 3, cols: 4, cells: Array(12).fill(null) },
      mawProgress: {
        bestClearedDepth: 12,
        abyssalShards: 100,
        eternalLightBreached: true,
        upgrades: {
          bulkhead_3x4: 1,
          bounty_blueprint_dispatch: 1,
        },
      },
      eternalLightProgress: {
        highestUnlockedCrown: 1,
        selectedCrown: 1,
        clearedByCrown: { 1: [1, 2, 3, 4, 5], 2: [], 3: [], 4: [], 5: [] },
        solarSeals: 250,
        solariusClears: 1,
      },
    };

    const migratedBreached = migrateCampaignSave(breachedV3);
    expect(migratedBreached).not.toBeNull();
    expect(migratedBreached?.version).toBe(CAMPAIGN_SAVE_VERSION);
    expect(migratedBreached?.mawProgress?.abyssalShards).toBe(550); // 100 + 450 refund
    expect(
      (migratedBreached?.mawProgress?.upgrades as Record<string, unknown> | undefined)
        ?.bounty_blueprint_dispatch
    ).toBeUndefined();
    expect(migratedBreached?.mawProgress?.solarSignets).toBe(1); // Starter Signet backfilled
    expect(migratedBreached?.mawProgress?.totalSignetsEarned).toBe(1);
    expect(migratedBreached?.mawProgress?.mawCatalysts).toEqual({
      solar_prism: 0,
      seraphic_core: 0,
      gilded_incense: 0,
    });
    expect(migratedBreached?.eternalLightProgress?.highestDefeatedCrown).toBe(0);
    expect(migratedBreached?.eternalLightProgress?.solariusApexClears).toBe(0);

    // Case B: Veteran save that already cleared Crown II L-10
    const veteranV3 = {
      ...breachedV3,
      mawProgress: {
        bestClearedDepth: 15,
        abyssalShards: 600,
        eternalLightBreached: true,
        upgrades: { bulkhead_3x4: 1 },
      },
      eternalLightProgress: {
        highestUnlockedCrown: 3,
        selectedCrown: 2,
        clearedByCrown: {
          1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
          2: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
          3: [],
          4: [],
          5: [],
        },
        solarSeals: 900,
        solariusClears: 4,
      },
    };

    const migratedVeteran = migrateCampaignSave(veteranV3);
    expect(migratedVeteran).not.toBeNull();
    expect(migratedVeteran?.eternalLightProgress?.highestDefeatedCrown).toBe(2);
    expect(migratedVeteran?.eternalLightProgress?.solariusApexClears).toBe(2);
    // Already has Apex clears, so no starter Signet backfill needed
    expect(migratedVeteran?.mawProgress?.solarSignets).toBe(0);
    // Crown I & II unlocks snapshotted as seen so veteran save isn't spammed
    expect(migratedVeteran?.mawProgress?.seenMawUnlockIds).toContain('blueprint_heavy_ten_bore');
    expect(migratedVeteran?.mawProgress?.seenMawUnlockIds).toContain('dual_catalyst_manifold');
    expect(migratedVeteran?.mawProgress?.seenMawUnlockIds).not.toContain(
      'blueprint_compact_powerhouse'
    );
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
