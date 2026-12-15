import bgAct1TwilightUrl from '../../assets/images/bg_act1_twilight_1797346950941.jpg';
import bgAct2CavernsUrl from '../../assets/images/bg_act2_caverns_1797346953255.jpg';
import bgAct3MoltenUrl from '../../assets/images/bg_act3_molten_1797346955668.jpg';
import bgAct4SanctumUrl from '../../assets/images/bg_act4_sanctum_1797346956065.jpg';
import campaignDescentMapUrl from '../../assets/images/campaign_descent_map_1796202339952.jpg';
import spaceDeepMawMapUrl from '../../assets/images/map_abyss_deep_angler_maw_1796732663965.jpg';
import spaceOuterRimMapUrl from '../../assets/images/arena_space_stratum1_outer_rim_1796911243631.jpg';
import spaceTwilightEchoesMapUrl from '../../assets/images/map_space_stratum2_echoes_1796747668674.jpg';
import spaceSmolderingAbyssMapUrl from '../../assets/images/map_space_stratum3_smoldering_1796747671725.jpg';
import spaceSanctumRuinMapUrl from '../../assets/images/map_space_stratum4_sanctum_1796747674224.jpg';
import spaceVoidOpenMapUrl from '../../assets/images/map_space_void_open_1796733337098.jpg';

export const DESCENT_MAP_IMAGE_URL = campaignDescentMapUrl;

export interface Point {
  x: number; // 0..100 percentage of map width (matches SVG 0..1000 via *10)
  y: number; // 0..100 percentage of map height (matches SVG 0..750 via *7.5)
}

export interface StratumLayout {
  tierIndex: number; // 0..3 (top to bottom)
  roman: string;
  shortBiome: string;
  elevationLabel: string;
  fullScreenImageUrl: string;
  sectionTintHex: string;
  anchor: Point;
  stages: [Point, Point, Point, Point];
  fullScreenStages: [Point, Point, Point, Point];
  strokeHex: string;
  strokeSoftHex: string;
  ringClass: string;
  activeBorderClass: string;
  activeBgClass: string;
  textAccentClass: string;
  medallionActiveClass: string;
  ctaButtonClass: string;
}

/**
 * Calibrated directly to the 4 painted strata of campaign_descent_map_1796202339952.jpg (4:3)
 * and paired with dedicated full-bleed painted Act backdrops for full-screen section navigation.
 */
