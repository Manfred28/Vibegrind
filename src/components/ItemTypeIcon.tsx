import {
  Cpu,
  Crosshair,
  Crown,
  Gem,
  GitFork,
  Shield,
  Sliders,
  Sparkles,
  Zap,
} from 'lucide-react';
import { DropBias, ModuleKind } from '../game/types';

export type ItemIconKind =
  | DropBias
  | ModuleKind
  | 'cube'
  | 'relic';

export interface ItemIconMeta {
  label: string;
  shortLabel: string;
  bonusLabel: string;
  colorClass: string;
}

export const ITEM_ICON_META: Record<ItemIconKind, ItemIconMeta> = {
  weapon: {
    label: 'Weapon Chassis',
    shortLabel: 'Weapons',
    bonusLabel: '+Weapons',
    colorClass: 'text-amber-300',
  },
  projectile: {
    label: 'Projectile Module',
    shortLabel: 'Projectiles',
    bonusLabel: '+Projectiles',
    colorClass: 'text-orange-300',
  },
  module: {
    label: 'Ordnance Module',
    shortLabel: 'Modules',
    bonusLabel: '+Modules',
    colorClass: 'text-sky-300',
  },
  modifier: {
    label: 'Modifier',
    shortLabel: 'Modifiers',
    bonusLabel: '+Modifiers',
    colorClass: 'text-slate-300',
  },
  multicast: {
    label: 'Multicast',
    shortLabel: 'Multicasts',
    bonusLabel: '+Multicasts',
    colorClass: 'text-emerald-300',
  },
  trigger: {
    label: 'Trigger',
    shortLabel: 'Triggers',
    bonusLabel: '+Triggers',
    colorClass: 'text-sky-300',
  },
  defense: {
    label: 'Defense Cube',
    shortLabel: 'Cubes',
    bonusLabel: '+Defense Cubes',
    colorClass: 'text-emerald-300',
  },
  cube: {
    label: 'Power Cube',
    shortLabel: 'Cubes',
    bonusLabel: '+Defense Cubes',
    colorClass: 'text-emerald-300',
  },
  boss: {
    label: 'Boss Spoils',
    shortLabel: 'Boss Spoils',
    bonusLabel: '+Boss Spoils',
    colorClass: 'text-rose-300',
  },
  relic: {
    label: 'Relic',
    shortLabel: 'Relics',
    bonusLabel: '+Relics',
    colorClass: 'text-violet-300',
  },
};

interface ItemTypeIconProps {
  type: ItemIconKind;
  className?: string;
  /** Override default semantic color class (e.g., when placed on a high-contrast gold CTA button). */
  inheritColor?: boolean;
  title?: string;
}

export function ItemTypeIcon({
  type,
  className = 'w-3.5 h-3.5',
  inheritColor = false,
  title,
}: ItemTypeIconProps) {
  const color = inheritColor ? '' : ITEM_ICON_META[type].colorClass;
  const cls = `${className} ${color} shrink-0`.trim();
  const label = title ?? ITEM_ICON_META[type].label;

  let icon;
  switch (type) {
    case 'weapon':
      icon = <Crosshair className={cls} aria-hidden="true" />;
      break;
    case 'projectile':
      icon = <Zap className={cls} aria-hidden="true" />;
      break;
    case 'module':
      icon = <Cpu className={cls} aria-hidden="true" />;
      break;
    case 'modifier':
      icon = <Sliders className={cls} aria-hidden="true" />;
      break;
    case 'multicast':
      icon = <GitFork className={cls} aria-hidden="true" />;
      break;
    case 'trigger':
      icon = <Sparkles className={cls} aria-hidden="true" />;
      break;
    case 'defense':
    case 'cube':
      icon = <Shield className={cls} aria-hidden="true" />;
      break;
    case 'boss':
      icon = <Crown className={cls} aria-hidden="true" />;
      break;
    case 'relic':
      icon = <Gem className={cls} aria-hidden="true" />;
      break;
  }

  return (
    <span className="inline-flex items-center shrink-0" title={label}>
      {icon}
    </span>
  );
}
