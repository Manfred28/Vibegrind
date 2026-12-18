/**
 * Combat backdrops reuse the campaign-map paintings, which contain painted biplanes, airships and
 * towers that read as gameplay units. In combat we draw a cached, heavily blurred and desaturated
 * copy instead (DESIGN_BIBLE §2.3: the sky arena is calm and never competes with the action).
 * Built once per image with a downsample/upsample blur so it works without `ctx.filter`.
 */
const calmBackdropCache = new WeakMap<CanvasImageSource, HTMLCanvasElement>();
const CALM_BACKDROP_DOWNSAMPLE = 7;
const CALM_BACKDROP_DESATURATE = 0.55;

export function getCalmBackdrop(image: CanvasImageSource & { width: number; height: number }): CanvasImageSource {
  const cached = calmBackdropCache.get(image);
  if (cached) return cached;
  if (typeof document === 'undefined' || !image.width || !image.height) return image;
  const w = Math.max(1, Math.round(image.width / CALM_BACKDROP_DOWNSAMPLE));
  const h = Math.max(1, Math.round(image.height / CALM_BACKDROP_DOWNSAMPLE));
  const small = document.createElement('canvas');
  small.width = w;
  small.height = h;
  const sctx = small.getContext('2d');
  const out = document.createElement('canvas');
  out.width = Math.min(1280, image.width);
  out.height = Math.round(out.width * (image.height / image.width));
  const octx = out.getContext('2d');
  if (!sctx || !octx) return image;
  sctx.imageSmoothingEnabled = true;
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(image, 0, 0, w, h);
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(small, 0, 0, out.width, out.height);
  // Pull colour out so painted props can't masquerade as enemy silhouettes
  octx.globalCompositeOperation = 'saturation';
  octx.fillStyle = `rgba(128, 128, 128, ${CALM_BACKDROP_DESATURATE})`;
  octx.fillRect(0, 0, out.width, out.height);
  octx.globalCompositeOperation = 'source-over';
  calmBackdropCache.set(image, out);
  return out;
}
