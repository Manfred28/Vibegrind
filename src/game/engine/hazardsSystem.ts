import { soundEngine } from '../audio';
import {
  distToPlayerHitbox,
  ENEMY_BULLET_CAP,
  ENEMY_BULLET_RADII,
  EngineWorldState,
  formatEnemyBulletSource,
  hasActiveBountyMutator,
  PLAYER_HITBOX_RADIUS,
  PLAYER_SKIM_MARGIN,
  SanctuaryZoneHazard,
  segmentHitsPlayerHitbox,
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
    if (b.chaffImmuneTimer > 0) {
      b.chaffImmuneTimer = Math.max(0, b.chaffImmuneTimer - dt);
    }
    // Velocity-Ramping Solar Sickle: glides slow, brakes briefly, then curves sharply at high speed!
    if (b.sickleBrakeAt !== undefined && b.sickleBrakeAt > 0) {
      b.waveAge += dt;
      if (!b.sickleCurved) {
        const brakeStart = Math.max(0.08, b.sickleBrakeAt - 0.2);
        if (b.waveAge >= b.sickleBrakeAt) {
          b.sickleCurved = true;
          const nextAng = b.angle + (b.sickleCurveRad ?? 0.72);
          const accelSpd = b.sickleAccelSpeed ?? 292;
          b.angle = nextAng;
          b.vx = Math.cos(nextAng) * accelSpd;
          b.vy = Math.sin(nextAng) * accelSpd;
          spawnExplosionParticles(world, b.x, b.y, '#FEF08A', 4);
        } else if (b.waveAge >= brakeStart) {
          const brakeFrac = (b.waveAge - brakeStart) / Math.max(0.05, b.sickleBrakeAt - brakeStart);
          const damp = Math.max(0.24, 1 - brakeFrac * 0.72);
          b.vx = b.baseVx * damp;
          b.vy = b.baseVy * damp;
        }
      }
    } else if (b.waveAmp > 0 && b.waveFreq > 0) {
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

    // Wall-Ricochet Sun-Discs & Ricochet Airspace Bounty heavy shell rebounds
    const bounds = world.arenaBounds;
    if (b.bouncesRemaining && b.bouncesRemaining > 0) {
      const pad = Math.max(12, b.radius + 4);
      let bouncedWall = false;
      if (b.x <= bounds.minX + pad && b.vx < 0) {
        b.x = bounds.minX + pad;
        b.vx = -b.vx;
        bouncedWall = true;
      } else if (b.x >= bounds.maxX - pad && b.vx > 0) {
        b.x = bounds.maxX - pad;
        b.vx = -b.vx;
        bouncedWall = true;
      }
      if (b.y <= bounds.minY + pad && b.vy < 0) {
        b.y = bounds.minY + pad;
        b.vy = -b.vy;
        bouncedWall = true;
      } else if (b.y >= bounds.maxY - pad && b.vy > 0) {
        b.y = bounds.maxY - pad;
        b.vy = -b.vy;
        bouncedWall = true;
      }
      if (bouncedWall) {
        b.bouncesRemaining -= 1;
        // Subtle bank nudge toward Barnaby's altitude so wall-rebounds stay tactically relevant (clamped ±0.34 rad)
        const spd = Math.max(180, Math.hypot(b.vx, b.vy) * 1.05);
        let reflAng = Math.atan2(b.vy, b.vx);
        const toPlayer = Math.atan2(p.y - b.y, p.x - b.x);
        let diff = toPlayer - reflAng;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        reflAng += Math.max(-0.34, Math.min(0.34, diff * 0.4));
        b.angle = reflAng;
        b.vx = Math.cos(reflAng) * spd;
        b.vy = Math.sin(reflAng) * spd;
        b.baseVx = b.vx;
        b.baseVy = b.vy;
        spawnBlastRing(world, b.x, b.y, 26, '#FEF08A', false);
        spawnExplosionParticles(world, b.x, b.y, '#F5B041', 5);
        soundEngine.playSunDiscRicochet();
      }
    }

    const expiredByFuse = b.lifetime <= 0;
    const margin = Math.max(30, b.radius + 24);
    const outOfBounds =
      b.x < bounds.minX - margin ||
      b.x > bounds.maxX + margin ||
      b.y < bounds.minY - margin ||
      b.y > bounds.maxY + margin;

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
      const hitRadiusScale = b.radius >= 60 ? 0.95 : 0.88;
      const hitDist = distToPlayerHitbox(p, b.x, b.y);
      if (hitDist > b.radius * hitRadiusScale) {
        // Cosmetic near-miss: the bullet is crossing the painted wings but not the hitbox.
        if (!b.skimmed && b.radius < 60 && hitDist <= b.radius * hitRadiusScale + PLAYER_SKIM_MARGIN) {
          b.skimmed = true;
          spawnSkimFeedback(world, b.x, b.y, b.vx, b.vy);
        }
      } else {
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

/**
 * Near-miss "skim": a small brass spark streak where the bullet grazed the wing, plus a brief
 * wing flutter on Barnaby and a very quiet whff. Explains the overlap without adding a mechanic.
 */
function spawnSkimFeedback(
  world: EngineWorldState,
  bx: number,
  by: number,
  bvx: number,
  bvy: number
): void {
  const p = world.player;
  const toB = Math.atan2(by - p.y, bx - p.x);
  const sx = p.x + Math.cos(toB) * 18;
  const sy = p.y + Math.sin(toB) * 18;
  const spd = Math.hypot(bvx, bvy) || 1;
  const ux = bvx / spd;
  const uy = bvy / spd;
  for (let k = 0; k < 3; k += 1) {
    spawnParticle(
      world,
      sx,
      sy,
      ux * (90 + k * 40) + (Math.random() - 0.5) * 40,
      uy * (90 + k * 40) + (Math.random() - 0.5) * 40,
      1.9 - k * 0.3,
      0.18,
      k === 0 ? '#FFFBEB' : '#FDE68A',
      0.86,
      'spark'
    );
  }
  p.skimFlutterTimer = 0.12;
  p.skimFlutterSide = Math.sin(toB - p.aimAngle) >= 0 ? 1 : -1;
  soundEngine.playSkim();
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

      if (p.invulnTimer <= 0 && distToPlayerHitbox(p, f.x, f.y) <= f.radius) {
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
      if (s.gateRotSpeed) {
        s.gateAngle = (s.gateAngle ?? 0) + s.gateRotSpeed * dt;
      }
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

        if (p.invulnTimer <= 0 && distToPlayerHitbox(p, s.x, s.y) <= s.radius) {
          damagePlayer(
            s.damage,
            s.accuracy,
            true,
            true,
            s.ownerKind ? `${s.ownerKind}.smash` : 'crimson_smash'
          );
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
          const strength = Math.min(135, s.pullStrength ?? 58);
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

        if (p.invulnTimer <= 0 && distToPlayerHitbox(p, s.x, s.y) <= s.radius) {
          damagePlayer(
            s.damage,
            s.accuracy,
            true,
            true,
            s.ownerKind ? `${s.ownerKind}.well` : 'void_well'
          );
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

      if (p.invulnTimer <= 0 && distToPlayerHitbox(p, s.x, s.y) <= s.radius) {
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

      if (distToPlayerHitbox(p, h.x, h.y) <= 11) {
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

    // Exact segment distance from beam centerline to Barnaby's fuselage core and wings
    const endX = beam.x + dxB * beam.length;
    const endY = beam.y + dyB * beam.length;
    if (segmentHitsPlayerHitbox(p, beam.x, beam.y, endX, endY, beam.halfWidth * 0.88 * widthScale)) {
      damagePlayer(beam.damage, beam.accuracy, true, true, `${owner.kind}.beam`);
    }
  }
}

/**
 * Resolves Volatile Elites Bounty mutator death blasts (crimson telegraph -> AoE ring + radial ember volley).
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

      if (p.invulnTimer <= 0 && distToPlayerHitbox(p, v.x, v.y) <= v.radius) {
        damagePlayer(v.damage, v.accuracy, true, false, 'volatile_elite');
      }

      const shrapnelCount = v.shrapnelCount ?? 0;
      if (shrapnelCount > 0) {
        const baseAngle = v.shrapnelAngleOffset ?? 0;
        const speed = v.shrapnelSpeed ?? 225;
        const shrapnelDamage = Math.max(1, v.shrapnelDamage ?? Math.round(v.damage * 0.72));
        for (let s = 0; s < shrapnelCount; s += 1) {
          const ang = baseAngle + (s / shrapnelCount) * Math.PI * 2;
          spawnEnemyBullet(
            world,
            v.x,
            v.y,
            ang,
            speed,
            ENEMY_BULLET_RADII.hell_ember,
            'hell_ember',
            { damage: shrapnelDamage, accuracy: v.accuracy, isHeavy: false, isBoss: false },
            4.2,
            undefined,
            undefined,
            false,
            undefined
          );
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
      if (z.age >= z.telegraphSec) {
        z.sectorAngle += z.rotationSpeed * dt;
      }
    }

    // Ambient golden sanctuary motes inside the safe pocket
    if (Math.random() < dt * 18) {
      if (z.kind === 'ring') {
        const a = Math.random() * Math.PI * 2;
        const r = z.radius * (0.76 + Math.random() * 0.24);
        spawnParticle(
          world,
          z.x + Math.cos(a) * r,
          z.y + Math.sin(a) * r,
          -Math.cos(a) * 18,
          -Math.sin(a) * 18 - 14,
          2.3,
          0.36,
          Math.random() < 0.35 ? '#FDE68A' : '#6EE7B7',
          0.92,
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
          2.3,
          0.34,
          Math.random() < 0.35 ? '#FDE68A' : '#6EE7B7',
          0.92,
          'spark'
        );
      }
    }

    if (z.age < z.telegraphSec) continue;

    // Ambient crackling void embers outside the safe zone while Eclipse AoE is active
    if (Math.random() < dt * 24) {
      const bounds = world.arenaBounds;
      const vx = bounds.minX + Math.random() * (bounds.maxX - bounds.minX);
      const vy = bounds.minY + Math.random() * (bounds.maxY - bounds.minY);
      if (!isPointInSanctuary(z, vx, vy)) {
        const ang = Math.atan2(vy - owner.y, vx - owner.x);
        spawnParticle(
          world,
          vx,
          vy,
          Math.cos(ang) * 75,
          Math.sin(ang) * 75,
          2.6,
          0.32,
          Math.random() < 0.4 ? '#F472B6' : '#C084FC',
          0.9,
          'spark'
        );
      }
    }

    z.pulseAccum += dt;
    if (z.pulseAccum >= z.pulseInterval) {
      z.pulseAccum -= z.pulseInterval;
      world.shakeMagnitude = Math.max(world.shakeMagnitude, 6.2);
      spawnBlastRing(world, owner.x, owner.y, 260, '#C084FC', false);
      if (p.invulnTimer <= 0 && !isPointInSanctuary(z, p.x, p.y)) {
        const src = `${z.ownerKind ?? owner.kind}.sanctuary`;
        damagePlayer(z.damage, z.accuracy, true, true, src);
        spawnBlastRing(world, p.x, p.y, 58, '#E879F9', false);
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
  const bounds = world.arenaBounds;

  for (let i = world.mawLanterns.length - 1; i >= 0; i -= 1) {
    const l = world.mawLanterns[i];
    l.age += dt;
    // M-20+ Abyssal Twin-Lure mutation: rotate the 42° safe notch during early telegraph, then lock cleanly before burst
    if (l.gapRotSpeed && l.age < l.telegraphSec * 0.72) {
      l.gapAngle += l.gapRotSpeed * dt;
    }

    // Gentle radial angler-lure tug (capped strictly at 46 px/s, zero movement slow)
    if (l.age >= 0.18 && l.age < l.telegraphSec) {
      const dx = l.x - p.x;
      const dy = l.y - p.y;
      const dist = Math.hypot(dx, dy);
      const lureRadius = l.radius * 2.15;
      if (dist > 18 && dist <= lureRadius) {
        const falloff = 1 - (dist / lureRadius) * 0.6;
        const pull = Math.min(46, l.pullStrength) * falloff * dt;
        p.x = Math.max(bounds.minX + 24, Math.min(bounds.maxX - 24, p.x + (dx / dist) * pull));
        p.y = Math.max(bounds.minY + 24, Math.min(bounds.maxY - 24, p.y + (dy / dist) * pull));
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
 * Updates Leviathan-Cat Charybdis's Lateral or Vertical Maw Jaw-Snap Cross-Barrage telegraph rails.
 * Supports both horizontal flank snaps and M-15+ Trench Undertow vertical top/bottom snaps.
 */
export function updateMawJawRails(world: EngineWorldState, dt: number): void {
  if (world.mawJawRails.length === 0) return;
  const bounds = world.arenaBounds;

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

      if (rail.axis === 'vertical') {
        const cx = rail.x ?? WORLD_W * 0.5;
        for (let s = 0; s < count; s += 1) {
          const frac = count > 1 ? s / (count - 1) - 0.5 : 0;
          const topX = Math.max(
            bounds.minX + 24,
            Math.min(bounds.maxX - 24, cx + frac * span - rail.laneShiftY)
          );
          const botX = Math.max(
            bounds.minX + 24,
            Math.min(bounds.maxX - 24, cx + frac * span + rail.laneShiftY)
          );
          spawnEnemyBullet(
            world,
            topX,
            bounds.minY + 18,
            Math.PI * 0.5,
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
            botX,
            bounds.maxY - 18,
            -Math.PI * 0.5,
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
        spawnExplosionParticles(world, cx, bounds.minY + 28, '#2DD4BF', 8);
        spawnExplosionParticles(world, cx, bounds.maxY - 28, '#2DD4BF', 8);
      } else {
        for (let s = 0; s < count; s += 1) {
          const frac = count > 1 ? s / (count - 1) - 0.5 : 0;
          const leftY = Math.max(
            bounds.minY + 24,
            Math.min(bounds.maxY - 14, rail.y + frac * span - rail.laneShiftY)
          );
          const rightY = Math.max(
            bounds.minY + 24,
            Math.min(bounds.maxY - 14, rail.y + frac * span + rail.laneShiftY)
          );

          spawnEnemyBullet(
            world,
            bounds.minX + 18,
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
            bounds.maxX - 18,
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

        spawnExplosionParticles(world, bounds.minX + 28, rail.y, '#2DD4BF', 8);
        spawnExplosionParticles(world, bounds.maxX - 28, rail.y, '#2DD4BF', 8);
      }
    }
  }
}

/**
 * Updates Eternal Light Delayed Prism Tripwire Lattices (Choir-Hawk Ragdoll & Arch-Seraph Solarius).
 * Locks twin brass anchor pylons for `telegraphSec`, then ignites a radiant stained-glass beam for `activeSec`.
 */
export function updatePrismTripwires(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.prismTripwires.length === 0) return;
  const p = world.player;

  for (let i = world.prismTripwires.length - 1; i >= 0; i -= 1) {
    const w = world.prismTripwires[i];
    const prevAge = w.age;
    w.age += dt;
    const totalDur = w.telegraphSec + w.activeSec;

    if (prevAge < w.telegraphSec && w.age >= w.telegraphSec) {
      soundEngine.playPrismLock();
      spawnExplosionParticles(world, w.x1, w.y1, '#FEF08A', 5);
      spawnExplosionParticles(world, w.x2, w.y2, '#FEF08A', 5);
    }

    if (w.age >= totalDur) {
      world.prismTripwires.splice(i, 1);
      continue;
    }

    if (w.age >= w.telegraphSec && p.invulnTimer <= 0) {
      const segDx = w.x2 - w.x1;
      const segDy = w.y2 - w.y1;
      const lenSq = segDx * segDx + segDy * segDy;
      if (lenSq > 1) {
        const t = Math.max(
          0,
          Math.min(1, ((p.x - w.x1) * segDx + (p.y - w.y1) * segDy) / lenSq)
        );
        const cx = w.x1 + segDx * t;
        const cy = w.y1 + segDy * t;
        const hitR = w.halfWidth + PLAYER_HITBOX_RADIUS;
        const dSq = (p.x - cx) * (p.x - cx) + (p.y - cy) * (p.y - cy);
        if (dSq <= hitR * hitR) {
          damagePlayer(
            w.damage,
            w.accuracy,
            Boolean(w.isBoss),
            Boolean(w.isBoss),
            `${w.ownerKind ?? 'light_seraph_ragdoll'}.tripwire`
          );
        }
      }
    }
  }
}

/**
 * Updates Expanding Notched Halo-Mines (Oracle Birman & Arch-Seraph Solarius).
 * Expands a golden cathedral halo ring outward while maintaining a wide, readable breach notch
 * (`gapAngle ± gapHalfAngle`) that Barnaby can thread cleanly.
 */
export function updateHaloMines(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.haloMines.length === 0) return;
  const p = world.player;

  for (let i = world.haloMines.length - 1; i >= 0; i -= 1) {
    const m = world.haloMines[i];
    const prevAge = m.age;
    m.age += dt;

    if (prevAge < m.telegraphSec && m.age >= m.telegraphSec) {
      soundEngine.playHaloMineChime();
      spawnBlastRing(world, m.x, m.y, m.currentRadius + 16, '#F5B041', false);
    }

    if (m.age >= m.telegraphSec) {
      m.currentRadius += m.expandSpeed * dt;
      if (p.invulnTimer <= 0) {
        const dx = p.x - m.x;
        const dy = p.y - m.y;
        const dist = Math.hypot(dx, dy);
        const inCenterSafe = (m.centerSafeRadius ?? 0) > 0 && dist <= (m.centerSafeRadius ?? 0);
        if (!inCenterSafe && Math.abs(dist - m.currentRadius) <= m.ringThickness * 0.5 + PLAYER_HITBOX_RADIUS) {
          const ang = Math.atan2(dy, dx);
          let diff = ang - m.gapAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) > m.gapHalfAngle) {
            damagePlayer(
              m.damage,
              m.accuracy,
              false,
              Boolean(m.isBoss),
              `${m.ownerKind ?? 'light_oracle_birman'}.halo_mine`
            );
          }
        }
      }
    }

    if (m.currentRadius >= m.maxRadius) {
      world.haloMines.splice(i, 1);
    }
  }
}

/**
 * Updates Arch-Seraph Solarius's Stained-Glass Refractor Prism Pylons.
 * Locks brass cathedral relays into airspace, then refracts aimed prism lances across the player's lane!
 */
export function updatePrismPylons(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.prismPylons.length === 0) return;
  const p = world.player;

  for (let i = world.prismPylons.length - 1; i >= 0; i -= 1) {
    const py = world.prismPylons[i];
    const ownerAlive = world.enemies.some((e) => e.id === py.ownerEnemyId && e.hp > 0);
    if (!ownerAlive) {
      world.prismPylons.splice(i, 1);
      continue;
    }

    py.age += dt;
    if (!py.fired && py.age >= py.telegraphSec) {
      py.fired = true;
      soundEngine.playPrismLock();
      spawnBlastRing(world, py.x, py.y, 44, '#FEF08A', false);
      spawnExplosionParticles(world, py.x, py.y, '#F5B041', 10);

      // Emit a crisp refracted lance + angled flank refraction from the relay
      const atk = {
        damage: Math.max(8, Math.round(py.damage * 0.72)),
        accuracy: py.accuracy,
        isHeavy: false,
        isBoss: true,
      };
      for (const offset of [-0.24, 0, 0.24]) {
        const a = py.aimAngle + offset;
        spawnEnemyBullet(
          world,
          py.x + Math.cos(a) * 14,
          py.y + Math.sin(a) * 14,
          a,
          248,
          ENEMY_BULLET_RADII.prism_lance,
          'prism_lance',
          atk,
          4.8,
          undefined,
          undefined,
          false,
          'boss_solarius_light'
        );
      }
    }

    // Brief live refracted ray collision along the pylon's locked aim corridor during [telegraphSec, telegraphSec + 0.34s]
    if (
      py.age >= py.telegraphSec &&
      py.age <= py.telegraphSec + 0.34 &&
      p.invulnTimer <= 0
    ) {
      const dxB = Math.cos(py.aimAngle);
      const dyB = Math.sin(py.aimAngle);
      const relX = p.x - py.x;
      const relY = p.y - py.y;
      const proj = Math.max(0, Math.min(920, relX * dxB + relY * dyB));
      const cx = py.x + dxB * proj;
      const cy = py.y + dyB * proj;
      const hitR = 9 + PLAYER_HITBOX_RADIUS;
      if ((p.x - cx) * (p.x - cx) + (p.y - cy) * (p.y - cy) <= hitR * hitR) {
        damagePlayer(
          py.damage,
          py.accuracy,
          true,
          true,
          'boss_solarius_light.prism_relay'
        );
      }
    }

    if (py.age >= py.duration) {
      world.prismPylons.splice(i, 1);
    }
  }
}

/**
 * Updates Arch-Seraph Solarius's Phase 3 Crown of Dawn Solar Astrolabe Sundials.
 * Rotates a gilded brass compass reticle during early telegraph, locks cleanly before ignition
 * so safe wedges are unmistakably readable, then fires radial solar spokes along exact line segments.
 */
export function updateSolarSundials(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.solarSundials.length === 0) return;
  const p = world.player;

  for (let i = world.solarSundials.length - 1; i >= 0; i -= 1) {
    const sd = world.solarSundials[i];
    const ownerAlive = world.enemies.some((e) => e.id === sd.ownerEnemyId && e.hp > 0);
    if (!ownerAlive) {
      world.solarSundials.splice(i, 1);
      continue;
    }

    const prevAge = sd.age;
    sd.age += dt;
    const totalDur = sd.telegraphSec + sd.activeSec;

    // Spin into alignment during the first 68% of telegraph, then lock dead-still for fair dodge reads
    if (sd.age < sd.telegraphSec * 0.68) {
      sd.baseAngle += sd.rotationSpeed * dt;
    }

    if (prevAge < sd.telegraphSec && sd.age >= sd.telegraphSec) {
      sd.fired = true;
      soundEngine.playPrismLock();
      spawnBlastRing(world, sd.x, sd.y, 58, '#FEF08A', false);
      spawnExplosionParticles(world, sd.x, sd.y, '#F5B041', 12);
    }

    if (sd.age >= totalDur) {
      world.solarSundials.splice(i, 1);
      continue;
    }

    if (sd.age >= sd.telegraphSec && p.invulnTimer <= 0) {
      const hitR = sd.halfWidth + PLAYER_HITBOX_RADIUS;
      const hitRSq = hitR * hitR;
      const relX = p.x - sd.x;
      const relY = p.y - sd.y;
      const count = Math.max(2, sd.spokeCount);
      for (let k = 0; k < count; k += 1) {
        const ang = sd.baseAngle + (k / count) * Math.PI * 2;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        const proj = Math.max(0, Math.min(sd.spokeLength, relX * dx + relY * dy));
        const cx = sd.x + dx * proj;
        const cy = sd.y + dy * proj;
        const dSq = (p.x - cx) * (p.x - cx) + (p.y - cy) * (p.y - cy);
        if (dSq <= hitRSq) {
          damagePlayer(
            sd.damage,
            sd.accuracy,
            true,
            Boolean(sd.isBoss ?? true),
            'boss_solarius_light.solar_sundial'
          );
          break;
        }
      }
    }
  }
}

// ==================== DEEP FINAL MAW & ENDGAME BOUNTY NEW HAZARDS ====================

/**
 * Updates Deep Final Maw (M-11+) Vortex Drift & Sunken Arachne whirlpools.
 * Gently curves Barnaby's flight path and bends slow enemy projectiles tangentially.
 */
export function updateMawVortexes(world: EngineWorldState, dt: number): void {
  if (world.mawVortexes.length === 0) return;
  const p = world.player;
  const bounds = world.arenaBounds;

  for (let i = world.mawVortexes.length - 1; i >= 0; i -= 1) {
    const v = world.mawVortexes[i];
    v.age += dt;
    if (v.age >= v.duration) {
      world.mawVortexes.splice(i, 1);
      continue;
    }

    // Gentle tangential + slight inward drift on Barnaby (capped so movement always wins cleanly)
    const dx = v.x - p.x;
    const dy = v.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 14 && dist <= v.radius) {
      const falloff = 1 - (dist / v.radius) * 0.55;
      const nx = dx / dist;
      const ny = dy / dist;
      const tx = -ny * v.dir;
      const ty = nx * v.dir;
      const pushX = (nx * v.pullStrength + tx * v.swirlStrength) * falloff * dt;
      const pushY = (ny * v.pullStrength + ty * v.swirlStrength) * falloff * dt;
      p.x = Math.max(bounds.minX + 24, Math.min(bounds.maxX - 24, p.x + pushX));
      p.y = Math.max(bounds.minY + 24, Math.min(bounds.maxY - 24, p.y + pushY));
    }

    // Gently bend slow enemy projectiles passing through the whirlpool
    for (let bi = 0; bi < ENEMY_BULLET_CAP; bi += 1) {
      const b = world.enemyBullets[bi];
      if (!b.active) continue;
      const bdx = v.x - b.x;
      const bdy = v.y - b.y;
      const bDistSq = bdx * bdx + bdy * bdy;
      if (bDistSq > 196 && bDistSq < v.radius * v.radius) {
        const spd = Math.hypot(b.vx, b.vy);
        if (spd > 60 && spd < 310) {
          const bDist = Math.sqrt(bDistSq);
          const falloff = 1 - bDist / v.radius;
          const turnRad = v.dir * 0.85 * falloff * dt;
          const nextAng = Math.atan2(b.vy, b.vx) + turnRad;
          b.angle = nextAng;
          b.vx = Math.cos(nextAng) * spd;
          b.vy = Math.sin(nextAng) * spd;
          b.baseVx = b.vx;
          b.baseVy = b.vy;
        }
      }
    }

    if (Math.random() < dt * 10) {
      const a = Math.random() * Math.PI * 2;
      const r = v.radius * (0.25 + Math.random() * 0.7);
      spawnParticle(
        world,
        v.x + Math.cos(a) * r,
        v.y + Math.sin(a) * r,
        -Math.sin(a) * v.dir * 52,
        Math.cos(a) * v.dir * 52,
        2.1,
        0.38,
        '#38BDF8',
        0.95,
        'spark'
      );
    }
  }
}

/**
 * Updates Deep Final Maw (M-11+) optional Siren Beacon Trench Relays.
 * Flying within triggerRadius for 1.1s awakens the beacon (handled by engine to spawn ambush + double Shards).
 */
export function updateSirenBeacons(world: EngineWorldState, dt: number): void {
  if (world.sirenBeacons.length === 0) return;
  const p = world.player;
  const bounds = world.arenaBounds;

  for (let i = world.sirenBeacons.length - 1; i >= 0; i -= 1) {
    const b = world.sirenBeacons[i];
    if (b.state === 'awakened' || b.state === 'expired') {
      world.sirenBeacons.splice(i, 1);
      continue;
    }
    b.age += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < bounds.minX + 110 || b.x > bounds.maxX - 110) b.vx = -b.vx;
    if (b.y < bounds.minY + 130 || b.y > bounds.maxY - 190) b.vy = -b.vy;

    if (b.age >= b.maxAge) {
      b.state = 'expired';
      spawnFloatingText(world, b.x, b.y - 16, 'SIREN RELAY DRIFTED AWAY', '#94A3B8', 0.95);
      world.sirenBeacons.splice(i, 1);
      continue;
    }

    const dist = Math.hypot(p.x - b.x, p.y - b.y);
    if (dist <= b.triggerRadius) {
      b.state = 'charging';
      b.chargeSec += dt;
      if (b.chargeSec >= 1.1) {
        b.state = 'awakened';
        world.mawSirenTriggered = true;
        soundEngine.playMawSonarPing();
        soundEngine.playBossHorn();
        spawnBlastRing(world, b.x, b.y, 130, '#F59E0B', false);
        spawnExplosionParticles(world, b.x, b.y, '#FDE047', 18);
        spawnFloatingText(
          world,
          b.x,
          b.y - 24,
          'SIREN AWAKENED · 2× FLOOR SHARDS & ELITE AMBUSH!',
          '#FDE047',
          1.25
        );
      }
    } else {
      b.state = 'drifting';
      b.chargeSec = Math.max(0, b.chargeSec - dt * 0.5);
    }
  }
}

/**
 * Updates Endgame Bounty EMP Squall sweeping lightning walls.
 * Threading the copper safe gap restores ES + grants 3.5s EMP Overcharge;
 * clipping the live arc deals moderate damage & applies 1.4s cadence jam.
 */
export function updateEmpSqualls(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.empJamTimer > 0) {
    world.empJamTimer = Math.max(0, world.empJamTimer - dt);
  }
  if (world.empOverchargeTimer > 0) {
    world.empOverchargeTimer = Math.max(0, world.empOverchargeTimer - dt);
  }
  if (world.empSqualls.length === 0) return;

  const p = world.player;
  const bounds = world.arenaBounds;

  for (let i = world.empSqualls.length - 1; i >= 0; i -= 1) {
    const sq = world.empSqualls[i];
    sq.age += dt;
    if (sq.age < sq.telegraphSec) continue;

    sq.pos += sq.speed * dt;
    const lo = sq.axis === 'horizontal' ? bounds.minY : bounds.minX;
    const hi = sq.axis === 'horizontal' ? bounds.maxY : bounds.maxX;
    const done = sq.speed >= 0 ? sq.pos > hi + 48 : sq.pos < lo - 48;
    if (done) {
      world.empSqualls.splice(i, 1);
      continue;
    }

    if (!sq.triggeredPlayer) {
      const playerAxisCoord = sq.axis === 'horizontal' ? p.y : p.x;
      const playerPerpCoord = sq.axis === 'horizontal' ? p.x : p.y;
      if (Math.abs(playerAxisCoord - sq.pos) <= sq.halfThickness + PLAYER_HITBOX_RADIUS) {
        sq.triggeredPlayer = true;
        const inGap = Math.abs(playerPerpCoord - sq.gapCenter) <= sq.gapHalfWidth;
        if (inGap) {
          // Clean thread through copper grounding gap: ES boost + Overcharge!
          if (p.maxShield > 0) {
            p.shield = Math.min(p.maxShield, p.shield + Math.max(20, Math.round(p.maxShield * 0.25)));
            p.esDelayTimer = 0;
            p.shieldFlash = 0.35;
          }
          world.empOverchargeTimer = Math.max(world.empOverchargeTimer, 3.6);
          soundEngine.playEscrowUnlock();
          spawnBlastRing(world, p.x, p.y, 68, '#22D3EE', true);
          spawnFloatingText(world, p.x, p.y - 26, 'GROUNDED! +20% OVERCHARGE', '#22D3EE', 1.05);
        } else if (p.invulnTimer <= 0) {
          world.empJamTimer = Math.max(world.empJamTimer, 1.35);
          soundEngine.playShot('arc');
          damagePlayer(sq.damage, sq.accuracy, false, false, 'bounty.emp_squall');
          spawnFloatingText(world, p.x, p.y - 26, 'EMP JAM!', '#F43F5E', 1.05);
        }
      }
    }
  }
}

