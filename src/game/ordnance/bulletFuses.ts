/**
 * Fuse-end behaviour per archetype. New detonating projectiles register here.
 */
import { EnemyUnit, EngineWorldState, PlayerBullet } from '../engineState';
import { detonateCryoSpireExpiry } from './cryoOrdnance';
import {
  deployMagnetoVortex,
  detonateFlakAirburst,
  detonateMagmaMortar,
  detonateNapalmCanister,
  detonateSkyMine,
} from './detonations';

export type BulletFuseKind =
  | 'flak'
  | 'napalm'
  | 'skyMine'
  | 'vortex'
  | 'magmaMortar'
  | 'cryoSpire';

/**
 * Classifies a projectile's fuse-end detonation behavior so fuse dispatch uses an
 * explicit registry instead of ad-hoc field checks.
 */
export function resolveBulletFuseKind(b: PlayerBullet): BulletFuseKind | null {
  if (b.isShrapnel) return null;
  if (b.proximityRadius > 0) return 'flak';
  if (b.zoneRadius > 0) return 'napalm';
  if (b.mineTriggerRadius > 0) return 'skyMine';
  if (b.vortexRadius > 0) return 'vortex';
  if (b.slagSplitCount > 0) return 'magmaMortar';
  if (b.spireRadius > 0) return 'cryoSpire';
  return null;
}

type BulletFuseHandler = (
  world: EngineWorldState,
  b: PlayerBullet,
  onKill: (victim: EnemyUnit) => void
) => void;

export const BULLET_FUSE_HANDLERS: Record<BulletFuseKind, BulletFuseHandler> = {
  flak: (world, b, onKill) => detonateFlakAirburst(world, b, -1, false, onKill),
  napalm: (world, b, onKill) => detonateNapalmCanister(world, b, -1, false, onKill),
  skyMine: (world, b, onKill) => detonateSkyMine(world, b, -1, onKill),
  vortex: (world, b, onKill) => deployMagnetoVortex(world, b, -1, onKill),
  magmaMortar: (world, b, onKill) => detonateMagmaMortar(world, b, -1, false, onKill),
  cryoSpire: (world, b, onKill) => detonateCryoSpireExpiry(world, b, onKill),
};
