/**
 * Ticks Final Maw events and the Echo Leviathan.
 */
import { soundEngine } from '../audio';
import { getScaledEnemyAttack } from '../defenseCompiler';
import {
  ENEMY_BULLET_RADII,
  spawnBlastRing,
  spawnEnemyBullet,
  spawnFloatingText,
} from '../engineState';
import { spawnEnemy } from './enemySpawner';
import { emitHudSnapshot } from './hudSnapshot';
import type { EngineRuntime } from './runtime';

export function updateMawRuntime(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  if (!w.isFinalMawRun || w.isSandboxRun) return;
  const ab = w.arenaBounds;

  // 1. Blackout Trench periodic sonar ping pulse
  if (w.mawActiveEvent === 'blackout_trench') {
    w.mawSonarTimer += dt;
    if (w.mawSonarTimer >= 3.6) {
      w.mawSonarTimer = 0;
      w.mawSonarPulseRadius = 12;
      soundEngine.playMawSonarPing();
    }
    if (w.mawSonarPulseRadius > 0) {
      w.mawSonarPulseRadius += 560 * dt;
      if (w.mawSonarPulseRadius > 940) {
        w.mawSonarPulseRadius = 0;
      }
    }
  }

  // 2. Siren Beacon awakening: spawn 2 Void elites + double remaining floor Shards!
  if (w.mawActiveEvent === 'siren_beacon') {
    for (let i = 0; i < w.sirenBeacons.length; i += 1) {
      const b = w.sirenBeacons[i];
      if (b.state === 'awakened' && b.age < 1000) {
        b.age = 1000; // one-shot latch
        w.mawWaveShardsRemaining = Math.max(8, w.mawWaveShardsRemaining * 2);
        soundEngine.playBossHorn();
        soundEngine.playMawSonarPing();
        spawnBlastRing(w, b.x, b.y, 125, '#2DD4BF', true);
        spawnFloatingText(
          w,
          b.x,
          b.y - 42,
          'SIREN AWAKENED · 2× SHARDS & BONUS ORB ODDS!',
          '#2DD4BF',
          1.26
        );
        spawnEnemy(rt, 'eldritch_mawcat', true, 'left');
        spawnEnemy(rt, 'eldritch_ocular', true, 'right');
        emitHudSnapshot(rt);
      }
    }
  }

  // 3. M-40+ Echo Leviathan / M-50 Abyssal Maelstrom spectral mirror attack
  const echo = w.mawEchoPhantom;
  if (echo && echo.active) {
    echo.age += dt;
    if (!echo.fired && echo.age >= echo.telegraphSec) {
      echo.fired = true;
      soundEngine.playMawSonarPing();
      if (echo.mirroredAction === 'maelstrom_combo') {
        // M-50 Abyssal Maelstrom Apex Combo: BOTH a mirrored 7-shot Tidal Fan AND an orthogonal Jaw-Snap cross!
        const atk = getScaledEnemyAttack('maw_lantern_orb', echo.level);
        const aim = Math.atan2(w.player.y - echo.y, w.player.x - echo.x);
        for (let i = 0; i < 7; i += 1) {
          const frac = i / 6 - 0.5;
          const a = aim + frac * 1.12;
          spawnEnemyBullet(
            w,
            echo.x + Math.cos(a) * 34,
            echo.y + Math.sin(a) * 28,
            a,
            248 + (1 - Math.abs(frac) * 2) * 32,
            ENEMY_BULLET_RADII.void_star,
            'void_star',
            atk,
            5.3,
            undefined,
            undefined,
            false,
            'boss_maw_leviathan'
          );
        }
        const fangAtk = getScaledEnemyAttack('maw_jaw_fang', echo.level);
        const clampY = Math.max(ab.minY + 190, Math.min(ab.maxY - 48, w.player.y));
        const clampX = Math.max(ab.minX + 76, Math.min(ab.maxX - 76, w.player.x));
        w.mawJawRails.push(
          {
            ownerEnemyId: -999,
            y: clampY,
            axis: 'horizontal',
            halfHeight: 50,
            age: 0,
            telegraphSec: 0.82,
            fangCountPerSide: 3,
            fangSpeed: 372,
            laneShiftY: 18,
            damage: fangAtk.damage,
            accuracy: fangAtk.accuracy,
          },
          {
            ownerEnemyId: -999,
            y: (ab.minY + ab.maxY) * 0.5,
            x: clampX,
            axis: 'vertical',
            halfHeight: 50,
            age: 0,
            telegraphSec: 0.9,
            fangCountPerSide: 3,
            fangSpeed: 360,
            laneShiftY: -18,
            damage: fangAtk.damage,
            accuracy: fangAtk.accuracy,
          }
        );
        spawnBlastRing(w, echo.x, echo.y, 118, '#FDE047', false);
      } else if (echo.mirroredAction === 'jaw_snap') {
        const fangAtk = getScaledEnemyAttack('maw_jaw_fang', echo.level);
        w.mawJawRails.push({
          ownerEnemyId: -999,
          y: Math.max(ab.minY + 190, Math.min(ab.maxY - 48, w.player.y)),
          axis: 'horizontal',
          halfHeight: 50,
          age: 0,
          telegraphSec: 0.78,
          fangCountPerSide: 3,
          fangSpeed: 365,
          laneShiftY: 16,
          damage: fangAtk.damage,
          accuracy: fangAtk.accuracy,
        });
      } else {
        const atk = getScaledEnemyAttack('maw_lantern_orb', echo.level);
        const aim = Math.atan2(w.player.y - echo.y, w.player.x - echo.x);
        for (let i = 0; i < 7; i += 1) {
          const frac = i / 6 - 0.5;
          const a = aim + frac * 1.08;
          spawnEnemyBullet(
            w,
            echo.x + Math.cos(a) * 32,
            echo.y + Math.sin(a) * 28,
            a,
            240 + (1 - Math.abs(frac) * 2) * 30,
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
    if (echo.age >= echo.duration) {
      w.mawEchoPhantom = null;
    }
  }
}
