import { ENEMY_ARCHETYPES } from '../src/game/enemyRegistry';
import {
  ENEMY_BULLET_CAP,
  EnemyKind,
  EnemyUnit,
  EngineWorldState,
  PLAYER_BODY_CONTACT_RADIUS,
  PLAYER_HITBOX_RADIUS,
  WORLD_H,
  WORLD_W,
  createInitialWorldState,
} from '../src/game/engineState';
import {
  updateEnemyBullets,
  updateEnemyHooks,
  updateHaloMines,
  updateLavaFissures,
  updatePrismPylons,
  updatePrismTripwires,
  updateRuneSeals,
  updateWebSlowZones,
} from '../src/game/engine/hazardsSystem';
import { getCanonicalEnemyHp } from '../src/game/progression';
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

// ==================== MOB AUDIT TYPES ====================

type MovementClass =
  | 'drift_escape'
  | 'blink_flank'
  | 'chase_lunge'
  | 'silk_rappel'
  | 'lateral_dash'
  | 'orbit_stalk'
  | 'cruise'
  | 'sine_weave'
  | 'perch'
  | 'swarm_dive'
  | 'swarm_ribbon';

interface MobSimStats {
  totalHits: number;
  damageTaken: number;
  bulletsFired: number;
  maxVolleySize: number;
  speedSum: number;
  speedSamples: number;
  maxBaseBulletSpeed: number;
  sawSightlineTelegraph: boolean;
  sawWavyBullet: boolean;
  sawSplitBullet: boolean;
  sawRadialNova: boolean;
  sawBurstStream: boolean;
  sawCrossingVolley: boolean;
  sawPhaseEcho: boolean;
  sawDashSlash: boolean;
  sawWebSlow: boolean;
  sawLavaFissure: boolean;
  sawRuneSeal: boolean;
  sawVoidWell: boolean;
  sawClawHook: boolean;
  sawPrismTripwire: boolean;
  sawHaloMine: boolean;
  sawRicochetDisc: boolean;
  sawDirectionalShield: boolean;
  sawBlink: boolean;
  sawLungeDive: boolean;
  lowSpeedFrames: number;
  totalFrames: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  maxSpeed: number;
  maxVx: number;
  maxVy: number;
  sawNaN: boolean;
}

interface MobFingerprint {
  kind: EnemyKind;
  originAct: string;
  isCombat: boolean;
  movement: MovementClass;
  attackTags: string[];
  avgBulletSpeed: number;
  maxBulletSpeedOrigin: number;
  maxBulletSpeedLv55: number;
  maxVolleyNormal: number;
  maxVolleyMiniboss: number;
  stationaryHitsNormal: number;
  strafingHitsNormal: number;
  straightStrafeHitsNormal: number;
  stationaryHitsMiniboss: number;
  strafingHitsMiniboss: number;
  simDifficultyTier: 'D' | 'C' | 'B' | 'A' | 'S';
  minibossDeathClean: boolean;
  sawNaN: boolean;
  featureTokens: Set<string>;
}

interface OverlapPair {
  a: EnemyKind;
  b: EnemyKind;
  similarity: number;
  shared: string[];
  uniqueA: string[];
  uniqueB: string[];
}

function getMobOriginAct(kind: EnemyKind): string {
  if (kind === 'tabby_scout' || kind === 'calico_bomber' || kind === 'siamese_sniper') return 'Act 1';
  if (kind === 'spider_skitter' || kind === 'spider_weaver' || kind === 'spider_fang') return 'Act 2';
  if (kind === 'magma_lynx' || kind === 'magma_tortie' || kind === 'magma_caracal') return 'Act 3';
  if (kind === 'hell_imp' || kind === 'hell_gargoyle' || kind === 'hell_warlock') return 'Act 4';
  if (
    kind === 'void_sphynx' ||
    kind === 'void_maine_coon' ||
    kind === 'void_tuxedo' ||
    kind === 'eldritch_mawcat' ||
    kind === 'eldritch_ocular' ||
    kind === 'void_mite' ||
    kind === 'void_locust'
  ) {
    return 'Endless Dark';
  }
  if (
    kind === 'light_seraph_ragdoll' ||
    kind === 'light_bastion_shorthair' ||
    kind === 'light_oracle_birman'
  ) {
    return 'Eternal Light';
  }
  if (kind === 'treasure_cat') return 'Sky Event';
  return 'Other';
}

function getMobAreaLevel(kind: EnemyKind): number {
  if (kind === 'tabby_scout' || kind === 'calico_bomber' || kind === 'siamese_sniper') return 6;
  if (kind === 'spider_skitter' || kind === 'spider_weaver' || kind === 'spider_fang') return 16;
  if (kind === 'magma_lynx' || kind === 'magma_tortie' || kind === 'magma_caracal') return 26;
  if (kind === 'hell_imp' || kind === 'hell_gargoyle' || kind === 'hell_warlock') return 36;
  if (kind === 'void_sphynx' || kind === 'void_maine_coon' || kind === 'void_tuxedo') return 46;
  if (kind === 'eldritch_mawcat') return 55;
  if (kind === 'eldritch_ocular' || kind === 'void_mite' || kind === 'void_locust') return 65;
  if (
    kind === 'light_seraph_ragdoll' ||
    kind === 'light_bastion_shorthair' ||
    kind === 'light_oracle_birman'
  ) {
    return 95;
  }
  return 10;
}

