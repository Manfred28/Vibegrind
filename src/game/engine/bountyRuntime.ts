/**
 * Ticks the active Bounty mutators.
 */
import { soundEngine } from '../audio';
import { BOUNTY_MUTATORS, pickCompatibleSecondaryMutator } from '../bounties';
import { getScaledEnemyAttack } from '../defenseCompiler';
import { ROOK_RAID_TUNING } from '../enemies/rookDuelBoss';
import { ENEMY_ARCHETYPES } from '../enemyRegistry';
import {
  SpawnEdge,
  WORLD_H,
  WORLD_W,
  computeArenaBounds,
  hasActiveBountyMutator,
  spawnBlastRing,
  spawnFloatingText,
} from '../engineState';
import type { StormEyeHazard } from '../engineState';
import { getCanonicalEnemyHp } from '../progression';
import { spawnEnemy } from './enemySpawner';
import { emitHudSnapshot } from './hudSnapshot';
import type { EngineRuntime } from './runtime';

export function updateBountyRuntime(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  const bounty = w.activeBounty;
  if (!bounty) return;

  const p = w.player;
  const ab = w.arenaBounds;

  // 1. Crosswind Hold: brisk lateral wind gusts fighting Hold-the-Line positioning
  if (hasActiveBountyMutator(w, 'crosswind')) {
    w.crosswindTimer += dt;
    const cycle = 4.6;
    const gustDuration = 3.1;
    const phase = w.crosswindTimer % cycle;
    const cycleIdx = Math.floor(w.crosswindTimer / cycle);
    if (phase < gustDuration) {
      w.crosswindDir = cycleIdx % 2 === 0 ? 1 : -1;
      const env = Math.sin((phase / gustDuration) * Math.PI);
      w.crosswindStrength = env;
      const pushSpeed = 185 * env * w.crosswindDir;
      p.x = Math.max(ab.minX + 24, Math.min(ab.maxX - 24, p.x + pushSpeed * dt));
    } else {
      w.crosswindDir = 0;
      w.crosswindStrength = 0;
    }
  }

  // 2. EMP Squall Front: periodic sweeping lightning line with copper safe gap
  if (hasActiveBountyMutator(w, 'emp_squall') && w.enemies.length > 0) {
    w.empSquallTimer -= dt;
    if (w.empSquallTimer <= 0) {
      w.empSquallTimer = 7.4;
      const atk = getScaledEnemyAttack('body_collision', bounty.scaling.enemyAttackLevel, true);
      // 360° arena: random sweep axis and direction (was always top -> down)
      const axis: 'horizontal' | 'vertical' = Math.random() < 0.5 ? 'horizontal' : 'vertical';
      const forward = Math.random() < 0.5;
      const perpMin = axis === 'horizontal' ? ab.minX : ab.minY;
      const perpSpan = axis === 'horizontal' ? ab.maxX - ab.minX : ab.maxY - ab.minY;
      const perpPad = Math.min(140, perpSpan * 0.2);
      const gapCenter = perpMin + perpPad + Math.random() * Math.max(60, perpSpan - perpPad * 2);
      const travelMin = axis === 'horizontal' ? ab.minY : ab.minX;
      const travelMax = axis === 'horizontal' ? ab.maxY : ab.maxX;
      w.empSqualls.push({
        axis,
        pos: forward ? travelMin - 12 : travelMax + 12,
        speed: forward ? 195 : -195,
        gapCenter,
        gapHalfWidth: 74,
        age: 0,
        telegraphSec: 0.75,
        halfThickness: 12,
        damage: Math.max(12, Math.round(atk.damage * 0.72)),
        accuracy: atk.accuracy,
        triggeredPlayer: false,
      });
      soundEngine.playMawSonarPing();
    }
  }

  // 3. Twin-Link Conduits: tether living elite pairs with an arcing beam
  if (hasActiveBountyMutator(w, 'twin_link') && w.twinLinkConduits.length < 2) {
    const tetheredIds = new Set<number>();
    for (let i = 0; i < w.twinLinkConduits.length; i += 1) {
      tetheredIds.add(w.twinLinkConduits[i].enemyAId);
      tetheredIds.add(w.twinLinkConduits[i].enemyBId);
    }
    const freeElites = w.enemies.filter(
      (e) =>
        e.hp > 0 &&
        e.isElite &&
        !e.isConvoyPod &&
        !e.isBountyRival &&
        !ENEMY_ARCHETYPES[e.kind].isBoss &&
        !tetheredIds.has(e.id)
    );
    if (freeElites.length >= 2) {
      const atk = getScaledEnemyAttack('body_collision', bounty.scaling.enemyAttackLevel, true);
      w.twinLinkConduits.push({
        enemyAId: freeElites[0].id,
        enemyBId: freeElites[1].id,
        age: 0,
        telegraphSec: 0.85,
        damage: Math.max(10, Math.round(atk.damage * 0.6)),
        accuracy: atk.accuracy,
        hitCooldown: 0,
      });
    }
  }

  // 4. Bounty Hunter Rival: dives in mid-sortie with Gilded Baron-grade hull & Entry Ward to snatch Escrow crates
  if (
    hasActiveBountyMutator(w, 'bounty_rival') &&
    !bounty.rivalSpawnedThisStage &&
    w.enemies.length > 0 &&
    ((w.lootDrops.length > 0 && w.stageCombatElapsedSec >= (bounty.contract.rookArc === 'raid' ? 1.6 : 2.8)) ||
      (w.wave >= 2 && w.stageCombatElapsedSec >= 4.2) ||
      (bounty.contract.rookArc === 'raid' && w.stageCombatElapsedSec >= 7.5))
  ) {
    bounty.rivalSpawnedThisStage = true;
    const raid = bounty.contract.rookArc === 'raid';
    const edge: SpawnEdge = Math.random() < 0.5 ? 'left' : 'right';
    const entryX = edge === 'left' ? ab.minX - 28 : ab.maxX + 28;
    const entryY = ab.minY + (ab.maxY - ab.minY) * 0.34;
    spawnEnemy(
      rt,
      'siamese_sniper',
      true,
      edge,
      {
        x: entryX,
        y: entryY,
      },
      false,
      'Mercenary Bounty Rival'
    );
    const rival = w.enemies[w.enemies.length - 1];
    if (rival) {
      rival.isBountyRival = true;
      // "Calloway's Ante" step 2: a longer, hungrier raid (boosted snatch aggression).
      const escapeSec = raid ? ROOK_RAID_TUNING.escapeSec : 15.0;
      rival.rivalEscapeTimer = escapeSec;
      rival.rivalMaxEscapeTimer = escapeSec;
      // Scale like a hardy mid-sortie ace (comparable to Gilded Baron barge) so stray AoE cannot instagib off-screen
      const rivalBaseHp = getCanonicalEnemyHp(
        'treasure_cat',
        bounty.scaling.enemyLevel,
        false,
        false,
        false
      );
      rival.hp = Math.max(rival.hp, Math.round(rivalBaseHp * (raid ? ROOK_RAID_TUNING.hpMult : 1.15)));
      rival.maxHp = rival.hp;
      rival.radius = 30;
      rival.fireCooldown = raid ? ROOK_RAID_TUNING.firstVolleySec : 1.6;
      if (raid) rival.rivalRaid = true;
      rival.spawnWardTimer = 2.2;
      rival.spawnWardMax = 2.2;
      soundEngine.playWarrantStamp();
      const flashX = edge === 'left' ? ab.minX + 42 : ab.maxX - 42;
      spawnBlastRing(w, flashX, entryY, 105, '#F59E0B', false);
      spawnBlastRing(w, flashX, entryY, 64, '#F43F5E', false);
      spawnFloatingText(
        w,
        (ab.minX + ab.maxX) * 0.5,
        ab.minY + 115,
        'RIVAL MERCENARY INBOUND · INTERCEPT FOR DOUBLE SPOILS!',
        '#FDE047',
        1.26
      );
      rt.callbacks.onBountyRivalEvent?.({
        event: 'arrival',
        stolenCount: 0,
      });
    }
  }

  // 5. Black Market Heist: activate 2nd compatible mutator + double Escrow spoils when Flare is claimed!
  if (bounty.contract.variant === 'black_market_heist' && !bounty.heistDoubled) {
    const claimed = w.heistFlares.find((f) => f.state === 'claimed');
    if (claimed) {
      bounty.heistDoubled = true;
      const secId = pickCompatibleSecondaryMutator(bounty.contract.mutatorId);
      bounty.secondaryMutatorId = secId;
      const secSpec = BOUNTY_MUTATORS[secId];
      w.arenaBounds = computeArenaBounds(w);
      p.x = Math.max(w.arenaBounds.minX + 24, Math.min(w.arenaBounds.maxX - 24, p.x));
      p.y = Math.max(w.arenaBounds.minY + 24, Math.min(w.arenaBounds.maxY - 24, p.y));
      if (secId === 'eye_of_storm' && !w.stormEye) {
        w.stormEye = createStormEye(bounty.scaling.enemyAttackLevel);
      }
      w.waveBannerText = `HEIST ESCALATED · 2× SPOILS · +${secSpec.name.toUpperCase()}`;
      w.waveBannerTimer = 3.2;
      soundEngine.playWarrantStamp();
      soundEngine.playBossHorn();
      spawnBlastRing(w, claimed.x, claimed.y, 130, '#FB7185', true);
      spawnFloatingText(
        w,
        claimed.x,
        claimed.y - 36,
        `2× SPOILS LOCKED · +${secSpec.name.toUpperCase()}!`,
        '#FB7185',
        1.3
      );
      emitHudSnapshot(rt);
    }
  }
}

/** Shrinking safe zone for the Eye of the Storm mutator. */
export function createStormEye(attackLevel: number): StormEyeHazard {
  const stormAtk = getScaledEnemyAttack('body_collision', attackLevel, false);
  return {
    x: WORLD_W * 0.5,
    y: WORLD_H * 0.52,
    targetX: 340 + Math.random() * (WORLD_W - 680),
    targetY: 200 + Math.random() * (WORLD_H - 360),
    radius: 440,
    minRadius: 215,
    shrinkRate: 2.8,
    driftSpeed: 38,
    tickAccum: 0,
    damage: Math.max(10, Math.round(stormAtk.damage * 0.55)),
    accuracy: stormAtk.accuracy,
  };
}
