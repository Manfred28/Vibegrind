import {
  CompiledMawBonuses,
  DefenseGridState,
  MawProgressState,
  MawUpgradeId,
  MawUpgradeTrackId,
  WeaponSpecialtyId,
} from './types';

export const MAW_UNLOCK_STAGE_ID = 'dark-50';
export const MAW_VOID_INVERSION_DEPTH = 10;
export const MAW_BOSS_DEPTH_INTERVAL = 5;
export const MAW_BASE_AREA_LEVEL = 91;
export const MAW_SHARD_DEPTH_GROWTH = 1.16;
export const MAW_MAX_DROP_WINCH_RANK = 12; // Allows buying up to M-60 starting depth

export const MAW_ALTAR_BACKDROP_URL =
  './src/assets/images/maw_altar_backdrop_1796812374965.jpg';
export const MAW_CHARYBDIS_PORTRAIT_URL =
  './src/assets/images/portrait_charybdis_maw_1796833547109.jpg';
export const MAW_VOID_INVERSION_BANNER_URL =
  './src/assets/images/maw_void_inversion_banner_1796833543818.jpg';

export interface MawTauntTierSpec {
  tier: 0 | 1 | 2 | 3;
  label: string;
  enemyHpMult: number;
  enemyAtkMult: number;
  shardMult: number;
  orbBonusChance: number;
  summary: string;
}

export const MAW_TAUNT_TIERS: Record<0 | 1 | 2 | 3, MawTauntTierSpec> = {
  0: {
    tier: 0,
    label: 'Standard',
    enemyHpMult: 1.0,
    enemyAtkMult: 1.0,
    shardMult: 1.0,
    orbBonusChance: 0,
    summary: 'Baseline threat · 1× Shards',
  },
  1: {
    tier: 1,
    label: 'Taunt I',
    enemyHpMult: 1.15,
    enemyAtkMult: 1.15,
    shardMult: 1.3,
    orbBonusChance: 0.08,
    summary: '+15% Enemy HP & Atk · +30% Shards · +8% Orb',
  },
  2: {
    tier: 2,
    label: 'Taunt II',
    enemyHpMult: 1.3,
    enemyAtkMult: 1.3,
    shardMult: 1.65,
    orbBonusChance: 0.16,
    summary: '+30% Enemy HP & Atk · +65% Shards · +16% Orb',
  },
  3: {
    tier: 3,
    label: 'Taunt III',
    enemyHpMult: 1.45,
    enemyAtkMult: 1.45,
    shardMult: 2.1,
    orbBonusChance: 0.25,
    summary: '+45% Enemy HP & Atk · +110% Shards · +25% Orb',
  },
};

export interface MawUpgradeSpec {
  id: MawUpgradeId;
  track: MawUpgradeTrackId;
  name: string;
  kind: 'milestone' | 'blueprint' | 'stat';
  maxRank: number;
  /** Minimum bestClearedDepth required to unlock rank 1 (Drop-Winch uses dynamic per-rank gating). */
  requiredDepth: number;
  /** Optional prerequisite upgrade ID that must be rank >= 1. */
  prerequisiteId?: MawUpgradeId;
  /** Base Abyssal Shard cost for Rank 1. */
  baseCost: number;
  /** Exponential cost growth multiplier per rank (steep so upper ranks require pushing deeper). */
  costGrowth: number;
  /** Optional specialized chassis unlocked by this blueprint. */
  unlocksSpecialty?: WeaponSpecialtyId;
  shortTag: string;
  description: string;
  formatRankEffect: (rank: number) => string;
}

export const MAW_TRACK_META: Record<
  MawUpgradeTrackId,
  { id: MawUpgradeTrackId; label: string; subtitle: string; accentHex: string }
> = {
  bulkhead: {
    id: 'bulkhead',
    label: 'Airframe Bulkhead',
    subtitle: '3×4 & 4×4 Core, Hull, Shield & Synergy',
    accentHex: '#38BDF8',
  },
  foundry: {
    id: 'foundry',
    label: 'Ordnance Foundry',
    subtitle: 'All 4 Chassis Blueprints, Dmg & Lag Grace',
    accentHex: '#F59E0B',
  },
  hunt: {
    id: 'hunt',
    label: 'Hunt & Spoils',
    subtitle: 'Bounty Overclock, Retries, Dispatch, Barons & Orbs',
    accentHex: '#C084FC',
  },
  descent: {
    id: 'descent',
    label: 'Abyssal Descent',
    subtitle: 'Drop-Winch floors, Shards, Taunt & Compass',
    accentHex: '#F5C563',
  },
};

