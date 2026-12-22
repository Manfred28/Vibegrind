/**
 * Ambient cloud drift.
 */
import { WORLD_H, WORLD_W } from './constants';
import type { EngineWorldState } from './worldTypes';

export function initWorldClouds(world: EngineWorldState): void {
  world.clouds = [];
  for (let i = 0; i < 18; i += 1) {
    world.clouds.push({
      x: Math.random() * WORLD_W,
      y: Math.random() * WORLD_H,
      rx: 75 + Math.random() * 145,
      ry: 28 + Math.random() * 52,
      speed: 10 + Math.random() * 24,
      alpha: 0.04 + Math.random() * 0.06,
      warm: i % 3 === 0,
    });
  }
}

export function updateWorldClouds(world: EngineWorldState, dt: number): void {
  // Scroll clouds top-to-bottom so the sky matches flying upward into incoming squadrons
  for (const c of world.clouds) {
    c.y += c.speed * 1.15 * dt;
    if (c.y - c.ry > WORLD_H + 20) {
      c.y = -c.ry - 20;
      c.x = Math.random() * WORLD_W;
    }
  }
}
