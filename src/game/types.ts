import type { SchematicProgress } from './schematics';
import type { FactionId } from './factions';

export type Rarity = 'standard' | 'brass' | 'ace' | 'warden' | 'mythic';

export type ModuleKind = 'projectile' | 'modifier' | 'multicast' | 'trigger';

export type ProjectileArchetype =
  | 'rivet'
  | 'flak'
  | 'flare'
  | 'arc'
  | 'sawtooth'
  | 'napalm'
  | 'glaive'
  | 'mine'
  | 'vortex'
  | 'mortar'
  | 'soul_lance'
  | 'beam'
  | 'orbital'
  | 'siren'
  | 'chaff'
  | 'hoarfrost'
  | 'cryo_spire'
  | 'glacial_pincer'
  | 'vitriol'
  | 'caustic_bellows'
  | 'blight_wasp'
  | 'ball_lightning';

export type TriggerEvent =
  | 'onHit'
  | 'onKill'
  | 'onTimer'
  | 'onCrit'
  | 'onExpire'
  | 'onBounce'
  | 'onShatter';

export type MulticastPattern = 'single' | 'fan' | 'ring' | 'wingtip';

export type SortieMode = 'open_bench' | 'locked_loadout';

export type GamePhase =
  | 'TITLE_MENU'
  | 'CAMPAIGN_MAP'
  | 'PREFLIGHT'
  | 'PLAYING'
  | 'HANGAR'
  | 'BAZAAR'
  | 'PAUSED'
  | 'VICTORY'
  | 'GAME_OVER';

export type DropBias = 'weapon' | 'projectile' | 'module' | 'defense' | 'boss';

export interface RarityMeta {
  id: Rarity;
  label: string;
  hex: string;
  textClass: string;
  borderClass: string;
  bgClass: string;
  statScale: number;
}

export const RARITY_META: Record<Rarity, RarityMeta> = {
  standard: {
    id: 'standard',
    label: 'Standard',
    hex: '#CBD5E1',
    textClass: 'text-slate-300',
    borderClass: 'border-slate-500/50',
    bgClass: 'bg-slate-800/60',
    statScale: 1.0,
  },
  brass: {
    id: 'brass',
    label: 'Brass-Forged',
    hex: '#F59E0B',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-500/60',
    bgClass: 'bg-amber-950/35',
    statScale: 1.24,
  },
  ace: {
    id: 'ace',
    label: 'Ace-Grade',
    hex: '#38BDF8',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400/65',
    bgClass: 'bg-sky-950/35',
    statScale: 1.54,
  },
  warden: {
    id: 'warden',
    label: 'Sky Warden',
    hex: '#C084FC',
    textClass: 'text-purple-300',
    borderClass: 'border-purple-400/75',
    bgClass: 'bg-purple-950/40',
    statScale: 1.66,
  },
  mythic: {
    id: 'mythic',
    label: 'Legendary',
    hex: '#34D399',
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-400/70',
    bgClass: 'bg-emerald-950/35',
    statScale: 1.82,
  },
};

// ==================== ENDGAME BOUNTIES & CRAFT ORBS ====================

export type CraftOrbId =
  | 'add_socket'
  | 'remove_locked_mod'
  | 'upgrade_mod'
  | 'reroll_mod'
  | 'lock_upgrade_mod'
  | 'tune_cube_synergy'
  /** Graft Torch (§6.1): copy one donor affix onto a same-kind target. Needs Forge Note *Graftwork*. */
  | 'graft'
  /** Infusion Core (§6.1): raise an item's iLvl to a sacrificed donor's. Needs Forge Note *Infusion*. */
  | 'infusion_core';

export type CraftOrbInventory = Record<CraftOrbId, number>;

export type BountyVariant =
  | 'standard'
  | 'double_boss'
  | 'convoy_intercept'
  | 'boss_rush'
  | 'stalker_hunt'
  | 'black_market_heist';

export type BountyMutatorId =
  | 'flak_barrage'
  | 'ace_squadron'
  | 'swarm'
  | 'crosswind'
  | 'overcharged_munitions'
  | 'volatile_elites'
  | 'armored_fleet'
  | 'canyon_corridor'
  | 'low_ceiling'
  | 'eye_of_storm'
  | 'high_altitude'
  | 'ricochet_walls'
  | 'emp_squall'
  | 'twin_link'
  | 'bounty_rival'
  | 'overdrive_airspace';

export type BountyBossKind =
  | 'boss_zeppelin'
  | 'boss_arachne'
  | 'boss_ignis'
  | 'boss_purrdition'
  | 'boss_nyx_void'
  | 'boss_vault_king'
  /** Leviathan-Cat Charybdis: primary boss of Final Maw contracts (Phase 4). Never a companion. */
  | 'boss_maw_leviathan';

/**
 * Endgame pillar a contract (or warrant source) belongs to (BOUNTY_FORGE_WORKSHOP.md §8).
 * `dark` covers Acts 1–4 and the Endless Dark (both scale off the Endless Dark frontier).
 */
export type BountyPillar = 'dark' | 'maw' | 'light';

export interface BountyContract {
  id: string;
  stageId: string;
  variant: BountyVariant;
  mutatorId: BountyMutatorId;
  companionBossKind?: BountyBossKind;
  bossRushKinds?: BountyBossKind[];
  createdAt: number;
  source: 'warrant_drop' | 'bazaar_purchase' | 'dev';
  /** Number of failed/retreated sorties used on this contract (preserved when Maw retry upgrade grants extra tries). */
  failedAttempts?: number;
  /** Issuing faction (§3). Optional for old saves; `sanitizeBountyContracts` backfills it from the variant. */
  factionId?: FactionId;
  /** Named Mark (bare hull name, §4.2). Purely cosmetic; backfilled by the sanitizer. */
  markName?: string;
  /**
   * Guaranteed Forge tools paid on clear (§4.3), fixed at offer time. `undefined` marks a
   * legacy (pre-v5) contract that keeps the old random-orb payout rules until served.
   */
  advertisedTools?: CraftOrbId[];
  /**
   * Endless Dark Schematic paid on clear (decision record 0012), fixed at offer time. Never paid
   * if already owned: an unowned substitute is paid instead, or nothing once all are owned.
   */
  advertisedSchematic?: string;
  /** Authored Case File step id (Phase 5). */
  caseStepId?: string;
  /** Issuer's one-line pitch shown on the Warrant Board offer card (picked once, persisted). */
  offerLine?: string;
  /** Contested Claim (§4.7): a second faction claims the same Mark. Offers only. */
  contested?: ContestedClaimSide;
  /** Set on accept of a Contested Claim: the faction that was passed over (debrief remark). */
  slightedFactionId?: FactionId;
  /** True when this offer carries the §4.7 win-back bonus tool. */
  winback?: boolean;
  /** Rook's Tips (§5.3a): an extra offer Rook pointed the pilot to. Offers only. */
  rookTip?: boolean;
  // ---- Authored contract options (Phase 5 Case Files; all optional, sanitized) ----
  /** Forces a boss's evolution tier (e.g. Nyx Form V on the capstone). Default rules clamp Nyx to Form II. */
  bossEvolutionTiers?: Partial<Record<BountyBossKind, 1 | 2 | 3 | 4 | 5>>;
  /**
   * Per-boss HP multiplier. Boss Rush: replaces the round scale for that kind (capstone
   * Charybdis arrives at 85%). Other variants: multiplies the spawned boss's HP.
   */
  bossHpScales?: Partial<Record<BountyBossKind, number>>;
  /** Second mutator active from wave 1 (capstone: the pilot's choice of 3 at accept time). */
  forcedSecondaryMutatorId?: BountyMutatorId;
  /** Replaces the stage's finale boss (Treasury "In Triplicate" step 3: the Vault King). */
  finaleBossKind?: BountyBossKind;
  /** Black-Market Heist that starts already doubled (Baron "Off the Books" step 3). */
  heistPreDoubled?: boolean;
  /** Rook Calloway's arc role ("Calloway's Ante"): stalker, boosted raid, or the duel finale. */
  rookArc?: RookArcRole;
}