export const MAW_TRACK_ORDER: MawUpgradeTrackId[] = [
  'descent',
  'bulkhead',
  'foundry',
  'hunt',
];

export const MAW_UPGRADE_SPECS: Record<MawUpgradeId, MawUpgradeSpec> = {
  // ================= TRACK I: AIRFRAME BULKHEAD =================
  bulkhead_3x4: {
    id: 'bulkhead_3x4',
    track: 'bulkhead',
    name: 'Wing-Root Bulkhead (3×4)',
    kind: 'milestone',
    maxRank: 1,
    requiredDepth: 5,
    baseCost: 140,
    costGrowth: 1,
    shortTag: '12 Bays',
    description: 'Expands Defense Core to 3×4 (12 bays, 2 interior). Keeps existing cube placements.',
    formatRankEffect: (r) => (r >= 1 ? '3×4 Core (12 bays)' : '3×3 Core (9 bays)'),
  },
  bulkhead_4x4: {
    id: 'bulkhead_4x4',
    track: 'bulkhead',
    name: 'Dreadnought Bulkhead (4×4)',
    kind: 'milestone',
    maxRank: 1,
    requiredDepth: 15,
    prerequisiteId: 'bulkhead_3x4',
    baseCost: 1200,
    costGrowth: 1,
    shortTag: '16 Bays',
    description: 'Expands Defense Core to full 4×4 (16 bays, 4 interior) for deep Maw & Eternal Light.',
    formatRankEffect: (r) => (r >= 1 ? '4×4 Core (16 bays)' : '3×4 Core (12 bays)'),
  },
  hull_plating: {
    id: 'hull_plating',
    track: 'bulkhead',
    name: 'Riveted Hull Plating',
    kind: 'stat',
    maxRank: 10,
    requiredDepth: 0,
    baseCost: 35,
    costGrowth: 2.15,
    shortTag: '+5% Hull/Arm',
    description: '+5% Max Hull & Armor per rank (up to +50%).',
    formatRankEffect: (r) => `+${r * 5}% Max Hull & Armor`,
  },
  aether_capacitor: {
    id: 'aether_capacitor',
    track: 'bulkhead',
    name: 'Aether Capacitor Tuning',
    kind: 'stat',
    maxRank: 10,
    requiredDepth: 0,
    baseCost: 35,
    costGrowth: 2.15,
    shortTag: '+5% ES/Eva',
    description: '+5% Shield & Evasion and -0.05s Shield recharge delay per rank.',
    formatRankEffect: (r) =>
      `+${r * 5}% Shield & Eva · -${(r * 0.05).toFixed(2)}s Delay`,
  },
  synergy_conduit: {
    id: 'synergy_conduit',
    track: 'bulkhead',
    name: 'Synergy Conduit Amplifier',
    kind: 'stat',
    maxRank: 5,
    requiredDepth: 10,
    baseCost: 340,
    costGrowth: 2.3,
    shortTag: '+8% Synergy',
    description: '+8% Power Cube spatial synergy potency per rank (up to +40%).',
    formatRankEffect: (r) => `+${r * 8}% Synergy Potency`,
  },

  // ================= TRACK II: ORDNANCE FOUNDRY =================
  blueprint_heavy_ten_bore: {
    id: 'blueprint_heavy_ten_bore',
    track: 'foundry',
    name: 'Dreadnought Ten-Bore',
    kind: 'blueprint',
    maxRank: 1,
    requiredDepth: 5,
    baseCost: 1250,
    costGrowth: 1,
    unlocksSpecialty: 'heavy_ten_bore',
    shortTag: '10-Slot Heavy',
    description:
      '10-slot heavy chassis (-20% trigger cast drag, heavy base cadence). Drops from Charybdis & Eternal Light.',
    formatRankEffect: (r) =>
      r >= 1 ? 'Unlocked · Maw Boss & Eternal Light pool' : 'Blueprint locked',
  },
  blueprint_thermal_igniter: {
    id: 'blueprint_thermal_igniter',
    track: 'foundry',
    name: 'Furnace-Core Igniter',
    kind: 'blueprint',
    maxRank: 1,
    requiredDepth: 5,
    baseCost: 1250,
    costGrowth: 1,
    unlocksSpecialty: 'thermal_igniter',
    shortTag: '9-Slot Burn',
    description:
      'Thermal chassis (primary hits ignite, +Burn/Scorch, +dmg vs Burning). Drops from Charybdis & Eternal Light.',
    formatRankEffect: (r) =>
      r >= 1 ? 'Unlocked · Maw Boss & Eternal Light pool' : 'Blueprint locked',
  },
  blueprint_blast_broadhead: {
    id: 'blueprint_blast_broadhead',
    track: 'foundry',
    name: 'Siege-Mortar Broadhead',
    kind: 'blueprint',
    maxRank: 1,
    requiredDepth: 10,
    baseCost: 3500,
    costGrowth: 1,
    unlocksSpecialty: 'blast_broadhead',
    shortTag: '9-Slot Blast',
    description:
      'AoE Blast chassis (+35% radius, +25% zone duration, 0.30s trigger ICD). Drops from Charybdis & Eternal Light.',
    formatRankEffect: (r) =>
      r >= 1 ? 'Unlocked · Maw Boss & Eternal Light pool' : 'Blueprint locked',
  },
  blueprint_compact_powerhouse: {
    id: 'blueprint_compact_powerhouse',
    track: 'foundry',
    name: "Ace's Pocket Howitzer",
    kind: 'blueprint',
    maxRank: 1,
    requiredDepth: 15,
    baseCost: 8500,
    costGrowth: 1,
    unlocksSpecialty: 'compact_powerhouse',
    shortTag: '4–5 Slots',
    description:
      'Pinnacle compact chassis (+Crit Mult, zero Calibration Lag). Drops from Charybdis & Eternal Light.',
    formatRankEffect: (r) =>
      r >= 1 ? 'Unlocked · Maw Boss & Eternal Light pool' : 'Blueprint locked',
  },
  breech_calibration: {
    id: 'breech_calibration',
    track: 'foundry',
    name: 'Breech Calibration',
    kind: 'stat',
    maxRank: 12,
    requiredDepth: 0,
    baseCost: 30,
    costGrowth: 2.15,
    shortTag: '+4% Dmg',
    description: '+4% global Ordnance Damage per rank (up to +48%).',
    formatRankEffect: (r) => `+${r * 4}% Ordnance Damage`,
  },
  overcharge_condenser: {
    id: 'overcharge_condenser',
    track: 'foundry',
    name: 'Overcharge Condenser',
    kind: 'stat',
    maxRank: 8,
    requiredDepth: 0,
    baseCost: 45,
    costGrowth: 2.2,
    shortTag: '+3% Rate',
    description: '+3% Weapon Cadence & +0.05× Overcharge bonus per rank.',
    formatRankEffect: (r) =>
      `+${r * 3}% Cadence · +${(r * 0.05).toFixed(2)}× Overcharge`,
  },
  ap_rifling: {
    id: 'ap_rifling',
    track: 'foundry',
    name: 'Armor-Piercing Rifling',
    kind: 'stat',
    maxRank: 8,
    requiredDepth: 5,
    baseCost: 90,
    costGrowth: 2.2,
    shortTag: '+Shred/Crit',
    description: '+10% Armor Shell Shred & +1.5% Crit Chance per rank.',
    formatRankEffect: (r) =>
      `+${r * 10}% Shred · +${(r * 1.5).toFixed(1)}% Crit`,
  },
  lag_dampener: {
    id: 'lag_dampener',
    track: 'foundry',
    name: 'Calibration Lag Dampener',
    kind: 'stat',
    maxRank: 4,
    requiredDepth: 10,
    baseCost: 320,
    costGrowth: 2.4,
    shortTag: '+2 iLvl Grace',
    description: '+2 iLvl Void-Decay grace per rank (5 → 13 iLvl).',
    formatRankEffect: (r) => `${5 + r * 2} iLvl Grace`,
  },

  // ================= TRACK III: HUNT & SPOILS =================
  bounty_blueprint_dispatch: {
    id: 'bounty_blueprint_dispatch',
    track: 'hunt',
    name: 'Bounty Blueprint Dispatch',
    kind: 'milestone',
    maxRank: 1,
    requiredDepth: 10,
    baseCost: 450,
    costGrowth: 1,
    shortTag: 'Bounty Pool',
    description:
      'Adds your unlocked Specialized Weapon Chassis to Endless Dark Bounty drops.',
    formatRankEffect: (r) =>
      r >= 1 ? 'Active in Endless Dark Bounties' : 'Maw Boss & Eternal Light only',
  },
  bounty_second_wind: {
    id: 'bounty_second_wind',
    track: 'hunt',
    name: 'Duplicate Wax Seal',
    kind: 'milestone',
    maxRank: 1,
    requiredDepth: 15,
    baseCost: 1400,
    costGrowth: 1,
    shortTag: '+1 Bounty Try',
    description:
      'Grants +1 additional attempt on every Bounty Contract (2 tries total). Failed sorties still forfeit that pass\'s Escrow, but the contract stays stamped on the chart.',
    formatRankEffect: (r) =>
      r >= 1 ? '2 Attempts per Bounty' : '1 Attempt per Bounty',
  },
  baron_radar: {
    id: 'baron_radar',
    track: 'hunt',
    name: 'Gilded Baron Radar',
    kind: 'stat',
    maxRank: 5,
    requiredDepth: 0,
    baseCost: 55,
    costGrowth: 2.15,
    shortTag: '+Baron/Scrip',
    description: '+5% Gilded Baron odds & +10% Brass Scrip salvage per rank.',
    formatRankEffect: (r) => `+${r * 5}% Baron · +${r * 10}% Scrip`,
  },
  warrant_cartography: {
    id: 'warrant_cartography',
    track: 'hunt',
    name: 'Warrant Cartography',
    kind: 'stat',
    maxRank: 4,
    requiredDepth: 5,
    baseCost: 110,
    costGrowth: 2.3,
    shortTag: 'Bounty Cap',
    description: '-8% Warrant price per rank. Ranks 2 & 4 each grant +1 Max Active Bounty.',
    formatRankEffect: (r) =>
      `-${r * 8}% Cost · Max ${3 + Math.floor(r / 2)} Bounties`,
  },
  wardens_eye: {
    id: 'wardens_eye',
    track: 'hunt',
    name: "Warden's Eye",
    kind: 'stat',
    maxRank: 8,
    requiredDepth: 0,
    baseCost: 60,
    costGrowth: 2.2,
    shortTag: '+Warden/Orbs',
    description: '+3% Sky Warden luck & +6% Craft Orb drop chance per rank.',
    formatRankEffect: (r) => `+${r * 3}% Warden · +${r * 6}% Orbs`,
  },
  bounty_escalation: {
    id: 'bounty_escalation',
    track: 'hunt',
    name: 'Abyssal Warrant Overclock',
    kind: 'stat',
    maxRank: 10,
    requiredDepth: 5,
    baseCost: 160,
    costGrowth: 2.1,
    shortTag: 'Bounty Lv/Rarity',
    description:
      'Escalates Endless Dark Bounty item iLvl (+5/rank up to Lv 140) & item rarity luck (+4% Sky Warden/rank, excludes Craft Orbs); scales Bounty enemy level to match.',
    formatRankEffect: (r) =>
      r <= 0
        ? 'Standard Bounties (up to Lv 96)'
        : `Up to Lv ${Math.min(140, 90 + r * 5)} · +${r * 4}% Item Rarity`,
  },

  // ================= TRACK IV: ABYSSAL DESCENT =================
  drop_winch: {
    id: 'drop_winch',
    track: 'descent',
    name: 'Abyssal Drop-Winch',
    kind: 'milestone',
    maxRank: MAW_MAX_DROP_WINCH_RANK,
    requiredDepth: 10,
    baseCost: 150,
    costGrowth: 2.35,
    shortTag: '+5 Start Floor',
    description: 'Unlocks +5 deeper post-boss launch floor per rank (M-6, M-11, M-16…). Requires clearing 5 floors past target boss.',
    formatRankEffect: (r) =>
      r <= 0
        ? 'Launch at M-1'
        : `Launch up to M-${r * 5 + 1} (${getMawShardDepthMultiplier(r * 5 + 1).toFixed(1)}×)`,
  },
  celestial_compass: {
    id: 'celestial_compass',
    track: 'descent',
    name: 'Celestial Compass',
    kind: 'milestone',
    maxRank: 1,
    requiredDepth: MAW_VOID_INVERSION_DEPTH,
    baseCost: 520,
    costGrowth: 1,
    shortTag: '+12% Maw Boss',
    description: '+12% damage vs Maw Bosses (Charybdis). Optional Refit — Eternal Light opens directly upon clearing M-10.',
    formatRankEffect: (r) =>
      r >= 1 ? '+12% Maw Boss Dmg' : 'Clear M-10 to unlock',
  },
  abyssal_harvester: {
    id: 'abyssal_harvester',
    track: 'descent',
    name: 'Abyssal Harvester',
    kind: 'stat',
    maxRank: 10,
    requiredDepth: 0,
    baseCost: 40,
    costGrowth: 2.15,
    shortTag: '+15% Shards',
    description: '+15% Abyssal Shards earned from Maw waves & Charybdis per rank (up to +150%).',
    formatRankEffect: (r) => `+${r * 15}% Shard Yield`,
  },
  maw_taunt_resonance: {
    id: 'maw_taunt_resonance',
    track: 'descent',
    name: 'Maw Taunt Resonance',
    kind: 'stat',
    maxRank: 3,
    requiredDepth: 10,
    baseCost: 260,
    costGrowth: 2.6,
    shortTag: 'Risk / Reward',
    description: 'Unlocks Taunt Tiers (+15/30/45% enemy threat) for +30/65/110% Shards & bonus Boss Orbs.',
    formatRankEffect: (r) =>
      r <= 0 ? 'Standard Only' : `Up to Taunt ${'I'.repeat(r)}`,
  },
};

