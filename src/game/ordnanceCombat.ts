import { soundEngine } from './audio';
import { MAX_CHAIN_DEPTH } from './chainCompiler';
import { getScaledEnemyAttack } from './defenseCompiler';
import {
  CELL_SIZE,
  ENEMY_BULLET_RADII,
  EnemyUnit,
  EngineWorldState,
  findNearestEnemy,
  GRID_COLS,
  GRID_ROWS,
  MAX_ACTIVE_MINES,
  MAX_FIRE_ZONES,
  MAX_SPAWNS_PER_FRAME,
  MAX_VORTEX_ZONES,
  NAPALM_OVERLAP_CAP,
  NAPALM_TICK_INTERVAL,
  PLAYER_BULLET_CAP,
  PlayerBullet,
  spawnArcBolt,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnExplosionParticles,
  spawnFireZone,
  spawnFloatingText,
  spawnParticle,
  spawnVortexZone,
  VORTEX_TICK_INTERVAL,
  WORLD_H,
  WORLD_W,
} from './engineState';
import {
  ENEMY_ARMOR_BROKEN_DURATION,
  ENEMY_ARMOR_BROKEN_VULN,
  ENEMY_ARMOR_INTACT_DR,
  isSwarmEnemyKind,
  SWARM_TRIGGER_ICD_SEC,
  SWARM_TRIGGER_PROC_COEFF,
} from './progression';
import { isActBossKind } from './radioChatter';
import type { CastNode, ProjectileArchetype, TriggerBinding } from './types';

function shouldFireTriggerOnEnemy(world: EngineWorldState, enemy: EnemyUnit): boolean {
  if (!isSwarmEnemyKind(enemy.kind)) return true;
  if (world.swarmTriggerIcd > 0) return false;
  if (Math.random() >= SWARM_TRIGGER_PROC_COEFF) return false;
  world.swarmTriggerIcd = SWARM_TRIGGER_ICD_SEC;
  return true;
}

function acquirePlayerBullet(world: EngineWorldState): PlayerBullet | null {
  for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
    if (!world.playerBullets[i].active) {
      world.activePlayerBulletCount += 1;
      return world.playerBullets[i];
    }
  }
  return null;
}

function releasePlayerBullet(world: EngineWorldState, b: PlayerBullet): void {
  if (b.active) {
    b.active = false;
    world.activePlayerBulletCount = Math.max(0, world.activePlayerBulletCount - 1);
    if (b.projectileType === 'mine') {
      world.activeMineCount = Math.max(0, world.activeMineCount - 1);
    }
  }
}

function dealEnemyDamage(
  world: EngineWorldState,
  enemy: EnemyUnit,
  dmg: number,
  archetype?: ProjectileArchetype,
  depth = 0,
  category: 'direct' | 'secondary' | 'dotZone' = 'direct',
  countHit = false,
  armorBonusMult = 1
): void {
  if (dmg <= 0 || enemy.hp <= 0) return;

  // Boss Phase-Transition Invulnerability (Arch-Baroness Nyx Sanctuary setpieces)
  if ((enemy.invulnTimer ?? 0) > 0) {
    if (Math.random() < 0.14) {
      const a = Math.random() * Math.PI * 2;
      spawnParticle(
        world,
        enemy.x + Math.cos(a) * (enemy.radius + 14),
        enemy.y + Math.sin(a) * (enemy.radius + 14),
        Math.cos(a) * 120,
        Math.sin(a) * 120,
        2.4,
        0.18,
        '#FDE68A',
        0.9,
        'spark'
      );
    }
    return;
  }

  // Post-Setpiece Stagger Punish multiplier (+35% damage taken on Nyx after Sanctuary breaks)
  const staggerMult =
    (enemy.staggerTimer ?? 0) > 0 ? Math.max(1, enemy.staggerDamageMult ?? 1.35) : 1;
  const scaledDmg = staggerMult > 1 ? Math.max(1, Math.round(dmg * staggerMult)) : dmg;

  // Guard Nyx phase-transition HP thresholds (67% and 34%) so burst builds trigger both setpieces cleanly
  let hpFloor = 0;
  if (enemy.kind === 'boss_nyx_void') {
    const done = enemy.phaseSetpieceDone ?? 0;
    if (done < 2 && enemy.phase < 2) {
      hpFloor = Math.max(1, Math.floor(enemy.maxHp * 0.665));
    } else if (done < 3 && enemy.phase < 3) {
      hpFloor = Math.max(1, Math.floor(enemy.maxHp * 0.335));
    }
  }

  let effective = 0;

  if (enemy.armor > 0) {
    // Intact Armor applies modest 22% DR to all hits; Piercing deals bonus damage against Armor rather than ignoring DR outright.
    const mitigated = Math.max(1, Math.round(scaledDmg * (1 - ENEMY_ARMOR_INTACT_DR)));
    const armorDmg = Math.max(1, Math.round(mitigated * Math.max(1, armorBonusMult)));
    if (armorDmg < enemy.armor) {
      enemy.armor -= armorDmg;
      effective = armorDmg;
    } else {
      // ARMOR BREAK! Shatter shell, apply brief Exposed vulnerability (+25% dmg taken), and carry overflow into HP.
      const brokenAmt = enemy.armor;
      enemy.armor = 0;
      enemy.armorBrokenTimer = ENEMY_ARMOR_BROKEN_DURATION;
      world.stageArmorBreaks += 1;

      const overflowRatio = Math.max(0, (armorDmg - brokenAmt) / Math.max(1, armorDmg));
      const hpOverflow =
        overflowRatio > 0
          ? Math.max(1, Math.round(mitigated * overflowRatio * (1 + ENEMY_ARMOR_BROKEN_VULN)))
          : 0;
      const nextHp = Math.max(hpFloor, enemy.hp - hpOverflow);
      const hpEffective = Math.max(0, enemy.hp - nextHp);
      enemy.hp = nextHp;
      effective = brokenAmt + hpEffective;

      soundEngine.playArmorBreak();
      spawnBlastRing(world, enemy.x, enemy.y, Math.max(30, enemy.radius + 18), '#CBD5E1', true);
      spawnExplosionParticles(world, enemy.x, enemy.y, '#CBD5E1', 10);
      spawnExplosionParticles(world, enemy.x, enemy.y, '#FDE68A', 6);
      spawnFloatingText(world, enemy.x, enemy.y - enemy.radius - 14, 'ARMOR BREAK!', '#E2E8F0', 1.08);
    }
  } else {
    const finalDmg =
      enemy.armorBrokenTimer > 0
        ? Math.max(1, Math.round(scaledDmg * (1 + ENEMY_ARMOR_BROKEN_VULN)))
        : scaledDmg;
    const nextHp = Math.max(hpFloor, enemy.hp - finalDmg);
    effective = Math.max(0, enemy.hp - nextHp);
    enemy.hp = nextHp;
  }

  world.stageDamageDealt += effective;
  if (isActBossKind(enemy.kind) || enemy.isMiniboss) {
    world.stageBossDamageDealt += effective;
  }
  if (archetype) {
    world.stageDamageByProjectile[archetype] =
      (world.stageDamageByProjectile[archetype] ?? 0) + effective;
    if (countHit) {
      world.stageHitsByProjectile[archetype] =
        (world.stageHitsByProjectile[archetype] ?? 0) + 1;
    }
  }
  const dIdx = Math.max(0, Math.min(3, Math.floor(depth)));
  world.stageDamageByDepth[dIdx] += effective;
  world.stageDamageByCategory[category] += effective;
}

/**
 * Emits a compiled CastNode into the fixed PlayerBullet pool.
 * Implements Overcharge Compression whenever pool or per-frame spawn budget is saturated
 * so extreme Noita trigger cascades hold 60fps while preserving full ARPG damage scaling.
 */
