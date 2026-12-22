/**
 * Combat backdrops reuse the bespoke act and Endless Dark paintings.
 * To keep bullets, warning markers and enemies readable without destroying the art with blur,
 * we render a cached crisp copy with mild desaturation (20%) plus targeted feathered shadows
 * only over specific painted airships/biplanes that could masquerade as live enemies.
 */
const calmBackdropCache = new WeakMap<CanvasImageSource, HTMLCanvasElement>();
const CALM_BACKDROP_DESATURATE = 0.2;
const CALM_BACKDROP_MAX_WIDTH = 1600;

interface PaintedDecoyMask {
  /** Normalized center X (0..1 of image width) */
  cx: number;
  /** Normalized center Y (0..1 of image height) */
  cy: number;
  /** Normalized horizontal radius */
  rx: number;
  /** Normalized vertical radius */
  ry: number;
  /** Peak shadow alpha at center of the painted decoy */
  alpha: number;
  /** Optional dark wash RGB matching the local sky/cavern tone */
  rgb: string;
}

const BACKDROP_DECOY_MASKS: ReadonlyArray<{
  match: string;
  masks: ReadonlyArray<PaintedDecoyMask>;
}> = [
  {
    // Act 1 Twilight Airspace: subdue the floating airships in the upper sky and the bright parked biplane on the left tower
    match: 'bg_act1_twilight',
    masks: [
      { cx: 0.285, cy: 0.125, rx: 0.085, ry: 0.06, alpha: 0.62, rgb: '18, 22, 36' },
      { cx: 0.47, cy: 0.168, rx: 0.042, ry: 0.03, alpha: 0.5, rgb: '20, 24, 40' },
      { cx: 0.34, cy: 0.77, rx: 0.055, ry: 0.048, alpha: 0.52, rgb: '14, 16, 26' },
    ],
  },
  {
    // Act 2 Cinder Caverns: subdue the illuminated floating zeppelin right in the lower-mid combat lane
    match: 'bg_act2_caverns',
    masks: [
      { cx: 0.465, cy: 0.625, rx: 0.105, ry: 0.13, alpha: 0.68, rgb: '14, 10, 26' },
    ],
  },
  {
    // Act 3 Molten Core: subdue the two moored zeppelins on the upper-right ridge
    match: 'bg_act3_molten',
    masks: [
      { cx: 0.625, cy: 0.225, rx: 0.115, ry: 0.08, alpha: 0.6, rgb: '16, 10, 9' },
    ],
  },
  {
    // Endless Dark Stratum II (Twilight Echoes): subdue floating biplanes so they never read as incoming fighters
    match: 'bg_dark_stratum2_twilight_echoes',
    masks: [
      { cx: 0.77, cy: 0.75, rx: 0.18, ry: 0.17, alpha: 0.64, rgb: '7, 9, 20' },
      { cx: 0.575, cy: 0.695, rx: 0.075, ry: 0.075, alpha: 0.62, rgb: '7, 9, 20' },
      { cx: 0.365, cy: 0.73, rx: 0.085, ry: 0.07, alpha: 0.62, rgb: '7, 9, 20' },
      { cx: 0.56, cy: 0.255, rx: 0.06, ry: 0.06, alpha: 0.58, rgb: '9, 10, 22' },
      { cx: 0.075, cy: 0.17, rx: 0.085, ry: 0.09, alpha: 0.58, rgb: '7, 9, 20' },
    ],
  },
];

function findDecoyMasks(image: CanvasImageSource): ReadonlyArray<PaintedDecoyMask> | null {
  const src =
    typeof (image as { currentSrc?: unknown }).currentSrc === 'string' &&
    (image as { currentSrc: string }).currentSrc
      ? (image as { currentSrc: string }).currentSrc
      : typeof (image as { src?: unknown }).src === 'string'
        ? (image as { src: string }).src
        : '';
  if (!src) return null;
  for (const entry of BACKDROP_DECOY_MASKS) {
    if (src.includes(entry.match)) {
      return entry.masks;
    }
  }
  return null;
}

export function getCalmBackdrop(
  image: CanvasImageSource & { width: number; height: number }
): CanvasImageSource {
  const cached = calmBackdropCache.get(image);
  if (cached) return cached;
  if (typeof document === 'undefined' || !image.width || !image.height) return image;

  const out = document.createElement('canvas');
  out.width = Math.min(CALM_BACKDROP_MAX_WIDTH, image.width);
  out.height = Math.round(out.width * (image.height / image.width));
  const octx = out.getContext('2d');
  if (!octx) return image;

  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  // Draw sharp full-detail art (no blur)
  octx.drawImage(image, 0, 0, out.width, out.height);

  // Mild 20% desaturation preserves rich palette while letting emissive bullets & enemies lead
  octx.globalCompositeOperation = 'saturation';
  octx.fillStyle = `rgba(128, 128, 128, ${CALM_BACKDROP_DESATURATE})`;
  octx.fillRect(0, 0, out.width, out.height);
  octx.globalCompositeOperation = 'source-over';

  // Locally darken only painted airships/biplanes that could be mistaken for enemies
  const masks = findDecoyMasks(image);
  if (masks) {
    for (const m of masks) {
      const mx = m.cx * out.width;
      const my = m.cy * out.height;
      const rx = m.rx * out.width;
      const ry = m.ry * out.height;
      octx.save();
      octx.translate(mx, my);
      octx.scale(1, ry / Math.max(1, rx));
      const grad = octx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
      grad.addColorStop(0, `rgba(${m.rgb}, ${m.alpha.toFixed(2)})`);
      grad.addColorStop(0.6, `rgba(${m.rgb}, ${(m.alpha * 0.55).toFixed(2)})`);
      grad.addColorStop(1, `rgba(${m.rgb}, 0)`);
      octx.fillStyle = grad;
      octx.beginPath();
      octx.arc(0, 0, rx, 0, Math.PI * 2);
      octx.fill();
      octx.restore();
    }
  }

  calmBackdropCache.set(image, out);
  return out;
}
