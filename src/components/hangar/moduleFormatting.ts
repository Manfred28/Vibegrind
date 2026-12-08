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
      coreLines.push(`${mod.attackSpeedMult.toFixed(2)}× Atk Spd`);
    }
    if (mod.mineTriggerRadius && mod.mineTriggerRadius > 0) {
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
      coreLines.push(`${mod.explosionRadius ?? 76}px Mine`);
    }
    if (mod.vortexRadius && mod.vortexRadius > 0) {
      coreLines.push(`${mod.vortexRadius}px Vortex`);
    }
    if (mod.zoneRadius && mod.zoneRadius > 0) {
      coreLines.push(`${mod.zoneRadius}px Fire Zone`);
    }
    if (mod.proximityRadius && mod.proximityRadius > 0) {
      coreLines.push(`Airburst (${mod.shrapnelCount ?? 4} shrap)`);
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
    if (mod.pierceAdd && mod.pierceAdd > 0) {
      coreLines.push(`+${mod.pierceAdd} Pierce`);
    }
    if (mod.bounceAdd && mod.bounceAdd > 0) {
      coreLines.push(`+${mod.bounceAdd} Bounce`);
    }
  } else if (mod.kind === 'multicast' && mod.castCount) {
    coreLines.push(`${mod.castCount}× Cast`);
    if (mod.damageMult !== undefined) {
      coreLines.push(`${mod.damageMult.toFixed(2)}× Dmg (mult)`);
    }
    if (mod.castPattern === 'ring') {
      coreLines.push('360° Ring');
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
      coreLines.push('On Hit / AoE Tick');
    } else if (mod.triggerEvent === 'onKill') {
      coreLines.push('2× On Kill');
    } else if (mod.triggerEvent === 'onCrit') {
      coreLines.push('On Crit / AoE Crit');
    } else if (mod.triggerEvent === 'onExpire') {
      coreLines.push('On Expire');
    }
  } else {
    // Modifier: show native/base stats cleanly in coreLines (rolled bonusStats appear separately in bonusLines)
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

    if (mod.damageMult !== undefined && Math.abs(mod.damageMult - 1) >= 0.01) {
      if (mod.damageMult > 1) {
        coreLines.push(`+${Math.round((mod.damageMult - 1) * 100)}% Dmg`);
      } else {
        coreLines.push(`${mod.damageMult.toFixed(2)}× Dmg (mult)`);
      }
    }
    if (mod.homingAdd) {
      const deg = Math.round(mod.homingMaxTurnDeg ?? 22);
      coreLines.push(`Homing (${deg}° curve)`);
    }
    if (baseCrit > 0.01) {
      coreLines.push(`+${Math.round(baseCrit * 100)}% Crit`);
    }
    if (mod.critMultAdd) {
      coreLines.push(`+${mod.critMultAdd.toFixed(2)}× Crit Dmg`);
    }
    if (mod.forkCount) {
      coreLines.push(
        `Fork ×${mod.forkCount} (${Math.round((mod.forkDamageMult ?? 0.55) * 100)}%)`
      );
    }
    if (mod.spreadMult !== undefined && mod.spreadMult < 0.85) {
      coreLines.push(`-${Math.round((1 - mod.spreadMult) * 100)}% Spread`);
    }
    if (baseRate > 1.02) {
      coreLines.push(`+${Math.round((baseRate - 1) * 100)}% Atk Spd`);
    }
    if (basePierce > 0) coreLines.push(`+${Math.round(basePierce)} Pierce`);
    if (mod.armorShredMult && mod.armorShredMult > 0) {
      coreLines.push(`+${Math.round(mod.armorShredMult * 100)}% Armor Dmg`);
    }
    if (mod.bounceAdd) coreLines.push(`+${mod.bounceAdd} Bounce`);
    if (mod.burningBonusMult && mod.burningBonusMult > 0) {
      coreLines.push(
        mod.archetypeId === 'thermal_overpressure'
          ? `+${Math.round(mod.burningBonusMult * 100)}% vs Burn & DoTs`
          : `+${Math.round(mod.burningBonusMult * 100)}% vs Burn`
      );
    }
    if (mod.lifetimeMult !== undefined && mod.lifetimeMult > 1.03) {
      coreLines.push(`+${Math.round((mod.lifetimeMult - 1) * 100)}% Lifetime`);
    }
    if (baseAoe > 1.02) {
      coreLines.push(`+${Math.round((baseAoe - 1) * 100)}% AoE`);
    }
    if (Math.abs(baseSpeed - 1) >= 0.03) {
      const pct = Math.round((baseSpeed - 1) * 100);
      coreLines.push(`${pct > 0 ? '+' : ''}${pct}% Speed`);
    }
    if (baseCooldown < -0.005) {
      coreLines.push(`${Math.round(baseCooldown * 1000)}ms Delay`);
    } else if (baseCooldown > 0.015) {
      coreLines.push(`+${Math.round(baseCooldown * 1000)}ms Delay`);
    }
  }

  const bonusLines: string[] = [];
  if (mod.bonusStats && mod.bonusStats.length > 0) {
    for (const b of mod.bonusStats) {
      bonusLines.push(b.label);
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