export type RookArcRole = 'stalker' | 'raid' | 'duel';

/** Debrief block for an authored Case File step (Phase 5). */
export interface CaseFileDebriefSummary {
  fileId: string;
  fileTitle: string;
  stepId: string;
  stepIndex: number;
  stepTitle: string;
  lines: Array<{ speaker: string; text: string }>;
  /** True when this clear completed the whole file. */
  fileCompleted: boolean;
  forgeNoteId?: ForgeNoteId;
  scrip?: number;
  toolsGranted?: CraftOrbId[];
}

/** The rival side of a Contested Claim offer (§4.7). */
export interface ContestedClaimSide {
  factionId: FactionId;
  advertisedTools: CraftOrbId[];
  offerLine?: string;
}

/** A Sealed Writ that has been unsealed: its offers persist until one is accepted (§4.1). */
export interface PendingWrit {
  id: string;
  offers: BountyContract[];
  /** Post Re-route (§4.4) used on this writ. */
  rerolled?: boolean;
  createdAt: number;
}

export interface WarrantRivalState {
  encounters: number;
  downed: number;
  escapedWithCrates: number;
  arcComplete: boolean;
  /** Rook's Tips cadence (§5.3a, Phase 5). */
  writsSinceTip: number;
}

export interface WarrantCaseFileProgress {
  clearedSteps: string[];
  completed: boolean;
}

/** Warrant Board persistence (BOUNTY_FORGE_WORKSHOP.md §7). */
export interface WarrantBoardState {
  /** Unopened writs. `sealedWrits + pendingWrits.length` never exceeds `MAX_HELD_WRITS` (5). */
  sealedWrits: number;
  pendingWrits: PendingWrit[];
  standing: Record<FactionId, number>;
  caseFiles: Record<string, WarrantCaseFileProgress>;
  rival: WarrantRivalState;
  /** Underwriters R5 Indemnity: Underwriters contracts resolved since the last payout. */
  indemnityCounter: number;
  capstoneComplete: boolean;
  /** Contested Claims win-back marker (§4.7). */
  winback?: { factionId: FactionId; writsRemaining: number };
  /** Progressive disclosure: the board entry shows once a writ or contract has ever been held. */
  everHeld: boolean;
  /** Treasury R3 Requisition slip: granted by an Endless Dark Bazaar visit, spent on the board. */
  requisition?: { price: number };
  /** Lifetime writs unsealed (telemetry + Rook's Tips cadence). */
  totalWritsUnsealed: number;
}

export type ForgeNoteId = 'rivet_reclaim' | 'graftwork' | 'infusion' | 'swap_ledger' | 'the_seal';

/** One affix as stored on a pending Calibrator choice (module `ModuleBonusStat` or cube `CubeBonusAffix`). */
export interface ForgeAffixRecord {
  stat: string;
  value: number;
  label: string;
}

/**
 * Calibrator choice in progress (§6.1). The tools are already spent when the candidates are
 * rolled, so the choice persists across reloads until the player picks one or keeps current.
 */
export interface PendingCalibration {
  targetKind: 'module' | 'cube';
  targetId: string;
  /** Affix stats held in every candidate (player Hold and/or the free Masterwork hold). */
  heldStats: string[];
  /** True when the player paid for Hold (2 Calibrators). */
  holdUsed: boolean;
  candidates: ForgeAffixRecord[][];
}

export interface ForgeProgressState {
  notesRecovered: ForgeNoteId[];
  /** Calibrator candidates awaiting a choice (Forge v2, Phase 3). Optional; sanitizer drops invalid. */
  pendingCalibration?: PendingCalibration;
  /**
   * Highest gear iLvl a cleared endgame (Maw/Spire) contract strongbox has paid (Phase 4).
   * Feeds the crafting cap (`craftCap.ts` `extraLootIlvlReached`). Optional; no save bump.
   */
  bountyStrongboxIlvlReached?: number;
}

/** Weapon Masterwork options (§6.5): one chosen base stat, never slots. */
export type WeaponMasterworkStat = 'damage' | 'cadence' | 'overcharge';

export interface BountyRunScaling {
  frontierLevel: number;
  /** Enemy HP & Armor level (fixed offset from the frontier) */
  enemyLevel: number;
  /** Enemy Attack & bullet-speed level (fixed offset from the frontier) */
  enemyAttackLevel: number;
  lootMinIlvl: number;
  lootMaxIlvl: number;
  finaleChaseMin: number;
  finaleChaseMax: number;
  wardenChanceBoost: number;
  /** Pillar whose ceilings applied (Phase 4). Absent on scalings computed before Phase 4. */
  pillar?: BountyPillar;
}

export interface BountyHudInfo {
  variant: BountyVariant;
  factionId?: FactionId;
  markName?: string;
  mutatorId: BountyMutatorId;
  mutatorName: string;
  mutatorShortRule: string;
  secondaryMutatorId?: BountyMutatorId | null;
  secondaryMutatorName?: string | null;
  secondaryMutatorShortRule?: string | null;
  heistDoubled?: boolean;
  convoyPodsBroken?: number;
  convoyPodsTotal?: number;
  bossRushStage?: number;
  /** Boss Rush round count (3, or 2 for the authored capstone). */
  bossRushRounds?: number;
  accentHex: string;
  escrowItemCount: number;
  escrowOrbCount: number;
  escrowScrip: number;
  scaledLevel: number;
  scaledAttackLevel?: number;
  rivalActive?: boolean;
  rivalTimeRemainingSec?: number;
  rivalStolenCount?: number;
  attemptNumber?: number;
  maxAttempts?: number;
}

export interface BountyOutcomeSummary {
  variant: BountyVariant;
  factionId?: FactionId;
  markName?: string;
  /** Issuer's debrief line from the faction `clear`/`fail` pool, picked once at run end. */
  issuerLine?: string;
  mutatorId: BountyMutatorId;
  mutatorName: string;
  secondaryMutatorId?: BountyMutatorId;
  secondaryMutatorName?: string;
  heistDoubled?: boolean;
  scaledLevel: number;
  cleared: boolean;
  contractPreserved?: boolean;
  attemptsRemaining?: number;
  escrowItems: RunDropSummary[];
  escrowOrbs: CraftOrbId[];
  escrowScrip: number;
  cacheOrbs: CraftOrbId[];
  cacheGear: RunDropSummary[];
  scriptedFirstOrb?: boolean;
  /** Guaranteed tools paid on clear (subset of `cacheOrbs`; v2 contracts only). */
  advertisedTools?: CraftOrbId[];
  /**
   * Schematic paid on clear (the advertised one, or an unowned substitute if it was acquired
   * meanwhile). Absent when the pilot already owned every reachable schematic.
   */
  schematicReward?: { schematicId: string };
  /** Standing earned (clear only) and the faction's Standing afterwards. */
  standingGain?: number;
  standingAfter?: number;
  /** Rank reached on this clear (2–5), with the issuer's rank-up line. */
  rankUp?: { rank: number; line?: string };
  /** Contested Claims: the passed-over issuer's sour remark (§4.7). */
  slighted?: { factionId: FactionId; line: string };
  /** Underwriters Indemnity (R5): strongbox items returned despite the failure. */
  indemnityItems?: RunDropSummary[];
  /** Contract pillar (Phase 4) for the debrief badge. */
  pillar?: BountyPillar;
  /**
   * Endgame strongbox extras (§8.4): Abyssal Shards on Maw contracts, Solar Seals on Light
   * contracts. Paid on clear; on failure these are the amounts forfeited with the strongbox.
   */
  strongboxShards?: number;
  strongboxSeals?: number;
  /** True on a failed authored Case File step (it stays on the board, no attempt counted). */
  caseFileStep?: boolean;
  /** Authored Case File step result (Phase 5): debrief lines, Forge Note and rewards. */
  caseFile?: CaseFileDebriefSummary;
}

