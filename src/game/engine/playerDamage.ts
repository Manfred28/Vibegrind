/**
 * Incoming damage pipeline: evasion, relics, Energy Shield, then Hull.
 */
import { soundEngine } from '../audio';
import {
  AEGIS_FUSE_COOLDOWN_SEC,
  CATHEDRAL_REFRACTOR_COOLDOWN_SEC,
  CATHEDRAL_REFRACTOR_WAVE_RADIUS,
  CORE_MANTLE_AWAKENED_BLAST_RADIUS,
  CORE_MANTLE_BLAST_RADIUS,
  CORE_MANTLE_COOLDOWN_SEC,
  HEAVY_HIT_RAW_THRESHOLD,
  SILK_SCARF_AWAKENED_COOLDOWN_SEC,
  SILK_SCARF_COOLDOWN_SEC,
  computeEvadeChance,
  computeShieldAndHullHit,
  stepEvasionEntropy,
} from '../defenseCompiler';
import {
  EngineWorldState,
  clearEnemyBulletsNear,
  hasActiveBountyMutator,
  spawnBlastRing,
  spawnExplosionParticles,
  spawnFloatingText,
} from '../engineState';
import { MAW_TAUNT_TIERS } from '../mawUpgrades';
import { emitHudSnapshot } from './hudSnapshot';
import type { EngineRuntime } from './runtime';
import { bankFloorSeals, bankFloorShards } from './stageFlow';
import { buildRunStats } from './telemetryBuilder';

function handleOnEvadeRelics(world: EngineWorldState): void {
  const w = world;
  const p = w.player;
  if (w.defenseProfile.hasGhostwingBurst) {
    p.ghostwingBoostTimer = w.defenseProfile.ghostwingAwakened ? 2.5 : 1.6;
  }
  if (w.defenseProfile.hasAetherDynamo && p.maxShield > 0) {
    p.esDelayTimer = 0;
  }
}

