import { useEffect, useRef, useState } from 'react';

function readIsPortrait(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(orientation: portrait)').matches;
  }
  return window.innerHeight > window.innerWidth;
}

/** Live `(orientation: portrait)` media state. */
export function usePortraitOrientation(): boolean {
  const [isPortrait, setIsPortrait] = useState<boolean>(readIsPortrait);
  useEffect(() => {
    const update = () => setIsPortrait(readIsPortrait());
    const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(orientation: portrait)') : null;
    mq?.addEventListener?.('change', update);
    window.addEventListener('resize', update);
    return () => {
      mq?.removeEventListener?.('change', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  return isPortrait;
}

/**
 * Phones held upright letterbox the 1280×720 arena to ~0.3 scale, which makes bullets and the
 * hitbox a few pixels wide. During a sortie on touch devices we require landscape: while the
 * device is portrait the combat sim is paused and an overlay asks the player to rotate.
 * Menus keep their portrait layout. Returns whether the overlay should show.
 */
export function useLandscapeGate(
  isPlaying: boolean,
  isTouchDevice: boolean,
  setCombatPaused: (paused: boolean) => void
): boolean {
  const isPortrait = usePortraitOrientation();
  const needsLandscape = isPlaying && isTouchDevice && isPortrait;
  const pausedByGateRef = useRef(false);
  useEffect(() => {
    if (needsLandscape && !pausedByGateRef.current) {
      pausedByGateRef.current = true;
      setCombatPaused(true);
    } else if (!needsLandscape && pausedByGateRef.current) {
      pausedByGateRef.current = false;
      if (isPlaying) setCombatPaused(false);
    }
  }, [needsLandscape, isPlaying, setCombatPaused]);
  return needsLandscape;
}