/** End-of-run Sealed Writ stamp (§8.1): writs earned from stage/depth clears this sortie. */
export interface WritStampSummary {
  pillar: BountyPillar;
  /** Writs rolled this sortie (Maw runs can roll several, one per cleared depth). */
  rolled: number;
  /** Writs that fit on the board (rest converted to Scrip). */
  granted: number;
  overflowScrip: number;
}

export type ModuleBonusStatKey =
  | 'damageMult'
  | 'attackSpeedMult'
  | 'critChanceAdd'
  | 'speedMult'
  | 'aoeMult'
  | 'pierceAdd'
  | 'cooldownDelta';

export interface ModuleBonusStat {
  stat: ModuleBonusStatKey;
  value: number;
  label: string;
}

export type MythicModuleAspectId =
  | 'anvil_breaker'
  | 'ripple_feed'
  | 'skewer_lance'
  | 'resonant_relay';

export type MythicWeaponAspectId =
  | 'twin_echo_breech'
  | 'overbore_vent'
  | 'apex_capacitor';

export type MythicCubeAspectId = 'prism_conduit';

export interface ModuleItem {
  id: string;
  archetypeId: string;
  kind: ModuleKind;
  rarity: Rarity;
  itemLevel: number;
  name: string;
  shortCode: string;
  summary: string;
  locked?: boolean;
  isExperimental?: boolean;
  mythicAspectId?: MythicModuleAspectId;
  mythicAspectName?: string;
  mythicAspectSummary?: string;
  affixLabel?: string;
  bonusStats?: ModuleBonusStat[];
  /** Masterwork (§6.5): this bonus affix carries Buster's seal (value ×1.5 already baked in). */
  masterworkAffix?: ModuleBonusStatKey;
  cooldownDelta: number; // seconds added/subtracted to block cast interval
  attackSpeedMult?: number; // projectile innate speed or modifier cast-rate multiplier (1.0 = baseline)
  // Projectile stats
  projectileType?: ProjectileArchetype;
  baseDamage?: number;
  baseSpeed?: number;
  bulletRadius?: number;
  lifetime?: number;
  baseSpreadDeg?: number;
  basePierce?: number;
  baseBounces?: number;
  explosionRadius?: number;
  // Projectile signature mechanics
  critChance?: number;
  critMult?: number;
  accelMult?: number;
  proximityRadius?: number;
  shrapnelCount?: number;
  shrapnelDamageMult?: number;
  igniteDpsMult?: number;
  igniteDuration?: number;
  burningBonusMult?: number;
  chainJumps?: number;
  chainRange?: number;
  chainFalloff?: number;
  loneBonusMult?: number;
  bounceDamageRamp?: number;
  bounceSpeedRamp?: number;
  maxBounceStacks?: number;
  zoneRadius?: number;
  zoneDuration?: number;
  zoneDpsMult?: number;
  zoneTickInterval?: number;
  // Boomerang / Sky-Mine / Gravity Vortex signature mechanics
  returnApexSec?: number;
  returnDamageBonus?: number;
  mineArmDelay?: number;
  mineTriggerRadius?: number;
  vortexRadius?: number;
  vortexDuration?: number;
  vortexPullSpeed?: number;
  vortexDpsMult?: number;
  vortexBossBonusMult?: number;
  // Magma Mortar signature mechanics
  slagSplitCount?: number;
  slagDamageMult?: number;
  scorchedDuration?: number;
  scorchedBonusMult?: number;
  // Soul-Shard Lance signature mechanics
  sunderDuration?: number;
  sunderBonusMult?: number;
  wispCount?: number;
  wispDamageMult?: number;
  // Experimental projectile signature mechanics
  beamRange?: number;
  beamWidth?: number;
  orbitRadius?: number;
  orbitAngularSpeed?: number;
  orbitMaxActive?: number;
  orbitHitCooldown?: number;
  sirenDropDelay?: number;
  chaffClearCap?: number;
  chaffClearChance?: number;
  chaffDamagePerClear?: number;
  // Cryo (Rime -> Shatter) projectile & modifier signature mechanics
  rimeStacksOnHit?: number; // Rime stacks applied per hit (max 5; shatters at 5 stacks or on Crit)
  rimeFractureCount?: number; // Hoarfrost Needle: piercing ice splinters fractured off 3+ Rime foes
  rimeFractureDmgMult?: number;
  spireRadius?: number; // Cryo-Spire Beacon: expanding hex frost ring radius
  spirePulseCount?: number; // Cryo-Spire Beacon: total frost pulse waves
  spirePulseInterval?: number; // Cryo-Spire Beacon: seconds between hex frost rings
  spireNovaShards?: number; // Cryo-Spire Beacon: piercing glacial shards burst on expiry
  pincerArcSpanPx?: number; // Glacial Pincers: outward curved lateral sweep amplitude
  pincerClapBonusMult?: number; // Glacial Pincers: focal intersection clap damage multiplier
  pincerShatterPotency?: number; // Glacial Pincers: force-shatter multiplier at focal clap
  shatterBonusMult?: number; // Bonus shatter damage multiplier (e.g. Rime Primer)
  shatterSplintersAdd?: number; // Extra piercing ice splinters emitted on Shatter
  // Corrosive (Corroded -> Contagion & Hull Boil) projectile & modifier signature mechanics
  corrosiveStacksOnHit?: number; // Corroded stacks applied per hit (max 5; +3%/stack dmg vuln + Armor Melt DoT)
  corrosiveDpsMult?: number; // Acid DoT DPS multiplier relative to hit damage
  corrosiveSplashRadius?: number; // Vitriol Ampoule: small impact caustic mist radius
  bellowsMaxRadius?: number; // Caustic Bellows: expanding plume peak radius
  waspSwarmCount?: number; // Blight-Wasp Swarm: autonomous hornets launched per shot
  waspCorrodedBonusPerStack?: number; // Blight-Wasp Swarm: bonus dmg per Corroded stack on target
  corrosiveTickSpeedMult?: number; // Alkahest Catalyst: accelerates Corroded DoT tick rate
  corrosiveBoilMult?: number; // Alkahest Catalyst: early Acid Boil splash multiplier on 3+ Corroded foes
  // Lightning Charge & Ball Lightning signature mechanics (Phase 1)
  chargeOnHit?: number; // Lightning Charge stacks applied on hit (max 3, 4s decay; crits Discharge)
  ballZapInterval?: number; // Ball Lightning: seconds between periodic zaps (0.30s)
  ballZapRange?: number; // Ball Lightning: zap radius (120px)
  ballZapTargets?: number; // Ball Lightning: max targets per zap (2 + Pierce)
  ballZapDamageMult?: number; // Ball Lightning: zap damage multiplier (0.45x)
  ballMaxActive?: number; // Ball Lightning: max active orbs (3)
  // Trigger per-shot cap (e.g. On Bounce max 2)
  maxBounceTriggers?: number;
  // Modifier stats
  applyDirection?: 'forward' | 'backward'; // default 'forward' — strictly affects next projectile unless explicitly backward
  damageMult?: number; // >=1 contributes to additive +Dmg% pool; <1 applies as true multiplicative penalty
  bonusDamageAdd?: number; // rolled additive +Dmg% affix (always summed into additive +Dmg% pool)
  speedMult?: number;
  pierceAdd?: number;
  bounceAdd?: number;
  homingAdd?: number; // rad/s gentle turn rate (stackable)
  homingMaxTurnDeg?: number; // max total angular deflection per shot in degrees (stackable)
  spreadAddDeg?: number;
  spreadMult?: number;
  critChanceAdd?: number;
  critMultAdd?: number;
  lifetimeMult?: number;
  aoeMult?: number;
  armorShredMult?: number; // bonus damage multiplier dealt specifically against Enemy Armor Shells
  forkCount?: number;
  forkDamageMult?: number;
  // Experimental modifier stats
  anchorDamageBonus?: number; // max additive +Dmg% when stationary (scales with stillness)
  anchorAttackSpeedBonus?: number; // max additive +AS% when stationary (scales with stillness)
  corkscrewAmplitude?: number; // sinusoidal lateral wave amplitude in world px
  corkscrewFrequency?: number; // sinusoidal wave rad/s
  afterburnerDelay?: number; // slow hover stage duration before boost ignition
  afterburnerSpeedMult?: number; // post-ignition velocity multiplier
  afterburnerDamageBonus?: number; // additive +Dmg% once afterburner ignites
  thermiteIgniteDpsMult?: number; // ignite DPS multiplier granted/boosted by Thermite Jacket
  thermiteIgniteDuration?: number; // ignite duration granted by Thermite Jacket
  concussiveVulnBonus?: number; // bonus dmg multiplier vs Armor-Broken, Sundered, or Staggered foes
  staticChainJumps?: number; // added Chain Lightning jumps (direct hits & lingering zones)
  staticChainRange?: number; // static arc jump radius
  staticChainDamageMult?: number; // static arc damage fraction
  // Multicast stats
  castCount?: number;
  castPattern?: MulticastPattern;
  wingtipSpanPx?: number; // lateral wingtip pylon offset from origin (Wingtip Pods)
  wingtipConvergeDeg?: number; // inward convergence angle per wingtip shot (Wingtip Pods)
  // Mythic Ordnance Aspect parameters (unique per mythicAspectId in weapon chain)
  fractureDuration?: number; // Anvil-Breaker Shot: duration of Fracture debuff
  fractureBonusMult?: number; // Anvil-Breaker Shot: +dmg taken multiplier (non-stacking)
  rippleStaggerSec?: number; // Ripple-Feed Twin: sequential fire stagger in seconds
  pierceDamageRamp?: number; // Skewer Lance Tip: +dmg% per enemy pierced
  pierceDamageRampMax?: number; // Skewer Lance Tip: cap on pierce damage ramp
  eliteBossBonusMult?: number; // Skewer Lance Tip: bonus dmg vs Elites & Bosses
  resonantStatusBonusMult?: number; // Resonant Relay: bonus payload dmg vs Burning/Sundered/Broken/Fractured
  resonantPayloadPierceAdd?: number; // Resonant Relay: bonus pierce granted to triggered payload
  // Trigger stats
  triggerEvent?: TriggerEvent;
  triggerDelay?: number; // seconds for onTimer / initial pulse interval
  triggerDamageMult?: number; // payload damage multiplier applied by this trigger
  pulseIntervalSec?: number; // periodic mid-flight pulse interval (Pulse Relay)
  zonePulseIntervalSec?: number; // periodic pulse interval inside lingering AoE zones (Pulse Relay)
  maxPulses?: number; // maximum pulses per shot or lingering AoE zone
}

