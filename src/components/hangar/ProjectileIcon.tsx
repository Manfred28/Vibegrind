import type { ProjectileArchetype } from '../../game/types';

interface ProjectileIconProps {
  type: ProjectileArchetype;
  size?: number;
  framed?: boolean;
  className?: string;
}

const FRAME_STYLES: Record<ProjectileArchetype, string> = {
  rivet: 'bg-[#1D1A14] border-[#D4A048]/45',
  flak: 'bg-[#1D1815] border-amber-500/45',
  flare: 'bg-[#211612] border-orange-400/50',
  arc: 'bg-[#0F1E2E] border-sky-400/50',
  sawtooth: 'bg-[#171E2A] border-slate-300/45',
  napalm: 'bg-[#231414] border-red-500/50',
  glaive: 'bg-[#1E1A12] border-yellow-400/45',
  mine: 'bg-[#1A1A1E] border-amber-500/45',
  vortex: 'bg-[#0E1C2B] border-cyan-400/50',
  mortar: 'bg-[#221510] border-orange-500/50',
  soul_lance: 'bg-[#24131B] border-rose-400/50',
  drill: 'bg-[#201912] border-amber-400/50',
  bolas: 'bg-[#151D26] border-slate-300/50',
  beam: 'bg-[#232011] border-yellow-200/55',
  orbital: 'bg-[#1D1B14] border-[#F5B041]/55',
  siren: 'bg-[#251513] border-orange-400/55',
  chaff: 'bg-[#12211C] border-emerald-400/50',
};

