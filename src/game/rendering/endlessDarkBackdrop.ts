import { WORLD_H, WORLD_W } from '../engineState';
import type { EngineWorldState } from '../engineState';

interface FangSpec {
  /** Base point on outer perimeter (0..WORLD_W, 0..WORLD_H) */
  bx: number;
  by: number;
  /** Half-width of fang root along the jaw rim */
  halfW: number;
  /** Tip position curving inward toward the arena */
  tx: number;
  ty: number;
  /** Quadratic curve control point offset for organic scythe curvature */
  ctrlOffsetX: number;
  ctrlOffsetY: number;
  /** Which jaw arch ('upper' | 'lower' | 'inner') */
  group: 'upper' | 'lower' | 'inner';
}

interface EyeSpec {
  x: number;
  y: number;
  rx: number;
  ry: number;
  tilt: number;
  minTier: 2 | 4 | 5;
  phase: number;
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
    alpha: 0.19,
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
    alpha: 0.17,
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
    alpha: 0.16,
    phase: 3.3,
  },
  {
    baseX: 160,
    baseY: 890,
    rx: 250,
    ry: 145,
    tilt: 0.22,
    driftY: 8.1,
    driftX: 2.4,
    primaryRgb: '164, 128, 186',
    accentRgb: '218, 174, 124',
    alpha: 0.14,
    phase: 4.8,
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
    alpha: 0.16,
    phase: 2.6,
  },
];

const COSMIC_DUST_STARS: ReadonlyArray<{
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
  warm: boolean;
}> = Array.from({ length: 34 }, (_, idx) => {
  // Deterministic low-discrepancy scatter across arena
  const hx = ((idx * 179 + 47) % 100) / 100;
  const hy = ((idx * 263 + 91) % 100) / 100;
  return {
    x: 24 + hx * (WORLD_W - 48),
    y: hy * WORLD_H,
    r: idx % 5 === 0 ? 1.65 : idx % 2 === 0 ? 1.15 : 0.85,
    speed: 3.2 + (idx % 6) * 1.4,
    phase: idx * 1.37,
    warm: idx % 4 === 0,
  };
});

const UPPER_FANGS: ReadonlyArray<FangSpec> = [
  // Left upper jaw crescent
  { bx: 95, by: -8, halfW: 26, tx: 162, ty: 108, ctrlOffsetX: 28, ctrlOffsetY: 36, group: 'upper' },
  { bx: 245, by: -10, halfW: 22, tx: 292, ty: 88, ctrlOffsetX: 22, ctrlOffsetY: 32, group: 'upper' },
  { bx: 392, by: -10, halfW: 17, tx: 422, ty: 66, ctrlOffsetX: 16, ctrlOffsetY: 26, group: 'upper' },
  { bx: 525, by: -10, halfW: 13, tx: 540, ty: 46, ctrlOffsetX: 9, ctrlOffsetY: 18, group: 'upper' },
  // Right upper jaw crescent (slightly organic asymmetry)
  { bx: WORLD_W - 522, by: -10, halfW: 13, tx: WORLD_W - 538, ty: 48, ctrlOffsetX: -9, ctrlOffsetY: 18, group: 'upper' },
  { bx: WORLD_W - 388, by: -10, halfW: 17, tx: WORLD_W - 418, ty: 68, ctrlOffsetX: -16, ctrlOffsetY: 26, group: 'upper' },
  { bx: WORLD_W - 240, by: -10, halfW: 22, tx: WORLD_W - 289, ty: 90, ctrlOffsetX: -22, ctrlOffsetY: 32, group: 'upper' },
  { bx: WORLD_W - 92, by: -8, halfW: 26, tx: WORLD_W - 158, ty: 112, ctrlOffsetX: -28, ctrlOffsetY: 36, group: 'upper' },
  // Side-upper corner tusks
  { bx: -10, by: 165, halfW: 24, tx: 104, ty: 222, ctrlOffsetX: 34, ctrlOffsetY: 22, group: 'upper' },
  { bx: WORLD_W + 10, by: 168, halfW: 24, tx: WORLD_W - 102, ty: 226, ctrlOffsetX: -34, ctrlOffsetY: 22, group: 'upper' },
];

