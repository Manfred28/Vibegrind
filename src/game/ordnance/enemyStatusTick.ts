/**
 * Per-enemy status decay and damage over time.
 */
import { isBossKind } from '../enemies/enemyMeta';
import { EnemyUnit, EngineWorldState, NAPALM_TICK_INTERVAL, spawnParticle } from '../engineState';
import { FROSTBOUND_IMMUNITY_SEC } from './cryoStatus';
import { dealEnemyDamage } from './enemyDamage';
import {
  burnEnemyInFireZones,
  shockEnemiesInVortexes,
  tickFireZones,
  tickVortexZones,
} from './zones';

/** Counts down every status timer and clears the stacks behind the ones that ran out. */
function decayEnemyStatuses(world: EngineWorldState, e: EnemyUnit, dt: number): void {
  if ((e.retaliationCooldown ?? 0) > 0) {
    e.retaliationCooldown = Math.max(0, (e.retaliationCooldown ?? 0) - dt);
  }
  if (e.scorchedTimer > 0) {
    e.scorchedTimer = Math.max(0, e.scorchedTimer - dt);
    if (Math.random() < dt * 4.5) {
      spawnParticle(
        world,
        e.x + (Math.random() - 0.5) * e.radius * 1.1,
        e.y + (Math.random() - 0.5) * e.radius * 0.9,
        (Math.random() - 0.5) * 18,
        -20 - Math.random() * 18,
        2.0,
        0.26,
        '#F97316',
        0.92
      );
    }
    if (e.scorchedTimer <= 0) {
      e.scorchedBonus = 0;
    }
  }
  if (e.sunderTimer > 0) {
    e.sunderTimer = Math.max(0, e.sunderTimer - dt);
    if (e.sunderTimer <= 0) {
      e.sunderBonus = 0;
    }
  }
  if ((e.fractureTimer ?? 0) > 0) {
    e.fractureTimer = Math.max(0, (e.fractureTimer ?? 0) - dt);
    if (e.fractureTimer <= 0) {
      e.fractureBonus = 0;
    }
  }
  if (e.armorBrokenTimer > 0) {
    e.armorBrokenTimer = Math.max(0, e.armorBrokenTimer - dt);
  }
  if ((e.rimeTimer ?? 0) > 0) {
    e.rimeTimer = Math.max(0, (e.rimeTimer ?? 0) - dt);
    if (Math.random() < dt * 3.5) {
      spawnParticle(
        world,
        e.x + (Math.random() - 0.5) * e.radius * 1.1,
        e.y + (Math.random() - 0.5) * e.radius * 0.9,
        (Math.random() - 0.5) * 18,
        12 + Math.random() * 14,
        2.0,
        0.26,
        '#A5F3FC',
        0.9,
        'ice_crystal'
      );
    }
    if (e.rimeTimer <= 0) {
      e.rimeStacks = 0;
      e.rimeStoredPower = 0;
    }
  }
  // Ice Freeze, Freeze DR, Boss Frostbound & Lightning Charge timers
  const isRegularEnemy = !isBossKind(e.kind) && !e.isMiniboss;
  if (isRegularEnemy) {
    world.metrics.regularEnemySec += dt;
  }
  if ((e.frozenTimer ?? 0) > 0) {
    if (isRegularEnemy) {
      world.metrics.regularFrozenSec += dt;
    }
    e.frozenTimer = Math.max(0, (e.frozenTimer ?? 0) - dt);
    if (Math.random() < dt * 4.0) {
      spawnParticle(
        world,
        e.x + (Math.random() - 0.5) * e.radius * 1.2,
        e.y + (Math.random() - 0.5) * e.radius * 1.1,
        (Math.random() - 0.5) * 12,
        8 + Math.random() * 10,
        2.2,
        0.24,
        '#67E8F9',
        0.92,
        'ice_crystal'
      );
    }
    if (e.frozenTimer <= 0) {
      // Thaw fairness guard: enemy never fires sooner than 0.4s after thawing, and interrupted telegraphs restart
      e.fireCooldown = Math.max(e.fireCooldown, 0.4);
      if (e.telegraphTimer > 0) {
        e.telegraphTimer = 0;
      }
      e.rimeStoredPower = 0;
    }
  }
  if ((e.freezeDrTimer ?? 0) > 0) {
    e.freezeDrTimer = Math.max(0, (e.freezeDrTimer ?? 0) - dt);
    if (e.freezeDrTimer <= 0) {
      e.freezeDrLevel = 0;
    }
  }
  if ((e.frostboundTimer ?? 0) > 0) {
    e.frostboundTimer = Math.max(0, (e.frostboundTimer ?? 0) - dt);
    if (e.frostboundTimer <= 0) {
      e.frostboundImmunityTimer = FROSTBOUND_IMMUNITY_SEC;
    }
  } else if ((e.frostboundImmunityTimer ?? 0) > 0) {
    e.frostboundImmunityTimer = Math.max(0, (e.frostboundImmunityTimer ?? 0) - dt);
  }
  if ((e.chargeTimer ?? 0) > 0) {
    e.chargeTimer = Math.max(0, (e.chargeTimer ?? 0) - dt);
    if (e.chargeTimer <= 0) {
      e.chargeStacks = 0;
    }
  }
  if ((e.corrodedBoilIcd ?? 0) > 0) {
    e.corrodedBoilIcd = Math.max(0, (e.corrodedBoilIcd ?? 0) - dt);
  }
}

