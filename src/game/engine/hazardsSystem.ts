import { soundEngine } from '../audio';
import {
  ENEMY_BULLET_CAP,
  ENEMY_BULLET_RADII,
  EngineWorldState,
  formatEnemyBulletSource,
  PLAYER_HITBOX_RADIUS,
  SanctuaryZoneHazard,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnExplosionParticles,
  spawnFloatingText,
  spawnParticle,
  WORLD_H,
  WORLD_W,
} from '../engineState';

export type DamagePlayerFn = (
  rawDamage: number,
  accuracy: number,
  isHeavy: boolean,
  isBoss: boolean,
  source: string
) => void;

export function updateWebSlowZones(world: EngineWorldState, dt: number): void {
  const p = world.player;
  p.webSlowed = false;
  p.webSlowMult = 1.0;
  if (world.webSlowZones.length === 0) return;

  for (let i = world.webSlowZones.length - 1; i >= 0; i -= 1) {
    const z = world.webSlowZones[i];
    z.age += dt;
    if (z.age >= z.duration) {
      world.webSlowZones.splice(i, 1);
      continue;
    }
    if (z.age >= z.telegraphSec) {
      const dx = p.x - z.x;
      const dy = p.y - z.y;
      const r = z.radius + PLAYER_HITBOX_RADIUS * 0.6;
      if (dx * dx + dy * dy <= r * r) {
        p.webSlowed = true;
        p.webSlowMult = Math.min(p.webSlowMult, z.slowMult);
      }
    }
  }
}

