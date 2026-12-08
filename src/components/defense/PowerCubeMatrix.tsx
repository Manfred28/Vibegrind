import { X, Zap } from 'lucide-react';
import { CUBE_TYPE_META } from '../../game/defenseCatalog';
import {
  CompiledDefenseProfile,
  DefenseGridState,
  RARITY_META,
} from '../../game/types';
import { ItemLevelBadge } from '../ItemLevelBadge';
import { DefenseHoveredLine, DragCubePayload, PowerCubeIcon } from './CubeGlyph';

interface PowerCubeMatrixProps {
  readOnly: boolean;
  grid: DefenseGridState;
  profile: CompiledDefenseProfile;
  selectedCell: number | null;
  selectedCubeId: string | null;
  linkedHighlightSet: Set<number>;
  tutorialHighlightCellIndex?: number | null;
  tutorialHighlightLabel?: string;
  onCellClick: (index: number) => void;
  onDropOnCell: (targetIdx: number) => void;
  onSetDragCube: (payload: DragCubePayload) => void;
  onQuickEquipCube: (cubeId: string) => void;
  onUnequipCubeCell: (cellIndex: number) => void;
  onClearSelection: () => void;
  onHoverCell: (index: number | null) => void;
  onHoverLine: (line: DefenseHoveredLine | null) => void;
}

