/**
 * Napalm fire zones and Magneto-Snare vortices.
 */
import { isBossKind } from '../enemies/enemyMeta';
import {
  EnemyUnit,
  EngineWorldState,
  MAX_FIRE_ZONES,
  MAX_VORTEX_ZONES,
  NAPALM_OVERLAP_CAP,
  NAPALM_TICK_INTERVAL,
  VORTEX_TICK_INTERVAL,
  findNearestEnemy,
  spawnBlastRing,
  spawnExplosionParticles,
  spawnParticle,
} from '../engineState';
import type { FireZone, VortexZone } from '../engineState';
import { fireZoneExpireTriggers } from './bulletTriggers';
import { triggerStaticCoilArcs } from './chargeStatus';
import { fireTriggerPayload } from './emitCast';
import { dealEnemyDamage, shouldFireTriggerOnEnemy } from './enemyDamage';

// See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
/** Single-target Boss overlap cap for Magneto-Snare vortices (swarms retain full 1.45× cap & pull). */
export const VORTEX_BOSS_OVERLAP_CAP = 1.15;

/**
 * Advances lingering Napalm fire zones, Magneto-Snare vortex gravity fields, and target-sticking Flare Ignite DoTs.
 * Enforces the dampened overlap formula per enemy for Napalm (100% + 30% + 15%, capped at 1.45×)
 * and smooth non-boss gravity grouping + Boss Crush Pulse (+20%) for Magneto-Snare vortices.
 */
const ZONE_TRIGGER_PROC_COEFF = 0.22;

const ZONE_TRIGGER_ICD_SEC = 0.45;

/** Pulse Relay (onTimer) triggers carried by an active zone. */
function tickZonePulseRelay(
  world: EngineWorldState,
  zone: FireZone | VortexZone,
  dt: number,
  color: string,
  ringScale: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  if (zone.pulseTriggers.length > 0) {
    const firstTrig = zone.pulseTriggers[0];
    const maxPulses = firstTrig.maxPulses ?? 3;
    const interval = firstTrig.zonePulseIntervalSec ?? 0.75;
    if (zone.pulsesFired < maxPulses) {
      zone.pulseTimer += dt;
      if (zone.pulseTimer >= interval) {
        zone.pulseTimer -= interval;
        zone.pulsesFired += 1;
        const target = findNearestEnemy(world, zone.x, zone.y, -1);
        const aimA = target ? Math.atan2(target.y - zone.y, target.x - zone.x) : zone.expireAimAngle;
        for (const trig of zone.pulseTriggers) {
          fireTriggerPayload(world, trig, zone.x, zone.y, aimA, -1, onEnemyDeath);
        }
        spawnBlastRing(world, zone.x, zone.y, zone.radius * ringScale, color, true);
        spawnExplosionParticles(world, zone.x, zone.y, color, 5);
      }
    }
  }
}

/** On-Hit / On-Crit triggers carried by a zone, at a reduced proc rate behind an internal cooldown. */
function rollZoneTriggers(
  world: EngineWorldState,
  e: EnemyUnit,
  zone: FireZone | VortexZone,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  if (Math.random() >= ZONE_TRIGGER_PROC_COEFF || !shouldFireTriggerOnEnemy(world, e)) return;
  zone.hitIcdRemaining = zone.hitIcdSec || ZONE_TRIGGER_ICD_SEC;
  const aimA = Math.atan2(e.y - zone.y, e.x - zone.x);
  for (const trig of zone.hitTriggers) {
    fireTriggerPayload(world, trig, zone.x, zone.y, aimA, -1, onEnemyDeath);
  }
  if (
    zone.critTriggers.length > 0 &&
    zone.critChance > 0 &&
    Math.random() < zone.critChance
  ) {
    for (const trig of zone.critTriggers) {
      fireTriggerPayload(world, trig, zone.x, zone.y, aimA, -1, onEnemyDeath);
    }
  }
}

