/**
 * What each game mode drops on a kill.
 */
import {
  getBountyCombatOrbDropChance,
  getConvoyPodToolChance,
  getEndlessDarkCombatOrbDropChance,
  rollBountyDropItemLevel,
} from '../bounties';
import { pickDropCategoryForBias } from '../campaign';
import { rollRandomCraftOrb } from '../craftOrbs';
import { ENEMY_ARCHETYPES } from '../enemyRegistry';
import {
  ActiveBountyRuntime,
  EnemyUnit,
  EngineWorldState,
  countLiveEnemies,
  spawnBlastRing,
  spawnFloatingText,
} from '../engineState';
import {
  ETERNAL_LIGHT_NON_APEX_ILVL_CAP,
  getEternalLightCatalystDropChance,
  getEternalLightCrownMeta,
  getEternalLightMobSealDrop,
  rollMawCatalystDrop,
} from '../eternalLight';
import { isV2Contract, rollBountyCombatTool } from '../factionToolPools';
import { compileActiveMawCatalysts, getMawMobSignetDropChance } from '../mawUpgrades';
import { getStageDropDiminishingMult, rollStageDropItemLevel } from '../progression';
import { emitHudSnapshot } from './hudSnapshot';
import {
  spawnAbyssalShardDrop,
  spawnCraftOrbDrop,
  spawnMawCatalystDrop,
  spawnPhysicalLoot,
  spawnScriptedDefenseCubes,
  spawnScriptedTutorialModule,
  spawnSolarSealDrop,
  spawnSolarSignetDrop,
} from './lootSystem';
import type { EngineRuntime } from './runtime';

/** Convoy Intercept Cargo Pod cracked: bonus Escrow gear + high Orb chance. */
export function dropConvoyPodSpoils(
  w: EngineWorldState,
  bounty: ActiveBountyRuntime,
  e: EnemyUnit
): void {
  bounty.convoyPodsBroken = (bounty.convoyPodsBroken ?? 0) + 1;
  const dropLevel = rollBountyDropItemLevel(bounty.scaling, 'elite', false);
  const dropKind = pickDropCategoryForBias(
    w.activeStage?.dropBias ?? 'boss',
    w.dropsSinceWeapon,
    w.stageWeaponsSpawned
  );
  spawnPhysicalLoot(w, e.x, e.y, dropKind, dropLevel, 'elite', 'ace', 0.25);
  if (Math.random() < getConvoyPodToolChance(isV2Contract(bounty.contract))) {
    spawnCraftOrbDrop(w, e.x + 22, e.y - 10, rollBountyCombatTool(bounty.contract));
  }
  spawnBlastRing(w, e.x, e.y, 72, '#F59E0B', true);
  spawnFloatingText(
    w,
    e.x,
    e.y - 24,
    `CARGO POD CRACKED (${bounty.convoyPodsBroken}/${bounty.convoyPodsTotal ?? 3})!`,
    '#FDE047',
    1.16
  );
}

/** Mercenary Bounty Rival intercepted: refund stolen drops + double spoils. */
export function dropRivalSpoils(
  rt: EngineRuntime,
  bounty: ActiveBountyRuntime,
  e: EnemyUnit
): void {
  const w = rt.world;
  const stolen = bounty.rivalStolenCount ?? 0;
  const bonusCrates = Math.max(1, 1 + stolen);
  const dropLevel = rollBountyDropItemLevel(bounty.scaling, 'boss', false);
  for (let bi = 0; bi < bonusCrates; bi += 1) {
    const dropKind = pickDropCategoryForBias(
      w.activeStage?.dropBias ?? 'boss',
      w.dropsSinceWeapon,
      w.stageWeaponsSpawned
    );
    spawnPhysicalLoot(
      w,
      e.x + (bi - bonusCrates * 0.5) * 28,
      e.y,
      dropKind,
      dropLevel,
      'elite',
      'ace',
      0.3
    );
  }
  spawnCraftOrbDrop(w, e.x + 18, e.y - 16, rollBountyCombatTool(bounty.contract));
  spawnBlastRing(w, e.x, e.y, 92, '#FDE047', true);
  spawnFloatingText(
    w,
    e.x,
    e.y - 28,
    'RIVAL DOWN · DOUBLE SPOILS!',
    '#FDE047',
    1.24
  );
  rt.callbacks.onBountyRivalEvent?.({
    event: 'defeated',
    stolenCount: stolen,
  });
}

/**
 * Physical Craft Orb drops: primary rate inside Bounties (escrowed); outside Bounties, strictly an
 * ultra-rare jackpot on true Void Act Bosses (never stage-end Minibosses or Elites).
 */
