/**
 * Cryo-Spire pulses and expiry, and the Glacial Pincer clap.
 */
import { soundEngine } from '../audio';
import {
  EnemyUnit,
  EngineWorldState,
  PlayerBullet,
  spawnBlastRing,
  spawnCryoShatterParticles,
} from '../engineState';
import { fireExpireTriggers, triggerBulletOnKill } from './bulletTriggers';
import { applyChargeStatus, triggerChargeDischarge, triggerStaticCoilArcs } from './chargeStatus';
import { applyCorrosiveStatus } from './corrosiveStatus';
import { applyRimeAndShatter, spawnCryoSplinters } from './cryoStatus';
import { fireTriggerPayload } from './emitCast';
import { applyConcussiveVulnBonus, dealEnemyDamage, shouldFireTriggerOnEnemy } from './enemyDamage';

export function detonateCryoSpireExpiry(
  world: EngineWorldState,
  b: PlayerBullet,
  onKill: (victim: EnemyUnit) => void
): void {
  const rad = Math.max(64, Math.round(b.spireRadius * 0.72));
  const burstDmg = Math.max(4, Math.round(b.damage * 0.6));
  let centerEnemyId = -1;
  let centerDistSq = Infinity;
  const spireExpiryTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
  for (let i = spireExpiryTargets.length - 1; i >= 0; i -= 1) {
    const other = spireExpiryTargets[i];
    if (!other || other.hp <= 0) continue;
    const dx = other.x - b.x;
    const dy = other.y - b.y;
    const distSq = dx * dx + dy * dy;
    // Prevent all 6 expiry nova shards from shotgunning point-blank into a large boss hitbox
    if (other.radius >= 28) {
      const overlapR = other.radius + 18;
      if (distSq <= overlapR * overlapR && distSq < centerDistSq) {
        centerDistSq = distSq;
        centerEnemyId = other.id;
      }
    }
    const effR = rad + other.radius * 0.45;
    if (distSq <= effR * effR) {
      dealEnemyDamage(world, other, burstDmg, b.sourceArchetype, b.depth, 'secondary', false);
      other.hitFlash = 0.08;
      applyRimeAndShatter(
        world,
        other,
        burstDmg,
        false,
        Math.max(1, b.rimeStacksOnHit),
        b.shatterBonusMult,
        b.shatterSplintersAdd,
        false,
        1,
        b.sourceArchetype,
        b.depth,
        b.triggers,
        b.angle,
        onKill
      );
      if (other.hp <= 0) onKill(other);
    }
  }
  const shardCount = Math.max(0, Math.min(8, b.spireNovaShards));
  if (shardCount > 0) {
    const shardDmg = Math.max(4, Math.round(b.damage * 0.5));
    spawnCryoSplinters(
      world,
      b.x,
      b.y,
      b.angle + Math.PI / 6,
      shardCount,
      shardDmg,
      b.depth,
      b.sourceArchetype,
      centerEnemyId
    );
  }
  spawnBlastRing(world, b.x, b.y, rad, '#67E8F9', true, 'hex');
  spawnCryoShatterParticles(world, b.x, b.y, 16);
  soundEngine.playCryoShatter();
}