function spawnMobIntoWorld(
  world: EngineWorldState,
  handler: EnemyArchetypeHandler,
  level: number,
  isElite: boolean,
  isMiniboss: boolean,
  isTier2 = false
): EnemyUnit {
  const init = handler.initSpawn({ world, edge: 'top' });
  const maxHp = getCanonicalEnemyHp(handler.kind, level, isElite, isMiniboss);
  const unit: EnemyUnit = {
    id: world.nextEnemyId++,
    kind: handler.kind,
    radius: handler.getRadius(isElite, isMiniboss),
    hp: maxHp,
    maxHp,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    level,
    scoreValue: handler.getScoreValue(isElite, isMiniboss),
    fireCooldown: Math.min(0.45, handler.getInitialFireCooldown()),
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
    isElite,
    isMiniboss,
    isTier2,
    minibossName: isMiniboss ? `${handler.kind}_miniboss` : undefined,
    dropChance: handler.getBaseDropChance(isElite, isMiniboss),
    telegraphTimer: 0,
    telegraphAngle: Math.PI / 2,
    ...init,
  };
  // Place combat mobs cleanly in upper arena so we measure active combat behavior
  if (handler.dealsBodyCollisionDamage) {
    unit.x = WORLD_W * 0.5;
    unit.y = Math.max(96, Math.min(180, unit.targetY || 130));
    unit.targetX = WORLD_W * 0.5;
    unit.targetY = unit.y;
  }
  world.enemies.push(unit);
  return unit;
}

