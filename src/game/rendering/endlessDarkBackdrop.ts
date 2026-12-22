import { WORLD_H, WORLD_W } from '../engineState';
import type { EngineWorldState } from '../engineState';
import type { BiomeBackgroundAsset, SpriteAtlas } from '../sprites';
import { getCalmBackdrop } from './calmBackdrop';

type EndlessBand = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

interface EyeSpec {
  x: number;
  y: number;
  rx: number;
  ry: number;
  tilt: number;
  minBand: 7 | 8 | 10;
  phase: number;
}

interface WhiskerSpec {
  side: -1 | 1;
  rootX: number;
  rootY: number;
  tipX: number;
  tipY: number;
  archY: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  thickness: number;
  beads: ReadonlyArray<number>;
}

interface NebulaPatchSpec {
  baseX: number;
  baseY: number;
  rx: number;
  ry: number;
  tilt: number;
  driftY: number;
  driftX: number;
  primaryRgb: string;
  accentRgb: string;
  alpha: number;
  phase: number;
}

const NEBULA_PATCHES: ReadonlyArray<NebulaPatchSpec> = [
  {
    baseX: 220,
    baseY: 140,
    rx: 270,
    ry: 155,
    tilt: -0.24,
    driftY: 7.5,
    driftX: 2.1,
    primaryRgb: '78, 134, 224',
    accentRgb: '124, 188, 228',
    alpha: 0.16,
    phase: 0.4,
  },
  {
    baseX: 960,
    baseY: 310,
    rx: 300,
    ry: 170,
    tilt: 0.31,
    driftY: 6.2,
    driftX: -1.8,
    primaryRgb: '132, 108, 214',
    accentRgb: '196, 152, 222',
    alpha: 0.15,
    phase: 1.9,
  },
  {
    baseX: 540,
    baseY: 620,
    rx: 330,
    ry: 150,
    tilt: -0.14,
    driftY: 5.4,
    driftX: 1.4,
    primaryRgb: '64, 168, 198',
    accentRgb: '126, 206, 214',
    alpha: 0.14,
    phase: 3.3,
  },
  {
    baseX: 1050,
    baseY: 840,
    rx: 265,
    ry: 140,
    tilt: -0.35,
    driftY: 6.8,
    driftX: -2.2,
    primaryRgb: '82, 124, 212',
    accentRgb: '166, 156, 232',
    alpha: 0.14,
    phase: 2.6,
  },
];

const COSMIC_STAR_DUST: ReadonlyArray<{
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
  warm: boolean;
}> = Array.from({ length: 38 }, (_, idx) => {
  const hx = ((idx * 179 + 47) % 100) / 100;
  const hy = ((idx * 263 + 91) % 100) / 100;
  return {
    x: 24 + hx * (WORLD_W - 48),
    y: hy * WORLD_H,
    r: idx % 5 === 0 ? 1.55 : idx % 2 === 0 ? 1.15 : 0.85,
    speed: 2.8 + (idx % 6) * 1.3,
    phase: idx * 1.37,
    warm: idx % 4 === 0,
  };
});

/**
 * Three pairs of sweeping bioluminescent feline whiskers curving out from the
 * cosmic void flanks, gently undulating through starlight with tiny lure-beads.
 */
const ANGLER_CAT_WHISKERS: ReadonlyArray<WhiskerSpec> = [
  // Left cheek whiskers (upper, mid, lower)
  {
    side: -1,
    rootX: -12,
    rootY: 232,
    tipX: 214,
    tipY: 262,
    archY: -34,
    swayAmp: 9,
    swaySpeed: 0.72,
    phase: 0.2,
    thickness: 1.35,
    beads: [0.46, 0.76, 0.96],
  },
  {
    side: -1,
    rootX: -14,
    rootY: 348,
    tipX: 246,
    tipY: 344,
    archY: -18,
    swayAmp: 11,
    swaySpeed: 0.62,
    phase: 1.5,
    thickness: 1.5,
    beads: [0.38, 0.7, 0.98],
  },
  {
    side: -1,
    rootX: -10,
    rootY: 468,
    tipX: 204,
    tipY: 432,
    archY: 26,
    swayAmp: 8.5,
    swaySpeed: 0.81,
    phase: 2.8,
    thickness: 1.15,
    beads: [0.52, 0.84],
  },
  // Right cheek whiskers (upper, mid, lower)
  {
    side: 1,
    rootX: WORLD_W + 12,
    rootY: 232,
    tipX: WORLD_W - 214,
    tipY: 262,
    archY: -34,
    swayAmp: 9,
    swaySpeed: 0.72,
    phase: 0.9,
    thickness: 1.35,
    beads: [0.46, 0.76, 0.96],
  },
  {
    side: 1,
    rootX: WORLD_W + 14,
    rootY: 348,
    tipX: WORLD_W - 246,
    tipY: 344,
    archY: -18,
    swayAmp: 11,
    swaySpeed: 0.62,
    phase: 2.2,
    thickness: 1.5,
    beads: [0.38, 0.7, 0.98],
  },
  {
    side: 1,
    rootX: WORLD_W + 10,
    rootY: 468,
    tipX: WORLD_W - 204,
    tipY: 432,
    archY: 26,
    swayAmp: 8.5,
    swaySpeed: 0.81,
    phase: 3.5,
    thickness: 1.15,
    beads: [0.52, 0.84],
  },
];

