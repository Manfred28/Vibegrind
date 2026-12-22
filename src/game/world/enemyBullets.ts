/**
 * Enemy bullet pool: radii, spawning and clearing.
 */
import type { EnemyBulletStyle } from '../sprites';
import { hasActiveBountyMutator } from './arenaBounds';
import { ENEMY_BULLET_CAP } from './constants';
import { spawnParticle } from './effects';
import type { EnemyKind } from './enemyTypes';
import type { EngineWorldState } from './worldTypes';

/**
 * Enemy bullet collision radii aligned honestly to the painted solid bodies in sprites.ts
 * (excluding only the soft feathered outer glow halo).
 */
export const ENEMY_BULLET_RADII: Record<EnemyBulletStyle, number> = {
  crimson_orb: 7.6,
  amber_yarn: 8.5,
  magenta_needle: 6.4,
  boss_diamond: 7.8,
  venom_orb: 7.4,
  silk_bolus: 8.4,
  crystal_fang: 6.5,
  magma_glob: 9.0,
  slag_shard: 6.5,
  pyro_ring_orb: 7.6,
  hell_ember: 7.6,
  bone_lance: 6.6,
  crimson_bolt: 7.0,
  void_shard: 6.8,
  void_orb: 8.8,
  void_lance: 7.0,
  void_star: 6.4,
  giant_yarn_ball: 168,
  gold_coin: 7.4,
  bullion_bar: 8.0,
  solar_disc: 8.2,
  solar_sickle: 7.4,
  prism_lance: 6.6,
  solar_orb: 7.6,
};

/** Global enemy projectile velocity tuning (+15% crisper bullet tempo across all foes). */
export const ENEMY_BULLET_SPEED_MULT = 1.15;

export interface EnemyBullet {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseVx: number;
  baseVy: number;
  angle: number;
  radius: number;
  lifetime: number;
  style: EnemyBulletStyle;
  damage: number;
  accuracy: number;
  isHeavy: boolean;
  isBoss: boolean;
  splitStyle?: EnemyBulletStyle;
  splitCount?: number;
  splitSpeed?: number;
  /** Optional lateral sinusoidal wave motion (used by Act 3 Pyro-Caracal wavy flame streams). */
  waveAmp: number;
  waveFreq: number;
  wavePhase: number;
  waveAge: number;
  /** True for colossal sweeping projectiles that roll through Barnaby without vanishing on contact. */
  piercesPlayer: boolean;
  /** Guards piercing projectiles so a single giant sphere hits Barnaby at most once. */
  hasHitPlayer: boolean;
  /** Cosmetic near-miss: set once this bullet has grazed Barnaby's painted wings (skim spark fired). */
  skimmed: boolean;
  /** Enemy archetype that fired this projectile (for per-enemy telemetry attribution). */
  ownerKind?: EnemyKind;
  /** Optional single arena-wall ricochet count (Bastion Shorthair & Solarius Sun-Discs). */
  bouncesRemaining: number;
  /** Optional mid-lane brake & sharp curve kinematics (Oracle Birman Solar Sickles). */
  sickleBrakeAt: number;
  sickleAccelSpeed: number;
  sickleCurveRad: number;
  sickleAge: number;
  sickleCurved: boolean;
  /** Single-roll chaff immunity window so failed chaff clears cannot re-roll immediately. */
  chaffImmuneTimer: number;
}

export function formatEnemyBulletSource(b: EnemyBullet): string {
  if (b.ownerKind) {
    if (b.style === 'giant_yarn_ball') {
      return `${b.ownerKind}.giant_yarn_ball`;
    }
    return `${b.ownerKind}.shot`;
  }
  return b.isBoss ? `boss_${b.style}` : `bullet_${b.style}`;
}