export const ALL_MAW_UPGRADE_IDS: MawUpgradeId[] = Object.keys(
  MAW_UPGRADE_SPECS
) as MawUpgradeId[];

export function getMawUpgradesForTrack(track: MawUpgradeTrackId): MawUpgradeSpec[] {
  return ALL_MAW_UPGRADE_IDS.map((id) => MAW_UPGRADE_SPECS[id]).filter(
    (s) => s.track === track
  );
}

// ==================== DEPTH SCALING & SHARD ECONOMY ====================

export function getMawAreaLevel(depth: number): number {
  return MAW_BASE_AREA_LEVEL + Math.max(0, Math.floor(depth) - 1);
}

export function isMawBossDepth(depth: number): boolean {
  const d = Math.max(1, Math.floor(depth));
  return d % MAW_BOSS_DEPTH_INTERVAL === 0;
}

/** Super-linear Shard scaling (~1.16× per depth = ~2.1× per 5 depths, ~4.4× per 10 depths). */
export function getMawShardDepthMultiplier(depth: number): number {
  const d = Math.max(1, Math.floor(depth));
  return Number(Math.pow(MAW_SHARD_DEPTH_GROWTH, d - 1).toFixed(2));
}

/** Expected base Abyssal Shards earned from clearing a single non-boss Maw depth (2 waves). */
export function getMawDepthWaveShardPool(
  depth: number,
  shardYieldMult = 1,
  tauntTier: 0 | 1 | 2 | 3 = 0
): number {
  const tauntMult = MAW_TAUNT_TIERS[tauntTier]?.shardMult ?? 1;
  return Math.max(
    8,
    Math.round(14 * getMawShardDepthMultiplier(depth) * shardYieldMult * tauntMult)
  );
}

