import type {
  BountyBossKind,
  MawBargainId,
  MawEventId,
  MawMutationId,
} from './types';

export interface MawEventSpec {
  id: MawEventId;
  name: string;
  shortRule: string;
  accentHex: string;
  minDepth: number;
}

export const MAW_EVENT_SPECS: Record<MawEventId, MawEventSpec> = {
  siren_beacon: {
    id: 'siren_beacon',
    name: 'Siren Beacon Relay',
    shortRule: 'Fly close to awaken an elite ambush for 2× floor Shards & bonus Forge Tool odds, or ignore to clear safely',
    accentHex: '#F59E0B',
    minDepth: 11,
  },
  blackout_trench: {
    id: 'blackout_trench',
    name: 'Blackout Trench',
    shortRule: 'Outer abyssal fog dims airspace · Nose-lamp & teal sonar pings expose hostiles (+15% floor Shards)',
    accentHex: '#2DD4BF',
    minDepth: 21,
  },
  vortex_drift: {
    id: 'vortex_drift',
    name: 'Abyssal Undertow',
    shortRule: 'Off-center whirlpool gently curves flight paths & slow ordnance around the trench eddy',
    accentHex: '#38BDF8',
    minDepth: 11,
  },
};

export interface MawBargainSpec {
  id: MawBargainId;
  name: string;
  downside: string;
  upside: string;
  accentHex: string;
  maxStacks: number;
}

export const MAW_BARGAIN_SPECS: Record<MawBargainId, MawBargainSpec> = {
  crushing_depth: {
    id: 'crushing_depth',
    name: 'Crushing Depth',
    downside: 'Trench walls narrow lateral airspace by 14% per stack',
    upside: '+18% Abyssal Shards from all Maw waves & bosses',
    accentHex: '#38BDF8',
    maxStacks: 2,
  },
  predator_scent: {
    id: 'predator_scent',
    name: 'Predator Scent',
    downside: 'Void-Touched elite pairs ambush non-boss Maw waves',
    upside: '+1 guaranteed Forge Tool on every Charybdis / Sunken Apex kill',
    accentHex: '#F59E0B',
    maxStacks: 2,
  },
  overclocked_lanterns: {
    id: 'overclocked_lanterns',
    name: 'Overclocked Lanterns',
    downside: 'Charybdis drops +1 extra Lantern Ring-Gate per cast',
    upside: '+12% Specialized Chassis & Keystone Relic boss drop luck',
    accentHex: '#C084FC',
    maxStacks: 2,
  },
};

export const ALL_MAW_BARGAIN_IDS: MawBargainId[] = [
  'crushing_depth',
  'predator_scent',
  'overclocked_lanterns',
];

export interface CompiledMawBargains {
  crushingDepthStacks: number;
  predatorScentStacks: number;
  overclockedLanternsStacks: number;
  shardMult: number;
  extraBossOrbs: number;
  chassisRelicLuckAdd: number;
  extraLanterns: number;
  lateralInsetPx: number;
}

export function compileActiveMawBargains(
  activeBargains: readonly MawBargainId[]
): CompiledMawBargains {
  let crushingDepthStacks = 0;
  let predatorScentStacks = 0;
  let overclockedLanternsStacks = 0;
  for (const id of activeBargains) {
    if (id === 'crushing_depth') crushingDepthStacks += 1;
    else if (id === 'predator_scent') predatorScentStacks += 1;
    else if (id === 'overclocked_lanterns') overclockedLanternsStacks += 1;
  }
  crushingDepthStacks = Math.min(MAW_BARGAIN_SPECS.crushing_depth.maxStacks, crushingDepthStacks);
  predatorScentStacks = Math.min(MAW_BARGAIN_SPECS.predator_scent.maxStacks, predatorScentStacks);
  overclockedLanternsStacks = Math.min(
    MAW_BARGAIN_SPECS.overclocked_lanterns.maxStacks,
    overclockedLanternsStacks
  );

  return {
    crushingDepthStacks,
    predatorScentStacks,
    overclockedLanternsStacks,
    // Modest +18% per stack so Crushing Depth stays balanced alongside 1.16^depth exponential Shard scaling
    shardMult: Number((1 + crushingDepthStacks * 0.18).toFixed(3)),
    extraBossOrbs: predatorScentStacks,
    chassisRelicLuckAdd: Number((overclockedLanternsStacks * 0.12).toFixed(3)),
    extraLanterns: overclockedLanternsStacks,
    lateralInsetPx: crushingDepthStacks * 90, // 90px per side per stack (max 180px per side = 920px playable width)
  };
}

