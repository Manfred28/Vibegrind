interface SolarSealIconProps {
  size?: number;
  className?: string;
}

/**
 * Crisp 8-point sunburst gilded medallion representing Eternal Light Solar Seals.
 */
export function SolarSealIcon({
  size = 16,
  className = '',
}: SolarSealIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`inline-block shrink-0 ${className}`}
    >
      {/* 8-point sunburst rays */}
      <path
        d="M12 1.8 L14 6.6 L19.2 4.8 L17.4 10 L22.2 12 L17.4 14 L19.2 19.2 L14 17.4 L12 22.2 L10 17.4 L4.8 19.2 L6.6 14 L1.8 12 L6.6 10 L4.8 4.8 L10 6.6 Z"
        fill="#F6D57A"
        stroke="#B47B24"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Inner gilded brass ring */}
      <circle
        cx="12"
        cy="12"
        r="5.2"
        fill="#2C1D0B"
        stroke="#FFF7D6"
        strokeWidth="1.25"
      />
      {/* Radiant ivory-gold core diamond */}
      <polygon
        points="12,8.4 15.6,12 12,15.6 8.4,12"
        fill="#FFFDF5"
        stroke="#F5B041"
        strokeWidth="0.9"
      />
    </svg>
  );
}
