import { evaluateCastPlan } from '../src/game/balanceAnalyzer';
import {
  MODULE_BLUEPRINTS,
  createModuleItem,
  createWeaponItem,
} from '../src/game/catalog';
import { compileCastPlan } from '../src/game/chainCompiler';
import {
  EnemyUnit,
  EngineWorldState,
  PLAYER_BULLET_CAP,
  WORLD_H,
  WORLD_W,
  createInitialWorldState,
  rebuildEnemySpatialGrid,
} from '../src/game/engineState';
import {
  emitCastNode,
  triggerCorrosiveContagion,
  updateFireZonesAndStatus,
  updatePlayerBullets,
} from '../src/game/ordnanceCombat';
import type { CastPlan, ModuleItem, Rarity, WeaponItem } from '../src/game/types';

// ==================== DETERMINISTIC PRNG ====================

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function installSeededRandom(seed: number): () => void {
  const original = Math.random;
  Math.random = createMulberry32(seed);
  return () => {
    Math.random = original;
  };
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) * 0.5;
}

function driftPct(live: number, stat: number): number {
  if (stat <= 0) return live > 0 ? 999 : 0;
  return Math.round(((live - stat) / stat) * 100);
}

// ==================== BUILD HELPERS ====================

const CRYO_PROJECTILES = ['hoarfrost_needle', 'cryo_spire', 'glacial_pincer'] as const;
const CORROSIVE_PROJECTILES = ['vitriol_ampoule', 'caustic_bellows', 'blight_wasp'] as const;
const ELEMENTAL_PROJECTILES = [...CRYO_PROJECTILES, ...CORROSIVE_PROJECTILES] as const;

const STD_BASELINE_PROJECTILES = [
  'rivet_bolt',
  'flak_canister',
  'incendiary_flare',
  'arc_spark',
  'sawtooth_disc',
  'napalm_canister',
  'gyro_glaive',
  'clockwork_mine',
  'magneto_snare',
  'magma_mortar',
  'soul_shard_lance',
  'dive_siren',
  'carbon_beam',
  'propwash_chaff',
] as const;

const ALL_TRIGGERS = [
  'on_hit_trigger',
  'on_kill_trigger',
  'fuse_timer_trigger',
  'on_crit_trigger',
  'on_expire_trigger',
  'on_bounce_trigger',
  'on_shatter_trigger',
] as const;

function makeWeapon(slotCount: number, rarity: Rarity, itemLevel: number): WeaponItem {
  return createWeaponItem('sopwith_rivet', rarity, {
    forcedSlots: Math.max(3, slotCount),
    forcedLockedSlots: {},
    itemLevel,
  });
}

function buildSlots(
  moduleIds: string[],
  rarity: Rarity,
  itemLevel: number
): Record<number, ModuleItem | null> {
  const slots: Record<number, ModuleItem | null> = {};
  moduleIds.forEach((id, idx) => {
    slots[idx] = createModuleItem(id, rarity, false, itemLevel);
  });
  return slots;
}

function formatCodes(moduleIds: string[]): string {
  return moduleIds.map((id) => MODULE_BLUEPRINTS[id]?.shortCode ?? id).join(' ');
}

// ==================== 60HZ ARENA SIMULATOR (BOSS, ARMORED BOSS, SWARM) ====================

type RangeMode = 'boss' | 'armored_boss' | 'swarm';

interface SimResult {
  liveDps: number;
  damage: number;
  childDamage: number;
  childBulletsSpawned: number;
  kills: number;
  armorBreaks: number;
  peakActiveBullets: number;
  capHitFrames: number;
  totalFrames: number;
  sawNaN: boolean;
}

function makeArenaEnemy(
  id: number,
  kind: 'boss_zeppelin' | 'tabby_scout',
  x: number,
  y: number,
  radius: number,
  hp: number,
  armor = 0
): EnemyUnit {
  return {
    id,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    radius,
    hp,
    maxHp: hp,
    armor,
    maxArmor: armor,
    armorBrokenTimer: 0,
    level: 55,
    scoreValue: 100,
    fireCooldown: 99,
    stateTimer: 0,
    phase: 1,
    angle: Math.PI / 2,
    spiralAngle: 0,
    orbitDir: 0,
    targetX: x,
    targetY: y,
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
    isMiniboss: false,
    isTier2: false,
    dropChance: 0,
    telegraphTimer: 0,
    telegraphAngle: Math.PI / 2,
  };
}

