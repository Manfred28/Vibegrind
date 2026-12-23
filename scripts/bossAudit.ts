import { ENEMY_ARCHETYPES } from '../src/game/enemyRegistry';
import {
  ENEMY_BULLET_CAP,
  EnemyKind,
  EnemyUnit,
  EngineWorldState,
  PLAYER_BODY_CONTACT_RADIUS,
  WORLD_H,
  WORLD_W,
  computeArenaBounds,
  createInitialWorldState,
} from '../src/game/engineState';
import type { BountyMutatorId } from '../src/game/types';
import { getPillarExcludedMutators } from '../src/game/bounties';

const MAW_EXCLUDED_ARENAS = new Set<BountyMutatorId>(getPillarExcludedMutators('maw'));
import {
  updateBossBeams,
  updateEnemyBullets,
  updateEnemyHooks,
  updateHaloMines,
  updateLavaFissures,
  updateMawJawRails,
  updateMawLanterns,
  updatePrismPylons,
  updatePrismTripwires,
  updateRuneSeals,
  updateSanctuaryZones,
  updateSolarSundials,
  updateVaultLockboxes,
  updateWebSlowZones,
} from '../src/game/engine/hazardsSystem';
import { getCanonicalEnemyHp } from '../src/game/progression';
import { ROOK_LANE_HALF_WIDTH, ROOK_LANE_SPACING } from '../src/game/enemies/rookDuelBoss';
import { buildDevBTierKitForEndgameLevel, buildFinalMawStageConfig } from '../src/game/campaign';
import { CASE_FILES, getCapstoneSecondaryChoices } from '../src/game/caseFiles';
import { compileCastPlan } from '../src/game/chainCompiler';
import { compileDefenseProfile, evaluateDefenseMetrics, getScaledEnemyAttack } from '../src/game/defenseCompiler';
import { evaluateBuildForAct } from '../src/game/balanceAnalyzer';
import {
  computeBountyScalingForFrontier,
  getBossRushRoundHpScale,
  getContractScalingFrontier,
} from '../src/game/bounties';

/**
 * Roaming (non-top-anchored) bosses. Being low in the arena is their normal state, so the
 * top-anchored "body dive-slam" detector (boss.y >= 320) doesn't apply; their edge dives are
 * fingerprinted separately (`usesEdgeChevronDives`) from their telegraphs.
 */
const ROAMING_BOSS_KINDS = new Set<EnemyKind>(['boss_rook']);

/** Closest point on segment AB to P. */
function closestOnSegment(ax: number, ay: number, bx: number, by: number, px: number, py: number): { x: number; y: number; d: number } {
  const vx = bx - ax;
  const vy = by - ay;
  const len2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / len2));
  const x = ax + vx * t;
  const y = ay + vy * t;
  return { x, y, d: Math.hypot(px - x, py - y) };
}
import type { EnemyArchetypeHandler, EnemyBehaviorContext } from '../src/game/enemies/types';

// ==================== DETERMINISTIC SEEDED PRNG ====================

function installSeededRandom(seed: number): () => void {
  const original = Math.random;
  let state = seed >>> 0;
  Math.random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => {
    Math.random = original;
  };
}

// ==================== BOSS SIMULATION HARNESS ====================

interface BossAuditCheck {
  id: string;
  bossKind: string;
  passed: boolean;
  summary: string;
  detail: string;
}

interface BossFeatureVector {
  bossKind: EnemyKind;
  usesBossBeam: boolean;
  usesGiantProjectile: boolean;
  usesWebSlowZones: boolean;
  usesMultiLaneSkewer: boolean;
  usesLavaFissures: boolean;
  usesBoneCageOrSmash: boolean;
  usesVoidWells: boolean;
  usesBodyDiveSlam: boolean;
  usesWaveBullets: boolean;
  usesMawLanterns: boolean;
  usesMawJawRails: boolean;
  usesPrismPylons: boolean;
  usesPrismTripwires: boolean;
  usesHaloMines: boolean;
  usesSolarSundials: boolean;
  usesVaultLockboxes: boolean;
  usesEdgeChevronDives: boolean;
  spawnsAdds: boolean;
}

interface SimulationStats {
  totalHits: number;
  regularBulletHits: number;
  maxDryGapSec: number;
  hitsBySource: Record<string, number>;
  specialThreatXs: number[];
  specialMinDistToPlayer: number;
  beamSweepDegs: number[];
  minWebSlowMult: number;
  maxWebRadius: number;
  maxBossY: number;
  minBossX: number;
  maxBossX: number;
  sawIntraPhaseLull: boolean;
  maxIntraPhaseLull: number;
  sawGiantProjectile: boolean;
  sawBossBeam: boolean;
  sawWebZones: boolean;
  sawMultiLaneSkewer: boolean;
  sawLavaFissures: boolean;
  sawBoneCageOrSmash: boolean;
  sawVoidWells: boolean;
  sawBodyDiveSlam: boolean;
  sawWaveBullets: boolean;
  sawMawLanterns: boolean;
  sawMawJawRails: boolean;
  sawPrismPylons: boolean;
  sawPrismTripwires: boolean;
  sawHaloMines: boolean;
  sawSolarSundials: boolean;
  sawVaultLockboxes: boolean;
  sawEdgeChevronDives: boolean;
  spawnedAddsCount: number;
}

function getBossAreaLevel(kind: EnemyKind): number {
  if (kind === 'boss_zeppelin') return 10;
  if (kind === 'boss_arachne') return 20;
  if (kind === 'boss_ignis') return 30;
  if (kind === 'boss_purrdition') return 40;
  if (kind === 'boss_vault_king') return 85;
  if (kind === 'boss_maw_leviathan') return 95;
  if (kind === 'boss_solarius_light') return 100;
  return 50;
}

function spawnBossIntoWorld(
  world: EngineWorldState,
  handler: EnemyArchetypeHandler,
  level: number
): EnemyUnit {
  const init = handler.initSpawn({ world, edge: 'top' });
  const maxHp = getCanonicalEnemyHp(handler.kind, level, false, false);
  const boss: EnemyUnit = {
    id: world.nextEnemyId++,
    kind: handler.kind,
    radius: handler.getRadius(false, false),
    hp: maxHp,
    maxHp,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    level,
    scoreValue: handler.getScoreValue(false, false),
    fireCooldown: handler.getInitialFireCooldown(),
    stateTimer: 0,
    phase: 1,
    angle: Math.PI / 2,
    spiralAngle: 0,
    orbitDir: 1,
    hitFlash: 0,
    igniteDps: 0,
    igniteTimer: 0,
    igniteTickAccum: 0,
    napalmTickAccum: 0,
    scorchedTimer: 0,
    scorchedBonus: 0,
    sunderTimer: 0,
    sunderBonus: 0,
    isElite: false,
    dropChance: 1,
    telegraphTimer: 0,
    telegraphAngle: Math.PI / 2,
    ...init,
  };
  world.enemies.push(boss);
  return boss;
}

function makeBehaviorCtx(
  world: EngineWorldState,
  level: number,
  onAddSpawned?: () => void
): EnemyBehaviorContext {
  return {
    world,
    spawnEnemy: (kind, isElite = false, edge = 'top', forcedPos, isMiniboss = false) => {
      const h = ENEMY_ARCHETYPES[kind];
      if (!h) return;
      onAddSpawned?.();
      const init = h.initSpawn({ world, edge, forcedPos });
      const hp = getCanonicalEnemyHp(kind, level, isElite, isMiniboss);
      world.enemies.push({
        id: world.nextEnemyId++,
        kind,
        radius: h.getRadius(isElite, isMiniboss),
        hp,
        maxHp: hp,
        armor: 0,
        maxArmor: 0,
        armorBrokenTimer: 0,
        level,
        scoreValue: h.getScoreValue(isElite, isMiniboss),
        fireCooldown: h.getInitialFireCooldown(),
        stateTimer: 0,
        phase: 1,
        angle: Math.PI / 2,
        spiralAngle: 0,
        orbitDir: Math.random() < 0.5 ? 1 : -1,
        hitFlash: 0,
        igniteDps: 0,
        igniteTimer: 0,
        igniteTickAccum: 0,
        napalmTickAccum: 0,
        scorchedTimer: 0,
        scorchedBonus: 0,
        sunderTimer: 0,
        sunderBonus: 0,
        isElite,
        isMiniboss,
        dropChance: 0,
        telegraphTimer: 0,
        telegraphAngle: Math.PI / 2,
        ...init,
      });
    },
    spawnPhysicalLoot: () => {},
  };
}

