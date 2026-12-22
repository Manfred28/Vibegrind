import { Stamp, Swords } from 'lucide-react';
import {
  BOUNTY_MUTATORS,
  BOUNTY_VARIANT_LABELS,
  getBountyPillarForStageId,
  getContractVariantLabel,
} from '../../game/bounties';
import { BOUNTY_PILLAR_META, getContractStrongboxExtras } from '../../game/bountyPillars';
import { getStageById } from '../../game/campaign';
import { FACTIONS } from '../../game/factions';
import type { BountyContract, BountyPillar } from '../../game/types';
import { BountySealIcon } from '../BountySealIcon';
import { FactionCrest } from '../FactionCrest';
import { AbyssalShardIcon } from '../AbyssalShardIcon';
import { SolarSealIcon } from '../SolarSealIcon';
import { Term } from '../Term';

interface StampedContractsStripProps {
  pillar: Exclude<BountyPillar, 'dark'>;
  contracts: readonly BountyContract[];
  maxAttempts: number;
  shardYieldMult?: number;
  /** Launch the contract sortie. */
  onServe: (stageId: string) => void;
  /** Optional: select the stage on its map instead of launching straight away. */
  onLocate?: (stageId: string) => void;
}

/**
 * Stamped contracts on an endgame pillar (Phase 4, §8): shown in the Final Maw console and on
 * the Radiant Spire. Each row names the issuer, Mark, stage, contract type, mutator and the
 * pillar currency the strongbox adds (forfeited with it on failure).
 */
export function StampedContractsStrip({
  pillar,
  contracts,
  maxAttempts,
  shardYieldMult = 1,
  onServe,
  onLocate,
}: StampedContractsStripProps) {
  const mine = contracts.filter((c) => getBountyPillarForStageId(c.stageId) === pillar);
  if (mine.length === 0) return null;
  const meta = BOUNTY_PILLAR_META[pillar];
  return (
    <section
      aria-label={`${meta.label} contracts`}
      className="rounded-xl border bg-[#140D10]/92 p-3 space-y-2"
      style={{ borderColor: `${meta.accentHex}66` }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-sm font-bold text-[#FAF2E2] inline-flex items-center gap-1.5">
          <Stamp className="w-3.5 h-3.5 text-rose-300" />
          Stamped contracts · {meta.label}
        </h3>
        <span className="text-[10.5px] text-[#A8977A]">
          One attempt, locked loadout. The <Term id="strongbox">strongbox</Term> pays out only on a clear.
        </span>
      </div>
      <div className="space-y-1.5">
        {mine.map((c) => {
          const stage = getStageById(c.stageId);
          const faction = FACTIONS[c.factionId ?? 'post'];
          const extras = getContractStrongboxExtras(c.stageId, { shardYieldMult });
          const tries = Math.max(1, maxAttempts - Math.max(0, c.failedAttempts ?? 0));
          return (
            <div
              key={c.id}
              className="rounded-md border bg-black/35 px-2.5 py-2 flex flex-wrap items-center gap-2"
              style={{ borderColor: `${faction.accentHex}66` }}
            >
              <span className="w-7 h-7 shrink-0 rounded overflow-hidden border" style={{ borderColor: `${faction.accentHex}AA` }}>
                <FactionCrest crestId={faction.crestId} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xs text-[#FAF2E2] truncate">
                  <span className="font-mono-tabular font-bold">{stage.code}</span>
                  <span className="font-mono-tabular text-[10.5px] text-[#A8977A]"> · Lv {stage.areaLevel}</span> · the{' '}
                  <span className="text-[#FDE68A] font-semibold">{c.markName}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10.5px]">
                  <span className="inline-flex items-center gap-1" style={{ color: BOUNTY_VARIANT_LABELS[c.variant].accentHex }}>
                    <BountySealIcon variant={c.variant} className="w-3 h-3" />
                    {getContractVariantLabel(c).title}
                  </span>
                  <span style={{ color: BOUNTY_MUTATORS[c.mutatorId].accentHex }} title={BOUNTY_MUTATORS[c.mutatorId].shortRule}>
                    {BOUNTY_MUTATORS[c.mutatorId].name}
                  </span>
                  {extras.shards > 0 && (
                    <span className="inline-flex items-center gap-0.5 font-mono-tabular text-teal-200">
                      <AbyssalShardIcon className="w-3 h-3" />+{extras.shards.toLocaleString()}
                    </span>
                  )}
                  {extras.seals > 0 && (
                    <span className="inline-flex items-center gap-0.5 font-mono-tabular text-[#FCE8B2]">
                      <SolarSealIcon size={11} />+{extras.seals.toLocaleString()}
                    </span>
                  )}
                  {maxAttempts > 1 && (
                    <span className="font-mono-tabular text-amber-200/90">
                      {tries}/{maxAttempts} tries
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {onLocate && (
                  <button
                    type="button"
                    onClick={() => onLocate(c.stageId)}
                    className="wh-btn-steel min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                  >
                    Locate
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onServe(c.stageId)}
                  className="wh-btn-brass min-h-[34px] px-3 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Swords className="w-3.5 h-3.5 text-[#231405]" /> Serve {stage.code}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
