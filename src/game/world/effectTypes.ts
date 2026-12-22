/**
 * Transient visual effects: arcs, blast rings, particles, floating text and clouds.
 */

export interface ArcBolt {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  age: number;
  maxAge: number;
  overcharged: boolean;
  seed: number;
}

export type BlastRingShape =
  | 'circle'
  | 'hex'
  | 'acid'
  | 'clap'
  | 'flak'
  | 'napalm'
  | 'mine'
  | 'vortex'
  | 'magma'
  | 'siren';

export interface BlastRing {
  active: boolean;
  x: number;
  y: number;
  maxRadius: number;
  age: number;
  maxAge: number;
  color: string;
  isFriendly: boolean;
  shape: BlastRingShape;
}

export type ParticleShape =
  | 'dot'
  | 'spark'
  | 'smoke'
  | 'feather'
  | 'shard'
  | 'coin'
  | 'web'
  | 'ice_crystal'
  | 'acid_bubble';

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  maxAge: number;
  color: string;
  drag: number;
  shape: ParticleShape;
  angle: number;
  spin: number;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  color: string;
  age: number;
  maxAge: number;
  scale: number;
}

export interface CloudPuff {
  x: number;
  y: number;
  rx: number;
  ry: number;
  speed: number;
  alpha: number;
  warm: boolean;
}