export interface WeaponBaseStats {
  damageMult: number;
  cadenceMult: number; // unified weapon rate multiplier (scales both shot-to-shot cast intervals & cycle reset)
  cooldownMult: number; // inverse of cadenceMult (1 / cadenceMult) kept for compatibility
  velocityMult: number;
  spreadDeg: number;
  overchargeBonus: number; // extra damage multiplier bonus when overcharge compression kicks in
}

export type WeaponSpecialtyId =
  | 'compact_powerhouse'
  | 'thermal_igniter'
  | 'blast_broadhead'
  | 'heavy_ten_bore';

export interface WeaponItem {
  id: string;
  archetypeId: string;
  rarity: Rarity;
  itemLevel: number;
  name: string;
  subtitle: string;
  totalSlots: number;
  /** Explicit per-chassis slot ceiling (9 standard, 10 Heavy Ten-Bore, 5 Compact Powerhouse). */
  maxSlots?: number;
  /** Optional specialized archetype identifier for build-around endgame weapon chassis. */
  chassisSpecialty?: WeaponSpecialtyId;
  /** Short specialized archetype badge label (e.g. "Compact Powerhouse", "10-Slot Pinnacle"). */
  specialtyName?: string;
  /** Concise human-readable innate chassis mechanic shown in Hangar & Forge. */
  specialtySummary?: string;
  /** True once a Socket Punch Craft Orb has been applied (strictly max 1 Socket Punch per weapon). */
  socketPunched?: boolean;
  /** Optional chassis slot offset relative to standard frames (e.g. -1 or -2 for compact heavy-stat frames). */
  slotOffset?: number;
  /** Optional Mythic Legendary Weapon Chassis signature mechanic (very rare apex drop). */
  mythicAspectId?: MythicWeaponAspectId;
  mythicAspectName?: string;
  mythicAspectSummary?: string;
  baseStats: WeaponBaseStats;
  /** Masterwork (§6.5): set once Buster's seal is stamped in. Never changes slot counts. */
  masterwork?: true;
  /** Which base stat the Masterwork improved (baked into `baseStats`). */
  masterworkStat?: WeaponMasterworkStat;
  /** Fixed innate modules riveted into specific slot indices (cannot be removed or moved). */
  lockedSlots: Record<number, ModuleItem>;
  locked?: boolean;
}

export interface TriggerBinding {
  event: TriggerEvent;
  delay: number;
  damageMult: number;
  maxBounceTriggers?: number;
  pulseIntervalSec?: number;
  zonePulseIntervalSec?: number;
  maxPulses?: number;
  resonantStatusBonusMult?: number;
  slotIndex: number;
  triggerName: string;
  /** Lane index (0..laneCount-1) when this binding originates from a Forked Frame split trigger. */
  laneIndex?: number;
  payload: CastNode;
}

export interface WeaponTopology {
  kind: 'forked';
  stemSlots: number;
  laneCount: 2 | 3;
  shapeId: 'wishbone' | 'trident';
}

export interface SlotLayout {
  stem: number[];
  lanes: number[][];
}

export interface SlotCalibrationLag {
  gapIlvl: number;
  efficiencyMult: number;
  referenceIlvl: number;
}

// See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
export type SlotLane = 'stem' | number;

export interface SlotModifierSaturation {
  /** 1-indexed modifier/multicast ordinal feeding the same projectile block (4th, 5th, 6th, ...) */
  ordinal: number;
  /** Effective stat multiplier applied to this saturated support socket (e.g. 0.80, 0.65, 0.50) */
  effectivenessMult: number;
}

