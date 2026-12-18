import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import {
  GLOSSARY_INLINE_TOKENS,
  HANGAR_GLOSSARY,
  type GlossaryTermId,
} from '../game/glossary';

interface TermProps {
  id: GlossaryTermId;
  children: ReactNode;
  /** Drop the dotted underline (e.g. when wrapping an already-styled badge). */
  plain?: boolean;
  className?: string;
}

const POPOVER_WIDTH = 240;
const VIEWPORT_MARGIN = 8;

function computePopoverStyle(anchor: HTMLElement): CSSProperties {
  const rect = anchor.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const left = Math.max(
    VIEWPORT_MARGIN,
    Math.min(rect.left, vw - POPOVER_WIDTH - VIEWPORT_MARGIN)
  );
  // Flip above the term when there is not enough room underneath.
  if (rect.bottom + 120 > vh && rect.top > 120) {
    return { position: 'fixed', left, bottom: vh - rect.top + 6 };
  }
  return { position: 'fixed', left, top: rect.bottom + 6 };
}

/**
 * Glossary term with an accessible hover / focus / tap popover.
 *
 * - Mouse: shows on hover.
 * - Keyboard: focusable (tabIndex 0); shows on focus, Escape hides.
 * - Touch: tap toggles (click is stopped so it never triggers the parent card/crate).
 * - Screen readers: the definition is linked via aria-describedby to an always-present
 *   hidden copy (hidden content still feeds aria-describedby); the visible popover
 *   is portaled to <body> so scroll/overflow containers in the Hangar never clip it.
 *
 * Do not place inside another focusable control (e.g. a role="button" socket);
 * use a plain `title` there instead.
 */
export function Term({ id, children, plain = false, className = '' }: TermProps) {
  const entry = HANGAR_GLOSSARY[id];
  const tipId = useId();
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [style, setStyle] = useState<CSSProperties | null>(null);
  const open = hovered || focused || pinned;

  const reposition = useCallback(() => {
    if (anchorRef.current) setStyle(computePopoverStyle(anchorRef.current));
  }, []);

  useEffect(() => {
    if (!open) return;
    reposition();
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    return () => {
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
    };
  }, [open, reposition]);

  return (
    <span
      ref={anchorRef}
      tabIndex={0}
      aria-describedby={tipId}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false);
        setPinned(false);
      }}
      onClick={(e) => {
        e.stopPropagation();
        setPinned((p) => !p);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          setPinned(false);
          setFocused(false);
          setHovered(false);
          (e.currentTarget as HTMLElement).blur();
        }
      }}
      className={`relative inline-flex items-center cursor-help rounded-sm focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D4A048] ${
        plain ? '' : 'underline decoration-dotted decoration-[#D4A048]/70 underline-offset-2'
      } ${className}`}
    >
      {children}
      <span id={tipId} hidden>
        {entry.title}: {entry.body}
      </span>
      {open &&
        style &&
        typeof document !== 'undefined' &&
        createPortal(
          <span
            role="tooltip"
            aria-hidden="true"
            style={{ ...style, width: 'max-content', maxWidth: POPOVER_WIDTH }}
            className="pointer-events-none z-[80] block px-2.5 py-1.5 rounded-md bg-[#0B101B] border border-[#D4A048]/60 shadow-[0_6px_16px_rgba(0,0,0,0.7)] text-left text-[11px] leading-snug font-sans text-[#F4EFE6]"
          >
            <strong className="block font-semibold text-[#F5C563]">{entry.title}</strong>
            <span className="block">{entry.body}</span>
          </span>,
          document.body
        )}
    </span>
  );
}

/**
 * Renders a formatted stat string, wrapping known glossary tokens (e.g. "Payload")
 * in `<Term>` so jargon inside stat lines gets the same popover.
 */
export function GlossaryText({ text }: { text: string }) {
  const tokens = GLOSSARY_INLINE_TOKENS;
  if (!tokens.some((t) => text.includes(t.token))) return <>{text}</>;
  const pattern = new RegExp(`\\b(${tokens.map((t) => t.token).join('|')})\\b`, 'g');
  const parts = text.split(pattern);
  return (
    <>
      {parts.map((part, i) => {
        const hit = tokens.find((t) => t.token === part);
        return hit ? (
          <Term key={i} id={hit.id}>
            {part}
          </Term>
        ) : (
          <span key={i}>{part}</span>
        );
      })}
    </>
  );
}