function runBossScenario(
  handler: EnemyArchetypeHandler,
  phase: 1 | 2 | 3,
  playerPos: { x: number; y: number },
  durationSec: number,
  seed: number,
  evolutionTier?: 1 | 2 | 3 | 4 | 5,
  setupWorld?: (world: EngineWorldState) => void,
  levelOverride?: number
): SimulationStats {
  const restore = installSeededRandom(seed);
  try {
    const world = createInitialWorldState();
    setupWorld?.(world);
    const level = levelOverride ?? getBossAreaLevel(handler.kind);
    const boss = spawnBossIntoWorld(world, handler, level);
    if (evolutionTier) {
      boss.bossEvolutionTier = evolutionTier;
    }

    world.player.x = playerPos.x;
    world.player.y = playerPos.y;
    world.player.vx = 0;
    world.player.vy = 0;
    world.player.invulnTimer = 0;

    // Set boss into the requested phase cleanly right after settling in
    const targetHpRatio = phase === 1 ? 0.95 : phase === 2 ? 0.55 : 0.22;
    boss.hp = Math.max(1, Math.round(boss.maxHp * targetHpRatio));
    boss.phase = phase;
    if (phase === 2) boss.phaseSetpieceDone = 2;
    if (phase === 3) boss.phaseSetpieceDone = 3;
    boss.y = Math.max(boss.y, 130); // Start settled in combat range
    boss.fireCooldown = 0.2;

    const stats: SimulationStats = {
      totalHits: 0,
      regularBulletHits: 0,
      maxDryGapSec: 0,
      hitsBySource: {},
      specialThreatXs: [],
      specialMinDistToPlayer: Number.POSITIVE_INFINITY,
      beamSweepDegs: [],
      minWebSlowMult: 1,
      maxWebRadius: 0,
      maxBossY: boss.y,
      minBossX: boss.x,
      maxBossX: boss.x,
      sawIntraPhaseLull: false,
      maxIntraPhaseLull: 0,
      sawGiantProjectile: false,
      sawBossBeam: false,
      sawWebZones: false,
      sawMultiLaneSkewer: false,
      sawLavaFissures: false,
      sawBoneCageOrSmash: false,
      sawVoidWells: false,
      sawBodyDiveSlam: false,
      sawWaveBullets: false,
      sawMawLanterns: false,
      sawMawJawRails: false,
      sawPrismPylons: false,
      sawPrismTripwires: false,
      sawHaloMines: false,
      sawSolarSundials: false,
      sawVaultLockboxes: false,
      sawEdgeChevronDives: false,
      spawnedAddsCount: 0,
    };
    let lastRookTell = boss.rook?.tellSerial ?? 0;

    const ctx = makeBehaviorCtx(world, level, () => {
      stats.spawnedAddsCount += 1;
    });

    const seenBeams = new Set<object>();
    const seenFissures = new Set<object>();
    const seenSeals = new Set<object>();
    const seenWebs = new Set<object>();
    const seenLanterns = new Set<object>();
    const seenJawRails = new Set<object>();
    const seenPrismPylons = new Set<object>();
    const seenPrismTripwires = new Set<object>();
    const seenHaloMines = new Set<object>();
    const seenSolarSundials = new Set<object>();
    const seenVaultLockboxes = new Set<object>();
    let prevSpecialTelegraphActive = false;
    let prevDiveY = boss.y;
    let timeSinceLastHit = 0;

    const recordHit = (
      _dmg: number,
      _acc: number,
      _isBossAttack?: boolean,
      _isHeavy?: boolean,
      source?: string
    ) => {
      if (world.player.invulnTimer > 0) return;
      stats.totalHits += 1;
      timeSinceLastHit = 0;
      const key = source ?? 'unknown';
      stats.hitsBySource[key] = (stats.hitsBySource[key] ?? 0) + 1;
      const isRegularBullet =
        (key.endsWith('.shot') || key.startsWith('bullet_') || key.startsWith('boss_')) &&
        !key.includes('giant_yarn_ball') &&
        !key.endsWith('.beam') &&
        !key.endsWith('.fissure') &&
        !key.endsWith('.smash') &&
        !key.endsWith('.cage') &&
        !key.endsWith('.well') &&
        !key.endsWith('.seal') &&
        !key.endsWith('.tripwire') &&
        !key.endsWith('.halo_mine') &&
        !key.endsWith('.prism_ray') &&
        !key.endsWith('.prism_relay') &&
        !key.endsWith('.solar_sundial') &&
        !key.endsWith('.lockbox') &&
        !key.endsWith('.contact') &&
        key !== 'boss_body_collision' &&
        (boss.burstShotsLeft ?? 0) === 0;
      if (isRegularBullet) {
        stats.regularBulletHits += 1;
      }
      // Short debounce so each distinct pattern hit counts cleanly without per-frame spam
      world.player.invulnTimer = 0.35;
    };

    const dt = 1 / 60;
    const steps = Math.round(durationSec / dt);

    for (let s = 0; s < steps; s += 1) {
      world.totalTime += dt;
      timeSinceLastHit += dt;
      // Ignore initial 2.2s bullet travel ramp-up when measuring mid-fight AFK drought
      if (world.totalTime >= 2.2) {
        stats.maxDryGapSec = Math.max(stats.maxDryGapSec, timeSinceLastHit);
      }
      if (world.player.invulnTimer > 0) {
        world.player.invulnTimer = Math.max(0, world.player.invulnTimer - dt);
      }

      // Pin stationary player (undo hook pulls so stationary probe measures pure threat)
      world.player.x = playerPos.x;
      world.player.y = playerPos.y;
      world.player.vx = 0;
      world.player.vy = 0;

      // Update enemies
      for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
        const e = world.enemies[i];
        e.stateTimer += dt;
        if ((e.invulnTimer ?? 0) > 0) {
          e.invulnTimer = Math.max(0, (e.invulnTimer ?? 0) - dt);
        }
        if ((e.staggerTimer ?? 0) > 0) {
          e.staggerTimer = Math.max(0, (e.staggerTimer ?? 0) - dt);
          if ((e.staggerTimer ?? 0) <= 0) e.staggerDamageMult = 1;
        }
        const h = ENEMY_ARCHETYPES[e.kind];
        const ang = Math.atan2(world.player.y - e.y, world.player.x - e.x);
        const prevFissuresLen = world.lavaFissures.length;
        const prevSealsLen = world.runeSeals.length;
        world.activeEnemyUpdateKind = e.kind;
        const res = h.update(e, ctx, dt, ang, true);
        world.activeEnemyUpdateKind = null;
        for (let fi = prevFissuresLen; fi < world.lavaFissures.length; fi += 1) {
          if (!world.lavaFissures[fi].ownerKind) world.lavaFissures[fi].ownerKind = e.kind;
        }
        for (let si = prevSealsLen; si < world.runeSeals.length; si += 1) {
          if (!world.runeSeals[si].ownerKind) world.runeSeals[si].ownerKind = e.kind;
        }
        if (res === 'remove') {
          world.enemies.splice(i, 1);
        }
      }

      // Track boss position, lulls, and dive-slams
      stats.minBossX = Math.min(stats.minBossX, boss.x);
      stats.maxBossX = Math.max(stats.maxBossX, boss.x);
      stats.maxBossY = Math.max(stats.maxBossY, boss.y);

      if ((boss.bossLullTimer ?? 0) > 0) {
        stats.sawIntraPhaseLull = true;
        stats.maxIntraPhaseLull = Math.max(stats.maxIntraPhaseLull, boss.bossLullTimer ?? 0);
      }

      // Roaming bosses (Rook): each new dive line / lane set is the signature special.
      if (boss.rook && boss.rook.tellSerial !== lastRookTell) {
        lastRookTell = boss.rook.tellSerial;
        const segs = boss.rook.dive
          ? [{ ax: boss.rook.dive.ax, ay: boss.rook.dive.ay, bx: boss.rook.dive.bx, by: boss.rook.dive.by }]
          : boss.rook.lanes;
        let best: { x: number; y: number; d: number } | null = null;
        for (const sg of segs) {
          const c = closestOnSegment(sg.ax, sg.ay, sg.bx, sg.by, playerPos.x, playerPos.y);
          if (!best || c.d < best.d) best = c;
        }
        if (best) {
          stats.sawEdgeChevronDives = true;
          stats.specialThreatXs.push(best.x);
          stats.specialMinDistToPlayer = Math.min(stats.specialMinDistToPlayer, best.d);
        }
      }

      // Detect boss physical dive-slam (boss dives below upper arena into player airspace)
      if (boss.y >= 320 && !ROAMING_BOSS_KINDS.has(boss.kind)) {
        stats.sawBodyDiveSlam = true;
        if (prevDiveY < 320) {
          stats.specialThreatXs.push(boss.x);
          const d = Math.hypot(boss.x - playerPos.x, boss.y - playerPos.y);
          stats.specialMinDistToPlayer = Math.min(stats.specialMinDistToPlayer, d);
        }
      }
      prevDiveY = boss.y;

      // Body collision damage check (same as engine.ts)
      if (handler.dealsBodyCollisionDamage && !boss.rook?.intangible && world.player.invulnTimer <= 0) {
        const dx = world.player.x - boss.x;
        const dy = world.player.y - boss.y;
        const hitR = boss.radius * 0.85 + PLAYER_BODY_CONTACT_RADIUS;
        if (dx * dx + dy * dy <= hitR * hitR) {
          recordHit(30, 400, true, true, 'boss_body_collision');
        }
      }

      // Observe multi-lane skewer telegraphs (e.g., Arachne)
      const laneTelegraphActive =
        boss.telegraphTimer > 0 && (boss.bossSpecialLanes?.length ?? 0) >= 3;
      if (laneTelegraphActive) {
        stats.sawMultiLaneSkewer = true;
        if (!prevSpecialTelegraphActive && boss.bossSpecialLanes) {
          // Project each lane to player's Y row to measure aiming accuracy
          const prowX = boss.x;
          const prowY = boss.y + 40;
          const dyToP = Math.max(40, playerPos.y - prowY);
          const centerLane = boss.bossSpecialLanes[Math.floor(boss.bossSpecialLanes.length / 2)];
          if (Math.sin(centerLane) > 0.08) {
            const hitX = prowX + (Math.cos(centerLane) / Math.sin(centerLane)) * dyToP;
            stats.specialThreatXs.push(hitX);
            stats.specialMinDistToPlayer = Math.min(
              stats.specialMinDistToPlayer,
              Math.abs(hitX - playerPos.x)
            );
          }
        }
      }
      prevSpecialTelegraphActive = laneTelegraphActive;

      // Observe giant bullets & wave bullets
      for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
        const b = world.enemyBullets[i];
        if (!b.active) continue;
        if (b.radius >= 90) {
          stats.sawGiantProjectile = true;
          // Track freshly spawned giant projectile crossing player's Y plane
          if (b.waveAge === 0 && b.vy > 10) {
            const tToP = Math.max(0, (playerPos.y - b.y) / b.vy);
            const projX = b.x + b.vx * tToP;
            stats.specialThreatXs.push(projX);
            stats.specialMinDistToPlayer = Math.min(
              stats.specialMinDistToPlayer,
              Math.abs(projX - playerPos.x)
            );
          }
        }
        if ((b.waveAmp ?? 0) > 0) {
          stats.sawWaveBullets = true;
        }
      }

      // Observe newly spawned BossBeams
      for (const beam of world.bossBeams) {
        stats.sawBossBeam = true;
        if (!seenBeams.has(beam)) {
          seenBeams.add(beam);
          const sweepDeg = Math.abs(beam.sweepEndAngle - beam.sweepStartAngle) * (180 / Math.PI);
          stats.beamSweepDegs.push(sweepDeg);
          const midA = (beam.sweepStartAngle + beam.sweepEndAngle) * 0.5;
          if (Math.sin(midA) > 0.08) {
            const dyToP = Math.max(40, playerPos.y - beam.y);
            const hitX = beam.x + (Math.cos(midA) / Math.sin(midA)) * dyToP;
            stats.specialThreatXs.push(hitX);
            stats.specialMinDistToPlayer = Math.min(
              stats.specialMinDistToPlayer,
              Math.abs(hitX - playerPos.x)
            );
          }
        }
      }

      // Observe newly spawned WebSlowZones
      for (const z of world.webSlowZones) {
        stats.sawWebZones = true;
        if (!seenWebs.has(z)) {
          seenWebs.add(z);
          stats.minWebSlowMult = Math.min(stats.minWebSlowMult, z.slowMult);
          stats.maxWebRadius = Math.max(stats.maxWebRadius, z.radius);
        }
      }

      // Observe newly spawned LavaFissures
      for (const f of world.lavaFissures) {
        stats.sawLavaFissures = true;
        if (!seenFissures.has(f)) {
          seenFissures.add(f);
          stats.specialThreatXs.push(f.x);
          const d = Math.hypot(f.x - playerPos.x, f.y - playerPos.y);
          stats.specialMinDistToPlayer = Math.min(stats.specialMinDistToPlayer, d);
        }
      }

      // Observe newly spawned RuneSeals (Bone-Cage / Crimson Smash / Void Gravity Wells)
      for (const rs of world.runeSeals) {
        if (rs.isBoneCage || rs.isCrimsonSmash) {
          stats.sawBoneCageOrSmash = true;
        }
        if (rs.isVoidWell) {
          stats.sawVoidWells = true;
        }
        if (!seenSeals.has(rs)) {
          seenSeals.add(rs);
          stats.specialThreatXs.push(rs.x);
          const d = Math.hypot(rs.x - playerPos.x, rs.y - playerPos.y);
          stats.specialMinDistToPlayer = Math.min(stats.specialMinDistToPlayer, d);
        }
      }

      // Observe newly spawned Maw Lanterns (Charybdis)
      for (const l of world.mawLanterns) {
        stats.sawMawLanterns = true;
        if (!seenLanterns.has(l)) {
          seenLanterns.add(l);
          stats.specialThreatXs.push(l.x);
          const d = Math.hypot(l.x - playerPos.x, l.y - playerPos.y);
          stats.specialMinDistToPlayer = Math.min(stats.specialMinDistToPlayer, d);
        }
      }

      // Observe newly spawned Maw Jaw-Snap Rails (Charybdis)
      for (const r of world.mawJawRails) {
        stats.sawMawJawRails = true;
        if (!seenJawRails.has(r)) {
          seenJawRails.add(r);
        }
      }

      // Observe Eternal Light Prism Pylons, Tripwires & Halo-Mines (Solarius)
      for (const py of world.prismPylons) {
        stats.sawPrismPylons = true;
        if (!seenPrismPylons.has(py)) {
          seenPrismPylons.add(py);
          // Project refracted ray to player's Y row for tracking fidelity
          if (Math.sin(py.aimAngle) > 0.08) {
            const hitX = py.x + (Math.cos(py.aimAngle) / Math.sin(py.aimAngle)) * (playerPos.y - py.y);
            stats.specialThreatXs.push(hitX);
            stats.specialMinDistToPlayer = Math.min(
              stats.specialMinDistToPlayer,
              Math.abs(hitX - playerPos.x)
            );
          } else {
            stats.specialThreatXs.push(py.x);
            stats.specialMinDistToPlayer = Math.min(
              stats.specialMinDistToPlayer,
              Math.hypot(py.x - playerPos.x, py.y - playerPos.y)
            );
          }
        }
      }
      for (const tw of world.prismTripwires) {
        stats.sawPrismTripwires = true;
        if (!seenPrismTripwires.has(tw)) {
          seenPrismTripwires.add(tw);
          const midX = (tw.x1 + tw.x2) * 0.5;
          const midY = (tw.y1 + tw.y2) * 0.5;
          stats.specialThreatXs.push(midX);
          stats.specialMinDistToPlayer = Math.min(
            stats.specialMinDistToPlayer,
            Math.hypot(midX - playerPos.x, midY - playerPos.y)
          );
        }
      }
      for (const hm of world.haloMines) {
        stats.sawHaloMines = true;
        if (!seenHaloMines.has(hm)) {
          seenHaloMines.add(hm);
          stats.specialThreatXs.push(hm.x);
          stats.specialMinDistToPlayer = Math.min(
            stats.specialMinDistToPlayer,
            Math.hypot(hm.x - playerPos.x, hm.y - playerPos.y)
          );
        }
      }
      for (const sd of world.solarSundials) {
        stats.sawSolarSundials = true;
        if (!seenSolarSundials.has(sd)) {
          seenSolarSundials.add(sd);
          stats.specialThreatXs.push(sd.x);
          stats.specialMinDistToPlayer = Math.min(
            stats.specialMinDistToPlayer,
            Math.hypot(sd.x - playerPos.x, sd.y - playerPos.y)
          );
        }
      }
      for (const lb of world.vaultLockboxes) {
        stats.sawVaultLockboxes = true;
        if (!seenVaultLockboxes.has(lb)) {
          seenVaultLockboxes.add(lb);
          stats.specialThreatXs.push(lb.x);
          stats.specialMinDistToPlayer = Math.min(
            stats.specialMinDistToPlayer,
            Math.hypot(lb.x - playerPos.x, lb.y - playerPos.y)
          );
        }
      }

      // Step canonical engine hazard & bullet systems
      updateWebSlowZones(world, dt);
      updateMawLanterns(world, dt);
      updateMawJawRails(world, dt);
      updateEnemyBullets(world, dt, recordHit);
      updateLavaFissures(world, dt, recordHit);
      updateRuneSeals(world, dt, recordHit);
      updateEnemyHooks(world, dt, recordHit);
      updateBossBeams(world, dt, recordHit);
      updateSanctuaryZones(world, dt, recordHit);
      updatePrismTripwires(world, dt, recordHit);
      updateHaloMines(world, dt, recordHit);
      updatePrismPylons(world, dt, recordHit);
      updateSolarSundials(world, dt, recordHit);
      updateVaultLockboxes(world, dt, recordHit);
    }

    return stats;
  } finally {
    restore();
  }
}

