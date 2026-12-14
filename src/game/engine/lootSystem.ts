import { soundEngine } from '../audio';
import {
  pickDropCategoryForBias,
  resolveModuleDroughtKind,
} from '../campaign';
import {
  createModuleItem,
  rollModuleDrop,
  rollMythicModuleDrop,
  rollMythicWeaponDrop,
  rollWeaponDrop,
} from '../catalog';
import {
  createPowerCubeItem,
  createPrismConduitCube,
  rollPowerCubeDrop,
  rollRelicDrop,
} from '../defenseCatalog';
import {
  CollectedLootPayload,
  EngineWorldState,
  spawnExplosionParticles,
  spawnFloatingText,
  WORLD_H,
  WORLD_W,
} from '../engineState';
import { CRAFT_ORB_META } from '../craftOrbs';
import { getEternalLightCrownMeta } from '../eternalLight';
import { MAW_CATALYST_SPECS } from '../mawUpgrades';
import {
  getEnemyLevel,
  RarityRollSource,
  rollStageDropItemLevel,
} from '../progression';
import { CraftOrbId, MawCatalystId, RARITY_META, Rarity } from '../types';

export function spawnScriptedTutorialModule(
  world: EngineWorldState,
  x: number,
  y: number
): void {
  // Count scripted pair toward stage regular drop diminishing so 1-1 doesn't flood with 4+ drops
  world.stageRegularDropsSpawned += 1;
  const cx = Math.max(110, Math.min(WORLD_W - 110, x));
  const cy = Math.max(84, Math.min(WORLD_H - 120, y));
  // Drop a ready-to-chain starter combo: On-Kill Trigger + Arc Spark (pairs directly with Rivet Bolt!)
  const scriptedPair: Array<{ archetypeId: string; offsetX: number; offsetY: number }> = [
    { archetypeId: 'on_kill_trigger', offsetX: -28, offsetY: -4 },
    { archetypeId: 'arc_spark', offsetX: 28, offsetY: 6 },
  ];
  for (const spec of scriptedPair) {
    const dropId = world.nextLootId++;
    const module = createModuleItem(spec.archetypeId, 'brass', true, 1);
    world.stageDropsSpawned.push({
      id: dropId,
      kind: 'module',
      itemLevel: module.itemLevel,
      rarity: module.rarity,
      label: module.name,
      collected: false,
    });
    world.lootDrops.push({
      id: dropId,
      x: cx + spec.offsetX,
      y: cy + spec.offsetY,
      vx: spec.offsetX * 0.14,
      vy: 6,
      age: 0,
      maxAge: 38,
      kind: 'module',
      rarity: module.rarity,
      itemLevel: module.itemLevel,
      label: module.name,
      module,
      tutorialPair: 'ordnance',
    });
  }
  spawnFloatingText(world, cx, cy - 26, 'COMBO DROPS! SCOOP BOTH', '#F5B041', 1.12);
  spawnExplosionParticles(world, cx, cy, '#F5B041', 14);
}

export function spawnScriptedDefenseCubes(
  world: EngineWorldState,
  x: number,
  y: number
): void {
  // Count scripted pair toward stage regular drop diminishing so 1-2 doesn't flood with extra cubes
  world.stageRegularDropsSpawned += 1;
  const cx = Math.max(110, Math.min(WORLD_W - 110, x));
  const cy = Math.max(84, Math.min(WORLD_H - 120, y));
  // Drop a ready-to-synergize Brass Armor pair: Bulkhead Core (Center) + Riveted Seam (Adj. Armor)
  const scriptedPair: Array<{
    synergyId: 'bulkhead_core' | 'riveted_seam';
    offsetX: number;
    offsetY: number;
  }> = [
    { synergyId: 'bulkhead_core', offsetX: -28, offsetY: -4 },
    { synergyId: 'riveted_seam', offsetX: 28, offsetY: 6 },
  ];
  for (const spec of scriptedPair) {
    const dropId = world.nextLootId++;
    const cube = createPowerCubeItem('armor', 'brass', {
      allowAffix: false,
      synergyId: spec.synergyId,
      itemLevel: 3,
    });
    world.stageDropsSpawned.push({
      id: dropId,
      kind: 'cube',
      itemLevel: cube.itemLevel,
      rarity: cube.rarity,
      label: cube.name,
      collected: false,
    });
    world.lootDrops.push({
      id: dropId,
      x: cx + spec.offsetX,
      y: cy + spec.offsetY,
      vx: spec.offsetX * 0.14,
      vy: 6,
      age: 0,
      maxAge: 38,
      kind: 'cube',
      rarity: cube.rarity,
      itemLevel: cube.itemLevel,
      label: `${cube.name} (${cube.synergy?.name ?? 'Brass'})`,
      cube,
      tutorialPair: 'defense',
    });
  }
  spawnFloatingText(world, cx, cy - 26, 'DEFENSE CUBES! SCOOP BOTH', '#34D399', 1.12);
  spawnExplosionParticles(world, cx, cy, '#34D399', 14);
}