export function triggerCryoSpirePulse(
  world: EngineWorldState,
  b: PlayerBullet,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const rad = Math.max(72, b.spireRadius || 112);
  const pulseBaseDmg = Math.max(3, Math.round(b.damage * 0.62));
  let hitTriggerFired = false;

  const handleSpireKill = (victim: EnemyUnit): void => {
    triggerBulletOnKill(world, b, victim, onEnemyDeath);
    onEnemyDeath(victim);
  };

  const spirePulseTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
  for (let ei = spirePulseTargets.length - 1; ei >= 0; ei -= 1) {
    const e = spirePulseTargets[ei];
    if (!e || e.hp <= 0) continue;
    const dx = e.x - b.x;
    const dy = e.y - b.y;
    const effR = rad + e.radius * 0.45;
    if (dx * dx + dy * dy > effR * effR) continue;

    let dmg = pulseBaseDmg;
    let isCrit = false;
    if (b.critChance > 0 && Math.random() < b.critChance) {
      isCrit = true;
      dmg = Math.round(dmg * b.critMult);
      soundEngine.playCritPing();
    }
    if (b.burningBonusMult > 0 && (e.igniteTimer > 0 || e.scorchedTimer > 0)) {
      dmg = Math.round(dmg * (1 + b.burningBonusMult));
    }
    if (e.sunderTimer > 0 && e.sunderBonus > 0) {
      dmg = Math.round(dmg * (1 + e.sunderBonus));
    }
    dmg = applyConcussiveVulnBonus(e, dmg, b.concussiveVulnBonus);
    const armorBonusMult = b.armorShredMult > 0 ? 1 + b.armorShredMult : 1;

    dealEnemyDamage(world, e, dmg, b.sourceArchetype, b.depth, 'secondary', true, armorBonusMult);
    e.hitFlash = Math.max(e.hitFlash, isCrit ? 0.1 : 0.06);

    applyRimeAndShatter(
      world,
      e,
      dmg,
      isCrit,
      Math.max(1, b.rimeStacksOnHit),
      b.shatterBonusMult,
      b.shatterSplintersAdd,
      false,
      1,
      b.sourceArchetype,
      b.depth,
      b.triggers,
      Math.atan2(e.y - b.y, e.x - b.x),
      handleSpireKill,
      b.rootShotId
    );

    if (b.chargeOnHit > 0 && e.hp > 0) {
      applyChargeStatus(world, e, b.chargeOnHit);
    }
    if (isCrit && e.hp > 0) {
      triggerChargeDischarge(
        world,
        e,
        dmg,
        b.sourceArchetype,
        b.depth,
        b.overchargeLevel > 0,
        handleSpireKill
      );
    }

    if (b.corrosiveStacksOnHit > 0 && e.hp > 0) {
      applyCorrosiveStatus(
        world,
        e,
        dmg,
        b.corrosiveStacksOnHit,
        b.corrosiveDpsMult,
        b.corrosiveTickSpeedMult,
        b.corrosiveBoilMult,
        b.sourceArchetype,
        b.depth,
        handleSpireKill
      );
    }

    if (b.staticChainJumps > 0 && e.hp > 0) {
      triggerStaticCoilArcs(
        world,
        e,
        dmg,
        b.staticChainJumps,
        b.staticChainRange,
        b.staticChainDamageMult,
        b.sourceArchetype,
        b.depth,
        b.overchargeLevel > 0,
        handleSpireKill
      );
    }

    if (!hitTriggerFired && b.triggers.length > 0 && shouldFireTriggerOnEnemy(world, e)) {
      hitTriggerFired = true;
      const aimA = Math.atan2(e.y - b.y, e.x - b.x);
      for (const trig of b.triggers) {
        if (trig.event === 'onHit') {
          fireTriggerPayload(world, trig, b.x, b.y, aimA, -1, onEnemyDeath, b.rootShotId);
        } else if (trig.event === 'onCrit' && isCrit) {
          fireTriggerPayload(world, trig, b.x, b.y, aimA, -1, onEnemyDeath, b.rootShotId);
        }
      }
    }

    if (e.hp <= 0) {
      handleSpireKill(e);
    }
  }

  spawnBlastRing(world, b.x, b.y, rad, '#38BDF8', true, 'hex');
  spawnCryoShatterParticles(world, b.x, b.y, 7);
}

