import { ArrowDown, Lock } from 'lucide-react';
import { getWeaponMaxSlotCap, type CraftOrbMeta } from '../../../game/craftOrbs';
import { CUBE_TYPE_META } from '../../../game/defenseCatalog';
import {
  ModuleItem,
  PowerCubeItem,
  RARITY_META,
  WeaponItem,
} from '../../../game/types';
import { PowerCubeIcon } from '../../defense/CubeGlyph';
import { ItemLevelBadge } from '../../ItemLevelBadge';
import { ItemRarityBadge } from '../../ItemRarityBadge';
import { ModuleIcon } from '../ModuleIcon';
import { WeaponIcon } from '../WeaponIcon';
import {
  formatGridCellLabel,
  type ForgeTarget,
  type TargetCategory,
  type TargetCheck,
} from './forgeTypes';

interface TargetPickerProps {
  selectedMeta: CraftOrbMeta;
  /** Override for the hint under the heading (e.g. Graft/Infusion step guidance). */
  hint?: string;
  category: TargetCategory;
  allowedCategories: TargetCategory[];
  onCategoryChange: (cat: TargetCategory) => void;
  /** Which weapon-side list to show in the Weapons category. */
  weaponListMode: 'weapons' | 'locked' | 'open';
  weapons: WeaponItem[];
  equippedWeapon: WeaponItem;
  equippedOpenModules: Array<{ slotIndex: number; mod: ModuleItem }>;
  equippedLockedSlots: Array<{ slotIndex: number; mod: ModuleItem }>;
  cargo: ModuleItem[];
  equippedGridCubes: Array<{ cellIndex: number; cube: PowerCubeItem; active: boolean }>;
  cubeCargo: PowerCubeItem[];
  gridCols: number;
  checkWeapon: (weapon: WeaponItem) => TargetCheck;
  checkOpenSlot: (slotIndex: number, mod: ModuleItem) => TargetCheck;
  checkModule: (mod: ModuleItem) => TargetCheck;
  checkCube: (cube: PowerCubeItem) => TargetCheck;
  isSelectedTarget: (candidate: ForgeTarget) => boolean;
  selectTarget: (next: ForgeTarget) => void;
  banner: { name: string; reason?: string } | null;
  onViewAnvil: () => void;
}

