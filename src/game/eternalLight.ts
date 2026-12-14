import {
  CompiledMawBonuses,
  EternalLightCrown,
  EternalLightProgressState,
  MawCatalystId,
} from './types';

export const ETERNAL_LIGHT_MAX_STAGE = 10;
export const ETERNAL_LIGHT_MIN_CROWN: EternalLightCrown = 1;
export const ETERNAL_LIGHT_MAX_CROWN: EternalLightCrown = 5;
export const ETERNAL_LIGHT_LEVEL_FLOOR = 91;
export const ETERNAL_LIGHT_LEVEL_CAP = 140;
/** Hard item level cap for any non-Apex (non-L-10) Eternal Light source. */
export const ETERNAL_LIGHT_NON_APEX_ILVL_CAP = 90;

export interface EternalLightCrownMeta {
  crown: EternalLightCrown;
  roman: 'I' | 'II' | 'III' | 'IV' | 'V';
  title: string;
  subtitle: string;
  minLevel: number;
  maxLevel: number;
  sealMult: number;
  /** Slight enemy aggression/cadence ramp for higher Crowns (1.0 at Crown I). */
  enemyCadenceMult: number;
  /** Sky Warden rarity chase boost for Eternal Light L-10 boss drops on this Crown. */
  wardenBoost: number;
  /** Repeat Keystone Relic drop chance on L-5 / L-10 Solarius kills on this Crown. */
  solariusRelicChance: number;
  /** Repeat Keystone Relic drop chance on regular L-1..L-4, L-6..L-9 miniboss finales. */
  minibossRelicChance: number;
  /** Recommended preparation hint for players choosing a Crown. */
  prepHint: string;
}

export const ETERNAL_LIGHT_CROWNS: ReadonlyArray<EternalLightCrownMeta> = [
  {
    crown: 1,
    roman: 'I',
    title: 'Dawn Threshold',
    subtitle: 'First ascent beyond Maw Void Inversion · Standard Prism choreography',
    minLevel: 91,
    maxLevel: 100,
    sealMult: 1.0,
    enemyCadenceMult: 1.0,
    wardenBoost: 0.06,
    solariusRelicChance: 0.42,
    minibossRelicChance: 0.14,
    prepHint: '3×4 Bulkhead · Maw M-10 Refits',
  },
  {
    crown: 2,
    roman: 'II',
    title: 'Gilded Meridian',
    subtitle: 'Reinforced Choir patrols · Faster Halo-Mine cadence',
    minLevel: 101,
    maxLevel: 110,
    sealMult: 1.55,
    enemyCadenceMult: 1.06,
    wardenBoost: 0.1,
    solariusRelicChance: 0.52,
    minibossRelicChance: 0.18,
    prepHint: 'Awakened R2 Relic · Crown I Apex Gear',
  },
  {
    crown: 3,
    roman: 'III',
    title: 'Radiant Choir',
    subtitle: 'Solarius upgrades to triple-prism refraction lattices',
    minLevel: 111,
    maxLevel: 120,
    sealMult: 2.35,
    enemyCadenceMult: 1.12,
    wardenBoost: 0.14,
    solariusRelicChance: 0.64,
    minibossRelicChance: 0.22,
    prepHint: '4×4 Bulkhead · Rank 3 Twist Relic',
  },
  {
    crown: 4,
    roman: 'IV',
    title: 'Solar Zenith',
    subtitle: 'Tightened pendulum curtains · High Solar Seal & Apex Solarius yields',
    minLevel: 121,
    maxLevel: 130,
    sealMult: 3.5,
    enemyCadenceMult: 1.18,
    wardenBoost: 0.18,
    solariusRelicChance: 0.78,
    minibossRelicChance: 0.28,
    prepHint: 'Rank 4 Dual-Imprint Relic · Deep Maw Refits',
  },
  {
    crown: 5,
    roman: 'V',
    title: 'Crown of Eternity',
    subtitle: 'Apex Solarius gauntlet · Maximum Solar Seals & iLvl 135–139 Apex gear',
    minLevel: 131,
    maxLevel: 140,
    sealMult: 5.2,
    enemyCadenceMult: 1.24,
    wardenBoost: 0.24,
    solariusRelicChance: 0.92,
    minibossRelicChance: 0.36,
    prepHint: 'Rank 5 Apex Relic · Maxed Twin Endgame Kit',
  },
];