const ELDRITCH_EYES: ReadonlyArray<EyeSpec> = [
  // Primary upper pair (awakens at Band 7: Depths 31–35 · Stratum IV Sanctum Ruin)
  { x: 168, y: 122, rx: 30, ry: 10.5, tilt: 0.24, minBand: 7, phase: 0.0 },
  { x: WORLD_W - 168, y: 122, rx: 30, ry: 10.5, tilt: -0.24, minBand: 7, phase: 1.9 },
  // Secondary mid-flank watching pair (awakens at Band 8: Depths 36–40 · precipice of Event Horizon)
  { x: 96, y: 214, rx: 21, ry: 7.2, tilt: 0.38, minBand: 8, phase: 3.1 },
  { x: WORLD_W - 96, y: 214, rx: 21, ry: 7.2, tilt: -0.38, minBand: 8, phase: 4.5 },
  // Lower peripheral Event Horizon pair (awakens at Band 10: Depths 46–50 · full golden 6-eyed crown)
  { x: 128, y: WORLD_H - 128, rx: 19, ry: 6.4, tilt: -0.3, minBand: 10, phase: 2.4 },
  { x: WORLD_W - 128, y: WORLD_H - 128, rx: 19, ry: 6.4, tilt: 0.3, minBand: 10, phase: 5.2 },
];

function drawPaintedBackdropLayer(
  ctx: CanvasRenderingContext2D,
  asset: BiomeBackgroundAsset | undefined,
  alpha: number,
  parallaxX: number,
  parallaxY: number,
  zoom: number,
  extraBleedX = 0,
  extraBleedY = 0
): void {
  if (!asset?.ready || alpha <= 0.005) return;
  const bleedX = 44 + extraBleedX + (zoom - 1) * WORLD_W * 0.5;
  const bleedY = 32 + extraBleedY + (zoom - 1) * WORLD_H * 0.5;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(
    getCalmBackdrop(asset.image),
    -bleedX + parallaxX,
    -bleedY + parallaxY,
    WORLD_W + bleedX * 2,
    WORLD_H + bleedY * 2
  );
  ctx.restore();
}

/**
 * Subtle rotating celestial brass astrolabe arcs drifting in open space,
 * echoing the floating orbital relics referenced in Endless Dark radio chatter.
 */