/** Bonus Abyssal Shard jackpot dropped by Leviathan-Cat Charybdis on every 5th depth (5× wave depth yield). */
export function getMawBossShardJackpot(
  depth: number,
  shardYieldMult = 1,
  tauntTier: 0 | 1 | 2 | 3 = 0
): number {
  const tauntMult = MAW_TAUNT_TIERS[tauntTier]?.shardMult ?? 1;
  return Math.max(
    45,
    Math.round(70 * getMawShardDepthMultiplier(depth) * shardYieldMult * tauntMult)
  );
}

/**
 * Rare endgame chase weapon drop chance from Leviathan-Cat Charybdis in The Final Maw.
 * Intentionally low (14% base, scaling gently with depth, Taunt Tier, and Warden's Eye,
 * capped at 35%) so Specialized Weapon Chassis stay true chase items shared with Eternal Light.
 */
export function getMawBossChassisDropChance(
  depth: number,
  tauntTier: 0 | 1 | 2 | 3 = 0,
  wardenLuckAdd = 0
): number {
  const safeDepth = Math.max(5, Math.floor(depth));
  const depthBonus = Math.min(0.08, Math.floor(Math.max(0, safeDepth - 5) / 5) * 0.01);
  const tauntBonus = (MAW_TAUNT_TIERS[tauntTier]?.orbBonusChance ?? 0) * 0.4;
  const luckBonus = Math.max(0, wardenLuckAdd) * 0.5;
  return Number(Math.min(0.35, 0.14 + depthBonus + tauntBonus + luckBonus).toFixed(3));
}

