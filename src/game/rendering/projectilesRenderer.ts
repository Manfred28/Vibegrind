import { ENEMY_BULLET_CAP, PLAYER_BULLET_CAP } from '../engineState';
import type { EngineWorldState } from '../engineState';
import type { SpriteAtlas } from '../sprites';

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

export function renderPlayerBullets(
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
      } else if (b.projectileType === 'hoarfrost') {
        // Faceted crystalline ice splinter shard
        ctx.fillStyle = '#E0F2FE';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(7.4, 0);
        ctx.lineTo(0.8, -2.4);
        ctx.lineTo(-5.2, 0);
        ctx.lineTo(0.8, 2.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(6.6, 0);
        ctx.lineTo(1.2, -1.2);
        ctx.lineTo(-3.2, 0);
        ctx.closePath();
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
    if (b.projectileType === 'bolas') {
      // Twin rotating brass counterweights linked by a taut steel-cyan cutting wire
      const halfSpan = Math.max(16, b.bolaHalfSpan || 26);
      const bx1 = b.x + Math.cos(b.spinAngle) * halfSpan;
      const by1 = b.y + Math.sin(b.spinAngle) * halfSpan;
      const bx2 = b.x - Math.cos(b.spinAngle) * halfSpan;
      const by2 = b.y - Math.sin(b.spinAngle) * halfSpan;

      ctx.save();
      ctx.lineCap = 'round';
      if (world.projectileOutlines) {
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.56)';
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.moveTo(bx1, by1);
        ctx.lineTo(bx2, by2);
        ctx.stroke();
      }
      // Subtle spin sweep arc
      if (fullDetail) {
        ctx.strokeStyle = isOvercharged
          ? 'rgba(110, 231, 183, 0.28)'
          : 'rgba(125, 211, 252, 0.24)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(b.x, b.y, halfSpan, b.spinAngle - 0.8, b.spinAngle);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(b.x, b.y, halfSpan, b.spinAngle + Math.PI - 0.8, b.spinAngle + Math.PI);
        ctx.stroke();
      }
      // Taut cutting wire
      ctx.strokeStyle = isOvercharged ? '#6EE7B7' : '#7DD3FC';
      ctx.lineWidth = isOvercharged ? 2.6 : 2.1;
      ctx.beginPath();
      ctx.moveTo(bx1, by1);
      ctx.lineTo(bx2, by2);
      ctx.stroke();
      ctx.strokeStyle = '#F0F9FF';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(bx1, by1);
      ctx.lineTo(bx2, by2);
      ctx.stroke();

      // Twin brass counterweight orbs
      for (const [wx, wy] of [
        [bx1, by1],
        [bx2, by2],
      ]) {
        ctx.fillStyle = isOvercharged ? '#34D399' : '#D4A048';
        ctx.beginPath();
        ctx.arc(wx, wy, isOvercharged ? 5.6 : 4.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFBEB';
        ctx.lineWidth = 1.0;
        ctx.stroke();
      }
      ctx.restore();

      if (isOvercharged) {
        ctx.globalAlpha = prevAlpha;
      }
      continue;
    }

    if (b.projectileType === 'chaff') {
      // Wide brass-emerald propwash crescent arc (grows brighter as enemy shots are swept!)
      const r = Math.max(18, b.radius);
      const boost = Math.min(1, (b.chaffClearedCount ?? 0) * 0.25);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);

      if (world.projectileOutlines) {
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.62)';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.arc(-r * 0.28, 0, r * 0.92, -0.92, 0.92);
        ctx.stroke();
      }

      // Outer aerodynamic slipstream wave
      ctx.strokeStyle = isOvercharged
        ? `rgba(110, 231, 183, ${(0.72 + boost * 0.24).toFixed(2)})`
        : `rgba(167, 243, 208, ${(0.64 + boost * 0.3).toFixed(2)})`;
      ctx.lineWidth = 4.6 + boost * 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-r * 0.28, 0, r * 0.92, -0.92, 0.92);
      ctx.stroke();

      // Inner antique-brass chaff foil shimmer
      ctx.strokeStyle = boost > 0.2 ? '#FEF08A' : '#D4A048';
      ctx.lineWidth = 2.0 + boost * 1.1;
      ctx.beginPath();
      ctx.arc(-r * 0.28, 0, r * 0.84, -0.78, 0.78);
      ctx.stroke();

      // Trailing wind shimmer lines
      if (fullDetail) {
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
        ctx.lineWidth = 1.2;
        for (const offY of [-r * 0.42, 0, r * 0.42]) {
          ctx.beginPath();
          ctx.moveTo(-4, offY);
          ctx.lineTo(-16 - boost * 8, offY);
          ctx.stroke();
        }
      }
      ctx.restore();

      if (isOvercharged) {
        ctx.globalAlpha = prevAlpha;
      }
      continue;
    }

    // Caustic Bellows: multi-layered billowing corrosive vapor cloud expanding with b.radius
    if (b.projectileType === 'caustic_bellows') {
      const r = Math.max(12, b.radius);
      const lifeFrac = Math.min(1, b.age / Math.max(0.2, b.lifetime));
      const env = Math.min(1, b.age / 0.12) * Math.min(1, Math.max(0.15, (1 - lifeFrac) * 2.4));
      const swirl = world.totalTime * 2.8 + b.vfxSeed;
      ctx.save();
      ctx.translate(b.x, b.y);

      // Translucent outer caustic mist wash (never obscures bright enemy shots above)
      const cloudGrad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
      if (isOvercharged) {
        cloudGrad.addColorStop(0, `rgba(110, 231, 183, ${(0.42 * env).toFixed(2)})`);
        cloudGrad.addColorStop(0.55, `rgba(132, 204, 22, ${(0.28 * env).toFixed(2)})`);
        cloudGrad.addColorStop(1, 'rgba(20, 83, 45, 0)');
      } else {
        cloudGrad.addColorStop(0, `rgba(190, 242, 100, ${(0.44 * env).toFixed(2)})`);
        cloudGrad.addColorStop(0.56, `rgba(101, 163, 13, ${(0.26 * env).toFixed(2)})`);
        cloudGrad.addColorStop(1, 'rgba(20, 83, 45, 0)');
      }
      ctx.fillStyle = cloudGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Layered billowing acid vapor lobes + internal effervescent bubbles + pressurized vent shimmer
      if (fullDetail) {
        for (let k = 0; k < 4; k += 1) {
          const a = swirl + k * (Math.PI * 0.5);
          const ox = Math.cos(a) * r * 0.34;
          const oy = Math.sin(a) * r * 0.34;
          const lr = r * (0.48 + 0.08 * Math.sin(swirl * 1.7 + k));
          const lobeGrad = ctx.createRadialGradient(ox, oy, lr * 0.08, ox, oy, lr);
          if (k % 2 === 0) {
            lobeGrad.addColorStop(0, `rgba(217, 249, 157, ${(0.3 * env).toFixed(2)})`);
            lobeGrad.addColorStop(0.55, `rgba(163, 230, 53, ${(0.18 * env).toFixed(2)})`);
            lobeGrad.addColorStop(1, 'rgba(74, 222, 128, 0)');
          } else {
            lobeGrad.addColorStop(0, `rgba(163, 230, 53, ${(0.26 * env).toFixed(2)})`);
            lobeGrad.addColorStop(0.55, `rgba(74, 222, 128, ${(0.14 * env).toFixed(2)})`);
            lobeGrad.addColorStop(1, 'rgba(20, 83, 45, 0)');
          }
          ctx.fillStyle = lobeGrad;
          ctx.beginPath();
          ctx.arc(ox, oy, lr, 0, Math.PI * 2);
          ctx.fill();
        }
        // Rising internal acid bubbles inside the expanding plume
        for (let bi = 0; bi < 4; bi += 1) {
          const bCycle = (world.totalTime * 1.7 + b.vfxSeed * 0.31 + bi * 0.25) % 1;
          const ba = b.vfxSeed + bi * 1.57 + bCycle * 1.2;
          const bDist = r * (0.2 + bCycle * 0.58);
          const bx = Math.cos(ba) * bDist;
          const by = Math.sin(ba) * bDist - bCycle * 6;
          const br = (2.0 + (bi % 2) * 1.0) * (0.75 + (1 - bCycle) * 0.35);
          const bAlpha = (1 - bCycle * 0.85) * 0.72 * env;
          ctx.strokeStyle = `rgba(236, 252, 203, ${bAlpha.toFixed(2)})`;
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.stroke();
        }
        // Subtle dashed caustic boundary shimmer
        ctx.strokeStyle = `rgba(190, 242, 100, ${(0.42 * env).toFixed(2)})`;
        ctx.lineWidth = 1.3;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.94, swirl * 0.4, swirl * 0.4 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (world.projectileOutlines) {
        ctx.strokeStyle = `rgba(74, 222, 128, ${(0.62 * env).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Central pressurized brass vapor-nozzle stamp + twin vent jets
      ctx.globalAlpha *= Math.max(0.45, 1 - lifeFrac * 0.55);
      ctx.rotate(swirl * 0.8);
      if (fullDetail) {
        const jetFlicker = 0.75 + 0.25 * Math.sin(world.totalTime * 34 + b.vfxSeed);
        ctx.strokeStyle = `rgba(217, 249, 157, ${(0.55 * env * jetFlicker).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-half * 0.5, 0);
        ctx.lineTo(-half * 0.5 - 7 * jetFlicker, 0);
        ctx.moveTo(half * 0.5, 0);
        ctx.lineTo(half * 0.5 + 7 * jetFlicker, 0);
        ctx.stroke();
      }
      ctx.drawImage(stamp, -half, -half);
      ctx.restore();

      if (isOvercharged) {
        ctx.globalAlpha = prevAlpha;
      }
      continue;
    }

    // Delayed Afterburner pre-ignition hover glow & post-ignition blazing thruster plume
    if (b.afterburnerDelay > 0 && fullDetail) {
      const cos = Math.cos(b.angle);
      const sin = Math.sin(b.angle);
      if (!b.afterburnerIgnited) {
        const pulse = 0.55 + 0.45 * Math.sin(world.totalTime * 26 + i);
        ctx.save();
        ctx.strokeStyle = `rgba(251, 146, 60, ${(0.55 * pulse).toFixed(2)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius + 4 + pulse * 2.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.78)';
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x - cos * 4, b.y - sin * 4);
        ctx.lineTo(b.x - cos * 30, b.y - sin * 30);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(b.x - cos * 4, b.y - sin * 4);
        ctx.lineTo(b.x - cos * 19, b.y - sin * 19);
        ctx.stroke();
        ctx.restore();
      }
    }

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
      } else if (b.projectileType === 'hoarfrost') {
        // Crisp glacial cyan-white prismatic refraction contrail with frost-chevron glints
        const nx = -sin;
        const ny = cos;
        ctx.strokeStyle = isOvercharged
          ? 'rgba(110, 231, 183, 0.56)'
          : 'rgba(103, 232, 249, 0.64)';
        ctx.lineWidth = 3.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x - cos * 5, b.y - sin * 5);
        ctx.lineTo(b.x - cos * 30, b.y - sin * 30);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(240, 249, 255, 0.9)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(b.x - cos * 3, b.y - sin * 3);
        ctx.lineTo(b.x - cos * 20, b.y - sin * 20);
        // Two swept crystalline chevron refractions along the wake
        ctx.moveTo(b.x - cos * 11 + nx * 4.2, b.y - sin * 11 + ny * 4.2);
        ctx.lineTo(b.x - cos * 7, b.y - sin * 7);
        ctx.lineTo(b.x - cos * 11 - nx * 4.2, b.y - sin * 11 - ny * 4.2);
        ctx.moveTo(b.x - cos * 20 + nx * 3.0, b.y - sin * 20 + ny * 3.0);
        ctx.lineTo(b.x - cos * 16, b.y - sin * 16);
        ctx.lineTo(b.x - cos * 20 - nx * 3.0, b.y - sin * 20 - ny * 3.0);
        ctx.stroke();
      } else if (b.projectileType === 'glacial_pincer') {
        // True parametric curved frost-ribbon sweep tracing the sine-arc trajectory + convergence clap glint!
        const travelT = Math.min(1, b.age / Math.max(0.18, b.pincerTravelTime || 0.48));
        const fwdX = Math.cos(b.pincerPairAngle);
        const fwdY = Math.sin(b.pincerPairAngle);
        const pX = -fwdY;
        const pY = fwdX;
        const tStart = Math.max(0, travelT - 0.24);
        const segs = 4;

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = isOvercharged
          ? 'rgba(110, 231, 183, 0.56)'
          : 'rgba(103, 232, 249, 0.66)';
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        for (let s = 0; s <= segs; s += 1) {
          const tt = tStart + ((travelT - tStart) * s) / segs;
          const fDist = tt * b.pincerTargetDist;
          const lOff = b.pincerSide * Math.sin(Math.PI * tt) * b.pincerArcSpanPx;
          const px = b.originX + fwdX * fDist + pX * lOff;
          const py = b.originY + fwdY * fDist + pY * lOff;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.strokeStyle = 'rgba(236, 254, 255, 0.9)';
        ctx.lineWidth = 1.65;
        ctx.beginPath();
        const tInnerStart = Math.max(0, travelT - 0.16);
        for (let s = 0; s <= 3; s += 1) {
          const tt = tInnerStart + ((travelT - tInnerStart) * s) / 3;
          const fDist = tt * b.pincerTargetDist;
          const lOff = b.pincerSide * Math.sin(Math.PI * tt) * b.pincerArcSpanPx;
          const px = b.originX + fwdX * fDist + pX * lOff;
          const py = b.originY + fwdY * fDist + pY * lOff;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Converging focal-point diamond clap telegraph (drawn once per pair by the +1 blade)
        if (b.pincerSide === 1 && !b.pincerClapDone && travelT >= 0.3 && b.pincerTargetDist > 40) {
          const focusX = b.originX + fwdX * b.pincerTargetDist;
          const focusY = b.originY + fwdY * b.pincerTargetDist;
          const lockT = (travelT - 0.3) / 0.7;
          const glintR = Math.max(3.5, 13 * (1 - lockT * 0.68));
          const glintAlpha = 0.28 + lockT * 0.62;
          ctx.strokeStyle = `rgba(224, 242, 254, ${glintAlpha.toFixed(2)})`;
          ctx.lineWidth = 1.25 + lockT * 0.6;
          ctx.beginPath();
          ctx.moveTo(focusX, focusY - glintR);
          ctx.lineTo(focusX + glintR * 0.65, focusY);
          ctx.lineTo(focusX, focusY + glintR);
          ctx.lineTo(focusX - glintR * 0.65, focusY);
          ctx.closePath();
          ctx.stroke();
        }
      } else if (b.projectileType === 'vitriol') {
        // Luminous neon-chartreuse acid drip wake with trailing sizzling droplet beads
        const nx = -sin;
        const ny = cos;
        ctx.strokeStyle = isOvercharged
          ? 'rgba(52, 211, 153, 0.56)'
          : 'rgba(163, 230, 53, 0.66)';
        ctx.lineWidth = 3.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x - cos * 6, b.y - sin * 6);
        ctx.lineTo(b.x - cos * 24, b.y - sin * 24);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(236, 252, 203, 0.78)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(b.x - cos * 5, b.y - sin * 5);
        ctx.lineTo(b.x - cos * 15, b.y - sin * 15);
        ctx.stroke();
        // 3 trailing oscillating acid droplet beads
        ctx.fillStyle = isOvercharged ? 'rgba(110, 231, 183, 0.84)' : 'rgba(190, 242, 100, 0.88)';
        for (let d = 1; d <= 3; d += 1) {
          const dist = 8 + d * 6.5;
          const sway = Math.sin(world.totalTime * 22 + b.vfxSeed + d * 1.9) * (1.4 + d * 0.5);
          const dx = b.x - cos * dist + nx * sway;
          const dy = b.y - sin * dist + ny * sway;
          const dr = Math.max(1.1, 2.5 - d * 0.42);
          ctx.beginPath();
          ctx.arc(dx, dy, dr, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (b.projectileType === 'blight_wasp') {
        // Buzzing zig-zag acid-lime hornet slipstream
        const nx = -sin;
        const ny = cos;
        const zig = Math.sin(world.totalTime * 48 + b.vfxSeed) * 2.8;
        ctx.strokeStyle = 'rgba(163, 230, 53, 0.54)';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.x - cos * 5, b.y - sin * 5);
        ctx.quadraticCurveTo(
          b.x - cos * 11 + nx * zig,
          b.y - sin * 11 + ny * zig,
          b.x - cos * 17 - nx * zig * 0.6,
          b.y - sin * 17 - ny * zig * 0.6
        );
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
    } else if (b.projectileType === 'cryo_spire') {
      // Hovering Cryo-Spire pylon: radial frost wash, 6 crystalline beacon spokes, pulse charge ring & prism halo
      if (b.spireAnchored || b.age >= 0.24) {
        const sr = Math.max(72, b.spireRadius || 112);
        const chargeFrac = Math.min(1, b.spirePulseTimer / Math.max(0.1, b.spirePulseInterval || 0.85));
        const rot = world.totalTime * 0.35 + b.vfxSeed;
        ctx.save();
        // Subtle radial frost field wash inside the hex zone
        if (fullDetail) {
          const frostWash = ctx.createRadialGradient(0, 0, 8, 0, 0, sr);
          frostWash.addColorStop(
            0,
            isOvercharged
              ? `rgba(110, 231, 183, ${(0.12 + chargeFrac * 0.1).toFixed(2)})`
              : `rgba(125, 211, 252, ${(0.12 + chargeFrac * 0.1).toFixed(2)})`
          );
          frostWash.addColorStop(0.7, 'rgba(56, 189, 248, 0.04)');
          frostWash.addColorStop(1, 'rgba(14, 165, 233, 0)');
          ctx.fillStyle = frostWash;
          ctx.beginPath();
          ctx.arc(0, 0, sr, 0, Math.PI * 2);
          ctx.fill();
        }
        // Translucent glacial hex perimeter footprint
        ctx.strokeStyle = isOvercharged
          ? 'rgba(110, 231, 183, 0.4)'
          : 'rgba(103, 232, 249, 0.4)';
        ctx.lineWidth = 1.35;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        for (let k = 0; k < 6; k += 1) {
          const a = rot + (k / 6) * Math.PI * 2;
          const hx = Math.cos(a) * sr;
          const hy = Math.sin(a) * sr;
          if (k === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);

        // 6 crystalline frost beacon spokes radiating from pylon core to hex corners
        if (fullDetail) {
          ctx.strokeStyle = `rgba(186, 230, 253, ${(0.14 + chargeFrac * 0.24).toFixed(2)})`;
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          for (let k = 0; k < 6; k += 1) {
            const a = rot + (k / 6) * Math.PI * 2;
            ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
            ctx.lineTo(Math.cos(a) * sr * 0.96, Math.sin(a) * sr * 0.96);
          }
          ctx.stroke();
        }

        // Expanding pulse charge telegraph ring inside pylon field
        if (b.spirePulsesLeft > 0) {
          ctx.strokeStyle = `rgba(224, 242, 254, ${(0.22 + chargeFrac * 0.5).toFixed(2)})`;
          ctx.lineWidth = 1.55 + chargeFrac * 0.55;
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(12, sr * chargeFrac), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.rotate(b.age * 2.4 + b.vfxSeed);
      if (fullDetail) {
        const shimmer = 0.62 + 0.38 * Math.sin(world.totalTime * 11 + b.vfxSeed);
        ctx.strokeStyle = `rgba(224, 242, 254, ${shimmer.toFixed(2)})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, 1.35);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 14, Math.PI, Math.PI + 1.35);
        ctx.stroke();
        // 3 orbiting crystal prism glints around the beacon
        ctx.fillStyle = `rgba(236, 254, 255, ${(0.75 * shimmer).toFixed(2)})`;
        for (let m = 0; m < 3; m += 1) {
          const ma = (m / 3) * Math.PI * 2 + world.totalTime * 1.4;
          const mx = Math.cos(ma) * 14;
          const my = Math.sin(ma) * 14;
          ctx.fillRect(mx - 1.5, my - 1.5, 3, 3);
        }
      }
    } else if (b.projectileType === 'glacial_pincer') {
      ctx.rotate(b.angle);
      if (b.pincerSide < 0) {
        ctx.scale(1, -1);
      }
    } else if (b.projectileType === 'blight_wasp') {
      ctx.rotate(b.angle);
      // Pulsing luminous vitriol abdomen/stinger glow
      const stingerPulse = 0.72 + 0.28 * Math.sin(world.totalTime * 28 + b.vfxSeed);
      ctx.fillStyle = `rgba(190, 242, 100, ${(0.52 * stingerPulse).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(-6.2, 0, 4.4 * stingerPulse, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Dual-pair out-of-phase iridescent gossamer mechanical hornet wings (fore + hind)
      const foreFlap = Math.sin(world.totalTime * 74 + b.vfxSeed);
      const hindFlap = Math.sin(world.totalTime * 74 + b.vfxSeed + 1.85);
      const foreSpread = 6.4 + foreFlap * 4.4;
      const hindSpread = 4.4 + hindFlap * 3.0;
      ctx.fillStyle = 'rgba(217, 249, 157, 0.56)';
      ctx.strokeStyle = 'rgba(163, 230, 53, 0.88)';
      ctx.lineWidth = 0.85;
      for (const sgn of [-1, 1]) {
        // Forewing
        ctx.beginPath();
        ctx.ellipse(
          0.6,
          sgn * (foreSpread * 0.62),
          3.9,
          Math.max(1.8, foreSpread * 0.56),
          sgn * 0.28,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.stroke();
        // Hindwing (slightly swept back and out of phase)
        if (fullDetail) {
          ctx.beginPath();
          ctx.ellipse(
            -3.1,
            sgn * (hindSpread * 0.58),
            2.6,
            Math.max(1.3, hindSpread * 0.48),
            sgn * 0.56,
            0,
            Math.PI * 2
          );
          ctx.fill();
          ctx.stroke();
        }
      }
    } else if (b.projectileType === 'orbital') {
      ctx.rotate(b.age * (b.orbitDetached ? 22 : 13));
      if (fullDetail && !b.orbitDetached) {
        ctx.strokeStyle = isOvercharged
          ? 'rgba(110, 231, 183, 0.56)'
          : 'rgba(253, 224, 71, 0.45)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, 11.2, 0, 1.4);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 11.2, Math.PI, Math.PI + 1.4);
        ctx.stroke();
      }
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

/**
 * Procedural Canvas 2D placeholder asset (DESIGN_BIBLE §4.4 Grade C+) for
 * Baron von Whiskers' signature colossal Imperial Yarn-Cannonball.
 * Visual rim aligns truthfully to the circular collision radius (`b.radius * 0.95`).
 */
function renderGiantYarnBall(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  b: EngineWorldState['enemyBullets'][number],
  index: number
): void {
  const r = b.radius;
  const hitR = r * 0.95;
  const cos = Math.cos(b.angle);
  const sin = Math.sin(b.angle);
  const nx = -sin;
  const ny = cos;
  const spin = world.totalTime * 4.2 + index * 1.1;
  const pulse = 0.94 + Math.sin(world.totalTime * 11 + index) * 0.06;

  ctx.save();

  // 1. Trailing supersonic wind & furnace wake cone behind travel vector
  const wakeLen = r * 1.95;
  const wakeGrad = ctx.createLinearGradient(
    b.x,
    b.y,
    b.x - cos * wakeLen,
    b.y - sin * wakeLen
  );
  wakeGrad.addColorStop(0, 'rgba(234, 88, 12, 0.44)');
  wakeGrad.addColorStop(0.45, 'rgba(251, 146, 60, 0.22)');
  wakeGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = wakeGrad;
  ctx.beginPath();
  ctx.moveTo(b.x + nx * (hitR * 0.88), b.y + ny * (hitR * 0.88));
  ctx.lineTo(b.x - cos * wakeLen, b.y - sin * wakeLen);
  ctx.lineTo(b.x - nx * (hitR * 0.88), b.y - ny * (hitR * 0.88));
  ctx.closePath();
  ctx.fill();

  // Trailing air-shear slipstream arcs
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.34)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const wag = Math.sin(world.totalTime * 18 + side * 2) * 8;
    ctx.beginPath();
    ctx.moveTo(b.x + nx * side * (hitR * 0.82), b.y + ny * side * (hitR * 0.82));
    ctx.quadraticCurveTo(
      b.x - cos * (r * 0.85) + nx * side * (hitR * 0.58 + wag),
      b.y - sin * (r * 0.85) + ny * side * (hitR * 0.58 + wag),
      b.x - cos * (r * 1.55) + nx * side * (hitR * 0.24),
      b.y - sin * (r * 1.55) + ny * side * (hitR * 0.24)
    );
    ctx.stroke();
  }

  // 2. Soft outer danger aura (kept tight so silhouette stays honest!)
  const auraR = hitR * 1.18;
  const aura = ctx.createRadialGradient(b.x, b.y, hitR * 0.72, b.x, b.y, auraR);
  aura.addColorStop(0, 'rgba(244, 63, 94, 0.42)');
  aura.addColorStop(0.65, 'rgba(234, 88, 12, 0.18)');
  aura.addColorStop(1, 'rgba(234, 88, 12, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(b.x, b.y, auraR, 0, Math.PI * 2);
  ctx.fill();

  // 3. Spherical gouache-shaded imperial crimson & burnt-amber yarn body
  ctx.translate(b.x, b.y);
  const bodyGrad = ctx.createRadialGradient(
    -hitR * 0.3,
    -hitR * 0.32,
    hitR * 0.1,
    0,
    0,
    hitR
  );
  bodyGrad.addColorStop(0, '#FDBA74');
  bodyGrad.addColorStop(0.32, '#EA580C');
  bodyGrad.addColorStop(0.72, '#B91C1C');
  bodyGrad.addColorStop(1, '#450A0A');

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(0, 0, hitR, 0, Math.PI * 2);
  ctx.fill();

  // 4. Clipped rotating crisscrossed heavy yarn skeins
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, hitR - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(spin);

  // Dark recess grooves between yarn bundles
  ctx.strokeStyle = 'rgba(45, 10, 16, 0.55)';
  ctx.lineWidth = Math.max(5, hitR * 0.085);
  for (let band = -2; band <= 2; band += 1) {
    const offset = band * (hitR * 0.34);
    ctx.beginPath();
    ctx.ellipse(0, offset, hitR * 1.18, hitR * 0.42, 0.28, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Highlighted golden-crimson wound yarn strands (two criss-crossing passes)
  const strandColors = ['#F97316', '#FBBF24', '#FB7185', '#FEF08A'];
  for (let pass = 0; pass < 2; pass += 1) {
    ctx.save();
    ctx.rotate(pass === 0 ? 0.35 : -0.92);
    for (let s = -3; s <= 3; s += 1) {
      const yOff = s * (hitR * 0.25);
      ctx.strokeStyle = strandColors[Math.abs(s + pass) % strandColors.length];
      ctx.globalAlpha = pass === 0 ? 0.56 : 0.48;
      ctx.lineWidth = Math.max(3.2, hitR * 0.048);
      ctx.beginPath();
      ctx.moveTo(-hitR * 1.1, yOff - hitR * 0.14);
      ctx.quadraticCurveTo(0, yOff + hitR * 0.22, hitR * 1.1, yOff - hitR * 0.14);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Riveted antique-brass Imperial hub band & polar seal in the center
  const capR = hitR * 0.32;
  const brassGrad = ctx.createRadialGradient(-capR * 0.3, -capR * 0.3, 2, 0, 0, capR);
  brassGrad.addColorStop(0, '#FEF08A');
  brassGrad.addColorStop(0.55, '#D4A048');
  brassGrad.addColorStop(1, '#78350F');
  ctx.fillStyle = brassGrad;
  ctx.beginPath();
  ctx.arc(0, 0, capR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1C1418';
  ctx.lineWidth = 3;
  ctx.stroke();

  // 6 brass rivets around the polar hub
  ctx.fillStyle = '#FFFBEB';
  for (let rv = 0; rv < 6; rv += 1) {
    const ra = (rv / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(ra) * capR * 0.72, Math.sin(ra) * capR * 0.72, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hot glowing furnace core pin
  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.arc(0, 0, capR * 0.34 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Warm upper-left gouache specular crescent
  ctx.fillStyle = 'rgba(255, 251, 235, 0.22)';
  ctx.beginPath();
  ctx.ellipse(-hitR * 0.32, -hitR * 0.34, hitR * 0.44, hitR * 0.22, -0.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // 5. Crisp dark ink silhouette rim + incandescent crimson-gold hitbox border (100% truthful!)
  ctx.strokeStyle = '#16121A';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.arc(0, 0, hitR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = world.projectileOutlines
    ? '#FF2A5F'
    : 'rgba(254, 240, 138, 0.88)';
  ctx.lineWidth = world.projectileOutlines ? 5.2 : 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, hitR - 2.5, 0, Math.PI * 2);
  ctx.stroke();
  if (world.projectileOutlines) {
    ctx.strokeStyle = 'rgba(255, 241, 242, 0.94)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, hitR - 6.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function renderEnemyBullets(
  ctx: CanvasRenderingContext2D,
  world: EngineWorldState,
  atlas: SpriteAtlas
): void {
  const enemySet = world.projectileOutlines ? atlas.enemyOutlined : atlas.enemy;
  const fullDetail = world.activeEnemyBulletCount <= 260;

  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = world.enemyBullets[i];
    if (!b.active) continue;

    if (b.style === 'giant_yarn_ball') {
      renderGiantYarnBall(ctx, world, b, i);
      continue;
    }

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
    } else if (fullDetail && b.style === 'bullion_bar') {
      const cos = Math.cos(b.angle);
      const sin = Math.sin(b.angle);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.52)';
      ctx.lineWidth = 3.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x - cos * 6, b.y - sin * 6);
      ctx.lineTo(b.x - cos * 22, b.y - sin * 22);
      ctx.stroke();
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
    } else if (b.style === 'gold_coin') {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(world.totalTime * 10 + i * 0.8);
      ctx.drawImage(stamp, -half, -half);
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

    // Explicit high-contrast danger ring when Bullet Highlight is toggled ON
    if (world.projectileOutlines) {
      const ringR = Math.max(6.2, b.radius + 1.5);
      ctx.strokeStyle = 'rgba(12, 8, 14, 0.92)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FF2A5F';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(b.x, b.y, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
