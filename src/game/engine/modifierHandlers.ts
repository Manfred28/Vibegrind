/**
 * Resolves which Sky Event handler drives the current wave.
 */
import { EngineWorldState, hasActiveBountyMutator } from '../engineState';
import { WAVE_MODIFIER_HANDLERS, WaveModifierHandler } from '../waveModifiers';

export function getActiveModifierHandler(world: EngineWorldState): WaveModifierHandler | null {
  const mod = world.activeWaveModifier;
  return mod ? WAVE_MODIFIER_HANDLERS[mod.id] : null;
}

/**
 * Full-stage handler for Bounties whose mutator mirrors a Sky Event (`crosswind` -> `hold_the_line`).
 * Leaves `activeWaveModifier` unset so Bounties never grant wave-event drop boosts or clear crates.
 */
export function getBountyWaveModifierHandler(world: EngineWorldState): WaveModifierHandler | null {
  const w = world;
  if (!w.activeBounty) return null;
  if (hasActiveBountyMutator(w, 'flak_barrage')) return WAVE_MODIFIER_HANDLERS.flak_barrage;
  if (w.activeBounty.contract.variant === 'boss_rush') return null;
  const isPreFinale = w.wave < w.totalStageWaves;
  if (!isPreFinale) return null;
  if (hasActiveBountyMutator(w, 'swarm')) return WAVE_MODIFIER_HANDLERS.swarm;
  if (hasActiveBountyMutator(w, 'ace_squadron')) return WAVE_MODIFIER_HANDLERS.ace_squadron;
  if (hasActiveBountyMutator(w, 'crosswind')) return WAVE_MODIFIER_HANDLERS.hold_the_line;
  return null;
}