export function emitCastNode(
  world: EngineWorldState,
  node: CastNode,
  originX: number,
  originY: number,
  baseAngle: number,
  spreadScale: number,
  ignoreEnemyId: number
): void {
  if (node.depth > MAX_CHAIN_DEPTH) return;

  const requested = Math.max(1, node.count);
  const remainingBudget = Math.max(0, MAX_SPAWNS_PER_FRAME - world.spawnsThisFrame);
  const remainingPool = Math.max(0, PLAYER_BULLET_CAP - world.activePlayerBulletCount);
  const maxEmittable = Math.min(requested, remainingBudget, remainingPool);

  const overchargeBonus = world.castPlan?.overchargeBonus ?? 0.1;

  if (maxEmittable <= 0) {
    // Fold full overflow damage into an existing active player bullet near origin!
    world.overchargeEvents += 1;
    const foldedDamage = node.damage * requested * (1 + overchargeBonus);
    for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
      const b = world.playerBullets[i];
      if (b.active) {
        b.damage += Math.round(foldedDamage);
        b.overchargeLevel = Math.min(4, b.overchargeLevel + 1);
        break;
      }
    }
    return;
  }

  const compressed = maxEmittable < requested;
  const compressionRatio = compressed
    ? (requested / maxEmittable) * (1 + overchargeBonus)
    : 1;
  if (compressed) {
    world.overchargeEvents += 1;
  }

  const totalSpreadRad = ((node.spreadDeg * spreadScale) * Math.PI) / 180;
  const fanFloorScale = Math.max(0.28, Math.min(1, node.spreadMult || 1));

  for (let i = 0; i < maxEmittable; i += 1) {
    let angle = baseAngle;
    if (node.pattern === 'ring' && maxEmittable > 1) {
      angle = baseAngle + (i / maxEmittable) * Math.PI * 2;
    } else if (maxEmittable > 1) {
      const fanSpan = Math.max(
        totalSpreadRad,
        0.16 * fanFloorScale * Math.min(maxEmittable - 1, 4)
      );
      const t = i / (maxEmittable - 1) - 0.5;
      angle = baseAngle + t * fanSpan;
    } else if (totalSpreadRad > 0) {
      angle = baseAngle + (Math.random() - 0.5) * totalSpreadRad;
    }

    // Enforce hard MAX_ACTIVE_MINES cap by scheduling oldest live mine for immediate fuse detonation
    if (node.projectileType === 'mine') {
      let liveMines = 0;
      let oldestMine: PlayerBullet | null = null;
      for (let m = 0; m < PLAYER_BULLET_CAP; m += 1) {
        const cand = world.playerBullets[m];
        if (cand.active && cand.projectileType === 'mine' && cand.age < cand.lifetime) {
          liveMines += 1;
          if (!oldestMine || cand.age > oldestMine.age) {
            oldestMine = cand;
          }
        }
      }
      if (liveMines >= MAX_ACTIVE_MINES && oldestMine) {
        oldestMine.age = oldestMine.lifetime;
      }
    }

    const slot = acquirePlayerBullet(world);
    if (!slot) break;

    world.spawnsThisFrame += 1;
    slot.active = true;
    slot.x = originX;
    slot.y = originY;
    slot.originX = originX;
    slot.originY = originY;
    slot.vfxSeed = Math.random() * 100;
    slot.angle = angle;
    slot.launchAngle = angle;
    slot.speed = node.speed;
    slot.baseSpeed = node.speed;
    slot.vx = Math.cos(angle) * node.speed;
    slot.vy = Math.sin(angle) * node.speed;
    slot.radius = compressed ? node.radius * 1.25 : node.radius;
    const dmg = Math.max(2, Math.round(node.damage * compressionRatio));
    slot.damage = dmg;
    slot.baseDamage = dmg;
    slot.pierce = node.pierce;
    slot.bounces = node.bounces;
    slot.bounceStacks = 0;
    slot.homing = node.homing;
    slot.homingMaxTurnRad = node.homingMaxTurnRad;
    slot.homingTurnUsedRad = 0;
    slot.lifetime = node.lifetime;
    slot.age = 0;
    slot.explosionRadius = node.explosionRadius;
    slot.projectileType = node.projectileType;
    slot.sourceArchetype = node.projectileType;
    slot.isShrapnel = false;
    world.stageShotsByProjectile[node.projectileType] =
      (world.stageShotsByProjectile[node.projectileType] ?? 0) + 1;
    slot.critChance = node.critChance;
    slot.critMult = node.critMult;
    slot.accelMult = node.accelMult;
    slot.proximityRadius = node.proximityRadius;
    slot.shrapnelCount = node.shrapnelCount;
    slot.shrapnelDamageMult = node.shrapnelDamageMult;
    slot.igniteDpsMult = node.igniteDpsMult;
    slot.igniteDuration = node.igniteDuration;
    slot.burningBonusMult = node.burningBonusMult;
    slot.chainJumps = node.chainJumps;
    slot.chainRange = node.chainRange;
    slot.chainFalloff = node.chainFalloff;
    slot.loneBonusMult = node.loneBonusMult;
    slot.bounceDamageRamp = node.bounceDamageRamp;
    slot.bounceSpeedRamp = node.bounceSpeedRamp;
    slot.maxBounceStacks = node.maxBounceStacks;
    slot.zoneRadius = node.zoneRadius;
    slot.zoneDuration = node.zoneDuration;
    slot.zoneDpsMult = node.zoneDpsMult;
    slot.returnApexSec = node.returnApexSec;
    slot.returnDamageBonus = node.returnDamageBonus;
    slot.hasReversed = false;
    slot.mineArmDelay = node.mineArmDelay;
    slot.mineTriggerRadius = node.mineTriggerRadius;
    slot.mineArmed = false;
    slot.vortexRadius = node.vortexRadius;
    slot.vortexDuration = node.vortexDuration;
    slot.vortexPullSpeed = node.vortexPullSpeed;
    slot.vortexDpsMult = node.vortexDpsMult;
    slot.vortexBossBonusMult = node.vortexBossBonusMult;
    slot.forkCount = node.forkCount;
    slot.forkDamageMult = node.forkDamageMult;
    slot.forkDepth = 0;
    slot.slagSplitCount = node.slagSplitCount;
    slot.slagDamageMult = node.slagDamageMult;
    slot.scorchedDuration = node.scorchedDuration;
    slot.scorchedBonusMult = node.scorchedBonusMult;
    slot.sunderDuration = node.sunderDuration;
    slot.sunderBonusMult = node.sunderBonusMult;
    slot.wispCount = node.wispCount;
    slot.wispDamageMult = node.wispDamageMult;
    slot.armorShredMult = node.armorShredMult;
    slot.bounceTriggersUsed = 0;
    slot.depth = node.depth;
    slot.overchargeLevel = compressed ? 1 : 0;
    slot.triggers = node.triggers;
    slot.timerFired = false;
    slot.pulseTimer = 0;
    slot.pulsesFired = 0;
    slot.expireFired = false;
    slot.onKillProcs = 0;
    slot.lastHitEnemyId = ignoreEnemyId;
    slot.hitEnemyIds.length = 0;
    if (ignoreEnemyId >= 0) slot.hitEnemyIds.push(ignoreEnemyId);

    if (node.projectileType === 'mine') {
      world.activeMineCount += 1;
    } else if (
      node.projectileType === 'arc' &&
      world.activePlayerBulletCount < 240 &&
      i < 3
    ) {
      // Crackling muzzle spark when firing Arc Spark lightning
      const sparkA = angle + (Math.random() - 0.5) * 0.9;
      const sparkSpd = 90 + Math.random() * 110;
      spawnParticle(
        world,
        originX,
        originY,
        Math.cos(sparkA) * sparkSpd,
        Math.sin(sparkA) * sparkSpd,
        2.1,
        0.14,
        compressed ? '#6EE7B7' : '#7DD3FC',
        0.9
      );
    }
  }

  if (world.activePlayerBulletCount > world.peakBullets) {
    world.peakBullets = world.activePlayerBulletCount;
  }
}

function fireTriggerPayload(
  world: EngineWorldState,
  trig: TriggerBinding,
  x: number,
  y: number,
  angle: number,
  ignoreEnemyId: number
): void {
  emitCastNode(world, trig.payload, x, y, angle, 1.0, ignoreEnemyId);
  soundEngine.playTriggerCascade(trig.payload.depth);
}

function fireExpireTriggers(
  world: EngineWorldState,
  b: PlayerBullet,
  angle: number,
  ignoreEnemyId: number
): void {
  if (b.expireFired || b.isShrapnel || b.triggers.length === 0) return;
  b.expireFired = true;
  for (const trig of b.triggers) {
    if (trig.event === 'onExpire') {
      fireTriggerPayload(world, trig, b.x, b.y, angle, ignoreEnemyId);
    }
  }
}

function fireZoneExpireTriggers(
  world: EngineWorldState,
  x: number,
  y: number,
  fallbackAngle: number,
  triggers: TriggerBinding[],
  ringHex: string,
  ringRadius: number
): void {
  if (triggers.length === 0) return;
  // Aim toward the nearest living enemy (ideal right after Magneto-Snare pulls a pack into the center)
  let aim = fallbackAngle;
  let bestDist2 = Infinity;
  for (let i = 0; i < world.enemies.length; i += 1) {
    const e = world.enemies[i];
    if (e.hp <= 0) continue;
    const dx = e.x - x;
    const dy = e.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDist2) {
      bestDist2 = d2;
      aim = d2 > 4 ? Math.atan2(dy, dx) : fallbackAngle;
    }
  }
  for (const trig of triggers) {
    fireTriggerPayload(world, trig, x, y, aim, -1);
  }
  spawnBlastRing(world, x, y, ringRadius, ringHex, true);
  spawnExplosionParticles(world, x, y, ringHex, 9);
}

function fireBounceTriggers(
  world: EngineWorldState,
  b: PlayerBullet,
  aimAngle: number
): void {
  if (b.isShrapnel || b.triggers.length === 0) return;
  for (const trig of b.triggers) {
    if (trig.event !== 'onBounce') continue;
    const cap = Math.max(1, trig.maxBounceTriggers ?? 2);
    if (b.bounceTriggersUsed >= cap) continue;
    b.bounceTriggersUsed += 1;
    const target = findNearestEnemy(world, b.x, b.y, -1);
    const resolvedAim = target
      ? Math.atan2(target.y - b.y, target.x - b.x)
      : aimAngle;
    fireTriggerPayload(world, trig, b.x, b.y, resolvedAim, -1);
    spawnExplosionParticles(world, b.x, b.y, '#F43F5E', 6);
  }
}

function spawnSoulWisps(
  world: EngineWorldState,
  b: PlayerBullet,
  originX: number,
  originY: number,
  ignoreEnemyId: number
): void {
  const count = Math.max(0, Math.min(3, b.wispCount));
  if (count <= 0 || b.wispDamageMult <= 0) return;
  const wispDmg = Math.max(2, Math.round(b.damage * b.wispDamageMult));

  for (let w = 0; w < count; w += 1) {
    if (world.spawnsThisFrame >= MAX_SPAWNS_PER_FRAME) break;
    const slot = acquirePlayerBullet(world);
    if (!slot) break;
    world.spawnsThisFrame += 1;

    const spreadAngle =
      b.angle + (w === 0 ? -0.65 : 0.65) + (Math.random() - 0.5) * 0.25;
    const wispSpd = 540 + Math.random() * 60;

    slot.active = true;
    slot.x = originX;
    slot.y = originY;
    slot.originX = originX;
    slot.originY = originY;
    slot.vfxSeed = Math.random() * 100;
    slot.angle = spreadAngle;
    slot.launchAngle = spreadAngle;
    slot.speed = wispSpd;
    slot.baseSpeed = wispSpd;
    slot.vx = Math.cos(spreadAngle) * wispSpd;
    slot.vy = Math.sin(spreadAngle) * wispSpd;
    slot.radius = 3.8;
    slot.damage = wispDmg;
    slot.baseDamage = wispDmg;
    slot.pierce = 0;
    slot.bounces = 0;
    slot.bounceStacks = 0;
    slot.homing = 8.5;
    slot.homingMaxTurnRad = 0;
    slot.homingTurnUsedRad = 0;
    slot.lifetime = 0.85;
    slot.age = 0;
    slot.explosionRadius = 0;
    slot.projectileType = 'soul_lance';
    slot.sourceArchetype = b.sourceArchetype || 'soul_lance';
    slot.isShrapnel = true;
    slot.critChance = 0;
    slot.critMult = 1;
    slot.accelMult = 0;
    slot.proximityRadius = 0;
    slot.shrapnelCount = 0;
    slot.shrapnelDamageMult = 0;
    slot.igniteDpsMult = 0;
    slot.igniteDuration = 0;
    slot.burningBonusMult = 0;
    slot.chainJumps = 0;
    slot.chainRange = 0;
    slot.chainFalloff = 0.75;
    slot.loneBonusMult = 0;
    slot.bounceDamageRamp = 0;
    slot.bounceSpeedRamp = 0;
    slot.maxBounceStacks = 0;
    slot.zoneRadius = 0;
    slot.zoneDuration = 0;
    slot.zoneDpsMult = 0;
    slot.returnApexSec = 0;
    slot.returnDamageBonus = 0;
    slot.hasReversed = false;
    slot.mineArmDelay = 0;
    slot.mineTriggerRadius = 0;
    slot.mineArmed = false;
    slot.vortexRadius = 0;
    slot.vortexDuration = 0;
    slot.vortexPullSpeed = 0;
    slot.vortexDpsMult = 0;
    slot.vortexBossBonusMult = 0;
    slot.forkCount = 0;
    slot.forkDamageMult = 0;
    slot.forkDepth = 1;
    slot.slagSplitCount = 0;
    slot.slagDamageMult = 0;
    slot.scorchedDuration = 0;
    slot.scorchedBonusMult = 0;
    slot.sunderDuration = 0;
    slot.sunderBonusMult = 0;
    slot.wispCount = 0;
    slot.wispDamageMult = 0;
    slot.armorShredMult = 0;
    slot.bounceTriggersUsed = 0;
    slot.depth = b.depth;
    slot.overchargeLevel = b.overchargeLevel;
    slot.triggers = [];
    slot.timerFired = true;
    slot.expireFired = true;
    slot.onKillProcs = 0;
    slot.lastHitEnemyId = ignoreEnemyId;
    slot.hitEnemyIds.length = 0;
    if (ignoreEnemyId >= 0) slot.hitEnemyIds.push(ignoreEnemyId);
  }
  spawnExplosionParticles(world, originX, originY, '#FFE4E6', 6);
}

const MAX_ON_KILL_PROCS_PER_BULLET = 3;

/**
 * Fires On-Kill triggers whenever the parent bullet secures a kill (direct, pierce,
 * splash detonation, or Arc chain jump), emitting a 2-shot burst per kill up to
 * MAX_ON_KILL_PROCS_PER_BULLET procs per parent bullet.
 */