export function damagePlayer(
  rt: EngineRuntime,
  rawDamage: number,
  enemyAccuracy: number,
  isHeavy: boolean,
  isBoss: boolean,
  sourceLabel = 'hazard'
): void {
  const w = rt.world;
  const p = w.player;
  const prof = w.defenseProfile;
  let effectiveRawDamage = w.isFinalMawRun
    ? Math.max(1, Math.round(rawDamage * MAW_TAUNT_TIERS[w.mawTauntTier].enemyAtkMult))
    : rawDamage;
  if (
    !w.activeBounty &&
    !w.isFinalMawRun &&
    w.activeStage &&
    !w.activeStage.isEndlessDark &&
    !w.activeStage.isEternalLight
  ) {
    const earlyDmgMult =
      w.activeStage.actNumber === 1
        ? w.activeStage.stageIndex <= 2
          ? 0.8
          : 0.85
        : w.activeStage.actNumber === 2
          ? w.activeStage.stageIndex === 1
            ? 0.9
            : w.activeStage.stageIndex === 2
              ? 0.94
              : 1
          : 1;
    if (earlyDmgMult < 1) {
      effectiveRawDamage = Math.max(1, Math.round(effectiveRawDamage * earlyDmgMult));
    }
  }
  if (hasActiveBountyMutator(w, 'overdrive_airspace')) {
    effectiveRawDamage = Math.max(1, Math.round(effectiveRawDamage * 1.25));
  }

  // [1] Ace's Silk Scarf Auto-Evade (22s CD, or 16s + 120px clear at Rank 3 Ace's Riposte)
  if (prof.hasSilkScarf && p.scarfCooldown <= 0) {
    w.stageEvades += 1;
    p.scarfCooldown = prof.silkScarfAwakened
      ? SILK_SCARF_AWAKENED_COOLDOWN_SEC
      : SILK_SCARF_COOLDOWN_SEC;
    p.evadeRingTimer = 0.42;
    if (prof.silkScarfAwakened) {
      clearEnemyBulletsNear(w, p.x, p.y, 120);
      spawnBlastRing(w, p.x, p.y, 120, '#34D399', true);
    }
    soundEngine.playEvade();
    spawnFloatingText(
      w,
      p.x - 16,
      p.y - 22,
      prof.silkScarfAwakened ? 'RIPOSTE EVADE!' : 'SCARF EVADE',
      '#34D399',
      1.05,
      -22
    );
    spawnExplosionParticles(w, p.x, p.y, '#34D399', 10);
    handleOnEvadeRelics(w);
    return;
  }

  // [2] PoE Deterministic Entropy Evasion (strictly < 100%)
  if (prof.evasion > 0) {
    const evadeChance = computeEvadeChance(
      prof.evasion,
      enemyAccuracy,
      prof.evasionCap
    );
    const step = stepEvasionEntropy(p.evasionEntropy, evadeChance);
    p.evasionEntropy = step.nextEntropy;
    if (!step.hit) {
      w.stageEvades += 1;
      p.evadeRingTimer = 0.34;
      soundEngine.playEvade();
      spawnFloatingText(w, p.x - 16, p.y - 20, 'EVADE', '#34D399', 0.95, -22);
      spawnExplosionParticles(w, p.x, p.y, '#6EE7B7', 7);
      handleOnEvadeRelics(w);
      return;
    }
  }

  const isHeavyIncoming =
    isHeavy || isBoss || effectiveRawDamage >= HEAVY_HIT_RAW_THRESHOLD;

  // Conditional Keystone Relic DR reductions (all strictly capped & non-invulnerable)
  let conditionalDr = 0;
  if (prof.hasSolarAstrolabe && p.shield > 0 && prof.solarAstrolabeWardDr > 0) {
    conditionalDr += prof.solarAstrolabeWardDr;
  }
  if (prof.ironcladAwakened && p.ironcladBraceTimer > 0) {
    conditionalDr += 0.1;
  }
  if (prof.dreadnoughtAwakened && p.hp < p.maxHp * 0.65) {
    conditionalDr += 0.1;
  }
  if (prof.trenchCoatAwakened && !isHeavyIncoming && p.trenchDampenTimer > 0) {
    conditionalDr += 0.12;
  }
  if (conditionalDr > 0) {
    effectiveRawDamage = Math.max(
      1,
      Math.round(effectiveRawDamage * (1 - Math.min(0.45, conditionalDr)))
    );
  }

  w.stageHitsTaken += 1;
  w.stageDamageTakenRaw += effectiveRawDamage;

  // [2.4] Ironclad Bulwark Rank 3 Twist (Bastion Brace): heavy hit clears 135px bullets & braces -10% dmg for 3s (14s CD)
  if (prof.ironcladAwakened && isHeavyIncoming && p.coreMantleCooldown <= 0) {
    p.coreMantleCooldown = 14;
    p.ironcladBraceTimer = 3.0;
    clearEnemyBulletsNear(w, p.x, p.y, 135);
    spawnBlastRing(w, p.x, p.y, 135, '#F59E0B', true);
    spawnFloatingText(w, p.x, p.y - 26, 'BASTION BRACE!', '#FDE68A', 1.1);
  }

  // [2.45] Trench Coat Baffle Rank 3 Twist (Flak Dampener): heavy hits trigger 2.5s light-volley dampening
  if (prof.trenchCoatAwakened && isHeavyIncoming) {
    p.trenchDampenTimer = 2.5;
  }

  // [2.5] Obsidian Core Mantle Safeguard: Heavy landed hit releases 140px (185px + Scorched at R3) slag wave (16s CD)
  if (prof.hasCoreMantle && p.coreMantleCooldown <= 0 && isHeavyIncoming) {
    const blastR = prof.coreMantleAwakened
      ? CORE_MANTLE_AWAKENED_BLAST_RADIUS
      : CORE_MANTLE_BLAST_RADIUS;
    p.coreMantleCooldown = CORE_MANTLE_COOLDOWN_SEC;
    clearEnemyBulletsNear(w, p.x, p.y, blastR);
    if (prof.coreMantleAwakened) {
      const radSq = blastR * blastR;
      for (let ei = 0; ei < w.enemies.length; ei += 1) {
        const foe = w.enemies[ei];
        if (foe.hp <= 0) continue;
        const dx = foe.x - p.x;
        const dy = foe.y - p.y;
        if (dx * dx + dy * dy <= radSq) {
          foe.scorchedTimer = Math.max(foe.scorchedTimer, 4.0);
          foe.scorchedBonus = Math.max(foe.scorchedBonus, 0.15);
        }
      }
    }
    spawnBlastRing(w, p.x, p.y, blastR, '#F97316', true);
    spawnExplosionParticles(w, p.x, p.y, '#FB923C', 14);
    spawnFloatingText(w, p.x, p.y - 26, 'CORE MANTLE!', '#FB923C', 1.15);
    soundEngine.playLavaBurst();
  }

  // Any landed hit resets the Energy Shield recharge delay timer
  p.esDelayTimer = prof.esRechargeDelay;

  // [3 & 4] Energy Shield absorbs raw unarmored damage FIRST; PoE Armor mitigates Hull overflow ONLY
  const hit = computeShieldAndHullHit(prof, p.shield, effectiveRawDamage, isHeavy, isBoss);

  if (hit.shieldAbsorbed > 0) {
    p.shield = Math.max(0, p.shield - hit.shieldAbsorbed);
    w.stageDamageTakenShield += hit.shieldAbsorbed;
    w.stageDamageTakenBySource[sourceLabel] =
      (w.stageDamageTakenBySource[sourceLabel] ?? 0) + hit.shieldAbsorbed;
    p.shieldFlash = 0.24;

    soundEngine.playShieldAbsorb(hit.shieldBroke);
    spawnExplosionParticles(w, p.x, p.y, '#38BDF8', hit.shieldBroke ? 16 : 9);

    // Cathedral Refractor Rank 3 Twist (Refracted Aegis): on Shield break, 160px bullet-clear wave & -1.2s ES Delay (14s CD)
    if (
      hit.shieldBroke &&
      prof.cathedralRefractorAwakened &&
      p.cathedralRefractorCd <= 0
    ) {
      p.cathedralRefractorCd = CATHEDRAL_REFRACTOR_COOLDOWN_SEC;
      p.esDelayTimer = Math.max(0.4, p.esDelayTimer - 1.2);
      clearEnemyBulletsNear(w, p.x, p.y, CATHEDRAL_REFRACTOR_WAVE_RADIUS);
      spawnBlastRing(w, p.x, p.y, CATHEDRAL_REFRACTOR_WAVE_RADIUS, '#FEF08A', true);
      spawnFloatingText(w, p.x, p.y - 26, 'REFRACTED AEGIS!', '#FEF08A', 1.12);
      soundEngine.playPrismLock();
    }

    // Brass Aegis Fuse: block all overflow damage on shield break + 1.1s safety pulse (14s CD)
    if (hit.shieldBroke && prof.hasAegisFuse && p.aegisCooldown <= 0) {
      p.aegisCooldown = AEGIS_FUSE_COOLDOWN_SEC;
      p.invulnTimer = 1.1;
      if (prof.aegisFuseAwakened) {
        p.dreadnoughtUsedLowPlate = true;
      }
      w.shakeMagnitude = 7;
      clearEnemyBulletsNear(w, p.x, p.y, 130);
      spawnFloatingText(w, p.x, p.y - 24, 'AEGIS FUSE!', '#38BDF8', 1.15);
      return;
    }

    // If shield absorbed the entire hit cleanly, give brief graze i-frame & cobalt readout
    if (hit.hullDamage <= 0) {
      p.invulnTimer = 0.35;
      w.shakeMagnitude = Math.max(w.shakeMagnitude, 4.5);
      spawnFloatingText(
        w,
        p.x + 16,
        p.y - 18,
        `-${Math.round(hit.shieldAbsorbed)} ES`,
        '#38BDF8',
        0.95,
        22
      );
      return;
    }
  }

  // [5] Hull HP Loss (Armor-mitigated overflow) + tactile impact juice
  const hullLoss = Math.max(1, hit.hullDamage);
  w.stageDamageTakenHull += hullLoss;
  w.stageDamageTakenBySource[sourceLabel] =
    (w.stageDamageTakenBySource[sourceLabel] ?? 0) + hullLoss;
  w.stageLastDamageSource = sourceLabel;
  p.hp = Math.max(0, p.hp - hullLoss);
  if (p.maxHp > 0) {
    w.stageMinHullPct = Math.min(
      w.stageMinHullPct,
      Math.max(0, Math.round((p.hp / p.maxHp) * 100))
    );
  }
  p.invulnTimer = 0.55;
  p.hitFlash = 0.24;
  w.hitstopTimer = hullLoss >= 25 ? 0.05 : 0.028;
  w.shakeMagnitude = Math.min(13, 5 + hullLoss * 0.22);
  soundEngine.playPlayerHit();
  spawnExplosionParticles(w, p.x, p.y, '#FB3640', 14);
  spawnFloatingText(w, p.x + 16, p.y - 20, `-${hullLoss}`, '#FB7185', 1.05, 22);
  clearEnemyBulletsNear(w, p.x, p.y, 85);

  if (p.hp <= 0) {
    if (w.isFinalMawRun && !w.isSandboxRun) {
      bankFloorShards(rt);
    }
    if (w.isEternalLightRun && !w.isSandboxRun) {
      bankFloorSeals(rt, false);
    }
    rt.running = false;
    rt.paused = true;
    emitHudSnapshot(rt);
    rt.callbacks.onGameOver(buildRunStats(rt.world));
  }
}