function drawCelestialAstrolabeRings(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  t: number,
  alpha: number,
  ringRgb: string,
  ringCount: number,
  breath: number
): void {
  if (alpha <= 0.006) return;
  ctx.save();
  ctx.translate(cx, cy);
  for (let r = 0; r < ringCount; r += 1) {
    const rx = 190 + r * 98 + breath * (2.2 + r * 0.7);
    const ry = 114 + r * 58 + breath * (1.6 + r * 0.45);
    const rot = (r % 2 === 0 ? 1 : -1) * t * (0.026 - r * 0.005);
    const ringAlpha = Math.max(0.01, alpha * (1 - r * 0.22));

    ctx.save();
    ctx.rotate(rot);
    ctx.strokeStyle = `rgba(${ringRgb}, ${ringAlpha.toFixed(3)})`;
    ctx.lineWidth = r === 0 ? 1.0 : 0.85;
    ctx.setLineDash(r === 1 ? [14, 18] : r === 2 ? [6, 14] : []);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Small cardinal astrolabe tick dots along outer ring
    if (r === 0 || r === 2) {
      ctx.setLineDash([]);
      ctx.fillStyle = `rgba(${ringRgb}, ${(ringAlpha * 1.45).toFixed(3)})`;
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rx, Math.sin(a) * ry, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function drawAnglerCatWhiskers(
  ctx: CanvasRenderingContext2D,
  t: number,
  alpha: number,
  lineRgb: string,
  lureRgb: string
): void {
  if (alpha <= 0.008) return;

  ctx.save();
  ctx.lineCap = 'round';
  for (const w of ANGLER_CAT_WHISKERS) {
    const sway1 = Math.sin(t * w.swaySpeed + w.phase) * w.swayAmp;
    const sway2 = Math.cos(t * w.swaySpeed * 0.78 + w.phase) * (w.swayAmp * 0.55);

    const cp1x = w.rootX + (w.tipX - w.rootX) * 0.36;
    const cp1y = w.rootY + w.archY + sway1 * 0.5;
    const cp2x = w.rootX + (w.tipX - w.rootX) * 0.74;
    const cp2y = w.tipY + w.archY * 0.35 + sway1;
    const endX = w.tipX + w.side * sway2 * 0.45;
    const endY = w.tipY + sway1 * 1.18;

    const grad = ctx.createLinearGradient(w.rootX, w.rootY, endX, endY);
    grad.addColorStop(0, `rgba(${lineRgb}, ${(alpha * 0.92).toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(${lureRgb}, ${(alpha * 0.65).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${lureRgb}, 0.04)`);

    ctx.strokeStyle = grad;
    ctx.lineWidth = w.thickness;
    ctx.beginPath();
    ctx.moveTo(w.rootX, w.rootY);
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, endX, endY);
    ctx.stroke();

    // Starlight pearl-beads drifting along each cosmic whisker
    for (let b = 0; b < w.beads.length; b += 1) {
      const u = w.beads[b];
      const inv = 1 - u;
      const bx =
        inv * inv * inv * w.rootX +
        3 * inv * inv * u * cp1x +
        3 * inv * u * u * cp2x +
        u * u * u * endX;
      const by =
        inv * inv * inv * w.rootY +
        3 * inv * inv * u * cp1y +
        3 * inv * u * u * cp2y +
        u * u * u * endY;
      const pulse = 0.65 + 0.35 * Math.sin(t * 2.1 + w.phase + b * 1.7);
      const beadAlpha = alpha * (b === w.beads.length - 1 ? 1.15 : 0.78) * pulse;
      const r = b === w.beads.length - 1 ? 2.1 : 1.45;

      const glow = ctx.createRadialGradient(bx, by, 0.4, bx, by, r * 3.8);
      glow.addColorStop(0, `rgba(${lureRgb}, ${Math.min(0.65, beadAlpha).toFixed(3)})`);
      glow.addColorStop(1, `rgba(${lureRgb}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(bx, by, r * 3.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 250, 236, ${Math.min(0.75, beadAlpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Draws the overarching cosmic anglerfish dorsal illicium stalk and swaying
 * bioluminescent star-lantern esca along the upper rim (strictly peripheral so
 * it frames combat without obscuring player/enemy projectiles).
 */
function drawAnglerLure(
  ctx: CanvasRenderingContext2D,
  t: number,
  alpha: number,
  lineRgb: string,
  lureRgb: string,
  coreHex: string
): void {
  if (alpha <= 0.008) return;

  const swayX = Math.sin(t * 0.68) * 18;
  const bobY = Math.cos(t * 1.12) * 5;
  const rootX = WORLD_W * 0.5 - 32;
  const rootY = -14;
  const bulbX = WORLD_W * 0.5 + 10 + swayX;
  const bulbY = 66 + bobY;

  ctx.save();
  ctx.lineCap = 'round';

  // Curved translucent dorsal lure-stalk
  ctx.strokeStyle = `rgba(${lineRgb}, ${(alpha * 0.75).toFixed(3)})`;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(rootX, rootY);
  ctx.bezierCurveTo(
    rootX + 44 + swayX * 0.3,
    10,
    bulbX + 26,
    24,
    bulbX,
    bulbY - 9
  );
  ctx.stroke();

  // Soft bioluminescent esca halo
  const pulse = 0.84 + 0.16 * Math.sin(t * 2.3);
  const haloR = 46 * pulse;
  const halo = ctx.createRadialGradient(bulbX, bulbY, 2, bulbX, bulbY, haloR);
  halo.addColorStop(0, `rgba(${lureRgb}, ${(alpha * 0.72 * pulse).toFixed(3)})`);
  halo.addColorStop(0.42, `rgba(${lureRgb}, ${(alpha * 0.24 * pulse).toFixed(3)})`);
  halo.addColorStop(1, `rgba(${lureRgb}, 0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(bulbX, bulbY, haloR, 0, Math.PI * 2);
  ctx.fill();

  // Teardrop esca star-lantern bulb
  ctx.beginPath();
  ctx.moveTo(bulbX, bulbY - 10);
  ctx.bezierCurveTo(bulbX + 7.5, bulbY - 1, bulbX + 6.5, bulbY + 10, bulbX, bulbY + 11);
  ctx.bezierCurveTo(bulbX - 6.5, bulbY + 10, bulbX - 7.5, bulbY - 1, bulbX, bulbY - 10);
  ctx.closePath();
  ctx.fillStyle = `rgba(${lureRgb}, ${(alpha * 0.88).toFixed(3)})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(255, 251, 235, ${(alpha * 0.72).toFixed(3)})`;
  ctx.lineWidth = 1.0;
  ctx.stroke();

  // Incandescent inner core drop
  ctx.globalAlpha = Math.min(0.85, alpha * 1.15);
  ctx.fillStyle = coreHex;
  ctx.beginPath();
  ctx.arc(bulbX, bulbY + 1.5, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Tiny drifting stardust lure embers
  for (let i = 0; i < 3; i += 1) {
    const ph = (t * 0.55 + i * 0.33) % 1;
    const sx = bulbX + Math.sin(t * 1.8 + i * 2.4) * (10 + ph * 14);
    const sy = bulbY + 8 + ph * 26;
    const sa = Math.sin(ph * Math.PI) * alpha * 0.55;
    ctx.fillStyle = `rgba(${lureRgb}, ${sa.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.4 - ph * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawFelineEarFinHints(
  ctx: CanvasRenderingContext2D,
  alpha: number,
  lineRgb: string,
  breath: number
): void {
  if (alpha <= 0.008) return;
  ctx.save();
  ctx.strokeStyle = `rgba(${lineRgb}, ${alpha.toFixed(3)})`;
  ctx.lineWidth = 1.25;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Left tufted feline ear-fin silhouette emerging at upper-left corner
  ctx.beginPath();
  ctx.moveTo(126, 94 + breath * 2);
  ctx.quadraticCurveTo(148, 34, 186, 12 + breath * 1.5);
  ctx.quadraticCurveTo(228, 44, 266, 74 + breath * 2);
  ctx.stroke();

  // Right tufted feline ear-fin silhouette emerging at upper-right corner
  ctx.beginPath();
  ctx.moveTo(WORLD_W - 126, 94 + breath * 2);
  ctx.quadraticCurveTo(WORLD_W - 148, 34, WORLD_W - 186, 12 + breath * 1.5);
  ctx.quadraticCurveTo(WORLD_W - 228, 44, WORLD_W - 266, 74 + breath * 2);
  ctx.stroke();

  ctx.restore();
}

function drawEldritchEye(
  ctx: CanvasRenderingContext2D,
  eye: EyeSpec,
  t: number,
  alpha: number,
  rimRgb: string,
  irisRgb: string,
  gazeX: number,
  gazeY: number
): void {
  if (alpha <= 0.005) return;

  // Slow, eerie intermittent blink (briefly narrows every ~11s)
  const blinkCycle = (t * 0.09 + eye.phase * 0.37) % 1;
  const blinkAperture =
    blinkCycle > 0.93
      ? Math.max(0.14, Math.abs(Math.cos(((blinkCycle - 0.93) / 0.07) * Math.PI)))
      : 1;

  const rx = eye.rx;
  const ry = eye.ry * blinkAperture;

  ctx.save();
  ctx.translate(eye.x, eye.y);
  ctx.rotate(eye.tilt);

  // Subtle recessed sclera halo
  const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, rx * 1.35);
  halo.addColorStop(0, `rgba(${irisRgb}, ${(alpha * 0.24).toFixed(3)})`);
  halo.addColorStop(1, `rgba(${irisRgb}, 0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 1.35, Math.max(4, ry * 1.9), 0, 0, Math.PI * 2);
  ctx.fill();

  // Almond lid contour
  ctx.beginPath();
  ctx.moveTo(-rx, 0);
  ctx.quadraticCurveTo(0, -ry * 1.55, rx, 0);
  ctx.quadraticCurveTo(0, ry * 1.55, -rx, 0);
  ctx.closePath();
  ctx.fillStyle = `rgba(3, 3, 8, ${Math.min(0.76, alpha * 1.45).toFixed(3)})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(${rimRgb}, ${(alpha * 0.85).toFixed(3)})`;
  ctx.lineWidth = 1.05;
  ctx.stroke();

  // Delicate outer brow echo line
  ctx.beginPath();
  ctx.moveTo(-rx * 0.82, -ry * 0.85 - 4);
  ctx.quadraticCurveTo(0, -ry * 1.9 - 5, rx * 0.82, -ry * 0.85 - 4);
  ctx.strokeStyle = `rgba(${rimRgb}, ${(alpha * 0.34).toFixed(3)})`;
  ctx.lineWidth = 0.75;
  ctx.stroke();

  // Feline vertical slit pupil subtly tracking player's position
  if (ry > 2.2) {
    const slitH = Math.min(ry * 0.86, rx * 0.34);
    ctx.beginPath();
    ctx.moveTo(gazeX, gazeY - slitH);
    ctx.quadraticCurveTo(gazeX + 2.3, gazeY, gazeX, gazeY + slitH);
    ctx.quadraticCurveTo(gazeX - 2.3, gazeY, gazeX, gazeY - slitH);
    ctx.closePath();
    ctx.fillStyle = `rgba(${irisRgb}, ${(alpha * 0.94).toFixed(3)})`;
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Renders The Endless Dark combat backdrop across 10 five-stage cosmic bands
 * (Depths 1–50), synchronized with each 5-stage row revealed on the Campaign Map.
 *
 * Pure outer space (zero rocks/caverns): drifting starfields, watercolor nebulae,
 * antique-brass orbital astrolabes, derelict airship wreckage, volcanic space shrapnel,
 * and ruined gothic spires — keeping the Abyssal Angler-Catfish concealed until the very
 * deep strata (subtle comet threads at Band 4 -> lone dangling ghost-teal lure at Band 6
 * -> shadowed ears & watching feline eyes at Bands 7–8 -> full Event Horizon Maw at Bands 9–10).
 *
 * Strictly preserves a calm, ultra-dark open center so enemy bullets and laser
 * telegraphs pop with razor-sharp contrast at every depth.
 */
export function renderEndlessDarkArenaBackdrop(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas?: SpriteAtlas
): void {
  const depth = Math.max(1, Math.min(50, world.activeStage?.endlessDepth ?? 1));
  const band = Math.min(10, Math.floor((depth - 1) / 5) + 1) as EndlessBand;
  const withinBand = ((depth - 1) % 5) / 4; // 0..1 smooth progression inside each 5-stage band
  const t = world.stageElapsedSec;
  const breath = Math.sin(t * 0.42);
  const cx = WORLD_W * 0.5;
  const cy = WORLD_H * 0.5;

  // Gentle player parallax + orbital drift so the cosmic void feels bottomless
  const normX = (world.player.x / WORLD_W - 0.5) * 2;
  const normY = (world.player.y / WORLD_H - 0.5) * 2;
  const parallaxX = -normX * 14 + Math.sin(t * 0.16) * 6;
  const parallaxY = -normY * 9 + Math.cos(t * 0.13) * 4;

  const ab = world.arenaBounds;
  const fillMinX = Math.min(0, ab.minX);
  const fillMinY = Math.min(0, ab.minY);
  const fillMaxX = Math.max(WORLD_W, ab.maxX);
  const fillMaxY = Math.max(WORLD_H, ab.maxY);
  const fillW = fillMaxX - fillMinX;
  const fillH = fillMaxY - fillMinY;
  const extraBleedX = Math.max(0, -ab.minX, ab.maxX - WORLD_W);
  const extraBleedY = Math.max(0, -ab.minY, ab.maxY - WORLD_H);

  // 1. Progressive 10-Band Outer-Space Base Gradient (zero-flash fallback + depth foundation)
  const baseGrad = ctx.createRadialGradient(
    cx + parallaxX * 0.35,
    cy + parallaxY * 0.35,
    24,
    cx,
    cy,
    Math.max(WORLD_W, fillW) * 0.78
  );
  if (band <= 2) {
    baseGrad.addColorStop(0, band === 1 ? '#182442' : '#141D39');
    baseGrad.addColorStop(0.54, '#0E152B');
    baseGrad.addColorStop(1, '#070B18');
  } else if (band <= 4) {
    baseGrad.addColorStop(0, band === 3 ? '#121632' : '#0E1229');
    baseGrad.addColorStop(0.54, '#0A0D20');
    baseGrad.addColorStop(1, '#050713');
  } else if (band <= 6) {
    baseGrad.addColorStop(0, band === 5 ? '#0A1522' : '#08101B');
    baseGrad.addColorStop(0.55, '#060C15');
    baseGrad.addColorStop(1, '#03050B');
  } else if (band <= 8) {
    baseGrad.addColorStop(0, band === 7 ? '#0D091B' : '#0A0716');
    baseGrad.addColorStop(0.55, '#060510');
    baseGrad.addColorStop(1, '#020208');
  } else {
    baseGrad.addColorStop(0, band === 9 ? '#080610' : '#05040A');
    baseGrad.addColorStop(0.52, '#05040B');
    baseGrad.addColorStop(1, '#020205');
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(fillMinX, fillMinY, fillW, fillH);

  // 2. Iterative Rock-Free Outer-Space Painted Backdrops (one bespoke atmosphere per Stratum;
  //    Angler-Catfish Maw strictly withheld until Stratum V: Depths 41–50!)
  const backdrops = atlas?.endlessDarkBackdrops;
  const slowZoom = 1.0 + Math.sin(t * 0.21) * 0.014;
  const drawLayer = (
    asset: BiomeBackgroundAsset | undefined,
    alpha: number,
    px: number,
    py: number,
    z: number
  ) => drawPaintedBackdropLayer(ctx, asset, alpha, px, py, z, extraBleedX, extraBleedY);
  if (backdrops) {
    if (band === 1) {
      // Depths 1–5 (Stratum I): Bespoke Outer Rim perimeter astrolabes & calm midnight center
      drawLayer(
        backdrops.open_space,
        0.84,
        parallaxX * 0.8,
        parallaxY * 0.8,
        slowZoom
      );
    } else if (band === 2) {
      drawLayer(backdrops.open_space, 0.54 - withinBand * 0.28, parallaxX * 0.82, parallaxY * 0.82, slowZoom);
      drawLayer(backdrops.outer_rim_deep, 0.38 + withinBand * 0.24, parallaxX * 0.88, parallaxY * 0.88, slowZoom + 0.008);
      if (withinBand > 0.2) {
        drawLayer(backdrops.twilight_echoes, (withinBand - 0.2) * 0.22, parallaxX * 0.9, parallaxY * 0.9, slowZoom + 0.012);
      }
    } else if (band === 3) {
      drawLayer(backdrops.twilight_echoes, 0.80, parallaxX * 0.9, parallaxY * 0.9, slowZoom + 0.006);
    } else if (band === 4) {
      drawLayer(backdrops.twilight_echoes, 0.80 - withinBand * 0.22, parallaxX * 0.94, parallaxY * 0.94, slowZoom + 0.016);
      drawLayer(backdrops.smoldering_abyss, 0.08 + withinBand * 0.24, parallaxX * 0.98, parallaxY * 0.98, slowZoom + 0.01);
    } else if (band === 5) {
      drawLayer(backdrops.smoldering_abyss, 0.80, parallaxX, parallaxY, slowZoom);
    } else if (band === 6) {
      drawLayer(backdrops.smoldering_abyss, 0.78 - withinBand * 0.22, parallaxX * 1.02, parallaxY * 1.02, slowZoom + 0.016);
      drawLayer(backdrops.sanctum_ruin, 0.08 + withinBand * 0.24, parallaxX * 1.04, parallaxY * 1.04, slowZoom + 0.01);
    } else if (band === 7) {
      drawLayer(backdrops.sanctum_ruin, 0.80, parallaxX * 1.04, parallaxY * 1.04, slowZoom + 0.008);
    } else if (band === 8) {
      drawLayer(backdrops.sanctum_ruin, 0.84, parallaxX * 1.06, parallaxY * 1.06, slowZoom + 0.022);
    } else if (band === 9) {
      drawLayer(backdrops.angler_maw, 0.82, parallaxX * 1.08, parallaxY * 1.08, slowZoom + 0.008);
    } else {
      drawLayer(backdrops.angler_maw, 0.86 + withinBand * 0.04, parallaxX * 1.1, parallaxY * 1.1, slowZoom + 0.02);
    }
  }

  // 2b. 10-Band Deeper-Darkish Scrim (progressively darker every 5 stages; keeps bullets razor-sharp!)
  const scrimByBand: Record<EndlessBand, string> = {
    1: 'rgba(8, 12, 26, 0.34)',
    2: 'rgba(8, 11, 24, 0.38)',
    3: 'rgba(9, 8, 22, 0.44)',
    4: 'rgba(8, 7, 20, 0.48)',
    5: 'rgba(4, 10, 16, 0.46)',
    6: 'rgba(3, 8, 14, 0.49)',
    7: 'rgba(8, 4, 17, 0.50)',
    8: 'rgba(6, 3, 14, 0.52)',
    9: 'rgba(3, 3, 8, 0.48)',
    10: 'rgba(2, 2, 6, 0.52)',
  };
  ctx.fillStyle = scrimByBand[band];
  ctx.fillRect(fillMinX, fillMinY, fillW, fillH);

  // Calm obsidian center cushion so the 60% active combat playfield stays super clean
  const centerCalm = ctx.createRadialGradient(cx, cy, 20, cx, cy, WORLD_H * 0.56);
  const centerDarkAlpha =
    band >= 9 ? 0.5 : band >= 7 ? 0.46 : band >= 5 ? 0.38 : band >= 3 ? 0.28 : 0.2;
  centerCalm.addColorStop(0, `rgba(2, 3, 9, ${centerDarkAlpha.toFixed(2)})`);
  centerCalm.addColorStop(0.65, 'rgba(3, 4, 10, 0.10)');
  centerCalm.addColorStop(1, 'rgba(2, 2, 6, 0)');
  ctx.fillStyle = centerCalm;
  ctx.fillRect(fillMinX, fillMinY, fillW, fillH);

  // 3. Drifting Cosmic Nebulae (rich in Bands 1–4, receding into pitch-black deep space in Bands 5–10)
  const nebulaStrengthByBand: Record<EndlessBand, number> = {
    1: 0.96,
    2: 0.84,
    3: 0.68,
    4: 0.52,
    5: 0.32,
    6: 0.24,
    7: 0.2,
    8: 0.16,
    9: 0.12,
    10: 0.09,
  };
  const nebulaStrength = nebulaStrengthByBand[band];

  const wrapH = WORLD_H + 460;
  const wrapW = WORLD_W + 420;
  ctx.save();
  for (let i = 0; i < NEBULA_PATCHES.length; i += 1) {
    const n = NEBULA_PATCHES[i];
    const ny = ((n.baseY + t * n.driftY + parallaxY * 0.45) % wrapH) - 230;
    const nx =
      (((n.baseX + t * n.driftX + parallaxX * 0.55) % wrapW) + wrapW) % wrapW - 210;
    const pulse = 0.84 + Math.sin(t * 0.28 + n.phase) * 0.16;
    const peakAlpha = n.alpha * nebulaStrength * pulse;
    if (peakAlpha <= 0.008) continue;

    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(n.tilt + Math.sin(t * 0.08 + n.phase) * 0.06);
    ctx.scale(1, n.ry / n.rx);

    const cloudGrad = ctx.createRadialGradient(0, 0, n.rx * 0.06, 0, 0, n.rx);
    cloudGrad.addColorStop(0, `rgba(${n.accentRgb}, ${(peakAlpha * 1.1).toFixed(3)})`);
    cloudGrad.addColorStop(0.45, `rgba(${n.primaryRgb}, ${(peakAlpha * 0.68).toFixed(3)})`);
    cloudGrad.addColorStop(1, `rgba(${n.primaryRgb}, 0)`);
    ctx.fillStyle = cloudGrad;
    ctx.beginPath();
    ctx.arc(0, 0, n.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Band-calibrated desaturated bioluminescent rim, lure & astrolabe palettes
  const lineRgb =
    band <= 2
      ? '156, 178, 232' // astral indigo
      : band <= 4
        ? '178, 162, 240' // moon lavender
        : band <= 6
          ? '128, 212, 206' // abyssal ghost-teal
          : band <= 8
            ? '198, 148, 232' // deep amethyst
            : '226, 188, 114'; // tarnished bone-gold

  const lureRgb =
    band >= 9
      ? '242, 206, 128'
      : band >= 7
        ? '216, 152, 244'
        : band >= 5
          ? '132, 230, 220'
          : '192, 182, 250';

  const lureCoreHex =
    band >= 9
      ? '#FEF3C7'
      : band >= 7
        ? '#FAE8FF'
        : band >= 5
          ? '#CCFBF1'
          : '#EDE9FE';

  // Ultra-quiet aviation star-chart grid lines
  ctx.save();
  ctx.strokeStyle = 'rgba(164, 184, 218, 0.026)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 160; x < WORLD_W; x += 160) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD_H);
  }
  for (let y = 120; y < WORLD_H; y += 120) {
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD_W, y);
  }
  ctx.stroke();
  ctx.restore();

  // 4. Celestial Astrolabes + Living Cosmic Angler-Cat Leviathan Layer (parallax-shifted)
  ctx.save();
  ctx.translate(parallaxX * 0.72, parallaxY * 0.72);

  // Floating brass astrolabe arcs in early open space (Bands 1–3), forge-ring echoes (Band 5),
  // and Event Horizon gravitational rings (Bands 8–10)
  if (band <= 3) {
    drawCelestialAstrolabeRings(
      ctx,
      cx,
      cy,
      t,
      band === 1 ? 0.068 : band === 2 ? 0.056 : 0.042,
      '218, 184, 124',
      2,
      breath
    );
  } else if (band === 5 || band === 6) {
    drawCelestialAstrolabeRings(ctx, cx, cy, t, 0.046, '136, 206, 204', 2, breath);
  } else if (band >= 8) {
    const ringAlpha =
      band === 8
        ? 0.052 + withinBand * 0.024
        : band === 9
          ? 0.074
          : depth === 50
            ? 0.095
            : 0.082;
    drawCelestialAstrolabeRings(ctx, cx, cy, t, ringAlpha, lineRgb, 3, breath);
  }

  // Subtle pointed feline ear-fin rim accents awaken only at Band 7 (Stratum IV Sanctum Ruin: Depths 31–50)
  if (band >= 7) {
    const earAlphaByBand: Record<number, number> = {
      7: 0.11 + withinBand * 0.04,
      8: 0.16 + withinBand * 0.04,
      9: 0.21,
      10: 0.24,
    };
    drawFelineEarFinHints(ctx, earAlphaByBand[band] ?? 0.16, lineRgb, breath);
  }

  // Sweeping animated bioluminescent filaments/whiskers:
  // None in Bands 1–3, faint comet-thread whisper at Band 4, escalating cleanly through Band 10
  if (band >= 4) {
    const whiskerAlphaByBand: Record<number, number> = {
      4: 0.09 + withinBand * 0.04,
      5: 0.15 + withinBand * 0.04,
      6: 0.21 + withinBand * 0.04,
      7: 0.28 + withinBand * 0.04,
      8: 0.34 + withinBand * 0.04,
      9: 0.4,
      10: 0.44,
    };
    drawAnglerCatWhiskers(ctx, t, whiskerAlphaByBand[band] ?? 0.24, lineRgb, lureRgb);
  }

  // Swaying dorsal anglerfish lure-stalk & bioluminescent star-lantern esca:
  // Completely concealed until Band 6 (Depths 26–30 · Stratum III Row 2 uncanny lure omen!)
  if (band >= 6) {
    const lureAlphaByBand: Record<number, number> = {
      6: 0.24 + withinBand * 0.12,
      7: 0.38 + withinBand * 0.06,
      8: 0.46 + withinBand * 0.06,
      9: 0.58,
      10: 0.64,
    };
    drawAnglerLure(ctx, t, lureAlphaByBand[band] ?? 0.42, lineRgb, lureRgb, lureCoreHex);
  }

  // Watching slow-blinking feline vertical-slit eyes:
  // 0 in Bands 1–6 (Strata I–III), 2 in Band 7, 4 in Bands 8–9, 6 golden eyes in Band 10
  const gazeX = Math.max(-2.2, Math.min(2.2, normX * 2.2));
  const gazeY = Math.max(-1.4, Math.min(1.4, normY * 1.4));
  for (const eye of ELDRITCH_EYES) {
    if (band < eye.minBand) continue;
    const isFreshBand = band === eye.minBand;
    const baseEyeAlpha = isFreshBand
      ? 0.18 + withinBand * 0.14
      : 0.27 + (band - eye.minBand) * 0.04;
    const clampedAlpha = Math.min(0.44, baseEyeAlpha);
    drawEldritchEye(ctx, eye, t, clampedAlpha, lineRgb, lureRgb, gazeX, gazeY);
  }

  ctx.restore();

  // 5. Drifting Outer-Space Starfield (Bands 1–4) -> Smoldering Embers & Teal Spores (Bands 5–6) -> Deep Bioluminescent Motes (Bands 7–10)
  ctx.save();
  const dustCount = band <= 4 ? 36 : 24 + band;
  for (let i = 0; i < Math.min(dustCount, COSMIC_STAR_DUST.length); i += 1) {
    const s = COSMIC_STAR_DUST[i];
    const sy = (s.y + t * s.speed + parallaxY * 0.22 + WORLD_H) % WORLD_H;
    const sx =
      (s.x +
        Math.sin(t * 0.45 + s.phase) * (band >= 5 ? 7 : 1.5) +
        parallaxX * 0.22 +
        WORLD_W) %
      WORLD_W;
    const twinkle = 0.5 + Math.sin(t * 1.35 + s.phase) * 0.5;
    const a = band <= 4 ? 0.15 + twinkle * 0.26 : 0.1 + twinkle * 0.18;
    ctx.fillStyle =
      (band === 5 || band === 6) && i % 4 === 1
        ? `rgba(251, 146, 60, ${(a * 0.9).toFixed(3)})`
        : band >= 5 && i % 3 === 0
          ? `rgba(${lureRgb}, ${a.toFixed(3)})`
          : s.warm
            ? `rgba(244, 224, 178, ${a.toFixed(3)})`
            : `rgba(196, 218, 252, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 6. Deep Edge Vignette sealing the dark cosmic combat frame
  const vignette = ctx.createRadialGradient(cx, cy, Math.max(WORLD_H, fillH) * 0.34, cx, cy, Math.max(WORLD_W, fillW) * 0.68);
  vignette.addColorStop(0, 'rgba(2, 3, 8, 0)');
  vignette.addColorStop(1, band >= 5 ? 'rgba(1, 1, 5, 0.58)' : 'rgba(2, 3, 8, 0.44)');
  ctx.fillStyle = vignette;
  ctx.fillRect(fillMinX, fillMinY, fillW, fillH);
}

/**
 * Renders The Final Maw combat backdrop using the bespoke painted abyssal trench artwork
 * (`arena_final_maw_trench`), paired with subtle rotating brass sonar/astrolabe rings,
 * drifting bioluminescent plankton motes, and a calm dark center scrim so bullets &
 * Charybdis's lantern/jaw telegraphs pop cleanly without repeating the giant background fish.
 */
export function renderFinalMawArenaBackdrop(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas?: SpriteAtlas
): void {
  const t = world.stageElapsedSec;
  const breath = Math.sin(t * 0.45);
  const cx = WORLD_W * 0.5;
  const cy = WORLD_H * 0.5;
  const depth = Math.max(1, world.mawDepth || world.activeStage?.mawDepth || 1);
  const depthTier = Math.min(5, Math.floor(depth / 10)); // 0 (<10), 1 (10+), 2 (20+), 3 (30+), 4 (40+), 5 (50+)
  const postInversion = depth >= 10;

  let charybdisPhase: 1 | 2 | 3 = 1;
  let charybdisShift = 0;
  let charybdisX = cx;
  let charybdisY = cy * 0.45;
  for (let i = 0; i < world.enemies.length; i += 1) {
    const en = world.enemies[i];
    if (en.kind === 'boss_maw_leviathan' && en.hp > 0) {
      charybdisPhase = en.phase;
      charybdisShift = en.phaseShiftTimer ?? 0;
      charybdisX = en.x;
      charybdisY = en.y;
      break;
    }
  }

  const normX = (world.player.x / WORLD_W - 0.5) * 2;
  const normY = (world.player.y / WORLD_H - 0.5) * 2;
  const parallaxX = -normX * 14 + Math.sin(t * 0.15) * 6;
  const parallaxY = -normY * 9 + Math.cos(t * 0.12) * 4;

  // 1. Deep hadal trench base gradient (zero-flash fallback)
  const baseGrad = ctx.createRadialGradient(
    cx + parallaxX * 0.3,
    cy + parallaxY * 0.3,
    30,
    cx,
    cy,
    WORLD_W * 0.78
  );
  baseGrad.addColorStop(
    0,
    depthTier >= 5
      ? '#101D28'
      : depthTier >= 3
        ? '#0D1C26'
        : postInversion
          ? '#0C1A24'
          : '#081420'
  );
  baseGrad.addColorStop(0.55, '#050C16');
  baseGrad.addColorStop(1, '#02050B');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // 2. Painted bespoke Final Maw Trench backdrop
  const trenchBg = atlas?.backgrounds?.final_maw;
  const slowZoom = 1.0 + Math.sin(t * 0.18) * 0.014;
  drawPaintedBackdropLayer(
    ctx,
    trenchBg,
    0.88,
    parallaxX * 0.85,
    parallaxY * 0.85,
    slowZoom
  );

  // Subtle dark center cushion for bullet & lantern readability
  const centerCalm = ctx.createRadialGradient(cx, cy, 24, cx, cy, WORLD_H * 0.58);
  centerCalm.addColorStop(0, 'rgba(3, 8, 15, 0.38)');
  centerCalm.addColorStop(0.65, 'rgba(3, 7, 13, 0.14)');
  centerCalm.addColorStop(1, 'rgba(2, 5, 10, 0)');
  ctx.fillStyle = centerCalm;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Depth-tiered hydrothermal fissure warmth along lower & flanking trench walls (M-10..M-50)
  if (postInversion || charybdisPhase >= 2) {
    const glowAlpha = Math.min(
      0.24,
      0.06 + depthTier * 0.026 + (charybdisPhase === 3 ? 0.05 : charybdisPhase === 2 ? 0.025 : 0)
    );
    const fissureGlow = ctx.createRadialGradient(
      cx,
      WORLD_H + 36,
      20,
      cx,
      WORLD_H + 36,
      WORLD_W * 0.58
    );
    fissureGlow.addColorStop(0, `rgba(245, 197, 99, ${glowAlpha.toFixed(3)})`);
    fissureGlow.addColorStop(0.45, `rgba(45, 212, 191, ${(glowAlpha * 0.5).toFixed(3)})`);
    fissureGlow.addColorStop(1, 'rgba(2, 6, 12, 0)');
    ctx.fillStyle = fissureGlow;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }

  // 3. Rotating brass sonar / astrolabe arcs (accelerates & warms across M-10..M-50 and Phase 3)
  const sonarSpeed = 1 + depthTier * 0.14 + (charybdisPhase === 3 ? 0.35 : 0);
  const sonarRgb =
    depthTier >= 5 || charybdisPhase === 3
      ? '251, 191, 36'
      : postInversion
        ? '234, 196, 118'
        : '94, 210, 198';
  ctx.save();
  ctx.translate(parallaxX * 0.5, parallaxY * 0.5);
  drawCelestialAstrolabeRings(
    ctx,
    cx,
    cy,
    t * sonarSpeed,
    0.075 + depthTier * 0.008,
    sonarRgb,
    depthTier >= 3 ? 4 : 3,
    breath
  );
  ctx.restore();

  // M-50 Abyssal Maelstrom subtle counter-rotating perimeter swirl sheen
  if (depthTier >= 5 || (charybdisPhase === 3 && depthTier >= 4)) {
    ctx.save();
    ctx.translate(cx + parallaxX * 0.35, cy + parallaxY * 0.35);
    const swirlR = Math.min(WORLD_W, WORLD_H) * 0.44;
    for (let k = 0; k < 4; k += 1) {
      const baseA = t * 0.32 + (k * Math.PI) / 2;
      ctx.strokeStyle =
        k % 2 === 0 ? 'rgba(45, 212, 191, 0.085)' : 'rgba(245, 197, 99, 0.08)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, swirlR + (k % 2) * 28, baseA, baseA + 0.95);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Charybdis Phase-Break expanding teal-gold sonar shockwave across the trench
  if (charybdisShift > 0) {
    const progress = 1 - Math.max(0, Math.min(1, charybdisShift / 0.85));
    const waveR = 90 + progress * (WORLD_W * 0.65);
    const waveAlpha = (1 - progress) * 0.42;
    ctx.save();
    ctx.strokeStyle =
      charybdisPhase === 3
        ? `rgba(253, 224, 71, ${waveAlpha.toFixed(3)})`
        : `rgba(45, 212, 191, ${waveAlpha.toFixed(3)})`;
    ctx.lineWidth = 4.5 * (1 - progress * 0.5);
    ctx.beginPath();
    ctx.arc(charybdisX, charybdisY, waveR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(94, 234, 212, ${(waveAlpha * 0.55).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(charybdisX, charybdisY, waveR * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 4. Drifting bioluminescent abyssal spores (teal & antique gold, richer warm vents at M-30+)
  ctx.save();
  const sporeDrift = 1.15 + depthTier * 0.12;
  for (let i = 0; i < COSMIC_STAR_DUST.length; i += 1) {
    const s = COSMIC_STAR_DUST[i];
    const sy = (s.y - t * (s.speed * sporeDrift) + parallaxY * 0.25 + WORLD_H * 4) % WORLD_H;
    const sx =
      (s.x + Math.sin(t * 0.55 + s.phase) * (9 + depthTier * 1.5) + parallaxX * 0.25 + WORLD_W) %
      WORLD_W;
    const twinkle = 0.45 + Math.sin(t * 1.5 + s.phase) * 0.55;
    const a = 0.14 + twinkle * 0.22;
    const isGoldVent = depthTier >= 3 ? i % 2 === 0 : i % 3 === 0;
    ctx.fillStyle = isGoldVent
      ? `rgba(245, 197, 99, ${a.toFixed(3)})`
      : `rgba(94, 234, 212, ${(a * 0.92).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r * (depthTier >= 4 ? 1.25 : 1.15), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 5. Deep abyssal edge vignette
  const vignette = ctx.createRadialGradient(cx, cy, WORLD_H * 0.34, cx, cy, WORLD_W * 0.68);
  vignette.addColorStop(0, 'rgba(2, 5, 10, 0)');
  vignette.addColorStop(1, 'rgba(1, 4, 9, 0.62)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
}

