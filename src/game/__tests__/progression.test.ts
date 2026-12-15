import { describe, expect, it } from 'vitest';
import {
  CALIBRATION_LAG_FLOOR,
  CALIBRATION_LAG_GRACE_ILVL,
  CALIBRATION_LAG_START_ILVL,
  CALIBRATION_LAG_WEAPON_FLOOR,
  CALIBRATION_LAG_WEAPON_GRACE_ILVL,
  ENDLESS_DARK_LEVEL_CAP,
  ENDLESS_DARK_LEVEL_FLOOR,
  ETERNAL_LIGHT_MAX_ILVL,
  RARITY_ORDER,
  computeModuleCalibrationLag,
  computeStageVoidDecay,
  getActLevelRange,
  getCanonicalEnemyHp,
  getEnemyAccuracyScale,
  getEnemyDamageScale,
  getEnemyHpScale,
  getItemLevelScale,
  getItemPowerScale,
  getStageAreaLevel,
  isSwarmEnemyKind,
} from '../progression';

describe('progression scaling invariants', () => {
  it('computes strictly monotonic stage area levels across Acts 1-4', () => {
    const levels: number[] = [];
    for (const act of [1, 2, 3, 4] as const) {
      const range = getActLevelRange(act);
      expect(range.min).toBeLessThan(range.max);
      for (const stage of [1, 2, 3, 4] as const) {
        levels.push(getStageAreaLevel(act, stage));
      }
    }
    for (let i = 1; i < levels.length; i++) {
      expect(levels[i]).toBeGreaterThan(levels[i - 1]);
    }
    expect(levels[0]).toBe(1);
    expect(levels[levels.length - 1]).toBe(40);
  });

  it('scales item power monotonically with iLvl and rarity', () => {
    for (let lv = 1; lv < ETERNAL_LIGHT_MAX_ILVL; lv += 5) {
      expect(getItemLevelScale(lv + 5)).toBeGreaterThan(getItemLevelScale(lv));
    }
    for (let i = 1; i < RARITY_ORDER.length; i++) {
      const prev = getItemPowerScale(50, RARITY_ORDER[i - 1]);
      const curr = getItemPowerScale(50, RARITY_ORDER[i]);
      expect(curr).toBeGreaterThan(prev);
    }
  });

  it('applies calibration lag only at Endless Dark+ and respects grace window & floor', () => {
    // Acts 1-4 (below CALIBRATION_LAG_START_ILVL) are completely exempt
    expect(
      computeModuleCalibrationLag(1, CALIBRATION_LAG_START_ILVL - 1).efficiencyMult
    ).toBe(1);

    // Within weapon chase grace window in Endless Dark -> 1.0
    expect(
      computeModuleCalibrationLag(
        ENDLESS_DARK_LEVEL_FLOOR,
        ENDLESS_DARK_LEVEL_FLOOR + CALIBRATION_LAG_WEAPON_GRACE_ILVL
      ).efficiencyMult
    ).toBe(1);

    // Beyond weapon grace window -> strictly < 1 and bounded by floor
    const lagged = computeModuleCalibrationLag(1, ENDLESS_DARK_LEVEL_CAP);
    expect(lagged.efficiencyMult).toBeLessThan(1);
    expect(lagged.efficiencyMult).toBeGreaterThanOrEqual(CALIBRATION_LAG_WEAPON_FLOOR);
  });

  it('applies two-stage Stage Void-Decay (5 iLvl grace -> slow 6-10 -> steep 11+ -> 0.35 floor)', () => {
    // Campaign Acts 1-4 exempt
    expect(computeStageVoidDecay(1, CALIBRATION_LAG_START_ILVL - 1).efficiencyMult).toBe(1);
    // 0..5 behind stage -> 100%
    expect(computeStageVoidDecay(55, 55 + CALIBRATION_LAG_GRACE_ILVL).efficiencyMult).toBe(1);
    // 6..10 behind stage -> -2%/Lv (98% -> 90%)
    expect(computeStageVoidDecay(54, 60).efficiencyMult).toBe(0.98);
    expect(computeStageVoidDecay(50, 60).efficiencyMult).toBe(0.9);
    // 11+ behind stage -> escalates at -5%/Lv
    expect(computeStageVoidDecay(49, 60).efficiencyMult).toBe(0.87);
    expect(computeStageVoidDecay(45, 60).efficiencyMult).toBe(0.75);
    // Floors cleanly at 0.35 (21+ behind)
    expect(computeStageVoidDecay(20, 60).efficiencyMult).toBe(CALIBRATION_LAG_FLOOR);
  });

  it('scales enemy HP, damage, and accuracy monotonically with level (smooth 1.52x/10Lv Endless Dark)', () => {
    const checkpoints = [1, 10, 25, 40, 50, 60, 70, 80, 90, 120, 140];
    for (let i = 1; i < checkpoints.length; i++) {
      expect(getEnemyHpScale(checkpoints[i])).toBeGreaterThan(
        getEnemyHpScale(checkpoints[i - 1])
      );
      expect(getEnemyDamageScale(checkpoints[i])).toBeGreaterThan(
        getEnemyDamageScale(checkpoints[i - 1])
      );
      expect(getEnemyAccuracyScale(checkpoints[i])).toBeGreaterThanOrEqual(
        getEnemyAccuracyScale(checkpoints[i - 1])
      );
    }
    // Endless Dark (Lv 41-90) holds a smooth 1.52x/10Lv HP slope, tapering to 1.44x/10Lv in Eternal Light (Lv 91-140)
    const earlyRatio = getEnemyHpScale(60) / getEnemyHpScale(50);
    const deepRatio = getEnemyHpScale(80) / getEnemyHpScale(70);
    const eternalRatio = getEnemyHpScale(110) / getEnemyHpScale(100);
    expect(earlyRatio).toBeCloseTo(1.52, 4);
    expect(deepRatio).toBeCloseTo(1.52, 4);
    expect(eternalRatio).toBeCloseTo(1.44, 4);

    expect(getCanonicalEnemyHp('boss_zeppelin', 10)).toBeGreaterThan(
      getCanonicalEnemyHp('tabby_scout', 10)
    );
  });

  it('identifies swarm enemy kinds accurately', () => {
    expect(isSwarmEnemyKind('void_mite')).toBe(true);
    expect(isSwarmEnemyKind('void_locust')).toBe(true);
    expect(isSwarmEnemyKind('tabby_scout')).toBe(false);
    expect(isSwarmEnemyKind('boss_nyx_void')).toBe(false);
  });
});