function triggerBulletOnKill(
  world: EngineWorldState,
  b: PlayerBullet,
  victim: EnemyUnit
): void {
  if (
    b.isShrapnel ||
    b.triggers.length === 0 ||
    b.onKillProcs >= MAX_ON_KILL_PROCS_PER_BULLET
  ) {
    return;
  }
  if (!shouldFireTriggerOnEnemy(world, victim)) return;
  for (const trig of b.triggers) {
    if (trig.event !== 'onKill') continue;
    if (b.onKillProcs >= MAX_ON_KILL_PROCS_PER_BULLET) break;
    b.onKillProcs += 1;

    const primaryTarget = findNearestEnemy(world, victim.x, victim.y, victim.id);
    const primaryAim = primaryTarget
      ? Math.atan2(primaryTarget.y - victim.y, primaryTarget.x - victim.x)
      : b.angle;
    const secondaryTarget = primaryTarget
      ? findNearestEnemy(world, primaryTarget.x, primaryTarget.y, primaryTarget.id)
      : null;
    const secondaryAim =
      secondaryTarget && secondaryTarget.id !== victim.id
        ? Math.atan2(secondaryTarget.y - victim.y, secondaryTarget.x - victim.x)
        : primaryAim + 0.24;

    fireTriggerPayload(world, trig, victim.x, victim.y, primaryAim, victim.id);
    fireTriggerPayload(world, trig, victim.x, victim.y, secondaryAim, victim.id);
    spawnExplosionParticles(world, victim.x, victim.y, '#F5B041', 6);
  }
}

function spawnForkChildren(
  world: EngineWorldState,
  b: PlayerBullet,
  hitEnemy: EnemyUnit
): void {
  if (b.isShrapnel || b.forkCount <= 0 || b.forkDepth >= 1) return;
  const count = Math.min(3, b.forkCount);
  const childDmg = Math.max(2, Math.round(b.damage * Math.max(0.25, b.forkDamageMult)));
  const remainingLife = Math.max(0.35, (b.lifetime - b.age) * 0.85);
  const angleOffsets = count === 3 ? [-0.45, 0, 0.45] : count === 2 ? [-0.42, 0.42] : [0];

  for (let f = 0; f < count; f += 1) {
    if (world.spawnsThisFrame >= MAX_SPAWNS_PER_FRAME) break;
    const slot = acquirePlayerBullet(world);
    if (!slot) break;
    world.spawnsThisFrame += 1;

    const childAngle = b.angle + angleOffsets[f];
    const childSpd = Math.max(260, b.speed);

    slot.active = true;
    slot.x = b.x;
    slot.y = b.y;
    slot.originX = b.x;
    slot.originY = b.y;
    slot.vfxSeed = Math.random() * 100;
    slot.angle = childAngle;
    slot.launchAngle = childAngle;
    slot.speed = childSpd;
    slot.baseSpeed = childSpd;
    slot.vx = Math.cos(childAngle) * childSpd;
    slot.vy = Math.sin(childAngle) * childSpd;
    slot.radius = Math.max(3.5, b.radius * 0.85);
    slot.damage = childDmg;
    slot.baseDamage = childDmg;
    slot.pierce = Math.max(0, b.pierce);
    slot.bounces = Math.max(0, b.bounces);
    slot.bounceStacks = 0;
    slot.homing = b.homing;
    slot.homingMaxTurnRad = b.homingMaxTurnRad;
    slot.homingTurnUsedRad = 0;
    slot.lifetime = remainingLife;
    slot.age = 0;
    slot.explosionRadius = b.explosionRadius * 0.75;
    slot.projectileType = b.projectileType === 'mine' ? 'rivet' : b.projectileType;
    slot.sourceArchetype = b.sourceArchetype;
    slot.isShrapnel = false;
    slot.critChance = b.critChance;
    slot.critMult = b.critMult;
    slot.accelMult = 0;
    slot.proximityRadius = 0;
    slot.shrapnelCount = 0;
    slot.shrapnelDamageMult = 0;
    slot.igniteDpsMult = b.igniteDpsMult;
    slot.igniteDuration = b.igniteDuration;
    slot.burningBonusMult = b.burningBonusMult;
    slot.chainJumps = Math.max(0, b.chainJumps - 1);
    slot.chainRange = b.chainRange;
    slot.chainFalloff = b.chainFalloff;
    slot.loneBonusMult = b.loneBonusMult;
    slot.bounceDamageRamp = b.bounceDamageRamp;
    slot.bounceSpeedRamp = b.bounceSpeedRamp;
    slot.maxBounceStacks = b.maxBounceStacks;
    slot.zoneRadius = 0;
    slot.zoneDuration = 0;
    slot.zoneDpsMult = 0;
    slot.returnApexSec = 0;
    slot.returnDamageBonus = 0;
    slot.hasReversed = false;
    slot.mineArmDelay = 0;
    slot.mineTriggerRadius = 0;
    slot.mineArmed = false;
    slot.vortexRadius = 0;
    slot.vortexDuration = 0;
    slot.vortexPullSpeed = 0;
    slot.vortexDpsMult = 0;
    slot.vortexBossBonusMult = 0;
    slot.forkCount = 0;
    slot.forkDamageMult = 0;
    slot.forkDepth = b.forkDepth + 1; // Strict depth-1 recursion guard
    slot.slagSplitCount = 0;
    slot.slagDamageMult = 0;
    slot.scorchedDuration = b.scorchedDuration;
    slot.scorchedBonusMult = b.scorchedBonusMult;
    slot.sunderDuration = b.sunderDuration;
    slot.sunderBonusMult = b.sunderBonusMult;
    slot.wispCount = 0;
    slot.wispDamageMult = 0;
    slot.armorShredMult = b.armorShredMult;
    slot.bounceTriggersUsed = 0;
    slot.depth = b.depth;
    slot.overchargeLevel = b.overchargeLevel;
    slot.triggers = [];
    slot.timerFired = true;
    slot.expireFired = true;
    slot.onKillProcs = 0;
    slot.lastHitEnemyId = hitEnemy.id;
    slot.hitEnemyIds.length = 0;
    slot.hitEnemyIds.push(hitEnemy.id);
  }
}

function detonateFlakAirburst(
  world: EngineWorldState,
  b: PlayerBullet,
  directHitEnemyId: number,
  wasDirectHit: boolean,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const rad = Math.max(36, b.explosionRadius);
  const splashR2 = rad * rad;
  const splashMult = wasDirectHit ? 0.6 : 0.68;
  const splashDmg = Math.max(2, Math.round(b.damage * splashMult));

  for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
    const other = world.enemies[i];
    if (
      other.id === directHitEnemyId ||
      other.hp <= 0 ||
      b.hitEnemyIds.includes(other.id)
    ) {
      continue;
    }
    const dx = other.x - b.x;
    const dy = other.y - b.y;
    const effR = rad + other.radius * 0.45;
    if (dx * dx + dy * dy <= effR * effR || dx * dx + dy * dy <= splashR2) {
      const burnBoost =
        b.burningBonusMult > 0 && (other.igniteTimer > 0 || other.scorchedTimer > 0)
          ? 1 + b.burningBonusMult * 0.75
          : 1;
      dealEnemyDamage(
        world,
        other,
        Math.round(splashDmg * burnBoost),
        b.sourceArchetype,
        b.depth,
        'secondary',
        true
      );
      other.hitFlash = 0.07;
      if (other.hp <= 0) {
        onEnemyDeath(other);
      }
    }
  }

  spawnBlastRing(world, b.x, b.y, rad, '#F5B041', true);
  spawnExplosionParticles(world, b.x, b.y, '#FBBF24', 11);
  soundEngine.playAirburstPop();

  // Spray short-range non-triggering brass shrapnel pellets in a forward shotgun cone
  const count = Math.max(0, Math.min(6, b.shrapnelCount));
  if (count > 0 && b.shrapnelDamageMult > 0) {
    const shardDmg = Math.max(2, Math.round(b.damage * b.shrapnelDamageMult));
    const coneHalf = 0.68; // ~±39° punchy shotgun fan
    for (let s = 0; s < count; s += 1) {
      if (world.spawnsThisFrame >= MAX_SPAWNS_PER_FRAME) break;
      const slot = acquirePlayerBullet(world);
      if (!slot) break;
      world.spawnsThisFrame += 1;
      const frac = count > 1 ? s / (count - 1) - 0.5 : 0;
      const shardAngle = b.angle + frac * coneHalf * 2 + (Math.random() - 0.5) * 0.14;
      const shardSpd = 640 + Math.random() * 90;

      slot.active = true;
      slot.x = b.x;
      slot.y = b.y;
      slot.originX = b.x;
      slot.originY = b.y;
      slot.vfxSeed = Math.random() * 100;
      slot.angle = shardAngle;
      slot.launchAngle = shardAngle;
      slot.speed = shardSpd;
      slot.baseSpeed = shardSpd;
      slot.vx = Math.cos(shardAngle) * shardSpd;
      slot.vy = Math.sin(shardAngle) * shardSpd;
      slot.radius = 3.2;
      slot.damage = shardDmg;
      slot.baseDamage = shardDmg;
      slot.pierce = 0;
      slot.bounces = 0;
      slot.bounceStacks = 0;
      slot.homing = 0;
      slot.homingMaxTurnRad = 0;
      slot.homingTurnUsedRad = 0;
      slot.lifetime = 0.24;
      slot.age = 0;
      slot.explosionRadius = 0;
      slot.projectileType = 'rivet';
      slot.sourceArchetype = b.sourceArchetype || 'flak';
      slot.isShrapnel = true;
      slot.critChance = 0;
      slot.critMult = 1;
      slot.accelMult = 0;
      slot.proximityRadius = 0;
      slot.shrapnelCount = 0;
      slot.shrapnelDamageMult = 0;
      slot.igniteDpsMult = 0;
      slot.igniteDuration = 0;
      slot.burningBonusMult = 0;
      slot.chainJumps = 0;
      slot.chainRange = 0;
      slot.chainFalloff = 0.75;
      slot.loneBonusMult = 0;
      slot.bounceDamageRamp = 0;
      slot.bounceSpeedRamp = 0;
      slot.maxBounceStacks = 0;
      slot.zoneRadius = 0;
      slot.zoneDuration = 0;
      slot.zoneDpsMult = 0;
      slot.returnApexSec = 0;
      slot.returnDamageBonus = 0;
      slot.hasReversed = false;
      slot.mineArmDelay = 0;
      slot.mineTriggerRadius = 0;
      slot.mineArmed = false;
      slot.vortexRadius = 0;
      slot.vortexDuration = 0;
      slot.vortexPullSpeed = 0;
      slot.vortexDpsMult = 0;
      slot.vortexBossBonusMult = 0;
      slot.forkCount = 0;
      slot.forkDamageMult = 0;
      slot.forkDepth = 1;
      slot.slagSplitCount = 0;
      slot.slagDamageMult = 0;
      slot.scorchedDuration = 0;
      slot.scorchedBonusMult = 0;
      slot.sunderDuration = 0;
      slot.sunderBonusMult = 0;
      slot.wispCount = 0;
      slot.wispDamageMult = 0;
      slot.armorShredMult = 0;
      slot.bounceTriggersUsed = 0;
      slot.depth = b.depth;
      slot.overchargeLevel = b.overchargeLevel;
      slot.triggers = [];
      slot.timerFired = true;
      slot.expireFired = true;
      slot.onKillProcs = 0;
      slot.lastHitEnemyId = directHitEnemyId;
      slot.hitEnemyIds.length = 0;
      if (directHitEnemyId >= 0) slot.hitEnemyIds.push(directHitEnemyId);
      for (let h = 0; h < b.hitEnemyIds.length; h += 1) {
        const hid = b.hitEnemyIds[h];
        if (!slot.hitEnemyIds.includes(hid)) slot.hitEnemyIds.push(hid);
      }
    }
  }
}