export function updateEnemyBullets(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  const p = world.player;
  const playerHitR = PLAYER_HITBOX_RADIUS;

  for (let i = 0; i < ENEMY_BULLET_CAP; i += 1) {
    const b = world.enemyBullets[i];
    if (!b.active) continue;

    b.lifetime -= dt;
    if (b.waveAmp > 0 && b.waveFreq > 0) {
      b.waveAge += dt;
      const baseSpd = Math.hypot(b.baseVx, b.baseVy) || 1;
      // Unit perpendicular vector to travel direction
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
          const a = b.angle + (s / splitCount) * Math.PI * 2;
          spawnEnemyBullet(
            world,
            b.x,
            b.y,
            a,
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
        spawnBlastRing(world, b.x, b.y, 44, '#F97316', false);
        spawnExplosionParticles(world, b.x, b.y, '#FB923C', 7);
        soundEngine.playLavaBurst();
      }
      continue;
    }

    if (p.invulnTimer <= 0 && (!b.piercesPlayer || !b.hasHitPlayer)) {
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      const rr = b.radius * 0.95 + playerHitR;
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
}

export function updateLavaFissures(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.lavaFissures.length === 0) return;
  const p = world.player;

  for (let i = world.lavaFissures.length - 1; i >= 0; i -= 1) {
    const f = world.lavaFissures[i];
    f.age += dt;
    if (f.age >= f.duration) {
      world.lavaFissures.splice(i, 1);
      spawnBlastRing(world, f.x, f.y, f.radius, '#F97316', false);
      spawnExplosionParticles(world, f.x, f.y, '#FB923C', 14);
      soundEngine.playLavaBurst();
      world.shakeMagnitude = Math.max(world.shakeMagnitude, 4.5);

      if (p.invulnTimer <= 0) {
        const dx = p.x - f.x;
        const dy = p.y - f.y;
        const hitR = f.radius + PLAYER_HITBOX_RADIUS;
        if (dx * dx + dy * dy <= hitR * hitR) {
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
  }
}

export function updateRuneSeals(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.runeSeals.length === 0) return;
  const p = world.player;

  for (let i = world.runeSeals.length - 1; i >= 0; i -= 1) {
    const s = world.runeSeals[i];
    s.age += dt;

    if (s.isBoneCage) {
      // Active Bone-Cage perimeter burns if Barnaby crosses the wall outside the two 56° exit gates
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
        spawnBlastRing(world, s.x, s.y, s.radius, '#FEF3C7', false);
        spawnExplosionParticles(world, s.x, s.y, '#DC2626', 10);
      }
      continue;
    }

    // Lord Purr-dition's massive Crimson Smash AoE slam!
    if (s.isCrimsonSmash) {
      if (s.age >= s.duration) {
        world.runeSeals.splice(i, 1);
        spawnBlastRing(world, s.x, s.y, s.radius, '#DC2626', false);
        spawnBlastRing(world, s.x, s.y, s.radius * 0.62, '#FEF08A', false);
        spawnExplosionParticles(world, s.x, s.y, '#EF4444', 20);
        spawnExplosionParticles(world, s.x, s.y, '#FBBF24', 12);
        soundEngine.playAirburstPop();
        soundEngine.playLavaBurst();
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 12.0);
        world.hitstopTimer = Math.max(world.hitstopTimer, 0.045);

        // Scatter 8 slow radial embers from the impact crater
        const emberAtk = {
          damage: Math.max(6, Math.round(s.damage * 0.42)),
          accuracy: s.accuracy,
          isHeavy: false,
          isBoss: true,
        };
        for (let k = 0; k < 8; k += 1) {
          const a = (k / 8) * Math.PI * 2 + 0.2;
          spawnEnemyBullet(
            world,
            s.x + Math.cos(a) * 18,
            s.y + Math.sin(a) * 18,
            a,
            155,
            ENEMY_BULLET_RADII.hell_ember,
            'hell_ember',
            emberAtk,
            3.4,
            undefined,
            undefined,
            false,
            s.ownerKind ?? 'boss_purrdition'
          );
        }

        if (p.invulnTimer <= 0) {
          const dx = p.x - s.x;
          const dy = p.y - s.y;
          const hitR = s.radius + PLAYER_HITBOX_RADIUS;
          if (dx * dx + dy * dy <= hitR * hitR) {
            damagePlayer(
              s.damage,
              s.accuracy,
              true,
              true,
              s.ownerKind ? `${s.ownerKind}.smash` : 'crimson_smash'
            );
          }
        }
      }
      continue;
    }

    // Arch-Baroness Nyx / Abyssal Maine Coon Void Gravity Well: gentle inward pull + collapse blast
    if (s.isVoidWell) {
      const pullRadius = s.radius * 1.48;
      if (s.age >= 0.3 && s.age < s.duration) {
        const dx = s.x - p.x;
        const dy = s.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 10 && dist <= pullRadius) {
          const falloff = 1 - (dist / pullRadius) * 0.55;
          const strength = Math.min(82, s.pullStrength ?? 58);
          const pullStep = strength * falloff * dt;
          p.x = Math.max(24, Math.min(WORLD_W - 24, p.x + (dx / dist) * pullStep));
          p.y = Math.max(24, Math.min(WORLD_H - 24, p.y + (dy / dist) * pullStep));
        }

        // Subtle inward-spiraling celestial dust motes
        if (Math.random() < dt * 10) {
          const a = Math.random() * Math.PI * 2;
          const r = s.radius * (0.68 + Math.random() * 0.45);
          spawnParticle(
            world,
            s.x + Math.cos(a) * r,
            s.y + Math.sin(a) * r,
            -Math.cos(a) * 68 - Math.sin(a) * 28,
            -Math.sin(a) * 68 + Math.cos(a) * 28,
            2.1,
            0.34,
            Math.random() < 0.45 ? '#FDE68A' : '#C084FC',
            0.94
          );
        }
      }

      if (s.age >= s.duration) {
        world.runeSeals.splice(i, 1);
        spawnBlastRing(world, s.x, s.y, s.radius, '#C084FC', false);
        spawnBlastRing(world, s.x, s.y, s.radius * 0.56, '#FDE68A', false);
        spawnExplosionParticles(world, s.x, s.y, '#A855F7', 16);
        soundEngine.playVoidBlink();
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 5.5);

        if (p.invulnTimer <= 0) {
          const dx = p.x - s.x;
          const dy = p.y - s.y;
          const hitR = s.radius + PLAYER_HITBOX_RADIUS;
          if (dx * dx + dy * dy <= hitR * hitR) {
            damagePlayer(
              s.damage,
              s.accuracy,
              true,
              true,
              s.ownerKind ? `${s.ownerKind}.well` : 'void_well'
            );
          }
        }
      }
      continue;
    }

    // Standard delayed brimstone rune circle detonation
    if (s.age >= s.duration) {
      world.runeSeals.splice(i, 1);
      spawnBlastRing(world, s.x, s.y, s.radius, '#DC2626', false);
      spawnExplosionParticles(world, s.x, s.y, '#F87171', 12);
      soundEngine.playLavaBurst();
      world.shakeMagnitude = Math.max(world.shakeMagnitude, 4.0);

      if (p.invulnTimer <= 0) {
        const dx = p.x - s.x;
        const dy = p.y - s.y;
        const hitR = s.radius + PLAYER_HITBOX_RADIUS;
        if (dx * dx + dy * dy <= hitR * hitR) {
          damagePlayer(
            s.damage,
            s.accuracy,
            true,
            false,
            s.ownerKind ? `${s.ownerKind}.seal` : 'rune_seal'
          );
        }
      }
    }
  }
}

