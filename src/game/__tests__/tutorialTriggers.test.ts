import { describe, expect, it } from 'vitest';
import { createInitialWorldState } from '../engineState';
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

describe('Stage 1-1 & 1-2 scripted tutorial pair triggers', () => {
  it('waits until both Stage 1-1 combo crates are collected before triggering Hangar spotlight', () => {
    // Before scripted pair drops
    expect(
      isStageOneComboTutorialReady({
        lootCollectedCount: 0,
        dropsOnField: 0,
        scriptedTutorialPairRemaining: 0,
        scriptedTutorialPairCollected: 0,
      })
    ).toBe(false);

    // Stray single drop before scripted pair drops should not trigger early
    expect(
      isStageOneComboTutorialReady({
        lootCollectedCount: 1,
        dropsOnField: 0,
        scriptedTutorialPairRemaining: 0,
        scriptedTutorialPairCollected: 0,
      })
    ).toBe(false);

    // Both scripted crates dropped, 0 scooped
    expect(
      isStageOneComboTutorialReady({
        lootCollectedCount: 0,
        dropsOnField: 2,
        scriptedTutorialPairRemaining: 2,
        scriptedTutorialPairCollected: 0,
      })
    ).toBe(false);

    // 1 of 2 scripted crates scooped, 2nd still on field -> NOT ready yet, half-collected banner active
    const halfState = {
      lootCollectedCount: 1,
      dropsOnField: 1,
      scriptedTutorialPairRemaining: 1,
      scriptedTutorialPairCollected: 1,
    };
    expect(isStageOneComboTutorialReady(halfState)).toBe(false);
    expect(isStageOneComboHalfCollected(halfState)).toBe(true);

    // Both scripted crates scooped -> READY!
    const bothState = {
      lootCollectedCount: 2,
      dropsOnField: 0,
      scriptedTutorialPairRemaining: 0,
      scriptedTutorialPairCollected: 2,
    };
    expect(isStageOneComboTutorialReady(bothState)).toBe(true);
    expect(isStageOneComboHalfCollected(bothState)).toBe(false);

    // Fallback: 2nd scripted crate expired after player scooped 1st
    expect(
      isStageOneComboTutorialReady({
        lootCollectedCount: 1,
        dropsOnField: 0,
        scriptedTutorialPairRemaining: 0,
        scriptedTutorialPairCollected: 1,
      })
    ).toBe(true);
  });

  it('waits until both Stage 1-2 defense cubes are collected before triggering Defense Bay spotlight', () => {
    // 1 of 2 scripted cubes scooped while 2nd is still floating -> NOT ready!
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
          scriptedDefensePairCollected: 1,
        },
      })
    ).toBe(false);

    // Even if player already owned a cube from Stage 1-1, wait while 2nd scripted cube is still on field
    expect(
      isDefenseTutorialReady({
        defenseTutorialCompleted: false,
        tutorialsJustReset: false,
        slottedCubeCount: 0,
        cubeCargoCount: 2,
        isPlaying: true,
        hud: {
          stageId: 'act1-2',
          wave: 1,
          dropsOnField: 1,
          scriptedDefensePairRemaining: 1,
          scriptedDefensePairCollected: 1,
        },
      })
    ).toBe(false);

    // Both scripted cubes scooped -> READY!
    expect(
      isDefenseTutorialReady({
        defenseTutorialCompleted: false,
        tutorialsJustReset: false,
        slottedCubeCount: 0,
        cubeCargoCount: 2,
        isPlaying: true,
        hud: {
          stageId: 'act1-2',
          wave: 1,
          dropsOnField: 0,
          scriptedDefensePairRemaining: 0,
          scriptedDefensePairCollected: 2,
        },
      })
    ).toBe(true);

    // Fallback: 2nd scripted cube expired on Stage 1-2 after 1st was collected -> READY so player is never stuck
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
  });

  it('tracks scripted tutorialPair drops through spawn and individual pickup in lootSystem', () => {
    const world = createInitialWorldState();
    world.player.x = 100;
    world.player.y = 100;

    spawnScriptedTutorialModule(world, 400, 300);
    expect(world.lootDrops.length).toBe(2);
    expect(world.lootDrops.every((d) => d.tutorialPair === 'ordnance')).toBe(true);

    // Move player directly onto only the first scripted drop
    world.player.x = world.lootDrops[0].x;
    world.player.y = world.lootDrops[0].y;
    // Push second drop far away so only 1 is collected
    world.lootDrops[1].x = 700;
    world.lootDrops[1].y = 400;

    updateLootDrops(world, 0.016, () => {});
    expect(world.scriptedTutorialCollectedCount).toBe(1);
    expect(world.lootDrops.filter((d) => d.tutorialPair === 'ordnance').length).toBe(1);

    // Collect the second scripted drop
    world.player.x = world.lootDrops[0].x;
    world.player.y = world.lootDrops[0].y;
    updateLootDrops(world, 0.016, () => {});
    expect(world.scriptedTutorialCollectedCount).toBe(2);
    expect(world.lootDrops.filter((d) => d.tutorialPair === 'ordnance').length).toBe(0);

    // Verify Defense Cube pair tracking identically
    spawnScriptedDefenseCubes(world, 400, 300);
    expect(world.lootDrops.length).toBe(2);
    expect(world.lootDrops.every((d) => d.tutorialPair === 'defense')).toBe(true);

    world.player.x = world.lootDrops[0].x;
    world.player.y = world.lootDrops[0].y;
    world.lootDrops[1].x = 700;
    world.lootDrops[1].y = 400;

    updateLootDrops(world, 0.016, () => {});
    expect(world.scriptedDefenseCollectedCount).toBe(1);
    expect(world.lootDrops.filter((d) => d.tutorialPair === 'defense').length).toBe(1);

    world.player.x = world.lootDrops[0].x;
    world.player.y = world.lootDrops[0].y;
    updateLootDrops(world, 0.016, () => {});
    expect(world.scriptedDefenseCollectedCount).toBe(2);
    expect(world.lootDrops.filter((d) => d.tutorialPair === 'defense').length).toBe(0);
  });
});