function detonateNapalmCanister(
  world: EngineWorldState,
  b: PlayerBullet,
  directHitEnemyId: number,
  wasDirectHit: boolean,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const popRad = Math.max(32, b.explosionRadius);
  const popDmg = Math.max(2, Math.round(b.damage * (wasDirectHit ? 0.65 : 0.9)));

  for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
    const other = world.enemies[i];
    if (
      other.id === directHitEnemyId ||
      other.hp <= 0 ||
      b.hitEnemyIds.includes(other.id)
    ) {
      continue;
    }
    const dx = other.x - b.x;
    const dy = other.y - b.y;
    const effR = popRad + other.radius * 0.4;
    if (dx * dx + dy * dy <= effR * effR) {
      const burnBoost =
        b.burningBonusMult > 0 && (other.igniteTimer > 0 || other.scorchedTimer > 0)
          ? 1 + b.burningBonusMult * 0.75
          : 1;
      dealEnemyDamage(
        world,
        other,
        Math.round(popDmg * burnBoost),
        b.sourceArchetype,
        b.depth,
        'secondary',
        true
      );
      other.hitFlash = 0.06;
      if (other.hp <= 0) {
        onEnemyDeath(other);
      }
    }
  }

  // Thermal Overpressure amplifies Napalm Fire Zone DPS directly (making fire zones scale with OVP!)
  const zoneThermalMult = b.burningBonusMult > 0 ? 1 + b.burningBonusMult * 0.75 : 1;
  const zoneDps = Math.max(4, b.damage * b.zoneDpsMult * zoneThermalMult);
  // Hand off On-Expire, On-Hit, On-Crit, and Pulse Relay triggers to the lingering Fire Zone
  const deferredExpire =
    !b.isShrapnel && !b.expireFired
      ? b.triggers.filter((t) => t.event === 'onExpire')
      : [];
  if (deferredExpire.length > 0) {
    b.expireFired = true;
  }
  const zoneHitTriggers = !b.isShrapnel ? b.triggers.filter((t) => t.event === 'onHit') : [];
  const zoneCritTriggers = !b.isShrapnel ? b.triggers.filter((t) => t.event === 'onCrit') : [];
  const zonePulseTriggers = !b.isShrapnel ? b.triggers.filter((t) => t.event === 'onTimer') : [];
  const evicted = spawnFireZone(
    world,
    b.x,
    b.y,
    b.zoneRadius,
    zoneDps,
    b.zoneDuration,
    b.overchargeLevel > 0,
    deferredExpire,
    b.angle,
    {
      hitTriggers: zoneHitTriggers,
      critTriggers: zoneCritTriggers,
      pulseTriggers: zonePulseTriggers,
      critChance: b.critChance,
      initialPulsesFired: b.pulsesFired,
    }
  );
  if (evicted) {
    fireZoneExpireTriggers(
      world,
      evicted.x,
      evicted.y,
      evicted.expireAimAngle,
      evicted.expireTriggers,
      '#FB923C',
      46
    );
  }
  spawnBlastRing(world, b.x, b.y, b.zoneRadius * 0.92, '#EA580C', true);
  spawnExplosionParticles(world, b.x, b.y, '#FB923C', 10);
  soundEngine.playNapalmIgnite();
}

function detonateSkyMine(
  world: EngineWorldState,
  b: PlayerBullet,
  directHitEnemyId: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const rad = Math.max(54, b.explosionRadius);
  const blastDmg = Math.max(4, Math.round(b.damage));

  for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
    const other = world.enemies[i];
    if (other.id === directHitEnemyId || other.hp <= 0) continue;
    const dx = other.x - b.x;
    const dy = other.y - b.y;
    const effR = rad + other.radius * 0.48;
    if (dx * dx + dy * dy <= effR * effR) {
      dealEnemyDamage(world, other, blastDmg, b.sourceArchetype, b.depth, 'secondary', true);
      other.hitFlash = 0.08;
      if (other.hp <= 0) {
        onEnemyDeath(other);
      }
    }
  }

  spawnBlastRing(world, b.x, b.y, rad, '#F59E0B', true);
  spawnExplosionParticles(world, b.x, b.y, '#FBBF24', 13);
  soundEngine.playAirburstPop();
}

function deployMagnetoVortex(
  world: EngineWorldState,
  b: PlayerBullet,
  directHitEnemyId: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const popRad = Math.max(28, b.vortexRadius * 0.52);
  const popDmg = Math.max(2, Math.round(b.damage * 0.55));

  for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
    const other = world.enemies[i];
    if (
      other.id === directHitEnemyId ||
      other.hp <= 0 ||
      b.hitEnemyIds.includes(other.id)
    ) {
      continue;
    }
    const dx = other.x - b.x;
    const dy = other.y - b.y;
    const effR = popRad + other.radius * 0.4;
    if (dx * dx + dy * dy <= effR * effR) {
      dealEnemyDamage(world, other, popDmg, b.sourceArchetype, b.depth, 'secondary', true);
      other.hitFlash = 0.06;
      if (other.hp <= 0) {
        onEnemyDeath(other);
      }
    }
  }

  const vortexDps = Math.max(4, b.damage * Math.max(0.5, b.vortexDpsMult));
  // Transfer On-Expire, On-Hit, On-Crit, and Pulse Relay triggers to the Gravity Well
  const deferredExpire =
    !b.isShrapnel && !b.expireFired
      ? b.triggers.filter((t) => t.event === 'onExpire')
      : [];
  if (deferredExpire.length > 0) {
    b.expireFired = true;
  }
  const zoneHitTriggers = !b.isShrapnel ? b.triggers.filter((t) => t.event === 'onHit') : [];
  const zoneCritTriggers = !b.isShrapnel ? b.triggers.filter((t) => t.event === 'onCrit') : [];
  const zonePulseTriggers = !b.isShrapnel ? b.triggers.filter((t) => t.event === 'onTimer') : [];
  const evicted = spawnVortexZone(
    world,
    b.x,
    b.y,
    b.vortexRadius,
    vortexDps,
    b.vortexPullSpeed,
    b.vortexBossBonusMult,
    b.vortexDuration,
    b.overchargeLevel > 0,
    deferredExpire,
    b.angle,
    {
      hitTriggers: zoneHitTriggers,
      critTriggers: zoneCritTriggers,
      pulseTriggers: zonePulseTriggers,
      critChance: b.critChance,
      initialPulsesFired: b.pulsesFired,
    }
  );
  if (evicted) {
    fireZoneExpireTriggers(
      world,
      evicted.x,
      evicted.y,
      evicted.expireAimAngle,
      evicted.expireTriggers,
      '#38BDF8',
      50
    );
  }
  spawnBlastRing(world, b.x, b.y, b.vortexRadius * 0.88, '#38BDF8', true);
  spawnExplosionParticles(world, b.x, b.y, '#7DD3FC', 10);
  soundEngine.playTriggerCascade(Math.min(3, b.depth + 1));
}

function detonateMagmaMortar(
  world: EngineWorldState,
  b: PlayerBullet,
  directHitEnemyId: number,
  wasDirectHit: boolean,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const rad = Math.max(48, b.explosionRadius);
  const splashDmg = Math.max(3, Math.round(b.damage * (wasDirectHit ? 0.62 : 0.78)));

  for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
    const other = world.enemies[i];
    if (other.hp <= 0) continue;
    const dx = other.x - b.x;
    const dy = other.y - b.y;
    const effR = rad + other.radius * 0.45;
    if (other.id === directHitEnemyId || dx * dx + dy * dy <= effR * effR) {
      if (b.scorchedDuration > 0 && b.scorchedBonusMult > 0) {
        other.scorchedTimer = Math.max(other.scorchedTimer, b.scorchedDuration);
        other.scorchedBonus = Math.max(other.scorchedBonus, b.scorchedBonusMult);
      }
      if (other.id !== directHitEnemyId && !b.hitEnemyIds.includes(other.id)) {
        const burnBoost =
          b.burningBonusMult > 0 && (other.igniteTimer > 0 || other.scorchedTimer > 0)
            ? 1 + b.burningBonusMult * 0.75
            : 1;
        dealEnemyDamage(
          world,
          other,
          Math.round(splashDmg * burnBoost),
          b.sourceArchetype,
          b.depth,
          'secondary',
          true
        );
        other.hitFlash = 0.08;
        if (other.hp <= 0) {
          onEnemyDeath(other);
        }
      }
    }
  }

  spawnBlastRing(world, b.x, b.y, rad, '#F97316', true);
  spawnExplosionParticles(world, b.x, b.y, '#FB923C', 13);
  soundEngine.playLavaBurst();

  // Burst into bouncing molten slag embers (non-triggering, 1 wall bounce)
  const count = Math.max(0, Math.min(5, b.slagSplitCount));
  if (count > 0 && b.slagDamageMult > 0) {
    const emberDmg = Math.max(2, Math.round(b.damage * b.slagDamageMult));
    const baseRot = b.angle + Math.PI * 0.25;
    for (let s = 0; s < count; s += 1) {
      if (world.spawnsThisFrame >= MAX_SPAWNS_PER_FRAME) break;
      const slot = acquirePlayerBullet(world);
      if (!slot) break;
      world.spawnsThisFrame += 1;
      const emberAngle = baseRot + (s / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
      const emberSpd = 460 + Math.random() * 85;

      slot.active = true;
      slot.x = b.x;
      slot.y = b.y;
      slot.originX = b.x;
      slot.originY = b.y;
      slot.vfxSeed = Math.random() * 100;
      slot.angle = emberAngle;
      slot.launchAngle = emberAngle;
      slot.speed = emberSpd;
      slot.baseSpeed = emberSpd;
      slot.vx = Math.cos(emberAngle) * emberSpd;
      slot.vy = Math.sin(emberAngle) * emberSpd;
      slot.radius = 4.2;
      slot.damage = emberDmg;
      slot.baseDamage = emberDmg;
      slot.pierce = 0;
      slot.bounces = 1;
      slot.bounceStacks = 0;
      slot.homing = 0;
      slot.homingMaxTurnRad = 0;
      slot.homingTurnUsedRad = 0;
      slot.lifetime = 0.45;
      slot.age = 0;
      slot.explosionRadius = 0;
      slot.projectileType = 'flare';
      slot.sourceArchetype = b.sourceArchetype || 'mortar';
      slot.isShrapnel = true;
      slot.critChance = 0;
      slot.critMult = 1;
      slot.accelMult = 0;
      slot.proximityRadius = 0;
      slot.shrapnelCount = 0;
      slot.shrapnelDamageMult = 0;
      slot.igniteDpsMult = 0;
      slot.igniteDuration = 0;
      slot.burningBonusMult = 0;
      slot.chainJumps = 0;
      slot.chainRange = 0;
      slot.chainFalloff = 0.75;
      slot.loneBonusMult = 0;
      slot.bounceDamageRamp = 0;
      slot.bounceSpeedRamp = 0;
      slot.maxBounceStacks = 0;
      slot.zoneRadius = 0;
      slot.zoneDuration = 0;
      slot.zoneDpsMult = 0;
      slot.returnApexSec = 0;
      slot.returnDamageBonus = 0;
      slot.hasReversed = false;
      slot.mineArmDelay = 0;
      slot.mineTriggerRadius = 0;
      slot.mineArmed = false;
      slot.vortexRadius = 0;
      slot.vortexDuration = 0;
      slot.vortexPullSpeed = 0;
      slot.vortexDpsMult = 0;
      slot.vortexBossBonusMult = 0;
      slot.forkCount = 0;
      slot.forkDamageMult = 0;
      slot.forkDepth = 1;
      slot.slagSplitCount = 0;
      slot.slagDamageMult = 0;
      slot.scorchedDuration = 0;
      slot.scorchedBonusMult = 0;
      slot.sunderDuration = 0;
      slot.sunderBonusMult = 0;
      slot.wispCount = 0;
      slot.wispDamageMult = 0;
      slot.armorShredMult = 0;
      slot.bounceTriggersUsed = 0;
      slot.depth = b.depth;
      slot.overchargeLevel = b.overchargeLevel;
      slot.triggers = [];
      slot.timerFired = true;
      slot.expireFired = true;
      slot.onKillProcs = 0;
      slot.lastHitEnemyId = directHitEnemyId;
      slot.hitEnemyIds.length = 0;
      if (directHitEnemyId >= 0) slot.hitEnemyIds.push(directHitEnemyId);
    }
  }
}

