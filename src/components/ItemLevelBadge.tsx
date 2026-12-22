interface ItemLevelBadgeProps {
  level: number;
  size?: 'xs' | 'sm';
  compactLabel?: boolean;
  className?: string;
}

/**
 * High-contrast vintage brass nameplate badge for displaying Item Level (`iLvl`)
 * on Weapons, Ordnance Modules, and Power Cubes. Visually steps up in warmth
 * and luminance as Item Level rises so players can judge strength at a glance.
 */
export function ItemLevelBadge({
  level,
  size = 'sm',
  compactLabel = false,
  className = '',
}: ItemLevelBadgeProps) {
  const safeLevel = Math.max(1, Math.floor(level));

  const tierStyle =
    safeLevel >= 61
      ? 'bg-[#3C1F16] border-[#FBBF24] text-[#FFFBEB] shadow-[0_0_8px_rgba(251,191,36,0.28)]'
      : safeLevel >= 41
        ? 'bg-[#332412] border-[#F59E0B]/85 text-[#FDE68A]'
        : safeLevel >= 21
          ? 'bg-[#282115] border-[#D4A048]/75 text-[#FCD34D]'
          : safeLevel >= 11
            ? 'bg-[#23222B] border-[#A78BFA]/65 text-[#E9D5FF]'
            : 'bg-[#1D2434] border-[#64748B]/70 text-[#E2E8F0]';

  const sizeStyle =
    size === 'xs'
      ? 'px-1.5 py-[2px] text-[11px] leading-none rounded-[3px]'
      : 'px-1.5 py-0.5 text-[11px] leading-none rounded';

  return (
    <span
      title={`Item Level ${safeLevel}`}
      className={`inline-flex items-center justify-center border font-mono-tabular font-bold tracking-tight whitespace-nowrap shrink-0 ${tierStyle} ${sizeStyle} ${className}`}
    >
      {compactLabel ? `iL${safeLevel}` : `iLvl ${safeLevel}`}
    </span>
  );
}