/**
 * Required bestClearedDepth to buy the NEXT rank of an upgrade.
 * Drop-Winch scales dynamically: Rank 1 (start M-5) requires M-10; Rank k (start M-5k) requires M-(5k + 5).
 */
export function getMawUpgradeRequiredDepthForNextRank(
  id: MawUpgradeId,
  currentRank: number
): number {
  if (id === 'drop_winch') {
    const targetStart = (Math.max(0, currentRank) + 1) * 5;
    return targetStart + 5;
  }
  if (id === 'bounty_escalation') {
    // Rank 1 requires M-5, Rank 2 M-10, ..., Rank 10 M-50 (matches target Bounty area level!)
    return (Math.max(0, currentRank) + 1) * 5;
  }
  return MAW_UPGRADE_SPECS[id].requiredDepth;
}

/** Cleanly rounded exponential Abyssal Shard cost for the next rank of an upgrade. */
export function getMawUpgradeNextCost(id: MawUpgradeId, currentRank: number): number {
  const spec = MAW_UPGRADE_SPECS[id];
  const raw = spec.baseCost * Math.pow(spec.costGrowth, Math.max(0, currentRank));
  if (raw >= 500) return Math.round(raw / 25) * 25;
  if (raw >= 100) return Math.round(raw / 10) * 10;
  return Math.max(5, Math.round(raw / 5) * 5);
}

