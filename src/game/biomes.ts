import type { EnemyKind } from './engineState';

export interface SkyGradientStop {
  offset: number;
  color: string;
}

/**
 * Self-contained Biome / Campaign Act descriptor.
 */
export interface BiomeActConfig {
  id:
    | 'twilight_airspace'
    | 'cinder_caverns'
    | 'molten_core'
    | 'ashen_sanctum'
    | 'endless_dark'
    | 'final_maw'
    | 'eternal_light';
  name: string;
  style: 'sky' | 'cavern' | 'volcanic' | 'sanctum' | 'void' | 'celestial';
  outerBleedHex: string;
  skyStops: ReadonlyArray<SkyGradientStop>;
  gridStroke: string;
  compassStroke: string;
  borderStroke: string;
  warmCloudRgb: string;
  coolCloudRgb: string;
  bossWaveInterval: number;
  bossKind:
    | 'boss_zeppelin'
    | 'boss_arachne'
    | 'boss_ignis'
    | 'boss_purrdition'
    | 'boss_nyx_void'
    | 'boss_maw_leviathan'
    | 'boss_solarius_light';
  bossName: string;
  /** [light/melee, heavy/area, sniper/flank] regular roster for this biome */
  regularEnemyKinds: [EnemyKind, EnemyKind, EnemyKind];
  pickWaveEnemyKind: (waveNum: number, emphasisKind?: EnemyKind) => EnemyKind;
  getWaveBaseCount: (waveNum: number, isBossStage?: boolean) => number;
  getWaveBaseDelay: (waveNum: number, isBossStage?: boolean) => number;
  getBossBannerText: (waveNum: number, bossLevel: number, bossName?: string) => string;
}

function pickWithEmphasis(
  regulars: [EnemyKind, EnemyKind, EnemyKind],
  waveNum: number,
  emphasisKind?: EnemyKind
): EnemyKind {
  if (emphasisKind && Math.random() < 0.62) {
    return emphasisKind;
  }
  const r = Math.random();
  if (waveNum >= 3 && r > 0.72) return regulars[2];
  if (waveNum >= 2 && r > 0.48) return regulars[1];
  return regulars[0];
}

export const DEFAULT_BIOME_ACT: BiomeActConfig = {
  id: 'twilight_airspace',
  name: 'Twilight Airspace',
  style: 'sky',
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
  bossWaveInterval: 4,
  bossKind: 'boss_zeppelin',
  bossName: 'Baron von Whiskers · Brass Dreadnought',
  regularEnemyKinds: ['tabby_scout', 'calico_bomber', 'siamese_sniper'],
  pickWaveEnemyKind: (waveNum, emphasisKind) =>
    pickWithEmphasis(
      ['tabby_scout', 'calico_bomber', 'siamese_sniper'],
      waveNum,
      emphasisKind
    ),
  getWaveBaseCount: (waveNum, isBossStage = false) =>
    isBossStage
      ? Math.min(12, 5 + waveNum * 2)
      : Math.min(12, 4 + waveNum * 2),
  getWaveBaseDelay: (waveNum, isBossStage = false) =>
    Math.max(0.46, (isBossStage ? 0.94 : 1.02) - waveNum * 0.08),
  getBossBannerText: (_waveNum, bossLevel, bossName) =>
    `${bossName ?? 'Baron von Whiskers'} · Lv ${bossLevel}`,
};

export const CINDER_CAVERNS_BIOME: BiomeActConfig = {
  id: 'cinder_caverns',
  name: 'Cinder Caverns',
  style: 'cavern',
  outerBleedHex: '#0A0714',
  skyStops: [
    { offset: 0, color: '#0D091A' },
    { offset: 0.58, color: '#18102B' },
    { offset: 1, color: '#261530' },
  ],
  gridStroke: 'rgba(192, 132, 252, 0.05)',
  compassStroke: 'rgba(192, 132, 252, 0.065)',
  borderStroke: 'rgba(192, 132, 252, 0.3)',
  warmCloudRgb: '245, 158, 86',
  coolCloudRgb: '168, 85, 247',
  bossWaveInterval: 4,
  bossKind: 'boss_arachne',
  bossName: 'Arachne von Silk · Crystal Matriarch',
  regularEnemyKinds: ['spider_skitter', 'spider_weaver', 'spider_fang'],
  pickWaveEnemyKind: (waveNum, emphasisKind) =>
    pickWithEmphasis(
      ['spider_skitter', 'spider_weaver', 'spider_fang'],
      waveNum,
      emphasisKind
    ),
  getWaveBaseCount: (waveNum, isBossStage = false) =>
    isBossStage
      ? Math.min(13, 5 + waveNum * 2)
      : Math.min(13, 5 + waveNum * 2),
  getWaveBaseDelay: (waveNum, isBossStage = false) =>
    Math.max(0.42, (isBossStage ? 0.88 : 0.96) - waveNum * 0.08),
  getBossBannerText: (_waveNum, bossLevel, bossName) =>
    `${bossName ?? 'Arachne von Silk'} · Lv ${bossLevel}`,
};

