import type { RelicId } from '../../game/types';

interface RelicIconProps {
  relicId: RelicId;
  size?: number;
  framed?: boolean;
  className?: string;
}

function renderRelicGlyph(relicId: RelicId) {
  switch (relicId) {
    case 'ironclad_bulwark':
      return (
        <g>
          <path
            d="M16 5 L25 9 V17 C25 22.5 21 26.2 16 28 C11 26.2 7 22.5 7 17 V9 Z"
            fill="#475569"
            stroke="#F5B041"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M16 8.5 V24.5 M10.5 14 H21.5" stroke="#D4A048" strokeWidth="1.6" />
        </g>
      );
    case 'ghostwing_gyro':
      return (
        <g>
          <circle cx="16" cy="16" r="9.2" fill="none" stroke="#34D399" strokeWidth="1.6" />
          <ellipse cx="16" cy="16" rx="11" ry="4.4" transform="rotate(-30 16 16)" fill="none" stroke="#F5B041" strokeWidth="1.5" />
          <circle cx="16" cy="16" r="3" fill="#A7F3D0" />
        </g>
      );
    case 'aether_dynamo':
      return (
        <g>
          <circle cx="16" cy="16" r="9.4" fill="#0C4A6E" stroke="#38BDF8" strokeWidth="1.6" />
          <path d="M18 7.5 L12.5 16.5 H16.5 L14 24.5 L20.5 15 H16.5 Z" fill="#FEF08A" />
        </g>
      );
    case 'tricore_regulator':
      return (
        <g>
          <polygon points="16,6 25.5,23.5 6.5,23.5" fill="none" stroke="#D4A048" strokeWidth="1.7" strokeLinejoin="round" />
          <circle cx="16" cy="8.5" r="2.6" fill="#F59E0B" />
          <circle cx="8.5" cy="22" r="2.6" fill="#34D399" />
          <circle cx="23.5" cy="22" r="2.6" fill="#38BDF8" />
        </g>
      );
    case 'dreadnought_rivets':
      return (
        <g>
          <rect x="6.5" y="6.5" width="19" height="19" rx="3" fill="#7F1D1D" stroke="#D4A048" strokeWidth="1.6" />
          <circle cx="11" cy="11" r="1.8" fill="#FEF3C7" />
          <circle cx="21" cy="11" r="1.8" fill="#FEF3C7" />
          <circle cx="11" cy="21" r="1.8" fill="#FEF3C7" />
          <circle cx="21" cy="21" r="1.8" fill="#FEF3C7" />
          <path d="M12.5 16 H19.5 M16 12.5 V19.5" stroke="#FB7185" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );
    case 'brass_aegis_fuse':
      return (
        <g>
          <rect x="11" y="6" width="10" height="20" rx="4" fill="#0F172A" stroke="#D4A048" strokeWidth="1.8" />
          <path d="M16 10 V22" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="16" cy="16" r="3" fill="#E0F2FE" />
        </g>
      );
    case 'trench_coat_baffle':
      return (
        <g>
          <path
            d="M9 7 L16 10.5 L23 7 L25.5 25 H6.5 Z"
            fill="#78350F"
            stroke="#D4A048"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M16 10.5 V25" stroke="#F5B041" strokeWidth="1.5" />
          <circle cx="13" cy="16" r="1.1" fill="#FEF3C7" />
          <circle cx="19" cy="16" r="1.1" fill="#FEF3C7" />
        </g>
      );
    case 'clockwork_siphon':
      return (
        <g>
          <circle cx="16" cy="16" r="9" fill="#1E293B" stroke="#D4A048" strokeWidth="1.7" />
          <path d="M16 9.5 A6.5 6.5 0 1 1 10.5 19.5" fill="none" stroke="#34D399" strokeWidth="2" strokeLinecap="round" />
          <polygon points="10.5,15.5 8.5,20.5 13.5,19.5" fill="#A7F3D0" />
        </g>
      );
    case 'aces_silk_scarf':
      return (
        <g>
          <path
            d="M7 10 C12 7, 19 9, 25 13 C20 15.5, 16 16, 11 19 C15 21, 20 20.5, 25 23.5"
            fill="none"
            stroke="#FEF3C7"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="11.5" cy="12" r="2.2" fill="#D4A048" />
        </g>
      );
    case 'obsidian_core_mantle':
      return (
        <g>
          <polygon
            points="16,5.5 25,11 23,23 16,27 9,23 7,11"
            fill="#292524"
            stroke="#F97316"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="16" r="4.2" fill="#FB923C" />
          <circle cx="16" cy="16" r="2" fill="#FEF9C3" />
        </g>
      );
    case 'crimson_soul_shard':
      return (
        <g>
          <polygon
            points="16,4.5 23,14.5 16,27.5 9,14.5"
            fill="#F43F5E"
            stroke="#FFE4E6"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <polygon points="16,8.5 19.2,14.5 16,22.5 12.8,14.5" fill="#FDA4AF" />
        </g>
      );
    case 'solar_astrolabe':
      return (
        <g>
          <circle cx="16" cy="16" r="10" fill="#1C150C" stroke="#F6D57A" strokeWidth="1.6" />
          <ellipse cx="16" cy="16" rx="10" ry="4.4" transform="rotate(30 16 16)" fill="none" stroke="#F5B041" strokeWidth="1.35" />
          <ellipse cx="16" cy="16" rx="10" ry="4.4" transform="rotate(-30 16 16)" fill="none" stroke="#FEF08A" strokeWidth="1.25" />
          <circle cx="16" cy="16" r="3.4" fill="#FFFDF5" stroke="#F59E0B" strokeWidth="1.1" />
        </g>
      );
    case 'cathedral_refractor':
      return (
        <g>
          <polygon
            points="16,4.5 25.5,16 16,27.5 6.5,16"
            fill="#141C2E"
            stroke="#F6D57A"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <polygon
            points="16,8.2 21.5,16 16,23.8 10.5,16"
            fill="#38BDF8"
            fillOpacity="0.45"
            stroke="#FFFDF5"
            strokeWidth="1.2"
          />
          <path d="M16 4.5 V27.5 M6.5 16 H25.5" stroke="#FDE68A" strokeWidth="1" opacity="0.85" />
          <circle cx="16" cy="16" r="2.2" fill="#FFFDF5" />
        </g>
      );
  }
}

export function RelicIcon({
  relicId,
  size = 28,
  framed = true,
  className = '',
}: RelicIconProps) {
  const isCelestial =
    relicId === 'solar_astrolabe' || relicId === 'cathedral_refractor';
  const svg = (
    <svg
      width={framed ? Math.round(size * 0.78) : size}
      height={framed ? Math.round(size * 0.78) : size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={framed ? 'shrink-0' : `shrink-0 ${className}`}
    >
      {renderRelicGlyph(relicId)}
    </svg>
  );

  if (!framed) return svg;

  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center rounded-md border shrink-0 ${
        isCelestial
          ? 'bg-amber-950/55 border-[#F6D57A]/70 shadow-[inset_0_0_10px_rgba(246,213,122,0.22)]'
          : 'bg-emerald-950/45 border-emerald-400/55'
      } ${className}`}
    >
      {svg}
    </span>
  );
}
