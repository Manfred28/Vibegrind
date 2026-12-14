import { soundEngine } from '../audio';
import { rollSpecializedWeaponDrop, rollWeaponDrop } from '../catalog';
import { getScaledEnemyAttack } from '../defenseCompiler';
import {
  spawnMawCatalystDrop,
  spawnMythicChaseLoot,
  spawnPhysicalLoot,
  spawnSolarSealDrop,
} from '../engine/lootSystem';
import {
  clearEnemyBulletsNear,
  ENEMY_BULLET_RADII,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnExplosionParticles,
  spawnFloatingText,
  WORLD_H,
  WORLD_W,
} from '../engineState';
import type { EnemyUnit, EngineWorldState } from '../engineState';
import {
  ETERNAL_LIGHT_NON_APEX_ILVL_CAP,
  getEternalLightCrownMeta,
  getEternalLightMobSealDrop,
  isApexSolariusStage,
  rollApexSolariusDropIlvl,
  rollMawCatalystDrop,
} from '../eternalLight';
import { ENEMY_DROP_RATES } from '../progression';
import {
  computeHitJolt,
  computeRecoilKinematics,
  computeSpawnScale,
  drawBossPhaseDamageOverlay,
} from '../unitAnimations';
import { drawUnitSpriteWithFlash } from './shared';
import type { EnemyArchetypeHandler, EnemyBehaviorContext } from './types';

function triggerSolariusChatter(
  e: EnemyUnit,
  ctx: EnemyBehaviorContext,
  attackId: string
): void {
  if ((e.bossSpecialChatterCooldown ?? 0) > 0) return;
  const castIdx = e.bossSpecialChatterCount ?? 0;
  e.bossSpecialChatterCount = castIdx + 1;
  e.bossSpecialChatterCooldown = 14;
  ctx.onBossSpecialChatter?.('boss_solarius_light', attackId, castIdx);
}

/**
 * Phase 1 & Phase 3 Signature — Refracted Stained-Glass Prism Relays + Linked Tripwire Lattice.
 * Anchors tracked brass relays framing Barnaby's active corridor and fires an immediate prow lance triad.
 */
function castPrismRelayLattice(
  e: EnemyUnit,
  world: EngineWorldState,
  ctx: EnemyBehaviorContext,
  px: number,
  py: number,
  angleToPlayer: number,
  cadence: number,
  useTriple: boolean
): void {
  const prismAtk = getScaledEnemyAttack('solarius_prism_beam', e.level);
  const relayCount = useTriple ? 3 : 2;
  const relayCoords: Array<{ x: number; y: number }> = [];
  const teleSec = Math.max(0.68, (e.phase === 3 ? 0.76 : 0.84) / cadence);

  for (let ri = 0; ri < relayCount; ri += 1) {
    let rx: number;
    let ry: number;
    if (ri === 0) {
      rx = Math.max(135, Math.min(WORLD_W - 135, px + (px > WORLD_W * 0.5 ? -155 : 155)));
      ry = Math.max(175, Math.min(WORLD_H - 180, py - 140));
    } else if (ri === 1) {
      rx = Math.max(135, Math.min(WORLD_W - 135, px + (px > WORLD_W * 0.5 ? 128 : -128)));
      ry = Math.max(185, Math.min(WORLD_H - 150, py - 52));
    } else {
      rx = Math.max(150, Math.min(WORLD_W - 150, px));
      ry = Math.max(155, Math.min(WORLD_H - 220, py - 208));
    }
    relayCoords.push({ x: rx, y: ry });
    const aimAtPlayer = Math.atan2(py - ry, px - rx);
    world.prismPylons.push({
      ownerEnemyId: e.id,
      x: rx,
      y: ry,
      aimAngle: aimAtPlayer,
      age: 0,
      telegraphSec: teleSec,
      duration: teleSec + 0.52,
      fired: false,
      damage: prismAtk.damage,
      accuracy: prismAtk.accuracy,
      isBoss: true,
    });
  }

  for (let ri = 0; ri < relayCoords.length; ri += 1) {
    if (ri === relayCoords.length - 1 && relayCoords.length === 2) continue;
    const a = relayCoords[ri];
    const b = relayCoords[(ri + 1) % relayCoords.length];
    world.prismTripwires.push({
      ownerEnemyId: e.id,
      ownerKind: 'boss_solarius_light',
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      age: 0,
      telegraphSec: Math.max(0.66, teleSec - 0.02),
      activeSec: 0.44,
      halfWidth: 9.5,
      damage: Math.round(prismAtk.damage * 0.92),
      accuracy: prismAtk.accuracy,
      isBoss: true,
    });
  }

  // Crisp prow prism-lance triad so standing still is immediately challenged while relays lock
  const lanceAtk = getScaledEnemyAttack('solarius_pendulum', e.level);
  for (const offset of [-0.22, 0, 0.22]) {
    const a = angleToPlayer + offset;
    spawnEnemyBullet(
      world,
      e.x + Math.cos(a) * 40,
      e.y + 18 + Math.sin(a) * 26,
      a,
      242 * cadence,
      ENEMY_BULLET_RADII.prism_lance,
      'prism_lance',
      lanceAtk,
      5.0,
      undefined,
      undefined,
      false,
      'boss_solarius_light'
    );
  }

  e.recoilTimer = 0.22;
  e.solariusChargeCue = 'prism';
  soundEngine.playPrismLock();
  triggerSolariusChatter(e, ctx, 'prism_relays');
}

/**
 * Phase 1 & Phase 3 Signature — Wall-Banking Sun-Disc Ricochet Salvo + Aimed Chevron.
 */