export function spawnPhysicalLoot(
  world: EngineWorldState,
  x: number,
  y: number,
  kind: 'weapon' | 'module' | 'cube' | 'relic',
  itemLevel: number,
  source: RarityRollSource,
  minRarity?: Rarity,
  luckBoost = 0
): void {
  const cx = Math.max(52, Math.min(WORLD_W - 52, x));
  const cy = Math.max(96, Math.min(WORLD_H - 52, y));
  const driftAngle = Math.random() * Math.PI * 2;
  const driftSpeed = 10 + Math.random() * 8;
  const allowedModules =
    world.allowedModuleIds.length > 0 ? world.allowedModuleIds : undefined;
  const areaCap = world.activeStage?.areaLevel ?? itemLevel;
  const dropId = world.nextLootId++;

  // Sky Warden (Epic) drops: Bounty-exclusive below Lv 91, plus Eternal Light Spire Crown boost (Lv 91–140).
  const wardenChanceBoost = world.activeBounty
    ? world.activeBounty.scaling.wardenChanceBoost
    : world.activeStage?.isEternalLight
      ? getEternalLightCrownMeta(world.activeStage.lightCrown ?? world.lightCrown).wardenBoost
      : 0;

  if (kind === 'weapon') {
    world.dropsSinceWeapon = 0;
    world.stageWeaponsSpawned += 1;
    // Active Bounties permit top iLvl up to scaling.lootMaxIlvl.
    // Campaign Acts 1–4 and Eternal Light strictly cap weapons at areaLevel; Endless Dark permits ±2 variance (capped at Lv 90).
    const weaponAreaCap = world.activeBounty
      ? world.activeBounty.scaling.lootMaxIlvl
      : world.activeStage?.isEndlessDark
        ? Math.min(90, areaCap + 2)
        : areaCap;
    const clampedWeaponLevel = Math.max(1, Math.min(itemLevel, weaponAreaCap));
    // Specialized Weapon Chassis drop EXCLUSIVELY from L-10 Apex Solarius (handled directly in solariusBoss.ts).
    const weapon = rollWeaponDrop(
      clampedWeaponLevel,
      source,
      minRarity,
      luckBoost,
      allowedModules,
      wardenChanceBoost
    );
    if (!world.activeBounty && weapon.itemLevel > weaponAreaCap) {
      world.stageWeaponIlvlViolation = true;
    }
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
      x: cx,
      y: cy,
      vx: Math.cos(driftAngle) * driftSpeed,
      vy: Math.sin(driftAngle) * driftSpeed,
      age: 0,
      maxAge: 26,
      kind: 'weapon',
      rarity: weapon.rarity,
      itemLevel: weapon.itemLevel,
      label: weapon.name,
      weapon,
    });
  } else if (kind === 'cube') {
    world.dropsSinceWeapon += 1;
    const cube = rollPowerCubeDrop(
      itemLevel,
      source,
      minRarity,
      luckBoost,
      wardenChanceBoost
    );
    world.stageDropsSpawned.push({
      id: dropId,
      kind: 'cube',
      itemLevel: cube.itemLevel,
      rarity: cube.rarity,
      label: cube.name,
      collected: false,
    });
    world.lootDrops.push({
      id: dropId,
      x: cx,
      y: cy,
      vx: Math.cos(driftAngle) * driftSpeed,
      vy: Math.sin(driftAngle) * driftSpeed,
      age: 0,
      maxAge: 26,
      kind: 'cube',
      rarity: cube.rarity,
      itemLevel: cube.itemLevel,
      label: cube.name,
      cube,
    });
  } else if (kind === 'relic') {
    const relic = rollRelicDrop(world.ownedRelicIds, Math.max(90, itemLevel || areaCap));
    world.lightRelicsDroppedRun += 1;
    world.stageDropsSpawned.push({
      id: dropId,
      kind: 'relic',
      itemLevel: relic.itemLevel ?? areaCap,
      rarity: 'mythic',
      label: relic.name,
      collected: false,
    });
    world.lootDrops.push({
      id: dropId,
      x: cx,
      y: cy,
      vx: Math.cos(driftAngle) * driftSpeed,
      vy: Math.sin(driftAngle) * driftSpeed,
      age: 0,
      maxAge: 34,
      kind: 'relic',
      rarity: 'mythic',
      itemLevel: relic.itemLevel ?? areaCap,
      label: relic.name,
      relic,
    });
  } else {
    world.dropsSinceWeapon += 1;
    // Projectile + Trigger drought protection (priority to Projectile if both hit limit)
    const forcedModuleKind = resolveModuleDroughtKind(
      world.moduleDropsSinceProjectile,
      world.moduleDropsSinceTrigger
    );
    const stageBias = world.activeStage?.dropBias;
    const moduleKindBias =
      stageBias === 'projectile'
        ? 'projectile'
        : stageBias === 'module'
          ? 'support'
          : undefined;
    const module = rollModuleDrop(
      itemLevel,
      source,
      minRarity,
      luckBoost,
      allowedModules,
      forcedModuleKind,
      moduleKindBias,
      wardenChanceBoost
    );
    world.moduleDropsSinceProjectile =
      module.kind === 'projectile' ? 0 : world.moduleDropsSinceProjectile + 1;
    world.moduleDropsSinceTrigger =
      module.kind === 'trigger' ? 0 : world.moduleDropsSinceTrigger + 1;
    world.stageDropsSpawned.push({
      id: dropId,
      kind: 'module',
      itemLevel: module.itemLevel,
      rarity: module.rarity,
      label: module.name,
      collected: false,
    });
    world.lootDrops.push({
      id: dropId,
      x: cx,
      y: cy,
      vx: Math.cos(driftAngle) * driftSpeed,
      vy: Math.sin(driftAngle) * driftSpeed,
      age: 0,
      maxAge: 26,
      kind: 'module',
      rarity: module.rarity,
      itemLevel: module.itemLevel,
      label: module.name,
      module,
    });
  }
}

