import { useId } from 'react';

interface WeaponIconProps {
  archetypeId: string;
  size?: number;
  framed?: boolean;
  className?: string;
}

const WEAPON_FRAME_STYLES: Record<string, string> = {
  sopwith_rivet:
    'bg-gradient-to-br from-[#2B2418] via-[#1C1812] to-[#110E0A] border-[#D4A048]/65 shadow-[inset_0_1px_0_rgba(254,243,199,0.22)]',
  brimstone_flak:
    'bg-gradient-to-br from-[#2D1A14] via-[#1F1310] to-[#120B09] border-orange-400/60 shadow-[inset_0_1px_0_rgba(254,215,170,0.2)]',
  valkyrie_seeker:
    'bg-gradient-to-br from-[#142638] via-[#0F1B28] to-[#09111B] border-sky-400/60 shadow-[inset_0_1px_0_rgba(186,230,253,0.22)]',
  galeforce_twin:
    'bg-gradient-to-br from-[#152836] via-[#101D29] to-[#0A131C] border-cyan-400/60 shadow-[inset_0_1px_0_rgba(165,243,252,0.22)]',
  sparkcoil_detonator:
    'bg-gradient-to-br from-[#10263B] via-[#0D1C2B] to-[#08121D] border-sky-300/65 shadow-[inset_0_1px_0_rgba(224,242,254,0.24)]',
  clockwork_rotary:
    'bg-gradient-to-br from-[#2B2214] via-[#1E170E] to-[#120E08] border-amber-400/65 shadow-[inset_0_1px_0_rgba(254,240,138,0.22)]',
  bullpup_breech:
    'bg-gradient-to-br from-[#2C1A1C] via-[#1E1315] to-[#120B0D] border-rose-400/55 shadow-[inset_0_1px_0_rgba(254,205,211,0.2)]',
  spitfire_micro:
    'bg-gradient-to-br from-[#142824] via-[#0F1D1B] to-[#091211] border-emerald-400/55 shadow-[inset_0_1px_0_rgba(167,243,208,0.2)]',
  monolith_rail:
    'bg-gradient-to-br from-[#1F1E33] via-[#161524] to-[#0E0D18] border-indigo-300/60 shadow-[inset_0_1px_0_rgba(224,231,255,0.22)]',
  wishbone_manifold:
    'bg-gradient-to-br from-[#2A2036] via-[#1C1626] to-[#110D18] border-violet-400/60 shadow-[inset_0_1px_0_rgba(221,214,254,0.22)]',
  trident_manifold:
    'bg-gradient-to-br from-[#123030] via-[#0E2122] to-[#081516] border-teal-300/60 shadow-[inset_0_1px_0_rgba(153,246,228,0.22)]',
};

interface GradIds {
  brass: string;
  steel: string;
  darkSteel: string;
  copper: string;
  crimson: string;
  cyan: string;
}

