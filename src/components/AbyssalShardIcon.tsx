export function AbyssalShardIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M12 2L19 9.5L12 22L5 9.5L12 2Z"
        fill="url(#mawShardGrad)"
        stroke="#F5C563"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M12 2V22M5 9.5H19"
        stroke="#E0F2FE"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      <defs>
        <linearGradient id="mawShardGrad" x1="5" y1="2" x2="19" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5EEAD4" />
          <stop offset="55%" stopColor="#0D9488" />
          <stop offset="100%" stopColor="#134E4A" />
        </linearGradient>
      </defs>
    </svg>
  );
}
