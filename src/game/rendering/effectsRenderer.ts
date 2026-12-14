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

    // Lens flare sparks at reflection vertices & terminal endpoint
    ctx.globalAlpha = alpha * (0.72 + 0.28 * opacity);
    ctx.fillStyle = '#FFFBEB';
    const flareScale = 0.6 + 0.4 * opacity;
    for (let p = 1; p < beam.ptCount; p += 1) {
      ctx.beginPath();
      ctx.arc(
        beam.ptsX[p],
        beam.ptsY[p],
        (width * 0.65 + 2.2) * lifeFrac * flareScale,
        0,
        Math.PI * 2
      );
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
    const baseAlpha = Math.max(0.26, opacity * 0.65);

    ctx.save();
    ctx.translate(s.targetX, s.targetY);

    // Subtle under-layer brass targeting wash (strictly translucent so enemy bullets pop above)
    const wash = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    wash.addColorStop(
      0,
      s.overcharged
        ? `rgba(52, 211, 153, ${(0.18 * progress * opacity).toFixed(2)})`
        : `rgba(245, 158, 11, ${(0.2 * progress * opacity).toFixed(2)})`
    );
    wash.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Outer dashed artillery footprint ring
    ctx.strokeStyle = s.overcharged
      ? `rgba(110, 231, 183, ${baseAlpha.toFixed(2)})`
      : `rgba(251, 191, 36, ${baseAlpha.toFixed(2)})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, r, world.totalTime * 1.4, world.totalTime * 1.4 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Contracting timing ring that snaps to center at impact
    const lockR = Math.max(5, r * (1 - progress * 0.88));
    ctx.strokeStyle = `rgba(254, 240, 138, ${(baseAlpha * (0.65 + progress * 0.35)).toFixed(2)})`;
    ctx.lineWidth = 1.6 + progress * 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, lockR, 0, Math.PI * 2);
    ctx.stroke();

    // 4-point brass artillery reticle ticks
    ctx.strokeStyle = `rgba(253, 224, 71, ${(baseAlpha * 0.9).toFixed(2)})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * Math.PI * 2;
      ctx.moveTo(Math.cos(a) * (r * 0.25), Math.sin(a) * (r * 0.25));
      ctx.lineTo(Math.cos(a) * (r * 0.52), Math.sin(a) * (r * 0.52));
    }
    ctx.stroke();

    // Falling whistling Dive-Siren brass artillery bomb descending from high altitude!
    const fallHeight = (1 - progress) * 260;
    const bombY = -fallHeight;
    const streakLen = 30 + progress * 24;
    ctx.globalAlpha = Math.max(0.42, opacity);

    // Dual slipstream contrail + faint outer shock cone
    ctx.strokeStyle = s.overcharged ? 'rgba(110, 231, 183, 0.42)' : 'rgba(253, 224, 71, 0.42)';
    ctx.lineWidth = 5.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, bombY - streakLen);
    ctx.lineTo(0, bombY - 4);
    ctx.stroke();

    ctx.strokeStyle = s.overcharged ? '#6EE7B7' : '#FEF08A';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(0, bombY - streakLen * 0.85);
    ctx.lineTo(0, bombY - 3);
    ctx.stroke();

    // Supersonic whistling vapor-cone ring trailing the nose
    const ringPulse = (world.totalTime * 9 + s.targetX * 0.05) % 1;
    ctx.strokeStyle = s.overcharged
      ? `rgba(167, 243, 208, ${(0.55 * (1 - ringPulse)).toFixed(2)})`
      : `rgba(254, 243, 199, ${(0.58 * (1 - ringPulse)).toFixed(2)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, bombY - 5 - ringPulse * 14, 5.5 + ringPulse * 6, 2.2 + ringPulse * 1.4, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Cruciform brass tail stabilizers
    ctx.fillStyle = '#B45309';
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-6.2, bombY - 12);
    ctx.lineTo(6.2, bombY - 12);
    ctx.lineTo(4.0, bombY - 4.5);
    ctx.lineTo(-4.0, bombY - 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tapered machined-brass bomb casing
    ctx.fillStyle = '#3F2E1E';
    ctx.strokeStyle = '#F5C563';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(0, bombY + 8.5);
    ctx.quadraticCurveTo(4.8, bombY + 3.5, 4.2, bombY - 5.5);
    ctx.lineTo(-4.2, bombY - 5.5);
    ctx.quadraticCurveTo(-4.8, bombY + 3.5, 0, bombY + 8.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Painted warhead stripe + glowing acoustic fuse tip
    ctx.fillStyle = s.overcharged ? '#34D399' : '#EA580C';
    ctx.fillRect(-3.6, bombY - 1.5, 7.2, 3.2);
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(0, bombY + 5.8, 1.9, 0, Math.PI * 2);
    ctx.fill();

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
