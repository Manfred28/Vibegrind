import { describe, expect, it } from 'vitest';
import { getEndlessDarkStageConfig, getStageConfig } from '../campaign';
import { BOSS_KINDS, ENEMY_THREAT_TAGS, getEnemyThreatTags } from '../enemies/enemyMeta';
import type { EnemyKind } from '../engineState';
import { ALL_SCENARIO_IDS } from '../moduleRoles';
import { getStageThreatProfile } from '../threatProfile';
import { WAVE_MODIFIERS } from '../waveModifiers';

describe('stage threat profile & enemy/mutator threat tags (Phase 0.9)', () => {
  const validScenarios = new Set<string>(ALL_SCENARIO_IDS);

  it('maps every EnemyKind in ENEMY_THREAT_TAGS (including all bosses) to at least one valid ScenarioId', () => {
    const allKinds = Object.keys(ENEMY_THREAT_TAGS) as EnemyKind[];
    expect(allKinds.length).toBeGreaterThan(25);
    for (const kind of allKinds) {
      const tags = ENEMY_THREAT_TAGS[kind];
      expect(tags, `missing threat tags for ${kind}`).toBeDefined();
      expect(tags.length, `empty threat tags for ${kind}`).toBeGreaterThan(0);
      for (const t of getEnemyThreatTags(kind)) {
        expect(validScenarios.has(t)).toBe(true);
      }
    }
    for (const boss of BOSS_KINDS) {
      expect(ENEMY_THREAT_TAGS[boss]).toContain('boss');
    }
  });

  it('maps every WaveModifierId in WAVE_MODIFIERS to at least one valid ScenarioId', () => {
    for (const [id, spec] of Object.entries(WAVE_MODIFIERS)) {
      expect(spec.threatTags.length, `empty threatTags for ${id}`).toBeGreaterThan(0);
      for (const t of spec.threatTags) {
        expect(validScenarios.has(t)).toBe(true);
      }
    }
  });

  it('produces normalized weights and sensible top threat chips for campaign and Endless Dark stages', () => {
    const act1Boss = getStageConfig(1, 4);
    const p1 = getStageThreatProfile(act1Boss);
    const sum1 = ALL_SCENARIO_IDS.reduce((s, id) => s + p1.weights[id], 0);
    expect(sum1).toBeCloseTo(1, 2);
    expect(p1.topThreats.length).toBeGreaterThanOrEqual(2);
    expect(p1.topThreats.map((t) => t.scenario)).toContain('boss');

    const act3Armored = getStageConfig(3, 2);
    const p3 = getStageThreatProfile(act3Armored);
    expect(p3.weights.armored).toBeGreaterThan(0);

    const dark20 = getEndlessDarkStageConfig(20);
    const pDark = getStageThreatProfile(dark20, { mutators: ['flak_barrage'] });
    expect(pDark.topThreats.map((t) => t.scenario)).toContain('bullet_hell');
  });
});
