import fs from 'fs';
import path from 'path';
import { evaluateBuildForAct, evaluateCastPlan } from '../src/game/balanceAnalyzer';
import { BIOME_ACT_REGISTRY, DEFAULT_BIOME_ACT } from '../src/game/biomes';
import {
  buildDevBTierKitForAct,
  getActConfig,
  getUnlockedModuleIdsForAct,
  pickDropCategoryForBias,
  resolveModuleDroughtKind,
  StageConfig,
} from '../src/game/campaign';
import {
  createModuleItem,
  createWeaponItem,
  MODULE_BLUEPRINTS,
  rollModuleDrop,
  rollWeaponDrop,
} from '../src/game/catalog';
import { compileCastPlan } from '../src/game/chainCompiler';
import {
  createEmptyDefenseState,
  createPowerCubeItem,
  rollPowerCubeDrop,
  rollRelicDrop,
} from '../src/game/defenseCatalog';
import {
  AEGIS_FUSE_COOLDOWN_SEC,
  compileDefenseProfile,
  computeEvadeChance,
  computeShieldAndHullHit,
  CORE_MANTLE_BLAST_RADIUS,
  CORE_MANTLE_COOLDOWN_SEC,
  getScaledEnemyAttack,
  HEAVY_HIT_RAW_THRESHOLD,
  SILK_SCARF_COOLDOWN_SEC,
  SOUL_SHARD_KILL_ICD_SEC,
  stepEvasionEntropy,
} from '../src/game/defenseCompiler';
import { ENEMY_ARCHETYPES, EnemyBehaviorContext } from '../src/game/enemyRegistry';
import {
  clearEnemyBulletsNear,
  clearWorldPools,
  createInitialWorldState,
  ENEMY_BULLET_CAP,
  ENEMY_BULLET_RADII,
  EnemyKind,
  EnemyUnit,
  EngineWorldState,
  formatEnemyBulletSource,
  PLAYER_HITBOX_RADIUS,
  rebuildEnemySpatialGrid,
  spawnEnemyBullet,
  SpawnEdge,
  WORLD_H,
  WORLD_W,
} from '../src/game/engineState';
import {
  emitCastNode,
  updateFireZonesAndStatus,
  updatePlayerBullets,
} from '../src/game/ordnanceCombat';
import { isActBossKind } from '../src/game/radioChatter';
import {
  computeStageAnomalyFlags,
  formatPlaytestSummaryMarkdown,
  PilotProfileId,
  PlaytestStageRecord,
} from '../src/game/playtestTypes';
import {
  getCanonicalEnemyHp,
  rollEnemyArmor,
  getEnemyLevel,
  getStageDropDiminishingMult,
  getWaveDropDensityScale,
  RarityRollSource,
  rollStageDropItemLevel,
} from '../src/game/progression';
import { Rarity, RelicId } from '../src/game/types';
import {
  rollWaveModifier,
  WAVE_MODIFIER_HANDLERS,
  WaveModifierContext,
} from '../src/game/waveModifiers';

// ==================== CLI CONFIG & SEEDED PRNG ====================

type GearPreset = 'act_matched_b' | 'ilvl1_carry' | 'undergeared_minus1';
type PlaytestMode = 'campaign' | 'parity';

interface PlaytestCliOptions {
  mode: PlaytestMode;
  actStart: number;
  actEnd: number;
  stageStart: number;
  stageEnd: number;
  profile: PilotProfileId;
  gear: GearPreset;
  maxStages: number;
  maxDeaths: number;
  maxSimSec: number;
  stageTimeoutSec: number;
  seed: number | null;
  outDir: string;
}

interface PilotProfileConfig {
  id: PilotProfileId;
  reactionDelaySec: number;
  aimJitterDeg: number;
  dodgeThreatRadius: number;
  lootChaseDist: number;
  focusBulletThreshold: number;
}

const PILOT_PROFILES: Record<PilotProfileId, PilotProfileConfig> = {
  human_casual: {
    id: 'human_casual',
    reactionDelaySec: 0.3,
    aimJitterDeg: 7.0,
    dodgeThreatRadius: 125,
    lootChaseDist: 210,
    focusBulletThreshold: 14,
  },
  human_avg: {
    id: 'human_avg',
    reactionDelaySec: 0.22,
    aimJitterDeg: 4.5,
    dodgeThreatRadius: 155,
    lootChaseDist: 260,
    focusBulletThreshold: 10,
  },
  human_ace: {
    id: 'human_ace',
    reactionDelaySec: 0.15,
    aimJitterDeg: 2.5,
    dodgeThreatRadius: 190,
    lootChaseDist: 310,
    focusBulletThreshold: 7,
  },
};

function parseRange(raw: string, minVal: number, maxVal: number): [number, number] {
  const trimmed = raw.trim();
  if (trimmed.includes('-')) {
    const [aStr, bStr] = trimmed.split('-');
    const a = Math.max(minVal, Math.min(maxVal, parseInt(aStr, 10) || minVal));
    const b = Math.max(a, Math.min(maxVal, parseInt(bStr, 10) || a));
    return [a, b];
  }
  const single = Math.max(minVal, Math.min(maxVal, parseInt(trimmed, 10) || minVal));
  return [single, single];
}

function parseArgs(argv: string[]): PlaytestCliOptions {
  const opts: PlaytestCliOptions = {
    mode: 'campaign',
    actStart: 1,
    actEnd: 3,
    stageStart: 1,
    stageEnd: 4,
    profile: 'human_avg',
    gear: 'act_matched_b',
    maxStages: 16,
    maxDeaths: 8,
    maxSimSec: 1800,
    stageTimeoutSec: 180,
    seed: 42,
    outDir: 'playtest-logs',
  };

  for (const arg of argv) {
    if (!arg.startsWith('--')) continue;
    const eqIdx = arg.indexOf('=');
    const key = eqIdx === -1 ? arg.slice(2) : arg.slice(2, eqIdx);
    const val = eqIdx === -1 ? '' : arg.slice(eqIdx + 1);

    if (key === 'mode' && (val === 'campaign' || val === 'parity')) {
      opts.mode = val;
    } else if (key === 'acts' && val) {
      [opts.actStart, opts.actEnd] = parseRange(val, 1, 8);
    } else if (key === 'stages' && val) {
      [opts.stageStart, opts.stageEnd] = parseRange(val, 1, 4);
    } else if (key === 'profile' && (val === 'human_casual' || val === 'human_avg' || val === 'human_ace')) {
      opts.profile = val;
    } else if (key === 'gear' && (val === 'act_matched_b' || val === 'ilvl1_carry' || val === 'undergeared_minus1')) {
      opts.gear = val;
    } else if (key === 'max-stages' && val) {
      opts.maxStages = Math.max(1, parseInt(val, 10) || 12);
    } else if (key === 'max-deaths' && val) {
      opts.maxDeaths = Math.max(1, parseInt(val, 10) || 6);
    } else if (key === 'max-sim-sec' && val) {
      opts.maxSimSec = Math.max(30, parseInt(val, 10) || 900);
    } else if (key === 'stage-timeout-sec' && val) {
      opts.stageTimeoutSec = Math.max(30, parseInt(val, 10) || 180);
    } else if (key === 'seed' && val) {
      opts.seed = val === 'random' ? null : parseInt(val, 10) || 42;
    } else if (key === 'out' && val) {
      opts.outDir = val;
    }
  }
  return opts;
}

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

// ==================== LOADOUT PRESET BUILDER ====================

function buildStageLoadout(stage: StageConfig, preset: GearPreset) {
  if (preset === 'ilvl1_carry') {
    const weapon = createWeaponItem('sopwith_rivet', 'standard', {
      forcedSlots: 3,
      forcedLockedSlots: {},
      itemLevel: 1,
    });
    const openSlots = {
      0: createModuleItem('heavy_brass', 'standard', false, 1),
      1: createModuleItem('piercing_nose', 'standard', false, 1),
      2: createModuleItem('rivet_bolt', 'standard', false, 1),
    };
    const defense = createEmptyDefenseState();
    defense.grid.cells[0] = createPowerCubeItem('evasion', 'standard', {
      allowAffix: false,
      synergyId: 'wingtip_slipstream',
      itemLevel: 1,
    });
    defense.grid.cells[4] = createPowerCubeItem('hull', 'standard', {
      allowAffix: false,
      synergyId: null,
      itemLevel: 1,
    });
    const castPlan = compileCastPlan(weapon, openSlots);
    const defenseProfile = compileDefenseProfile(defense.grid, []);
    const actEval = evaluateBuildForAct(castPlan, weapon, stage.actNumber, stage.stageIndex);
    return {
      castPlan,
      defenseProfile,
      ownedRelics: [] as RelicId[],
      loadoutSummary: 'iLvl1 Carry (3s HVY→PRC→RVT · 2c)',
      weaponIlvl: 1,
      avgLoadoutIlvl: 1.0,
      buildTier: actEval.tier,
      buildDps: actEval.singleTargetDps,
      buildSwarmDps: actEval.swarmDps,
    };
  }

  const kitAct =
    preset === 'undergeared_minus1'
      ? Math.max(1, stage.actNumber - 1)
      : stage.actNumber;
  const kit = buildDevBTierKitForAct(
    kitAct,
    preset === 'act_matched_b' ? stage.stageIndex : undefined
  );
  const weapon = kit.weapons[0];
  const castPlan = compileCastPlan(weapon, kit.openSlots);
  const equippedRelics = kit.equippedRelics.filter((r) => r !== null);
  const defenseProfile = compileDefenseProfile(kit.defenseGrid, equippedRelics);
  const modLevels = Object.values(kit.openSlots)
    .filter((m) => m !== null)
    .map((m) => m!.itemLevel);
  const cubeLevels = kit.defenseGrid.cells
    .filter((c) => c !== null)
    .map((c) => c!.itemLevel);
  const allLvls = [weapon.itemLevel, ...modLevels, ...cubeLevels];
  const avgLoadoutIlvl =
    allLvls.reduce((s, n) => s + n, 0) / Math.max(1, allLvls.length);
  const actEval = evaluateBuildForAct(castPlan, weapon, stage.actNumber, stage.stageIndex);

  return {
    castPlan,
    defenseProfile,
    ownedRelics: equippedRelics.map((r) => r.relicId),
    loadoutSummary: `Act${kitAct} B-Tier (Lv${weapon.itemLevel}/${weapon.totalSlots}s · ${modLevels.length}m · ${cubeLevels.length}c)`,
    weaponIlvl: weapon.itemLevel,
    avgLoadoutIlvl: Number(avgLoadoutIlvl.toFixed(2)),
    buildTier: actEval.tier,
    buildDps: actEval.singleTargetDps,
    buildSwarmDps: actEval.swarmDps,
  };
}

// ==================== HANDICAPPED HUMAN-LIKE PILOT AI ====================

interface PerceptionFrame {
  enemies: Array<{
    id: number;
    kind: EnemyKind;
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    isBossOrMini: boolean;
    isDashThreat: boolean;
  }>;
  bullets: Array<{ x: number; y: number; vx: number; vy: number; radius: number }>;
  flak: Array<{ x: number; y: number; radius: number }>;
  boneCages: Array<{ x: number; y: number; radius: number; gateAngle: number; age: number }>;
  bossCorridors: Array<{ x: number; y: number; angle: number; halfWidth: number }>;
  loot: Array<{ x: number; y: number }>;
  holdZone: { x: number; y: number; radius: number; completed: boolean } | null;
}

class HandicappedPilotAI {
  private profile: PilotProfileConfig;
  private buffer: PerceptionFrame[] = [];
  private maxBufferLen: number;
  private aimJitterRad = 0;
  private aimJitterTimer = 0;
  private smoothedMoveX = 0;
  private smoothedMoveY = 0;

