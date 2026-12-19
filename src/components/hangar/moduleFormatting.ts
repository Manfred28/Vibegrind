import { MASTERWORK_GLYPH } from '../../game/defenseCatalog';
import { ModuleItem, ModuleKind } from '../../game/types';

export type DragOrdnancePayload =
  | { source: 'slot'; slotIndex: number }
  | { source: 'cargo'; moduleId: string }
  | null;

export const KIND_LABELS: Record<ModuleKind, string> = {
  projectile: 'Projectile',
  modifier: 'Modifier',
  multicast: 'Multicast',
  trigger: 'Trigger',
};

export const KIND_ACCENTS: Record<ModuleKind, string> = {
  projectile: 'text-[#F6B25E]',
  modifier: 'text-[#D6C9B4]',
  multicast: 'text-emerald-300',
  trigger: 'text-violet-300',
};

export interface FormattedModuleStats {
  coreLines: string[];
  bonusLines: string[];
}

/**
 * Returns full, untruncated core stat lines and rolled bonus affix lines so
 * Hangar Chain & Cargo cards always display every stat without requiring hover.
 */
export function formatModuleStatLines(mod: ModuleItem): FormattedModuleStats {
  const coreLines: string[] = [];

  if (mod.kind === 'projectile' && mod.baseDamage) {
    coreLines.push(`${mod.baseDamage} dmg`);
    if (mod.attackSpeedMult !== undefined && Math.abs(mod.attackSpeedMult - 1) >= 0.04) {
      coreLines.push(`${mod.attackSpeedMult.toFixed(2)}× Fire Rate`);
    }
    if (mod.beamRange && mod.beamRange > 0) {
      coreLines.push(
        mod.baseBounces && mod.baseBounces > 0
          ? `Piercing Beam · ${mod.baseBounces} Bounce`
          : 'Piercing Beam'
      );
    } else if (mod.orbitRadius && mod.orbitRadius > 0) {
      coreLines.push(`Orbit ×${mod.orbitMaxActive ?? 3} (${mod.lifetime ?? 4.4}s)`);
    } else if (mod.sirenDropDelay && mod.sirenDropDelay > 0) {
      coreLines.push('Sky-Drop Blast');
    } else if (mod.chaffClearCap && mod.chaffClearCap > 0) {
      const clearPct = Math.round((mod.chaffClearChance ?? 0.45) * 100);
      coreLines.push(
        `${clearPct}% Clear ≤${mod.chaffClearCap} Shots (+${Math.round((mod.chaffDamagePerClear ?? 0.22) * 100)}%)`
      );
    } else if (mod.bolaHalfSpan && mod.bolaHalfSpan > 0) {
      coreLines.push('Wire Cleave');
    } else if (mod.spireRadius && mod.spireRadius > 0) {
      coreLines.push(`Frost Pylon (${mod.spireRadius}px · Max 2)`);
    } else if (mod.pincerArcSpanPx && mod.pincerArcSpanPx > 0) {
      coreLines.push('Twin Sweeping Clap');
    } else if (mod.bellowsMaxRadius && mod.bellowsMaxRadius > 0) {
      coreLines.push('Expanding Acid Cloud');
    } else if (mod.ballZapInterval && mod.ballZapInterval > 0) {
      coreLines.push(
        `Storm Orb (Zap ×${mod.ballZapTargets ?? 2} · ${mod.ballZapRange ?? 120}px · Max ${mod.ballMaxActive ?? 3})`
      );
    } else if (mod.waspSwarmCount && mod.waspSwarmCount > 0) {
      coreLines.push(`${mod.waspSwarmCount}× Acid Swarmers`);
    } else if (mod.mineTriggerRadius && mod.mineTriggerRadius > 0) {
      coreLines.push('Close Trap');
    } else if (mod.returnApexSec && mod.returnApexSec > 0) {
      coreLines.push('Close-Mid');
    } else if (mod.baseBounces && mod.baseBounces > 0) {
      coreLines.push('Arena Bounce');
    } else if (mod.baseSpeed && mod.lifetime) {
      const estRange = Math.round(mod.baseSpeed * mod.lifetime);
      if (estRange <= 360) {
        coreLines.push('Close Range');
      } else if (estRange <= 560) {
        coreLines.push('Mid Range');
      } else if (estRange <= 820) {
        coreLines.push('Mid-Long');
      } else {
        coreLines.push('Long Range');
      }
    }
    if (mod.armorShredMult && mod.armorShredMult > 0) {
      coreLines.push(`+${Math.round(mod.armorShredMult * 100)}% Armor Dmg`);
    }
    if (mod.basePierce && mod.basePierce > 0 && mod.basePierce < 50) {
      coreLines.push(`Pierce ${mod.basePierce}`);
    }
    if (mod.critChance && mod.critChance > 0) {
      coreLines.push(`${Math.round(mod.critChance * 100)}% Crit`);
    }
    if (mod.sunderDuration && mod.sunderBonusMult) {
      coreLines.push(`Sunder +${Math.round(mod.sunderBonusMult * 100)}%`);
    }
    if (mod.wispCount && mod.wispCount > 0) {
      coreLines.push(`${mod.wispCount} Wisps`);
    }
    if (mod.slagSplitCount && mod.slagSplitCount > 0) {
      coreLines.push(`${mod.slagSplitCount} Slag · Scorch`);
    }
    if (mod.returnApexSec && mod.returnApexSec > 0) {
      coreLines.push(`Return +${Math.round((mod.returnDamageBonus ?? 0.25) * 100)}%`);
    }
    if (mod.mineTriggerRadius && mod.mineTriggerRadius > 0) {
      coreLines.push('Proximity Mine');
    }
    if (mod.vortexRadius && mod.vortexRadius > 0) {
      coreLines.push('Gravity Vortex');
    }
    if (mod.zoneRadius && mod.zoneRadius > 0) {
      coreLines.push('Fire Zone');
    }
    if (mod.proximityRadius && mod.proximityRadius > 0) {
      coreLines.push(`Airburst (${mod.shrapnelCount ?? 4} Shrapnel)`);
    }
    if (mod.igniteDuration && mod.igniteDuration > 0) {
      coreLines.push(`Ignite ${mod.igniteDuration}s`);
    }
    if (mod.chainJumps && mod.chainJumps > 0) {
      coreLines.push(`Chain ×${mod.chainJumps}`);
    }
    if (mod.bounceDamageRamp && mod.bounceDamageRamp > 0) {
      coreLines.push(`+${Math.round(mod.bounceDamageRamp * 100)}%/Bounce`);
    }
    if (mod.fractureDuration && mod.fractureBonusMult) {
      coreLines.push(
        `Fracture ${mod.fractureDuration}s (+${Math.round(mod.fractureBonusMult * 100)}% Dmg Taken)`
      );
    }
    if (mod.chargeOnHit && mod.chargeOnHit > 0) {
      coreLines.push(`+${mod.chargeOnHit} Charge (Crits Discharge)`);
    }
    if (mod.rimeStacksOnHit && mod.rimeStacksOnHit > 0) {
      coreLines.push(`+${mod.rimeStacksOnHit} Chill (5× Freezes; Bosses Frostbound)`);
    }
    if (mod.rimeFractureCount && mod.rimeFractureCount > 0) {
      coreLines.push(`Fractures ×${mod.rimeFractureCount} on Freeze/Shatter`);
    }
    if (mod.corrosiveStacksOnHit && mod.corrosiveStacksOnHit > 0) {
      coreLines.push(`+${mod.corrosiveStacksOnHit} Corroded (+3%/stk Vuln & Acid)`);
    }
    if (mod.waspCorrodedBonusPerStack && mod.waspCorrodedBonusPerStack > 0) {
      coreLines.push(`+${Math.round(mod.waspCorrodedBonusPerStack * 100)}%/Corroded Stack`);
    }
    if (mod.pierceAdd && mod.pierceAdd > 0) {
      coreLines.push(`+${mod.pierceAdd} Pierce`);
    }
    if (mod.bounceAdd && mod.bounceAdd > 0) {
      coreLines.push(`+${mod.bounceAdd} Bounce`);
    }
  } else if (mod.kind === 'multicast' && mod.castCount) {
    coreLines.push(`${mod.castCount}× Volley`);
    if (mod.damageMult !== undefined) {
      coreLines.push(`${mod.damageMult.toFixed(2)}× Shot Dmg`);
    }
    if (mod.rippleStaggerSec && mod.rippleStaggerSec > 0) {
      coreLines.push(`Staggered Twin (${mod.rippleStaggerSec}s · Straight)`);
    } else if (mod.castPattern === 'ring') {
      coreLines.push('360° Ring');
    } else if (mod.castPattern === 'wingtip') {
      coreLines.push(`Wingtip Pods (±${mod.wingtipSpanPx ?? 34}px)`);
    } else if (mod.spreadAddDeg) {
      coreLines.push(`${mod.spreadAddDeg}° Fan`);
    }
  } else if (mod.kind === 'trigger' && mod.triggerDamageMult !== undefined) {
    coreLines.push(`${mod.triggerDamageMult.toFixed(2)}× Payload`);
    if (mod.triggerEvent === 'onTimer') {
      const iv = mod.pulseIntervalSec ?? mod.triggerDelay ?? 0.55;
      const cap = mod.maxPulses ?? 3;
      coreLines.push(`${iv}s Pulse (×${cap})`);
    } else if (mod.triggerEvent === 'onBounce' && mod.maxBounceTriggers) {
      coreLines.push(`Max ${mod.maxBounceTriggers} Bounce`);
    } else if (mod.triggerEvent === 'onHit') {
      coreLines.push('On Hit');
    } else if (mod.triggerEvent === 'onKill') {
      coreLines.push('2× On Kill');
    } else if (mod.triggerEvent === 'onCrit') {
      coreLines.push('On Crit');
    } else if (mod.triggerEvent === 'onExpire') {
      coreLines.push('On Fade');
    } else if (mod.triggerEvent === 'onShatter') {
      coreLines.push('On Shatter');
    }
    if (mod.resonantStatusBonusMult && mod.resonantStatusBonusMult > 0) {
      coreLines.push(
        `+${mod.resonantPayloadPierceAdd ?? 1} Pierce · +${Math.round(mod.resonantStatusBonusMult * 100)}% vs Primed`
      );
    }
  } else {
    // Modifier: show signature mechanics and native/base stats cleanly in coreLines
    // (rolled bonusStats appear separately in bonusLines with combined totals on overlap)
    const bonusMap = new Map<string, number>();
    if (mod.bonusStats) {
      for (const b of mod.bonusStats) {
        bonusMap.set(b.stat, (bonusMap.get(b.stat) ?? 0) + b.value);
      }
    }
    const baseRate =
      mod.attackSpeedMult !== undefined
        ? mod.attackSpeedMult / (1 + (bonusMap.get('attackSpeedMult') ?? 0))
        : 1;
    const baseCrit = (mod.critChanceAdd ?? 0) - (bonusMap.get('critChanceAdd') ?? 0);
    const basePierce = (mod.pierceAdd ?? 0) - (bonusMap.get('pierceAdd') ?? 0);
    const baseAoe =
      mod.aoeMult !== undefined ? mod.aoeMult / (1 + (bonusMap.get('aoeMult') ?? 0)) : 1;
    const baseSpeed =
      mod.speedMult !== undefined ? mod.speedMult / (1 + (bonusMap.get('speedMult') ?? 0)) : 1;
    const baseCooldown = mod.cooldownDelta - (bonusMap.get('cooldownDelta') ?? 0);

    // Signature / experimental mechanics lead coreLines so cards & sockets never hide them
    if (mod.thermiteIgniteDpsMult && mod.thermiteIgniteDpsMult > 0) {
      coreLines.push(
        `Ignite ${Math.round(mod.thermiteIgniteDpsMult * 100)}%/s (${mod.thermiteIgniteDuration ?? 2.4}s)`
      );
    }
    if (mod.staticChainJumps && mod.staticChainJumps > 0) {
      coreLines.push(
        `+${mod.staticChainJumps} Static Arcs (${Math.round((mod.staticChainDamageMult ?? 0.4) * 100)}% Dmg)`
      );
    }
    if (mod.chargeOnHit && mod.chargeOnHit > 0) {
      coreLines.push(`+${mod.chargeOnHit} Charge (Crits Discharge)`);
    }
    if (mod.rimeStacksOnHit && mod.rimeStacksOnHit > 0) {
      const shardTxt = mod.shatterSplintersAdd ? ` · +${mod.shatterSplintersAdd} Ice Shards` : '';
      coreLines.push(
        `+${mod.rimeStacksOnHit} Chill (5× Freezes${shardTxt})`
      );
    }
    if (mod.corrosiveStacksOnHit && mod.corrosiveStacksOnHit > 0) {
      coreLines.push(
        `+${mod.corrosiveStacksOnHit} Corroded (+3%/stk Vuln & Acid DoT)`
      );
    }
    if (mod.corrosiveTickSpeedMult && mod.corrosiveTickSpeedMult > 0.01) {
      coreLines.push(
        `+${Math.round(mod.corrosiveTickSpeedMult * 100)}% Acid Speed · Boil @ 3+`
      );
    }
    if (mod.armorShredMult && mod.armorShredMult > 0) {
      coreLines.push(`+${Math.round(mod.armorShredMult * 100)}% Armor Dmg`);
    }
    if (mod.concussiveVulnBonus && mod.concussiveVulnBonus > 0) {
      coreLines.push(`+${Math.round(mod.concussiveVulnBonus * 100)}% vs Broken/Stagger`);
    }
    if (mod.anchorDamageBonus && mod.anchorDamageBonus > 0) {
      coreLines.push(`Stillness: +${Math.round(mod.anchorDamageBonus * 100)}% Dmg`);
      if (mod.anchorAttackSpeedBonus && mod.anchorAttackSpeedBonus > 0) {
        coreLines.push(`+${Math.round(mod.anchorAttackSpeedBonus * 100)}% Still Fire Rate`);
      }
    }
    if (mod.afterburnerDelay && mod.afterburnerDelay > 0) {
      coreLines.push(
        `Hover ${mod.afterburnerDelay}s → ${(mod.afterburnerSpeedMult ?? 1.85).toFixed(2)}× Spd`
      );
      if (mod.afterburnerDamageBonus && mod.afterburnerDamageBonus > 0) {
        coreLines.push(`+${Math.round(mod.afterburnerDamageBonus * 100)}% Boost Dmg`);
      }
    }
    if (mod.corkscrewAmplitude && mod.corkscrewAmplitude > 0) {
      coreLines.push('Helical Wave');
    }

    if (mod.homingAdd) {
      const deg = Math.round(mod.homingMaxTurnDeg ?? 22);
      coreLines.push(`Homing (${deg}° curve)`);
    }
    if (mod.forkCount) {
      coreLines.push(
        `Fork ×${mod.forkCount} (${Math.round((mod.forkDamageMult ?? 0.55) * 100)}%)`
      );
    }
    if (mod.pierceDamageRamp && mod.pierceDamageRamp > 0) {
      coreLines.push(
        `+${Math.round(mod.pierceDamageRamp * 100)}%/Pierce (Cap +${Math.round((mod.pierceDamageRampMax ?? 0.42) * 100)}%)`
      );
    }
    if (basePierce > 0) coreLines.push(`+${Math.round(basePierce)} Pierce`);
    if (mod.bounceAdd) coreLines.push(`+${mod.bounceAdd} Bounce`);
    if (mod.burningBonusMult && mod.burningBonusMult > 0) {
      coreLines.push(`+${Math.round(mod.burningBonusMult * 100)}% vs Burning`);
    }
    if (mod.damageMult !== undefined && Math.abs(mod.damageMult - 1) >= 0.01) {
      if (mod.damageMult > 1) {
        coreLines.push(`+${Math.round((mod.damageMult - 1) * 100)}% Dmg`);
      } else {
        coreLines.push(`${mod.damageMult.toFixed(2)}× Shot Dmg`);
      }
    }
    if (baseCrit > 0.01) {
      coreLines.push(`+${Math.round(baseCrit * 100)}% Crit`);
    }
    if (mod.critMultAdd) {
      coreLines.push(`+${mod.critMultAdd.toFixed(2)}× Crit Dmg`);
    }
    if (mod.spreadMult !== undefined && mod.spreadMult < 0.85) {
      coreLines.push(`-${Math.round((1 - mod.spreadMult) * 100)}% Spread`);
    }
    if (baseRate > 1.02) {
      coreLines.push(`+${Math.round((baseRate - 1) * 100)}% Fire Rate`);
    }
    if (mod.lifetimeMult !== undefined && mod.lifetimeMult > 1.03) {
      coreLines.push(`+${Math.round((mod.lifetimeMult - 1) * 100)}% Range`);
    }
    if (baseAoe > 1.02) {
      coreLines.push(`+${Math.round((baseAoe - 1) * 100)}% Blast`);
    }
    if (Math.abs(baseSpeed - 1) >= 0.03) {
      const pct = Math.round((baseSpeed - 1) * 100);
      coreLines.push(`${pct > 0 ? '+' : ''}${pct}% Shot Spd`);
    }
    if (baseCooldown < -0.005) {
      coreLines.push(`${Math.round(baseCooldown * 1000)}ms Cycle`);
    } else if (baseCooldown > 0.015) {
      coreLines.push(`+${Math.round(baseCooldown * 1000)}ms Cycle`);
    }
  }

  if (mod.mythicAspectId) {
    coreLines.push('Unique · Limit 1');
  }

  const bonusLines: string[] = [];
  if (mod.bonusStats && mod.bonusStats.length > 0) {
    // When a Modifier rolls a bonus affix of the same stat type as an innate positive stat,
    // display the combined total so players clearly see the two rolls stack (never look duplicated).
    const isMod = mod.kind === 'modifier';
    const bonusTotals = new Map<string, number>();
    if (isMod) {
      for (const b of mod.bonusStats) {
        bonusTotals.set(b.stat, (bonusTotals.get(b.stat) ?? 0) + b.value);
      }
    }
    const baseRateForOverlap =
      isMod && mod.attackSpeedMult !== undefined
        ? mod.attackSpeedMult / (1 + (bonusTotals.get('attackSpeedMult') ?? 0))
        : 1;
    const baseCritForOverlap = isMod
      ? (mod.critChanceAdd ?? 0) - (bonusTotals.get('critChanceAdd') ?? 0)
      : 0;
    const baseAoeForOverlap =
      isMod && mod.aoeMult !== undefined
        ? mod.aoeMult / (1 + (bonusTotals.get('aoeMult') ?? 0))
        : 1;
    const baseSpeedForOverlap =
      isMod && mod.speedMult !== undefined
        ? mod.speedMult / (1 + (bonusTotals.get('speedMult') ?? 0))
        : 1;
    const basePierceForOverlap = isMod
      ? (mod.pierceAdd ?? 0) - (bonusTotals.get('pierceAdd') ?? 0)
      : 0;

    for (const b of mod.bonusStats) {
      let label = b.label;
      if (isMod) {
        if (b.stat === 'damageMult' && mod.damageMult !== undefined && mod.damageMult > 1.005) {
          const combinedPct = Math.round(((mod.damageMult - 1) + (bonusTotals.get('damageMult') ?? b.value)) * 100);
          label = `${b.label} (+${combinedPct}% total)`;
        } else if (b.stat === 'attackSpeedMult' && baseRateForOverlap > 1.02 && mod.attackSpeedMult !== undefined) {
          const combinedPct = Math.round((mod.attackSpeedMult - 1) * 100);
          label = `${b.label} (+${combinedPct}% total)`;
        } else if (b.stat === 'critChanceAdd' && baseCritForOverlap > 0.01 && mod.critChanceAdd !== undefined) {
          const combinedPct = Math.round(mod.critChanceAdd * 100);
          label = `${b.label} (+${combinedPct}% total)`;
        } else if (b.stat === 'aoeMult' && baseAoeForOverlap > 1.02 && mod.aoeMult !== undefined) {
          const combinedPct = Math.round((mod.aoeMult - 1) * 100);
          label = `${b.label} (+${combinedPct}% total)`;
        } else if (b.stat === 'speedMult' && baseSpeedForOverlap > 1.03 && mod.speedMult !== undefined) {
          const combinedPct = Math.round((mod.speedMult - 1) * 100);
          label = `${b.label} (+${combinedPct}% total)`;
        } else if (b.stat === 'pierceAdd' && basePierceForOverlap > 0 && mod.pierceAdd !== undefined) {
          label = `${b.label} (+${Math.round(mod.pierceAdd)} total)`;
        }
      }
      if (b.stat === mod.masterworkAffix) label = `${label} ${MASTERWORK_GLYPH} Masterwork`;
      bonusLines.push(label);
    }
  } else if (mod.affixLabel) {
    bonusLines.push(mod.affixLabel);
  }

  if (coreLines.length === 0) {
    coreLines.push(mod.summary);
  }

  return { coreLines, bonusLines };
}

export function formatModuleStat(mod: ModuleItem): string {
  const { coreLines } = formatModuleStatLines(mod);
  return coreLines.slice(0, 2).join(' · ') || mod.summary;
}
