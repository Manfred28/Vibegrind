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
import {
  renderBossBeams,
  renderEnemyHooks,
  renderHaloMines,
  renderLavaFissures,
  renderMawJawRails,
  renderMawLanterns,
  renderPrismPylons,
  renderPrismTripwires,
  renderRuneSeals,
  renderSanctuaryZones,
  renderVolatileBlasts,
  renderWebSlowZones,
} from './rendering/hazardsRenderer';
import {
  renderEnemyBullets,
  renderPlayerBullets,
} from './rendering/projectilesRenderer';
import type { RenderRuntimeFlags } from './rendering/types';
import type { SpriteAtlas } from './sprites';
import type { WaveModifierHandler } from './waveModifiers';

export type { RenderRuntimeFlags } from './rendering/types';

/**
 * Pure Canvas 2D world renderer. Mutates zero simulation state and enforces strict
 * depth-layer ordering (Sky -> Modifier Under-Layer -> Hazards -> Zones ->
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
  renderBountyCrosswind(ctx, world);
  activeModifierHandler?.renderUnderLayer?.(world, ctx);
  renderLavaFissures(ctx, world);
  renderRuneSeals(ctx, world);
  renderSanctuaryZones(ctx, world);
  renderMawLanterns(ctx, world);
  renderMawJawRails(ctx, world);
  renderHaloMines(ctx, world);
  renderPrismTripwires(ctx, world);
  renderPrismPylons(ctx, world);
  renderVolatileBlasts(ctx, world);
  renderWebSlowZones(ctx, world);
  renderVortexZones(ctx, world);
  renderFireZones(ctx, world);
  renderMineProximityRings(ctx, world);
  renderSirenDrops(ctx, world);
  renderBlastRings(ctx, world);
  renderLootDrops(ctx, world, atlas);
  renderCrackedBaron(ctx, world, atlas);
  renderEnemies(ctx, world, atlas, input.usedTouchInput || input.autoAimEnabled);
  renderEnemyHooks(ctx, world);
  renderPlayerBullets(ctx, world, atlas);
  renderArcBolts(ctx, world);
  renderPlayerBeams(ctx, world);
  renderPlayer(ctx, world, atlas, input.focusActive);
  renderBossBeams(ctx, world);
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
