import { getWeaponSalvageValue } from '../../game/bazaar';
import { validateOrbOnWeapon } from '../../game/craftOrbs';
import { CraftOrbId, RARITY_META, WeaponItem } from '../../game/types';
import { BrassScripIcon } from '../BrassScripIcon';
import { ItemLevelBadge } from '../ItemLevelBadge';
import { ItemTypeIcon } from '../ItemTypeIcon';
import { WeaponIcon } from './WeaponIcon';

interface WeaponChassisRackProps {
  weapons: WeaponItem[];
  equippedWeapon: WeaponItem;
  readOnly: boolean;
  activeOrbId?: CraftOrbId | null;
  onSelectWeapon: (weaponId: string) => void;
  onApplyOrbToWeapon?: (weaponId: string) => void;
  onScrapWeapon?: (weaponId: string) => void;
}

export function WeaponChassisRack({
  weapons,
  equippedWeapon,
  readOnly,
  activeOrbId = null,
  onSelectWeapon,
  onApplyOrbToWeapon,
  onScrapWeapon,
}: WeaponChassisRackProps) {
  const isSocketTargeting = !readOnly && activeOrbId === 'add_socket';

  return (
    <section>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <ItemTypeIcon type="weapon" className="w-4 h-4" />
          <h3 className="text-sm font-semibold text-[#F4EFE6]">Weapon</h3>
          <span className="text-xs font-mono-tabular text-[#64748B]">
            {weapons.length}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-[#9AA5B8]">
          <span>{equippedWeapon.baseStats.damageMult.toFixed(2)}× Dmg</span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span>{equippedWeapon.baseStats.cadenceMult.toFixed(2)}× Atk Spd</span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span>{equippedWeapon.baseStats.velocityMult.toFixed(2)}× Spd</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {weapons.map((wpn) => {
          const isEquipped = wpn.id === equippedWeapon.id;
          const meta = RARITY_META[wpn.rarity];
          const lockedCount = Object.keys(wpn.lockedSlots).length;
          const canScrap =
            !readOnly &&
            !isSocketTargeting &&
            !isEquipped &&
            weapons.length > 1 &&
            Boolean(onScrapWeapon);
          const orbValidation = isSocketTargeting
            ? validateOrbOnWeapon('add_socket', wpn)
            : null;
          const isValidOrbTarget = Boolean(orbValidation?.valid);

          const handleActivate = () => {
            if (readOnly) return;
            if (isSocketTargeting && onApplyOrbToWeapon) {
              onApplyOrbToWeapon(wpn.id);
              return;
            }
            onSelectWeapon(wpn.id);
          };

          return (
            <div
              key={wpn.id}
              role="button"
              tabIndex={readOnly ? -1 : 0}
              aria-disabled={readOnly}
              onClick={handleActivate}
              onKeyDown={(e) => {
                if (!readOnly && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  handleActivate();
                }
              }}
              className={`text-left px-3.5 py-2.5 rounded-lg border transition-all flex flex-col gap-1.5 ${
                isSocketTargeting
                  ? isValidOrbTarget
                    ? 'bg-purple-950/45 border-purple-400 ring-2 ring-purple-400/65 hover:bg-purple-950/65 cursor-pointer'
                    : 'bg-[#121622] border-[#262E3E] opacity-45 cursor-not-allowed'
                  : isEquipped
                    ? 'bg-[#1D2536] border-[#F5B041] ring-1 ring-[#F5B041]/30'
                    : `bg-[#151B27] ${meta.borderClass} opacity-90 hover:opacity-100 hover:border-[#F5B041]/75`
              } ${readOnly ? 'cursor-default' : isSocketTargeting ? '' : 'cursor-pointer'}`}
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
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isEquipped && !isSocketTargeting && (
                    <span className="text-[11px] font-mono-tabular font-semibold text-[#F5B041]">
                      Active
                    </span>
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
                  {wpn.totalSlots}s · {wpn.baseStats.damageMult.toFixed(2)}× Dmg ·{' '}
                  {wpn.baseStats.cadenceMult.toFixed(2)}× Atk Spd
                </span>
                <span className="text-[#64748B] font-sans">
                  {lockedCount > 0 ? `${lockedCount} locked` : wpn.subtitle}
                </span>
              </div>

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