function performArcChainLightning(
  world: EngineWorldState,
  b: PlayerBullet,
  primary: EnemyUnit,
  baseHitDmg: number,
  onEnemyDeath: (e: EnemyUnit) => void
): number {
  const visited = new Set<number>([primary.id]);
  let fromX = primary.x;
  let fromY = primary.y;
  let currentDmg = baseHitDmg;
  const range2 = b.chainRange * b.chainRange;
  let jumpsDone = 0;

  for (let j = 0; j < b.chainJumps; j += 1) {
    let best: EnemyUnit | null = null;
    let bestD2 = range2;
    for (let i = 0; i < world.enemies.length; i += 1) {
      const cand = world.enemies[i];
      if (cand.hp <= 0 || visited.has(cand.id)) continue;
      const dx = cand.x - fromX;
      const dy = cand.y - fromY;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = cand;
      }
    }
    if (!best) break;

    visited.add(best.id);
    currentDmg = Math.max(2, Math.round(currentDmg * b.chainFalloff));
    const sunderAmp = best.sunderTimer > 0 ? 1 + best.sunderBonus : 1;
    dealEnemyDamage(
      world,
      best,
      Math.max(2, Math.round(currentDmg * sunderAmp)),
      b.sourceArchetype,
      b.depth,
      'secondary',
      true
    );
    best.hitFlash = 0.08;
    spawnArcBolt(world, fromX, fromY, best.x, best.y, b.overchargeLevel > 0);
    spawnExplosionParticles(world, best.x, best.y, '#38BDF8', 4);

    fromX = best.x;
    fromY = best.y;
    jumpsDone += 1;

    if (best.hp <= 0) {
      onEnemyDeath(best);
    }
  }

  return jumpsDone;
}

function applyBulletHit(
  world: EngineWorldState,
  b: PlayerBullet,
  e: EnemyUnit,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  let hitDamage = b.damage;
  let isCrit = false;

  // 1. Precision Deadeye Crit (Rivet Bolt innate or Deadeye Lens modifier)
  if (!b.isShrapnel && b.critChance > 0 && Math.random() < b.critChance) {
    isCrit = true;
    hitDamage = Math.round(hitDamage * b.critMult);
    soundEngine.playCritPing();
  }

  // 2. Thermal / Incendiary bonus against already-Burning or Scorched targets
  let flaredUp = false;
  if (!b.isShrapnel && b.burningBonusMult > 0 && (e.igniteTimer > 0 || e.scorchedTimer > 0)) {
    flaredUp = true;
    hitDamage = Math.round(hitDamage * (1 + b.burningBonusMult));
  }

  // 2b. Universal Sunder vulnerability (applied by Soul-Shard Lance)
  if (e.sunderTimer > 0 && e.sunderBonus > 0) {
    hitDamage = Math.round(hitDamage * (1 + e.sunderBonus));
  }

  // 2c. Piercing / Armor-Shred bonus damage specifically against intact Enemy Armor Shells
  const hitHadArmor = e.armor > 0;
  const armorBonusMult =
    !b.isShrapnel && (b.pierce > 0 || b.armorShredMult > 0)
      ? 1 + Math.min(3, b.pierce) * 0.2 + b.armorShredMult
      : 1;

  dealEnemyDamage(
    world,
    e,
    hitDamage,
    b.sourceArchetype,
    b.depth,
    b.isShrapnel ? 'secondary' : 'direct',
    true,
    armorBonusMult
  );
  e.hitFlash = isCrit ? 0.11 : 0.08;
  soundEngine.playHit();

  // Rakan-hiss the Cursed (Act 4-1 Miniboss): emits 3 short-CD retaliatory spark-bolts when struck!
  if (
    e.kind === 'hell_imp' &&
    e.isMiniboss &&
    e.hp > 0 &&
    (e.retaliationCooldown ?? 0) <= 0
  ) {
    e.retaliationCooldown = 1.15;
    const sparkAtk = getScaledEnemyAttack('warlock_bolt', e.level, true);
    const toPlayer = Math.atan2(world.player.y - e.y, world.player.x - e.x);
    for (let s = -1; s <= 1; s += 1) {
      spawnEnemyBullet(
        world,
        e.x,
        e.y,
        toPlayer + s * 0.42,
        195,
        ENEMY_BULLET_RADII.crimson_bolt,
        'crimson_bolt',
        { ...sparkAtk, damage: Math.round(sparkAtk.damage * 0.72) },
        3.2,
        undefined,
        undefined,
        false,
        e.kind
      );
    }
    spawnExplosionParticles(world, e.x, e.y, '#FCA5A5', 6);
  }

  if (hitHadArmor && armorBonusMult > 1.05) {
    spawnExplosionParticles(world, b.x, b.y, '#BAE6FD', 7);
  } else if (isCrit) {
    spawnExplosionParticles(world, b.x, b.y, '#FEF08A', 9);
  } else if (flaredUp) {
    spawnExplosionParticles(world, b.x, b.y, '#FB923C', 8);
  } else {
    spawnExplosionParticles(
      world,
      b.x,
      b.y,
      b.overchargeLevel > 0 ? '#34D399' : b.projectileType === 'soul_lance' ? '#FDA4AF' : '#FCD34D',
      b.overchargeLevel > 0 ? 7 : 4
    );
  }

  // 3. Incendiary Flare / Magma Mortar / Soul-Shard Lance status debuffs
  // Thermal Overpressure amplifies Ignite DoT intensity too!
  if (!b.isShrapnel && b.igniteDpsMult > 0 && b.igniteDuration > 0 && e.hp > 0) {
    const dotThermalMult = b.burningBonusMult > 0 ? 1 + b.burningBonusMult * 0.65 : 1;
    const igniteDps = hitDamage * b.igniteDpsMult * dotThermalMult;
    e.igniteDps = Math.max(e.igniteDps, igniteDps);
    e.igniteTimer = Math.max(e.igniteTimer, b.igniteDuration);
  }
  if (!b.isShrapnel && b.scorchedDuration > 0 && b.scorchedBonusMult > 0 && e.hp > 0) {
    e.scorchedTimer = Math.max(e.scorchedTimer, b.scorchedDuration);
    e.scorchedBonus = Math.max(e.scorchedBonus, b.scorchedBonusMult);
  }
  if (!b.isShrapnel && b.sunderDuration > 0 && b.sunderBonusMult > 0 && e.hp > 0) {
    e.sunderTimer = Math.max(e.sunderTimer, b.sunderDuration);
    e.sunderBonus = Math.max(e.sunderBonus, b.sunderBonusMult);
  }

  const handleBulletKill = (victim: EnemyUnit): void => {
    triggerBulletOnKill(world, b, victim);
    onEnemyDeath(victim);
  };

  // 4. Arc Spark: True Chain Lightning Jumps (or +15% Static Overload vs lone target)
  if (!b.isShrapnel && b.chainJumps > 0 && b.chainRange > 0) {
    const jumped = performArcChainLightning(world, b, e, hitDamage, handleBulletKill);
    if (jumped === 0 && b.loneBonusMult > 0 && e.hp > 0) {
      const overload = Math.max(1, Math.round(hitDamage * b.loneBonusMult));
      dealEnemyDamage(world, e, overload, b.sourceArchetype, b.depth, 'secondary', false);
      spawnBlastRing(
        world,
        e.x,
        e.y,
        Math.max(22, e.radius + 12),
        b.overchargeLevel > 0 ? '#6EE7B7' : '#38BDF8',
        true
      );
      spawnExplosionParticles(world, e.x, e.y, '#7DD3FC', 7);
    }
  }

  // Aim vector toward struck target for reliable boss/single-target trigger delivery
  const dxAim = e.x - b.x;
  const dyAim = e.y - b.y;
  const hitAim = dxAim * dxAim + dyAim * dyAim > 4 ? Math.atan2(dyAim, dxAim) : b.angle;

  // 5. Payload Detonations (Flak, Napalm, Clockwork Sky-Mine, Magneto-Snare, or fallback splash)
  // Piercing canisters/mortars/vortexes only deploy their AoE payload on final impact (or fuse end),
  // preventing pierce modifiers from spawning overlapping AoE carpets on every pierced enemy.
  let detonatedPayload = false;
  const shouldDetonatePayload = !b.isShrapnel && (b.pierce <= 0 || b.mineTriggerRadius > 0);
  if (shouldDetonatePayload && b.proximityRadius > 0) {
    detonateFlakAirburst(world, b, e.id, true, handleBulletKill);
    detonatedPayload = true;
  } else if (shouldDetonatePayload && b.zoneRadius > 0) {
    detonateNapalmCanister(world, b, e.id, true, handleBulletKill);
    detonatedPayload = true;
  } else if (shouldDetonatePayload && b.mineTriggerRadius > 0) {
    detonateSkyMine(world, b, e.id, handleBulletKill);
    detonatedPayload = true;
  } else if (shouldDetonatePayload && b.vortexRadius > 0) {
    deployMagnetoVortex(world, b, e.id, handleBulletKill);
    detonatedPayload = true;
  } else if (shouldDetonatePayload && b.slagSplitCount > 0) {
    detonateMagmaMortar(world, b, e.id, true, handleBulletKill);
    detonatedPayload = true;
  } else if (shouldDetonatePayload && b.explosionRadius > 0) {
    const splashR2 = b.explosionRadius * b.explosionRadius;
    const splashDmg = Math.round(hitDamage * 0.55);
    for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
      const other = world.enemies[i];
      if (other.id === e.id || other.hp <= 0) continue;
      const dx = other.x - b.x;
      const dy = other.y - b.y;
      if (dx * dx + dy * dy <= splashR2) {
        dealEnemyDamage(world, other, splashDmg, b.sourceArchetype, b.depth, 'secondary', true);
        other.hitFlash = 0.07;
        if (other.hp <= 0) {
          handleBulletKill(other);
        }
      }
    }
    spawnExplosionParticles(world, b.x, b.y, '#FB923C', 10);
  }

  // 6. Splitting Fork: spawn 2 angled daughter rounds on first impact (strict depth-1 guard)
  if (!b.isShrapnel && b.forkCount > 0 && b.forkDepth < 1) {
    spawnForkChildren(world, b, e);
  }

  // 6b. Soul-Shard Lance Bone-Wisps on Crit or Direct Kill
  if (!b.isShrapnel && b.wispCount > 0 && (isCrit || e.hp <= 0)) {
    spawnSoulWisps(world, b, e.x, e.y, e.hp <= 0 ? e.id : -1);
  }

  // 7. Fire On-Hit & On-Crit triggers (never micro-shrapnel; throttled on Depth 21+ swarm packs)
  if (!b.isShrapnel && b.triggers.length > 0 && shouldFireTriggerOnEnemy(world, e)) {
    for (const trig of b.triggers) {
      if (trig.event === 'onHit') {
        fireTriggerPayload(world, trig, b.x, b.y, hitAim, -1);
      } else if (trig.event === 'onCrit' && isCrit) {
        fireTriggerPayload(world, trig, b.x, b.y, hitAim, -1);
      }
    }
  }

  // Fire On-Expire once if this impact detonated a canister/mine/vortex (or consumed last pierce)
  if (detonatedPayload || b.pierce <= 0) {
    fireExpireTriggers(world, b, hitAim, -1);
  }

  // 8. Check Direct Kill + On-Kill triggers!
  if (e.hp <= 0) {
    handleBulletKill(e);
  }
}

