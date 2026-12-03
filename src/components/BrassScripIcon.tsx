interface BrassScripIconProps {
  size?: number;
  className?: string;
}

/**
 * Bespoke stamped antique-brass aviator coin emblem for Winghound's Brass Scrip currency.
 */
export function BrassScripIcon({
  size = 16,
  className = '',
}: BrassScripIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <circle
        cx="12"
        cy="12"
        r="10.2"
        fill="#D4A048"
        stroke="#1C1510"
        strokeWidth="1.6"
      />
      <circle
        cx="12"
        cy="12"
        r="7.8"
        fill="#B8822E"
        stroke="#FDE047"
        strokeWidth="1.15"
      />
      {/* Stamped winged-chevron coin crest */}
      <path
        d="M6.5 11.4L12 8.2L17.5 11.4L15.4 12.9L12 10.9L8.6 12.9L6.5 11.4Z"
        fill="#FEF08A"
      />
      <path
        d="M8.5 14.3L12 12.4L15.5 14.3L12 16.4L8.5 14.3Z"
        fill="#78350F"
      />
      {/* Subtle rim glint */}
      <circle cx="8.2" cy="7.4" r="1.1" fill="#FEF9C3" opacity="0.9" />
    </svg>
  );
}