function renderWeaponGlyph(archetypeId: string, g: GradIds) {
  switch (archetypeId) {
    case 'wishbone_manifold':
    case 'trident_manifold': {
      // One breech feeding parallel barrels: two on the Wishbone, three on the Trident
      const barrelYs = archetypeId === 'trident_manifold' ? [-7, 0, 7] : [-5.2, 5.2];
      return (
        <g transform="translate(16 16) rotate(-30)">
          {barrelYs.map((y) => (
            <g key={y}>
              <path d={`M-4.5 0 L1 ${y}`} fill="none" stroke={`url(#${g.copper})`} strokeWidth="3" strokeLinecap="round" />
              <rect x="0.4" y={y - 1.7} width="8.6" height="3.4" rx="1" fill={`url(#${g.brass})`} stroke="#FEF3C7" strokeWidth="0.7" />
              <rect x="8.6" y={y - 2.1} width="2.4" height="4.2" rx="0.6" fill={`url(#${g.steel})`} stroke="#0F172A" strokeWidth="0.45" />
            </g>
          ))}
          <rect x="-11.6" y="-3.4" width="8" height="6.8" rx="1.4" fill={`url(#${g.darkSteel})`} stroke="#CBD5E1" strokeWidth="0.85" />
          <circle cx="-4" cy="0" r="1.5" fill={`url(#${g.cyan})`} />
        </g>
      );
    }

    case 'sopwith_rivet':
      return (
        <g transform="translate(16 16) rotate(-32)">
          {/* Twin classic brass biplane barrels with perforated cooling jackets */}
          <rect
            x="-10"
            y="-4.7"
            width="17.2"
            height="3.4"
            rx="1"
            fill={`url(#${g.brass})`}
            stroke="#FEF3C7"
            strokeWidth="0.7"
          />
          <rect
            x="-10"
            y="1.3"
            width="17.2"
            height="3.4"
            rx="1"
            fill={`url(#${g.brass})`}
            stroke="#FEF3C7"
            strokeWidth="0.7"
          />
          {/* Gunmetal breech receiver & twin specular bevels */}
          <rect
            x="-11.6"
            y="-5.5"
            width="6.4"
            height="11"
            rx="1.4"
            fill={`url(#${g.darkSteel})`}
            stroke="#CBD5E1"
            strokeWidth="0.85"
          />
          <line x1="-10.2" y1="-3.9" x2="-6.6" y2="-3.9" stroke="#F8FAFC" strokeOpacity="0.55" strokeWidth="0.7" />
          {/* Perforated cooling ports */}
          <circle cx="-1.6" cy="-3" r="0.85" fill="#451A03" />
          <circle cx="1.9" cy="-3" r="0.85" fill="#451A03" />
          <circle cx="5.2" cy="-3" r="0.85" fill="#451A03" />
          <circle cx="-1.6" cy="3" r="0.85" fill="#451A03" />
          <circle cx="1.9" cy="3" r="0.85" fill="#451A03" />
          <circle cx="5.2" cy="3" r="0.85" fill="#451A03" />
          {/* Machined steel muzzle crowns */}
          <rect x="7.2" y="-4.9" width="3.1" height="3.8" rx="0.6" fill={`url(#${g.steel})`} stroke="#0F172A" strokeWidth="0.45" />
          <rect x="7.2" y="1.1" width="3.1" height="3.8" rx="0.6" fill={`url(#${g.steel})`} stroke="#0F172A" strokeWidth="0.45" />
        </g>
      );

    case 'brimstone_flak':
      return (
        <g transform="translate(16 16) rotate(-30)">
          {/* Wide-bore flared blunderbuss scatter carbine */}
          <path
            d="M-11 -4.3 L2 -4.3 L10.6 -7.7 L10.6 7.7 L2 4.3 L-11 4.3 Z"
            fill={`url(#${g.darkSteel})`}
            stroke="#E2E8F0"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          {/* Specular top rib */}
          <line x1="-9.5" y1="-2.8" x2="8.5" y2="-5.4" stroke="#F8FAFC" strokeOpacity="0.45" strokeWidth="0.8" />
          {/* Riveted brass receiver band */}
          <rect x="-6.8" y="-4.9" width="4.6" height="9.8" rx="0.6" fill={`url(#${g.brass})`} stroke="#78350F" strokeWidth="0.5" />
          <circle cx="-4.5" cy="-2.6" r="0.7" fill="#FEF3C7" />
          <circle cx="-4.5" cy="2.6" r="0.7" fill="#FEF3C7" />
          {/* Copper-crimson thermal band near flared bell */}
          <path d="M2 -4.2 L6.7 -6.1 L6.7 6.1 L2 4.2 Z" fill={`url(#${g.crimson})`} />
          {/* Amber hot bore glow */}
          <line x1="10.6" y1="-5.2" x2="10.6" y2="5.2" stroke="#FDE047" strokeWidth="1.7" strokeLinecap="round" />
        </g>
      );

    case 'valkyrie_seeker':
      return (
        <g transform="translate(16 16) rotate(-34)">
          {/* Sleek winged rapid repeater */}
          <path
            d="M-10.5 -2.7 L11.2 -1.7 L11.2 1.7 L-10.5 2.7 Z"
            fill={`url(#${g.steel})`}
            stroke="#F8FAFC"
            strokeWidth="0.8"
          />
          {/* Swept brass winglet fins */}
          <path
            d="M-5.2 -2.4 L-1 -9.2 L3.4 -2.1 Z M-5.2 2.4 L-1 9.2 L3.4 2.1 Z"
            fill={`url(#${g.brass})`}
            stroke="#FEF3C7"
            strokeWidth="0.75"
            strokeLinejoin="round"
          />
          {/* Sky-blue optical gyro lens */}
          <circle cx="-3.5" cy="0" r="2.6" fill={`url(#${g.cyan})`} stroke="#E0F2FE" strokeWidth="0.85" />
          <circle cx="-4.2" cy="-0.8" r="0.75" fill="#FFFFFF" />
        </g>
      );

    case 'galeforce_twin':
      return (
        <g transform="translate(16 16) rotate(-34)">
          {/* Elongated high-velocity twin rail-barrels */}
          <rect x="-11" y="-5.1" width="22.5" height="2.7" rx="0.8" fill={`url(#${g.steel})`} stroke="#7DD3FC" strokeWidth="0.65" />
          <rect x="-11" y="2.4" width="22.5" height="2.7" rx="0.8" fill={`url(#${g.steel})`} stroke="#7DD3FC" strokeWidth="0.65" />
          {/* Aerodynamic brass cowl & glowing cyan rail brace */}
          <path
            d="M-11 -6.1 L-2 -6.1 L1.2 0 L-2 6.1 L-11 6.1 Z"
            fill={`url(#${g.brass})`}
            stroke="#FEF3C7"
            strokeWidth="0.8"
          />
          <rect x="3" y="-5.6" width="2.4" height="11.2" rx="0.5" fill={`url(#${g.cyan})`} />
          <line x1="1.5" y1="0" x2="10.8" y2="0" stroke="#BAE6FD" strokeOpacity="0.65" strokeWidth="0.9" strokeDasharray="2 1.8" />
        </g>
      );

    case 'sparkcoil_detonator':
      return (
        <g transform="translate(16 16) rotate(-32)">
          {/* Copper Tesla-coil barrel core */}
          <rect
            x="-10"
            y="-4.3"
            width="16.5"
            height="8.6"
            rx="2"
            fill={`url(#${g.darkSteel})`}
            stroke="#38BDF8"
            strokeWidth="0.95"
          />
          <path
            d="M-6 -4.6 V4.6 M-2.5 -4.6 V4.6 M1 -4.6 V4.6 M4.5 -4.6 V4.6"
            stroke={`url(#${g.copper})`}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          {/* Forward brass arc prongs */}
          <path
            d="M6.5 -3.4 L11.6 -5.5 M6.5 3.4 L11.6 5.5"
            stroke={`url(#${g.brass})`}
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          {/* Electric plasma arc jumping across prongs */}
          <path
            d="M10.6 -4.6 L8.7 -1 L11.3 1.2 L10.2 4.6"
            fill="none"
            stroke="#E0F2FE"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );

    case 'clockwork_rotary':
      return (
        <g transform="translate(16 16) rotate(-32)">
          {/* 3-barrel Gatling rotary bundle */}
          <rect x="-4" y="-5.3" width="14.5" height="2.4" rx="0.6" fill={`url(#${g.brass})`} stroke="#FEF3C7" strokeWidth="0.55" />
          <rect x="-4" y="-1.2" width="15.8" height="2.4" rx="0.6" fill={`url(#${g.brass})`} stroke="#FEF9C3" strokeWidth="0.6" />
          <rect x="-4" y="2.9" width="14.5" height="2.4" rx="0.6" fill={`url(#${g.brass})`} stroke="#FEF3C7" strokeWidth="0.55" />
          {/* Rotary barrel clamp bands */}
          <rect x="4.4" y="-5.9" width="2.5" height="11.8" rx="0.8" fill={`url(#${g.darkSteel})`} stroke="#E2E8F0" strokeWidth="0.7" />
          <rect x="-0.8" y="-5.7" width="1.8" height="11.4" rx="0.6" fill={`url(#${g.darkSteel})`} stroke="#CBD5E1" strokeWidth="0.55" />
          {/* Clockwork crank gear housing at breech */}
          <circle cx="-6.8" cy="0" r="5.3" fill={`url(#${g.copper})`} stroke="#FEF08A" strokeWidth="1.25" />
          <circle cx="-6.8" cy="0" r="2.1" fill="#FEF08A" stroke="#78350F" strokeWidth="0.6" />
        </g>
      );

    case 'bullpup_breech':
      return (
        <g transform="translate(16 16) rotate(-28)">
          {/* Stubby heavy-breech cast-iron hand-cannon */}
          <rect
            x="-9.6"
            y="-5.6"
            width="18.8"
            height="11.2"
            rx="2"
            fill={`url(#${g.darkSteel})`}
            stroke="#E2E8F0"
            strokeWidth="1"
          />
          <line x1="-8" y1="-3.8" x2="7.5" y2="-3.8" stroke="#F8FAFC" strokeOpacity="0.4" strokeWidth="0.85" />
          {/* Reinforced brass breech collar & muzzle ring */}
          <rect x="-6.6" y="-6.3" width="5" height="12.6" rx="1" fill={`url(#${g.brass})`} stroke="#78350F" strokeWidth="0.5" />
          <rect x="6.2" y="-6.1" width="3.5" height="12.2" rx="1" fill={`url(#${g.brass})`} stroke="#78350F" strokeWidth="0.5" />
          {/* Crimson heavy-punch insignia stripe */}
          <rect x="0.4" y="-3.2" width="3.6" height="6.4" rx="0.8" fill={`url(#${g.crimson})`} stroke="#FECDD3" strokeWidth="0.5" />
        </g>
      );

    case 'spitfire_micro':
      return (
        <g transform="translate(16 16) rotate(-32)">
          {/* Compact vented high-RPM sub-gun */}
          <rect
            x="-9.2"
            y="-3.9"
            width="18.2"
            height="7.8"
            rx="2.3"
            fill={`url(#${g.darkSteel})`}
            stroke="#34D399"
            strokeWidth="0.95"
          />
          {/* Cooling vent slots */}
          <line x1="-2.5" y1="-1.5" x2="4.6" y2="-1.5" stroke="#A7F3D0" strokeWidth="1.45" strokeLinecap="round" />
          <line x1="-2.5" y1="1.5" x2="4.6" y2="1.5" stroke="#A7F3D0" strokeWidth="1.45" strokeLinecap="round" />
          {/* Brass drum magazine underneath */}
          <circle cx="-4.5" cy="5.3" r="3.5" fill={`url(#${g.brass})`} stroke="#FEF3C7" strokeWidth="0.85" />
          <circle cx="-4.5" cy="5.3" r="1.1" fill="#78350F" />
          {/* Short twin flash-hider muzzle */}
          <path d="M9 -2.5 L12.5 -3.7 M9 2.5 L12.5 3.7" stroke="#FEF08A" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );

    case 'monolith_rail':
      return (
        <g transform="translate(16 16) rotate(-34)">
          {/* Long precision rail-rifle */}
          <rect
            x="-12"
            y="-2.3"
            width="24"
            height="4.6"
            rx="1"
            fill={`url(#${g.darkSteel})`}
            stroke="#E2E8F0"
            strokeWidth="0.85"
          />
          <line x1="-8.5" y1="0" x2="11.5" y2="0" stroke="#A5B4FC" strokeWidth="1.5" />
          {/* Top-mounted brass telescopic optic */}
          <rect
            x="-6.6"
            y="-7"
            width="10.8"
            height="3"
            rx="1.2"
            fill={`url(#${g.brass})`}
            stroke="#FEF3C7"
            strokeWidth="0.75"
          />
          <line x1="-3.5" y1="-4" x2="-3.5" y2="-2.2" stroke="#D4A048" strokeWidth="1.4" />
          <line x1="1.5" y1="-4" x2="1.5" y2="-2.2" stroke="#D4A048" strokeWidth="1.4" />
          {/* Optic glass lens glint */}
          <circle cx="3.3" cy="-5.5" r="1.15" fill={`url(#${g.cyan})`} />
        </g>
      );

    default:
      return (
        <g transform="translate(16 16) rotate(-32)">
          <rect
            x="-10"
            y="-3.5"
            width="20"
            height="7"
            rx="1.5"
            fill={`url(#${g.brass})`}
            stroke="#FEF3C7"
            strokeWidth="0.9"
          />
        </g>
      );
  }
}

