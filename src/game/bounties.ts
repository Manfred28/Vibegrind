import { getSchematicById } from './schematics';
import { getStageById } from './campaign';
import { parseEternalLightStageId } from './eternalLight';
import {
  BountyBossKind,
  BountyContract,
  BountyMutatorId,
  BountyPillar,
  BountyRunScaling,
  BountyVariant,
  CompiledMawBonuses,
  ContestedClaimSide,
  CraftOrbId,
} from './types';
import { DropSource, ENDLESS_DARK_LEVEL_FLOOR } from './progression';
import {
  FACTIONS,
  type FactionId,
  generateMarkName,
  getFactionForVariant,
  isFactionId,
} from './factions';

export const MAX_ACTIVE_BOUNTIES = 3;
export const BOUNTY_MAX_ILVL_CAP = 96;
export const BOUNTY_MAX_ENEMY_LEVEL = 115;
export const BOUNTY_ESCALATED_MAX_ILVL_CAP = 140;
export const BOUNTY_ESCALATED_MAX_ENEMY_LEVEL = 145;
/**
 * Endgame pillar ceilings (Phase 4, §8.3): Final Maw and Eternal Light contracts scale off the
 * contract stage's own area level (91–140). Loot is hard-capped at 140 everywhere; enemies at
 * the Light's 140 + 8.
 */
export const BOUNTY_LOOT_HARD_CAP = 140;
export const BOUNTY_ENDGAME_MAX_ENEMY_LEVEL = 148;

/** Pillar of a contract stage id: `maw-N` → maw, `light-*` → light, everything else → dark. */
export function getBountyPillarForStageId(stageId: string): BountyPillar {
  if (/^maw-\d+$/.test(stageId)) return 'maw';
  if (parseEternalLightStageId(stageId)) return 'light';
  return 'dark';
}

/**
 * Stages that may carry a contract at all (§8.2): any Act/Endless Dark stage, Charybdis depths
 * (`maw-5`, `maw-10`, ...) and Eternal Light stages 1–9. Solarius' Crown of Dawn (L-10) and
 * Maw harvest depths never do. Used by the sanitizer to drop stale offers/contracts.
 */
export function isBountyEligibleStageId(stageId: string): boolean {
  const maw = /^maw-(\d+)$/.exec(stageId);
  if (maw) {
    const depth = parseInt(maw[1], 10);
    return depth >= 5 && depth % 5 === 0;
  }
  const light = parseEternalLightStageId(stageId);
  if (light) return light.stageNum >= 1 && light.stageNum <= 9;
  return /^dark-\d+$/.test(stageId) || /^act\d+-[1-4]$/.test(stageId);
}

export interface BountyMutatorSpec {
  id: BountyMutatorId;
  name: string;
  shortRule: string;
  accentHex: string;
  reusesSkyEvent: boolean;
}

export const BOUNTY_MUTATORS: Record<BountyMutatorId, BountyMutatorSpec> = {
  flak_barrage: {
    id: 'flak_barrage',
    name: 'Full-Stage Flak Barrage',
    shortRule: 'Telegraphed anti-air flak salvos carpet every wave',
    accentHex: '#F59E0B',
    reusesSkyEvent: true,
  },
  ace_squadron: {
    id: 'ace_squadron',
    name: 'Full-Stage Ace Squadron',
    shortRule: 'Heavy veteran elite escorts reinforce every wave',
    accentHex: '#FB923C',
    reusesSkyEvent: true,
  },
  swarm: {
    id: 'swarm',
    name: 'Full-Stage Pincer Swarm',
    shortRule: 'Every burst closes from two opposite edges at once',
    accentHex: '#F43F5E',
    reusesSkyEvent: true,
  },
  crosswind: {
    id: 'crosswind',
    name: 'Crosswind Hold',
    shortRule: 'Strong lateral gales fight your airframe while holding an airspace beacon each wave',
    accentHex: '#38BDF8',
    reusesSkyEvent: true,
  },
  overcharged_munitions: {
    id: 'overcharged_munitions',
    name: 'Overcharged Munitions',
    shortRule: 'Enemy fire travels +16% faster & hits +14% harder',
    accentHex: '#C084FC',
    reusesSkyEvent: false,
  },
  volatile_elites: {
    id: 'volatile_elites',
    name: 'Volatile Elites',
    shortRule: 'Extra volatile Elites & Minibosses reinforce waves · Slain foes detonate into a blast ring & radial ember burst',
    accentHex: '#EF4444',
    reusesSkyEvent: false,
  },
  armored_fleet: {
    id: 'armored_fleet',
    name: 'Ironclad Plating',
    shortRule: 'Every hostile spawns with a riveted Armor Shell (22% DR; shatter for +25% dmg)',
    accentHex: '#CBD5E1',
    reusesSkyEvent: false,
  },
  canyon_corridor: {
    id: 'canyon_corridor',
    name: 'Canyon Corridor',
    shortRule: 'Narrow storm cliffs pinch left/right airspace (~640px corridor) · Wall-bounce shots shine',
    accentHex: '#D97706',
    reusesSkyEvent: false,
  },
  low_ceiling: {
    id: 'low_ceiling',
    name: 'Low Ceiling Trench',
    shortRule: 'Burning cloud deck & cliff floor seal top/bottom 22% into a fast horizontal dogfight',
    accentHex: '#FB7185',
    reusesSkyEvent: false,
  },
  eye_of_storm: {
    id: 'eye_of_storm',
    name: 'Eye of the Storm',
    shortRule: 'A drifting circular storm wall tightens around the arena · Stay inside the calm pocket',
    accentHex: '#0EA5E9',
    reusesSkyEvent: false,
  },
  high_altitude: {
    id: 'high_altitude',
    name: 'High-Altitude Theater',
    shortRule: 'Wide open sky: more room to manoeuvre, but formations hold at long range',
    accentHex: '#60A5FA',
    reusesSkyEvent: false,
  },
  ricochet_walls: {
    id: 'ricochet_walls',
    name: 'Ricochet Airspace',
    shortRule: 'Magnetic storm walls grant +1 bounce to player shots & rebound heavy enemy shells once',
    accentHex: '#34D399',
    reusesSkyEvent: false,
  },
  emp_squall: {
    id: 'emp_squall',
    name: 'EMP Squall Front',
    shortRule: 'Sweeping lightning wall with a copper safe gap · Thread gap for ES + Overcharge; clip jams guns',
    accentHex: '#22D3EE',
    reusesSkyEvent: false,
  },
  twin_link: {
    id: 'twin_link',
    name: 'Twin-Link Conduits',
    shortRule: 'Elite pairs spawn tethered by a volatile high-voltage beam until one falls',
    accentHex: '#A78BFA',
    reusesSkyEvent: false,
  },
  bounty_rival: {
    id: 'bounty_rival',
    name: 'Rival Hunter Rook',
    shortRule: 'Rook Calloway dives in to snatch uncollected strongbox crates · Shoot him down for double spoils',
    accentHex: '#FBBF24',
    reusesSkyEvent: false,
  },
  overdrive_airspace: {
    id: 'overdrive_airspace',
    name: 'Overdrive Airspace',
    shortRule: 'Turbo glass-cannon skies: +20% speed & fire rate, +25% damage dealt & taken',
    accentHex: '#F472B6',
    reusesSkyEvent: false,
  },
};