export function clampEternalLightCrown(crown: number): EternalLightCrown {
  const n = Math.max(1, Math.min(5, Math.floor(crown || 1)));
  return n as EternalLightCrown;
}

export function getEternalLightCrownMeta(crown: number): EternalLightCrownMeta {
  const clamped = clampEternalLightCrown(crown);
  return ETERNAL_LIGHT_CROWNS[clamped - 1];
}

export function getEternalLightAreaLevel(stageNum: number, crown: number): number {
  const s = Math.max(1, Math.min(ETERNAL_LIGHT_MAX_STAGE, Math.floor(stageNum)));
  const c = clampEternalLightCrown(crown);
  return ETERNAL_LIGHT_LEVEL_FLOOR - 1 + (c - 1) * 10 + s; // C1: 91..100, C5: 131..140
}

export function isSolariusStage(stageNum: number): boolean {
  return stageNum === 5 || stageNum === 10;
}

/** Only L-10 (Apex Solarius) requires & consumes a Solar Signet key and drops > iLvl 90 gear + Specialized Chassis. */
export function isApexSolariusStage(stageNum: number): boolean {
  return stageNum === 10;
}

/**
 * L-10 Apex Solarius always drops elevated iLvl gear strictly BELOW the stage's monster level:
 * Crown I (Lv 100) -> iLvl 95–99, Crown II (Lv 110) -> iLvl 105–109, ..., Crown V (Lv 140) -> iLvl 135–139.
 */
export function getApexSolariusDropIlvlRange(crown: EternalLightCrown): {
  minIlvl: number;
  maxIlvl: number;
} {
  const bossLevel = getEternalLightAreaLevel(10, crown);
  return {
    minIlvl: Math.max(91, bossLevel - 5),
    maxIlvl: Math.max(91, bossLevel - 1),
  };
}

export function rollApexSolariusDropIlvl(
  crown: EternalLightCrown,
  rng: () => number = Math.random
): number {
  const { minIlvl, maxIlvl } = getApexSolariusDropIlvlRange(crown);
  const span = Math.max(1, maxIlvl - minIlvl + 1);
  return minIlvl + Math.min(span - 1, Math.floor(rng() * span));
}

/**
 * Drop chance for Eternal-to-Maw consumable Catalysts during Eternal Light combat.
 * Gives regular L-1..L-9 Spire runs direct fuel for juicing The Final Maw even with zero regular gear drops.
 */
export function getEternalLightCatalystDropChance(
  crown: EternalLightCrown,
  stageNum: number,
  source: 'elite' | 'miniboss' | 'boss'
): number {
  const c = clampEternalLightCrown(crown);
  const s = Math.max(1, Math.min(ETERNAL_LIGHT_MAX_STAGE, Math.floor(stageNum)));
  if (source === 'boss') {
    return 1.0; // Guaranteed 1x on L-5, 2x on L-10
  }
  if (source === 'miniboss') {
    return Number(Math.min(0.75, 0.34 + (c - 1) * 0.08 + s * 0.012).toFixed(3));
  }
  // Elites inside regular Spire waves have a low bonus chance
  return Number(Math.min(0.16, 0.05 + (c - 1) * 0.02).toFixed(3));
}

export function rollMawCatalystDrop(
  crown: EternalLightCrown,
  rng: () => number = Math.random
): MawCatalystId {
  // Balanced weights across Drop Rate (Solar Prism), Power (Seraphic Core), and Spoils (Gilded Incense)
  // Slightly favors Solar Prism on Crown I so players smoothly loop back into Signet farming.
  const r = rng();
  const prismWeight = crown === 1 ? 0.42 : 0.36;
  const coreWeight = 0.34;
  if (r < prismWeight) return 'solar_prism';
  if (r < prismWeight + coreWeight) return 'seraphic_core';
  return 'gilded_incense';
}