// ==================== PHASE TRANSITION & DEATH AUDIT ====================

function testPhaseTransitionsAndDeath(handler: EnemyArchetypeHandler): {
  phaseOk: boolean;
  phaseDetail: string;
  deathOk: boolean;
  deathDetail: string;
} {
  const restore = installSeededRandom(101);
  try {
    const world = createInitialWorldState();
    const level = getBossAreaLevel(handler.kind);
    const boss = spawnBossIntoWorld(world, handler, level);
    boss.y = 148;
    world.player.x = WORLD_W * 0.5;
    world.player.y = 560;
    const ctx = makeBehaviorCtx(world, level);

    // Put a couple of enemy bullets right next to the player to verify purgation
    const seedNearbyBullets = () => {
      for (let i = 0; i < 4; i += 1) {
        const b = world.enemyBullets[i];
        b.active = true;
        b.x = world.player.x + (i - 1.5) * 30;
        b.y = world.player.y - 40;
        b.vx = 0;
        b.vy = 100;
        b.radius = 6;
        b.waveAge = 0;
        b.lifetime = 5;
      }
    };

    const countNearPlayer = () => {
      let n = 0;
      for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
        const b = world.enemyBullets[i];
        if (!b.active) continue;
        if (Math.hypot(b.x - world.player.x, b.y - world.player.y) < 180) n += 1;
      }
      return n;
    };

    // Trigger Phase 1 -> 2 (keeping live bullets across phase transitions is intentional)
    boss.hp = Math.round(boss.maxHp * 0.62);
    handler.update(boss, ctx, 1 / 60, Math.PI / 2, true);
    const p2Phase = boss.phase;
    const p2Lull = Math.max(boss.bossLullTimer ?? 0, boss.invulnTimer ?? 0);

    // If the boss entered a phase-transition setpiece (e.g., Nyx Sanctuary), advance past it before testing P2 -> P3
    if (boss.phaseSetpieceActive) {
      boss.invulnTimer = 0;
      handler.update(boss, ctx, 1 / 60, Math.PI / 2, true);
      boss.bossLullTimer = 0;
    }

    // Trigger Phase 2 -> 3
    boss.hp = Math.round(boss.maxHp * 0.28);
    handler.update(boss, ctx, 1 / 60, Math.PI / 2, true);
    const p3Phase = boss.phase;
    const p3Lull = Math.max(boss.bossLullTimer ?? 0, boss.invulnTimer ?? 0);

    const phaseOk =
      p2Phase === 2 &&
      p3Phase === 3 &&
      p2Lull >= 0.8 &&
      p3Lull >= 0.8;
    const phaseDetail = `P2=${p2Phase}(lull=${p2Lull.toFixed(2)}s), P3=${p3Phase}(lull=${p3Lull.toFixed(2)}s)`;

    // Seed bullets & hazards & verify onDeath cleans them up
    seedNearbyBullets();
    world.bossBeams.push({
      ownerEnemyId: boss.id,
      style: 'crimson_lightning',
      originOffsetX: 0,
      originOffsetY: 40,
      x: boss.x,
      y: boss.y + 40,
      angle: Math.PI / 2,
      length: 800,
      halfWidth: 20,
      age: 0,
      duration: 1,
      sweepStartAngle: 1.2,
      sweepEndAngle: 1.8,
      damage: 20,
      accuracy: 350,
    });
    boss.hp = 0;
    handler.onDeath?.(boss, ctx);
    updateBossBeams(world, 1 / 60, () => {});

    const remainingBeams = world.bossBeams.filter((b) => b.ownerEnemyId === boss.id).length;
    const remainingBullets = countNearPlayer();
    const remainingHazards =
      world.lavaFissures.length +
      world.webSlowZones.length +
      world.runeSeals.length +
      world.sanctuaryZones.length +
      world.mawLanterns.length +
      world.mawJawRails.length +
      world.prismPylons.length +
      world.prismTripwires.length +
      world.haloMines.length +
      world.solarSundials.length +
      world.vaultLockboxes.length;
    const deathOk = remainingBeams === 0 && remainingBullets === 0 && remainingHazards === 0;
    const deathDetail = `beamsLeft=${remainingBeams}, nearBulletsLeft=${remainingBullets}, hazardsLeft=${remainingHazards}`;

    return { phaseOk, phaseDetail, deathOk, deathDetail };
  } finally {
    restore();
  }
}

function testNyxSanctuaryAndForms(nyxHandler: EnemyArchetypeHandler): BossAuditCheck {
  const restore = installSeededRandom(515);
  try {
    // 1. Verify Form III Sanctuary Ring (P2) + Rotating Safe Sector (P3) -> Clean resume (no Stagger Punish) + Death cleanup
    const world = createInitialWorldState();
    const boss = spawnBossIntoWorld(world, nyxHandler, 70);
    boss.bossEvolutionTier = 3;
    boss.y = 148;
    world.player.x = WORLD_W * 0.5;
    world.player.y = 560;
    const ctx = makeBehaviorCtx(world, 70);
    const dt = 1 / 60;

    // Trigger P1 -> P2 Sanctuary Ring
    boss.hp = Math.round(boss.maxHp * 0.65);
    nyxHandler.update(boss, ctx, dt, Math.PI / 2, true);
    const p2Invuln = boss.invulnTimer ?? 0;
    const p2SanctuaryMode = world.sanctuaryZones[0]?.kind ?? 'none';
    const p2TelegraphSec = world.sanctuaryZones[0]?.telegraphSec ?? 0;

    // Advance up to 6.3s so Sanctuary (1.5s telegraph + ~3.9s active AoE) completes cleanly with zero Stagger Punish multiplier
    for (let i = 0; i < 380; i += 1) {
      if ((boss.invulnTimer ?? 0) > 0) boss.invulnTimer = Math.max(0, (boss.invulnTimer ?? 0) - dt);
      nyxHandler.update(boss, ctx, dt, Math.PI / 2, true);
      updateSanctuaryZones(world, dt, () => {});
      if (!boss.phaseSetpieceActive) break;
    }
    const p2ResumedCleanly =
      p2TelegraphSec >= 1.49 &&
      !boss.phaseSetpieceActive &&
      (boss.staggerTimer ?? 0) === 0 &&
      (boss.staggerDamageMult ?? 1) === 1;

    // Trigger P2 -> P3 Rotating Safe Sector
    boss.hp = Math.round(boss.maxHp * 0.32);
    nyxHandler.update(boss, ctx, dt, Math.PI / 2, true);
    const p3Invuln = boss.invulnTimer ?? 0;
    const p3SanctuaryMode = world.sanctuaryZones[0]?.kind ?? 'none';

    // Verify death purges Sanctuary Zone cleanly
    boss.hp = 0;
    nyxHandler.onDeath?.(boss, ctx);
    const sanctuaryLeftAfterDeath = world.sanctuaryZones.length;

    // 2. Verify Form III & V beam sweep quality and edge-camp flank pressure
    const f3Left = runBossScenario(nyxHandler, 2, { x: 115, y: 580 }, 16.0, 611, 3);
    const f3Right = runBossScenario(nyxHandler, 2, { x: WORLD_W - 115, y: 580 }, 16.0, 612, 3);
    const f5Left = runBossScenario(nyxHandler, 3, { x: 115, y: 580 }, 16.0, 613, 5);
    const f5Right = runBossScenario(nyxHandler, 3, { x: WORLD_W - 115, y: 580 }, 16.0, 614, 5);
    const beamSweeps = [
      ...f3Left.beamSweepDegs,
      ...f3Right.beamSweepDegs,
      ...f5Left.beamSweepDegs,
      ...f5Right.beamSweepDegs,
    ];
    const minSweep = beamSweeps.length > 0 ? Math.min(...beamSweeps) : 0;
    const edgeHitsMin = Math.min(
      f3Left.totalHits,
      f3Right.totalHits,
      f5Left.totalHits,
      f5Right.totalHits
    );

    const passed =
      p2Invuln >= 2.5 &&
      p2SanctuaryMode === 'ring' &&
      p2ResumedCleanly &&
      p3Invuln >= 2.5 &&
      p3SanctuaryMode === 'sector' &&
      sanctuaryLeftAfterDeath === 0 &&
      beamSweeps.length > 0 &&
      minSweep >= 22 &&
      edgeHitsMin >= 1;

    return {
      id: 'nyx_sanctuary_and_forms',
      bossKind: 'boss_nyx_void',
      passed,
      summary: 'Nyx Forms I–V Sanctuary Setpieces, Clean Resume (No Stagger Punish) & Edge-Camp Beam/Flank Threat',
      detail: `P2=${p2SanctuaryMode}(inv=${p2Invuln.toFixed(1)}s, cleanResume=${p2ResumedCleanly}), P3=${p3SanctuaryMode}(inv=${p3Invuln.toFixed(1)}s), deathLeft=${sanctuaryLeftAfterDeath}, beams=${beamSweeps.length}(minSweep=${minSweep.toFixed(0)}°), edgeMinHits=${edgeHitsMin}`,
    };
  } finally {
    restore();
  }
}

