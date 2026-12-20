import { sanitizeBountyContracts } from '../bounties';
import { getTotalCraftOrbCount, sanitizeCraftOrbInventory } from '../craftOrbs';
import { RELIC_SLOT_COUNT, sanitizeRelicItem } from '../defenseCatalog';
import { sanitizeEternalLightProgress } from '../eternalLight';
import { getUnlockedMawUpgradeIds, sanitizeMawProgress } from '../mawUpgrades';
import { getRookEncounterCount } from '../radioChatter';
import {
  createInitialForgeProgress,
  createInitialWarrantBoard,
  sanitizeForgeProgress,
  sanitizeWarrantBoard,
} from '../warrantBoard';
import type {
  CampaignSaveState,
  DefensiveRelicItem,
  EternalLightProgressState,
  ModuleItem,
  SavedProgress,
} from '../types';
import {
  sanitizeCubeForgeFields,
  sanitizeModuleForgeFields,
  sanitizeWeaponForgeFields,
} from '../masterwork';
import { deriveInitialSeenSpotlights } from '../tutorialTriggers';
import { createModuleItem } from '../catalog';
import {
  createInitialSchematicProgress,
  reconcileSchematicProgress,
  sanitizeSchematicProgress,
} from '../schematics';
import { CAMPAIGN_SAVE_VERSION } from './storageKeys';

export const DEFAULT_SAVED_PROGRESS: SavedProgress = {
  bestScore: 0,
  bestWave: 0,
  muted: false,
  musicMuted: false,
  projectileOutlines: false,
  showHitboxCore: false,
  playerProjectileOpacity: 1.0,
  autoAimEnabled: false,
  tutorialCompleted: false,
  defenseTutorialCompleted: false,
  armorTutorialCompleted: false,
  orbTutorialCompleted: false,
  voidDecayTutorialCompleted: false,
  bountyShopTutorialCompleted: false,
  bountyTutorialCompleted: false,
  farmingTipDismissed: false,
  bulletVisibilityTipDismissed: false,
  telemetryEnabled: true,
  radioChatterEnabled: true,
  experimentalMythics: false,
  showExtraDetails: false,
  playerGuidanceEnabled: true,
  seenSpotlights: [],
};

export function clampPlayerOpacity(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 1.0;
  return Number(Math.max(0.3, Math.min(1.0, raw)).toFixed(2));
}

export function parseSavedProgress(raw: unknown): SavedProgress {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_SAVED_PROGRESS, seenSpotlights: [] };
  }
  const parsed = raw as Partial<SavedProgress>;
  const tutorialCompleted = Boolean(parsed.tutorialCompleted);
  const defenseTutorialCompleted = Boolean(parsed.defenseTutorialCompleted);
  const orbTutorialCompleted = Boolean(parsed.orbTutorialCompleted);

  const seenSpotlights: string[] = Array.isArray(parsed.seenSpotlights)
    ? Array.from(
        new Set(
          parsed.seenSpotlights.filter(
            (id): id is string => typeof id === 'string' && id.length > 0
          )
        )
      )
    : deriveInitialSeenSpotlights({
        tutorialCompleted,
        defenseTutorialCompleted,
        orbTutorialCompleted,
      });

  return {
    bestScore: typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore) ? parsed.bestScore : 0,
    bestWave: typeof parsed.bestWave === 'number' && Number.isFinite(parsed.bestWave) ? parsed.bestWave : 0,
    muted: Boolean(parsed.muted),
    musicMuted: Boolean(parsed.musicMuted),
    projectileOutlines: Boolean(parsed.projectileOutlines),
    showHitboxCore: Boolean(parsed.showHitboxCore),
    playerProjectileOpacity: clampPlayerOpacity(parsed.playerProjectileOpacity),
    autoAimEnabled: Boolean(parsed.autoAimEnabled),
    tutorialCompleted,
    defenseTutorialCompleted,
    armorTutorialCompleted: Boolean(parsed.armorTutorialCompleted),
    orbTutorialCompleted,
    voidDecayTutorialCompleted: Boolean(parsed.voidDecayTutorialCompleted),
    bountyShopTutorialCompleted: Boolean(parsed.bountyShopTutorialCompleted),
    bountyTutorialCompleted: Boolean(parsed.bountyTutorialCompleted),
    farmingTipDismissed: Boolean(parsed.farmingTipDismissed),
    bulletVisibilityTipDismissed: Boolean(parsed.bulletVisibilityTipDismissed),
    telemetryEnabled:
      typeof parsed.telemetryEnabled === 'boolean' ? parsed.telemetryEnabled : true,
    radioChatterEnabled:
      typeof parsed.radioChatterEnabled === 'boolean' ? parsed.radioChatterEnabled : true,
    experimentalMythics: Boolean(parsed.experimentalMythics),
    showExtraDetails: Boolean(parsed.showExtraDetails),
    playerGuidanceEnabled:
      typeof parsed.playerGuidanceEnabled === 'boolean' ? parsed.playerGuidanceEnabled : true,
    seenSpotlights,
  };
}