/** Ages Napalm fire zones. Returns whether any is still burning. */
export function tickFireZones(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void
): boolean {
  let anyActiveZone = false;
  for (let i = 0; i < MAX_FIRE_ZONES; i += 1) {
    const z = world.fireZones[i];
    if (!z.active) continue;
    z.age += dt;
    if (z.hitIcdRemaining > 0) {
      z.hitIcdRemaining = Math.max(0, z.hitIcdRemaining - dt);
    }
    if (z.staticIcdRemaining > 0) {
      z.staticIcdRemaining = Math.max(0, z.staticIcdRemaining - dt);
    }
    if (z.age >= z.duration) {
      z.active = false;
      z.hitTriggers = [];
      z.critTriggers = [];
      z.pulseTriggers = [];
      if (z.expireTriggers.length > 0) {
        const pending = z.expireTriggers;
        z.expireTriggers = [];
        fireZoneExpireTriggers(
          world,
          z.x,
          z.y,
          z.expireAimAngle,
          pending,
          '#FB923C',
          z.radius * 0.68,
          onEnemyDeath
        );
      }
      continue;
    }
    anyActiveZone = true;

    // Pulse Relay ticking inside active Napalm Fire Zones
    tickZonePulseRelay(world, z, dt, '#F5B041', 0.52, onEnemyDeath);

    // Occasional quiet rising ember spark inside zone
    if (Math.random() < dt * 4.5) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * z.radius * 0.85;
      spawnParticle(
        world,
        z.x + Math.cos(a) * r,
        z.y + Math.sin(a) * r,
        (Math.random() - 0.5) * 18,
        -26 - Math.random() * 24,
        1.9,
        0.38,
        z.overcharged ? 'rgba(52, 211, 153, 0.7)' : 'rgba(251, 191, 36, 0.65)',
        0.96
      );
    }
  }
  return anyActiveZone;
}

/** Ages Magneto-Snare zones and pulls non-boss enemies in. Returns whether any is still active. */
export function tickVortexZones(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void
): boolean {
  let anyActiveVortex = false;
  for (let i = 0; i < MAX_VORTEX_ZONES; i += 1) {
    const vz = world.vortexZones[i];
    if (!vz.active) continue;
    vz.age += dt;
    if (vz.hitIcdRemaining > 0) {
      vz.hitIcdRemaining = Math.max(0, vz.hitIcdRemaining - dt);
    }
    if (vz.staticIcdRemaining > 0) {
      vz.staticIcdRemaining = Math.max(0, vz.staticIcdRemaining - dt);
    }
    if (vz.age >= vz.duration) {
      vz.active = false;
      vz.hitTriggers = [];
      vz.critTriggers = [];
      vz.pulseTriggers = [];
      if (vz.expireTriggers.length > 0) {
        const pending = vz.expireTriggers;
        vz.expireTriggers = [];
        fireZoneExpireTriggers(
          world,
          vz.x,
          vz.y,
          vz.expireAimAngle,
          pending,
          '#38BDF8',
          vz.radius * 0.78,
          onEnemyDeath
        );
      }
      continue;
    }
    anyActiveVortex = true;

    // Pulse Relay ticking inside active Magneto-Snare Vortex Zones
    tickZonePulseRelay(world, vz, dt, '#7DD3FC', 0.56, onEnemyDeath);

    // Subtle inward magnetic coil spark
    if (Math.random() < dt * 5) {
      const a = Math.random() * Math.PI * 2;
      const r = vz.radius * (0.55 + Math.random() * 0.4);
      const px = vz.x + Math.cos(a) * r;
      const py = vz.y + Math.sin(a) * r;
      spawnParticle(
        world,
        px,
        py,
        -Math.cos(a) * 52 - Math.sin(a) * 32,
        -Math.sin(a) * 52 + Math.cos(a) * 32,
        1.8,
        0.32,
        vz.overcharged ? 'rgba(110, 231, 183, 0.72)' : 'rgba(125, 211, 252, 0.72)',
        0.95
      );
    }

    // Smooth gravity pull on non-boss enemies inside radius (Gilded Baron is immune to vortex CC)
    for (let ei = world.enemies.length - 1; ei >= 0; ei -= 1) {
      const e = world.enemies[ei];
      if (
        !e ||
        e.hp <= 0 ||
        e.kind === 'treasure_cat' ||
        isBossKind(e.kind)
      ) {
        continue;
      }
      const dx = vz.x - e.x;
      const dy = vz.y - e.y;
      const hitR = vz.radius + e.radius * 0.5;
      const d2 = dx * dx + dy * dy;
      if (d2 <= hitR * hitR && d2 > 196) {
        const dist = Math.sqrt(d2);
        const pullFactor = 0.45 + 0.55 * Math.min(1, dist / vz.radius);
        const step = Math.min(dist - 12, vz.pullSpeed * pullFactor * dt);
        const abV = world.arenaBounds;
        e.x = Math.max(abV.minX + 28, Math.min(abV.maxX - 28, e.x + (dx / dist) * step));
        e.y = Math.max(abV.minY + 28, Math.min(abV.maxY - 28, e.y + (dy / dist) * step));
      }
    }
  }
  return anyActiveVortex;
}