export interface CastNode {
  projectileType: ProjectileArchetype;
  projectileName: string;
  damage: number;
  chainDamageMult: number; // accumulated modifier/multicast/trigger multiplier inherited from parent chain
  /** Triggered payloads only: share of damage kept after the combined-boost soft cap (1 = no overload). */
  overloadMult?: number;
  speed: number;
  radius: number;
  lifetime: number;
  pierce: number;
  bounces: number;
  homing: number;
  homingMaxTurnRad: number;
  spreadDeg: number;
  explosionRadius: number;
  // Resolved projectile signature parameters (0 when unused)
  critChance: number;
  critMult: number;
  accelMult: number;
  proximityRadius: number;
  shrapnelCount: number;
  shrapnelDamageMult: number;
  igniteDpsMult: number;
  igniteDuration: number;
  burningBonusMult: number;
  chainJumps: number;
  chainRange: number;
  chainFalloff: number;
  loneBonusMult: number;
  bounceDamageRamp: number;
  bounceSpeedRamp: number;
  maxBounceStacks: number;
  zoneRadius: number;
  zoneDuration: number;
  zoneDpsMult: number;
  zoneTickInterval: number;
  zoneTriggerIcdSec?: number;
  returnApexSec: number;
  returnDamageBonus: number;
  mineArmDelay: number;
  mineTriggerRadius: number;
  vortexRadius: number;
  vortexDuration: number;
  vortexPullSpeed: number;
  vortexDpsMult: number;
  vortexBossBonusMult: number;
  slagSplitCount: number;
  slagDamageMult: number;
  scorchedDuration: number;
  scorchedBonusMult: number;
  sunderDuration: number;
  sunderBonusMult: number;
  wispCount: number;
  wispDamageMult: number;
  spreadMult: number;
  armorShredMult: number;
  forkCount: number;
  forkDamageMult: number;
  // Resolved experimental projectile & modifier parameters (0 when unused)
  beamRange: number;
  beamWidth: number;
  orbitRadius: number;
  orbitAngularSpeed: number;
  orbitMaxActive: number;
  orbitHitCooldown: number;
  sirenDropDelay: number;
  chaffClearCap: number;
  chaffClearChance: number;
  chaffDamagePerClear: number;
  rimeStacksOnHit: number;
  rimeFractureCount: number;
  rimeFractureDmgMult: number;
  spireRadius: number;
  spirePulseCount: number;
  spirePulseInterval: number;
  spireNovaShards: number;
  pincerArcSpanPx: number;
  pincerClapBonusMult: number;
  pincerShatterPotency: number;
  shatterBonusMult: number;
  shatterSplintersAdd: number;
  corrosiveStacksOnHit: number;
  corrosiveDpsMult: number;
  corrosiveSplashRadius: number;
  bellowsMaxRadius: number;
  waspSwarmCount: number;
  waspCorrodedBonusPerStack: number;
  corrosiveTickSpeedMult: number;
  corrosiveBoilMult: number;
  anchorDamageBonus: number;
  anchorAttackSpeedBonus: number;
  corkscrewAmplitude: number;
  corkscrewFrequency: number;
  afterburnerDelay: number;
  afterburnerSpeedMult: number;
  afterburnerDamageBonus: number;
  concussiveVulnBonus: number;
  staticChainJumps: number;
  staticChainRange: number;
  staticChainDamageMult: number;
  chargeOnHit: number;
  ballZapInterval: number;
  ballZapRange: number;
  ballZapTargets: number;
  ballZapDamageMult: number;
  ballMaxActive: number;
  count: number;
  pattern: MulticastPattern;
  wingtipSpanPx: number;
  wingtipConvergeDeg: number;
  // Resolved Mythic Ordnance Aspect parameters (0 when unused)
  fractureDuration: number;
  fractureBonusMult: number;
  rippleStaggerSec: number;
  pierceDamageRamp: number;
  pierceDamageRampMax: number;
  eliteBossBonusMult: number;
  resonantStatusBonusMult: number;
  mythicAspects?: MythicModuleAspectId[];
  slotIndices: number[];
  /** Barrel slot index of the projectile module itself (undefined for fallback Brass Primer). */
  projectileSlotIndex?: number;
  depth: number;
  castInterval: number; // resolved seconds to wait after firing this block (after weapon cadenceMult)
  triggers: TriggerBinding[];
}

export interface CastPlan {
  weaponId: string;
  weaponName: string;
  weaponMythicAspectId?: MythicWeaponAspectId;
  fireInterval: number; // effective average seconds per cast across all blocks (totalCycleDuration / blocks.length)
  cycleResetDelay: number; // end-of-weapon cycle reset pause applied when wrapping back to block 0
  totalCycleDuration: number; // sum(block.castInterval) + cycleResetDelay
  overchargeBonus: number;
  /** Optional bonus damage multiplier vs Maw Bosses from Celestial Compass & Solar-Forged Ordnance. */
  mawBossDamageMult?: number;
  /** Optional bonus damage multiplier vs Arch-Seraph Solarius from Solar-Forged Ordnance (Crown IV). */
  solariusBossDamageMult?: number;
  blocks: CastNode[];
  maxDepth: number;
  estimatedBurst: number;
  /** Shot-weighted effective crit chance across all compiled projectiles (0..1). */
  overallCritChance: number;
  /** Shot-weighted effective crit multiplier across critting projectiles (defaults to 1.75). */
  overallCritMult: number;
  /** Map from projectile barrel slotIndex -> compiled CastNode (primary and triggered). */
  slotCompiledNodes: Record<number, CastNode>;
  slotDepths: Record<number, number>; // slotIndex -> depth (0 primary, 1..3 trigger depth)
  slotBlockIndex: Record<number, number>;
  /** Slot lane assignment ('stem' for linear/stem slots, 0..N for forked lane slots). */
  slotLane: Record<number, SlotLane>;
  unusedSlots: Record<number, boolean>;
  /** Slots whose Mythic Aspect was suppressed because an identical Mythic Aspect is already equipped earlier in the weapon. */
  duplicateMythicSlots?: Record<number, boolean>;
  slotCalibrationLag: Record<number, SlotCalibrationLag>; // Endless Dark outdated support calibration drag
  slotModifierSaturation: Record<number, SlotModifierSaturation>; // Per-projectile 4th+ modifier saturation
  summaryLines: string[];
  warnings: string[];
}

export type PowerCubeType = 'armor' | 'evasion' | 'shield' | 'hull';

export type RelicId =
  | 'ironclad_bulwark'
  | 'ghostwing_gyro'
  | 'aether_dynamo'
  | 'tricore_regulator'
  | 'dreadnought_rivets'
  | 'brass_aegis_fuse'
  | 'trench_coat_baffle'
  | 'clockwork_siphon'
  | 'aces_silk_scarf'
  | 'obsidian_core_mantle'
  | 'crimson_soul_shard'
  | 'solar_astrolabe'
  | 'cathedral_refractor';

export type RelicRole = 'route' | 'standalone';

export type RelicRank = 1 | 2 | 3 | 4 | 5;

export type RelicImprintStatKey =
  | 'cadenceMult'
  | 'armorShredAdd'
  | 'critMultAdd'
  | 'triggerSpeedMult'
  | 'esRechargeRateMult'
  | 'maxHullMult'
  | 'synergyPotencyAdd'
  | 'bossDamageMult'
  | 'mobilityPickupMult'
  | 'defenseRatingMult';

export interface RelicImprint {
  id: string;
  statKey: RelicImprintStatKey;
  label: string;
  shortLabel: string;
  value: number;
  locked?: boolean;
}

