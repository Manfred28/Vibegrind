import { Eye, Lock, Unlock } from 'lucide-react';
import { getWeaponSalvageValue } from '../../game/bazaar';
import { validateOrbOnWeapon } from '../../game/craftOrbs';
import { CraftOrbId, ModuleItem, RARITY_META, WeaponItem } from '../../game/types';
import { BrassScripIcon } from '../BrassScripIcon';
import { ItemLevelBadge } from '../ItemLevelBadge';
import { ItemTypeIcon } from '../ItemTypeIcon';
import { WeaponIcon } from './WeaponIcon';

interface WeaponChassisRackProps {
  weapons: WeaponItem[];
  equippedWeapon: WeaponItem;
  inspectedWeaponId: string | null;
  readOnly: boolean;
  activeOrbId?: CraftOrbId | null;
  onInspectWeapon: (weaponId: string | null) => void;
  onEquipWeapon: (weaponId: string) => void;
  onApplyOrbToWeapon?: (weaponId: string) => void;
  onToggleWeaponLock?: (weaponId: string) => void;
  onScrapWeapon?: (weaponId: string) => void;
}

export function WeaponChassisRack({
  weapons,
  equippedWeapon,
  inspectedWeaponId,
  readOnly,
  activeOrbId = null,
  onInspectWeapon,
  onEquipWeapon,
  onApplyOrbToWeapon,
  onToggleWeaponLock,
  onScrapWeapon,
}: WeaponChassisRackProps) {
  const isSocketTargeting = !readOnly && activeOrbId === 'add_socket';
  const inspectedWeapon =
    inspectedWeaponId && inspectedWeaponId !== equippedWeapon.id
      ? weapons.find((w) => w.id === inspectedWeaponId) ?? null
      : null;
  const headerWeapon = inspectedWeapon ?? equippedWeapon;

  return (
    <section>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <ItemTypeIcon type="weapon" className="w-4 h-4" />
          <h3 className="text-sm font-semibold text-[#F4EFE6]">Weapon</h3>
          <span className="text-xs font-mono-tabular text-[#64748B]">
            {weapons.length}
          </span>
          {weapons.length > 1 && !isSocketTargeting && (
            <span className="hidden sm:inline text-[11px] text-[#64748B]">
              · Click card to inspect slots without switching
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-[#9AA5B8]">
          {inspectedWeapon && (
            <span className="text-sky-300 font-semibold">Inspecting:</span>
          )}
          <span>{headerWeapon.baseStats.damageMult.toFixed(2)}× Dmg</span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span>{headerWeapon.baseStats.cadenceMult.toFixed(2)}× Atk Spd</span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span>{headerWeapon.baseStats.velocityMult.toFixed(2)}× Spd</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {weapons.map((wpn) => {
          const isEquipped = wpn.id === equippedWeapon.id;
          const isInspected = !isEquipped && wpn.id === inspectedWeaponId;
          const meta = RARITY_META[wpn.rarity];
          const lockedEntries: Array<[number, ModuleItem]> = Object.entries(
            wpn.lockedSlots
          )
            .map(([k, mod]) => [Number(k), mod] as [number, ModuleItem])
            .sort((a, b) => a[0] - b[0]);
          const lockedCount = lockedEntries.length;
          const openCount = Math.max(0, wpn.totalSlots - lockedCount);
          const canEquip = !readOnly && !isSocketTargeting && !isEquipped;
          const isLocked = Boolean(wpn.locked);
          const canToggleLock = !readOnly && !isSocketTargeting && Boolean(onToggleWeaponLock);
          const canScrap =
            !readOnly &&
            !isSocketTargeting &&
            !isEquipped &&
            !isLocked &&
            weapons.length > 1 &&
            Boolean(onScrapWeapon);
          const orbValidation = isSocketTargeting
            ? validateOrbOnWeapon('add_socket', wpn)
            : null;
          const isValidOrbTarget = Boolean(orbValidation?.valid);

          const handleCardClick = () => {
            if (isSocketTargeting && onApplyOrbToWeapon) {
              onApplyOrbToWeapon(wpn.id);
              return;
            }
            if (isEquipped) {
              onInspectWeapon(null);
              return;
            }
            onInspectWeapon(isInspected ? null : wpn.id);
          };

          return (
            <div
              key={wpn.id}
              role="button"
              tabIndex={0}
              onClick={handleCardClick}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCardClick();
                }
              }}
              className={`text-left px-3.5 py-2.5 rounded-lg border transition-all flex flex-col gap-1.5 ${
                isSocketTargeting
                  ? isValidOrbTarget
                    ? 'bg-purple-950/45 border-purple-400 ring-2 ring-purple-400/65 hover:bg-purple-950/65 cursor-pointer'
                    : 'bg-[#121622] border-[#262E3E] opacity-45 cursor-not-allowed'
                  : isInspected
                    ? 'bg-[#132032] border-sky-400 ring-1 ring-sky-400/45 cursor-pointer'
                    : isEquipped
                      ? 'bg-[#1D2536] border-[#F5B041] ring-1 ring-[#F5B041]/30 cursor-pointer'
                      : `bg-[#151B27] ${meta.borderClass} opacity-92 hover:opacity-100 hover:border-sky-400/75 cursor-pointer`
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <div className="shrink-0 mt-0.5">
                    <WeaponIcon archetypeId={wpn.archetypeId} size={30} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`font-semibold text-[13.5px] sm:text-sm leading-snug break-words ${
                        wpn.rarity === 'standard' ? 'text-[#F4EFE6]' : meta.textClass
                      }`}
                    >
                      {wpn.name}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10.5px] leading-none">
                      <ItemLevelBadge level={wpn.itemLevel} size="xs" />
                      <span className={`font-medium ${meta.textClass}`}>
                        {meta.label}
                      </span>
                      {isInspected && !isSocketTargeting && (
                        <span className="inline-flex items-center gap-0.5 font-mono-tabular font-semibold text-sky-300">
                          <Eye className="w-3 h-3" />
                          <span>Inspect</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isEquipped && !isSocketTargeting && (
                    <span className="text-[11px] font-mono-tabular font-semibold text-[#F5B041]">
                      Active
                    </span>
                  )}
                  {canEquip && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEquipWeapon(wpn.id);
                      }}
                      className="min-h-[28px] px-2.5 py-1 rounded bg-[#D4A048] hover:bg-[#E5B45D] text-[#0B111E] text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Equip
                    </button>
                  )}
                  {canToggleLock && (
                    <button
                      type="button"
                      aria-pressed={isLocked}
                      aria-label={
                        isLocked
                          ? `Unlock ${wpn.name} to allow salvage`
                          : `Lock ${wpn.name} to protect from salvage`
                      }
                      title={
                        isLocked
                          ? 'Locked — protected from salvage (click to unlock)'
                          : 'Lock to protect from salvage'
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleWeaponLock?.(wpn.id);
                      }}
                      className={`min-h-[28px] w-[28px] rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
                        isLocked
                          ? 'bg-[#2C210F] border-[#F5B041]/80 text-[#FDE047] hover:bg-[#3A2B13]'
                          : 'bg-[#121723] border-[#2C3549] text-[#64748B] hover:border-[#D4A048]/60 hover:text-[#E5C17B]'
                      }`}
                    >
                      {isLocked ? (
                        <Lock className="w-3.5 h-3.5" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                  {canScrap && (
                    <button
                      type="button"
                      aria-label={`Salvage ${wpn.name} for ${getWeaponSalvageValue(wpn)} Brass Scrip`}
                      title={`Salvage for +${getWeaponSalvageValue(wpn)} Brass Scrip`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onScrapWeapon?.(wpn.id);
                      }}
                      className="min-h-[28px] px-2 py-1 rounded bg-[#1E1911] hover:bg-[#312512] border border-[#D4A048]/40 hover:border-[#FDE047] text-[10.5px] font-mono-tabular font-semibold text-[#FDE047] inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <BrassScripIcon size={11} />
                      <span>+{getWeaponSalvageValue(wpn)}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] font-mono-tabular text-[#9AA5B8]">
                <span>
                  {wpn.totalSlots}s ({openCount} open) · {wpn.baseStats.damageMult.toFixed(2)}× Dmg ·{' '}
                  {wpn.baseStats.cadenceMult.toFixed(2)}× Spd
                </span>
                {lockedCount === 0 && (
                  <span className="text-[#64748B] font-sans">{wpn.subtitle}</span>
                )}
              </div>

              {lockedCount > 0 && (
                <div className="pt-1 border-t border-white/8 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] leading-tight">
                  <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-[#D4A048] shrink-0">
                    <Lock className="w-3 h-3" />
                    <span>{lockedCount} locked:</span>
                  </span>
                  {lockedEntries.map(([slotIdx, mod]) => {
                    const modMeta = RARITY_META[mod.rarity];
                    return (
                      <span
                        key={`${wpn.id}-lock-${slotIdx}`}
                        className={`inline-flex items-center gap-1 font-medium ${
                          mod.rarity === 'standard' ? 'text-[#CBD5E1]' : modMeta.textClass
                        }`}
                      >
                        <span className="font-mono-tabular text-[#9AA5B8]">
                          #{slotIdx + 1}
                        </span>
                        <span>{mod.name}</span>
                      </span>
                    );
                  })}
                </div>
              )}

              {orbValidation && (
                <div
                  className={`pt-1 border-t border-white/10 text-[10.5px] font-mono-tabular font-semibold ${
                    orbValidation.valid ? 'text-purple-200' : 'text-[#94A3B8]'
                  }`}
                >
                  {orbValidation.valid ? orbValidation.preview : orbValidation.reason}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
