/**
 * Types shared by the cast emitters.
 */
import { EnemyUnit } from '../engineState';
import type { CastNode, TriggerBinding } from '../types';

export interface EmitCastOptions {
  damageScale?: number;
  suppressTriggers?: boolean;
  isGhost?: boolean;
  singleShotOnly?: boolean;
  skipRippleQueue?: boolean;
  rootShotId?: number;
}

/** A `CastNode` with player state (stillness, relics, aspects) and volley options already applied. */
export interface ResolvedCast {
  node: CastNode;
  originX: number;
  originY: number;
  baseAngle: number;
  ignoreEnemyId: number;
  onEnemyDeath?: (e: EnemyUnit) => void;
  /** Projectiles asked for before pool and per-archetype caps. */
  requested: number;
  totalSpreadRad: number;
  fanFloorScale: number;
  conditionalDmgMult: number;
  resolvedCritChance: number;
  effectiveCritMult: number;
  /** Empty when the cast suppresses triggers (mythic echoes). */
  effectiveTriggers: TriggerBinding[];
  resolvedArmorShred: number;
  resolvedRootShotId: number;
  isGhost: boolean;
}