export function updateEnemyHooks(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.activeHooks.length === 0) return;
  const p = world.player;

  for (let i = world.activeHooks.length - 1; i >= 0; i -= 1) {
    const h = world.activeHooks[i];
    const owner = world.enemies.find((e) => e.id === h.ownerEnemyId && e.hp > 0);
    if (!owner) {
      world.activeHooks.splice(i, 1);
      continue;
    }

    if (h.state === 'extending') {
      const stepX = h.vx * dt;
      const stepY = h.vy * dt;
      h.x += stepX;
      h.y += stepY;
      h.traveled += Math.hypot(stepX, stepY);

      const dxP = p.x - h.x;
      const dyP = p.y - h.y;
      const latchR = 16 + PLAYER_HITBOX_RADIUS;
      if (dxP * dxP + dyP * dyP <= latchR * latchR) {
        h.state = 'pulling';
        h.pullTimer = 0.44;
        owner.hookLatched = true;
        owner.hookBurstRemaining = 0;
        if (p.invulnTimer <= 0) {
          damagePlayer(h.damage, h.accuracy, false, false, `${owner.kind}.hook`);
        }
        world.shakeMagnitude = Math.max(world.shakeMagnitude, 6.5);
        soundEngine.playCleaverSlash();
        spawnFloatingText(world, p.x, p.y - 24, 'HOOKED!', '#FCA5A5', 1.12);
        spawnExplosionParticles(world, p.x, p.y, '#FCA5A5', 10);
        continue;
      }

      if (
        h.traveled >= h.maxRange ||
        h.x < 16 ||
        h.x > WORLD_W - 16 ||
        h.y < 16 ||
        h.y > WORLD_H - 16
      ) {
        h.state = 'retracting';
      }
    } else if (h.state === 'pulling') {
      h.pullTimer -= dt;
      const dxO = owner.x - p.x;
      const dyO = owner.y - p.y;
      const distO = Math.hypot(dxO, dyO) || 1;
      const stopDist = owner.radius + 54;
      if (distO > stopDist) {
        const pullStep = Math.min(distO - stopDist, 700 * dt);
        p.x = Math.max(24, Math.min(WORLD_W - 24, p.x + (dxO / distO) * pullStep));
        p.y = Math.max(24, Math.min(WORLD_H - 24, p.y + (dyO / distO) * pullStep));
        p.vx *= 0.55;
        p.vy *= 0.55;
      }
      h.x = p.x;
      h.y = p.y;
      if (h.pullTimer <= 0 || distO <= stopDist + 4) {
        world.activeHooks.splice(i, 1);
      }
    } else {
      const dxO = owner.x - h.x;
      const dyO = owner.y - h.y;
      const distO = Math.hypot(dxO, dyO) || 1;
      const retractStep = 1120 * dt;
      if (distO <= owner.radius + 14 || distO <= retractStep) {
        world.activeHooks.splice(i, 1);
      } else {
        h.x += (dxO / distO) * retractStep;
        h.y += (dyO / distO) * retractStep;
      }
    }
  }
}

