import type { ModuleKind, Rarity } from '../../game/types';

export const HANGAR_ASSETS = {
  workshopBackdrop: './src/assets/images/hangar_workshop_backdrop_1796735331921.jpg',
  planeMount: './src/assets/images/hangar_plane_mount_1796735330809.jpg',
  planeDefenseCutaway:
    './src/assets/images/hangar_plane_defense_cutaway_1796736709615.jpg',
  barnabyMechanic: './src/assets/images/hangar_barnaby_mechanic_1796735333085.jpg',
  barnabyForgeGoggles:
    './src/assets/images/hangar_barnaby_forge_goggles_1796911246364.jpg',
  barnabyProudGrin:
    './src/assets/images/hangar_barnaby_proud_grin_1796911249065.jpg',
  cockpitClipboard:
    './src/assets/images/ui_cockpit_clipboard_backdrop_1796911248774.jpg',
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
  mawChassisPocketHowitzer:
    './src/assets/images/maw_chassis_pocket_howitzer_1796832825716.jpg',
  mawChassisThermalIgniter:
    './src/assets/images/maw_chassis_thermal_igniter_1796832826118.jpg',
  mawChassisBlastBroadhead:
    './src/assets/images/maw_chassis_blast_broadhead_1796832827097.jpg',
  mawChassisTenBore:
    './src/assets/images/maw_chassis_ten_bore_1796832826321.jpg',
} as const;

export type WeaponVisualClass =
  | 'rotary_twin'
  | 'flak_heavy'
  | 'arc_rail'
  | 'compact_powerhouse'
  | 'thermal_igniter'
  | 'blast_broadhead'
  | 'heavy_ten_bore';

export function getWeaponVisualClass(archetypeId: string): WeaponVisualClass {
  switch (archetypeId) {
    case 'compact_powerhouse':
      return 'compact_powerhouse';
    case 'thermal_igniter':
      return 'thermal_igniter';
    case 'blast_broadhead':
      return 'blast_broadhead';
    case 'heavy_ten_bore':
      return 'heavy_ten_bore';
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
    case 'wishbone_manifold':
    case 'trident_manifold':
    default:
      return 'rotary_twin';
  }
}

export function getWeaponClassAssetUrl(archetypeId: string): string {
  const cls = getWeaponVisualClass(archetypeId);
  switch (cls) {
    case 'compact_powerhouse':
      return HANGAR_ASSETS.mawChassisPocketHowitzer;
    case 'thermal_igniter':
      return HANGAR_ASSETS.mawChassisThermalIgniter;
    case 'blast_broadhead':
      return HANGAR_ASSETS.mawChassisBlastBroadhead;
    case 'heavy_ten_bore':
      return HANGAR_ASSETS.mawChassisTenBore;
    case 'flak_heavy':
      return HANGAR_ASSETS.weaponClassFlakHeavy;
    case 'arc_rail':
      return HANGAR_ASSETS.weaponClassArcRail;
    case 'rotary_twin':
    default:
      return HANGAR_ASSETS.weaponClassRotaryTwin;
  }
}

export interface WeaponMountStyle {
  plateUrl: string;
  lampGlowRgba: string;
  borderTintClass: string;
  isMawSpecialized: boolean;
}