function castSunDiscRicochetSalvo(
  e: EnemyUnit,
  world: EngineWorldState,
  angleToPlayer: number,
  cadence: number,
  dense: boolean
): void {
  const discAtk = getScaledEnemyAttack('solarius_heavy', e.level);
  const lanceAtk = getScaledEnemyAttack('solarius_pendulum', e.level);
  const bankAngles = dense
    ? [0.36, 0.56, Math.PI - 0.56, Math.PI - 0.36, angleToPlayer]
    : [0.42, Math.PI - 0.42, angleToPlayer];

  for (const a of bankAngles) {
    spawnEnemyBullet(
      world,
      e.x + Math.cos(a) * 38,
      e.y + 18 + Math.sin(a) * 24,
      a,
      244 * cadence,
      ENEMY_BULLET_RADII.solar_disc,
      'solar_disc',
      discAtk,
      5.6,
      undefined,
      undefined,
      false,
      'boss_solarius_light',
      { bouncesRemaining: 1 }
    );
  }

  const chevronCount = dense ? 7 : 5;
  const spread = dense ? 0.96 : 0.78;
  for (let i = 0; i < chevronCount; i += 1) {
    const frac = chevronCount > 1 ? i / (chevronCount - 1) - 0.5 : 0;
    const a = angleToPlayer + frac * spread;
    const speed = (212 + (1 - Math.abs(frac) * 1.65) * 48) * cadence;
    const style = i % 2 === 0 ? 'prism_lance' : 'solar_orb';
    spawnEnemyBullet(
      world,
      e.x + Math.cos(a) * 36,
      e.y + 20 + Math.sin(a) * 24,
      a,
      speed,
      ENEMY_BULLET_RADII[style],
      style,
      lanceAtk,
      5.0,
      undefined,
      undefined,
      false,
      'boss_solarius_light'
    );
  }

  e.recoilTimer = 0.2;
  e.solariusChargeCue = 'prism';
}

/**
 * Phase 1 Signature — Cross-Nave Cathedral Chevron + Quick Horizontal Tripwire Cut.
 */
function castCrossNaveLanceVolley(
  e: EnemyUnit,
  world: EngineWorldState,
  px: number,
  py: number,
  angleToPlayer: number,
  cadence: number
): void {
  const lanceAtk = getScaledEnemyAttack('solarius_pendulum', e.level);
  const prismAtk = getScaledEnemyAttack('solarius_prism_beam', e.level);
  const count = 7;
  const spread = 1.06;

  for (let i = 0; i < count; i += 1) {
    const frac = i / (count - 1) - 0.5;
    const a = angleToPlayer + frac * spread;
    const speed = (204 + (1 - Math.abs(frac) * 1.5) * 52) * cadence;
    const style = Math.abs(frac) < 0.2 ? 'prism_lance' : 'solar_orb';
    spawnEnemyBullet(
      world,
      e.x + Math.cos(a) * 38,
      e.y + 20 + Math.sin(a) * 26,
      a,
      speed,
      ENEMY_BULLET_RADII[style],
      style,
      lanceAtk,
      5.2,
      undefined,
      undefined,
      false,
      'boss_solarius_light'
    );
  }

  // Quick angled cathedral tripwire slicing across Barnaby's active airspace
  const halfSpan = 165;
  const tilt = px > WORLD_W * 0.5 ? -34 : 34;
  const cx = Math.max(210, Math.min(WORLD_W - 210, px));
  const cy = Math.max(220, Math.min(WORLD_H - 135, py - 18));
  world.prismTripwires.push({
    ownerEnemyId: e.id,
    ownerKind: 'boss_solarius_light',
    x1: cx - halfSpan,
    y1: cy - tilt,
    x2: cx + halfSpan,
    y2: cy + tilt,
    age: 0,
    telegraphSec: Math.max(0.7, 0.8 / cadence),
    activeSec: 0.42,
    halfWidth: 9,
    damage: Math.round(prismAtk.damage * 0.88),
    accuracy: prismAtk.accuracy,
    isBoss: true,
  });

  e.recoilTimer = 0.18;
  e.solariusChargeCue = 'prism';
  soundEngine.playPrismLock();
}

/**
 * Phase 2 Opener & Signature (and Phase 3 Climax) — Expanding Notched Halo-Mine Convergence + Opening Choir Arc.
 */
function castHaloMineConvergence(
  e: EnemyUnit,
  world: EngineWorldState,
  ctx: EnemyBehaviorContext,
  px: number,
  py: number,
  angleToPlayer: number,
  cadence: number,
  mineCount: number,
  withChoirArc: boolean
): void {
  const haloAtk = getScaledEnemyAttack('light_halo_mine', e.level, true);
  const teleSec = Math.max(0.4, 0.48 / cadence);

  for (let mi = 0; mi < mineCount; mi += 1) {
    const offsetSide =
      mi === 0 ? (px > WORLD_W * 0.5 ? -1 : 1) : px > WORLD_W * 0.5 ? 1 : -1;
    const mx = Math.max(145, Math.min(WORLD_W - 145, px + offsetSide * (mi === 0 ? 52 : 205)));
    const my = Math.max(195, Math.min(WORLD_H - 145, py - (mi === 0 ? 108 : 152)));
    const toPlayer = Math.atan2(py - my, px - mx);
    // Offset the 50° emerald breach notch ~32° off static player line so threading rewards crisp movement
    const gapAngle = toPlayer + offsetSide * 0.56;

    world.haloMines.push({
      ownerEnemyId: e.id,
      ownerKind: 'boss_solarius_light',
      x: mx,
      y: my,
      currentRadius: 28,
      maxRadius: e.phase === 3 ? 290 : 258,
      expandSpeed: (e.phase === 3 ? 176 : 158) * cadence,
      ringThickness: 13,
      gapAngle,
      gapHalfAngle: (25 * Math.PI) / 180,
      age: 0,
      telegraphSec: teleSec,
      damage: haloAtk.damage,
      accuracy: haloAtk.accuracy,
      isBoss: true,
    });
  }

  if (withChoirArc) {
    const pendAtk = getScaledEnemyAttack('solarius_pendulum', e.level);
    const arcCount = e.phase === 3 ? 9 : 7;
    const spread = 1.02;
    for (let i = 0; i < arcCount; i += 1) {
      const frac = arcCount > 1 ? i / (arcCount - 1) - 0.5 : 0;
      const a = angleToPlayer + frac * spread;
      const style = i % 2 === 0 ? 'solar_orb' : 'prism_lance';
      spawnEnemyBullet(
        world,
        e.x + Math.cos(a) * 40,
        e.y + 20 + Math.sin(a) * 26,
        a,
        (206 + (1 - Math.abs(frac) * 1.5) * 40) * cadence,
        ENEMY_BULLET_RADII[style],
        style,
        pendAtk,
        5.2,
        undefined,
        undefined,
        false,
        'boss_solarius_light'
      );
    }
  }

  e.recoilTimer = 0.24;
  e.solariusChargeCue = 'halo';
  soundEngine.playHaloMineChime();
  triggerSolariusChatter(e, ctx, 'halo_ricochet');
}