/**
 * Spawns an Experimental Mythic chase drop (dedicated end-end-game boss reward).
 * Strictly gated behind `world.experimentalMythics === true`.
 */
export function spawnMythicChaseLoot(
  world: EngineWorldState,
  x: number,
  y: number,
  kind: 'module' | 'weapon' | 'cube',
  itemLevel: number
): boolean {
  if (!world.experimentalMythics) return false;
  const cx = Math.max(64, Math.min(WORLD_W - 64, x));
  const cy = Math.max(96, Math.min(WORLD_H - 64, y));
  const driftAngle = Math.random() * Math.PI * 2;
  const driftSpeed = 9 + Math.random() * 6;
  const areaCap = world.activeStage?.areaLevel ?? itemLevel;
  const dropId = world.nextLootId++;

  if (kind === 'module') {
    const mod = rollMythicModuleDrop(itemLevel);
    world.stageDropsSpawned.push({
      id: dropId,
      kind: 'module',
      itemLevel: mod.itemLevel,
      rarity: 'mythic',
      label: mod.name,
      collected: false,
    });
    world.lootDrops.push({
      id: dropId,
      x: cx,
      y: cy,
      vx: Math.cos(driftAngle) * driftSpeed,
      vy: Math.sin(driftAngle) * driftSpeed,
      age: 0,
      maxAge: 42,
      kind: 'module',
      rarity: 'mythic',
      itemLevel: mod.itemLevel,
      label: mod.name,
      module: mod,
    });
    spawnFloatingText(world, cx, cy - 30, `MYTHIC MODULE: ${mod.name.toUpperCase()}!`, '#34D399', 1.32);
    spawnExplosionParticles(world, cx, cy, '#34D399', 24);
    return true;
  }

  if (kind === 'cube') {
    const cube = createPrismConduitCube(itemLevel);
    world.stageDropsSpawned.push({
      id: dropId,
      kind: 'cube',
      itemLevel: cube.itemLevel,
      rarity: 'mythic',
      label: cube.name,
      collected: false,
    });
    world.lootDrops.push({
      id: dropId,
      x: cx,
      y: cy,
      vx: Math.cos(driftAngle) * driftSpeed,
      vy: Math.sin(driftAngle) * driftSpeed,
      age: 0,
      maxAge: 42,
      kind: 'cube',
      rarity: 'mythic',
      itemLevel: cube.itemLevel,
      label: cube.name,
      cube,
    });
    spawnFloatingText(world, cx, cy - 30, 'MYTHIC CUBE: PRISM CONDUIT!', '#34D399', 1.32);
    spawnExplosionParticles(world, cx, cy, '#34D399', 24);
    return true;
  }

  const clampedWeaponLevel = Math.max(1, Math.min(itemLevel, areaCap));
  const allowedModules =
    world.allowedModuleIds.length > 0 ? world.allowedModuleIds : undefined;
  const weapon = rollMythicWeaponDrop(clampedWeaponLevel, allowedModules);
  world.stageDropsSpawned.push({
    id: dropId,
    kind: 'weapon',
    itemLevel: weapon.itemLevel,
    rarity: 'mythic',
    label: weapon.name,
    collected: false,
  });
  world.lootDrops.push({
    id: dropId,
    x: cx,
    y: cy,
    vx: Math.cos(driftAngle) * driftSpeed,
    vy: Math.sin(driftAngle) * driftSpeed,
    age: 0,
    maxAge: 42,
    kind: 'weapon',
    rarity: 'mythic',
    itemLevel: weapon.itemLevel,
    label: weapon.name,
    weapon,
  });
  spawnFloatingText(world, cx, cy - 30, `MYTHIC CHASSIS: ${weapon.name.toUpperCase()}!`, '#34D399', 1.36);
  spawnExplosionParticles(world, cx, cy, '#34D399', 28);
  return true;
}

