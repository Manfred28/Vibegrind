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
  | 'boss_maw_leviathan'
  | 'light_seraph_ragdoll'
  | 'light_bastion_shorthair'
  | 'light_oracle_birman'
  | 'boss_solarius_light'
  | 'loot_weapon'
  | 'loot_module'
  | 'loot_cube'
  | 'loot_relic'
  | 'loot_craft_orb'
  | 'loot_warrant_scroll';

export interface UnitSpriteAsset {
  canvas: HTMLCanvasElement;
  hitFlash: HTMLCanvasElement;
  voidTouched?: HTMLCanvasElement;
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
  open_space: './src/assets/images/arena_space_stratum1_outer_rim_1796911243631.jpg',
  outer_rim_deep: './src/assets/images/map_space_void_open_1796733337098.jpg',
  twilight_echoes: './src/assets/images/arena_space_stratum2_echoes_1796747669356.jpg',
  smoldering_abyss: './src/assets/images/arena_space_stratum3_smoldering_1796747672911.jpg',
  sanctum_ruin: './src/assets/images/arena_space_stratum4_sanctum_1796747676443.jpg',
  angler_maw: './src/assets/images/arena_endless_tier5_angler_maw_1796732667312.jpg',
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
  twilight_airspace: './src/assets/images/bg_act1_twilight_1796200241041.jpg',
  cinder_caverns: './src/assets/images/bg_act2_caverns_1796200243976.jpg',
  molten_core: './src/assets/images/bg_act3_molten_1796200241598.jpg',
  ashen_sanctum: './src/assets/images/bg_act4_sanctum_1796200241173.jpg',
  endless_dark: ENDLESS_DARK_BACKDROP_URLS.open_space,
  final_maw: './src/assets/images/arena_final_maw_trench_1796812375200.jpg',
  eternal_light: './src/assets/images/arena_eternal_light_cathedral_1796898496846.jpg',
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

const UNIT_SPRITE_MANIFEST: Record<
  UnitSpriteKey,
  { src: string; t2Src?: string; maxDim: number; pivotX: number; pivotY: number }
> = {
  player_barnaby: {
    src: './src/assets/images/dog_barnaby_player_1795831769523.jpg',
    maxDim: 256,
    pivotX: 0.5,
    pivotY: 0.42,
  },
  tabby_scout: {
    src: './src/assets/images/cat_tabby_scout_1795831762437.jpg',
    t2Src: './src/assets/images/t2_tabby_scout_v2_1796911942082.jpg',
    maxDim: 256,
    pivotX: 0.5,
    pivotY: 0.57,
  },
  calico_bomber: {
    src: './src/assets/images/cat_calico_bomber_1795831763663.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.56,
  },
  siamese_sniper: {
    src: './src/assets/images/cat_siamese_sniper_1795831764816.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.64,
  },
  treasure_cat: {
    src: './src/assets/images/cat_treasure_persian_1795865111285.jpg',
    maxDim: 320,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  baron_cracked_barge: {
    src: './src/assets/images/baron_cracked_barge_1796303223276.jpg',
    maxDim: 320,
    pivotX: 0.5,
    pivotY: 0.5,
  },
  boss_zeppelin: {
    src: './src/assets/images/cat_boss_baron_1795831768647.jpg',
    t2Src: './src/assets/images/t2_boss_zeppelin_v2_1796911243067.jpg',
    maxDim: 480,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  spider_skitter: {
    src: './src/assets/images/spider_skitter_cat_v3_1796985549618.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.56,
  },
  spider_weaver: {
    src: './src/assets/images/spider_weaver_cat_v2_1796911936338.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  spider_fang: {
    src: './src/assets/images/spider_fang_cat_v2_1796985524102.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.58,
  },
  boss_arachne: {
    src: './src/assets/images/boss_arachne_matriarch_1795944672739.jpg',
    t2Src: './src/assets/images/t2_boss_arachne_1796648525159.jpg',
    maxDim: 480,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  magma_lynx: {
    src: './src/assets/images/magma_lynx_v2_1796154977004.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.56,
  },
  magma_tortie: {
    src: './src/assets/images/magma_tortie_v2_1796154981075.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  magma_caracal: {
    src: './src/assets/images/magma_caracal_v2_1796154978964.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.58,
  },
  boss_ignis: {
    src: './src/assets/images/boss_ignis_cat_v2_1796911944677.jpg',
    t2Src: './src/assets/images/t2_boss_ignis_1796648527630.jpg',
    maxDim: 480,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  hell_imp: {
    src: './src/assets/images/hell_imp_v2_1796156391470.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.56,
  },
  hell_gargoyle: {
    src: './src/assets/images/hell_gargoyle_cat_v2_1796911945589.jpg',
    t2Src: './src/assets/images/t2_hell_gargoyle_1796720692587.jpg',
    maxDim: 300,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  hell_warlock: {
    src: './src/assets/images/hell_warlock_v2_1796156395152.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  boss_purrdition: {
    src: './src/assets/images/boss_purrdition_cat_v2_1796911948783.jpg',
    t2Src: './src/assets/images/t2_boss_purrdition_1796648534160.jpg',
    maxDim: 480,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  void_sphynx: {
    src: './src/assets/images/void_sphynx_1796389377922.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  void_maine_coon: {
    src: './src/assets/images/void_maine_coon_1796389380444.jpg',
    maxDim: 310,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  void_tuxedo: {
    src: './src/assets/images/void_tuxedo_1796389380559.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  eldritch_mawcat: {
    src: './src/assets/images/eldritch_mawcat_v2_1796914553623.jpg',
    maxDim: 296,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  eldritch_ocular: {
    src: './src/assets/images/eldritch_ocular_1796720689202.jpg',
    maxDim: 296,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  void_mite: {
    src: './src/assets/images/void_swarm_mite_1796648528835.jpg',
    maxDim: 224,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  void_locust: {
    src: './src/assets/images/void_locust_cat_v2_1796911940079.jpg',
    maxDim: 240,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  boss_nyx_void: {
    src: './src/assets/images/boss_nyx_void_1796389383236.jpg',
    maxDim: 480,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  boss_nyx_awakened: {
    src: './src/assets/images/boss_nyx_awakened_v2_1796911239877.jpg',
    maxDim: 480,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  boss_nyx_ascendant: {
    src: './src/assets/images/boss_nyx_ascendant_1796648524489.jpg',
    maxDim: 480,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  boss_vault_king: {
    src: './src/assets/images/boss_vault_king_1796478950483.jpg',
    maxDim: 496,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  boss_maw_leviathan: {
    src: './src/assets/images/boss_maw_leviathan_1796812372672.jpg',
    maxDim: 512,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  light_seraph_ragdoll: {
    src: './src/assets/images/light_seraph_ragdoll_1796898500722.jpg',
    maxDim: 296,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  light_bastion_shorthair: {
    src: './src/assets/images/light_bastion_shorthair_1796898503541.jpg',
    maxDim: 312,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  light_oracle_birman: {
    src: './src/assets/images/light_oracle_birman_1796898495376.jpg',
    maxDim: 296,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  boss_solarius_light: {
    src: './src/assets/images/boss_solarius_light_1796898492026.jpg',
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
 * Extracts a crisp transparent-background game sprite from a chroma-key green (#00FF00)
 * illustration, applies anti-aliased edge feathering + green spill suppression, tight-crops
 * the silhouette, and pre-bakes a matching pure-white hit-flash silhouette canvas.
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
  const data = imageData.data;

  // Pass 1: Green-excess chroma key + smooth feather + green spill suppression
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const maxRB = r > b ? r : b;
    const greenExcess = g - maxRB;

    if (greenExcess > 66) {
      data[i + 3] = 0;
    } else if (greenExcess > 16) {
      const t = (greenExcess - 16) / 50;
      data[i + 3] = Math.round(255 * (1 - t));
      data[i + 1] = Math.min(g, maxRB);
    } else if (greenExcess > 5) {
      data[i + 1] = Math.min(g, maxRB + 3);
    }
  }

  // Pass 2: 1px halo cleanup on opaque pixels touching transparent background + tight bounds
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < h; y += 1) {
    const rowOff = y * w;
    for (let x = 0; x < w; x += 1) {
      const idx = (rowOff + x) * 4;
      const a = data[idx + 3];
      if (a <= 16) continue;

      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;

      const touchesBg =
        (x > 0 && data[(idx - 4) + 3] < 48) ||
        (x < w - 1 && data[(idx + 4) + 3] < 48) ||
        (y > 0 && data[(idx - w * 4) + 3] < 48) ||
        (y < h - 1 && data[(idx + w * 4) + 3] < 48);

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

  if (maxX <= minX || maxY <= minY) return null;

  workCtx.putImageData(imageData, 0, 0);

  const pad = 2;
  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.min(w - cropX, maxX - minX + 1 + pad * 2);
  const cropH = Math.min(h - cropY, maxY - minY + 1 + pad * 2);

  const [trimmed, trimCtx] = makeRectCanvas(cropW, cropH);
  trimCtx.drawImage(workCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
  return { trimmed, width: cropW, height: cropH };
}

function processChromaKeySprite(
  img: HTMLImageElement,
  maxDim: number,
  target: UnitSpriteAsset
): void {
  const result = chromaKeyToTrimmedCanvas(img, maxDim);
  if (!result) return;
  const { trimmed, width: cropW, height: cropH } = result;

  // Pre-bake pure white hit-flash silhouette canvas (zero runtime composite cost)
  const [flashCanvas, flashCtx] = makeRectCanvas(cropW, cropH);
  flashCtx.drawImage(trimmed, 0, 0);
  flashCtx.globalCompositeOperation = 'source-in';
  flashCtx.fillStyle = '#FFFFFF';
  flashCtx.fillRect(0, 0, cropW, cropH);
  flashCtx.globalCompositeOperation = 'source-over';

  // Pre-bake Eclipse Obsidian & Tarnished Gold/Ivory T2 palette (unless a bespoke t2Src already loaded).
  // Preserves breed markings & ink contrast instead of washing the whole sprite in flat purple.
  if (!target.voidTouched) {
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
        // Matte obsidian-charcoal & cool slate shadows (#0E1119 -> #2E3446)
        const k = lum / 0.42;
        tr = 14 + k * 32;
        tg = 17 + k * 35;
        tb = 25 + k * 45;
      } else if (lum < 0.72) {
        // Tarnished bronze-slate midtones (#2E3446 -> #9C8862)
        const k = (lum - 0.42) / 0.30;
        tr = 46 + k * 110;
        tg = 52 + k * 84;
        tb = 70 + k * 28;
      } else {
        // Gleaming pale bone-gold & ivory highlights for eyes, rivets & trim (#9C8862 -> #FBF1D4)
        const k = (lum - 0.72) / 0.28;
        tr = 156 + k * 95;
        tg = 136 + k * 105;
        tb = 98 + k * 114;
      }

      // Preserve 44% of original hue/markings in midtones, 62% Eclipse Obsidian/Gold treatment overall
      const keepOrig = lum > 0.68 ? 0.32 : 0.42;
      const mix = 1 - keepOrig;
      vd[i] = Math.min(255, Math.round(r * keepOrig + tr * mix));
      vd[i + 1] = Math.min(255, Math.round(g * keepOrig + tg * mix));
      vd[i + 2] = Math.min(255, Math.round(b * keepOrig + tb * mix));
    }
    voidCtx.putImageData(voidImg, 0, 0);
    target.voidTouched = voidCanvas;
  }

  target.canvas = trimmed;
  target.hitFlash = flashCanvas;
  target.width = cropW;
  target.height = cropH;
  target.ready = true;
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

    if (spec.src) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        try {
          processChromaKeySprite(img, spec.maxDim, asset);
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

function tracePlayerShapePath(
  ctx: CanvasRenderingContext2D,
  type: ProjectileArchetype,
  overcharged: boolean
): void {
  const s = overcharged ? 1.16 : 1.0;
  if (type === 'rivet') {
    // Tapered ballistic rail-spike with flanged rivet tail
    ctx.beginPath();
    ctx.moveTo(11.5 * s, 0);
    ctx.lineTo(4.5 * s, -3.1 * s);
    ctx.lineTo(-5.5 * s, -2.5 * s);
    ctx.lineTo(-8.5 * s, -4.6 * s);
    ctx.lineTo(-8.5 * s, 4.6 * s);
    ctx.lineTo(-5.5 * s, 2.5 * s);
    ctx.lineTo(4.5 * s, 3.1 * s);
    ctx.closePath();
  } else if (type === 'flak') {
    // Forward-pointed cast-iron artillery airburst shell
    ctx.beginPath();
    ctx.moveTo(10.2 * s, 0);
    ctx.quadraticCurveTo(6.5 * s, -5.2 * s, 1.0 * s, -5.2 * s);
    ctx.lineTo(-7.2 * s, -4.8 * s);
    ctx.lineTo(-8.2 * s, -3.4 * s);
    ctx.lineTo(-8.2 * s, 3.4 * s);
    ctx.lineTo(-7.2 * s, 4.8 * s);
    ctx.lineTo(1.0 * s, 5.2 * s);
    ctx.quadraticCurveTo(6.5 * s, 5.2 * s, 10.2 * s, 0);
    ctx.closePath();
  } else if (type === 'flare') {
    // Sleek finned phosphor signal-rocket
    ctx.beginPath();
    ctx.moveTo(11.2 * s, 0);
    ctx.quadraticCurveTo(6.0 * s, -3.6 * s, -2.0 * s, -3.2 * s);
    ctx.lineTo(-8.5 * s, -6.2 * s);
    ctx.lineTo(-6.2 * s, -1.6 * s);
    ctx.lineTo(-8.2 * s, 0);
    ctx.lineTo(-6.2 * s, 1.6 * s);
    ctx.lineTo(-8.5 * s, 6.2 * s);
    ctx.lineTo(-2.0 * s, 3.2 * s);
    ctx.quadraticCurveTo(6.0 * s, 3.6 * s, 11.2 * s, 0);
    ctx.closePath();
  } else if (type === 'arc') {
    // High-voltage plasma spearhead tip (paired with live forked lightning shaft in renderer)
    ctx.beginPath();
    ctx.moveTo(11.0 * s, 0);
    ctx.lineTo(2.0 * s, -4.2 * s);
    ctx.lineTo(-3.5 * s, -1.8 * s);
    ctx.lineTo(-6.5 * s, 0);
    ctx.lineTo(-3.5 * s, 1.8 * s);
    ctx.lineTo(2.0 * s, 4.2 * s);
    ctx.closePath();
  } else if (type === 'napalm') {
    // Pressurized fuel canister drum
    const hw = 8.4 * s;
    const hh = 5.4 * s;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, hw * 2, hh * 2, 3.2 * s);
  } else if (type === 'glaive') {
    // 3-blade curved aerodynamic clockwork boomerang rotor
    const r = 11.2 * s;
    ctx.beginPath();
    for (let k = 0; k < 3; k += 1) {
      const a0 = (k / 3) * Math.PI * 2;
      const aTip = a0 + 0.32;
      const aBack = a0 + 0.92;
      const aNext = ((k + 1) / 3) * Math.PI * 2;
      const ix = Math.cos(a0) * (r * 0.34);
      const iy = Math.sin(a0) * (r * 0.34);
      const tx = Math.cos(aTip) * r;
      const ty = Math.sin(aTip) * r;
      const cx1 = Math.cos(a0 + 0.05) * (r * 0.96);
      const cy1 = Math.sin(a0 + 0.05) * (r * 0.96);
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
    // Spherical naval sky-mine core
    ctx.beginPath();
    ctx.arc(0, 0, 7.6 * s, 0, Math.PI * 2);
  } else if (type === 'vortex') {
    // Gyroscopic magnetic dynamo orb
    ctx.beginPath();
    ctx.arc(0, 0, 8.2 * s, 0, Math.PI * 2);
  } else if (type === 'mortar') {
    // Craggy 9-sided volcanic basalt & iron slag bomb
    const r = 8.8 * s;
    const offsets = [1.04, 0.9, 1.06, 0.93, 1.05, 0.89, 1.04, 0.94, 1.02];
    ctx.beginPath();
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2;
      const rad = r * offsets[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
  } else if (type === 'soul_lance') {
    // Elongated faceted crimson-ivory spectral crystal javelin with twin bone barbs
    ctx.beginPath();
    ctx.moveTo(13.8 * s, 0);
    ctx.lineTo(2.0 * s, -3.2 * s);
    ctx.lineTo(-4.8 * s, -5.8 * s);
    ctx.lineTo(-2.8 * s, -2.0 * s);
    ctx.lineTo(-11.2 * s, 0);
    ctx.lineTo(-2.8 * s, 2.0 * s);
    ctx.lineTo(-4.8 * s, 5.8 * s);
    ctx.lineTo(2.0 * s, 3.2 * s);
    ctx.closePath();
  } else if (type === 'drill') {
    // Tapered industrial brass auger cone with flanged tail collar
    ctx.beginPath();
    ctx.moveTo(12.8 * s, 0);
    ctx.lineTo(1.5 * s, -4.6 * s);
    ctx.lineTo(-6.2 * s, -4.6 * s);
    ctx.lineTo(-9.2 * s, -3.0 * s);
    ctx.lineTo(-9.2 * s, 3.0 * s);
    ctx.lineTo(-6.2 * s, 4.6 * s);
    ctx.lineTo(1.5 * s, 4.6 * s);
    ctx.closePath();
  } else if (type === 'bolas') {
    // Compact brass counterweight orb (live renderer draws full rotating twin-weight wire)
    ctx.beginPath();
    ctx.arc(0, 0, 5.6 * s, 0, Math.PI * 2);
  } else if (type === 'beam') {
    // Luminous carbon-arc lens diamond (beams render live as line segments)
    ctx.beginPath();
    ctx.moveTo(11 * s, 0);
    ctx.lineTo(0, -4.2 * s);
    ctx.lineTo(-11 * s, 0);
    ctx.lineTo(0, 4.2 * s);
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
    // Finned whistling brass artillery bomb
    ctx.beginPath();
    ctx.moveTo(10.5 * s, 0);
    ctx.quadraticCurveTo(5.5 * s, -5.0 * s, -4.5 * s, -4.4 * s);
    ctx.lineTo(-9.5 * s, -6.2 * s);
    ctx.lineTo(-7.2 * s, 0);
    ctx.lineTo(-9.5 * s, 6.2 * s);
    ctx.lineTo(-4.5 * s, 4.4 * s);
    ctx.quadraticCurveTo(5.5 * s, 5.0 * s, 10.5 * s, 0);
    ctx.closePath();
  } else if (type === 'chaff') {
    // Swept aerodynamic propwash crescent vane
    ctx.beginPath();
    ctx.arc(0, 0, 10.5 * s, -0.95, 0.95);
    ctx.arc(-4.2 * s, 0, 8.2 * s, 0.85, -0.85, true);
    ctx.closePath();
  } else {
    // Sawtooth Disc: 10 asymmetric forward-raked hooked ripper buzzsaw teeth
    const outer = 10.6 * s;
    const inner = 7.1 * s;
    const teeth = 10;
    ctx.beginPath();
    for (let i = 0; i < teeth; i += 1) {
      const base = (i / teeth) * Math.PI * 2;
      const tipA = base + 0.16;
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
        Math.cos(tipA + 0.24) * (inner * 1.06),
        Math.sin(tipA + 0.24) * (inner * 1.06),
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
  const size = overcharged ? 52 : 42;
  const [c, ctx] = makeCanvas(size);
  const cx = size / 2;
  const cy = size / 2;
  const s = overcharged ? 1.16 : 1.0;

  // Soft outer glow baked once (zero runtime shadowBlur cost!)
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cx - 1);
  if (overcharged) {
    glow.addColorStop(0, 'rgba(52, 211, 153, 0.88)');
    glow.addColorStop(0.45, 'rgba(245, 176, 65, 0.42)');
    glow.addColorStop(1, 'rgba(245, 176, 65, 0)');
  } else if (type === 'arc') {
    glow.addColorStop(0, 'rgba(125, 211, 252, 0.95)');
    glow.addColorStop(0.45, 'rgba(56, 189, 248, 0.42)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  } else if (type === 'flare') {
    glow.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
    glow.addColorStop(0.48, 'rgba(251, 146, 60, 0.44)');
    glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
  } else if (type === 'napalm') {
    glow.addColorStop(0, 'rgba(249, 115, 22, 0.88)');
    glow.addColorStop(0.52, 'rgba(185, 28, 28, 0.36)');
    glow.addColorStop(1, 'rgba(185, 28, 28, 0)');
  } else if (type === 'sawtooth') {
    glow.addColorStop(0, 'rgba(226, 232, 240, 0.8)');
    glow.addColorStop(0.5, 'rgba(212, 160, 72, 0.36)');
    glow.addColorStop(1, 'rgba(212, 160, 72, 0)');
  } else if (type === 'glaive') {
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.88)');
    glow.addColorStop(0.5, 'rgba(212, 160, 72, 0.38)');
    glow.addColorStop(1, 'rgba(212, 160, 72, 0)');
  } else if (type === 'mine') {
    glow.addColorStop(0, 'rgba(245, 158, 11, 0.78)');
    glow.addColorStop(0.52, 'rgba(180, 83, 9, 0.3)');
    glow.addColorStop(1, 'rgba(180, 83, 9, 0)');
  } else if (type === 'vortex') {
    glow.addColorStop(0, 'rgba(125, 211, 252, 0.9)');
    glow.addColorStop(0.5, 'rgba(14, 165, 233, 0.4)');
    glow.addColorStop(1, 'rgba(2, 132, 199, 0)');
  } else if (type === 'mortar') {
    glow.addColorStop(0, 'rgba(253, 186, 116, 0.94)');
    glow.addColorStop(0.5, 'rgba(234, 88, 12, 0.46)');
    glow.addColorStop(1, 'rgba(154, 52, 18, 0)');
  } else if (type === 'soul_lance') {
    glow.addColorStop(0, 'rgba(255, 228, 230, 0.95)');
    glow.addColorStop(0.48, 'rgba(244, 63, 94, 0.48)');
    glow.addColorStop(1, 'rgba(190, 18, 60, 0)');
  } else if (type === 'flak') {
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.82)');
    glow.addColorStop(0.5, 'rgba(180, 83, 9, 0.34)');
    glow.addColorStop(1, 'rgba(120, 53, 15, 0)');
  } else {
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.85)');
    glow.addColorStop(0.48, 'rgba(217, 119, 6, 0.34)');
    glow.addColorStop(1, 'rgba(217, 119, 6, 0)');
  }

  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, cx - 1, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);

  if (type === 'rivet') {
    // Machined brass armor-piercing rail-spike with copper fins & steel nosecone
    const bodyGrad = ctx.createLinearGradient(-8.5 * s, -4 * s, 11 * s, 4 * s);
    bodyGrad.addColorStop(0, overcharged ? '#059669' : '#B45309');
    bodyGrad.addColorStop(0.5, overcharged ? '#6EE7B7' : '#F5B041');
    bodyGrad.addColorStop(1, '#FFFBEB');
    ctx.fillStyle = bodyGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.0;
    ctx.stroke();

    // Chamfered steel warhead nose tip
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(11.5 * s, 0);
    ctx.lineTo(4.2 * s, -2.5 * s);
    ctx.lineTo(5.6 * s, 0);
    ctx.lineTo(4.2 * s, 2.5 * s);
    ctx.closePath();
    ctx.fill();

    // Flanged rivet head seam & hot center streak
    ctx.fillStyle = '#92400E';
    ctx.fillRect(-6.8 * s, -3.2 * s, 1.5 * s, 6.4 * s);
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.ellipse(1.2 * s, -0.7 * s, 4.6 * s, 1.1 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'flak') {
    // Heavy cast-iron airburst artillery shell with riveted brass band & crimson nose ring
    const shellGrad = ctx.createLinearGradient(0, -5.2 * s, 0, 5.2 * s);
    shellGrad.addColorStop(0, overcharged ? '#34D399' : '#64748B');
    shellGrad.addColorStop(0.45, overcharged ? '#065F46' : '#334155');
    shellGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = shellGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();

    // Riveted brass driving band
    ctx.fillStyle = '#F5B041';
    ctx.fillRect(-3.4 * s, -4.9 * s, 3.8 * s, 9.8 * s);
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(-2.6 * s, -4.4 * s, 2.2 * s, 2.2 * s);

    // Warning crimson airburst tip stripe
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.moveTo(6.6 * s, -3.1 * s);
    ctx.lineTo(3.4 * s, -4.5 * s);
    ctx.lineTo(3.4 * s, 4.5 * s);
    ctx.lineTo(6.6 * s, 3.1 * s);
    ctx.closePath();
    ctx.fill();

    // Steel rim highlight & rear glowing timed fuse
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.1;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.stroke();

    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(-8.8 * s, 0, 2.3 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-8.8 * s, 0, 1.1 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'flare') {
    // Sleek finned phosphor signal-rocket with incandescent magnesium tip
    const flareGrad = ctx.createLinearGradient(-8 * s, 0, 11 * s, 0);
    flareGrad.addColorStop(0, '#9A3412');
    flareGrad.addColorStop(0.45, overcharged ? '#34D399' : '#F97316');
    flareGrad.addColorStop(0.82, '#FDE047');
    flareGrad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = flareGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();

    // Dark bronze tail fins accent
    ctx.fillStyle = '#7C2D12';
    ctx.beginPath();
    ctx.moveTo(-2.2 * s, -3.0 * s);
    ctx.lineTo(-8.2 * s, -5.8 * s);
    ctx.lineTo(-6.2 * s, -1.7 * s);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-2.2 * s, 3.0 * s);
    ctx.lineTo(-8.2 * s, 5.8 * s);
    ctx.lineTo(-6.2 * s, 1.7 * s);
    ctx.closePath();
    ctx.fill();

    // Blazing white-hot magnesium core
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(4.6 * s, 0, 4.4 * s, 1.9 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'arc') {
    // Electric cobalt-white Tesla plasma spearhead (paired with live forked lightning shaft!)
    ctx.fillStyle = overcharged ? '#6EE7B7' : '#38BDF8';
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();

    // Twin forward crackling micro-prongs
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(1.5 * s, -2.5 * s);
    ctx.lineTo(6.2 * s, -5.2 * s);
    ctx.moveTo(1.5 * s, 2.5 * s);
    ctx.lineTo(6.2 * s, 5.2 * s);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(2.5 * s, 0, 5.8 * s, 1.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'napalm') {
    // Pressurized crimson-glass & brass alchemical firebomb drum
    const hw = 8.4 * s;
    const hh = 5.4 * s;
    ctx.fillStyle = overcharged ? '#059669' : '#991B1B';
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();

    // Translucent glowing molten amber fuel chamber inside glass body
    const fuelGrad = ctx.createLinearGradient(-4 * s, -hh, 4 * s, hh);
    fuelGrad.addColorStop(0, '#FEF08A');
    fuelGrad.addColorStop(0.5, '#F97316');
    fuelGrad.addColorStop(1, '#DC2626');
    ctx.fillStyle = fuelGrad;
    ctx.beginPath();
    ctx.roundRect(-4.6 * s, -hh + 1.4 * s, 9.2 * s, (hh - 1.4 * s) * 2, 1.8 * s);
    ctx.fill();

    // Bolted antique brass end-caps
    ctx.fillStyle = '#D4A048';
    ctx.fillRect(-hw + 0.6 * s, -hh, 2.8 * s, hh * 2);
    ctx.fillRect(hw - 3.4 * s, -hh, 2.8 * s, hh * 2);
    ctx.fillStyle = '#78350F';
    ctx.fillRect(-hw + 3.2 * s, -hh, 0.9 * s, hh * 2);
    ctx.fillRect(hw - 4.1 * s, -hh, 0.9 * s, hh * 2);

    // Glass specular highlight streak
    ctx.fillStyle = 'rgba(255, 251, 235, 0.78)';
    ctx.fillRect(-3.6 * s, -hh + 1.8 * s, 7.2 * s, 1.3 * s);

    // Ignited sputtering wick flame at nose
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(hw + 1.8 * s, 0, 2.9 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(hw + 1.6 * s, 0, 1.5 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'glaive') {
    // 3-blade curved antique-brass & ivory aerodynamic boomerang rotor
    const glaiveGrad = ctx.createRadialGradient(0, 0, 2 * s, 0, 0, 11.2 * s);
    glaiveGrad.addColorStop(0, '#78350F');
    glaiveGrad.addColorStop(0.45, overcharged ? '#34D399' : '#D4A048');
    glaiveGrad.addColorStop(0.85, '#FEF3C7');
    glaiveGrad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = glaiveGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Central clockwork gyroscope brass ring + ruby-gold bearing
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(0, 0, 3.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F5B041';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 0, 1.6 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'mine') {
    // Iconic spiked brass naval aerial sky-mine (6 conical Hertz-horn spikes)
    const r = 7.6 * s;
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2;
      const perp = a + Math.PI / 2;
      ctx.fillStyle = '#D4A048';
      ctx.beginPath();
      ctx.moveTo(
        Math.cos(a) * (r - 0.8 * s) + Math.cos(perp) * 2.1 * s,
        Math.sin(a) * (r - 0.8 * s) + Math.sin(perp) * 2.1 * s
      );
      ctx.lineTo(Math.cos(a) * (r + 4.2 * s), Math.sin(a) * (r + 4.2 * s));
      ctx.lineTo(
        Math.cos(a) * (r - 0.8 * s) - Math.cos(perp) * 2.1 * s,
        Math.sin(a) * (r - 0.8 * s) - Math.sin(perp) * 2.1 * s
      );
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (r + 3.8 * s), Math.sin(a) * (r + 3.8 * s), 0.9 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Riveted slate-iron casing
    const mineGrad = ctx.createRadialGradient(-2.2 * s, -2.2 * s, 1, 0, 0, r);
    mineGrad.addColorStop(0, overcharged ? '#34D399' : '#64748B');
    mineGrad.addColorStop(0.6, overcharged ? '#065F46' : '#334155');
    mineGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = mineGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#F5B041';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Equatorial riveted brass seam
    ctx.strokeStyle = 'rgba(245, 176, 65, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-r + 1.5 * s, 0);
    ctx.lineTo(r - 1.5 * s, 0);
    ctx.stroke();

    // Recessed detonator lamp housing (live color pulse painted in renderer!)
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(0, 0, 2.0 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'vortex') {
    // Twin-ring copper gyroscopic Tesla singularity orb
    const r = 8.2 * s;
    const coreGrad = ctx.createRadialGradient(0, 0, 1.2 * s, 0, 0, r * 0.78);
    coreGrad.addColorStop(0, '#FFFFFF');
    coreGrad.addColorStop(0.35, overcharged ? '#6EE7B7' : '#38BDF8');
    coreGrad.addColorStop(0.75, '#0C4A6E');
    coreGrad.addColorStop(1, '#082F49');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.fill();

    // Twin orthogonal gleaming copper-brass gimbal coil rings
    ctx.strokeStyle = '#F5B041';
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.04, r * 0.44, 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.04, r * 0.44, -0.62, 0, Math.PI * 2);
    ctx.stroke();

    // Electric plasma pole nodes
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'mortar') {
    // Craggy volcanic basalt & iron crucible shell split with glowing magma fissures
    const stoneGrad = ctx.createRadialGradient(-2 * s, -2 * s, 1, 0, 0, 9 * s);
    stoneGrad.addColorStop(0, overcharged ? '#047857' : '#57534E');
    stoneGrad.addColorStop(0.65, overcharged ? '#064E3B' : '#292524');
    stoneGrad.addColorStop(1, '#0C0A09');
    ctx.fillStyle = stoneGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = overcharged ? '#6EE7B7' : '#F97316';
    ctx.lineWidth = 1.45;
    ctx.stroke();

    // Branching molten magma fissures radiating from core
    ctx.strokeStyle = '#FB923C';
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(5.6 * s, -4.4 * s);
    ctx.moveTo(0, 0);
    ctx.lineTo(-6.2 * s, -2.6 * s);
    ctx.moveTo(0, 0);
    ctx.lineTo(-1.8 * s, 6.6 * s);
    ctx.moveTo(0, 0);
    ctx.lineTo(6.2 * s, 3.4 * s);
    ctx.stroke();

    // White-hot molten crucible heart
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(0, 0, 3.8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(0, 0, 2.0 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'soul_lance') {
    // Faceted crimson-ivory spectral crystal javelin with bone barbs
    const lanceGrad = ctx.createLinearGradient(-11 * s, 0, 13.8 * s, 0);
    lanceGrad.addColorStop(0, '#881337');
    lanceGrad.addColorStop(0.45, overcharged ? '#10B981' : '#F43F5E');
    lanceGrad.addColorStop(0.85, '#FDA4AF');
    lanceGrad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = lanceGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#FFE4E6';
    ctx.lineWidth = 1.15;
    ctx.stroke();

    // Faceted upper/lower crystalline bevel & luminous white-rose spine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.moveTo(13.2 * s, 0);
    ctx.lineTo(1.5 * s, -1.4 * s);
    ctx.lineTo(-9.2 * s, 0);
    ctx.lineTo(1.5 * s, 1.4 * s);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'drill') {
    // Industrial riveted steel & brass auger bore cone
    const drillGrad = ctx.createLinearGradient(-9 * s, 0, 13 * s, 0);
    drillGrad.addColorStop(0, '#78350F');
    drillGrad.addColorStop(0.42, overcharged ? '#10B981' : '#D97706');
    drillGrad.addColorStop(0.82, '#FDE68A');
    drillGrad.addColorStop(1, '#FFFBEB');
    ctx.fillStyle = drillGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 1.05;
    ctx.stroke();

    // Diagonal spiral flutes etched across the auger bit
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.35;
    for (const fx of [-2.8, 1.4, 5.6]) {
      ctx.beginPath();
      ctx.moveTo(fx * s, -3.4 * s);
      ctx.lineTo((fx + 2.5) * s, 3.4 * s);
      ctx.stroke();
    }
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
    // Carbon-arc focal prism
    ctx.fillStyle = overcharged ? '#6EE7B7' : '#FEF08A';
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.0;
    ctx.stroke();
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
    // Whistling brass dive-bomb with crimson nose band
    const sGrad = ctx.createLinearGradient(-9 * s, 0, 10.5 * s, 0);
    sGrad.addColorStop(0, '#7C2D12');
    sGrad.addColorStop(0.5, overcharged ? '#10B981' : '#EA580C');
    sGrad.addColorStop(0.88, '#FDE047');
    sGrad.addColorStop(1, '#FFFBEB');
    ctx.fillStyle = sGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#431407';
    ctx.lineWidth = 1.0;
    ctx.stroke();
  } else if (type === 'chaff') {
    // Gleaming brass-emerald propwash crescent wave
    ctx.fillStyle = overcharged ? '#6EE7B7' : '#A7F3D0';
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  } else {
    // Sawtooth Disc: machined steel 10-tooth ripper buzzsaw with cooling slots & brass arbor
    const discGrad = ctx.createRadialGradient(-2 * s, -2 * s, 1.5 * s, 0, 0, 10.6 * s);
    discGrad.addColorStop(0, '#94A3B8');
    discGrad.addColorStop(0.55, overcharged ? '#6EE7B7' : '#E2E8F0');
    discGrad.addColorStop(0.88, '#F8FAFC');
    discGrad.addColorStop(1, '#CBD5E1');
    ctx.fillStyle = discGrad;
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // 3 dark machined cooling cutout holes around arbor
    ctx.fillStyle = '#1E293B';
    for (let k = 0; k < 3; k += 1) {
      const a = (k / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 4.8 * s, Math.sin(a) * 4.8 * s, 1.25 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Antique brass riveted center hub
    ctx.fillStyle = '#D4A048';
    ctx.beginPath();
    ctx.arc(0, 0, 3.1 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(0, 0, 1.1 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Optional subtle shape-hugging friendly green outline (preserves silhouette & hue identity)
  if (outlined) {
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.68)';
    ctx.lineWidth = 1.45;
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
    'drill',
    'bolas',
    'beam',
    'orbital',
    'siren',
    'chaff',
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
