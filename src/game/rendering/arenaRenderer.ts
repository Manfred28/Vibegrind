import type { BiomeActConfig } from '../biomes';
import { hasActiveBountyMutator, WORLD_H, WORLD_W } from '../engineState';
import type { EngineWorldState } from '../engineState';
import type { InputSnapshotView } from '../inputController';
import type { SpriteAtlas } from '../sprites';
import type { RenderRuntimeFlags } from './types';
import { getCalmBackdrop } from './calmBackdrop';
import {
  renderEndlessDarkArenaBackdrop,
  renderFinalMawArenaBackdrop,
} from './endlessDarkBackdrop';

export function renderSkyArena(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  biome: BiomeActConfig,
  atlas: SpriteAtlas
): void {
  // Final Maw uses its own painted abyssal trench backdrop (zero background fish)
  if (biome.id === 'final_maw') {
    renderFinalMawArenaBackdrop(ctx, world, atlas);
    return;
  }

  // Endless Dark uses iterative painted abyssal angler-cat backdrops + progressive animated layers (Strata I–V)
  if (biome.style === 'void') {
    renderEndlessDarkArenaBackdrop(ctx, world, atlas);
    return;
  }

  const ab = world.arenaBounds;
  const fillMinX = Math.min(0, ab.minX);
  const fillMinY = Math.min(0, ab.minY);
  const fillW = Math.max(WORLD_W, ab.maxX) - fillMinX;
  const fillH = Math.max(WORLD_H, ab.maxY) - fillMinY;

  // Base procedural sky gradient fallback (always rendered first so there is zero flash while loading)
  const skyGrad = ctx.createLinearGradient(0, fillMinY, 0, fillMinY + fillH);
  for (const stop of biome.skyStops) {
    skyGrad.addColorStop(stop.offset, stop.color);
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(fillMinX, fillMinY, fillW, fillH);

  // Painted bespoke Act background with gentle breathing + player parallax (zero edge seam via 1.05x bleed)
  const bgAsset = atlas.backgrounds[biome.id];
  if (bgAsset?.ready) {
    const bleed = 36;
    const normX = (world.player.x / WORLD_W - 0.5) * 2;
    const normY = (world.player.y / WORLD_H - 0.5) * 2;
    const driftX = Math.sin(world.stageElapsedSec * 0.14) * 9 - normX * 14;
    const driftY = Math.cos(world.stageElapsedSec * 0.11) * 7 - normY * 10;
    ctx.drawImage(
      getCalmBackdrop(bgAsset.image),
      fillMinX - bleed + driftX,
      fillMinY - bleed + driftY,
      fillW + bleed * 2,
      fillH + bleed * 2
    );

    // Calibrated 60-30-10 darkening scrim + subtle vignette so enemy bullets and telegraphs stay razor-sharp
    const scrimTint =
      biome.style === 'cavern'
        ? 'rgba(10, 7, 20, 0.42)'
        : biome.style === 'volcanic'
          ? 'rgba(13, 7, 6, 0.44)'
          : biome.style === 'sanctum'
            ? 'rgba(11, 5, 7, 0.42)'
            : biome.style === 'celestial'
              ? 'rgba(8, 12, 28, 0.42)'
              : 'rgba(9, 14, 26, 0.42)';
    ctx.fillStyle = scrimTint;
    ctx.fillRect(fillMinX, fillMinY, fillW, fillH);

    const vignette = ctx.createRadialGradient(
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      fillH * 0.28,
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      fillW * 0.64
    );
    vignette.addColorStop(0, 'rgba(6, 9, 16, 0.08)');
    vignette.addColorStop(1, 'rgba(5, 7, 14, 0.46)');
    ctx.fillStyle = vignette;
    ctx.fillRect(fillMinX, fillMinY, fillW, fillH);
  }

  // Faint aviation navigation chart grid lines
  ctx.strokeStyle = biome.gridStroke;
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

  // Subtle center compass rose ring
  ctx.strokeStyle = biome.compassStroke;
  ctx.beginPath();
  ctx.arc(WORLD_W * 0.5, WORLD_H * 0.5, 190, 0, Math.PI * 2);
  ctx.stroke();

  // Procedural fallback clouds only when the painted backdrop (which already includes clouds/mist) is unavailable
  if (!bgAsset?.ready) {
    for (const c of world.clouds) {
      ctx.fillStyle = c.warm
        ? `rgba(${biome.warmCloudRgb}, ${c.alpha})`
        : `rgba(${biome.coolCloudRgb}, ${c.alpha})`;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle Cinder Caverns crystalline ceiling/wall facets along extreme edges (preserves 60% dark arena clarity)
  if (biome.style === 'cavern') {
    ctx.save();
    ctx.fillStyle = 'rgba(88, 28, 135, 0.14)';
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.16)';
    ctx.lineWidth = 1;
    const clusters = [
      [84, 0, 48, 34],
      [340, 0, 62, 26],
      [940, 0, 58, 30],
      [1190, 0, 52, 36],
      [110, WORLD_H, 54, -28],
      [1160, WORLD_H, 60, -32],
    ];
    for (const [cx, cy, w, h] of clusters) {
      ctx.beginPath();
      ctx.moveTo(cx - w, cy);
      ctx.lineTo(cx - w * 0.25, cy + h);
      ctx.lineTo(cx + w * 0.15, cy + h * 0.6);
      ctx.lineTo(cx + w * 0.55, cy + h * 0.92);
      ctx.lineTo(cx + w, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (biome.style === 'volcanic') {
    // Subtle recessed obsidian ledges + faint magma fissures along extreme arena edges (60% calm dark playfield)
    ctx.save();
    ctx.fillStyle = 'rgba(28, 16, 12, 0.42)';
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.2)';
    ctx.lineWidth = 1.2;
    const ledges = [
      [120, 0, 76, 26],
      [480, 0, 88, 22],
      [840, 0, 82, 24],
      [1170, 0, 72, 28],
      [150, WORLD_H, 84, -24],
      [1120, WORLD_H, 86, -26],
    ];
    for (const [cx, cy, w, h] of ledges) {
      ctx.beginPath();
      ctx.moveTo(cx - w, cy);
      ctx.lineTo(cx - w * 0.4, cy + h * 0.85);
      ctx.lineTo(cx + w * 0.08, cy + h);
      ctx.lineTo(cx + w * 0.52, cy + h * 0.72);
      ctx.lineTo(cx + w, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Faint recessed volcanic magma floor seams in corners
    ctx.strokeStyle = 'rgba(234, 88, 12, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 145);
    ctx.lineTo(54, 178);
    ctx.lineTo(92, 166);
    ctx.moveTo(WORLD_W, 520);
    ctx.lineTo(WORLD_W - 62, 548);
    ctx.lineTo(WORLD_W - 104, 532);
    ctx.stroke();
    ctx.restore();
  } else if (biome.style === 'sanctum') {
    // Charred gothic cathedral ruin ledges along extreme edges + subtle tarnished-brass summoning compass
    ctx.save();
    // Subtle tarnished-brass gothic octagon ring inside center compass
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.08)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      const rx = WORLD_W * 0.5 + Math.cos(a) * 155;
      const ry = WORLD_H * 0.5 + Math.sin(a) * 155;
      if (k === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.stroke();

    // Crumbling dark-stone gothic arch ledges framing top/bottom edges (60% calm dark playfield)
    ctx.fillStyle = 'rgba(26, 12, 10, 0.55)';
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.22)';
    ctx.lineWidth = 1.2;
    const pillars = [
      [110, 0, 74, 30],
      [420, 0, 68, 22],
      [860, 0, 68, 22],
      [1170, 0, 74, 30],
      [130, WORLD_H, 76, -26],
      [1150, WORLD_H, 76, -26],
    ];
    for (const [cx, cy, w, h] of pillars) {
      ctx.beginPath();
      ctx.moveTo(cx - w, cy);
      ctx.lineTo(cx - w * 0.72, cy + h);
      ctx.lineTo(cx - w * 0.22, cy + h * 0.65);
      ctx.lineTo(cx + w * 0.22, cy + h * 0.65);
      ctx.lineTo(cx + w * 0.72, cy + h);
      ctx.lineTo(cx + w, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Subtle glowing crimson cathedral floor cracks in outer corners
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 210);
    ctx.lineTo(44, 232);
    ctx.lineTo(78, 218);
    ctx.moveTo(WORLD_W, 470);
    ctx.lineTo(WORLD_W - 48, 492);
    ctx.lineTo(WORLD_W - 86, 476);
    ctx.stroke();
    ctx.restore();
  } else if (biome.style === 'celestial') {
    // Gilded stained-glass cathedral atmosphere with Solarius phase reactivity (preserves 60% calm dark navy playfield)
    const activeSolarius = world.enemies.find(
      (en) => en.kind === 'boss_solarius_light' && en.hp > 0
    );
    const solariusPhase = activeSolarius?.phase ?? 1;
    const shiftTimer = activeSolarius?.phaseShiftTimer ?? 0;
    const t = world.stageElapsedSec;
    const spinPace = solariusPhase === 3 ? 0.2 : solariusPhase === 2 ? 0.13 : 0.08;
    const ringAlpha = solariusPhase === 3 ? 0.18 : solariusPhase === 2 ? 0.14 : 0.1;

    ctx.save();

    // Subtle perimeter rose-window warmth hugging only the four corners (central combat sky stays deep midnight cobalt)
    const cornerGlowAlpha = solariusPhase === 3 ? 0.22 : solariusPhase === 2 ? 0.15 : 0.08;
    const cornerColor =
      solariusPhase === 3 ? '254, 240, 138' : solariusPhase === 2 ? '245, 176, 65' : '217, 155, 58';
    const corners: Array<[number, number]> = [
      [0, 0],
      [WORLD_W, 0],
      [0, WORLD_H],
      [WORLD_W, WORLD_H],
    ];
    for (const [cx, cy] of corners) {
      const cg = ctx.createRadialGradient(cx, cy, 12, cx, cy, 245);
      cg.addColorStop(0, `rgba(${cornerColor}, ${cornerGlowAlpha.toFixed(2)})`);
      cg.addColorStop(0.55, `rgba(${cornerColor}, ${(cornerGlowAlpha * 0.35).toFixed(3)})`);
      cg.addColorStop(1, `rgba(${cornerColor}, 0)`);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, cy, 245, 0, Math.PI * 2);
      ctx.fill();
    }

    // Counter-rotating engraved antique-brass cathedral astrolabe rings
    ctx.strokeStyle = `rgba(245, 198, 92, ${ringAlpha.toFixed(2)})`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(WORLD_W * 0.5, WORLD_H * 0.5, 256, 0, Math.PI * 2);
    ctx.stroke();

    // Cardinal astrolabe tick marks around the outer cathedral ring
    ctx.save();
    ctx.translate(WORLD_W * 0.5, WORLD_H * 0.5);
    ctx.rotate(-t * spinPace * 0.55);
    ctx.strokeStyle = `rgba(254, 240, 138, ${(ringAlpha * 1.15).toFixed(2)})`;
    ctx.lineWidth = 1.1;
    for (let k = 0; k < 12; k += 1) {
      const a = (k / 12) * Math.PI * 2;
      const rIn = k % 3 === 0 ? 242 : 249;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      ctx.lineTo(Math.cos(a) * 263, Math.sin(a) * 263);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = `rgba(253, 224, 71, ${(ringAlpha * 0.9).toFixed(2)})`;
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.arc(
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      146,
      t * spinPace,
      t * spinPace + Math.PI * 2
    );
    ctx.stroke();
    ctx.setLineDash([]);

    // Perimeter sun-mote embers drifting upward along cathedral edges during Phase 2–3
    if (solariusPhase >= 2) {
      const moteCount = solariusPhase === 3 ? 14 : 8;
      ctx.fillStyle =
        solariusPhase === 3 ? 'rgba(254, 249, 195, 0.36)' : 'rgba(245, 198, 92, 0.26)';
      for (let m = 0; m < moteCount; m += 1) {
        const leftSide = m % 2 === 0;
        const seed = m * 97.3;
        const mx = leftSide
          ? 24 + ((seed * 13) % 130) + Math.sin(t * 1.1 + m) * 14
          : WORLD_W - 24 - ((seed * 13) % 130) + Math.cos(t * 1.1 + m) * 14;
        const speedY = solariusPhase === 3 ? 42 : 26;
        const my = WORLD_H - ((t * speedY + seed * 19) % (WORLD_H + 40)) + 20;
        const r = solariusPhase === 3 ? 2.1 : 1.6;
        ctx.beginPath();
        ctx.arc(mx, my, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Expanding brass-and-sunfire astrolabe meridian pulse on instant Solarius phase break
    if (activeSolarius && shiftTimer > 0) {
      const frac = Math.max(0, Math.min(1, 1 - shiftTimer / 0.85));
      const pulseR = 64 + frac * 540;
      const alpha = (1 - frac) * 0.45;
      ctx.strokeStyle = `rgba(254, 240, 138, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 3.2 * (1 - frac * 0.55);
      ctx.beginPath();
      ctx.arc(activeSolarius.x, activeSolarius.y, pulseR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(245, 158, 11, ${(alpha * 0.65).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(activeSolarius.x, activeSolarius.y, pulseR * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Recessed ivory-gold Gothic cathedral buttresses hugging outer top/bottom edges
    ctx.fillStyle = 'rgba(12, 18, 38, 0.48)';
    ctx.strokeStyle =
      solariusPhase === 3 ? 'rgba(254, 240, 138, 0.34)' : 'rgba(245, 198, 92, 0.24)';
    ctx.lineWidth = 1.3;
    const arches = [
      [115, 0, 74, 28],
      [430, 0, 68, 20],
      [850, 0, 68, 20],
      [1165, 0, 74, 28],
      [135, WORLD_H, 74, -24],
      [1145, WORLD_H, 74, -24],
    ];
    for (const [cx, cy, w, h] of arches) {
      ctx.beginPath();
      ctx.moveTo(cx - w, cy);
      ctx.lineTo(cx - w * 0.58, cy + h * 0.92);
      ctx.lineTo(cx, cy + h * 0.45);
      ctx.lineTo(cx + w * 0.58, cy + h * 0.92);
      ctx.lineTo(cx + w, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function renderCrackedBaron(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas: SpriteAtlas
): void {
  const dock = world.crackedBaron;
  if (!dock) return;

  const bobY = Math.sin(dock.pulsePhase * 2.2) * 3;
  const x = dock.x;
  const y = dock.y + bobY;
  const isReady = world.awaitingBazaarWaveAdvance;
  const hoverBoost = dock.hovered ? 1.07 : 1;

  ctx.save();
  ctx.translate(x, y);

  // Soft warm gold radiance beneath the cracked barge
  const glowRadius = dock.hovered ? 84 : 74;
  const glowGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, glowRadius);
  glowGrad.addColorStop(0, dock.hovered ? 'rgba(253, 224, 71, 0.34)' : 'rgba(212, 160, 72, 0.24)');
  glowGrad.addColorStop(0.65, 'rgba(212, 160, 72, 0.08)');
  glowGrad.addColorStop(1, 'rgba(212, 160, 72, 0)');
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(0, 0, glowRadius, 0, Math.PI * 2);
  ctx.fill();

  // Slowly rotating dashed antique-brass docking ring
  ctx.save();
  ctx.rotate(world.totalTime * 0.35);
  ctx.strokeStyle = dock.hovered
    ? 'rgba(253, 224, 71, 0.88)'
    : isReady
      ? 'rgba(245, 176, 65, 0.65)'
      : 'rgba(212, 160, 72, 0.42)';
  ctx.lineWidth = dock.hovered ? 2.4 : 1.75;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, 56 * hoverBoost, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Cracked Baron cargo barge sprite (or clean procedural fallback)
  const sprite = atlas.units.baron_cracked_barge;
  if (sprite?.ready && sprite.canvas) {
    const drawW = 128 * hoverBoost;
    const drawH =
      sprite.width > 0 ? drawW * (sprite.height / sprite.width) : drawW;
    const bargeFrameIdx = isReady ? 2 : Math.floor(world.totalTime * 1.6) % 2;
    const bargeFrame = sprite.frames?.[bargeFrameIdx];
    const bargeCanvas = bargeFrame ? bargeFrame.canvas : sprite.canvas;
    const pxScale = sprite.height > 0 ? drawH / sprite.height : 1;
    const drawFrameW = bargeFrame ? bargeFrame.width * pxScale : drawW;
    const drawFrameH = bargeFrame ? bargeFrame.height * pxScale : drawH;
    ctx.drawImage(bargeCanvas, -drawFrameW / 2, -drawFrameH / 2, drawFrameW, drawFrameH);
  } else {
    ctx.save();
    ctx.scale(hoverBoost, hoverBoost);
    ctx.fillStyle = '#78350F';
    ctx.strokeStyle = '#F5B041';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 46, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(0, 2, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Animated central vault cargo hatch: sealed brass seam mid-wave, swung wide open with golden light when ready
  ctx.save();
  ctx.scale(hoverBoost, hoverBoost);
  const hatchY = -3;
  const hatchW = 24;
  const hatchH = 15;
  if (isReady) {
    const beamPulse = 0.72 + 0.28 * Math.sin(world.totalTime * 4.4);
    // Warm golden vault glow spilling up out of the open hatch
    const vaultGrad = ctx.createRadialGradient(0, hatchY, 2, 0, hatchY - 8, 34);
    vaultGrad.addColorStop(0, `rgba(254, 240, 138, ${0.78 * beamPulse})`);
    vaultGrad.addColorStop(0.5, `rgba(245, 176, 65, ${0.34 * beamPulse})`);
    vaultGrad.addColorStop(1, 'rgba(245, 176, 65, 0)');
    ctx.fillStyle = vaultGrad;
    ctx.beginPath();
    ctx.arc(0, hatchY - 4, 34, 0, Math.PI * 2);
    ctx.fill();

    // Open dark riveted vault interior
    ctx.fillStyle = '#1E1308';
    ctx.strokeStyle = '#F5B041';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-hatchW / 2, hatchY - hatchH / 2, hatchW, hatchH, 2.5);
    ctx.fill();
    ctx.stroke();

    // Warm golden treasure glow inside open recess
    const innerGrad = ctx.createLinearGradient(0, hatchY - hatchH / 2, 0, hatchY + hatchH / 2);
    innerGrad.addColorStop(0, '#FEF08A');
    innerGrad.addColorStop(0.55, '#F59E0B');
    innerGrad.addColorStop(1, '#92400E');
    ctx.fillStyle = innerGrad;
    ctx.fillRect(-hatchW / 2 + 2.5, hatchY - hatchH / 2 + 2.5, hatchW - 5, hatchH - 5);

    // Twin swung-open brass hatch doors on left & right hinges
    const doorSwing = 0.8 + 0.08 * Math.sin(world.totalTime * 3.1);
    const doorW = 9.5 * doorSwing;
    ctx.fillStyle = '#B47B2B';
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 0.9;
    // Left door
    ctx.beginPath();
    ctx.roundRect(-hatchW / 2 - doorW - 1, hatchY - hatchH / 2 - 1, doorW, hatchH + 2, 1.5);
    ctx.fill();
    ctx.stroke();
    // Right door
    ctx.beginPath();
    ctx.roundRect(hatchW / 2 + 1, hatchY - hatchH / 2 - 1, doorW, hatchH + 2, 1.5);
    ctx.fill();
    ctx.stroke();
  } else {
    // Sealed riveted hatch with subtle pulsing golden crack along center seam
    ctx.fillStyle = 'rgba(28, 22, 15, 0.72)';
    ctx.strokeStyle = 'rgba(212, 160, 72, 0.78)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-hatchW / 2, hatchY - hatchH / 2, hatchW, hatchH, 2);
    ctx.fill();
    ctx.stroke();

    const seamAlpha = 0.45 + 0.4 * Math.sin(world.totalTime * 5.2);
    ctx.strokeStyle = `rgba(254, 240, 138, ${seamAlpha})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, hatchY - hatchH / 2 + 2);
    ctx.lineTo(0, hatchY + hatchH / 2 - 2);
    ctx.stroke();
  }

  // Twin fluttering crimson-and-gold aviation pennants mounted fore & aft
  const pennantPosts: ReadonlyArray<[number, number, number]> = [
    [-40, -14, 0],
    [38, -16, 1.7],
  ];
  for (let i = 0; i < pennantPosts.length; i += 1) {
    const [px, py, ph] = pennantPosts[i];
    const wave1 = Math.sin(world.totalTime * 9.2 + ph) * 3.2;
    const wave2 = Math.sin(world.totalTime * 9.2 + ph - 1.4) * 5.0;

    // Brass pennant mast
    ctx.strokeStyle = '#F5B041';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, py + 7);
    ctx.lineTo(px, py - 9);
    ctx.stroke();

    // Fluttering swallowtail crimson streamer
    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(px, py - 9);
    ctx.quadraticCurveTo(px + 9, py - 9 + wave1, px + 19, py - 6.5 + wave2);
    ctx.lineTo(px + 15, py - 4.5 + wave2 * 0.85);
    ctx.lineTo(px + 18.5, py - 2 + wave2);
    ctx.quadraticCurveTo(px + 8.5, py - 3.2 + wave1, px, py - 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brass mast finial bead
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(px, py - 9.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Twin flickering brass deck lanterns on port & starboard gunwales
  const lanterns: ReadonlyArray<[number, number, number]> = [
    [-34, 15, 0.3],
    [34, 15, 2.5],
  ];
  for (let i = 0; i < lanterns.length; i += 1) {
    const [lx, ly, lph] = lanterns[i];
    const flicker = 0.78 + 0.22 * Math.sin(world.totalTime * 7.8 + lph);
    const haloR = (isReady ? 14 : 10) * flicker;
    const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, haloR);
    lg.addColorStop(0, `rgba(254, 240, 138, ${0.85 * flicker})`);
    lg.addColorStop(0.55, `rgba(245, 158, 11, ${0.32 * flicker})`);
    lg.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, ly, haloR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FEF9C3';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(lx, ly, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Deterministic twinkling 4-point gold glints sparkling off the spilled coin pile
  const glints: ReadonlyArray<[number, number, number]> = [
    [-28, -16, 0.0],
    [26, -12, 1.4],
    [-14, 22, 2.7],
    [30, 18, 4.1],
    [4, -28, 5.2],
  ];
  for (let i = 0; i < glints.length; i++) {
    const [gx, gy, phaseOffset] = glints[i];
    const pulse = 0.5 + 0.5 * Math.sin(world.totalTime * 3.8 + phaseOffset);
    if (pulse < 0.28) continue;
    const size = 3 + pulse * 4.5;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.globalAlpha = Math.min(1, (pulse - 0.25) * 1.25);
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.24, -size * 0.24);
    ctx.lineTo(size, 0);
    ctx.lineTo(size * 0.24, size * 0.24);
    ctx.lineTo(0, size);
    ctx.lineTo(-size * 0.24, size * 0.24);
    ctx.lineTo(-size, 0);
    ctx.lineTo(-size * 0.24, -size * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Crisp post-wave world prompt anchored below the barge
  if (isReady) {
    const label = '[E] / CLICK · OPEN GILDED BAZAAR';
    ctx.font = '600 12px "JetBrains Mono", ui-monospace, monospace';
    const textW = ctx.measureText(label).width;
    const boxW = textW + 20;
    const boxH = 24;
    const boxY = 66;

    ctx.fillStyle = 'rgba(11, 16, 27, 0.90)';
    ctx.strokeStyle = dock.hovered ? '#FDE047' : 'rgba(212, 160, 72, 0.78)';
    ctx.lineWidth = dock.hovered ? 1.8 : 1.25;
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, boxY, boxW, boxH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = dock.hovered ? '#FDE047' : '#F4EFE6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, boxY + boxH / 2 + 0.5);
  }

  ctx.restore();
}

export function renderBountyCrosswind(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (
    !hasActiveBountyMutator(world, 'crosswind') ||
    world.crosswindStrength <= 0.05
  ) {
    return;
  }
  const str = Math.min(1, world.crosswindStrength);
  const dir = world.crosswindDir >= 0 ? 1 : -1;
  ctx.save();
  ctx.lineCap = 'round';

  // Subtle horizontal pale sky-gale ribbons scrolling smoothly across the arena
  for (let i = 0; i < 16; i += 1) {
    const laneY = ((i * 47 + 22) % (WORLD_H - 32)) + 16;
    const speed = 340 + (i % 4) * 95;
    const rawX = (world.totalTime * speed * dir + i * 173) % (WORLD_W + 260);
    const x = rawX < -130 ? rawX + WORLD_W + 260 : rawX > WORLD_W + 130 ? rawX - (WORLD_W + 260) : rawX;
    const len = 85 + (i % 3) * 42;
    const alpha = (0.12 + (i % 3) * 0.055) * str;

    ctx.strokeStyle =
      i % 4 === 0
        ? `rgba(254, 243, 199, ${alpha.toFixed(2)})`
        : `rgba(186, 230, 253, ${alpha.toFixed(2)})`;
    ctx.lineWidth = i % 3 === 0 ? 2.1 : 1.3;
    ctx.beginPath();
    ctx.moveTo(x - dir * len * 0.5, laneY);
    ctx.quadraticCurveTo(
      x,
      laneY + Math.sin(world.totalTime * 5 + i) * 5,
      x + dir * len * 0.5,
      laneY
    );
    ctx.stroke();
  }

  // Subtle directional wind chevron hint near top corners
  const chevAlpha = (0.28 + 0.14 * Math.sin(world.totalTime * 6)) * str;
  ctx.strokeStyle = `rgba(186, 230, 253, ${chevAlpha.toFixed(2)})`;
  ctx.lineWidth = 2.0;
  for (const cx of [140, WORLD_W - 140]) {
    ctx.beginPath();
    ctx.moveTo(cx - dir * 8, 92 - 7);
    ctx.lineTo(cx + dir * 6, 92);
    ctx.lineTo(cx - dir * 8, 92 + 7);
    ctx.stroke();
  }
  ctx.restore();
}

export function renderAimReticle(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  input: InputSnapshotView,
  flags: RenderRuntimeFlags
): void {
  if (
    !flags.running ||
    flags.paused ||
    input.autoAimEnabled ||
    !input.hasMouseMoved ||
    input.usedTouchInput
  ) {
    return;
  }

  const p = world.player;
  const distToMouse = Math.hypot(input.mouseWorldX - p.x, input.mouseWorldY - p.y);

  // Subtle nose aim pip ahead of Barnaby so peripheral vision tracks exact barrel line
  if (distToMouse > 48) {
    const pipDist = Math.min(46, distToMouse - 18);
    const px = p.x + Math.cos(p.aimAngle) * pipDist;
    const py = p.y + Math.sin(p.aimAngle) * pipDist;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(p.aimAngle);
    ctx.strokeStyle = 'rgba(245, 197, 99, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -3.5);
    ctx.lineTo(4, 0);
    ctx.lineTo(-4, 3.5);
    ctx.stroke();
    ctx.restore();
  }

  // Sleek brass lock-bracket around the enemy directly under the mouse cursor
  if (input.mouseHoverTargetId >= 0) {
    const foe = world.enemies.find(
      (e) => e.id === input.mouseHoverTargetId && e.hp > 0
    );
    if (foe) {
      const r = foe.radius + 9;
      const tick = 7;
      ctx.save();
      ctx.translate(foe.x, foe.y);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (let corner = 0; corner < 4; corner += 1) {
        const a = corner * (Math.PI * 0.5) + Math.PI * 0.25;
        const cx = Math.cos(a) * r;
        const cy = Math.sin(a) * r;
        const tx = -Math.sin(a);
        const ty = Math.cos(a);
        ctx.beginPath();
        ctx.moveTo(cx - tx * tick * 0.5, cy - ty * tick * 0.5);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + tx * tick * 0.5, cy + ty * tick * 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

export function renderTouchSticks(
  ctx: CanvasRenderingContext2D,
  dpr: number,
  input: InputSnapshotView,
  flags: RenderRuntimeFlags
): void {
  if (!flags.running || flags.paused) return;
  if (!input.moveTouch && !input.aimTouch) return;

  const cssW = ctx.canvas.width / Math.max(1, dpr);
  const cssH = ctx.canvas.height / Math.max(1, dpr);
  const edgeMargin = 62;
  const clampOrigin = (ox: number, oy: number) => ({
    x: Math.max(edgeMargin, Math.min(Math.max(edgeMargin, cssW - edgeMargin), ox)),
    y: Math.max(edgeMargin, Math.min(Math.max(edgeMargin, cssH - edgeMargin), oy)),
  });

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (input.moveTouch) {
    const { originX, originY, currX, currY } = input.moveTouch;
    const drawOrigin = clampOrigin(originX, originY);
    const drawCurrX = drawOrigin.x + (currX - originX);
    const drawCurrY = drawOrigin.y + (currY - originY);

    ctx.strokeStyle = 'rgba(212, 160, 72, 0.45)';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(drawOrigin.x, drawOrigin.y, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(245, 176, 65, 0.72)';
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(drawCurrX, drawCurrY, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (input.aimTouch) {
    const { originX, originY, currX, currY } = input.aimTouch;
    const drawOrigin = clampOrigin(originX, originY);
    const drawCurrX = drawOrigin.x + (currX - originX);
    const drawCurrY = drawOrigin.y + (currY - originY);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.48)';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(drawOrigin.x, drawOrigin.y, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.strokeStyle = '#F0F9FF';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(drawCurrX, drawCurrY, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Helper to draw a scrolling painterly vertical cliff-wall bulkhead along either side
 * of the arena (`side = -1` for left cliff `[0..edgeX]`, `side = 1` for right cliff `[edgeX..WORLD_W]`).
 * Keeps the exact inner collision plane at `edgeX` razor-sharp while rendering layered rock strata,
 * brass wind-beacon stanchions, weathered hazard trim, and atmospheric storm mist outside it.
 */
function drawVerticalCanyonWall(
  ctx: CanvasRenderingContext2D,
  edgeX: number,
  side: -1 | 1,
  t: number,
  isCrushing: boolean
): void {
  const outerX = side === -1 ? 0 : WORLD_W;
  const wallWidth = Math.abs(edgeX - outerX);
  if (wallWidth <= 1) return;

  const inward = side === -1 ? 1 : -1; // points toward playable center
  const outward = -inward; // points deeper into cliff mass

  ctx.save();
  // Clip strictly to the sealed exterior zone so cliff relief never obscures the playable arena
  ctx.beginPath();
  ctx.rect(Math.min(outerX, edgeX), 0, wallWidth, WORLD_H);
  ctx.clip();

  // 1. Deep atmospheric canyon bedrock gradient
  const baseGrad = ctx.createLinearGradient(outerX, 0, edgeX, 0);
  if (isCrushing) {
    baseGrad.addColorStop(0, '#030812');
    baseGrad.addColorStop(0.65, '#071826');
    baseGrad.addColorStop(1, '#0D293B');
  } else {
    baseGrad.addColorStop(0, '#0E0907');
    baseGrad.addColorStop(0.58, '#231610');
    baseGrad.addColorStop(0.88, '#3B2418');
    baseGrad.addColorStop(1, '#523220');
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(Math.min(outerX, edgeX), 0, wallWidth, WORLD_H);

  // 2. Parallax Layer A (far stepped canyon plateau strata scrolling slowly)
  const farScroll = (t * 28) % 160;
  const farStep = 40;
  ctx.beginPath();
  ctx.moveTo(outerX, -farStep);
  for (let y = -farStep * 2; y <= WORLD_H + farStep * 2; y += farStep) {
    const sy = y + farScroll;
    const idx = Math.floor((y + 4000) / farStep);
    const jag =
      Math.sin(idx * 1.9 + side * 2.1) * 22 +
      Math.cos(idx * 0.85 - side) * 14;
    const ridgeX = edgeX + outward * Math.max(24, Math.min(wallWidth - 18, wallWidth * 0.42 + jag));
    ctx.lineTo(ridgeX, sy);
  }
  ctx.lineTo(outerX, WORLD_H + farStep * 2);
  ctx.closePath();
  ctx.fillStyle = isCrushing ? 'rgba(4, 14, 24, 0.72)' : 'rgba(18, 11, 8, 0.76)';
  ctx.fill();
  ctx.strokeStyle = isCrushing ? 'rgba(45, 212, 191, 0.16)' : 'rgba(217, 119, 6, 0.22)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 3. Parallax Layer B (near sculpted cliff buttresses & fractured rock shelves)
  const nearScroll = (t * 68) % 180;
  const nearStep = 30;
  ctx.beginPath();
  ctx.moveTo(outerX, -nearStep);
  for (let y = -nearStep * 2; y <= WORLD_H + nearStep * 2; y += nearStep) {
    const sy = y + nearScroll;
    const idx = Math.floor((y + 6000) / nearStep);
    const tooth =
      Math.sin(idx * 2.35 + side * 1.4) * 16 +
      Math.cos(idx * 1.15 + side * 0.7) * 9;
    const shelfX = edgeX + outward * Math.max(12, Math.min(wallWidth - 8, 28 + tooth));
    ctx.lineTo(shelfX, sy);
  }
  ctx.lineTo(outerX, WORLD_H + nearStep * 2);
  ctx.closePath();
  const nearGrad = ctx.createLinearGradient(outerX, 0, edgeX, 0);
  if (isCrushing) {
    nearGrad.addColorStop(0, '#040C17');
    nearGrad.addColorStop(0.72, '#0A2233');
    nearGrad.addColorStop(1, '#123A4F');
  } else {
    nearGrad.addColorStop(0, '#130B08');
    nearGrad.addColorStop(0.68, '#2C1B12');
    nearGrad.addColorStop(1, '#4C2E1D');
  }
  ctx.fillStyle = nearGrad;
  ctx.fill();

  // Rim highlight along the sculpted cliff edge
  ctx.strokeStyle = isCrushing ? 'rgba(94, 234, 212, 0.34)' : 'rgba(245, 176, 65, 0.38)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Horizontal sedimentary rock fissure lines scrolling on the near face
  ctx.strokeStyle = isCrushing ? 'rgba(2, 10, 18, 0.45)' : 'rgba(10, 5, 3, 0.48)';
  ctx.lineWidth = 1.4;
  for (let row = -1; row < 12; row += 1) {
    const ry = ((row * 72 + nearScroll * 1.0) % (WORLD_H + 144)) - 72;
    const span = 34 + ((row * 37) % Math.max(40, Math.round(wallWidth * 0.55)));
    ctx.beginPath();
    ctx.moveTo(edgeX + outward * 16, ry);
    ctx.lineTo(edgeX + outward * (16 + span * 0.55), ry + 6 * side);
    ctx.lineTo(edgeX + outward * (16 + span), ry + 2 * side);
    ctx.stroke();
  }

  // 4. Soft drifting storm mist pockets tucked over the outer canyon ledge
  for (let m = 0; m < 4; m += 1) {
    const my = ((m * 210 + t * (22 + m * 5)) % (WORLD_H + 220)) - 110;
    const mx = edgeX + outward * (42 + (m % 2) * 58);
    const mr = 78 + (m % 3) * 26;
    const mist = ctx.createRadialGradient(mx, my, 8, mx, my, mr);
    if (isCrushing) {
      mist.addColorStop(0, 'rgba(45, 212, 191, 0.12)');
      mist.addColorStop(1, 'rgba(45, 212, 191, 0)');
    } else {
      mist.addColorStop(0, 'rgba(251, 191, 36, 0.11)');
      mist.addColorStop(0.55, 'rgba(180, 110, 60, 0.06)');
      mist.addColorStop(1, 'rgba(180, 110, 60, 0)');
    }
    ctx.fillStyle = mist;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Recessed riveted iron-brass retaining rail right inside the cliff edge (12px strip)
  const railW = 12;
  const railX = side === -1 ? edgeX - railW : edgeX;
  const railGrad = ctx.createLinearGradient(railX, 0, railX + railW, 0);
  if (isCrushing) {
    railGrad.addColorStop(0, '#092231');
    railGrad.addColorStop(0.5, '#133C52');
    railGrad.addColorStop(1, '#081B27');
  } else {
    railGrad.addColorStop(0, '#2A1D13');
    railGrad.addColorStop(0.5, '#4A3321');
    railGrad.addColorStop(1, '#22160E');
  }
  ctx.fillStyle = railGrad;
  ctx.fillRect(railX, 0, railW, WORLD_H);

  // Subtle diagonal weathered caution chevrons scrolling along the retaining rail
  const stripeScroll = (t * 68) % 36;
  ctx.strokeStyle = isCrushing ? 'rgba(94, 234, 212, 0.24)' : 'rgba(245, 158, 11, 0.30)';
  ctx.lineWidth = 3;
  for (let sy = -36; sy < WORLD_H + 36; sy += 36) {
    const y = sy + stripeScroll;
    ctx.beginPath();
    ctx.moveTo(railX + 1, y);
    ctx.lineTo(railX + railW - 1, y + 10);
    ctx.stroke();
  }

  // Anchored storm-beacon stanchions + warm pulsing warning lanterns every 160px
  const beaconStep = 160;
  const beaconScroll = (t * 68) % beaconStep;
  for (let by = -beaconStep; by < WORLD_H + beaconStep; by += beaconStep) {
    const y = by + beaconScroll;
    const pulse = 0.55 + 0.45 * Math.sin(t * 4.5 + by * 0.03);
    const lanternX = edgeX + outward * 6;

    // Iron bracket plate
    ctx.fillStyle = isCrushing ? '#0E2E40' : '#3B2818';
    ctx.fillRect(railX + 1, y - 10, railW - 2, 20);
    ctx.strokeStyle = isCrushing ? 'rgba(94, 234, 212, 0.55)' : 'rgba(245, 197, 99, 0.58)';
    ctx.lineWidth = 1;
    ctx.strokeRect(railX + 1, y - 10, railW - 2, 20);

    // Beacon glow halo
    const glow = ctx.createRadialGradient(lanternX, y, 1, lanternX, y, 18);
    if (isCrushing) {
      glow.addColorStop(0, `rgba(94, 234, 212, ${(0.75 * pulse).toFixed(2)})`);
      glow.addColorStop(1, 'rgba(45, 212, 191, 0)');
    } else {
      glow.addColorStop(0, `rgba(253, 224, 71, ${(0.82 * pulse).toFixed(2)})`);
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    }
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lanternX, y, 18, 0, Math.PI * 2);
    ctx.fill();

    // Crisp lamp bulb
    ctx.fillStyle = isCrushing ? '#CCFBF1' : '#FEF08A';
    ctx.beginPath();
    ctx.arc(lanternX, y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // 6. Razor-sharp glowing playable wall seam + soft inward atmospheric drop shadow
  ctx.save();
  const shadowGrad = ctx.createLinearGradient(edgeX, 0, edgeX + inward * 24, 0);
  shadowGrad.addColorStop(0, isCrushing ? 'rgba(6, 20, 32, 0.42)' : 'rgba(18, 10, 6, 0.36)');
  shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(Math.min(edgeX, edgeX + inward * 24), 0, 24, WORLD_H);

  ctx.strokeStyle = isCrushing ? 'rgba(45, 212, 191, 0.85)' : 'rgba(245, 158, 11, 0.88)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(edgeX, 0);
  ctx.lineTo(edgeX, WORLD_H);
  ctx.stroke();

  ctx.strokeStyle = isCrushing ? 'rgba(204, 251, 241, 0.42)' : 'rgba(254, 243, 199, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(edgeX + inward * 1.5, 0);
  ctx.lineTo(edgeX + inward * 1.5, WORLD_H);
  ctx.stroke();
  ctx.restore();
}

/**
 * Renders sealed arena walls for Canyon Corridor, Low Ceiling, Crushing Depth,
 * plus electromagnetic bumper rails for Ricochet Walls and subtle speed-line framing for Overdrive.
 */
export function renderArenaBoundsOverlay(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  const ab = world.arenaBounds;
  const isRicochet = hasActiveBountyMutator(world, 'ricochet_walls');
  const isOverdrive = hasActiveBountyMutator(world, 'overdrive_airspace');
  const isCrushing = world.isFinalMawRun && ab.minX > 0;
  const t = world.totalTime;

  ctx.save();

  // Left & right sculpted canyon / abyssal trench walls (Canyon Corridor or Crushing Depth)
  if (ab.minX > 1) {
    drawVerticalCanyonWall(ctx, ab.minX, -1, t, isCrushing);
    drawVerticalCanyonWall(ctx, ab.maxX, 1, t, isCrushing);
  }

  // Top & bottom sculpted burning cloud-deck / basalt overhang walls (Low Ceiling)
  if (ab.minY > 1) {
    const drawHorizontalTrenchWall = (edgeY: number, isTop: boolean) => {
      const outerY = isTop ? 0 : WORLD_H;
      const wallH = Math.abs(edgeY - outerY);
      const inward = isTop ? 1 : -1;
      const outward = -inward;

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, Math.min(outerY, edgeY), WORLD_W, wallH);
      ctx.clip();

      const grad = ctx.createLinearGradient(0, outerY, 0, edgeY);
      grad.addColorStop(0, '#140805');
      grad.addColorStop(0.62, '#311209');
      grad.addColorStop(1, '#5A210F');
      ctx.fillStyle = grad;
      ctx.fillRect(0, Math.min(outerY, edgeY), WORLD_W, wallH);

      // Scrolling turbulent ember-cloud / basalt overhang ridge
      const drift = (t * 44 * (isTop ? 1 : -1)) % 180;
      const step = 36;
      ctx.beginPath();
      ctx.moveTo(-step, outerY);
      for (let x = -step * 2; x <= WORLD_W + step * 2; x += step) {
        const sx = x + drift;
        const idx = Math.floor((x + 4000) / step);
        const swell = Math.sin(idx * 1.7 + (isTop ? 0 : 2.3)) * 16 + Math.cos(idx * 0.9) * 10;
        const ry = edgeY + outward * Math.max(12, Math.min(wallH - 12, 34 + swell));
        ctx.lineTo(sx, ry);
      }
      ctx.lineTo(WORLD_W + step * 2, outerY);
      ctx.closePath();
      ctx.fillStyle = 'rgba(24, 9, 5, 0.78)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.34)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Recessed brass hazard beam along the sealing deck
      const beamH = 10;
      const beamY = isTop ? edgeY - beamH : edgeY;
      ctx.fillStyle = '#3B180B';
      ctx.fillRect(0, beamY, WORLD_W, beamH);
      const chevronScroll = (t * 52) % 36;
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.32)';
      ctx.lineWidth = 2.8;
      for (let cx = -36; cx < WORLD_W + 36; cx += 36) {
        const x = cx + chevronScroll;
        ctx.beginPath();
        ctx.moveTo(x, beamY + 1);
        ctx.lineTo(x + 10, beamY + beamH - 1);
        ctx.stroke();
      }
      ctx.restore();

      // Razor-sharp inner ceiling/floor edge
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.88)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, edgeY);
      ctx.lineTo(WORLD_W, edgeY);
      ctx.stroke();
      ctx.restore();
    };

    drawHorizontalTrenchWall(ab.minY, true);
    drawHorizontalTrenchWall(ab.maxY, false);
  }

  // Electromagnetic Ricochet Bumper Rails along the active perimeter
  if (isRicochet) {
    const pulse = 0.65 + 0.35 * Math.sin(t * 6.5);
    ctx.strokeStyle = `rgba(34, 211, 238, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(ab.minX + 2, ab.minY + 2, ab.maxX - ab.minX - 4, ab.maxY - ab.minY - 4);
  }

  // Subtle amber-gold perimeter aura for Overdrive Airspace
  if (isOverdrive) {
    const pulse = 0.22 + 0.14 * Math.sin(t * 9);
    ctx.strokeStyle = `rgba(250, 204, 21, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 5;
    ctx.strokeRect(ab.minX + 3, ab.minY + 3, ab.maxX - ab.minX - 6, ab.maxY - ab.minY - 6);
  }

  ctx.restore();
}

/**
 * Renders the M-21+ Blackout Trench atmospheric darkness shroud with Barnaby's
 * nose-lamp cutout + periodic teal sonar ping wave. Drawn BEFORE bullets so all
 * enemy and player projectiles stay 100% emissive and readable.
 */
export function renderBlackoutTrenchOverlay(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (!world.isFinalMawRun || world.mawActiveEvent !== 'blackout_trench') return;

  const p = world.player;
  const ab = world.arenaBounds;
  ctx.save();

  // Radial visibility pocket centered slightly ahead of Barnaby's nose-lamp
  const lampX = p.x + Math.cos(p.aimAngle) * 58;
  const lampY = p.y + Math.sin(p.aimAngle) * 58;
  const darkness = ctx.createRadialGradient(lampX, lampY, 96, lampX, lampY, 340);
  darkness.addColorStop(0, 'rgba(3, 8, 18, 0)');
  darkness.addColorStop(0.55, 'rgba(3, 8, 18, 0.36)');
  darkness.addColorStop(1, 'rgba(2, 6, 15, 0.80)');
  ctx.fillStyle = darkness;
  ctx.fillRect(ab.minX, ab.minY, ab.maxX - ab.minX, ab.maxY - ab.minY);

  // Subtle golden nose-lamp beam glow
  const coneGrad = ctx.createRadialGradient(p.x, p.y, 12, lampX, lampY, 220);
  coneGrad.addColorStop(0, 'rgba(254, 240, 138, 0.14)');
  coneGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.arc(p.x, p.y, 245, p.aimAngle - 0.42, p.aimAngle + 0.42);
  ctx.closePath();
  ctx.fill();

  // Expanding teal sonar ping ring exposing enemy silhouettes across the trench
  if (world.mawSonarPulseRadius > 0) {
    const alpha = Math.max(0, 1 - world.mawSonarPulseRadius / 940);
    ctx.strokeStyle = `rgba(45, 212, 191, ${(alpha * 0.72).toFixed(2)})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, world.mawSonarPulseRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Ping highlight circles on enemies currently crossed by the sonar ring
    for (const e of world.enemies) {
      if (e.hp <= 0) continue;
      const dist = Math.hypot(e.x - p.x, e.y - p.y);
      if (Math.abs(dist - world.mawSonarPulseRadius) < 110) {
        ctx.strokeStyle = `rgba(94, 234, 212, ${(alpha * 0.85).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius + 10, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}
