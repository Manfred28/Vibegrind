/**
 * Barnaby's movement, timers, regeneration and auto-fire.
 */
import { soundEngine } from '../audio';
import {
  SOLAR_ASTROLABE_PULSE_COOLDOWN_SEC,
  SOLAR_ASTROLABE_PULSE_RADIUS,
} from '../defenseCompiler';
import {
  EngineWorldState,
  clearEnemyBulletsNear,
  findAutoAimTarget,
  hasActiveBountyMutator,
  spawnBlastRing,
  spawnExplosionParticles,
  spawnFloatingText,
  spawnParticle,
} from '../engineState';
import { emitCastNode, fireOverboreVentBurst } from '../ordnanceCombat';
import { handleEnemyDeath } from './enemyDeath';
import type { EngineRuntime } from './runtime';

export function updatePlayer(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  const p = w.player;
  const { moveX, moveY } = rt.input.computeMovement();

  const webSlowMult = p.webSlowed ? p.webSlowMult : 1.0;
  const overdriveMoveMult = hasActiveBountyMutator(w, 'overdrive_airspace') ? 1.2 : 1.0;
  const speedMult =
    w.defenseProfile.moveSpeedMult *
    (p.ghostwingBoostTimer > 0 ? 1.12 : 1.0) *
    overdriveMoveMult *
    webSlowMult;
  const maxSpeed = 306 * speedMult;
  const targetVx = moveX * maxSpeed;
  const targetVy = moveY * maxSpeed;
  const isReversingOrBraking =
    (moveX === 0 && moveY === 0) || targetVx * p.vx + targetVy * p.vy < 0;
  const responseRate = isReversingOrBraking ? 8.8 : 11.4;
  const blend = Math.min(1, responseRate * dt);
  p.vx += (targetVx - p.vx) * blend;
  p.vy += (targetVy - p.vy) * blend;

  const ab = w.arenaBounds;
  p.x = Math.max(ab.minX + 24, Math.min(ab.maxX - 24, p.x + p.vx * dt));
  p.y = Math.max(ab.minY + 24, Math.min(ab.maxY - 24, p.y + p.vy * dt));

  // Sync aim after movement so bullets and nose align cleanly with the cursor while strafing
  const { usingAutoAim } = rt.input.updateAim(w, dt);

  // Track Anchor Brace stillness state (1.0 = stationary, 0.0 = >= 190 px/s)
  const currentSpeed = Math.hypot(p.vx, p.vy);
  p.stillnessRatio = Math.max(0, Math.min(1, 1 - currentSpeed / 190));

  updateAimTarget(rt, usingAutoAim);

  // Visual banking based on lateral strafe relative to heading
  const perpSpeed = -Math.sin(p.aimAngle) * p.vx + Math.cos(p.aimAngle) * p.vy;
  const targetBank = Math.max(-1, Math.min(1, perpSpeed / 260));
  p.bank += (targetBank - p.bank) * Math.min(1, 10 * dt);
  p.propAngle += dt * 42;
  p.scarfPhase += dt * (11 + currentSpeed * 0.03);
  if (p.skimFlutterTimer > 0) p.skimFlutterTimer = Math.max(0, p.skimFlutterTimer - dt);

  decayPlayerTimers(w, dt);

  fireSolarMeridianPulse(rt);

  regenerateShieldAndHull(w, dt);

  // Subtle propeller exhaust puffs
  if (Math.random() < dt * 20) {
    const tailX = p.x - Math.cos(p.aimAngle) * 18;
    const tailY = p.y - Math.sin(p.aimAngle) * 18;
    spawnParticle(
      w,
      tailX,
      tailY,
      -Math.cos(p.aimAngle) * 55 + (Math.random() - 0.5) * 20,
      -Math.sin(p.aimAngle) * 55 + (Math.random() - 0.5) * 20,
      2.6,
      0.26,
      'rgba(226, 232, 240, 0.45)',
      0.92
    );
  }

  autoFire(rt, dt);
}

/** Track exact aim target point for sky-dropped ordnance (Dive-Siren Shell) */
function updateAimTarget(rt: EngineRuntime, usingAutoAim: boolean): void {
  const w = rt.world;
  const p = w.player;
  const ab = w.arenaBounds;
  const inputView = rt.input.getView();
  if (!usingAutoAim && inputView.hasMouseMoved && !inputView.usedTouchInput) {
    p.aimTargetX = Math.max(ab.minX + 36, Math.min(ab.maxX - 36, inputView.mouseWorldX));
    p.aimTargetY = Math.max(ab.minY + 36, Math.min(ab.maxY - 36, inputView.mouseWorldY));
  } else {
    const targetEnemy =
      (w.autoAimTargetId >= 0
        ? w.enemies.find((e) => e.id === w.autoAimTargetId && e.hp > 0)
        : undefined) ??
      findAutoAimTarget(w, p.x, p.y) ??
      undefined;
    if (targetEnemy) {
      p.aimTargetX = Math.max(ab.minX + 36, Math.min(ab.maxX - 36, targetEnemy.x));
      p.aimTargetY = Math.max(ab.minY + 36, Math.min(ab.maxY - 36, targetEnemy.y));
    } else {
      p.aimTargetX = Math.max(
        ab.minX + 36,
        Math.min(ab.maxX - 36, p.x + Math.cos(p.aimAngle) * 340)
      );
      p.aimTargetY = Math.max(
        ab.minY + 36,
        Math.min(ab.maxY - 36, p.y + Math.sin(p.aimAngle) * 340)
      );
    }
  }
}

