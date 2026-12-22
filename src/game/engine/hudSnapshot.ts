/**
 * Builds the HUD snapshot the React overlay renders.
 */
import { BOUNTY_MUTATORS, getContractFactionId } from '../bounties';
import {
  computeArmorMitigation,
  computeEvadeChance,
  getScaledEnemyAttack,
} from '../defenseCompiler';
import { BOSS_DISPLAY_NAMES, VOID_TOUCHED_PREFIX_BOSSES, isBossKind } from '../enemies/enemyMeta';
import { ENEMY_ARCHETYPES } from '../enemyRegistry';
import { EnemyUnit, EngineWorldState } from '../engineState';
import { getEternalLightCrownMeta } from '../eternalLight';
import { MAW_EVENT_SPECS, getCumulativeMawMutations } from '../mawDeepEvents';
import { getMawAreaLevel, isMawBossDepth } from '../mawUpgrades';
import { getEnemyLevel } from '../progression';
import { isActBossKind } from '../radioChatter';
import type { BossHudInfo, BountyHudInfo, HudSnapshot } from '../types';
import { getActiveModifierHandler } from './modifierHandlers';
import type { EngineRuntime } from './runtime';
import { HUD_KEEP_OUT_RECTS, HUD_TOP_CENTER_RECT, isDangerUnderRect } from './spawnDirector';

export function emitHudSnapshot(rt: EngineRuntime): void {
  rt.callbacks.onHudUpdate(buildHudSnapshot(rt));
}

export function buildHudSnapshot(rt: EngineRuntime): HudSnapshot {
  const w = rt.world;
  const p = w.player;
  const bossSnapshots = buildBossHudInfos(rt);
  const stage = w.activeStage;
  const waveEnemyLevel =
    w.activeBounty?.scaling.enemyAttackLevel ??
    w.activeBounty?.scaling.enemyLevel ??
    stage?.areaLevel ??
    getEnemyLevel(w.wave, false, false);
  const refAtk = getScaledEnemyAttack('tabby_pellet', waveEnemyLevel);
  const lightMit = computeArmorMitigation(
    w.defenseProfile.armor,
    refAtk.damage,
    w.defenseProfile.armorCap
  );
  const evadeChance = computeEvadeChance(
    w.defenseProfile.evasion,
    refAtk.accuracy,
    w.defenseProfile.evasionCap
  );
  const modHandler = getActiveModifierHandler(rt.world);

  return {
    hp: Math.ceil(p.hp),
    maxHp: p.maxHp,
    shield: Math.ceil(p.shield),
    maxShield: p.maxShield,
    shieldRecharging:
      p.maxShield > 0 && p.shield < p.maxShield && p.esDelayTimer <= 0,
    shieldDelayRemaining: Number(p.esDelayTimer.toFixed(1)),
    armor: w.defenseProfile.armor,
    armorLightMitPct: Math.round(lightMit * 100),
    evasion: w.defenseProfile.evasion,
    evadePct: Math.round(evadeChance * 100),
    hasAegisFuse: w.defenseProfile.hasAegisFuse,
    aegisCooldownSec: Number(p.aegisCooldown.toFixed(1)),
    hasSilkScarf: w.defenseProfile.hasSilkScarf,
    scarfCooldownSec: Number(p.scarfCooldown.toFixed(1)),
    hasCoreMantle: w.defenseProfile.hasCoreMantle,
    coreMantleCooldownSec: Number(p.coreMantleCooldown.toFixed(1)),
    hasSolarAstrolabe: w.defenseProfile.hasSolarAstrolabe,
    solarAstrolabeCooldownSec: Number(p.solarAstrolabePulseCd.toFixed(1)),
    hasCathedralRefractor: w.defenseProfile.hasCathedralRefractor,
    cathedralRefractorActive:
      w.defenseProfile.hasCathedralRefractor &&
      p.maxShield > 0 &&
      p.shield / p.maxShield >= 0.6,
    cathedralRefractorCooldownSec: Number(p.cathedralRefractorCd.toFixed(1)),
    wave: w.wave,
    totalWaves: w.totalStageWaves,
    stageId: stage?.id ?? 'act1-1',
    stageLabel: stage ? `${stage.code} ${stage.name}` : '1-1 Cloudline Patrol',
    waveEnemyLevel,
    isEndless: w.isEndless,
    enemiesRemaining:
      w.enemies.length + w.waveSpawnQueue.length + w.spawnWarnings.length,
    hudDangerTopLeft: isDangerUnderRect(w, HUD_KEEP_OUT_RECTS[0]),
    hudDangerBottomLeft: isDangerUnderRect(w, HUD_KEEP_OUT_RECTS[1]),
    hudDangerTopCenter: isDangerUnderRect(w, HUD_TOP_CENTER_RECT),
    score: w.score,
    kills: w.kills,
    activePlayerBullets: w.activePlayerBulletCount,
    activeEnemyBullets: w.activeEnemyBulletCount,
    peakBullets: w.peakBullets,
    overchargeEvents: w.overchargeEvents,
    fps: Math.round(w.fpsSmoothed),
    webSlowed: p.webSlowed,
    activeBlockIndex: w.castPlan
      ? p.castBlockCursor % Math.max(1, w.castPlan.blocks.length)
      : 0,
    dropsOnField: w.lootDrops.length,
    boss: bossSnapshots[0] ?? null,
    bosses: bossSnapshots.length > 0 ? bossSnapshots : undefined,
    waveModifier:
      modHandler && !modHandler.shouldHideHud?.(w)
        ? modHandler.getHudInfo(w)
        : null,
    bountyInfo: buildBountyHudInfo(w),
    bossLootWindowSec: w.bossLootWindowSec,
    waveBannerText: w.waveBannerText,
    lootCollectedCount: w.lootCollectedCount,
    pendingStageLootCount: w.lootCollectedCount,
    scriptedTutorialPairRemaining: w.lootDrops.filter(
      (d) => d.tutorialPair === 'ordnance'
    ).length,
    scriptedTutorialPairCollected: w.scriptedTutorialCollectedCount,
    scriptedDefensePairRemaining: w.lootDrops.filter(
      (d) => d.tutorialPair === 'defense'
    ).length,
    scriptedDefensePairCollected: w.scriptedDefenseCollectedCount,
    crackedBaronActive: Boolean(w.crackedBaron),
    awaitingBazaarWaveAdvance: w.awaitingBazaarWaveAdvance,
    hasArmoredEnemyOnField: w.enemies.some(
      (e) => e.maxArmor > 0 && (e.armor > 0 || e.armorBrokenTimer > 0)
    ),
    stageArmorBreaks: w.stageArmorBreaks,
    isSandboxRun: w.isSandboxRun,
    sandboxBossLabel: w.isSandboxRun
      ? `${stage?.finaleName ?? 'Boss'} · Start P${w.sandboxStartPhase}`
      : undefined,
    mawInfo: buildMawHudInfo(w),
    lightInfo: buildLightHudInfo(w, waveEnemyLevel),
  };
}