export const ALL_BOUNTY_MUTATOR_IDS: BountyMutatorId[] = [
  'flak_barrage',
  'ace_squadron',
  'swarm',
  'crosswind',
  'overcharged_munitions',
  'volatile_elites',
  'armored_fleet',
  'canyon_corridor',
  'low_ceiling',
  'eye_of_storm',
  'high_altitude',
  'ricochet_walls',
  'emp_squall',
  'twin_link',
  'bounty_rival',
  'overdrive_airspace',
];

const VALID_TOOL_IDS = new Set<string>([
  'add_socket',
  'remove_locked_mod',
  'upgrade_mod',
  'reroll_mod',
  'lock_upgrade_mod',
  'tune_cube_synergy',
  'graft',
  'infusion_core',
]);

const GEOMETRY_MUTATORS = new Set<BountyMutatorId>([
  'canyon_corridor',
  'low_ceiling',
  'eye_of_storm',
  'high_altitude',
]);

/**
 * Guardrail preventing unfair or conflicting mutator combinations (e.g., Black-Market Heist 2nd mutator).
 */
export function isIncompatibleMutatorPair(
  a: BountyMutatorId,
  b: BountyMutatorId
): boolean {
  if (a === b) return true;
  // Never stack two arena geometry modifiers simultaneously
  if (GEOMETRY_MUTATORS.has(a) && GEOMETRY_MUTATORS.has(b)) return true;
  const pair = new Set<BountyMutatorId>([a, b]);
  // Avoid unfair dense bullet/area-denial overlap inside shrunken corridors/eyes
  if (pair.has('eye_of_storm') && (pair.has('flak_barrage') || pair.has('crosswind'))) {
    return true;
  }
  if (pair.has('canyon_corridor') && (pair.has('swarm') || pair.has('crosswind'))) {
    return true;
  }
  if (pair.has('low_ceiling') && pair.has('swarm')) {
    return true;
  }
  return false;
}

/**
 * Second-mutator candidates for `primary`: crisp combat mutators only (never arena geometry,
 * which would shrink/zoom the arena mid-fight) that pair cleanly with it.
 */
export function getCompatibleSecondaryMutators(primary: BountyMutatorId): BountyMutatorId[] {
  return ALL_BOUNTY_MUTATOR_IDS.filter(
    (m) => !GEOMETRY_MUTATORS.has(m) && !isIncompatibleMutatorPair(primary, m)
  );
}

export function pickCompatibleSecondaryMutator(
  primary: BountyMutatorId,
  rng: () => number = Math.random
): BountyMutatorId {
  // Prefer crisp combat mutators for mid-stage Heist activation (never suddenly shrink/zoom arena geometry mid-fight)
  const candidates = getCompatibleSecondaryMutators(primary);
  return candidates[Math.floor(rng() * candidates.length)] ?? 'overcharged_munitions';
}

export const ALL_BOUNTY_VARIANTS: BountyVariant[] = [
  'standard',
  'double_boss',
  'convoy_intercept',
  'boss_rush',
  'stalker_hunt',
  'black_market_heist',
];

/**
 * Contract-type labels. `issuer` is the pre-faction legacy label, kept only as the
 * key for the §3 "Absorbs" mapping; UI shows the faction issuer via `getContractIssuer`.
 */
export const BOUNTY_VARIANT_LABELS: Record<
  BountyVariant,
  { title: string; badge: string; accentHex: string; issuer: string }
> = {
  standard: {
    title: 'Bounty Contract',
    badge: 'BOUNTY',
    accentHex: '#E11D48',
    issuer: 'Anonymous Dockmaster',
  },
  double_boss: {
    title: 'Twin-Crown Bounty',
    badge: 'BOUNTY · 2× BOSS',
    accentHex: '#C084FC',
    issuer: 'Inter-Stratum Insurance Syndicate',
  },
  convoy_intercept: {
    title: 'Ironclad Convoy',
    badge: 'BOUNTY · CONVOY',
    accentHex: '#F59E0B',
    issuer: 'Imperial Sky-Treasury Audit Desk',
  },
  boss_rush: {
    title: 'Tri-Ace Warrant',
    badge: 'BOUNTY · 3× BOSS RUSH',
    accentHex: '#FB7185',
    issuer: 'The Gilded Baron (Personal Grudge)',
  },
  stalker_hunt: {
    title: 'Hunted Warrant',
    badge: 'BOUNTY · STALKER',
    accentHex: '#38BDF8',
    issuer: 'Cloudline Harbor Patrol',
  },
  black_market_heist: {
    title: 'Black-Market Heist',
    badge: 'BOUNTY · DOUBLE OR NOTHING',
    accentHex: '#34D399',
    issuer: 'Unstamped Smuggler Guild',
  },
};

/**
 * Endless Dark-only physical Bounty Warrant drop chance with gentle dry-streak pity.
 */
export function getWarrantDropChance(
  source: DropSource,
  stagesSinceWarrant: number
): number {
  const pitySteps = Math.min(6, Math.max(0, Math.floor(stagesSinceWarrant)));
  if (source === 'boss') {
    return Math.min(0.45, 0.16 + pitySteps * 0.045);
  }
  if (source === 'elite') {
    return Math.min(0.18, 0.042 + pitySteps * 0.018);
  }
  return 0.007 + pitySteps * 0.002;
}

export function getMaxActiveBounties(mawBonuses?: CompiledMawBonuses): number {
  return mawBonuses ? mawBonuses.maxActiveBounties : MAX_ACTIVE_BOUNTIES;
}

export function getBountyMaxAttempts(mawBonuses?: CompiledMawBonuses): number {
  return 1 + Math.max(0, mawBonuses?.extraBountyAttempts ?? 0);
}

/**
 * Outcome of a failed/retreated sortie on `contract`: kept (with one more failed attempt) or
 * removed. Authored Case File steps are always kept and never count attempts (D5.3).
 */
export function resolveFailedBountyAttempt(
  contract: Pick<BountyContract, 'failedAttempts' | 'caseStepId'>,
  maxAttempts: number
): { preserved: boolean; attemptsRemaining: number; nextFailed: number } {
  if (contract.caseStepId) {
    return { preserved: true, attemptsRemaining: maxAttempts, nextFailed: Math.max(0, Math.floor(contract.failedAttempts ?? 0)) };
  }
  const nextFailed = Math.max(0, Math.floor(contract.failedAttempts ?? 0)) + 1;
  const preserved = nextFailed < maxAttempts;
  return { preserved, attemptsRemaining: preserved ? Math.max(0, maxAttempts - nextFailed) : 0, nextFailed };
}