function sanitizeWeaponLoadouts(
  raw: unknown
): Record<string, Record<number, string>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, Record<number, string>> = {};
  for (const [weaponId, slots] of Object.entries(raw as Record<string, unknown>)) {
    if (!weaponId || !slots || typeof slots !== 'object' || Array.isArray(slots)) {
      continue;
    }
    const cleanSlots: Record<number, string> = {};
    for (const [slotKey, modId] of Object.entries(slots as Record<string, unknown>)) {
      const idx = Number(slotKey);
      if (Number.isInteger(idx) && idx >= 0 && typeof modId === 'string' && modId.length > 0) {
        cleanSlots[idx] = modId;
      }
    }
    if (Object.keys(cleanSlots).length > 0) {
      result[weaponId] = cleanSlots;
    }
  }
  return result;
}

const RETIRED_MODULE_ARCHETYPES = new Set<string>([
  'focus_gimbal',
  'rivet_drill',
  'retro_link',
]);

/**
 * Cut modules whose saved items convert into a living module instead of vanishing
 * (same id, rarity, item level and salvage lock; affixes re-roll).
 * Cable-Cutter Bolas (cut in 1.18) -> Arc Spark (same pack/boss-adds lane).
 */
export const RETIRED_MODULE_REPLACEMENTS: Readonly<Record<string, string>> = {
  cable_bolas: 'arc_spark',
};

function isActiveModuleItem(mod: ModuleItem | null | undefined): mod is ModuleItem {
  return Boolean(mod && !RETIRED_MODULE_ARCHETYPES.has(mod.archetypeId));
}

export function convertRetiredModuleItem(mod: ModuleItem): ModuleItem {
  const replacement = RETIRED_MODULE_REPLACEMENTS[mod.archetypeId];
  if (!replacement) return mod;
  const fresh = createModuleItem(replacement, mod.rarity, true, mod.itemLevel);
  return { ...fresh, id: mod.id, locked: mod.locked };
}

function sanitizeSavedModule(mod: ModuleItem): ModuleItem {
  return sanitizeModuleForgeFields(convertRetiredModuleItem(mod));
}

function sanitizeOpenSlots(raw: unknown): Record<number, ModuleItem | null> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<number, ModuleItem | null> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const idx = Number(key);
    if (!Number.isInteger(idx) || idx < 0) continue;
    if (val === null) {
      result[idx] = null;
    } else if (val && typeof val === 'object' && !Array.isArray(val)) {
      const mod = val as ModuleItem;
      result[idx] = isActiveModuleItem(mod) ? sanitizeSavedModule(mod) : null;
    }
  }
  return result;
}

function sanitizeNumericRecord(raw: unknown): Record<number, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<number, number> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const numKey = Number(key);
    if (Number.isInteger(numKey) && typeof val === 'number' && Number.isFinite(val)) {
      result[numKey] = Math.max(0, Math.floor(val));
    }
  }
  return result;
}

export type CampaignMigrationStep = (
  record: Record<string, unknown>
) => Record<string, unknown>;