function decayPlayerTimers(w: EngineWorldState, dt: number): void {
  const p = w.player;
  if (p.invulnTimer > 0) {
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    // Brass Aegis Fuse Rank 3 Twist (Capacitor Reset): restore 35% Max ES when safe pulse completes
    if (
      p.invulnTimer === 0 &&
      p.dreadnoughtUsedLowPlate &&
      w.defenseProfile.aegisFuseAwakened &&
      p.maxShield > 0
    ) {
      p.dreadnoughtUsedLowPlate = false;
      const esRestore = Math.round(p.maxShield * 0.35);
      p.shield = Math.min(p.maxShield, p.shield + esRestore);
      p.esDelayTimer = 0;
      spawnExplosionParticles(w, p.x, p.y, '#38BDF8', 10);
      spawnFloatingText(w, p.x, p.y - 24, `+${esRestore} ES RESET`, '#7DD3FC', 1.05);
    }
  }
  if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
  if (p.recoilTimer > 0) p.recoilTimer = Math.max(0, p.recoilTimer - dt);
  if (p.shieldFlash > 0) p.shieldFlash = Math.max(0, p.shieldFlash - dt);
  if (p.evadeRingTimer > 0) p.evadeRingTimer = Math.max(0, p.evadeRingTimer - dt);
  if (p.aegisCooldown > 0) p.aegisCooldown = Math.max(0, p.aegisCooldown - dt);
  if (p.scarfCooldown > 0) p.scarfCooldown = Math.max(0, p.scarfCooldown - dt);
  if (p.coreMantleCooldown > 0) {
    p.coreMantleCooldown = Math.max(0, p.coreMantleCooldown - dt);
  }
  if (p.soulShardCooldown > 0) {
    p.soulShardCooldown = Math.max(0, p.soulShardCooldown - dt);
  }
  if (p.ghostwingBoostTimer > 0) {
    p.ghostwingBoostTimer = Math.max(0, p.ghostwingBoostTimer - dt);
  }
  if (p.siphonThrottleTimer > 0) {
    p.siphonThrottleTimer = Math.max(0, p.siphonThrottleTimer - dt);
  }
  if (p.solarAstrolabePulseCd > 0) {
    p.solarAstrolabePulseCd = Math.max(0, p.solarAstrolabePulseCd - dt);
  }
  if (p.cathedralRefractorCd > 0) {
    p.cathedralRefractorCd = Math.max(0, p.cathedralRefractorCd - dt);
  }
  if (p.ironcladBraceTimer > 0) {
    p.ironcladBraceTimer = Math.max(0, p.ironcladBraceTimer - dt);
  }
  if (p.trenchDampenTimer > 0) {
    p.trenchDampenTimer = Math.max(0, p.trenchDampenTimer - dt);
  }
}

/** Solar Astrolabe Rank 3 Twist (Solar Meridian Pulse): every 5s in combat, fires a piercing 190px pulse clearing nearby bullets */
function fireSolarMeridianPulse(rt: EngineRuntime): void {
  const w = rt.world;
  const p = w.player;
  if (
    w.defenseProfile.solarAstrolabeAwakened &&
    w.enemies.length > 0 &&
    w.bossIntroHoldTimer <= 0 &&
    p.solarAstrolabePulseCd <= 0
  ) {
    p.solarAstrolabePulseCd = SOLAR_ASTROLABE_PULSE_COOLDOWN_SEC;
    clearEnemyBulletsNear(w, p.x, p.y, SOLAR_ASTROLABE_PULSE_RADIUS);
    spawnBlastRing(w, p.x, p.y, SOLAR_ASTROLABE_PULSE_RADIUS, '#FEF08A', true);
    spawnExplosionParticles(w, p.x, p.y, '#FDE047', 14);
    spawnFloatingText(w, p.x, p.y - 26, 'SOLAR PULSE!', '#FEF08A', 1.12);
    soundEngine.playPrismLock();
    const pulseDmg = Math.max(
      24,
      Math.round((w.castPlan?.blocks[0]?.damage ?? 36) * 3.0)
    );
    const radSq = SOLAR_ASTROLABE_PULSE_RADIUS * SOLAR_ASTROLABE_PULSE_RADIUS;
    for (let ei = w.enemies.length - 1; ei >= 0; ei -= 1) {
      const foe = w.enemies[ei];
      if (!foe || foe.hp <= 0 || (foe.invulnTimer ?? 0) > 0) continue;
      const dx = foe.x - p.x;
      const dy = foe.y - p.y;
      if (dx * dx + dy * dy <= radSq) {
        foe.hp = Math.max(0, foe.hp - pulseDmg);
        foe.hitFlash = 0.1;
        w.stageDamageDealt += pulseDmg;
        if (foe.hp <= 0) {
          handleEnemyDeath(rt, foe);
        }
      }
    }
  }
}