function makeBehaviorCtx(world: EngineWorldState, level: number): EnemyBehaviorContext {
  return {
    world,
    spawnEnemy: (kind, isElite = false, edge = 'top', forcedPos, isMiniboss = false) => {
      const h = ENEMY_ARCHETYPES[kind];
      if (!h) return;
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

type PlayerSimMode = 'stationary' | 'sineStrafe' | 'straightStrafe';

function runMobScenario(
  handler: EnemyArchetypeHandler,
  opts: {
    isElite: boolean;
    isMiniboss: boolean;
    isTier2?: boolean;
    levelOverride?: number;
    playerMode: PlayerSimMode;
    durationSec: number;
    seed: number;
  }
): MobSimStats {
  const restore = installSeededRandom(opts.seed);
  try {
    const world = createInitialWorldState();
    const level = opts.levelOverride ?? getMobAreaLevel(handler.kind);
    const mob = spawnMobIntoWorld(
      world,
      handler,
      level,
      opts.isElite,
      opts.isMiniboss,
      Boolean(opts.isTier2)
    );

    world.player.x = opts.playerMode === 'straightStrafe' ? 220 : WORLD_W * 0.5;
    world.player.y = WORLD_H * 0.76;
    world.player.vx = opts.playerMode === 'straightStrafe' ? 265 : 0;
    world.player.vy = 0;
    world.player.invulnTimer = 0;
    let straightDir = 1;

    const stats: MobSimStats = {
      totalHits: 0,
      damageTaken: 0,
      bulletsFired: 0,
      maxVolleySize: 0,
      speedSum: 0,
      speedSamples: 0,
      maxBaseBulletSpeed: 0,
      sawSightlineTelegraph: false,
      sawWavyBullet: false,
      sawSplitBullet: false,
      sawRadialNova: false,
      sawBurstStream: false,
      sawCrossingVolley: false,
      sawPhaseEcho: false,
      sawDashSlash: false,
      sawWebSlow: false,
      sawLavaFissure: false,
      sawRuneSeal: false,
      sawVoidWell: false,
      sawClawHook: false,
      sawPrismTripwire: false,
      sawHaloMine: false,
      sawRicochetDisc: false,
      sawDirectionalShield: false,
      sawBlink: false,
      sawLungeDive: false,
      lowSpeedFrames: 0,
      totalFrames: 0,
      minX: mob.x,
      maxX: mob.x,
      minY: mob.y,
      maxY: mob.y,
      maxSpeed: 0,
      maxVx: 0,
      maxVy: 0,
      sawNaN: false,
    };

    const ctx = makeBehaviorCtx(world, level);
    const recordHit = (dmg: number) => {
      if (world.player.invulnTimer > 0) return;
      stats.totalHits += 1;
      stats.damageTaken += dmg;
      world.player.invulnTimer = 0.35;
    };

    const dt = 1 / 60;
    const steps = Math.round(opts.durationSec / dt);
    const prevBulletActive = new Uint8Array(ENEMY_BULLET_CAP);

    for (let step = 0; step < steps; step += 1) {
      world.totalTime += dt;
      if (world.mobTelegraphStaggerTimer > 0) {
        world.mobTelegraphStaggerTimer = Math.max(0, world.mobTelegraphStaggerTimer - dt);
      }
      if (world.player.invulnTimer > 0) {
        world.player.invulnTimer = Math.max(0, world.player.invulnTimer - dt);
      }

      if (opts.playerMode === 'sineStrafe') {
        const prevPx = world.player.x;
        world.player.x = WORLD_W * 0.5 + Math.sin(world.totalTime * 1.15) * 210;
        world.player.y = WORLD_H * 0.76 + Math.cos(world.totalTime * 0.7) * 35;
        world.player.vx = (world.player.x - prevPx) / dt;
        world.player.vy = 0;
      } else if (opts.playerMode === 'straightStrafe') {
        // Pure constant-speed horizontal strafe bouncing between left/right lanes
        const straightSpeed = 265;
        world.player.x += straightDir * straightSpeed * dt;
        if (world.player.x >= WORLD_W - 120) {
          world.player.x = WORLD_W - 120;
          straightDir = -1;
        } else if (world.player.x <= 120) {
          world.player.x = 120;
          straightDir = 1;
        }
        world.player.y = WORLD_H * 0.76;
        world.player.vx = straightDir * straightSpeed;
        world.player.vy = 0;
      } else {
        world.player.x = WORLD_W * 0.5;
        world.player.y = WORLD_H * 0.76;
        world.player.vx = 0;
        world.player.vy = 0;
      }

      const prevX = mob.x;
      const prevY = mob.y;
      let frameJumpDist = 0;
      if (world.enemies.includes(mob)) {
        mob.stateTimer += dt;
        const ang = Math.atan2(world.player.y - mob.y, world.player.x - mob.x);
        world.activeEnemyUpdateKind = mob.kind;
        const res = handler.update(mob, ctx, dt, ang, true);
        world.activeEnemyUpdateKind = null;
        if (res === 'remove') {
          const idx = world.enemies.indexOf(mob);
          if (idx >= 0) world.enemies.splice(idx, 1);
        }

        if (!Number.isFinite(mob.x) || !Number.isFinite(mob.y)) {
          stats.sawNaN = true;
        } else {
          stats.totalFrames += 1;
          const jumpDist = Math.hypot(mob.x - prevX, mob.y - prevY);
          frameJumpDist = jumpDist;
          const instSpeed = jumpDist / dt;
          if (jumpDist >= 85) {
            stats.sawBlink = true;
          } else {
            stats.maxSpeed = Math.max(stats.maxSpeed, instSpeed);
            stats.maxVx = Math.max(stats.maxVx, Math.abs(mob.x - prevX) / dt);
            stats.maxVy = Math.max(stats.maxVy, Math.abs(mob.y - prevY) / dt);
            if (instSpeed < 18) stats.lowSpeedFrames += 1;
          }
          if ((mob.burstShotsLeft ?? 0) > 0) {
            stats.sawBurstStream = true;
          }
          if (mob.dashState === 'lunge' || (instSpeed >= 360 && jumpDist < 85 && mob.y > 260)) {
            stats.sawLungeDive = true;
          }
          stats.minX = Math.min(stats.minX, mob.x);
          stats.maxX = Math.max(stats.maxX, mob.x);
          stats.minY = Math.min(stats.minY, mob.y);
          stats.maxY = Math.max(stats.maxY, mob.y);
          if (
            mob.telegraphTimer > 0 &&
            mob.dashState !== 'telegraph' &&
            mob.dashState !== 'hook_telegraph' &&
            mob.dashState !== 'rappel_drop'
          ) {
            stats.sawSightlineTelegraph = true;
          }
        }

        // Body collision check
        if (handler.dealsBodyCollisionDamage && world.player.invulnTimer <= 0) {
          const dx = world.player.x - mob.x;
          const dy = world.player.y - mob.y;
          const hitR = mob.radius * 0.84 + PLAYER_BODY_CONTACT_RADIUS;
          if (dx * dx + dy * dy <= hitR * hitR) {
            recordHit(24);
          }
        }
      }

      // Inspect bullets directly spawned by the mob this frame (before split children fire in updateEnemyBullets)
      let spawnedThisFrame = 0;
      const frameAngles: number[] = [];
      const frameSpawns: Array<{ x: number; y: number; vx: number; vy: number }> = [];
      for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
        const b = world.enemyBullets[i];
        const isNowActive = b.active ? 1 : 0;
        if (isNowActive === 1 && prevBulletActive[i] === 0) {
          spawnedThisFrame += 1;
          stats.bulletsFired += 1;
          const spd = Math.hypot(b.baseVx, b.baseVy);
          stats.speedSum += spd;
          stats.speedSamples += 1;
          if (spd > stats.maxBaseBulletSpeed) stats.maxBaseBulletSpeed = spd;
          frameAngles.push(b.angle);
          frameSpawns.push({ x: b.x, y: b.y, vx: b.baseVx, vy: b.baseVy });
          if (b.waveAmp > 0) stats.sawWavyBullet = true;
          if ((b.splitCount ?? 0) > 0) stats.sawSplitBullet = true;
          if ((b.bouncesRemaining ?? 0) > 0) stats.sawRicochetDisc = true;
          if (frameJumpDist < 85) {
            const distFromMob = Math.hypot(b.x - mob.x, b.y - mob.y);
            if (distFromMob >= 65) stats.sawPhaseEcho = true;
            if (Math.abs(mob.vx) >= 280 && mob.y <= WORLD_H * 0.62) stats.sawDashSlash = true;
          }
        }
        prevBulletActive[i] = isNowActive;
      }
      if (spawnedThisFrame > stats.maxVolleySize) {
        stats.maxVolleySize = spawnedThisFrame;
      }
      // Detect scissor/crossing volleys (2+ laterally separated bullets converging inward)
      if (frameSpawns.length >= 2) {
        let foundCrossing = false;
        for (let aIdx = 0; aIdx < frameSpawns.length && !foundCrossing; aIdx += 1) {
          for (let bIdx = aIdx + 1; bIdx < frameSpawns.length; bIdx += 1) {
            const a = frameSpawns[aIdx];
            const b = frameSpawns[bIdx];
            const sep = Math.hypot(a.x - b.x, a.y - b.y);
            if (sep >= 28) {
              const relX = b.x - a.x;
              const relY = b.y - a.y;
              const relVx = b.vx - a.vx;
              const relVy = b.vy - a.vy;
              if (relX * relVx + relY * relVy < -120) {
                stats.sawCrossingVolley = true;
                foundCrossing = true;
                break;
              }
            }
          }
        }
      }
      if (frameAngles.length >= 6) {
        const sorted = [...frameAngles].map((a) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)).sort((a, b) => a - b);
        let maxGap = 0;
        for (let k = 0; k < sorted.length; k += 1) {
          const next = k + 1 < sorted.length ? sorted[k + 1] : sorted[0] + Math.PI * 2;
          maxGap = Math.max(maxGap, next - sorted[k]);
        }
        if (Math.PI * 2 - maxGap >= Math.PI * 1.35) {
          stats.sawRadialNova = true;
        }
      }

      if (world.webSlowZones.length > 0) stats.sawWebSlow = true;
      if (world.lavaFissures.length > 0) stats.sawLavaFissure = true;
      if (world.activeHooks.length > 0) stats.sawClawHook = true;
      if (world.prismTripwires.length > 0) stats.sawPrismTripwire = true;
      if (world.haloMines.length > 0) stats.sawHaloMine = true;
      if ((mob.bastionShieldHalfArc ?? 0) > 0) stats.sawDirectionalShield = true;
      for (const s of world.runeSeals) {
        if (s.isVoidWell) stats.sawVoidWell = true;
        else stats.sawRuneSeal = true;
      }

      updateWebSlowZones(world, dt);
      updateEnemyBullets(world, dt, recordHit);
      updateLavaFissures(world, dt, recordHit);
      updateRuneSeals(world, dt, recordHit);
      updateEnemyHooks(world, dt, recordHit);
      updatePrismTripwires(world, dt, recordHit);
      updateHaloMines(world, dt, recordHit);
      updatePrismPylons(world, dt, recordHit);

      // Sync prevBulletActive after updateEnemyBullets so split children aren't miscounted as direct mob volleys next frame
      // Also inspect split/spawned bullet base speeds so fast split fragments cannot escape speed auditing.
      for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
        const b = world.enemyBullets[i];
        const isActive = b.active ? 1 : 0;
        if (isActive === 1) {
          const spd = Math.hypot(b.baseVx, b.baseVy);
          if (spd > stats.maxBaseBulletSpeed) stats.maxBaseBulletSpeed = spd;
        }
        prevBulletActive[i] = isActive;
      }
    }

    return stats;
  } finally {
    restore();
  }
}

