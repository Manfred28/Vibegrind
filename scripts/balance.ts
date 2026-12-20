import fs from 'fs';
import path from 'path';
import {
  BENCHMARK_HP,
  ComboMetrics,
  evaluateArmoredTargetTtk,
  evaluateBuildForAct,
  evaluateCastPlan,
} from '../src/game/balanceAnalyzer';
import {
  ALL_BOUNTY_MUTATOR_IDS,
  BOUNTY_ESCALATED_MAX_ENEMY_LEVEL,
  BOUNTY_ESCALATED_MAX_ILVL_CAP,
  BOUNTY_MAX_ENEMY_LEVEL,
  BOUNTY_MAX_ILVL_CAP,
  BOUNTY_MUTATORS,
  computeBountyScaling,
  computeBountyScalingForFrontier,
  getBountyClearOrbChance,
  getBountyCombatOrbDropChance,
  sanitizeBountyContracts,
} from '../src/game/bounties';
import {
  generateBazaarSession,
  getBaronKillPurse,
  getBazaarItemPrice,
  getItemSalvageValue,
} from '../src/game/bazaar';
import {
  ALL_MODULE_ARCHETYPES,
  ALL_MYTHIC_MODULE_ASPECT_IDS,
  ALL_MYTHIC_WEAPON_ASPECT_IDS,
  ALL_WEAPON_ARCHETYPES,
  createModuleItem,
  createMythicModuleItem,
  createMythicWeaponItem,
  createWeaponItem,
  getLockedSlotIlvlBonus,
  getMaxRandomWeaponLocks,
  LOCKED_SLOT_ILVL_BONUS,
  MAX_WEAPON_SLOTS,
  DEFAULT_DROP_MODULE_ARCHETYPES,
  MODULE_BLUEPRINTS,
  rollModuleDrop,
  rollWeaponDrop,
  rollWeaponSlotCount,
  rollWeaponSlotsForArchetype,
  STANDARD_MAX_WEAPON_SLOTS,
  getWeaponMaxSlots,
  applyModuleBonusStat,
  rollModuleAffixValue,
} from '../src/game/catalog';
import { getMasterworkModuleValue, MASTERWORK_AFFIX_MULT } from '../src/game/masterwork';
import {
  applyAddSocketToWeapon,
  applyRerollOrbToModule,
  applyWeaponMasterworkStat,
  WEAPON_MASTERWORK_VALUES,
  validateOrbOnModule,
  validateOrbOnPowerCube,
  validateOrbOnWeapon,
} from '../src/game/craftOrbs';
import { estimateLegacyToolsPerClear, estimateV2ToolsPerClear } from '../src/game/bountyRewards';
import {
  ENDGAME_CURRENCY_BAND,
  ENDGAME_ECONOMY_ASSUMPTIONS,
  estimateLightSealBand,
  estimateMawShardBand,
} from '../src/game/bountyEndgameEconomy';
import { LIGHT_CONTRACT_SEAL_MULT, MAW_CONTRACT_SHARD_MULT } from '../src/game/bountyPillars';
import { ALL_FACTION_IDS, FACTIONS } from '../src/game/factions';
import type { BountyVariant } from '../src/game/types';
import {
  compileMawUpgrades,
  createInitialMawProgress,
  getMawBossShardJackpot,
  getMawDepthWaveShardPool,
  getMawShardDepthMultiplier,
  getMawUpgradeNextCost,
  getMawUpgradeRequiredDepthForNextRank,
  resizeDefenseGridPreservingCoords,
} from '../src/game/mawUpgrades';
import {
  buildDevBTierKitForAct,
  buildDevBTierKitForDarkDepth,
  DROP_BIAS_WEIGHTS,
  ENDLESS_DARK_MAX_STAGE,
  ENDLESS_DARK_T2_START_DEPTH,
  getActConfig,
  getEndlessDarkStageConfig,
  getNextStageConfig,
  CAMPAIGN_MODULE_ARCHETYPES,
  getAllowedModuleIdsForAct,
  getUnlockedModuleIdsForAct,
  isEndlessDarkUnlocked,
  pickDropCategoryForBias,
  PROJECTILE_DROUGHT_LIMIT,
  resolveModuleDroughtKind,
  WEAPON_DROUGHT_LIMIT,
} from '../src/game/campaign';
import { ENEMY_ARCHETYPES } from '../src/game/enemyRegistry';
import {
  createAllOwnedSchematicProgress,
  estimateEndlessScripPerClear,
  getSchematicPrice,
  SCHEMATIC_MODULE_IDS,
  SCHEMATICS,
} from '../src/game/schematics';
import {
  ENEMY_BULLET_SPEED_MULT,
  MAX_ACTIVE_MINES,
  MAX_VORTEX_ZONES,
} from '../src/game/engineState';
import { compileCastPlan, TRIGGER_DEPTH_ATTENUATION } from '../src/game/chainCompiler';
import {
  ALL_CUBE_TYPES,
  ALL_RELIC_IDS,
  awakenRelicItem,
  BOSS_RELIC_DROP_CHANCE,
  createEmptyDefenseState,
  createPowerCubeItem,
  createPrismConduitCube,
  createRelicItem,
  etchRelicImprints,
  getNextRelicAwakeningCost,
  getRelicImprintSlotCount,
  getRelicSalvageSeals,
  PRISM_CONDUIT_SYNERGY_AMP,
  RELIC_IMPRINT_LOCKED_REROLL_COST,
  RELIC_IMPRINT_REROLL_COST,
  RELIC_SLOT_COUNT,
  rollPowerCubeDrop,
} from '../src/game/defenseCatalog';
import {
  createDefaultEternalLightProgress,
  ETERNAL_LIGHT_CROWNS,
  ETERNAL_LIGHT_MAX_STAGE,
  getEternalLightAreaLevel,
  getEternalLightCrownMeta,
  getEternalLightStageSealReward,
  isEternalLightUnlocked,
} from '../src/game/eternalLight';
import { evaluateBuildClearGuidance } from '../src/game/farmingAdvisor';
import {
  compileDefenseProfile,
  computeArmorMitigation,
  computeEvadeChance,
  computeShieldAndHullHit,
  DefenseTierMetrics,
  ENEMY_ATTACK_SPECS,
  evaluateDefenseMetrics,
  getScaledEnemyAttack,
  stepEvasionEntropy,
} from '../src/game/defenseCompiler';
import {
  CALIBRATION_LAG_GRACE_ILVL,
  CALIBRATION_LAG_START_ILVL,
  computeModuleCalibrationLag,
  DropSource,
  ENEMY_ARMOR_BROKEN_DURATION,
  ENEMY_ARMOR_BROKEN_VULN,
  ENEMY_ARMOR_INTACT_DR,
  ENEMY_BASE_HP,
  ENEMY_DROP_RATES,
  getCanonicalEnemyArmor,
  getCanonicalEnemyHp,
  getEnemyArmorSpawnChance,
  getEnemyLevel,
  getItemPowerScale,
  getStageDropDiminishingMult,
  getWaveDropDensityScale,
  getWaveDropDiminishingMult,
  SOURCE_RARITY_WEIGHTS,
  RARITY_ORDER,
  rollEnemyArmor,
  rollRarityForSource,
  rollStageDropItemLevel,
} from '../src/game/progression';
import {
  getUnlockedWaveModifierIdsForAct,
  rollWaveModifier,
} from '../src/game/waveModifiers';
import { computeStageAnomalyFlags } from '../src/game/playtestTypes';
import {
  CastNode,
  CompiledDefenseProfile,
  CubeSynergyId,
  DefenseGridState,
  ModuleItem,
  PowerCubeType,
  RARITY_META,
  Rarity,
  RelicId,
  WeaponItem,
} from '../src/game/types';

interface EvaluatedBuild {
  label: string;
  archetypes: string[];
  rarity: Rarity;
  itemLevel: number;
  weapon: WeaponItem;
  metrics: ComboMetrics;
}

interface AssertionResult {
  name: string;
  passed: boolean;
  detail: string;
}

interface LootEconomySimResult {
  runs: number;
  regularKillsPerRun: number;
  eliteKillsPerRun: number;
  regularDropRate: number;
  regularAvgDropsPerRun: number;
  regularRarityPct: Record<Rarity, number>;
  regularLegendaryCount: number;
  eliteDropRate: number;
  eliteAvgDropsPerRun: number;
  eliteRarityPct: Record<Rarity, number>;
  bossAvgGearDrops: number;
  bossPrimaryAcePlusPct: number;
  bossPrimaryRarityPct: Record<Rarity, number>;
  bossBonusRarityPct: Record<Rarity, number>;
  bossRelicDropPct: number;
  totalGearDropsPerRun: number;
}

function buildOpenSlots(
  archetypes: string[],
  rarity: Rarity,
  itemLevel = 1
): Record<number, ModuleItem | null> {
  const slots: Record<number, ModuleItem | null> = {};
  archetypes.forEach((arch, idx) => {
    slots[idx] = createModuleItem(arch, rarity, false, itemLevel);
  });
  return slots;
}

function makeOpenWeapon(
  archetypeId: string,
  rarity: Rarity,
  totalSlots: number,
  itemLevel = 1
): WeaponItem {
  return createWeaponItem(archetypeId, rarity, {
    forcedSlots: totalSlots,
    forcedLockedSlots: {},
    itemLevel,
  });
}

function evaluateArchetypeCombo(
  label: string,
  weapon: WeaponItem,
  archetypes: string[],
  rarity: Rarity,
  itemLevel = weapon.itemLevel
): EvaluatedBuild {
  const openSlots = buildOpenSlots(archetypes, rarity, itemLevel);
  const plan = compileCastPlan(weapon, openSlots);
  const metrics = evaluateCastPlan(plan, weapon);
  return { label, archetypes, rarity, itemLevel, weapon, metrics };
}

function formatComboCodes(archetypes: string[]): string {
  return archetypes
    .map((id) => MODULE_BLUEPRINTS[id]?.shortCode ?? id)
    .join(' → ');
}

function simulateTightLootEconomy(runs = 10000): LootEconomySimResult {
  // Representative Campaign Stage (~24 regular mobs + 2 elites with per-stage diminishing returns + 1 Finale)
  const regularMix: Array<{ kind: 'tabby_scout' | 'calico_bomber' | 'siamese_sniper'; count: number }> = [
    { kind: 'tabby_scout', count: 11 },
    { kind: 'calico_bomber', count: 7 },
    { kind: 'siamese_sniper', count: 6 },
  ];
  const regularKillsPerRun = regularMix.reduce((s, e) => s + e.count, 0); // 24
  const eliteKillsPerRun = 2;

  const emptyCounts = (): Record<Rarity, number> => ({
    standard: 0,
    brass: 0,
    ace: 0,
    warden: 0,
    mythic: 0,
  });

  let regularDrops = 0;
  const regularRarities = emptyCounts();
  let eliteDrops = 0;
  const eliteRarities = emptyCounts();
  let bossGearDrops = 0;
  let bossPrimaryDrops = 0;
  const bossPrimaryRarities = emptyCounts();
  let bossBonusDrops = 0;
  const bossBonusRarities = emptyCounts();
  let bossRelicDrops = 0;

  for (let r = 0; r < runs; r += 1) {
    let stageNonFinaleDrops = 0;

    // Regular mobs with per-stage diminishing returns
    for (const group of regularMix) {
      const baseRate = ENEMY_DROP_RATES[group.kind];
      for (let k = 0; k < group.count; k += 1) {
        const effRate = baseRate * getStageDropDiminishingMult(stageNonFinaleDrops);
        if (Math.random() < effRate) {
          regularDrops += 1;
          stageNonFinaleDrops += 1;
          const rar = rollRarityForSource('regular');
          regularRarities[rar] += 1;
        }
      }
    }

    // Elites with per-stage diminishing returns
    for (let e = 0; e < eliteKillsPerRun; e += 1) {
      const effRate = ENEMY_DROP_RATES.elite * getStageDropDiminishingMult(stageNonFinaleDrops);
      if (Math.random() < effRate) {
        eliteDrops += 1;
        stageNonFinaleDrops += 1;
        const rar = rollRarityForSource('elite');
        eliteRarities[rar] += 1;
      }
    }

    // Finale (1/4 Act Boss with 25% bonus + 8% Relic; 3/4 Miniboss with 1 guaranteed spoil)
    const isActBossStage = r % 4 === 3;
    bossGearDrops += 1;
    bossPrimaryDrops += 1;
    const primaryRar = rollRarityForSource('boss');
    bossPrimaryRarities[primaryRar] += 1;

    if (isActBossStage && Math.random() < ENEMY_DROP_RATES.boss_bonus) {
      bossGearDrops += 1;
      bossBonusDrops += 1;
      const bonusRar = rollRarityForSource('boss_bonus');
      bossBonusRarities[bonusRar] += 1;
    }

    if (isActBossStage && Math.random() < BOSS_RELIC_DROP_CHANCE) {
      bossRelicDrops += 1;
    }
  }

  const toPct = (counts: Record<Rarity, number>, denom: number): Record<Rarity, number> => ({
    standard: denom > 0 ? Number(((counts.standard / denom) * 100).toFixed(1)) : 0,
    brass: denom > 0 ? Number(((counts.brass / denom) * 100).toFixed(1)) : 0,
    ace: denom > 0 ? Number(((counts.ace / denom) * 100).toFixed(1)) : 0,
    warden: denom > 0 ? Number(((counts.warden / denom) * 100).toFixed(1)) : 0,
    mythic: denom > 0 ? Number(((counts.mythic / denom) * 100).toFixed(1)) : 0,
  });

  const bossPrimaryPct = toPct(bossPrimaryRarities, bossPrimaryDrops);

  return {
    runs,
    regularKillsPerRun,
    eliteKillsPerRun,
    regularDropRate: regularDrops / (runs * regularKillsPerRun),
    regularAvgDropsPerRun: regularDrops / runs,
    regularRarityPct: toPct(regularRarities, regularDrops),
    regularLegendaryCount: regularRarities.mythic,
    eliteDropRate: eliteDrops / (runs * eliteKillsPerRun),
    eliteAvgDropsPerRun: eliteDrops / runs,
    eliteRarityPct: toPct(eliteRarities, eliteDrops),
    bossAvgGearDrops: bossGearDrops / runs,
    bossPrimaryAcePlusPct: Number((bossPrimaryPct.ace + bossPrimaryPct.mythic).toFixed(1)),
    bossPrimaryRarityPct: bossPrimaryPct,
    bossBonusRarityPct: toPct(bossBonusRarities, bossBonusDrops),
    bossRelicDropPct: Number(((bossRelicDrops / Math.max(1, runs / 4)) * 100).toFixed(2)),
    totalGearDropsPerRun: (regularDrops + eliteDrops + bossGearDrops) / runs,
  };
}

// ==================== 1. HARD INVARIANT ASSERTIONS ====================

