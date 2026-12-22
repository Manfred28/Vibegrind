/**
 * Pool acquisition for fire / vortex zones, beams and siren drops.
 */
import type { TriggerBinding } from '../types';
import {
  MAX_FIRE_ZONES,
  MAX_PLAYER_BEAMS,
  MAX_SIREN_DROPS,
  MAX_VORTEX_ZONES,
  WORLD_H,
  WORLD_W,
} from './constants';
import type {
  EvictedZoneExpirePayload,
  FireZone,
  PlayerBeam,
  SirenDrop,
  VortexZone,
  ZoneTriggerTransfer,
} from './ordnanceTypes';
import type { EngineWorldState } from './worldTypes';

export function spawnFireZone(
  world: EngineWorldState,
  x: number,
  y: number,
  radius: number,
  dps: number,
  duration: number,
  overcharged: boolean,
  expireTriggers: TriggerBinding[] = [],
  expireAimAngle = -Math.PI / 2,
  zoneTriggers?: ZoneTriggerTransfer
): EvictedZoneExpirePayload | null {
  let slot: FireZone | null = null;
  let oldestIdx = 0;
  let oldestAge = -1;

  for (let i = 0; i < MAX_FIRE_ZONES; i += 1) {
    const z = world.fireZones[i];
    if (!z.active) {
      slot = z;
      break;
    }
    if (z.age > oldestAge) {
      oldestAge = z.age;
      oldestIdx = i;
    }
  }

  let evicted: EvictedZoneExpirePayload | null = null;
  if (!slot) {
    slot = world.fireZones[oldestIdx];
    if (slot.active && slot.expireTriggers.length > 0) {
      evicted = {
        x: slot.x,
        y: slot.y,
        expireTriggers: slot.expireTriggers,
        expireAimAngle: slot.expireAimAngle,
      };
    }
  }

  slot.active = true;
  slot.x = Math.max(24, Math.min(WORLD_W - 24, x));
  slot.y = Math.max(24, Math.min(WORLD_H - 24, y));
  slot.radius = Math.min(115, Math.max(48, radius));
  slot.dps = dps;
  slot.age = 0;
  slot.duration = duration;
  slot.overcharged = overcharged;
  slot.seed = Math.random() * 100;
  slot.expireTriggers = expireTriggers;
  slot.expireAimAngle = expireAimAngle;
  slot.hitTriggers = zoneTriggers?.hitTriggers ?? [];
  slot.critTriggers = zoneTriggers?.critTriggers ?? [];
  slot.pulseTriggers = zoneTriggers?.pulseTriggers ?? [];
  slot.critChance = zoneTriggers?.critChance ?? 0;
  slot.hitIcdSec = zoneTriggers?.hitIcdSec ?? 0.45;
  slot.hitIcdRemaining = 0.15;
  slot.pulseTimer = 0;
  slot.pulsesFired = zoneTriggers?.initialPulsesFired ?? 0;
  slot.staticChainJumps = zoneTriggers?.staticChainJumps ?? 0;
  slot.staticChainRange = zoneTriggers?.staticChainRange ?? 0;
  slot.staticChainDamageMult = zoneTriggers?.staticChainDamageMult ?? 0;
  slot.staticIcdRemaining = 0.25;
  return evicted;
}

export function spawnVortexZone(
  world: EngineWorldState,
  x: number,
  y: number,
  radius: number,
  dps: number,
  pullSpeed: number,
  bossBonusMult: number,
  duration: number,
  overcharged: boolean,
  expireTriggers: TriggerBinding[] = [],
  expireAimAngle = -Math.PI / 2,
  zoneTriggers?: ZoneTriggerTransfer
): EvictedZoneExpirePayload | null {
  let slot: VortexZone | null = null;
  let oldestIdx = 0;
  let oldestAge = -1;

  for (let i = 0; i < MAX_VORTEX_ZONES; i += 1) {
    const z = world.vortexZones[i];
    if (!z.active) {
      slot = z;
      break;
    }
    if (z.age > oldestAge) {
      oldestAge = z.age;
      oldestIdx = i;
    }
  }

  let evicted: EvictedZoneExpirePayload | null = null;
  if (!slot) {
    slot = world.vortexZones[oldestIdx];
    if (slot.active && slot.expireTriggers.length > 0) {
      evicted = {
        x: slot.x,
        y: slot.y,
        expireTriggers: slot.expireTriggers,
        expireAimAngle: slot.expireAimAngle,
      };
    }
  }

  slot.active = true;
  slot.x = Math.max(48, Math.min(WORLD_W - 48, x));
  slot.y = Math.max(48, Math.min(WORLD_H - 48, y));
  slot.radius = Math.min(112, Math.max(42, radius));
  slot.dps = dps;
  slot.pullSpeed = pullSpeed;
  slot.bossBonusMult = bossBonusMult;
  slot.age = 0;
  slot.duration = duration;
  slot.tickAccum = 0;
  slot.overcharged = overcharged;
  slot.seed = Math.random() * 100;
  slot.expireTriggers = expireTriggers;
  slot.expireAimAngle = expireAimAngle;
  slot.hitTriggers = zoneTriggers?.hitTriggers ?? [];
  slot.critTriggers = zoneTriggers?.critTriggers ?? [];
  slot.pulseTriggers = zoneTriggers?.pulseTriggers ?? [];
  slot.critChance = zoneTriggers?.critChance ?? 0;
  slot.hitIcdSec = zoneTriggers?.hitIcdSec ?? 0.45;
  slot.hitIcdRemaining = 0.15;
  slot.pulseTimer = 0;
  slot.pulsesFired = zoneTriggers?.initialPulsesFired ?? 0;
  slot.staticChainJumps = zoneTriggers?.staticChainJumps ?? 0;
  slot.staticChainRange = zoneTriggers?.staticChainRange ?? 0;
  slot.staticChainDamageMult = zoneTriggers?.staticChainDamageMult ?? 0;
  slot.staticIcdRemaining = 0.25;
  return evicted;
}

export function spawnPlayerBeam(
  world: EngineWorldState,
  ptsX: readonly number[],
  ptsY: readonly number[],
  width: number,
  overcharged: boolean
): void {
  let slot: PlayerBeam | null = null;
  let oldestIdx = 0;
  let oldestAge = -1;
  for (let i = 0; i < MAX_PLAYER_BEAMS; i += 1) {
    const bm = world.playerBeams[i];
    if (!bm.active) {
      slot = bm;
      break;
    }
    if (bm.age > oldestAge) {
      oldestAge = bm.age;
      oldestIdx = i;
    }
  }
  if (!slot) slot = world.playerBeams[oldestIdx];
  const count = Math.min(5, ptsX.length);
  slot.active = true;
  slot.ptCount = count;
  for (let k = 0; k < count; k += 1) {
    slot.ptsX[k] = ptsX[k];
    slot.ptsY[k] = ptsY[k];
  }
  slot.width = width;
  slot.age = 0;
  slot.maxAge = 0.17;
  slot.overcharged = overcharged;
}

export function acquireSirenDrop(world: EngineWorldState): SirenDrop | null {
  for (let i = 0; i < MAX_SIREN_DROPS; i += 1) {
    if (!world.sirenDrops[i].active) {
      return world.sirenDrops[i];
    }
  }
  return null;
}