function testMinibossDeathCleanup(handler: EnemyArchetypeHandler): boolean {
  if (!handler.dealsBodyCollisionDamage || handler.isSwarmUnit) return true;
  const world = createInitialWorldState();
  const level = getMobAreaLevel(handler.kind);
  const mob = spawnMobIntoWorld(world, handler, level, false, true);
  const ctx = makeBehaviorCtx(world, level);
  // Seed one active bullet to verify miniboss death clears bullets
  world.enemyBullets[0].active = true;
  world.enemyBullets[0].x = WORLD_W * 0.5;
  world.enemyBullets[0].y = WORLD_H * 0.5;
  world.activeEnemyBulletCount = 1;
  const handled = handler.onDeath ? handler.onDeath(mob, ctx) : false;
  return Boolean(handled && world.bossesDefeated >= 1 && world.activeEnemyBulletCount === 0);
}

function classifyMovement(handler: EnemyArchetypeHandler, normal: MobSimStats): MovementClass {
  if (!handler.dealsBodyCollisionDamage) return 'drift_escape';
  if (handler.kind === 'void_mite') return 'swarm_dive';
  if (handler.kind === 'void_locust') return 'swarm_ribbon';
  if (normal.sawBlink) return 'blink_flank';
  if (normal.sawLungeDive || normal.maxY > WORLD_H * 0.62) return 'chase_lunge';
  const idleFrac = normal.totalFrames > 0 ? normal.lowSpeedFrames / normal.totalFrames : 0;
  const spanX = normal.maxX - normal.minX;
  const spanY = normal.maxY - normal.minY;
  // Vertical ceiling-drop & reel ambushers (high vertical speed & Y travel in upper-mid arena)
  if (normal.maxVy >= 220 && spanY >= 95) return 'silk_rappel';
  // High-speed sideways dash-riposte duelists in upper-mid arena
  if (normal.maxVx >= 340 && spanX >= 180) return 'lateral_dash';
  // Smooth wide 2D elliptical orbital stalkers
  if (spanX >= 220 && spanY >= 70 && normal.maxSpeed < 340) return 'orbit_stalk';
  // Hover-perch units spend a meaningful fraction parked at targetX/Y (especially while aiming)
  if (idleFrac >= 0.32) return 'perch';
  // Steady slow horizontal wall-to-wall cruisers (low Y variance, low cap)
  if (spanX >= 220 && spanY <= 24 && normal.maxSpeed <= 105) return 'cruise';
  // Active lateral weaving / sweeping strafers
  if (spanX >= 140 && normal.maxSpeed > 105) return 'sine_weave';
  return 'perch';
}

