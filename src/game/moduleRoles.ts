/**
 * Canonical Ordnance Role Inventory (ORD-R1 · Decision Record 0011).
 *
 * Every blueprint in `MODULE_BLUEPRINTS` must have a matching entry here declaring:
 *  - role: generalist | specialist | enabler | payoff | utility
 *  - strongIn / weakIn: content-shaped ScenarioIds (empty for generalists)
 *  - identity: one-sentence player-facing role description
 *  - lever: design levers from ORDNANCE_EXPANSION_PLAN §2.2
 *  - pairsWith: paired enablers/payoffs evaluated together
 *
 * Enforced by `src/game/__tests__/moduleRoles.test.ts` and `scripts/scenarioAudit.ts`.
 * Changing an existing row requires a decision record in `docs/decisions/`.
 */

export type ScenarioId =
  | 'boss'
  | 'pack_front'
  | 'ring_360'
  | 'divers'
  | 'armored'
  | 'snipers'
  | 'bullet_hell'
  | 'boss_adds';

export const ALL_SCENARIO_IDS: readonly ScenarioId[] = [
  'boss',
  'pack_front',
  'ring_360',
  'divers',
  'armored',
  'snipers',
  'bullet_hell',
  'boss_adds',
] as const;

export const SCENARIO_DISPLAY_LABELS: Record<ScenarioId, string> = {
  boss: 'Boss',
  pack_front: 'Front Pack',
  ring_360: '360° Swarm',
  divers: 'Divers',
  armored: 'Armored',
  snipers: 'Snipers',
  bullet_hell: 'Bullet Hell',
  boss_adds: 'Boss + Adds',
};

/**
 * Earliest Campaign Act where each encounter question becomes a primary threat.
 * Used by question/answer coverage tests (§2.3): every scenario must have at least
 * 2 non-generalist projectile answers unlocked by its `firstAct`.
 */
export const SCENARIO_FIRST_ACT: Record<ScenarioId, number> = {
  pack_front: 1,
  divers: 1,
  boss_adds: 1,
  boss: 2,
  ring_360: 2,
  armored: 3,
  snipers: 4,
  bullet_hell: 4,
};

export type ModuleRoleKind = 'generalist' | 'specialist' | 'enabler' | 'payoff' | 'utility';

export interface ModuleRole {
  archetypeId: string;
  role: ModuleRoleKind;
  /** Scenarios where the module must rank top-3 (specialist/payoff/utility) — empty for generalists. */
  strongIn: ScenarioId[];
  /** Scenarios where the module must sit at or below 0.85x median — empty for generalists. */
  weakIn: ScenarioId[];
  /** One-sentence player-facing role summary. */
  identity: string;
  /** Design levers from ORDNANCE_EXPANSION_PLAN §2.2 defining this niche. */
  lever: string;
  /** Enablers/payoffs evaluated together as a pair in scenarioAudit. */
  pairsWith?: string[];
}