export function detonateGlacialPincerClap(
  world: EngineWorldState,
  b: PlayerBullet,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  const rad = Math.max(48, b.explosionRadius || 56);
  // Restore full logical cast damage (each sweeping blade carries 0.42x) and apply Clap bonus (1.05x)
  const fullCastDmg = Math.round(b.baseDamage / 0.42);
  const clapBaseDmg = Math.max(6, Math.round(fullCastDmg * Math.max(0.85, b.pincerClapBonusMult || 1.05)));
  let triggerFired = false;

  const handleClapKill = (victim: EnemyUnit): void => {
    triggerBulletOnKill(world, b, victim, onEnemyDeath);
    onEnemyDeath(victim);
  };

  const pincerTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
  for (let ei = pincerTargets.length - 1; ei >= 0; ei -= 1) {
    const e = pincerTargets[ei];
    if (!e || e.hp <= 0) continue;
    const dx = e.x - b.x;
    const dy = e.y - b.y;
    const effR = rad + e.radius * 0.5;
    if (dx * dx + dy * dy > effR * effR) continue;

    let dmg = clapBaseDmg;
    let isCrit = false;
    if (b.critChance > 0 && Math.random() < b.critChance) {
      isCrit = true;
      dmg = Math.round(dmg * b.critMult);
      soundEngine.playCritPing();
    }
    if (b.burningBonusMult > 0 && (e.igniteTimer > 0 || e.scorchedTimer > 0)) {
      dmg = Math.round(dmg * (1 + b.burningBonusMult));
    }
    if (e.sunderTimer > 0 && e.sunderBonus > 0) {
      dmg = Math.round(dmg * (1 + e.sunderBonus));
    }
    dmg = applyConcussiveVulnBonus(e, dmg, b.concussiveVulnBonus);
    const armorBonusMult = b.armorShredMult > 0 ? 1 + b.armorShredMult : 1;

    dealEnemyDamage(world, e, dmg, b.sourceArchetype, b.depth, 'direct', true, armorBonusMult);
    e.hitFlash = 0.13;

    // Focal Glacial Clap Freezes a target with >=3 Chill stacks, or Shatters an already-Frozen target!
    applyRimeAndShatter(
      world,
      e,
      dmg,
      isCrit,
      Math.max(1, b.rimeStacksOnHit),
      b.shatterBonusMult,
      b.shatterSplintersAdd,
      true,
      b.pincerShatterPotency || 1.4,
      b.sourceArchetype,
      b.depth,
      b.triggers,
      b.pincerPairAngle,
      handleClapKill,
      b.rootShotId
    );
    if (b.chargeOnHit > 0 && e.hp > 0) {
      applyChargeStatus(world, e, b.chargeOnHit);
    }
    if (isCrit && e.hp > 0) {
      triggerChargeDischarge(
        world,
        e,
        dmg,
        b.sourceArchetype,
        b.depth,
        b.overchargeLevel > 0,
        handleClapKill
      );
    }

    if (b.corrosiveStacksOnHit > 0 && e.hp > 0) {
      applyCorrosiveStatus(
        world,
        e,
        dmg,
        b.corrosiveStacksOnHit,
        b.corrosiveDpsMult,
        b.corrosiveTickSpeedMult,
        b.corrosiveBoilMult,
        b.sourceArchetype,
        b.depth,
        handleClapKill
      );
    }

    if (!triggerFired && b.triggers.length > 0 && shouldFireTriggerOnEnemy(world, e)) {
      triggerFired = true;
      const aimA = b.pincerPairAngle;
      for (const trig of b.triggers) {
        if (trig.event === 'onHit') {
          fireTriggerPayload(world, trig, b.x, b.y, aimA, -1, onEnemyDeath, b.rootShotId);
        } else if (trig.event === 'onCrit' && isCrit) {
          fireTriggerPayload(world, trig, b.x, b.y, aimA, -1, onEnemyDeath, b.rootShotId);
        }
      }
    }

    if (e.hp <= 0) {
      handleClapKill(e);
    }
  }

  fireExpireTriggers(world, b, b.pincerPairAngle, -1, onEnemyDeath);
  spawnBlastRing(world, b.x, b.y, rad, '#A5F3FC', true, 'clap');
  spawnCryoShatterParticles(world, b.x, b.y, 16);
  soundEngine.playCryoShatter();
}
