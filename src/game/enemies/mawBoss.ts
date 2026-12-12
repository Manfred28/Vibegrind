import { soundEngine } from '../audio';
import { rollSpecializedWeaponDrop, rollWeaponDrop } from '../catalog';
import { CRAFT_ORB_META, rollRandomCraftOrb } from '../craftOrbs';
import { getScaledEnemyAttack } from '../defenseCompiler';
import { spawnMythicChaseLoot } from '../engine/lootSystem';
import {
  clearEnemyBulletsNear,
  ENEMY_BULLET_RADII,
  EnemyUnit,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnExplosionParticles,
  spawnFloatingText,
  WORLD_H,
  WORLD_W,
} from '../engineState';
import {
  compileActiveMawBargains,
  getCumulativeMawMutations,
} from '../mawDeepEvents';
import {
  getMawAreaLevel,
  getMawBossChassisDropChance,
  getMawBossShardJackpot,
  MAW_TAUNT_TIERS,
} from '../mawUpgrades';
import { ENEMY_DROP_RATES } from '../progression';
import {
  computeHitJolt,
  computeRecoilKinematics,
  computeSpawnScale,
  drawBossPhaseDamageOverlay,
} from '../unitAnimations';
import { drawUnitSpriteWithFlash } from './shared';
import type { EnemyArchetypeHandler, EnemyBehaviorContext } from './types';

/**
 * Shared Final Maw Boss-Only Chase Drops reward flow used by both
 * Leviathan-Cat Charybdis and M-20+ Sunken Apex guest hijack bosses.
 */
