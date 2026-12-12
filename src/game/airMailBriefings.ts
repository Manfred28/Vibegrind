import type { StageConfig } from './campaign';
import { MAW_VOID_INVERSION_BANNER_URL } from './mawUpgrades';
import type { PortraitMood } from './radioChatter';
import { BIOME_BACKGROUND_URLS, ENDLESS_DARK_BACKDROP_URLS } from './sprites';

export type AirMailBriefingId =
  | 'briefing_act1'
  | 'briefing_act2'
  | 'briefing_act3'
  | 'briefing_act4'
  | 'briefing_endless_dark'
  | 'briefing_final_maw'
  | 'briefing_void_inversion'
  | 'briefing_eternal_light';

export interface AirMailBriefingSpec {
  id: AirMailBriefingId;
  dispatchCode: string;
  altitudeStamp: string;
  sectorStamp: string;
  title: string;
  body: string;
  imageUrl: string;
  fallbackGradient: string;
  accentHex: string;
  mood: PortraitMood;
  ctaLabel: string;
}

export const AIR_MAIL_BRIEFINGS: Record<AirMailBriefingId, AirMailBriefingSpec> = {
  briefing_act1: {
    id: 'briefing_act1',
    dispatchCode: 'DISPATCH 01',
    altitudeStamp: 'ALT: +14,800 FT',
    sectorStamp: 'UPPER CLOUDLINE',
    title: 'Twilight Airspace',
    body: "Routine dusk mail run to Elm Street, until Uncle Buster's brass compass locked straight down through the clouds. The Sky Armada has armed cutters blocking the lower lanes, so we'll clear a path and see what's pulling the needle.",
    imageUrl: BIOME_BACKGROUND_URLS.twilight_airspace,
    fallbackGradient: 'linear-gradient(135deg, #2b1d2e 0%, #583148 52%, #1a1523 100%)',
    accentHex: '#F5B041',
    mood: 'talking',
    ctaLabel: 'Launch Sortie',
  },
  briefing_act2: {
    id: 'briefing_act2',
    dispatchCode: 'DISPATCH 02',
    altitudeStamp: 'ALT: -2,400 FT',
    sectorStamp: 'BASALT SHAFTS',
    title: 'Cinder Caverns',
    body: "Past the Baron's broken clouds, the drop opens into hollow crystal caverns. Spider-cat looms stretch from wall to wall, and the compass needle hums harder every hundred feet down. Keep the wings clear of silk.",
    imageUrl: BIOME_BACKGROUND_URLS.cinder_caverns,
    fallbackGradient: 'linear-gradient(135deg, #16182c 0%, #2d2654 52%, #0e101d 100%)',
    accentHex: '#C084FC',
    mood: 'alert',
    ctaLabel: 'Launch Sortie',
  },
  briefing_act3: {
    id: 'briefing_act3',
    dispatchCode: 'DISPATCH 03',
    altitudeStamp: 'ALT: -14,200 FT',
    sectorStamp: 'MANTLE FOUNDRIES',
    title: 'Molten Core',
    body: "Arachne knew Uncle Buster's tail-stripes, which means we're flying his exact wake. Down here the shaft turns into a roaring smelter run by ironclad cats. Watch the heat updrafts and crack their heavy hull plates.",
    imageUrl: BIOME_BACKGROUND_URLS.molten_core,
    fallbackGradient: 'linear-gradient(135deg, #2d120c 0%, #6b2410 52%, #180b09 100%)',
    accentHex: '#FB923C',
    mood: 'fierce',
    ctaLabel: 'Launch Sortie',
  },
  briefing_act4: {
    id: 'briefing_act4',
    dispatchCode: 'DISPATCH 04',
    altitudeStamp: 'ALT: -28,600 FT',
    sectorStamp: 'SUB-MANTLE COURT',
    title: 'Ashen Sanctum',
    body: "Beneath Ignis's furnaces sits a velvet-draped royal hall built straight into the deep crust. Lord Purr-dition's guard patrols the chandeliers, and Buster's compass is trembling like a tuning fork. One last ceiling to break.",
    imageUrl: BIOME_BACKGROUND_URLS.ashen_sanctum,
    fallbackGradient: 'linear-gradient(135deg, #270e18 0%, #5c1626 52%, #14090e 100%)',
    accentHex: '#F87171',
    mood: 'alert',
    ctaLabel: 'Launch Sortie',
  },
  briefing_endless_dark: {
    id: 'briefing_endless_dark',
    dispatchCode: 'DISPATCH 05',
    altitudeStamp: 'ALT: UNCHARTED',
    sectorStamp: 'SUB-CRUST FIRMAMENT',
    title: 'The Endless Dark',
    body: "The Sanctum floor gave way to an underground night sky full of drifting brass wreckage and cold stars. Someone down here has been salvaging Armada derelicts into a private fleet, and the compass still points deeper.",
    imageUrl: ENDLESS_DARK_BACKDROP_URLS.open_space,
    fallbackGradient: 'linear-gradient(135deg, #0b1024 0%, #1e1b4b 52%, #070a14 100%)',
    accentHex: '#A5B4FC',
    mood: 'alert',
    ctaLabel: 'Launch Sortie',
  },
  briefing_final_maw: {
    id: 'briefing_final_maw',
    dispatchCode: 'DISPATCH 06',
    altitudeStamp: 'DEPTH: M-1',
    sectorStamp: 'ABYSSAL DRAIN',
    title: 'The Final Maw',
    body: "Past Nyx's Depth Fifty line, the stars thin out into a black current where sunken hulls collect. Buster's needle is pulling toward a faint gold seam far below. Keep the engine warm and watch for lanterns.",
    imageUrl: BIOME_BACKGROUND_URLS.final_maw,
    fallbackGradient: 'linear-gradient(135deg, #06181f 0%, #0f3a42 52%, #050d12 100%)',
    accentHex: '#2DD4BF',
    mood: 'fierce',
    ctaLabel: 'Begin Descent',
  },
  briefing_void_inversion: {
    id: 'briefing_void_inversion',
    dispatchCode: 'DISPATCH 07',
    altitudeStamp: 'DEPTH: M-10',
    sectorStamp: 'ANTIPODAL BREACH',
    title: 'The Void Inversion',
    body: "Past Charybdis's tenth fathom, the abyssal current flipped upside down. That wasn't cold starlight below the trench. It's golden morning pouring upward from an inverted sky, and Uncle Buster's compass is finally pointing straight up.",
    imageUrl: MAW_VOID_INVERSION_BANNER_URL,
    fallbackGradient: 'linear-gradient(135deg, #0b2229 0%, #6e4e18 52%, #130f0a 100%)',
    accentHex: '#FDE047',
    mood: 'proud',
    ctaLabel: 'Chart the Spire',
  },
  briefing_eternal_light: {
    id: 'briefing_eternal_light',
    dispatchCode: 'DISPATCH 08',
    altitudeStamp: 'ALT: +ZENITH',
    sectorStamp: 'RADIANT SPIRE',
    title: 'The Eternal Light',
    body: "Stained-glass nave, brass choir bells, and sunlight rising from beneath the world. Uncle Buster flew all the way to the Zenith and left a signal humming at the top. Time to climb and answer it.",
    imageUrl: BIOME_BACKGROUND_URLS.eternal_light,
    fallbackGradient: 'linear-gradient(135deg, #2e200b 0%, #7a5418 52%, #181108 100%)',
    accentHex: '#F5C563',
    mood: 'proud',
    ctaLabel: 'Launch Sortie',
  },
};