  constructor(profile: PilotProfileConfig) {
    this.profile = profile;
    this.maxBufferLen = Math.max(1, Math.round(profile.reactionDelaySec * 60));
  }

  public step(
    world: EngineWorldState,
    dt: number
  ): { moveX: number; moveY: number; aimAngle: number; focus: boolean } {
    // Capture current frame into delayed perception ring buffer
    const snap: PerceptionFrame = {
      enemies: world.enemies.map((e) => ({
        id: e.id,
        kind: e.kind,
        x: e.x,
        y: e.y,
        vx: e.vx,
        vy: e.vy,
        radius: e.radius,
        isBossOrMini: Boolean(
          ENEMY_ARCHETYPES[e.kind].isBoss || e.isMiniboss || e.kind === 'treasure_cat'
        ),
        isDashThreat:
          e.dashState === 'telegraph' ||
          e.dashState === 'lunge' ||
          e.dashState === 'hook_telegraph' ||
          e.dashState === 'hook_active',
      })),
      bullets: [],
      flak: [
        ...world.flakZones.map((z) => ({ x: z.x, y: z.y, radius: z.radius })),
        ...world.lavaFissures.map((z) => ({ x: z.x, y: z.y, radius: z.radius })),
        ...world.runeSeals
          .filter((s) => !s.isBoneCage)
          .map((s) => ({ x: s.x, y: s.y, radius: s.radius })),
      ],
      boneCages: world.runeSeals
        .filter((s) => s.isBoneCage)
        .map((s) => ({
          x: s.x,
          y: s.y,
          radius: s.radius,
          gateAngle: s.gateAngle ?? 0,
          age: s.age,
        })),
      bossCorridors: [
        ...world.enemies
          .filter((e) => e.telegraphTimer > 0 && (e.bossSpecialRadius ?? 0) >= 32)
          .map((e) => ({
            x: e.x,
            y: e.y + 44,
            angle: e.telegraphAngle,
            halfWidth: (e.bossSpecialRadius ?? 118) * 1.15,
          })),
        ...world.enemies.flatMap((e) =>
          e.telegraphTimer > 0 && e.bossSpecialLanes
            ? e.bossSpecialLanes.map((laneA) => ({
                x: e.x,
                y: e.y + 40,
                angle: laneA,
                halfWidth: 24,
              }))
            : []
        ),
        ...world.bossBeams.flatMap((b) => {
          const midFutureAngle = b.angle + (b.sweepEndAngle - b.angle) * 0.45;
          return [
            {
              x: b.x,
              y: b.y,
              angle: b.angle,
              halfWidth: b.halfWidth + 24,
            },
            {
              x: b.x,
              y: b.y,
              angle: midFutureAngle,
              halfWidth: b.halfWidth + 18,
            },
          ];
        }),
      ],
      loot: world.lootDrops.map((d) => ({ x: d.x, y: d.y })),
      holdZone: world.holdZone
        ? {
            x: world.holdZone.x,
            y: world.holdZone.y,
            radius: world.holdZone.radius,
            completed: world.holdZone.completed,
          }
        : null,
    };

    for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
      const b = world.enemyBullets[i];
      if (!b.active) continue;
      snap.bullets.push({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, radius: b.radius });
    }

    this.buffer.push(snap);
    if (this.buffer.length > this.maxBufferLen) {
      this.buffer.shift();
    }
    const perceived = this.buffer[0];
    const p = world.player;

    // 1. Compute human-handicapped dodging & positioning steering vector
    let fx = 0;
    let fy = 0;
    let nearbyDangerBullets = 0;
    const rThreat = this.profile.dodgeThreatRadius;

    for (const b of perceived.bullets) {
      // Closest-approach projection (slightly longer lookahead for colossal boss projectiles)
      const lookahead = b.radius >= 50 ? 1.15 : 0.65;
      const rx = p.x - b.x;
      const ry = p.y - b.y;
      const v2 = b.vx * b.vx + b.vy * b.vy;
      const tClosest =
        v2 > 1 ? Math.max(0, Math.min(lookahead, (rx * b.vx + ry * b.vy) / v2)) : 0;
      const cx = b.x + b.vx * tClosest;
      const cy = b.y + b.vy * tClosest;
      const dx = p.x - cx;
      const dy = p.y - cy;
      const dist = Math.hypot(dx, dy);
      const edgeDist = Math.max(0, dist - b.radius);
      const effectiveThreat = b.radius >= 50 ? rThreat * 1.15 : rThreat;
      if (edgeDist < effectiveThreat) {
        nearbyDangerBullets += 1;
        const giantScale = b.radius >= 50 ? 2.2 : 1.0;
        const weight =
          Math.pow((effectiveThreat - edgeDist) / effectiveThreat, 1.8) * 3.8 * giantScale;
        if (dist > 1) {
          fx += (dx / dist) * weight;
          fy += (dy / dist) * weight;
        } else {
          // Step perpendicular to bullet velocity if dead-center
          const bMag = Math.hypot(b.vx, b.vy) || 1;
          fx += (-b.vy / bMag) * weight;
          fy += (b.vx / bMag) * weight;
        }
      }
    }

    // Sidestep out of giant telegraphed boss firing corridors (e.g. Baron's Imperial Yarn-Ball)
    for (const lane of perceived.bossCorridors) {
      const cos = Math.cos(lane.angle);
      const sin = Math.sin(lane.angle);
      const rx = p.x - lane.x;
      const ry = p.y - lane.y;
      const along = rx * cos + ry * sin;
      if (along > -20 && along < 960) {
        const perp = -rx * sin + ry * cos;
        const safeHalf = lane.halfWidth + 42;
        if (Math.abs(perp) < safeHalf) {
          nearbyDangerBullets += 2;
          const nx = -sin;
          const ny = cos;
          // Choose the exit side that stays cleanly inside the arena bounds
          let side = perp >= 0 ? 1 : -1;
          const testX = p.x + nx * side * 120;
          if (testX < 75 || testX > WORLD_W - 75) side *= -1;
          const urgency = 1.6 + ((safeHalf - Math.abs(perp)) / safeHalf) * 4.8;
          fx += nx * side * urgency;
          fy += ny * side * urgency;
        }
      }
    }

    // Avoid flak artillery, lava fissures, and brimstone rune detonation zones
    for (const z of perceived.flak) {
      const dx = p.x - z.x;
      const dy = p.y - z.y;
      const dist = Math.hypot(dx, dy) || 1;
      const safeR = z.radius + 32;
      if (dist < safeR) {
        const w = ((safeR - dist) / safeR) * 5.2;
        fx += (dx / dist) * w;
        fy += (dy / dist) * w;
      }
    }

    // Navigate Act 4 Bone-Cage seals: stay away from burning bone ring or exit through nearest open gate
    for (const c of perceived.boneCages) {
      const dx = p.x - c.x;
      const dy = p.y - c.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (Math.abs(dist - c.radius) < 42) {
        // Pick nearer of the two open exit gates (gateAngle and gateAngle + PI)
        const g1x = c.x + Math.cos(c.gateAngle) * (c.radius + 26);
        const g1y = c.y + Math.sin(c.gateAngle) * (c.radius + 26);
        const g2x = c.x + Math.cos(c.gateAngle + Math.PI) * (c.radius + 26);
        const g2y = c.y + Math.sin(c.gateAngle + Math.PI) * (c.radius + 26);
        const d1 = Math.hypot(g1x - p.x, g1y - p.y);
        const d2 = Math.hypot(g2x - p.x, g2y - p.y);
        const tx = d1 <= d2 ? g1x : g2x;
        const ty = d1 <= d2 ? g1y : g2y;
        const td = Math.hypot(tx - p.x, ty - p.y) || 1;
        fx += ((tx - p.x) / td) * 3.6;
        fy += ((ty - p.y) / td) * 3.6;
      }
    }

    // Avoid direct collisions / melee Spidercat lunges
    for (const e of perceived.enemies) {
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const avoidR = e.isDashThreat ? e.radius + 170 : e.radius + 105;
      if (dist < avoidR) {
        const w = ((avoidR - dist) / avoidR) * (e.isDashThreat ? 4.4 : 2.6);
        fx += (dx / dist) * w;
        fy += (dy / dist) * w;
      }
    }

    // Hold-the-Line objective pull when safe
    if (perceived.holdZone && !perceived.holdZone.completed) {
      const dx = perceived.holdZone.x - p.x;
      const dy = perceived.holdZone.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > perceived.holdZone.radius * 0.55) {
        const pull = Math.min(1.5, dist / 140);
        fx += (dx / Math.max(1, dist)) * pull;
        fy += (dy / Math.max(1, dist)) * pull;
      }
    } else if (perceived.loot.length > 0 && nearbyDangerBullets < 4 && p.hp / Math.max(1, p.maxHp) > 0.35) {
      // Opportunistic loot scoop within profile's comfort radius
      let bestLoot = perceived.loot[0];
      let bestD = Infinity;
      for (const l of perceived.loot) {
        const d = Math.hypot(l.x - p.x, l.y - p.y);
        if (d < bestD) {
          bestD = d;
          bestLoot = l;
        }
      }
      if (bestD <= this.profile.lootChaseDist) {
        fx += ((bestLoot.x - p.x) / Math.max(1, bestD)) * 1.4;
        fy += ((bestLoot.y - p.y) / Math.max(1, bestD)) * 1.4;
      }
    }

    // Baseline combat positioning (lower-mid arena tracking primary threat)
    const primaryTarget = this.pickTarget(perceived, p.x, p.y);
    const homeX = primaryTarget
      ? Math.max(160, Math.min(WORLD_W - 160, primaryTarget.x))
      : WORLD_W * 0.5;
    const homeY = WORLD_H * 0.78;
    fx += Math.max(-1, Math.min(1, (homeX - p.x) / 280)) * 0.75;
    fy += Math.max(-1, Math.min(1, (homeY - p.y) / 200)) * 0.75;

    // Arena edge margins
    if (p.x < 92) fx += ((92 - p.x) / 92) * 3.0;
    if (p.x > WORLD_W - 92) fx -= ((p.x - (WORLD_W - 92)) / 92) * 3.0;
    if (p.y < 145) fy += ((145 - p.y) / 145) * 2.5;
    if (p.y > WORLD_H - 64) fy -= ((p.y - (WORLD_H - 64)) / 64) * 3.0;

    const mag = Math.hypot(fx, fy);
    const desiredX = mag > 0.12 ? fx / Math.max(1, mag) : 0;
    const desiredY = mag > 0.12 ? fy / Math.max(1, mag) : 0;

    // Slight thumb/keyboard smoothing
    const blend = Math.min(1, dt * 11);
    this.smoothedMoveX += (desiredX - this.smoothedMoveX) * blend;
    this.smoothedMoveY += (desiredY - this.smoothedMoveY) * blend;

    // 2. Aiming with periodic human angular jitter
    this.aimJitterTimer -= dt;
    if (this.aimJitterTimer <= 0) {
      this.aimJitterTimer = 0.28 + Math.random() * 0.22;
      const jitterDeg = (Math.random() * 2 - 1) * this.profile.aimJitterDeg;
      this.aimJitterRad = (jitterDeg * Math.PI) / 180;
    }

    let aimAngle = -Math.PI / 2;
    if (primaryTarget) {
      const leadX = primaryTarget.x + primaryTarget.vx * 0.18;
      const leadY = primaryTarget.y + primaryTarget.vy * 0.18;
      aimAngle = Math.atan2(leadY - p.y, leadX - p.x) + this.aimJitterRad;
    }

    const focus = nearbyDangerBullets >= this.profile.focusBulletThreshold;
    return {
      moveX: this.smoothedMoveX,
      moveY: this.smoothedMoveY,
      aimAngle,
      focus,
    };
  }

  private pickTarget(frame: PerceptionFrame, px: number, py: number) {
    let best = null as PerceptionFrame['enemies'][number] | null;
    let bestScore = Infinity;
    for (const e of frame.enemies) {
      const dist = Math.hypot(e.x - px, e.y - py);
      const priorityMult = e.isBossOrMini ? 0.72 : 1.0;
      const score = dist * priorityMult;
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }
}