export function awardFinalMawBossRewards(
  e: EnemyUnit,
  ctx: EnemyBehaviorContext,
  displayTitle = 'CHARYBDIS'
): boolean {
  const world = ctx.world;
  const ab = world.arenaBounds;
  world.bossesDefeated += 1;
  world.hitstopTimer = 0.085;
  world.shakeMagnitude = 16;
  world.mawLanterns = [];
  world.mawJawRails = [];
  world.mawEchoPhantom = null;
  clearEnemyBulletsNear(world, WORLD_W * 0.5, WORLD_H * 0.5, 2200);
  spawnBlastRing(world, e.x, e.y, 178, '#2DD4BF', true);
  spawnBlastRing(world, e.x, e.y, 118, '#FDE68A', true);
  spawnExplosionParticles(world, e.x, e.y, '#2DD4BF', 28);
  spawnExplosionParticles(world, e.x, e.y, '#F5B041', 22);

  // Non-Maw (e.g. Direct Boss Sandbox) clean wrap
  if (!world.isFinalMawRun || world.isSandboxRun) {
    world.bossLootWindowSec = 3.2;
    spawnFloatingText(
      world,
      e.x,
      e.y - 24,
      `${displayTitle} DEFEATED!`,
      '#2DD4BF',
      1.4
    );
    return true;
  }

  // Final Maw Boss-Only Chase Drops (Zero clutter — only Specialized Chassis, Craft Orbs & 5x Shard Jackpot!)
  const depth = world.mawDepth;
  const areaLevel = Math.min(90, getMawAreaLevel(depth));
  const taunt = MAW_TAUNT_TIERS[world.mawTauntTier];
  const bonuses = world.mawBonuses;
  const compiledBargains = compileActiveMawBargains(world.mawActiveBargains);
  const shardYieldMult = (bonuses?.shardYieldMult ?? 1) * compiledBargains.shardMult;
  const orbLuckBonus = Math.max(0, (bonuses?.orbLuckMult ?? 1) - 1);
  const wardenLuckAdd = (bonuses?.wardenLuckAdd ?? 0) + compiledBargains.chassisRelicLuckAdd;

  world.mawBossesSlainRun += 1;
  world.mawBossDefeatedThisDepth = true;

  // 1. Rare Endgame Chase Weapon Chassis (14% base + depth/taunt/luck/bargain, capped at 35% + bargain)
  let specialtyConsumed: typeof world.mawPendingBlueprintPriority = null;
  const chassisDropChance = Math.min(
    0.55,
    getMawBossChassisDropChance(depth, world.mawTauntTier, bonuses?.wardenLuckAdd ?? 0) +
      compiledBargains.chassisRelicLuckAdd
  );
  const chassisDropped = Math.random() < chassisDropChance;

  const clampLootX = (x: number, pad = 96) =>
    Math.max(ab.minX + pad, Math.min(ab.maxX - pad, x));
  const clampLootY = (y: number, padTop = 100, padBot = 165) =>
    Math.max(ab.minY + padTop, Math.min(ab.maxY - padBot, y));

  if (chassisDropped) {
    const unlockedSpecs = world.mawUnlockedSpecialties;
    const chosenSpecialty =
      world.mawPendingBlueprintPriority &&
      unlockedSpecs.includes(world.mawPendingBlueprintPriority)
        ? world.mawPendingBlueprintPriority
        : unlockedSpecs.length > 0
          ? unlockedSpecs[Math.floor(Math.random() * unlockedSpecs.length)]
          : null;

    const allowedModules =
      world.allowedModuleIds.length > 0 ? world.allowedModuleIds : undefined;
    const weapon = chosenSpecialty
      ? rollSpecializedWeaponDrop(areaLevel, unlockedSpecs, {
          forcedSpecialty: chosenSpecialty,
          wardenChanceBoost: 0.18 + taunt.orbBonusChance * 0.5 + wardenLuckAdd,
          allowedModuleIds: allowedModules,
        })
      : rollWeaponDrop(
          areaLevel,
          'boss',
          'ace',
          0.45 + taunt.orbBonusChance,
          allowedModules,
          0.14 + wardenLuckAdd
        );

    if (chosenSpecialty && chosenSpecialty === world.mawPendingBlueprintPriority) {
      specialtyConsumed = chosenSpecialty;
      world.mawPendingBlueprintPriority = null;
    }

    const weaponDropId = world.nextLootId++;
    const dropX = clampLootX(e.x - 42, 110);
    const dropY = clampLootY(e.y, 110, 175);
    world.stageDropsSpawned.push({
      id: weaponDropId,
      kind: 'weapon',
      itemLevel: weapon.itemLevel,
      rarity: weapon.rarity,
      label: weapon.name,
      collected: false,
    });
    world.lootDrops.push({
      id: weaponDropId,
      x: dropX,
      y: dropY,
      vx: -14,
      vy: 10,
      age: 0,
      maxAge: 36,
      kind: 'weapon',
      rarity: weapon.rarity,
      itemLevel: weapon.itemLevel,
      label: weapon.name,
      weapon,
    });
    world.mawChassisDroppedRun += 1;
  }

  // 2. Guaranteed Craft Orb + Predator Scent bonus Orbs + extra Orb chance from Taunt Tier & Warden's Eye refit
  const orbCount =
    1 +
    compiledBargains.extraBossOrbs +
    (Math.random() < Math.min(0.88, 0.25 + taunt.orbBonusChance + orbLuckBonus) ? 1 : 0);
  for (let oi = 0; oi < orbCount; oi += 1) {
    const orbId = rollRandomCraftOrb();
    const orbMeta = CRAFT_ORB_META[orbId];
    const ox = clampLootX(e.x + 30 + oi * 38, 86);
    const oy = clampLootY(e.y + (oi % 2 === 0 ? -12 : 18), 96, 170);
    world.lootDrops.push({
      id: world.nextLootId++,
      x: ox,
      y: oy,
      vx: 10 + oi * 5,
      vy: 8,
      age: 0,
      maxAge: 36,
      kind: 'orb',
      rarity: orbMeta.rarity,
      label: orbMeta.name,
      craftOrbId: orbId,
    });
  }
  world.mawOrbsDroppedRun += orbCount;

  // 3. Physical 5× Abyssal Shard Jackpot crystals (5 gleaming shards bursting outward!)
  const totalJackpot = getMawBossShardJackpot(depth, shardYieldMult, world.mawTauntTier);
  const crystalCount = 5;
  const perCrystal = Math.max(1, Math.floor(totalJackpot / crystalCount));
  const remainder = totalJackpot - perCrystal * crystalCount;
  for (let ci = 0; ci < crystalCount; ci += 1) {
    const amt = perCrystal + (ci === 0 ? remainder : 0);
    const a = (ci / crystalCount) * Math.PI * 2 - Math.PI / 2;
    const sx = clampLootX(e.x + Math.cos(a) * 58, 60);
    const sy = clampLootY(e.y + Math.sin(a) * 44, 64, 150);
    world.lootDrops.push({
      id: world.nextLootId++,
      x: sx,
      y: sy,
      vx: Math.cos(a) * 26,
      vy: Math.sin(a) * 20,
      age: 0,
      maxAge: 90,
      kind: 'shard',
      rarity: 'warden',
      label: `${amt} Shards`,
      shardAmount: amt,
    });
  }

  // 4. Twin Endgame Synergy: M-10+ Bosses carry a repeat Keystone Relic chase drop chance!
  if (depth >= 10) {
    const mawRelicChance = Math.min(
      0.55,
      (depth >= 20 ? 0.28 : 0.18) + compiledBargains.chassisRelicLuckAdd
    );
    if (Math.random() < mawRelicChance) {
      ctx.spawnPhysicalLoot(
        clampLootX(e.x, 110),
        clampLootY(e.y - 26, 100, 175),
        'relic',
        areaLevel,
        'boss',
        'mythic',
        0.35
      );
    }
  }

  // 5. Experimental Mythic Chase Drops (strictly gated on experimentalMythics && deep Maw M-20+/M-25+)
  if (world.experimentalMythics && depth >= 20) {
    const mythicModChance = Math.min(0.09, 0.04 + Math.floor((depth - 20) / 5) * 0.015);
    if (Math.random() < mythicModChance) {
      spawnMythicChaseLoot(
        world,
        clampLootX(e.x - 42, 100),
        clampLootY(e.y - 12, 96, 165),
        'module',
        areaLevel
      );
    }
    if (depth >= 25) {
      const mythicWeaponChance = Math.min(0.05, 0.025 + Math.floor((depth - 25) / 5) * 0.008);
      if (Math.random() < mythicWeaponChance) {
        spawnMythicChaseLoot(
          world,
          clampLootX(e.x + 42, 100),
          clampLootY(e.y - 12, 96, 165),
          'weapon',
          areaLevel
        );
      }
    }
  }

  ctx.onMawBossChaseDrop?.({
    depth,
    specialtyConsumed: specialtyConsumed ?? undefined,
    chassisDropped,
    orbsDropped: orbCount,
  });

  world.bossLootWindowSec = 4.0;
  spawnFloatingText(
    world,
    e.x,
    e.y - 34,
    chassisDropped
      ? `${displayTitle} SLAIN · +${totalJackpot} SHARDS & CHASE CHASSIS!`
      : `${displayTitle} SLAIN · +${totalJackpot} SHARDS & ${orbCount > 1 ? `${orbCount} ORBS` : 'CRAFT ORB'}!`,
    chassisDropped ? '#FDE047' : '#2DD4BF',
    1.36
  );

  return true;
}