/**
 * Sequential version migration steps: step N upgrades schema version N -> N + 1.
 * Add new entries here whenever CAMPAIGN_SAVE_VERSION is bumped so existing saves
 * migrate forward cleanly instead of being discarded.
 */
export const CAMPAIGN_MIGRATIONS: Record<number, CampaignMigrationStep> = {
  1: (rec) => ({
    ...rec,
    version: 2,
    brassScrip: typeof rec.brassScrip === 'number' ? rec.brassScrip : 0,
    baronSeenInActs: Array.isArray(rec.baronSeenInActs) ? rec.baronSeenInActs : [],
    baronDryStagesInAct:
      rec.baronDryStagesInAct && typeof rec.baronDryStagesInAct === 'object'
        ? rec.baronDryStagesInAct
        : {},
  }),
  2: (rec) => ({
    ...rec,
    version: 3,
    activeBounties: Array.isArray(rec.activeBounties) ? rec.activeBounties : [],
    craftOrbs: rec.craftOrbs ?? {},
    weaponLoadouts: rec.weaponLoadouts ?? {},
  }),
  3: (rec) => {
    const nextLight = sanitizeEternalLightProgress(
      rec.eternalLightProgress as Partial<EternalLightProgressState> | undefined
    );
    const rawMaw =
      rec.mawProgress && typeof rec.mawProgress === 'object' && !Array.isArray(rec.mawProgress)
        ? { ...(rec.mawProgress as Record<string, unknown>) }
        : {};
    const rawUpgrades =
      rawMaw.upgrades && typeof rawMaw.upgrades === 'object' && !Array.isArray(rawMaw.upgrades)
        ? { ...(rawMaw.upgrades as Record<string, unknown>) }
        : {};

    let shardRefund = 0;
    if (
      typeof rawUpgrades.bounty_blueprint_dispatch === 'number' &&
      rawUpgrades.bounty_blueprint_dispatch >= 1
    ) {
      shardRefund = 450;
      delete rawUpgrades.bounty_blueprint_dispatch;
    }

    const baseShards =
      typeof rawMaw.abyssalShards === 'number' && Number.isFinite(rawMaw.abyssalShards)
        ? Math.max(0, Math.floor(rawMaw.abyssalShards))
        : 0;
    rawMaw.upgrades = rawUpgrades;
    rawMaw.abyssalShards = baseShards + shardRefund;

    const sanitizedMaw = sanitizeMawProgress(rawMaw);

    // Backfill 1 starter Solar Signet for v3 saves that already breached M-10 without an Apex Solarius kill yet
    if (
      sanitizedMaw.eternalLightBreached &&
      nextLight.solariusApexClears === 0 &&
      sanitizedMaw.solarSignets === 0
    ) {
      sanitizedMaw.solarSignets = 1;
      sanitizedMaw.totalSignetsEarned = Math.max(sanitizedMaw.totalSignetsEarned, 1);
    }

    // Snapshot currently unlocked Maw refits as seen so veteran saves aren't spammed on migration
    if (!Array.isArray(rawMaw.seenMawUnlockIds)) {
      sanitizedMaw.seenMawUnlockIds = getUnlockedMawUpgradeIds(
        sanitizedMaw,
        nextLight.highestDefeatedCrown
      );
    }

    return {
      ...rec,
      version: 4,
      mawProgress: sanitizedMaw,
      eternalLightProgress: nextLight,
    };
  },
  /**
   * v4 → v5 (BOUNTY_FORGE_WORKSHOP.md §7): Warrant Board + Forge progress.
   * - Active contracts migrate in place: the sanitizer backfills issuer and Mark; they carry
   *   no `advertisedTools`, so they keep the legacy payout rules until served.
   * - Rook's encounter count is seeded from the Phase 1 `seenChatterIds` markers.
   * - The board shows (progressive disclosure) if the pilot already held a contract.
   * - `craftOrbs` gains `graft` / `infusion_core` at 0 via `sanitizeCraftOrbInventory`.
   */
  4: (rec) => {
    const seen = Array.isArray(rec.seenChatterIds)
      ? rec.seenChatterIds.filter((s): s is string => typeof s === 'string')
      : [];
    const hadContracts = Array.isArray(rec.activeBounties) && rec.activeBounties.length > 0;
    return {
      ...rec,
      version: 5,
      activeBounties: sanitizeBountyContracts(rec.activeBounties),
      craftOrbs: sanitizeCraftOrbInventory(rec.craftOrbs as Record<string, unknown> | undefined),
      warrantBoard: createInitialWarrantBoard({
        rivalEncounters: getRookEncounterCount(seen),
        everHeld: hadContracts || Boolean(rec.freeBountyGranted),
      }),
      forgeProgress: createInitialForgeProgress(),
    };
  },
  /**
   * v5 → v6 (decision record 0012): Endless Dark Schematics. Pilots who already cleared
   * schematic tier depths get one free veteran pick per such tier (`reconcileSchematicProgress`).
   * Cable-Cutter Bolas items convert to Arc Spark in the sanitize pass below.
   */
  5: (rec) => {
    const cleared = Array.isArray(rec.clearedStageIds)
      ? rec.clearedStageIds.filter((s): s is string => typeof s === 'string')
      : [];
    return {
      ...rec,
      version: 6,
      schematics: reconcileSchematicProgress(createInitialSchematicProgress(), cleared),
    };
  },
};

