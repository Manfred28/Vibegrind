import type { FirstSeenSpotlightId } from './tutorialCopy';
import type { HudSnapshot, ModuleItem, WeaponItem } from './types';

type StageOneComboHudSlice = Pick<
  HudSnapshot,
  | 'lootCollectedCount'
  | 'dropsOnField'
  | 'scriptedTutorialPairRemaining'
  | 'scriptedTutorialPairCollected'
>;

type DefenseTutorialHudSlice = Pick<
  HudSnapshot,
  | 'stageId'
  | 'wave'
  | 'dropsOnField'
  | 'scriptedDefensePairRemaining'
  | 'scriptedDefensePairCollected'
  | 'waveBannerText'
  | 'enemiesRemaining'
>;

// ==================== STAGE 1-1 AUTO-EQUIP HELPER ====================

export interface AutoEquipOnHitResult {
  nextOpenSlots: Record<number, ModuleItem | null>;
  nextCargo: ModuleItem[];
  autoEquipped: boolean;
  placedSlotIndex: number | null;
  displacedModule: ModuleItem | null;
}

/**
 * Pure helper invoked when Stage 1-1's scripted `On Hit` crate is collected mid-flight.
 *
 * - If the weapon still holds the starter chain (`Rivet Bolt -> On Kill -> Arc Spark`),
 *   swaps `On Hit` directly into Slot 1 and stores the displaced `On Kill` in cargo so
 *   every hit immediately fires Arc Spark in combat with zero pauses.
 * - If the player already slotted an `On Hit` trigger anywhere on the weapon, leaves the
 *   chain untouched and stows the crate in cargo.
 * - If the player modified their chain and has an empty open slot, places `On Hit` into
 *   the first empty open slot.
 * - Otherwise (customized full chain), preserves the player's build and stows in cargo.
 */
export function autoEquipStageOneOnHit(
  weapon: WeaponItem,
  openSlots: Record<number, ModuleItem | null>,
  cargo: ModuleItem[],
  onHitModule: ModuleItem
): AutoEquipOnHitResult {
  // Check if an On Hit trigger is already equipped anywhere (locked or open).
  for (let i = 0; i < weapon.totalSlots; i += 1) {
    const mod = weapon.lockedSlots[i] ?? openSlots[i] ?? null;
    if (mod?.archetypeId === 'on_hit_trigger') {
      return {
        nextOpenSlots: openSlots,
        nextCargo: [onHitModule, ...cargo],
        autoEquipped: false,
        placedSlotIndex: null,
        displacedModule: null,
      };
    }
  }

  // Exact starter chain: Slot 0 = rivet_bolt, Slot 1 = on_kill_trigger (open), Slot 2 = arc_spark
  const slot0 = weapon.lockedSlots[0] ?? openSlots[0] ?? null;
  const slot1 = weapon.lockedSlots[1] ?? openSlots[1] ?? null;
  const slot2 = weapon.lockedSlots[2] ?? openSlots[2] ?? null;
  const isStarterChain =
    !weapon.lockedSlots[1] &&
    slot0?.archetypeId === 'rivet_bolt' &&
    slot1?.archetypeId === 'on_kill_trigger' &&
    slot2?.archetypeId === 'arc_spark';

  if (isStarterChain && slot1) {
    return {
      nextOpenSlots: {
        ...openSlots,
        1: onHitModule,
      },
      nextCargo: [slot1, ...cargo],
      autoEquipped: true,
      placedSlotIndex: 1,
      displacedModule: slot1,
    };
  }

  // Modified chain with an empty open slot: slot into first empty open socket.
  for (let i = 0; i < weapon.totalSlots; i += 1) {
    if (!weapon.lockedSlots[i] && !openSlots[i]) {
      return {
        nextOpenSlots: {
          ...openSlots,
          [i]: onHitModule,
        },
        nextCargo: cargo,
        autoEquipped: true,
        placedSlotIndex: i,
        displacedModule: null,
      };
    }
  }

  // Customized and full: respect player's chain and place in cargo.
  return {
    nextOpenSlots: openSlots,
    nextCargo: [onHitModule, ...cargo],
    autoEquipped: false,
    placedSlotIndex: null,
    displacedModule: null,
  };
}

// ==================== FIRST-SEEN UI SPOTLIGHT REGISTRY ====================

export interface FirstSeenSpotlightSpec {
  id: FirstSeenSpotlightId;
  targetSelector: string;
  accent: 'sky' | 'emerald' | 'amethyst' | 'rose' | 'brass';
}

