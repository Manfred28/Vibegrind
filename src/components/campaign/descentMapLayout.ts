export const DESCENT_MAP_IMAGE_URL = new URL(
  '../../assets/images/campaign_descent_map_1796202339952.jpg',
  import.meta.url
).href;

export interface Point {
  x: number; // 0..100 percentage of map width (matches SVG 0..1000 via *10)
  y: number; // 0..100 percentage of map height (matches SVG 0..750 via *7.5)
}

export interface StratumLayout {
  tierIndex: number; // 0..3 (top to bottom)
  roman: string;
  shortBiome: string;
  elevationLabel: string;
  anchor: Point;
  stages: [Point, Point, Point, Point];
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
 * Calibrated directly to the 4 painted strata of campaign_descent_map_1796202339952.jpg (4:3):
 *   Row 0 (~8%-23% Y): Twilight Airspace (sunset clouds & brass airship mooring cliffs)
 *   Row 1 (~28%-48% Y): Cinder Caverns (violet crystal vaults & twin stone bridges)
 *   Row 2 (~54%-71% Y): The Molten Core (basalt ledges & glowing magma channels)
 *   Row 3 (~76%-93% Y): The Ashen Sanctum (ruined gothic cathedral arches & spires)
 *
 * Act 4 stage Y positions leave comfortable vertical clearance for the inline Start button
 * rendered directly below the selected stage node.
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
    anchor: { x: 12.5, y: 15.5 },
    stages: [
      { x: 34.5, y: 13.0 },
      { x: 52.5, y: 18.0 },
      { x: 70.5, y: 12.6 },
      { x: 87.5, y: 17.6 },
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
    anchor: { x: 13.8, y: 38.5 },
    stages: [
      { x: 34.5, y: 36.2 },
      { x: 52.5, y: 41.0 },
      { x: 70.5, y: 35.8 },
      { x: 87.5, y: 40.6 },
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
    anchor: { x: 12.5, y: 61.5 },
    stages: [
      { x: 34.5, y: 59.2 },
      { x: 52.5, y: 63.8 },
      { x: 70.5, y: 58.8 },
      { x: 87.5, y: 63.6 },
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
    anchor: { x: 13.8, y: 82.0 },
    stages: [
      { x: 34.5, y: 79.8 },
      { x: 52.5, y: 83.8 },
      { x: 70.5, y: 79.4 },
      { x: 87.5, y: 83.6 },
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

export const ENDLESS_DARK_MAP_IMAGE_URL = new URL(
  '../../assets/images/bg_endless_dark_1796389377547.jpg',
  import.meta.url
).href;

export interface EndlessDarkStratumVisual {
  stratum: 1 | 2 | 3 | 4 | 5;
  roman: 'I' | 'II' | 'III' | 'IV' | 'V';
  imageUrl: string;
  /** Vertical scaling % to cleanly crop into the illustrated abyssal cross-section region. */
  imageHeightPct: number;
  /** Bottom offset % for positioning the cropped abyssal stratum canvas. */
  imageBottomPct: number;
  /** Left spine anchor X % (alternates subtly like Acts 1–4 for organic cartography). */
  anchorX: number;
  /** Ambient abyssal wash gradient layered delicately over the illustrated rock/void art. */
  abyssWash: string;
  /** Seam blend color at top/bottom edges so strata stitch seamlessly into one scroll. */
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
    imageUrl: new URL(
      '../../assets/images/dark_stratum_1_outer_rim_1796496895281.jpg',
      import.meta.url
    ).href,
    imageHeightPct: 106,
    imageBottomPct: -3,
    anchorX: 11.2,
    abyssWash:
      'radial-gradient(ellipse at 52% 45%, rgba(99, 102, 241, 0.10) 0%, rgba(7, 10, 22, 0.36) 72%, rgba(6, 8, 17, 0.62) 100%)',
    seamBgHex: '#070A16',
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
    imageUrl: new URL(
      '../../assets/images/dark_stratum_2_twilight_echoes_1796496896503.jpg',
      import.meta.url
    ).href,
    imageHeightPct: 128,
    imageBottomPct: -3,
    anchorX: 12.2,
    abyssWash:
      'radial-gradient(ellipse at 50% 48%, rgba(168, 85, 247, 0.11) 0%, rgba(8, 9, 22, 0.40) 72%, rgba(6, 7, 16, 0.66) 100%)',
    seamBgHex: '#070815',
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
    imageUrl: new URL(
      '../../assets/images/dark_stratum_3_smoldering_abyss_1796496898518.jpg',
      import.meta.url
    ).href,
    imageHeightPct: 245,
    imageBottomPct: -5,
    anchorX: 11.2,
    abyssWash:
      'radial-gradient(ellipse at 50% 52%, rgba(20, 184, 166, 0.10) 0%, rgba(6, 12, 19, 0.42) 72%, rgba(5, 8, 15, 0.68) 100%)',
    seamBgHex: '#050912',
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
    imageUrl: new URL(
      '../../assets/images/dark_stratum_4_sanctum_ruin_1796496899736.jpg',
      import.meta.url
    ).href,
    imageHeightPct: 215,
    imageBottomPct: -5,
    anchorX: 12.2,
    abyssWash:
      'radial-gradient(ellipse at 50% 50%, rgba(217, 70, 239, 0.09) 0%, rgba(10, 7, 18, 0.44) 72%, rgba(5, 5, 13, 0.72) 100%)',
    seamBgHex: '#060612',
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
    imageUrl: new URL(
      '../../assets/images/dark_stratum_5_event_horizon_1796496899340.jpg',
      import.meta.url
    ).href,
    imageHeightPct: 148,
    imageBottomPct: 0,
    anchorX: 11.2,
    abyssWash:
      'radial-gradient(ellipse at 50% 48%, rgba(212, 160, 72, 0.10) 0%, rgba(7, 6, 16, 0.44) 70%, rgba(4, 4, 11, 0.78) 100%)',
    seamBgHex: '#04040C',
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
    anchor: { x: v.anchorX, y: 20 },
    stages: [
      { x: 26.0, y: 20 },
      { x: 41.5, y: 20 },
      { x: 57.0, y: 20 },
      { x: 72.5, y: 20 },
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
 * Unfurls The Endless Dark in crisp 5-stage bands (5, 10, 15, ... 50)
 * as the pilot clears deeper nodes so the map grows downwards naturally.
 */
export function getVisibleDarkStageCount(highestUnlockedDarkStage: number): number {
  if (highestUnlockedDarkStage <= 0) return 0;
  return Math.min(50, Math.ceil(highestUnlockedDarkStage / 5) * 5);
}