export type CubeSynergyId =
  | 'riveted_seam'
  | 'bulkhead_core'
  | 'composite_brace'
  | 'wingtip_slipstream'
  | 'drafting_pair'
  | 'featherweight_edge'
  | 'capacitor_link'
  | 'aegis_conductor'
  | 'tri_phase_coil'
  | 'reinforced_frame'
  | 'cross_spar_anchor'
  | 'twin_keel_mount';

export interface CubeSynergyTrait {
  id: CubeSynergyId;
  name: string;
  shortHint: string;
  conditionText: string;
  bonusText: string;
}

/** Power Cube secondary affix stats (each maps 1:1 onto a cube field). */
export type CubeBonusStatKey =
  | 'armorAdd'
  | 'evasionAdd'
  | 'shieldAdd'
  | 'hullAdd'
  | 'esRechargeRateMult'
  | 'esRechargeDelayDelta';

export interface CubeBonusAffix {
  stat: CubeBonusStatKey;
  /** Amount added to the cube field (negative for ES delay). */
  value: number;
  label: string;
}

export interface PowerCubeItem {
  id: string;
  cubeType: PowerCubeType;
  rarity: Rarity;
  itemLevel: number;
  name: string;
  shortCode: string;
  summary: string;
  primaryValue: number;
  isPlainBoosted: boolean;
  synergy?: CubeSynergyTrait;
  affixLabel?: string;
  /**
   * Structured secondary affixes (Forge v2). Cubes from older saves only carry `affixLabel`;
   * `getCubeBonusAffixes` parses the label on demand.
   */
  bonusAffixes?: CubeBonusAffix[];
  /** Masterwork (§6.5): this bonus affix carries Buster's seal (value ×1.5 already baked in). */
  masterworkAffix?: CubeBonusStatKey;
  armorAdd: number;
  evasionAdd: number;
  shieldAdd: number;
  hullAdd: number;
  esRechargeRateMult: number; // additive bonus e.g. 0.08 => +8% ES recharge rate
  esRechargeDelayDelta: number; // negative seconds reduce delay
  mythicAspectId?: MythicCubeAspectId;
  mythicAspectName?: string;
  mythicAspectSummary?: string;
  prismAdjacentSynergyAmp?: number; // e.g. 0.30 => +30% synergy potency to orthogonally adjacent cubes
  locked?: boolean;
}

export interface DefensiveRelicItem {
  id: string;
  relicId: RelicId;
  rarity: 'mythic';
  name: string;
  shortCode: string;
  role: RelicRole;
  routeTag: string;
  summary: string;
  /** Keystone Awakening Rank (1..5). Defaults to 1 on drops and legacy saves. */
  rank?: RelicRank;
  /** Rolled Celestial Imprints (1 slot at R1–R3, 2 slots at R4–R5). */
  imprints?: RelicImprint[];
  /** Salvage protection padlock. */
  locked?: boolean;
  /** Optional drop Area Level stamp for provenance. */
  itemLevel?: number;
}

export interface DefenseGridState {
  rows: number;
  cols: number;
  cells: Array<PowerCubeItem | null>;
}

export interface CellSynergyStatus {
  cellIndex: number;
  hasSynergy: boolean;
  active: boolean;
  trait?: CubeSynergyTrait;
  linkedCellIndices: number[];
}

export interface CompiledDefenseProfile {
  gridRows: number;
  gridCols: number;
  maxHull: number;
  maxShield: number;
  armor: number;
  evasion: number;
  armorCap: number; // strictly < 1.0 (0.85 base, 0.90 Ironclad)
  evasionCap: number; // strictly < 1.0 (0.80 base, 0.85 Ghostwing)
  esRechargeDelay: number; // seconds before ES begins recharging
  esRechargeRate: number; // ES restored per second while recharging
  hullRegenPerSec: number;
  flatPostArmorDR: number;
  /** Post-armor fractional damage reduction from scaled relics (e.g., Dreadnought Rivets), capped strictly < 0.35. */
  percentPostArmorDR: number;
  moveSpeedMult: number;
  pickupRadiusMult: number;
  heavyHitDamageMult: number;
  hasAegisFuse: boolean;
  hasAetherDynamo: boolean;
  hasGhostwingBurst: boolean;
  hasClockworkSiphon: boolean;
  hasSilkScarf: boolean;
  hasCoreMantle: boolean;
  hasCrimsonSoulShard: boolean;
  hasSolarAstrolabe: boolean;
  hasCathedralRefractor: boolean;
  /** Active Keystone Relic Rank (0 if none equipped, 1..5 if equipped). */
  activeRelicRank: number;
  /** Keystone Relic potency multiplier driven by Rank (1.0 at R1 -> 1.45 at R5). */
  activeRelicPotencyMult: number;
  /** Rank 3+ Secondary Keystone Twist flags (true only when that Keystone is equipped at Rank >= 3). */
  ironcladAwakened: boolean;
  ghostwingAwakened: boolean;
  aetherDynamoAwakened: boolean;
  tricoreAwakened: boolean;
  dreadnoughtAwakened: boolean;
  aegisFuseAwakened: boolean;
  trenchCoatAwakened: boolean;
  clockworkSiphonAwakened: boolean;
  silkScarfAwakened: boolean;
  coreMantleAwakened: boolean;
  crimsonSoulShardAwakened: boolean;
  solarAstrolabeAwakened: boolean;
  cathedralRefractorAwakened: boolean;
  /** Radiant Ward hit DR granted by Solar Astrolabe while Energy Shield holds (0 when unequipped, capped <= 0.25). */
  solarAstrolabeWardDr: number;
  /** Conditional Ordnance Damage bonus granted by Cathedral Refractor while ES >= 60%. */
  cathedralRefractorDamageBonus: number;
  /** Conditional Armor Shred bonus granted by Cathedral Refractor while ES >= 60%. */
  cathedralRefractorArmorShredAdd: number;
  /** Compiled passive Ordnance bonuses from Celestial Imprints (applied inside chainCompiler / ordnanceCombat). */
  imprintCadenceMult: number;
  imprintArmorShredAdd: number;
  imprintCritMultAdd: number;
  imprintTriggerSpeedMult: number;
  imprintBossDamageMult: number;
  cellMultipliers: number[];
  cellSynergies: CellSynergyStatus[];
  activeSynergyCount: number;
  totalSynergyCubes: number;
  plainCubeCount: number;
  slottedCubeCount: number;
  equippedRelics: DefensiveRelicItem[];
}

export interface PickupToast {
  id: number;
  label: string;
  rarity: Rarity;
  kind:
    | 'weapon'
    | 'module'
    | 'cube'
    | 'relic'
    | 'scrip'
    | 'orb'
    | 'warrant'
    | 'shard'
    | 'seal'
    | 'signet'
    | 'catalyst';
  itemLevel?: number;
  timestamp: number;
}

// ==================== THE FINAL MAW & ABYSSAL REFIT LEDGER ====================

export type MawUpgradeTrackId = 'bulkhead' | 'foundry' | 'hunt' | 'descent';

export type MawCatalystId = 'solar_prism' | 'seraphic_core' | 'gilded_incense';