export function updateBossBeams(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.bossBeams.length === 0) return;
  const p = world.player;

  for (let i = world.bossBeams.length - 1; i >= 0; i -= 1) {
    const beam = world.bossBeams[i];
    const owner = world.enemies.find((e) => e.id === beam.ownerEnemyId && e.hp > 0);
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

    const dxB = Math.cos(beam.angle);
    const dyB = Math.sin(beam.angle);

    // Ambient plasma/magma sparks shedding along the live beam
    if (Math.random() < dt * 28) {
      const dist = 36 + Math.random() * Math.min(beam.length - 40, 620);
      const side = (Math.random() - 0.5) * 2 * beam.halfWidth;
      const sx = beam.x + dxB * dist - dyB * side;
      const sy = beam.y + dyB * dist + dxB * side;
      spawnParticle(
        world,
        sx,
        sy,
        dxB * 140 + (Math.random() - 0.5) * 90,
        dyB * 140 + (Math.random() - 0.5) * 90,
        beam.style === 'magma_furnace' ? 3.2 : 2.6,
        0.22,
        beam.style === 'magma_furnace'
          ? '#FEF08A'
          : beam.style === 'void_astrolabe'
            ? Math.random() < 0.5
              ? '#FDE68A'
              : '#DDD6FE'
            : '#FCA5A5',
        0.92,
        'spark'
      );
    }

    // Smoothly ramp active collision width in during first 0.08s and out during final 0.08s
    const fadeIn = Math.min(1, beam.age / 0.08);
    const fadeOut = Math.min(1, (beam.duration - beam.age) / 0.08);
    const widthScale = Math.min(fadeIn, fadeOut);
    if (widthScale < 0.45 || p.invulnTimer > 0) continue;

    // Exact point-to-segment distance from Barnaby's core to beam centerline
    const relX = p.x - beam.x;
    const relY = p.y - beam.y;
    const proj = Math.max(0, Math.min(beam.length, relX * dxB + relY * dyB));
    const closestX = beam.x + dxB * proj;
    const closestY = beam.y + dyB * proj;
    const distSq = (p.x - closestX) * (p.x - closestX) + (p.y - closestY) * (p.y - closestY);
    const hitR = beam.halfWidth * 0.88 * widthScale + PLAYER_HITBOX_RADIUS;

    if (distSq <= hitR * hitR) {
      damagePlayer(beam.damage, beam.accuracy, true, true, `${owner.kind}.beam`);
    }
  }
}

/**
 * Resolves Volatile Elites Bounty mutator death blasts (0.85s crimson telegraph -> AoE ring).
 */
export function updateVolatileBlasts(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.volatileBlasts.length === 0) return;
  const p = world.player;

  for (let i = world.volatileBlasts.length - 1; i >= 0; i -= 1) {
    const v = world.volatileBlasts[i];
    v.age += dt;
    if (v.age >= v.duration) {
      world.volatileBlasts.splice(i, 1);
      spawnBlastRing(world, v.x, v.y, v.radius, '#EF4444', false);
      spawnExplosionParticles(world, v.x, v.y, '#FCA5A5', 16);
      soundEngine.playAirburstPop();
      world.shakeMagnitude = Math.max(world.shakeMagnitude, 5.5);

      if (p.invulnTimer <= 0) {
        const dx = p.x - v.x;
        const dy = p.y - v.y;
        const hitR = v.radius + PLAYER_HITBOX_RADIUS;
        if (dx * dx + dy * dy <= hitR * hitR) {
          damagePlayer(v.damage, v.accuracy, true, false, 'volatile_elite');
        }
      }
    }
  }
}

export function isPointInSanctuary(
  z: SanctuaryZoneHazard,
  px: number,
  py: number
): boolean {
  const dx = px - z.x;
  const dy = py - z.y;
  const dist = Math.hypot(dx, dy);
  if (z.kind === 'ring') {
    return dist <= z.radius + PLAYER_HITBOX_RADIUS * 0.5;
  }
  // Rotating safe sector anchored to Nyx (outside her core hull)
  if (dist < z.innerExclusionRadius) return false;
  const ang = Math.atan2(dy, dx);
  let diff = ang - z.sectorAngle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) <= z.sectorHalfAngle + 0.04;
}