/**
 * Phase 2 & Phase 3 Signature — Solar Choir Pendulum Curtains (rhythmic counter-sweeping arcs).
 */
function castPendulumCurtain(
  e: EnemyUnit,
  world: EngineWorldState,
  ctx: EnemyBehaviorContext,
  angleToPlayer: number,
  cadence: number,
  doubleBeat: boolean
): void {
  const pendAtk = getScaledEnemyAttack('solarius_pendulum', e.level);
  const count = e.phase === 3 ? 11 : 9;
  const pendulumDir = (e.solariusPendulumDir ?? 1) as 1 | -1;
  e.solariusPendulumDir = (pendulumDir * -1) as 1 | -1;
  const spread = e.phase === 3 ? 1.32 : 1.18;
  const swingShift = pendulumDir * 0.14;

  for (let i = 0; i < count; i += 1) {
    const frac = count > 1 ? i / (count - 1) - 0.5 : 0;
    const a = angleToPlayer + swingShift + frac * spread;
    const speed = (196 + (1 - Math.abs(frac) * 1.55) * 48) * cadence;
    const style = i % 2 === 0 ? 'solar_orb' : 'prism_lance';
    spawnEnemyBullet(
      world,
      e.x + Math.cos(a) * 40,
      e.y + 20 + Math.sin(a) * 28,
      a,
      speed,
      ENEMY_BULLET_RADII[style],
      style,
      pendAtk,
      5.4,
      undefined,
      undefined,
      false,
      'boss_solarius_light'
    );
  }

  // Counter-tempo inner choir beat creates a clean S-weave corridor
  if (doubleBeat) {
    const innerCount = 5;
    for (let i = 0; i < innerCount; i += 1) {
      const frac = i / (innerCount - 1) - 0.5;
      const a = angleToPlayer - swingShift * 0.9 + frac * 0.72;
      spawnEnemyBullet(
        world,
        e.x + Math.cos(a) * 34,
        e.y + 18 + Math.sin(a) * 22,
        a,
        (164 + (1 - Math.abs(frac) * 1.4) * 30) * cadence,
        ENEMY_BULLET_RADII.solar_orb,
        'solar_orb',
        pendAtk,
        5.4,
        undefined,
        undefined,
        false,
        'boss_solarius_light'
      );
    }
  }

  e.recoilTimer = 0.22;
  e.solariusChargeCue = 'choir';
  triggerSolariusChatter(e, ctx, 'pendulum_curtain');
}

/**
 * Phase 2 & Phase 3 Signature — Velocity-Ramping Solar Sickle Choir + Aimed Core Triad.
 */
function castSolarSickleChoir(
  e: EnemyUnit,
  world: EngineWorldState,
  angleToPlayer: number,
  cadence: number,
  pairs: number
): void {
  const sickleAtk = getScaledEnemyAttack('solarius_heavy', e.level);

  for (let pIdx = 0; pIdx < pairs; pIdx += 1) {
    const spread = 0.44 + pIdx * 0.26;
    for (const side of [-1, 1]) {
      const launchAngle = angleToPlayer + side * spread;
      spawnEnemyBullet(
        world,
        e.x + Math.cos(launchAngle) * 34,
        e.y + 18 + Math.sin(launchAngle) * 24,
        launchAngle,
        158 * cadence,
        ENEMY_BULLET_RADII.solar_sickle,
        'solar_sickle',
        sickleAtk,
        5.2,
        undefined,
        undefined,
        false,
        'boss_solarius_light',
        {
          sickleBrakeAt: 0.44 + pIdx * 0.11,
          sickleCurveRad: -side * 0.82,
          sickleAccelSpeed: 312 * cadence,
        }
      );
    }
  }

  // Tight aimed core triad so holding center during the sickle brake is never free
  for (const offset of [-0.14, 0, 0.14]) {
    const a = angleToPlayer + offset;
    spawnEnemyBullet(
      world,
      e.x + Math.cos(a) * 36,
      e.y + 20 + Math.sin(a) * 26,
      a,
      224 * cadence,
      ENEMY_BULLET_RADII.solar_orb,
      'solar_orb',
      sickleAtk,
      5.0,
      undefined,
      undefined,
      false,
      'boss_solarius_light'
    );
  }

  e.recoilTimer = 0.22;
  e.solariusChargeCue = 'choir';
}

/**
 * Phase 3 Zenith Exclusive Signature — Solar Astrolabe Sundial Judgement.
 * Locks a rotating gilded cathedral sundial near Barnaby's airspace with one spoke calibrated
 * to line up on Barnaby's stationary coordinate at lock-time, leaving 4 crisp emerald safe wedges.
 */
