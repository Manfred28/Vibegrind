/**
 * Bounty waves: Boss Rush rounds, Heist flares and stalkers.
 */
import { soundEngine } from '../audio';
import {
  BOUNTY_MUTATORS,
  BOUNTY_VARIANT_LABELS,
  MIN_BOSS_RUSH_ROUNDS,
  getBossRushRoundCount,
  getBossRushRoundHpScale,
  getBountyStalkerKindForStage,
} from '../bounties';
import { getStageConfig } from '../campaign';
import { ROOK_STALKER_HP_SCALE } from '../enemies/rookDuelBoss';
import { hasActiveBountyMutator, spawnFloatingText } from '../engineState';
import type { ActiveBountyRuntime } from '../engineState';
import { BountyBossKind } from '../types';
import { WAVE_MODIFIER_HANDLERS } from '../waveModifiers';
import { spawnEnemy } from './enemySpawner';
import type { EngineRuntime } from './runtime';
import { resolveOpenEdge } from './spawnDirector';

/** Stalker bosses harry the player mid-hunt rather than duel at full force. See ADR 0016. */
const STALKER_ATTACK_LEVEL_OFFSET = 15;

/** Boss Rush (Tri-Ace Warrant): consecutive scaled boss rounds, zero trash waves. */
export function setupBossRushRound(
  rt: EngineRuntime,
  bounty: ActiveBountyRuntime,
  waveNum: number
): void {
  const w = rt.world;
  const stage = w.activeStage ?? getStageConfig(1, 1);
  const areaLevel = bounty.scaling.enemyLevel;
  const ab = w.arenaBounds;
  const centerX = (ab.minX + ab.maxX) * 0.5;
  w.activeWaveModifier = null;
  soundEngine.playBossHorn();
  if (waveNum === 1) {
    soundEngine.playWarrantStamp();
  } else {
    // Brief breather heal between Tri-Ace boss rounds
    w.player.hp = Math.min(w.player.maxHp, Math.round(w.player.hp + w.player.maxHp * 0.25));
    w.player.shield = w.player.maxShield;
    w.player.esDelayTimer = 0;
  }
  bounty.bossRushStage = waveNum;
  const roundCount = getBossRushRoundCount(bounty.contract);
  const rushKinds: BountyBossKind[] =
    bounty.contract.bossRushKinds && bounty.contract.bossRushKinds.length >= MIN_BOSS_RUSH_ROUNDS
      ? bounty.contract.bossRushKinds
      : ['boss_zeppelin', 'boss_arachne', 'boss_ignis'];
  const bossKind = rushKinds[Math.min(rushKinds.length - 1, waveNum - 1)];
  const hpScale =
    bounty.contract.bossHpScales?.[bossKind] ?? getBossRushRoundHpScale(waveNum, roundCount);
  const evoTier =
    bounty.contract.bossEvolutionTiers?.[bossKind] ??
    (Math.min(2, Math.max(1, Math.ceil((areaLevel - 40) / 10))) as 1 | 2);
  w.waveBannerText =
    roundCount === 3
      ? `TRI-ACE WARRANT · ROUND ${waveNum}/3 (Lv ${areaLevel})`
      : `WARRANT NO. 7 · ROUND ${waveNum}/${roundCount} (Lv ${areaLevel})`;
  w.waveBannerTimer = 2.8;
  spawnEnemy(
    rt,
    bossKind,
    false,
    'top',
    { x: centerX, y: -115 },
    false,
    undefined,
    Boolean((stage.isEndlessDark || stage.isEternalLight) && bossKind !== 'boss_nyx_void'),
    bossKind === 'boss_nyx_void' ? evoTier : undefined
  );
  const spawnedBoss = w.enemies[w.enemies.length - 1];
  if (spawnedBoss) {
    spawnedBoss.hp = Math.max(1, Math.round(spawnedBoss.hp * hpScale));
    spawnedBoss.maxHp = spawnedBoss.hp;
  }
  if (hasActiveBountyMutator(w, 'flak_barrage')) {
    WAVE_MODIFIER_HANDLERS.flak_barrage.setupWave(rt.modifierCtx, waveNum);
  }
}

