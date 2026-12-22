/**
 * Arena dimensions, pool caps and tick intervals shared by simulation and rendering.
 */

export const WORLD_W = 1280;

export const WORLD_H = 720;

export const PLAYER_BULLET_CAP = 2000;

export const ENEMY_BULLET_CAP = 1200;

export const PARTICLE_CAP = 1000;

export const FLOATING_TEXT_CAP = 70;

export const MAX_FIRE_ZONES = 24;

export const MAX_VORTEX_ZONES = 6;

export const MAX_ACTIVE_MINES = 18;

export const MAX_ARC_BOLTS = 44;

export const MAX_BLAST_RINGS = 24;

export const MAX_PLAYER_BEAMS = 24;

export const MAX_SIREN_DROPS = 18;

export const MAX_WEB_SLOW_ZONES = 6;

export const NAPALM_TICK_INTERVAL = 0.25;

export const VORTEX_TICK_INTERVAL = 0.3;

export const NAPALM_OVERLAP_CAP = 1.45;

export const MAX_SPAWNS_PER_FRAME = 140;

/** Brief silent arrival beat (~1.2s) on a boss's first-ever encounter so dialogue reads cleanly before firing begins. */
export const BOSS_INTRO_HOLD_SEC = 1.2;

export const CELL_SIZE = 64;

export const GRID_COLS = Math.ceil(WORLD_W / CELL_SIZE);

export const GRID_ROWS = Math.ceil(WORLD_H / CELL_SIZE);
