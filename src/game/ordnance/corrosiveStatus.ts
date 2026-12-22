/**
 * Corroded stacks, Boil and on-death Contagion.
 */
import { soundEngine } from '../audio';
import {
  EnemyUnit,
  EngineWorldState,
  spawnBlastRing,
  spawnCorrosiveSplashParticles,
  spawnFloatingText,
} from '../engineState';
import type { ProjectileArchetype } from '../types';
import { dealEnemyDamage } from './enemyDamage';

/**
 * Corrosive status handler: stacks up to 5 Corroded (+3% universal damage taken/stack,
 * stacking Acid DoT with 1.45x Armor Melt), plus Hull Boil at 5 stacks on surviving foes
 * (or early Acid Boil at 3+ stacks with Alkahest Catalyst).
 */
export function applyCorrosiveStatus(
  world: EngineWorldState,
  enemy: EnemyUnit,
  hitDmg: number,
  stacksToAdd: number,
  dpsMult: number,
  tickSpeedMult: number,
  boilMult: number,
  archetype: ProjectileArchetype,
  depth: number,
  onEnemyDeath?: (e: EnemyUnit) => void,
  maxStacks = 5
): void {
  if (stacksToAdd <= 0 || enemy.hp <= 0) return;

  const prevStacks = enemy.corrodedStacks ?? 0;
  const effectiveCap = Math.max(prevStacks, Math.min(5, maxStacks));
  const nextStacks = Math.min(effectiveCap, prevStacks + stacksToAdd);
  enemy.corrodedStacks = nextStacks;
  enemy.corrodedTimer = 4.5;
  enemy.corrodedContagionDone = false;
  world.metrics.statusAppsTotal += 1;

  const alkahestDpsLift = boilMult > 0 ? 1 + Math.min(0.35, boilMult * 0.25) : 1;
  const baseDps = Math.max(4, hitDmg * Math.max(0.22, dpsMult || 0.3) * alkahestDpsLift);
  enemy.corrodedDps = Math.max(enemy.corrodedDps ?? 0, baseDps);
  if (tickSpeedMult > 0) {
    enemy.corrodedTickSpeedMult = Math.max(enemy.corrodedTickSpeedMult ?? 0, tickSpeedMult);
  }

  const boilIcd = enemy.corrodedBoilIcd ?? 0;
  if (enemy.hp > 0 && boilIcd <= 0) {
    if (nextStacks >= 5) {
      enemy.corrodedBoilIcd = boilMult > 0 ? 0.62 : 1.05;
      const boilDmg = Math.max(
        6,
        Math.round((enemy.corrodedDps ?? baseDps) * (0.9 + Math.max(0, boilMult) * 0.95))
      );
      dealEnemyDamage(world, enemy, boilDmg, archetype, depth, 'secondary', false, 1.45);
      enemy.hitFlash = 0.11;
      spawnBlastRing(
        world,
        enemy.x,
        enemy.y,
        Math.max(42, enemy.radius + 24),
        '#84CC16',
        true,
        'acid'
      );
      spawnCorrosiveSplashParticles(world, enemy.x, enemy.y, 12);
      spawnFloatingText(
        world,
        enemy.x,
        enemy.y - enemy.radius - 14,
        `HULL BOIL! ${boilDmg}`,
        '#A3E635',
        1.06
      );
      soundEngine.playAcidSizzle();

      if (boilMult > 0) {
        const splashRad = 72;
        const splashDmg = Math.max(4, Math.round(boilDmg * 0.6));
        const boilTargets = world.enemies; // safe: enemy removal is deferred to compactEnemies()
        for (let i = boilTargets.length - 1; i >= 0; i -= 1) {
          const other = boilTargets[i];
          if (!other || other.id === enemy.id || other.hp <= 0) continue;
          const dx = other.x - enemy.x;
          const dy = other.y - enemy.y;
          const effR = splashRad + other.radius * 0.4;
          if (dx * dx + dy * dy <= effR * effR) {
            dealEnemyDamage(world, other, splashDmg, archetype, depth, 'secondary', false, 1.45);
            other.hitFlash = 0.08;
            other.corrodedStacks = Math.min(5, (other.corrodedStacks ?? 0) + 1);
            other.corrodedTimer = Math.max(other.corrodedTimer ?? 0, 4.0);
            other.corrodedDps = Math.max(other.corrodedDps ?? 0, baseDps * 0.85);
            other.corrodedContagionDone = false;
            if (other.hp <= 0 && onEnemyDeath) onEnemyDeath(other);
          }
        }
      }

      if (enemy.hp <= 0 && onEnemyDeath) {
        onEnemyDeath(enemy);
      }
    } else if (boilMult > 0 && nextStacks >= 3) {
      enemy.corrodedBoilIcd = 0.65;
      const boilDmg = Math.max(5, Math.round((enemy.corrodedDps ?? baseDps) * (0.92 * boilMult)));
      dealEnemyDamage(world, enemy, boilDmg, archetype, depth, 'secondary', false, 1.45);
      enemy.hitFlash = 0.09;
      const splashRad = 72;
      const splashDmg = Math.max(3, Math.round(boilDmg * 0.65));
      const boilTargets2 = world.enemies; // safe: enemy removal is deferred to compactEnemies()
      for (let i = boilTargets2.length - 1; i >= 0; i -= 1) {
        const other = boilTargets2[i];
        if (!other || other.id === enemy.id || other.hp <= 0) continue;
        const dx = other.x - enemy.x;
        const dy = other.y - enemy.y;
        const effR = splashRad + other.radius * 0.4;
        if (dx * dx + dy * dy <= effR * effR) {
          dealEnemyDamage(world, other, splashDmg, archetype, depth, 'secondary', false, 1.45);
          other.hitFlash = 0.07;
          other.corrodedStacks = Math.min(5, (other.corrodedStacks ?? 0) + 1);
          other.corrodedTimer = Math.max(other.corrodedTimer ?? 0, 4.0);
          other.corrodedDps = Math.max(other.corrodedDps ?? 0, baseDps * 0.85);
          other.corrodedContagionDone = false;
          if (other.hp <= 0 && onEnemyDeath) onEnemyDeath(other);
        }
      }
      spawnBlastRing(world, enemy.x, enemy.y, splashRad, '#84CC16', true, 'acid');
      spawnCorrosiveSplashParticles(world, enemy.x, enemy.y, 10);
      soundEngine.playAcidSizzle();
      if (enemy.hp <= 0 && onEnemyDeath) {
        onEnemyDeath(enemy);
      }
    }
  }
}

