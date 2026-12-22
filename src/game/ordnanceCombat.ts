/**
 * Public entry point for player ordnance. The implementation lives in `./ordnance/*`.
 */
export { type BulletFuseKind, resolveBulletFuseKind } from './ordnance/bulletFuses';
export { SAW_REHIT_ICD_SEC } from './ordnance/bulletPool';
export { BOUNCE_TRIGGER_ICD_SEC } from './ordnance/bulletTriggers';
export { type EmitCastOptions } from './ordnance/castTypes';
export {
  CHARGE_DURATION_SEC,
  CHARGE_MAX_STACKS,
  DISCHARGE_DAMAGE_MULT,
  DISCHARGE_RADIUS_PX,
  applyChargeStatus,
  triggerChargeDischarge,
} from './ordnance/chargeStatus';
export { applyCorrosiveStatus, triggerCorrosiveContagion } from './ordnance/corrosiveStatus';
export {
  FREEZE_BASE_DURATIONS,
  FREEZE_DR_MULTS,
  FREEZE_DR_WINDOW_SEC,
  FROSTBOUND_DURATION_SEC,
  FROSTBOUND_IMMUNITY_SEC,
  SHATTER_HP_THRESHOLD,
  applyRimeAndShatter,
} from './ordnance/cryoStatus';
export { emitCastNode, updateDelayedMythicCasts } from './ordnance/emitCast';
export { updateFireZonesAndStatus } from './ordnance/enemyStatusTick';
export { fireOverboreVentBurst } from './ordnance/overboreVent';
export { updateSirenDrops } from './ordnance/sirenDrops';
export { updatePlayerBullets } from './ordnance/updateBullets';
export { VORTEX_BOSS_OVERLAP_CAP } from './ordnance/zones';
