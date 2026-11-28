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
    if (rate && (mod.attackSpeedMult ?? 1) <= 0.75) {
      return `${mod.baseDamage} dmg · ${rate}`;
    }
    const trait = mod.critChance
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
    return `${mod.triggerDamageMult.toFixed(2)}× dmg`;
  }

  // Dynamic live stats for modifiers
  const parts: string[] = [];
  if (mod.attackSpeedMult !== undefined && mod.attackSpeedMult > 1.02) {
    parts.push(`+${Math.round((mod.attackSpeedMult - 1) * 100)}% Rate`);
  }
  if (mod.homingAdd) parts.push('Homing');
  if (mod.pierceAdd) parts.push(`+${mod.pierceAdd} Pierce`);
  if (mod.bounceAdd) parts.push(`+${mod.bounceAdd} Bounce`);
  if (parts.length < 2 && mod.cooldownDelta < 0) {
    parts.push(`${Math.round(mod.cooldownDelta * 1000)}ms`);
  }
  if (mod.damageMult !== undefined && Math.abs(mod.damageMult - 1) >= 0.01) {
    const pct = Math.round((mod.damageMult - 1) * 100);
    parts.push(`${pct > 0 ? '+' : ''}${pct}% dmg`);
  }
  if (parts.length < 2 && mod.speedMult !== undefined && mod.speedMult > 1.02) {
    parts.push(`+${Math.round((mod.speedMult - 1) * 100)}% spd`);
  }
  return parts.slice(0, 2).join(' · ') || mod.summary;
}
