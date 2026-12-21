import {
  createModuleItem,
  createWeaponItem,
  getSlotLayout,
  WEAPON_BLUEPRINTS,
} from '../src/game/catalog';
import { compileCastPlan } from '../src/game/chainCompiler';
import {
  createInitialWorldState,
  EnemyUnit,
  EngineWorldState,
  PLAYER_BULLET_CAP,
  rebuildEnemySpatialGrid,
  WORLD_H,
  WORLD_W,
} from '../src/game/engineState';
import { emitCastNode, updateFireZonesAndStatus, updatePlayerBullets } from '../src/game/ordnanceCombat';
import type { ModuleItem, TriggerBinding, TriggerEvent, WeaponItem } from '../src/game/types';
import { buildForkedSlots } from './lib/forkedPresets';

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

// ==================== HARNESS HELPERS ====================

interface TriggerSimResult {
  childBulletsSpawned: number;
  childDamageDealt: number;
  childByArchetype: Record<string, number>;
  primaryBouncesObserved: number;
  primaryReversed: boolean;
  enemiesKilled: number;
  peakActiveBullets: number;
  sawNaN: boolean;
  childHomingObserved: number;
}

function makeDummyEnemy(id: number, x: number, y: number, hp: number): EnemyUnit {
  return {
    id,
    kind: 'calico_bomber',
    x,
    y,
    vx: 0,
    vy: 0,
    radius: 26,
    hp,
    maxHp: hp,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    level: 10,
    scoreValue: 100,
    fireCooldown: 99,
    stateTimer: 0,
    phase: 1,
    angle: Math.PI / 2,
    spiralAngle: 0,
    orbitDir: 1,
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

function runTriggerScenario(opts: {
  moduleIds: string[];
  originX?: number;
  originY?: number;
  aimAngle?: number;
  enemies?: EnemyUnit[];
  durationSec?: number;
  seed?: number;
  forceCritChance?: number;
}): TriggerSimResult {
  const restore = installSeededRandom(opts.seed ?? 1337);
  try {
    const weapon = createWeaponItem('sopwith_rivet', 'ace', {
      forcedSlots: Math.max(6, opts.moduleIds.length + 1),
      forcedLockedSlots: {},
      itemLevel: 12,
    });
    const modules: ModuleItem[] = opts.moduleIds.map((id) => createModuleItem(id, 'ace', false, 12));
    const openSlots: Record<number, ModuleItem | null> = {};
    for (let idx = 0; idx < weapon.totalSlots; idx += 1) {
      openSlots[idx] = idx < modules.length ? modules[idx] : null;
    }
    const plan = compileCastPlan(weapon, openSlots);

    if (opts.forceCritChance !== undefined && plan.blocks[0]) {
      plan.blocks[0].critChance = opts.forceCritChance;
    }

    const world: EngineWorldState = createInitialWorldState();
    world.castPlan = plan;
    world.player.x = opts.originX ?? WORLD_W * 0.5;
    world.player.y = opts.originY ?? WORLD_H * 0.6;
    world.enemies = opts.enemies ? opts.enemies.map((e) => ({ ...e })) : [];

    const rootBlock = plan.blocks[0];
    if (!rootBlock) {
      throw new Error(`No compiled CastNode produced for modules [${opts.moduleIds.join(', ')}]`);
    }

    emitCastNode(
      world,
      rootBlock,
      world.player.x,
      world.player.y,
      opts.aimAngle ?? -Math.PI / 2,
      1,
      -1
    );

    const seenBulletRef = new WeakSet<object>();
    const prevActive = new Uint8Array(PLAYER_BULLET_CAP);
    const prevBounces = new Int16Array(PLAYER_BULLET_CAP);
    for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
      const b = world.playerBullets[i];
      prevActive[i] = b.active ? 1 : 0;
      prevBounces[i] = b.bounces;
      if (b.active) seenBulletRef.add(b);
    }

    let childBulletsSpawned = 0;
    const childByArchetype: Record<string, number> = {};
    let primaryBouncesObserved = 0;
    let primaryReversed = false;
    let enemiesKilled = 0;
    let peakActiveBullets = world.activePlayerBulletCount;
    let sawNaN = false;
    let childHomingObserved = 0;

    const dt = 1 / 60;
    const frames = Math.round((opts.durationSec ?? 3.2) / dt);

    for (let f = 0; f < frames; f += 1) {
      world.spawnsThisFrame = 0;
      rebuildEnemySpatialGrid(world);

      updatePlayerBullets(world, dt, (dead) => {
        enemiesKilled += 1;
        dead.hp = 0;
      });
      updateFireZonesAndStatus(world, dt, (dead) => {
        enemiesKilled += 1;
        dead.hp = 0;
      });
      world.enemies = world.enemies.filter((e) => e.hp > 0);

      if (world.activePlayerBulletCount > peakActiveBullets) {
        peakActiveBullets = world.activePlayerBulletCount;
      }

      for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
        const b = world.playerBullets[i];
        const isNowActive = b.active ? 1 : 0;
        if (isNowActive) {
          if (Number.isNaN(b.x) || Number.isNaN(b.y) || Number.isNaN(b.vx) || Number.isNaN(b.vy)) {
            sawNaN = true;
          }
          if (b.depth === 0) {
            if (b.hasReversed) primaryReversed = true;
            if (prevActive[i] && b.bounces < prevBounces[i]) {
              primaryBouncesObserved += prevBounces[i] - b.bounces;
            }
          }
          if (!prevActive[i] && b.depth >= 1) {
            childBulletsSpawned += 1;
            childByArchetype[b.projectileType] = (childByArchetype[b.projectileType] ?? 0) + 1;
            if (b.homing > 0) childHomingObserved = Math.max(childHomingObserved, b.homing);
          }
        }
        prevActive[i] = isNowActive;
        prevBounces[i] = b.bounces;
      }
    }

    return {
      childBulletsSpawned,
      childDamageDealt:
        world.stageDamageByDepth[1] +
        world.stageDamageByDepth[2] +
        world.stageDamageByDepth[3],
      childByArchetype,
      primaryBouncesObserved,
      primaryReversed,
      enemiesKilled,
      peakActiveBullets,
      sawNaN,
      childHomingObserved,
    };
  } finally {
    restore();
  }
}

