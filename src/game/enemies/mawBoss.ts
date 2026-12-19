import { soundEngine } from '../audio';
import { CRAFT_ORB_META, rollRandomCraftOrb } from '../craftOrbs';
import { getScaledEnemyAttack } from '../defenseCompiler';
import { spawnMythicChaseLoot, spawnSolarSignetDrop } from '../engine/lootSystem';
import {
  clearEnemyBulletsNear,
  ENEMY_BULLET_RADII,
  EnemyUnit,
  EngineWorldState,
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
  compileActiveMawCatalysts,
  getMawAreaLevel,
  getMawBossShardJackpot,
  getMawBossSignetDropChance,
  MAW_TAUNT_TIERS,
  MAW_VOID_INVERSION_DEPTH,
} from '../mawUpgrades';
import { ENEMY_DROP_RATES } from '../progression';
import {
  computeHitJolt,
  computeRecoilKinematics,
  computeSpawnScale,
  drawBossPhaseDamageOverlay,
} from '../unitAnimations';
import { drawUnitSpriteWithFlash, hasOtherLivingBoss, spawnCanonicalBossSpoils } from './shared';
import type { EnemyArchetypeHandler, EnemyBehaviorContext } from './types';

/**
 * Shared Final Maw Boss-Only Chase Drops reward flow used by both
 * Leviathan-Cat Charybdis and M-25+ Sunken Apex guest hijack bosses.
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
  world.mawVortexes = [];
  world.mawEchoPhantom = null;
  clearEnemyBulletsNear(world, WORLD_W * 0.5, WORLD_H * 0.5, 2200);
  spawnBlastRing(world, e.x, e.y, 178, '#2DD4BF', true);
  spawnBlastRing(world, e.x, e.y, 118, '#FDE68A', true);
  spawnExplosionParticles(world, e.x, e.y, '#2DD4BF', 28);
  spawnExplosionParticles(world, e.x, e.y, '#F5B041', 22);

  // Non-Maw (Direct Boss Sandbox, or a Final Maw contract: Phase 4) clean wrap
  if (!world.isFinalMawRun || world.isSandboxRun) {
    const otherBossAlive = hasOtherLivingBoss(world, e.id);
    if (world.activeBounty && !world.isSandboxRun) {
      // Contract sortie: Charybdis drops ordinary boss spoils into the strongbox (no Shard
      // jackpot or Signet rolls; the strongbox pays the contract's Shards on clear).
      spawnCanonicalBossSpoils(e, ctx, { dx: -30, dy: 16 }, { dx: 34, dy: 24 }, { dx: 0, dy: 58 }, true);
    }
    // Double Boss contracts: the stage ends only when the companion is down too.
    if (!otherBossAlive) world.bossLootWindowSec = 3.2;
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

  // Final Maw Boss-Only Chase Drops: Solar Signet Key rolls, Craft Orbs, 5x Shard Jackpot & Keystone Relics!
  // (Specialized Weapon Chassis are exclusive to L-10 Apex Solarius.)
  const depth = world.mawDepth;
  const areaLevel = Math.min(90, getMawAreaLevel(depth));
  const taunt = MAW_TAUNT_TIERS[world.mawTauntTier];
  const bonuses = world.mawBonuses;
  const compiledBargains = compileActiveMawBargains(world.mawActiveBargains);
  const compiledCatalysts = compileActiveMawCatalysts(
    world.mawActiveCatalysts,
    bonuses?.catalystPotencyMult ?? 1
  );
  const shardYieldMult =
    (bonuses?.shardYieldMult ?? 1) *
    compiledBargains.shardMult *
    compiledCatalysts.shardMult;
  const orbLuckBonus = Math.max(0, (bonuses?.orbLuckMult ?? 1) - 1);

  world.mawBossesSlainRun += 1;
  world.mawBossDefeatedThisDepth = true;

  const clampLootX = (x: number, pad = 96) =>
    Math.max(ab.minX + pad, Math.min(ab.maxX - pad, x));
  const clampLootY = (y: number, padTop = 100, padBot = 165) =>
    Math.max(ab.minY + padTop, Math.min(ab.maxY - padBot, y));

  // 1. Solar Signet Boss Key (Guaranteed 1x on first Maw M-10 Void Inversion; otherwise 10%+ scaling roll)
  const isFirstVoidInversion =
    depth >= MAW_VOID_INVERSION_DEPTH &&
    !world.mawPriorVoidBreach &&
    !world.mawStarterSignetGranted;
  const signetDropChance = getMawBossSignetDropChance(
    depth,
    world.mawTauntTier,
    bonuses?.signetBossChanceAdd ?? 0,
    compiledCatalysts.signetBossMult
  );
  let signetsDropped = 0;
  if (isFirstVoidInversion) {
    world.mawStarterSignetGranted = true;
    signetsDropped = 1;
    spawnSolarSignetDrop(
      world,
      clampLootX(e.x - 42, 110),
      clampLootY(e.y, 110, 175),
      1,
      'VOID INVERSION · SOLAR SIGNET KEY!'
    );
  } else if (Math.random() < signetDropChance) {
    signetsDropped = 1;
    spawnSolarSignetDrop(
      world,
      clampLootX(e.x - 42, 110),
      clampLootY(e.y, 110, 175),
      1
    );
  }

  // 2. Guaranteed Craft Orb + Predator Scent / Gilded Incense Catalyst bonus Orbs + extra Orb chance
  const orbCount =
    1 +
    compiledBargains.extraBossOrbs +
    compiledCatalysts.extraBossOrbs +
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
    chassisDropped: false,
    orbsDropped: orbCount,
  });

  world.bossLootWindowSec = 4.0;
  spawnFloatingText(
    world,
    e.x,
    e.y - 34,
    signetsDropped > 0
      ? `${displayTitle} SLAIN · +${totalJackpot} SHARDS & SOLAR SIGNET KEY!`
      : `${displayTitle} SLAIN · +${totalJackpot} SHARDS & ${orbCount > 1 ? `${orbCount} ORBS` : 'CRAFT ORB'}!`,
    signetsDropped > 0 ? '#FDE047' : '#2DD4BF',
    1.36
  );

  return true;
}

// ==================== CHARYBDIS MODULAR MECHANIC HELPERS ====================

function fireCrescentTidalFan(
  e: EnemyUnit,
  world: EngineWorldState,
  aimCenter: number,
  fanCount: number,
  spread: number,
  speedBonus: number
): void {
  const atk = getScaledEnemyAttack('maw_lantern_orb', e.level);
  for (let i = 0; i < fanCount; i += 1) {
    const frac = fanCount > 1 ? i / (fanCount - 1) - 0.5 : 0;
    const a = aimCenter + frac * spread;
    const spd = (238 + (1 - Math.abs(frac) * 2) * 38) * speedBonus;
    spawnEnemyBullet(
      world,
      e.x + Math.cos(a) * 44,
      e.y + 24 + Math.sin(a) * 28,
      a,
      spd,
      ENEMY_BULLET_RADII.void_star,
      'void_star',
      atk,
      5.4,
      undefined,
      undefined,
      false,
      'boss_maw_leviathan'
    );
  }
}

function fireFlankPincerVolley(
  e: EnemyUnit,
  world: EngineWorldState,
  aimCenter: number,
  speedBonus: number
): void {
  const atk = getScaledEnemyAttack('maw_lantern_orb', e.level);
  const finOffsets = [-56, 56];
  for (let side = 0; side < finOffsets.length; side += 1) {
    const ox = finOffsets[side];
    const sideSign = side === 0 ? -1 : 1;
    for (let k = 0; k < 3; k += 1) {
      const a = aimCenter + sideSign * (0.24 + k * 0.17);
      const spd = (242 + k * 24) * speedBonus;
      spawnEnemyBullet(
        world,
        e.x + ox,
        e.y + 18,
        a,
        spd,
        ENEMY_BULLET_RADII.void_star,
        'void_star',
        atk,
        5.2,
        undefined,
        undefined,
        false,
        'boss_maw_leviathan'
      );
    }
  }
}

function fireDiamondCrossfire(
  e: EnemyUnit,
  world: EngineWorldState,
  spokes: number,
  speedBonus: number,
  counterSpiral: boolean
): void {
  const heavyAtk = getScaledEnemyAttack('maw_heavy', e.level);
  e.spiralAngle += 0.37;
  for (let k = 0; k < spokes; k += 1) {
    const a = e.spiralAngle + (k / spokes) * Math.PI * 2;
    spawnEnemyBullet(
      world,
      e.x + Math.cos(a) * 34,
      e.y + 18 + Math.sin(a) * 26,
      a,
      (214 + (k % 2) * 30) * speedBonus,
      ENEMY_BULLET_RADII.boss_diamond,
      'boss_diamond',
      heavyAtk,
      5.6,
      undefined,
      undefined,
      false,
      'boss_maw_leviathan'
    );
  }
  // M-50 Abyssal Maelstrom: counter-rotating inner teal star surge
  if (counterSpiral) {
    const starAtk = getScaledEnemyAttack('maw_lantern_orb', e.level);
    const innerSpokes = 8;
    const revAngle = -e.spiralAngle * 1.15 + Math.PI / innerSpokes;
    for (let k = 0; k < innerSpokes; k += 1) {
      const a = revAngle + (k / innerSpokes) * Math.PI * 2;
      spawnEnemyBullet(
        world,
        e.x + Math.cos(a) * 26,
        e.y + 18 + Math.sin(a) * 22,
        a,
        186 * speedBonus,
        ENEMY_BULLET_RADII.void_star,
        'void_star',
        starAtk,
        5.8,
        undefined,
        undefined,
        false,
        'boss_maw_leviathan'
      );
    }
  }
}

function spawnCharybdisLanterns(
  e: EnemyUnit,
  world: EngineWorldState,
  opts: {
    baseCount: number;
    extraLanterns: number;
    hasTwinLure: boolean;
    speedBonus: number;
  }
): void {
  const ab = world.arenaBounds;
  const centerX = (ab.minX + ab.maxX) * 0.5;
  const lanternAtk = getScaledEnemyAttack('maw_lantern_orb', e.level);
  // M-20+ Abyssal Twin-Lure deploys flanked pairs minimum + rotating safe notch
  const minBase = opts.hasTwinLure ? Math.max(2, opts.baseCount) : opts.baseCount;
  const lanternCount = Math.min(4, minBase + opts.extraLanterns);
  const padX = Math.min(150, (ab.maxX - ab.minX) * 0.22);

  for (let li = 0; li < lanternCount; li += 1) {
    let lx: number;
    let ly: number;
    if (li === 0) {
      const leadX = world.player.x + (world.player.x > centerX ? -38 : 38);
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
    const gapAngle = toPlayer + shiftSign * 0.54;

    world.mawLanterns.push({
      ownerEnemyId: e.id,
      x: lx,
      y: ly,
      radius: 76,
      pullStrength: e.phase === 3 ? 44 : 36,
      age: 0,
      telegraphSec: e.phase === 3 ? 0.84 : 0.92,
      gapAngle,
      gapHalfAngle: (21 * Math.PI) / 180, // 42° clean navigable gate
      gapRotSpeed: opts.hasTwinLure ? (li % 2 === 0 ? 0.68 : -0.68) : 0,
      ringBulletCount: e.phase === 3 ? 20 : 18,
      ringBulletSpeed: (e.phase === 3 ? 228 : 208) * opts.speedBonus,
      damage: lanternAtk.damage,
      accuracy: lanternAtk.accuracy,
    });
  }
}

function spawnCharybdisJawRails(
  e: EnemyUnit,
  world: EngineWorldState,
  opts: {
    railCount: number;
    useVertical: boolean;
    orthogonalCross: boolean;
    speedBonus: number;
  }
): void {
  const ab = world.arenaBounds;
  const centerX = (ab.minX + ab.maxX) * 0.5;
  const fangAtk = getScaledEnemyAttack('maw_jaw_fang', e.level);

  if (opts.orthogonalCross) {
    // M-10+ Phase 3 Climax: intersecting horizontal + vertical plunge rails with staggered timing
    const clampedY = Math.max(ab.minY + 195, Math.min(ab.maxY - 44, world.player.y));
    const clampedX = Math.max(ab.minX + 78, Math.min(ab.maxX - 78, world.player.x));
    world.mawJawRails.push(
      {
        ownerEnemyId: e.id,
        y: clampedY,
        axis: 'horizontal',
        halfHeight: 54,
        age: 0,
        telegraphSec: 0.78,
        fangCountPerSide: 4,
        fangSpeed: 390 * opts.speedBonus,
        laneShiftY: 18,
        damage: fangAtk.damage,
        accuracy: fangAtk.accuracy,
      },
      {
        ownerEnemyId: e.id,
        y: (ab.minY + ab.maxY) * 0.5,
        x: clampedX,
        axis: 'vertical',
        halfHeight: 52,
        age: 0,
        telegraphSec: 0.9,
        fangCountPerSide: 4,
        fangSpeed: 375 * opts.speedBonus,
        laneShiftY: -18,
        damage: fangAtk.damage,
        accuracy: fangAtk.accuracy,
      }
    );
    return;
  }

  if (opts.useVertical) {
    const clampedX = Math.max(ab.minX + 76, Math.min(ab.maxX - 76, world.player.x));
    for (let ri = 0; ri < opts.railCount; ri += 1) {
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
        telegraphSec: e.phase === 3 ? 0.8 : 0.88,
        fangCountPerSide: e.phase === 3 ? 4 : 3,
        fangSpeed: (e.phase === 3 ? 380 : 338) * opts.speedBonus,
        laneShiftY: ri % 2 === 0 ? 18 : -18,
        damage: fangAtk.damage,
        accuracy: fangAtk.accuracy,
      });
    }
    return;
  }

  const clampedY = Math.max(ab.minY + 195, Math.min(ab.maxY - 40, world.player.y));
  for (let ri = 0; ri < opts.railCount; ri += 1) {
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
      telegraphSec: e.phase === 3 ? 0.78 : 0.86,
      fangCountPerSide: e.phase === 3 ? 4 : 3,
      fangSpeed: (e.phase === 3 ? 390 : 348) * opts.speedBonus,
      laneShiftY: ri % 2 === 0 ? 18 : -18,
      damage: fangAtk.damage,
      accuracy: fangAtk.accuracy,
    });
  }
}

function spawnCharybdisVortexes(
  world: EngineWorldState,
  twinMaelstrom: boolean,
  dirSeed: number
): void {
  const ab = world.arenaBounds;
  const centerX = (ab.minX + ab.maxX) * 0.5;
  const centerY = (ab.minY + ab.maxY) * 0.5 + 48;
  const halfSpanX = Math.max(120, (ab.maxX - ab.minX) * 0.5 - 125);

  if (twinMaelstrom) {
    // M-50 Abyssal Maelstrom: Twin counter-spiraling whirlpool currents flanking the trench!
    const offset = Math.min(225, halfSpanX * 0.72);
    world.mawVortexes = [
      {
        x: centerX - offset,
        y: centerY - 18,
        radius: 176,
        swirlStrength: 66,
        pullStrength: 22,
        age: 0,
        duration: 7.4,
        dir: 1,
      },
      {
        x: centerX + offset,
        y: centerY + 24,
        radius: 176,
        swirlStrength: 66,
        pullStrength: 22,
        age: 0,
        duration: 7.4,
        dir: -1,
      },
    ];
    spawnBlastRing(world, centerX - offset, centerY - 18, 92, '#38BDF8', false);
    spawnBlastRing(world, centerX + offset, centerY + 24, 92, '#FDE047', false);
  } else {
    // M-30+ Abyssal Eddy: Single off-center trench whirlpool curving slow ordnance & drift
    const side = world.player.x >= centerX ? 1 : -1;
    const vx = Math.max(
      ab.minX + 150,
      Math.min(ab.maxX - 150, centerX + side * Math.min(180, halfSpanX * 0.62))
    );
    const vy = Math.max(ab.minY + 240, Math.min(ab.maxY - 150, centerY));
    world.mawVortexes = [
      {
        x: vx,
        y: vy,
        radius: 165,
        swirlStrength: 56,
        pullStrength: 18,
        age: 0,
        duration: 6.6,
        dir: dirSeed % 2 === 0 ? 1 : -1,
      },
    ];
    spawnBlastRing(world, vx, vy, 86, '#38BDF8', false);
  }
}

function spawnCharybdisEcho(
  e: EnemyUnit,
  world: EngineWorldState,
  action: 'jaw_snap' | 'tidal_fan' | 'maelstrom_combo'
): void {
  const ab = world.arenaBounds;
  const mirrorX = Math.max(
    ab.minX + 120,
    Math.min(ab.maxX - 120, ab.minX + (ab.maxX - e.x))
  );
  const mirrorY = Math.max(ab.minY + 115, Math.min(ab.minY + 210, e.y + 16));
  const isMaelstrom = action === 'maelstrom_combo';
  world.mawEchoPhantom = {
    active: true,
    x: mirrorX,
    y: mirrorY,
    age: 0,
    telegraphSec: isMaelstrom ? 0.78 : 0.85,
    duration: isMaelstrom ? 2.45 : 2.3,
    mirroredAction: action,
    fired: false,
    level: e.level,
  };
  e.mawEchoTriggered = true;
  e.mawEchoPhaseCount = (e.mawEchoPhaseCount ?? 0) + 1;
  soundEngine.playMawSonarPing();
  spawnBlastRing(world, mirrorX, mirrorY, isMaelstrom ? 116 : 96, isMaelstrom ? '#FDE047' : '#5EEAD4', false);
  spawnFloatingText(
    world,
    mirrorX,
    mirrorY - 34,
    isMaelstrom ? 'ABYSSAL MAELSTROM · ECHO CONVERGENCE!' : 'ECHO LEVIATHAN MIRRORS THE TRENCH!',
    isMaelstrom ? '#FDE047' : '#5EEAD4',
    1.26
  );
}

/**
 * Leviathan-Cat Charybdis (`boss_maw_leviathan`) — Apex Sovereign of The Final Maw.
 *
 * Cross-boss uniqueness contract (verified by `scripts/bossAudit.ts`):
 * - Solo apex boss (0 adds), 3 distinct scripted phases (100-67% / 66-34% / 33-0%) with
 *   instant frame-0 phase-opener attacks and active figure-8 trench mobility.
 * - Zero beams, zero dive-slams, zero giant yarn balls, zero web slow zones,
 *   zero bone-cages, zero void gravity wells, zero cathedral prisms/halos/sundials.
 * - Phase 1 (Trench Stalker): Jaw-Snap Cross-Barrage + Crescent Tidal Fan + Flank Pincer Volley.
 * - Phase 2 (Lantern Awakened): Abyssal Lantern Notched Ring-Gates + Diamond Crossfire + Tidal Current Arc.
 * - Phase 3 (Maw Frenzy Climax): Combined overlapping Lantern Ring-Gates, Jaw-Snaps, Spiral Surge & Trench Eddies.
 * - Cumulative Every-10-Levels Depth Ladder (M-10..M-50):
 *   - M-10 `trench_undertow`: Vertical Jaw-Snap plunge alternation + Phase 3 orthogonal cross-jaws.
 *   - M-20 `abyssal_twin_lure`: Flanked Twin Lantern Ring-Gates with rotating-then-locking 42° notch.
 *   - M-30 `abyssal_eddy`: Live `mawVortexes` trench eddies churned in Phases 2 & 3.
 *   - M-40 `echo_leviathan`: Spectral Echo Charybdis mirrors Jaw-Snap or Tidal Fan on phase breaks & mid-phase.
 *   - M-50 `abyssal_maelstrom`: Twin counter-spiraling Maelstrom vortexes + dual-action Echo combo + counter-spiral surge.
 */