export function getUnlockedStartDepthOptions(maw: MawProgressState): number[] {
  const rank = Math.max(0, Math.min(MAW_MAX_DROP_WINCH_RANK, maw.upgrades.drop_winch ?? 0));
  const out = [1];
  for (let r = 1; r <= rank; r += 1) {
    out.push(r * 5 + 1);
  }
  return out;
}

export function isFinalMawUnlocked(
  clearedStageIds: string[],
  maw?: MawProgressState | null
): boolean {
  return Boolean(maw?.devUnlocked || clearedStageIds.includes(MAW_UNLOCK_STAGE_ID));
}

// ==================== STATE FACTORIES & COMPILER ====================

export function createInitialMawProgress(): MawProgressState {
  return {
    devUnlocked: false,
    bestClearedDepth: 0,
    abyssalShards: 0,
    totalShardsEarned: 0,
    upgrades: {},
    selectedStartDepth: 1,
    selectedTauntTier: 0,
    eternalLightBreached: false,
    pendingBlueprintPriority: [],
    bossClears: 0,
  };
}

export function sanitizeMawProgress(raw?: Partial<MawProgressState> | null): MawProgressState {
  const base = createInitialMawProgress();
  if (!raw || typeof raw !== 'object') return base;

  const cleanUpgrades: Partial<Record<MawUpgradeId, number>> = {};
  if (raw.upgrades && typeof raw.upgrades === 'object') {
    for (const id of ALL_MAW_UPGRADE_IDS) {
      const val = raw.upgrades[id];
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        cleanUpgrades[id] = Math.min(MAW_UPGRADE_SPECS[id].maxRank, Math.floor(val));
      }
    }
  }

  const bestClearedDepth =
    typeof raw.bestClearedDepth === 'number' && Number.isFinite(raw.bestClearedDepth)
      ? Math.max(0, Math.floor(raw.bestClearedDepth))
      : 0;
  const dropWinchRank = cleanUpgrades.drop_winch ?? 0;
  const rawStart =
    typeof raw.selectedStartDepth === 'number' && Number.isFinite(raw.selectedStartDepth)
      ? Math.max(1, Math.floor(raw.selectedStartDepth))
      : 1;
  const snappedRank = Math.min(dropWinchRank, Math.floor(rawStart / 5));
  const selectedStartDepth =
    rawStart <= 1 || snappedRank <= 0 ? 1 : snappedRank * 5 + 1;

  const maxTaunt = Math.min(3, cleanUpgrades.maw_taunt_resonance ?? 0) as 0 | 1 | 2 | 3;
  const rawTaunt =
    typeof raw.selectedTauntTier === 'number' && Number.isFinite(raw.selectedTauntTier)
      ? Math.max(0, Math.min(maxTaunt, Math.floor(raw.selectedTauntTier)))
      : 0;

  const validSpecialties = new Set<WeaponSpecialtyId>([
    'compact_powerhouse',
    'thermal_igniter',
    'blast_broadhead',
    'heavy_ten_bore',
  ]);
  const pendingBlueprintPriority = Array.isArray(raw.pendingBlueprintPriority)
    ? raw.pendingBlueprintPriority.filter((s): s is WeaponSpecialtyId => validSpecialties.has(s))
    : [];

  return {
    devUnlocked: Boolean(raw.devUnlocked),
    bestClearedDepth,
    abyssalShards:
      typeof raw.abyssalShards === 'number' && Number.isFinite(raw.abyssalShards)
        ? Math.max(0, Math.floor(raw.abyssalShards))
        : 0,
    totalShardsEarned:
      typeof raw.totalShardsEarned === 'number' && Number.isFinite(raw.totalShardsEarned)
        ? Math.max(0, Math.floor(raw.totalShardsEarned))
        : 0,
    upgrades: cleanUpgrades,
    selectedStartDepth,
    selectedTauntTier: rawTaunt as 0 | 1 | 2 | 3,
    eternalLightBreached: Boolean(
      raw.eternalLightBreached || bestClearedDepth >= MAW_VOID_INVERSION_DEPTH
    ),
    pendingBlueprintPriority,
    bossClears:
      typeof raw.bossClears === 'number' && Number.isFinite(raw.bossClears)
        ? Math.max(0, Math.floor(raw.bossClears))
        : 0,
  };
}