export const MOLTEN_CORE_BIOME: BiomeActConfig = {
  id: 'molten_core',
  name: 'The Molten Core',
  style: 'volcanic',
  outerBleedHex: '#0B0706',
  skyStops: [
    { offset: 0, color: '#120B0A' },
    { offset: 0.58, color: '#21100C' },
    { offset: 1, color: '#2F130D' },
  ],
  gridStroke: 'rgba(249, 115, 22, 0.05)',
  compassStroke: 'rgba(251, 146, 60, 0.07)',
  borderStroke: 'rgba(249, 115, 22, 0.32)',
  warmCloudRgb: '249, 115, 22',
  coolCloudRgb: '120, 53, 15',
  bossWaveInterval: 4,
  bossKind: 'boss_ignis',
  bossName: 'Ignis von Vulcan · Magma Juggernaut',
  regularEnemyKinds: ['magma_lynx', 'magma_tortie', 'magma_caracal'],
  pickWaveEnemyKind: (waveNum, emphasisKind) =>
    pickWithEmphasis(
      ['magma_lynx', 'magma_tortie', 'magma_caracal'],
      waveNum,
      emphasisKind
    ),
  getWaveBaseCount: (waveNum, isBossStage = false) =>
    isBossStage
      ? Math.min(14, 5 + waveNum * 2)
      : Math.min(14, 5 + waveNum * 2),
  getWaveBaseDelay: (waveNum, isBossStage = false) =>
    Math.max(0.4, (isBossStage ? 0.86 : 0.94) - waveNum * 0.08),
  getBossBannerText: (_waveNum, bossLevel, bossName) =>
    `${bossName ?? 'Ignis von Vulcan'} · Lv ${bossLevel}`,
};

export const ASHEN_SANCTUM_BIOME: BiomeActConfig = {
  id: 'ashen_sanctum',
  name: 'The Ashen Sanctum',
  style: 'sanctum',
  outerBleedHex: '#0A0505',
  skyStops: [
    { offset: 0, color: '#140908' },
    { offset: 0.56, color: '#220E0B' },
    { offset: 1, color: '#30110E' },
  ],
  gridStroke: 'rgba(220, 38, 38, 0.055)',
  compassStroke: 'rgba(217, 119, 6, 0.08)',
  borderStroke: 'rgba(220, 38, 38, 0.34)',
  warmCloudRgb: '220, 38, 38',
  coolCloudRgb: '92, 46, 36',
  bossWaveInterval: 4,
  bossKind: 'boss_purrdition',
  bossName: 'Lord Purr-dition · The Crimson Sovereign',
  regularEnemyKinds: ['hell_imp', 'hell_gargoyle', 'hell_warlock'],
  pickWaveEnemyKind: (waveNum, emphasisKind) =>
    pickWithEmphasis(
      ['hell_imp', 'hell_gargoyle', 'hell_warlock'],
      waveNum,
      emphasisKind
    ),
  getWaveBaseCount: (waveNum, isBossStage = false) =>
    isBossStage
      ? Math.min(14, 6 + waveNum * 2)
      : Math.min(14, 6 + waveNum * 2),
  getWaveBaseDelay: (waveNum, isBossStage = false) =>
    Math.max(0.38, (isBossStage ? 0.84 : 0.92) - waveNum * 0.08),
  getBossBannerText: (_waveNum, bossLevel, bossName) =>
    `${bossName ?? 'Lord Purr-dition'} · Lv ${bossLevel}`,
};

export const ENDLESS_DARK_BIOME: BiomeActConfig = {
  id: 'endless_dark',
  name: 'The Endless Dark',
  style: 'void',
  outerBleedHex: '#080D1B',
  skyStops: [
    { offset: 0, color: '#101830' },
    { offset: 0.56, color: '#16203E' },
    { offset: 1, color: '#090E1E' },
  ],
  gridStroke: 'rgba(148, 163, 184, 0.028)',
  compassStroke: 'rgba(148, 163, 184, 0.045)',
  borderStroke: 'rgba(148, 163, 196, 0.24)',
  warmCloudRgb: '148, 163, 214',
  coolCloudRgb: '88, 82, 136',
  bossWaveInterval: 4,
  bossKind: 'boss_nyx_void',
  bossName: 'Arch-Baroness Nyx · The Eclipse Dreadnought',
  regularEnemyKinds: ['void_sphynx', 'void_maine_coon', 'void_tuxedo'],
  pickWaveEnemyKind: (waveNum, emphasisKind) =>
    pickWithEmphasis(
      ['void_sphynx', 'void_maine_coon', 'void_tuxedo'],
      waveNum,
      emphasisKind
    ),
  getWaveBaseCount: (waveNum, isBossStage = false) =>
    isBossStage
      ? Math.min(15, 6 + waveNum * 2)
      : Math.min(15, 6 + waveNum * 2),
  getWaveBaseDelay: (waveNum, isBossStage = false) =>
    Math.max(0.36, (isBossStage ? 0.82 : 0.9) - waveNum * 0.075),
  getBossBannerText: (_waveNum, bossLevel, bossName) =>
    `${bossName ?? 'Arch-Baroness Nyx'} · Lv ${bossLevel}`,
};