export function PowerCubeMatrix({
  readOnly,
  grid,
  profile,
  selectedCell,
  selectedCubeId,
  linkedHighlightSet,
  tutorialHighlightCellIndex = null,
  tutorialHighlightLabel = 'Place here',
  onCellClick,
  onDropOnCell,
  onSetDragCube,
  onQuickEquipCube,
  onUnequipCubeCell,
  onClearSelection,
  onHoverCell,
  onHoverLine,
}: PowerCubeMatrixProps) {
  return (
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
              <span
                className={`flex items-center gap-1 font-semibold ${
                  profile.activeSynergyCount > 0 ? 'text-cyan-300' : 'text-[#9AA5B8]'
                }`}
              >
                <Zap
                  className={`w-3 h-3 ${
                    profile.activeSynergyCount > 0
                      ? 'fill-cyan-300 text-cyan-300'
                      : 'text-[#64748B]'
                  }`}
                />
                {profile.activeSynergyCount}/{profile.totalSynergyCubes} active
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
                  onClearSelection();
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
                  onClearSelection();
                }}
                className="min-h-[34px] px-2.5 py-1 rounded-md bg-rose-950/70 border border-rose-500/50 text-rose-200 font-semibold cursor-pointer whitespace-nowrap"
              >
                Remove
              </button>
            )}
            <button
              type="button"
              onClick={onClearSelection}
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
          const isTutorialTarget = !readOnly && tutorialHighlightCellIndex === idx;
          const cubeMeta = cube ? CUBE_TYPE_META[cube.cubeType] : null;
          const rarityMeta = cube ? RARITY_META[cube.rarity] : null;

          const cellStyle = isTutorialTarget
            ? 'bg-emerald-950/45 border-emerald-400 ring-2 ring-emerald-400/85 shadow-[0_0_18px_rgba(52,211,153,0.45)] cursor-pointer'
            : isSelected
              ? 'bg-[#1F283A] border-[#F5B041] ring-1 ring-[#F5B041] cursor-pointer'
              : isValidTarget
                ? 'bg-[#192335] border-[#D4A048] cursor-pointer'
                : isSynergyActive
                  ? 'bg-cyan-950/40 border-cyan-400 ring-2 ring-cyan-400/75 shadow-[0_0_16px_rgba(34,211,238,0.38)] cursor-pointer'
                  : isLinkedNeighbor
                    ? `${cubeMeta ? cubeMeta.bgClass : 'bg-[#151D2C]'} border-cyan-300/80 ring-1 ring-cyan-300/45 cursor-pointer`
                    : cube && rarityMeta
                      ? `${cubeMeta!.bgClass} ${rarityMeta.borderClass} hover:border-[#F5B041]/80 cursor-pointer`
                      : 'bg-[#0E131D] border-dashed border-[#2C3547] hover:border-[#D4A048]/55 cursor-pointer';

          return (
            <div
              key={idx}
              data-tutorial-target={isTutorialTarget ? 'defense-tutorial-active' : undefined}
              draggable={!readOnly && Boolean(cube)}
              onDragStart={() => onSetDragCube({ source: 'cell', index: idx })}
              onDragOver={(e) => {
                if (!readOnly) e.preventDefault();
              }}
              onDrop={() => onDropOnCell(idx)}
              onClick={() => onCellClick(idx)}
              onMouseEnter={() => {
                onHoverCell(idx);
                if (cube && rarityMeta) {
                  if (cube.synergy) {
                    const statusPrefix = isSynergyActive ? 'Active · ' : '';
                    onHoverLine({
                      title: `${cube.name} · iLvl ${cube.itemLevel} (${rarityMeta.label})`,
                      detail: `${statusPrefix}${cube.synergy.conditionText} → ${cube.synergy.bonusText}${cube.affixLabel ? ` · ${cube.affixLabel}` : ''}`,
                      accent: isSynergyActive ? 'gold' : 'muted',
                    });
                  } else {
                    onHoverLine({
                      title: `${cube.name} · iLvl ${cube.itemLevel} (${rarityMeta.label})`,
                      detail: `Plain +25% · ${cube.summary}${cube.affixLabel ? ` · ${cube.affixLabel}` : ''}`,
                      accent: 'emerald',
                    });
                  }
                }
              }}
              onMouseLeave={() => {
                onHoverCell(null);
                onHoverLine(null);
              }}
              onContextMenu={(e) => {
                if (!readOnly && cube) {
                  e.preventDefault();
                  onUnequipCubeCell(idx);
                }
              }}
              className={`relative min-h-[88px] sm:min-h-[92px] p-1.5 sm:p-2.5 rounded-lg border flex flex-col justify-between transition-all ${cellStyle}`}
            >
              {isTutorialTarget && (
                <span className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 px-2 py-0.5 rounded bg-emerald-400 text-[#071318] text-[9px] font-mono-tabular font-bold uppercase tracking-wide whitespace-nowrap shadow-md">
                  {tutorialHighlightLabel}
                </span>
              )}

              <div className="flex items-center justify-between gap-0.5 sm:gap-1 text-[9.5px] sm:text-[10px] font-mono-tabular">
                <span
                  className={`font-semibold flex items-center gap-1 min-w-0 ${
                    isSynergyActive
                      ? 'text-cyan-200'
                      : cubeMeta
                        ? cubeMeta.textClass
                        : 'text-[#475569]'
                  }`}
                >
                  {isSynergyActive && (
                    <Zap className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-cyan-300 text-cyan-300 shrink-0" />
                  )}
                  {cube ? (
                    <>
                      <span className="truncate">{cube.shortCode}</span>
                      <span className="hidden sm:inline-flex">
                        <ItemLevelBadge level={cube.itemLevel} size="xs" />
                      </span>
                    </>
                  ) : (
                    `#${idx + 1}`
                  )}
                </span>
                <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                  {isSynergyActive && (
                    <span className="px-1 py-0.2 rounded bg-cyan-400/20 border border-cyan-300/60 text-[8px] sm:text-[8.5px] font-bold tracking-wide text-cyan-200 uppercase">
                      ON
                    </span>
                  )}
                  {cube && !readOnly && (
                    <button
                      type="button"
                      aria-label={`Remove cube ${idx + 1}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUnequipCubeCell(idx);
                        if (selectedCell === idx) onClearSelection();
                      }}
                      className="p-0.5 text-[#64748B] hover:text-rose-300 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {cube && rarityMeta ? (
                <div className="my-1 flex items-center gap-1.5 sm:gap-2">
                  <div className="shrink-0">
                    <PowerCubeIcon
                      type={cube.cubeType}
                      size={grid.cols >= 4 ? 26 : 32}
                      activeSynergy={isSynergyActive}
                    />
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`text-xs sm:text-sm font-mono-tabular font-bold leading-tight ${
                        isSynergyActive ? 'text-cyan-200' : 'text-[#F4EFE6]'
                      }`}
                    >
                      +{Math.round(cube.primaryValue * mult)}
                    </div>
                    <div className="flex items-center gap-1 min-w-0">
                      <span className={`text-[9.5px] sm:text-[10px] font-medium truncate ${rarityMeta.textClass}`}>
                        {rarityMeta.label}
                      </span>
                      <span className="sm:hidden shrink-0 font-mono-tabular text-[8.5px] font-semibold text-[#D8CFC0] bg-[#0B111E]/90 border border-[#334155]/80 rounded px-1 leading-tight">
                        L{cube.itemLevel}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  className={`my-auto text-center text-[11px] ${
                    isTutorialTarget ? 'text-emerald-200 font-semibold' : 'text-[#475569]'
                  }`}
                >
                  {isTutorialTarget ? 'Click to Slot' : 'Empty'}
                </div>
              )}

              <div className="text-[10px] font-mono-tabular leading-tight break-words">
                {cube ? (
                  isSynergyActive ? (
                    <span className="text-cyan-300 font-semibold">
                      {cube.synergy!.shortHint} → +{Math.round((mult - 1) * 100)}%
                    </span>
                  ) : isSynergyInactive ? (
                    <span className="text-[#9AA5B8]">
                      {cube.synergy!.shortHint} → {cube.synergy!.bonusText}
                    </span>
                  ) : cube.affixLabel ? (
                    <span className="text-emerald-300">Plain +25% · {cube.affixLabel}</span>
                  ) : (
                    <span className="text-[#9AA5B8]">Plain +25%</span>
                  )
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