const LOWER_FANGS: ReadonlyArray<FangSpec> = [
  // Left lower jaw crescent
  { bx: 105, by: WORLD_H + 8, halfW: 25, tx: 174, ty: WORLD_H - 104, ctrlOffsetX: 28, ctrlOffsetY: -36, group: 'lower' },
  { bx: 258, by: WORLD_H + 10, halfW: 21, tx: 304, ty: WORLD_H - 84, ctrlOffsetX: 20, ctrlOffsetY: -30, group: 'lower' },
  { bx: 405, by: WORLD_H + 10, halfW: 16, tx: 432, ty: WORLD_H - 60, ctrlOffsetX: 14, ctrlOffsetY: -22, group: 'lower' },
  { bx: 538, by: WORLD_H + 10, halfW: 12, tx: 552, ty: WORLD_H - 42, ctrlOffsetX: 8, ctrlOffsetY: -15, group: 'lower' },
  // Right lower jaw crescent
  { bx: WORLD_W - 534, by: WORLD_H + 10, halfW: 12, tx: WORLD_W - 548, ty: WORLD_H - 44, ctrlOffsetX: -8, ctrlOffsetY: -15, group: 'lower' },
  { bx: WORLD_W - 402, by: WORLD_H + 10, halfW: 16, tx: WORLD_W - 428, ty: WORLD_H - 62, ctrlOffsetX: -14, ctrlOffsetY: -22, group: 'lower' },
  { bx: WORLD_W - 254, by: WORLD_H + 10, halfW: 21, tx: WORLD_W - 300, ty: WORLD_H - 86, ctrlOffsetX: -20, ctrlOffsetY: -30, group: 'lower' },
  { bx: WORLD_W - 102, by: WORLD_H + 8, halfW: 25, tx: WORLD_W - 170, ty: WORLD_H - 106, ctrlOffsetX: -28, ctrlOffsetY: -36, group: 'lower' },
  // Lower flank inward-curving tusks
  { bx: -10, by: WORLD_H - 172, halfW: 23, tx: 96, ty: WORLD_H - 224, ctrlOffsetX: 30, ctrlOffsetY: -22, group: 'lower' },
  { bx: WORLD_W + 10, by: WORLD_H - 170, halfW: 23, tx: WORLD_W - 94, ty: WORLD_H - 220, ctrlOffsetX: -30, ctrlOffsetY: -22, group: 'lower' },
];

const INNER_FANGS: ReadonlyArray<FangSpec> = [
  // Recessed inner second ring revealed in Stratum V (Depths 41-50)
  { bx: 175, by: 28, halfW: 14, tx: 226, ty: 128, ctrlOffsetX: 20, ctrlOffsetY: 32, group: 'inner' },
  { bx: 326, by: 16, halfW: 12, tx: 360, ty: 94, ctrlOffsetX: 14, ctrlOffsetY: 24, group: 'inner' },
  { bx: WORLD_W - 324, by: 16, halfW: 12, tx: WORLD_W - 358, ty: 96, ctrlOffsetX: -14, ctrlOffsetY: 24, group: 'inner' },
  { bx: WORLD_W - 172, by: 28, halfW: 14, tx: WORLD_W - 224, ty: 130, ctrlOffsetX: -20, ctrlOffsetY: 32, group: 'inner' },
  { bx: 186, by: WORLD_H - 26, halfW: 14, tx: 238, ty: WORLD_H - 122, ctrlOffsetX: 18, ctrlOffsetY: -30, group: 'inner' },
  { bx: 336, by: WORLD_H - 14, halfW: 12, tx: 368, ty: WORLD_H - 88, ctrlOffsetX: 13, ctrlOffsetY: -22, group: 'inner' },
  { bx: WORLD_W - 332, by: WORLD_H - 14, halfW: 12, tx: WORLD_W - 364, ty: WORLD_H - 90, ctrlOffsetX: -13, ctrlOffsetY: -22, group: 'inner' },
  { bx: WORLD_W - 182, by: WORLD_H - 26, halfW: 14, tx: WORLD_W - 236, ty: WORLD_H - 124, ctrlOffsetX: -18, ctrlOffsetY: -30, group: 'inner' },
  // Mid-flank inward pharyngeal teeth
  { bx: 18, by: 360, halfW: 16, tx: 108, ty: 356, ctrlOffsetX: 30, ctrlOffsetY: -8, group: 'inner' },
  { bx: WORLD_W - 18, by: 360, halfW: 16, tx: WORLD_W - 108, ty: 358, ctrlOffsetX: -30, ctrlOffsetY: 8, group: 'inner' },
];

