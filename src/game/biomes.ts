import type { EnemyKind } from './engineState';

export interface SkyGradientStop {
  offset: number;
  color: string;
}

/**
 * Self-contained Biome / Campaign Act descriptor.
 * Plugging in a new Act (e.g., Dawn Cloudsea, Industrial Stormfront, Alpine Dusk)
 * requires only adding a BiomeActConfig entry to BIOME_ACT_REGISTRY.
 */
export interface BiomeActConfig {
  id: string;
  name: string;
  outerBleedHex: string;
  skyStops: ReadonlyArray<SkyGradientStop>;
  gridStroke: string;
  compassStroke: string;
  borderStroke: string;
  warmCloudRgb: string;
  coolCloudRgb: string;
  bossWaveInterval: number;
  bossName: string;
  pickWaveEnemyKind: (waveNum: number) => EnemyKind;
  getWaveBaseCount: (waveNum: number) => number;
  getWaveBaseDelay: (waveNum: number) => number;
  getBossBannerText: (waveNum: number, bossLevel: number) => string;
}

export const DEFAULT_BIOME_ACT: BiomeActConfig = {
  id: 'twilight_airspace',
  name: 'Twilight Airspace',
  outerBleedHex: '#090E1A',
  skyStops: [
    { offset: 0, color: '#0D1526' },
    { offset: 0.68, color: '#162138' },
    { offset: 1, color: '#262335' },
  ],
  gridStroke: 'rgba(212, 160, 72, 0.045)',
  compassStroke: 'rgba(212, 160, 72, 0.055)',
  borderStroke: 'rgba(212, 160, 72, 0.28)',
  warmCloudRgb: '217, 152, 82',
  coolCloudRgb: '148, 175, 214',
  bossWaveInterval: 5,
  bossName: 'Baron von Whiskers · Brass Dreadnought',
  pickWaveEnemyKind: (waveNum: number): EnemyKind => {
    const r = Math.random();
    if (waveNum >= 3 && r > 0.82) return 'siamese_sniper';
    if (waveNum >= 2 && r > 0.68) return 'calico_bomber';
    return 'tabby_scout';
  },
  getWaveBaseCount: (waveNum: number): number => Math.min(18, 3 + waveNum * 2),
  getWaveBaseDelay: (waveNum: number): number => Math.max(0.42, 1.15 - waveNum * 0.07),
  getBossBannerText: (waveNum: number, bossLevel: number): string =>
    waveNum === 5
      ? `Wave 5 · Baron von Whiskers (Lv ${bossLevel})`
      : `Wave ${waveNum} · Dreadnought Mk.${Math.floor(waveNum / 5)} (Lv ${bossLevel})`,
};

export const BIOME_ACT_REGISTRY: Record<string, BiomeActConfig> = {
  [DEFAULT_BIOME_ACT.id]: DEFAULT_BIOME_ACT,
};