export const ALL_AIR_MAIL_BRIEFING_IDS: readonly AirMailBriefingId[] = [
  'briefing_act1',
  'briefing_act2',
  'briefing_act3',
  'briefing_act4',
  'briefing_endless_dark',
  'briefing_final_maw',
  'briefing_void_inversion',
  'briefing_eternal_light',
];

/**
 * Resolves the once-per-realm Air-Mail Briefing card for a sortie launch, if unseen and enabled.
 */
export function resolveAirMailBriefingForStageLaunch(params: {
  stage: StageConfig;
  seenChatterIds: ReadonlyArray<string>;
  briefingsEnabled: boolean;
  isSandboxRun?: boolean;
  isBountyRun?: boolean;
}): AirMailBriefingSpec | null {
  const {
    stage,
    seenChatterIds,
    briefingsEnabled,
    isSandboxRun = false,
    isBountyRun = false,
  } = params;

  if (!briefingsEnabled || isSandboxRun || isBountyRun) return null;

  let targetId: AirMailBriefingId | null = null;
  if (stage.isEternalLight) {
    targetId = 'briefing_eternal_light';
  } else if (stage.isFinalMaw) {
    targetId = 'briefing_final_maw';
  } else if (stage.isEndlessDark) {
    targetId = 'briefing_endless_dark';
  } else if (stage.actNumber === 1) {
    targetId = 'briefing_act1';
  } else if (stage.actNumber === 2) {
    targetId = 'briefing_act2';
  } else if (stage.actNumber === 3) {
    targetId = 'briefing_act3';
  } else if (stage.actNumber === 4) {
    targetId = 'briefing_act4';
  }

  if (!targetId || seenChatterIds.includes(targetId)) {
    return null;
  }
  return AIR_MAIL_BRIEFINGS[targetId];
}

/**
 * Resolves the Final Maw first-descent Air-Mail Briefing card if unseen and enabled.
 */
export function resolveFinalMawBriefing(
  seenChatterIds: ReadonlyArray<string>,
  briefingsEnabled: boolean
): AirMailBriefingSpec | null {
  if (!briefingsEnabled || seenChatterIds.includes('briefing_final_maw')) {
    return null;
  }
  return AIR_MAIL_BRIEFINGS.briefing_final_maw;
}

/**
 * Resolves the M-10 Void Inversion Air-Mail Briefing card when first charting The Eternal Light.
 */
export function resolveVoidInversionBriefing(
  seenChatterIds: ReadonlyArray<string>,
  briefingsEnabled: boolean
): AirMailBriefingSpec | null {
  if (!briefingsEnabled || seenChatterIds.includes('briefing_void_inversion')) {
    return null;
  }
  return AIR_MAIL_BRIEFINGS.briefing_void_inversion;
}