export function getWeaponMountStyle(archetypeId: string): WeaponMountStyle {
  const cls = getWeaponVisualClass(archetypeId);
  const plateUrl = getWeaponClassAssetUrl(archetypeId);
  switch (cls) {
    case 'compact_powerhouse':
      return {
        plateUrl,
        lampGlowRgba: 'rgba(245, 197, 99, 0.28)',
        borderTintClass: 'border-[#D4A048]/70',
        isMawSpecialized: true,
      };
    case 'thermal_igniter':
      return {
        plateUrl,
        lampGlowRgba: 'rgba(251, 146, 60, 0.28)',
        borderTintClass: 'border-amber-500/65',
        isMawSpecialized: true,
      };
    case 'blast_broadhead':
      return {
        plateUrl,
        lampGlowRgba: 'rgba(244, 114, 96, 0.25)',
        borderTintClass: 'border-orange-400/65',
        isMawSpecialized: true,
      };
    case 'heavy_ten_bore':
      return {
        plateUrl,
        lampGlowRgba: 'rgba(45, 212, 191, 0.24)',
        borderTintClass: 'border-teal-400/60',
        isMawSpecialized: true,
      };
    case 'flak_heavy':
      return {
        plateUrl,
        lampGlowRgba: 'rgba(234, 138, 66, 0.24)',
        borderTintClass: 'border-[#B87D3E]/60',
        isMawSpecialized: false,
      };
    case 'arc_rail':
      return {
        plateUrl,
        lampGlowRgba: 'rgba(125, 211, 252, 0.20)',
        borderTintClass: 'border-[#8D9CB8]/60',
        isMawSpecialized: false,
      };
    case 'rotary_twin':
    default:
      return {
        plateUrl,
        lampGlowRgba: 'rgba(253, 211, 108, 0.22)',
        borderTintClass: 'border-[#A67C3E]/55',
        isMawSpecialized: false,
      };
  }
}

export type BarnabyPortraitExpression = 'default' | 'forge_goggles' | 'proud_grin';

export function getBarnabyPortraitForMood(mood: BarnabyHangarMood): {
  expression: BarnabyPortraitExpression;
  url: string;
  alt: string;
  objectPositionClass: string;
  scaleClass: string;
  lampGlowRgba: string;
} {
  if (mood === 'forge_bay' || mood === 'forge_strike') {
    return {
      expression: 'forge_goggles',
      url: HANGAR_ASSETS.barnabyForgeGoggles,
      alt: 'Barnaby the Winghound wearing brass spark-goggles with a smithing hammer by the glowing forge hearth',
      objectPositionClass: 'object-[50%_26%]',
      scaleClass: 'scale-[1.06] group-hover:scale-[1.11]',
      lampGlowRgba: 'rgba(251, 146, 60, 0.44)',
    };
  }
  if (
    mood === 'equip_weapon' ||
    mood === 'slot_module' ||
    mood === 'defense_synergy' ||
    mood === 'poke' ||
    mood === 'salvage'
  ) {
    return {
      expression: 'proud_grin',
      url: HANGAR_ASSETS.barnabyProudGrin,
      alt: 'Barnaby the Winghound grinning proudly with his brass mechanic wrench raised inside the hangar',
      objectPositionClass: 'object-[50%_24%]',
      scaleClass: 'scale-[1.06] group-hover:scale-[1.11]',
      lampGlowRgba: 'rgba(253, 224, 71, 0.40)',
    };
  }
  return {
    expression: 'default',
    url: HANGAR_ASSETS.barnabyMechanic,
    alt: 'Barnaby the Winghound holding a brass wrench inside the hangar',
    objectPositionClass: 'object-[50%_28%]',
    scaleClass: 'scale-[1.12] group-hover:scale-[1.17]',
    lampGlowRgba: 'rgba(245, 176, 65, 0.36)',
  };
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
  standard: 'text-[#CBD5E1]',
  brass: 'text-[#F0BA5A]',
  ace: 'text-sky-300',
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
    'Brass oiled, firing order left-to-right. Let’s get the Bramble-Wing airworthy.',
    'Cowl’s open and the wrench is warm. Time to bolt something honest onto the nose.',
    'Struts checked, scarf tucked. No stray cat fur in the carburetor today.',
  ],
  mid_stage: [
    'Engine’s still ticking hot. Quick swap on the bench, then back into the wind.',
    'Field stop. Seat the fresh brass before the patrol regroups.',
  ],
  locked: [
    'Canopy’s latched in flight. Look all you want, wrench stays in the roll till touchdown.',
    'Hands on the stick. We’ll tune the mounts once the sky clears.',
  ],
  void_decay: [
    'Dark static crusted on those older sockets. Swap ’em up or fly sharp.',
    'Old brass lags behind the deeper airframes. Worth refreshing when we find spares.',
  ],
  equip_weapon: [
    'Fresh iron bolted to the nose. Let’s check the socket run before takeoff.',
    'Nice balance on that frame. She’ll sit level in a crosswind.',
  ],
  slot_module: [
    'Seated flush. Modifiers feed the next shot down the line.',
    'Tidy firing chain. Should rattle a few monocles upstairs.',
  ],
  defense_bay: [
    'Bulkhead’s open. Match neighboring cubes cleanly and the core hums.',
    'Good plating saves tail-feathers. Worth a minute before diving deeper.',
  ],
  defense_synergy: [
    'Hear that hum? Core’s synced up clean.',
    'Textbook wiring. Those cubes are feeding each other nicely.',
  ],
  forge_bay: [
    'Coal hearth’s bright. Set the piece on the anvil and pick your tool.',
    'Steady with the Rivet-Seal. Once I hammer it home, that slot’s permanent.',
  ],
  forge_strike: [
    'Clean strike. Listen to that brass ring.',
    'Sparks clear, temper set. Buster would’ve approved.',
  ],
  salvage: [
    'Melted down clean into Scrip. The Baron’s always buying.',
    'Lighter crates, heavier flight pouch.',
  ],
  low_wave_clear: [
    'Mean punch against one hull, though thick patrols might crowd the wings. Some splash, pierce, or an On-Kill arc would open the sky up.',
    'Built to crack a flagship, sure. Might want a Fork, Flak, or Chain link before a swarm hugs the tail.',
  ],
  poke: [
    'Watch the goggles. Just polished the brass rims.',
    'Wrench down, prop up. Ready when you are.',
  ],
};