/**
 * Updates Endgame Bounty Twin-Link Conduits tethering elite pairs until one falls.
 */
export function updateTwinLinkConduits(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.twinLinkConduits.length === 0) return;
  const p = world.player;

  for (let i = world.twinLinkConduits.length - 1; i >= 0; i -= 1) {
    const link = world.twinLinkConduits[i];
    const eA = world.enemies.find((e) => e.id === link.enemyAId && e.hp > 0);
    const eB = world.enemies.find((e) => e.id === link.enemyBId && e.hp > 0);
    if (!eA || !eB) {
      world.twinLinkConduits.splice(i, 1);
      continue;
    }

    link.age += dt;
    if (link.hitCooldown > 0) {
      link.hitCooldown = Math.max(0, link.hitCooldown - dt);
    }

    if (link.age >= link.telegraphSec && link.hitCooldown <= 0 && p.invulnTimer <= 0) {
      if (segmentHitsPlayerHitbox(p, eA.x, eA.y, eB.x, eB.y, 7)) {
        link.hitCooldown = 0.55;
        soundEngine.playShot('arc');
        damagePlayer(link.damage, link.accuracy, false, false, 'bounty.twin_link');
      }
    }
  }
}

/**
 * Updates Endgame Bounty Black-Market Heist mid-stage crimson Signal Flare.
 * Flying inside for 0.85s activates Double-or-Nothing (handled in engine).
 */
