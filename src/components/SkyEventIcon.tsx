import type { WaveModifierId } from '../game/types';

interface SkyEventIconProps {
  id: WaveModifierId;
  size?: number;
  framed?: boolean;
  className?: string;
}

const SKY_EVENT_FRAME_STYLES: Record<WaveModifierId, string> = {
  hold_the_line: 'bg-[#0E201C] border-emerald-400/55',
  treasure_cat: 'bg-[#211A0E] border-[#F5B041]/60',
  swarm: 'bg-[#241118] border-rose-400/55',
  ace_squadron: 'bg-[#21180E] border-amber-400/55',
  flak_barrage: 'bg-[#23150E] border-orange-500/55',
};

function renderSkyEventGlyph(id: WaveModifierId) {
  switch (id) {
    case 'hold_the_line':
      return (
        <g>
          {/* Brass compass beacon capture ring */}
          <circle
            cx="16"
            cy="16"
            r="10.2"
            fill="none"
            stroke="#34D399"
            strokeWidth="1.8"
            strokeDasharray="4.5 2.5"
          />
          <circle cx="16" cy="16" r="5.2" fill="#065F46" stroke="#A7F3D0" strokeWidth="1.2" />
          <path
            d="M16 3.5 V7.2 M16 24.8 V28.5 M3.5 16 H7.2 M24.8 16 H28.5"
            stroke="#D4A048"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <circle cx="16" cy="16" r="2" fill="#FEF9C3" />
        </g>
      );

    case 'treasure_cat':
      return (
        <g>
          {/* Gilded feline crown with jewel */}
          <path
            d="M5.5 22.5 L7.5 10.5 L12.8 15.5 L16 8.5 L19.2 15.5 L24.5 10.5 L26.5 22.5 Z"
            fill="#F5B041"
            stroke="#FEF3C7"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <rect x="6" y="22.5" width="20" height="3" rx="1" fill="#B45309" stroke="#FDE68A" strokeWidth="0.8" />
          <polygon points="16,14.5 18.2,17.5 16,20.5 13.8,17.5" fill="#F43F5E" />
          <circle cx="16" cy="17.5" r="0.9" fill="#FFFFFF" />
        </g>
      );

    case 'swarm':
      return (
        <g>
          {/* Four-edge converging ambush chevrons */}
          <path d="M12.5 6.5 L16 10.2 L19.5 6.5" stroke="#FB7185" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12.5 25.5 L16 21.8 L19.5 25.5" stroke="#FB7185" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6.5 12.5 L10.2 16 L6.5 19.5" stroke="#FB7185" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M25.5 12.5 L21.8 16 L25.5 19.5" stroke="#FB7185" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="16" cy="16" r="3.4" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="1" />
        </g>
      );

    case 'ace_squadron':
      return (
        <g>
          {/* Winged brass ace chevron insignia */}
          <path
            d="M4.5 13.5 L12 13.5 L16 17.5 L20 13.5 L27.5 13.5 L24.5 18.5 L16 23 L7.5 18.5 Z"
            fill="#D4A048"
            stroke="#FEF3C7"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <polygon
            points="16,6 17.7,10.2 22.2,10.5 18.7,13.4 19.8,17.8 16,15.3 12.2,17.8 13.3,13.4 9.8,10.5 14.3,10.2"
            fill="#FEF08A"
            stroke="#92400E"
            strokeWidth="0.8"
          />
        </g>
      );

    case 'flak_barrage':
      return (
        <g>
          {/* Anti-air artillery rangefinder crosshair & blast cloud */}
          <circle cx="16" cy="16" r="9.6" fill="none" stroke="#F97316" strokeWidth="1.7" />
          <path
            d="M16 4 V8.8 M16 23.2 V28 M4 16 H8.8 M23.2 16 H28"
            stroke="#FDBA74"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Jagged flak airburst core */}
          <polygon
            points="16,10.2 18,13.8 21.8,13 19.2,16 21.5,19.4 17.6,18.6 16,22 14.4,18.6 10.5,19.4 12.8,16 10.2,13 14,13.8"
            fill="#EF4444"
            stroke="#FEF08A"
            strokeWidth="0.85"
          />
        </g>
      );
  }
}

export function SkyEventIcon({
  id,
  size = 24,
  framed = true,
  className = '',
}: SkyEventIconProps) {
  const svg = (
    <svg
      width={framed ? Math.round(size * 0.78) : size}
      height={framed ? Math.round(size * 0.78) : size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={framed ? 'shrink-0' : `shrink-0 ${className}`}
    >
      {renderSkyEventGlyph(id)}
    </svg>
  );

  if (!framed) return svg;

  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center rounded-md border shrink-0 ${SKY_EVENT_FRAME_STYLES[id]} ${className}`}
    >
      {svg}
    </span>
  );
}