// ==================== FORKED FRAME SPLITS ====================

const FORKED_ARCHETYPES = Object.values(WEAPON_BLUEPRINTS)
  .filter((bp) => bp.topology?.kind === 'forked')
  .map((bp) => bp.archetypeId);

function makeAuditWeapon(archetypeId: string, itemLevel: number): WeaponItem {
  return createWeaponItem(archetypeId, 'ace', {
    forcedSlots: 9,
    forcedLockedSlots: {},
    itemLevel,
  });
}

interface SplitEventCase {
  event: TriggerEvent;
  stem: string[];
  enemies: EnemyUnit[];
  forceCritChance?: number;
  aimAngle?: number;
  originX?: number;
  originY?: number;
}

/**
 * Counts how often each trigger binding's payload is read. The engine reads `payload` a fixed number of
 * times per launch on every path (bullets, beams, zones), so equal reads mean equal launches, without
 * counting child bullets, which lanes can merge or fold.
 */
function trackPayloadReads(triggers: TriggerBinding[]): number[] {
  const reads = triggers.map(() => 0);
  triggers.forEach((trig, i) => {
    const payload = trig.payload;
    Object.defineProperty(trig, 'payload', {
      configurable: true,
      enumerable: true,
      get: () => {
        reads[i] += 1;
        return payload;
      },
    });
  });
  return reads;
}