/**
 * Leviathan-Cat Charybdis (`boss_maw_leviathan`) — Apex Sovereign of The Final Maw.
 *
 * Cross-boss uniqueness contract (verified by `scripts/bossAudit.ts`):
 * - Solo apex boss (0 adds), 3 scripted phases (100-67% / 66-34% / 33-0%),
 *   with active figure-8 mobility so zero stationary safe spots exist.
 * - Zero beams, zero dive-slams, zero giant yarn balls, zero web slow zones,
 *   zero bone-cages, zero void gravity wells.
 * - Signature Mechanic 1: Abyssal Lantern Lure & Notched Ring-Gate (`mawLanterns`).
 * - Signature Mechanic 2: Lateral Maw Jaw-Snap Cross-Barrage (`mawJawRails`).
 * - Signature Mechanic 3: Alternating Crescent Tidal Fan sweeping Barnaby's flanks.
 * - Deep Maw Cumulative Mutations:
 *   - M-15+ `trench_undertow`: Alternates horizontal and vertical Jaw-Snap plunge rails.
 *   - M-25+ `abyssal_twin_lure`: Lantern Ring-Gates slowly rotate their safe notch during telegraph.
 *   - M-35+ `echo_leviathan`: Below 50% HP, spectral echo mirrors a Jaw-Snap or Tidal Fan.
 */