export function getBountyAttemptsRemaining(
  contract: Pick<BountyContract, 'failedAttempts'>,
  mawBonuses?: CompiledMawBonuses
): number {
  const maxAttempts = getBountyMaxAttempts(mawBonuses);
  const failed = Math.max(0, Math.floor(contract.failedAttempts ?? 0));
  return Math.max(1, maxAttempts - failed);
}

/**
 * Legacy (pre-v5 contracts only) bonus Craft Orb odds on Bounty victory (no guaranteed orb).
 * v2 contracts use `getBountyBonusToolChance` plus their advertised tools.
 * Note: the very first Bounty clear ever awards 1 scripted Temper Forge Orb for the tutorial.
 */
export function getBountyClearOrbChance(
  variant: BountyVariant,
  mawBonuses?: CompiledMawBonuses
): number {
  const base =
    variant === 'boss_rush'
      ? 0.66
      : variant === 'double_boss'
        ? 0.58
        : variant === 'convoy_intercept' || variant === 'stalker_hunt'
          ? 0.5
          : variant === 'black_market_heist'
            ? 0.46
            : 0.42;
  const luckMult = mawBonuses?.orbLuckMult ?? 1;
  return Math.min(0.95, Number((base * luckMult).toFixed(3)));
}

/**
 * v2 clear bonus roll (§4.3): one extra tool from the issuing faction's pool, on top of the
 * guaranteed advertised tool(s). standard 25% · heist 28% · convoy/stalker 30% ·
 * double_boss 35% · boss_rush 40%; the Maw `orbLuckMult` refit still applies.
 */
export function getBountyBonusToolChance(
  variant: BountyVariant,
  mawBonuses?: CompiledMawBonuses
): number {
  const base =
    variant === 'boss_rush'
      ? 0.4
      : variant === 'double_boss'
        ? 0.35
        : variant === 'convoy_intercept' || variant === 'stalker_hunt'
          ? 0.3
          : variant === 'black_market_heist'
            ? 0.28
            : 0.25;
  const luckMult = mawBonuses?.orbLuckMult ?? 1;
  return Math.min(0.95, Number((base * luckMult).toFixed(3)));
}

/**
 * v2 contracts pay a guaranteed advertised tool, so in-run tool drops (boss/elite rolls and
 * Convoy cargo pods) are scaled down to land the resolved launch volume of ~1.8 tools per
 * clear (D4.2, §10 Q4). Without this the §4.3 table (guaranteed tool + 25–40% bonus +
 * unchanged drop odds) models at ~2.1. See docs/decisions/0006. Tune from telemetry.
 */
export const V2_COMBAT_TOOL_DROP_MULT = 0.62;
/** Legacy Convoy cargo pod tool chance (each of 3 pods). */
export const CONVOY_POD_TOOL_CHANCE = 0.55;

export function getConvoyPodToolChance(v2Contract = false): number {
  return v2Contract ? Number((CONVOY_POD_TOOL_CHANCE * V2_COMBAT_TOOL_DROP_MULT).toFixed(4)) : CONVOY_POD_TOOL_CHANCE;
}

/**
 * Physical Craft Orb drop chance during a Bounty sortie (goes to Escrow, never consumes gear drop slots).
 */
export function getBountyCombatOrbDropChance(
  source: DropSource,
  variant: BountyVariant,
  mawBonuses?: CompiledMawBonuses,
  /** v2 contracts (advertised payout) scale in-run tool drops by `V2_COMBAT_TOOL_DROP_MULT`. */
  v2Contract = false
): number {
  if (v2Contract) {
    return Number(
      (getBountyCombatOrbDropChance(source, variant, mawBonuses, false) * V2_COMBAT_TOOL_DROP_MULT).toFixed(4)
    );
  }
  const variantMult =
    variant === 'boss_rush'
      ? 1.24
      : variant === 'double_boss'
        ? 1.18
        : variant === 'convoy_intercept' || variant === 'stalker_hunt'
          ? 1.1
          : 1.0;
  const luckMult = mawBonuses?.orbLuckMult ?? 1;
  if (source === 'boss') return Math.min(0.52, 0.24 * variantMult * luckMult);
  if (source === 'elite') return Math.min(0.16, 0.048 * variantMult * luckMult);
  return 0;
}

/**
 * Ultra-rare physical Craft Orb jackpot chance strictly from true Void Act Bosses
 * during non-Bounty Endless Dark runs (Area Lv 41+). Elites and stage-end Minibosses
 * drop 0% so Bounties remain the premier crafting orb engine.
 */
export function getEndlessDarkCombatOrbDropChance(source: DropSource): number {
  if (source === 'boss') return 0.01;
  return 0;
}

/**
 * Resolves the canonical Act/Void primary boss for any stage (including sub-stages)
 * so Double Boss Bounties always pair two true bosses.
 */
const ACT_BOSS_CYCLE: readonly BountyBossKind[] = [
  'boss_zeppelin',
  'boss_arachne',
  'boss_ignis',
  'boss_purrdition',
];

export function getPrimaryBossKindForStage(stageId: string): BountyBossKind {
  const stage = getStageById(stageId);
  // Final Maw contracts sit on Charybdis depths, so the trench's own leviathan is the Mark (§8.2).
  if (stage.isFinalMaw) return 'boss_maw_leviathan';
  // Eternal Light finales are Celestial minibosses or Solarius, neither in the Bounty pool
  // (Solarius is never a Bounty target), so the Spire borrows the act-boss cycle.
  if (stage.isEternalLight) {
    return ACT_BOSS_CYCLE[Math.max(0, (stage.lightStageIndex ?? 1) - 1) % ACT_BOSS_CYCLE.length];
  }
  if (
    stage.finaleEnemyKind === 'boss_zeppelin' ||
    stage.finaleEnemyKind === 'boss_arachne' ||
    stage.finaleEnemyKind === 'boss_ignis' ||
    stage.finaleEnemyKind === 'boss_purrdition' ||
    stage.finaleEnemyKind === 'boss_nyx_void' ||
    stage.finaleEnemyKind === 'boss_vault_king'
  ) {
    return stage.finaleEnemyKind;
  }
  if (stage.isEndlessDark) {
    return ACT_BOSS_CYCLE[Math.max(0, stage.stageIndex - 1) % ACT_BOSS_CYCLE.length];
  }
  if (stage.actNumber === 1) return 'boss_zeppelin';
  if (stage.actNumber === 2) return 'boss_arachne';
  if (stage.actNumber === 3) return 'boss_ignis';
  return 'boss_purrdition';
}

/**
 * Stalker Hunt's roaming ace. Charybdis is a top-anchored trench leviathan that cannot
 * retreat and re-enter, so Maw contracts send Nyx's Eclipse flagship to stalk instead.
 */
export function getBountyStalkerKindForStage(stageId: string): BountyBossKind {
  const primary = getPrimaryBossKindForStage(stageId);
  return primary === 'boss_maw_leviathan' ? 'boss_nyx_void' : primary;
}

