import { ProjectileArchetype } from './types';

export type EnemyBulletStyle = 'crimson_orb' | 'magenta_needle' | 'amber_yarn' | 'boss_diamond';

export interface SpriteAtlas {
  player: Record<ProjectileArchetype, HTMLCanvasElement>;
  playerOvercharged: Record<ProjectileArchetype, HTMLCanvasElement>;
  enemy: Record<EnemyBulletStyle, HTMLCanvasElement>;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function bakePlayerStamp(
  type: ProjectileArchetype,
  overcharged: boolean
): HTMLCanvasElement {
  const size = overcharged ? 36 : 28;
  const [c, ctx] = makeCanvas(size);
  const cx = size / 2;
  const cy = size / 2;

  // Soft outer glow baked once (zero runtime shadowBlur cost!)
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cx - 1);
  if (overcharged) {
    glow.addColorStop(0, 'rgba(52, 211, 153, 0.95)');
    glow.addColorStop(0.45, 'rgba(245, 176, 65, 0.55)');
    glow.addColorStop(1, 'rgba(245, 176, 65, 0)');
  } else if (type === 'arc') {
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.9)');
    glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.35)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  } else if (type === 'flare') {
    glow.addColorStop(0, 'rgba(251, 146, 60, 0.95)');
    glow.addColorStop(0.55, 'rgba(239, 68, 68, 0.4)');
    glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
  } else if (type === 'sawtooth') {
    glow.addColorStop(0, 'rgba(226, 232, 240, 0.85)');
    glow.addColorStop(0.5, 'rgba(212, 160, 72, 0.4)');
    glow.addColorStop(1, 'rgba(212, 160, 72, 0)');
  } else {
    glow.addColorStop(0, 'rgba(252, 211, 77, 0.9)');
    glow.addColorStop(0.5, 'rgba(217, 119, 6, 0.35)');
    glow.addColorStop(1, 'rgba(217, 119, 6, 0)');
  }

  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, cx - 1, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);

  if (type === 'rivet') {
    ctx.fillStyle = overcharged ? '#6EE7B7' : '#F5B041';
    ctx.beginPath();
    ctx.ellipse(0, 0, overcharged ? 9 : 7, overcharged ? 4.5 : 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.ellipse(1.5, 0, 4.5, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'flak') {
    ctx.fillStyle = overcharged ? '#34D399' : '#D97706';
    ctx.beginPath();
    ctx.arc(0, 0, overcharged ? 7.5 : 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'flare') {
    ctx.fillStyle = overcharged ? '#FDE047' : '#FB923C';
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-4, -5);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-4, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(1, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'arc') {
    ctx.fillStyle = overcharged ? '#A7F3D0' : '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(0, -3.5);
    ctx.lineTo(-9, 0);
    ctx.lineTo(0, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.5, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Sawtooth steel disc
    const r = overcharged ? 9.5 : 8;
    ctx.fillStyle = overcharged ? '#6EE7B7' : '#E2E8F0';
    ctx.beginPath();
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      const rad = i % 2 === 0 ? r : r * 0.62;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#D4A048';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return c;
}

function bakeEnemyStamp(style: EnemyBulletStyle): HTMLCanvasElement {
  const size = 28;
  const [c, ctx] = makeCanvas(size);
  const cx = size / 2;
  const cy = size / 2;

  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cx - 1);
  if (style === 'crimson_orb') {
    glow.addColorStop(0, 'rgba(251, 54, 64, 0.95)');
    glow.addColorStop(0.55, 'rgba(244, 63, 94, 0.45)');
    glow.addColorStop(1, 'rgba(244, 63, 94, 0)');
  } else if (style === 'magenta_needle') {
    glow.addColorStop(0, 'rgba(232, 121, 249, 0.95)');
    glow.addColorStop(0.55, 'rgba(217, 70, 239, 0.4)');
    glow.addColorStop(1, 'rgba(217, 70, 239, 0)');
  } else if (style === 'amber_yarn') {
    glow.addColorStop(0, 'rgba(251, 146, 60, 0.95)');
    glow.addColorStop(0.55, 'rgba(234, 88, 12, 0.4)');
    glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
  } else {
    glow.addColorStop(0, 'rgba(255, 59, 92, 0.95)');
    glow.addColorStop(0.55, 'rgba(225, 29, 72, 0.45)');
    glow.addColorStop(1, 'rgba(225, 29, 72, 0)');
  }

  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, cx - 1, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);

  if (style === 'crimson_orb') {
    ctx.fillStyle = '#FB3640';
    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF5F5';
    ctx.beginPath();
    ctx.arc(0, 0, 3.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'magenta_needle') {
    ctx.fillStyle = '#F0ABFC';
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-3, -3.8);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-3, 3.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(1, 0, 4.5, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'amber_yarn') {
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0.4, 2.5);
    ctx.stroke();
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Boss high-visibility crimson diamond with bright ivory center
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(0, -6);
    ctx.lineTo(-8, 0);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(4.2, 0);
    ctx.lineTo(0, -3);
    ctx.lineTo(-4.2, 0);
    ctx.lineTo(0, 3);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
  return c;
}

export function createSpriteAtlas(): SpriteAtlas {
  const playerTypes: ProjectileArchetype[] = [
    'rivet',
    'flak',
    'flare',
    'arc',
    'sawtooth',
  ];
  const player = {} as Record<ProjectileArchetype, HTMLCanvasElement>;
  const playerOvercharged = {} as Record<ProjectileArchetype, HTMLCanvasElement>;

  for (const t of playerTypes) {
    player[t] = bakePlayerStamp(t, false);
    playerOvercharged[t] = bakePlayerStamp(t, true);
  }

  const enemy: Record<EnemyBulletStyle, HTMLCanvasElement> = {
    crimson_orb: bakeEnemyStamp('crimson_orb'),
    magenta_needle: bakeEnemyStamp('magenta_needle'),
    amber_yarn: bakeEnemyStamp('amber_yarn'),
    boss_diamond: bakeEnemyStamp('boss_diamond'),
  };

  return { player, playerOvercharged, enemy };
}