export const bossMawLeviathanHandler: EnemyArchetypeHandler = {
  kind: 'boss_maw_leviathan',
  isBoss: true,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: () => 78,
  getScoreValue: () => 8500,
  getBaseDropChance: () => ENEMY_DROP_RATES.boss_primary,
  getInitialFireCooldown: () => 0.85,

  initSpawn() {
    return {
      x: WORLD_W * 0.5,
      y: -115,
      vx: 0,
      vy: 105,
      targetX: WORLD_W * 0.5,
      targetY: 152,
    };
  },

  update(e, ctx, dt, angleToPlayer) {
    const world = ctx.world;
    const ab = world.arenaBounds;
    const centerX = (ab.minX + ab.maxX) * 0.5;
    const halfSpanX = Math.max(120, (ab.maxX - ab.minX) * 0.5 - 125);
    const hpRatio = e.hp / Math.max(1, e.maxHp);
    const nextPhase: 1 | 2 | 3 = hpRatio <= 0.34 ? 3 : hpRatio <= 0.67 ? 2 : 1;

    if ((e.bossSpecialChatterCooldown ?? 0) > 0) {
      e.bossSpecialChatterCooldown = Math.max(
        0,
        (e.bossSpecialChatterCooldown ?? 0) - dt
      );
    }

    // Scripted Phase Transitions: clean bullet purge + 1.05s recovery breather
    // without interrupting an active telegraph, abyssal lantern, or jaw rail.
    const isBusyInAction =
      e.telegraphTimer > 0 ||
      world.mawLanterns.some((l) => l.ownerEnemyId === e.id) ||
      world.mawJawRails.some((r) => r.ownerEnemyId === e.id);
    if (nextPhase > e.phase && !isBusyInAction) {
      e.phase = nextPhase;
      e.phaseShiftTimer = 0.9;
      e.bossStepIndex = 0;
      e.bossLullTimer = 1.05;
      e.fireCooldown = 0.25;
      e.telegraphTimer = 0;
      world.mawLanterns = world.mawLanterns.filter((l) => l.ownerEnemyId !== e.id);
      world.mawJawRails = world.mawJawRails.filter((r) => r.ownerEnemyId !== e.id);

      soundEngine.playBossHorn();
      soundEngine.playMawSonarPing();
      world.shakeMagnitude = 12;
      spawnBlastRing(world, e.x, e.y, 148, '#2DD4BF', false);
      spawnExplosionParticles(world, e.x, e.y, '#FDE68A', 22);
      spawnFloatingText(
        world,
        e.x,
        e.y + 78,
        e.phase === 2 ? 'CHARYBDIS · ABYSSAL LANTERN AWAKENED!' : 'CHARYBDIS · MAW FRENZY!',
        '#2DD4BF',
        1.32
      );
      return 'keep';
    }

    const mawDepth = world.isFinalMawRun ? Math.max(1, world.mawDepth) : 5;
    const activeMuts = getCumulativeMawMutations(mawDepth);
    const compiledBargains = compileActiveMawBargains(world.mawActiveBargains);
    const depthPaceBonus = 1 + Math.min(0.22, Math.max(0, mawDepth - 5) * 0.008);

    // M-35+ Cumulative Mutation: Echo Leviathan spectral mirror below 50% HP
    if (
      world.isFinalMawRun &&
      activeMuts.includes('echo_leviathan') &&
      hpRatio <= 0.5 &&
      !e.mawEchoTriggered &&
      e.y >= ab.minY + 90
    ) {
      e.mawEchoTriggered = true;
      const mirrorX = Math.max(
        ab.minX + 120,
        Math.min(ab.maxX - 120, ab.minX + (ab.maxX - e.x))
      );
      const mirrorY = Math.max(ab.minY + 115, Math.min(ab.minY + 210, e.y + 16));
      world.mawEchoPhantom = {
        active: true,
        x: mirrorX,
        y: mirrorY,
        age: 0,
        telegraphSec: 0.85,
        duration: 2.35,
        mirroredAction: Math.random() < 0.5 ? 'jaw_snap' : 'tidal_fan',
        fired: false,
        level: e.level,
      };
      soundEngine.playMawSonarPing();
      spawnBlastRing(world, mirrorX, mirrorY, 96, '#5EEAD4', false);
      spawnFloatingText(
        world,
        mirrorX,
        mirrorY - 34,
        'ECHO LEVIATHAN MIRRORS THE TRENCH!',
        '#5EEAD4',
        1.24
      );
    }

    // Active figure-8 trench patrol bounded inside active arenaBounds
    const phasePace =
      (e.phase === 3 ? 1.42 : e.phase === 2 ? 1.24 : 1.06) * depthPaceBonus;
    const swayX = Math.min(310, halfSpanX);
    const desiredX = centerX + Math.sin(e.stateTimer * 0.78 * phasePace) * swayX;
    const desiredY =
      ab.minY + 154 + Math.sin(e.stateTimer * 1.56 * phasePace) * 44;

    const prevX = e.x;
    const prevY = e.y;
    const lerpRate = e.y < ab.minY + 110 ? 3.2 : 4.2;
    e.x += (desiredX - e.x) * Math.min(1, lerpRate * dt);
    e.y += (desiredY - e.y) * Math.min(1, lerpRate * dt);
    e.vx = (e.x - prevX) / Math.max(0.001, dt);
    e.vy = (e.y - prevY) / Math.max(0.001, dt);
    e.angle = Math.PI / 2 + Math.max(-0.18, Math.min(0.18, e.vx * 0.0007));

    if (e.y < ab.minY + 92) {
      return 'keep';
    }

    // Crisp breathing lull between choreography cycles
    if ((e.bossLullTimer ?? 0) > 0) {
      e.bossLullTimer = Math.max(0, (e.bossLullTimer ?? 0) - dt);
      return 'keep';
    }

    e.fireCooldown -= dt;
    if (e.fireCooldown > 0) {
      return 'keep';
    }

    const stepIdx = e.bossStepIndex ?? 0;
    const step = stepIdx % 4;
    const cycleNum = Math.floor(stepIdx / 4);
    e.bossStepIndex = stepIdx + 1;
    const tauntTier = world.isFinalMawRun ? world.mawTauntTier : 0;
    const depthSpeedBonus = 1 + Math.min(0.18, Math.max(0, mawDepth - 5) * 0.006);
    const speedBonus = (1 + tauntTier * 0.04) * depthSpeedBonus;

    if (step === 0) {
      // Step 0: Aimed Crescent Tidal Fan (sweeping left/right flanks to prevent corner camping)
      const atk = getScaledEnemyAttack('maw_lantern_orb', e.level);
      const fanCount = e.phase === 3 ? 9 : e.phase === 2 ? 7 : 6;
      const spread = e.phase === 3 ? 1.18 : 1.02;
      const aimCenter = angleToPlayer;
      for (let i = 0; i < fanCount; i += 1) {
        const frac = fanCount > 1 ? i / (fanCount - 1) - 0.5 : 0;
        const a = aimCenter + frac * spread;
        const spd = (236 + (1 - Math.abs(frac) * 2) * 36) * speedBonus;
        spawnEnemyBullet(
          world,
          e.x + Math.cos(a) * 44,
          e.y + 24 + Math.sin(a) * 28,
          a,
          spd,
          ENEMY_BULLET_RADII.void_star,
          'void_star',
          atk,
          5.4
        );
      }
      e.fireCooldown = (e.phase === 3 ? 0.72 : 0.84) / depthPaceBonus;
      e.bossLullTimer = 0.2;
    } else if (step === 1) {
      // Step 1: Signature Mechanic 1 — Abyssal Lantern Lure & Notched Ring-Gate!
      const lanternAtk = getScaledEnemyAttack('maw_lantern_orb', e.level);
      const baseLanternCount = e.phase === 3 ? 2 : 1;
      const lanternCount = Math.min(4, baseLanternCount + compiledBargains.extraLanterns);
      const hasRotatingNotch = activeMuts.includes('abyssal_twin_lure');
      const padX = Math.min(150, (ab.maxX - ab.minX) * 0.22);

      for (let li = 0; li < lanternCount; li += 1) {
        let lx: number;
        let ly: number;
        if (li === 0) {
          const leadX = world.player.x + (world.player.x > centerX ? -36 : 36);
          lx = Math.max(ab.minX + padX, Math.min(ab.maxX - padX, leadX));
          ly = Math.max(ab.minY + 205, Math.min(ab.maxY - 175, world.player.y - 108));
        } else {
          const sideSign = (li % 2 === 1 ? 1 : -1) * (world.player.x > centerX ? -1 : 1);
          const distOff = 195 + (li - 1) * 55;
          lx = Math.max(
            ab.minX + padX,
            Math.min(ab.maxX - padX, world.player.x + sideSign * distOff)
          );
          ly = Math.max(
            ab.minY + 210,
            Math.min(ab.maxY - 180, world.player.y - 138 + (li - 1) * 42)
          );
        }
        const toPlayer = Math.atan2(world.player.y - ly, world.player.x - lx);
        const shiftSign = lx > centerX ? 1 : -1;
        const gapAngle = toPlayer + shiftSign * 0.56;

        world.mawLanterns.push({
          ownerEnemyId: e.id,
          x: lx,
          y: ly,
          radius: 76,
          pullStrength: e.phase === 3 ? 44 : 36,
          age: 0,
          telegraphSec: e.phase === 3 ? 0.86 : 0.94,
          gapAngle,
          gapHalfAngle: (21 * Math.PI) / 180, // 42° clean navigable gate
          gapRotSpeed: hasRotatingNotch ? (li % 2 === 0 ? 0.62 : -0.62) : 0,
          ringBulletCount: e.phase === 3 ? 20 : 18,
          ringBulletSpeed: (e.phase === 3 ? 228 : 206) * speedBonus,
          damage: lanternAtk.damage,
          accuracy: lanternAtk.accuracy,
        });
      }

      soundEngine.playMawSonarPing();
      if ((e.bossSpecialChatterCooldown ?? 0) <= 0) {
        const castIdx = e.bossSpecialChatterCount ?? 0;
        e.bossSpecialChatterCount = castIdx + 1;
        e.bossSpecialChatterCooldown = 14;
        ctx.onBossSpecialChatter?.('boss_maw_leviathan', 'lantern_ring_gate', castIdx);
      }

      e.fireCooldown = (e.phase === 3 ? 0.95 : 1.08) / depthPaceBonus;
      e.bossLullTimer = 0.25;
    } else if (step === 2) {
      // Step 2: Signature Mechanic 2 — Maw Jaw-Snap Cross-Barrage!
      // M-15+ `trench_undertow` alternates horizontal & vertical plunge rails across casts.
      const fangAtk = getScaledEnemyAttack('maw_jaw_fang', e.level);
      const useVertical = activeMuts.includes('trench_undertow') && cycleNum % 2 === 1;
      const railCount = e.phase >= 2 ? 2 : 1;

      if (useVertical) {
        const clampedX = Math.max(ab.minX + 76, Math.min(ab.maxX - 76, world.player.x));
        for (let ri = 0; ri < railCount; ri += 1) {
          const xPos =
            ri === 0
              ? clampedX
              : clampedX > centerX
                ? Math.max(ab.minX + 76, clampedX - 210)
                : Math.min(ab.maxX - 76, clampedX + 210);
          world.mawJawRails.push({
            ownerEnemyId: e.id,
            y: (ab.minY + ab.maxY) * 0.5,
            x: xPos,
            axis: 'vertical',
            halfHeight: 52,
            age: 0,
            telegraphSec: e.phase === 3 ? 0.82 : 0.9,
            fangCountPerSide: e.phase === 3 ? 4 : 3,
            fangSpeed: (e.phase === 3 ? 380 : 335) * speedBonus,
            laneShiftY: ri % 2 === 0 ? 18 : -18,
            damage: fangAtk.damage,
            accuracy: fangAtk.accuracy,
          });
        }
      } else {
        const clampedY = Math.max(ab.minY + 195, Math.min(ab.maxY - 40, world.player.y));
        for (let ri = 0; ri < railCount; ri += 1) {
          const yPos =
            ri === 0
              ? clampedY
              : clampedY > (ab.minY + ab.maxY) * 0.55
                ? Math.max(ab.minY + 190, clampedY - 195)
                : Math.min(ab.maxY - 40, clampedY + 195);
          world.mawJawRails.push({
            ownerEnemyId: e.id,
            y: yPos,
            axis: 'horizontal',
            halfHeight: 54,
            age: 0,
            telegraphSec: e.phase === 3 ? 0.8 : 0.88,
            fangCountPerSide: e.phase === 3 ? 4 : 3,
            fangSpeed: (e.phase === 3 ? 390 : 345) * speedBonus,
            laneShiftY: ri % 2 === 0 ? 18 : -18,
            damage: fangAtk.damage,
            accuracy: fangAtk.accuracy,
          });
        }
      }

      if ((e.bossSpecialChatterCooldown ?? 0) <= 0) {
        const castIdx = e.bossSpecialChatterCount ?? 0;
        e.bossSpecialChatterCount = castIdx + 1;
        e.bossSpecialChatterCooldown = 14;
        ctx.onBossSpecialChatter?.('boss_maw_leviathan', 'jaw_snap_barrage', castIdx);
      }

      e.fireCooldown = (e.phase === 3 ? 1.0 : 1.12) / depthPaceBonus;
      e.bossLullTimer = 0.25;
    } else {
      // Step 3: Counter-Rotating Abyssal Diamond Crossfire (keeps flanks honest, followed by brief cycle breather)
      const heavyAtk = getScaledEnemyAttack('maw_heavy', e.level);
      const spokes = e.phase === 3 ? 12 : e.phase === 2 ? 10 : 8;
      e.spiralAngle += 0.37;
      for (let k = 0; k < spokes; k += 1) {
        const a = e.spiralAngle + (k / spokes) * Math.PI * 2;
        spawnEnemyBullet(
          world,
          e.x + Math.cos(a) * 34,
          e.y + 18 + Math.sin(a) * 26,
          a,
          (212 + (k % 2) * 30) * speedBonus,
          ENEMY_BULLET_RADII.boss_diamond,
          'boss_diamond',
          heavyAtk,
          5.6
        );
      }
      e.fireCooldown = (e.phase === 3 ? 0.22 : 0.3) / depthPaceBonus;
      e.bossLullTimer = 0.8;
    }

    return 'keep';
  },

  onDeath(e, ctx) {
    return awardFinalMawBossRewards(e, ctx, 'CHARYBDIS');
  },

  drawSprite(ctx, e, sprite, flash, totalTime) {
    const spawnS = computeSpawnScale(e);
    const rec = computeRecoilKinematics(e, 7.5);
    const jolt = computeHitJolt(e);
    const swimBob = Math.sin(totalTime * 2.4 + e.id) * 5.5;
    const drawW = 248;
    const drawH = drawW * (sprite.height / sprite.width);

    ctx.save();
    ctx.translate(jolt.jitterX, swimBob + rec.kickY);
    ctx.rotate(e.angle - Math.PI / 2);
    ctx.scale(spawnS * rec.scaleX * jolt.scaleX, spawnS * rec.scaleY * jolt.scaleY);

    // Subtle bioluminescent abyssal teal aura behind Charybdis
    const aura = ctx.createRadialGradient(0, 0, 26, 0, 0, 128);
    aura.addColorStop(0, e.phase === 3 ? 'rgba(253, 224, 71, 0.32)' : 'rgba(45, 212, 191, 0.28)');
    aura.addColorStop(0.6, 'rgba(13, 148, 136, 0.14)');
    aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 128, 0, Math.PI * 2);
    ctx.fill();

    const isChomping = (e.recoilTimer ?? 0) > 0 || (e.phaseShiftTimer ?? 0) > 0;
    const isCharging = e.telegraphTimer > 0 || e.fireCooldown < 0.35;
    const frameIdx = isChomping ? 2 : isCharging ? 1 : 0;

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
      frameIdx
    );

    // Animated swaying bioluminescent golden angler-lure lantern above Charybdis's brow
    const lureSwayX = Math.sin(totalTime * 3.1 + e.id) * 8;
    const lureY = -drawH * sprite.pivotY + drawH * 0.72 + Math.cos(totalTime * 2.4) * 3;
    const lurePulse = isCharging ? 1.35 : isChomping ? 1.5 : 0.92 + Math.sin(totalTime * 6.2) * 0.16;
    const lureR = 14 * lurePulse;
    const lureGrad = ctx.createRadialGradient(lureSwayX, lureY, 1.5, lureSwayX, lureY, lureR);
    lureGrad.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
    lureGrad.addColorStop(0.4, 'rgba(253, 224, 71, 0.65)');
    lureGrad.addColorStop(1, 'rgba(45, 212, 191, 0)');
    ctx.fillStyle = lureGrad;
    ctx.beginPath();
    ctx.arc(lureSwayX, lureY, lureR, 0, Math.PI * 2);
    ctx.fill();

    drawBossPhaseDamageOverlay(ctx, e, drawW, drawH, totalTime, 'void');
    ctx.restore();
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#0F2A33';
    ctx.strokeStyle = '#2DD4BF';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, e.radius * 0.96, e.radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing golden angler lure eye
    ctx.fillStyle = '#FDE68A';
    ctx.beginPath();
    ctx.arc(0, e.radius * 0.25, 11, 0, Math.PI * 2);
    ctx.fill();
  },
};
