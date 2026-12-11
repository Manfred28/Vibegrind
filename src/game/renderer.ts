import type { BiomeActConfig } from './biomes';
import {
  EngineWorldState,
  ViewportMetrics,
  WORLD_H,
  WORLD_W,
} from './engineState';
import type { InputSnapshotView } from './inputController';
import {
  renderAimReticle,
  renderArenaBoundsOverlay,
  renderBlackoutTrenchOverlay,
  renderBountyCrosswind,
  renderCrackedBaron,
  renderSkyArena,
  renderTouchSticks,
} from './rendering/arenaRenderer';
import {
  renderArcBolts,
  renderBlastRings,
  renderFireZones,
  renderFloatingTexts,
  renderMineProximityRings,
  renderParticles,
  renderPlayerBeams,
  renderSirenDrops,
  renderVortexZones,
} from './rendering/effectsRenderer';
import {
  renderEnemies,
  renderLootDrops,
  renderPlayer,
} from './rendering/entitiesRenderer';
import { renderWorldHazards } from './engine/hazardRegistry';
import {
  renderEnemyBullets,
  renderPlayerBullets,
} from './rendering/projectilesRenderer';
import type { RenderRuntimeFlags } from './rendering/types';
import type { SpriteAtlas } from './sprites';
import type { WaveModifierHandler } from './waveModifiers';

export type { RenderRuntimeFlags } from './rendering/types';

function renderMawEchoPhantom(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas: SpriteAtlas
): void {
  const echo = world.mawEchoPhantom;
  if (!echo || !echo.active) return;
  const fadeIn = Math.min(1, echo.age / 0.3);
  const fadeOut = Math.min(1, Math.max(0, (echo.duration - echo.age) / 0.45));
  const alpha = fadeIn * fadeOut * 0.62;
  if (alpha <= 0.02) return;

  ctx.save();
  ctx.translate(echo.x, echo.y + Math.sin(world.totalTime * 4) * 5);
  ctx.globalAlpha = alpha;

  const aura = ctx.createRadialGradient(0, 0, 14, 0, 0, 118);
  aura.addColorStop(0, 'rgba(94, 234, 212, 0.55)');
  aura.addColorStop(0.65, 'rgba(45, 212, 191, 0.22)');
  aura.addColorStop(1, 'rgba(13, 148, 136, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.fill();

  const sprite = atlas.units.boss_maw_leviathan;
  if (sprite?.ready && sprite.canvas) {
    const drawW = 216;
    const drawH = drawW * (sprite.height / sprite.width);
    ctx.drawImage(sprite.canvas, -drawW * sprite.pivotX, -drawH * sprite.pivotY, drawW, drawH);
  } else {
    ctx.fillStyle = 'rgba(45, 212, 191, 0.55)';
    ctx.strokeStyle = '#99F6E4';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 68, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Pure Canvas 2D world renderer. Mutates zero simulation state and enforces strict
 * depth-layer ordering (Sky -> Modifier Under-Layer -> Hazards -> Zones ->
 * Loot -> Enemies -> Echo Phantom -> Player -> Blackout Trench -> Bullets ->
 * Arena Walls -> Particles -> Floating Texts -> Reticle -> Border -> Touch Sticks).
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

  // Clip to full visible arena (supports High Altitude expanded 1600x900 view too!)
  const ab = world.arenaBounds;
  const clipMinX = Math.min(0, ab.minX);
  const clipMinY = Math.min(0, ab.minY);
  const clipMaxX = Math.max(WORLD_W, ab.maxX);
  const clipMaxY = Math.max(WORLD_H, ab.maxY);
  ctx.beginPath();
  ctx.rect(clipMinX, clipMinY, clipMaxX - clipMinX, clipMaxY - clipMinY);
  ctx.clip();

  renderSkyArena(ctx, world, biome, atlas);
  renderBountyCrosswind(ctx, world);
  activeModifierHandler?.renderUnderLayer?.(world, ctx);
  renderWorldHazards(ctx, world, 'ground');
  renderVortexZones(ctx, world);
  renderFireZones(ctx, world);
  renderMineProximityRings(ctx, world);
  renderSirenDrops(ctx, world);
  renderBlastRings(ctx, world);
  renderLootDrops(ctx, world, atlas);
  renderCrackedBaron(ctx, world, atlas);
  renderMawEchoPhantom(ctx, world, atlas);
  renderEnemies(ctx, world, atlas, input.usedTouchInput || input.autoAimEnabled);
  renderWorldHazards(ctx, world, 'aboveEnemies');
  renderPlayer(ctx, world, atlas, input.focusActive);
  renderWorldHazards(ctx, world, 'abovePlayer');
  // Blackout Trench shroud renders BEFORE bullets so enemy & player projectiles remain 100% emissive!
  renderBlackoutTrenchOverlay(ctx, world);
  renderPlayerBullets(ctx, world, atlas);
  renderArcBolts(ctx, world);
  renderPlayerBeams(ctx, world);
  renderEnemyBullets(ctx, world, atlas);
  renderArenaBoundsOverlay(ctx, world);
  renderParticles(ctx, world);
  renderFloatingTexts(ctx, world);
  renderAimReticle(ctx, input, flags);

  // Subtle brass arena perimeter line
  ctx.strokeStyle = biome.borderStroke;
  ctx.lineWidth = 2;
  ctx.strokeRect(
    clipMinX + 1,
    clipMinY + 1,
    clipMaxX - clipMinX - 2,
    clipMaxY - clipMinY - 2
  );

  ctx.restore();

  // Render screen-space floating virtual joysticks cleanly outside world clip
  renderTouchSticks(ctx, viewport.dpr, input, flags);
}
