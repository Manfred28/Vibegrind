/**
 * Boss phase presets for the sandbox runner.
 */
import { EnemyUnit } from '../engineState';

export function applySandboxBossPhase(boss: EnemyUnit, phase: 1 | 2 | 3): void {
  boss.invulnTimer = 0;
  boss.staggerTimer = 0;
  boss.phaseSetpieceActive = false;
  boss.hoseTimer = 0;
  boss.telegraphTimer = 0;
  boss.bossLullTimer = 0;
  boss.bossStepIndex = 0;
  boss.fireCooldown = 0.45;
  if (phase === 1) {
    boss.hp = boss.maxHp;
    boss.armor = boss.maxArmor;
    boss.phase = 1;
    boss.phaseSetpieceDone = 0;
  } else if (phase === 2) {
    boss.armor = 0;
    boss.hp = Math.max(1, Math.ceil(boss.maxHp * 0.665));
    boss.phase = 1;
    boss.phaseSetpieceDone = 0;
  } else {
    boss.armor = 0;
    boss.hp = Math.max(1, Math.ceil(boss.maxHp * 0.335));
    boss.phase = 2;
    boss.phaseSetpieceDone = 2;
  }
}
