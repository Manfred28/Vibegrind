import { Star, Trash2 } from 'lucide-react';
import { CUBE_TYPE_META } from '../../game/defenseCatalog';
import {
  CompiledDefenseProfile,
  DefensiveRelicItem,
  PowerCubeItem,
  RARITY_META,
} from '../../game/types';
import { ItemLevelBadge } from '../ItemLevelBadge';
import {
  CubeGlyph,
  DefenseCargoTab,
  DefenseHoveredLine,
  DragCubePayload,
} from './CubeGlyph';

interface DefenseCargoPanelProps {
  readOnly: boolean;
  cargoTab: DefenseCargoTab;
  onChangeCargoTab: (tab: DefenseCargoTab) => void;
  cubeCargo: PowerCubeItem[];
  relicCargo: DefensiveRelicItem[];
  profile: CompiledDefenseProfile;
  selectedCubeId: string | null;
  selectedRelicId: string | null;
  onCargoCubeClick: (cube: PowerCubeItem) => void;
  onScrapCube?: (cubeId: string) => void;
  onCargoRelicClick: (relic: DefensiveRelicItem) => void;
  onSetDragCube: (payload: DragCubePayload) => void;
  onHoverLine: (line: DefenseHoveredLine | null) => void;
}

export function DefenseCargoPanel({
  readOnly,
  cargoTab,
  onChangeCargoTab,
  cubeCargo,
  relicCargo,
  profile,
  selectedCubeId,
  selectedRelicId,
  onCargoCubeClick,
  onScrapCube,
  onCargoRelicClick,
  onSetDragCube,
  onHoverLine,
}: DefenseCargoPanelProps) {
  const filteredCubes =
    cargoTab === 'relics'
      ? []
      : cargoTab === 'all'
        ? cubeCargo
        : cubeCargo.filter((c) => c.cubeType === cargoTab);

  const showRelicsInCargo = cargoTab === 'all' || cargoTab === 'relics';

  return (
    <section className="pt-5 border-t border-[#222A3A]">
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
        <div className="flex items-baseline gap-2">
          <h3 className="text-sm font-semibold text-[#F4EFE6]">Cargo</h3>
          <span className="text-xs font-mono-tabular text-[#64748B]">
            {cubeCargo.length} cubes · {relicCargo.length} relics
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0E131D] border border-[#252D3D]">
          {(
            [
              ['all', 'All'],
              ['armor', 'Armor'],
              ['evasion', 'Evasion'],
              ['shield', 'Shield'],
              ['hull', 'Hull'],
              ['relics', `Relics (${relicCargo.length})`],
            ] as Array<[DefenseCargoTab, string]>
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              onClick={() => onChangeCargoTab(tab)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                cargoTab === tab
                  ? 'bg-[#D4A048] text-[#0B111E]'
                  : 'text-[#9AA5B8] hover:text-[#F4EFE6]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filteredCubes.length === 0 && (!showRelicsInCargo || relicCargo.length === 0) ? (
        <div className="py-6 text-center text-xs text-[#64748B] rounded-lg border border-dashed border-[#262F40]">
          No banked cubes or relics yet. Clear stages to earn defense drops.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredCubes.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {filteredCubes.map((cube) => {
                const cubeMeta = CUBE_TYPE_META[cube.cubeType];
                const rarityMeta = RARITY_META[cube.rarity];
                const isSelected = selectedCubeId === cube.id;
                return (
                  <div
                    key={cube.id}
                    draggable={!readOnly}
                    onDragStart={() =>
                      onSetDragCube({ source: 'cargo', cubeId: cube.id })
                    }
                    onClick={() => onCargoCubeClick(cube)}
                    onMouseEnter={() =>
                      onHoverLine(
                        cube.synergy
                          ? {
                              title: `${cube.name} (${rarityMeta.label})`,
                              detail: `${cube.synergy.conditionText} → ${cube.synergy.bonusText}${cube.affixLabel ? ` · ${cube.affixLabel}` : ''}`,
                              accent: 'gold',
                            }
                          : {
                              title: `${cube.name} (${rarityMeta.label})`,
                              detail: cube.affixLabel
                                ? `Plain +25% · ${cube.summary} · ${cube.affixLabel}`
                                : `Plain +25% · ${cube.summary}`,
                              accent: 'emerald',
                            }
                      )
                    }
                    onMouseLeave={() => onHoverLine(null)}
                    className={`px-3 py-2.5 rounded-lg border transition-colors ${
                      isSelected
                        ? 'bg-[#1F283A] border-[#F5B041] ring-1 ring-[#F5B041]'
                        : `bg-[#151B27] ${rarityMeta.borderClass} hover:border-[#F5B041]/80`
                    } ${readOnly ? 'opacity-90 cursor-pointer' : 'cursor-pointer'}`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold text-[#F4EFE6] min-w-0 flex items-center gap-1.5">
                        <CubeGlyph
                          type={cube.cubeType}
                          className={`w-3.5 h-3.5 shrink-0 ${cubeMeta.textClass}`}
                        />
                        <span
                          className={`truncate ${
                            cube.rarity === 'standard'
                              ? 'text-[#F4EFE6]'
                              : rarityMeta.textClass
                          }`}
                        >
                          {cube.name}
                        </span>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <ItemLevelBadge level={cube.itemLevel} size="xs" />
                        <span className="text-xs font-mono-tabular font-bold text-[#F5B041]">
                          +{cube.primaryValue}
                        </span>
                        {!readOnly && onScrapCube && (
                          <button
                            type="button"
                            aria-label={`Scrap ${cube.name}`}
                            title="Scrap power cube"
                            onClick={(e) => {
                              e.stopPropagation();
                              onHoverLine(null);
                              onScrapCube(cube.id);
                            }}
                            className="p-1 -mr-1 rounded text-[#64748B] hover:text-rose-400 hover:bg-rose-950/40 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-1 flex items-center justify-between gap-2 text-[10px]">
                      <span className={`font-medium ${rarityMeta.textClass}`}>
                        {rarityMeta.label}
                      </span>
                      {!cube.synergy && (
                        <span className="font-mono-tabular text-[#9AA5B8]">
                          Plain +25%
                        </span>
                      )}
                    </div>

                    {cube.synergy && (
                      <div className="mt-1.5 pt-1.5 border-t border-[#222B3C] flex items-start gap-1.5 text-[11px] leading-snug">
                        <Star className="w-3 h-3 mt-0.5 fill-[#F5B041] text-[#F5B041] shrink-0" />
                        <div className="min-w-0 break-words">
                          <span className="text-[#F5B041] font-medium">
                            {cube.synergy.conditionText}
                          </span>
                          <span aria-hidden="true" className="text-[#64748B] mx-1">
                            →
                          </span>
                          <span className="font-mono-tabular text-emerald-300 font-medium">
                            {cube.synergy.bonusText}
                          </span>
                        </div>
                      </div>
                    )}

                    {cube.affixLabel && (
                      <div className="mt-1 text-[10px] font-mono-tabular text-emerald-300 leading-snug break-words">
                        {cube.affixLabel}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {showRelicsInCargo && relicCargo.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {relicCargo.map((relic) => {
                const isSelected = selectedRelicId === relic.id;
                const alreadyEquipped = profile.equippedRelics.some(
                  (eq) => eq.relicId === relic.relicId
                );
                return (
                  <div
                    key={relic.id}
                    onClick={() => onCargoRelicClick(relic)}
                    onMouseEnter={() =>
                      onHoverLine({
                        title: `${relic.name} (${relic.routeTag})`,
                        detail: relic.summary,
                        accent: 'emerald',
                      })
                    }
                    onMouseLeave={() => onHoverLine(null)}
                    className={`px-3 py-2.5 rounded-lg border transition-colors ${
                      isSelected
                        ? 'bg-[#1D2B27] border-emerald-400 ring-1 ring-emerald-400'
                        : 'bg-emerald-950/20 border-emerald-500/40 hover:border-emerald-400'
                    } ${readOnly ? 'opacity-90 cursor-pointer' : 'cursor-pointer'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#F4EFE6] truncate">
                        {relic.name}
                      </span>
                      <span className="text-[10px] font-mono-tabular text-amber-300 shrink-0">
                        {alreadyEquipped ? 'Active' : relic.routeTag}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#CBD5E1] mt-1 leading-snug">
                      {relic.summary}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
