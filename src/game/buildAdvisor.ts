import { ModuleItem, RARITY_META, WeaponItem } from './types';
import { RARITY_ORDER } from './progression';

type OpenSlots = Record<number, ModuleItem | null>;

export type BuildSuggestionStep =
  | { kind: 'install'; slotIndex: number; incoming: ModuleItem; outgoing: ModuleItem | null }
  | { kind: 'swap'; fromSlot: number; toSlot: number; fromModule: ModuleItem | null; toModule: ModuleItem | null };

export interface BuildSuggestion {
  steps: BuildSuggestionStep[];
  before: number;
  after: number;
}

/** Smallest rated gain worth interrupting the player for. */
export const MIN_SUGGESTION_GAIN = 0.08;
/** Best copies of each module to consider; the rest are strictly weaker. */
const COPIES_PER_ARCHETYPE = 2;
/** First moves explored further when no single move helps. */
const PAIR_SEARCH_WIDTH = 5;

function moduleRank(mod: ModuleItem): number {
  return mod.itemLevel + RARITY_ORDER.indexOf(mod.rarity) * 4;
}

function pickCandidates(cargo: readonly ModuleItem[]): ModuleItem[] {
  const byArchetype = new Map<string, ModuleItem[]>();
  for (const mod of cargo) {
    const list = byArchetype.get(mod.archetypeId) ?? [];
    list.push(mod);
    byArchetype.set(mod.archetypeId, list);
  }
  return [...byArchetype.values()].flatMap((list) =>
    list.sort((a, b) => moduleRank(b) - moduleRank(a)).slice(0, COPIES_PER_ARCHETYPE)
  );
}

function applyStep(slots: OpenSlots, step: BuildSuggestionStep): OpenSlots {
  return step.kind === 'install'
    ? { ...slots, [step.slotIndex]: step.incoming }
    : { ...slots, [step.fromSlot]: slots[step.toSlot] ?? null, [step.toSlot]: slots[step.fromSlot] ?? null };
}

/**
 * Finds the best improvement the player can make right now with modules they own: one move, or two
 * independent moves when no single move helps. Returns null when nothing clears MIN_SUGGESTION_GAIN.
 * `rate` scores a loadout; steps never share a slot, so they can be applied in one go.
 */
export function suggestBuildImprovement(
  weapon: WeaponItem,
  openSlots: OpenSlots,
  cargo: readonly ModuleItem[],
  rate: (slots: OpenSlots) => number
): BuildSuggestion | null {
  const free = Array.from({ length: weapon.totalSlots }, (_, i) => i).filter((i) => !weapon.lockedSlots[i]);
  const candidates = pickCandidates(cargo);
  const lockedMythics = new Set(Object.values(weapon.lockedSlots).map((m) => m?.mythicAspectId));
  const before = rate(openSlots);
  const target = before * (1 + MIN_SUGGESTION_GAIN) + 1e-6;

  const listMoves = (slots: OpenSlots, usedSlots: Set<number>, usedIds: Set<string>) => {
    const moves: Array<{ step: BuildSuggestionStep; score: number }> = [];
    const consider = (step: BuildSuggestionStep) => moves.push({ step, score: rate(applyStep(slots, step)) });
    const open = free.filter((i) => !usedSlots.has(i));
    for (const slotIndex of open) {
      for (const incoming of candidates) {
        if (usedIds.has(incoming.id)) continue;
        // A mythic can only be mounted once per weapon.
        const mythic = incoming.mythicAspectId;
        if (mythic && (lockedMythics.has(mythic) || free.some((i) => slots[i]?.mythicAspectId === mythic))) continue;
        consider({ kind: 'install', slotIndex, incoming, outgoing: slots[slotIndex] ?? null });
      }
    }
    open.forEach((fromSlot, k) => {
      for (const toSlot of open.slice(k + 1)) {
        const fromModule = slots[fromSlot] ?? null;
        const toModule = slots[toSlot] ?? null;
        if (fromModule?.archetypeId === toModule?.archetypeId) continue;
        consider({ kind: 'swap', fromSlot, toSlot, fromModule, toModule });
      }
    });
    return moves.sort((a, b) => b.score - a.score);
  };

  const singles = listMoves(openSlots, new Set(), new Set());
  if (singles.length > 0 && singles[0].score >= target) {
    return { steps: [singles[0].step], before, after: singles[0].score };
  }

  let best: BuildSuggestion | null = null;
  for (const { step } of singles.slice(0, PAIR_SEARCH_WIDTH)) {
    const usedSlots = new Set(step.kind === 'install' ? [step.slotIndex] : [step.fromSlot, step.toSlot]);
    const usedIds = new Set(step.kind === 'install' ? [step.incoming.id] : []);
    const second = listMoves(applyStep(openSlots, step), usedSlots, usedIds)[0];
    if (second && second.score >= target && second.score > (best?.after ?? 0)) {
      best = { steps: [step, second.step], before, after: second.score };
    }
  }
  return best;
}

export function getBuildSuggestionHeadline(suggestion: BuildSuggestion): string {
  const hasSwap = suggestion.steps.some((step) => step.kind === 'swap');
  const hasInstall = suggestion.steps.some((step) => step.kind === 'install');
  if (hasSwap && !hasInstall) {
    return 'Rearranging your modules would make this build stronger.';
  }
  if (hasInstall && !hasSwap) {
    return 'A spare module would make this build stronger.';
  }
  return 'A few changes would make this build stronger.';
}

export function describeSuggestionStep(step: BuildSuggestionStep): string {
  const label = (mod: ModuleItem) => `${RARITY_META[mod.rarity].label} ${mod.name}`;
  if (step.kind === 'install') {
    const socket = `socket ${step.slotIndex + 1}`;
    return step.outgoing
      ? `Replace ${step.outgoing.name} in ${socket} with ${label(step.incoming)} (iLvl ${step.incoming.itemLevel})`
      : `Add ${label(step.incoming)} (iLvl ${step.incoming.itemLevel}) to ${socket}`;
  }
  const [from, to] = [step.fromSlot + 1, step.toSlot + 1];
  if (step.fromModule && step.toModule) {
    return `Switch ${step.fromModule.name} (socket ${from}) and ${step.toModule.name} (socket ${to})`;
  }
  return step.fromModule
    ? `Move ${step.fromModule.name} from socket ${from} to socket ${to}`
    : `Move ${step.toModule?.name} from socket ${to} to socket ${from}`;
}