export const ZERO_MAW_BONUSES: CompiledMawBonuses = {
  targetGridRows: 3,
  targetGridCols: 3,
  hullArmorMult: 1,
  shieldEvasionMult: 1,
  esDelayDelta: 0,
  synergyPotencyMult: 1,
  damageMult: 1,
  cadenceMult: 1,
  overchargeBonusAdd: 0,
  armorShredAdd: 0,
  critChanceAdd: 0,
  calibrationGraceAdd: 0,
  unlockedSpecialties: [],
  baronOddsMult: 1,
  scripYieldMult: 1,
  maxActiveBounties: 3,
  warrantCostMult: 1,
  wardenLuckAdd: 0,
  orbLuckMult: 1,
  bountySpecializedChassisUnlocked: false,
  extraBountyAttempts: 0,
  bountyEscalationRank: 0,
  bountyIlvlBonus: 0,
  bountyRarityLuckAdd: 0,
  bountyEnemyLevelBonus: 0,
  dropWinchRank: 0,
  maxPurchasedStartDepth: 1,
  shardYieldMult: 1,
  maxTauntTier: 0,
  mawBossDamageMult: 1,
  eternalLightGateReady: false,
};

export function compileMawUpgrades(maw?: MawProgressState | null): CompiledMawBonuses {
  if (!maw) return ZERO_MAW_BONUSES;
  const u = maw.upgrades ?? {};
  const r = (id: MawUpgradeId) => Math.max(0, Math.min(MAW_UPGRADE_SPECS[id].maxRank, u[id] ?? 0));

  const has3x4 = r('bulkhead_3x4') >= 1;
  const has4x4 = has3x4 && r('bulkhead_4x4') >= 1;

  const unlockedSpecialties: WeaponSpecialtyId[] = [];
  if (r('blueprint_compact_powerhouse') >= 1) unlockedSpecialties.push('compact_powerhouse');
  if (r('blueprint_thermal_igniter') >= 1) unlockedSpecialties.push('thermal_igniter');
  if (r('blueprint_blast_broadhead') >= 1) unlockedSpecialties.push('blast_broadhead');
  if (r('blueprint_heavy_ten_bore') >= 1) unlockedSpecialties.push('heavy_ten_bore');

  const dropWinchRank = r('drop_winch');
  const warrantRank = r('warrant_cartography');
  const compassRank = r('celestial_compass');
  const bountyEscalationRank = r('bounty_escalation');

  return {
    targetGridRows: has4x4 ? 4 : 3,
    targetGridCols: has3x4 ? 4 : 3,
    hullArmorMult: Number((1 + r('hull_plating') * 0.05).toFixed(3)),
    shieldEvasionMult: Number((1 + r('aether_capacitor') * 0.05).toFixed(3)),
    esDelayDelta: Number((-r('aether_capacitor') * 0.05).toFixed(2)),
    synergyPotencyMult: Number((1 + r('synergy_conduit') * 0.08).toFixed(3)),
    damageMult: Number((1 + r('breech_calibration') * 0.04).toFixed(3)),
    cadenceMult: Number((1 + r('overcharge_condenser') * 0.03).toFixed(3)),
    overchargeBonusAdd: Number((r('overcharge_condenser') * 0.05).toFixed(2)),
    armorShredAdd: Number((r('ap_rifling') * 0.1).toFixed(3)),
    critChanceAdd: Number((r('ap_rifling') * 0.015).toFixed(4)),
    calibrationGraceAdd: r('lag_dampener') * 2,
    unlockedSpecialties,
    baronOddsMult: Number((1 + r('baron_radar') * 0.05).toFixed(3)),
    scripYieldMult: Number((1 + r('baron_radar') * 0.1).toFixed(3)),
    maxActiveBounties: 3 + Math.floor(warrantRank / 2),
    warrantCostMult: Number(Math.max(0.6, 1 - warrantRank * 0.08).toFixed(3)),
    wardenLuckAdd: Number((r('wardens_eye') * 0.03).toFixed(3)),
    orbLuckMult: Number((1 + r('wardens_eye') * 0.06).toFixed(3)),
    bountySpecializedChassisUnlocked: r('bounty_blueprint_dispatch') >= 1,
    extraBountyAttempts: r('bounty_second_wind'),
    bountyEscalationRank,
    bountyIlvlBonus: bountyEscalationRank * 5,
    bountyRarityLuckAdd: Number((bountyEscalationRank * 0.04).toFixed(3)),
    bountyEnemyLevelBonus: bountyEscalationRank * 4,
    dropWinchRank,
    maxPurchasedStartDepth: dropWinchRank > 0 ? dropWinchRank * 5 : 1,
    shardYieldMult: Number((1 + r('abyssal_harvester') * 0.15).toFixed(3)),
    maxTauntTier: Math.min(3, r('maw_taunt_resonance')) as 0 | 1 | 2 | 3,
    mawBossDamageMult: compassRank >= 1 ? 1.12 : 1,
    eternalLightGateReady: Boolean(maw.eternalLightBreached),
  };
}