function buildBossHudInfos(rt: EngineRuntime): BossHudInfo[] {
  const w = rt.world;
  const bossEntities = w.enemies.filter(
    (e) => ENEMY_ARCHETYPES[e.kind].isBoss || e.isMiniboss
  );
  return bossEntities.map((b) => ({
    name: resolveBossDisplayName(rt, b),
    level: b.level,
    hp: Math.max(0, b.hp),
    maxHp: b.maxHp,
    armor: Math.max(0, b.armor),
    maxArmor: b.maxArmor,
    armorBroken: b.armorBrokenTimer > 0,
    phase: b.phase,
    isMiniboss: Boolean(b.isMiniboss),
    invulnerable: (b.invulnTimer ?? 0) > 0,
    invulnLabel:
      (b.invulnTimer ?? 0) > 0
        ? 'INVULNERABLE · SANCTUARY'
        : w.bossIntroHoldTimer > 0 && isActBossKind(b.kind) && !b.isMiniboss
          ? 'INCOMING'
          : (b.spawnWardTimer ?? 0) > 0
            ? 'ENTRY WARD · 75% DR'
            : undefined,
    staggered: (b.staggerTimer ?? 0) > 0,
    staggerBonusPct:
      (b.staggerTimer ?? 0) > 0
        ? Math.round(((b.staggerDamageMult ?? 1.35) - 1) * 100)
        : undefined,
  }));
}

function resolveBossDisplayName(rt: EngineRuntime, e: EnemyUnit): string {
  if (e.sunkenApex && e.minibossName) {
    return e.minibossName;
  }
  if (e.isConvoyBarge && e.minibossName) {
    return e.minibossName;
  }
  if (e.isStalker && e.minibossName) {
    return e.minibossName;
  }
  if (e.isMiniboss) {
    return e.minibossName ?? rt.world.activeStage?.finaleName ?? 'Miniboss';
  }
  if (isBossKind(e.kind)) {
    const base = BOSS_DISPLAY_NAMES[e.kind];
    if (e.kind === 'boss_solarius_light') {
      return `${base} · ${e.solariusAspect === 1 ? 'Solar Herald' : 'Crown of Dawn'}`;
    }
    return e.isTier2 && VOID_TOUCHED_PREFIX_BOSSES.has(e.kind) ? `Void-Touched ${base}` : base;
  }
  return rt.world.activeStage?.finaleName ?? rt.biome.bossName;
}

