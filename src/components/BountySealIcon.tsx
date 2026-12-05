import React from 'react';
import type { BountyVariant } from '../game/types';

interface BountySealIconProps {
  variant: BountyVariant;
  className?: string;
}

/**
 * Bespoke 32x32 hand-crafted 1930s aviation wax-and-brass Bounty Contract seals
 * distinguishing Standard, Double Boss, and Gilded Baron Ambush bounties.
 */
export const BountySealIcon: React.FC<BountySealIconProps> = ({
  variant,
  className = 'w-6 h-6',
}) => {
  if (variant === 'baron_ambush') {
    // Gilded Bullion Vault Seal — gold bullion crown with crimson treasury ribbon
    return (
      <svg
        viewBox="0 0 32 32"
        className={className}
        fill="none"
        aria-hidden="true"
      >
        <path d="M10.5 22L8 30L13 27.5L15 30V22Z" fill="#B91C1C" stroke="#FDE047" strokeWidth="1" />
        <path d="M21.5 22L24 30L19 27.5L17 30V22Z" fill="#B91C1C" stroke="#FDE047" strokeWidth="1" />
        <circle cx="16" cy="14" r="11.5" fill="#78350F" stroke="#FDE047" strokeWidth="1.9" />
        <circle cx="16" cy="14" r="8.4" fill="#D97706" stroke="#FEF9C3" strokeWidth="1.2" />
        <path
          d="M10.5 17L11.8 10.5L16 13.5L20.2 10.5L21.5 17H10.5Z"
          fill="#FFFBEB"
          stroke="#451A03"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="15.2" r="1.3" fill="#DC2626" />
      </svg>
    );
  }

  if (variant === 'double_boss') {
    // Twin-Crown Amethyst-Brass Seal — dual crossed swords / twin boss crowns
    return (
      <svg
        viewBox="0 0 32 32"
        className={className}
        fill="none"
        aria-hidden="true"
      >
        <path d="M10.5 22L8 30L13 27.5L15 30V22Z" fill="#6B21A8" stroke="#E9D5FF" strokeWidth="1" />
        <path d="M21.5 22L24 30L19 27.5L17 30V22Z" fill="#6B21A8" stroke="#E9D5FF" strokeWidth="1" />
        <circle cx="16" cy="14" r="11.5" fill="#3B0764" stroke="#C084FC" strokeWidth="1.9" />
        <circle cx="16" cy="14" r="8.4" fill="#581C87" stroke="#FDE047" strokeWidth="1.2" />
        <path
          d="M9.6 17.5L10.8 11.4L13.4 13.8L16 10.2L18.6 13.8L21.2 11.4L22.4 17.5H9.6Z"
          fill="#FDE047"
          stroke="#2E1065"
          strokeWidth="1.05"
          strokeLinejoin="round"
        />
        <circle cx="13.2" cy="15.5" r="1.2" fill="#E9D5FF" />
        <circle cx="18.8" cy="15.5" r="1.2" fill="#E9D5FF" />
      </svg>
    );
  }

  // standard — Crimson Wax Aviation Warrant Seal with crosshair star
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <path d="M10.5 22L8 30L13 27.5L15 30V22Z" fill="#991B1B" stroke="#F5B041" strokeWidth="1" />
      <path d="M21.5 22L24 30L19 27.5L17 30V22Z" fill="#991B1B" stroke="#F5B041" strokeWidth="1" />
      <circle cx="16" cy="14" r="11.5" fill="#7F1D1D" stroke="#F5B041" strokeWidth="1.9" />
      <circle cx="16" cy="14" r="8.4" fill="#DC2626" stroke="#FEF08A" strokeWidth="1.2" />
      <circle cx="16" cy="14" r="4.3" stroke="#FFFBEB" strokeWidth="1.4" />
      <path d="M16 8.2V11.2M16 16.8V19.8M10.2 14H13.2M18.8 14H21.8" stroke="#FFFBEB" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="16" cy="14" r="1.5" fill="#FDE047" />
    </svg>
  );
};