/**
 * Corrosive Death Contagion: when any Corroded enemy dies, it bursts in a caustic splash
 * and spreads (stacks - 1, min 1) Corroded stacks to up to 3 nearby living foes.
 */
export function triggerCorrosiveContagion(
  world: EngineWorldState,
  victim: EnemyUnit,
  onEnemyDeath: (e: EnemyUnit) => void
): void {
  if (
    victim.corrodedContagionDone ||
    (victim.corrodedStacks ?? 0) <= 0 ||
    (victim.corrodedTimer ?? 0) <= 0
  ) {
    return;
  }
  victim.corrodedContagionDone = true;

  const victimStacks = Math.max(1, Math.min(5, victim.corrodedStacks ?? 1));
  const spreadStacks = Math.max(1, victimStacks - 1);
  const spreadDps = Math.max(6, (victim.corrodedDps ?? 12) * 0.9);
  const splashDmg = Math.max(4, Math.round(spreadDps * (0.65 + victimStacks * 0.16)));
  const rad = 92;

  spawnBlastRing(world, victim.x, victim.y, rad, '#A3E635', true, 'acid');
  spawnCorrosiveSplashParticles(world, victim.x, victim.y, 13);
  soundEngine.playAcidSizzle();

  const candidates: Array<{ foe: EnemyUnit; d2: number }> = [];
  for (let i = 0; i < world.enemies.length; i += 1) {
    const foe = world.enemies[i];
    if (foe.id === victim.id || foe.hp <= 0) continue;
    const dx = foe.x - victim.x;
    const dy = foe.y - victim.y;
    const effR = rad + foe.radius * 0.45;
    const d2 = dx * dx + dy * dy;
    if (d2 <= effR * effR) {
      candidates.push({ foe, d2 });
    }
  }
  candidates.sort((a, b) => a.d2 - b.d2);

  const spreadCount = Math.min(3, candidates.length);
  for (let c = 0; c < spreadCount; c += 1) {
    const foe = candidates[c].foe;
    if (foe.hp <= 0) continue;
    dealEnemyDamage(world, foe, splashDmg, 'vitriol', 0, 'secondary', false, 1.45);
    foe.hitFlash = Math.max(foe.hitFlash, 0.08);
    if (foe.hp > 0) {
      foe.corrodedStacks = Math.min(5, Math.max(foe.corrodedStacks ?? 0, spreadStacks) + (foe.corrodedStacks ? 1 : 0));
      foe.corrodedTimer = Math.max(foe.corrodedTimer ?? 0, 4.2);
      foe.corrodedDps = Math.max(foe.corrodedDps ?? 0, spreadDps);
      if ((victim.corrodedTickSpeedMult ?? 0) > 0) {
        foe.corrodedTickSpeedMult = Math.max(
          foe.corrodedTickSpeedMult ?? 0,
          victim.corrodedTickSpeedMult ?? 0
        );
      }
      foe.corrodedContagionDone = false;
    } else {
      onEnemyDeath(foe);
    }
  }
}