/** Energy Shield recharge (after its delay) and passive Hull regeneration. */
function regenerateShieldAndHull(w: EngineWorldState, dt: number): void {
  const p = w.player;
  if (p.maxShield > 0 && p.shield < p.maxShield) {
    if (p.esDelayTimer > 0) {
      p.esDelayTimer = Math.max(0, p.esDelayTimer - dt);
    } else if (w.defenseProfile.esRechargeRate > 0) {
      p.shield = Math.min(
        p.maxShield,
        p.shield + w.defenseProfile.esRechargeRate * dt
      );
    }
  }

  // Passive Hull regeneration (Pure Hull Veins & Dreadnought Rivets + Rank 3 Iron Hull Plate)
  const lowHullBonusRegen =
    w.defenseProfile.dreadnoughtAwakened && p.hp < p.maxHp * 0.65
      ? p.maxHp * 0.016
      : 0;
  const totalHullRegen = w.defenseProfile.hullRegenPerSec + lowHullBonusRegen;
  if (totalHullRegen > 0 && p.hp < p.maxHp && p.hp > 0) {
    p.hp = Math.min(p.maxHp, p.hp + totalHullRegen * dt);
  }
}

/** Auto-fire along 360° aim vector (suppressed during Bazaar dock, Maw Boss decision, or first-time boss arrival spin-up) */
function autoFire(rt: EngineRuntime, dt: number): void {
  const w = rt.world;
  const p = w.player;
  if (
    !w.awaitingBazaarWaveAdvance &&
    !w.awaitingMawBossDecision &&
    w.bossIntroHoldTimer <= 0
  ) {
    p.fireTimer -= dt;
    if (p.fireTimer <= 0 && w.castPlan && w.castPlan.blocks.length > 0) {
      const blocks = w.castPlan.blocks;
      const block = blocks[p.castBlockCursor % blocks.length];
      const nextCursor = (p.castBlockCursor + 1) % blocks.length;
      const wrapped = nextCursor === 0;
      p.castBlockCursor = nextCursor;
      const anchorSpeedScale =
        1 + (block.anchorAttackSpeedBonus ?? 0) * p.stillnessRatio;
      const ghostwingCadenceMult =
        w.defenseProfile.ghostwingAwakened && p.ghostwingBoostTimer > 0 ? 1.1 : 1;
      const apexCadenceMult =
        w.castPlan.weaponMythicAspectId === 'apex_capacitor' &&
        w.apexCapacitorSurgeTimer > 0
          ? 1.12
          : 1;
      const overdriveCadenceMult = hasActiveBountyMutator(w, 'overdrive_airspace') ? 1.2 : 1;
      const empCadenceMult =
        w.empJamTimer > 0 ? 0.58 : w.empOverchargeTimer > 0 ? 1.2 : 1;
      const effectiveInterval =
        block.castInterval /
        (anchorSpeedScale *
          ghostwingCadenceMult *
          apexCadenceMult *
          overdriveCadenceMult *
          empCadenceMult);
      p.fireTimer = Math.max(
        0.06,
        effectiveInterval + (wrapped ? w.castPlan.cycleResetDelay : 0)
      );

      const noseX = p.x + Math.cos(p.aimAngle) * 20;
      const noseY = p.y + Math.sin(p.aimAngle) * 20;
      const spreadScale = 0.65;

      emitCastNode(
        w,
        block,
        noseX,
        noseY,
        p.aimAngle,
        spreadScale,
        -1,
        rt.onEnemyDeath
      );
      w.mythicVolleyCounter += 1;
      if (
        w.castPlan.weaponMythicAspectId === 'twin_echo_breech' &&
        w.mythicVolleyCounter % 4 === 0 &&
        w.delayedMythicCasts.length < 16
      ) {
        w.delayedMythicCasts.push({
          delay: 0.08,
          node: blocks[0],
          spreadScale,
          damageScale: 0.55,
          suppressTriggers: true,
          isGhost: true,
          singleShotOnly: false,
          originOffsetX: 0,
          originOffsetY: 0,
        });
      } else if (
        w.castPlan.weaponMythicAspectId === 'overbore_vent' &&
        w.mythicVolleyCounter % 8 === 0
      ) {
        fireOverboreVentBurst(
          w,
          blocks[0].damage,
          blocks[0].count,
          rt.onEnemyDeath
        );
      }
      p.recoilTimer = 0.11;
      soundEngine.playShot(block.projectileType);
    }
  }
}
