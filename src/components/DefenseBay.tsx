import {
  Activity,
  FlaskConical,
  Heart,
  Shield,
  Star,
  Wind,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  CUBE_TYPE_META,
  RELIC_SLOT_COUNT,
} from '../game/defenseCatalog';
import {
  computeArmorMitigation,
  computeEvadeChance,
} from '../game/defenseCompiler';
import {
  CompiledDefenseProfile,
  DefenseGridState,
  DefensiveRelicItem,
  PowerCubeItem,
  PowerCubeType,
  RARITY_META,
} from '../game/types';
import { ItemLevelBadge } from './ItemLevelBadge';

interface DefenseBayProps {
  mode: 'preflight' | 'mid_run_open' | 'mid_run_locked';
  readOnly: boolean;
  grid: DefenseGridState;
  cubeCargo: PowerCubeItem[];
  equippedRelics: Array<DefensiveRelicItem | null>;
  relicCargo: DefensiveRelicItem[];
  profile: CompiledDefenseProfile;
  useTestKit: boolean;
  onToggleTestKit?: () => void;
  onAssignCubeCell: (cellIndex: number, cubeId: string) => void;
  onSwapCubeCells: (fromIndex: number, toIndex: number) => void;
  onUnequipCubeCell: (cellIndex: number) => void;
  onQuickEquipCube: (cubeId: string) => void;
  onAssignRelicSlot: (slotIndex: number, relicId: string) => void;
  onUnequipRelicSlot: (slotIndex: number) => void;
  onQuickEquipRelic: (relicId: string) => void;
}

type DefenseCargoTab = 'all' | PowerCubeType | 'relics';

function CubeGlyph({ type, className }: { type: PowerCubeType; className?: string }) {
  if (type === 'armor') return <Shield className={className} />;
  if (type === 'evasion') return <Wind className={className} />;
  if (type === 'shield') return <Activity className={className} />;
  return <Heart className={className} />;
}

