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
      { x: 52.5, y: 18.2 },
      { x: 70.5, y: 12.6 },
      { x: 87.5, y: 17.8 },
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
      { x: 52.5, y: 41.2 },
      { x: 70.5, y: 35.8 },
      { x: 87.5, y: 40.8 },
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
    anchor: { x: 12.5, y: 62.0 },
    stages: [
      { x: 34.5, y: 59.8 },
      { x: 52.5, y: 64.6 },
      { x: 70.5, y: 59.4 },
      { x: 87.5, y: 64.4 },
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
    anchor: { x: 13.8, y: 84.0 },
    stages: [
      { x: 34.5, y: 81.8 },
      { x: 52.5, y: 86.6 },
      { x: 70.5, y: 81.4 },
      { x: 87.5, y: 86.4 },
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

export function toSvgY(pctY: number): number {
  return pctY * 7.5;
}

export function buildCurvedSegment(
  a: Point,
  b: Point,
  curveOffsetY = 0
): string {
  const x1 = toSvgX(a.x);
  const y1 = toSvgY(a.y);
  const x2 = toSvgX(b.x);
  const y2 = toSvgY(b.y);
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2 + curveOffsetY;
  return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
}
