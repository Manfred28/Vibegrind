import { beforeEach, describe, expect, it } from 'vitest';
import { createModuleItem, createStarterKit, createWeaponItem } from '../catalog';
import {
  createInitialWorldState,
  PLAYER_HITBOX_RADIUS,
  PLAYER_WING_HALF_SPAN,
  PLAYER_WING_RADIUS,
  PLAYER_SKIM_MARGIN,
} from '../engineState';
import {
  spawnScriptedDefenseCubes,
  spawnScriptedTutorialModule,
  updateLootDrops,
} from '../engine/lootSystem';
import {
  clearRecentTutorialEvents,
  getRecentTutorialEvents,
  setWarrantTelemetryEnabled,
  trackTutorialEvent,
} from '../telemetry';
import {
  ALL_FIRST_SEEN_SPOTLIGHT_IDS,
  autoEquipStageOneOnHit,
  deriveInitialSeenSpotlights,
  getNextUnseenSpotlight,
  isDefenseTutorialReady,
  isFirstHangarLessonReady,
  isStageOneComboHalfCollected,
  isStageOneComboTutorialReady,
  pickFirstHangarLessonTarget,
} from '../tutorialTriggers';

describe('Campaign starter loadout & Stage 1-1 / 1-2 scripted tutorials', () => {
  beforeEach(() => {
    setWarrantTelemetryEnabled(true);
    clearRecentTutorialEvents();
  });

  it('starts Campaign with Rivet Bolt -> On Kill -> Arc Spark matching the first tutorial', () => {
    const starter = createStarterKit();
    expect(starter.openSlots[0]?.archetypeId).toBe('rivet_bolt');
    expect(starter.openSlots[1]?.archetypeId).toBe('on_kill_trigger');
    expect(starter.openSlots[2]?.archetypeId).toBe('arc_spark');
    expect(starter.cargo).toHaveLength(0);
  });

  it('auto-equips On Hit into starter chain (displacing On Kill to cargo) and respects modified chains', () => {
    const starter = createStarterKit();
    const starterWeapon = starter.weapons[0];
    const onHit = createModuleItem('on_hit_trigger', 'standard', false, 1);

    // 1. Starter chain: swaps On Hit into Slot 1, moves On Kill to cargo
    const starterResult = autoEquipStageOneOnHit(
      starterWeapon,
      starter.openSlots,
      starter.cargo,
      onHit
    );
    expect(starterResult.autoEquipped).toBe(true);
    expect(starterResult.placedSlotIndex).toBe(1);
    expect(starterResult.nextOpenSlots[0]?.archetypeId).toBe('rivet_bolt');
    expect(starterResult.nextOpenSlots[1]?.id).toBe(onHit.id);
    expect(starterResult.nextOpenSlots[2]?.archetypeId).toBe('arc_spark');
    expect(starterResult.displacedModule?.archetypeId).toBe('on_kill_trigger');
    expect(starterResult.nextCargo[0]?.archetypeId).toBe('on_kill_trigger');

    // 2. Already has On Hit slotted: leaves chain untouched and stows in cargo
    const secondOnHit = createModuleItem('on_hit_trigger', 'standard', false, 1);
    const alreadyEquipped = autoEquipStageOneOnHit(
      starterWeapon,
      starterResult.nextOpenSlots,
      starterResult.nextCargo,
      secondOnHit
    );
    expect(alreadyEquipped.autoEquipped).toBe(false);
    expect(alreadyEquipped.nextOpenSlots).toBe(starterResult.nextOpenSlots);
    expect(alreadyEquipped.nextCargo[0]?.id).toBe(secondOnHit.id);

    // 3. Modified chain with an empty open slot: places On Hit into the empty slot
    const openWithGap = {
      0: starter.openSlots[0],
      1: null,
      2: starter.openSlots[2],
    };
    const gapResult = autoEquipStageOneOnHit(
      starterWeapon,
      openWithGap,
      [],
      onHit
    );
    expect(gapResult.autoEquipped).toBe(true);
    expect(gapResult.placedSlotIndex).toBe(1);
    expect(gapResult.nextOpenSlots[1]?.id).toBe(onHit.id);
    expect(gapResult.displacedModule).toBeNull();
    expect(gapResult.nextCargo).toHaveLength(0);

    // 4. Customized full chain (no On Kill in Slot 1): preserves player build & stows in cargo
    const customFull = {
      0: starter.openSlots[0],
      1: createModuleItem('heavy_brass', 'standard', false, 1),
      2: starter.openSlots[2],
    };
    const customResult = autoEquipStageOneOnHit(
      starterWeapon,
      customFull,
      [],
      onHit
    );
    expect(customResult.autoEquipped).toBe(false);
    expect(customResult.nextOpenSlots).toBe(customFull);
    expect(customResult.nextCargo[0]?.id).toBe(onHit.id);
  });

  it('gates First-Hangar lesson readiness and picks Flak Canister + payload slot for delayed hint', () => {
    const starter = createStarterKit();
    const starterWeapon = starter.weapons[0];
    const onHit = createModuleItem('on_hit_trigger', 'standard', false, 1);
    const postStageOne = autoEquipStageOneOnHit(
      starterWeapon,
      starter.openSlots,
      starter.cargo,
      onHit
    );
    const flak = createModuleItem('flak_canister', 'standard', false, 1);
    const cargo = [flak, ...postStageOne.nextCargo];

    // Not ready before 1-1 clear
    expect(
      isFirstHangarLessonReady({
        clearedStageIds: [],
        tutorialCompleted: false,
        cargoCount: cargo.length,
        weapon: starterWeapon,
      })
    ).toBe(false);

    // Ready right after 1-1 clear
    expect(
      isFirstHangarLessonReady({
        clearedStageIds: ['act1-1'],
        tutorialCompleted: false,
        cargoCount: cargo.length,
        weapon: starterWeapon,
      })
    ).toBe(true);

    // Not ready once completed
    expect(
      isFirstHangarLessonReady({
        clearedStageIds: ['act1-1'],
        tutorialCompleted: true,
        cargoCount: cargo.length,
        weapon: starterWeapon,
      })
    ).toBe(false);

    // Delayed hint picks Flak Canister and Slot 2 (preserves On Hit in Slot 1)
    const target = pickFirstHangarLessonTarget({
      weapon: starterWeapon,
      openSlots: postStageOne.nextOpenSlots,
      cargo,
    });
    expect(target).not.toBeNull();
    expect(target?.moduleId).toBe(flak.id);
    expect(target?.slotIndex).toBe(2);

    // If an open slot is empty, delayed hint prefers the empty open slot
    const fourSlotWeapon = createWeaponItem('sopwith_rivet', 'standard', {
      itemLevel: 1,
      forcedSlots: 4,
    });
    const emptySlotTarget = pickFirstHangarLessonTarget({
      weapon: fourSlotWeapon,
      openSlots: {
        ...postStageOne.nextOpenSlots,
        3: null,
      },
      cargo,
    });
    expect(emptySlotTarget?.slotIndex).toBe(3);
  });

  it('manages the generic first-seen spotlight registry and derives defaults from legacy flags', () => {
    expect(deriveInitialSeenSpotlights({})).toEqual([]);
    expect(
      deriveInitialSeenSpotlights({
        tutorialCompleted: true,
        defenseTutorialCompleted: true,
        orbTutorialCompleted: true,
      })
    ).toEqual(expect.arrayContaining([...ALL_FIRST_SEEN_SPOTLIGHT_IDS]));

    expect(
      deriveInitialSeenSpotlights({
        defenseTutorialCompleted: true,
      })
    ).toEqual(['hangar_defense_tab']);

    // Registry order: defense -> cargo_filters -> forge
    const next1 = getNextUnseenSpotlight(
      ['hangar_cargo_filters', 'hangar_defense_tab'],
      []
    );
    expect(next1?.id).toBe('hangar_defense_tab');

    const next2 = getNextUnseenSpotlight(
      ['hangar_cargo_filters', 'hangar_defense_tab'],
      ['hangar_defense_tab']
    );
    expect(next2?.id).toBe('hangar_cargo_filters');

    const next3 = getNextUnseenSpotlight(
      ['hangar_cargo_filters', 'hangar_defense_tab'],
      ['hangar_defense_tab', 'hangar_cargo_filters']
    );
    expect(next3).toBeNull();
  });

  it('keeps the tightened composite hitbox inside the sprite with outer wings left as skim-only skin', () => {
    expect(PLAYER_HITBOX_RADIUS).toBeGreaterThanOrEqual(7);
    expect(PLAYER_HITBOX_RADIUS).toBeLessThanOrEqual(9);
    expect(PLAYER_WING_HALF_SPAN).toBeGreaterThanOrEqual(10);
    expect(PLAYER_WING_HALF_SPAN).toBeLessThanOrEqual(14);
    expect(PLAYER_WING_RADIUS).toBeGreaterThanOrEqual(3.5);
    expect(PLAYER_WING_RADIUS).toBeLessThanOrEqual(5);
    // Wingtip reach stays under half the 70px sprite's half-width (35px)
    expect(PLAYER_WING_HALF_SPAN + PLAYER_WING_RADIUS).toBeLessThan(35 * 0.5);
    // The skim band covers the painted outer wings
    expect(PLAYER_WING_HALF_SPAN + PLAYER_WING_RADIUS + PLAYER_SKIM_MARGIN).toBeGreaterThanOrEqual(28);
  });

  it('waits until the scripted Stage 1-1 On-Hit drop is collected', () => {
    expect(
      isStageOneComboTutorialReady({
        lootCollectedCount: 0,
        dropsOnField: 0,
        scriptedTutorialPairRemaining: 0,
        scriptedTutorialPairCollected: 0,
      })
    ).toBe(false);

    expect(
      isStageOneComboTutorialReady({
        lootCollectedCount: 1,
        dropsOnField: 0,
        scriptedTutorialPairRemaining: 0,
        scriptedTutorialPairCollected: 0,
      })
    ).toBe(false);

    expect(
      isStageOneComboTutorialReady({
        lootCollectedCount: 0,
        dropsOnField: 1,
        scriptedTutorialPairRemaining: 1,
        scriptedTutorialPairCollected: 0,
      })
    ).toBe(false);

    const collectedState = {
      lootCollectedCount: 1,
      dropsOnField: 0,
      scriptedTutorialPairRemaining: 0,
      scriptedTutorialPairCollected: 1,
    };
    expect(isStageOneComboTutorialReady(collectedState)).toBe(true);
    expect(isStageOneComboHalfCollected(collectedState)).toBe(false);
  });

  it('gates Stage 1-2 Defense Hangar highlight to calm windows between waves (no mid-wave pause)', () => {
    // Before scripted Energy Shield drops on Stage 1-2 Wave 1 -> NOT ready
    expect(
      isDefenseTutorialReady({
        defenseTutorialCompleted: false,
        tutorialsJustReset: false,
        slottedCubeCount: 0,
        cubeCargoCount: 1,
        isPlaying: true,
        hud: {
          stageId: 'act1-2',
          wave: 1,
          dropsOnField: 0,
          scriptedDefensePairRemaining: 0,
          scriptedDefensePairCollected: 0,
          waveBannerText: null,
          enemiesRemaining: 3,
        },
      })
    ).toBe(false);

    // While scripted cube is still floating on field -> NOT ready
    expect(
      isDefenseTutorialReady({
        defenseTutorialCompleted: false,
        tutorialsJustReset: false,
        slottedCubeCount: 0,
        cubeCargoCount: 1,
        isPlaying: true,
        hud: {
          stageId: 'act1-2',
          wave: 1,
          dropsOnField: 1,
          scriptedDefensePairRemaining: 1,
          scriptedDefensePairCollected: 0,
          waveBannerText: null,
          enemiesRemaining: 2,
        },
      })
    ).toBe(false);

    // Scripted Energy Shield cube scooped MID-WAVE (enemies still alive, no wave banner) -> NOT highlighted yet
    expect(
      isDefenseTutorialReady({
        defenseTutorialCompleted: false,
        tutorialsJustReset: false,
        slottedCubeCount: 0,
        cubeCargoCount: 1,
        isPlaying: true,
        hud: {
          stageId: 'act1-2',
          wave: 1,
          dropsOnField: 0,
          scriptedDefensePairRemaining: 0,
          scriptedDefensePairCollected: 1,
          waveBannerText: null,
          enemiesRemaining: 4,
        },
      })
    ).toBe(false);

    // Calm window between waves (wave banner visible) -> READY!
    expect(
      isDefenseTutorialReady({
        defenseTutorialCompleted: false,
        tutorialsJustReset: false,
        slottedCubeCount: 0,
        cubeCargoCount: 1,
        isPlaying: true,
        hud: {
          stageId: 'act1-2',
          wave: 2,
          dropsOnField: 0,
          scriptedDefensePairRemaining: 0,
          scriptedDefensePairCollected: 1,
          waveBannerText: 'Wave 2',
          enemiesRemaining: 0,
        },
      })
    ).toBe(true);

    // Outside combat (e.g. Hangar / Campaign Map) -> READY
    expect(
      isDefenseTutorialReady({
        defenseTutorialCompleted: false,
        tutorialsJustReset: false,
        slottedCubeCount: 0,
        cubeCargoCount: 1,
        isPlaying: false,
        hud: {
          stageId: 'act1-2',
          wave: 1,
          dropsOnField: 0,
          scriptedDefensePairRemaining: 0,
          scriptedDefensePairCollected: 1,
          waveBannerText: null,
          enemiesRemaining: 4,
        },
      })
    ).toBe(true);

    // Once player has slotted 1 cube (and tutorials were not reset) -> done
    expect(
      isDefenseTutorialReady({
        defenseTutorialCompleted: false,
        tutorialsJustReset: false,
        slottedCubeCount: 1,
        cubeCargoCount: 1,
        isPlaying: true,
        hud: {
          stageId: 'act1-2',
          wave: 2,
          dropsOnField: 0,
          scriptedDefensePairRemaining: 0,
          scriptedDefensePairCollected: 1,
          waveBannerText: 'Wave 2',
          enemiesRemaining: 0,
        },
      })
    ).toBe(false);
  });

  it('spawns 1 fixed On-Hit drop on Stage 1-1 and 1 fixed Energy Shield cube on Stage 1-2 in lootSystem', () => {
    const world = createInitialWorldState();
    world.player.x = 100;
    world.player.y = 100;

    spawnScriptedTutorialModule(world, 400, 300);
    expect(world.lootDrops.length).toBe(1);
    expect(world.lootDrops[0].tutorialPair).toBe('ordnance');
    expect(world.lootDrops[0].kind).toBe('module');
    expect(world.lootDrops[0].module?.archetypeId).toBe('on_hit_trigger');

    // Collect the scripted On-Hit drop
    world.player.x = world.lootDrops[0].x;
    world.player.y = world.lootDrops[0].y;
    updateLootDrops(world, 0.016, () => {});
    expect(world.scriptedTutorialCollectedCount).toBe(1);
    expect(world.lootDrops.filter((d) => d.tutorialPair === 'ordnance').length).toBe(0);

    // Verify single fixed Energy Shield Defense Cube drop
    spawnScriptedDefenseCubes(world, 400, 300);
    expect(world.lootDrops.length).toBe(1);
    expect(world.lootDrops[0].tutorialPair).toBe('defense');
    expect(world.lootDrops[0].kind).toBe('cube');
    expect(world.lootDrops[0].cube?.cubeType).toBe('shield');
    expect(world.lootDrops[0].cube?.isPlainBoosted).toBe(true);
    expect((world.lootDrops[0].cube?.shieldAdd ?? 0) > 0).toBe(true);

    world.player.x = world.lootDrops[0].x;
    world.player.y = world.lootDrops[0].y;
    updateLootDrops(world, 0.016, () => {});
    expect(world.scriptedDefenseCollectedCount).toBe(1);
    expect(world.lootDrops.filter((d) => d.tutorialPair === 'defense').length).toBe(0);
  });

  it('records tutorial telemetry events in the local inspection buffer and respects opt-out', () => {
    trackTutorialEvent('tutorial_shown', {
      tutorialId: 'first_hangar',
      stepId: 'readout',
    });
    trackTutorialEvent('tutorial_step_completed', {
      tutorialId: 'first_hangar',
      stepId: 'readout',
    });
    trackTutorialEvent('tutorial_hint_revealed', {
      tutorialId: 'first_hangar',
      stepId: 'goal',
      reason: 'inactivity_timeout',
    });
    trackTutorialEvent('tutorial_completed', {
      tutorialId: 'first_hangar',
      stepId: 'done',
      durationMs: 4250,
    });
    trackTutorialEvent('tutorial_skipped', {
      tutorialId: 'spotlight_hangar_defense_tab',
      stepId: 'intro',
    });

    const events = getRecentTutorialEvents();
    expect(events).toHaveLength(5);
    expect(events.map((e) => e.event)).toEqual([
      'tutorial_shown',
      'tutorial_step_completed',
      'tutorial_hint_revealed',
      'tutorial_completed',
      'tutorial_skipped',
    ]);
    expect(events[3].props.durationMs).toBe(4250);
    expect(events[2].props.reason).toBe('inactivity_timeout');

    // Respects telemetry opt-out
    setWarrantTelemetryEnabled(false);
    trackTutorialEvent('tutorial_shown', {
      tutorialId: 'forge',
      stepId: 'intro',
    });
    expect(getRecentTutorialEvents()).toHaveLength(5);
  });
});
