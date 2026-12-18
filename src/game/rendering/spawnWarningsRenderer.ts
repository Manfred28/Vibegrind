import type { EngineWorldState } from '../engineState';

/**
 * Edge chevrons for pending regular spawns (360° arena fairness cue). Every regular edge spawn
 * shows one for SPAWN_WARNING_SEC before the unit enters; elites glow gold. Drawn on the ground
 * layer, beneath enemies and bullets.
 */
export function renderSpawnWarnings(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
const ab = world.arenaBounds;
for (const w of world.spawnWarnings) {
    const pulse = 0.5 + 0.5 * Math.sin(world.totalTime * 18);
    const frac = Math.max(0, Math.min(1, w.timer / Math.max(0.01, w.maxTimer)));
    let wx = Math.max(ab.minX + 26, Math.min(ab.maxX - 26, w.x));
    let wy = Math.max(ab.minY + 26, Math.min(ab.maxY - 26, w.y));
    let rot = Math.PI / 2;
    if (w.edge === 'top') {
      wy = ab.minY + 24;
      rot = Math.PI / 2;
    } else if (w.edge === 'bottom') {
      wy = ab.maxY - 24;
      rot = -Math.PI / 2;
    } else if (w.edge === 'left') {
      wx = ab.minX + 24;
      rot = 0;
    } else {
      wx = ab.maxX - 24;
      rot = Math.PI;
    }

    const surge = (1 - frac) * 5;
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(rot);

    // Soft warning halo behind stenciled chevron
    ctx.fillStyle = w.isElite
      ? `rgba(245, 158, 11, ${0.18 + pulse * 0.18})`
      : `rgba(251, 113, 133, ${0.18 + pulse * 0.18})`;
    ctx.beginPath();
    ctx.arc(surge * 0.4, 0, 16, 0, Math.PI * 2);
    ctx.fill();

    // Rear ghost echo chevron
    ctx.strokeStyle = w.isElite
      ? `rgba(253, 224, 71, ${0.35 + pulse * 0.35})`
      : `rgba(253, 164, 175, ${0.35 + pulse * 0.35})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(2 + surge * 0.5, 0);
    ctx.lineTo(-10 + surge * 0.5, -10);
    ctx.moveTo(2 + surge * 0.5, 0);
    ctx.lineTo(-10 + surge * 0.5, 10);
    ctx.stroke();

    // Primary stenciled crimson/gold forward chevron with dark-ink border
    ctx.fillStyle = w.isElite
      ? `rgba(245, 158, 11, ${0.72 + pulse * 0.28})`
      : `rgba(251, 113, 133, ${0.7 + pulse * 0.28})`;
    ctx.strokeStyle = '#0B111E';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(13 + surge, 0);
    ctx.lineTo(-5 + surge, -10);
    ctx.lineTo(-1 + surge, 0);
    ctx.lineTo(-5 + surge, 10);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();

    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Tiny crisp shrinking countdown bar behind the chevron showing entry ETA
    const barH = 18;
    ctx.fillStyle = 'rgba(11, 17, 30, 0.85)';
    ctx.fillRect(-15, -barH / 2, 3.6, barH);
    ctx.fillStyle = w.isElite ? '#FDE047' : '#FDA4AF';
    const fillH = Math.max(2, barH * frac);
    ctx.fillRect(-14.6, -fillH / 2, 2.8, fillH);

    ctx.restore();
  }
}