function simulate60Hz(
  plan: CastPlan,
  range: RangeMode,
  durationSec: number,
  seed: number,
  swarmHp = 1800,
  bossArmor = 14000
): SimResult {
  const restore = installSeededRandom(seed);
  try {
    const world: EngineWorldState = createInitialWorldState();
    world.castPlan = plan;
    const p = world.player;
    const rootBlock = plan.blocks[0];
    const projSpeed = Math.max(180, rootBlock?.speed ?? 520);

    const bossBaseY = 128;
    // Module-agnostic standoff (ORD-R9)
    const playerBaseY = 382;
    p.x = WORLD_W * 0.5;
    p.y = playerBaseY;
    p.aimAngle = -Math.PI / 2;
    p.fireTimer = 0;
    p.castBlockCursor = 0;

    let nextId = 1;
    const swarmAnchors = [
      { ox: -155, oy: 120, phase: 0.0 },
      { ox: 0, oy: 112, phase: 1.1 },
      { ox: 155, oy: 120, phase: 2.2 },
      { ox: -105, oy: 196, phase: 0.7 },
      { ox: 105, oy: 196, phase: 1.8 },
      { ox: 0, oy: 204, phase: 2.9 },
      { ox: -185, oy: 264, phase: 1.4 },
      { ox: 185, oy: 264, phase: 2.5 },
      { ox: 0, oy: 274, phase: 0.4 },
    ];

    const spawnSwarmSlot = (slotIdx: number, t: number): EnemyUnit => {
      const a = swarmAnchors[slotIdx];
      const x = WORLD_W * 0.5 + a.ox + Math.sin(t * 1.05 + a.phase) * 32;
      const y = a.oy + Math.cos(t * 0.8 + a.phase) * 18;
      const u = makeArenaEnemy(nextId++, 'tabby_scout', x, y, 22, swarmHp, 0);
      u.orbitDir = slotIdx;
      return u;
    };

    if (range === 'boss' || range === 'armored_boss') {
      world.enemies.push(
        makeArenaEnemy(
          nextId++,
          'boss_zeppelin',
          WORLD_W * 0.5,
          bossBaseY,
          52,
          80_000_000,
          range === 'armored_boss' ? bossArmor : 0
        )
      );
    } else {
      for (let i = 0; i < swarmAnchors.length; i += 1) {
        world.enemies.push(spawnSwarmSlot(i, 0));
      }
    }

    const dt = 1 / 60;
    const steps = Math.ceil(durationSec * 60);
    let elapsed = 0;
    let aimJitterTimer = 0;
    let aimJitterRad = 0;
    let kills = 0;
    let childBulletsSpawned = 0;
    let peakActiveBullets = 0;
    let capHitFrames = 0;
    let sawNaN = false;
    const prevActive = new Uint8Array(PLAYER_BULLET_CAP);

    const handleDeath = (e: EnemyUnit) => {
      const idx = world.enemies.findIndex((u) => u.id === e.id);
      if (idx === -1) return;
      if (range === 'boss' || range === 'armored_boss') {
        e.hp = e.maxHp;
        return;
      }
      // Mirror engine.ts death order: fire Corrosive Contagion BEFORE removing/respawning victim!
      triggerCorrosiveContagion(world, e, handleDeath);
      kills += 1;
      const slotIdx = e.orbitDir % swarmAnchors.length;
      const curIdx = world.enemies.findIndex((u) => u.id === e.id);
      if (curIdx !== -1) {
        world.enemies[curIdx] = spawnSwarmSlot(slotIdx, elapsed);
      }
    };

    for (let step = 0; step < steps; step += 1) {
      elapsed += dt;
      world.totalTime = elapsed;
      world.spawnsThisFrame = 0;

      if (range === 'boss' || range === 'armored_boss') {
        const b = world.enemies[0];
        const nextX = WORLD_W * 0.5 + Math.sin(elapsed * 0.65) * 165;
        const nextY = bossBaseY + Math.sin(elapsed * 1.0) * 18;
        b.vx = (nextX - b.x) / dt;
        b.vy = (nextY - b.y) / dt;
        b.x = nextX;
        b.y = nextY;
        const trackGain = 0.68;
        p.x = WORLD_W * 0.5 + (b.x - WORLD_W * 0.5) * trackGain + Math.sin(elapsed * 1.3) * 26;
        p.y = playerBaseY + Math.cos(elapsed * 0.75) * 16;
      } else {
        for (const e of world.enemies) {
          const a = swarmAnchors[e.orbitDir % swarmAnchors.length];
          const targetX = WORLD_W * 0.5 + a.ox + Math.sin(elapsed * 1.05 + a.phase) * 32;
          const targetY = a.oy + Math.cos(elapsed * 0.8 + a.phase) * 18;
          e.vx = (targetX - e.x) * 3.0;
          e.vy = (targetY - e.y) * 3.0;
          e.x = Math.max(40, Math.min(WORLD_W - 40, e.x + e.vx * dt));
          e.y = Math.max(60, Math.min(WORLD_H * 0.65, e.y + e.vy * dt));
        }
        const swarmPlayerY = 406;
        p.x = WORLD_W * 0.5 + Math.sin(elapsed * 0.9) * 105;
        p.y = swarmPlayerY + Math.cos(elapsed * 0.7) * 18;
      }

      aimJitterTimer -= dt;
      if (aimJitterTimer <= 0) {
        aimJitterTimer = 0.32;
        aimJitterRad = ((Math.random() * 2 - 1) * 4.2 * Math.PI) / 180;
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
        p.aimTargetX = leadX;
        p.aimTargetY = leadY;
      }

      p.fireTimer -= dt;
      if (p.fireTimer <= 0 && plan.blocks.length > 0) {
        const blk = plan.blocks[p.castBlockCursor % plan.blocks.length];
        p.castBlockCursor = (p.castBlockCursor + 1) % plan.blocks.length;
        const wrapped = p.castBlockCursor === 0;
        p.fireTimer = Math.max(0.05, blk.castInterval + (wrapped ? plan.cycleResetDelay : 0));
        emitCastNode(
          world,
          blk,
          p.x + Math.cos(p.aimAngle) * 18,
          p.y + Math.sin(p.aimAngle) * 18,
          p.aimAngle,
          1,
          -1,
          handleDeath
        );
      }

      rebuildEnemySpatialGrid(world);
      updatePlayerBullets(world, dt, handleDeath);
      updateFireZonesAndStatus(world, dt, handleDeath);

      let activeNow = 0;
      for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
        const b = world.playerBullets[i];
        const isAct = b.active ? 1 : 0;
        if (isAct) {
          activeNow += 1;
          if (!prevActive[i] && b.depth >= 1) {
            childBulletsSpawned += 1;
          }
          if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.damage)) {
            sawNaN = true;
          }
        }
        prevActive[i] = isAct;
      }
      if (activeNow > peakActiveBullets) peakActiveBullets = activeNow;
      if (activeNow >= PLAYER_BULLET_CAP - 10) capHitFrames += 1;
    }

    const childDamage =
      world.stageDamageByDepth[1] +
      world.stageDamageByDepth[2] +
      world.stageDamageByDepth[3];

    return {
      liveDps: Math.round(world.stageDamageDealt / durationSec),
      damage: Math.round(world.stageDamageDealt),
      childDamage: Math.round(childDamage),
      childBulletsSpawned,
      kills,
      armorBreaks: world.stageArmorBreaks,
      peakActiveBullets,
      capHitFrames,
      totalFrames: steps,
      sawNaN,
    };
  } finally {
    restore();
  }
}