export function updateHeistFlares(world: EngineWorldState, dt: number): void {
  if (world.heistFlares.length === 0) return;
  const p = world.player;

  for (let i = world.heistFlares.length - 1; i >= 0; i -= 1) {
    const f = world.heistFlares[i];
    if (f.state !== 'active') {
      world.heistFlares.splice(i, 1);
      continue;
    }
    f.age += dt;
    if (f.age >= f.maxAge) {
      f.state = 'expired';
      spawnFloatingText(world, f.x, f.y - 18, 'HEIST FLARE BURNED OUT', '#94A3B8', 0.95);
      world.heistFlares.splice(i, 1);
      continue;
    }

    const dist = Math.hypot(p.x - f.x, p.y - f.y);
    if (dist <= f.radius) {
      f.chargeSec += dt;
      if (f.chargeSec >= 0.85) {
        f.state = 'claimed';
      }
    } else {
      f.chargeSec = Math.max(0, f.chargeSec - dt * 0.6);
    }
  }
}

/**
 * Updates Endgame Bounty Eye of the Storm shrinking/drifting calm pocket.
 * Deals rhythmic storm-wall tick damage if Barnaby flies outside the ring.
 */
export function updateStormEye(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  const eye = world.stormEye;
  if (!eye) return;
  if (!hasActiveBountyMutator(world, 'eye_of_storm')) {
    world.stormEye = null;
    return;
  }

  // Smoothly shrink down to minRadius and gently drift toward target
  eye.radius = Math.max(eye.minRadius, eye.radius - eye.shrinkRate * dt);
  const dx = eye.targetX - eye.x;
  const dy = eye.targetY - eye.y;
  const distToTarget = Math.hypot(dx, dy);
  if (distToTarget < 18) {
    eye.targetX = 320 + Math.random() * (WORLD_W - 640);
    eye.targetY = 200 + Math.random() * (WORLD_H - 360);
  } else {
    const step = Math.min(distToTarget, eye.driftSpeed * dt);
    eye.x += (dx / distToTarget) * step;
    eye.y += (dy / distToTarget) * step;
  }

  const p = world.player;
  const playerDist = Math.hypot(p.x - eye.x, p.y - eye.y);
  if (playerDist > eye.radius + 6) {
    eye.tickAccum += dt;
    if (eye.tickAccum >= 0.65) {
      eye.tickAccum = 0;
      if (p.invulnTimer <= 0) {
        damagePlayer(eye.damage, eye.accuracy, false, false, 'bounty.eye_of_storm');
        spawnFloatingText(world, p.x, p.y - 24, 'STORM WALL!', '#38BDF8', 0.92);
      }
    }
  } else {
    eye.tickAccum = Math.max(0, eye.tickAccum - dt * 0.8);
  }
}

