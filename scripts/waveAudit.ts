import { BIOME_ACT_REGISTRY, DEFAULT_BIOME_ACT } from '../src/game/biomes';
import {
  buildDevBTierKitForAct,
  buildDevBTierKitForDarkDepth,
  getEndlessDarkStageConfig,
  getEndlessDarkStratum,
  getStageConfig,
  StageConfig,
} from '../src/game/campaign';
import { compileCastPlan } from '../src/game/chainCompiler';
import { compileDefenseProfile } from '../src/game/defenseCompiler';
import { ENEMY_ARCHETYPES, EnemyBehaviorContext } from '../src/game/enemyRegistry';
import {
  updateEnemyBullets,
  updateEnemyHooks,
  updateLavaFissures,
  updateRuneSeals,
  updateWebSlowZones,
} from '../src/game/engine/hazardsSystem';
import {
  countAliveRegularWaveEnemies,
  getDynamicSpawnRateMult,
  getWaveMobCadenceRelax,
} from '../src/game/engine/wavePacing';
import {
  clearWorldPools,
  createInitialWorldState,
  ENEMY_BULLET_CAP,
  ENEMY_BULLET_RADII,
  EnemyKind,
  EnemyUnit,
  EngineWorldState,
  PLAYER_BODY_CONTACT_RADIUS,
  PLAYER_HITBOX_RADIUS,
  rebuildEnemySpatialGrid,
  SpawnEdge,
  WORLD_H,
  WORLD_W,
} from '../src/game/engineState';
import {
  emitCastNode,
  updateFireZonesAndStatus,
  updatePlayerBullets,
} from '../src/game/ordnanceCombat';
import { getCanonicalEnemyHp, getEnemyLevel, rollEnemyArmor } from '../src/game/progression';
import type { CastNode, CastPlan } from '../src/game/types';

// ==================== DETERMINISTIC PRNG ====================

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

// ==================== BUILD SCALING HELPERS ====================

function scaleCastNodeDamage(node: CastNode, mult: number): CastNode {
  return {
    ...node,
    damage: Math.max(1, Math.round(node.damage * mult)),
    triggers: node.triggers.map((t) => ({
      ...t,
      payload: scaleCastNodeDamage(t.payload, mult),
    })),
  };
}

function scaleCastPlan(plan: CastPlan, dmgMult: number, rateMult: number): CastPlan {
  return {
    ...plan,
    blocks: plan.blocks.map((b) => scaleCastNodeDamage(b, dmgMult)),
    fireInterval: Math.max(0.11, plan.fireInterval / rateMult),
  };
}

// ==================== HEADLESS NORMAL-WAVE SIMULATOR ====================

interface WaveSimResult {
  stageId: string;
  stageLabel: string;
  tier: 'B-Tier' | 'A/S-Tier';
  normalWaves: number;
  peakEnemyBullets: number;
  avgEnemyBullets: number;
  totalWaveSec: number;
  hitsTaken: number;
  mobsKilled: number;
  sawNaN: boolean;
}