function deriveAttackTags(
  handler: EnemyArchetypeHandler,
  normal: MobSimStats,
  elite: MobSimStats,
  miniboss: MobSimStats
): string[] {
  if (!handler.dealsBodyCollisionDamage) return ['non_combat_loot'];
  const tags: string[] = [];
  const avgSpd = normal.speedSamples > 0 ? normal.speedSum / normal.speedSamples : 0;

  if (handler.kind === 'void_mite') tags.push('swarm_flank_dive');
  if (handler.kind === 'void_locust') tags.push('swarm_ribbon_spore');
  if (normal.sawBlink) tags.push('blink_ambush');
  if (normal.sawLungeDive) tags.push('melee_lunge');
  if (normal.sawPhaseEcho) tags.push('phase_echo');
  if (normal.sawDashSlash) tags.push('dash_slash');
  if (normal.sawWavyBullet) tags.push('wavy_ribbon');
  if (normal.sawSplitBullet) tags.push('split_orb');
  if (normal.sawRadialNova) tags.push('radial_nova');
  if (normal.sawBurstStream) tags.push('burst_stream');
  if (normal.sawCrossingVolley) tags.push('crossing_scythe');

  if (
    normal.bulletsFired > 0 &&
    !normal.sawWavyBullet &&
    !normal.sawSplitBullet &&
    !normal.sawCrossingVolley
  ) {
    if (normal.sawSightlineTelegraph && avgSpd >= 360) {
      tags.push('sightline_snipe');
    } else if (normal.maxVolleySize >= 3) {
      tags.push('spread_fan');
    } else if (!normal.sawLungeDive && !normal.sawBurstStream && !normal.sawDashSlash) {
      tags.push('aimed_burst');
    }
  } else if (normal.sawSightlineTelegraph && avgSpd >= 260 && !normal.sawBurstStream) {
    tags.push('sightline_lock');
  }

  if (normal.sawWebSlow || elite.sawWebSlow) tags.push('web_slow');
  if (normal.sawLavaFissure || elite.sawLavaFissure) tags.push('lava_fissure');
  if (normal.sawRuneSeal || elite.sawRuneSeal) tags.push('rune_seal');
  if (normal.sawVoidWell || elite.sawVoidWell) tags.push('void_well');
  if (normal.sawClawHook || elite.sawClawHook || miniboss.sawClawHook) tags.push('claw_hook');
  if (normal.sawPrismTripwire || elite.sawPrismTripwire) tags.push('prism_tripwire');
  if (normal.sawHaloMine || elite.sawHaloMine) tags.push('halo_mine');
  if (normal.sawRicochetDisc || elite.sawRicochetDisc) tags.push('ricochet_disc');
  if (normal.sawDirectionalShield || elite.sawDirectionalShield) tags.push('directional_shield');

  return tags;
}

function estimateSimDifficulty(
  isCombat: boolean,
  normalStat: MobSimStats,
  normalStrafe: MobSimStats,
  tags: string[]
): 'D' | 'C' | 'B' | 'A' | 'S' {
  if (!isCombat) return 'D';
  // Combine stationary hits, moving-target pressure, and crowd-control/disruption tags
  const ccBonus =
    (tags.includes('claw_hook') ? 2.2 : 0) +
    (tags.includes('web_slow') ? 1.5 : 0) +
    (tags.includes('void_well') ? 1.8 : 0) +
    (tags.includes('rune_seal') ? 1.4 : 0) +
    (tags.includes('lava_fissure') ? 1.4 : 0) +
    (tags.includes('prism_tripwire') ? 1.6 : 0) +
    (tags.includes('halo_mine') ? 1.5 : 0) +
    (tags.includes('directional_shield') ? 1.4 : 0) +
    (tags.includes('ricochet_disc') ? 1.2 : 0) +
    (tags.includes('blink_ambush') ? 1.3 : 0) +
    (tags.includes('phase_echo') ? 1.3 : 0) +
    (tags.includes('dash_slash') ? 1.1 : 0) +
    (tags.includes('melee_lunge') ? 1.2 : 0);
  const pressureScore = normalStat.totalHits * 0.45 + normalStrafe.totalHits * 1.15 + ccBonus;
  if (pressureScore >= 7.5) return 'A';
  if (pressureScore >= 4.2) return 'B';
  return 'C';
}

