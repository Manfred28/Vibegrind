interface WeaponIconProps {
  archetypeId: string;
  size?: number;
  framed?: boolean;
  className?: string;
}

const WEAPON_FRAME_STYLES: Record<string, string> = {
  sopwith_rivet: 'bg-[#1D1A14] border-[#D4A048]/50',
  brimstone_flak: 'bg-[#221512] border-orange-500/50',
  valkyrie_seeker: 'bg-[#111E2B] border-sky-400/50',
  galeforce_twin: 'bg-[#141F2B] border-cyan-400/50',
  sparkcoil_detonator: 'bg-[#0F1E2E] border-sky-300/55',
  clockwork_rotary: 'bg-[#1F1A12] border-amber-400/55',
  bullpup_breech: 'bg-[#211815] border-rose-400/45',
  spitfire_micro: 'bg-[#161E26] border-emerald-400/45',
  monolith_rail: 'bg-[#1A1A26] border-indigo-300/50',
};

function renderWeaponGlyph(archetypeId: string) {
  switch (archetypeId) {
    case 'sopwith_rivet':
      return (
        <g transform="translate(16 16) rotate(-32)">
          {/* Twin classic brass biplane barrels with perforated cooling sleeve */}
          <rect x="-10" y="-4.5" width="17" height="3.2" rx="1" fill="#D4A048" stroke="#FEF3C7" strokeWidth="0.8" />
          <rect x="-10" y="1.3" width="17" height="3.2" rx="1" fill="#D4A048" stroke="#FEF3C7" strokeWidth="0.8" />
          {/* Receiver & leather grip */}
          <rect x="-11.5" y="-5.4" width="6.2" height="10.8" rx="1.4" fill="#475569" stroke="#CBD5E1" strokeWidth="0.9" />
          <circle cx="-1.5" cy="-2.9" r="0.8" fill="#451A03" />
          <circle cx="2" cy="-2.9" r="0.8" fill="#451A03" />
          <circle cx="-1.5" cy="2.9" r="0.8" fill="#451A03" />
          <circle cx="2" cy="2.9" r="0.8" fill="#451A03" />
          {/* Muzzle tips */}
          <rect x="7" y="-4.8" width="3" height="3.8" rx="0.6" fill="#F8FAFC" />
          <rect x="7" y="1" width="3" height="3.8" rx="0.6" fill="#F8FAFC" />
        </g>
      );

    case 'brimstone_flak':
      return (
        <g transform="translate(16 16) rotate(-30)">
          {/* Wide-bore flared blunderbuss scatter carbine */}
          <path
            d="M-11 -4.2 L2 -4.2 L10.5 -7.5 L10.5 7.5 L2 4.2 L-11 4.2 Z"
            fill="#475569"
            stroke="#CBD5E1"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          {/* Riveted brass receiver band */}
          <rect x="-6.5" y="-4.8" width="4.4" height="9.6" fill="#D4A048" />
          {/* Crimson heat-band near flared bell */}
          <path d="M2 -4.2 L6.5 -6 L6.5 6 L2 4.2 Z" fill="#EA580C" />
          {/* Amber hot bore glow */}
          <line x1="10.5" y1="-5" x2="10.5" y2="5" stroke="#FDE047" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );

    case 'valkyrie_seeker':
      return (
        <g transform="translate(16 16) rotate(-34)">
          {/* Sleek winged rapid repeater */}
          <path
            d="M-10 -2.6 L11 -1.8 L11 1.8 L-10 2.6 Z"
            fill="#CBD5E1"
            stroke="#F8FAFC"
            strokeWidth="0.9"
          />
          {/* Swept brass winglet fins */}
          <path
            d="M-5 -2.5 L-1 -9 L3 -2.2 Z M-5 2.5 L-1 9 L3 2.2 Z"
            fill="#D4A048"
            stroke="#FEF3C7"
            strokeWidth="0.85"
            strokeLinejoin="round"
          />
          {/* Sky-blue gyro sight ring */}
          <circle cx="-3.5" cy="0" r="2.4" fill="#0EA5E9" stroke="#E0F2FE" strokeWidth="0.9" />
        </g>
      );

    case 'galeforce_twin':
      return (
        <g transform="translate(16 16) rotate(-34)">
          {/* Elongated high-velocity twin rail-barrels */}
          <rect x="-11" y="-5" width="22.5" height="2.6" rx="0.8" fill="#E2E8F0" stroke="#7DD3FC" strokeWidth="0.7" />
          <rect x="-11" y="2.4" width="22.5" height="2.6" rx="0.8" fill="#E2E8F0" stroke="#7DD3FC" strokeWidth="0.7" />
          {/* Aerodynamic brass cowl & rail brace */}
          <path
            d="M-11 -6 L-2 -6 L1 0 L-2 6 L-11 6 Z"
            fill="#D4A048"
            stroke="#FEF3C7"
            strokeWidth="0.9"
          />
          <rect x="3" y="-5.6" width="2.2" height="11.2" fill="#38BDF8" />
        </g>
      );

    case 'sparkcoil_detonator':
      return (
        <g transform="translate(16 16) rotate(-32)">
          {/* Copper Tesla-coil barrel windings */}
          <rect x="-10" y="-4.2" width="16.5" height="8.4" rx="2" fill="#1E293B" stroke="#38BDF8" strokeWidth="1" />
          <path
            d="M-6 -4.6 V4.6 M-2.5 -4.6 V4.6 M1 -4.6 V4.6 M4.5 -4.6 V4.6"
            stroke="#D97706"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          {/* Forward crackling arc prongs */}
          <path
            d="M6.5 -3.4 L11.5 -5.4 M6.5 3.4 L11.5 5.4"
            stroke="#F5B041"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Electric arc jumping across prongs */}
          <path
            d="M10.5 -4.5 L8.8 -1 L11.2 1.2 L10.2 4.5"
            fill="none"
            stroke="#E0F2FE"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );

    case 'clockwork_rotary':
      return (
        <g transform="translate(16 16) rotate(-32)">
          {/* 3-barrel Gatling rotary bundle */}
          <rect x="-4" y="-5.2" width="14.5" height="2.3" rx="0.6" fill="#D4A048" stroke="#FEF3C7" strokeWidth="0.6" />
          <rect x="-4" y="-1.1" width="15.5" height="2.3" rx="0.6" fill="#F5B041" stroke="#FEF9C3" strokeWidth="0.6" />
          <rect x="-4" y="2.9" width="14.5" height="2.3" rx="0.6" fill="#D4A048" stroke="#FEF3C7" strokeWidth="0.6" />
          {/* Rotary barrel clamp bands */}
          <rect x="4.5" y="-5.8" width="2.4" height="11.6" rx="0.8" fill="#334155" stroke="#CBD5E1" strokeWidth="0.7" />
          {/* Clockwork crank gear housing at breech */}
          <circle cx="-6.8" cy="0" r="5.2" fill="#78350F" stroke="#F5B041" strokeWidth="1.4" />
          <circle cx="-6.8" cy="0" r="2" fill="#FEF08A" />
        </g>
      );

    case 'bullpup_breech':
      return (
        <g transform="translate(16 16) rotate(-28)">
          {/* Stubby heavy-breech cast-iron hand-cannon */}
          <rect
            x="-9.5"
            y="-5.5"
            width="18.5"
            height="11"
            rx="2"
            fill="#334155"
            stroke="#CBD5E1"
            strokeWidth="1.1"
          />
          {/* Reinforced brass breech collar & muzzle ring */}
          <rect x="-6.5" y="-6.2" width="5" height="12.4" rx="1" fill="#D4A048" />
          <rect x="6.2" y="-6" width="3.5" height="12" rx="1" fill="#F5B041" />
          {/* Crimson heavy-punch insignia stripe */}
          <rect x="0.5" y="-3" width="3.5" height="6" rx="0.8" fill="#F43F5E" />
        </g>
      );

    case 'spitfire_micro':
      return (
        <g transform="translate(16 16) rotate(-32)">
          {/* Compact vented high-RPM sub-gun */}
          <rect x="-9" y="-3.8" width="18" height="7.6" rx="2.4" fill="#334155" stroke="#34D399" strokeWidth="1" />
          {/* Cooling vent slots */}
          <line x1="-2.5" y1="-1.5" x2="4.5" y2="-1.5" stroke="#A7F3D0" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="-2.5" y1="1.5" x2="4.5" y2="1.5" stroke="#A7F3D0" strokeWidth="1.4" strokeLinecap="round" />
          {/* Brass drum magazine underneath */}
          <circle cx="-4.5" cy="5.2" r="3.4" fill="#D4A048" stroke="#FEF3C7" strokeWidth="0.9" />
          {/* Short twin flash-hider muzzle */}
          <path d="M9 -2.5 L12.5 -3.6 M9 2.5 L12.5 3.6" stroke="#FEF08A" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );

    case 'monolith_rail':
      return (
        <g transform="translate(16 16) rotate(-34)">
          {/* Long precision brass rail-rifle */}
          <rect x="-12" y="-2.2" width="24" height="4.4" rx="1" fill="#475569" stroke="#E2E8F0" strokeWidth="0.9" />
          <line x1="-8" y1="0" x2="11.5" y2="0" stroke="#818CF8" strokeWidth="1.4" />
          {/* Top-mounted brass telescopic optic */}
          <rect x="-6.5" y="-6.8" width="10.5" height="2.8" rx="1.2" fill="#D4A048" stroke="#FEF3C7" strokeWidth="0.8" />
          <line x1="-3.5" y1="-4" x2="-3.5" y2="-2.2" stroke="#D4A048" strokeWidth="1.4" />
          <line x1="1.5" y1="-4" x2="1.5" y2="-2.2" stroke="#D4A048" strokeWidth="1.4" />
          {/* Optic glint */}
          <circle cx="3.2" cy="-5.4" r="1" fill="#E0F2FE" />
        </g>
      );

    default:
      return (
        <g transform="translate(16 16) rotate(-32)">
          <rect x="-10" y="-3.5" width="20" height="7" rx="1.5" fill="#D4A048" stroke="#FEF3C7" strokeWidth="1" />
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
  const svg = (
    <svg
      width={framed ? Math.round(size * 0.8) : size}
      height={framed ? Math.round(size * 0.8) : size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={framed ? 'shrink-0' : `shrink-0 ${className}`}
    >
      {renderWeaponGlyph(archetypeId)}
    </svg>
  );

  if (!framed) return svg;

  const frameStyle =
    WEAPON_FRAME_STYLES[archetypeId] ?? 'bg-[#1D1A14] border-[#D4A048]/50';

  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center rounded-md border shrink-0 ${frameStyle} ${className}`}
    >
      {svg}
    </span>
  );
}
