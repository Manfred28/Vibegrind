/**
 * Everything that happens when a bullet touches an enemy.
 */
import { soundEngine } from '../audio';
import { getScaledEnemyAttack } from '../defenseCompiler';
import {
  ENEMY_BULLET_RADII,
  EnemyUnit,
  EngineWorldState,
  PlayerBullet,
  spawnArcBolt,
  spawnBlastRing,
  spawnCorrosiveSplashParticles,
  spawnCryoShatterParticles,
  spawnEnemyBullet,
  spawnExplosionParticles,
} from '../engineState';
import { isActBossKind } from '../radioChatter';
import {
  fireExpireTriggers,
  spawnForkChildren,
  spawnSoulWisps,
  triggerBulletOnKill,
} from './bulletTriggers';
import { applyChargeStatus, triggerChargeDischarge, triggerStaticCoilArcs } from './chargeStatus';
import { applyCorrosiveStatus } from './corrosiveStatus';
import { applyRimeAndShatter, spawnCryoSplinters } from './cryoStatus';
import {
  deployMagnetoVortex,
  detonateFlakAirburst,
  detonateMagmaMortar,
  detonateNapalmCanister,
  detonateSkyMine,
} from './detonations';
import { fireTriggerPayload } from './emitCast';
import { applyConcussiveVulnBonus, dealEnemyDamage, shouldFireTriggerOnEnemy } from './enemyDamage';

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