/**
 * Computes base Solar Seals awarded upon clearing an Eternal Light stage.
 * Super-linear Crown multiplier (1.0× -> 5.2×) makes climbing Crowns markedly faster for R3–R5 Awakening.
 */
export function getEternalLightStageSealReward(
  stageNum: number,
  crown: EternalLightCrown,
  isFirstClearOnCrown: boolean
): { baseSeals: number; firstClearBonus: number; totalSeals: number } {
  const s = Math.max(1, Math.min(ETERNAL_LIGHT_MAX_STAGE, Math.floor(stageNum)));
  const meta = getEternalLightCrownMeta(crown);
  const stageBase =
    s === 10
      ? 190
      : s === 5
        ? 125
        : 44 + s * 6;
  const baseSeals = Math.round(stageBase * meta.sealMult);
  const firstClearBonus = isFirstClearOnCrown
    ? Math.round((s === 10 ? 220 : s === 5 ? 140 : 45) * meta.sealMult)
    : 0;
  return {
    baseSeals,
    firstClearBonus,
    totalSeals: baseSeals + firstClearBonus,
  };
}

/** Per-kill Solar Seal drop count during Eternal Light combat waves (physical pickup). */
export function getEternalLightMobSealDrop(
  crown: EternalLightCrown,
  tier: 'regular' | 'elite' | 'miniboss' | 'boss'
): number {
  const mult = getEternalLightCrownMeta(crown).sealMult;
  if (tier === 'boss') return Math.round(65 * mult);
  if (tier === 'miniboss') return Math.round(28 * mult);
  if (tier === 'elite') return Math.round(9 * mult);
  return Math.max(2, Math.round(3 * mult));
}

export function createDefaultEternalLightProgress(): EternalLightProgressState {
  return {
    devUnlocked: false,
    highestUnlockedCrown: 1,
    highestDefeatedCrown: 0,
    selectedCrown: 1,
    clearedByCrown: {
      1: [],
      2: [],
      3: [],
      4: [],
      5: [],
    },
    solarSeals: 0,
    totalSolarSealsEarned: 0,
    solariusClears: 0,
    solariusApexClears: 0,
    firstClearRelicsClaimed: [],
  };
}

