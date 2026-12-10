import type { ModuleKind, Rarity } from '../../game/types';

export const HANGAR_ASSETS = {
  workshopBackdrop: './src/assets/images/hangar_workshop_backdrop_1796735331921.jpg',
  planeMount: './src/assets/images/hangar_plane_mount_1796735330809.jpg',
  planeDefenseCutaway:
    './src/assets/images/hangar_plane_defense_cutaway_1796736709615.jpg',
  barnabyMechanic: './src/assets/images/hangar_barnaby_mechanic_1796735333085.jpg',
  defenseBulkhead: './src/assets/images/hangar_defense_bulkhead_1796735333850.jpg',
  forgeAnvil: './src/assets/images/hangar_forge_stage_1796736711318.jpg',
  crateWood: './src/assets/images/hangar_crate_wood_texture_1796735336286.jpg',
  crateOrdnance: './src/assets/images/hangar_crate_ordnance_1796736711921.jpg',
  weaponClassRotaryTwin:
    './src/assets/images/weapon_class_rotary_twin_1796736711011.jpg',
  weaponClassFlakHeavy:
    './src/assets/images/weapon_class_flak_heavy_1796736712841.jpg',
  weaponClassArcRail:
    './src/assets/images/weapon_class_arc_rail_1796736713744.jpg',
} as const;

export type WeaponVisualClass = 'rotary_twin' | 'flak_heavy' | 'arc_rail';

export function getWeaponVisualClass(archetypeId: string): WeaponVisualClass {
  switch (archetypeId) {
    case 'brimstone_flak':
    case 'bullpup_breech':
      return 'flak_heavy';
    case 'sparkcoil_detonator':
    case 'valkyrie_seeker':
    case 'monolith_rail':
      return 'arc_rail';
    case 'sopwith_rivet':
    case 'galeforce_twin':
    case 'clockwork_rotary':
    case 'spitfire_micro':
    default:
      return 'rotary_twin';
  }
}

export function getWeaponClassAssetUrl(archetypeId: string): string {
  const cls = getWeaponVisualClass(archetypeId);
  if (cls === 'flak_heavy') return HANGAR_ASSETS.weaponClassFlakHeavy;
  if (cls === 'arc_rail') return HANGAR_ASSETS.weaponClassArcRail;
  return HANGAR_ASSETS.weaponClassRotaryTwin;
}

/**
 * Component-type socket & crate accent colors (replaces blue Ace-Grade borders
 * so Shield blue stays strictly reserved for Shields).
 */
export const MODULE_KIND_RING_STYLES: Record<
  ModuleKind,
  {
    ringClass: string;
    crateEdgeClass: string;
    badgeTextClass: string;
    dotBgClass: string;
  }
> = {
  projectile: {
    ringClass:
      'border-[#E6933E] shadow-[0_0_12px_rgba(230,147,62,0.34)] hover:border-[#FBC175]',
    crateEdgeClass: 'border-[#B67332]/75 hover:border-[#F0A44B]',
    badgeTextClass: 'text-[#F6B25E]',
    dotBgClass: 'bg-[#E6933E]',
  },
  modifier: {
    ringClass:
      'border-[#B3A48B] shadow-[0_0_10px_rgba(179,164,139,0.24)] hover:border-[#E5D7BE]',
    crateEdgeClass: 'border-[#7E705B]/75 hover:border-[#C9BA9F]',
    badgeTextClass: 'text-[#D6C9B4]',
    dotBgClass: 'bg-[#B3A48B]',
  },
  multicast: {
    ringClass:
      'border-[#3EB885] shadow-[0_0_12px_rgba(62,184,133,0.32)] hover:border-[#7BE2B5]',
    crateEdgeClass: 'border-[#338866]/75 hover:border-[#5CD4A0]',
    badgeTextClass: 'text-emerald-300',
    dotBgClass: 'bg-emerald-400',
  },
  trigger: {
    ringClass:
      'border-[#B07CE8] shadow-[0_0_12px_rgba(176,124,232,0.34)] hover:border-[#D6B4FC]',
    crateEdgeClass: 'border-[#7E59A8]/75 hover:border-[#C094F4]',
    badgeTextClass: 'text-violet-300',
    dotBgClass: 'bg-violet-400',
  },
};

/**
 * Subtle non-blue rarity indicator tints for workshop text/pips
 * (keeps Ace-Grade brushed platinum instead of neon Shield-blue).
 */
