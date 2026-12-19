/**
 * Stage Threat Profile computation (ORDNANCE_EXPANSION_PLAN §2.4).
 *
 * Computes normalized scenario weights from a stage's biome roster, emphasis enemy,
 * Tier-2 guest pack, finale/boss kind, and active mutators so intel surfaces
 * (Descent Launch Bar, Warrant Offers, Maw Console) can show the top 2–3 threat chips.
 */
import { BIOME_ACT_REGISTRY } from './biomes';
import type { StageConfig } from './campaign';
import { getEnemyThreatTags } from './enemies/enemyMeta';
import type { EnemyKind } from './engineState';
import { ALL_SCENARIO_IDS, SCENARIO_DISPLAY_LABELS, type ScenarioId } from './moduleRoles';
import type { WaveModifierId } from './types';
import { WAVE_MODIFIERS } from './waveModifiers';

export interface ThreatProfileEntry {
  scenario: ScenarioId;
  label: string;
  weight: number;
}

export interface StageThreatProfile {
  weights: Record<ScenarioId, number>;
  /** Top 3 scenario threats sorted descending (only entries with weight > 0). */
  topThreats: ThreatProfileEntry[];
}

export interface ThreatProfileOptions {
  mutators?: readonly WaveModifierId[];
  extraEnemyKinds?: readonly EnemyKind[];
}

export function getStageThreatProfile(
  stage: StageConfig,
  options?: ThreatProfileOptions
): StageThreatProfile {
  const raw: Record<ScenarioId, number> = {
    boss: 0,
    pack_front: 0,
    ring_360: 0,
    divers: 0,
    armored: 0,
    snipers: 0,
    bullet_hell: 0,
    boss_adds: 0,
  };

  const addTags = (tags: readonly ScenarioId[], weight: number) => {
    if (tags.length === 0 || weight <= 0) return;
    const perTag = weight / tags.length;
    for (const tag of tags) {
      raw[tag] += perTag;
    }
  };

  // 1. Biome regular roster baseline
  const biome = BIOME_ACT_REGISTRY[stage.biomeId];
  if (biome) {
    for (const kind of biome.regularEnemyKinds) {
      addTags(getEnemyThreatTags(kind), 1.0);
    }
  }

  // 2. Stage emphasis mob (strongest non-boss signal on sub-stages)
  if (stage.emphasisEnemyKind) {
    addTags(getEnemyThreatTags(stage.emphasisEnemyKind), 2.2);
  }

  // 3. Endless Dark Tier-2 guest packs (Depth 15+)
  if (stage.tier2PackKinds && stage.tier2PackKinds.length > 0) {
    for (const kind of stage.tier2PackKinds) {
      addTags(getEnemyThreatTags(kind), 1.2);
    }
  }

  // 4. Finale / Boss threat
  if (stage.finaleEnemyKind) {
    addTags(getEnemyThreatTags(stage.finaleEnemyKind), stage.isBossStage ? 3.2 : 1.5);
  }

  // 5. Armor shells begin in Act 3+ (areaLevel >= 21)
  if (stage.areaLevel >= 21) {
    raw.armored += stage.areaLevel >= 41 ? 1.1 : 0.7;
  }

  // 6. Active wave / bounty mutators
  if (options?.mutators) {
    for (const modId of options.mutators) {
      const spec = WAVE_MODIFIERS[modId];
      if (spec) addTags(spec.threatTags, 2.4);
    }
  }

  // 7. Extra enemy kinds (e.g. bounty mark or capstone rush boss)
  if (options?.extraEnemyKinds) {
    for (const kind of options.extraEnemyKinds) {
      addTags(getEnemyThreatTags(kind), 1.6);
    }
  }

  const total = ALL_SCENARIO_IDS.reduce((sum, id) => sum + raw[id], 0);
  const weights = {} as Record<ScenarioId, number>;
  for (const id of ALL_SCENARIO_IDS) {
    weights[id] = total > 0 ? Number((raw[id] / total).toFixed(4)) : 0;
  }

  const topThreats: ThreatProfileEntry[] = ALL_SCENARIO_IDS.filter((id) => weights[id] > 0)
    .sort((a, b) => weights[b] - weights[a])
    .slice(0, 3)
    .map((scenario) => ({
      scenario,
      label: SCENARIO_DISPLAY_LABELS[scenario],
      weight: weights[scenario],
    }));

  return { weights, topThreats };
}
