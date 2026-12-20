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

/** Blueprint-blue chip for an advertised warrant schematic. */
export function SchematicChip({
  schematicId,
  owned = false,
}: {
  schematicId: string;
  owned?: boolean;
}) {
  const name = getSchematicDisplayName(schematicId);
  return (
    <span
      title={
        owned
          ? `Schematic: ${name}. You already own it, so it pays out as Brass Scrip.`
          : `Schematic: ${name}. Unlocks ${name} in drops, the Bazaar and the Drafting Table.`
      }
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-sky-300/60 bg-sky-500/15 text-[10.5px] font-semibold text-sky-100"
    >
      <ScrollText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span className="whitespace-nowrap">Schematic: {name}</span>
      {owned && <span className="text-sky-200/70 font-normal">(owned)</span>}
    </span>
  );
}

/** Debrief line for a paid warrant schematic. */
export function SchematicRewardNote({ outcome }: { outcome: BountyOutcomeSummary }) {
  const reward = outcome.schematicReward;
  if (!reward) return null;
  const name = getSchematicDisplayName(reward.schematicId);
  return (
    <span className="inline-flex items-center gap-1.5 text-sky-100">
      <ScrollText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {reward.granted ? (
        <span>
          Schematic secured: <strong>{name}</strong>. It now drops for you, and a copy is in your
          cargo.
        </span>
      ) : (
        <span>
          Schematic <strong>{name}</strong> was already yours: paid out as{' '}
          {reward.refundScrip.toLocaleString()} Brass Scrip.
        </span>
      )}
    </span>
  );
}
