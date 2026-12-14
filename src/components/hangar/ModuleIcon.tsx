import type { ModuleItem, ModuleKind } from '../../game/types';
import { ProjectileIcon } from './ProjectileIcon';

interface ModuleIconProps {
  module: Pick<ModuleItem, 'archetypeId' | 'kind' | 'projectileType'>;
  size?: number;
  framed?: boolean;
  className?: string;
}

const KIND_FRAME_STYLES: Record<Exclude<ModuleKind, 'projectile'>, string> = {
  modifier: 'bg-[#151C28] border-amber-400/45',
  multicast: 'bg-[#10201C] border-emerald-400/50',
  trigger: 'bg-[#0F1B2C] border-sky-400/50',
};

const ARCHETYPE_FRAME_OVERRIDES: Record<string, string> = {
  heavy_brass: 'bg-[#1E1913] border-amber-500/50',
  whisker_seeker: 'bg-[#111E26] border-cyan-400/45',
  piercing_nose: 'bg-[#171E2A] border-slate-300/45',
  ricochet_rim: 'bg-[#1E1A12] border-yellow-400/45',
  rapid_breech: 'bg-[#201812] border-amber-400/50',
  deadeye_lens: 'bg-[#221619] border-rose-400/45',
  sniper_choke: 'bg-[#161D28] border-sky-300/45',
  heavy_drift: 'bg-[#1B1724] border-purple-400/45',
  splitting_fork: 'bg-[#11201C] border-emerald-400/45',
  thermal_overpressure: 'bg-[#231512] border-orange-500/50',
  twin_barrel: 'bg-[#12211C] border-emerald-400/50',
  tri_fan: 'bg-[#11211E] border-teal-400/50',
  brass_nova: 'bg-[#1F1A11] border-[#F5B041]/55',
  on_hit_trigger: 'bg-[#0F1C2C] border-sky-400/50',
  on_kill_trigger: 'bg-[#23131A] border-rose-400/50',
  fuse_timer_trigger: 'bg-[#1F1A12] border-amber-400/50',
  on_crit_trigger: 'bg-[#211B11] border-yellow-300/55',
  on_expire_trigger: 'bg-[#1B1726] border-violet-400/50',
  on_bounce_trigger: 'bg-[#0E1E2B] border-cyan-400/50',
  corkscrew_rifling: 'bg-[#132024] border-teal-400/50',
  delayed_afterburner: 'bg-[#241612] border-orange-500/55',
  thermite_jacket: 'bg-[#241411] border-red-400/55',
  concussive_rivet: 'bg-[#1E1C19] border-slate-300/50',
  static_coil: 'bg-[#0E1E2D] border-cyan-400/55',
  brittle_primer: 'bg-[#0C1D2A] border-cyan-300/60',
  on_shatter_trigger: 'bg-[#0B1E2E] border-sky-300/65',
  vitriol_coating: 'bg-[#122214] border-lime-400/60',
  alkahest_catalyst: 'bg-[#132316] border-emerald-400/60',
  wingtip_pods: 'bg-[#0F211E] border-emerald-400/60',
};

