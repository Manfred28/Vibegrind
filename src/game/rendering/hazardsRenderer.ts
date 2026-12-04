import type { EngineWorldState } from '../engineState';

export function renderLavaFissures(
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

export function renderRuneSeals(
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

export function renderWebSlowZones(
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

export function renderEnemyHooks(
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
