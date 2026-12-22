import { Lock, Unlock } from 'lucide-react';
import { useState } from 'react';
import {
  BulkSalvageFilter,
  getCubeSalvageValue,
  getModuleSalvageValue,
  getWeaponSalvageValue,
  SalvageScope,
  selectBulkSalvageItems,
} from '../../game/bazaar';
import { CUBE_TYPE_META } from '../../game/defenseCatalog';
import {
  ModuleItem,
  PowerCubeItem,
  RARITY_META,
  WeaponItem,
} from '../../game/types';
import { BrassScripIcon } from '../BrassScripIcon';
import { PowerCubeIcon } from '../defense/CubeGlyph';
import { formatModuleStatLines } from '../hangar/moduleFormatting';
import { ModuleIcon } from '../hangar/ModuleIcon';
import { WeaponIcon } from '../hangar/WeaponIcon';
import { ItemLevelBadge } from '../ItemLevelBadge';
import { ItemRarityBadge } from '../ItemRarityBadge';

export type { SalvageScope };

export interface BazaarSalvagePanelProps {
  areaLevel: number;
  salvageableWeapons: WeaponItem[];
  cargo: ModuleItem[];
  cubeCargo: PowerCubeItem[];
  onScrapWeapon: (weaponId: string) => void;
  onScrapModule: (moduleId: string) => void;
  onScrapCube: (cubeId: string) => void;
  onToggleWeaponLock?: (weaponId: string) => void;
  onToggleModuleLock?: (moduleId: string) => void;
  onToggleCubeLock?: (cubeId: string) => void;
  onBulkScrap: (
    scope: SalvageScope,
    filter: BulkSalvageFilter
  ) => { count: number; scrip: number };
  onSalvageSpeech: () => void;
}