export const STRATA_LAYOUTS: [
  StratumLayout,
  StratumLayout,
  StratumLayout,
  StratumLayout,
] = [
  {
    tierIndex: 0,
    roman: 'I',
    shortBiome: 'Twilight Airspace',
    elevationLabel: '+1,400m',
    fullScreenImageUrl: bgAct1TwilightUrl,
    sectionTintHex: '#0C1220',
    anchor: { x: 12.5, y: 15.5 },
    stages: [
      { x: 34.5, y: 13.0 },
      { x: 52.0, y: 18.0 },
      { x: 69.5, y: 12.6 },
      { x: 86.6, y: 17.6 },
    ],
    fullScreenStages: [
      { x: 15, y: 60 },
      { x: 38, y: 37 },
      { x: 62, y: 58 },
      { x: 84, y: 38 },
    ],
    strokeHex: '#F5B041',
    strokeSoftHex: 'rgba(245, 176, 65, 0.34)',
    ringClass: 'ring-[#F5B041]/55',
    activeBorderClass: 'border-[#F5B041]',
    activeBgClass: 'bg-[#1D170E]/95',
    textAccentClass: 'text-[#F5B041]',
    medallionActiveClass: 'bg-[#D4A048] text-[#0B101B] border-[#FBE3A5]',
    ctaButtonClass: 'bg-[#D4A048] hover:bg-[#E2B25C] text-[#0B111E]',
  },
  {
    tierIndex: 1,
    roman: 'II',
    shortBiome: 'Cinder Caverns',
    elevationLabel: '-420m',
    fullScreenImageUrl: bgAct2CavernsUrl,
    sectionTintHex: '#100B1B',
    anchor: { x: 13.8, y: 38.5 },
    stages: [
      { x: 34.5, y: 36.2 },
      { x: 52.0, y: 41.0 },
      { x: 69.5, y: 35.8 },
      { x: 86.6, y: 40.6 },
    ],
    fullScreenStages: [
      { x: 15, y: 39 },
      { x: 38, y: 60 },
      { x: 62, y: 40 },
      { x: 84, y: 57 },
    ],
    strokeHex: '#C084FC',
    strokeSoftHex: 'rgba(192, 132, 252, 0.34)',
    ringClass: 'ring-purple-400/55',
    activeBorderClass: 'border-purple-400',
    activeBgClass: 'bg-[#191124]/95',
    textAccentClass: 'text-purple-300',
    medallionActiveClass: 'bg-purple-400 text-[#0B101B] border-purple-200',
    ctaButtonClass: 'bg-purple-400 hover:bg-purple-300 text-[#0B111E]',
  },
  {
    tierIndex: 2,
    roman: 'III',
    shortBiome: 'The Molten Core',
    elevationLabel: '-1,650m',
    fullScreenImageUrl: bgAct3MoltenUrl,
    sectionTintHex: '#160B09',
    anchor: { x: 12.5, y: 61.5 },
    stages: [
      { x: 34.5, y: 59.2 },
      { x: 52.0, y: 63.8 },
      { x: 69.5, y: 58.8 },
      { x: 86.6, y: 63.6 },
    ],
    fullScreenStages: [
      { x: 15, y: 58 },
      { x: 38, y: 36 },
      { x: 62, y: 59 },
      { x: 84, y: 40 },
    ],
    strokeHex: '#FB923C',
    strokeSoftHex: 'rgba(251, 146, 60, 0.34)',
    ringClass: 'ring-orange-400/55',
    activeBorderClass: 'border-orange-400',
    activeBgClass: 'bg-[#21130C]/95',
    textAccentClass: 'text-orange-300',
    medallionActiveClass: 'bg-orange-400 text-[#0B101B] border-orange-200',
    ctaButtonClass: 'bg-orange-400 hover:bg-orange-300 text-[#0B111E]',
  },
  {
    tierIndex: 3,
    roman: 'IV',
    shortBiome: 'Ashen Sanctum',
    elevationLabel: '-3,100m',
    fullScreenImageUrl: bgAct4SanctumUrl,
    sectionTintHex: '#16090B',
    anchor: { x: 13.8, y: 82.0 },
    stages: [
      { x: 34.5, y: 79.8 },
      { x: 52.0, y: 83.8 },
      { x: 69.5, y: 79.4 },
      { x: 86.6, y: 83.6 },
    ],
    fullScreenStages: [
      { x: 15, y: 41 },
      { x: 38, y: 59 },
      { x: 62, y: 38 },
      { x: 84, y: 54 },
    ],
    strokeHex: '#FB7185',
    strokeSoftHex: 'rgba(251, 113, 133, 0.34)',
    ringClass: 'ring-rose-400/55',
    activeBorderClass: 'border-rose-400',
    activeBgClass: 'bg-[#220F15]/95',
    textAccentClass: 'text-rose-300',
    medallionActiveClass: 'bg-rose-400 text-[#0B101B] border-rose-200',
    ctaButtonClass: 'bg-rose-400 hover:bg-rose-300 text-[#0B111E]',
  },
];

export function toSvgX(pctX: number): number {
  return pctX * 10;
}

export function toSvgY(pctY: number, svgHeight = 750): number {
  return (pctY / 100) * svgHeight;
}