// ==================== HEADLESS STAGE SIMULATOR ====================

function simulateStage(
  stage: StageConfig,
  opts: PlaytestCliOptions
): PlaytestStageRecord {
  const world = createInitialWorldState();
  const biome = BIOME_ACT_REGISTRY[stage.biomeId] ?? DEFAULT_BIOME_ACT;
  const loadout = buildStageLoadout(stage, opts.gear);
  const pilot = new HandicappedPilotAI(PILOT_PROFILES[opts.profile]);

  world.activeStage = stage;
  world.allowedModuleIds = getUnlockedModuleIdsForAct(stage.actNumber);
  world.biomeRegularKinds = biome.regularEnemyKinds;
  world.totalStageWaves = stage.totalWaves;
  world.castPlan = loadout.castPlan;
  world.defenseProfile = loadout.defenseProfile;
  world.ownedRelicIds = new Set(loadout.ownedRelics);

  clearWorldPools(world);
  world.enemies = [];
  world.lootDrops = [];

  const p = world.player;
  p.x = WORLD_W * 0.5;
  p.y = WORLD_H * 0.82;
  p.vx = 0;
  p.vy = 0;
  p.aimAngle = -Math.PI / 2;
  p.maxHp = world.defenseProfile.maxHull;
  p.hp = world.defenseProfile.maxHull;
  p.maxShield = world.defenseProfile.maxShield;
  p.shield = world.defenseProfile.maxShield;
  p.esDelayTimer = 0;
  p.evasionEntropy = Math.floor(Math.random() * 100);
  p.invulnTimer = 1.4;
  p.coreMantleCooldown = 0;
  p.soulShardCooldown = 0;
  p.fireTimer = 0.1;
  p.castBlockCursor = 0;
  p.webSlowed = false;
  world.lavaFissures = [];
  world.runeSeals = [];
  world.webSlowZones = [];
  world.bossBeams = [];

  let outcome: PlaytestStageRecord['outcome'] | null = null;

  const spawnPhysicalLoot = (
    x: number,
    y: number,
    kind: 'weapon' | 'module' | 'cube' | 'relic',
    itemLevel: number,
    source: RarityRollSource,
    minRarity?: Rarity,
    luckBoost = 0
  ) => {
    const cx = Math.max(52, Math.min(WORLD_W - 52, x));
    const cy = Math.max(52, Math.min(WORLD_H - 52, y));
    const driftAngle = Math.random() * Math.PI * 2;
    const driftSpeed = 10 + Math.random() * 8;
    const allowedModules = world.allowedModuleIds.length > 0 ? world.allowedModuleIds : undefined;
    const areaCap = stage.areaLevel;
    const weaponAreaCap = stage.isEndlessDark
      ? Math.min(90, areaCap + 2)
      : areaCap;
    const dropId = world.nextLootId++;

    if (kind === 'weapon') {
      world.dropsSinceWeapon = 0;
      const clampedWeaponLevel = Math.max(1, Math.min(itemLevel, weaponAreaCap));
      const weapon = rollWeaponDrop(clampedWeaponLevel, source, minRarity, luckBoost, allowedModules);
      if (weapon.itemLevel > weaponAreaCap) {
        world.stageWeaponIlvlViolation = true;
      }
      world.stageDropsSpawned.push({
        id: dropId,
        kind: 'weapon',
        itemLevel: weapon.itemLevel,
        rarity: weapon.rarity,
        label: weapon.name,
        collected: false,
      });
      world.lootDrops.push({
        id: dropId,
        x: cx,
        y: cy,
        vx: Math.cos(driftAngle) * driftSpeed,
        vy: Math.sin(driftAngle) * driftSpeed,
        age: 0,
        maxAge: 26,
        kind: 'weapon',
        rarity: weapon.rarity,
        itemLevel: weapon.itemLevel,
        label: weapon.name,
        weapon,
      });
    } else if (kind === 'cube') {
      world.dropsSinceWeapon += 1;
      const cube = rollPowerCubeDrop(itemLevel, source, minRarity, luckBoost);
      world.stageDropsSpawned.push({
        id: dropId,
        kind: 'cube',
        itemLevel: cube.itemLevel,
        rarity: cube.rarity,
        label: cube.name,
        collected: false,
      });
      world.lootDrops.push({
        id: dropId,
        x: cx,
        y: cy,
        vx: Math.cos(driftAngle) * driftSpeed,
        vy: Math.sin(driftAngle) * driftSpeed,
        age: 0,
        maxAge: 26,
        kind: 'cube',
        rarity: cube.rarity,
        itemLevel: cube.itemLevel,
        label: cube.name,
        cube,
      });
    } else if (kind === 'relic') {
      const relic = rollRelicDrop(world.ownedRelicIds);
      world.stageDropsSpawned.push({
        id: dropId,
        kind: 'relic',
        itemLevel: areaCap,
        rarity: 'mythic',
        label: relic.name,
        collected: false,
      });
      world.lootDrops.push({
        id: dropId,
        x: cx,
        y: cy,
        vx: Math.cos(driftAngle) * driftSpeed,
        vy: Math.sin(driftAngle) * driftSpeed,
        age: 0,
        maxAge: 30,
        kind: 'relic',
        rarity: 'mythic',
        label: relic.name,
        relic,
      });
    } else {
      world.dropsSinceWeapon += 1;
      const forcedModuleKind = resolveModuleDroughtKind(
        world.moduleDropsSinceProjectile,
        world.moduleDropsSinceTrigger
      );
      const moduleKindBias =
        stage.dropBias === 'projectile'
          ? 'projectile'
          : stage.dropBias === 'module'
            ? 'support'
            : undefined;
      const module = rollModuleDrop(
        itemLevel,
        source,
        minRarity,
        luckBoost,
        allowedModules,
        forcedModuleKind,
        moduleKindBias
      );
      world.moduleDropsSinceProjectile =
        module.kind === 'projectile' ? 0 : world.moduleDropsSinceProjectile + 1;
      world.moduleDropsSinceTrigger =
        module.kind === 'trigger' ? 0 : world.moduleDropsSinceTrigger + 1;
      world.stageDropsSpawned.push({
        id: dropId,
        kind: 'module',
        itemLevel: module.itemLevel,
        rarity: module.rarity,
        label: module.name,
        collected: false,
      });
      world.lootDrops.push({
        id: dropId,
        x: cx,
        y: cy,
        vx: Math.cos(driftAngle) * driftSpeed,
        vy: Math.sin(driftAngle) * driftSpeed,
        age: 0,
        maxAge: 26,
        kind: 'module',
        rarity: module.rarity,
        itemLevel: module.itemLevel,
        label: module.name,
        module,
      });
    }
  };

  const spawnEnemy = (
    kind: EnemyKind,
    isElite = false,
    edge: SpawnEdge = 'top',
    forcedPos?: { x: number; y: number },
    isMiniboss = false,
    minibossName?: string
  ) => {
    const handler = ENEMY_ARCHETYPES[kind];
    const level = stage.areaLevel;
    const init = handler.initSpawn({ world, edge, forcedPos });
    const hp = getCanonicalEnemyHp(kind, level, isElite, isMiniboss);
    const armor = rollEnemyArmor(kind, level, isElite, isMiniboss, hp, {
      actNumber: stage.isEndlessDark ? 5 : stage.actNumber,
    });
    const modDropMult =
      handler.usesFixedDropChance || isMiniboss
        ? 1.0
        : (world.activeWaveModifier?.dropChanceMult ?? 1.0);
    const densityScale =
      handler.usesFixedDropChance || isMiniboss ? 1.0 : getWaveDropDensityScale(world.wave);
    const dropChance = Math.min(
      0.95,
      handler.getBaseDropChance(isElite, isMiniboss) * modDropMult * densityScale
    );

    world.enemies.push({
      id: world.nextEnemyId++,
      kind,
      level,
      x: init.x,
      y: init.y,
      vx: init.vx,
      vy: init.vy,
      angle: Math.PI / 2,
      radius: handler.getRadius(isElite, isMiniboss),
      hp,
      maxHp: hp,
      armor,
      maxArmor: armor,
      armorBrokenTimer: 0,
      fireCooldown: handler.getInitialFireCooldown(),
      stateTimer: 0,
      telegraphTimer: 0,
      telegraphAngle: Math.PI / 2,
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
      spawnEdge: edge,
      entryGraceTimer: edge !== 'top' ? 0.65 : 0,
      treasureDir: init.treasureDir,
      treasureBaseY: init.treasureBaseY,
      sparkleTimer: 0,
    });
  };

  const spawnModifierBonusCrate = (x: number, y: number) => {
    const mod = world.activeWaveModifier;
    const bias = stage.dropBias;
    const baseLevel = stage.areaLevel;
    const luck = mod?.rarityLuckBoost ?? 0.5;
    const count = Math.max(1, mod?.bonusCrateCount ?? 1);
    const minRarity = mod?.clearCrateMinRarity ?? 'brass';
    for (let i = 0; i < count; i += 1) {
      const kind = pickDropCategoryForBias(bias, world.dropsSinceWeapon);
      const dropLevel =
        kind === 'weapon'
          ? baseLevel
          : Math.random() < 0.35
            ? baseLevel + 1
            : baseLevel;
      spawnPhysicalLoot(x, y, kind, dropLevel, 'boss', minRarity, luck);
    }
  };

  const damagePlayer = (
    rawDamage: number,
    enemyAccuracy: number,
    isHeavy: boolean,
    isBoss: boolean,
    sourceLabel = 'hazard'
  ) => {
    const prof = world.defenseProfile;
    if (prof.hasSilkScarf && p.scarfCooldown <= 0) {
      world.stageEvades += 1;
      p.scarfCooldown = SILK_SCARF_COOLDOWN_SEC;
      if (prof.hasGhostwingBurst) p.ghostwingBoostTimer = 1.6;
      if (prof.hasAetherDynamo && p.maxShield > 0) p.esDelayTimer = 0;
      return;
    }

    if (prof.evasion > 0) {
      const evadeChance = computeEvadeChance(prof.evasion, enemyAccuracy, prof.evasionCap);
      const step = stepEvasionEntropy(p.evasionEntropy, evadeChance);
      p.evasionEntropy = step.nextEntropy;
      if (!step.hit) {
        world.stageEvades += 1;
        if (prof.hasGhostwingBurst) p.ghostwingBoostTimer = 1.6;
        if (prof.hasAetherDynamo && p.maxShield > 0) p.esDelayTimer = 0;
        return;
      }
    }

    world.stageHitsTaken += 1;
    world.stageDamageTakenRaw += rawDamage;
    world.stageDamageTakenBySource[sourceLabel] =
      (world.stageDamageTakenBySource[sourceLabel] ?? 0) + rawDamage;
    if (
      prof.hasCoreMantle &&
      p.coreMantleCooldown <= 0 &&
      (isHeavy || isBoss || rawDamage >= HEAVY_HIT_RAW_THRESHOLD)
    ) {
      p.coreMantleCooldown = CORE_MANTLE_COOLDOWN_SEC;
      clearEnemyBulletsNear(world, p.x, p.y, CORE_MANTLE_BLAST_RADIUS);
    }
    p.esDelayTimer = prof.esRechargeDelay;
    const hit = computeShieldAndHullHit(prof, p.shield, rawDamage, isHeavy, isBoss);

    if (hit.shieldAbsorbed > 0) {
      p.shield = Math.max(0, p.shield - hit.shieldAbsorbed);
      world.stageDamageTakenShield += hit.shieldAbsorbed;
      if (hit.shieldBroke && prof.hasAegisFuse && p.aegisCooldown <= 0) {
        p.aegisCooldown = AEGIS_FUSE_COOLDOWN_SEC;
        p.invulnTimer = 1.0;
        clearEnemyBulletsNear(world, p.x, p.y, 130);
        return;
      }
      if (hit.hullDamage <= 0) {
        p.invulnTimer = 0.35;
        return;
      }
    }

    const hullLoss = Math.max(1, hit.hullDamage);
    p.hp = Math.max(0, p.hp - hullLoss);
    world.stageDamageTakenHull += hullLoss;
    if (p.maxHp > 0) {
      world.stageMinHullPct = Math.min(
        world.stageMinHullPct,
        Math.max(0, Math.round((p.hp / p.maxHp) * 100))
      );
    }
    p.invulnTimer = 0.55;
    clearEnemyBulletsNear(world, p.x, p.y, 85);

    if (p.hp <= 0) {
      outcome = 'death';
    }
  };

  const enemyBehaviorCtx: EnemyBehaviorContext = {
    world,
    spawnEnemy,
    spawnPhysicalLoot,
  };

  const modifierCtx: WaveModifierContext = {
    world,
    spawnEnemy,
    spawnModifierBonusCrate,
    damagePlayer: (raw, acc, heavy, boss) =>
      damagePlayer(raw, acc, heavy, boss, 'flak_barrage'),
  };

  const handleEnemyDeath = (e: EnemyUnit) => {
    const idx = world.enemies.findIndex((u) => u.id === e.id);
    if (idx === -1) return;
    world.enemies.splice(idx, 1);
    world.kills += 1;
    world.score += e.scoreValue;

    if (
      world.defenseProfile.hasClockworkSiphon &&
      p.siphonThrottleTimer <= 0 &&
      Math.random() < 0.25
    ) {
      p.siphonThrottleTimer = 0.35;
      if (p.maxShield > 0 && p.shield < p.maxShield) {
        p.shield = Math.min(p.maxShield, p.shield + Math.max(3, Math.round(p.maxShield * 0.03)));
      }
      if (p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 1);
    }

    if (
      world.defenseProfile.hasCrimsonSoulShard &&
      p.soulShardCooldown <= 0 &&
      Math.random() < 0.2
    ) {
      p.soulShardCooldown = SOUL_SHARD_KILL_ICD_SEC;
      if (p.hp > 0 && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + Math.max(2, Math.round(p.maxHp * 0.04)));
      }
      if (p.maxShield > 0 && p.shield < p.maxShield) {
        p.shield = Math.min(p.maxShield, p.shield + Math.max(3, Math.round(p.maxShield * 0.04)));
      }
    }

    const handler = ENEMY_ARCHETYPES[e.kind];
    if (handler.onDeath && handler.onDeath(e, enemyBehaviorCtx)) {
      return;
    }

    const luckBoost = world.activeWaveModifier?.rarityLuckBoost ?? 0;
    const stageDiminish = getStageDropDiminishingMult(world.stageRegularDropsSpawned);
    const effectiveDropChance = e.dropChance * stageDiminish;

    if (Math.random() < effectiveDropChance) {
      world.waveRegularDropsSpawned += 1;
      world.stageRegularDropsSpawned += 1;
      const dropKind = pickDropCategoryForBias(stage.dropBias, world.dropsSinceWeapon);
      const dropSrc: RarityRollSource = e.isElite ? 'elite' : 'regular';
      const dropLevel = rollStageDropItemLevel(
        stage.actNumber,
        stage.stageIndex,
        e.level,
        dropKind,
        dropSrc,
        false
      );
      spawnPhysicalLoot(
        e.x,
        e.y,
        dropKind,
        dropLevel,
        dropSrc,
        undefined,
        luckBoost
      );
    }
  };

  const setupWave = (waveNum: number) => {
    world.waveSpawnQueue = [];
    world.waveSpawnTimer = 0.4;
    world.waveClearDelay = 0;
    world.waveClearGraceSec = 2.0;
    world.holdZone = null;
    world.treasureTracker = null;
    world.swarmWarnings = [];
    world.flakZones = [];
    world.lavaFissures = [];
    world.runeSeals = [];
    world.webSlowZones = [];
    world.bossBeams = [];
    p.webSlowed = false;
    world.flakCooldown = 0;
    world.modifierClearCrateAwarded = false;
    world.waveRegularDropsSpawned = 0;

    const isFinaleWave = waveNum >= stage.totalWaves;
    if (isFinaleWave) {
      world.activeWaveModifier = null;
      const escortKind = biome.regularEnemyKinds[0];
      if (stage.isBossStage) {
        world.waveSpawnQueue.push({ kind: stage.finaleEnemyKind, delay: 0.9 });
      } else {
        world.waveSpawnQueue.push({
          kind: stage.finaleEnemyKind,
          delay: 0.85,
          isMiniboss: true,
          minibossName: stage.finaleName,
        });
        world.waveSpawnQueue.push({ kind: escortKind, delay: 1.8, edge: 'left' });
        world.waveSpawnQueue.push({ kind: escortKind, delay: 0.6, edge: 'right' });
      }
      return;
    }

    const modifier = rollWaveModifier(
      waveNum,
      world.lastWaveModifierId,
      world.campaignModifierCount,
      stage.totalWaves,
      stage.actNumber,
      world.stageModifierTriggered
    );
    world.activeWaveModifier = modifier;
    const modHandler = modifier ? WAVE_MODIFIER_HANDLERS[modifier.id] : null;
    if (modifier && modHandler) {
      world.lastWaveModifierId = modifier.id;
      world.campaignModifierCount += 1;
      world.stageModifierTriggered = true;
      world.stageWaveEvents.push(modifier.id);
    }
    if (modHandler && modHandler.setupWave(modifierCtx, waveNum)) {
      return;
    }

    const baseCount = biome.getWaveBaseCount(waveNum, stage.isBossStage);
    const delayBase = biome.getWaveBaseDelay(waveNum, stage.isBossStage);
    const stageDensityBonus = stage.stageIndex >= 4 ? 2 : stage.stageIndex >= 3 ? 1 : 0;
    const stageDelayMult = 1 - stageDensityBonus * 0.025;
    const rawBase = baseCount + stageDensityBonus;
    const scaledCount = Math.min(
      25,
      Math.max(rawBase, Math.round(rawBase * (modifier ? modifier.enemyCountMult : 1.0)))
    );
    const scaledDelay = Math.max(
      0.34,
      delayBase * stageDelayMult * (modifier ? modifier.spawnDelayMult : 1.0)
    );

    let eliteIndices: Set<number>;
    if (modHandler?.selectEliteIndices) {
      eliteIndices = modHandler.selectEliteIndices(waveNum, scaledCount);
    } else {
      eliteIndices = new Set<number>();
      if (waveNum >= 2 || stage.isBossStage) eliteIndices.add(scaledCount - 1);
      if (stage.isBossStage && waveNum >= 3 && scaledCount >= 6) {
        eliteIndices.add(Math.floor(scaledCount * 0.5));
      }
    }

    for (let i = 0; i < scaledCount; i += 1) {
      const kind = biome.pickWaveEnemyKind(waveNum, stage.emphasisEnemyKind);
      world.waveSpawnQueue.push({
        kind,
        delay: i === 0 ? 0.5 : scaledDelay,
        isElite: eliteIndices.has(i),
        edge: modHandler?.pickSpawnEdge ? modHandler.pickSpawnEdge() : 'top',
      });
    }
  };

  setupWave(1);
  const dt = 1 / 60;
  const maxSteps = Math.ceil(opts.stageTimeoutSec * 60);

  for (let step = 0; step < maxSteps && outcome === null; step += 1) {
    world.totalTime += dt;
    world.stageElapsedSec += dt;
    if (world.enemies.length > 0) {
      world.stageCombatElapsedSec += dt;
      if (world.enemies.some((e) => e.hp > 0 && (isActBossKind(e.kind) || e.isMiniboss))) {
        world.stageBossCombatElapsedSec += dt;
      }
    }
    if (world.mobTelegraphStaggerTimer > 0) {
      world.mobTelegraphStaggerTimer = Math.max(0, world.mobTelegraphStaggerTimer - dt);
    }
    world.spawnsThisFrame = 0;

    // Update sticky silk web slow zones before player movement
    let insideWeb = false;
    for (let i = world.webSlowZones.length - 1; i >= 0; i -= 1) {
      const wz = world.webSlowZones[i];
      wz.age += dt;
      if (wz.age >= wz.telegraphSec + wz.duration) {
        world.webSlowZones.splice(i, 1);
        continue;
      }
      if (wz.age >= wz.telegraphSec) {
        const dx = p.x - wz.x;
        const dy = p.y - wz.y;
        const effR = wz.radius + PLAYER_HITBOX_RADIUS * 0.5;
        if (dx * dx + dy * dy <= effR * effR) {
          insideWeb = true;
        }
      }
    }
    p.webSlowed = insideWeb;

    // Player movement & firing via HandicappedPilotAI
    const ctrl = pilot.step(world, dt);
    p.aimAngle = ctrl.aimAngle;
    const speedMult =
      world.defenseProfile.moveSpeedMult *
      (p.ghostwingBoostTimer > 0 ? 1.12 : 1.0) *
      (p.webSlowed ? 0.56 : 1.0);
    const maxSpeed = (ctrl.focus ? 148 : 335) * speedMult;
    p.vx += (ctrl.moveX * maxSpeed - p.vx) * Math.min(1, 16 * dt);
    p.vy += (ctrl.moveY * maxSpeed - p.vy) * Math.min(1, 16 * dt);
    p.x = Math.max(24, Math.min(WORLD_W - 24, p.x + p.vx * dt));
    p.y = Math.max(24, Math.min(WORLD_H - 24, p.y + p.vy * dt));

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.aegisCooldown > 0) p.aegisCooldown = Math.max(0, p.aegisCooldown - dt);
    if (p.scarfCooldown > 0) p.scarfCooldown = Math.max(0, p.scarfCooldown - dt);
    if (p.coreMantleCooldown > 0) {
      p.coreMantleCooldown = Math.max(0, p.coreMantleCooldown - dt);
    }
    if (p.soulShardCooldown > 0) {
      p.soulShardCooldown = Math.max(0, p.soulShardCooldown - dt);
    }
    if (p.ghostwingBoostTimer > 0) p.ghostwingBoostTimer = Math.max(0, p.ghostwingBoostTimer - dt);
    if (p.siphonThrottleTimer > 0) p.siphonThrottleTimer = Math.max(0, p.siphonThrottleTimer - dt);

    if (p.maxShield > 0 && p.shield < p.maxShield) {
      if (p.esDelayTimer > 0) {
        p.esDelayTimer = Math.max(0, p.esDelayTimer - dt);
      } else if (world.defenseProfile.esRechargeRate > 0) {
        p.shield = Math.min(p.maxShield, p.shield + world.defenseProfile.esRechargeRate * dt);
      }
    }
    if (world.defenseProfile.hullRegenPerSec > 0 && p.hp < p.maxHp && p.hp > 0) {
      p.hp = Math.min(p.maxHp, p.hp + world.defenseProfile.hullRegenPerSec * dt);
    }

    p.fireTimer -= dt;
    if (p.fireTimer <= 0 && world.castPlan && world.castPlan.blocks.length > 0) {
      const blocks = world.castPlan.blocks;
      const block = blocks[p.castBlockCursor % blocks.length];
      const nextCursor = (p.castBlockCursor + 1) % blocks.length;
      const wrapped = nextCursor === 0;
      p.castBlockCursor = nextCursor;
      p.fireTimer = Math.max(
        0.06,
        block.castInterval + (wrapped ? world.castPlan.cycleResetDelay : 0)
      );
      const noseX = p.x + Math.cos(p.aimAngle) * 20;
      const noseY = p.y + Math.sin(p.aimAngle) * 20;
      emitCastNode(world, block, noseX, noseY, p.aimAngle, ctrl.focus ? 0.55 : 0.8, -1);
    }

    // Wave spawner & modifier lifecycle
    const modHandler = world.activeWaveModifier
      ? WAVE_MODIFIER_HANDLERS[world.activeWaveModifier.id]
      : null;

    if (world.waveSpawnQueue.length > 0) {
      world.waveSpawnTimer -= dt;
      while (world.waveSpawnQueue.length > 0 && world.waveSpawnTimer <= 0) {
        const next = world.waveSpawnQueue.shift()!;
        const edge = next.edge ?? 'top';
        const deferred = modHandler?.onQueuePop?.(modifierCtx, next) ?? false;
        if (!deferred) {
          spawnEnemy(next.kind, next.isElite, edge, undefined, next.isMiniboss, next.minibossName);
        }
        world.waveSpawnTimer = world.waveSpawnQueue[0]?.delay ?? 0;
      }
    } else {
      const blocking = modHandler ? modHandler.isBlockingWaveClear(world) : false;
      if (world.enemies.length === 0 && world.bossLootWindowSec <= 0 && !blocking) {
        if (world.activeWaveModifier?.guaranteedClearCrate && !world.modifierClearCrateAwarded) {
          world.modifierClearCrateAwarded = true;
          spawnModifierBonusCrate(WORLD_W * 0.5, WORLD_H * 0.48);
          world.waveClearGraceSec = Math.max(world.waveClearGraceSec, 3.2);
        }
        if (world.activeWaveModifier) world.activeWaveModifier = null;

        world.waveClearDelay += dt;
        if (world.waveClearDelay >= world.waveClearGraceSec) {
          world.waveClearDelay = 0;
          if (world.wave < world.totalStageWaves) {
            world.wave += 1;
            setupWave(world.wave);
          } else {
            outcome = 'clear';
            break;
          }
        }
      }
    }

    modHandler?.update(modifierCtx, dt);
    rebuildEnemySpatialGrid(world);

    // Update enemies
    for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
      const e = world.enemies[i];
      e.stateTimer += dt;
      if (e.entryGraceTimer && e.entryGraceTimer > 0) {
        e.entryGraceTimer = Math.max(0, e.entryGraceTimer - dt);
      }
      const dxToP = p.x - e.x;
      const dyToP = p.y - e.y;
      const angleToP = Math.atan2(dyToP, dxToP);
      const isFlanker = Boolean(e.spawnEdge && e.spawnEdge !== 'top');
      const canFire = (e.entryGraceTimer ?? 0) <= 0;
      const handler = ENEMY_ARCHETYPES[e.kind];
      const prevFissuresLen = world.lavaFissures.length;
      const prevSealsLen = world.runeSeals.length;
      world.activeEnemyUpdateKind = e.kind;
      const res = handler.update(e, enemyBehaviorCtx, dt, angleToP, isFlanker, canFire);
      world.activeEnemyUpdateKind = null;
      for (let fi = prevFissuresLen; fi < world.lavaFissures.length; fi += 1) {
        if (!world.lavaFissures[fi].ownerKind) world.lavaFissures[fi].ownerKind = e.kind;
      }
      for (let si = prevSealsLen; si < world.runeSeals.length; si += 1) {
        if (!world.runeSeals[si].ownerKind) world.runeSeals[si].ownerKind = e.kind;
      }
      if (res === 'remove') {
        world.enemies.splice(i, 1);
        continue;
      }
      if (handler.dealsBodyCollisionDamage && p.invulnTimer <= 0) {
        const hitDist = e.radius * 0.84 + PLAYER_HITBOX_RADIUS;
        if (dxToP * dxToP + dyToP * dyToP < hitDist * hitDist) {
          const isSpiderLunge = e.kind === 'spider_skitter';
          const ramAtk = getScaledEnemyAttack(
            isSpiderLunge ? 'spider_lunge' : 'body_collision',
            e.level,
            e.isElite || Boolean(e.isMiniboss)
          );
          const lungeMult =
            isSpiderLunge && e.phase === 2 ? (e.isMiniboss ? 1.4 : 1.25) : 1.0;
          damagePlayer(
            Math.round(ramAtk.damage * lungeMult),
            ramAtk.accuracy,
            ramAtk.isHeavy || (isSpiderLunge && Boolean(e.isMiniboss)),
            handler.isBoss || Boolean(e.isMiniboss),
            isSpiderLunge && e.dashState === 'lunge' ? 'spider_skitter.lunge' : `${e.kind}.contact`
          );
        }
      }
    }

    updatePlayerBullets(world, dt, handleEnemyDeath);
    updateFireZonesAndStatus(world, dt, handleEnemyDeath);

    // Enemy bullets
    for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
      const b = world.enemyBullets[i];
      if (!b.active) continue;
      b.lifetime -= dt;
      if (b.waveAmp > 0 && b.waveFreq > 0) {
        b.waveAge += dt;
        const baseSpd = Math.hypot(b.baseVx, b.baseVy) || 1;
        const perpX = -b.baseVy / baseSpd;
        const perpY = b.baseVx / baseSpd;
        const lateralVel =
          Math.cos(b.waveAge * b.waveFreq + b.wavePhase) * b.waveAmp * b.waveFreq;
        b.vx = b.baseVx + perpX * lateralVel;
        b.vy = b.baseVy + perpY * lateralVel;
        b.angle = Math.atan2(b.vy, b.vx);
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const expiredByFuse = b.lifetime <= 0;
      const margin = Math.max(30, b.radius + 24);
      const outOfBounds =
        b.x < -margin || b.x > WORLD_W + margin || b.y < -margin || b.y > WORLD_H + margin;
      if (expiredByFuse || outOfBounds) {
        b.active = false;
        world.activeEnemyBulletCount = Math.max(0, world.activeEnemyBulletCount - 1);
        if (
          expiredByFuse &&
          !outOfBounds &&
          b.splitCount &&
          b.splitCount > 0 &&
          b.splitStyle
        ) {
          const splitStyle = b.splitStyle;
          const splitCount = b.splitCount;
          const splitSpeed = b.splitSpeed && b.splitSpeed > 0 ? b.splitSpeed : 172;
          const splitAtk = {
            damage: Math.max(4, Math.round(b.damage * 0.72)),
            accuracy: b.accuracy,
            isHeavy: false,
            isBoss: b.isBoss,
          };
          for (let s = 0; s < splitCount; s += 1) {
            const ang = b.angle + (s / splitCount) * Math.PI * 2;
            spawnEnemyBullet(
              world,
              b.x,
              b.y,
              ang,
              splitSpeed,
              ENEMY_BULLET_RADII[splitStyle],
              splitStyle,
              splitAtk,
              4.2,
              undefined,
              undefined,
              false,
              b.ownerKind
            );
          }
        }
        continue;
      }
      if (p.invulnTimer <= 0 && (!b.piercesPlayer || !b.hasHitPlayer)) {
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const rr = b.radius * 0.95 + PLAYER_HITBOX_RADIUS;
        if (dx * dx + dy * dy <= rr * rr) {
          if (b.piercesPlayer) {
            b.hasHitPlayer = true;
          } else {
            b.active = false;
            world.activeEnemyBulletCount = Math.max(0, world.activeEnemyBulletCount - 1);
          }
          damagePlayer(
            b.damage,
            b.accuracy,
            b.isHeavy,
            b.isBoss,
            formatEnemyBulletSource(b)
          );
        }
      }
    }

    // Update Active Boss Beams (Ignis Crucible Furnace Beam & Purr-dition Crimson Lightning Hose)
    for (let i = world.bossBeams.length - 1; i >= 0; i -= 1) {
      const beam = world.bossBeams[i];
      const owner = world.enemies.find((en) => en.id === beam.ownerEnemyId && en.hp > 0);
      if (!owner) {
        world.bossBeams.splice(i, 1);
        continue;
      }
      beam.age += dt;
      if (beam.age >= beam.duration) {
        world.bossBeams.splice(i, 1);
        continue;
      }
      const t = Math.max(0, Math.min(1, beam.age / Math.max(0.05, beam.duration)));
      beam.x = owner.x + beam.originOffsetX;
      beam.y = owner.y + beam.originOffsetY;
      beam.angle = beam.sweepStartAngle + (beam.sweepEndAngle - beam.sweepStartAngle) * t;
      const fadeIn = Math.min(1, beam.age / 0.08);
      const fadeOut = Math.min(1, (beam.duration - beam.age) / 0.08);
      const widthScale = Math.min(fadeIn, fadeOut);
      if (widthScale >= 0.45 && p.invulnTimer <= 0) {
        const dxB = Math.cos(beam.angle);
        const dyB = Math.sin(beam.angle);
        const relX = p.x - beam.x;
        const relY = p.y - beam.y;
        const proj = Math.max(0, Math.min(beam.length, relX * dxB + relY * dyB));
        const cx = beam.x + dxB * proj;
        const cy = beam.y + dyB * proj;
        const distSq = (p.x - cx) * (p.x - cx) + (p.y - cy) * (p.y - cy);
        const hitR = beam.halfWidth * 0.88 * widthScale + PLAYER_HITBOX_RADIUS;
        if (distSq <= hitR * hitR) {
          damagePlayer(beam.damage, beam.accuracy, true, true, `${owner.kind}.beam`);
        }
      }
    }

    // Update Act 3 Volcanic Lava Fissures
    for (let i = world.lavaFissures.length - 1; i >= 0; i -= 1) {
      const f = world.lavaFissures[i];
      f.age += dt;
      if (f.age >= f.duration) {
        world.lavaFissures.splice(i, 1);
        const dx = p.x - f.x;
        const dy = p.y - f.y;
        const rr = f.radius + PLAYER_HITBOX_RADIUS;
        if (dx * dx + dy * dy <= rr * rr && p.invulnTimer <= 0) {
          damagePlayer(
            f.damage,
            f.accuracy,
            true,
            true,
            f.ownerKind ? `${f.ownerKind}.fissure` : 'lava_fissure'
          );
        }
      }
    }

    // Update Act 4 Brimstone Rune Seals & Bone-Cage Seals
    for (let i = world.runeSeals.length - 1; i >= 0; i -= 1) {
      const s = world.runeSeals[i];
      s.age += dt;
      if (s.isBoneCage) {
        if (s.age >= 0.48 && s.age < s.duration && p.invulnTimer <= 0) {
          const dx = p.x - s.x;
          const dy = p.y - s.y;
          const dist = Math.hypot(dx, dy);
          if (Math.abs(dist - s.radius) <= 13 + PLAYER_HITBOX_RADIUS) {
            const ang = Math.atan2(dy, dx);
            const gate = s.gateAngle ?? 0;
            const normDiff = (a: number, b: number) => {
              let d = (a - b) % (Math.PI * 2);
              if (d > Math.PI) d -= Math.PI * 2;
              if (d < -Math.PI) d += Math.PI * 2;
              return Math.abs(d);
            };
            const inGate =
              normDiff(ang, gate) <= 0.49 || normDiff(ang, gate + Math.PI) <= 0.49;
            if (!inGate) {
              damagePlayer(
                s.damage,
                s.accuracy,
                false,
                true,
                s.ownerKind ? `${s.ownerKind}.cage` : 'bone_cage'
              );
            }
          }
        }
        if (s.age >= s.duration) {
          world.runeSeals.splice(i, 1);
        }
        continue;
      }
      if (s.age >= s.duration) {
        world.runeSeals.splice(i, 1);
        const dx = p.x - s.x;
        const dy = p.y - s.y;
        const rr = s.radius + PLAYER_HITBOX_RADIUS;
        if (s.isCrimsonSmash) {
          const emberAtk = {
            damage: Math.max(6, Math.round(s.damage * 0.42)),
            accuracy: s.accuracy,
            isHeavy: false,
            isBoss: true,
          };
          for (let k = 0; k < 8; k += 1) {
            const ang = (k / 8) * Math.PI * 2 + Math.PI / 8;
            spawnEnemyBullet(
              world,
              s.x,
              s.y,
              ang,
              155,
              ENEMY_BULLET_RADII.hell_ember,
              'hell_ember',
              emberAtk,
              2.6,
              undefined,
              undefined,
              false,
              s.ownerKind ?? 'boss_purrdition'
            );
          }
        }
        if (dx * dx + dy * dy <= rr * rr && p.invulnTimer <= 0) {
          const sealSrc = s.isCrimsonSmash
            ? s.ownerKind ? `${s.ownerKind}.smash` : 'crimson_smash'
            : s.isVoidWell
              ? s.ownerKind ? `${s.ownerKind}.well` : 'void_well'
              : s.ownerKind ? `${s.ownerKind}.seal` : 'rune_seal';
          damagePlayer(
            s.damage,
            s.accuracy,
            true,
            Boolean(s.isCrimsonSmash || s.isVoidWell),
            sealSrc
          );
        }
      }
    }

    // Update Act 4 Claw-Chain Hooks (The Scratcher)
    for (let i = world.activeHooks.length - 1; i >= 0; i -= 1) {
      const hook = world.activeHooks[i];
      const owner = world.enemies.find((e) => e.id === hook.ownerEnemyId);
      if (!owner) {
        world.activeHooks.splice(i, 1);
        continue;
      }
      if (hook.state === 'extending') {
        const stepX = hook.vx * dt;
        const stepY = hook.vy * dt;
        hook.x += stepX;
        hook.y += stepY;
        hook.traveled += Math.hypot(stepX, stepY);
        const distToPlayer = Math.hypot(hook.x - p.x, hook.y - p.y);
        if (distToPlayer <= 18 + PLAYER_HITBOX_RADIUS) {
          hook.state = 'pulling';
          hook.pullTimer = 0.48;
          if (p.invulnTimer <= 0) {
            damagePlayer(hook.damage, hook.accuracy, false, true, `${owner.kind}.hook`);
          }
        } else if (
          hook.traveled >= hook.maxRange ||
          hook.x < 18 ||
          hook.x > WORLD_W - 18 ||
          hook.y < 18 ||
          hook.y > WORLD_H - 18
        ) {
          hook.state = 'retracting';
        }
      } else if (hook.state === 'pulling') {
        hook.pullTimer -= dt;
        const dx = owner.x - p.x;
        const dy = owner.y - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist > owner.radius + 54) {
          const pullStep = Math.min(dist - (owner.radius + 52), 420 * dt);
          p.x = Math.max(24, Math.min(WORLD_W - 24, p.x + (dx / dist) * pullStep));
          p.y = Math.max(24, Math.min(WORLD_H - 24, p.y + (dy / dist) * pullStep));
        }
        hook.x = p.x;
        hook.y = p.y;
        if (hook.pullTimer <= 0 || dist <= owner.radius + 58) {
          world.activeHooks.splice(i, 1);
        }
      } else {
        const dx = owner.x - hook.x;
        const dy = owner.y - hook.y;
        const dist = Math.hypot(dx, dy);
        const stepDist = 660 * dt;
        if (dist <= stepDist + 14) {
          world.activeHooks.splice(i, 1);
        } else {
          hook.x += (dx / dist) * stepDist;
          hook.y += (dy / dist) * stepDist;
        }
      }
    }

    // Loot pickups
    const pickupR = 42 * world.defenseProfile.pickupRadiusMult;
    const pickupR2 = pickupR * pickupR;
    for (let i = world.lootDrops.length - 1; i >= 0; i -= 1) {
      const drop = world.lootDrops[i];
      drop.age += dt;
      if (drop.age >= drop.maxAge) {
        world.lootDrops.splice(i, 1);
        continue;
      }
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      if (drop.x < 34 || drop.x > WORLD_W - 34) drop.vx = -drop.vx;
      if (drop.y < 34 || drop.y > WORLD_H - 34) drop.vy = -drop.vy;

      const dx = p.x - drop.x;
      const dy = p.y - drop.y;
      if (dx * dx + dy * dy <= pickupR2) {
        world.lootDrops.splice(i, 1);
        world.lootCollectedCount += 1;
        const tracked = world.stageDropsSpawned.find((d) => d.id === drop.id);
        if (tracked) tracked.collected = true;
      }
    }

    // Finale loot scoop window resolves cleanly into clear
    if (world.bossLootWindowSec > 0) {
      world.bossLootWindowSec = Math.max(0, world.bossLootWindowSec - dt);
      if (world.bossLootWindowSec === 0) {
        outcome = 'clear';
        break;
      }
    }
  }

  const finalOutcome = outcome ?? 'timeout';
  const dropsByKind = { weapon: 0, module: 0, cube: 0, relic: 0 };
  let maxWeaponDropIlvl = 0;
  let maxModuleCubeDropIlvl = 0;
  let dropsCollectedTotal = 0;

  for (const d of world.stageDropsSpawned) {
    dropsByKind[d.kind] += 1;
    if (d.collected) dropsCollectedTotal += 1;
    if (d.kind === 'weapon') {
      maxWeaponDropIlvl = Math.max(maxWeaponDropIlvl, d.itemLevel);
    } else if (d.kind === 'module' || d.kind === 'cube') {
      maxModuleCubeDropIlvl = Math.max(maxModuleCubeDropIlvl, d.itemLevel);
    }
  }

  const endHullPct =
    p.maxHp > 0 ? Math.max(0, Math.round((p.hp / p.maxHp) * 100)) : 0;

  const combatSec = Number(world.stageCombatElapsedSec.toFixed(1));
  const effectiveDps =
    world.stageCombatElapsedSec > 0.25
      ? Math.round(world.stageDamageDealt / world.stageCombatElapsedSec)
      : 0;
  const dpsVsModelRatio =
    loadout.buildDps && loadout.buildDps > 0 && effectiveDps > 0
      ? Number((effectiveDps / loadout.buildDps).toFixed(2))
      : undefined;
  const bossCombatSec = Number(world.stageBossCombatElapsedSec.toFixed(1));
  const bossDamageDealt = Math.round(world.stageBossDamageDealt);
  const bossEffectiveDps =
    world.stageBossCombatElapsedSec > 0.25
      ? Math.round(world.stageBossDamageDealt / world.stageBossCombatElapsedSec)
      : undefined;
  const bossDpsVsModelRatio =
    bossEffectiveDps !== undefined &&
    loadout.buildDps &&
    loadout.buildDps > 0 &&
    bossCombatSec >= 2
      ? Number((bossEffectiveDps / loadout.buildDps).toFixed(2))
      : undefined;

  const damageByProjectile: Record<string, number> = {};
  for (const [k, v] of Object.entries(world.stageDamageByProjectile)) {
    if (v > 0) damageByProjectile[k] = Math.round(v);
  }
  const shotsByProjectile: Record<string, number> = { ...world.stageShotsByProjectile };
  const hitsByProjectile: Record<string, number> = { ...world.stageHitsByProjectile };
  const damageByDepth: [number, number, number, number] = [
    Math.round(world.stageDamageByDepth[0] ?? 0),
    Math.round(world.stageDamageByDepth[1] ?? 0),
    Math.round(world.stageDamageByDepth[2] ?? 0),
    Math.round(world.stageDamageByDepth[3] ?? 0),
  ];
  const damageByCategory = {
    direct: Math.round(world.stageDamageByCategory.direct),
    secondary: Math.round(world.stageDamageByCategory.secondary),
    dotZone: Math.round(world.stageDamageByCategory.dotZone),
  };
  const damageTakenBySource: Record<string, number> = {};
  for (const [k, v] of Object.entries(world.stageDamageTakenBySource)) {
    if (v > 0) damageTakenBySource[k] = Math.round(v);
  }

  const baseRec: Omit<PlaytestStageRecord, 'flags'> = {
    timestampIso: new Date().toISOString(),
    source: 'bot',
    profile: opts.profile,
    gearPreset: opts.gear,
    stageId: stage.id,
    stageCode: stage.code,
    stageName: stage.name,
    actNumber: stage.actNumber,
    areaLevel: stage.areaLevel,
    outcome: finalOutcome,
    durationSec: Number(world.stageElapsedSec.toFixed(1)),
    combatSec,
    waveReached: world.wave,
    totalWaves: stage.totalWaves,
    kills: world.kills,
    damageDealt: Math.round(world.stageDamageDealt),
    effectiveDps,
    dpsVsModelRatio,
    bossCombatSec: bossCombatSec > 0 ? bossCombatSec : undefined,
    bossDamageDealt: bossDamageDealt > 0 ? bossDamageDealt : undefined,
    bossEffectiveDps,
    bossDpsVsModelRatio,
    damageByProjectile,
    shotsByProjectile,
    hitsByProjectile,
    damageByDepth,
    damageByCategory,
    damageTakenRaw: Math.round(world.stageDamageTakenRaw),
    damageTakenHull: Math.round(world.stageDamageTakenHull),
    damageTakenShield: Math.round(world.stageDamageTakenShield),
    damageTakenBySource,
    hitsTaken: world.stageHitsTaken,
    evades: world.stageEvades,
    minHullPct: Math.min(world.stageMinHullPct, endHullPct),
    endHullPct,
    waveEvents: [...world.stageWaveEvents],
    dropsSpawnedTotal: world.stageDropsSpawned.length,
    dropsCollectedTotal,
    dropsByKind,
    drops: world.stageDropsSpawned.map((d) => ({
      id: d.id,
      kind: d.kind,
      label: d.label,
      rarity: d.rarity,
      itemLevel: d.itemLevel,
      collected: d.collected,
    })),
    maxWeaponDropIlvl,
    maxModuleCubeDropIlvl,
    weaponIlvlViolation:
      world.stageWeaponIlvlViolation ||
      maxWeaponDropIlvl >
        (stage.isEndlessDark ? Math.min(90, stage.areaLevel + 2) : stage.areaLevel),
    loadoutSummary: loadout.loadoutSummary,
    weaponIlvl: loadout.weaponIlvl,
    avgLoadoutIlvl: loadout.avgLoadoutIlvl,
    buildTier: loadout.buildTier,
    buildDps: loadout.buildDps,
    buildSwarmDps: loadout.buildSwarmDps,
  };

  return {
    ...baseRec,
    flags: computeStageAnomalyFlags(baseRec),
  };
}