// ==================== AUDIT REPORT ENGINE ====================

interface GateCheck {
  name: string;
  passed: boolean;
  detail: string;
}

function main(): void {
  const startMs = Date.now();
  const seed = 20261213;
  const gates: GateCheck[] = [];
  const recordGate = (name: string, passed: boolean, detail: string) => {
    gates.push({ name, passed, detail });
  };

  console.log('\n========================================================================================');
  console.log('WINGHOUND EXTENSIVE CRYO & CORROSIVE BALANCE AUDIT (THEORYCRAFT + 60HZ LIVE PHYSICS)');
  console.log('========================================================================================');

  // =====================================================================================
  // PART 1: THEORYCRAFTED NUMBER AUDITS (STATIC ANALYZER ACROSS TIERS & BRACKETS)
  // =====================================================================================

  console.log('\n--- PART 1A: Bare 1-Slot Theorycraft vs 60Hz Live (Lv 55 Ace) ---');
  const bareItemLvl = 55;
  const stdBareRows = STD_BASELINE_PROJECTILES.map((id, idx) => {
    const w = makeWeapon(3, 'ace', bareItemLvl);
    const plan = compileCastPlan(w, buildSlots([id], 'ace', bareItemLvl));
    const stat = evaluateCastPlan(plan, w);
    const boss = simulate60Hz(plan, 'boss', 6.5, seed + 100 + idx * 5);
    const swarm = simulate60Hz(plan, 'swarm', 6.5, seed + 101 + idx * 5, 950);
    return { id, stat, boss, swarm };
  });
  const stdBareMedStatST = median(stdBareRows.map((r) => r.stat.singleTargetDps));
  const stdBareMedStatSW = median(stdBareRows.map((r) => r.stat.swarmDps));
  const stdBareMedLiveST = median(stdBareRows.map((r) => r.boss.liveDps));
  const stdBareMedLiveSW = median(stdBareRows.map((r) => r.swarm.liveDps));

  console.log(
    `  Standard 14-Projectile Median -> Static: ${Math.round(stdBareMedStatST)} ST / ${Math.round(stdBareMedStatSW)} SW | 60Hz Live: ${Math.round(stdBareMedLiveST)} ST / ${Math.round(stdBareMedLiveSW)} SW`
  );
  console.log(
    '  | Projectile               | Stat ST | Live ST | vsStd | Drift | Stat SW | Live SW | vsStd | SWDrift | ArmBoss |'
  );
  console.log(
    '  | ------------------------ | ------- | ------- | ----- | ----- | ------- | ------- | ----- | ------- | ------- |'
  );

  const elemBareRows = ELEMENTAL_PROJECTILES.map((id, idx) => {
    const w = makeWeapon(3, 'ace', bareItemLvl);
    const plan = compileCastPlan(w, buildSlots([id], 'ace', bareItemLvl));
    const stat = evaluateCastPlan(plan, w);
    const boss = simulate60Hz(plan, 'boss', 6.5, seed + 500 + idx * 7);
    const armBoss = simulate60Hz(plan, 'armored_boss', 6.5, seed + 502 + idx * 7, 1800, 6500);
    const swarm = simulate60Hz(plan, 'swarm', 6.5, seed + 501 + idx * 7, 950);
    const bRatio = boss.liveDps / Math.max(1, stdBareMedLiveST);
    const sRatio = swarm.liveDps / Math.max(1, stdBareMedLiveSW);
    const bDrift = driftPct(boss.liveDps, stat.singleTargetDps);
    const sDrift = driftPct(swarm.liveDps, stat.swarmDps);
    console.log(
      `  | ${MODULE_BLUEPRINTS[id].name.padEnd(24)} | ${String(stat.singleTargetDps).padStart(7)} | ${String(boss.liveDps).padStart(7)} | ${`${bRatio.toFixed(2)}x`.padStart(5)} | ${`${bDrift >= 0 ? '+' : ''}${bDrift}%`.padStart(5)} | ${String(stat.swarmDps).padStart(7)} | ${String(swarm.liveDps).padStart(7)} | ${`${sRatio.toFixed(2)}x`.padStart(5)} | ${`${sDrift >= 0 ? '+' : ''}${sDrift}%`.padStart(7)} | ${String(armBoss.liveDps).padStart(7)} |`
    );
    return { id, stat, boss, armBoss, swarm, bRatio, sRatio, bDrift, sDrift };
  });

  const bareBandOk = elemBareRows.every((r) => {
    const isCryo = (CRYO_PROJECTILES as readonly string[]).includes(r.id);
    // Phase 1 §5.1: Ice trades raw solo-boss DPS (~0.45x-0.75x) for Chill/Freeze/Frostbound crowd control
    const minRole = isCryo ? 0.55 : 0.72;
    return (
      !r.boss.sawNaN &&
      !r.swarm.sawNaN &&
      Math.max(r.bRatio, r.sRatio) >= minRole &&
      r.bRatio <= 1.65 &&
      r.sRatio <= 2.35
    );
  });
  recordGate(
    'Bare 1-Slot Cryo (CC >=0.55x) & Corrosive (>=0.72x) Band vs Std Median',
    bareBandOk,
    elemBareRows
      .map((r) => `${MODULE_BLUEPRINTS[r.id].shortCode}(${r.bRatio.toFixed(2)}x/${r.sRatio.toFixed(2)}x)`)
      .join(' · ')
  );

  // =====================================================================================
  // PART 1B: 3-SLOT DIRECT CARRY SHOOTOUT (THEORYCRAFT + 60HZ LIVE)
  // =====================================================================================

  console.log('\n--- PART 1B: 3-Slot Direct Carry Shootout (3x + HVY + X · Lv 55 Ace) ---');
  const std3Ids = ['rivet_bolt', 'flak_canister', 'incendiary_flare', 'arc_spark', 'napalm_canister', 'soul_shard_lance', 'dive_siren'];
  const std3Rows = std3Ids.map((id, idx) => {
    const mods = ['tri_fan', 'heavy_brass', id];
    const w = makeWeapon(3, 'ace', 55);
    const plan = compileCastPlan(w, buildSlots(mods, 'ace', 55));
    const stat = evaluateCastPlan(plan, w);
    const boss = simulate60Hz(plan, 'boss', 6.5, seed + 1000 + idx * 7);
    const swarm = simulate60Hz(plan, 'swarm', 6.5, seed + 1001 + idx * 7, 1500);
    return { id, stat, boss, swarm };
  });
  const std3MedLiveST = median(std3Rows.map((r) => r.boss.liveDps));
  const std3MedLiveSW = median(std3Rows.map((r) => r.swarm.liveDps));
  console.log(
    `  Standard 3-Slot Median -> Live ST: ${Math.round(std3MedLiveST)} | Live SW: ${Math.round(std3MedLiveSW)}`
  );
  console.log(
    '  | 3-Slot Carry Build                 | Stat ST | Live ST | vsStd | Drift | Stat SW | Live SW | vsStd | SWDrift |'
  );
  console.log(
    '  | ---------------------------------- | ------- | ------- | ----- | ----- | ------- | ------- | ----- | ------- |'
  );

  const carrySpecs: Array<{ label: string; mods: string[] }> = [
    ...ELEMENTAL_PROJECTILES.map((id) => ({
      label: `3x+HVY+${MODULE_BLUEPRINTS[id].shortCode}`,
      mods: ['tri_fan', 'heavy_brass', id],
    })),
    { label: '3x+CRT+ICE (Crit Shatter)', mods: ['tri_fan', 'deadeye_lens', 'hoarfrost_needle'] },
    { label: '3x+RIM+ICE (Fast Freeze CC)', mods: ['tri_fan', 'brittle_primer', 'hoarfrost_needle'] },
    { label: '3x+RIM+PNC (Clap Freeze CC)', mods: ['tri_fan', 'brittle_primer', 'glacial_pincer'] },
    { label: '3x+VIT+RVT (Corrosive Enabler)', mods: ['tri_fan', 'vitriol_coating', 'rivet_bolt'] },
    { label: '3x+ALK+VTR (3-Stk Acid Boil)', mods: ['tri_fan', 'alkahest_catalyst', 'vitriol_ampoule'] },
    { label: '3x+ALK+CST (Boil Plume)', mods: ['tri_fan', 'alkahest_catalyst', 'caustic_bellows'] },
    { label: '3x+ALK+WSP (Boil Swarm)', mods: ['tri_fan', 'alkahest_catalyst', 'blight_wasp'] },
  ];

  const carryResults = carrySpecs.map((spec, idx) => {
    const w = makeWeapon(3, 'ace', 55);
    const plan = compileCastPlan(w, buildSlots(spec.mods, 'ace', 55));
    const stat = evaluateCastPlan(plan, w);
    const boss = simulate60Hz(plan, 'boss', 6.5, seed + 1400 + idx * 7);
    const swarm = simulate60Hz(plan, 'swarm', 6.5, seed + 1401 + idx * 7, 1500);
    const bRatio = boss.liveDps / Math.max(1, std3MedLiveST);
    const sRatio = swarm.liveDps / Math.max(1, std3MedLiveSW);
    const bDrift = driftPct(boss.liveDps, stat.singleTargetDps);
    const sDrift = driftPct(swarm.liveDps, stat.swarmDps);
    console.log(
      `  | ${spec.label.padEnd(34)} | ${String(stat.singleTargetDps).padStart(7)} | ${String(boss.liveDps).padStart(7)} | ${`${bRatio.toFixed(2)}x`.padStart(5)} | ${`${bDrift >= 0 ? '+' : ''}${bDrift}%`.padStart(5)} | ${String(stat.swarmDps).padStart(7)} | ${String(swarm.liveDps).padStart(7)} | ${`${sRatio.toFixed(2)}x`.padStart(5)} | ${`${sDrift >= 0 ? '+' : ''}${sDrift}%`.padStart(7)} |`
    );
    return { ...spec, stat, boss, swarm, bRatio, sRatio, bDrift, sDrift };
  });

  const carry3BandOk = carryResults.every((r) => {
    const isCryoUtility = r.mods.includes('brittle_primer');
    const isCryoBuild = r.mods.some((m) => (CRYO_PROJECTILES as readonly string[]).includes(m));
    const minRole = isCryoUtility ? 0.42 : isCryoBuild ? 0.55 : 0.72;
    return (
      !r.boss.sawNaN &&
      !r.swarm.sawNaN &&
      Math.max(r.bRatio, r.sRatio) >= minRole &&
      r.bRatio <= 1.75 &&
      r.sRatio <= 2.35
    );
  });
  recordGate(
    '3-Slot Cryo (CC >=0.42x) & Corrosive (>=0.72x) Carry Band vs Std Median',
    carry3BandOk,
    `maxST=${Math.max(...carryResults.map((r) => r.bRatio)).toFixed(2)}x, maxSW=${Math.max(...carryResults.map((r) => r.sRatio)).toFixed(2)}x`
  );

  // =====================================================================================
  // PART 2: 6x7 PAIRWISE CRYO/CORROSIVE x TRIGGER 60HZ MATRIX (42 LIVE TESTS)
  // =====================================================================================

  console.log('\n--- PART 2: 6x7 Pairwise Cryo/Corrosive x Trigger 60Hz Matrix (42 Pairs) ---');
  let pairFailures = 0;
  const pairFailureDetails: string[] = [];

  for (let pi = 0; pi < ELEMENTAL_PROJECTILES.length; pi += 1) {
    const projId = ELEMENTAL_PROJECTILES[pi];
    const isCryo = (CRYO_PROJECTILES as readonly string[]).includes(projId);
    for (let ti = 0; ti < ALL_TRIGGERS.length; ti += 1) {
      const trigId = ALL_TRIGGERS[ti];
      const trigBp = MODULE_BLUEPRINTS[trigId];
      const projBp = MODULE_BLUEPRINTS[projId];
      const mods =
        trigBp.triggerEvent === 'onCrit' || (trigBp.triggerEvent === 'onShatter' && isCryo)
          ? ['deadeye_lens', projId, trigId, 'rivet_bolt']
          : [projId, trigId, 'rivet_bolt'];
      const w = makeWeapon(4, 'ace', 55);
      const plan = compileCastPlan(w, buildSlots(mods, 'ace', 55));

      const boss = simulate60Hz(plan, 'boss', 5.0, seed + 2000 + pi * 30 + ti * 3);
      // Give Cryo onShatter swarm targets enough HP to freeze at 5 Chill stacks before dying
      const pairSwarmHp = trigBp.triggerEvent === 'onShatter' ? 2400 : 550;
      const swarm = simulate60Hz(plan, 'swarm', 5.0, seed + 2001 + pi * 30 + ti * 3, pairSwarmHp);

      const deadBounce = trigBp.triggerEvent === 'onBounce' && (projBp.baseBounces ?? 0) <= 0;
      const deadShatter = trigBp.triggerEvent === 'onShatter' && !isCryo;
      const deadExpected = deadBounce || deadShatter;
      const isShortFlightPulse =
        trigBp.triggerEvent === 'onTimer' &&
        (projBp.spirePulseCount ?? 0) <= 0 &&
        (projBp.baseBounces ?? 0) <= 0 &&
        (projBp.basePierce ?? 0) <= 2;

      const bossLive = boss.childBulletsSpawned > 0 || boss.childDamage > 0;
      const swarmLive = swarm.childBulletsSpawned > 0 || swarm.childDamage > 0;

      if (boss.sawNaN || swarm.sawNaN) {
        pairFailures += 1;
        pairFailureDetails.push(`${projId}+${trigId}: NaN`);
      } else if (boss.capHitFrames >= 120 || swarm.capHitFrames >= 120) {
        pairFailures += 1;
        pairFailureDetails.push(`${projId}+${trigId}: cap saturation`);
      } else if (deadExpected) {
        if (bossLive || swarmLive) {
          pairFailures += 1;
          pairFailureDetails.push(
            `${projId}+${trigId}: dead pair misfired (boss=${boss.childBulletsSpawned}, swarm=${swarm.childBulletsSpawned})`
          );
        }
      } else if (isShortFlightPulse) {
        // Fast direct-impact darts impact before 0.55s Pulse Relay interval unless slowed with Heavy Drift:
        // verify zero phantom static DPS when live fires 0 pulses.
        const bareStat = evaluateCastPlan(compileCastPlan(w, buildSlots([projId], 'ace', 55)), w);
        const pairStat = evaluateCastPlan(plan, w);
        if (!bossLive && pairStat.singleTargetDps > bareStat.singleTargetDps * 1.12) {
          pairFailures += 1;
          pairFailureDetails.push(
            `${projId}+${trigId}: 0 live pulses in flight, but static awarded ${pairStat.singleTargetDps} vs bare ${bareStat.singleTargetDps}`
          );
        }
      } else if (trigBp.triggerEvent === 'onShatter') {
        // Phase 1 §5.1: Bosses NEVER freeze (Frostbound only), so onShatter MUST be silent on lone Boss and active in Swarm!
        if (bossLive) {
          pairFailures += 1;
          pairFailureDetails.push(
            `${projId}+${trigId}: Boss shattered unexpectedly (bossChild=${boss.childBulletsSpawned})`
          );
        } else if (!swarmLive) {
          pairFailures += 1;
          pairFailureDetails.push(
            `${projId}+${trigId}: Swarm Cryo Shatter silent (swarmChild=${swarm.childBulletsSpawned}, kills=${swarm.kills})`
          );
        }
      } else {
        const needsBoss = trigBp.triggerEvent !== 'onKill';
        const anyLive = bossLive || swarmLive;
        if ((needsBoss && !bossLive && !anyLive) || (needsBoss && trigBp.triggerEvent !== 'onTimer' && !bossLive) || (!needsBoss && swarm.kills > 0 && !swarmLive)) {
          pairFailures += 1;
          pairFailureDetails.push(
            `${projId}+${trigId}: active pair silent (bossChild=${boss.childBulletsSpawned}, swarmChild=${swarm.childBulletsSpawned}, kills=${swarm.kills})`
          );
        }
      }
    }
  }
  console.log(
    `  Checked ${ELEMENTAL_PROJECTILES.length * ALL_TRIGGERS.length} pairs: ${ELEMENTAL_PROJECTILES.length * ALL_TRIGGERS.length - pairFailures}/${ELEMENTAL_PROJECTILES.length * ALL_TRIGGERS.length} passed.`
  );
  if (pairFailureDetails.length > 0) {
    for (const d of pairFailureDetails) console.log(`    [FAIL] ${d}`);
  }
  recordGate(
    '6x7 Pairwise Cryo/Corrosive x Trigger 60Hz Liveness & Dead-Pair Guard (42 pairs)',
    pairFailures === 0,
    pairFailures === 0 ? '42/42 clean' : pairFailureDetails.slice(0, 3).join('; ')
  );

  // =====================================================================================
  // PART 3: DEDICATED CRYO & CORROSIVE MECHANIC & SYNERGY VERIFICATIONS (60HZ LIVE)
  // =====================================================================================

  console.log('\n--- PART 3: Dedicated Cryo & Corrosive Mechanics & Synergies (60Hz Live) ---');

  // 3A. Verify NO BLAST SHATTER: RIM + FLK (0% crit) must still pop only on 5 stacks, NOT on 1st blast!
  {
    const w = makeWeapon(4, 'ace', 55);
    const blastPlan = compileCastPlan(w, buildSlots(['brittle_primer', 'flak_canister', 'on_shatter_trigger', 'arc_spark'], 'ace', 55));
    // Force 0% crit on Flak so only 5-stack Rime can trigger Shatter (1 stack/hit -> takes 5 hits, never 1 blast)
    blastPlan.blocks[0].critChance = 0;
    const blastSim = simulate60Hz(blastPlan, 'boss', 0.8, seed + 3100);
    // In 0.8s, Flak fires ~2 shots -> at most 2 Rime stacks -> MUST have 0 Shatter triggers!
    const noEarlyBlastShatter = blastSim.childBulletsSpawned === 0 && blastSim.childDamage === 0;
    recordGate(
      'Cryo No-Blast-Shatter Rule (RIM+FLK 0% Crit <5 stacks = 0 Shatter procs)',
      noEarlyBlastShatter,
      `0.8s childSpawns=${blastSim.childBulletsSpawned}, childDmg=${blastSim.childDamage}`
    );
  }

  // 3B. Verify Corroded Universal +15% Vulnerability amplifies non-corrosive teammate payloads live!
  {
    const w = makeWeapon(5, 'ace', 55);
    const bareRvtPlan = compileCastPlan(w, buildSlots(['rivet_bolt', 'on_hit_trigger', 'rivet_bolt'], 'ace', 55));
    const vitRvtPlan = compileCastPlan(w, buildSlots(['vitriol_coating', 'rivet_bolt', 'on_hit_trigger', 'rivet_bolt'], 'ace', 55));
    const bareSim = simulate60Hz(bareRvtPlan, 'boss', 6.5, seed + 3200);
    const vitSim = simulate60Hz(vitRvtPlan, 'boss', 6.5, seed + 3200);
    // Child rivet_bolt (D1) does NOT have vitriol_coating, yet MUST deal more damage thanks to +15% Corroded vuln!
    const childLift = vitSim.childDamage / Math.max(1, bareSim.childDamage);
    recordGate(
      'Corroded Universal Vulnerability (+3%/stack up to +15% lifts non-corrosive D1 payload)',
      childLift >= 1.1 && childLift <= 1.24,
      `D1 RVT dmg ${bareSim.childDamage} -> ${vitSim.childDamage} (${((childLift - 1) * 100).toFixed(1)}% lift)`
    );
  }

  // 3C. Verify Armored Boss performance: Corrosive builds outperform non-shred baseline on Armored Boss!
  {
    const w = makeWeapon(5, 'ace', 55);
    const stdBossPlan = compileCastPlan(w, buildSlots(['tri_fan', 'heavy_brass', 'rivet_bolt'], 'ace', 55));
    const vitBossPlan = compileCastPlan(w, buildSlots(['tri_fan', 'heavy_brass', 'vitriol_ampoule'], 'ace', 55));
    const alkBossPlan = compileCastPlan(w, buildSlots(['tri_fan', 'alkahest_catalyst', 'vitriol_ampoule'], 'ace', 55));
    const stdArm = simulate60Hz(stdBossPlan, 'armored_boss', 6.5, seed + 3300, 1800, 16000);
    const vitArm = simulate60Hz(vitBossPlan, 'armored_boss', 6.5, seed + 3300, 1800, 16000);
    const alkArm = simulate60Hz(alkBossPlan, 'armored_boss', 6.5, seed + 3300, 1800, 16000);
    const armOk = vitArm.liveDps >= stdArm.liveDps * 0.95 && alkArm.liveDps >= stdArm.liveDps * 0.95;
    recordGate(
      'Corrosive Armored Boss Parity & Melt (Lv 55 Boss w/ 16k Armor Shell)',
      armOk,
      `STD 3x+HVY+RVT=${stdArm.liveDps} (breaks=${stdArm.armorBreaks}) vs VTR=${vitArm.liveDps} (breaks=${vitArm.armorBreaks}) vs ALK+VTR=${alkArm.liveDps} (breaks=${alkArm.armorBreaks})`
    );
  }

  // 3D. Verify Blight-Wasp priming synergy: Vitriol Ampoule primer beats Rivet Bolt carrier on Wasp payoff!
  {
    const w = makeWeapon(6, 'ace', 55);
    const unprimedWsp = compileCastPlan(w, buildSlots(['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'tri_fan', 'blight_wasp'], 'ace', 55));
    const primedWsp = compileCastPlan(w, buildSlots(['tri_fan', 'heavy_brass', 'vitriol_ampoule', 'on_hit_trigger', 'tri_fan', 'blight_wasp'], 'ace', 55));
    const unBoss = simulate60Hz(unprimedWsp, 'boss', 6.5, seed + 3400);
    const prBoss = simulate60Hz(primedWsp, 'boss', 6.5, seed + 3400);
    const unSwarm = simulate60Hz(unprimedWsp, 'swarm', 6.5, seed + 3401, 1500);
    const prSwarm = simulate60Hz(primedWsp, 'swarm', 6.5, seed + 3401, 1500);
    const bossLift = prBoss.liveDps / Math.max(1, unBoss.liveDps);
    const swarmLift = prSwarm.liveDps / Math.max(1, unSwarm.liveDps);
    const waspSynergyOk =
      bossLift >= 1.04 && bossLift <= 1.65 && swarmLift >= 1.1 && swarmLift <= 2.15;
    recordGate(
      'Corrosive Primer -> Blight-Wasp Payoff Synergy (HVY+VTR->WSP vs HVY+RVT->WSP)',
      waspSynergyOk,
      `Boss ${unBoss.liveDps}->${prBoss.liveDps} (${bossLift.toFixed(2)}x) · Swarm ${unSwarm.liveDps}->${prSwarm.liveDps} (${swarmLift.toFixed(2)}x)`
    );
  }

  // =====================================================================================
  // PART 4: 8-SLOT ENDGAME STRESS & CROSS-TIER THEORYCRAFT + 60HZ PARITY
  // =====================================================================================

  console.log('\n--- PART 4: 8-Slot Endgame Cryo/Corrosive vs Standard Benchmarks (Lv 55 Ace) ---');
  const endgameSpecs: Array<{ label: string; isStd: boolean; mods: string[] }> = [
    // Standard 8-slot S-tier references (true 8-slot parity against 8-slot Cryo/Corrosive chains)
    { label: 'STD-1: Crit Snare (CRT+CHK+3x+RVT->CRT->HVY+2x+VTX)', isStd: true, mods: ['deadeye_lens', 'sniper_choke', 'tri_fan', 'rivet_bolt', 'on_crit_trigger', 'heavy_brass', 'twin_barrel', 'magneto_snare'] },
    { label: 'STD-2: Wingtip Siren (3x+WTP+RVT+HVY->HIT->HVY+3x+SRN)', isStd: true, mods: ['tri_fan', 'wingtip_pods', 'rivet_bolt', 'heavy_brass', 'on_hit_trigger', 'heavy_brass', 'tri_fan', 'dive_siren'] },
    { label: 'STD-3: Thermal Fire (3x+OVP+HVY+FLR->HIT->OVP+3x+NAP)', isStd: true, mods: ['tri_fan', 'thermal_overpressure', 'heavy_brass', 'incendiary_flare', 'on_hit_trigger', 'thermal_overpressure', 'tri_fan', 'napalm_canister'] },
    // Cryo 7-8 slot builds
    { label: 'CRYO-1: Shatter Clapper (3x+RIM+CRT+ICE->SHT->3x+PNC)', isStd: false, mods: ['tri_fan', 'brittle_primer', 'deadeye_lens', 'hoarfrost_needle', 'on_shatter_trigger', 'tri_fan', 'glacial_pincer'] },
    { label: 'CRYO-2: Permafrost Pylon (2x+RIM+SPR->PLS->CHK+3x+ICE)', isStd: false, mods: ['twin_barrel', 'brittle_primer', 'cryo_spire', 'fuse_timer_trigger', 'sniper_choke', 'tri_fan', 'hoarfrost_needle'] },
    { label: 'CRYO-3: Glacial Crit (3x+CRT+CHK+ICE->CRT->RIM+3x+PNC)', isStd: false, mods: ['tri_fan', 'deadeye_lens', 'sniper_choke', 'hoarfrost_needle', 'on_crit_trigger', 'brittle_primer', 'tri_fan', 'glacial_pincer'] },
    { label: 'CRYO-4: Shatter Siren (3x+RIM+CRT+ICE->SHT->HVY+3x+SRN)', isStd: false, mods: ['tri_fan', 'brittle_primer', 'deadeye_lens', 'hoarfrost_needle', 'on_shatter_trigger', 'heavy_brass', 'tri_fan', 'dive_siren'] },
    // Corrosive 7-8 slot builds
    { label: 'CORR-1: Wasp Hive (3x+VIT+VTR->HIT->ALK+3x+WSP)', isStd: false, mods: ['tri_fan', 'vitriol_coating', 'vitriol_ampoule', 'on_hit_trigger', 'alkahest_catalyst', 'tri_fan', 'blight_wasp'] },
    { label: 'CORR-2: Acid Bellows (3x+ALK+CST->HIT->VIT+3x+WSP)', isStd: false, mods: ['tri_fan', 'alkahest_catalyst', 'caustic_bellows', 'on_hit_trigger', 'vitriol_coating', 'tri_fan', 'blight_wasp'] },
    { label: 'CORR-3: Boil Mortar (3x+VIT+ALK+VTR->HIT->HVY+3x+MGM)', isStd: false, mods: ['tri_fan', 'vitriol_coating', 'alkahest_catalyst', 'vitriol_ampoule', 'on_hit_trigger', 'heavy_brass', 'tri_fan', 'magma_mortar'] },
    { label: 'CORR-4: Wasp Carrier Mortar (3x+HVY+WSP->HIT->HVY+3x+MGM)', isStd: false, mods: ['tri_fan', 'heavy_brass', 'blight_wasp', 'on_hit_trigger', 'heavy_brass', 'tri_fan', 'magma_mortar'] },
    { label: 'CORR-5: Wasp Hive Carrier (3x+VIT+RPD+WSP->HIT->ALK+3x+WSP)', isStd: false, mods: ['tri_fan', 'vitriol_coating', 'rapid_breech', 'blight_wasp', 'on_hit_trigger', 'alkahest_catalyst', 'tri_fan', 'blight_wasp'] },
    // Hybrid Cryo + Corrosive (Crit-enabled Shatter -> Alkahest Blight-Wasp Swarm)
    { label: 'HYB-1: Frost-Acid (3x+CRT+RIM+ICE->SHT->ALK+3x+WSP)', isStd: false, mods: ['tri_fan', 'deadeye_lens', 'brittle_primer', 'hoarfrost_needle', 'on_shatter_trigger', 'alkahest_catalyst', 'tri_fan', 'blight_wasp'] },
  ];

  console.log(
    '  | Endgame Build                                         | Stat ST | Live ST | Drift | Stat SW | Live SW | SWDrft | PeakB |'
  );
  console.log(
    '  | ----------------------------------------------------- | ------- | ------- | ----- | ------- | ------- | ------ | ----- |'
  );

  const egRows = endgameSpecs.map((spec, idx) => {
    const w = makeWeapon(spec.mods.length, 'ace', 55);
    const plan = compileCastPlan(w, buildSlots(spec.mods, 'ace', 55));
    const stat = evaluateCastPlan(plan, w);
    const boss = simulate60Hz(plan, 'boss', 6.5, seed + 4000 + idx * 11);
    const swarm = simulate60Hz(plan, 'swarm', 6.5, seed + 4001 + idx * 11, 2200);
    const bDrift = driftPct(boss.liveDps, stat.singleTargetDps);
    const sDrift = driftPct(swarm.liveDps, stat.swarmDps);
    const peakB = Math.max(boss.peakActiveBullets, swarm.peakActiveBullets);
    console.log(
      `  | ${spec.label.slice(0, 53).padEnd(53)} | ${String(stat.singleTargetDps).padStart(7)} | ${String(boss.liveDps).padStart(7)} | ${`${bDrift >= 0 ? '+' : ''}${bDrift}%`.padStart(5)} | ${String(stat.swarmDps).padStart(7)} | ${String(swarm.liveDps).padStart(7)} | ${`${sDrift >= 0 ? '+' : ''}${sDrift}%`.padStart(6)} | ${String(peakB).padStart(5)} |`
    );
    return { ...spec, stat, boss, swarm, bDrift, sDrift, peakB };
  });

  const stdEgRows = egRows.filter((r) => r.isStd);
  const stdEgMedST = median(stdEgRows.map((r) => r.boss.liveDps));
  const stdEgMedSW = median(stdEgRows.map((r) => r.swarm.liveDps));
  const stdEgMaxST = Math.max(...stdEgRows.map((r) => r.boss.liveDps));
  const stdEgMaxSW = Math.max(...stdEgRows.map((r) => r.swarm.liveDps));
  const elemEgRows = egRows.filter((r) => !r.isStd);
  const maxElemST = Math.max(...elemEgRows.map((r) => r.boss.liveDps));
  const maxElemSW = Math.max(...elemEgRows.map((r) => r.swarm.liveDps));
  const minElemPower = Math.min(
    ...elemEgRows.map((r) => Math.max(r.boss.liveDps / stdEgMedST, r.swarm.liveDps / stdEgMedSW))
  );
  // Phase 1 §5.1: Pure-Cryo Shatter chains are CC + Swarm-freeze builds (0.35x+ raw DPS floor vs pure-DPS S-tier); Corrosive stays >= 0.55x
  const corrEgRows = elemEgRows.filter((r) => r.label.startsWith('CORR-'));
  const minCorrPower = Math.min(
    ...corrEgRows.map((r) => Math.max(r.boss.liveDps / stdEgMedST, r.swarm.liveDps / stdEgMedSW))
  );
  const egBandOk =
    elemEgRows.every((r) => !r.boss.sawNaN && !r.swarm.sawNaN && r.peakB < PLAYER_BULLET_CAP - 10) &&
    maxElemST <= stdEgMaxST * 1.35 &&
    maxElemSW <= stdEgMaxSW * 1.35 &&
    minElemPower >= 0.32 &&
    minCorrPower >= 0.55;
  recordGate(
    '8-Slot Endgame Cryo (CC) & Corrosive Ceiling (<=1.35x Std Peak) & Floor vs Standard S-Tier',
    egBandOk,
    `StdPeak=${stdEgMaxST} ST/${stdEgMaxSW} SW · ElemPeak=${maxElemST} (${(maxElemST / stdEgMaxST).toFixed(2)}x) / ${maxElemSW} (${(maxElemSW / stdEgMaxSW).toFixed(2)}x) · MinAll=${minElemPower.toFixed(2)}x · MinCorr=${minCorrPower.toFixed(2)}x`
  );

  // =====================================================================================
  // PART 5: CROSS-ACT THEORYCRAFT SCALING CURVE (iLvl 5 -> 25 -> 55 -> 90)
  // =====================================================================================

  console.log('\n--- PART 5: Cross-Act Theorycraft Scaling Curve (iLvl 5 -> 25 -> 55 -> 90) ---');
  const scalingLevels = [5, 25, 55, 90] as const;
  let scalingOk = true;
  const scalingNotes: string[] = [];
  for (const lvl of scalingLevels) {
    const w = makeWeapon(5, 'ace', lvl);
    const stdP = evaluateCastPlan(
      compileCastPlan(w, buildSlots(['tri_fan', 'heavy_brass', 'rivet_bolt', 'on_hit_trigger', 'flak_canister'], 'ace', lvl)),
      w
    );
    const cryoP = evaluateCastPlan(
      compileCastPlan(w, buildSlots(['tri_fan', 'deadeye_lens', 'hoarfrost_needle', 'on_shatter_trigger', 'glacial_pincer'], 'ace', lvl)),
      w
    );
    const corrP = evaluateCastPlan(
      compileCastPlan(w, buildSlots(['tri_fan', 'vitriol_coating', 'vitriol_ampoule', 'on_hit_trigger', 'blight_wasp'], 'ace', lvl)),
      w
    );
    // Phase 1 §5.1: Cryo on_shatter_trigger is a Swarm Freeze-CC chain (verify stable Swarm ratio across Lv 5 -> 90)
    const cryoRatio = cryoP.swarmDps / Math.max(1, stdP.swarmDps);
    const corrRatio = corrP.singleTargetDps / Math.max(1, stdP.singleTargetDps);
    if (cryoRatio < 0.35 || cryoRatio > 1.65 || corrRatio < 0.7 || corrRatio > 1.55) {
      scalingOk = false;
    }
    scalingNotes.push(`Lv${lvl}: CryoSW=${cryoRatio.toFixed(2)}x, CorrST=${corrRatio.toFixed(2)}x`);
    console.log(
      `  iLvl ${String(lvl).padStart(2)} -> STD=${String(stdP.singleTargetDps).padStart(6)} ST / ${String(stdP.swarmDps).padStart(6)} SW | CRYO=${String(cryoP.swarmDps).padStart(6)} SW (${cryoRatio.toFixed(2)}x) | CORR=${String(corrP.singleTargetDps).padStart(6)} ST (${corrRatio.toFixed(2)}x)`
    );
  }
  recordGate(
    'Cross-Act iLvl 5->90 Theorycraft Ratio Stability (Cryo SW 0.35–1.65x, Corr ST 0.70–1.55x)',
    scalingOk,
    scalingNotes.join(' | ')
  );

  // =====================================================================================
  // GATE SUMMARY
  // =====================================================================================

  console.log('\n--- Extensive Cryo & Corrosive Balance Gate Summary ---');
  let failures = 0;
  for (const g of gates) {
    if (!g.passed) failures += 1;
    console.log(`  [${g.passed ? 'PASS' : 'FAIL'}] ${g.name}`);
    console.log(`         ${g.detail}`);
  }
  const elapsedSec = ((Date.now() - startMs) / 1000).toFixed(2);
  console.log(
    `\nSummary: ${gates.length - failures}/${gates.length} gates passed in ${elapsedSec}s.`
  );
  process.exit(failures === 0 ? 0 : 1);
}

main();
