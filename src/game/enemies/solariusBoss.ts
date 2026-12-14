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
import type { EnemyArchetypeHandler } from './types';

/**
 * Arch-Seraph Solarius (`boss_solarius_light`) — Pinnacle Sovereign of The Eternal Light.
 *
 * Cross-boss uniqueness contract (verified by `scripts/bossAudit.ts`):
 * - Solo 0-add pinnacle boss across Aspect I (L-5) and Crown of Dawn Aspect II (L-10),
 *   with Crown III–V escalations (triple-prism refraction lattices & tightened pendulum curtains).
 * - Zero beams (unlike Ignis/Purrdition/Nyx), zero dive-slams, zero giant yarn balls,
 *   zero web slow zones, zero bone cages, zero void gravity wells, zero maw lanterns/jaw rails.
 * - Signature Mechanic 1: Refracted Stained-Glass Prism Relays (`prismPylons` + linked `prismTripwires`).
 * - Signature Mechanic 2: Solar Choir Pendulum Curtains (`solar_orb` + `prism_lance`).
 * - Signature Mechanic 3: Notched Halo-Mines + Wall-Banking Sun-Discs (`haloMines` + `solar_disc`).
 * - Signature Mechanic 4: Velocity-Ramping Solar Sickle Choir + Radiant Crown Break stagger punish.
 */