export function rollCraftOrbDrop(w: EngineWorldState, e: EnemyUnit): void {
  const handler = ENEMY_ARCHETYPES[e.kind];
  if (!w.isFinalMawRun && (handler.isBoss || e.isElite || e.isMiniboss)) {
    const orbSource = handler.isBoss || e.isMiniboss ? 'boss' : 'elite';
    const isTrueEndlessBoss = Boolean(
      w.activeStage?.isEndlessDark && handler.isBoss && !e.isMiniboss
    );
    const orbChance = w.activeBounty
      ? getBountyCombatOrbDropChance(
          orbSource,
          w.activeBounty.contract.variant,
          w.mawBonuses ?? undefined,
          isV2Contract(w.activeBounty.contract)
        )
      : isTrueEndlessBoss
        ? getEndlessDarkCombatOrbDropChance('boss')
        : 0;
    if (orbChance > 0 && Math.random() < orbChance) {
      // Bounty drops roll the issuing faction's pool (§4.3); legacy contracts and
      // non-Bounty jackpots keep the global pool.
      spawnCraftOrbDrop(
        w,
        e.x + 18,
        e.y - 12,
        w.activeBounty ? rollBountyCombatTool(w.activeBounty.contract) : rollRandomCraftOrb()
      );
    }
  }
}

/**
 * Eternal Light Spire: no regular weapon/module/cube drops. Non-boss stages drop Solar Seals,
 * Catalysts (elites and minibosses) and miniboss Keystone Relics.
 */
export function dropEternalLightRewards(w: EngineWorldState, e: EnemyUnit): void {
  const handler = ENEMY_ARCHETYPES[e.kind];
  const sealTier = handler.isBoss
    ? 'boss'
    : e.isMiniboss
      ? 'miniboss'
      : e.isElite
        ? 'elite'
        : 'regular';
  const sealAmt = getEternalLightMobSealDrop(w.lightCrown, sealTier);
  if (sealAmt > 0) {
    spawnSolarSealDrop(w, e.x + 12, e.y + 8, sealAmt);
  }
  if (e.isMiniboss && !handler.isBoss) {
    const crownMeta = getEternalLightCrownMeta(w.lightCrown);
    const catChance = getEternalLightCatalystDropChance(
      w.lightCrown,
      w.lightStageIndex,
      'miniboss'
    );
    if (Math.random() < catChance) {
      spawnMawCatalystDrop(w, e.x - 28, e.y + 10, rollMawCatalystDrop(w.lightCrown));
    }
    if (Math.random() < crownMeta.minibossRelicChance) {
      spawnPhysicalLoot(
        w,
        e.x,
        e.y - 18,
        'relic',
        ETERNAL_LIGHT_NON_APEX_ILVL_CAP,
        'boss',
        'mythic',
        0.25
      );
      w.lightRelicsDroppedRun += 1;
    }
    w.bossLootWindowSec = 3.5;
    return;
  }
  if (e.isElite && !handler.isBoss) {
    const eliteCatChance = getEternalLightCatalystDropChance(
      w.lightCrown,
      w.lightStageIndex,
      'elite'
    );
    if (Math.random() < eliteCatChance) {
      spawnMawCatalystDrop(w, e.x - 16, e.y - 8, rollMawCatalystDrop(w.lightCrown));
    }
  }
}

/** Final Maw non-boss kills: Abyssal Shards and very rare Solar Signets, no regular gear. */
export function dropMawRewards(w: EngineWorldState, e: EnemyUnit): void {
  const remainingInWave = countLiveEnemies(w) + w.waveSpawnQueue.length;
  if (w.mawWaveShardsRemaining > 0) {
    if (remainingInWave === 0) {
      const finalShare = w.mawWaveShardsRemaining;
      w.mawWaveShardsRemaining = 0;
      spawnAbyssalShardDrop(w, e.x, e.y, finalShare);
    } else if (e.isElite || Math.random() < 0.65) {
      const weight = e.isElite ? 1.8 : 1.0;
      const share = Math.max(
        1,
        Math.min(
          w.mawWaveShardsRemaining,
          Math.round((w.mawWaveShardsRemaining / (remainingInWave + 1)) * weight)
        )
      );
      w.mawWaveShardsRemaining = Math.max(0, w.mawWaveShardsRemaining - share);
      spawnAbyssalShardDrop(w, e.x, e.y, share);
    }
  }
  // Very rare Solar Signet Boss Key roll on Maw mobs (boosted by depth, Signet Resonance & Catalysts)
  const compiledCat = compileActiveMawCatalysts(
    w.mawActiveCatalysts,
    w.mawBonuses?.catalystPotencyMult ?? 1
  );
  const mobSignetChance = getMawMobSignetDropChance(
    w.mawDepth,
    e.isElite,
    w.mawBonuses?.signetMobMult ?? 1,
    compiledCat.signetMobMult
  );
  if (Math.random() < mobSignetChance) {
    spawnSolarSignetDrop(w, e.x - 14, e.y - 10, 1);
  }
  // Awakened Siren Beacon bonus Craft Orb roll on final enemy clear of the wave!
  if (w.mawSirenTriggered && remainingInWave === 0 && Math.random() < 0.65) {
    spawnCraftOrbDrop(w, e.x + 22, e.y - 12, rollRandomCraftOrb());
    spawnFloatingText(w, e.x, e.y - 28, 'SIREN CACHE · CRAFT ORB!', '#2DD4BF', 1.16);
  }
}

