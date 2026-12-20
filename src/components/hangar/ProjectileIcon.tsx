import { useId } from 'react';
import type { ProjectileArchetype } from '../../game/types';

interface ProjectileIconProps {
  type: ProjectileArchetype;
  size?: number;
  framed?: boolean;
  className?: string;
}

const FRAME_STYLES: Record<ProjectileArchetype, string> = {
  rivet:
    'bg-gradient-to-br from-[#2B2418] via-[#1C1812] to-[#110E0A] border-[#D4A048]/65 shadow-[inset_0_1px_0_rgba(254,243,199,0.22)]',
  flak:
    'bg-gradient-to-br from-[#2D1F16] via-[#1E1612] to-[#120D0A] border-amber-400/60 shadow-[inset_0_1px_0_rgba(254,240,138,0.2)]',
  flare:
    'bg-gradient-to-br from-[#301912] via-[#21130E] to-[#140B08] border-orange-400/65 shadow-[inset_0_1px_0_rgba(254,215,170,0.24)]',
  arc:
    'bg-gradient-to-br from-[#10263D] via-[#0D1C2D] to-[#08121D] border-sky-400/65 shadow-[inset_0_1px_0_rgba(186,230,253,0.24)]',
  ball_lightning:
    'bg-gradient-to-br from-[#0F2B47] via-[#0C1E33] to-[#07111F] border-cyan-300/70 shadow-[inset_0_1px_0_rgba(186,230,253,0.3)]',
  sawtooth:
    'bg-gradient-to-br from-[#232B3A] via-[#171E2A] to-[#0F141D] border-slate-300/60 shadow-[inset_0_1px_0_rgba(241,245,249,0.24)]',
  napalm:
    'bg-gradient-to-br from-[#321515] via-[#221111] to-[#140A0A] border-red-400/65 shadow-[inset_0_1px_0_rgba(254,202,202,0.22)]',
  glaive:
    'bg-gradient-to-br from-[#2C2414] via-[#1E1910] to-[#120F0A] border-yellow-400/60 shadow-[inset_0_1px_0_rgba(254,249,195,0.24)]',
  mine:
    'bg-gradient-to-br from-[#24242C] via-[#1A1A20] to-[#101014] border-amber-400/60 shadow-[inset_0_1px_0_rgba(253,230,138,0.2)]',
  vortex:
    'bg-gradient-to-br from-[#0F2438] via-[#0C1B2A] to-[#07111C] border-cyan-400/65 shadow-[inset_0_1px_0_rgba(165,243,252,0.24)]',
  mortar:
    'bg-gradient-to-br from-[#2E1A12] via-[#20130E] to-[#130B08] border-orange-500/65 shadow-[inset_0_1px_0_rgba(254,215,170,0.22)]',
  soul_lance:
    'bg-gradient-to-br from-[#311522] via-[#221019] to-[#140A0F] border-rose-400/65 shadow-[inset_0_1px_0_rgba(255,228,230,0.24)]',
  hoarfrost: 'bg-[#0C1D2A] border-cyan-300/60',
  cryo_spire: 'bg-[#0B1B28] border-sky-300/60',
  glacial_pincer: 'bg-[#0D1E2D] border-cyan-200/60',
  vitriol: 'bg-[#122214] border-lime-400/55',
  caustic_bellows: 'bg-[#112316] border-emerald-400/55',
  blight_wasp: 'bg-[#172212] border-lime-300/60',
  bolas: 'bg-[#151D26] border-slate-300/50',
  beam:
    'bg-gradient-to-br from-[#302A13] via-[#211D0E] to-[#141108] border-yellow-300/65 shadow-[inset_0_1px_0_rgba(254,249,195,0.26)]',
  orbital: 'bg-[#1D1B14] border-[#F5B041]/55',
  siren:
    'bg-gradient-to-br from-[#311A15] via-[#221310] to-[#140B09] border-orange-400/65 shadow-[inset_0_1px_0_rgba(254,215,170,0.22)]',
  chaff:
    'bg-gradient-to-br from-[#142B24] via-[#0F1F1A] to-[#091310] border-emerald-400/65 shadow-[inset_0_1px_0_rgba(167,243,208,0.24)]',
};

interface ProjGradIds {
  brass: string;
  steel: string;
  darkSteel: string;
  crimson: string;
  amber: string;
  cyan: string;
  rose: string;
  emerald: string;
  basalt: string;
  mineGlobe: string;
}

