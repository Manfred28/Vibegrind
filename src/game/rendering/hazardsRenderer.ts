import { EngineWorldState, WORLD_H, WORLD_W } from '../engineState';

/**
 * Shared 3-Shape Telegraph Visual Grammar helpers:
 * 1. Imminent burst / strike zone: dark contrast backing halo + dashed danger perimeter + countdown fill/clock.
 * 2. Lingering floor hazard: solid outer rim with inward hazard teeth (never dashed).
 * 3. Safe pocket / breach opening: calm solid emerald/ivory rim + directional chevrons (never dashed).
 */
function strokeContrastBacking(
  ctx: CanvasRenderingContext2D,
  lineWidth: number,
  alpha = 0.62
): void {
  ctx.save();
  ctx.setLineDash([]);
  ctx.strokeStyle = `rgba(15, 23, 42, ${alpha.toFixed(2)})`;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
  ctx.restore();
}

function drawLingeringTeethRim(
  ctx: CanvasRenderingContext2D,
  radius: number,
  toothCount: number,
  toothDepth: number,
  strokeStyle: string,
  lineWidth: number,
  rotation = 0
): void {
  ctx.save();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  strokeContrastBacking(ctx, lineWidth + 2.4, 0.45);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.stroke();

  // Inward-pointing hazard teeth along the solid rim
  const innerR = Math.max(4, radius - toothDepth);
  const halfStep = (Math.PI / toothCount) * 0.42;
  ctx.beginPath();
  for (let i = 0; i < toothCount; i += 1) {
    const a = rotation + (i / toothCount) * Math.PI * 2;
    ctx.moveTo(Math.cos(a - halfStep) * radius, Math.sin(a - halfStep) * radius);
    ctx.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
    ctx.lineTo(Math.cos(a + halfStep) * radius, Math.sin(a + halfStep) * radius);
  }
  ctx.stroke();
  ctx.restore();
}

