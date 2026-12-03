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

/**
 * Bespoke 1930s aviation & ordnance micro-emblems engineered for crisp 12–16px readability.
 * Replaces generic icon-library glyphs across Campaign Map, Hangar, Defense Bay, and EndModal.
 */
function renderEmblemSvg(type: ItemIconKind, cls: string) {
  switch (type) {
    case 'weapon':
      // Vintage twin-wing gun chassis & breech sight emblem
      return (
        <svg viewBox="0 0 16 16" fill="none" className={cls} aria-hidden="true">
          <path
            d="M2 7.2H11.5L14.5 8L11.5 8.8H2V7.2Z"
            fill="currentColor"
          />
          <path
            d="M4.5 4.2H10.5L11.8 5.6H5.4L4.5 4.2Z"
            fill="currentColor"
            fillOpacity="0.82"
          />
          <path
            d="M4.5 11.8H10.5L11.8 10.4H5.4L4.5 11.8Z"
            fill="currentColor"
            fillOpacity="0.82"
          />
          <rect x="3" y="5.5" width="2.2" height="5" rx="0.5" fill="currentColor" />
          <circle cx="8" cy="8" r="1.2" fill="#0B111E" />
        </svg>
      );

    case 'projectile':
      // Machined 1930s finned brass artillery shell / rocket
      return (
        <svg viewBox="0 0 16 16" fill="none" className={cls} aria-hidden="true">
          <path
            d="M13.8 2.2C11.4 2.4 8.7 3.7 6.8 5.6L5.1 7.3L8.7 10.9L10.4 9.2C12.3 7.3 13.6 4.6 13.8 2.2Z"
            fill="currentColor"
          />
          <path
            d="M5.2 6.8L2.5 7.4L4.3 9.2L5.2 6.8ZM9.2 10.8L8.6 13.5L6.8 11.7L9.2 10.8Z"
            fill="currentColor"
            fillOpacity="0.8"
          />
          <path
            d="M2.2 13.8L4.8 11.2"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="9.8" cy="6.2" r="1.1" fill="#0B111E" />
        </svg>
      );

    case 'module':
      // Riveted brass ordnance canister with core port
      return (
        <svg viewBox="0 0 16 16" fill="none" className={cls} aria-hidden="true">
          <path
            d="M8 1.6L13.4 4.8V11.2L8 14.4L2.6 11.2V4.8L8 1.6Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="8" cy="8" r="2.6" fill="currentColor" />
          <path
            d="M8 3.2V4.6M8 11.4V12.8M3.8 5.6L5 6.3M11 9.7L12.2 10.4"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'modifier':
      // Precision brass vernier gear & tuning caliper
      return (
        <svg viewBox="0 0 16 16" fill="none" className={cls} aria-hidden="true">
          <path
            d="M7 1.8H9L9.4 3.4C9.9 3.6 10.3 3.8 10.7 4.1L12.3 3.6L13.3 5.3L12.1 6.5C12.2 7 12.2 7.5 12.2 8C12.2 8.5 12.2 9 12.1 9.5L13.3 10.7L12.3 12.4L10.7 11.9C10.3 12.2 9.9 12.4 9.4 12.6L9 14.2H7L6.6 12.6C6.1 12.4 5.7 12.2 5.3 11.9L3.7 12.4L2.7 10.7L3.9 9.5C3.8 9 3.8 8.5 3.8 8C3.8 7.5 3.8 7 3.9 6.5L2.7 5.3L3.7 3.6L5.3 4.1C5.7 3.8 6.1 3.6 6.6 3.4L7 1.8Z"
            fill="currentColor"
          />
          <circle cx="8" cy="8" r="2.3" fill="#0B111E" />
        </svg>
      );

    case 'multicast':
      // Triple-barrel brass fan salvo split
      return (
        <svg viewBox="0 0 16 16" fill="none" className={cls} aria-hidden="true">
          <path
            d="M2.5 8H6.2M6.2 8L12.8 3.2M6.2 8H13.6M6.2 8L12.8 12.8"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="13" cy="3.2" r="1.4" fill="currentColor" />
          <circle cx="13.8" cy="8" r="1.4" fill="currentColor" />
          <circle cx="13" cy="12.8" r="1.4" fill="currentColor" />
          <circle cx="3.2" cy="8" r="1.5" fill="currentColor" />
        </svg>
      );

    case 'trigger':
      // Clockwork chain-relay spark & link arrow
      return (
        <svg viewBox="0 0 16 16" fill="none" className={cls} aria-hidden="true">
          <circle
            cx="4.2"
            cy="8"
            r="2.4"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M6.8 8H10.2"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M11.6 3L8.8 8H11.4L9.8 13L14.2 7.2H11.5L11.6 3Z"
            fill="currentColor"
          />
        </svg>
      );

    case 'defense':
    case 'cube':
      // Riveted isometric airframe Power Cube block
      return (
        <svg viewBox="0 0 16 16" fill="none" className={cls} aria-hidden="true">
          <path
            d="M8 1.8L13.5 4.9V11.1L8 14.2L2.5 11.1V4.9L8 1.8Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M2.7 5.1L8 8.1L13.3 5.1M8 8.1V14"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <circle cx="8" cy="5.1" r="1.25" fill="currentColor" />
        </svg>
      );

    case 'boss':
      // Imperial spiked Pickelhaube warlord helm & wings
      return (
        <svg viewBox="0 0 16 16" fill="none" className={cls} aria-hidden="true">
          <path
            d="M8 1.4L9.2 4.6H6.8L8 1.4Z"
            fill="currentColor"
          />
          <path
            d="M3.2 10.6C3.2 7.4 5.3 4.8 8 4.8C10.7 4.8 12.8 7.4 12.8 10.6H3.2Z"
            fill="currentColor"
          />
          <path
            d="M2 11.2H14L13.1 13.2H2.9L2 11.2Z"
            fill="currentColor"
            fillOpacity="0.88"
          />
          <path
            d="M5.6 8.6L7.2 9.4L5.6 9.9M10.4 8.6L8.8 9.4L10.4 9.9"
            stroke="#0B111E"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'relic':
      // Winged aviator jewel medallion
      return (
        <svg viewBox="0 0 16 16" fill="none" className={cls} aria-hidden="true">
          <path
            d="M1.2 6.6L5.2 7.4L4.2 9.8L1.8 8.8L1.2 6.6ZM14.8 6.6L10.8 7.4L11.8 9.8L14.2 8.8L14.8 6.6Z"
            fill="currentColor"
            fillOpacity="0.82"
          />
          <path
            d="M8 2.6L11.4 8L8 13.4L4.6 8L8 2.6Z"
            fill="currentColor"
          />
          <path
            d="M8 5.2L9.6 8L8 10.8L6.4 8L8 5.2Z"
            fill="#0B111E"
            fillOpacity="0.48"
          />
        </svg>
      );
  }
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

  return (
    <span className="inline-flex items-center shrink-0" title={label}>
      {renderEmblemSvg(type, cls)}
    </span>
  );
}
