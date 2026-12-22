/**
 * Finale waves for stages and contracts.
 */
import { soundEngine } from '../audio';
import { getPrimaryBossKindForStage } from '../bounties';
import { getStageConfig } from '../campaign';
import { BOSS_DISPLAY_NAMES, VOID_TOUCHED_PREFIX_BOSSES } from '../enemies/enemyMeta';
import { EnemyKind, hasActiveBountyMutator } from '../engineState';
import type { ActiveBountyRuntime } from '../engineState';
import { BountyBossKind } from '../types';
import { WAVE_MODIFIER_HANDLERS } from '../waveModifiers';
import { spawnEnemy } from './enemySpawner';
import type { EngineRuntime } from './runtime';
import { resolveOpenEdge } from './spawnDirector';

const VOID_REGULAR_KINDS = new Set<EnemyKind>([
  'void_sphynx',
  'void_maine_coon',
  'void_tuxedo',
  'eldritch_mawcat',
  'eldritch_ocular',
]);

/** Last wave of a stage: the stage or contract boss, or a miniboss with escorts. */
export function setupFinaleWave(rt: EngineRuntime, waveNum: number): void {
  const w = rt.world;
  const bounty = w.activeBounty;
  const stage = w.activeStage ?? getStageConfig(1, 1);
  const areaLevel = bounty ? bounty.scaling.enemyLevel : stage.areaLevel;
  w.activeWaveModifier = null;
  soundEngine.playBossHorn();
  const escortKind = rt.biome.regularEnemyKinds[0];

  if (bounty && bounty.contract.variant === 'convoy_intercept') {
    spawnConvoyFinale(rt, bounty, escortKind);
  } else if (bounty && bounty.contract.rookArc === 'duel') {
    // "Calloway's Ante" step 3 (Phase 5): the Rook duel replaces the finale boss.
    w.waveBannerText = `THE DUEL · ROOK CALLOWAY · SABLE LURCHER (Lv ${areaLevel})`;
    w.waveBannerTimer = 3.2;
    const duelEdge = resolveOpenEdge(w, Math.random() < 0.5 ? 'left' : 'right');
    spawnEnemy(rt, 'boss_rook', false, duelEdge, undefined, false, 'Rook Calloway');
  } else if (bounty && bounty.contract.finaleBossKind) {
    spawnAuthoredFinaleBoss(rt, bounty, bounty.contract.finaleBossKind);
  } else if (bounty && bounty.contract.variant === 'double_boss') {
    spawnDoubleBossFinale(rt, bounty);
  } else if (bounty && stage.isEternalLight && stage.isBossStage) {
    // Solarius is never a Bounty target (§8.2): a contract on Herald's Transept (L-5) brings
    // the stage's act-boss Mark instead, at the contract's level.
    const markBoss = getPrimaryBossKindForStage(stage.id);
    w.waveBannerText = `BOUNTY · ${stage.code} · Lv ${areaLevel}`;
    w.waveBannerTimer = 2.8;
    w.waveSpawnQueue.push({ kind: markBoss, delay: 0.9, isTier2: markBoss !== 'boss_nyx_void' });
  } else if (stage.isBossStage) {
    const isTier2Boss = Boolean(
      stage.isTier2Boss || (stage.isEndlessDark && stage.finaleEnemyKind !== 'boss_nyx_void')
    );
    const resolvedEvoTier =
      bounty && stage.finaleEnemyKind === 'boss_nyx_void' && stage.bossEvolutionTier
        ? (Math.min(2, stage.bossEvolutionTier) as 1 | 2)
        : stage.bossEvolutionTier;
    w.waveBannerText = isTier2Boss
      ? `VOID BOSS · ${stage.finaleName} · Lv ${areaLevel}`
      : `${stage.finaleName} · Lv ${areaLevel}`;
    w.waveBannerTimer = 2.8;
    w.waveSpawnQueue.push({
      kind: stage.finaleEnemyKind,
      delay: 0.9,
      isTier2: isTier2Boss,
      bossEvolutionTier: resolvedEvoTier,
    });
  } else {
    const minibossTier2 = Boolean(
      stage.isEndlessDark && !VOID_REGULAR_KINDS.has(stage.finaleEnemyKind)
    );
    w.waveBannerText = `Miniboss · ${stage.finaleName} (Lv ${areaLevel})`;
    w.waveBannerTimer = 2.6;
    w.waveSpawnQueue.push({
      kind: stage.finaleEnemyKind,
      delay: 0.85,
      isMiniboss: true,
      minibossName: stage.finaleName,
      isTier2: minibossTier2,
    });
    w.waveSpawnQueue.push({ kind: escortKind, delay: 1.8, edge: 'left' });
    w.waveSpawnQueue.push({ kind: escortKind, delay: 0.6, edge: 'right' });
  }
  if (hasActiveBountyMutator(w, 'flak_barrage')) {
    WAVE_MODIFIER_HANDLERS.flak_barrage.setupWave(rt.modifierCtx, waveNum);
  }
}