function drawSafePocketArc(
  ctx: CanvasRenderingContext2D,
  radius: number,
  startAngle: number,
  endAngle: number,
  strokeStyle: string,
  lineWidth: number
): void {
  ctx.save();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(0, 0, radius, startAngle, endAngle);
  strokeContrastBacking(ctx, lineWidth + 2.2, 0.55);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
  ctx.restore();
}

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

    // Expanding inner pressure ring (fills out to border on eruption)
    ctx.strokeStyle = urgent ? 'rgba(254, 240, 138, 0.85)' : 'rgba(251, 146, 60, 0.62)';
    ctx.lineWidth = urgent ? 2.1 : 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(6, f.radius * t), 0, Math.PI * 2);
    ctx.stroke();

    // Imminent-burst outer dashed danger perimeter with dark contrast backing
    ctx.beginPath();
    ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
    strokeContrastBacking(ctx, 4.2, 0.6);
    ctx.strokeStyle = urgent ? '#FEF08A' : 'rgba(251, 146, 60, 0.82)';
    ctx.lineWidth = urgent ? 2.2 : 1.7;
    ctx.setLineDash([7, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Non-color-only outer countdown arc
    ctx.beginPath();
    ctx.arc(0, 0, f.radius + 3, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
    strokeContrastBacking(ctx, 5.0, 0.55);
    ctx.strokeStyle = urgent ? '#FEF08A' : '#FB923C';
    ctx.lineWidth = 2.6;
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

      // Calm solid emerald safe exit gate arcs + outward escape chevrons (3-shape safe-pocket grammar)
      for (const g of [gate, gate + Math.PI]) {
        drawSafePocketArc(ctx, s.radius, g - gateHalf * 0.82, g + gateHalf * 0.82, '#6EE7B7', 2.4);
        const gx = Math.cos(g) * (s.radius + 7);
        const gy = Math.sin(g) * (s.radius + 7);
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(g);
        ctx.strokeStyle = '#6EE7B7';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(-4, -6);
        ctx.lineTo(4, 0);
        ctx.lineTo(-4, 6);
        ctx.stroke();
        ctx.restore();
      }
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

      // Heavy outer hazard boundary (dark contrast backing + dashed imminent perimeter)
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
      strokeContrastBacking(ctx, urgent ? 6.2 : 5.0, 0.65);
      ctx.strokeStyle = urgent ? '#FEF08A' : 'rgba(248, 113, 113, 0.9)';
      ctx.lineWidth = urgent ? 3.5 : 2.4;
      ctx.setLineDash([12, 6]);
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

    if (s.isVoidWell) {
      const urgent = t > 0.74;
      const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, s.radius);
      grad.addColorStop(0, `rgba(192, 132, 252, ${(0.18 + t * 0.24).toFixed(2)})`);
      grad.addColorStop(0.58, `rgba(88, 28, 135, ${(0.14 + t * 0.16).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(20, 11, 36, 0.02)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
      ctx.fill();

      // Solid outer pull perimeter with inward gravity teeth (lingering-pull grammar) + collapse clock
      drawLingeringTeethRim(
        ctx,
        s.radius,
        12,
        7,
        urgent ? 'rgba(254, 240, 138, 0.78)' : 'rgba(192, 132, 252, 0.65)',
        1.6,
        world.totalTime * 0.7
      );

      // Rotating tarnished-brass celestial astrolabe ring
      ctx.save();
      ctx.rotate(world.totalTime * 1.15);
      ctx.strokeStyle = urgent ? 'rgba(254, 240, 138, 0.85)' : 'rgba(212, 160, 72, 0.62)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, s.radius * 0.74, 0, Math.PI * 2);
      ctx.stroke();

      // Four inward pull tick-marks along astrolabe cardinals
      ctx.strokeStyle = urgent ? '#FEF08A' : '#E9D5FF';
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (s.radius * 0.9), Math.sin(a) * (s.radius * 0.9));
        ctx.lineTo(Math.cos(a) * (s.radius * 0.54), Math.sin(a) * (s.radius * 0.54));
        ctx.stroke();
      }
      ctx.restore();

      // Converging inward eclipse horizon ring (shrinks toward singularity center)
      const pullR = Math.max(8, s.radius * (1 - t * 0.85));
      ctx.strokeStyle = urgent ? 'rgba(254, 243, 199, 0.88)' : 'rgba(192, 132, 252, 0.7)';
      ctx.lineWidth = urgent ? 2.4 : 1.7;
      ctx.beginPath();
      ctx.arc(0, 0, pullR, 0, Math.PI * 2);
      ctx.stroke();

      // Singularity core pip
      ctx.fillStyle = '#0F081E';
      ctx.strokeStyle = urgent ? '#FEF08A' : '#C084FC';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 8 + t * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crisp outer countdown sweep arc
      ctx.beginPath();
      ctx.arc(0, 0, s.radius + 3, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
      strokeContrastBacking(ctx, 5.2, 0.55);
      ctx.strokeStyle = urgent ? '#FEF08A' : '#C084FC';
      ctx.lineWidth = 2.8;
      ctx.stroke();

      ctx.restore();
      continue;
    }

    // Standard Blood-Sigil Warlock delayed brimstone rune circle (imminent-burst grammar)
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

    // Dashed outer danger perimeter with dark contrast backing
    ctx.beginPath();
    ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
    strokeContrastBacking(ctx, 4.2, 0.6);
    ctx.strokeStyle = urgent ? '#FEF3C7' : 'rgba(248, 113, 113, 0.85)';
    ctx.lineWidth = urgent ? 2.2 : 1.7;
    ctx.setLineDash([7, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Expanding inner pulse + crisp countdown arc
    ctx.strokeStyle = urgent ? 'rgba(254, 243, 199, 0.85)' : 'rgba(220, 38, 38, 0.68)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(6, s.radius * t), 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, s.radius + 3, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
    strokeContrastBacking(ctx, 5.0, 0.55);
    ctx.strokeStyle = urgent ? '#FEF3C7' : '#F87171';
    ctx.lineWidth = 2.6;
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

    // Lingering-floor grammar: solid rim with inward silk teeth
    drawLingeringTeethRim(
      ctx,
      z.radius,
      10,
      6,
      `rgba(192, 132, 252, ${(0.62 * env).toFixed(2)})`,
      1.6,
      z.seed
    );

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

/**
 * Procedural Canvas 2D placeholder assets (DESIGN_BIBLE §4.4 Grade C+) for
 * Ignis von Vulcan's Crucible Magma Beam and Lord Purr-dition's Crimson Lightning Hose.
 * Solid inner beam boundaries align truthfully with `beam.halfWidth * 0.88` collision.
 */
export function renderBossBeams(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.bossBeams.length === 0) return;

  for (let i = 0; i < world.bossBeams.length; i += 1) {
    const beam = world.bossBeams[i];
    const fadeIn = Math.min(1, beam.age / 0.08);
    const fadeOut = Math.min(1, (beam.duration - beam.age) / 0.1);
    const env = Math.max(0, Math.min(fadeIn, fadeOut));
    if (env <= 0.02) continue;

    const halfW = beam.halfWidth * env;
    const len = beam.length;
    const t = world.totalTime;

    ctx.save();
    ctx.translate(beam.x, beam.y);
    ctx.rotate(beam.angle);

    if (beam.style === 'magma_furnace') {
      // 1. Soft molten atmospheric corona
      const coronaGrad = ctx.createLinearGradient(0, -halfW * 1.45, 0, halfW * 1.45);
      coronaGrad.addColorStop(0, 'rgba(234, 88, 12, 0)');
      coronaGrad.addColorStop(0.22, 'rgba(234, 88, 12, 0.36)');
      coronaGrad.addColorStop(0.5, 'rgba(251, 146, 60, 0.56)');
      coronaGrad.addColorStop(0.78, 'rgba(234, 88, 12, 0.36)');
      coronaGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = coronaGrad;
      ctx.fillRect(0, -halfW * 1.45, len, halfW * 2.9);

      // 2. Solid furnace plasma column (exact truthful hitbox width)
      const bodyGrad = ctx.createLinearGradient(0, -halfW, 0, halfW);
      bodyGrad.addColorStop(0, '#7C2D12');
      bodyGrad.addColorStop(0.14, '#EA580C');
      bodyGrad.addColorStop(0.38, '#FBBF24');
      bodyGrad.addColorStop(0.5, '#FFFBEB');
      bodyGrad.addColorStop(0.62, '#FBBF24');
      bodyGrad.addColorStop(0.86, '#EA580C');
      bodyGrad.addColorStop(1, '#7C2D12');
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(0, -halfW * 0.92, len, halfW * 1.84);

      // 3. Dark ink containment rails (1930s gouache crisp edge!)
      ctx.strokeStyle = '#1C1214';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, -halfW * 0.92);
      ctx.lineTo(len, -halfW * 0.92);
      ctx.moveTo(0, halfW * 0.92);
      ctx.lineTo(len, halfW * 0.92);
      ctx.stroke();

      // 4. Rolling molten slag pressure waves racing down the beam
      const scroll = (t * 680) % 92;
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.72)';
      ctx.lineWidth = 3.0;
      for (let x = scroll; x < len; x += 92) {
        ctx.beginPath();
        ctx.ellipse(x, 0, 14, halfW * 0.68, 0, -Math.PI * 0.55, Math.PI * 0.55);
        ctx.stroke();
      }

      // 5. Blinding white-hot center furnace core
      const corePulse = 0.28 + Math.sin(t * 38) * 0.06;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, -halfW * corePulse, len, halfW * corePulse * 2);

      // 6. Crucible muzzle eruption flare
      const flareR = halfW * (1.45 + Math.sin(t * 32) * 0.14);
      const flare = ctx.createRadialGradient(0, 0, flareR * 0.15, 0, 0, flareR);
      flare.addColorStop(0, '#FFFFFF');
      flare.addColorStop(0.45, 'rgba(254, 240, 138, 0.92)');
      flare.addColorStop(0.75, 'rgba(249, 115, 22, 0.58)');
      flare.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.arc(0, 0, flareR, 0, Math.PI * 2);
      ctx.fill();
    } else if (beam.style === 'void_astrolabe') {
      // ASTROLABE ECLIPSE SWEEP BEAM (Arch-Baroness Nyx)
      // 1. Deep violet celestial corona
      const coronaGrad = ctx.createLinearGradient(0, -halfW * 1.55, 0, halfW * 1.55);
      coronaGrad.addColorStop(0, 'rgba(88, 28, 135, 0)');
      coronaGrad.addColorStop(0.24, 'rgba(147, 51, 234, 0.36)');
      coronaGrad.addColorStop(0.5, 'rgba(216, 180, 254, 0.58)');
      coronaGrad.addColorStop(0.76, 'rgba(147, 51, 234, 0.36)');
      coronaGrad.addColorStop(1, 'rgba(88, 28, 135, 0)');
      ctx.fillStyle = coronaGrad;
      ctx.fillRect(0, -halfW * 1.55, len, halfW * 3.1);

      // 2. Solid eclipse starlight column (truthful halfWidth * 0.88 hitbox)
      const bodyGrad = ctx.createLinearGradient(0, -halfW, 0, halfW);
      bodyGrad.addColorStop(0, '#3B0764');
      bodyGrad.addColorStop(0.18, '#9333EA');
      bodyGrad.addColorStop(0.42, '#FDE68A');
      bodyGrad.addColorStop(0.5, '#FFFFFF');
      bodyGrad.addColorStop(0.58, '#FDE68A');
      bodyGrad.addColorStop(0.82, '#9333EA');
      bodyGrad.addColorStop(1, '#3B0764');
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(0, -halfW * 0.9, len, halfW * 1.8);

      // 3. Gilded antique-brass astrolabe containment rails
      ctx.strokeStyle = '#D4A048';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -halfW * 0.9);
      ctx.lineTo(len, -halfW * 0.9);
      ctx.moveTo(0, halfW * 0.9);
      ctx.lineTo(len, halfW * 0.9);
      ctx.stroke();

      // 4. Scrolling celestial eclipse rings along the beam axis
      const scroll = (t * 620) % 104;
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.72)';
      ctx.lineWidth = 2.2;
      for (let x = scroll; x < len; x += 104) {
        ctx.beginPath();
        ctx.ellipse(x, 0, 12, halfW * 0.74, 0, -Math.PI * 0.6, Math.PI * 0.6);
        ctx.stroke();
      }

      // 5. Incandescent ivory-gold core filament
      const corePulse = 0.25 + Math.sin(t * 34) * 0.05;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, -halfW * corePulse, len, halfW * corePulse * 2);

      // 6. Astrolabe lens flare at muzzle
      const flareR = halfW * (1.55 + Math.sin(t * 36) * 0.14);
      const flare = ctx.createRadialGradient(0, 0, flareR * 0.14, 0, 0, flareR);
      flare.addColorStop(0, '#FFFFFF');
      flare.addColorStop(0.4, 'rgba(254, 243, 199, 0.94)');
      flare.addColorStop(0.72, 'rgba(168, 85, 247, 0.58)');
      flare.addColorStop(1, 'rgba(88, 28, 135, 0)');
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.arc(0, 0, flareR, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // CRIMSON LIGHTNING HOSE (Lord Purr-dition)
      // 1. Deep crimson atmospheric voltage sheath
      const sheathGrad = ctx.createLinearGradient(0, -halfW * 1.6, 0, halfW * 1.6);
      sheathGrad.addColorStop(0, 'rgba(185, 28, 28, 0)');
      sheathGrad.addColorStop(0.25, 'rgba(220, 38, 38, 0.36)');
      sheathGrad.addColorStop(0.5, 'rgba(248, 113, 113, 0.68)');
      sheathGrad.addColorStop(0.75, 'rgba(220, 38, 38, 0.36)');
      sheathGrad.addColorStop(1, 'rgba(185, 28, 28, 0)');
      ctx.fillStyle = sheathGrad;
      ctx.fillRect(0, -halfW * 1.6, len, halfW * 3.2);

      // 2. Solid crimson plasma core column
      const coreGrad = ctx.createLinearGradient(0, -halfW * 0.88, 0, halfW * 0.88);
      coreGrad.addColorStop(0, 'rgba(127, 29, 29, 0.82)');
      coreGrad.addColorStop(0.25, '#EF4444');
      coreGrad.addColorStop(0.5, '#FEF08A');
      coreGrad.addColorStop(0.75, '#EF4444');
      coreGrad.addColorStop(1, 'rgba(127, 29, 29, 0.82)');
      ctx.fillStyle = coreGrad;
      ctx.fillRect(0, -halfW * 0.88, len, halfW * 1.76);

      // 3. Three braided crackling high-voltage Diablo-style lightning arcs!
      const stepX = 34;
      const segs = Math.ceil(len / stepX);
      const strands = [
        { color: '#DC2626', width: 4.4, amp: halfW * 0.92, freq: 24, phase: 0 },
        { color: '#FEF08A', width: 2.8, amp: halfW * 0.66, freq: 34, phase: 2.1 },
        { color: '#FFFFFF', width: 1.8, amp: halfW * 0.42, freq: 46, phase: 4.3 },
      ];
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let s = 0; s < strands.length; s += 1) {
        const st = strands[s];
        ctx.strokeStyle = st.color;
        ctx.lineWidth = st.width;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        for (let k = 1; k <= segs; k += 1) {
          const x = Math.min(len, k * stepX);
          const jitter =
            Math.sin(k * 2.7 + t * st.freq + st.phase + i * 3.1) * st.amp * 0.72 +
            Math.cos(k * 5.1 - t * (st.freq * 0.8) + st.phase) * st.amp * 0.34;
          ctx.lineTo(x, jitter);
        }
        ctx.stroke();
      }

      // 4. Crackling sovereign muzzle corona
      const muzzleR = halfW * (1.7 + Math.sin(t * 42) * 0.22);
      const muzzle = ctx.createRadialGradient(0, 0, 3, 0, 0, muzzleR);
      muzzle.addColorStop(0, '#FFFFFF');
      muzzle.addColorStop(0.35, 'rgba(254, 240, 138, 0.94)');
      muzzle.addColorStop(0.68, 'rgba(220, 38, 38, 0.62)');
      muzzle.addColorStop(1, 'rgba(185, 28, 28, 0)');
      ctx.fillStyle = muzzle;
      ctx.beginPath();
      ctx.arc(0, 0, muzzleR, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

export function renderVolatileBlasts(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.volatileBlasts.length === 0) return;
  for (const vb of world.volatileBlasts) {
    const t = Math.max(0, Math.min(1, vb.age / Math.max(0.1, vb.duration)));
    const urgent = t > 0.72;
    const flash = t > 0.86 && Math.floor(world.totalTime * 26) % 2 === 0;

    ctx.save();
    ctx.translate(vb.x, vb.y);

    const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, vb.radius);
    grad.addColorStop(
      0,
      flash ? 'rgba(254, 240, 138, 0.56)' : `rgba(244, 63, 94, ${(0.18 + t * 0.3).toFixed(2)})`
    );
    grad.addColorStop(0.68, `rgba(190, 18, 60, ${(0.1 + t * 0.18).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(136, 19, 55, 0.02)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, vb.radius, 0, Math.PI * 2);
    ctx.fill();

    // Dashed warning perimeter with dark contrast backing
    ctx.beginPath();
    ctx.arc(0, 0, vb.radius, 0, Math.PI * 2);
    strokeContrastBacking(ctx, urgent ? 5.0 : 4.2, 0.62);
    ctx.strokeStyle = urgent ? '#FEF08A' : 'rgba(251, 113, 133, 0.9)';
    ctx.lineWidth = urgent ? 2.6 : 1.8;
    ctx.setLineDash([8, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Expanding inner detonation pressure ring
    ctx.strokeStyle = flash ? '#FFFFFF' : urgent ? '#FEF08A' : '#FB7185';
    ctx.lineWidth = urgent ? 2.8 : 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(6, vb.radius * t), 0, Math.PI * 2);
    ctx.stroke();

    // Outer non-color-only countdown sweep
    ctx.beginPath();
    ctx.arc(0, 0, vb.radius + 3, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
    strokeContrastBacking(ctx, 5.4, 0.55);
    ctx.strokeStyle = urgent ? '#FEF08A' : '#F43F5E';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Directional radial shrapnel lane telegraphs (spokes + perimeter chevrons)
    const shrapnelCount = vb.shrapnelCount ?? 0;
    if (shrapnelCount > 0) {
      const baseAngle = vb.shrapnelAngleOffset ?? 0;
      const spokeInner = Math.max(18, vb.radius * 0.42);
      const spokeOuter = vb.radius + 15 + t * 10;
      ctx.strokeStyle = flash
        ? '#FFFFFF'
        : urgent
          ? 'rgba(254, 240, 138, 0.92)'
          : `rgba(251, 113, 133, ${(0.45 + t * 0.45).toFixed(2)})`;
      ctx.lineWidth = urgent ? 2.1 : 1.5;
      for (let s = 0; s < shrapnelCount; s += 1) {
        const ang = baseAngle + (s / shrapnelCount) * Math.PI * 2;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        ctx.beginPath();
        ctx.moveTo(cosA * spokeInner, sinA * spokeInner);
        ctx.lineTo(cosA * spokeOuter, sinA * spokeOuter);
        ctx.stroke();

        // Outward chevron tip at spoke end
        const tipX = cosA * spokeOuter;
        const tipY = sinA * spokeOuter;
        const chevLen = urgent ? 7 : 5.5;
        ctx.beginPath();
        ctx.moveTo(tipX - Math.cos(ang - 0.55) * chevLen, tipY - Math.sin(ang - 0.55) * chevLen);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(tipX - Math.cos(ang + 0.55) * chevLen, tipY - Math.sin(ang + 0.55) * chevLen);
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}

/**
 * Renders Arch-Baroness Nyx's Phase-Transition Sanctuary Zones (Safe Ring & Rotating Safe Sector)
 * and the surrounding Eclipse Void Cataclysm AoE.
 * Uses rich non-hue-only visual grammar: swirling abyssal-violet eclipse storm + shockwave waves
 * outside the pocket, ornate emerald-gold astrolabe Sanctuary basin inside, animated inward chevrons,
 * player-outside directional guide, and crisp countdown/status typography.
 */
export function renderSanctuaryZones(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.sanctuaryZones.length === 0) return;

  const t = world.totalTime;
  const bounds = world.arenaBounds;
  const p = world.player;

  for (const z of world.sanctuaryZones) {
    const isActive = z.age >= z.telegraphSec;
    const telegraphProg = Math.max(0, Math.min(1, z.age / Math.max(0.1, z.telegraphSec)));
    const remFrac = Math.max(
      0,
      Math.min(1, (z.duration - z.age) / Math.max(0.1, z.duration - z.telegraphSec))
    );
    // Peaks immediately when each AoE pulse fires (pulseAccum resets near 0), then decays smoothly
    const pulsePhase = Math.max(0, Math.min(1, z.pulseAccum / Math.max(0.1, z.pulseInterval)));
    const pulseFlash = isActive ? Math.pow(1 - pulsePhase, 2.2) : 0;

    const owner = world.enemies.find((e) => e.id === z.ownerEnemyId);
    const originX = owner ? owner.x : WORLD_W * 0.5;
    const originY = owner ? owner.y : 148;

    const playerInside = (() => {
      if (z.kind === 'ring') {
        return Math.hypot(p.x - z.x, p.y - z.y) <= z.radius;
      }
      const dist = Math.hypot(p.x - z.x, p.y - z.y);
      if (dist < z.innerExclusionRadius) return false;
      const diff = Math.abs(Math.atan2(Math.sin(Math.atan2(p.y - z.y, p.x - z.x) - z.sectorAngle), Math.cos(Math.atan2(p.y - z.y, p.x - z.x) - z.sectorAngle)));
      return diff <= z.sectorHalfAngle;
    })();

    const tracePocketCutout = () => {
      if (z.kind === 'ring') {
        ctx.moveTo(z.x + z.radius, z.y);
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2, true);
      } else {
        const a0 = z.sectorAngle - z.sectorHalfAngle;
        const a1 = z.sectorAngle + z.sectorHalfAngle;
        const outerR = 1600;
        const innerR = z.innerExclusionRadius;
        ctx.moveTo(z.x + Math.cos(a0) * innerR, z.y + Math.sin(a0) * innerR);
        ctx.lineTo(z.x + Math.cos(a0) * outerR, z.y + Math.sin(a0) * outerR);
        ctx.arc(z.x, z.y, outerR, a0, a1, false);
        ctx.lineTo(z.x + Math.cos(a1) * innerR, z.y + Math.sin(a1) * innerR);
        ctx.arc(z.x, z.y, innerR, a1, a0, true);
        ctx.closePath();
      }
    };

    ctx.save();

    // =========================================================================
    // 1. ECLIPSE VOID CATACLYSM AoE (clipped strictly OUTSIDE the safe pocket)
    // =========================================================================
    ctx.save();
    ctx.beginPath();
    ctx.rect(
      bounds.minX - 60,
      bounds.minY - 60,
      bounds.maxX - bounds.minX + 120,
      bounds.maxY - bounds.minY + 120
    );
    tracePocketCutout();
    ctx.clip('evenodd');

    // 1a. Atmospheric radial Eclipse tempest gradient emanating from Nyx
    const aoeMaxR = Math.max(WORLD_W, WORLD_H) * 1.1;
    const voidGrad = ctx.createRadialGradient(originX, originY, 36, originX, originY, aoeMaxR);
    if (isActive) {
      const innerA = 0.34 + pulseFlash * 0.24;
      const midA = 0.42 + pulseFlash * 0.22;
      const outerA = 0.56 + pulseFlash * 0.16;
      voidGrad.addColorStop(0, `rgba(192, 38, 211, ${innerA.toFixed(2)})`);
      voidGrad.addColorStop(0.32, `rgba(88, 28, 135, ${midA.toFixed(2)})`);
      voidGrad.addColorStop(0.72, `rgba(46, 16, 101, ${outerA.toFixed(2)})`);
      voidGrad.addColorStop(1, `rgba(15, 7, 36, ${(outerA + 0.12).toFixed(2)})`);
    } else {
      // Smoothly intensifying 1.5s gathering-eclipse warning curtain
      const build = Math.pow(telegraphProg, 1.35);
      voidGrad.addColorStop(0, `rgba(168, 85, 247, ${(0.06 + build * 0.18).toFixed(2)})`);
      voidGrad.addColorStop(0.5, `rgba(76, 29, 149, ${(0.08 + build * 0.20).toFixed(2)})`);
      voidGrad.addColorStop(1, `rgba(24, 10, 56, ${(0.12 + build * 0.26).toFixed(2)})`);
    }
    ctx.fillStyle = voidGrad;
    ctx.fillRect(
      bounds.minX - 60,
      bounds.minY - 60,
      bounds.maxX - bounds.minX + 120,
      bounds.maxY - bounds.minY + 120
    );

    // 1b. Radial eclipse corona rays & void shear streaks sweeping outward from Nyx
    const rayCount = 16;
    for (let r = 0; r < rayCount; r += 1) {
      const ang = (r / rayCount) * Math.PI * 2 + t * (isActive ? 0.36 : 0.14) * (r % 2 === 0 ? 1 : -0.7);
      const innerR = 72 + ((r * 37) % 60);
      const outerR = isActive ? aoeMaxR : 220 + telegraphProg * (aoeMaxR - 220);
      ctx.strokeStyle = isActive
        ? `rgba(232, 121, 249, ${(0.12 + pulseFlash * 0.24 + (r % 2) * 0.05).toFixed(2)})`
        : `rgba(192, 132, 252, ${(0.05 + telegraphProg * 0.12).toFixed(2)})`;
      ctx.lineWidth = isActive ? (r % 2 === 0 ? 3.2 : 1.8) : 1.6;
      ctx.beginPath();
      ctx.moveTo(originX + Math.cos(ang) * innerR, originY + Math.sin(ang) * innerR);
      ctx.lineTo(originX + Math.cos(ang) * outerR, originY + Math.sin(ang) * outerR);
      ctx.stroke();
    }

    if (!isActive) {
      // 1c. Telegraph phase: converging eclipse warning rings pulling inward toward Nyx
      for (let c = 0; c < 3; c += 1) {
        const frac = (1 - ((telegraphProg * 1.6 + c * 0.33) % 1));
        const ringR = 90 + frac * 780;
        ctx.strokeStyle = `rgba(216, 180, 254, ${(0.12 + (1 - frac) * 0.28).toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.arc(originX, originY, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    } else {
      // 1d. Active AoE: expanding Eclipse shockwave rings synced to every pulse detonation
      const waveR = 90 + pulsePhase * 1120;
      const waveAlpha = Math.max(0, 1 - pulsePhase) * 0.72;
      ctx.strokeStyle = `rgba(240, 171, 252, ${waveAlpha.toFixed(2)})`;
      ctx.lineWidth = 6.5 * (1 - pulsePhase * 0.55);
      ctx.beginPath();
      ctx.arc(originX, originY, waveR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${(waveAlpha * 0.65).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(originX, originY, Math.max(40, waveR - 10), 0, Math.PI * 2);
      ctx.stroke();

      // Secondary trailing shockwave ring for relentless cataclysm cadence
      const trailPhase = (pulsePhase + 0.5) % 1;
      const trailR = 90 + trailPhase * 1120;
      const trailAlpha = Math.max(0, 1 - trailPhase) * 0.36;
      ctx.strokeStyle = `rgba(192, 132, 252, ${trailAlpha.toFixed(2)})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(originX, originY, trailR, 0, Math.PI * 2);
      ctx.stroke();

      // Crackling void-lightning rifts slashing across the lethal airspace
      const boltTick = Math.floor(t * 11);
      for (let b = 0; b < 5; b += 1) {
        const seed = boltTick * 19 + b * 43;
        const ang = ((seed * 0.618033) % 1) * Math.PI * 2;
        const rStart = 120 + ((seed * 31) % 240);
        const rEnd = rStart + 180 + ((seed * 17) % 240);
        ctx.strokeStyle = `rgba(245, 208, 254, ${(0.34 + pulseFlash * 0.42).toFixed(2)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        for (let seg = 0; seg <= 5; seg += 1) {
          const frac = seg / 5;
          const rr = rStart + (rEnd - rStart) * frac;
          const jitter = seg === 0 || seg === 5 ? 0 : Math.sin(seed + seg * 5.7) * 26;
          const px = originX + Math.cos(ang) * rr - Math.sin(ang) * jitter;
          const py = originY + Math.sin(ang) * rr + Math.cos(ang) * jitter;
          if (seg === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }

    ctx.restore();

    // =========================================================================
    // 2. ORNATE EMERALD-GOLD ASTROLABE SANCTUARY SAFE ZONE
    // =========================================================================
    if (z.kind === 'ring') {
      // Soft protective luminous basin fill
      const safeGrad = ctx.createRadialGradient(z.x, z.y, 10, z.x, z.y, z.radius);
      if (isActive) {
        safeGrad.addColorStop(0, 'rgba(16, 185, 129, 0.16)');
        safeGrad.addColorStop(0.58, 'rgba(52, 211, 153, 0.09)');
        safeGrad.addColorStop(0.88, 'rgba(110, 231, 183, 0.22)');
        safeGrad.addColorStop(1, 'rgba(253, 230, 138, 0.38)');
      } else {
        safeGrad.addColorStop(0, 'rgba(253, 224, 71, 0.12)');
        safeGrad.addColorStop(0.65, 'rgba(52, 211, 153, 0.09)');
        safeGrad.addColorStop(1, 'rgba(253, 230, 138, 0.32)');
      }
      ctx.fillStyle = safeGrad;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
      ctx.fill();

      // Subtle inner celestial astrolabe geometry (non-distracting engraved brass-emerald arcs)
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.rotate(t * 0.28);
      ctx.strokeStyle = isActive ? 'rgba(110, 231, 183, 0.24)' : 'rgba(253, 230, 138, 0.28)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, 0, z.radius * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      // 8-point subtle compass hairlines along outer rim band
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        const r0 = i % 2 === 0 ? z.radius * 0.62 : z.radius * 0.78;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * (z.radius - 10), Math.sin(a) * (z.radius - 10));
        ctx.stroke();
      }
      ctx.restore();

      // Luminous outer aura glow ring protecting the rim against the dark void curtain
      const rimAura = ctx.createRadialGradient(
        z.x,
        z.y,
        Math.max(4, z.radius - 16),
        z.x,
        z.y,
        z.radius + 18
      );
      rimAura.addColorStop(0, 'rgba(52, 211, 153, 0)');
      rimAura.addColorStop(0.45, isActive ? 'rgba(52, 211, 153, 0.36)' : 'rgba(253, 224, 71, 0.34)');
      rimAura.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = rimAura;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius + 18, 0, Math.PI * 2);
      ctx.fill();

      // Primary crisp emerald-gold sanctuary barrier ring + inner bright filament
      ctx.strokeStyle = isActive ? '#6EE7B7' : '#FDE047';
      ctx.lineWidth = isActive ? 3.8 : 3.2;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius - 2, 0, Math.PI * 2);
      ctx.stroke();

      // Counter-rotating brass filigree dashed ring inside the rim
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius - 10, -t * 0.75, -t * 0.75 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 8 brass sanctuary pylon nodes anchored around the safe perimeter
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2 + t * 0.22;
        const px = z.x + Math.cos(a) * z.radius;
        const py = z.y + Math.sin(a) * z.radius;
        ctx.fillStyle = '#064E3B';
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px, py, i % 2 === 0 ? 4.8 : 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Telegraph lock-in (gold filling 1.5s -> 0s) or active remaining duration sweep arc
      ctx.strokeStyle = isActive ? '#34D399' : '#FACC15';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(
        z.x,
        z.y,
        z.radius + 9,
        -Math.PI / 2,
        -Math.PI / 2 + (isActive ? remFrac : telegraphProg) * Math.PI * 2
      );
      ctx.stroke();

      // 4 animated inward double-chevrons pointing into the Sanctuary
      const chevronBounce = Math.sin(t * 9) * 5.5;
      ctx.strokeStyle = isActive ? '#6EE7B7' : '#FEF08A';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let k = 0; k < 4; k += 1) {
        const a = (k * Math.PI) / 2 + Math.PI / 4;
        const dist = z.radius + 20 + chevronBounce;
        const cx = z.x + Math.cos(a) * dist;
        const cy = z.y + Math.sin(a) * dist;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a + Math.PI);
        ctx.beginPath();
        ctx.moveTo(-7, -7);
        ctx.lineTo(2, 0);
        ctx.lineTo(-7, 7);
        ctx.moveTo(-1, -6);
        ctx.lineTo(7, 0);
        ctx.lineTo(-1, 6);
        ctx.stroke();
        ctx.restore();
      }

      // If Barnaby is outside the safe ring, draw a subtle luminous directional tether arrow toward safety
      if (!playerInside) {
        const toSafeAng = Math.atan2(z.y - p.y, z.x - p.x);
        const startDist = 36;
        const distToEdge = Math.max(0, Math.hypot(z.x - p.x, z.y - p.y) - z.radius - 10);
        if (distToEdge > startDist + 16) {
          const sx = p.x + Math.cos(toSafeAng) * startDist;
          const sy = p.y + Math.sin(toSafeAng) * startDist;
          const ex = p.x + Math.cos(toSafeAng) * Math.min(distToEdge, startDist + 84);
          const ey = p.y + Math.sin(toSafeAng) * Math.min(distToEdge, startDist + 84);
          ctx.strokeStyle = isActive ? 'rgba(253, 224, 71, 0.82)' : 'rgba(110, 231, 183, 0.72)';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([7, 6]);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.save();
          ctx.translate(ex, ey);
          ctx.rotate(toSafeAng);
          ctx.beginPath();
          ctx.moveTo(-7, -5.5);
          ctx.lineTo(2, 0);
          ctx.lineTo(-7, 5.5);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Crisp engraved non-hue-only status & countdown cue
      ctx.font = '700 11.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
      ctx.shadowBlur = 5;
      ctx.fillStyle = !isActive ? '#FEF08A' : playerInside ? '#A7F3D0' : '#FDE047';
      ctx.fillText(
        !isActive
          ? `ENTER SAFE ZONE · ${Math.max(0, z.telegraphSec - z.age).toFixed(1)}s`
          : playerInside
            ? 'SANCTUARY · SAFE INSIDE'
            : 'GET INSIDE SAFE ZONE!',
        z.x,
        z.y - z.radius + 24
      );
      ctx.shadowBlur = 0;
    } else {
      // Rotating Safe Sector Wedge anchored to Nyx
      const a0 = z.sectorAngle - z.sectorHalfAngle;
      const a1 = z.sectorAngle + z.sectorHalfAngle;
      const outerR = 1350;
      const innerR = z.innerExclusionRadius;

      // Luminous radial sanctuary corridor wash
      const sectorGrad = ctx.createRadialGradient(z.x, z.y, innerR, z.x, z.y, 760);
      sectorGrad.addColorStop(0, isActive ? 'rgba(253, 230, 138, 0.24)' : 'rgba(253, 224, 71, 0.20)');
      sectorGrad.addColorStop(0.35, 'rgba(16, 185, 129, 0.16)');
      sectorGrad.addColorStop(1, 'rgba(16, 185, 129, 0.06)');
      ctx.fillStyle = sectorGrad;
      ctx.beginPath();
      ctx.moveTo(z.x + Math.cos(a0) * innerR, z.y + Math.sin(a0) * innerR);
      ctx.lineTo(z.x + Math.cos(a0) * outerR, z.y + Math.sin(a0) * outerR);
      ctx.arc(z.x, z.y, outerR, a0, a1, false);
      ctx.lineTo(z.x + Math.cos(a1) * innerR, z.y + Math.sin(a1) * innerR);
      ctx.arc(z.x, z.y, innerR, a1, a0, true);
      ctx.closePath();
      ctx.fill();

      // Subtle astrolabe range arcs & rotation-direction chevrons inside the safe sector
      ctx.strokeStyle = isActive ? 'rgba(110, 231, 183, 0.28)' : 'rgba(253, 230, 138, 0.28)';
      ctx.lineWidth = 1.4;
      for (const rr of [210, 340, 480]) {
        ctx.beginPath();
        ctx.arc(z.x, z.y, rr, a0 + 0.03, a1 - 0.03);
        ctx.stroke();
      }

      // Direction-of-rotation guide chevrons along the mid-sector arc
      const rotDir = z.rotationSpeed >= 0 ? 1 : -1;
      ctx.strokeStyle = isActive ? 'rgba(167, 243, 208, 0.72)' : 'rgba(254, 240, 138, 0.72)';
      ctx.lineWidth = 2.1;
      for (let c = -1; c <= 1; c += 1) {
        const ca = z.sectorAngle + c * z.sectorHalfAngle * 0.45;
        const cr = 340;
        const cx = z.x + Math.cos(ca) * cr;
        const cy = z.y + Math.sin(ca) * cr;
        const tangAng = ca + (Math.PI / 2) * rotDir;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(tangAng);
        ctx.beginPath();
        ctx.moveTo(-5, -6);
        ctx.lineTo(4, 0);
        ctx.lineTo(-5, 6);
        ctx.stroke();
        ctx.restore();
      }

      // Soft emerald-gold containment rail glow + crisp double rail borders
      ctx.strokeStyle = isActive ? 'rgba(52, 211, 153, 0.32)' : 'rgba(253, 224, 71, 0.30)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(z.x + Math.cos(a0) * innerR, z.y + Math.sin(a0) * innerR);
      ctx.lineTo(z.x + Math.cos(a0) * outerR, z.y + Math.sin(a0) * outerR);
      ctx.moveTo(z.x + Math.cos(a1) * innerR, z.y + Math.sin(a1) * innerR);
      ctx.lineTo(z.x + Math.cos(a1) * outerR, z.y + Math.sin(a1) * outerR);
      ctx.stroke();

      ctx.strokeStyle = isActive ? '#6EE7B7' : '#FDE047';
      ctx.lineWidth = isActive ? 3.4 : 2.8;
      ctx.beginPath();
      ctx.moveTo(z.x + Math.cos(a0) * innerR, z.y + Math.sin(a0) * innerR);
      ctx.lineTo(z.x + Math.cos(a0) * outerR, z.y + Math.sin(a0) * outerR);
      ctx.moveTo(z.x + Math.cos(a1) * innerR, z.y + Math.sin(a1) * innerR);
      ctx.lineTo(z.x + Math.cos(a1) * outerR, z.y + Math.sin(a1) * outerR);
      ctx.stroke();

      // Safe inner exclusion arc boundary + brass anchor nodes
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(z.x, z.y, innerR, a0, a1);
      ctx.stroke();

      for (const railAng of [a0, a1]) {
        for (const nr of [innerR, 240, 420]) {
          const nx = z.x + Math.cos(railAng) * nr;
          const ny = z.y + Math.sin(railAng) * nr;
          ctx.fillStyle = '#064E3B';
          ctx.strokeStyle = '#FDE68A';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(nx, ny, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Guide label floating along the center of the safe wedge at mid-arena distance
      const labelR = 265;
      const lx = Math.max(130, Math.min(WORLD_W - 130, z.x + Math.cos(z.sectorAngle) * labelR));
      const ly = Math.max(120, Math.min(WORLD_H - 70, z.y + Math.sin(z.sectorAngle) * labelR));
      ctx.font = '700 11.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
      ctx.shadowBlur = 5;
      ctx.fillStyle = !isActive ? '#FEF08A' : playerInside ? '#A7F3D0' : '#FDE047';
      ctx.fillText(
        !isActive
          ? `ENTER SAFE SECTOR · ${Math.max(0, z.telegraphSec - z.age).toFixed(1)}s`
          : playerInside
            ? 'SAFE SECTOR · FOLLOW ROTATION'
            : 'GET INTO SAFE SECTOR!',
        lx,
        ly
      );
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }
}

/**
 * Renders Leviathan-Cat Charybdis's Abyssal Lantern Lure & Notched Ring-Gate telegraph.
 * Uses crisp bioluminescent teal-amber rings, countdown arc, and an explicit emerald safe-gap notch.
 */
export function renderMawLanterns(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.mawLanterns.length === 0) return;

  for (const l of world.mawLanterns) {
    const t = Math.max(0, Math.min(1, l.age / Math.max(0.1, l.telegraphSec)));
    const urgent = t > 0.72;
    ctx.save();
    ctx.translate(l.x, l.y);

    // Subtle bioluminescent teal lure field
    const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, l.radius);
    grad.addColorStop(0, `rgba(253, 230, 138, ${(0.22 + t * 0.25).toFixed(2)})`);
    grad.addColorStop(0.55, `rgba(45, 212, 191, ${(0.12 + t * 0.16).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, l.radius, 0, Math.PI * 2);
    ctx.fill();

    // Notched ring-gate preview (shows exact wall arc vs open safe gap!)
    const wallStart = l.gapAngle + l.gapHalfAngle;
    const wallEnd = l.gapAngle - l.gapHalfAngle + Math.PI * 2;
    ctx.strokeStyle = urgent ? '#FEF08A' : '#2DD4BF';
    ctx.lineWidth = urgent ? 3.4 : 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, l.radius * (0.52 + t * 0.48), wallStart, wallEnd);
    ctx.stroke();

    // Explicit emerald-gold safe exit chevron marking the 42° ring gap
    const gapR = l.radius + 10;
    const gx = Math.cos(l.gapAngle) * gapR;
    const gy = Math.sin(l.gapAngle) * gapR;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(l.gapAngle);
    ctx.strokeStyle = l.gapRotSpeed ? '#FDE047' : '#6EE7B7';
    ctx.lineWidth = l.gapRotSpeed ? 2.8 : 2.4;
    ctx.beginPath();
    ctx.moveTo(-6, -7);
    ctx.lineTo(5, 0);
    ctx.lineTo(-6, 7);
    ctx.stroke();
    ctx.restore();

    // Glowing brass-amber angler bulb core
    ctx.fillStyle = '#FEF9C3';
    ctx.strokeStyle = '#D4A048';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, 8 + Math.sin(world.totalTime * 18) * 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Non-hue-only countdown sweep
    ctx.strokeStyle = urgent ? '#FEF08A' : '#F5B041';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(0, 0, l.radius + 3, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }
}

/**
 * Renders Leviathan-Cat Charybdis's Lateral or Vertical Maw Jaw-Snap Cross-Barrage telegraph rails.
 * Draws flank fang-lock chevrons and a clean corridor countdown bar respecting active arenaBounds.
 */
export function renderMawJawRails(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.mawJawRails.length === 0) return;
  const bounds = world.arenaBounds;
  const arenaW = bounds.maxX - bounds.minX;
  const arenaH = bounds.maxY - bounds.minY;

  for (const rail of world.mawJawRails) {
    const t = Math.max(0, Math.min(1, rail.age / Math.max(0.1, rail.telegraphSec)));
    const urgent = t > 0.72;

    ctx.save();

    if (rail.axis === 'vertical') {
      const cx = rail.x ?? WORLD_W * 0.5;
      const leftX = cx - rail.halfHeight;
      const bandW = rail.halfHeight * 2;

      ctx.fillStyle = urgent
        ? `rgba(245, 176, 65, ${(0.14 + t * 0.12).toFixed(2)})`
        : `rgba(45, 212, 191, ${(0.07 + t * 0.1).toFixed(2)})`;
      ctx.fillRect(leftX, bounds.minY, bandW, arenaH);

      ctx.beginPath();
      ctx.moveTo(leftX, bounds.minY);
      ctx.lineTo(leftX, bounds.maxY);
      ctx.moveTo(leftX + bandW, bounds.minY);
      ctx.lineTo(leftX + bandW, bounds.maxY);
      strokeContrastBacking(ctx, urgent ? 5.0 : 4.0, 0.62);
      ctx.strokeStyle = urgent ? '#FEF08A' : 'rgba(45, 212, 191, 0.85)';
      ctx.lineWidth = urgent ? 2.4 : 1.7;
      ctx.setLineDash([12, 8]);
      ctx.stroke();
      ctx.setLineDash([]);

      const barH = arenaH * 0.5 * t;
      ctx.fillStyle = urgent ? 'rgba(254, 240, 138, 0.42)' : 'rgba(45, 212, 191, 0.24)';
      ctx.fillRect(cx - 2, bounds.minY, 4, barH);
      ctx.fillRect(cx - 2, bounds.maxY - barH, 4, barH);

      ctx.strokeStyle = urgent ? '#FEF08A' : '#2DD4BF';
      ctx.lineWidth = 2.8;
      for (const side of [-1, 1]) {
        const fy = side < 0 ? bounds.minY + 22 : bounds.maxY - 22;
        const dir = side < 0 ? 1 : -1;
        for (const dx of [-rail.halfHeight * 0.55, 0, rail.halfHeight * 0.55]) {
          ctx.beginPath();
          ctx.moveTo(cx + dx - 9, fy - dir * 8);
          ctx.lineTo(cx + dx, fy + dir * 10);
          ctx.lineTo(cx + dx + 9, fy - dir * 8);
          ctx.stroke();
        }
      }

      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = urgent ? '#FEF08A' : '#99F6E4';
      ctx.fillText(
        `VERTICAL JAW · ${Math.max(0, rail.telegraphSec - rail.age).toFixed(1)}s`,
        cx,
        bounds.minY + 46
      );
    } else {
      const topY = rail.y - rail.halfHeight;
      const bandH = rail.halfHeight * 2;

      ctx.fillStyle = urgent
        ? `rgba(245, 176, 65, ${(0.14 + t * 0.12).toFixed(2)})`
        : `rgba(45, 212, 191, ${(0.07 + t * 0.1).toFixed(2)})`;
      ctx.fillRect(bounds.minX, topY, arenaW, bandH);

      ctx.beginPath();
      ctx.moveTo(bounds.minX, topY);
      ctx.lineTo(bounds.maxX, topY);
      ctx.moveTo(bounds.minX, topY + bandH);
      ctx.lineTo(bounds.maxX, topY + bandH);
      strokeContrastBacking(ctx, urgent ? 5.0 : 4.0, 0.62);
      ctx.strokeStyle = urgent ? '#FEF08A' : 'rgba(45, 212, 191, 0.85)';
      ctx.lineWidth = urgent ? 2.4 : 1.7;
      ctx.setLineDash([12, 8]);
      ctx.stroke();
      ctx.setLineDash([]);

      const barW = arenaW * 0.5 * t;
      ctx.fillStyle = urgent ? 'rgba(254, 240, 138, 0.42)' : 'rgba(45, 212, 191, 0.24)';
      ctx.fillRect(bounds.minX, rail.y - 2, barW, 4);
      ctx.fillRect(bounds.maxX - barW, rail.y - 2, barW, 4);

      ctx.strokeStyle = urgent ? '#FEF08A' : '#2DD4BF';
      ctx.lineWidth = 2.8;
      for (const side of [-1, 1]) {
        const fx = side < 0 ? bounds.minX + 22 : bounds.maxX - 22;
        const dir = side < 0 ? 1 : -1;
        for (const dy of [-rail.halfHeight * 0.55, 0, rail.halfHeight * 0.55]) {
          ctx.beginPath();
          ctx.moveTo(fx - dir * 8, rail.y + dy - 9);
          ctx.lineTo(fx + dir * 10, rail.y + dy);
          ctx.lineTo(fx - dir * 8, rail.y + dy + 9);
          ctx.stroke();
        }
      }

      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = urgent ? '#FEF08A' : '#99F6E4';
      ctx.fillText(
        `JAW SNAP · ${Math.max(0, rail.telegraphSec - rail.age).toFixed(1)}s`,
        (bounds.minX + bounds.maxX) * 0.5,
        topY - 6
      );
    }

    ctx.restore();
  }
}

/**
 * Renders Choir-Hawk Ragdoll & Arch-Seraph Solarius's Delayed Prism Tripwire Lattices.
 * Draws paired brass anchor pylons, dashed gold telegraph sightline, and incandescent prism beam.
 */
export function renderPrismTripwires(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.prismTripwires.length === 0) return;

  for (const wire of world.prismTripwires) {
    const isActive = wire.age >= wire.telegraphSec;
    const tTele = Math.max(0, Math.min(1, wire.age / Math.max(0.08, wire.telegraphSec)));
    const urgent = !isActive && tTele > 0.7;

    ctx.save();

    if (!isActive) {
      // Crisp dashed sightline between paired brass pylons with dark ink backing for bright cathedral contrast
      ctx.beginPath();
      ctx.moveTo(wire.x1, wire.y1);
      ctx.lineTo(wire.x2, wire.y2);
      strokeContrastBacking(ctx, urgent ? 5.6 : 4.4, 0.68);
      ctx.strokeStyle = urgent
        ? 'rgba(254, 240, 138, 0.96)'
        : `rgba(245, 198, 92, ${(0.52 + tTele * 0.42).toFixed(2)})`;
      ctx.lineWidth = urgent ? 2.6 : 1.8;
      ctx.setLineDash([10, 7]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Converging inner focus ticks showing imminent ignition
      const dx = wire.x2 - wire.x1;
      const dy = wire.y2 - wire.y1;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      const railOffset = wire.halfWidth * (1.8 - tTele * 0.8);
      ctx.strokeStyle = `rgba(253, 224, 71, ${(0.22 + tTele * 0.35).toFixed(2)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(wire.x1 + nx * railOffset, wire.y1 + ny * railOffset);
      ctx.lineTo(wire.x2 + nx * railOffset, wire.y2 + ny * railOffset);
      ctx.moveTo(wire.x1 - nx * railOffset, wire.y1 - ny * railOffset);
      ctx.lineTo(wire.x2 - nx * railOffset, wire.y2 - ny * railOffset);
      ctx.stroke();
    } else {
      const activeAge = wire.age - wire.telegraphSec;
      const fadeOut = Math.max(0.15, Math.min(1, (wire.activeSec - activeAge) / 0.12));
      const fullW = wire.halfWidth * 2 * fadeOut;

      // Soft radiant gold corona
      ctx.strokeStyle = 'rgba(245, 176, 65, 0.44)';
      ctx.lineWidth = fullW * 1.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(wire.x1, wire.y1);
      ctx.lineTo(wire.x2, wire.y2);
      ctx.stroke();

      // Solid stained-glass prism beam matching exact hitbox width
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = fullW;
      ctx.beginPath();
      ctx.moveTo(wire.x1, wire.y1);
      ctx.lineTo(wire.x2, wire.y2);
      ctx.stroke();

      // Incandescent white-ivory core filament
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = Math.max(2.5, fullW * 0.42);
      ctx.beginPath();
      ctx.moveTo(wire.x1, wire.y1);
      ctx.lineTo(wire.x2, wire.y2);
      ctx.stroke();
    }

    // Paired brass prism anchor pylons at endpoints
    for (const [px, py] of [
      [wire.x1, wire.y1],
      [wire.x2, wire.y2],
    ]) {
      ctx.fillStyle = isActive ? '#FEF08A' : '#1E293B';
      ctx.strokeStyle = isActive ? '#FFFFFF' : '#F5C65C';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(px, py - 8);
      ctx.lineTo(px + 6.5, py);
      ctx.lineTo(px, py + 8);
      ctx.lineTo(px - 6.5, py);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }
}

/**
 * Renders Oracle Birman & Arch-Seraph Solarius's Expanding Notched Halo-Mines.
 * Uses crisp golden ring geometry + explicit emerald-gold walkable breach notch chevrons.
 */
export function renderHaloMines(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.haloMines.length === 0) return;

  for (const mine of world.haloMines) {
    const isExpanding = mine.age >= mine.telegraphSec;
    const tTele = Math.max(0, Math.min(1, mine.age / Math.max(0.08, mine.telegraphSec)));
    const curRadius = mine.currentRadius;
    const tExp = isExpanding
      ? Math.max(0, Math.min(1, curRadius / Math.max(1, mine.maxRadius)))
      : 0;

    const wallStart = mine.gapAngle + mine.gapHalfAngle;
    const wallEnd = mine.gapAngle - mine.gapHalfAngle + Math.PI * 2;

    ctx.save();
    ctx.translate(mine.x, mine.y);

    const centerSafeR = mine.centerSafeRadius ?? 0;

    if (!isExpanding) {
      // Subtle telegraph preview of final reach + explicit walkable notch marker
      ctx.strokeStyle = `rgba(245, 198, 92, ${(0.25 + tTele * 0.35).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, mine.maxRadius, wallStart, wallEnd);
      ctx.stroke();
      ctx.setLineDash([]);

      if (centerSafeR > 0) {
        // Arming halo ring annulus outside the safe center eye
        ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
        ctx.beginPath();
        ctx.arc(0, 0, curRadius, 0, Math.PI * 2);
        ctx.arc(0, 0, Math.min(centerSafeR, curRadius), 0, Math.PI * 2, true);
        ctx.fill();

        // Crisp small emerald safe zone in the very middle (calm solid safe-pocket rim)
        ctx.fillStyle = 'rgba(110, 231, 183, 0.16)';
        ctx.beginPath();
        ctx.arc(0, 0, centerSafeR, 0, Math.PI * 2);
        ctx.fill();

        drawSafePocketArc(ctx, centerSafeR, 0, Math.PI * 2, 'rgba(110, 231, 183, 0.85)', 1.8);

        ctx.fillStyle = 'rgba(110, 231, 183, 0.6)';
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Inner pulsing halo seed
        ctx.fillStyle = 'rgba(253, 224, 71, 0.16)';
        ctx.beginPath();
        ctx.arc(0, 0, curRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(0, 0, curRadius, -Math.PI / 2, -Math.PI / 2 + tTele * Math.PI * 2);
      strokeContrastBacking(ctx, 5.0, 0.58);
      ctx.strokeStyle = tTele > 0.72 ? '#FEF08A' : '#F5C65C';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    } else {
      const fadeOut = Math.max(0.15, 1 - Math.max(0, tExp - 0.78) / 0.22);

      // Softly retain the center safe zone indicator during early expansion, then fade out cleanly
      if (centerSafeR > 0 && tExp < 0.72) {
        const centerFade = Math.max(0, 1 - Math.max(0, tExp - 0.32) / 0.4);
        ctx.fillStyle = `rgba(110, 231, 183, ${(0.14 * centerFade).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(0, 0, centerSafeR, 0, Math.PI * 2);
        ctx.fill();

        drawSafePocketArc(
          ctx,
          centerSafeR,
          0,
          Math.PI * 2,
          `rgba(110, 231, 183, ${(0.75 * centerFade).toFixed(2)})`,
          1.6
        );
      }

      // Outer golden halo corona
      ctx.strokeStyle = `rgba(245, 158, 11, ${(0.38 * fadeOut).toFixed(2)})`;
      ctx.lineWidth = mine.ringThickness * 1.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, curRadius, wallStart, wallEnd);
      ctx.stroke();

      // Solid dangerous halo arc (truthful ringThickness)
      ctx.strokeStyle = `rgba(254, 240, 138, ${(0.94 * fadeOut).toFixed(2)})`;
      ctx.lineWidth = mine.ringThickness;
      ctx.beginPath();
      ctx.arc(0, 0, curRadius, wallStart, wallEnd);
      ctx.stroke();

      // Crisp inner highlight rim for 60-30-10 legibility
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.9 * fadeOut).toFixed(2)})`;
      ctx.lineWidth = Math.max(2, mine.ringThickness * 0.36);
      ctx.beginPath();
      ctx.arc(0, 0, curRadius, wallStart, wallEnd);
      ctx.stroke();
    }

    // Explicit emerald-gold walkable breach gap chevrons (non-hue-only affordance)
    const gapR = isExpanding ? curRadius : curRadius + 10;
    const gx = Math.cos(mine.gapAngle) * gapR;
    const gy = Math.sin(mine.gapAngle) * gapR;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(mine.gapAngle);
    ctx.strokeStyle = '#6EE7B7';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-5, -7);
    ctx.lineTo(5, 0);
    ctx.lineTo(-5, 7);
    ctx.stroke();
    ctx.restore();

    // Calm solid emerald safe arc bridging the breach notch (3-shape safe-pocket grammar)
    drawSafePocketArc(
      ctx,
      curRadius,
      mine.gapAngle - mine.gapHalfAngle * 0.85,
      mine.gapAngle + mine.gapHalfAngle * 0.85,
      'rgba(110, 231, 183, 0.78)',
      2.0
    );

    ctx.restore();
  }
}

/**
 * Renders Arch-Seraph Solarius's Stained-Glass Prism Relay Pylons & Refracted Rays.
 */
export function renderPrismPylons(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.prismPylons.length === 0) return;

  for (const p of world.prismPylons) {
    const isActive = p.age >= p.telegraphSec && p.age <= p.telegraphSec + 0.34;
    const tTele = Math.max(0, Math.min(1, p.age / Math.max(0.08, p.telegraphSec)));
    const urgent = p.age < p.telegraphSec && tTele > 0.72;
    const tx = p.x + Math.cos(p.aimAngle) * 920;
    const ty = p.y + Math.sin(p.aimAngle) * 920;
    const halfW = p.halfWidth ?? 9;

    ctx.save();

    if (p.age < p.telegraphSec) {
      // Crisp dashed sightline from relay crystal with dark contrast backing
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(tx, ty);
      strokeContrastBacking(ctx, urgent ? 5.6 : 4.4, 0.68);
      ctx.strokeStyle = urgent
        ? 'rgba(254, 240, 138, 0.96)'
        : `rgba(251, 191, 36, ${(0.5 + tTele * 0.45).toFixed(2)})`;
      ctx.lineWidth = urgent ? 2.8 : 1.9;
      ctx.setLineDash([12, 8]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Countdown ring around the relay crystal
      ctx.beginPath();
      ctx.arc(p.x, p.y, 19, -Math.PI / 2, -Math.PI / 2 + tTele * Math.PI * 2);
      strokeContrastBacking(ctx, 5.0, 0.62);
      ctx.strokeStyle = urgent ? '#FEF08A' : '#F59E0B';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    } else if (isActive) {
      const activeAge = p.age - p.telegraphSec;
      const fadeOut = Math.max(0.15, Math.min(1, (0.34 - activeAge) / 0.12));
      const fullW = halfW * 2 * fadeOut;

      // Outer golden-cyan stained-glass refraction halo
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = fullW * 1.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      // Solid refracted ray matching exact collision halfWidth
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = fullW;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(2, fullW * 0.35);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }

    // Rotating octagonal stained-glass brass Prism Relay node
    ctx.translate(p.x, p.y);
    ctx.rotate(world.totalTime * 1.6);
    ctx.fillStyle = isActive ? '#FEF08A' : '#0F172A';
    ctx.strokeStyle = isActive ? '#FFFFFF' : '#F5C65C';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2;
      const r = k % 2 === 0 ? 13 : 8.5;
      const rx = Math.cos(a) * r;
      const ry = Math.sin(a) * r;
      if (k === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isActive ? '#FFFFFF' : '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, 0, isActive ? 5.2 : 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

/**
 * Renders Arch-Seraph Solarius's Phase 3 Solar Astrolabe Sundials.
 * Draws an engraved gilded cathedral clock-reticle, locked spoke sightlines,
 * emerald safe-wedge ticks, and incandescent radial beams on ignition.
 */
export function renderSolarSundials(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.solarSundials.length === 0) return;

  for (const sd of world.solarSundials) {
    const isActive = sd.age >= sd.telegraphSec;
    const tTele = Math.max(0, Math.min(1, sd.age / Math.max(0.08, sd.telegraphSec)));
    const locked = !isActive && tTele >= 0.68;
    const count = Math.max(2, sd.spokeCount);
    const dialR = 34;

    ctx.save();
    ctx.translate(sd.x, sd.y);

    if (!isActive) {
      // Engraved brass astrolabe outer bezel + 12 clock ticks
      ctx.strokeStyle = locked
        ? 'rgba(254, 240, 138, 0.92)'
        : `rgba(245, 198, 92, ${(0.45 + tTele * 0.4).toFixed(2)})`;
      ctx.lineWidth = locked ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, dialR, 0, Math.PI * 2);
      ctx.stroke();

      // Countdown ignition arc around sundial bezel
      ctx.beginPath();
      ctx.arc(0, 0, dialR + 6, -Math.PI / 2, -Math.PI / 2 + tTele * Math.PI * 2);
      strokeContrastBacking(ctx, 5.4, 0.62);
      ctx.strokeStyle = locked ? '#FFFBEB' : '#F59E0B';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Dashed spoke sightlines + dark contrast backing + converging width rails
      for (let k = 0; k < count; k += 1) {
        const ang = sd.baseAngle + (k / count) * Math.PI * 2;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        const nx = -dy;
        const ny = dx;

        ctx.beginPath();
        ctx.moveTo(dx * 14, dy * 14);
        ctx.lineTo(dx * sd.spokeLength, dy * sd.spokeLength);
        strokeContrastBacking(ctx, locked ? 5.6 : 4.4, 0.68);
        ctx.strokeStyle = locked
          ? 'rgba(254, 240, 138, 0.96)'
          : `rgba(251, 191, 36, ${(0.5 + tTele * 0.44).toFixed(2)})`;
        ctx.lineWidth = locked ? 2.8 : 1.9;
        ctx.setLineDash([12, 7]);
        ctx.stroke();
        ctx.setLineDash([]);

        const railOff = sd.halfWidth * (1.75 - tTele * 0.75);
        ctx.strokeStyle = `rgba(253, 224, 71, ${(0.22 + tTele * 0.34).toFixed(2)})`;
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(dx * 16 + nx * railOff, dy * 16 + ny * railOff);
        ctx.lineTo(dx * sd.spokeLength + nx * railOff, dy * sd.spokeLength + ny * railOff);
        ctx.moveTo(dx * 16 - nx * railOff, dy * 16 - ny * railOff);
        ctx.lineTo(dx * sd.spokeLength - nx * railOff, dy * sd.spokeLength - ny * railOff);
        ctx.stroke();

        // Subtle emerald safe-wedge chevron midway between adjacent spokes
        const safeAng = ang + Math.PI / count;
        const sx = Math.cos(safeAng) * (dialR + 18);
        const sy = Math.sin(safeAng) * (dialR + 18);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(safeAng);
        ctx.strokeStyle = 'rgba(110, 231, 183, 0.72)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-4, -5);
        ctx.lineTo(4, 0);
        ctx.lineTo(-4, 5);
        ctx.stroke();
        ctx.restore();
      }
    } else {
      const activeAge = sd.age - sd.telegraphSec;
      const fadeOut = Math.max(0.16, Math.min(1, (sd.activeSec - activeAge) / 0.14));
      const fullW = sd.halfWidth * 2 * fadeOut;

      // Active radial solar spokes matching exact collision halfWidth
      ctx.lineCap = 'round';
      for (let k = 0; k < count; k += 1) {
        const ang = sd.baseAngle + (k / count) * Math.PI * 2;
        const ex = Math.cos(ang) * sd.spokeLength;
        const ey = Math.sin(ang) * sd.spokeLength;

        ctx.strokeStyle = `rgba(245, 158, 11, ${(0.46 * fadeOut).toFixed(2)})`;
        ctx.lineWidth = fullW * 1.95;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.strokeStyle = `rgba(254, 240, 138, ${(0.96 * fadeOut).toFixed(2)})`;
        ctx.lineWidth = fullW;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 251, 235, ${(0.95 * fadeOut).toFixed(2)})`;
        ctx.lineWidth = Math.max(2.4, fullW * 0.38);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }

      // Outer gilded astrolabe ring pulsing during discharge
      ctx.strokeStyle = `rgba(254, 240, 138, ${(0.75 * fadeOut).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, dialR + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Central brass sun-star hub
    ctx.rotate(sd.baseAngle);
    ctx.fillStyle = isActive ? '#FFFBEB' : '#0F172A';
    ctx.strokeStyle = isActive ? '#FFFFFF' : '#F5C65C';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2;
      const r = k % 2 === 0 ? 15 : 8;
      if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isActive ? '#F59E0B' : '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

// ==================== DEEP FINAL MAW & ENDGAME BOUNTY NEW HAZARD RENDERERS ====================

export function renderMawVortexes(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.mawVortexes.length === 0) return;
  for (const v of world.mawVortexes) {
    const fade = Math.min(1, Math.min(v.age / 0.5, (v.duration - v.age) / 0.6));
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.globalAlpha = Math.max(0.15, fade);

    const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, v.radius);
    grad.addColorStop(0, 'rgba(14, 165, 233, 0.24)');
    grad.addColorStop(0.55, 'rgba(45, 212, 191, 0.11)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, v.radius, 0, Math.PI * 2);
    ctx.fill();

    // 4 rotating eddy spiral arcs
    const baseRot = world.totalTime * 1.45 * v.dir;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.52)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 4; k += 1) {
      const startA = baseRot + (k * Math.PI) / 2;
      ctx.beginPath();
      for (let s = 0; s <= 14; s += 1) {
        const frac = s / 14;
        const r = 16 + frac * (v.radius - 20);
        const a = startA + frac * 1.65 * v.dir;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Lingering-floor grammar: solid rim with inward abyssal current teeth (no dashed imminent border)
    drawLingeringTeethRim(
      ctx,
      v.radius,
      12,
      7,
      'rgba(45, 212, 191, 0.62)',
      1.6,
      baseRot * 0.5
    );

    ctx.restore();
  }
}

/**
 * Renders Grand Sovereign Bullion's Rectangular Gilded Vault Lockboxes.
 * Follows the 3-shape imminent-burst grammar: dark ink backing, dashed outer safe-door perimeter,
 * twin clamping brass doors closing inward to center, perimeter countdown bar, and diagonal vent chevrons.
 */
export function renderVaultLockboxes(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.vaultLockboxes.length === 0) return;

  for (const lb of world.vaultLockboxes) {
    const t = Math.max(0, Math.min(1, lb.age / Math.max(0.1, lb.duration)));
    const urgent = t > 0.72;
    const flash = t > 0.88 && Math.floor(world.totalTime * 28) % 2 === 0;
    const w = lb.halfW * 2;
    const h = lb.halfH * 2;

    ctx.save();
    ctx.translate(lb.x, lb.y);

    // Subtle dark-gilded interior floor wash
    ctx.fillStyle = flash
      ? 'rgba(254, 240, 138, 0.34)'
      : `rgba(180, 83, 9, ${(0.12 + t * 0.2).toFixed(2)})`;
    ctx.fillRect(-lb.halfW, -lb.halfH, w, h);

    // Twin clamping brass vault doors sliding inward from left/right edges toward the center seam
    const doorW = lb.halfW * t;
    ctx.fillStyle = urgent
      ? 'rgba(254, 240, 138, 0.24)'
      : `rgba(245, 158, 11, ${(0.14 + t * 0.14).toFixed(2)})`;
    ctx.fillRect(-lb.halfW, -lb.halfH, doorW, h);
    ctx.fillRect(lb.halfW - doorW, -lb.halfH, doorW, h);

    // Clamping leading edge bars
    ctx.strokeStyle = flash ? '#FFFFFF' : urgent ? '#FEF08A' : '#FBBF24';
    ctx.lineWidth = urgent ? 2.6 : 1.8;
    ctx.beginPath();
    ctx.moveTo(-lb.halfW + doorW, -lb.halfH);
    ctx.lineTo(-lb.halfW + doorW, lb.halfH);
    ctx.moveTo(lb.halfW - doorW, -lb.halfH);
    ctx.lineTo(lb.halfW - doorW, lb.halfH);
    ctx.stroke();

    // Imminent-burst outer dashed danger perimeter with dark contrast backing
    ctx.beginPath();
    ctx.rect(-lb.halfW, -lb.halfH, w, h);
    strokeContrastBacking(ctx, urgent ? 5.6 : 4.6, 0.68);
    ctx.strokeStyle = urgent ? '#FEF08A' : '#F59E0B';
    ctx.lineWidth = urgent ? 2.8 : 2.0;
    ctx.setLineDash([10, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Solid brass corner brackets + diagonal vent-bolt chevrons (±45°, ±135°)
    const ventCount = lb.ventBoltCount ?? 4;
    if (ventCount > 0) {
      ctx.strokeStyle = urgent ? '#FEF08A' : 'rgba(253, 224, 71, 0.78)';
      ctx.lineWidth = 1.8;
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const cx = sx * (lb.halfW + 7);
          const cy = sy * (lb.halfH + 7);
          const ang = Math.atan2(sy, sx);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(-5, -5);
          ctx.lineTo(4, 0);
          ctx.lineTo(-5, 5);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Center vault lock-dial emblem + non-color-only top countdown bar
    ctx.strokeStyle = urgent ? '#FEF08A' : 'rgba(251, 191, 36, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 12, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2);
    ctx.strokeStyle = urgent ? '#FFFFFF' : '#FDE047';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Top perimeter progress bar
    const barW = w * t;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.fillRect(-lb.halfW, -lb.halfH - 6, w, 4);
    ctx.fillStyle = urgent ? '#FEF08A' : '#F59E0B';
    ctx.fillRect(-lb.halfW, -lb.halfH - 6, barW, 4);

    ctx.restore();
  }
}

export function renderSirenBeacons(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.sirenBeacons.length === 0) return;
  for (const b of world.sirenBeacons) {
    const progress = Math.max(0, Math.min(1, b.chargeSec / 1.1));
    const pulse = 0.5 + 0.5 * Math.sin(world.totalTime * 6);
    ctx.save();
    ctx.translate(b.x, b.y);

    // Outer proximity trigger ring
    ctx.fillStyle =
      b.state === 'charging'
        ? 'rgba(245, 158, 11, 0.16)'
        : 'rgba(45, 212, 191, 0.08)';
    ctx.beginPath();
    ctx.arc(0, 0, b.triggerRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle =
      b.state === 'charging' ? '#FDE047' : `rgba(245, 158, 11, ${(0.45 + pulse * 0.35).toFixed(2)})`;
    ctx.lineWidth = b.state === 'charging' ? 2.6 : 1.7;
    ctx.setLineDash([9, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, b.triggerRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (progress > 0) {
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, b.triggerRadius + 4, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      ctx.stroke();
    }

    // Brass-and-teal Trench Relay buoy core
    ctx.fillStyle = '#0F1F29';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = b.state === 'charging' ? '#FEF08A' : '#2DD4BF';
    ctx.beginPath();
    ctx.arc(0, 0, 7 + pulse * 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FDE68A';
    ctx.fillText(
      b.state === 'charging'
        ? `AWAKENING SIREN · ${Math.round(progress * 100)}%`
        : 'SIREN RELAY · FLY CLOSE FOR 2× SHARDS',
      0,
      -b.triggerRadius - 8
    );

    ctx.restore();
  }
}

export function renderEmpSqualls(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.empSqualls.length === 0) return;
  const bounds = world.arenaBounds;

  for (const sq of world.empSqualls) {
    const isTelegraph = sq.age < sq.telegraphSec;
    const t = Math.max(0, Math.min(1, sq.age / Math.max(0.1, sq.telegraphSec)));
    ctx.save();

    const drawSegment = (x1: number, y1: number, x2: number, y2: number) => {
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 2) return;
      if (isTelegraph) {
        ctx.strokeStyle = `rgba(34, 211, 238, ${(0.22 + t * 0.25).toFixed(2)})`;
        ctx.lineWidth = sq.halfThickness * 1.4;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(103, 232, 249, ${(0.45 + t * 0.5).toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([12, 8]);
        ctx.lineDashOffset = -world.totalTime * 60;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
      } else {
        // Outer volumetric plasma glow
        ctx.strokeStyle = 'rgba(14, 165, 233, 0.28)';
        ctx.lineWidth = sq.halfThickness * 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // Secondary crackling jagged electric bolt along the squall front
        const steps = Math.max(4, Math.floor(len / 28));
        const dx = (x2 - x1) / steps;
        const dy = (y2 - y1) / steps;
        const nx = -(y2 - y1) / len;
        const ny = (x2 - x1) / len;
        const tick = Math.floor(world.totalTime * 22);

        ctx.strokeStyle = '#67E8F9';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        for (let s = 1; s < steps; s += 1) {
          const jitter = Math.sin(s * 7.3 + tick * 2.1 + sq.pos * 0.05) * (sq.halfThickness * 0.65);
          ctx.lineTo(x1 + dx * s + nx * jitter, y1 + dy * s + ny * jitter);
        }
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // White-hot inner core filament
        ctx.strokeStyle = 'rgba(240, 249, 255, 0.92)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        for (let s = 1; s < steps; s += 1) {
          const jitter = Math.cos(s * 9.1 - tick * 2.7 + sq.pos * 0.04) * (sq.halfThickness * 0.32);
          ctx.lineTo(x1 + dx * s + nx * jitter, y1 + dy * s + ny * jitter);
        }
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    };

    const drawCopperPylon = (px: number, py: number) => {
      const glow = ctx.createRadialGradient(px, py, 2, px, py, 16);
      glow.addColorStop(0, 'rgba(253, 224, 71, 0.85)');
      glow.addColorStop(0.55, 'rgba(245, 158, 11, 0.35)');
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#78350F';
      ctx.strokeStyle = '#FCD34D';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    };

    const gapLo = sq.gapCenter - sq.gapHalfWidth;
    const gapHi = sq.gapCenter + sq.gapHalfWidth;

    if (sq.axis === 'horizontal') {
      drawSegment(bounds.minX, sq.pos, Math.max(bounds.minX, gapLo), sq.pos);
      drawSegment(Math.min(bounds.maxX, gapHi), sq.pos, bounds.maxX, sq.pos);

      // Grounded copper safe-gap channel + end pylons
      ctx.fillStyle = isTelegraph ? 'rgba(245, 158, 11, 0.10)' : 'rgba(52, 211, 153, 0.14)';
      ctx.fillRect(gapLo, sq.pos - 10, gapHi - gapLo, 20);
      ctx.strokeStyle = isTelegraph ? 'rgba(251, 191, 36, 0.75)' : 'rgba(110, 231, 183, 0.85)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 5]);
      ctx.strokeRect(gapLo, sq.pos - 10, gapHi - gapLo, 20);
      ctx.setLineDash([]);

      drawCopperPylon(gapLo, sq.pos);
      drawCopperPylon(gapHi, sq.pos);

      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 4;
      ctx.fillStyle = isTelegraph ? '#FDE68A' : '#A7F3D0';
      ctx.fillText(
        isTelegraph ? 'EMP SQUALL · SAFE GAP' : 'SAFE GAP · +OVERCHARGE',
        sq.gapCenter,
        sq.pos - 16
      );
      ctx.shadowBlur = 0;
    } else {
      drawSegment(sq.pos, bounds.minY, sq.pos, Math.max(bounds.minY, gapLo));
      drawSegment(sq.pos, Math.min(bounds.maxY, gapHi), sq.pos, bounds.maxY);

      ctx.fillStyle = isTelegraph ? 'rgba(245, 158, 11, 0.10)' : 'rgba(52, 211, 153, 0.14)';
      ctx.fillRect(sq.pos - 10, gapLo, 20, gapHi - gapLo);
      ctx.strokeStyle = isTelegraph ? 'rgba(251, 191, 36, 0.75)' : 'rgba(110, 231, 183, 0.85)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 5]);
      ctx.strokeRect(sq.pos - 10, gapLo, 20, gapHi - gapLo);
      ctx.setLineDash([]);

      drawCopperPylon(sq.pos, gapLo);
      drawCopperPylon(sq.pos, gapHi);

      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 4;
      ctx.fillStyle = isTelegraph ? '#FDE68A' : '#A7F3D0';
      ctx.fillText('SAFE GAP', sq.pos, gapLo - 12);
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }
}

export function renderTwinLinkConduits(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.twinLinkConduits.length === 0) return;
  for (const link of world.twinLinkConduits) {
    const eA = world.enemies.find((e) => e.id === link.enemyAId && e.hp > 0);
    const eB = world.enemies.find((e) => e.id === link.enemyBId && e.hp > 0);
    if (!eA || !eB) continue;

    const active = link.age >= link.telegraphSec;
    ctx.save();
    if (!active) {
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(eA.x, eA.y);
      ctx.lineTo(eB.x, eB.y);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      // Crackling violet-gold tether beam
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.42)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(eA.x, eA.y);
      ctx.lineTo(eB.x, eB.y);
      ctx.stroke();

      ctx.strokeStyle = '#C4B5FD';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(eA.x, eA.y);
      const steps = 6;
      for (let s = 1; s < steps; s += 1) {
        const frac = s / steps;
        const jx = (Math.sin(world.totalTime * 28 + s * 3.1) * 5);
        const jy = (Math.cos(world.totalTime * 24 + s * 2.3) * 5);
        ctx.lineTo(
          eA.x + (eB.x - eA.x) * frac + jx,
          eA.y + (eB.y - eA.y) * frac + jy
        );
      }
      ctx.lineTo(eB.x, eB.y);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function renderHeistFlares(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.heistFlares.length === 0) return;
  for (const f of world.heistFlares) {
    if (f.state !== 'active') continue;
    const progress = Math.max(0, Math.min(1, f.chargeSec / 0.85));
    const pulse = 0.5 + 0.5 * Math.sin(world.totalTime * 8);
    ctx.save();
    ctx.translate(f.x, f.y);

    const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, f.radius);
    grad.addColorStop(0, 'rgba(244, 63, 94, 0.34)');
    grad.addColorStop(0.65, 'rgba(52, 211, 153, 0.14)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(251, 113, 133, ${(0.6 + pulse * 0.35).toFixed(2)})`;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (progress > 0) {
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 0, f.radius + 5, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(0, 0, 10 + pulse * 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6EE7B7';
    ctx.fillText(
      `DOUBLE OR NOTHING · +1 MUTATOR → 2× SPOILS (${Math.ceil(f.maxAge - f.age)}s)`,
      0,
      -f.radius - 10
    );
    ctx.restore();
  }
}

export function renderStormEye(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  const eye = world.stormEye;
  if (!eye) return;
  const bounds = world.arenaBounds;
  const t = world.totalTime;
  const p = world.player;
  const playerOutside = Math.hypot(p.x - eye.x, p.y - eye.y) > eye.radius + 4;
  const dangerPulse = playerOutside ? 0.5 + 0.5 * Math.sin(t * 14) : 0;

  ctx.save();

  // 1. Clip strictly to the storm region OUTSIDE the calm circular eye
  ctx.save();
  ctx.beginPath();
  ctx.rect(
    bounds.minX - 60,
    bounds.minY - 60,
    bounds.maxX - bounds.minX + 120,
    bounds.maxY - bounds.minY + 120
  );
  ctx.arc(eye.x, eye.y, eye.radius, 0, Math.PI * 2, true);
  ctx.clip('evenodd');

  // Deep radial tempest gradient thickening outward from the luminous eyewall
  const outerMaxR = Math.max(eye.radius + 540, 820);
  const stormGrad = ctx.createRadialGradient(
    eye.x,
    eye.y,
    Math.max(10, eye.radius - 4),
    eye.x,
    eye.y,
    outerMaxR
  );
  stormGrad.addColorStop(0, playerOutside ? 'rgba(56, 189, 248, 0.34)' : 'rgba(14, 116, 144, 0.28)');
  stormGrad.addColorStop(0.14, 'rgba(8, 30, 56, 0.52)');
  stormGrad.addColorStop(0.45, 'rgba(6, 18, 38, 0.64)');
  stormGrad.addColorStop(1, 'rgba(3, 9, 22, 0.76)');
  ctx.fillStyle = stormGrad;
  ctx.fillRect(
    bounds.minX - 60,
    bounds.minY - 60,
    bounds.maxX - bounds.minX + 120,
    bounds.maxY - bounds.minY + 120
  );

  // Swirling hurricane cloud wall banks hugging the outer rim of the eye
  const bankCount = 12;
  for (let i = 0; i < bankCount; i += 1) {
    const baseAngle = (i / bankCount) * Math.PI * 2 + t * 0.28;
    const radialOffset = eye.radius + 26 + (i % 3) * 28 + Math.sin(t * 1.4 + i) * 8;
    const cx = eye.x + Math.cos(baseAngle) * radialOffset;
    const cy = eye.y + Math.sin(baseAngle) * radialOffset;
    const cloudR = 54 + (i % 4) * 18;
    const puff = ctx.createRadialGradient(cx, cy, 6, cx, cy, cloudR);
    puff.addColorStop(0, i % 2 === 0 ? 'rgba(30, 64, 102, 0.36)' : 'rgba(15, 38, 68, 0.42)');
    puff.addColorStop(0.6, 'rgba(12, 32, 58, 0.18)');
    puff.addColorStop(1, 'rgba(8, 22, 42, 0)');
    ctx.fillStyle = puff;
    ctx.beginPath();
    ctx.arc(cx, cy, cloudR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Counter-rotating spiral wind-shear arcs circling outside the eyewall
  for (let ring = 0; ring < 3; ring += 1) {
    const r = eye.radius + 18 + ring * 38;
    const dir = ring % 2 === 0 ? 1 : -1;
    const speed = (0.55 - ring * 0.12) * dir;
    const arcs = 5 + ring;
    ctx.strokeStyle =
      ring === 0
        ? 'rgba(125, 211, 252, 0.34)'
        : ring === 1
          ? 'rgba(56, 189, 248, 0.22)'
          : 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = ring === 0 ? 2.4 : 1.7;
    ctx.lineCap = 'round';
    for (let a = 0; a < arcs; a += 1) {
      const start = (a / arcs) * Math.PI * 2 + t * speed + ring * 0.8;
      const sweep = 0.48 + (a % 2) * 0.22;
      ctx.beginPath();
      ctx.arc(eye.x, eye.y, r, start, start + sweep);
      ctx.stroke();
    }
  }

  // Tangential storm-driven rain streaks whipping around the vortex exterior
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
  ctx.lineWidth = 1.25;
  for (let s = 0; s < 22; s += 1) {
    const angle = (s * 2.39996 + t * (0.65 + (s % 4) * 0.18)) % (Math.PI * 2);
    const dist = eye.radius + 14 + ((s * 53) % 240);
    const sx = eye.x + Math.cos(angle) * dist;
    const sy = eye.y + Math.sin(angle) * dist;
    const tangX = -Math.sin(angle);
    const tangY = Math.cos(angle);
    const len = 18 + (s % 3) * 10;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + tangX * len, sy + tangY * len);
    ctx.stroke();
  }

  // Periodic crackling storm lightning forks dancing along the eyewall perimeter
  const boltSlot = Math.floor(t * 7.5);
  for (let b = 0; b < 2; b += 1) {
    const seed = boltSlot * 17 + b * 31;
    const phase = (t * 7.5) % 1;
    if (phase < 0.45) {
      const a0 = ((seed * 1.618) % 1) * Math.PI * 2;
      const arcSpan = 0.28 + ((seed % 5) * 0.04);
      const segments = 5;
      ctx.strokeStyle = `rgba(224, 242, 254, ${(0.85 * (1 - phase / 0.45)).toFixed(2)})`;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      for (let k = 0; k <= segments; k += 1) {
        const frac = k / segments;
        const ang = a0 + arcSpan * frac;
        const radJitter = eye.radius + 6 + Math.abs(Math.sin(seed + k * 4.3)) * 18;
        const bx = eye.x + Math.cos(ang) * radJitter;
        const by = eye.y + Math.sin(ang) * radJitter;
        if (k === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
      }
      ctx.stroke();
    }
  }

  ctx.restore();

  // 2. Soft luminous atmospheric rim glow along the safe eye perimeter
  const rimGlow = ctx.createRadialGradient(
    eye.x,
    eye.y,
    Math.max(4, eye.radius - 18),
    eye.x,
    eye.y,
    eye.radius + 22
  );
  if (playerOutside) {
    rimGlow.addColorStop(0, 'rgba(251, 146, 60, 0)');
    rimGlow.addColorStop(0.45, `rgba(251, 146, 60, ${(0.22 + dangerPulse * 0.24).toFixed(2)})`);
    rimGlow.addColorStop(0.55, `rgba(56, 189, 248, ${(0.35 + dangerPulse * 0.2).toFixed(2)})`);
    rimGlow.addColorStop(1, 'rgba(14, 165, 233, 0)');
  } else {
    rimGlow.addColorStop(0, 'rgba(56, 189, 248, 0)');
    rimGlow.addColorStop(0.46, 'rgba(125, 211, 252, 0.20)');
    rimGlow.addColorStop(0.56, 'rgba(14, 165, 233, 0.34)');
    rimGlow.addColorStop(1, 'rgba(14, 165, 233, 0)');
  }
  ctx.fillStyle = rimGlow;
  ctx.beginPath();
  ctx.arc(eye.x, eye.y, eye.radius + 22, 0, Math.PI * 2);
  ctx.fill();

  // 3. Crisp primary storm-eye safe ring + rotating wind-vane compass ticks
  ctx.strokeStyle = playerOutside
    ? `rgba(251, 191, 36, ${(0.78 + dangerPulse * 0.22).toFixed(2)})`
    : '#38BDF8';
  ctx.lineWidth = playerOutside ? 3.6 : 2.8;
  ctx.beginPath();
  ctx.arc(eye.x, eye.y, eye.radius, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle white-cyan electric highlight filament right on the boundary
  ctx.strokeStyle = playerOutside ? 'rgba(254, 243, 199, 0.72)' : 'rgba(224, 242, 254, 0.65)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(eye.x, eye.y, eye.radius - 1.5, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating brass-tinted aviation wind-vane ticks just inside the safe ring
  const tickCount = 24;
  ctx.strokeStyle = playerOutside ? 'rgba(253, 224, 71, 0.65)' : 'rgba(186, 230, 253, 0.45)';
  for (let i = 0; i < tickCount; i += 1) {
    const ang = (i / tickCount) * Math.PI * 2 + t * 0.22;
    const isCardinal = i % 6 === 0;
    const innerR = eye.radius - (isCardinal ? 11 : 6);
    ctx.lineWidth = isCardinal ? 2 : 1.1;
    ctx.beginPath();
    ctx.moveTo(eye.x + Math.cos(ang) * innerR, eye.y + Math.sin(ang) * innerR);
    ctx.lineTo(eye.x + Math.cos(ang) * (eye.radius - 2), eye.y + Math.sin(ang) * (eye.radius - 2));
    ctx.stroke();
  }

  // Clean engraved status prompt (switches to urgent amber warning if Barnaby exits the eye)
  ctx.font = '700 10.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 5;
  ctx.fillStyle = playerOutside ? '#FDE047' : '#BAE6FD';
  ctx.fillText(
    playerOutside ? 'RETURN TO THE EYE!' : 'EYE OF THE STORM · STAY INSIDE',
    eye.x,
    Math.max(24, eye.y - eye.radius + 20)
  );
  ctx.shadowBlur = 0;

  ctx.restore();
}