export const bossMawLeviathanHandler: EnemyArchetypeHandler = {
  kind: 'boss_maw_leviathan',
  isBoss: true,
  usesFixedDropChance: true,
  dealsBodyCollisionDamage: true,
  getRadius: () => 78,
  getScoreValue: () => 8500,
  getBaseDropChance: () => ENEMY_DROP_RATES.boss_primary,
  getInitialFireCooldown: () => 0.72,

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

    // Maw contracts fight the contract depth's Charybdis (its cumulative trench mutations).
    const mawDepth = world.isFinalMawRun
      ? Math.max(1, world.mawDepth)
      : world.activeBounty && world.activeStage?.mawDepth
        ? Math.max(5, world.activeStage.mawDepth)
        : 5;
    const activeMuts = getCumulativeMawMutations(mawDepth);
    const hasUndertow = activeMuts.includes('trench_undertow');
    const hasTwinLure = activeMuts.includes('abyssal_twin_lure');
    const hasAbyssalEddy = activeMuts.includes('abyssal_eddy');
    const hasEchoLeviathan = activeMuts.includes('echo_leviathan');
    const hasMaelstrom = activeMuts.includes('abyssal_maelstrom');

    const compiledBargains = compileActiveMawBargains(world.mawActiveBargains);
    const tauntTier = world.isFinalMawRun ? world.mawTauntTier : 0;
    const depthPaceBonus = 1 + Math.min(0.24, Math.max(0, mawDepth - 5) * 0.0055);
    const depthSpeedBonus = 1 + Math.min(0.18, Math.max(0, mawDepth - 5) * 0.004);
    const speedBonus = (1 + tauntTier * 0.04) * depthSpeedBonus;

    // INSTANT FRAME-0 PHASE TRANSITIONS (zero pre-action delay, no isBusyInAction stall!)
    if (nextPhase > e.phase) {
      e.phase = nextPhase;
      e.phaseShiftTimer = 0.85;
      e.telegraphTimer = 0;
      e.bossStepIndex = 1;
      // Cleanly purge stale previous-phase Charybdis hazards + tight safety bubble around Barnaby
      world.mawLanterns = world.mawLanterns.filter((l) => l.ownerEnemyId !== e.id);
      world.mawJawRails = world.mawJawRails.filter((r) => r.ownerEnemyId !== e.id);
      clearEnemyBulletsNear(world, world.player.x, world.player.y, 140);

      soundEngine.playBossHorn();
      soundEngine.playMawSonarPing();
      world.shakeMagnitude = e.phase === 3 ? 14 : 11;

      if (e.phase === 2) {
        // INSTANT P2 OPENER: Abyssal Lantern Notched Ring-Gate(s) + Crescent Tidal Fan
        spawnCharybdisLanterns(e, world, {
          baseCount: 1,
          extraLanterns: compiledBargains.extraLanterns,
          hasTwinLure,
          speedBonus,
        });
        fireCrescentTidalFan(e, world, angleToPlayer, 7, 1.06, speedBonus);
        if (hasAbyssalEddy) {
          spawnCharybdisVortexes(world, false, 0);
        }
        if (hasEchoLeviathan) {
          spawnCharybdisEcho(e, world, 'tidal_fan');
        }
        e.mawChargeCue = 'lantern';
        e.recoilTimer = 0.24;
        spawnBlastRing(world, e.x, e.y, 152, '#2DD4BF', false);
        spawnExplosionParticles(world, e.x, e.y, '#FDE68A', 22);
        spawnFloatingText(
          world,
          e.x,
          e.y + 78,
          'CHARYBDIS · ABYSSAL LANTERN AWAKENED!',
          '#2DD4BF',
          1.34
        );
      } else {
        // INSTANT P3 OPENER: Twin / Orthogonal Cross Jaw-Snap + Abyssal Diamond Crossfire
        // + M-50 Abyssal Maelstrom Twin Vortexes & Dual-Action Echo Combo!
        spawnCharybdisJawRails(e, world, {
          railCount: 2,
          useVertical: false,
          orthogonalCross: hasUndertow,
          speedBonus,
        });
        fireDiamondCrossfire(e, world, 12, speedBonus, hasMaelstrom);
        if (hasMaelstrom) {
          spawnCharybdisVortexes(world, true, 1);
          spawnCharybdisEcho(e, world, 'maelstrom_combo');
        } else {
          if (hasAbyssalEddy) {
            spawnCharybdisVortexes(world, false, 1);
          }
          if (hasEchoLeviathan) {
            spawnCharybdisEcho(e, world, 'jaw_snap');
          }
        }
        e.mawChargeCue = hasMaelstrom ? 'vortex' : 'jaw';
        e.recoilTimer = 0.28;
        spawnBlastRing(world, e.x, e.y, 168, '#FDE047', false);
        spawnBlastRing(world, e.x, e.y, 118, '#2DD4BF', false);
        spawnExplosionParticles(world, e.x, e.y, '#FDE047', 26);
        spawnFloatingText(
          world,
          e.x,
          e.y + 78,
          hasMaelstrom ? 'CHARYBDIS · ABYSSAL MAELSTROM!' : 'CHARYBDIS · MAW FRENZY!',
          hasMaelstrom ? '#FDE047' : '#2DD4BF',
          1.38
        );
      }

      // Single crisp post-opener dodge window (zero stacked double-wait)
      e.bossLullTimer = 0.82;
      e.fireCooldown = 0;
      return 'keep';
    }

    // Active figure-8 trench patrol bounded inside active arenaBounds
    const phasePace =
      (e.phase === 3 ? 1.44 : e.phase === 2 ? 1.24 : 1.08) * depthPaceBonus;
    const swayX = Math.min(310, halfSpanX);
    const desiredX = centerX + Math.sin(e.stateTimer * 0.8 * phasePace) * swayX;
    const desiredY =
      ab.minY + 154 + Math.sin(e.stateTimer * 1.6 * phasePace) * 44;

    const prevX = e.x;
    const prevY = e.y;
    const lerpRate = e.y < ab.minY + 110 ? 3.4 : 4.4;
    e.x += (desiredX - e.x) * Math.min(1, lerpRate * dt);
    e.y += (desiredY - e.y) * Math.min(1, lerpRate * dt);
    e.vx = (e.x - prevX) / Math.max(0.001, dt);
    e.vy = (e.y - prevY) / Math.max(0.001, dt);
    e.angle = Math.PI / 2 + Math.max(-0.18, Math.min(0.18, e.vx * 0.0007));

    if (e.y < ab.minY + 92) {
      return 'keep';
    }

    // Single crisp cadence timer between choreography actions
    if ((e.bossLullTimer ?? 0) > 0) {
      e.bossLullTimer = Math.max(0, (e.bossLullTimer ?? 0) - dt);
      return 'keep';
    }

    if (e.fireCooldown > 0) {
      e.fireCooldown = Math.max(0, e.fireCooldown - dt);
      if (e.fireCooldown > 0) return 'keep';
    }

    const stepIdx = e.bossStepIndex ?? 0;
    e.bossStepIndex = stepIdx + 1;

    if (e.phase === 1) {
      // ==================== PHASE 1: TRENCH STALKER (3-step loop, Jaw-Snaps & Tidal Sweeps) ====================
      const step = stepIdx % 3;
      const cycleNum = Math.floor(stepIdx / 3);

      if (step === 0) {
        // Jaw-Snap Cross-Barrage (M-10+ alternates horizontal and vertical plunge rails)
        const useVertical = hasUndertow && cycleNum % 2 === 1;
        spawnCharybdisJawRails(e, world, {
          railCount: 1,
          useVertical,
          orthogonalCross: false,
          speedBonus,
        });
        e.mawChargeCue = 'jaw';
        e.recoilTimer = 0.2;
        if ((e.bossSpecialChatterCooldown ?? 0) <= 0) {
          const castIdx = e.bossSpecialChatterCount ?? 0;
          e.bossSpecialChatterCount = castIdx + 1;
          e.bossSpecialChatterCooldown = 14;
          ctx.onBossSpecialChatter?.('boss_maw_leviathan', 'jaw_snap_barrage', castIdx);
        }
        e.bossLullTimer = 0.78 / depthPaceBonus;
        e.fireCooldown = 0;
      } else if (step === 1) {
        // Aimed Crescent Tidal Fan
        fireCrescentTidalFan(e, world, angleToPlayer, 6, 1.0, speedBonus);
        e.mawChargeCue = 'spiral';
        e.recoilTimer = 0.18;
        e.bossLullTimer = 0.68 / depthPaceBonus;
        e.fireCooldown = 0;
      } else {
        // Bioluminescent Flank Pincer Volley + cycle breather
        fireFlankPincerVolley(e, world, angleToPlayer, speedBonus);
        e.mawChargeCue = 'jaw';
        e.recoilTimer = 0.18;
        e.bossLullTimer = 0.84;
        e.fireCooldown = 0;
      }
    } else if (e.phase === 2) {
      // ==================== PHASE 2: LANTERN AWAKENED (3-step loop, Lantern Ring-Gates & Spirals) ====================
      const step = stepIdx % 3;
      const cycleNum = Math.floor(stepIdx / 3);

      if (step === 0) {
        // Abyssal Lantern Notched Ring-Gates (M-20+ flanked rotating twin-lures; M-30+ refreshes Trench Eddy)
        spawnCharybdisLanterns(e, world, {
          baseCount: 1,
          extraLanterns: compiledBargains.extraLanterns,
          hasTwinLure,
          speedBonus,
        });
        if (hasAbyssalEddy && world.mawVortexes.length === 0) {
          spawnCharybdisVortexes(world, false, cycleNum);
        }
        soundEngine.playMawSonarPing();
        e.mawChargeCue = 'lantern';
        e.recoilTimer = 0.22;
        if ((e.bossSpecialChatterCooldown ?? 0) <= 0) {
          const castIdx = e.bossSpecialChatterCount ?? 0;
          e.bossSpecialChatterCount = castIdx + 1;
          e.bossSpecialChatterCooldown = 14;
          ctx.onBossSpecialChatter?.('boss_maw_leviathan', 'lantern_ring_gate', castIdx);
        }
        e.bossLullTimer = 0.8 / depthPaceBonus;
        e.fireCooldown = 0;
      } else if (step === 1) {
        // Counter-Rotating Abyssal Diamond Crossfire
        fireDiamondCrossfire(e, world, 10, speedBonus, false);
        e.mawChargeCue = 'spiral';
        e.recoilTimer = 0.2;
        e.bossLullTimer = 0.68 / depthPaceBonus;
        e.fireCooldown = 0;
      } else {
        // Sweeping Tidal Current Arc (+ M-40+ periodic Echo Leviathan mirror) + cycle breather
        fireCrescentTidalFan(e, world, angleToPlayer, 7, 1.14, speedBonus);
        if (hasEchoLeviathan && !world.mawEchoPhantom && cycleNum % 2 === 1) {
          spawnCharybdisEcho(e, world, cycleNum % 4 === 1 ? 'tidal_fan' : 'jaw_snap');
        }
        e.mawChargeCue = 'lantern';
        e.recoilTimer = 0.2;
        e.bossLullTimer = 0.84;
        e.fireCooldown = 0;
      }
    } else {
      // ==================== PHASE 3: MAW FRENZY / ABYSSAL MAELSTROM CLIMAX (4-step combined loop) ====================
      const step = stepIdx % 4;
      const cycleNum = Math.floor(stepIdx / 4);

      if (step === 0) {
        // Combined Overlap: Abyssal Lantern Ring-Gates + Aimed Crescent Tidal Fan
        spawnCharybdisLanterns(e, world, {
          baseCount: 2,
          extraLanterns: compiledBargains.extraLanterns,
          hasTwinLure,
          speedBonus,
        });
        fireCrescentTidalFan(e, world, angleToPlayer, 7, 1.12, speedBonus);
        soundEngine.playMawSonarPing();
        e.mawChargeCue = 'lantern';
        e.recoilTimer = 0.22;
        if ((e.bossSpecialChatterCooldown ?? 0) <= 0) {
          const castIdx = e.bossSpecialChatterCount ?? 0;
          e.bossSpecialChatterCount = castIdx + 1;
          e.bossSpecialChatterCooldown = 14;
          ctx.onBossSpecialChatter?.('boss_maw_leviathan', 'lantern_ring_gate', castIdx);
        }
        e.bossLullTimer = 0.78 / depthPaceBonus;
        e.fireCooldown = 0;
      } else if (step === 1) {
        // Combined Overlap: Dual / Orthogonal Cross Jaw-Snap + Flank Pincer Burst
        spawnCharybdisJawRails(e, world, {
          railCount: 2,
          useVertical: false,
          orthogonalCross: hasUndertow,
          speedBonus,
        });
        fireFlankPincerVolley(e, world, angleToPlayer, speedBonus);
        e.mawChargeCue = 'jaw';
        e.recoilTimer = 0.22;
        if ((e.bossSpecialChatterCooldown ?? 0) <= 0) {
          const castIdx = e.bossSpecialChatterCount ?? 0;
          e.bossSpecialChatterCount = castIdx + 1;
          e.bossSpecialChatterCooldown = 14;
          ctx.onBossSpecialChatter?.('boss_maw_leviathan', 'jaw_snap_barrage', castIdx);
        }
        e.bossLullTimer = 0.76 / depthPaceBonus;
        e.fireCooldown = 0;
      } else if (step === 2) {
        // Abyssal Surge: Refresh M-30 Eddy / M-50 Twin Maelstrom + M-40/50 Echo + Lantern Ring-Gate
        if (hasMaelstrom) {
          if (world.mawVortexes.length < 2) {
            spawnCharybdisVortexes(world, true, cycleNum);
          }
          if (!world.mawEchoPhantom) {
            spawnCharybdisEcho(e, world, 'maelstrom_combo');
          }
        } else {
          if (hasAbyssalEddy && world.mawVortexes.length === 0) {
            spawnCharybdisVortexes(world, false, cycleNum);
          }
          if (hasEchoLeviathan && !world.mawEchoPhantom) {
            spawnCharybdisEcho(e, world, cycleNum % 2 === 0 ? 'jaw_snap' : 'tidal_fan');
          }
        }
        spawnCharybdisLanterns(e, world, {
          baseCount: 1,
          extraLanterns: compiledBargains.extraLanterns,
          hasTwinLure,
          speedBonus,
        });
        e.mawChargeCue = 'vortex';
        e.recoilTimer = 0.22;
        e.bossLullTimer = 0.78 / depthPaceBonus;
        e.fireCooldown = 0;
      } else {
        // Climax: Amplified Spiral Diamond Crossfire (+ M-50 Counter-Spiral) + Jaw-Snap + cycle breather
        fireDiamondCrossfire(e, world, 12, speedBonus, hasMaelstrom);
        spawnCharybdisJawRails(e, world, {
          railCount: 1,
          useVertical: hasUndertow && cycleNum % 2 === 1,
          orthogonalCross: false,
          speedBonus,
        });
        e.mawChargeCue = 'spiral';
        e.recoilTimer = 0.24;
        e.bossLullTimer = 0.84;
        e.fireCooldown = 0;
      }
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
    const swimBob = Math.sin(totalTime * (e.phase === 3 ? 3.1 : 2.4) + e.id) * 5.5;
    const drawW = e.phase === 3 ? 292 : e.phase === 2 ? 274 : 254;
    const drawH = drawW * (sprite.height / sprite.width);

    ctx.save();
    ctx.translate(jolt.jitterX, swimBob + rec.kickY);
    ctx.rotate(e.angle - Math.PI / 2);
    ctx.scale(spawnS * rec.scaleX * jolt.scaleX, spawnS * rec.scaleY * jolt.scaleY);

    // 1. Phase-reactive bioluminescent abyssal aura + rotating brass sonar crest behind Charybdis
    const auraR = e.phase === 3 ? 156 : e.phase === 2 ? 142 : 128;
    const aura = ctx.createRadialGradient(0, 0, 26, 0, 0, auraR);
    if (e.phase === 3) {
      aura.addColorStop(0, 'rgba(253, 224, 71, 0.38)');
      aura.addColorStop(0.55, 'rgba(45, 212, 191, 0.22)');
      aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
    } else if (e.phase === 2) {
      aura.addColorStop(0, 'rgba(245, 197, 99, 0.3)');
      aura.addColorStop(0.55, 'rgba(45, 212, 191, 0.2)');
      aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
    } else {
      aura.addColorStop(0, 'rgba(45, 212, 191, 0.28)');
      aura.addColorStop(0.6, 'rgba(13, 148, 136, 0.14)');
      aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
    }
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle counter-rotating sonar ring arcs in Phase 2 & 3
    if (e.phase >= 2) {
      ctx.save();
      const ringR = e.phase === 3 ? 116 : 102;
      ctx.strokeStyle =
        e.phase === 3 ? 'rgba(253, 224, 71, 0.38)' : 'rgba(94, 234, 212, 0.32)';
      ctx.lineWidth = e.phase === 3 ? 2.6 : 1.8;
      for (let k = 0; k < 3; k += 1) {
        const a0 = totalTime * (e.phase === 3 ? 1.4 : 0.8) + (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, a0, a0 + 0.85);
        ctx.stroke();
      }
      ctx.restore();
    }

    const isChomping = (e.recoilTimer ?? 0) > 0 || (e.phaseShiftTimer ?? 0) > 0;
    const isCharging =
      e.telegraphTimer > 0 || (e.bossLullTimer ?? 0) < 0.28 || e.fireCooldown < 0.25;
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

    // 2. Mechanic-coded swaying bioluminescent angler-lure lantern above Charybdis's brow
    const lureSwayX = Math.sin(totalTime * 3.1 + e.id) * 8;
    const lureY = -drawH * sprite.pivotY + drawH * 0.72 + Math.cos(totalTime * 2.4) * 3;
    const lurePulse = isCharging
      ? 1.4
      : isChomping
        ? 1.62
        : 0.94 + Math.sin(totalTime * 6.2) * 0.16;
    const lureR = (e.phase === 3 ? 18 : 15) * lurePulse;
    const cue = e.mawChargeCue;
    const lureGrad = ctx.createRadialGradient(lureSwayX, lureY, 1.5, lureSwayX, lureY, lureR);
    lureGrad.addColorStop(0, 'rgba(255, 251, 235, 0.96)');
    if (cue === 'jaw') {
      lureGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.72)');
      lureGrad.addColorStop(1, 'rgba(13, 148, 136, 0)');
    } else if (cue === 'vortex') {
      lureGrad.addColorStop(0.45, 'rgba(250, 204, 21, 0.78)');
      lureGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    } else {
      lureGrad.addColorStop(0.45, 'rgba(253, 224, 71, 0.72)');
      lureGrad.addColorStop(1, 'rgba(45, 212, 191, 0)');
    }
    ctx.fillStyle = lureGrad;
    ctx.beginPath();
    ctx.arc(lureSwayX, lureY, lureR, 0, Math.PI * 2);
    ctx.fill();

    // 3. Expanding local sonar flare during instant phase transitions
    if ((e.phaseShiftTimer ?? 0) > 0) {
      const pFrac = 1 - Math.min(1, (e.phaseShiftTimer ?? 0) / 0.85);
      const flareR = 72 + pFrac * 124;
      ctx.strokeStyle =
        e.phase === 3
          ? `rgba(253, 224, 71, ${((1 - pFrac) * 0.75).toFixed(3)})`
          : `rgba(45, 212, 191, ${((1 - pFrac) * 0.7).toFixed(3)})`;
      ctx.lineWidth = 4 * (1 - pFrac * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, flareR, 0, Math.PI * 2);
      ctx.stroke();
    }

    drawBossPhaseDamageOverlay(ctx, e, drawW, drawH, totalTime, 'void');
    ctx.restore();
  },

  drawProceduralFallback(ctx, e, flash) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#0F2A33';
    ctx.strokeStyle = e.phase === 3 ? '#FDE047' : '#2DD4BF';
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
