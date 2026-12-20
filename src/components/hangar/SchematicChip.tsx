import { ScrollText } from 'lucide-react';
import { MODULE_BLUEPRINTS } from '../../game/catalog';
import { getSchematicById } from '../../game/schematics';
import type { BountyOutcomeSummary } from '../../game/types';

/** Schematic name as players see it: the module it unlocks. */
export function getSchematicDisplayName(schematicId: string): string {
  const def = getSchematicById(schematicId);
  if (!def) return 'Unknown Schematic';
  return MODULE_BLUEPRINTS[def.archetypeId]?.name ?? def.archetypeId;
}

/**
 * Blueprint-blue chip for an advertised warrant schematic. Never shows one the pilot already owns:
 * 'substitute' means the advertised one was acquired and another unowned schematic will be paid;
 * null (every reachable schematic owned) hides the chip.
 */
export function SchematicChip({
  schematicId,
  payout = 'advertised',
}: {
  schematicId: string;
  payout?: 'advertised' | 'substitute' | null;
}) {
  if (payout === null) return null;
  const name = getSchematicDisplayName(schematicId);
  const label = payout === 'advertised' ? `Schematic: ${name}` : 'Schematic: one you lack';
  return (
    <span
      title={
        payout === 'advertised'
          ? `Schematic: ${name}. Unlocks ${name} in drops and the Bazaar.`
          : 'You already have the advertised schematic, so this pays another one you do not have yet.'
      }
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-sky-300/60 bg-sky-500/15 text-[10.5px] font-semibold text-sky-100"
    >
      <ScrollText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span className="whitespace-nowrap">{label}</span>
    </span>
  );
}

/** Debrief line for a paid warrant schematic. */
export function SchematicRewardNote({ outcome }: { outcome: BountyOutcomeSummary }) {
  const reward = outcome.schematicReward;
  if (!reward) return null;
  return (
    <span className="inline-flex items-center gap-1.5 text-sky-100">
      <ScrollText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>
        Schematic secured: <strong>{getSchematicDisplayName(reward.schematicId)}</strong>. It now
        drops for you.
      </span>
    </span>
  );
}
