import type { CrestId } from '../game/factions';

interface FactionCrestProps {
  crestId: CrestId;
  className?: string;
  /** Accessible label; omit when the crest sits next to a visible name. */
  title?: string;
}

interface CrestPalette {
  field: string;
  fieldDeep: string;
  ring: string;
  ink: string;
  metal: string;
}

const PALETTES: Record<CrestId, CrestPalette> = {
  post: { field: '#5A1D17', fieldDeep: '#2A0E0C', ring: '#E8735A', ink: '#2A0E0C', metal: '#F2C46B' },
  underwriters: { field: '#0F2E44', fieldDeep: '#071722', ring: '#7DD3FC', ink: '#071722', metal: '#E0F2FE' },
  treasury: { field: '#2B1F4A', fieldDeep: '#140E26', ring: '#C4B5FD', ink: '#140E26', metal: '#F5E6A8' },
  baron: { field: '#4A3207', fieldDeep: '#221603', ring: '#FBBF24', ink: '#221603', metal: '#FDE68A' },
  rook: { field: '#111511', fieldDeep: '#050705', ring: '#A3E635', ink: '#050705', metal: '#E5E7EB' },
};

/** Postal horn with swept wings: the Winghound Post. */
function PostEmblem({ p }: { p: CrestPalette }) {
  return (
    <g>
      <path d="M8 30C12 24 18 22 24 24" stroke={p.metal} strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <path d="M8 34C13 29 18 27.5 24 28" stroke={p.metal} strokeWidth="1.3" strokeLinecap="round" fill="none" opacity="0.8" />
      <path d="M56 30C52 24 46 22 40 24" stroke={p.metal} strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <path d="M56 34C51 29 46 27.5 40 28" stroke={p.metal} strokeWidth="1.3" strokeLinecap="round" fill="none" opacity="0.8" />
      <circle cx="32" cy="32" r="8.5" stroke={p.metal} strokeWidth="2.2" fill="none" />
      <circle cx="32" cy="32" r="4" stroke={p.metal} strokeWidth="1.4" fill="none" />
      <path d="M40 32L48 27V37Z" fill={p.metal} stroke={p.ink} strokeWidth="0.8" strokeLinejoin="round" />
      <path d="M23.5 32H19" stroke={p.metal} strokeWidth="2" strokeLinecap="round" />
      <path d="M26 44H38" stroke={p.ring} strokeWidth="1.2" strokeLinecap="round" />
      <path d="M29 47H35" stroke={p.ring} strokeWidth="1.2" strokeLinecap="round" />
    </g>
  );
}

/** Umbrella over a ledger: the Cloudline Underwriters. */
function UnderwritersEmblem({ p }: { p: CrestPalette }) {
  return (
    <g>
      <path
        d="M16 30C16 21 23.5 15 32 15C40.5 15 48 21 48 30C45.5 28 43 28 40 30C37.5 28 34.5 28 32 30C29.5 28 26.5 28 24 30C21 28 18.5 28 16 30Z"
        fill={p.metal}
        stroke={p.ink}
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path d="M32 15V12.5" stroke={p.metal} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M24 30C26 23 28.5 18 32 15C35.5 18 38 23 40 30" stroke={p.ink} strokeWidth="0.8" fill="none" opacity="0.55" />
      <path d="M32 30V40C32 42 30.5 43 29 43" stroke={p.metal} strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <rect x="21" y="44" width="22" height="7" rx="1" fill={p.fieldDeep} stroke={p.ring} strokeWidth="1.2" />
      <path d="M32 44V51M24 47H29M35 47H40M24 49H28M35 49H39" stroke={p.ring} strokeWidth="0.9" strokeLinecap="round" />
    </g>
  );
}

/** Crown above a balance scale: the Sky-Treasury Audit Desk. */
function TreasuryEmblem({ p }: { p: CrestPalette }) {
  return (
    <g>
      <path
        d="M24 21L25.5 13L29 17L32 11.5L35 17L38.5 13L40 21Z"
        fill={p.metal}
        stroke={p.ink}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <path d="M32 22V46" stroke={p.metal} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M19 26H45" stroke={p.metal} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M19 26L14.5 36M19 26L23.5 36M45 26L40.5 36M45 26L49.5 36" stroke={p.metal} strokeWidth="0.9" />
      <path d="M13.5 36H24.5C24 39 22 40.5 19 40.5C16 40.5 14 39 13.5 36Z" fill={p.metal} stroke={p.ink} strokeWidth="0.8" />
      <path d="M39.5 36H50.5C50 39 48 40.5 45 40.5C42 40.5 40 39 39.5 36Z" fill={p.metal} stroke={p.ink} strokeWidth="0.8" />
      <path d="M26 47H38L36 50H28Z" fill={p.metal} stroke={p.ink} strokeWidth="0.8" strokeLinejoin="round" />
    </g>
  );
}