export function setupBountyWave(
  rt: EngineRuntime,
  bounty: ActiveBountyRuntime,
  waveNum: number
): void {
  const w = rt.world;
  const totalWaves = w.totalStageWaves;
  const areaLevel = bounty.scaling.enemyLevel;
  const ab = w.arenaBounds;
  const centerX = (ab.minX + ab.maxX) * 0.5;
  const centerY = (ab.minY + ab.maxY) * 0.5;
  bounty.stalkerSpawnedOnWave = false;
  const mut = BOUNTY_MUTATORS[bounty.contract.mutatorId];
  const secMut = bounty.secondaryMutatorId ? BOUNTY_MUTATORS[bounty.secondaryMutatorId] : null;
  const variantPrefix = BOUNTY_VARIANT_LABELS[bounty.contract.variant];
  w.waveBannerText = `${variantPrefix.badge.toUpperCase()} · Wave ${waveNum}/${totalWaves} · ${mut.name}${secMut ? ` + ${secMut.name}` : ''} (Lv ${areaLevel})`;
  w.waveBannerTimer = waveNum === 1 ? 3.2 : 2.1;
  if (waveNum === 1) {
    soundEngine.playWarrantStamp();
  }
  // Black Market Heist: drop crimson Signal Flare mid-stage on Wave 2!
  if (
    bounty.contract.variant === 'black_market_heist' &&
    waveNum === 2 &&
    !bounty.heistDoubled
  ) {
    w.heistFlares.push({
      x: centerX,
      y: centerY - 20,
      radius: 58,
      age: 0,
      maxAge: 24,
      chargeSec: 0,
      state: 'active',
    });
    soundEngine.playWarrantStamp();
    spawnFloatingText(
      w,
      centerX,
      centerY - 92,
      'BLACK MARKET FLARE · HOLD RING FOR 2× SPOILS!',
      '#FB7185',
      1.22
    );
  }
  spawnWaveStalker(rt, bounty, waveNum);
}

/** Stalker Hunt (Hunter's Mark): warp in an unkillable Stalker Ace mid-wave to harry Barnaby! */
function spawnWaveStalker(rt: EngineRuntime, bounty: ActiveBountyRuntime, waveNum: number): void {
  const w = rt.world;
  const stage = w.activeStage ?? getStageConfig(1, 1);
  const ab = w.arenaBounds;
  const centerX = (ab.minX + ab.maxX) * 0.5;
  if (bounty.contract.variant === 'stalker_hunt' && waveNum >= 1 && bounty.contract.rookArc === 'stalker') {
    // "Calloway's Ante" step 1: Rook himself is the stalker (duel kit, tuned HP, warps out).
    const sideEdge = resolveOpenEdge(w, waveNum % 2 === 1 ? 'left' : 'right');
    spawnEnemy(rt, 'boss_rook', false, sideEdge, undefined, false, 'Rook Calloway');
    const rookStalker = w.enemies[w.enemies.length - 1];
    if (rookStalker) {
      rookStalker.isStalker = true;
      rookStalker.stalkerRetreatTimer = 9.0;
      rookStalker.hp = Math.max(1, Math.round(rookStalker.hp * ROOK_STALKER_HP_SCALE));
      rookStalker.maxHp = rookStalker.hp;
      spawnFloatingText(w, centerX, ab.minY + 95, 'ROOK CALLOWAY INBOUND!', '#FDE047', 1.2);
    }
  } else if (bounty.contract.variant === 'stalker_hunt' && waveNum >= 2) {
    const stalkerKind = getBountyStalkerKindForStage(stage.id);
    spawnEnemy(
      rt,
      stalkerKind,
      false,
      'top',
      { x: centerX + (waveNum % 2 === 1 ? -190 : 190), y: -95 },
      false,
      'Stalker Hunter Ace',
      Boolean((stage.isEndlessDark || stage.isEternalLight) && stalkerKind !== 'boss_nyx_void'),
      stalkerKind === 'boss_nyx_void' ? 1 : undefined
    );
    const stalker = w.enemies[w.enemies.length - 1];
    if (stalker) {
      stalker.isStalker = true;
      stalker.stalkerRetreatTimer = 6.5;
      // HP is already rolled, so this only softens its attacks (about -25% damage).
      stalker.level = Math.max(1, stalker.level - STALKER_ATTACK_LEVEL_OFFSET);
      stalker.hp = Math.max(1, Math.round(stalker.hp * 0.72));
      stalker.maxHp = stalker.hp;
      spawnFloatingText(
        w,
        stalker.x,
        ab.minY + 95,
        'HUNTER STALKER INBOUND!',
        '#A855F7',
        1.2
      );
    }
  }
}
