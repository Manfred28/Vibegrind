/**
 * Formats combat damage sources and produces concise, high-confidence defeat diagnostics.
 */
import type { StageConfig } from './campaign';
import { BOSS_DISPLAY_NAMES } from './enemies/enemyMeta';
import type { RunStats } from './types';

const ENEMY_AND_HAZARD_NAMES: Record<string, string> = {
  ...BOSS_DISPLAY_NAMES,
  tabby_scout: 'Tabby Scout',
  calico_bomber: 'Calico Bomber',
  siamese_sniper: 'Siamese Sniper',
  spider_skitter: 'Cinder Skitter',
  spider_weaver: 'Silk Weaver',
  spider_fang: 'Crystal Fang',
  magma_lynx: 'Magma Lynx',
  magma_tortie: 'Slag Tortie',
  magma_caracal: 'Cinder Caracal',
  hell_imp: 'Ashen Imp',
  hell_gargoyle: 'Sanctum Gargoyle',
  hell_warlock: 'Crimson Warlock',
  void_sphynx: 'Void Sphynx',
  void_maine_coon: 'Void Maine Coon',
  void_tuxedo: 'Void Tuxedo',
  eldritch_mawcat: 'Eldritch Mawcat',
  eldritch_ocular: 'Ocular Sentinel',
  void_mite: 'Void Mite',
  void_locust: 'Eclipse Locust',
  light_seraph_ragdoll: 'Seraph Ragdoll',
  light_bastion_shorthair: 'Bastion Shorthair',
  light_oracle_birman: 'Oracle Birman',
  treasure_cat: 'Gilded Baron',
  flak_barrage: 'Flak Barrage',
  volatile_elite: 'Volatile Elite Blast',
  'bounty.emp_squall': 'EMP Squall',
  'bounty.twin_link': 'Twin-Link Beam',
  'bounty.eye_of_storm': 'Storm Eye',
  hazard: 'Arena Hazard',
};

function titleCaseToken(raw: string): string {
  return raw
    .replace(/^(bullet_|boss_)/, '')
    .split(/[_\s.]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatDamageSourceName(rawSource: string): string {
  if (!rawSource) return 'Enemy Fire';
  if (ENEMY_AND_HAZARD_NAMES[rawSource]) {
    return ENEMY_AND_HAZARD_NAMES[rawSource];
  }
  const baseKey = rawSource.split('.')[0] ?? rawSource;
  if (ENEMY_AND_HAZARD_NAMES[baseKey]) {
    return ENEMY_AND_HAZARD_NAMES[baseKey];
  }
  return titleCaseToken(baseKey) || 'Enemy Fire';
}

export interface DamageSourceEntry {
  name: string;
  damage: number;
  pct: number;
}

export function getTopDamageSources(
  damageTakenBySource: Record<string, number> | undefined,
  limit = 2
): DamageSourceEntry[] {
  if (!damageTakenBySource) return [];
  const totals = new Map<string, number>();
  let grandTotal = 0;
  for (const [raw, amount] of Object.entries(damageTakenBySource)) {
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const name = formatDamageSourceName(raw);
    totals.set(name, (totals.get(name) ?? 0) + amount);
    grandTotal += amount;
  }
  if (grandTotal <= 0) return [];
  return Array.from(totals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, damage]) => ({
      name,
      damage: Math.round(damage),
      pct: Math.max(1, Math.round((damage / grandTotal) * 100)),
    }));
}

export interface DefeatLoadoutContext {
  weaponItemLevel: number;
  maxHp: number;
  maxShield: number;
  armor: number;
  evasion: number;
  equippedCubeCount: number;
  emptyWeaponSlots: number;
}

/**
 * Returns one concise next step ONLY when the cause of defeat is clearly attributable to
 * a loadout gap (under-levelled weapon, empty sockets, or weak defence). Returns null otherwise.
 */
export function getDefeatNextStep(
  stage: StageConfig,
  stats: RunStats,
  loadout?: DefeatLoadoutContext
): string | null {
  if (!loadout) return null;
  const areaLevel = stats.bountyOutcome?.scaledLevel ?? stage.areaLevel;
  const weaponGap = areaLevel - loadout.weaponItemLevel;

  if (weaponGap >= 5) {
    return `Your weapon (Lv ${loadout.weaponItemLevel}) is behind this stage (Lv ${areaLevel}). Swap or upgrade it in the Hangar.`;
  }

  if (areaLevel >= 8 && loadout.equippedCubeCount === 0) {
    return 'Your Defense Bay has no Power Cubes equipped. Add cubes in the Hangar to raise your survivability.';
  }

  const hitsTaken = stats.hitsTaken ?? 0;
  const hullTaken = stats.damageTakenHull ?? 0;
  const lowMitigation =
    loadout.maxShield <= 0 &&
    loadout.armor < areaLevel * 6 &&
    loadout.evasion < areaLevel * 6;
  if (
    areaLevel >= 10 &&
    lowMitigation &&
    hitsTaken > 0 &&
    hitsTaken <= 6 &&
    hullTaken >= Math.max(70, loadout.maxHp * 0.85)
  ) {
    return 'Hits are cutting straight through your hull. Add Armor, Shield, or Evasion Power Cubes in the Defense Bay.';
  }

  if (areaLevel >= 4 && loadout.emptyWeaponSlots >= 2) {
    return `You have ${loadout.emptyWeaponSlots} empty weapon sockets. Fill them with spare modules in the Hangar.`;
  }

  return null;
}
