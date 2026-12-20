import type { BiomeActConfig } from './biomes';
import { ProjectileArchetype } from './types';

export type EnemyBulletStyle =
  | 'crimson_orb'
  | 'magenta_needle'
  | 'amber_yarn'
  | 'boss_diamond'
  | 'venom_orb'
  | 'silk_bolus'
  | 'crystal_fang'
  | 'magma_glob'
  | 'slag_shard'
  | 'pyro_ring_orb'
  | 'hell_ember'
  | 'bone_lance'
  | 'crimson_bolt'
  | 'giant_yarn_ball'
  | 'void_shard'
  | 'void_orb'
  | 'void_lance'
  | 'void_star'
  | 'gold_coin'
  | 'bullion_bar'
  | 'solar_disc'
  | 'solar_sickle'
  | 'prism_lance'
  | 'solar_orb';

export type UnitSpriteKey =
  | 'player_barnaby'
  | 'tabby_scout'
  | 'calico_bomber'
  | 'siamese_sniper'
  | 'spider_skitter'
  | 'spider_weaver'
  | 'spider_fang'
  | 'magma_lynx'
  | 'magma_tortie'
  | 'magma_caracal'
  | 'hell_imp'
  | 'hell_gargoyle'
  | 'hell_warlock'
  | 'treasure_cat'
  | 'baron_cracked_barge'
  | 'boss_zeppelin'
  | 'boss_arachne'
  | 'boss_ignis'
  | 'boss_purrdition'
  | 'void_sphynx'
  | 'void_maine_coon'
  | 'void_tuxedo'
  | 'eldritch_mawcat'
  | 'eldritch_ocular'
  | 'void_mite'
  | 'void_locust'
  | 'boss_nyx_void'
  | 'boss_nyx_awakened'
  | 'boss_nyx_ascendant'
  | 'boss_vault_king'
  | 'boss_rook'
  | 'boss_maw_leviathan'
  | 'boss_maw_awakened'
  | 'boss_maw_frenzy'
  | 'light_seraph_ragdoll'
  | 'light_bastion_shorthair'
  | 'light_oracle_birman'
  | 'boss_solarius_light'
  | 'boss_solarius_choir'
  | 'boss_solarius_zenith'
  | 'loot_weapon'
  | 'loot_module'
  | 'loot_cube'
  | 'loot_relic'
  | 'loot_craft_orb'
  | 'loot_warrant_scroll';

export interface UnitSpriteFrame {
  canvas: HTMLCanvasElement;
  hitFlash: HTMLCanvasElement;
  voidTouched?: HTMLCanvasElement;
  width: number;
  height: number;
}

export type ArticulatedKeyframeKind =
  | 'wing_flap'
  | 'wing_dive'
  | 'sniper_tuck'
  | 'skitter_pounce'
  | 'mage_cast'
  | 'shield_brace'
  | 'swarm_buzz'
  | 'barge_swell'
  | 'arachne_loom'
  | 'ignis_bellows'
  | 'maw_jaw';

export interface UnitSpriteAsset {
  canvas: HTMLCanvasElement;
  hitFlash: HTMLCanvasElement;
  voidTouched?: HTMLCanvasElement;
  /** Optional multi-frame animation poses (hand-painted sheets or load-time articulated keyframes) */
  frames?: UnitSpriteFrame[];
  /** True when a bespoke hand-painted t2Src finished loading */
  hasBespokeT2?: boolean;
  width: number;
  height: number;
  pivotX: number;
  pivotY: number;
  ready: boolean;
}

export interface BiomeBackgroundAsset {
  image: HTMLImageElement;
  ready: boolean;
}

export type EndlessDarkBackdropKey =
  | 'open_space'
  | 'outer_rim_deep'
  | 'twilight_echoes'
  | 'smoldering_abyss'
  | 'sanctum_ruin'
  | 'angler_maw';

export const ENDLESS_DARK_BACKDROP_URLS: Record<EndlessDarkBackdropKey, string> = {
  open_space: './src/assets/images/bg_dark_stratum1_outer_rim_1797348646070.jpg',
  outer_rim_deep: './src/assets/images/bg_dark_stratum1_outer_rim_1797348646070.jpg',
  twilight_echoes: './src/assets/images/bg_dark_stratum2_twilight_echoes_1797348649465.jpg',
  smoldering_abyss: './src/assets/images/bg_dark_stratum3_smoldering_abyss_1797348650357.jpg',
  sanctum_ruin: './src/assets/images/bg_dark_stratum4_sanctum_ruin_1797348651465.jpg',
  angler_maw: './src/assets/images/bg_dark_stratum5_angler_maw_1797348653133.jpg',
};

export function getEndlessDarkBackdropUrl(depth: number): string {
  if (depth >= 41) return ENDLESS_DARK_BACKDROP_URLS.angler_maw;
  if (depth >= 31) return ENDLESS_DARK_BACKDROP_URLS.sanctum_ruin;
  if (depth >= 21) return ENDLESS_DARK_BACKDROP_URLS.smoldering_abyss;
  if (depth >= 11) return ENDLESS_DARK_BACKDROP_URLS.twilight_echoes;
  if (depth >= 6) return ENDLESS_DARK_BACKDROP_URLS.outer_rim_deep;
  return ENDLESS_DARK_BACKDROP_URLS.open_space;
}

export const BIOME_BACKGROUND_URLS: Record<BiomeActConfig['id'], string> = {
  twilight_airspace: './src/assets/images/bg_act1_twilight_1797346950941.jpg',
  cinder_caverns: './src/assets/images/bg_act2_caverns_1797346953255.jpg',
  molten_core: './src/assets/images/bg_act3_molten_1797346955668.jpg',
  ashen_sanctum: './src/assets/images/bg_act4_sanctum_1797346956065.jpg',
  endless_dark: ENDLESS_DARK_BACKDROP_URLS.open_space,
  final_maw: './src/assets/images/arena_final_maw_trench_v2_1797246820839.jpg',
  eternal_light: './src/assets/images/arena_eternal_light_cathedral_v2_1797244663388.jpg',
};

export interface SpriteAtlas {
  player: Record<ProjectileArchetype, HTMLCanvasElement>;
  playerOvercharged: Record<ProjectileArchetype, HTMLCanvasElement>;
  playerOutlined: Record<ProjectileArchetype, HTMLCanvasElement>;
  playerOverchargedOutlined: Record<ProjectileArchetype, HTMLCanvasElement>;
  enemy: Record<EnemyBulletStyle, HTMLCanvasElement>;
  enemyOutlined: Record<EnemyBulletStyle, HTMLCanvasElement>;
  units: Record<UnitSpriteKey, UnitSpriteAsset>;
  backgrounds: Record<BiomeActConfig['id'], BiomeBackgroundAsset>;
  endlessDarkBackdrops: Record<EndlessDarkBackdropKey, BiomeBackgroundAsset>;
}

interface UnitSpriteManifestSpec {
  src: string;
  t2Src?: string;
  /** Optional 3-frame horizontal chroma-key sprite sheet */
  sheetSrc?: string;
  sheetFrameCount?: number;
  sheetRefFrame?: number;
  /** Optional per-frame rotation corrections in degrees to align banked frames vertically */
  sheetPreRotateDeg?: number[];
  /** When true, splices clean single-frame `src` into Frame 0 while keeping Frames 1–2 from `sheetSrc` */
  sheetReplaceFrame0WithSrc?: boolean;
  /** Optional load-time 3-frame articulated sprite generator (also animates bespoke t2Src when paired with sheetSrc) */
  articulatedKind?: ArticulatedKeyframeKind;
  maxDim: number;
  pivotX: number;
  pivotY: number;
}

