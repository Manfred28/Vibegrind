import type { BiomeActConfig } from './biomes';
import { CUBE_TYPE_META } from './defenseCatalog';
import { ENEMY_ARCHETYPES } from './enemyRegistry';
import {
  ENEMY_BULLET_CAP,
  EngineWorldState,
  FLOATING_TEXT_CAP,
  MAX_ARC_BOLTS,
  MAX_BLAST_RINGS,
  MAX_FIRE_ZONES,
  MAX_VORTEX_ZONES,
  PARTICLE_CAP,
  PLAYER_BULLET_CAP,
  PLAYER_HITBOX_RADIUS,
  ViewportMetrics,
  WORLD_H,
  WORLD_W,
} from './engineState';
import type { InputSnapshotView } from './inputController';
import type { SpriteAtlas, UnitSpriteKey } from './sprites';
import { RARITY_META } from './types';
import { drawMuzzleFlash, drawSpinningPropBlur } from './unitAnimations';
import type { WaveModifierHandler } from './waveModifiers';

export interface RenderRuntimeFlags {
  running: boolean;
  paused: boolean;
}

/**
 * Pure Canvas 2D world renderer. Mutates zero simulation state and enforces strict
 * depth-layer ordering (Sky -> Modifier Under-Layer -> Fire Zones -> Blast Rings ->
 * Loot -> Enemies -> Player Bullets -> Arc Bolts -> Player -> Enemy Bullets ->
 * Particles -> Floating Texts -> Reticle -> Border -> Touch Sticks).
 */
export function renderGameWorld(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  world: EngineWorldState,
  atlas: SpriteAtlas,
  biome: BiomeActConfig,
  viewport: ViewportMetrics,
  input: InputSnapshotView,
  flags: RenderRuntimeFlags,
  activeModifierHandler: WaveModifierHandler | null
): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // Outer twilight sky bleed
  ctx.fillStyle = biome.outerBleedHex;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Apply DPR + viewport fit + decaying camera shake
  const shakeX =
    world.shakeMagnitude > 0.1
      ? (Math.random() - 0.5) * 2 * world.shakeMagnitude
      : 0;
  const shakeY =
    world.shakeMagnitude > 0.1
      ? (Math.random() - 0.5) * 2 * world.shakeMagnitude
      : 0;

  ctx.scale(viewport.dpr, viewport.dpr);
  ctx.translate(
    viewport.viewOffsetX + shakeX * viewport.viewScale,
    viewport.viewOffsetY + shakeY * viewport.viewScale
  );
  ctx.scale(viewport.viewScale, viewport.viewScale);

  // Clip to 1280x720 wide sky arena
  ctx.beginPath();
  ctx.rect(0, 0, WORLD_W, WORLD_H);
  ctx.clip();

  renderSkyArena(ctx, world, biome, atlas);
  activeModifierHandler?.renderUnderLayer?.(world, ctx);
  renderLavaFissures(ctx, world);
  renderRuneSeals(ctx, world);
  renderWebSlowZones(ctx, world);
  renderVortexZones(ctx, world);
  renderFireZones(ctx, world);
  renderMineProximityRings(ctx, world);
  renderBlastRings(ctx, world);
  renderLootDrops(ctx, world, atlas);
  renderCrackedBaron(ctx, world, atlas);
  renderEnemies(ctx, world, atlas, input.usedTouchInput || input.autoAimEnabled);
  renderEnemyHooks(ctx, world);
  renderPlayerBullets(ctx, world, atlas);
  renderArcBolts(ctx, world);
  renderPlayer(ctx, world, atlas, input.focusActive);
  renderEnemyBullets(ctx, world, atlas);
  renderParticles(ctx, world);
  renderFloatingTexts(ctx, world);
  renderAimReticle(ctx, input, flags);

  // Subtle brass arena perimeter line
  ctx.strokeStyle = biome.borderStroke;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, WORLD_W - 2, WORLD_H - 2);

  ctx.restore();

  // Render screen-space floating virtual joysticks cleanly outside world clip
  renderTouchSticks(ctx, viewport.dpr, input, flags);
}

