import { FlaskConical } from 'lucide-react';
import { useState } from 'react';
import {
  CompiledDefenseProfile,
  DefenseGridState,
  DefensiveRelicItem,
  PowerCubeItem,
  RARITY_META,
} from '../game/types';
import {
  DefenseCargoTab,
  DefenseHoveredLine,
  DragCubePayload,
} from './defense/CubeGlyph';
import { DefenseCargoPanel } from './defense/DefenseCargoPanel';
import { DefenseStatsStrip } from './defense/DefenseStatsStrip';
import { PowerCubeMatrix } from './defense/PowerCubeMatrix';
import { RelicRackPanel } from './defense/RelicRackPanel';

function buildCubeInspectLine(
  cube: PowerCubeItem,
  isSynergyActive?: boolean
): DefenseHoveredLine {
  const rarityLabel = RARITY_META[cube.rarity].label;
  if (cube.synergy) {
    const statusPrefix = isSynergyActive ? 'Active · ' : '';
    return {
      title: `${cube.name} (${rarityLabel})`,
      detail: `${statusPrefix}${cube.synergy.conditionText} → ${cube.synergy.bonusText}${cube.affixLabel ? ` · ${cube.affixLabel}` : ''}`,
      accent: isSynergyActive ? 'gold' : 'muted',
    };
  }
  return {
    title: `${cube.name} (${rarityLabel})`,
    detail: `Plain +25% · ${cube.summary}${cube.affixLabel ? ` · ${cube.affixLabel}` : ''}`,
    accent: 'emerald',
  };
}

function buildRelicInspectLine(relic: DefensiveRelicItem): DefenseHoveredLine {
  return {
    title: `${relic.name} (${relic.routeTag})`,
    detail: relic.summary,
    accent: 'emerald',
  };
}

interface DefenseBayProps {
  mode: 'preflight' | 'mid_run_open' | 'mid_run_locked';
  readOnly: boolean;
  areaLevel: number;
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

export function DefenseBay({
  mode,
  readOnly,
  areaLevel,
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
  const [hoveredLine, setHoveredLine] = useState<DefenseHoveredLine | null>(null);
  const [pinnedLine, setPinnedLine] = useState<DefenseHoveredLine | null>(null);
  const [dragCube, setDragCube] = useState<DragCubePayload>(null);

  const activeHighlightCell = hoveredCellIndex ?? selectedCell;
  const linkedHighlightSet = new Set<number>();
  if (activeHighlightCell !== null) {
    const activeStatus = profile.cellSynergies[activeHighlightCell];
    if (activeStatus?.active) {
      for (const linkIdx of activeStatus.linkedCellIndices) {
        linkedHighlightSet.add(linkIdx);
      }
    }
  }

  const handleCellClick = (index: number) => {
    const cellCube = grid.cells[index];
    if (cellCube) {
      const synStatus = profile.cellSynergies[index];
      setPinnedLine(
        buildCubeInspectLine(cellCube, Boolean(synStatus?.hasSynergy && synStatus.active))
      );
    } else {
      setPinnedLine(null);
    }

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
    setPinnedLine(buildCubeInspectLine(cube, false));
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
    const relic = equippedRelics[slotIdx];
    setPinnedLine(relic ? buildRelicInspectLine(relic) : null);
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
    setPinnedLine(buildRelicInspectLine(relic));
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

  const selectedInspectLine: DefenseHoveredLine | null = (() => {
    if (selectedCubeId) {
      const cube = cubeCargo.find((c) => c.id === selectedCubeId);
      if (cube) return buildCubeInspectLine(cube, false);
    }
    if (selectedCell !== null) {
      const cube = grid.cells[selectedCell];
      if (cube) {
        const synStatus = profile.cellSynergies[selectedCell];
        return buildCubeInspectLine(
          cube,
          Boolean(synStatus?.hasSynergy && synStatus.active)
        );
      }
    }
    if (selectedRelicId) {
      const relic = relicCargo.find((r) => r.id === selectedRelicId);
      if (relic) return buildRelicInspectLine(relic);
    }
    if (selectedRelicSlot !== null) {
      const relic = equippedRelics[selectedRelicSlot];
      if (relic) return buildRelicInspectLine(relic);
    }
    return null;
  })();

  const inspectedLine = hoveredLine ?? selectedInspectLine ?? pinnedLine;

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
        <PowerCubeMatrix
          readOnly={readOnly}
          grid={grid}
          profile={profile}
          selectedCell={selectedCell}
          selectedCubeId={selectedCubeId}
          linkedHighlightSet={linkedHighlightSet}
          onCellClick={handleCellClick}
          onDropOnCell={handleDropOnCell}
          onSetDragCube={setDragCube}
          onQuickEquipCube={onQuickEquipCube}
          onUnequipCubeCell={onUnequipCubeCell}
          onClearSelection={() => {
            setSelectedCell(null);
            setSelectedCubeId(null);
            setPinnedLine(null);
          }}
          onHoverCell={setHoveredCellIndex}
          onHoverLine={setHoveredLine}
        />

        <div className="lg:col-span-6 space-y-5 flex flex-col">
          <RelicRackPanel
            readOnly={readOnly}
            equippedRelics={equippedRelics}
            profile={profile}
            selectedRelicSlot={selectedRelicSlot}
            selectedRelicId={selectedRelicId}
            onRelicSlotClick={handleRelicSlotClick}
            onUnequipRelicSlot={onUnequipRelicSlot}
            onHoverLine={setHoveredLine}
          />

          <DefenseStatsStrip
            profile={profile}
            areaLevel={areaLevel}
            inspectedLine={inspectedLine}
          />
        </div>
      </div>

      {/* DEFENSE CARGO */}
      <DefenseCargoPanel
        readOnly={readOnly}
        cargoTab={cargoTab}
        onChangeCargoTab={setCargoTab}
        cubeCargo={cubeCargo}
        relicCargo={relicCargo}
        profile={profile}
        selectedCubeId={selectedCubeId}
        selectedRelicId={selectedRelicId}
        onCargoCubeClick={handleCargoCubeClick}
        onCargoRelicClick={handleCargoRelicClick}
        onSetDragCube={setDragCube}
        onHoverLine={setHoveredLine}
      />
    </div>
  );
}