export function buildCurvedSegment(
  a: Point,
  b: Point,
  curveOffsetY = 0,
  svgHeight = 750
): string {
  const x1 = toSvgX(a.x);
  const y1 = toSvgY(a.y, svgHeight);
  const x2 = toSvgX(b.x);
  const y2 = toSvgY(b.y, svgHeight);
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2 + curveOffsetY;
  return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
}

const SPACE_VOID_OPEN_MAP_URL = spaceVoidOpenMapUrl;
const SPACE_TWILIGHT_ECHOES_MAP_URL = spaceTwilightEchoesMapUrl;
const SPACE_SMOLDERING_ABYSS_MAP_URL = spaceSmolderingAbyssMapUrl;
const SPACE_SANCTUM_RUIN_MAP_URL = spaceSanctumRuinMapUrl;
const SPACE_DEEP_MAW_MAP_URL = spaceDeepMawMapUrl;

export const ENDLESS_DARK_MAP_IMAGE_URL = SPACE_VOID_OPEN_MAP_URL;

/**
 * Every 5 stages (one unfolded row on the Descent Map) advances the Endless Dark's
 * gradual deep-space reveal across 10 seamless bands (Band 1: D1–5 -> Band 10: D46–50).
 *
 * The Abyssal Angler-Catfish Leviathan stays completely hidden in Strata I–II,
 * hints only via an uncanny dangling star-lantern lure in Stratum III and watching
 * feline slit-eyes behind ruined gothic spires in Stratum IV, and finally reveals
 * its full Event Horizon jaws only upon reaching Stratum V (Depths 41–50).
 */
export interface EndlessDarkBandVisual {
  band: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  imageUrl: string;
  imagePosition: string;
  imageScale: number;
  imageOpacity: number;
  imageFilter: string;
  topSeamHex: string;
  bottomSeamHex: string;
  bandWash: string;
  strokeHex: string;
  lureCoreHex: string;
  lureHaloHex: string;
}