/** Companion / Tri-Ace pool: T2 act bosses + Nyx. Charybdis is never doubled. */
const DOUBLE_BOSS_POOL: BountyBossKind[] = [
  'boss_zeppelin',
  'boss_arachne',
  'boss_ignis',
  'boss_purrdition',
  'boss_nyx_void',
];

function pickCompanionBossKind(
  primary: BountyBossKind,
  rng: () => number = Math.random
): BountyBossKind {
  const pool = DOUBLE_BOSS_POOL.filter((b) => b !== primary);
  return pool[Math.floor(rng() * pool.length)] ?? 'boss_nyx_void';
}

function pickBossRushLineup(
  primary: BountyBossKind,
  rng: () => number = Math.random
): BountyBossKind[] {
  const pool = DOUBLE_BOSS_POOL.filter((b) => b !== primary);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return [pool[0] ?? 'boss_zeppelin', pool[1] ?? 'boss_arachne', primary];
}

/** Legacy global variant roll (dev tools only; writs roll per faction via `rollFactionVariant`). */
function rollRandomBountyVariant(rng: () => number = Math.random): BountyVariant {
  const r = rng();
  if (r < 0.34) return 'standard';
  if (r < 0.52) return 'double_boss';
  if (r < 0.66) return 'convoy_intercept';
  if (r < 0.78) return 'boss_rush';
  if (r < 0.9) return 'stalker_hunt';
  return 'black_market_heist';
}

let bountyUidCounter = 1;
export function nextBountyUid(): string {
  bountyUidCounter += 1;
  return `bnty_${Date.now().toString(36)}_${bountyUidCounter}_${Math.floor(Math.random() * 9999)}`;
}

/** Variant pick from a faction's preferred contract types (§3). */
export function rollFactionVariant(factionId: FactionId, rng: () => number = Math.random): BountyVariant {
  const weights = FACTIONS[factionId].variantWeights;
  const entries = (Object.entries(weights) as Array<[BountyVariant, number]>).filter(([, w]) => w > 0);
  let total = 0;
  for (const [, w] of entries) total += w;
  let r = rng() * total;
  for (const [variant, w] of entries) {
    r -= w;
    if (r < 0) return variant;
  }
  return entries[entries.length - 1]?.[0] ?? 'standard';
}

/**
 * Per-pillar mutator exclusions (Phase 4, §8.2), from `npm run boss-audit` (Charybdis arena
 * checks) and `npm run trigger-audit`. Dark keeps every mutator.
 */
const PILLAR_EXCLUDED_MUTATORS: Record<BountyPillar, readonly BountyMutatorId[]> = {
  dark: [],
  maw: [],
  light: [],
};

export function getPillarExcludedMutators(pillar: BountyPillar): readonly BountyMutatorId[] {
  return PILLAR_EXCLUDED_MUTATORS[pillar];
}

export function isIncompatiblePillarMutator(pillar: BountyPillar, mutatorId: BountyMutatorId): boolean {
  return PILLAR_EXCLUDED_MUTATORS[pillar].includes(mutatorId);
}

/** Mutators each variant may roll (Boss Rush & Convoy skip wave-structure Sky Events). */
export function getEligibleMutatorsForVariant(variant: BountyVariant): BountyMutatorId[] {
  if (variant === 'boss_rush') {
    return ALL_BOUNTY_MUTATOR_IDS.filter(
      (m) => m !== 'crosswind' && m !== 'swarm' && m !== 'twin_link'
    );
  }
  if (variant === 'convoy_intercept') {
    return ALL_BOUNTY_MUTATOR_IDS.filter((m) => m !== 'crosswind');
  }
  return ALL_BOUNTY_MUTATOR_IDS;
}

/**
 * Creates a Bounty Contract on a random cleared stage (Acts 1–4 or Endless Dark) that does
 * not already carry an active Bounty. Returns `null` if at cap or no eligible stages.
 * Since Phase 2 the Warrant Board builds offers through this (passing `factionId`,
 * `advertisedTools`, `excludeStageIds` and a seeded `rng`); every random pick uses `rng`.
 */
export function createBountyContract(
  clearedStageIds: string[],
  activeBounties: BountyContract[],
  options?: {
    forcedVariant?: BountyVariant;
    forcedStageId?: string;
    forcedMutatorId?: BountyMutatorId;
    source?: BountyContract['source'];
    allowReplaceWhenForced?: boolean;
    maxActiveBounties?: number;
    /** Every random pick (stage, variant, mutator, bosses, Mark) uses this. */
    rng?: () => number;
    /** Issuer; defaults to the legacy variant mapping (dev tools). */
    factionId?: FactionId;
    /** v2 guaranteed payout. Omit for a legacy-rules contract. */
    advertisedTools?: CraftOrbId[];
    /** Stages to avoid besides active contracts (other offers on the same writ). */
    excludeStageIds?: readonly string[];
  }
): BountyContract | null {
  const rng = options?.rng ?? Math.random;
  const allowAtCap = Boolean(options?.allowReplaceWhenForced);
  const cap = Math.max(MAX_ACTIVE_BOUNTIES, options?.maxActiveBounties ?? MAX_ACTIVE_BOUNTIES);
  if (!allowAtCap && activeBounties.length >= cap) {
    return null;
  }

  const occupied = new Set(activeBounties.map((b) => b.stageId));
  for (const id of options?.excludeStageIds ?? []) occupied.add(id);
  let stageId = options?.forcedStageId;
  if (!stageId) {
    const eligible = clearedStageIds.filter((id) => !occupied.has(id));
    if (eligible.length === 0) return null;
    stageId = eligible[Math.floor(rng() * eligible.length)];
  } else if (!allowAtCap && occupied.has(stageId)) {
    return null;
  }

  const variant: BountyVariant =
    options?.forcedVariant ??
    (options?.factionId ? rollFactionVariant(options.factionId, rng) : rollRandomBountyVariant(rng));
  const stagePillar = getBountyPillarForStageId(stageId);
  const eligibleMutators = getEligibleMutatorsForVariant(variant).filter(
    (m) => !isIncompatiblePillarMutator(stagePillar, m)
  );
  const mutatorId: BountyMutatorId =
    options?.forcedMutatorId ??
    eligibleMutators[Math.floor(rng() * eligibleMutators.length)];

  const primaryBoss = getPrimaryBossKindForStage(stageId);
  const companionBossKind =
    variant === 'double_boss' ? pickCompanionBossKind(primaryBoss, rng) : undefined;
  const bossRushKinds =
    variant === 'boss_rush' ? pickBossRushLineup(primaryBoss, rng) : undefined;
  const factionId = options?.factionId ?? getFactionForVariant(variant);
  const markName = generateMarkName(factionId, primaryBoss, rng).name;

  return {
    id: nextBountyUid(),
    stageId,
    variant,
    mutatorId,
    companionBossKind,
    bossRushKinds,
    createdAt: Date.now(),
    source: options?.source ?? 'warrant_drop',
    factionId,
    markName,
    ...(options?.advertisedTools ? { advertisedTools: [...options.advertisedTools] } : {}),
  };
}