function renderProjectileGlyph(type: ProjectileArchetype, g: ProjGradIds) {
  switch (type) {
    case 'rivet':
      return (
        <>
          {/* Ballistic Mach speed needles */}
          <path
            d="M4 24.5 L10 18.5 M7.5 27.5 L12.5 22.5"
            stroke="#FDE047"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.72"
          />
          <path
            d="M5.5 23 L9.5 19"
            stroke="#FFFBEB"
            strokeWidth="0.9"
            strokeLinecap="round"
            opacity="0.9"
          />
          {/* Machined brass rail-spike angled up-right */}
          <g transform="translate(16.5 15.5) rotate(-45)">
            <path
              d="M12.2 0 L4.6 -3.6 L-5.6 -2.8 L-8.8 -5.4 L-8.8 5.4 L-5.6 2.8 L4.6 3.6 Z"
              fill={`url(#${g.brass})`}
              stroke="#16121A"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            {/* Chamfered polished-steel armor-piercing nose */}
            <path
              d="M11.6 0 L4.4 -3.0 L6.0 0 L4.4 3.0 Z"
              fill={`url(#${g.steel})`}
              stroke="#16121A"
              strokeWidth="0.6"
              strokeLinejoin="round"
            />
            {/* Crimson lacquer velocity collar + brass rivet */}
            <rect x="-4.8" y="-2.7" width="2.2" height="5.4" fill={`url(#${g.crimson})`} />
            <rect x="-7.4" y="-3.6" width="1.9" height="7.2" fill="#78350F" />
            <circle cx="-1.2" cy="-1.2" r="0.65" fill="#FEF9C3" />
            <circle cx="-1.2" cy="1.2" r="0.65" fill="#78350F" />
            {/* Specular top ridge */}
            <line x1="-2.2" y1="-1.3" x2="8.8" y2="-0.5" stroke="#FFFBEB" strokeWidth="0.95" strokeLinecap="round" opacity="0.88" />
          </g>
        </>
      );

    case 'flak':
      return (
        <>
          {/* Shrapnel airburst burst needles */}
          <path
            d="M24.2 6.8 L28 3 M26.4 11.8 L30 11 M19.8 5.2 L20.6 1.8"
            stroke="#FBBF24"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="27.2" cy="7.5" r="1.1" fill="#FEF9C3" />
          <g transform="translate(14.5 17.5) rotate(-45)">
            {/* Cast-iron riveted artillery shell body */}
            <path
              d="M11 0 Q6.8 -5.6 1 -5.6 L-7.8 -5.0 L-9 -3.2 L-9 3.2 L-7.8 5.0 L1 5.6 Q6.8 5.6 11 0 Z"
              fill={`url(#${g.darkSteel})`}
              stroke="#16121A"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            {/* Specular shell cheek */}
            <path d="M8 -2.1 Q3 -4.2 -6.5 -3.6" fill="none" stroke="#CBD5E1" strokeWidth="0.9" strokeLinecap="round" opacity="0.6" />
            {/* Machined brass driving band with rivets */}
            <rect x="-3.6" y="-5.2" width="4.1" height="10.4" fill={`url(#${g.brass})`} stroke="#16121A" strokeWidth="0.6" />
            <circle cx="-1.5" cy="-2.6" r="0.7" fill="#FEF9C3" />
            <circle cx="-1.5" cy="2.6" r="0.7" fill="#78350F" />
            {/* Crimson airburst nose cone */}
            <path d="M7.2 -3.3 L3.4 -4.8 L3.4 4.8 L7.2 3.3 Z" fill={`url(#${g.crimson})`} />
            {/* Sputtering gold-ivory rear fuse spark */}
            <circle cx="-10" cy="0" r="2.6" fill="#F97316" opacity="0.85" />
            <circle cx="-10" cy="0" r="1.4" fill="#FFFBEB" />
          </g>
        </>
      );

    case 'flare':
      return (
        <>
          <g transform="translate(15.5 16.5) rotate(-45)">
            {/* Layered magnesium flame comet plume */}
            <path d="M-5.5 -4.4 L-16.2 0 L-5.5 4.4 Z" fill="#DC2626" opacity="0.82" />
            <path d="M-5.5 -3.0 L-13.2 0 L-5.5 3.0 Z" fill={`url(#${g.amber})`} />
            <path d="M-5.5 -1.6 L-9.6 0 L-5.5 1.6 Z" fill="#FEF9C3" />
            {/* Machined brass tail fins */}
            <path
              d="M-3 -3.1 L-8.6 -6.8 L-6.2 -1.8 L-6.2 1.8 L-8.6 6.8 L-3 3.1 Z"
              fill={`url(#${g.brass})`}
              stroke="#16121A"
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            {/* Phosphor rocket casing */}
            <path
              d="M11 0 Q5.8 -4.0 -2.8 -3.4 L-6.6 -2.6 L-6.6 2.6 L-2.8 3.4 Q5.8 4.0 11 0 Z"
              fill={`url(#${g.amber})`}
              stroke="#16121A"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Crimson collar stripe */}
            <rect x="-2.2" y="-3.2" width="2.4" height="6.4" fill={`url(#${g.crimson})`} />
            {/* Incandescent magnesium nose + 4-point star flare */}
            <ellipse cx="4.8" cy="0" rx="4.4" ry="2.0" fill="#FFFBEB" />
            <polygon
              points="12.5,0 9.4,-1.0 8.2,-4.0 7.0,-1.0 4.2,0 7.0,1.0 8.2,4.0 9.4,1.0"
              fill="#FFFFFF"
            />
          </g>
        </>
      );

    case 'arc':
      return (
        <>
          {/* Deep cobalt ink backing for crisp contrast */}
          <path
            d="M25.5 4.5 L14.5 12.5 L19.2 14.2 L8.2 23.5 L11.5 24.2 L5.5 28"
            fill="none"
            stroke="#082F49"
            strokeWidth="6.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.7"
          />
          {/* Electric plasma halo */}
          <path
            d="M25.5 4.5 L14.5 12.5 L19.2 14.2 L8.2 23.5 L11.5 24.2 L5.5 28"
            fill="none"
            stroke="#0EA5E9"
            strokeWidth="4.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.55"
          />
          {/* Twin crackling side forks */}
          <path
            d="M15.5 13 L23.5 16.5 L26.8 21.5 M12.5 18.8 L6.8 16 L4.2 11.8"
            fill="none"
            stroke="#7DD3FC"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Main jagged lightning bolt */}
          <path
            d="M25.5 4.5 L14.5 12.5 L19.2 14.2 L8.2 23.5 L11.5 24.2 L5.5 28"
            fill="none"
            stroke={`url(#${g.cyan})`}
            strokeWidth="2.9"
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
          {/* Blazing 4-point spearpoint corona */}
          <polygon
            points="25.5,0.8 26.6,3.4 29.2,4.5 26.6,5.6 25.5,8.2 24.4,5.6 21.8,4.5 24.4,3.4"
            fill="#FFFFFF"
          />
        </>
      );

    case 'ball_lightning':
      return (
        <>
          {/* Outer storm corona */}
          <circle cx="16" cy="16" r="11.5" fill="#0EA5E9" opacity="0.24" />
          <circle
            cx="16"
            cy="16"
            r="9.2"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="1.4"
            strokeDasharray="3 2.5"
            opacity="0.82"
          />
          {/* Crackling radial plasma forks */}
          <path
            d="M16 4 L14.8 8 L17.2 9.5 M27.5 13.5 L23.5 14.8 L22 17 M16 28 L17.3 23.8 L14.8 22.3 M4.5 18.5 L8.5 17.2 L10 14.8"
            fill="none"
            stroke="#BAE6FD"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Core electric sphere */}
          <circle
            cx="16"
            cy="16"
            r="6.2"
            fill={`url(#${g.cyan})`}
            stroke="#082F49"
            strokeWidth="1.3"
          />
          <circle cx="16" cy="16" r="3.1" fill="#F0F9FF" />
        </>
      );

    case 'sawtooth':
      return (
        <g transform="translate(16 16)">
          {/* Subtle high-RPM crimson-amber spin blur arcs */}
          <path
            d="M-9.5 -9.5 A13.2 13.2 0 0 1 9.5 -9.5 M9.5 9.5 A13.2 13.2 0 0 1 -9.5 9.5"
            fill="none"
            stroke="#FB923C"
            strokeWidth="1.35"
            strokeLinecap="round"
            opacity="0.72"
          />
          {/* 8-tooth forward-raked brushed-steel ripper buzzsaw */}
          <path
            d="M0,-12.5 L3.2,-8.0 L8.8,-8.8 L8.0,-3.2 L12.5,0 L8.0,3.2 L8.8,8.8 L3.2,8.0 L0,12.5 L-3.2,8.0 L-8.8,8.8 L-8.0,3.2 L-12.5,0 L-8.0,-3.2 L-8.8,-8.8 L-3.2,-8.0 Z"
            fill={`url(#${g.steel})`}
            stroke="#16121A"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          {/* Machined steel inner bevel & crimson blade collar */}
          <circle cx="0" cy="0" r="7.5" fill="none" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.78" />
          <circle cx="0" cy="0" r="5.6" fill="none" stroke="#DC2626" strokeWidth="1.15" opacity="0.85" />
          {/* 3 dark vented cooling holes */}
          <circle cx="0" cy="-5.5" r="1.35" fill="#16121A" />
          <circle cx="4.8" cy="2.8" r="1.35" fill="#16121A" />
          <circle cx="-4.8" cy="2.8" r="1.35" fill="#16121A" />
          {/* Antique brass riveted center arbor */}
          <circle cx="0" cy="0" r="3.6" fill={`url(#${g.brass})`} stroke="#16121A" strokeWidth="0.95" />
          <circle cx="0" cy="0" r="1.3" fill="#16121A" />
        </g>
      );

    case 'napalm':
      return (
        <>
          <g transform="translate(15 17) rotate(-35)">
            {/* Pressurized crimson-brass fuel drum */}
            <rect
              x="-9"
              y="-6.0"
              width="18"
              height="12.0"
              rx="3.2"
              fill={`url(#${g.crimson})`}
              stroke="#16121A"
              strokeWidth="1.3"
            />
            {/* Glass sight-window with sloshing molten orange-gold fuel */}
            <rect x="-4.6" y="-4.3" width="9.2" height="8.6" rx="1.7" fill="#451A03" stroke="#16121A" strokeWidth="0.65" />
            <rect x="-4.0" y="-3.6" width="8.0" height="7.2" rx="1.2" fill={`url(#${g.amber})`} />
            <rect x="-3.2" y="-2.9" width="6.4" height="2.0" rx="0.8" fill="#FEF9C3" opacity="0.92" />
            {/* Riveted brass end-caps */}
            <rect x="-8.4" y="-6.0" width="3.2" height="12.0" rx="0.8" fill={`url(#${g.brass})`} stroke="#16121A" strokeWidth="0.7" />
            <rect x="5.2" y="-6.0" width="3.2" height="12.0" rx="0.8" fill={`url(#${g.brass})`} stroke="#16121A" strokeWidth="0.7" />
            <circle cx="-6.8" cy="-3.2" r="0.65" fill="#FEF9C3" />
            <circle cx="6.8" cy="-3.2" r="0.65" fill="#FEF9C3" />
            <circle cx="-6.8" cy="3.2" r="0.65" fill="#78350F" />
            <circle cx="6.8" cy="3.2" r="0.65" fill="#78350F" />
            {/* Live ignited nozzle wick flame */}
            <path d="M8.6 -2.2 Q13.4 -4.2 15.2 0 Q13.4 4.2 8.6 2.2 Z" fill={`url(#${g.amber})`} stroke="#16121A" strokeWidth="0.75" />
            <ellipse cx="10.8" cy="0" rx="2.2" ry="1.2" fill="#FFFBEB" />
          </g>
        </>
      );

    case 'glaive':
      return (
        <g transform="translate(16 16)">
          {/* Blazing golden return-cut rotation sweep arcs */}
          <path
            d="M-11.2 -6.2 A12.8 12.8 0 0 1 6.2 -11.2 M11.2 6.2 A12.8 12.8 0 0 1 -6.2 11.2"
            fill="none"
            stroke="#FDE047"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.82"
          />
          {/* 3-blade curved aerodynamic brass propeller-boomerang */}
          {[0, 120, 240].map((deg) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <path
                d="M3.2 -1.2 Q10.4 -4.8 12.4 2.8 Q6.4 5.2 2.4 2.3 Z"
                fill={`url(#${g.brass})`}
                stroke="#16121A"
                strokeWidth="1.15"
                strokeLinejoin="round"
              />
              {/* Gleaming ivory cutting leading edge */}
              <path
                d="M4.2 -1.2 Q9.8 -3.2 11.4 2.0"
                fill="none"
                stroke="#FFFBEB"
                strokeWidth="1.0"
                strokeLinecap="round"
              />
            </g>
          ))}
          {/* Central blued-steel gyro bearing with brass rim */}
          <circle cx="0" cy="0" r="4.1" fill={`url(#${g.darkSteel})`} stroke="#16121A" strokeWidth="1.1" />
          <circle cx="0" cy="0" r="3.2" fill="none" stroke={`url(#${g.brass})`} strokeWidth="1.15" />
          <circle cx="0" cy="0" r="1.45" fill="#FEF9C3" />
        </g>
      );

    case 'mine':
      return (
        <g transform="translate(16 16)">
          {/* 6 conical riveted brass Hertz-horn contact spikes */}
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <path
              key={deg}
              transform={`rotate(${deg})`}
              d="M-2.2 -6.6 L0 -12.8 L2.2 -6.6 Z"
              fill={`url(#${g.brass})`}
              stroke="#16121A"
              strokeWidth="0.95"
              strokeLinejoin="round"
            />
          ))}
          {/* Dark-inked radial cast-iron mine sphere */}
          <circle cx="0" cy="0" r="7.8" fill={`url(#${g.mineGlobe})`} stroke="#16121A" strokeWidth="1.35" />
          {/* Equatorial riveted brass seam belt */}
          <path d="M-7.1 0 H7.1" stroke={`url(#${g.brass})`} strokeWidth="1.8" />
          <circle cx="-4.8" cy="-3.4" r="0.7" fill="#FDE68A" />
          <circle cx="4.8" cy="-3.4" r="0.7" fill="#FDE68A" />
          <circle cx="-4.8" cy="3.4" r="0.7" fill="#92400E" />
          <circle cx="4.8" cy="3.4" r="0.7" fill="#92400E" />
          {/* Recessed pulsing crimson-vermilion proximity lamp */}
          <circle cx="0" cy="0" r="3.6" fill="#0F172A" stroke={`url(#${g.brass})`} strokeWidth="0.95" />
          <circle cx="0" cy="0" r="2.3" fill={`url(#${g.crimson})`} />
          <circle cx="-0.6" cy="-0.6" r="0.9" fill="#FFFBEB" />
        </g>
      );

    case 'vortex':
      return (
        <g transform="translate(16 16)">
          {/* Outer inward magnetic pull arcs */}
          <path
            d="M-12 -3.8 A12.5 12.5 0 0 1 -3.8 -12 M12 3.8 A12.5 12.5 0 0 1 3.8 12"
            fill="none"
            stroke="#7DD3FC"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {/* Back tilted brass Faraday gimbal ring */}
          <ellipse
            cx="0"
            cy="0"
            rx="10.6"
            ry="4.2"
            transform="rotate(35)"
            fill="none"
            stroke="#16121A"
            strokeWidth="2.8"
          />
          <ellipse
            cx="0"
            cy="0"
            rx="10.6"
            ry="4.2"
            transform="rotate(35)"
            fill="none"
            stroke={`url(#${g.brass})`}
            strokeWidth="1.65"
          />
          {/* Deep cobalt singularity core */}
          <circle cx="0" cy="0" r="6.4" fill={`url(#${g.cyan})`} stroke="#16121A" strokeWidth="1.2" />
          <circle cx="0" cy="0" r="4.0" fill="#0C4A6E" />
          {/* Front tilted brass Faraday gimbal ring */}
          <ellipse
            cx="0"
            cy="0"
            rx="10.6"
            ry="4.2"
            transform="rotate(-35)"
            fill="none"
            stroke="#16121A"
            strokeWidth="2.7"
          />
          <ellipse
            cx="0"
            cy="0"
            rx="10.6"
            ry="4.2"
            transform="rotate(-35)"
            fill="none"
            stroke="#FDE68A"
            strokeWidth="1.5"
          />
          {/* Blazing electric dynamo core */}
          <circle cx="0" cy="0" r="2.7" fill="#E0F2FE" />
          <circle cx="-0.6" cy="-0.6" r="1.1" fill="#FFFFFF" />
        </g>
      );

    case 'mortar':
      return (
        <g transform="translate(16 16)">
          {/* Flying molten slag embers */}
          <circle cx="-9.8" cy="-8.8" r="1.8" fill="#F97316" stroke="#16121A" strokeWidth="0.6" />
          <circle cx="10.2" cy="-7.4" r="1.6" fill="#FDE047" stroke="#16121A" strokeWidth="0.55" />
          <circle cx="8.8" cy="9.4" r="1.5" fill="#FB923C" stroke="#16121A" strokeWidth="0.55" />
          {/* Craggy dark-inked volcanic basalt crucible bomb */}
          <polygon
            points="0,-10.2 7.2,-7.0 10.0,-0.5 7.5,6.8 0.6,10.0 -7.0,7.4 -10.0,0.4 -7.2,-6.8"
            fill={`url(#${g.basalt})`}
            stroke="#16121A"
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          {/* Incandescent branching magma fissures */}
          <path
            d="M0 0 L6.4 -4.8 M0 0 L-6.8 -3.0 M0 0 L-2.0 7.4 M0 0 L6.6 3.8"
            stroke="#F97316"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M0 0 L5.8 -4.4 M0 0 L-6.1 -2.7 M0 0 L-1.8 6.6 M0 0 L5.9 3.4"
            stroke="#FEF08A"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          {/* White-hot furnace heart */}
          <circle cx="0" cy="0" r="3.9" fill="#F97316" />
          <circle cx="0" cy="0" r="2.1" fill="#FFFBEB" />
        </g>
      );

    case 'soul_lance':
      return (
        <>
          {/* Orbiting ethereal bone-wisp diamond */}
          <path
            d="M23.5 20.2 L26.2 22.8 L23.5 25.4 L20.8 22.8 Z"
            fill={`url(#${g.rose})`}
            stroke="#16121A"
            strokeWidth="0.85"
          />
          <g transform="translate(16 16) rotate(-45)">
            {/* Spectral crimson-ivory wake */}
            <line
              x1="-14.5"
              y1="0"
              x2="-6"
              y2="0"
              stroke="#FB7185"
              strokeWidth="2.8"
              strokeLinecap="round"
              opacity="0.7"
            />
            <line
              x1="-12.5"
              y1="0"
              x2="-6"
              y2="0"
              stroke="#FFF1F2"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            {/* Cathedral-faceted crimson-ivory crystal javelin with twin bone barbs */}
            <path
              d="M13.5 0 L2.4 -3.6 L-4.8 -6.6 L-2.8 -2.1 L-10.8 0 L-2.8 2.1 L-4.8 6.6 L2.4 3.6 Z"
              fill={`url(#${g.rose})`}
              stroke="#16121A"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            {/* Upper bright specular crystal facet */}
            <path d="M12.6 0 L2.2 -3.0 L-3.6 -5.0 L-2.2 -1.4 L-8.5 0 Z" fill="#FECDD3" opacity="0.55" />
            {/* Machined antique-brass reliquary collar hilt */}
            <rect x="-4.4" y="-2.5" width="2.1" height="5.0" rx="0.5" fill={`url(#${g.brass})`} stroke="#16121A" strokeWidth="0.65" />
            {/* Razor white-rose crystal core vein */}
            <path d="M12.2 0 L1.8 -1.4 L-8.6 0 L1.8 1.4 Z" fill="#FFFFFF" />
          </g>
        </>
      );

    case 'hoarfrost':
      return (
        <>
          {/* Shimmering frost wake motes */}
          <path d="M5 24 L8.5 20.5 M8 27 L11 24" stroke="#67E8F9" strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
          <polygon points="24,20 25.5,22 24,24 22.5,22" fill="#CFFAFE" />
          <g transform="translate(16 16) rotate(-45)">
            {/* Faceted translucent glacial crystal icicle lance */}
            <path
              d="M13 0 L4.5 -4.2 L-5.5 -2.8 L-11 0 L-5.5 2.8 L4.5 4.2 Z"
              fill="#0EA5E9"
              stroke="#E0F2FE"
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            {/* Upper specular frost bevel */}
            <path d="M12.5 0 L4.2 -3.4 L-8.5 0 Z" fill="#67E8F9" />
            {/* Crystalline white core vein */}
            <path d="M11.5 0 L3.5 -1.3 L-7 0 L3.5 1.3 Z" fill="#FFFFFF" />
            {/* Machined brass cryogenic collar */}
            <rect x="-5.2" y="-3.2" width="2.2" height="6.4" rx="0.6" fill="#D4A048" stroke="#FEF3C7" strokeWidth="0.6" />
          </g>
        </>
      );

    case 'cryo_spire':
      return (
        <g transform="translate(16 16)">
          {/* Outer hexagonal permafrost frost ring */}
          <polygon
            points="0,-12.5 10.8,-6.2 10.8,6.2 0,12.5 -10.8,6.2 -10.8,-6.2"
            fill="none"
            stroke="#67E8F9"
            strokeWidth="1.15"
            strokeDasharray="3.2 2.1"
            opacity="0.82"
          />
          {/* Radial brass & ice stabilizing fins */}
          {[0, 120, 240].map((deg) => (
            <path
              key={deg}
              transform={`rotate(${deg})`}
              d="M-1.8 -5.5 L0 -11.5 L1.8 -5.5 Z"
              fill="#38BDF8"
              stroke="#E0F2FE"
              strokeWidth="0.7"
            />
          ))}
          {/* Brass condenser collar */}
          <polygon
            points="0,-6.8 5.9,-3.4 5.9,3.4 0,6.8 -5.9,3.4 -5.9,-3.4"
            fill="#0C4A6E"
            stroke="#D4A048"
            strokeWidth="1.45"
          />
          {/* Glowing liquid-nitrogen crystal core */}
          <polygon points="0,-4 3.4,0 0,4 -3.4,0" fill="#A5F3FC" />
          <circle cx="0" cy="0" r="1.6" fill="#FFFFFF" />
        </g>
      );

    case 'glacial_pincer':
      return (
        <g transform="translate(16 16)">
          {/* Focal clap spark where twin blades converge */}
          <polygon
            points="0,-13 1.4,-9.8 4.6,-8.4 1.4,-7 0,-3.8 -1.4,-7 -4.6,-8.4 -1.4,-9.8"
            fill="#FFFFFF"
          />
          {/* Left inward-curving glacial scythe blade */}
          <path
            d="M-3.5 10.5 C-11.5 6.5, -13.2 -4, -3.5 -9.5 C-7.5 -3.5, -6.5 4, -1.5 8 Z"
            fill="#38BDF8"
            stroke="#E0F2FE"
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          {/* Right inward-curving glacial scythe blade */}
          <path
            d="M3.5 10.5 C11.5 6.5, 13.2 -4, 3.5 -9.5 C7.5 -3.5, 6.5 4, 1.5 8 Z"
            fill="#38BDF8"
            stroke="#E0F2FE"
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          {/* Frost specular edge arcs */}
          <path d="M-9.2 1.2 C-9.5 -2.8, -7.2 -6, -4.2 -8" fill="none" stroke="#FFFFFF" strokeWidth="1.1" strokeLinecap="round" />
          <path d="M9.2 1.2 C9.5 -2.8, 7.2 -6, 4.2 -8" fill="none" stroke="#FFFFFF" strokeWidth="1.1" strokeLinecap="round" />
          {/* Twin brass mount rivets */}
          <circle cx="-3" cy="9.2" r="1.5" fill="#D4A048" />
          <circle cx="3" cy="9.2" r="1.5" fill="#D4A048" />
        </g>
      );

    case 'vitriol':
      return (
        <>
          {/* Bubbling acid splatter droplets */}
          <circle cx="25.5" cy="7.5" r="1.7" fill="#A3E635" />
          <circle cx="27" cy="13" r="1.1" fill="#D9F99D" />
          <circle cx="7" cy="24.5" r="1.3" fill="#4ADE80" opacity="0.8" />
          <g transform="translate(15.5 16.5) rotate(-42)">
            {/* Glass pressurized acid ampoule capsule */}
            <rect
              x="-8.5"
              y="-5.2"
              width="17"
              height="10.4"
              rx="5.2"
              fill="#14532D"
              stroke="#BEF264"
              strokeWidth="1.15"
            />
            {/* Glowing chartreuse liquid vitriol core */}
            <rect x="-5.5" y="-3.5" width="11" height="7" rx="3.5" fill="#65A30D" />
            <ellipse cx="0.5" cy="-1.2" rx="4.4" ry="1.5" fill="#ECFCCB" opacity="0.9" />
            {/* Internal fizz bubbles */}
            <circle cx="-2.4" cy="1.1" r="1.1" fill="#D9F99D" />
            <circle cx="2.5" cy="0.8" r="0.85" fill="#FFFFFF" />
            {/* Brass crimp end caps */}
            <rect x="-8.5" y="-4.5" width="2.6" height="9" rx="1" fill="#D4A048" stroke="#FEF3C7" strokeWidth="0.6" />
            <rect x="5.9" y="-4.5" width="2.6" height="9" rx="1" fill="#D4A048" stroke="#FEF3C7" strokeWidth="0.6" />
          </g>
        </>
      );

    case 'caustic_bellows':
      return (
        <g transform="translate(16 16)">
          {/* Billowing emerald-lime corrosive vapor plumes */}
          <circle cx="0" cy="-4.5" r="6.8" fill="#15803D" opacity="0.85" />
          <circle cx="-6" cy="-1.2" r="5.6" fill="#22C55E" opacity="0.85" />
          <circle cx="6.2" cy="-1.2" r="5.6" fill="#4ADE80" opacity="0.85" />
          <circle cx="0" cy="-6" r="4.6" fill="#A3E635" opacity="0.92" />
          {/* Rising acid fume wisps & bubbles */}
          <circle cx="-4.2" cy="-5.2" r="1.6" fill="#ECFCCB" />
          <circle cx="4.8" cy="-4.5" r="1.3" fill="#D9F99D" />
          <circle cx="0.6" cy="-8.8" r="1.1" fill="#FFFFFF" />
          {/* Ribbed brass nozzle bellows at bottom */}
          <path
            d="M-5.5 10.5 L-3.6 3.5 H3.6 L5.5 10.5 Z"
            fill="#B45309"
            stroke="#FDE68A"
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          <line x1="-4.4" y1="6.8" x2="4.4" y2="6.8" stroke="#FEF3C7" strokeWidth="1" />
        </g>
      );

    case 'blight_wasp':
      return (
        <g transform="translate(16 16) rotate(-40)">
          {/* Translucent gossamer clockwork wings */}
          <ellipse cx="-1" cy="-6.2" rx="4.2" ry="6.2" transform="rotate(-18 -1 -6.2)" fill="#D9F99D" opacity="0.72" stroke="#ECFCCB" strokeWidth="0.8" />
          <ellipse cx="-1" cy="6.2" rx="4.2" ry="6.2" transform="rotate(18 -1 6.2)" fill="#D9F99D" opacity="0.72" stroke="#ECFCCB" strokeWidth="0.8" />
          {/* Segmented brass-and-acid hornet body */}
          <ellipse cx="4.5" cy="0" rx="3.4" ry="2.4" fill="#D4A048" stroke="#FEF3C7" strokeWidth="0.8" />
          <ellipse cx="-3.6" cy="0" rx="5.6" ry="3.2" fill="#166534" stroke="#A3E635" strokeWidth="1" />
          {/* Glowing venom stripes */}
          <line x1="-1.5" y1="-2.7" x2="-1.5" y2="2.7" stroke="#BEF264" strokeWidth="1.5" />
          <line x1="-5.2" y1="-2.5" x2="-5.2" y2="2.5" stroke="#BEF264" strokeWidth="1.5" />
          {/* Razor acid stinger & bright optic */}
          <path d="M-9 0 L-12.5 -1.1 L-12.5 1.1 Z" fill="#ECFCCB" />
          <circle cx="6.2" cy="-0.9" r="1.1" fill="#A3E635" />
          <circle cx="6.2" cy="0.9" r="1.1" fill="#A3E635" />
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
          {/* Carbon-arc searchlight outer glare & razor optical shaft */}
          <line x1="7" y1="25" x2="26.5" y2="5.5" stroke="#F59E0B" strokeWidth="7.4" strokeLinecap="round" opacity="0.46" />
          <line x1="7" y1="25" x2="26.5" y2="5.5" stroke="#FEF08A" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="7" y1="25" x2="26.5" y2="5.5" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
          {/* Machined brass Fresnel searchlight parabolic projector */}
          <g transform="translate(8 24) rotate(-45)">
            <path
              d="M-3.6 -3.8 L2.2 -4.8 L2.2 4.8 L-3.6 3.8 Z"
              fill={`url(#${g.brass})`}
              stroke="#16121A"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <ellipse cx="2.2" cy="0" rx="1.4" ry="4.4" fill="#FFFBEB" stroke="#16121A" strokeWidth="0.7" />
          </g>
          {/* Anamorphic 4-point optical diffraction cross-star & Fresnel ring */}
          <circle cx="25.5" cy="6.5" r="3.4" fill="none" stroke="#F5B041" strokeWidth="1" opacity="0.8" />
          <polygon
            points="25.5,1.2 26.7,5.3 30.8,6.5 26.7,7.7 25.5,11.8 24.3,7.7 20.2,6.5 24.3,5.3"
            fill="#FFFFFF"
          />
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
          {/* 1930s brass optical bombsight reticle & rangefinder ticks */}
          <circle cx="16" cy="22.5" r="7.4" fill="none" stroke="#F5B041" strokeWidth="1.35" strokeDasharray="3.2 2" />
          <path d="M16 13.5 V30.5 M7 22.5 H25" stroke="#FDE047" strokeWidth="1.05" opacity="0.82" />
          {/* Concentric Doppler acoustic whistle arcs */}
          <path d="M10.5 8.8 Q16 11.4 21.5 8.8" fill="none" stroke="#FEF3C7" strokeWidth="1.15" strokeLinecap="round" opacity="0.82" />
          <path d="M12.2 5.4 Q16 7.4 19.8 5.4" fill="none" stroke="#FDE68A" strokeWidth="1.0" strokeLinecap="round" opacity="0.68" />
          {/* Cruciform brass tail fins */}
          <path d="M12.2 6.8 L10.2 3.5 H21.8 L19.8 6.8 Z" fill={`url(#${g.brass})`} stroke="#16121A" strokeWidth="1.0" strokeLinejoin="round" />
          {/* Dark-inked riveted Dive-Siren artillery bomb */}
          <path
            d="M16 19.8 C12.4 15.6, 12.2 10.0, 13.0 6.4 H19.0 C19.8 10.0, 19.6 15.6, 16 19.8 Z"
            fill={`url(#${g.darkSteel})`}
            stroke="#16121A"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <rect x="12.9" y="10.4" width="6.2" height="3.2" fill={`url(#${g.crimson})`} />
          <rect x="12.9" y="9.4" width="6.2" height="1.1" fill={`url(#${g.brass})`} />
          <circle cx="16" cy="17.2" r="1.45" fill="#FFFBEB" />
          <circle cx="16" cy="22.5" r="2.0" fill="#FEF08A" />
        </g>
      );

    case 'chaff':
      return (
        <g transform="translate(16 16) rotate(-35)">
          {/* Curling wingtip slipstream wakes */}
          <path d="M-4.5 -11.5 Q-10 -9.5 -12 -11.8 M-4.5 11.5 Q-10 9.5 -12 11.8" fill="none" stroke="#E2E8F0" strokeWidth="1.2" strokeLinecap="round" opacity="0.68" />
          {/* Sculpted emerald-ivory propwash bow-wave crescent */}
          <path
            d="M-3.5 -12 Q10.5 -7.2 11.4 0 Q10.5 7.2 -3.5 12 Q3.5 5.4 3.5 0 Q3.5 -5.4 -3.5 -12 Z"
            fill={`url(#${g.emerald})`}
            stroke="#16121A"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Supersonic ivory leading highlight & inner antique-brass foil arc */}
          <path d="M-1.2 -10.2 Q9.0 -6.0 9.8 0 Q9.0 6.0 -1.2 10.2" fill="none" stroke="#F8FAFC" strokeWidth="1.35" strokeLinecap="round" />
          <path d="M-2.2 -8.2 Q5.4 -4.5 6.0 0 Q5.4 4.5 -2.2 8.2" fill="none" stroke={`url(#${g.brass})`} strokeWidth="1.5" strokeLinecap="round" />
          {/* Tumbling brass & silver radar-jamming chaff foil strips */}
          <rect x="-8.4" y="-6.0" width="3.8" height="1.8" rx="0.4" transform="rotate(-18 -6.5 -5.1)" fill="#FDE047" stroke="#16121A" strokeWidth="0.5" />
          <rect x="-10.2" y="-0.8" width="4.2" height="1.9" rx="0.4" transform="rotate(14 -8.1 0.1)" fill="#F1F5F9" stroke="#16121A" strokeWidth="0.5" />
          <rect x="-8.0" y="4.4" width="3.8" height="1.8" rx="0.4" transform="rotate(24 -6.1 5.3)" fill="#F5B041" stroke="#16121A" strokeWidth="0.5" />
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
  const uid = useId().replace(/:/g, '');
  const g: ProjGradIds = {
    brass: `${uid}-brass`,
    steel: `${uid}-steel`,
    darkSteel: `${uid}-dsteel`,
    crimson: `${uid}-crim`,
    amber: `${uid}-amb`,
    cyan: `${uid}-cyn`,
    rose: `${uid}-rose`,
    emerald: `${uid}-emr`,
    basalt: `${uid}-bslt`,
    mineGlobe: `${uid}-mine`,
  };

  const svg = (
    <svg
      width={framed ? Math.round(size * 0.78) : size}
      height={framed ? Math.round(size * 0.78) : size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={framed ? 'shrink-0' : `shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={g.brass} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="40%" stopColor="#F5B041" />
          <stop offset="82%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#78350F" />
        </linearGradient>
        <linearGradient id={g.steel} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="42%" stopColor="#E2E8F0" />
          <stop offset="85%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id={g.darkSteel} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#64748B" />
          <stop offset="45%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id={g.crimson} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FCA5A5" />
          <stop offset="42%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </linearGradient>
        <linearGradient id={g.amber} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="40%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#C2410C" />
        </linearGradient>
        <linearGradient id={g.cyan} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="48%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>
        <linearGradient id={g.rose} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF1F2" />
          <stop offset="40%" stopColor="#FB7185" />
          <stop offset="100%" stopColor="#9F1239" />
        </linearGradient>
        <linearGradient id={g.emerald} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#D1FAE5" />
          <stop offset="45%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <radialGradient id={g.basalt} cx="45%" cy="42%" r="60%">
          <stop offset="0%" stopColor="#78350F" />
          <stop offset="45%" stopColor="#44403C" />
          <stop offset="100%" stopColor="#1C1917" />
        </radialGradient>
        <radialGradient id={g.mineGlobe} cx="35%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#64748B" />
          <stop offset="52%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0F172A" />
        </radialGradient>
      </defs>
      {renderProjectileGlyph(type, g)}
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
