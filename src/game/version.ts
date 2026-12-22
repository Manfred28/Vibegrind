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
    : '1.17.0';

/**
 * Bump whenever combat math, enemy HP/damage, drop weights, or iLvl scaling changes
 * so telemetry dashboards and exports cleanly separate balance iterations.
 */
export const BALANCE_VERSION = '1.18.3';

/**
 * Hard lower bound for eligible balance telemetry. Any live or local playtest log
 * with a `balanceVersion` below this floor (or missing/diagnostic) is disregarded
 * during admin pulls, summaries, and exports so obsolete pre-patch data never
 * pollutes balance audits (older legacy runs remain accessible via the opt-in toggle).
 */
export const MIN_VALID_TELEMETRY_VERSION = '1.17.0';

const STRICT_SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)$/;

export function parseSemver(version: unknown): [number, number, number] | null {
  if (typeof version !== 'string') return null;
  const match = STRICT_SEMVER_RE.exec(version.trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa && !pb) return a.localeCompare(b);
  if (!pa) return -1;
  if (!pb) return 1;
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

export function isTelemetryVersionEligible(
  balanceVersion: unknown,
  minVersion: string = MIN_VALID_TELEMETRY_VERSION
): boolean {
  if (typeof balanceVersion !== 'string') return false;
  if (!parseSemver(balanceVersion)) return false;
  return compareSemver(balanceVersion, minVersion) >= 0;
}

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

/**
 * Returns true only in local development (or when explicitly opted in via
 * `VITE_ENABLE_DEV_SANDBOX=true`) so public builds never expose act-skip and
 * gear-granting sandbox controls to regular players.
 */
export function isDevSandboxEnabled(): boolean {
  const env =
    typeof import.meta !== 'undefined'
      ? (import.meta as { env?: Record<string, string | boolean | undefined> }).env
      : undefined;
  if (env?.VITE_ENABLE_DEV_SANDBOX === 'true') return true;
  if (env?.VITE_ENABLE_DEV_SANDBOX === 'false') return false;
  if (env?.DEV === true) {
    return detectBuildChannel() === 'local';
  }
  return false;
}

export const VERSION_TAG = `v${GAME_VERSION}`;
export const VERSION_COMPACT = `v${GAME_VERSION} · ${BUILD_ID}`;
export const VERSION_FULL =
  GAME_VERSION === BALANCE_VERSION
    ? `v${GAME_VERSION} (build ${BUILD_ID})`
    : `v${GAME_VERSION} · bal ${BALANCE_VERSION} (build ${BUILD_ID})`;