export interface MawUpgradeValidation {
  canBuy: boolean;
  isMaxed: boolean;
  cost: number;
  currentRank: number;
  maxRank: number;
  requiredDepth: number;
  lockReason?: string;
}

export function validateMawUpgradePurchase(
  maw: MawProgressState,
  id: MawUpgradeId
): MawUpgradeValidation {
  const spec = MAW_UPGRADE_SPECS[id];
  const currentRank = maw.upgrades[id] ?? 0;
  const isMaxed = currentRank >= spec.maxRank;
  const cost = isMaxed ? 0 : getMawUpgradeNextCost(id, currentRank);
  const requiredDepth = getMawUpgradeRequiredDepthForNextRank(id, currentRank);

  if (isMaxed) {
    return {
      canBuy: false,
      isMaxed: true,
      cost: 0,
      currentRank,
      maxRank: spec.maxRank,
      requiredDepth,
      lockReason: 'Maxed',
    };
  }
  if (spec.prerequisiteId && (maw.upgrades[spec.prerequisiteId] ?? 0) < 1) {
    return {
      canBuy: false,
      isMaxed: false,
      cost,
      currentRank,
      maxRank: spec.maxRank,
      requiredDepth,
      lockReason: `Requires ${MAW_UPGRADE_SPECS[spec.prerequisiteId].name}`,
    };
  }
  if (maw.bestClearedDepth < requiredDepth) {
    return {
      canBuy: false,
      isMaxed: false,
      cost,
      currentRank,
      maxRank: spec.maxRank,
      requiredDepth,
      lockReason: `Clear Maw M-${requiredDepth}`,
    };
  }
  if (maw.abyssalShards < cost) {
    return {
      canBuy: false,
      isMaxed: false,
      cost,
      currentRank,
      maxRank: spec.maxRank,
      requiredDepth,
      lockReason: `Need ${cost.toLocaleString()} Shards`,
    };
  }

  return {
    canBuy: true,
    isMaxed: false,
    cost,
    currentRank,
    maxRank: spec.maxRank,
    requiredDepth,
  };
}

export function applyMawUpgradePurchase(
  maw: MawProgressState,
  id: MawUpgradeId
): MawProgressState {
  const check = validateMawUpgradePurchase(maw, id);
  if (!check.canBuy) return maw;
  const spec = MAW_UPGRADE_SPECS[id];
  const nextRank = check.currentRank + 1;
  const nextPriority = [...maw.pendingBlueprintPriority];
  if (spec.unlocksSpecialty && !nextPriority.includes(spec.unlocksSpecialty)) {
    nextPriority.push(spec.unlocksSpecialty);
  }
  const nextSelectedStart =
    id === 'drop_winch'
      ? Math.max(maw.selectedStartDepth, nextRank * 5 + 1)
      : maw.selectedStartDepth;

  return {
    ...maw,
    abyssalShards: maw.abyssalShards - check.cost,
    upgrades: {
      ...maw.upgrades,
      [id]: nextRank,
    },
    selectedStartDepth: nextSelectedStart,
    pendingBlueprintPriority: nextPriority,
  };
}

/**
 * Cleanly expands a DefenseGridState from 3×3 → 3×4 → 4×4 while preserving every
 * existing cube's exact (row, col) coordinates so no placed cube shifts or breaks synergies!
 */
export function resizeDefenseGridPreservingCoords(
  grid: DefenseGridState,
  targetRows: number,
  targetCols: number
): DefenseGridState {
  const nextRows = Math.max(grid.rows, targetRows);
  const nextCols = Math.max(grid.cols, targetCols);
  if (nextRows === grid.rows && nextCols === grid.cols) return grid;

  const nextCells: DefenseGridState['cells'] = Array.from(
    { length: nextRows * nextCols },
    () => null
  );
  for (let r = 0; r < grid.rows; r += 1) {
    for (let c = 0; c < grid.cols; c += 1) {
      const oldIdx = r * grid.cols + c;
      const newIdx = r * nextCols + c;
      nextCells[newIdx] = grid.cells[oldIdx] ?? null;
    }
  }
  return {
    rows: nextRows,
    cols: nextCols,
    cells: nextCells,
  };
}