/** The faction that issued a contract (legacy contracts fall back to the variant mapping). */
export function getContractFactionId(contract: Pick<BountyContract, 'factionId' | 'variant'>): FactionId {
  return contract.factionId ?? getFactionForVariant(contract.variant);
}

/** Primary boss whose hull class names the Mark ("foundry cruiser", ...). */
export function getContractPrimaryBossKind(contract: Pick<BountyContract, 'stageId'>): BountyBossKind {
  return getPrimaryBossKindForStage(contract.stageId);
}

/** UI issuer line for contract cards: "Mr. Aldous Thrimble · Cloudline Underwriters". */
export function getContractIssuer(contract: Pick<BountyContract, 'factionId' | 'variant'>): {
  factionId: FactionId;
  issuerName: string;
  factionName: string;
  accentHex: string;
} {
  const factionId = getContractFactionId(contract);
  const faction = FACTIONS[factionId];
  return {
    factionId,
    issuerName: faction.issuerName,
    factionName: faction.name,
    accentHex: faction.accentHex,
  };
}

/**
 * Computes dynamic Bounty enemy scaling and top drop iLvl from the player's
 * current highest unlocked Endless Dark frontier level, evaluated Offense tier (`buildTier`),
 * and evaluated Defense tier (`defenseTier`):
 *  - Enemy HP & Armor (`enemyLevel`) scales smoothly with Offense tier so every tier is
 *    largely clearable while staying genuinely challenging:
 *      D: -22 · C: -14 · B: -2 · A: +2 · S: +5 · S+: +8..+15
 *  - Enemy Attack & Bullet Speed (`enemyAttackLevel`) scales separately with Defense tier
 *    so fortified rigs feel real pressure without turning B/C/D mutator runs into 2-shot cliffs:
 *      D: -8 · C: -5 · B: -2 · A: +0 · S: +2 · S+: +4 (with D: -12 / C: -7 offense caps)
 *  - Every tier (including D and C) earns catapulting loot ABOVE frontierLevel (+2..+9 chase)
 *    while preserving strictly better top-end ceilings for higher tiers.
 */
export function computeBountyScaling(
  highestUnlockedDarkDepth: number,
  buildTier: 'S+' | 'S' | 'A' | 'B' | 'C' | 'D',
  buildPowerRatio?: number,
  defenseTier?: 'S+' | 'S' | 'A' | 'B' | 'C' | 'D',
  mawBonuses?: CompiledMawBonuses
): BountyRunScaling {
  const depth = Math.max(1, Math.min(50, Math.floor(highestUnlockedDarkDepth)));
  return computeBountyScalingForFrontier(
    { frontierLevel: ENDLESS_DARK_LEVEL_FLOOR - 1 + depth, pillar: 'dark' },
    buildTier,
    buildPowerRatio,
    defenseTier,
    mawBonuses
  );
}

/**
 * Frontier a contract scales from (§8.3): Final Maw and Eternal Light contracts use the
 * contract stage's own area level (91–140); Act and Endless Dark contracts keep the player's
 * deepest unlocked Endless Dark frontier (41–90), exactly as before Phase 4.
 */
export function getContractScalingFrontier(
  stageId: string,
  highestUnlockedDarkDepth: number
): { frontierLevel: number; pillar: BountyPillar } {
  const pillar = getBountyPillarForStageId(stageId);
  if (pillar === 'dark') {
    const depth = Math.max(1, Math.min(50, Math.floor(highestUnlockedDarkDepth)));
    return { frontierLevel: ENDLESS_DARK_LEVEL_FLOOR - 1 + depth, pillar };
  }
  const areaLevel = getStageById(stageId).areaLevel;
  return { frontierLevel: Math.max(ENDLESS_DARK_LEVEL_FLOOR, Math.min(BOUNTY_LOOT_HARD_CAP, areaLevel)), pillar };
}

/**
 * Pillar-aware core of `computeBountyScaling`. The per-tier offense/defense deltas and loot
 * chase offsets are identical for every pillar; only the ceilings differ:
 *  - dark: iLvl 96 / enemy 115 (Abyssal Warrant Overclock lifts both, up to 140 / 145);
 *  - maw & light: iLvl `min(140, frontier + chase)`, enemy `frontier + delta` up to 148.
 * The Overclock keeps its iLvl/rarity/enemy bonus in the endgame but never passes 140 loot.
 */
