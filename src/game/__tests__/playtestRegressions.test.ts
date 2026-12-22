import { describe, expect, it } from 'vitest';
import { createModuleItem, createWeaponItem } from '../catalog';
import { evaluateCastPlan } from '../balanceAnalyzer';
import { compileCastPlan } from '../chainCompiler';
import { calicoBomberHandler } from '../enemies/act1SkyArmada';
import type { EnemyBehaviorContext } from '../enemies/types';
import {
  createInitialWorldState,
  rebuildEnemySpatialGrid,
  WORLD_H,
  WORLD_W,
  type EnemyUnit,
  type EngineWorldState,
} from '../engineState';
import { emitCastNode, updatePlayerBullets } from '../ordnanceCombat';
import { computeStageAnomalyFlags, type PlaytestStageRecord } from '../playtestTypes';

function liveBullets(world: EngineWorldState): number {
  return world.playerBullets.filter((b) => b.active).length;
}

function plan(ids: string[]) {
  const weapon = createWeaponItem('clockwork_rotary', 'standard', { itemLevel: 50 });
  weapon.totalSlots = ids.length;
  weapon.lockedSlots = {};
  const slots = Object.fromEntries(
    ids.map((id, i) => [i, createModuleItem(id, 'standard', false, 50)])
  );
  return { weapon, cast: compileCastPlan(weapon, slots) };
}

function enemyAt(world: EngineWorldState, x: number, y: number): EnemyUnit {
  const init = calicoBomberHandler.initSpawn({ world, edge: 'top' });
  const enemy = {
    id: world.nextEnemyId++,
    kind: 'calico_bomber',
    radius: 26,
    hp: 1e6,
    maxHp: 1e6,
    armor: 0,
    maxArmor: 0,
    armorBrokenTimer: 0,
    level: 1,
    fireCooldown: 0,
    stateTimer: 0,
    phase: 1,
    orbitDir: 1,
    spiralAngle: 0,
    isElite: false,
    ...init,
    x,
    y,
    targetX: x,
    targetY: y,
  } as unknown as EnemyUnit;
  world.enemies.push(enemy);
  return enemy;
}

describe('Ball Lightning active cap', () => {
  it('keeps the live-bullet counter in step when the oldest orb is evicted', () => {
    const world = createInitialWorldState();
    const { cast } = plan(['ball_lightning']);
    world.castPlan = cast;
    for (let i = 0; i < 40; i += 1) {
      world.spawnsThisFrame = 0;
      emitCastNode(world, cast.blocks[0], 640, 360, 0, 1, -1, () => undefined);
      updatePlayerBullets(world, 1 / 60, () => undefined);
    }
    expect(liveBullets(world)).toBeGreaterThan(0);
    expect(world.activePlayerBulletCount).toBe(liveBullets(world));
  });
});

describe('Enemy collision grid past the base arena', () => {
  it.each([
    [-60, 300],
    [WORLD_W + 60, 300],
    [640, -45],
    [640, WORLD_H + 45],
  ])('files an enemy hovering at (%i, %i) in an edge cell', (x, y) => {
    const world = createInitialWorldState();
    const enemy = enemyAt(world, x, y);
    rebuildEnemySpatialGrid(world);
    expect(world.enemyGrid.some((cell) => cell.includes(enemy))).toBe(true);
  });
});

describe('Calico Yarn-Snare pack limit', () => {
  it('never keeps more than two rings live, however many bombers fire', () => {
    const world = createInitialWorldState();
    world.player.x = WORLD_W / 2;
    world.player.y = 460;
    const ctx = {
      world,
      spawnEnemy: () => undefined,
      spawnPhysicalLoot: () => undefined,
    } as unknown as EnemyBehaviorContext;
    for (let i = 0; i < 5; i += 1) {
      calicoBomberHandler.update(enemyAt(world, 300 + i * 150, 180), ctx, 1 / 60, Math.PI / 2, true);
    }
    expect(world.haloMines).toHaveLength(2);
  });
});

describe('DPS_MODEL_DRIFT', () => {
  const rec = {
    actNumber: 6,
    areaLevel: 60,
    outcome: 'clear',
    combatSec: 50,
    waveReached: 5,
    totalWaves: 5,
    waveEvents: [],
    dropsSpawnedTotal: 3,
    maxWeaponDropIlvl: 0,
    weaponIlvlViolation: false,
    avgLoadoutIlvl: 60,
    buildDps: 100_000,
    effectiveDps: 15_000,
    dpsVsModelRatio: 0.15,
    bossCombatSec: 5.5,
    bossDpsVsModelRatio: 0.15,
  } as unknown as Omit<PlaytestStageRecord, 'flags'>;
  const drifts = (over: Partial<PlaytestStageRecord>) =>
    computeStageAnomalyFlags({ ...rec, ...over }).includes('DPS_MODEL_DRIFT');

  it('ignores low DPS when a strong build cleared before damage was the limit', () => {
    expect(drifts({})).toBe(false);
  });
  it('still flags a long boss fight or a death far below the model', () => {
    expect(drifts({ bossCombatSec: 30 })).toBe(true);
    expect(drifts({ outcome: 'death' })).toBe(true);
  });
  it('still flags output far above the model', () => {
    expect(drifts({ bossDpsVsModelRatio: 2.5 })).toBe(true);
  });
});

describe('Build rating for remotely released mines', () => {
  const single = (ids: string[]) => {
    const { weapon, cast } = plan(ids);
    return evaluateCastPlan(cast, weapon, 50).singleTargetDps;
  };

  it('discounts Pulse Relay mines but not contact-triggered ones', () => {
    const mines = single(['gyro_glaive', 'fuse_timer_trigger', 'clockwork_mine']);
    const mortars = single(['gyro_glaive', 'fuse_timer_trigger', 'magma_mortar']);
    const hitMines = single(['rivet_bolt', 'on_hit_trigger', 'clockwork_mine']);
    const hitMortars = single(['rivet_bolt', 'on_hit_trigger', 'magma_mortar']);
    expect(mines / mortars).toBeLessThan((hitMines / hitMortars) * 0.8);
  });
});