function testCharybdisLanternAndJawMechanics(
  charybdisHandler: EnemyArchetypeHandler
): BossAuditCheck {
  const restore = installSeededRandom(909);
  try {
    const p1 = runBossScenario(charybdisHandler, 1, { x: WORLD_W * 0.5, y: 560 }, 16.0, 911);
    const p2 = runBossScenario(charybdisHandler, 2, { x: 260, y: 560 }, 16.0, 912);
    const p3 = runBossScenario(charybdisHandler, 3, { x: WORLD_W - 260, y: 560 }, 16.0, 913);

    // Phase-distinct mechanic kits + combined P3 Maw Frenzy climax
    const p1Distinct = p1.sawMawJawRails && !p1.sawMawLanterns;
    const p2Distinct = p2.sawMawLanterns && !p2.sawMawJawRails;
    const p3Climax = p3.sawMawLanterns && p3.sawMawJawRails;
    const zeroAdds =
      p1.spawnedAddsCount === 0 && p2.spawnedAddsCount === 0 && p3.spawnedAddsCount === 0;
    const zeroSharedHazards =
      !p1.sawBossBeam &&
      !p2.sawBossBeam &&
      !p3.sawBossBeam &&
      !p1.sawWebZones &&
      !p2.sawWebZones &&
      !p3.sawWebZones &&
      !p1.sawVoidWells &&
      !p2.sawVoidWells &&
      !p3.sawVoidWells &&
      !p1.sawBodyDiveSlam &&
      !p2.sawBodyDiveSlam &&
      !p3.sawBodyDiveSlam &&
      !p1.sawPrismPylons &&
      !p2.sawPrismPylons &&
      !p3.sawPrismPylons &&
      !p1.sawHaloMines &&
      !p2.sawHaloMines &&
      !p3.sawHaloMines &&
      !p1.sawSolarSundials &&
      !p2.sawSolarSundials &&
      !p3.sawSolarSundials;

    // Verify instant frame-0 phase openers (zero dead pause) & clean death purge of lanterns, jaws, vortexes & echo
    const world = createInitialWorldState();
    const boss = spawnBossIntoWorld(world, charybdisHandler, 95);
    boss.y = 152;
    const ctx = makeBehaviorCtx(world, 95);

    boss.hp = Math.round(boss.maxHp * 0.66);
    charybdisHandler.update(boss, ctx, 1 / 60, Math.PI / 2, true);
    const p2InstantOpener =
      boss.phase === 2 &&
      boss.fireCooldown === 0 &&
      world.mawLanterns.length >= 1 &&
      world.enemyBullets.some((b) => b.active);

    boss.hp = Math.round(boss.maxHp * 0.33);
    charybdisHandler.update(boss, ctx, 1 / 60, Math.PI / 2, true);
    const p3InstantOpener =
      boss.phase === 3 &&
      boss.fireCooldown === 0 &&
      world.mawJawRails.length >= 2 &&
      world.enemyBullets.some((b) => b.active);

    world.mawLanterns.push({
      ownerEnemyId: boss.id,
      x: 420,
      y: 420,
      radius: 76,
      pullStrength: 36,
      age: 0.2,
      telegraphSec: 1.1,
      gapAngle: 0,
      gapHalfAngle: 0.36,
      ringBulletCount: 18,
      ringBulletSpeed: 180,
      damage: 30,
      accuracy: 400,
    });
    world.mawVortexes.push({
      x: 520,
      y: 440,
      radius: 165,
      swirlStrength: 56,
      pullStrength: 18,
      age: 0.2,
      duration: 6.5,
      dir: 1,
    });
    world.mawEchoPhantom = {
      active: true,
      x: 420,
      y: 160,
      age: 0.2,
      telegraphSec: 0.85,
      duration: 2.3,
      mirroredAction: 'maelstrom_combo',
      fired: false,
      level: 95,
    };
    boss.hp = 0;
    charybdisHandler.onDeath?.(boss, ctx);
    const mawHazardsLeft =
      world.mawLanterns.length +
      world.mawJawRails.length +
      world.mawVortexes.length +
      (world.mawEchoPhantom ? 1 : 0);

    const passed =
      p1Distinct &&
      p2Distinct &&
      p3Climax &&
      p2InstantOpener &&
      p3InstantOpener &&
      zeroAdds &&
      zeroSharedHazards &&
      mawHazardsLeft === 0;

    return {
      id: 'charybdis_lantern_and_jaws',
      bossKind: 'boss_maw_leviathan',
      passed,
      summary: 'Charybdis Phase-Distinct Kits, Instant Phase Openers, 0 Adds & Clean Death Purge',
      detail: `p1JawsOnly=${p1Distinct}, p2LanternsOnly=${p2Distinct}, p3Combined=${p3Climax}, instantOpeners=(${p2InstantOpener},${p3InstantOpener}), adds=${p1.spawnedAddsCount + p2.spawnedAddsCount + p3.spawnedAddsCount}, zeroShared=${zeroSharedHazards}, deathMawLeft=${mawHazardsLeft}`,
    };
  } finally {
    restore();
  }
}

function testSolariusPrismAndHaloMechanics(
  solariusHandler: EnemyArchetypeHandler
): BossAuditCheck {
  const restore = installSeededRandom(1202);
  try {
    const p1 = runBossScenario(solariusHandler, 1, { x: WORLD_W * 0.5, y: 560 }, 18.0, 1211);
    const p2 = runBossScenario(solariusHandler, 2, { x: 260, y: 560 }, 18.0, 1212);
    const p3 = runBossScenario(solariusHandler, 3, { x: WORLD_W - 260, y: 560 }, 18.0, 1213);

    // Phase-distinct mechanic kits + combined P3 Zenith climax with Solar Astrolabe Sundials
    const p1Distinct =
      p1.sawPrismPylons && p1.sawPrismTripwires && !p1.sawHaloMines && !p1.sawSolarSundials;
    const p2Distinct =
      p2.sawHaloMines && !p2.sawPrismPylons && !p2.sawPrismTripwires && !p2.sawSolarSundials;
    const p3Climax =
      p3.sawPrismPylons && p3.sawPrismTripwires && p3.sawHaloMines && p3.sawSolarSundials;

    const zeroAdds =
      p1.spawnedAddsCount === 0 && p2.spawnedAddsCount === 0 && p3.spawnedAddsCount === 0;
    const zeroSharedHazards =
      !p1.sawBossBeam &&
      !p2.sawBossBeam &&
      !p3.sawBossBeam &&
      !p1.sawWebZones &&
      !p2.sawWebZones &&
      !p3.sawWebZones &&
      !p1.sawVoidWells &&
      !p2.sawVoidWells &&
      !p3.sawVoidWells &&
      !p1.sawMawLanterns &&
      !p2.sawMawLanterns &&
      !p3.sawMawLanterns &&
      !p1.sawMawJawRails &&
      !p2.sawMawJawRails &&
      !p3.sawMawJawRails &&
      !p1.sawBodyDiveSlam &&
      !p2.sawBodyDiveSlam &&
      !p3.sawBodyDiveSlam;

    // Verify Instant Zero-Delay Phase Openers (frame-0 threat emission on P1->P2 and P2->P3) + clean death purge
    const world = createInitialWorldState();
    const boss = spawnBossIntoWorld(world, solariusHandler, 100);
    boss.y = 148;
    world.player.x = WORLD_W * 0.5;
    world.player.y = 560;
    const ctx = makeBehaviorCtx(world, 100);

    // P1 -> P2 instant opener must spawn Halo-Mines + bullets on frame 0 with fireCooldown === 0
    boss.hp = Math.round(boss.maxHp * 0.65);
    solariusHandler.update(boss, ctx, 1 / 60, Math.PI / 2, true);
    const p2OpenerImmediate =
      boss.phase === 2 &&
      boss.fireCooldown === 0 &&
      (boss.staggerTimer ?? 0) === 0 &&
      world.haloMines.length > 0 &&
      world.enemyBullets.some((b) => b.active);

    // P2 -> P3 instant opener must spawn Prism Pylons + Tripwires + banking Sun-Discs on frame 0 with fireCooldown === 0
    boss.hp = Math.round(boss.maxHp * 0.32);
    solariusHandler.update(boss, ctx, 1 / 60, Math.PI / 2, true);
    const p3OpenerImmediate =
      boss.phase === 3 &&
      boss.fireCooldown === 0 &&
      (boss.staggerTimer ?? 0) === 0 &&
      world.prismPylons.length >= 3 &&
      world.prismTripwires.length >= 3;

    // Seed a Solar Sundial too and verify death purges all Solarius hazards cleanly
    world.solarSundials.push({
      ownerEnemyId: boss.id,
      x: 460,
      y: 420,
      baseAngle: 0,
      rotationSpeed: 0.7,
      spokeCount: 4,
      spokeLength: 420,
      halfWidth: 9.5,
      age: 0.2,
      telegraphSec: 0.8,
      activeSec: 0.42,
      damage: 32,
      accuracy: 420,
      isBoss: true,
    });
    boss.hp = 0;
    solariusHandler.onDeath?.(boss, ctx);
    const lightHazardsLeft =
      world.prismPylons.length +
      world.prismTripwires.length +
      world.haloMines.length +
      world.solarSundials.length;

    const passed =
      p1Distinct &&
      p2Distinct &&
      p3Climax &&
      p2OpenerImmediate &&
      p3OpenerImmediate &&
      zeroAdds &&
      zeroSharedHazards &&
      lightHazardsLeft === 0;

    return {
      id: 'solarius_prism_and_halo',
      bossKind: 'boss_solarius_light',
      passed,
      summary:
        'Solarius Phase-Distinct Kits (P1 Prisms / P2 Halos / P3 Sundial Climax), Instant Frame-0 Openers & Clean Death Purge',
      detail: `p1Distinct=${p1Distinct}, p2Distinct=${p2Distinct}, p3Climax=${p3Climax}, p2Opener0ms=${p2OpenerImmediate}, p3Opener0ms=${p3OpenerImmediate}, adds=${p1.spawnedAddsCount + p2.spawnedAddsCount + p3.spawnedAddsCount}, zeroShared=${zeroSharedHazards}, deathLightLeft=${lightHazardsLeft}`,
    };
  } finally {
    restore();
  }
}

// ==================== MAIN AUDIT RUNNER ====================

/**
 * Phase 4 (BOUNTY_FORGE_WORKSHOP.md §8.2): Final Maw contracts put Charybdis inside Bounty
 * arena mutators. For each geometry mutator the boss must stay inside the playable arena,
 * still threaten every stationary spot, and not exceed 1.6× the open-arena hit density.
 * Pairs that fail are excluded per pillar in `isIncompatiblePillarMutator` (bounties.ts).
 */