// ==================== 60Hz PROJECTILE PARITY & MODEL-VS-REALITY DRIFT ARENA ====================

interface ParityBenchmarkRow {
  moduleId: string;
  name: string;
  archetype: string;
  staticBossDps: number;
  liveBossDps: number;
  bossDriftPct: number;
  bossHitsPerShot: number;
  staticSwarmDps: number;
  liveSwarmDps: number;
  swarmDriftPct: number;
  swarmHitsPerShot: number;
  bossVsMedian: number;
  swarmVsMedian: number;
  alerts: string[];
}

function makeDummyEnemy(
  id: number,
  kind: EnemyKind,
  x: number,
  y: number,
  radius: number,
  hp: number
): EnemyUnit {
  return {
    id,
    kind,
    level: 1,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: Math.PI / 2,
    radius,
    hp,
    maxHp: hp,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    fireCooldown: 99,
    stateTimer: 0,
    telegraphTimer: 0,
    telegraphAngle: Math.PI / 2,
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
    spiralAngle: 0,
    orbitDir: 1,
    targetX: x,
    targetY: y,
    scoreValue: 0,
    dropChance: 0,
    isElite: false,
    isMiniboss: false,
    spawnEdge: 'top',
    entryGraceTimer: 0,
    treasureDir: 1,
    treasureBaseY: y,
    sparkleTimer: 0,
  };
}

