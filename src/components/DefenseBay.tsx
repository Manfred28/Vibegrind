import { useEffect, useState } from 'react';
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
  if (cube.mythicAspectId === 'prism_conduit') {
    return {
      title: `${cube.name} · iLvl ${cube.itemLevel} (${rarityLabel} · Limit 1)`,
      detail: `0 Base Stats · Wildcard All-4 Pillars · +60% Adjacent Active Synergies (respects caps)`,
      accent: 'emerald',
    };
  }
  if (cube.synergy) {
    const statusPrefix = isSynergyActive ? 'Active · ' : '';
    return {
      title: `${cube.name} · iLvl ${cube.itemLevel} (${rarityLabel})`,
      detail: `${statusPrefix}${cube.synergy.conditionText} → ${cube.synergy.bonusText}${cube.affixLabel ? ` · ${cube.affixLabel}` : ''}`,
      accent: isSynergyActive ? 'gold' : 'muted',
    };
  }
  return {
    title: `${cube.name} · iLvl ${cube.itemLevel} (${rarityLabel})`,
    detail: `Plain +25% · ${cube.summary}${cube.affixLabel ? ` · ${cube.affixLabel}` : ''}`,
    accent: 'emerald',
  };
}

interface DefenseBayProps {
  readOnly: boolean;
  areaLevel: number;
  grid: DefenseGridState;
  cubeCargo: PowerCubeItem[];
  equippedRelics: Array<DefensiveRelicItem | null>;
  relicCargo: DefensiveRelicItem[];
  solarSeals?: number;
  eternalLightUnlocked?: boolean;
  profile: CompiledDefenseProfile;
  onAssignCubeCell: (cellIndex: number, cubeId: string) => void;
  onSwapCubeCells: (fromIndex: number, toIndex: number) => void;
  onUnequipCubeCell: (cellIndex: number) => void;
  onQuickEquipCube: (cubeId: string) => void;
  onToggleCubeLock?: (cubeId: string) => void;
  onScrapCube?: (cubeId: string) => void;
  onAssignRelicSlot: (slotIndex: number, relicId: string) => void;
  onUnequipRelicSlot: (slotIndex: number) => void;
  onQuickEquipRelic: (relicId: string) => void;
  onToggleRelicLock?: (relicId: string) => void;
  onSalvageRelicForSeals?: (relicId: string) => void;
  onOpenForgeForRelic?: (relicId: string) => void;
  showDefenseTutorial?: boolean;
  onTutorialStepChange?: (hasSelectedCube: boolean) => void;
  showExtraDetails?: boolean;
}