export type MawUpgradeId =
  | 'bulkhead_3x4'
  | 'bulkhead_4x4'
  | 'hull_plating'
  | 'aether_capacitor'
  | 'synergy_conduit'
  | 'breech_calibration'
  | 'overcharge_condenser'
  | 'ap_rifling'
  | 'lag_dampener'
  | 'blueprint_compact_powerhouse'
  | 'blueprint_thermal_igniter'
  | 'blueprint_blast_broadhead'
  | 'blueprint_heavy_ten_bore'
  | 'solar_forged_ordnance'
  | 'baron_radar'
  | 'warrant_cartography'
  | 'wardens_eye'
  | 'signet_resonance'
  | 'bounty_second_wind'
  | 'bounty_escalation'
  | 'apex_tribute_conduit'
  | 'drop_winch'
  | 'abyssal_harvester'
  | 'maw_taunt_resonance'
  | 'celestial_compass'
  | 'dual_catalyst_manifold'
  | 'catalyst_distiller';

export interface MawProgressState {
  devUnlocked?: boolean;
  bestClearedDepth: number;
  abyssalShards: number;
  totalShardsEarned: number;
  upgrades: Partial<Record<MawUpgradeId, number>>;
  selectedStartDepth: number;
  selectedTauntTier: 0 | 1 | 2 | 3;
  eternalLightBreached: boolean;
  pendingBlueprintPriority: WeaponSpecialtyId[];
  bossClears: number;
  /** Maw-dropped boss keys required & consumed on launch for L-10 Apex Solarius. */
  solarSignets: number;
  totalSignetsEarned: number;
  /** Eternal-dropped single-run consumable catalysts armed before a Maw descent. */
  mawCatalysts: Record<MawCatalystId, number>;
  /** Currently slotted catalysts (1 base, up to 2 with Dual Catalyst Manifold) for the next Maw launch. */
  selectedMawCatalysts: MawCatalystId[];
  /** Upgrade IDs already inspected/acknowledged by the player (drives cross-mode "New Unlocks" badges). */
  seenMawUnlockIds: MawUpgradeId[];
}

export interface CompiledMawBonuses {
  // Airframe Bulkhead
  targetGridRows: number;
  targetGridCols: number;
  hullArmorMult: number;
  shieldEvasionMult: number;
  esDelayDelta: number;
  synergyPotencyMult: number;
  // Ordnance Foundry
  damageMult: number;
  cadenceMult: number;
  overchargeBonusAdd: number;
  armorShredAdd: number;
  critChanceAdd: number;
  critMultAdd: number;
  calibrationGraceAdd: number;
  unlockedSpecialties: WeaponSpecialtyId[];
  // Hunt & Spoils
  baronOddsMult: number;
  scripYieldMult: number;
  maxActiveBounties: number;
  warrantCostMult: number;
  wardenLuckAdd: number;
  orbLuckMult: number;
  signetBossChanceAdd: number;
  signetMobMult: number;
  extraBountyAttempts: number;
  bountyEscalationRank: number;
  bountyIlvlBonus: number;
  bountyRarityLuckAdd: number;
  bountyEnemyLevelBonus: number;
  apexSolariusBonusDrops: number;
  apexSolariusWardenBoost: number;
  // Abyssal Descent & Eternal Light
  dropWinchRank: number;
  maxPurchasedStartDepth: number;
  shardYieldMult: number;
  maxTauntTier: 0 | 1 | 2 | 3;
  mawBossDamageMult: number;
  solariusBossDamageMult: number;
  maxCatalystSlots: 1 | 2;
  catalystPotencyMult: number;
  eternalLightGateReady: boolean;
}

export type MawEventId = 'siren_beacon' | 'blackout_trench' | 'vortex_drift';

export type MawBargainId =
  | 'crushing_depth'
  | 'predator_scent'
  | 'overclocked_lanterns';

export type MawMutationId =
  | 'trench_undertow'
  | 'abyssal_twin_lure'
  | 'abyssal_eddy'
  | 'echo_leviathan'
  | 'abyssal_maelstrom';

export interface MawHudInfo {
  depth: number;
  areaLevel: number;
  startDepth: number;
  tauntTier: 0 | 1 | 2 | 3;
  isBossDepth: boolean;
  shardsThisRun: number;
  signetsThisRun?: number;
  depthsClearedThisRun: number;
  awaitingBossDecision: boolean;
  bossDepthJustCleared?: number;
  voidInversionJustBreached?: boolean;
  activeEvent?: MawEventId | null;
  activeEventName?: string | null;
  activeEventStatus?: string | null;
  activeBargains?: MawBargainId[];
  bargainOffers?: MawBargainId[];
  activeMutations?: MawMutationId[];
  activeCatalysts?: MawCatalystId[];
  sunkenApexName?: string | null;
}

export interface MawRunOutcome {
  startDepth: number;
  deepestDepthReached: number;
  deepestDepthCleared: number;
  depthsCleared: number;
  tauntTier: 0 | 1 | 2 | 3;
  shardsEarned: number;
  signetsEarned: number;
  starterSignetGranted?: boolean;
  bossesDefeated: number;
  extracted: boolean;
  newBestDepth: boolean;
  voidInversionBreachedThisRun: boolean;
  bossChaseDrops: RunDropSummary[];
  bossOrbsEarned: CraftOrbId[];
  activeBargains?: MawBargainId[];
  activeCatalysts?: MawCatalystId[];
}

// ==================== THE ETERNAL LIGHT (TWIN ENDGAME · RADIANT SPIRE) ====================

export type EternalLightCrown = 1 | 2 | 3 | 4 | 5;

export interface EternalLightProgressState {
  devUnlocked?: boolean;
  highestUnlockedCrown: EternalLightCrown;
  /** Highest Crown whose L-10 Apex Solarius has been defeated (0..5); unlocks Crown-tiered Maw Altar refits. */
  highestDefeatedCrown: 0 | EternalLightCrown;
  selectedCrown: EternalLightCrown;
  /** Per-Crown array of cleared Spire stage indices (1..10). */
  clearedByCrown: Record<EternalLightCrown, number[]>;
  solarSeals: number;
  totalSolarSealsEarned: number;
  solariusClears: number;
  /** Total L-10 Apex Solarius kills across all Crowns. */
  solariusApexClears: number;
  /** Keys like `c1-s5`, `c1-s10` tracking guaranteed first-clear Keystone Relic claims. */
  firstClearRelicsClaimed: string[];
}

export interface EternalLightHudInfo {
  stageNum: number;
  crown: EternalLightCrown;
  crownRoman: 'I' | 'II' | 'III' | 'IV' | 'V';
  areaLevel: number;
  sealsThisRun: number;
  catalystsThisRun?: number;
  sealMult: number;
  solariusAspect?: 1 | 2;
}

export interface EternalLightRunOutcome {
  stageNum: number;
  crown: EternalLightCrown;
  crownRoman: 'I' | 'II' | 'III' | 'IV' | 'V';
  areaLevel: number;
  cleared: boolean;
  sealsEarned: number;
  firstClearBonusSeals: number;
  catalystsEarned: MawCatalystId[];
  nextCrownUnlocked?: EternalLightCrown;
  relicDrops: RunDropSummary[];
  isSolarius: boolean;
  isApexSolarius: boolean;
  newlyUnlockedMawIds?: MawUpgradeId[];
}

export type WaveModifierId =
  | 'hold_the_line'
  | 'treasure_cat'
  | 'swarm'
  | 'ace_squadron'
  | 'flak_barrage';