/**
 * Dampened magnetic shock ticks (+bossBonusMult Crush Pulse vs bosses). A per-enemy accumulator
 * keeps staggered vortices from multiplying the tick frequency.
 */
export function shockEnemiesInVortexes(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const vortexDotTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
  for (let ei = vortexDotTargets.length - 1; ei >= 0; ei -= 1) {
    const e = vortexDotTargets[ei];
    if (!e || e.hp <= 0) continue;
    e.vortexTickAccum = (e.vortexTickAccum ?? 0) + dt;
    if (e.vortexTickAccum < VORTEX_TICK_INTERVAL) continue;
    e.vortexTickAccum -= VORTEX_TICK_INTERVAL;

    let top1 = 0;
    let top2 = 0;
    let top3 = 0;
    let procZone: (typeof world.vortexZones)[number] | null = null;
    let staticZone: (typeof world.vortexZones)[number] | null = null;
    for (let vi = 0; vi < MAX_VORTEX_ZONES; vi += 1) {
      const vz = world.vortexZones[vi];
      if (!vz.active) continue;
      const dx = e.x - vz.x;
      const dy = e.y - vz.y;
      const hitR = vz.radius + e.radius * 0.55;
      if (dx * dx + dy * dy <= hitR * hitR) {
        if (
          !procZone &&
          vz.hitIcdRemaining <= 0 &&
          (vz.hitTriggers.length > 0 || vz.critTriggers.length > 0)
        ) {
          procZone = vz;
        }
        if (!staticZone && vz.staticChainJumps > 0 && vz.staticIcdRemaining <= 0) {
          staticZone = vz;
        }
        const isActBoss = isBossKind(e.kind);
        const bossMult = isActBoss ? 1 + vz.bossBonusMult : 1;
        const d = vz.dps * bossMult;
        if (d >= top1) {
          top3 = top2;
          top2 = top1;
          top1 = d;
        } else if (d >= top2) {
          top3 = top2;
          top2 = d;
        } else if (d > top3) {
          top3 = d;
        }
      }
    }
    if (top1 > 0) {
      const sunderMult = e.sunderTimer > 0 ? 1 + e.sunderBonus : 1;
      const isBossTarget = isBossKind(e.kind);
      // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
      const overlapDps = isBossTarget
        ? Math.min(top1 * VORTEX_BOSS_OVERLAP_CAP, top1 + top2 * 0.15)
        : Math.min(top1 * NAPALM_OVERLAP_CAP, top1 + top2 * 0.3 + top3 * 0.15);
      const effectiveDps = overlapDps * sunderMult;
      const tickDmg = Math.max(1, Math.round(effectiveDps * VORTEX_TICK_INTERVAL));
      dealEnemyDamage(world, e, tickDmg, 'vortex', 0, 'dotZone', false);
      e.hitFlash = Math.max(e.hitFlash, 0.035);

      if (staticZone && e.hp > 0) {
        staticZone.staticIcdRemaining = 0.5;
        triggerStaticCoilArcs(
          world,
          e,
          Math.max(4, Math.round(tickDmg * 1.45)),
          staticZone.staticChainJumps,
          staticZone.staticChainRange,
          staticZone.staticChainDamageMult,
          'vortex',
          0,
          staticZone.overcharged,
          onEnemyDeath
        );
      }

      if (procZone) rollZoneTriggers(world, e, procZone, onEnemyDeath);

      if (e.hp <= 0) {
        onEnemyDeath(e);
      }
    }
  }
}