function runInvariantAssertions(
  lootSim: LootEconomySimResult
): AssertionResult[] {
  const results: AssertionResult[] = [];

  // Assertion 1: -90% parent damage penalty strictly propagates to Depth 1 AND Depth 2 triggered children
  {
    const wpn = makeOpenWeapon('sopwith_rivet', 'standard', 6, 1); // 1.0x chassis
    const minus90Mod: ModuleItem = {
      id: 'test_minus90',
      archetypeId: 'test_minus90',
      kind: 'modifier',
      rarity: 'standard',
      itemLevel: 1,
      name: 'Test -90% Damper',
      shortCode: '-90%',
      summary: 'Synthetic -90% damage test modifier.',
      cooldownDelta: 0,
      damageMult: 0.1,
    };
    const openSlots: Record<number, ModuleItem | null> = {
      0: minus90Mod,
      1: createModuleItem('rivet_bolt', 'standard', false), // 16 base -> 0.10x => 2 dmg
      2: createModuleItem('on_hit_trigger', 'standard', false), // 0.90x => child mult 0.09
      3: createModuleItem('flak_canister', 'standard', false), // 22 base -> 0.09x => 2 dmg (raw 1.98)
      4: createModuleItem('on_kill_trigger', 'standard', false), // 2.20x => grandchild mult 0.198
      5: createModuleItem('sawtooth_disc', 'standard', false), // 22 base -> 0.198x => 4 dmg (raw 4.356)
    };
    const plan = compileCastPlan(wpn, openSlots);
    const d0 = plan.blocks[0];
    const d1 = d0?.triggers[0]?.payload;
    const d2 = d1?.triggers[0]?.payload;

    const onHitMult = MODULE_BLUEPRINTS.on_hit_trigger.triggerDamageMult ?? 0.98;
    const onKillMult = MODULE_BLUEPRINTS.on_kill_trigger.triggerDamageMult ?? 2.55;
    const sawBaseDmg = MODULE_BLUEPRINTS.sawtooth_disc.baseDamage ?? 16;
    const expectedD1Mult = Number((0.1 * onHitMult).toFixed(4));
    const expectedD2Mult = Number((expectedD1Mult * onKillMult * TRIGGER_DEPTH_ATTENUATION[2]).toFixed(4));
    const expectedD2Dmg = Math.max(1, Math.round(sawBaseDmg * expectedD2Mult));

    const ok =
      Boolean(d0 && d1 && d2) &&
      Math.abs(d0.chainDamageMult - 0.1) < 0.001 &&
      Math.abs(d1!.chainDamageMult - expectedD1Mult) < 0.001 &&
      Math.abs(d2!.chainDamageMult - expectedD2Mult) < 0.001 &&
      d0.damage === 2 &&
      d1!.damage === 2 &&
      d2!.damage === expectedD2Dmg;

    results.push({
      name: 'Parent -90% penalty inherits across Depth 0 → 1 → 2',
      passed: ok,
      detail: `D0=${d0?.chainDamageMult}x (${d0?.damage} dmg), D1=${d1?.chainDamageMult}x (${d1?.damage} dmg), D2=${d2?.chainDamageMult}x (${d2?.damage} dmg)`,
    });
  }

  // Assertion 2: Parent multicast penalty (Twin Barrel 0.80x) inherits into triggered child
  {
    const wpn = makeOpenWeapon('sopwith_rivet', 'standard', 4);
    const plan = compileCastPlan(
      wpn,
      buildOpenSlots(['twin_barrel', 'rivet_bolt', 'on_hit_trigger', 'flak_canister'], 'standard')
    );
    const d0 = plan.blocks[0];
    const d1 = d0?.triggers[0]?.payload;
    const twinMult = MODULE_BLUEPRINTS.twin_barrel.damageMult ?? 0.8;
    const onHitMult = MODULE_BLUEPRINTS.on_hit_trigger.triggerDamageMult ?? 0.9;
    const expectedD1Mult = twinMult * onHitMult;
    const flakBase = MODULE_BLUEPRINTS.flak_canister.baseDamage ?? 24;
    const expectedD1Dmg = Math.round(flakBase * expectedD1Mult);

    const ok =
      Boolean(d0 && d1) &&
      Math.abs(d0.chainDamageMult - twinMult) < 0.001 &&
      Math.abs(d1!.chainDamageMult - expectedD1Mult) < 0.001 &&
      d1!.damage === expectedD1Dmg;

    results.push({
      name: `Parent multicast penalty (Twin ${twinMult.toFixed(2)}×) inherits into On-Hit child`,
      passed: ok,
      detail: `D0=${d0?.chainDamageMult}x (${d0?.damage} dmg), D1=${d1?.chainDamageMult}x (${d1?.damage} dmg, expected ${expectedD1Dmg})`,
    });
  }

  // Assertion 3: Weapon chassis base damageMult applies ONCE per node (no compounding)
  {
    const wpn = makeOpenWeapon('brimstone_flak', 'standard', 5); // 1.24x chassis
    const plan = compileCastPlan(
      wpn,
      buildOpenSlots(
        ['rivet_bolt', 'fuse_timer_trigger', 'rivet_bolt', 'fuse_timer_trigger', 'rivet_bolt'],
        'standard'
      )
    );
    const d0 = plan.blocks[0];
    const d1 = d0?.triggers[0]?.payload;
    const d2 = d1?.triggers[0]?.payload;
    const chassisMult = wpn.baseStats.damageMult;
    const expectedD0 = Math.round(16 * (d0?.chainDamageMult ?? 1) * chassisMult);
    const expectedD1 = Math.round(16 * (d1?.chainDamageMult ?? 1) * chassisMult);
    const expectedD2 = Math.round(16 * (d2?.chainDamageMult ?? 1) * chassisMult);

    const ok =
      Boolean(d0 && d1 && d2) &&
      d0.damage === expectedD0 &&
      d1!.damage === expectedD1 &&
      d2!.damage === expectedD2;

    results.push({
      name: 'Weapon chassis baseStats.damageMult (1.24×) does not double-compound',
      passed: ok,
      detail: `D0=${d0?.damage} (exp ${expectedD0}), D1=${d1?.damage} (exp ${expectedD1}), D2=${d2?.damage} (exp ${expectedD2})`,
    });
  }

  // Assertion 4: Trailing modifiers/triggers do NOT wrap around or add cooldown penalty
  {
    const wpn = makeOpenWeapon('sopwith_rivet', 'standard', 4);
    const cleanPlan = compileCastPlan(
      wpn,
      buildOpenSlots(['rivet_bolt'], 'standard')
    );
    const trailingPlan = compileCastPlan(
      wpn,
      buildOpenSlots(['rivet_bolt', 'heavy_brass', 'twin_barrel', 'on_hit_trigger'], 'standard')
    );

    const ok =
      trailingPlan.blocks.length === 1 &&
      trailingPlan.blocks[0].damage === cleanPlan.blocks[0].damage &&
      trailingPlan.blocks[0].count === 1 &&
      trailingPlan.fireInterval === cleanPlan.fireInterval &&
      Boolean(trailingPlan.unusedSlots[1]) &&
      Boolean(trailingPlan.unusedSlots[2]) &&
      Boolean(trailingPlan.unusedSlots[3]);

    results.push({
      name: 'Trailing modifiers/triggers never wrap and add 0 cooldown overhead',
      passed: ok,
      detail: `Clean=${cleanPlan.blocks[0].damage} dmg @ ${cleanPlan.fireInterval}s vs Trailing=${trailingPlan.blocks[0].damage} dmg @ ${trailingPlan.fireInterval}s (unused: ${Object.keys(trailingPlan.unusedSlots).join(',')})`,
    });
  }

  // Assertion 5: 1,000-sample weapon lock fuzz test (contiguous from slot 0, never penultimate/last, +1 iLvl bonus)
  {
    let violations = 0;
    let firstViolation = '';
    for (let i = 0; i < 1000; i += 1) {
      const wave = 1 + (i % 25);
      const source: DropSource =
        i % 10 === 0 ? 'boss' : i % 4 === 0 ? 'elite' : 'regular';
      const expectedLevel = getEnemyLevel(
        wave,
        source === 'elite',
        source === 'boss'
      );
      const wpn = rollWeaponDrop(expectedLevel, source);
      const lockKeys = Object.keys(wpn.lockedSlots)
        .map(Number)
        .sort((a, b) => a - b);

      if (wpn.itemLevel !== expectedLevel) {
        violations += 1;
        if (!firstViolation) {
          firstViolation = `Weapon iLvl mismatch: got ${wpn.itemLevel}, expected ${expectedLevel}`;
        }
      }

      const maxLocks = getMaxRandomWeaponLocks(wpn.totalSlots);
      if (lockKeys.length > maxLocks) {
        violations += 1;
        if (!firstViolation) firstViolation = `Exceeds ${maxLocks} locks (${lockKeys.length}) on ${wpn.totalSlots}s weapon`;
      }
      if (wpn.totalSlots > MAX_WEAPON_SLOTS) {
        violations += 1;
        if (!firstViolation) firstViolation = `Exceeds ${MAX_WEAPON_SLOTS} max slots (${wpn.totalSlots})`;
      }

      // Must progress strictly contiguously from slot 0 and never touch penultimate or last slot
      for (let k = 0; k < lockKeys.length; k += 1) {
        const pos = lockKeys[k];
        if (pos !== k) {
          violations += 1;
          if (!firstViolation) {
            firstViolation = `Non-contiguous locks on ${wpn.name} (${wpn.totalSlots}s): [${lockKeys.join(',')}]`;
          }
        }
        if (pos >= wpn.totalSlots - 2) {
          violations += 1;
          if (!firstViolation) {
            firstViolation = `Locked penultimate/last slot ${pos} on ${wpn.totalSlots}-slot ${wpn.name}`;
          }
        }

        const mod = wpn.lockedSlots[pos];
        const expectedLockBonus = getLockedSlotIlvlBonus(expectedLevel);
        if (mod.itemLevel !== expectedLevel + expectedLockBonus) {
          violations += 1;
          if (!firstViolation) {
            firstViolation = `Locked module iLvl mismatch: got ${mod.itemLevel}, expected ${expectedLevel + expectedLockBonus}`;
          }
        }
        if (mod.kind === 'trigger') {
          let hasProjBefore = false;
          for (let j = 0; j < pos; j += 1) {
            if (wpn.lockedSlots[j]?.kind === 'projectile') {
              hasProjBefore = true;
              break;
            }
          }
          if (pos === 0 || !hasProjBefore) {
            violations += 1;
            if (!firstViolation) firstViolation = `Locked trigger at slot ${pos} without preceding locked projectile`;
          }
          if (wpn.lockedSlots[pos + 1]?.kind === 'trigger') {
            violations += 1;
            if (!firstViolation) firstViolation = `Back-to-back locked triggers at slots ${pos},${pos + 1}`;
          }
        }
      }
    }

    results.push({
      name: '1,000-sample weapon fuzzer: contiguous leading locks (0..k), never penultimate/last, +3/+4 iLvl bonus',
      passed: violations === 0,
      detail: violations === 0 ? '1,000 / 1,000 dropped weapons valid' : `${violations} violations (e.g. ${firstViolation})`,
    });
  }

  // Assertion 6: Proj1 + Multicast + Trigger + Proj2 never applies Multicast to Proj1 or spawns a Brass Primer;
  // resolves Trigger onto Proj1 and forwards Multicast cleanly onto Proj2 (matching Proj1 + Trigger + Multicast + Proj2)
  {
    const wpn = makeOpenWeapon('sopwith_rivet', 'standard', 4);
    const modBeforeTrig = compileCastPlan(
      wpn,
      buildOpenSlots(['rivet_bolt', 'twin_barrel', 'on_hit_trigger', 'flak_canister'], 'standard')
    );
    const modAfterTrig = compileCastPlan(
      wpn,
      buildOpenSlots(['rivet_bolt', 'on_hit_trigger', 'twin_barrel', 'flak_canister'], 'standard')
    );

    const a0 = modBeforeTrig.blocks[0];
    const a1 = a0?.triggers[0]?.payload;
    const b0 = modAfterTrig.blocks[0];
    const b1 = b0?.triggers[0]?.payload;
    const hasPrimer = modBeforeTrig.blocks.some((blk) => blk.projectileName === 'Brass Primer');

    const ok =
      modBeforeTrig.blocks.length === 1 &&
      !hasPrimer &&
      Boolean(a0 && a1 && b0 && b1) &&
      a0.count === 1 &&
      a0.damage === b0.damage &&
      a0.triggers.length === 1 &&
      a1!.count === 2 &&
      a1!.damage === b1!.damage &&
      a1!.chainDamageMult === b1!.chainDamageMult &&
      modBeforeTrig.slotDepths[1] === 1 &&
      modBeforeTrig.slotDepths[2] === 0 &&
      modBeforeTrig.fireInterval === modAfterTrig.fireInterval;

    results.push({
      name: 'Proj1 + Multicast + Trigger + Proj2 applies Multicast strictly forward to Proj2 (0 phantom primers)',
      passed: ok,
      detail: `Blocks=${modBeforeTrig.blocks.length}, P1=${a0?.count}x (${a0?.damage} dmg), P2=${a1?.count}x (${a1?.damage} dmg), Matches [P1+Trig+Multi+P2]=${a1?.damage === b1?.damage && a1?.count === b1?.count}`,
    });
  }

  // Assertion 7: Orphaned [Multicast, Trigger, Proj2] marks Trigger unused with zero Brass Primer and forwards Multicast to Proj2
  {
    const wpn = makeOpenWeapon('sopwith_rivet', 'standard', 3);
    const plan = compileCastPlan(
      wpn,
      buildOpenSlots(['twin_barrel', 'on_hit_trigger', 'flak_canister'], 'standard')
    );
    const b0 = plan.blocks[0];
    const hasPrimer = plan.blocks.some((blk) => blk.projectileName === 'Brass Primer');
    const ok =
      plan.blocks.length === 1 &&
      !hasPrimer &&
      Boolean(plan.unusedSlots[1]) &&
      !plan.unusedSlots[0] &&
      !plan.unusedSlots[2] &&
      b0?.projectileType === 'flak' &&
      b0?.count === 2;

    results.push({
      name: 'Orphaned [Multicast, Trigger, Proj2] flags Trigger unused with 0 Brass Primer & forwards Multicast',
      passed: ok,
      detail: `Blocks=${plan.blocks.length}, Primary=${b0?.count}x ${b0?.projectileName}, UnusedSlots=${Object.keys(plan.unusedSlots).join(',')}`,
    });
  }

  // Assertion 8: Armor & Evasion strictly never reach 100% + Tabled Relics drop rate === 0%
  {
    const maxArmGrid = makeDefenseGrid(3, 3, Array(9).fill({ type: 'armor', synergyId: null }), 'ace', 7);
    const armProf = compileDefenseProfile(maxArmGrid, [createRelicItem('ironclad_bulwark')]);
    const armMit = computeArmorMitigation(armProf.armor, 10, armProf.armorCap);
    const extremeArmMit = computeArmorMitigation(999999, 1, 0.99);

    const maxEvaGrid = makeDefenseGrid(3, 3, Array(9).fill({ type: 'evasion', synergyId: null }), 'ace', 7);
    const evaProf = compileDefenseProfile(maxEvaGrid, [createRelicItem('ghostwing_gyro')]);
    const evaChance = computeEvadeChance(evaProf.evasion, 10, evaProf.evasionCap);
    const extremeEva = computeEvadeChance(999999, 1, 0.99);

    const ok =
      armMit <= 0.9 &&
      armMit < 1.0 &&
      extremeArmMit < 1.0 &&
      evaChance <= 0.85 &&
      evaChance < 1.0 &&
      extremeEva < 1.0 &&
      BOSS_RELIC_DROP_CHANCE === 0;

    results.push({
      name: 'Defense hard caps strictly < 100% & Tabled Boss Relics drop rate = 0%',
      passed: ok,
      detail: `MaxArm=${Math.round(armMit * 100)}% (cap ${Math.round(armProf.armorCap * 100)}%), MaxEva=${Math.round(evaChance * 100)}% (cap ${Math.round(evaProf.evasionCap * 100)}%), BossRelic=${Math.round(BOSS_RELIC_DROP_CHANCE * 100)}% (tabled)`,
    });
  }

  // Assertion 9: PoE Deterministic Entropy matches target evade rate within +-0.5% with zero hit clusters at 75%+
  {
    let entropy = 23;
    let evades = 0;
    let consecutiveHits = 0;
    let maxConsecutiveHits = 0;
    const samples = 10000;
    const targetEvade = 0.75;

    for (let i = 0; i < samples; i += 1) {
      const step = stepEvasionEntropy(entropy, targetEvade);
      entropy = step.nextEntropy;
      if (!step.hit) {
        evades += 1;
        consecutiveHits = 0;
      } else {
        consecutiveHits += 1;
        if (consecutiveHits > maxConsecutiveHits) maxConsecutiveHits = consecutiveHits;
      }
    }
    const observedRate = evades / samples;
    const ok = Math.abs(observedRate - targetEvade) < 0.005 && maxConsecutiveHits === 1;

    results.push({
      name: 'PoE Evasion Entropy converges cleanly with zero unlucky hit streaks',
      passed: ok,
      detail: `Target=75.0% -> Observed=${(observedRate * 100).toFixed(2)}%, MaxConsecutiveHits=${maxConsecutiveHits}`,
    });
  }

  // Assertion 10: Activated Cube-Owned Synergy layout strictly beats unactivated layout,
  // and High-Output Plain cubes remain genuinely viable (A/S internal tier)
  {
    // Unactivated layout (same synergy cubes placed in positions that do NOT satisfy their rules)
    const unactivatedGrid = makeDefenseGrid(
      3,
      3,
      [
        { type: 'armor', synergyId: 'bulkhead_core' }, // needs interior, placed in corner!
        { type: 'evasion', synergyId: 'wingtip_slipstream' }, // needs corner, placed on edge!
        { type: 'shield', synergyId: 'capacitor_link' }, // needs adj shield, isolated!
        { type: 'evasion', synergyId: 'wingtip_slipstream' }, // needs corner, placed on edge!
        { type: 'evasion', synergyId: 'featherweight_edge' }, // needs edge, placed in center!
        { type: 'hull', synergyId: 'cross_spar_anchor' }, // needs adj ARM + SHD, has neither!
        { type: 'armor', synergyId: 'riveted_seam' }, // needs adj ARM, has none!
        { type: 'hull', synergyId: 'twin_keel_mount' }, // needs adj HUL, has none!
        { type: 'shield', synergyId: 'capacitor_link' }, // needs adj SHD, neighbors are HUL only!
      ],
      'ace',
      3
    );
    const unactProf = compileDefenseProfile(unactivatedGrid, []);
    const unactMetrics = evaluateDefenseMetrics(unactProf, 3);

    // Properly arranged Synergy Grid (all 9 cubes satisfy their personal spatial rules!)
    const activatedGrid = makeDefenseGrid(
      3,
      3,
      [
        { type: 'evasion', synergyId: 'wingtip_slipstream' }, // corner
        { type: 'armor', synergyId: 'riveted_seam' }, // adj to center armor
        { type: 'evasion', synergyId: 'wingtip_slipstream' }, // corner
        { type: 'shield', synergyId: 'tri_phase_coil' }, // row 1: SHD, ARM, HUL
        { type: 'armor', synergyId: 'bulkhead_core' }, // interior
        { type: 'hull', synergyId: 'cross_spar_anchor' }, // adj to ARM (4) & SHD (8)
        { type: 'shield', synergyId: 'capacitor_link' }, // adj to SHD (3)
        { type: 'hull', synergyId: 'reinforced_frame' }, // adj 3 cubes (4, 6, 8)
        { type: 'shield', synergyId: 'aegis_conductor' }, // adj to HUL (5, 7)
      ],
      'ace',
      3
    );

    const actProf = compileDefenseProfile(activatedGrid, []);
    const actMetrics = evaluateDefenseMetrics(actProf, 3);

    // Plain High-Output 9-cube Ace Grid (zero synergy traits, boosted raw stats!)
    const plainGrid = makeDefenseGrid(
      3,
      3,
      [
        { type: 'armor', synergyId: null },
        { type: 'evasion', synergyId: null },
        { type: 'shield', synergyId: null },
        { type: 'evasion', synergyId: null },
        { type: 'hull', synergyId: null },
        { type: 'armor', synergyId: null },
        { type: 'shield', synergyId: null },
        { type: 'armor', synergyId: null },
        { type: 'evasion', synergyId: null },
      ],
      'ace',
      3
    );
    const plainProf = compileDefenseProfile(plainGrid, []);
    const plainMetrics = evaluateDefenseMetrics(plainProf, 3);

    const ok =
      unactProf.activeSynergyCount === 0 &&
      actProf.activeSynergyCount === 9 &&
      plainProf.plainCubeCount === 9 &&
      plainMetrics.compositeEhp > unactMetrics.compositeEhp * 1.2 &&
      actMetrics.compositeEhp > plainMetrics.compositeEhp * 1.25 &&
      ['S+', 'S', 'A', 'B'].includes(plainMetrics.overallTier) &&
      ['S+', 'S', 'A'].includes(actMetrics.overallTier);

    results.push({
      name: 'Activated Cube Synergies beat High-Output Plain (+25%+, A/S tier) & Plain beats Unactivated (+20%+)',
      passed: ok,
      detail: `Unact(0/9)=${unactMetrics.compositeEhp} (${unactMetrics.overallTier}) < Plain(9H-O)=${plainMetrics.compositeEhp} (${plainMetrics.overallTier}) < Active(9/9)=${actMetrics.compositeEhp} (${actMetrics.overallTier})`,
    });
  }

  // Assertion 11: Zero-start Wave 1 pilot survives at least 6 Tabby Scout hits cleanly
  {
    const empty = createEmptyDefenseState();
    const prof = compileDefenseProfile(empty.grid, empty.equippedRelics);
    const m = evaluateDefenseMetrics(prof, 1);
    const ok = prof.maxHull === 100 && prof.maxShield === 0 && m.wave1ScoutHitsToDie >= 6.0;

    results.push({
      name: 'Zero-start Wave 1 pilot (0 Cubes, 0 Relics) survives >= 6 Tabby Scout hits',
      passed: ok,
      detail: `Hull=${prof.maxHull}, ES=${prof.maxShield}, Wave1HitsToDie=${m.wave1ScoutHitsToDie}`,
    });
  }

  // Assertion 12: Extensible 4×4 Power Cube Grid evaluates spatial Cube Synergies accurately
  {
    const grid4x4 = makeDefenseGrid(
      4,
      4,
      [
        { type: 'evasion', synergyId: 'wingtip_slipstream' }, // (0,0) corner -> ACTIVE
        { type: 'evasion', synergyId: 'drafting_pair' }, // (0,1) adj (0,0) EVA -> ACTIVE
        { type: 'shield', synergyId: 'capacitor_link' }, // (0,2) adj (0,3) SHD -> ACTIVE
        { type: 'shield', synergyId: 'capacitor_link' }, // (0,3) adj (0,2) SHD -> ACTIVE
        { type: 'armor', synergyId: 'riveted_seam' }, // (1,0) adj (1,1) ARM -> ACTIVE
        { type: 'armor', synergyId: 'bulkhead_core' }, // (1,1) interior -> ACTIVE
        { type: 'armor', synergyId: 'bulkhead_core' }, // (1,2) interior -> ACTIVE
        { type: 'hull', synergyId: 'cross_spar_anchor' }, // (1,3) adj (1,2) ARM & (0,3) SHD -> ACTIVE
        { type: 'hull', synergyId: 'twin_keel_mount' }, // (2,0) adj (3,0) HUL -> ACTIVE
        { type: 'hull', synergyId: 'reinforced_frame' }, // (2,1) interior 4 neighbors -> ACTIVE
        { type: 'shield', synergyId: 'tri_phase_coil' }, // (2,2) col 2 has SHD, ARM, SHD, HUL -> ACTIVE
        { type: 'armor', synergyId: 'composite_brace' }, // (2,3) adj HUL(1,3), SHD(2,2), EVA(3,3) -> ACTIVE
        { type: 'hull', synergyId: 'twin_keel_mount' }, // (3,0) adj (2,0) HUL -> ACTIVE
        { type: 'shield', synergyId: 'aegis_conductor' }, // (3,1) adj HUL(2,1) & HUL(3,0) -> ACTIVE
        { type: 'hull', synergyId: null }, // (3,2) Plain High-Output
        { type: 'evasion', synergyId: 'wingtip_slipstream' }, // (3,3) corner -> ACTIVE
      ],
      'brass',
      3
    );
    const prof = compileDefenseProfile(grid4x4, []);
    const ok =
      prof.gridRows === 4 &&
      prof.gridCols === 4 &&
      prof.slottedCubeCount === 16 &&
      prof.totalSynergyCubes === 15 &&
      prof.activeSynergyCount === 15 &&
      prof.plainCubeCount === 1;

    results.push({
      name: 'Extensible 4×4 Power Cube Grid evaluates spatial Cube Synergies accurately',
      passed: ok,
      detail: `4×4 cells=${prof.slottedCubeCount}, ActiveSynergies=${prof.activeSynergyCount}/${prof.totalSynergyCubes}, Plain=${prof.plainCubeCount}`,
    });
  }

  // Assertion 13: Item Level vs Rarity Strict Monotonicity across ALL 16 Modules, 6 Weapons, and 4 Power Cubes
  // Rule: iLvl (L+1) Rarity R strictly beats BOTH iLvl L Rarity R AND iLvl L Rarity (R+1)
  {
    let checks = 0;
    let violations = 0;
    let firstViolation = '';

    const modulePrimaryScore = (m: ModuleItem): number => {
      if (m.kind === 'projectile') return m.baseDamage ?? 0;
      if (m.kind === 'trigger') return m.triggerDamageMult ?? 0;
      if (m.kind === 'multicast') return m.damageMult ?? 0;
      // Modifiers: rapid_breech scales speedMult & cooldownDelta; deadeye scales crit; fork scales forkDamageMult
      if (m.archetypeId === 'rapid_breech') {
        return (m.speedMult ?? 1) - m.cooldownDelta * 4;
      }
      if (m.archetypeId === 'deadeye_lens') {
        return (m.critChanceAdd ?? 0) * 10 + (m.critMultAdd ?? 0);
      }
      if (m.archetypeId === 'splitting_fork') {
        return m.forkDamageMult ?? 0;
      }
      if (m.archetypeId === 'thermal_overpressure') {
        return (m.burningBonusMult ?? 0) * 10 + (m.aoeMult ?? 1) * 5 + (m.damageMult ?? 1);
      }
      if (m.archetypeId === 'whisker_seeker') {
        return (m.homingAdd ?? 0) * 10 + (m.homingMaxTurnDeg ?? 0) * 0.1;
      }
      if (m.archetypeId === 'delayed_afterburner') {
        return m.afterburnerDamageBonus ?? 0;
      }
      return m.damageMult ?? 1;
    };

    const isConstantPenaltyModule = (arch: string): boolean => {
      const bp = MODULE_BLUEPRINTS[arch];
      return Boolean(
        bp && bp.kind !== 'multicast' && bp.damageMult !== undefined && bp.damageMult < 1
      );
    };

    const sampleSynergyByType: Record<PowerCubeType, CubeSynergyId> = {
      armor: 'riveted_seam',
      evasion: 'wingtip_slipstream',
      shield: 'capacitor_link',
      hull: 'twin_keel_mount',
    };

    const cubePrimaryStat = (type: PowerCubeType, rarity: Rarity, level: number, plain: boolean): number => {
      const c = createPowerCubeItem(type, rarity, {
        allowAffix: false,
        synergyId: plain ? null : sampleSynergyByType[type],
        itemLevel: level,
      });
      return c.primaryValue;
    };

    const sampleLevels = [1, 4, 7, 10, 14, 21, 30, 41, 55, 70];
    for (const lvl of sampleLevels) {
      // Campaign Lv 1–40 uses 1.028/lv (+9 iLvl > +1 Rarity); Endless Dark Lv 41–90 uses gentler 1.016/lv (+15 iLvl > +1 Rarity)
      const beatRarityDelta = lvl >= 41 ? 15 : 9;
      for (let rIdx = 0; rIdx < RARITY_ORDER.length - 1; rIdx += 1) {
        const rLow = RARITY_ORDER[rIdx];
        const rHigh = RARITY_ORDER[rIdx + 1];

        // Ordnance Modules:
        // - Penalty-bearing (<1×) modules strictly preserve their multiplicative penalty across iLvl
        //   while never regressing on utility/cooldown (and piercing_nose / ricochet_rim scale armorShredMult / lifetimeMult)
        // - All other modules obey strict iLvl(L+delta, R) > iLvl(L, R+1) > Base & +1 iLvl > Base monotonicity
        for (const arch of ALL_MODULE_ARCHETYPES) {
          const baseItem = createModuleItem(arch, rLow, false, lvl);
          const plusOne = createModuleItem(arch, rLow, false, lvl + 1);
          const higherRarity = createModuleItem(arch, rHigh, false, lvl);
          const plusBeat = createModuleItem(arch, rLow, false, lvl + beatRarityDelta);
          checks += 1;
          if (isConstantPenaltyModule(arch)) {
            const penaltyIntact =
              baseItem.damageMult === plusOne.damageMult &&
              baseItem.damageMult === higherRarity.damageMult &&
              baseItem.damageMult === plusBeat.damageMult &&
              (baseItem.damageMult ?? 1) < 1;
            const utilNonRegressing =
              plusBeat.cooldownDelta <= baseItem.cooldownDelta &&
              (plusBeat.pierceAdd ?? 0) >= (baseItem.pierceAdd ?? 0) &&
              (plusBeat.bounceAdd ?? 0) >= (baseItem.bounceAdd ?? 0) &&
              (plusBeat.armorShredMult ?? 0) >= (baseItem.armorShredMult ?? 0) &&
              (plusBeat.lifetimeMult ?? 1) >= (baseItem.lifetimeMult ?? 1);
            if (!(penaltyIntact && utilNonRegressing)) {
              violations += 1;
              if (!firstViolation) {
                firstViolation = `Penalty module ${arch} L${lvl} eroded: base=${baseItem.damageMult}, +${beatRarityDelta}=${plusBeat.damageMult}`;
              }
            }
          } else {
            const sBase = modulePrimaryScore(baseItem);
            const sPlus1 = modulePrimaryScore(plusOne);
            const sRar = modulePrimaryScore(higherRarity);
            const sPlusBeat = modulePrimaryScore(plusBeat);
            if (!(sPlusBeat > sRar && sRar > sBase && sPlus1 > sBase)) {
              violations += 1;
              if (!firstViolation) {
                firstViolation = `Module ${arch} L${lvl}->L${lvl + beatRarityDelta} (${rLow}/${rHigh}): base=${sBase}, +1=${sPlus1}, +Rar=${sRar}, +${beatRarityDelta}iLvl=${sPlusBeat}`;
              }
            }
          }
        }

        // Weapon Chassis
        for (const wArch of ALL_WEAPON_ARCHETYPES) {
          const wBase = makeOpenWeapon(wArch, rLow, 4, lvl);
          const wPlus1 = makeOpenWeapon(wArch, rLow, 4, lvl + 1);
          const wRar = makeOpenWeapon(wArch, rHigh, 4, lvl);
          const wPlusBeat = makeOpenWeapon(wArch, rLow, 4, lvl + beatRarityDelta);
          checks += 1;
          if (
            !(
              wPlusBeat.baseStats.damageMult > wRar.baseStats.damageMult &&
              wRar.baseStats.damageMult > wBase.baseStats.damageMult &&
              wPlus1.baseStats.damageMult > wBase.baseStats.damageMult
            )
          ) {
            violations += 1;
            if (!firstViolation) {
              firstViolation = `Weapon ${wArch} L${lvl}->L${lvl + beatRarityDelta} (${rLow}/${rHigh}): base=${wBase.baseStats.damageMult}, +1=${wPlus1.baseStats.damageMult}, +Rar=${wRar.baseStats.damageMult}, +${beatRarityDelta}iLvl=${wPlusBeat.baseStats.damageMult}`;
            }
          }
        }

        // Power Cube types (both Plain High-Output and Synergy-bearing)
        for (const cType of ALL_CUBE_TYPES) {
          for (const plain of [true, false]) {
            const cBase = cubePrimaryStat(cType, rLow, lvl, plain);
            const cPlus1 = cubePrimaryStat(cType, rLow, lvl + 1, plain);
            const cRar = cubePrimaryStat(cType, rHigh, lvl, plain);
            const cPlusBeat = cubePrimaryStat(cType, rLow, lvl + beatRarityDelta, plain);
            checks += 1;
            if (!(cPlusBeat > cRar && cRar > cBase && cPlus1 > cBase)) {
              violations += 1;
              if (!firstViolation) {
                firstViolation = `Cube ${cType}(${plain ? 'plain' : 'syn'}) L${lvl}->L${lvl + beatRarityDelta} (${rLow}/${rHigh}): base=${cBase}, +1=${cPlus1}, +Rar=${cRar}, +${beatRarityDelta}iLvl=${cPlusBeat}`;
              }
            }
          }
        }
      }
    }

    const totalScalableArchetypes =
      ALL_MODULE_ARCHETYPES.length + ALL_WEAPON_ARCHETYPES.length + ALL_CUBE_TYPES.length;
    results.push({
      name: `Item Level vs Rarity monotonicity: +9 iLvl (Campaign Lv 1–40) & +15 iLvl (Endless Dark Lv 41–90) > +1 Rarity across all ${totalScalableArchetypes} archetypes`,
      passed: violations === 0,
      detail:
        violations === 0
          ? `${checks}/${checks} deterministic comparisons strictly monotonic (iLvl 1–84)`
          : `${violations} violations (e.g. ${firstViolation})`,
    });
  }

  // Assertion 14: Boss-Only Legendary Defensive Relics remain strictly timeless (no itemLevel)
  {
    let ok = true;
    for (const relicId of ALL_RELIC_IDS) {
      const a = createRelicItem(relicId);
      const b = createRelicItem(relicId);
      if (
        'itemLevel' in a ||
        a.rarity !== 'mythic' ||
        a.summary !== b.summary ||
        a.routeTag !== b.routeTag
      ) {
        ok = false;
        break;
      }
    }
    results.push({
      name: 'Legendary Defensive Relics remain timeless (no itemLevel, invariant effects)',
      passed: ok,
      detail: `${ALL_RELIC_IDS.length}/${ALL_RELIC_IDS.length} Relics verified level-agnostic & Legendary`,
    });
  }

  // Assertion 15: 10× Tier Level ↔ Item Level Coupling (W1-5 = Lv 1..10, W6-10 = Lv 11..20, W21-25 = Lv 41..50)
  {
    let ok = true;
    let checkedDrops = 0;
    const expectedOffsets = [1, 3, 5, 7, 10];
    for (let wave = 1; wave <= 25; wave += 1) {
      const expectedLvl =
        Math.floor((wave - 1) / 5) * 10 + expectedOffsets[(wave - 1) % 5];
      const regLvl = getEnemyLevel(wave, false, false);
      const eliteLvl = getEnemyLevel(wave, true, false);
      const bossLvl = getEnemyLevel(wave, false, true);
      if (regLvl !== expectedLvl || eliteLvl !== expectedLvl || bossLvl !== expectedLvl) {
        ok = false;
      }

      if (wave <= 15) {
        const pairs: Array<[number, DropSource]> = [
          [regLvl, 'regular'],
          [eliteLvl, 'elite'],
          [bossLvl, 'boss'],
        ];
        for (const [lvl, src] of pairs) {
          const w = rollWeaponDrop(lvl, src);
          const m = rollModuleDrop(lvl, src);
          const c = rollPowerCubeDrop(lvl, src);
          checkedDrops += 3;
          if (w.itemLevel !== lvl || m.itemLevel !== lvl || c.itemLevel !== lvl) {
            ok = false;
          }
        }
      }
    }
    results.push({
      name: '10× Act/Tier Level ↔ iLvl coupling: W1–5=Lv 1–10, W6–10=Lv 11–20, W21–25=Lv 41–50',
      passed: ok,
      detail: `Waves 1–25 verified (W1=Lv1, W5=Lv10, W6=Lv11, W10=Lv20, W25=Lv50) · ${checkedDrops}/${checkedDrops} drops matched tier iLvl`,
    });
  }

  // Assertion 16: 10,000-Stage Campaign Loot Economy (~1.8-2.4 total drops/stage, 0% tabled Relics/Legendaries)
  {
    const ok =
      lootSim.regularDropRate >= 0.014 &&
      lootSim.regularDropRate <= 0.032 &&
      lootSim.regularLegendaryCount === 0 &&
      lootSim.eliteRarityPct.mythic === 0 &&
      lootSim.bossPrimaryRarityPct.mythic === 0 &&
      lootSim.eliteDropRate >= 0.09 &&
      lootSim.eliteDropRate <= 0.17 &&
      lootSim.bossAvgGearDrops >= 1.05 &&
      lootSim.bossAvgGearDrops <= 1.4 &&
      lootSim.bossPrimaryAcePlusPct >= 70 &&
      lootSim.bossRelicDropPct === 0 &&
      lootSim.totalGearDropsPerRun >= 1.55 &&
      lootSim.totalGearDropsPerRun <= 2.45;

    results.push({
      name: '10,000-stage Campaign Loot Economy: ~1.8–2.4 drops/stage, 0% tabled Legendaries & 0% tabled Relics',
      passed: ok,
      detail: `Mob=${(lootSim.regularDropRate * 100).toFixed(2)}% (0 Leg), Elite=${(lootSim.eliteDropRate * 100).toFixed(1)}% (0 Leg), Finale=${lootSim.bossAvgGearDrops.toFixed(2)} (${lootSim.bossPrimaryAcePlusPct}% Ace, 0% Leg, ${lootSim.bossRelicDropPct}% Relic), Total/Stage=${lootSim.totalGearDropsPerRun.toFixed(2)}`,
    });
  }

  // Assertion 17: Gear-Up Curve on 10× Scale — weak iLvl 1 combo falls off hard by Act 3 (Lv 21+) & Act 5 (Lv 41+),
  // while Act-matched builds (iLvl 1 -> 17 -> 27 -> 47) scale smoothly
  {
    const starterOff = evaluateArchetypeCombo(
      'Act1 iLvl1 Basic',
      makeOpenWeapon('sopwith_rivet', 'standard', 3, 1),
      ['rivet_bolt', 'on_hit_trigger', 'arc_spark'],
      'standard',
      1
    );
    const lv1TabbyTtk = Number(
      (getCanonicalEnemyHp('tabby_scout', 1) / Math.max(1, starterOff.metrics.singleTargetDps)).toFixed(2)
    );
    const starterVsAct3TabbyTtk = Number(
      (getCanonicalEnemyHp('tabby_scout', 21) / Math.max(1, starterOff.metrics.singleTargetDps)).toFixed(1)
    );
    const starterVsAct5TabbyTtk = Number(
      (getCanonicalEnemyHp('tabby_scout', 41) / Math.max(1, starterOff.metrics.singleTargetDps)).toFixed(1)
    );

    // Unmitigated Starter Airframe (100 Hull, 0 Def) vs Act 3 (Lv 30) & Act 5 (Lv 50) boss heavies
    const nakedProf = compileDefenseProfile(createEmptyDefenseState().grid, []);
    const act3HeavyAtk = getScaledEnemyAttack('boss_heavy', 30);
    const act5HeavyAtk = getScaledEnemyAttack('boss_heavy', 50);
    const act5TabbyAtk = getScaledEnemyAttack('tabby_pellet', 41);
    const nakedAct3HeavyHits = Number((nakedProf.maxHull / Math.max(1, act3HeavyAtk.damage)).toFixed(2));
    const nakedAct5HeavyHits = Number((nakedProf.maxHull / Math.max(1, act5HeavyAtk.damage)).toFixed(2));
    const nakedAct5TabbyHits = Number((nakedProf.maxHull / Math.max(1, act5TabbyAtk.damage)).toFixed(2));

    // Act 2 Boss (Lv 20): Mid 5s Ace iLvl 17 vs Lv 20 Boss
    const act2Off = evaluateArchetypeCombo(
      'Act2 Ace 5s (iLvl 17)',
      makeOpenWeapon('brimstone_flak', 'ace', 5, 17),
      ['heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'twin_barrel', 'flak_canister'],
      'ace',
      17
    );
    const act2BossTtk = Number(
      (getCanonicalEnemyHp('boss_zeppelin', 20) / Math.max(1, act2Off.metrics.singleTargetDps)).toFixed(1)
    );

    // Act 3 (Lv 21): Geared 6s Ace iLvl 27 vs Lv 21 Tabby
    const act3Off = evaluateArchetypeCombo(
      'Act3 Ace 6s (iLvl 27)',
      makeOpenWeapon('brimstone_flak', 'ace', 6, 27),
      ['heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'heavy_brass', 'twin_barrel', 'sawtooth_disc'],
      'ace',
      27
    );
    const act3TabbyTtk = Number(
      (getCanonicalEnemyHp('tabby_scout', 21) / Math.max(1, act3Off.metrics.singleTargetDps)).toFixed(2)
    );

    // Act 5 (Lv 50): Endgame 8s Leg iLvl 47 vs Lv 50 Boss + Mitigated 9-cube iLvl 47 Defense
    const act5Off = evaluateArchetypeCombo(
      'Act5 Leg 8s (iLvl 47)',
      makeOpenWeapon('clockwork_rotary', 'mythic', 8, 47),
      [
        'heavy_brass',
        'heavy_brass',
        'whisker_seeker',
        'sawtooth_disc',
        'on_hit_trigger',
        'heavy_brass',
        'twin_barrel',
        'incendiary_flare',
      ],
      'mythic',
      47
    );
    const act5BossTtk = Number(
      (getCanonicalEnemyHp('boss_zeppelin', 50) / Math.max(1, act5Off.metrics.singleTargetDps)).toFixed(1)
    );
    const act5DefGrid = makeDefenseGrid(
      3,
      3,
      [
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
        { type: 'shield', synergyId: 'tri_phase_coil' },
        { type: 'armor', synergyId: 'bulkhead_core' },
        { type: 'hull', synergyId: 'cross_spar_anchor' },
        { type: 'shield', synergyId: 'capacitor_link' },
        { type: 'hull', synergyId: 'reinforced_frame' },
        { type: 'shield', synergyId: 'aegis_conductor' },
      ],
      'ace',
      47
    );
    const act5DefProf = compileDefenseProfile(act5DefGrid, [
      createRelicItem('tricore_regulator'),
      createRelicItem('brass_aegis_fuse'),
      createRelicItem('trench_coat_baffle'),
    ]);
    const act5DefMetrics = evaluateDefenseMetrics(act5DefProf, 47, 50);
    const act5MitigatedHeavyHits = Number(
      (act5DefMetrics.heavyEhp / Math.max(1, act5HeavyAtk.damage)).toFixed(1)
    );

    const ok =
      lv1TabbyTtk <= 1.0 &&
      starterVsAct3TabbyTtk >= 2.2 &&
      act3TabbyTtk <= 0.7 &&
      starterVsAct5TabbyTtk >= 12.0 &&
      nakedAct3HeavyHits <= 1.0 &&
      nakedAct5HeavyHits <= 0.5 &&
      nakedAct5TabbyHits <= 1.5 &&
      act2BossTtk >= 4.0 &&
      act2BossTtk <= 35.0 &&
      act5BossTtk >= 2.0 &&
      act5BossTtk <= 45.0 &&
      act5MitigatedHeavyHits >= 5.0;

    results.push({
      name: '10× Gear-Up Curve (2.32× HP / 1.58× Dmg / 1.37× iLvl per 10 Lv): iLvl 1 falls off by Act 3 while geared builds hold',
      passed: ok,
      detail: `Lv1 Tabby=${lv1TabbyTtk}s, iLvl1 vs Lv21 Tabby=${starterVsAct3TabbyTtk}s (Geared Lv27=${act3TabbyTtk}s), iLvl1 vs Lv41 Tabby=${starterVsAct5TabbyTtk}s, Naked Lv30/50 Heavy=${nakedAct3HeavyHits}/${nakedAct5HeavyHits} hits, Lv20 Boss=${act2BossTtk}s, Lv50 Boss=${act5BossTtk}s (Mitigated=${act5MitigatedHeavyHits} hits)`,
    });
  }

  // Assertion 18: All 9 Projectile Archetypes have distinct signature mechanics & zone radii stay capped
  {
    const rvt = createModuleItem('rivet_bolt', 'standard', false, 1);
    const flk = createModuleItem('flak_canister', 'standard', false, 1);
    const flr = createModuleItem('incendiary_flare', 'standard', false, 1);
    const arc = createModuleItem('arc_spark', 'standard', false, 1);
    const saw = createModuleItem('sawtooth_disc', 'standard', false, 1);
    const nap = createModuleItem('napalm_canister', 'standard', false, 1);
    const napHigh = createModuleItem('napalm_canister', 'mythic', false, 12);
    const glv = createModuleItem('gyro_glaive', 'standard', false, 1);
    const mne = createModuleItem('clockwork_mine', 'standard', false, 1);
    const vtx = createModuleItem('magneto_snare', 'standard', false, 1);
    const vtxHigh = createModuleItem('magneto_snare', 'mythic', false, 12);
    const mrt = createModuleItem('magma_mortar', 'standard', false, 1);
    const sol = createModuleItem('soul_shard_lance', 'standard', false, 1);

    const ok =
      (rvt.critChance ?? 0) > 0 &&
      (rvt.accelMult ?? 0) > 0 &&
      (flk.proximityRadius ?? 0) > 0 &&
      (flk.shrapnelCount ?? 0) >= 5 &&
      (flr.igniteDpsMult ?? 0) > 0 &&
      (flr.burningBonusMult ?? 0) > 0 &&
      (flr.explosionRadius ?? 0) === 0 &&
      (arc.chainJumps ?? 0) === 2 &&
      (arc.loneBonusMult ?? 0) > 0 &&
      (saw.basePierce ?? 0) >= 1 &&
      (saw.baseBounces ?? 0) >= 2 &&
      (saw.bounceDamageRamp ?? 0) > 0 &&
      (nap.zoneRadius ?? 0) === 92 &&
      (nap.attackSpeedMult ?? 1) <= 0.36 &&
      (nap.zoneDpsMult ?? 0) >= 2.0 &&
      (napHigh.zoneRadius ?? 0) <= 115 &&
      (glv.returnApexSec ?? 0) > 0 &&
      (glv.returnDamageBonus ?? 0) > 0 &&
      (mne.mineTriggerRadius ?? 0) > 0 &&
      (mne.mineArmDelay ?? 0) > 0 &&
      (vtx.vortexRadius ?? 0) === 58 &&
      (vtx.vortexPullSpeed ?? 0) >= 50 &&
      (vtx.vortexPullSpeed ?? 0) <= 65 &&
      (vtx.vortexBossBonusMult ?? 0) > 0 &&
      (vtxHigh.vortexRadius ?? 0) <= 112 &&
      (mrt.slagSplitCount ?? 0) >= 3 &&
      (mrt.scorchedBonusMult ?? 0) >= 0.2 &&
      (mrt.scorchedDuration ?? 0) >= 3.0 &&
      (sol.sunderBonusMult ?? 0) >= 0.18 &&
      (sol.sunderDuration ?? 0) >= 3.5 &&
      (sol.wispCount ?? 0) >= 2;

    results.push({
      name: 'All 11 Projectile Archetypes carry distinct signature mechanics & zone radius caps hold',
      passed: ok,
      detail: `RVT, FLK, FLR, ARC, SAW, NAP(${nap.zoneRadius}->${napHigh.zoneRadius}px), GLV(+${Math.round((glv.returnDamageBonus ?? 0) * 100)}%), MNE(${mne.mineTriggerRadius}px), VTX(${vtx.vortexRadius}->${vtxHigh.vortexRadius}px), MRT(${mrt.slagSplitCount} slag, +${Math.round((mrt.scorchedBonusMult ?? 0) * 100)}% Scorch), SOL(+${Math.round((sol.sunderBonusMult ?? 0) * 100)}% Sunder, ${sol.wispCount} wisps)`,
    });
  }

  // Assertion 19: Napalm Canister dampened overlap prevents multicast boss-melting while excelling vs Swarms
  {
    const wpn3 = makeOpenWeapon('sopwith_rivet', 'standard', 3, 1);
    const napTwin = evaluateArchetypeCombo(
      'Twin+Heavy+Napalm',
      wpn3,
      ['twin_barrel', 'heavy_brass', 'napalm_canister'],
      'standard',
      1
    );
    const napNova = evaluateArchetypeCombo(
      'Nova+Heavy+Napalm',
      wpn3,
      ['brass_nova', 'heavy_brass', 'napalm_canister'],
      'standard',
      1
    );
    const rvtBoss = evaluateArchetypeCombo(
      'Twin+Heavy+Rivet',
      wpn3,
      ['twin_barrel', 'heavy_brass', 'rivet_bolt'],
      'standard',
      1
    );
    const sawBoss = evaluateArchetypeCombo(
      'Twin+Heavy+Saw',
      wpn3,
      ['twin_barrel', 'heavy_brass', 'sawtooth_disc'],
      'standard',
      1
    );

    const ok =
      napTwin.metrics.swarmDps >= napTwin.metrics.singleTargetDps * 1.6 &&
      napNova.metrics.swarmDps >= napNova.metrics.singleTargetDps * 1.8 &&
      napTwin.metrics.singleTargetDps < rvtBoss.metrics.singleTargetDps &&
      napNova.metrics.singleTargetDps < sawBoss.metrics.singleTargetDps &&
      napTwin.metrics.primaryRole === 'Swarm Clear';

    results.push({
      name: 'Napalm 1.45× overlap cap keeps multicast Boss DPS below ST specialists while excelling in Swarms',
      passed: ok,
      detail: `2×HVY+NAP ST=${napTwin.metrics.singleTargetDps}/SW=${napTwin.metrics.swarmDps} (${napTwin.metrics.primaryRole}), Nova+HVY+NAP ST=${napNova.metrics.singleTargetDps}/SW=${napNova.metrics.swarmDps} vs 2×HVY+RVT ST=${rvtBoss.metrics.singleTargetDps} & 2×HVY+SAW ST=${sawBoss.metrics.singleTargetDps}`,
    });
  }

  // Assertion 20: Unified Weapon Cadence, Per-Block Projectile Speed, Heavy Napalm Pacing, and Trigger Cast-Time Drag
  {
    const baseWpn = makeOpenWeapon('sopwith_rivet', 'standard', 3, 1); // 1.00× Rate
    const fastWpn = makeOpenWeapon('valkyrie_seeker', 'standard', 3, 1); // 1.22× Rate
    const slowWpn = makeOpenWeapon('brimstone_flak', 'standard', 3, 1); // 0.86× Rate

    // 1. Heavy Napalm baseline fire rate (~1.0/s, strictly <= 1.25/s)
    const soloNap = compileCastPlan(baseWpn, buildOpenSlots(['napalm_canister'], 'standard', 1));
    const soloNapRate = 1 / soloNap.totalCycleDuration;

    // 2. Per-block distinct intervals scaled by unified weapon cadenceMult (both shot-to-shot & cycle reset)
    const multiBase = compileCastPlan(
      baseWpn,
      buildOpenSlots(['arc_spark', 'napalm_canister'], 'standard', 1)
    );
    const multiFast = compileCastPlan(
      fastWpn,
      buildOpenSlots(['arc_spark', 'napalm_canister'], 'standard', 1)
    );
    const multiSlow = compileCastPlan(
      slowWpn,
      buildOpenSlots(['arc_spark', 'napalm_canister'], 'standard', 1)
    );

    // 3. Trigger payload cast-time drag: Rivet -> On-Hit -> Napalm is strictly slower than Rivet -> On-Hit -> Arc
    const trigArc = compileCastPlan(
      baseWpn,
      buildOpenSlots(['rivet_bolt', 'on_hit_trigger', 'arc_spark'], 'standard', 1)
    );
    const trigNap = compileCastPlan(
      baseWpn,
      buildOpenSlots(['rivet_bolt', 'on_hit_trigger', 'napalm_canister'], 'standard', 1)
    );

    // 4. Rapid Fire speeds up Napalm cleanly while respecting heavy floor
    const rapidNap = compileCastPlan(
      baseWpn,
      buildOpenSlots(['rapid_breech', 'napalm_canister'], 'standard', 1)
    );

    const ok =
      soloNapRate <= 1.25 &&
      soloNap.blocks[0].castInterval >= 0.85 &&
      multiBase.blocks.length === 2 &&
      multiBase.blocks[0].castInterval < multiBase.blocks[1].castInterval * 0.25 &&
      multiFast.blocks[0].castInterval < multiBase.blocks[0].castInterval &&
      multiFast.blocks[1].castInterval < multiBase.blocks[1].castInterval &&
      multiFast.cycleResetDelay < multiBase.cycleResetDelay &&
      multiSlow.blocks[1].castInterval > multiBase.blocks[1].castInterval &&
      multiSlow.cycleResetDelay > multiBase.cycleResetDelay &&
      trigNap.blocks[0].castInterval >= trigArc.blocks[0].castInterval * 1.8 &&
      rapidNap.blocks[0].castInterval < soloNap.blocks[0].castInterval &&
      rapidNap.blocks[0].castInterval >= 0.45;

    results.push({
      name: 'Unified weapon cadence, per-block cast speed (Napalm <= 1.25/s), and trigger cast-time drag',
      passed: ok,
      detail: `Solo NAP=${soloNap.totalCycleDuration}s (${soloNapRate.toFixed(2)}/s), Rapid+NAP=${rapidNap.blocks[0].castInterval}s, Multi[ARC/NAP]=${multiBase.blocks[0]?.castInterval}s/${multiBase.blocks[1]?.castInterval}s (Fast=${multiFast.blocks[1]?.castInterval}s, Slow=${multiSlow.blocks[1]?.castInterval}s), Trig[RVT→ARC vs RVT→NAP]=${trigArc.blocks[0]?.castInterval}s vs ${trigNap.blocks[0]?.castInterval}s`,
    });
  }

  // Assertion 21: Strict Act-Band iLvl Slot Progression (L1-10=3s, L11-20=3-4s, L21-30=4-5s, L41-50=6-7s, L61+=8-10s)
  {
    let minL10 = 99;
    let maxL10 = 0;
    let minL25 = 99;
    let maxL25 = 0;
    let minL45 = 99;
    let maxL45 = 0;
    let saw9Or10AtL65 = false;
    let maxObserved = 0;
    let minL15 = 99;
    let maxL15 = 0;
    let minL22 = 99;
    let maxL22 = 0;
    let minL42 = 99;
    let maxL42 = 0;
    for (let i = 0; i < 600; i += 1) {
      const s10 = rollWeaponSlotCount('mythic', 10);
      minL10 = Math.min(minL10, s10);
      maxL10 = Math.max(maxL10, s10);
      const s15 = rollWeaponSlotCount('standard', 15);
      minL15 = Math.min(minL15, s15);
      maxL15 = Math.max(maxL15, s15);
      const s22 = rollWeaponSlotCount('brass', 22);
      minL22 = Math.min(minL22, s22);
      maxL22 = Math.max(maxL22, s22);
      const s25 = rollWeaponSlotCount('brass', 25);
      minL25 = Math.min(minL25, s25);
      maxL25 = Math.max(maxL25, s25);
      const s42 = rollWeaponSlotCount('brass', 42);
      minL42 = Math.min(minL42, s42);
      maxL42 = Math.max(maxL42, s42);
      const s45 = rollWeaponSlotCount('brass', 45);
      minL45 = Math.min(minL45, s45);
      maxL45 = Math.max(maxL45, s45);
      const s65 = rollWeaponSlotCount('mythic', 65);
      if (s65 >= STANDARD_MAX_WEAPON_SLOTS) saw9Or10AtL65 = true;
      if (s65 > maxObserved) maxObserved = s65;
    }
    const tenBoreSlots = rollWeaponSlotsForArchetype('heavy_ten_bore', 'warden', 90);
    const compactSlots = rollWeaponSlotsForArchetype('compact_powerhouse', 'warden', 90);
    const ok =
      minL10 === 3 &&
      maxL10 === 3 &&
      minL15 === 4 &&
      maxL15 === 4 &&
      minL22 === 4 &&
      maxL22 === 5 &&
      minL25 === 5 &&
      maxL25 === 5 &&
      minL42 === 6 &&
      maxL42 === 7 &&
      minL45 === 7 &&
      maxL45 === 7 &&
      saw9Or10AtL65 &&
      maxObserved === STANDARD_MAX_WEAPON_SLOTS &&
      tenBoreSlots === MAX_WEAPON_SLOTS &&
      compactSlots === 5;

    results.push({
      name: 'Smooth Weapon Slot Ladder: L1–10=3s, L15+=4s+, L25–30=5s, L45–50=7s, L61+ Standard=9s, Ten-Bore=10s, Pocket=5s',
      passed: ok,
      detail: `L10=${minL10}-${maxL10}s, L15=${minL15}-${maxL15}s, L22=${minL22}-${maxL22}s, L25=${minL25}-${maxL25}s, L45=${minL45}-${maxL45}s, L65 Std max=${maxObserved}s (cap ${STANDARD_MAX_WEAPON_SLOTS}), TenBore=${tenBoreSlots}s, Pocket=${compactSlots}s`,
    });
  }

  // Assertion 22: Deadeye Lens + On-Crit trigger synergy (0 procs on 0% crit parent; strong lift with Deadeye)
  {
    const wpn4 = makeOpenWeapon('sopwith_rivet', 'standard', 4, 1);
    const noCritTrigger = evaluateArchetypeCombo(
      'Arc→Crit→Saw (0% crit)',
      wpn4,
      ['arc_spark', 'on_crit_trigger', 'sawtooth_disc'],
      'standard',
      1
    );
    const bareArc = evaluateArchetypeCombo(
      'Bare Arc',
      wpn4,
      ['arc_spark'],
      'standard',
      1
    );
    const deadeyeCritTrigger = evaluateArchetypeCombo(
      'Deadeye+Rivet→Crit→Saw',
      wpn4,
      ['deadeye_lens', 'rivet_bolt', 'on_crit_trigger', 'sawtooth_disc'],
      'standard',
      1
    );
    const bareDeadeyeRivet = evaluateArchetypeCombo(
      'Deadeye+Rivet',
      wpn4,
      ['deadeye_lens', 'rivet_bolt'],
      'standard',
      1
    );
    const ok =
      noCritTrigger.metrics.singleTargetDps <= bareArc.metrics.singleTargetDps &&
      deadeyeCritTrigger.metrics.singleTargetDps > bareDeadeyeRivet.metrics.singleTargetDps * 1.2;

    results.push({
      name: 'Deadeye Lens + On-Crit synergy: 0% crit parent gains nothing; Deadeye+Rivet→Crit spikes cleanly',
      passed: ok,
      detail: `Arc(0%crit)→CRT→SAW=${noCritTrigger.metrics.singleTargetDps} vs Bare Arc=${bareArc.metrics.singleTargetDps} · Deadeye+RVT→CRT→SAW=${deadeyeCritTrigger.metrics.singleTargetDps} vs Deadeye+RVT=${bareDeadeyeRivet.metrics.singleTargetDps}`,
    });
  }

  // Assertion 23: Sniper Choke tightens fan spreads cleanly on single target without collapsing 6-Way Nova
  {
    const wpn3 = makeOpenWeapon('sopwith_rivet', 'standard', 3, 1);
    const unchokedFan = evaluateArchetypeCombo(
      'Tri-Fan+Rivet',
      wpn3,
      ['tri_fan', 'rivet_bolt'],
      'standard',
      1
    );
    const chokedFan = evaluateArchetypeCombo(
      'Choke+Tri-Fan+Rivet',
      wpn3,
      ['sniper_choke', 'tri_fan', 'rivet_bolt'],
      'standard',
      1
    );
    const chokedNovaPlan = compileCastPlan(
      wpn3,
      buildOpenSlots(['sniper_choke', 'brass_nova', 'rivet_bolt'], 'standard', 1)
    );
    const ok =
      chokedFan.metrics.singleTargetDps > unchokedFan.metrics.singleTargetDps * 1.15 &&
      chokedNovaPlan.blocks[0].pattern === 'ring';

    results.push({
      name: 'Sniper Choke tightens Triple Fan Boss DPS (+15%+) without collapsing 6-Way Nova ring',
      passed: ok,
      detail: `Tri+RVT=${unchokedFan.metrics.singleTargetDps} -> Choke+Tri+RVT=${chokedFan.metrics.singleTargetDps} ST DPS · Choke+Nova pattern=${chokedNovaPlan.blocks[0].pattern}`,
    });
  }

  // Assertion 24: Heavy Drift extends lifetime & AoE while respecting Napalm 115px hard cap
  {
    const wpn3 = makeOpenWeapon('sopwith_rivet', 'standard', 3, 1);
    const driftNapPlan = compileCastPlan(
      wpn3,
      buildOpenSlots(['heavy_drift', 'heavy_drift', 'napalm_canister'], 'mythic', 5)
    );
    const baseNapPlan = compileCastPlan(
      wpn3,
      buildOpenSlots(['napalm_canister'], 'mythic', 5)
    );
    const driftNode = driftNapPlan.blocks[0];
    const baseNode = baseNapPlan.blocks[0];
    const ok =
      driftNode.speed < baseNode.speed * 0.6 &&
      driftNode.lifetime > baseNode.lifetime * 1.5 &&
      driftNode.zoneRadius <= 115;

    results.push({
      name: 'Heavy Drift slows rounds, extends lifetime, and strictly obeys Napalm 115px cap',
      passed: ok,
      detail: `Speed ${baseNode.speed}->${driftNode.speed}, Life ${baseNode.lifetime.toFixed(2)}s->${driftNode.lifetime.toFixed(2)}s, Zone ${driftNode.zoneRadius}px (<=115px)`,
    });
  }

  // Assertion 25: Splitting Fork specializes in Swarm clear & Magneto-Snare respects dampened overlap + caps
  {
    const wpn3 = makeOpenWeapon('sopwith_rivet', 'standard', 3, 1);
    const forkRvt = evaluateArchetypeCombo(
      'Fork+Rivet',
      wpn3,
      ['splitting_fork', 'rivet_bolt'],
      'standard',
      1
    );
    const bareRvt = evaluateArchetypeCombo(
      'Bare Rivet',
      wpn3,
      ['rivet_bolt'],
      'standard',
      1
    );
    const novaVtx = evaluateArchetypeCombo(
      'Nova+Heavy+Vortex',
      wpn3,
      ['brass_nova', 'heavy_brass', 'magneto_snare'],
      'standard',
      1
    );
    const ok =
      forkRvt.metrics.swarmDps > bareRvt.metrics.swarmDps * 1.45 &&
      MAX_VORTEX_ZONES === 6 &&
      MAX_ACTIVE_MINES === 18 &&
      novaVtx.metrics.swarmDps > novaVtx.metrics.singleTargetDps * 1.6;

    results.push({
      name: 'Splitting Fork spikes Swarm clear & Magneto-Snare/Sky-Mine caps hold (6 vortices / 18 mines)',
      passed: ok,
      detail: `Fork+RVT SW=${forkRvt.metrics.swarmDps} vs Bare=${bareRvt.metrics.swarmDps} · Nova+VTX ST=${novaVtx.metrics.singleTargetDps}/SW=${novaVtx.metrics.swarmDps} · Caps=${MAX_VORTEX_ZONES}/${MAX_ACTIVE_MINES}`,
    });
  }

  // Assertion 26: On-Expire trigger pairs cleanly with Sky-Mine & Gyro-Glaive and obeys trigger cast-time drag
  {
    const wpn3 = makeOpenWeapon('sopwith_rivet', 'standard', 3, 1);
    const mineExpireFlak = evaluateArchetypeCombo(
      'Mine→Expire→Flak',
      wpn3,
      ['clockwork_mine', 'on_expire_trigger', 'flak_canister'],
      'standard',
      1
    );
    const bareMine = evaluateArchetypeCombo(
      'Bare Mine',
      wpn3,
      ['clockwork_mine'],
      'standard',
      1
    );
    const expArcPlan = compileCastPlan(
      wpn3,
      buildOpenSlots(['gyro_glaive', 'on_expire_trigger', 'arc_spark'], 'standard', 1)
    );
    const expNapPlan = compileCastPlan(
      wpn3,
      buildOpenSlots(['gyro_glaive', 'on_expire_trigger', 'napalm_canister'], 'standard', 1)
    );
    const ok =
      mineExpireFlak.metrics.swarmDps > bareMine.metrics.swarmDps * 1.25 &&
      expNapPlan.blocks[0].castInterval > expArcPlan.blocks[0].castInterval * 1.4;

    results.push({
      name: 'On-Expire trigger amplifies Sky-Mine & Glaive payoffs while enforcing heavy trigger cast-time drag',
      passed: ok,
      detail: `MNE→EXP→FLK SW=${mineExpireFlak.metrics.swarmDps} vs Bare MNE=${bareMine.metrics.swarmDps} · GLV→EXP→ARC ${expArcPlan.blocks[0].castInterval}s vs NAP ${expNapPlan.blocks[0].castInterval}s`,
    });
  }

  // Assertion 27: Outlier Rebalance Check — 6-Way Nova tuned down on Boss ST; On-Hit competitive vs Fuse
  {
    const wpn3 = makeOpenWeapon('sopwith_rivet', 'standard', 3, 1);
    const novaSaw = evaluateArchetypeCombo(
      'Nova+Heavy+Saw',
      wpn3,
      ['brass_nova', 'heavy_brass', 'sawtooth_disc'],
      'standard',
      1
    );
    const chokeTriSaw = evaluateArchetypeCombo(
      'Choke+Tri+Saw',
      wpn3,
      ['sniper_choke', 'tri_fan', 'sawtooth_disc'],
      'standard',
      1
    );
    const hitCombo = evaluateArchetypeCombo(
      'Rivet→Hit→Saw',
      wpn3,
      ['rivet_bolt', 'on_hit_trigger', 'sawtooth_disc'],
      'standard',
      1
    );
    const fuseCombo = evaluateArchetypeCombo(
      'Rivet→Fuse→Saw',
      wpn3,
      ['rivet_bolt', 'fuse_timer_trigger', 'sawtooth_disc'],
      'standard',
      1
    );
    const ok =
      chokeTriSaw.metrics.singleTargetDps > novaSaw.metrics.singleTargetDps &&
      hitCombo.metrics.singleTargetDps >= fuseCombo.metrics.singleTargetDps * 0.93;

    results.push({
      name: 'Outlier Rebalance: Choked Tri-Fan beats 6-Way Nova on Boss ST & buffed On-Hit rivals Fuse',
      passed: ok,
      detail: `Choke+Tri+SAW=${chokeTriSaw.metrics.singleTargetDps} > Nova+HVY+SAW=${novaSaw.metrics.singleTargetDps} · RVT→HIT→SAW=${hitCombo.metrics.singleTargetDps} vs RVT→FUSE→SAW=${fuseCombo.metrics.singleTargetDps}`,
    });
  }

  // Assertion 28: Area-Level Defense Decay — fixed Armor & Evasion ratings drop cleanly across Area Lv 1 -> 11 -> 21 -> 31 -> 41
  {
    const atk1 = getScaledEnemyAttack('tabby_pellet', 1);
    const refEva = atk1.accuracy; // 50% evade vs Area Lv 1 Tabby
    const refArm = atk1.damage * 10; // 50% light mit vs Area Lv 1 Tabby
    const probeLvs = [1, 11, 21, 31, 41];
    const evaByLv: number[] = [];
    const armByLv: number[] = [];
    for (const lv of probeLvs) {
      const atk = getScaledEnemyAttack('tabby_pellet', lv);
      evaByLv.push(Math.round(computeEvadeChance(refEva, atk.accuracy) * 100));
      armByLv.push(Math.round(computeArmorMitigation(refArm, atk.damage) * 100));
    }
    const ok =
      evaByLv[0] === 50 &&
      armByLv[0] === 50 &&
      evaByLv[0] > evaByLv[1] &&
      evaByLv[1] > evaByLv[2] &&
      evaByLv[2] > evaByLv[3] &&
      evaByLv[3] > evaByLv[4] &&
      armByLv[0] > armByLv[1] &&
      armByLv[1] > armByLv[2] &&
      armByLv[2] > armByLv[3] &&
      armByLv[3] > armByLv[4];

    results.push({
      name: 'Area-Level Defense Decay: 50% Lv1 Armor & Evasion smoothly drop across Area Lv 1→41',
      passed: ok,
      detail: `EVA ${refEva}: ${evaByLv.map((v, i) => `Lv${probeLvs[i]}=${v}%`).join(' → ')} · ARM ${refArm}: ${armByLv.map((v, i) => `Lv${probeLvs[i]}=${v}%`).join(' → ')}`,
    });
  }

  // Assertion 29: Unified Act-Band Slot Bands Across Chassis Archetypes (L22=4–5s, L42=6–7s) with distinct frame DPS
  {
    let minL22 = 99;
    let maxL22 = 0;
    let minL42 = 99;
    let maxL42 = 0;
    for (let i = 0; i < 300; i += 1) {
      for (const arch of ['bullpup_breech', 'spitfire_micro', 'monolith_rail', 'sopwith_rivet']) {
        const s22 = rollWeaponSlotsForArchetype(arch, 'brass', 22);
        const s42 = rollWeaponSlotsForArchetype(arch, 'brass', 42);
        minL22 = Math.min(minL22, s22);
        maxL22 = Math.max(maxL22, s22);
        minL42 = Math.min(minL42, s42);
        maxL42 = Math.max(maxL42, s42);
      }
    }

    const bulldog4 = evaluateArchetypeCombo(
      'Bulldog 4s RVT→HIT→SAW',
      makeOpenWeapon('bullpup_breech', 'ace', 4, 25),
      ['heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'sawtooth_disc'],
      'ace',
      25
    );
    const sopwith4 = evaluateArchetypeCombo(
      'Sopwith 4s RVT→HIT→SAW',
      makeOpenWeapon('sopwith_rivet', 'ace', 4, 25),
      ['heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'sawtooth_disc'],
      'ace',
      25
    );

    const ok =
      minL22 === 4 &&
      maxL22 === 5 &&
      minL42 === 6 &&
      maxL42 === 7 &&
      bulldog4.metrics.singleTargetDps > sopwith4.metrics.singleTargetDps;

    results.push({
      name: 'Unified iLvl Slot Bands Across All Chassis Archetypes (L22=4–5s, L42=6–7s) with distinct frame DPS',
      passed: ok,
      detail: `All frames: L22=${minL22}-${maxL22}s, L42=${minL42}-${maxL42}s · 4s Bulldog ST=${bulldog4.metrics.singleTargetDps} vs 4s Sopwith ST=${sopwith4.metrics.singleTargetDps}`,
    });
  }

  // Assertion 30: Endless Wave Drop Normalization & +15% Enemy Bullet Speed
  {
    const c1 = getWaveDropDensityScale(1);
    const c4 = getWaveDropDensityScale(4);
    const e6 = getWaveDropDensityScale(6);
    const e7 = getWaveDropDensityScale(7);
    const e12 = getWaveDropDensityScale(12);
    const dim0 = getWaveDropDiminishingMult(0, 7);
    const dim1 = getWaveDropDiminishingMult(1, 7);
    const dim2 = getWaveDropDiminishingMult(2, 7);

    const ok =
      c1 === 1 &&
      c4 === 1 &&
      e6 < 0.65 &&
      e7 < e6 &&
      e12 <= e7 &&
      dim0 === 1 &&
      dim1 < 0.6 &&
      dim2 < dim1 &&
      ENEMY_BULLET_SPEED_MULT === 1.15;

    results.push({
      name: 'Endless Drop Density Normalization (W6+ throttled, W1–5 intact) & +15% Enemy Bullet Speed',
      passed: ok,
      detail: `Density[W1=${c1}, W4=${c4}, W6=${e6}, W7=${e7}, W12=${e12}] · EndlessDiminish[${dim0}→${dim1}→${dim2}] · BulletSpd=${ENEMY_BULLET_SPEED_MULT}×`,
    });
  }

  // Assertion 31: Strict Monster-Level Weapon Cap & Max-1 Wave Event per Stage
  {
    let weaponCapViolations = 0;
    for (const areaLv of [1, 4, 7, 10, 14, 20, 24, 30, 40, 50]) {
      for (let i = 0; i < 50; i += 1) {
        const w = rollWeaponDrop(areaLv, i % 2 === 0 ? 'boss' : 'regular');
        if (w.itemLevel > areaLv) weaponCapViolations += 1;
      }
    }

    let act1Events = 0;
    let maxEventsInAnyStage = 0;
    let act2To4StagesWithEvent = 0;
    const stagesPerAct = 500;
    for (let act = 1; act <= 4; act += 1) {
      for (let s = 0; s < stagesPerAct; s += 1) {
        let stageTriggered = false;
        let countThisStage = 0;
        let lastMod: import('../src/game/types').WaveModifierId | null = null;
        // 3 waves per stage (waves 1..2 eligible, wave 3 finale pure)
        for (let w = 1; w <= 3; w += 1) {
          const rolled = rollWaveModifier(w, lastMod, 0, 3, act, stageTriggered);
          if (rolled) {
            stageTriggered = true;
            countThisStage += 1;
            lastMod = rolled.id;
          }
        }
        if (act === 1) act1Events += countThisStage;
        if (countThisStage > maxEventsInAnyStage) maxEventsInAnyStage = countThisStage;
        if (act >= 2 && countThisStage >= 1) act2To4StagesWithEvent += 1;
      }
    }
    const act2To4EventPct = Number(
      ((act2To4StagesWithEvent / (stagesPerAct * 3)) * 100).toFixed(1)
    );

    const ok =
      weaponCapViolations === 0 &&
      act1Events === 0 &&
      maxEventsInAnyStage <= 1 &&
      act2To4EventPct >= 34 &&
      act2To4EventPct <= 52;

    results.push({
      name: 'Strict Weapon iLvl Cap (<= monsterLevel) & Max-1 Wave Event per Stage (Act 1 clean, Act 2+ ~42%)',
      passed: ok,
      detail: `WeaponCapViolations=${weaponCapViolations}/500 · Act1Events=${act1Events} · MaxEvents/Stage=${maxEventsInAnyStage} · Act2–4 Stage Event Rate=${act2To4EventPct}%`,
    });
  }

  // Assertion 32: Canonical Act Sky Event Unlocks & Event-Aware LOOT_FLOOD Guardrail
  {
    const act1Unlocks = getUnlockedWaveModifierIdsForAct(1);
    const act2Unlocks = getUnlockedWaveModifierIdsForAct(2);
    const act3Unlocks = getUnlockedWaveModifierIdsForAct(3);
    const act4Unlocks = getUnlockedWaveModifierIdsForAct(4);
    const act5Unlocks = getUnlockedWaveModifierIdsForAct(5);

    const baseRec = {
      timestampIso: new Date().toISOString(),
      source: 'bot' as const,
      stageId: 'act3-2',
      stageCode: '3-2',
      stageName: 'Flak Corridor',
      actNumber: 3,
      areaLevel: 24,
      outcome: 'clear' as const,
      durationSec: 65,
      waveReached: 3,
      totalWaves: 3,
      kills: 24,
      hitsTaken: 2,
      evades: 3,
      minHullPct: 75,
      endHullPct: 75,
      dropsCollectedTotal: 4,
      dropsByKind: { weapon: 1, module: 2, cube: 1, relic: 0 },
      maxWeaponDropIlvl: 24,
      maxModuleCubeDropIlvl: 25,
      weaponIlvlViolation: false,
      loadoutSummary: 'test',
      weaponIlvl: 24,
      avgLoadoutIlvl: 24,
    };

    const clean5Flags = computeStageAnomalyFlags({
      ...baseRec,
      waveEvents: [],
      dropsSpawnedTotal: 5,
    });
    const event5Flags = computeStageAnomalyFlags({
      ...baseRec,
      waveEvents: ['treasure_cat'],
      dropsSpawnedTotal: 5,
    });
    const event6Flags = computeStageAnomalyFlags({
      ...baseRec,
      waveEvents: ['treasure_cat'],
      dropsSpawnedTotal: 6,
    });
    const dark5CleanFlags = computeStageAnomalyFlags({
      ...baseRec,
      stageId: 'dark-10',
      stageCode: 'D-10',
      actNumber: 5,
      areaLevel: 50,
      waveReached: 5,
      totalWaves: 5,
      waveEvents: [],
      dropsSpawnedTotal: 5,
    });
    const dark6CleanFlags = computeStageAnomalyFlags({
      ...baseRec,
      stageId: 'dark-10',
      stageCode: 'D-10',
      actNumber: 5,
      areaLevel: 50,
      waveReached: 5,
      totalWaves: 5,
      waveEvents: [],
      dropsSpawnedTotal: 6,
    });

    const ok =
      act1Unlocks.length === 0 &&
      act2Unlocks.length === 1 &&
      act2Unlocks[0] === 'treasure_cat' &&
      act3Unlocks.length === 1 &&
      act3Unlocks[0] === 'treasure_cat' &&
      act4Unlocks.length === 1 &&
      act4Unlocks[0] === 'treasure_cat' &&
      act5Unlocks.length === 1 &&
      act5Unlocks[0] === 'treasure_cat' &&
      clean5Flags.includes('LOOT_FLOOD') &&
      !event5Flags.includes('LOOT_FLOOD') &&
      event6Flags.includes('LOOT_FLOOD') &&
      !dark5CleanFlags.includes('LOOT_FLOOD') &&
      dark6CleanFlags.includes('LOOT_FLOOD');

    results.push({
      name: 'Canonical Act Sky Event Unlocks (Act 1 clean, Act 2+ & Endless Dark Gilded Baron-only) & 5-Wave/Event LOOT_FLOOD',
      passed: ok,
      detail: `A1=[${act1Unlocks.join(',')}] · A2–5=[${act5Unlocks.join(',')}] · Flood(3w:5c=${clean5Flags.includes('LOOT_FLOOD')}, 5ev=${event5Flags.includes('LOOT_FLOOD')}, 6ev=${event6Flags.includes('LOOT_FLOOD')} | 5wDark:5c=${dark5CleanFlags.includes('LOOT_FLOOD')}, 6c=${dark6CleanFlags.includes('LOOT_FLOOD')})`,
    });
  }

  // Assertion 33: Act 3 Signature Kit — Magma Mortar + Thermal Overpressure synergy & Obsidian Core Mantle defense
  {
    const wpn4 = makeOpenWeapon('brimstone_flak', 'ace', 4, 24);
    const bareMortar = evaluateArchetypeCombo(
      'Bare Magma Mortar',
      wpn4,
      ['magma_mortar'],
      'ace',
      24
    );
    const scorchCombo = evaluateArchetypeCombo(
      'Thermal+Mortar→Expire→Napalm',
      wpn4,
      ['thermal_overpressure', 'magma_mortar', 'on_expire_trigger', 'napalm_canister'],
      'ace',
      24
    );
    const ovpLow = createModuleItem('thermal_overpressure', 'standard', false, 1);
    const ovpHigh = createModuleItem('thermal_overpressure', 'ace', false, 24);

    const grid = makeDefenseGrid(
      3,
      3,
      [
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'hull', synergyId: 'reinforced_frame' },
        { type: 'armor', synergyId: 'bulkhead_core' },
        null,
        null,
        null,
        null,
        null,
        null,
      ],
      'ace',
      24
    );
    const baseProf = compileDefenseProfile(grid, []);
    const mantleProf = compileDefenseProfile(grid, [createRelicItem('obsidian_core_mantle')]);

    const ok =
      scorchCombo.metrics.swarmDps > bareMortar.metrics.swarmDps * 1.45 &&
      (ovpHigh.burningBonusMult ?? 0) > (ovpLow.burningBonusMult ?? 0) &&
      mantleProf.hasCoreMantle &&
      mantleProf.armor > baseProf.armor * 1.15 &&
      mantleProf.maxHull > baseProf.maxHull * 1.15;

    results.push({
      name: 'Act 3 Signature Kit: Magma Mortar + Thermal Overpressure combo & Obsidian Core Mantle (+18% ARM/Hull)',
      passed: ok,
      detail: `Mortar SW=${bareMortar.metrics.swarmDps} -> Thermal+MRT→EXP→NAP SW=${scorchCombo.metrics.swarmDps} · OVP Burn +${Math.round((ovpLow.burningBonusMult ?? 0) * 100)}%→+${Math.round((ovpHigh.burningBonusMult ?? 0) * 100)}% · Mantle ARM ${baseProf.armor}→${mantleProf.armor}, Hull ${baseProf.maxHull}→${mantleProf.maxHull}`,
    });
  }

  // Assertion 34: Act 3 Molten Core Biome, Magma Roster & Combo-Gated Module Unlock Ladder
  {
    const act1Mods = getUnlockedModuleIdsForAct(1);
    const act2Mods = getUnlockedModuleIdsForAct(2);
    const act3Mods = getUnlockedModuleIdsForAct(3);
    const act4Mods = getUnlockedModuleIdsForAct(4);
    const act3Cfg = getActConfig(3);

    const ok =
      act3Cfg.biomeId === 'molten_core' &&
      act3Cfg.stages.length === 4 &&
      act3Cfg.stages[0].areaLevel === 21 &&
      act3Cfg.stages[3].areaLevel === 30 &&
      act3Cfg.stages[3].finaleEnemyKind === 'boss_ignis' &&
      !act2Mods.includes('magma_mortar') &&
      !act2Mods.includes('thermal_overpressure') &&
      !act2Mods.includes('napalm_canister') &&
      act3Mods.includes('magma_mortar') &&
      act3Mods.includes('thermal_overpressure') &&
      act3Mods.includes('napalm_canister') &&
      act3Mods.includes('clockwork_mine') &&
      act3Mods.includes('tri_fan') &&
      act3Mods.includes('on_expire_trigger') &&
      act3Mods.includes('on_crit_trigger') &&
      !act3Mods.includes('magneto_snare') &&
      !act3Mods.includes('brass_nova') &&
      !act3Mods.includes('soul_shard_lance') &&
      !act3Mods.includes('on_bounce_trigger') &&
      act4Mods.includes('soul_shard_lance') &&
      act4Mods.includes('on_bounce_trigger') &&
      act4Mods.length === CAMPAIGN_MODULE_ARCHETYPES.length &&
      act4Mods.every((id) => !SCHEMATIC_MODULE_IDS.has(id)) &&
      act1Mods.length < act2Mods.length &&
      act2Mods.length < act3Mods.length &&
      act3Mods.length < act4Mods.length;

    results.push({
      name: 'Act 3 Molten Core Biome (Lv 21–30, Boss Ignis) & Combo-Gated Act 1→4 Unlock Ladder',
      passed: ok,
      detail: `Act 3=${act3Cfg.biomeId} (Lv ${act3Cfg.stages[0].areaLevel}–${act3Cfg.stages[3].areaLevel}, Boss=${act3Cfg.stages[3].finaleEnemyKind}) · Unlocks A1=${act1Mods.length} → A2=${act2Mods.length} → A3=${act3Mods.length} → A4=${act4Mods.length}/${CAMPAIGN_MODULE_ARCHETYPES.length} campaign (+${SCHEMATIC_MODULE_IDS.size} schematics)`,
    });
  }

  // Assertion 35: Act 4 Signature Kit — Soul-Shard Lance + On-Bounce synergy & Crimson Soul-Shard relic
  {
    const wpn5 = makeOpenWeapon('valkyrie_seeker', 'ace', 5, 34);
    const bareSaw = evaluateArchetypeCombo(
      'Bare Sawtooth',
      wpn5,
      ['sawtooth_disc'],
      'ace',
      34
    );
    const bounceCombo = evaluateArchetypeCombo(
      'Saw→Bounce→SoulLance',
      wpn5,
      ['ricochet_rim', 'sawtooth_disc', 'on_bounce_trigger', 'deadeye_lens', 'soul_shard_lance'],
      'ace',
      34
    );
    const nonBounceTrigger = evaluateArchetypeCombo(
      'Rivet(0 bounce)→Bounce→Arc',
      wpn5,
      ['rivet_bolt', 'on_bounce_trigger', 'arc_spark'],
      'ace',
      34
    );
    const bareRivet = evaluateArchetypeCombo(
      'Bare Rivet',
      wpn5,
      ['rivet_bolt'],
      'ace',
      34
    );
    const bncMod = createModuleItem('on_bounce_trigger', 'standard', false, 1);

    const grid = makeDefenseGrid(
      3,
      3,
      [
        { type: 'shield', synergyId: 'capacitor_link' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'shield', synergyId: 'capacitor_link' },
        null,
        null,
        null,
        null,
        null,
        null,
      ],
      'ace',
      34
    );
    const baseProf = compileDefenseProfile(grid, []);
    const soulProf = compileDefenseProfile(grid, [createRelicItem('crimson_soul_shard')]);

    const ok =
      (bncMod.maxBounceTriggers ?? 0) === 2 &&
      bounceCombo.metrics.singleTargetDps > bareSaw.metrics.singleTargetDps * 1.45 &&
      nonBounceTrigger.metrics.singleTargetDps <= bareRivet.metrics.singleTargetDps &&
      soulProf.hasCrimsonSoulShard &&
      soulProf.maxHull < baseProf.maxHull &&
      soulProf.maxShield > baseProf.maxShield * 1.1 &&
      soulProf.esRechargeRate > baseProf.esRechargeRate * 1.15 &&
      ALL_RELIC_IDS.length === 13;

    results.push({
      name: 'Act 4 Signature Kit: Soul-Shard Lance + On-Bounce (cap 2) & Crimson Soul-Shard (Hull→ES +20% rate)',
      passed: ok,
      detail: `SAW ST=${bareSaw.metrics.singleTargetDps} → RIC+SAW→BNC→EYE+SOL ST=${bounceCombo.metrics.singleTargetDps} · 0-bounce RVT→BNC=${nonBounceTrigger.metrics.singleTargetDps} <= Bare=${bareRivet.metrics.singleTargetDps} · SoulShard Hull ${baseProf.maxHull}→${soulProf.maxHull}, ES ${baseProf.maxShield}→${soulProf.maxShield} (${ALL_RELIC_IDS.length} relics)`,
    });
  }

  // Assertion 36: Act 4 Ashen Sanctum (Lv 31–40, Boss Purr-dition) & Act 5+ 4-Biome Escalation Cycle
  {
    const act4 = getActConfig(4);
    const act5 = getActConfig(5);
    const act6 = getActConfig(6);
    const act7 = getActConfig(7);
    const act8 = getActConfig(8);

    const ok =
      act4.biomeId === 'ashen_sanctum' &&
      !act4.isEscalatedRepeat &&
      act4.stages.length === 4 &&
      act4.stages[0].areaLevel === 31 &&
      act4.stages[3].areaLevel === 40 &&
      act4.stages[3].finaleEnemyKind === 'boss_purrdition' &&
      act5.biomeId === 'twilight_airspace' &&
      act5.isEscalatedRepeat &&
      act5.stages[0].areaLevel === 41 &&
      act5.name.includes('Mk.2') &&
      act6.biomeId === 'cinder_caverns' &&
      act7.biomeId === 'molten_core' &&
      act8.biomeId === 'ashen_sanctum' &&
      act8.stages[3].finaleEnemyKind === 'boss_purrdition' &&
      act8.name.includes('Mk.2');

    results.push({
      name: 'Act 4 Ashen Sanctum (Lv 31–40, Boss Purr-dition) & Act 5+ 4-Biome Cycle (Mk.2)',
      passed: ok,
      detail: `A4=${act4.biomeId}(Lv${act4.stages[0].areaLevel}–${act4.stages[3].areaLevel},${act4.stages[3].finaleEnemyKind}) · Cycle: A5=${act5.biomeId} → A6=${act6.biomeId} → A7=${act7.biomeId} → A8=${act8.biomeId}`,
    });
  }

  // Assertion 37: v1.7.0 Balance Overhaul — Additive +Dmg% × True Multiplicative Penalties,
  // Stackable Homing Angle Cap, Diminishing-Returns Gravity Well, Reduced Weapon Drop Weights & Act Build Evaluator
  {
    const wpn5 = makeOpenWeapon('sopwith_rivet', 'standard', 5, 1);
    const addMultPlan = compileCastPlan(
      wpn5,
      buildOpenSlots(['heavy_brass', 'heavy_brass', 'twin_barrel', 'rivet_bolt'], 'standard', 1)
    );
    const hvyBonus = (MODULE_BLUEPRINTS.heavy_brass.damageMult ?? 1.48) - 1;
    const twinPen = MODULE_BLUEPRINTS.twin_barrel.damageMult ?? 0.8;
    // Heavy (+48%) + Heavy (+48%) => additive pool 1.96×; Twin Barrel => multiplicative 0.80× => 1.568×
    const expectedChainMult = (1 + hvyBonus * 2) * twinPen;
    const actualChainMult = addMultPlan.blocks[0]?.chainDamageMult ?? 0;

    // Stackable Homing Seeker angular turn budget (~22 deg for 1, ~44 deg for 2)
    const hom1 = compileCastPlan(
      wpn5,
      buildOpenSlots(['whisker_seeker', 'rivet_bolt'], 'standard', 1)
    ).blocks[0];
    const hom2 = compileCastPlan(
      wpn5,
      buildOpenSlots(['whisker_seeker', 'whisker_seeker', 'rivet_bolt'], 'standard', 1)
    ).blocks[0];
    const hom1Deg = Math.round(((hom1?.homingMaxTurnRad ?? 0) * 180) / Math.PI);
    const hom2Deg = Math.round(((hom2?.homingMaxTurnRad ?? 0) * 180) / Math.PI);

    // Diminishing-returns Gravity Well radius (base 58px, stacks sub-linearly & stays <= 112px)
    const vtxBase = compileCastPlan(
      wpn5,
      buildOpenSlots(['magneto_snare'], 'standard', 1)
    ).blocks[0];
    const vtxBoosted = compileCastPlan(
      wpn5,
      buildOpenSlots(['heavy_drift', 'heavy_drift', 'heavy_drift', 'magneto_snare'], 'ace', 25)
    ).blocks[0];

    // Drop bias weights across alternating Odd/Even Act pair (8 stages): Modules > Cubes > Weapons, Weapons avg <= 18%
    const act12Biases = [...getActConfig(1).stages, ...getActConfig(2).stages].map(
      (st) => st.dropBias
    );
    const avgWpn =
      act12Biases.reduce((s, b) => s + DROP_BIAS_WEIGHTS[b].weapon, 0) / act12Biases.length;
    const avgMod =
      act12Biases.reduce((s, b) => s + DROP_BIAS_WEIGHTS[b].module, 0) / act12Biases.length;
    const avgCube =
      act12Biases.reduce((s, b) => s + DROP_BIAS_WEIGHTS[b].cube, 0) / act12Biases.length;

    // Act-Aware Build Evaluator: same iLvl 1 build drops cleanly in tier from Act 1 to Act 3
    const starterPlan = compileCastPlan(
      wpn5,
      buildOpenSlots(['heavy_brass', 'rivet_bolt'], 'standard', 1)
    );
    const evalA1 = evaluateBuildForAct(starterPlan, wpn5, 1);
    const evalA3 = evaluateBuildForAct(starterPlan, wpn5, 3);

    const ok =
      Math.abs(actualChainMult - expectedChainMult) < 0.005 &&
      hom1Deg >= 15 &&
      hom1Deg <= 25 &&
      hom2Deg >= 32 &&
      hom2Deg <= 50 &&
      (vtxBase?.vortexRadius ?? 0) === 58 &&
      (vtxBoosted?.vortexRadius ?? 0) > 58 &&
      (vtxBoosted?.vortexRadius ?? 0) <= 112 &&
      avgWpn <= 18 &&
      avgMod > avgCube &&
      avgCube > avgWpn &&
      evalA1.ratioToActTarget > evalA3.ratioToActTarget * 2.5;

    results.push({
      name: 'v1.7.0 Overhaul: Additive +Dmg% × Mult Penalties, Stackable Homing Cap, Diminishing Vortex, Loot Weights & Act Evaluator',
      passed: ok,
      detail: `HVY+HVY+2×=${actualChainMult.toFixed(3)}× (exp ${expectedChainMult.toFixed(3)}×) · Homing=${hom1Deg}°/${hom2Deg}° · VTX=${vtxBase?.vortexRadius}→${vtxBoosted?.vortexRadius}px · AvgDrop W${avgWpn.toFixed(1)}%/M${avgMod.toFixed(1)}%/C${avgCube.toFixed(1)}% · Starter A1(${evalA1.tier} ${evalA1.ratioToActTarget}×)→A3(${evalA3.tier} ${evalA3.ratioToActTarget}×)`,
    });
  }

  // Assertion 38: Structural Preset & Benchmark Integrity Audit — Zero dead slots, warnings, locked modules,
  // or no-op triggers across ALL Dev Act Presets (Act 1–6), Curated Benchmarks, and Progression Stage Matrix
  {
    const issues: string[] = [];

    const checkLiveTriggers = (label: string, node: CastNode): void => {
      for (const trig of node.triggers) {
        if (trig.event === 'onCrit' && node.critChance <= 0) {
          issues.push(`${label}: On-Crit on 0%-crit ${node.projectileName}`);
        }
        if (trig.event === 'onBounce' && node.bounces <= 0) {
          issues.push(`${label}: On-Bounce on 0-bounce ${node.projectileName}`);
        }
        checkLiveTriggers(label, trig.payload);
      }
    };

    const collectUsedSlots = (node: CastNode, out: Set<number>): void => {
      for (const s of node.slotIndices) out.add(s);
      for (const trig of node.triggers) {
        out.add(trig.slotIndex);
        collectUsedSlots(trig.payload, out);
      }
    };

    const auditPlan = (
      label: string,
      weapon: WeaponItem,
      openSlots: Record<number, ModuleItem | null>,
      actUnlockCheck?: number
    ): void => {
      const plan = compileCastPlan(weapon, openSlots);
      const unusedKeys = Object.keys(plan.unusedSlots).filter((k) => plan.unusedSlots[Number(k)]);
      if (unusedKeys.length > 0) {
        issues.push(`${label}: unused slots [${unusedKeys.join(',')}]`);
      }
      if (plan.warnings.length > 0) {
        issues.push(`${label}: warnings [${plan.warnings.join('; ')}]`);
      }
      const usedSet = new Set<number>();
      for (const blk of plan.blocks) {
        collectUsedSlots(blk, usedSet);
        checkLiveTriggers(label, blk);
      }
      if (usedSet.size !== weapon.totalSlots) {
        issues.push(`${label}: compiled ${usedSet.size}/${weapon.totalSlots} slots`);
      }
      if (actUnlockCheck !== undefined) {
        const unlocked = new Set(getUnlockedModuleIdsForAct(actUnlockCheck));
        for (let i = 0; i < weapon.totalSlots; i += 1) {
          const mod = weapon.lockedSlots[i] ?? openSlots[i];
          if (mod && !unlocked.has(mod.archetypeId)) {
            issues.push(`${label}: locked module ${mod.archetypeId} in Act ${actUnlockCheck}`);
          }
        }
      }
    };

    // 1. Audit all 6 Dev Act Presets (used by CampaignMap DevTools & scripts/playtest.ts)
    for (let act = 1; act <= 6; act += 1) {
      const kit = buildDevBTierKitForAct(act);
      const wpn = kit.weapons[0];
      auditPlan(`DevAct${act}(${wpn.totalSlots}s)`, wpn, kit.openSlots, act);
      const defProf = compileDefenseProfile(kit.defenseGrid, []);
      if (defProf.totalSynergyCubes > 0 && defProf.activeSynergyCount < defProf.totalSynergyCubes) {
        issues.push(
          `DevAct${act} Defense: only ${defProf.activeSynergyCount}/${defProf.totalSynergyCubes} cube synergies active`
        );
      }
    }

    // 2. Audit all Curated Benchmark builds
    const curatedSpecs = getCuratedBenchmarkSpecs();
    for (const s of curatedSpecs) {
      const wpn = makeOpenWeapon(s.weaponArch, s.rarity, s.slots, s.itemLevel);
      auditPlan(`Curated[${s.label}]`, wpn, buildOpenSlots(s.combo, s.rarity, s.itemLevel));
    }

    // 3. Audit all Progression Stage Matrix builds
    for (const st of PROGRESSION_STAGE_SPECS) {
      const wpn = makeOpenWeapon(st.wArch, st.rar, st.slots, st.iLvl);
      auditPlan(`Prog[${st.wave}]`, wpn, buildOpenSlots(st.combo, st.rar, st.iLvl));
    }

    const totalAudited = 6 + curatedSpecs.length + PROGRESSION_STAGE_SPECS.length;
    results.push({
      name: 'Zero-Dead-Slot Preset & Benchmark Integrity Audit (Act 1–6 Kits, Curated & Progression Builds)',
      passed: issues.length === 0,
      detail:
        issues.length === 0
          ? `${totalAudited}/${totalAudited} presets & benchmarks verified (0 unused slots, 0 warnings, 0 no-op triggers, 100% Act-unlocked & active cube synergies)`
          : `${issues.length} issue(s): ${issues.slice(0, 3).join(' | ')}`,
    });
  }

  // Assertion 39: Targeted Drop Bias Strength (+Attack Mods / +Modules / +Defense),
  // Buffed Act 2 Spider Lunge Threat, & Stage 1-1 Dual Scripted Tutorial Combo
  {
    const projBias = DROP_BIAS_WEIGHTS.projectile;
    const modBias = DROP_BIAS_WEIGHTS.module;
    const defBias = DROP_BIAS_WEIGHTS.defense;
    const wpnBias = DROP_BIAS_WEIGHTS.weapon;

    let projHits = 0;
    let supportNonProjHits = 0;
    const sampleCount = 240;
    for (let i = 0; i < sampleCount; i += 1) {
      if (
        rollModuleDrop(10, 'elite', undefined, 0, undefined, undefined, 'projectile').kind ===
        'projectile'
      ) {
        projHits += 1;
      }
      if (
        rollModuleDrop(10, 'elite', undefined, 0, undefined, undefined, 'support').kind !==
        'projectile'
      ) {
        supportNonProjHits += 1;
      }
    }
    const projShare = projHits / sampleCount;
    const supportShare = supportNonProjHits / sampleCount;

    const starterWpn = makeOpenWeapon('sopwith_rivet', 'standard', 3, 1);
    const tutorialPlan = compileCastPlan(
      starterWpn,
      buildOpenSlots(['rivet_bolt', 'on_kill_trigger', 'arc_spark'], 'brass', 1)
    );
    const tutUnused = Object.values(tutorialPlan.unusedSlots).filter(Boolean).length;
    const spiderBaseDmg = ENEMY_ATTACK_SPECS.spider_lunge.baseDamage;

    const ok =
      projBias.module >= 80 &&
      projBias.cube <= 12 &&
      modBias.module >= 80 &&
      modBias.cube <= 12 &&
      defBias.cube >= 60 &&
      wpnBias.weapon >= 20 &&
      wpnBias.weapon <= 26 &&
      projShare >= 0.58 &&
      supportShare >= 0.78 &&
      spiderBaseDmg >= 40 &&
      tutUnused === 0 &&
      tutorialPlan.warnings.length === 0 &&
      tutorialPlan.blocks.length === 1 &&
      tutorialPlan.blocks[0].triggers.length === 1;

    results.push({
      name: 'Targeted Drop Bias Focus, Act 2 Spider Lunge Buff & Stage 1-1 Tutorial Combo',
      passed: ok,
      detail: `ProjBias M${projBias.module}%/C${projBias.cube}% (${Math.round(projShare * 100)}% atk mods) · ModBias M${modBias.module}%/C${modBias.cube}% (${Math.round(supportShare * 100)}% support) · DefBias C${defBias.cube}% · SpiderLunge=${spiderBaseDmg}dmg · TutCombo=${tutorialPlan.blocks.length}blk/${tutorialPlan.blocks[0]?.triggers.length ?? 0}trig`,
    });
  }

  // Assertion 40: Intra-Act Item Level Variance (higher stages lean higher, weapons strictly <= areaLevel)
  {
    const act3Stages = getActConfig(3).stages;
    const samplesPerStage = 400;
    const avgModByStage: number[] = [];
    const uniqueSets: Set<number>[] = [];
    let weaponCapViolations = 0;

    for (const st of act3Stages) {
      let sum = 0;
      const uniq = new Set<number>();
      for (let i = 0; i < samplesPerStage; i += 1) {
        const modLvl = rollStageDropItemLevel(st.actNumber, st.stageIndex, st.areaLevel, 'module', 'regular', false);
        sum += modLvl;
        uniq.add(modLvl);
        const wpnLvl = rollStageDropItemLevel(st.actNumber, st.stageIndex, st.areaLevel, 'weapon', i % 2 === 0 ? 'boss' : 'regular', false);
        if (wpnLvl > st.areaLevel) weaponCapViolations += 1;
      }
      avgModByStage.push(Number((sum / samplesPerStage).toFixed(2)));
      uniqueSets.push(uniq);
    }

    // Verify Act 1 Boss (Lv 10) next-Act upper-band chase iLvl lands in [15..19] while weapons stay <= 10
    const act1Boss = getActConfig(1).stages[3];
    let bossChaseHits = 0;
    let bossChaseOutOfBand = 0;
    let bossWpnCapViolations = 0;
    for (let i = 0; i < 400; i += 1) {
      const bMod = rollStageDropItemLevel(1, 4, act1Boss.areaLevel, 'module', 'boss', true);
      if (bMod > act1Boss.areaLevel) {
        bossChaseHits += 1;
        if (bMod < 15 || bMod > 19) bossChaseOutOfBand += 1;
      }
      const bWpn = rollStageDropItemLevel(1, 4, act1Boss.areaLevel, 'weapon', 'boss', true);
      if (bWpn > act1Boss.areaLevel) bossWpnCapViolations += 1;
    }

    const ok =
      weaponCapViolations === 0 &&
      bossWpnCapViolations === 0 &&
      bossChaseHits >= 120 &&
      bossChaseOutOfBand === 0 &&
      avgModByStage[0] < avgModByStage[1] &&
      avgModByStage[1] < avgModByStage[2] &&
      avgModByStage[2] < avgModByStage[3] &&
      uniqueSets.every((s) => s.size >= 3);

    results.push({
      name: 'Intra-Act iLvl Variance & Boss Chase: higher stages lean higher, A1 Boss chase lands 15–19, weapons <= areaLevel',
      passed: ok,
      detail: `Act 3 Avg Module iLvl: 3-1=${avgModByStage[0]} → 3-2=${avgModByStage[1]} → 3-3=${avgModByStage[2]} → 3-4=${avgModByStage[3]} · A1 Boss Chase=${bossChaseHits}/400 in [15..19] (OOB=${bossChaseOutOfBand}) · WpnViolations=${weaponCapViolations + bossWpnCapViolations}`,
    });
  }

  // Assertion 41: Armor-off-ES fix, Weapon+Projectile drought protection, Stage-aware grading, Heavy Drift & Act 3/Gilded tuning
  {
    const baseDefGrid = createEmptyDefenseState().grid;
    const unarmoredProf = compileDefenseProfile(baseDefGrid, []);
    const armoredProf = { ...unarmoredProf, armor: 2000, maxShield: 100 };
    const zeroArmorProf = { ...unarmoredProf, armor: 0, maxShield: 100 };
    const hitZero = computeShieldAndHullHit(zeroArmorProf, 40, 100, false, false);
    const hitArmored = computeShieldAndHullHit(armoredProf, 40, 100, false, false);
    const esUnarmoredOk =
      hitZero.shieldAbsorbed === 40 &&
      hitArmored.shieldAbsorbed === 40 &&
      hitArmored.hullDamage < hitZero.hullDamage;

    const wpnDroughtOk =
      pickDropCategoryForBias('module', WEAPON_DROUGHT_LIMIT) === 'weapon' &&
      pickDropCategoryForBias('defense', WEAPON_DROUGHT_LIMIT) === 'weapon';
    const projDroughtOk =
      resolveModuleDroughtKind(PROJECTILE_DROUGHT_LIMIT, 0) === 'projectile' &&
      resolveModuleDroughtKind(PROJECTILE_DROUGHT_LIMIT, 4) === 'projectile' &&
      resolveModuleDroughtKind(0, 4) === 'trigger';

    const kit3 = buildDevBTierKitForAct(3);
    const plan3 = compileCastPlan(kit3.weapons[0], kit3.openSlots);
    const eval31 = evaluateBuildForAct(plan3, kit3.weapons[0], 3, 1);
    const eval34 = evaluateBuildForAct(plan3, kit3.weapons[0], 3, 4);
    const stageEvalOk =
      eval31.actBossTtkSec < eval34.actBossTtkSec &&
      eval31.referenceLevel === 21 &&
      eval34.referenceLevel === 30;

    const driftBp = MODULE_BLUEPRINTS.heavy_drift;
    let driftRolledSpeed = false;
    let bonusPierceOver1 = false;
    for (let i = 0; i < 200; i += 1) {
      const m = createModuleItem('heavy_drift', 'ace', true, 25);
      if (m.bonusStats?.some((b) => b.stat === 'speedMult')) driftRolledSpeed = true;
      if (m.bonusStats?.some((b) => b.stat === 'pierceAdd' && b.value > 1)) bonusPierceOver1 = true;
    }
    const heavyDriftOk =
      (driftBp.speedMult ?? 1) <= 0.45 &&
      driftBp.cooldownDelta >= 0.075 &&
      !driftBp.pierceAdd &&
      !driftRolledSpeed &&
      !bonusPierceOver1;

    const enemyTuningOk =
      ENEMY_BASE_HP.treasure_cat === 520 &&
      ENEMY_BASE_HP.magma_tortie === 142 &&
      ENEMY_ATTACK_SPECS.magma_glob.baseDamage === 22;

    const ok = esUnarmoredOk && wpnDroughtOk && projDroughtOk && stageEvalOk && heavyDriftOk && enemyTuningOk;

    results.push({
      name: 'ES-Unarmored Fix, Weapon+Projectile Drought, Stage Grading, Heavy Drift & Tortie/Gilded Tuning',
      passed: ok,
      detail: `ES0Arm=${hitZero.shieldAbsorbed}/${hitZero.hullDamage}hull vs ES2000Arm=${hitArmored.shieldAbsorbed}/${hitArmored.hullDamage}hull · WpnDrought=${wpnDroughtOk} · ProjDrought=${projDroughtOk} · A3-1(${eval31.actBossTtkSec}s)<A3-4(${eval34.actBossTtkSec}s) · DriftSpd=${driftBp.speedMult}/+${Math.round(driftBp.cooldownDelta * 1000)}ms · GildedHP=${ENEMY_BASE_HP.treasure_cat}`,
    });
  }

  // Assertion 42: Rarity Excitement (iLvl 15 Ace > iLvl 25 Standard < iLvl 25 Brass), Flak Shotgun Range Tiers, & Stage 1-2 Scripted Defense Synergy Pair
  {
    const ace15 = getItemPowerScale(15, 'ace');
    const white25 = getItemPowerScale(25, 'standard');
    const brass25 = getItemPowerScale(25, 'brass');
    const rarityOk = ace15 > white25 * 1.12 && brass25 > ace15;

    const flakRange = Math.round(
      (MODULE_BLUEPRINTS.flak_canister.baseSpeed ?? 0) * (MODULE_BLUEPRINTS.flak_canister.lifetime ?? 0)
    );
    const arcRange = Math.round(
      (MODULE_BLUEPRINTS.arc_spark.baseSpeed ?? 0) * (MODULE_BLUEPRINTS.arc_spark.lifetime ?? 0)
    );
    const rivetRange = Math.round(
      (MODULE_BLUEPRINTS.rivet_bolt.baseSpeed ?? 0) * (MODULE_BLUEPRINTS.rivet_bolt.lifetime ?? 0)
    );
    const lanceRange = Math.round(
      (MODULE_BLUEPRINTS.soul_shard_lance.baseSpeed ?? 0) * (MODULE_BLUEPRINTS.soul_shard_lance.lifetime ?? 0)
    );
    const rangesOk =
      flakRange <= 340 &&
      arcRange > flakRange + 200 &&
      rivetRange >= 1000 &&
      lanceRange >= 1050 &&
      (MODULE_BLUEPRINTS.flak_canister.shrapnelCount ?? 0) >= 5;

    // Verify Stage 1-2 scripted Brass Armor pair activates BOTH synergies when placed at center (4) + adjacent (1)
    const defGrid = createEmptyDefenseState().grid;
    defGrid.cells[4] = createPowerCubeItem('armor', 'brass', {
      allowAffix: false,
      synergyId: 'bulkhead_core',
      itemLevel: 3,
    });
    defGrid.cells[1] = createPowerCubeItem('armor', 'brass', {
      allowAffix: false,
      synergyId: 'riveted_seam',
      itemLevel: 3,
    });
    const scriptedProf = compileDefenseProfile(defGrid, []);
    const scriptedPairOk =
      scriptedProf.activeSynergyCount === 2 &&
      scriptedProf.cellSynergies[4]?.active === true &&
      scriptedProf.cellSynergies[1]?.active === true;

    const ok = rarityOk && rangesOk && scriptedPairOk;
    results.push({
      name: 'Rarity-First Power Curve (iLvl15 Ace > iLvl25 White), Shotgun Flak Range Tiers & Stage 1-2 Defense Pair',
      passed: ok,
      detail: `iLvl15Ace=${ace15.toFixed(2)}× > iLvl25Std=${white25.toFixed(2)}× < iLvl25Brass=${brass25.toFixed(2)}× · Ranges: Flak=${flakRange}px < Arc=${arcRange}px < Rivet=${rivetRange}px < Lance=${lanceRange}px · Stage1-2PairSynergies=${scriptedProf.activeSynergyCount}/2`,
    });
  }

  // Assertion 43: Sawtooth Rebalance, Piercing Tip Trade-off, Buffed On-Bounce, & Act 5+ Parity/Boss Cycling
  {
    const sawBp = MODULE_BLUEPRINTS.sawtooth_disc;
    const prcBp = MODULE_BLUEPRINTS.piercing_nose;
    const bncBp = MODULE_BLUEPRINTS.on_bounce_trigger;

    const sawRebalancedOk =
      (sawBp.baseDamage ?? 99) <= 17 &&
      (sawBp.attackSpeedMult ?? 1) <= 0.58 &&
      (sawBp.basePierce ?? 9) === 1 &&
      (sawBp.baseBounces ?? 9) === 2 &&
      (sawBp.lifetime ?? 9) <= 1.85;

    const modMetaOk =
      (prcBp.damageMult ?? 1) < 1.0 &&
      (bncBp.triggerDamageMult ?? 0) >= 0.9 &&
      (bncBp.triggerDamageMult ?? 9) <= 1.05;

    // Act 4-4 (Lv 40) -> Act 5-1 (Lv 41) monotonic enemy HP parity (no Act 1 base HP regression)
    const imp44 = getCanonicalEnemyHp('hell_imp', 40, false, false);
    const tabby51 = getCanonicalEnemyHp('tabby_scout', 41, false, false);
    const purr44 = getCanonicalEnemyHp('boss_purrdition', 40, false, false);
    const baron51 = getCanonicalEnemyHp('boss_zeppelin', 41, false, false);
    const baron54 = getCanonicalEnemyHp('boss_zeppelin', 50, false, false);
    const act5ParityOk = tabby51 > imp44 && baron51 > purr44 && baron54 > purr44 * 1.3;

    // Act 5 Boss grading cycles back to Baron Mk.2 (2350 base vs 2450 Purr-dition) and evaluates cleanly
    const kit5 = buildDevBTierKitForAct(5);
    const plan5 = compileCastPlan(kit5.weapons[0], kit5.openSlots);
    const eval52 = evaluateBuildForAct(plan5, kit5.weapons[0], 5, 2);
    const expectedBaron52Hp = getCanonicalEnemyHp('boss_zeppelin', 44, false, false);
    const expectedTarget52 = Math.max(95, Math.round(expectedBaron52Hp / 28));
    const act5GradingOk = eval52.targetSingleDps === expectedTarget52;

    const ok = sawRebalancedOk && modMetaOk && act5ParityOk && act5GradingOk;
    results.push({
      name: 'Sawtooth Rebalance, Piercing Tip -4% Trade-off, On-Bounce Buff & Act 5+ Parity/Boss Cycling',
      passed: ok,
      detail: `SAW=${sawBp.baseDamage}dmg/${sawBp.attackSpeedMult}×/P${sawBp.basePierce}/B${sawBp.baseBounces}/${sawBp.lifetime}s · PRC=${prcBp.damageMult}× · BNC=${bncBp.triggerDamageMult}× · 4-4→5-1 HP: Imp(${imp44})<Tabby(${tabby51}), Purr(${purr44})<Baron5-1(${baron51})<Baron5-4(${baron54}) · 5-2 Target=${eval52.targetSingleDps} (${eval52.tier})`,
    });
  }

  // Assertion 44: v1.7.2 Ricochet Identity, Outlier Trims, Homing Buff, Stage-Scaled Playtest Kits & DPS_MODEL_DRIFT Flag
  {
    const sawBp = MODULE_BLUEPRINTS.sawtooth_disc;
    const bncBp = MODULE_BLUEPRINTS.on_bounce_trigger;
    const kilBp = MODULE_BLUEPRINTS.on_kill_trigger;
    const solBp = MODULE_BLUEPRINTS.soul_shard_lance;
    const homBp = MODULE_BLUEPRINTS.whisker_seeker;

    const moduleTuneOk =
      (sawBp.bounceDamageRamp ?? 0) >= 0.3 &&
      (bncBp.triggerDamageMult ?? 0) >= 0.9 &&
      (bncBp.triggerDamageMult ?? 9) <= 1.05 &&
      (kilBp.triggerDamageMult ?? 0) >= 2.1 &&
      (kilBp.triggerDamageMult ?? 9) <= 2.75 &&
      (solBp.wispDamageMult ?? 9) <= 0.32 &&
      (homBp.speedMult ?? 1) >= 1.1 &&
      (homBp.critChanceAdd ?? 0) >= 0.08;

    const kit41 = buildDevBTierKitForAct(4, 1);
    const kit44 = buildDevBTierKitForAct(4, 4);
    const cubes41 = kit41.defenseGrid.cells.filter((c) => c !== null).length;
    const cubes44 = kit44.defenseGrid.cells.filter((c) => c !== null).length;
    const stageScaleOk =
      kit41.weapons[0].itemLevel === 31 &&
      kit44.weapons[0].itemLevel === 40 &&
      cubes44 === cubes41 + 1;

    const baseDriftSample = {
      timestampIso: new Date().toISOString(),
      source: 'bot' as const,
      profile: 'human_avg' as const,
      stageId: 'act1_s1',
      stageCode: '1-1',
      stageName: 'Test',
      actNumber: 1,
      areaLevel: 1,
      outcome: 'clear' as const,
      durationSec: 40,
      combatSec: 32,
      waveReached: 3,
      totalWaves: 3,
      kills: 20,
      damageDealt: 3200,
      effectiveDps: 100,
      damageTakenRaw: 0,
      damageTakenHull: 0,
      damageTakenShield: 0,
      hitsTaken: 0,
      evades: 0,
      minHullPct: 100,
      endHullPct: 100,
      waveEvents: [],
      dropsSpawnedTotal: 2,
      dropsCollectedTotal: 2,
      dropsByKind: { weapon: 0, module: 1, cube: 1, relic: 0 },
      drops: [],
      maxWeaponDropIlvl: 0,
      maxModuleCubeDropIlvl: 1,
      weaponIlvlViolation: false,
      loadoutSummary: 'test',
      weaponIlvl: 1,
      avgLoadoutIlvl: 1,
      buildDps: 100,
    };
    const driftOkFlag = computeStageAnomalyFlags({ ...baseDriftSample, dpsVsModelRatio: 1.0 }).includes('DPS_MODEL_DRIFT');
    const driftHighFlag = computeStageAnomalyFlags({ ...baseDriftSample, effectiveDps: 250, dpsVsModelRatio: 2.5 }).includes('DPS_MODEL_DRIFT');
    const driftLowFlag = computeStageAnomalyFlags({ ...baseDriftSample, effectiveDps: 15, dpsVsModelRatio: 0.15 }).includes('DPS_MODEL_DRIFT');
    const driftFlagOk = !driftOkFlag && driftHighFlag && driftLowFlag;

    const ok = moduleTuneOk && stageScaleOk && driftFlagOk;
    results.push({
      name: 'v1.7.2 Ricochet Identity, Outlier Trims, Homing Buff, Stage-Scaled Kits & DPS_MODEL_DRIFT Flag',
      passed: ok,
      detail: `SAW_ramp=${sawBp.bounceDamageRamp} · BNC=${bncBp.triggerDamageMult}× · KIL=${kilBp.triggerDamageMult}× · SOL_wisp=${solBp.wispDamageMult}× · HOM=+${Math.round(((homBp.speedMult ?? 1) - 1) * 100)}%Spd/+${Math.round((homBp.critChanceAdd ?? 0) * 100)}%Crit · Kit4-1(Lv${kit41.weapons[0].itemLevel}/${cubes41}c)→4-4(Lv${kit44.weapons[0].itemLevel}/${cubes44}c) · DriftFlag=${driftFlagOk}`,
    });
  }

  // Assertion 45: v1.8.0 Gilded Baron Bazaar, Brass Scrip Economy, Shelf Rules & Act Escalation
  {
    // 1. Monotonic salvage & shop prices across iLvl and rarity
    let monotonicOk = true;
    for (let lvl = 1; lvl < 40; lvl += 3) {
      for (const r of RARITY_ORDER) {
        if (
          getItemSalvageValue(lvl + 3, r, 'module') <=
          getItemSalvageValue(lvl, r, 'module')
        ) {
          monotonicOk = false;
        }
        if (
          getBazaarItemPrice(lvl + 3, r, 'projectile') <=
          getBazaarItemPrice(lvl, r, 'projectile')
        ) {
          monotonicOk = false;
        }
      }
      if (
        !(
          getItemSalvageValue(lvl, 'standard', 'module') <
            getItemSalvageValue(lvl, 'brass', 'module') &&
          getItemSalvageValue(lvl, 'brass', 'module') <
            getItemSalvageValue(lvl, 'ace', 'module') &&
          getBazaarItemPrice(lvl, 'standard', 'support') <
            getBazaarItemPrice(lvl, 'brass', 'support') &&
          getBazaarItemPrice(lvl, 'brass', 'support') <
            getBazaarItemPrice(lvl, 'ace', 'support')
        )
      ) {
        monotonicOk = false;
      }
    }

    // 2. Act 1->2 value retention (>= 50%) vs Act 1->4 decay (<= 18%)
    const a1Val = getItemSalvageValue(5, 'brass', 'module');
    const a2Val = getItemSalvageValue(15, 'brass', 'module');
    const a4Val = getItemSalvageValue(35, 'brass', 'module');
    const a1ToA2Ratio = a1Val / a2Val;
    const a1ToA4Ratio = a1Val / a4Val;
    const curveOk = a1ToA2Ratio >= 0.48 && a1ToA4Ratio <= 0.16;

    // 3. Shelf purchasing power across Acts 2-4 & zero-spend hoarder ceiling (< 60% of Act 4 shelf)
    const avgSalvageAt = (lvl: number): number =>
      0.55 * getItemSalvageValue(lvl, 'standard', 'module') +
      0.35 * getItemSalvageValue(lvl, 'brass', 'module') +
      0.1 * getItemSalvageValue(lvl, 'ace', 'module');
    // Typical player salvages ~5 spare drops between Baron visits + cracks the Baron purse
    const actBenchmarks: Array<{ act: number; stage: 1 | 2 | 3; areaLvl: number; income: number }> = [
      { act: 2, stage: 2, areaLvl: 14, income: 6 * avgSalvageAt(10) + getBaronKillPurse(14) },
      { act: 3, stage: 2, areaLvl: 24, income: 6 * avgSalvageAt(20) + getBaronKillPurse(24) },
      { act: 4, stage: 2, areaLvl: 34, income: 6 * avgSalvageAt(30) + getBaronKillPurse(34) },
    ];
    let affordabilityOk = true;
    const affordSummary: string[] = [];
    let a4ShelfMean = 0;
    for (const b of actBenchmarks) {
      let shelfSum = 0;
      const samples = 120;
      for (let i = 0; i < samples; i += 1) {
        const s = generateBazaarSession(b.act, b.stage, b.areaLvl);
        shelfSum += s.offers.reduce((acc, o) => acc + o.price, 0);
      }
      const meanShelf = shelfSum / samples;
      if (b.act === 4) a4ShelfMean = meanShelf;
      const ratio = b.income / meanShelf;
      affordSummary.push(`A${b.act}=${Math.round(ratio * 100)}%`);
      if (ratio < 0.18 || ratio > 0.48) affordabilityOk = false;
    }
    // Zero-spend hoarder arriving at Act 4-2 (all spare drops from Acts 1-3 + A2/A3/A4 Baron purses)
    const hoarderPurse =
      5 * avgSalvageAt(6) +
      5 * avgSalvageAt(15) +
      5 * avgSalvageAt(25) +
      3 * avgSalvageAt(31) +
      getBaronKillPurse(14) +
      getBaronKillPurse(24) +
      getBaronKillPurse(34);
    const hoarderA4Ratio = hoarderPurse / Math.max(1, a4ShelfMean);
    const hoarderOk = hoarderA4Ratio < 0.6;

    // 4. 500-sample Bazaar shelf integrity audit
    let weaponShelves = 0;
    let weaponIlvlViolations = 0;
    let nonWeaponBoundsViolations = 0;
    let specialDealCount = 0;
    let multiSpecialDealShelves = 0;
    let aceChaseMissing = 0;
    const auditSamples = 500;
    for (let i = 0; i < auditSamples; i += 1) {
      const act = 2 + (i % 3);
      const stage = (1 + (Math.floor(i / 3) % 3)) as 1 | 2 | 3;
      const areaLvl = (act - 1) * 10 + (stage === 1 ? 1 : stage === 2 ? 4 : 7);
      const actMax = act * 10;
      const session = generateBazaarSession(act, stage, areaLvl);
      if (session.offers.some((o) => o.slotKind === 'weapon')) weaponShelves += 1;
      if (!session.offers.some((o) => o.isAceChase)) aceChaseMissing += 1;
      let specialsInShelf = 0;
      for (const o of session.offers) {
        if (o.weapon) {
          if (o.weapon.itemLevel > areaLvl || o.isSpecialDeal) {
            weaponIlvlViolations += 1;
          }
        } else {
          const lvl = o.module?.itemLevel ?? o.cube?.itemLevel ?? 0;
          if (o.isSpecialDeal) {
            specialsInShelf += 1;
            specialDealCount += 1;
            if (lvl < actMax + 1 || lvl > actMax + 4) {
              nonWeaponBoundsViolations += 1;
            }
          } else if (lvl < areaLvl || lvl > actMax) {
            nonWeaponBoundsViolations += 1;
          }
        }
      }
      if (specialsInShelf > 1) multiSpecialDealShelves += 1;
    }
    const weaponRate = weaponShelves / auditSamples;
    const shelfAuditOk =
      weaponRate >= 0.38 &&
      weaponRate <= 0.62 &&
      weaponIlvlViolations === 0 &&
      nonWeaponBoundsViolations === 0 &&
      multiSpecialDealShelves === 0 &&
      aceChaseMissing === 0 &&
      specialDealCount > 0;

    // 5. Act-level Baron encounter escalation (Act 1 = 0%, Acts 2-4 >= 85% across stages 1..3)
    let act1BaronCount = 0;
    for (let i = 0; i < 200; i += 1) {
      const mod = rollWaveModifier(2, null, 0, 4, 1, false, {
        stageIndex: 2,
        seenInAct: false,
        dryStagesInAct: 1,
      });
      if (mod?.id === 'treasure_cat') act1BaronCount += 1;
    }
    let actsWithBaron = 0;
    const actSims = 400;
    for (let sim = 0; sim < actSims; sim += 1) {
      let seen = false;
      let dry = 0;
      for (const stageIdx of [1, 2, 3] as const) {
        let stageEvent: string | null = null;
        for (const wave of [2, 3]) {
          if (stageEvent) break;
          const rolled = rollWaveModifier(wave, null, 0, 4, 2, false, {
            stageIndex: stageIdx,
            seenInAct: seen,
            dryStagesInAct: dry,
          });
          if (rolled) {
            stageEvent = rolled.id;
            if (rolled.id === 'treasure_cat') seen = true;
          }
        }
        if (!seen) dry += 1;
      }
      if (seen) actsWithBaron += 1;
    }
    const actBaronRate = actsWithBaron / actSims;
    const baronEscalationOk = act1BaronCount === 0 && actBaronRate >= 0.85;

    // 6. Hard per-stage weapon cap (MAX_WEAPONS_PER_STAGE = 1): second weapon never rolls even on +Weapons or drought
    let secondWeaponCapViolations = 0;
    for (let i = 0; i < 200; i += 1) {
      if (pickDropCategoryForBias('weapon', 99, 1) === 'weapon') {
        secondWeaponCapViolations += 1;
      }
    }

    const ok =
      monotonicOk &&
      curveOk &&
      affordabilityOk &&
      hoarderOk &&
      shelfAuditOk &&
      baronEscalationOk &&
      secondWeaponCapViolations === 0;
    results.push({
      name: 'v1.8.0 Gilded Baron Bazaar Economy, Exponential Scrip Curve, Shelf Integrity, Act Escalation & 1-Weapon/Stage Cap',
      passed: ok,
      detail: `A1→A2=${Math.round(a1ToA2Ratio * 100)}%, A1→A4=${Math.round(a1ToA4Ratio * 100)}% · BuyPower[${affordSummary.join(', ')}] · HoarderA4=${Math.round(hoarderA4Ratio * 100)}% · WpnSlot=${Math.round(weaponRate * 100)}% (viol=${weaponIlvlViolations}) · Specials=${specialDealCount}/${auditSamples} · BaronActRate=${Math.round(actBaronRate * 100)}% (A1=${act1BaronCount}) · 2ndWpnCapViol=${secondWeaponCapViolations}`,
    });
  }

  // Assertion 46: v1.9.x The Endless Dark (Stages 1–50 · Lv 41–90) — 5 Waves, Lv 5 T2 Void Bosses,
  // 1.68×/10Lv Endgame HP Slope, ±2 Drop Variance, Fixed D-15+ T2 Packs, Multicast iLvl Scaling & Void Roster
  {
    const nyx50Hp = getCanonicalEnemyHp('boss_nyx_void', 50, false, false);
    const nyx90Hp = getCanonicalEnemyHp('boss_nyx_void', 90, false, false);
    const t2Tabby60Hp = getCanonicalEnemyHp('tabby_scout', 60, false, false, true);
    const baseTabby60Hp = getCanonicalEnemyHp('tabby_scout', 60, false, false, false);
    // 1.52^4 ≈ 5.34× across 40 Endless Dark levels (Lv 50 -> Lv 90: smooth 1.52×/10Lv)
    const scalingOk =
      nyx90Hp > nyx50Hp * 5.0 &&
      nyx90Hp < nyx50Hp * 5.8 &&
      t2Tabby60Hp > baseTabby60Hp * 1.08 &&
      getItemPowerScale(90, 'ace') > getItemPowerScale(41, 'ace') * 1.9;

    // Endless Dark ±2 iLvl variance for weapons/modules/cubes while Campaign Acts 1–4 stay strictly <= areaLevel
    let darkDropOob = 0;
    let sawDarkWpnAbove = false;
    let sawDarkWpnBelow = false;
    let darkBossChaseOob = 0;
    for (let i = 0; i < 400; i += 1) {
      const wLvl = rollStageDropItemLevel(6, 2, 55, 'weapon', 'regular', false, true);
      const mLvl = rollStageDropItemLevel(6, 2, 55, 'module', 'regular', false, true);
      if (wLvl < 53 || wLvl > 57 || mLvl < 53 || mLvl > 57) darkDropOob += 1;
      if (wLvl > 55) sawDarkWpnAbove = true;
      if (wLvl < 55) sawDarkWpnBelow = true;

      const bossMod = rollStageDropItemLevel(9, 4, 90, 'module', 'boss', true, true);
      const bossWpn = rollStageDropItemLevel(9, 4, 90, 'weapon', 'boss', true, true);
      if (bossMod < 88 || bossMod > 90 || bossWpn < 88 || bossWpn > 90) darkBossChaseOob += 1;
    }
    const varianceOk =
      darkDropOob === 0 &&
      darkBossChaseOob === 0 &&
      sawDarkWpnAbove &&
      sawDarkWpnBelow;

    // 5 waves across all D-1..D-50, Lv 5 Void-Touched T2 Bosses (D-5/15/25/35/45), Nyx on D-10/20/30/40/50, & Fixed D-15+ T2 Packs
    let t2ScheduleOk = true;
    let fiveWaveOk = true;
    let lv5T2BossOk = true;
    for (let d = 1; d <= ENDLESS_DARK_MAX_STAGE; d += 1) {
      const stA = getEndlessDarkStageConfig(d);
      const stB = getEndlessDarkStageConfig(d);
      if (stA.totalWaves !== 5 || stA.preFinaleWaves !== 4) fiveWaveOk = false;
      if (d % 10 === 0) {
        if (!stA.isBossStage || stA.finaleEnemyKind !== 'boss_nyx_void' || stA.isTier2Boss) {
          lv5T2BossOk = false;
        }
      } else if (d % 5 === 0) {
        if (!stA.isBossStage || !stA.isTier2Boss || stA.finaleEnemyKind === 'boss_nyx_void') {
          lv5T2BossOk = false;
        }
      } else if (stA.isBossStage || stA.isTier2Boss) {
        lv5T2BossOk = false;
      }
      if (d < ENDLESS_DARK_T2_START_DEPTH) {
        if ((stA.tier2PackKinds?.length ?? 0) !== 0) t2ScheduleOk = false;
      } else {
        if (
          !stA.tier2PackKinds ||
          stA.tier2PackKinds.length === 0 ||
          !stA.tier2PackLabel ||
          stA.tier2PackKinds.join(',') !== (stB.tier2PackKinds ?? []).join(',')
        ) {
          t2ScheduleOk = false;
        }
      }
    }

    // Multicast iLvl scaling (Double Shot / Triple Fan / 6-Way Nova strictly improve with iLvl)
    const ds1 = createModuleItem('twin_barrel', 'ace', false, 1);
    const ds45 = createModuleItem('twin_barrel', 'ace', false, 45);
    const ds80 = createModuleItem('twin_barrel', 'ace', false, 80);
    const multicastOk =
      (ds80.damageMult ?? 0) > (ds45.damageMult ?? 0) &&
      (ds45.damageMult ?? 0) > (ds1.damageMult ?? 0);

    // All 4 Void archetypes registered + progression handoff act4-4 -> dark-1
    const voidKinds = ['void_sphynx', 'void_maine_coon', 'void_tuxedo', 'boss_nyx_void'] as const;
    const registryOk = voidKinds.every((k) => Boolean(ENEMY_ARCHETYPES[k]));
    const handoffOk =
      getNextStageConfig(getActConfig(4).stages[3]).id === 'dark-1' &&
      !isEndlessDarkUnlocked(['act4-3']) &&
      isEndlessDarkUnlocked(['act4-4']);

    // Dev Dark Kits compile cleanly with 0 unused slots / 0 warnings AND grade at least B-tier across D-1..D-50
    let devDarkKitsOk = true;
    const devDarkTierSummary: string[] = [];
    for (const d of [1, 15, 30, 40, 50]) {
      const kit = buildDevBTierKitForDarkDepth(d);
      const wpn = kit.weapons[0];
      const plan = compileCastPlan(wpn, kit.openSlots);
      const unused = Object.values(plan.unusedSlots).filter(Boolean).length;
      const ev = evaluateBuildForAct(plan, wpn, 5, undefined, {
        areaLevelOverride: 40 + d,
        isEndlessDark: true,
      });
      devDarkTierSummary.push(`D${d}:${ev.tier}(${ev.ratioToActTarget}×)`);
      if (
        unused > 0 ||
        plan.warnings.length > 0 ||
        ev.ratioToActTarget < 0.95 ||
        ev.ratioToActTarget > 1.45
      ) {
        devDarkKitsOk = false;
      }
    }

    const ok =
      scalingOk &&
      varianceOk &&
      fiveWaveOk &&
      lv5T2BossOk &&
      t2ScheduleOk &&
      multicastOk &&
      registryOk &&
      handoffOk &&
      devDarkKitsOk;
    results.push({
      name: 'v1.9.x The Endless Dark (D-1..D-50): 5 Waves, Lv 5 T2 Void Bosses, 1.52×/10Lv HP, B-Tier Preset Parity & Void Roster',
      passed: ok,
      detail: `NyxHP Lv50=${nyx50Hp}→Lv90=${nyx90Hp} · 5Waves=${fiveWaveOk} · Lv5T2Boss=${lv5T2BossOk} · DS(L1=${ds1.damageMult}→L45=${ds45.damageMult}→L80=${ds80.damageMult}) · Dark±2OOB=${darkDropOob}/${darkBossChaseOob} · T2Fixed15-50=${t2ScheduleOk} · DevKits=${devDarkKitsOk}[${devDarkTierSummary.join(',')}]`,
    });
  }

  // Assertion 47: Chance-Based Enemy Armor (Act 3 Regulars -> Act 4 / Endless Dark), Ironclad Plating Bounty,
  // Armor-Break Vulnerability, Piercing Armor Shred, Thermal Overpressure AoE/DoT & Ricochet Gentle Lifetime Scaling
  {
    // Deterministic PRNG for flake-free Monte Carlo spawn checks
    let armSeed = 0x51a7c3d1;
    const armRng = () => {
      armSeed = (armSeed + 0x6d2b79f5) >>> 0;
      let t = Math.imul(armSeed ^ (armSeed >>> 15), 1 | armSeed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    // 1a. Acts 1–2 (Lv 1–20): strictly 0% armor across all enemy classes
    let act12Armored = 0;
    for (let i = 0; i < 400; i++) {
      if (rollEnemyArmor('spider_skitter', 15, false, false, 600, { actNumber: 2, rng: armRng }) > 0) act12Armored++;
      if (rollEnemyArmor('spider_weaver', 18, true, false, 1800, { actNumber: 2, rng: armRng }) > 0) act12Armored++;
      if (rollEnemyArmor('boss_arachne', 20, false, false, 18000, { actNumber: 2, rng: armRng }) > 0) act12Armored++;
    }

    // 1b. Act 3 (Lv 21–30): strictly regular mobs only (~24% chance); elites, minibosses & Boss Ignis strictly 0%
    const act3RegChance = getEnemyArmorSpawnChance('magma_lynx', 25, false, false, { actNumber: 3 });
    const act3EliteChance = getEnemyArmorSpawnChance('magma_tortie', 25, true, false, { actNumber: 3 });
    const act3MiniChance = getEnemyArmorSpawnChance('magma_caracal', 25, false, true, { actNumber: 3 });
    const act3BossChance = getEnemyArmorSpawnChance('boss_ignis', 30, false, false, { actNumber: 3 });
    let act3RegArmored = 0;
    for (let i = 0; i < 600; i++) {
      if (rollEnemyArmor('magma_lynx', 25, false, false, 2400, { actNumber: 3, rng: armRng }) > 0) act3RegArmored++;
    }
    let act3SpecialArmored = 0;
    for (let i = 0; i < 400; i++) {
      if (rollEnemyArmor('magma_tortie', 25, true, false, 7000, { actNumber: 3, rng: armRng }) > 0) act3SpecialArmored++;
      if (rollEnemyArmor('magma_caracal', 25, false, true, 16000, { actNumber: 3, rng: armRng }) > 0) act3SpecialArmored++;
      if (rollEnemyArmor('boss_ignis', 30, false, false, 80000, { actNumber: 3, rng: armRng }) > 0) act3SpecialArmored++;
    }
    const act3RegRate = act3RegArmored / 600;

    // 1c. Act 4 (Lv 31–40): chance-based across all classes; Endless Dark (Lv 41+): chance-based mobs/elites, 100% bosses & minibosses
    const act4RegChance = getEnemyArmorSpawnChance('hell_imp', 35, false, false, { actNumber: 4 });
    const act4EliteChance = getEnemyArmorSpawnChance('hell_gargoyle', 35, true, false, { actNumber: 4 });
    const act4BossChance = getEnemyArmorSpawnChance('boss_purrdition', 40, false, false, { actNumber: 4 });
    const darkRegChance = getEnemyArmorSpawnChance('void_sphynx', 50, false, false, { actNumber: 5 });
    const darkHeavyChance = getEnemyArmorSpawnChance('void_maine_coon', 50, false, false, { actNumber: 5 });
    const darkEliteChance = getEnemyArmorSpawnChance('void_tuxedo', 50, true, false, { actNumber: 5 });
    const darkMiniChance = getEnemyArmorSpawnChance('void_maine_coon', 50, false, true, { actNumber: 5 });
    const darkBossChance = getEnemyArmorSpawnChance('boss_nyx_void', 50, false, false, { actNumber: 5 });

    let act4BossRolls = 0;
    let darkEliteRolls = 0;
    let darkMiniBossRolls = 0;
    for (let i = 0; i < 600; i++) {
      if (rollEnemyArmor('boss_purrdition', 40, false, false, 200000, { actNumber: 4, rng: armRng }) > 0) act4BossRolls++;
      if (rollEnemyArmor('void_tuxedo', 50, true, false, 350000, { actNumber: 5, rng: armRng }) > 0) darkEliteRolls++;
    }
    for (let i = 0; i < 100; i++) {
      if (rollEnemyArmor('void_maine_coon', 50, false, true, 250000, { actNumber: 5, rng: armRng }) > 0) darkMiniBossRolls++;
      if (rollEnemyArmor('boss_nyx_void', 50, false, false, 500000, { actNumber: 5, rng: armRng }) > 0) darkMiniBossRolls++;
    }

    // 1d. Ironclad Plating (armored_fleet) Bounty forces 100% armored across regular/elite/boss; treasure_cat stays 0%
    const bountyRegistered =
      ALL_BOUNTY_MUTATOR_IDS.includes('armored_fleet') &&
      Boolean(BOUNTY_MUTATORS.armored_fleet) &&
      sanitizeBountyContracts([
        {
          id: 'test-ironclad',
          stageId: 'act3-2',
          mutatorId: 'armored_fleet',
          source: 'bazaar',
          createdAt: Date.now(),
        },
      ]).length === 1;
    let forcedArmored = 0;
    let catArmored = 0;
    for (let i = 0; i < 100; i++) {
      if (rollEnemyArmor('tabby_scout', 10, false, false, 500, { actNumber: 1, forceArmor: true, rng: armRng }) > 0) forcedArmored++;
      if (rollEnemyArmor('magma_tortie', 25, true, false, 6000, { actNumber: 3, forceArmor: true, rng: armRng }) > 0) forcedArmored++;
      if (rollEnemyArmor('boss_ignis', 30, false, false, 80000, { actNumber: 3, forceArmor: true, rng: armRng }) > 0) forcedArmored++;
      if (rollEnemyArmor('treasure_cat', 50, false, false, 50000, { actNumber: 5, forceArmor: true, rng: armRng }) > 0) catArmored++;
    }

    // 1e. Canonical Armor Shell size ratios (22% regular, 28% elite, 30% boss)
    const act3MobHp = getCanonicalEnemyHp('magma_lynx', 25, false, false);
    const act3MobArmor = getCanonicalEnemyArmor('magma_lynx', 25, false, false, act3MobHp, { actNumber: 3, forceArmor: true });
    const darkEliteHp = getCanonicalEnemyHp('void_tuxedo', 50, true, false);
    const darkEliteArmor = getCanonicalEnemyArmor('void_tuxedo', 50, true, false, darkEliteHp, { actNumber: 5, forceArmor: true });
    const darkBossHp = getCanonicalEnemyHp('boss_nyx_void', 50, false, false);
    const darkBossArmor = getCanonicalEnemyArmor('boss_nyx_void', 50, false, false, darkBossHp, { actNumber: 5, forceArmor: true });

    const armorSpawnOk =
      act12Armored === 0 &&
      act3RegChance > 0.15 &&
      act3RegChance < 0.40 &&
      act3EliteChance === 0 &&
      act3MiniChance === 0 &&
      act3BossChance === 0 &&
      act3RegRate >= 0.16 &&
      act3RegRate <= 0.34 &&
      act3SpecialArmored === 0 &&
      act4RegChance > 0 &&
      act4RegChance < 1 &&
      act4EliteChance > act4RegChance &&
      act4BossChance > 0 &&
      act4BossChance < 1 &&
      act4BossRolls >= 140 &&
      act4BossRolls <= 280 &&
      darkRegChance > act4RegChance &&
      darkHeavyChance > darkRegChance &&
      darkEliteChance > act4EliteChance &&
      darkEliteChance < 1 &&
      darkMiniChance === 1.0 &&
      darkBossChance === 1.0 &&
      darkMiniBossRolls === 200 &&
      darkEliteRolls >= 260 &&
      darkEliteRolls <= 400 &&
      bountyRegistered &&
      forcedArmored === 300 &&
      catArmored === 0 &&
      Math.abs(act3MobArmor / act3MobHp - 0.22) < 0.02 &&
      Math.abs(darkEliteArmor / darkEliteHp - 0.28) < 0.02 &&
      Math.abs(darkBossArmor / darkBossHp - 0.30) < 0.02;

    // 2. Piercing Tip capped at +2..+3 Pierce and scales armorShredMult monotonically; breaks armored Boss much faster
    const prc1 = createModuleItem('piercing_nose', 'standard', false, 1);
    const prc50 = createModuleItem('piercing_nose', 'ace', false, 50);
    const prc90 = createModuleItem('piercing_nose', 'mythic', false, 90);
    const pierceScaleOk =
      (prc1.pierceAdd ?? 0) === 2 &&
      (prc90.pierceAdd ?? 0) <= 3 &&
      (prc1.armorShredMult ?? 0) >= 0.74 &&
      (prc50.armorShredMult ?? 0) > (prc1.armorShredMult ?? 0) &&
      (prc90.armorShredMult ?? 0) > (prc50.armorShredMult ?? 0);

    const darkWpn = makeOpenWeapon('clockwork_rotary', 'ace', 5, 50);
    const barePlan = compileCastPlan(darkWpn, [
      createModuleItem('twin_barrel', 'ace', false, 50),
      createModuleItem('rivet_bolt', 'ace', false, 50),
      createModuleItem('on_hit_trigger', 'ace', false, 50),
      createModuleItem('heavy_brass', 'ace', false, 50),
      createModuleItem('rivet_bolt', 'ace', false, 50),
    ]);
    const piercePlan = compileCastPlan(darkWpn, [
      createModuleItem('piercing_nose', 'ace', false, 50),
      createModuleItem('rivet_bolt', 'ace', false, 50),
      createModuleItem('on_hit_trigger', 'ace', false, 50),
      createModuleItem('piercing_nose', 'ace', false, 50),
      createModuleItem('rivet_bolt', 'ace', false, 50),
    ]);
    const bareArm = evaluateArmoredTargetTtk(barePlan, darkWpn, darkBossHp, darkBossArmor);
    const pierceArm = evaluateArmoredTargetTtk(piercePlan, darkWpn, darkBossHp, darkBossArmor);
    const pierceArmorCombatOk =
      ENEMY_ARMOR_INTACT_DR === 0.22 &&
      ENEMY_ARMOR_BROKEN_VULN === 0.25 &&
      ENEMY_ARMOR_BROKEN_DURATION === 3.5 &&
      pierceArm.weightedArmorBonusMult >= 2.8 &&
      pierceArm.armorBreakSec < bareArm.armorBreakSec &&
      pierceArm.armorBreakDmgGainPct >= 18;

    // 3. Ricochet Rim starts very low on lifetime (+6%) and gently scales upward with iLvl, bounces capped <= 6
    const ric1 = createModuleItem('ricochet_rim', 'standard', false, 1);
    const ric45 = createModuleItem('ricochet_rim', 'ace', false, 45);
    const ric85 = createModuleItem('ricochet_rim', 'mythic', false, 85);
    const ricochetOk =
      (ric1.lifetimeMult ?? 1) >= 1.05 &&
      (ric1.lifetimeMult ?? 1) <= 1.08 &&
      (ric45.lifetimeMult ?? 1) > (ric1.lifetimeMult ?? 1) &&
      (ric85.lifetimeMult ?? 1) > (ric45.lifetimeMult ?? 1) &&
      (ric85.bounceAdd ?? 0) <= 6;

    // 4. Thermal Overpressure scales AoE & Burn bonus, lifts Fire builds strongly, and gives 0 free burn bonus to non-fire chains
    const ovp1 = createModuleItem('thermal_overpressure', 'standard', false, 1);
    const ovp50 = createModuleItem('thermal_overpressure', 'ace', false, 50);
    const fireWpn = makeOpenWeapon('brimstone_flak', 'ace', 3, 50);
    const flareBare = evaluateCastPlan(
      compileCastPlan(fireWpn, [createModuleItem('incendiary_flare', 'ace', false, 50), null, null]),
      fireWpn
    );
    const flareOvp = evaluateCastPlan(
      compileCastPlan(fireWpn, [
        createModuleItem('thermal_overpressure', 'ace', false, 50),
        createModuleItem('incendiary_flare', 'ace', false, 50),
        null,
      ]),
      fireWpn
    );
    const napBare = evaluateCastPlan(
      compileCastPlan(fireWpn, [createModuleItem('napalm_canister', 'ace', false, 50), null, null]),
      fireWpn
    );
    const napOvp = evaluateCastPlan(
      compileCastPlan(fireWpn, [
        createModuleItem('thermal_overpressure', 'ace', false, 50),
        createModuleItem('napalm_canister', 'ace', false, 50),
        null,
      ]),
      fireWpn
    );
    const rivetBare = evaluateCastPlan(
      compileCastPlan(fireWpn, [createModuleItem('rivet_bolt', 'ace', false, 50), null, null]),
      fireWpn
    );
    const rivetOvp = evaluateCastPlan(
      compileCastPlan(fireWpn, [
        createModuleItem('thermal_overpressure', 'ace', false, 50),
        createModuleItem('rivet_bolt', 'ace', false, 50),
        null,
      ]),
      fireWpn
    );
    const thermalOk =
      (ovp50.aoeMult ?? 1) > (ovp1.aoeMult ?? 1) &&
      (ovp50.burningBonusMult ?? 0) > (ovp1.burningBonusMult ?? 0) &&
      flareOvp.singleTargetDps > flareBare.singleTargetDps * 1.45 &&
      napOvp.swarmDps > napBare.swarmDps * 1.45 &&
      rivetOvp.singleTargetDps <= rivetBare.singleTargetDps;

    const ok = armorSpawnOk && pierceScaleOk && pierceArmorCombatOk && ricochetOk && thermalOk;
    results.push({
      name: 'Chance-Based Enemy Armor (Act 3 Regulars -> Dark), Ironclad Bounty, Piercing Shred, Thermal Overpressure & Ricochet Scaling',
      passed: ok,
      detail: `Act1-2=${act12Armored}/1200 · Act3Reg=${Math.round(act3RegRate * 100)}% (Spec=${act3SpecialArmored}/1200) · Act4Boss=${Math.round((act4BossRolls / 600) * 100)}% · DarkElite=${Math.round((darkEliteRolls / 600) * 100)}% · IroncladBounty=${forcedArmored}/300 (Cat=${catArmored}) · PRC(shred ${Math.round((prc1.armorShredMult ?? 0) * 100)}%→${Math.round((prc90.armorShredMult ?? 0) * 100)}%, break ${pierceArm.armorBreakSec}s vs ${bareArm.armorBreakSec}s) · RIC(life ${ric1.lifetimeMult}×→${ric85.lifetimeMult}×) · OVP(Flare +${Math.round((flareOvp.singleTargetDps / flareBare.singleTargetDps - 1) * 100)}% ST, Napalm +${Math.round((napOvp.swarmDps / napBare.swarmDps - 1) * 100)}% SW)`,
    });
  }

  // Assertion 48: Sawtooth + Ricochet + On-Bounce Cascade Stress Test & Buffed Outlier Payoff Verification
  {
    const wpn5 = makeOpenWeapon('valkyrie_seeker', 'ace', 5, 45);
    const wpn8 = makeOpenWeapon('clockwork_rotary', 'mythic', 8, 65);

    const evalChain = (wpn: WeaponItem, rar: Rarity, combo: string[]) =>
      evaluateCastPlan(
        compileCastPlan(wpn, buildOpenSlots(combo, rar, wpn.itemLevel)),
        wpn
      );

    // 1. Sawtooth + Ricochet + On-Bounce escalation ladder
    const sawBare5 = evalChain(wpn5, 'ace', ['sawtooth_disc', 'on_bounce_trigger', 'clockwork_mine']);
    const sawRic5 = evalChain(wpn5, 'ace', ['ricochet_rim', 'sawtooth_disc', 'on_bounce_trigger', 'clockwork_mine']);
    const sawMult5 = evalChain(wpn5, 'ace', ['tri_fan', 'ricochet_rim', 'sawtooth_disc', 'on_bounce_trigger', 'clockwork_mine']);
    const peerNonBounce5 = evalChain(wpn5, 'ace', ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'clockwork_mine']);

    const sawCascade8 = evalChain(wpn8, 'mythic', [
      'tri_fan',
      'ricochet_rim',
      'sawtooth_disc',
      'on_bounce_trigger',
      'sawtooth_disc',
      'on_bounce_trigger',
      'heavy_brass',
      'clockwork_mine',
    ]);
    const sawMaxCascade8 = evalChain(wpn8, 'mythic', [
      'tri_fan',
      'ricochet_rim',
      'sawtooth_disc',
      'on_bounce_trigger',
      'tri_fan',
      'sawtooth_disc',
      'on_bounce_trigger',
      'clockwork_mine',
    ]);

    // Ricochet + On-Bounce lifts Sawtooth meaningfully, 5s multicast bounce beats/rivals standard non-bounce Rivet->Mine,
    // and 8s double-bounce cascade scales explosively while still bounded by maxBounceTriggers=2 cap
    const sawBounceOk =
      sawRic5.singleTargetDps > sawBare5.singleTargetDps * 1.15 &&
      sawMult5.singleTargetDps > peerNonBounce5.singleTargetDps * 0.65 &&
      sawMult5.swarmDps > peerNonBounce5.swarmDps * 0.95 &&
      sawCascade8.singleTargetDps > sawMult5.singleTargetDps * 4 &&
      sawMaxCascade8.singleTargetDps > sawCascade8.singleTargetDps * 1.05;

    // 2. Verify buffed On Crit beats On Expire when investing in Deadeye Lens, while staying below On Hit at base Rivet crit
    const critBare = evalChain(wpn5, 'ace', ['rivet_bolt', 'on_crit_trigger', 'clockwork_mine']);
    const hitBare = evalChain(wpn5, 'ace', ['rivet_bolt', 'on_hit_trigger', 'clockwork_mine']);
    const critEngine = evalChain(wpn5, 'ace', ['deadeye_lens', 'deadeye_lens', 'rivet_bolt', 'on_crit_trigger', 'clockwork_mine']);
    const expEngine = evalChain(wpn5, 'ace', ['heavy_brass', 'heavy_brass', 'rivet_bolt', 'on_expire_trigger', 'clockwork_mine']);
    const critBuffOk =
      critBare.singleTargetDps < hitBare.singleTargetDps &&
      critEngine.singleTargetDps > expEngine.singleTargetDps * 0.9;

    // 3. Verify buffed Fire/Artillery/Control/Fork modules deliver real combo payoff
    const fireCombo5 = evalChain(wpn5, 'ace', ['thermal_overpressure', 'magma_mortar', 'on_expire_trigger', 'thermal_overpressure', 'napalm_canister']);
    const vtxCombo5 = evalChain(wpn5, 'ace', ['heavy_drift', 'magneto_snare', 'on_expire_trigger', 'heavy_drift', 'clockwork_mine']);
    const forkSwarm5 = evalChain(wpn5, 'ace', ['splitting_fork', 'tri_fan', 'rivet_bolt']);
    const noForkSwarm5 = evalChain(wpn5, 'ace', ['heavy_brass', 'tri_fan', 'rivet_bolt']);
    const buffsOk =
      fireCombo5.swarmDps > peerNonBounce5.swarmDps * 0.5 &&
      vtxCombo5.singleTargetDps > 1200 &&
      forkSwarm5.swarmDps > noForkSwarm5.swarmDps;

    const ok = sawBounceOk && critBuffOk && buffsOk;
    results.push({
      name: 'Sawtooth + Ricochet + On-Bounce Cascade Stress Test & Buffed Outlier Payoffs',
      passed: ok,
      detail: `SAW+RIC+BNC 5s(${sawMult5.singleTargetDps} ST / ${sawMult5.swarmDps} SW vs Peer ${peerNonBounce5.singleTargetDps}/${peerNonBounce5.swarmDps}) · 8sCascade=${sawCascade8.singleTargetDps} ST (${sawCascade8.projectilesPerSec}/s) · 8sMax=${sawMaxCascade8.singleTargetDps} ST (${sawMaxCascade8.projectilesPerSec}/s) · CritEng=${critEngine.singleTargetDps} vs Exp=${expEngine.singleTargetDps} · FireSW=${fireCombo5.swarmDps} · VtxST=${vtxCombo5.singleTargetDps} · ForkSW=${forkSwarm5.swarmDps}>HVY=${noForkSwarm5.swarmDps}`,
    });
  }

  // Assertion 49: v1.11.0 Balance Pass — Sub-1.0× Multicast Ceiling, Sniper Choke Trim,
  // Flak+Pierce Additive Swarm Splash, Trigger Viability & Upward Bounty Build-Scaling
  {
    // 1. Multicasts scale monotonically with iLvl & rarity but strictly stay < 1.0× (never invert into additive damage buffs)
    const dsL1 = createModuleItem('twin_barrel', 'standard', false, 1);
    const dsL65 = createModuleItem('twin_barrel', 'ace', false, 65);
    const dsL90 = createModuleItem('twin_barrel', 'mythic', false, 90);
    const tfL1 = createModuleItem('tri_fan', 'standard', false, 1);
    const tfL65 = createModuleItem('tri_fan', 'ace', false, 65);
    const tfL90 = createModuleItem('tri_fan', 'mythic', false, 90);
    const novaL90 = createModuleItem('brass_nova', 'mythic', false, 90);
    const multicastCeilingOk =
      (dsL1.damageMult ?? 1) < (dsL65.damageMult ?? 0) &&
      (dsL65.damageMult ?? 1) < (dsL90.damageMult ?? 0) &&
      (dsL90.damageMult ?? 1) < 0.95 &&
      (tfL1.damageMult ?? 1) < (tfL65.damageMult ?? 0) &&
      (tfL65.damageMult ?? 1) < (tfL90.damageMult ?? 0) &&
      (tfL90.damageMult ?? 1) < 0.85 &&
      (novaL90.damageMult ?? 1) < 0.6;

    // 2. Stacking 3× + 2× stays strictly penalized (< 0.75× per projectile) instead of flipping > 1.0×
    const spit65 = makeOpenWeapon('spitfire_repeater', 'ace', 9, 65);
    const stackPlan = compileCastPlan(
      spit65,
      buildOpenSlots(['tri_fan', 'twin_barrel', 'flak_canister'], 'ace', 65)
    );
    const stackMult = stackPlan.blocks[0]?.chainDamageMult ?? 99;
    const stackBoundedOk = stackMult > 0.55 && stackMult < 0.75;

    // 3. Sniper Choke trimmed below Heavy Shot on raw damage multiplier
    const chk65 = createModuleItem('sniper_choke', 'ace', false, 65);
    const hvy65 = createModuleItem('heavy_brass', 'ace', false, 65);
    const chokeTrimOk =
      (chk65.damageMult ?? 9) < (hvy65.damageMult ?? 0) &&
      (chk65.cooldownDelta ?? 0) >= 0.015;

    // 4. Flak + Piercing Tip Swarm DPS stays additive with pierce (not multiplying splash × pierceTargets)
    const flakBare = evaluateCastPlan(
      compileCastPlan(spit65, buildOpenSlots(['flak_canister'], 'ace', 65)),
      spit65
    );
    const flakPierce = evaluateCastPlan(
      compileCastPlan(spit65, buildOpenSlots(['piercing_nose', 'flak_canister'], 'ace', 65)),
      spit65
    );
    const flakPierceRatio = flakPierce.swarmDps / Math.max(1, flakBare.swarmDps);
    const flakSwarmBoundedOk = flakPierceRatio > 1.05 && flakPierceRatio < 1.85;

    // 5. All-tier Bounty scaling: D(-12) < C(-6) < B(-2) < A(+2) < S(+5) < S+(+8..+15)
    //    AND decoupled Defense Attack scaling (D:-8, C:-5, B:-2, A:0, S:+2, S+:+4)
    //    AND catapulting loot ABOVE frontierLevel for every tier including D & C (monotonically rising).
    const bD = computeBountyScaling(25, 'D', 0.5, 'D');
    const bC = computeBountyScaling(25, 'C', 0.75, 'C');
    const bB = computeBountyScaling(25, 'B', 1.0, 'B');
    const bA = computeBountyScaling(25, 'A', 1.5, 'B');
    const bS = computeBountyScaling(25, 'S', 2.2, 'B');
    const bSPlusGlass = computeBountyScaling(25, 'S+', 4.4, 'B');
    const bSPlusTank = computeBountyScaling(25, 'S+', 4.4, 'S+');
    const bCap = computeBountyScaling(50, 'S+', 6.0, 'S+');
    const bountyScalingOk =
      bD.enemyLevel === 43 &&
      bD.enemyAttackLevel === 53 &&
      bC.enemyLevel === 51 &&
      bC.enemyAttackLevel === 58 &&
      bB.enemyLevel === 63 &&
      bB.enemyAttackLevel === 63 &&
      bA.enemyLevel === 67 &&
      bA.enemyAttackLevel === 63 &&
      bS.enemyLevel === 70 &&
      bS.enemyAttackLevel === 63 &&
      bSPlusGlass.enemyLevel >= 73 &&
      bSPlusGlass.enemyLevel <= 80 &&
      bSPlusGlass.enemyAttackLevel === 63 &&
      bSPlusTank.enemyLevel === bSPlusGlass.enemyLevel &&
      bSPlusTank.enemyAttackLevel === 69 &&
      // Catapult guarantee: EVERY tier (including D and C) rolls above frontierLevel, rising monotonically
      bD.lootMinIlvl >= bD.frontierLevel &&
      bD.lootMaxIlvl >= bD.frontierLevel + 3 &&
      bD.finaleChaseMax >= bD.frontierLevel + 5 &&
      bC.finaleChaseMax > bD.finaleChaseMax &&
      bB.finaleChaseMax > bC.finaleChaseMax &&
      bA.finaleChaseMax >= bB.finaleChaseMax &&
      bS.finaleChaseMax >= bA.finaleChaseMax &&
      bSPlusGlass.lootMaxIlvl <= bSPlusGlass.frontierLevel + 6 &&
      bCap.enemyLevel <= BOUNTY_MAX_ENEMY_LEVEL &&
      bCap.enemyAttackLevel <= BOUNTY_MAX_ENEMY_LEVEL &&
      bCap.lootMaxIlvl <= BOUNTY_MAX_ILVL_CAP &&
      bCap.finaleChaseMax <= BOUNTY_MAX_ILVL_CAP;

    const ok =
      multicastCeilingOk &&
      stackBoundedOk &&
      chokeTrimOk &&
      flakSwarmBoundedOk &&
      bountyScalingOk;
    results.push({
      name: 'v1.11.0+ Balance Pass: Sub-1.0× Multicast Ceiling, Choke Trim, Flak+Pierce Swarm & Decoupled Bounty HP/Atk Scaling',
      passed: ok,
      detail: `DS(${dsL1.damageMult}→${dsL90.damageMult}) · TF(${tfL1.damageMult}→${tfL90.damageMult}) · 3×+2×=${stackMult}× · CHK(${chk65.damageMult}×)<HVY(${hvy65.damageMult}×) · FLK+PRC SW=${flakPierceRatio.toFixed(2)}× · Bounty@D25(HP D:${bD.enemyLevel}/B:${bB.enemyLevel}/A:${bA.enemyLevel}/S:${bS.enemyLevel}/S+:${bSPlusGlass.enemyLevel} · Atk B:${bSPlusGlass.enemyAttackLevel}/S+:${bSPlusTank.enemyAttackLevel}, cap:${bCap.enemyLevel}/${bCap.finaleChaseMax})`,
    });
  }

  // Assertion 50: v1.12.0 Session 9 Itemization Rework — Weapon Chassis Scaling, 4-Axis DR,
  // Endless Dark Calibration Lag (Acts 1–4 Exempt), and Pulse Relay + AoE Zone Procs
  {
    // 1. Weapon chassis +10/+20 iLvl in Endless Dark delivers >= +10% / >= +22% ST DPS (never drops),
    //    and locked-slot bonus is +3 Campaign / +4 Endless Dark.
    const w50 = makeOpenWeapon('sparkcoil_detonator', 'ace', 6, 50);
    const w60 = makeOpenWeapon('sparkcoil_detonator', 'ace', 6, 60);
    const w70 = makeOpenWeapon('sparkcoil_detonator', 'ace', 6, 70);
    const slots50 = buildOpenSlots(
      ['heavy_brass', 'deadeye_lens', 'twin_barrel', 'rivet_bolt', 'on_hit_trigger', 'arc_spark'],
      'ace',
      50
    );
    const dpsW50 = evaluateCastPlan(compileCastPlan(w50, slots50), w50).singleTargetDps;
    const dpsW60 = evaluateCastPlan(compileCastPlan(w60, slots50), w60).singleTargetDps;
    const dpsW70 = evaluateCastPlan(compileCastPlan(w70, slots50), w70).singleTargetDps;
    const w10Gain = dpsW60 / Math.max(1, dpsW50) - 1;
    const w20Gain = dpsW70 / Math.max(1, dpsW50) - 1;
    const lockedBonusOk =
      getLockedSlotIlvlBonus(10) === 3 &&
      getLockedSlotIlvlBonus(40) === 3 &&
      getLockedSlotIlvlBonus(41) === 4 &&
      getLockedSlotIlvlBonus(85) === 4;
    const chassisOk = w10Gain >= 0.1 && w20Gain > w10Gain && w20Gain >= 0.22 && lockedBonusOk;

    // 2. 4-Axis DR: additive stacked multicasts (2×+2×=3, 3×+2×=4), Crit DR, Trigger Depth 2–3 attenuation,
    //    and zero parent positive-damage double-dip into triggered child payloads.
    const rot60 = makeOpenWeapon('clockwork_rotary', 'ace', 8, 60);
    const m22 = compileCastPlan(rot60, buildOpenSlots(['twin_barrel', 'twin_barrel', 'rivet_bolt'], 'ace', 60));
    const m32 = compileCastPlan(rot60, buildOpenSlots(['tri_fan', 'twin_barrel', 'rivet_bolt'], 'ace', 60));
    const depthPlan = compileCastPlan(
      rot60,
      buildOpenSlots(
        ['rivet_bolt', 'on_hit_trigger', 'rivet_bolt', 'on_hit_trigger', 'rivet_bolt', 'on_hit_trigger', 'rivet_bolt'],
        'ace',
        60
      )
    );
    const d1Mult = depthPlan.blocks[0]?.triggers[0]?.damageMult ?? 0;
    const d2Mult = depthPlan.blocks[0]?.triggers[0]?.payload.triggers[0]?.damageMult ?? 0;
    const d3Mult = depthPlan.blocks[0]?.triggers[0]?.payload.triggers[0]?.payload.triggers[0]?.damageMult ?? 0;
    const bareTrigPlan = compileCastPlan(rot60, buildOpenSlots(['rivet_bolt', 'on_hit_trigger', 'clockwork_mine'], 'ace', 60));
    const hvyParentTrigPlan = compileCastPlan(
      rot60,
      buildOpenSlots(['heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'clockwork_mine'], 'ace', 60)
    );
    const noDoubleDipOk =
      bareTrigPlan.blocks[0]?.triggers[0]?.payload.damage ===
      hvyParentTrigPlan.blocks[0]?.triggers[0]?.payload.damage;
    const drOk =
      m22.blocks[0]?.count === 3 &&
      m32.blocks[0]?.count === 4 &&
      d1Mult > d2Mult &&
      d2Mult > d3Mult &&
      noDoubleDipOk;

    // 3. Endless Dark Calibration Lag: 100% inactive in Campaign Acts 1–4 (refIlvl <= 40),
    //    100% inactive within grace window, active + populates slotCalibrationLag beyond grace.
    const act4Lag = computeModuleCalibrationLag(1, 40);
    const graceLag = computeModuleCalibrationLag(75 - CALIBRATION_LAG_GRACE_ILVL, 75);
    const deepLag = computeModuleCalibrationLag(15, 75);
    const w75 = makeOpenWeapon('clockwork_rotary', 'ace', 6, 75);
    const lagPlan = compileCastPlan(w75, {
      0: createModuleItem('heavy_brass', 'standard', false, 15),
      1: createModuleItem('rivet_bolt', 'ace', false, 75),
    });
    const lagOk =
      CALIBRATION_LAG_START_ILVL === 41 &&
      act4Lag.efficiencyMult === 1 &&
      graceLag.efficiencyMult === 1 &&
      deepLag.efficiencyMult >= 0.55 &&
      deepLag.efficiencyMult < 0.7 &&
      Boolean(lagPlan.slotCalibrationLag[0]) &&
      lagPlan.slotCalibrationLag[0].efficiencyMult === deepLag.efficiencyMult;

    // 4. Pulse Relay (reworked fuse_timer_trigger) & AoE Zone On-Hit/On-Crit triggers lift DPS strictly
    const w55 = makeOpenWeapon('sparkcoil_detonator', 'ace', 6, 55);
    const bareNap = evaluateCastPlan(compileCastPlan(w55, buildOpenSlots(['napalm_canister'], 'ace', 55)), w55);
    const pulseNap = evaluateCastPlan(
      compileCastPlan(w55, buildOpenSlots(['napalm_canister', 'fuse_timer_trigger', 'arc_spark'], 'ace', 55)),
      w55
    );
    const hitNap = evaluateCastPlan(
      compileCastPlan(w55, buildOpenSlots(['napalm_canister', 'on_hit_trigger', 'arc_spark'], 'ace', 55)),
      w55
    );
    const pulseBp = MODULE_BLUEPRINTS.fuse_timer_trigger;
    const pulseAoeOk =
      pulseBp.name === 'Pulse Relay' &&
      pulseBp.shortCode === 'PLS→' &&
      (pulseBp.maxPulses ?? 0) >= 3 &&
      pulseNap.singleTargetDps > bareNap.singleTargetDps * 1.15 &&
      hitNap.singleTargetDps > bareNap.singleTargetDps * 1.1;

    const ok = chassisOk && drOk && lagOk && pulseAoeOk;
    results.push({
      name: 'v1.12.0 Session 9 Itemization Rework: Chassis Scaling, 4-Axis DR, Calibration Lag & Pulse Relay/AoE Procs',
      passed: ok,
      detail: `Wpn+10/+20=+${(w10Gain * 100).toFixed(1)}%/+${(w20Gain * 100).toFixed(1)}% · Lock(+${getLockedSlotIlvlBonus(40)}/+${getLockedSlotIlvlBonus(41)}) · Stack(2+2=${m22.blocks[0]?.count},3+2=${m32.blocks[0]?.count}) · Depth(${d1Mult}→${d2Mult}→${d3Mult}) · NoDblDip=${noDoubleDipOk} · Lag(A4=${act4Lag.efficiencyMult},G=${graceLag.efficiencyMult},ED=${deepLag.efficiencyMult}) · PulseNap=${pulseNap.singleTargetDps}>Bare=${bareNap.singleTargetDps}`,
    });
  }

  // Assertion 51: v1.15.0 Session 12A — Specialized Weapon Chassis Heavy Calibration,
  // Strict Max-1 Socket Punch, 3×4/4×4 Defense Bulkhead Caps, & Final Maw Shard Economy
  {
    // 1. Heavy Beam-Search Specialized Chassis Calibration at iLvl 90 Ace
    //    Runs the production combinatorial optimizer on Standard 9-Slot vs all 4 Specialized Chassis
    //    so broken 10-slot or 5-slot outliers are caught mathematically (not just handpicked builds!).
    const findPeak = (archId: string, slots: number) => {
      const wpn = makeOpenWeapon(archId, 'ace', slots, 90);
      const pool = sweepBeamSearch(wpn, 'ace', slots, 36);
      const bestSt = [...pool].sort(
        (a, b) => b.metrics.singleTargetDps - a.metrics.singleTargetDps
      )[0];
      const bestSw = [...pool].sort((a, b) => b.metrics.swarmDps - a.metrics.swarmDps)[0];
      return { bestSt, bestSw };
    };

    const std9 = findPeak('clockwork_rotary', 9);
    const pocket5 = findPeak('compact_powerhouse', 5);
    const thermal9 = findPeak('thermal_igniter', 9);
    const blast9 = findPeak('blast_broadhead', 9);
    const tenBore10 = findPeak('heavy_ten_bore', 10);

    const evalSeqOnChassis = (archId: string, slots: number, seq: string[]) => {
      const wpn = makeOpenWeapon(archId, 'ace', slots, 90);
      const openSlots = buildOpenSlots(seq, 'ace', 90);
      return evaluateCastPlan(compileCastPlan(wpn, openSlots), wpn, 90);
    };

    const stdPeakSt = std9.bestSt.metrics.singleTargetDps;
    const stdPeakSw = std9.bestSw.metrics.swarmDps;
    const stdSeq = std9.bestSt.archetypes;

    const thermalPeakSt = Math.max(
      thermal9.bestSt.metrics.singleTargetDps,
      evalSeqOnChassis('thermal_igniter', 9, stdSeq).singleTargetDps
    );
    const blastPeakSt = Math.max(
      blast9.bestSt.metrics.singleTargetDps,
      evalSeqOnChassis('blast_broadhead', 9, stdSeq).singleTargetDps
    );
    const blastPeakSw = Math.max(
      blast9.bestSw.metrics.swarmDps,
      evalSeqOnChassis('blast_broadhead', 9, std9.bestSw.archetypes).swarmDps
    );
    const tenBorePeakSt = Math.max(
      tenBore10.bestSt.metrics.singleTargetDps,
      evalSeqOnChassis('heavy_ten_bore', 10, [
        ...stdSeq.slice(0, -1),
        'heavy_brass',
        stdSeq[stdSeq.length - 1],
      ]).singleTargetDps
    );

    const pocketRatio = pocket5.bestSt.metrics.singleTargetDps / Math.max(1, stdPeakSt);
    const thermalRatio = thermalPeakSt / Math.max(1, stdPeakSt);
    const blastStRatio = blastPeakSt / Math.max(1, stdPeakSt);
    const blastSwRatio = blastPeakSw / Math.max(1, stdPeakSw);
    const tenBoreRatio = tenBorePeakSt / Math.max(1, stdPeakSt);

    // Maw Specialized Chassis gate: 9–10 slot Maw frames must be noticeably stronger
    // than Standard 9-Slot (>=1.10x in their specialty lane) without runaway steamrolling (<=1.45x).
    // Pocket Howitzer (5-slot compact cap) beats Standard 9-Slot on realistic 5-slot direct/D1 kits
    // while landing at 0.55x–1.45x against theoretical 9-slot D2 beam-search cascades.
    // See docs/decisions/0002-experimental-ordnance-and-maw-chassis-balance.md
    const chassisParityOk =
      pocketRatio >= 0.55 &&
      pocketRatio <= 1.45 &&
      thermalRatio >= 1.1 &&
      thermalRatio <= 1.45 &&
      (blastStRatio >= 1.1 || blastSwRatio >= 1.12) &&
      blastStRatio <= 1.45 &&
      blastSwRatio <= 1.45 &&
      tenBoreRatio >= 1.1 &&
      tenBoreRatio <= 1.45;

    // 2. Strict Max-1 Socket Punch & Per-Chassis Slot Caps (5 / 9 / 10)
    const wpn7 = makeOpenWeapon('clockwork_rotary', 'ace', 7, 90);
    const canPunch1 = validateOrbOnWeapon('add_socket', wpn7).valid;
    const wpn8Punched = applyAddSocketToWeapon(wpn7);
    const canPunch2 = validateOrbOnWeapon('add_socket', wpn8Punched).valid;
    const wpn9Std = makeOpenWeapon('clockwork_rotary', 'ace', 9, 90);
    const std9Blocked = !validateOrbOnWeapon('add_socket', wpn9Std).valid;
    const pocket4 = makeOpenWeapon('compact_powerhouse', 'ace', 4, 90);
    const pocket4Ok = validateOrbOnWeapon('add_socket', pocket4).valid;
    const pocket5Punched = applyAddSocketToWeapon(pocket4);
    const pocket5Blocked = !validateOrbOnWeapon('add_socket', pocket5Punched).valid;
    const tb9 = makeOpenWeapon('heavy_ten_bore', 'ace', 9, 90);
    const tb9Ok = validateOrbOnWeapon('add_socket', tb9).valid;
    const tb10Punched = applyAddSocketToWeapon(tb9);
    const tb10Blocked = !validateOrbOnWeapon('add_socket', tb10Punched).valid;
    const socketCapOk =
      canPunch1 &&
      wpn8Punched.totalSlots === 8 &&
      Boolean(wpn8Punched.socketPunched) &&
      !canPunch2 &&
      std9Blocked &&
      getWeaponMaxSlots(wpn9Std) === 9 &&
      pocket4Ok &&
      pocket5Punched.totalSlots === 5 &&
      pocket5Blocked &&
      tb9Ok &&
      tb10Punched.totalSlots === 10 &&
      tb10Blocked;

    // 3. 3×4 and 4×4 Defense Bulkhead Expansion (Coord Preservation + Strict <100% Cap Guardrail)
    const base3x3 = makeDefenseGrid(
      3,
      3,
      [
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
        { type: 'shield', synergyId: 'tri_phase_coil' },
        { type: 'armor', synergyId: 'bulkhead_core' },
        { type: 'hull', synergyId: 'cross_spar_anchor' },
        { type: 'shield', synergyId: 'capacitor_link' },
        { type: 'hull', synergyId: 'reinforced_frame' },
        { type: 'shield', synergyId: 'aegis_conductor' },
      ],
      'warden',
      90
    );
    const grown3x4 = resizeDefenseGridPreservingCoords(base3x3, 3, 4);
    const grown4x4 = resizeDefenseGridPreservingCoords(grown3x4, 4, 4);
    const coordsPreserved =
      grown3x4.rows === 3 &&
      grown3x4.cols === 4 &&
      grown4x4.rows === 4 &&
      grown4x4.cols === 4 &&
      grown4x4.cells[0]?.id === base3x3.cells[0]?.id &&
      grown4x4.cells[1 * 4 + 1]?.id === base3x3.cells[1 * 3 + 1]?.id &&
      grown4x4.cells[2 * 4 + 2]?.id === base3x3.cells[2 * 3 + 2]?.id;

    // Fill full 4x4 with Sky Warden iLvl 90 cubes + maxed Maw Bulkhead Refits and verify strict <100% caps
    const maxedMaw = createInitialMawProgress();
    maxedMaw.upgrades = {
      bulkhead_3x4: 1,
      bulkhead_4x4: 1,
      hull_plating: 10,
      aether_capacitor: 10,
      synergy_conduit: 5,
    };
    const maxedMawBonuses = compileMawUpgrades(maxedMaw);
    const full4x4 = makeDefenseGrid(
      4,
      4,
      [
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
        { type: 'shield', synergyId: 'tri_phase_coil' },
        { type: 'armor', synergyId: 'bulkhead_core' },
        { type: 'armor', synergyId: 'bulkhead_core' },
        { type: 'hull', synergyId: 'cross_spar_anchor' },
        { type: 'shield', synergyId: 'capacitor_link' },
        { type: 'evasion', synergyId: null },
        { type: 'hull', synergyId: 'reinforced_frame' },
        { type: 'shield', synergyId: 'aegis_conductor' },
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'hull', synergyId: 'reinforced_frame' },
        { type: 'shield', synergyId: 'aegis_conductor' },
      ],
      'warden',
      90
    );
    const prof3x3 = compileDefenseProfile(base3x3, []);
    const met3x3 = evaluateDefenseMetrics(prof3x3, 95, 90);
    const prof4x4 = compileDefenseProfile(full4x4, [], maxedMawBonuses);
    const met4x4 = evaluateDefenseMetrics(prof4x4, 95, 90);
    const defense4x4Ok =
      coordsPreserved &&
      met4x4.heavyEhp > met3x3.heavyEhp * 1.6 &&
      met4x4.swarmArmorMitPct < 95 &&
      met4x4.swarmEvadePct < 95 &&
      met4x4.heavyArmorMitPct < 95 &&
      met4x4.heavyEvadePct < 95;

    // 4. Maw Shard Economy, Super-Linear Scaling, Exponential Refit Pricing & Drop-Winch Gating
    const m1 = getMawDepthWaveShardPool(1);
    const m10 = getMawDepthWaveShardPool(10);
    const m20 = getMawDepthWaveShardPool(20);
    const boss5 = getMawBossShardJackpot(5);
    const costR0 = getMawUpgradeNextCost('breech_calibration', 0);
    const costR8 = getMawUpgradeNextCost('breech_calibration', 8);
    const winchGate0 = getMawUpgradeRequiredDepthForNextRank('drop_winch', 0);
    const winchGate1 = getMawUpgradeRequiredDepthForNextRank('drop_winch', 1);
    const winchGate2 = getMawUpgradeRequiredDepthForNextRank('drop_winch', 2);
    const economyOk =
      getMawShardDepthMultiplier(10) >= 3.5 &&
      m10 >= m1 * 3.5 &&
      m20 >= m1 * 14 &&
      boss5 >= getMawDepthWaveShardPool(5) * 4.5 &&
      costR8 >= costR0 * 50 &&
      winchGate0 === 10 &&
      winchGate1 === 15 &&
      winchGate2 === 20;

    const ok = chassisParityOk && socketCapOk && defense4x4Ok && economyOk;
    results.push({
      name: 'v1.15.0 Session 12A Final Maw: Specialized Chassis Beam-Search Parity (iLvl 90), Max-1 Socket Punch, 4×4 Defense Caps & Shard Economy',
      passed: ok,
      detail: `Std9=${stdPeakSt}(${std9.bestSt.label}) | Pocket5=${pocket5.bestSt.metrics.singleTargetDps}(${pocketRatio.toFixed(2)}×) · Thermal9=${thermal9.bestSt.metrics.singleTargetDps}(${thermalRatio.toFixed(2)}×) · Blast9=${blast9.bestSt.metrics.singleTargetDps}(${blastStRatio.toFixed(2)}× ST/${blastSwRatio.toFixed(2)}× SW) · TenBore10=${tenBore10.bestSt.metrics.singleTargetDps}(${tenBoreRatio.toFixed(2)}×) | Punch1/1=${socketCapOk} | 4×4EHP=${met4x4.heavyEhp}(3×3=${met3x3.heavyEhp}, ARM=${met4x4.swarmArmorMitPct}%, EVA=${met4x4.swarmEvadePct}%) | Shards(M1=${m1},M10=${m10},M20=${m20})`,
    });
  }

  // Assertion 52: Cross-Modifier Barrel Saturation & Multi-Stage Chain Ceiling Leadership
  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  {
    const wpn4 = makeOpenWeapon('clockwork_rotary', 'ace', 4, 25);
    const plan3Mod = compileCastPlan(
      wpn4,
      buildOpenSlots(['heavy_brass', 'rapid_breech', 'deadeye_lens', 'rivet_bolt'], 'ace', 25)
    );
    const noSatOn3 = Object.keys(plan3Mod.slotModifierSaturation).length === 0;

    const wpn7 = makeOpenWeapon('clockwork_rotary', 'ace', 7, 55);
    const direct7Slots = buildOpenSlots(
      ['rapid_breech', 'sniper_choke', 'heavy_drift', 'deadeye_lens', 'heavy_brass', 'tri_fan', 'rivet_bolt'],
      'ace',
      55
    );
    const planDirect7 = compileCastPlan(wpn7, direct7Slots);
    const satEntries = Object.values(planDirect7.slotModifierSaturation);
    const satMetadataOk =
      satEntries.length === 3 &&
      satEntries[0].ordinal === 4 &&
      Math.abs(satEntries[0].effectivenessMult - 0.8) < 0.001 &&
      satEntries[1].ordinal === 5 &&
      Math.abs(satEntries[1].effectivenessMult - 0.65) < 0.001 &&
      satEntries[2].ordinal === 6 &&
      Math.abs(satEntries[2].effectivenessMult - 0.5) < 0.001;

    const direct7Eval = evaluateCastPlan(planDirect7, wpn7, 55);
    const chain7Slots = buildOpenSlots(
      ['deadeye_lens', 'sniper_choke', 'tri_fan', 'rivet_bolt', 'on_crit_trigger', 'heavy_brass', 'clockwork_mine'],
      'ace',
      55
    );
    const chain7Eval = evaluateCastPlan(compileCastPlan(wpn7, chain7Slots), wpn7, 55);
    // Multi-stage trigger chain beats 6-mod direct stat-stick at the same 7-slot iLvl 55 budget while direct stays strong & viable
    const chainCeilingOk =
      direct7Eval.singleTargetDps > 7000 &&
      chain7Eval.singleTargetDps > direct7Eval.singleTargetDps * 1.1;

    // Nested D2 Pulse Relay stays capped at 2 pulses (preventing geometric 3x3/4x4 runaway)
    const wpn8 = makeOpenWeapon('clockwork_rotary', 'ace', 8, 55);
    const doublePulsePlan = compileCastPlan(
      wpn8,
      buildOpenSlots(
        ['napalm_canister', 'fuse_timer_trigger', 'magneto_snare', 'fuse_timer_trigger', 'heavy_brass', 'arc_spark', 'deadeye_lens', 'rapid_breech'],
        'ace',
        55
      )
    );
    const d1Pulses = doublePulsePlan.blocks[0]?.triggers[0]?.maxPulses ?? 0;
    const d2Pulses = doublePulsePlan.blocks[0]?.triggers[0]?.payload.triggers[0]?.maxPulses ?? 0;
    const nestedPulseOk = d1Pulses === 3 && d2Pulses === 2;

    const ok = noSatOn3 && satMetadataOk && chainCeilingOk && nestedPulseOk;
    results.push({
      name: 'Cross-Modifier Barrel Saturation (4th+ Mod), UI Telemetry & Multi-Stage Chain Ceiling',
      passed: ok,
      detail: `3ModSatCount=${Object.keys(plan3Mod.slotModifierSaturation).length} · 6ModSat=[${satEntries.map((s) => `#${s.ordinal}:${Math.round(s.effectivenessMult * 100)}%`).join(',')}] · Direct7=${direct7Eval.singleTargetDps} vs Chain7=${chain7Eval.singleTargetDps} (${(chain7Eval.singleTargetDps / Math.max(1, direct7Eval.singleTargetDps)).toFixed(2)}×) · PulseCap(D1=${d1Pulses},D2=${d2Pulses})`,
    });
  }

  // Assertion 53: v1.16.0 Session 12B The Eternal Light — Twin Endgame Spire (L-1..L-10 × Crown I-V),
  // 1-Slot Keystone Relics (13 Keystones), Rank 1-5 Awakening & Imprints, Cap Safety, & Unified Guidance
  {
    const slotCountOk = RELIC_SLOT_COUNT === 1 && ALL_RELIC_IDS.length === 13;
    const preEndgameDropZeroOk = BOSS_RELIC_DROP_CHANCE === 0;

    // Area level spans Lv 91 (Crown I L-1) -> Lv 140 (Crown V L-10), weapon slot cap stays invariant at 8
    const lvC1L1 = getEternalLightAreaLevel(1, 1);
    const lvC1L10 = getEternalLightAreaLevel(10, 1);
    const lvC5L10 = getEternalLightAreaLevel(10, 5);
    const spireLadderOk =
      ETERNAL_LIGHT_MAX_STAGE === 10 &&
      ETERNAL_LIGHT_CROWNS.length === 5 &&
      lvC1L1 === 91 &&
      lvC1L10 === 100 &&
      lvC5L10 === 140 &&
      STANDARD_MAX_WEAPON_SLOTS === 9 &&
      rollWeaponSlotCount('warden', 140) <= STANDARD_MAX_WEAPON_SLOTS;

    // Awakening Rank 1 -> 5 unlocks 2nd Imprint at Rank 4 and respects lock during reroll
    let r = createRelicItem('solar_astrolabe', { rank: 1 });
    const r1Ref = r;
    const r1Slots = r.imprints?.length ?? 0;
    r = awakenRelicItem(awakenRelicItem(awakenRelicItem(r))); // Rank 4
    const r4Slots = r.imprints?.length ?? 0;
    const lockedId = r.imprints?.[0]?.id ?? null;
    const lockedKey = r.imprints?.[0]?.statKey;
    const etchRes = etchRelicImprints(r, lockedId);
    const lockPreserved =
      etchRes.cost === RELIC_IMPRINT_LOCKED_REROLL_COST &&
      etchRes.relic.imprints?.[0]?.statKey === lockedKey;
    const r5 = awakenRelicItem(etchRes.relic); // Rank 5
    const awakeningOk =
      r1Slots === 1 &&
      r4Slots === 2 &&
      getRelicImprintSlotCount(5) === 2 &&
      r5.rank === 5 &&
      lockPreserved;

    // Solar Seal economy escalates cleanly across Crown I -> V (1.0x -> 5.2x) and awakening costs scale monotonically
    const sealsC1L10 = getEternalLightStageSealReward(10, 1, false);
    const sealsC5L10 = getEternalLightStageSealReward(10, 5, false);
    const sealEconomyOk =
      sealsC1L10.totalSeals > 0 &&
      sealsC5L10.totalSeals >= sealsC1L10.totalSeals * 4.5 &&
      getEternalLightCrownMeta(5).sealMult === 5.2 &&
      (getNextRelicAwakeningCost(1) ?? 0) > 0 &&
      (getNextRelicAwakeningCost(4) ?? 0) > (getNextRelicAwakeningCost(1) ?? 0) &&
      getNextRelicAwakeningCost(5) === null &&
      RELIC_IMPRINT_REROLL_COST === 95 &&
      RELIC_IMPRINT_LOCKED_REROLL_COST === 190 &&
      getRelicSalvageSeals(r1Ref) >= 100 &&
      getRelicSalvageSeals(r5) > getRelicSalvageSeals(r1Ref);

    // Cap safety: Rank 5 Keystone Relic + 4×4 Mythic iLvl 140 Defense Bulkhead stays strictly below 100% Armor/Evasion/DR
    const maxArm4x4 = makeDefenseGrid(
      4,
      4,
      Array.from({ length: 16 }, () => ({ type: 'armor' as const, synergyId: 'riveted_seam' as const })),
      'mythic',
      140
    );
    const maxEva4x4 = makeDefenseGrid(
      4,
      4,
      Array.from({ length: 16 }, () => ({ type: 'evasion' as const, synergyId: 'wingtip_slipstream' as const })),
      'mythic',
      140
    );
    const r5Bulwark = createRelicItem('ironclad_bulwark', { rank: 5 });
    const r5Ghost = createRelicItem('ghostwing_gyro', { rank: 5 });
    const r5Astrolabe = createRelicItem('solar_astrolabe', { rank: 5 });
    const r5Refractor = createRelicItem('cathedral_refractor', { rank: 5 });
    const profArm = compileDefenseProfile(maxArm4x4, [r5Bulwark]);
    const profEva = compileDefenseProfile(maxEva4x4, [r5Ghost]);
    const profAst = compileDefenseProfile(maxArm4x4, [r5Astrolabe]);
    const profRef = compileDefenseProfile(maxEva4x4, [r5Refractor]);
    const metArm = evaluateDefenseMetrics(profArm, 140);
    const metEva = evaluateDefenseMetrics(profEva, 140);
    const capsSafeOk =
      metArm.swarmArmorMitPct <= 90 &&
      metEva.swarmEvadePct <= 85 &&
      profArm.armorCap <= 0.9 &&
      profEva.evasionCap <= 0.85 &&
      profAst.hasSolarAstrolabe &&
      profRef.hasCathedralRefractor;

    // Unified Build Clear Guidance fires only at >= 3 filled slots & swarmDps < singleTargetDps * 1.15
    const guidanceLow = evaluateBuildClearGuidance(5000, 5200, 4);
    const guidanceGood = evaluateBuildClearGuidance(5000, 7500, 4);
    const guidanceEarly = evaluateBuildClearGuidance(5000, 5000, 2);
    const guidanceOk =
      guidanceLow !== null &&
      guidanceGood === null &&
      guidanceEarly === null;

    const ok =
      slotCountOk &&
      preEndgameDropZeroOk &&
      spireLadderOk &&
      sealEconomyOk &&
      awakeningOk &&
      capsSafeOk &&
      guidanceOk;

    results.push({
      name: 'v1.16.0 Session 12B Eternal Light: 1-Slot Keystone Relics (13), Radiant Spire (Lv 91–140), Solar Seals & Cap Safety',
      passed: ok,
      detail: `Relics=${ALL_RELIC_IDS.length} (Slots=${RELIC_SLOT_COUNT}, PreDrop=${BOSS_RELIC_DROP_CHANCE}) · Spire(Lv${lvC1L1}→${lvC5L10}, WpnCap=${STANDARD_MAX_WEAPON_SLOTS}) · Seals(C1L10=${sealsC1L10.totalSeals}→C5L10=${sealsC5L10.totalSeals}) · Rank4Imprints=${r4Slots}/Lock=${lockPreserved} · R5Caps(ARM=${metArm.swarmArmorMitPct}%, EVA=${metEva.swarmEvadePct}%) · Guidance=${guidanceOk}`,
    });
  }

  // Assertion 54: Campaign vs Endless Dark Schematic arsenal (Phase 2) + Wingtip Pods & Elemental Synergies
  {
    const stdA1 = getUnlockedModuleIdsForAct(1);
    const stdA2 = getUnlockedModuleIdsForAct(2);
    const stdA3 = getUnlockedModuleIdsForAct(3);
    const stdA4 = getUnlockedModuleIdsForAct(4);
    const stdA5 = getUnlockedModuleIdsForAct(5);

    // Campaign teaches physical/Fire/Lightning; Ice, Acid and the advanced specialists are
    // Endless Dark Schematics (never in any Act pool). Cable-Cutter Bolas is cut.
    const schematicIds = SCHEMATICS.map((sd) => sd.archetypeId);
    const pacingOk =
      !ALL_MODULE_ARCHETYPES.includes('cable_bolas') &&
      stdA1.includes('corkscrew_rifling') &&
      stdA1.includes('arc_spark') &&
      !stdA1.includes('wingtip_pods') &&
      !stdA1.includes('ball_lightning') &&
      stdA2.includes('wingtip_pods') &&
      stdA2.includes('ball_lightning') &&
      stdA3.includes('thermite_jacket') &&
      stdA4.includes('static_coil') &&
      stdA4.includes('dive_siren') &&
      stdA4.includes('propwash_chaff') &&
      schematicIds.every((id) => !stdA5.includes(id)) &&
      stdA5.length === ALL_MODULE_ARCHETYPES.length - schematicIds.length &&
      getAllowedModuleIdsForAct(5, createAllOwnedSchematicProgress()).length ===
        ALL_MODULE_ARCHETYPES.length;

    // Wingtip Pods: wingtip spatial pattern, strict <1.0x high-iLvl ceiling, competitive ST/Swarm sidegrade vs Double Shot
    const wpn4 = makeOpenWeapon('clockwork_rotary', 'ace', 4, 45);
    const wtpLow = createModuleItem('wingtip_pods', 'standard', false, 1);
    const wtpHigh = createModuleItem('wingtip_pods', 'warden', false, 90);
    const wtpPlan = compileCastPlan(wpn4, {
      0: createModuleItem('wingtip_pods', 'ace', false, 45),
      1: createModuleItem('rivet_bolt', 'ace', false, 45),
    });
    const twinPlan = compileCastPlan(wpn4, {
      0: createModuleItem('twin_barrel', 'ace', false, 45),
      1: createModuleItem('rivet_bolt', 'ace', false, 45),
    });
    const wtpEval = evaluateCastPlan(wtpPlan, wpn4);
    const twinEval = evaluateCastPlan(twinPlan, wpn4);
    const wingtipOk =
      (wtpLow.damageMult ?? 1) < 1 &&
      (wtpHigh.damageMult ?? 1) < 0.95 &&
      (wtpHigh.damageMult ?? 0) > (wtpLow.damageMult ?? 0) &&
      wtpPlan.blocks[0]?.pattern === 'wingtip' &&
      wtpPlan.blocks[0]?.wingtipSpanPx === 34 &&
      wtpPlan.blocks[0]?.count === 2 &&
      wtpEval.singleTargetDps >= twinEval.singleTargetDps * 0.92 &&
      wtpEval.singleTargetDps <= twinEval.singleTargetDps * 1.25 &&
      wtpEval.swarmDps >= twinEval.swarmDps * 0.85 &&
      wtpEval.swarmDps <= twinEval.swarmDps * 1.15;

    // Cryo & Corrosive Elemental Synergies: Rime Primer + Hoarfrost -> On Shatter -> Glacial Pincers,
    // and Vitriol Coating + Alkahest Catalyst -> Blight-Wasp Swarmers
    const elemWpn = makeOpenWeapon('clockwork_rotary', 'ace', 5, 45);
    const cryoPlan = compileCastPlan(elemWpn, {
      0: createModuleItem('brittle_primer', 'ace', false, 45),
      1: createModuleItem('hoarfrost_needle', 'ace', false, 45),
      2: createModuleItem('on_shatter_trigger', 'ace', false, 45),
      3: createModuleItem('glacial_pincer', 'ace', false, 45),
    });
    const corrPlan = compileCastPlan(elemWpn, {
      0: createModuleItem('vitriol_coating', 'ace', false, 45),
      1: createModuleItem('alkahest_catalyst', 'ace', false, 45),
      2: createModuleItem('blight_wasp', 'ace', false, 45),
    });
    const cryoEval = evaluateCastPlan(cryoPlan, elemWpn);
    const corrEval = evaluateCastPlan(corrPlan, elemWpn);
    const elemOk =
      cryoPlan.blocks[0].rimeStacksOnHit >= 2 &&
      cryoPlan.blocks[0].triggers[0]?.event === 'onShatter' &&
      cryoEval.singleTargetDps > 0 &&
      cryoEval.swarmDps > 0 &&
      corrPlan.blocks[0].corrosiveStacksOnHit >= 2 &&
      corrPlan.blocks[0].corrosiveTickSpeedMult > 0.25 &&
      corrEval.singleTargetDps > 0 &&
      corrEval.swarmDps > 0;

    const voltPlan = compileCastPlan(elemWpn, {
      0: createModuleItem('deadeye_lens', 'ace', false, 45),
      1: createModuleItem('static_coil', 'ace', false, 45),
      2: createModuleItem('ball_lightning', 'ace', false, 45),
    });
    const voltEval = evaluateCastPlan(voltPlan, elemWpn);
    const voltOk =
      voltPlan.blocks[0].projectileType === 'ball_lightning' &&
      voltPlan.blocks[0].chargeOnHit >= 1 &&
      voltEval.singleTargetDps > 0 &&
      voltEval.swarmDps > 0;

    const ok = pacingOk && wingtipOk && elemOk && voltOk;
    results.push({
      name: 'Campaign Act 1–4 Unlocks + Endless Dark Schematic Arsenal (Bolas cut) & Cryo/Volt/Corrosive Synergies',
      passed: ok,
      detail: `Acts=[${stdA1.length},${stdA2.length},${stdA3.length},${stdA4.length},${stdA5.length}] (Total=${ALL_MODULE_ARCHETYPES.length}, Schematics=${schematicIds.length}) · WTP(ceil=${wtpHigh.damageMult}, ST=${wtpEval.singleTargetDps} vs 2x=${twinEval.singleTargetDps}) · Cryo(ST=${cryoEval.singleTargetDps}/SW=${cryoEval.swarmDps}) · Volt(ST=${voltEval.singleTargetDps}/SW=${voltEval.swarmDps}) · Corr(ST=${corrEval.singleTargetDps}/SW=${corrEval.swarmDps})`,
    });
  }

  // Assertion 54b: Endless Dark Schematic pricing & pool gate (decision record 0012).
  // Live income is measured by `npm run scrip-audit`; this pins the static price model.
  {
    const clearRatios = SCHEMATICS.map(
      (sd) => getSchematicPrice(sd) / estimateEndlessScripPerClear(sd.tierDepth)
    );
    const ratioOk = clearRatios.every((r) => r >= 3 && r <= 4.5);
    const sortedPrices = [...SCHEMATICS]
      .sort((x, y) => x.tierDepth - y.tierDepth)
      .map((sd) => getSchematicPrice(sd));
    const monotonic = sortedPrices.every((p, i) => i === 0 || p >= sortedPrices[i - 1]);
    const gateOk =
      DEFAULT_DROP_MODULE_ARCHETYPES.every((id) => !SCHEMATIC_MODULE_IDS.has(id)) &&
      SCHEMATICS.every((sd) => MODULE_BLUEPRINTS[sd.archetypeId] !== undefined);
    results.push({
      name: 'Endless Dark Schematics: 3–4.5 clears per schematic, prices rise with depth, unowned never drop',
      passed: ratioOk && monotonic && gateOk,
      detail: `Clears=[${Math.min(...clearRatios).toFixed(2)}–${Math.max(...clearRatios).toFixed(2)}] · D-5=${sortedPrices[0]} → D-${SCHEMATICS[SCHEMATICS.length - 1].tierDepth}=${sortedPrices[sortedPrices.length - 1]} Scrip · Gate=${gateOk}`,
    });
  }

  // Assertion 55: Experimental Mythic Chase Drops (4 Unique-Per-Mythic Modules, Zero-Base Prism Conduit Cube,
  // 3 No-Drawback Mythic Weapons), Craft Orb Protections, Maw Bounty Escalation (No Orb Boost), & Zero-Currency Eternal Light Unlock
  {
    const anvil = createMythicModuleItem('anvil_breaker', 120);
    const ripple = createMythicModuleItem('ripple_feed', 120);
    const skewer = createMythicModuleItem('skewer_lance', 120);
    const resonant = createMythicModuleItem('resonant_relay', 120);

    const wpn5 = makeOpenWeapon('clockwork_rotary', 'warden', 5, 120);
    // Unique-Per-Mythic: 2 copies of Ripple-Feed flags slot 1 duplicate; 2 distinct Mythics have 0 duplicates
    const dupPlan = compileCastPlan(wpn5, {
      0: ripple,
      1: createMythicModuleItem('ripple_feed', 120),
      2: anvil,
    });
    const distinctPlan = compileCastPlan(wpn5, {
      0: ripple,
      1: skewer,
      2: anvil,
      3: resonant,
      4: createModuleItem('arc_spark', 'warden', false, 120),
    });
    const mythicModsOk =
      ALL_MYTHIC_MODULE_ASPECT_IDS.length === 4 &&
      anvil.rarity === 'mythic' &&
      (anvil.fractureBonusMult ?? 0) >= 0.12 &&
      (anvil.fractureDuration ?? 0) === 1.5 &&
      ripple.rarity === 'mythic' &&
      (ripple.rippleStaggerSec ?? 0) === 0.07 &&
      (ripple.damageMult ?? 0) >= 0.84 &&
      !ripple.homingAdd &&
      skewer.rarity === 'mythic' &&
      (skewer.pierceDamageRamp ?? 0) >= 0.14 &&
      (skewer.eliteBossBonusMult ?? 0) >= 0.16 &&
      resonant.rarity === 'mythic' &&
      (resonant.resonantStatusBonusMult ?? 0) >= 0.16 &&
      Boolean(dupPlan.duplicateMythicSlots?.[1]) &&
      Object.keys(distinctPlan.duplicateMythicSlots ?? {}).length === 0;

    // Prism Conduit Cube: 0 base stats, wildcard all-4 without breaking featherweight_edge, +60% adj synergy, Limit 1, <100% PoE caps
    const prism = createPrismConduitCube(120);
    const prism2 = createPrismConduitCube(120);
    const gridWithPrism: DefenseGridState = {
      rows: 3,
      cols: 3,
      cells: [
        createPowerCubeItem('evasion', 'warden', { synergyId: 'featherweight_edge', itemLevel: 120 }),
        prism,
        createPowerCubeItem('armor', 'warden', { synergyId: 'riveted_seam', itemLevel: 120 }),
        null,
        createPowerCubeItem('shield', 'warden', { synergyId: 'capacitor_link', itemLevel: 120 }),
        null,
        null,
        null,
        null,
      ],
    };
    const gridWithoutPrism: DefenseGridState = {
      rows: 3,
      cols: 3,
      cells: [
        gridWithPrism.cells[0],
        null,
        gridWithPrism.cells[2],
        null,
        gridWithPrism.cells[4],
        null,
        null,
        null,
        null,
      ],
    };
    const gridTwoPrisms: DefenseGridState = {
      ...gridWithPrism,
      cells: gridWithPrism.cells.map((c, idx) => (idx === 7 ? prism2 : c)),
    };
    const profWithPrism = compileDefenseProfile(gridWithPrism, []);
    const profNoPrism = compileDefenseProfile(gridWithoutPrism, []);
    const profTwoPrisms = compileDefenseProfile(gridTwoPrisms, []);
    // Maxed 4x4 cap safety check with Prism Conduit + R5 Relic
    const capGridArm = makeDefenseGrid(
      4,
      4,
      Array.from({ length: 16 }, () => ({ type: 'armor' as const, synergyId: 'riveted_seam' as const })),
      'mythic',
      140
    );
    capGridArm.cells[5] = createPrismConduitCube(140);
    const capProfArm = compileDefenseProfile(capGridArm, [createRelicItem('ironclad_bulwark', { rank: 5 })]);
    const capMetArm = evaluateDefenseMetrics(capProfArm, 140);
    const capGridEva = makeDefenseGrid(
      4,
      4,
      Array.from({ length: 16 }, () => ({ type: 'evasion' as const, synergyId: 'wingtip_slipstream' as const })),
      'mythic',
      140
    );
    capGridEva.cells[5] = createPrismConduitCube(140);
    const capProfEva = compileDefenseProfile(capGridEva, [createRelicItem('ghostwing_gyro', { rank: 5 })]);
    const capMetEva = evaluateDefenseMetrics(capProfEva, 140);

    const prismOk =
      PRISM_CONDUIT_SYNERGY_AMP === 0.6 &&
      prism.primaryValue === 0 &&
      prism.armorAdd === 0 &&
      prism.evasionAdd === 0 &&
      prism.shieldAdd === 0 &&
      prism.hullAdd === 0 &&
      prism.rarity === 'mythic' &&
      profWithPrism.cellSynergies[0]?.active === true && // featherweight_edge NOT broken by Prism Conduit!
      profWithPrism.cellSynergies[2]?.active === true && // riveted_seam ignited by Prism wildcard!
      profWithPrism.cellSynergies[4]?.active === true && // capacitor_link ignited by Prism wildcard!
      profWithPrism.cellMultipliers[2] > profNoPrism.cellMultipliers[2] &&
      profTwoPrisms.armor === profWithPrism.armor && // Limit 1 suppresses 2nd Prism Conduit!
      capMetArm.swarmArmorMitPct <= 90 &&
      capMetEva.swarmEvadePct <= 85;

    // 3 No-Drawback Mythic Weapon Chassis: strictly beat identical Warden chassis of same slots/iLvl
    const baseSlots = buildOpenSlots(
      ['twin_barrel', 'heavy_brass', 'deadeye_lens', 'rivet_bolt', 'on_hit_trigger', 'arc_spark'],
      'warden',
      120
    );
    const mythicWpnBetter = ALL_MYTHIC_WEAPON_ASPECT_IDS.every((aspectId) => {
      const mw = createMythicWeaponItem(aspectId, 120);
      const cleanMw: WeaponItem = { ...mw, totalSlots: 6, lockedSlots: {} };
      const wardenSameArch = makeOpenWeapon(mw.archetypeId, 'warden', 6, 120);
      const baseEv = evaluateCastPlan(compileCastPlan(wardenSameArch, baseSlots), wardenSameArch, 120);
      const ev = evaluateCastPlan(compileCastPlan(cleanMw, baseSlots), cleanMw, 120);
      return mw.rarity === 'mythic' && mw.mythicAspectId === aspectId && ev.singleTargetDps > baseEv.singleTargetDps;
    });

    // Craft Orb Protections & Zero Natural Mythic Leakage
    const orbUpgradeMythicBlocked = !validateOrbOnModule('upgrade_mod', anvil).valid;
    const rerolledMythic = applyRerollOrbToModule(anvil);
    const orbRerollPreservesMythic =
      rerolledMythic.rarity === 'mythic' && rerolledMythic.mythicAspectId === 'anvil_breaker';
    const orbPrismBlocked =
      !validateOrbOnPowerCube('upgrade_mod', prism).valid &&
      !validateOrbOnPowerCube('reroll_mod', prism).valid &&
      !validateOrbOnPowerCube('tune_cube_synergy', prism).valid;
    const zeroNaturalMythicOk = Object.values(SOURCE_RARITY_WEIGHTS).every((w) => w.mythic === 0);

    // Maw Bounty Escalation (bounty_escalation): depth M-5..M-50, boosts iLvl (96->140) & item rarity (+4%/rank), NEVER orbs
    const mawR0 = createInitialMawProgress();
    const mawR10 = {
      ...mawR0,
      bestClearedDepth: 50,
      eternalLightBreached: true,
      upgrades: { bounty_escalation: 10 },
    };
    const bonR0 = compileMawUpgrades(mawR0);
    const bonR10 = compileMawUpgrades(mawR10);
    const scBase = computeBountyScaling(50, 'S', undefined, 'S');
    const scR0 = computeBountyScaling(50, 'S', undefined, 'S', bonR0);
    const scR10 = computeBountyScaling(50, 'S', undefined, 'S', bonR10);
    const orbClearSame =
      getBountyClearOrbChance('double_boss', bonR10) ===
      getBountyClearOrbChance('double_boss', bonR0);
    const orbCombatSame =
      getBountyCombatOrbDropChance('boss', 'double_boss', bonR10) ===
      getBountyCombatOrbDropChance('boss', 'double_boss', bonR0);
    const bountyEscOk =
      getMawUpgradeRequiredDepthForNextRank('bounty_escalation', 0) === 5 &&
      getMawUpgradeRequiredDepthForNextRank('bounty_escalation', 9) === 50 &&
      getMawUpgradeNextCost('bounty_escalation', 0) === 160 &&
      getMawUpgradeNextCost('bounty_escalation', 5) > getMawUpgradeNextCost('bounty_escalation', 0) * 30 &&
      scR0.lootMaxIlvl === scBase.lootMaxIlvl &&
      scR0.lootMaxIlvl <= BOUNTY_MAX_ILVL_CAP &&
      scR10.lootMaxIlvl === BOUNTY_ESCALATED_MAX_ILVL_CAP &&
      scR10.enemyLevel > scR0.enemyLevel &&
      scR10.enemyLevel <= BOUNTY_ESCALATED_MAX_ENEMY_LEVEL &&
      scR10.wardenChanceBoost > scR0.wardenChanceBoost + 0.35 &&
      orbClearSame &&
      orbCombatSame;

    // Zero Currency Gate on Eternal Light: clearing Maw M-10 unlocks Eternal Light directly with 0 Shards spent on Celestial Compass
    const mawM10NoCompass = {
      ...createInitialMawProgress(),
      bestClearedDepth: 10,
      eternalLightBreached: true,
      upgrades: {},
    };
    const bonM10NoCompass = compileMawUpgrades(mawM10NoCompass);
    const zeroCurrencyGateOk =
      bonM10NoCompass.eternalLightGateReady === true &&
      isEternalLightUnlocked(bonM10NoCompass, createDefaultEternalLightProgress()) === true;

    const ok =
      mythicModsOk &&
      prismOk &&
      mythicWpnBetter &&
      orbUpgradeMythicBlocked &&
      orbRerollPreservesMythic &&
      orbPrismBlocked &&
      zeroNaturalMythicOk &&
      bountyEscOk &&
      zeroCurrencyGateOk;

    results.push({
      name: 'Experimental Mythics (4 Unique Mods · Prism Conduit · 3 Apex Weapons), Maw Bounty Escalation & Zero-Currency Boss Gates',
      passed: ok,
      detail: `Mods4=${mythicModsOk} · Prism(0base/+60%Adj/Limit1/ARM=${capMetArm.swarmArmorMitPct}%/EVA=${capMetEva.swarmEvadePct}%) · Weapons3=${mythicWpnBetter} · Orbs=${orbUpgradeMythicBlocked && orbRerollPreservesMythic && orbPrismBlocked} · BountyEsc(iLvl ${scR0.lootMaxIlvl}→${scR10.lootMaxIlvl}, Warden +${Math.round(scR0.wardenChanceBoost * 100)}%→+${Math.round(scR10.wardenChanceBoost * 100)}%) · FreeEternalLight=${zeroCurrencyGateOk}`,
    });
  }

  // Warrant Board v2 payout volume (BOUNTY_FORGE_WORKSHOP.md §4.3, D4.2): ~1.8 tools/clear at R1–3.
  {
    const mix: Partial<Record<BountyVariant, number>> = {};
    for (const id of ALL_FACTION_IDS) {
      for (const [v, w] of Object.entries(FACTIONS[id].variantWeights) as Array<[BountyVariant, number]>) {
        mix[v] = (mix[v] ?? 0) + w / (100 * ALL_FACTION_IDS.length);
      }
    }
    let legacy = 0;
    let v2r1 = 0;
    let v2r4 = 0;
    for (const [v, share] of Object.entries(mix) as Array<[BountyVariant, number]>) {
      legacy += share * estimateLegacyToolsPerClear(v);
      v2r1 += share * estimateV2ToolsPerClear(v, 1);
      v2r4 += share * estimateV2ToolsPerClear(v, 2);
    }
    results.push({
      name: 'Warrant Board v2 Payout Volume (Tools per Bounty Clear, analytic encounter model)',
      passed: v2r1 >= 1.65 && v2r1 <= 1.95 && v2r1 > legacy,
      detail: `Legacy=${legacy.toFixed(2)} · v2 R1–3=${v2r1.toFixed(2)} (target ~1.8) · v2 R4+ (2 advertised)=${v2r4.toFixed(2)}`,
    });
  }

  // Phase 4: Bounties across the endgame (BOUNTY_FORGE_WORKSHOP.md §8).
  {
    const mix: Partial<Record<BountyVariant, number>> = {};
    for (const id of ALL_FACTION_IDS) {
      for (const [v, w] of Object.entries(FACTIONS[id].variantWeights) as Array<[BountyVariant, number]>) {
        mix[v] = (mix[v] ?? 0) + w / (100 * ALL_FACTION_IDS.length);
      }
    }
    const perPillar = (['dark', 'maw', 'light'] as const).map((pillar) => {
      let v = 0;
      for (const [variant, share] of Object.entries(mix) as Array<[BountyVariant, number]>) {
        v += share * estimateV2ToolsPerClear(variant, 1, undefined, pillar);
      }
      return { pillar, v };
    });
    results.push({
      name: 'Endgame Bounties: Tools per Clear by Pillar (encounter model re-checked per pillar)',
      passed: perPillar.every((p) => p.v >= 1.55 && p.v <= 2.0),
      detail: perPillar.map((p) => `${p.pillar}=${p.v.toFixed(2)}`).join(' · '),
    });

    const maw = estimateMawShardBand();
    const light = estimateLightSealBand();
    const a = ENDGAME_ECONOMY_ASSUMPTIONS;
    const inBand = (u: number) => u >= ENDGAME_CURRENCY_BAND.min && u <= ENDGAME_CURRENCY_BAND.max;
    console.log(
      `[endgame-band] assumptions: A-tier clear rate ${a.contractClearRate * 100}% · Maw M-${a.maw.startDepth}→M-${a.maw.endDepth}, taunt ${a.maw.tauntTier}, Shard Yield ×${a.maw.shardYieldMult}, run ${maw.runSec}s, contract ${a.maw.contractSec}s · Light Crown ${a.light.crown} L-1..L-9 rotation, run ${light.runSec}s, contract ${a.light.contractSec}s`
    );
    results.push({
      name: 'Endgame Bounties: Abyssal Shards/hour with vs without Bounties (A-tier, band 15–25%)',
      passed: inBand(maw.uplift),
      detail: `without=${Math.round(maw.hourlyWithout)}/h · with=${Math.round(maw.hourlyWith)}/h · +${(maw.uplift * 100).toFixed(1)}% · writs/run=${maw.writsPerRun.toFixed(2)} · +${Math.round(maw.extrasPerContract)} Shards/contract (×${MAW_CONTRACT_SHARD_MULT} jackpot; spec 1.5× → ${(estimateMawShardBand(1.5).uplift * 100).toFixed(1)}%)`,
    });
    results.push({
      name: 'Endgame Bounties: Solar Seals/hour with vs without Bounties (A-tier, band 15–25%)',
      passed: inBand(light.uplift),
      detail: `without=${Math.round(light.hourlyWithout)}/h · with=${Math.round(light.hourlyWith)}/h · +${(light.uplift * 100).toFixed(1)}% · writs/run=${light.writsPerRun.toFixed(3)} · +${Math.round(light.extrasPerContract)} Seals/contract (×${LIGHT_CONTRACT_SEAL_MULT} stage Seals; spec 1× → ${(estimateLightSealBand(1).uplift * 100).toFixed(1)}%)`,
    });

    // Scaling ceilings per pillar.
    const overclock = { ...compileMawUpgrades({ ...createInitialMawProgress(), upgrades: { bounty_escalation: 10 } }) };
    const light140 = computeBountyScalingForFrontier({ frontierLevel: 140, pillar: 'light' }, 'S+', 4.4, 'S+', overclock);
    const maw105 = computeBountyScalingForFrontier({ frontierLevel: 105, pillar: 'maw' }, 'A', 1.5, 'B');
    results.push({
      name: 'Endgame Bounties: Pillar Scaling Ceilings (loot ≤140, enemies ≤148, tier deltas kept)',
      passed:
        light140.lootMaxIlvl <= 140 &&
        light140.finaleChaseMax <= 140 &&
        light140.enemyLevel <= 148 &&
        maw105.enemyLevel === 107 &&
        maw105.lootMaxIlvl === 110,
      detail: `Light140 S+ overclock: loot ${light140.lootMinIlvl}–${light140.lootMaxIlvl} (chase ${light140.finaleChaseMax}), enemy ${light140.enemyLevel}/${light140.enemyAttackLevel} · Maw M-15 A-tier: enemy ${maw105.enemyLevel}, loot ≤${maw105.lootMaxIlvl}`,
    });
  }

  return results;
}

interface EvaluatedDefenseBuild {
  label: string;
  itemLevel: number;
  profile: CompiledDefenseProfile;
  metrics: DefenseTierMetrics;
}

interface GridCellSpec {
  type: PowerCubeType;
  synergyId: CubeSynergyId | null;
}

function makeDefenseGrid(
  rows: number,
  cols: number,
  specs: Array<GridCellSpec | null>,
  rarity: Rarity,
  itemLevel = 3
): DefenseGridState {
  return {
    rows,
    cols,
    cells: specs.map((s) =>
      s
        ? createPowerCubeItem(s.type, rarity, {
            allowAffix: false,
            synergyId: s.synergyId,
            itemLevel,
          })
        : null
    ),
  };
}

function runDefenseBenchmarks(): EvaluatedDefenseBuild[] {
  const activeHybridCells: GridCellSpec[] = [
    { type: 'evasion', synergyId: 'wingtip_slipstream' },
    { type: 'armor', synergyId: 'riveted_seam' },
    { type: 'evasion', synergyId: 'wingtip_slipstream' },
    { type: 'shield', synergyId: 'tri_phase_coil' },
    { type: 'armor', synergyId: 'bulkhead_core' },
    { type: 'hull', synergyId: 'cross_spar_anchor' },
    { type: 'shield', synergyId: 'capacitor_link' },
    { type: 'hull', synergyId: 'reinforced_frame' },
    { type: 'shield', synergyId: 'aegis_conductor' },
  ];

  const specs: Array<{
    label: string;
    rarity: Rarity;
    itemLevel: number;
    cells: Array<GridCellSpec | null>;
    relics: RelicId[];
  }> = [
    {
      label: 'Zero-Start Baseline (0 Cubes · 0 Relics)',
      rarity: 'standard',
      itemLevel: 1,
      cells: Array(9).fill(null),
      relics: [],
    },
    {
      label: 'Unactivated 9-Cube Synergy Grid (Ace iLvl 25 · 0/9 Active)',
      rarity: 'ace',
      itemLevel: 25,
      cells: [
        { type: 'armor', synergyId: 'bulkhead_core' },
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
        { type: 'shield', synergyId: 'capacitor_link' },
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
        { type: 'evasion', synergyId: 'featherweight_edge' },
        { type: 'hull', synergyId: 'cross_spar_anchor' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'hull', synergyId: 'twin_keel_mount' },
        { type: 'shield', synergyId: 'capacitor_link' },
      ],
      relics: [],
    },
    {
      label: 'High-Output Plain Grid (9 Ace Plain iLvl 25 · 0 Relics)',
      rarity: 'ace',
      itemLevel: 25,
      cells: [
        { type: 'armor', synergyId: null },
        { type: 'evasion', synergyId: null },
        { type: 'shield', synergyId: null },
        { type: 'evasion', synergyId: null },
        { type: 'hull', synergyId: null },
        { type: 'armor', synergyId: null },
        { type: 'shield', synergyId: null },
        { type: 'armor', synergyId: null },
        { type: 'evasion', synergyId: null },
      ],
      relics: [],
    },
    {
      label: 'Activated Hybrid Synergy Grid (9 Ace iLvl 25 · 9/9 Active)',
      rarity: 'ace',
      itemLevel: 25,
      cells: activeHybridCells,
      relics: [],
    },
    {
      label: 'Synergy Master Tri-Core (9 Ace iLvl 25 · TriCore + Aegis + Baffle)',
      rarity: 'ace',
      itemLevel: 25,
      cells: activeHybridCells,
      relics: ['tricore_regulator', 'brass_aegis_fuse', 'trench_coat_baffle'],
    },
    {
      label: 'Pure Armor Ironclad (9 Ace ARM iLvl 25 · Bulwark + Baffle + Scarf)',
      rarity: 'ace',
      itemLevel: 25,
      cells: [
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'armor', synergyId: 'bulkhead_core' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'armor', synergyId: 'riveted_seam' },
      ],
      relics: ['ironclad_bulwark', 'trench_coat_baffle', 'aces_silk_scarf'],
    },
    {
      label: 'Evasion Ghostwing (6 EVA / 3 SHD Ace iLvl 25 · Ghostwing + Dynamo + Scarf)',
      rarity: 'ace',
      itemLevel: 25,
      cells: [
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
        { type: 'evasion', synergyId: 'drafting_pair' },
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
        { type: 'shield', synergyId: 'capacitor_link' },
        { type: 'shield', synergyId: 'aegis_conductor' },
        { type: 'shield', synergyId: 'capacitor_link' },
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
        { type: 'evasion', synergyId: 'featherweight_edge' },
        { type: 'evasion', synergyId: 'wingtip_slipstream' },
      ],
      relics: ['ghostwing_gyro', 'aether_dynamo', 'aces_silk_scarf'],
    },
    {
      label: 'Pure Shield Dynamo (9 Ace SHD iLvl 25 · Dynamo + Aegis + Siphon)',
      rarity: 'ace',
      itemLevel: 25,
      cells: [
        { type: 'shield', synergyId: 'capacitor_link' },
        { type: 'shield', synergyId: 'aegis_conductor' },
        { type: 'shield', synergyId: 'capacitor_link' },
        { type: 'shield', synergyId: 'aegis_conductor' },
        { type: 'shield', synergyId: 'aegis_conductor' },
        { type: 'shield', synergyId: 'aegis_conductor' },
        { type: 'shield', synergyId: 'capacitor_link' },
        { type: 'shield', synergyId: 'aegis_conductor' },
        { type: 'shield', synergyId: 'capacitor_link' },
      ],
      relics: ['aether_dynamo', 'brass_aegis_fuse', 'clockwork_siphon'],
    },
    {
      label: 'Hull Dreadnought (6 HUL / 3 ARM Ace iLvl 25 · Rivets + Baffle + Scarf)',
      rarity: 'ace',
      itemLevel: 25,
      cells: [
        { type: 'hull', synergyId: 'twin_keel_mount' },
        { type: 'hull', synergyId: 'reinforced_frame' },
        { type: 'hull', synergyId: 'twin_keel_mount' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'armor', synergyId: 'bulkhead_core' },
        { type: 'armor', synergyId: 'riveted_seam' },
        { type: 'hull', synergyId: 'twin_keel_mount' },
        { type: 'hull', synergyId: 'reinforced_frame' },
        { type: 'hull', synergyId: 'twin_keel_mount' },
      ],
      relics: ['dreadnought_rivets', 'trench_coat_baffle', 'aces_silk_scarf'],
    },
    {
      label: 'Endgame Legendary Synergy (9 Mythic iLvl 65 · TriCore + Aegis + Baffle)',
      rarity: 'mythic',
      itemLevel: 65,
      cells: activeHybridCells,
      relics: ['tricore_regulator', 'brass_aegis_fuse', 'trench_coat_baffle'],
    },
  ];

  return specs.map((s) => {
    const grid = makeDefenseGrid(3, 3, s.cells, s.rarity, s.itemLevel);
    const relics = s.relics.map((id) => createRelicItem(id));
    const profile = compileDefenseProfile(grid, relics);
    const metrics = evaluateDefenseMetrics(profile, 25, 30);
    return { label: s.label, itemLevel: s.itemLevel, profile, metrics };
  });
}

// ==================== 2. CURATED BENCHMARK MATRIX ====================

interface CuratedBenchmarkSpec {
  label: string;
  weaponArch: string;
  rarity: Rarity;
  itemLevel: number;
  slots: number;
  combo: string[];
}

function getCuratedBenchmarkSpecs(): CuratedBenchmarkSpec[] {
  return [
    {
      label: 'Starter 3s (iLvl 1) · Rivet → On-Hit → Arc',
      weaponArch: 'sopwith_rivet',
      rarity: 'standard',
      itemLevel: 1,
      slots: 3,
      combo: ['rivet_bolt', 'on_hit_trigger', 'arc_spark'],
    },
    {
      label: 'Early 3s (iLvl 1) · Twin + Heavy + Flak',
      weaponArch: 'sopwith_rivet',
      rarity: 'standard',
      itemLevel: 1,
      slots: 3,
      combo: ['twin_barrel', 'heavy_brass', 'flak_canister'],
    },
    {
      label: 'Early 3s (iLvl 1) · Flak → On-Kill → Flak',
      weaponArch: 'brimstone_flak',
      rarity: 'standard',
      itemLevel: 1,
      slots: 3,
      combo: ['flak_canister', 'on_kill_trigger', 'flak_canister'],
    },
    {
      label: 'Early 3s (iLvl 1) · Twin + Heavy + Napalm (Lane Denial)',
      weaponArch: 'brimstone_flak',
      rarity: 'standard',
      itemLevel: 1,
      slots: 3,
      combo: ['twin_barrel', 'heavy_brass', 'napalm_canister'],
    },
    {
      label: 'Early 3s (iLvl 1) · Rivet → 0.45s Fuse → Sawtooth',
      weaponArch: 'sopwith_rivet',
      rarity: 'standard',
      itemLevel: 1,
      slots: 3,
      combo: ['rivet_bolt', 'fuse_timer_trigger', 'sawtooth_disc'],
    },
    {
      label: 'Mid 4s (iLvl 25) · Homing + Tri-Fan + Arc',
      weaponArch: 'valkyrie_seeker',
      rarity: 'brass',
      itemLevel: 25,
      slots: 4,
      combo: ['whisker_seeker', 'tri_fan', 'heavy_brass', 'arc_spark'],
    },
    {
      label: 'Mid 5s (iLvl 45) · Heavy + Rivet → On-Hit → Twin + Flak',
      weaponArch: 'brimstone_flak',
      rarity: 'ace',
      itemLevel: 45,
      slots: 5,
      combo: ['heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'twin_barrel', 'flak_canister'],
    },
    {
      label: 'Mid 5s (iLvl 45) · Tri-Fan + Heavy + Napalm → On-Kill → Flare',
      weaponArch: 'brimstone_flak',
      rarity: 'ace',
      itemLevel: 45,
      slots: 5,
      combo: ['tri_fan', 'heavy_brass', 'napalm_canister', 'on_kill_trigger', 'incendiary_flare'],
    },
    {
      label: 'Mid 5s (iLvl 45) · Pierce + Sawtooth → On-Kill → Nova + Flare',
      weaponArch: 'sparkcoil_detonator',
      rarity: 'ace',
      itemLevel: 45,
      slots: 5,
      combo: ['piercing_nose', 'sawtooth_disc', 'on_kill_trigger', 'brass_nova', 'incendiary_flare'],
    },
    {
      label: 'Endgame 8s Boss (iLvl 65) · Heavy ×2 + Homing + Saw → Hit → Heavy + Twin + Flare',
      weaponArch: 'clockwork_rotary',
      rarity: 'mythic',
      itemLevel: 65,
      slots: 8,
      combo: [
        'heavy_brass',
        'heavy_brass',
        'whisker_seeker',
        'sawtooth_disc',
        'on_hit_trigger',
        'heavy_brass',
        'twin_barrel',
        'incendiary_flare',
      ],
    },
    {
      label: 'Endgame 8s Swarm (iLvl 65) · Rapid + Pierce + Twin + Flak → Kill → Nova + Heavy + Flare',
      weaponArch: 'clockwork_rotary',
      rarity: 'mythic',
      itemLevel: 65,
      slots: 8,
      combo: [
        'rapid_breech',
        'piercing_nose',
        'twin_barrel',
        'flak_canister',
        'on_kill_trigger',
        'brass_nova',
        'heavy_brass',
        'incendiary_flare',
      ],
    },
    {
      label: 'Mid 4s (iLvl 25) · Deadeye + Rivet → On-Crit → Sawtooth (Crit Sniper)',
      weaponArch: 'sopwith_rivet',
      rarity: 'brass',
      itemLevel: 25,
      slots: 4,
      combo: ['deadeye_lens', 'rivet_bolt', 'on_crit_trigger', 'sawtooth_disc'],
    },
    {
      label: 'Mid 4s (iLvl 25) · Choke + Tri-Fan + Gyro-Glaive (Return Cut)',
      weaponArch: 'valkyrie_seeker',
      rarity: 'brass',
      itemLevel: 25,
      slots: 4,
      combo: ['sniper_choke', 'tri_fan', 'heavy_brass', 'gyro_glaive'],
    },
    {
      label: 'Mid 5s (iLvl 45) · Drift + Magneto-Snare → On-Expire → Twin + Sky-Mine',
      weaponArch: 'brimstone_flak',
      rarity: 'ace',
      itemLevel: 45,
      slots: 5,
      combo: ['heavy_drift', 'magneto_snare', 'on_expire_trigger', 'twin_barrel', 'clockwork_mine'],
    },
    {
      label: 'Endgame 8s Stress (iLvl 65) · Nova + Arc → Hit → Nova + Arc → Hit → Saw',
      weaponArch: 'sparkcoil_detonator',
      rarity: 'mythic',
      itemLevel: 65,
      slots: 8,
      combo: [
        'brass_nova',
        'arc_spark',
        'on_hit_trigger',
        'brass_nova',
        'arc_spark',
        'on_hit_trigger',
        'tri_fan',
        'sawtooth_disc',
      ],
    },
    {
      label: 'Act 4 Signature 6s (iLvl 37) · Deadeye + Sawtooth → On-Bounce → Twin + Soul-Shard Lance',
      weaponArch: 'valkyrie_seeker',
      rarity: 'ace',
      itemLevel: 37,
      slots: 6,
      combo: [
        'deadeye_lens',
        'sawtooth_disc',
        'on_bounce_trigger',
        'heavy_brass',
        'twin_barrel',
        'soul_shard_lance',
      ],
    },
    {
      label: 'Pinnacle 10s Boss (iLvl 65) · Deadeye + Choke + Tri + Rivet → Crit → Heavy + Twin + Glaive → Expire → Saw',
      weaponArch: 'clockwork_rotary',
      rarity: 'mythic',
      itemLevel: 65,
      slots: 10,
      combo: [
        'deadeye_lens',
        'sniper_choke',
        'tri_fan',
        'rivet_bolt',
        'on_crit_trigger',
        'heavy_brass',
        'twin_barrel',
        'gyro_glaive',
        'on_expire_trigger',
        'sawtooth_disc',
      ],
    },
  ];
}

function runCuratedBenchmarks(): EvaluatedBuild[] {
  return getCuratedBenchmarkSpecs().map((s) =>
    evaluateArchetypeCombo(
      s.label,
      makeOpenWeapon(s.weaponArch, s.rarity, s.slots, s.itemLevel),
      s.combo,
      s.rarity,
      s.itemLevel
    )
  );
}

const PROGRESSION_STAGE_SPECS = [
  { wave: 'Stage 1-1', enemy: 'Tabby Scout (Act 1 Start)', lvl: 1, hp: getCanonicalEnemyHp('tabby_scout', 1), atkKind: 'tabby_pellet' as const, loadLabel: 'Starter 3s · Std iLvl 1', wArch: 'sopwith_rivet', rar: 'standard' as Rarity, slots: 3, iLvl: 1, combo: ['rivet_bolt', 'on_hit_trigger', 'arc_spark'], cubes: 0, relics: [] as RelicId[] },
  { wave: 'Stage 1-4', enemy: 'Baron von Whiskers (Act 1 Boss)', lvl: 10, hp: getCanonicalEnemyHp('boss_zeppelin', 10), atkKind: 'boss_heavy' as const, loadLabel: 'Act 1 3s · Brass iLvl 7', wArch: 'sopwith_rivet', rar: 'brass' as Rarity, slots: 3, iLvl: 7, combo: ['heavy_brass', 'piercing_nose', 'rivet_bolt'], cubes: 3, relics: [] as RelicId[] },
  { wave: 'Stage 2-4', enemy: 'Arachne von Silk (Act 2 Boss)', lvl: 20, hp: getCanonicalEnemyHp('boss_arachne', 20), atkKind: 'arachne_heavy' as const, loadLabel: 'Act 2 4s · Brass iLvl 17', wArch: 'galeforce_twin', rar: 'brass' as Rarity, slots: 4, iLvl: 17, combo: ['twin_barrel', 'rivet_bolt', 'on_hit_trigger', 'arc_spark'], cubes: 4, relics: [] as RelicId[] },
  { wave: 'Stage 3-4', enemy: 'Ignis von Vulcan (Act 3 Boss)', lvl: 30, hp: getCanonicalEnemyHp('boss_ignis', 30), atkKind: 'ignis_heavy' as const, loadLabel: 'Act 3 5s · Ace iLvl 27', wArch: 'brimstone_flak', rar: 'ace' as Rarity, slots: 5, iLvl: 27, combo: ['heavy_brass', 'magma_mortar', 'on_expire_trigger', 'thermal_overpressure', 'napalm_canister'], cubes: 6, relics: ['trench_coat_baffle', 'obsidian_core_mantle'] as RelicId[] },
  { wave: 'Stage 4-4', enemy: 'Lord Purr-dition (Act 4 Boss)', lvl: 40, hp: getCanonicalEnemyHp('boss_purrdition', 40), atkKind: 'purrdition_heavy' as const, loadLabel: 'Act 4 6s · Ace iLvl 37', wArch: 'valkyrie_seeker', rar: 'ace' as Rarity, slots: 6, iLvl: 37, combo: ['deadeye_lens', 'sawtooth_disc', 'on_bounce_trigger', 'heavy_brass', 'twin_barrel', 'soul_shard_lance'], cubes: 7, relics: ['trench_coat_baffle', 'crimson_soul_shard'] as RelicId[] },
  { wave: 'Stage 5-4', enemy: 'Baron Mk.2 (Act 5 Boss)', lvl: 50, hp: getCanonicalEnemyHp('boss_zeppelin', 50), atkKind: 'boss_heavy' as const, loadLabel: 'Act 5 8s · Leg iLvl 47', wArch: 'clockwork_rotary', rar: 'mythic' as Rarity, slots: 8, iLvl: 47, combo: ['heavy_brass', 'heavy_brass', 'whisker_seeker', 'sawtooth_disc', 'on_hit_trigger', 'heavy_brass', 'twin_barrel', 'incendiary_flare'], cubes: 9, relics: ['tricore_regulator', 'brass_aegis_fuse', 'trench_coat_baffle'] as RelicId[] },
];

// ==================== 3. COMBINATORIAL DISCOVERY SWEEPER ====================

function isLegalCompleteCombo(archetypes: string[]): boolean {
  const len = archetypes.length;
  if (len === 0) return false;
  // Last slot MUST be a projectile so zero slots are wasted
  if (MODULE_BLUEPRINTS[archetypes[len - 1]].kind !== 'projectile') return false;
  // First slot should not be a bare trigger
  if (MODULE_BLUEPRINTS[archetypes[0]].kind === 'trigger') return false;

  let depth = 0;
  for (let i = 0; i < len; i += 1) {
    const kind = MODULE_BLUEPRINTS[archetypes[i]].kind;
    if (kind === 'trigger') {
      // Trigger must immediately follow a projectile (never after another modifier/trigger)
      if (i === 0 || MODULE_BLUEPRINTS[archetypes[i - 1]].kind !== 'projectile') {
        return false;
      }
      depth += 1;
      if (depth > 3) return false;
    }
  }
  return true;
}

function sweepExhaustive3Slot(
  weapon: WeaponItem,
  rarity: Rarity
): EvaluatedBuild[] {
  const builds: EvaluatedBuild[] = [];
  const mods = ALL_MODULE_ARCHETYPES;

  for (const a of mods) {
    if (MODULE_BLUEPRINTS[a].kind === 'trigger') continue;
    for (const b of mods) {
      // Avoid order-duplicate modifier pairs at slots 0-1 (a,b vs b,a)
      const kindA = MODULE_BLUEPRINTS[a].kind;
      const kindB = MODULE_BLUEPRINTS[b].kind;
      if (
        (kindA === 'modifier' || kindA === 'multicast') &&
        (kindB === 'modifier' || kindB === 'multicast') &&
        b < a
      ) {
        continue;
      }
      if (kindB === 'trigger' && kindA !== 'projectile') continue;

      for (const c of mods) {
        if (MODULE_BLUEPRINTS[c].kind !== 'projectile') continue;
        const combo = [a, b, c];
        if (!isLegalCompleteCombo(combo)) continue;
        builds.push(
          evaluateArchetypeCombo(formatComboCodes(combo), weapon, combo, rarity)
        );
      }
    }
  }
  return builds;
}

/**
 * Beam-pruned combinatorial search for 5-slot and 8-slot chassis.
 * Grows valid left-to-right chains while keeping top Single-Target, top Swarm,
 * and diverse-archetype candidates at each step so broken synergies surface reliably.
 */
function sweepBeamSearch(
  weapon: WeaponItem,
  rarity: Rarity,
  targetSlots: number,
  beamWidth = 90
): EvaluatedBuild[] {
  const projectiles = ALL_MODULE_ARCHETYPES.filter(
    (id) => MODULE_BLUEPRINTS[id].kind === 'projectile'
  );
  const nonTriggers = ALL_MODULE_ARCHETYPES.filter(
    (id) => MODULE_BLUEPRINTS[id].kind !== 'trigger'
  );
  const triggers = ALL_MODULE_ARCHETYPES.filter(
    (id) => MODULE_BLUEPRINTS[id].kind === 'trigger'
  );

  // Prefix state: sequence of archetypes + current trigger depth
  let frontier: Array<{ seq: string[]; depth: number }> = nonTriggers.map((id) => ({
    seq: [id],
    depth: 0,
  }));

  for (let step = 1; step < targetSlots; step += 1) {
    const isLast = step === targetSlots - 1;
    const nextCandidates: Array<{ seq: string[]; depth: number }> = [];
    const seen = new Set<string>();

    for (const node of frontier) {
      const prevId = node.seq[node.seq.length - 1];
      const prevKind = MODULE_BLUEPRINTS[prevId].kind;

      let allowedNext: string[];
      if (isLast) {
        allowedNext = projectiles;
      } else if (prevKind === 'projectile' && node.depth < 3) {
        allowedNext = [...nonTriggers, ...triggers];
      } else {
        allowedNext = nonTriggers;
      }

      for (const nextId of allowedNext) {
        const nextKind = MODULE_BLUEPRINTS[nextId].kind;
        // Skip duplicate modifier permutations within the same modifier run
        if (
          (prevKind === 'modifier' || prevKind === 'multicast') &&
          (nextKind === 'modifier' || nextKind === 'multicast') &&
          nextId < prevId
        ) {
          continue;
        }
        const nextSeq = [...node.seq, nextId];
        const key = nextSeq.join('|');
        if (seen.has(key)) continue;
        seen.add(key);

        nextCandidates.push({
          seq: nextSeq,
          depth: nextKind === 'trigger' ? node.depth + 1 : node.depth,
        });
      }
    }

    if (isLast || nextCandidates.length <= beamWidth * 2) {
      frontier = nextCandidates;
      continue;
    }

    // Score partial prefixes across multi-archetype probes so crit/bounce/choke/multicast
    // prefixes aren't prematurely pruned by a single hardcoded Flak probe.
    const PREFIX_PROBES = ['rivet_bolt', 'flak_canister', 'arc_spark', 'sawtooth_disc'] as const;
    const scored = nextCandidates.map((cand) => {
      const tailKind = MODULE_BLUEPRINTS[cand.seq[cand.seq.length - 1]].kind;
      if (tailKind === 'projectile') {
        const probeWpn = makeOpenWeapon(weapon.archetypeId, rarity, cand.seq.length, weapon.itemLevel);
        const metrics = evaluateCastPlan(
          compileCastPlan(probeWpn, buildOpenSlots(cand.seq, rarity, weapon.itemLevel)),
          probeWpn
        );
        return { cand, st: metrics.singleTargetDps, sw: metrics.swarmDps };
      }
      let bestSt = 0;
      let bestSw = 0;
      const probeWpn = makeOpenWeapon(weapon.archetypeId, rarity, cand.seq.length + 1, weapon.itemLevel);
      for (const probeId of PREFIX_PROBES) {
        const probeSeq = [...cand.seq, probeId];
        const metrics = evaluateCastPlan(
          compileCastPlan(probeWpn, buildOpenSlots(probeSeq, rarity, weapon.itemLevel)),
          probeWpn
        );
        if (metrics.singleTargetDps > bestSt) bestSt = metrics.singleTargetDps;
        if (metrics.swarmDps > bestSw) bestSw = metrics.swarmDps;
      }
      return { cand, st: bestSt, sw: bestSw };
    });

    const keepMap = new Map<string, { seq: string[]; depth: number }>();

    // Keep top Single-Target beam
    scored
      .slice()
      .sort((a, b) => b.st - a.st)
      .slice(0, beamWidth)
      .forEach((s) => keepMap.set(s.cand.seq.join('|'), s.cand));

    // Keep top Swarm beam
    scored
      .slice()
      .sort((a, b) => b.sw - a.sw)
      .slice(0, beamWidth)
      .forEach((s) => keepMap.set(s.cand.seq.join('|'), s.cand));

    // Keep top On-Kill-containing prefixes explicitly so On-Kill paths stay explored
    scored
      .filter((s) => s.cand.seq.includes('on_kill_trigger'))
      .sort((a, b) => b.sw - a.sw)
      .slice(0, Math.round(beamWidth * 0.45))
      .forEach((s) => keepMap.set(s.cand.seq.join('|'), s.cand));

    // Keep top Bounce / Sawtooth, On-Crit, Thermal Fire, Multicast+Choke, and Fuse/AoE synergy prefixes
    scored
      .filter(
        (s) =>
          s.cand.seq.includes('on_bounce_trigger') ||
          s.cand.seq.includes('sawtooth_disc') ||
          s.cand.seq.includes('ricochet_rim')
      )
      .sort((a, b) => b.st + b.sw - (a.st + a.sw))
      .slice(0, Math.round(beamWidth * 0.3))
      .forEach((s) => keepMap.set(s.cand.seq.join('|'), s.cand));

    scored
      .filter((s) => s.cand.seq.includes('on_crit_trigger'))
      .sort((a, b) => b.st - a.st)
      .slice(0, Math.round(beamWidth * 0.25))
      .forEach((s) => keepMap.set(s.cand.seq.join('|'), s.cand));

    scored
      .filter(
        (s) =>
          s.cand.seq.includes('twin_barrel') ||
          s.cand.seq.includes('tri_fan') ||
          s.cand.seq.includes('brass_nova') ||
          s.cand.seq.includes('sniper_choke')
      )
      .sort((a, b) => b.st - a.st)
      .slice(0, Math.round(beamWidth * 0.35))
      .forEach((s) => keepMap.set(s.cand.seq.join('|'), s.cand));

    scored
      .filter(
        (s) =>
          s.cand.seq.includes('thermal_overpressure') ||
          s.cand.seq.includes('napalm_canister') ||
          s.cand.seq.includes('magneto_snare') ||
          s.cand.seq.includes('fuse_timer_trigger') ||
          s.cand.seq.includes('magma_mortar')
      )
      .sort((a, b) => b.st + b.sw - (a.st + a.sw))
      .slice(0, Math.round(beamWidth * 0.3))
      .forEach((s) => keepMap.set(s.cand.seq.join('|'), s.cand));

    frontier = Array.from(keepMap.values());
  }

  return frontier
    .filter((f) => isLegalCompleteCombo(f.seq))
    .map((f) =>
      evaluateArchetypeCombo(formatComboCodes(f.seq), weapon, f.seq, rarity)
    );
}

// ==================== 4. REPORT GENERATION ====================

function renderBuildRow(b: EvaluatedBuild, rank?: number): string {
  const m = b.metrics;
  const prefix = rank !== undefined ? `${rank} | ` : '';
  return `| ${prefix}${b.label} | **${m.singleTargetDps}** (${m.singleTier}) | **${m.swarmDps}** (${m.swarmTier}) | ${m.bossTtkSec}s | ${m.projectilesPerSec}/s | ${m.slotEfficiencySingle}/${m.slotEfficiencySwarm} | ${m.primaryRole} |`;
}

function main(): void {
  const startMs = Date.now();

  // 0. 10,000-Sortie Tight Loot Economy Monte Carlo
  const lootSim = simulateTightLootEconomy(10000);

  // 1. Hard invariants
  const assertions = runInvariantAssertions(lootSim);
  const allPassed = assertions.every((a) => a.passed);

  // 2. Curated benchmarks (Offense + Defense)
  const curated = runCuratedBenchmarks();
  const defenseBenchmarks = runDefenseBenchmarks();

  // 3. Automated combinatorial discovery (Act-matched iLvls: 3s=iLvl 1, 5s=iLvl 45, 8s=iLvl 65)
  const std3Weapon = makeOpenWeapon('sopwith_rivet', 'standard', 3, 1);
  const std3Pool = sweepExhaustive3Slot(std3Weapon, 'standard');

  const ace5Weapon = makeOpenWeapon('valkyrie_seeker', 'ace', 5, 45);
  const ace5Pool = sweepBeamSearch(ace5Weapon, 'ace', 5, 75);

  const leg8Weapon = makeOpenWeapon('clockwork_rotary', 'mythic', 8, 65);
  const leg8Pool = sweepBeamSearch(leg8Weapon, 'mythic', 8, 70);

  const sortST = (arr: EvaluatedBuild[]) =>
    arr.slice().sort((a, b) => b.metrics.singleTargetDps - a.metrics.singleTargetDps);
  const sortSW = (arr: EvaluatedBuild[]) =>
    arr.slice().sort((a, b) => b.metrics.swarmDps - a.metrics.swarmDps);

  const top3ST = sortST(std3Pool).slice(0, 8);
  const top3SW = sortSW(std3Pool).slice(0, 8);
  const bot3 = sortST(std3Pool).slice(-5).reverse();

  const top5ST = sortST(ace5Pool).slice(0, 8);
  const top5SW = sortSW(ace5Pool).slice(0, 8);

  const top8ST = sortST(leg8Pool).slice(0, 8);
  const top8SW = sortSW(leg8Pool).slice(0, 8);

  // Forge v2 Masterwork balance gate (BOUNTY_FORGE_WORKSHOP.md §6.5): no S+ archetype may exceed its
  // current ceiling by more than 6% from one Masterwork stamp. Measured on the top ST/SW builds of every
  // bracket by re-evaluating the identical build with each weapon option, plus one sealed module affix.
  const MASTERWORK_GATE = 0.06;
  // Masterwork is an endgame stamp (Sky Warden + Infusion Core + Socket Punch from Bounties), so the gate
  // samples the Endless Dark brackets (5-slot iLvl 45, 8-slot iLvl 65), not the Act 1 starter sweep.
  const masterworkSample = [
    ...top5ST.slice(0, 3),
    ...top5SW.slice(0, 3),
    ...top8ST.slice(0, 4),
    ...top8SW.slice(0, 4),
  ];
  const evalWith = (weapon: WeaponItem, b: EvaluatedBuild, tweak?: (slots: Record<number, ModuleItem | null>) => void) => {
    const slots = buildOpenSlots(b.archetypes, b.rarity, b.itemLevel);
    tweak?.(slots);
    return evaluateCastPlan(compileCastPlan(weapon, slots), weapon);
  };
  const masterworkRows = masterworkSample.map((b) => {
    const base = evalWith(b.weapon, b);
    const opt = (stat: 'damage' | 'cadence' | 'overcharge') => {
      const m = evalWith(applyWeaponMasterworkStat(b.weapon, stat), b);
      return {
        st: m.singleTargetDps / Math.max(1, base.singleTargetDps) - 1,
        sw: m.swarmDps / Math.max(1, base.swarmDps) - 1,
      };
    };
    // Sealed module affix, two baselines:
    // - lone: the build's only affix is one 75th-pct Sky Warden +Dmg roll (worst case, inflates the share);
    // - kitted: every module carries that +Dmg roll (a Sky Warden endgame rig), best single module sealed.
    const pct = rollModuleAffixValue('modifier', 'damageMult', b.itemLevel, 'warden', undefined, 0.75);
    const sealedPct = getMasterworkModuleValue('damageMult', pct);
    const ratio = (a: { singleTargetDps: number; swarmDps: number }, z: { singleTargetDps: number; swarmDps: number }) => ({
      st: a.singleTargetDps / Math.max(1, z.singleTargetDps) - 1,
      sw: a.swarmDps / Math.max(1, z.swarmDps) - 1,
    });
    const affixable = b.archetypes
      .map((id, i) => ({ id, i }))
      .filter(({ id }) => {
        const kind = MODULE_BLUEPRINTS[id]?.kind;
        return kind === 'modifier' || kind === 'projectile';
      })
      .map(({ i }) => i);
    let lone = { st: 0, sw: 0 };
    let kitted = { st: 0, sw: 0 };
    if (affixable.length > 0) {
      const kittedBase = evalWith(b.weapon, b, (slots) => {
        for (const i of affixable) if (slots[i]) applyModuleBonusStat(slots[i]!, 'damageMult', pct);
      });
      for (const sealIdx of affixable) {
        const loneBase = evalWith(b.weapon, b, (slots) => {
          if (slots[sealIdx]) applyModuleBonusStat(slots[sealIdx]!, 'damageMult', pct);
        });
        const loneSealed = evalWith(b.weapon, b, (slots) => {
          if (slots[sealIdx]) applyModuleBonusStat(slots[sealIdx]!, 'damageMult', sealedPct);
        });
        const kSealed = evalWith(b.weapon, b, (slots) => {
          for (const i of affixable) if (slots[i]) applyModuleBonusStat(slots[i]!, 'damageMult', i === sealIdx ? sealedPct : pct);
        });
        const l = ratio(loneSealed, loneBase);
        const k = ratio(kSealed, kittedBase);
        if (Math.max(l.st, l.sw) > Math.max(lone.st, lone.sw)) lone = l;
        if (Math.max(k.st, k.sw) > Math.max(kitted.st, kitted.sw)) kitted = k;
      }
    }
    const dmg = opt('damage');
    const cad = opt('cadence');
    const ovc = opt('overcharge');
    const module = kitted;
    const worst = Math.max(dmg.st, dmg.sw, cad.st, cad.sw, ovc.st, ovc.sw, module.st, module.sw);
    return { b, base, dmg, cad, ovc, module, lone, worst };
  });
  const masterworkWorst = masterworkRows.reduce((m, r) => Math.max(m, r.worst), 0);
  const masterworkGatePassed = masterworkWorst <= MASTERWORK_GATE + 1e-9;
  const pctMw = (x: number) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)}%`;

  // 4. Module Meta Health across Top 20 of each bracket & role
  const topStSample = [
    ...sortST(std3Pool).slice(0, 20),
    ...sortST(ace5Pool).slice(0, 20),
    ...sortST(leg8Pool).slice(0, 20),
  ];
  const topSwSample = [
    ...sortSW(std3Pool).slice(0, 20),
    ...sortSW(ace5Pool).slice(0, 20),
    ...sortSW(leg8Pool).slice(0, 20),
  ];

  const metaCounts: Record<string, { st: number; sw: number }> = {};
  for (const id of ALL_MODULE_ARCHETYPES) {
    metaCounts[id] = { st: 0, sw: 0 };
  }
  for (const b of topStSample) {
    for (const id of new Set(b.archetypes)) {
      if (metaCounts[id]) metaCounts[id].st += 1;
    }
  }
  for (const b of topSwSample) {
    for (const id of new Set(b.archetypes)) {
      if (metaCounts[id]) metaCounts[id].sw += 1;
    }
  }

  // 5. Automated Balance Alerts
  const alerts: string[] = [];

  // Compare best On-Kill vs On-Hit in 3-slot Swarm
  const best3OnKillSwarm = sortSW(
    std3Pool.filter((b) => b.archetypes.includes('on_kill_trigger'))
  )[0];
  const best3OnHitSwarm = sortSW(
    std3Pool.filter((b) => b.archetypes.includes('on_hit_trigger'))
  )[0];
  if (
    best3OnKillSwarm &&
    best3OnHitSwarm &&
    best3OnKillSwarm.metrics.swarmDps < best3OnHitSwarm.metrics.swarmDps
  ) {
    alerts.push(
      `On-Kill underperforms On-Hit in 3-slot Swarm (${best3OnKillSwarm.metrics.swarmDps} vs ${best3OnHitSwarm.metrics.swarmDps} DPS) — consider buffing On-Kill payload multiplier.`
    );
  }

  // Flag S+ outliers in Standard 3-slot
  const sPlus3 = std3Pool.filter((b) => b.metrics.singleTier === 'S+');
  if (sPlus3.length > 0) {
    alerts.push(
      `${sPlus3.length} Standard 3-slot combo(s) hit S+ Single-Target (>240 DPS / <6s Boss TTK); top: ${sortST(sPlus3)[0].label} (${sortST(sPlus3)[0].metrics.singleTargetDps} DPS).`
    );
  }

  // Flag high Overcharge saturation builds
  const overchargeHot = [...ace5Pool, ...leg8Pool].filter(
    (b) => b.metrics.overchargeRisk === 'High (Saturates)'
  );
  if (overchargeHot.length > 0) {
    const hottest = overchargeHot.sort(
      (a, b) => b.metrics.projectilesPerSec - a.metrics.projectilesPerSec
    )[0];
    alerts.push(
      `${overchargeHot.length} explored mid/endgame builds saturate Overcharge (>350 proj/s); peak: ${hottest.label} (${hottest.metrics.projectilesPerSec}/s).`
    );
  }

  // Spatial / geometry-dependent utility modules whose live arena value is inherently hard to capture in static math
  const HARD_TO_MEASURE_SPATIAL_MODULES: Record<string, string> = {
    sawtooth_disc:
      'Bounce-cascade specialist verified in Section 13 (RIC + SAW → BNC→ beats 5s non-bounce peers by +52% Swarm & cascades to 179k ST / 717k SW)',
    whisker_seeker: 'Spatial retargeting & off-axis tracking uptime after pierce/bounce',
    ricochet_rim: 'Wall-bank arena geometry, multi-lane rebounds & gentle lifetime reach',
    on_bounce_trigger: 'Bank-shot trigger placement & arena wall proximity variance',
  };

  // Flag unused / low-outlier (<= 3/120) / dominant staple modules
  const lowOutlierAlerts: string[] = [];
  for (const id of ALL_MODULE_ARCHETYPES) {
    const c = metaCounts[id];
    const total = c.st + c.sw;
    const name = MODULE_BLUEPRINTS[id].name;
    const spatialReason = HARD_TO_MEASURE_SPATIAL_MODULES[id];
    if (total === 0) {
      if (spatialReason) {
        alerts.push(
          `Spatial utility note: "${name}" appeared in 0/120 static top builds (hard to measure: ${spatialReason}).`
        );
      } else {
        const msg = `Low outlier alert (RE-EVALUATE): "${name}" appeared in 0/120 top ST & Swarm builds.`;
        alerts.push(msg);
        lowOutlierAlerts.push(msg);
      }
    } else if (total <= 3) {
      if (spatialReason) {
        alerts.push(
          `Spatial utility note: "${name}" appeared in ${total}/120 static top builds (hard to measure: ${spatialReason}).`
        );
      } else {
        const msg = `Low outlier alert (RE-EVALUATE): "${name}" appeared in only ${total}/120 top builds (${c.st}/60 ST, ${c.sw}/60 Swarm) — below 4/120 viability threshold.`;
        alerts.push(msg);
        lowOutlierAlerts.push(msg);
      }
    } else if (c.st >= 48 || c.sw >= 48) {
      alerts.push(
        `Dominant staple alert: "${name}" appears in ${c.st}/60 top ST and ${c.sw}/60 top Swarm builds.`
      );
    }
  }

  // 5b. Armored Enemy Benchmark (Act 3 Lv 25 Armored Regular Mob & Endless Dark Lv 55 Armored Void Elite / Boss)
  const armoredAct3Wpn = makeOpenWeapon('clockwork_rotary', 'brass', 5, 25);
  const act3Lv25MobHp = getCanonicalEnemyHp('magma_lynx', 25, false, false);
  const act3Lv25MobArmor = getCanonicalEnemyArmor('magma_lynx', 25, false, false, act3Lv25MobHp, {
    actNumber: 3,
    forceArmor: true,
  });
  const armoredDarkWpn = makeOpenWeapon('clockwork_rotary', 'ace', 5, 55);
  const darkLv55EliteHp = getCanonicalEnemyHp('void_tuxedo', 55, true, false);
  const darkLv55EliteArmor = getCanonicalEnemyArmor('void_tuxedo', 55, true, false, darkLv55EliteHp, {
    actNumber: 5,
    forceArmor: true,
  });
  const darkLv55BossHp = getCanonicalEnemyHp('boss_nyx_void', 55, false, false);
  const darkLv55BossArmor = getCanonicalEnemyArmor('boss_nyx_void', 55, false, false, darkLv55BossHp, {
    actNumber: 5,
    forceArmor: true,
  });
  const armoredBenchmarkSpecs: Array<{ label: string; combo: string[] }> = [
    {
      label: 'Direct Brass Rivet (No Pierce)',
      combo: ['twin_barrel', 'rivet_bolt', 'on_hit_trigger', 'heavy_brass', 'rivet_bolt'],
    },
    {
      label: 'Piercing + Brass Hybrid (PRC+HVY)',
      combo: ['piercing_nose', 'rivet_bolt', 'on_hit_trigger', 'heavy_brass', 'rivet_bolt'],
    },
    {
      label: 'Full Armor-Cracker (PRC×2)',
      combo: ['piercing_nose', 'rivet_bolt', 'on_hit_trigger', 'piercing_nose', 'rivet_bolt'],
    },
    {
      label: 'Thermal Overpressure Fire (OVP)',
      combo: ['thermal_overpressure', 'incendiary_flare', 'on_hit_trigger', 'thermal_overpressure', 'napalm_canister'],
    },
    {
      label: 'Pierce + Deadeye Lance (PRC+EYE)',
      combo: ['piercing_nose', 'deadeye_lens', 'soul_shard_lance', 'on_crit_trigger', 'rivet_bolt'],
    },
  ];
  const armoredBenchRows = armoredBenchmarkSpecs.map((spec) => {
    const act3Plan = compileCastPlan(
      armoredAct3Wpn,
      spec.combo.map((id) => createModuleItem(id, 'brass', false, 25))
    );
    const darkPlan = compileCastPlan(
      armoredDarkWpn,
      spec.combo.map((id) => createModuleItem(id, 'ace', false, 55))
    );
    const act3MobEval = evaluateArmoredTargetTtk(act3Plan, armoredAct3Wpn, act3Lv25MobHp, act3Lv25MobArmor);
    const eliteEval = evaluateArmoredTargetTtk(darkPlan, armoredDarkWpn, darkLv55EliteHp, darkLv55EliteArmor);
    const bossEval = evaluateArmoredTargetTtk(darkPlan, armoredDarkWpn, darkLv55BossHp, darkLv55BossArmor);
    return {
      label: spec.label,
      act3MobEval,
      eliteEval,
      bossEval,
      row: `| ${spec.label} | ${bossEval.unarmoredDps.toLocaleString()} | **${bossEval.weightedArmorBonusMult.toFixed(2)}×** | ${act3MobEval.armorBreakSec}s / **${act3MobEval.totalTtkSec}s** | ${eliteEval.armorBreakSec}s / **${eliteEval.totalTtkSec}s** | ${bossEval.armorBreakSec}s / **${bossEval.totalTtkSec}s** | **${bossEval.effectiveArmoredDps.toLocaleString()}** (+${bossEval.armorBreakDmgGainPct}% speed) |`,
    };
  });

  // 5c. Sawtooth + Ricochet + On-Bounce Cascade Stress Test (Ace 5s iLvl 45 & Mythic 8s iLvl 65)
  const sawStressSpecs: Array<{
    label: string;
    weapon: WeaponItem;
    rarity: Rarity;
    combo: string[];
  }> = [
    {
      label: '5s Baseline Non-Bounce (3× + HVY + RVT → HIT→ → MNE)',
      weapon: ace5Weapon,
      rarity: 'ace',
      combo: ['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'clockwork_mine'],
    },
    {
      label: '5s Sawtooth Bounce (SAW → BNC→ → MNE)',
      weapon: ace5Weapon,
      rarity: 'ace',
      combo: ['sawtooth_disc', 'on_bounce_trigger', 'clockwork_mine'],
    },
    {
      label: '5s Ricochet Sawtooth (RIC + SAW → BNC→ → MNE)',
      weapon: ace5Weapon,
      rarity: 'ace',
      combo: ['ricochet_rim', 'sawtooth_disc', 'on_bounce_trigger', 'clockwork_mine'],
    },
    {
      label: '5s Multicast Bounce (3× + RIC + SAW → BNC→ → MNE)',
      weapon: ace5Weapon,
      rarity: 'ace',
      combo: ['tri_fan', 'ricochet_rim', 'sawtooth_disc', 'on_bounce_trigger', 'clockwork_mine'],
    },
    {
      label: '8s Double Bounce Cascade (3× + RIC + SAW → BNC→ → SAW → BNC→ → HVY + MNE)',
      weapon: leg8Weapon,
      rarity: 'mythic',
      combo: [
        'tri_fan',
        'ricochet_rim',
        'sawtooth_disc',
        'on_bounce_trigger',
        'sawtooth_disc',
        'on_bounce_trigger',
        'heavy_brass',
        'clockwork_mine',
      ],
    },
    {
      label: '8s Max Bounce Cascade (3× + RIC + SAW → BNC→ → 3× + SAW → BNC→ → MNE)',
      weapon: leg8Weapon,
      rarity: 'mythic',
      combo: [
        'tri_fan',
        'ricochet_rim',
        'sawtooth_disc',
        'on_bounce_trigger',
        'tri_fan',
        'sawtooth_disc',
        'on_bounce_trigger',
        'clockwork_mine',
      ],
    },
  ];
  const sawStressRows = sawStressSpecs.map((spec) => {
    const plan = compileCastPlan(
      spec.weapon,
      buildOpenSlots(spec.combo, spec.rarity, spec.weapon.itemLevel)
    );
    const m = evaluateCastPlan(plan, spec.weapon);
    return {
      label: spec.label,
      metrics: m,
      row: `| ${spec.label} | **${m.singleTargetDps.toLocaleString()}** (${m.singleTier}) | **${m.swarmDps.toLocaleString()}** (${m.swarmTier}) | ${m.projectilesPerSec}/s | ${m.overchargeRisk} |`,
    };
  });

  // 5d. Session 9 Theorycraft & Exploit Audits (Mixed-iLvl, Weapon Chassis Delta, Endless Dark S/B Depth Reach, Stat Elasticity)
  const mixedAuditSpecs: Array<{ label: string; combo: string[] }> = [
    {
      label: '2× Double Shot + Choke + Rapid + Rivet',
      combo: ['twin_barrel', 'twin_barrel', 'sniper_choke', 'rapid_breech', 'rivet_bolt'],
    },
    {
      label: 'Tri-Fan + Double Shot + Choke + Deadeye + Rivet',
      combo: ['tri_fan', 'twin_barrel', 'sniper_choke', 'deadeye_lens', 'rivet_bolt'],
    },
    {
      label: 'Deadeye + Rivet → On-Crit → Heavy + Vortex',
      combo: ['deadeye_lens', 'rivet_bolt', 'on_crit_trigger', 'heavy_brass', 'magneto_snare'],
    },
    {
      label: 'Ricochet + Sawtooth → On-Bounce → Heavy + Mine',
      combo: ['ricochet_rim', 'sawtooth_disc', 'on_bounce_trigger', 'heavy_brass', 'clockwork_mine'],
    },
    {
      label: 'Rapid ×2 + Heavy + Arc Spark',
      combo: ['rapid_breech', 'rapid_breech', 'heavy_brass', 'arc_spark'],
    },
  ];
  const mixedAuditWpn75 = makeOpenWeapon('clockwork_rotary', 'ace', 7, 75);
  const mixedAuditRows = mixedAuditSpecs.map((spec) => {
    const fullSlots: Record<number, ModuleItem | null> = {};
    const exploitSlots: Record<number, ModuleItem | null> = {};
    spec.combo.forEach((id, idx) => {
      const isProj = MODULE_BLUEPRINTS[id].kind === 'projectile';
      fullSlots[idx] = createModuleItem(id, 'ace', false, 75);
      exploitSlots[idx] = createModuleItem(id, isProj ? 'ace' : 'standard', false, isProj ? 75 : 15);
    });
    const fullM = evaluateCastPlan(compileCastPlan(mixedAuditWpn75, fullSlots), mixedAuditWpn75);
    const expM = evaluateCastPlan(compileCastPlan(mixedAuditWpn75, exploitSlots), mixedAuditWpn75);
    const stRetainPct = Math.round((expM.singleTargetDps / Math.max(1, fullM.singleTargetDps)) * 100);
    const swRetainPct = Math.round((expM.swarmDps / Math.max(1, fullM.swarmDps)) * 100);
    return {
      label: spec.label,
      fullSt: fullM.singleTargetDps,
      expSt: expM.singleTargetDps,
      stRetainPct,
      swRetainPct,
      row: `| ${spec.label} | ${fullM.singleTargetDps.toLocaleString()} | ${expM.singleTargetDps.toLocaleString()} | **${stRetainPct}%** | ${swRetainPct}% |`,
    };
  });

  // Weapon Chassis +10/+20 iLvl Upgrade Relevance vs Projectile +10 iLvl Upgrade (Endless Dark Lv 50 -> 60 -> 70)
  const baseChassisCombo = ['deadeye_lens', 'twin_barrel', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'arc_spark'];
  const evalChassisMix = (wpnLvl: number, projLvl: number, supLvl: number) => {
    const wpn = makeOpenWeapon('sparkcoil_detonator', 'ace', 6, wpnLvl);
    const slots: Record<number, ModuleItem | null> = {};
    baseChassisCombo.forEach((id, idx) => {
      const isProj = MODULE_BLUEPRINTS[id].kind === 'projectile';
      slots[idx] = createModuleItem(id, 'ace', false, isProj ? projLvl : supLvl);
    });
    return evaluateCastPlan(compileCastPlan(wpn, slots), wpn).singleTargetDps;
  };
  const chBase50 = evalChassisMix(50, 50, 50);
  const chWpn60 = evalChassisMix(60, 50, 50);
  const chWpn70 = evalChassisMix(70, 50, 50);
  const chProj60 = evalChassisMix(50, 60, 50);
  const chSup60 = evalChassisMix(50, 50, 60);
  const chAll60 = evalChassisMix(60, 60, 60);
  const pctGain = (val: number, base: number) =>
    `${val >= base ? '+' : ''}${(((val - base) / Math.max(1, base)) * 100).toFixed(1)}%`;

  // Endless Dark S-Tier / S++ vs B-Tier Ratio & Unupgraded Depth Reach
  const computeUnupgradedDepthReach = (
    wpn: WeaponItem,
    slots: Record<number, ModuleItem | null>,
    startDepth: number
  ): { maxClearedDepth: number; aheadDepths: number; startRatio: number; startTier: string } => {
    const plan = compileCastPlan(wpn, slots);
    const startEval = evaluateBuildForAct(plan, wpn, 5, undefined, {
      areaLevelOverride: 40 + startDepth,
      isEndlessDark: true,
    });
    let maxDepth = startDepth - 1;
    for (let d = startDepth; d <= 50; d += 1) {
      const ev = evaluateBuildForAct(plan, wpn, 5, undefined, {
        areaLevelOverride: 40 + d,
        isEndlessDark: true,
      });
      if (ev.ratioToActTarget >= 0.92) {
        maxDepth = d;
      } else {
        break;
      }
    }
    return {
      maxClearedDepth: Math.max(startDepth, maxDepth),
      aheadDepths: Math.max(0, maxDepth - startDepth),
      startRatio: startEval.ratioToActTarget,
      startTier: startEval.tier,
    };
  };

  const endlessReachRows: Array<{
    depth: number;
    bDps: number;
    sDps: number;
    sppDps: number;
    sRatio: string;
    sppRatio: string;
    sAhead: number;
    sppAhead: number;
    row: string;
  }> = [];
  for (const depth of [1, 15, 30, 45, 50]) {
    const gearLvl = 40 + depth;
    const bKit = buildDevBTierKitForDarkDepth(depth);
    const bWpn = bKit.weapons[0];
    const bPlan = compileCastPlan(bWpn, bKit.openSlots);
    const bEval = evaluateBuildForAct(bPlan, bWpn, 5, undefined, {
      areaLevelOverride: gearLvl,
      isEndlessDark: true,
    });
    const bReach = computeUnupgradedDepthReach(bWpn, bKit.openSlots, depth);

    const slotsCount = depth >= 30 ? 8 : depth >= 15 ? 7 : 6;
    const sWpn = makeOpenWeapon('clockwork_rotary', 'ace', slotsCount, gearLvl);
    const sCombo =
      slotsCount === 6
        ? ['deadeye_lens', 'sniper_choke', 'tri_fan', 'rivet_bolt', 'on_crit_trigger', 'magneto_snare']
        : slotsCount === 7
          ? ['deadeye_lens', 'sniper_choke', 'tri_fan', 'heavy_brass', 'rivet_bolt', 'on_crit_trigger', 'magneto_snare']
          : ['deadeye_lens', 'sniper_choke', 'tri_fan', 'rapid_breech', 'rivet_bolt', 'on_crit_trigger', 'heavy_brass', 'magneto_snare'];
    const sSlots = buildOpenSlots(sCombo, 'ace', gearLvl);
    const sEval = evaluateBuildForAct(compileCastPlan(sWpn, sSlots), sWpn, 5, undefined, {
      areaLevelOverride: gearLvl,
      isEndlessDark: true,
    });
    const sReach = computeUnupgradedDepthReach(sWpn, sSlots, depth);

    const sppCombo =
      slotsCount === 6
        ? ['twin_barrel', 'twin_barrel', 'sniper_choke', 'deadeye_lens', 'rivet_bolt', 'on_crit_trigger']
        : slotsCount === 7
          ? ['ricochet_rim', 'arc_spark', 'on_bounce_trigger', 'deadeye_lens', 'heavy_brass', 'splitting_fork', 'clockwork_mine']
          : ['ricochet_rim', 'arc_spark', 'on_bounce_trigger', 'deadeye_lens', 'heavy_brass', 'splitting_fork', 'whisker_seeker', 'clockwork_mine'];
    const sppFinalCombo =
      slotsCount === 6
        ? ['twin_barrel', 'twin_barrel', 'sniper_choke', 'rapid_breech', 'deadeye_lens', 'rivet_bolt']
        : sppCombo;
    const sppSlots = buildOpenSlots(sppFinalCombo, 'ace', gearLvl);
    const sppEval = evaluateBuildForAct(compileCastPlan(sWpn, sppSlots), sWpn, 5, undefined, {
      areaLevelOverride: gearLvl,
      isEndlessDark: true,
    });
    const sppReach = computeUnupgradedDepthReach(sWpn, sppSlots, depth);

    const sVsB = (sEval.singleTargetDps / Math.max(1, bEval.singleTargetDps)).toFixed(2);
    const sppVsB = (sppEval.singleTargetDps / Math.max(1, bEval.singleTargetDps)).toFixed(2);
    endlessReachRows.push({
      depth,
      bDps: bEval.singleTargetDps,
      sDps: sEval.singleTargetDps,
      sppDps: sppEval.singleTargetDps,
      sRatio: sVsB,
      sppRatio: sppVsB,
      sAhead: sReach.aheadDepths,
      sppAhead: sppReach.aheadDepths,
      row: `| **D-${depth}** (Lv ${gearLvl}, ${slotsCount}s) | ${bEval.singleTargetDps.toLocaleString()} (${bEval.tier}, +${bReach.aheadDepths}d) | ${sEval.singleTargetDps.toLocaleString()} (${sEval.tier}, **${sVsB}× B**, +${sReach.aheadDepths}d) | ${sppEval.singleTargetDps.toLocaleString()} (${sppEval.tier}, **${sppVsB}× B**, +${sppReach.aheadDepths}d) |`,
    });
  }

  // Multi-Stat Stacking Elasticity Table (Ace iLvl 60 8-slot Clockwork Rotary, base projectile = Rivet Bolt)
  const elasWpn = makeOpenWeapon('clockwork_rotary', 'ace', 8, 60);
  const evalElas = (combo: string[]) =>
    evaluateCastPlan(compileCastPlan(elasWpn, buildOpenSlots(combo, 'ace', 60)), elasWpn).singleTargetDps;
  const baseRvtDps = evalElas(['rivet_bolt']);
  const elasticitySpecs: Array<{ axis: string; c1: string[]; c2: string[]; c3: string[] }> = [
    {
      axis: 'Additive % Dmg (`Heavy Shot`)',
      c1: ['heavy_brass', 'rivet_bolt'],
      c2: ['heavy_brass', 'heavy_brass', 'rivet_bolt'],
      c3: ['heavy_brass', 'heavy_brass', 'heavy_brass', 'rivet_bolt'],
    },
    {
      axis: 'Attack Speed (`Rapid Fire`)',
      c1: ['rapid_breech', 'rivet_bolt'],
      c2: ['rapid_breech', 'rapid_breech', 'rivet_bolt'],
      c3: ['rapid_breech', 'rapid_breech', 'rapid_breech', 'rivet_bolt'],
    },
    {
      axis: 'Multicast (`Double Shot` + Choke)',
      c1: ['sniper_choke', 'twin_barrel', 'rivet_bolt'],
      c2: ['sniper_choke', 'twin_barrel', 'twin_barrel', 'rivet_bolt'],
      c3: ['sniper_choke', 'tri_fan', 'twin_barrel', 'rivet_bolt'],
    },
    {
      axis: 'Crit Scaling (`Deadeye Lens`)',
      c1: ['deadeye_lens', 'rivet_bolt'],
      c2: ['deadeye_lens', 'deadeye_lens', 'rivet_bolt'],
      c3: ['deadeye_lens', 'deadeye_lens', 'deadeye_lens', 'rivet_bolt'],
    },
    {
      axis: 'Trigger Depth (`On-Hit` Chain)',
      c1: ['rivet_bolt', 'on_hit_trigger', 'rivet_bolt'],
      c2: ['rivet_bolt', 'on_hit_trigger', 'rivet_bolt', 'on_hit_trigger', 'rivet_bolt'],
      c3: ['rivet_bolt', 'on_hit_trigger', 'rivet_bolt', 'on_hit_trigger', 'rivet_bolt', 'on_hit_trigger', 'rivet_bolt'],
    },
  ];
  const elasticityRows = elasticitySpecs.map((spec) => {
    const d1 = evalElas(spec.c1);
    const d2 = evalElas(spec.c2);
    const d3 = evalElas(spec.c3);
    return `| ${spec.axis} | ${baseRvtDps.toLocaleString()} | ${d1.toLocaleString()} (${(d1 / baseRvtDps).toFixed(2)}×) | ${d2.toLocaleString()} (${(d2 / d1).toFixed(2)}× step, ${(d2 / baseRvtDps).toFixed(2)}× tot) | ${d3.toLocaleString()} (${(d3 / d2).toFixed(2)}× step, ${(d3 / baseRvtDps).toFixed(2)}× tot) |`;
  });

  // 6. Build Section 9: 10× Item Level vs Rarity Power Ladder (Milestones iLvl 1–70)
  const powerLadderRows: string[] = [];
  for (const lvl of [1, 5, 10, 15, 20, 30, 40, 50, 60, 70]) {
    const cells = RARITY_ORDER.map((r) => {
      const mult = getItemPowerScale(lvl, r).toFixed(2);
      const rvt = createModuleItem('rivet_bolt', r, false, lvl).baseDamage ?? 0;
      const arm = createPowerCubeItem('armor', r, { allowAffix: false, synergyId: null, itemLevel: lvl }).armorAdd;
      return `**${mult}×** (${rvt} dmg · ${arm} ARM)`;
    });
    powerLadderRows.push(`| iLvl ${lvl} | ${cells.join(' | ')} |`);
  }

  // 7. Build Section 11: Multi-Stage 10× Progression Matrix (Act 1 Lv 1–10 -> Act 5 Lv 50)
  const stageRows = PROGRESSION_STAGE_SPECS.map((st) => {
    const atk = getScaledEnemyAttack(st.atkKind, st.lvl);
    const off = evaluateArchetypeCombo(
      st.loadLabel,
      makeOpenWeapon(st.wArch, st.rar, st.slots, st.iLvl),
      st.combo,
      st.rar,
      st.iLvl
    );
    const ttk = (st.hp / Math.max(1, off.metrics.singleTargetDps)).toFixed(1);
    const baseSpecs: GridCellSpec[] = [
      { type: 'evasion', synergyId: 'wingtip_slipstream' },
      { type: 'armor', synergyId: 'riveted_seam' },
      { type: 'evasion', synergyId: 'wingtip_slipstream' },
      { type: 'shield', synergyId: 'tri_phase_coil' },
      { type: 'armor', synergyId: 'bulkhead_core' },
      { type: 'hull', synergyId: 'cross_spar_anchor' },
      { type: 'shield', synergyId: 'capacitor_link' },
      { type: 'hull', synergyId: 'reinforced_frame' },
      { type: 'shield', synergyId: 'aegis_conductor' },
    ];
    const sampleSpecs: Array<GridCellSpec | null> = baseSpecs.map((cell, idx) =>
      idx < st.cubes ? cell : null
    );
    const defGrid = makeDefenseGrid(3, 3, sampleSpecs, st.rar, st.iLvl);
    const defProf = compileDefenseProfile(defGrid, st.relics.map((id) => createRelicItem(id)));
    const defM = evaluateDefenseMetrics(defProf, st.lvl, st.lvl);
    const refEhp = st.atkKind === 'tabby_pellet' ? defM.swarmEhp : defM.heavyEhp;
    return `| ${st.wave} | ${st.enemy} | **Lv ${st.lvl}** (drops iLvl ${st.lvl}) | ${st.hp} HP | ${atk.damage} dmg / ${atk.accuracy} acc | ${st.loadLabel} | **${ttk}s** (${off.metrics.singleTargetDps} DPS) | **${refEhp} EHP** (${st.cubes} cubes) |`;
  });

  const elapsedMs = Date.now() - startMs;

  const lv3SwarmAtk = getScaledEnemyAttack('calico_bomb', 25);
  const lv3BossHeavyAtk = getScaledEnemyAttack('boss_heavy', 30);

  // Build Markdown Report
  const lines: string[] = [
    '# Winghound — Automated Balance & Theorycraft Report',
    '',
    `> Generated automatically via \`npm run balance\` in **${elapsedMs}ms** · Evaluated **${std3Pool.length + ace5Pool.length + leg8Pool.length + curated.length}** builds + **${lootSim.runs.toLocaleString()}** 5-wave loot sorties directly through the production compilers.`,
    '',
    '## Benchmark Enemy Level & HP Calibration',
    `- **Stage 1-1 Tabby Scout (Lv 1)**: ${BENCHMARK_HP.wave1Tabby} HP`,
    `- **Stage 1-1 Calico Bomber (Lv 1)**: ${BENCHMARK_HP.wave3Calico} HP`,
    `- **Swarm Pack Model (Lv 1)**: ${BENCHMARK_HP.swarmPackSize} enemies @ ${BENCHMARK_HP.swarmAvgEnemy} avg HP`,
    `- **Stage 1-4 Boss — Baron von Whiskers (Lv 10)**: ${BENCHMARK_HP.wave5Boss} HP (**Single-Target** benchmark)`,
    `- **Stage 2-4 Boss — Dreadnought / Matriarch Tier (Lv 20)**: ${BENCHMARK_HP.wave10Boss} HP`,
    `- **Stage 5-4 Boss — Endgame Tier (Lv 50)**: ${BENCHMARK_HP.lv5Boss} HP`,
    '',
    '## 1. Automated Regression Invariants',
    '',
    '| Status | Invariant | Details |',
    '| --- | --- | --- |',
    ...assertions.map(
      (a) => `| ${a.passed ? 'PASS' : 'FAIL'} | ${a.name} | ${a.detail} |`
    ),
    '',
    '## 2. Automated Balance Alerts',
    '',
    ...(alerts.length > 0
      ? alerts.map((al) => `- **Alert**: ${al}`)
      : ['- All balance guardrails within target ranges.']),
    '',
    '## 3. Curated Archetype Benchmarks',
    '',
    '| Build | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...curated.map((b) => renderBuildRow(b)),
    '',
    `## 4. Exhaustive 3-Slot Discovery (Standard Sopwith · iLvl 1 · ${std3Pool.length} legal combos)`,
    '',
    '### Top Single-Target (Boss)',
    '| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...top3ST.map((b, i) => renderBuildRow(b, i + 1)),
    '',
    '### Top Swarm (Wave Clear)',
    '| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...top3SW.map((b, i) => renderBuildRow(b, i + 1)),
    '',
    '### Weakest 3-Slot Traps',
    '| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...bot3.map((b, i) => renderBuildRow(b, i + 1)),
    '',
    `## 5. Mid-Game 5-Slot Discovery (Ace Valkyrie · iLvl 45 · ${ace5Pool.length} beam candidates)`,
    '',
    '### Top Single-Target (Boss)',
    '| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...top5ST.map((b, i) => renderBuildRow(b, i + 1)),
    '',
    '### Top Swarm (Wave Clear)',
    '| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...top5SW.map((b, i) => renderBuildRow(b, i + 1)),
    '',
    `## 6. Endgame 8-Slot Discovery (Legendary Clockwork Rotary · iLvl 65 · ${leg8Pool.length} beam candidates)`,
    '',
    '### Top Single-Target (Boss)',
    '| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...top8ST.map((b, i) => renderBuildRow(b, i + 1)),
    '',
    '### Top Swarm (Wave Clear)',
    '| # | Combo | Single/Boss DPS | Swarm DPS | Boss TTK | Proj/s | Eff (ST/SW) | Role |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...top8SW.map((b, i) => renderBuildRow(b, i + 1)),
    '',
    '## 7. Module Viability & Outlier Audit (Appearances in Top-60 ST / Top-60 Swarm)',
    '',
    '> Outlier policy: Any module appearing in **`<= 3/120`** combined top builds is automatically flagged for re-evaluation unless explicitly documented as **Spatial / Hard-to-Measure** (geometry/tracking utility whose live value exceeds static DPS math). Modules at **`>= 48/60`** in either bracket are flagged as Dominant Staples.',
    '',
    '| Module | Kind | Top-60 ST | Top-60 Swarm | Combined | Audit Status |',
    '| --- | --- | ---: | ---: | ---: | --- |',
    ...ALL_MODULE_ARCHETYPES.map((id) => {
      const bp = MODULE_BLUEPRINTS[id];
      const c = metaCounts[id];
      const total = c.st + c.sw;
      const spatialReason = HARD_TO_MEASURE_SPATIAL_MODULES[id];
      const status =
        total <= 3
          ? spatialReason
            ? `Spatial / Hard-to-Measure (${spatialReason})`
            : total === 0
              ? '**OUTLIER: Unused (Re-Evaluate!)**'
              : '**OUTLIER: Low Pick (Re-Evaluate!)**'
          : c.st >= 48 || c.sw >= 48
            ? '**Dominant Staple**'
            : c.sw > c.st * 1.5
              ? 'Swarm Specialist'
              : c.st > c.sw * 1.5
                ? 'Boss Specialist'
                : 'Healthy';
      return `| ${bp.name} (\`${bp.shortCode}\`) | ${bp.kind} | ${c.st}/60 | ${c.sw}/60 | ${total}/120 | ${status} |`;
    }),
    '',
    '## 8. Internal Defense Archetype Matrix (Effective HP & Defense Tiers)',
    '',
    `> Internal balance telemetry only (not displayed in player UI). Benchmarks evaluated against Act 3 Lv 25 Swarm salvos (${lv3SwarmAtk.damage} dmg / ${lv3SwarmAtk.accuracy} acc) and Act 3 Lv 30 Boss Heavy salvos (${lv3BossHeavyAtk.damage} dmg / ${lv3BossHeavyAtk.accuracy} acc).`,
    '',
    '| Defense Loadout | Pool (Hull+ES) | ARM / EVA | Swarm EHP | Heavy/Boss EHP | Composite | Max Safe Hit | Synergies | Role |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...defenseBenchmarks.map((d) => {
      const p = d.profile;
      const m = d.metrics;
      return `| ${d.label} | ${p.maxHull}+${p.maxShield} | ${m.swarmArmorMitPct}% / ${m.swarmEvadePct}% | **${m.swarmEhp}** (${m.swarmTier}) | **${m.heavyEhp}** (${m.heavyTier}) | **${m.compositeEhp}** (${m.overallTier}) | ${m.maxSafeHit} | ${p.activeSynergyCount}/${p.totalSynergyCubes} Syn · ${p.plainCubeCount} Plain | ${m.archetypeRole} |`;
    }),
    '',
    '## 9. 10× Item Level vs. Rarity Power Ladder (Milestones iLvl 1–70)',
    '',
    `> Scaling rule: **+2.8% compounding per iLvl (~+32% per 10-level Act)** vs. **~24% per Rarity step** (${RARITY_ORDER.map((r) => `${RARITY_META[r].label} ${RARITY_META[r].statScale.toFixed(2)}×`).join(' / ')}). Every \`iLvl (L+1)\` strictly beats \`iLvl L\`, \`iLvl 15 Ace\` decisively beats \`iLvl 25 Standard\` (+17%), and every \`iLvl (L+9)\` (+28.2%) strictly beats \`+1 Rarity\` (+24%). Relics remain timeless (excluded from iLvl).`,
    '',
    '| Item Level | Standard (1.00×) | Brass-Forged (1.24×) | Ace-Grade (1.54×) | Legendary (1.92×) |',
    '| --- | --- | --- | --- | --- |',
    ...powerLadderRows,
    '',
    `## 10. Simulated 5-Wave Tight Loot Economy (${lootSim.runs.toLocaleString()} Sorties)`,
    '',
    `> Modeled across Waves 1–4 (${lootSim.regularKillsPerRun} regular mobs + ${lootSim.eliteKillsPerRun} Elites) plus Wave 5 Baron Boss. Average total gear drops per full 5-wave sortie: **${lootSim.totalGearDropsPerRun.toFixed(2)}** (plus **${lootSim.bossRelicDropPct}%** chance for a timeless Boss Relic).`,
    '',
    '| Enemy Source | Drop Rate | Avg Drops / 5W | Standard | Brass-Forged | Ace-Grade | Legendary | Dropped iLvl |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    `| Regular Squadron (${lootSim.regularKillsPerRun} kills) | ${(lootSim.regularDropRate * 100).toFixed(2)}% | ${lootSim.regularAvgDropsPerRun.toFixed(2)} | ${lootSim.regularRarityPct.standard}% | ${lootSim.regularRarityPct.brass}% | ${lootSim.regularRarityPct.ace}% | ${lootSim.regularRarityPct.mythic}% | Boss Tier |`,
    `| Elite Ace (${lootSim.eliteKillsPerRun} kills) | ${(lootSim.eliteDropRate * 100).toFixed(1)}% | ${lootSim.eliteAvgDropsPerRun.toFixed(2)} | ${lootSim.eliteRarityPct.standard}% | ${lootSim.eliteRarityPct.brass}% | ${lootSim.eliteRarityPct.ace}% | ${lootSim.eliteRarityPct.mythic}% | Boss Tier |`,
    `| Boss Primary Spoil (1 guaranteed) | 100.0% | 1.00 | ${lootSim.bossPrimaryRarityPct.standard}% | ${lootSim.bossPrimaryRarityPct.brass}% | ${lootSim.bossPrimaryRarityPct.ace}% | ${lootSim.bossPrimaryRarityPct.mythic}% | Boss Tier |`,
    `| Boss Bonus Spoil (35% roll) | 35.0% | ${(lootSim.bossAvgGearDrops - 1).toFixed(2)} | ${lootSim.bossBonusRarityPct.standard}% | ${lootSim.bossBonusRarityPct.brass}% | ${lootSim.bossBonusRarityPct.ace}% | ${lootSim.bossBonusRarityPct.mythic}% | Boss Tier |`,
    `| Boss Timeless Relic Roll | ${lootSim.bossRelicDropPct}% | ${(lootSim.bossRelicDropPct / 100).toFixed(2)} | — | — | — | 100.0% | Timeless |`,
    '',
    '## 11. Boss-Tier Progression Matrix (Lv 1 Campaign → Lv 5 Endless)',
    '',
    '> Waves 1–5 (including Wave 5 Baron) are Lv 1 / iLvl 1 territory. Endless starts at Lv 2 (Waves 6–10) and rises +1 after each bossfight.',
    '',
    '| Stage | Enemy Benchmark | Level & Drop iLvl | Enemy HP | Scaled Attack | Stage-Matched Loadout | Offense TTK | Defense EHP |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...stageRows,
    '',
    '## 12. Armored Enemy Benchmark (Act 3 Regular Intro & Endless Dark Armor Shells)',
    '',
    `> Chance-based Armor Shells debut in **Act 3** strictly on regular mobs (\`24%\`, + scripted intro tutorial), expand to all classes in **Act 4** (\`22–40%\`), scale up in **Endless Dark** (\`28–55%\` mobs/elites, \`100%\` bosses & minibosses), and spawn on \`100%\` of combat hostiles during **Ironclad Plating** Bounties. Intact Armor grants \`22%\` DR; shattering triggers \`3.5s\` **Armor-Broken** (\`+25%\` dmg taken). Benchmarks: Act 3 Lv 25 Armored Regular (${act3Lv25MobHp.toLocaleString()} HP + ${act3Lv25MobArmor.toLocaleString()} Armor, Brass iLvl 25), Dark Lv 55 Void Elite (${darkLv55EliteHp.toLocaleString()} HP + ${darkLv55EliteArmor.toLocaleString()} Armor), and Dark Lv 55 Nyx (${darkLv55BossHp.toLocaleString()} HP + ${darkLv55BossArmor.toLocaleString()} Armor) on Ace iLvl 55 Clockwork Rotary.`,
    '',
    '| Build | Dark Base ST DPS | Armor Bonus | Act 3 Reg Break / TTK | Dark Elite Break / TTK | Dark Boss Break / TTK | Effective Armored DPS |',
    '| --- | ---: | ---: | --- | --- | --- | --- |',
    ...armoredBenchRows.map((b) => b.row),
    '',
    '## 13. Sawtooth + Ricochet + On-Bounce Cascade Stress Test',
    '',
    '> Dedicated stress test for `Sawtooth Disc` paired with `Ricochet Rim` and `On Bounce` (including double-bounce cascades), tracking both DPS competitiveness against non-bounce staples and Overcharge projectile-rate saturation.',
    '',
    '| Cascade Build | Single/Boss DPS | Swarm DPS | Proj/s | Overcharge Risk |',
    '| --- | ---: | ---: | ---: | --- |',
    ...sawStressRows.map((r) => r.row),
    '',
    '## 14. Session 9 Theorycraft & Exploit Audits',
    '',
    '### 14A. Mixed-iLvl Exploit Audit (`iLvl 75` Ace Projectile + `iLvl 15` Standard Supports vs. Full `iLvl 75` Ace)',
    '',
    '| Build Archetype | Full iLvl 75 ST | Exploit Mix ST | ST DPS Retained | Swarm Retained |',
    '| --- | ---: | ---: | ---: | ---: |',
    ...mixedAuditRows.map((r) => r.row),
    '',
    '### 14B. Weapon Chassis Upgrade Relevance (`Endless Dark Lv 50 → 60 → 70` · Ace 6-Slot Spark-Coil)',
    '',
    '| Upgrade Scenario (Baseline: All iLvl 50) | ST DPS | Delta vs. All-50 |',
    '| --- | ---: | ---: |',
    `| Baseline (Weapon 50 · Proj 50 · Supports 50) | ${chBase50.toLocaleString()} | 0.0% |`,
    `| **Weapon Chassis +10 iLvl** (60 / 50 / 50) | ${chWpn60.toLocaleString()} | **${pctGain(chWpn60, chBase50)}** |`,
    `| **Weapon Chassis +20 iLvl** (70 / 50 / 50) | ${chWpn70.toLocaleString()} | **${pctGain(chWpn70, chBase50)}** |`,
    `| Projectile +10 iLvl (50 / 60 / 50) | ${chProj60.toLocaleString()} | ${pctGain(chProj60, chBase50)} |`,
    `| Supports +10 iLvl (50 / 50 / 60) | ${chSup60.toLocaleString()} | ${pctGain(chSup60, chBase50)} |`,
    `| Full Rig +10 iLvl (60 / 60 / 60) | ${chAll60.toLocaleString()} | ${pctGain(chAll60, chBase50)} |`,
    '',
    '### 14C. Endless Dark S-Tier / S++ vs. B-Tier Ratio & Unupgraded Depth Reach',
    '',
    '> North Star: S-tier builds should land around **`1.8×–2.4×` B-tier DPS** and clear **`~4–6` depths ahead**, never steamrolling `10+` depths unupgraded.',
    '',
    '| Depth & Slot Band | B-Tier Kit (DPS · Tier · Reach) | S-Tier Build (DPS · Tier · Ratio · Reach) | S++ Meta-Breaker (DPS · Tier · Ratio · Reach) |',
    '| --- | --- | --- | --- |',
    ...endlessReachRows.map((r) => r.row),
    '',
    '### 14E. Forge v2 Masterwork Gate (§6.5: ≤ +6% over the current ceiling per stamp)',
    '',
    `> Endless Dark brackets (5-slot iLvl 45, 8-slot iLvl 65). Weapon options: Damage ×${WEAPON_MASTERWORK_VALUES.damageMult} · Cadence ×${WEAPON_MASTERWORK_VALUES.cadenceMult} · Overcharge +${WEAPON_MASTERWORK_VALUES.overchargeAdd}. Module: a 75th-pct Sky Warden +Dmg affix sealed ×${MASTERWORK_AFFIX_MULT}, gated on a kitted rig (every module carries the roll); the lone-affix column is the inflated worst case, reported for honesty. Worst gated delta ${pctMw(masterworkWorst)} → **${masterworkGatePassed ? 'PASS' : 'FAIL'}**. Temper keeping affixes and Calibrator choice don't change base stats, so the affix-free sweeps above are unaffected.`,
    '',
    '| Build | Base ST / SW | Damage ST / SW | Cadence ST / SW | Overcharge ST / SW | Sealed Affix (kitted) ST / SW | Sealed Affix (lone) ST / SW |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...masterworkRows.map(
      (r) =>
        `| ${r.b.label} | ${r.base.singleTargetDps} / ${r.base.swarmDps} | ${pctMw(r.dmg.st)} / ${pctMw(r.dmg.sw)} | ${pctMw(r.cad.st)} / ${pctMw(r.cad.sw)} | ${pctMw(r.ovc.st)} / ${pctMw(r.ovc.sw)} | ${pctMw(r.module.st)} / ${pctMw(r.module.sw)} | ${pctMw(r.lone.st)} / ${pctMw(r.lone.sw)} |`
    ),
    '',
    '### 14D. Multi-Stat Stacking Elasticity (Ace iLvl 60 · 8-Slot Clockwork Rotary)',
    '',
    '| Stacking Axis | Base (`RVT`) | 1× Stack | 2× Stack | 3× Stack |',
    '| --- | ---: | ---: | ---: | ---: |',
    ...elasticityRows,
    '',
  ];

  const reportPath = path.resolve(process.cwd(), 'BALANCE_REPORT.md');
  fs.writeFileSync(reportPath, lines.join('\n'), 'utf8');

  // Concise Terminal Summary
  console.log(`\n=== WINGHOUND BALANCE LAB (${elapsedMs}ms) ===`);
  console.log(
    `Invariants: ${assertions.filter((a) => a.passed).length}/${assertions.length} PASSED`
  );
  for (const a of assertions) {
    console.log(`  [${a.passed ? 'PASS' : 'FAIL'}] ${a.name} — ${a.detail}`);
  }
  console.log(
    `\nEvaluated ${std3Pool.length} (3s iLvl 1) + ${ace5Pool.length} (5s iLvl 5) + ${leg8Pool.length} (8s iLvl 7) + ${curated.length} curated builds.`
  );
  console.log(
    `Tight Loot Economy (${lootSim.runs.toLocaleString()} runs): Mob=${(lootSim.regularDropRate * 100).toFixed(2)}%, Elite=${(lootSim.eliteDropRate * 100).toFixed(1)}%, Boss=${lootSim.bossAvgGearDrops.toFixed(2)} (${lootSim.bossPrimaryAcePlusPct}% Ace+), Total/5W=${lootSim.totalGearDropsPerRun.toFixed(2)}`
  );
  console.log(
    `Top 3s Boss : ${top3ST[0].label} -> ${top3ST[0].metrics.singleTargetDps} DPS (${top3ST[0].metrics.singleTier}, Boss ${top3ST[0].metrics.bossTtkSec}s)`
  );
  console.log(
    `Top 3s Swarm: ${top3SW[0].label} -> ${top3SW[0].metrics.swarmDps} DPS (${top3SW[0].metrics.swarmTier})`
  );
  console.log(
    `Top 8s Boss : ${top8ST[0].label} -> ${top8ST[0].metrics.singleTargetDps} DPS (${top8ST[0].metrics.singleTier}, Boss ${top8ST[0].metrics.bossTtkSec}s)`
  );
  console.log(
    `Top 8s Swarm: ${top8SW[0].label} -> ${top8SW[0].metrics.swarmDps} DPS (${top8SW[0].metrics.swarmTier})`
  );
  console.log('\nInternal Defense Benchmarks (Endless Tier 3 Swarm / Boss Heavy):');
  for (const d of defenseBenchmarks) {
    console.log(
      `  ${d.label}: Swarm=${d.metrics.swarmEhp} (${d.metrics.swarmTier}), Heavy=${d.metrics.heavyEhp} (${d.metrics.heavyTier}), Comp=${d.metrics.compositeEhp} (${d.metrics.overallTier})`
    );
  }
  console.log('\nEndless Dark Armored Boss Benchmark (Lv 55 Nyx · HP+Armor):');
  for (const b of armoredBenchRows) {
    console.log(
      `  ${b.label}: Base=${b.bossEval.unarmoredDps} DPS, ArmorBonus=${b.bossEval.weightedArmorBonusMult.toFixed(2)}×, Break=${b.bossEval.armorBreakSec}s, TotalTTK=${b.bossEval.totalTtkSec}s, EffArmDPS=${b.bossEval.effectiveArmoredDps}`
    );
  }
  console.log('\nSawtooth + Ricochet + On-Bounce Stress Test:');
  for (const s of sawStressRows) {
    console.log(
      `  ${s.label}: ST=${s.metrics.singleTargetDps} DPS, SW=${s.metrics.swarmDps} DPS, ${s.metrics.projectilesPerSec}/s (${s.metrics.overchargeRisk})`
    );
  }
  console.log('\nSession 9 Exploit & Scaling Audits:');
  console.log(
    `  Weapon +10/+20 iLvl (ED Lv50->60/70): ${pctGain(chWpn60, chBase50)} / ${pctGain(chWpn70, chBase50)} (Proj +10: ${pctGain(chProj60, chBase50)}, Sup +10: ${pctGain(chSup60, chBase50)})`
  );
  for (const r of mixedAuditRows) {
    console.log(
      `  Mixed-iLvl [${r.label}]: Full=${r.fullSt} vs Exploit=${r.expSt} (${r.stRetainPct}% retained)`
    );
  }
  for (const r of endlessReachRows) {
    console.log(
      `  Endless Dark D-${r.depth}: B=${r.bDps} | S=${r.sDps} (${r.sRatio}x B, +${r.sAhead}d) | S++=${r.sppDps} (${r.sppRatio}x B, +${r.sppAhead}d)`
    );
  }
  if (alerts.length > 0) {
    console.log(`\nBalance Alerts (${alerts.length}${lowOutlierAlerts.length > 0 ? ` · ${lowOutlierAlerts.length} LOW OUTLIER(S)` : ''}):`);
    alerts.forEach((al) => console.log(`  - ${al}`));
  }
  console.log(
    `\nForge v2 Masterwork gate (≤ +${(MASTERWORK_GATE * 100).toFixed(0)}%): worst ${pctMw(masterworkWorst)} ${masterworkGatePassed ? 'PASS' : 'FAIL'} · Dmg ×${WEAPON_MASTERWORK_VALUES.damageMult} / Cad ×${WEAPON_MASTERWORK_VALUES.cadenceMult} / Ovc +${WEAPON_MASTERWORK_VALUES.overchargeAdd}`
  );
  {
    const worstBy = (k: 'dmg' | 'cad' | 'ovc' | 'module' | 'lone') =>
      masterworkRows.reduce((m, r) => Math.max(m, r[k].st, r[k].sw), 0);
    console.log(
      `  worst per option: Damage ${pctMw(worstBy('dmg'))} · Cadence ${pctMw(worstBy('cad'))} · Overcharge ${pctMw(worstBy('ovc'))} · Sealed affix kitted ${pctMw(worstBy('module'))} (lone worst case ${pctMw(worstBy('lone'))})`
    );
  }
  console.log(`\nFull report written to BALANCE_REPORT.md\n`);

  if (!allPassed) {
    process.exit(1);
  }
}

main();