export function spawnModifierBonusCrate(
  world: EngineWorldState,
  x: number,
  y: number,
  label = 'WAVE CACHE DROPPED!'
): void {
  const mod = world.activeWaveModifier;
  const bias = world.activeStage?.dropBias ?? 'boss';
  const baseLevel =
    world.activeStage?.areaLevel ?? getEnemyLevel(world.wave, false, false);
  const luck = mod?.rarityLuckBoost ?? 0.5;
  const count = Math.max(1, mod?.bonusCrateCount ?? 1);
  const minRarity = mod?.clearCrateMinRarity ?? 'brass';

  for (let i = 0; i < count; i += 1) {
    const kind = pickDropCategoryForBias(
      bias,
      world.dropsSinceWeapon,
      world.stageWeaponsSpawned
    );
    // STRICT RULE: Weapons never roll above area/monster level; modules & cubes roll with intra-Act variance
    const dropLevel = world.activeStage
      ? rollStageDropItemLevel(
          world.activeStage.actNumber,
          world.activeStage.stageIndex,
          baseLevel,
          kind,
          'boss',
          world.activeStage.isBossStage,
          Boolean(world.activeStage.isEndlessDark)
        )
      : kind === 'weapon'
        ? baseLevel
        : Math.random() < 0.35
          ? baseLevel + 1
          : baseLevel;
    const offsetX = count === 1 ? 0 : (i - (count - 1) * 0.5) * 46;
    const offsetY = count === 1 ? 0 : i % 2 === 0 ? -8 : 10;
    spawnPhysicalLoot(
      world,
      x + offsetX,
      y + offsetY,
      kind,
      dropLevel,
      'boss',
      minRarity,
      luck
    );
  }
  spawnFloatingText(world, x, y - 24, label, '#34D399', 1.25);
}

