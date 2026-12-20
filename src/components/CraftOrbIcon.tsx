import React from 'react';
import type { CraftOrbId } from '../game/types';

interface CraftOrbIconProps {
  orbId: CraftOrbId;
  className?: string;
}

/**
 * Bespoke 32x32 hand-crafted 1930s aviation brass-and-enamel vector icons
 * for the 5 Endgame Craft Orbs. Crisp down to 18px.
 */
export const CraftOrbIcon: React.FC<CraftOrbIconProps> = ({
  orbId,
  className = 'w-6 h-6',
}) => {
  if (orbId === 'add_socket') {
    // Socket Punch — brass die-punch ring with luminous + socket anvil
    return (
      <svg
        viewBox="0 0 32 32"
        className={className}
        fill="none"
        aria-hidden="true"
      >
        <circle cx="16" cy="16" r="13.5" fill="#1C1429" stroke="#FDE047" strokeWidth="1.8" />
        <circle cx="16" cy="16" r="10.2" stroke="#D4A048" strokeWidth="1.3" strokeDasharray="3 2" />
        <rect x="9.5" y="9.5" width="13" height="13" rx="2.5" fill="#2A1C40" stroke="#FDE68A" strokeWidth="1.4" />
        <path d="M16 12V20M12 16H20" stroke="#FFFBEB" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="16" cy="4.2" r="1.4" fill="#FEF08A" />
        <circle cx="16" cy="27.8" r="1.4" fill="#FEF08A" />
      </svg>
    );
  }

  if (orbId === 'remove_locked_mod') {
    // Rivet-Breaker Torch — amber-crimson blowtorch flame breaking a riveted brass seal
    return (
      <svg
        viewBox="0 0 32 32"
        className={className}
        fill="none"
        aria-hidden="true"
      >
        <circle cx="16" cy="16" r="13.5" fill="#231214" stroke="#FB7185" strokeWidth="1.8" />
        <path
          d="M16 6.5C19.2 10.6 22 13.6 22 17.5C22 21 19.3 23.8 16 23.8C12.7 23.8 10 21 10 17.5C10 13.6 12.8 10.6 16 6.5Z"
          fill="#E11D48"
          stroke="#FDE047"
          strokeWidth="1.3"
        />
        <path
          d="M16 11.4C17.8 14 19 15.8 19 18C19 19.8 17.6 21.2 16 21.2C14.4 21.2 13 19.8 13 18C13 15.8 14.2 14 16 11.4Z"
          fill="#FEF08A"
        />
        <path d="M9.5 23.5L22.5 10.5" stroke="#1C1418" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M9.5 23.5L22.5 10.5" stroke="#FDA4AF" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }

  if (orbId === 'upgrade_mod') {
    // Temper Forge — amethyst-gold ascending chevron anvil crystal
    return (
      <svg
        viewBox="0 0 32 32"
        className={className}
        fill="none"
        aria-hidden="true"
      >
        <circle cx="16" cy="16" r="13.5" fill="#1C1030" stroke="#C084FC" strokeWidth="1.8" />
        <polygon
          points="16,5.8 24.5,14.8 16,26.2 7.5,14.8"
          fill="#7E22CE"
          stroke="#FDE68A"
          strokeWidth="1.4"
        />
        <path
          d="M11.6 15.8L16 11.2L20.4 15.8"
          stroke="#FFFBEB"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12.6 20L16 16.5L19.4 20"
          stroke="#FDE047"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (orbId === 'reroll_mod') {
    // Flux Caliper — cobalt-brass rotary dial with twin flux arrows
    return (
      <svg
        viewBox="0 0 32 32"
        className={className}
        fill="none"
        aria-hidden="true"
      >
        <circle cx="16" cy="16" r="13.5" fill="#0F1C2E" stroke="#38BDF8" strokeWidth="1.8" />
        <path
          d="M22.5 13.2A7.2 7.2 0 0 0 10.2 11.4"
          stroke="#7DD3FC"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path d="M22.8 9.2V13.6H18.4" stroke="#FEF08A" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        <path
          d="M9.5 18.8A7.2 7.2 0 0 0 21.8 20.6"
          stroke="#7DD3FC"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path d="M9.2 22.8V18.4H13.6" stroke="#FEF08A" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="16" cy="16" r="2.6" fill="#FDE68A" stroke="#0F172A" strokeWidth="1.1" />
      </svg>
    );
  }

  if (orbId === 'tune_cube_synergy') {
    // Gyro-Aligner — teal-emerald brass gimbal rings with cardinal alignment reticle
    return (
      <svg
        viewBox="0 0 32 32"
        className={className}
        fill="none"
        aria-hidden="true"
      >
        <circle cx="16" cy="16" r="13.5" fill="#0B1F22" stroke="#2DD4BF" strokeWidth="1.8" />
        <ellipse
          cx="16"
          cy="16"
          rx="9.8"
          ry="4.8"
          transform="rotate(-32 16 16)"
          stroke="#D4A048"
          strokeWidth="1.5"
        />
        <ellipse
          cx="16"
          cy="16"
          rx="9.8"
          ry="4.8"
          transform="rotate(32 16 16)"
          stroke="#5EEAD4"
          strokeWidth="1.4"
        />
        <path
          d="M16 5.2V8.2M16 23.8V26.8M5.2 16H8.2M23.8 16H26.8"
          stroke="#FDE68A"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="16" cy="16" r="3.1" fill="#14B8A6" stroke="#FEF08A" strokeWidth="1.3" />
        <circle cx="16" cy="16" r="1.1" fill="#FFFBEB" />
      </svg>
    );
  }

  if (orbId === 'graft') {
    // Graft Torch: teal splice flame joining two brass plates
    return (
      <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
        <circle cx="16" cy="16" r="13.5" fill="#0F2220" stroke="#5EEAD4" strokeWidth="1.8" />
        <rect x="6.5" y="17" width="8.5" height="6" rx="1.2" fill="#8A6A2E" stroke="#FDE68A" strokeWidth="1.2" />
        <rect x="17" y="17" width="8.5" height="6" rx="1.2" fill="#8A6A2E" stroke="#FDE68A" strokeWidth="1.2" />
        <path
          d="M16 6.5C18.4 9.6 20 11.8 20 14.2C20 16.4 18.2 18.2 16 18.2C13.8 18.2 12 16.4 12 14.2C12 11.8 13.6 9.6 16 6.5Z"
          fill="#14B8A6"
          stroke="#CCFBF1"
          strokeWidth="1.2"
        />
        <path d="M16 10.4C17.2 12.1 17.9 13.2 17.9 14.4C17.9 15.5 17 16.3 16 16.3C15 16.3 14.1 15.5 14.1 14.4C14.1 13.2 14.8 12.1 16 10.4Z" fill="#F0FDFA" />
        <path d="M15 20H17" stroke="#FEF08A" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (orbId === 'infusion_core') {
    // Infusion Core: fuchsia core in a brass cage with an upward chevron
    return (
      <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
        <circle cx="16" cy="16" r="13.5" fill="#200F24" stroke="#F0ABFC" strokeWidth="1.8" />
        <circle cx="16" cy="16" r="8.6" stroke="#D4A048" strokeWidth="1.4" />
        <path d="M16 7.4V24.6M7.4 16H24.6" stroke="#D4A048" strokeWidth="1" strokeDasharray="2 2" />
        <circle cx="16" cy="16" r="5" fill="#A21CAF" stroke="#FDE68A" strokeWidth="1.3" />
        <path d="M13.4 17.4L16 14.6L18.6 17.4" stroke="#FFFBEB" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  // lock_upgrade_mod — Rivet-Seal Forge: crimson-brass riveted lock with ascending spark
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="13.5" fill="#23160D" stroke="#F59E0B" strokeWidth="1.8" />
      <path
        d="M12.2 14.5V11.8C12.2 9.7 13.9 8 16 8C18.1 8 19.8 9.7 19.8 11.8V14.5"
        stroke="#FDE68A"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <rect
        x="9.5"
        y="14.2"
        width="13"
        height="10.2"
        rx="2.2"
        fill="#B45309"
        stroke="#FEF08A"
        strokeWidth="1.4"
      />
      <path d="M16 21.4V17M13.6 19.2L16 16.8L18.4 19.2" stroke="#FFFBEB" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};