/** Gilded anchor: the Baron's Off-Manifest Office. */
function BaronEmblem({ p }: { p: CrestPalette }) {
  return (
    <g>
      <circle cx="32" cy="16" r="3.6" stroke={p.metal} strokeWidth="1.8" fill="none" />
      <path d="M32 19.6V48" stroke={p.metal} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M24 25H40" stroke={p.metal} strokeWidth="2" strokeLinecap="round" />
      <path d="M17 38C18.5 45 24.5 49 32 49C39.5 49 45.5 45 47 38" stroke={p.metal} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M14 40L17 35.5L20.5 40" fill={p.metal} stroke={p.ink} strokeWidth="0.8" strokeLinejoin="round" />
      <path d="M43.5 40L47 35.5L50 40" fill={p.metal} stroke={p.ink} strokeWidth="0.8" strokeLinejoin="round" />
      <circle cx="32" cy="34" r="2" fill={p.ring} />
    </g>
  );
}

/** Ace of spades with a lurcher's ear: Rook Calloway's Sable Lurcher. */
function RookEmblem({ p }: { p: CrestPalette }) {
  return (
    <g>
      <rect x="20" y="13" width="24" height="36" rx="3" fill={p.metal} stroke={p.ring} strokeWidth="1.4" transform="rotate(-8 32 31)" />
      <g transform="rotate(-8 32 31)">
        <path
          d="M32 21C29 25.5 24.5 28 24.5 32C24.5 35 27 36.5 29.5 35.5C30.5 35 31 34.5 31.3 34L30 40H34L32.7 34C33 34.5 33.5 35 34.5 35.5C37 36.5 39.5 35 39.5 32C39.5 28 35 25.5 32 21Z"
          fill={p.ink}
        />
        <path d="M23 18.5H26M24.5 17V20" stroke={p.ink} strokeWidth="1" strokeLinecap="round" />
        <path d="M41 43.5H38M39.5 42V45" stroke={p.ink} strokeWidth="1" strokeLinecap="round" />
      </g>
      <path d="M44 15L52 9L49.5 19Z" fill={p.ring} stroke={p.ink} strokeWidth="0.8" strokeLinejoin="round" />
    </g>
  );
}

/**
 * SVG insignia crest used as the portrait for faction issuers and Rook until
 * painted portraits exist (BOUNTY_FORGE_WORKSHOP.md §3.1, D3.1). Designed to sit
 * in the same square frame as the painted radio portraits.
 */
export function FactionCrest({ crestId, className = 'w-full h-full', title }: FactionCrestProps) {
  const p = PALETTES[crestId];
  const gradId = `crest-field-${crestId}`;
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      fill="none"
    >
      <defs>
        <radialGradient id={gradId} cx="40%" cy="32%" r="75%">
          <stop offset="0%" stopColor={p.field} />
          <stop offset="100%" stopColor={p.fieldDeep} />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="64" height="64" fill={`url(#${gradId})`} />
      <circle cx="32" cy="32" r="28.5" stroke={p.ring} strokeOpacity="0.55" strokeWidth="1.2" />
      <circle cx="32" cy="32" r="26" stroke={p.metal} strokeOpacity="0.25" strokeWidth="0.8" strokeDasharray="1.5 2.5" />
      {crestId === 'post' && <PostEmblem p={p} />}
      {crestId === 'underwriters' && <UnderwritersEmblem p={p} />}
      {crestId === 'treasury' && <TreasuryEmblem p={p} />}
      {crestId === 'baron' && <BaronEmblem p={p} />}
      {crestId === 'rook' && <RookEmblem p={p} />}
    </svg>
  );
}

interface FactionIssuerBadgeProps {
  crestId: CrestId;
  issuerName: string;
  accentHex: string;
  markName?: string;
  className?: string;
  /** Hide the issuer name and show only crest + Mark (tight rows). */
  compact?: boolean;
}

/** Crest + issuer + Mark chip for contract cards and the launch bar. */
export function FactionIssuerBadge({
  crestId,
  issuerName,
  accentHex,
  markName,
  className = '',
  compact = false,
}: FactionIssuerBadgeProps) {
  return (
    <span className={`inline-flex items-center gap-1.5 min-w-0 ${className}`}>
      <span
        className="w-4 h-4 shrink-0 rounded-[3px] overflow-hidden border"
        style={{ borderColor: `${accentHex}99` }}
      >
        <FactionCrest crestId={crestId} />
      </span>
      {!compact && (
        <span className="font-mono-tabular text-[11px] truncate" style={{ color: accentHex }}>
          {issuerName}
        </span>
      )}
      {markName && (
        <span className="text-[11px] text-[#F3E6C8] truncate">
          {compact ? '' : '· '}
          <span className="text-[#A8977A]">Wanted:</span> the <em className="not-italic font-semibold text-[#FDE68A]">{markName}</em>
        </span>
      )}
    </span>
  );
}