function spawnConvoyFinale(
  rt: EngineRuntime,
  bounty: ActiveBountyRuntime,
  escortKind: EnemyKind
): void {
  const w = rt.world;
  const stage = w.activeStage ?? getStageConfig(1, 1);
  const areaLevel = bounty.scaling.enemyLevel;
  const ab = w.arenaBounds;
  const centerX = (ab.minX + ab.maxX) * 0.5;
  w.waveBannerText = `CONVOY INTERCEPT · ARMORED CARGO DREADNOUGHT (Lv ${areaLevel})`;
  w.waveBannerTimer = 3.0;
  bounty.convoyPodsTotal = 3;
  bounty.convoyPodsBroken = 0;
  spawnEnemy(
    rt,
    'boss_zeppelin',
    false,
    'top',
    { x: centerX, y: -115 },
    false,
    'Armored Cargo Dreadnought',
    Boolean(stage.isEndlessDark)
  );
  const flagship = w.enemies[w.enemies.length - 1];
  if (flagship) {
    flagship.isConvoyBarge = true;
    flagship.hp = Math.max(1, Math.round(flagship.hp * 0.85));
    flagship.maxHp = flagship.hp;
    const podHp = Math.max(120, Math.round(flagship.maxHp * 0.24));
    for (let pi = 0; pi < 3; pi += 1) {
      const ang = (pi / 3) * Math.PI * 2;
      spawnEnemy(
        rt,
        'tabby_scout',
        true,
        'top',
        {
          x: flagship.x + Math.cos(ang) * 105,
          y: flagship.y + Math.sin(ang) * 75,
        },
        false,
        `Strongbox Cargo Pod ${pi + 1}`
      );
      const pod = w.enemies[w.enemies.length - 1];
      if (pod) {
        pod.isConvoyPod = true;
        pod.convoyPodIndex = pi;
        pod.hp = podHp;
        pod.maxHp = podHp;
        pod.radius = 28;
      }
    }
  }
  w.waveSpawnQueue.push({ kind: escortKind, delay: 1.8, edge: 'left', isElite: true });
  w.waveSpawnQueue.push({ kind: escortKind, delay: 0.9, edge: 'right', isElite: true });
}

/** Authored finale (Phase 5): e.g. Treasury step 3 sends the Vault King. */
function spawnAuthoredFinaleBoss(
  rt: EngineRuntime,
  bounty: ActiveBountyRuntime,
  finaleKind: BountyBossKind
): void {
  const w = rt.world;
  const stage = w.activeStage ?? getStageConfig(1, 1);
  const areaLevel = bounty.scaling.enemyLevel;
  const ab = w.arenaBounds;
  const centerX = (ab.minX + ab.maxX) * 0.5;
  w.waveBannerText = `BOUNTY · ${BOSS_DISPLAY_NAMES[finaleKind].toUpperCase()} (Lv ${areaLevel})`;
  w.waveBannerTimer = 3.0;
  spawnEnemy(
    rt,
    finaleKind,
    false,
    'top',
    { x: centerX, y: -115 },
    false,
    undefined,
    Boolean(stage.isEndlessDark && VOID_TOUCHED_PREFIX_BOSSES.has(finaleKind)),
    finaleKind === 'boss_nyx_void' ? (bounty.contract.bossEvolutionTiers?.boss_nyx_void ?? 2) : undefined
  );
  const finaleBoss = w.enemies[w.enemies.length - 1];
  const finaleScale = bounty.contract.bossHpScales?.[finaleKind];
  if (finaleBoss && finaleScale) {
    finaleBoss.hp = Math.max(1, Math.round(finaleBoss.hp * finaleScale));
    finaleBoss.maxHp = finaleBoss.hp;
  }
}

function spawnDoubleBossFinale(rt: EngineRuntime, bounty: ActiveBountyRuntime): void {
  const w = rt.world;
  const stage = w.activeStage ?? getStageConfig(1, 1);
  const areaLevel = bounty.scaling.enemyLevel;
  const ab = w.arenaBounds;
  const primaryBoss = getPrimaryBossKindForStage(stage.id);
  const companionBoss = bounty.contract.companionBossKind ?? 'boss_nyx_void';
  const evoTier = (bounty.contract.bossEvolutionTiers?.boss_nyx_void ??
    Math.min(2, Math.max(1, Math.ceil((areaLevel - 40) / 10)))) as 1 | 2 | 3 | 4 | 5;
  w.waveBannerText = `BOUNTY · Twin-Crown Dual Bosses (Lv ${areaLevel})`;
  w.waveBannerTimer = 3.2;
  spawnEnemy(
    rt,
    primaryBoss,
    false,
    'top',
    { x: ab.minX + (ab.maxX - ab.minX) * 0.33, y: -115 },
    false,
    undefined,
    Boolean((stage.isEndlessDark || stage.isEternalLight) && primaryBoss !== 'boss_nyx_void'),
    primaryBoss === 'boss_nyx_void' ? evoTier : undefined
  );
  spawnEnemy(
    rt,
    companionBoss,
    false,
    'top',
    { x: ab.minX + (ab.maxX - ab.minX) * 0.67, y: -115 },
    false,
    undefined,
    Boolean((stage.isEndlessDark || stage.isEternalLight) && companionBoss !== 'boss_nyx_void'),
    companionBoss === 'boss_nyx_void' ? evoTier : undefined
  );
}
