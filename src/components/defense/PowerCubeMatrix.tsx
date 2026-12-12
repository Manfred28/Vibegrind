import { X, Zap } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { CUBE_TYPE_META } from '../../game/defenseCatalog';
import {
  CompiledDefenseProfile,
  DefenseGridState,
  PowerCubeType,
  RARITY_META,
} from '../../game/types';
import { HANGAR_ASSETS } from '../hangar/hangarAssets';
import { ItemRarityBadge } from '../ItemRarityBadge';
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
  footerSlot?: ReactNode;
}

/**
 * Pillar-matched mechanical socket styles:
 * Blue is strictly reserved for Shields; Armor = amber, Evasion = emerald, Hull = crimson.
 * Active synergies add a warm brass-gold glow instead of turning everything cyan.
 */
const PILLAR_SOCKET_STYLES: Record<
  PowerCubeType,
  {
    base: string;
    activeGlow: string;
    valueText: string;
  }
> = {
  armor: {
    base: 'bg-[#1D140B]/92 border-amber-500/80 hover:border-amber-300',
    activeGlow:
      'ring-1 ring-[#F5C563]/85 shadow-[inset_0_0_16px_rgba(245,158,11,0.22),0_0_14px_rgba(245,197,99,0.28)]',
    valueText: 'text-amber-200',
  },
  evasion: {
    base: 'bg-[#0C1C16]/92 border-emerald-400/80 hover:border-emerald-200',
    activeGlow:
      'ring-1 ring-[#F5C563]/85 shadow-[inset_0_0_16px_rgba(52,211,153,0.22),0_0_14px_rgba(245,197,99,0.28)]',
    valueText: 'text-emerald-200',
  },
  shield: {
    base: 'bg-[#0C1826]/92 border-sky-400/85 hover:border-sky-200',
    activeGlow:
      'ring-1 ring-[#F5C563]/85 shadow-[inset_0_0_16px_rgba(56,189,248,0.24),0_0_14px_rgba(245,197,99,0.28)]',
    valueText: 'text-sky-200',
  },
  hull: {
    base: 'bg-[#220F15]/92 border-rose-400/80 hover:border-rose-200',
    activeGlow:
      'ring-1 ring-[#F5C563]/85 shadow-[inset_0_0_16px_rgba(251,113,133,0.22),0_0_14px_rgba(245,197,99,0.28)]',
    valueText: 'text-rose-200',
  },
};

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
  footerSlot,
}: PowerCubeMatrixProps) {
  const [planeCutawayFailed, setPlaneCutawayFailed] = useState(false);

  return (
    <section className="space-y-2.5">
      {/* Selection Action Bar */}
      {!readOnly && (selectedCubeId || selectedCell !== null) && (
        <div className="px-3.5 py-2 rounded-xl bg-[#241B11]/95 border border-[#F5B041]/70 flex flex-wrap items-center justify-between gap-2 text-xs shadow-md">
          <span className="text-[#F8EEDB] font-medium">
            {selectedCubeId
              ? 'Click any mechanical bay inside the fuselage core to bolt this cube'
              : `Core bay #${(selectedCell ?? 0) + 1} selected — click another bay to swap`}
          </span>
          <div className="flex items-center gap-2">
            {selectedCubeId && (
              <button
                type="button"
                onClick={() => {
                  onQuickEquipCube(selectedCubeId);
                  onClearSelection();
                }}
                className="wh-btn-brass min-h-[38px] sm:min-h-[32px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Quick Bolt
              </button>
            )}
            {selectedCell !== null && grid.cells[selectedCell] && (
              <button
                type="button"
                onClick={() => {
                  onUnequipCubeCell(selectedCell);
                  onClearSelection();
                }}
                className="wh-btn-crimson min-h-[38px] sm:min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Unbolt
              </button>
            )}
            <button
              type="button"
              onClick={onClearSelection}
              className="wh-btn-steel min-h-[38px] sm:min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================
          CENTERPIECE: OVERHEAD PAINTED BIPLANE WITH OPEN CORE MECHANISM
         =================================================================== */}
      <div className="relative rounded-2xl border border-[#A67C3E]/55 bg-[#120E0B] shadow-[0_14px_34px_rgba(0,0,0,0.7)] overflow-hidden">
        {/* Overhead Painted Biplane Cutaway Illustration */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {!planeCutawayFailed ? (
            <img
              src={HANGAR_ASSETS.planeDefenseCutaway}
              alt="Overhead view of Barnaby's red-and-brass biplane with its center fuselage defense core hatch opened"
              referrerPolicy="no-referrer"
              onError={() => setPlaneCutawayFailed(true)}
              className="w-full h-full object-cover object-center scale-[1.06] opacity-92"
            />
          ) : (
            <div
              className="w-full h-full"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 45%, rgba(153, 27, 27, 0.35), rgba(18, 14, 11, 0.96) 72%)',
              }}
            />
          )}

          {/* Soft vignette keeping the red wings, brass gauges & spinning prop vivid while anchoring header/footer text */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#0D0A08]/80 via-[#0E0B09]/18 to-[#0A0B0F]/94"
          />
        </div>

        {/* Top Engraved Header Overlay */}
        <div className="relative z-10 px-4 sm:px-5 pt-3 pb-1 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-sm sm:text-base font-bold text-[#FAF2E2] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
              Airframe Defense Core ({grid.rows}×{grid.cols})
            </h3>
            <p className="text-[11px] text-[#DECFAF] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              Bolt Power Cubes into the fuselage chassis · Match neighbors to ignite golden synergies
            </p>
          </div>

          <div className="flex items-center gap-2.5 text-xs font-mono-tabular text-[#EFE5D1] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
            <span>
              {profile.slottedCubeCount}/{grid.rows * grid.cols} bolted
            </span>
            {profile.totalSynergyCubes > 0 && (
              <>
                <span aria-hidden="true" className="text-[#8B7351]">·</span>
                <span
                  className={`flex items-center gap-1 font-semibold ${
                    profile.activeSynergyCount > 0
                      ? 'text-[#FDE047]'
                      : 'text-[#C2B39C]'
                  }`}
                >
                  <Zap
                    className={`w-3 h-3 ${
                      profile.activeSynergyCount > 0
                        ? 'fill-[#FDE047] text-[#FDE047]'
                        : 'text-[#8B7960]'
                    }`}
                  />
                  {profile.activeSynergyCount}/{profile.totalSynergyCubes} active
                </span>
              </>
            )}
          </div>
        </div>

        {/* Compact Inline Synergy Onboarding Guide whenever bays are still open/unbolted */}
        {profile.slottedCubeCount < grid.rows * grid.cols && (
          <div className="relative z-10 mx-4 sm:mx-5 mt-1.5 px-3 py-2 rounded-lg bg-[#14100B]/88 border border-[#D4A048]/40 backdrop-blur-[2px] flex items-start gap-2 text-[11px] leading-snug text-[#E8DEC9] shadow-md shadow-black/40">
            <Zap className="w-3.5 h-3.5 mt-0.5 shrink-0 fill-[#F5C563] text-[#F5C563]" />
            <div className="min-w-0">
              <strong className="text-[#FDE047] font-semibold">
                How Synergies Work:
              </strong>{' '}
              Place cubes beside matching neighbors (↑ ↓ ← →) or in their favored bay (like Center or Corner) to ignite golden synergies for{' '}
              <strong className="text-emerald-300 font-mono-tabular">+32%–45% bonus stats</strong>{' '}
              &amp; extra perks.{' '}
              <span className="text-[#C8B99F]">
                Plain cubes always grant +25% in any bay.
              </span>
            </div>
          </div>
        )}

        {/* CENTERED COMPACT MECHANICAL CORE BAY NESTLED INSIDE THE PLANE'S FUSELAGE */}
        <div className="relative z-10 px-3 sm:px-6 py-4 sm:py-6 flex justify-center">
          <div
            className={`w-full ${
              grid.cols >= 4 ? 'max-w-[420px]' : 'max-w-[348px] sm:max-w-[376px]'
            } p-2 sm:p-2.5 rounded-xl bg-[#0D0A08]/80 border-2 border-[#B3863F]/80 shadow-[0_12px_28px_rgba(0,0,0,0.8),inset_0_3px_14px_rgba(0,0,0,0.9)] backdrop-blur-[1px]`}
          >
            <div
              className="grid gap-1.5 sm:gap-2"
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
                const isSynergyActive = Boolean(
                  synStatus?.hasSynergy && synStatus.active
                );
                const isSynergyInactive = Boolean(
                  synStatus?.hasSynergy && !synStatus.active
                );
                const isLinkedNeighbor = linkedHighlightSet.has(idx);
                const isTutorialTarget =
                  !readOnly && tutorialHighlightCellIndex === idx;
                const cubeMeta = cube ? CUBE_TYPE_META[cube.cubeType] : null;
                const pillarStyle = cube ? PILLAR_SOCKET_STYLES[cube.cubeType] : null;
                const rarityMeta = cube ? RARITY_META[cube.rarity] : null;

                const isPrismConduit = cube?.mythicAspectId === 'prism_conduit';
                const cellStyle = isTutorialTarget
                  ? 'bg-emerald-950/75 border-emerald-400 ring-2 ring-emerald-400/90 shadow-[0_0_16px_rgba(52,211,153,0.5)] cursor-pointer'
                  : isSelected
                    ? 'bg-[#2C2012]/95 border-[#FDE047] ring-2 ring-[#F5B041] cursor-pointer'
                    : isValidTarget
                      ? 'bg-[#21180E]/90 border-[#D4A048] cursor-pointer'
                      : isPrismConduit
                        ? `bg-[#0B201A]/94 border-emerald-400/90 hover:border-emerald-200 ring-1 ring-emerald-400/60 shadow-[inset_0_0_18px_rgba(52,211,153,0.24),0_0_14px_rgba(52,211,153,0.28)] cursor-pointer`
                        : cube && pillarStyle
                          ? `${pillarStyle.base} ${
                              isSynergyActive
                                ? pillarStyle.activeGlow
                                : isLinkedNeighbor
                                  ? 'ring-1 ring-[#F5C563]/75'
                                  : ''
                            } cursor-pointer`
                          : 'bg-[#120F0C]/82 border-dashed border-[#785E3A]/60 hover:border-[#D4A048]/80 cursor-pointer';

                return (
                  <div
                    key={idx}
                    data-tutorial-target={
                      isTutorialTarget ? 'defense-tutorial-active' : undefined
                    }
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
                        if (isPrismConduit) {
                          const ampPct = Math.round((cube.prismAdjacentSynergyAmp ?? 0.6) * 100);
                          onHoverLine({
                            title: `${cube.name} · iLvl ${cube.itemLevel} (${rarityMeta.label} · Limit 1)`,
                            detail: `0 Base Stats · Wildcard All-4 Pillars · +${ampPct}% Adjacent Active Synergies (respects caps)`,
                            accent: 'emerald',
                          });
                        } else if (cube.synergy) {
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
                    className={`group relative min-h-[86px] sm:min-h-[96px] p-1.5 sm:p-2 rounded-lg border-[2px] flex flex-col justify-between transition-all ${cellStyle}`}
                  >
                    {isTutorialTarget && (
                      <span className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 px-1.5 py-0.5 rounded bg-emerald-400 text-[#071318] text-[8.5px] font-mono-tabular font-bold uppercase tracking-wide whitespace-nowrap shadow-md">
                        {tutorialHighlightLabel}
                      </span>
                    )}

                    {/* Top Row: Pillar Tag + Level + Golden Synergy Spark / Remove */}
                    <div
                      className={`flex items-center justify-between gap-0.5 font-mono-tabular leading-none ${
                        grid.cols >= 4 ? 'text-[8.5px] sm:text-[9px]' : 'text-[9.5px]'
                      }`}
                    >
                      <span
                        className={`min-w-0 font-bold flex items-center gap-0.5 truncate ${
                          isPrismConduit
                            ? 'text-emerald-300'
                            : cubeMeta
                              ? cubeMeta.textClass
                              : 'text-[#73644F]'
                        }`}
                      >
                        {cube ? (
                          <>
                            <span className="shrink-0">{cube.shortCode}</span>
                            <span className="text-[8px] text-[#BFB39D] font-normal truncate">
                              L{cube.itemLevel}
                            </span>
                          </>
                        ) : (
                          `#${idx + 1}`
                        )}
                      </span>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {isSynergyActive && (
                          <span
                            title="Synergy Active"
                            className="inline-flex items-center text-[#FDE047]"
                          >
                            <Zap className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-[#FDE047] text-[#FDE047]" />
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
                            className={`min-w-[28px] min-h-[28px] -mt-1.5 -mr-1.5 sm:mt-0 sm:mr-0 inline-flex items-center justify-center rounded-md text-[#B8A88F] hover:text-rose-300 opacity-85 group-hover:opacity-100 cursor-pointer ${
                              grid.cols >= 4
                                ? 'sm:min-w-[18px] sm:min-h-[18px]'
                                : 'sm:min-w-[22px] sm:min-h-[22px]'
                            }`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Center Cube Isometric Asset + Bold Value */}
                    {cube && pillarStyle ? (
                      <div className="my-1 flex items-center justify-center gap-1.5">
                        <PowerCubeIcon
                          type={cube.cubeType}
                          size={grid.cols >= 4 ? 26 : 32}
                          activeSynergy={isSynergyActive || isPrismConduit}
                        />
                        <div className="min-w-0 leading-tight">
                          {isPrismConduit ? (
                            <>
                              <div className="text-[11px] sm:text-xs font-mono-tabular font-bold text-emerald-200">
                                0 Base
                              </div>
                              <div className="text-[8.5px] font-mono-tabular font-bold text-emerald-300">
                                +{Math.round((cube.prismAdjacentSynergyAmp ?? 0.6) * 100)}% Adj
                              </div>
                            </>
                          ) : (
                            <>
                              <div
                                className={`text-xs sm:text-sm font-mono-tabular font-bold ${pillarStyle.valueText}`}
                              >
                                +{Math.round(cube.primaryValue * mult)}
                              </div>
                              {isSynergyActive ? (
                                <div className="text-[8.5px] font-mono-tabular font-bold text-[#FDE047]">
                                  +{Math.round((mult - 1) * 100)}%
                                </div>
                              ) : !cube.synergy ? (
                                <div className="text-[8.5px] font-mono-tabular text-[#B8AB96]">
                                  +25%
                                </div>
                              ) : null}
                            </>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div
                        className={`my-auto text-center text-[10px] font-mono-tabular ${
                          isTutorialTarget
                            ? 'text-emerald-200 font-semibold'
                            : 'text-[#8C7B63]'
                        }`}
                      >
                        {isTutorialTarget ? 'Bolt' : 'Empty'}
                      </div>
                    )}

                    {/* Bottom Rarity Badge + Compact Rule Text */}
                    {cube ? (
                      <div className="flex flex-col items-center gap-0.5">
                        <ItemRarityBadge
                          rarity={cube.rarity}
                          size="2xs"
                          variant="short"
                        />
                        <div className="w-full text-[8.5px] sm:text-[9px] font-mono-tabular leading-tight truncate text-center">
                          {isPrismConduit ? (
                            <span className="text-emerald-300 font-semibold">
                              All-4 · Limit 1
                            </span>
                          ) : isSynergyActive ? (
                            <span className="text-[#F5D27B] font-semibold">
                              {cube.synergy!.shortHint}
                            </span>
                          ) : isSynergyInactive ? (
                            <span className="text-[#A89B86]">
                              {cube.synergy!.shortHint}
                            </span>
                          ) : (
                            <span className="text-[#A89B86]">Plain Core</span>
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Integrated Airframe Gauges Footer */}
        {footerSlot && (
          <div className="relative z-10 border-t border-[#D4A048]/25 bg-gradient-to-t from-[#090B0F]/96 via-[#0D0D0D]/90 to-[#0E0C0A]/78">
            {footerSlot}
          </div>
        )}
      </div>
    </section>
  );
}