export function DefenseBay({
  readOnly,
  areaLevel,
  grid,
  cubeCargo,
  equippedRelics,
  relicCargo,
  solarSeals = 0,
  eternalLightUnlocked = false,
  profile,
  onAssignCubeCell,
  onSwapCubeCells,
  onUnequipCubeCell,
  onQuickEquipCube,
  onToggleCubeLock,
  onScrapCube,
  onAssignRelicSlot,
  onUnequipRelicSlot,
  onToggleRelicLock,
  onSalvageRelicForSeals,
  onOpenForgeForRelic,
  showDefenseTutorial = false,
  onTutorialStepChange,
  showExtraDetails = false,
}: DefenseBayProps) {
  const [cargoTab, setCargoTab] = useState<DefenseCargoTab>('all');
  const [selectedCell, setSelectedCell] = useState<number | null>(null);
  const [selectedCubeId, setSelectedCubeId] = useState<string | null>(null);
  const [hoveredCellIndex, setHoveredCellIndex] = useState<number | null>(null);
  const [hoveredLine, setHoveredLine] = useState<DefenseHoveredLine | null>(null);
  const [pinnedLine, setPinnedLine] = useState<DefenseHoveredLine | null>(null);
  const [dragCube, setDragCube] = useState<DragCubePayload>(null);

  useEffect(() => {
    onTutorialStepChange?.(selectedCubeId !== null);
  }, [onTutorialStepChange, selectedCubeId]);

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

  const handleScrapCube = (cubeId: string) => {
    if (selectedCubeId === cubeId) {
      setSelectedCubeId(null);
    }
    onScrapCube?.(cubeId);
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
    return null;
  })();

  const inspectedLine = hoveredLine ?? selectedInspectLine ?? pinnedLine;

  let tutorialHighlightCubeId: string | null = null;
  let tutorialHighlightCubeLabel = 'Click to select';
  let tutorialHighlightCellIndex: number | null = null;
  let tutorialHighlightCellLabel = 'Place here';

  if (showDefenseTutorial && !readOnly && cubeCargo.length > 0) {
    const centerIdx = Math.floor((grid.rows * grid.cols) / 2);
    const centerCubeInCargo = cubeCargo.find(
      (c) => c.synergy?.id === 'bulkhead_core' || c.name.toLowerCase().includes('bulkhead')
    );
    const targetCube =
      (!grid.cells[centerIdx] && centerCubeInCargo) || cubeCargo[0];

    if (!selectedCubeId) {
      tutorialHighlightCubeId = targetCube.id;
      tutorialHighlightCubeLabel =
        targetCube === centerCubeInCargo ? '1. Click Bulkhead' : 'Click Cube';
    } else {
      const selectedCubeObj = cubeCargo.find((c) => c.id === selectedCubeId);
      const wantsCenter =
        selectedCubeObj?.synergy?.id === 'bulkhead_core' ||
        selectedCubeObj?.name.toLowerCase().includes('bulkhead');
      if (wantsCenter && !grid.cells[centerIdx]) {
        tutorialHighlightCellIndex = centerIdx;
        tutorialHighlightCellLabel = '2. Place Center';
      } else {
        const occupiedIdx = grid.cells.findIndex((c) => c !== null);
        let adjEmpty: number | null = null;
        if (occupiedIdx >= 0) {
          const r = Math.floor(occupiedIdx / grid.cols);
          const c = occupiedIdx % grid.cols;
          const neighbors = [
            [r, c + 1],
            [r, c - 1],
            [r - 1, c],
            [r + 1, c],
          ];
          for (const [nr, nc] of neighbors) {
            if (nr >= 0 && nr < grid.rows && nc >= 0 && nc < grid.cols) {
              const ni = nr * grid.cols + nc;
              if (!grid.cells[ni]) {
                adjEmpty = ni;
                break;
              }
            }
          }
        }
        const fallbackEmpty = grid.cells.findIndex((c) => c === null);
        tutorialHighlightCellIndex = adjEmpty ?? (fallbackEmpty >= 0 ? fallbackEmpty : null);
        tutorialHighlightCellLabel = adjEmpty !== null ? 'Place Beside' : 'Place Here';
      }
    }
  }

  return (
    <div className="space-y-4">
      {/* FULL-WIDTH BIPLANE CUTAWAY HERO + INTEGRATED AIRFRAME GAUGES */}
      <PowerCubeMatrix
        readOnly={readOnly}
        grid={grid}
        profile={profile}
        selectedCell={selectedCell}
        selectedCubeId={selectedCubeId}
        linkedHighlightSet={linkedHighlightSet}
        tutorialHighlightCellIndex={tutorialHighlightCellIndex}
        tutorialHighlightLabel={tutorialHighlightCellLabel}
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
        footerSlot={
          <DefenseStatsStrip
            profile={profile}
            areaLevel={areaLevel}
            inspectedLine={inspectedLine}
            showExtraDetails={showExtraDetails}
          />
        }
      />

      {/* 1-SLOT KEYSTONE RELIC SOCKET & VAULT (ENDGAME) */}
      {(eternalLightUnlocked ||
        equippedRelics.some(Boolean) ||
        relicCargo.length > 0 ||
        solarSeals > 0) && (
        <RelicRackPanel
          readOnly={readOnly}
          equippedRelics={equippedRelics}
          relicCargo={relicCargo}
          solarSeals={solarSeals}
          profile={profile}
          onAssignRelicSlot={onAssignRelicSlot}
          onUnequipRelicSlot={onUnequipRelicSlot}
          onToggleRelicLock={onToggleRelicLock}
          onSalvageRelicForSeals={onSalvageRelicForSeals}
          onOpenForgeForRelic={onOpenForgeForRelic}
          onHoverLine={setHoveredLine}
        />
      )}

      {/* STENCILED WOODEN SUPPLY CRATES FOR SPARE POWER CUBES */}
      <DefenseCargoPanel
        readOnly={readOnly}
        cargoTab={cargoTab}
        onChangeCargoTab={setCargoTab}
        cubeCargo={cubeCargo}
        selectedCubeId={selectedCubeId}
        tutorialHighlightCubeId={tutorialHighlightCubeId}
        tutorialHighlightLabel={tutorialHighlightCubeLabel}
        onCargoCubeClick={handleCargoCubeClick}
        onToggleCubeLock={onToggleCubeLock}
        onScrapCube={onScrapCube ? handleScrapCube : undefined}
        onSetDragCube={setDragCube}
        onHoverLine={setHoveredLine}
      />
    </div>
  );
}
