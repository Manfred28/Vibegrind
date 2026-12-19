import { getStageById } from './campaign';
import {
  BountyBossKind,
  BountyContract,
  BountyMutatorId,
  BountyRunScaling,
  BountyVariant,
  CompiledMawBonuses,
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
    shortRule: 'Rook Calloway dives in to snatch uncollected Escrow drops · Shoot him down for double spoils',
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

export function pickCompatibleSecondaryMutator(
  primary: BountyMutatorId,
  rng: () => number = Math.random
): BountyMutatorId {
  // Prefer crisp combat mutators for mid-stage Heist activation (never suddenly shrink/zoom arena geometry mid-fight)
  const candidates = ALL_BOUNTY_MUTATOR_IDS.filter(
    (m) => !GEOMETRY_MUTATORS.has(m) && !isIncompatibleMutatorPair(primary, m)
  );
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

export function getBountyAttemptsRemaining(
  contract: Pick<BountyContract, 'failedAttempts'>,
  mawBonuses?: CompiledMawBonuses
): number {
  const maxAttempts = getBountyMaxAttempts(mawBonuses);
  const failed = Math.max(0, Math.floor(contract.failedAttempts ?? 0));
  return Math.max(1, maxAttempts - failed);
}

/**
 * Bonus Craft Orb drop odds on Bounty victory (NO guaranteed standard Orb).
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
 * Physical Craft Orb drop chance during a Bounty sortie (goes to Escrow, never consumes gear drop slots).
 */
export function getBountyCombatOrbDropChance(
  source: DropSource,
  variant: BountyVariant,
  mawBonuses?: CompiledMawBonuses
): number {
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
export function getPrimaryBossKindForStage(stageId: string): BountyBossKind {
  const stage = getStageById(stageId);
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
    const actBossCycle: BountyBossKind[] = [
      'boss_zeppelin',
      'boss_arachne',
      'boss_ignis',
      'boss_purrdition',
    ];
    return actBossCycle[Math.max(0, stage.stageIndex - 1) % actBossCycle.length];
  }
  if (stage.actNumber === 1) return 'boss_zeppelin';
  if (stage.actNumber === 2) return 'boss_arachne';
  if (stage.actNumber === 3) return 'boss_ignis';
  return 'boss_purrdition';
}

const DOUBLE_BOSS_POOL: BountyBossKind[] = [
  'boss_zeppelin',
  'boss_arachne',
  'boss_ignis',
  'boss_purrdition',
  'boss_nyx_void',
];

function pickCompanionBossKind(primary: BountyBossKind): BountyBossKind {
  const pool = DOUBLE_BOSS_POOL.filter((b) => b !== primary);
  return pool[Math.floor(Math.random() * pool.length)] ?? 'boss_nyx_void';
}

function pickBossRushLineup(primary: BountyBossKind): BountyBossKind[] {
  const pool = DOUBLE_BOSS_POOL.filter((b) => b !== primary);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return [pool[0] ?? 'boss_zeppelin', pool[1] ?? 'boss_arachne', primary];
}

function rollRandomBountyVariant(): BountyVariant {
  const r = Math.random();
  if (r < 0.34) return 'standard';
  if (r < 0.52) return 'double_boss';
  if (r < 0.66) return 'convoy_intercept';
  if (r < 0.78) return 'boss_rush';
  if (r < 0.9) return 'stalker_hunt';
  return 'black_market_heist';
}

let bountyUidCounter = 1;
function nextBountyUid(): string {
  bountyUidCounter += 1;
  return `bnty_${Date.now().toString(36)}_${bountyUidCounter}_${Math.floor(Math.random() * 9999)}`;
}

/**
 * Creates a new Bounty Contract stamped onto a random cleared stage (Acts 1–4 or Endless Dark)
 * that does not already carry an active Bounty. Returns `null` if at cap (3) or no eligible stages.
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
    /** Used for the Named Mark pick (tests pass a seeded rng). */
    rng?: () => number;
  }
): BountyContract | null {
  const allowAtCap = Boolean(options?.allowReplaceWhenForced);
  const cap = Math.max(MAX_ACTIVE_BOUNTIES, options?.maxActiveBounties ?? MAX_ACTIVE_BOUNTIES);
  if (!allowAtCap && activeBounties.length >= cap) {
    return null;
  }

  const occupied = new Set(activeBounties.map((b) => b.stageId));
  let stageId = options?.forcedStageId;
  if (!stageId) {
    const eligible = clearedStageIds.filter((id) => !occupied.has(id));
    if (eligible.length === 0) return null;
    stageId = eligible[Math.floor(Math.random() * eligible.length)];
  } else if (!allowAtCap && occupied.has(stageId)) {
    return null;
  }

  const variant: BountyVariant = options?.forcedVariant ?? rollRandomBountyVariant();
  // Boss Rush & Convoy avoid pure-wave Sky Event mutators that don't fit their bespoke structure
  const eligibleMutators =
    variant === 'boss_rush'
      ? ALL_BOUNTY_MUTATOR_IDS.filter(
          (m) => m !== 'crosswind' && m !== 'swarm' && m !== 'twin_link'
        )
      : variant === 'convoy_intercept'
        ? ALL_BOUNTY_MUTATOR_IDS.filter((m) => m !== 'crosswind')
        : ALL_BOUNTY_MUTATOR_IDS;
  const mutatorId: BountyMutatorId =
    options?.forcedMutatorId ??
    eligibleMutators[Math.floor(Math.random() * eligibleMutators.length)];

  const primaryBoss = getPrimaryBossKindForStage(stageId);
  const companionBossKind =
    variant === 'double_boss' ? pickCompanionBossKind(primaryBoss) : undefined;
  const bossRushKinds =
    variant === 'boss_rush' ? pickBossRushLineup(primaryBoss) : undefined;
  // Phase 1: contracts are still auto-stamped, so the issuer follows the legacy variant mapping.
  const factionId = getFactionForVariant(variant);
  const markName = generateMarkName(factionId, primaryBoss, options?.rng ?? Math.random).name;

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
  const frontierLevel = ENDLESS_DARK_LEVEL_FLOOR - 1 + depth; // 41..90
  const lowTierEnemyFloor = 34;

  // Single Maw Refit upgrade: Abyssal Warrant Overclock boosts Bounty item iLvl & item rarity (NOT orbs)
  const escalationRank = Math.max(0, mawBonuses?.bountyEscalationRank ?? 0);
  const ilvlBonus = escalationRank > 0 ? (mawBonuses?.bountyIlvlBonus ?? 0) : 0;
  const rarityLuckAdd = escalationRank > 0 ? (mawBonuses?.bountyRarityLuckAdd ?? 0) : 0;
  const escalatedEnemyBonus = escalationRank > 0 ? (mawBonuses?.bountyEnemyLevelBonus ?? 0) : 0;
  const escalatedAtkBonus = escalationRank > 0 ? Math.round(escalatedEnemyBonus * 0.5) : 0;
  const maxIlvlCap =
    escalationRank > 0
      ? Math.min(BOUNTY_ESCALATED_MAX_ILVL_CAP, Math.max(BOUNTY_MAX_ILVL_CAP, 90 + ilvlBonus))
      : BOUNTY_MAX_ILVL_CAP;
  const maxEnemyCap =
    escalationRank > 0
      ? Math.min(BOUNTY_ESCALATED_MAX_ENEMY_LEVEL, BOUNTY_MAX_ENEMY_LEVEL + escalatedEnemyBonus)
      : BOUNTY_MAX_ENEMY_LEVEL;
  const maxAtkCap =
    escalationRank > 0 ? Math.min(135, BOUNTY_MAX_ENEMY_LEVEL + escalatedAtkBonus) : BOUNTY_MAX_ENEMY_LEVEL;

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
  ]);
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Omit<
      Partial<BountyContract>,
      'variant' | 'source' | 'companionBossKind' | 'bossRushKinds' | 'factionId' | 'markName'
    > & {
      variant?: string;
      source?: string;
      companionBossKind?: string;
      bossRushKinds?: unknown;
      factionId?: unknown;
      markName?: unknown;
    };
    if (typeof c.stageId !== 'string' || seenStages.has(c.stageId)) continue;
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
      typeof c.companionBossKind === 'string' && validBossKinds.has(c.companionBossKind)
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
      bossRushKinds:
        bossRushKinds && bossRushKinds.length >= 3
          ? bossRushKinds.slice(0, 3)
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
    });
    if (out.length >= maxActiveBounties) break;
  }
  return out;
}

/** Hover text for a contract seal: issuer, faction and Mark. */
export function getContractSealTooltip(
  contract: Pick<BountyContract, 'factionId' | 'variant' | 'markName'>
): string {
  const issuer = getContractIssuer(contract);
  const wanted = contract.markName ? ` · Wanted: the ${contract.markName}` : '';
  return `${BOUNTY_VARIANT_LABELS[contract.variant].title} · Issued by ${issuer.issuerName}, ${issuer.factionName}${wanted}`;
}
