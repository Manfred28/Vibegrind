/**
 * Buster's Forge Notes (BOUNTY_FORGE_WORKSHOP.md §6.4): five torn notebook pages that unlock
 * Forge techniques. Normally granted by Case Files (Phase 5); the dev panel can grant them.
 *
 * Page text is Buster's voice (story.md §3): workshop diction, fond, a little cryptic, no game
 * jargon. `unlocks` is UI copy and may name tools.
 */
import type {
  ForgeAffixRecord,
  ForgeNoteId,
  ForgeProgressState,
  PendingCalibration,
} from './types';

export const FORGE_NOTE_ORDER: ForgeNoteId[] = [
  'rivet_reclaim',
  'graftwork',
  'infusion',
  'swap_ledger',
  'the_seal',
];

export interface ForgeNoteMeta {
  id: ForgeNoteId;
  /** Page heading as Buster wrote it. */
  title: string;
  /** Where the page turns up (UI copy). */
  source: string;
  /** What the technique does (UI copy). */
  unlocks: string;
  /** Buster's handwriting: 2–4 short lines. */
  page: string[];
}

export const FORGE_NOTE_META: Record<ForgeNoteId, ForgeNoteMeta> = {
  rivet_reclaim: {
    id: 'rivet_reclaim',
    title: 'Rivet Reclaim',
    source: "Winghound Post Case File",
    unlocks: 'Rivet-Breaker frees the riveted module back to Cargo instead of destroying it.',
    page: [
      'Never cut a rivet you can back out.',
      'Heat the collar, not the head, and the part slides free whole.',
      'The torch is for pilots in a hurry. Keep the bit. It will fly again.',
    ],
  },
  graftwork: {
    id: 'graftwork',
    title: 'Graftwork',
    source: 'Cloudline Underwriters Case File',
    unlocks: 'Graft Torch: copy one chosen affix from a same-kind donor onto a module or cube.',
    page: [
      'Two parts, one good habit between them.',
      'Warm them side by side and the habit crosses over, if they come from the same family.',
      "The donor doesn't survive it. Thank it anyway.",
    ],
  },
  infusion: {
    id: 'infusion',
    title: 'Infusion',
    source: 'Imperial Sky-Treasury Case File',
    unlocks: "Infusion Core: raise an item's iLvl to a sacrificed stronger donor's.",
    page: [
      'Old frame, new heart.',
      "Melt the younger, stronger piece and pour it through the old one's bones.",
      'It keeps its shape. It only forgets it was ever tired.',
    ],
  },
  swap_ledger: {
    id: 'swap_ledger',
    title: 'Swap Ledger',
    source: "Gilded Baron's Case File",
    unlocks: 'Chosen trades at the Swap Table (pick exactly which tool you want).',
    page: [
      'The Baron trades fair if you name the part first.',
      'Never let him choose for you.',
      'Three columns: what I gave, what I got, what made him smile.',
    ],
  },
  the_seal: {
    id: 'the_seal',
    title: 'The Seal',
    source: "Buster's Last Writ",
    unlocks: 'Winghound Seal bench: stamp one Masterwork into a finished Sky Warden piece.',
    page: [
      'My stamp goes on work I would stake the Post on.',
      'One to a piece, struck while the metal is still warm.',
      "Don't spend it on pretty, B. Spend it on the part you trust in a dive.",
    ],
  },
};

export function hasRecoveredForgeNote(
  progress: Pick<ForgeProgressState, 'notesRecovered'> | null | undefined,
  id: ForgeNoteId
): boolean {
  return Boolean(progress?.notesRecovered.includes(id));
}

/** Grants a note once; `granted` is false when it was already recovered. */
export function grantForgeNote(
  progress: ForgeProgressState,
  id: ForgeNoteId
): { progress: ForgeProgressState; granted: boolean } {
  if (progress.notesRecovered.includes(id)) return { progress, granted: false };
  const notes = FORGE_NOTE_ORDER.filter((n) => n === id || progress.notesRecovered.includes(n));
  return { progress: { ...progress, notesRecovered: notes }, granted: true };
}

function sanitizeAffixRecord(raw: unknown): ForgeAffixRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.stat !== 'string' || typeof r.value !== 'number' || !Number.isFinite(r.value)) return null;
  return { stat: r.stat, value: r.value, label: typeof r.label === 'string' ? r.label : '' };
}

/** Sanitizes a persisted Calibrator choice; returns `undefined` when anything is off. */
export function sanitizePendingCalibration(raw: unknown): PendingCalibration | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  if (r.targetKind !== 'module' && r.targetKind !== 'cube') return undefined;
  if (typeof r.targetId !== 'string' || r.targetId.length === 0) return undefined;
  if (!Array.isArray(r.candidates) || r.candidates.length === 0 || r.candidates.length > 3) return undefined;
  const candidates: ForgeAffixRecord[][] = [];
  for (const c of r.candidates) {
    if (!Array.isArray(c) || c.length === 0 || c.length > 4) return undefined;
    const clean = c.map(sanitizeAffixRecord);
    if (clean.some((x) => x === null)) return undefined;
    candidates.push(clean as ForgeAffixRecord[]);
  }
  const heldStats = Array.isArray(r.heldStats)
    ? r.heldStats.filter((s): s is string => typeof s === 'string').slice(0, 2)
    : [];
  return {
    targetKind: r.targetKind,
    targetId: r.targetId,
    heldStats,
    holdUsed: Boolean(r.holdUsed),
    candidates,
  };
}