function main(): void {
  const strictUniqueness = process.argv.includes('--strict-uniqueness');
  const mobHandlers = Object.values(ENEMY_ARCHETYPES).filter((h) => !h.isBoss);

  const fingerprints: MobFingerprint[] = [];

  for (let idx = 0; idx < mobHandlers.length; idx += 1) {
    const handler = mobHandlers[idx];
    const baseSeed = 7001 + idx * 97;

    const normalStat = runMobScenario(handler, {
      isElite: false,
      isMiniboss: false,
      playerMode: 'stationary',
      durationSec: 14,
      seed: baseSeed,
    });
    const normalStrafe = runMobScenario(handler, {
      isElite: false,
      isMiniboss: false,
      playerMode: 'sineStrafe',
      durationSec: 14,
      seed: baseSeed + 1,
    });
    const normalStraight = runMobScenario(handler, {
      isElite: false,
      isMiniboss: false,
      playerMode: 'straightStrafe',
      durationSec: 14,
      seed: baseSeed + 5,
    });
    const eliteStat = runMobScenario(handler, {
      isElite: true,
      isMiniboss: false,
      playerMode: 'stationary',
      durationSec: 14,
      seed: baseSeed + 2,
    });
    const miniStat = runMobScenario(handler, {
      isElite: false,
      isMiniboss: true,
      playerMode: 'stationary',
      durationSec: 14,
      seed: baseSeed + 3,
    });
    const miniStrafe = runMobScenario(handler, {
      isElite: false,
      isMiniboss: true,
      playerMode: 'sineStrafe',
      durationSec: 14,
      seed: baseSeed + 4,
    });
    const lv55T2 = runMobScenario(handler, {
      isElite: false,
      isMiniboss: false,
      isTier2: true,
      levelOverride: 55,
      playerMode: 'stationary',
      durationSec: 10,
      seed: baseSeed + 6,
    });
    const lv55Mini = runMobScenario(handler, {
      isElite: false,
      isMiniboss: true,
      isTier2: true,
      levelOverride: 55,
      playerMode: 'stationary',
      durationSec: 10,
      seed: baseSeed + 7,
    });

    const movement = classifyMovement(handler, normalStat);
    const attackTags = deriveAttackTags(handler, normalStat, eliteStat, miniStat);
    const avgBulletSpeed =
      normalStat.speedSamples > 0 ? Math.round(normalStat.speedSum / normalStat.speedSamples) : 0;
    const maxBulletSpeedOrigin = Math.round(
      Math.max(
        normalStat.maxBaseBulletSpeed,
        eliteStat.maxBaseBulletSpeed,
        miniStat.maxBaseBulletSpeed
      )
    );
    const maxBulletSpeedLv55 = Math.round(
      Math.max(lv55T2.maxBaseBulletSpeed, lv55Mini.maxBaseBulletSpeed)
    );
    const speedBucket =
      avgBulletSpeed === 0
        ? 'spd_none'
        : avgBulletSpeed >= 360
          ? 'spd_fast'
          : avgBulletSpeed >= 220
            ? 'spd_med'
            : 'spd_slow';

    const featureTokens = new Set<string>([`move:${movement}`, speedBucket, ...attackTags]);
    const simDifficultyTier = estimateSimDifficulty(
      handler.dealsBodyCollisionDamage,
      normalStat,
      normalStrafe,
      attackTags
    );

    fingerprints.push({
      kind: handler.kind,
      originAct: getMobOriginAct(handler.kind),
      isCombat: handler.dealsBodyCollisionDamage,
      movement,
      attackTags,
      avgBulletSpeed,
      maxBulletSpeedOrigin,
      maxBulletSpeedLv55,
      maxVolleyNormal: normalStat.maxVolleySize,
      maxVolleyMiniboss: miniStat.maxVolleySize,
      stationaryHitsNormal: normalStat.totalHits,
      strafingHitsNormal: normalStrafe.totalHits,
      straightStrafeHitsNormal: normalStraight.totalHits,
      stationaryHitsMiniboss: miniStat.totalHits,
      strafingHitsMiniboss: miniStrafe.totalHits,
      simDifficultyTier,
      minibossDeathClean: testMinibossDeathCleanup(handler),
      sawNaN:
        normalStat.sawNaN ||
        normalStraight.sawNaN ||
        eliteStat.sawNaN ||
        miniStat.sawNaN ||
        lv55T2.sawNaN ||
        lv55Mini.sawNaN,
      featureTokens,
    });
  }

  // Compute pairwise Jaccard similarity across combat mobs
  const combatFps = fingerprints.filter((f) => f.isCombat);
  const overlaps: OverlapPair[] = [];
  for (let i = 0; i < combatFps.length; i += 1) {
    for (let j = i + 1; j < combatFps.length; j += 1) {
      const a = combatFps[i];
      const b = combatFps[j];
      const shared = Array.from(a.featureTokens).filter((t) => b.featureTokens.has(t));
      const unionSize = new Set([...a.featureTokens, ...b.featureTokens]).size;
      const similarity = unionSize > 0 ? shared.length / unionSize : 0;
      if (similarity >= 0.65) {
        overlaps.push({
          a: a.kind,
          b: b.kind,
          similarity,
          shared,
          uniqueA: Array.from(a.featureTokens).filter((t) => !b.featureTokens.has(t)),
          uniqueB: Array.from(b.featureTokens).filter((t) => !a.featureTokens.has(t)),
        });
      }
    }
  }
  overlaps.sort((x, y) => y.similarity - x.similarity);

  console.log('\n============================================================================');
  console.log('WINGHOUND AUTOMATED MOB ROSTER FINGERPRINT & QUALITY AUDIT');
  console.log('============================================================================');
  console.log(
    `Discovered ${fingerprints.length} non-boss archetypes (${combatFps.length} combat mobs + ${fingerprints.length - combatFps.length} utility)`
  );
  console.log('');
  console.log(
    '| Mob Archetype      | Origin       | Movement    | AvgSpd | Norm(St/Sn/Ln)  | Mini(Stat/Strf) | SimTier | Attack Fingerprint |'
  );
  console.log(
    '| ------------------ | ------------ | ----------- | ------ | --------------- | --------------- | ------- | ------------------ |'
  );
  for (const fp of fingerprints) {
    console.log(
      `| ${fp.kind.padEnd(18)} | ${fp.originAct.padEnd(12)} | ${fp.movement.padEnd(11)} | ${String(fp.avgBulletSpeed).padStart(6)} | ${`${fp.stationaryHitsNormal}/${fp.strafingHitsNormal}/${fp.straightStrafeHitsNormal}`.padStart(15)} | ${`${fp.stationaryHitsMiniboss}/${fp.strafingHitsMiniboss}`.padStart(15)} | ${fp.simDifficultyTier.padStart(4).padEnd(7)} | ${fp.attackTags.join(', ')} |`
    );
  }

  console.log('\n--- Cross-Mob Mechanical Overlap Report (Jaccard >= 0.65) ---');
  if (overlaps.length === 0) {
    console.log('  [PASS] Zero high-overlap mob pairs detected!');
  } else {
    for (const ov of overlaps) {
      const severity = ov.similarity >= 0.8 ? 'HIGH OVERLAP' : 'MODERATE OVERLAP';
      console.log(
        `  [${severity}] ${ov.a} <-> ${ov.b} (${Math.round(ov.similarity * 100)}% shared: ${ov.shared.join(', ')})`
      );
      if (ov.uniqueA.length > 0 || ov.uniqueB.length > 0) {
        console.log(
          `      Diffs -> ${ov.a}: [${ov.uniqueA.join(', ') || 'none'}] | ${ov.b}: [${ov.uniqueB.join(', ') || 'none'}]`
        );
      }
    }
  }

  // Revised Attack-Mechanic Similarity & Split-Bullet Saturation Report
  // Explicitly collapses fragment-count variations (e.g., splitting into 5 vs 3 bullets) into one shared
  // `split_bullet_family` mechanic so movement/speed differences do not mask projectile-mechanic overuse.
  const splitUsersNormal = combatFps.filter((f) => f.attackTags.includes('split_orb'));
  const t2SplitBonusUsers: string[] = ['spider_weaver (T2)', 'boss_arachne (T2)', 'eldritch_mawcat (Miniboss)'];
  console.log('\n--- Revised Attack-Mechanic Similarity: Split-Bullet Family Saturation ---');
  console.log(
    `  Rule: Spawning 5 vs 3 (or 4 vs 6) split fragments is the SAME core mechanic ('split_bullet_family'), NOT a distinct attack.`
  );
  console.log(
    `  T1 Normal Split-Bullet Archetypes (${splitUsersNormal.length}/${combatFps.length} combat mobs): ${splitUsersNormal.map((f) => `${f.kind} [${f.originAct}]`).join(', ')}`
  );
  console.log(
    `  Additional Miniboss/T2 Split-Bullet Users: ${t2SplitBonusUsers.join(', ')}`
  );
  for (let i = 0; i < splitUsersNormal.length; i += 1) {
    for (let j = i + 1; j < splitUsersNormal.length; j += 1) {
      const a = splitUsersNormal[i];
      const b = splitUsersNormal[j];
      const aAtk = new Set(a.attackTags.map((t) => (t === 'split_orb' ? 'split_bullet_family' : t)));
      const bAtk = new Set(b.attackTags.map((t) => (t === 'split_orb' ? 'split_bullet_family' : t)));
      const sharedAtk = Array.from(aAtk).filter((t) => bAtk.has(t));
      const unionAtk = new Set([...aAtk, ...bAtk]).size;
      const atkSim = unionAtk > 0 ? Math.round((sharedAtk.length / unionAtk) * 100) : 0;
      console.log(
        `  [SPLIT-FAMILY] ${a.kind} <-> ${b.kind} | Attack-Only Similarity: ${atkSim}% (shared: ${sharedAtk.join(', ')}) | Differentiators: ${a.kind}=[${Array.from(aAtk).filter((t) => !bAtk.has(t)).join(', ') || 'movement only'}] vs ${b.kind}=[${Array.from(bAtk).filter((t) => !aAtk.has(t)).join(', ') || 'movement only'}]`
      );
    }
  }
  console.log(
    '  [WORKSHOP QUEUED] See BACKLOG.md -> "Enemy Roster Mechanic Differentiation Workshop" for non-splitting replacement/differentiation levers.'
  );

  // Hard invariant checks
  const failures: string[] = [];
  const notes: string[] = [];
  for (const fp of fingerprints) {
    if (fp.sawNaN) {
      failures.push(`${fp.kind}: NaN coordinates detected during simulation`);
    }
    if (fp.isCombat && fp.stationaryHitsNormal + fp.strafingHitsNormal + fp.straightStrafeHitsNormal === 0) {
      failures.push(`${fp.kind}: 0 hits against stationary, sine-strafe, and straight-strafe player in 14s`);
    } else if (fp.isCombat && fp.stationaryHitsNormal === 0) {
      notes.push(`${fp.kind}: 0 stationary center hits (fork/crossing gap; hits moving player ${fp.strafingHitsNormal}/${fp.straightStrafeHitsNormal}x)`);
    }
    if (fp.isCombat && !fp.minibossDeathClean) {
      failures.push(`${fp.kind}: miniboss onDeath did not register boss kill & clear bullets`);
    }
  }

  // Per-Act Straight-Line Horizontal Strafe Gate: every Act must have >= 1 combat mob punishing straight-line gliding (>= 2 hits)
  const REQUIRED_ACTS = ['Act 1', 'Act 2', 'Act 3', 'Act 4', 'Endless Dark', 'Eternal Light'];
  console.log('\n--- Straight-Line Strafe Punisher Coverage (Per-Act Gate: >= 1 mob with >= 2 hits) ---');
  for (const act of REQUIRED_ACTS) {
    const actMobs = combatFps.filter((f) => f.originAct === act);
    const punishers = actMobs.filter((f) => f.straightStrafeHitsNormal >= 2);
    if (punishers.length === 0) {
      failures.push(`${act}: 0 combat mobs scored >= 2 hits against straight-line horizontal strafing`);
      console.log(`  [FAIL] ${act}: no mob reached >= 2 straight-line strafe hits`);
    } else {
      console.log(
        `  [PASS] ${act}: ${punishers.map((p) => `${p.kind}(${p.straightStrafeHitsNormal})`).join(', ')}`
      );
    }
  }

  // High-Level (Lv 55) Projectile Speed Envelope Gate: prevents uncapped e.level speed bugs in Endless Dark/Bounties
  const MAX_EFFECTIVE_BULLET_SPEED = 520; // ~1.70x normal player speed (306 px/s)
  console.log(`\n--- High-Level (Lv 55) Projectile Speed Envelope Gate (Cap <= ${MAX_EFFECTIVE_BULLET_SPEED} px/s) ---`);
  const speedBreaches = combatFps.filter(
    (f) => f.maxBulletSpeedOrigin > MAX_EFFECTIVE_BULLET_SPEED || f.maxBulletSpeedLv55 > MAX_EFFECTIVE_BULLET_SPEED
  );
  const fastestMobs = [...combatFps]
    .sort((a, b) => b.maxBulletSpeedLv55 - a.maxBulletSpeedLv55)
    .slice(0, 5);
  console.log(
    `  Top Lv55 Speeds: ${fastestMobs.map((m) => `${m.kind}(${m.maxBulletSpeedLv55} px/s)`).join(', ')}`
  );
  if (speedBreaches.length === 0) {
    console.log(`  [PASS] All ${combatFps.length} combat mobs stay <= ${MAX_EFFECTIVE_BULLET_SPEED} px/s at Origin & Lv 55.`);
  } else {
    for (const m of speedBreaches) {
      const msg = `${m.kind}: projectile speed breach (Origin=${m.maxBulletSpeedOrigin} px/s, Lv55=${m.maxBulletSpeedLv55} px/s > ${MAX_EFFECTIVE_BULLET_SPEED} px/s)`;
      failures.push(msg);
      console.log(`  [FAIL] ${msg}`);
    }
  }

  const highOverlaps = overlaps.filter((o) => o.similarity >= 0.8);
  if (strictUniqueness && highOverlaps.length > 0) {
    for (const ov of highOverlaps) {
      failures.push(`strict-uniqueness: ${ov.a} <-> ${ov.b} (${Math.round(ov.similarity * 100)}% overlap)`);
    }
  }

  if (notes.length > 0) {
    console.log('\n--- Threat Coverage Notes ---');
    for (const n of notes) console.log(`  [NOTE] ${n}`);
  }

  console.log('\n--- Hard Audit Gates ---');
  if (failures.length === 0) {
    console.log(
      `  [PASS] All ${fingerprints.length} mobs passed stability, Lv55 speed-cap, anti-strafe per-act coverage, and miniboss cleanup gates.`
    );
    if (highOverlaps.length > 0) {
      console.log(
        `  [WARN] ${highOverlaps.length} high-overlap mob pair(s) flagged for future differentiation (pass --strict-uniqueness to fail on overlaps).`
      );
    }
    process.exit(0);
  } else {
    for (const f of failures) {
      console.log(`  [FAIL] ${f}`);
    }
    process.exit(1);
  }
}

main();