/** Guaranteed Act 1 tutorial drops (persist even if hints are skipped). Returns true when spawned. */
export function spawnScriptedTutorialDrops(rt: EngineRuntime, e: EnemyUnit): boolean {
  const w = rt.world;
  // Guaranteed scripted Wave 1 drop on Stage 1-1 (persists even if player skips tutorial hints)
  if (
    !w.activeBounty &&
    w.activeStage?.id === 'act1-1' &&
    w.wave === 1 &&
    !w.scriptedTutorialDropSpawned &&
    (w.kills >= 2 || (countLiveEnemies(w) === 0 && w.waveSpawnQueue.length === 0))
  ) {
    w.scriptedTutorialDropSpawned = true;
    spawnScriptedTutorialModule(w, e.x, e.y);
    w.hudEmitAccum = 0;
    emitHudSnapshot(rt);
    return true;
  }

  // Guaranteed scripted Wave 1 Power Cube synergy pair on Stage 1-2 for the Defense Bay tutorial
  if (
    !w.activeBounty &&
    w.activeStage?.id === 'act1-2' &&
    w.wave === 1 &&
    !w.scriptedDefenseDropSpawned &&
    (w.kills >= 2 || (countLiveEnemies(w) === 0 && w.waveSpawnQueue.length === 0))
  ) {
    w.scriptedDefenseDropSpawned = true;
    spawnScriptedDefenseCubes(w, e.x, e.y);
    w.hudEmitAccum = 0;
    emitHudSnapshot(rt);
    return true;
  }
  return false;
}

export function rollStageDrops(w: EngineWorldState, e: EnemyUnit): void {
  const stageDiminish = getStageDropDiminishingMult(
    w.stageRegularDropsSpawned,
    Boolean(w.activeStage?.isEndlessDark || w.activeBounty)
  );
  const effectiveDropChance = e.dropChance * stageDiminish;

  if (e.isElite) {
    w.hitstopTimer = 0.038;
    w.shakeMagnitude = 6.5;
    if (Math.random() < effectiveDropChance) {
      spawnStageDrop(w, e, 'elite');
    }
    return;
  }

  // Deep Endless Dark Swarm Pack completion: roll 1 unified drop when the final member falls
  if (e.swarmPackId !== undefined) {
    const rem = (w.swarmPackRemaining[e.swarmPackId] ?? 1) - 1;
    if (rem > 0) {
      w.swarmPackRemaining[e.swarmPackId] = rem;
      return;
    }
    delete w.swarmPackRemaining[e.swarmPackId];
    const packDropChance = Math.min(0.65, 0.36 * stageDiminish);
    if (Math.random() < packDropChance) {
      spawnStageDrop(w, e, 'regular');
    }
    spawnFloatingText(w, e.x, e.y - 18, 'SWARM CLEARED!', '#C4B5FD', 1.04);
    return;
  }

  if (Math.random() < effectiveDropChance) {
    spawnStageDrop(w, e, 'regular');
  }
}

/** Counts and spawns one regular stage drop at the enemy, using Bounty or stage item levels. */
function spawnStageDrop(w: EngineWorldState, e: EnemyUnit, source: 'elite' | 'regular'): void {
  const luckBoost = w.activeWaveModifier?.rarityLuckBoost ?? 0;
  const bias = w.activeStage?.dropBias ?? 'boss';
  w.waveRegularDropsSpawned += 1;
  w.stageRegularDropsSpawned += 1;
  const dropKind = pickDropCategoryForBias(bias, w.dropsSinceWeapon, w.stageWeaponsSpawned);
  const dropLevel = w.activeBounty
    ? rollBountyDropItemLevel(w.activeBounty.scaling, source, false)
    : w.activeStage
      ? rollStageDropItemLevel(
          w.activeStage.actNumber,
          w.activeStage.stageIndex,
          e.level,
          dropKind,
          source,
          false,
          Boolean(w.activeStage.isEndlessDark)
        )
      : e.level;
  spawnPhysicalLoot(w, e.x, e.y, dropKind, dropLevel, source, undefined, luckBoost);
}