export interface WaveModifierHudInfo {
  id: WaveModifierId;
  name: string;
  shortRule: string;
  lootSummary: string;
  accentHex: string;
  /** 0..1 progress for Hold the Line beacon */
  progress?: number;
  /** Explicit non-color-only state label (e.g. HOLDING, PAUSED, SECURED, ACTIVE, ESCAPED) */
  statusLabel?: string;
  /** Escalation intensity tier (1..3) for Hold the Line */
  intensityTier?: 1 | 2 | 3;
  /** Treasure Cat HP percentage (0..100) while active */
  treasureCatHpPct?: number;
  /** Crossing direction arrow for Treasure Cat */
  treasureCatDir?: 1 | -1;
  /** Treasure Cat remaining crossing seconds estimate */
  treasureCatEtaSec?: number;
}

export interface BossHudInfo {
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  armor?: number;
  maxArmor?: number;
  armorBroken?: boolean;
  phase: 1 | 2 | 3;
  isMiniboss?: boolean;
  invulnerable?: boolean;
  invulnLabel?: string;
  staggered?: boolean;
  staggerBonusPct?: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shieldRecharging: boolean;
  shieldDelayRemaining: number;
  armor: number;
  armorLightMitPct: number;
  evasion: number;
  evadePct: number;
  hasAegisFuse: boolean;
  aegisCooldownSec: number;
  hasSilkScarf: boolean;
  scarfCooldownSec: number;
  hasCoreMantle: boolean;
  coreMantleCooldownSec: number;
  hasSolarAstrolabe?: boolean;
  solarAstrolabeCooldownSec?: number;
  hasCathedralRefractor?: boolean;
  cathedralRefractorActive?: boolean;
  cathedralRefractorCooldownSec?: number;
  wave: number;
  totalWaves: number;
  stageId: string;
  stageLabel: string;
  waveEnemyLevel: number;
  isEndless: boolean;
  enemiesRemaining: number;
  /** True while an enemy or enemy bullet is underneath a HUD corner panel, so the panel fades out of the way. */
  hudDangerTopLeft?: boolean;
  hudDangerBottomLeft?: boolean;
  hudDangerTopCenter?: boolean;
  score: number;
  kills: number;
  activePlayerBullets: number;
  activeEnemyBullets: number;
  peakBullets: number;
  overchargeEvents: number;
  fps: number;
  webSlowed: boolean;
  activeBlockIndex: number;
  dropsOnField: number;
  boss: BossHudInfo | null;
  bosses?: BossHudInfo[];
  bountyInfo?: BountyHudInfo | null;
  waveModifier: WaveModifierHudInfo | null;
  bossLootWindowSec: number; // > 0 when boss/miniboss just died and player is scooping physical drops
  waveBannerText: string | null;
  lootCollectedCount: number;
  pendingStageLootCount: number;
  scriptedTutorialPairRemaining?: number;
  scriptedTutorialPairCollected?: number;
  scriptedDefensePairRemaining?: number;
  scriptedDefensePairCollected?: number;
  crackedBaronActive: boolean;
  awaitingBazaarWaveAdvance: boolean;
  hasArmoredEnemyOnField?: boolean;
  stageArmorBreaks?: number;
  isSandboxRun?: boolean;
  sandboxBossLabel?: string;
  mawInfo?: MawHudInfo | null;
  lightInfo?: EternalLightHudInfo | null;
}

export interface RunDropSummary {
  kind: 'weapon' | 'module' | 'cube' | 'relic';
  itemLevel: number;
  rarity: Rarity;
  label: string;
  collected: boolean;
}

export interface RunStats {
  waveReached: number;
  kills: number;
  score: number;
  lootCollected: number;
  peakBullets: number;
  overchargeEvents: number;
  bossesDefeated: number;
  stageId?: string;
  stageName?: string;
  actNumber?: number;
  stageIndex?: number;
  stageCleared?: boolean;
  durationSec?: number;
  combatSec?: number;
  damageDealt?: number;
  effectiveDps?: number;
  damageByProjectile?: Partial<Record<ProjectileArchetype, number>>;
  damageByDepth?: [number, number, number, number];
  damageTakenRaw?: number;
  damageTakenHull?: number;
  damageTakenShield?: number;
  damageTakenBySource?: Record<string, number>;
  killedBySource?: string;
  hitsTaken?: number;
  evades?: number;
  hullRemainingRatio?: number;
  drops?: RunDropSummary[];
  bountyOutcome?: BountyOutcomeSummary;
  mawOutcome?: MawRunOutcome;
  lightOutcome?: EternalLightRunOutcome;
  /** Sealed Writs earned from clears this sortie (Phase 4). */
  writStamp?: WritStampSummary;
}

export interface CampaignSaveState {
  version: 6;
  highestUnlockedAct: number;
  clearedStageIds: string[];
  selectedAct: number;
  selectedStageId: string;
  weapons: WeaponItem[];
  equippedWeaponId: string;
  openSlots: Record<number, ModuleItem | null>;
  cargo: ModuleItem[];
  defenseGrid: DefenseGridState;
  cubeCargo: PowerCubeItem[];
  equippedRelics: Array<DefensiveRelicItem | null>;
  relicCargo: DefensiveRelicItem[];
  totalClears: number;
  totalKills: number;
  brassScrip: number;
  baronSeenInActs: number[];
  baronDryStagesInAct: Record<number, number>;
  seenChatterIds?: string[];
  activeBounties?: BountyContract[];
  craftOrbs?: CraftOrbInventory;
  stagesSinceWarrant?: number;
  firstBountyOrbAwarded?: boolean;
  freeBountyGranted?: boolean;
  /** Remembered per-weapon open-slot module IDs (weaponId -> slotIndex -> moduleId) */
  weaponLoadouts?: Record<string, Record<number, string>>;
  /** Post-Endless Dark (D-50+) Final Maw progression, Abyssal Shards & Refit upgrades */
  mawProgress?: MawProgressState;
  /** Twin Endgame: The Eternal Light Radiant Spire progression, Solar Crowns I–V & Solar Seals */
  eternalLightProgress?: EternalLightProgressState;
  /** Whether the Hangar Forge Workbench tab has been unlocked for this pilot save. */
  forgeUnlocked?: boolean;
  /** Warrant Board (save v5, §7). */
  warrantBoard?: WarrantBoardState;
  /** Forge v2 progress (save v5; read by Phase 3). */
  forgeProgress?: ForgeProgressState;
  /** Endless Dark Schematics: owned schematic ids and veteran picks (save v6). */
  schematics?: SchematicProgress;
}

export interface VisualSettings {
  projectileOutlines: boolean;
  playerProjectileOpacity: number; // clamped [0.30, 1.00]
  /** Draw Barnaby's real hitbox (core + wing roots) as a subtle overlay. */
  showHitboxCore: boolean;
}

export interface SavedProgress {
  bestScore: number;
  bestWave: number;
  muted: boolean;
  musicMuted: boolean;
  projectileOutlines: boolean;
  showHitboxCore: boolean;
  playerProjectileOpacity: number;
  autoAimEnabled: boolean;
  tutorialCompleted: boolean;
  defenseTutorialCompleted: boolean;
  armorTutorialCompleted: boolean;
  orbTutorialCompleted: boolean;
  voidDecayTutorialCompleted: boolean;
  bountyShopTutorialCompleted: boolean;
  bountyTutorialCompleted: boolean;
  farmingTipDismissed: boolean;
  bulletVisibilityTipDismissed: boolean;
  telemetryEnabled: boolean;
  radioChatterEnabled: boolean;
  experimentalMythics: boolean;
  showExtraDetails: boolean;
  /** Unified player guidance switch gating farming/progression nudges and Hangar low wave-clear coaching. */
  playerGuidanceEnabled: boolean;
  /** One-time progressively-disclosed UI spotlight IDs already acknowledged by the player. */
  seenSpotlights: string[];
}