function simulateNormalWaves(
  stage: StageConfig,
  tier: 'B-Tier' | 'A/S-Tier',
  seed: number
): WaveSimResult {
  const restore = installSeededRandom(seed);
  try {
    const world: EngineWorldState = createInitialWorldState();
    const biome = BIOME_ACT_REGISTRY[stage.biomeId] ?? DEFAULT_BIOME_ACT;
    const kit = stage.isEndlessDark
      ? buildDevBTierKitForDarkDepth(stage.endlessDepth ?? 1)
      : buildDevBTierKitForAct(stage.actNumber);

    const weapon = kit.weapons.find((w) => w.id === kit.equippedWeaponId) ?? kit.weapons[0];
    const basePlan = compileCastPlan(weapon, kit.openSlots);
    const castPlan = tier === 'A/S-Tier' ? scaleCastPlan(basePlan, 1.55, 1.18) : basePlan;
    const defenseProfile = compileDefenseProfile(kit.defenseGrid, kit.equippedRelics);

    clearWorldPools(world);
    world.activeStage = stage;
    world.biomeRegularKinds = biome.regularEnemyKinds;
    world.totalStageWaves = stage.totalWaves;
    world.castPlan = castPlan;
    world.defenseProfile = defenseProfile;
    world.enemies = [];

    const p = world.player;
    p.x = WORLD_W * 0.5;
    p.y = WORLD_H * 0.8;
    p.maxHp = defenseProfile.maxHull;
    p.hp = defenseProfile.maxHull;
    p.maxShield = defenseProfile.maxShield;
    p.shield = defenseProfile.maxShield;
    p.fireTimer = 0.08;
    p.castBlockCursor = 0;

    const normalWaveCount = Math.max(1, stage.totalWaves - 1);
    let peakEnemyBullets = 0;
    let bulletSamplesSum = 0;
    let totalFrames = 0;
    let hitsTaken = 0;
    let mobsKilled = 0;
    let sawNaN = false;
    let simTime = 0;

    const spawnMob = (
      kind: EnemyKind,
      isElite: boolean,
      edge: SpawnEdge,
      isTier2: boolean,
      forcedPos?: { x: number; y: number }
    ) => {
      const handler = ENEMY_ARCHETYPES[kind];
      const level = getEnemyLevel(stage.areaLevel, isElite, false);
      const hp = getCanonicalEnemyHp(kind, level, isElite, false, isTier2);
      const maxArmor = rollEnemyArmor(kind, level, isElite, false, hp);
      const init = handler.initSpawn({ world, edge, forcedPos });
      const unit: EnemyUnit = {
        id: world.nextEnemyId++,
        kind,
        radius: handler.getRadius(isElite, false),
        hp,
        maxHp: hp,
        armor: maxArmor,
        maxArmor,
        armorBrokenTimer: 0,
        level,
        scoreValue: handler.getScoreValue(isElite, false),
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
        isElite,
        isMiniboss: false,
        isTier2,
        dropChance: 0,
        telegraphTimer: 0,
        telegraphAngle: Math.PI / 2,
        ...init,
      };
      world.enemies.push(unit);
    };

    const recordPlayerHit = () => {
      if (p.invulnTimer <= 0) {
        hitsTaken += 1;
        p.invulnTimer = 0.55;
      }
    };

    const behaviorCtx: EnemyBehaviorContext = {
      world,
      spawnEnemy: (kind, isElite = false, edge = 'top', forcedPos) =>
        spawnMob(kind, Boolean(isElite), edge, false, forcedPos),
      spawnPhysicalLoot: () => {},
    };

    const dt = 1 / 60;
    const isEarlyAct1 = !stage.isEndlessDark && stage.actNumber === 1 && stage.stageIndex <= 2;
    const waveCadenceRelax = getWaveMobCadenceRelax(stage, false);

    for (let waveNum = 1; waveNum <= normalWaveCount; waveNum += 1) {
      world.wave = waveNum;
      world.enemies = [];
      world.lavaFissures = [];
      world.runeSeals = [];
      world.webSlowZones = [];
      world.activeHooks = [];
      for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
        world.enemyBullets[i].active = false;
      }
      world.activeEnemyBulletCount = 0;

      const baseCount = biome.getWaveBaseCount(waveNum, stage.isBossStage);
      const delayBase = biome.getWaveBaseDelay(waveNum, stage.isBossStage);
      const stageDensityBonus = stage.stageIndex >= 3 ? 1 : 0;
      const earlyActTrim = isEarlyAct1 ? -1 : 0;
      const earlyActDelayMult = isEarlyAct1 ? 1.15 : 1.0;
      const stageDelayMult = 1 - stageDensityBonus * 0.025;
      const scaledCount = Math.min(24, Math.max(4, baseCount + stageDensityBonus + earlyActTrim));
      const scaledDelay = Math.max(0.32, delayBase * stageDelayMult * earlyActDelayMult);

      const darkStratum =
        stage.isEndlessDark && stage.endlessDepth
          ? getEndlessDarkStratum(stage.endlessDepth)
          : null;
      const fixedT2Pack = stage.tier2PackKinds ?? [];
      const canSpawnTier2 = Boolean(
        stage.isEndlessDark &&
          darkStratum &&
          darkStratum.t2MixRatio > 0 &&
          fixedT2Pack.length > 0
      );
      const t2Stride = darkStratum && darkStratum.t2MixRatio >= 0.45 ? 2 : 3;
      let t2PackCursor = waveNum % Math.max(1, fixedT2Pack.length);

      const queue: Array<{ kind: EnemyKind; delay: number; isElite: boolean; edge: SpawnEdge; isTier2: boolean }> = [];
      for (let i = 0; i < scaledCount; i += 1) {
        let kind: EnemyKind;
        let isTier2 = false;
        if (canSpawnTier2 && (i + waveNum) % t2Stride === 1) {
          kind = fixedT2Pack[t2PackCursor % fixedT2Pack.length];
          t2PackCursor += 1;
          isTier2 = true;
        } else if (stage.isEndlessDark && (stage.endlessDepth ?? 0) >= 11) {
          const depth = stage.endlessDepth ?? 11;
          const eldritchPool: EnemyKind[] =
            depth >= 21
              ? ['void_sphynx', 'void_maine_coon', 'void_tuxedo', 'eldritch_mawcat', 'eldritch_ocular']
              : ['void_sphynx', 'void_maine_coon', 'void_tuxedo', 'eldritch_mawcat'];
          if (stage.emphasisEnemyKind && Math.random() < 0.44) {
            kind = stage.emphasisEnemyKind;
          } else if (depth >= 21 && Math.random() < 0.44) {
            kind = Math.random() < 0.52 ? 'eldritch_mawcat' : 'eldritch_ocular';
          } else if (depth >= 11 && Math.random() < 0.34) {
            kind = 'eldritch_mawcat';
          } else {
            kind = eldritchPool[Math.floor(Math.random() * eldritchPool.length)];
          }
        } else {
          kind = biome.pickWaveEnemyKind(waveNum, stage.emphasisEnemyKind);
        }
        const isElite =
          stage.areaLevel >= 3 &&
          i === scaledCount - 1 &&
          (waveNum >= 2 || stage.stageIndex >= 3);
        queue.push({
          kind,
          delay: i === 0 ? 0.5 : scaledDelay,
          isElite,
          edge: 'top',
          isTier2,
        });
      }

      let spawnTimer = 0.2;
      let waveElapsed = 0;

      while ((queue.length > 0 || world.enemies.length > 0) && waveElapsed < 48) {
        waveElapsed += dt;
        simTime += dt;
        world.totalTime += dt;
        totalFrames += 1;
        world.spawnsThisFrame = 0;
        if (world.mobTelegraphStaggerTimer > 0) {
          world.mobTelegraphStaggerTimer = Math.max(0, world.mobTelegraphStaggerTimer - dt);
        }
        if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);

        // Spawn queued mobs with cautious dynamic pacing when arena is crowded
        if (queue.length > 0) {
          const aliveRegular = countAliveRegularWaveEnemies(world.enemies);
          const spawnRateMult = getDynamicSpawnRateMult(aliveRegular, queue[0]);
          spawnTimer -= dt * spawnRateMult;
          if (spawnTimer <= 0) {
            const next = queue.shift()!;
            spawnMob(next.kind, next.isElite, next.edge, next.isTier2);
            spawnTimer = queue[0]?.delay ?? 0.5;
          }
        }

        // Evasive average human-like pilot movement (smooth strafing + nearby bullet dodge)
        let dodgeX = 0;
        let dodgeY = 0;
        for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
          const b = world.enemyBullets[i];
          if (!b.active) continue;
          const dx = p.x - b.x;
          const dy = p.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < 135) {
            const wgt = (135 - dist) / 135;
            dodgeX += (dx / dist) * wgt;
            dodgeY += (dy / dist) * wgt * 0.55;
          }
        }
        const desiredVx =
          dodgeX !== 0
            ? Math.max(-1, Math.min(1, dodgeX * 1.4)) * 270
            : Math.cos(simTime * 1.35) * 180;
        const desiredVy =
          dodgeY !== 0
            ? Math.max(-1, Math.min(1, dodgeY * 1.4)) * 210
            : (WORLD_H * 0.8 - p.y) * 2.2;
        const response = 1 - Math.exp(-9.5 * dt);
        p.vx += (desiredVx - p.vx) * response;
        p.vy += (desiredVy - p.vy) * response;
        p.x = Math.max(48, Math.min(WORLD_W - 48, p.x + p.vx * dt));
        p.y = Math.max(WORLD_H * 0.52, Math.min(WORLD_H - 42, p.y + p.vy * dt));

        // Aim at nearest enemy and fire cast plan
        let target: EnemyUnit | null = null;
        let bestDist = Infinity;
        for (const e of world.enemies) {
          if (e.hp <= 0) continue;
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < bestDist) {
            bestDist = d;
            target = e;
          }
        }
        if (target) {
          p.aimAngle = Math.atan2(target.y - p.y, target.x - p.x);
        } else {
          p.aimAngle = -Math.PI / 2;
        }
        p.fireTimer -= dt;
        if (p.fireTimer <= 0 && target && castPlan.blocks.length > 0) {
          const block = castPlan.blocks[p.castBlockCursor % castPlan.blocks.length];
          p.castBlockCursor = (p.castBlockCursor + 1) % castPlan.blocks.length;
          emitCastNode(world, block, p.x, p.y, p.aimAngle, 1, -1);
          p.fireTimer = castPlan.fireInterval;
        }

        // Update enemies with exact regular-wave cadence relax
        for (let eIdx = world.enemies.length - 1; eIdx >= 0; eIdx -= 1) {
          const e = world.enemies[eIdx];
          if (e.hp <= 0) continue;
          const handler = ENEMY_ARCHETYPES[e.kind];
          const prevBullets = world.activeEnemyBulletCount;
          e.stateTimer += dt;
          if (e.armorBrokenTimer > 0) e.armorBrokenTimer = Math.max(0, e.armorBrokenTimer - dt);
          const ang = Math.atan2(p.y - e.y, p.x - e.x);
          const canFire = e.y > 18 && e.x > 16 && e.x < WORLD_W - 16;
          world.activeEnemyUpdateKind = e.kind;
          const res = handler.update(e, behaviorCtx, dt, ang, canFire);
          world.activeEnemyUpdateKind = null;
          if (res === 'remove') {
            world.enemies.splice(eIdx, 1);
            continue;
          }
          if (world.activeEnemyBulletCount > prevBullets && !handler.isBoss && !e.isMiniboss && e.fireCooldown >= 0.45) {
            e.fireCooldown *= waveCadenceRelax;
          }
          if (Number.isNaN(e.x) || Number.isNaN(e.y)) sawNaN = true;
          // Body collision
          const dist = Math.hypot(e.x - p.x, e.y - p.y);
          if (handler.dealsBodyCollisionDamage && dist <= e.radius + PLAYER_BODY_CONTACT_RADIUS) {
            recordPlayerHit();
          }
        }

        rebuildEnemySpatialGrid(world);
        updatePlayerBullets(world, dt, (dead) => {
          mobsKilled += 1;
          dead.hp = 0;
        });
        updateFireZonesAndStatus(world, dt, (dead) => {
          mobsKilled += 1;
          dead.hp = 0;
        });
        world.enemies = world.enemies.filter((e) => e.hp > 0);

        updateWebSlowZones(world, dt);
        updateEnemyBullets(world, dt, recordPlayerHit);
        updateLavaFissures(world, dt, recordPlayerHit);
        updateRuneSeals(world, dt, recordPlayerHit);
        updateEnemyHooks(world, dt, recordPlayerHit);

        const liveBullets = world.activeEnemyBulletCount;
        if (liveBullets > peakEnemyBullets) peakEnemyBullets = liveBullets;
        bulletSamplesSum += liveBullets;
      }
    }

    return {
      stageId: stage.id,
      stageLabel: `${stage.code} ${stage.name}`,
      tier,
      normalWaves: normalWaveCount,
      peakEnemyBullets,
      avgEnemyBullets: totalFrames > 0 ? bulletSamplesSum / totalFrames : 0,
      totalWaveSec: simTime,
      hitsTaken,
      mobsKilled,
      sawNaN,
    };
  } finally {
    restore();
  }
}

