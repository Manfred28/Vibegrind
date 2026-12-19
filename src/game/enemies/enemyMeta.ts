/**
 * Pure, import-free enemy metadata (Brief 05 / R1). Lives outside `enemyRegistry` so that
 * progression, radio chatter, bounties and combat code can ask "is this a boss?" or
 * "what is this boss called?" without importing every archetype handler (import cycles).
 *
 * When adding a boss: add it to BOSS_KINDS and BOSS_DISPLAY_NAMES, set `isBoss: true` on its
 * handler, and the registry test (`enemyMeta.test.ts`) keeps the two in sync.
 */
import type { EnemyKind } from '../engineState';

export const BOSS_KINDS = [
  'boss_zeppelin',
  'boss_arachne',
  'boss_ignis',
  'boss_purrdition',
  'boss_nyx_void',
  'boss_maw_leviathan',
  'boss_solarius_light',
  'boss_vault_king',
  'boss_rook',
] as const satisfies readonly EnemyKind[];

export type BossKind = (typeof BOSS_KINDS)[number];

const BOSS_KIND_SET: ReadonlySet<EnemyKind> = new Set<EnemyKind>(BOSS_KINDS);

/** True for the 8 true bosses (Act bosses, Nyx, Charybdis, Solarius, Bullion). Not minibosses. */
export function isBossKind(kind: EnemyKind): kind is BossKind {
  return BOSS_KIND_SET.has(kind);
}

/** Canonical display names (Void-Touched prefix and Solarius aspect are applied by callers). */
export const BOSS_DISPLAY_NAMES: Record<BossKind, string> = {
  boss_zeppelin: 'Baron von Whiskers',
  boss_arachne: 'Arachne von Silk',
  boss_ignis: 'Ignis von Vulcan',
  boss_purrdition: 'Lord Purr-dition',
  boss_nyx_void: 'Arch-Baroness Nyx',
  boss_maw_leviathan: 'Leviathan-Cat Charybdis',
  boss_solarius_light: 'Arch-Seraph Solarius',
  boss_vault_king: 'Grand Sovereign Bullion',
  boss_rook: 'Rook Calloway',
};

/** Act 1–4 bosses that come back as Void-Touched (Tier 2) variants and take the prefix. */
export const VOID_TOUCHED_PREFIX_BOSSES: ReadonlySet<BossKind> = new Set<BossKind>([
  'boss_zeppelin',
  'boss_arachne',
  'boss_ignis',
  'boss_purrdition',
]);