function castSolarSundialJudgement(
  e: EnemyUnit,
  world: EngineWorldState,
  px: number,
  py: number,
  cadence: number,
  isApex: boolean,
  crown: number
): void {
  const sundialAtk = getScaledEnemyAttack('solarius_prism_beam', e.level);
  const teleSec = Math.max(0.72, 0.84 / cadence);
  const spinDir = (e.solariusPendulumDir ?? 1) as 1 | -1;
  const rotSpeed = spinDir * (crown >= 4 ? 0.92 : 0.74);

  const sx = Math.max(175, Math.min(WORLD_W - 175, px + (px > WORLD_W * 0.5 ? -84 : 84)));
  const sy = Math.max(215, Math.min(WORLD_H - 165, py - 86));
  const angleToTarget = Math.atan2(py - sy, px - sx);
  // Pre-rotate backward by the exact spin arc so spoke 0 locks directly onto static player coords!
  const startAngle = angleToTarget - rotSpeed * (teleSec * 0.68);

  world.solarSundials.push({
    ownerEnemyId: e.id,
    x: sx,
    y: sy,
    baseAngle: startAngle,
    rotationSpeed: rotSpeed,
    spokeCount: 4,
    spokeLength: isApex ? 470 : 410,
    halfWidth: crown >= 4 ? 10.5 : 9.5,
    age: 0,
    telegraphSec: teleSec,
    activeSec: 0.42,
    damage: Math.round(sundialAtk.damage * 1.04),
    accuracy: sundialAtk.accuracy,
    fired: false,
    isBoss: true,
  });

  // Crown IV–V Apex adds a secondary offset diagonal sundial for true pinnacle spatial tension
  if (isApex && crown >= 4) {
    const sx2 = Math.max(185, Math.min(WORLD_W - 185, WORLD_W - sx));
    const sy2 = Math.max(225, Math.min(WORLD_H - 185, py - 140));
    const ang2 = Math.atan2(py - sy2, px - sx2) + Math.PI / 4;
    world.solarSundials.push({
      ownerEnemyId: e.id,
      x: sx2,
      y: sy2,
      baseAngle: ang2 + rotSpeed * (teleSec * 0.68),
      rotationSpeed: -rotSpeed,
      spokeCount: 4,
      spokeLength: 390,
      halfWidth: 9.5,
      age: 0,
      telegraphSec: teleSec + 0.14,
      activeSec: 0.4,
      damage: Math.round(sundialAtk.damage * 0.94),
      accuracy: sundialAtk.accuracy,
      fired: false,
      isBoss: true,
    });
  }

  e.recoilTimer = 0.24;
  e.solariusChargeCue = 'sundial';
  soundEngine.playPrismLock();
}

/**
 * Arch-Seraph Solarius (`boss_solarius_light`) — Pinnacle Sovereign of The Eternal Light.
 *
 * Cross-boss uniqueness contract (verified by `scripts/bossAudit.ts`):
 * - Solo 0-add pinnacle boss across Aspect I (L-5) and Crown of Dawn Aspect II (L-10),
 *   with Crown III–V escalations.
 * - Zero beams (unlike Ignis/Purrdition/Nyx), zero dive-slams, zero giant yarn balls,
 *   zero web slow zones, zero bone cages, zero void gravity wells, zero maw lanterns/jaw rails.
 * - Phase 1 (Gilded Cathedral Nave): Prism Relays + Tripwires, Wall-Banking Sun-Discs, Cross-Nave Lances.
 * - Phase 2 (Radiant Choir Unfurled — Instant Frame-0 Opener): Twin Notched Halo-Mines, Double Pendulum Curtains, Curving Solar Sickles.
 * - Phase 3 (Crown of Dawn Zenith — Instant Frame-0 Opener): Combined P1+P2 Overlaps + exclusive Solar Astrolabe Sundials.
 */