export function computeBountyScalingForFrontier(
  frontier: { frontierLevel: number; pillar: BountyPillar },
  buildTier: 'S+' | 'S' | 'A' | 'B' | 'C' | 'D',
  buildPowerRatio?: number,
  defenseTier?: 'S+' | 'S' | 'A' | 'B' | 'C' | 'D',
  mawBonuses?: CompiledMawBonuses
): BountyRunScaling {
  const pillar = frontier.pillar;
  const endgame = pillar !== 'dark';
  const frontierLevel = endgame
    ? Math.max(ENDLESS_DARK_LEVEL_FLOOR, Math.min(BOUNTY_LOOT_HARD_CAP, Math.floor(frontier.frontierLevel)))
    : Math.max(ENDLESS_DARK_LEVEL_FLOOR, Math.min(90, Math.floor(frontier.frontierLevel)));
  const lowTierEnemyFloor = 34;

  // Single Maw Refit upgrade: Abyssal Warrant Overclock boosts Bounty item iLvl & item rarity (NOT orbs)
  const escalationRank = Math.max(0, mawBonuses?.bountyEscalationRank ?? 0);
  const ilvlBonus = escalationRank > 0 ? (mawBonuses?.bountyIlvlBonus ?? 0) : 0;
  const rarityLuckAdd = escalationRank > 0 ? (mawBonuses?.bountyRarityLuckAdd ?? 0) : 0;
  const escalatedEnemyBonus = escalationRank > 0 ? (mawBonuses?.bountyEnemyLevelBonus ?? 0) : 0;
  const escalatedAtkBonus = escalationRank > 0 ? Math.round(escalatedEnemyBonus * 0.5) : 0;
  const maxIlvlCap = endgame
    ? BOUNTY_LOOT_HARD_CAP
    : escalationRank > 0
      ? Math.min(BOUNTY_ESCALATED_MAX_ILVL_CAP, Math.max(BOUNTY_MAX_ILVL_CAP, 90 + ilvlBonus))
      : BOUNTY_MAX_ILVL_CAP;
  const maxEnemyCap = endgame
    ? BOUNTY_ENDGAME_MAX_ENEMY_LEVEL
    : escalationRank > 0
      ? Math.min(BOUNTY_ESCALATED_MAX_ENEMY_LEVEL, BOUNTY_MAX_ENEMY_LEVEL + escalatedEnemyBonus)
      : BOUNTY_MAX_ENEMY_LEVEL;
  const maxAtkCap = endgame
    ? BOUNTY_ENDGAME_MAX_ENEMY_LEVEL
    : escalationRank > 0
      ? Math.min(135, BOUNTY_MAX_ENEMY_LEVEL + escalatedAtkBonus)
      : BOUNTY_MAX_ENEMY_LEVEL;

  const effectiveDefTier: 'S+' | 'S' | 'A' | 'B' | 'C' | 'D' =
    defenseTier ?? (buildTier === 'D' || buildTier === 'C' ? buildTier : 'B');
  const defAttackDelta: Record<'S+' | 'S' | 'A' | 'B' | 'C' | 'D', number> = {
    D: -8,
    C: -5,
    B: -2,
    A: 0,
    S: 2,
    'S+': 4,
  };
  const maxOffenseAtkCap =
    buildTier === 'D'
      ? Math.max(lowTierEnemyFloor, frontierLevel - 12 + escalatedAtkBonus)
      : buildTier === 'C'
        ? Math.max(lowTierEnemyFloor, frontierLevel - 7 + escalatedAtkBonus)
        : maxAtkCap;
  const enemyAttackLevel = Math.min(
    maxAtkCap,
    maxOffenseAtkCap,
    Math.max(lowTierEnemyFloor, frontierLevel + defAttackDelta[effectiveDefTier] + escalatedAtkBonus)
  );

  if (buildTier === 'D') {
    const enemyLevel = Math.min(
      maxEnemyCap,
      Math.max(lowTierEnemyFloor, frontierLevel - 22 + escalatedEnemyBonus)
    );
    return {
      frontierLevel,
      enemyLevel,
      enemyAttackLevel,
      buildTier,
      defenseTier: effectiveDefTier,
      pillar,
      lootMinIlvl: Math.min(maxIlvlCap, Math.max(ENDLESS_DARK_LEVEL_FLOOR, frontierLevel + ilvlBonus)),
      lootMaxIlvl: Math.min(maxIlvlCap, frontierLevel + 3 + ilvlBonus),
      finaleChaseMin: Math.min(maxIlvlCap, frontierLevel + 2 + ilvlBonus),
      finaleChaseMax: Math.min(maxIlvlCap, frontierLevel + 5 + ilvlBonus),
      wardenChanceBoost: Number((0.05 + rarityLuckAdd).toFixed(3)),
    };
  }

  if (buildTier === 'C') {
    const enemyLevel = Math.min(
      maxEnemyCap,
      Math.max(lowTierEnemyFloor, frontierLevel - 14 + escalatedEnemyBonus)
    );
    return {
      frontierLevel,
      enemyLevel,
      enemyAttackLevel,
      buildTier,
      defenseTier: effectiveDefTier,
      pillar,
      lootMinIlvl: Math.min(maxIlvlCap, Math.max(ENDLESS_DARK_LEVEL_FLOOR, frontierLevel + ilvlBonus)),
      lootMaxIlvl: Math.min(maxIlvlCap, frontierLevel + 4 + ilvlBonus),
      finaleChaseMin: Math.min(maxIlvlCap, frontierLevel + 2 + ilvlBonus),
      finaleChaseMax: Math.min(maxIlvlCap, frontierLevel + 6 + ilvlBonus),
      wardenChanceBoost: Number((0.065 + rarityLuckAdd).toFixed(3)),
    };
  }

  // Softer upward enemy HP scaling for strong Offense builds (lets enemies fire patterns without bullet-sponge walls)
  let enemyLevelBonus = -2; // B-tier slight relief to offset permanent mutators & Twin-Crown encounters
  if (buildTier === 'A') {
    enemyLevelBonus = 2;
  } else if (buildTier === 'S') {
    enemyLevelBonus = 5;
  } else if (buildTier === 'S+') {
    const effectiveRatio = Math.max(2.8, buildPowerRatio ?? 3.0);
    // Keep S+ rigs feeling decisively faster (~1.85x edge) while giving bosses real pattern time
    // using Endless Dark HP growth (1.52x per 10 levels above Lv 40).
    const desiredHpMult = Math.max(1.45, effectiveRatio / 1.85);
    const dynamicBonus = Math.round((10 * Math.log(desiredHpMult)) / Math.log(1.52));
    enemyLevelBonus = Math.max(8, Math.min(15, dynamicBonus));
  }

  const enemyLevel = Math.min(
    maxEnemyCap,
    Math.max(ENDLESS_DARK_LEVEL_FLOOR, frontierLevel + enemyLevelBonus + escalatedEnemyBonus)
  );
  const extraTop =
    buildTier === 'S+' ? 6 : buildTier === 'S' ? 6 : buildTier === 'A' ? 5 : 5;
  const chaseTop =
    buildTier === 'S+' ? 9 : buildTier === 'S' ? 9 : buildTier === 'A' ? 8 : 7;
  const baseWardenBoost =
    buildTier === 'S+' ? 0.11 : buildTier === 'S' ? 0.095 : buildTier === 'A' ? 0.085 : 0.08;
  const wardenChanceBoost = Number((baseWardenBoost + rarityLuckAdd).toFixed(3));

  return {
    frontierLevel,
    enemyLevel,
    enemyAttackLevel,
    buildTier,
    defenseTier: effectiveDefTier,
    pillar,
    lootMinIlvl: Math.min(maxIlvlCap, Math.max(ENDLESS_DARK_LEVEL_FLOOR, frontierLevel + ilvlBonus)),
    lootMaxIlvl: Math.min(maxIlvlCap, frontierLevel + extraTop + ilvlBonus),
    finaleChaseMin: Math.min(maxIlvlCap, frontierLevel + 3 + ilvlBonus),
    finaleChaseMax: Math.min(maxIlvlCap, frontierLevel + chaseTop + ilvlBonus),
    wardenChanceBoost,
  };
}

/**
 * Rolls an item level inside the Bounty scaling envelope (used for Escrow drops & Bounty spoils).
 */
export function rollBountyDropItemLevel(
  scaling: BountyRunScaling,
  source: 'regular' | 'elite' | 'boss' | 'boss_bonus',
  allowFinaleChase = false
): number {
  if (allowFinaleChase && Math.random() < 0.48) {
    const lo = scaling.finaleChaseMin;
    const hi = Math.max(lo, scaling.finaleChaseMax);
    return lo + Math.floor(Math.random() * (hi - lo + 1));
  }
  const lo = scaling.lootMinIlvl;
  const hi = Math.max(lo, scaling.lootMaxIlvl);
  if (lo >= hi) return hi;
  const sourceSkew =
    source === 'boss' ? 0.35 : source === 'boss_bonus' ? 0.25 : source === 'elite' ? 0.16 : 0;
  const tri = (Math.random() + Math.random()) * 0.5;
  const shifted = Math.max(0, Math.min(1, tri + sourceSkew));
  return Math.max(lo, Math.min(hi, Math.round(lo + shifted * (hi - lo))));
}

function safePrimaryBossKind(stageId: string): BountyBossKind {
  try {
    return getPrimaryBossKindForStage(stageId);
  } catch {
    return 'boss_zeppelin';
  }
}

/**
 * Sanitizes persisted Bounty contracts loaded from localStorage.
 */