export function updatePlayerBullets(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  for (let i = 0; i < PLAYER_BULLET_CAP; i += 1) {
    const b = world.playerBullets[i];
    if (!b.active) continue;

    b.age += dt;
    if (b.age >= b.lifetime) {
      const handleDetKill = (victim: EnemyUnit): void => {
        triggerBulletOnKill(world, b, victim);
        onEnemyDeath(victim);
      };
      // Airburst Flak, Napalm, Sky-Mine & Magneto-Snare detonate cleanly at fuse end!
      if (!b.isShrapnel && b.proximityRadius > 0) {
        detonateFlakAirburst(world, b, -1, false, handleDetKill);
      } else if (!b.isShrapnel && b.zoneRadius > 0) {
        detonateNapalmCanister(world, b, -1, false, handleDetKill);
      } else if (!b.isShrapnel && b.mineTriggerRadius > 0) {
        detonateSkyMine(world, b, -1, handleDetKill);
      } else if (!b.isShrapnel && b.vortexRadius > 0) {
        deployMagnetoVortex(world, b, -1, handleDetKill);
      } else if (!b.isShrapnel && b.slagSplitCount > 0) {
        detonateMagmaMortar(world, b, -1, false, handleDetKill);
      }
      fireExpireTriggers(world, b, b.angle, -1);
      releasePlayerBullet(world, b);
      continue;
    }

    // Gyro-Glaive: smooth outbound deceleration, single apex reversal (+25% Return Cut), and return sweep
    if (b.returnApexSec > 0) {
      if (!b.hasReversed) {
        if (b.age >= b.returnApexSec) {
          b.hasReversed = true;
          b.angle = b.angle + Math.PI;
          b.lastHitEnemyId = -1; // Allow single clean return cut through targets hit outbound
          b.hitEnemyIds.length = 0;
          b.homingTurnUsedRad = 0;
          if (b.returnDamageBonus > 0) {
            b.damage = Math.max(2, Math.round(b.damage * (1 + b.returnDamageBonus)));
          }
          b.speed = b.baseSpeed * 0.45;
          spawnExplosionParticles(world, b.x, b.y, '#FDE68A', 5);
          // Glaive return apex counts as a rebound event for On-Bounce triggers!
          fireBounceTriggers(world, b, b.angle);
        } else {
          const t = Math.min(1, b.age / b.returnApexSec);
          b.speed = b.baseSpeed * Math.max(0.08, 1 - 0.92 * t * t);
        }
      } else {
        const retT = Math.max(
          0,
          Math.min(
            1,
            (b.age - b.returnApexSec) / Math.max(0.25, b.returnApexSec * 0.85)
          )
        );
        b.speed = b.baseSpeed * (0.45 + 0.73 * retT);
      }
      b.vx = Math.cos(b.angle) * b.speed;
      b.vy = Math.sin(b.angle) * b.speed;
    } else if (b.mineTriggerRadius > 0) {
      // Clockwork Sky-Mine: launch forward, brake into hover, arm after delay
      b.speed *= Math.exp(-4.2 * dt);
      if (b.speed < 4) b.speed = 0;
      if (!b.mineArmed && b.age >= b.mineArmDelay) {
        b.mineArmed = true;
      }
      if (b.mineArmed && b.homing > 0 && world.enemies.length > 0) {
        const target = findNearestEnemy(world, b.x, b.y, -1);
        if (target) {
          b.angle = Math.atan2(target.y - b.y, target.x - b.x);
          b.speed = Math.min(92, 34 + b.homing * 14);
        }
      }
      b.vx = Math.cos(b.angle) * b.speed;
      b.vy = Math.sin(b.angle) * b.speed;
    } else if (b.accelMult > 0 && b.age <= 0.4) {
      // Rivet Bolt smooth muzzle acceleration ramp
      const t = Math.min(1, b.age / 0.35);
      b.speed = b.baseSpeed * (1 + b.accelMult * t);
      b.vx = Math.cos(b.angle) * b.speed;
      b.vy = Math.sin(b.angle) * b.speed;
    }

    // Check rhythmic Pulse Relay (onTimer) triggers mid-flight (up to maxPulses per shot)
    if (!b.isShrapnel && !b.timerFired && b.triggers.length > 0) {
      let hasTimerTrigger = false;
      let minInterval = 0.55;
      let maxPulses = 3;
      for (const trig of b.triggers) {
        if (trig.event === 'onTimer') {
          hasTimerTrigger = true;
          minInterval = Math.min(minInterval, trig.pulseIntervalSec ?? trig.delay ?? 0.55);
          maxPulses = Math.max(maxPulses, trig.maxPulses ?? 3);
        }
      }
      if (hasTimerTrigger) {
        b.pulseTimer += dt;
        if (b.pulseTimer >= minInterval && b.pulsesFired < maxPulses) {
          b.pulseTimer -= minInterval;
          b.pulsesFired += 1;
          if (b.pulsesFired >= maxPulses) {
            b.timerFired = true;
          }
          const target = findNearestEnemy(world, b.x, b.y, -1);
          const aimA = target ? Math.atan2(target.y - b.y, target.x - b.x) : b.angle;
          for (const trig of b.triggers) {
            if (trig.event === 'onTimer') {
              fireTriggerPayload(world, trig, b.x, b.y, aimA, -1);
            }
          }
          spawnBlastRing(world, b.x, b.y, 26, '#F5B041', true);
          spawnExplosionParticles(world, b.x, b.y, '#F5B041', 6);
        }
      }
    }

    // Smooth homing toward nearest cat aircraft (stackable angular deflection cap per shot!)
    if (b.homing > 0 && b.mineTriggerRadius <= 0 && world.enemies.length > 0) {
      const hasBudgetCap = !b.isShrapnel && b.homingMaxTurnRad > 0;
      const remainingBudget = hasBudgetCap
        ? Math.max(0, b.homingMaxTurnRad - b.homingTurnUsedRad)
        : Math.PI * 2;
      if (remainingBudget > 0.001) {
        // Default Homing skips ALL already-pierced targets so pierced shots bend cleanly into fresh enemies!
        const target = findNearestEnemy(world, b.x, b.y, b.lastHitEnemyId, b.hitEnemyIds);
        if (target) {
          const desired = Math.atan2(target.y - b.y, target.x - b.x);
          let diff = desired - b.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const maxTurn = Math.min(b.homing * dt, remainingBudget);
          const appliedTurn = Math.max(-maxTurn, Math.min(maxTurn, diff));
          b.angle += appliedTurn;
          if (hasBudgetCap) {
            b.homingTurnUsedRad += Math.abs(appliedTurn);
          }
          b.vx = Math.cos(b.angle) * b.speed;
          b.vy = Math.sin(b.angle) * b.speed;
        }
      }
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // Subtle archetype-specific flight sparks (strictly gated for 60fps during bullet storms)
    if (!b.isShrapnel && world.activePlayerBulletCount < 180) {
      if (b.projectileType === 'flare' && Math.random() < dt * 16) {
        spawnParticle(
          world,
          b.x - Math.cos(b.angle) * 7,
          b.y - Math.sin(b.angle) * 7,
          -b.vx * 0.14 + (Math.random() - 0.5) * 42,
          -b.vy * 0.14 + (Math.random() - 0.5) * 42,
          2.1,
          0.22,
          Math.random() < 0.45 ? '#FEF08A' : '#FB923C',
          0.93
        );
      } else if (b.projectileType === 'napalm' && Math.random() < dt * 12) {
        spawnParticle(
          world,
          b.x - Math.cos(b.angle) * 6,
          b.y - Math.sin(b.angle) * 6,
          (Math.random() - 0.5) * 32,
          (Math.random() - 0.5) * 32,
          2.2,
          0.26,
          '#EA580C',
          0.94
        );
      } else if (b.projectileType === 'mortar' && Math.random() < dt * 14) {
        spawnParticle(
          world,
          b.x + (Math.random() - 0.5) * 6,
          b.y + (Math.random() - 0.5) * 6,
          -b.vx * 0.1 + (Math.random() - 0.5) * 38,
          -b.vy * 0.1 + (Math.random() - 0.5) * 38,
          2.3,
          0.28,
          Math.random() < 0.4 ? '#FDE68A' : '#F97316',
          0.93
        );
      } else if (b.projectileType === 'soul_lance' && Math.random() < dt * 13) {
        spawnParticle(
          world,
          b.x - Math.cos(b.angle) * 8,
          b.y - Math.sin(b.angle) * 8,
          (Math.random() - 0.5) * 28,
          (Math.random() - 0.5) * 28,
          1.9,
          0.24,
          '#FDA4AF',
          0.93
        );
      } else if (b.projectileType === 'arc' && Math.random() < dt * 11) {
        spawnParticle(
          world,
          b.x + (Math.random() - 0.5) * 8,
          b.y + (Math.random() - 0.5) * 8,
          (Math.random() - 0.5) * 75,
          (Math.random() - 0.5) * 75,
          1.7,
          0.14,
          b.overchargeLevel > 0 ? '#6EE7B7' : '#BAE6FD',
          0.88
        );
      }
    }

    // Arena wall bounce, outbound Gyro-Glaive wall-apex reversal, or cull
    let bounced = false;
    let wallTriggeredApex = false;
    if (b.x < 4 || b.x > WORLD_W - 4) {
      if (b.bounces > 0) {
        b.bounces -= 1;
        b.vx = -b.vx;
        b.x = Math.max(5, Math.min(WORLD_W - 5, b.x));
        b.angle = Math.atan2(b.vy, b.vx);
        bounced = true;
      } else if (b.returnApexSec > 0 && !b.hasReversed) {
        b.x = Math.max(5, Math.min(WORLD_W - 5, b.x));
        wallTriggeredApex = true;
      } else {
        releasePlayerBullet(world, b);
        continue;
      }
    }
    if (b.y < 4 || b.y > WORLD_H - 4) {
      if (b.bounces > 0) {
        b.bounces -= 1;
        b.vy = -b.vy;
        b.y = Math.max(5, Math.min(WORLD_H - 5, b.y));
        b.angle = Math.atan2(b.vy, b.vx);
        bounced = true;
      } else if (b.returnApexSec > 0 && !b.hasReversed) {
        b.y = Math.max(5, Math.min(WORLD_H - 5, b.y));
        wallTriggeredApex = true;
      } else {
        releasePlayerBullet(world, b);
        continue;
      }
    }

    if (wallTriggeredApex) {
      // High-speed Gyro-Glaives reaching an arena edge before returnApexSec reverse cleanly at the wall
      // instead of vanishing before their signature return cut!
      b.hasReversed = true;
      b.returnApexSec = Math.min(b.returnApexSec, b.age);
      b.angle = b.angle + Math.PI;
      b.lastHitEnemyId = -1;
      b.hitEnemyIds.length = 0;
      b.homingTurnUsedRad = 0;
      if (b.returnDamageBonus > 0) {
        b.damage = Math.max(2, Math.round(b.damage * (1 + b.returnDamageBonus)));
      }
      b.speed = b.baseSpeed * 0.55;
      b.vx = Math.cos(b.angle) * b.speed;
      b.vy = Math.sin(b.angle) * b.speed;
      spawnExplosionParticles(world, b.x, b.y, '#FDE68A', 5);
      fireBounceTriggers(world, b, b.angle);
    } else if (bounced) {
      // Refresh homing turn arc after a wall ricochet so homing + bounce bends cleanly toward a target!
      b.homingTurnUsedRad = 0;
      if (b.returnApexSec > 0 && !b.hasReversed) {
        // An outbound Gyro-Glaive rebounding off a wall transitions directly into its return cut
        // so it slices back through targets rather than reversing back into the wall moments later.
        b.hasReversed = true;
        b.returnApexSec = Math.min(b.returnApexSec, b.age);
        b.lastHitEnemyId = -1;
        b.hitEnemyIds.length = 0;
        if (b.returnDamageBonus > 0) {
          b.damage = Math.max(2, Math.round(b.damage * (1 + b.returnDamageBonus)));
        }
        b.speed = Math.max(b.speed, b.baseSpeed * 0.55);
        b.vx = Math.cos(b.angle) * b.speed;
        b.vy = Math.sin(b.angle) * b.speed;
        spawnExplosionParticles(world, b.x, b.y, '#FDE68A', 6);
      } else if (b.bounceDamageRamp > 0 && b.maxBounceStacks > 0) {
        b.lastHitEnemyId = -1; // Can slice back through the same boss/target!
        b.hitEnemyIds.length = 0;
        b.bounceStacks = Math.min(b.maxBounceStacks, b.bounceStacks + 1);
        b.damage = Math.max(
          2,
          Math.round(b.baseDamage * (1 + b.bounceStacks * b.bounceDamageRamp))
        );
        b.speed = b.baseSpeed * (1 + b.bounceStacks * b.bounceSpeedRamp);
        b.vx = Math.cos(b.angle) * b.speed;
        b.vy = Math.sin(b.angle) * b.speed;
        soundEngine.playRicochetPing(b.bounceStacks);
        spawnExplosionParticles(world, b.x, b.y, '#FEF08A', 7);
      } else {
        spawnExplosionParticles(world, b.x, b.y, '#FDE68A', 4);
      }
      fireBounceTriggers(world, b, b.angle);
    }

    // Spatial hash collision lookup (O(1) cell lookup!)
    const col = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(b.x / CELL_SIZE)));
    const row = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(b.y / CELL_SIZE)));
    const cell = world.enemyGrid[row * GRID_COLS + col];

    let consumed = false;
    for (let c = 0; c < cell.length; c += 1) {
      const e = cell[c];
      if (e.hp <= 0 || e.id === b.lastHitEnemyId) continue;

      const dx = b.x - e.x;
      const dy = b.y - e.y;
      const rr = b.radius + e.radius;
      if (dx * dx + dy * dy <= rr * rr) {
        b.lastHitEnemyId = e.id;
        if (!b.hitEnemyIds.includes(e.id)) b.hitEnemyIds.push(e.id);
        applyBulletHit(world, b, e, onEnemyDeath);

        if (b.pierce > 0 && b.mineTriggerRadius <= 0) {
          b.pierce -= 1;
          // Refresh homing curve budget after piercing so homing shots bend into the next un-hit target!
          b.homingTurnUsedRad = 0;
        } else {
          consumed = true;
          break;
        }
      }
    }

    // Clockwork Sky-Mine proximity sensor detonation once armed
    if (!consumed && !b.isShrapnel && b.mineArmed && b.mineTriggerRadius > 0) {
      for (let eIdx = 0; eIdx < world.enemies.length; eIdx += 1) {
        const e = world.enemies[eIdx];
        if (e.hp <= 0) continue;
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const pr = b.mineTriggerRadius + e.radius;
        if (dx * dx + dy * dy <= pr * pr) {
          const proxAim = Math.atan2(e.y - b.y, e.x - b.x);
          detonateSkyMine(world, b, -1, (victim) => {
            triggerBulletOnKill(world, b, victim);
            onEnemyDeath(victim);
          });
          if (b.triggers.length > 0 && shouldFireTriggerOnEnemy(world, e)) {
            for (const trig of b.triggers) {
              if (trig.event === 'onHit') {
                fireTriggerPayload(world, trig, b.x, b.y, proxAim, -1);
              }
            }
          }
          fireExpireTriggers(world, b, proxAim, -1);
          consumed = true;
          break;
        }
      }
    }

    // Flak Canister proximity airburst when grazing near an enemy without direct contact (only when no pierce remains)
    if (!consumed && !b.isShrapnel && b.pierce <= 0 && b.proximityRadius > 0 && b.age > 0.08) {
      for (let eIdx = 0; eIdx < world.enemies.length; eIdx += 1) {
        const e = world.enemies[eIdx];
        if (e.hp <= 0 || e.id === b.lastHitEnemyId) continue;
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const pr = b.proximityRadius + e.radius;
        if (dx * dx + dy * dy <= pr * pr) {
          const proxAim = Math.atan2(e.y - b.y, e.x - b.x);
          const proxPrimaryDmg = Math.max(2, Math.round(b.damage * 0.92));
          dealEnemyDamage(world, e, proxPrimaryDmg, b.sourceArchetype, b.depth, 'direct', true);
          e.hitFlash = 0.08;
          if (e.hp <= 0) {
            triggerBulletOnKill(world, b, e);
            onEnemyDeath(e);
          }
          detonateFlakAirburst(world, b, e.id, false, (victim) => {
            triggerBulletOnKill(world, b, victim);
            onEnemyDeath(victim);
          });
          if (b.triggers.length > 0 && shouldFireTriggerOnEnemy(world, e)) {
            for (const trig of b.triggers) {
              if (trig.event === 'onHit') {
                fireTriggerPayload(world, trig, b.x, b.y, proxAim, e.id);
              }
            }
          }
          fireExpireTriggers(world, b, proxAim, e.id);
          consumed = true;
          break;
        }
      }
    }

    if (consumed) {
      releasePlayerBullet(world, b);
    }
  }
}