export const FIRST_SEEN_SPOTLIGHT_REGISTRY: readonly FirstSeenSpotlightSpec[] = [
  {
    id: 'hangar_defense_tab',
    targetSelector: '[data-tutorial-target="hangar-defense-tab"]',
    accent: 'emerald',
  },
  {
    id: 'hangar_cargo_filters',
    targetSelector: '[data-tutorial-target="hangar-cargo-filters"]',
    accent: 'brass',
  },
  {
    id: 'hangar_forge_tab',
    targetSelector: '[data-tutorial-target="hangar-forge-tab"]',
    accent: 'amethyst',
  },
] as const;

export const ALL_FIRST_SEEN_SPOTLIGHT_IDS: readonly FirstSeenSpotlightId[] =
  FIRST_SEEN_SPOTLIGHT_REGISTRY.map((entry) => entry.id);

export interface LegacyTutorialFlags {
  tutorialCompleted?: boolean;
  defenseTutorialCompleted?: boolean;
  orbTutorialCompleted?: boolean;
}

/**
 * Derives initial `seenSpotlights` from pre-overhaul tutorial flags so existing
 * players who already completed the old tutorials never see redundant new-tab
 * spotlights after updating.
 */
export function deriveInitialSeenSpotlights(
  legacy: LegacyTutorialFlags
): FirstSeenSpotlightId[] {
  const seen: FirstSeenSpotlightId[] = [];
  if (legacy.defenseTutorialCompleted) {
    seen.push('hangar_defense_tab');
  }
  if (legacy.tutorialCompleted) {
    seen.push('hangar_cargo_filters');
  }
  if (legacy.orbTutorialCompleted) {
    seen.push('hangar_forge_tab');
  }
  return seen;
}

/**
 * Picks the first registered first-seen spotlight that is currently visible
 * on screen and has not yet been acknowledged by the player.
 */
export function getNextUnseenSpotlight(
  visibleIds: readonly FirstSeenSpotlightId[],
  seenSpotlights: readonly string[]
): FirstSeenSpotlightSpec | null {
  for (const spec of FIRST_SEEN_SPOTLIGHT_REGISTRY) {
    if (visibleIds.includes(spec.id) && !seenSpotlights.includes(spec.id)) {
      return spec;
    }
  }
  return null;
}

export const CARGO_FILTER_SPOTLIGHT_MIN_SPARES = 4;

/**
 * Holds back the "Filter Your Cargo" spotlight until the player has several
 * spare modules spanning at least two different types in cargo.
 */
export function isCargoFilterSpotlightReady(
  cargo: readonly Pick<ModuleItem, 'kind'>[]
): boolean {
  if (cargo.length < CARGO_FILTER_SPOTLIGHT_MIN_SPARES) return false;
  const cargoKinds = new Set(cargo.map((mod) => mod.kind));
  return cargoKinds.size >= 2;
}

// ==================== READINESS PREDICATES ====================

/**
 * Returns true when Stage 1-1's scripted On Hit crate has been collected
 * (no remaining scripted tutorial crates floating in the sky).
 */
export function isStageOneComboTutorialReady(hud: StageOneComboHudSlice): boolean {
  const pairRemaining = hud.scriptedTutorialPairRemaining ?? 0;
  const pairCollected = hud.scriptedTutorialPairCollected ?? 0;
  if (pairRemaining > 0) return false;
  if (pairCollected >= 1) return true;
  return hud.lootCollectedCount >= 2 && hud.dropsOnField === 0;
}

/**
 * Returns true while a multi-crate scripted drop is half-collected.
 */
export function isStageOneComboHalfCollected(hud: StageOneComboHudSlice): boolean {
  const pairRemaining = hud.scriptedTutorialPairRemaining ?? 0;
  const pairCollected = hud.scriptedTutorialPairCollected ?? 0;
  return pairRemaining > 0 && pairCollected > 0;
}

/**
 * Returns true when the First Hangar visit lesson (after clearing 1-1) should run.
 * Requires 1-1 cleared, the lesson not yet completed, and at least one cargo module
 * plus one open barrel slot to interact with.
 */
export function isFirstHangarLessonReady(params: {
  clearedStageIds: readonly string[];
  tutorialCompleted: boolean;
  tutorialsJustReset?: boolean;
  cargoCount: number;
  weapon: WeaponItem;
}): boolean {
  const {
    clearedStageIds,
    tutorialCompleted,
    tutorialsJustReset = false,
    cargoCount,
    weapon,
  } = params;
  if (tutorialCompleted) return false;
  if (!clearedStageIds.includes('act1-1') && !tutorialsJustReset) return false;
  if (cargoCount <= 0) return false;
  for (let i = 0; i < weapon.totalSlots; i += 1) {
    if (!weapon.lockedSlots[i]) return true;
  }
  return false;
}

export interface FirstHangarLessonTarget {
  moduleId: string;
  moduleName: string;
  slotIndex: number;
}