export const bossSolariusLightHandler: EnemyArchetypeHandler = {
  kind: 'boss_solarius_light',
  isBoss: true,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: () => 74,
  getScoreValue: () => 9500,
  getBaseDropChance: () => ENEMY_DROP_RATES.boss_primary,
  getInitialFireCooldown: () => 0.88,

  initSpawn() {
    return {
      x: WORLD_W * 0.5,
      y: -115,
      vx: 0,
      vy: 66,
      targetX: WORLD_W * 0.5,
      targetY: 148,
    };
  },

  update(e, ctx, dt, angleToPlayer) {
    const world = ctx.world;
    const crown = world.lightCrown ?? 1;
    const crownMeta = getEternalLightCrownMeta(crown);
    const cadence = world.isEternalLightRun ? crownMeta.enemyCadenceMult : 1.0;
    const isApex = (world.lightSolariusAspect ?? 2) === 2;
    const hpRatio = e.hp / Math.max(1, e.maxHp);
    const nextPhase: 1 | 2 | 3 = hpRatio <= 0.34 ? 3 : hpRatio <= 0.67 ? 2 : 1;
    const px = world.player.x;
    const py = world.player.y;

    if ((e.bossSpecialChatterCooldown ?? 0) > 0) {
      e.bossSpecialChatterCooldown = Math.max(0, (e.bossSpecialChatterCooldown ?? 0) - dt);
    }

    // Instant Zero-Delay Phase Switches: transform sprite & immediately fire signature phase-opener on frame 0!
    if (nextPhase > e.phase) {
      e.phase = nextPhase;
      e.phaseShiftTimer = 0.85;
      e.staggerTimer = 0;
      e.staggerDamageMult = 1;
      e.bossStepIndex = 1;
      e.fireCooldown = 0;
      e.bossLullTimer = 0.82;

      // Clear stale previous-phase ground hazards & only a tight 140px safety bubble around player
      world.prismTripwires = world.prismTripwires.filter((tw) => tw.ownerEnemyId !== e.id);
      world.haloMines = world.haloMines.filter((hm) => hm.ownerEnemyId !== e.id);
      world.prismPylons = world.prismPylons.filter((pp) => pp.ownerEnemyId !== e.id);
      world.solarSundials = world.solarSundials.filter((sd) => sd.ownerEnemyId !== e.id);
      clearEnemyBulletsNear(world, px, py, 140);

      soundEngine.playBossHorn();
      world.shakeMagnitude = e.phase === 3 ? 13 : 10;
      spawnBlastRing(world, e.x, e.y, e.phase === 3 ? 172 : 148, '#FEF08A', false);
      spawnExplosionParticles(world, e.x, e.y, '#F5B041', e.phase === 3 ? 28 : 22);

      if (e.phase === 2) {
        // Immediate Phase 2 Opener: Unfurl stained-glass choir wings -> instant Notched Halo-Mine Convergence + Choir Arc!
        castHaloMineConvergence(
          e,
          world,
          ctx,
          px,
          py,
          angleToPlayer,
          cadence,
          isApex ? 2 : 1,
          true
        );
        spawnFloatingText(
          world,
          e.x,
          e.y + 78,
          'SOLARIUS · RADIANT CHOIR UNFURLED!',
          '#FEF08A',
          1.34
        );
      } else {
        // Immediate Phase 3 Opener: Ascend to six-winged Dawn Zenith -> instant Prism Triangle + Banking Sun-Disc Cross!
        castPrismRelayLattice(e, world, ctx, px, py, angleToPlayer, cadence, true);
        const discAtk = getScaledEnemyAttack('solarius_heavy', e.level);
        for (const a of [0.38, Math.PI - 0.38]) {
          spawnEnemyBullet(
            world,
            e.x + Math.cos(a) * 42,
            e.y + 18 + Math.sin(a) * 26,
            a,
            252 * cadence,
            ENEMY_BULLET_RADII.solar_disc,
            'solar_disc',
            discAtk,
            5.6,
            undefined,
            undefined,
            false,
            'boss_solarius_light',
            { bouncesRemaining: 1 }
          );
        }
        spawnBlastRing(world, e.x, e.y, 108, '#FFFBEB', false);
        spawnFloatingText(
          world,
          e.x,
          e.y + 78,
          'SOLARIUS · CROWN OF DAWN ZENITH!',
          '#FFFBEB',
          1.38
        );
      }
      return 'keep';
    }

    // Phase-distinct cathedral flight choreography
    const phasePace = (e.phase === 3 ? 1.18 : e.phase === 2 ? 1.02 : 0.88) * cadence;
    let desiredX: number;
    let desiredY: number;
    if (e.phase === 1) {
      // Measured arched nave patrol
      desiredX = WORLD_W * 0.5 + Math.sin(e.stateTimer * 0.68 * phasePace) * 305;
      desiredY = 146 + Math.cos(e.stateTimer * 1.15 * phasePace) * 36;
    } else if (e.phase === 2) {
      // Sweeping figure-eight choir glide
      desiredX = WORLD_W * 0.5 + Math.sin(e.stateTimer * 0.9 * phasePace) * 340;
      desiredY = 144 + Math.sin(e.stateTimer * 1.8 * phasePace) * 42;
    } else {
      // High-tempo Zenith sovereign weave
      desiredX = WORLD_W * 0.5 + Math.sin(e.stateTimer * 1.12 * phasePace) * 355;
      desiredY = 138 + Math.cos(e.stateTimer * 2.05 * phasePace) * 46;
    }

    const prevX = e.x;
    const prevY = e.y;
    const lerpRate = e.y < 105 ? 2.8 : e.phase === 3 ? 4.2 : 3.6;
    e.x += (desiredX - e.x) * Math.min(1, lerpRate * dt);
    e.y += (desiredY - e.y) * Math.min(1, lerpRate * dt);
    e.vx = (e.x - prevX) / Math.max(0.001, dt);
    e.vy = (e.y - prevY) / Math.max(0.001, dt);
    e.angle = Math.PI / 2 + Math.max(-0.16, Math.min(0.16, e.vx * 0.0006));

    if (e.y < 90) return 'keep';

    // Single crisp rhythmic recovery between choreography steps (no stacked lull + fireCooldown double-wait!)
    if ((e.bossLullTimer ?? 0) > 0) {
      e.bossLullTimer = Math.max(0, (e.bossLullTimer ?? 0) - dt);
      return 'keep';
    }

    e.fireCooldown -= dt;
    if (e.fireCooldown > 0) return 'keep';

    if (e.phase === 1) {
      // ==================== PHASE 1: CATHEDRAL GEOMETRY (100%–67% HP) ====================
      const step = (e.bossStepIndex ?? 0) % 3;
      e.bossStepIndex = step + 1;
      if (step === 0) {
        castPrismRelayLattice(e, world, ctx, px, py, angleToPlayer, cadence, crown >= 3);
        e.bossLullTimer = Math.max(0.76, 0.88 / cadence);
      } else if (step === 1) {
        castSunDiscRicochetSalvo(e, world, angleToPlayer, cadence, false);
        e.bossLullTimer = Math.max(0.62, 0.72 / cadence);
      } else {
        castCrossNaveLanceVolley(e, world, px, py, angleToPlayer, cadence);
        e.bossLullTimer = Math.max(0.72, 0.82 / cadence);
      }
      e.fireCooldown = 0;
    } else if (e.phase === 2) {
      // ==================== PHASE 2: RADIANT CHOIR UNFURLED (67%–34% HP) ====================
      const step = (e.bossStepIndex ?? 0) % 3;
      e.bossStepIndex = step + 1;
      if (step === 0) {
        castHaloMineConvergence(
          e,
          world,
          ctx,
          px,
          py,
          angleToPlayer,
          cadence,
          isApex || crown >= 3 ? 2 : 1,
          true
        );
        e.bossLullTimer = Math.max(0.76, 0.86 / cadence);
      } else if (step === 1) {
        castPendulumCurtain(e, world, ctx, angleToPlayer, cadence, true);
        e.bossLullTimer = Math.max(0.6, 0.7 / cadence);
      } else {
        castSolarSickleChoir(e, world, angleToPlayer, cadence, 2);
        e.bossLullTimer = Math.max(0.7, 0.8 / cadence);
      }
      e.fireCooldown = 0;
    } else {
      // ==================== PHASE 3: CROWN OF DAWN ZENITH CLIMAX (34%–0% HP) ====================
      const step = (e.bossStepIndex ?? 0) % 4;
      e.bossStepIndex = step + 1;
      if (step === 0) {
        // Overlap A: Triple Prism Refraction Triangle + Banking Sun-Disc Cross
        castPrismRelayLattice(e, world, ctx, px, py, angleToPlayer, cadence, isApex || crown >= 3);
        castSunDiscRicochetSalvo(e, world, angleToPlayer, cadence, false);
        e.bossLullTimer = Math.max(0.76, 0.86 / cadence);
      } else if (step === 1) {
        // Overlap B: Solar Astrolabe Sundial Judgement + Sweeping Choir Pendulum Curtain
        castSolarSundialJudgement(e, world, px, py, cadence, isApex, crown);
        castPendulumCurtain(e, world, ctx, angleToPlayer, cadence, false);
        e.bossLullTimer = Math.max(0.74, 0.84 / cadence);
      } else if (step === 2) {
        // Overlap C: Twin Notched Halo-Mine Convergence + Curving Solar Sickle Choir
        castHaloMineConvergence(e, world, ctx, px, py, angleToPlayer, cadence, 2, false);
        castSolarSickleChoir(e, world, angleToPlayer, cadence, 3);
        e.bossLullTimer = Math.max(0.78, 0.88 / cadence);
      } else {
        // Overlap D: Solar Astrolabe Sundial + Dense Wall-Banking Sun-Disc Ricochet
        castSolarSundialJudgement(e, world, px, py, cadence, isApex, crown);
        castSunDiscRicochetSalvo(e, world, angleToPlayer, cadence, true);
        e.bossLullTimer = Math.max(0.72, 0.82 / cadence);
      }
      e.fireCooldown = 0;
    }

    return 'keep';
  },

  onDeath(e, ctx) {
    const world = ctx.world;
    world.bossesDefeated += 1;
    world.hitstopTimer = 0.088;
    world.shakeMagnitude = 16;
    world.prismTripwires = [];
    world.haloMines = [];
    world.prismPylons = [];
    world.solarSundials = [];
    clearEnemyBulletsNear(world, WORLD_W * 0.5, WORLD_H * 0.5, 2000);

    spawnBlastRing(world, e.x, e.y, 184, '#FEF08A', true);
    spawnBlastRing(world, e.x, e.y, 122, '#F5B041', true);
    spawnExplosionParticles(world, e.x, e.y, '#FEF08A', 30);
    spawnExplosionParticles(world, e.x, e.y, '#F5B041', 24);

    if (world.isSandboxRun) {
      world.bossLootWindowSec = 3.2;
      spawnFloatingText(world, e.x, e.y - 28, 'SOLARIUS DEFEATED!', '#FEF08A', 1.42);
      return true;
    }

    const crown = world.lightCrown ?? 1;
    const stageNum = world.lightStageIndex ?? (world.lightSolariusAspect === 1 ? 5 : 10);
    const isApex = isApexSolariusStage(stageNum);
    const crownMeta = getEternalLightCrownMeta(crown);
    const apexWardenBonus = isApex ? (world.mawBonuses?.apexSolariusWardenBoost ?? 0) : 0;
    const totalWardenBoost =
      crownMeta.wardenBoost + apexWardenBonus + (world.mawBonuses?.wardenLuckAdd ?? 0);

    // 1. Physical Solar Seal sunburst drops (5 gleaming sunburst seals bursting outward!)
    const bossSeals = getEternalLightMobSealDrop(crown, 'boss');
    const burstCount = 5;
    const perBurst = Math.max(1, Math.floor(bossSeals / burstCount));
    const rem = bossSeals - perBurst * burstCount;
    for (let bi = 0; bi < burstCount; bi += 1) {
      const a = (bi / burstCount) * Math.PI * 2 - Math.PI / 2;
      spawnSolarSealDrop(
        world,
        Math.max(72, Math.min(WORLD_W - 72, e.x + Math.cos(a) * 56)),
        Math.max(72, Math.min(WORLD_H - 155, e.y + Math.sin(a) * 44)),
        perBurst + (bi === 0 ? rem : 0)
      );
    }

    // 2. Guaranteed 1st-clear dupe-protected Keystone Relic per Crown (L-5 & L-10), OR high repeat chase roll
    const shouldDropRelic =
      world.lightFirstClearForStage || Math.random() < crownMeta.solariusRelicChance;
    if (shouldDropRelic) {
      spawnPhysicalLoot(
        world,
        Math.max(120, Math.min(WORLD_W - 120, e.x)),
        Math.max(110, Math.min(WORLD_H - 175, e.y - 18)),
        'relic',
        isApex ? rollApexSolariusDropIlvl(crown) : ETERNAL_LIGHT_NON_APEX_ILVL_CAP,
        'boss',
        'mythic',
        0.5
      );
      world.lightRelicsDroppedRun += 1;
    }

    // 3. Eternal -> Maw Consumable Catalysts (1x guaranteed on L-5, 2x guaranteed on L-10 Apex)
    const catalystCount = isApex ? 2 : 1;
    for (let ci = 0; ci < catalystCount; ci += 1) {
      const catId = rollMawCatalystDrop(crown);
      const offsetX = catalystCount === 1 ? -76 : ci === 0 ? -94 : 94;
      spawnMawCatalystDrop(
        world,
        Math.max(84, Math.min(WORLD_W - 84, e.x + offsetX)),
        Math.max(88, Math.min(WORLD_H - 155, e.y - 26)),
        catId
      );
    }

    // 4. Gear Drops:
    // - L-5 (No key required): Capped strictly at iLvl 90 (1 bonus item, NO Specialized Chassis).
    // - L-10 Apex Solarius (Solar Signet consumed): Generous 5-6+ item loot shower strictly BELOW
    //   max monster level ([areaLevel - 5, areaLevel - 1]) + EXCLUSIVE source of unlocked Specialized Chassis!
    if (!isApex) {
      const l5Kind: 'module' | 'cube' = Math.random() < 0.5 ? 'module' : 'cube';
      spawnPhysicalLoot(
        world,
        Math.max(96, Math.min(WORLD_W - 96, e.x)),
        Math.max(96, Math.min(WORLD_H - 150, e.y + 38)),
        l5Kind,
        ETERNAL_LIGHT_NON_APEX_ILVL_CAP,
        'boss',
        'ace',
        0.25 + crownMeta.wardenBoost
      );
    } else {
      // L-10 Apex Multi-Item Shower: 2 Modules, 2 Cubes, 1 guaranteed Weapon + 1 bonus chase item (+1 from Crown V Apex Tribute)
      const showerSpecs: Array<{ kind: 'weapon' | 'module' | 'cube'; dx: number; dy: number }> = [
        { kind: 'module', dx: -108, dy: 24 },
        { kind: 'module', dx: -44, dy: 44 },
        { kind: 'cube', dx: 44, dy: 44 },
        { kind: 'cube', dx: 108, dy: 24 },
        { kind: 'weapon', dx: 0, dy: 62 },
      ];
      // 6th item roll: 50% second weapon, 25% module, 25% cube
      const sixthRoll = Math.random();
      showerSpecs.push({
        kind: sixthRoll < 0.5 ? 'weapon' : sixthRoll < 0.75 ? 'module' : 'cube',
        dx: -68,
        dy: -2,
      });
      // Optional 7th item from Crown V Maw Altar "Apex Tribute Conduit"
      const extraDrops = world.mawBonuses?.apexSolariusBonusDrops ?? 0;
      for (let ex = 0; ex < extraDrops; ex += 1) {
        const extraRoll = Math.random();
        showerSpecs.push({
          kind: extraRoll < 0.4 ? 'weapon' : extraRoll < 0.7 ? 'module' : 'cube',
          dx: 68 + ex * 28,
          dy: -2,
        });
      }

      const unlockedSpecs = world.mawUnlockedSpecialties;
      const allowedModules =
        world.allowedModuleIds.length > 0 ? world.allowedModuleIds : undefined;

      for (const d of showerSpecs) {
        const dropIlvl = rollApexSolariusDropIlvl(crown);
        const dropX = Math.max(88, Math.min(WORLD_W - 88, e.x + d.dx));
        const dropY = Math.max(96, Math.min(WORLD_H - 140, e.y + d.dy));

        if (d.kind === 'weapon') {
          const prioritySpec =
            world.lightPendingBlueprintPriority &&
            unlockedSpecs.includes(world.lightPendingBlueprintPriority)
              ? world.lightPendingBlueprintPriority
              : null;
          // Exclusive Specialized Weapon Chassis roll: 100% if a newly bought blueprint is queued,
          // otherwise 55% chance when at least 1 Foundry blueprint has been bought!
          const rollSpec =
            prioritySpec !== null || (unlockedSpecs.length > 0 && Math.random() < 0.55);
          const weapon = rollSpec
            ? rollSpecializedWeaponDrop(dropIlvl, unlockedSpecs, {
                forcedSpecialty: prioritySpec ?? undefined,
                wardenChanceBoost: 0.25 + totalWardenBoost,
                allowedModuleIds: allowedModules,
              })
            : rollWeaponDrop(
                dropIlvl,
                'boss',
                'ace',
                0.35 + crownMeta.wardenBoost,
                allowedModules,
                totalWardenBoost
              );

          if (prioritySpec) {
            world.lightPendingBlueprintPriority = null;
            ctx.onSolariusBlueprintConsumed?.(prioritySpec);
          }

          const dropId = world.nextLootId++;
          world.stageDropsSpawned.push({
            id: dropId,
            kind: 'weapon',
            itemLevel: weapon.itemLevel,
            rarity: weapon.rarity,
            label: weapon.name,
            collected: false,
          });
          world.lootDrops.push({
            id: dropId,
            x: dropX,
            y: dropY,
            vx: (Math.random() - 0.5) * 20,
            vy: 8 + Math.random() * 10,
            age: 0,
            maxAge: 34,
            kind: 'weapon',
            rarity: weapon.rarity,
            itemLevel: weapon.itemLevel,
            label: weapon.name,
            weapon,
          });
        } else {
          spawnPhysicalLoot(
            world,
            dropX,
            dropY,
            d.kind,
            dropIlvl,
            'boss',
            'ace',
            0.35 + totalWardenBoost
          );
        }
      }
    }

    // 5. Experimental Mythic Chase Drops (strictly gated on experimentalMythics && Crown IV–V L-10 Apex Solarius)
    if (world.experimentalMythics && isApex && crown >= 4) {
      const mythicIlvl = rollApexSolariusDropIlvl(crown);
      const prismChance = crown >= 5 ? 0.09 : 0.05;
      if (Math.random() < prismChance) {
        spawnMythicChaseLoot(
          world,
          Math.max(110, Math.min(WORLD_W - 110, e.x - 46)),
          Math.max(100, Math.min(WORLD_H - 165, e.y - 10)),
          'cube',
          mythicIlvl
        );
      }
      if (crown >= 5 && Math.random() < 0.045) {
        spawnMythicChaseLoot(
          world,
          Math.max(110, Math.min(WORLD_W - 110, e.x + 46)),
          Math.max(100, Math.min(WORLD_H - 165, e.y - 10)),
          'weapon',
          mythicIlvl
        );
      }
    }

    world.bossLootWindowSec = isApex ? 6.8 : 5.4;
    spawnFloatingText(
      world,
      e.x,
      e.y - 36,
      isApex
        ? `APEX SOLARIUS VANQUISHED · +${bossSeals} SEALS & APEX SPOILS!`
        : shouldDropRelic
          ? `SOLARIUS ASPECT I VANQUISHED · +${bossSeals} SEALS & RELIC!`
          : `SOLARIUS ASPECT I VANQUISHED · +${bossSeals} SEALS & CATALYST!`,
      '#FEF08A',
      1.42
    );
    return true;
  },

  drawSprite(ctx, e, sprite, _flash, totalTime) {
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 7.6);
    const jolt = computeHitJolt(e);
    const hoverAmp = e.phase === 3 ? 7.5 : e.phase === 2 ? 6.5 : 5.2;
    const hover = Math.sin(totalTime * (e.phase === 3 ? 3.2 : 2.5) + e.id) * hoverAmp;
    // Scale boss presence slightly upward as stained-glass wings and six-winged Zenith unfurl
    const drawW = e.phase === 3 ? 286 : e.phase === 2 ? 270 : 254;
    const drawH = drawW * (sprite.height / sprite.width);

    ctx.save();
    ctx.translate(jolt.jitterX, hover + rec.kickY);
    const sweepBank = Math.max(-0.15, Math.min(0.15, e.vx * 0.00085));
    ctx.rotate(sweepBank + Math.sin(totalTime * 1.7) * 0.024);
    ctx.scale(spawnS * rec.scaleX * jolt.scaleX, spawnS * rec.scaleY * jolt.scaleY);

    // 1. Phase-escalating cathedral sunburst halo behind Arch-Seraph Solarius
    const auraR = e.phase === 3 ? 156 : e.phase === 2 ? 142 : 126;
    const aura = ctx.createRadialGradient(0, 0, 26, 0, 0, auraR);
    aura.addColorStop(
      0,
      e.phase === 3
        ? 'rgba(255, 251, 235, 0.48)'
        : e.phase === 2
          ? 'rgba(254, 240, 138, 0.36)'
          : 'rgba(245, 198, 92, 0.26)'
    );
    aura.addColorStop(
      0.55,
      e.phase === 3 ? 'rgba(245, 158, 11, 0.24)' : 'rgba(245, 176, 65, 0.14)'
    );
    aura.addColorStop(1, 'rgba(245, 176, 65, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();

    // 2. Engraved counter-rotating brass astrolabe crown rings behind wings
    ctx.save();
    ctx.rotate(totalTime * (e.phase === 3 ? 0.72 : e.phase === 2 ? 0.54 : 0.4));
    ctx.strokeStyle =
      e.phase === 3 ? 'rgba(255, 251, 235, 0.56)' : 'rgba(254, 240, 138, 0.44)';
    ctx.lineWidth = e.phase === 3 ? 2.0 : 1.6;
    ctx.setLineDash([14, 10]);
    const outerRingR = e.phase === 3 ? 118 : e.phase === 2 ? 110 : 102;
    ctx.beginPath();
    ctx.arc(0, 0, outerRingR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (e.phase >= 2) {
      const tickCount = e.phase === 3 ? 12 : 8;
      ctx.strokeStyle =
        e.phase === 3 ? 'rgba(254, 240, 138, 0.65)' : 'rgba(245, 198, 92, 0.48)';
      ctx.lineWidth = 1.5;
      for (let k = 0; k < tickCount; k += 1) {
        const a = (k / tickCount) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (outerRingR - 7), Math.sin(a) * (outerRingR - 7));
        ctx.lineTo(Math.cos(a) * (outerRingR + 6), Math.sin(a) * (outerRingR + 6));
        ctx.stroke();
      }
    }
    ctx.restore();

    if (e.phase >= 2) {
      // Counter-rotating inner celestial halo ring for Radiant Choir & Dawn Zenith
      ctx.save();
      ctx.rotate(-totalTime * (e.phase === 3 ? 0.95 : 0.62));
      ctx.strokeStyle =
        e.phase === 3 ? 'rgba(251, 191, 36, 0.52)' : 'rgba(245, 158, 11, 0.36)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([7, 9]);
      ctx.beginPath();
      ctx.arc(0, 0, e.phase === 3 ? 90 : 84, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 3. Mechanic-coded charge flare right before the next choreography step fires
    const lullRemaining = e.bossLullTimer ?? 0;
    const imminentCharge = lullRemaining > 0 && lullRemaining < 0.28;
    if (imminentCharge) {
      const chargeT = 1 - lullRemaining / 0.28;
      const cue = e.solariusChargeCue ?? 'prism';
      const cueColor =
        cue === 'halo'
          ? `rgba(110, 231, 183, ${(0.28 + chargeT * 0.42).toFixed(2)})`
          : cue === 'sundial'
            ? `rgba(255, 251, 235, ${(0.34 + chargeT * 0.46).toFixed(2)})`
            : `rgba(254, 240, 138, ${(0.3 + chargeT * 0.44).toFixed(2)})`;
      ctx.strokeStyle = cueColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 72 + (1 - chargeT) * 28, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Phase-transition golden flash ring directly around Solarius on instant form swap
    if ((e.phaseShiftTimer ?? 0) > 0) {
      const shiftFrac = Math.max(0, Math.min(1, (e.phaseShiftTimer ?? 0) / 0.85));
      ctx.strokeStyle = `rgba(255, 251, 235, ${(shiftFrac * 0.78).toFixed(2)})`;
      ctx.lineWidth = 3.2 * shiftFrac + 1;
      ctx.beginPath();
      ctx.arc(0, 0, 82 + (1 - shiftFrac) * 68, 0, Math.PI * 2);
      ctx.stroke();
    }

    const isSurging = (e.recoilTimer ?? 0) > 0 || (e.phaseShiftTimer ?? 0) > 0;
    const isCharging =
      e.telegraphTimer > 0 || imminentCharge || (e.fireCooldown > 0 && e.fireCooldown < 0.34);
    const frameIdx = isSurging ? 2 : isCharging ? 1 : 0;
    const flipX = e.vx > 24;

    drawUnitSpriteWithFlash(
      ctx,
      sprite,
      -drawW * sprite.pivotX,
      -drawH * sprite.pivotY,
      drawW,
      drawH,
      e.hitFlash,
      true,
      false,
      frameIdx,
      flipX
    );

    drawBossPhaseDamageOverlay(ctx, e, drawW, drawH, totalTime, 'celestial');
    ctx.restore();
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#FEF3C7';
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, e.radius * 0.95, e.radius * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
  },
};
