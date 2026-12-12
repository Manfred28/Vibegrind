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
 * Returns true when Stage 1-1's Ordnance Combo tutorial is ready to pause combat
 * and highlight the Hangar button.
 *
 * Waits until BOTH scripted starter modules (On-Kill Trigger + Arc Spark) have been
 * scooped. Never fires while a scripted combo crate is still floating in the sky,
 * nor on a single stray drop before the scripted pair spawns. Falls back cleanly if
 * the second scripted crate expires on the field (remaining === 0 && collected >= 1)
 * or if the player collects 2+ non-scripted crates with none left on the field.
 */
export function isStageOneComboTutorialReady(hud: StageOneComboHudSlice): boolean {
  const pairRemaining = hud.scriptedTutorialPairRemaining ?? 0;
  const pairCollected = hud.scriptedTutorialPairCollected ?? 0;
  if (pairRemaining > 0) return false;
  if (pairCollected >= 2) return true;
  if (pairCollected > 0 && pairRemaining === 0) return true;
  return hud.lootCollectedCount >= 2 && hud.dropsOnField === 0;
}

/**
 * Returns true while the player has collected 1 of the 2 scripted Stage 1-1 combo
 * crates and the second crate is still waiting to be scooped in the sky.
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
 * On Stage 1-2 (where a scripted 2-cube synergy pair drops in Wave 1), waits until
 * BOTH scripted cubes have been picked up (or the second expires) so combat never
 * pauses with the second cube still floating in the sky.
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
  if (!tutorialsJustReset && slottedCubeCount >= 2) return false;

  const totalOwnedCubes = slottedCubeCount + cubeCargoCount;
  const pairRemaining = hud.scriptedDefensePairRemaining ?? 0;
  const pairCollected = hud.scriptedDefensePairCollected ?? 0;

  // Never interrupt while any scripted Defense tutorial cube is still floating on the field.
  if (isPlaying && pairRemaining > 0) return false;

  // On Stage 1-2 Wave 1 before the scripted pair drops, don't pause early on a single stray cube.
  if (
    isPlaying &&
    hud.stageId === 'act1-2' &&
    hud.wave === 1 &&
    pairCollected === 0 &&
    totalOwnedCubes < 2
  ) {
    return false;
  }

  // Ready once both scripted cubes are scooped (or 2+ total cubes owned), outside combat,
  // or on any non-1-1 stage once no drops remain on the field (fallback if 2nd crate expired).
  return (
    pairCollected >= 2 ||
    totalOwnedCubes >= 2 ||
    !isPlaying ||
    (hud.stageId !== 'act1-1' && hud.dropsOnField === 0)
  );
}
