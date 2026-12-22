/**
 * Cosmetic trails for bullets in flight.
 */
import { EngineWorldState, PlayerBullet, spawnParticle } from '../engineState';

/** Subtle archetype-specific flight sparks (strictly gated for 60fps during bullet storms) */
export function spawnBulletFlightSparks(
  world: EngineWorldState,
  b: PlayerBullet,
  dt: number
): void {
  if (!b.isShrapnel && world.activePlayerBulletCount < 180) {
    if (b.projectileType === 'flare' && Math.random() < dt * 16) {
      spawnParticle(
        world,
        b.x - Math.cos(b.angle) * 7,
        b.y - Math.sin(b.angle) * 7,
        -b.vx * 0.14 + (Math.random() - 0.5) * 42,
        -b.vy * 0.14 + (Math.random() - 0.5) * 42,
        2.1,
        0.22,
        Math.random() < 0.45 ? '#FEF08A' : '#FB923C',
        0.93
      );
    } else if (b.projectileType === 'napalm' && Math.random() < dt * 12) {
      spawnParticle(
        world,
        b.x - Math.cos(b.angle) * 6,
        b.y - Math.sin(b.angle) * 6,
        (Math.random() - 0.5) * 32,
        (Math.random() - 0.5) * 32,
        2.2,
        0.26,
        '#EA580C',
        0.94
      );
    } else if (b.projectileType === 'mortar' && Math.random() < dt * 14) {
      spawnParticle(
        world,
        b.x + (Math.random() - 0.5) * 6,
        b.y + (Math.random() - 0.5) * 6,
        -b.vx * 0.1 + (Math.random() - 0.5) * 38,
        -b.vy * 0.1 + (Math.random() - 0.5) * 38,
        2.3,
        0.28,
        Math.random() < 0.4 ? '#FDE68A' : '#F97316',
        0.93
      );
    } else if (b.projectileType === 'soul_lance' && Math.random() < dt * 13) {
      spawnParticle(
        world,
        b.x - Math.cos(b.angle) * 8,
        b.y - Math.sin(b.angle) * 8,
        (Math.random() - 0.5) * 28,
        (Math.random() - 0.5) * 28,
        1.9,
        0.24,
        '#FDA4AF',
        0.93
      );
    } else if (b.projectileType === 'arc' && Math.random() < dt * 11) {
      spawnParticle(
        world,
        b.x + (Math.random() - 0.5) * 8,
        b.y + (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 75,
        (Math.random() - 0.5) * 75,
        1.7,
        0.14,
        b.overchargeLevel > 0 ? '#6EE7B7' : '#BAE6FD',
        0.88
      );
    } else if (b.projectileType === 'flak' && Math.random() < dt * 11) {
      spawnParticle(
        world,
        b.x - Math.cos(b.angle) * 9,
        b.y - Math.sin(b.angle) * 9,
        -b.vx * 0.08 + (Math.random() - 0.5) * 26,
        -b.vy * 0.08 + (Math.random() - 0.5) * 26,
        2.6,
        0.26,
        '#475569',
        0.93,
        'smoke'
      );
    } else if (b.projectileType === 'sawtooth' && b.bounceStacks > 0 && Math.random() < dt * (9 + b.bounceStacks * 6)) {
      spawnParticle(
        world,
        b.x + (Math.random() - 0.5) * 10,
        b.y + (Math.random() - 0.5) * 10,
        -b.vx * 0.16 + (Math.random() - 0.5) * 65,
        -b.vy * 0.16 + (Math.random() - 0.5) * 65,
        1.9,
        0.18,
        b.bounceStacks >= 2 ? '#FB923C' : '#FDE047',
        0.9,
        'spark'
      );
    } else if (b.projectileType === 'glaive' && b.hasReversed && Math.random() < dt * 13) {
      spawnParticle(
        world,
        b.x + (Math.random() - 0.5) * 8,
        b.y + (Math.random() - 0.5) * 8,
        -b.vx * 0.12 + (Math.random() - 0.5) * 40,
        -b.vy * 0.12 + (Math.random() - 0.5) * 40,
        1.8,
        0.2,
        '#FEF08A',
        0.91,
        'spark'
      );
    } else if (b.projectileType === 'hoarfrost' && Math.random() < dt * 13) {
      spawnParticle(
        world,
        b.x - Math.cos(b.angle) * 7,
        b.y - Math.sin(b.angle) * 7,
        (Math.random() - 0.5) * 32,
        (Math.random() - 0.5) * 32,
        2.2,
        0.22,
        Math.random() < 0.5 ? '#A5F3FC' : '#E0F2FE',
        0.9,
        'ice_crystal'
      );
    } else if (
      b.projectileType === 'cryo_spire' &&
      (b.spireAnchored || b.age >= 0.24) &&
      Math.random() < dt * 9
    ) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 12 + Math.random() * Math.max(40, (b.spireRadius || 105) * 0.72);
      spawnParticle(
        world,
        b.x + Math.cos(ang) * dist,
        b.y + Math.sin(ang) * dist,
        (Math.random() - 0.5) * 18,
        -18 - Math.random() * 20,
        2.1 + Math.random() * 1.1,
        0.36,
        Math.random() < 0.5 ? '#BAE6FD' : '#ECFEFF',
        0.92,
        'ice_crystal'
      );
    } else if (b.projectileType === 'vitriol' && Math.random() < dt * 12) {
      spawnParticle(
        world,
        b.x - Math.cos(b.angle) * 6,
        b.y - Math.sin(b.angle) * 6,
        (Math.random() - 0.5) * 26,
        -14 + (Math.random() - 0.5) * 20,
        2.3,
        0.26,
        '#A3E635',
        0.92,
        'acid_bubble'
      );
    } else if (b.projectileType === 'caustic_bellows' && Math.random() < dt * 15) {
      const ox = (Math.random() - 0.5) * b.radius * 1.1;
      const oy = (Math.random() - 0.5) * b.radius * 1.1;
      spawnParticle(
        world,
        b.x + ox,
        b.y + oy,
        (Math.random() - 0.5) * 22,
        -20 - Math.random() * 18,
        2.6 + Math.random() * 1.6,
        0.32,
        Math.random() < 0.5 ? '#A3E635' : '#4ADE80',
        0.93,
        'acid_bubble'
      );
    } else if (b.afterburnerDelay > 0 && b.afterburnerIgnited && Math.random() < dt * 18) {
      spawnParticle(
        world,
        b.x - Math.cos(b.angle) * 8,
        b.y - Math.sin(b.angle) * 8,
        -b.vx * 0.12 + (Math.random() - 0.5) * 26,
        -b.vy * 0.12 + (Math.random() - 0.5) * 26,
        2.2,
        0.18,
        '#FDE047',
        0.9
      );
    }
  }
}