/**
 * Rolls 2–3 eligible Abyssal Bargain offers for the post-boss Maw descent decision.
 * Bargains already at maxStacks are filtered out; returns all remaining eligible bargains.
 */
export function rollMawBargainOffers(
  depthJustCleared: number,
  activeBargains: readonly MawBargainId[],
  rng: () => number = Math.random
): MawBargainId[] {
  if (depthJustCleared < 5) return [];
  const counts: Record<MawBargainId, number> = {
    crushing_depth: 0,
    predator_scent: 0,
    overclocked_lanterns: 0,
  };
  for (const id of activeBargains) {
    counts[id] = (counts[id] ?? 0) + 1;
  }
  const eligible = ALL_MAW_BARGAIN_IDS.filter(
    (id) => counts[id] < MAW_BARGAIN_SPECS[id].maxStacks
  );
  if (eligible.length <= 3) {
    // Shuffle lightly so order feels fresh
    const copy = [...eligible];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  return eligible.slice(0, 3);
}

// ==================== CUMULATIVE DEPTH-TIERED CHARYBDIS MUTATIONS ====================

export interface MawMutationSpec {
  id: MawMutationId;
  name: string;
  minDepth: number;
  shortRule: string;
}

export const MAW_MUTATION_SPECS: Record<MawMutationId, MawMutationSpec> = {
  trench_undertow: {
    id: 'trench_undertow',
    name: 'Trench Undertow',
    minDepth: 10,
    shortRule: 'Jaw-Snap rails alternate horizontal & vertical plunges (orthogonal cross in Phase 3)',
  },
  abyssal_twin_lure: {
    id: 'abyssal_twin_lure',
    name: 'Abyssal Twin-Lure',
    minDepth: 20,
    shortRule: 'Lantern Ring-Gates deploy in flanked pairs and rotate their 42° safe notch before lock-in',
  },
  abyssal_eddy: {
    id: 'abyssal_eddy',
    name: 'Abyssal Eddy',
    minDepth: 30,
    shortRule: 'Charybdis churns live trench whirlpools in Phases 2 & 3 that curve slow ordnance & drift',
  },
  echo_leviathan: {
    id: 'echo_leviathan',
    name: 'Echo Leviathan',
    minDepth: 40,
    shortRule: 'A spectral Charybdis echo materializes on phase breaks to mirror a Jaw-Snap or Tidal Fan',
  },
  abyssal_maelstrom: {
    id: 'abyssal_maelstrom',
    name: 'Abyssal Maelstrom',
    minDepth: 50,
    shortRule: 'Apex climax: twin counter-spiraling whirlpools, dual-action Echo combo & amplified spiral surge',
  },
};

/**
 * Returns ALL unlocked Charybdis mutations cumulatively for the given Maw depth
 * across the 5-tier every-10-levels ladder (M-10, M-20, M-30, M-40, M-50).
 * Earlier mutations remain active at deeper tiers so content compounds cleanly!
 */
export function getCumulativeMawMutations(depth: number): MawMutationId[] {
  const d = Math.max(1, Math.floor(depth));
  const out: MawMutationId[] = [];
  if (d >= 10) out.push('trench_undertow');
  if (d >= 20) out.push('abyssal_twin_lure');
  if (d >= 30) out.push('abyssal_eddy');
  if (d >= 40) out.push('echo_leviathan');
  if (d >= 50) out.push('abyssal_maelstrom');
  return out;
}

// ==================== DEEP MAW DEDICATED FLOOR EVENTS (M-11+) ====================

/**
 * Picks which floor inside a 5-floor Maw leg (depths ending in 1..4) hosts the dedicated Maw Event
 * and which event spawns (1 guaranteed event per 5-floor leg starting at M-11+).
 */
export function pickMawEventForDepth(
  depth: number,
  legEventFloorOffset: number,
  rng: () => number = Math.random
): MawEventId | null {
  const d = Math.max(1, Math.floor(depth));
  if (d < 11) return null;
  const mod = d % 5;
  if (mod === 0) return null; // Never hijack boss floor
  const targetOffset = ((Math.abs(Math.floor(legEventFloorOffset)) % 4) + 1); // 1..4
  if (mod !== targetOffset) return null;

  const pool: MawEventId[] =
    d >= 21
      ? ['siren_beacon', 'blackout_trench', 'vortex_drift']
      : ['siren_beacon', 'vortex_drift'];
  return pool[Math.floor(rng() * pool.length)] ?? 'siren_beacon';
}

// ==================== SPECIALIZED GUEST "SUNKEN APEX" BOSS HIJACKS (M-20+) ====================

export type SunkenApexBossKind = Exclude<BountyBossKind, 'boss_vault_king' | 'boss_maw_leviathan'>;

export interface SunkenApexSpec {
  bossKind: SunkenApexBossKind;
  displayName: string;
  customMoveName: string;
  customMoveSummary: string;
  accentHex: string;
}

export const SUNKEN_APEX_BOSS_POOL: SunkenApexBossKind[] = [
  'boss_zeppelin',
  'boss_arachne',
  'boss_ignis',
  'boss_purrdition',
  'boss_nyx_void',
];

export const SUNKEN_APEX_SPECS: Record<SunkenApexBossKind, SunkenApexSpec> = {
  boss_zeppelin: {
    bossKind: 'boss_zeppelin',
    displayName: 'Sunken Apex · Drowned Zeppelin Baron',
    customMoveName: 'Abyssal Depth-Charge Broadside',
    customMoveSummary: 'Drops notched Abyssal Lantern depth-charges across the flight deck',
    accentHex: '#2DD4BF',
  },
  boss_arachne: {
    bossKind: 'boss_arachne',
    displayName: 'Sunken Apex · Trench-Mother Arachne',
    customMoveName: 'Abyssal Silk Maelstrom',
    customMoveSummary: 'Spins a trench whirlpool vortex that curves shots & tugs Barnaby',
    accentHex: '#38BDF8',
  },
  boss_ignis: {
    bossKind: 'boss_ignis',
    displayName: 'Sunken Apex · Hydrothermal Ignis',
    customMoveName: 'Trench Vent Jaw-Snap',
    customMoveSummary: 'Triggers twin scalding vertical & horizontal Jaw-Snap pressure rails',
    accentHex: '#F59E0B',
  },
  boss_purrdition: {
    bossKind: 'boss_purrdition',
    displayName: 'Sunken Apex · Drowned Purr-dition',
    customMoveName: 'Abyssal Undertow Sigil',
    customMoveSummary: 'Summons a crushing Maw Lantern & tidal crescent convergence',
    accentHex: '#C084FC',
  },
  boss_nyx_void: {
    bossKind: 'boss_nyx_void',
    displayName: 'Sunken Apex · Abyssal Echo of Nyx',
    customMoveName: 'Eclipse Lantern Convergence',
    customMoveSummary: 'Drops twin rotating Abyssal Lantern Ring-Gates around Barnaby',
    accentHex: '#818CF8',
  },
};

export const SUNKEN_APEX_MIN_DEPTH = 25;
export const SUNKEN_APEX_HIJACK_CHANCE = 0.2;

/**
 * Every 10-level milestone (M-10, M-20, M-30, M-40, M-50, ...) guarantees Leviathan-Cat Charybdis
 * so each new mutation tier is experienced immediately. Sunken Apex guest hijacks roll only on
 * mid-leg boss floors (M-25, M-35, M-45, ...).
 */
export function rollSunkenApexHijack(
  depth: number,
  rng: () => number = Math.random
): SunkenApexBossKind | null {
  if (depth < SUNKEN_APEX_MIN_DEPTH || depth % 10 !== 5) return null;
  if (rng() >= SUNKEN_APEX_HIJACK_CHANCE) return null;
  return (
    SUNKEN_APEX_BOSS_POOL[Math.floor(rng() * SUNKEN_APEX_BOSS_POOL.length)] ??
    'boss_nyx_void'
  );
}
