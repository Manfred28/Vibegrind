import { Activity, Heart, Shield, Wind } from 'lucide-react';
import { useState } from 'react';
import { PowerCubeType } from '../../game/types';

export type DefenseCargoTab = 'all' | PowerCubeType | 'relics';

export interface DefenseHoveredLine {
  title: string;
  detail: string;
  accent?: 'gold' | 'emerald' | 'muted';
}

export type DragCubePayload =
  | { source: 'cell'; index: number }
  | { source: 'cargo'; cubeId: string }
  | null;

export const CUBE_ARTWORK_URLS: Record<PowerCubeType, string> = {
  armor: './src/assets/images/cube_armor_plate_v2_1796218160090.jpg',
  evasion: './src/assets/images/cube_evasion_gyro_v2_1796218162724.jpg',
  shield: './src/assets/images/cube_shield_coil_v2_1796218165074.jpg',
  hull: './src/assets/images/cube_hull_frame_v2_1796218165259.jpg',
};

const CUBE_FRAME_STYLES: Record<PowerCubeType, string> = {
  armor: 'border-amber-400/75 bg-[#0E131D] shadow-[inset_0_0_8px_rgba(245,176,65,0.22)]',
  evasion: 'border-emerald-400/75 bg-[#0E131D] shadow-[inset_0_0_8px_rgba(52,211,153,0.22)]',
  shield: 'border-sky-400/75 bg-[#0E131D] shadow-[inset_0_0_8px_rgba(56,189,248,0.24)]',
  hull: 'border-rose-400/75 bg-[#0E131D] shadow-[inset_0_0_8px_rgba(251,113,133,0.24)]',
};

const CUBE_ACTIVE_SYNERGY_STYLES: Record<PowerCubeType, string> = {
  armor:
    'border-amber-300 ring-2 ring-amber-400/80 bg-amber-950/60 shadow-[0_0_12px_rgba(251,191,36,0.58)]',
  evasion:
    'border-emerald-300 ring-2 ring-emerald-400/80 bg-emerald-950/60 shadow-[0_0_12px_rgba(52,211,153,0.58)]',
  shield:
    'border-sky-300 ring-2 ring-sky-400/80 bg-sky-950/60 shadow-[0_0_12px_rgba(56,189,248,0.58)]',
  hull:
    'border-rose-300 ring-2 ring-rose-400/80 bg-rose-950/60 shadow-[0_0_12px_rgba(251,113,133,0.58)]',
};

const CUBE_ALT_LABELS: Record<PowerCubeType, string> = {
  armor: 'Armor Plate Power Cube',
  evasion: 'Evasion Gyro Power Cube',
  shield: 'Shield Coil Power Cube',
  hull: 'Hull Frame Power Cube',
};

const CUBE_FALLBACK_COLOR: Record<PowerCubeType, string> = {
  armor: 'text-amber-300',
  evasion: 'text-emerald-300',
  shield: 'text-sky-300',
  hull: 'text-rose-300',
};

export function CubeGlyph({
  type,
  className,
}: {
  type: PowerCubeType;
  className?: string;
}) {
  if (type === 'armor') return <Shield className={className} />;
  if (type === 'evasion') return <Wind className={className} />;
  if (type === 'shield') return <Activity className={className} />;
  return <Heart className={className} />;
}

interface PowerCubeIconProps {
  type: PowerCubeType;
  size?: number;
  activeSynergy?: boolean;
  className?: string;
}

/**
 * Displays the hand-painted 1930s gouache & ink Power Cube asset for a given defense pillar,
 * with a clean vector fallback if the image cannot load.
 */
export function PowerCubeIcon({
  type,
  size = 36,
  activeSynergy = false,
  className = '',
}: PowerCubeIconProps) {
  const [failed, setFailed] = useState(false);

  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center rounded-md overflow-hidden border shrink-0 select-none ${
        activeSynergy ? CUBE_ACTIVE_SYNERGY_STYLES[type] : CUBE_FRAME_STYLES[type]
      } ${className}`}
    >
      {failed ? (
        <CubeGlyph
          type={type}
          className={`w-[58%] h-[58%] ${CUBE_FALLBACK_COLOR[type]}`}
        />
      ) : (
        <img
          src={CUBE_ARTWORK_URLS[type]}
          alt={CUBE_ALT_LABELS[type]}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setFailed(true)}
          className="w-full h-full object-cover scale-[1.12] pointer-events-none"
        />
      )}
    </span>
  );
}