function main(): void {
  const stages: StageConfig[] = [
    getStageConfig(1, 1),
    getStageConfig(1, 2),
    getStageConfig(2, 2),
    getStageConfig(3, 2),
    getStageConfig(4, 2),
    getEndlessDarkStageConfig(1),
    getEndlessDarkStageConfig(15),
    getEndlessDarkStageConfig(30),
  ];

  const rows: WaveSimResult[] = [];
  for (let idx = 0; idx < stages.length; idx += 1) {
    const stage = stages[idx];
    rows.push(simulateNormalWaves(stage, 'B-Tier', 5101 + idx * 31));
    rows.push(simulateNormalWaves(stage, 'A/S-Tier', 5101 + idx * 31));
  }

  console.log('\n============================================================================');
  console.log('WINGHOUND NORMAL-WAVE BULLET DENSITY & COMPOSITION AUDIT');
  console.log(`(Hitbox: Player r=${PLAYER_HITBOX_RADIUS}px | Standard Enemy Orb r=${ENEMY_BULLET_RADII.crimson_orb}px)`);
  console.log('============================================================================');
  console.log(
    '| Stage                    | Build    | Waves | Peak Bullets | Avg Bullets | Clear Time | Hits | Killed |'
  );
  console.log(
    '| ------------------------ | -------- | ----- | ------------ | ----------- | ---------- | ---- | ------ |'
  );

  const failures: string[] = [];
  for (const r of rows) {
    console.log(
      `| ${r.stageLabel.padEnd(24)} | ${r.tier.padEnd(8)} | ${String(r.normalWaves).padStart(5)} | ${String(r.peakEnemyBullets).padStart(12)} | ${r.avgEnemyBullets.toFixed(1).padStart(11)} | ${`${r.totalWaveSec.toFixed(1)}s`.padStart(10)} | ${String(r.hitsTaken).padStart(4)} | ${String(r.mobsKilled).padStart(6)} |`
    );
    if (r.sawNaN) {
      failures.push(`${r.stageId} (${r.tier}): NaN coordinates detected`);
    }
    if ((r.stageId === 'act1-1' || r.stageId === 'act1-2') && r.tier === 'B-Tier' && r.peakEnemyBullets > 42) {
      failures.push(`${r.stageId} B-Tier peak bullets ${r.peakEnemyBullets} exceeded early-game ceiling (42)`);
    }
  }

  console.log('');
  if (failures.length === 0) {
    console.log('[PASS] All normal-wave bullet ceilings and stability invariants passed.');
    process.exit(0);
  } else {
    for (const f of failures) console.log(`[FAIL] ${f}`);
    process.exit(1);
  }
}

main();
