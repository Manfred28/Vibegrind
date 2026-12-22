/**
 * The single entry point for ordnance damage against enemies.
 */
import { soundEngine } from '../audio';
import {
  EnemyUnit,
  EngineWorldState,
  hasActiveBountyMutator,
  spawnBlastRing,
  spawnExplosionParticles,
  spawnFloatingText,
  spawnParticle,
} from '../engineState';
import {
  ENEMY_ARMOR_BROKEN_DURATION,
  ENEMY_ARMOR_BROKEN_VULN,
  ENEMY_ARMOR_INTACT_DR,
  SWARM_TRIGGER_ICD_SEC,
  SWARM_TRIGGER_PROC_COEFF,
  isSwarmEnemyKind,
} from '../progression';
import { isActBossKind } from '../radioChatter';
import type { ProjectileArchetype } from '../types';

/** Deep Endless Dark (D-15+) spawn-in ward DR so elites/bosses survive to fire their opening volley. */
const SPAWN_WARD_DR = 0.75;

export function shouldFireTriggerOnEnemy(world: EngineWorldState, enemy: EnemyUnit): boolean {
  if (!isSwarmEnemyKind(enemy.kind)) return true;
  if (world.swarmTriggerIcd > 0) return false;
  if (Math.random() >= SWARM_TRIGGER_PROC_COEFF) return false;
  world.swarmTriggerIcd = SWARM_TRIGGER_ICD_SEC;
  return true;
}

export function applyConcussiveVulnBonus(
  enemy: EnemyUnit,
  dmg: number,
  concussiveVulnBonus: number
): number {
  if (
    concussiveVulnBonus > 0 &&
    (enemy.armorBrokenTimer > 0 || enemy.sunderTimer > 0 || (enemy.staggerTimer ?? 0) > 0)
  ) {
    return Math.round(dmg * (1 + concussiveVulnBonus));
  }
  return dmg;
}

export function dealEnemyDamage(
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

  // Silent pre-boss first-intro arrival beat: prevent stray in-flight projectiles or DoTs from chipping the boss
  if (world.bossIntroHoldTimer > 0 && isActBossKind(enemy.kind) && !enemy.isMiniboss) {
    return;
  }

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

  // See docs/decisions/0001-chain-ceiling-and-endless-dark-rebalance.md
  // Deep Endless Dark (D-15+) brief spawn-in ward DR on elites/minibosses/bosses
  const spawnWardMult = (enemy.spawnWardTimer ?? 0) > 0 ? 1 - SPAWN_WARD_DR : 1;

  // Post-Setpiece Stagger Punish multiplier (+35% damage taken on Nyx/Solarius after stagger)
  const staggerMult =
    (enemy.staggerTimer ?? 0) > 0 ? Math.max(1, enemy.staggerDamageMult ?? 1.35) : 1;
  const mawBossMult =
    enemy.kind === 'boss_maw_leviathan' || enemy.sunkenApex
      ? (world.castPlan?.mawBossDamageMult ?? 1) * (world.isFinalMawRun ? world.mawCatalystBossDamageMult : 1)
      : 1;
  const solariusBossMult =
    enemy.kind === 'boss_solarius_light'
      ? (world.castPlan?.solariusBossDamageMult ?? 1)
      : 1;
  const mawCatalystDmgMult = world.isFinalMawRun ? world.mawCatalystDamageMult : 1;
  const isBossOrMini = isActBossKind(enemy.kind) || Boolean(enemy.isMiniboss);
  const imprintBossMult = isBossOrMini ? (world.defenseProfile.imprintBossDamageMult || 1) : 1;
  const refractorActive =
    world.defenseProfile.hasCathedralRefractor &&
    world.player.maxShield > 0 &&
    world.player.shield / world.player.maxShield >= 0.6;
  const refractorMult = refractorActive
    ? 1 + world.defenseProfile.cathedralRefractorDamageBonus
    : 1;
  const aetherArcMult =
    world.defenseProfile.aetherDynamoAwakened &&
    world.player.maxShield > 0 &&
    world.player.shield < world.player.maxShield &&
    world.player.esDelayTimer <= 0
      ? 1.12
      : 1;
  const overdriveMult = hasActiveBountyMutator(world, 'overdrive_airspace') ? 1.25 : 1;
  const empOverchargeMult = world.empOverchargeTimer > 0 ? 1.2 : 1;
  // Corroded universal hull-melt vulnerability: +3% damage taken per stack (up to +15% at 5 stacks)
  const corrodedVulnMult =
    (enemy.corrodedStacks ?? 0) > 0 && (enemy.corrodedTimer ?? 0) > 0
      ? 1 + Math.min(5, enemy.corrodedStacks ?? 0) * 0.03
      : 1;
  const combinedMult =
    staggerMult *
    mawBossMult *
    solariusBossMult *
    mawCatalystDmgMult *
    imprintBossMult *
    refractorMult *
    aetherArcMult *
    spawnWardMult *
    overdriveMult *
    empOverchargeMult *
    corrodedVulnMult;
  const scaledDmg =
    combinedMult !== 1 ? Math.max(1, Math.round(dmg * combinedMult)) : dmg;

  // Guard Nyx phase-transition HP thresholds (67% and 34%) so burst builds trigger both setpieces cleanly,
  // and prevent pre-finale Stalker ambushes from dying before their finale showdown.
  let hpFloor = 0;
  if (enemy.isStalker) {
    hpFloor = Math.max(1, Math.floor(enemy.maxHp * 0.25));
  } else if (enemy.kind === 'boss_nyx_void') {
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
    // Clockwork Siphon Rank 3 Twist (Boss Leech Gear): every 24 hits on Boss/Miniboss restores 4% ES + 2% Hull (2.5s ICD)
    if (world.defenseProfile.clockworkSiphonAwakened && countHit) {
      world.player.clockworkBossHits += 1;
      if (world.player.clockworkBossHits >= 24 && world.player.siphonThrottleTimer <= 0) {
        world.player.clockworkBossHits = 0;
        world.player.siphonThrottleTimer = 2.5;
        if (world.player.maxShield > 0 && world.player.shield < world.player.maxShield) {
          const esGain = Math.max(4, Math.round(world.player.maxShield * 0.04));
          world.player.shield = Math.min(world.player.maxShield, world.player.shield + esGain);
        }
        if (world.player.hp < world.player.maxHp) {
          const hpGain = Math.max(2, Math.round(world.player.maxHp * 0.02));
          world.player.hp = Math.min(world.player.maxHp, world.player.hp + hpGain);
        }
        spawnExplosionParticles(world, world.player.x, world.player.y, '#38BDF8', 6);
      }
    }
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