function runSplitCase(
  weapon: WeaponItem,
  slots: Record<number, ModuleItem | null>,
  c: SplitEventCase,
  durationSec = 6
): { payloadReads: number[]; sawNaN: boolean; peakActiveBullets: number } {
  const restore = installSeededRandom(1337);
  try {
    const plan = compileCastPlan(weapon, slots);
    const root = plan.blocks[0];
    if (!root) throw new Error(`No CastNode for ${c.stem.join(',')}`);
    if (c.forceCritChance !== undefined) root.critChance = c.forceCritChance;
    const world = createInitialWorldState();
    world.castPlan = plan;
    world.player.x = c.originX ?? WORLD_W * 0.5;
    world.player.y = c.originY ?? WORLD_H * 0.6;
    world.enemies = c.enemies.map((e) => ({ ...e }));
    const payloadReads = trackPayloadReads(root.triggers);
    const onDeath = (dead: EnemyUnit) => {
      dead.hp = 0;
    };
    rebuildEnemySpatialGrid(world);
    emitCastNode(
      world,
      root,
      world.player.x,
      world.player.y,
      c.aimAngle ?? -Math.PI / 2,
      1,
      -1,
      onDeath
    );
    let sawNaN = false;
    let peakActiveBullets = world.activePlayerBulletCount;
    const dt = 1 / 60;
    for (let f = 0; f < Math.round(durationSec / dt); f += 1) {
      world.spawnsThisFrame = 0;
      rebuildEnemySpatialGrid(world);
      updatePlayerBullets(world, dt, onDeath);
      updateFireZonesAndStatus(world, dt, onDeath);
      world.enemies = world.enemies.filter((e) => e.hp > 0);
      peakActiveBullets = Math.max(peakActiveBullets, world.activePlayerBulletCount);
      sawNaN ||= world.playerBullets.some(
        (b) => b.active && ![b.x, b.y, b.vx, b.vy, b.damage].every(Number.isFinite)
      );
    }
    return { payloadReads, sawNaN, peakActiveBullets };
  } finally {
    restore();
  }
}

/** Sustained auto-fire into a dense pack; returns the highest live bullet count seen. */
function runSustainedFire(
  weapon: WeaponItem,
  slots: Record<number, ModuleItem | null>,
  durationSec = 6
): { peakActiveBullets: number; sawNaN: boolean } {
  const restore = installSeededRandom(1337);
  try {
    const plan = compileCastPlan(weapon, slots);
    const world = createInitialWorldState();
    world.castPlan = plan;
    world.player.x = WORLD_W * 0.5;
    world.player.y = WORLD_H * 0.6;
    // Fragile targets respawn on death, so On-Kill keeps cascading alongside every other event.
    const spawnPack = (id: number) =>
      makeDummyEnemy(id, WORLD_W * 0.5 + ((id % 5) - 2) * 90, WORLD_H * 0.6 - 150 - (id % 2) * 70, 400);
    world.enemies = Array.from({ length: 10 }, (_, i) => spawnPack(i + 1));
    const onDeath = (dead: EnemyUnit) => {
      dead.hp = 0;
    };
    const dt = 1 / 60;
    let fireTimer = 0;
    let cursor = 0;
    let peakActiveBullets = 0;
    let sawNaN = false;
    for (let f = 0; f < Math.round(durationSec / dt); f += 1) {
      world.spawnsThisFrame = 0;
      rebuildEnemySpatialGrid(world);
      fireTimer -= dt;
      if (fireTimer <= 0 && plan.blocks.length > 0) {
        const block = plan.blocks[cursor % plan.blocks.length];
        cursor += 1;
        fireTimer = block.castInterval;
        emitCastNode(world, block, world.player.x, world.player.y, -Math.PI / 2, 1, -1, onDeath);
      }
      updatePlayerBullets(world, dt, onDeath);
      updateFireZonesAndStatus(world, dt, onDeath);
      world.enemies = world.enemies.map((e) => (e.hp > 0 ? e : spawnPack(e.id)));
      peakActiveBullets = Math.max(peakActiveBullets, world.activePlayerBulletCount);
      sawNaN ||= world.playerBullets.some((b) => b.active && !(Number.isFinite(b.x) && Number.isFinite(b.y)));
    }
    return { peakActiveBullets, sawNaN };
  } finally {
    restore();
  }
}

// ==================== ASSERTION SUITE ====================

interface AuditCheck {
  name: string;
  pass: boolean;
  detail: string;
}