/**
 * Migrates and sanitizes an untrusted campaign save payload into the latest
 * CampaignSaveState schema, or returns null if required structural fields are invalid.
 */
export function migrateCampaignSave(raw: unknown): CampaignSaveState | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  let current: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  let version =
    typeof current.version === 'number' && Number.isInteger(current.version)
      ? current.version
      : 0;

  if (version < 1 || version > CAMPAIGN_SAVE_VERSION) {
    return null;
  }

  while (version < CAMPAIGN_SAVE_VERSION) {
    const step = CAMPAIGN_MIGRATIONS[version];
    if (!step) return null;
    current = step(current);
    version += 1;
  }

  const parsed = current as Partial<CampaignSaveState>;
  if (
    !Array.isArray(parsed.weapons) ||
    parsed.weapons.length === 0 ||
    typeof parsed.equippedWeaponId !== 'string' ||
    !parsed.defenseGrid ||
    !Array.isArray(parsed.defenseGrid.cells)
  ) {
    return null;
  }

  // Migrate legacy multi-slot equippedRelics cleanly to 1-Slot Keystone cap; overflow returns safely to relicCargo
  const rawEquipped = Array.isArray(parsed.equippedRelics)
    ? parsed.equippedRelics.filter((r): r is DefensiveRelicItem => Boolean(r))
    : [];
  const sanitizedEquipped = rawEquipped.map((r) => sanitizeRelicItem(r));
  const equippedRelics: Array<DefensiveRelicItem | null> = Array.from(
    { length: RELIC_SLOT_COUNT },
    (_, idx) => sanitizedEquipped[idx] ?? null
  );
  const overflowEquipped = sanitizedEquipped.slice(RELIC_SLOT_COUNT);
  const rawRelicCargo = Array.isArray(parsed.relicCargo)
    ? parsed.relicCargo
        .filter((r): r is DefensiveRelicItem => Boolean(r))
        .map((r) => sanitizeRelicItem(r))
    : [];
  const relicCargo = [...overflowEquipped, ...rawRelicCargo];
  const sanitizedCraftOrbs = sanitizeCraftOrbInventory(parsed.craftOrbs);

  return {
    version: CAMPAIGN_SAVE_VERSION,
    highestUnlockedAct:
      typeof parsed.highestUnlockedAct === 'number' &&
      Number.isFinite(parsed.highestUnlockedAct)
        ? Math.max(1, Math.floor(parsed.highestUnlockedAct))
        : 1,
    clearedStageIds: Array.isArray(parsed.clearedStageIds)
      ? parsed.clearedStageIds.filter((s): s is string => typeof s === 'string')
      : [],
    selectedAct:
      typeof parsed.selectedAct === 'number' && Number.isFinite(parsed.selectedAct)
        ? Math.max(1, Math.floor(parsed.selectedAct))
        : 1,
    selectedStageId:
      typeof parsed.selectedStageId === 'string' ? parsed.selectedStageId : 'act1-1',
    weapons: parsed.weapons.map((w) => {
      if (!w || !w.lockedSlots) return sanitizeWeaponForgeFields(w);
      const cleanLocked: Record<number, ModuleItem> = {};
      for (const [slotKey, mod] of Object.entries(w.lockedSlots)) {
        if (isActiveModuleItem(mod)) {
          cleanLocked[Number(slotKey)] = sanitizeSavedModule(mod);
        }
      }
      return sanitizeWeaponForgeFields({ ...w, lockedSlots: cleanLocked });
    }),
    equippedWeaponId: parsed.equippedWeaponId,
    openSlots: sanitizeOpenSlots(parsed.openSlots),
    cargo: Array.isArray(parsed.cargo)
      ? parsed.cargo.filter((m) => isActiveModuleItem(m)).map((m) => sanitizeSavedModule(m))
      : [],
    defenseGrid:
      parsed.defenseGrid && Array.isArray(parsed.defenseGrid.cells)
        ? {
            ...parsed.defenseGrid,
            cells: parsed.defenseGrid.cells.map((c) => sanitizeCubeForgeFields(c)),
          }
        : parsed.defenseGrid,
    cubeCargo: Array.isArray(parsed.cubeCargo)
      ? parsed.cubeCargo.map((c) => sanitizeCubeForgeFields(c))
      : [],
    equippedRelics,
    relicCargo,
    totalClears:
      typeof parsed.totalClears === 'number' && Number.isFinite(parsed.totalClears)
        ? Math.max(0, Math.floor(parsed.totalClears))
        : 0,
    totalKills:
      typeof parsed.totalKills === 'number' && Number.isFinite(parsed.totalKills)
        ? Math.max(0, Math.floor(parsed.totalKills))
        : 0,
    brassScrip:
      typeof parsed.brassScrip === 'number' && Number.isFinite(parsed.brassScrip)
        ? Math.max(0, Math.floor(parsed.brassScrip))
        : 0,
    baronSeenInActs: Array.isArray(parsed.baronSeenInActs)
      ? parsed.baronSeenInActs.filter(
          (n): n is number => typeof n === 'number' && Number.isFinite(n)
        )
      : [],
    baronDryStagesInAct: sanitizeNumericRecord(parsed.baronDryStagesInAct),
    seenChatterIds: Array.isArray(parsed.seenChatterIds)
      ? parsed.seenChatterIds.filter((s): s is string => typeof s === 'string')
      : [],
    activeBounties: sanitizeBountyContracts(parsed.activeBounties),
    craftOrbs: sanitizedCraftOrbs,
    stagesSinceWarrant:
      typeof parsed.stagesSinceWarrant === 'number' &&
      Number.isFinite(parsed.stagesSinceWarrant)
        ? Math.max(0, Math.floor(parsed.stagesSinceWarrant))
        : 0,
    firstBountyOrbAwarded: Boolean(parsed.firstBountyOrbAwarded),
    freeBountyGranted: Boolean(parsed.freeBountyGranted),
    forgeUnlocked:
      Boolean(parsed.forgeUnlocked) ||
      getTotalCraftOrbCount(sanitizedCraftOrbs) > 0 ||
      Boolean(parsed.firstBountyOrbAwarded),
    weaponLoadouts: sanitizeWeaponLoadouts(parsed.weaponLoadouts),
    mawProgress: sanitizeMawProgress(parsed.mawProgress),
    eternalLightProgress: sanitizeEternalLightProgress(parsed.eternalLightProgress),
    warrantBoard: sanitizeWarrantBoard(parsed.warrantBoard),
    forgeProgress: sanitizeForgeProgress(parsed.forgeProgress),
    schematics: reconcileSchematicProgress(
      sanitizeSchematicProgress(parsed.schematics),
      Array.isArray(parsed.clearedStageIds)
        ? parsed.clearedStageIds.filter((s): s is string => typeof s === 'string')
        : []
    ),
  };
}