export function applyBulletHit(
  world: EngineWorldState,
  b: PlayerBullet,
  e: EnemyUnit,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  let hitDamage = b.damage;
  // Bastion British Shorthair: Rotating Frontal Solar Shield Arc deflects non-piercing frontal hits (Piercing, Beams, AoE & flanks bypass cleanly!)
  if (
    e.kind === 'light_bastion_shorthair' &&
    e.shieldArcAngle !== undefined &&
    e.shieldArcHalf !== undefined &&
    b.pierce <= 0 &&
    !b.isShrapnel &&
    b.projectileType !== 'beam'
  ) {
    const impactAngle = Math.atan2(b.y - e.y, b.x - e.x);
    let diff = impactAngle - e.shieldArcAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) <= e.shieldArcHalf) {
      hitDamage = Math.max(1, Math.round(hitDamage * 0.25));
      spawnExplosionParticles(world, b.x, b.y, '#FEF08A', 4);
      if (Math.random() < 0.25) {
        soundEngine.playSunDiscRicochet();
      }
    }
  }
  // Delayed Afterburner pre-ignition strike penalty (rewards timing the hover-to-boost launch)
  if (!b.isShrapnel && b.afterburnerDelay > 0 && !b.afterburnerIgnited) {
    hitDamage = Math.max(2, Math.round(hitDamage * 0.85));
  }
  let isCrit = false;

  // 1. Precision Deadeye Crit (Rivet Bolt innate or Deadeye Lens modifier)
  if (!b.isShrapnel && b.critChance > 0 && Math.random() < b.critChance) {
    isCrit = true;
    hitDamage = Math.round(hitDamage * b.critMult);
    soundEngine.playCritPing();
    if (world.castPlan?.weaponMythicAspectId === 'apex_capacitor') {
      world.apexCapacitorCritCounter += 1;
      if (world.apexCapacitorCritCounter >= 8) {
        world.apexCapacitorCritCounter = 0;
        world.apexCapacitorSurgeTimer = 1.5;
      }
    }
  }

  // 1b. Skewer Lance Tip (Mythic): +14% dmg per enemy pierced (cap +42%) & +16% dmg vs Elites & Bosses
  if (!b.isShrapnel && b.pierceDamageRamp > 0 && b.piercesCompleted > 0) {
    const rampBonus = Math.min(
      b.pierceDamageRampMax,
      b.piercesCompleted * b.pierceDamageRamp
    );
    hitDamage = Math.round(hitDamage * (1 + rampBonus));
  }
  if (
    !b.isShrapnel &&
    b.eliteBossBonusMult > 0 &&
    (isActBossKind(e.kind) || e.isMiniboss || e.isElite)
  ) {
    hitDamage = Math.round(hitDamage * (1 + b.eliteBossBonusMult));
  }

  // 2. Thermal / Incendiary bonus against already-Burning or Scorched targets
  let flaredUp = false;
  if (!b.isShrapnel && b.burningBonusMult > 0 && (e.igniteTimer > 0 || e.scorchedTimer > 0)) {
    flaredUp = true;
    hitDamage = Math.round(hitDamage * (1 + b.burningBonusMult));
  }

  // 2b. Universal Sunder vulnerability, Mythic Anvil-Breaker Fracture, Resonant Relay & Concussive Rivet punish
  if (e.sunderTimer > 0 && e.sunderBonus > 0) {
    hitDamage = Math.round(hitDamage * (1 + e.sunderBonus));
  }
  if ((e.fractureTimer ?? 0) > 0 && (e.fractureBonus ?? 0) > 0) {
    hitDamage = Math.round(hitDamage * (1 + (e.fractureBonus ?? 0)));
  }
  if (
    !b.isShrapnel &&
    b.resonantStatusBonusMult > 0 &&
    (e.igniteTimer > 0 ||
      e.scorchedTimer > 0 ||
      e.sunderTimer > 0 ||
      e.armorBrokenTimer > 0 ||
      (e.fractureTimer ?? 0) > 0 ||
      (e.rimeStacks ?? 0) > 0 ||
      (e.corrodedStacks ?? 0) > 0)
  ) {
    hitDamage = Math.round(hitDamage * (1 + b.resonantStatusBonusMult));
  }
  // Blight-Wasp Swarm: +14% bonus damage per Corroded stack on the victim!
  if (!b.isShrapnel && b.waspCorrodedBonusPerStack > 0 && (e.corrodedStacks ?? 0) > 0) {
    const stacks = Math.min(5, e.corrodedStacks ?? 0);
    hitDamage = Math.round(hitDamage * (1 + stacks * b.waspCorrodedBonusPerStack));
  }
  if (!b.isShrapnel && b.concussiveVulnBonus > 0) {
    hitDamage = applyConcussiveVulnBonus(e, hitDamage, b.concussiveVulnBonus);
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
  } else if (
    b.projectileType === 'hoarfrost' ||
    b.projectileType === 'cryo_spire' ||
    b.projectileType === 'glacial_pincer'
  ) {
    spawnCryoShatterParticles(world, b.x, b.y, b.isShrapnel ? 3 : 5);
  } else if (b.projectileType === 'caustic_bellows') {
    spawnCorrosiveSplashParticles(world, e.x, e.y, 6);
    spawnBlastRing(world, e.x, e.y, Math.max(22, e.radius + 9), '#A3E635', true, 'acid', 0.18);
  } else if (b.projectileType === 'vitriol' || b.projectileType === 'blight_wasp') {
    spawnCorrosiveSplashParticles(world, b.x, b.y, 5);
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
    world.metrics.statusAppsTotal += 1;
  }
  if (!b.isShrapnel && b.scorchedDuration > 0 && b.scorchedBonusMult > 0 && e.hp > 0) {
    e.scorchedTimer = Math.max(e.scorchedTimer, b.scorchedDuration);
    e.scorchedBonus = Math.max(e.scorchedBonus, b.scorchedBonusMult);
    world.metrics.statusAppsTotal += 1;
  }
  if (!b.isShrapnel && b.sunderDuration > 0 && b.sunderBonusMult > 0 && e.hp > 0) {
    e.sunderTimer = Math.max(e.sunderTimer, b.sunderDuration);
    e.sunderBonus = Math.max(e.sunderBonus, b.sunderBonusMult);
    world.metrics.statusAppsTotal += 1;
  }
  if (!b.isShrapnel && b.fractureDuration > 0 && b.fractureBonusMult > 0 && e.hp > 0) {
    e.fractureTimer = Math.max(e.fractureTimer ?? 0, b.fractureDuration);
    e.fractureBonus = Math.max(e.fractureBonus ?? 0, b.fractureBonusMult);
    world.metrics.statusAppsTotal += 1;
  }

  const handleBulletKill = (victim: EnemyUnit): void => {
    triggerBulletOnKill(world, b, victim, onEnemyDeath);
    onEnemyDeath(victim);
  };

  // 3b. Lightning Charge application & Crit Discharge (secondary spread, ORD-R12)
  if (!b.isShrapnel && b.chargeOnHit > 0 && e.hp > 0) {
    applyChargeStatus(world, e, b.chargeOnHit);
  }
  if (!b.isShrapnel && isCrit && e.hp > 0) {
    triggerChargeDischarge(
      world,
      e,
      hitDamage,
      b.sourceArchetype,
      b.depth,
      b.overchargeLevel > 0,
      handleBulletKill
    );
  }

  // 4. Arc Spark: True Chain Lightning Jumps (or +15% Static Overload vs lone target)
  if (!b.isShrapnel && b.chainJumps > 0 && b.chainRange > 0) {
    const jumped = performArcChainLightning(world, b, e, hitDamage, handleBulletKill);
    if (jumped === 0) {
      const isOvercharged = b.overchargeLevel > 0;
      if (b.loneBonusMult > 0 && e.hp > 0) {
        const overload = Math.max(1, Math.round(hitDamage * b.loneBonusMult));
        dealEnemyDamage(world, e, overload, b.sourceArchetype, b.depth, 'secondary', false);
      }
      // Visible lone-target lightning crackle (2 crisp arcs + ring + sparks) so point-blank
      // On-Hit -> Arc Spark procs read unmistakably even without a second enemy in chainRange.
      const baseAngle = Math.random() * Math.PI * 2;
      const span = Math.max(38, e.radius + 26);
      for (let k = 0; k < 2; k += 1) {
        const a1 = baseAngle + k * (Math.PI * 0.52);
        const a2 = a1 + Math.PI * (0.78 + Math.random() * 0.44);
        spawnArcBolt(
          world,
          e.x + Math.cos(a1) * (span * 0.55),
          e.y + Math.sin(a1) * (span * 0.55),
          e.x + Math.cos(a2) * span,
          e.y + Math.sin(a2) * span,
          isOvercharged
        );
      }
      spawnBlastRing(
        world,
        e.x,
        e.y,
        Math.max(26, e.radius + 16),
        isOvercharged ? '#6EE7B7' : '#38BDF8',
        true
      );
      spawnExplosionParticles(world, e.x, e.y, '#7DD3FC', 8);
    }
  }

  // 4b. Conductive Coil modifier: non-triggering static jumps from direct hits
  if (!b.isShrapnel && b.staticChainJumps > 0 && b.staticChainRange > 0) {
    triggerStaticCoilArcs(
      world,
      e,
      hitDamage,
      b.staticChainJumps,
      b.staticChainRange,
      b.staticChainDamageMult,
      b.sourceArchetype,
      b.depth,
      b.overchargeLevel > 0,
      handleBulletKill
    );
  }

  // 4c. Cryo Chill, Freeze (DR), Frostbound & Frozen-only Shatter
  if (!b.isShrapnel) {
    const rimeAdd =
      b.rimeStacksOnHit > 0
        ? b.projectileType === 'hoarfrost' && isCrit
          ? b.rimeStacksOnHit + 1
          : b.rimeStacksOnHit
        : 0;
    const wasFrozen = (e.frozenTimer ?? 0) > 0;
    const wasFrostbound = (e.frostboundTimer ?? 0) > 0;
    const didShatter = applyRimeAndShatter(
      world,
      e,
      hitDamage,
      isCrit,
      rimeAdd,
      b.shatterBonusMult,
      b.shatterSplintersAdd,
      false,
      1,
      b.sourceArchetype,
      b.depth,
      b.triggers,
      b.angle,
      handleBulletKill,
      b.rootShotId
    );
    const didFreezeOrFrostbind =
      (!wasFrozen && (e.frozenTimer ?? 0) > 0) ||
      (!wasFrostbound && (e.frostboundTimer ?? 0) > 0);
    // Hoarfrost Needle signature: fracturing rear-cone ice splinters trigger on Freeze or Shatter
    if (
      b.rimeFractureCount > 0 &&
      b.rimeFractureDmgMult > 0 &&
      (didShatter || didFreezeOrFrostbind)
    ) {
      spawnCryoSplinters(
        world,
        e.x,
        e.y,
        b.angle,
        b.rimeFractureCount,
        Math.max(3, Math.round(hitDamage * b.rimeFractureDmgMult)),
        b.depth,
        b.sourceArchetype,
        e.id,
        0.38
      );
    }
  }

  // 4d. Corrosive status & Vitriol Ampoule caustic splash (clamp DoT seed to prevent Overcharge-folded mega-DoT cascades)
  if (!b.isShrapnel && b.corrosiveStacksOnHit > 0) {
    const statusSeedDmg = Math.min(hitDamage, Math.max(4, Math.round(b.baseDamage * 2.2)));
    // Native Blight-Wasp Alpha hornets self-prime up to 2 Corroded stacks (3 with Alkahest Catalyst for 3-stack Acid Boil); dedicated primers or Vitriol Coating push to 5!
    const maxCorrStacks =
      b.projectileType === 'blight_wasp' && b.corrosiveStacksOnHit <= 1
        ? b.corrosiveBoilMult > 0
          ? 3
          : 2
        : 5;
    applyCorrosiveStatus(
      world,
      e,
      statusSeedDmg,
      b.corrosiveStacksOnHit,
      b.corrosiveDpsMult,
      b.corrosiveTickSpeedMult,
      b.corrosiveBoilMult,
      b.sourceArchetype,
      b.depth,
      handleBulletKill,
      maxCorrStacks
    );
    if (b.corrosiveSplashRadius > 0) {
      const sRad = b.corrosiveSplashRadius;
      const splashDmg = Math.max(2, Math.round(hitDamage * 0.35));
      const corrSplashTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
      for (let i = corrSplashTargets.length - 1; i >= 0; i -= 1) {
        const other = corrSplashTargets[i];
        if (!other || other.id === e.id || other.hp <= 0) continue;
        const dx = other.x - e.x;
        const dy = other.y - e.y;
        const effR = sRad + other.radius * 0.4;
        if (dx * dx + dy * dy <= effR * effR) {
          dealEnemyDamage(world, other, splashDmg, b.sourceArchetype, b.depth, 'secondary', false, 1.45);
          other.hitFlash = 0.06;
          applyCorrosiveStatus(
            world,
            other,
            hitDamage,
            1,
            b.corrosiveDpsMult,
            b.corrosiveTickSpeedMult,
            b.corrosiveBoilMult,
            b.sourceArchetype,
            b.depth,
            handleBulletKill
          );
          if (other.hp <= 0) {
            handleBulletKill(other);
          }
        }
      }
      spawnBlastRing(world, e.x, e.y, sRad, '#84CC16', true, 'acid');
      spawnCorrosiveSplashParticles(world, e.x, e.y, 9);
      soundEngine.playAcidSizzle();
    }
  }

  // Aim vector toward struck target for reliable boss/single-target trigger delivery
  const dxAim = e.x - b.x;
  const dyAim = e.y - b.y;
  const hitAim = dxAim * dxAim + dyAim * dyAim > 4 ? Math.atan2(dyAim, dxAim) : b.angle;

  // 5. Payload Detonations (Flak, Napalm, Clockwork Sky-Mine, Magneto-Snare, or fallback splash)
  // Piercing canisters/mortars/vortexes only deploy their AoE payload on final impact (or fuse end),
  // preventing pierce modifiers from spawning overlapping AoE carpets on every pierced enemy.
  // Glacial Pincers reserve their explosionRadius strictly for their focal Clap convergence!
  let detonatedPayload = false;
  const shouldDetonatePayload =
    !b.isShrapnel &&
    b.pincerSide === 0 &&
    b.spireRadius <= 0 &&
    (b.pierce <= 0 || b.mineTriggerRadius > 0);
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
    const expSplashTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
    for (let i = expSplashTargets.length - 1; i >= 0; i -= 1) {
      const other = expSplashTargets[i];
      if (!other || other.id === e.id || other.hp <= 0) continue;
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

  // 6. Splitting Fork: spawn angled daughter rounds strictly once on first impact (depth-1 guard)
  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  if (!b.isShrapnel && b.forkCount > 0 && b.forkDepth < 1) {
    spawnForkChildren(world, b, e);
    b.forkCount = 0;
  }

  // 6b. Soul-Shard Lance Bone-Wisps on Crit or Direct Kill
  if (!b.isShrapnel && b.wispCount > 0 && (isCrit || e.hp <= 0)) {
    spawnSoulWisps(world, b, e.x, e.y, e.hp <= 0 ? e.id : -1);
  }

  // 7. Fire On-Hit & On-Crit triggers (never micro-shrapnel; Caustic Bellows caps at 2 trigger procs per plume; throttled on Depth 21+ swarm packs)
  const bellowsTriggerAllowed = b.bellowsMaxRadius <= 0 || b.bounceTriggersUsed < 2;
  if (
    !b.isShrapnel &&
    b.triggers.length > 0 &&
    bellowsTriggerAllowed &&
    shouldFireTriggerOnEnemy(world, e)
  ) {
    let firedAnyHitTrig = false;
    for (const trig of b.triggers) {
      if (trig.event === 'onHit') {
        fireTriggerPayload(world, trig, b.x, b.y, hitAim, -1, onEnemyDeath, b.rootShotId);
        firedAnyHitTrig = true;
      } else if (trig.event === 'onCrit' && isCrit) {
        fireTriggerPayload(world, trig, b.x, b.y, hitAim, -1, onEnemyDeath, b.rootShotId);
        firedAnyHitTrig = true;
      }
    }
    if (firedAnyHitTrig && b.bellowsMaxRadius > 0) {
      b.bounceTriggersUsed += 1;
    }
  }

  // Fire On-Expire once if this impact detonated a canister/mine/vortex (or consumed last pierce — except orbiting Clockwork Escort, Cryo-Spire, or sweeping Glacial Pincers!)
  const isOrbitingEscort = b.projectileType === 'orbital' && !b.orbitDetached;
  const isSpireOrPincer = b.spireRadius > 0 || b.pincerSide !== 0;
  if ((detonatedPayload || b.pierce <= 0) && !isOrbitingEscort && !isSpireOrPincer) {
    fireExpireTriggers(world, b, hitAim, -1, onEnemyDeath);
  }

  // 8. Check Direct Kill + On-Kill triggers!
  if (e.hp <= 0) {
    handleBulletKill(e);
  }
}
