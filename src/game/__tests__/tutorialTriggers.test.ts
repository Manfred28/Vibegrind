import { describe, expect, it } from 'vitest';
import { createStarterKit } from '../catalog';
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
  isDefenseTutorialReady,
  isStageOneComboHalfCollected,
  isStageOneComboTutorialReady,
} from '../tutorialTriggers';

describe('Campaign starter loadout & Stage 1-1 / 1-2 scripted tutorials', () => {
  it('starts Campaign with Rivet Bolt -> On Kill -> Arc Spark matching the first tutorial', () => {
    const starter = createStarterKit();
    expect(starter.openSlots[0]?.archetypeId).toBe('rivet_bolt');
    expect(starter.openSlots[1]?.archetypeId).toBe('on_kill_trigger');
    expect(starter.openSlots[2]?.archetypeId).toBe('arc_spark');
    expect(starter.cargo).toHaveLength(0);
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

  it('waits until the scripted Stage 1-1 On-Hit drop is collected before triggering Hangar spotlight', () => {
    // Before scripted drop spawns
    expect(
      isStageOneComboTutorialReady({
        lootCollectedCount: 0,
        dropsOnField: 0,
        scriptedTutorialPairRemaining: 0,
        scriptedTutorialPairCollected: 0,
      })
    ).toBe(false);

    // Stray single drop before scripted drop spawns should not trigger early
    expect(
      isStageOneComboTutorialReady({
        lootCollectedCount: 1,
        dropsOnField: 0,
        scriptedTutorialPairRemaining: 0,
        scriptedTutorialPairCollected: 0,
      })
    ).toBe(false);

    // Scripted On-Hit crate dropped, not yet scooped -> NOT ready
    expect(
      isStageOneComboTutorialReady({
        lootCollectedCount: 0,
        dropsOnField: 1,
        scriptedTutorialPairRemaining: 1,
        scriptedTutorialPairCollected: 0,
      })
    ).toBe(false);

    // Scripted On-Hit crate scooped -> READY!
    const collectedState = {
      lootCollectedCount: 1,
      dropsOnField: 0,
      scriptedTutorialPairRemaining: 0,
      scriptedTutorialPairCollected: 1,
    };
    expect(isStageOneComboTutorialReady(collectedState)).toBe(true);
    expect(isStageOneComboHalfCollected(collectedState)).toBe(false);
  });

  it('waits until the single fixed Stage 1-2 Energy Shield drop is collected before triggering Defense Bay spotlight', () => {
    // Before scripted Energy Shield drops on Stage 1-2 Wave 1 (even if player had a stray cube) -> NOT ready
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
        },
      })
    ).toBe(false);

    // While scripted Energy Shield cube is still floating on field -> NOT ready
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
        },
      })
    ).toBe(false);

    // Scripted Energy Shield cube scooped -> READY!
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
          wave: 1,
          dropsOnField: 0,
          scriptedDefensePairRemaining: 0,
          scriptedDefensePairCollected: 1,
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
});