export const DARK_BAND_VISUALS: ReadonlyArray<EndlessDarkBandVisual> = [
  // Band 1 (D1–5 · Stratum I Row 1): Pure open outer space & antique-brass astrolabes
  {
    band: 1,
    imageUrl: spaceOuterRimMapUrl,
    imagePosition: '50% 42%',
    imageScale: 1.04,
    imageOpacity: 0.84,
    imageFilter: 'brightness(0.95) contrast(1.04)',
    topSeamHex: '#0A0912',
    bottomSeamHex: '#070B18',
    bandWash:
      'radial-gradient(ellipse at 52% 48%, rgba(129, 140, 248, 0.08) 0%, rgba(7, 11, 24, 0.24) 70%, rgba(5, 7, 16, 0.54) 100%)',
    strokeHex: '#9EB2E2',
    lureCoreHex: '#E0E7FF',
    lureHaloHex: '#818CF8',
  },
  // Band 2 (D6–10 · Stratum I Row 2): Deeper starfield & distant lone star-glint (zero creature)
  {
    band: 2,
    imageUrl: SPACE_VOID_OPEN_MAP_URL,
    imagePosition: '50% 78%',
    imageScale: 1.08,
    imageOpacity: 0.80,
    imageFilter: 'brightness(0.84) contrast(1.06)',
    topSeamHex: '#070B18',
    bottomSeamHex: '#070817',
    bandWash:
      'radial-gradient(ellipse at 50% 60%, rgba(148, 163, 248, 0.09) 0%, rgba(6, 9, 20, 0.36) 68%, rgba(4, 5, 14, 0.66) 100%)',
    strokeHex: '#A5B4FC',
    lureCoreHex: '#EDE9FE',
    lureHaloHex: '#8B5CF6',
  },
  // Band 3 (D11–15 · Stratum II Row 1): Twilight Echoes — drifting airship ribs & brass astrolabes
  {
    band: 3,
    imageUrl: SPACE_TWILIGHT_ECHOES_MAP_URL,
    imagePosition: '50% 24%',
    imageScale: 1.11, // trims outer paper edge cleanly at all aspect ratios
    imageOpacity: 0.74,
    imageFilter: 'brightness(0.82) contrast(1.08)',
    topSeamHex: '#070817',
    bottomSeamHex: '#050613',
    bandWash:
      'radial-gradient(ellipse at 50% 50%, rgba(168, 85, 247, 0.09) 0%, rgba(6, 7, 18, 0.38) 68%, rgba(3, 4, 12, 0.72) 100%)',
    strokeHex: '#B6A2F2',
    lureCoreHex: '#EDE9FE',
    lureHaloHex: '#A78BFA',
  },
  // Band 4 (D16–20 · Stratum II Row 2): Deeper derelict biplanes & uncanny star-beaded comet threads
  {
    band: 4,
    imageUrl: SPACE_TWILIGHT_ECHOES_MAP_URL,
    imagePosition: '50% 78%',
    imageScale: 1.13,
    imageOpacity: 0.76,
    imageFilter: 'brightness(0.76) contrast(1.10)',
    topSeamHex: '#050613',
    bottomSeamHex: '#04090E',
    bandWash:
      'radial-gradient(ellipse at 52% 54%, rgba(168, 85, 247, 0.10) 0%, rgba(4, 6, 16, 0.44) 66%, rgba(2, 4, 10, 0.78) 100%)',
    strokeHex: '#C4B5FD',
    lureCoreHex: '#F3E8FF',
    lureHaloHex: '#C084FC',
  },
  // Band 5 (D21–25 · Stratum III Row 1): Smoldering Abyss — floating basalt shards, volcanic embers & cracked forge-rings
  {
    band: 5,
    imageUrl: SPACE_SMOLDERING_ABYSS_MAP_URL,
    imagePosition: '50% 18%',
    imageScale: 1.06,
    imageOpacity: 0.72,
    imageFilter: 'brightness(0.84) contrast(1.06)',
    topSeamHex: '#04090E',
    bottomSeamHex: '#03080C',
    bandWash:
      'radial-gradient(ellipse at 50% 50%, rgba(45, 212, 191, 0.07) 0%, rgba(3, 8, 13, 0.34) 68%, rgba(2, 4, 9, 0.72) 100%)',
    strokeHex: '#7ED2CE',
    lureCoreHex: '#CCFBF1',
    lureHaloHex: '#2DD4BF',
  },
  // Band 6 (D26–30 · Stratum III Row 2): First uncanny omen — lone pale ghost-teal lantern lure dangling in the dark
  {
    band: 6,
    imageUrl: SPACE_SMOLDERING_ABYSS_MAP_URL,
    imagePosition: '50% 78%',
    imageScale: 1.08,
    imageOpacity: 0.78,
    imageFilter: 'brightness(0.84) contrast(1.08)',
    topSeamHex: '#03080C',
    bottomSeamHex: '#05030C',
    bandWash:
      'radial-gradient(ellipse at 50% 54%, rgba(20, 184, 166, 0.08) 0%, rgba(3, 6, 12, 0.36) 66%, rgba(2, 3, 8, 0.76) 100%)',
    strokeHex: '#5EEAD4',
    lureCoreHex: '#CCFBF1',
    lureHaloHex: '#14B8A6',
  },
  // Band 7 (D31–35 · Stratum IV Row 1): Sanctum Ruin — drifting gothic spires & colossal feline slit-eyes opening from shadow
  {
    band: 7,
    imageUrl: SPACE_SANCTUM_RUIN_MAP_URL,
    imagePosition: '50% 24%',
    imageScale: 1.04,
    imageOpacity: 0.70,
    imageFilter: 'brightness(0.82) contrast(1.06)',
    topSeamHex: '#05030C',
    bottomSeamHex: '#030209',
    bandWash:
      'radial-gradient(ellipse at 50% 50%, rgba(192, 132, 252, 0.08) 0%, rgba(6, 4, 13, 0.36) 66%, rgba(2, 2, 7, 0.78) 100%)',
    strokeHex: '#CC96EA',
    lureCoreHex: '#FAE8FF',
    lureHaloHex: '#C084FC',
  },
  // Band 8 (D36–40 · Stratum IV Row 2): Spiraling gothic ruins, sweeping whiskers & pitch-black gravitational vortex (still no jaw)
  {
    band: 8,
    imageUrl: SPACE_SANCTUM_RUIN_MAP_URL,
    imagePosition: '50% 78%',
    imageScale: 1.06,
    imageOpacity: 0.76,
    imageFilter: 'brightness(0.80) contrast(1.08)',
    topSeamHex: '#030209',
    bottomSeamHex: '#020206',
    bandWash:
      'radial-gradient(ellipse at 50% 52%, rgba(217, 70, 239, 0.08) 0%, rgba(5, 3, 11, 0.40) 64%, rgba(1, 1, 5, 0.80) 100%)',
    strokeHex: '#E879F9',
    lureCoreHex: '#FAE8FF',
    lureHaloHex: '#D946EF',
  },
  // Band 9 (D41–45 · Stratum V Row 1): FULL REVEAL — Event Horizon upper angler-catfish brow, golden esca lure & upper fangs
  {
    band: 9,
    imageUrl: SPACE_DEEP_MAW_MAP_URL,
    imagePosition: '50% 24%',
    imageScale: 1.06,
    imageOpacity: 0.78,
    imageFilter: 'brightness(0.84) contrast(1.06)',
    topSeamHex: '#020206',
    bottomSeamHex: '#010104',
    bandWash:
      'radial-gradient(ellipse at 50% 52%, rgba(212, 160, 72, 0.08) 0%, rgba(4, 4, 9, 0.46) 66%, rgba(1, 1, 4, 0.86) 100%)',
    strokeHex: '#DFB96E',
    lureCoreHex: '#FEF3C7',
    lureHaloHex: '#D4A048',
  },
  // Band 10 (D46–50 · Stratum V Row 2): Full Event Horizon Angler-Catfish Maw & pitch-black abyssal throat crown
  {
    band: 10,
    imageUrl: SPACE_DEEP_MAW_MAP_URL,
    imagePosition: '50% 72%',
    imageScale: 1.08,
    imageOpacity: 0.82,
    imageFilter: 'brightness(0.80) contrast(1.08)',
    topSeamHex: '#010104',
    bottomSeamHex: '#010103',
    bandWash:
      'radial-gradient(ellipse at 50% 54%, rgba(245, 176, 65, 0.09) 0%, rgba(3, 3, 7, 0.50) 64%, rgba(1, 1, 3, 0.90) 100%)',
    strokeHex: '#F5B041',
    lureCoreHex: '#FEF9C3',
    lureHaloHex: '#EAB308',
  },
];

