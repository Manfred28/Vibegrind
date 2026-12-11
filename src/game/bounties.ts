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
    shortRule: 'Telegraphed anti-air flak salvos carpet every wave (standard Bounty rewards)',
    accentHex: '#F59E0B',
    reusesSkyEvent: true,
  },
  ace_squadron: {
    id: 'ace_squadron',
    name: 'Full-Stage Ace Squadron',
    shortRule: 'Heavy veteran elite escorts reinforce every wave (standard Bounty rewards)',
    accentHex: '#FB923C',
    reusesSkyEvent: true,
  },
  swarm: {
    id: 'swarm',
    name: 'Full-Stage 360° Swarm',
    shortRule: '4-flank simultaneous swarm bursts across every wave (standard Bounty rewards)',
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
    shortRule: 'Slain Elites trigger a telegraphed blast ring',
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
};

export const ALL_BOUNTY_MUTATOR_IDS: BountyMutatorId[] = [
  'flak_barrage',
  'ace_squadron',
  'swarm',
  'crosswind',
  'overcharged_munitions',
  'volatile_elites',
  'armored_fleet',
];

export const BOUNTY_VARIANT_LABELS: Record<
  BountyVariant,
  { title: string; badge: string; accentHex: string }
> = {
  standard: {
    title: 'Bounty Contract',
    badge: 'BOUNTY',
    accentHex: '#E11D48',
  },
  double_boss: {
    title: 'Twin-Crown Bounty',
    badge: 'BOUNTY · 2× BOSS',
    accentHex: '#C084FC',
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

/**
 * Bonus Craft Orb drop odds on Bounty victory (NO guaranteed standard Orb).
 * Note: the very first Bounty clear ever awards 1 scripted Temper Forge Orb for the tutorial.
 */
export function getBountyClearOrbChance(
  variant: BountyVariant,
  mawBonuses?: CompiledMawBonuses
): number {
  const base = variant === 'double_boss' ? 0.58 : 0.42;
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
  const variantMult = variant === 'double_boss' ? 1.18 : 1.0;
  const luckMult = mawBonuses?.orbLuckMult ?? 1;
  if (source === 'boss') return Math.min(0.48, 0.24 * variantMult * luckMult);
  if (source === 'elite') return Math.min(0.14, 0.048 * variantMult * luckMult);
  return 0;
}

/**
 * Very rare physical Craft Orb drop chance during non-Bounty Endless Dark runs (Area Lv 41+).
 * Keeps Bounties as the premier crafting engine while adding rare jackpot spikes in the Abyss.
 */
export function getEndlessDarkCombatOrbDropChance(source: DropSource): number {
  if (source === 'boss') return 0.045;
  if (source === 'elite') return 0.006;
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

  const variant: BountyVariant =
    options?.forcedVariant ?? (Math.random() < 0.24 ? 'double_boss' : 'standard');
  const mutatorId: BountyMutatorId =
    options?.forcedMutatorId ??
    ALL_BOUNTY_MUTATOR_IDS[Math.floor(Math.random() * ALL_BOUNTY_MUTATOR_IDS.length)];

  const primaryBoss = getPrimaryBossKindForStage(stageId);
  const companionBossKind =
    variant === 'double_boss' ? pickCompanionBossKind(primaryBoss) : undefined;

  return {
    id: nextBountyUid(),
    stageId,
    variant,
    mutatorId,
    companionBossKind,
    createdAt: Date.now(),
    source: options?.source ?? 'warrant_drop',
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
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Omit<
      Partial<BountyContract>,
      'variant' | 'source' | 'companionBossKind'
    > & {
      variant?: string;
      source?: string;
      companionBossKind?: string;
    };
    if (typeof c.stageId !== 'string' || seenStages.has(c.stageId)) continue;
    // Drop legacy removed baron_ambush contracts cleanly from older saves
    if (c.variant === 'baron_ambush') continue;
    const variant: BountyVariant =
      c.variant === 'double_boss' ? 'double_boss' : 'standard';
    const mutatorId: BountyMutatorId =
      typeof c.mutatorId === 'string' && validMutators.has(c.mutatorId)
        ? (c.mutatorId as BountyMutatorId)
        : 'flak_barrage';
    const companionBossKind =
      c.companionBossKind &&
      (c.companionBossKind === 'boss_zeppelin' ||
        c.companionBossKind === 'boss_arachne' ||
        c.companionBossKind === 'boss_ignis' ||
        c.companionBossKind === 'boss_purrdition' ||
        c.companionBossKind === 'boss_nyx_void' ||
        c.companionBossKind === 'boss_vault_king')
        ? c.companionBossKind
        : undefined;
    seenStages.add(c.stageId);
    out.push({
      id: typeof c.id === 'string' && c.id.length > 0 ? c.id : nextBountyUid(),
      stageId: c.stageId,
      variant,
      mutatorId,
      companionBossKind,
      createdAt: typeof c.createdAt === 'number' ? c.createdAt : Date.now(),
      source:
        c.source === 'bazaar_purchase' || c.source === 'dev'
          ? c.source
          : 'warrant_drop',
    });
    if (out.length >= maxActiveBounties) break;
  }
  return out;
}
