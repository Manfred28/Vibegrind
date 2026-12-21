/** Reference Forked Frame builds shared by the trigger, combo and scenario audits. */
import { createModuleItem, getSlotLayout } from '../../src/game/catalog';
import type { ModuleItem, WeaponItem } from '../../src/game/types';

export interface ForkedPreset {
  label: string;
  archetypeId: string;
  stem: string[];
  lanes: string[][];
}

export const FORKED_PRESETS: readonly ForkedPreset[] = [
  {
    label: 'Wishbone: RVT->HIT->{ARC}+{FLK}',
    archetypeId: 'wishbone_manifold',
    stem: ['rivet_bolt', 'on_hit_trigger'],
    lanes: [['arc_spark'], ['flak_canister']],
  },
  {
    label: 'Trident: FLK->HIT->{ARC}+{NAP}+{FLR}',
    archetypeId: 'trident_manifold',
    stem: ['flak_canister', 'on_hit_trigger'],
    lanes: [['arc_spark'], ['napalm_canister'], ['solar_flare']],
  },
];

/**
 * Sockets a stem and its lanes onto a forked frame. A stem shorter than the frame's is right-aligned,
 * because only a trigger in the last stem socket splits.
 */
export function buildForkedSlots(
  weapon: WeaponItem,
  stem: string[],
  lanes: string[][]
): Record<number, ModuleItem | null> {
  const layout = getSlotLayout(weapon);
  const slots: Record<number, ModuleItem | null> = {};
  const pad = layout.stem.length - stem.length;
  if (pad < 0) throw new Error(`Stem ${stem.join(',')} is longer than ${weapon.archetypeId}'s`);
  stem.forEach((id, i) => {
    slots[layout.stem[pad + i]] = createModuleItem(id, 'ace', false, weapon.itemLevel);
  });
  layout.lanes.forEach((laneSlots, laneIdx) => {
    const seq = lanes[laneIdx] ?? [];
    if (seq.length > laneSlots.length) {
      throw new Error(`Lane ${laneIdx + 1} cannot hold ${seq.join(',')}`);
    }
    seq.forEach((id, i) => {
      slots[laneSlots[i]] = createModuleItem(id, 'ace', false, weapon.itemLevel);
    });
  });
  return slots;
}