export function sanitizeBountyContracts(
  raw: unknown,
  maxActiveBounties = MAX_ACTIVE_BOUNTIES + 2
): BountyContract[] {
  if (!Array.isArray(raw)) return [];
  const seenStages = new Set<string>();
  const validMutators = new Set<string>(ALL_BOUNTY_MUTATOR_IDS);
  const out: BountyContract[] = [];
  const validVariants = new Set<string>(ALL_BOUNTY_VARIANTS);
  const validBossKinds = new Set<string>([
    'boss_zeppelin',
    'boss_arachne',
    'boss_ignis',
    'boss_purrdition',
    'boss_nyx_void',
    'boss_vault_king',
    'boss_maw_leviathan',
  ]);
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Omit<
      Partial<BountyContract>,
      | 'variant'
      | 'source'
      | 'companionBossKind'
      | 'bossRushKinds'
      | 'factionId'
      | 'markName'
      | 'advertisedTools'
      | 'advertisedSchematic'
      | 'caseStepId'
      | 'offerLine'
      | 'contested'
      | 'slightedFactionId'
      | 'winback'
      | 'rookTip'
      | 'bossEvolutionTiers'
      | 'bossHpScales'
      | 'forcedSecondaryMutatorId'
      | 'finaleBossKind'
      | 'heistPreDoubled'
      | 'rookArc'
    > & {
      variant?: string;
      source?: string;
      companionBossKind?: string;
      bossRushKinds?: unknown;
      factionId?: unknown;
      markName?: unknown;
      advertisedTools?: unknown;
      advertisedSchematic?: unknown;
      caseStepId?: unknown;
      offerLine?: unknown;
      contested?: unknown;
      slightedFactionId?: unknown;
      winback?: unknown;
      rookTip?: unknown;
      bossEvolutionTiers?: unknown;
      bossHpScales?: unknown;
      forcedSecondaryMutatorId?: unknown;
      finaleBossKind?: unknown;
      heistPreDoubled?: unknown;
      rookArc?: unknown;
    };
    if (typeof c.stageId !== 'string' || seenStages.has(c.stageId)) continue;
    // Phase 4: drop contracts on stages that can never carry one (e.g. a pre-Phase-4 offer on
    // Solarius' Crown of Dawn, which the old roller could pick from cleared Spire stage ids).
    if (!isBountyEligibleStageId(c.stageId)) continue;
    // Drop legacy removed baron_ambush contracts cleanly from older saves
    if (c.variant === 'baron_ambush') continue;
    const variant: BountyVariant =
      typeof c.variant === 'string' && validVariants.has(c.variant)
        ? (c.variant as BountyVariant)
        : 'standard';
    const mutatorId: BountyMutatorId =
      typeof c.mutatorId === 'string' && validMutators.has(c.mutatorId)
        ? (c.mutatorId as BountyMutatorId)
        : 'flak_barrage';
    const companionBossKind =
      typeof c.companionBossKind === 'string' &&
      validBossKinds.has(c.companionBossKind) &&
      c.companionBossKind !== 'boss_maw_leviathan'
        ? (c.companionBossKind as BountyBossKind)
        : undefined;
    const bossRushKinds =
      variant === 'boss_rush' && Array.isArray(c.bossRushKinds)
        ? c.bossRushKinds.filter(
            (k): k is BountyBossKind => typeof k === 'string' && validBossKinds.has(k)
          )
        : undefined;
    seenStages.add(c.stageId);
    // Phase 1 backfill: older contracts gain an issuer (legacy variant mapping) and a Named Mark.
    const factionId: FactionId = isFactionId(c.factionId)
      ? c.factionId
      : getFactionForVariant(variant);
    const markName =
      typeof c.markName === 'string' && c.markName.trim().length > 0
        ? c.markName.trim().slice(0, 48)
        : generateMarkName(factionId, safePrimaryBossKind(c.stageId)).name;
    out.push({
      id: typeof c.id === 'string' && c.id.length > 0 ? c.id : nextBountyUid(),
      stageId: c.stageId,
      variant,
      mutatorId,
      companionBossKind,
      // Phase 5: authored rushes may run 2 rounds (capstone Nyx -> Charybdis); random ones run 3.
      bossRushKinds:
        bossRushKinds && bossRushKinds.length >= MIN_BOSS_RUSH_ROUNDS
          ? bossRushKinds.slice(0, MAX_BOSS_RUSH_ROUNDS)
          : variant === 'boss_rush'
            ? pickBossRushLineup(getPrimaryBossKindForStage(c.stageId))
            : undefined,
      createdAt: typeof c.createdAt === 'number' ? c.createdAt : Date.now(),
      source:
        c.source === 'bazaar_purchase' || c.source === 'dev'
          ? c.source
          : 'warrant_drop',
      failedAttempts:
        typeof c.failedAttempts === 'number' &&
        Number.isFinite(c.failedAttempts) &&
        c.failedAttempts > 0
          ? Math.floor(c.failedAttempts)
          : undefined,
      factionId,
      markName,
      ...sanitizeContractV2Fields(c, factionId),
      ...sanitizeAuthoredContractFields(c, mutatorId, c.stageId, variant, validBossKinds),
    });
    if (out.length >= maxActiveBounties) break;
  }
  return out;
}

const MAX_ADVERTISED_TOOLS = 4;

function sanitizeToolList(raw: unknown): CraftOrbId[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter((t): t is CraftOrbId => typeof t === 'string' && VALID_TOOL_IDS.has(t))
    .slice(0, MAX_ADVERTISED_TOOLS);
}

function sanitizeShortLine(raw: unknown): string | undefined {
  return typeof raw === 'string' && raw.trim().length > 0 ? raw.trim().slice(0, 200) : undefined;
}

/** v5 contract fields (§7). `advertisedTools` stays absent on legacy contracts. */
function sanitizeContractV2Fields(
  c: {
    advertisedTools?: unknown;
    advertisedSchematic?: unknown;
    caseStepId?: unknown;
    offerLine?: unknown;
    contested?: unknown;
    slightedFactionId?: unknown;
    winback?: unknown;
  },
  factionId: FactionId
): Partial<BountyContract> {
  const out: Partial<BountyContract> = {};
  const tools = sanitizeToolList(c.advertisedTools);
  if (tools) out.advertisedTools = tools;
  if (typeof c.advertisedSchematic === 'string' && getSchematicById(c.advertisedSchematic)) {
    out.advertisedSchematic = c.advertisedSchematic;
  }
  if (typeof c.caseStepId === 'string' && c.caseStepId.length > 0) {
    out.caseStepId = c.caseStepId.slice(0, 64);
  }
  const offerLine = sanitizeShortLine(c.offerLine);
  if (offerLine) out.offerLine = offerLine;
  if (c.contested && typeof c.contested === 'object' && !Array.isArray(c.contested)) {
    const raw = c.contested as { factionId?: unknown; advertisedTools?: unknown; offerLine?: unknown };
    const rivalTools = sanitizeToolList(raw.advertisedTools);
    if (isFactionId(raw.factionId) && raw.factionId !== factionId && rivalTools) {
      const side: ContestedClaimSide = { factionId: raw.factionId, advertisedTools: rivalTools };
      const rivalLine = sanitizeShortLine(raw.offerLine);
      if (rivalLine) side.offerLine = rivalLine;
      out.contested = side;
    }
  }
  if (isFactionId(c.slightedFactionId) && c.slightedFactionId !== factionId) {
    out.slightedFactionId = c.slightedFactionId;
  }
  if (c.winback === true) out.winback = true;
  return out;
}

