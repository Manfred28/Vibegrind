/**
 * Canonical Winghound Application, Balance & Build Version Registry.
 *
 * Versioning policy:
 * - GAME_VERSION: Semantic version synced from `package.json` (`MAJOR.MINOR.PATCH`).
 *   Bump MINOR for new milestones/features (e.g. Shop, Boss Rework, Bounties)
 *   and PATCH for bug fixes / tuning passes.
 * - BALANCE_VERSION: Combat, enemy, loot, and scaling epoch tag used to segment
 *   live telemetry and headless balance runs. Bump whenever gameplay numbers change
 *   so telemetry comparisons never mix pre-patch and post-patch runs.
 * - BUILD_ID: Short git commit SHA (or UTC build stamp when git metadata is absent),
 *   injected at Vite build time.
 */

declare const __WINGHOUND_VERSION__: string | undefined;
declare const __WINGHOUND_BUILD_ID__: string | undefined;
declare const __WINGHOUND_BUILD_TIME__: string | undefined;

export type TelemetryChannel = 'github-pages' | 'aistudio' | 'local' | 'other';

export const GAME_VERSION: string =
  typeof __WINGHOUND_VERSION__ === 'string' && __WINGHOUND_VERSION__.length > 0
    ? __WINGHOUND_VERSION__
    : '1.7.2';

/**
 * Bump whenever combat math, enemy HP/damage, drop weights, or iLvl scaling changes
 * so telemetry dashboards and exports cleanly separate balance iterations.
 */
export const BALANCE_VERSION = '1.7.2';

export const BUILD_ID: string =
  typeof __WINGHOUND_BUILD_ID__ === 'string' && __WINGHOUND_BUILD_ID__.length > 0
    ? __WINGHOUND_BUILD_ID__
    : 'dev';

export const BUILD_TIMESTAMP: string =
  typeof __WINGHOUND_BUILD_TIME__ === 'string' && __WINGHOUND_BUILD_TIME__.length > 0
    ? __WINGHOUND_BUILD_TIME__
    : 'local';

export function detectBuildChannel(): TelemetryChannel {
  const envChannel =
    typeof import.meta !== 'undefined' &&
    typeof (import.meta as { env?: Record<string, string | undefined> }).env
      ?.VITE_BUILD_CHANNEL === 'string'
      ? (import.meta as { env?: Record<string, string | undefined> }).env!
          .VITE_BUILD_CHANNEL!.trim()
      : '';

  if (
    envChannel === 'github-pages' ||
    envChannel === 'aistudio' ||
    envChannel === 'local' ||
    envChannel === 'other'
  ) {
    return envChannel;
  }

  if (typeof window === 'undefined') return 'local';
  const host = window.location.hostname.toLowerCase();
  if (host.endsWith('.github.io')) return 'github-pages';
  if (host.endsWith('.run.app') || host.includes('aistudio')) return 'aistudio';
  if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0') {
    return 'local';
  }
  return 'other';
}

export const VERSION_TAG = `v${GAME_VERSION}`;
export const VERSION_COMPACT = `v${GAME_VERSION} · ${BUILD_ID}`;
export const VERSION_FULL =
  GAME_VERSION === BALANCE_VERSION
    ? `v${GAME_VERSION} (build ${BUILD_ID})`
    : `v${GAME_VERSION} · bal ${BALANCE_VERSION} (build ${BUILD_ID})`;
