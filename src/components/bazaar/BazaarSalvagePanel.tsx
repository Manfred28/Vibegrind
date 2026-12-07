import { Lock, Unlock } from 'lucide-react';
import { useState } from 'react';
import {
  getCubeSalvageValue,
  getModuleSalvageValue,
  getWeaponSalvageValue,
} from '../../game/bazaar';
import { CUBE_TYPE_META } from '../../game/defenseCatalog';
import {
  ModuleItem,
  PowerCubeItem,
  RARITY_META,
  Rarity,
  WeaponItem,
} from '../../game/types';
import { BrassScripIcon } from '../BrassScripIcon';
import { PowerCubeIcon } from '../defense/CubeGlyph';
import { formatModuleStatLines } from '../hangar/moduleFormatting';
import { ModuleIcon } from '../hangar/ModuleIcon';
import { WeaponIcon } from '../hangar/WeaponIcon';
import { ItemLevelBadge } from '../ItemLevelBadge';

export type SalvageScope = 'all' | 'weapon' | 'module' | 'cube';

export interface BazaarSalvagePanelProps {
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
    rarities: ReadonlyArray<Rarity>
  ) => { count: number; scrip: number };
  onSalvageSpeech: () => void;
}

export function BazaarSalvagePanel({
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

  const totalSalvageable =
    salvageableWeapons.length + cargo.length + cubeCargo.length;

  const computeBulkPreview = (
    scope: SalvageScope,
    rarities: ReadonlyArray<Rarity>
  ): { count: number; scrip: number } => {
    const rSet = new Set<Rarity>(rarities);
    let count = 0;
    let scrip = 0;
    if (scope === 'all' || scope === 'weapon') {
      for (const w of salvageableWeapons) {
        if (!w.locked && rSet.has(w.rarity)) {
          count += 1;
          scrip += getWeaponSalvageValue(w);
        }
      }
    }
    if (scope === 'all' || scope === 'module') {
      for (const m of cargo) {
        if (!m.locked && rSet.has(m.rarity)) {
          count += 1;
          scrip += getModuleSalvageValue(m);
        }
      }
    }
    if (scope === 'all' || scope === 'cube') {
      for (const c of cubeCargo) {
        if (!c.locked && rSet.has(c.rarity)) {
          count += 1;
          scrip += getCubeSalvageValue(c);
        }
      }
    }
    return { count, scrip };
  };

  const stdBulk = computeBulkPreview(salvageScope, ['standard']);
  const brassBulk = computeBulkPreview(salvageScope, ['brass']);
  const stdBrassBulk = computeBulkPreview(salvageScope, ['standard', 'brass']);

  const visibleWeapons =
    salvageScope === 'all' || salvageScope === 'weapon' ? salvageableWeapons : [];
  const visibleModules =
    salvageScope === 'all' || salvageScope === 'module' ? cargo : [];
  const visibleCubes =
    salvageScope === 'all' || salvageScope === 'cube' ? cubeCargo : [];
  const visibleCount =
    visibleWeapons.length + visibleModules.length + visibleCubes.length;

  const handleBulkScrap = (rarities: ReadonlyArray<Rarity>) => {
    const res = onBulkScrap(salvageScope, rarities);
    if (res.count > 0) onSalvageSpeech();
  };

  return (
    <div className="space-y-4">
      {/* Type-Scoped & Rarity-Based 1-Click Quick Salvage Controls */}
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
          <span className="text-[11px] text-[#9AA5B8]">
            Equipped, locked, Ace-Grade &amp; Sky Warden items stay safe from bulk salvage.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={stdBulk.count === 0}
            onClick={() => handleBulkScrap(['standard'])}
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
            onClick={() => handleBulkScrap(['brass'])}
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
            onClick={() => handleBulkScrap(['standard', 'brass'])}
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
              <h3 className="text-xs font-mono-tabular uppercase tracking-wide text-[#F5B041] mb-2">
                Spare Weapons ({visibleWeapons.length})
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
                          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-mono-tabular text-[#9AA5B8]">
                            <ItemLevelBadge level={wpn.itemLevel} size="xs" />
                            <span>{wpn.totalSlots}s · {meta.label}</span>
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
              <h3 className="text-xs font-mono-tabular uppercase tracking-wide text-sky-300 mb-2">
                Ordnance Cargo ({visibleModules.length})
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
                          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-mono-tabular text-[#9AA5B8]">
                            <ItemLevelBadge level={mod.itemLevel} size="xs" />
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
              <h3 className="text-xs font-mono-tabular uppercase tracking-wide text-emerald-300 mb-2">
                Power Cube Cargo ({visibleCubes.length})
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
                          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-mono-tabular text-[#9AA5B8]">
                            <ItemLevelBadge level={cube.itemLevel} size="xs" />
                            <span className={cubeMeta.textClass}>
                              +{cube.primaryValue} {cubeMeta.label}
                            </span>
                            <span>· {rarityMeta.label}</span>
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