function simulateParityPlan(
  castPlan: ReturnType<typeof compileCastPlan>,
  range: 'boss' | 'swarm',
  durationSec: number,
  aimJitterDeg: number,
  swarmDummyHp = 220
): { liveDps: number; hitsPerShot: number; shots: number; hits: number; damage: number } {
  const world = createInitialWorldState();
  world.castPlan = castPlan;
  clearWorldPools(world);
  world.enemies = [];

  const p = world.player;
  const archetype = castPlan.blocks[0]?.projectileType ?? 'rivet';
  const projSpeed = Math.max(200, castPlan.blocks[0]?.speed ?? 600);
  const bossBaseY = 128;
  const playerBaseY =
    archetype === 'mine'
      ? bossBaseY + 92
      : archetype === 'glaive'
        ? bossBaseY + 162
        : bossBaseY + 260;

  p.x = WORLD_W * 0.5;
  p.y = playerBaseY;
  p.aimAngle = -Math.PI / 2;
  p.fireTimer = 0.02;
  p.castBlockCursor = 0;

  let nextId = 1;
  const swarmAnchors = [
    { ox: -150, oy: 175, phase: 0.0 },
    { ox: -52, oy: 145, phase: 1.1 },
    { ox: 52, oy: 145, phase: 2.2 },
    { ox: 150, oy: 175, phase: 3.3 },
    { ox: -95, oy: 235, phase: 4.4 },
    { ox: 95, oy: 235, phase: 5.5 },
  ];

  const spawnSwarmSlot = (slotIdx: number, t: number): EnemyUnit => {
    const a = swarmAnchors[slotIdx];
    const x = WORLD_W * 0.5 + a.ox + Math.sin(t * 1.05 + a.phase) * 34;
    const y = a.oy + Math.cos(t * 0.8 + a.phase) * 20;
    const u = makeDummyEnemy(nextId++, 'tabby_scout', x, y, 22, swarmDummyHp);
    u.orbitDir = slotIdx;
    return u;
  };

  if (range === 'boss') {
    // Standardized boss drifting near top wall (y ≈ 110..146px) — exact live fight geometry
    world.enemies.push(makeDummyEnemy(nextId++, 'boss_zeppelin', WORLD_W * 0.5, bossBaseY, 52, 50_000_000));
  } else {
    for (let i = 0; i < swarmAnchors.length; i += 1) {
      world.enemies.push(spawnSwarmSlot(i, 0));
    }
  }

  let elapsed = 0;
  const dt = 1 / 60;
  const steps = Math.ceil(durationSec * 60);
  let aimJitterTimer = 0;
  let aimJitterRad = 0;

  const handleDeath = (e: EnemyUnit) => {
    const idx = world.enemies.findIndex((u) => u.id === e.id);
    if (idx === -1) return;
    if (range === 'boss') {
      e.hp = e.maxHp;
      return;
    }
    const slotIdx = e.orbitDir % swarmAnchors.length;
    world.enemies[idx] = spawnSwarmSlot(slotIdx, elapsed);
  };

  for (let step = 0; step < steps; step += 1) {
    elapsed += dt;
    world.totalTime = elapsed;
    world.spawnsThisFrame = 0;

    // Move targets deterministically
    if (range === 'boss') {
      const b = world.enemies[0];
      const nextX = WORLD_W * 0.5 + Math.sin(elapsed * 0.65) * 165;
      const nextY = bossBaseY + Math.sin(elapsed * 1.0) * 18;
      b.vx = (nextX - b.x) / dt;
      b.vy = (nextY - b.y) / dt;
      b.x = nextX;
      b.y = nextY;
      // Player tracks boss laterally at combat distance (mine/glaive hug closer)
      const trackGain = archetype === 'mine' ? 0.92 : archetype === 'glaive' ? 0.8 : 0.65;
      p.x = WORLD_W * 0.5 + (b.x - WORLD_W * 0.5) * trackGain + Math.sin(elapsed * 1.3) * 28;
      p.y = playerBaseY + Math.cos(elapsed * 0.75) * 16;
    } else {
      for (const e of world.enemies) {
        const a = swarmAnchors[e.orbitDir % swarmAnchors.length];
        const targetX = WORLD_W * 0.5 + a.ox + Math.sin(elapsed * 1.05 + a.phase) * 34;
        const targetY = a.oy + Math.cos(elapsed * 0.8 + a.phase) * 20;
        // Blend toward formation anchor so Magneto-Snare vortex pull visibly clusters cats
        e.vx = (targetX - e.x) * 3.0;
        e.vy = (targetY - e.y) * 3.0;
        e.x = Math.max(40, Math.min(WORLD_W - 40, e.x + e.vx * dt));
        e.y = Math.max(60, Math.min(WORLD_H * 0.65, e.y + e.vy * dt));
      }
      const swarmPlayerY = archetype === 'mine' ? 275 : archetype === 'glaive' ? 355 : 425;
      p.x = WORLD_W * 0.5 + Math.sin(elapsed * 0.9) * 105;
      p.y = swarmPlayerY + Math.cos(elapsed * 0.7) * 18;
    }

    // Human-average speed-aware lead aiming toward nearest/center target
    aimJitterTimer -= dt;
    if (aimJitterTimer <= 0) {
      aimJitterTimer = 0.32;
      const deg = (Math.random() * 2 - 1) * aimJitterDeg;
      aimJitterRad = (deg * Math.PI) / 180;
    }
    let aimTarget = world.enemies[0];
    if (range === 'swarm' && world.enemies.length > 0) {
      let bestDist = Infinity;
      for (const e of world.enemies) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < bestDist) {
          bestDist = d;
          aimTarget = e;
        }
      }
    }
    if (aimTarget) {
      const dist = Math.hypot(aimTarget.x - p.x, aimTarget.y - p.y);
      const leadSec = Math.min(0.45, dist / projSpeed) * 0.88;
      const leadX = aimTarget.x + aimTarget.vx * leadSec;
      const leadY = aimTarget.y + aimTarget.vy * leadSec;
      p.aimAngle = Math.atan2(leadY - p.y, leadX - p.x) + aimJitterRad;
    }

    p.fireTimer -= dt;
    if (p.fireTimer <= 0 && world.castPlan && world.castPlan.blocks.length > 0) {
      const blocks = world.castPlan.blocks;
      const block = blocks[p.castBlockCursor % blocks.length];
      const nextCursor = (p.castBlockCursor + 1) % blocks.length;
      const wrapped = nextCursor === 0;
      p.castBlockCursor = nextCursor;
      p.fireTimer = Math.max(
        0.06,
        block.castInterval + (wrapped ? world.castPlan.cycleResetDelay : 0)
      );
      const noseX = p.x + Math.cos(p.aimAngle) * 20;
      const noseY = p.y + Math.sin(p.aimAngle) * 20;
      emitCastNode(world, block, noseX, noseY, p.aimAngle, 0.75, -1);
    }

    rebuildEnemySpatialGrid(world);
    updatePlayerBullets(world, dt, handleDeath);
    updateFireZonesAndStatus(world, dt, handleDeath);
  }

  const totalShots = Object.values(world.stageShotsByProjectile).reduce((a, b) => a + b, 0);
  const totalHits = Object.values(world.stageHitsByProjectile).reduce((a, b) => a + b, 0);
  return {
    liveDps: Math.round(world.stageDamageDealt / durationSec),
    hitsPerShot: totalShots > 0 ? Number((totalHits / totalShots).toFixed(2)) : 0,
    shots: totalShots,
    hits: totalHits,
    damage: Math.round(world.stageDamageDealt),
  };
}

