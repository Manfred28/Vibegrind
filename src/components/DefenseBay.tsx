import {
  Activity,
  Circle,
  FlaskConical,
  Heart,
  Shield,
  Sparkles,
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
  const [hoveredDesc, setHoveredDesc] = useState<{
    title: string;
    body: string;
    extra?: string;
    extraTone?: 'gold' | 'muted' | 'emerald';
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

  // Highlight neighboring/line cells that are actively feeding a hovered synergy cube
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
      {/* PREFLIGHT TEST KIT TOGGLE (Default Off: True Zero-Start Progression) */}
      {mode === 'preflight' && onToggleTestKit && (
        <div className="rounded-lg bg-[#101520]/90 border border-[#2A3346] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <FlaskConical className="w-4 h-4 text-[#D4A048] shrink-0" />
            <div className="text-xs">
              <span className="font-semibold text-[#F4EFE6]">
                Sortie Defense Start:
              </span>{' '}
              <span className="text-[#9AA5B8]">
                {useTestKit
                  ? 'Test Kit Active — pre-loaded Synergy Cubes, High-Output Cubes & Relics for rapid prototyping.'
                  : 'Standard Zero-Start — launch with 0 Cubes & 0 Relics and loot defenses in flight.'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleTestKit}
            aria-pressed={useTestKit}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              useTestKit
                ? 'bg-[#D4A048] border-[#F5B041] text-[#0B111E]'
                : 'bg-[#171E2C] border-[#384357] text-[#CBD5E1] hover:border-[#D4A048]/70'
            }`}
          >
            {useTestKit ? 'Test Kit: On (Reset to 0)' : 'Load Test Kit'}
          </button>
        </div>
      )}

      {/* TOP TWO-COLUMN WORKBENCH: Extensible Power Cube Grid + Relics & Airframe Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT: EXTENSIBLE POWER CUBE GRID */}
        <div className="lg:col-span-6 rounded-lg bg-[#101520]/80 border border-[#242C3C] p-4 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-semibold text-[#F4EFE6]">
                1. Power Cube Matrix ({grid.rows}×{grid.cols})
              </h3>
              <p className="text-xs text-[#9AA5B8] mt-0.5">
                {readOnly
                  ? 'Locked during sortie — inspect active cube synergies below.'
                  : 'Position Synergy Cubes to satisfy their spatial condition (lit gold when active), or slot High-Output plain cubes anywhere.'}
              </p>
            </div>
            <div className="text-[11px] font-mono-tabular text-[#CBD5E1]">
              {profile.slottedCubeCount}/{grid.rows * grid.cols} slotted
            </div>
          </div>

          {/* Mobile-Friendly Selection Bar */}
          {!readOnly && (selectedCubeId || selectedCell !== null) && (
            <div className="mb-3 px-3 py-2 rounded-lg bg-[#1D2432] border border-[#D4A048]/60 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#F4EFE6]">
                {selectedCubeId
                  ? 'Cube selected — tap any grid socket to place it.'
                  : `Socket #${(selectedCell ?? 0) + 1} selected — tap another socket to swap, or pick a cube below.`}
              </span>
              <div className="flex items-center gap-2">
                {selectedCubeId && (
                  <button
                    type="button"
                    onClick={() => {
                      onQuickEquipCube(selectedCubeId);
                      setSelectedCubeId(null);
                    }}
                    className="min-h-[38px] px-3 py-1 rounded-md bg-[#D4A048] text-[#0B111E] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Equip Next Open
                  </button>
                )}
                {selectedCell !== null && grid.cells[selectedCell] && (
                  <button
                    type="button"
                    onClick={() => {
                      onUnequipCubeCell(selectedCell);
                      setSelectedCell(null);
                    }}
                    className="min-h-[38px] px-3 py-1 rounded-md bg-rose-950/70 border border-rose-500/50 text-rose-200 font-semibold cursor-pointer whitespace-nowrap"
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
                  className="min-h-[38px] px-3 py-1 rounded-md bg-[#111622] border border-[#333A48] text-[#CBD5E1] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Dynamic rows × cols Power Cube Matrix */}
          <div
            className="grid gap-2.5"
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

              const cellBorderStyle = isSelected
                ? 'bg-[#222B3D] border-[#F5B041] ring-2 ring-[#F5B041]/80 cursor-pointer'
                : isValidTarget
                  ? 'bg-[#1B2538] border-[#D4A048] cursor-pointer'
                  : isSynergyActive
                    ? `${cubeMeta!.bgClass} border-[#F5B041] ring-1 ring-[#F5B041]/60 shadow-[0_0_16px_rgba(245,176,65,0.24)] cursor-pointer`
                    : isLinkedNeighbor
                      ? `${cubeMeta ? cubeMeta.bgClass : 'bg-[#151D2C]'} border-amber-300/80 ring-1 ring-amber-300/40 cursor-pointer`
                      : cube
                        ? `${cubeMeta!.bgClass} ${cubeMeta!.borderClass} hover:border-[#D4A048] cursor-pointer`
                        : 'bg-[#0F141F] border-dashed border-[#333D4F] hover:border-[#D4A048]/60 cursor-pointer';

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
                        setHoveredDesc({
                          title: `${cube.name} · iLvl ${cube.itemLevel} · ${cube.synergy.name}`,
                          body: `${cube.synergy.conditionText} Reward: ${cube.synergy.bonusText}.`,
                          extra: isSynergyActive
                            ? `SYNERGY ACTIVE (+${Math.round((mult - 1) * 100)}% primary)${cube.affixLabel ? ` · ${cube.affixLabel}` : ''}`
                            : `Synergy inactive — ${cube.synergy.conditionText}`,
                          extraTone: isSynergyActive ? 'gold' : 'muted',
                        });
                      } else {
                        setHoveredDesc({
                          title: `${cube.name} · iLvl ${cube.itemLevel} (${rarityMeta?.label})`,
                          body: cube.summary,
                          extra: cube.affixLabel
                            ? `High-Output Plain Cube · Affix: ${cube.affixLabel}`
                            : 'High-Output Plain Cube — boosted raw stats with no placement constraint.',
                          extraTone: 'emerald',
                        });
                      }
                    }
                  }}
                  onMouseLeave={() => setHoveredCellIndex(null)}
                  onContextMenu={(e) => {
                    if (!readOnly && cube) {
                      e.preventDefault();
                      onUnequipCubeCell(idx);
                    }
                  }}
                  className={`relative min-h-[104px] sm:min-h-[112px] p-2.5 rounded-lg border flex flex-col justify-between transition-all ${cellBorderStyle}`}
                >
                  {/* Luminous corner brackets when cube synergy is actively firing */}
                  {isSynergyActive && (
                    <>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-[#FDE68A] rounded-tl-md"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-[#FDE68A] rounded-br-md"
                      />
                    </>
                  )}

                  <div className="flex items-center justify-between gap-1 text-[10px] font-mono-tabular">
                    <span
                      className={`font-semibold flex items-center gap-1 min-w-0 ${
                        isSynergyActive
                          ? 'text-[#FDE68A]'
                          : cubeMeta
                            ? cubeMeta.textClass
                            : 'text-[#64748B]'
                      }`}
                    >
                      {isSynergyActive && (
                        <Star className="w-3 h-3 fill-[#F5B041] text-[#F5B041] shrink-0" />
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
                        aria-label={`Remove cube from socket ${idx + 1}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onUnequipCubeCell(idx);
                          if (selectedCell === idx) setSelectedCell(null);
                        }}
                        className="p-0.5 text-[#9AA5B8] hover:text-rose-300 cursor-pointer"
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
                          className={`text-xs font-mono-tabular font-bold ${
                            isSynergyActive ? 'text-[#FDE68A]' : 'text-[#F4EFE6]'
                          }`}
                        >
                          +{Math.round(cube.primaryValue * mult)}
                        </span>
                      </div>
                      <div className={`text-[10px] mt-0.5 truncate ${rarityMeta!.textClass}`}>
                        {cube.synergy ? cube.synergy.name : rarityMeta!.label}
                      </div>
                    </div>
                  ) : (
                    <div className="my-auto text-center text-[10px] text-[#64748B]">
                      Empty
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-1 text-[10px] font-mono-tabular">
                    {cube ? (
                      isSynergyActive ? (
                        <span className="text-[#F5B041] font-semibold truncate">
                          Active +{Math.round((mult - 1) * 100)}%
                        </span>
                      ) : isSynergyInactive ? (
                        <span className="text-[#94A3B8] flex items-center gap-1 truncate">
                          <Circle className="w-2.5 h-2.5 shrink-0 text-[#64748B]" />
                          {cube.synergy!.shortHint}
                        </span>
                      ) : (
                        <span className="text-[#CBD5E1] truncate">High-Output</span>
                      )
                    ) : (
                      <span className="text-[#475569] mx-auto">Tap / Drop</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Grid Synergy Summary Strip */}
          <div className="mt-3.5 pt-3 border-t border-[#222B3C] flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono-tabular text-[#CBD5E1]">
            <span className="flex items-center gap-1.5">
              <Star className="w-3 h-3 fill-[#F5B041] text-[#F5B041]" />
              Active Synergies:{' '}
              <strong className={profile.activeSynergyCount > 0 ? 'text-[#F5B041]' : 'text-[#9AA5B8]'}>
                {profile.activeSynergyCount}/{profile.totalSynergyCubes}
              </strong>
            </span>
            <span>
              High-Output Plain:{' '}
              <strong className="text-[#F4EFE6]">{profile.plainCubeCount}</strong>
            </span>
          </div>
        </div>

        {/* RIGHT: 3 LEGENDARY RELIC SLOTS + AIRFRAME DEFENSE STATS */}
        <div className="lg:col-span-6 space-y-5 flex flex-col">
          {/* 3 LEGENDARY DEFENSIVE RELIC SLOTS */}
          <div className="rounded-lg bg-[#101520]/80 border border-[#242C3C] p-4">
            <div className="flex items-baseline justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#F4EFE6]">
                  2. Legendary Defensive Relics ({profile.equippedRelics.length}/{RELIC_SLOT_COUNT})
                </h3>
                <p className="text-xs text-[#9AA5B8] mt-0.5">
                  Rare boss-only keystones and standalone airframe safeguards. Max 1 copy of each relic.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
                        setHoveredDesc({
                          title: `${relic.name} (${relic.routeTag})`,
                          body: relic.summary,
                        });
                      }
                    }}
                    className={`relative min-h-[104px] p-3 rounded-lg border flex flex-col justify-between transition-colors ${
                      isSelected
                        ? 'bg-[#1D2B27] border-emerald-400 ring-1 ring-emerald-400 cursor-pointer'
                        : isTarget
                          ? 'bg-[#172826] border-[#D4A048] cursor-pointer'
                          : relic
                            ? 'bg-emerald-950/30 border-emerald-400/60 hover:border-emerald-300 cursor-pointer'
                            : 'bg-[#0F141F] border-dashed border-[#333D4F] hover:border-emerald-400/50 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10px] font-mono-tabular">
                      <span className="text-emerald-300 font-semibold">
                        Relic #{slotIdx + 1}
                      </span>
                      {relic && !readOnly && (
                        <button
                          type="button"
                          aria-label={`Unequip relic slot ${slotIdx + 1}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onUnequipRelicSlot(slotIdx);
                          }}
                          className="p-0.5 text-[#9AA5B8] hover:text-rose-300 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    {relic ? (
                      <div className="my-1">
                        <div className="text-xs font-semibold text-[#F4EFE6] leading-tight">
                          {relic.name}
                        </div>
                        <div className="text-[10px] text-amber-300 mt-0.5">
                          {relic.routeTag} · Timeless
                        </div>
                      </div>
                    ) : (
                      <div className="my-auto text-center text-[11px] text-[#64748B]">
                        Empty Socket
                      </div>
                    )}

                    <div className="text-[10px] text-[#9AA5B8] line-clamp-2 leading-snug">
                      {relic ? relic.summary : 'Tap to equip Relic'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* AIRFRAME DEFENSE TELEMETRY (Player-Facing Stats Only — Caps Revealed Cleanly on Hover) */}
          <div className="rounded-lg bg-[#101520]/80 border border-[#242C3C] p-4 flex-1 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-semibold text-[#D4A048] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Airframe Defense Telemetry
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                {/* Hull HP */}
                <div className="p-2.5 rounded-lg bg-[#0E131D] border border-[#252E40]">
                  <div className="flex items-center justify-between text-[#9AA5B8] mb-1">
                    <span className="flex items-center gap-1 text-rose-300 font-medium">
                      <Heart className="w-3.5 h-3.5" /> Hull HP
                    </span>
                    <span className="font-mono-tabular font-bold text-[#F4EFE6]">
                      {profile.maxHull}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-tabular text-[#9AA5B8]">
                    {profile.hullRegenPerSec > 0
                      ? `+${profile.hullRegenPerSec.toFixed(1)} HP/s repair`
                      : 'Base airframe integrity'}
                  </div>
                </div>

                {/* Energy Shield */}
                <div className="p-2.5 rounded-lg bg-[#0E131D] border border-[#252E40]">
                  <div className="flex items-center justify-between text-[#9AA5B8] mb-1">
                    <span className="flex items-center gap-1 text-sky-300 font-medium">
                      <Activity className="w-3.5 h-3.5" /> Energy Shield
                    </span>
                    <span className="font-mono-tabular font-bold text-[#F4EFE6]">
                      {profile.maxShield}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-tabular text-[#9AA5B8]">
                    {profile.maxShield > 0
                      ? `${profile.esRechargeRate}/s after ${profile.esRechargeDelay}s`
                      : 'No shield buffer'}
                  </div>
                </div>

                {/* Armor (Cap shown cleanly on hover/focus) */}
                <div
                  tabIndex={0}
                  onMouseEnter={() => setHoveredStatTip('armor')}
                  onMouseLeave={() => setHoveredStatTip((prev) => (prev === 'armor' ? null : prev))}
                  onFocus={() => setHoveredStatTip('armor')}
                  onBlur={() => setHoveredStatTip((prev) => (prev === 'armor' ? null : prev))}
                  className="relative p-2.5 rounded-lg bg-[#0E131D] border border-[#252E40] hover:border-amber-500/50 focus:outline-none focus:border-amber-400/70 transition-colors"
                >
                  {hoveredStatTip === 'armor' && (
                    <div
                      role="tooltip"
                      className="pointer-events-none absolute left-0 right-0 bottom-full mb-2 z-20 rounded-md bg-[#0B111E] border border-amber-500/60 px-2.5 py-2 shadow-xl text-[11px] leading-snug text-[#CBD5E1]"
                    >
                      <div className="font-mono-tabular font-semibold text-amber-300">
                        Mitigation Cap: {Math.round(profile.armorCap * 100)}%
                      </div>
                      <div className="text-[#9AA5B8] mt-0.5">
                        Stronger vs light rapid fire; heavier boss hits pierce deeper.
                      </div>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-[#9AA5B8] mb-1">
                    <span className="flex items-center gap-1 text-amber-300 font-medium">
                      <Shield className="w-3.5 h-3.5" /> Armor
                    </span>
                    <span className="font-mono-tabular font-bold text-[#F4EFE6]">
                      {profile.armor}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-tabular text-[#CBD5E1]">
                    Light {lightMitPct}% · Heavy {heavyMitPct}%
                  </div>
                  {profile.flatPostArmorDR > 0 && (
                    <div className="text-[10px] font-mono-tabular text-amber-300/90 mt-0.5">
                      -{profile.flatPostArmorDR} flat post-armor dmg
                    </div>
                  )}
                </div>

                {/* Evasion (Cap shown cleanly on hover/focus) */}
                <div
                  tabIndex={0}
                  onMouseEnter={() => setHoveredStatTip('evasion')}
                  onMouseLeave={() =>
                    setHoveredStatTip((prev) => (prev === 'evasion' ? null : prev))
                  }
                  onFocus={() => setHoveredStatTip('evasion')}
                  onBlur={() => setHoveredStatTip((prev) => (prev === 'evasion' ? null : prev))}
                  className="relative p-2.5 rounded-lg bg-[#0E131D] border border-[#252E40] hover:border-emerald-500/50 focus:outline-none focus:border-emerald-400/70 transition-colors"
                >
                  {hoveredStatTip === 'evasion' && (
                    <div
                      role="tooltip"
                      className="pointer-events-none absolute left-0 right-0 bottom-full mb-2 z-20 rounded-md bg-[#0B111E] border border-emerald-500/60 px-2.5 py-2 shadow-xl text-[11px] leading-snug text-[#CBD5E1]"
                    >
                      <div className="font-mono-tabular font-semibold text-emerald-300">
                        Evade Cap: {Math.round(profile.evasionCap * 100)}%
                      </div>
                      <div className="text-[#9AA5B8] mt-0.5">
                        Deterministic entropy prevents unlucky consecutive hit streaks.
                      </div>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-[#9AA5B8] mb-1">
                    <span className="flex items-center gap-1 text-emerald-300 font-medium">
                      <Wind className="w-3.5 h-3.5" /> Evasion
                    </span>
                    <span className="font-mono-tabular font-bold text-[#F4EFE6]">
                      {profile.evasion}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-tabular text-[#CBD5E1]">
                    Evade ~{waveEvadePct}% (Entropy)
                  </div>
                  {profile.moveSpeedMult > 1 && (
                    <div className="text-[10px] font-mono-tabular text-emerald-300/90 mt-0.5">
                      +{Math.round((profile.moveSpeedMult - 1) * 100)}% cruise speed
                    </div>
                  )}
                </div>
              </div>
            </div>

            {hoveredDesc && (
              <div className="mt-3 pt-2.5 border-t border-[#222B3C] text-xs text-[#CBD5E1]">
                <span className="font-semibold text-[#F4EFE6]">
                  {hoveredDesc.title}:{' '}
                </span>
                <span>{hoveredDesc.body}</span>
                {hoveredDesc.extra && (
                  <div
                    className={`text-[11px] font-mono-tabular mt-0.5 ${
                      hoveredDesc.extraTone === 'muted'
                        ? 'text-[#94A3B8]'
                        : hoveredDesc.extraTone === 'emerald'
                          ? 'text-emerald-300'
                          : 'text-[#F5B041]'
                    }`}
                  >
                    {hoveredDesc.extra}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 3: POWER CUBE & RELIC CARGO HOLD */}
      <div className="rounded-lg bg-[#101520]/80 border border-[#242C3C] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
          <div>
            <h3 className="text-sm font-semibold text-[#F4EFE6]">
              3. Defense Cargo ({cubeCargo.length} Cubes · {relicCargo.length} Relics)
            </h3>
            <p className="text-xs text-[#9AA5B8]">
              {readOnly
                ? 'Defensive cubes and relics collected during this sortie.'
                : 'Drag a Power Cube onto any grid socket, tap to select then tap a socket, or tap twice to quick-equip.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0F141F] border border-[#293142]">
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
          <div className="py-8 text-center text-xs text-[#9AA5B8] rounded-lg border border-dashed border-[#2A3242] bg-[#0F141F]/60">
            Defense bay cargo is empty — down feline squadrons and bosses to loot Power Cubes and rare Legendary Relics.
          </div>
        ) : (
          <div className="space-y-4">
            {/* Power Cubes Grid */}
            {filteredCubes.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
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
                        setHoveredDesc(
                          cube.synergy
                            ? {
                                title: `${cube.name} · iLvl ${cube.itemLevel} · ${cube.synergy.name}`,
                                body: `${cube.synergy.conditionText} Reward: ${cube.synergy.bonusText}.`,
                                extra: cube.affixLabel,
                                extraTone: 'gold',
                              }
                            : {
                                title: `${cube.name} · iLvl ${cube.itemLevel} (${rarityMeta.label})`,
                                body: cube.summary,
                                extra: cube.affixLabel ?? 'High-Output Plain Cube — boosted base stats.',
                                extraTone: 'emerald',
                              }
                        )
                      }
                      className={`p-3 rounded-lg border transition-colors ${
                        isSelected
                          ? 'bg-[#222B3D] border-[#F5B041] ring-1 ring-[#F5B041]'
                          : cube.synergy
                            ? 'bg-[#101520] border-[#3A3526] hover:border-[#F5B041]/80'
                            : 'bg-[#101520] border-[#293142] hover:border-[#D4A048]/65'
                      } ${readOnly ? 'opacity-85 cursor-default' : 'cursor-pointer'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F4EFE6] truncate flex items-center gap-1.5">
                          <CubeGlyph
                            type={cube.cubeType}
                            className={`w-3.5 h-3.5 shrink-0 ${cubeMeta.textClass}`}
                          />
                          {cube.name}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <ItemLevelBadge level={cube.itemLevel} />
                          <span className="text-[11px] font-mono-tabular font-bold text-[#F5B041]">
                            +{cube.primaryValue}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] mt-1">
                        <span className={rarityMeta.textClass}>{rarityMeta.label}</span>
                        {!cube.synergy && (
                          <>
                            <span aria-hidden="true" className="text-[#475569]">·</span>
                            <span className="text-[#CBD5E1]">High-Output</span>
                          </>
                        )}
                      </div>
                      {cube.synergy ? (
                        <div className="mt-1.5 rounded bg-[#181D2A] border border-[#3B3322] px-2 py-1.5 text-[10px] leading-snug">
                          <div className="font-semibold text-[#F5B041] flex items-center gap-1">
                            <Star className="w-2.5 h-2.5 fill-[#F5B041] text-[#F5B041] shrink-0" />
                            {cube.synergy.name}
                          </div>
                          <div className="text-[#CBD5E1] mt-0.5">{cube.synergy.conditionText}</div>
                          <div className="text-emerald-300 font-mono-tabular mt-0.5">
                            {cube.synergy.bonusText}
                          </div>
                        </div>
                      ) : (
                        <p className="text-[11px] text-[#9AA5B8] mt-1.5 leading-snug line-clamp-2">
                          {cube.summary}
                        </p>
                      )}
                      {cube.affixLabel && (
                        <div className="mt-1.5 text-[10px] font-mono-tabular text-emerald-300">
                          {cube.affixLabel}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Legendary Relics Grid */}
            {showRelicsInCargo && relicCargo.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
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
                        setHoveredDesc({
                          title: `${relic.name} (${relic.routeTag})`,
                          body: relic.summary,
                        })
                      }
                      className={`p-3 rounded-lg border transition-colors ${
                        isSelected
                          ? 'bg-[#1D2B27] border-emerald-400 ring-1 ring-emerald-400'
                          : 'bg-emerald-950/20 border-emerald-500/40 hover:border-emerald-400'
                      } ${readOnly ? 'opacity-85 cursor-default' : 'cursor-pointer'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F4EFE6] truncate">
                          {relic.name}
                        </span>
                        <span className="text-[10px] font-mono-tabular text-emerald-300 shrink-0">
                          {alreadyEquipped ? 'Equipped' : relic.shortCode}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] mt-1">
                        <span className="text-amber-300">{relic.routeTag}</span>
                        <span aria-hidden="true" className="text-[#475569]">·</span>
                        <span className="text-emerald-300">Timeless Relic</span>
                      </div>
                      <p className="text-[11px] text-[#CBD5E1] mt-1.5 leading-snug">
                        {relic.summary}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
