import fs from 'fs';
import {
  createAllOwnedSchematicProgress,
  ENDLESS_SCRIP_PER_CLEAR_UNITS,
  getSchematicPrice,
  SCHEMATIC_PRICE_CLEARS,
  SCHEMATICS,
} from '../src/game/schematics';
import { getCurrencyLevelScale, getItemSalvageValue } from '../src/game/bazaar';
import path from 'path';
import { evaluateBuildForAct, evaluateCastPlan } from '../src/game/balanceAnalyzer';
import { BIOME_ACT_REGISTRY, DEFAULT_BIOME_ACT } from '../src/game/biomes';
import {
  buildDevBTierKitForAct,
  buildDevBTierKitForDarkDepth,
  buildDevBTierKitForEndgameLevel,
  buildFinalMawStageConfig,
  getEternalLightStageConfig,
  getActConfig,
  getEndlessDarkStageConfig,
  getStageConfig,
  getAllowedModuleIdsForAct,
  getUnlockedModuleIdsForAct,
  pickDropCategoryForBias,
  resolveModuleDroughtKind,
  StageConfig,
} from '../src/game/campaign';
import {
  ALL_BOUNTY_MUTATOR_IDS,
  computeBountyScaling,
  computeBountyScalingForFrontier,
  getContractScalingFrontier,
  getBountyClearOrbChance,
  getBossRushRoundHpScale,
  getPrimaryBossKindForStage,
  rollBountyDropItemLevel,
} from '../src/game/bounties';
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
  evaluateDefenseMetrics,
  getScaledEnemyAttack,
  HEAVY_HIT_RAW_THRESHOLD,
  SILK_SCARF_COOLDOWN_SEC,
  SOUL_SHARD_KILL_ICD_SEC,
  stepEvasionEntropy,
} from '../src/game/defenseCompiler';
import { ENEMY_ARCHETYPES, EnemyBehaviorContext } from '../src/game/enemyRegistry';
import { updateSanctuaryZones, updateVolatileBlasts } from '../src/game/engine/hazardsSystem';
import {
  countAliveRegularWaveEnemies,
  getDynamicSpawnRateMult,
  getWaveMobCadenceRelax,
} from '../src/game/engine/wavePacing';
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
  PLAYER_BODY_CONTACT_RADIUS,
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
import { BountyContract, BountyMutatorId, BountyPillar, ModuleItem, Rarity, RelicId, WeaponItem } from '../src/game/types';
import { CASE_FILES } from '../src/game/caseFiles';
import {
  rollWaveModifier,
  WAVE_MODIFIER_HANDLERS,
  WaveModifierContext,
} from '../src/game/waveModifiers';

// ==================== CLI CONFIG & SEEDED PRNG ====================

type GearPreset = 'act_matched_b' | 'ilvl1_carry' | 'undergeared_minus1';
type PlaytestMode = 'campaign' | 'parity' | 'deep' | 'endless-audit' | 'bounty-audit' | 'scrip-audit';

interface PlaytestCliOptions {
  mode: PlaytestMode;
  actStart: number;
  actEnd: number;
  stageStart: number;
  stageEnd: number;
  depths: number[];
  progressionStages: number;
  profile: PilotProfileId;
  gear: GearPreset;
  maxStages: number;
  maxDeaths: number;
  maxSimSec: number;
  stageTimeoutSec: number;
  seed: number | null;
  outDir: string;
  bossId: string | null;
  bossForm: 1 | 2 | 3 | 4 | 5;
  bossPhase: 1 | 2 | 3;
  bossTier2: boolean;
}

interface PilotProfileConfig {
  id: PilotProfileId;
  reactionDelaySec: number;
  aimJitterDeg: number;
  dodgeThreatRadius: number;
  lootChaseDist: number;
}

