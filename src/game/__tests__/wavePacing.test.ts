import { describe, expect, it } from 'vitest';
import { BIOME_ACT_REGISTRY } from '../biomes';
import { getEndlessDarkStageConfig, getStageConfig } from '../campaign';
import type { EnemyKind, EnemyUnit } from '../engineState';
import {
  countAliveRegularWaveEnemies,
  getDynamicSpawnRateMult,
  getWaveMobCadenceRelax,
} from '../engine/wavePacing';

function makeEnemyStub(
  kind: EnemyKind,
  opts?: { hp?: number; isMiniboss?: boolean }
): EnemyUnit {
  return {
    kind,
    hp: opts?.hp ?? 100,
    isMiniboss: opts?.isMiniboss ?? false,
  } as EnemyUnit;
}

describe('wavePacing', () => {
  it('counts only living regular non-swarm, non-boss, non-miniboss wave enemies', () => {
    const enemies = [
      makeEnemyStub('tabby_scout'),
      makeEnemyStub('magma_tortie'),
      makeEnemyStub('spider_fang', { hp: 0 }),
      makeEnemyStub('void_mite'),
      makeEnemyStub('void_locust'),
      makeEnemyStub('treasure_cat'),
      makeEnemyStub('eldritch_mawcat', { isMiniboss: true }),
      makeEnemyStub('boss_nyx_void'),
    ];
    expect(countAliveRegularWaveEnemies(enemies)).toBe(2);
  });

  it('keeps spawn rate at 1.0x up to 5 living regular enemies and eases cautiously above that', () => {
    const regularEntry = { kind: 'magma_tortie' as EnemyKind };
    expect(getDynamicSpawnRateMult(0, regularEntry)).toBe(1);
    expect(getDynamicSpawnRateMult(5, regularEntry)).toBe(1);
    expect(getDynamicSpawnRateMult(6, regularEntry)).toBeLessThan(1);
    expect(getDynamicSpawnRateMult(6, regularEntry)).toBeGreaterThan(0.8);
    expect(getDynamicSpawnRateMult(8, regularEntry)).toBeLessThan(
      getDynamicSpawnRateMult(6, regularEntry)
    );
    expect(getDynamicSpawnRateMult(14, regularEntry)).toBe(0.22);
  });

  it('never throttles bosses, minibosses, or mid-ribbon swarm pack units', () => {
    expect(getDynamicSpawnRateMult(15, { kind: 'boss_nyx_void' })).toBe(1);
    expect(
      getDynamicSpawnRateMult(15, { kind: 'eldritch_mawcat', isMiniboss: true })
    ).toBe(1);
    expect(
      getDynamicSpawnRateMult(15, {
        kind: 'void_locust',
        swarmPackId: 1,
        swarmRibbonIndex: 3,
      })
    ).toBe(1);
    // Lead swarmer (ribbonIndex 0) still respects cautious crowding before the ribbon starts
    expect(
      getDynamicSpawnRateMult(11, {
        kind: 'void_locust',
        swarmPackId: 1,
        swarmRibbonIndex: 0,
      })
    ).toBe(0.22);
  });

  it('applies a slight shot cooldown relaxation across early campaign, campaign, and Endless Dark', () => {
    const earlyAct1 = getStageConfig(1, 1);
    const act3 = getStageConfig(3, 2);
    const d30 = getEndlessDarkStageConfig(30);

    expect(getWaveMobCadenceRelax(earlyAct1, false)).toBe(1.32);
    expect(getWaveMobCadenceRelax(earlyAct1, true)).toBe(1.27);
    expect(getWaveMobCadenceRelax(act3, false)).toBe(1.27);
    expect(getWaveMobCadenceRelax(d30, false)).toBe(1.28);
  });

  it('does not escalate biome prelude wave counts or spawn delays on Boss stages', () => {
    for (const biome of Object.values(BIOME_ACT_REGISTRY)) {
      for (let waveNum = 1; waveNum <= 4; waveNum += 1) {
        expect(biome.getWaveBaseCount(waveNum, true)).toBeLessThanOrEqual(
          biome.getWaveBaseCount(waveNum, false)
        );
        expect(biome.getWaveBaseDelay(waveNum, true)).toBeGreaterThanOrEqual(
          biome.getWaveBaseDelay(waveNum, false)
        );
      }
    }
  });
});
