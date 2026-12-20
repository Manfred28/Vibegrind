import { WEAPON_MASTERWORK_OPTIONS } from '../../game/masterwork';
import { MasterworkSeal } from './forge/ForgeToolPanels';
import { Eye, Lock, Unlock } from 'lucide-react';
import { useState } from 'react';
import { getWeaponSalvageValue } from '../../game/bazaar';
import { MYTHIC_WEAPON_ASPECTS } from '../../game/catalog';
import { validateOrbOnWeapon } from '../../game/craftOrbs';
import { CraftOrbId, ModuleItem, WeaponItem } from '../../game/types';
import { BrassScripIcon } from '../BrassScripIcon';
import { ItemLevelBadge } from '../ItemLevelBadge';
import { ItemRarityBadge } from '../ItemRarityBadge';
import { ItemTypeIcon } from '../ItemTypeIcon';
import { Term } from '../Term';
import { getWeaponClassAssetUrl } from './hangarAssets';
import { WeaponIcon } from './WeaponIcon';

interface WeaponChassisRackProps {
  weapons: WeaponItem[];
  equippedWeapon: WeaponItem;
  openSlots?: Record<number, ModuleItem | null>;
  inspectedWeaponId: string | null;
  readOnly: boolean;
  activeOrbId?: CraftOrbId | null;
  onInspectWeapon: (weaponId: string | null) => void;
  onEquipWeapon: (weaponId: string) => void;
  onApplyOrbToWeapon?: (weaponId: string) => void;
  onToggleWeaponLock?: (weaponId: string) => void;
  onScrapWeapon?: (weaponId: string) => void;
  showExtraDetails?: boolean;
}