function renderProjectileGlyph(type: ProjectileArchetype) {
  switch (type) {
    case 'rivet':
      return (
        <>
          {/* Ballistic speed streaks */}
          <path
            d="M4.5 23.5 L9.5 18.5 M7 26.5 L11.5 22"
            stroke="#FDE047"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.6"
          />
          {/* Machined brass rail-spike angled up-right */}
          <g transform="translate(16 16) rotate(-45)">
            <path
              d="M11.5 0 L4.5 -3.3 L-5.5 -2.6 L-8.5 -5 L-8.5 5 L-5.5 2.6 L4.5 3.3 Z"
              fill="#E5A23A"
              stroke="#78350F"
              strokeWidth="1"
              strokeLinejoin="round"
            />
            {/* Chamfered steel warhead nose */}
            <path d="M11.5 0 L4.2 -2.8 L5.6 0 L4.2 2.8 Z" fill="#F8FAFC" />
            {/* Rivet collar seam */}
            <rect x="-7.1" y="-3.4" width="1.8" height="6.8" fill="#92400E" />
            {/* Specular highlight */}
            <ellipse cx="1" cy="-0.8" rx="4.2" ry="1" fill="#FEF9C3" />
          </g>
        </>
      );

    case 'flak':
      return (
        <>
          {/* Shrapnel airburst sparks */}
          <path
            d="M25 6 L27.5 3.5 M26.5 11.5 L29.5 11 M20.5 5 L21 2.2"
            stroke="#FBBF24"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <g transform="translate(15 17) rotate(-45)">
            {/* Cast-iron artillery shell body */}
            <path
              d="M10.5 0 Q6.5 -5.4 1 -5.4 L-7.5 -4.8 L-8.5 -3.2 L-8.5 3.2 L-7.5 4.8 L1 5.4 Q6.5 5.4 10.5 0 Z"
              fill="#475569"
              stroke="#CBD5E1"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            {/* Brass driving band */}
            <rect x="-3.4" y="-5" width="3.8" height="10" fill="#F5B041" />
            <rect x="-2.6" y="-4.3" width="2.2" height="2.4" fill="#FEF3C7" />
            {/* Crimson airburst warning band */}
            <path d="M6.8 -3.1 L3.3 -4.6 L3.3 4.6 L6.8 3.1 Z" fill="#EF4444" />
            {/* Rear fuse spark */}
            <circle cx="-9.5" cy="0" r="2.1" fill="#FDE047" />
            <circle cx="-9.5" cy="0" r="1" fill="#FFFFFF" />
          </g>
        </>
      );

    case 'flare':
      return (
        <>
          <g transform="translate(16 16) rotate(-45)">
            {/* Layered magnesium comet plume */}
            <path
              d="M-6 -3.8 L-15.5 0 L-6 3.8 Z"
              fill="#EA580C"
              opacity="0.85"
            />
            <path d="M-6 -2.2 L-12 0 L-6 2.2 Z" fill="#FDE047" />
            {/* Finned phosphor rocket body */}
            <path
              d="M11 0 Q5.8 -3.8 -2 -3.3 L-8.2 -6.5 L-6 -1.8 L-7.8 0 L-6 1.8 L-8.2 6.5 L-2 3.3 Q5.8 3.8 11 0 Z"
              fill="#F97316"
              stroke="#FED7AA"
              strokeWidth="0.95"
              strokeLinejoin="round"
            />
            {/* Incandescent magnesium nose */}
            <ellipse cx="4.5" cy="0" rx="4.6" ry="2.1" fill="#FFFFFF" />
          </g>
        </>
      );

    case 'arc':
      return (
        <>
          {/* Electric plasma halo */}
          <path
            d="M25.5 4.5 L15 12.5 L19.5 14 L8.5 24 L13 24.5 L6 28"
            fill="none"
            stroke="#0EA5E9"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.38"
          />
          {/* Secondary crackling side fork */}
          <path
            d="M15.5 13 L23.5 16.5 L26.5 21.5"
            fill="none"
            stroke="#7DD3FC"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M13 18.5 L7 16 L4.5 12"
            fill="none"
            stroke="#7DD3FC"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Main jagged lightning bolt */}
          <path
            d="M25.5 4.5 L14.5 12.5 L19.2 14.2 L8.2 23.5 L11.5 24.2 L5.5 28"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M25.5 4.5 L14.5 12.5 L19.2 14.2 L8.2 23.5 L11.5 24.2 L5.5 28"
            fill="none"
            stroke="#F0F9FF"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="25.5" cy="4.5" r="2.1" fill="#FFFFFF" />
        </>
      );

    case 'sawtooth':
      return (
        <g transform="translate(16 16)">
          {/* 8-tooth forward-raked steel ripper buzzsaw */}
          <path
            d="M0,-12.2 L3.1,-7.9 L8.6,-8.6 L7.9,-3.1 L12.2,0 L7.9,3.1 L8.6,8.6 L3.1,7.9 L0,12.2 L-3.1,7.9 L-8.6,8.6 L-7.9,3.1 L-12.2,0 L-7.9,-3.1 L-8.6,-8.6 L-3.1,-7.9 Z"
            fill="#E2E8F0"
            stroke="#94A3B8"
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          {/* Machined steel inner bevel */}
          <circle cx="0" cy="0" r="7.4" fill="none" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.7" />
          {/* 3 dark cooling holes */}
          <circle cx="0" cy="-5.2" r="1.35" fill="#1E293B" />
          <circle cx="4.5" cy="2.6" r="1.35" fill="#1E293B" />
          <circle cx="-4.5" cy="2.6" r="1.35" fill="#1E293B" />
          {/* Antique brass riveted center arbor */}
          <circle cx="0" cy="0" r="3.4" fill="#D4A048" stroke="#FEF3C7" strokeWidth="0.9" />
          <circle cx="0" cy="0" r="1.2" fill="#0F172A" />
        </g>
      );

    case 'napalm':
      return (
        <>
          <g transform="translate(15 17) rotate(-35)">
            {/* Pressurized crimson-brass fuel canister */}
            <rect
              x="-8.5"
              y="-5.8"
              width="17"
              height="11.6"
              rx="3"
              fill="#991B1B"
              stroke="#FCA5A5"
              strokeWidth="0.9"
            />
            {/* Glowing molten fuel window */}
            <rect x="-4.5" y="-4.1" width="9" height="8.2" rx="1.6" fill="#F97316" />
            <rect x="-3.4" y="-3.1" width="6.8" height="2.2" rx="0.9" fill="#FEF08A" />
            {/* Brass end-caps */}
            <rect x="-7.8" y="-5.8" width="2.9" height="11.6" fill="#D4A048" />
            <rect x="4.9" y="-5.8" width="2.9" height="11.6" fill="#D4A048" />
            {/* Ignited fuel wick flame */}
            <path
              d="M8.6 0 Q12.8 -3.4 14.2 0 Q12.8 3.4 8.6 0 Z"
              fill="#F97316"
            />
            <circle cx="10.4" cy="0" r="1.6" fill="#FEF9C3" />
          </g>
        </>
      );

    case 'glaive':
      return (
        <g transform="translate(16 16)">
          {/* Subtle golden boomerang rotation sweep */}
          <path
            d="M-11 -6 A12.5 12.5 0 0 1 6 -11"
            fill="none"
            stroke="#FDE047"
            strokeWidth="1.3"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M11 6 A12.5 12.5 0 0 1 -6 11"
            fill="none"
            stroke="#FDE047"
            strokeWidth="1.3"
            strokeLinecap="round"
            opacity="0.65"
          />
          {/* 3-blade curved aerodynamic brass rotor */}
          {[0, 120, 240].map((deg) => (
            <path
              key={deg}
              transform={`rotate(${deg})`}
              d="M3.5 -1 Q10 -4.2 11.8 2.8 Q6.2 4.8 2.5 2.2 Z"
              fill="#E5A23A"
              stroke="#FEF3C7"
              strokeWidth="1"
              strokeLinejoin="round"
            />
          ))}
          {/* Central gyro bearing */}
          <circle cx="0" cy="0" r="3.8" fill="#1E293B" stroke="#F5B041" strokeWidth="1.5" />
          <circle cx="0" cy="0" r="1.5" fill="#FEF08A" />
        </g>
      );

    case 'mine':
      return (
        <g transform="translate(16 16)">
          {/* 6 conical brass Hertz-horn contact spikes */}
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <path
              key={deg}
              transform={`rotate(${deg})`}
              d="M-1.9 -6.8 L0 -12.4 L1.9 -6.8 Z"
              fill="#D4A048"
              stroke="#FEF3C7"
              strokeWidth="0.6"
            />
          ))}
          {/* Riveted dark-iron mine sphere */}
          <circle cx="0" cy="0" r="7.5" fill="#334155" stroke="#F5B041" strokeWidth="1.4" />
          <line x1="-6.6" y1="0" x2="6.6" y2="0" stroke="#D4A048" strokeWidth="1" opacity="0.7" />
          {/* Pulsing crimson-amber detonator lamp */}
          <circle cx="0" cy="0" r="3.2" fill="#0F172A" />
          <circle cx="0" cy="0" r="2.2" fill="#F43F5E" />
          <circle cx="-0.5" cy="-0.5" r="0.85" fill="#FEF08A" />
        </g>
      );

    case 'vortex':
      return (
        <g transform="translate(16 16)">
          {/* Outer magnetic pull arcs */}
          <path
            d="M-11.5 -3.5 A12 12 0 0 1 -3.5 -11.5 M11.5 3.5 A12 12 0 0 1 3.5 11.5"
            fill="none"
            stroke="#7DD3FC"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          {/* Deep cobalt singularity core */}
          <circle cx="0" cy="0" r="6.4" fill="#0369A1" stroke="#38BDF8" strokeWidth="1.1" />
          {/* Twin tilted brass dynamo coil rings */}
          <ellipse
            cx="0"
            cy="0"
            rx="10.2"
            ry="4.2"
            transform="rotate(35)"
            fill="none"
            stroke="#F5B041"
            strokeWidth="1.7"
          />
          <ellipse
            cx="0"
            cy="0"
            rx="10.2"
            ry="4.2"
            transform="rotate(-35)"
            fill="none"
            stroke="#FDE68A"
            strokeWidth="1.4"
          />
          {/* Bright electric core */}
          <circle cx="0" cy="0" r="2.7" fill="#E0F2FE" />
        </g>
      );

    case 'mortar':
      return (
        <g transform="translate(16 16)">
          {/* Flying molten slag droplets */}
          <circle cx="-9.5" cy="-8.5" r="1.6" fill="#FB923C" />
          <circle cx="9.8" cy="-7.2" r="1.4" fill="#FDE047" />
          <circle cx="8.5" cy="9.2" r="1.3" fill="#F97316" />
          {/* Craggy volcanic basalt crucible bomb */}
          <polygon
            points="0,-9.6 6.8,-6.8 9.4,-0.5 7.2,6.6 0.6,9.5 -6.6,7.1 -9.5,0.4 -6.9,-6.6"
            fill="#292524"
            stroke="#F97316"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          {/* Branching glowing magma fissures */}
          <path
            d="M0 0 L5.8 -4.5 M0 0 L-6.2 -2.8 M0 0 L-1.8 6.8 M0 0 L6 3.5"
            stroke="#FB923C"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* White-hot molten core */}
          <circle cx="0" cy="0" r="3.7" fill="#F97316" />
          <circle cx="0" cy="0" r="1.9" fill="#FEF9C3" />
        </g>
      );

    case 'soul_lance':
      return (
        <>
          {/* Floating bone-wisp spark */}
          <path
            d="M23 20.5 L25.5 22.5 L23 24.5 L20.5 22.5 Z"
            fill="#FDA4AF"
          />
          <g transform="translate(16 16) rotate(-45)">
            {/* Spectral wake */}
            <line
              x1="-14"
              y1="0"
              x2="-6"
              y2="0"
              stroke="#FB7185"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.6"
            />
            {/* Faceted crimson-ivory crystal javelin with twin bone barbs */}
            <path
              d="M13 0 L2.2 -3.3 L-4.5 -6.2 L-2.6 -2 L-10.6 0 L-2.6 2 L-4.5 6.2 L2.2 3.3 Z"
              fill="#F43F5E"
              stroke="#FFE4E6"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            {/* Razor white-rose crystal core vein */}
            <path d="M12.2 0 L1.5 -1.4 L-8.6 0 L1.5 1.4 Z" fill="#FFFFFF" />
          </g>
        </>
      );

    case 'drill':
      return (
        <g transform="translate(16 16) rotate(-45)">
          {/* Spiral brass boring auger */}
          <path
            d="M12 0 L-5 -5.4 L-8.5 -3.6 L-8.5 3.6 L-5 5.4 Z"
            fill="#D97706"
            stroke="#FEF3C7"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <path
            d="M-3 -4.6 L1 -2.8 M0.5 -3.4 L4.5 -1.8 M4 -2.2 L7.5 -0.9 M-3 4.6 L1 2.8 M0.5 3.4 L4.5 1.8"
            stroke="#451A03"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <polygon points="12.5,0 6.8,-2.2 6.8,2.2" fill="#F8FAFC" />
        </g>
      );

    case 'bolas':
      return (
        <g transform="translate(16 16)">
          {/* Taut steel cutter wire */}
          <line x1="-9.5" y1="8" x2="9.5" y2="-8" stroke="#E2E8F0" strokeWidth="2.1" strokeLinecap="round" />
          <line x1="-9.5" y1="8" x2="9.5" y2="-8" stroke="#38BDF8" strokeWidth="0.9" strokeLinecap="round" />
          {/* Twin spinning brass weights */}
          <circle cx="-9.5" cy="8" r="4.2" fill="#D4A048" stroke="#FEF3C7" strokeWidth="1" />
          <circle cx="9.5" cy="-8" r="4.2" fill="#D4A048" stroke="#FEF3C7" strokeWidth="1" />
          <circle cx="-9.5" cy="8" r="1.4" fill="#0F172A" />
          <circle cx="9.5" cy="-8" r="1.4" fill="#0F172A" />
        </g>
      );

    case 'beam':
      return (
        <g>
          {/* Carbon-arc searchlight outer glare & razor beam */}
          <line x1="5" y1="27" x2="27" y2="5" stroke="#F59E0B" strokeWidth="6.5" strokeLinecap="round" opacity="0.45" />
          <line x1="5" y1="27" x2="27" y2="5" stroke="#FEF08A" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="5" y1="27" x2="27" y2="5" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="8" cy="24" r="3.4" fill="#D4A048" stroke="#FFFBEB" strokeWidth="1" />
          <polygon points="26,2.5 27.2,5.8 30.5,7 27.2,8.2 26,11.5 24.8,8.2 21.5,7 24.8,5.8" fill="#FFFFFF" />
        </g>
      );

    case 'orbital':
      return (
        <g transform="translate(16 16)">
          <circle cx="0" cy="0" r="10.2" fill="none" stroke="#F5B041" strokeWidth="1.2" strokeDasharray="3 2.5" opacity="0.7" />
          {/* Clockwork flywheel escort gear */}
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <rect
              key={deg}
              x="-1.3"
              y="-8.4"
              width="2.6"
              height="3.2"
              rx="0.6"
              fill="#D4A048"
              transform={`rotate(${deg})`}
            />
          ))}
          <circle cx="0" cy="0" r="6" fill="#334155" stroke="#FEF3C7" strokeWidth="1.2" />
          <circle cx="0" cy="0" r="2.4" fill="#FDE047" />
        </g>
      );

    case 'siren':
      return (
        <g>
          {/* Target crosshair reticle */}
          <circle cx="16" cy="21" r="7.2" fill="none" stroke="#FB923C" strokeWidth="1.4" strokeDasharray="3 2" />
          <path d="M16 12 V29 M7 21 H25" stroke="#F5B041" strokeWidth="1.1" opacity="0.8" />
          {/* Falling whistling brass bomb */}
          <path
            d="M16 19 C13 15, 13 9, 16 4 C19 9, 19 15, 16 19 Z"
            fill="#F97316"
            stroke="#FEF3C7"
            strokeWidth="1"
          />
          <path d="M13 7 L11 4.5 H21 L19 7 Z" fill="#D4A048" />
          <circle cx="16" cy="21" r="2.1" fill="#FEF08A" />
        </g>
      );

    case 'chaff':
      return (
        <g transform="translate(16 16) rotate(-35)">
          {/* Wide brass-emerald propwash crescent wave */}
          <path
            d="M-4 -11.5 Q9.5 -7 10.5 0 Q9.5 7 -4 11.5 Q3 5 3 0 Q3 -5 -4 -11.5 Z"
            fill="#34D399"
            stroke="#FEF3C7"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <circle cx="-5.5" cy="-4.5" r="1.4" fill="#FDE047" />
          <circle cx="-7.5" cy="0.5" r="1.6" fill="#A7F3D0" />
          <circle cx="-5.5" cy="5.5" r="1.4" fill="#FDE047" />
        </g>
      );
  }
}

export function ProjectileIcon({
  type,
  size = 28,
  framed = true,
  className = '',
}: ProjectileIconProps) {
  const svg = (
    <svg
      width={framed ? Math.round(size * 0.78) : size}
      height={framed ? Math.round(size * 0.78) : size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={framed ? 'shrink-0' : `shrink-0 ${className}`}
    >
      {renderProjectileGlyph(type)}
    </svg>
  );

  if (!framed) return svg;

  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center rounded-md border shrink-0 ${FRAME_STYLES[type]} ${className}`}
    >
      {svg}
    </span>
  );
}