export function spawnEnemyBullet(
  world: EngineWorldState,
  x: number,
  y: number,
  angle: number,
  speed: number,
  radius: number,
  style: EnemyBulletStyle,
  attack: { damage: number; accuracy: number; isHeavy: boolean; isBoss: boolean },
  lifetime = 6.5,
  splitSpec?: { style: EnemyBulletStyle; count: number; speed: number },
  waveSpec?: { amp: number; freq: number; phase?: number },
  piercesPlayer = false,
  ownerKind?: EnemyKind,
  celestialSpec?: {
    bouncesRemaining?: number;
    sickleBrakeAt?: number;
    sickleAccelSpeed?: number;
    sickleCurveRad?: number;
  }
): void {
  const overcharged = hasActiveBountyMutator(world, 'overcharged_munitions');
  const effectiveSpeed = speed * ENEMY_BULLET_SPEED_MULT * (overcharged ? 1.16 : 1.0);
  const effectiveDamage = overcharged
    ? Math.max(1, Math.round(attack.damage * 1.14))
    : attack.damage;
  const ricochetExtra =
    attack.isHeavy &&
    !celestialSpec?.bouncesRemaining &&
    hasActiveBountyMutator(world, 'ricochet_walls')
      ? 1
      : 0;
  const bvx = Math.cos(angle) * effectiveSpeed;
  const bvy = Math.sin(angle) * effectiveSpeed;
  const resolvedOwner = ownerKind ?? world.activeEnemyUpdateKind ?? undefined;
  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = world.enemyBullets[i];
    if (!b.active) {
      b.active = true;
      b.x = x;
      b.y = y;
      b.angle = angle;
      b.vx = bvx;
      b.vy = bvy;
      b.baseVx = bvx;
      b.baseVy = bvy;
      b.radius = radius;
      b.style = style;
      b.damage = effectiveDamage;
      b.accuracy = attack.accuracy;
      b.isHeavy = attack.isHeavy;
      b.isBoss = attack.isBoss;
      b.lifetime = lifetime;
      b.splitStyle = splitSpec?.style;
      b.splitCount = splitSpec?.count ?? 0;
      b.splitSpeed = splitSpec?.speed ?? 0;
      b.waveAmp = waveSpec?.amp ?? 0;
      b.waveFreq = waveSpec?.freq ?? 0;
      b.wavePhase = waveSpec?.phase ?? 0;
      b.waveAge = 0;
      b.piercesPlayer = piercesPlayer;
      b.hasHitPlayer = false;
      b.skimmed = false;
      b.ownerKind = resolvedOwner;
      b.bouncesRemaining = (celestialSpec?.bouncesRemaining ?? 0) + ricochetExtra;
      b.sickleBrakeAt = celestialSpec?.sickleBrakeAt ?? 0;
      b.sickleAccelSpeed = celestialSpec?.sickleAccelSpeed ?? 0;
      b.sickleCurveRad = celestialSpec?.sickleCurveRad ?? 0;
      b.sickleAge = 0;
      b.sickleCurved = false;
      b.chaffImmuneTimer = 0;
      world.activeEnemyBulletCount += 1;
      world.metrics.enemyShotsFired += 1;
      return;
    }
  }
}

export function clearEnemyBulletsNear(
  world: EngineWorldState,
  cx: number,
  cy: number,
  radius: number
): void {
  const r2 = radius * radius;
  const isFullWipe = radius >= 300;
  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = world.enemyBullets[i];
    if (!b.active) continue;
    // Small on-hit invuln/relic clears should not vanish a colossal rolling boss sphere mid-flight
    if (!isFullWipe && b.piercesPlayer && b.radius >= 60) continue;
    const dx = b.x - cx;
    const dy = b.y - cy;
    if (dx * dx + dy * dy <= r2) {
      b.active = false;
      world.activeEnemyBulletCount = Math.max(0, world.activeEnemyBulletCount - 1);
      spawnParticle(world, b.x, b.y, 0, 0, 3, 0.22, '#FDA4AF', 0.9);
    }
  }
}