export type HangarFrontierTier =
  | 'act1'
  | 'act2'
  | 'act3'
  | 'act4'
  | 'endless_dark'
  | 'final_maw'
  | 'eternal_light';

const PROGRESSION_HANGAR_LINES: Record<HangarFrontierTier, string> = {
  act1: 'Compass is still pointing straight through the floorboards. Better pack extra rivets.',
  act2: 'Arachne recognized Buster’s tail-stripes. Means we’re on a real trail, not just a bad bearing.',
  act3: 'Heat’s peeling the nose paint. Ignis builds his cruisers heavy. Bring armor shred if we have it.',
  act4: 'Purr-dition’s crown is rattling every wrench on the rack. One last floor down.',
  endless_dark:
    'Nyx has been patching old Armada hulls with dark brass. She’s thorough, I’ll give her that.',
  final_maw:
    'Coldest air I’ve ever flown in. Even the lantern shards hum on the workbench.',
  eternal_light:
    'Sunlight from underneath the world. Wait till Elm Street doesn’t believe a word of this.',
};

export function resolveHangarFrontierTier(params: {
  areaLevel: number;
  eternalLightUnlocked?: boolean;
  mawUnlocked?: boolean;
  endlessDarkUnlocked?: boolean;
  highestUnlockedAct?: number;
}): HangarFrontierTier {
  if (params.eternalLightUnlocked || params.areaLevel >= 91) {
    return 'eternal_light';
  }
  if (params.mawUnlocked || params.areaLevel >= 71) {
    return 'final_maw';
  }
  if (params.endlessDarkUnlocked || params.areaLevel >= 41) {
    return 'endless_dark';
  }
  const act =
    params.highestUnlockedAct ??
    (params.areaLevel >= 31
      ? 4
      : params.areaLevel >= 21
        ? 3
        : params.areaLevel >= 11
          ? 2
          : 1);
  if (act >= 4) return 'act4';
  if (act === 3) return 'act3';
  if (act === 2) return 'act2';
  return 'act1';
}

export function pickBarnabyLine(
  mood: BarnabyHangarMood,
  previous?: string,
  frontierTier?: HangarFrontierTier
): string {
  if (mood === 'preflight' && frontierTier) {
    const frontierLine = PROGRESSION_HANGAR_LINES[frontierTier];
    if (frontierLine && frontierLine !== previous && Math.random() < 0.35) {
      return frontierLine;
    }
  }
  const pool = BARNABY_LINES[mood];
  if (pool.length <= 1) return pool[0] ?? '';
  const candidates = previous ? pool.filter((line) => line !== previous) : pool;
  const source = candidates.length > 0 ? candidates : pool;
  return source[Math.floor(Math.random() * source.length)];
}

