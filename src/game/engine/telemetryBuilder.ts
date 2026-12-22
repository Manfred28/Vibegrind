import { getStageConfig } from '../campaign';
import type { EngineWorldState } from '../engineState';
import { getEternalLightCrownMeta, isApexSolariusStage } from '../eternalLight';
import { getMawUpgradesUnlockedByCrown } from '../mawUpgrades';
import {
  computeStageAnomalyFlags,
  type PlaytestStageRecord,
} from '../playtestTypes';
import type { RunStats } from '../types';
import {
  BALANCE_VERSION,
  BUILD_ID,
  detectBuildChannel,
  GAME_VERSION,
} from '../version';

export interface StageTelemetryLoadoutMeta {
  loadoutSummary: string;
  weaponIlvl: number;
  avgLoadoutIlvl: number;
  buildTier?: string;
  buildDps?: number;
  buildSwarmDps?: number;
  deviceClass?: PlaytestStageRecord['deviceClass'];
}

export function buildRunStats(
  world: EngineWorldState,
  stageCleared = false
): RunStats {
  const st = world.activeStage;
  const drops = world.stageDropsSpawned.map((d) => ({
    kind: d.kind,
    label: d.label,
    rarity: d.rarity,
    itemLevel: d.itemLevel,
    collected: d.collected,
  }));

  const deepestDepthCleared = world.isFinalMawRun
    ? stageCleared
      ? world.mawDepth
      : Math.max(0, world.mawDepth - 1)
    : 0;
  const depthsCleared = world.isFinalMawRun
    ? Math.max(0, deepestDepthCleared - world.mawStartDepth + (deepestDepthCleared >= world.mawStartDepth ? 1 : 0))
    : 0;

  return {
    waveReached: world.wave,
    kills: world.kills,
    score: world.score,
    lootCollected: world.lootCollectedCount,
    peakBullets: world.peakBullets,
    overchargeEvents: world.overchargeEvents,
    bossesDefeated: world.bossesDefeated,
    stageId: st?.id,
    stageName: st ? `${st.code} ${st.name}` : undefined,
    actNumber: st?.actNumber,
    stageIndex: st?.stageIndex,
    stageCleared,
    durationSec: Number(world.stageElapsedSec.toFixed(1)),
    combatSec: Number(world.stageCombatElapsedSec.toFixed(1)),
    damageDealt: Math.round(world.stageDamageDealt),
    effectiveDps:
      world.stageCombatElapsedSec > 0.5
        ? Math.round(world.stageDamageDealt / world.stageCombatElapsedSec)
        : undefined,
    damageByProjectile: { ...world.stageDamageByProjectile },
    damageByDepth: [...world.stageDamageByDepth] as [
      number,
      number,
      number,
      number,
    ],
    damageTakenRaw: Math.round(world.stageDamageTakenRaw),
    damageTakenHull: Math.round(world.stageDamageTakenHull),
    damageTakenShield: Math.round(world.stageDamageTakenShield),
    damageTakenBySource: { ...world.stageDamageTakenBySource },
    killedBySource: world.stageLastDamageSource ?? undefined,
    hitsTaken: world.stageHitsTaken,
    evades: world.stageEvades,
    hullRemainingRatio:
      world.player.maxHp > 0
        ? Math.max(0, Math.min(1, world.player.hp / world.player.maxHp))
        : 0,
    drops,
    mawOutcome:
      world.isFinalMawRun && !world.isSandboxRun
        ? {
            startDepth: world.mawStartDepth,
            deepestDepthReached: world.mawDepth,
            deepestDepthCleared,
            depthsCleared,
            tauntTier: world.mawTauntTier,
            shardsEarned: world.mawShardsRunTotal,
            signetsEarned: world.mawSignetsRunTotal,
            starterSignetGranted: world.mawStarterSignetGranted,
            bossesDefeated: world.mawBossesSlainRun,
            extracted: stageCleared,
            newBestDepth: deepestDepthCleared > world.mawPriorBestDepth,
            voidInversionBreachedThisRun: world.mawFirstM10ClearTriggered,
            bossChaseDrops: drops.filter((d) => d.kind === 'weapon' && d.collected),
            bossOrbsEarned: [],
            activeBargains:
              world.mawActiveBargains.length > 0 ? [...world.mawActiveBargains] : undefined,
            activeCatalysts:
              world.mawActiveCatalysts.length > 0 ? [...world.mawActiveCatalysts] : undefined,
          }
        : undefined,
    lightOutcome:
      world.isEternalLightRun && !world.isSandboxRun
        ? {
            stageNum: world.lightStageIndex,
            crown: world.lightCrown,
            crownRoman: getEternalLightCrownMeta(world.lightCrown).roman,
            areaLevel: st?.areaLevel ?? 90 + world.lightStageIndex,
            cleared: stageCleared,
            sealsEarned: world.lightSealsRunTotal,
            firstClearBonusSeals: world.lightFirstClearBonusSeals,
            catalystsEarned: [...world.lightCatalystsRunEarned],
            nextCrownUnlocked:
              stageCleared &&
              world.lightStageIndex === 10 &&
              world.lightCrown >= world.lightPriorHighestCrown &&
              world.lightCrown < 5
                ? ((world.lightCrown + 1) as 1 | 2 | 3 | 4 | 5)
                : undefined,
            relicDrops: drops.filter((d) => d.kind === 'relic' && d.collected),
            isSolarius: world.lightStageIndex === 5 || world.lightStageIndex === 10,
            isApexSolarius: isApexSolariusStage(world.lightStageIndex),
            newlyUnlockedMawIds:
              stageCleared &&
              isApexSolariusStage(world.lightStageIndex) &&
              world.lightCrown > world.lightPriorDefeatedCrown
                ? getMawUpgradesUnlockedByCrown(world.lightCrown)
                : undefined,
          }
        : undefined,
  };
}