/**
 * Advances lingering Napalm fire zones, Magneto-Snare vortex gravity fields, and target-sticking Flare Ignite DoTs.
 * Enforces the dampened overlap formula per enemy for Napalm (100% + 30% + 15%, capped at 1.45×)
 * and smooth non-boss gravity grouping + Boss Crush Pulse (+20%) for Magneto-Snare vortices.
 */
const ZONE_TRIGGER_PROC_COEFF = 0.22;
const ZONE_TRIGGER_ICD_SEC = 0.45;

export function updateFireZonesAndStatus(
  world: EngineWorldState,
  dt: number,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  let anyActiveZone = false;
  for (let i = 0; i < MAX_FIRE_ZONES; i += 1) {
    const z = world.fireZones[i];
    if (!z.active) continue;
    z.age += dt;
    if (z.hitIcdRemaining > 0) {
      z.hitIcdRemaining = Math.max(0, z.hitIcdRemaining - dt);
    }
    if (z.age >= z.duration) {
      z.active = false;
      z.hitTriggers = [];
      z.critTriggers = [];
      z.pulseTriggers = [];
      if (z.expireTriggers.length > 0) {
        const pending = z.expireTriggers;
        z.expireTriggers = [];
        fireZoneExpireTriggers(
          world,
          z.x,
          z.y,
          z.expireAimAngle,
          pending,
          '#FB923C',
          z.radius * 0.68
        );
      }
      continue;
    }
    anyActiveZone = true;

    // Pulse Relay ticking inside active Napalm Fire Zones
    if (z.pulseTriggers.length > 0) {
      const firstTrig = z.pulseTriggers[0];
      const maxPulses = firstTrig.maxPulses ?? 3;
      const interval = firstTrig.zonePulseIntervalSec ?? 0.75;
      if (z.pulsesFired < maxPulses) {
        z.pulseTimer += dt;
        if (z.pulseTimer >= interval) {
          z.pulseTimer -= interval;
          z.pulsesFired += 1;
          const target = findNearestEnemy(world, z.x, z.y, -1);
          const aimA = target ? Math.atan2(target.y - z.y, target.x - z.x) : z.expireAimAngle;
          for (const trig of z.pulseTriggers) {
            fireTriggerPayload(world, trig, z.x, z.y, aimA, -1);
          }
          spawnBlastRing(world, z.x, z.y, z.radius * 0.52, '#F5B041', true);
          spawnExplosionParticles(world, z.x, z.y, '#F5B041', 5);
        }
      }
    }

    // Occasional quiet rising ember spark inside zone
    if (Math.random() < dt * 4.5) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * z.radius * 0.85;
      spawnParticle(
        world,
        z.x + Math.cos(a) * r,
        z.y + Math.sin(a) * r,
        (Math.random() - 0.5) * 18,
        -26 - Math.random() * 24,
        1.9,
        0.38,
        z.overcharged ? 'rgba(52, 211, 153, 0.7)' : 'rgba(251, 191, 36, 0.65)',
        0.96
      );
    }
  }

  // Advance Magneto-Snare Vortex Zones (max 6 concurrent; dampened overlap per enemy prevents boss stacking)
  let anyActiveVortex = false;
  for (let i = 0; i < MAX_VORTEX_ZONES; i += 1) {
    const vz = world.vortexZones[i];
    if (!vz.active) continue;
    vz.age += dt;
    if (vz.hitIcdRemaining > 0) {
      vz.hitIcdRemaining = Math.max(0, vz.hitIcdRemaining - dt);
    }
    if (vz.age >= vz.duration) {
      vz.active = false;
      vz.hitTriggers = [];
      vz.critTriggers = [];
      vz.pulseTriggers = [];
      if (vz.expireTriggers.length > 0) {
        const pending = vz.expireTriggers;
        vz.expireTriggers = [];
        fireZoneExpireTriggers(
          world,
          vz.x,
          vz.y,
          vz.expireAimAngle,
          pending,
          '#38BDF8',
          vz.radius * 0.78
        );
      }
      continue;
    }
    anyActiveVortex = true;

    // Pulse Relay ticking inside active Magneto-Snare Vortex Zones
    if (vz.pulseTriggers.length > 0) {
      const firstTrig = vz.pulseTriggers[0];
      const maxPulses = firstTrig.maxPulses ?? 3;
      const interval = firstTrig.zonePulseIntervalSec ?? 0.75;
      if (vz.pulsesFired < maxPulses) {
        vz.pulseTimer += dt;
        if (vz.pulseTimer >= interval) {
          vz.pulseTimer -= interval;
          vz.pulsesFired += 1;
          const target = findNearestEnemy(world, vz.x, vz.y, -1);
          const aimA = target ? Math.atan2(target.y - vz.y, target.x - vz.x) : vz.expireAimAngle;
          for (const trig of vz.pulseTriggers) {
            fireTriggerPayload(world, trig, vz.x, vz.y, aimA, -1);
          }
          spawnBlastRing(world, vz.x, vz.y, vz.radius * 0.56, '#7DD3FC', true);
          spawnExplosionParticles(world, vz.x, vz.y, '#7DD3FC', 5);
        }
      }
    }

    // Subtle inward magnetic coil spark
    if (Math.random() < dt * 5) {
      const a = Math.random() * Math.PI * 2;
      const r = vz.radius * (0.55 + Math.random() * 0.4);
      const px = vz.x + Math.cos(a) * r;
      const py = vz.y + Math.sin(a) * r;
      spawnParticle(
        world,
        px,
        py,
        -Math.cos(a) * 52 - Math.sin(a) * 32,
        -Math.sin(a) * 52 + Math.cos(a) * 32,
        1.8,
        0.32,
        vz.overcharged ? 'rgba(110, 231, 183, 0.72)' : 'rgba(125, 211, 252, 0.72)',
        0.95
      );
    }

    // Smooth gravity pull on non-boss enemies inside radius (Gilded Baron is immune to vortex CC)
    for (let ei = world.enemies.length - 1; ei >= 0; ei -= 1) {
      const e = world.enemies[ei];
      if (
        e.hp <= 0 ||
        e.kind === 'treasure_cat' ||
        e.kind === 'boss_zeppelin' ||
        e.kind === 'boss_arachne' ||
        e.kind === 'boss_ignis' ||
        e.kind === 'boss_purrdition' ||
        e.kind === 'boss_nyx_void'
      ) {
        continue;
      }
      const dx = vz.x - e.x;
      const dy = vz.y - e.y;
      const hitR = vz.radius + e.radius * 0.5;
      const d2 = dx * dx + dy * dy;
      if (d2 <= hitR * hitR && d2 > 196) {
        const dist = Math.sqrt(d2);
        const pullFactor = 0.45 + 0.55 * Math.min(1, dist / vz.radius);
        const step = Math.min(dist - 12, vz.pullSpeed * pullFactor * dt);
        e.x = Math.max(28, Math.min(WORLD_W - 28, e.x + (dx / dist) * step));
        e.y = Math.max(28, Math.min(WORLD_H - 28, e.y + (dy / dist) * step));
      }
    }
  }

  // Periodic dampened magnetic shock ticks across active vortices (+bossBonusMult Crush Pulse vs Bosses)
  // Uses a per-enemy accumulator so staggered vortices never multiply global tick frequency.
  if (anyActiveVortex) {
    for (let ei = world.enemies.length - 1; ei >= 0; ei -= 1) {
      const e = world.enemies[ei];
      if (e.hp <= 0) continue;
      e.vortexTickAccum = (e.vortexTickAccum ?? 0) + dt;
      if (e.vortexTickAccum < VORTEX_TICK_INTERVAL) continue;
      e.vortexTickAccum -= VORTEX_TICK_INTERVAL;

      let top1 = 0;
      let top2 = 0;
      let top3 = 0;
      let procZone: (typeof world.vortexZones)[number] | null = null;
      for (let vi = 0; vi < MAX_VORTEX_ZONES; vi += 1) {
        const vz = world.vortexZones[vi];
        if (!vz.active) continue;
        const dx = e.x - vz.x;
        const dy = e.y - vz.y;
        const hitR = vz.radius + e.radius * 0.55;
        if (dx * dx + dy * dy <= hitR * hitR) {
          if (
            !procZone &&
            vz.hitIcdRemaining <= 0 &&
            (vz.hitTriggers.length > 0 || vz.critTriggers.length > 0)
          ) {
            procZone = vz;
          }
          const isActBoss =
            e.kind === 'boss_zeppelin' ||
            e.kind === 'boss_arachne' ||
            e.kind === 'boss_ignis' ||
            e.kind === 'boss_purrdition' ||
            e.kind === 'boss_nyx_void';
          const bossMult = isActBoss ? 1 + vz.bossBonusMult : 1;
          const d = vz.dps * bossMult;
          if (d >= top1) {
            top3 = top2;
            top2 = top1;
            top1 = d;
          } else if (d >= top2) {
            top3 = top2;
            top2 = d;
          } else if (d > top3) {
            top3 = d;
          }
        }
      }
      if (top1 > 0) {
        const sunderMult = e.sunderTimer > 0 ? 1 + e.sunderBonus : 1;
        const effectiveDps =
          Math.min(top1 * NAPALM_OVERLAP_CAP, top1 + top2 * 0.3 + top3 * 0.15) *
          sunderMult;
        const tickDmg = Math.max(1, Math.round(effectiveDps * VORTEX_TICK_INTERVAL));
        dealEnemyDamage(world, e, tickDmg, 'vortex', 0, 'dotZone', false);
        e.hitFlash = Math.max(e.hitFlash, 0.035);

        if (procZone && Math.random() < ZONE_TRIGGER_PROC_COEFF && shouldFireTriggerOnEnemy(world, e)) {
          procZone.hitIcdRemaining = ZONE_TRIGGER_ICD_SEC;
          const aimA = Math.atan2(e.y - procZone.y, e.x - procZone.x);
          for (const trig of procZone.hitTriggers) {
            fireTriggerPayload(world, trig, procZone.x, procZone.y, aimA, -1);
          }
          if (
            procZone.critTriggers.length > 0 &&
            procZone.critChance > 0 &&
            Math.random() < procZone.critChance
          ) {
            for (const trig of procZone.critTriggers) {
              fireTriggerPayload(world, trig, procZone.x, procZone.y, aimA, -1);
            }
          }
        }

        if (e.hp <= 0) {
          onEnemyDeath(e);
        }
      }
    }
  }

  for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
    const e = world.enemies[i];
    if (e.hp <= 0) continue;

    // 0. Scorched fire-vulnerability, Sunder universal-vulnerability, & retaliation cooldown decay
    const scorchedMult = e.scorchedTimer > 0 ? 1 + e.scorchedBonus : 1;
    const sunderMult = e.sunderTimer > 0 ? 1 + e.sunderBonus : 1;
    if ((e.retaliationCooldown ?? 0) > 0) {
      e.retaliationCooldown = Math.max(0, (e.retaliationCooldown ?? 0) - dt);
    }
    if (e.scorchedTimer > 0) {
      e.scorchedTimer = Math.max(0, e.scorchedTimer - dt);
      if (Math.random() < dt * 4.5) {
        spawnParticle(
          world,
          e.x + (Math.random() - 0.5) * e.radius * 1.1,
          e.y + (Math.random() - 0.5) * e.radius * 0.9,
          (Math.random() - 0.5) * 18,
          -20 - Math.random() * 18,
          2.0,
          0.26,
          '#F97316',
          0.92
        );
      }
      if (e.scorchedTimer <= 0) {
        e.scorchedBonus = 0;
      }
    }
    if (e.sunderTimer > 0) {
      e.sunderTimer = Math.max(0, e.sunderTimer - dt);
      if (e.sunderTimer <= 0) {
        e.sunderBonus = 0;
      }
    }
    if (e.armorBrokenTimer > 0) {
      e.armorBrokenTimer = Math.max(0, e.armorBrokenTimer - dt);
    }

    // 1. Incendiary Flare target-sticking Ignite ticks (amplified by Scorched & Sunder!)
    if (e.igniteTimer > 0) {
      e.igniteTimer = Math.max(0, e.igniteTimer - dt);
      e.igniteTickAccum += dt;
      if (Math.random() < dt * 7) {
        spawnParticle(
          world,
          e.x + (Math.random() - 0.5) * e.radius,
          e.y + (Math.random() - 0.5) * e.radius * 0.7,
          (Math.random() - 0.5) * 24,
          -35 - Math.random() * 22,
          2.1,
          0.3,
          '#FB923C',
          0.94
        );
      }
      if (e.igniteTickAccum >= NAPALM_TICK_INTERVAL) {
        e.igniteTickAccum -= NAPALM_TICK_INTERVAL;
        const burnDmg = Math.max(
          1,
          Math.round(e.igniteDps * scorchedMult * sunderMult * NAPALM_TICK_INTERVAL)
        );
        dealEnemyDamage(world, e, burnDmg, 'flare', 0, 'dotZone', false);
        e.hitFlash = Math.max(e.hitFlash, 0.035);
        if (e.hp <= 0) {
          onEnemyDeath(e);
          continue;
        }
      }
      if (e.igniteTimer <= 0) {
        e.igniteDps = 0;
        e.igniteTickAccum = 0;
      }
    }

    // 2. Napalm Lingering Fire Zone ticks with dampened overlap (amplified by Scorched & Sunder!)
    if (anyActiveZone) {
      e.napalmTickAccum += dt;
      if (e.napalmTickAccum >= NAPALM_TICK_INTERVAL) {
        e.napalmTickAccum -= NAPALM_TICK_INTERVAL;
        let top1 = 0;
        let top2 = 0;
        let top3 = 0;
        let procZone: (typeof world.fireZones)[number] | null = null;

        for (let zi = 0; zi < MAX_FIRE_ZONES; zi += 1) {
          const z = world.fireZones[zi];
          if (!z.active) continue;
          const dx = e.x - z.x;
          const dy = e.y - z.y;
          const hitR = z.radius + e.radius * 0.6;
          if (dx * dx + dy * dy <= hitR * hitR) {
            if (
              !procZone &&
              z.hitIcdRemaining <= 0 &&
              (z.hitTriggers.length > 0 || z.critTriggers.length > 0)
            ) {
              procZone = z;
            }
            const d = z.dps;
            if (d >= top1) {
              top3 = top2;
              top2 = top1;
              top1 = d;
            } else if (d >= top2) {
              top3 = top2;
              top2 = d;
            } else if (d > top3) {
              top3 = d;
            }
          }
        }

        if (top1 > 0) {
          const effectiveDps =
            Math.min(top1 * NAPALM_OVERLAP_CAP, top1 + top2 * 0.3 + top3 * 0.15) *
            scorchedMult *
            sunderMult;
          const zoneDmg = Math.max(1, Math.round(effectiveDps * NAPALM_TICK_INTERVAL));
          dealEnemyDamage(world, e, zoneDmg, 'napalm', 0, 'dotZone', false);
          e.hitFlash = Math.max(e.hitFlash, 0.035);

          if (
            procZone &&
            Math.random() < ZONE_TRIGGER_PROC_COEFF &&
            shouldFireTriggerOnEnemy(world, e)
          ) {
            procZone.hitIcdRemaining = ZONE_TRIGGER_ICD_SEC;
            const aimA = Math.atan2(e.y - procZone.y, e.x - procZone.x);
            for (const trig of procZone.hitTriggers) {
              fireTriggerPayload(world, trig, procZone.x, procZone.y, aimA, -1);
            }
            if (
              procZone.critTriggers.length > 0 &&
              procZone.critChance > 0 &&
              Math.random() < procZone.critChance
            ) {
              for (const trig of procZone.critTriggers) {
                fireTriggerPayload(world, trig, procZone.x, procZone.y, aimA, -1);
              }
            }
          }

          if (e.hp <= 0) {
            onEnemyDeath(e);
          }
        }
      }
    }
  }
}
