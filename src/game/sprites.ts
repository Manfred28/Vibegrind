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
  | 'crimson_bolt';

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
  | 'boss_zeppelin'
  | 'boss_arachne'
  | 'boss_ignis'
  | 'boss_purrdition';

export interface UnitSpriteAsset {
  canvas: HTMLCanvasElement;
  hitFlash: HTMLCanvasElement;
  width: number;
  height: number;
  pivotX: number;
  pivotY: number;
  ready: boolean;
}

export interface SpriteAtlas {
  player: Record<ProjectileArchetype, HTMLCanvasElement>;
  playerOvercharged: Record<ProjectileArchetype, HTMLCanvasElement>;
  playerOutlined: Record<ProjectileArchetype, HTMLCanvasElement>;
  playerOverchargedOutlined: Record<ProjectileArchetype, HTMLCanvasElement>;
  enemy: Record<EnemyBulletStyle, HTMLCanvasElement>;
  enemyOutlined: Record<EnemyBulletStyle, HTMLCanvasElement>;
  units: Record<UnitSpriteKey, UnitSpriteAsset>;
}

const UNIT_SPRITE_MANIFEST: Record<
  UnitSpriteKey,
  { src: string; maxDim: number; pivotX: number; pivotY: number }
> = {
  player_barnaby: {
    src: './src/assets/images/dog_barnaby_player_1795831769523.jpg',
    maxDim: 256,
    pivotX: 0.5,
    pivotY: 0.42,
  },
  tabby_scout: {
    src: './src/assets/images/cat_tabby_scout_1795831762437.jpg',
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
  boss_zeppelin: {
    src: './src/assets/images/cat_boss_baron_1795831768647.jpg',
    maxDim: 480,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  spider_skitter: {
    src: './src/assets/images/spider_skitter_cat_1795944669194.jpg',
    maxDim: 256,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  spider_weaver: {
    src: './src/assets/images/spider_weaver_cat_1795944669742.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  spider_fang: {
    src: './src/assets/images/spider_fang_cat_1795944670751.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.56,
  },
  boss_arachne: {
    src: './src/assets/images/boss_arachne_matriarch_1795944672739.jpg',
    maxDim: 480,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  magma_lynx: {
    src: './src/assets/images/magma_lynx_cat_1796036791907.jpg',
    maxDim: 256,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  magma_tortie: {
    src: './src/assets/images/magma_tortie_cat_1796036795578.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  magma_caracal: {
    src: './src/assets/images/magma_caracal_cat_1796036794153.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.58,
  },
  boss_ignis: {
    src: './src/assets/images/boss_ignis_vulcan_1796036794978.jpg',
    maxDim: 480,
    pivotX: 0.5,
    pivotY: 0.52,
  },
  hell_imp: {
    src: './src/assets/images/hell_imp_cat_1796038182039.jpg',
    maxDim: 256,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  hell_gargoyle: {
    src: './src/assets/images/hell_gargoyle_cat_1796038184763.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.54,
  },
  hell_warlock: {
    src: './src/assets/images/hell_warlock_cat_1796038186390.jpg',
    maxDim: 288,
    pivotX: 0.5,
    pivotY: 0.56,
  },
  boss_purrdition: {
    src: './src/assets/images/boss_purrdition_1796038186541.jpg',
    maxDim: 480,
    pivotX: 0.5,
    pivotY: 0.52,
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
function processChromaKeySprite(
  img: HTMLImageElement,
  maxDim: number,
  target: UnitSpriteAsset
): void {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) return;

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
      // Remove green spill from semi-transparent edge pixels
      data[i + 1] = Math.min(g, maxRB);
    } else if (greenExcess > 5) {
      // Gently neutralize any faint green bounce on dark ink outlines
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

      // Check 4-neighbors for transparent background to kill any residual green fringe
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

  if (maxX <= minX || maxY <= minY) return;

  workCtx.putImageData(imageData, 0, 0);

  const pad = 2;
  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.min(w - cropX, maxX - minX + 1 + pad * 2);
  const cropH = Math.min(h - cropY, maxY - minY + 1 + pad * 2);

  const [trimmed, trimCtx] = makeRectCanvas(cropW, cropH);
  trimCtx.drawImage(workCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

  // Pre-bake pure white hit-flash silhouette canvas (zero runtime composite cost)
  const [flashCanvas, flashCtx] = makeRectCanvas(cropW, cropH);
  flashCtx.drawImage(trimmed, 0, 0);
  flashCtx.globalCompositeOperation = 'source-in';
  flashCtx.fillStyle = '#FFFFFF';
  flashCtx.fillRect(0, 0, cropW, cropH);
  flashCtx.globalCompositeOperation = 'source-over';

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

  return units;
}

function tracePlayerShapePath(
  ctx: CanvasRenderingContext2D,
  type: ProjectileArchetype,
  overcharged: boolean
): void {
  if (type === 'rivet') {
    ctx.beginPath();
    ctx.ellipse(0, 0, overcharged ? 9.5 : 7.5, overcharged ? 4.4 : 3.4, 0, 0, Math.PI * 2);
  } else if (type === 'flak') {
    ctx.beginPath();
    ctx.arc(0, 0, overcharged ? 7.6 : 6.2, 0, Math.PI * 2);
  } else if (type === 'flare') {
    ctx.beginPath();
    ctx.moveTo(9.5, 0);
    ctx.lineTo(-3.5, -4.8);
    ctx.lineTo(-7.5, 0);
    ctx.lineTo(-3.5, 4.8);
    ctx.closePath();
  } else if (type === 'arc') {
    ctx.beginPath();
    ctx.moveTo(10.5, 0);
    ctx.lineTo(0, -3.5);
    ctx.lineTo(-9.5, 0);
    ctx.lineTo(0, 3.5);
    ctx.closePath();
  } else if (type === 'napalm') {
    const hw = overcharged ? 8.2 : 7.0;
    const hh = overcharged ? 5.6 : 4.8;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, hw * 2, hh * 2, 3.2);
  } else if (type === 'glaive') {
    // 1930s twin-curved brass boomerang crescent
    const r = overcharged ? 10.5 : 8.8;
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.quadraticCurveTo(r * 0.2, -r * 0.88, -r * 0.85, -r * 0.65);
    ctx.quadraticCurveTo(-r * 0.2, -r * 0.12, -r * 0.85, r * 0.65);
    ctx.quadraticCurveTo(r * 0.2, r * 0.88, r, 0);
    ctx.closePath();
  } else if (type === 'mine') {
    // Riveted spherical sky-mine with 4 perimeter contact lugs
    const r = overcharged ? 8.0 : 6.6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  } else if (type === 'vortex') {
    // Copper-wound magnetic dynamo orb
    const r = overcharged ? 8.4 : 7.0;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  } else if (type === 'mortar') {
    // Heavy octagonal cast-iron slag crucible shell
    const r = overcharged ? 8.8 : 7.4;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
  } else if (type === 'soul_lance') {
    // Crystalline crimson-ivory piercing lance
    const len = overcharged ? 12.2 : 10.6;
    const w = overcharged ? 4.3 : 3.6;
    ctx.beginPath();
    ctx.moveTo(len, 0);
    ctx.lineTo(-1.5, -w);
    ctx.lineTo(-len * 0.85, 0);
    ctx.lineTo(-1.5, w);
    ctx.closePath();
  } else {
    const r = overcharged ? 9.5 : 8;
    ctx.beginPath();
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      const rad = i % 2 === 0 ? r : r * 0.62;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
  }
}

function bakePlayerStamp(
  type: ProjectileArchetype,
  overcharged: boolean,
  outlined: boolean
): HTMLCanvasElement {
  const size = overcharged ? 38 : 30;
  const [c, ctx] = makeCanvas(size);
  const cx = size / 2;
  const cy = size / 2;

  // Soft outer glow baked once (zero runtime shadowBlur cost!)
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cx - 1);
  if (overcharged) {
    glow.addColorStop(0, 'rgba(52, 211, 153, 0.92)');
    glow.addColorStop(0.45, 'rgba(245, 176, 65, 0.5)');
    glow.addColorStop(1, 'rgba(245, 176, 65, 0)');
  } else if (type === 'arc') {
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.9)');
    glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.35)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  } else if (type === 'flare') {
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
    glow.addColorStop(0.5, 'rgba(251, 146, 60, 0.42)');
    glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
  } else if (type === 'napalm') {
    glow.addColorStop(0, 'rgba(234, 88, 12, 0.92)');
    glow.addColorStop(0.55, 'rgba(185, 28, 28, 0.38)');
    glow.addColorStop(1, 'rgba(185, 28, 28, 0)');
  } else if (type === 'sawtooth') {
    glow.addColorStop(0, 'rgba(226, 232, 240, 0.85)');
    glow.addColorStop(0.5, 'rgba(212, 160, 72, 0.4)');
    glow.addColorStop(1, 'rgba(212, 160, 72, 0)');
  } else if (type === 'glaive') {
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
    glow.addColorStop(0.5, 'rgba(212, 160, 72, 0.44)');
    glow.addColorStop(1, 'rgba(212, 160, 72, 0)');
  } else if (type === 'mine') {
    glow.addColorStop(0, 'rgba(245, 158, 11, 0.88)');
    glow.addColorStop(0.55, 'rgba(180, 83, 9, 0.36)');
    glow.addColorStop(1, 'rgba(180, 83, 9, 0)');
  } else if (type === 'vortex') {
    glow.addColorStop(0, 'rgba(125, 211, 252, 0.92)');
    glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.4)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  } else if (type === 'mortar') {
    glow.addColorStop(0, 'rgba(253, 186, 116, 0.96)');
    glow.addColorStop(0.52, 'rgba(249, 115, 22, 0.48)');
    glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
  } else if (type === 'soul_lance') {
    glow.addColorStop(0, 'rgba(255, 228, 230, 0.96)');
    glow.addColorStop(0.5, 'rgba(244, 63, 94, 0.48)');
    glow.addColorStop(1, 'rgba(225, 29, 72, 0)');
  } else {
    glow.addColorStop(0, 'rgba(252, 211, 77, 0.9)');
    glow.addColorStop(0.5, 'rgba(217, 119, 6, 0.35)');
    glow.addColorStop(1, 'rgba(217, 119, 6, 0)');
  }

  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, cx - 1, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);

  if (type === 'rivet') {
    ctx.fillStyle = overcharged ? '#6EE7B7' : '#F5B041';
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.ellipse(1.5, 0, 4.8, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'flak') {
    ctx.fillStyle = overcharged ? '#34D399' : '#D97706';
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Brass canister cross-seam
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(4, 0);
    ctx.moveTo(0, -4);
    ctx.lineTo(0, 4);
    ctx.stroke();
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'flare') {
    ctx.fillStyle = overcharged ? '#FDE047' : '#FB923C';
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(2, 0, 4.2, 2.1, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'arc') {
    ctx.fillStyle = overcharged ? '#A7F3D0' : '#38BDF8';
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.5, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'napalm') {
    // Pressurized crimson-and-brass fuel drum with riveted bands and glowing wick tip
    const hw = overcharged ? 8.2 : 7.0;
    const hh = overcharged ? 5.6 : 4.8;
    ctx.fillStyle = overcharged ? '#10B981' : '#B91C1C';
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    // Antique brass end-bands
    ctx.fillStyle = '#EAB308';
    ctx.fillRect(-hw + 1.5, -hh, 2.2, hh * 2);
    ctx.fillRect(hw - 3.7, -hh, 2.2, hh * 2);
    // Specular canister highlight
    ctx.fillStyle = 'rgba(254, 243, 199, 0.72)';
    ctx.fillRect(-hw + 4.2, -hh + 1.2, hw * 2 - 8.4, 1.6);
    // Glowing incendiary wick spark at nose
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(hw + 1.2, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'glaive') {
    // Antique brass crescent boomerang with ivory bevel edge
    ctx.fillStyle = overcharged ? '#6EE7B7' : '#D4A048';
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(1.5, 0, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'mine') {
    // Clockwork Sky-Mine: gunmetal brass casing, 4 contact prongs, warm amber fuse core
    const r = overcharged ? 8.0 : 6.6;
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 2;
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r - 1), Math.sin(a) * (r - 1));
      ctx.lineTo(Math.cos(a) * (r + 3.2), Math.sin(a) * (r + 3.2));
      ctx.stroke();
    }
    ctx.fillStyle = overcharged ? '#10B981' : '#334155';
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#F5B041';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'vortex') {
    // Magneto-Snare: copper-wound dynamo sphere with cobalt electric core
    const r = overcharged ? 8.4 : 7.0;
    ctx.fillStyle = overcharged ? '#34D399' : '#0284C7';
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.92, r * 0.42, 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.92, r * 0.42, -0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#F0F9FF';
    ctx.beginPath();
    ctx.arc(0, 0, 2.7, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'mortar') {
    // Heavy cast-iron slag crucible shell with glowing molten fissures
    ctx.fillStyle = overcharged ? '#059669' : '#292524';
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = overcharged ? '#A7F3D0' : '#FB923C';
    ctx.lineWidth = 1.65;
    ctx.stroke();
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(0, 0, overcharged ? 4.8 : 4.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'soul_lance') {
    // Faceted crimson-ivory soul crystal spear
    ctx.fillStyle = overcharged ? '#34D399' : '#F43F5E';
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.strokeStyle = '#FFE4E6';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(7.4, 0);
    ctx.lineTo(-1, -1.7);
    ctx.lineTo(-6.2, 0);
    ctx.lineTo(-1, 1.7);
    ctx.closePath();
    ctx.fill();
  } else {
    // Sawtooth steel disc
    ctx.fillStyle = overcharged ? '#6EE7B7' : '#E2E8F0';
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.fill();
    ctx.fillStyle = '#D4A048';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Optional subtle shape-hugging friendly green outline (preserves silhouette & hue identity)
  if (outlined) {
    tracePlayerShapePath(ctx, type, overcharged);
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.62)';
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
  } else if (
    style === 'magenta_needle' ||
    style === 'crystal_fang' ||
    style === 'slag_shard' ||
    style === 'bone_lance'
  ) {
    ctx.beginPath();
    ctx.moveTo(9.8, 0);
    ctx.lineTo(-3, -4.1);
    ctx.lineTo(-7.8, 0);
    ctx.lineTo(-3, 4.1);
    ctx.closePath();
  } else if (style === 'crimson_bolt') {
    ctx.beginPath();
    ctx.arc(0, 0, 5.8, 0, Math.PI * 2);
  } else if (style === 'amber_yarn' || style === 'silk_bolus') {
    ctx.beginPath();
    ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
  } else if (style === 'magma_glob') {
    ctx.beginPath();
    ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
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
  } else if (style === 'amber_yarn') {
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
  } else if (style === 'amber_yarn') {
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

  // Optional subtle shape-hugging hostile red outline
  if (outlined) {
    traceEnemyShapePath(ctx, style);
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.74)';
    ctx.lineWidth = 1.55;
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
  };

  const units = createUnitSprites();

  return {
    player,
    playerOvercharged,
    playerOutlined,
    playerOverchargedOutlined,
    enemy,
    enemyOutlined,
    units,
  };
}