export function buildStageTelemetryRecord(
  world: EngineWorldState,
  outcome: PlaytestStageRecord['outcome'],
  loadout: StageTelemetryLoadoutMeta
): PlaytestStageRecord {
  const st = world.activeStage ?? getStageConfig(1, 1);
  const dropsByKind = { weapon: 0, module: 0, cube: 0, relic: 0 };
  let maxWeaponDropIlvl = 0;
  let maxModuleCubeDropIlvl = 0;
  let dropsCollectedTotal = 0;

  for (const d of world.stageDropsSpawned) {
    dropsByKind[d.kind] += 1;
    if (d.collected) dropsCollectedTotal += 1;
    if (d.kind === 'weapon') {
      maxWeaponDropIlvl = Math.max(maxWeaponDropIlvl, d.itemLevel);
    } else if (d.kind === 'module' || d.kind === 'cube') {
      maxModuleCubeDropIlvl = Math.max(maxModuleCubeDropIlvl, d.itemLevel);
    }
  }

  const endHullPct =
    world.player.maxHp > 0
      ? Math.max(0, Math.round((world.player.hp / world.player.maxHp) * 100))
      : 0;
  const combatSec = Number(world.stageCombatElapsedSec.toFixed(1));
  const effectiveDps =
    world.stageCombatElapsedSec > 0.5
      ? Math.round(world.stageDamageDealt / world.stageCombatElapsedSec)
      : 0;
  const dpsVsModelRatio =
    loadout.buildDps && loadout.buildDps > 0 && combatSec >= 2
      ? Number((effectiveDps / loadout.buildDps).toFixed(2))
      : undefined;
  const bossCombatSec = Number(world.stageBossCombatElapsedSec.toFixed(1));
  const bossDamageDealt = Math.round(world.stageBossDamageDealt);
  const bossEffectiveDps =
    world.stageBossCombatElapsedSec > 0.5
      ? Math.round(world.stageBossDamageDealt / world.stageBossCombatElapsedSec)
      : undefined;
  const bossDpsVsModelRatio =
    bossEffectiveDps !== undefined &&
    loadout.buildDps &&
    loadout.buildDps > 0 &&
    bossCombatSec >= 2
      ? Number((bossEffectiveDps / loadout.buildDps).toFixed(2))
      : undefined;
  const effectiveAreaLevel = world.activeBounty
    ? world.activeBounty.scaling.enemyLevel
    : st.areaLevel;

  const baseRec: Omit<PlaytestStageRecord, 'flags'> = {
    timestampIso: new Date().toISOString(),
    source: 'human',
    gameVersion: GAME_VERSION,
    balanceVersion: BALANCE_VERSION,
    buildId: BUILD_ID,
    channel: detectBuildChannel(),
    deviceClass: loadout.deviceClass,
    stageId: st.id,
    stageCode: st.code,
    stageName: st.name,
    actNumber: st.actNumber,
    areaLevel: effectiveAreaLevel,
    outcome,
    durationSec: Number(world.stageElapsedSec.toFixed(1)),
    combatSec,
    waveReached: world.wave,
    totalWaves: world.totalStageWaves,
    kills: world.kills,
    damageDealt: Math.round(world.stageDamageDealt),
    effectiveDps,
    dpsVsModelRatio,
    bossCombatSec: bossCombatSec > 0 ? bossCombatSec : undefined,
    bossDamageDealt: bossDamageDealt > 0 ? bossDamageDealt : undefined,
    bossEffectiveDps,
    bossDpsVsModelRatio,
    armorBreaks: world.stageArmorBreaks > 0 ? world.stageArmorBreaks : undefined,
    damageByProjectile: { ...world.stageDamageByProjectile },
    shotsByProjectile: { ...world.stageShotsByProjectile },
    hitsByProjectile: { ...world.stageHitsByProjectile },
    damageByDepth: [...world.stageDamageByDepth] as [
      number,
      number,
      number,
      number,
    ],
    damageByCategory: { ...world.stageDamageByCategory },
    damageTakenRaw: Math.round(world.stageDamageTakenRaw),
    damageTakenHull: Math.round(world.stageDamageTakenHull),
    damageTakenShield: Math.round(world.stageDamageTakenShield),
    damageTakenBySource: { ...world.stageDamageTakenBySource },
    hitsTaken: world.stageHitsTaken,
    evades: world.stageEvades,
    minHullPct: Math.min(world.stageMinHullPct, endHullPct),
    endHullPct,
    waveEvents: [...world.stageWaveEvents],
    dropsSpawnedTotal: world.stageDropsSpawned.length,
    dropsCollectedTotal,
    dropsByKind,
    drops: world.stageDropsSpawned.map((d) => ({ ...d })),
    maxWeaponDropIlvl,
    maxModuleCubeDropIlvl,
    weaponIlvlViolation:
      !world.activeBounty &&
      (world.stageWeaponIlvlViolation ||
        maxWeaponDropIlvl >
          (st.isEndlessDark ? Math.min(90, st.areaLevel + 2) : st.areaLevel)),
    loadoutSummary: loadout.loadoutSummary,
    weaponIlvl: loadout.weaponIlvl,
    avgLoadoutIlvl: Number(loadout.avgLoadoutIlvl.toFixed(2)),
    buildTier: loadout.buildTier,
    buildDps: loadout.buildDps,
    buildSwarmDps: loadout.buildSwarmDps,
  };

  const flags = computeStageAnomalyFlags(baseRec, Boolean(world.activeBounty));
  if (world.activeBounty) {
    if (!flags.includes('BOUNTY')) flags.push('BOUNTY');
    if (
      world.activeBounty.contract.variant === 'double_boss' &&
      !flags.includes('BOUNTY_DOUBLE_BOSS')
    ) {
      flags.push('BOUNTY_DOUBLE_BOSS');
    }
  }

  return {
    ...baseRec,
    flags: flags.slice(0, 10),
  };
}