/** Napalm Lingering Fire Zone ticks with dampened overlap (amplified by Scorched & Sunder!) */
export function burnEnemyInFireZones(
  world: EngineWorldState,
  e: EnemyUnit,
  dt: number,
  scorchedMult: number,
  sunderMult: number,
  fractureMult: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  e.napalmTickAccum += dt;
  if (e.napalmTickAccum >= NAPALM_TICK_INTERVAL) {
    e.napalmTickAccum -= NAPALM_TICK_INTERVAL;
    let top1 = 0;
    let top2 = 0;
    let top3 = 0;
    let procZone: (typeof world.fireZones)[number] | null = null;
    let staticZone: (typeof world.fireZones)[number] | null = null;

    for (let zi = 0; zi < MAX_FIRE_ZONES; zi += 1) {
      const z = world.fireZones[zi];
      if (!z.active) continue;
      const dx = e.x - z.x;
      const dy = e.y - z.y;
      const hitR = z.radius + e.radius * 0.6;
      if (dx * dx + dy * dy <= hitR * hitR) {
        if (
          !procZone &&
          z.hitIcdRemaining <= 0 &&
          (z.hitTriggers.length > 0 || z.critTriggers.length > 0)
        ) {
          procZone = z;
        }
        if (!staticZone && z.staticChainJumps > 0 && z.staticIcdRemaining <= 0) {
          staticZone = z;
        }
        const d = z.dps;
        if (d >= top1) {
          top3 = top2;
          top2 = top1;
          top1 = d;
        } else if (d >= top2) {
          top3 = top2;
          top2 = d;
        } else if (d > top3) {
          top3 = d;
        }
      }
    }

    if (top1 > 0) {
      const effectiveDps =
        Math.min(top1 * NAPALM_OVERLAP_CAP, top1 + top2 * 0.3 + top3 * 0.15) *
        scorchedMult *
        sunderMult *
        fractureMult;
      const zoneDmg = Math.max(1, Math.round(effectiveDps * NAPALM_TICK_INTERVAL));
      dealEnemyDamage(world, e, zoneDmg, 'napalm', 0, 'dotZone', false);
      e.hitFlash = Math.max(e.hitFlash, 0.035);

      // Electrified Napalm: Static Coil periodically discharges non-triggering arcs from burning foes!
      if (staticZone && e.hp > 0) {
        staticZone.staticIcdRemaining = 0.5;
        triggerStaticCoilArcs(
          world,
          e,
          Math.max(4, Math.round(zoneDmg * 1.45)),
          staticZone.staticChainJumps,
          staticZone.staticChainRange,
          staticZone.staticChainDamageMult,
          'napalm',
          0,
          staticZone.overcharged,
          onEnemyDeath
        );
      }

      if (procZone) rollZoneTriggers(world, e, procZone, onEnemyDeath);

      if (e.hp <= 0) {
        onEnemyDeath(e);
      }
    }
  }
}
