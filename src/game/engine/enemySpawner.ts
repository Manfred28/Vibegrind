/**
 * Creates enemy units at the level, health and armor of the current mode.
 */
import { ENEMY_ARCHETYPES } from '../enemyRegistry';
import { BOSS_INTRO_HOLD_SEC, EnemyKind, SpawnEdge, hasActiveBountyMutator } from '../engineState';
import { MAW_TAUNT_TIERS } from '../mawUpgrades';
import {
  getCanonicalEnemyHp,
  getEnemyLevel,
  getWaveDropDensityScale,
  rollEnemyArmor,
} from '../progression';
import { getBossIntroStoryId, hasSeenBossFirstIntro, isActBossKind } from '../radioChatter';
import type { EngineRuntime } from './runtime';
import { applySandboxBossPhase } from './sandboxPhase';
import { ENTRY_GRACE_SEC } from './spawnDirector';

export function spawnEnemy(
  rt: EngineRuntime,
  kind: EnemyKind,
  isElite = false,
  edge: SpawnEdge = 'top',
  forcedPos?: { x: number; y: number },
  isMiniboss = false,
  minibossName?: string,
  isTier2 = false,
  bossEvolutionTier?: 1 | 2 | 3 | 4 | 5,
  swarmMeta?: { packId?: number; ribbonIndex?: number; dir?: 1 | -1 },
  anchorBearing?: number
): void {
  const w = rt.world;
  const handler = ENEMY_ARCHETYPES[kind];
  const hpLevel =
    w.activeBounty?.scaling.enemyLevel ??
    w.activeStage?.areaLevel ??
    getEnemyLevel(w.wave, isElite, handler.isBoss);
  const attackLevel =
    w.activeBounty?.scaling.enemyAttackLevel ?? hpLevel;
  const init = handler.initSpawn({ world: w, edge, forcedPos, anchorBearing });

  const baseHp = getCanonicalEnemyHp(kind, hpLevel, isElite, isMiniboss, isTier2);
  const mawTauntHpMult = w.isFinalMawRun
    ? MAW_TAUNT_TIERS[w.mawTauntTier].enemyHpMult
    : 1;
  const earlyCampaignHpMult =
    !w.activeBounty &&
    !w.isFinalMawRun &&
    w.activeStage &&
    !w.activeStage.isEndlessDark &&
    !w.activeStage.isEternalLight
      ? w.activeStage.actNumber === 1
        ? w.activeStage.stageIndex <= 2
          ? 0.8
          : 0.85
        : w.activeStage.actNumber === 2
          ? w.activeStage.stageIndex === 1
            ? 0.92
            : w.activeStage.stageIndex === 2
              ? 0.95
              : 1
          : 1
      : 1;
  // Double Boss Bounties scale each boss to 56% HP (~10% below 62%) so dual encounters stay crisp and fair across all tiers
  const hp =
    w.activeBounty?.contract.variant === 'double_boss' && handler.isBoss
      ? Math.max(1, Math.round(baseHp * 0.56))
      : Math.max(1, Math.round(baseHp * mawTauntHpMult * earlyCampaignHpMult));
  const isArmoredBounty = hasActiveBountyMutator(w, 'armored_fleet');
  const isAct3IntroRegular =
    !w.scriptedAct3ArmorMobSpawned &&
    !w.activeBounty &&
    !w.activeStage?.isEndlessDark &&
    w.activeStage?.actNumber === 3 &&
    !isElite &&
    !isMiniboss &&
    !handler.isBoss &&
    kind !== 'treasure_cat';
  if (isAct3IntroRegular) {
    w.scriptedAct3ArmorMobSpawned = true;
  }
  const armor = rollEnemyArmor(kind, hpLevel, isElite, isMiniboss, hp, {
    forceArmor: isArmoredBounty || isAct3IntroRegular,
    actNumber: w.activeBounty
      ? 5
      : w.activeStage?.isEndlessDark
        ? 5
        : w.activeStage?.actNumber,
  });
  const modDropMult =
    handler.usesFixedDropChance || isMiniboss
      ? 1.0
      : (w.activeWaveModifier?.dropChanceMult ?? 1.0);
  const densityScale =
    handler.usesFixedDropChance || isMiniboss ? 1.0 : getWaveDropDensityScale(w.wave);
  const dropChance = Math.min(
    0.95,
    handler.getBaseDropChance(isElite, isMiniboss) * modDropMult * densityScale
  );

  // Deep Endless Dark (D-15+, Lv 55+) & Eternal Light brief Entry Ward (75% DR) prevents instant spawn-deletion before opening volleys
  const isDarkWardEligible =
    Boolean(
      w.activeStage?.isEndlessDark ||
        w.activeStage?.isEternalLight ||
        w.activeBounty ||
        w.isFinalMawRun
    ) &&
    hpLevel >= 55 &&
    (handler.isBoss || isMiniboss || isElite);
  const spawnWardSec = isDarkWardEligible
    ? handler.isBoss
      ? 2.2
      : isMiniboss
        ? 1.5
        : 1.0
    : 0;

  w.enemies.push({
    id: w.nextEnemyId++,
    kind,
    level: attackLevel,
    x: init.x,
    y: init.y,
    vx: init.vx,
    vy: init.vy,
    angle: handler.isBoss && !isMiniboss ? Math.PI / 2 : Math.atan2(w.player.y - init.y, w.player.x - init.x),
    radius: handler.getRadius(isElite, isMiniboss),
    hp,
    maxHp: hp,
    armor,
    maxArmor: armor,
    armorBrokenTimer: 0,
    fireCooldown: handler.getInitialFireCooldown(),
    stateTimer: 0,
    telegraphTimer: 0,
    telegraphAngle:
      handler.isBoss && !isMiniboss ? Math.PI / 2 : Math.atan2(w.player.y - init.y, w.player.x - init.x),
    hitFlash: 0,
    igniteDps: 0,
    igniteTimer: 0,
    igniteTickAccum: 0,
    napalmTickAccum: 0,
    scorchedTimer: 0,
    scorchedBonus: 0,
    sunderTimer: 0,
    sunderBonus: 0,
    phase: 1,
    spiralAngle: Math.random() * Math.PI * 2,
    orbitDir: Math.random() < 0.5 ? 1 : -1,
    targetX: init.targetX,
    targetY: init.targetY,
    scoreValue: handler.getScoreValue(isElite, isMiniboss),
    dropChance,
    isElite: isElite || isMiniboss,
    isMiniboss,
    minibossName,
    isTier2,
    bossEvolutionTier,
    spawnEdge: edge,
    // Universal entry grace: every regular unit is an edge entry in the 360° arena (bosses keep their intro beats).
    entryGraceTimer: handler.isBoss && !isMiniboss ? 0 : ENTRY_GRACE_SEC,
    spawnWardTimer: spawnWardSec,
    spawnWardMax: spawnWardSec,
    treasureDir: init.treasureDir,
    treasureBaseY: init.treasureBaseY,
    sparkleTimer: 0,
    swarmPackId: swarmMeta?.packId,
    swarmRibbonIndex: swarmMeta?.ribbonIndex,
    swarmDir: swarmMeta?.dir,
    recoilTimer: 0,
    spawnAnimTimer: 0.32,
    phaseShiftTimer: 0,
    solariusCrown: kind === 'boss_solarius_light' ? w.lightCrown : undefined,
    solariusAspect:
      kind === 'boss_solarius_light'
        ? (w.lightSolariusAspect ?? (w.lightStageIndex === 5 ? 1 : 2))
        : undefined,
  });

  const spawned = w.enemies[w.enemies.length - 1];
  if (w.isSandboxRun && handler.isBoss && !isMiniboss && w.sandboxStartPhase > 1) {
    applySandboxBossPhase(spawned, w.sandboxStartPhase);
  }

  if (isActBossKind(kind) && !isMiniboss) {
    if (
      w.enableBossIntroHold &&
      !hasSeenBossFirstIntro(kind, Array.from(w.bossIntroSeenIds))
    ) {
      w.bossIntroSeenIds.add(getBossIntroStoryId(kind));
      w.bossIntroHoldTimer = Math.max(w.bossIntroHoldTimer, BOSS_INTRO_HOLD_SEC);
      w.player.fireTimer = Math.max(w.player.fireTimer, 0.14);
    }
    rt.callbacks.onBossSpawned?.({
      bossKind: kind,
      evolutionTier: bossEvolutionTier,
    });
  } else if (kind === 'treasure_cat') {
    rt.callbacks.onBaronSpawned?.();
  }
}