export function BazaarSalvagePanel({
  areaLevel,
  salvageableWeapons,
  cargo,
  cubeCargo,
  onScrapWeapon,
  onScrapModule,
  onScrapCube,
  onToggleWeaponLock,
  onToggleModuleLock,
  onToggleCubeLock,
  onBulkScrap,
  onSalvageSpeech,
}: BazaarSalvagePanelProps) {
  const [salvageScope, setSalvageScope] = useState<SalvageScope>('all');

  const safeAreaLevel = Math.max(1, Math.floor(areaLevel));
  const cutoff5 = safeAreaLevel - 5;
  const cutoff10 = safeAreaLevel - 10;

  const totalSalvageable =
    salvageableWeapons.length + cargo.length + cubeCargo.length;

  const computeBulkPreview = (
    filter: BulkSalvageFilter
  ): { count: number; scrip: number } => {
    const sel = selectBulkSalvageItems({
      scope: salvageScope,
      filter,
      weapons: salvageableWeapons,
      modules: cargo,
      cubes: cubeCargo,
    });
    return { count: sel.count, scrip: sel.scrip };
  };

  const stdBulk = computeBulkPreview({
    mode: 'rarities',
    rarities: ['standard'],
  });
  const brassBulk = computeBulkPreview({
    mode: 'rarities',
    rarities: ['brass'],
  });
  const stdBrassBulk = computeBulkPreview({
    mode: 'rarities',
    rarities: ['standard', 'brass'],
  });
  const below5Bulk = computeBulkPreview({
    mode: 'max_ilvl',
    maxItemLevel: cutoff5,
  });
  const below10Bulk = computeBulkPreview({
    mode: 'max_ilvl',
    maxItemLevel: cutoff10,
  });

  const visibleWeapons =
    salvageScope === 'all' || salvageScope === 'weapon' ? salvageableWeapons : [];
  const visibleModules =
    salvageScope === 'all' || salvageScope === 'module' ? cargo : [];
  const visibleCubes =
    salvageScope === 'all' || salvageScope === 'cube' ? cubeCargo : [];
  const visibleCount =
    visibleWeapons.length + visibleModules.length + visibleCubes.length;

  const handleBulkScrap = (filter: BulkSalvageFilter) => {
    const res = onBulkScrap(salvageScope, filter);
    if (res.count > 0) onSalvageSpeech();
  };

  return (
    <div className="space-y-4">
      {/* Type-Scoped, Rarity-Based & iLvl-Based 1-Click Quick Salvage Controls */}
      <div className="rounded-lg bg-[#0E131D] border border-[#252E40] p-3 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0A0E17] border border-[#222B3C]">
            {(
              [
                ['all', `All Spare (${totalSalvageable})`],
                ['weapon', `Weapons (${salvageableWeapons.length})`],
                ['module', `Modules (${cargo.length})`],
                ['cube', `Cubes (${cubeCargo.length})`],
              ] as Array<[SalvageScope, string]>
            ).map(([scope, label]) => (
              <button
                key={scope}
                type="button"
                onClick={() => setSalvageScope(scope)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  salvageScope === scope
                    ? 'bg-[#D4A048] text-[#0B111E] font-semibold'
                    : 'text-[#9AA5B8] hover:text-[#F4EFE6]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-xs text-[#9AA5B8]">
            Equipped, locked &amp; Legendary items stay safe from bulk salvage.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={stdBulk.count === 0}
            onClick={() =>
              handleBulkScrap({ mode: 'rarities', rarities: ['standard'] })
            }
            className="min-h-[36px] px-3 py-1.5 rounded-md bg-[#181F2D] hover:bg-[#232D42] disabled:opacity-40 disabled:cursor-not-allowed border border-[#3B4861] hover:border-[#F5B041]/75 text-xs font-semibold text-[#F4EFE6] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Salvage Standard ({stdBulk.count})</span>
            {stdBulk.scrip > 0 && (
              <span className="inline-flex items-center gap-1 font-mono-tabular text-[#FDE047]">
                <BrassScripIcon size={12} />+{stdBulk.scrip.toLocaleString()}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={brassBulk.count === 0}
            onClick={() =>
              handleBulkScrap({ mode: 'rarities', rarities: ['brass'] })
            }
            className="min-h-[36px] px-3 py-1.5 rounded-md bg-[#1F1A11] hover:bg-[#2E2414] disabled:opacity-40 disabled:cursor-not-allowed border border-[#D4A048]/50 hover:border-[#FDE047] text-xs font-semibold text-amber-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Salvage Brass ({brassBulk.count})</span>
            {brassBulk.scrip > 0 && (
              <span className="inline-flex items-center gap-1 font-mono-tabular text-[#FDE047]">
                <BrassScripIcon size={12} />+{brassBulk.scrip.toLocaleString()}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={stdBrassBulk.count === 0}
            onClick={() =>
              handleBulkScrap({
                mode: 'rarities',
                rarities: ['standard', 'brass'],
              })
            }
            className="min-h-[36px] px-3 py-1.5 rounded-md bg-[#2A1F0E] hover:bg-[#3A2A12] disabled:opacity-40 disabled:cursor-not-allowed border border-[#F5B041]/60 hover:border-[#FDE047] text-xs font-semibold text-[#FDE047] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Salvage Standard + Brass ({stdBrassBulk.count})</span>
            {stdBrassBulk.scrip > 0 && (
              <span className="inline-flex items-center gap-1 font-mono-tabular">
                <BrassScripIcon size={12} />+{stdBrassBulk.scrip.toLocaleString()}
              </span>
            )}
          </button>
        </div>

        {/* Item-Level Quick Salvage relative to current Area Level (includes Ace-Grade & Sky Warden) */}
        <div className="pt-2.5 border-t border-[#1F2737] flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#9AA5B8] mr-1">
            By iLvl (Area Lv <span className="font-mono-tabular">{safeAreaLevel}</span>, all non-Legendary):
          </span>

          <button
            type="button"
            disabled={below5Bulk.count === 0}
            title={
              cutoff5 >= 1
                ? `Salvage all unlocked non-Legendary spare gear at iLvl ${cutoff5} or lower (5+ below Area Lv ${safeAreaLevel})`
                : `Available once Area Lv reaches 6+ (currently Lv ${safeAreaLevel})`
            }
            onClick={() =>
              handleBulkScrap({ mode: 'max_ilvl', maxItemLevel: cutoff5 })
            }
            className="min-h-[36px] px-3 py-1.5 rounded-md bg-[#1C1624] hover:bg-[#291F36] disabled:opacity-40 disabled:cursor-not-allowed border border-purple-400/50 hover:border-purple-300 text-xs font-semibold text-purple-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>
              {cutoff5 >= 1
                ? `Sell ≤ iLvl ${cutoff5} (-5) (${below5Bulk.count})`
                : 'Sell -5 iLvl (0)'}
            </span>
            {below5Bulk.scrip > 0 && (
              <span className="inline-flex items-center gap-1 font-mono-tabular text-[#FDE047]">
                <BrassScripIcon size={12} />+{below5Bulk.scrip.toLocaleString()}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={below10Bulk.count === 0}
            title={
              cutoff10 >= 1
                ? `Salvage all unlocked non-Legendary spare gear at iLvl ${cutoff10} or lower (10+ below Area Lv ${safeAreaLevel})`
                : `Available once Area Lv reaches 11+ (currently Lv ${safeAreaLevel})`
            }
            onClick={() =>
              handleBulkScrap({ mode: 'max_ilvl', maxItemLevel: cutoff10 })
            }
            className="min-h-[36px] px-3 py-1.5 rounded-md bg-[#161E2B] hover:bg-[#202C40] disabled:opacity-40 disabled:cursor-not-allowed border border-sky-400/50 hover:border-sky-300 text-xs font-semibold text-sky-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>
              {cutoff10 >= 1
                ? `Sell ≤ iLvl ${cutoff10} (-10) (${below10Bulk.count})`
                : 'Sell -10 iLvl (0)'}
            </span>
            {below10Bulk.scrip > 0 && (
              <span className="inline-flex items-center gap-1 font-mono-tabular text-[#FDE047]">
                <BrassScripIcon size={12} />+{below10Bulk.scrip.toLocaleString()}
              </span>
            )}
          </button>
        </div>
      </div>

      {visibleCount === 0 ? (
        <div className="py-10 text-center text-sm text-[#64748B] rounded-lg border border-dashed border-[#262F40]">
          No spare gear matching this filter.
        </div>
      ) : (
        <>
          {/* Spare Weapons */}
          {visibleWeapons.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#F5B041] mb-2">
                Spare Weapons (<span className="font-mono-tabular">{visibleWeapons.length}</span>)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {visibleWeapons.map((wpn) => {
                  const meta = RARITY_META[wpn.rarity];
                  const val = getWeaponSalvageValue(wpn);
                  return (
                    <div
                      key={wpn.id}
                      className={`px-3 py-2.5 rounded-lg bg-[#151B27] border ${meta.borderClass} flex items-start justify-between gap-2`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <div className="shrink-0 mt-0.5">
                          <WeaponIcon archetypeId={wpn.archetypeId} size={28} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-xs font-semibold leading-snug break-words ${
                              wpn.rarity === 'standard'
                                ? 'text-[#F4EFE6]'
                                : meta.textClass
                            }`}
                          >
                            {wpn.name}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#9AA5B8]">
                            <ItemLevelBadge level={wpn.itemLevel} size="xs" />
                            <ItemRarityBadge rarity={wpn.rarity} size="xs" />
                            <span className="font-mono-tabular">{wpn.totalSlots}s</span>
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 flex items-center gap-1">
                        {onToggleWeaponLock && (
                          <button
                            type="button"
                            aria-pressed={Boolean(wpn.locked)}
                            aria-label={
                              wpn.locked
                                ? `Unlock ${wpn.name} to allow salvage`
                                : `Lock ${wpn.name} to protect from salvage`
                            }
                            title={
                              wpn.locked
                                ? 'Locked — protected from salvage'
                                : 'Lock to protect from salvage'
                            }
                            onClick={() => onToggleWeaponLock(wpn.id)}
                            className={`h-[30px] w-[30px] rounded-md border inline-flex items-center justify-center transition-colors cursor-pointer ${
                              wpn.locked
                                ? 'bg-[#2C210F] border-[#F5B041]/80 text-[#FDE047] hover:bg-[#3A2B13]'
                                : 'bg-[#121723] border-[#2C3549] text-[#64748B] hover:border-[#D4A048]/60 hover:text-[#E5C17B]'
                            }`}
                          >
                            {wpn.locked ? (
                              <Lock className="w-3.5 h-3.5" />
                            ) : (
                              <Unlock className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={Boolean(wpn.locked)}
                          title={wpn.locked ? 'Unlock item to salvage' : `Salvage for +${val} Brass Scrip`}
                          onClick={() => {
                            if (wpn.locked) return;
                            onScrapWeapon(wpn.id);
                            onSalvageSpeech();
                          }}
                          className="px-2.5 py-1.5 rounded-md bg-[#241B0E] hover:bg-[#362712] disabled:opacity-35 disabled:cursor-not-allowed border border-[#D4A048]/55 hover:border-[#FDE047] text-[11px] font-mono-tabular font-semibold text-[#FDE047] inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <BrassScripIcon size={13} />
                          <span>+{val}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Spare Ordnance Modules */}
          {visibleModules.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-sky-300 mb-2">
                Ordnance Cargo (<span className="font-mono-tabular">{visibleModules.length}</span>)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {visibleModules.map((mod) => {
                  const meta = RARITY_META[mod.rarity];
                  const val = getModuleSalvageValue(mod);
                  const formatted = formatModuleStatLines(mod);
                  return (
                    <div
                      key={mod.id}
                      className={`px-3 py-2.5 rounded-lg bg-[#151B27] border ${meta.borderClass} flex items-start justify-between gap-2`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <div className="shrink-0 mt-0.5">
                          <ModuleIcon module={mod} size={26} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-xs font-semibold leading-snug break-words ${
                              mod.rarity === 'standard'
                                ? 'text-[#F4EFE6]'
                                : meta.textClass
                            }`}
                          >
                            {mod.name}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#9AA5B8]">
                            <ItemLevelBadge level={mod.itemLevel} size="xs" />
                            <ItemRarityBadge rarity={mod.rarity} size="xs" />
                            <span>{formatted.coreLines.slice(0, 2).join(' · ')}</span>
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 flex items-center gap-1">
                        {onToggleModuleLock && (
                          <button
                            type="button"
                            aria-pressed={Boolean(mod.locked)}
                            aria-label={
                              mod.locked
                                ? `Unlock ${mod.name} to allow salvage`
                                : `Lock ${mod.name} to protect from salvage`
                            }
                            title={
                              mod.locked
                                ? 'Locked — protected from salvage'
                                : 'Lock to protect from salvage'
                            }
                            onClick={() => onToggleModuleLock(mod.id)}
                            className={`h-[30px] w-[30px] rounded-md border inline-flex items-center justify-center transition-colors cursor-pointer ${
                              mod.locked
                                ? 'bg-[#2C210F] border-[#F5B041]/80 text-[#FDE047] hover:bg-[#3A2B13]'
                                : 'bg-[#121723] border-[#2C3549] text-[#64748B] hover:border-[#D4A048]/60 hover:text-[#E5C17B]'
                            }`}
                          >
                            {mod.locked ? (
                              <Lock className="w-3.5 h-3.5" />
                            ) : (
                              <Unlock className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={Boolean(mod.locked)}
                          title={mod.locked ? 'Unlock item to salvage' : `Salvage for +${val} Brass Scrip`}
                          onClick={() => {
                            if (mod.locked) return;
                            onScrapModule(mod.id);
                            onSalvageSpeech();
                          }}
                          className="px-2.5 py-1.5 rounded-md bg-[#241B0E] hover:bg-[#362712] disabled:opacity-35 disabled:cursor-not-allowed border border-[#D4A048]/55 hover:border-[#FDE047] text-[11px] font-mono-tabular font-semibold text-[#FDE047] inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <BrassScripIcon size={13} />
                          <span>+{val}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Spare Power Cubes */}
          {visibleCubes.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-emerald-300 mb-2">
                Power Cube Cargo (<span className="font-mono-tabular">{visibleCubes.length}</span>)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {visibleCubes.map((cube) => {
                  const rarityMeta = RARITY_META[cube.rarity];
                  const cubeMeta = CUBE_TYPE_META[cube.cubeType];
                  const val = getCubeSalvageValue(cube);
                  return (
                    <div
                      key={cube.id}
                      className={`px-3 py-2.5 rounded-lg bg-[#151B27] border ${rarityMeta.borderClass} flex items-start justify-between gap-2`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <div className="shrink-0 mt-0.5">
                          <PowerCubeIcon type={cube.cubeType} size={28} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-xs font-semibold leading-snug break-words ${
                              cube.rarity === 'standard'
                                ? 'text-[#F4EFE6]'
                                : rarityMeta.textClass
                            }`}
                          >
                            {cube.name}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[#9AA5B8]">
                            <ItemLevelBadge level={cube.itemLevel} size="xs" />
                            <ItemRarityBadge rarity={cube.rarity} size="xs" />
                            <span className={cubeMeta.textClass}>
                              <span className="font-mono-tabular">+{cube.primaryValue}</span> {cubeMeta.label}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 flex items-center gap-1">
                        {onToggleCubeLock && (
                          <button
                            type="button"
                            aria-pressed={Boolean(cube.locked)}
                            aria-label={
                              cube.locked
                                ? `Unlock ${cube.name} to allow salvage`
                                : `Lock ${cube.name} to protect from salvage`
                            }
                            title={
                              cube.locked
                                ? 'Locked — protected from salvage'
                                : 'Lock to protect from salvage'
                            }
                            onClick={() => onToggleCubeLock(cube.id)}
                            className={`h-[30px] w-[30px] rounded-md border inline-flex items-center justify-center transition-colors cursor-pointer ${
                              cube.locked
                                ? 'bg-[#2C210F] border-[#F5B041]/80 text-[#FDE047] hover:bg-[#3A2B13]'
                                : 'bg-[#121723] border-[#2C3549] text-[#64748B] hover:border-[#D4A048]/60 hover:text-[#E5C17B]'
                            }`}
                          >
                            {cube.locked ? (
                              <Lock className="w-3.5 h-3.5" />
                            ) : (
                              <Unlock className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={Boolean(cube.locked)}
                          title={cube.locked ? 'Unlock item to salvage' : `Salvage for +${val} Brass Scrip`}
                          onClick={() => {
                            if (cube.locked) return;
                            onScrapCube(cube.id);
                            onSalvageSpeech();
                          }}
                          className="px-2.5 py-1.5 rounded-md bg-[#241B0E] hover:bg-[#362712] disabled:opacity-35 disabled:cursor-not-allowed border border-[#D4A048]/55 hover:border-[#FDE047] text-[11px] font-mono-tabular font-semibold text-[#FDE047] inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <BrassScripIcon size={13} />
                          <span>+{val}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