/**
 * Updates Grand Sovereign Bullion's Gilded Vault Lockboxes.
 * Clamps shut across a rectangular safe-door footprint and vents slow diagonal bullion bars.
 */
export function updateVaultLockboxes(
  world: EngineWorldState,
  dt: number,
  damagePlayer: DamagePlayerFn
): void {
  if (world.vaultLockboxes.length === 0) return;
  const p = world.player;

  for (let i = world.vaultLockboxes.length - 1; i >= 0; i -= 1) {
    const lb = world.vaultLockboxes[i];
    const ownerAlive = world.enemies.some((e) => e.id === lb.ownerEnemyId && e.hp > 0);
    if (!ownerAlive) {
      world.vaultLockboxes.splice(i, 1);
      continue;
    }

    lb.age += dt;
    if (lb.age < lb.duration) continue;

    // Vault doors slam shut!
    soundEngine.playGiantCannonBoom();
    world.shakeMagnitude = Math.max(world.shakeMagnitude, 6.5);
    const blastRadius = Math.hypot(lb.halfW, lb.halfH);
    spawnBlastRing(world, lb.x, lb.y, blastRadius, '#FBBF24', false);
    spawnExplosionParticles(world, lb.x, lb.y, '#FDE047', 16);

    const dx = Math.abs(p.x - lb.x);
    const dy = Math.abs(p.y - lb.y);
    const hitX = lb.halfW + PLAYER_HITBOX_RADIUS;
    const hitY = lb.halfH + PLAYER_HITBOX_RADIUS;
    if (dx <= hitX && dy <= hitY) {
      if (p.invulnTimer <= 0) {
        damagePlayer(lb.damage, lb.accuracy, true, true, 'boss_vault_king.lockbox');
      }
    } else if (dx <= hitX + PLAYER_SKIM_MARGIN && dy <= hitY + PLAYER_SKIM_MARGIN) {
      p.skimFlutterTimer = Math.max(p.skimFlutterTimer, 0.2);
      p.skimFlutterSide = p.x >= lb.x ? -1 : 1;
    }

    // Vent diagonal brass bullion bolts (leaving cardinal escape lanes clean)
    const ventCount = lb.ventBoltCount ?? 4;
    if (ventCount > 0 && world.activeEnemyBulletCount < ENEMY_BULLET_CAP - 10) {
      const ventDmg = lb.ventBoltDamage ?? Math.max(1, lb.damage * 0.5);
      const ventSpeed = lb.ventBoltSpeed ?? 182;
      for (let k = 0; k < ventCount; k += 1) {
        const angle = Math.PI * 0.25 + (k / ventCount) * Math.PI * 2;
        spawnEnemyBullet(
          world,
          lb.x + Math.cos(angle) * 26,
          lb.y + Math.sin(angle) * 18,
          angle,
          ventSpeed,
          ENEMY_BULLET_RADII.bullion_bar,
          'bullion_bar',
          { damage: ventDmg, accuracy: lb.accuracy, isHeavy: false, isBoss: true },
          4.2,
          undefined,
          undefined,
          false,
          lb.ownerKind ?? 'boss_vault_king'
        );
      }
    }

    world.vaultLockboxes.splice(i, 1);
  }
}



