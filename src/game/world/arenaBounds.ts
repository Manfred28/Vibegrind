/**
 * Playable arena bounds, including the narrowed / widened Bounty and Maw profiles.
 */
import { compileActiveMawBargains } from '../mawDeepEvents';
import type { BountyMutatorId } from '../types';
import { WORLD_H, WORLD_W } from './constants';
import type { EngineWorldState } from './worldTypes';

export interface ArenaBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  /** Visual & input zoom factor (< 1 zooms out for High-Altitude Theater, 1.0 = default). */
  cameraZoom: number;
  kind: 'standard' | 'canyon_corridor' | 'low_ceiling' | 'crushing_depth' | 'high_altitude';
}

export const DEFAULT_ARENA_BOUNDS: ArenaBounds = {
  minX: 0,
  maxX: WORLD_W,
  minY: 0,
  maxY: WORLD_H,
  cameraZoom: 1,
  kind: 'standard',
};

/**
 * Checks whether a Bounty mutator is active as either the primary contract mutator
 * or the Black-Market Heist secondary mutator.
 */
export function hasActiveBountyMutator(
  world: EngineWorldState,
  mutatorId: BountyMutatorId
): boolean {
  const b = world.activeBounty;
  if (!b) return false;
  return b.contract.mutatorId === mutatorId || b.secondaryMutatorId === mutatorId;
}

export const HIGH_ALTITUDE_ZOOM = 0.875;

const HIGH_ALTITUDE_PAD_X = Math.round((WORLD_W / HIGH_ALTITUDE_ZOOM - WORLD_W) / 2);

const HIGH_ALTITUDE_PAD_Y = Math.round((WORLD_H / HIGH_ALTITUDE_ZOOM - WORLD_H) / 2);

/**
 * Computes effective playable arena bounds & camera zoom from active Bounty geometry
 * mutators (`canyon_corridor`, `low_ceiling`, `high_altitude`) or Maw `crushing_depth` bargains.
 */
export function computeArenaBounds(world: EngineWorldState): ArenaBounds {
  if (hasActiveBountyMutator(world, 'canyon_corridor')) {
    return {
      minX: 320,
      maxX: WORLD_W - 320, // 640px wide vertical canyon
      minY: 0,
      maxY: WORLD_H,
      cameraZoom: 1,
      kind: 'canyon_corridor',
    };
  }
  if (hasActiveBountyMutator(world, 'low_ceiling')) {
    return {
      minX: 0,
      maxX: WORLD_W,
      minY: 148,
      maxY: WORLD_H - 148, // ~424px tall horizontal trench
      cameraZoom: 1,
      kind: 'low_ceiling',
    };
  }
  if (hasActiveBountyMutator(world, 'high_altitude')) {
    // ~1.14× wide theater: zoom out to 0.875 so [-91..1371] x [-51..771] fits in 1280×720
    // (0.80 shrank sprites/bullets below the landscape-phone readability envelope).
    return {
      minX: -HIGH_ALTITUDE_PAD_X,
      maxX: WORLD_W + HIGH_ALTITUDE_PAD_X,
      minY: -HIGH_ALTITUDE_PAD_Y,
      maxY: WORLD_H + HIGH_ALTITUDE_PAD_Y,
      cameraZoom: HIGH_ALTITUDE_ZOOM,
      kind: 'high_altitude',
    };
  }
  if (world.isFinalMawRun && world.mawActiveBargains.length > 0) {
    const compiled = compileActiveMawBargains(world.mawActiveBargains);
    if (compiled.lateralInsetPx > 0) {
      return {
        minX: compiled.lateralInsetPx,
        maxX: WORLD_W - compiled.lateralInsetPx,
        minY: 0,
        maxY: WORLD_H,
        cameraZoom: 1,
        kind: 'crushing_depth',
      };
    }
  }
  return { ...DEFAULT_ARENA_BOUNDS };
}