function testCharybdisBountyArenas(handler: EnemyArchetypeHandler): BossAuditCheck[] {
  const arenas: Array<BountyMutatorId | 'open'> = ['open', 'canyon_corridor', 'low_ceiling', 'high_altitude'];
  const results: Array<{ arena: string; avgHits: number; dead: string[]; xIn: boolean }> = [];
  for (const arena of arenas) {
    const setup = (world: EngineWorldState) => {
      if (arena !== 'open') {
        (world as unknown as { activeBounty: unknown }).activeBounty = {
          contract: { mutatorId: arena, variant: 'standard' },
          secondaryMutatorId: null,
        };
      }
      world.arenaBounds = computeArenaBounds(world);
    };
    const probe = createInitialWorldState();
    setup(probe);
    const ab = probe.arenaBounds;
    const cx = (ab.minX + ab.maxX) * 0.5;
    const spots = [
      { name: 'center', x: cx, y: ab.maxY - 170 },
      { name: 'bottom', x: cx, y: ab.maxY - 70 },
      { name: 'left', x: ab.minX + 110, y: ab.maxY - 150 },
      { name: 'right', x: ab.maxX - 110, y: ab.maxY - 150 },
    ];
    let hits = 0;
    let runs = 0;
    const dead: string[] = [];
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    for (const phase of [1, 2, 3] as const) {
      for (const spot of spots) {
        const res = runBossScenario(handler, phase, spot, 14.0, 900 + phase * 7, undefined, setup);
        hits += res.totalHits;
        runs += 1;
        if (res.totalHits === 0) dead.push(`P${phase}@${spot.name}`);
        minX = Math.min(minX, res.minBossX);
        maxX = Math.max(maxX, res.maxBossX);
      }
    }
    results.push({ arena, avgHits: hits / runs, dead, xIn: minX >= ab.minX - 40 && maxX <= ab.maxX + 40 });
  }
  const open = results[0];
  return results.slice(1).map((r) => {
    const ratio = open.avgHits > 0 ? r.avgHits / open.avgHits : 1;
    const passed = r.dead.length === 0 && r.xIn && ratio <= 1.6;
    return {
      id: `bounty_arena_${r.arena}`,
      bossKind: handler.kind,
      passed,
      summary: `Maw Contract Arena: Charybdis inside ${r.arena} (in-bounds, no safe spots, ≤1.6× open density)`,
      detail: `avgHits=${r.avgHits.toFixed(1)}/14s vs open ${open.avgHits.toFixed(1)} (×${ratio.toFixed(2)}), inBounds=${r.xIn}, dead=[${r.dead.join(', ')}]`,
    };
  });
}

/**
 * Rook duel fairness (Phase 5, BOUNTY_FORGE_WORKSHOP.md §0.3): the first roaming boss.
 *  - Zero unavoidable overlaps: for every dive line and lane set, a point outside every danger
 *    strip (and inside the arena) is reachable from Barnaby's position within the telegraph
 *    (306 px/s after a 0.25s reaction).
 *  - One pattern at a time: no dive and lane are ever live together; no card volley is fired
 *    while a dive or strafe is telegraphed or in flight.
 *  - Safe entries: every dive enters >= 220px from Barnaby (spawn-director rule) and lanes leave
 *    gaps >= 2 × (Barnaby's contact radius + margin).
 *  - Arena presence: he spends most of the fight inside the arena (prowl ring), not off-screen.
 */
function testRookDuelFairness(handler: EnemyArchetypeHandler): BossAuditCheck[] {
  const spots = [
    { x: WORLD_W * 0.5, y: 360 },
    { x: 220, y: 560 },
    { x: WORLD_W - 220, y: 180 },
    { x: 130, y: 120 },
    { x: WORLD_W - 140, y: 620 },
  ];
  const playerSpeed = 306;
  const reaction = 0.25;
  const dangerHalf = 34 * 0.84 + PLAYER_BODY_CONTACT_RADIUS;
  let tells = 0;
  let unavoidable = 0;
  let overlaps = 0;
  let volleysDuringThreat = 0;
  let unsafeEntries = 0;
  let minEntryDist = Number.POSITIVE_INFINITY;
  let insideTicks = 0;
  let totalTicks = 0;
  const restore = installSeededRandom(777);
  try {
    for (const phase of [1, 2, 3] as const) {
      for (const spot of spots) {
        const world = createInitialWorldState();
        const level = 85;
        const boss = spawnBossIntoWorld(world, handler, level);
        boss.hp = Math.round(boss.maxHp * (phase === 1 ? 0.95 : phase === 2 ? 0.55 : 0.22));
        boss.phase = phase;
        world.player.x = spot.x;
        world.player.y = spot.y;
        const ctx = makeBehaviorCtx(world, level);
        const ab = world.arenaBounds;
        let lastTell = 0;
        const dt = 1 / 60;
        for (let s = 0; s < Math.round(30 / dt); s += 1) {
          world.totalTime += dt;
          world.player.x = spot.x;
          world.player.y = spot.y;
          const bulletsBefore = world.activeEnemyBulletCount;
          const modeBefore = boss.rook?.mode;
          handler.update(boss, ctx, dt, Math.atan2(spot.y - boss.y, spot.x - boss.x), true);
          updateEnemyBullets(world, dt, () => {});
          const st = boss.rook;
          if (!st) continue;
          totalTicks += 1;
          if (boss.x >= ab.minX && boss.x <= ab.maxX && boss.y >= ab.minY && boss.y <= ab.maxY) insideTicks += 1;
          const threatMode = (m?: string) => m === 'dive_tell' || m === 'dive' || m === 'lane_tell' || m === 'strafe';
          if (threatMode(modeBefore) && threatMode(st.mode) && st.mode !== 'strafe' && st.mode !== 'dive') {
            // Telegraph ticks: no card volleys may be fired (lane needles only spawn in 'strafe').
            if (world.activeEnemyBulletCount > bulletsBefore + 0 && st.decoys.length === 0) volleysDuringThreat += 1;
          }
          if (st.dive && st.lanes.length > 0) overlaps += 1;
          if (st.tellSerial !== lastTell) {
            lastTell = st.tellSerial;
            tells += 1;
            const strips: Array<{ ax: number; ay: number; bx: number; by: number; half: number }> = st.dive
              ? [{ ax: st.dive.ax, ay: st.dive.ay, bx: st.dive.bx, by: st.dive.by, half: dangerHalf }]
              : st.lanes.map((l) => ({ ...l, half: Math.max(l.halfWidth, dangerHalf) }));
            if (st.dive) {
              const entryD = Math.hypot(st.dive.ax - spot.x, st.dive.ay - spot.y);
              minEntryDist = Math.min(minEntryDist, entryD);
              if (entryD < 220) unsafeEntries += 1;
            } else if (st.lanes.length >= 2) {
              const gap = ROOK_LANE_SPACING - ROOK_LANE_HALF_WIDTH * 2;
              if (gap < 2 * (PLAYER_BODY_CONTACT_RADIUS + 24)) unsafeEntries += 1;
            }
            const reach = playerSpeed * Math.max(0, st.modeMax - reaction);
            let safe = false;
            for (let a = 0; a < 32 && !safe; a += 1) {
              for (let r = 0; r <= reach && !safe; r += 8) {
                const qx = spot.x + Math.cos((a / 32) * Math.PI * 2) * r;
                const qy = spot.y + Math.sin((a / 32) * Math.PI * 2) * r;
                if (qx < ab.minX + 24 || qx > ab.maxX - 24 || qy < ab.minY + 24 || qy > ab.maxY - 24) continue;
                safe = strips.every((sg) => closestOnSegment(sg.ax, sg.ay, sg.bx, sg.by, qx, qy).d > sg.half + 2);
              }
            }
            if (!safe) unavoidable += 1;
          }
        }
      }
    }
  } finally {
    restore();
  }
  const insidePct = totalTicks > 0 ? insideTicks / totalTicks : 0;
  return [
    {
      id: 'rook_no_unavoidable_overlap',
      bossKind: handler.kind,
      passed: tells > 0 && unavoidable === 0 && overlaps === 0,
      summary: 'Rook Duel: every dive/lane telegraph leaves a reachable safe point; no dive+lane overlap',
      detail: `tells=${tells}, unavoidable=${unavoidable}, diveLaneOverlapTicks=${overlaps}`,
    },
    {
      id: 'rook_one_pattern_at_a_time',
      bossKind: handler.kind,
      passed: volleysDuringThreat === 0,
      summary: 'Rook Duel: no card volleys while a dive or strafe is telegraphed',
      detail: `volleyTicksDuringTells=${volleysDuringThreat}`,
    },
    {
      id: 'rook_safe_entries',
      bossKind: handler.kind,
      passed: unsafeEntries === 0 && minEntryDist >= 220,
      summary: 'Rook Duel: dive entries >= 220px from Barnaby; lane gaps fit Barnaby with margin',
      detail: `minEntryDist=${Math.round(minEntryDist)}px, laneGap=${ROOK_LANE_SPACING - ROOK_LANE_HALF_WIDTH * 2}px, violations=${unsafeEntries}`,
    },
    {
      id: 'rook_arena_presence',
      bossKind: handler.kind,
      passed: insidePct >= 0.6,
      summary: 'Rook Duel: roams inside the arena most of the fight (>= 60% of ticks)',
      detail: `inside=${Math.round(insidePct * 100)}%`,
    },
  ];
}

function testVaultKingLockboxMechanics(handler: EnemyArchetypeHandler): BossAuditCheck {
  const restore = installSeededRandom(808);
  try {
    const dt = 1 / 60;
    let p1MaxBoxes = 0;
    let p2MaxBoxes = 0;
    let lockboxHits = 0;
    let ventedBoltsObserved = 0;
    let genericRuneSealsUsed = 0;
    let leftAfterDeath = -1;

    for (const phase of [1, 2, 3] as const) {
      const world = createInitialWorldState();
      const boss = spawnBossIntoWorld(world, handler, 85);
      boss.y = 148;
      boss.phase = phase;
      boss.hp = Math.round(boss.maxHp * (phase === 1 ? 0.92 : phase === 2 ? 0.55 : 0.24));
      boss.bossStepIndex = 3; // Jump straight into Bullion Lockbox step
      boss.fireCooldown = 0.05;
      world.player.x = WORLD_W * 0.5;
      world.player.y = 540;
      const ctx = makeBehaviorCtx(world, 85);

      let prevActiveBoxes = 0;
      for (let i = 0; i < 180; i += 1) {
        world.totalTime += dt;
        boss.stateTimer += dt;
        if (world.player.invulnTimer > 0) world.player.invulnTimer = Math.max(0, world.player.invulnTimer - dt);
        handler.update(boss, ctx, dt, Math.PI / 2, true);
        genericRuneSealsUsed += world.runeSeals.length;
        if (phase === 1) p1MaxBoxes = Math.max(p1MaxBoxes, world.vaultLockboxes.length);
        if (phase >= 2) p2MaxBoxes = Math.max(p2MaxBoxes, world.vaultLockboxes.length);

        const beforeBullets = world.enemyBullets.filter((b) => b.active).length;
        updateVaultLockboxes(world, dt, (_d, _a, _h, _b, src) => {
          if (src === 'boss_vault_king.lockbox') lockboxHits += 1;
        });
        const afterBullets = world.enemyBullets.filter((b) => b.active).length;
        if (world.vaultLockboxes.length < prevActiveBoxes && afterBullets > beforeBullets) {
          ventedBoltsObserved += afterBullets - beforeBullets;
        }
        prevActiveBoxes = world.vaultLockboxes.length;
      }

      if (phase === 3) {
        // Trigger a fresh lockbox and verify death cleanup purges it
        boss.bossStepIndex = 3;
        boss.fireCooldown = 0.01;
        boss.telegraphTimer = 0;
        boss.bossStreamTimer = 0;
        boss.bossLullTimer = 0;
        handler.update(boss, ctx, dt, Math.PI / 2, true);
        boss.hp = 0;
        handler.onDeath?.(boss, ctx);
        leftAfterDeath = world.vaultLockboxes.length;
      }
    }

    const ok =
      p1MaxBoxes === 1 &&
      p2MaxBoxes === 2 &&
      genericRuneSealsUsed === 0 &&
      lockboxHits >= 1 &&
      ventedBoltsObserved >= 4 &&
      leftAfterDeath === 0;
    return {
      id: 'vault_king_lockbox_mechanics',
      bossKind: handler.kind,
      passed: ok,
      summary: 'Vault King: bespoke clamping Vault Lockboxes (1 in P1, twin staggered in P2/P3, diagonal vent bolts, 0 generic seals)',
      detail: `p1Boxes=${p1MaxBoxes}, p2/3Boxes=${p2MaxBoxes}, genericSeals=${genericRuneSealsUsed}, lockboxHits=${lockboxHits}, ventedBolts=${ventedBoltsObserved}, leftAfterDeath=${leftAfterDeath}`,
    };
  } finally {
    restore();
  }
}