const PILOT_PROFILES: Record<PilotProfileId, PilotProfileConfig> = {
  human_casual: {
    id: 'human_casual',
    reactionDelaySec: 0.3,
    aimJitterDeg: 7.0,
    dodgeThreatRadius: 125,
    lootChaseDist: 210,
  },
  human_avg: {
    id: 'human_avg',
    reactionDelaySec: 0.22,
    aimJitterDeg: 4.5,
    dodgeThreatRadius: 155,
    lootChaseDist: 260,
  },
  human_ace: {
    id: 'human_ace',
    reactionDelaySec: 0.15,
    aimJitterDeg: 2.5,
    dodgeThreatRadius: 190,
    lootChaseDist: 310,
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
    depths: [1, 15, 30, 45, 50],
    progressionStages: 12,
    profile: 'human_avg',
    gear: 'act_matched_b',
    maxStages: 16,
    maxDeaths: 8,
    maxSimSec: 1800,
    stageTimeoutSec: 180,
    seed: 42,
    outDir: 'playtest-logs',
    bossId: null,
    bossForm: 1,
    bossPhase: 1,
    bossTier2: false,
  };

  for (const arg of argv) {
    if (!arg.startsWith('--')) continue;
    const eqIdx = arg.indexOf('=');
    const key = eqIdx === -1 ? arg.slice(2) : arg.slice(2, eqIdx);
    const val = eqIdx === -1 ? '' : arg.slice(eqIdx + 1);

    if (
      key === 'mode' &&
      (val === 'campaign' ||
        val === 'parity' ||
        val === 'deep' ||
        val === 'endless-audit' ||
        val === 'bounty-audit' ||
        val === 'scrip-audit')
    ) {
      opts.mode = val;
    } else if (key === 'acts' && val) {
      [opts.actStart, opts.actEnd] = parseRange(val, 1, 8);
    } else if (key === 'stages' && val) {
      [opts.stageStart, opts.stageEnd] = parseRange(val, 1, 4);
    } else if (key === 'depths' && val) {
      const parsed = val
        .split(',')
        .map((s) => Math.max(1, Math.min(50, parseInt(s.trim(), 10) || 1)));
      if (parsed.length > 0) opts.depths = parsed;
    } else if (key === 'progression-stages' && val) {
      opts.progressionStages = Math.max(4, Math.min(30, parseInt(val, 10) || 12));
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
    } else if (key === 'boss' && val) {
      opts.bossId = val.toLowerCase();
    } else if (key === 'form' && val) {
      const f = Math.max(1, Math.min(5, parseInt(val, 10) || 1));
      opts.bossForm = f as 1 | 2 | 3 | 4 | 5;
    } else if (key === 'phase' && val) {
      const ph = Math.max(1, Math.min(3, parseInt(val, 10) || 1));
      opts.bossPhase = ph as 1 | 2 | 3;
    } else if (key === 'tier2') {
      opts.bossTier2 = val !== 'false' && val !== '0';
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
  sanctuaryZones: Array<{
    kind: 'ring' | 'sector';
    x: number;
    y: number;
    radius: number;
    sectorAngle: number;
    sectorHalfAngle: number;
  }>;
}

class HandicappedPilotAI {
  private profile: PilotProfileConfig;
  private buffer: PerceptionFrame[] = [];
  private maxBufferLen: number;
  private aimJitterRad = 0;
  private aimJitterTimer = 0;
  private smoothedMoveX = 0;
  private smoothedMoveY = 0;
  private strafeDir: 1 | -1 = 1;

  constructor(profile: PilotProfileConfig) {
    this.profile = profile;
    this.maxBufferLen = Math.max(1, Math.round(profile.reactionDelaySec * 60));
  }

  public step(
    world: EngineWorldState,
    dt: number
  ): { moveX: number; moveY: number; aimAngle: number } {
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
        ...world.enemies.flatMap((e) => (e.rook?.decoys ?? []).map((c) => ({ x: c.x, y: c.y, radius: 56 }))),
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
        // Rook duel (Phase 5): dive lines and strafing lanes are telegraphed strips.
        ...world.enemies.flatMap((e) => {
          const st = e.rook;
          if (!st) return [];
          const segs =
            (st.mode === 'dive_tell' || st.mode === 'dive') && st.dive
              ? [st.dive]
              : st.mode === 'lane_tell' || st.mode === 'strafe'
                ? st.lanes.slice(st.mode === 'strafe' ? st.laneIndex : 0)
                : [];
          return segs.flatMap((sg) => {
            const angle = Math.atan2(sg.by - sg.ay, sg.bx - sg.ax);
            const mx = (sg.ax + sg.bx) * 0.5;
            const my = (sg.ay + sg.by) * 0.5;
            return [
              { x: sg.ax, y: sg.ay, angle, halfWidth: 46 },
              { x: mx, y: my, angle, halfWidth: 46 },
            ];
          });
        }),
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
      sanctuaryZones: world.sanctuaryZones.map((sz) => ({
        kind: sz.kind,
        x: sz.x,
        y: sz.y,
        radius: sz.radius,
        sectorAngle: sz.sectorAngle,
        sectorHalfAngle: sz.sectorHalfAngle,
      })),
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

    // Prioritize flying inside active Nyx Sanctuary Safe Ring / Rotating Safe Sector
    if (perceived.sanctuaryZones.length > 0) {
      const sz = perceived.sanctuaryZones[0];
      let targetX = sz.x;
      let targetY = sz.y;
      if (sz.kind === 'sector') {
        const orbitR = 265;
        targetX = Math.max(90, Math.min(WORLD_W - 90, sz.x + Math.cos(sz.sectorAngle) * orbitR));
        targetY = Math.max(150, Math.min(WORLD_H - 80, sz.y + Math.sin(sz.sectorAngle) * orbitR));
      }
      const dx = targetX - p.x;
      const dy = targetY - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 28) {
        const urgency = sz.kind === 'ring' ? (dist > sz.radius * 0.72 ? 8.5 : 3.2) : 7.5;
        fx += (dx / Math.max(1, dist)) * urgency;
        fy += (dy / Math.max(1, dist)) * urgency;
      }
    }

    // Hold-the-Line objective pull when safe
    if (perceived.holdZone && !perceived.holdZone.completed) {
      const dx = perceived.holdZone.x - p.x;
      const dy = perceived.holdZone.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > perceived.holdZone.radius * 0.45) {
        const pull = Math.min(3.2, dist / 75);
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

    // 360° standoff ring positioning around threat centroid (Phase 0 · ORD-R9)
    const primaryTarget = this.pickTarget(perceived, p.x, p.y);
    if (perceived.enemies.length > 0) {
      let cx = 0;
      let cy = 0;
      let wSum = 0;
      let hasBoss = false;
      for (const e of perceived.enemies) {
        const w = e.isBossOrMini ? 2.5 : 1.0;
        if (e.isBossOrMini) hasBoss = true;
        cx += e.x * w;
        cy += e.y * w;
        wSum += w;
      }
      cx /= Math.max(1, wSum);
      cy /= Math.max(1, wSum);

      const dx = p.x - cx;
      const dy = p.y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const rx = dx / dist;
      const ry = dy / dist;
      const desiredR = 260;

      // Radial standoff spring toward d* = 260px
      const radialErr = Math.max(-1, Math.min(1, (desiredR - dist) / 140));
      fx += rx * radialErr * 1.15;
      fy += ry * radialErr * 1.15;

      // Tangential strafe (~0.6 rad/s equivalent), flipping direction if approaching a wall
      const tx = -ry * this.strafeDir;
      const ty = rx * this.strafeDir;
      const projX = p.x + tx * 95;
      const projY = p.y + ty * 95;
      if (projX < 85 || projX > WORLD_W - 85 || projY < 95 || projY > WORLD_H - 75) {
        this.strafeDir = this.strafeDir === 1 ? -1 : 1;
      }
      fx += -ry * this.strafeDir * 0.72;
      fy += rx * this.strafeDir * 0.72;

      // Mild below-boss preference when a top-anchored boss is active without parking on top of it
      if (hasBoss && primaryTarget?.isBossOrMini && p.y < primaryTarget.y + 80) {
        fy += 0.55;
      }
    } else {
      fx += Math.max(-1, Math.min(1, (WORLD_W * 0.5 - p.x) / 260)) * 0.65;
      fy += Math.max(-1, Math.min(1, (WORLD_H * 0.55 - p.y) / 220)) * 0.65;
    }

    // Arena edge margins
    if (p.x < 92) fx += ((92 - p.x) / 92) * 3.0;
    if (p.x > WORLD_W - 92) fx -= ((p.x - (WORLD_W - 92)) / 92) * 3.0;
    if (p.y < 110) fy += ((110 - p.y) / 110) * 2.5;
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

    return {
      moveX: this.smoothedMoveX,
      moveY: this.smoothedMoveY,
      aimAngle,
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

interface StageSimOverrides {
  customLoadout?: ReturnType<typeof buildStageLoadout>;
  enemyLevelOverride?: number;
  enemyAttackLevelOverride?: number;
  bountyMutatorId?: BountyMutatorId;
  companionBossKind?: EnemyKind;
  /** Phase 5: authored Boss Rush rounds (capstone), with the engine's between-round breather. */
  bossRush?: Array<{ kind: EnemyKind; hpScale: number; evoTier?: 1 | 2 | 3 | 4 | 5 }>;
  /** Phase 5: authored finale boss (Treasury's Vault King, Rook's duel). */
  finaleBossKind?: EnemyKind;
  /** Phase 5: hull % recorded at the start of each Boss Rush round. */
  roundHullLog?: number[];
  startAtFinaleWave?: boolean;
  sandboxStartPhase?: 1 | 2 | 3;
  bossMetrics?: {
    invulnSec: number;
    staggerSec: number;
    sanctuaryZonesSeen: number;
    phasePeak: number;
    damageBySource: Record<string, number>;
  };
}

function simulateStage(
  stage: StageConfig,
  opts: PlaytestCliOptions,
  overrides?: StageSimOverrides
): PlaytestStageRecord {
  const world = createInitialWorldState();
  const biome = BIOME_ACT_REGISTRY[stage.biomeId] ?? DEFAULT_BIOME_ACT;
  const loadout = overrides?.customLoadout ?? buildStageLoadout(stage, opts.gear);
  const pilot = new HandicappedPilotAI(PILOT_PROFILES[opts.profile]);
  const effectiveAreaLevel = overrides?.enemyLevelOverride ?? stage.areaLevel;
  const effectiveAttackLevel = overrides?.enemyAttackLevelOverride ?? effectiveAreaLevel;

  world.activeStage = stage;
  // Endless Dark sims model a pilot who owns every schematic (upper bound on drop variety).
  world.allowedModuleIds = getAllowedModuleIdsForAct(
    stage.isEndlessDark ? 4 : stage.actNumber,
    stage.isEndlessDark ? createAllOwnedSchematicProgress() : null
  );
  world.biomeRegularKinds = biome.regularEnemyKinds;
  if (overrides?.bountyMutatorId) {
    world.activeBounty = {
      contract: {
        id: 'sim_bounty',
        stageId: stage.id,
        variant: overrides.bossRush ? 'boss_rush' : overrides.companionBossKind ? 'double_boss' : 'standard',
        mutatorId: overrides.bountyMutatorId,
        companionBossKind: overrides.companionBossKind as BountyContract['companionBossKind'],
        createdAt: 0,
        source: 'dev',
      },
      scaling: {
        frontierLevel: stage.areaLevel,
        enemyLevel: effectiveAreaLevel,
        enemyAttackLevel: effectiveAttackLevel,
        buildTier: 'B',
        defenseTier: 'B',
        lootMinIlvl: stage.areaLevel,
        lootMaxIlvl: stage.areaLevel + 5,
        finaleChaseMin: stage.areaLevel + 3,
        finaleChaseMax: stage.areaLevel + 7,
        wardenChanceBoost: 0.08,
      },
      escrowItemCount: 0,
      escrowOrbCount: 0,
      escrowScrip: 0,
    };
  }
  world.totalStageWaves = overrides?.bossRush ? overrides.bossRush.length : stage.totalWaves;
  world.isSandboxRun = Boolean(overrides?.startAtFinaleWave);
  let pendingBossOverride: { hpScale: number; evoTier?: 1 | 2 | 3 | 4 | 5 } | null = null;
  world.sandboxStartPhase = overrides?.sandboxStartPhase ?? 1;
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
    const hpLevel = effectiveAreaLevel;
    const attackLevel = effectiveAttackLevel;
    const init = handler.initSpawn({ world, edge, forcedPos });
    const baseHp = getCanonicalEnemyHp(kind, hpLevel, isElite, isMiniboss);
    // Match engine.ts: Double Boss Bounties scale each boss to 62% HP so dual encounters stay crisp and fair
    const hp =
      overrides?.companionBossKind && handler.isBoss
        ? Math.max(1, Math.round(baseHp * 0.62))
        : baseHp;
    let armor = rollEnemyArmor(kind, hpLevel, isElite, isMiniboss, hp, {
      actNumber: stage.isEndlessDark ? 5 : stage.actNumber,
    });
    if (overrides?.bountyMutatorId === 'armored_fleet') {
      armor = Math.max(armor, Math.round(hp * (handler.isBoss ? 0.34 : 0.25)));
    }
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

    // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
    // Mirror engine.ts deep Endless Dark (D-15+, Lv 55+) Entry Ward (75% DR) on elites/minibosses/bosses
    const isDarkWardEligible =
      Boolean(stage.isEndlessDark) &&
      hpLevel >= 55 &&
      (handler.isBoss || isMiniboss || isElite);
    const spawnWardSec = isDarkWardEligible
      ? handler.isBoss
        ? 2.2
        : isMiniboss
          ? 1.5
          : 1.0
      : 0;

    const isTier2BossUnit = Boolean(stage.isTier2Boss && handler.isBoss);
    const bossOverride = handler.isBoss ? pendingBossOverride : null;
    if (bossOverride) pendingBossOverride = null;
    const scaledHp = bossOverride ? Math.max(1, Math.round(hp * bossOverride.hpScale)) : hp;
    const unit: EnemyUnit = {
      id: world.nextEnemyId++,
      kind,
      level: attackLevel,
      x: init.x,
      y: init.y,
      vx: init.vx,
      vy: init.vy,
      angle: Math.PI / 2,
      radius: handler.getRadius(isElite, isMiniboss),
      hp: scaledHp,
      maxHp: scaledHp,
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
      isTier2: isTier2BossUnit,
      bossEvolutionTier: handler.isBoss ? bossOverride?.evoTier ?? stage.bossEvolutionTier : undefined,
      spawnEdge: edge,
      entryGraceTimer: edge !== 'top' ? 0.65 : 0,
      spawnWardTimer: spawnWardSec,
      spawnWardMax: spawnWardSec,
      treasureDir: init.treasureDir,
      treasureBaseY: init.treasureBaseY,
      sparkleTimer: 0,
    };
    if (
      handler.isBoss &&
      overrides?.sandboxStartPhase &&
      overrides.sandboxStartPhase > 1
    ) {
      unit.y = Math.max(unit.y, 130);
      if (overrides.sandboxStartPhase === 2) {
        unit.phase = 2;
        unit.hp = Math.max(1, Math.round(unit.maxHp * 0.66));
        unit.phaseSetpieceDone = 2;
      } else {
        unit.phase = 3;
        unit.hp = Math.max(1, Math.round(unit.maxHp * 0.33));
        unit.phaseSetpieceDone = 3;
      }
      unit.bossLullTimer = 0.6;
    }
    world.enemies.push(unit);
    return unit;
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
    if (overrides?.bountyMutatorId === 'overcharged_munitions') {
      rawDamage = Math.round(rawDamage * 1.14);
    }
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
      overrides?.bountyMutatorId === 'volatile_elites' &&
      (e.isElite || e.isMiniboss) &&
      !ENEMY_ARCHETYPES[e.kind].isBoss
    ) {
      const blastAtk = getScaledEnemyAttack('body_collision', effectiveAttackLevel, true);
      const emberAtk = getScaledEnemyAttack('warlock_bolt', effectiveAttackLevel, true);
      const isMini = Boolean(e.isMiniboss);
      world.volatileBlasts.push({
        x: e.x,
        y: e.y,
        radius: isMini ? 122 : 96,
        age: 0,
        duration: isMini ? 1.02 : 0.94,
        damage: Math.round(blastAtk.damage * (isMini ? 1.25 : 1.15)),
        accuracy: blastAtk.accuracy,
        shrapnelCount: isMini ? 8 : 6,
        shrapnelAngleOffset: Math.atan2(p.y - e.y, p.x - e.x),
        shrapnelSpeed: isMini ? 245 : 225,
        shrapnelDamage: Math.round(emberAtk.damage * (isMini ? 1.05 : 0.9)),
      });
    }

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

    if (e.swarmPackId !== undefined) {
      const rem = (world.swarmPackRemaining[e.swarmPackId] ?? 1) - 1;
      if (rem > 0) {
        world.swarmPackRemaining[e.swarmPackId] = rem;
        return;
      }
      delete world.swarmPackRemaining[e.swarmPackId];
      const luckBoost = world.activeWaveModifier?.rarityLuckBoost ?? 0;
      const stageDiminish = getStageDropDiminishingMult(world.stageRegularDropsSpawned);
      if (Math.random() < 0.55 * stageDiminish) {
        world.waveRegularDropsSpawned += 1;
        world.stageRegularDropsSpawned += 1;
        const dropKind = pickDropCategoryForBias(stage.dropBias, world.dropsSinceWeapon);
        const dropLevel = rollStageDropItemLevel(
          stage.actNumber,
          stage.stageIndex,
          e.level,
          dropKind,
          'elite',
          false
        );
        spawnPhysicalLoot(e.x, e.y, dropKind, dropLevel, 'elite', undefined, luckBoost);
      }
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
    world.spawnWarnings = [];
    world.flakZones = [];
    world.lavaFissures = [];
    world.runeSeals = [];
    world.webSlowZones = [];
    world.bossBeams = [];
    world.sanctuaryZones = [];
    world.swarmPackRemaining = {};
    p.webSlowed = false;
    world.flakCooldown = 0;
    world.modifierClearCrateAwarded = false;
    world.waveRegularDropsSpawned = 0;

    // Phase 5 capstone: one round per wave, +25% max hull and a full shield between rounds.
    if (overrides?.bossRush) {
      world.activeWaveModifier = null;
      const round = overrides.bossRush[Math.min(overrides.bossRush.length - 1, waveNum - 1)];
      if (waveNum > 1) {
        p.hp = Math.min(p.maxHp, Math.round(p.hp + p.maxHp * 0.25));
        p.shield = p.maxShield;
      }
      overrides.roundHullLog?.push(Math.round((p.hp / Math.max(1, p.maxHp)) * 100));
      pendingBossOverride = { hpScale: round.hpScale, evoTier: round.evoTier };
      world.waveSpawnQueue.push({ kind: round.kind, delay: 0.9 });
      return;
    }
    const isFinaleWave = waveNum >= stage.totalWaves;
    if (isFinaleWave) {
      world.activeWaveModifier = null;
      const escortKind = biome.regularEnemyKinds[0];
      if (overrides?.finaleBossKind) {
        world.waveSpawnQueue.push({ kind: overrides.finaleBossKind, delay: 0.9 });
      } else if (stage.isBossStage || overrides?.companionBossKind) {
        const primaryBoss = overrides?.companionBossKind
          ? getPrimaryBossKindForStage(stage.id)
          : stage.finaleEnemyKind;
        world.waveSpawnQueue.push({ kind: primaryBoss, delay: 0.9 });
        if (overrides?.companionBossKind) {
          world.waveSpawnQueue.push({ kind: overrides.companionBossKind, delay: 2.2 });
        }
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

    const bountyMut = overrides?.bountyMutatorId;
    const modifier = bountyMut
      ? null
      : rollWaveModifier(
          waveNum,
          world.lastWaveModifierId,
          world.campaignModifierCount,
          stage.totalWaves,
          stage.actNumber,
          world.stageModifierTriggered
        );
    world.activeWaveModifier = modifier;
    const modHandler = modifier
      ? WAVE_MODIFIER_HANDLERS[modifier.id]
      : bountyMut === 'flak_barrage'
        ? WAVE_MODIFIER_HANDLERS.flak_barrage
        : bountyMut === 'ace_squadron'
          ? WAVE_MODIFIER_HANDLERS.ace_squadron
          : bountyMut === 'crosswind'
            ? WAVE_MODIFIER_HANDLERS.hold_the_line
            : null;
    if (modifier && modHandler) {
      world.lastWaveModifierId = modifier.id;
      world.campaignModifierCount += 1;
      world.stageModifierTriggered = true;
      world.stageWaveEvents.push(modifier.id);
    }
    if (bountyMut === 'flak_barrage') {
      WAVE_MODIFIER_HANDLERS.flak_barrage.setupWave(modifierCtx, waveNum);
    } else if (bountyMut === 'crosswind') {
      if (WAVE_MODIFIER_HANDLERS.hold_the_line.setupWave(modifierCtx, waveNum)) {
        return;
      }
    } else if (modHandler && modifier && modHandler.setupWave(modifierCtx, waveNum)) {
      return;
    }

    const baseCount = biome.getWaveBaseCount(waveNum, stage.isBossStage);
    const delayBase = biome.getWaveBaseDelay(waveNum, stage.isBossStage);
    const stageDensityBonus = stage.stageIndex >= 3 ? 1 : 0;
    const stageDelayMult = 1 - stageDensityBonus * 0.025;
    const rawBase = baseCount + stageDensityBonus;
    const bountyCountMult =
      bountyMut === 'swarm' ? 1.25 : bountyMut === 'ace_squadron' ? 1.1 : 1.0;
    const bountyDelayMult = bountyMut === 'swarm' ? 0.88 : 1.0;
    const scaledCount = Math.min(
      25,
      Math.max(
        rawBase,
        Math.round(rawBase * (modifier ? modifier.enemyCountMult : bountyCountMult))
      )
    );
    const scaledDelay = Math.max(
      0.34,
      delayBase * stageDelayMult * (modifier ? modifier.spawnDelayMult : bountyDelayMult)
    );

    let eliteIndices: Set<number>;
    if (modHandler?.selectEliteIndices && modifier) {
      eliteIndices = modHandler.selectEliteIndices(waveNum, scaledCount);
    } else {
      eliteIndices = new Set<number>();
      if (waveNum >= 2 || Boolean(bountyMut)) eliteIndices.add(scaledCount - 1);
      if (Boolean(bountyMut) && scaledCount >= 6) {
        eliteIndices.add(Math.floor(scaledCount * 0.5));
      }
      if (bountyMut === 'ace_squadron') {
        eliteIndices.add(Math.max(0, Math.floor(scaledCount * 0.25)));
        eliteIndices.add(Math.min(scaledCount - 1, Math.floor(scaledCount * 0.78)));
      }
      if (bountyMut === 'volatile_elites') {
        eliteIndices.add(Math.max(0, Math.floor(scaledCount * 0.22)));
        eliteIndices.add(Math.min(scaledCount - 1, Math.floor(scaledCount * 0.72)));
      }
    }

    const swarmEdges: SpawnEdge[] = ['top', 'left', 'right', 'bottom'];
    for (let i = 0; i < scaledCount; i += 1) {
      const kind = biome.pickWaveEnemyKind(waveNum, stage.emphasisEnemyKind);
      world.waveSpawnQueue.push({
        kind,
        delay: i === 0 ? 0.5 : scaledDelay,
        isElite: eliteIndices.has(i),
        edge:
          modHandler?.pickSpawnEdge && modifier
            ? modHandler.pickSpawnEdge()
            : bountyMut === 'swarm'
              ? swarmEdges[(i + waveNum) % swarmEdges.length]
              : 'top',
      });
    }

    // Deep Endless Dark (Depth 21+) Swarm Formations
    const depth = stage.isEndlessDark ? (stage.endlessDepth ?? 0) : 0;
    if (depth >= 21 && !stage.isBossStage && waveNum <= stage.preFinaleWaves) {
      const useLocustRibbon = (depth + waveNum) % 2 === 0;
      const packId = world.nextSwarmPackId++;
      if (useLocustRibbon) {
        const ribbonCount = Math.min(16, 10 + Math.floor((depth - 21) / 5));
        const swarmDir: 1 | -1 = waveNum % 2 === 0 ? -1 : 1;
        const edge: SpawnEdge = swarmDir === 1 ? 'left' : 'right';
        world.swarmPackRemaining[packId] = ribbonCount;
        for (let s = 0; s < ribbonCount; s += 1) {
          world.waveSpawnQueue.push({
            kind: 'void_locust',
            delay: s === 0 ? 0.9 : 0.14,
            edge,
            swarmPackId: packId,
            swarmRibbonIndex: s,
            swarmDir,
          });
        }
      } else {
        const miteCount = Math.min(14, 10 + Math.floor((depth - 21) / 7));
        world.swarmPackRemaining[packId] = miteCount;
        for (let s = 0; s < miteCount; s += 1) {
          world.waveSpawnQueue.push({
            kind: 'void_mite',
            delay: s === 0 ? 0.85 : 0.13,
            edge: s % 2 === 0 ? 'left' : 'right',
            swarmPackId: packId,
            swarmRibbonIndex: s,
          });
        }
      }
    }
  };

  if (overrides?.startAtFinaleWave) {
    world.wave = stage.totalWaves;
    setupWave(stage.totalWaves);
  } else {
    setupWave(1);
  }
  const dt = 1 / 60;
  const maxSteps = Math.ceil(opts.stageTimeoutSec * 60);
  const seenSanctuary = new Set<object>();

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
    if (world.swarmTriggerIcd > 0) {
      world.swarmTriggerIcd = Math.max(0, world.swarmTriggerIcd - dt);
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
    const maxSpeed = 335 * speedMult;
    p.vx += (ctrl.moveX * maxSpeed - p.vx) * Math.min(1, 16 * dt);
    p.vy += (ctrl.moveY * maxSpeed - p.vy) * Math.min(1, 16 * dt);
    p.x = Math.max(24, Math.min(WORLD_W - 24, p.x + p.vx * dt));
    p.y = Math.max(24, Math.min(WORLD_H - 24, p.y + p.vy * dt));
    p.stillnessRatio = Math.max(0, Math.min(1, 1 - Math.hypot(p.vx, p.vy) / 190));

    // Aim target point for sky-dropped ordnance (Dive-Siren Shell)
    let closestTarget: EnemyUnit | null = null;
    let closestD2 = Infinity;
    for (let ei = 0; ei < world.enemies.length; ei += 1) {
      const e = world.enemies[ei];
      if (e.hp <= 0) continue;
      const d2 = (e.x - p.x) * (e.x - p.x) + (e.y - p.y) * (e.y - p.y);
      if (d2 < closestD2) {
        closestD2 = d2;
        closestTarget = e;
      }
    }
    if (closestTarget) {
      p.aimTargetX = Math.max(36, Math.min(WORLD_W - 36, closestTarget.x));
      p.aimTargetY = Math.max(36, Math.min(WORLD_H - 36, closestTarget.y));
    } else {
      p.aimTargetX = Math.max(36, Math.min(WORLD_W - 36, p.x + Math.cos(p.aimAngle) * 320));
      p.aimTargetY = Math.max(36, Math.min(WORLD_H - 36, p.y + Math.sin(p.aimAngle) * 320));
    }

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
      const anchorSpeedScale = 1 + (block.anchorAttackSpeedBonus ?? 0) * p.stillnessRatio;
      p.fireTimer = Math.max(
        0.06,
        block.castInterval / anchorSpeedScale + (wrapped ? world.castPlan.cycleResetDelay : 0)
      );
      const noseX = p.x + Math.cos(p.aimAngle) * 20;
      const noseY = p.y + Math.sin(p.aimAngle) * 20;
      emitCastNode(
        world,
        block,
        noseX,
        noseY,
        p.aimAngle,
        0.8,
        -1,
        handleEnemyDeath
      );
    }

    // Wave spawner & modifier lifecycle
    const modHandler = world.activeWaveModifier
      ? WAVE_MODIFIER_HANDLERS[world.activeWaveModifier.id]
      : null;

    if (world.waveSpawnQueue.length > 0) {
      const aliveRegular = countAliveRegularWaveEnemies(world.enemies);
      const spawnRateMult = getDynamicSpawnRateMult(aliveRegular, world.waveSpawnQueue[0]);
      world.waveSpawnTimer -= dt * spawnRateMult;
      while (world.waveSpawnQueue.length > 0 && world.waveSpawnTimer <= 0) {
        const next = world.waveSpawnQueue.shift()!;
        const edge = next.edge ?? 'top';
        const deferred = modHandler?.onQueuePop?.(modifierCtx, next) ?? false;
        if (!deferred) {
          const spawned = spawnEnemy(
            next.kind,
            next.isElite,
            edge,
            undefined,
            next.isMiniboss,
            next.minibossName
          );
          if (next.swarmPackId !== undefined) spawned.swarmPackId = next.swarmPackId;
          if (next.swarmRibbonIndex !== undefined) spawned.swarmRibbonIndex = next.swarmRibbonIndex;
          if (next.swarmDir !== undefined) spawned.swarmDir = next.swarmDir;
        }
        world.waveSpawnTimer = world.waveSpawnQueue[0]?.delay ?? 0;
      }
    }
    const activeBountyModHandler =
      !world.activeWaveModifier && overrides?.bountyMutatorId === 'flak_barrage'
        ? WAVE_MODIFIER_HANDLERS.flak_barrage
        : !world.activeWaveModifier && overrides?.bountyMutatorId === 'crosswind'
          ? WAVE_MODIFIER_HANDLERS.hold_the_line
          : null;
    const effectiveModHandler = modHandler ?? activeBountyModHandler;
    if (world.waveSpawnQueue.length === 0) {
      const blocking = effectiveModHandler ? effectiveModHandler.isBlockingWaveClear(world) : false;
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

    // Bounty mutator per-frame updates (crosswind lateral push & volatile_elites blasts)
    if (overrides?.bountyMutatorId === 'crosswind') {
      world.crosswindTimer += dt;
      const cycle = 4.6;
      const gustDuration = 3.1;
      const phase = world.crosswindTimer % cycle;
      const cycleIdx = Math.floor(world.crosswindTimer / cycle);
      if (phase < gustDuration) {
        world.crosswindDir = cycleIdx % 2 === 0 ? 1 : -1;
        const env = Math.sin((phase / gustDuration) * Math.PI);
        world.crosswindStrength = env;
        p.x = Math.max(24, Math.min(WORLD_W - 24, p.x + 185 * env * world.crosswindDir * dt));
      } else {
        world.crosswindDir = 0;
        world.crosswindStrength = 0;
      }
    }
    updateVolatileBlasts(world, dt, damagePlayer);

    effectiveModHandler?.update(modifierCtx, dt);
    rebuildEnemySpatialGrid(world);

    // Update enemies
    for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
      const e = world.enemies[i];
      e.stateTimer += dt;
      if (e.entryGraceTimer && e.entryGraceTimer > 0) {
        e.entryGraceTimer = Math.max(0, e.entryGraceTimer - dt);
      }
      if (e.spawnWardTimer && e.spawnWardTimer > 0) {
        e.spawnWardTimer = Math.max(0, e.spawnWardTimer - dt);
      }
      if ((e.invulnTimer ?? 0) > 0) {
        e.invulnTimer = Math.max(0, (e.invulnTimer ?? 0) - dt);
        if (overrides?.bossMetrics && ENEMY_ARCHETYPES[e.kind].isBoss) {
          overrides.bossMetrics.invulnSec += dt;
        }
      }
      if ((e.staggerTimer ?? 0) > 0) {
        e.staggerTimer = Math.max(0, (e.staggerTimer ?? 0) - dt);
        if (overrides?.bossMetrics && ENEMY_ARCHETYPES[e.kind].isBoss) {
          overrides.bossMetrics.staggerSec += dt;
        }
        if ((e.staggerTimer ?? 0) <= 0) {
          e.staggerDamageMult = 1;
        }
      }
      if (overrides?.bossMetrics && ENEMY_ARCHETYPES[e.kind].isBoss) {
        overrides.bossMetrics.phasePeak = Math.max(overrides.bossMetrics.phasePeak, e.phase);
      }
      const dxToP = p.x - e.x;
      const dyToP = p.y - e.y;
      const angleToP = Math.atan2(dyToP, dxToP);
      const canFire = (e.entryGraceTimer ?? 0) <= 0;
      const handler = ENEMY_ARCHETYPES[e.kind];
      const prevActiveEnemyBullets = world.activeEnemyBulletCount;
      const prevFissuresLen = world.lavaFissures.length;
      const prevSealsLen = world.runeSeals.length;
      world.activeEnemyUpdateKind = e.kind;
      const res = handler.update(e, enemyBehaviorCtx, dt, angleToP, canFire);
      world.activeEnemyUpdateKind = null;
      if (
        world.activeEnemyBulletCount > prevActiveEnemyBullets &&
        !handler.isBoss &&
        !e.isMiniboss &&
        e.fireCooldown >= 0.45
      ) {
        e.fireCooldown *= getWaveMobCadenceRelax(stage, Boolean(overrides?.bountyMutatorId));
      }
      for (let fi = prevFissuresLen; fi < world.lavaFissures.length; fi += 1) {
        if (!world.lavaFissures[fi].ownerKind) world.lavaFissures[fi].ownerKind = e.kind;
      }
      for (let si = prevSealsLen; si < world.runeSeals.length; si += 1) {
        if (!world.runeSeals[si].ownerKind) world.runeSeals[si].ownerKind = e.kind;
      }
      if (res === 'remove') {
        if (e.swarmPackId !== undefined && world.swarmPackRemaining[e.swarmPackId] !== undefined) {
          world.swarmPackRemaining[e.swarmPackId] -= 1;
          if (world.swarmPackRemaining[e.swarmPackId] <= 0) {
            delete world.swarmPackRemaining[e.swarmPackId];
          }
        }
        world.enemies.splice(i, 1);
        continue;
      }
      if (handler.dealsBodyCollisionDamage && !e.rook?.intangible && p.invulnTimer <= 0) {
        const hitDist = e.radius * 0.84 + PLAYER_BODY_CONTACT_RADIUS;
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
        const hitScale = b.radius >= 60 ? 0.95 : 0.88;
        const rr = b.radius * hitScale + PLAYER_HITBOX_RADIUS;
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
        if (s.gateRotSpeed) {
          s.gateAngle = (s.gateAngle ?? 0) + s.gateRotSpeed * dt;
        }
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

    // Update Nyx Sanctuary Safe-Ring / Rotating Safe-Sector Setpieces
    for (const sz of world.sanctuaryZones) {
      if (!seenSanctuary.has(sz)) {
        seenSanctuary.add(sz);
        if (overrides?.bossMetrics) overrides.bossMetrics.sanctuaryZonesSeen += 1;
      }
    }
    updateSanctuaryZones(world, dt, (raw, acc, isBoss, isHeavy, src) => {
      damagePlayer(raw, acc, isHeavy, isBoss, src ?? 'boss_nyx_void.sanctuary');
    });
    if (overrides?.bossMetrics) {
      overrides.bossMetrics.damageBySource = { ...world.stageDamageTakenBySource };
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

    // Mirror engine.ts: Boss Rush rounds before the last advance to the next boss instead of ending.
    if (overrides?.bossRush && world.bossLootWindowSec > 0 && world.wave < world.totalStageWaves) {
      world.bossLootWindowSec = 0;
      world.waveClearGraceSec = 1.6;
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
  const projSpeed = Math.max(200, castPlan.blocks[0]?.speed ?? 600);
  const bossBaseY = 128;
  // Module-agnostic parity range (ORD-R9): identical standoff for all archetypes
  const playerBaseY = bossBaseY + 260;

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
      // Player tracks boss laterally at uniform combat distance (ORD-R9)
      const trackGain = 0.68;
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
      const swarmPlayerY = 425;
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
      p.aimTargetX = Math.max(36, Math.min(WORLD_W - 36, leadX));
      p.aimTargetY = Math.max(36, Math.min(WORLD_H - 36, leadY));
    }
    p.stillnessRatio = Math.max(0, Math.min(1, 1 - Math.hypot(p.vx, p.vy) / 190));

    p.fireTimer -= dt;
    if (p.fireTimer <= 0 && world.castPlan && world.castPlan.blocks.length > 0) {
      const blocks = world.castPlan.blocks;
      const block = blocks[p.castBlockCursor % blocks.length];
      const nextCursor = (p.castBlockCursor + 1) % blocks.length;
      const wrapped = nextCursor === 0;
      p.castBlockCursor = nextCursor;
      const anchorSpeedScale = 1 + (block.anchorAttackSpeedBonus ?? 0) * p.stillnessRatio;
      p.fireTimer = Math.max(
        0.06,
        block.castInterval / anchorSpeedScale + (wrapped ? world.castPlan.cycleResetDelay : 0)
      );
      const noseX = p.x + Math.cos(p.aimAngle) * 20;
      const noseY = p.y + Math.sin(p.aimAngle) * 20;
      emitCastNode(world, block, noseX, noseY, p.aimAngle, 0.75, -1, handleDeath);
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

// ==================== DEEP ENDGAME 60HZ STRESS SUITE (--mode=deep) ====================

function buildCustomDarkLoadout(
  label: string,
  depth: number,
  weaponId: string,
  modIds: string[],
  gearIlvl: number,
  rarity: Rarity = 'ace'
): ReturnType<typeof buildStageLoadout> {
  const bKit = buildDevBTierKitForDarkDepth(depth);
  const weapon = createWeaponItem(weaponId, rarity, {
    forcedSlots: modIds.length,
    forcedLockedSlots: {},
    itemLevel: gearIlvl,
  });
  const openSlots: Record<number, ModuleItem | null> = {};
  modIds.forEach((mId, idx) => {
    openSlots[idx] = createModuleItem(mId, rarity, false, gearIlvl);
  });
  const castPlan = compileCastPlan(weapon, openSlots);
  const defenseProfile = compileDefenseProfile(bKit.defenseGrid, []);
  const stage = getEndlessDarkStageConfig(depth);
  const darkEval = evaluateBuildForAct(castPlan, weapon, stage.actNumber, undefined, {
    areaLevelOverride: stage.areaLevel,
    isEndlessDark: true,
  });
  return {
    castPlan,
    defenseProfile,
    ownedRelics: [] as RelicId[],
    loadoutSummary: `${label} (Lv${gearIlvl}/${modIds.length}s)`,
    weaponIlvl: weapon.itemLevel,
    avgLoadoutIlvl: gearIlvl,
    buildTier: darkEval.tier,
    buildDps: darkEval.singleTargetDps,
    buildSwarmDps: darkEval.swarmDps,
  };
}

function buildDarkBTierLoadout(depth: number, evalStageDepth = depth): ReturnType<typeof buildStageLoadout> {
  const kit = buildDevBTierKitForDarkDepth(depth);
  const weapon = kit.weapons[0];
  const castPlan = compileCastPlan(weapon, kit.openSlots);
  const defenseProfile = compileDefenseProfile(kit.defenseGrid, []);
  const stage = getEndlessDarkStageConfig(evalStageDepth);
  const darkEval = evaluateBuildForAct(castPlan, weapon, stage.actNumber, undefined, {
    areaLevelOverride: stage.areaLevel,
    isEndlessDark: true,
  });
  return {
    castPlan,
    defenseProfile,
    ownedRelics: [] as RelicId[],
    loadoutSummary: `D-${depth} B-Tier (Lv${weapon.itemLevel}/${weapon.totalSlots}s)`,
    weaponIlvl: weapon.itemLevel,
    avgLoadoutIlvl: weapon.itemLevel,
    buildTier: darkEval.tier,
    buildDps: darkEval.singleTargetDps,
    buildSwarmDps: darkEval.swarmDps,
  };
}

function getDeepGauntletSpecs(depth: number): Array<{
  label: string;
  weaponId: string;
  mods: string[];
}> {
  const slots = depth >= 30 ? 8 : depth >= 15 ? 7 : 6;
  return [
    {
      label: 'Rotary Crit-Vortex Loop',
      weaponId: 'clockwork_rotary',
      mods:
        slots >= 8
          ? ['deadeye_lens', 'sniper_choke', 'tri_fan', 'rapid_breech', 'rivet_bolt', 'on_crit_trigger', 'heavy_brass', 'magneto_snare']
          : slots === 7
            ? ['deadeye_lens', 'sniper_choke', 'tri_fan', 'rivet_bolt', 'on_crit_trigger', 'heavy_brass', 'magneto_snare']
            : ['deadeye_lens', 'tri_fan', 'rivet_bolt', 'on_crit_trigger', 'heavy_brass', 'magneto_snare'],
    },
    {
      label: 'Rotary Glaive→Mine Cleave',
      weaponId: 'clockwork_rotary',
      mods:
        slots >= 8
          ? ['deadeye_lens', 'tri_fan', 'rapid_breech', 'gyro_glaive', 'on_hit_trigger', 'heavy_brass', 'splitting_fork', 'clockwork_mine']
          : slots === 7
            ? ['deadeye_lens', 'tri_fan', 'gyro_glaive', 'on_hit_trigger', 'heavy_brass', 'splitting_fork', 'clockwork_mine']
            : ['tri_fan', 'gyro_glaive', 'on_hit_trigger', 'heavy_brass', 'splitting_fork', 'clockwork_mine'],
    },
    {
      label: 'Gale-Force Lance→Mine',
      weaponId: 'galeforce_twin',
      mods:
        slots >= 8
          ? ['deadeye_lens', 'sniper_choke', 'twin_barrel', 'rapid_breech', 'soul_shard_lance', 'on_crit_trigger', 'heavy_brass', 'clockwork_mine']
          : slots === 7
            ? ['deadeye_lens', 'sniper_choke', 'twin_barrel', 'soul_shard_lance', 'on_crit_trigger', 'heavy_brass', 'clockwork_mine']
            : ['deadeye_lens', 'twin_barrel', 'soul_shard_lance', 'on_crit_trigger', 'heavy_brass', 'clockwork_mine'],
    },
    {
      label: 'Monolith Choke 2×2 Rivet',
      weaponId: 'monolith_rail',
      mods:
        slots >= 8
          ? ['deadeye_lens', 'sniper_choke', 'twin_barrel', 'twin_barrel', 'rapid_breech', 'rivet_bolt', 'on_crit_trigger', 'clockwork_mine']
          : slots === 7
            ? ['deadeye_lens', 'sniper_choke', 'twin_barrel', 'twin_barrel', 'rivet_bolt', 'on_crit_trigger', 'clockwork_mine']
            : ['deadeye_lens', 'sniper_choke', 'twin_barrel', 'twin_barrel', 'rapid_breech', 'rivet_bolt'],
    },
    {
      label: 'Spitfire Choke 2×2 Flak',
      weaponId: 'spitfire_micro',
      mods:
        slots >= 8
          ? ['sniper_choke', 'twin_barrel', 'twin_barrel', 'piercing_nose', 'deadeye_lens', 'flak_canister', 'on_hit_trigger', 'arc_spark']
          : slots === 7
            ? ['sniper_choke', 'twin_barrel', 'twin_barrel', 'piercing_nose', 'deadeye_lens', 'heavy_brass', 'flak_canister']
            : ['sniper_choke', 'twin_barrel', 'twin_barrel', 'piercing_nose', 'deadeye_lens', 'flak_canister'],
    },
    {
      label: 'Valkyrie Bounce Mine',
      weaponId: 'valkyrie_seeker',
      mods:
        slots >= 8
          ? ['ricochet_rim', 'tri_fan', 'sawtooth_disc', 'on_bounce_trigger', 'heavy_brass', 'deadeye_lens', 'whisker_seeker', 'clockwork_mine']
          : slots === 7
            ? ['ricochet_rim', 'tri_fan', 'sawtooth_disc', 'on_bounce_trigger', 'heavy_brass', 'deadeye_lens', 'clockwork_mine']
            : ['ricochet_rim', 'tri_fan', 'sawtooth_disc', 'on_bounce_trigger', 'heavy_brass', 'clockwork_mine'],
    },
    {
      label: 'Spark-Coil Napalm+Pulse',
      weaponId: 'sparkcoil_detonator',
      mods:
        slots >= 8
          ? ['thermal_overpressure', 'rapid_breech', 'deadeye_lens', 'napalm_canister', 'fuse_timer_trigger', 'heavy_brass', 'twin_barrel', 'arc_spark']
          : slots === 7
            ? ['thermal_overpressure', 'rapid_breech', 'napalm_canister', 'fuse_timer_trigger', 'heavy_brass', 'twin_barrel', 'arc_spark']
            : ['thermal_overpressure', 'rapid_breech', 'napalm_canister', 'fuse_timer_trigger', 'heavy_brass', 'arc_spark'],
    },
    {
      label: 'Brimstone Mortar→Napalm',
      weaponId: 'brimstone_flak',
      mods:
        slots >= 8
          ? ['thermal_overpressure', 'heavy_brass', 'twin_barrel', 'magma_mortar', 'on_expire_trigger', 'thermal_overpressure', 'heavy_drift', 'napalm_canister']
          : slots === 7
            ? ['thermal_overpressure', 'heavy_brass', 'magma_mortar', 'on_expire_trigger', 'thermal_overpressure', 'heavy_drift', 'napalm_canister']
            : ['thermal_overpressure', 'heavy_brass', 'magma_mortar', 'on_expire_trigger', 'thermal_overpressure', 'napalm_canister'],
    },
    {
      label: 'Bulldog Heavy Expire Mine',
      weaponId: 'bullpup_breech',
      mods:
        slots >= 8
          ? ['deadeye_lens', 'heavy_brass', 'tri_fan', 'sniper_choke', 'rivet_bolt', 'on_expire_trigger', 'heavy_brass', 'clockwork_mine']
          : slots === 7
            ? ['deadeye_lens', 'heavy_brass', 'tri_fan', 'rivet_bolt', 'on_expire_trigger', 'heavy_brass', 'clockwork_mine']
            : ['deadeye_lens', 'heavy_brass', 'twin_barrel', 'rivet_bolt', 'on_expire_trigger', 'clockwork_mine'],
    },
    {
      label: 'Sopwith Arc→Bounce Mine',
      weaponId: 'sopwith_rivet',
      mods:
        slots >= 8
          ? ['ricochet_rim', 'rapid_breech', 'arc_spark', 'on_bounce_trigger', 'deadeye_lens', 'heavy_brass', 'splitting_fork', 'clockwork_mine']
          : slots === 7
            ? ['ricochet_rim', 'arc_spark', 'on_bounce_trigger', 'deadeye_lens', 'heavy_brass', 'splitting_fork', 'clockwork_mine']
            : ['ricochet_rim', 'arc_spark', 'on_bounce_trigger', 'deadeye_lens', 'heavy_brass', 'clockwork_mine'],
    },
    {
      label: 'Rotary Cleave Glaive-Kill',
      weaponId: 'clockwork_rotary',
      mods:
        slots >= 8
          ? ['piercing_nose', 'splitting_fork', 'whisker_seeker', 'rapid_breech', 'gyro_glaive', 'on_kill_trigger', 'brass_nova', 'arc_spark']
          : slots === 7
            ? ['piercing_nose', 'splitting_fork', 'whisker_seeker', 'gyro_glaive', 'on_kill_trigger', 'brass_nova', 'arc_spark']
            : ['piercing_nose', 'splitting_fork', 'gyro_glaive', 'on_kill_trigger', 'brass_nova', 'arc_spark'],
    },
  ];
}

function runDeepEndgameStressSuite(opts: PlaytestCliOptions): void {
  const lines: string[] = [];
  lines.push('# Winghound Deep 60Hz Endless Dark & Bounty Stress Report');
  lines.push('');
  lines.push(
    `- **Profile**: \`${opts.profile}\` | **Depths**: ${opts.depths.map((d) => `D-${d}`).join(', ')} | **Progression Stages**: ${opts.progressionStages} | **Seed**: ${opts.seed ?? 'random'}`
  );
  lines.push('');

  // ---- Part A: Endless Dark Depth Ladder (All 9 Weapons · B-Tier vs Excessive Outlier Gauntlet) ----
  lines.push('## A. Endless Dark 60Hz Depth Ladder (All 9 Weapon Chassis · B-Tier vs Outlier Gauntlet)');
  lines.push('');
  lines.push(
    '| Depth (Area Lv) | Build | Tier | Model ST / Swarm | Outcome | Time | Boss TTK | Live DPS (vs Model) | Min Hull | Hits |'
  );
  lines.push('|---|---|---|---:|---|---:|---:|---:|---:|---:|');

  console.log(`[DeepPlaytest] Running Part A: All-9-Weapon Endless Dark Depth Ladder (${opts.depths.map((d) => `D-${d}`).join(', ')})...`);
  for (const depth of opts.depths) {
    const stage = getEndlessDarkStageConfig(depth);
    const gearIlvl = 40 + depth;
    const kits: Array<{ name: string; loadout: ReturnType<typeof buildStageLoadout> }> = [
      { name: 'B-Tier Benchmark', loadout: buildDarkBTierLoadout(depth) },
      ...getDeepGauntletSpecs(depth).map((spec) => {
        const loadout = buildCustomDarkLoadout(spec.label, depth, spec.weaponId, spec.mods, gearIlvl);
        const unused = Object.keys(loadout.castPlan.unusedSlots).length;
        if (unused > 0) {
          throw new Error(`[DeepPlaytest] Dead slot in gauntlet spec "${spec.label}" at D-${depth}: ${loadout.castPlan.warnings.join('; ')}`);
        }
        return { name: spec.label, loadout };
      }),
    ];

    for (const k of kits) {
      const rec = simulateStage(stage, opts, { customLoadout: k.loadout });
      const ratioStr = rec.dpsVsModelRatio ? `${Math.round(rec.dpsVsModelRatio * 100)}%` : 'n/a';
      const bossTtk = rec.bossCombatSec !== undefined ? `${rec.bossCombatSec.toFixed(1)}s` : 'n/a';
      lines.push(
        `| **D-${depth}** (Lv${stage.areaLevel}) | ${k.name} | ${k.loadout.buildTier} | ${k.loadout.buildDps} / ${k.loadout.buildSwarmDps} | **${rec.outcome.toUpperCase()}** | ${rec.durationSec.toFixed(1)}s | ${bossTtk} | ${rec.effectiveDps ?? 0} (${ratioStr}) | ${rec.minHullPct}% | ${rec.hitsTaken} |`
      );
      console.log(
        `  [D-${depth}] ${k.name.padEnd(26)} ${k.loadout.buildTier.padEnd(2)} | ${rec.outcome.toUpperCase().padEnd(7)} ${rec.durationSec.toFixed(1).padStart(5)}s | boss=${bossTtk.padStart(5)} | dps=${String(rec.effectiveDps ?? 0).padStart(6)} (${ratioStr.padStart(4)}) | minHP=${rec.minHullPct}%`
      );
    }
  }
  lines.push('');

  // ---- Part A2: Unupgraded Depth Reach (D-15 Gear Tested at D-21 [+6] and D-25 [+10]) ----
  lines.push('## A2. Unupgraded Depth Reach Test (All 9 Weapons · D-15 Gear Lv55 → D-21 [+6] & D-25 [+10])');
  lines.push('');
  lines.push(
    'Tests the Session 9 North Star directly in 60Hz combat across every weapon chassis: S-tier rigs should comfortably clear `+4..+6` depths ahead, but struggle or stall when pushing `+10` depths unupgraded.'
  );
  lines.push('');
  lines.push('| Build (D-15 Lv55 Gear) | Target Depth | Eval Tier | Outcome | Time | Boss TTK | Min Hull |');
  lines.push('|---|---|---|---:|---:|---:|---:|');

  console.log('[DeepPlaytest] Running Part A2: All-Weapon Unupgraded Depth Reach (D-15 Lv55 gear → D-21 & D-25)...');
  const reachTargets = [21, 25];
  const d15Specs = [
    { name: 'B-Tier Benchmark', buildAt: (targetD: number) => buildDarkBTierLoadout(15, targetD) },
    ...getDeepGauntletSpecs(15).map((spec) => ({
      name: spec.label,
      buildAt: (targetD: number) => {
        const base = buildCustomDarkLoadout(spec.label, 15, spec.weaponId, spec.mods, 55);
        const targetStage = getEndlessDarkStageConfig(targetD);
        const targetEval = evaluateBuildForAct(
          base.castPlan,
          createWeaponItem(spec.weaponId, 'ace', { forcedSlots: spec.mods.length, forcedLockedSlots: {}, itemLevel: 55 }),
          targetStage.actNumber,
          undefined,
          { areaLevelOverride: targetStage.areaLevel, isEndlessDark: true }
        );
        return { ...base, buildTier: targetEval.tier };
      },
    })),
  ];

  for (const targetD of reachTargets) {
    const targetStage = getEndlessDarkStageConfig(targetD);
    for (const entry of d15Specs) {
      const loadout = entry.buildAt(targetD);
      const rec = simulateStage(targetStage, opts, { customLoadout: loadout });
      const bossTtk = rec.bossCombatSec !== undefined ? `${rec.bossCombatSec.toFixed(1)}s` : 'n/a';
      lines.push(
        `| ${entry.name} | **D-${targetD}** (+${targetD - 15}) | ${loadout.buildTier} | **${rec.outcome.toUpperCase()}** | ${rec.durationSec.toFixed(1)}s | ${bossTtk} | ${rec.minHullPct}% |`
      );
      console.log(
        `  [Reach D-15→D-${targetD}] ${entry.name.padEnd(26)} | ${rec.outcome.toUpperCase().padEnd(7)} ${rec.durationSec.toFixed(1).padStart(5)}s | boss=${bossTtk.padStart(5)} | minHP=${rec.minHullPct}%`
      );
    }
  }
  lines.push('');

  // ---- Part B: Bounty Stress Runs ----
  lines.push('## B. Bounty Contract 60Hz Stress Runs (Decoupled Offense HP Lv vs Defense Atk Lv)');
  lines.push('');
  lines.push(
    '| Frontier | Bounty Type & Mutator | Build | Off/Def | Scaled HP / Atk Lv | Outcome | Time | Boss TTK | Min Hull |'
  );
  lines.push('|---|---|---|---|---:|---|---:|---:|---:|');

  console.log('[DeepPlaytest] Running Part B: Bounty Stress Runs...');
  const bountyCases: Array<{
    depth: number;
    variant: 'standard' | 'double_boss';
    mutator: BountyMutatorId;
    useSPlus: boolean;
  }> = [
    { depth: 15, variant: 'standard', mutator: 'armored_fleet', useSPlus: false },
    { depth: 15, variant: 'standard', mutator: 'overcharged_munitions', useSPlus: true },
    { depth: 15, variant: 'double_boss', mutator: 'swarm', useSPlus: true },
    { depth: 30, variant: 'standard', mutator: 'armored_fleet', useSPlus: true },
    { depth: 30, variant: 'double_boss', mutator: 'overcharged_munitions', useSPlus: true },
  ];

  for (const bc of bountyCases) {
    const stage = getEndlessDarkStageConfig(bc.depth);
    const gearIlvl = 40 + bc.depth;
    const sSpec = getDeepGauntletSpecs(bc.depth)[0];
    const loadout = bc.useSPlus
      ? buildCustomDarkLoadout(sSpec.label, bc.depth, sSpec.weaponId, sSpec.mods, gearIlvl)
      : buildDarkBTierLoadout(bc.depth);
    const weaponTmp = bc.useSPlus
      ? createWeaponItem(sSpec.weaponId, 'ace', { forcedSlots: sSpec.mods.length, forcedLockedSlots: {}, itemLevel: gearIlvl })
      : buildDevBTierKitForDarkDepth(bc.depth).weapons[0];
    const evalRes = evaluateBuildForAct(loadout.castPlan, weaponTmp, stage.actNumber, undefined, {
      areaLevelOverride: stage.areaLevel,
      isEndlessDark: true,
    });
    const defEval = evaluateDefenseMetrics(loadout.defenseProfile, stage.areaLevel);
    const scaling = computeBountyScaling(
      bc.depth,
      evalRes.tier,
      evalRes.ratioToActTarget,
      defEval.overallTier
    );
    const companionBoss: EnemyKind | undefined =
      bc.variant === 'double_boss' ? 'boss_nyx_void' : undefined;
    const rec = simulateStage(stage, opts, {
      customLoadout: loadout,
      enemyLevelOverride: scaling.enemyLevel,
      enemyAttackLevelOverride: scaling.enemyAttackLevel,
      bountyMutatorId: bc.mutator,
      companionBossKind: companionBoss,
    });
    const bossTtk = rec.bossCombatSec !== undefined ? `${rec.bossCombatSec.toFixed(1)}s` : 'n/a';
    const bLabel = `${bc.variant === 'double_boss' ? '2× Boss' : 'Standard'} · ${bc.mutator}`;
    const hpDelta = scaling.enemyLevel - scaling.frontierLevel;
    const atkDelta = scaling.enemyAttackLevel - scaling.frontierLevel;
    const hpSign = hpDelta >= 0 ? `+${hpDelta}` : `${hpDelta}`;
    const atkSign = atkDelta >= 0 ? `+${atkDelta}` : `${atkDelta}`;
    lines.push(
      `| D-${bc.depth} (Lv${scaling.frontierLevel}) | ${bLabel} | ${bc.useSPlus ? sSpec.label : 'B-Tier'} | ${evalRes.tier}/${defEval.overallTier} | **HP Lv${scaling.enemyLevel}** (${hpSign}) / **Atk Lv${scaling.enemyAttackLevel}** (${atkSign}) | **${rec.outcome.toUpperCase()}** | ${rec.durationSec.toFixed(1)}s | ${bossTtk} | ${rec.minHullPct}% |`
    );
    console.log(
      `  [Bounty D-${bc.depth} ${bLabel}] HP Lv${scaling.enemyLevel} (${hpSign}) / Atk Lv${scaling.enemyAttackLevel} (${atkSign}) | ${rec.outcome.toUpperCase().padEnd(7)} ${rec.durationSec.toFixed(1).padStart(5)}s | boss=${bossTtk.padStart(5)} | minHP=${rec.minHullPct}%`
    );
  }
  lines.push('');

  // ---- Part C: Stateful Greedy-Upgrade Progression Simulator ----
  lines.push(`## C. Stateful Endless Dark Progression Simulator (${opts.progressionStages} Stages, Greedy Auto-Equip)`);
  lines.push('');
  lines.push(
    'Starts with a D-1 B-Tier kit (Lv41), clears `D-1..D-N` sequentially, rolls realistic Endless Dark loot after each stage, and greedily equips any Weapon/Projectile/Support that improves composite DPS (`0.55×ST + 0.45×Swarm`). Measures **upgrade uptake by slot category** so we can verify whether weapon chassis and support modifiers actually get upgraded.'
  );
  lines.push('');

  console.log(`[DeepPlaytest] Running Part C: ${opts.progressionStages}-Stage Stateful Progression Sim...`);
  const startKit = buildDevBTierKitForDarkDepth(1);
  let curWeapon: WeaponItem = startKit.weapons[0];
  let curSlots: Record<number, ModuleItem | null> = { ...startKit.openSlots };
  const unlockedAll = getUnlockedModuleIdsForAct(4);

  const compositeScore = (
    w: WeaponItem,
    slots: Record<number, ModuleItem | null>,
    refLevel: number
  ): number => {
    const plan = compileCastPlan(w, slots);
    const ev = evaluateCastPlan(plan, w, refLevel);
    const cappedSwarm = Math.min(ev.swarmDps, ev.singleTargetDps * 4.4);
    return ev.singleTargetDps * 0.65 + cappedSwarm * 0.35;
  };

  const uptake = {
    weaponRolled: 0,
    weaponEquipped: 0,
    projRolled: 0,
    projEquipped: 0,
    supportRolled: 0,
    supportEquipped: 0,
  };

  const progRows: string[] = [];
  for (let d = 1; d <= opts.progressionStages; d += 1) {
    const stage = getEndlessDarkStageConfig(d);
    let curScore = compositeScore(curWeapon, curSlots, stage.areaLevel);
    const plan = compileCastPlan(curWeapon, curSlots);
    const darkEval = evaluateBuildForAct(plan, curWeapon, stage.actNumber, undefined, {
      areaLevelOverride: stage.areaLevel,
      isEndlessDark: true,
    });
    const modList = Object.values(curSlots).filter((m): m is ModuleItem => m !== null);
    const projLvls = modList.filter((m) => m.kind === 'projectile').map((m) => m.itemLevel);
    const supLvls = modList.filter((m) => m.kind !== 'projectile').map((m) => m.itemLevel);
    const avgProj = projLvls.length > 0 ? (projLvls.reduce((a, b) => a + b, 0) / projLvls.length).toFixed(1) : '0';
    const avgSup = supLvls.length > 0 ? (supLvls.reduce((a, b) => a + b, 0) / supLvls.length).toFixed(1) : '0';

    // Simulate 1 weapon drop + 5 module drops per cleared Endless Dark stage
    const stageUpgrades: string[] = [];
    const wDropLvl = rollStageDropItemLevel(
      stage.actNumber,
      stage.stageIndex,
      stage.areaLevel,
      'weapon',
      'boss',
      false,
      true
    );
    const candWeapon = rollWeaponDrop(wDropLvl, 'boss', 'brass', 0.35, unlockedAll);
    uptake.weaponRolled += 1;
    // Map existing open modules into candidate weapon's open slots
    const mappedSlots: Record<number, ModuleItem | null> = {};
    const existingMods = Object.values(curSlots).filter((m): m is ModuleItem => m !== null);
    let mIdx = 0;
    for (let s = 0; s < candWeapon.totalSlots; s += 1) {
      if (candWeapon.lockedSlots[s]) continue;
      mappedSlots[s] = existingMods[mIdx] ?? null;
      mIdx += 1;
    }
    const wCandScore = compositeScore(candWeapon, mappedSlots, stage.areaLevel);
    if (wCandScore > curScore * 1.01) {
      curWeapon = candWeapon;
      curSlots = mappedSlots;
      curScore = wCandScore;
      uptake.weaponEquipped += 1;
      stageUpgrades.push(`Wpn→Lv${candWeapon.itemLevel}`);
    }

    for (let m = 0; m < 5; m += 1) {
      const mDropLvl = rollStageDropItemLevel(
        stage.actNumber,
        stage.stageIndex,
        stage.areaLevel,
        'module',
        m === 0 ? 'boss' : 'elite',
        false,
        true
      );
      const candMod = rollModuleDrop(mDropLvl, m === 0 ? 'boss' : 'elite', 'brass', 0.25, unlockedAll);
      if (candMod.kind === 'projectile') uptake.projRolled += 1;
      else uptake.supportRolled += 1;

      let bestSlot = -1;
      let bestScore = curScore * 1.01;
      for (let s = 0; s < curWeapon.totalSlots; s += 1) {
        if (curWeapon.lockedSlots[s]) continue;
        const trial = { ...curSlots, [s]: candMod };
        const sc = compositeScore(curWeapon, trial, stage.areaLevel);
        if (sc > bestScore) {
          bestScore = sc;
          bestSlot = s;
        }
      }
      if (bestSlot >= 0) {
        curSlots = { ...curSlots, [bestSlot]: candMod };
        curScore = bestScore;
        if (candMod.kind === 'projectile') uptake.projEquipped += 1;
        else uptake.supportEquipped += 1;
        stageUpgrades.push(`${candMod.shortCode}→Lv${candMod.itemLevel}`);
      }
    }

    progRows.push(
      `| D-${d} (Lv${stage.areaLevel}) | ${darkEval.tier} (${darkEval.ratioToActTarget.toFixed(2)}×) | Lv${curWeapon.itemLevel} (${curWeapon.totalSlots}s) | Lv${avgProj} | Lv${avgSup} | ${darkEval.singleTargetDps} | ${stageUpgrades.length > 0 ? stageUpgrades.join(', ') : '—'} |`
    );
  }

  lines.push('| Stage | Tier (Ratio) | Weapon iLvl | Avg Proj iLvl | Avg Sup iLvl | Model ST | Upgrades Taken |');
  lines.push('|---|---|---:|---:|---:|---:|---|');
  lines.push(...progRows);
  lines.push('');
  const wPct = Math.round((uptake.weaponEquipped / Math.max(1, uptake.weaponRolled)) * 100);
  const pPct = Math.round((uptake.projEquipped / Math.max(1, uptake.projRolled)) * 100);
  const sPct = Math.round((uptake.supportEquipped / Math.max(1, uptake.supportRolled)) * 100);
  lines.push(
    `**Upgrade Uptake Summary**: Weapons **${uptake.weaponEquipped}/${uptake.weaponRolled} (${wPct}%)** · Projectiles **${uptake.projEquipped}/${uptake.projRolled} (${pPct}%)** · Supports **${uptake.supportEquipped}/${uptake.supportRolled} (${sPct}%)**`
  );
  lines.push('');

  // ---- Part D1: Sawtooth / Bounce Arena-Geometry Stress Check ----
  lines.push('## D1. Sawtooth / Bounce Arena-Geometry Stress Check (60Hz · 10s Anchor Matrix)');
  lines.push('');
  lines.push(
    'Verifies Sawtooth Disc & On-Bounce across Top-Wall (`y=75`), Mid-Arena (`y=210`), and Corner (`x=1120, y=110`) target anchors with per-target re-hit ICD (`0.22s`) and bounce-trigger ICD (`0.16s`) — ensuring bounded peak bullets and zero wall-camping cascade exploits.'
  );
  lines.push('');
  lines.push('| Build | Anchor Geometry | Static ST | Live 60Hz DPS | Live/Static | Peak Bullets | Status |');
  lines.push('|---|---|---:|---:|---:|---:|---|');
  console.log('[DeepPlaytest] Running Part D1: Sawtooth/Bounce Arena-Geometry Stress Check...');

  const geoBuilds: Array<{ label: string; weaponId: string; mods: string[] }> = [
    {
      label: 'SAW+RIC→BNC→MNE (5s)',
      weaponId: 'valkyrie_seeker',
      mods: ['tri_fan', 'ricochet_rim', 'sawtooth_disc', 'on_bounce_trigger', 'clockwork_mine'],
    },
    {
      label: 'PRC+DRF×2+FRK+HOM+RPD+SAW (7s)',
      weaponId: 'clockwork_rotary',
      mods: ['piercing_nose', 'heavy_drift', 'heavy_drift', 'splitting_fork', 'whisker_seeker', 'rapid_breech', 'sawtooth_disc'],
    },
  ];
  const geoAnchors: Array<{ name: string; ex: number; ey: number; px: number; py: number }> = [
    { name: 'Top Wall (x=640, y=75)', ex: 640, ey: 75, px: 640, py: 320 },
    { name: 'Mid Arena (x=640, y=210)', ex: 640, ey: 210, px: 640, py: 520 },
    { name: 'Corner (x=1120, y=110)', ex: 1120, ey: 110, px: 1020, py: 340 },
  ];

  for (const gb of geoBuilds) {
    const wpn = createWeaponItem(gb.weaponId, 'ace', {
      forcedSlots: gb.mods.length,
      forcedLockedSlots: {},
      itemLevel: 55,
    });
    const openSlots: Record<number, ModuleItem | null> = {};
    gb.mods.forEach((mId, idx) => {
      openSlots[idx] = createModuleItem(mId, 'ace', false, 55);
    });
    const plan = compileCastPlan(wpn, openSlots);
    const staticSt = evaluateCastPlan(plan, wpn, 55).singleTargetDps;

    for (const anchor of geoAnchors) {
      const world = createInitialWorldState();
      world.castPlan = plan;
      world.player.x = anchor.px;
      world.player.y = anchor.py;
      world.player.aimAngle = Math.atan2(anchor.ey - anchor.py, anchor.ex - anchor.px);
      const dummyHp = 50_000_000;
      world.enemies.push({
        id: 1,
        kind: 'boss_nyx_void',
        level: 55,
        x: anchor.ex,
        y: anchor.ey,
        vx: 0,
        vy: 0,
        angle: Math.PI / 2,
        radius: 44,
        hp: dummyHp,
        maxHp: dummyHp,
        armor: 0,
        maxArmor: 0,
        armorBrokenTimer: 0,
        fireCooldown: 999,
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
        targetX: anchor.ex,
        targetY: anchor.ey,
        scoreValue: 0,
        dropChance: 0,
        isElite: false,
        isMiniboss: false,
      });

      const dt = 1 / 60;
      let fireCd = 0;
      let peakBullets = 0;
      let hasNaN = false;
      for (let step = 0; step < 600; step += 1) {
        world.totalTime += dt;
        world.player.aimAngle = Math.atan2(anchor.ey - anchor.py, anchor.ex - anchor.px);
        fireCd -= dt;
        if (fireCd <= 0) {
          fireCd += Math.max(0.05, plan.totalCycleDuration);
          for (const root of plan.blocks) {
            emitCastNode(world, root, world.player.x, world.player.y - 12, world.player.aimAngle, 1, -1);
          }
        }
        rebuildEnemySpatialGrid(world);
        updatePlayerBullets(world, dt, () => {});
        updateFireZonesAndStatus(world, dt, () => {});
        let activeBullets = 0;
        for (let bi = 0; bi < world.playerBullets.length; bi += 1) {
          if (world.playerBullets[bi].active) activeBullets += 1;
        }
        if (activeBullets > peakBullets) peakBullets = activeBullets;
        if (!Number.isFinite(world.enemies[0].hp)) hasNaN = true;
      }
      const dealt = dummyHp - world.enemies[0].hp;
      const liveDps = Math.round(dealt / 10);
      const ratio = staticSt > 0 ? liveDps / staticSt : 0;
      const status = !hasNaN && peakBullets <= 80 && ratio <= 1.85 ? 'PASS' : 'WARN';
      lines.push(
        `| ${gb.label} | ${anchor.name} | ${staticSt} | ${liveDps} | ${ratio.toFixed(2)}× | ${peakBullets} | ${status} |`
      );
      console.log(
        `  [Geo ${gb.label}] ${anchor.name.padEnd(26)} | Live=${String(liveDps).padStart(6)} (${ratio.toFixed(2)}× Static ${staticSt}) | peak=${peakBullets} | ${status}`
      );
    }
  }
  lines.push('');

  // ---- Part D2: Nyx Forms IV–V Human-Dodging Check ----
  lines.push('## D2. Arch-Baroness Nyx Forms IV–V Human-Dodging Check (`human_avg`)');
  lines.push('');
  lines.push(
    'Tests human-level dodging and phase survivability against evolved `boss_nyx_void` Form IV (`D-40`, Lv80) and Form V (`D-50`, Lv90) with depth-matched rigs.'
  );
  lines.push('');
  lines.push('| Nyx Form | Depth (Lv) | Build | Outcome | Boss TTK | Phase Peak | Invuln / Stagger | Min Hull | Hits |');
  lines.push('|---|---|---|---|---:|---:|---|---:|---:|');
  console.log('[DeepPlaytest] Running Part D2: Nyx Forms IV–V Human-Dodging Check...');

  const nyxCases: Array<{ label: string; depth: number; form: 4 | 5 }> = [
    { label: 'Nyx Form IV', depth: 40, form: 4 },
    { label: 'Nyx Form V', depth: 50, form: 5 },
  ];
  for (const nc of nyxCases) {
    const nyxStage = getEndlessDarkStageConfig(nc.depth);
    const topSpec = getDeepGauntletSpecs(nc.depth)[2]; // Gale-Force Lance->Mine (clean S-tier chain)
    const rigs = [
      { label: 'B-Tier Benchmark', loadout: buildDarkBTierLoadout(nc.depth) },
      { label: topSpec.label, loadout: buildCustomDarkLoadout(topSpec.label, nc.depth, topSpec.weaponId, topSpec.mods, 40 + nc.depth) },
    ];
    for (const rig of rigs) {
      const bossMetrics = {
        invulnSec: 0,
        staggerSec: 0,
        sanctuaryZonesSeen: 0,
        phasePeak: 1,
        damageBySource: {} as Record<string, number>,
      };
      const rec = simulateStage(nyxStage, opts, {
        customLoadout: rig.loadout,
        startAtFinaleWave: true,
        bossMetrics,
      });
      const bossTtk = rec.bossCombatSec !== undefined ? `${rec.bossCombatSec.toFixed(1)}s` : `${rec.durationSec.toFixed(1)}s`;
      lines.push(
        `| **${nc.label}** | D-${nc.depth} (Lv${nyxStage.areaLevel}) | ${rig.label} | **${rec.outcome.toUpperCase()}** | ${bossTtk} | P${bossMetrics.phasePeak} | ${bossMetrics.invulnSec.toFixed(1)}s / ${bossMetrics.staggerSec.toFixed(1)}s | ${rec.minHullPct}% | ${rec.hitsTaken} |`
      );
      console.log(
        `  [${nc.label} D-${nc.depth}] ${rig.label.padEnd(22)} ${rec.outcome.toUpperCase().padEnd(7)} ${bossTtk.padStart(6)} | P${bossMetrics.phasePeak} | inv=${bossMetrics.invulnSec.toFixed(1)}s stag=${bossMetrics.staggerSec.toFixed(1)}s | minHP=${rec.minHullPct}% hits=${rec.hitsTaken}`
      );
    }
  }
  lines.push('');

  const outDir = path.resolve(process.cwd(), opts.outDir);
  fs.mkdirSync(outDir, { recursive: true });
  const reportPath = path.join(outDir, 'deep-stress-report.md');
  fs.writeFileSync(reportPath, lines.join('\n'), 'utf8');
  console.log(
    `[DeepPlaytest] Uptake: Wpn ${uptake.weaponEquipped}/${uptake.weaponRolled} (${wPct}%), Proj ${uptake.projEquipped}/${uptake.projRolled} (${pPct}%), Sup ${uptake.supportEquipped}/${uptake.supportRolled} (${sPct}%)`
  );
  console.log(`[DeepPlaytest] Saved report: ${path.relative(process.cwd(), reportPath)}`);
}

// ==================== SCRIP PER CLEAR AUDIT (--mode=scrip-audit) ====================

/**
 * Measures Brass Scrip earned per Endless Dark depth clear (salvaging every collected drop at
 * its sell value, plus the expected Gilded Baron purse) with the calibrated B-tier preset, and
 * checks Schematic prices against it (decision record 0012). Reports income in units of the
 * shared currency curve so `ENDLESS_SCRIP_PER_CLEAR_UNITS` can be read straight off the output.
 */
function runScripPerClearAudit(opts: PlaytestCliOptions): void {
  const seeds = [42, 101, 202, 303, 404, 505, 606];
  const depths = [5, 10, 15, 20, 25, 30, 35, 40, 45];
  // The Baron appears at most once per stratum and never on a cleared stage: ~1 purse per
  // 10 first clears, ~0 when farming. Budget 0.05 purses per clear.
  const BARON_PURSES_PER_CLEAR = 0.05;
  const BARON_PURSE_UNITS = 35;
  const unitsAll: number[] = [];
  console.log('\n=== SCRIP PER ENDLESS DARK CLEAR (B-tier preset · human_avg · salvage all collected drops) ===');
  for (const depth of depths) {
    const stage = getEndlessDarkStageConfig(depth);
    const scale = getCurrencyLevelScale(stage.areaLevel);
    const units: number[] = [];
    let clears = 0;
    for (const seed of seeds) {
      const restore = installSeededRandom(seed);
      try {
        const rec = simulateStage(stage, opts, { customLoadout: buildDarkBTierLoadout(depth) });
        if (rec.outcome !== 'clear') continue;
        clears += 1;
        let scrip = 0;
        for (const d of rec.drops ?? []) {
          if (!d.collected || d.kind === 'relic') continue;
          scrip += getItemSalvageValue(d.itemLevel, d.rarity, d.kind);
        }
        units.push(scrip / scale + BARON_PURSES_PER_CLEAR * BARON_PURSE_UNITS);
      } finally {
        restore();
      }
    }
    const med = units.length > 0 ? [...units].sort((a, b) => a - b)[Math.floor(units.length / 2)] : 0;
    unitsAll.push(...units);
    const schems = SCHEMATICS.filter((sd) => sd.tierDepth === depth);
    const priceNote = schems
      .map((sd) => {
        const price = getSchematicPrice(sd);
        const clearsNeeded = med > 0 ? price / (med * scale) : Infinity;
        return `${sd.archetypeId} ${price} (${clearsNeeded.toFixed(2)} clears)`;
      })
      .join(' · ');
    console.log(
      `D-${depth}: clears ${clears}/${seeds.length} · median ${med.toFixed(0)} units (${Math.round(med * scale)} Scrip) · ${priceNote}`
    );
  }
  const sorted = [...unitsAll].sort((a, b) => a - b);
  const median = sorted.length > 0 ? sorted[Math.floor(sorted.length / 2)] : 0;
  const impliedClears = (SCHEMATIC_PRICE_CLEARS * ENDLESS_SCRIP_PER_CLEAR_UNITS) / Math.max(1, median);
  console.log(
    `\nOverall median: ${median.toFixed(0)} units per clear (ENDLESS_SCRIP_PER_CLEAR_UNITS = ${ENDLESS_SCRIP_PER_CLEAR_UNITS}; implied clears per schematic = ${impliedClears.toFixed(2)})`
  );
  // Gate (decision record 0012): one schematic must cost 3–4.5 clears of measured income.
  if (impliedClears < 3 || impliedClears > 4.5) {
    console.log(
      `FAIL: schematics cost ${impliedClears.toFixed(2)} clears (target 3–4.5). Set ENDLESS_SCRIP_PER_CLEAR_UNITS to ~${Math.round(median)}.`
    );
    process.exitCode = 1;
  } else {
    console.log('PASS: schematic prices within 3–4.5 clears of measured income.');
  }
}

function runEndlessPresetAndStAudit(opts: PlaytestCliOptions): void {
  const seeds = [42, 101, 202, 303, 404];
  const presetDepths = [15, 25, 30, 35, 40, 45, 50];

  console.log('\n=== 1. MULTI-SEED B-TIER PRESET AUDIT (human_avg · 5 seeds) ===');
  for (const depth of presetDepths) {
    const stage = getEndlessDarkStageConfig(depth);
    let clears = 0;
    let totalDur = 0;
    let totalPreBoss = 0;
    let preBossCount = 0;
    let totalBoss = 0;
    let bossCount = 0;
    let totalMinHp = 0;
    const deathSources: Record<string, number> = {};
    const outcomes: string[] = [];

    for (const seed of seeds) {
      const restore = installSeededRandom(seed);
      try {
        const loadout = buildDarkBTierLoadout(depth);
        const rec = simulateStage(stage, opts, { customLoadout: loadout });
        if (rec.outcome === 'clear') clears += 1;
        totalDur += rec.durationSec;
        totalMinHp += rec.minHullPct;
        if (rec.bossCombatSec !== undefined) {
          totalBoss += rec.bossCombatSec;
          bossCount += 1;
          totalPreBoss += Math.max(0, rec.durationSec - rec.bossCombatSec);
          preBossCount += 1;
        }
        outcomes.push(
          `${rec.outcome[0].toUpperCase()}(W${rec.waveReached}/${rec.totalWaves},${rec.durationSec.toFixed(0)}s,${rec.minHullPct}%)`
        );
        if (rec.outcome !== 'clear' && rec.damageTakenBySource) {
          for (const [k, v] of Object.entries(rec.damageTakenBySource)) {
            deathSources[k] = (deathSources[k] ?? 0) + v;
          }
        }
      } finally {
        restore();
      }
    }

    const avgDur = (totalDur / seeds.length).toFixed(1);
    const avgPre = preBossCount > 0 ? (totalPreBoss / preBossCount).toFixed(1) : 'n/a';
    const avgBoss = bossCount > 0 ? (totalBoss / bossCount).toFixed(1) : 'n/a';
    const avgHp = Math.round(totalMinHp / seeds.length);
    const topSrc = Object.entries(deathSources)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, v]) => `${k}=${Math.round(v)}`)
      .join(', ');
    console.log(
      `[D-${String(depth).padStart(2)} Lv${stage.areaLevel}] Clear=${clears}/${seeds.length} | Avg=${avgDur}s (Pre=${avgPre}s, Boss=${avgBoss}s) | AvgMinHP=${avgHp}% | ${outcomes.join(' ')}${topSrc ? ` | FailDmg: ${topSrc}` : ''}`
    );
  }

  console.log('\n=== 2. SINGLE-TARGET SKEWED vs BALANCED/SWARM BUILDS (D-30, D-45, D-50 · 2 seeds) ===');
  const stSpecs: Array<{ label: string; kind: 'ST' | 'BAL' | 'SW'; weaponId: string; mods: string[] }> = [
    {
      label: 'Pure ST Crit-Rivet→Rivet',
      kind: 'ST',
      weaponId: 'clockwork_rotary',
      mods: ['deadeye_lens', 'sniper_choke', 'twin_barrel', 'rapid_breech', 'rivet_bolt', 'on_crit_trigger', 'heavy_brass', 'rivet_bolt'],
    },
    {
      label: 'Pure ST Monolith 2×2 Rivet',
      kind: 'ST',
      weaponId: 'monolith_rail',
      mods: ['deadeye_lens', 'sniper_choke', 'twin_barrel', 'twin_barrel', 'rapid_breech', 'rivet_bolt', 'on_crit_trigger', 'rivet_bolt'],
    },
    {
      label: 'ST Bullpup Flare→Rivet',
      kind: 'ST',
      weaponId: 'bullpup_breech',
      mods: ['deadeye_lens', 'sniper_choke', 'twin_barrel', 'heavy_brass', 'incendiary_flare', 'on_hit_trigger', 'heavy_brass', 'rivet_bolt'],
    },
    {
      label: 'ST Bullpup Hoarfrost→Rivet',
      kind: 'ST',
      weaponId: 'bullpup_breech',
      mods: ['deadeye_lens', 'sniper_choke', 'twin_barrel', 'rapid_breech', 'hoarfrost_needle', 'on_crit_trigger', 'heavy_brass', 'rivet_bolt'],
    },
    {
      label: 'ST Monolith Choke Beam→Rivet',
      kind: 'ST',
      weaponId: 'monolith_rail',
      mods: ['deadeye_lens', 'sniper_choke', 'twin_barrel', 'rapid_breech', 'carbon_searchlight', 'on_hit_trigger', 'heavy_brass', 'rivet_bolt'],
    },
    {
      label: 'ST Monolith Lance→Rivet',
      kind: 'ST',
      weaponId: 'monolith_rail',
      mods: ['deadeye_lens', 'sniper_choke', 'twin_barrel', 'rapid_breech', 'soul_shard_lance', 'on_crit_trigger', 'heavy_brass', 'rivet_bolt'],
    },
    {
      label: 'ST+Mine Monolith 2×2 Rivet',
      kind: 'ST',
      weaponId: 'monolith_rail',
      mods: ['deadeye_lens', 'sniper_choke', 'twin_barrel', 'twin_barrel', 'rapid_breech', 'rivet_bolt', 'on_crit_trigger', 'clockwork_mine'],
    },
    {
      label: 'BAL Gale-Force Lance→Mine',
      kind: 'BAL',
      weaponId: 'galeforce_twin',
      mods: ['deadeye_lens', 'sniper_choke', 'twin_barrel', 'rapid_breech', 'soul_shard_lance', 'on_crit_trigger', 'heavy_brass', 'clockwork_mine'],
    },
    {
      label: 'SW Brimstone Mortar→Napalm',
      kind: 'SW',
      weaponId: 'brimstone_flak',
      mods: ['thermal_overpressure', 'heavy_brass', 'twin_barrel', 'magma_mortar', 'on_expire_trigger', 'thermal_overpressure', 'heavy_drift', 'napalm_canister'],
    },
  ];

  const auditSeeds = [42, 101];
  for (const depth of [30, 45, 50]) {
    const stage = getEndlessDarkStageConfig(depth);
    const gearIlvl = 40 + depth;
    console.log(`\n--- D-${depth} (Lv ${stage.areaLevel}) ---`);
    for (const spec of stSpecs) {
      let clears = 0;
      let durSum = 0;
      let preSum = 0;
      let preN = 0;
      let bossSum = 0;
      let bossN = 0;
      let hpSum = 0;
      let tier = '';
      let stDps = 0;
      let swDps = 0;
      const runStrs: string[] = [];

      for (const seed of auditSeeds) {
        const restore = installSeededRandom(seed);
        try {
          const loadout = buildCustomDarkLoadout(spec.label, depth, spec.weaponId, spec.mods, gearIlvl);
          tier = loadout.buildTier;
          stDps = loadout.buildDps;
          swDps = loadout.buildSwarmDps;
          const rec = simulateStage(stage, opts, { customLoadout: loadout });
          if (rec.outcome === 'clear') clears += 1;
          durSum += rec.durationSec;
          hpSum += rec.minHullPct;
          if (rec.bossCombatSec !== undefined) {
            bossSum += rec.bossCombatSec;
            bossN += 1;
            preSum += Math.max(0, rec.durationSec - rec.bossCombatSec);
            preN += 1;
          }
          runStrs.push(`${rec.outcome[0].toUpperCase()}(W${rec.waveReached},${rec.durationSec.toFixed(0)}s,${rec.minHullPct}%)`);
        } finally {
          restore();
        }
      }
      const swRatio = stDps > 0 ? (swDps / stDps).toFixed(2) : '0.00';
      const preStr = preN > 0 ? `${(preSum / preN).toFixed(0)}s` : 'n/a';
      const bossStr = bossN > 0 ? `${(bossSum / bossN).toFixed(0)}s` : 'n/a';
      console.log(
        `  [${spec.kind.padEnd(3)}] ${spec.label.padEnd(30)} ${tier.padEnd(2)} | ST=${String(stDps).padStart(5)} SW=${String(swDps).padStart(6)} (${swRatio}×) | Clr=${clears}/${auditSeeds.length} | Avg=${(durSum / auditSeeds.length).toFixed(0).padStart(3)}s (W1-4=${preStr.padStart(3)}, Boss=${bossStr.padStart(3)}) | HP=${String(Math.round(hpSum / auditSeeds.length)).padStart(3)}% | ${runStrs.join(' ')}`
      );
    }
  }
}

function runBountyBalanceAudit(opts: PlaytestCliOptions): void {
  const depth = 25;
  const stage = getEndlessDarkStageConfig(depth);
  const frontierLevel = stage.areaLevel; // Lv 65
  const seeds = [42, 101];

  const makeTierRig = (
    tierLabel: 'D' | 'C' | 'B' | 'A' | 'S' | 'S+',
    weaponId: string,
    mods: string[],
    gearIlvl: number,
    cubeCount: number,
    cubeIlvl: number
  ) => {
    const wpn = createWeaponItem(weaponId, 'ace', {
      forcedSlots: mods.length,
      forcedLockedSlots: {},
      itemLevel: gearIlvl,
    });
    const openSlots: Record<number, ModuleItem | null> = {};
    for (let i = 0; i < mods.length; i += 1) {
      openSlots[i] = createModuleItem(mods[i], 'ace', false, gearIlvl);
    }
    const castPlan = compileCastPlan(wpn, openSlots);
    const evalRes = evaluateBuildForAct(castPlan, wpn, stage.actNumber, undefined, {
      areaLevelOverride: frontierLevel,
      isEndlessDark: true,
    });
    const bKit = buildDevBTierKitForDarkDepth(depth);
    const grid = bKit.defenseGrid;
    for (let i = 0; i < grid.cells.length; i += 1) {
      if (i >= cubeCount) {
        grid.cells[i] = null;
      } else if (grid.cells[i]) {
        grid.cells[i] = createPowerCubeItem(grid.cells[i]!.cubeType, 'ace', {
          allowAffix: true,
          synergyId: grid.cells[i]!.synergy?.id ?? null,
          itemLevel: cubeIlvl,
        });
      }
    }
    const defenseProfile = compileDefenseProfile(grid, []);
    const defEval = evaluateDefenseMetrics(defenseProfile, frontierLevel);
    return {
      expectedTier: tierLabel,
      evalRes,
      defEval,
      loadout: {
        castPlan,
        defenseProfile,
        ownedRelics: [] as RelicId[],
        loadoutSummary: `${tierLabel}-Tier Audit (${evalRes.tier}/${defEval.overallTier})`,
        weaponIlvl: wpn.itemLevel,
        avgLoadoutIlvl: gearIlvl,
        buildTier: evalRes.tier,
        buildDps: evalRes.singleTargetDps,
        buildSwarmDps: evalRes.swarmDps,
      },
    };
  };

  const tierRigs = [
    makeTierRig('D', 'sopwith_rivet', ['deadeye_lens', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'arc_spark'], 58, 7, 56),
    makeTierRig('C', 'sopwith_rivet', ['deadeye_lens', 'twin_barrel', 'rivet_bolt', 'on_hit_trigger', 'heavy_brass', 'arc_spark'], 56, 8, 58),
    makeTierRig('B', 'sparkcoil_detonator', ['deadeye_lens', 'twin_barrel', 'soul_shard_lance', 'on_hit_trigger', 'heavy_brass', 'whisker_seeker', 'arc_spark'], 65, 9, 65),
    makeTierRig('A', 'galeforce_twin', ['deadeye_lens', 'twin_barrel', 'rapid_breech', 'soul_shard_lance', 'on_hit_trigger', 'heavy_brass', 'clockwork_mine'], 65, 9, 65),
    makeTierRig('S', 'galeforce_twin', ['deadeye_lens', 'sniper_choke', 'twin_barrel', 'rapid_breech', 'soul_shard_lance', 'on_crit_trigger', 'heavy_brass', 'clockwork_mine'], 65, 9, 65),
    makeTierRig('S+', 'clockwork_rotary', ['deadeye_lens', 'sniper_choke', 'tri_fan', 'rapid_breech', 'rivet_bolt', 'on_crit_trigger', 'heavy_brass', 'magneto_snare'], 65, 9, 65),
  ];

  console.log(`\n=== 1. BOUNTY ALL-TIER AUDIT (Frontier D-${depth} · Lv ${frontierLevel} · human_avg · 2 seeds) ===`);
  for (const rig of tierRigs) {
    const scaling = computeBountyScaling(
      depth,
      rig.evalRes.tier,
      rig.evalRes.ratioToActTarget,
      rig.defEval.overallTier
    );
    // Sample 400 boss cache rolls to measure catapult iLvl delta vs frontier
    let sumDrop = 0;
    let maxDrop = 0;
    for (let s = 0; s < 400; s += 1) {
      const lv = rollBountyDropItemLevel(scaling, 'boss', true);
      sumDrop += lv;
      if (lv > maxDrop) maxDrop = lv;
    }
    const avgDelta = (sumDrop / 400 - frontierLevel).toFixed(1);
    const maxDelta = maxDrop - frontierLevel;

    for (const variant of ['standard', 'double_boss'] as const) {
      let clears = 0;
      let durSum = 0;
      let hpSum = 0;
      const runs: string[] = [];
      for (const seed of seeds) {
        const restore = installSeededRandom(seed);
        try {
          const rec = simulateStage(stage, opts, {
            customLoadout: rig.loadout,
            enemyLevelOverride: scaling.enemyLevel,
            enemyAttackLevelOverride: scaling.enemyAttackLevel,
            bountyMutatorId: variant === 'standard' ? 'armored_fleet' : 'overcharged_munitions',
            companionBossKind: variant === 'double_boss' ? 'boss_nyx_void' : undefined,
          });
          if (rec.outcome === 'clear') clears += 1;
          durSum += rec.durationSec;
          hpSum += rec.minHullPct;
          runs.push(`${rec.outcome[0].toUpperCase()}(${rec.durationSec.toFixed(0)}s,${rec.minHullPct}%)`);
        } finally {
          restore();
        }
      }
      const hpDelta = scaling.enemyLevel - frontierLevel;
      const atkDelta = scaling.enemyAttackLevel - frontierLevel;
      const orbPct = Math.round(getBountyClearOrbChance(variant) * 100);
      console.log(
        `  [${rig.evalRes.tier.padEnd(2)}/${rig.defEval.overallTier.padEnd(2)}] ${variant.padEnd(11)} | HP ${scaling.enemyLevel}(${hpDelta >= 0 ? '+' : ''}${hpDelta}) Atk ${scaling.enemyAttackLevel}(${atkDelta >= 0 ? '+' : ''}${atkDelta}) | Clr=${clears}/${seeds.length} Avg=${(durSum / seeds.length).toFixed(0).padStart(3)}s HP=${String(Math.round(hpSum / seeds.length)).padStart(3)}% | Loot=${Number(avgDelta) >= 0 ? '+' : ''}${avgDelta} avg (${maxDelta >= 0 ? '+' : ''}${maxDelta} max) Wdn+${Math.round(scaling.wardenChanceBoost * 100)}% Orb=${orbPct}% | ${runs.join(' ')}`
      );
    }
  }

  console.log(`\n=== 2. ALL 7 BOUNTY MUTATORS HEAD-TO-HEAD (B-Tier · D-${depth} Lv ${frontierLevel} · 3 seeds) ===`);
  const bRig = tierRigs[2];
  const bScaling = computeBountyScaling(
    depth,
    bRig.evalRes.tier,
    bRig.evalRes.ratioToActTarget,
    bRig.defEval.overallTier
  );
  const mutSeeds = [42, 101, 202];
  for (const mutId of ALL_BOUNTY_MUTATOR_IDS) {
    let clears = 0;
    let durSum = 0;
    let hpSum = 0;
    const runs: string[] = [];
    for (const seed of mutSeeds) {
      const restore = installSeededRandom(seed);
      try {
        const rec = simulateStage(stage, opts, {
          customLoadout: bRig.loadout,
          enemyLevelOverride: bScaling.enemyLevel,
          enemyAttackLevelOverride: bScaling.enemyAttackLevel,
          bountyMutatorId: mutId,
        });
        if (rec.outcome === 'clear') clears += 1;
        durSum += rec.durationSec;
        hpSum += rec.minHullPct;
        runs.push(`${rec.outcome[0].toUpperCase()}(${rec.durationSec.toFixed(0)}s,${rec.minHullPct}%)`);
      } finally {
        restore();
      }
    }
    console.log(
      `  [${mutId.padEnd(22)}] Clr=${clears}/${mutSeeds.length} | Avg=${(durSum / mutSeeds.length).toFixed(1).padStart(5)}s | AvgMinHP=${String(Math.round(hpSum / mutSeeds.length)).padStart(3)}% | ${runs.join(' ')}`
    );
  }
}

/**
 * Phase 4: endgame contracts (BOUNTY_FORGE_WORKSHOP.md §8). A Charybdis-depth Maw contract and
 * two Spire contracts, flown by the endgame dev kit at each contract's own frontier, across a
 * spread of mutators (geometry + pressure). Reports clear rate, time and min hull.
 */
function runEndgameContractAudit(opts: PlaytestCliOptions): void {
  const contracts: Array<{ stage: StageConfig; companion?: 'boss_nyx_void' }> = [
    { stage: buildFinalMawStageConfig(15) },
    { stage: buildFinalMawStageConfig(15), companion: 'boss_nyx_void' },
    { stage: getEternalLightStageConfig(3, 2) },
    { stage: getEternalLightStageConfig(7, 3) },
  ];
  const mutators: BountyMutatorId[] = ['armored_fleet', 'canyon_corridor', 'low_ceiling', 'high_altitude', 'flak_barrage', 'overcharged_munitions'];
  const seeds = [42, 101];
  console.log('\n=== 3. ENDGAME CONTRACTS (Phase 4 · contract-stage frontier · endgame dev kit · 2 seeds) ===');
  for (const { stage, companion } of contracts) {
    const frontier = getContractScalingFrontier(stage.id, 50);
    const kit = buildDevBTierKitForEndgameLevel(frontier.frontierLevel);
    const weapon = kit.weapons.find((w) => w.id === kit.equippedWeaponId) ?? kit.weapons[0];
    const castPlan = compileCastPlan(weapon, kit.openSlots);
    const relics = kit.equippedRelics.filter((r) => r !== null);
    const defenseProfile = compileDefenseProfile(kit.defenseGrid, relics);
    const evalRes = evaluateBuildForAct(castPlan, weapon, 4, undefined, {
      areaLevelOverride: frontier.frontierLevel,
      isEndlessDark: true,
    });
    const defEval = evaluateDefenseMetrics(defenseProfile, frontier.frontierLevel);
    const scaling = computeBountyScalingForFrontier(frontier, evalRes.tier, evalRes.ratioToActTarget, defEval.overallTier);
    const loadout = {
      castPlan,
      defenseProfile,
      ownedRelics: relics.map((r) => r.relicId),
      loadoutSummary: `Endgame kit Lv${frontier.frontierLevel}`,
      weaponIlvl: weapon.itemLevel,
      avgLoadoutIlvl: weapon.itemLevel,
      buildTier: evalRes.tier,
      buildDps: evalRes.singleTargetDps,
      buildSwarmDps: evalRes.swarmDps,
    };
    for (const mutId of mutators) {
      let clears = 0;
      let dur = 0;
      let hp = 0;
      for (const seed of seeds) {
        const restore = installSeededRandom(seed);
        try {
          const rec = simulateStage(stage, opts, {
            customLoadout: loadout,
            enemyLevelOverride: scaling.enemyLevel,
            enemyAttackLevelOverride: scaling.enemyAttackLevel,
            bountyMutatorId: mutId,
            companionBossKind: companion,
          });
          if (rec.outcome === 'clear') clears += 1;
          dur += rec.durationSec;
          hp += rec.minHullPct;
        } finally {
          restore();
        }
      }
      console.log(
        `  [${stage.code.padEnd(4)} ${frontier.pillar.padEnd(5)} ${companion ? 'dbl' : 'std'} ${evalRes.tier}/${defEval.overallTier}] ${mutId.padEnd(22)} | HP ${scaling.enemyLevel} Atk ${scaling.enemyAttackLevel} loot≤${scaling.finaleChaseMax} | Clr=${clears}/${seeds.length} Avg=${(dur / seeds.length).toFixed(0).padStart(3)}s MinHP=${String(Math.round(hp / seeds.length)).padStart(3)}%`
      );
    }
  }
}

/**
 * Phase 5: authored Case File finales flown by the endgame/dark dev kits at their own contract
 * scaling. The capstone (M-5 Boss Rush, Nyx Form V → Charybdis at 85%, Overcharged + the first
 * offered second condition) reports hull at each round start (ES/Hull carry-over), the Rook duel
 * and the Vault King finale fly a frontier Endless Dark stage.
 */
function runCaseFileAudit(opts: PlaytestCliOptions): void {
  console.log('\n=== 4. CASE FILE FINALES (Phase 5 · authored contracts · 3 seeds) ===');
  const seeds = [42, 101, 202];
  const step = CASE_FILES.capstone_warrant_7.steps[0];
  const capStage = buildFinalMawStageConfig(5);
  const capFrontier = getContractScalingFrontier(capStage.id, 50);
  const darkDepth = 40;
  const darkStage = getEndlessDarkStageConfig(darkDepth);
  const darkFrontier = getContractScalingFrontier(darkStage.id, darkDepth);
  const buildLoadout = (frontierLevel: number, pillar: 'dark' | 'maw') => {
    const kit = pillar === 'maw' ? buildDevBTierKitForEndgameLevel(frontierLevel) : buildDevBTierKitForDarkDepth(darkDepth);
    const weapon = kit.weapons.find((w) => w.id === kit.equippedWeaponId) ?? kit.weapons[0];
    const castPlan = compileCastPlan(weapon, kit.openSlots);
    const relics = kit.equippedRelics.filter((r) => r !== null);
    const defenseProfile = compileDefenseProfile(kit.defenseGrid, relics);
    const evalRes = evaluateBuildForAct(castPlan, weapon, 4, undefined, { areaLevelOverride: frontierLevel, isEndlessDark: true });
    const defEval = evaluateDefenseMetrics(defenseProfile, frontierLevel);
    return {
      evalRes,
      defEval,
      loadout: {
        castPlan,
        defenseProfile,
        ownedRelics: relics.map((r) => r.relicId),
        loadoutSummary: `Case audit kit Lv${frontierLevel}`,
        weaponIlvl: weapon.itemLevel,
        avgLoadoutIlvl: weapon.itemLevel,
        buildTier: evalRes.tier,
        buildDps: evalRes.singleTargetDps,
        buildSwarmDps: evalRes.swarmDps,
      },
    };
  };
  const scenarios: Array<{
    label: string;
    stage: StageConfig;
    frontier: { frontierLevel: number; pillar: BountyPillar };
    mutator: BountyMutatorId;
    overrides: Partial<StageSimOverrides>;
  }> = [
    {
      label: 'Capstone M-5 Nyx V→Charybdis',
      stage: capStage,
      frontier: capFrontier,
      mutator: step.mutatorIds[0],
      overrides: {
        bossRush: (step.bossRushKinds ?? []).map((kind, i) => ({
          kind,
          hpScale: step.bossHpScales?.[kind] ?? getBossRushRoundHpScale(i + 1, step.bossRushKinds?.length ?? 2),
          evoTier: step.bossEvolutionTiers?.[kind],
        })),
      },
    },
    { label: `Rook duel D-${darkDepth}`, stage: darkStage, frontier: darkFrontier, mutator: 'high_altitude', overrides: { finaleBossKind: 'boss_rook' } },
    { label: `Vault King finale D-${darkDepth}`, stage: darkStage, frontier: darkFrontier, mutator: 'armored_fleet', overrides: { finaleBossKind: 'boss_vault_king' } },
  ];
  for (const sc of scenarios) {
    const { evalRes, defEval, loadout } = buildLoadout(sc.frontier.frontierLevel, sc.frontier.pillar === 'maw' ? 'maw' : 'dark');
    const scaling = computeBountyScalingForFrontier(sc.frontier, evalRes.tier, evalRes.ratioToActTarget, defEval.overallTier);
    let clears = 0;
    const runs: string[] = [];
    for (const seed of seeds) {
      const restore = installSeededRandom(seed);
      try {
        const roundHullLog: number[] = [];
        const bossMetrics = { invulnSec: 0, staggerSec: 0, sanctuaryZonesSeen: 0, phasePeak: 1, damageBySource: {} as Record<string, number> };
        const rec = simulateStage(sc.stage, opts, {
          bossMetrics,
          customLoadout: loadout,
          enemyLevelOverride: scaling.enemyLevel,
          enemyAttackLevelOverride: scaling.enemyAttackLevel,
          bountyMutatorId: sc.mutator,
          ...sc.overrides,
          roundHullLog,
        });
        if (rec.outcome === 'clear') clears += 1;
        const topSrc = Object.entries(bossMetrics.damageBySource)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 2)
          .map(([k, v]) => `${k}=${v}`)
          .join(',');
        runs.push(
          `${rec.outcome[0].toUpperCase()}(${rec.durationSec.toFixed(0)}s,min${rec.minHullPct}%${roundHullLog.length > 1 ? `,r2@${roundHullLog[1]}%` : ''}${topSrc ? `,${topSrc}` : ''})`
        );
      } finally {
        restore();
      }
    }
    console.log(
      `  [${sc.label.padEnd(30)} ${evalRes.tier}/${defEval.overallTier}] ${sc.mutator.padEnd(21)} | HP ${scaling.enemyLevel} Atk ${scaling.enemyAttackLevel} | Clr=${clears}/${seeds.length} | ${runs.join(' ')}`
    );
  }
}

// ==================== DIRECT BOSS SANDBOX CLI VALIDATOR ====================

function runBossSandboxCli(opts: PlaytestCliOptions): void {
  const id = (opts.bossId ?? '').toLowerCase();
  let stage: StageConfig;
  let customLoadout: ReturnType<typeof buildStageLoadout>;

  const compileDarkLoadout = (depth: number) => {
    const kit = buildDevBTierKitForDarkDepth(depth);
    const weapon = kit.weapons.find((w) => w.id === kit.equippedWeaponId) ?? kit.weapons[0];
    const castPlan = compileCastPlan(weapon, kit.openSlots);
    const equippedRelics = kit.equippedRelics.filter((r) => r !== null);
    const defenseProfile = compileDefenseProfile(kit.defenseGrid, equippedRelics);
    const evalRes = evaluateCastPlan(castPlan, weapon);
    return {
      castPlan,
      defenseProfile,
      ownedRelics: equippedRelics.map((r) => r.relicId),
      loadoutSummary: `Dark D-${depth} B-Tier (Wpn Lv${weapon.itemLevel})`,
      weaponIlvl: weapon.itemLevel,
      avgLoadoutIlvl: weapon.itemLevel,
      buildTier: 'B' as const,
      buildDps: evalRes.singleTargetDps,
      buildSwarmDps: evalRes.swarmDps,
    };
  };

  if (id === 'nyx' || id === 'boss_nyx_void') {
    const depth = (opts.bossForm * 10) as 10 | 20 | 30 | 40 | 50;
    stage = getEndlessDarkStageConfig(depth);
    customLoadout = compileDarkLoadout(depth);
  } else if (id === 'vault_king' || id === 'bullion' || id === 'boss_vault_king') {
    stage = getEndlessDarkStageConfig(45);
    customLoadout = compileDarkLoadout(45);
  } else if (opts.bossTier2) {
    const t2DepthMap: Record<string, number> = {
      baron: 5,
      boss_zeppelin: 5,
      arachne: 15,
      boss_arachne: 15,
      ignis: 25,
      boss_ignis: 25,
      purrdition: 35,
      boss_purrdition: 35,
    };
    const depth = t2DepthMap[id] ?? 5;
    stage = getEndlessDarkStageConfig(depth);
    customLoadout = compileDarkLoadout(depth);
  } else {
    const actMap: Record<string, number> = {
      baron: 1,
      boss_zeppelin: 1,
      arachne: 2,
      boss_arachne: 2,
      ignis: 3,
      boss_ignis: 3,
      purrdition: 4,
      boss_purrdition: 4,
    };
    const actNum = actMap[id] ?? 1;
    stage = getStageConfig(actNum, 4);
    customLoadout = buildStageLoadout(stage, opts.gear);
  }

  const bossMetrics = {
    invulnSec: 0,
    staggerSec: 0,
    sanctuaryZonesSeen: 0,
    phasePeak: opts.bossPhase,
    damageBySource: {} as Record<string, number>,
  };

  const rec = simulateStage(stage, opts, {
    customLoadout,
    startAtFinaleWave: true,
    sandboxStartPhase: opts.bossPhase,
    bossMetrics,
  });

  const dmgEntries = Object.entries(bossMetrics.damageBySource)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([src, amt]) => `${src}=${amt}`)
    .join(', ');

  console.log('\n=== Winghound Direct Boss Sandbox Validator ===');
  console.log(
    `Target: ${stage.finaleName} (${stage.code} · Lv ${stage.areaLevel}${stage.isTier2Boss ? ' · T2 Void' : ''}${stage.bossEvolutionTier ? ` · Form ${stage.bossEvolutionTier}` : ''}) | Start Phase ${opts.bossPhase} | Profile=${opts.profile}`
  );
  console.log(
    `Result: ${rec.outcome.toUpperCase()} in ${rec.durationSec.toFixed(1)}s | Peak Phase=${bossMetrics.phasePeak} | Min HP=${rec.minHullPct}% | Hits=${rec.hitsTaken} | EffDPS=${rec.effectiveDps ?? 0}`
  );
  console.log(
    `Setpieces: SanctuaryZones=${bossMetrics.sanctuaryZonesSeen} | Invuln=${bossMetrics.invulnSec.toFixed(2)}s | StaggerWindow=${bossMetrics.staggerSec.toFixed(2)}s`
  );
  console.log(`Damage Breakdown: ${dmgEntries || 'none (no-hit clear)'}`);
}

// ==================== MAIN HARNESS WITH INCREMENTAL CHECKPOINTING ====================

function main(): void {
  const opts = parseArgs(process.argv.slice(2));
  const restoreRandom =
    opts.seed !== null ? installSeededRandom(opts.seed) : () => {};

  if (opts.bossId) {
    try {
      runBossSandboxCli(opts);
    } finally {
      restoreRandom();
    }
    return;
  }

  if (opts.mode === 'parity') {
    try {
      runProjectileParityArena(opts);
    } finally {
      restoreRandom();
    }
    return;
  }

  if (opts.mode === 'deep') {
    try {
      runDeepEndgameStressSuite(opts);
    } finally {
      restoreRandom();
    }
    return;
  }

  if (opts.mode === 'scrip-audit') {
    try {
      runScripPerClearAudit(opts);
    } finally {
      restoreRandom();
    }
    return;
  }

  if (opts.mode === 'endless-audit') {
    try {
      runEndlessPresetAndStAudit(opts);
    } finally {
      restoreRandom();
    }
    return;
  }

  if (opts.mode === 'bounty-audit') {
    try {
      runBountyBalanceAudit(opts);
      runEndgameContractAudit(opts);
      runCaseFileAudit(opts);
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