function buildBountyHudInfo(w: EngineWorldState): BountyHudInfo | null {
  if (!w.activeBounty) return null;
  const bountyMutator = BOUNTY_MUTATORS[w.activeBounty.contract.mutatorId];
  const liveRival = w.enemies.find((u) => u.isBountyRival && u.hp > 0);
  const maxAttempts = Math.max(1, w.activeBounty.maxAttempts ?? 1);
  const attemptNumber = Math.min(
    maxAttempts,
    Math.max(1, (w.activeBounty.contract.failedAttempts ?? 0) + 1)
  );
  return {
    variant: w.activeBounty.contract.variant,
    factionId: getContractFactionId(w.activeBounty.contract),
    markName: w.activeBounty.contract.markName,
    mutatorId: w.activeBounty.contract.mutatorId,
    mutatorName: bountyMutator.name,
    mutatorShortRule: bountyMutator.shortRule,
    accentHex: bountyMutator.accentHex,
    escrowItemCount: w.activeBounty.escrowItemCount,
    escrowOrbCount: w.activeBounty.escrowOrbCount,
    escrowScrip: w.activeBounty.escrowScrip,
    scaledLevel: w.activeBounty.scaling.enemyLevel,
    scaledAttackLevel: w.activeBounty.scaling.enemyAttackLevel,
    secondaryMutatorId: w.activeBounty.secondaryMutatorId ?? undefined,
    secondaryMutatorName: w.activeBounty.secondaryMutatorId
      ? BOUNTY_MUTATORS[w.activeBounty.secondaryMutatorId].name
      : undefined,
    secondaryMutatorShortRule: w.activeBounty.secondaryMutatorId
      ? BOUNTY_MUTATORS[w.activeBounty.secondaryMutatorId].shortRule
      : undefined,
    heistDoubled: w.activeBounty.heistDoubled || undefined,
    convoyPodsBroken:
      (w.activeBounty.convoyPodsTotal ?? 0) > 0
        ? w.activeBounty.convoyPodsBroken ?? 0
        : undefined,
    convoyPodsTotal:
      (w.activeBounty.convoyPodsTotal ?? 0) > 0
        ? w.activeBounty.convoyPodsTotal
        : undefined,
    bossRushRounds:
      w.activeBounty.contract.variant === 'boss_rush' ? w.totalStageWaves : undefined,
    bossRushStage:
      w.activeBounty.contract.variant === 'boss_rush'
        ? w.activeBounty.bossRushStage || w.wave
        : undefined,
    rivalActive: Boolean(liveRival) || undefined,
    rivalTimeRemainingSec: liveRival
      ? Number(Math.max(0, liveRival.rivalEscapeTimer ?? 0).toFixed(1))
      : undefined,
    rivalStolenCount:
      (w.activeBounty.rivalStolenCount ?? 0) > 0
        ? w.activeBounty.rivalStolenCount
        : undefined,
    attemptNumber,
    maxAttempts,
  };
}

function buildMawHudInfo(w: EngineWorldState): HudSnapshot['mawInfo'] {
  if (!w.isFinalMawRun || w.isSandboxRun) return null;
  return {
    depth: w.mawDepth,
    areaLevel: getMawAreaLevel(w.mawDepth),
    startDepth: w.mawStartDepth,
    tauntTier: w.mawTauntTier,
    isBossDepth: isMawBossDepth(w.mawDepth),
    shardsThisRun: w.mawShardsRunTotal,
    signetsThisRun: w.mawSignetsRunTotal,
    depthsClearedThisRun: Math.max(
      0,
      w.mawDepth - w.mawStartDepth + (w.awaitingMawBossDecision ? 1 : 0)
    ),
    awaitingBossDecision: w.awaitingMawBossDecision,
    bossDepthJustCleared: w.awaitingMawBossDecision ? w.mawDepth : undefined,
    voidInversionJustBreached:
      w.awaitingMawBossDecision && w.mawFirstM10ClearTriggered,
    activeEvent: w.mawActiveEvent ?? undefined,
    activeEventName: w.mawActiveEvent
      ? MAW_EVENT_SPECS[w.mawActiveEvent].name
      : undefined,
    activeBargains:
      w.mawActiveBargains.length > 0 ? [...w.mawActiveBargains] : undefined,
    bargainOffers:
      w.mawBargainOffers.length > 0 ? [...w.mawBargainOffers] : undefined,
    activeMutations: getCumulativeMawMutations(w.mawDepth),
    activeCatalysts:
      w.mawActiveCatalysts.length > 0 ? [...w.mawActiveCatalysts] : undefined,
    sunkenApexName: w.mawSunkenApexName ?? undefined,
  };
}

function buildLightHudInfo(
  w: EngineWorldState,
  waveEnemyLevel: number
): HudSnapshot['lightInfo'] {
  if (!w.isEternalLightRun || w.isSandboxRun) return null;
  return {
    stageNum: w.lightStageIndex,
    crown: w.lightCrown,
    crownRoman: getEternalLightCrownMeta(w.lightCrown).roman,
    areaLevel: w.activeStage?.areaLevel ?? waveEnemyLevel,
    sealsThisRun: w.lightSealsRunTotal,
    catalystsThisRun: w.lightCatalystsRunEarned.length,
    sealMult: getEternalLightCrownMeta(w.lightCrown).sealMult,
    solariusAspect: w.lightSolariusAspect,
  };
}