export const FINAL_MAW_BIOME: BiomeActConfig = {
  id: 'final_maw',
  name: 'The Final Maw',
  style: 'void',
  outerBleedHex: '#050811',
  skyStops: [
    { offset: 0, color: '#070E1A' },
    { offset: 0.56, color: '#0B1726' },
    { offset: 1, color: '#060B14' },
  ],
  gridStroke: 'rgba(217, 170, 76, 0.032)',
  compassStroke: 'rgba(45, 212, 191, 0.052)',
  borderStroke: 'rgba(217, 170, 76, 0.28)',
  warmCloudRgb: '217, 170, 76',
  coolCloudRgb: '45, 212, 191',
  bossWaveInterval: 5,
  bossKind: 'boss_maw_leviathan',
  bossName: 'Leviathan-Cat Charybdis · Abyssal Angler-Sovereign',
  regularEnemyKinds: ['eldritch_mawcat', 'void_maine_coon', 'eldritch_ocular'],
  pickWaveEnemyKind: (waveNum, emphasisKind) =>
    pickWithEmphasis(
      ['eldritch_mawcat', 'void_maine_coon', 'eldritch_ocular'],
      waveNum,
      emphasisKind
    ),
  getWaveBaseCount: (waveNum, isBossStage = false) =>
    isBossStage
      ? Math.min(12, 7 + waveNum * 2)
      : Math.min(14, 7 + waveNum * 3),
  getWaveBaseDelay: (waveNum, isBossStage = false) =>
    Math.max(0.32, (isBossStage ? 0.68 : 0.72) - waveNum * 0.07),
  getBossBannerText: (_waveNum, bossLevel, bossName) =>
    `${bossName ?? 'Leviathan-Cat Charybdis'} · Lv ${bossLevel}`,
};

export const ETERNAL_LIGHT_BIOME: BiomeActConfig = {
  id: 'eternal_light',
  name: 'The Eternal Light',
  style: 'celestial',
  outerBleedHex: '#0A0F1F',
  skyStops: [
    { offset: 0, color: '#0E1528' },
    { offset: 0.56, color: '#17223B' },
    { offset: 1, color: '#25202E' },
  ],
  gridStroke: 'rgba(245, 197, 99, 0.042)',
  compassStroke: 'rgba(245, 197, 99, 0.068)',
  borderStroke: 'rgba(245, 197, 99, 0.34)',
  warmCloudRgb: '245, 197, 99',
  coolCloudRgb: '147, 197, 253',
  bossWaveInterval: 5,
  bossKind: 'boss_solarius_light',
  bossName: 'Arch-Seraph Solarius · Crown of Dawn',
  regularEnemyKinds: [
    'light_seraph_ragdoll',
    'light_bastion_shorthair',
    'light_oracle_birman',
  ],
  pickWaveEnemyKind: (waveNum, emphasisKind) =>
    pickWithEmphasis(
      ['light_seraph_ragdoll', 'light_bastion_shorthair', 'light_oracle_birman'],
      waveNum,
      emphasisKind
    ),
  getWaveBaseCount: (waveNum, isBossStage = false) =>
    isBossStage
      ? Math.min(13, 6 + waveNum * 2)
      : Math.min(14, 6 + waveNum * 2),
  getWaveBaseDelay: (waveNum, isBossStage = false) =>
    Math.max(0.35, (isBossStage ? 0.78 : 0.84) - waveNum * 0.07),
  getBossBannerText: (_waveNum, bossLevel, bossName) =>
    `${bossName ?? 'Arch-Seraph Solarius'} · Lv ${bossLevel}`,
};

export const BIOME_ACT_REGISTRY: Record<BiomeActConfig['id'], BiomeActConfig> = {
  twilight_airspace: DEFAULT_BIOME_ACT,
  cinder_caverns: CINDER_CAVERNS_BIOME,
  molten_core: MOLTEN_CORE_BIOME,
  ashen_sanctum: ASHEN_SANCTUM_BIOME,
  endless_dark: ENDLESS_DARK_BIOME,
  final_maw: FINAL_MAW_BIOME,
  eternal_light: ETERNAL_LIGHT_BIOME,
};
