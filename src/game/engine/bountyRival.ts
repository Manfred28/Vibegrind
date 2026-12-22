/**
 * Mercenary Bounty Rival behaviour.
 */
import { getScaledEnemyAttack } from '../defenseCompiler';
import { ROOK_RAID_TUNING } from '../enemies/rookDuelBoss';
import {
  ENEMY_BULLET_RADII,
  EnemyUnit,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnExplosionParticles,
  spawnFloatingText,
} from '../engineState';
import type { EngineRuntime } from './runtime';

/** Dedicated Mercenary Bounty Rival AI (bypasses siamese_sniper clamping so chasing crates & clean escape work smoothly) */
export function updateBountyRival(
  rt: EngineRuntime,
  e: EnemyUnit,
  effectiveDt: number,
  angleToP: number,
  canFire: boolean
): void {
  const w = rt.world;
  const p = w.player;
  e.rivalEscapeTimer = Math.max(0, (e.rivalEscapeTimer ?? 15) - effectiveDt);
  const abR = w.arenaBounds;
  const centerR = (abR.minX + abR.maxX) * 0.5;
  let targetX = centerR + Math.sin(w.totalTime * 1.9) * Math.min(310, (abR.maxX - abR.minX) * 0.34);
  const centerRY = (abR.minY + abR.maxY) * 0.5;
  let targetY = centerRY + Math.cos(w.totalTime * 1.45) * Math.min(210, (abR.maxY - abR.minY) * 0.3);
  let chasingDropIdx = -1;
  e.rivalChasingLootId = undefined;

  if (e.rivalEscapeTimer > 0 && w.lootDrops.length > 0) {
    let bestD2 = Infinity;
    for (let li = 0; li < w.lootDrops.length; li += 1) {
      const d = w.lootDrops[li];
      const d2 = (d.x - e.x) * (d.x - e.x) + (d.y - e.y) * (d.y - e.y);
      if (d2 < bestD2) {
        bestD2 = d2;
        chasingDropIdx = li;
      }
    }
    if (chasingDropIdx >= 0) {
      targetX = w.lootDrops[chasingDropIdx].x;
      targetY = w.lootDrops[chasingDropIdx].y;
      e.rivalChasingLootId = w.lootDrops[chasingDropIdx].id;
    }
  } else if (e.rivalEscapeTimer <= 0) {
    // Escape through the nearest edge (360° arena)
    const dl = e.x - abR.minX;
    const dr = abR.maxX - e.x;
    const dt2 = e.y - abR.minY;
    const db = abR.maxY - e.y;
    const nearest = Math.min(dl, dr, dt2, db);
    if (nearest === dl) {
      targetX = abR.minX - 130;
      targetY = e.y;
    } else if (nearest === dr) {
      targetX = abR.maxX + 130;
      targetY = e.y;
    } else if (nearest === dt2) {
      targetX = e.x;
      targetY = abR.minY - 90;
    } else {
      targetX = e.x;
      targetY = abR.maxY + 90;
    }
  }

  const dxR = targetX - e.x;
  const dyR = targetY - e.y;
  const distR = Math.hypot(dxR, dyR);
  const spd =
    (e.rivalEscapeTimer <= 0 ? 340 : chasingDropIdx >= 0 ? 235 : 205) *
    (e.rivalRaid ? ROOK_RAID_TUNING.speedMult : 1);
  if (distR > 4) {
    e.vx = (dxR / distR) * spd;
    e.vy = (dyR / distR) * spd;
    e.x += e.vx * effectiveDt;
    e.y += e.vy * effectiveDt;
  }
  e.angle = e.rivalEscapeTimer > 0 ? angleToP : Math.atan2(e.vy, e.vx);

  // Snappy 3-needle harassing volleys while prowling inside the arena
  if (
    canFire &&
    e.rivalEscapeTimer > 0 &&
    e.x > abR.minX + 24 &&
    e.x < abR.maxX - 24 &&
    e.y > abR.minY + 24 &&
    e.y < abR.maxY - 24
  ) {
    e.fireCooldown -= effectiveDt;
    if (e.fireCooldown <= 0) {
      e.fireCooldown = e.rivalRaid ? ROOK_RAID_TUNING.volleySec : 2.05;
      e.recoilTimer = 0.18;
      const atk = getScaledEnemyAttack('siamese_needle', e.level, true);
      const projSpd = Math.min(370, 325 + e.level * 1.4);
      for (const off of [-0.14, 0, 0.14]) {
        spawnEnemyBullet(
          w,
          e.x + Math.cos(angleToP) * 22,
          e.y + Math.sin(angleToP) * 22,
          angleToP + off,
          off === 0 ? projSpd * 1.05 : projSpd,
          ENEMY_BULLET_RADII.magenta_needle,
          'magenta_needle',
          atk
        );
      }
    }
  }

  // Snatch floor Escrow drop on contact
  if (chasingDropIdx >= 0 && distR < 36) {
    w.lootDrops.splice(chasingDropIdx, 1);
    const nextStolen = (w.activeBounty?.rivalStolenCount ?? 0) + 1;
    if (w.activeBounty) {
      w.activeBounty.rivalStolenCount = nextStolen;
    }
    spawnBlastRing(w, e.x, e.y, 44, '#F59E0B', false);
    spawnExplosionParticles(w, e.x, e.y, '#FDE047', 8);
    spawnFloatingText(w, e.x, e.y - 26, 'RIVAL SNATCHED ESCROW!', '#FDE047', 1.16);
    if (w.activeBounty && !w.activeBounty.rivalSnatchChatterSent) {
      w.activeBounty.rivalSnatchChatterSent = true;
      rt.callbacks.onBountyRivalEvent?.({
        event: 'snatched',
        stolenCount: nextStolen,
      });
    }
  }

  // Clean exit once escape timer expires
  if (
    e.rivalEscapeTimer <= 0 &&
    (e.x < abR.minX - 75 || e.x > abR.maxX + 75 || e.y < abR.minY - 55 || e.y > abR.maxY + 55)
  ) {
    const escapedStolen = w.activeBounty?.rivalStolenCount ?? 0;
    spawnFloatingText(w, p.x, abR.minY + 95, 'RIVAL ESCAPED!', '#F87171', 1.2);
    rt.callbacks.onBountyRivalEvent?.({
      event: 'escaped',
      stolenCount: escapedStolen,
    });
    e.pendingRemoval = true;
  }
}