export function WeaponIcon({
  archetypeId,
  size = 32,
  framed = true,
  className = '',
}: WeaponIconProps) {
  const uid = useId().replace(/:/g, '');
  const grads: GradIds = {
    brass: `${uid}-br`,
    steel: `${uid}-st`,
    darkSteel: `${uid}-ds`,
    copper: `${uid}-cp`,
    crimson: `${uid}-cr`,
    cyan: `${uid}-cy`,
  };

  const svg = (
    <svg
      width={framed ? Math.round(size * 0.84) : size}
      height={framed ? Math.round(size * 0.84) : size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={framed ? 'shrink-0 drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.65)]' : `shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={grads.brass} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FEF3C7" />
          <stop offset="42%" stopColor="#E4B558" />
          <stop offset="100%" stopColor="#9A6820" />
        </linearGradient>
        <linearGradient id={grads.steel} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="50%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#64748B" />
        </linearGradient>
        <linearGradient id={grads.darkSteel} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#64748B" />
          <stop offset="48%" stopColor="#334155" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
        <linearGradient id={grads.copper} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FDBA74" />
          <stop offset="50%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#7C2D12" />
        </linearGradient>
        <linearGradient id={grads.crimson} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="52%" stopColor="#E11D48" />
          <stop offset="100%" stopColor="#881337" />
        </linearGradient>
        <linearGradient id={grads.cyan} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="55%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>
      </defs>
      {renderWeaponGlyph(archetypeId, grads)}
    </svg>
  );

  if (!framed) return svg;

  const frameStyle =
    WEAPON_FRAME_STYLES[archetypeId] ??
    'bg-gradient-to-br from-[#2B2418] via-[#1C1812] to-[#110E0A] border-[#D4A048]/60';
  const showRivets = size >= 30;

  return (
    <span
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center rounded-md border shrink-0 overflow-hidden ${frameStyle} ${className}`}
    >
      {showRivets && (
        <>
          <span className="pointer-events-none absolute top-[2px] left-[2px] w-[2.5px] h-[2.5px] rounded-full bg-[#FEF3C7]/45" />
          <span className="pointer-events-none absolute top-[2px] right-[2px] w-[2.5px] h-[2.5px] rounded-full bg-[#FEF3C7]/45" />
          <span className="pointer-events-none absolute bottom-[2px] left-[2px] w-[2.5px] h-[2.5px] rounded-full bg-[#FEF3C7]/35" />
          <span className="pointer-events-none absolute bottom-[2px] right-[2px] w-[2.5px] h-[2.5px] rounded-full bg-[#FEF3C7]/35" />
        </>
      )}
      {svg}
    </span>
  );
}