/** Incendiary Flare target-sticking Ignite ticks (amplified by Scorched, Sunder & Fracture!) */
function tickIgnite(
  world: EngineWorldState,
  e: EnemyUnit,
  dt: number,
  scorchedMult: number,
  sunderMult: number,
  fractureMult: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  if (e.igniteTimer > 0) {
    e.igniteTimer = Math.max(0, e.igniteTimer - dt);
    e.igniteTickAccum += dt;
    if (Math.random() < dt * 7) {
      spawnParticle(
        world,
        e.x + (Math.random() - 0.5) * e.radius,
        e.y + (Math.random() - 0.5) * e.radius * 0.7,
        (Math.random() - 0.5) * 24,
        -35 - Math.random() * 22,
        2.1,
        0.3,
        '#FB923C',
        0.94
      );
    }
    if (e.igniteTickAccum >= NAPALM_TICK_INTERVAL) {
      e.igniteTickAccum -= NAPALM_TICK_INTERVAL;
      const burnDmg = Math.max(
        1,
        Math.round(e.igniteDps * scorchedMult * sunderMult * fractureMult * NAPALM_TICK_INTERVAL)
      );
      dealEnemyDamage(world, e, burnDmg, 'flare', 0, 'dotZone', false);
      e.hitFlash = Math.max(e.hitFlash, 0.035);
      if (e.hp <= 0) {
        onEnemyDeath(e);
        return;
      }
    }
    if (e.igniteTimer <= 0) {
      e.igniteDps = 0;
      e.igniteTickAccum = 0;
    }
  }
}

/** Corroded stacking Acid DoT (1.45x Armor Melt, Alkahest tick-speed scaling, rising acid bubbles!) */
function tickCorroded(
  world: EngineWorldState,
  e: EnemyUnit,
  dt: number,
  sunderMult: number,
  fractureMult: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  if ((e.corrodedTimer ?? 0) > 0 && (e.corrodedStacks ?? 0) > 0) {
    e.corrodedTimer = Math.max(0, (e.corrodedTimer ?? 0) - dt);
    const tickInterval = NAPALM_TICK_INTERVAL / (1 + Math.max(0, e.corrodedTickSpeedMult ?? 0));
    e.corrodedTickAccum = (e.corrodedTickAccum ?? 0) + dt;
    if (Math.random() < dt * (4 + (e.corrodedStacks ?? 1) * 1.4)) {
      spawnParticle(
        world,
        e.x + (Math.random() - 0.5) * e.radius * 1.1,
        e.y + (Math.random() - 0.5) * e.radius * 0.85,
        (Math.random() - 0.5) * 22,
        -28 - Math.random() * 22,
        2.2 + Math.random() * 1.1,
        0.3,
        Math.random() < 0.55 ? '#A3E635' : '#4ADE80',
        0.93,
        'acid_bubble'
      );
    }
    if (e.corrodedTickAccum >= tickInterval) {
      e.corrodedTickAccum -= tickInterval;
      const stacks = Math.max(1, Math.min(5, e.corrodedStacks ?? 1));
      const stackScale = 1 + (stacks - 1) * 0.3;
      const acidDmg = Math.max(
        1,
        Math.round((e.corrodedDps ?? 8) * stackScale * sunderMult * fractureMult * NAPALM_TICK_INTERVAL)
      );
      dealEnemyDamage(world, e, acidDmg, 'vitriol', 0, 'dotZone', false, 1.45);
      e.hitFlash = Math.max(e.hitFlash, 0.035);
      if (e.hp <= 0) {
        onEnemyDeath(e);
        return;
      }
    }
    if ((e.corrodedTimer ?? 0) <= 0) {
      e.corrodedStacks = 0;
      e.corrodedDps = 0;
      e.corrodedTickAccum = 0;
      e.corrodedTickSpeedMult = 0;
    }
  }
}

export function tickEnemyStatuses(
  world: EngineWorldState,
  dt: number,
  anyActiveFireZone: boolean,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const targets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
  for (let i = targets.length - 1; i >= 0; i -= 1) {
    const e = targets[i];
    if (!e || e.hp <= 0) continue;

    // Read before the decay below so a status still counts on the tick it expires.
    const scorchedMult = e.scorchedTimer > 0 ? 1 + e.scorchedBonus : 1;
    const sunderMult = e.sunderTimer > 0 ? 1 + e.sunderBonus : 1;
    const fractureMult = (e.fractureTimer ?? 0) > 0 ? 1 + (e.fractureBonus ?? 0) : 1;
    decayEnemyStatuses(world, e, dt);

    tickIgnite(world, e, dt, scorchedMult, sunderMult, fractureMult, onEnemyDeath);
    if (e.hp <= 0) continue;
    tickCorroded(world, e, dt, sunderMult, fractureMult, onEnemyDeath);
    if (e.hp <= 0) continue;
    if (anyActiveFireZone) {
      burnEnemyInFireZones(world, e, dt, scorchedMult, sunderMult, fractureMult, onEnemyDeath);
    }
  }
}

/**
 * Advances lingering Napalm fire zones, Magneto-Snare vortex gravity fields and every enemy's
 * damage-over-time statuses. Overlapping zones are dampened per enemy (100% + 30% + 15%, capped).
 */
export function updateFireZonesAndStatus(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const anyActiveFireZone = tickFireZones(world, dt, onEnemyDeath);
  if (tickVortexZones(world, dt, onEnemyDeath)) {
    shockEnemiesInVortexes(world, dt, onEnemyDeath);
  }
  tickEnemyStatuses(world, dt, anyActiveFireZone, onEnemyDeath);
}