export function getDarkBandVisual(band: number): EndlessDarkBandVisual {
  const idx = Math.max(0, Math.min(9, Math.floor(band) - 1));
  return DARK_BAND_VISUALS[idx];
}

export interface EndlessDarkStratumVisual {
  stratum: 1 | 2 | 3 | 4 | 5;
  roman: 'I' | 'II' | 'III' | 'IV' | 'V';
  imageUrl: string;
  /** Left spine anchor X % (alternates subtly like Acts 1–4 for organic cartography). */
  anchorX: number;
  /** Top and bottom seam blend hexes so adjacent strata stitch seamlessly into one continuous scroll. */
  topSeamHex: string;
  seamBgHex: string;
  strokeHex: string;
  strokeSoftHex: string;
  arrowId: string;
  ringClass: string;
  activeBorderClass: string;
  activeBgClass: string;
  textAccentClass: string;
  medallionActiveClass: string;
  ctaButtonClass: string;
  /** Row 1 (stages 1–5 of stratum) and Row 2 (stages 6–10 of stratum) X coordinates (0..100). */
  rowX: [number, number, number, number, number];
  /** Subtle vertical stagger offsets (in % of panel height) so waypoints follow terrain organically. */
  row1YOffset: [number, number, number, number, number];
  row2YOffset: [number, number, number, number, number];
}

