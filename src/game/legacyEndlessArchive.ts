/**
 * Archived legacy Endless Mode wave & progression scaling constants.
 * Kept strictly as a non-active reference while Winghound focuses on the
 * Act-based Campaign Map (Acts 1–2 + repeating Act 3+ escalation).
 */
export const LEGACY_ENDLESS_ARCHIVE = {
  wavesPerTier: 5,
  enemyHpPerTierMult: 2.05,
  enemyDamagePerTierMult: 1.42,
  enemyAccuracyPerTierMult: 1.42,
  bossBaseHp: 2400,
  wavesPerAct: 5,
  endlessDensityFloor: 0.36,
  endlessDensityCeiling: 0.62,
  notes:
    'Archived prior to Campaign Mode pivot. Endless mode scaled Area Level every 5 waves (Wave 1-5 Lv1, Wave 6-10 Lv2, etc.).',
} as const;