function simulateParityRange(
  moduleId: string,
  range: 'boss' | 'swarm',
  durationSec: number,
  aimJitterDeg: number
): { liveDps: number; hitsPerShot: number; shots: number; hits: number; damage: number } {
  const weapon = createWeaponItem('sopwith_rivet', 'standard', {
    forcedSlots: 3,
    forcedLockedSlots: {},
    itemLevel: 1,
  });
  const mod = createModuleItem(moduleId, 'standard', false, 1);
  const castPlan = compileCastPlan(weapon, { 0: mod });
  return simulateParityPlan(castPlan, range, durationSec, aimJitterDeg, 220);
}

function median(values: number[]): number {
  if (values.length === 0) return 1;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function runProjectileParityArena(opts: PlaytestCliOptions): void {
  const durationSec = 20;
  const jitterDeg = PILOT_PROFILES[opts.profile].aimJitterDeg;
  const projModules = Object.entries(MODULE_BLUEPRINTS).filter(([, m]) => m.kind === 'projectile');
  const weapon = createWeaponItem('sopwith_rivet', 'standard', {
    forcedSlots: 3,
    forcedLockedSlots: {},
    itemLevel: 1,
  });

  const rawRows = projModules.map(([bpId, modSpec]) => {
    const modItem = createModuleItem(bpId, 'standard', false, 1);
    const plan = compileCastPlan(weapon, { 0: modItem });
    const staticEval = evaluateCastPlan(plan, weapon);
    const bossSim = simulateParityRange(bpId, 'boss', durationSec, jitterDeg);
    const swarmSim = simulateParityRange(bpId, 'swarm', durationSec, jitterDeg);
    const bossDriftPct =
      staticEval.singleTargetDps > 0
        ? Math.round(((bossSim.liveDps - staticEval.singleTargetDps) / staticEval.singleTargetDps) * 100)
        : 0;
    const swarmDriftPct =
      staticEval.swarmDps > 0
        ? Math.round(((swarmSim.liveDps - staticEval.swarmDps) / staticEval.swarmDps) * 100)
        : 0;
    return {
      moduleId: bpId,
      name: modSpec.name,
      archetype: modSpec.projectileType ?? bpId,
      staticBossDps: staticEval.singleTargetDps,
      liveBossDps: bossSim.liveDps,
      bossDriftPct,
      bossHitsPerShot: bossSim.hitsPerShot,
      staticSwarmDps: staticEval.swarmDps,
      liveSwarmDps: swarmSim.liveDps,
      swarmDriftPct,
      swarmHitsPerShot: swarmSim.hitsPerShot,
      bossVsMedian: 1,
      swarmVsMedian: 1,
      alerts: [] as string[],
    };
  });

  const medBoss = Math.max(1, median(rawRows.map((r) => r.liveBossDps)));
  const medSwarm = Math.max(1, median(rawRows.map((r) => r.liveSwarmDps)));

  const rows: ParityBenchmarkRow[] = rawRows.map((r) => {
    const bossVsMedian = Number((r.liveBossDps / medBoss).toFixed(2));
    const swarmVsMedian = Number((r.liveSwarmDps / medSwarm).toFixed(2));
    const alerts: string[] = [];
    if (Math.abs(r.bossDriftPct) > 35) alerts.push(`BOSS_DRIFT(${r.bossDriftPct > 0 ? '+' : ''}${r.bossDriftPct}%)`);
    if (Math.abs(r.swarmDriftPct) > 35) alerts.push(`SWARM_DRIFT(${r.swarmDriftPct > 0 ? '+' : ''}${r.swarmDriftPct}%)`);
    if (bossVsMedian > 1.35 && swarmVsMedian > 1.35) alerts.push('DUAL_ROLE_OUTLIER');
    if (bossVsMedian < 0.55 && swarmVsMedian < 0.55) alerts.push('UNDERPERFORMER');
    return { ...r, bossVsMedian, swarmVsMedian, alerts };
  });

  rows.sort((a, b) => b.liveBossDps - a.liveBossDps);

  const lines: string[] = [];
  lines.push('# Winghound 60Hz Projectile Parity & Model-vs-Reality Drift Report');
  lines.push('');
  lines.push(
    `- **Profile**: \`${opts.profile}\` (±${jitterDeg}° aim jitter) | **Duration**: ${durationSec}s per range | **Chassis**: Standard iLvl 1 Sopwith Riveter`
  );
  lines.push(
    `- **Live Median Boss DPS**: ${Math.round(medBoss)} | **Live Median Swarm DPS**: ${Math.round(medSwarm)}`
  );
  lines.push('');
  lines.push(
    '| Projectile | Static Boss | Live Boss | Boss Drift | Boss Hits/Shot | Static Swarm | Live Swarm | Swarm Drift | Swarm Hits/Shot | Live Role (Boss/Swarm vs Med) | Alerts |'
  );
  lines.push('|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---|');

  for (const r of rows) {
    const bDrift = `${r.bossDriftPct >= 0 ? '+' : ''}${r.bossDriftPct}%`;
    const sDrift = `${r.swarmDriftPct >= 0 ? '+' : ''}${r.swarmDriftPct}%`;
    const roleRatio = `${r.bossVsMedian.toFixed(2)}× / ${r.swarmVsMedian.toFixed(2)}×`;
    const alertStr = r.alerts.length > 0 ? r.alerts.join(', ') : 'OK';
    lines.push(
      `| **${r.name}** (\`${r.archetype}\`) | ${r.staticBossDps} | ${r.liveBossDps} | ${bDrift} | ${r.bossHitsPerShot.toFixed(2)} | ${r.staticSwarmDps} | ${r.liveSwarmDps} | ${sDrift} | ${r.swarmHitsPerShot.toFixed(2)} | ${roleRatio} | ${alertStr} |`
    );
  }
  lines.push('');
  const alertCount = rows.filter((r) => r.alerts.length > 0).length;
  lines.push(`**Parity Alerts**: ${alertCount} / ${rows.length} projectiles flagged.`);
  lines.push('');

  // Endgame Modified-Combo 60Hz Parity Regressions (catches modifier interactions like Flak+Pierce double-hits
  // and high-speed Gyro-Glaive wall-cull drift that bare iLvl 1 single-module tests cannot observe).
  const endgameCombos: Array<{
    label: string;
    weaponId: string;
    itemLevel: number;
    rarity: Rarity;
    mods: string[];
    maxBossDriftPct: number;
    minBossHitsPerShot: number;
  }> = [
    {
      label: 'Flak + Piercing Tip (Lv65 Ace)',
      weaponId: 'spitfire_repeater',
      itemLevel: 65,
      rarity: 'ace',
      mods: ['piercing_nose', 'flak_canister'],
      maxBossDriftPct: 35,
      minBossHitsPerShot: 0.85,
    },
    {
      label: 'Gyro-Glaive + Speed Stack (Lv57 Ace)',
      weaponId: 'spitfire_repeater',
      itemLevel: 57,
      rarity: 'ace',
      mods: ['rapid_breech', 'sniper_choke', 'gyro_glaive'],
      maxBossDriftPct: 35,
      minBossHitsPerShot: 1.25,
    },
    {
      label: 'Gyro-Glaive + Ricochet + Speed (Lv57 Ace)',
      weaponId: 'spitfire_repeater',
      itemLevel: 57,
      rarity: 'ace',
      mods: ['rapid_breech', 'ricochet_rim', 'sniper_choke', 'gyro_glaive'],
      maxBossDriftPct: 35,
      minBossHitsPerShot: 1.15,
    },
    {
      label: 'Endgame 9s Choked Multicast Flak+Pierce (Lv65 Ace)',
      weaponId: 'spitfire_repeater',
      itemLevel: 65,
      rarity: 'ace',
      mods: [
        'sniper_choke',
        'rapid_breech',
        'ricochet_rim',
        'tri_fan',
        'sniper_choke',
        'deadeye_lens',
        'twin_barrel',
        'piercing_nose',
        'flak_canister',
      ],
      maxBossDriftPct: 35,
      minBossHitsPerShot: 0.8,
    },
  ];

  lines.push('## Endgame Modified-Combo 60Hz Regressions');
  lines.push('');
  lines.push('| Combo | Static Boss | Live Boss | Boss Drift | Boss Hits/Shot | Status |');
  lines.push('|---|---:|---:|---:|---:|---|');

  let comboFailCount = 0;
  for (const spec of endgameCombos) {
    const comboWeapon = createWeaponItem(spec.weaponId, spec.rarity, {
      forcedSlots: Math.max(3, spec.mods.length),
      forcedLockedSlots: {},
      itemLevel: spec.itemLevel,
    });
    const slots: Record<number, ReturnType<typeof createModuleItem>> = {};
    spec.mods.forEach((mId, idx) => {
      slots[idx] = createModuleItem(mId, spec.rarity, false, spec.itemLevel);
    });
    const comboPlan = compileCastPlan(comboWeapon, slots);
    const comboEval = evaluateCastPlan(comboPlan, comboWeapon);
    const bossSim = simulateParityPlan(comboPlan, 'boss', durationSec, jitterDeg, 50_000);
    const bossDriftPct =
      comboEval.singleTargetDps > 0
        ? Math.round(((bossSim.liveDps - comboEval.singleTargetDps) / comboEval.singleTargetDps) * 100)
        : 0;
    const ok =
      Math.abs(bossDriftPct) <= spec.maxBossDriftPct &&
      bossSim.hitsPerShot >= spec.minBossHitsPerShot;
    if (!ok) comboFailCount += 1;
    const bDrift = `${bossDriftPct >= 0 ? '+' : ''}${bossDriftPct}%`;
    lines.push(
      `| **${spec.label}** | ${comboEval.singleTargetDps} | ${bossSim.liveDps} | ${bDrift} | ${bossSim.hitsPerShot.toFixed(2)} | ${ok ? 'PASS' : 'FAIL'} |`
    );
  }
  lines.push('');
  lines.push(`**Endgame Combo Regressions**: ${endgameCombos.length - comboFailCount} / ${endgameCombos.length} passed.`);
  lines.push('');

  const report = lines.join('\n');
  console.log(report);

  const outDir = path.resolve(process.cwd(), opts.outDir);
  fs.mkdirSync(outDir, { recursive: true });
  const reportPath = path.join(outDir, 'parity-report.md');
  fs.writeFileSync(reportPath, report, 'utf8');
  console.log(`[Parity] Saved report: ${path.relative(process.cwd(), reportPath)}`);
  if (comboFailCount > 0) {
    process.exitCode = 1;
  }
}

// ==================== MAIN HARNESS WITH INCREMENTAL CHECKPOINTING ====================

function main(): void {
  const opts = parseArgs(process.argv.slice(2));
  const restoreRandom =
    opts.seed !== null ? installSeededRandom(opts.seed) : () => {};

  if (opts.mode === 'parity') {
    try {
      runProjectileParityArena(opts);
    } finally {
      restoreRandom();
    }
    return;
  }

  const outDir = path.resolve(process.cwd(), opts.outDir);
  fs.mkdirSync(outDir, { recursive: true });

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const runId = `bot_${opts.profile}_${opts.gear}_acts${opts.actStart}-${opts.actEnd}_${stamp}`;
  const ndjsonPath = path.join(outDir, `${runId}.ndjson`);
  const summaryPath = path.join(outDir, `${runId}.summary.md`);

  const plannedStages: StageConfig[] = [];
  for (let a = opts.actStart; a <= opts.actEnd; a += 1) {
    const act = getActConfig(a);
    for (const st of act.stages) {
      if (st.stageIndex >= opts.stageStart && st.stageIndex <= opts.stageEnd) {
        plannedStages.push(st);
      }
    }
  }

  console.log(
    `[Playtest] Starting ${runId} | profile=${opts.profile} | gear=${opts.gear} | stages=${plannedStages.length} | cutoffs: maxStages=${opts.maxStages}, maxDeaths=${opts.maxDeaths}, maxSimSec=${opts.maxSimSec}s`
  );

  const records: PlaytestStageRecord[] = [];
  let totalDeaths = 0;
  let totalSimSec = 0;
  let cutoffReason: string | undefined;

  const writeSummaryCheckpoint = (
    status: 'IN_PROGRESS' | 'COMPLETED' | 'CUTOFF_REACHED'
  ) => {
    const md = formatPlaytestSummaryMarkdown(records, {
      title: `Winghound Headless Bot Playtest (${opts.profile} · ${opts.gear})`,
      runId,
      status,
      cutoffReason,
      profile: opts.profile,
      gearPreset: opts.gear,
      seed: opts.seed ?? undefined,
    });
    const tmpPath = `${summaryPath}.tmp`;
    fs.writeFileSync(tmpPath, md, 'utf8');
    fs.renameSync(tmpPath, summaryPath);
  };

  try {
    for (const stage of plannedStages) {
      if (records.length >= opts.maxStages) {
        cutoffReason = `Reached --max-stages=${opts.maxStages}`;
        break;
      }
      if (totalDeaths >= opts.maxDeaths) {
        cutoffReason = `Reached --max-deaths=${opts.maxDeaths}`;
        break;
      }
      if (totalSimSec >= opts.maxSimSec) {
        cutoffReason = `Reached --max-sim-sec=${opts.maxSimSec}s`;
        break;
      }

      const rec = simulateStage(stage, opts);
      records.push(rec);
      totalSimSec += rec.durationSec;
      if (rec.outcome === 'death' || rec.outcome === 'timeout') {
        totalDeaths += 1;
      }

      // Incremental token/crash-safe checkpoint after EVERY stage
      fs.appendFileSync(ndjsonPath, `${JSON.stringify(rec)}\n`, 'utf8');
      writeSummaryCheckpoint('IN_PROGRESS');

      const flagStr = rec.flags.length > 0 ? ` FLAGS=[${rec.flags.join(',')}]` : '';
      const evStr = rec.waveEvents.length > 0 ? ` ev=${rec.waveEvents.join('+')}` : '';
      const dpsStr =
        rec.effectiveDps !== undefined
          ? ` dps=${rec.effectiveDps}${rec.dpsVsModelRatio ? `(${Math.round(rec.dpsVsModelRatio * 100)}%)` : ''}`
          : '';
      console.log(
        `  [${rec.stageCode} Lv${rec.areaLevel}] ${rec.outcome.toUpperCase().padEnd(7)} ${rec.durationSec.toFixed(1).padStart(5)}s | W${rec.waveReached}/${rec.totalWaves} | hits=${rec.hitsTaken} minHP=${rec.minHullPct}%${dpsStr} | drops=${rec.dropsSpawnedTotal} (maxWpnLv=${rec.maxWeaponDropIlvl})${evStr}${flagStr}`
      );
    }

    writeSummaryCheckpoint(cutoffReason ? 'CUTOFF_REACHED' : 'COMPLETED');
    console.log(`\n[Playtest] Saved NDJSON:  ${path.relative(process.cwd(), ndjsonPath)}`);
    console.log(`[Playtest] Saved Summary: ${path.relative(process.cwd(), summaryPath)}`);
    if (cutoffReason) {
      console.log(`[Playtest] Cutoff: ${cutoffReason}`);
    }
  } finally {
    restoreRandom();
  }
}

main();