export function sanitizeEternalLightProgress(
  raw?: Partial<EternalLightProgressState> | null
): EternalLightProgressState {
  const base = createDefaultEternalLightProgress();
  if (!raw || typeof raw !== 'object') return base;

  const clearedByCrown: Record<EternalLightCrown, number[]> = {
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
  };
  let derivedDefeatedCrown: 0 | EternalLightCrown = 0;
  if (raw.clearedByCrown && typeof raw.clearedByCrown === 'object') {
    for (const c of [1, 2, 3, 4, 5] as EternalLightCrown[]) {
      const list = (raw.clearedByCrown as Record<number, unknown>)[c];
      if (Array.isArray(list)) {
        const clean = Array.from(
          new Set(
            list
              .map((v) => Math.floor(Number(v)))
              .filter((v) => Number.isFinite(v) && v >= 1 && v <= ETERNAL_LIGHT_MAX_STAGE)
          )
        ).sort((a, b) => a - b);
        clearedByCrown[c] = clean;
        if (clean.includes(10) && c > derivedDefeatedCrown) {
          derivedDefeatedCrown = c;
        }
      }
    }
  }

  const rawDefeated =
    typeof raw.highestDefeatedCrown === 'number' && Number.isFinite(raw.highestDefeatedCrown)
      ? (Math.max(0, Math.min(5, Math.floor(raw.highestDefeatedCrown))) as 0 | EternalLightCrown)
      : 0;
  const highestDefeatedCrown = Math.max(
    derivedDefeatedCrown,
    rawDefeated
  ) as 0 | EternalLightCrown;

  const highestUnlockedCrown = clampEternalLightCrown(
    Math.max(
      typeof raw.highestUnlockedCrown === 'number' ? raw.highestUnlockedCrown : 1,
      Math.min(5, highestDefeatedCrown + 1)
    )
  );
  const selectedCrown = clampEternalLightCrown(
    Math.min(
      highestUnlockedCrown,
      typeof raw.selectedCrown === 'number' ? raw.selectedCrown : 1
    )
  );

  const solarSeals = Math.max(0, Math.floor(Number(raw.solarSeals) || 0));
  const totalSolarSealsEarned = Math.max(
    solarSeals,
    Math.floor(Number(raw.totalSolarSealsEarned) || 0)
  );
  const solariusClears = Math.max(0, Math.floor(Number(raw.solariusClears) || 0));
  const derivedApexMin = ([1, 2, 3, 4, 5] as EternalLightCrown[]).filter((c) =>
    clearedByCrown[c].includes(10)
  ).length;
  const solariusApexClears = Math.max(
    derivedApexMin,
    Math.floor(Number(raw.solariusApexClears) || 0)
  );
  const firstClearRelicsClaimed = Array.isArray(raw.firstClearRelicsClaimed)
    ? Array.from(
        new Set(raw.firstClearRelicsClaimed.filter((x): x is string => typeof x === 'string'))
      )
    : [];

  return {
    devUnlocked: Boolean(raw.devUnlocked),
    highestUnlockedCrown,
    highestDefeatedCrown,
    selectedCrown,
    clearedByCrown,
    solarSeals,
    totalSolarSealsEarned,
    solariusClears,
    solariusApexClears,
    firstClearRelicsClaimed,
  };
}

export function isEternalLightUnlocked(
  mawBonuses?: CompiledMawBonuses | null,
  lightProgress?: EternalLightProgressState | null
): boolean {
  return Boolean(lightProgress?.devUnlocked || mawBonuses?.eternalLightGateReady);
}

/**
 * Returns the highest unlocked Spire stage (1..10) for the given Crown.
 * Stage 1 is always open on any unlocked Crown; clearing L-(N-1) on that Crown unlocks L-N.
 */
export function getHighestUnlockedLightStage(
  lightProgress: EternalLightProgressState,
  crown: EternalLightCrown
): number {
  if (crown > lightProgress.highestUnlockedCrown) return 0;
  const cleared = lightProgress.clearedByCrown[crown] ?? [];
  if (cleared.length === 0) return 1;
  const maxCleared = Math.max(...cleared);
  return Math.min(ETERNAL_LIGHT_MAX_STAGE, maxCleared + 1);
}

export function isEternalLightStageUnlocked(
  lightProgress: EternalLightProgressState,
  crown: EternalLightCrown,
  stageNum: number
): boolean {
  if (crown > lightProgress.highestUnlockedCrown) return false;
  if (stageNum <= 1) return true;
  const cleared = lightProgress.clearedByCrown[crown] ?? [];
  return cleared.includes(stageNum - 1);
}

/**
 * Parses an Eternal Light stage ID such as `light-5-c3` or legacy `light-5` (defaults to Crown 1).
 */
export function parseEternalLightStageId(
  stageId: string
): { stageNum: number; crown: EternalLightCrown } | null {
  const m = /^light-(\d+)(?:-c([1-5]))?$/.exec(stageId);
  if (!m) return null;
  const stageNum = Math.max(1, Math.min(ETERNAL_LIGHT_MAX_STAGE, parseInt(m[1], 10)));
  const crown = clampEternalLightCrown(m[2] ? parseInt(m[2], 10) : 1);
  return { stageNum, crown };
}

export function formatEternalLightStageId(
  stageNum: number,
  crown: EternalLightCrown
): string {
  const s = Math.max(1, Math.min(ETERNAL_LIGHT_MAX_STAGE, Math.floor(stageNum)));
  const c = clampEternalLightCrown(crown);
  return `light-${s}-c${c}`;
}
