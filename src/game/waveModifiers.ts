import { WaveModifierId } from './types';

export interface WaveModifierSpec {
  id: WaveModifierId;
  name: string;
  shortRule: string;
  bannerSubtitle: string;
  lootSummary: string;
  /** Multiplier applied to regular/elite enemy physical drop chance during this wave. */
  dropChanceMult: number;
  /** 0..1 rarity luck boost shifting Standard rolls upward into Brass/Ace. */
  rarityLuckBoost: number;
  /** Whether clearing the wave/objective drops 1 guaranteed Brass+ bonus crate. */
  guaranteedClearCrate: boolean;
  /** Multiplier applied to wave enemy count (1.0 = baseline). */
  enemyCountMult: number;
  /** Multiplier applied to spawn delay (<1.0 = brisker cadence). */
  spawnDelayMult: number;
  accentHex: string;
}

export const WAVE_MODIFIERS: Record<WaveModifierId, WaveModifierSpec> = {
  hold_the_line: {
    id: 'hold_the_line',
    name: 'Hold the Line',
    shortRule: 'Stay inside beacon to charge',
    bannerSubtitle: 'Hold airspace beacon while waves intensify',
    lootSummary: '+50% Drops · Lucky · Cache',
    dropChanceMult: 1.5,
    rarityLuckBoost: 0.32,
    guaranteedClearCrate: true,
    enemyCountMult: 1.0,
    spawnDelayMult: 0.92,
    accentHex: '#34D399',
  },
  treasure_cat: {
    id: 'treasure_cat',
    name: 'Treasure Cat',
    shortRule: 'Down the Gilded Persian before escape',
    bannerSubtitle: 'Intercept the crossing Gilded Persian for boss spoils',
    lootSummary: 'Boss-Tier Spoils',
    dropChanceMult: 1.0,
    rarityLuckBoost: 0,
    guaranteedClearCrate: false,
    enemyCountMult: 1.25,
    spawnDelayMult: 0.9,
    accentHex: '#F5B041',
  },
  swarm: {
    id: 'swarm',
    name: '360° Swarm',
    shortRule: 'Hostiles flanking from all edges',
    bannerSubtitle: 'Squadrons converging from every bearing',
    lootSummary: '+65% Drops · Lucky · Cache',
    dropChanceMult: 1.65,
    rarityLuckBoost: 0.35,
    guaranteedClearCrate: true,
    enemyCountMult: 1.3,
    spawnDelayMult: 0.82,
    accentHex: '#FB7185',
  },
  ace_squadron: {
    id: 'ace_squadron',
    name: 'Ace Squadron',
    shortRule: 'Multiple Elite Aces incoming',
    bannerSubtitle: 'Veteran feline aces hunting in formation',
    lootSummary: 'Extra Elites · +35% Drops · Lucky',
    dropChanceMult: 1.35,
    rarityLuckBoost: 0.3,
    guaranteedClearCrate: false,
    enemyCountMult: 0.95,
    spawnDelayMult: 0.95,
    accentHex: '#F59E0B',
  },
  flak_barrage: {
    id: 'flak_barrage',
    name: 'Flak Barrage',
    shortRule: 'Evade telegraphed sky blasts',
    bannerSubtitle: 'Anti-air artillery bracketing the airspace',
    lootSummary: '+75% Drops · Lucky · Cache',
    dropChanceMult: 1.75,
    rarityLuckBoost: 0.4,
    guaranteedClearCrate: true,
    enemyCountMult: 1.15,
    spawnDelayMult: 0.92,
    accentHex: '#F97316',
  },
};

export const ALL_WAVE_MODIFIER_IDS: WaveModifierId[] = [
  'hold_the_line',
  'treasure_cat',
  'swarm',
  'ace_squadron',
  'flak_barrage',
];

/**
 * Selects a random wave modifier for non-boss Waves 2+.
 * - Wave 1: always clean baseline onboarding.
 * - Boss waves (multiples of 5): always pure Boss Dreadnought encounters.
 * - Waves 2–4: 65% base roll with a pity guarantee so at least 2 of the 3 campaign
 *   middle waves trigger a Sky Event.
 * - Never repeats the immediately preceding modifier back-to-back.
 */
export function rollWaveModifier(
  waveNum: number,
  lastModifierId: WaveModifierId | null,
  campaignModCount: number
): WaveModifierSpec | null {
  if (waveNum <= 1 || waveNum % 5 === 0) {
    return null;
  }

  let shouldTrigger = Math.random() < 0.65;

  // Guarantee at least 2 distinct Sky Events across Waves 2–4 of the opening campaign
  if (waveNum === 3 && campaignModCount === 0) {
    shouldTrigger = true;
  } else if (waveNum === 4 && campaignModCount < 2) {
    shouldTrigger = true;
  }

  if (!shouldTrigger) {
    return null;
  }

  const candidates = ALL_WAVE_MODIFIER_IDS.filter((id) => id !== lastModifierId);
  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  return WAVE_MODIFIERS[picked];
}
