interface ToggleSwitchProps {
  checked: boolean;
  onToggle: () => void;
  ariaLabel: string;
  tone?: 'emerald' | 'amber' | 'sky';
  size?: 'sm' | 'md';
}

const TRACK_ACTIVE: Record<NonNullable<ToggleSwitchProps['tone']>, string> = {
  emerald: 'bg-emerald-500/35 border-emerald-400/80',
  amber: 'bg-amber-500/30 border-[#F5B041]/85',
  sky: 'bg-sky-500/35 border-sky-400/80',
};

const THUMB_ACTIVE: Record<NonNullable<ToggleSwitchProps['tone']>, string> = {
  emerald: 'bg-emerald-300',
  amber: 'bg-[#FDE047]',
  sky: 'bg-sky-300',
};

export function ToggleSwitch({
  checked,
  onToggle,
  ariaLabel,
  tone = 'emerald',
  size = 'md',
}: ToggleSwitchProps) {
  const trackSize = size === 'sm' ? 'w-10 h-5' : 'w-11 h-6';
  const thumbSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const thumbShift =
    size === 'sm'
      ? checked
        ? 'translate-x-5'
        : 'translate-x-0.5'
      : checked
        ? 'translate-x-5'
        : 'translate-x-1';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onToggle}
      className={`relative inline-flex items-center shrink-0 rounded-full border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C563] ${trackSize} ${
        checked ? TRACK_ACTIVE[tone] : 'bg-[#1D2432] border-[#384357]'
      }`}
    >
      <span
        className={`inline-block rounded-full transition-transform ${thumbSize} ${thumbShift} ${
          checked ? THUMB_ACTIVE[tone] : 'bg-[#9AA5B8]'
        }`}
      />
    </button>
  );
}
