import { Lock, Package, Star, Unlock } from 'lucide-react';
import { useState } from 'react';
import { getCubeSalvageValue } from '../../game/bazaar';
import { CUBE_TYPE_META } from '../../game/defenseCatalog';
import { PowerCubeItem, PowerCubeType, RARITY_META } from '../../game/types';
import { BrassScripIcon } from '../BrassScripIcon';
import { HANGAR_ASSETS, WORKSHOP_RARITY_TEXT } from '../hangar/hangarAssets';
import { ItemLevelBadge } from '../ItemLevelBadge';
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

const PILLAR_CRATE_ACCENTS: Record<
  PowerCubeType,
  { border: string; strip: string }
> = {
  armor: {
    border: 'border-amber-500/75 hover:border-amber-300',
    strip: 'bg-amber-400',
  },
  evasion: {
    border: 'border-emerald-400/75 hover:border-emerald-200',
    strip: 'bg-emerald-400',
  },
  shield: {
    border: 'border-sky-400/75 hover:border-sky-200',
    strip: 'bg-sky-400',
  },
  hull: {
    border: 'border-rose-400/75 hover:border-rose-200',
    strip: 'bg-rose-400',
  },
};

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
  const [crateArtFailed, setCrateArtFailed] = useState(false);
  const activeTab: DefenseCargoTab = cargoTab === 'relics' ? 'all' : cargoTab;
  const filteredCubes =
    activeTab === 'all'
      ? cubeCargo
      : cubeCargo.filter((c) => c.cubeType === activeTab);

  return (
    <section className="space-y-2.5">
      {/* Open Header & Filter Pills (no outer container box) */}
      <div className="px-0.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <Package className="w-4 h-4 text-[#D4A048]" />
          <h3 className="font-display text-sm sm:text-[15px] font-bold text-[#FAF2E2] tracking-wide drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
            Power Cube Supply Crates
          </h3>
          <span className="text-xs font-mono-tabular text-[#C2AE8E]">
            {cubeCargo.length} crated
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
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
              className={`min-h-[38px] sm:min-h-[32px] px-3 py-1.5 sm:px-2.5 sm:py-1 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 border ${
                activeTab === tab
                  ? 'bg-gradient-to-b from-[#F0C872] to-[#C28D33] border-[#FAE1A4] text-[#160E05] shadow-sm'
                  : 'bg-[#16110C]/85 border-[#5B4326]/65 text-[#C8B99F] hover:border-[#D4A048] hover:text-[#FAF2E2]'
              }`}
            >
              {tab !== 'all' && tab !== 'relics' && (
                <PowerCubeIcon type={tab} size={15} />
              )}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Individual Painted Wooden Supply Crates */}
      {filteredCubes.length === 0 ? (
        <div className="py-7 text-center text-xs text-[#A8987F] rounded-xl border border-dashed border-[#5B4429]/65 bg-[#120E0A]/65">
          No crated Power Cubes yet. Clear stages to haul back defense drops.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {filteredCubes.map((cube) => {
            const cubeMeta = CUBE_TYPE_META[cube.cubeType];
            const pillarAccent = PILLAR_CRATE_ACCENTS[cube.cubeType];
            const rarityMeta = RARITY_META[cube.rarity];
            const isPrismConduit = cube.mythicAspectId === 'prism_conduit';
            const isSelected = selectedCubeId === cube.id;
            const isTutorialTarget =
              !readOnly && tutorialHighlightCubeId === cube.id;

            return (
              <div
                key={cube.id}
                data-tutorial-target={
                  isTutorialTarget ? 'defense-tutorial-active' : undefined
                }
                draggable={!readOnly}
                onDragStart={() =>
                  onSetDragCube({ source: 'cargo', cubeId: cube.id })
                }
                onClick={() => onCargoCubeClick(cube)}
                onMouseEnter={() =>
                  onHoverLine(
                    isPrismConduit
                      ? {
                          title: `${cube.name} (${rarityMeta.label} · Limit 1)`,
                          detail:
                            '0 Base Stats · Wildcard All-4 Pillars · +30% Adjacent Active Synergies (respects caps)',
                          accent: 'emerald',
                        }
                      : cube.synergy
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
                className={`group relative rounded-lg border-2 overflow-hidden transition-all shadow-[0_6px_14px_rgba(0,0,0,0.55)] ${
                  isTutorialTarget
                    ? 'border-emerald-400 ring-2 ring-emerald-400/85 shadow-[0_0_16px_rgba(52,211,153,0.45)]'
                    : isSelected
                      ? 'border-[#FDE047] ring-1 ring-[#F5B041] -translate-y-0.5'
                      : isPrismConduit
                        ? 'border-emerald-400/85 hover:border-emerald-200 hover:-translate-y-0.5'
                        : `${pillarAccent.border} hover:-translate-y-0.5`
                } ${readOnly ? 'opacity-90 cursor-pointer' : 'cursor-pointer'}`}
              >
                {/* Painted Wooden Supply Crate Front Elevation */}
                <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#23170D]">
                  {!crateArtFailed && (
                    <img
                      src={HANGAR_ASSETS.crateOrdnance}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      onError={() => setCrateArtFailed(true)}
                      className="w-full h-full object-cover object-center scale-[1.06] opacity-78 group-hover:opacity-90 transition-opacity"
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-b from-[#170F08]/72 via-[#120C07]/76 to-[#0E0905]/86"
                  />
                </div>

                {/* Pillar-Colored Side Stencil Strip */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute left-0 top-2 bottom-2 w-[3.5px] rounded-r ${pillarAccent.strip} opacity-90`}
                />

                {isTutorialTarget && (
                  <span className="pointer-events-none absolute top-1 right-2 z-20 px-2 py-0.5 rounded bg-emerald-400 text-[#071318] text-[9px] font-mono-tabular font-bold uppercase tracking-wide whitespace-nowrap shadow-md">
                    {tutorialHighlightLabel}
                  </span>
                )}

                <div className="relative z-10 px-3 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 flex items-start gap-2">
                      <div className="shrink-0 mt-0.5">
                        <PowerCubeIcon type={cube.cubeType} size={30} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[12.5px] sm:text-xs font-semibold leading-snug text-[#FAF2E2] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] break-words">
                          {cube.name}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] leading-none">
                          <ItemLevelBadge level={cube.itemLevel} size="xs" />
                          <span
                            className={`font-medium ${WORKSHOP_RARITY_TEXT[cube.rarity]}`}
                          >
                            {rarityMeta.label}
                          </span>
                          {isPrismConduit ? (
                            <>
                              <span aria-hidden="true" className="text-[#78654C]">·</span>
                              <span className="font-mono-tabular font-semibold text-emerald-300">
                                Limit 1
                              </span>
                            </>
                          ) : !cube.synergy ? (
                            <>
                              <span aria-hidden="true" className="text-[#78654C]">·</span>
                              <span className="font-mono-tabular text-[#C4B49C]">
                                Plain +25%
                              </span>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {isPrismConduit ? (
                        <span className="text-[11px] font-mono-tabular font-bold text-emerald-300">
                          0 Base
                        </span>
                      ) : (
                        <span
                          className={`text-xs font-mono-tabular font-bold ${cubeMeta.textClass}`}
                        >
                          +{cube.primaryValue}
                        </span>
                      )}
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
                          className={`min-h-[38px] min-w-[38px] sm:min-h-[30px] sm:min-w-[30px] rounded-md border inline-flex items-center justify-center transition-colors cursor-pointer ${
                            cube.locked
                              ? 'bg-[#33230F]/95 border-[#F5B041]/85 text-[#FDE047]'
                              : 'bg-[#140F0B]/85 border-[#594429] text-[#A8967B] hover:border-[#D4A048] hover:text-[#F5C563]'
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
                          className="min-h-[38px] sm:min-h-[30px] px-2.5 sm:px-2 py-1 sm:py-0.5 rounded-md bg-[#1F160D]/90 hover:bg-[#332412] border border-[#9E7539]/70 hover:border-[#FDE047] text-[10.5px] font-mono-tabular font-semibold text-[#FDE047] inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <BrassScripIcon size={11} />
                          <span>+{getCubeSalvageValue(cube)}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isPrismConduit ? (
                    <div className="mt-1.5 pt-1.5 border-t border-emerald-400/25 text-[10.5px] leading-snug text-emerald-200/95">
                      <span className="font-semibold text-emerald-300">
                        Wildcard All-4 Pillars
                      </span>
                      <span aria-hidden="true" className="text-[#78654B] mx-1">
                        ·
                      </span>
                      <span className="font-mono-tabular text-[#D9F4E8]">
                        +30% Adjacent Active Synergies (0 base stats)
                      </span>
                    </div>
                  ) : cube.synergy ? (
                    <div className="mt-1.5 pt-1.5 border-t border-[#D4A048]/22 flex items-start gap-1.5 text-[10.5px] leading-snug">
                      <Star className="w-3 h-3 mt-0.5 fill-[#F5B041] text-[#F5B041] shrink-0" />
                      <div className="min-w-0 break-words">
                        <span className="text-[#F5C563] font-medium">
                          {cube.synergy.conditionText}
                        </span>
                        <span aria-hidden="true" className="text-[#78654B] mx-1">
                          →
                        </span>
                        <span className="font-mono-tabular text-emerald-300 font-medium">
                          {cube.synergy.bonusText}
                        </span>
                      </div>
                    </div>
                  ) : null}

                  {cube.affixLabel && (
                    <div className="mt-1 text-[10px] font-mono-tabular text-emerald-300 leading-snug break-words">
                      {cube.affixLabel}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