/** Spawns a rare physical Craft Orb pickup on the sky canvas (escrowed during Bounty runs). */
export function spawnCraftOrbDrop(
  world: EngineWorldState,
  x: number,
  y: number,
  craftOrbId: CraftOrbId
): void {
  const cx = Math.max(60, Math.min(WORLD_W - 60, x));
  const cy = Math.max(60, Math.min(WORLD_H - 60, y));
  const meta = CRAFT_ORB_META[craftOrbId];
  const driftAngle = Math.random() * Math.PI * 2;
  const dropId = world.nextLootId++;

  world.lootDrops.push({
    id: dropId,
    x: cx,
    y: cy,
    vx: Math.cos(driftAngle) * 11,
    vy: Math.sin(driftAngle) * 11,
    age: 0,
    maxAge: 34,
    kind: 'orb',
    rarity: meta.rarity,
    label: meta.name,
    craftOrbId,
  });

  spawnFloatingText(world, cx, cy - 26, `CRAFT ORB: ${meta.name.toUpperCase()}!`, meta.accentHex, 1.22);
  spawnExplosionParticles(world, cx, cy, meta.accentHex, 18);
}

/** Spawns a glowing crimson-and-brass Bounty Warrant tube on the sky canvas (Endless Dark only). */
export function spawnBountyWarrantDrop(
  world: EngineWorldState,
  x: number,
  y: number
): void {
  const cx = Math.max(64, Math.min(WORLD_W - 64, x));
  const cy = Math.max(64, Math.min(WORLD_H - 64, y));
  const driftAngle = Math.random() * Math.PI * 2;
  const dropId = world.nextLootId++;

  world.lootDrops.push({
    id: dropId,
    x: cx,
    y: cy,
    vx: Math.cos(driftAngle) * 10,
    vy: Math.sin(driftAngle) * 10,
    age: 0,
    maxAge: 36,
    kind: 'warrant',
    rarity: 'warden',
    label: 'Bounty Warrant',
  });

  spawnFloatingText(world, cx, cy - 28, 'BOUNTY WARRANT DROPPED!', '#FB7185', 1.28);
  spawnExplosionParticles(world, cx, cy, '#E11D48', 20);
}

/** Spawns a physical glowing Abyssal Shard crystal in The Final Maw. */
export function spawnAbyssalShardDrop(
  world: EngineWorldState,
  x: number,
  y: number,
  amount: number
): void {
  const safeAmt = Math.max(1, Math.round(amount));
  const cx = Math.max(48, Math.min(WORLD_W - 48, x));
  const cy = Math.max(48, Math.min(WORLD_H - 48, y));
  const driftAngle = Math.random() * Math.PI * 2;
  const driftSpeed = 14 + Math.random() * 14;
  world.lootDrops.push({
    id: world.nextLootId++,
    x: cx,
    y: cy,
    vx: Math.cos(driftAngle) * driftSpeed,
    vy: Math.sin(driftAngle) * driftSpeed,
    age: 0,
    maxAge: 90,
    kind: 'shard',
    rarity: 'warden',
    label: `${safeAmt} Shards`,
    shardAmount: safeAmt,
  });
}

/** Spawns a physical radiant golden Solar Seal pickup in The Eternal Light Spire. */
export function spawnSolarSealDrop(
  world: EngineWorldState,
  x: number,
  y: number,
  amount: number
): void {
  const safeAmt = Math.max(1, Math.round(amount));
  const cx = Math.max(48, Math.min(WORLD_W - 48, x));
  const cy = Math.max(48, Math.min(WORLD_H - 48, y));
  const driftAngle = Math.random() * Math.PI * 2;
  const driftSpeed = 14 + Math.random() * 14;
  world.lootDrops.push({
    id: world.nextLootId++,
    x: cx,
    y: cy,
    vx: Math.cos(driftAngle) * driftSpeed,
    vy: Math.sin(driftAngle) * driftSpeed,
    age: 0,
    maxAge: 36,
    kind: 'seal',
    rarity: 'mythic',
    label: `${safeAmt} Solar Seals`,
    sealAmount: safeAmt,
  });
}

