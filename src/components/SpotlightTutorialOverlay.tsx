import { Sparkles, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';

export type SpotlightAccent = 'sky' | 'emerald' | 'amethyst' | 'rose' | 'brass';

export interface SpotlightTutorialOverlayProps {
  active: boolean;
  /** CSS selector for the interactive button/slot to spotlight. If omitted or unmounted, centers cleanly. */
  targetSelector?: string;
  stepLabel?: string;
  title: string;
  body: ReactNode;
  detailNote?: ReactNode;
  /** Optional primary action button inside the callout (e.g., "Got It" or "Resume Combat"). */
  ctaLabel?: string;
  onCta?: () => void;
  /** Always-present Skip Tutorial handler. */
  onSkip: () => void;
  skipLabel?: string;
  accent?: SpotlightAccent;
  /** Keep spotlight hole pointer-events-none so the player clicks the actual highlighted control directly. */
  interactiveTarget?: boolean;
  /** Override z-index Tailwind class (default z-50). */
  zIndexClass?: string;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

const ACCENT_STYLES: Record<
  SpotlightAccent,
  {
    ringBorder: string;
    ringGlow: string;
    cardBorder: string;
    stepText: string;
    ctaClass: string;
  }
> = {
  sky: {
    ringBorder: 'border-sky-400',
    ringGlow: 'shadow-[0_0_0_2px_rgba(56,189,248,0.55),0_0_24px_rgba(56,189,248,0.5)]',
    cardBorder: 'border-sky-400/70',
    stepText: 'text-sky-300',
    ctaClass: 'bg-sky-400 hover:bg-sky-300 text-[#07131E]',
  },
  emerald: {
    ringBorder: 'border-emerald-400',
    ringGlow: 'shadow-[0_0_0_2px_rgba(52,211,153,0.55),0_0_24px_rgba(52,211,153,0.5)]',
    cardBorder: 'border-emerald-400/70',
    stepText: 'text-emerald-300',
    ctaClass: 'bg-emerald-400 hover:bg-emerald-300 text-[#071318]',
  },
  amethyst: {
    ringBorder: 'border-purple-400',
    ringGlow: 'shadow-[0_0_0_2px_rgba(192,132,252,0.55),0_0_24px_rgba(192,132,252,0.5)]',
    cardBorder: 'border-purple-400/75',
    stepText: 'text-purple-300',
    ctaClass: 'bg-purple-400 hover:bg-purple-300 text-[#0E091A]',
  },
  rose: {
    ringBorder: 'border-rose-400',
    ringGlow: 'shadow-[0_0_0_2px_rgba(251,113,133,0.55),0_0_24px_rgba(244,63,94,0.5)]',
    cardBorder: 'border-rose-400/75',
    stepText: 'text-rose-300',
    ctaClass: 'bg-rose-500 hover:bg-rose-400 text-[#FFFBEB]',
  },
  brass: {
    ringBorder: 'border-[#F5B041]',
    ringGlow: 'shadow-[0_0_0_2px_rgba(245,176,65,0.55),0_0_24px_rgba(212,160,72,0.5)]',
    cardBorder: 'border-[#D4A048]/80',
    stepText: 'text-[#F5B041]',
    ctaClass: 'bg-[#D4A048] hover:bg-[#E5B45D] text-[#0B111E]',
  },
};

const PAD = 7;

export function SpotlightTutorialOverlay({
  active,
  targetSelector,
  stepLabel,
  title,
  body,
  detailNote,
  ctaLabel,
  onCta,
  onSkip,
  skipLabel = 'Skip Tutorial',
  accent = 'sky',
  interactiveTarget = true,
  zIndexClass = 'z-50',
}: SpotlightTutorialOverlayProps) {
  const [rect, setRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  });

  useLayoutEffect(() => {
    if (!active) {
      setRect(null);
      return;
    }

    const getVisibleBoundsForElement = (
      el: HTMLElement,
      vw: number,
      vh: number
    ): { top: number; bottom: number; left: number; right: number } => {
      let top = 0;
      let bottom = vh;
      let left = 0;
      let right = vw;
      let parent = el.parentElement;
      while (parent && parent !== document.body && parent !== document.documentElement) {
        const style = window.getComputedStyle(parent);
        const oy = style.overflowY;
        const ox = style.overflowX;
        if (oy === 'auto' || oy === 'scroll' || oy === 'hidden' || oy === 'clip') {
          const pr = parent.getBoundingClientRect();
          top = Math.max(top, pr.top);
          bottom = Math.min(bottom, pr.bottom);
        }
        if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') {
          const pr = parent.getBoundingClientRect();
          left = Math.max(left, pr.left);
          right = Math.min(right, pr.right);
        }
        parent = parent.parentElement;
      }
      return { top, bottom, left, right };
    };

    let autoScrollAttempts = 0;
    const MAX_AUTO_SCROLL_ATTEMPTS = 5;

    const measure = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport({ w: vw, h: vh });

      if (!targetSelector) {
        setRect(null);
        return;
      }
      const el = document.querySelector<HTMLElement>(targetSelector);
      if (!el) {
        setRect(null);
        return;
      }
      let r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) {
        setRect(null);
        return;
      }

      const bounds = getVisibleBoundsForElement(el, vw, vh);
      const isClippedVertically =
        r.top < bounds.top + 8 || r.bottom > bounds.bottom - 8;
      const isClippedHorizontally =
        r.left < bounds.left + 8 || r.right > bounds.right - 8;

      // Immediately scroll clipped targets into the center of their scroll container so
      // the spotlight never highlights an area hidden behind a modal header or off-screen.
      if (
        autoScrollAttempts < MAX_AUTO_SCROLL_ATTEMPTS &&
        (isClippedVertically || isClippedHorizontally)
      ) {
        autoScrollAttempts += 1;
        el.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'nearest' });
        r = el.getBoundingClientRect();
      }

      const clampedBounds = getVisibleBoundsForElement(el, vw, vh);
      // If still completely outside the visible scroll container, fall back to centered card
      if (
        r.bottom <= clampedBounds.top + 4 ||
        r.top >= clampedBounds.bottom - 4 ||
        r.right <= clampedBounds.left + 4 ||
        r.left >= clampedBounds.right - 4
      ) {
        setRect(null);
        return;
      }

      const top = Math.max(clampedBounds.top + 2, Math.max(4, r.top - PAD));
      const left = Math.max(clampedBounds.left + 2, Math.max(4, r.left - PAD));
      const right = Math.min(clampedBounds.right - 2, Math.min(vw - 4, r.right + PAD));
      const bottom = Math.min(clampedBounds.bottom - 2, Math.min(vh - 4, r.bottom + PAD));
      setRect({
        top,
        left,
        width: Math.max(0, right - left),
        height: Math.max(0, bottom - top),
        right,
        bottom,
      });
    };

    measure();
    let rafId = 0;
    const scheduleMeasure = () => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(measure);
    };

    // Re-check briefly after mount/target change so layout animations & modal opens settle cleanly
    const settleA = window.setTimeout(measure, 60);
    const settleB = window.setTimeout(measure, 180);
    const settleC = window.setTimeout(measure, 360);

    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('scroll', scheduleMeasure, true);

    const el = targetSelector ? document.querySelector<HTMLElement>(targetSelector) : null;
    let ro: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(scheduleMeasure);
      ro.observe(el);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleA);
      window.clearTimeout(settleB);
      window.clearTimeout(settleC);
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
      ro?.disconnect();
    };
  }, [active, targetSelector, stepLabel]);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onSkip();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [active, onSkip]);

  if (!active) return null;

  const styles = ACCENT_STYLES[accent];
  const cardWidth = Math.min(372, viewport.w - 24);
  const estimatedCardHeight = detailNote ? 218 : 182;

  // Smart card placement anchored near spotlight cutout without covering the target
  let cardStyle: React.CSSProperties;
  if (rect) {
    const spaceBelow = viewport.h - rect.bottom;
    const spaceAbove = rect.top;
    const placeBelow = spaceBelow >= estimatedCardHeight + 16 || spaceBelow >= spaceAbove;
    const top = placeBelow
      ? Math.min(viewport.h - estimatedCardHeight - 12, rect.bottom + 14)
      : Math.max(12, rect.top - estimatedCardHeight - 14);
    const targetCenterX = rect.left + rect.width / 2;
    const left = Math.max(
      12,
      Math.min(viewport.w - cardWidth - 12, targetCenterX - cardWidth / 2)
    );
    cardStyle = {
      position: 'fixed',
      top: `${Math.round(top)}px`,
      left: `${Math.round(left)}px`,
      width: `${Math.round(cardWidth)}px`,
    };
  } else {
    cardStyle = {
      position: 'fixed',
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: `${Math.round(Math.min(430, viewport.w - 24))}px`,
    };
  }

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} pointer-events-none select-none`}
      role="dialog"
      aria-modal={!rect || !interactiveTarget}
      aria-label={title}
    >
      {/* 4-Panel Spotlight Cutout Scrim (leaves target button 100% clickable) OR Full Modal Backdrop */}
      {rect ? (
        <>
          <div
            className="fixed left-0 right-0 top-0 bg-[#050812]/72 pointer-events-auto"
            style={{ height: `${Math.max(0, rect.top)}px` }}
          />
          <div
            className="fixed left-0 right-0 bottom-0 bg-[#050812]/72 pointer-events-auto"
            style={{ top: `${Math.min(viewport.h, rect.bottom)}px` }}
          />
          <div
            className="fixed left-0 bg-[#050812]/72 pointer-events-auto"
            style={{
              top: `${rect.top}px`,
              height: `${rect.height}px`,
              width: `${Math.max(0, rect.left)}px`,
            }}
          />
          <div
            className="fixed right-0 bg-[#050812]/72 pointer-events-auto"
            style={{
              top: `${rect.top}px`,
              height: `${rect.height}px`,
              left: `${Math.min(viewport.w, rect.right)}px`,
            }}
          />

          {/* Crisp Accent Frame Ring around the Target Control */}
          <div
            aria-hidden="true"
            className={`fixed rounded-xl border-2 ${styles.ringBorder} ${styles.ringGlow} ${
              interactiveTarget ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
            style={{
              top: `${rect.top}px`,
              left: `${rect.left}px`,
              width: `${rect.width}px`,
              height: `${rect.height}px`,
            }}
          />
        </>
      ) : (
        <div className="fixed inset-0 bg-[#050812]/78 backdrop-blur-[1.5px] pointer-events-auto" />
      )}

      {/* Explanatory Callout Card */}
      <div
        style={cardStyle}
        className={`pointer-events-auto rounded-xl bg-[#0D1320]/98 border ${styles.cardBorder} shadow-2xl shadow-black/90 p-4 space-y-2.5`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {stepLabel && (
              <div
                className={`inline-flex items-center gap-1.5 text-[10.5px] font-mono-tabular font-bold uppercase tracking-wider ${styles.stepText}`}
              >
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>{stepLabel}</span>
              </div>
            )}
            <h3 className="font-display text-base font-bold text-[#F7F1E5] leading-snug mt-0.5">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Skip tutorial"
            title="Skip tutorial"
            className="w-8 h-8 -mr-1 -mt-1 rounded-lg flex items-center justify-center text-[#9AA5B8] hover:text-[#F4EFE6] hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-[13px] text-[#DCE4F0] leading-relaxed">
          {body}
        </p>

        {detailNote && (
          <div className="rounded-lg bg-[#141C2D] border border-[#28344B] px-3 py-2 text-[11.5px] text-[#CBD5E1] leading-snug">
            {detailNote}
          </div>
        )}

        <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onSkip}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#151D2D] hover:bg-[#1E283D] border border-[#2D3952] text-xs font-medium text-[#CBD5E1] hover:text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
          >
            {skipLabel}
          </button>

          {ctaLabel && onCta ? (
            <button
              type="button"
              onClick={onCta}
              className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${styles.ctaClass}`}
            >
              {ctaLabel}
            </button>
          ) : (
            <span className={`text-[11px] font-mono-tabular font-semibold ${styles.stepText}`}>
              Click the highlighted target
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
