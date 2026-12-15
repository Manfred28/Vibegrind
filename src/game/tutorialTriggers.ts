import type { HudSnapshot } from './types';

type StageOneComboHudSlice = Pick<
  HudSnapshot,
  | 'lootCollectedCount'
  | 'dropsOnField'
  | 'scriptedTutorialPairRemaining'
  | 'scriptedTutorialPairCollected'
>;

type DefenseTutorialHudSlice = Pick<
  HudSnapshot,
  | 'stageId'
  | 'wave'
  | 'dropsOnField'
  | 'scriptedDefensePairRemaining'
  | 'scriptedDefensePairCollected'
>;

/**
 * Returns true when Stage 1-1's Ordnance tutorial is ready to pause combat
 * and highlight the Hangar button.
 *
 * Waits until the scripted On-Hit trigger crate has been scooped. Never fires
 * while a scripted tutorial crate is still floating in the sky, nor on a single
 * stray drop before the scripted drop spawns.
 */
export function isStageOneComboTutorialReady(hud: StageOneComboHudSlice): boolean {
  const pairRemaining = hud.scriptedTutorialPairRemaining ?? 0;
  const pairCollected = hud.scriptedTutorialPairCollected ?? 0;
  if (pairRemaining > 0) return false;
  if (pairCollected >= 1) return true;
  return hud.lootCollectedCount >= 2 && hud.dropsOnField === 0;
}

/**
 * Returns true while the player has collected part of a multi-crate scripted drop
 * and another scripted crate is still waiting in the sky.
 */
export function isStageOneComboHalfCollected(hud: StageOneComboHudSlice): boolean {
  const pairRemaining = hud.scriptedTutorialPairRemaining ?? 0;
  const pairCollected = hud.scriptedTutorialPairCollected ?? 0;
  return pairRemaining > 0 && pairCollected > 0;
}

/**
 * Returns true when the Defense Bay tutorial is ready to trigger (pause combat /
 * highlight Hangar -> Defense).
 *
 * On Stage 1-2 (where 1 fixed Energy Shield Power Cube drops in Wave 1), waits
 * until that scripted cube has been picked up so combat never pauses prematurely.
 */
export function isDefenseTutorialReady(params: {
  defenseTutorialCompleted: boolean;
  tutorialsJustReset: boolean;
  slottedCubeCount: number;
  cubeCargoCount: number;
  isPlaying: boolean;
  hud: DefenseTutorialHudSlice;
}): boolean {
  const {
    defenseTutorialCompleted,
    tutorialsJustReset,
    slottedCubeCount,
    cubeCargoCount,
    isPlaying,
    hud,
  } = params;

  if (defenseTutorialCompleted) return false;
  if (cubeCargoCount <= 0) return false;
  if (!tutorialsJustReset && slottedCubeCount >= 1) return false;

  const pairRemaining = hud.scriptedDefensePairRemaining ?? 0;
  const pairCollected = hud.scriptedDefensePairCollected ?? 0;

  // Never interrupt while any scripted Defense tutorial cube is still floating on the field.
  if (isPlaying && pairRemaining > 0) return false;

  // On Stage 1-2 Wave 1 before the scripted Energy Shield drops, don't pause early on a stray cube.
  if (
    isPlaying &&
    hud.stageId === 'act1-2' &&
    hud.wave === 1 &&
    pairCollected === 0
  ) {
    return false;
  }

  // Ready once the scripted Energy Shield cube is scooped, outside combat,
  // or on any non-1-1 stage once no drops remain on the field.
  return (
    pairCollected >= 1 ||
    !isPlaying ||
    (hud.stageId !== 'act1-1' && hud.dropsOnField === 0)
  );
}