/** Spawns a rare physical Solar Signet (L-10 Apex Solarius Boss Key) pickup in The Final Maw. */
export function spawnSolarSignetDrop(
  world: EngineWorldState,
  x: number,
  y: number,
  amount = 1,
  bannerText?: string
): void {
  const safeAmt = Math.max(1, Math.round(amount));
  const cx = Math.max(54, Math.min(WORLD_W - 54, x));
  const cy = Math.max(60, Math.min(WORLD_H - 60, y));
  const driftAngle = Math.random() * Math.PI * 2;
  world.lootDrops.push({
    id: world.nextLootId++,
    x: cx,
    y: cy,
    vx: Math.cos(driftAngle) * 12,
    vy: Math.sin(driftAngle) * 12,
    age: 0,
    maxAge: 90,
    kind: 'signet',
    rarity: 'mythic',
    label: safeAmt > 1 ? `${safeAmt} Solar Signets` : 'Solar Signet',
    signetAmount: safeAmt,
  });
  spawnFloatingText(
    world,
    cx,
    cy - 30,
    bannerText ?? (safeAmt > 1 ? `+${safeAmt} SOLAR SIGNETS!` : 'SOLAR SIGNET KEY DROPPED!'),
    '#FEF08A',
    1.34
  );
  spawnExplosionParticles(world, cx, cy, '#F6D57A', 22);
}

/** Spawns a consumable Eternal-to-Maw Catalyst ampoule pickup in The Eternal Light Spire. */
export function spawnMawCatalystDrop(
  world: EngineWorldState,
  x: number,
  y: number,
  catalystId: MawCatalystId
): void {
  const spec = MAW_CATALYST_SPECS[catalystId];
  const cx = Math.max(54, Math.min(WORLD_W - 54, x));
  const cy = Math.max(60, Math.min(WORLD_H - 60, y));
  const driftAngle = Math.random() * Math.PI * 2;
  world.lootDrops.push({
    id: world.nextLootId++,
    x: cx,
    y: cy,
    vx: Math.cos(driftAngle) * 12,
    vy: Math.sin(driftAngle) * 12,
    age: 0,
    maxAge: 42,
    kind: 'catalyst',
    rarity: 'warden',
    label: spec.name,
    catalystId,
  });
  spawnFloatingText(
    world,
    cx,
    cy - 26,
    `MAW CATALYST: ${spec.name.toUpperCase()}!`,
    spec.accentHex,
    1.22
  );
  spawnExplosionParticles(world, cx, cy, spec.accentHex, 16);
}

/**
 * Updates drifting physical loot drops and resolves player scooping.
 * Preserves the no-map-vacuum rule: pilots must still fly near each crate, with a short-range
 * slipstream pull (130px) and 56px scoop forgiveness radius (scaled by pickupRadiusMult).
 * Abyssal Shard crystals & Solar Seals strongly magnetize within 240px so fast endgame runs feel crisp without vacuuming the screen.
 */