export function WeaponChassisRack({
  weapons,
  equippedWeapon,
  openSlots,
  inspectedWeaponId,
  readOnly,
  activeOrbId = null,
  onInspectWeapon,
  onEquipWeapon,
  onApplyOrbToWeapon,
  onToggleWeaponLock,
  onScrapWeapon,
  showExtraDetails = false,
}: WeaponChassisRackProps) {
  const [failedArt, setFailedArt] = useState<Record<string, boolean>>({});
  const isSocketTargeting = !readOnly && activeOrbId === 'add_socket';
  const inspectedWeapon =
    inspectedWeaponId && inspectedWeaponId !== equippedWeapon.id
      ? weapons.find((w) => w.id === inspectedWeaponId) ?? null
      : null;
  // The weapon shown in the bench detail header (its multipliers are listed there, so its
  // shelf card skips them; other cards keep a compact Dmg/Rate line for comparison).
  const headerWeapon = inspectedWeapon ?? equippedWeapon;

  return (
    <section className="space-y-2">
      {/* Open Shelf Header (no outer container box) */}
      <div className="px-0.5 flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <ItemTypeIcon type="weapon" className="w-4 h-4" />
          <h3 className="font-display text-sm sm:text-[15px] font-bold text-[#FAF2E2] tracking-wide drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
            Armory Weapon Shelf
          </h3>
          <span className="text-xs font-mono-tabular text-[#C2AE8E]">
            {weapons.length} {weapons.length === 1 ? 'frame' : 'frames'}
          </span>
          {weapons.length > 1 && !isSocketTargeting && (
            <span className="hidden sm:inline text-[11px] text-[#9E8E75]">
              · Click a chassis to inspect slots before bolting it on
            </span>
          )}
        </div>
        {/* Weapon multipliers live once, in the bench detail header below (no duplicate strip here). */}
        {inspectedWeapon && (
          <div className="text-xs font-mono-tabular text-[#F5C563] font-semibold">
            Inspecting: {inspectedWeapon.name}
          </div>
        )}
      </div>

      {/* Weapons Resting Directly on the Riveted Oak Armory Shelf */}
      <div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pb-2.5">
          {weapons.map((wpn) => {
            const isEquipped = wpn.id === equippedWeapon.id;
            const isInspected = !isEquipped && wpn.id === inspectedWeaponId;
            const artUrl = getWeaponClassAssetUrl(wpn.archetypeId);
            const artMissing = Boolean(failedArt[artUrl]);
            const lockedEntries: Array<[number, ModuleItem]> = Object.entries(
              wpn.lockedSlots
            )
              .map(([k, mod]) => [Number(k), mod] as [number, ModuleItem])
              .sort((a, b) => a[0] - b[0]);
            const lockedCount = lockedEntries.length;
            const unrivetedCount = Math.max(0, wpn.totalSlots - lockedCount);
            let filledOpenCount = 0;
            if (isEquipped && openSlots) {
              for (let i = 0; i < wpn.totalSlots; i += 1) {
                if (!wpn.lockedSlots[i] && openSlots[i]) {
                  filledOpenCount += 1;
                }
              }
            }
            const filledCount = lockedCount + filledOpenCount;
            const emptyCount = Math.max(0, wpn.totalSlots - filledCount);
            const punchedTag = wpn.socketPunched ? ' · Punched' : '';
            const socketSummaryLabel = showExtraDetails
              ? isEquipped && openSlots
                ? `${filledCount}/${wpn.totalSlots} filled · ${emptyCount} empty · ${unrivetedCount} unriveted${punchedTag}`
                : `${wpn.totalSlots} ${wpn.totalSlots === 1 ? 'socket' : 'sockets'} · ${unrivetedCount} unriveted${
                    lockedCount > 0 ? ` · ${lockedCount} riveted` : ''
                  }${punchedTag}`
              : isEquipped && openSlots
                ? `${filledCount}/${wpn.totalSlots} sockets loaded${punchedTag}`
                : `${wpn.totalSlots} ${wpn.totalSlots === 1 ? 'socket' : 'sockets'}${punchedTag}`;
            const canEquip = !readOnly && !isSocketTargeting && !isEquipped;
            const isLocked = Boolean(wpn.locked);
            const canToggleLock =
              !readOnly && !isSocketTargeting && Boolean(onToggleWeaponLock);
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

            const cardActionLabel = isSocketTargeting
              ? isValidOrbTarget
                ? `Apply Socket Punch to ${wpn.name}`
                : `${wpn.name} cannot take a Socket Punch`
              : isEquipped
                ? `Inspect mounted chassis ${wpn.name}`
                : isInspected
                  ? `Stop inspecting ${wpn.name}`
                  : `Inspect ${wpn.name}`;

            return (
              <div
                key={wpn.id}
                className={`group relative text-left rounded-xl border overflow-hidden transition-all flex flex-col justify-between shadow-[0_8px_18px_rgba(0,0,0,0.55)] ${
                  isSocketTargeting
                    ? isValidOrbTarget
                      ? 'bg-purple-950/65 border-purple-400 ring-2 ring-purple-400/65'
                      : 'bg-[#15110D]/80 border-[#382C1E] opacity-45'
                    : isInspected
                      ? 'bg-[#1D1811] border-[#F5C563] ring-1 ring-[#F5C563]/60'
                      : isEquipped
                        ? 'bg-[#21180E] border-[#F5B041] ring-1 ring-[#F5B041]/55'
                        : 'bg-[#17120D]/92 border-[#755A35]/70 hover:border-[#D4A048] hover:-translate-y-0.5'
                }`}
              >
                {/* Painted Weapon-Class Peg Rack Illustration Backdrop */}
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
                  {!artMissing && (
                    <img
                      src={artUrl}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedArt((prev) => ({ ...prev, [artUrl]: true }))
                      }
                      className="w-full h-full object-cover object-center scale-[1.08] opacity-55 group-hover:opacity-70 transition-opacity duration-200"
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-r from-[#110D0A]/90 via-[#140F0B]/70 to-[#120D09]/88"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#0D0A08]/95 via-transparent to-[#0D0A08]/55"
                  />
                </div>

                {/* Full-card primary interactive button (sibling to Equip/Lock/Salvage controls — zero nested buttons) */}
                <button
                  type="button"
                  onClick={handleCardClick}
                  disabled={isSocketTargeting && !isValidOrbTarget}
                  aria-label={cardActionLabel}
                  aria-pressed={isSocketTargeting ? undefined : isInspected || isEquipped}
                  className={`absolute inset-0 z-10 w-full h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D4A048] ${
                    isSocketTargeting && !isValidOrbTarget
                      ? 'cursor-not-allowed'
                      : 'cursor-pointer'
                  }`}
                />

                {/* Weapon Content Layer */}
                <div className="pointer-events-none relative z-20 px-3 py-2.5 flex flex-col gap-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      <div className="shrink-0 mt-0.5">
                        <WeaponIcon archetypeId={wpn.archetypeId} size={30} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-display font-bold text-[13.5px] leading-snug text-[#FAF2E2] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] truncate">
                          {wpn.name}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10.5px] leading-none">
                          <Term id="ilvl" plain className="pointer-events-auto z-30">
                            <ItemLevelBadge level={wpn.itemLevel} size="xs" />
                          </Term>
                          <Term id="rarity" plain className="pointer-events-auto z-30">
                            <ItemRarityBadge rarity={wpn.rarity} size="xs" />
                          </Term>
                          {isInspected && !isSocketTargeting && (
                            <span className="inline-flex items-center gap-0.5 font-mono-tabular font-semibold text-[#F5C563]">
                              <Eye className="w-3 h-3" />
                              <span>Inspect</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="pointer-events-auto relative z-30 flex items-center gap-1 shrink-0">
                      {isEquipped && !isSocketTargeting && (
                        <span className="text-[10.5px] font-mono-tabular font-bold uppercase tracking-wide text-[#FDE047] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                          Mounted
                        </span>
                      )}
                      {canEquip && (
                        <button
                          type="button"
                          onClick={() => onEquipWeapon(wpn.id)}
                          className="wh-btn-brass min-h-[38px] sm:min-h-[30px] px-3 sm:px-2.5 py-1 sm:py-0.5 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          Equip
                        </button>
                      )}
                      {readOnly && !isEquipped && !isSocketTargeting && (
                        <span
                          title="Weapon setup is locked during this sortie — cannot swap weapons"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1A130D]/90 border border-amber-500/40 text-[10px] font-mono-tabular font-semibold uppercase tracking-wide text-amber-300/90 whitespace-nowrap"
                        >
                          <Lock className="w-2.5 h-2.5 shrink-0" />
                          <span>Locked</span>
                        </span>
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
                          onClick={() => onToggleWeaponLock?.(wpn.id)}
                          className={`min-h-[38px] min-w-[38px] sm:min-h-[30px] sm:min-w-[30px] rounded-md border inline-flex items-center justify-center transition-colors cursor-pointer ${
                            isLocked
                              ? 'bg-[#33230F]/95 border-[#F5B041]/85 text-[#FDE047]'
                              : 'bg-[#140F0B]/85 border-[#594429] text-[#A8967B] hover:border-[#D4A048] hover:text-[#F5C563]'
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
                          onClick={() => onScrapWeapon?.(wpn.id)}
                          className="min-h-[38px] sm:min-h-[30px] px-2.5 sm:px-2 py-1 sm:py-0.5 rounded-md bg-[#1F160D]/90 hover:bg-[#332412] border border-[#9E7539]/70 hover:border-[#FDE047] text-[10.5px] font-mono-tabular font-semibold text-[#FDE047] inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <BrassScripIcon size={11} />
                          <span>+{getWeaponSalvageValue(wpn)}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10.5px] font-mono-tabular text-[#DFD3BD] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                    <span>{socketSummaryLabel}</span>
                    {wpn.id !== headerWeapon.id && (
                      <span className="text-[#E5D2AE]">
                        {wpn.baseStats.damageMult.toFixed(2)}× Dmg ·{' '}
                        {wpn.baseStats.cadenceMult.toFixed(2)}× Rate
                      </span>
                    )}
                  </div>

                  {wpn.specialtyName && (
                    <div className="pt-1 border-t border-teal-400/25 text-[10.5px] leading-snug">
                      <span className="font-semibold text-teal-300">
                        {wpn.specialtyName}
                      </span>
                      {wpn.specialtySummary && (
                        <span className="text-[#C7D6E4] ml-1.5">
                          · {wpn.specialtySummary}
                        </span>
                      )}
                    </div>
                  )}

                  {wpn.masterwork && wpn.masterworkStat && (
                    <div className="pt-1 border-t border-amber-300/35 text-[10.5px] leading-snug inline-flex items-center gap-1.5 w-full">
                      <MasterworkSeal />
                      <span className="font-semibold text-amber-200">Masterwork</span>
                      <span className="text-[#F3E6C8]">
                        · {WEAPON_MASTERWORK_OPTIONS.find((o) => o.stat === wpn.masterworkStat)?.detail}
                      </span>
                    </div>
                  )}

                  {wpn.mythicAspectId && MYTHIC_WEAPON_ASPECTS[wpn.mythicAspectId] && (
                    <div className="pt-1 border-t border-emerald-400/35 text-[10.5px] leading-snug">
                      <span className="font-semibold text-emerald-300">
                        Mythic · {MYTHIC_WEAPON_ASPECTS[wpn.mythicAspectId].name}
                      </span>
                      <span className="text-[#D4F0E5] ml-1.5">
                        · {MYTHIC_WEAPON_ASPECTS[wpn.mythicAspectId].aspectSummary}
                      </span>
                    </div>
                  )}

                  {lockedCount > 0 && (
                    <div className="mt-1 px-2 py-1 rounded-md bg-[#26190B]/90 border border-[#E5B45D]/55 flex flex-wrap items-center gap-1.5 text-[10px] leading-tight">
                      <span className="inline-flex items-center gap-1 font-mono-tabular font-bold uppercase tracking-wide text-[#FDE047] shrink-0">
                        <Lock className="w-3 h-3 text-[#F5B041]" />
                        <span>Riveted ({lockedCount}):</span>
                      </span>
                      {lockedEntries.map(([slotIdx, mod]) => (
                        <span
                          key={`${wpn.id}-lock-${slotIdx}`}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#181109] border border-[#D4A048]/50 font-medium text-[#FAF2E2]"
                        >
                          <span className="font-mono-tabular font-bold text-[#F5C563]">
                            #{slotIdx + 1}
                          </span>
                          <ItemRarityBadge
                            rarity={mod.rarity}
                            size="2xs"
                            variant="pip"
                          />
                          <span>{mod.name}</span>
                        </span>
                      ))}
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
              </div>
            );
          })}
        </div>

        {/* Physical Riveted Oak Shelf Plank Lip Supporting the Weapons */}
        <div className="h-2.5 w-full rounded-b-lg wh-shelf-lip flex items-center justify-between px-8">
          <span className="w-1.5 h-1.5 rounded-full bg-[#D4A048]/75" />
          <span className="hidden sm:inline-block w-1.5 h-1.5 rounded-full bg-[#D4A048]/75" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#D4A048]/75" />
        </div>
      </div>
    </section>
  );
}