/** Left column of the Forge: pick the gear to put on the anvil. */
export function TargetPicker({
  selectedMeta,
  hint,
  category,
  allowedCategories,
  onCategoryChange,
  weaponListMode,
  weapons,
  equippedWeapon,
  equippedOpenModules,
  equippedLockedSlots,
  cargo,
  equippedGridCubes,
  cubeCargo,
  gridCols,
  checkWeapon,
  checkOpenSlot,
  checkModule,
  checkCube,
  isSelectedTarget,
  selectTarget,
  banner,
  onViewAnvil,
}: TargetPickerProps) {
  return (
        <section
          data-tutorial-target="forge-target-picker"
          className="lg:col-span-6 rounded-xl bg-[#140F0B]/88 border border-[#7E5D33]/45 p-3.5 sm:p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#F4EFE6]">
                1. Select Target Gear
              </h3>
              <p className="text-xs text-[#9AA5B8] mt-0.5">{hint ?? selectedMeta.targetingHint}</p>
            </div>

            {allowedCategories.length > 1 && (
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0A0E17] border border-[#283142] w-full sm:w-auto">
                {allowedCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onCategoryChange(cat)}
                    className={`flex-1 sm:flex-none justify-center min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center ${
                      category === cat
                        ? 'bg-[#D4A048] text-[#0B111E]'
                        : 'text-[#CBD5E1] hover:text-[#F4EFE6]'
                    }`}
                  >
                    {cat === 'modules' ? 'Ordnance Modules' : cat === 'cubes' ? 'Defense Power Cubes' : 'Weapons'}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Mobile/Tablet Immediate Selection Feedback + Quick Jump to Step 2 Anvil */}
          {banner && (
              <div
                data-testid="forge-mobile-selected-banner"
                className="lg:hidden px-3 py-2 rounded-lg bg-[#231A0F] border border-[#F5C563]/75 flex items-center justify-between gap-2 text-xs shadow-md"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-mono-tabular uppercase tracking-wide text-[#F5C563] font-bold">
                    On Anvil · {selectedMeta.name}
                  </div>
                  <div className="font-semibold text-[#FAF2E2] truncate">
                    {banner.name}
                    {banner.reason && (
                      <span className="text-rose-300 font-normal ml-1.5">
                        ({banner.reason})
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onViewAnvil}
                  className="wh-btn-brass shrink-0 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>View Anvil</span>
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
          )}

          {/* WEAPONS / SLOTS LIST */}
          {category === 'weapons' && (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1 hangar-scroll">
              {weaponListMode === 'weapons' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-[#9AA5B8]">
                    Owned Weapon Chassis ({weapons.length})
                  </div>
                  {weapons.map((wpn) => {
                    const check = checkWeapon(wpn);
                    const isEquipped = wpn.id === equippedWeapon.id;
                    const chosen = isSelectedTarget({ kind: 'weapon', weaponId: wpn.id });
                    const rarityMeta = RARITY_META[wpn.rarity];
                    return (
                      <button
                        key={wpn.id}
                        type="button"
                        onClick={() => selectTarget({ kind: 'weapon', weaponId: wpn.id })}
                        className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          chosen
                            ? 'bg-[#1D2436] border-[#D4A048] ring-1 ring-[#D4A048]/60'
                            : check.valid
                              ? 'bg-[#141A26] border-[#293449] hover:border-[#D4A048]/55'
                              : 'bg-[#10141F] border-[#1F2736] opacity-60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <WeaponIcon archetypeId={wpn.archetypeId} size={34} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-xs font-semibold truncate ${rarityMeta.textClass}`}>
                                {wpn.name}
                              </span>
                              <ItemLevelBadge level={wpn.itemLevel} size="xs" />
                              <ItemRarityBadge rarity={wpn.rarity} size="xs" />
                              {wpn.locked && (
                                <Lock className="w-3 h-3 text-[#D4A048] shrink-0" aria-label="Salvage locked" />
                              )}
                            </div>
                            <div className="text-[11px] text-[#9AA5B8] font-mono-tabular mt-0.5">
                              {isEquipped ? 'Equipped · ' : 'Armory · '}
                              {wpn.totalSlots} / {getWeaponMaxSlotCap(wpn)} Slots
                              {wpn.socketPunched ? ' · Punched 1/1' : ''}
                              {wpn.specialtyName ? ` · ${wpn.specialtyName}` : ''}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${
                            check.valid ? selectedMeta.textClass : 'text-[#9AA5B8]'
                          }`}
                        >
                          {check.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {weaponListMode === 'locked' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-[#9AA5B8]">
                    Riveted Slots on Equipped Weapon · {equippedWeapon.name}
                  </div>
                  {equippedLockedSlots.length === 0 ? (
                    <div className="px-3.5 py-6 rounded-lg bg-[#111622] border border-[#222B3D] text-center text-xs text-[#9AA5B8]">
                      Your equipped <strong className="text-[#F4EFE6]">{equippedWeapon.name}</strong> has no riveted (locked) innate slots. Switch weapons in the Weapons tab to unrivet another chassis.
                    </div>
                  ) : (
                    equippedLockedSlots.map(({ slotIndex, mod }) => {
                      const chosen = isSelectedTarget({ kind: 'locked_slot', slotIndex });
                      const rarityMeta = RARITY_META[mod.rarity];
                      return (
                        <button
                          key={`locked-${slotIndex}`}
                          type="button"
                          onClick={() => selectTarget({ kind: 'locked_slot', slotIndex })}
                          className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                            chosen
                              ? 'bg-[#221A18] border-orange-400 ring-1 ring-orange-400/60'
                              : 'bg-[#141A26] border-[#293449] hover:border-orange-400/60'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ModuleIcon module={mod} size={32} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`text-xs font-semibold truncate ${rarityMeta.textClass}`}>
                                  {mod.name}
                                </span>
                                <ItemLevelBadge level={mod.itemLevel} size="xs" />
                                <ItemRarityBadge rarity={mod.rarity} size="xs" />
                              </div>
                              <div className="text-[11px] text-[#9AA5B8] mt-0.5 truncate">
                                Slot #{slotIndex + 1} · Riveted · {mod.summary}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] font-mono-tabular font-semibold text-orange-300 whitespace-nowrap shrink-0">
                            Unrivet
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {weaponListMode === 'open' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-[#9AA5B8]">
                    Filled Open Slots on Equipped Weapon · {equippedWeapon.name}
                  </div>
                  {equippedOpenModules.length === 0 ? (
                    <div className="px-3.5 py-6 rounded-lg bg-[#111622] border border-[#222B3D] text-center text-xs text-[#9AA5B8]">
                      Slot a module into an open slot on <strong className="text-[#F4EFE6]">{equippedWeapon.name}</strong> in the Weapons tab to Rivet-Seal it.
                    </div>
                  ) : (
                    equippedOpenModules.map(({ slotIndex, mod }) => {
                      const check = checkOpenSlot(slotIndex, mod);
                      const chosen = isSelectedTarget({
                        kind: 'open_slot',
                        slotIndex,
                        moduleId: mod.id,
                      });
                      const rarityMeta = RARITY_META[mod.rarity];
                      return (
                        <button
                          key={`open-${slotIndex}-${mod.id}`}
                          type="button"
                          onClick={() =>
                            selectTarget({
                              kind: 'open_slot',
                              slotIndex,
                              moduleId: mod.id,
                            })
                          }
                          className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                            chosen
                              ? 'bg-[#25151E] border-rose-400 ring-1 ring-rose-400/60'
                              : check.valid
                                ? 'bg-[#141A26] border-[#293449] hover:border-rose-400/60'
                                : 'bg-[#10141F] border-[#1F2736] opacity-60'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ModuleIcon module={mod} size={32} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`text-xs font-semibold truncate ${rarityMeta.textClass}`}>
                                  {mod.name}
                                </span>
                                <ItemLevelBadge level={mod.itemLevel} size="xs" />
                                <ItemRarityBadge rarity={mod.rarity} size="xs" />
                              </div>
                              <div className="text-[11px] text-[#9AA5B8] mt-0.5 truncate">
                                Slot #{slotIndex + 1} · Open
                              </div>
                            </div>
                          </div>
                          <span
                            className={`text-[11px] font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${
                              check.valid ? 'text-rose-300' : 'text-[#9AA5B8]'
                            }`}
                          >
                            {check.label}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {/* ORDNANCE MODULES LIST (EQUIPPED + CARGO) */}
          {category === 'modules' && (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1 hangar-scroll">
              {equippedOpenModules.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[#9AA5B8]">
                    Equipped on {equippedWeapon.name} ({equippedOpenModules.length})
                  </div>
                  {equippedOpenModules.map(({ slotIndex, mod }) => {
                    const check = checkModule(mod);
                    const chosen = isSelectedTarget({
                      kind: 'open_slot',
                      slotIndex,
                      moduleId: mod.id,
                    });
                    const rarityMeta = RARITY_META[mod.rarity];
                    return (
                      <button
                        key={`eq-mod-${slotIndex}-${mod.id}`}
                        type="button"
                        onClick={() =>
                          selectTarget({
                            kind: 'open_slot',
                            slotIndex,
                            moduleId: mod.id,
                          })
                        }
                        className={`w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          chosen
                            ? 'bg-[#1D2436] border-[#D4A048] ring-1 ring-[#D4A048]/60'
                            : check.valid
                              ? 'bg-[#141A26] border-[#293449] hover:border-[#D4A048]/55'
                              : 'bg-[#10141F] border-[#1F2736] opacity-55'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ModuleIcon module={mod} size={30} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-xs font-semibold truncate ${rarityMeta.textClass}`}>
                                {mod.name}
                              </span>
                              <ItemLevelBadge level={mod.itemLevel} size="xs" />
                              <ItemRarityBadge rarity={mod.rarity} size="xs" />
                              {mod.locked && (
                                <Lock className="w-3 h-3 text-[#D4A048] shrink-0" aria-label="Salvage locked" />
                              )}
                            </div>
                            <div className="text-[11px] text-[#9AA5B8] truncate mt-0.5">
                              Slot #{slotIndex + 1}
                              {mod.affixLabel ? ` · ${mod.affixLabel}` : ''}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${
                            check.valid ? selectedMeta.textClass : 'text-[#9AA5B8]'
                          }`}
                        >
                          {check.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-[#9AA5B8]">
                  Ordnance Cargo ({cargo.length})
                </div>
                {cargo.length === 0 ? (
                  <div className="px-3 py-4 rounded-lg bg-[#111622] border border-[#222B3D] text-center text-xs text-[#9AA5B8]">
                    No spare Ordnance Modules in Cargo.
                  </div>
                ) : (
                  cargo.map((mod) => {
                    const check = checkModule(mod);
                    const chosen = isSelectedTarget({ kind: 'cargo_module', moduleId: mod.id });
                    const rarityMeta = RARITY_META[mod.rarity];
                    return (
                      <button
                        key={`cargo-mod-${mod.id}`}
                        type="button"
                        onClick={() => selectTarget({ kind: 'cargo_module', moduleId: mod.id })}
                        className={`w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          chosen
                            ? 'bg-[#1D2436] border-[#D4A048] ring-1 ring-[#D4A048]/60'
                            : check.valid
                              ? 'bg-[#141A26] border-[#293449] hover:border-[#D4A048]/55'
                              : 'bg-[#10141F] border-[#1F2736] opacity-55'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ModuleIcon module={mod} size={30} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-xs font-semibold truncate ${rarityMeta.textClass}`}>
                                {mod.name}
                              </span>
                              <ItemLevelBadge level={mod.itemLevel} size="xs" />
                              <ItemRarityBadge rarity={mod.rarity} size="xs" />
                              {mod.locked && (
                                <Lock className="w-3 h-3 text-[#D4A048] shrink-0" aria-label="Salvage locked" />
                              )}
                            </div>
                            <div className="text-[11px] text-[#9AA5B8] truncate mt-0.5">
                              Cargo
                              {mod.affixLabel ? ` · ${mod.affixLabel}` : ''}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${
                            check.valid ? selectedMeta.textClass : 'text-[#9AA5B8]'
                          }`}
                        >
                          {check.label}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* DEFENSE POWER CUBES LIST (GRID + CARGO) */}
          {category === 'cubes' && (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1 hangar-scroll">
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-[#9AA5B8]">
                  Equipped on Defense Grid ({equippedGridCubes.length})
                </div>
                {equippedGridCubes.length === 0 ? (
                  <div className="px-3 py-4 rounded-lg bg-[#111622] border border-[#222B3D] text-center text-xs text-[#9AA5B8]">
                    No Power Cubes slotted on your Defense Grid yet.
                  </div>
                ) : (
                  equippedGridCubes.map(({ cellIndex, cube, active }) => {
                    const check = checkCube(cube);
                    const chosen = isSelectedTarget({
                      kind: 'grid_cube',
                      cellIndex,
                      cubeId: cube.id,
                    });
                    const rarityMeta = RARITY_META[cube.rarity];
                    const pillarMeta = CUBE_TYPE_META[cube.cubeType];
                    return (
                      <button
                        key={`grid-cube-${cellIndex}-${cube.id}`}
                        type="button"
                        onClick={() =>
                          selectTarget({ kind: 'grid_cube', cellIndex, cubeId: cube.id })
                        }
                        className={`w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          chosen
                            ? 'bg-[#1D2436] border-[#D4A048] ring-1 ring-[#D4A048]/60'
                            : check.valid
                              ? 'bg-[#141A26] border-[#293449] hover:border-[#D4A048]/55'
                              : 'bg-[#10141F] border-[#1F2736] opacity-55'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PowerCubeIcon
                            type={cube.cubeType}
                            size={32}
                            activeSynergy={active}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-xs font-semibold truncate ${rarityMeta.textClass}`}>
                                {cube.name}
                              </span>
                              <ItemLevelBadge level={cube.itemLevel} size="xs" />
                              <ItemRarityBadge rarity={cube.rarity} size="xs" />
                              {cube.locked && (
                                <Lock className="w-3 h-3 text-[#D4A048] shrink-0" aria-label="Salvage locked" />
                              )}
                            </div>
                            <div className="text-[11px] text-[#9AA5B8] truncate mt-0.5">
                              <span className={pillarMeta.textClass}>
                                {formatGridCellLabel(cellIndex, gridCols)}
                              </span>
                              {' · '}
                              {cube.summary}
                              {' · '}
                              {cube.synergy
                                ? `${cube.synergy.name}${active ? ' (Active)' : ' (Inactive)'}`
                                : 'Plain +25%'}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${
                            check.valid ? selectedMeta.textClass : 'text-[#9AA5B8]'
                          }`}
                        >
                          {check.label}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-[#9AA5B8]">
                  Defense Cube Cargo ({cubeCargo.length})
                </div>
                {cubeCargo.length === 0 ? (
                  <div className="px-3 py-4 rounded-lg bg-[#111622] border border-[#222B3D] text-center text-xs text-[#9AA5B8]">
                    No spare Power Cubes in Cargo.
                  </div>
                ) : (
                  cubeCargo.map((cube) => {
                    const check = checkCube(cube);
                    const chosen = isSelectedTarget({ kind: 'cargo_cube', cubeId: cube.id });
                    const rarityMeta = RARITY_META[cube.rarity];
                    return (
                      <button
                        key={`cargo-cube-${cube.id}`}
                        type="button"
                        onClick={() => selectTarget({ kind: 'cargo_cube', cubeId: cube.id })}
                        className={`w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          chosen
                            ? 'bg-[#1D2436] border-[#D4A048] ring-1 ring-[#D4A048]/60'
                            : check.valid
                              ? 'bg-[#141A26] border-[#293449] hover:border-[#D4A048]/55'
                              : 'bg-[#10141F] border-[#1F2736] opacity-55'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PowerCubeIcon type={cube.cubeType} size={32} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-xs font-semibold truncate ${rarityMeta.textClass}`}>
                                {cube.name}
                              </span>
                              <ItemLevelBadge level={cube.itemLevel} size="xs" />
                              <ItemRarityBadge rarity={cube.rarity} size="xs" />
                              {cube.locked && (
                                <Lock className="w-3 h-3 text-[#D4A048] shrink-0" aria-label="Salvage locked" />
                              )}
                            </div>
                            <div className="text-[11px] text-[#9AA5B8] truncate mt-0.5">
                              Cargo · {cube.summary} ·{' '}
                              {cube.synergy ? cube.synergy.name : 'Plain +25%'}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${
                            check.valid ? selectedMeta.textClass : 'text-[#9AA5B8]'
                          }`}
                        >
                          {check.label}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </section>

  );
}
