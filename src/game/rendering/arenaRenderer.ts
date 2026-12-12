import type { BiomeActConfig } from '../biomes';
import { hasActiveBountyMutator, WORLD_H, WORLD_W } from '../engineState';
import type { EngineWorldState } from '../engineState';
import type { InputSnapshotView } from '../inputController';
import type { SpriteAtlas } from '../sprites';
import type { RenderRuntimeFlags } from './types';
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
      bgAsset.image,
      fillMinX - bleed + driftX,
      fillMinY - bleed + driftY,
      fillW + bleed * 2,
      fillH + bleed * 2
    );

    // Calibrated 60-30-10 darkening scrim + subtle vignette so enemy bullets and telegraphs stay razor-sharp
    const scrimTint =
      biome.style === 'cavern'
        ? 'rgba(10, 7, 20, 0.34)'
        : biome.style === 'volcanic'
          ? 'rgba(13, 7, 6, 0.30)'
          : biome.style === 'sanctum'
            ? 'rgba(11, 5, 7, 0.32)'
            : biome.style === 'celestial'
              ? 'rgba(8, 12, 28, 0.42)'
              : 'rgba(9, 14, 26, 0.32)';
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
    vignette.addColorStop(0, 'rgba(6, 9, 16, 0.06)');
    vignette.addColorStop(1, 'rgba(5, 7, 14, 0.44)');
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

  // Drifting twilight clouds or cavern crystal mist
  for (const c of world.clouds) {
    ctx.fillStyle = c.warm
      ? `rgba(${biome.warmCloudRgb}, ${c.alpha})`
      : `rgba(${biome.coolCloudRgb}, ${c.alpha})`;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
    ctx.fill();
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
    // Gilded stained-glass cathedral ribs along extreme edges + subtle astrolabe meridian rings (60% calm dark navy playfield)
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 198, 92, 0.11)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(WORLD_W * 0.5, WORLD_H * 0.5, 250, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.arc(
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      142,
      world.stageElapsedSec * 0.08,
      world.stageElapsedSec * 0.08 + Math.PI * 2
    );
    ctx.stroke();
    ctx.setLineDash([]);

    // Recessed ivory-gold Gothic cathedral buttresses hugging outer top/bottom edges
    ctx.fillStyle = 'rgba(12, 18, 38, 0.48)';
    ctx.strokeStyle = 'rgba(245, 198, 92, 0.24)';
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
  const x = input.mouseWorldX;
  const y = input.mouseWorldY;

  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(212, 160, 72, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(-7, 0);
  ctx.moveTo(7, 0);
  ctx.lineTo(16, 0);
  ctx.moveTo(0, -16);
  ctx.lineTo(0, -7);
  ctx.moveTo(0, 7);
  ctx.lineTo(0, 16);
  ctx.stroke();

  ctx.fillStyle = '#F5B041';
  ctx.beginPath();
  ctx.arc(0, 0, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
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

  ctx.save();

  // Left & right sealed walls (Canyon Corridor or Crushing Depth)
  if (ab.minX > 1) {
    const leftGrad = ctx.createLinearGradient(0, 0, ab.minX, 0);
    leftGrad.addColorStop(0, isCrushing ? '#040B14' : '#120D0B');
    leftGrad.addColorStop(1, isCrushing ? 'rgba(8, 30, 44, 0.92)' : 'rgba(38, 26, 18, 0.90)');
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, ab.minX, WORLD_H);

    const rightGrad = ctx.createLinearGradient(ab.maxX, 0, WORLD_W, 0);
    rightGrad.addColorStop(0, isCrushing ? 'rgba(8, 30, 44, 0.92)' : 'rgba(38, 26, 18, 0.90)');
    rightGrad.addColorStop(1, isCrushing ? '#040B14' : '#120D0B');
    ctx.fillStyle = rightGrad;
    ctx.fillRect(ab.maxX, 0, WORLD_W - ab.maxX, WORLD_H);

    // Subtle hazard seam lines along inner canyon/trench edges
    ctx.strokeStyle = isCrushing ? 'rgba(45, 212, 191, 0.72)' : 'rgba(245, 158, 11, 0.74)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ab.minX, 0);
    ctx.lineTo(ab.minX, WORLD_H);
    ctx.moveTo(ab.maxX, 0);
    ctx.lineTo(ab.maxX, WORLD_H);
    ctx.stroke();

    ctx.strokeStyle = isCrushing ? 'rgba(94, 234, 212, 0.25)' : 'rgba(251, 191, 36, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(ab.minX - 10, 0);
    ctx.lineTo(ab.minX - 10, WORLD_H);
    ctx.moveTo(ab.maxX + 10, 0);
    ctx.lineTo(ab.maxX + 10, WORLD_H);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Top & bottom sealed trench walls (Low Ceiling)
  if (ab.minY > 1) {
    const topGrad = ctx.createLinearGradient(0, 0, 0, ab.minY);
    topGrad.addColorStop(0, '#1C0D08');
    topGrad.addColorStop(1, 'rgba(67, 20, 7, 0.90)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, WORLD_W, ab.minY);

    const botGrad = ctx.createLinearGradient(0, ab.maxY, 0, WORLD_H);
    botGrad.addColorStop(0, 'rgba(67, 20, 7, 0.90)');
    botGrad.addColorStop(1, '#1C0D08');
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, ab.maxY, WORLD_W, WORLD_H - ab.maxY);

    ctx.strokeStyle = 'rgba(251, 146, 60, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, ab.minY);
    ctx.lineTo(WORLD_W, ab.minY);
    ctx.moveTo(0, ab.maxY);
    ctx.lineTo(WORLD_W, ab.maxY);
    ctx.stroke();
  }

  // Electromagnetic Ricochet Bumper Rails along the active perimeter
  if (isRicochet) {
    const pulse = 0.65 + 0.35 * Math.sin(world.totalTime * 6.5);
    ctx.strokeStyle = `rgba(34, 211, 238, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(ab.minX + 2, ab.minY + 2, ab.maxX - ab.minX - 4, ab.maxY - ab.minY - 4);
  }

  // Subtle amber-gold perimeter aura for Overdrive Airspace
  if (isOverdrive) {
    const pulse = 0.22 + 0.14 * Math.sin(world.totalTime * 9);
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
