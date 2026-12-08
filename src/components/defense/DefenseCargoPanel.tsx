import { Lock, Star, Unlock } from 'lucide-react';
import { getCubeSalvageValue } from '../../game/bazaar';
import { CUBE_TYPE_META } from '../../game/defenseCatalog';
import { PowerCubeItem, RARITY_META } from '../../game/types';
import { BrassScripIcon } from '../BrassScripIcon';
import { ItemLevelBadge } from '../ItemLevelBadge';
import { ItemTypeIcon } from '../ItemTypeIcon';
import {
  DefenseCargoTab,
  DefenseHoveredLine,
  DragCubePayload,
  PowerCubeIcon,
} from './CubeGlyph';

interface DefenseCargoPanelProps {
  readOnly: boolean;
  cargoTab: DefenseCargoTab;
  onChangeCargoTab: (tab: DefenseCargoTab) => void;
  cubeCargo: PowerCubeItem[];
  selectedCubeId: string | null;
  tutorialHighlightCubeId?: string | null;
  tutorialHighlightLabel?: string;
  onCargoCubeClick: (cube: PowerCubeItem) => void;
  onToggleCubeLock?: (cubeId: string) => void;
  onScrapCube?: (cubeId: string) => void;
  onSetDragCube: (payload: DragCubePayload) => void;
  onHoverLine: (line: DefenseHoveredLine | null) => void;
}

export function DefenseCargoPanel({
  readOnly,
  cargoTab,
  onChangeCargoTab,
  cubeCargo,
  selectedCubeId,
  tutorialHighlightCubeId = null,
  tutorialHighlightLabel = 'Click to select',
  onCargoCubeClick,
  onToggleCubeLock,
  onScrapCube,
  onSetDragCube,
  onHoverLine,
}: DefenseCargoPanelProps) {
  const activeTab: DefenseCargoTab = cargoTab === 'relics' ? 'all' : cargoTab;
  const filteredCubes =
    activeTab === 'all'
      ? cubeCargo
      : cubeCargo.filter((c) => c.cubeType === activeTab);

  return (
    <section className="pt-5 border-t border-[#222A3A]">
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
        <div className="flex items-center gap-2">
          <ItemTypeIcon type="defense" className="w-4 h-4" />
          <h3 className="text-sm font-semibold text-[#F4EFE6]">Power Cube Cargo</h3>
          <span className="text-xs font-mono-tabular text-[#64748B]">
            {cubeCargo.length} cubes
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
            ] as Array<[DefenseCargoTab, string]>
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              onClick={() => onChangeCargoTab(tab)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                activeTab === tab
                  ? 'bg-[#D4A048] text-[#0B111E]'
                  : 'text-[#9AA5B8] hover:text-[#F4EFE6]'
              }`}
            >
              {tab !== 'all' && tab !== 'relics' && (
                <PowerCubeIcon type={tab} size={16} />
              )}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {filteredCubes.length === 0 ? (
        <div className="py-6 text-center text-xs text-[#64748B] rounded-lg border border-dashed border-[#262F40]">
          No banked power cubes yet. Clear stages to earn defense drops.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {filteredCubes.map((cube) => {
            const cubeMeta = CUBE_TYPE_META[cube.cubeType];
            const rarityMeta = RARITY_META[cube.rarity];
            const isSelected = selectedCubeId === cube.id;
            const isTutorialTarget = !readOnly && tutorialHighlightCubeId === cube.id;
            return (
              <div
                key={cube.id}
                data-tutorial-target={isTutorialTarget ? 'defense-tutorial-active' : undefined}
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
                className={`relative px-3 py-2.5 rounded-lg border transition-all ${
                  isTutorialTarget
                    ? 'bg-emerald-950/35 border-emerald-400 ring-2 ring-emerald-400/85 shadow-[0_0_16px_rgba(52,211,153,0.4)]'
                    : isSelected
                      ? 'bg-[#1F283A] border-[#F5B041] ring-1 ring-[#F5B041]'
                      : `bg-[#151B27] ${rarityMeta.borderClass} hover:border-[#F5B041]/80`
                } ${readOnly ? 'opacity-90 cursor-pointer' : 'cursor-pointer'}`}
              >
                {isTutorialTarget && (
                  <span className="pointer-events-none absolute -top-2.5 right-2.5 z-10 px-2 py-0.5 rounded bg-emerald-400 text-[#071318] text-[9px] font-mono-tabular font-bold uppercase tracking-wide whitespace-nowrap shadow-md">
                    {tutorialHighlightLabel}
                  </span>
                )}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 flex items-start gap-2.5">
                    <div className="shrink-0 mt-0.5">
                      <PowerCubeIcon type={cube.cubeType} size={32} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-[13px] sm:text-xs font-semibold leading-snug break-words ${
                          cube.rarity === 'standard'
                            ? 'text-[#F4EFE6]'
                            : rarityMeta.textClass
                        }`}
                      >
                        {cube.name}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10.5px] leading-none">
                        <ItemLevelBadge level={cube.itemLevel} size="xs" />
                        <span className={`font-medium ${rarityMeta.textClass}`}>
                          {rarityMeta.label}
                        </span>
                        {!cube.synergy && (
                          <>
                            <span aria-hidden="true" className="text-[#475569]">·</span>
                            <span className="font-mono-tabular text-[#9AA5B8]">
                              Plain +25%
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`text-xs font-mono-tabular font-bold ${cubeMeta.textClass}`}>
                      +{cube.primaryValue}
                    </span>
                    {!readOnly && onToggleCubeLock && (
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
                            ? 'Locked — protected from salvage (click to unlock)'
                            : 'Lock to protect from salvage'
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleCubeLock(cube.id);
                        }}
                        className={`min-h-[28px] w-[28px] rounded border inline-flex items-center justify-center transition-colors cursor-pointer ${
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
                    {!readOnly && onScrapCube && !cube.locked && (
                      <button
                        type="button"
                        aria-label={`Salvage ${cube.name} for ${getCubeSalvageValue(cube)} Brass Scrip`}
                        title={`Salvage for +${getCubeSalvageValue(cube)} Brass Scrip`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onHoverLine(null);
                          onScrapCube(cube.id);
                        }}
                        className="min-h-[28px] px-2 py-1 rounded bg-[#1E1911] hover:bg-[#312512] border border-[#D4A048]/40 hover:border-[#FDE047] text-[10.5px] font-mono-tabular font-semibold text-[#FDE047] inline-flex items-center gap-0.5 transition-colors cursor-pointer"
                      >
                        <BrassScripIcon size={10} />
                        <span>+{getCubeSalvageValue(cube)}</span>
                      </button>
                    )}
                  </div>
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
    </section>
  );
}