export function updateLootDrops(
  world: EngineWorldState,
  dt: number,
  onLootCollected: (payload: CollectedLootPayload) => void
): void {
  const p = world.player;
  const radiusMult = world.defenseProfile.pickupRadiusMult;
  const pickupRadius = 56 * radiusMult;
  const pickupR2 = pickupRadius * pickupRadius;
  const magnetRadius = 130 * radiusMult;
  const magnetR2 = magnetRadius * magnetRadius;
  const shardPickupRadius = 69 * radiusMult;
  const shardPickupR2 = shardPickupRadius * shardPickupRadius;
  const shardMagnetRadius = 240 * radiusMult;
  const shardMagnetR2 = shardMagnetRadius * shardMagnetRadius;

  for (let i = world.lootDrops.length - 1; i >= 0; i -= 1) {
    const drop = world.lootDrops[i];
    drop.age += dt;
    if (drop.age >= drop.maxAge) {
      world.lootDrops.splice(i, 1);
      continue;
    }

    const isFastMagnet =
      drop.kind === 'shard' ||
      drop.kind === 'seal' ||
      drop.kind === 'signet' ||
      drop.kind === 'catalyst';

    if (isFastMagnet) {
      const mdx = p.x - drop.x;
      const mdy = p.y - drop.y;
      const md2 = mdx * mdx + mdy * mdy;
      if (md2 < shardMagnetR2 && md2 > 1) {
        const dist = Math.sqrt(md2);
        const pull = 440 * (1 - dist / shardMagnetRadius) + 180;
        drop.vx += ((mdx / dist) * pull - drop.vx) * Math.min(1, 10 * dt);
        drop.vy += ((mdy / dist) * pull - drop.vy) * Math.min(1, 10 * dt);
      } else {
        drop.vx *= Math.pow(0.86, dt * 10);
        drop.vy *= Math.pow(0.86, dt * 10);
      }
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
    } else {
      const preDx = p.x - drop.x;
      const preDy = p.y - drop.y;
      const preDist2 = preDx * preDx + preDy * preDy;

      // Short-range physical slipstream pull when Barnaby flies closely past a crate
      if (preDist2 > 1 && preDist2 <= magnetR2) {
        const dist = Math.sqrt(preDist2);
        const t = Math.max(0, 1 - dist / magnetRadius);
        const pullSpeed = 120 + 340 * t * t;
        const step = Math.min(dist, pullSpeed * dt);
        drop.x += (preDx / dist) * step;
        drop.y += (preDy / dist) * step;
      } else {
        drop.x += drop.vx * dt;
        drop.y += drop.vy * dt;
      }
    }

    const ab = world.arenaBounds;
    const minLx = ab.minX + 36;
    const maxLx = ab.maxX - 36;
    const minLy = ab.minY + 66;
    const maxLy = ab.maxY - 38;
    if (drop.x < minLx || drop.x > maxLx) drop.vx = -drop.vx;
    if (drop.y < minLy || drop.y > maxLy) drop.vy = -drop.vy;
    drop.x = Math.max(ab.minX + 30, Math.min(ab.maxX - 30, drop.x));
    drop.y = Math.max(ab.minY + 62, Math.min(ab.maxY - 34, drop.y));

    const dx = p.x - drop.x;
    const dy = p.y - drop.y;
    const activeR2 = isFastMagnet ? shardPickupR2 : pickupR2;
    if (dx * dx + dy * dy <= activeR2) {
      world.lootDrops.splice(i, 1);

      if (drop.kind === 'shard') {
        const amt = Math.max(1, Math.round(drop.shardAmount ?? 1));
        world.mawShardsRunTotal += amt;
        world.mawShardsCurrentDepth += amt;
        world.score += amt * 8;
        soundEngine.playShardPickup();
        spawnFloatingText(world, drop.x, drop.y - 12, `+${amt} SHARDS`, '#2DD4BF', 1.05);
        spawnExplosionParticles(world, drop.x, drop.y, '#2DD4BF', 8);
        onLootCollected({ kind: 'shard', amount: amt });
        continue;
      }

      if (drop.kind === 'seal') {
        const amt = Math.max(1, Math.round(drop.sealAmount ?? 1));
        world.lightSealsRunTotal += amt;
        world.score += amt * 10;
        soundEngine.playSolarSealPickup();
        spawnFloatingText(world, drop.x, drop.y - 12, `+${amt} SEALS`, '#FDE047', 1.08);
        spawnExplosionParticles(world, drop.x, drop.y, '#FDE047', 10);
        onLootCollected({ kind: 'seal', amount: amt });
        continue;
      }

      if (drop.kind === 'signet') {
        const amt = Math.max(1, Math.round(drop.signetAmount ?? 1));
        world.mawSignetsRunTotal += amt;
        world.score += amt * 450;
        soundEngine.playCraftOrbStrike();
        spawnFloatingText(
          world,
          drop.x,
          drop.y - 14,
          `+${amt} SOLAR SIGNET${amt === 1 ? '' : 'S'}!`,
          '#FEF08A',
          1.28
        );
        spawnExplosionParticles(world, drop.x, drop.y, '#F6D57A', 18);
        onLootCollected({ kind: 'signet', amount: amt });
        continue;
      }

      if (drop.kind === 'catalyst' && drop.catalystId) {
        const spec = MAW_CATALYST_SPECS[drop.catalystId];
        world.lightCatalystsRunEarned.push(drop.catalystId);
        world.score += 320;
        soundEngine.playCraftOrbStrike();
        spawnFloatingText(
          world,
          drop.x,
          drop.y - 14,
          `+ ${spec.name.toUpperCase()}`,
          spec.accentHex,
          1.18
        );
        spawnExplosionParticles(world, drop.x, drop.y, spec.accentHex, 14);
        onLootCollected({ kind: 'catalyst', catalystId: drop.catalystId });
        continue;
      }

      world.lootCollectedCount += 1;
      if (drop.tutorialPair === 'ordnance') {
        world.scriptedTutorialCollectedCount += 1;
      } else if (drop.tutorialPair === 'defense') {
        world.scriptedDefenseCollectedCount += 1;
      }
      const tracked = world.stageDropsSpawned.find((d) => d.id === drop.id);
      if (tracked) tracked.collected = true;
      world.score +=
        drop.kind === 'warrant'
          ? 400
          : drop.kind === 'orb'
            ? 320
            : drop.kind === 'relic'
              ? 250
              : drop.kind === 'weapon'
                ? 150
                : 65;

      if (drop.kind === 'warrant') {
        soundEngine.playWarrantStamp();
      } else if (drop.kind === 'orb') {
        soundEngine.playCraftOrbStrike();
      } else {
        soundEngine.playLootPickup(
          drop.rarity,
          drop.kind === 'weapon' || drop.kind === 'relic'
        );
      }

      const meta = RARITY_META[drop.rarity];
      const inBounty = Boolean(world.activeBounty);
      const escrowTag = inBounty && drop.kind !== 'warrant' ? ' [ESCROW]' : '';
      const prefix =
        drop.kind === 'warrant'
          ? 'WARRANT: '
          : drop.kind === 'orb'
            ? 'ORB: '
            : drop.kind === 'weapon'
              ? 'WEAPON: '
              : drop.kind === 'relic'
                ? 'RELIC: '
                : drop.kind === 'cube'
                  ? 'CUBE: '
                  : '+ ';
      const levelSuffix =
        drop.itemLevel !== undefined ? ` (iLvl ${drop.itemLevel})` : '';
      const textColor =
        drop.kind === 'warrant'
          ? '#FB7185'
          : drop.kind === 'orb' && drop.craftOrbId
            ? CRAFT_ORB_META[drop.craftOrbId].accentHex
            : meta.hex;
      spawnFloatingText(
        world,
        drop.x,
        drop.y - 12,
        `${prefix}${drop.label}${levelSuffix}${escrowTag}`,
        textColor,
        drop.kind === 'weapon' ||
          drop.kind === 'relic' ||
          drop.kind === 'orb' ||
          drop.kind === 'warrant'
          ? 1.18
          : 1.0
      );
      spawnExplosionParticles(world, drop.x, drop.y, textColor, 14);

      if (drop.kind === 'weapon' && drop.weapon) {
        onLootCollected({ kind: 'weapon', weapon: drop.weapon });
      } else if (drop.kind === 'module' && drop.module) {
        onLootCollected({ kind: 'module', module: drop.module });
      } else if (drop.kind === 'cube' && drop.cube) {
        onLootCollected({ kind: 'cube', cube: drop.cube });
      } else if (drop.kind === 'relic' && drop.relic) {
        if (!inBounty) {
          world.ownedRelicIds.add(drop.relic.relicId);
        }
        onLootCollected({ kind: 'relic', relic: drop.relic });
      } else if (drop.kind === 'orb' && drop.craftOrbId) {
        onLootCollected({ kind: 'orb', craftOrbId: drop.craftOrbId });
      } else if (drop.kind === 'warrant') {
        onLootCollected({ kind: 'warrant' });
      }
    }
  }
}