/**
 * Updates Arch-Baroness Nyx's Phase-Transition Sanctuary Zones (Safe Ring & Rotating Safe Sector).
 * During telegraphSec, the safe pocket locks in visually so Barnaby can fly inside; afterward,
 * periodic Eclipse pulses strike any airspace outside the Sanctuary.
 */
export function updateSanctuaryZones(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.sanctuaryZones.length === 0) return;
  const p = world.player;

  for (let i = world.sanctuaryZones.length - 1; i >= 0; i -= 1) {
    const z = world.sanctuaryZones[i];
    const owner = world.enemies.find((e) => e.id === z.ownerEnemyId && e.hp > 0);
    if (!owner) {
      world.sanctuaryZones.splice(i, 1);
      continue;
    }

    z.age += dt;
    if (z.age >= z.duration) {
      world.sanctuaryZones.splice(i, 1);
      continue;
    }

    if (z.kind === 'sector') {
      z.x = owner.x;
      z.y = owner.y;
      if (z.age >= z.telegraphSec * 0.65) {
        z.sectorAngle += z.rotationSpeed * dt;
      }
    }

    // Ambient golden sanctuary motes inside the safe pocket
    if (Math.random() < dt * 16) {
      if (z.kind === 'ring') {
        const a = Math.random() * Math.PI * 2;
        const r = z.radius * (0.88 + Math.random() * 0.14);
        spawnParticle(
          world,
          z.x + Math.cos(a) * r,
          z.y + Math.sin(a) * r,
          -Math.cos(a) * 18,
          -Math.sin(a) * 18 - 10,
          2.2,
          0.32,
          '#6EE7B7',
          0.9,
          'spark'
        );
      } else {
        const a = z.sectorAngle + (Math.random() - 0.5) * z.sectorHalfAngle * 1.9;
        const r = z.innerExclusionRadius + 45 + Math.random() * 440;
        spawnParticle(
          world,
          z.x + Math.cos(a) * r,
          z.y + Math.sin(a) * r,
          (Math.random() - 0.5) * 20,
          -18,
          2.2,
          0.3,
          '#6EE7B7',
          0.9,
          'spark'
        );
      }
    }

    if (z.age < z.telegraphSec) continue;

    z.pulseAccum += dt;
    if (z.pulseAccum >= z.pulseInterval) {
      z.pulseAccum -= z.pulseInterval;
      world.shakeMagnitude = Math.max(world.shakeMagnitude, 4.2);
      if (p.invulnTimer <= 0 && !isPointInSanctuary(z, p.x, p.y)) {
        const src = `${z.ownerKind ?? owner.kind}.sanctuary`;
        damagePlayer(z.damage, z.accuracy, true, true, src);
        spawnBlastRing(world, p.x, p.y, 46, '#C084FC', false);
      }
    }
  }
}

/**
 * Updates Leviathan-Cat Charybdis's Abyssal Lantern Lure & Notched Ring-Gate hazards.
 * During telegraphSec, applies a gentle radial tug (zero movement slow) and emits bioluminescent
 * sparks; on completion, emits a crisp expanding ring of amber-teal star orbs with a guaranteed 42° safe gap.
 */