/**
 * Authored contract options (Phase 5 Case Files). Every field is optional and dropped when
 * invalid: evolution tiers 1–5 per known boss, HP scales clamped to 0.3–1.5, a forced
 * secondary mutator only when it pairs with the primary and the stage's pillar, a finale boss
 * from the Bounty pool (never Charybdis outside the Maw), a pre-doubled flag only on a Heist,
 * and a known Rook arc role.
 */
function sanitizeAuthoredContractFields(
  c: {
    rookTip?: unknown;
    bossEvolutionTiers?: unknown;
    bossHpScales?: unknown;
    forcedSecondaryMutatorId?: unknown;
    finaleBossKind?: unknown;
    heistPreDoubled?: unknown;
    rookArc?: unknown;
  },
  mutatorId: BountyMutatorId,
  stageId: string,
  variant: BountyVariant,
  validBossKinds: ReadonlySet<string>
): Partial<BountyContract> {
  const out: Partial<BountyContract> = {};
  if (c.rookTip === true) out.rookTip = true;
  const isRecord = (v: unknown): v is Record<string, unknown> =>
    Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  if (isRecord(c.bossEvolutionTiers)) {
    const tiers: Partial<Record<BountyBossKind, 1 | 2 | 3 | 4 | 5>> = {};
    for (const [k, v] of Object.entries(c.bossEvolutionTiers)) {
      if (!validBossKinds.has(k) || typeof v !== 'number' || !Number.isFinite(v)) continue;
      tiers[k as BountyBossKind] = Math.max(1, Math.min(5, Math.round(v))) as 1 | 2 | 3 | 4 | 5;
    }
    if (Object.keys(tiers).length > 0) out.bossEvolutionTiers = tiers;
  }
  if (isRecord(c.bossHpScales)) {
    const scales: Partial<Record<BountyBossKind, number>> = {};
    for (const [k, v] of Object.entries(c.bossHpScales)) {
      if (!validBossKinds.has(k) || typeof v !== 'number' || !Number.isFinite(v)) continue;
      scales[k as BountyBossKind] = Math.max(0.3, Math.min(1.5, v));
    }
    if (Object.keys(scales).length > 0) out.bossHpScales = scales;
  }
  const pillar = getBountyPillarForStageId(stageId);
  if (
    typeof c.forcedSecondaryMutatorId === 'string' &&
    (ALL_BOUNTY_MUTATOR_IDS as readonly string[]).includes(c.forcedSecondaryMutatorId)
  ) {
    const sec = c.forcedSecondaryMutatorId as BountyMutatorId;
    if (!isIncompatibleMutatorPair(mutatorId, sec) && !isIncompatiblePillarMutator(pillar, sec)) {
      out.forcedSecondaryMutatorId = sec;
    }
  }
  if (
    typeof c.finaleBossKind === 'string' &&
    validBossKinds.has(c.finaleBossKind) &&
    (c.finaleBossKind !== 'boss_maw_leviathan' || pillar === 'maw')
  ) {
    out.finaleBossKind = c.finaleBossKind as BountyBossKind;
  }
  if (c.heistPreDoubled === true && variant === 'black_market_heist') out.heistPreDoubled = true;
  if (c.rookArc === 'stalker' || c.rookArc === 'raid' || c.rookArc === 'duel') out.rookArc = c.rookArc;
  return out;
}

/**
 * Authored second mutator (Phase 5 capstone): applied from wave 1 only when it pairs with the
 * primary and isn't excluded on the contract stage's pillar. Returns `null` when absent/invalid.
 */
export function resolveForcedSecondaryMutator(
  contract: Pick<BountyContract, 'mutatorId' | 'forcedSecondaryMutatorId' | 'stageId'>
): BountyMutatorId | null {
  const sec = contract.forcedSecondaryMutatorId;
  if (!sec) return null;
  if (isIncompatibleMutatorPair(contract.mutatorId, sec)) return null;
  if (isIncompatiblePillarMutator(getBountyPillarForStageId(contract.stageId), sec)) return null;
  return sec;
}

/** Boss Rush rounds: authored lineups may run 2 (capstone); random lineups always run 3. */
export const MIN_BOSS_RUSH_ROUNDS = 2;
export const MAX_BOSS_RUSH_ROUNDS = 3;
const BOSS_RUSH_ROUND_HP_SCALES: readonly number[] = [0.55, 0.65, 0.8];

/** Number of Boss Rush rounds for a contract (its lineup length, 2..3; default 3). */
export function getBossRushRoundCount(contract: Pick<BountyContract, 'bossRushKinds'>): number {
  const n = contract.bossRushKinds?.length ?? MAX_BOSS_RUSH_ROUNDS;
  return Math.max(MIN_BOSS_RUSH_ROUNDS, Math.min(MAX_BOSS_RUSH_ROUNDS, n));
}

/**
 * HP scale of Boss Rush round `round` (1-based) out of `totalRounds`. A 3-round rush keeps
 * 0.55 / 0.65 / 0.8; a 2-round rush uses the last two (0.65 / 0.8) so the pair still ramps.
 */
export function getBossRushRoundHpScale(round: number, totalRounds: number): number {
  const total = Math.max(MIN_BOSS_RUSH_ROUNDS, Math.min(MAX_BOSS_RUSH_ROUNDS, Math.floor(totalRounds)));
  const offset = BOSS_RUSH_ROUND_HP_SCALES.length - total;
  const idx = Math.max(0, Math.min(total - 1, Math.floor(round) - 1)) + offset;
  return BOSS_RUSH_ROUND_HP_SCALES[idx];
}

/** Variant labels for a specific contract: a 2-round authored Boss Rush reads "Twin-Ace". */
export function getContractVariantLabel(
  contract: Pick<BountyContract, 'variant' | 'bossRushKinds'>
): (typeof BOUNTY_VARIANT_LABELS)[BountyVariant] {
  const base = BOUNTY_VARIANT_LABELS[contract.variant];
  if (contract.variant === 'boss_rush' && getBossRushRoundCount(contract) === 2) {
    return { ...base, title: 'Twin-Ace Warrant', badge: 'BOUNTY · 2× BOSS RUSH' };
  }
  return base;
}

/** Hover text for a contract seal: issuer, faction and Mark. */
export function getContractSealTooltip(
  contract: Pick<BountyContract, 'factionId' | 'variant' | 'markName' | 'bossRushKinds'>
): string {
  const issuer = getContractIssuer(contract);
  const wanted = contract.markName ? ` · Wanted: the ${contract.markName}` : '';
  return `${getContractVariantLabel(contract).title} · Issued by ${issuer.issuerName}, ${issuer.factionName}${wanted}`;
}