export const MODULE_ROLES: Record<string, ModuleRole> = {
  // ==================== PROJECTILES (CORE) ====================
  rivet_bolt: {
    archetypeId: 'rivet_bolt',
    role: 'generalist',
    strongIn: [],
    weakIn: [],
    identity: 'Reliable long-range crit bolt; the baseline every specialist is measured against.',
    lever: 'Balanced generalist reference',
  },
  gyro_glaive: {
    archetypeId: 'gyro_glaive',
    role: 'generalist',
    strongIn: [],
    weakIn: [],
    identity: 'Piercing boomerang disc that returns along a forgiving arc at mid range.',
    lever: 'Balanced all-rounder (reach-limited return arc)',
  },
  flak_canister: {
    archetypeId: 'flak_canister',
    role: 'specialist',
    strongIn: ['divers', 'pack_front'],
    weakIn: ['snipers', 'boss'],
    identity: 'Close-quarters shrapnel shell built to shred rushers and dense front packs.',
    lever: 'Geometry cost (short range) · burst hit profile',
  },
  incendiary_flare: {
    archetypeId: 'incendiary_flare',
    role: 'enabler',
    strongIn: ['boss', 'armored'],
    weakIn: ['ring_360'],
    identity: 'Ignites durable targets with stacking Burn damage over time.',
    lever: 'Time to full value · dependency enabler (fire)',
    pairsWith: ['thermal_overpressure'],
  },
  arc_spark: {
    archetypeId: 'arc_spark',
    role: 'specialist',
    strongIn: ['pack_front', 'boss_adds'],
    weakIn: ['armored', 'snipers'],
    identity: 'Chaining lightning bolt that arcs through clustered foes and primes Charge.',
    lever: 'Spread dependence · small-hit profile · lightning Charge',
    pairsWith: ['static_coil'],
  },
  sawtooth_disc: {
    archetypeId: 'sawtooth_disc',
    role: 'specialist',
    strongIn: ['ring_360', 'pack_front'],
    weakIn: ['boss', 'snipers'],
    identity: 'Ricocheting sawblade that ramps damage as it caroms around surrounded airspace.',
    lever: 'Geometry cost (wall bank ramp) · wide arena sweep',
  },
  napalm_canister: {
    archetypeId: 'napalm_canister',
    role: 'specialist',
    strongIn: ['pack_front', 'boss_adds'],
    weakIn: ['divers', 'snipers'],
    identity: 'Drops lingering fire carpets that roast slow packs and boss escorts.',
    lever: 'Area denial · time to value (static targets)',
  },
  clockwork_mine: {
    archetypeId: 'clockwork_mine',
    role: 'specialist',
    strongIn: ['divers', 'boss_adds'],
    weakIn: ['snipers', 'boss'],
    identity: 'Proximity aerial mines that punish diving enemies and incoming flankers.',
    lever: 'Geometry cost (arming + proximity) · saturation cap',
  },
  magneto_snare: {
    archetypeId: 'magneto_snare',
    role: 'utility',
    strongIn: ['ring_360', 'pack_front'],
    weakIn: ['boss', 'armored'],
    identity: 'Gravity vortex that pulls scattered foes together for follow-up salvos.',
    lever: 'Control instead of damage · spread compression',
  },
  magma_mortar: {
    archetypeId: 'magma_mortar',
    role: 'specialist',
    strongIn: ['armored', 'pack_front'],
    weakIn: ['divers'],
    identity: 'Heavy lobbed mortar that cracks armored packs with Scorched splash bursts.',
    lever: 'Big hit size · travel time · conditional armor-melt',
  },
  soul_shard_lance: {
    archetypeId: 'soul_shard_lance',
    role: 'specialist',
    strongIn: ['snipers', 'boss'],
    weakIn: ['divers', 'ring_360'],
    identity: 'High-velocity piercing rail lance that Sunders distant bosses and snipers.',
    lever: 'Geometry cost (long forward line) · big hit size',
  },
  carbon_beam: {
    archetypeId: 'carbon_beam',
    role: 'specialist',
    strongIn: ['snipers', 'boss'],
    weakIn: ['ring_360', 'divers'],
    identity: 'Instant hitscan searchlight beam with a single wall reflection for distant targets.',
    lever: 'Zero travel time · narrow forward beam geometry',
  },
  dive_siren: {
    archetypeId: 'dive_siren',
    role: 'specialist',
    strongIn: ['boss', 'armored'],
    weakIn: ['divers', 'ring_360'],
    identity: 'Delayed sky-drop artillery shell that hammers armored heavies and bosses.',
    lever: 'Geometry cost (drop delay + single spot) · big hit size',
  },
  propwash_chaff: {
    archetypeId: 'propwash_chaff',
    role: 'utility',
    strongIn: ['bullet_hell', 'pack_front'],
    weakIn: ['boss', 'snipers'],
    identity: 'Wide fan wave with capped enemy-bullet clearing (the sole ORD-R2 exception).',
    lever: 'Control instead of damage · capped bullet clearing',
  },

  // ==================== PROJECTILES (GRADUATING & PHASE 1) ====================
  cable_bolas: {
    archetypeId: 'cable_bolas',
    role: 'specialist',
    strongIn: ['boss_adds', 'pack_front'],
    weakIn: ['boss', 'snipers'],
    identity: 'Tethers pairs of nearby enemies together, shearing between linked targets.',
    lever: 'Target-count dependency (2+ foes) · geometry cost',
  },
  clockwork_orbital: {
    archetypeId: 'clockwork_orbital',
    role: 'specialist',
    strongIn: ['divers', 'ring_360'],
    weakIn: ['snipers', 'boss'],
    identity: 'Orbiting brass escorts around Barnaby that grind through surrounding divers.',
    lever: 'Pilot demand (close range) · saturation cap · Barnaby-anchored orbit',
  },
  hoarfrost_needle: {
    archetypeId: 'hoarfrost_needle',
    role: 'enabler',
    strongIn: ['divers', 'ring_360'],
    weakIn: ['armored', 'boss'],
    identity: 'Rapid frost needles that stack Chill into Freeze and burst splinters on freeze.',
    lever: 'Control instead of damage · Chill/Freeze enabler',
    pairsWith: ['glacial_pincer', 'on_shatter_trigger'],
  },
  cryo_spire: {
    archetypeId: 'cryo_spire',
    role: 'utility',
    strongIn: ['pack_front', 'bullet_hell'],
    weakIn: ['boss', 'divers'],
    identity: 'Planted cryo beacon pulsing a chilling field that slows enemy cadence.',
    lever: 'Control zone · saturation cap · Chill enabler',
    pairsWith: ['glacial_pincer', 'on_shatter_trigger'],
  },
  glacial_pincer: {
    archetypeId: 'glacial_pincer',
    role: 'payoff',
    strongIn: ['boss', 'pack_front'],
    weakIn: ['ring_360'],
    identity: 'Twin focal snap-claws that Freeze chilled targets or Shatter already-frozen ones.',
    lever: 'Dependency payoff (ice) · focal geometry',
    pairsWith: ['hoarfrost_needle', 'cryo_spire', 'brittle_primer'],
  },
  vitriol_ampoule: {
    archetypeId: 'vitriol_ampoule',
    role: 'enabler',
    strongIn: ['boss', 'armored'],
    weakIn: ['ring_360'],
    identity: 'Corrosive glass vial stacking Acid vulnerability onto armored bosses.',
    lever: 'Time to full value · dependency enabler (acid)',
    pairsWith: ['blight_wasp', 'alkahest_catalyst'],
  },
  caustic_bellows: {
    archetypeId: 'caustic_bellows',
    role: 'specialist',
    strongIn: ['armored', 'pack_front'],
    weakIn: ['snipers'],
    identity: 'Piercing short-range acid plume that strips armor shells across packed lanes.',
    lever: 'Geometry cost (short plume) · armor-melt specialization',
  },
  blight_wasp: {
    archetypeId: 'blight_wasp',
    role: 'payoff',
    strongIn: ['snipers', 'boss_adds'],
    weakIn: ['divers'],
    identity: 'Homing hornet swarm that prioritizes Corroded targets across long sightlines.',
    lever: 'Targeting behaviour (status-seeking) · dependency payoff (acid)',
    pairsWith: ['vitriol_ampoule', 'vitriol_coating', 'caustic_bellows'],
  },
  ball_lightning: {
    archetypeId: 'ball_lightning',
    role: 'specialist',
    strongIn: ['pack_front', 'ring_360'],
    weakIn: ['snipers', 'boss'],
    identity: 'Slow drifting plasma orb that ignores walls, zaps nearby foes, and primes Charge.',
    lever: 'Geometry cost (slow drift) · saturation cap (max 3) · lightning Charge',
    pairsWith: ['static_coil', 'deadeye_lens'],
  },

  // ==================== MODIFIERS ====================
  heavy_brass: {
    archetypeId: 'heavy_brass',
    role: 'generalist',
    strongIn: [],
    weakIn: [],
    identity: 'Flat hit-damage upgrade with a modest fire-rate trade-off.',
    lever: 'Balanced generalist modifier',
  },
  rapid_breech: {
    archetypeId: 'rapid_breech',
    role: 'generalist',
    strongIn: [],
    weakIn: [],
    identity: 'Flat fire-rate upgrade trading per-hit weight for steady cadence.',
    lever: 'Balanced generalist modifier',
  },
  deadeye_lens: {
    archetypeId: 'deadeye_lens',
    role: 'generalist',
    strongIn: [],
    weakIn: [],
    identity: 'Boosts critical chance and critical multiplier for consistent burst scaling.',
    lever: 'Crit magnitude generalist modifier',
  },
  whisker_seeker: {
    archetypeId: 'whisker_seeker',
    role: 'specialist',
    strongIn: ['snipers', 'ring_360'],
    weakIn: ['boss'],
    identity: 'Steers shots onto distant snipers and flanking targets across wide angles.',
    lever: 'Targeting behaviour (homing)',
  },
  piercing_nose: {
    archetypeId: 'piercing_nose',
    role: 'specialist',
    strongIn: ['armored', 'pack_front'],
    weakIn: ['boss'],
    identity: 'Drives projectiles through lined-up packs and grants armor penetration.',
    lever: 'Line geometry · armor penetration',
  },
  ricochet_rim: {
    archetypeId: 'ricochet_rim',
    role: 'specialist',
    strongIn: ['ring_360'],
    weakIn: ['boss'],
    identity: 'Rebounds shots off arena walls and enemies to cover 360° swarms.',
    lever: 'Geometry cost (ricochet walls)',
  },
  sniper_choke: {
    archetypeId: 'sniper_choke',
    role: 'specialist',
    strongIn: ['boss', 'snipers'],
    weakIn: ['ring_360'],
    identity: 'Tightens spread and boosts projectile speed for precision long-range focus.',
    lever: 'Geometry focus (narrow beam/spread)',
  },
  heavy_drift: {
    archetypeId: 'heavy_drift',
    role: 'specialist',
    strongIn: ['pack_front'],
    weakIn: ['snipers'],
    identity: 'Slows shots while expanding blast/zone radius for dense frontal clusters.',
    lever: 'Geometry cost (slow travel) · area scaling',
  },
  splitting_fork: {
    archetypeId: 'splitting_fork',
    role: 'specialist',
    strongIn: ['pack_front', 'boss_adds'],
    weakIn: ['boss'],
    identity: 'Splits impacts into secondary shrapnel forks that sweep surrounding adds.',
    lever: 'Target-count scaling (on-impact fork)',
  },
  thermal_overpressure: {
    archetypeId: 'thermal_overpressure',
    role: 'payoff',
    strongIn: ['boss', 'armored'],
    weakIn: ['ring_360'],
    identity: 'Amplifies damage and detonates thermal bursts against Burning targets.',
    lever: 'Dependency payoff (fire)',
    pairsWith: ['incendiary_flare', 'thermite_jacket', 'napalm_canister'],
  },
  corkscrew_rifling: {
    archetypeId: 'corkscrew_rifling',
    role: 'specialist',
    strongIn: ['pack_front'],
    weakIn: ['snipers'],
    identity: 'Applies a sweeping sinusoidal path that widens lane coverage through packs.',
    lever: 'Geometry sweep (wave path)',
  },
  delayed_afterburner: {
    archetypeId: 'delayed_afterburner',
    role: 'specialist',
    strongIn: ['boss', 'snipers'],
    weakIn: ['divers'],
    identity: 'Ignites a late-flight speed and damage surge for medium-to-long engagements.',
    lever: 'Geometry cost (minimum ramp time)',
  },
  thermite_jacket: {
    archetypeId: 'thermite_jacket',
    role: 'enabler',
    strongIn: ['boss', 'armored'],
    weakIn: ['ring_360'],
    identity: 'Coats shots in thermite to apply Burn and Scorched armor vulnerability.',
    lever: 'Time to value · dependency enabler (fire)',
    pairsWith: ['thermal_overpressure'],
  },
  concussive_rivet: {
    archetypeId: 'concussive_rivet',
    role: 'payoff',
    strongIn: ['armored', 'boss'],
    weakIn: ['ring_360'],
    identity: 'Shreds armor shells and amplifies damage against Sundered heavies.',
    lever: 'Conditional multiplier (armor/sunder)',
    pairsWith: ['soul_shard_lance', 'dive_siren'],
  },
  static_coil: {
    archetypeId: 'static_coil',
    role: 'enabler',
    strongIn: ['pack_front', 'boss_adds'],
    weakIn: ['boss'],
    identity: 'Conductive Coil: primes lightning Charge on hit and adds a Static Arc jump.',
    lever: 'Lightning Charge enabler · crit-spread setup',
    pairsWith: ['arc_spark', 'ball_lightning', 'deadeye_lens'],
  },
  brittle_primer: {
    archetypeId: 'brittle_primer',
    role: 'enabler',
    strongIn: ['divers', 'pack_front'],
    weakIn: ['boss'],
    identity: 'Rime Primer: infuses +1 Chill per hit and adds extra Ice Shards on Shatter.',
    lever: 'Control enabler (Chill/Freeze) · Shatter shard boost',
    pairsWith: ['glacial_pincer', 'on_shatter_trigger'],
  },
  vitriol_coating: {
    archetypeId: 'vitriol_coating',
    role: 'enabler',
    strongIn: ['boss', 'armored'],
    weakIn: ['ring_360'],
    identity: 'Coats shots with Corrosive acid stacks to soften tanky targets over time.',
    lever: 'Time to value · dependency enabler (acid)',
    pairsWith: ['blight_wasp', 'alkahest_catalyst'],
  },
  alkahest_catalyst: {
    archetypeId: 'alkahest_catalyst',
    role: 'payoff',
    strongIn: ['boss', 'armored'],
    weakIn: ['ring_360'],
    identity: 'Accelerates Hull Boil acid detonation ticks on sustained Corroded targets.',
    lever: 'Time to value · dependency payoff (acid boss melt)',
    pairsWith: ['vitriol_ampoule', 'vitriol_coating', 'caustic_bellows'],
  },

  // ==================== MULTICASTS ====================
  twin_barrel: {
    archetypeId: 'twin_barrel',
    role: 'generalist',
    strongIn: [],
    weakIn: [],
    identity: 'Parallel dual-barrel salvo offering reliable all-purpose volume.',
    lever: 'Balanced generalist multicast',
  },
  tri_fan: {
    archetypeId: 'tri_fan',
    role: 'generalist',
    strongIn: [],
    weakIn: [],
    identity: 'Classic three-shot forward fan covering both packs and mid-sized bosses.',
    lever: 'Balanced generalist multicast',
  },
  brass_nova: {
    archetypeId: 'brass_nova',
    role: 'specialist',
    strongIn: ['ring_360'],
    weakIn: ['boss'],
    identity: 'Six-way radial burst that clears surrounding 360° swarms at the cost of focus.',
    lever: 'Geometry cost (360° radial spread)',
  },
  wingtip_pods: {
    archetypeId: 'wingtip_pods',
    role: 'specialist',
    strongIn: ['boss', 'snipers'],
    weakIn: ['ring_360'],
    identity: 'Wide wingtip twin mounts converging onto a focused forward target.',
    lever: 'Geometry focus (convergent forward fire)',
  },

  // ==================== TRIGGERS ====================
  on_hit_trigger: {
    archetypeId: 'on_hit_trigger',
    role: 'generalist',
    strongIn: [],
    weakIn: [],
    identity: 'Reliable impact relay that fires the next payload whenever a carrier hits.',
    lever: 'Balanced generalist trigger',
  },
  on_kill_trigger: {
    archetypeId: 'on_kill_trigger',
    role: 'generalist',
    strongIn: [],
    weakIn: [],
    identity: 'Momentum trigger that erupts chained follow-ups whenever an enemy falls.',
    lever: 'Balanced pack-chain trigger',
  },
  fuse_timer_trigger: {
    archetypeId: 'fuse_timer_trigger',
    role: 'generalist',
    strongIn: [],
    weakIn: [],
    identity: 'Timed Pulse Relay emitting periodic child volleys along a carrier’s flight.',
    lever: 'Balanced cadence trigger',
  },
  on_crit_trigger: {
    archetypeId: 'on_crit_trigger',
    role: 'specialist',
    strongIn: ['boss', 'snipers'],
    weakIn: ['ring_360'],
    identity: 'Fires linked ordnance on critical hits for high-crit precision chains.',
    lever: 'Conditional trigger (crit builds)',
    pairsWith: ['deadeye_lens'],
  },
  on_expire_trigger: {
    archetypeId: 'on_expire_trigger',
    role: 'specialist',
    strongIn: ['pack_front', 'boss_adds'],
    weakIn: ['snipers'],
    identity: 'Detonates linked ordnance when a carrier’s fuse or zone expires.',
    lever: 'Geometry cost (end-of-life zone burst)',
  },
  on_bounce_trigger: {
    archetypeId: 'on_bounce_trigger',
    role: 'specialist',
    strongIn: ['ring_360', 'pack_front'],
    weakIn: ['boss'],
    identity: 'Releases chained salvos on every ricochet off walls or targets.',
    lever: 'Geometry dependency (ricochet)',
    pairsWith: ['sawtooth_disc', 'ricochet_rim'],
  },
  on_shatter_trigger: {
    archetypeId: 'on_shatter_trigger',
    role: 'payoff',
    strongIn: ['pack_front', 'divers'],
    weakIn: ['boss'],
    identity: 'Fires linked ordnance whenever a Frozen enemy is Shattered.',
    lever: 'Dependency payoff (ice Shatter)',
    pairsWith: ['hoarfrost_needle', 'cryo_spire', 'glacial_pincer', 'brittle_primer'],
  },
};

export function getModuleRole(archetypeId: string): ModuleRole | undefined {
  return MODULE_ROLES[archetypeId];
}

/**
 * Returns non-generalist projectile archetype IDs that claim a given scenario
 * from the provided set of unlocked module archetype IDs.
 */
export function getScenarioAnswersFromPool(
  scenario: ScenarioId,
  unlockedArchetypeIds: readonly string[],
  isProjectile: (archetypeId: string) => boolean
): string[] {
  return unlockedArchetypeIds.filter((id) => {
    if (!isProjectile(id)) return false;
    const role = MODULE_ROLES[id];
    return Boolean(role && role.role !== 'generalist' && role.strongIn.includes(scenario));
  });
}
