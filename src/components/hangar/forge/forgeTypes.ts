import type { CraftOrbId, ModuleItem, PowerCubeItem, WeaponItem } from '../../../game/types';
import { CRAFT_ORB_META } from '../../../game/craftOrbs';

export type TargetCategory = 'weapons' | 'modules' | 'cubes';

export type ForgeTarget =
  | { kind: 'weapon'; weaponId: string }
  | { kind: 'locked_slot'; slotIndex: number }
  | { kind: 'open_slot'; slotIndex: number; moduleId: string }
  | { kind: 'cargo_module'; moduleId: string }
  | { kind: 'grid_cube'; cellIndex: number; cubeId: string }
  | { kind: 'cargo_cube'; cubeId: string };

export type ResolvedForgeTarget =
  | { kind: 'weapon'; weapon: WeaponItem }
  | { kind: 'locked_slot'; slotIndex: number; mod: ModuleItem }
  | { kind: 'open_slot'; slotIndex: number; mod: ModuleItem }
  | { kind: 'cargo_module'; mod: ModuleItem }
  | { kind: 'grid_cube'; cellIndex: number; cube: PowerCubeItem }
  | { kind: 'cargo_cube'; cube: PowerCubeItem };

export interface ForgeFeedback {
  ok: boolean;
  message: string;
}

/** Row badge for a target-picker entry: valid targets show `label`, invalid ones show the reason. */
export interface TargetCheck {
  valid: boolean;
  label: string;
}

export function getDefaultCategoryForOrb(orbId: CraftOrbId, current: TargetCategory): TargetCategory {
  const kind = CRAFT_ORB_META[orbId].targetKind;
  if (kind === 'weapon' || kind === 'locked_slot' || kind === 'open_slot') return 'weapons';
  if (kind === 'cube') return 'cubes';
  if (kind === 'infusion') return current;
  if (current === 'modules' || current === 'cubes') return current;
  return 'modules';
}

export function getAllowedCategoriesForOrb(orbId: CraftOrbId): TargetCategory[] {
  const kind = CRAFT_ORB_META[orbId].targetKind;
  if (kind === 'weapon' || kind === 'locked_slot' || kind === 'open_slot') return ['weapons'];
  if (kind === 'cube') return ['cubes'];
  if (kind === 'infusion') return ['modules', 'cubes', 'weapons'];
  return ['modules', 'cubes'];
}

/** Whether a selected target still fits a newly selected tool. */
export function targetFitsOrb(orbId: CraftOrbId, target: ForgeTarget): boolean {
  const tk = CRAFT_ORB_META[orbId].targetKind;
  if (tk === 'weapon') return target.kind === 'weapon';
  if (tk === 'locked_slot') return target.kind === 'locked_slot';
  if (tk === 'open_slot') return target.kind === 'open_slot';
  if (tk === 'cube') return target.kind === 'grid_cube' || target.kind === 'cargo_cube';
  if (tk === 'infusion') return target.kind !== 'locked_slot';
  return (
    target.kind === 'open_slot' ||
    target.kind === 'cargo_module' ||
    target.kind === 'grid_cube' ||
    target.kind === 'cargo_cube'
  );
}

export function formatGridCellLabel(cellIndex: number, cols: number): string {
  const r = Math.floor(cellIndex / cols) + 1;
  const c = (cellIndex % cols) + 1;
  return `Grid R${r}·C${c}`;
}

export function formatSignedDelta(before: number, after: number): string | null {
  const diff = Math.round(after - before);
  if (diff === 0) return null;
  return diff > 0 ? `+${diff}` : `${diff}`;
}

export function getResolvedTargetName(t: ResolvedForgeTarget): string {
  if (t.kind === 'weapon') return t.weapon.name;
  if (t.kind === 'grid_cube' || t.kind === 'cargo_cube') return t.cube.name;
  return t.mod.name;
}
