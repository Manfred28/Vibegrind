import {
  FLOATING_TEXT_CAP,
  MAX_ARC_BOLTS,
  MAX_BLAST_RINGS,
  MAX_BOLA_TETHERS,
  MAX_FIRE_ZONES,
  MAX_PLAYER_BEAMS,
  MAX_SIREN_DROPS,
  MAX_VORTEX_ZONES,
  PARTICLE_CAP,
  PLAYER_BULLET_CAP,
} from '../engineState';
import type { EngineWorldState } from '../engineState';

export function renderVortexZones(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  const opacity = world.playerProjectileOpacity;
  for (let i = 0; i < MAX_VORTEX_ZONES; i += 1) {
    const z = world.vortexZones[i];
    if (!z.active) continue;

    const fadeIn = Math.min(1, z.age / 0.18);
    const fadeOut = Math.min(1, Math.max(0, (z.duration - z.age) / 0.35));
    const env = fadeIn * fadeOut;
    if (env <= 0.01) continue;

    const r = z.radius * (0.97 + Math.sin(world.totalTime * 6 + z.seed) * 0.03);
    const spin = world.totalTime * 2.25 + z.seed;
    const arcAlpha = Math.max(0.22, opacity * 0.6) * env;

    ctx.save();
    ctx.translate(z.x, z.y);

    // Translucent magnetic cobalt under-layer wash (never obscures enemy shots above)
    const grad = ctx.createRadialGradient(0, 0, r * 0.06, 0, 0, r);
    if (z.overcharged) {
      grad.addColorStop(0, `rgba(16, 185, 129, ${(0.28 * env * opacity).toFixed(3)})`);
      grad.addColorStop(0.52, `rgba(56, 189, 248, ${(0.14 * env * opacity).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(14, 116, 144, 0)');
    } else {
      grad.addColorStop(0, `rgba(56, 189, 248, ${(0.26 * env * opacity).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(2, 132, 199, ${(0.12 * env * opacity).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(12, 74, 110, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // 4 curved inward-spiraling magnetic flux ribbons drawing targets visually into the well
    ctx.strokeStyle = z.overcharged
      ? `rgba(167, 243, 208, ${(arcAlpha * 0.65).toFixed(3)})`
      : `rgba(125, 211, 252, ${(arcAlpha * 0.65).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    for (let k = 0; k < 4; k += 1) {
      const a0 = spin * 0.85 + k * (Math.PI * 0.5);
      const aMid = a0 + 0.65;
      const aIn = a0 + 1.45;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * r * 0.9, Math.sin(a0) * r * 0.9);
      ctx.quadraticCurveTo(
        Math.cos(aMid) * r * 0.56,
        Math.sin(aMid) * r * 0.56,
        Math.cos(aIn) * r * 0.16,
        Math.sin(aIn) * r * 0.16
      );
      ctx.stroke();
    }

    // 3 rotating inner magnetic coil arcs
    ctx.strokeStyle = z.overcharged
      ? `rgba(110, 231, 183, ${arcAlpha.toFixed(3)})`
      : `rgba(186, 230, 253, ${arcAlpha.toFixed(3)})`;
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 3; k += 1) {
      const start = spin * 1.15 + k * ((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, start, start + 1.05);
      ctx.stroke();
    }

    // Spinning miniature brass Faraday core anchor at center (0, 0)
    const coreR = Math.min(12, Math.max(7.5, r * 0.11));
    ctx.save();
    ctx.rotate(-spin * 1.4);
    ctx.strokeStyle = `rgba(212, 160, 72, ${(arcAlpha * 1.1).toFixed(3)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = z.overcharged
      ? `rgba(167, 243, 208, ${(arcAlpha * 1.15).toFixed(3)})`
      : `rgba(224, 242, 254, ${(arcAlpha * 1.15).toFixed(3)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, coreR * 0.85, coreR * 0.42, 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = z.overcharged
      ? `rgba(110, 231, 183, ${(arcAlpha * 1.2).toFixed(3)})`
      : `rgba(186, 230, 253, ${(arcAlpha * 1.2).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0, 0, coreR * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp outer dashed brass/emerald compass boundary ring + 4 polarity ticks
    ctx.strokeStyle = z.overcharged
      ? `rgba(110, 231, 183, ${(arcAlpha * 0.92).toFixed(3)})`
      : `rgba(212, 160, 72, ${(arcAlpha * 0.9).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, r - 1, -spin * 0.4, -spin * 0.4 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    for (let k = 0; k < 4; k += 1) {
      const a = -spin * 0.4 + k * (Math.PI * 0.5);
      ctx.moveTo(Math.cos(a) * (r - 5), Math.sin(a) * (r - 5));
      ctx.lineTo(Math.cos(a) * (r + 2), Math.sin(a) * (r + 2));
    }
    ctx.stroke();

    if (world.projectileOutlines) {
      ctx.strokeStyle = `rgba(74, 222, 128, ${(0.55 * env * Math.max(0.45, opacity)).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

export function renderMineProximityRings(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  if (world.activeMineCount <= 0) return;
  const opacity = world.playerProjectileOpacity;
  for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
    const b = world.playerBullets[i];
    if (!b.active || b.projectileType !== 'mine' || b.mineTriggerRadius <= 0) continue;

    const armedPulse = b.mineArmed
      ? 0.28 + Math.sin(world.totalTime * 7 + i) * 0.09
      : 0.15;
    const effOpacity = Math.max(0.45, opacity);
    const tr = b.mineTriggerRadius;

    ctx.save();
    ctx.translate(b.x, b.y);

    // Subtle danger-ready under-wash once armed
    if (b.mineArmed) {
      const fillAlpha = (0.045 + Math.sin(world.totalTime * 7 + i) * 0.02) * effOpacity;
      ctx.fillStyle = `rgba(245, 158, 11, ${fillAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 0, tr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer dashed clockwork proximity boundary
    ctx.strokeStyle = b.mineArmed
      ? `rgba(245, 176, 65, ${(armedPulse * effOpacity).toFixed(2)})`
      : `rgba(148, 163, 184, ${(armedPulse * Math.max(0.4, opacity)).toFixed(2)})`;
    ctx.lineWidth = b.mineArmed ? 1.25 : 1.05;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, tr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (b.mineArmed) {
      const dialRot = world.totalTime * 0.65 + i;
      ctx.rotate(dialRot);

      // 8-tick clockwork vernier dial (4 major cardinal + 4 minor intercardinal)
      ctx.beginPath();
      for (let t = 0; t < 8; t += 1) {
        const a = (t / 8) * Math.PI * 2;
        const major = t % 2 === 0;
        const inner = tr - (major ? 5.2 : 2.8);
        const outer = tr + (major ? 3.0 : 1.2);
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
      }
      ctx.stroke();

      // Rotating brass acoustic-sensor sweep arc
      ctx.strokeStyle = `rgba(254, 240, 138, ${(armedPulse * 1.15 * effOpacity).toFixed(2)})`;
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, tr - 1.5, 0, 0.58);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function renderFireZones(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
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

    // Scorched dark oil-soot & burnt-copper under-layer wash (never obscures enemy bullets above)
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    if (z.overcharged) {
      grad.addColorStop(0, `rgba(16, 185, 129, ${(0.28 * env * opacity).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(217, 119, 6, ${(0.16 * env * opacity).toFixed(3)})`);
      grad.addColorStop(0.84, `rgba(28, 25, 23, ${(0.1 * env * opacity).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(185, 28, 28, 0)');
    } else {
      grad.addColorStop(0, `rgba(234, 88, 12, ${(0.3 * env * opacity).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(194, 65, 12, ${(0.16 * env * opacity).toFixed(3)})`);
      grad.addColorStop(0.84, `rgba(41, 20, 12, ${(0.11 * env * opacity).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(154, 52, 18, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // 5 animated swaying layered gouache flame-tongue silhouettes
    for (let k = 0; k < 5; k += 1) {
      const ang = z.seed + k * 1.256 + world.totalTime * (0.45 + (k % 2) * 0.22);
      const dist = r * (0.24 + (k % 3) * 0.17);
      const fx = Math.cos(ang) * dist;
      const fy = Math.sin(ang) * dist;
      const flick = Math.sin(world.totalTime * 11 + k * 2.3 + z.seed);
      const fh = r * (0.28 + 0.07 * flick);
      const fw = r * 0.14;
      const sway = flick * fw * 0.45;

      // Outer crimson-orange flame tongue
      ctx.fillStyle = z.overcharged
        ? `rgba(16, 185, 129, ${(0.24 * env * opacity).toFixed(3)})`
        : `rgba(234, 88, 12, ${(0.26 * env * opacity).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(fx - fw, fy + fh * 0.25);
      ctx.quadraticCurveTo(fx - fw * 0.85, fy - fh * 0.35, fx + sway, fy - fh);
      ctx.quadraticCurveTo(fx + fw * 0.85, fy - fh * 0.35, fx + fw, fy + fh * 0.25);
      ctx.quadraticCurveTo(fx, fy + fh * 0.55, fx - fw, fy + fh * 0.25);
      ctx.closePath();
      ctx.fill();

      // Inner amber-gold lick
      ctx.fillStyle = z.overcharged
        ? `rgba(167, 243, 208, ${(0.22 * env * opacity).toFixed(3)})`
        : `rgba(253, 224, 71, ${(0.22 * env * opacity).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(fx - fw * 0.52, fy + fh * 0.16);
      ctx.quadraticCurveTo(fx - fw * 0.35, fy - fh * 0.22, fx + sway * 0.65, fy - fh * 0.62);
      ctx.quadraticCurveTo(fx + fw * 0.35, fy - fh * 0.22, fx + fw * 0.52, fy + fh * 0.16);
      ctx.closePath();
      ctx.fill();
    }

    // 4 rising golden ember flecks drifting up inside the burning pool
    ctx.fillStyle = z.overcharged
      ? `rgba(209, 250, 229, ${(0.55 * env * opacity).toFixed(3)})`
      : `rgba(254, 240, 138, ${(0.58 * env * opacity).toFixed(3)})`;
    for (let e = 0; e < 4; e += 1) {
      const cyc = (world.totalTime * 1.4 + z.seed * 0.19 + e * 0.25) % 1;
      const ex = Math.cos(z.seed + e * 1.8) * r * 0.58 + Math.sin(cyc * 6 + e) * 4;
      const ey = Math.sin(z.seed + e * 1.8) * r * 0.42 - cyc * r * 0.34;
      ctx.beginPath();
      ctx.arc(ex, ey, 1.8 * (1 - cyc * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp dashed antique-amber AoE boundary ring (remains softly legible even at 30% opacity)
    const rimAlpha = Math.max(0.24, opacity * 0.58) * env;
    ctx.strokeStyle = z.overcharged
      ? `rgba(110, 231, 183, ${rimAlpha.toFixed(3)})`
      : `rgba(251, 191, 36, ${rimAlpha.toFixed(3)})`;
    ctx.lineWidth = 1.45;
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
      ctx.strokeStyle = `rgba(74, 222, 128, ${(0.56 * env * Math.max(0.45, opacity)).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

export function renderBlastRings(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  for (let i = 0; i < MAX_BLAST_RINGS; i += 1) {
    const ring = world.blastRings[i];
    if (!ring.active) continue;
    const t = ring.age / ring.maxAge;
    const r = ring.maxRadius * (0.32 + 0.68 * (1 - Math.pow(1 - t, 2)));
    const baseAlpha =
      Math.max(0, 1 - t) * (ring.isFriendly ? world.playerProjectileOpacity : 1);

    ctx.save();
    ctx.translate(ring.x, ring.y);

    if (ring.shape === 'hex') {
      // Crystalline rotating double-hexagon frost pulse with 6 snowflake vertex ticks
      const rot = t * 0.45 + i * 0.52;
      ctx.rotate(rot);
      ctx.globalAlpha = baseAlpha * 0.82;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.4 * (1 - t * 0.4);
      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2;
        const hx = Math.cos(a) * r;
        const hy = Math.sin(a) * r;
        if (k === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();

      // Inner bright frost-white hex facet + vertex ticks
      ctx.globalAlpha = baseAlpha * 0.68;
      ctx.strokeStyle = '#ECFEFF';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2;
        const hx = Math.cos(a) * r * 0.82;
        const hy = Math.sin(a) * r * 0.82;
        if (k === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * (r * 0.86), Math.sin(a) * (r * 0.86));
        ctx.lineTo(Math.cos(a) * (r * 1.09), Math.sin(a) * (r * 1.09));
      }
      ctx.stroke();
    } else if (ring.shape === 'clap') {
      // Glacial Pincers focal clap: crisp faceted diamond shockwave + X-cross glacial flash
      ctx.globalAlpha = baseAlpha * 0.88;
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2.8 * (1 - t * 0.4);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.stroke();

      // Inner cyan ring & 4-point glacial scissor flash
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.0 * (1 - t * 0.35);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.92;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.2 * (1 - t * 0.5);
      const flare = r * (0.95 - t * 0.25);
      ctx.beginPath();
      ctx.moveTo(-flare * 0.7, -flare * 0.7);
      ctx.lineTo(flare * 0.7, flare * 0.7);
      ctx.moveTo(flare * 0.7, -flare * 0.7);
      ctx.lineTo(-flare * 0.7, flare * 0.7);
      ctx.stroke();
    } else if (ring.shape === 'acid') {
      // Organic wobbling caustic splash ring + sizzling satellite acid droplets
      const pts = 14;
      ctx.globalAlpha = baseAlpha * 0.78;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.5 * (1 - t * 0.42);
      ctx.beginPath();
      for (let k = 0; k <= pts; k += 1) {
        const a = (k / pts) * Math.PI * 2;
        const wob = 1 + Math.sin(a * 5 + i * 1.7 + t * 6) * 0.085;
        const px = Math.cos(a) * r * wob;
        const py = Math.sin(a) * r * wob;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      // Bright lime inner splatter droplets
      ctx.fillStyle = '#D9F99D';
      ctx.globalAlpha = baseAlpha * 0.85;
      for (let d = 0; d < 6; d += 1) {
        const a = (d / 6) * Math.PI * 2 + i * 0.9 + t * 0.5;
        const dr = r * (0.92 + (d % 2) * 0.14);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * dr, Math.sin(a) * dr, Math.max(1.2, 2.8 * (1 - t * 0.6)), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (ring.shape === 'flak') {
      // Flak Airburst: charcoal flak-soot cloud halo + antique-gold ring + 8 radial shrapnel burst needles
      ctx.globalAlpha = baseAlpha * 0.42;
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 6.2 * (1 - t * 0.35);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.85;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.4 * (1 - t * 0.45);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.92;
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 1.6 * (1 - t * 0.5);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * Math.PI * 2 + i * 0.4;
        const inner = r * (0.68 + t * 0.14);
        const outer = r * (1.06 + (k % 2) * 0.12);
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
      }
      ctx.stroke();
    } else if (ring.shape === 'napalm') {
      // Napalm Ignition: undulating 16-point liquid-fire crest wave + molten gold inner ripple
      const pts = 16;
      ctx.globalAlpha = baseAlpha * 0.84;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 3.2 * (1 - t * 0.4);
      ctx.beginPath();
      for (let k = 0; k <= pts; k += 1) {
        const a = (k / pts) * Math.PI * 2;
        const wob = 1 + Math.sin(a * 6 + i * 1.4 + t * 5) * 0.075;
        const px = Math.cos(a) * r * wob;
        const py = Math.sin(a) * r * wob;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.78;
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.6 * (1 - t * 0.45);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ring.shape === 'mine') {
      // Clockwork Sky-Mine: twin heavy machined-brass shock rings + 6 Hertz-horn detonation spikes
      ctx.globalAlpha = baseAlpha * 0.86;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 3.0 * (1 - t * 0.4);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.74;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#FFFBEB';
      ctx.globalAlpha = baseAlpha * 0.88;
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * Math.PI * 2 + i * 0.35;
        const tipR = r * 1.16;
        const baseR = r * 0.94;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * tipR, Math.sin(a) * tipR);
        ctx.lineTo(Math.cos(a - 0.08) * baseR, Math.sin(a - 0.08) * baseR);
        ctx.lineTo(Math.cos(a + 0.08) * baseR, Math.sin(a + 0.08) * baseR);
        ctx.closePath();
        ctx.fill();
      }
    } else if (ring.shape === 'vortex') {
      // Magneto-Snare deployment: concentric electromagnetic wave + 4 inward-pulling flux chevrons
      ctx.globalAlpha = baseAlpha * 0.82;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.4 * (1 - t * 0.4);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.78;
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const chevR = r * (1.02 - t * 0.25);
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2 + t * 0.8;
        const tipX = Math.cos(a) * (chevR - 9);
        const tipY = Math.sin(a) * (chevR - 9);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.14) * chevR, Math.sin(a - 0.14) * chevR);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(Math.cos(a + 0.14) * chevR, Math.sin(a + 0.14) * chevR);
        ctx.stroke();
      }
    } else if (ring.shape === 'magma') {
      // Magma Mortar: jagged 12-vertex volcanic caldera fissure ring
      const pts = 12;
      ctx.globalAlpha = baseAlpha * 0.55;
      ctx.strokeStyle = '#291512';
      ctx.lineWidth = 5.4 * (1 - t * 0.35);
      ctx.beginPath();
      for (let k = 0; k <= pts; k += 1) {
        const a = (k / pts) * Math.PI * 2 + i * 0.3;
        const jag = k % 2 === 0 ? 1.07 : 0.91;
        const px = Math.cos(a) * r * jag;
        const py = Math.sin(a) * r * jag;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.9;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.6 * (1 - t * 0.4);
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.86;
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ring.shape === 'siren') {
      // Dive-Siren Impact: double anvil-impact concussion ring + 4 brass optical sightline ticks
      ctx.globalAlpha = baseAlpha * 0.88;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 3.4 * (1 - t * 0.42);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = baseAlpha * 0.9;
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 1.8 * (1 - t * 0.45);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.8 * (1 - t * 0.5);
      ctx.beginPath();
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * (r * 0.55), Math.sin(a) * (r * 0.55));
        ctx.lineTo(Math.cos(a) * (r * 1.18), Math.sin(a) * (r * 1.18));
      }
      ctx.stroke();
    } else {
      ctx.globalAlpha = baseAlpha * 0.72;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.2 * (1 - t * 0.45);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (world.projectileOutlines) {
      ctx.globalAlpha = baseAlpha * 0.58;
      ctx.strokeStyle = ring.isFriendly ? '#4ADE80' : '#F87171';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function renderArcBolts(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
  const opacity = world.playerProjectileOpacity;

  // Render active Cable-Cutter Bolas Twin-Target Tethers (taut steel-cyan cable between linked foes)
  for (let i = 0; i < MAX_BOLA_TETHERS; i += 1) {
    const t = world.bolaTethers[i];
    if (!t.active) continue;
    let enemyA: (typeof world.enemies)[number] | undefined;
    let enemyB: (typeof world.enemies)[number] | undefined;
    for (let ei = 0; ei < world.enemies.length; ei += 1) {
      const u = world.enemies[ei];
      if (u.id === t.enemyAId) enemyA = u;
      else if (u.id === t.enemyBId) enemyB = u;
    }
    if (!enemyA || !enemyB || enemyA.hp <= 0 || enemyB.hp <= 0) continue;
    const fade = Math.min(1, t.timer / 0.35);
    const alpha = Math.max(0.2, opacity * 0.85) * fade;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(125, 211, 252, ${(alpha * 0.42).toFixed(3)})`;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(enemyA.x, enemyA.y);
    ctx.lineTo(enemyB.x, enemyB.y);
    ctx.stroke();

    ctx.strokeStyle = `rgba(226, 232, 240, ${(alpha * 0.92).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.lineDashOffset = -world.totalTime * 42;
    ctx.beginPath();
    ctx.moveTo(enemyA.x, enemyA.y);
    ctx.lineTo(enemyB.x, enemyB.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Brass collar anchor rings on each bound target
    ctx.strokeStyle = `rgba(245, 176, 65, ${(alpha * 0.85).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(enemyA.x, enemyA.y, Math.max(12, enemyA.radius * 0.72), 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(enemyB.x, enemyB.y, Math.max(12, enemyB.radius * 0.72), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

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

    // Crisp mid electric lightning channel + twin side forks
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

    // Opposite secondary micro-spur
    if (ptsX.length >= 4) {
      const sIdx = Math.max(1, midIdx - 1);
      const spLen = branchLen * 0.62;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(ptsX[sIdx], ptsY[sIdx]);
      ctx.lineTo(
        ptsX[sIdx] + (dx / dist) * (spLen * 0.45) - nx * branchSign * (spLen * 0.65),
        ptsY[sIdx] + (dy / dist) * (spLen * 0.45) - ny * branchSign * (spLen * 0.65)
      );
      ctx.stroke();
    }

    // Razor white-hot lightning core
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#F0F9FF';
    ctx.lineWidth = 1.25;
    traceMain();
    ctx.stroke();

    // Bright 4-point electric discharge star burst at destination target
    const starR = (7.2 + lifeFrac * 3.5) * lifeFrac;
    ctx.fillStyle = '#F0F9FF';
    ctx.beginPath();
    ctx.moveTo(bolt.x2, bolt.y2 - starR);
    ctx.lineTo(bolt.x2 + starR * 0.24, bolt.y2 - starR * 0.24);
    ctx.lineTo(bolt.x2 + starR, bolt.y2);
    ctx.lineTo(bolt.x2 + starR * 0.24, bolt.y2 + starR * 0.24);
    ctx.lineTo(bolt.x2, bolt.y2 + starR);
    ctx.lineTo(bolt.x2 - starR * 0.24, bolt.y2 + starR * 0.24);
    ctx.lineTo(bolt.x2 - starR, bolt.y2);
    ctx.lineTo(bolt.x2 - starR * 0.24, bolt.y2 - starR * 0.24);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

export function renderPlayerBeams(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  const opacity = world.playerProjectileOpacity;
  // Carbon-Arc stacks 3 luminous passes (bloom + beam + white-hot core) and often
  // overlaps across rapid/multishot casts, so apply a steeper perceptual curve
  // below 100% so lowering Bullet Opacity truly tames beam glare while keeping 100% identical.
  const beamOpacity = opacity >= 0.99 ? 1 : Math.pow(opacity, 2.05);
  const bloomOpacityMult = 0.38 * opacity;
  const bloomWidthMult = 1.35 + 0.75 * opacity;
  const coreOpacityMult = 0.65 + 0.35 * opacity;

  for (let i = 0; i < MAX_PLAYER_BEAMS; i += 1) {
    const beam = world.playerBeams[i];
    if (!beam.active || beam.ptCount < 2) continue;

    const lifeFrac = Math.max(0, 1 - beam.age / Math.max(0.01, beam.maxAge));
    const alpha = lifeFrac * beamOpacity;
    const width = beam.width * (0.45 + 0.55 * lifeFrac);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const traceBeam = () => {
      ctx.beginPath();
      ctx.moveTo(beam.ptsX[0], beam.ptsY[0]);
      for (let p = 1; p < beam.ptCount; p += 1) {
        ctx.lineTo(beam.ptsX[p], beam.ptsY[p]);
      }
    };

    if (world.projectileOutlines) {
      ctx.globalAlpha = alpha * 0.54;
      ctx.strokeStyle = '#4ADE80';
      ctx.lineWidth = width + 4.5;
      traceBeam();
      ctx.stroke();
    }

    // Outer warm searchlight carbon-arc bloom (fades rapidly as opacity drops)
    ctx.globalAlpha = alpha * bloomOpacityMult;
    ctx.strokeStyle = beam.overcharged ? '#34D399' : '#F59E0B';
    ctx.lineWidth = width * bloomWidthMult;
    traceBeam();
    ctx.stroke();

    // Primary incandescent brass-gold searchlight beam
    ctx.globalAlpha = alpha * 0.92;
    ctx.strokeStyle = beam.overcharged ? '#6EE7B7' : '#FDE047';
    ctx.lineWidth = width;
    traceBeam();
    ctx.stroke();

    // Razor white-hot carbon-arc filament core
    ctx.globalAlpha = alpha * coreOpacityMult;
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = Math.max(1.5, width * 0.36);
    traceBeam();
    ctx.stroke();

    // Traveling ionized optical glint pulses along the first shaft segment
    if (opacity > 0.25) {
      const segDx = beam.ptsX[1] - beam.ptsX[0];
      const segDy = beam.ptsY[1] - beam.ptsY[0];
      const segLen = Math.hypot(segDx, segDy);
      if (segLen > 36) {
        const pulseT = (world.totalTime * 6.5 + i * 0.37) % 1;
        const gx = beam.ptsX[0] + segDx * pulseT;
        const gy = beam.ptsY[0] + segDy * pulseT;
        ctx.globalAlpha = alpha * coreOpacityMult * 0.85;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(gx, gy, Math.max(1.8, width * 0.42), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Anamorphic 4-point optical diffraction cross-stars & Fresnel brass lens rings at origin & bounce vertices
    ctx.globalAlpha = alpha * (0.74 + 0.26 * opacity);
    const flareScale = 0.6 + 0.4 * opacity;
    for (let p = 0; p < beam.ptCount; p += 1) {
      const vx = beam.ptsX[p];
      const vy = beam.ptsY[p];
      const isOrigin = p === 0;
      const starR = ((isOrigin ? width * 1.15 : width * 1.55) + 4.0) * lifeFrac * flareScale;

      // Subtle brass Fresnel lens ring at origin & wall-reflection bank points
      ctx.strokeStyle = beam.overcharged ? '#6EE7B7' : '#F5B041';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(vx, vy, starR * 0.56, 0, Math.PI * 2);
      ctx.stroke();

      // 4-point optical cross-star flare (slightly elongated horizontally like an anamorphic searchlight)
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.moveTo(vx + starR * 1.25, vy);
      ctx.lineTo(vx + starR * 0.22, vy - starR * 0.18);
      ctx.lineTo(vx, vy - starR * 0.92);
      ctx.lineTo(vx - starR * 0.22, vy - starR * 0.18);
      ctx.lineTo(vx - starR * 1.25, vy);
      ctx.lineTo(vx - starR * 0.22, vy + starR * 0.18);
      ctx.lineTo(vx, vy + starR * 0.92);
      ctx.lineTo(vx + starR * 0.22, vy + starR * 0.18);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }
}

export function renderSirenDrops(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState
): void {
  const opacity = world.playerProjectileOpacity;
  for (let i = 0; i < MAX_SIREN_DROPS; i += 1) {
    const s = world.sirenDrops[i];
    if (!s.active) continue;

    const progress = Math.max(0, Math.min(1, s.age / Math.max(0.05, s.delay)));
    const r = s.radius;
    const baseAlpha = Math.max(0.28, opacity * 0.68);

    ctx.save();
    ctx.translate(s.targetX, s.targetY);

    // Subtle under-layer brass targeting wash (strictly translucent so enemy bullets pop above)
    const wash = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    wash.addColorStop(
      0,
      s.overcharged
        ? `rgba(52, 211, 153, ${(0.2 * progress * opacity).toFixed(2)})`
        : `rgba(245, 158, 11, ${(0.22 * progress * opacity).toFixed(2)})`
    );
    wash.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // 1930s Brass Optical Bombsight outer vernier ring + 8 rotating degree ticks
    const sightRot = world.totalTime * 1.15;
    ctx.strokeStyle = s.overcharged
      ? `rgba(110, 231, 183, ${baseAlpha.toFixed(2)})`
      : `rgba(245, 176, 65, ${baseAlpha.toFixed(2)})`;
    ctx.lineWidth = 1.45;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, r, sightRot, sightRot + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    for (let t = 0; t < 8; t += 1) {
      const a = sightRot + (t / 8) * Math.PI * 2;
      const major = t % 2 === 0;
      ctx.moveTo(Math.cos(a) * (r - (major ? 6 : 3)), Math.sin(a) * (r - (major ? 6 : 3)));
      ctx.lineTo(Math.cos(a) * (r + (major ? 2.5 : 1)), Math.sin(a) * (r + (major ? 2.5 : 1)));
    }
    ctx.stroke();

    // Contracting timing ring + 4 snapping brass rangefinder brackets
    const lockR = Math.max(5.5, r * (1 - progress * 0.86));
    ctx.strokeStyle = `rgba(254, 240, 138, ${(baseAlpha * (0.68 + progress * 0.32)).toFixed(2)})`;
    ctx.lineWidth = 1.7 + progress * 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, lockR, 0, Math.PI * 2);
    ctx.stroke();

    // 4 inward-contracting optical bombsight corner brackets
    const brDist = Math.max(8, r * (0.76 - progress * 0.56));
    const brArm = Math.max(5, r * 0.14);
    ctx.strokeStyle = s.overcharged
      ? `rgba(167, 243, 208, ${(baseAlpha * 0.95).toFixed(2)})`
      : `rgba(253, 224, 71, ${(baseAlpha * 0.95).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    for (let c = 0; c < 4; c += 1) {
      const sx = c === 0 || c === 3 ? 1 : -1;
      const sy = c < 2 ? -1 : 1;
      const bx = sx * brDist;
      const by = sy * brDist;
      ctx.beginPath();
      ctx.moveTo(bx - sx * brArm, by);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx, by - sy * brArm);
      ctx.stroke();
    }

    // Center bullseye crosshair
    ctx.strokeStyle = `rgba(255, 251, 235, ${(baseAlpha * 0.8).toFixed(2)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(5, 0);
    ctx.moveTo(0, -5);
    ctx.lineTo(0, 5);
    ctx.stroke();

    // Falling whistling Dive-Siren brass artillery bomb descending from high altitude!
    const fallHeight = (1 - progress) * 265;
    const bombY = -fallHeight;
    const streakLen = 32 + progress * 28;
    const perspScale = 0.8 + progress * 0.28;
    ctx.globalAlpha = Math.max(0.46, opacity);

    // Dual slipstream contrail + faint outer shock cone
    ctx.strokeStyle = s.overcharged ? 'rgba(110, 231, 183, 0.42)' : 'rgba(253, 224, 71, 0.44)';
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, bombY - streakLen);
    ctx.lineTo(0, bombY - 4);
    ctx.stroke();

    ctx.strokeStyle = s.overcharged ? '#6EE7B7' : '#FEF08A';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0, bombY - streakLen * 0.85);
    ctx.lineTo(0, bombY - 3);
    ctx.stroke();

    // 3 staggered concentric expanding Doppler acoustic whistle rings trailing off the Jericho-horn fins!
    for (let w = 0; w < 3; w += 1) {
      const ringPulse = (world.totalTime * 9.5 + s.targetX * 0.05 + w * 0.333) % 1;
      ctx.strokeStyle = s.overcharged
        ? `rgba(167, 243, 208, ${(0.62 * (1 - ringPulse)).toFixed(2)})`
        : `rgba(254, 243, 199, ${(0.64 * (1 - ringPulse)).toFixed(2)})`;
      ctx.lineWidth = 1.35 * (1 - ringPulse * 0.45);
      ctx.beginPath();
      ctx.ellipse(
        0,
        bombY - 4 - ringPulse * 24,
        (5.2 + ringPulse * 9.5) * perspScale,
        (2.1 + ringPulse * 2.2) * perspScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }

    // Dark-inked riveted brass & crimson Dive-Siren bomb casing with perspective scale
    ctx.save();
    ctx.translate(0, bombY);
    ctx.scale(perspScale, perspScale);

    // Cruciform brass tail stabilizers with dark-ink outline
    ctx.fillStyle = '#B45309';
    ctx.strokeStyle = '#16121A';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-6.8, -13);
    ctx.lineTo(6.8, -13);
    ctx.lineTo(4.4, -4.5);
    ctx.lineTo(-4.4, -4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(-5.8, -11.5);
    ctx.lineTo(5.8, -11.5);
    ctx.stroke();

    // Tapered machined-brass & gunmetal bomb casing with dark-ink silhouette
    ctx.fillStyle = '#3F2E1E';
    ctx.strokeStyle = '#16121A';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 9.5);
    ctx.quadraticCurveTo(5.2, 4.0, 4.5, -5.8);
    ctx.lineTo(-4.5, -5.8);
    ctx.quadraticCurveTo(-5.2, 4.0, 0, 9.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Specular brass cheek highlight
    ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
    ctx.beginPath();
    ctx.ellipse(-1.6, 0.5, 1.3, 5.2, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Crimson/emerald painted warhead stripe + glowing acoustic Jericho fuse tip
    ctx.fillStyle = s.overcharged ? '#34D399' : '#DC2626';
    ctx.fillRect(-3.8, -1.6, 7.6, 3.4);
    ctx.fillStyle = '#F5C563';
    ctx.fillRect(-3.8, -2.5, 7.6, 0.9);
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(0, 6.2, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (world.projectileOutlines) {
      ctx.strokeStyle = `rgba(74, 222, 128, ${(0.56 * Math.max(0.45, opacity)).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

export function renderParticles(ctx: CanvasRenderingContext2D, world: EngineWorldState): void {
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
    } else if (pt.shape === 'ice_crystal') {
      // Faceted spinning cyan-white ice crystal diamond with bright specular bevel
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle);
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = '#ECFEFF';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(r * 1.55, 0);
      ctx.lineTo(0, r * 0.8);
      ctx.lineTo(-r * 1.35, 0);
      ctx.lineTo(0, -r * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.beginPath();
      ctx.moveTo(r * 1.4, 0);
      ctx.lineTo(0, -r * 0.65);
      ctx.lineTo(-r * 0.4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (pt.shape === 'acid_bubble') {
      // Translucent chartreuse caustic bubble with bright lime rim & white specular glint
      const br = pt.size * (0.62 + (1 - alpha) * 0.65);
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.translate(pt.x, pt.y);
      ctx.fillStyle = 'rgba(132, 204, 22, 0.38)';
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(0, 0, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ECFCCB';
      ctx.beginPath();
      ctx.arc(-br * 0.32, -br * 0.32, Math.max(0.7, br * 0.26), 0, Math.PI * 2);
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

export function renderFloatingTexts(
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
