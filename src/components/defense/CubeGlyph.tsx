import { Activity, Heart, Shield, Wind } from 'lucide-react';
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