function renderTouchSticks(
  ctx: CanvasRenderingContext2D,
  dpr: number,
  input: InputSnapshotView,
  flags: RenderRuntimeFlags
): void {
  if (!flags.running || flags.paused) return;
  if (!input.moveTouch && !input.aimTouch) return;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (input.moveTouch) {
    const { originX, originY, currX, currY } = input.moveTouch;
    ctx.strokeStyle = 'rgba(212, 160, 72, 0.45)';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(originX, originY, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(245, 176, 65, 0.72)';
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(currX, currY, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (input.aimTouch) {
    const { originX, originY, currX, currY } = input.aimTouch;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.48)';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(originX, originY, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.strokeStyle = '#F0F9FF';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(currX, currY, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function renderSkyArena(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  biome: BiomeActConfig,
  atlas: SpriteAtlas
): void {
  // Base procedural sky gradient fallback (always rendered first so there is zero flash while loading)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  for (const stop of biome.skyStops) {
    skyGrad.addColorStop(stop.offset, stop.color);
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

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
      -bleed + driftX,
      -bleed + driftY,
      WORLD_W + bleed * 2,
      WORLD_H + bleed * 2
    );

    // Calibrated 60-30-10 darkening scrim + subtle vignette so enemy bullets and telegraphs stay razor-sharp
    const scrimTint =
      biome.style === 'cavern'
        ? 'rgba(10, 7, 20, 0.34)'
        : biome.style === 'volcanic'
          ? 'rgba(13, 7, 6, 0.30)'
          : biome.style === 'sanctum'
            ? 'rgba(11, 5, 7, 0.32)'
            : 'rgba(9, 14, 26, 0.32)';
    ctx.fillStyle = scrimTint;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    const vignette = ctx.createRadialGradient(
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      WORLD_H * 0.28,
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      WORLD_W * 0.64
    );
    vignette.addColorStop(0, 'rgba(6, 9, 16, 0.06)');
    vignette.addColorStop(1, 'rgba(5, 7, 14, 0.44)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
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
  }
}

function renderLavaFissures(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.lavaFissures.length === 0) return;
  for (const f of world.lavaFissures) {
    const t = Math.max(0, Math.min(1, f.age / f.duration));
    const urgent = t > 0.72;
    ctx.save();
    ctx.translate(f.x, f.y);

    // Subtle dark-molten under-layer wash (enemy bullets stay crisp above)
    const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, f.radius);
    grad.addColorStop(0, `rgba(251, 146, 60, ${(0.14 + t * 0.24).toFixed(2)})`);
    grad.addColorStop(0.65, `rgba(234, 88, 12, ${(0.08 + t * 0.16).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(124, 45, 18, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
    ctx.fill();

    // Jagged fissure crack cross in center
    ctx.strokeStyle = urgent ? 'rgba(254, 240, 138, 0.85)' : 'rgba(249, 115, 22, 0.58)';
    ctx.lineWidth = urgent ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.moveTo(-f.radius * 0.45, -8);
    ctx.lineTo(-8, 4);
    ctx.lineTo(10, -5);
    ctx.lineTo(f.radius * 0.45, 7);
    ctx.moveTo(-6, -f.radius * 0.42);
    ctx.lineTo(4, 0);
    ctx.lineTo(-5, f.radius * 0.42);
    ctx.stroke();

    // Expanding inner pressure ring
    ctx.strokeStyle = urgent ? 'rgba(254, 240, 138, 0.78)' : 'rgba(251, 146, 60, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(6, f.radius * t), 0, Math.PI * 2);
    ctx.stroke();

    // Outer dashed boundary + non-color-only countdown arc
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.52)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = urgent ? '#FEF08A' : '#FB923C';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, f.radius + 2, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }
}

function renderRuneSeals(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.runeSeals.length === 0) return;
  for (const s of world.runeSeals) {
    const t = Math.max(0, Math.min(1, s.age / s.duration));
    ctx.save();
    ctx.translate(s.x, s.y);

    if (s.isBoneCage) {
      const armed = s.age >= 0.48;
      const gate = s.gateAngle ?? 0;
      const gateHalf = 0.49;

      // Subtle dark interior tint
      ctx.fillStyle = armed ? 'rgba(127, 29, 29, 0.12)' : 'rgba(127, 29, 29, 0.06)';
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
      ctx.fill();

      // Two curved solid crimson-bone perimeter barrier arcs (leaving 2 wide 56° open exit gates!)
      ctx.strokeStyle = armed ? '#FEF3C7' : 'rgba(254, 243, 199, 0.5)';
      ctx.lineWidth = armed ? 6.5 : 3.2;
      ctx.lineCap = 'round';
      for (const base of [gate, gate + Math.PI]) {
        ctx.beginPath();
        ctx.arc(0, 0, s.radius, base + gateHalf, base + Math.PI - gateHalf);
        ctx.stroke();
      }
      ctx.strokeStyle = armed ? '#DC2626' : 'rgba(220, 38, 38, 0.45)';
      ctx.lineWidth = armed ? 2.8 : 1.5;
      for (const base of [gate, gate + Math.PI]) {
        ctx.beginPath();
        ctx.arc(0, 0, s.radius, base + gateHalf, base + Math.PI - gateHalf);
        ctx.stroke();
      }

      // Bright emerald-gold safe exit gate chevrons so players instantly spot the two exits
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.8)';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([5, 5]);
      for (const g of [gate, gate + Math.PI]) {
        ctx.beginPath();
        ctx.arc(0, 0, s.radius, g - gateHalf * 0.82, g + gateHalf * 0.82);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
      continue;
    }

    if (s.isCrimsonSmash) {
      const urgent = t > 0.76;
      const flash = t > 0.88 && Math.floor(world.totalTime * 28) % 2 === 0;

      // High-impact crimson slam danger zone wash
      const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, s.radius);
      grad.addColorStop(
        0,
        flash ? 'rgba(254, 240, 138, 0.55)' : `rgba(220, 38, 38, ${(0.22 + t * 0.34).toFixed(2)})`
      );
      grad.addColorStop(0.65, `rgba(153, 27, 27, ${(0.14 + t * 0.24).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(69, 10, 10, 0.04)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
      ctx.fill();

      // Heavy outer hazard boundary + gothic impact crosshairs
      ctx.strokeStyle = urgent ? '#FEF08A' : 'rgba(248, 113, 113, 0.85)';
      ctx.lineWidth = urgent ? 3.5 : 2.4;
      ctx.setLineDash([12, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = urgent ? 'rgba(254, 240, 138, 0.7)' : 'rgba(248, 113, 113, 0.45)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-s.radius * 0.85, 0);
      ctx.lineTo(s.radius * 0.85, 0);
      ctx.moveTo(0, -s.radius * 0.85);
      ctx.lineTo(0, s.radius * 0.85);
      ctx.stroke();

      // Expanding pressure ring (fills out to radius as impact nears)
      ctx.strokeStyle = flash ? '#FFFFFF' : urgent ? '#FEF08A' : '#EF4444';
      ctx.lineWidth = urgent ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(8, s.radius * t), 0, Math.PI * 2);
      ctx.stroke();

      // Converging overhead slam shadow (shrinks inward toward impact center!)
      const convergeR = Math.max(12, s.radius * (1 - t * 0.86));
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.78)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, convergeR, 0, Math.PI * 2);
      ctx.stroke();

      // Solid outer countdown sweep arc
      ctx.strokeStyle = urgent ? '#FEF08A' : '#DC2626';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius + 4, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
      ctx.stroke();

      ctx.restore();
      continue;
    }

    // Standard Blood-Sigil Warlock delayed brimstone rune circle
    const urgent = t > 0.72;
    const grad = ctx.createRadialGradient(0, 0, 5, 0, 0, s.radius);
    grad.addColorStop(0, `rgba(220, 38, 38, ${(0.14 + t * 0.24).toFixed(2)})`);
    grad.addColorStop(0.68, `rgba(153, 27, 27, ${(0.08 + t * 0.14).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(69, 10, 10, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
    ctx.fill();

    // Rotating gothic inner rune triangle
    ctx.save();
    ctx.rotate(world.totalTime * 1.4);
    ctx.strokeStyle = urgent ? 'rgba(254, 243, 199, 0.85)' : 'rgba(248, 113, 113, 0.56)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let k = 0; k < 3; k += 1) {
      const a = (k / 3) * Math.PI * 2;
      const rx = Math.cos(a) * s.radius * 0.68;
      const ry = Math.sin(a) * s.radius * 0.68;
      if (k === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Expanding inner pulse + crisp countdown arc
    ctx.strokeStyle = urgent ? 'rgba(254, 243, 199, 0.85)' : 'rgba(220, 38, 38, 0.62)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(6, s.radius * t), 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = urgent ? '#FEF3C7' : '#F87171';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, s.radius + 2, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }
}

function renderWebSlowZones(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.webSlowZones.length === 0) return;
  for (const z of world.webSlowZones) {
    const armed = z.age >= z.telegraphSec;
    const fadeIn = Math.min(1, z.age / Math.max(0.15, z.telegraphSec));
    const fadeOut = Math.min(1, Math.max(0, (z.duration - z.age) / 0.6));
    const env = fadeIn * fadeOut;
    if (env <= 0.01) continue;

    ctx.save();
    ctx.translate(z.x, z.y);

    if (!armed) {
      // Crisp pre-stick violet silk telegraph ring
      const t = z.age / Math.max(0.1, z.telegraphSec);
      ctx.strokeStyle = `rgba(216, 180, 254, ${(0.35 + t * 0.45).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, z.radius * (0.45 + 0.55 * t), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      continue;
    }

    // Translucent dark-violet under-layer wash (keeps enemy bullets bright above)
    const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, z.radius);
    grad.addColorStop(0, `rgba(168, 85, 247, ${(0.24 * env).toFixed(2)})`);
    grad.addColorStop(0.68, `rgba(126, 34, 206, ${(0.14 * env).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(88, 28, 135, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
    ctx.fill();

    // Crisp radial silver-violet cobweb spokes + concentric silk rings
    const spokes = 8;
    ctx.strokeStyle = `rgba(233, 213, 255, ${(0.42 * env).toFixed(2)})`;
    ctx.lineWidth = 1.15;
    for (let k = 0; k < spokes; k += 1) {
      const a = z.seed + (k / spokes) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * z.radius, Math.sin(a) * z.radius);
      ctx.stroke();
    }
    for (const frac of [0.36, 0.68, 0.96]) {
      ctx.beginPath();
      for (let k = 0; k <= spokes; k += 1) {
        const a = z.seed + (k / spokes) * Math.PI * 2;
        const rx = Math.cos(a) * z.radius * frac;
        const ry = Math.sin(a) * z.radius * frac;
        if (k === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.stroke();
    }

    // Subtle outer boundary ring
    ctx.strokeStyle = `rgba(192, 132, 252, ${(0.55 * env).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }
}

function renderEnemyHooks(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.activeHooks.length === 0) return;
  for (const h of world.activeHooks) {
    const owner = world.enemies.find((e) => e.id === h.ownerEnemyId);
    if (!owner) continue;

    ctx.save();
    // Taut iron chain connecting The Scratcher to the barbed claw
    const pulling = h.state === 'pulling';
    ctx.strokeStyle = pulling ? '#FCA5A5' : '#D6D3D1';
    ctx.lineWidth = pulling ? 4.2 : 3.2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(owner.x, owner.y);
    ctx.lineTo(h.x, h.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = pulling ? '#DC2626' : '#57534E';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(owner.x, owner.y);
    ctx.lineTo(h.x, h.y);
    ctx.stroke();

    // Barbed steel claw head
    const headAngle = Math.atan2(h.y - owner.y, h.x - owner.x);
    ctx.translate(h.x, h.y);
    ctx.rotate(headAngle);
    ctx.fillStyle = pulling ? '#FEF3C7' : '#E7E5E4';
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-4, -12);
    ctx.lineTo(2, -4);
    ctx.lineTo(-10, 0);
    ctx.lineTo(2, 4);
    ctx.lineTo(-4, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function renderLootDrops(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas: SpriteAtlas
): void {
  const projCoreColors: Record<string, string> = {
    rivet: '#F5B041',
    flak: '#F97316',
    flare: '#FB923C',
    arc: '#38BDF8',
    sawtooth: '#E2E8F0',
    napalm: '#EF4444',
    glaive: '#FDE047',
    mine: '#F59E0B',
    vortex: '#0EA5E9',
    mortar: '#EA580C',
    soul_lance: '#FB7185',
  };

  for (const drop of world.lootDrops) {
    const meta = RARITY_META[drop.rarity];
    const remaining = drop.maxAge - drop.age;
    const urgent = remaining <= 6;
    const pulse = 1 + Math.sin(world.totalTime * (urgent ? 14 : 5) + drop.id) * 0.1;
    const bobY = Math.sin(world.totalTime * 3.8 + drop.id * 1.3) * 3.2;
    const sway = Math.sin(world.totalTime * 2.4 + drop.id) * 0.085;

    ctx.save();
    ctx.translate(drop.x, drop.y + bobY);

    // Warm rarity radial aura glow beneath crate
    const auraR = drop.kind === 'relic' || drop.kind === 'weapon' ? 28 : 24;
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, auraR);
    aura.addColorStop(0, `${meta.hex}44`);
    aura.addColorStop(0.65, `${meta.hex}18`);
    aura.addColorStop(1, `${meta.hex}00`);
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Urgency countdown arc in final 6s so players feel real risk-reward pressure!
    if (urgent) {
      const frac = Math.max(0, remaining / 6);
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 24, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = `${meta.hex}66`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 20 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    const spriteKey: UnitSpriteKey =
      drop.kind === 'weapon'
        ? 'loot_weapon'
        : drop.kind === 'relic'
          ? 'loot_relic'
          : drop.kind === 'cube'
            ? 'loot_cube'
            : 'loot_module';
    const lootSprite = atlas.units[spriteKey];

    if (lootSprite?.ready) {
      ctx.save();
      ctx.rotate(sway);
      const baseW = drop.kind === 'relic' || drop.kind === 'weapon' ? 42 : 38;
      const drawW = baseW * (0.96 + (pulse - 1) * 0.55);
      const drawH = drawW * (lootSprite.height / lootSprite.width);
      ctx.drawImage(
        lootSprite.canvas,
        -drawW * lootSprite.pivotX,
        -drawH * lootSprite.pivotY,
        drawW,
        drawH
      );
      ctx.restore();

      // Pillar jewel pip on Power Cubes & projectile-hue pip on Attack Modules for instant scan readability
      if (drop.kind === 'cube' && drop.cube) {
        const cubeColor = CUBE_TYPE_META[drop.cube.cubeType].hex;
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(12, 11, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = cubeColor;
        ctx.beginPath();
        ctx.arc(12, 11, 3.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (drop.kind === 'module' && drop.module?.projectileType) {
        const coreColor = projCoreColors[drop.module.projectileType] ?? meta.hex;
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(12, 11, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = coreColor;
        ctx.beginPath();
        ctx.arc(12, 11, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (drop.kind === 'weapon') {
      // Procedural fallback while sprite decodes
      ctx.fillStyle = '#1B2230';
      ctx.strokeStyle = meta.hex;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2 - Math.PI / 6;
        const r = 13.5 * pulse;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = meta.hex;
      ctx.fillRect(-6, -2, 12, 4);
      ctx.fillStyle = '#FFFBEB';
      ctx.fillRect(-2, -5, 4, 10);
    } else if (drop.kind === 'relic') {
      ctx.fillStyle = '#0F2520';
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
        const r = 14.5 * pulse;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F5B041';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(6.5, 0);
      ctx.lineTo(0, 7);
      ctx.lineTo(-6.5, 0);
      ctx.closePath();
      ctx.fill();
    } else if (drop.kind === 'cube' && drop.cube) {
      const cubeColor = CUBE_TYPE_META[drop.cube.cubeType].hex;
      ctx.fillStyle = '#141B29';
      ctx.strokeStyle = meta.hex;
      ctx.lineWidth = 2.1;
      ctx.fillRect(-9.5, -9.5, 19, 19);
      ctx.strokeRect(-9.5, -9.5, 19, 19);

      ctx.fillStyle = cubeColor;
      ctx.fillRect(-5, -5, 10, 10);
      ctx.fillStyle = '#FFFBEB';
      ctx.fillRect(-2, -2, 4, 4);
    } else {
      const coreColor =
        drop.module?.projectileType
          ? (projCoreColors[drop.module.projectileType] ?? meta.hex)
          : meta.hex;
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#18202E';
      ctx.strokeStyle = meta.hex;
      ctx.lineWidth = 2;
      ctx.fillRect(-8.5, -8.5, 17, 17);
      ctx.strokeRect(-8.5, -8.5, 17, 17);
      ctx.fillStyle = coreColor;
      ctx.fillRect(-3.8, -3.8, 7.6, 7.6);
      if (drop.module?.kind === 'projectile') {
        ctx.fillStyle = '#FFFBEB';
        ctx.fillRect(-1.5, -1.5, 3, 3);
      }
    }

    ctx.restore();

    // Crisp label beneath physical drops (scarce drops deserve clear iLvl + rarity readability)
    ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = meta.hex;
    const lvlTag = drop.itemLevel !== undefined ? `iLvl ${drop.itemLevel} · ` : '';
    const text =
      drop.kind === 'weapon'
        ? `WEAPON · ${lvlTag}${drop.label}`
        : drop.kind === 'relic'
          ? `RELIC · ${drop.label}`
          : drop.kind === 'cube'
            ? `CUBE · ${lvlTag}${drop.label}`
            : `${lvlTag}${drop.label}`;
    ctx.fillText(text, drop.x, drop.y + bobY + 32);
  }
}

function renderPlayer(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas: SpriteAtlas,
  focus: boolean
): void {
  const p = world.player;

  // Blink softly during post-hit invulnerability
  if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0) {
    ctx.save();
    ctx.globalAlpha = 0.45;
  } else {
    ctx.save();
  }

  ctx.translate(p.x, p.y);

  const barnabySprite = atlas.units.player_barnaby;
  if (barnabySprite.ready) {
    // Barnaby sprite is illustrated facing UP (12 o'clock) -> align to p.aimAngle
    const recFrac = p.recoilTimer > 0 ? Math.min(1, p.recoilTimer / 0.11) : 0;
    const recPunch = recFrac * recFrac;
    const speed = Math.hypot(p.vx, p.vy);

    ctx.rotate(p.aimAngle + Math.PI / 2 + p.bank * 0.12);
    ctx.translate(0, recPunch * 3.2);
    const bankSquash = 1 - Math.abs(p.bank) * 0.11;
    ctx.scale(bankSquash * (1 + recPunch * 0.05), 1 - recPunch * 0.055);

    const drawW = 70;
    const drawH = drawW * (barnabySprite.height / barnabySprite.width);
    const ox = -drawW * barnabySprite.pivotX;
    const oy = -drawH * barnabySprite.pivotY;

    // Subtle dual wingtip slipstream ribbons when banking/cruising briskly
    if (speed > 135) {
      const slipAlpha = Math.min(0.4, (speed - 135) / 520);
      const slipLen = 14 + Math.min(20, (speed - 135) * 0.08);
      ctx.strokeStyle = `rgba(244, 239, 230, ${slipAlpha.toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-drawW * 0.44, oy + drawH * 0.46);
      ctx.lineTo(-drawW * 0.46 - p.bank * 4, oy + drawH * 0.46 + slipLen);
      ctx.moveTo(drawW * 0.44, oy + drawH * 0.46);
      ctx.lineTo(drawW * 0.46 - p.bank * 4, oy + drawH * 0.46 + slipLen);
      ctx.stroke();
    }

    // Animated billowing 1930s cream silk aviator scarf streaming behind Barnaby's cockpit
    const scarfLen = 22 + Math.min(14, speed * 0.04);
    const wave1 = Math.sin(p.scarfPhase) * 6.5 - p.bank * 6;
    const wave2 = Math.cos(p.scarfPhase * 1.18) * 9.5 - p.bank * 9;
    const scarfStartY = oy + drawH * 0.56;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1A1412';
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(3, scarfStartY);
    ctx.quadraticCurveTo(3 + wave1 * 0.65, scarfStartY + scarfLen * 0.52, 3 + wave2, scarfStartY + scarfLen);
    ctx.stroke();
    ctx.strokeStyle = '#F4EFE6';
    ctx.lineWidth = 3.1;
    ctx.beginPath();
    ctx.moveTo(3, scarfStartY);
    ctx.quadraticCurveTo(3 + wave1 * 0.65, scarfStartY + scarfLen * 0.52, 3 + wave2, scarfStartY + scarfLen);
    ctx.stroke();

    // Spinning antique-brass propeller blur disk ahead of Barnaby's nose
    drawSpinningPropBlur(ctx, 0, oy + 5, 13, world.totalTime, 0, 56);

    ctx.drawImage(barnabySprite.canvas, ox, oy, drawW, drawH);
    if (p.hitFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.hitFlash / 0.14) * 0.38;
      ctx.drawImage(barnabySprite.hitFlash, ox, oy, drawW, drawH);
      ctx.restore();
    }

    // Crisp warm-gold nose muzzle flash when firing ordnance
    if (recFrac > 0.3) {
      ctx.save();
      ctx.translate(0, oy + 2);
      ctx.scale(1, -1);
      drawMuzzleFlash(ctx, 0, 0, recFrac, '#F5B041', 10);
      ctx.restore();
    }
  } else {
    // Instant procedural fallback during initial image decode
    ctx.rotate(p.aimAngle);

    ctx.strokeStyle = '#F4EFE6';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.quadraticCurveTo(
      -15,
      Math.sin(p.scarfPhase) * 6,
      -26,
      Math.cos(p.scarfPhase * 1.2) * 8
    );
    ctx.stroke();

    const wingSpan = 24 * (1 - Math.abs(p.bank) * 0.16);

    ctx.fillStyle = '#991B1B';
    ctx.beginPath();
    ctx.moveTo(-14, -9);
    ctx.lineTo(-22, -10);
    ctx.lineTo(-22, 10);
    ctx.lineTo(-14, 9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = p.hitFlash > 0 ? '#FFFFFF' : '#B91C1C';
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-5, -wingSpan, 13, wingSpan * 2, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F4EFE6';
    ctx.beginPath();
    ctx.arc(1.5, -wingSpan + 6.5, 3.2, 0, Math.PI * 2);
    ctx.arc(1.5, wingSpan - 6.5, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p.hitFlash > 0 ? '#FFFFFF' : '#C68B36';
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.quadraticCurveTo(14, -6.5, -18, -4.5);
    ctx.lineTo(-20, 0);
    ctx.lineTo(-18, 4.5);
    ctx.quadraticCurveTo(14, 6.5, 21, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#3B2820';
    ctx.beginPath();
    ctx.arc(-2, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78350F';
    ctx.beginPath();
    ctx.ellipse(-3, -5.2, 3.2, 1.8, -0.35, 0, Math.PI * 2);
    ctx.ellipse(-3, 5.2, 3.2, 1.8, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(1.2, -2, 1.5, 0, Math.PI * 2);
    ctx.arc(1.2, 2, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(244, 239, 230, 0.65)';
    ctx.lineWidth = 2.2;
    const propLen = 10 + Math.sin(p.propAngle) * 2;
    ctx.beginPath();
    ctx.moveTo(22, -propLen);
    ctx.lineTo(22, propLen);
    ctx.stroke();
  }

  ctx.restore();

  // Active Energy Shield cobalt shimmer ring around Barnaby's biplane
  if (p.maxShield > 0 && p.shield > 0) {
    const esFrac = Math.max(0.15, p.shield / p.maxShield);
    const recharging = p.shield < p.maxShield && p.esDelayTimer <= 0;
    const pulseAlpha =
      p.shieldFlash > 0
        ? 0.72
        : recharging
          ? 0.24 + Math.sin(world.totalTime * 9) * 0.1
          : 0.14 + esFrac * 0.16;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = `rgba(56, 189, 248, ${pulseAlpha.toFixed(2)})`;
    ctx.lineWidth = p.shieldFlash > 0 ? 2.8 : 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Crisp emerald slipstream burst when Evading an incoming shot
  if (p.evadeRingTimer > 0) {
    const prog = 1 - p.evadeRingTimer / 0.42;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = `rgba(52, 211, 153, ${Math.max(0, (1 - prog) * 0.8).toFixed(2)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 22 + prog * 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Sticky silk web snare feedback around Barnaby while slowed inside an Act 2 web patch
  if (p.webSlowed) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = 'rgba(216, 180, 254, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 26, world.totalTime * 1.4, world.totalTime * 1.4 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#E9D5FF';
    ctx.fillText('WEBBED', 0, 38);
    ctx.restore();
  }

  // Bullet-hell Focus Mode hitbox indicator (exact PLAYER_HITBOX_RADIUS = 9.5px fuselage + inner wing-root core)
  if (focus) {
    ctx.save();
    ctx.translate(p.x, p.y);

    // Subtle outer graze reference ring
    ctx.strokeStyle = 'rgba(244, 239, 230, 0.55)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      PLAYER_HITBOX_RADIUS + 7,
      world.totalTime * 2,
      world.totalTime * 2 + Math.PI * 2
    );
    ctx.stroke();
    ctx.setLineDash([]);

    // Exact true-size collision boundary
    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER_HITBOX_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bright center pip for fine alignment
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function renderEnemies(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas: SpriteAtlas,
  usedTouchInput: boolean
): void {
  for (const e of world.enemies) {
    const handler = ENEMY_ARCHETYPES[e.kind];

    // Subtle brass target-lock ring when predictive auto-aim is actively tracking
    if (usedTouchInput && e.id === world.autoAimTargetId) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(world.totalTime * 1.4);
      ctx.strokeStyle = 'rgba(245, 176, 65, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Miniboss double gold-crimson crown ring OR Elite brass halo ring
    if (e.isMiniboss && !handler.isBoss) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(world.totalTime * 0.85);
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.78)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([12, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(-world.totalTime * 1.6);
      ctx.strokeStyle = 'rgba(245, 176, 65, 0.82)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (e.isElite && !handler.isBoss) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(-world.totalTime * 0.9);
      ctx.strokeStyle = 'rgba(245, 176, 65, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Archetype underlay (sniper sightline telegraph, lunge vector, golden bullion aura, etc.)
    handler.drawUnderlay?.(ctx, e, world.totalTime, world.projectileOutlines);

    // Subtle glowing ember ring beneath Ignited cats (Incendiary Flare feedback)
    if (e.igniteTimer > 0) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const pulse = 0.25 + Math.sin(world.totalTime * 14 + e.id) * 0.1;
      ctx.strokeStyle = `rgba(251, 146, 60, ${pulse + 0.3})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        e.radius + 6,
        world.totalTime * 2.5,
        world.totalTime * 2.5 + Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }

    // Scorched molten-crack halo beneath targets vulnerable to Fire DoTs (Magma Mortar feedback)
    if (e.scorchedTimer > 0) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const pulse = 0.35 + Math.sin(world.totalTime * 11 + e.id) * 0.14;
      ctx.strokeStyle = `rgba(249, 115, 22, ${pulse + 0.32})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        e.radius + 10,
        -world.totalTime * 1.8,
        -world.totalTime * 1.8 + Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }

    // Sundered crimson-ivory sigil ring beneath targets vulnerable to all damage (Soul-Shard Lance feedback)
    if (e.sunderTimer > 0) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.strokeStyle = 'rgba(253, 164, 175, 0.78)';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        e.radius + 13,
        world.totalTime * 2.1,
        world.totalTime * 2.1 + Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }

    const sprite = atlas.units[e.kind];
    const flash = e.hitFlash > 0;

    ctx.save();
    ctx.translate(e.x, e.y);

    if (sprite.ready) {
      handler.drawSprite(ctx, e, sprite, flash, world.totalTime);
    } else {
      ctx.rotate(e.angle);
      handler.drawProceduralFallback(ctx, e, flash);
    }

    ctx.restore();

    // Compact HP bar & Enemy Level readout (Act Bosses & Minibosses use the top HUD Boss bar)
    if (!handler.isBoss && !e.isMiniboss) {
      const isTreasure = e.kind === 'treasure_cat';
      const bw = isTreasure ? 76 : Math.max(40, e.radius * 1.9);
      const bx = e.x - bw * 0.5;
      const by = e.y - e.radius - (isTreasure ? 32 : 26);
      if (isTreasure || e.hp < e.maxHp) {
        ctx.fillStyle = 'rgba(11, 17, 30, 0.86)';
        ctx.fillRect(bx, by, bw, isTreasure ? 5.5 : 4.5);
        ctx.fillStyle = isTreasure ? '#FDE047' : e.isElite ? '#F59E0B' : '#FB3640';
        ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), isTreasure ? 5.5 : 4.5);
      }
      if (isTreasure || e.isElite || e.hp < e.maxHp) {
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = isTreasure
          ? '#FDE047'
          : e.isElite
            ? '#F5B041'
            : 'rgba(226, 232, 240, 0.85)';
        ctx.fillText(
          isTreasure
            ? `TREASURE Lv ${e.level}`
            : e.isElite
              ? `ELITE Lv ${e.level}`
              : `Lv ${e.level}`,
          e.x,
          by - 4
        );
      }
    }
  }
}

function renderVortexZones(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  const opacity = world.playerProjectileOpacity;
  for (let i = 0; i < MAX_VORTEX_ZONES; i += 1) {
    const z = world.vortexZones[i];
    if (!z.active) continue;

    const fadeIn = Math.min(1, z.age / 0.18);
    const fadeOut = Math.min(1, Math.max(0, (z.duration - z.age) / 0.35));
    const env = fadeIn * fadeOut;
    if (env <= 0.01) continue;

    const r = z.radius * (0.97 + Math.sin(world.totalTime * 6 + z.seed) * 0.03);

    ctx.save();
    ctx.translate(z.x, z.y);

    // Translucent magnetic cobalt under-layer wash (never obscures enemy shots above)
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    if (z.overcharged) {
      grad.addColorStop(0, `rgba(16, 185, 129, ${0.26 * env * opacity})`);
      grad.addColorStop(0.55, `rgba(56, 189, 248, ${0.14 * env * opacity})`);
      grad.addColorStop(1, 'rgba(14, 116, 144, 0)');
    } else {
      grad.addColorStop(0, `rgba(56, 189, 248, ${0.24 * env * opacity})`);
      grad.addColorStop(0.58, `rgba(2, 132, 199, ${0.12 * env * opacity})`);
      grad.addColorStop(1, 'rgba(12, 74, 110, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Two rotating brass/cobalt magnetic coil arcs drawing the eye cleanly inward
    const spin = world.totalTime * 2.1 + z.seed;
    const arcAlpha = Math.max(0.22, opacity * 0.56) * env;
    ctx.strokeStyle = z.overcharged
      ? `rgba(110, 231, 183, ${arcAlpha})`
      : `rgba(125, 211, 252, ${arcAlpha})`;
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 3; k += 1) {
      const start = spin + k * ((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, start, start + 1.15);
      ctx.stroke();
    }

    // Crisp outer dashed boundary ring
    ctx.strokeStyle = z.overcharged
      ? `rgba(110, 231, 183, ${arcAlpha * 0.9})`
      : `rgba(212, 160, 72, ${arcAlpha * 0.85})`;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, r - 1, -spin * 0.4, -spin * 0.4 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (world.projectileOutlines) {
      ctx.strokeStyle = `rgba(74, 222, 128, ${0.55 * env * Math.max(0.45, opacity)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

function renderMineProximityRings(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.activeMineCount <= 0) return;
  const opacity = world.playerProjectileOpacity;
  for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
    const b = world.playerBullets[i];
    if (!b.active || b.projectileType !== 'mine' || b.mineTriggerRadius <= 0) continue;

    const armedPulse = b.mineArmed
      ? 0.24 + Math.sin(world.totalTime * 7 + i) * 0.08
      : 0.14;

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.strokeStyle = b.mineArmed
      ? `rgba(245, 176, 65, ${(armedPulse * Math.max(0.45, opacity)).toFixed(2)})`
      : `rgba(148, 163, 184, ${(armedPulse * Math.max(0.4, opacity)).toFixed(2)})`;
    ctx.lineWidth = 1.15;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, b.mineTriggerRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (b.mineArmed) {
      // Crisp 4-point clockwork range tick-marks on armed mines
      ctx.rotate(world.totalTime * 0.55 + i);
      ctx.beginPath();
      for (let t = 0; t < 4; t += 1) {
        const a = (t / 4) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * (b.mineTriggerRadius - 4), Math.sin(a) * (b.mineTriggerRadius - 4));
        ctx.lineTo(Math.cos(a) * (b.mineTriggerRadius + 3), Math.sin(a) * (b.mineTriggerRadius + 3));
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

function renderFireZones(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  const opacity = world.playerProjectileOpacity;
  for (let i = 0; i < MAX_FIRE_ZONES; i += 1) {
    const z = world.fireZones[i];
    if (!z.active) continue;

    const fadeIn = Math.min(1, z.age / 0.16);
    const fadeOut = Math.min(1, Math.max(0, (z.duration - z.age) / 0.45));
    const env = fadeIn * fadeOut;
    if (env <= 0.01) continue;

    const wobble = 1 + Math.sin(world.totalTime * 5 + z.seed) * 0.025;
    const r = z.radius * wobble;

    ctx.save();
    ctx.translate(z.x, z.y);

    // Soft translucent burnt-copper under-layer wash (never obscures enemy bullets above)
    const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    if (z.overcharged) {
      grad.addColorStop(0, `rgba(16, 185, 129, ${0.26 * env * opacity})`);
      grad.addColorStop(0.58, `rgba(217, 119, 6, ${0.15 * env * opacity})`);
      grad.addColorStop(1, 'rgba(185, 28, 28, 0)');
    } else {
      grad.addColorStop(0, `rgba(234, 88, 12, ${0.28 * env * opacity})`);
      grad.addColorStop(0.6, `rgba(194, 65, 12, ${0.14 * env * opacity})`);
      grad.addColorStop(1, 'rgba(154, 52, 18, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Subtle inner flickering flame licks
    ctx.fillStyle = z.overcharged
      ? `rgba(110, 231, 183, ${0.16 * env * opacity})`
      : `rgba(251, 191, 36, ${0.15 * env * opacity})`;
    for (let k = 0; k < 3; k += 1) {
      const ang = z.seed + k * 2.094 + world.totalTime * (0.7 + k * 0.25);
      const dist = r * (0.28 + 0.18 * Math.sin(world.totalTime * 3.2 + k + z.seed));
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp dashed antique-amber AoE boundary ring (remains softly legible even at 30% opacity)
    const rimAlpha = Math.max(0.24, opacity * 0.54) * env;
    ctx.strokeStyle = z.overcharged
      ? `rgba(110, 231, 183, ${rimAlpha})`
      : `rgba(251, 191, 36, ${rimAlpha})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      r - 1,
      world.totalTime * 0.35 + z.seed,
      world.totalTime * 0.35 + z.seed + Math.PI * 2
    );
    ctx.stroke();
    ctx.setLineDash([]);

    // Optional subtle green friendly outline around ground/arena AoE footprint
    if (world.projectileOutlines) {
      ctx.strokeStyle = `rgba(74, 222, 128, ${0.56 * env * Math.max(0.45, opacity)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

function renderBlastRings(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  for (let i = 0; i < MAX_BLAST_RINGS; i += 1) {
    const ring = world.blastRings[i];
    if (!ring.active) continue;
    const t = ring.age / ring.maxAge;
    const r = ring.maxRadius * (0.32 + 0.68 * (1 - Math.pow(1 - t, 2)));
    const baseAlpha =
      Math.max(0, 1 - t) * (ring.isFriendly ? world.playerProjectileOpacity : 1);

    ctx.save();
    ctx.globalAlpha = baseAlpha * 0.72;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 2.2 * (1 - t * 0.45);
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, r, 0, Math.PI * 2);
    ctx.stroke();

    if (world.projectileOutlines) {
      ctx.globalAlpha = baseAlpha * 0.58;
      ctx.strokeStyle = ring.isFriendly ? '#4ADE80' : '#F87171';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, r + 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function renderArcBolts(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  const opacity = world.playerProjectileOpacity;
  for (let i = 0; i < MAX_ARC_BOLTS; i += 1) {
    const bolt = world.arcBolts[i];
    if (!bolt.active) continue;

    const lifeFrac = Math.max(0, 1 - bolt.age / bolt.maxAge);
    const alpha = lifeFrac * opacity;
    const dx = bolt.x2 - bolt.x1;
    const dy = bolt.y2 - bolt.y1;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist;
    const ny = dx / dist;
    const segs = Math.max(4, Math.min(7, Math.round(dist / 24)));
    // Slight high-frequency crackle flicker while the chain arc dissipates
    const flicker = Math.floor(world.totalTime * 30) * 1.9;

    const ptsX: number[] = [bolt.x1];
    const ptsY: number[] = [bolt.y1];
    for (let s = 1; s < segs; s += 1) {
      const frac = s / segs;
      const jitter =
        Math.sin(bolt.seed + flicker + s * 5.3) * Math.min(16, dist * 0.16);
      ptsX.push(bolt.x1 + dx * frac + nx * jitter);
      ptsY.push(bolt.y1 + dy * frac + ny * jitter);
    }
    ptsX.push(bolt.x2);
    ptsY.push(bolt.y2);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const traceMain = () => {
      ctx.beginPath();
      ctx.moveTo(ptsX[0], ptsY[0]);
      for (let s = 1; s < ptsX.length; s += 1) {
        ctx.lineTo(ptsX[s], ptsY[s]);
      }
    };

    // Secondary forked electric branch off midpoint
    const midIdx = Math.max(1, Math.floor(segs * 0.5));
    const branchSign = Math.sin(bolt.seed * 2.3) >= 0 ? 1 : -1;
    const branchLen = Math.min(28, dist * 0.28);
    const bx1 = ptsX[midIdx];
    const by1 = ptsY[midIdx];
    const bx2 = bx1 + (dx / dist) * (branchLen * 0.55) + nx * branchSign * (branchLen * 0.58);
    const by2 = by1 + (dy / dist) * (branchLen * 0.55) + ny * branchSign * (branchLen * 0.58);
    const bx3 = bx2 + (dx / dist) * (branchLen * 0.45) + nx * branchSign * (branchLen * 0.25);
    const by3 = by2 + (dy / dist) * (branchLen * 0.45) + ny * branchSign * (branchLen * 0.25);

    if (world.projectileOutlines) {
      ctx.globalAlpha = alpha * 0.52;
      ctx.strokeStyle = '#4ADE80';
      ctx.lineWidth = 5.6;
      traceMain();
      ctx.stroke();
    }

    // Outer electric cobalt/emerald plasma aura
    ctx.globalAlpha = alpha * 0.42;
    ctx.strokeStyle = bolt.overcharged ? '#34D399' : '#0EA5E9';
    ctx.lineWidth = 6.0;
    traceMain();
    ctx.stroke();

    // Crisp mid electric lightning channel + side fork
    ctx.globalAlpha = alpha * 0.94;
    ctx.strokeStyle = bolt.overcharged ? '#6EE7B7' : '#38BDF8';
    ctx.lineWidth = 2.6;
    traceMain();
    ctx.stroke();

    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bx1, by1);
    ctx.lineTo(bx2, by2);
    ctx.lineTo(bx3, by3);
    ctx.stroke();

    // Razor white-hot lightning core
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#F0F9FF';
    ctx.lineWidth = 1.25;
    traceMain();
    ctx.stroke();

    // Bright electric node flash at destination target
    ctx.fillStyle = '#F0F9FF';
    ctx.beginPath();
    ctx.arc(bolt.x2, bolt.y2, 3.4 * lifeFrac, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

/**
 * Draws Arc Spark as actual crackling forked lightning in flight from the very first frame!
 */
function renderLiveArcLightning(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  b: EngineWorldState['playerBullets'][number],
  index: number,
  isOvercharged: boolean,
  fullDetail: boolean
): void {
  const cos = Math.cos(b.angle);
  const sin = Math.sin(b.angle);
  const nx = -sin;
  const ny = cos;

  // Bolt length stretches smoothly out of the muzzle up to 44px (52px overcharged)
  const traveled = Math.hypot(b.x - b.originX, b.y - b.originY);
  const maxLen = isOvercharged ? 52 : 42;
  const boltLen = Math.max(14, Math.min(maxLen, traveled + 12));
  const tailX = b.x - cos * boltLen;
  const tailY = b.y - sin * boltLen;

  // Crisp ~28Hz deterministic lightning crackle jitter
  const tick = Math.floor(world.totalTime * 28) * 3.7 + b.vfxSeed + index * 1.3;
  const segs = fullDetail ? 5 : 3;

  const px: number[] = [tailX];
  const py: number[] = [tailY];
  for (let s = 1; s < segs; s += 1) {
    const frac = s / segs;
    // Taper amplitude near tail and head so the spear tracks cleanly along its hitbox
    const env = Math.sin(frac * Math.PI);
    const amp = (isOvercharged ? 8.2 : 6.4) * env;
    const jitter = Math.sin(tick + s * 6.1) * amp;
    px.push(tailX + cos * (boltLen * frac) + nx * jitter);
    py.push(tailY + sin * (boltLen * frac) + ny * jitter);
  }
  px.push(b.x + cos * 6);
  py.push(b.y + sin * 6);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const traceShaft = () => {
    ctx.beginPath();
    ctx.moveTo(px[0], py[0]);
    for (let s = 1; s < px.length; s += 1) {
      ctx.lineTo(px[s], py[s]);
    }
  };

  // Optional friendly green outline halo
  if (world.projectileOutlines) {
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.58)';
    ctx.lineWidth = isOvercharged ? 6.4 : 5.2;
    traceShaft();
    ctx.stroke();
  }

  // Outer electric aura
  ctx.strokeStyle = isOvercharged ? 'rgba(52, 211, 153, 0.42)' : 'rgba(14, 165, 233, 0.42)';
  ctx.lineWidth = isOvercharged ? 6.8 : 5.4;
  traceShaft();
  ctx.stroke();

  // Primary electric cyan/emerald lightning shaft
  ctx.strokeStyle = isOvercharged ? '#6EE7B7' : '#38BDF8';
  ctx.lineWidth = isOvercharged ? 3.0 : 2.3;
  traceShaft();
  ctx.stroke();

  // Live crackling side-fork spur off mid-bolt
  if (fullDetail && px.length >= 4) {
    const fi = 2;
    const fSign = Math.sin(tick * 1.7) >= 0 ? 1 : -1;
    const fLen = isOvercharged ? 15 : 11.5;
    const fx1 = px[fi];
    const fy1 = py[fi];
    const fx2 = fx1 + cos * (fLen * 0.52) + nx * fSign * (fLen * 0.56);
    const fy2 = fy1 + sin * (fLen * 0.52) + ny * fSign * (fLen * 0.56);
    const fx3 = fx2 + cos * (fLen * 0.48) + nx * fSign * (fLen * 0.2);
    const fy3 = fy2 + sin * (fLen * 0.48) + ny * fSign * (fLen * 0.2);

    ctx.strokeStyle = isOvercharged ? '#A7F3D0' : '#7DD3FC';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(fx1, fy1);
    ctx.lineTo(fx2, fy2);
    ctx.lineTo(fx3, fy3);
    ctx.stroke();
  }

  // White-hot lightning filament core
  ctx.strokeStyle = '#F0F9FF';
  ctx.lineWidth = isOvercharged ? 1.45 : 1.15;
  traceShaft();
  ctx.stroke();

  // Brief muzzle Tesla discharge tether during the first 65ms of launch!
  if (fullDetail && b.age < 0.065 && traveled > 10 && traveled < 130) {
    const tetherAlpha = 1 - b.age / 0.065;
    const midX = (b.originX + tailX) * 0.5 + nx * Math.sin(tick * 2.3) * 6;
    const midY = (b.originY + tailY) * 0.5 + ny * Math.sin(tick * 2.3) * 6;
    ctx.globalAlpha *= tetherAlpha * 0.72;
    ctx.strokeStyle = isOvercharged ? '#6EE7B7' : '#7DD3FC';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(b.originX, b.originY);
    ctx.lineTo(midX, midY);
    ctx.lineTo(tailX, tailY);
    ctx.stroke();
  }

  ctx.restore();
}

function renderPlayerBullets(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas: SpriteAtlas
): void {
  const normalSet = world.projectileOutlines
    ? atlas.playerOutlined
    : atlas.player;
  const overchargeSet = world.projectileOutlines
    ? atlas.playerOverchargedOutlined
    : atlas.playerOvercharged;
  const fullDetail = world.activePlayerBulletCount <= 420;

  ctx.save();
  ctx.globalAlpha = world.playerProjectileOpacity;

  for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
    const b = world.playerBullets[i];
    if (!b.active) continue;

    if (b.isShrapnel) {
      // Crisp tapered splinter (spectral comet tail for Bone-Wisps, hot amber slag for Mortar, brass for Flak)
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      if (b.projectileType === 'soul_lance') {
        if (fullDetail) {
          ctx.strokeStyle = 'rgba(253, 164, 175, 0.55)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-4, 0);
          ctx.lineTo(-16, 0);
          ctx.stroke();
        }
        ctx.fillStyle = '#FDA4AF';
        ctx.beginPath();
        ctx.moveTo(7.0, 0);
        ctx.lineTo(0, -2.7);
        ctx.lineTo(-5.2, 0);
        ctx.lineTo(0, 2.7);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(1.2, 0, 1.35, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.projectileType === 'flare') {
        // Bouncing molten slag ember from Magma Mortar
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(0.8, 0, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.moveTo(6.2, 0);
        ctx.lineTo(-4.0, -2.0);
        ctx.lineTo(-4.0, 2.0);
        ctx.closePath();
        ctx.fill();
      }
      if (world.projectileOutlines) {
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.62)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
      ctx.restore();
      continue;
    }

    const isOvercharged = b.overchargeLevel > 0;
    const stamp = isOvercharged
      ? overchargeSet[b.projectileType]
      : normalSet[b.projectileType];
    const half = stamp.width * 0.5;

    if (isOvercharged) {
      // Keep Overcharged mega-shots clearly visible even when player projectile opacity is dialed down
      const ocAlpha = Math.max(0.84, world.playerProjectileOpacity);
      const ringR = Math.max(11, b.radius * 1.5) + Math.min(3, b.overchargeLevel) * 1.6;
      const pulse = 0.88 + Math.sin(world.totalTime * 18 + i) * 0.12;
      ctx.save();
      ctx.globalAlpha = ocAlpha;
      ctx.translate(b.x, b.y);
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.92)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, ringR * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, ringR * 0.68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const prevAlpha = ctx.globalAlpha;
    if (isOvercharged) {
      ctx.globalAlpha = Math.max(0.86, world.playerProjectileOpacity);
    }

    // --- LIVE PER-ARCHETYPE IDENTITY TRAILS & LIGHTNING ---
    if (b.projectileType === 'arc') {
      // Actual crackling forked lightning from frame 1!
      renderLiveArcLightning(ctx, world, b, i, isOvercharged, fullDetail);
    } else if (fullDetail) {
      const cos = Math.cos(b.angle);
      const sin = Math.sin(b.angle);
      if (b.projectileType === 'rivet') {
        // Velocity-stretched brass-gold ballistic tracer tail (grows as accelMult ramps!)
        const accelBoost = Math.min(1, b.age / 0.35);
        const tailLen = 15 + accelBoost * 14;
        ctx.strokeStyle = isOvercharged
          ? 'rgba(110, 231, 183, 0.55)'
          : `rgba(253, 224, 71, ${(0.34 + accelBoost * 0.24).toFixed(2)})`;
        ctx.lineWidth = 2.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x - cos * 6, b.y - sin * 6);
        ctx.lineTo(b.x - cos * (6 + tailLen), b.y - sin * (6 + tailLen));
        ctx.stroke();
      } else if (b.projectileType === 'flare') {
        // Flickering layered magnesium flame comet plume
        const wag = Math.sin(world.totalTime * 34 + b.vfxSeed) * 3.2;
        const nx = -sin;
        const ny = cos;
        const tailLen = 22 + Math.sin(world.totalTime * 26 + i) * 4;
        ctx.fillStyle = isOvercharged
          ? 'rgba(52, 211, 153, 0.55)'
          : 'rgba(249, 115, 22, 0.62)';
        ctx.beginPath();
        ctx.moveTo(b.x - cos * 4 + nx * 3.8, b.y - sin * 4 + ny * 3.8);
        ctx.lineTo(b.x - cos * tailLen + nx * wag, b.y - sin * tailLen + ny * wag);
        ctx.lineTo(b.x - cos * 4 - nx * 3.8, b.y - sin * 4 - ny * 3.8);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(254, 240, 138, 0.82)';
        ctx.beginPath();
        ctx.moveTo(b.x - cos * 4 + nx * 2.0, b.y - sin * 4 + ny * 2.0);
        ctx.lineTo(
          b.x - cos * (tailLen * 0.58) + nx * (wag * 0.5),
          b.y - sin * (tailLen * 0.58) + ny * (wag * 0.5)
        );
        ctx.lineTo(b.x - cos * 4 - nx * 2.0, b.y - sin * 4 - ny * 2.0);
        ctx.closePath();
        ctx.fill();
      } else if (b.projectileType === 'flak') {
        // Subtle flak smoke wisp + sputtering fuse tail behind the artillery shell
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x - cos * 8, b.y - sin * 8);
        ctx.lineTo(b.x - cos * 20, b.y - sin * 20);
        ctx.stroke();
      } else if (b.projectileType === 'napalm') {
        // Wavy burning oil-wick trail behind tumbling canister
        const nx = -sin;
        const ny = cos;
        const w1 = Math.sin(world.totalTime * 22 + b.vfxSeed) * 3.5;
        ctx.strokeStyle = isOvercharged
          ? 'rgba(52, 211, 153, 0.58)'
          : 'rgba(234, 88, 12, 0.65)';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x - cos * 6, b.y - sin * 6);
        ctx.quadraticCurveTo(
          b.x - cos * 14 + nx * w1,
          b.y - sin * 14 + ny * w1,
          b.x - cos * 22 - nx * (w1 * 0.6),
          b.y - sin * 22 - ny * (w1 * 0.6)
        );
        ctx.stroke();
      } else if (b.projectileType === 'mortar') {
        // Molten volcanic slag wake behind lobbed mortar bomb
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.5)';
        ctx.lineWidth = 3.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x - cos * 6, b.y - sin * 6);
        ctx.lineTo(b.x - cos * 20, b.y - sin * 20);
        ctx.stroke();
      } else if (b.projectileType === 'soul_lance') {
        // Luminous crimson-rose spectral wake ribbon streaming behind crystal javelin
        ctx.strokeStyle = isOvercharged
          ? 'rgba(52, 211, 153, 0.55)'
          : 'rgba(244, 63, 94, 0.58)';
        ctx.lineWidth = 3.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x - cos * 7, b.y - sin * 7);
        ctx.lineTo(b.x - cos * 30, b.y - sin * 30);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 228, 230, 0.78)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(b.x - cos * 5, b.y - sin * 5);
        ctx.lineTo(b.x - cos * 22, b.y - sin * 22);
        ctx.stroke();
      }
    }

    // --- PRE-BAKED HIGH-DETAIL STAMP + DYNAMIC ROTATION/MOTION ---
    ctx.save();
    ctx.translate(b.x, b.y);
    if (b.projectileType === 'sawtooth') {
      const spinRate = 18 + b.bounceStacks * 7;
      ctx.rotate(b.age * spinRate);
      if (fullDetail) {
        // High-RPM circular blade blur arcs (heats up golden-orange with ricochet stacks!)
        const blurColor =
          b.bounceStacks >= 2
            ? 'rgba(251, 146, 60, 0.78)'
            : b.bounceStacks === 1
              ? 'rgba(254, 240, 138, 0.62)'
              : 'rgba(226, 232, 240, 0.36)';
        ctx.strokeStyle = blurColor;
        ctx.lineWidth = b.bounceStacks > 0 ? 1.8 : 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, 11.4 + b.bounceStacks * 0.6, 0, Math.PI * 0.75);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 11.4 + b.bounceStacks * 0.6, Math.PI, Math.PI * 1.75);
        ctx.stroke();
      }
    } else if (b.projectileType === 'glaive') {
      ctx.rotate(b.age * (b.hasReversed ? -22 : 19));
      if (fullDetail) {
        // Spinning brass/ivory aerodynamic boomerang slipstream arcs
        ctx.strokeStyle = b.hasReversed
          ? 'rgba(254, 240, 138, 0.78)'
          : 'rgba(212, 160, 72, 0.44)';
        ctx.lineWidth = b.hasReversed ? 2.0 : 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, 12.2, 0.15, 1.45);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 12.2, Math.PI + 0.15, Math.PI + 1.45);
        ctx.stroke();
      }
    } else if (b.projectileType === 'mine') {
      const pulse = b.mineArmed ? 1 + Math.sin(b.age * 10) * 0.06 : 0.94;
      ctx.scale(pulse, pulse);
      ctx.rotate(b.age * 1.2);
    } else if (b.projectileType === 'vortex') {
      ctx.rotate(b.age * 10);
      if (fullDetail) {
        // Orbiting cyan magnetic flux arcs around travelling dynamo orb
        ctx.strokeStyle = isOvercharged
          ? 'rgba(110, 231, 183, 0.72)'
          : 'rgba(125, 211, 252, 0.72)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 11.5, 0, 1.2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 11.5, Math.PI, Math.PI + 1.2);
        ctx.stroke();
      }
    } else if (b.projectileType === 'napalm') {
      ctx.rotate(b.angle + Math.sin(b.age * 12) * 0.24);
    } else if (b.projectileType === 'mortar') {
      // Subtle parabolic lob-height swell mid-flight so Mortar feels genuinely lofted!
      const lifeFrac = Math.min(1, b.age / Math.max(0.2, b.lifetime));
      const lobScale = 0.9 + Math.sin(lifeFrac * Math.PI) * 0.28;
      ctx.scale(lobScale, lobScale);
      ctx.rotate(b.age * 7.5);
    } else {
      ctx.rotate(b.angle);
    }

    ctx.drawImage(stamp, -half, -half);

    // Armed Clockwork Sky-Mine pulsing crimson-amber detonator lamp overlay
    if (b.projectileType === 'mine') {
      const blink = b.mineArmed ? 0.55 + 0.45 * Math.sin(world.totalTime * 14 + i) : 0.35;
      ctx.fillStyle = b.mineArmed
        ? `rgba(244, 63, 94, ${blink.toFixed(2)})`
        : 'rgba(148, 163, 184, 0.75)';
      ctx.beginPath();
      ctx.arc(0, 0, b.mineArmed ? 2.8 : 2.1, 0, Math.PI * 2);
      ctx.fill();
      if (b.mineArmed && blink > 0.72) {
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(0, 0, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    if (isOvercharged) {
      ctx.globalAlpha = prevAlpha;
    }
  }

  ctx.restore();
}

function renderEnemyBullets(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas: SpriteAtlas
): void {
  const enemySet = world.projectileOutlines ? atlas.enemyOutlined : atlas.enemy;
  const fullDetail = world.activeEnemyBulletCount <= 260;

  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = world.enemyBullets[i];
    if (!b.active) continue;

    // Live flickering flame wakes behind Act 3 Molten Core fireballs & flame-serpents!
    if (
      fullDetail &&
      (b.style === 'pyro_ring_orb' || b.style === 'magma_glob' || b.style === 'slag_shard')
    ) {
      const cos = Math.cos(b.angle);
      const sin = Math.sin(b.angle);
      const nx = -sin;
      const ny = cos;
      const tailLen = b.style === 'magma_glob' ? 22 : b.waveAmp > 0 ? 20 : 15;
      const wag = Math.sin(world.totalTime * 28 + i * 1.7) * 3.0;
      const halfW = b.style === 'magma_glob' ? 5.2 : 3.6;

      ctx.fillStyle = 'rgba(234, 88, 12, 0.54)';
      ctx.beginPath();
      ctx.moveTo(b.x - cos * 3 + nx * halfW, b.y - sin * 3 + ny * halfW);
      ctx.lineTo(b.x - cos * tailLen + nx * wag, b.y - sin * tailLen + ny * wag);
      ctx.lineTo(b.x - cos * 3 - nx * halfW, b.y - sin * 3 - ny * halfW);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(254, 240, 138, 0.72)';
      ctx.beginPath();
      ctx.moveTo(b.x - cos * 2 + nx * (halfW * 0.5), b.y - sin * 2 + ny * (halfW * 0.5));
      ctx.lineTo(
        b.x - cos * (tailLen * 0.55) + nx * (wag * 0.5),
        b.y - sin * (tailLen * 0.55) + ny * (wag * 0.5)
      );
      ctx.lineTo(b.x - cos * 2 - nx * (halfW * 0.5), b.y - sin * 2 - ny * (halfW * 0.5));
      ctx.closePath();
      ctx.fill();
    } else if (
      fullDetail &&
      (b.style === 'hell_ember' || b.style === 'bone_lance' || b.style === 'crimson_bolt')
    ) {
      // Gothic cathedral occult wakes for Act 4 Ashen Sanctum projectiles
      const cos = Math.cos(b.angle);
      const sin = Math.sin(b.angle);
      const nx = -sin;
      const ny = cos;
      const tailLen = b.style === 'bone_lance' ? 24 : b.waveAmp > 0 ? 22 : 17;
      const wag = Math.sin(world.totalTime * 24 + i * 2.1) * (b.style === 'bone_lance' ? 1.4 : 3.2);
      const halfW = b.style === 'bone_lance' ? 4.4 : 3.8;

      ctx.fillStyle =
        b.style === 'bone_lance'
          ? 'rgba(254, 243, 199, 0.42)'
          : 'rgba(185, 28, 28, 0.58)';
      ctx.beginPath();
      ctx.moveTo(b.x - cos * 3 + nx * halfW, b.y - sin * 3 + ny * halfW);
      ctx.lineTo(b.x - cos * tailLen + nx * wag, b.y - sin * tailLen + ny * wag);
      ctx.lineTo(b.x - cos * 3 - nx * halfW, b.y - sin * 3 - ny * halfW);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle =
        b.style === 'bone_lance'
          ? 'rgba(220, 38, 38, 0.72)'
          : 'rgba(252, 165, 165, 0.78)';
      ctx.beginPath();
      ctx.moveTo(b.x - cos * 2 + nx * (halfW * 0.48), b.y - sin * 2 + ny * (halfW * 0.48));
      ctx.lineTo(
        b.x - cos * (tailLen * 0.58) + nx * (wag * 0.5),
        b.y - sin * (tailLen * 0.58) + ny * (wag * 0.5)
      );
      ctx.lineTo(b.x - cos * 2 - nx * (halfW * 0.48), b.y - sin * 2 - ny * (halfW * 0.48));
      ctx.closePath();
      ctx.fill();
    }

    const stamp = enemySet[b.style];
    const half = stamp.width * 0.5;
    const splitCount = b.splitCount ?? 0;
    const isSplittingOrb = splitCount > 0;

    if (isSplittingOrb) {
      // High-visibility splitting magma orb: larger, brighter, with unmistakable fuse & split-direction telegraph
      const fuseUrgency = Math.max(0, Math.min(1, 1 - b.lifetime / 0.85));
      const pulse = 1 + Math.sin(world.totalTime * (14 + fuseUrgency * 18) + i) * (0.08 + fuseUrgency * 0.1);
      const scale = (1.42 + fuseUrgency * 0.34) * pulse;
      const drawSize = stamp.width * scale;
      const drawHalf = drawSize * 0.5;

      ctx.save();
      // Hot outer corona to separate splitting bombs from regular orbs immediately
      const haloR = b.radius * (2.35 + fuseUrgency * 0.85);
      const grad = ctx.createRadialGradient(b.x, b.y, b.radius * 0.3, b.x, b.y, haloR);
      grad.addColorStop(0, `rgba(254, 249, 195, ${(0.58 + fuseUrgency * 0.32).toFixed(2)})`);
      grad.addColorStop(0.55, `rgba(251, 146, 60, ${(0.34 + fuseUrgency * 0.34).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Contracting fuse ring + radial split-spoke ticks showing exact split angles before detonation
      const ringR = b.radius * (2.8 - fuseUrgency * 1.15);
      ctx.strokeStyle =
        fuseUrgency > 0.55
          ? `rgba(254, 240, 138, ${(0.65 + fuseUrgency * 0.35).toFixed(2)})`
          : `rgba(251, 191, 36, ${(0.42 + fuseUrgency * 0.35).toFixed(2)})`;
      ctx.lineWidth = fuseUrgency > 0.55 ? 2.4 : 1.7;
      ctx.beginPath();
      ctx.arc(b.x, b.y, ringR, 0, Math.PI * 2);
      ctx.stroke();

      const spokeInner = b.radius * 1.1;
      const spokeOuter = ringR + 5 + fuseUrgency * 9;
      ctx.strokeStyle = `rgba(255, 251, 235, ${(0.4 + fuseUrgency * 0.55).toFixed(2)})`;
      ctx.lineWidth = 1.6 + fuseUrgency * 0.9;
      for (let s = 0; s < splitCount; s += 1) {
        const sa = b.angle + (s / splitCount) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(b.x + Math.cos(sa) * spokeInner, b.y + Math.sin(sa) * spokeInner);
        ctx.lineTo(b.x + Math.cos(sa) * spokeOuter, b.y + Math.sin(sa) * spokeOuter);
        ctx.stroke();
      }

      // Enlarged magma stamp + bright incandescent core
      ctx.drawImage(stamp, b.x - drawHalf, b.y - drawHalf, drawSize, drawSize);
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.52 + fuseUrgency * 0.42).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * (0.58 + fuseUrgency * 0.28), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (
      b.style === 'crimson_orb' ||
      b.style === 'amber_yarn' ||
      b.style === 'venom_orb' ||
      b.style === 'silk_bolus' ||
      b.style === 'magma_glob' ||
      b.style === 'pyro_ring_orb' ||
      b.style === 'hell_ember' ||
      b.style === 'crimson_bolt'
    ) {
      ctx.drawImage(stamp, b.x - half, b.y - half);
    } else {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.drawImage(stamp, -half, -half);
      ctx.restore();
    }
  }
}

function renderParticles(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  for (let i = 0; i < PARTICLE_CAP; i += 1) {
    const pt = world.particles[i];
    if (!pt.active) continue;
    const alpha = Math.max(0, 1 - pt.age / pt.maxAge);
    const r = pt.size * (0.4 + alpha * 0.6);

    if (pt.shape === 'dot') {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.shape === 'smoke') {
      const smokeR = pt.size * (0.68 + (1 - alpha) * 1.15);
      ctx.globalAlpha = alpha * 0.66;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, smokeR, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.shape === 'spark') {
      const spd = Math.hypot(pt.vx, pt.vy);
      const nx = spd > 1 ? pt.vx / spd : Math.cos(pt.angle);
      const ny = spd > 1 ? pt.vy / spd : Math.sin(pt.angle);
      const len = Math.max(5, r * 3.2);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = Math.max(1.2, r * 0.68);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x - nx * len, pt.y - ny * len);
      ctx.stroke();
    } else if (pt.shape === 'feather') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.4, r * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (pt.shape === 'shard') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.moveTo(r * 1.45, 0);
      ctx.lineTo(0, r * 0.72);
      ctx.lineTo(-r * 1.25, 0);
      ctx.lineTo(0, -r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (pt.shape === 'coin') {
      const flipW = Math.max(0.24, Math.abs(Math.cos(pt.angle)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y);
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * flipW, r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.arc(-r * flipW * 0.25, -r * 0.25, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (pt.shape === 'web') {
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle);
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 1.3, -r * 0.45);
      ctx.lineTo(0, 0);
      ctx.lineTo(r * 1.35, -r * 0.3);
      ctx.moveTo(0, 0);
      ctx.lineTo(r * 0.55, r * 1.05);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

function renderFloatingTexts(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  ctx.textAlign = 'center';
  for (let i = 0; i < FLOATING_TEXT_CAP; i += 1) {
    const ft = world.floatingTexts[i];
    if (!ft.active) continue;
    const alpha = Math.max(0, 1 - Math.pow(ft.age / ft.maxAge, 1.8));
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${Math.round(13 * ft.scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = 'rgba(11, 17, 30, 0.85)';
    ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;
}

function renderAimReticle(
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

function renderCrackedBaron(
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
    ctx.drawImage(sprite.canvas, -drawW / 2, -drawH / 2, drawW, drawH);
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