function main(): void {
  const checks: AuditCheck[] = [];

  const record = (name: string, pass: boolean, detail: string) => {
    checks.push({ name, pass, detail });
  };

  // 1. CRITICAL REGRESSION: Gyro-Glaive (0 bounces) + On-Bounce MUST NOT fire on mid-air apex or fuse expire
  {
    const r = runTriggerScenario({
      moduleIds: ['gyro_glaive', 'on_bounce_trigger', 'arc_spark'],
      originX: WORLD_W * 0.5,
      originY: WORLD_H * 0.65,
      aimAngle: -Math.PI / 2,
      durationSec: 3.5,
    });
    record(
      'Gyro-Glaive (0 bounces) + On-Bounce -> no apex/expire misfire',
      r.primaryReversed && r.childBulletsSpawned === 0 && !r.sawNaN,
      `reversed=${r.primaryReversed}, childSpawns=${r.childBulletsSpawned}, NaN=${r.sawNaN}`
    );
  }

  // 2. CRITICAL REGRESSION: Gyro-Glaive (0 bounces) hitting arena wall apex MUST NOT fire On-Bounce
  {
    const r = runTriggerScenario({
      moduleIds: ['gyro_glaive', 'on_bounce_trigger', 'arc_spark'],
      originX: WORLD_W * 0.5,
      originY: 60,
      aimAngle: -Math.PI / 2,
      durationSec: 3.0,
    });
    record(
      'Gyro-Glaive (0 bounces) wall-apex reversal + On-Bounce -> 0 misfires',
      r.primaryReversed && r.childBulletsSpawned === 0 && !r.sawNaN,
      `reversed=${r.primaryReversed}, childSpawns=${r.childBulletsSpawned}, NaN=${r.sawNaN}`
    );
  }

  // 3. POSITIVE CHECK: Gyro-Glaive WITH Ricochet Rim (bounces >= 1) + On-Bounce DOES fire on wall ricochet
  {
    const r = runTriggerScenario({
      moduleIds: ['ricochet_rim', 'gyro_glaive', 'on_bounce_trigger', 'arc_spark'],
      originX: WORLD_W - 65,
      originY: WORLD_H * 0.5,
      aimAngle: -0.22,
      durationSec: 2.5,
    });
    record(
      'Gyro-Glaive + Ricochet Rim + On-Bounce -> fires on genuine wall bounce',
      r.primaryBouncesObserved >= 1 && r.childBulletsSpawned >= 1 && !r.sawNaN,
      `bounces=${r.primaryBouncesObserved}, childSpawns=${r.childBulletsSpawned}`
    );
  }

  // 4. POSITIVE CHECK: Gyro-Glaive + On-Expire fires at fuse end when staying in-bounds
  {
    const r = runTriggerScenario({
      moduleIds: ['gyro_glaive', 'on_expire_trigger', 'arc_spark'],
      originX: WORLD_W * 0.45,
      originY: WORLD_H * 0.5,
      aimAngle: 0,
      durationSec: 3.6,
    });
    record(
      'Gyro-Glaive + On-Expire -> fires on fuse expiry',
      r.primaryReversed && r.childBulletsSpawned >= 1 && !r.sawNaN,
      `reversed=${r.primaryReversed}, childSpawns=${r.childBulletsSpawned}`
    );
  }

  // 5a. NEGATIVE CHECK across all 0-bounce projectile archetypes: On-Bounce must NEVER misfire
  const nonBounceArchetypes: string[] = [
    'rivet_bolt',
    'flak_canister',
    'clockwork_mine',
    'magneto_snare',
    'magma_mortar',
    'gyro_glaive',
  ];
  for (const arch of nonBounceArchetypes) {
    const r = runTriggerScenario({
      moduleIds: [arch, 'on_bounce_trigger', 'arc_spark'],
      originX: WORLD_W * 0.5,
      originY: WORLD_H * 0.6,
      aimAngle: -Math.PI / 2,
      durationSec: 3.5,
    });
    record(
      `${arch} (0 bounces) + On-Bounce -> 0 unintended triggers`,
      r.childBulletsSpawned === 0 && r.childDamageDealt === 0 && !r.sawNaN,
      `childSpawns=${r.childBulletsSpawned}, peakBullets=${r.peakActiveBullets}`
    );
  }

  // 5b. POSITIVE CHECK: Sawtooth Disc natively has baseBounces=2 -> DOES fire On-Bounce on wall ricochet
  {
    const r = runTriggerScenario({
      moduleIds: ['sawtooth_disc', 'on_bounce_trigger', 'arc_spark'],
      originX: WORLD_W * 0.5,
      originY: WORLD_H * 0.25,
      aimAngle: -Math.PI / 2,
      durationSec: 2.5,
    });
    record(
      'sawtooth_disc (native baseBounces=2) + On-Bounce -> fires on genuine wall bounce',
      r.primaryBouncesObserved >= 1 && r.childBulletsSpawned >= 1 && !r.sawNaN,
      `bounces=${r.primaryBouncesObserved}, childSpawns=${r.childBulletsSpawned}`
    );
  }

  // 6. On-Hit fires on enemy contact & does NOT fire in empty space
  {
    const empty = runTriggerScenario({
      moduleIds: ['rivet_bolt', 'on_hit_trigger', 'arc_spark'],
      durationSec: 2.0,
    });
    const hit = runTriggerScenario({
      moduleIds: ['rivet_bolt', 'on_hit_trigger', 'arc_spark'],
      enemies: [makeDummyEnemy(1, WORLD_W * 0.5, WORLD_H * 0.6 - 140, 5000)],
      durationSec: 2.0,
    });
    const hitTriggered = hit.childBulletsSpawned >= 1 || hit.childDamageDealt > 0;
    record(
      'On-Hit fires only on actual enemy hit (0 in empty space, triggered on target)',
      empty.childBulletsSpawned === 0 && empty.childDamageDealt === 0 && hitTriggered && !hit.sawNaN,
      `emptySpawns=${empty.childBulletsSpawned}, onTargetSpawns=${hit.childBulletsSpawned}, childDmg=${hit.childDamageDealt}`
    );
  }

  // 7. On-Crit respects critChance (0% -> 0 triggers, 100% -> triggered)
  {
    const noCrit = runTriggerScenario({
      moduleIds: ['rivet_bolt', 'on_crit_trigger', 'arc_spark'],
      enemies: [makeDummyEnemy(1, WORLD_W * 0.5, WORLD_H * 0.6 - 120, 5000)],
      forceCritChance: 0,
      durationSec: 1.5,
    });
    const fullCrit = runTriggerScenario({
      moduleIds: ['rivet_bolt', 'on_crit_trigger', 'arc_spark'],
      enemies: [makeDummyEnemy(1, WORLD_W * 0.5, WORLD_H * 0.6 - 120, 5000)],
      forceCritChance: 1,
      durationSec: 1.5,
    });
    const critTriggered = fullCrit.childBulletsSpawned >= 1 || fullCrit.childDamageDealt > 0;
    record(
      'On-Crit fires strictly on critical hits',
      noCrit.childBulletsSpawned === 0 && noCrit.childDamageDealt === 0 && critTriggered,
      `0%critDmg=${noCrit.childDamageDealt}, 100%critSpawns=${fullCrit.childBulletsSpawned}, 100%critDmg=${fullCrit.childDamageDealt}`
    );
  }

  // 8. On-Kill fires ONLY when target dies (never on non-lethal hit)
  {
    const survive = runTriggerScenario({
      moduleIds: ['rivet_bolt', 'on_kill_trigger', 'arc_spark'],
      enemies: [makeDummyEnemy(1, WORLD_W * 0.5, WORLD_H * 0.6 - 120, 99999)],
      durationSec: 1.5,
    });
    const lethal = runTriggerScenario({
      moduleIds: ['rivet_bolt', 'on_kill_trigger', 'arc_spark'],
      enemies: [makeDummyEnemy(1, WORLD_W * 0.5, WORLD_H * 0.6 - 120, 1)],
      durationSec: 1.5,
    });
    record(
      'On-Kill fires strictly on lethal blow',
      survive.childBulletsSpawned === 0 && lethal.enemiesKilled === 1 && lethal.childBulletsSpawned >= 1,
      `surviveSpawns=${survive.childBulletsSpawned}, lethalKills=${lethal.enemiesKilled}, lethalSpawns=${lethal.childBulletsSpawned}`
    );
  }

  // 9. Fuse-Timer fires during flight on long-lived projectile
  {
    const timer = runTriggerScenario({
      moduleIds: ['gyro_glaive', 'fuse_timer_trigger', 'arc_spark'],
      originX: WORLD_W * 0.5,
      originY: WORLD_H * 0.72,
      aimAngle: -Math.PI / 2,
      durationSec: 2.5,
    });
    record(
      'Fuse-Timer triggers cleanly during projectile flight without runaway',
      timer.childBulletsSpawned >= 1 && timer.peakActiveBullets < 60 && !timer.sawNaN,
      `childSpawns=${timer.childBulletsSpawned}, peakBullets=${timer.peakActiveBullets}`
    );
  }

  // 10. Homing dampening check on triggered child projectiles (depth >= 1)
  {
    const weapon = createWeaponItem('sopwith_rivet', 'ace', {
      forcedSlots: 6,
      forcedLockedSlots: {},
      itemLevel: 12,
    });
    const modules = [
      createModuleItem('whisker_seeker', 'ace', false, 12),
      createModuleItem('rivet_bolt', 'ace', false, 12),
      createModuleItem('on_hit_trigger', 'ace', false, 12),
      createModuleItem('whisker_seeker', 'ace', false, 12),
      createModuleItem('arc_spark', 'ace', false, 12),
    ];
    const openSlots: Record<number, ModuleItem | null> = {};
    modules.forEach((m, idx) => {
      openSlots[idx] = m;
    });
    const plan = compileCastPlan(weapon, openSlots);
    const rootHoming = plan.blocks[0]?.homing ?? 0;
    const childHoming = plan.blocks[0]?.triggers[0]?.payload.homing ?? 0;
    record(
      'Triggered child projectiles dampen homing turn rate vs primary shots',
      rootHoming > 0 && childHoming > 0 && childHoming < rootHoming * 0.7,
      `rootHoming=${rootHoming.toFixed(2)}, childHoming=${childHoming.toFixed(2)}`
    );
  }

  // 11. On-Shatter fires strictly when a Frozen enemy Shatters (Phase 1 §5.1), NOT on unfrozen Chilled hits
  {
    const noShatter = runTriggerScenario({
      moduleIds: ['hoarfrost_needle', 'on_shatter_trigger', 'arc_spark'],
      enemies: [
        {
          ...makeDummyEnemy(1, WORLD_W * 0.5, WORLD_H * 0.6 - 120, 5000),
          rimeStacks: 2,
          rimeTimer: 4,
        },
      ],
      forceCritChance: 1,
      durationSec: 0.45,
    });
    const critShatter = runTriggerScenario({
      moduleIds: ['hoarfrost_needle', 'on_shatter_trigger', 'arc_spark'],
      enemies: [
        {
          ...makeDummyEnemy(1, WORLD_W * 0.5, WORLD_H * 0.6 - 120, 5000),
          rimeStacks: 0,
          rimeTimer: 0,
          frozenTimer: 1.2,
        },
      ],
      forceCritChance: 1,
      durationSec: 1.2,
    });
    const shatterTriggered =
      critShatter.childBulletsSpawned >= 1 || critShatter.childDamageDealt > 0;
    record(
      'On-Shatter fires on Frozen Shatter (Crit vs Frozen) and stays silent on unfrozen Chilled hit',
      noShatter.childBulletsSpawned === 0 && shatterTriggered && !critShatter.sawNaN,
      `noShatterSpawns=${noShatter.childBulletsSpawned}, shatterSpawns=${critShatter.childBulletsSpawned}, shatterDmg=${critShatter.childDamageDealt}`
    );
  }

  // 12. Forked Frame splits: every event must launch every lane exactly as often as a linear chain
  //     launches its single payload (no dropped lanes, no per-lane double counting).
  const sturdy = makeDummyEnemy(1, WORLD_W * 0.5, WORLD_H * 0.6 - 120, 500000);
  const fragile = makeDummyEnemy(1, WORLD_W * 0.5, WORLD_H * 0.6 - 120, 1);
  const frozen = { ...sturdy, rimeStacks: 0, rimeTimer: 0, frozenTimer: 1.2 };
  const wall = { enemies: [], originX: WORLD_W * 0.5, originY: WORLD_H * 0.25 };
  const splitCases: SplitEventCase[] = [
    { event: 'onHit', stem: ['rivet_bolt', 'on_hit_trigger'], enemies: [sturdy] },
    { event: 'onCrit', stem: ['rivet_bolt', 'on_crit_trigger'], enemies: [sturdy], forceCritChance: 1 },
    { event: 'onKill', stem: ['rivet_bolt', 'on_kill_trigger'], enemies: [fragile] },
    { event: 'onExpire', stem: ['gyro_glaive', 'on_expire_trigger'], enemies: [], aimAngle: 0 },
    { event: 'onBounce', stem: ['sawtooth_disc', 'on_bounce_trigger'], ...wall },
    { event: 'onTimer', stem: ['gyro_glaive', 'fuse_timer_trigger'], enemies: [] },
    {
      event: 'onShatter',
      stem: ['hoarfrost_needle', 'on_shatter_trigger'],
      enemies: [frozen],
      forceCritChance: 1,
    },
    // Carriers with their own trigger loops: instant beams and lingering zones
    { event: 'onHit', stem: ['carbon_arc_searchlight', 'on_hit_trigger'], enemies: [sturdy] },
    { event: 'onExpire', stem: ['napalm_canister', 'on_expire_trigger'], enemies: [sturdy] },
    { event: 'onTimer', stem: ['napalm_canister', 'fuse_timer_trigger'], enemies: [sturdy] },
  ];
  const linearWeapon = makeAuditWeapon('sopwith_rivet', 12);
  for (const archetypeId of FORKED_ARCHETYPES) {
    const weapon = makeAuditWeapon(archetypeId, 12);
    const laneCount = getSlotLayout(weapon).lanes.length;
    for (const c of splitCases) {
      const lanes = Array.from({ length: laneCount }, () => ['rivet_bolt']);
      const forked = runSplitCase(weapon, buildForkedSlots(weapon, c.stem, lanes), c);
      const linear = runSplitCase(
        linearWeapon,
        Object.fromEntries(
          [...c.stem, 'rivet_bolt'].map((id, i) => [i, createModuleItem(id, 'ace', false, 12)])
        ),
        c
      );
      const expected = linear.payloadReads[0] ?? 0;
      record(
        `Forked ${laneCount}-lane ${c.stem.join(' -> ')} (${c.event}) launches every lane, once per event`,
        expected >= 1 &&
          forked.payloadReads.length === laneCount &&
          forked.payloadReads.every((n) => n === expected) &&
          !forked.sawNaN,
        `laneReads=[${forked.payloadReads.join(', ')}], linearReads=${expected}, NaN=${forked.sawNaN}`
      );
    }
  }

  // 13. Worst-case bullet pressure: widest legal multicasts on stem and lanes, every split trigger
  const POOL_BUDGET = PLAYER_BULLET_CAP * 0.5;
  const splitTriggers = [
    'on_hit_trigger',
    'on_crit_trigger',
    'on_kill_trigger',
    'on_expire_trigger',
    'on_bounce_trigger',
    'fuse_timer_trigger',
    'on_shatter_trigger',
  ];
  for (const archetypeId of FORKED_ARCHETYPES) {
    const weapon = makeAuditWeapon(archetypeId, 90);
    const layout = getSlotLayout(weapon);
    const lanes = layout.lanes.map((slots) =>
      slots.length >= 2 ? ['brass_nova', 'sawtooth_disc'] : ['sawtooth_disc']
    );
    let worst = { peakActiveBullets: 0, label: '' };
    let sawNaN = false;
    for (const carrier of ['sawtooth_disc', 'gyro_glaive', 'soul_shard_lance']) {
      for (const trig of splitTriggers) {
        const r = runSustainedFire(
          weapon,
          buildForkedSlots(weapon, ['brass_nova', carrier, trig], lanes)
        );
        sawNaN ||= r.sawNaN;
        if (r.peakActiveBullets > worst.peakActiveBullets) {
          worst = { peakActiveBullets: r.peakActiveBullets, label: `${carrier} -> ${trig}` };
        }
      }
    }
    record(
      `Forked ${layout.lanes.length}-lane worst-case bullet load stays under half of PLAYER_BULLET_CAP`,
      worst.peakActiveBullets > 0 && worst.peakActiveBullets <= POOL_BUDGET && !sawNaN,
      `peakActive=${worst.peakActiveBullets}/${PLAYER_BULLET_CAP} (${worst.label}), NaN=${sawNaN}`
    );
  }

  console.log('\n============================================================================');
  console.log('WINGHOUND AUTOMATED TRIGGER & PROJECTILE INTERACTION AUDIT');
  console.log('============================================================================');
  let failures = 0;
  for (const c of checks) {
    const tag = c.pass ? '[PASS]' : '[FAIL]';
    if (!c.pass) failures += 1;
    console.log(`  ${tag} ${c.name} (${c.detail})`);
  }
  console.log(`\nSummary: ${checks.length - failures}/${checks.length} trigger checks passed.`);
  process.exit(failures === 0 ? 0 : 1);
}

main();