function renderModuleGlyph(archetypeId: string, kind: Exclude<ModuleKind, 'projectile'>) {
  switch (archetypeId) {
    // ==================== MODIFIERS (10) ====================
    case 'heavy_brass':
      return (
        <g>
          {/* Weighted cast-iron & brass anvil warhead */}
          <path
            d="M8.5 11.5 L23.5 11.5 L25.5 23.5 L6.5 23.5 Z"
            fill="#475569"
            stroke="#CBD5E1"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <rect
            x="7.6"
            y="14.5"
            width="16.8"
            height="4"
            fill="#D4A048"
          />
          <circle cx="11" cy="16.5" r="0.9" fill="#451A03" />
          <circle cx="16" cy="16.5" r="0.9" fill="#451A03" />
          <circle cx="21" cy="16.5" r="0.9" fill="#451A03" />
          {/* Top brass shackle loop */}
          <path
            d="M12.5 11.5 A3.5 3.5 0 0 1 19.5 11.5"
            fill="none"
            stroke="#F5B041"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          {/* Heavy impact down-chevron */}
          <path
            d="M11 26.2 L16 29.2 L21 26.2"
            fill="none"
            stroke="#FDE047"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );

    case 'whisker_seeker':
      return (
        <g>
          {/* Curving brass gyro homing trajectory arc */}
          <path
            d="M5.5 25 C6.5 14, 12.5 9.5, 22.5 9.5"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeDasharray="3.2 2.4"
          />
          {/* Target lock reticle top-right */}
          <circle cx="23.5" cy="9.5" r="4.8" fill="none" stroke="#F5B041" strokeWidth="1.3" />
          <circle cx="23.5" cy="9.5" r="1.9" fill="#F43F5E" />
          <path
            d="M23.5 3 V5.2 M23.5 13.8 V16 M17 9.5 H19.2 M27.8 9.5 H30"
            stroke="#FDE68A"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          {/* Brass seeker nosecone riding the curve */}
          <g transform="translate(13.5 15.5) rotate(-32)">
            <path
              d="M5.5 0 L-3.5 -3.4 L-1.8 0 L-3.5 3.4 Z"
              fill="#F5B041"
              stroke="#FEF3C7"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
          </g>
        </g>
      );

    case 'piercing_nose':
      return (
        <g>
          {/* Twin angled armor barrier plates being punched through */}
          <path
            d="M14.5 6.5 L16.8 6.5 L12.8 25.5 L10.5 25.5 Z"
            fill="#92400E"
            stroke="#F5B041"
            strokeWidth="0.85"
          />
          <path
            d="M20.5 6.5 L22.8 6.5 L18.8 25.5 L16.5 25.5 Z"
            fill="#78350F"
            stroke="#D4A048"
            strokeWidth="0.85"
          />
          {/* Gleaming hardened-steel armor-piercing spearhead slicing clean through */}
          <path
            d="M3.5 18.5 L20.5 13.2 L19.2 10.6 L28.5 12.2 L21.4 18.2 L21.2 15.4 L4.2 20.6 Z"
            fill="#F8FAFC"
            stroke="#38BDF8"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <circle cx="24.5" cy="13.2" r="1.3" fill="#FFFFFF" />
        </g>
      );

    case 'ricochet_rim':
      return (
        <g>
          {/* Riveted brass deflection bumper wall on right */}
          <rect
            x="23.5"
            y="5"
            width="4.2"
            height="22"
            rx="1.2"
            fill="#D4A048"
            stroke="#FEF3C7"
            strokeWidth="0.9"
          />
          <circle cx="25.6" cy="8.5" r="0.85" fill="#78350F" />
          <circle cx="25.6" cy="23.5" r="0.85" fill="#78350F" />
          {/* Incoming + crisp rebounding golden vector */}
          <path
            d="M5.5 7.5 L21.5 16 L6.5 24.5"
            fill="none"
            stroke="#FDE047"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Rebound arrowhead */}
          <path
            d="M11.5 24.8 L5.2 25.2 L8.4 19.6"
            fill="none"
            stroke="#FDE047"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Impact bounce spark */}
          <circle cx="22" cy="16" r="2.6" fill="#FFFFFF" />
          <path
            d="M19.5 11.2 L21.4 13.2 M19.5 20.8 L21.4 18.8"
            stroke="#F5B041"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </g>
      );

    case 'rapid_breech':
      return (
        <g>
          {/* Triple forward brass speed chevrons + reciprocating breech pistons */}
          <path
            d="M5.5 8 L12.5 16 L5.5 24"
            fill="none"
            stroke="#B45309"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12.5 8 L19.5 16 L12.5 24"
            fill="none"
            stroke="#F5B041"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M19.5 8 L26.5 16 L19.5 24"
            fill="none"
            stroke="#FEF08A"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );

    case 'deadeye_lens':
      return (
        <g>
          {/* Vintage brass aviator telescopic monocle lens */}
          <circle
            cx="16"
            cy="16"
            r="10.2"
            fill="#1E293B"
            stroke="#D4A048"
            strokeWidth="2.3"
          />
          <circle
            cx="16"
            cy="16"
            r="7.4"
            fill="#2B1620"
            stroke="#FDE68A"
            strokeWidth="0.7"
            opacity="0.75"
          />
          {/* Precision reticle crosshairs */}
          <path
            d="M16 4.2 V11.5 M16 20.5 V27.8 M4.2 16 H11.5 M20.5 16 H27.8"
            stroke="#FB7185"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          {/* Glowing ruby-gold crit diamond center */}
          <polygon points="16,12.2 19.8,16 16,19.8 12.2,16" fill="#F43F5E" />
          <circle cx="16" cy="16" r="1.5" fill="#FEF9C3" />
          {/* Glass specular arc */}
          <path
            d="M10.5 11 A7.4 7.4 0 0 1 15 8.8"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.7"
          />
        </g>
      );

    case 'sniper_choke':
      return (
        <g>
          {/* Converging wide-to-tight ballistic rays */}
          <path
            d="M4.5 7 L15 13.5 L28 16 M4.5 25 L15 18.5 L28 16"
            fill="none"
            stroke="#7DD3FC"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="4.5"
            y1="16"
            x2="27.5"
            y2="16"
            stroke="#E0F2FE"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Tapered brass barrel choke collar */}
          <path
            d="M11 9.5 L20.5 12.5 L20.5 19.5 L11 22.5 Z"
            fill="#D4A048"
            stroke="#FEF3C7"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <line x1="15.5" y1="11.2" x2="15.5" y2="20.8" stroke="#78350F" strokeWidth="1.3" />
          {/* Precision tip star */}
          <circle cx="27.5" cy="16" r="2" fill="#FFFFFF" />
        </g>
      );

    case 'heavy_drift':
      return (
        <g>
          {/* Expanding AoE shockwave rings around slowed heavy core */}
          <circle
            cx="18.5"
            cy="16"
            r="9.8"
            fill="none"
            stroke="#C084FC"
            strokeWidth="1.3"
            strokeDasharray="3.2 2.4"
          />
          <circle
            cx="18.5"
            cy="16"
            r="6.2"
            fill="#581C87"
            stroke="#E9D5FF"
            strokeWidth="1.2"
          />
          {/* Slowed trailing wake bars on left */}
          <path
            d="M4 13 H10.5 M5.5 16 H11 M4 19 H10.5"
            stroke="#D4A048"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          {/* Heavy brass weighted sphere core */}
          <circle cx="18.5" cy="16" r="3.4" fill="#F5B041" />
          <circle cx="17.5" cy="15" r="1.1" fill="#FEF9C3" />
        </g>
      );

    case 'splitting_fork':
      return (
        <g>
          {/* Brass Y-splitter prism cleaving one bolt into twin diverging trajectories */}
          <path
            d="M4.5 16 H13.5 L25 8 M13.5 16 L25 24"
            fill="none"
            stroke="#34D399"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Twin arrowheads */}
          <path
            d="M20.5 7.5 L26 7.5 L24 12.6 M20.5 24.5 L26 24.5 L24 19.4"
            fill="none"
            stroke="#A7F3D0"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Brass prism splitter wedge at center junction */}
          <polygon
            points="10.5,16 15.8,12 15.8,20"
            fill="#D4A048"
            stroke="#FEF3C7"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </g>
      );

    case 'thermal_overpressure':
      return (
        <g>
          {/* Pressurized brass boiler ring */}
          <circle
            cx="16"
            cy="18"
            r="9.2"
            fill="#431407"
            stroke="#D4A048"
            strokeWidth="2"
          />
          {/* Surging thermal flame tongue */}
          <path
            d="M16 4.5 C20.5 9.5, 22.8 14, 21.5 18.8 C20.3 22.8, 17.8 24.5, 16 24.5 C14.2 24.5, 11.7 22.8, 10.5 18.8 C9.2 14, 11.5 9.5, 16 4.5 Z"
            fill="#F97316"
            stroke="#FED7AA"
            strokeWidth="0.95"
          />
          <path
            d="M16 10.5 C18.4 13.8, 19.2 17, 18.4 19.6 C17.7 21.6, 16.8 22.4, 16 22.4 C15.2 22.4, 14.3 21.6, 13.6 19.6 C12.8 17, 13.6 13.8, 16 10.5 Z"
            fill="#FEF08A"
          />
          {/* Side pressure rivets */}
          <circle cx="6.2" cy="18" r="1.4" fill="#F5B041" />
          <circle cx="25.8" cy="18" r="1.4" fill="#F5B041" />
        </g>
      );

    // ==================== MULTICASTS (3) ====================
    case 'twin_barrel':
      return (
        <g transform="translate(16 16) rotate(-35)">
          {/* Twin parallel riveted brass barrels */}
          <rect
            x="-9.5"
            y="-6.8"
            width="14.5"
            height="4.6"
            rx="1.2"
            fill="#D4A048"
            stroke="#FEF3C7"
            strokeWidth="0.95"
          />
          <rect
            x="-9.5"
            y="2.2"
            width="14.5"
            height="4.6"
            rx="1.2"
            fill="#D4A048"
            stroke="#FEF3C7"
            strokeWidth="0.95"
          />
          {/* Binding breech clamp */}
          <rect x="-5.5" y="-7.6" width="3.8" height="15.2" rx="1" fill="#334155" stroke="#94A3B8" strokeWidth="0.8" />
          {/* Dual emerald-gold muzzle flashes */}
          <path d="M6 -4.5 L11.5 -7 L9.5 -4.5 L11.5 -2 Z" fill="#34D399" />
          <path d="M6 4.5 L11.5 2 L9.5 4.5 L11.5 7 Z" fill="#34D399" />
          <circle cx="7.4" cy="-4.5" r="1.4" fill="#FEF9C3" />
          <circle cx="7.4" cy="4.5" r="1.4" fill="#FEF9C3" />
        </g>
      );

    case 'tri_fan':
      return (
        <g>
          {/* Brass fan-manifold base */}
          <path
            d="M11 26 L16 19.5 L21 26 Z"
            fill="#D4A048"
            stroke="#FEF3C7"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          {/* Three diverging ballistic fan vectors */}
          <path
            d="M16 20 L6.5 8.5 M16 20 L16 5.5 M16 20 L25.5 8.5"
            stroke="#34D399"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          {/* Three bright projectile tips */}
          <circle cx="6.5" cy="8.5" r="2.4" fill="#FEF08A" stroke="#065F46" strokeWidth="0.8" />
          <circle cx="16" cy="5.5" r="2.6" fill="#FEF08A" stroke="#065F46" strokeWidth="0.8" />
          <circle cx="25.5" cy="8.5" r="2.4" fill="#FEF08A" stroke="#065F46" strokeWidth="0.8" />
        </g>
      );

    case 'brass_nova':
      return (
        <g transform="translate(16 16)">
          {/* 6-way radial brass starburst turret */}
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <line
                x1="0"
                y1="-4.5"
                x2="0"
                y2="-11"
                stroke="#34D399"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <polygon
                points="0,-13 2.1,-9.5 -2.1,-9.5"
                fill="#FEF08A"
              />
            </g>
          ))}
          <circle cx="0" cy="0" r="4.8" fill="#D4A048" stroke="#FEF3C7" strokeWidth="1.2" />
          <circle cx="0" cy="0" r="2" fill="#0F172A" />
        </g>
      );

    // ==================== TRIGGERS (6) ====================
    case 'on_hit_trigger':
      return (
        <g>
          {/* Impact target starburst on left */}
          <circle cx="12.5" cy="16" r="7.2" fill="none" stroke="#38BDF8" strokeWidth="1.5" />
          <polygon
            points="12.5,9.5 14.3,14 19,16 14.3,18 12.5,22.5 10.7,18 6,16 10.7,14"
            fill="#FDE047"
          />
          {/* Chain trigger arrow pointing right */}
          <path
            d="M19.5 16 H27.2 M23.8 12 L27.8 16 L23.8 20"
            fill="none"
            stroke="#7DD3FC"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );

    case 'on_kill_trigger':
      return (
        <g>
          {/* Crimson shattered-target detonation emblem */}
          <circle cx="13" cy="16" r="7.8" fill="#4C0519" stroke="#FB7185" strokeWidth="1.4" />
          <path
            d="M9.4 12.4 L16.6 19.6 M16.6 12.4 L9.4 19.6"
            stroke="#FFE4E6"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Chain trigger arrow right */}
          <path
            d="M21.2 16 H27.5 M24.4 12.4 L28 16 L24.4 19.6"
            fill="none"
            stroke="#F5B041"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );

    case 'fuse_timer_trigger':
      return (
        <g>
          {/* Vintage brass aviation stopwatch / timed fuse */}
          <rect x="13.5" y="4.2" width="5" height="2.4" rx="0.8" fill="#D4A048" />
          <line x1="16" y1="6.5" x2="16" y2="8.4" stroke="#D4A048" strokeWidth="1.8" />
          <circle
            cx="16"
            cy="17.5"
            r="9"
            fill="#1E293B"
            stroke="#D4A048"
            strokeWidth="2.1"
          />
          {/* Fuse progress wedge */}
          <path d="M16 17.5 L16 10.8 A6.7 6.7 0 0 1 22.4 19.5 Z" fill="#F59E0B" opacity="0.45" />
          {/* Clock hands */}
          <path
            d="M16 17.5 L16 12 M16 17.5 L20.8 19.2"
            stroke="#FEF9C3"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="16" cy="17.5" r="1.4" fill="#F5B041" />
          {/* Fuse spark top-right */}
          <circle cx="24.5" cy="9.5" r="2" fill="#FDE047" />
          <circle cx="24.5" cy="9.5" r="0.9" fill="#FFFFFF" />
        </g>
      );

    case 'on_crit_trigger':
      return (
        <g>
          {/* Razor 4-point golden crit flare star */}
          <polygon
            points="13.5,4.5 16,13.2 23,16 16,18.8 13.5,27.5 11,18.8 4,16 11,13.2"
            fill="#F5B041"
            stroke="#FEF9C3"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <polygon
            points="13.5,9.5 14.8,14.5 18.8,16 14.8,17.5 13.5,22.5 12.2,17.5 8.2,16 12.2,14.5"
            fill="#FFFFFF"
          />
          {/* Forward chain chevron */}
          <path
            d="M23.5 12.2 L27.5 16 L23.5 19.8"
            fill="none"
            stroke="#7DD3FC"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );

    case 'on_expire_trigger':
      return (
        <g>
          {/* Brass hourglass + end-of-flight burst */}
          <path
            d="M8.5 6.5 H23.5 M8.5 25.5 H23.5"
            stroke="#D4A048"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M10.5 7 L21.5 7 L16 16 L21.5 25 L10.5 25 L16 16 Z"
            fill="#1E1B4B"
            stroke="#C4B5FD"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          {/* Glowing sand falling to burst */}
          <polygon points="12.6,23.5 19.4,23.5 16,18.4" fill="#F5B041" />
          <circle cx="16" cy="11.5" r="1.5" fill="#A78BFA" />
          {/* Side burst sparks */}
          <path
            d="M25 14 L28 12.5 M25.2 18 L28 19.5"
            stroke="#FDE047"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
      );

    case 'on_bounce_trigger':
      return (
        <g>
          {/* Brass wall plate at bottom */}
          <rect
            x="5"
            y="24"
            width="22"
            height="3.4"
            rx="1"
            fill="#D4A048"
            stroke="#FEF3C7"
            strokeWidth="0.8"
          />
          {/* Rebounding V-path */}
          <path
            d="M6.5 8.5 L15 21.8 L24.5 9"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Triggered burst arrow */}
          <path
            d="M20.2 9.4 L25.2 8.2 L25.6 13.4"
            fill="none"
            stroke="#FEF08A"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Contact spark */}
          <circle cx="15" cy="21.8" r="2.6" fill="#FFFFFF" />
        </g>
      );

    // ==================== EXPERIMENTAL MODIFIERS (7) ====================
    case 'corkscrew_rifling':
      return (
        <g>
          {/* Sinusoidal braided flight helix */}
          <path
            d="M4 16 C8 6, 12 6, 16 16 C20 26, 24 26, 28 16"
            fill="none"
            stroke="#2DD4BF"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M4 16 C8 24, 12 24, 16 16 C20 8, 24 8, 28 16"
            fill="none"
            stroke="#F5B041"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeDasharray="2.5 2.5"
          />
          <circle cx="27.2" cy="16" r="2.2" fill="#FEF9C3" />
        </g>
      );

    case 'delayed_afterburner':
      return (
        <g>
          {/* Staged turbine booster nozzle igniting into blazing jet */}
          <rect x="6" y="12" width="8" height="8" rx="1.6" fill="#475569" stroke="#D4A048" strokeWidth="1.3" />
          <path d="M14 11 L27 16 L14 21 Z" fill="#F97316" />
          <path d="M14 13.3 L23 16 L14 18.7 Z" fill="#FEF08A" />
          <line x1="4" y1="16" x2="6" y2="16" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
        </g>
      );

    case 'thermite_jacket':
      return (
        <g>
          {/* Incandescent copper-thermite bullet sleeve */}
          <path
            d="M7 22 L17 12 L24 8 L20 15 L10 25 Z"
            fill="#F97316"
            stroke="#FEF3C7"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path d="M18 9 C21 5, 25 6, 26 10 C23 11, 20 12, 18 9 Z" fill="#FEF08A" />
          <circle cx="24" cy="18" r="1.5" fill="#FB923C" />
          <circle cx="12" cy="9" r="1.4" fill="#FDE047" />
        </g>
      );

    case 'concussive_rivet':
      return (
        <g>
          {/* Cracked armor plate struck by heavy brass hammer-rivet */}
          <path
            d="M17 6 H25 V26 H17 L20 20 L16 16 L20 12 Z"
            fill="#475569"
            stroke="#CBD5E1"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M5 16 H17 M13 12 L17.5 16 L13 20" stroke="#F5B041" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M19.5 13 L23 10 M19.5 19 L23.5 22" stroke="#FEF08A" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );

    case 'static_coil':
      return (
        <g>
          {/* Copper Tesla induction windings with arcing cyan bolt */}
          <rect x="8.5" y="9" width="10" height="14" rx="2" fill="#78350F" stroke="#F5B041" strokeWidth="1.4" />
          <path d="M8.5 12.5 H18.5 M8.5 16 H18.5 M8.5 19.5 H18.5" stroke="#FDE68A" strokeWidth="1.2" />
          <path d="M20 9 L26 14 L22 16 L27 23" fill="none" stroke="#38BDF8" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M20 9 L26 14 L22 16 L27 23" fill="none" stroke="#F0F9FF" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );

    case 'brittle_primer':
      return (
        <g>
          {/* Faceted Cryo Rime crystal prism with radiating frost fissures */}
          <polygon
            points="16,4 24.5,12.5 20.5,26.5 11.5,26.5 7.5,12.5"
            fill="#0C4A6E"
            stroke="#A5F3FC"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <polygon points="16,4 24.5,12.5 16,15.5 7.5,12.5" fill="#38BDF8" opacity="0.55" />
          <path
            d="M16 4 L16 15.5 L24.5 12.5 M16 15.5 L11.5 26.5 M16 15.5 L20.5 26.5 M16 15.5 L7.5 12.5"
            stroke="#E0F2FE"
            strokeWidth="1.25"
          />
          <polygon points="16,12 19,15.5 16,19 13,15.5" fill="#FFFFFF" />
        </g>
      );

    case 'on_shatter_trigger':
      return (
        <g>
          {/* Bursting ice-crystal fracture launching a trigger relay chevron */}
          <polygon points="12.5,6.5 16.5,12 12.5,15.5 7.5,12" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1" />
          <polygon points="7,17.5 11.5,16 10,23.5 5.5,21.5" fill="#67E8F9" stroke="#E0F2FE" strokeWidth="0.9" />
          <polygon points="14,19 18,17.5 17.5,25 13,24" fill="#0EA5E9" stroke="#CFFAFE" strokeWidth="0.9" />
          {/* Trigger arrow bursting out right */}
          <path
            d="M14.5 16 H25.5 M21.5 11.5 L26.2 16 L21.5 20.5"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="13" cy="16" r="2.2" fill="#FFFFFF" />
        </g>
      );

    case 'vitriol_coating':
      return (
        <g>
          {/* Glowing chartreuse vitriol droplet coating a brass round */}
          <path
            d="M16 4.5 C21.2 11.2, 23.5 15.5, 23.5 19.5 C23.5 24, 20.1 27.2, 16 27.2 C11.9 27.2, 8.5 24, 8.5 19.5 C8.5 15.5, 10.8 11.2, 16 4.5 Z"
            fill="#15803D"
            stroke="#BEF264"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M16 8.5 C19.2 13, 20.6 16.2, 20.6 19.2 C20.6 22.1, 18.6 24.4, 16 24.4 C13.4 24.4, 11.4 22.1, 11.4 19.2 C11.4 16.2, 12.8 13, 16 8.5 Z"
            fill="#65A30D"
          />
          <ellipse cx="13.8" cy="17.2" rx="1.6" ry="3.2" transform="rotate(-14 13.8 17.2)" fill="#ECFCCB" opacity="0.9" />
          <circle cx="17.6" cy="21" r="1.4" fill="#D9F99D" />
          <circle cx="24.5" cy="9" r="1.6" fill="#A3E635" />
        </g>
      );

    case 'alkahest_catalyst':
      return (
        <g>
          {/* Brass-collared alchemical flask boiling with pressurized emerald acid */}
          <rect x="13" y="5" width="6" height="3.2" rx="1" fill="#D4A048" stroke="#FEF3C7" strokeWidth="0.8" />
          <path
            d="M13.6 8.2 V12.2 L7.2 22.8 C6.4 24.2, 7.4 26.2, 9.2 26.2 H22.8 C24.6 26.2, 25.6 24.2, 24.8 22.8 L18.4 12.2 V8.2 Z"
            fill="#14532D"
            stroke="#86EFAC"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Boiling chartreuse acid interior */}
          <path
            d="M10.4 18.4 H21.6 L23.6 22.4 C24 23.4, 23.4 24.5, 22.2 24.5 H9.8 C8.6 24.5, 8 23.4, 8.4 22.4 Z"
            fill="#84CC16"
          />
          {/* Effervescent reaction bubbles */}
          <circle cx="13.5" cy="21.2" r="1.5" fill="#ECFCCB" />
          <circle cx="18.2" cy="21.8" r="1.2" fill="#FFFFFF" />
          <circle cx="16.4" cy="15.2" r="1.4" fill="#A3E635" />
          <circle cx="22.8" cy="9.5" r="1.3" fill="#BEF264" />
        </g>
      );

    case 'wingtip_pods':
      return (
        <g>
          {/* Biplane wing spar spanning twin outer gun pods */}
          <path
            d="M5.5 20.5 H26.5"
            stroke="#D4A048"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M13 22.5 L16 14 L19 22.5 Z"
            fill="#475569"
            stroke="#CBD5E1"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          {/* Left & right wingtip brass gun pods */}
          <rect x="4.5" y="15.5" width="4.4" height="9" rx="1.6" fill="#065F46" stroke="#6EE7B7" strokeWidth="1.2" />
          <rect x="23.1" y="15.5" width="4.4" height="9" rx="1.6" fill="#065F46" stroke="#6EE7B7" strokeWidth="1.2" />
          {/* Converging golden twin firing lines */}
          <path
            d="M6.7 15 L12.8 5.2 M25.3 15 L19.2 5.2"
            stroke="#FEF08A"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="12.8" cy="5.2" r="1.4" fill="#34D399" />
          <circle cx="19.2" cy="5.2" r="1.4" fill="#34D399" />
        </g>
      );

    default:
      // Fallback crisp emblem by category
      if (kind === 'multicast') {
        return (
          <g>
            <path
              d="M6 16 H14 L25 8 M14 16 H26 M14 16 L25 24"
              fill="none"
              stroke="#34D399"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          </g>
        );
      }
      if (kind === 'trigger') {
        return (
          <g>
            <circle cx="12" cy="16" r="5" fill="#38BDF8" />
            <path
              d="M19 16 H26 M23 12.5 L26.5 16 L23 19.5"
              fill="none"
              stroke="#FEF08A"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );
      }
      return (
        <g>
          <circle cx="16" cy="16" r="8" fill="none" stroke="#D4A048" strokeWidth="2.2" />
          <circle cx="16" cy="16" r="3" fill="#FEF08A" />
        </g>
      );
  }
}

export function ModuleIcon({
  module,
  size = 28,
  framed = true,
  className = '',
}: ModuleIconProps) {
  if (module.kind === 'projectile' && module.projectileType) {
    return (
      <ProjectileIcon
        type={module.projectileType}
        size={size}
        framed={framed}
        className={className}
      />
    );
  }

  const nonProjKind: Exclude<ModuleKind, 'projectile'> =
    module.kind === 'projectile' ? 'modifier' : module.kind;

  const svg = (
    <svg
      width={framed ? Math.round(size * 0.78) : size}
      height={framed ? Math.round(size * 0.78) : size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={framed ? 'shrink-0' : `shrink-0 ${className}`}
    >
      {renderModuleGlyph(module.archetypeId, nonProjKind)}
    </svg>
  );

  if (!framed) return svg;

  const frameStyle =
    ARCHETYPE_FRAME_OVERRIDES[module.archetypeId] ?? KIND_FRAME_STYLES[nonProjKind];

  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center rounded-md border shrink-0 ${frameStyle} ${className}`}
    >
      {svg}
    </span>
  );
}
