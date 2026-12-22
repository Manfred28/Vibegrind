import { Stamp } from 'lucide-react';
import { BOUNTY_PILLAR_META } from '../game/bountyPillars';
import type { BountyOutcomeSummary, WritStampSummary } from '../game/types';
import { AbyssalShardIcon } from './AbyssalShardIcon';
import { SolarSealIcon } from './SolarSealIcon';
import { Term } from './Term';

/** End-of-run writ stamp (Phase 4, §8.1): writs earned from clears this sortie. */
export function WritStampNote({ stamp, compact = false }: { stamp?: WritStampSummary; compact?: boolean }) {
  if (!stamp || stamp.rolled <= 0) return null;
  const meta = BOUNTY_PILLAR_META[stamp.pillar];
  return (
    <div
      className={`rounded-xl border border-rose-400/55 bg-[#24101A]/90 ${compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2.5'} text-xs text-rose-100 flex flex-wrap items-center gap-2`}
      role="status"
    >
      <span
        aria-hidden="true"
        className="w-6 h-6 rounded-full border-2 border-[#7A1E1E] bg-[#A52A2A] inline-flex items-center justify-center shrink-0"
      >
        <Stamp className="w-3.5 h-3.5 text-[#FDE68A]" />
      </span>
      <span>
        <strong className="text-[#FDE68A]">
          {stamp.rolled} Sealed <Term id="writ">Writ{stamp.rolled === 1 ? '' : 's'}</Term>
        </strong>{' '}
        stamped from {meta.label} clears
        {stamp.granted > 0 ? ` · ${stamp.granted} on the Warrant Board` : ''}
        {stamp.overflowScrip > 0 ? ` · case full, +${stamp.overflowScrip} Brass Scrip` : ''}.
      </span>
    </div>
  );
}

/** Endgame strongbox extras line (§8.4): paid on clear, forfeited on failure. */
export function StrongboxExtrasNote({ outcome }: { outcome?: BountyOutcomeSummary }) {
  if (!outcome || (!outcome.strongboxShards && !outcome.strongboxSeals)) return null;
  const cleared = outcome.cleared;
  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${cleared ? 'text-emerald-100' : 'text-rose-200'}`}>
      <span>{cleared ? 'Strongbox paid' : 'Forfeited with the strongbox'}:</span>
      {outcome.strongboxShards ? (
        <span className="inline-flex items-center gap-0.5 font-mono-tabular text-teal-200">
          <AbyssalShardIcon className="w-3.5 h-3.5" />
          {cleared ? '+' : ''}
          {outcome.strongboxShards.toLocaleString()} Abyssal Shards
        </span>
      ) : null}
      {outcome.strongboxSeals ? (
        <span className="inline-flex items-center gap-0.5 font-mono-tabular text-[#FCE8B2]">
          <SolarSealIcon size={13} />
          {cleared ? '+' : ''}
          {outcome.strongboxSeals.toLocaleString()} Solar Seals
        </span>
      ) : null}
    </span>
  );
}