/**
 * Chooses a sensible suggested cargo module and open slot for the delayed hint
 * in Card 2 of the First Hangar lesson (revealed only after ~8s inactivity or
 * a wrong action). Always uses a module the player actually owns.
 */
export function pickFirstHangarLessonTarget(params: {
  weapon: WeaponItem;
  openSlots: Record<number, ModuleItem | null>;
  cargo: readonly ModuleItem[];
}): FirstHangarLessonTarget | null {
  const { weapon, openSlots, cargo } = params;
  if (cargo.length === 0) return null;

  const openIndices: number[] = [];
  for (let i = 0; i < weapon.totalSlots; i += 1) {
    if (!weapon.lockedSlots[i]) openIndices.push(i);
  }
  if (openIndices.length === 0) return null;

  // Prefer the guaranteed 1-1 Flak Canister, then any other projectile, then modifier, then any cargo item.
  const preferredModule =
    cargo.find((m) => m.archetypeId === 'flak_canister') ??
    cargo.find((m) => m.kind === 'projectile') ??
    cargo.find((m) => m.kind === 'modifier' || m.kind === 'multicast') ??
    cargo.find((m) => m.archetypeId !== 'on_kill_trigger') ??
    cargo[0];

  // Prefer an empty open slot first.
  const emptyOpenIdx = openIndices.find((idx) => !openSlots[idx]);
  if (emptyOpenIdx !== undefined) {
    return {
      moduleId: preferredModule.id,
      moduleName: preferredModule.name,
      slotIndex: emptyOpenIdx,
    };
  }

  // For a projectile on a 3-slot `proj -> trigger -> proj` chain, suggest the payload slot (Slot 2)
  // so the player keeps their freshly learned On Hit trigger intact.
  if (preferredModule.kind === 'projectile') {
    const slot1 = weapon.lockedSlots[1] ?? openSlots[1];
    if (
      slot1?.kind === 'trigger' &&
      openIndices.includes(2)
    ) {
      return {
        moduleId: preferredModule.id,
        moduleName: preferredModule.name,
        slotIndex: 2,
      };
    }
    return {
      moduleId: preferredModule.id,
      moduleName: preferredModule.name,
      slotIndex: openIndices[openIndices.length - 1],
    };
  }

  // For a modifier/multicast, suggest the slot immediately before the last projectile if open.
  for (let i = openIndices.length - 1; i >= 0; i -= 1) {
    const idx = openIndices[i];
    const nextMod = weapon.lockedSlots[idx + 1] ?? openSlots[idx + 1];
    if (nextMod?.kind === 'projectile') {
      return {
        moduleId: preferredModule.id,
        moduleName: preferredModule.name,
        slotIndex: idx,
      };
    }
  }

  return {
    moduleId: preferredModule.id,
    moduleName: preferredModule.name,
    slotIndex: openIndices[0],
  };
}

/**
 * Returns true when Stage 1-2's Defense calm-window Hangar highlight is ready.
 * Never pauses combat: in combat it waits for a calm window (between waves)
 * after the scripted Energy Shield cube has been collected.
 */
export function isDefenseTutorialReady(params: {
  defenseTutorialCompleted: boolean;
  tutorialsJustReset: boolean;
  slottedCubeCount: number;
  cubeCargoCount: number;
  isPlaying: boolean;
  hud: DefenseTutorialHudSlice;
}): boolean {
  const {
    defenseTutorialCompleted,
    tutorialsJustReset,
    slottedCubeCount,
    cubeCargoCount,
    isPlaying,
    hud,
  } = params;

  if (defenseTutorialCompleted) return false;
  if (cubeCargoCount <= 0) return false;
  if (!tutorialsJustReset && slottedCubeCount >= 1) return false;

  const pairRemaining = hud.scriptedDefensePairRemaining ?? 0;
  const pairCollected = hud.scriptedDefensePairCollected ?? 0;

  // Never highlight while any scripted Defense cube is still floating on the field.
  if (isPlaying && pairRemaining > 0) return false;

  // On Stage 1-2 Wave 1 before the scripted Energy Shield drops, don't fire early on a stray cube.
  if (
    isPlaying &&
    hud.stageId === 'act1-2' &&
    hud.wave === 1 &&
    pairCollected === 0
  ) {
    return false;
  }

  if (!isPlaying) return true;

  // In combat: only highlight the Hangar button during a calm window (between waves).
  const isCalmWindow =
    Boolean(hud.waveBannerText) ||
    (typeof hud.enemiesRemaining === 'number' && hud.enemiesRemaining <= 0);

  if (!isCalmWindow) return false;

  return (
    pairCollected >= 1 ||
    (hud.stageId !== 'act1-1' && hud.dropsOnField === 0)
  );
}
