/**
 * Spawning and ticking of transient visual effects.
 */
import {
  FLOATING_TEXT_CAP,
  MAX_ARC_BOLTS,
  MAX_BLAST_RINGS,
  MAX_PLAYER_BEAMS,
  PARTICLE_CAP,
  WORLD_H,
  WORLD_W,
} from './constants';
import type { BlastRingShape, ParticleShape } from './effectTypes';
import type { EngineWorldState } from './worldTypes';

export function spawnParticle(
  world: EngineWorldState,
  x: number,
  y: number,
  vx: number,
  vy: number,
  size: number,
  maxAge: number,
  color: string,
  drag = 0.93,
  shape: ParticleShape = 'dot',
  angle = 0,
  spin = 0
): void {
  for (let i = 0; i < PARTICLE_CAP; i += 1) {
    const pt = world.particles[i];
    if (!pt.active) {
      pt.active = true;
      pt.x = x;
      pt.y = y;
      pt.vx = vx;
      pt.vy = vy;
      pt.size = size;
      pt.age = 0;
      pt.maxAge = maxAge;
      pt.color = color;
      pt.drag = drag;
      pt.shape = shape;
      pt.angle = angle;
      pt.spin = spin;
      return;
    }
  }
}

export function spawnExplosionParticles(
  world: EngineWorldState,
  x: number,
  y: number,
  color: string,
  count: number
): void {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const spd = 55 + Math.random() * 210;
    spawnParticle(
      world,
      x,
      y,
      Math.cos(a) * spd,
      Math.sin(a) * spd,
      2.2 + Math.random() * 3.4,
      0.24 + Math.random() * 0.34,
      color,
      0.92
    );
  }
}

export function spawnFloatingText(
  world: EngineWorldState,
  x: number,
  y: number,
  text: string,
  color: string,
  scale = 1,
  vx = 0
): void {
  for (let i = 0; i < FLOATING_TEXT_CAP; i += 1) {
    const ft = world.floatingTexts[i];
    if (!ft.active) {
      ft.active = true;
      ft.x = Math.max(90, Math.min(WORLD_W - 90, x));
      ft.y = Math.max(40, Math.min(WORLD_H - 40, y));
      ft.vx = vx;
      ft.vy = -34;
      ft.text = text;
      ft.color = color;
      ft.age = 0;
      ft.maxAge = 1.25;
      ft.scale = scale;
      return;
    }
  }
}

export function spawnArcBolt(
  world: EngineWorldState,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  overcharged: boolean
): void {
  for (let i = 0; i < MAX_ARC_BOLTS; i += 1) {
    const bolt = world.arcBolts[i];
    if (!bolt.active) {
      bolt.active = true;
      bolt.x1 = x1;
      bolt.y1 = y1;
      bolt.x2 = x2;
      bolt.y2 = y2;
      bolt.age = 0;
      bolt.maxAge = 0.14;
      bolt.overcharged = overcharged;
      bolt.seed = Math.random() * 100;
      return;
    }
  }
}

export function spawnBlastRing(
  world: EngineWorldState,
  x: number,
  y: number,
  maxRadius: number,
  color: string,
  isFriendly: boolean,
  shape: BlastRingShape = 'circle',
  maxAge = 0.24
): void {
  for (let i = 0; i < MAX_BLAST_RINGS; i += 1) {
    const ring = world.blastRings[i];
    if (!ring.active) {
      ring.active = true;
      ring.x = x;
      ring.y = y;
      ring.maxRadius = maxRadius;
      ring.age = 0;
      ring.maxAge = maxAge;
      ring.color = color;
      ring.isFriendly = isFriendly;
      ring.shape = shape;
      return;
    }
  }
}

export function spawnCryoShatterParticles(
  world: EngineWorldState,
  x: number,
  y: number,
  count = 12
): void {
  for (let i = 0; i < count; i += 1) {
    const a = (i / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
    const spd = 95 + Math.random() * 195;
    const isWhite = i % 3 === 0;
    spawnParticle(
      world,
      x + Math.cos(a) * 4,
      y + Math.sin(a) * 4,
      Math.cos(a) * spd,
      Math.sin(a) * spd,
      3.4 + Math.random() * 2.6,
      0.26 + Math.random() * 0.18,
      isWhite ? '#F0F9FF' : '#67E8F9',
      0.9,
      'ice_crystal',
      a,
      (Math.random() - 0.5) * 14
    );
  }
}

export function spawnCorrosiveSplashParticles(
  world: EngineWorldState,
  x: number,
  y: number,
  count = 10
): void {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const spd = 45 + Math.random() * 135;
    const isBubble = i % 2 === 0;
    spawnParticle(
      world,
      x + (Math.random() - 0.5) * 8,
      y + (Math.random() - 0.5) * 8,
      Math.cos(a) * spd,
      Math.sin(a) * spd - (isBubble ? 26 : 0),
      isBubble ? 3.2 + Math.random() * 2.8 : 2.3 + Math.random() * 1.6,
      isBubble ? 0.34 + Math.random() * 0.24 : 0.22 + Math.random() * 0.14,
      i % 3 === 0 ? '#D9F99D' : '#A3E635',
      isBubble ? 0.94 : 0.89,
      isBubble ? 'acid_bubble' : 'dot'
    );
  }
}

export function updateParticles(world: EngineWorldState, dt: number): void {
  for (let i = 0; i < PARTICLE_CAP; i += 1) {
    const pt = world.particles[i];
    if (!pt.active) continue;
    pt.age += dt;
    if (pt.age >= pt.maxAge) {
      pt.active = false;
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.spin !== 0) {
      pt.angle += pt.spin * dt;
    }
    const damp = Math.pow(pt.drag, dt * 60);
    pt.vx *= damp;
    pt.vy *= damp;
  }
}

export function updateFloatingTexts(world: EngineWorldState, dt: number): void {
  for (let i = 0; i < FLOATING_TEXT_CAP; i += 1) {
    const ft = world.floatingTexts[i];
    if (!ft.active) continue;
    ft.age += dt;
    if (ft.age >= ft.maxAge) {
      ft.active = false;
      continue;
    }
    ft.x += ft.vx * dt;
    ft.y += ft.vy * dt;
  }
}

export function updateTransientFx(world: EngineWorldState, dt: number): void {
  for (let i = 0; i < MAX_ARC_BOLTS; i += 1) {
    const bolt = world.arcBolts[i];
    if (!bolt.active) continue;
    bolt.age += dt;
    if (bolt.age >= bolt.maxAge) bolt.active = false;
  }

  for (let i = 0; i < MAX_BLAST_RINGS; i += 1) {
    const ring = world.blastRings[i];
    if (!ring.active) continue;
    ring.age += dt;
    if (ring.age >= ring.maxAge) ring.active = false;
  }

  for (let i = 0; i < MAX_PLAYER_BEAMS; i += 1) {
    const bm = world.playerBeams[i];
    if (!bm.active) continue;
    bm.age += dt;
    if (bm.age >= bm.maxAge) bm.active = false;
  }
}
