import type {
  EnemyKind,
  EnemyUnit,
  EngineWorldState,
  SpawnEdge,
} from '../engineState';
import type { RarityRollSource } from '../progression';
import type { SpriteAtlas } from '../sprites';
import type { Rarity, WeaponSpecialtyId } from '../types';

export const TREASURE_CAT_SPEED = 56;
export const BOSS_ESCORT_RESPAWN_SEC = 14.0;

export interface EnemySpawnContext {
  world: EngineWorldState;
  edge: SpawnEdge;
  forcedPos?: { x: number; y: number };
  /** Squadron bearing from Barnaby; standard spawns cluster their hover anchor around it. */
  anchorBearing?: number;
}

export interface EnemySpawnInit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  treasureDir?: 1 | -1;
  treasureBaseY?: number;
}

export interface EnemyBehaviorContext {
  world: EngineWorldState;
  spawnEnemy: (
    kind: EnemyKind,
    isElite?: boolean,
    edge?: SpawnEdge,
    forcedPos?: { x: number; y: number },
    isMiniboss?: boolean,
    minibossName?: string,
    isTier2?: boolean,
    bossEvolutionTier?: 1 | 2 | 3 | 4 | 5
  ) => void;
  spawnPhysicalLoot: (
    x: number,
    y: number,
    kind: 'weapon' | 'module' | 'cube' | 'relic',
    itemLevel: number,
    source: RarityRollSource,
    minRarity?: Rarity,
    luckBoost?: number
  ) => void;
  onBaronDefeated?: (x: number, y: number, level: number) => void;
  onBossSpecialChatter?: (
    bossKind:
      | 'boss_zeppelin'
      | 'boss_arachne'
      | 'boss_ignis'
      | 'boss_purrdition'
      | 'boss_nyx_void'
      | 'boss_maw_leviathan'
      | 'boss_solarius_light'
      | 'boss_vault_king',
    attackId: string,
    castIndex: number
  ) => void;
  onMawBossChaseDrop?: (payload: {
    depth: number;
    specialtyConsumed?: WeaponSpecialtyId;
    chassisDropped: boolean;
    orbsDropped: number;
  }) => void;
  onSolariusBlueprintConsumed?: (specialty: WeaponSpecialtyId) => void;
}

export interface EnemyArchetypeHandler {
  kind: EnemyKind;
  isBoss: boolean;
  usesFixedDropChance: boolean;
  dealsBodyCollisionDamage: boolean;
  /** Multiplier in (0, 1] throttling onHit/onCrit/onKill Noita trigger cascades against dense swarm packs. */
  triggerProcCoeff?: number;
  /** True for fragile Depth 21+ swarm formation units (void_mite, void_locust). */
  isSwarmUnit?: boolean;
  getRadius: (isElite: boolean, isMiniboss?: boolean) => number;
  getScoreValue: (isElite: boolean, isMiniboss?: boolean) => number;
  getBaseDropChance: (isElite: boolean, isMiniboss?: boolean) => number;
  getInitialFireCooldown: () => number;
  initSpawn: (ctx: EnemySpawnContext) => EnemySpawnInit;
  update: (
    e: EnemyUnit,
    ctx: EnemyBehaviorContext,
    dt: number,
    angleToPlayer: number,
    canFire: boolean
  ) => 'keep' | 'remove';
  onDeath?: (e: EnemyUnit, ctx: EnemyBehaviorContext) => boolean;
  drawUnderlay?: (
    ctx: CanvasRenderingContext2D,
    e: EnemyUnit,
    totalTime: number,
    projectileOutlines: boolean
  ) => void;
  drawSprite: (
    ctx: CanvasRenderingContext2D,
    e: EnemyUnit,
    sprite: SpriteAtlas['units'][EnemyKind],
    flash: boolean,
    totalTime: number
  ) => void;
  drawProceduralFallback: (
    ctx: CanvasRenderingContext2D,
    e: EnemyUnit,
    flash: boolean
  ) => void;
}