/**
 * Universal Boss Hazard Reachability & Overlap Fairness Audit.
 * At every moment a telegraphed boss arena hazard detonates/activates, verifies that a safe point
 * inside `arenaBounds` is reachable from Barnaby's position at base flight speed (306 px/s,
 * reduced by web slow if webbed) after a 0.25s human reaction window — without requiring Chaff.
 */
function testBossHazardReachability(handler: EnemyArchetypeHandler): BossAuditCheck {
  const restore = installSeededRandom(919);
  const BASE_SPEED = 306;
  const REACTION_SEC = 0.25;
  const SAFE_PAD = 18; // PLAYER_HITBOX_RADIUS (10) + 8px navigation comfort buffer
  const spots = [
    { name: 'center', x: WORLD_W * 0.5, y: 550 },
    { name: 'mid-left', x: 260, y: 550 },
    { name: 'mid-right', x: WORLD_W - 260, y: 550 },
    { name: 'bottom-center', x: WORLD_W * 0.5, y: 640 },
  ];

  const isPointThreatened = (
    world: EngineWorldState,
    boss: EnemyUnit,
    px: number,
    py: number
  ): { threatened: boolean; shortestLeadSec: number } => {
    let threatened = false;
    let shortestLeadSec = 99;

    // Boss body collision zone
    if (handler.dealsBodyCollisionDamage && !boss.rook?.intangible) {
      const hitR = boss.radius * 0.85 + 18;
      if (Math.hypot(px - boss.x, py - boss.y) <= hitR) {
        threatened = true;
        shortestLeadSec = Math.min(shortestLeadSec, 0.8);
      }
    }

    for (const f of world.lavaFissures) {
      const rem = f.duration - f.age;
      if (rem <= 0.35 && Math.hypot(px - f.x, py - f.y) <= f.radius + SAFE_PAD) {
        threatened = true;
        shortestLeadSec = Math.min(shortestLeadSec, f.duration);
      }
    }
    for (const s of world.runeSeals) {
      const rem = s.duration - s.age;
      if (s.isBoneCage) {
        const d = Math.hypot(px - s.x, py - s.y);
        if (s.age >= 0.48 && Math.abs(d - s.radius) <= 18) {
          threatened = true;
          shortestLeadSec = Math.min(shortestLeadSec, 0.9);
        }
      } else if (rem <= 0.35 && Math.hypot(px - s.x, py - s.y) <= s.radius + SAFE_PAD) {
        threatened = true;
        shortestLeadSec = Math.min(shortestLeadSec, s.duration);
      }
    }
    for (const lb of world.vaultLockboxes) {
      const rem = lb.duration - lb.age;
      if (
        rem <= 0.35 &&
        Math.abs(px - lb.x) <= lb.halfW + SAFE_PAD &&
        Math.abs(py - lb.y) <= lb.halfH + SAFE_PAD
      ) {
        threatened = true;
        shortestLeadSec = Math.min(shortestLeadSec, lb.duration);
      }
    }
    for (const tw of world.prismTripwires) {
      const rem = tw.telegraphSec - tw.age;
      if (rem <= 0.35 && closestOnSegment(tw.x1, tw.y1, tw.x2, tw.y2, px, py).d <= tw.halfWidth + SAFE_PAD) {
        threatened = true;
        shortestLeadSec = Math.min(shortestLeadSec, tw.telegraphSec);
      }
    }
    for (const pyh of world.prismPylons) {
      const rem = pyh.telegraphSec - pyh.age;
      if (rem <= 0.35 && pyh.age <= pyh.telegraphSec + 0.34) {
        const ex = pyh.x + Math.cos(pyh.aimAngle) * 920;
        const ey = pyh.y + Math.sin(pyh.aimAngle) * 920;
        if (closestOnSegment(pyh.x, pyh.y, ex, ey, px, py).d <= (pyh.halfWidth ?? 9) + SAFE_PAD) {
          threatened = true;
          shortestLeadSec = Math.min(shortestLeadSec, pyh.telegraphSec);
        }
      }
    }
    for (const sd of world.solarSundials) {
      const rem = sd.telegraphSec - sd.age;
      if (rem <= 0.35) {
        for (let k = 0; k < sd.spokeCount; k += 1) {
          const ang = sd.baseAngle + (k / sd.spokeCount) * Math.PI * 2;
          const ex = sd.x + Math.cos(ang) * sd.spokeLength;
          const ey = sd.y + Math.sin(ang) * sd.spokeLength;
          if (closestOnSegment(sd.x, sd.y, ex, ey, px, py).d <= sd.halfWidth + SAFE_PAD) {
            threatened = true;
            shortestLeadSec = Math.min(shortestLeadSec, sd.telegraphSec);
            break;
          }
        }
      }
    }
    for (const beam of world.bossBeams) {
      const ex = beam.x + Math.cos(beam.angle) * beam.length;
      const ey = beam.y + Math.sin(beam.angle) * beam.length;
      if (closestOnSegment(beam.x, beam.y, ex, ey, px, py).d <= beam.halfWidth + SAFE_PAD) {
        threatened = true;
        shortestLeadSec = Math.min(shortestLeadSec, 0.85);
      }
    }
    for (const rail of world.mawJawRails) {
      const rem = rail.telegraphSec - rail.age;
      if (rem <= 0.35) {
        const inBand =
          rail.axis === 'vertical'
            ? Math.abs(px - (rail.x ?? WORLD_W * 0.5)) <= rail.halfHeight + SAFE_PAD
            : Math.abs(py - rail.y) <= rail.halfHeight + SAFE_PAD;
        if (inBand) {
          threatened = true;
          shortestLeadSec = Math.min(shortestLeadSec, rail.telegraphSec);
        }
      }
    }
    for (const hm of world.haloMines) {
      if (hm.age >= hm.telegraphSec) {
        const d = Math.hypot(px - hm.x, py - hm.y);
        const inRing = Math.abs(d - hm.currentRadius) <= hm.ringThickness * 0.5 + SAFE_PAD;
        if (inRing) {
          const ang = Math.atan2(py - hm.y, px - hm.x);
          const diff = Math.abs(Math.atan2(Math.sin(ang - hm.gapAngle), Math.cos(ang - hm.gapAngle)));
          const inGap = diff <= Math.max(0.08, hm.gapHalfAngle - 0.08);
          const inCenterSafe = (hm.centerSafeRadius ?? 0) > 0 && d <= (hm.centerSafeRadius ?? 0) - 8;
          if (!inGap && !inCenterSafe) {
            threatened = true;
            shortestLeadSec = Math.min(shortestLeadSec, Math.max(0.75, hm.telegraphSec));
          }
        }
      }
    }
    return { threatened, shortestLeadSec };
  };

  try {
    let checkedEvents = 0;
    let worstRatio = 0;
    const violations: string[] = [];
    const dt = 1 / 60;

    for (const phase of [1, 2, 3] as const) {
      for (const spot of spots) {
        const world = createInitialWorldState();
        const level = getBossAreaLevel(handler.kind);
        const boss = spawnBossIntoWorld(world, handler, level);
        boss.phase = phase;
        boss.hp = Math.max(1, Math.round(boss.maxHp * (phase === 1 ? 0.95 : phase === 2 ? 0.55 : 0.22)));
        if (phase === 2) boss.phaseSetpieceDone = 2;
        if (phase === 3) boss.phaseSetpieceDone = 3;
        boss.y = Math.max(boss.y, 130);
        boss.fireCooldown = 0.15;
        world.player.x = spot.x;
        world.player.y = spot.y;
        const ctx = makeBehaviorCtx(world, level);

        for (let step = 0; step < 660; step += 1) {
          world.totalTime += dt;
          boss.stateTimer += dt;
          world.player.x = spot.x;
          world.player.y = spot.y;
          const ang = Math.atan2(spot.y - boss.y, spot.x - boss.x);
          handler.update(boss, ctx, dt, ang, true);
          updateWebSlowZones(world, dt);

          // Sample every 4th tick (~15Hz) whenever Barnaby's spot is under an imminent/active hazard
          if (step % 4 === 0) {
            const selfCheck = isPointThreatened(world, boss, spot.x, spot.y);
            if (selfCheck.threatened) {
              checkedEvents += 1;
              const moveSpeed = BASE_SPEED * (world.player.webSlowed ? world.player.webSlowMult : 1);
              const budgetDist = moveSpeed * Math.max(0.28, selfCheck.shortestLeadSec - REACTION_SEC);
              const b = world.arenaBounds;
              let bestDist = Number.POSITIVE_INFINITY;

              // Search concentric rings around Barnaby up to budgetDist + 140px
              for (let r = 24; r <= Math.min(420, budgetDist + 120); r += 22) {
                for (let aIdx = 0; aIdx < 16; aIdx += 1) {
                  const a = (aIdx / 16) * Math.PI * 2;
                  const cx = spot.x + Math.cos(a) * r;
                  const cy = spot.y + Math.sin(a) * r;
                  if (cx < b.minX + 36 || cx > b.maxX - 36 || cy < b.minY + 90 || cy > b.maxY - 36) {
                    continue;
                  }
                  if (!isPointThreatened(world, boss, cx, cy).threatened) {
                    bestDist = r;
                    break;
                  }
                }
                if (bestDist < Number.POSITIVE_INFINITY) break;
              }

              const ratio = bestDist / Math.max(1, budgetDist);
              if (ratio > worstRatio) worstRatio = ratio;
              if (bestDist > budgetDist && violations.length < 4) {
                violations.push(
                  `P${phase}@${spot.name} t=${world.totalTime.toFixed(1)}s need=${Math.round(bestDist)}px>budget=${Math.round(budgetDist)}px`
                );
              }
            }
          }

          updateMawLanterns(world, dt);
          updateMawJawRails(world, dt);
          updateEnemyBullets(world, dt, () => {});
          updateLavaFissures(world, dt, () => {});
          updateRuneSeals(world, dt, () => {});
          updateEnemyHooks(world, dt, () => {});
          updateBossBeams(world, dt, () => {});
          updateSanctuaryZones(world, dt, () => {});
          updatePrismTripwires(world, dt, () => {});
          updateHaloMines(world, dt, () => {});
          updatePrismPylons(world, dt, () => {});
          updateSolarSundials(world, dt, () => {});
          updateVaultLockboxes(world, dt, () => {});
        }
      }
    }

    const ok = violations.length === 0;
    return {
      id: 'hazard_reachability',
      bossKind: handler.kind,
      passed: ok,
      summary: 'Hazard Reachability: safe spot reachable at base speed (306 px/s) after 0.25s reaction without Chaff',
      detail: ok
        ? `checked=${checkedEvents} threat windows, worstEscapeRatio=${(worstRatio * 100).toFixed(0)}% of budget`
        : `checked=${checkedEvents}, worstRatio=${(worstRatio * 100).toFixed(0)}%, traps=[${violations.join('; ')}]`,
    };
  } finally {
    restore();
  }
}

/**
 * Capstone pacing (Phase 5, §5.4): Warrant No. 7 is a 2-round Boss Rush at M-5, Nyx Form V
 * (round scale 0.65) then Charybdis at 85% HP, under Overcharged Munitions + the pilot's second
 * condition. Checks (a) both bosses keep zero AFK safe spots under contract conditions, and
 * (b) an ES/Hull carry-over model across the pair: the endgame dev kit at the contract's own
 * scaling, an A-grade pilot dodging 85% of stationary-probe hits, the engine's between-round
 * breather (+25% max hull, full shield). The pair must be survivable with a margin, round 2 must
 * start from the carried-over hull (no full reset), and the pair must last 45–240s.
 */
