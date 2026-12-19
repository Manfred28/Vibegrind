import React from 'react';
import type { BountyVariant } from '../game/types';

interface BountySealIconProps {
  variant: BountyVariant;
  className?: string;
  /** Optional hover tooltip (e.g. issuer and Mark); makes the seal an accessible image. */
  title?: string;
}

/**
 * Bespoke 32x32 hand-crafted 1930s aviation wax-and-brass Bounty Contract seals
 * distinguishing all six Bounty contract variants.
 */
export const BountySealIcon: React.FC<BountySealIconProps> = ({
  variant,
  className = 'w-6 h-6',
  title,
}) => {
  const a11y = title
    ? ({ role: 'img', 'aria-label': title } as const)
    : ({ 'aria-hidden': true } as const);
  const tip = title ? <title>{title}</title> : null;
  if (variant === 'double_boss') {
    // Twin-Crown Amethyst-Brass Seal
    return (
      <svg viewBox="0 0 32 32" className={className} fill="none" {...a11y}>
        {tip}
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

  if (variant === 'boss_rush') {
    // Tri-Ace Warrant — Gilded Royal Triad Seal
    return (
      <svg viewBox="0 0 32 32" className={className} fill="none" {...a11y}>
        {tip}
        <path d="M10.5 22L8 30L13 27.5L15 30V22Z" fill="#92400E" stroke="#FDE68A" strokeWidth="1" />
        <path d="M21.5 22L24 30L19 27.5L17 30V22Z" fill="#92400E" stroke="#FDE68A" strokeWidth="1" />
        <circle cx="16" cy="14" r="11.5" fill="#451A03" stroke="#FBBF24" strokeWidth="1.9" />
        <circle cx="16" cy="14" r="8.4" fill="#78350F" stroke="#FEF08A" strokeWidth="1.2" />
        <path
          d="M16 7.8L18.2 12.2L22.6 11.6L19.6 15.2L21 19.2L16 17L11 19.2L12.4 15.2L9.4 11.6L13.8 12.2L16 7.8Z"
          fill="#FDE047"
          stroke="#451A03"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="14" r="1.6" fill="#B45309" />
      </svg>
    );
  }

  if (variant === 'convoy_intercept') {
    // Convoy Intercept — Amber-Brass Escort Shield Seal
    return (
      <svg viewBox="0 0 32 32" className={className} fill="none" {...a11y}>
        {tip}
        <path d="M10.5 22L8 30L13 27.5L15 30V22Z" fill="#B45309" stroke="#FDE68A" strokeWidth="1" />
        <path d="M21.5 22L24 30L19 27.5L17 30V22Z" fill="#B45309" stroke="#FDE68A" strokeWidth="1" />
        <circle cx="16" cy="14" r="11.5" fill="#431407" stroke="#F59E0B" strokeWidth="1.9" />
        <circle cx="16" cy="14" r="8.4" fill="#92400E" stroke="#FDE68A" strokeWidth="1.2" />
        <path
          d="M16 8.4L21.2 10.6V14.4C21.2 17.3 18.9 19.2 16 20.2C13.1 19.2 10.8 17.3 10.8 14.4V10.6L16 8.4Z"
          fill="#FBBF24"
          stroke="#431407"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path d="M13.5 14H18.5M16 11.5V16.5" stroke="#431407" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (variant === 'stalker_hunt') {
    // Stalker Hunt — Midnight Violet Predator Eye Seal
    return (
      <svg viewBox="0 0 32 32" className={className} fill="none" {...a11y}>
        {tip}
        <path d="M10.5 22L8 30L13 27.5L15 30V22Z" fill="#5B21B6" stroke="#DDD6FE" strokeWidth="1" />
        <path d="M21.5 22L24 30L19 27.5L17 30V22Z" fill="#5B21B6" stroke="#DDD6FE" strokeWidth="1" />
        <circle cx="16" cy="14" r="11.5" fill="#1E1B4B" stroke="#A78BFA" strokeWidth="1.9" />
        <circle cx="16" cy="14" r="8.4" fill="#4C1D95" stroke="#E9D5FF" strokeWidth="1.2" />
        <path
          d="M9.4 14C11.3 11 13.5 9.8 16 9.8C18.5 9.8 20.7 11 22.6 14C20.7 17 18.5 18.2 16 18.2C13.5 18.2 11.3 17 9.4 14Z"
          fill="#EDE9FE"
          stroke="#2E1065"
          strokeWidth="1.1"
        />
        <ellipse cx="16" cy="14" rx="1.6" ry="3.4" fill="#6D28D9" />
      </svg>
    );
  }

  if (variant === 'black_market_heist') {
    // Black-Market Heist — Crimson Double-Diamond Flare Seal
    return (
      <svg viewBox="0 0 32 32" className={className} fill="none" {...a11y}>
        {tip}
        <path d="M10.5 22L8 30L13 27.5L15 30V22Z" fill="#9F1239" stroke="#FDA4AF" strokeWidth="1" />
        <path d="M21.5 22L24 30L19 27.5L17 30V22Z" fill="#9F1239" stroke="#FDA4AF" strokeWidth="1" />
        <circle cx="16" cy="14" r="11.5" fill="#4C0519" stroke="#FB7185" strokeWidth="1.9" />
        <circle cx="16" cy="14" r="8.4" fill="#BE123C" stroke="#FDE047" strokeWidth="1.2" />
        <path
          d="M16 8.2L21.4 14L16 19.8L10.6 14L16 8.2Z"
          fill="#FDE047"
          stroke="#4C0519"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path d="M16 10.8L18.8 14L16 17.2L13.2 14L16 10.8Z" fill="#E11D48" />
      </svg>
    );
  }

  // standard — Crimson Wax Aviation Warrant Seal with crosshair star
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" {...a11y}>
        {tip}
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
