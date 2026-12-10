import {
  EnemyKind,
  EnemyUnit,
  EngineWorldState,
  spawnBlastRing,
  spawnParticle,
} from './engineState';

/**
 * Pure visual animation & biome VFX layer for Winghound units.
 * Drives 60fps squash-and-stretch kinematics, wingbeats, articulated spider legs,
 * spinning brass propellers, firing recoil kicks, charge-up anticipation, boss
 * phase-damage states, and biome-themed enemy death bursts—with zero impact on
 * collision radii, hitboxes, or simulation balance.
 */

export interface SpriteAnimTransform {
  scaleX: number;
  scaleY: number;
  offsetX: number;
  offsetY: number;
  extraRot: number;
}

export function computeSpawnScale(e: EnemyUnit): number {
  const t = e.spawnAnimTimer ?? 0;
  if (t <= 0) return 1;
  // Snappy ease-out with gentle overshoot (0.72 -> 1.04 -> 1.0)
  const p = 1 - Math.min(1, t / 0.32);
  return 0.74 + 0.26 * (1 - Math.pow(1 - p, 3)) + Math.sin(p * Math.PI) * 0.05;
}

export function computeRecoilKinematics(
  e: EnemyUnit,
  recoilPushPx = 5.5
): { scaleX: number; scaleY: number; kickY: number; flashFrac: number } {
  const rt = e.recoilTimer ?? 0;
  if (rt <= 0) {
    return { scaleX: 1, scaleY: 1, kickY: 0, flashFrac: 0 };
  }
  const f = Math.min(1, rt / 0.19);
  const punch = f * f;
  // Recoil compresses along the facing axis (local +Y = forward down) and widens slightly
  return {
    scaleX: 1 + punch * 0.1,
    scaleY: 1 - punch * 0.11,
    kickY: -punch * recoilPushPx,
    flashFrac: f,
  };
}

export function computeHitJolt(e: EnemyUnit): {
  scaleX: number;
  scaleY: number;
  jitterX: number;
} {
  if (e.hitFlash <= 0) {
    return { scaleX: 1, scaleY: 1, jitterX: 0 };
  }
  const f = Math.min(1, e.hitFlash / 0.1);
  return {
    scaleX: 1 + f * 0.05,
    scaleY: 1 - f * 0.045,
    jitterX: Math.sin(e.stateTimer * 75 + e.id * 3.1) * f * 1.8,
  };
}

/**
 * Draws a crisp 1930s spinning brass aircraft propeller blur disk in local sprite coords.
 */
export function drawSpinningPropBlur(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  halfSpan: number,
  totalTime: number,
  seed: number,
  speed = 46
): void {
  const spin = totalTime * speed + seed;
  const bladeSpan = halfSpan * (0.72 + Math.abs(Math.sin(spin)) * 0.28);
  ctx.save();
  ctx.translate(x, y);

  // Soft translucent prop disc sweep
  ctx.fillStyle = 'rgba(254, 243, 199, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 0, halfSpan, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Primary bright spinning blade blur
  ctx.strokeStyle = 'rgba(254, 243, 199, 0.68)';
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-bladeSpan, 0);
  ctx.lineTo(bladeSpan, 0);
  ctx.stroke();

  // Warm antique-brass spinner hub cap
  ctx.fillStyle = '#D4A048';
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws a snappy directional muzzle flare at a local weapon port when an enemy fires.
 */
