/**
 * Barnaby's composite fuselage + wing hitbox.
 */
import type { PlayerState } from './worldTypes';

/**
 * Barnaby's hitbox on the 70px biplane sprite: a fuselage core (the dog's torso) plus a short
 * rotated capsule over the inner wing roots. Wingtip reach is ~16.5px, under half the sprite's
 * half-width, so the outer wings are "skin": bullets crossing them trigger cosmetic skim
 * feedback (`PLAYER_SKIM_MARGIN`) instead of damage. The capsule rotates with the sprite so art
 * and hitbox always agree. (Was 10.8 / 19.5 / 5.8, ~25px reach.)
 */
export const PLAYER_HITBOX_RADIUS = 8;

export const PLAYER_WING_HALF_SPAN = 12.5;

export const PLAYER_WING_RADIUS = 4;

export const PLAYER_WING_FORWARD_OFFSET = 2.5;

/**
 * Extra distance beyond the hitbox where an enemy bullet visibly grazes the painted biplane.
 * A bullet inside this band that misses the hitbox triggers a one-off skim spark + quiet "whff"
 * so the overlap reads as a dodge instead of "it went through me". Purely cosmetic.
 */
export const PLAYER_SKIM_MARGIN = 13;

/**
 * Enemy body-contact (ram / lunge) radius around Barnaby's centre. Deliberately the old,
 * larger core size: a cat body visibly overlapping the biplane should connect, while small
 * bullets use the tight hitbox above. "Rams are big, bullets are small."
 */
export const PLAYER_BODY_CONTACT_RADIUS = 16;

/**
 * Returns the world-space endpoints of Barnaby's rotated biplane wing capsule.
 */
export function getPlayerWingEndpoints(p: Pick<PlayerState, 'x' | 'y' | 'aimAngle' | 'bank'>): {
  lx: number;
  ly: number;
  rx: number;
  ry: number;
} {
  const angle = p.aimAngle + (p.bank ?? 0) * 0.12;
  const fwdX = Math.cos(angle);
  const fwdY = Math.sin(angle);
  // Perpendicular wing axis
  const wingX = -fwdY;
  const wingY = fwdX;
  const bankSquash = 1 - Math.abs(p.bank ?? 0) * 0.11;
  const halfSpan = PLAYER_WING_HALF_SPAN * bankSquash;
  const cx = p.x + fwdX * PLAYER_WING_FORWARD_OFFSET;
  const cy = p.y + fwdY * PLAYER_WING_FORWARD_OFFSET;
  return {
    lx: cx - wingX * halfSpan,
    ly: cy - wingY * halfSpan,
    rx: cx + wingX * halfSpan,
    ry: cy + wingY * halfSpan,
  };
}

/**
 * Signed distance from world point (x, y) to Barnaby's composite biplane hitbox
 * (fuselage circle union rotated wing capsule). A circle of radius `r` hits Barnaby
 * iff `distToPlayerHitbox(p, x, y) <= r`.
 */
export function distToPlayerHitbox(
  p: Pick<PlayerState, 'x' | 'y' | 'aimAngle' | 'bank'>,
  x: number,
  y: number
): number {
  const fuselageDist = Math.hypot(x - p.x, y - p.y) - PLAYER_HITBOX_RADIUS;

  const { lx, ly, rx, ry } = getPlayerWingEndpoints(p);
  const abx = rx - lx;
  const aby = ry - ly;
  const abLenSq = abx * abx + aby * aby;
  let t = 0.5;
  if (abLenSq > 0.0001) {
    t = Math.max(0, Math.min(1, ((x - lx) * abx + (y - ly) * aby) / abLenSq));
  }
  const closestX = lx + abx * t;
  const closestY = ly + aby * t;
  const wingDist = Math.hypot(x - closestX, y - closestY) - PLAYER_WING_RADIUS;

  return Math.min(fuselageDist, wingDist);
}

/**
 * Checks whether a thick line segment (e.g. a boss sweeping beam) intersects
 * Barnaby's fuselage core or either wing.
 */
export function segmentHitsPlayerHitbox(
  p: Pick<PlayerState, 'x' | 'y' | 'aimAngle' | 'bank'>,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  halfWidth: number
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  const pointToSegDist = (px: number, py: number): number => {
    const t = lenSq > 0.0001 ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq)) : 0;
    const cx = x1 + dx * t;
    const cy = y1 + dy * t;
    return Math.hypot(px - cx, py - cy);
  };

  if (pointToSegDist(p.x, p.y) <= halfWidth + PLAYER_HITBOX_RADIUS) {
    return true;
  }
  const { lx, ly, rx, ry } = getPlayerWingEndpoints(p);
  const wingHitR = halfWidth + PLAYER_WING_RADIUS;
  if (pointToSegDist(lx, ly) <= wingHitR || pointToSegDist(rx, ry) <= wingHitR) {
    return true;
  }
  const mx = (lx + rx) * 0.5;
  const my = (ly + ry) * 0.5;
  return pointToSegDist(mx, my) <= wingHitR;
}