export function updateMawLanterns(world: EngineWorldState, dt: number): void {
  if (world.mawLanterns.length === 0) return;
  const p = world.player;

  for (let i = world.mawLanterns.length - 1; i >= 0; i -= 1) {
    const l = world.mawLanterns[i];
    l.age += dt;

    // Gentle radial angler-lure tug (capped strictly at 46 px/s, zero movement slow)
    if (l.age >= 0.18 && l.age < l.telegraphSec) {
      const dx = l.x - p.x;
      const dy = l.y - p.y;
      const dist = Math.hypot(dx, dy);
      const lureRadius = l.radius * 2.15;
      if (dist > 18 && dist <= lureRadius) {
        const falloff = 1 - (dist / lureRadius) * 0.6;
        const pull = Math.min(46, l.pullStrength) * falloff * dt;
        p.x = Math.max(24, Math.min(WORLD_W - 24, p.x + (dx / dist) * pull));
        p.y = Math.max(24, Math.min(WORLD_H - 24, p.y + (dy / dist) * pull));
      }

      if (Math.random() < dt * 12) {
        const a = Math.random() * Math.PI * 2;
        const r = l.radius * (0.45 + Math.random() * 0.65);
        spawnParticle(
          world,
          l.x + Math.cos(a) * r,
          l.y + Math.sin(a) * r,
          -Math.cos(a) * 42,
          -Math.sin(a) * 42,
          2.3,
          0.32,
          Math.random() < 0.5 ? '#2DD4BF' : '#FDE68A',
          0.93,
          'spark'
        );
      }
    }

    if (l.age >= l.telegraphSec) {
      world.mawLanterns.splice(i, 1);
      spawnBlastRing(world, l.x, l.y, l.radius * 1.15, '#2DD4BF', false);
      spawnExplosionParticles(world, l.x, l.y, '#FDE68A', 14);
      soundEngine.playMawSonarPing();

      const atk = {
        damage: l.damage,
        accuracy: l.accuracy,
        isHeavy: false,
        isBoss: true,
      };
      const count = Math.max(12, l.ringBulletCount);
      for (let k = 0; k < count; k += 1) {
        const a = (k / count) * Math.PI * 2;
        let diff = a - l.gapAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        // Preserve a wide, honest navigable gate gap!
        if (Math.abs(diff) <= l.gapHalfAngle) continue;

        spawnEnemyBullet(
          world,
          l.x + Math.cos(a) * 16,
          l.y + Math.sin(a) * 16,
          a,
          l.ringBulletSpeed,
          ENEMY_BULLET_RADII.void_star,
          'void_star',
          atk,
          5.6,
          undefined,
          undefined,
          false,
          'boss_maw_leviathan'
        );
      }
    }
  }
}

/**
 * Updates Leviathan-Cat Charybdis's Lateral Maw Jaw-Snap Cross-Barrage telegraph rails.
 * After a clear 0.95s horizontal corridor lock, twin staggered fang salvos fire inward from left & right flanks.
 */
export function updateMawJawRails(world: EngineWorldState, dt: number): void {
  if (world.mawJawRails.length === 0) return;

  for (let i = world.mawJawRails.length - 1; i >= 0; i -= 1) {
    const rail = world.mawJawRails[i];
    rail.age += dt;
    if (rail.age >= rail.telegraphSec) {
      world.mawJawRails.splice(i, 1);
      soundEngine.playCleaverSlash();
      world.shakeMagnitude = Math.max(world.shakeMagnitude, 4.8);

      const atk = {
        damage: rail.damage,
        accuracy: rail.accuracy,
        isHeavy: true,
        isBoss: true,
      };
      const count = Math.max(3, rail.fangCountPerSide);
      const span = Math.max(48, rail.halfHeight * 1.75);

      for (let s = 0; s < count; s += 1) {
        const frac = count > 1 ? s / (count - 1) - 0.5 : 0;
        // Left flank fires right (angle 0) along upper-interlocking teeth
        const leftY = Math.max(
          42,
          Math.min(WORLD_H - 42, rail.y + frac * span - rail.laneShiftY)
        );
        // Right flank fires left (angle PI) along staggered lower-interlocking teeth
        const rightY = Math.max(
          42,
          Math.min(WORLD_H - 42, rail.y + frac * span + rail.laneShiftY)
        );

        spawnEnemyBullet(
          world,
          18,
          leftY,
          0,
          rail.fangSpeed,
          ENEMY_BULLET_RADII.void_lance,
          'void_lance',
          atk,
          6.0,
          undefined,
          undefined,
          false,
          'boss_maw_leviathan'
        );
        spawnEnemyBullet(
          world,
          WORLD_W - 18,
          rightY,
          Math.PI,
          rail.fangSpeed,
          ENEMY_BULLET_RADII.void_lance,
          'void_lance',
          atk,
          6.0,
          undefined,
          undefined,
          false,
          'boss_maw_leviathan'
        );
      }

      spawnExplosionParticles(world, 28, rail.y, '#2DD4BF', 8);
      spawnExplosionParticles(world, WORLD_W - 28, rail.y, '#2DD4BF', 8);
    }
  }
}