const UNIT_SPRITE_MANIFEST: Record<UnitSpriteKey, UnitSpriteManifestSpec> = {
  player_barnaby: {
    src: './src/assets/images/dog_barnaby_player_1795831769523.jpg',
    sheetSrc: './src/assets/images/player_barnaby_sheet_1797043597962.jpg',
    sheetFrameCount: 3,
    sheetRefFrame: 1,
    sheetPreRotateDeg: [38, 0, -38],
    maxDim: 272,
    pivotX: 0.5,
    pivotY: 0.44,
  },
  tabby_scout: {
    src: './src/assets/images/cat_tabby_scout_1795831762437.jpg',
    sheetSrc: './src/assets/images/tabby_scout_sheet_1797043604751.jpg',
    sheetFrameCount: 3,
    sheetRefFrame: 1,
    t2Src: './src/assets/images/t2_tabby_scout_v2_1796911942082.jpg',
    articulatedKind: 'wing_dive',
    maxDim: 272,
    pivotX: 0.5,
    pivotY: 0.56,
  },
  calico_bomber: {
    src: './src/assets/images/cat_calico_bomber_1795831763663.jpg',
    articulatedKind: 'wing_flap',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.56,
  },
  siamese_sniper: {
    src: './src/assets/images/cat_siamese_sniper_1795831764816.jpg',
    articulatedKind: 'sniper_tuck',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.64,
  },
  treasure_cat: {
    src: './src/assets/images/cat_treasure_persian_1795865111285.jpg',
    sheetSrc: './src/assets/images/treasure_cat_sheet_1797064033518.jpg',
    sheetFrameCount: 3,
    sheetRefFrame: 0,
    sheetPreRotateDeg: [0, 18, 0],
    maxDim: 320,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  baron_cracked_barge: {
    src: './src/assets/images/baron_cracked_barge_1796303223276.jpg',
    articulatedKind: 'barge_swell',
    maxDim: 320,
    pivotX: 0.5,
    pivotY: 0.5,
  },
  boss_zeppelin: {
    src: './src/assets/images/cat_boss_baron_1795831768647.jpg',
    sheetSrc: './src/assets/images/boss_zeppelin_sheet_1797043605393.jpg',
    sheetFrameCount: 3,
    sheetRefFrame: 0,
    t2Src: './src/assets/images/t2_boss_zeppelin_v2_1796911243067.jpg',
    articulatedKind: 'shield_brace',
    maxDim: 480,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  spider_skitter: {
    src: './src/assets/images/spider_skitter_cat_v3_1796985549618.jpg',
    articulatedKind: 'skitter_pounce',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.56,
  },
  spider_weaver: {
    src: './src/assets/images/spider_weaver_cat_v2_1796911936338.jpg',
    articulatedKind: 'mage_cast',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  spider_fang: {
    src: './src/assets/images/spider_fang_cat_v2_1796985524102.jpg',
    articulatedKind: 'wing_dive',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.58,
  },
  boss_arachne: {
    src: './src/assets/images/boss_arachne_matriarch_1795944672739.jpg',
    sheetSrc: './src/assets/images/boss_arachne_sheet_1797064030684.jpg',
    sheetFrameCount: 3,
    sheetRefFrame: 0,
    t2Src: './src/assets/images/t2_boss_arachne_1796648525159.jpg',
    articulatedKind: 'arachne_loom',
    maxDim: 496,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  magma_lynx: {
    src: './src/assets/images/magma_lynx_v2_1796154977004.jpg',
    articulatedKind: 'wing_dive',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.56,
  },
  magma_tortie: {
    src: './src/assets/images/magma_tortie_v2_1796154981075.jpg',
    articulatedKind: 'shield_brace',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  magma_caracal: {
    src: './src/assets/images/magma_caracal_v2_1796154978964.jpg',
    articulatedKind: 'wing_dive',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.58,
  },
  boss_ignis: {
    src: './src/assets/images/boss_ignis_cat_v2_1796911944677.jpg',
    sheetSrc: './src/assets/images/boss_ignis_sheet_1797064032657.jpg',
    sheetFrameCount: 3,
    sheetRefFrame: 0,
    sheetReplaceFrame0WithSrc: true,
    t2Src: './src/assets/images/t2_boss_ignis_1796648527630.jpg',
    articulatedKind: 'ignis_bellows',
    maxDim: 496,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  hell_imp: {
    src: './src/assets/images/hell_imp_v2_1796156391470.jpg',
    articulatedKind: 'wing_dive',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.56,
  },
  hell_gargoyle: {
    src: './src/assets/images/hell_gargoyle_cat_v2_1796911945589.jpg',
    t2Src: './src/assets/images/t2_hell_gargoyle_1796720692587.jpg',
    articulatedKind: 'shield_brace',
    maxDim: 300,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  hell_warlock: {
    src: './src/assets/images/hell_warlock_v2_1796156395152.jpg',
    articulatedKind: 'mage_cast',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  boss_purrdition: {
    src: './src/assets/images/boss_purrdition_cat_v2_1796911948783.jpg',
    sheetSrc: './src/assets/images/boss_purrdition_sheet_1797064024618.jpg',
    sheetFrameCount: 3,
    sheetRefFrame: 0,
    t2Src: './src/assets/images/t2_boss_purrdition_1796648534160.jpg',
    articulatedKind: 'wing_flap',
    maxDim: 496,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  void_sphynx: {
    src: './src/assets/images/void_sphynx_1796389377922.jpg',
    articulatedKind: 'wing_dive',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  void_maine_coon: {
    src: './src/assets/images/void_maine_coon_1796389380444.jpg',
    articulatedKind: 'shield_brace',
    maxDim: 310,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  void_tuxedo: {
    src: './src/assets/images/void_tuxedo_1796389380559.jpg',
    articulatedKind: 'mage_cast',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  eldritch_mawcat: {
    src: './src/assets/images/eldritch_mawcat_v2_1796914553623.jpg',
    articulatedKind: 'wing_dive',
    maxDim: 296,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  eldritch_ocular: {
    src: './src/assets/images/eldritch_ocular_1796720689202.jpg',
    articulatedKind: 'shield_brace',
    maxDim: 296,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  void_mite: {
    src: './src/assets/images/void_swarm_mite_1796648528835.jpg',
    articulatedKind: 'swarm_buzz',
    maxDim: 224,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  void_locust: {
    src: './src/assets/images/void_locust_cat_v2_1796911940079.jpg',
    articulatedKind: 'swarm_buzz',
    maxDim: 240,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  boss_nyx_void: {
    src: './src/assets/images/boss_nyx_void_1796389383236.jpg',
    articulatedKind: 'wing_flap',
    maxDim: 480,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  boss_nyx_awakened: {
    src: './src/assets/images/boss_nyx_awakened_v2_1796911239877.jpg',
    sheetSrc: './src/assets/images/boss_nyx_sheet_1797043605832.jpg',
    sheetFrameCount: 3,
    sheetRefFrame: 1,
    maxDim: 512,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  boss_nyx_ascendant: {
    src: './src/assets/images/boss_nyx_ascendant_1796648524489.jpg',
    articulatedKind: 'wing_flap',
    maxDim: 480,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  // Rook Calloway's Sable Lurcher reuses the rival's sprite with a lacquer overlay (D5.1).
  boss_rook: {
    src: './src/assets/images/cat_siamese_sniper_1795831764816.jpg',
    articulatedKind: 'sniper_tuck',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.64,
  },
  boss_vault_king: {
    src: './src/assets/images/boss_vault_king_1796478950483.jpg',
    sheetSrc: './src/assets/images/boss_vault_king_sheet_1797064028203.jpg',
    sheetFrameCount: 3,
    sheetRefFrame: 0,
    maxDim: 512,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  boss_maw_leviathan: {
    src: './src/assets/images/boss_maw_leviathan_1796812372672.jpg',
    sheetSrc: './src/assets/images/boss_maw_phase1_sheet_1797246818520.jpg',
    sheetFrameCount: 3,
    sheetRefFrame: 0,
    articulatedKind: 'maw_jaw',
    maxDim: 512,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  boss_maw_awakened: {
    src: './src/assets/images/boss_maw_leviathan_1796812372672.jpg',
    sheetSrc: './src/assets/images/boss_maw_leviathan_sheet_1797064029407.jpg',
    sheetFrameCount: 3,
    sheetRefFrame: 0,
    articulatedKind: 'maw_jaw',
    maxDim: 512,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  boss_maw_frenzy: {
    src: './src/assets/images/boss_maw_leviathan_1796812372672.jpg',
    sheetSrc: './src/assets/images/boss_maw_phase3_sheet_1797246821654.jpg',
    sheetFrameCount: 3,
    sheetRefFrame: 0,
    articulatedKind: 'maw_jaw',
    maxDim: 512,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  light_seraph_ragdoll: {
    src: './src/assets/images/light_seraph_ragdoll_1796898500722.jpg',
    articulatedKind: 'wing_dive',
    maxDim: 296,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  light_bastion_shorthair: {
    src: './src/assets/images/light_bastion_shorthair_1796898503541.jpg',
    articulatedKind: 'shield_brace',
    maxDim: 312,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  light_oracle_birman: {
    src: './src/assets/images/light_oracle_birman_1796898495376.jpg',
    articulatedKind: 'mage_cast',
    maxDim: 296,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  boss_solarius_light: {
    src: './src/assets/images/boss_solarius_light_1796898492026.jpg',
    sheetSrc: './src/assets/images/boss_solarius_phase1_sheet_1797244659809.jpg',
    sheetFrameCount: 3,
    sheetRefFrame: 0,
    maxDim: 512,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  boss_solarius_choir: {
    src: './src/assets/images/boss_solarius_light_1796898492026.jpg',
    sheetSrc: './src/assets/images/boss_solarius_phase2_sheet_1797244660490.jpg',
    sheetFrameCount: 3,
    sheetRefFrame: 0,
    maxDim: 512,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  boss_solarius_zenith: {
    src: './src/assets/images/boss_solarius_light_1796898492026.jpg',
    sheetSrc: './src/assets/images/boss_solarius_phase3_sheet_1797244664749.jpg',
    sheetFrameCount: 3,
    sheetRefFrame: 0,
    maxDim: 512,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  loot_weapon: {
    src: './src/assets/images/loot_weapon_crate_1796308246170.jpg',
    maxDim: 160,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  loot_module: {
    src: './src/assets/images/loot_module_canister_1796308247217.jpg',
    maxDim: 160,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  loot_cube: {
    src: './src/assets/images/loot_cube_crate_1796308250745.jpg',
    maxDim: 160,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  loot_relic: {
    src: './src/assets/images/loot_relic_chest_1796308251348.jpg',
    maxDim: 160,
    pivotX: 0.5,
    pivotY: 0.5,
  },
  loot_craft_orb: {
    src: './src/assets/images/loot_craft_orb_1796478953223.jpg',
    maxDim: 160,
    pivotX: 0.5,
    pivotY: 0.5,
  },
  loot_warrant_scroll: {
    src: './src/assets/images/loot_warrant_scroll_1796478953783.jpg',
    maxDim: 160,
    pivotX: 0.5,
    pivotY: 0.5,
  },
};

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function makeRectCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

/**
 * Applies green-excess chroma keying, anti-aliased edge feathering, and 1px halo spill cleanup
 * directly onto an ImageData buffer in place.
 */
function applyChromaKeyInPlace(imageData: ImageData): void {
  const { data, width: w, height: h } = imageData;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const maxRB = r > b ? r : b;
    const greenExcess = g - maxRB;

    if (greenExcess > 62) {
      data[i + 3] = 0;
    } else if (greenExcess > 15) {
      const t = (greenExcess - 15) / 47;
      data[i + 3] = Math.round(255 * (1 - t));
      data[i + 1] = Math.min(g, maxRB);
    } else if (greenExcess > 5) {
      data[i + 1] = Math.min(g, maxRB + 2);
    }
  }

  for (let y = 0; y < h; y += 1) {
    const rowOff = y * w;
    for (let x = 0; x < w; x += 1) {
      const idx = (rowOff + x) * 4;
      if (data[idx + 3] <= 16) continue;
      const touchesBg =
        (x > 0 && data[idx - 4 + 3] < 48) ||
        (x < w - 1 && data[idx + 4 + 3] < 48) ||
        (y > 0 && data[idx - w * 4 + 3] < 48) ||
        (y < h - 1 && data[idx + w * 4 + 3] < 48);
      if (touchesBg) {
        const r = data[idx];
        const b = data[idx + 2];
        const maxRB = r > b ? r : b;
        if (data[idx + 1] > maxRB) {
          data[idx + 1] = maxRB;
        }
      }
    }
  }
}

/** Tight-crops a canvas region around opaque pixels (`alpha > 16`). */
function tightCropCanvasRegion(
  srcCanvas: HTMLCanvasElement,
  regionX: number,
  regionY: number,
  regionW: number,
  regionH: number,
  pad = 2
): { trimmed: HTMLCanvasElement; width: number; height: number } | null {
  const ctx = srcCanvas.getContext('2d');
  if (!ctx || regionW <= 0 || regionH <= 0) return null;
  const imgData = ctx.getImageData(regionX, regionY, regionW, regionH);
  const data = imgData.data;

  let minX = regionW;
  let minY = regionH;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < regionH; y += 1) {
    const rowOff = y * regionW;
    for (let x = 0; x < regionW; x += 1) {
      if (data[(rowOff + x) * 4 + 3] <= 16) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }

  if (maxX <= minX || maxY <= minY) return null;

  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.min(regionW - cropX, maxX - minX + 1 + pad * 2);
  const cropH = Math.min(regionH - cropY, maxY - minY + 1 + pad * 2);

  const [trimmed, trimCtx] = makeRectCanvas(cropW, cropH);
  trimCtx.drawImage(
    srcCanvas,
    regionX + cropX,
    regionY + cropY,
    cropW,
    cropH,
    0,
    0,
    cropW,
    cropH
  );
  return { trimmed, width: cropW, height: cropH };
}

/** Rotates a trimmed sprite canvas by `deg` degrees and re-tight-crops it. */
function rotateAndTightCropCanvas(
  canvas: HTMLCanvasElement,
  deg: number
): { trimmed: HTMLCanvasElement; width: number; height: number } {
  if (Math.abs(deg) < 0.5) {
    return { trimmed: canvas, width: canvas.width, height: canvas.height };
  }
  const rad = (deg * Math.PI) / 180;
  const diag = Math.ceil(Math.hypot(canvas.width, canvas.height)) + 6;
  const [rotCanvas, rotCtx] = makeRectCanvas(diag, diag);
  rotCtx.imageSmoothingEnabled = true;
  rotCtx.imageSmoothingQuality = 'high';
  rotCtx.translate(diag * 0.5, diag * 0.5);
  rotCtx.rotate(rad);
  rotCtx.drawImage(canvas, -canvas.width * 0.5, -canvas.height * 0.5);
  return (
    tightCropCanvasRegion(rotCanvas, 0, 0, diag, diag, 2) ?? {
      trimmed: canvas,
      width: canvas.width,
      height: canvas.height,
    }
  );
}

/**
 * Pure horizontal spritesheet segment finder using per-column opaque pixel counts.
 * Handles variable-width frames (e.g. Nyx's wide-wing center pose) without clipping,
 * while bridging small detached spark/casing gaps inside a single frame.
 */
export function findHorizontalSpriteSegments(
  colAlphaCounts: ReadonlyArray<number>,
  expectedFrames: number,
  maxBridgeGapPx?: number
): Array<{ startX: number; endX: number }> {
  const w = colAlphaCounts.length;
  if (w <= 0 || expectedFrames <= 0) return [];
  if (expectedFrames === 1) return [{ startX: 0, endX: w - 1 }];

  const bridge = maxBridgeGapPx ?? Math.max(4, Math.round(w * 0.012));
  const rawSpans: Array<{ startX: number; endX: number; mass: number }> = [];

  let inSpan = false;
  let spanStart = 0;
  let spanMass = 0;
  let gapCount = 0;
  let lastNonEmptyX = 0;

  for (let x = 0; x < w; x += 1) {
    const c = colAlphaCounts[x];
    if (c > 0) {
      if (!inSpan) {
        inSpan = true;
        spanStart = x;
        spanMass = c;
      } else {
        spanMass += c;
      }
      lastNonEmptyX = x;
      gapCount = 0;
    } else if (inSpan) {
      gapCount += 1;
      if (gapCount > bridge) {
        rawSpans.push({ startX: spanStart, endX: lastNonEmptyX, mass: spanMass });
        inSpan = false;
        spanMass = 0;
        gapCount = 0;
      }
    }
  }
  if (inSpan) {
    rawSpans.push({ startX: spanStart, endX: lastNonEmptyX, mass: spanMass });
  }

  const minSegWidth = Math.max(6, Math.round(w * 0.04));
  const filtered = rawSpans.filter((s) => s.endX - s.startX + 1 >= minSegWidth);

  if (filtered.length >= expectedFrames) {
    return filtered
      .sort((a, b) => b.mass - a.mass)
      .slice(0, expectedFrames)
      .sort((a, b) => a.startX - b.startX)
      .map(({ startX, endX }) => ({ startX, endX }));
  }

  // Fallback: evenly split width if frames physically touched on the sheet
  const fallback: Array<{ startX: number; endX: number }> = [];
  for (let i = 0; i < expectedFrames; i += 1) {
    const startX = Math.floor((i * w) / expectedFrames);
    const endX = Math.max(startX, Math.floor(((i + 1) * w) / expectedFrames) - 1);
    fallback.push({ startX, endX });
  }
  return fallback;
}

function bakeHitFlashCanvas(trimmed: HTMLCanvasElement): HTMLCanvasElement {
  const [flashCanvas, flashCtx] = makeRectCanvas(trimmed.width, trimmed.height);
  flashCtx.drawImage(trimmed, 0, 0);
  flashCtx.globalCompositeOperation = 'source-in';
  flashCtx.fillStyle = '#FFFFFF';
  flashCtx.fillRect(0, 0, trimmed.width, trimmed.height);
  flashCtx.globalCompositeOperation = 'source-over';
  return flashCanvas;
}

function bakeVoidTouchedCanvas(trimmed: HTMLCanvasElement): HTMLCanvasElement {
  const cropW = trimmed.width;
  const cropH = trimmed.height;
  const [voidCanvas, voidCtx] = makeRectCanvas(cropW, cropH);
  voidCtx.drawImage(trimmed, 0, 0);
  const voidImg = voidCtx.getImageData(0, 0, cropW, cropH);
  const vd = voidImg.data;
  for (let i = 0; i < vd.length; i += 4) {
    if (vd[i + 3] === 0) continue;
    const r = vd[i];
    const g = vd[i + 1];
    const b = vd[i + 2];
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    let tr: number;
    let tg: number;
    let tb: number;
    if (lum < 0.42) {
      const k = lum / 0.42;
      tr = 14 + k * 32;
      tg = 17 + k * 35;
      tb = 25 + k * 45;
    } else if (lum < 0.72) {
      const k = (lum - 0.42) / 0.3;
      tr = 46 + k * 110;
      tg = 52 + k * 84;
      tb = 70 + k * 28;
    } else {
      const k = (lum - 0.72) / 0.28;
      tr = 156 + k * 95;
      tg = 136 + k * 105;
      tb = 98 + k * 114;
    }

    const keepOrig = lum > 0.68 ? 0.32 : 0.42;
    const mix = 1 - keepOrig;
    vd[i] = Math.min(255, Math.round(r * keepOrig + tr * mix));
    vd[i + 1] = Math.min(255, Math.round(g * keepOrig + tg * mix));
    vd[i + 2] = Math.min(255, Math.round(b * keepOrig + tb * mix));
  }
  voidCtx.putImageData(voidImg, 0, 0);
  return voidCanvas;
}

/**
 * Extracts a crisp transparent-background game sprite from a chroma-key green (#00FF00)
 * illustration, applies anti-aliased edge feathering + green spill suppression, and tight-crops
 * the silhouette.
 */
function chromaKeyToTrimmedCanvas(
  img: HTMLImageElement,
  maxDim: number
): { trimmed: HTMLCanvasElement; width: number; height: number } | null {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) return null;

  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const [workCanvas, workCtx] = makeRectCanvas(w, h);
  workCtx.imageSmoothingEnabled = true;
  workCtx.imageSmoothingQuality = 'high';
  workCtx.drawImage(img, 0, 0, w, h);

  const imageData = workCtx.getImageData(0, 0, w, h);
  applyChromaKeyInPlace(imageData);
  workCtx.putImageData(imageData, 0, 0);

  return tightCropCanvasRegion(workCanvas, 0, 0, w, h, 2);
}

/**
 * Slices a horizontal multi-frame chroma-key sprite sheet into tight-cropped frames
 * with unified scale preservation, optional per-frame rotation alignment, and pre-baked
 * hitFlash / voidTouched canvases.
 */
function sliceChromaKeyHorizontalSheet(
  img: HTMLImageElement,
  expectedFrames: number,
  maxFrameDim: number,
  preRotateDeg?: number[],
  bakeVoidTouched = true
): UnitSpriteFrame[] | null {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) return null;

  // Preserve full detail per frame by scaling sheet height to maxFrameDim (capped reasonably)
  const targetH = Math.min(srcH, Math.max(128, maxFrameDim));
  const scale = targetH / srcH;
  const w = Math.max(expectedFrames * 16, Math.round(srcW * scale));
  const h = Math.max(16, Math.round(srcH * scale));

  const [workCanvas, workCtx] = makeRectCanvas(w, h);
  workCtx.imageSmoothingEnabled = true;
  workCtx.imageSmoothingQuality = 'high';
  workCtx.drawImage(img, 0, 0, w, h);

  const imageData = workCtx.getImageData(0, 0, w, h);
  applyChromaKeyInPlace(imageData);
  workCtx.putImageData(imageData, 0, 0);

  const data = imageData.data;
  const colAlphaCounts = new Array<number>(w).fill(0);
  for (let x = 0; x < w; x += 1) {
    let count = 0;
    for (let y = 0; y < h; y += 1) {
      if (data[(y * w + x) * 4 + 3] > 28) count += 1;
    }
    colAlphaCounts[x] = count;
  }

  const segments = findHorizontalSpriteSegments(colAlphaCounts, expectedFrames);
  const frames: UnitSpriteFrame[] = [];

  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    const segW = seg.endX - seg.startX + 1;
    const cropped = tightCropCanvasRegion(workCanvas, seg.startX, 0, segW, h, 2);
    if (!cropped) continue;
    const deg = preRotateDeg?.[i] ?? 0;
    const finalRes = rotateAndTightCropCanvas(cropped.trimmed, deg);
    frames.push({
      canvas: finalRes.trimmed,
      hitFlash: bakeHitFlashCanvas(finalRes.trimmed),
      voidTouched: bakeVoidTouched
        ? bakeVoidTouchedCanvas(finalRes.trimmed)
        : undefined,
      width: finalRes.width,
      height: finalRes.height,
    });
  }

  return frames.length > 0 ? frames : null;
}

/**
 * Pre-bakes 3 anatomically articulated pose canvases once at load time (zero runtime pixel cost)
 * by cleanly separating outer wings/limbs/jaws from the central hull with feathered overlap.
 */
function bakeArticulatedCanvases(
  trimmed: HTMLCanvasElement,
  kind: ArticulatedKeyframeKind
): HTMLCanvasElement[] {
  const w = trimmed.width;
  const h = trimmed.height;
  if (w < 16 || h < 16) return [trimmed];

  const renderWingPose = (
    leftAngleDeg: number,
    rightAngleDeg: number,
    leftDyFrac: number,
    rightDyFrac: number,
    bodySx: number,
    bodySy: number,
    bodyDyFrac: number,
    splitFrac = 0.34
  ): HTMLCanvasElement => {
    const padX = Math.ceil(w * 0.22);
    const padY = Math.ceil(h * 0.18);
    const outW = w + padX * 2;
    const outH = h + padY * 2;
    const [out, ctx] = makeRectCanvas(outW, outH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const leftSplit = Math.round(w * splitFrac);
    const rightSplit = Math.round(w * (1 - splitFrac));
    const overlap = Math.max(3, Math.round(w * 0.04));
    const pivotY = h * 0.5;

    // Left articulated wing / limb cluster
    ctx.save();
    ctx.translate(padX + leftSplit, padY + pivotY + h * leftDyFrac);
    ctx.rotate((leftAngleDeg * Math.PI) / 180);
    ctx.drawImage(
      trimmed,
      0,
      0,
      leftSplit + overlap,
      h,
      -leftSplit,
      -pivotY,
      leftSplit + overlap,
      h
    );
    ctx.restore();

    // Right articulated wing / limb cluster
    ctx.save();
    ctx.translate(padX + rightSplit, padY + pivotY + h * rightDyFrac);
    ctx.rotate((rightAngleDeg * Math.PI) / 180);
    ctx.drawImage(
      trimmed,
      rightSplit - overlap,
      0,
      w - (rightSplit - overlap),
      h,
      -overlap,
      -pivotY,
      w - (rightSplit - overlap),
      h
    );
    ctx.restore();

    // Central fuselage / hull / head drawn crisply over inner wing roots
    const bodyX = Math.max(0, leftSplit - Math.round(overlap * 0.5));
    const bodyW = Math.min(w - bodyX, rightSplit - leftSplit + overlap);
    ctx.save();
    ctx.translate(padX + w * 0.5, padY + h * 0.5 + h * bodyDyFrac);
    ctx.scale(bodySx, bodySy);
    ctx.drawImage(
      trimmed,
      bodyX,
      0,
      bodyW,
      h,
      bodyX - w * 0.5,
      -h * 0.5,
      bodyW,
      h
    );
    ctx.restore();

    return tightCropCanvasRegion(out, 0, 0, outW, outH, 2)?.trimmed ?? trimmed;
  };

  if (kind === 'wing_flap') {
    return [
      renderWingPose(10, -10, -0.03, -0.03, 0.99, 1.02, -0.01, 0.34),
      trimmed,
      renderWingPose(-12, 12, 0.035, 0.035, 1.03, 0.97, 0.015, 0.34),
    ];
  }

  if (kind === 'sniper_tuck') {
    return [
      renderWingPose(7, -7, -0.015, -0.015, 1.0, 1.0, 0, 0.35),
      renderWingPose(-11, 11, 0.03, 0.03, 1.05, 0.94, 0.02, 0.35),
      renderWingPose(14, -14, -0.04, -0.04, 0.96, 1.05, -0.035, 0.35),
    ];
  }

  if (kind === 'skitter_pounce') {
    return [
      renderWingPose(-9, 8, 0.025, -0.025, 1.0, 1.0, 0, 0.36),
      renderWingPose(8, -9, -0.025, 0.025, 1.04, 0.94, -0.01, 0.36),
      renderWingPose(-13, 13, 0.045, 0.045, 0.95, 1.08, 0.03, 0.36),
    ];
  }

  if (kind === 'wing_dive') {
    return [
      renderWingPose(11, -11, -0.025, -0.025, 0.99, 1.01, -0.01, 0.34),
      renderWingPose(15, -15, -0.035, -0.035, 0.94, 1.05, 0.01, 0.34),
      renderWingPose(-14, 14, 0.035, 0.035, 1.07, 0.96, 0.02, 0.34),
    ];
  }

  if (kind === 'mage_cast') {
    return [
      renderWingPose(-6, 5, 0.015, -0.015, 1.0, 1.0, 0, 0.35),
      renderWingPose(12, -12, -0.035, -0.035, 0.97, 1.04, -0.02, 0.35),
      renderWingPose(-15, 15, 0.03, 0.03, 1.06, 0.96, 0.02, 0.35),
    ];
  }

  if (kind === 'shield_brace') {
    return [
      renderWingPose(5, -5, -0.01, -0.01, 1.0, 1.0, 0, 0.33),
      renderWingPose(-9, 9, 0.02, 0.02, 1.06, 0.94, 0.015, 0.33),
      renderWingPose(13, -13, -0.03, -0.03, 0.97, 1.04, -0.02, 0.33),
    ];
  }

  if (kind === 'swarm_buzz') {
    return [
      renderWingPose(16, -16, -0.04, -0.04, 0.99, 1.02, -0.01, 0.36),
      renderWingPose(-16, 16, 0.04, 0.04, 1.03, 0.97, 0.01, 0.36),
      renderWingPose(19, -19, -0.045, -0.045, 0.91, 1.11, 0.02, 0.36),
    ];
  }

  if (kind === 'barge_swell') {
    return [
      renderWingPose(-4, 4, 0.012, -0.012, 1.0, 1.0, 0, 0.28),
      trimmed,
      renderWingPose(6, -6, -0.018, -0.018, 1.03, 1.02, -0.01, 0.28),
    ];
  }

  if (kind === 'arachne_loom') {
    return [
      renderWingPose(-8, 7, 0.02, -0.02, 1.0, 1.0, 0, 0.33),
      renderWingPose(10, -10, -0.03, -0.03, 1.03, 0.96, -0.015, 0.33),
      renderWingPose(-13, 13, 0.035, 0.035, 1.05, 0.98, 0.015, 0.33),
    ];
  }

  if (kind === 'ignis_bellows') {
    return [
      renderWingPose(7, -7, -0.02, -0.02, 1.03, 0.98, 0, 0.33),
      renderWingPose(-10, 10, 0.02, 0.02, 1.06, 0.93, -0.015, 0.33),
      renderWingPose(-14, 14, 0.04, 0.04, 1.07, 1.03, 0.025, 0.33),
    ];
  }

  // 'maw_jaw': Charybdis pectoral fin sweep + articulated lower abyssal jaw chomp
  const renderMawPose = (
    finAngleDeg: number,
    jawDropFrac: number,
    jawScaleY: number
  ): HTMLCanvasElement => {
    const padX = Math.ceil(w * 0.16);
    const padY = Math.ceil(h * 0.18);
    const outW = w + padX * 2;
    const outH = h + padY * 2;
    const [out, ctx] = makeRectCanvas(outW, outH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const jawSplitY = Math.round(h * 0.56);
    const overlapY = Math.max(4, Math.round(h * 0.05));
    const finSplitL = Math.round(w * 0.28);
    const finSplitR = Math.round(w * 0.72);
    const overlapX = Math.max(3, Math.round(w * 0.04));

    // Pectoral fins behind jaw/head
    ctx.save();
    ctx.translate(padX + finSplitL, padY + h * 0.48);
    ctx.rotate((finAngleDeg * Math.PI) / 180);
    ctx.drawImage(trimmed, 0, 0, finSplitL + overlapX, h, -finSplitL, -h * 0.48, finSplitL + overlapX, h);
    ctx.restore();

    ctx.save();
    ctx.translate(padX + finSplitR, padY + h * 0.48);
    ctx.rotate((-finAngleDeg * Math.PI) / 180);
    ctx.drawImage(
      trimmed,
      finSplitR - overlapX,
      0,
      w - (finSplitR - overlapX),
      h,
      -overlapX,
      -h * 0.48,
      w - (finSplitR - overlapX),
      h
    );
    ctx.restore();

    // Articulated lower mandible / fangs
    const coreW = finSplitR - finSplitL + overlapX * 2;
    const coreX = Math.max(0, finSplitL - overlapX);
    const lowerY = Math.max(0, jawSplitY - overlapY);
    const lowerH = h - lowerY;
    ctx.save();
    ctx.translate(padX + w * 0.5, padY + jawSplitY + h * jawDropFrac);
    ctx.scale(1 + jawDropFrac * 0.45, jawScaleY);
    ctx.drawImage(
      trimmed,
      coreX,
      lowerY,
      coreW,
      lowerH,
      coreX - w * 0.5,
      lowerY - jawSplitY,
      coreW,
      lowerH
    );
    ctx.restore();

    // Upper dorsal skull + angler lantern lure
    ctx.save();
    ctx.translate(padX + w * 0.5, padY + h * 0.5 - h * jawDropFrac * 0.25);
    ctx.drawImage(
      trimmed,
      coreX,
      0,
      coreW,
      jawSplitY + overlapY,
      coreX - w * 0.5,
      -h * 0.5,
      coreW,
      jawSplitY + overlapY
    );
    ctx.restore();

    return tightCropCanvasRegion(out, 0, 0, outW, outH, 2)?.trimmed ?? trimmed;
  };

  return [
    renderMawPose(8, 0, 1.0),
    renderMawPose(-8, 0.035, 1.04),
    renderMawPose(-13, 0.085, 1.11),
  ];
}

function processChromaKeySprite(
  img: HTMLImageElement,
  spec: UnitSpriteManifestSpec,
  target: UnitSpriteAsset
): void {
  const result = chromaKeyToTrimmedCanvas(img, spec.maxDim);
  if (!result) return;
  const { trimmed, width: cropW, height: cropH } = result;

  const flashCanvas = bakeHitFlashCanvas(trimmed);
  if (!target.voidTouched) {
    target.voidTouched = bakeVoidTouchedCanvas(trimmed);
  }

  target.canvas = trimmed;
  target.hitFlash = flashCanvas;
  target.width = cropW;
  target.height = cropH;

  if (spec.articulatedKind) {
    const poseCanvases = bakeArticulatedCanvases(trimmed, spec.articulatedKind);
    const t2Poses =
      target.hasBespokeT2 && target.voidTouched
        ? bakeArticulatedCanvases(target.voidTouched, spec.articulatedKind)
        : null;
    target.frames = poseCanvases.map((poseCanvas, idx) => ({
      canvas: poseCanvas,
      hitFlash: bakeHitFlashCanvas(poseCanvas),
      voidTouched: t2Poses
        ? t2Poses[Math.min(idx, t2Poses.length - 1)]
        : target.hasBespokeT2
          ? undefined
          : bakeVoidTouchedCanvas(poseCanvas),
      width: poseCanvas.width,
      height: poseCanvas.height,
    }));
  }

  target.ready = true;
}

function syncRefFrameToAsset(
  target: UnitSpriteAsset,
  spec: UnitSpriteManifestSpec
): void {
  if (!target.frames || target.frames.length === 0) return;
  const refIdx = Math.max(
    0,
    Math.min(target.frames.length - 1, spec.sheetRefFrame ?? 1)
  );
  const refFrame = target.frames[refIdx];
  target.canvas = refFrame.canvas;
  target.hitFlash = refFrame.hitFlash;
  if (!target.hasBespokeT2 && refFrame.voidTouched) {
    target.voidTouched = refFrame.voidTouched;
  }
  target.width = refFrame.width;
  target.height = refFrame.height;
}

function applyBespokeT2PosesIfReady(
  target: UnitSpriteAsset,
  spec: UnitSpriteManifestSpec
): void {
  if (
    !target.hasBespokeT2 ||
    !target.voidTouched ||
    !spec.articulatedKind ||
    !target.frames ||
    target.frames.length === 0
  ) {
    return;
  }
  const t2Poses = bakeArticulatedCanvases(
    target.voidTouched,
    spec.articulatedKind
  );
  for (let i = 0; i < target.frames.length; i += 1) {
    target.frames[i].voidTouched = t2Poses[Math.min(i, t2Poses.length - 1)];
  }
}

function processChromaKeySheet(
  img: HTMLImageElement,
  spec: UnitSpriteManifestSpec,
  target: UnitSpriteAsset,
  overrideFrame0?: UnitSpriteFrame | null
): void {
  const frameCount = spec.sheetFrameCount ?? 3;
  const frames = sliceChromaKeyHorizontalSheet(
    img,
    frameCount,
    spec.maxDim,
    spec.sheetPreRotateDeg,
    !target.hasBespokeT2
  );
  if (!frames || frames.length === 0) return;

  if (overrideFrame0) {
    frames[0] = overrideFrame0;
  }

  target.frames = frames;
  applyBespokeT2PosesIfReady(target, spec);
  syncRefFrameToAsset(target, spec);
  target.ready = true;
}

/**
 * Pure summary of combat sprite animation coverage (excludes loot pickup crates)
 * for automated tests & audit verification.
 */
export function getCombatSpriteAnimationManifestSummary(): {
  totalCombatUnits: number;
  animatedUnits: number;
  handPaintedSheetUnits: Array<{ key: UnitSpriteKey; sheetSrc: string }>;
  articulatedOnlyUnits: UnitSpriteKey[];
  staticUnits: UnitSpriteKey[];
} {
  const keys = Object.keys(UNIT_SPRITE_MANIFEST) as UnitSpriteKey[];
  const combatKeys = keys.filter((k) => !k.startsWith('loot_'));
  const handPaintedSheetUnits: Array<{ key: UnitSpriteKey; sheetSrc: string }> =
    [];
  const articulatedOnlyUnits: UnitSpriteKey[] = [];
  const staticUnits: UnitSpriteKey[] = [];

  for (const key of combatKeys) {
    const spec = UNIT_SPRITE_MANIFEST[key];
    if (spec.sheetSrc) {
      handPaintedSheetUnits.push({ key, sheetSrc: spec.sheetSrc });
    } else if (spec.articulatedKind) {
      articulatedOnlyUnits.push(key);
    } else {
      staticUnits.push(key);
    }
  }

  return {
    totalCombatUnits: combatKeys.length,
    animatedUnits: handPaintedSheetUnits.length + articulatedOnlyUnits.length,
    handPaintedSheetUnits,
    articulatedOnlyUnits,
    staticUnits,
  };
}

function createUnitSprites(): Record<UnitSpriteKey, UnitSpriteAsset> {
  const units = {} as Record<UnitSpriteKey, UnitSpriteAsset>;
  const keys = Object.keys(UNIT_SPRITE_MANIFEST) as UnitSpriteKey[];

  for (const key of keys) {
    const spec = UNIT_SPRITE_MANIFEST[key];
    const [placeholder] = makeRectCanvas(2, 2);
    const [placeholderFlash] = makeRectCanvas(2, 2);
    const asset: UnitSpriteAsset = {
      canvas: placeholder,
      hitFlash: placeholderFlash,
      width: 2,
      height: 2,
      pivotX: spec.pivotX,
      pivotY: spec.pivotY,
      ready: false,
    };
    units[key] = asset;

    if (spec.sheetSrc) {
      let cleanSrcFrame0: UnitSpriteFrame | null = null;

      if (spec.sheetReplaceFrame0WithSrc && spec.src) {
        const cleanImg = new Image();
        cleanImg.decoding = 'async';
        cleanImg.onload = () => {
          try {
            const res = chromaKeyToTrimmedCanvas(cleanImg, spec.maxDim);
            if (!res) return;
            cleanSrcFrame0 = {
              canvas: res.trimmed,
              hitFlash: bakeHitFlashCanvas(res.trimmed),
              voidTouched: asset.hasBespokeT2
                ? undefined
                : bakeVoidTouchedCanvas(res.trimmed),
              width: res.width,
              height: res.height,
            };
            if (asset.frames && asset.frames.length > 0) {
              asset.frames[0] = cleanSrcFrame0;
              applyBespokeT2PosesIfReady(asset, spec);
              syncRefFrameToAsset(asset, spec);
            }
          } catch {
            // Keep sheet frame 0 if clean src decode fails
          }
        };
        cleanImg.src = spec.src;
      }

      const sheetImg = new Image();
      sheetImg.decoding = 'async';
      sheetImg.onload = () => {
        try {
          processChromaKeySheet(sheetImg, spec, asset, cleanSrcFrame0);
        } catch {
          // Fall back to single-frame src if sheet decode fails
          if (spec.src) {
            const fallbackImg = new Image();
            fallbackImg.decoding = 'async';
            fallbackImg.onload = () => {
              try {
                processChromaKeySprite(fallbackImg, spec, asset);
              } catch {
                // Keep procedural fallback
              }
            };
            fallbackImg.src = spec.src;
          }
        }
      };
      sheetImg.onerror = () => {
        if (spec.src) {
          const fallbackImg = new Image();
          fallbackImg.decoding = 'async';
          fallbackImg.onload = () => {
            try {
              processChromaKeySprite(fallbackImg, spec, asset);
            } catch {
              // Keep procedural fallback
            }
          };
          fallbackImg.src = spec.src;
        }
      };
      sheetImg.src = spec.sheetSrc;
    } else if (spec.src) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        try {
          processChromaKeySprite(img, spec, asset);
        } catch {
          // Keep procedural fallback if canvas pixel read is blocked
        }
      };
      img.src = spec.src;
    }

    if (spec.t2Src) {
      const t2Img = new Image();
      t2Img.decoding = 'async';
      t2Img.onload = () => {
        try {
          const res = chromaKeyToTrimmedCanvas(t2Img, spec.maxDim);
          if (res) {
            asset.voidTouched = res.trimmed;
            asset.hasBespokeT2 = true;
            applyBespokeT2PosesIfReady(asset, spec);
          }
        } catch {
          // Retain procedural Eclipse Obsidian fallback if blocked
        }
      };
      t2Img.src = spec.t2Src;
    }
  }

  return units;
}

function createBiomeBackgrounds(): Record<BiomeActConfig['id'], BiomeBackgroundAsset> {
  const backgrounds = {} as Record<BiomeActConfig['id'], BiomeBackgroundAsset>;
  const keys = Object.keys(BIOME_BACKGROUND_URLS) as Array<BiomeActConfig['id']>;

  for (const key of keys) {
    const img = new Image();
    img.decoding = 'async';
    const asset: BiomeBackgroundAsset = {
      image: img,
      ready: false,
    };
    backgrounds[key] = asset;
    img.onload = () => {
      if ((img.naturalWidth || img.width) > 0 && (img.naturalHeight || img.height) > 0) {
        asset.ready = true;
      }
    };
    img.src = BIOME_BACKGROUND_URLS[key];
  }

  return backgrounds;
}

function createEndlessDarkBackdrops(): Record<EndlessDarkBackdropKey, BiomeBackgroundAsset> {
  const backdrops = {} as Record<EndlessDarkBackdropKey, BiomeBackgroundAsset>;
  const keys = Object.keys(ENDLESS_DARK_BACKDROP_URLS) as EndlessDarkBackdropKey[];

  for (const key of keys) {
    const img = new Image();
    img.decoding = 'async';
    const asset: BiomeBackgroundAsset = {
      image: img,
      ready: false,
    };
    backdrops[key] = asset;
    img.onload = () => {
      if ((img.naturalWidth || img.width) > 0 && (img.naturalHeight || img.height) > 0) {
        asset.ready = true;
      }
    };
    img.src = ENDLESS_DARK_BACKDROP_URLS[key];
  }

  return backdrops;
}

/** Supersampling factor for pre-baked player projectile stamps (2× HiDPI crispness on Retina displays). */
export const PLAYER_STAMP_SCALE = 2;

const INK_OUTLINE = '#16121A';

function tracePlayerShapePath(
  ctx: CanvasRenderingContext2D,
  type: ProjectileArchetype,
  overcharged: boolean
): void {
  const s = overcharged ? 1.16 : 1.0;
  if (type === 'rivet') {
    // Armor-piercing rail-spike with chamfered steel warhead & swept cruciform rivet flange
    ctx.beginPath();
    ctx.moveTo(13.2 * s, 0);
    ctx.lineTo(5.4 * s, -3.5 * s);
    ctx.lineTo(-4.8 * s, -2.7 * s);
    ctx.lineTo(-9.4 * s, -5.4 * s);
    ctx.lineTo(-8.2 * s, -2.1 * s);
    ctx.lineTo(-10.2 * s, 0);
    ctx.lineTo(-8.2 * s, 2.1 * s);
    ctx.lineTo(-9.4 * s, 5.4 * s);
    ctx.lineTo(-4.8 * s, 2.7 * s);
    ctx.lineTo(5.4 * s, 3.5 * s);
    ctx.closePath();
  } else if (type === 'flak') {
    // Heavy stubby cast-iron anti-aircraft proximity shell with recessed brass driving collar
    ctx.beginPath();
    ctx.moveTo(11.4 * s, 0);
    ctx.quadraticCurveTo(7.4 * s, -5.8 * s, 1.4 * s, -5.7 * s);
    ctx.lineTo(-6.8 * s, -5.2 * s);
    ctx.lineTo(-8.8 * s, -3.6 * s);
    ctx.lineTo(-8.8 * s, 3.6 * s);
    ctx.lineTo(-6.8 * s, 5.2 * s);
    ctx.lineTo(1.4 * s, 5.7 * s);
    ctx.quadraticCurveTo(7.4 * s, 5.8 * s, 11.4 * s, 0);
    ctx.closePath();
  } else if (type === 'flare') {
    // Sleek finned magnesium phosphor signal-rocket with tapered cone & swept copper tail fins
    ctx.beginPath();
    ctx.moveTo(12.8 * s, 0);
    ctx.quadraticCurveTo(7.2 * s, -3.9 * s, -1.5 * s, -3.4 * s);
    ctx.lineTo(-9.6 * s, -6.8 * s);
    ctx.lineTo(-6.6 * s, -2.0 * s);
    ctx.lineTo(-8.8 * s, 0);
    ctx.lineTo(-6.6 * s, 2.0 * s);
    ctx.lineTo(-9.6 * s, 6.8 * s);
    ctx.lineTo(-1.5 * s, 3.4 * s);
    ctx.quadraticCurveTo(7.2 * s, 3.9 * s, 12.8 * s, 0);
    ctx.closePath();
  } else if (type === 'arc') {
    // High-voltage Tesla plasma spearhead with twin ionized prongs (paired with live forked lightning)
    ctx.beginPath();
    ctx.moveTo(12.2 * s, 0);
    ctx.lineTo(2.4 * s, -4.6 * s);
    ctx.lineTo(-2.8 * s, -2.0 * s);
    ctx.lineTo(-6.8 * s, 0);
    ctx.lineTo(-2.8 * s, 2.0 * s);
    ctx.lineTo(2.4 * s, 4.6 * s);
    ctx.closePath();
  } else if (type === 'napalm') {
    // Pressurized glass-and-brass alchemical incendiary fuel drum
    const hw = 9.2 * s;
    const hh = 5.9 * s;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, hw * 2, hh * 2, 3.4 * s);
  } else if (type === 'glaive') {
    // 3-blade swept scimitar brass-and-ivory boomerang rotor
    const r = 12.6 * s;
    ctx.beginPath();
    for (let k = 0; k < 3; k += 1) {
      const a0 = (k / 3) * Math.PI * 2;
      const aTip = a0 + 0.34;
      const aBack = a0 + 0.96;
      const aNext = ((k + 1) / 3) * Math.PI * 2;
      const ix = Math.cos(a0) * (r * 0.34);
      const iy = Math.sin(a0) * (r * 0.34);
      const tx = Math.cos(aTip) * r;
      const ty = Math.sin(aTip) * r;
      const cx1 = Math.cos(a0 + 0.04) * (r * 1.02);
      const cy1 = Math.sin(a0 + 0.04) * (r * 1.02);
      const cx2 = Math.cos(aBack) * (r * 0.56);
      const cy2 = Math.sin(aBack) * (r * 0.56);
      const nx = Math.cos(aNext) * (r * 0.34);
      const ny = Math.sin(aNext) * (r * 0.34);
      if (k === 0) ctx.moveTo(ix, iy);
      ctx.quadraticCurveTo(cx1, cy1, tx, ty);
      ctx.quadraticCurveTo(cx2, cy2, nx, ny);
    }
    ctx.closePath();
  } else if (type === 'mine') {
    // Spherical riveted naval sky-mine core
    ctx.beginPath();
    ctx.arc(0, 0, 8.2 * s, 0, Math.PI * 2);
  } else if (type === 'vortex') {
    // Gyroscopic Faraday magnetic dynamo orb
    ctx.beginPath();
    ctx.arc(0, 0, 9.0 * s, 0, Math.PI * 2);
  } else if (type === 'mortar') {
    // Craggy 9-sided volcanic basalt & riveted iron crucible shell
    const r = 9.6 * s;
    const offsets = [1.05, 0.89, 1.07, 0.92, 1.06, 0.88, 1.05, 0.93, 1.03];
    ctx.beginPath();
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2;
      const rad = r * offsets[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
  } else if (type === 'soul_lance') {
    // Gothic cathedral crimson-ivory crystal javelin with twin swept bone-barbs & reliquary collar
    ctx.beginPath();
    ctx.moveTo(14.8 * s, 0);
    ctx.lineTo(3.0 * s, -3.5 * s);
    ctx.lineTo(-4.4 * s, -6.6 * s);
    ctx.lineTo(-2.4 * s, -2.2 * s);
    ctx.lineTo(-11.8 * s, 0);
    ctx.lineTo(-2.4 * s, 2.2 * s);
    ctx.lineTo(-4.4 * s, 6.6 * s);
    ctx.lineTo(3.0 * s, 3.5 * s);
    ctx.closePath();
  } else if (type === 'hoarfrost') {
    // Sleek faceted crystalline icicle dart with twin swept cryogenic stabilizer fins
    ctx.beginPath();
    ctx.moveTo(13.2 * s, 0);
    ctx.lineTo(3.2 * s, -3.0 * s);
    ctx.lineTo(-4.0 * s, -2.2 * s);
    ctx.lineTo(-8.8 * s, -5.2 * s);
    ctx.lineTo(-6.2 * s, -1.3 * s);
    ctx.lineTo(-10.2 * s, 0);
    ctx.lineTo(-6.2 * s, 1.3 * s);
    ctx.lineTo(-8.8 * s, 5.2 * s);
    ctx.lineTo(-4.0 * s, 2.2 * s);
    ctx.lineTo(3.2 * s, 3.0 * s);
    ctx.closePath();
  } else if (type === 'cryo_spire') {
    // Hexagonal crystalline frost condenser pylon with pointed cardinal spires
    const r = 9.8 * s;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (type === 'glacial_pincer') {
    // Swept translucent curved ice-scythe crescent blade
    ctx.beginPath();
    ctx.moveTo(12.2 * s, -1.5 * s);
    ctx.quadraticCurveTo(4.5 * s, -7.8 * s, -8.5 * s, -5.6 * s);
    ctx.quadraticCurveTo(-3.2 * s, -1.6 * s, -5.8 * s, 3.2 * s);
    ctx.quadraticCurveTo(3.8 * s, 1.6 * s, 12.2 * s, -1.5 * s);
    ctx.closePath();
  } else if (type === 'vitriol') {
    // Pressurized glass vitriol ampoule with tapered brass injector tip & cork cap
    ctx.beginPath();
    ctx.moveTo(11.6 * s, 0);
    ctx.lineTo(6.5 * s, -2.0 * s);
    ctx.quadraticCurveTo(3.4 * s, -5.2 * s, -2.4 * s, -4.8 * s);
    ctx.lineTo(-7.2 * s, -3.4 * s);
    ctx.lineTo(-9.2 * s, -4.2 * s);
    ctx.lineTo(-9.2 * s, 4.2 * s);
    ctx.lineTo(-7.2 * s, 3.4 * s);
    ctx.lineTo(-2.4 * s, 4.8 * s);
    ctx.quadraticCurveTo(3.4 * s, 5.2 * s, 6.5 * s, 2.0 * s);
    ctx.closePath();
  } else if (type === 'caustic_bellows') {
    // Pressurized caustic nozzle-core (surrounded by live billowing vapor cloud in renderer)
    ctx.beginPath();
    ctx.arc(0, 0, 7.4 * s, 0, Math.PI * 2);
  } else if (type === 'blight_wasp') {
    // Articulated clockwork hornet thorax, needle stinger & glowing vitriol abdomen
    ctx.beginPath();
    ctx.moveTo(10.5 * s, 0);
    ctx.lineTo(4.2 * s, -3.0 * s);
    ctx.lineTo(-1.0 * s, -2.4 * s);
    ctx.quadraticCurveTo(-5.8 * s, -4.2 * s, -9.8 * s, 0);
    ctx.quadraticCurveTo(-5.8 * s, 4.2 * s, -1.0 * s, 2.4 * s);
    ctx.lineTo(4.2 * s, 3.0 * s);
    ctx.closePath();
  } else if (type === 'bolas') {
    // Compact brass counterweight orb (live renderer draws full rotating twin-weight wire)
    ctx.beginPath();
    ctx.arc(0, 0, 5.6 * s, 0, Math.PI * 2);
  } else if (type === 'beam') {
    // Luminous Fresnel carbon-arc lens diamond
    ctx.beginPath();
    ctx.moveTo(12 * s, 0);
    ctx.lineTo(0, -4.8 * s);
    ctx.lineTo(-12 * s, 0);
    ctx.lineTo(0, 4.8 * s);
    ctx.closePath();
  } else if (type === 'orbital') {
    // 8-tooth clockwork brass escort flywheel gear
    const outer = 9.2 * s;
    const inner = 6.6 * s;
    const teeth = 8;
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i += 1) {
      const a = (i / (teeth * 2)) * Math.PI * 2;
      const rad = i % 2 === 0 ? outer : inner;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
  } else if (type === 'siren') {
    // Finned Stuka-style whistling brass dive-bomb with Jericho-horn tail collar
    ctx.beginPath();
    ctx.moveTo(11.6 * s, 0);
    ctx.quadraticCurveTo(6.2 * s, -5.2 * s, -4.2 * s, -4.5 * s);
    ctx.lineTo(-10.2 * s, -6.8 * s);
    ctx.lineTo(-7.6 * s, 0);
    ctx.lineTo(-10.2 * s, 6.8 * s);
    ctx.lineTo(-4.2 * s, 4.5 * s);
    ctx.quadraticCurveTo(6.2 * s, 5.2 * s, 11.6 * s, 0);
    ctx.closePath();
  } else if (type === 'chaff') {
    // Swept aerodynamic propwash crescent vane
    ctx.beginPath();
    ctx.arc(0, 0, 11.2 * s, -0.98, 0.98);
    ctx.arc(-4.6 * s, 0, 8.6 * s, 0.86, -0.86, true);
    ctx.closePath();
  } else if (type === 'ball_lightning') {
    // High-voltage storm orb with subtle plasma corona
    ctx.beginPath();
    ctx.arc(0, 0, 10.4 * s, 0, Math.PI * 2);
    ctx.closePath();
  } else {
    // Sawtooth Disc: 10 aggressive forward-raked hooked ripper buzzsaw teeth
    const outer = 11.6 * s;
    const inner = 7.4 * s;
    const teeth = 10;
    ctx.beginPath();
    for (let i = 0; i < teeth; i += 1) {
      const base = (i / teeth) * Math.PI * 2;
      const tipA = base + 0.14;
      const gulletA = base + (Math.PI * 2) / teeth;
      const gx = Math.cos(base) * inner;
      const gy = Math.sin(base) * inner;
      const tx = Math.cos(tipA) * outer;
      const ty = Math.sin(tipA) * outer;
      const nx = Math.cos(gulletA) * inner;
      const ny = Math.sin(gulletA) * inner;
      if (i === 0) ctx.moveTo(gx, gy);
      ctx.lineTo(tx, ty);
      ctx.quadraticCurveTo(
        Math.cos(tipA + 0.25) * (inner * 1.05),
        Math.sin(tipA + 0.25) * (inner * 1.05),
        nx,
        ny
      );
    }
    ctx.closePath();
  }
}

function bakePlayerStamp(
  type: ProjectileArchetype,
  overcharged: boolean,
  outlined: boolean
): HTMLCanvasElement {
  const logicalSize = overcharged ? 62 : 52;
  const [c, ctx] = makeCanvas(logicalSize * PLAYER_STAMP_SCALE);
  ctx.scale(PLAYER_STAMP_SCALE, PLAYER_STAMP_SCALE);
  const cx = logicalSize / 2;
  const cy = logicalSize / 2;
  const s = overcharged ? 1.16 : 1.0;

  // Tight, sculpted outer atmospheric aura (never washes out the dark-ink silhouette!)
  const auraR = logicalSize * 0.44;
  const glow = ctx.createRadialGradient(cx, cy, 2.5, cx, cy, auraR);
  if (overcharged) {
    glow.addColorStop(0, 'rgba(52, 211, 153, 0.72)');
    glow.addColorStop(0.5, 'rgba(245, 176, 65, 0.34)');
    glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
  } else if (type === 'arc' || type === 'ball_lightning') {
    glow.addColorStop(0, 'rgba(125, 211, 252, 0.92)');
    glow.addColorStop(0.48, 'rgba(56, 189, 248, 0.44)');
    glow.addColorStop(1, 'rgba(14, 165, 233, 0)');
  } else if (type === 'flare') {
    glow.addColorStop(0, 'rgba(255, 251, 235, 0.92)');
    glow.addColorStop(0.42, 'rgba(251, 146, 60, 0.44)');
    glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
  } else if (type === 'napalm') {
    glow.addColorStop(0, 'rgba(249, 115, 22, 0.76)');
    glow.addColorStop(0.52, 'rgba(185, 28, 28, 0.32)');
    glow.addColorStop(1, 'rgba(153, 27, 27, 0)');
  } else if (type === 'sawtooth') {
    glow.addColorStop(0, 'rgba(226, 232, 240, 0.65)');
    glow.addColorStop(0.5, 'rgba(212, 160, 72, 0.3)');
    glow.addColorStop(1, 'rgba(212, 160, 72, 0)');
  } else if (type === 'glaive') {
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.76)');
    glow.addColorStop(0.5, 'rgba(212, 160, 72, 0.32)');
    glow.addColorStop(1, 'rgba(180, 83, 9, 0)');
  } else if (type === 'mine') {
    glow.addColorStop(0, 'rgba(245, 158, 11, 0.62)');
    glow.addColorStop(0.55, 'rgba(180, 83, 9, 0.24)');
    glow.addColorStop(1, 'rgba(120, 53, 15, 0)');
  } else if (type === 'vortex') {
    glow.addColorStop(0, 'rgba(125, 211, 252, 0.85)');
    glow.addColorStop(0.5, 'rgba(14, 165, 233, 0.38)');
    glow.addColorStop(1, 'rgba(2, 132, 199, 0)');
  } else if (type === 'mortar') {
    glow.addColorStop(0, 'rgba(253, 186, 116, 0.88)');
    glow.addColorStop(0.48, 'rgba(234, 88, 12, 0.42)');
    glow.addColorStop(1, 'rgba(154, 52, 18, 0)');
  } else if (type === 'soul_lance') {
    glow.addColorStop(0, 'rgba(255, 228, 230, 0.9)');
    glow.addColorStop(0.48, 'rgba(244, 63, 94, 0.44)');
    glow.addColorStop(1, 'rgba(159, 18, 57, 0)');
  } else if (type === 'hoarfrost' || type === 'cryo_spire' || type === 'glacial_pincer') {
    glow.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
    glow.addColorStop(0.45, 'rgba(56, 189, 248, 0.48)');
    glow.addColorStop(1, 'rgba(14, 165, 233, 0)');
  } else if (type === 'vitriol' || type === 'caustic_bellows' || type === 'blight_wasp') {
    glow.addColorStop(0, 'rgba(217, 249, 157, 0.9)');
    glow.addColorStop(0.46, 'rgba(132, 204, 22, 0.45)');
    glow.addColorStop(1, 'rgba(22, 163, 74, 0)');
  } else if (type === 'flak') {
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.7)');
    glow.addColorStop(0.52, 'rgba(180, 83, 9, 0.28)');
    glow.addColorStop(1, 'rgba(120, 53, 15, 0)');
  } else {
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.78)');
    glow.addColorStop(0.5, 'rgba(217, 119, 6, 0.3)');
    glow.addColorStop(1, 'rgba(180, 83, 9, 0)');
  }

  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (type === 'rivet') {
    // 1. RIVET BOLT — Heavy machined brass armor-piercing rail-spike with chamfered steel warhead
    const bodyGrad = ctx.createLinearGradient(0, -4.6 * s, 0, 4.6 * s);
    bodyGrad.addColorStop(0, overcharged ? '#A7F3D0' : '#FEF3C7');
    bodyGrad.addColorStop(0.32, overcharged ? '#34D399' : '#F5B041');
    bodyGrad.addColorStop(0.7, overcharged ? '#059669' : '#B45309');
    bodyGrad.addColorStop(1, overcharged ? '#064E3B' : '#652A08');
    ctx.fillStyle = bodyGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();

    // Recessed crimson lacquer pressure groove & turned brass collar ring
    ctx.fillStyle = overcharged ? '#047857' : '#991B1B';
    ctx.fillRect(-5.6 * s, -2.5 * s, 2.3 * s, 5.0 * s);
    ctx.fillStyle = '#78350F';
    ctx.fillRect(-7.6 * s, -3.1 * s, 1.5 * s, 6.2 * s);

    // Chamfered forged-steel warhead tip (split top-lit / shaded bevel)
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(13.2 * s, 0);
    ctx.lineTo(5.0 * s, -3.2 * s);
    ctx.lineTo(6.4 * s, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.moveTo(13.2 * s, 0);
    ctx.lineTo(6.4 * s, 0);
    ctx.lineTo(5.0 * s, 3.2 * s);
    ctx.closePath();
    ctx.fill();

    // Two micro brass rivets + crisp upper gouache specular ridge
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(-1.8 * s, -1.3 * s, 0.75 * s, 0, Math.PI * 2);
    ctx.arc(1.8 * s, -1.3 * s, 0.75 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 251, 235, 0.9)';
    ctx.lineWidth = 1.0 * s;
    ctx.beginPath();
    ctx.moveTo(-4.0 * s, -1.8 * s);
    ctx.lineTo(5.2 * s, -2.1 * s);
    ctx.stroke();

    // Crisp 1930s dark-ink silhouette outline
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 1.55 * s;
    ctx.stroke();
  } else if (type === 'flak') {
    // 2. FLAK CANISTER — Heavy riveted cast-iron airburst shell with brass driving band & vermilion nose ring
    const shellGrad = ctx.createLinearGradient(0, -5.8 * s, 0, 5.8 * s);
    shellGrad.addColorStop(0, overcharged ? '#6EE7B7' : '#94A3B8');
    shellGrad.addColorStop(0.28, overcharged ? '#10B981' : '#475569');
    shellGrad.addColorStop(0.72, overcharged ? '#065F46' : '#1E293B');
    shellGrad.addColorStop(1, '#090D16');
    ctx.fillStyle = shellGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();

    // Double-grooved antique-brass driving band with specular bevel & micro-rivets
    const bandGrad = ctx.createLinearGradient(0, -5.5 * s, 0, 5.5 * s);
    bandGrad.addColorStop(0, '#FEF3C7');
    bandGrad.addColorStop(0.35, '#F5B041');
    bandGrad.addColorStop(0.78, '#B45309');
    bandGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = bandGrad;
    ctx.fillRect(-4.2 * s, -5.3 * s, 4.4 * s, 10.6 * s);
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 0.8 * s;
    ctx.beginPath();
    ctx.moveTo(-4.2 * s, -5.3 * s);
    ctx.lineTo(-4.2 * s, 5.3 * s);
    ctx.moveTo(0.2 * s, -5.3 * s);
    ctx.lineTo(0.2 * s, 5.3 * s);
    ctx.stroke();
    ctx.fillStyle = '#FFFBEB';
    for (const ry of [-3.1, 0, 3.1]) {
      ctx.beginPath();
      ctx.arc(-2.0 * s, ry * s, 0.72 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stenciled crimson-vermilion airburst proximity stripe near ogive nose
    const redGrad = ctx.createLinearGradient(0, -4.8 * s, 0, 4.8 * s);
    redGrad.addColorStop(0, '#FCA5A5');
    redGrad.addColorStop(0.35, '#EF4444');
    redGrad.addColorStop(1, '#7F1D1D');
    ctx.fillStyle = redGrad;
    ctx.beginPath();
    ctx.moveTo(7.4 * s, -3.4 * s);
    ctx.lineTo(3.6 * s, -5.1 * s);
    ctx.lineTo(3.6 * s, 5.1 * s);
    ctx.lineTo(7.4 * s, 3.4 * s);
    ctx.closePath();
    ctx.fill();

    // Steel nose cap highlight & top specular sheen
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(11.2 * s, 0);
    ctx.quadraticCurveTo(9.0 * s, -2.5 * s, 7.2 * s, -3.2 * s);
    ctx.lineTo(7.2 * s, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.65)';
    ctx.lineWidth = 1.1 * s;
    ctx.beginPath();
    ctx.moveTo(-6.2 * s, -3.5 * s);
    ctx.lineTo(5.8 * s, -3.2 * s);
    ctx.stroke();

    // Bold dark-ink shell contour
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 1.65 * s;
    ctx.stroke();

    // Rear timed brass fuse nozzle & glowing white-gold spark bead
    ctx.fillStyle = '#D4A048';
    ctx.fillRect(-9.8 * s, -2.1 * s, 1.5 * s, 4.2 * s);
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(-10.1 * s, 0, 2.7 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-10.0 * s, 0, 1.7 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-9.9 * s, 0, 0.9 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'flare') {
    // 3. INCENDIARY FLARE — Sleek brass-and-copper phosphor rocket with incandescent magnesium nose
    const flareGrad = ctx.createLinearGradient(-8 * s, -4 * s, 12.8 * s, 4 * s);
    flareGrad.addColorStop(0, '#7C2D12');
    flareGrad.addColorStop(0.35, overcharged ? '#10B981' : '#EA580C');
    flareGrad.addColorStop(0.68, overcharged ? '#6EE7B7' : '#FBBF24');
    flareGrad.addColorStop(0.88, '#FEF9C3');
    flareGrad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = flareGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();

    // Swept tarnished-copper stabilizer tail fins with highlight edge
    const finGrad = ctx.createLinearGradient(-9.5 * s, -6.5 * s, -2 * s, 0);
    finGrad.addColorStop(0, '#431407');
    finGrad.addColorStop(0.55, '#9A3412');
    finGrad.addColorStop(1, '#D4A048');
    ctx.fillStyle = finGrad;
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-1.4 * s, sgn * 3.1 * s);
      ctx.lineTo(-9.3 * s, sgn * 6.5 * s);
      ctx.lineTo(-6.5 * s, sgn * 1.9 * s);
      ctx.closePath();
      ctx.fill();
    }

    // Brass phosphor collar with twin glowing vent ports
    ctx.fillStyle = '#D4A048';
    ctx.fillRect(-1.8 * s, -3.2 * s, 2.8 * s, 6.4 * s);
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-0.4 * s, -1.4 * s, 0.75 * s, 0, Math.PI * 2);
    ctx.arc(-0.4 * s, 1.4 * s, 0.75 * s, 0, Math.PI * 2);
    ctx.fill();

    // Bold dark-ink outline
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 1.45 * s;
    ctx.stroke();

    // Exposed blinding white-hot magnesium head
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.ellipse(5.8 * s, 0, 5.2 * s, 2.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(6.5 * s, 0, 3.8 * s, 1.45 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'arc') {
    // 4. ARC SPARK — Ionized Tesla plasma spearhead with copper-brass electrode collar
    const arcGrad = ctx.createLinearGradient(-6 * s, 0, 12.2 * s, 0);
    arcGrad.addColorStop(0, overcharged ? '#059669' : '#0284C7');
    arcGrad.addColorStop(0.55, overcharged ? '#6EE7B7' : '#38BDF8');
    arcGrad.addColorStop(1, '#F0F9FF');
    ctx.fillStyle = arcGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = overcharged ? '#064E3B' : '#0C4A6E';
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();

    // Twin forward ionized plasma fork prongs
    ctx.strokeStyle = overcharged ? '#A7F3D0' : '#BAE6FD';
    ctx.lineWidth = 1.45 * s;
    ctx.beginPath();
    ctx.moveTo(2.0 * s, -2.8 * s);
    ctx.lineTo(7.4 * s, -5.8 * s);
    ctx.moveTo(2.0 * s, 2.8 * s);
    ctx.lineTo(7.4 * s, 5.8 * s);
    ctx.stroke();

    // Blazing white plasma filament core
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(3.2 * s, 0, 6.2 * s, 1.75 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'napalm') {
    // 5. NAPALM CANISTER — Pressurized glass-and-brass alchemical fuel drum with sloshing molten jelly
    const hw = 9.2 * s;
    const hh = 5.9 * s;
    const drumGrad = ctx.createLinearGradient(0, -hh, 0, hh);
    drumGrad.addColorStop(0, overcharged ? '#10B981' : '#DC2626');
    drumGrad.addColorStop(0.5, overcharged ? '#065F46' : '#7F1D1D');
    drumGrad.addColorStop(1, '#2D0A0A');
    ctx.fillStyle = drumGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();

    // Translucent glass fuel chamber filled with glowing molten amber napalm
    const fuelGrad = ctx.createLinearGradient(-4 * s, -hh + 1.2 * s, 4 * s, hh - 1.2 * s);
    fuelGrad.addColorStop(0, '#FEF08A');
    fuelGrad.addColorStop(0.42, '#FB923C');
    fuelGrad.addColorStop(0.82, '#EA580C');
    fuelGrad.addColorStop(1, '#991B1B');
    ctx.fillStyle = fuelGrad;
    ctx.beginPath();
    ctx.roundRect(-5.0 * s, -hh + 1.3 * s, 10.0 * s, (hh - 1.3 * s) * 2, 2.0 * s);
    ctx.fill();

    // Internal sloshing bubble & crisp curved glass reflection
    ctx.fillStyle = 'rgba(255, 251, 235, 0.85)';
    ctx.beginPath();
    ctx.roundRect(-4.1 * s, -hh + 1.9 * s, 8.2 * s, 1.5 * s, 0.8 * s);
    ctx.fill();
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(1.8 * s, 0.8 * s, 1.15 * s, 0, Math.PI * 2);
    ctx.fill();

    // Heavy riveted antique-brass end-caps + central iron cage strap
    const capGrad = ctx.createLinearGradient(0, -hh, 0, hh);
    capGrad.addColorStop(0, '#FEF3C7');
    capGrad.addColorStop(0.35, '#D4A048');
    capGrad.addColorStop(0.8, '#92400E');
    capGrad.addColorStop(1, '#451A03');
    ctx.fillStyle = capGrad;
    ctx.fillRect(-hw + 0.5 * s, -hh, 3.1 * s, hh * 2);
    ctx.fillRect(hw - 3.6 * s, -hh, 3.1 * s, hh * 2);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-0.85 * s, -hh, 1.7 * s, hh * 2);
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 0.85 * s;
    ctx.beginPath();
    ctx.moveTo(-hw + 3.6 * s, -hh);
    ctx.lineTo(-hw + 3.6 * s, hh);
    ctx.moveTo(hw - 3.6 * s, -hh);
    ctx.lineTo(hw - 3.6 * s, hh);
    ctx.stroke();

    // End-cap brass rivets
    ctx.fillStyle = '#FFFBEB';
    for (const rx of [-hw + 2.0, hw - 2.0]) {
      ctx.beginPath();
      ctx.arc(rx * s, -3.2 * s, 0.65 * s, 0, Math.PI * 2);
      ctx.arc(rx * s, 3.2 * s, 0.65 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bold dark-ink drum silhouette
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();

    // Roaring ignited oil-wick flame at nose nozzle
    ctx.fillStyle = '#EA580C';
    ctx.beginPath();
    ctx.moveTo(hw - 0.2 * s, -2.5 * s);
    ctx.quadraticCurveTo(hw + 4.8 * s, -2.2 * s, hw + 5.6 * s, 0);
    ctx.quadraticCurveTo(hw + 4.8 * s, 2.2 * s, hw - 0.2 * s, 2.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.ellipse(hw + 2.0 * s, 0, 2.4 * s, 1.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(hw + 1.5 * s, 0, 0.9 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'glaive') {
    // 6. GYRO-GLAIVE — 3-blade swept scimitar brass-and-ivory aerofoil boomerang rotor
    const glaiveGrad = ctx.createRadialGradient(-2 * s, -2 * s, 2 * s, 0, 0, 12.6 * s);
    glaiveGrad.addColorStop(0, '#78350F');
    glaiveGrad.addColorStop(0.38, overcharged ? '#10B981' : '#D4A048');
    glaiveGrad.addColorStop(0.75, overcharged ? '#A7F3D0' : '#FDE68A');
    glaiveGrad.addColorStop(1, '#FFFBEB');
    ctx.fillStyle = glaiveGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();

    // Incised crimson aviation trim + honed silver leading edge along each blade
    const r = 12.6 * s;
    for (let k = 0; k < 3; k += 1) {
      const a0 = (k / 3) * Math.PI * 2;
      const aTip = a0 + 0.34;
      // Razor ivory-silver cutting edge
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.45 * s;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * (r * 0.36), Math.sin(a0) * (r * 0.36));
      ctx.quadraticCurveTo(
        Math.cos(a0 + 0.05) * (r * 0.96),
        Math.sin(a0 + 0.05) * (r * 0.96),
        Math.cos(aTip) * (r * 0.96),
        Math.sin(aTip) * (r * 0.96)
      );
      ctx.stroke();

      // Crimson lacquer racing stripe along inner blade spine
      ctx.strokeStyle = overcharged ? '#047857' : '#B91C1C';
      ctx.lineWidth = 1.15 * s;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0 + 0.28) * (r * 0.42), Math.sin(a0 + 0.28) * (r * 0.42));
      ctx.lineTo(Math.cos(aTip + 0.02) * (r * 0.78), Math.sin(aTip + 0.02) * (r * 0.78));
      ctx.stroke();
    }

    // Crisp dark-ink rotor contour
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 1.5 * s;
    ctx.stroke();

    // Recessed slate-steel horological gyro hub with brass bezel & ruby-gold pivot
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(0, 0, 4.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F5B041';
    ctx.lineWidth = 1.55 * s;
    ctx.stroke();
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 0.75 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 4.9 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = overcharged ? '#6EE7B7' : '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 0, 1.8 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'mine') {
    // 7. CLOCKWORK SKY-MINE — Iconic riveted naval iron sphere with 6 brass Hertz-horn spikes
    const r = 8.2 * s;
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2;
      const perp = a + Math.PI / 2;
      const tipX = Math.cos(a) * (r + 4.8 * s);
      const tipY = Math.sin(a) * (r + 4.8 * s);
      const b1x = Math.cos(a) * (r - 1.0 * s) + Math.cos(perp) * 2.4 * s;
      const b1y = Math.sin(a) * (r - 1.0 * s) + Math.sin(perp) * 2.4 * s;
      const b2x = Math.cos(a) * (r - 1.0 * s) - Math.cos(perp) * 2.4 * s;
      const b2y = Math.sin(a) * (r - 1.0 * s) - Math.sin(perp) * 2.4 * s;

      // Brass contact horn with ink outline & lead-ivory detonator cap
      ctx.fillStyle = '#D4A048';
      ctx.beginPath();
      ctx.moveTo(b1x, b1y);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(b2x, b2y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK_OUTLINE;
      ctx.lineWidth = 1.2 * s;
      ctx.stroke();

      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (r + 4.1 * s), Math.sin(a) * (r + 4.1 * s), 1.1 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Directional gouache-shaded cast-iron naval sphere
    const mineGrad = ctx.createRadialGradient(-2.8 * s, -2.8 * s, 1.0 * s, 0, 0, r);
    mineGrad.addColorStop(0, overcharged ? '#6EE7B7' : '#94A3B8');
    mineGrad.addColorStop(0.45, overcharged ? '#059669' : '#475569');
    mineGrad.addColorStop(0.82, overcharged ? '#064E3B' : '#1E293B');
    mineGrad.addColorStop(1, '#090D16');
    ctx.fillStyle = mineGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();

    // Equatorial brass weld seam + 4 hull rivets
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 1.65 * s;
    ctx.beginPath();
    ctx.moveTo(-r + 1.2 * s, 0);
    ctx.lineTo(r - 1.2 * s, 0);
    ctx.stroke();
    ctx.fillStyle = '#FEF3C7';
    for (const [rx, ry] of [
      [-4.8, -2.5],
      [4.8, -2.5],
      [-4.8, 2.5],
      [4.8, 2.5],
    ]) {
      ctx.beginPath();
      ctx.arc(rx * s, ry * s, 0.72 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer riveted brass collar + dark ink silhouette
    ctx.strokeStyle = '#F5B041';
    ctx.lineWidth = 1.3 * s;
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.9 * s, 0, Math.PI * 2);
    ctx.stroke();
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 1.65 * s;
    ctx.stroke();

    // Recessed armored detonator porthole housing (live pulsing lamp painted in renderer)
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 0, 3.8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 1.15 * s;
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'vortex') {
    // 8. MAGNETO-SNARE — 3D-layered copper-brass Faraday gimbal orb around azure singularity core
    const r = 9.0 * s;

    // Back half of Faraday gimbal ring 1 (behind the core for true 3D depth)
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.1, r * 0.46, 0.62, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.1, r * 0.46, 0.62, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Deep sapphire electromagnetic singularity sphere
    const coreGrad = ctx.createRadialGradient(-1.6 * s, -1.6 * s, 1.0 * s, 0, 0, r * 0.78);
    coreGrad.addColorStop(0, '#FFFFFF');
    coreGrad.addColorStop(0.32, overcharged ? '#6EE7B7' : '#7DD3FC');
    coreGrad.addColorStop(0.68, overcharged ? '#059669' : '#0284C7');
    coreGrad.addColorStop(1, '#082F49');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 1.35 * s;
    ctx.stroke();

    // Front gleaming copper-brass orthogonal Faraday gimbal rings with ink separation
    for (const [rot, col, arcStart, arcEnd] of [
      [0.62, '#F5B041', 0, Math.PI],
      [-0.62, '#FDE68A', 0, Math.PI * 2],
    ] as const) {
      ctx.strokeStyle = INK_OUTLINE;
      ctx.lineWidth = 3.1 * s;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.1, r * 0.46, rot, arcStart, arcEnd);
      ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.75 * s;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.1, r * 0.46, rot, arcStart, arcEnd);
      ctx.stroke();
    }

    // 4 brass coil pole studs + luminous plasma heart
    ctx.fillStyle = '#FFFBEB';
    for (const a of [0.62, 0.62 + Math.PI, -0.62, -0.62 + Math.PI]) {
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 1.08, Math.sin(a) * r * 1.08, 1.15 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#F0F9FF';
    ctx.beginPath();
    ctx.arc(0, 0, 2.7 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'mortar') {
    // 9. MAGMA MORTAR — Craggy volcanic basalt & iron crucible split wide by incandescent lava veins
    const stoneGrad = ctx.createRadialGradient(-2.8 * s, -2.8 * s, 1.2 * s, 0, 0, 10 * s);
    stoneGrad.addColorStop(0, overcharged ? '#059669' : '#78716C');
    stoneGrad.addColorStop(0.5, overcharged ? '#065F46' : '#3B3430');
    stoneGrad.addColorStop(0.85, '#1C1917');
    stoneGrad.addColorStop(1, '#0C0A09');
    ctx.fillStyle = stoneGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();

    // Deep crimson magma fissure underglow + bright molten orange-gold cracks
    ctx.strokeStyle = overcharged ? '#10B981' : '#DC2626';
    ctx.lineWidth = 3.1 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(6.2 * s, -4.8 * s);
    ctx.moveTo(0, 0);
    ctx.lineTo(-6.8 * s, -2.8 * s);
    ctx.moveTo(0, 0);
    ctx.lineTo(-2.0 * s, 7.2 * s);
    ctx.moveTo(0, 0);
    ctx.lineTo(6.6 * s, 3.8 * s);
    ctx.stroke();

    ctx.strokeStyle = overcharged ? '#A7F3D0' : '#FBBF24';
    ctx.lineWidth = 1.45 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(5.8 * s, -4.4 * s);
    ctx.moveTo(0, 0);
    ctx.lineTo(-6.2 * s, -2.5 * s);
    ctx.moveTo(0, 0);
    ctx.lineTo(-1.8 * s, 6.6 * s);
    ctx.moveTo(0, 0);
    ctx.lineTo(6.1 * s, 3.4 * s);
    ctx.stroke();

    // Outer scorching rim glow + bold dark-ink craggy basalt contour
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.strokeStyle = overcharged ? '#34D399' : '#F97316';
    ctx.lineWidth = 1.65 * s;
    ctx.stroke();
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 1.3 * s;
    ctx.stroke();

    // White-hot molten furnace heart
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(0, 0, 4.3 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 0, 2.7 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 1.35 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'soul_lance') {
    // 10. SOUL-SHARD LANCE — Faceted gothic crimson-ivory crystal javelin with brass reliquary hilt
    const lanceGrad = ctx.createLinearGradient(-11.8 * s, -5 * s, 14.8 * s, 5 * s);
    lanceGrad.addColorStop(0, '#4C0519');
    lanceGrad.addColorStop(0.35, overcharged ? '#059669' : '#BE123C');
    lanceGrad.addColorStop(0.7, overcharged ? '#6EE7B7' : '#FB7185');
    lanceGrad.addColorStop(0.92, '#FFE4E6');
    lanceGrad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = lanceGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();

    // Cathedral crystal dual-facet bevel (bright alabaster top / deep garnet underside)
    ctx.fillStyle = 'rgba(255, 241, 242, 0.9)';
    ctx.beginPath();
    ctx.moveTo(14.6 * s, 0);
    ctx.lineTo(2.6 * s, -3.2 * s);
    ctx.lineTo(-4.0 * s, -6.1 * s);
    ctx.lineTo(-2.2 * s, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(136, 19, 55, 0.55)';
    ctx.beginPath();
    ctx.moveTo(14.6 * s, 0);
    ctx.lineTo(-2.2 * s, 0);
    ctx.lineTo(-4.0 * s, 6.1 * s);
    ctx.lineTo(2.6 * s, 3.2 * s);
    ctx.closePath();
    ctx.fill();

    // Razor white-rose crystal core vein
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(13.8 * s, 0);
    ctx.lineTo(2.0 * s, -1.35 * s);
    ctx.lineTo(-9.6 * s, 0);
    ctx.lineTo(2.0 * s, 1.35 * s);
    ctx.closePath();
    ctx.fill();

    // Tarnished antique-brass reliquary collar binding the twin bone-barbs
    ctx.fillStyle = '#D4A048';
    ctx.fillRect(-3.6 * s, -3.0 * s, 2.2 * s, 6.0 * s);
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 0.8 * s;
    ctx.strokeRect(-3.6 * s, -3.0 * s, 2.2 * s, 6.0 * s);

    // Bold dark-ink outer crystal contour
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 1.45 * s;
    ctx.stroke();
  } else if (type === 'hoarfrost') {
    // Faceted glacial cyan-white spearhead with riveted silver-brass stabilizer collar
    const iceGrad = ctx.createLinearGradient(-10 * s, -4 * s, 13.2 * s, 3 * s);
    iceGrad.addColorStop(0, '#0284C7');
    iceGrad.addColorStop(0.42, overcharged ? '#34D399' : '#38BDF8');
    iceGrad.addColorStop(0.78, '#BAE6FD');
    iceGrad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = iceGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Specular upper ice-crystal bevel facet
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.moveTo(12.6 * s, 0);
    ctx.lineTo(2.4 * s, -2.0 * s);
    ctx.lineTo(-4.8 * s, 0);
    ctx.closePath();
    ctx.fill();

    // Riveted brass cryogenic collar near tail fins
    ctx.fillStyle = '#D4A048';
    ctx.fillRect(-5.6 * s, -2.3 * s, 2.4 * s, 4.6 * s);
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 0.7;
    ctx.strokeRect(-5.6 * s, -2.3 * s, 2.4 * s, 4.6 * s);
  } else if (type === 'cryo_spire') {
    // Hexagonal crystal condenser pylon capped with brass coil bands & bright frost core
    const hexGrad = ctx.createRadialGradient(-2 * s, -2 * s, 1.5 * s, 0, 0, 10 * s);
    hexGrad.addColorStop(0, '#FFFFFF');
    hexGrad.addColorStop(0.45, overcharged ? '#6EE7B7' : '#67E8F9');
    hexGrad.addColorStop(0.85, '#0284C7');
    hexGrad.addColorStop(1, '#0C4A6E');
    ctx.fillStyle = hexGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#BAE6FD';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Internal snowflake facet ribs
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.0;
    for (let k = 0; k < 3; k += 1) {
      const a = (k / 3) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(-Math.cos(a) * 7.6 * s, -Math.sin(a) * 7.6 * s);
      ctx.lineTo(Math.cos(a) * 7.6 * s, Math.sin(a) * 7.6 * s);
      ctx.stroke();
    }
    // Antique brass condenser cap ring
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 4.2 * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ECFEFF';
    ctx.beginPath();
    ctx.arc(0, 0, 2.1 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'glacial_pincer') {
    // Swept translucent ice-scythe crescent blade with razor frost edge & brass collar
    const scytheGrad = ctx.createLinearGradient(-8 * s, -6 * s, 12 * s, 2 * s);
    scytheGrad.addColorStop(0, '#0369A1');
    scytheGrad.addColorStop(0.48, overcharged ? '#34D399' : '#38BDF8');
    scytheGrad.addColorStop(0.82, '#A5F3FC');
    scytheGrad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = scytheGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#ECFEFF';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Razor specular leading frost arc
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(11.4 * s, -1.5 * s);
    ctx.quadraticCurveTo(4.0 * s, -6.4 * s, -6.5 * s, -4.7 * s);
    ctx.stroke();

    // Brass pivot heel rivet
    ctx.fillStyle = '#D4A048';
    ctx.beginPath();
    ctx.arc(-4.6 * s, -0.4 * s, 2.1 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 0.75;
    ctx.stroke();
  } else if (type === 'vitriol') {
    // Pressurized glass ampoule filled with glowing chartreuse vitriol acid & brass cap
    const glassGrad = ctx.createLinearGradient(-7 * s, -5 * s, 7 * s, 5 * s);
    glassGrad.addColorStop(0, '#14532D');
    glassGrad.addColorStop(0.35, overcharged ? '#34D399' : '#84CC16');
    glassGrad.addColorStop(0.75, '#D9F99D');
    glassGrad.addColorStop(1, '#4D7C0F');
    ctx.fillStyle = glassGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#ECFCCB';
    ctx.lineWidth = 1.05;
    ctx.stroke();

    // Bright internal acid core meniscus + specular glass reflection
    ctx.fillStyle = '#BEF264';
    ctx.beginPath();
    ctx.ellipse(0.5 * s, 0.2 * s, 4.6 * s, 2.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.ellipse(1.2 * s, -2.0 * s, 3.2 * s, 0.9 * s, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Riveted brass cap & injector needle tip
    ctx.fillStyle = '#D4A048';
    ctx.fillRect(-9.2 * s, -3.8 * s, 2.5 * s, 7.6 * s);
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-9.2 * s, -3.8 * s, 2.5 * s, 7.6 * s);
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.moveTo(11.6 * s, 0);
    ctx.lineTo(6.4 * s, -1.6 * s);
    ctx.lineTo(6.4 * s, 1.6 * s);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'caustic_bellows') {
    // Pressurized chartreuse vapor-core orb with brass venting ring
    const bGrad = ctx.createRadialGradient(-1.5 * s, -1.5 * s, 1 * s, 0, 0, 7.4 * s);
    bGrad.addColorStop(0, '#ECFCCB');
    bGrad.addColorStop(0.45, overcharged ? '#34D399' : '#84CC16');
    bGrad.addColorStop(1, '#14532D');
    ctx.fillStyle = bGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  } else if (type === 'blight_wasp') {
    // Clockwork brass & emerald mechanical hornet with banded vitriol abdomen
    const waspGrad = ctx.createLinearGradient(-9.5 * s, 0, 10.5 * s, 0);
    waspGrad.addColorStop(0, '#4D7C0F');
    waspGrad.addColorStop(0.38, overcharged ? '#34D399' : '#A3E635');
    waspGrad.addColorStop(0.68, '#D4A048');
    waspGrad.addColorStop(1, '#FEF08A');
    ctx.fillStyle = waspGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#1A2E05';
    ctx.lineWidth = 0.95;
    ctx.stroke();

    // Dark chitin/brass abdomen bands
    ctx.strokeStyle = '#14532D';
    ctx.lineWidth = 1.3;
    for (const bx of [-6.2, -3.4]) {
      ctx.beginPath();
      ctx.moveTo(bx * s, -2.6 * s);
      ctx.lineTo(bx * s, 2.6 * s);
      ctx.stroke();
    }
    // Glowing neon-lime vitriol stinger eye/tip
    ctx.fillStyle = '#ECFCCB';
    ctx.beginPath();
    ctx.arc(5.2 * s, 0, 1.3 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'bolas') {
    // Brass counterweight sphere with steel collar
    const g = ctx.createRadialGradient(-1.5 * s, -1.5 * s, 0.8 * s, 0, 0, 5.6 * s);
    g.addColorStop(0, '#FEF9C3');
    g.addColorStop(0.55, overcharged ? '#34D399' : '#38BDF8');
    g.addColorStop(1, '#0F172A');
    ctx.fillStyle = g;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 1.0;
    ctx.stroke();
  } else if (type === 'beam') {
    // 11. CARBON-ARC SEARCHLIGHT — Brass-framed Fresnel optical carbon-arc prism
    const beamGrad = ctx.createLinearGradient(-12 * s, 0, 12 * s, 0);
    beamGrad.addColorStop(0, '#D4A048');
    beamGrad.addColorStop(0.5, overcharged ? '#6EE7B7' : '#FEF08A');
    beamGrad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = beamGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(0, 0, 6.2 * s, 1.8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'orbital') {
    // Clockwork brass escort flywheel gear with hollow center ring
    const gearGrad = ctx.createRadialGradient(-2 * s, -2 * s, 1 * s, 0, 0, 9.2 * s);
    gearGrad.addColorStop(0, '#FEF08A');
    gearGrad.addColorStop(0.6, overcharged ? '#34D399' : '#D4A048');
    gearGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = gearGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 0.95;
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 0, 3.0 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(0, 0, 1.3 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'siren') {
    // 12. DIVE-SIREN SHELL — Whistling brass Stuka dive-bomb with crimson warhead band & armor-piercing nose
    const sGrad = ctx.createLinearGradient(0, -5.2 * s, 0, 5.2 * s);
    sGrad.addColorStop(0, '#FEF3C7');
    sGrad.addColorStop(0.35, overcharged ? '#34D399' : '#D4A048');
    sGrad.addColorStop(0.75, overcharged ? '#065F46' : '#92400E');
    sGrad.addColorStop(1, '#431407');
    ctx.fillStyle = sGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();

    // Crimson warning band & forged steel nose cone
    ctx.fillStyle = overcharged ? '#10B981' : '#DC2626';
    ctx.fillRect(0.5 * s, -4.4 * s, 3.8 * s, 8.8 * s);
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(11.4 * s, 0);
    ctx.lineTo(5.8 * s, -3.1 * s);
    ctx.lineTo(5.8 * s, 3.1 * s);
    ctx.closePath();
    ctx.fill();

    tracePlayerShapePath(ctx, type, overcharged);
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 1.5 * s;
    ctx.stroke();
  } else if (type === 'chaff') {
    // 13. PROPWASH CHAFF WAVE — Sculpted emerald-ivory aerodynamic vane with antique-brass foil trim
    const chGrad = ctx.createLinearGradient(-5 * s, 0, 11.2 * s, 0);
    chGrad.addColorStop(0, '#047857');
    chGrad.addColorStop(0.5, overcharged ? '#6EE7B7' : '#A7F3D0');
    chGrad.addColorStop(1, '#FFFBEB');
    ctx.fillStyle = chGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 1.45 * s;
    ctx.stroke();
  } else if (type === 'ball_lightning') {
    // 13b. BALL LIGHTNING — High-voltage cobalt-cyan plasma sphere ringed with brass Tesla coils
    const orbGrad = ctx.createRadialGradient(-2.2 * s, -2.2 * s, 1.2 * s, 0, 0, 10.4 * s);
    orbGrad.addColorStop(0, '#FFFFFF');
    orbGrad.addColorStop(0.32, overcharged ? '#A7F3D0' : '#BAE6FD');
    orbGrad.addColorStop(0.7, overcharged ? '#10B981' : '#0284C7');
    orbGrad.addColorStop(1, '#1E3A8A');
    ctx.fillStyle = orbGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();
    // Brass equatorial Tesla band
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 1.35 * s;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10.2 * s, 3.4 * s, 0.45, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // 14. SAWTOOTH DISC — High-RPM machined steel ripper buzzsaw with dark-ink teeth & bolted brass arbor
    const discGrad = ctx.createRadialGradient(-2.8 * s, -2.8 * s, 1.5 * s, 0, 0, 11.6 * s);
    discGrad.addColorStop(0, '#F8FAFC');
    discGrad.addColorStop(0.42, overcharged ? '#6EE7B7' : '#CBD5E1');
    discGrad.addColorStop(0.76, overcharged ? '#059669' : '#64748B');
    discGrad.addColorStop(1, '#E2E8F0');
    ctx.fillStyle = discGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();

    // Brushed steel specular bevel ring
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.0 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 7.1 * s, -Math.PI * 0.85, Math.PI * 0.15);
    ctx.stroke();

    // Bold dark-ink outer sawtooth silhouette
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 1.45 * s;
    ctx.stroke();

    // 3 machined cooling holes with crisp metallic bevels
    for (let k = 0; k < 3; k += 1) {
      const a = (k / 3) * Math.PI * 2;
      const hx = Math.cos(a) * 5.0 * s;
      const hy = Math.sin(a) * 5.0 * s;
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(hx, hy, 1.45 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 0.65 * s;
      ctx.stroke();
    }

    // Heavy bolted antique-brass arbor hub with 4 micro-rivets
    const arborGrad = ctx.createRadialGradient(-0.9 * s, -0.9 * s, 0.4 * s, 0, 0, 3.6 * s);
    arborGrad.addColorStop(0, '#FEF3C7');
    arborGrad.addColorStop(0.55, '#D4A048');
    arborGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = arborGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 3.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK_OUTLINE;
    ctx.lineWidth = 1.05 * s;
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 0, 1.25 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Optional subtle shape-hugging friendly green outline (preserves silhouette & hue identity)
  if (outlined) {
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.76)';
    ctx.lineWidth = 1.6 * s;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  ctx.restore();
  return c;
}

function traceEnemyShapePath(
  ctx: CanvasRenderingContext2D,
  style: EnemyBulletStyle
): void {
  if (
    style === 'crimson_orb' ||
    style === 'venom_orb' ||
    style === 'pyro_ring_orb' ||
    style === 'hell_ember'
  ) {
    ctx.beginPath();
    ctx.arc(0, 0, 6.4, 0, Math.PI * 2);
  } else if (style === 'void_orb') {
    ctx.beginPath();
    ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
  } else if (
    style === 'magenta_needle' ||
    style === 'crystal_fang' ||
    style === 'slag_shard' ||
    style === 'bone_lance' ||
    style === 'void_shard' ||
    style === 'void_lance'
  ) {
    const tipX = style === 'void_lance' ? 10.6 : 9.8;
    const halfY = style === 'void_lance' ? 4.4 : 4.1;
    ctx.beginPath();
    ctx.moveTo(tipX, 0);
    ctx.lineTo(-3, -halfY);
    ctx.lineTo(-7.8, 0);
    ctx.lineTo(-3, halfY);
    ctx.closePath();
  } else if (style === 'void_star') {
    // Crisp 4-point celestial astrolabe star
    ctx.beginPath();
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2;
      const r = k % 2 === 0 ? 8.8 : 3.6;
      if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
  } else if (style === 'crimson_bolt') {
    ctx.beginPath();
    ctx.arc(0, 0, 5.8, 0, Math.PI * 2);
  } else if (style === 'amber_yarn' || style === 'silk_bolus') {
    ctx.beginPath();
    ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
  } else if (style === 'magma_glob' || style === 'giant_yarn_ball') {
    ctx.beginPath();
    ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
  } else if (style === 'gold_coin') {
    ctx.beginPath();
    ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
  } else if (style === 'bullion_bar') {
    ctx.beginPath();
    ctx.moveTo(9.8, -3.4);
    ctx.lineTo(10.8, 0);
    ctx.lineTo(9.8, 3.4);
    ctx.lineTo(-8.8, 4.4);
    ctx.lineTo(-10.2, 0);
    ctx.lineTo(-8.8, -4.4);
    ctx.closePath();
  } else if (style === 'solar_disc') {
    // Radiated brass solar chakram disc
    ctx.beginPath();
    ctx.arc(0, 0, 7.8, 0, Math.PI * 2);
  } else if (style === 'solar_sickle') {
    // Swept golden celestial crescent blade
    ctx.beginPath();
    ctx.arc(0, 0, 8.6, -1.15, 1.15);
    ctx.arc(-3.6, 0, 6.4, 1.0, -1.0, true);
    ctx.closePath();
  } else if (style === 'prism_lance') {
    // Razor faceted prism needle
    ctx.beginPath();
    ctx.moveTo(11.0, 0);
    ctx.lineTo(-2.5, -4.2);
    ctx.lineTo(-8.6, 0);
    ctx.lineTo(-2.5, 4.2);
    ctx.closePath();
  } else if (style === 'solar_orb') {
    // High-contrast cathedral stained-gold choir orb
    ctx.beginPath();
    ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
  } else {
    ctx.beginPath();
    ctx.moveTo(8.5, 0);
    ctx.lineTo(0, -6.2);
    ctx.lineTo(-8.5, 0);
    ctx.lineTo(0, 6.2);
    ctx.closePath();
  }
}

function bakeEnemyStamp(style: EnemyBulletStyle, outlined: boolean): HTMLCanvasElement {
  const size = 32;
  const [c, ctx] = makeCanvas(size);
  const cx = size / 2;
  const cy = size / 2;

  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cx - 1);
  if (style === 'crimson_orb') {
    glow.addColorStop(0, 'rgba(251, 54, 64, 0.95)');
    glow.addColorStop(0.55, 'rgba(244, 63, 94, 0.45)');
    glow.addColorStop(1, 'rgba(244, 63, 94, 0)');
  } else if (style === 'magenta_needle') {
    glow.addColorStop(0, 'rgba(232, 121, 249, 0.95)');
    glow.addColorStop(0.55, 'rgba(217, 70, 239, 0.4)');
    glow.addColorStop(1, 'rgba(217, 70, 239, 0)');
  } else if (style === 'amber_yarn' || style === 'giant_yarn_ball') {
    glow.addColorStop(0, 'rgba(251, 146, 60, 0.95)');
    glow.addColorStop(0.55, 'rgba(234, 88, 12, 0.42)');
    glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
  } else if (style === 'venom_orb') {
    glow.addColorStop(0, 'rgba(251, 113, 133, 0.95)');
    glow.addColorStop(0.52, 'rgba(245, 158, 11, 0.44)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  } else if (style === 'silk_bolus') {
    glow.addColorStop(0, 'rgba(232, 121, 249, 0.92)');
    glow.addColorStop(0.55, 'rgba(168, 85, 247, 0.44)');
    glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
  } else if (style === 'crystal_fang') {
    glow.addColorStop(0, 'rgba(244, 114, 182, 0.95)');
    glow.addColorStop(0.55, 'rgba(192, 38, 211, 0.46)');
    glow.addColorStop(1, 'rgba(192, 38, 211, 0)');
  } else if (style === 'magma_glob') {
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.96)');
    glow.addColorStop(0.52, 'rgba(249, 115, 22, 0.5)');
    glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
  } else if (style === 'slag_shard') {
    glow.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
    glow.addColorStop(0.55, 'rgba(251, 146, 60, 0.46)');
    glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
  } else if (style === 'pyro_ring_orb') {
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
    glow.addColorStop(0.55, 'rgba(239, 68, 68, 0.46)');
    glow.addColorStop(1, 'rgba(220, 38, 38, 0)');
  } else if (style === 'hell_ember') {
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.96)');
    glow.addColorStop(0.52, 'rgba(220, 38, 38, 0.5)');
    glow.addColorStop(1, 'rgba(185, 28, 28, 0)');
  } else if (style === 'bone_lance') {
    glow.addColorStop(0, 'rgba(254, 243, 199, 0.96)');
    glow.addColorStop(0.52, 'rgba(251, 191, 36, 0.44)');
    glow.addColorStop(1, 'rgba(217, 119, 6, 0)');
  } else if (style === 'crimson_bolt') {
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    glow.addColorStop(0.48, 'rgba(248, 113, 113, 0.55)');
    glow.addColorStop(1, 'rgba(220, 38, 38, 0)');
  } else if (style === 'void_shard') {
    glow.addColorStop(0, 'rgba(245, 208, 254, 0.96)');
    glow.addColorStop(0.5, 'rgba(192, 132, 252, 0.52)');
    glow.addColorStop(1, 'rgba(126, 34, 206, 0)');
  } else if (style === 'void_orb') {
    glow.addColorStop(0, 'rgba(254, 243, 199, 0.95)');
    glow.addColorStop(0.48, 'rgba(168, 85, 247, 0.54)');
    glow.addColorStop(1, 'rgba(88, 28, 135, 0)');
  } else if (style === 'void_lance') {
    glow.addColorStop(0, 'rgba(254, 249, 195, 0.98)');
    glow.addColorStop(0.5, 'rgba(217, 179, 96, 0.55)');
    glow.addColorStop(1, 'rgba(147, 51, 234, 0)');
  } else if (style === 'void_star') {
    glow.addColorStop(0, 'rgba(255, 251, 235, 0.98)');
    glow.addColorStop(0.45, 'rgba(245, 176, 65, 0.56)');
    glow.addColorStop(0.76, 'rgba(168, 85, 247, 0.36)');
    glow.addColorStop(1, 'rgba(88, 28, 135, 0)');
  } else if (style === 'gold_coin') {
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.96)');
    glow.addColorStop(0.5, 'rgba(245, 158, 11, 0.52)');
    glow.addColorStop(1, 'rgba(180, 83, 9, 0)');
  } else if (style === 'bullion_bar') {
    glow.addColorStop(0, 'rgba(255, 251, 235, 0.96)');
    glow.addColorStop(0.48, 'rgba(234, 179, 8, 0.54)');
    glow.addColorStop(0.76, 'rgba(220, 38, 38, 0.3)');
    glow.addColorStop(1, 'rgba(120, 53, 15, 0)');
  } else if (style === 'solar_disc') {
    glow.addColorStop(0, 'rgba(255, 251, 235, 0.98)');
    glow.addColorStop(0.48, 'rgba(245, 158, 11, 0.58)');
    glow.addColorStop(0.78, 'rgba(217, 119, 6, 0.34)');
    glow.addColorStop(1, 'rgba(180, 83, 9, 0)');
  } else if (style === 'solar_sickle') {
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.98)');
    glow.addColorStop(0.5, 'rgba(251, 113, 133, 0.54)');
    glow.addColorStop(1, 'rgba(225, 29, 72, 0)');
  } else if (style === 'prism_lance') {
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    glow.addColorStop(0.48, 'rgba(125, 211, 252, 0.58)');
    glow.addColorStop(0.78, 'rgba(245, 176, 65, 0.35)');
    glow.addColorStop(1, 'rgba(14, 116, 144, 0)');
  } else if (style === 'solar_orb') {
    glow.addColorStop(0, 'rgba(255, 251, 235, 0.98)');
    glow.addColorStop(0.48, 'rgba(251, 146, 60, 0.56)');
    glow.addColorStop(0.8, 'rgba(225, 29, 72, 0.32)');
    glow.addColorStop(1, 'rgba(159, 18, 57, 0)');
  } else {
    glow.addColorStop(0, 'rgba(255, 59, 92, 0.95)');
    glow.addColorStop(0.55, 'rgba(225, 29, 72, 0.45)');
    glow.addColorStop(1, 'rgba(225, 29, 72, 0)');
  }

  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, cx - 1, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);

  if (style === 'crimson_orb') {
    ctx.fillStyle = '#FB3640';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#450A0A';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#FFF5F5';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'venom_orb') {
    ctx.fillStyle = '#F43F5E';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'magenta_needle') {
    ctx.fillStyle = '#F0ABFC';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(1, 0, 4.6, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'crystal_fang') {
    ctx.fillStyle = '#E879F9';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#581C87';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(6.5, 0);
    ctx.lineTo(-1, -2);
    ctx.lineTo(-4.5, 0);
    ctx.lineTo(-1, 2);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'amber_yarn' || style === 'giant_yarn_ball') {
    ctx.fillStyle = '#EA580C';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(-1, 0, 4.6, 0.25, 2.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(1, 0, 4.4, 3.2, 5.5);
    ctx.stroke();
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'silk_bolus') {
    ctx.fillStyle = '#A855F7';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#F5D0FE';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(5, 0);
    ctx.moveTo(0, -5);
    ctx.lineTo(0, 5);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'magma_glob') {
    // High-contrast molten slag mortar sphere: dark basalt rim + incandescent orange + white-gold core
    ctx.fillStyle = '#F97316';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#1C1917';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, 5.1, 0.2, 2.7);
    ctx.stroke();
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'slag_shard') {
    // Crisp high-contrast yellow-white basalt-edged lance
    ctx.fillStyle = '#FDE047';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 1.35;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(6.8, 0);
    ctx.lineTo(-1, -1.9);
    ctx.lineTo(-4.8, 0);
    ctx.lineTo(-1, 1.9);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'pyro_ring_orb') {
    // Incandescent amber-crimson orb with dark obsidian halo so it pops cleanly over molten floor
    ctx.fillStyle = '#EF4444';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#1C1917';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 0, 3.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'hell_ember') {
    // White-core crimson-amber hellfire orb with dark charcoal rim for high contrast over dark sanctum
    ctx.fillStyle = '#DC2626';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#1C1917';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(0, 0, 4.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'bone_lance') {
    // Luminous ivory-gold gothic spearhead
    ctx.fillStyle = '#FEF3C7';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#29150E';
    ctx.lineWidth = 1.45;
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.moveTo(6.6, 0);
    ctx.lineTo(-1, -2.0);
    ctx.lineTo(-4.8, 0);
    ctx.lineTo(-1, 2.0);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'crimson_bolt') {
    // Crackling scarlet-white warlock spark orb
    ctx.fillStyle = '#EF4444';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#FCA5A5';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 3.0, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'void_shard') {
    // High-contrast amethyst-ivory crystal dart with obsidian ink rim
    ctx.fillStyle = '#C084FC';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#140B24';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#FAF5FF';
    ctx.beginPath();
    ctx.moveTo(6.8, 0);
    ctx.lineTo(-1, -2.0);
    ctx.lineTo(-4.8, 0);
    ctx.lineTo(-1, 2.0);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'void_orb') {
    // Eclipse gravity orb: dark obsidian ink halo, amethyst rim, pale gold eclipse ring, bright ivory core
    ctx.fillStyle = '#7E22CE';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 1.65;
    ctx.stroke();
    ctx.fillStyle = '#2E1065';
    ctx.beginPath();
    ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(0, 0, 2.7, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'void_lance') {
    // Pale-gold celestial rapier needle with violet bevel & ink outline
    ctx.fillStyle = '#FDE68A';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#3B0764';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(8.0, 0);
    ctx.lineTo(-1.2, -1.7);
    ctx.lineTo(-5.2, 0);
    ctx.lineTo(-1.2, 1.7);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'void_star') {
    // Arch-Baroness Nyx 4-point celestial brass-amethyst eclipse star
    ctx.fillStyle = '#E879F9';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 2.9, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'gold_coin') {
    // Sovereign antique 24K gold coin with dark ink rim & stamped crown pip
    const coinGrad = ctx.createRadialGradient(-2, -2, 1, 0, 0, 6.8);
    coinGrad.addColorStop(0, '#FFFBEB');
    coinGrad.addColorStop(0.45, '#FDE047');
    coinGrad.addColorStop(0.85, '#D97706');
    coinGrad.addColorStop(1, '#78350F');
    ctx.fillStyle = coinGrad;
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#1E140A';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-2.1, -2.1, 1.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'bullion_bar') {
    // Tapered 24K Sovereign gold ingot rail-slug with beveled top facet & crimson treasury stamp
    const barGrad = ctx.createLinearGradient(0, -4.4, 0, 4.4);
    barGrad.addColorStop(0, '#FEF9C3');
    barGrad.addColorStop(0.42, '#F5B041');
    barGrad.addColorStop(1, '#92400E');
    ctx.fillStyle = barGrad;
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#1C140D';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#FFFBEB';
    ctx.fillRect(-6.2, -2.0, 12.6, 1.8);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(-2.2, -1.6, 3.2, 3.2);
  } else if (style === 'solar_disc') {
    // Wall-banking solar brass chakram with dark Prussian ink rim & glowing crimson inner ring
    const dGrad = ctx.createRadialGradient(-1.5, -1.5, 1, 0, 0, 7.8);
    dGrad.addColorStop(0, '#FFFFFF');
    dGrad.addColorStop(0.42, '#FDE047');
    dGrad.addColorStop(0.82, '#F59E0B');
    dGrad.addColorStop(1, '#B45309');
    ctx.fillStyle = dGrad;
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#1E1B4B';
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.strokeStyle = '#E11D48';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'solar_sickle') {
    // Curved rose-gold crescent blade with blazing ivory edge
    const sGrad = ctx.createLinearGradient(-4, -8, 8, 8);
    sGrad.addColorStop(0, '#FFFBEB');
    sGrad.addColorStop(0.5, '#FBBF24');
    sGrad.addColorStop(1, '#F43F5E');
    ctx.fillStyle = sGrad;
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#31102F';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (style === 'prism_lance') {
    // Stained-glass cyan-gold prism dart with white spine
    const pGrad = ctx.createLinearGradient(-8.6, 0, 11.0, 0);
    pGrad.addColorStop(0, '#0284C7');
    pGrad.addColorStop(0.48, '#FDE047');
    pGrad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = pGrad;
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(8.0, 0);
    ctx.lineTo(-1.0, -1.6);
    ctx.lineTo(-5.2, 0);
    ctx.lineTo(-1.0, 1.6);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'solar_orb') {
    // Radiant gold-crimson choir pendulum orb with dark sapphire ink border for cathedral contrast
    ctx.fillStyle = '#F59E0B';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.strokeStyle = '#1E1B4B';
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, 4.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 2.9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#F43F5E';
    traceEnemyShapePath(ctx, style);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(4.4, 0);
    ctx.lineTo(0, -3.1);
    ctx.lineTo(-4.4, 0);
    ctx.lineTo(0, 3.1);
    ctx.closePath();
    ctx.fill();
  }

  // High-visibility hostile contrast highlight when explicitly enabled by the player
  if (outlined) {
    // 1. Dark separation ring so bright enemy shots pop cleanly over explosions & player fire
    traceEnemyShapePath(ctx, style);
    ctx.strokeStyle = 'rgba(10, 6, 14, 0.92)';
    ctx.lineWidth = 4.6;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 2. High-luminance crimson-magenta danger rim
    traceEnemyShapePath(ctx, style);
    ctx.strokeStyle = '#FF2A5F';
    ctx.lineWidth = 2.6;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 3. Crisp bright white-rose inner edge highlight for unmistakable readability
    traceEnemyShapePath(ctx, style);
    ctx.strokeStyle = 'rgba(255, 228, 236, 0.92)';
    ctx.lineWidth = 0.9;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  ctx.restore();
  return c;
}

export function createSpriteAtlas(): SpriteAtlas {
  const playerTypes: ProjectileArchetype[] = [
    'rivet',
    'flak',
    'flare',
    'arc',
    'sawtooth',
    'napalm',
    'glaive',
    'mine',
    'vortex',
    'mortar',
    'soul_lance',
    'bolas',
    'beam',
    'orbital',
    'siren',
    'chaff',
    'hoarfrost',
    'cryo_spire',
    'glacial_pincer',
    'vitriol',
    'caustic_bellows',
    'blight_wasp',
    'ball_lightning',
  ];
  const player = {} as Record<ProjectileArchetype, HTMLCanvasElement>;
  const playerOvercharged = {} as Record<ProjectileArchetype, HTMLCanvasElement>;
  const playerOutlined = {} as Record<ProjectileArchetype, HTMLCanvasElement>;
  const playerOverchargedOutlined = {} as Record<ProjectileArchetype, HTMLCanvasElement>;

  for (const t of playerTypes) {
    player[t] = bakePlayerStamp(t, false, false);
    playerOvercharged[t] = bakePlayerStamp(t, true, false);
    playerOutlined[t] = bakePlayerStamp(t, false, true);
    playerOverchargedOutlined[t] = bakePlayerStamp(t, true, true);
  }

  const enemy: Record<EnemyBulletStyle, HTMLCanvasElement> = {
    crimson_orb: bakeEnemyStamp('crimson_orb', false),
    magenta_needle: bakeEnemyStamp('magenta_needle', false),
    amber_yarn: bakeEnemyStamp('amber_yarn', false),
    boss_diamond: bakeEnemyStamp('boss_diamond', false),
    venom_orb: bakeEnemyStamp('venom_orb', false),
    silk_bolus: bakeEnemyStamp('silk_bolus', false),
    crystal_fang: bakeEnemyStamp('crystal_fang', false),
    magma_glob: bakeEnemyStamp('magma_glob', false),
    slag_shard: bakeEnemyStamp('slag_shard', false),
    pyro_ring_orb: bakeEnemyStamp('pyro_ring_orb', false),
    hell_ember: bakeEnemyStamp('hell_ember', false),
    bone_lance: bakeEnemyStamp('bone_lance', false),
    crimson_bolt: bakeEnemyStamp('crimson_bolt', false),
    giant_yarn_ball: bakeEnemyStamp('giant_yarn_ball', false),
    void_shard: bakeEnemyStamp('void_shard', false),
    void_orb: bakeEnemyStamp('void_orb', false),
    void_lance: bakeEnemyStamp('void_lance', false),
    void_star: bakeEnemyStamp('void_star', false),
    gold_coin: bakeEnemyStamp('gold_coin', false),
    bullion_bar: bakeEnemyStamp('bullion_bar', false),
    solar_disc: bakeEnemyStamp('solar_disc', false),
    solar_sickle: bakeEnemyStamp('solar_sickle', false),
    prism_lance: bakeEnemyStamp('prism_lance', false),
    solar_orb: bakeEnemyStamp('solar_orb', false),
  };

  const enemyOutlined: Record<EnemyBulletStyle, HTMLCanvasElement> = {
    crimson_orb: bakeEnemyStamp('crimson_orb', true),
    magenta_needle: bakeEnemyStamp('magenta_needle', true),
    amber_yarn: bakeEnemyStamp('amber_yarn', true),
    boss_diamond: bakeEnemyStamp('boss_diamond', true),
    venom_orb: bakeEnemyStamp('venom_orb', true),
    silk_bolus: bakeEnemyStamp('silk_bolus', true),
    crystal_fang: bakeEnemyStamp('crystal_fang', true),
    magma_glob: bakeEnemyStamp('magma_glob', true),
    slag_shard: bakeEnemyStamp('slag_shard', true),
    pyro_ring_orb: bakeEnemyStamp('pyro_ring_orb', true),
    hell_ember: bakeEnemyStamp('hell_ember', true),
    bone_lance: bakeEnemyStamp('bone_lance', true),
    crimson_bolt: bakeEnemyStamp('crimson_bolt', true),
    giant_yarn_ball: bakeEnemyStamp('giant_yarn_ball', true),
    void_shard: bakeEnemyStamp('void_shard', true),
    void_orb: bakeEnemyStamp('void_orb', true),
    void_lance: bakeEnemyStamp('void_lance', true),
    void_star: bakeEnemyStamp('void_star', true),
    gold_coin: bakeEnemyStamp('gold_coin', true),
    bullion_bar: bakeEnemyStamp('bullion_bar', true),
    solar_disc: bakeEnemyStamp('solar_disc', true),
    solar_sickle: bakeEnemyStamp('solar_sickle', true),
    prism_lance: bakeEnemyStamp('prism_lance', true),
    solar_orb: bakeEnemyStamp('solar_orb', true),
  };

  const units = createUnitSprites();
  const backgrounds = createBiomeBackgrounds();
  const endlessDarkBackdrops = createEndlessDarkBackdrops();

  return {
    player,
    playerOvercharged,
    playerOutlined,
    playerOverchargedOutlined,
    enemy,
    enemyOutlined,
    units,
    backgrounds,
    endlessDarkBackdrops,
  };
}
