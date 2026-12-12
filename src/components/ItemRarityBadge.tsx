import { RARITY_META, Rarity } from '../game/types';

export interface ItemRarityBadgeProps {
  rarity: Rarity;
  size?: '2xs' | 'xs' | 'sm';
  variant?: 'full' | 'short' | 'pip';
  className?: string;
}

const RARITY_BADGE_STYLES: Record<
  Rarity,
  {
    badgeClass: string;
    shortLabel: string;
    glyphHex: string;
  }
> = {
  standard: {
    badgeClass: 'bg-[#1B2230] border-[#7B8BA3]/80 text-[#E2E8F0]',
    shortLabel: 'Std',
    glyphHex: '#CBD5E1',
  },
  brass: {
    badgeClass: 'bg-[#2F1F0B] border-[#F59E0B]/85 text-[#FDE68A]',
    shortLabel: 'Brass',
    glyphHex: '#F59E0B',
  },
  ace: {
    badgeClass:
      'bg-[#0D2439] border-[#38BDF8]/85 text-[#BAE6FD] shadow-[0_0_7px_rgba(56,189,248,0.22)]',
    shortLabel: 'Ace',
    glyphHex: '#38BDF8',
  },
  warden: {
    badgeClass:
      'bg-[#26143A] border-[#C084FC]/85 text-[#E9D5FF] shadow-[0_0_7px_rgba(192,132,252,0.26)]',
    shortLabel: 'Warden',
    glyphHex: '#C084FC',
  },
  mythic: {
    badgeClass:
      'bg-[#0B2B22] border-[#34D399]/90 text-[#A7F3D0] shadow-[0_0_9px_rgba(52,211,153,0.34)]',
    shortLabel: 'Legend',
    glyphHex: '#34D399',
  },
};

function RarityGlyph({ rarity, size }: { rarity: Rarity; size: number }) {
  const fill = RARITY_BADGE_STYLES[rarity].glyphHex;
  if (rarity === 'standard') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 10 10"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle cx="5" cy="5" r="3" fill={fill} />
      </svg>
    );
  }
  if (rarity === 'brass') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 10 10"
        aria-hidden="true"
        className="shrink-0"
      >
        <path d="M5 1L9 5L5 9L1 5Z" fill={fill} />
      </svg>
    );
  }
  if (rarity === 'ace') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 10 10"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M5 0.5L6.4 3.6L9.5 5L6.4 6.4L5 9.5L3.6 6.4L0.5 5L3.6 3.6Z"
          fill={fill}
        />
      </svg>
    );
  }
  if (rarity === 'warden') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 10 10"
        aria-hidden="true"
        className="shrink-0"
      >
        <path d="M5 0.8L9.2 5L5 9.2L0.8 5Z" fill={fill} />
        <path d="M5 3.1L6.9 5L5 6.9L3.1 5Z" fill="#26143A" />
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 10 10"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M5 0.6L6.3 3.4L9.4 3.8L7.1 6L7.7 9.1L5 7.6L2.3 9.1L2.9 6L0.6 3.8L3.7 3.4Z"
        fill={fill}
      />
    </svg>
  );
}

/**
 * Color-coded rarity nameplate badge for Weapons, Ordnance Modules, Power Cubes,
 * and Keystone Relics (both equipped and spare). Pairs distinct tier colors with
 * unique geometric rank glyphs so rarity is unmistakable at a glance.
 */
export function ItemRarityBadge({
  rarity,
  size = 'xs',
  variant = 'full',
  className = '',
}: ItemRarityBadgeProps) {
  const meta = RARITY_META[rarity];
  const style = RARITY_BADGE_STYLES[rarity];

  if (variant === 'pip') {
    const pipDim = size === '2xs' ? 'w-3.5 h-3.5' : size === 'xs' ? 'w-4 h-4' : 'w-5 h-5';
    const glyphSize = size === '2xs' ? 7 : size === 'xs' ? 8 : 10;
    return (
      <span
        title={`Rarity: ${meta.label}`}
        aria-label={`Rarity: ${meta.label}`}
        className={`inline-flex items-center justify-center border rounded-[3px] shrink-0 ${pipDim} ${style.badgeClass} ${className}`}
      >
        <RarityGlyph rarity={rarity} size={glyphSize} />
      </span>
    );
  }

  const sizeClass =
    size === '2xs'
      ? 'px-1 py-[1px] text-[8.5px] leading-none rounded-[3px] gap-0.5'
      : size === 'xs'
        ? 'px-1.5 py-[1.5px] text-[9.5px] leading-none rounded-[3px] gap-1'
        : 'px-1.5 py-0.5 text-[10.5px] leading-none rounded gap-1';
  const glyphSize = size === '2xs' ? 7 : size === 'xs' ? 8 : 9;

  return (
    <span
      title={`Rarity: ${meta.label}`}
      className={`inline-flex items-center justify-center border font-mono-tabular font-bold tracking-tight whitespace-nowrap shrink-0 ${style.badgeClass} ${sizeClass} ${className}`}
    >
      <RarityGlyph rarity={rarity} size={glyphSize} />
      <span>{variant === 'short' ? style.shortLabel : meta.label}</span>
    </span>
  );
}