export const DARK_STRATA_VISUALS: ReadonlyArray<EndlessDarkStratumVisual> = [
  {
    stratum: 1,
    roman: 'I',
    imageUrl: SPACE_VOID_OPEN_MAP_URL,
    anchorX: 11.2,
    topSeamHex: '#0A0912',
    seamBgHex: '#070817',
    strokeHex: '#A5B4FC',
    strokeSoftHex: 'rgba(165, 180, 252, 0.34)',
    arrowId: 'descent-arrow-dark-1',
    ringClass: 'ring-indigo-400/55',
    activeBorderClass: 'border-indigo-400',
    activeBgClass: 'bg-[#12152A]/96',
    textAccentClass: 'text-indigo-300',
    medallionActiveClass: 'bg-indigo-400 text-[#090D18] border-indigo-200',
    ctaButtonClass: 'bg-indigo-400 hover:bg-indigo-300 text-[#090D18]',
    rowX: [26.0, 41.5, 57.0, 72.5, 88.0],
    row1YOffset: [-3.5, 2.5, -2.5, 3.0, -2.0],
    row2YOffset: [-2.0, 3.0, -2.5, 2.5, -1.5],
  },
  {
    stratum: 2,
    roman: 'II',
    imageUrl: SPACE_TWILIGHT_ECHOES_MAP_URL,
    anchorX: 12.2,
    topSeamHex: '#070817',
    seamBgHex: '#04090E',
    strokeHex: '#C084FC',
    strokeSoftHex: 'rgba(192, 132, 252, 0.34)',
    arrowId: 'descent-arrow-dark-2',
    ringClass: 'ring-purple-400/55',
    activeBorderClass: 'border-purple-400',
    activeBgClass: 'bg-[#171029]/96',
    textAccentClass: 'text-purple-300',
    medallionActiveClass: 'bg-purple-400 text-[#090D18] border-purple-200',
    ctaButtonClass: 'bg-purple-400 hover:bg-purple-300 text-[#090D18]',
    rowX: [26.0, 41.5, 57.0, 72.5, 88.0],
    row1YOffset: [2.5, -3.0, 2.5, -2.5, 2.0],
    row2YOffset: [2.5, -2.5, 3.0, -2.0, 1.5],
  },
  {
    stratum: 3,
    roman: 'III',
    imageUrl: SPACE_SMOLDERING_ABYSS_MAP_URL,
    anchorX: 11.2,
    topSeamHex: '#04090E',
    seamBgHex: '#05030C',
    strokeHex: '#5EEAD4',
    strokeSoftHex: 'rgba(94, 234, 212, 0.34)',
    arrowId: 'descent-arrow-dark-3',
    ringClass: 'ring-teal-300/55',
    activeBorderClass: 'border-teal-300',
    activeBgClass: 'bg-[#0C1C22]/96',
    textAccentClass: 'text-teal-300',
    medallionActiveClass: 'bg-teal-300 text-[#071117] border-teal-100',
    ctaButtonClass: 'bg-teal-300 hover:bg-teal-200 text-[#071117]',
    rowX: [26.0, 41.5, 57.0, 72.5, 88.0],
    row1YOffset: [-3.0, 2.5, -2.0, 3.0, -2.5],
    row2YOffset: [-2.5, 2.5, -2.0, 3.0, -1.5],
  },
  {
    stratum: 4,
    roman: 'IV',
    imageUrl: SPACE_SANCTUM_RUIN_MAP_URL,
    anchorX: 12.2,
    topSeamHex: '#05030C',
    seamBgHex: '#020206',
    strokeHex: '#E879F9',
    strokeSoftHex: 'rgba(232, 121, 249, 0.34)',
    arrowId: 'descent-arrow-dark-4',
    ringClass: 'ring-fuchsia-400/55',
    activeBorderClass: 'border-fuchsia-400',
    activeBgClass: 'bg-[#1D0E24]/96',
    textAccentClass: 'text-fuchsia-300',
    medallionActiveClass: 'bg-fuchsia-400 text-[#0A0714] border-fuchsia-200',
    ctaButtonClass: 'bg-fuchsia-400 hover:bg-fuchsia-300 text-[#0A0714]',
    rowX: [26.0, 41.5, 57.0, 72.5, 88.0],
    row1YOffset: [2.5, -2.5, 3.0, -2.0, 2.0],
    row2YOffset: [2.0, -3.0, 2.5, -2.0, 1.5],
  },
  {
    stratum: 5,
    roman: 'V',
    imageUrl: SPACE_DEEP_MAW_MAP_URL,
    anchorX: 11.2,
    topSeamHex: '#020206',
    seamBgHex: '#010103',
    strokeHex: '#F5B041',
    strokeSoftHex: 'rgba(245, 176, 65, 0.36)',
    arrowId: 'descent-arrow-dark-5',
    ringClass: 'ring-[#F5B041]/60',
    activeBorderClass: 'border-[#F5B041]',
    activeBgClass: 'bg-[#1A130D]/96',
    textAccentClass: 'text-[#F5B041]',
    medallionActiveClass: 'bg-[#D4A048] text-[#090B14] border-[#FDE68A]',
    ctaButtonClass: 'bg-[#D4A048] hover:bg-[#E2B25C] text-[#090B14]',
    rowX: [26.0, 41.5, 57.0, 72.5, 88.0],
    row1YOffset: [-2.5, 3.0, -2.5, 2.5, -2.0],
    row2YOffset: [-2.0, 2.5, -2.5, 2.5, -1.5],
  },
];