export const WORKSHOP_RARITY_TEXT: Record<Rarity, string> = {
  standard: 'text-[#C9BFA9]',
  brass: 'text-[#F0BA5A]',
  ace: 'text-[#E8ECF4]',
  warden: 'text-[#D8B4FE]',
  mythic: 'text-emerald-300',
};

export type BarnabyHangarMood =
  | 'preflight'
  | 'mid_stage'
  | 'locked'
  | 'void_decay'
  | 'equip_weapon'
  | 'slot_module'
  | 'defense_bay'
  | 'defense_synergy'
  | 'forge_bay'
  | 'forge_strike'
  | 'salvage'
  | 'low_wave_clear'
  | 'poke';

const BARNABY_LINES: Record<BarnabyHangarMood, string[]> = {
  preflight: [
    'Keep the heavy brass oiled and the firing order crisp, chief. Left-to-right down the barrel!',
    'Wrench is warm and the cowl is open. Let’s bolt something loud onto the nose.',
    'Checked the struts twice—no stray cat fur in the carburetor today.',
  ],
  mid_stage: [
    'Engines still hot! Quick swap in the field bay, then straight back into the clouds!',
    'Field-refit pit stop—bolt your fresh loot into the sockets before the cats regroup.',
  ],
  locked: [
    'Canopy’s latched mid-sortie! Inspection only until we touch down between waves.',
    'Keep your paws on the stick—we’ll wrench on the mounts once the sky clears!',
  ],
  void_decay: [
    'Watch those Void-Decayed sockets, boss—they’re sizzling with dark static. Clear ’em or fly careful!',
    'Oof, Abyssal crust on the barrel mount! Either work around those decayed slots or swap chassis.',
  ],
  equip_weapon: [
    'Fresh iron bolted onto the nose mount! Give the barrel sockets a once-over before takeoff.',
    'Ooh, I like the balance on that chassis. Let’s feed it some proper ordnance.',
    'Torqued down tight! She’s going to sing through the clouds.',
  ],
  slot_module: [
    'Click! Seated flush in the brass socket. Remember: modifiers boost the next shot to the right.',
    'Now that’s a tidy firing chain. Baron von Whiskers won’t know what rattled his monocle.',
    'Snug as a rivet! Chain triggers right after your primary shot for double fireworks.',
  ],
  defense_bay: [
    'Popped the fuselage hatch! Bolt Power Cubes right into the core and match colors for gold synergies.',
    'A smart pilot stacks armor or evasion before diving deeper. Hull plating saves tails!',
    'Watch those golden sparks—that means your core cubes are feeding each other bonus juice.',
  ],
  defense_synergy: [
    'Hear that hum? Golden synergy locked in! That core is purring—err, growling!',
    'Now that’s textbook aviation engineering. Those core cubes are boosting each other cleanly.',
  ],
  forge_bay: [
    'Coal hearth’s blazing hot! Pick a Craft Orb and set your target gear right on the brass anvil.',
    'Careful with the Rivet-Seal—once I hammer a module into a chassis, it stays there for good!',
  ],
  forge_strike: [
    'CLANG! Sparks flying and fresh temper locked in—that’s masterwork brass!',
    'Hoo-wee, listen to that anvil ring! Best piece of metalwork in the hangar.',
  ],
  salvage: [
    'Melted down clean into Brass Scrip. Save it for the Gilded Baron’s next barge!',
    'Less clutter in the crates, more shiny scrip in the flight pouch.',
  ],
  low_wave_clear: [
    'Hits one cat like a freight train, chief—bolt on some splash, pierce, or an On-Kill arc so tight packs don’t crowd our wings!',
    'Great boss punch on that barrel, boss! Slip a Fork, Flak, or Chain support into the line if swarms start hugging the airframe.',
    'Single-target rig looks mean, though thick patrols might get cozy. A little pierce or blast radius keeps the sky breathing room wide.',
  ],
  poke: [
    'Hey! Careful with the goggles—I just polished the brass lenses!',
    'Woof! If you’re done booping the chief mechanic, let’s get this bird airborne!',
    'Need a hand? Click any crate below and tap a round barrel socket to bolt it in.',
  ],
};

export function pickBarnabyLine(
  mood: BarnabyHangarMood,
  previous?: string
): string {
  const pool = BARNABY_LINES[mood];
  if (pool.length <= 1) return pool[0] ?? '';
  const candidates = previous ? pool.filter((line) => line !== previous) : pool;
  const source = candidates.length > 0 ? candidates : pool;
  return source[Math.floor(Math.random() * source.length)];
}