export function DefenseBay({
  mode,
  readOnly,
  grid,
  cubeCargo,
  equippedRelics,
  relicCargo,
  profile,
  useTestKit,
  onToggleTestKit,
  onAssignCubeCell,
  onSwapCubeCells,
  onUnequipCubeCell,
  onQuickEquipCube,
  onAssignRelicSlot,
  onUnequipRelicSlot,
  onQuickEquipRelic,
}: DefenseBayProps) {
  const [cargoTab, setCargoTab] = useState<DefenseCargoTab>('all');
  const [selectedCell, setSelectedCell] = useState<number | null>(null);
  const [selectedCubeId, setSelectedCubeId] = useState<string | null>(null);
  const [selectedRelicSlot, setSelectedRelicSlot] = useState<number | null>(null);
  const [selectedRelicId, setSelectedRelicId] = useState<string | null>(null);
  const [hoveredCellIndex, setHoveredCellIndex] = useState<number | null>(null);
  const [hoveredStatTip, setHoveredStatTip] = useState<'armor' | 'evasion' | null>(null);
  const [hoveredLine, setHoveredLine] = useState<{
    title: string;
    detail: string;
    accent?: 'gold' | 'emerald' | 'muted';
  } | null>(null);
  const [dragCube, setDragCube] = useState<
    { source: 'cell'; index: number } | { source: 'cargo'; cubeId: string } | null
  >(null);

  const lightMitPct = Math.round(
    computeArmorMitigation(profile.armor, 14, profile.armorCap) * 100
  );
  const heavyMitPct = Math.round(
    computeArmorMitigation(profile.armor, 42, profile.armorCap) * 100
  );
  const waveEvadePct = Math.round(
    computeEvadeChance(profile.evasion, 240, profile.evasionCap) * 100
  );

  const linkedHighlightSet = new Set<number>();
  if (hoveredCellIndex !== null) {
    const hoveredStatus = profile.cellSynergies[hoveredCellIndex];
    if (hoveredStatus?.active) {
      for (const linkIdx of hoveredStatus.linkedCellIndices) {
        linkedHighlightSet.add(linkIdx);
      }
    }
  }

  const handleCellClick = (index: number) => {
    if (readOnly) return;
    setSelectedRelicSlot(null);
    setSelectedRelicId(null);

    if (selectedCubeId) {
      onAssignCubeCell(index, selectedCubeId);
      setSelectedCubeId(null);
      setSelectedCell(null);
      return;
    }

    if (selectedCell !== null) {
      if (selectedCell === index) {
        setSelectedCell(null);
      } else {
        onSwapCubeCells(selectedCell, index);
        setSelectedCell(null);
      }
      return;
    }

    setSelectedCell(index);
  };

  const handleCargoCubeClick = (cube: PowerCubeItem) => {
    if (readOnly) return;
    setSelectedRelicSlot(null);
    setSelectedRelicId(null);

    if (selectedCell !== null) {
      onAssignCubeCell(selectedCell, cube.id);
      setSelectedCell(null);
      setSelectedCubeId(null);
      return;
    }

    if (selectedCubeId === cube.id) {
      onQuickEquipCube(cube.id);
      setSelectedCubeId(null);
      return;
    }

    setSelectedCubeId(cube.id);
  };

  const handleDropOnCell = (targetIdx: number) => {
    if (readOnly || !dragCube) return;
    if (dragCube.source === 'cell') {
      if (dragCube.index !== targetIdx) {
        onSwapCubeCells(dragCube.index, targetIdx);
      }
    } else {
      onAssignCubeCell(targetIdx, dragCube.cubeId);
    }
    setDragCube(null);
    setSelectedCell(null);
    setSelectedCubeId(null);
  };

  const handleRelicSlotClick = (slotIdx: number) => {
    if (readOnly) return;
    setSelectedCell(null);
    setSelectedCubeId(null);

    if (selectedRelicId) {
      onAssignRelicSlot(slotIdx, selectedRelicId);
      setSelectedRelicId(null);
      setSelectedRelicSlot(null);
      return;
    }

    if (selectedRelicSlot === slotIdx) {
      setSelectedRelicSlot(null);
    } else {
      setSelectedRelicSlot(slotIdx);
      setCargoTab('relics');
    }
  };

  const handleCargoRelicClick = (relic: DefensiveRelicItem) => {
    if (readOnly) return;
    setSelectedCell(null);
    setSelectedCubeId(null);

    if (selectedRelicSlot !== null) {
      onAssignRelicSlot(selectedRelicSlot, relic.id);
      setSelectedRelicSlot(null);
      setSelectedRelicId(null);
      return;
    }

    if (selectedRelicId === relic.id) {
      onQuickEquipRelic(relic.id);
      setSelectedRelicId(null);
      return;
    }

    setSelectedRelicId(relic.id);
  };

  const filteredCubes =
    cargoTab === 'relics'
      ? []
      : cargoTab === 'all'
        ? cubeCargo
        : cubeCargo.filter((c) => c.cubeType === cargoTab);

  const showRelicsInCargo = cargoTab === 'all' || cargoTab === 'relics';

  return (
    <div className="space-y-6">
      {/* PREFLIGHT TEST KIT TOGGLE */}
      {mode === 'preflight' && onToggleTestKit && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#0E131D] border border-[#252E40]">
          <div className="flex items-center gap-2 text-xs">
            <FlaskConical className="w-3.5 h-3.5 text-[#D4A048] shrink-0" />
            <span className="font-semibold text-[#F4EFE6]">Test Kit</span>
            <span aria-hidden="true" className="text-[#475569]">·</span>
            <span className="text-[#9AA5B8]">
              {useTestKit ? 'Sample cubes & relics loaded' : 'Zero-start'}
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleTestKit}
            aria-pressed={useTestKit}
            className={`min-h-[36px] px-3 py-1 rounded-md border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              useTestKit
                ? 'bg-[#D4A048] border-[#F5B041] text-[#0B111E]'
                : 'bg-[#151B27] border-[#333E52] text-[#CBD5E1] hover:border-[#D4A048]/70'
            }`}
          >
            {useTestKit ? 'Reset to 0' : 'Load Sample'}
          </button>
        </div>
      )}

      {/* TOP WORKBENCH: Power Grid + Relics & Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT: POWER GRID */}
        <section className="lg:col-span-6 flex flex-col">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-[#F4EFE6]">
              Power Grid ({grid.rows}×{grid.cols})
            </h3>
            <div className="flex items-center gap-2.5 text-xs font-mono-tabular text-[#9AA5B8]">
              <span>
                {profile.slottedCubeCount}/{grid.rows * grid.cols}
              </span>
              {profile.totalSynergyCubes > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#475569]">·</span>
                  <span className="flex items-center gap-1 text-[#F5B041]">
                    <Star className="w-3 h-3 fill-[#F5B041] text-[#F5B041]" />
                    {profile.activeSynergyCount}/{profile.totalSynergyCubes}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Selection Action Bar */}
          {!readOnly && (selectedCubeId || selectedCell !== null) && (
            <div className="mb-3 px-3 py-2 rounded-lg bg-[#1A2232] border border-[#D4A048]/55 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#F4EFE6]">
                {selectedCubeId
                  ? 'Tap a socket to place'
                  : `Socket #${(selectedCell ?? 0) + 1} — tap a socket to swap`}
              </span>
              <div className="flex items-center gap-2">
                {selectedCubeId && (
                  <button
                    type="button"
                    onClick={() => {
                      onQuickEquipCube(selectedCubeId);
                      setSelectedCubeId(null);
                    }}
                    className="min-h-[34px] px-2.5 py-1 rounded-md bg-[#D4A048] text-[#0B111E] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Quick Equip
                  </button>
                )}
                {selectedCell !== null && grid.cells[selectedCell] && (
                  <button
                    type="button"
                    onClick={() => {
                      onUnequipCubeCell(selectedCell);
                      setSelectedCell(null);
                    }}
                    className="min-h-[34px] px-2.5 py-1 rounded-md bg-rose-950/70 border border-rose-500/50 text-rose-200 font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Remove
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCell(null);
                    setSelectedCubeId(null);
                  }}
                  className="min-h-[34px] px-2.5 py-1 rounded-md bg-[#0E131D] border border-[#333A48] text-[#CBD5E1] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Grid Cells */}
          <div
            className="grid gap-2"
            style={{
              gridTemplateColumns: `repeat(${grid.cols}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: grid.rows * grid.cols }).map((_, idx) => {
              const cube = grid.cells[idx];
              const isSelected = selectedCell === idx;
              const isValidTarget =
                !readOnly &&
                (selectedCubeId !== null ||
                  (selectedCell !== null && selectedCell !== idx));
              const mult = profile.cellMultipliers[idx] ?? 1;
              const synStatus = profile.cellSynergies[idx];
              const isSynergyActive = Boolean(synStatus?.hasSynergy && synStatus.active);
              const isSynergyInactive = Boolean(synStatus?.hasSynergy && !synStatus.active);
              const isLinkedNeighbor = linkedHighlightSet.has(idx);
              const cubeMeta = cube ? CUBE_TYPE_META[cube.cubeType] : null;
              const rarityMeta = cube ? RARITY_META[cube.rarity] : null;

              const cellStyle = isSelected
                ? 'bg-[#1F283A] border-[#F5B041] ring-1 ring-[#F5B041] cursor-pointer'
                : isValidTarget
                  ? 'bg-[#192335] border-[#D4A048] cursor-pointer'
                  : isSynergyActive
                    ? `${cubeMeta!.bgClass} border-[#F5B041] ring-1 ring-[#F5B041]/55 cursor-pointer`
                    : isLinkedNeighbor
                      ? `${cubeMeta ? cubeMeta.bgClass : 'bg-[#151D2C]'} border-amber-300/75 cursor-pointer`
                      : cube
                        ? `${cubeMeta!.bgClass} ${cubeMeta!.borderClass} hover:border-[#D4A048] cursor-pointer`
                        : 'bg-[#0E131D] border-dashed border-[#2C3547] hover:border-[#D4A048]/55 cursor-pointer';

              return (
                <div
                  key={idx}
                  draggable={!readOnly && Boolean(cube)}
                  onDragStart={() =>
                    setDragCube({ source: 'cell', index: idx })
                  }
                  onDragOver={(e) => {
                    if (!readOnly) e.preventDefault();
                  }}
                  onDrop={() => handleDropOnCell(idx)}
                  onClick={() => handleCellClick(idx)}
                  onMouseEnter={() => {
                    setHoveredCellIndex(idx);
                    if (cube) {
                      if (cube.synergy) {
                        setHoveredLine({
                          title: `${cube.name} · ${cube.synergy.name}`,
                          detail: `${cube.synergy.conditionText} → ${cube.synergy.bonusText}${cube.affixLabel ? ` · ${cube.affixLabel}` : ''}`,
                          accent: isSynergyActive ? 'gold' : 'muted',
                        });
                      } else {
                        setHoveredLine({
                          title: `${cube.name} (Plain +25%)`,
                          detail: `${cube.summary}${cube.affixLabel ? ` · ${cube.affixLabel}` : ''}`,
                          accent: 'emerald',
                        });
                      }
                    }
                  }}
                  onMouseLeave={() => {
                    setHoveredCellIndex(null);
                    setHoveredLine(null);
                  }}
                  onContextMenu={(e) => {
                    if (!readOnly && cube) {
                      e.preventDefault();
                      onUnequipCubeCell(idx);
                    }
                  }}
                  className={`relative min-h-[92px] p-2.5 rounded-lg border flex flex-col justify-between transition-colors ${cellStyle}`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-mono-tabular">
                    <span
                      className={`font-semibold flex items-center gap-1 min-w-0 ${
                        isSynergyActive
                          ? 'text-[#FDE68A]'
                          : cubeMeta
                            ? cubeMeta.textClass
                            : 'text-[#475569]'
                      }`}
                    >
                      {isSynergyActive && (
                        <Star className="w-2.5 h-2.5 fill-[#F5B041] text-[#F5B041] shrink-0" />
                      )}
                      {cube ? (
                        <>
                          <span>{cube.shortCode}</span>
                          <ItemLevelBadge level={cube.itemLevel} size="xs" />
                        </>
                      ) : (
                        `#${idx + 1}`
                      )}
                    </span>
                    {cube && !readOnly && (
                      <button
                        type="button"
                        aria-label={`Remove cube ${idx + 1}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onUnequipCubeCell(idx);
                          if (selectedCell === idx) setSelectedCell(null);
                        }}
                        className="p-0.5 text-[#64748B] hover:text-rose-300 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {cube ? (
                    <div className="my-0.5">
                      <div className="flex items-center gap-1.5">
                        <CubeGlyph
                          type={cube.cubeType}
                          className={`w-3.5 h-3.5 shrink-0 ${cubeMeta!.textClass}`}
                        />
                        <span
                          className={`text-sm font-mono-tabular font-bold ${
                            isSynergyActive ? 'text-[#FDE68A]' : 'text-[#F4EFE6]'
                          }`}
                        >
                          +{Math.round(cube.primaryValue * mult)}
                        </span>
                      </div>
                      <div className={`text-[10px] truncate ${rarityMeta!.textClass}`}>
                        {cube.synergy ? cube.synergy.name : 'Plain +25%'}
                      </div>
                    </div>
                  ) : (
                    <div className="my-auto text-center text-[11px] text-[#475569]">
                      Empty
                    </div>
                  )}

                  <div className="text-[10px] font-mono-tabular truncate">
                    {cube ? (
                      isSynergyActive ? (
                        <span className="text-[#F5B041] font-semibold">
                          Active +{Math.round((mult - 1) * 100)}%
                        </span>
                      ) : isSynergyInactive ? (
                        <span className="text-[#94A3B8]">{cube.synergy!.shortHint}</span>
                      ) : cube.affixLabel ? (
                        <span className="text-emerald-300">{cube.affixLabel}</span>
                      ) : (
                        <span className="text-[#64748B]">{rarityMeta!.label}</span>
                      )
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* RIGHT: RELICS & DEFENSE STATS */}
        <div className="lg:col-span-6 space-y-5 flex flex-col">
          {/* RELIC SLOTS */}
          <section>
            <div className="flex items-baseline justify-between gap-2 mb-3">
              <h3 className="text-sm font-semibold text-[#F4EFE6]">Relics</h3>
              <span className="text-xs font-mono-tabular text-[#9AA5B8]">
                {profile.equippedRelics.length}/{RELIC_SLOT_COUNT}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {Array.from({ length: RELIC_SLOT_COUNT }).map((_, slotIdx) => {
                const relic = equippedRelics[slotIdx];
                const isSelected = selectedRelicSlot === slotIdx;
                const isTarget = !readOnly && selectedRelicId !== null;
                return (
                  <div
                    key={slotIdx}
                    onClick={() => handleRelicSlotClick(slotIdx)}
                    onMouseEnter={() => {
                      if (relic) {
                        setHoveredLine({
                          title: `${relic.name} (${relic.routeTag})`,
                          detail: relic.summary,
                          accent: 'emerald',
                        });
                      }
                    }}
                    onMouseLeave={() => setHoveredLine(null)}
                    className={`relative min-h-[88px] p-2.5 rounded-lg border flex flex-col justify-between transition-colors ${
                      isSelected
                        ? 'bg-[#1D2B27] border-emerald-400 ring-1 ring-emerald-400 cursor-pointer'
                        : isTarget
                          ? 'bg-[#172826] border-[#D4A048] cursor-pointer'
                          : relic
                            ? 'bg-emerald-950/30 border-emerald-400/55 hover:border-emerald-300 cursor-pointer'
                            : 'bg-[#0E131D] border-dashed border-[#2C3547] hover:border-emerald-400/50 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10px] font-mono-tabular">
                      <span className="text-emerald-300/90">
                        {relic ? relic.routeTag : `#${slotIdx + 1}`}
                      </span>
                      {relic && !readOnly && (
                        <button
                          type="button"
                          aria-label={`Remove relic ${slotIdx + 1}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onUnequipRelicSlot(slotIdx);
                          }}
                          className="p-0.5 text-[#64748B] hover:text-rose-300 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    {relic ? (
                      <>
                        <div className="text-xs font-semibold text-[#F4EFE6] leading-tight my-0.5 truncate">
                          {relic.name}
                        </div>
                        <div className="text-[10px] text-[#9AA5B8] line-clamp-2 leading-snug">
                          {relic.summary}
                        </div>
                      </>
                    ) : (
                      <div className="my-auto text-center text-[11px] text-[#475569]">
                        Empty
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* DEFENSE STATS */}
          <section className="pt-4 border-t border-[#222A3A] flex-1 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[#F4EFE6] mb-3">Defense</h3>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {/* Hull */}
                <div className="px-3 py-2.5 rounded-lg bg-[#0E131D] border border-[#222B3B]">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-rose-300 font-medium">
                      <Heart className="w-3.5 h-3.5" /> Hull
                    </span>
                    <span className="font-mono-tabular font-bold text-[#F4EFE6]">
                      {profile.maxHull}
                    </span>
                  </div>
                  {profile.hullRegenPerSec > 0 && (
                    <div className="text-[11px] font-mono-tabular text-[#9AA5B8] mt-1">
                      +{profile.hullRegenPerSec.toFixed(1)}/s
                    </div>
                  )}
                </div>

                {/* Shield */}
                <div className="px-3 py-2.5 rounded-lg bg-[#0E131D] border border-[#222B3B]">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-sky-300 font-medium">
                      <Activity className="w-3.5 h-3.5" /> Shield
                    </span>
                    <span className="font-mono-tabular font-bold text-[#F4EFE6]">
                      {profile.maxShield}
                    </span>
                  </div>
                  {profile.maxShield > 0 && (
                    <div className="text-[11px] font-mono-tabular text-[#9AA5B8] mt-1">
                      {profile.esRechargeRate}/s · {profile.esRechargeDelay}s
                    </div>
                  )}
                </div>

                {/* Armor (Cap revealed on hover) */}
                <div
                  tabIndex={0}
                  onMouseEnter={() => setHoveredStatTip('armor')}
                  onMouseLeave={() => setHoveredStatTip((prev) => (prev === 'armor' ? null : prev))}
                  onFocus={() => setHoveredStatTip('armor')}
                  onBlur={() => setHoveredStatTip((prev) => (prev === 'armor' ? null : prev))}
                  className="relative px-3 py-2.5 rounded-lg bg-[#0E131D] border border-[#222B3B] hover:border-amber-500/50 focus:outline-none focus:border-amber-400/70 transition-colors"
                >
                  {hoveredStatTip === 'armor' && (
                    <div
                      role="tooltip"
                      className="pointer-events-none absolute left-0 right-0 bottom-full mb-1.5 z-20 rounded-md bg-[#0B111E] border border-amber-500/60 px-2.5 py-1.5 shadow-xl text-[11px] font-mono-tabular text-amber-300"
                    >
                      Cap {Math.round(profile.armorCap * 100)}% · Stronger vs light hits
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-amber-300 font-medium">
                      <Shield className="w-3.5 h-3.5" /> Armor
                    </span>
                    <span className="font-mono-tabular font-bold text-[#F4EFE6]">
                      {profile.armor}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-tabular text-[#9AA5B8] mt-1">
                    {lightMitPct}% light · {heavyMitPct}% heavy
                  </div>
                  {profile.flatPostArmorDR > 0 && (
                    <div className="text-[10px] font-mono-tabular text-amber-300/90 mt-0.5">
                      -{profile.flatPostArmorDR} flat dmg
                    </div>
                  )}
                </div>

                {/* Evasion (Cap revealed on hover) */}
                <div
                  tabIndex={0}
                  onMouseEnter={() => setHoveredStatTip('evasion')}
                  onMouseLeave={() =>
                    setHoveredStatTip((prev) => (prev === 'evasion' ? null : prev))
                  }
                  onFocus={() => setHoveredStatTip('evasion')}
                  onBlur={() => setHoveredStatTip((prev) => (prev === 'evasion' ? null : prev))}
                  className="relative px-3 py-2.5 rounded-lg bg-[#0E131D] border border-[#222B3B] hover:border-emerald-500/50 focus:outline-none focus:border-emerald-400/70 transition-colors"
                >
                  {hoveredStatTip === 'evasion' && (
                    <div
                      role="tooltip"
                      className="pointer-events-none absolute left-0 right-0 bottom-full mb-1.5 z-20 rounded-md bg-[#0B111E] border border-emerald-500/60 px-2.5 py-1.5 shadow-xl text-[11px] font-mono-tabular text-emerald-300"
                    >
                      Cap {Math.round(profile.evasionCap * 100)}% · Entropy dodge
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-emerald-300 font-medium">
                      <Wind className="w-3.5 h-3.5" /> Evasion
                    </span>
                    <span className="font-mono-tabular font-bold text-[#F4EFE6]">
                      {profile.evasion}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-tabular text-[#9AA5B8] mt-1">
                    ~{waveEvadePct}% evade
                  </div>
                  {profile.moveSpeedMult > 1 && (
                    <div className="text-[10px] font-mono-tabular text-emerald-300/90 mt-0.5">
                      +{Math.round((profile.moveSpeedMult - 1) * 100)}% speed
                    </div>
                  )}
                </div>
              </div>
            </div>

            {hoveredLine && (
              <div className="mt-3 pt-2.5 border-t border-[#1F2736] text-[11px] flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[#F4EFE6]">{hoveredLine.title}</span>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span
                  className={`font-mono-tabular ${
                    hoveredLine.accent === 'gold'
                      ? 'text-[#F5B041]'
                      : hoveredLine.accent === 'emerald'
                        ? 'text-emerald-300'
                        : 'text-[#9AA5B8]'
                  }`}
                >
                  {hoveredLine.detail}
                </span>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* DEFENSE CARGO */}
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
                onClick={() => setCargoTab(tab)}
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
            No cubes or relics yet.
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
                        setDragCube({ source: 'cargo', cubeId: cube.id })
                      }
                      onClick={() => handleCargoCubeClick(cube)}
                      onMouseEnter={() =>
                        setHoveredLine(
                          cube.synergy
                            ? {
                                title: `${cube.name} · ${cube.synergy.name}`,
                                detail: `${cube.synergy.conditionText} → ${cube.synergy.bonusText}`,
                                accent: 'gold',
                              }
                            : {
                                title: `${cube.name} (Plain +25%)`,
                                detail: cube.affixLabel
                                  ? `${cube.summary} · ${cube.affixLabel}`
                                  : cube.summary,
                                accent: 'emerald',
                              }
                        )
                      }
                      onMouseLeave={() => setHoveredLine(null)}
                      className={`px-3 py-2.5 rounded-lg border transition-colors ${
                        isSelected
                          ? 'bg-[#1F283A] border-[#F5B041] ring-1 ring-[#F5B041]'
                          : cube.synergy
                            ? 'bg-[#151B27] border-[#393424] hover:border-[#F5B041]/80'
                            : 'bg-[#151B27] border-[#262F40] hover:border-[#D4A048]/65'
                      } ${readOnly ? 'opacity-85 cursor-default' : 'cursor-pointer'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F4EFE6] truncate flex items-center gap-1.5">
                          <CubeGlyph
                            type={cube.cubeType}
                            className={`w-3.5 h-3.5 shrink-0 ${cubeMeta.textClass}`}
                          />
                          <span className={cube.rarity === 'standard' ? 'text-[#F4EFE6]' : rarityMeta.textClass}>
                            {cube.name}
                          </span>
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <ItemLevelBadge level={cube.itemLevel} size="xs" />
                          <span className="text-xs font-mono-tabular font-bold text-[#F5B041]">
                            +{cube.primaryValue}
                          </span>
                        </div>
                      </div>

                      {cube.synergy ? (
                        <div className="mt-1.5 flex items-center gap-1 text-[10px] font-mono-tabular text-[#CBD5E1] truncate">
                          <Star className="w-2.5 h-2.5 fill-[#F5B041] text-[#F5B041] shrink-0" />
                          <span className="text-[#F5B041] truncate">{cube.synergy.shortHint}</span>
                          <span aria-hidden="true" className="text-[#475569]">→</span>
                          <span className="text-emerald-300 truncate">{cube.synergy.bonusText}</span>
                        </div>
                      ) : (
                        <div className="mt-1 text-[10px] font-mono-tabular text-[#9AA5B8]">
                          Plain +25%
                        </div>
                      )}

                      {cube.affixLabel && (
                        <div className="mt-1 text-[10px] font-mono-tabular text-emerald-300 truncate">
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
                      onClick={() => handleCargoRelicClick(relic)}
                      onMouseEnter={() =>
                        setHoveredLine({
                          title: `${relic.name} (${relic.routeTag})`,
                          detail: relic.summary,
                          accent: 'emerald',
                        })
                      }
                      onMouseLeave={() => setHoveredLine(null)}
                      className={`px-3 py-2.5 rounded-lg border transition-colors ${
                        isSelected
                          ? 'bg-[#1D2B27] border-emerald-400 ring-1 ring-emerald-400'
                          : 'bg-emerald-950/20 border-emerald-500/40 hover:border-emerald-400'
                      } ${readOnly ? 'opacity-85 cursor-default' : 'cursor-pointer'}`}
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
    </div>
  );
}