export function getDarkStratumVisual(stratum: number): EndlessDarkStratumVisual {
  const idx = Math.max(0, Math.min(4, Math.floor(stratum) - 1));
  return DARK_STRATA_VISUALS[idx];
}

export function buildEndlessDarkLayoutForStratum(stratum: number): StratumLayout {
  const v = getDarkStratumVisual(stratum);
  return {
    tierIndex: 3 + v.stratum,
    roman: v.roman,
    shortBiome: 'The Endless Dark',
    elevationLabel: '-4,500m+',
    fullScreenImageUrl: v.imageUrl,
    sectionTintHex: v.seamBgHex,
    anchor: { x: v.anchorX, y: 20 },
    stages: [
      { x: 26.0, y: 20 },
      { x: 41.5, y: 20 },
      { x: 57.0, y: 20 },
      { x: 72.5, y: 20 },
    ],
    fullScreenStages: [
      { x: 18, y: 48 },
      { x: 40, y: 48 },
      { x: 62, y: 48 },
      { x: 83, y: 48 },
    ],
    strokeHex: v.strokeHex,
    strokeSoftHex: v.strokeSoftHex,
    ringClass: v.ringClass,
    activeBorderClass: v.activeBorderClass,
    activeBgClass: v.activeBgClass,
    textAccentClass: v.textAccentClass,
    medallionActiveClass: v.medallionActiveClass,
    ctaButtonClass: v.ctaButtonClass,
  };
}

export const ENDLESS_DARK_LAYOUT: StratumLayout = buildEndlessDarkLayoutForStratum(1);

/**
 * Shows only currently available (unlocked) Endless Dark depths (1..50)
 * so the furthest node on the chart is always the latest frontier stage.
 */
export function getVisibleDarkStageCount(highestUnlockedDarkStage: number): number {
  if (highestUnlockedDarkStage <= 0) return 0;
  return Math.min(50, Math.floor(highestUnlockedDarkStage));
}