function testCapstoneRushPacing(): BossAuditCheck[] {
  const step = CASE_FILES.capstone_warrant_7.steps[0];
  const stage = buildFinalMawStageConfig(5);
  const frontier = getContractScalingFrontier(stage.id, 50);
  const kit = buildDevBTierKitForEndgameLevel(frontier.frontierLevel);
  const weapon = kit.weapons.find((w) => w.id === kit.equippedWeaponId) ?? kit.weapons[0];
  const castPlan = compileCastPlan(weapon, kit.openSlots);
  const relics = kit.equippedRelics.filter((r) => r !== null);
  const defense = compileDefenseProfile(kit.defenseGrid, relics);
  const evalRes = evaluateBuildForAct(castPlan, weapon, 4, undefined, {
    areaLevelOverride: frontier.frontierLevel,
    isEndlessDark: true,
  });
  const defEval = evaluateDefenseMetrics(defense, frontier.frontierLevel);
  const scaling = computeBountyScalingForFrontier(frontier);
  const secondary = getCapstoneSecondaryChoices(step)[0];
  const setup = (world: EngineWorldState) => {
    world.activeBounty = {
      contract: {
        id: 'capstone_audit',
        stageId: stage.id,
        variant: 'boss_rush',
        mutatorId: step.mutatorIds[0],
        forcedSecondaryMutatorId: secondary,
        bossRushKinds: [...(step.bossRushKinds ?? [])],
        createdAt: 0,
        source: 'dev',
      },
      scaling,
      escrowItemCount: 0,
      escrowOrbCount: 0,
      escrowScrip: 0,
      secondaryMutatorId: secondary,
    };
  };
  const spots = [
    { x: WORLD_W * 0.5, y: 560 },
    { x: WORLD_W * 0.5, y: 650 },
    { x: 260, y: 560 },
    { x: WORLD_W - 260, y: 560 },
  ];
  const rounds = (step.bossRushKinds ?? []).map((kind, i) => ({
    kind,
    handler: ENEMY_ARCHETYPES[kind],
    tier: step.bossEvolutionTiers?.[kind],
    hpScale: step.bossHpScales?.[kind] ?? getBossRushRoundHpScale(i + 1, step.bossRushKinds?.length ?? 2),
  }));
  const deadSpots: string[] = [];
  const rates: number[] = [];
  for (const [ri, r] of rounds.entries()) {
    let hits = 0;
    let windows = 0;
    for (const phase of [1, 2, 3] as const) {
      for (const [si, spot] of spots.entries()) {
        const res = runBossScenario(r.handler, phase, spot, 14, 900 + ri * 50 + phase * 7 + si, r.tier, setup, scaling.enemyAttackLevel);
        hits += res.totalHits;
        windows += 1;
        if (res.totalHits === 0) deadSpots.push(`${r.kind}:P${phase}@${si}`);
      }
    }
    rates.push(hits / (windows * 14));
  }
  // ES/Hull carry-over model. Two pilots: an A-grade one (dodges 85% of the stationary-probe
  // hits, 55% of sheet DPS lands) and a scrappy one (dodges 70%, 45% of sheet DPS lands).
  const atk = getScaledEnemyAttack('boss_spread', scaling.enemyAttackLevel);
  const hitDmg = atk.damage * 1.14; // Overcharged Munitions
  const maxHull = defense.maxHull;
  const maxShield = defense.maxShield;
  const simulatePair = (dodge: number, dpsEff: number) => {
    let hull = maxHull;
    let shield = maxShield;
    let pairSec = 0;
    let hullAtRound2Start = maxHull;
    const timeline: string[] = [];
    for (const [ri, r] of rounds.entries()) {
      const bossHp =
        getCanonicalEnemyHp(r.kind, scaling.enemyLevel, false, false, r.kind !== 'boss_nyx_void') * r.hpScale;
      const sec = bossHp / Math.max(1, evalRes.singleTargetDps * dpsEff);
      pairSec += sec;
      if (ri > 0) {
        // Engine breather between rounds: +25% max hull, shield refilled.
        hull = Math.min(maxHull, hull + maxHull * 0.25);
        shield = maxShield;
        hullAtRound2Start = hull;
      }
      // Shield regenerates between volleys; approximate with one refill per 8s of fight.
      let shieldBudget = shield + maxShield * Math.floor(sec / 8) * 0.5;
      let dmg = rates[ri] * sec * (1 - dodge) * hitDmg;
      const absorbed = Math.min(shieldBudget, dmg);
      shieldBudget -= absorbed;
      shield = Math.min(maxShield, shieldBudget);
      dmg -= absorbed;
      hull = Math.max(0, hull - dmg);
      timeline.push(`${r.kind.replace('boss_', '')}(x${r.hpScale}) ${sec.toFixed(0)}s→${Math.round((hull / maxHull) * 100)}%`);
    }
    return { endPct: hull / maxHull, pairSec, r2Start: hullAtRound2Start / maxHull, timeline };
  };
  const aGrade = simulatePair(0.85, 0.55);
  const scrappy = simulatePair(0.7, 0.45);
  return [
    {
      id: 'capstone_no_safe_spots',
      bossKind: 'capstone_rush',
      passed: deadSpots.length === 0,
      summary: 'Capstone (M-5 Nyx V → Charybdis): no AFK safe spots under Overcharged + chosen condition',
      detail: `secondary=${secondary}, hitRate=${rates.map((x) => (x * 14).toFixed(1)).join('/')} per 14s, dead=[${deadSpots.join(', ')}]`,
    },
    {
      id: 'capstone_carry_over_pacing',
      bossKind: 'capstone_rush',
      passed: aGrade.endPct >= 0.25 && scrappy.endPct > 0 && aGrade.pairSec >= 45 && aGrade.pairSec <= 240,
      summary: 'Capstone pacing: ES/Hull carry-over across both rounds stays survivable (A-grade ≥25% hull, scrappy > 0) in 45–240s',
      detail: `kit ${evalRes.tier}/${defEval.overallTier} sheetDps=${Math.round(evalRes.singleTargetDps)} hull=${Math.round(maxHull)} es=${Math.round(maxShield)} · enemy Lv ${scaling.enemyLevel}/${scaling.enemyAttackLevel} · A: ${aGrade.timeline.join(' · ')} (r2 start ${Math.round(aGrade.r2Start * 100)}%, ${aGrade.pairSec.toFixed(0)}s) · scrappy: ${scrappy.timeline.join(' · ')} (r2 start ${Math.round(scrappy.r2Start * 100)}%, ${scrappy.pairSec.toFixed(0)}s)`,
    },
  ];
}