const ELDRITCH_EYES: ReadonlyArray<EyeSpec> = [
  // Primary upper pair (emerges at Tier 2: Depths 11-20)
  { x: 188, y: 152, rx: 32, ry: 11, tilt: 0.28, minTier: 2, phase: 0.0 },
  { x: WORLD_W - 188, y: 152, rx: 32, ry: 11, tilt: -0.28, minTier: 2, phase: 1.9 },
  // Secondary mid-flank watching pair (emerges at Tier 4: Depths 31-40)
  { x: 112, y: 266, rx: 22, ry: 7.5, tilt: 0.44, minTier: 4, phase: 3.1 },
  { x: WORLD_W - 112, y: 266, rx: 22, ry: 7.5, tilt: -0.44, minTier: 4, phase: 4.5 },
  // Lower peripheral pair (emerges at Tier 5: Depths 41-50)
  { x: 142, y: WORLD_H - 168, rx: 20, ry: 6.5, tilt: -0.34, minTier: 5, phase: 2.4 },
  { x: WORLD_W - 142, y: WORLD_H - 168, rx: 20, ry: 6.5, tilt: 0.34, minTier: 5, phase: 5.2 },
];

function drawCurvedFang(
  ctx: CanvasRenderingContext2D,
  fang: FangSpec,
  fillStyle: string,
  strokeStyle: string,
  lineWidth: number,
  breathPull: number
): void {
  const dx = fang.tx - fang.bx;
  const dy = fang.ty - fang.by;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  const r1x = fang.bx + nx * fang.halfW;
  const r1y = fang.by + ny * fang.halfW;
  const r2x = fang.bx - nx * fang.halfW;
  const r2y = fang.by - ny * fang.halfW;

  const tipX = fang.tx + (dx / len) * breathPull;
  const tipY = fang.ty + (dy / len) * breathPull;

  const midX = (fang.bx + tipX) * 0.5;
  const midY = (fang.by + tipY) * 0.5;

  const c1x = midX + nx * fang.halfW * 0.42 + fang.ctrlOffsetX * 0.45;
  const c1y = midY + ny * fang.halfW * 0.42 + fang.ctrlOffsetY * 0.45;
  const c2x = midX - nx * fang.halfW * 0.38 + fang.ctrlOffsetX * 0.2;
  const c2y = midY - ny * fang.halfW * 0.38 + fang.ctrlOffsetY * 0.2;

  ctx.beginPath();
  ctx.moveTo(r1x, r1y);
  ctx.quadraticCurveTo(c1x, c1y, tipX, tipY);
  ctx.quadraticCurveTo(c2x, c2y, r2x, r2y);
  ctx.closePath();

  ctx.fillStyle = fillStyle;
  ctx.fill();

  // Crisp minimalist rim-contour along the blade edges (omit root seam)
  ctx.beginPath();
  ctx.moveTo(r1x, r1y);
  ctx.quadraticCurveTo(c1x, c1y, tipX, tipY);
  ctx.quadraticCurveTo(c2x, c2y, r2x, r2y);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function drawEldritchEye(
  ctx: CanvasRenderingContext2D,
  eye: EyeSpec,
  t: number,
  alpha: number,
  rimRgb: string,
  irisRgb: string
): void {
  if (alpha <= 0.005) return;

  // Very slow, eerie intermittent blink (eyes stay mostly open, briefly narrow every ~11s)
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
  halo.addColorStop(0, `rgba(${irisRgb}, ${(alpha * 0.22).toFixed(3)})`);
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
  ctx.fillStyle = `rgba(3, 3, 8, ${(Math.min(0.75, alpha * 1.4)).toFixed(3)})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(${rimRgb}, ${(alpha * 0.85).toFixed(3)})`;
  ctx.lineWidth = 1.05;
  ctx.stroke();

  // Delicate outer brow echo line above the eye
  ctx.beginPath();
  ctx.moveTo(-rx * 0.82, -ry * 0.85 - 4);
  ctx.quadraticCurveTo(0, -ry * 1.9 - 5, rx * 0.82, -ry * 0.85 - 4);
  ctx.strokeStyle = `rgba(${rimRgb}, ${(alpha * 0.35).toFixed(3)})`;
  ctx.lineWidth = 0.75;
  ctx.stroke();

  // Vertical slit pupil
  if (ry > 2.2) {
    const slitH = Math.min(ry * 0.85, rx * 0.32);
    ctx.beginPath();
    ctx.moveTo(0, -slitH);
    ctx.quadraticCurveTo(2.4, 0, 0, slitH);
    ctx.quadraticCurveTo(-2.4, 0, 0, -slitH);
    ctx.closePath();
    ctx.fillStyle = `rgba(${irisRgb}, ${(alpha * 0.92).toFixed(3)})`;
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Renders The Endless Dark combat backdrop:
 * Begins as a stark minimalist obsidian void (Depths 1–10) and, every 10 levels
 * (Strata I–V: Depths 1–10, 11–20, 21–30, 31–40, 41–50), progressively outlines
 * the colossal maws and watching slit-eyes of an eldritch abyssal leviathan.
 *
 * Strictly obeys the 60% calm-dark combat canvas budget so enemy bullets and
 * laser telegraphs remain razor-sharp at every depth.
 */
export function renderEndlessDarkArenaBackdrop(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  const depth = Math.max(1, Math.min(50, world.activeStage?.endlessDepth ?? 1));
  const tier = (world.activeStage?.darkStratum ??
    (Math.min(5, Math.floor((depth - 1) / 10) + 1) as 1 | 2 | 3 | 4 | 5)) as
    | 1
    | 2
    | 3
    | 4
    | 5;
  const withinTier = ((depth - 1) % 10) / 9; // 0..1 ramp across each 10-level band
  const t = world.stageElapsedSec;
  const breath = Math.sin(t * 0.42);
  const cx = WORLD_W * 0.5;
  const cy = WORLD_H * 0.5;

  // Subtle player parallax so the entity feels unimaginably deep beneath the arena
  const normX = (world.player.x / WORLD_W - 0.5) * 2;
  const normY = (world.player.y / WORLD_H - 0.5) * 2;
  const parallaxX = -normX * 14 + Math.sin(t * 0.18) * 4;
  const parallaxY = -normY * 9 + Math.cos(t * 0.14) * 3;

  // 1. Luminous Cosmic-Twilight Base Gradient (noticeably brighter in early Strata I–II
  // before deepening into abyssal obsidian as the eldritch jaws awaken in Strata III–V)
  const baseGrad = ctx.createRadialGradient(
    cx + parallaxX * 0.4,
    cy + parallaxY * 0.4,
    30,
    cx,
    cy,
    WORLD_W * 0.78
  );
  if (tier === 1) {
    baseGrad.addColorStop(0, '#182342');
    baseGrad.addColorStop(0.54, '#101830');
    baseGrad.addColorStop(1, '#090E1E');
  } else if (tier === 2) {
    baseGrad.addColorStop(0, '#151B38');
    baseGrad.addColorStop(0.54, '#0F1328');
    baseGrad.addColorStop(1, '#080B18');
  } else if (tier === 3) {
    baseGrad.addColorStop(0, '#0E1725');
    baseGrad.addColorStop(0.55, '#0A101C');
    baseGrad.addColorStop(1, '#050811');
  } else if (tier === 4) {
    baseGrad.addColorStop(0, '#120E22');
    baseGrad.addColorStop(0.55, '#0B0917');
    baseGrad.addColorStop(1, '#05040C');
  } else {
    baseGrad.addColorStop(0, '#0C0A17');
    baseGrad.addColorStop(0.48, '#0E0B1A');
    baseGrad.addColorStop(1, '#05040A');
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // 1b. Occasional Floating Nebulae & Soft Distant Starlight
  // Brightest in Strata I–II (Depths 1–20) before the colossal jaws dominate in Strata III–V.
  const nebulaStrength =
    tier === 1
      ? 1.0 - withinTier * 0.1
      : tier === 2
        ? 0.8 - withinTier * 0.22
        : tier === 3
          ? 0.44
          : tier === 4
            ? 0.28
            : 0.2;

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

    // Primary cosmic gas veil
    const cloudGrad = ctx.createRadialGradient(0, 0, n.rx * 0.06, 0, 0, n.rx);
    cloudGrad.addColorStop(0, `rgba(${n.accentRgb}, ${(peakAlpha * 1.15).toFixed(3)})`);
    cloudGrad.addColorStop(0.42, `rgba(${n.primaryRgb}, ${(peakAlpha * 0.72).toFixed(3)})`);
    cloudGrad.addColorStop(1, `rgba(${n.primaryRgb}, 0)`);
    ctx.fillStyle = cloudGrad;
    ctx.beginPath();
    ctx.arc(0, 0, n.rx, 0, Math.PI * 2);
    ctx.fill();

    // Offset wispy secondary lobe so each nebula reads as an organic drifting cloud
    const lobeX = n.rx * 0.34;
    const lobeY = -n.rx * 0.18;
    const lobeR = n.rx * 0.64;
    const lobeGrad = ctx.createRadialGradient(lobeX, lobeY, 6, lobeX, lobeY, lobeR);
    lobeGrad.addColorStop(0, `rgba(${n.accentRgb}, ${(peakAlpha * 0.85).toFixed(3)})`);
    lobeGrad.addColorStop(0.55, `rgba(${n.primaryRgb}, ${(peakAlpha * 0.35).toFixed(3)})`);
    lobeGrad.addColorStop(1, `rgba(${n.primaryRgb}, 0)`);
    ctx.fillStyle = lobeGrad;
    ctx.beginPath();
    ctx.arc(lobeX, lobeY, lobeR, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Sparse soft distant starlight pinpoints drifting slowly through the nebula field
  const starAlphaScale = Math.min(1, nebulaStrength * 1.15);
  for (let i = 0; i < COSMIC_DUST_STARS.length; i += 1) {
    const s = COSMIC_DUST_STARS[i];
    const sy = (s.y + t * s.speed + parallaxY * 0.25 + WORLD_H) % WORLD_H;
    const sx = (s.x + parallaxX * 0.25 + WORLD_W) % WORLD_W;
    const twinkle = 0.55 + Math.sin(t * 1.4 + s.phase) * 0.45;
    const a = (0.16 + twinkle * 0.28) * starAlphaScale;
    ctx.fillStyle = s.warm
      ? `rgba(244, 224, 178, ${a.toFixed(3)})`
      : `rgba(196, 218, 252, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Subtle tier-tinted rim accent RGB (stays cool, ghostly, desaturated — never neon slop)
  const lineRgb =
    tier === 1
      ? '156, 178, 232' // faint luminous astral-indigo
      : tier === 2
        ? '174, 162, 238' // spectral twilight lavender
        : tier === 3
          ? '146, 206, 204' // abyssal bone-teal
          : tier === 4
            ? '198, 152, 226' // pale sanctum amethyst
            : '220, 184, 114'; // tarnished eclipse bone-gold

  const irisRgb =
    tier === 5
      ? '235, 196, 118'
      : tier === 4
        ? '216, 152, 240'
        : tier === 3
          ? '148, 216, 212'
          : '184, 172, 244';

  // Ultra-faint minimalist aviation chart hairlines (very quiet so ink contours lead)
  ctx.save();
  ctx.strokeStyle = 'rgba(164, 184, 218, 0.036)';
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

  // 2. Progressive Eldritch Maw Ink-Contour Layers (parallax-shifted)
  ctx.save();
  ctx.translate(parallaxX, parallaxY);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // --- TIER 1 (Depths 1–10): Minimalist whisper of vast sweeping outer contours ---
  const t1Alpha = tier === 1 ? 0.045 + withinTier * 0.065 : 0.13;
  ctx.strokeStyle = `rgba(${lineRgb}, ${t1Alpha.toFixed(3)})`;
  ctx.lineWidth = 1.1;
  // Far-left outer abyssal cheek/brow curve
  ctx.beginPath();
  ctx.moveTo(-20, 95);
  ctx.bezierCurveTo(105, 190, 96, 520, -20, 625);
  ctx.stroke();
  // Far-right outer abyssal cheek/brow curve
  ctx.beginPath();
  ctx.moveTo(WORLD_W + 20, 95);
  ctx.bezierCurveTo(WORLD_W - 105, 190, WORLD_W - 96, 520, WORLD_W + 20, 625);
  ctx.stroke();

  // --- TIER 2 (Depths 11–20): Outer mandible arches & first spectral gaze ---
  if (tier >= 2) {
    const t2Reveal = tier === 2 ? 0.45 + withinTier * 0.55 : 1;
    const jawAlpha = 0.14 * t2Reveal;

    // Sweeping outer upper mandible contours framing top corners
    ctx.strokeStyle = `rgba(${lineRgb}, ${jawAlpha.toFixed(3)})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-18, 250 + breath * 3);
    ctx.bezierCurveTo(78, 120, 260, 32, cx, 18 + breath * 2.5);
    ctx.bezierCurveTo(WORLD_W - 260, 32, WORLD_W - 78, 120, WORLD_W + 18, 250 + breath * 3);
    ctx.stroke();

    // Secondary thinner cranial ridge contour offset outward
    ctx.strokeStyle = `rgba(${lineRgb}, ${(jawAlpha * 0.52).toFixed(3)})`;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-18, 298 + breath * 2);
    ctx.bezierCurveTo(118, 165, 290, 56, cx, 42 + breath * 2);
    ctx.bezierCurveTo(WORLD_W - 290, 56, WORLD_W - 118, 165, WORLD_W + 18, 298 + breath * 2);
    ctx.stroke();

    // Fine lateral gill-rib arcs along left/right flanks
    for (let i = 0; i < 3; i += 1) {
      const yStart = 215 + i * 74;
      const pull = 36 + i * 10 + breath * 2;
      ctx.strokeStyle = `rgba(${lineRgb}, ${(jawAlpha * (0.48 - i * 0.08)).toFixed(3)})`;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-12, yStart);
      ctx.quadraticCurveTo(pull, yStart + 38, 10 + i * 8, yStart + 92);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(WORLD_W + 12, yStart);
      ctx.quadraticCurveTo(WORLD_W - pull, yStart + 38, WORLD_W - (10 + i * 8), yStart + 92);
      ctx.stroke();
    }
  }

  // --- TIER 3 (Depths 21–30): Upper Palatine Arch & Primary Curved Needle-Fangs ---
  if (tier >= 3) {
    const t3Reveal = tier === 3 ? 0.45 + withinTier * 0.55 : 1;
    const fangStrokeAlpha = (tier >= 5 ? 0.28 : 0.22) * t3Reveal;
    const fangFillAlpha = 0.52 * t3Reveal;

    // Subtle deep shadowed canopy behind the upper jaw rim
    const upperShade = ctx.createLinearGradient(0, 0, 0, 145);
    upperShade.addColorStop(0, `rgba(2, 2, 6, ${(0.58 * t3Reveal).toFixed(3)})`);
    upperShade.addColorStop(1, 'rgba(2, 2, 6, 0)');
    ctx.fillStyle = upperShade;
    ctx.fillRect(-20, -20, WORLD_W + 40, 165);

    const fill = `rgba(3, 3, 8, ${fangFillAlpha.toFixed(3)})`;
    const stroke = `rgba(${lineRgb}, ${fangStrokeAlpha.toFixed(3)})`;
    for (const fang of UPPER_FANGS) {
      drawCurvedFang(ctx, fang, fill, stroke, 1.15, breath * 3.5);
    }

    // Faint concentric palatine arch lines receding behind upper fangs
    ctx.strokeStyle = `rgba(${lineRgb}, ${(0.075 * t3Reveal).toFixed(3)})`;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 40, 515, 315, 0, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }

  // --- TIER 4 (Depths 31–40): Lower Jaw Arch, Opposing Fangs & Deep Throat Contours ---
  if (tier >= 4) {
    const t4Reveal = tier === 4 ? 0.45 + withinTier * 0.55 : 1;
    const lowerStrokeAlpha = (tier === 5 ? 0.28 : 0.23) * t4Reveal;

    // Sweeping lower mandible contour framing bottom corners
    ctx.strokeStyle = `rgba(${lineRgb}, ${(0.16 * t4Reveal).toFixed(3)})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-18, WORLD_H - 245 - breath * 3);
    ctx.bezierCurveTo(86, WORLD_H - 115, 265, WORLD_H - 30, cx, WORLD_H - 18 - breath * 2.5);
    ctx.bezierCurveTo(
      WORLD_W - 265,
      WORLD_H - 30,
      WORLD_W - 86,
      WORLD_H - 115,
      WORLD_W + 18,
      WORLD_H - 245 - breath * 3
    );
    ctx.stroke();

    // Lower opposing curved needle-fangs
    const fill = `rgba(3, 3, 8, ${(0.54 * t4Reveal).toFixed(3)})`;
    const stroke = `rgba(${lineRgb}, ${lowerStrokeAlpha.toFixed(3)})`;
    for (const fang of LOWER_FANGS) {
      drawCurvedFang(ctx, fang, fill, stroke, 1.15, breath * 3.2);
    }

    // Whisper-faint recessed pharyngeal throat rings (ultra-low opacity in center for bullet clarity)
    for (let r = 0; r < 3; r += 1) {
      const rx = 250 + r * 92 + breath * (3 + r);
      const ry = 148 + r * 54 + breath * (2 + r * 0.6);
      ctx.strokeStyle = `rgba(${lineRgb}, ${((0.068 - r * 0.014) * t4Reveal).toFixed(3)})`;
      ctx.lineWidth = 0.9;
      ctx.setLineDash(r === 1 ? [14, 18] : []);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  // --- TIER 5 (Depths 41–50): Full Awakened Double-Ringed Eldritch Maw & Event Horizon Gullet ---
  if (tier >= 5) {
    const t5Reveal = 0.52 + withinTier * 0.48;
    const isCrown = depth === 50;

    // Deep pitch-black abyssal throat cavity at center (makes bullets pop even sharper!)
    const throatGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 245);
    throatGrad.addColorStop(0, `rgba(1, 1, 3, ${(0.72 * t5Reveal).toFixed(3)})`);
    throatGrad.addColorStop(0.62, `rgba(2, 2, 6, ${(0.34 * t5Reveal).toFixed(3)})`);
    throatGrad.addColorStop(1, 'rgba(2, 2, 6, 0)');
    ctx.fillStyle = throatGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 245, 0, Math.PI * 2);
    ctx.fill();

    // Subtle radiating pharyngeal tendril-ribs spiraling gently out from the Event Horizon throat
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.012);
    const ribCount = 12;
    for (let i = 0; i < ribCount; i += 1) {
      const a = (i / ribCount) * Math.PI * 2;
      const rIn = 118 + breath * 4;
      const rMid = 260;
      const rOut = 470;
      ctx.strokeStyle = `rgba(${lineRgb}, ${((isCrown ? 0.095 : 0.072) * t5Reveal).toFixed(3)})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn * 0.62);
      ctx.quadraticCurveTo(
        Math.cos(a + 0.16) * rMid,
        Math.sin(a + 0.16) * rMid * 0.62,
        Math.cos(a + 0.06) * rOut,
        Math.sin(a + 0.06) * rOut * 0.62
      );
      ctx.stroke();
    }
    ctx.restore();

    // Inner recessed second tier of fangs with delicate bone-gold rim-outline
    const innerFill = `rgba(2, 2, 6, ${(0.48 * t5Reveal).toFixed(3)})`;
    const innerStroke = `rgba(${lineRgb}, ${((isCrown ? 0.34 : 0.25) * t5Reveal).toFixed(3)})`;
    for (const fang of INNER_FANGS) {
      drawCurvedFang(ctx, fang, innerFill, innerStroke, 1.0, breath * 4.2);
    }

    // Fine Event Horizon throat rim ring
    ctx.strokeStyle = `rgba(${lineRgb}, ${((isCrown ? 0.16 : 0.11) * t5Reveal).toFixed(3)})`;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 138 + breath * 3, 86 + breath * 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // --- Spectral Watching Slit-Eyes (progressive: 0 in Tier 1, 2 in Tiers 2-3, 4 in Tier 4, 6 in Tier 5) ---
  for (const eye of ELDRITCH_EYES) {
    if (tier < eye.minTier) continue;
    const isFreshTier = tier === eye.minTier;
    const baseEyeAlpha = isFreshTier ? 0.16 + withinTier * 0.14 : 0.26 + (tier - eye.minTier) * 0.04;
    const clampedAlpha = Math.min(0.42, baseEyeAlpha);
    drawEldritchEye(ctx, eye, t, clampedAlpha, lineRgb, irisRgb);
  }

  ctx.restore();

  // 3. Sparse minimalist drifting abyssal dust motes (strictly subtle, peripheral)
  ctx.save();
  const moteCount = 12 + tier * 2;
  for (let k = 0; k < moteCount; k += 1) {
    const sx = ((k * 197 + 71) % (WORLD_W - 60)) + 30;
    const sy = ((k * 131 + 43 + t * (3.2 + (k % 3) * 1.6)) % WORLD_H);
    const twinkle = 0.08 + 0.11 * Math.sin(t * 1.1 + k * 2.3);
    ctx.fillStyle = `rgba(${lineRgb}, ${twinkle.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, k % 5 === 0 ? 1.5 : 1.0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 4. Soft edge vignette sealing the minimalist dark frame
  const vignette = ctx.createRadialGradient(cx, cy, WORLD_H * 0.34, cx, cy, WORLD_W * 0.66);
  vignette.addColorStop(0, 'rgba(3, 4, 9, 0)');
  vignette.addColorStop(1, 'rgba(2, 2, 6, 0.48)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
}
