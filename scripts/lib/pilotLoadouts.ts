/**
 * Gear worn by automated pilots who climbed Endless Dark in the real game with real drops
 * (`fixtures/pilotLoadouts.json`). "Casual" pilots only swapped in newer copies of modules they
 * already used; "strong" pilots rearranged their chain for the best rating.
 */
import { rebuildCubeWithAffixes, rebuildModuleWithAffixes } from '../../src/game/craftOrbs';
import { computeCubeAffixValue, getCubeBonusAffixes } from '../../src/game/defenseCatalog';
import { compileDefenseProfile } from '../../src/game/defenseCompiler';
import type {
  CompiledDefenseProfile,
  DefenseGridState,
  DefensiveRelicItem,
  ModuleItem,
  PowerCubeItem,
  WeaponItem,
} from '../../src/game/types';
import fixture from '../fixtures/pilotLoadouts.json';

export type PilotGroup = 'casual' | 'strong';

export interface PilotLoadout {
  pilot: string;
  group: PilotGroup;
  /** Endless Dark depth this gear was flown at. */
  depth: number;
  weapon: WeaponItem;
  openSlots: Record<number, ModuleItem>;
  grid: DefenseGridState;
  defense: CompiledDefenseProfile;
  relics: DefensiveRelicItem[];
}

interface RawLoadout {
  pilot: string;
  depth: number;
  weapon: string;
  locked: Record<string, string>;
  slots: Record<string, string>;
  /** `[rows, cols, ...cell item refs]` */
  grid: [number, number, ...(string | null)[]];
  relics: string[];
}

/** Rebuilds recorded items from today's catalog, so stat changes show up in the audit. */
function refreshModule(mod: ModuleItem): ModuleItem {
  return mod.mythicAspectId
    ? mod
    : rebuildModuleWithAffixes(mod, mod.rarity, mod.itemLevel, mod.bonusStats ?? []);
}

function refreshCube(cube: PowerCubeItem): PowerCubeItem {
  const affixes = getCubeBonusAffixes(cube);
  if (!affixes || cube.rarity === 'mythic') return cube;
  return rebuildCubeWithAffixes(
    cube,
    cube.rarity,
    cube.itemLevel,
    affixes.map(({ stat }) => ({
      stat,
      value: computeCubeAffixValue(stat, cube.itemLevel, affixes.length),
    }))
  );
}

let cache: PilotLoadout[] | null = null;

export function loadPilotLoadouts(): PilotLoadout[] {
  if (cache) return cache;
  const raw = fixture as unknown as { items: Record<string, unknown>; loadouts: RawLoadout[] };
  const item = <T>(ref: string) => raw.items[ref] as T;
  const slotMap = (refs: Record<string, string>) =>
    Object.fromEntries(Object.entries(refs).map(([i, ref]) => [Number(i), refreshModule(item<ModuleItem>(ref))]));

  cache = raw.loadouts.map((l) => {
    const [rows, cols, ...cells] = l.grid;
    const grid = {
      rows,
      cols,
      cells: cells.map((ref) => (ref ? refreshCube(item<PowerCubeItem>(ref)) : null)),
    } as DefenseGridState;
    const relics = l.relics.map((ref) => item<DefensiveRelicItem>(ref));
    return {
      pilot: l.pilot,
      group: l.pilot.split('-')[0] as PilotGroup,
      depth: l.depth,
      weapon: { ...item<WeaponItem>(l.weapon), lockedSlots: slotMap(l.locked) },
      openSlots: slotMap(l.slots),
      grid,
      defense: compileDefenseProfile(grid, relics),
      relics,
    };
  });
  return cache;
}

/** The pilot's gear at `depth`, or the deepest gear recorded before it. */
export function getPilotLoadout(pilot: string, depth: number): PilotLoadout {
  const own = loadPilotLoadouts().filter((l) => l.pilot === pilot);
  if (own.length === 0) throw new Error(`Unknown pilot ${pilot}`);
  return own.filter((l) => l.depth <= depth).at(-1) ?? own[0];
}

export function getPilotIds(group: PilotGroup): string[] {
  return [...new Set(loadPilotLoadouts().filter((l) => l.group === group).map((l) => l.pilot))];
}
