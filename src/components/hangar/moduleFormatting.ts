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
  projectile: 'text-amber-300',
  modifier: 'text-slate-300',
  multicast: 'text-emerald-300',
  trigger: 'text-sky-300',
};

export function formatModuleStat(mod: ModuleItem): string {
  if (mod.baseDamage) {
    const rate =
      mod.attackSpeedMult !== undefined && Math.abs(mod.attackSpeedMult - 1) >= 0.05
        ? `${mod.attackSpeedMult.toFixed(2)}× Rate`
        : '';
    if (rate && (mod.attackSpeedMult ?? 1) <= 0.72) {
      return `${mod.baseDamage} dmg · ${rate}`;
    }
    const trait = mod.sunderDuration
      ? 'Sunder'
      : mod.slagSplitCount
        ? 'Scorch'
        : mod.returnApexSec
          ? 'Return'
          : mod.mineTriggerRadius
            ? 'Mine'
            : mod.vortexRadius
              ? 'Vortex'
              : mod.critChance
                ? `${Math.round(mod.critChance * 100)}% Crit`
                : mod.zoneRadius
                  ? `${mod.zoneRadius}px Zone`
                  : mod.proximityRadius
                    ? 'Airburst'
                    : mod.igniteDuration
                      ? 'Ignite'
                      : mod.chainJumps
                        ? `Chain ×${mod.chainJumps}`
                        : mod.bounceDamageRamp
                          ? 'Bounce+'
                          : '';
    return trait ? `${mod.baseDamage} dmg · ${trait}` : `${mod.baseDamage} dmg`;
  }

  if (mod.kind === 'multicast' && mod.castCount) {
    return `${mod.castCount}× · ${(mod.damageMult ?? 1).toFixed(2)}× dmg`;
  }

  if (mod.kind === 'trigger' && mod.triggerDamageMult !== undefined) {
    return mod.maxBounceTriggers
      ? `${mod.triggerDamageMult.toFixed(2)}× · max ${mod.maxBounceTriggers}`
      : `${mod.triggerDamageMult.toFixed(2)}× dmg`;
  }

  // Dynamic live stats for modifiers
  const parts: string[] = [];
  if (mod.critChanceAdd) {
    parts.push(`+${Math.round(mod.critChanceAdd * 100)}% Crit`);
  }
  if (mod.critMultAdd) {
    parts.push(`+${mod.critMultAdd.toFixed(2)}× CM`);
  }
  if (mod.forkCount) {
    parts.push(`Fork ×${mod.forkCount}`);
  }
  if (mod.spreadMult !== undefined && mod.spreadMult < 0.85) {
    parts.push(`Choke ${Math.round((1 - mod.spreadMult) * 100)}%`);
  }
  if (mod.attackSpeedMult !== undefined && mod.attackSpeedMult > 1.02) {
    parts.push(`+${Math.round((mod.attackSpeedMult - 1) * 100)}% Rate`);
  }
  if (mod.homingAdd) parts.push('Homing');
  if (mod.pierceAdd) parts.push(`+${mod.pierceAdd} Pierce`);
  if (mod.bounceAdd) parts.push(`+${mod.bounceAdd} Bounce`);
  if (mod.burningBonusMult && mod.burningBonusMult > 0) {
    parts.push(`+${Math.round(mod.burningBonusMult * 100)}% vs Burn`);
  }
  if (parts.length < 2 && mod.aoeMult !== undefined && mod.aoeMult > 1.02) {
    parts.push(`+${Math.round((mod.aoeMult - 1) * 100)}% AoE`);
  }
  if (parts.length < 2 && mod.cooldownDelta < 0) {
    parts.push(`${Math.round(mod.cooldownDelta * 1000)}ms`);
  }
  if (parts.length < 2 && mod.damageMult !== undefined && Math.abs(mod.damageMult - 1) >= 0.01) {
    const pct = Math.round((mod.damageMult - 1) * 100);
    parts.push(`${pct > 0 ? '+' : ''}${pct}% dmg`);
  }
  if (parts.length < 2 && mod.speedMult !== undefined && mod.speedMult > 1.02) {
    parts.push(`+${Math.round((mod.speedMult - 1) * 100)}% spd`);
  }
  if (parts.length < 2 && mod.forkDamageMult !== undefined && mod.forkDamageMult > 0) {
    parts.push(`${Math.round(mod.forkDamageMult * 100)}% dmg`);
  }
  return parts.slice(0, 2).join(' · ') || mod.summary;
}
