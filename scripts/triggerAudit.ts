import { createModuleItem, createWeaponItem } from '../src/game/catalog';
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
import type { ModuleItem } from '../src/game/types';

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