function main(): void {
  const bosses = Object.values(ENEMY_ARCHETYPES).filter((h) => h.isBoss);
  if (bosses.length === 0) {
    console.error('[BossAudit] No bosses registered in ENEMY_ARCHETYPES!');
    process.exit(1);
  }

  console.log(`\n=== Winghound Automated Boss Quality Audit (${bosses.length} bosses auto-discovered) ===\n`);

  const checks: BossAuditCheck[] = [];
  const featureVectors: BossFeatureVector[] = [];

  const stationarySpots = [
    { name: 'center', x: WORLD_W * 0.5, y: 560 },
    { name: 'bottom-center', x: WORLD_W * 0.5, y: 650 },
    { name: 'mid-left', x: 260, y: 560 },
    { name: 'mid-right', x: WORLD_W - 260, y: 560 },
    { name: 'far-left', x: 115, y: 610 },
    { name: 'far-right', x: WORLD_W - 115, y: 610 },
  ];

  for (const boss of bosses) {
    const vector: BossFeatureVector = {
      bossKind: boss.kind,
      usesBossBeam: false,
      usesGiantProjectile: false,
      usesWebSlowZones: false,
      usesMultiLaneSkewer: false,
      usesLavaFissures: false,
      usesBoneCageOrSmash: false,
      usesVoidWells: false,
      usesBodyDiveSlam: false,
      usesWaveBullets: false,
      usesMawLanterns: false,
      usesMawJawRails: false,
      usesPrismPylons: false,
      usesPrismTripwires: false,
      usesHaloMines: false,
      usesSolarSundials: false,
      usesVaultLockboxes: false,
      usesEdgeChevronDives: false,
      spawnsAdds: false,
    };

    // 1. Stationary-Player Threat Check ("Can you dodge without moving?")
    const deadSafeSpots: string[] = [];
    const regularDeadSpots: string[] = [];
    const longDroughtSpots: string[] = [];
    let totalStationaryHits = 0;
    let totalRegularHits = 0;
    let centerMinHits = Number.POSITIVE_INFINITY;
    let worstDryGap = 0;
    let minSlowMult = 1;
    let maxWebRadius = 0;
    const allBeamSweeps: number[] = [];
    let maxIntraPhaseLull = 0;
    let bestXSpan = 0;

    for (const phase of [1, 2, 3] as const) {
      for (const spot of stationarySpots) {
        const res = runBossScenario(boss, phase, spot, 14.0, 42 + phase * 13);
        totalStationaryHits += res.totalHits;
        totalRegularHits += res.regularBulletHits;
        if (spot.name === 'center' || spot.name === 'bottom-center') {
          centerMinHits = Math.min(centerMinHits, res.totalHits);
        }
        if (res.totalHits === 0) {
          deadSafeSpots.push(`P${phase}@${spot.name}`);
        }
        if (
          (spot.name === 'center' ||
            spot.name === 'bottom-center' ||
            spot.name === 'mid-left' ||
            spot.name === 'mid-right') &&
          res.regularBulletHits === 0
        ) {
          regularDeadSpots.push(`P${phase}@${spot.name}`);
        }
        worstDryGap = Math.max(worstDryGap, res.maxDryGapSec);
        if (
          (spot.name === 'center' ||
            spot.name === 'bottom-center' ||
            spot.name === 'mid-left' ||
            spot.name === 'mid-right') &&
          res.maxDryGapSec > 5.6
        ) {
          longDroughtSpots.push(`P${phase}@${spot.name}(${res.maxDryGapSec.toFixed(1)}s)`);
        }
        minSlowMult = Math.min(minSlowMult, res.minWebSlowMult);
        maxWebRadius = Math.max(maxWebRadius, res.maxWebRadius);
        allBeamSweeps.push(...res.beamSweepDegs);
        maxIntraPhaseLull = Math.max(maxIntraPhaseLull, res.maxIntraPhaseLull);
        bestXSpan = Math.max(bestXSpan, res.maxBossX - res.minBossX);

        vector.usesBossBeam ||= res.sawBossBeam;
        vector.usesGiantProjectile ||= res.sawGiantProjectile;
        vector.usesWebSlowZones ||= res.sawWebZones;
        vector.usesMultiLaneSkewer ||= res.sawMultiLaneSkewer;
        vector.usesLavaFissures ||= res.sawLavaFissures;
        vector.usesBoneCageOrSmash ||= res.sawBoneCageOrSmash;
        vector.usesVoidWells ||= res.sawVoidWells;
        vector.usesBodyDiveSlam ||= res.sawBodyDiveSlam;
        vector.usesWaveBullets ||= res.sawWaveBullets;
        vector.usesMawLanterns ||= res.sawMawLanterns;
        vector.usesMawJawRails ||= res.sawMawJawRails;
        vector.usesPrismPylons ||= res.sawPrismPylons;
        vector.usesPrismTripwires ||= res.sawPrismTripwires;
        vector.usesHaloMines ||= res.sawHaloMines;
        vector.usesSolarSundials ||= res.sawSolarSundials;
        vector.usesVaultLockboxes ||= res.sawVaultLockboxes;
        vector.usesEdgeChevronDives ||= res.sawEdgeChevronDives;
        vector.spawnsAdds ||= res.spawnedAddsCount > 0;
      }
    }

    featureVectors.push(vector);

    const avgHitsPerWindow = totalStationaryHits / (stationarySpots.length * 3);
    const avgRegularHits = totalRegularHits / (stationarySpots.length * 3);
    const stationaryPass =
      deadSafeSpots.length === 0 &&
      regularDeadSpots.length === 0 &&
      longDroughtSpots.length === 0 &&
      centerMinHits >= 2 &&
      avgHitsPerWindow >= 2.0 &&
      avgHitsPerWindow <= 18.0 &&
      avgRegularHits >= 1.5;
    checks.push({
      id: 'stationary_threat',
      bossKind: boss.kind,
      passed: stationaryPass,
      summary: 'No AFK Safe Spots, Long Droughts, or Bullet-Soup Overload (2.0–18.0 hits/14s across 3 phases × 6 spots)',
      detail: stationaryPass
        ? `avgHits=${avgHitsPerWindow.toFixed(1)}/14s (reg=${avgRegularHits.toFixed(1)}), worstDry=${worstDryGap.toFixed(1)}s, 0 safe-spots`
        : `avgHits=${avgHitsPerWindow.toFixed(1)}/14s (reg=${avgRegularHits.toFixed(1)}), dead=[${deadSafeSpots.join(', ')}], regularMiss=[${regularDeadSpots.join(', ')}], droughts=[${longDroughtSpots.join(', ')}]`,
    });

    // 2. Signature Special Player-Tracking Check (Left vs Right)
    const leftP1 = runBossScenario(boss, 1, { x: 210, y: 550 }, 15.0, 201);
    const rightP1 = runBossScenario(boss, 1, { x: WORLD_W - 210, y: 550 }, 15.0, 201);
    const leftP3 = runBossScenario(boss, 3, { x: 210, y: 550 }, 15.0, 301);
    const rightP3 = runBossScenario(boss, 3, { x: WORLD_W - 210, y: 550 }, 15.0, 301);

    const leftXs = [...leftP1.specialThreatXs, ...leftP3.specialThreatXs];
    const rightXs = [...rightP1.specialThreatXs, ...rightP3.specialThreatXs];
    const mean = (arr: number[]) =>
      arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : WORLD_W * 0.5;
    const meanLeftX = mean(leftXs);
    const meanRightX = mean(rightXs);
    const trackingShift = meanRightX - meanLeftX;
    const bestLeftDist = Math.min(leftP1.specialMinDistToPlayer, leftP3.specialMinDistToPlayer);
    const bestRightDist = Math.min(rightP1.specialMinDistToPlayer, rightP3.specialMinDistToPlayer);

    const trackingPass =
      leftXs.length > 0 &&
      rightXs.length > 0 &&
      trackingShift >= 220 &&
      bestLeftDist <= 140 &&
      bestRightDist <= 140;
    checks.push({
      id: 'special_targeting',
      bossKind: boss.kind,
      passed: trackingPass,
      summary: 'Signature Special Targets Player Position (Left vs Right)',
      detail: `leftMeanX=${Math.round(meanLeftX)} (minDist=${Math.round(bestLeftDist)}px), rightMeanX=${Math.round(meanRightX)} (minDist=${Math.round(bestRightDist)}px), shift=${Math.round(trackingShift)}px`,
    });

    // 3. Beam Sweep Quality Check (only for bosses that fire continuous BossBeams)
    if (vector.usesBossBeam) {
      const avgSweepDeg =
        allBeamSweeps.length > 0
          ? allBeamSweeps.reduce((a, b) => a + b, 0) / allBeamSweeps.length
          : 0;
      const minSweepDeg = allBeamSweeps.length > 0 ? Math.min(...allBeamSweeps) : 0;
      const beamPass = avgSweepDeg >= 28 && minSweepDeg >= 20;
      checks.push({
        id: 'beam_sweep_quality',
        bossKind: boss.kind,
        passed: beamPass,
        summary: 'Continuous Beam Sweeps Meaningfully (min >= 20°, avg >= 28°)',
        detail: `minSweep=${minSweepDeg.toFixed(1)}°, avgSweep=${avgSweepDeg.toFixed(1)}° (${allBeamSweeps.length} casts)`,
      });
    }

    // 4. Slow Moderation Check (prevents overly punishing molasses slow zones)
    if (vector.usesWebSlowZones) {
      const slowPass = minSlowMult >= 0.68 && maxWebRadius <= 125;
      checks.push({
        id: 'slow_moderation',
        bossKind: boss.kind,
        passed: slowPass,
        summary: 'Slow Zones Stay Playable (slowMult >= 0.68, radius <= 125px)',
        detail: `minSlowMult=${minSlowMult.toFixed(2)} (${Math.round((1 - minSlowMult) * 100)}% slow), maxRadius=${maxWebRadius}px`,
      });
    }

    // 5. Phase Transitions, Lulls & Death Cleanup
    const lifecycle = testPhaseTransitionsAndDeath(boss);
    const lullOk = lifecycle.phaseOk && maxIntraPhaseLull >= 0.75;
    checks.push({
      id: 'pacing_and_lulls',
      bossKind: boss.kind,
      passed: lullOk,
      summary: 'Phase Shifts + Breathing Lulls Present',
      detail: `${lifecycle.phaseDetail}, maxCycleLull=${maxIntraPhaseLull.toFixed(2)}s`,
    });

    checks.push({
      id: 'death_cleanup',
      bossKind: boss.kind,
      passed: lifecycle.deathOk,
      summary: 'Clean Hazard & Bullet Cleanup on Boss Death',
      detail: lifecycle.deathDetail,
    });

    // 6. Boss Mobility / Arena Presence
    const mobilityPass = bestXSpan >= 120;
    checks.push({
      id: 'boss_mobility',
      bossKind: boss.kind,
      passed: mobilityPass,
      summary: 'Active Arena Presence (horizontal travel >= 120px)',
      detail: `xSpan=${Math.round(bestXSpan)}px`,
    });

    // 7. Universal Hazard Reachability & Overlap Fairness Gate
    checks.push(testBossHazardReachability(boss));

    if (boss.kind === 'boss_nyx_void') {
      checks.push(testNyxSanctuaryAndForms(boss));
    }
    if (boss.kind === 'boss_maw_leviathan') {
      checks.push(testCharybdisLanternAndJawMechanics(boss));
      const arenaChecks = testCharybdisBountyArenas(boss);
      // Informational: failing pairs are excluded from Maw contracts instead of failing the audit.
      for (const c of arenaChecks) {
        console.log(`  [${c.passed ? 'OK  ' : 'EXCL'}] (${c.bossKind}) ${c.summary} — ${c.detail}`);
      }
      checks.push({
        id: 'bounty_arena_exclusions',
        bossKind: boss.kind,
        passed: arenaChecks.every((c) => c.passed || MAW_EXCLUDED_ARENAS.has(c.id.replace('bounty_arena_', '') as BountyMutatorId)),
        summary: 'Maw Contract Arenas: every failing Charybdis arena pair is excluded for Maw contracts',
        detail: arenaChecks.map((c) => `${c.id.replace('bounty_arena_', '')}=${c.passed ? 'ok' : 'excluded'}`).join(', '),
      });
    }
    if (boss.kind === 'boss_solarius_light') {
      checks.push(testSolariusPrismAndHaloMechanics(boss));
    }
    if (boss.kind === 'boss_vault_king') {
      checks.push(testVaultKingLockboxMechanics(boss));
    }
    if (boss.kind === 'boss_rook') {
      checks.push(...testRookDuelFairness(boss));
    }
  }

  checks.push(...testCapstoneRushPacing());

  // 7. Cross-Boss Mechanic Uniqueness (Anti-Clone Gate!)
  const exclusiveSpecials: Array<{
    key: keyof BossFeatureVector;
    label: string;
  }> = [
    { key: 'usesBossBeam', label: 'Continuous Boss Beam' },
    { key: 'usesGiantProjectile', label: 'Giant Screen-Filling Projectile' },
    { key: 'usesMultiLaneSkewer', label: 'Multi-Lane Telegraphed Skewer' },
    { key: 'usesBodyDiveSlam', label: 'Physical Boss Dive-Slam' },
    { key: 'usesMawLanterns', label: 'Abyssal Lantern Notched Ring-Gate' },
    { key: 'usesMawJawRails', label: 'Lateral Maw Jaw-Snap Cross-Barrage' },
    { key: 'usesPrismPylons', label: 'Stained-Glass Refractor Prism Pylons' },
    { key: 'usesPrismTripwires', label: 'Delayed Prism Tripwire Lattice' },
    { key: 'usesHaloMines', label: 'Expanding Notched Solar Halo-Mines' },
    { key: 'usesSolarSundials', label: 'Solar Astrolabe Sundial Spokes' },
    { key: 'usesVaultLockboxes', label: 'Clamping Gilded Vault Lockboxes' },
    { key: 'usesEdgeChevronDives', label: 'Edge-Chevron Cross-Arena Dives & Strafing Lanes' },
  ];

  const duplicateSpecials: string[] = [];
  for (const spec of exclusiveSpecials) {
    const owners = featureVectors.filter((v) => Boolean(v[spec.key])).map((v) => v.bossKind);
    if (owners.length > 1) {
      duplicateSpecials.push(`${spec.label} shared by [${owners.join(' + ')}]`);
    }
  }

  // Pairwise Jaccard similarity check across all boss mechanic vectors
  const featureKeys: Array<keyof Omit<BossFeatureVector, 'bossKind'>> = [
    'usesBossBeam',
    'usesGiantProjectile',
    'usesWebSlowZones',
    'usesMultiLaneSkewer',
    'usesLavaFissures',
    'usesBoneCageOrSmash',
    'usesVoidWells',
    'usesBodyDiveSlam',
    'usesWaveBullets',
    'usesMawLanterns',
    'usesMawJawRails',
    'usesPrismPylons',
    'usesPrismTripwires',
    'usesHaloMines',
    'usesSolarSundials',
    'usesVaultLockboxes',
    'usesEdgeChevronDives',
    'spawnsAdds',
  ];
  const highOverlapPairs: string[] = [];
  for (let i = 0; i < featureVectors.length; i += 1) {
    for (let j = i + 1; j < featureVectors.length; j += 1) {
      const a = featureVectors[i];
      const b = featureVectors[j];
      let inter = 0;
      let union = 0;
      for (const k of featureKeys) {
        if (a[k] && b[k]) inter += 1;
        if (a[k] || b[k]) union += 1;
      }
      const jaccard = union > 0 ? inter / union : 0;
      if (jaccard >= 0.65) {
        highOverlapPairs.push(`${a.bossKind}↔${b.bossKind} (${Math.round(jaccard * 100)}%)`);
      }
    }
  }

  const uniquenessPass = duplicateSpecials.length === 0 && highOverlapPairs.length === 0;
  checks.push({
    id: 'cross_boss_uniqueness',
    bossKind: 'ALL_BOSSES',
    passed: uniquenessPass,
    summary: 'Zero Duplicate Signature Specials & Distinct Mechanic Fingerprints',
    detail: uniquenessPass
      ? featureVectors
          .map((v) => {
            const active = featureKeys.filter((k) => v[k]);
            return `${v.bossKind}=[${active.join(',')}]`;
          })
          .join(' | ')
      : `duplicates=[${duplicateSpecials.join('; ')}], highOverlap=[${highOverlapPairs.join('; ')}]`,
  });

  // Print formatted results
  let failed = 0;
  for (const c of checks) {
    const tag = c.passed ? 'PASS' : 'FAIL';
    if (!c.passed) failed += 1;
    console.log(`  [${tag}] (${c.bossKind}) ${c.summary} — ${c.detail}`);
  }

  console.log(`\nBoss Quality Audit: ${checks.length - failed}/${checks.length} checks passed.`);
  if (failed > 0) {
    console.error(`[BossAudit] ${failed} quality issue(s) detected!`);
    process.exit(1);
  }
}

main();