export const bossSolariusLightHandler: EnemyArchetypeHandler = {
  kind: 'boss_solarius_light',
  isBoss: true,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: () => 74,
  getScoreValue: () => 9500,
  getBaseDropChance: () => ENEMY_DROP_RATES.boss_primary,
  getInitialFireCooldown: () => 1.15,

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

    if ((e.bossSpecialChatterCooldown ?? 0) > 0) {
      e.bossSpecialChatterCooldown = Math.max(0, (e.bossSpecialChatterCooldown ?? 0) - dt);
    }

    // Scripted Phase Transitions: purge arena + grant crisp Radiant Crown Break stagger punish!
    if (nextPhase > e.phase) {
      e.phase = nextPhase;
      e.phaseShiftTimer = 0.95;
      e.bossStepIndex = 0;
      e.bossLullTimer = 1.25;
      e.fireCooldown = 1.25;
      e.staggerTimer = 2.6;
      e.staggerDamageMult = 1.35;
      world.prismTripwires = world.prismTripwires.filter((tw) => tw.ownerEnemyId !== e.id);
      world.haloMines = world.haloMines.filter((hm) => hm.ownerEnemyId !== e.id);
      world.prismPylons = world.prismPylons.filter((pp) => pp.ownerEnemyId !== e.id);
      clearEnemyBulletsNear(world, WORLD_W * 0.5, WORLD_H * 0.5, 1600);

      soundEngine.playBossHorn();
      soundEngine.playPrismLock();
      world.shakeMagnitude = 12;
      spawnBlastRing(world, e.x, e.y, 152, '#FEF08A', false);
      spawnExplosionParticles(world, e.x, e.y, '#F5B041', 24);
      spawnFloatingText(
        world,
        e.x,
        e.y + 76,
        e.phase === 2
          ? 'SOLARIUS · PRISM CHOIR AWAKENED · CROWN BREAK!'
          : 'SOLARIUS · CROWN OF DAWN ZENITH · CROWN BREAK!',
        '#FEF08A',
        1.32
      );
      return 'keep';
    }

    // Active arched cathedral nave patrol (wide horizontal sweep + graceful altitude rise/fall)
    const phasePace = (e.phase === 3 ? 1.18 : e.phase === 2 ? 1.02 : 0.88) * cadence;
    const desiredX =
      WORLD_W * 0.5 + Math.sin(e.stateTimer * 0.66 * phasePace) * 320;
    const desiredY =
      146 + Math.cos(e.stateTimer * 1.18 * phasePace) * 44;

    const prevX = e.x;
    const prevY = e.y;
    const lerpRate = e.y < 105 ? 2.5 : 3.4;
    e.x += (desiredX - e.x) * Math.min(1, lerpRate * dt);
    e.y += (desiredY - e.y) * Math.min(1, lerpRate * dt);
    e.vx = (e.x - prevX) / Math.max(0.001, dt);
    e.vy = (e.y - prevY) / Math.max(0.001, dt);
    e.angle = Math.PI / 2 + Math.max(-0.16, Math.min(0.16, e.vx * 0.0006));

    if (e.y < 90) return 'keep';

    // Mandatory readable breathing lull between choreography steps
    if ((e.bossLullTimer ?? 0) > 0) {
      e.bossLullTimer = Math.max(0, (e.bossLullTimer ?? 0) - dt);
      return 'keep';
    }

    e.fireCooldown -= dt;
    if (e.fireCooldown > 0) return 'keep';

    const step = (e.bossStepIndex ?? 0) % 4;
    e.bossStepIndex = step + 1;
    const px = world.player.x;
    const py = world.player.y;

    if (step === 0) {
      // Step 0: Signature Mechanic 1 — Refracted Stained-Glass Prism Relays + Linked Tripwire Lattice!
      // Directly tracks Barnaby's airspace (guarantees >= 220px tracking shift across all arena lanes).
      const prismAtk = getScaledEnemyAttack('solarius_prism_beam', e.level);
      const useTriple = crown >= 3 || (isApex && e.phase === 3);
      const relayCount = useTriple ? 3 : 2;
      const relayCoords: Array<{ x: number; y: number }> = [];

      for (let ri = 0; ri < relayCount; ri += 1) {
        let rx: number;
        let ry: number;
        if (ri === 0) {
          // Primary relay anchors directly above/beside Barnaby's active corridor
          rx = Math.max(135, Math.min(WORLD_W - 135, px + (px > WORLD_W * 0.5 ? -155 : 155)));
          ry = Math.max(175, Math.min(WORLD_H - 180, py - 145));
        } else if (ri === 1) {
          rx = Math.max(135, Math.min(WORLD_W - 135, px + (px > WORLD_W * 0.5 ? 125 : -125)));
          ry = Math.max(185, Math.min(WORLD_H - 150, py - 55));
        } else {
          // Crown III+ / Apex P3 third relay completes a stained-glass refraction triangle
          rx = Math.max(150, Math.min(WORLD_W - 150, px));
          ry = Math.max(155, Math.min(WORLD_H - 220, py - 210));
        }
        relayCoords.push({ x: rx, y: ry });
        const aimAtPlayer = Math.atan2(py - ry, px - rx);
        world.prismPylons.push({
          ownerEnemyId: e.id,
          x: rx,
          y: ry,
          aimAngle: aimAtPlayer,
          age: 0,
          telegraphSec: Math.max(0.76, (e.phase === 3 ? 0.86 : 0.96) / cadence),
          duration: 1.55,
          fired: false,
          damage: prismAtk.damage,
          accuracy: prismAtk.accuracy,
        });
      }

      // Connect adjacent relays with Delayed Prism Tripwires cutting across Barnaby's strafe lane
      for (let ri = 0; ri < relayCoords.length; ri += 1) {
        const a = relayCoords[ri];
        const b = relayCoords[(ri + 1) % relayCoords.length];
        if (ri === relayCoords.length - 1 && relayCoords.length === 2) continue;
        world.prismTripwires.push({
          ownerEnemyId: e.id,
          ownerKind: 'boss_solarius_light',
          x1: a.x,
          y1: a.y,
          x2: b.x,
          y2: b.y,
          age: 0,
          telegraphSec: Math.max(0.74, (e.phase === 3 ? 0.84 : 0.94) / cadence),
          activeSec: 0.45,
          halfWidth: 9.5,
          damage: Math.round(prismAtk.damage * 0.92),
          accuracy: prismAtk.accuracy,
          isBoss: true,
        });
      }

      soundEngine.playPrismLock();
      if ((e.bossSpecialChatterCooldown ?? 0) <= 0) {
        const castIdx = e.bossSpecialChatterCount ?? 0;
        e.bossSpecialChatterCount = castIdx + 1;
        e.bossSpecialChatterCooldown = 14;
        ctx.onBossSpecialChatter?.('boss_solarius_light', 'prism_relays', castIdx);
      }

      e.fireCooldown = Math.max(1.15, (e.phase === 3 ? 1.38 : 1.55) / cadence);
      e.bossLullTimer = 0.92;
    } else if (step === 1) {
      // Step 1: Signature Mechanic 2 — Solar Choir Pendulum Curtains (sweeping aimed + flank orbs)
      const pendAtk = getScaledEnemyAttack('solarius_pendulum', e.level);
      const count = e.phase === 3 ? 11 : e.phase === 2 ? 9 : 7;
      const pendulumDir = (e.solariusPendulumDir ?? 1) as 1 | -1;
      e.solariusPendulumDir = (pendulumDir * -1) as 1 | -1;
      const spread = e.phase === 3 ? 1.34 : 1.14;
      const swingShift = pendulumDir * 0.14;

      for (let i = 0; i < count; i += 1) {
        const frac = count > 1 ? i / (count - 1) - 0.5 : 0;
        const a = angleToPlayer + swingShift + frac * spread;
        const speed = (188 + (1 - Math.abs(frac) * 1.6) * 44) * cadence;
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

      if ((e.bossSpecialChatterCooldown ?? 0) <= 0) {
        const castIdx = e.bossSpecialChatterCount ?? 0;
        e.bossSpecialChatterCount = castIdx + 1;
        e.bossSpecialChatterCooldown = 14;
        ctx.onBossSpecialChatter?.('boss_solarius_light', 'pendulum_curtain', castIdx);
      }

      e.fireCooldown = Math.max(0.95, (e.phase === 3 ? 1.12 : 1.28) / cadence);
      e.bossLullTimer = 0.85;
    } else if (step === 2) {
      // Step 2: Signature Mechanic 3 — Expanding Notched Halo-Mines + Wall-Banking Sun-Discs!
      const haloAtk = getScaledEnemyAttack('light_halo_mine', e.level, true);
      const discAtk = getScaledEnemyAttack('solarius_heavy', e.level);
      const mineCount = e.phase === 3 ? 2 : 1;

      for (let mi = 0; mi < mineCount; mi += 1) {
        const offsetSide = mi === 0 ? (px > WORLD_W * 0.5 ? -1 : 1) : (px > WORLD_W * 0.5 ? 1 : -1);
        const mx = Math.max(150, Math.min(WORLD_W - 150, px + offsetSide * (mi === 0 ? 48 : 210)));
        const my = Math.max(195, Math.min(WORLD_H - 145, py - (mi === 0 ? 112 : 155)));
        const toPlayer = Math.atan2(py - my, px - mx);
        // Offset the 50° breach notch ~32° off Barnaby's straight spot so standing still gets clipped while sliding in is crisp!
        const gapAngle = toPlayer + offsetSide * 0.56;

        world.haloMines.push({
          ownerEnemyId: e.id,
          ownerKind: 'boss_solarius_light',
          x: mx,
          y: my,
          currentRadius: 28,
          maxRadius: e.phase === 3 ? 285 : 245,
          expandSpeed: (e.phase === 3 ? 168 : 148) * cadence,
          ringThickness: 13,
          gapAngle,
          gapHalfAngle: (25 * Math.PI) / 180,
          age: 0,
          telegraphSec: Math.max(0.42, 0.5 / cadence),
          damage: haloAtk.damage,
          accuracy: haloAtk.accuracy,
          isBoss: true,
        });
      }

      // Paired banking Sun-Discs rebounding off left & right cathedral walls
      const bankAngles = [0.42, Math.PI - 0.42, angleToPlayer];
      for (const a of bankAngles) {
        spawnEnemyBullet(
          world,
          e.x + Math.cos(a) * 38,
          e.y + 18 + Math.sin(a) * 24,
          a,
          234 * cadence,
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

      soundEngine.playHaloMineChime();
      if ((e.bossSpecialChatterCooldown ?? 0) <= 0) {
        const castIdx = e.bossSpecialChatterCount ?? 0;
        e.bossSpecialChatterCount = castIdx + 1;
        e.bossSpecialChatterCooldown = 14;
        ctx.onBossSpecialChatter?.('boss_solarius_light', 'halo_ricochet', castIdx);
      }

      e.fireCooldown = Math.max(1.15, (e.phase === 3 ? 1.38 : 1.56) / cadence);
      e.bossLullTimer = 0.96;
    } else {
      // Step 3: Velocity-Ramping Solar Sickle Choir (brakes mid-lane then curves across Barnaby's flanks)
      const sickleAtk = getScaledEnemyAttack('solarius_heavy', e.level);
      const pairs = e.phase === 3 ? 3 : 2;
      for (let pIdx = 0; pIdx < pairs; pIdx += 1) {
        const spread = 0.48 + pIdx * 0.28;
        for (const side of [-1, 1]) {
          const launchAngle = angleToPlayer + side * spread;
          spawnEnemyBullet(
            world,
            e.x + Math.cos(launchAngle) * 34,
            e.y + 18 + Math.sin(launchAngle) * 24,
            launchAngle,
            152 * cadence,
            ENEMY_BULLET_RADII.solar_sickle,
            'solar_sickle',
            sickleAtk,
            5.2,
            undefined,
            undefined,
            false,
            'boss_solarius_light',
            {
              sickleBrakeAt: 0.52 + pIdx * 0.12,
              sickleCurveRad: -side * 0.8,
              sickleAccelSpeed: 298 * cadence,
            }
          );
        }
      }
      // Aimed central solar orb so dead-center standing is never safe during the sickle brake
      spawnEnemyBullet(
        world,
        e.x + Math.cos(angleToPlayer) * 36,
        e.y + 20 + Math.sin(angleToPlayer) * 26,
        angleToPlayer,
        214 * cadence,
        ENEMY_BULLET_RADII.solar_orb,
        'solar_orb',
        sickleAtk,
        5.0,
        undefined,
        undefined,
        false,
        'boss_solarius_light'
      );

      // Brief Radiant Crown Break punish lull after completing full 4-step Apex cycle in P2/P3
      if (isApex && e.phase >= 2) {
        e.staggerTimer = Math.max(e.staggerTimer ?? 0, 1.85);
        e.staggerDamageMult = 1.35;
      }

      e.fireCooldown = Math.max(1.08, (e.phase === 3 ? 1.28 : 1.45) / cadence);
      e.bossLullTimer = 1.05;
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
    const areaLevel = world.activeStage?.areaLevel ?? e.level;
    const apexWardenBonus = isApex ? (world.mawBonuses?.apexSolariusWardenBoost ?? 0) : 0;
    const totalWardenBoost = crownMeta.wardenBoost + apexWardenBonus + (world.mawBonuses?.wardenLuckAdd ?? 0);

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

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 7.2);
    const jolt = computeHitJolt(e);
    const hover = Math.sin(totalTime * 2.5 + e.id) * 6;
    const drawW = 248;
    const drawH = drawW * (sprite.height / sprite.width);

    ctx.save();
    ctx.translate(jolt.jitterX, hover + rec.kickY);
    const sweepBank = Math.max(-0.14, Math.min(0.14, e.vx * 0.0008));
    ctx.rotate(sweepBank + Math.sin(totalTime * 1.6) * 0.025);
    ctx.scale(spawnS * rec.scaleX * jolt.scaleX, spawnS * rec.scaleY * jolt.scaleY);

    // Radiant cathedral sunburst halo behind Arch-Seraph Solarius
    const aura = ctx.createRadialGradient(0, 0, 28, 0, 0, 134);
    aura.addColorStop(
      0,
      e.phase === 3 ? 'rgba(255, 251, 235, 0.42)' : 'rgba(254, 240, 138, 0.30)'
    );
    aura.addColorStop(0.58, 'rgba(245, 176, 65, 0.16)');
    aura.addColorStop(1, 'rgba(245, 176, 65, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 134, 0, Math.PI * 2);
    ctx.fill();

    // Subtle rotating brass astrolabe crown ring behind wings
    ctx.save();
    ctx.rotate(totalTime * 0.45);
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, 106, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    const isSurging = (e.recoilTimer ?? 0) > 0 || (e.phaseShiftTimer ?? 0) > 0;
    const isCharging =
      e.telegraphTimer > 0 ||
      e.fireCooldown < 0.42 ||
      (e.staggerTimer ?? 0) > 0;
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