export function drawMuzzleFlash(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  flashFrac: number,
  outerHex: string,
  radius = 9
): void {
  if (flashFrac <= 0.15) return;
  const t = (flashFrac - 0.15) / 0.85;
  const r = radius * (0.65 + t * 0.65);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = Math.min(0.92, t * 1.15);

  ctx.fillStyle = outerHex;
  ctx.beginPath();
  ctx.moveTo(0, r * 1.45);
  ctx.lineTo(r * 0.46, r * 0.22);
  ctx.lineTo(r * 0.95, 0);
  ctx.lineTo(r * 0.35, -r * 0.35);
  ctx.lineTo(0, -r * 0.55);
  ctx.lineTo(-r * 0.35, -r * 0.35);
  ctx.lineTo(-r * 0.95, 0);
  ctx.lineTo(-r * 0.46, r * 0.22);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.arc(0, r * 0.15, r * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws articulated skittering chitinous spider-cat legs beneath the sprite body.
 * Local coordinates assume forward = +Y (down) unless `invertedForward` is true.
 */
export function drawSpiderLegs(
  ctx: CanvasRenderingContext2D,
  e: EnemyUnit,
  totalTime: number,
  opts: {
    pairs: number;
    bodyRx: number;
    legLen: number;
    strokeHex: string;
    highlightHex: string;
    speedMult?: number;
    invertedForward?: boolean;
    lungeTuck?: boolean;
    telegraphCrouch?: boolean;
  }
): void {
  const {
    pairs,
    bodyRx,
    legLen,
    strokeHex,
    highlightHex,
    speedMult = 1,
    invertedForward = false,
    lungeTuck = false,
    telegraphCrouch = false,
  } = opts;

  const moveSpd = Math.hypot(e.vx, e.vy);
  const strideFreq = (7.5 + Math.min(18, moveSpd * 0.055)) * speedMult;
  const fwdSign = invertedForward ? -1 : 1;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let side of [-1, 1]) {
    for (let i = 0; i < pairs; i += 1) {
      const frac = pairs > 1 ? i / (pairs - 1) - 0.5 : 0;
      const baseAngle = frac * 1.15;
      const phase =
        totalTime * strideFreq + e.id * 1.7 + i * 1.45 + (side > 0 ? Math.PI : 0);
      const swing = lungeTuck
        ? -0.35 * fwdSign
        : telegraphCrouch
          ? Math.sin(totalTime * 28 + i) * 0.06
          : Math.sin(phase) * 0.28;
      const reach = telegraphCrouch ? 0.84 : lungeTuck ? 1.12 : 1.0;

      const rootX = side * bodyRx * (0.72 - Math.abs(frac) * 0.2);
      const rootY = frac * bodyRx * 1.15 * fwdSign;

      const kneeAngle = baseAngle + swing;
      const kneeX = rootX + side * Math.cos(kneeAngle) * legLen * 0.62 * reach;
      const kneeY = rootY + Math.sin(kneeAngle) * legLen * 0.56 * fwdSign;

      const tipAngle = kneeAngle + 0.34 * fwdSign * (lungeTuck ? -1.4 : 1);
      const tipX = kneeX + side * Math.cos(tipAngle) * legLen * 0.55 * reach;
      const tipY = kneeY + Math.sin(tipAngle) * legLen * 0.62 * fwdSign;

      // Dark inked outer leg silhouette
      ctx.strokeStyle = '#16121A';
      ctx.lineWidth = legLen > 32 ? 6.2 : 4.2;
      ctx.beginPath();
      ctx.moveTo(rootX, rootY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      // Chitin leg fill stroke
      ctx.strokeStyle = strokeHex;
      ctx.lineWidth = legLen > 32 ? 3.8 : 2.3;
      ctx.beginPath();
      ctx.moveTo(rootX, rootY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      // Knee joint crystal / brass highlight pip
      ctx.fillStyle = highlightHex;
      ctx.beginPath();
      ctx.arc(kneeX, kneeY, legLen > 32 ? 2.1 : 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Draws sweeping translucent wingbeat whoosh arcs behind winged fire-drakes,
 * brimstone imps, gargoyles, and Lord Purr-dition so their wings visibly pump!
 */
export function drawWingbeatWhoosh(
  ctx: CanvasRenderingContext2D,
  wingSpan: number,
  wingY: number,
  beatSin: number,
  strokeRgba: string,
  lineWidth = 2.4
): void {
  const lift = beatSin * 9;
  const spread = wingSpan * (0.86 + beatSin * 0.14);
  ctx.save();
  ctx.strokeStyle = strokeRgba;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * (spread * 0.55), wingY - lift * 0.3);
    ctx.quadraticCurveTo(
      side * (spread * 0.92),
      wingY - lift - 6,
      side * spread,
      wingY + 7 - lift * 0.6
    );
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws flickering molten-flame / occult-energy tail or ear wisps in local coords.
 */
export function drawFlickeringWisps(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  width: number,
  totalTime: number,
  seed: number,
  outerRgba: string,
  innerRgba: string
): void {
  const wag = Math.sin(totalTime * 19 + seed) * width * 0.85;
  const pulseLen = length * (0.84 + Math.sin(totalTime * 15 + seed * 1.7) * 0.18);
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = outerRgba;
  ctx.beginPath();
  ctx.moveTo(-width, 0);
  ctx.quadraticCurveTo(wag * 0.5, -pulseLen * 0.55, wag, -pulseLen);
  ctx.quadraticCurveTo(-wag * 0.25, -pulseLen * 0.5, width, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = innerRgba;
  ctx.beginPath();
  ctx.moveTo(-width * 0.48, 0);
  ctx.quadraticCurveTo(wag * 0.35, -pulseLen * 0.35, wag * 0.6, -pulseLen * 0.62);
  ctx.quadraticCurveTo(-wag * 0.15, -pulseLen * 0.32, width * 0.48, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Renders phase-damage overlays (crackle arcs, glowing stress fractures, furnace venting)
 * directly on top of Act 1–4 Boss sprites during Phases 2 & 3, plus phase-shift shockwave ring.
 */
export function drawBossPhaseDamageOverlay(
  ctx: CanvasRenderingContext2D,
  e: EnemyUnit,
  drawW: number,
  drawH: number,
  totalTime: number,
  theme: 'brass' | 'cavern' | 'molten' | 'sanctum' | 'void' | 'celestial'
): void {
  const phaseShift = e.phaseShiftTimer ?? 0;
  if (phaseShift > 0) {
    const p = 1 - Math.min(1, phaseShift / 0.65);
    const ringR = drawW * (0.28 + p * 0.52);
    const ringColor =
      theme === 'cavern'
        ? '#E879F9'
        : theme === 'molten'
          ? '#FDE047'
          : theme === 'sanctum'
            ? '#F87171'
            : theme === 'void'
              ? '#C084FC'
              : theme === 'celestial'
                ? '#FDE047'
                : '#F5B041';
    ctx.save();
    ctx.globalAlpha = Math.max(0, (1 - p) * 0.85);
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 4.2 * (1 - p * 0.6);
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (e.phase < 2) return;

  const angry = e.phase === 3;
  const crackHex =
    theme === 'cavern'
      ? angry
        ? 'rgba(240, 171, 252, 0.82)'
        : 'rgba(192, 132, 252, 0.52)'
      : theme === 'molten'
        ? angry
          ? 'rgba(254, 240, 138, 0.9)'
          : 'rgba(251, 146, 60, 0.62)'
        : theme === 'sanctum'
          ? angry
            ? 'rgba(254, 202, 202, 0.88)'
            : 'rgba(239, 68, 68, 0.62)'
          : theme === 'void'
            ? angry
              ? 'rgba(254, 243, 199, 0.9)'
              : 'rgba(192, 132, 252, 0.68)'
            : theme === 'celestial'
              ? angry
                ? 'rgba(255, 251, 235, 0.95)'
                : 'rgba(253, 224, 71, 0.72)'
              : angry
                ? 'rgba(251, 113, 133, 0.84)'
                : 'rgba(251, 191, 36, 0.56)';

  const flicker = 0.65 + Math.sin(totalTime * (angry ? 20 : 9) + e.id) * 0.35;
  ctx.save();
  ctx.globalAlpha = flicker;
  ctx.strokeStyle = crackHex;
  ctx.lineWidth = angry ? 2.1 : 1.4;
  ctx.lineCap = 'round';

  // Left & right battle-damage fracture seams along hull flanks
  const fx = drawW * 0.24;
  const fy = drawH * 0.06;
  ctx.beginPath();
  ctx.moveTo(-fx, -fy);
  ctx.lineTo(-fx + 9, fy * 0.2);
  ctx.lineTo(-fx - 4, fy + 10);
  if (angry) {
    ctx.lineTo(-fx + 6, fy + 22);
  }
  ctx.moveTo(fx, -fy * 0.7);
  ctx.lineTo(fx - 10, fy * 0.3);
  ctx.lineTo(fx + 3, fy + 12);
  if (angry) {
    ctx.lineTo(fx - 7, fy + 24);
  }
  ctx.stroke();

  // Phase 3 overdrive molten/electric core shimmer
  if (angry) {
    const coreR = 8 + Math.sin(totalTime * 16) * 2.5;
    ctx.fillStyle = crackHex;
    ctx.beginPath();
    ctx.arc(0, drawH * 0.08, coreR, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Emits subtle ambient boss phase-damage smoke & sparks in world space during Phase 2 & 3.
 */
export function emitBossPhaseDamageParticles(
  world: EngineWorldState,
  e: EnemyUnit,
  dt: number
): void {
  if (e.phase < 2) return;
  const rate = e.phase === 3 ? 16 : 8;
  if (Math.random() > dt * rate) return;

  const side = Math.random() < 0.5 ? -1 : 1;
  const px = e.x + side * (28 + Math.random() * 26);
  const py = e.y + (Math.random() - 0.5) * 32;

  if (e.kind === 'boss_zeppelin') {
    const isSpark = Math.random() < (e.phase === 3 ? 0.48 : 0.32);
    spawnParticle(
      world,
      px,
      py,
      side * (16 + Math.random() * 28),
      -26 - Math.random() * 34,
      isSpark ? 2.6 : 7.5 + Math.random() * 5,
      isSpark ? 0.32 : 0.72,
      isSpark ? (e.phase === 3 ? '#FB7185' : '#FDE047') : 'rgba(51, 65, 85, 0.72)',
      isSpark ? 0.91 : 0.96,
      isSpark ? 'spark' : 'smoke',
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 3
    );
  } else if (e.kind === 'boss_arachne') {
    const isWeb = Math.random() < 0.45;
    spawnParticle(
      world,
      px,
      py,
      side * (14 + Math.random() * 32),
      -18 - Math.random() * 28,
      isWeb ? 6.5 : 3.2,
      isWeb ? 0.58 : 0.36,
      isWeb ? '#E9D5FF' : '#E879F9',
      0.93,
      isWeb ? 'web' : 'shard',
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 7
    );
  } else if (e.kind === 'boss_ignis') {
    const isEmber = Math.random() < 0.62;
    spawnParticle(
      world,
      px,
      py,
      side * (24 + Math.random() * 44),
      -34 - Math.random() * 48,
      isEmber ? 3.2 : 8.5,
      isEmber ? 0.38 : 0.68,
      isEmber ? (Math.random() < 0.5 ? '#FEF08A' : '#F97316') : 'rgba(68, 64, 60, 0.75)',
      0.94,
      isEmber ? 'spark' : 'smoke',
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 4
    );
  } else if (e.kind === 'boss_purrdition') {
    const isBolt = Math.random() < 0.55;
    spawnParticle(
      world,
      px,
      py,
      side * (20 + Math.random() * 40),
      -26 - Math.random() * 42,
      isBolt ? 3.2 : 8.0,
      isBolt ? 0.34 : 0.65,
      isBolt ? (e.phase === 3 ? '#FEF08A' : '#EF4444') : 'rgba(41, 20, 22, 0.76)',
      0.93,
      isBolt ? 'spark' : 'smoke',
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 5
    );
  } else if (e.kind === 'boss_nyx_void') {
    const isStar = Math.random() < 0.6;
    spawnParticle(
      world,
      px,
      py,
      side * (18 + Math.random() * 38),
      -20 - Math.random() * 36,
      isStar ? 3.0 : 7.5,
      isStar ? 0.36 : 0.64,
      isStar ? (e.phase === 3 ? '#FEF08A' : '#C084FC') : 'rgba(30, 14, 52, 0.78)',
      0.93,
      isStar ? 'spark' : 'smoke',
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 6
    );
  } else if (e.kind === 'boss_vault_king') {
    const isCoinSpark = Math.random() < 0.62;
    spawnParticle(
      world,
      px,
      py,
      side * (16 + Math.random() * 34),
      -18 - Math.random() * 34,
      isCoinSpark ? 3.2 : 7.6,
      isCoinSpark ? 0.36 : 0.64,
      isCoinSpark ? (e.phase === 3 ? '#FEF08A' : '#FBBF24') : 'rgba(54, 41, 18, 0.78)',
      0.93,
      isCoinSpark ? 'spark' : 'smoke',
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 5
    );
  } else if (e.kind === 'boss_maw_leviathan') {
    const isLureSpark = Math.random() < 0.62;
    spawnParticle(
      world,
      px,
      py,
      side * (16 + Math.random() * 34),
      -18 - Math.random() * 32,
      isLureSpark ? 3.2 : 7.8,
      isLureSpark ? 0.36 : 0.64,
      isLureSpark ? (e.phase === 3 ? '#FEF08A' : '#2DD4BF') : 'rgba(13, 42, 52, 0.78)',
      0.93,
      isLureSpark ? 'spark' : 'smoke',
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 5
    );
  } else if (e.kind === 'boss_solarius_light') {
    const isSunShard = Math.random() < 0.68;
    spawnParticle(
      world,
      px,
      py,
      side * (20 + Math.random() * 40),
      -20 - Math.random() * 36,
      isSunShard ? 3.2 : 7.2,
      isSunShard ? 0.38 : 0.62,
      isSunShard ? (e.phase === 3 ? '#FFFBEB' : '#FDE047') : 'rgba(245, 176, 65, 0.45)',
      0.93,
      isSunShard ? 'shard' : 'smoke',
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 6
    );
  }
}

function getBiomeFamily(
  kind: EnemyKind
): 'sky' | 'cavern' | 'molten' | 'sanctum' | 'void' | 'celestial' | 'treasure' {
  if (kind === 'treasure_cat' || kind === 'boss_vault_king') return 'treasure';
  if (
    kind === 'light_seraph_ragdoll' ||
    kind === 'light_bastion_shorthair' ||
    kind === 'light_oracle_birman' ||
    kind === 'boss_solarius_light'
  ) {
    return 'celestial';
  }
  if (
    kind === 'void_sphynx' ||
    kind === 'void_maine_coon' ||
    kind === 'void_tuxedo' ||
    kind === 'eldritch_mawcat' ||
    kind === 'eldritch_ocular' ||
    kind === 'boss_nyx_void' ||
    kind === 'boss_maw_leviathan'
  ) {
    return 'void';
  }
  if (
    kind === 'spider_skitter' ||
    kind === 'spider_weaver' ||
    kind === 'spider_fang' ||
    kind === 'boss_arachne'
  ) {
    return 'cavern';
  }
  if (
    kind === 'magma_lynx' ||
    kind === 'magma_tortie' ||
    kind === 'magma_caracal' ||
    kind === 'boss_ignis'
  ) {
    return 'molten';
  }
  if (
    kind === 'hell_imp' ||
    kind === 'hell_gargoyle' ||
    kind === 'hell_warlock' ||
    kind === 'boss_purrdition'
  ) {
    return 'sanctum';
  }
  return 'sky';
}

/**
 * Spawns a distinctive, biome-themed multi-layer death burst when an enemy or boss falls:
 * - Act 1 Sky Armada: tumbling fur/canvas feathers, brass rivets & warm gouache smoke puffs
 * - Act 2 Cinder Caverns: shattering amethyst shards & snapping violet silk-web filaments
 * - Act 3 Molten Core: incandescent volcanic magma sparks, basalt shards & dark ash plumes
 * - Act 4 Ashen Sanctum: crimson-gold brimstone banish ring, bone shards & hellfire embers
 * - Treasure Cat: bursting antique gold coins & velvet sparkles
 */
export function spawnBiomeDeathBurst(
  world: EngineWorldState,
  e: EnemyUnit,
  isBoss: boolean
): void {
  const family = getBiomeFamily(e.kind);
  const scale = isBoss ? 2.2 : e.isMiniboss ? 1.6 : e.isElite ? 1.25 : 1.0;

  if (family === 'treasure') {
    spawnBlastRing(world, e.x, e.y, 76, '#FDE047', true);
    for (let i = 0; i < 24; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 75 + Math.random() * 210;
      spawnParticle(
        world,
        e.x,
        e.y,
        Math.cos(a) * spd,
        Math.sin(a) * spd - 20,
        4.2 + Math.random() * 2.4,
        0.55 + Math.random() * 0.45,
        i % 3 === 0 ? '#FEF08A' : '#F5B041',
        0.93,
        'coin',
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 14
      );
    }
    return;
  }

  if (family === 'sky') {
    spawnBlastRing(world, e.x, e.y, 38 * scale, isBoss ? '#F5B041' : '#FDE68A', true);
    const smokeCount = Math.round(6 * scale);
    for (let i = 0; i < smokeCount; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 85 * scale;
      spawnParticle(
        world,
        e.x + (Math.random() - 0.5) * 16,
        e.y + (Math.random() - 0.5) * 16,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        7 + Math.random() * 6 * scale,
        0.46 + Math.random() * 0.34,
        i % 2 === 0 ? 'rgba(244, 239, 230, 0.62)' : 'rgba(100, 116, 139, 0.58)',
        0.93,
        'smoke',
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 2.5
      );
    }
    const featherCount = Math.round(9 * scale);
    const palette =
      e.kind === 'tabby_scout'
        ? ['#F59E0B', '#FDE68A', '#D97706']
        : e.kind === 'calico_bomber'
          ? ['#F4EFE6', '#EA580C', '#475569']
          : ['#F1E6D6', '#78350F', '#D4A048'];
    for (let i = 0; i < featherCount; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 175 * scale;
      spawnParticle(
        world,
        e.x,
        e.y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        4.2 + Math.random() * 2.8,
        0.42 + Math.random() * 0.38,
        palette[i % palette.length],
        0.91,
        'feather',
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 12
      );
    }
    const sparkCount = Math.round(7 * scale);
    for (let i = 0; i < sparkCount; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 110 + Math.random() * 220 * scale;
      spawnParticle(
        world,
        e.x,
        e.y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        3.2 + Math.random() * 2.2,
        0.22 + Math.random() * 0.2,
        i % 2 === 0 ? '#FEF08A' : '#FB923C',
        0.9,
        'spark',
        a,
        0
      );
    }
    return;
  }

  if (family === 'cavern') {
    spawnBlastRing(world, e.x, e.y, 40 * scale, '#E879F9', true);
    const webCount = Math.round(8 * scale);
    for (let i = 0; i < webCount; i += 1) {
      const a = (i / webCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const spd = 55 + Math.random() * 125 * scale;
      spawnParticle(
        world,
        e.x,
        e.y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        6.5 + Math.random() * 4.5,
        0.45 + Math.random() * 0.35,
        i % 2 === 0 ? '#F5D0FE' : '#C084FC',
        0.92,
        'web',
        a,
        (Math.random() - 0.5) * 6
      );
    }
    const shardCount = Math.round(10 * scale);
    for (let i = 0; i < shardCount; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 85 + Math.random() * 205 * scale;
      spawnParticle(
        world,
        e.x,
        e.y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        4.0 + Math.random() * 3.0,
        0.34 + Math.random() * 0.3,
        i % 3 === 0 ? '#F0ABFC' : i % 3 === 1 ? '#A855F7' : '#FDE047',
        0.92,
        'shard',
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 14
      );
    }
    return;
  }

  if (family === 'molten') {
    spawnBlastRing(world, e.x, e.y, 44 * scale, '#FB923C', true);
    const ashCount = Math.round(7 * scale);
    for (let i = 0; i < ashCount; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 30 + Math.random() * 95 * scale;
      spawnParticle(
        world,
        e.x + (Math.random() - 0.5) * 14,
        e.y + (Math.random() - 0.5) * 14,
        Math.cos(a) * spd,
        Math.sin(a) * spd - 16,
        8 + Math.random() * 6 * scale,
        0.5 + Math.random() * 0.38,
        i % 2 === 0 ? 'rgba(68, 64, 60, 0.72)' : 'rgba(234, 88, 12, 0.52)',
        0.94,
        'smoke',
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 3
      );
    }
    const shardCount = Math.round(9 * scale);
    for (let i = 0; i < shardCount; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 75 + Math.random() * 195 * scale;
      spawnParticle(
        world,
        e.x,
        e.y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        4.4 + Math.random() * 2.8,
        0.38 + Math.random() * 0.3,
        i % 3 === 0 ? '#292524' : i % 3 === 1 ? '#F97316' : '#FEF08A',
        0.91,
        'shard',
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 13
      );
    }
    const sparkCount = Math.round(10 * scale);
    for (let i = 0; i < sparkCount; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 240 * scale;
      spawnParticle(
        world,
        e.x,
        e.y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        3.6 + Math.random() * 2.4,
        0.24 + Math.random() * 0.24,
        i % 2 === 0 ? '#FEF08A' : '#FB923C',
        0.9,
        'spark',
        a,
        0
      );
    }
    return;
  }

  if (family === 'void') {
    // Endless Dark: eclipse amethyst-gold collapse ring, obsidian star-shards & pale gold sparks
    spawnBlastRing(world, e.x, e.y, 44 * scale, '#C084FC', true);
    if (isBoss || e.isMiniboss || e.isElite) {
      spawnBlastRing(world, e.x, e.y, 28 * scale, '#FDE68A', true);
    }
    const mistCount = Math.round(7 * scale);
    for (let i = 0; i < mistCount; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 88 * scale;
      spawnParticle(
        world,
        e.x,
        e.y,
        Math.cos(a) * spd,
        Math.sin(a) * spd - 12,
        8 + Math.random() * 5.5 * scale,
        0.48 + Math.random() * 0.36,
        i % 2 === 0 ? 'rgba(24, 12, 46, 0.78)' : 'rgba(147, 51, 234, 0.52)',
        0.94,
        'smoke',
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 4
      );
    }
    const shardCount = Math.round(10 * scale);
    for (let i = 0; i < shardCount; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 85 + Math.random() * 205 * scale;
      spawnParticle(
        world,
        e.x,
        e.y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        4.2 + Math.random() * 2.6,
        0.36 + Math.random() * 0.3,
        i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#C084FC' : '#E9D5FF',
        0.92,
        'shard',
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 14
      );
    }
    const starCount = Math.round(9 * scale);
    for (let i = 0; i < starCount; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 115 + Math.random() * 230 * scale;
      spawnParticle(
        world,
        e.x,
        e.y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        3.4 + Math.random() * 2.2,
        0.24 + Math.random() * 0.24,
        i % 2 === 0 ? '#FEF3C7' : '#A855F7',
        0.9,
        'spark',
        a,
        0
      );
    }
    return;
  }

  if (family === 'celestial') {
    // The Eternal Light: shattering stained-glass prism shards, radiant golden feathers & ivory starburst
    spawnBlastRing(world, e.x, e.y, 46 * scale, '#FDE047', true);
    if (isBoss || e.isMiniboss || e.isElite) {
      spawnBlastRing(world, e.x, e.y, 30 * scale, '#7DD3FC', true);
    }
    const glassCount = Math.round(11 * scale);
    const stainedColors = ['#FDE047', '#7DD3FC', '#FFFBEB', '#F59E0B', '#FDA4AF'];
    for (let i = 0; i < glassCount; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 85 + Math.random() * 215 * scale;
      spawnParticle(
        world,
        e.x,
        e.y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        4.4 + Math.random() * 2.8,
        0.38 + Math.random() * 0.34,
        stainedColors[i % stainedColors.length],
        0.92,
        'shard',
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 15
      );
    }
    const featherCount = Math.round(8 * scale);
    for (let i = 0; i < featherCount; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = 55 + Math.random() * 145 * scale;
      spawnParticle(
        world,
        e.x,
        e.y,
        Math.cos(a) * spd,
        Math.sin(a) * spd - 12,
        4.6 + Math.random() * 2.6,
        0.48 + Math.random() * 0.38,
        i % 2 === 0 ? '#FFFBEB' : '#FDE68A',
        0.91,
        'feather',
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 11
      );
    }
    return;
  }

  // Act 4: Ashen Sanctum — brimstone banish ring, crimson sparks, bone shards & dark soot
  spawnBlastRing(world, e.x, e.y, 44 * scale, '#EF4444', true);
  if (isBoss || e.isMiniboss || e.isElite) {
    spawnBlastRing(world, e.x, e.y, 28 * scale, '#FEF3C7', true);
  }
  const sootCount = Math.round(7 * scale);
  for (let i = 0; i < sootCount; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const spd = 30 + Math.random() * 90 * scale;
    spawnParticle(
      world,
      e.x,
      e.y,
      Math.cos(a) * spd,
      Math.sin(a) * spd - 20,
      8 + Math.random() * 5.5 * scale,
      0.5 + Math.random() * 0.36,
      i % 2 === 0 ? 'rgba(28, 12, 14, 0.78)' : 'rgba(185, 28, 28, 0.55)',
      0.94,
      'smoke',
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 4
    );
  }
  const shardCount = Math.round(9 * scale);
  for (let i = 0; i < shardCount; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const spd = 85 + Math.random() * 200 * scale;
    spawnParticle(
      world,
      e.x,
      e.y,
      Math.cos(a) * spd,
      Math.sin(a) * spd,
      4.2 + Math.random() * 2.6,
      0.36 + Math.random() * 0.3,
      i % 3 === 0 ? '#FEF3C7' : i % 3 === 1 ? '#DC2626' : '#FCA5A5',
      0.91,
      'shard',
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 14
    );
  }
  const emberCount = Math.round(9 * scale);
  for (let i = 0; i < emberCount; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const spd = 115 + Math.random() * 230 * scale;
    spawnParticle(
      world,
      e.x,
      e.y,
      Math.cos(a) * spd,
      Math.sin(a) * spd,
      3.5 + Math.random() * 2.2,
      0.24 + Math.random() * 0.24,
      i % 2 === 0 ? '#FEF08A' : '#EF4444',
      0.9,
      'spark',
      a,
      0
    );
  }
}
