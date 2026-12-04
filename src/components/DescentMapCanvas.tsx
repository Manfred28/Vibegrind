import {
  CheckCircle2,
  Compass,
  Crown,
  Lock,
  Play,
} from 'lucide-react';
import { useState } from 'react';
import {
  ActConfig,
  formatDevStageHoverLines,
  getActConfig,
  isStageUnlocked,
  StageConfig,
} from '../game/campaign';
import {
  CastPlan,
  CompiledDefenseProfile,
  WeaponItem,
} from '../game/types';
import {
  DescentLaunchBar,
  DescentMobileStageGrid,
} from './campaign/DescentLaunchBar';
import {
  buildCurvedSegment,
  DESCENT_MAP_IMAGE_URL,
  type Point,
  STRATA_LAYOUTS,
  type StratumLayout,
  toSvgX,
  toSvgY,
} from './campaign/descentMapLayout';
import { ITEM_ICON_META, ItemTypeIcon } from './ItemTypeIcon';

interface DescentMapCanvasProps {
  highestUnlockedAct: number;
  clearedStageIds: string[];
  selectedAct: number;
  selectedStage: StageConfig;
  equippedWeapon: WeaponItem;
  castPlan: CastPlan;
  defenseProfile: CompiledDefenseProfile;
  showFarmingTip?: boolean;
  devHoverInfo?: boolean;
  onSelectAct: (actNumber: number) => void;
  onSelectStage: (stageId: string) => void;
  onLaunchStage: (stage: StageConfig) => void;
}

export function DescentMapCanvas({
  highestUnlockedAct,
  clearedStageIds,
  selectedAct,
  selectedStage,
  equippedWeapon,
  castPlan,
  defenseProfile,
  showFarmingTip = false,
  devHoverInfo = false,
  onSelectAct,
  onSelectStage,
  onLaunchStage,
}: DescentMapCanvasProps) {
  const [hoveredStageId, setHoveredStageId] = useState<string | null>(null);
  const [hoveredActNumber, setHoveredActNumber] = useState<number | null>(null);

  // Supports campaign Acts 1-4 and seamless Endless Cycle II+ (Acts 5-8, etc.)
  const currentCycleIndex = Math.floor((selectedAct - 1) / 4);
  const maxUnlockedCycleIndex = Math.floor((Math.max(4, highestUnlockedAct) - 1) / 4);
  const cycleStartAct = currentCycleIndex * 4 + 1;

  const stratumActs: { layout: StratumLayout; act: ActConfig }[] = STRATA_LAYOUTS.map(
    (layout, idx) => ({
      layout,
      act: getActConfig(cycleStartAct + idx),
    })
  );

  const activeEntry =
    stratumActs.find((entry) => entry.act.actNumber === selectedAct) ?? stratumActs[0];

  const selectedUnlocked = isStageUnlocked(
    selectedStage,
    highestUnlockedAct,
    clearedStageIds
  );
  const selectedCleared = clearedStageIds.includes(selectedStage.id);

  return (
    <div className="flex flex-col gap-2.5">
      {/* Unified Illustrated Parchment Map + Integrated Launch Bar */}
      <div className="relative rounded-xl border border-[#B99252]/55 bg-[#11100E] shadow-2xl shadow-black/75 overflow-hidden">
        {/* Subtle inner antique-brass hairline inset */}
        <div className="pointer-events-none absolute inset-[3px] rounded-[9px] border border-[#DFC088]/16 z-30" />

        {/* Illustrated 4:3 Vertical-Descent Map Surface */}
        <div className="relative w-full aspect-[4/3] bg-[#14110F] overflow-hidden">
          <img
            src={DESCENT_MAP_IMAGE_URL}
            alt="Vertical descent cartography chart showing Twilight Airspace, Cinder Caverns, The Molten Core, and The Ashen Sanctum"
            className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
            draggable={false}
          />

          {/* Subtle dark parchment vignette for crisp marker legibility while keeping artwork vibrant */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 54% 48%, rgba(10, 12, 18, 0.14) 0%, rgba(10, 12, 18, 0.34) 74%, rgba(9, 10, 15, 0.56) 100%)',
            }}
          />

          {/* Top-left compass stamp & descent legend */}
          <div className="pointer-events-none absolute top-2.5 left-3 z-20 hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0E1118]/84 border border-[#C69E5A]/35 text-[10px] font-mono-tabular uppercase tracking-wider text-[#E7D4AF]">
            <Compass className="w-3 h-3 text-[#D4A048]" aria-hidden="true" />
            <span>
              Descent Chart
              {currentCycleIndex > 0 ? ` · Cycle ${currentCycleIndex + 1}` : ' · Sky to Sanctum'}
            </span>
          </div>

          {/* Endless Cycle Switcher (docked top-right on map only once Act 5+ is unlocked) */}
          {maxUnlockedCycleIndex >= 1 && (
            <div className="absolute top-2.5 right-3 z-30 flex items-center gap-1 p-1 rounded-md bg-[#0E1118]/88 border border-[#C69E5A]/45">
              {Array.from({ length: maxUnlockedCycleIndex + 1 }, (_, cIdx) => {
                const startA = cIdx * 4 + 1;
                const endA = startA + 3;
                const isCurrent = cIdx === currentCycleIndex;
                return (
                  <button
                    key={cIdx}
                    type="button"
                    onClick={() => onSelectAct(startA)}
                    className={`px-2 py-0.5 rounded font-mono-tabular text-[10px] font-semibold transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[#D4A048] text-[#0B101B]'
                        : 'text-[#C8BCA6] hover:text-[#F7F1E5] hover:bg-white/10'
                    }`}
                  >
                    {cIdx === 0 ? `Acts 1–4` : `Mk.${cIdx + 1} (${startA}–${endA})`}
                  </button>
                );
              })}
            </div>
          )}

          {/* SVG CARTOGRAPHIC ROUTES (Vertical Act Descent Spine + Local Stage Trails) */}
          <svg
            viewBox="0 0 1000 750"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full z-10"
            aria-hidden="true"
          >
            <defs>
              <marker
                id="descent-arrow-unlocked"
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#E6C37A" />
              </marker>
              <marker
                id="descent-arrow-locked"
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#64748B" />
              </marker>
            </defs>

            {/* Vertical Descent Spine Connecting Act 1 -> Act 2 -> Act 3 -> Act 4 */}
            {stratumActs.slice(0, 3).map((entry, idx) => {
              const nextEntry = stratumActs[idx + 1];
              const nextUnlocked = nextEntry.act.actNumber <= highestUnlockedAct;
              const startX = toSvgX(entry.layout.anchor.x);
              const startY = toSvgY(entry.layout.anchor.y) + 24;
              const endX = toSvgX(nextEntry.layout.anchor.x);
              const endY = toSvgY(nextEntry.layout.anchor.y) - 28;
              const midY = (startY + endY) / 2;
              const ctrlX = (startX + endX) / 2 + (idx % 2 === 0 ? -24 : 24);

              return (
                <g key={`spine-${entry.act.actNumber}`}>
                  <path
                    d={`M ${startX} ${startY} Q ${ctrlX} ${midY} ${endX} ${endY}`}
                    fill="none"
                    stroke="rgba(8, 10, 16, 0.72)"
                    strokeWidth="5.5"
                    strokeLinecap="round"
                  />
                  <path
                    d={`M ${startX} ${startY} Q ${ctrlX} ${midY} ${endX} ${endY}`}
                    fill="none"
                    stroke={nextUnlocked ? '#E6C37A' : 'rgba(148, 163, 184, 0.45)'}
                    strokeWidth={nextUnlocked ? '2.6' : '2'}
                    strokeDasharray="7 6"
                    strokeLinecap="round"
                    markerEnd={
                      nextUnlocked
                        ? 'url(#descent-arrow-unlocked)'
                        : 'url(#descent-arrow-locked)'
                    }
                  />
                </g>
              );
            })}

            {/* Horizontal Local Stage Routes per Stratum */}
            {stratumActs.map(({ layout, act }) => {
              const isSelectedAct = act.actNumber === selectedAct;
              const actUnlocked = act.actNumber <= highestUnlockedAct;
              const points: Point[] = [layout.anchor, ...layout.stages];

              return (
                <g key={`route-${act.actNumber}`}>
                  {points.slice(0, -1).map((fromPt, segIdx) => {
                    const toPt = points[segIdx + 1];
                    const targetStage = act.stages[segIdx];
                    const segUnlocked =
                      actUnlocked &&
                      isStageUnlocked(targetStage, highestUnlockedAct, clearedStageIds);
                    const curveY = segIdx % 2 === 0 ? -12 : 12;
                    const pathD = buildCurvedSegment(fromPt, toPt, curveY);

                    if (!isSelectedAct) {
                      return (
                        <path
                          key={`faint-${act.actNumber}-${segIdx}`}
                          d={pathD}
                          fill="none"
                          stroke={
                            actUnlocked
                              ? layout.strokeSoftHex
                              : 'rgba(148, 163, 184, 0.2)'
                          }
                          strokeWidth="1.6"
                          strokeDasharray="4 6"
                          strokeLinecap="round"
                        />
                      );
                    }

                    return (
                      <g key={`active-${act.actNumber}-${segIdx}`}>
                        <path
                          d={pathD}
                          fill="none"
                          stroke="rgba(8, 10, 16, 0.78)"
                          strokeWidth="5"
                          strokeLinecap="round"
                        />
                        <path
                          d={pathD}
                          fill="none"
                          stroke={
                            segUnlocked
                              ? layout.strokeHex
                              : 'rgba(148, 163, 184, 0.42)'
                          }
                          strokeWidth={segUnlocked ? '2.5' : '1.8'}
                          strokeDasharray={segUnlocked ? '7 5' : '4 6'}
                          strokeLinecap="round"
                        />
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </svg>

          {/* INTERACTIVE ACT ANCHOR POINTS + CLUSTERED STAGE WAYPOINTS */}
          {stratumActs.map(({ layout, act }) => {
            const actUnlocked = act.actNumber <= highestUnlockedAct;
            const isSelectedAct = act.actNumber === selectedAct;
            const isActHovered = hoveredActNumber === act.actNumber;
            const clearedCount = act.stages.filter((s) =>
              clearedStageIds.includes(s.id)
            ).length;

            return (
              <div key={`stratum-${act.actNumber}`}>
                {/* 1 POINT PER ACT: Interactive Brass Landmark Medallion + Hover Drop-Pool Popover */}
                <div
                  style={{
                    left: `${layout.anchor.x}%`,
                    top: `${layout.anchor.y}%`,
                  }}
                  onMouseEnter={() => setHoveredActNumber(act.actNumber)}
                  onMouseLeave={() =>
                    setHoveredActNumber((cur) => (cur === act.actNumber ? null : cur))
                  }
                  className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                    isActHovered ? 'z-40' : 'z-20'
                  }`}
                >
                  <button
                    type="button"
                    disabled={!actUnlocked}
                    onClick={() => onSelectAct(act.actNumber)}
                    onFocus={() => setHoveredActNumber(act.actNumber)}
                    onBlur={() =>
                      setHoveredActNumber((cur) => (cur === act.actNumber ? null : cur))
                    }
                    className={`group flex flex-col items-center focus:outline-none ${
                      actUnlocked ? 'cursor-pointer' : 'cursor-not-allowed'
                    }`}
                  >
                    {/* Circular Brass Cartography Pin */}
                    <div
                      className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full border-2 flex items-center justify-center font-display text-xs sm:text-sm font-bold shadow-lg shadow-black/75 transition-transform duration-150 ${
                        !actUnlocked
                          ? 'bg-[#121620]/92 border-[#475569]/70 text-[#64748B]'
                          : isSelectedAct
                            ? `${layout.medallionActiveClass} scale-105 ring-2 ${layout.ringClass}`
                            : 'bg-[#161923]/92 border-[#C8A15A]/80 text-[#F4EFE6] group-hover:scale-105 group-hover:border-[#F5D28A]'
                      }`}
                    >
                      {!actUnlocked ? (
                        <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      ) : (
                        <span>
                          {currentCycleIndex === 0 ? layout.roman : `A${act.actNumber}`}
                        </span>
                      )}
                    </div>

                    {/* Compact Dark-Parchment Act Nameplate */}
                    <div
                      className={`mt-1 px-2 py-0.5 rounded-md border text-center shadow-md shadow-black/75 transition-colors whitespace-nowrap ${
                        !actUnlocked
                          ? 'bg-[#0C0F17]/88 border-[#2A3346]/80 text-[#7C8AA0]'
                          : isSelectedAct
                            ? `${layout.activeBgClass} ${layout.activeBorderClass} text-[#F7F1E5]`
                            : 'bg-[#0E121B]/90 border-[#B89252]/45 text-[#E7DEC9] group-hover:border-[#E5C17B]'
                      }`}
                    >
                      <div className="text-[10px] sm:text-[11px] font-bold leading-tight flex items-center justify-center gap-1">
                        <span>Act {act.actNumber}</span>
                        <span className="hidden md:inline font-mono-tabular text-[9px] opacity-75">
                          {layout.elevationLabel}
                        </span>
                      </div>
                      <div className="hidden sm:block text-[9px] font-mono-tabular leading-tight opacity-85">
                        {actUnlocked
                          ? `Lv ${act.minAreaLevel}–${act.maxAreaLevel} · ${clearedCount}/4`
                          : 'Locked'}
                      </div>
                    </div>
                  </button>

                  {/* ACT DROP POOL HOVER POPOVER (replaces bulky lower Act Pool card) */}
                  {isActHovered && (
                    <div
                      className={`pointer-events-none hidden sm:block absolute left-full ml-3 w-[290px] rounded-lg bg-[#0A0E17]/97 border border-[#C69E5A]/60 p-3 text-xs shadow-2xl shadow-black/90 ${
                        layout.tierIndex >= 2 ? 'bottom-0' : 'top-0'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-[#222C40]">
                        <span className={`font-display text-sm font-bold ${layout.textAccentClass}`}>
                          {act.name}
                        </span>
                        <span className="font-mono-tabular text-[10px] text-[#9AA5B8] shrink-0">
                          Lv {act.minAreaLevel}–{act.maxAreaLevel}
                        </span>
                      </div>

                      <div className="mt-2 space-y-1.5 text-[11px] leading-snug">
                        <div className="flex items-start gap-1.5">
                          <ItemTypeIcon type="projectile" className="w-3.5 h-3.5 mt-0.5" />
                          <div>
                            <span className="text-[#9AA5B8]">Projectiles: </span>
                            <span className="text-[#E2E8F0]">
                              {act.unlocks.projectiles.length > 0
                                ? act.unlocks.projectiles.join(', ')
                                : 'Full catalog unlocked'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-start gap-1.5">
                          <ItemTypeIcon type="trigger" className="w-3.5 h-3.5 mt-0.5" />
                          <div>
                            <span className="text-[#9AA5B8]">Triggers: </span>
                            <span className="text-sky-300">
                              {act.unlocks.triggers.length > 0
                                ? act.unlocks.triggers.join(', ')
                                : 'All unlocked'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-start gap-1.5">
                          <ItemTypeIcon type="modifier" className="w-3.5 h-3.5 mt-0.5" />
                          <div>
                            <span className="text-[#9AA5B8]">Modifiers: </span>
                            <span className="text-emerald-300">
                              {act.unlocks.modifiers.length > 0
                                ? act.unlocks.modifiers.join(', ')
                                : 'All unlocked'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-start gap-1.5">
                          <ItemTypeIcon type="multicast" className="w-3.5 h-3.5 mt-0.5" />
                          <div>
                            <span className="text-[#9AA5B8]">Multicast: </span>
                            <span className="text-amber-300">
                              {act.unlocks.multicasts.length > 0
                                ? act.unlocks.multicasts.join(', ')
                                : 'Unlocks Act 2'}
                            </span>
                          </div>
                        </div>
                        <div className="pt-1 border-t border-[#1D2536] text-[10px]">
                          <span className="text-[#9AA5B8]">Wave Events: </span>
                          <span className={act.actNumber <= 1 ? 'text-[#9AA5B8]' : 'text-amber-300'}>
                            {act.actNumber <= 1
                              ? 'None in Act 1'
                              : act.unlocks.waveEvents.length > 0
                                ? `+${act.unlocks.waveEvents.join(', ')}`
                                : 'All 5 active'}
                          </span>
                        </div>
                      </div>

                      {devHoverInfo && (
                        <div className="mt-2 pt-1.5 border-t border-sky-400/35 font-mono-tabular text-[10px] text-sky-200/95 space-y-0.5">
                          <div className="uppercase tracking-wider text-[9px] font-bold text-sky-400">
                            Dev Inspector
                          </div>
                          <div>
                            Biome: {act.biomeId} · Steps: Lv{' '}
                            {act.stages.map((s) => s.areaLevel).join('/')}
                          </div>
                          <div>
                            Boss Chase: +{act.stages[3].finaleChaseBonusMin}–
                            {act.stages[3].finaleChaseBonusMax} iLvl (iLvl{' '}
                            {act.stages[3].areaLevel + act.stages[3].finaleChaseBonusMin}–
                            {act.stages[3].areaLevel + act.stages[3].finaleChaseBonusMax})
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* STAGE WAYPOINTS CLOSE TO THIS ACT'S POINT */}
                {act.stages.map((stage, stageIdx) => {
                  const pt = layout.stages[stageIdx];
                  const stageUnlocked =
                    actUnlocked &&
                    isStageUnlocked(stage, highestUnlockedAct, clearedStageIds);
                  const stageCleared = clearedStageIds.includes(stage.id);
                  const isSelectedStage =
                    isSelectedAct && stage.id === selectedStage.id;
                  const highlightFarmingNode =
                    showFarmingTip && stage.id === 'act1-2';
                  const isHovered = hoveredStageId === stage.id;
                  const devLines = devHoverInfo ? formatDevStageHoverLines(stage) : [];

                  // Inactive Acts show compact interactive waypoint tokens so the painted map stays unobstructed
                  if (!isSelectedAct) {
                    return (
                      <div
                        key={stage.id}
                        style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                          isHovered ? 'z-40' : 'z-20'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={!actUnlocked}
                          onClick={() => {
                            if (!actUnlocked) return;
                            onSelectAct(act.actNumber);
                            onSelectStage(stage.id);
                          }}
                          onDoubleClick={() => {
                            if (!stageUnlocked) return;
                            onSelectAct(act.actNumber);
                            onSelectStage(stage.id);
                            onLaunchStage(stage);
                          }}
                          onMouseEnter={() => setHoveredStageId(stage.id)}
                          onMouseLeave={() =>
                            setHoveredStageId((cur) => (cur === stage.id ? null : cur))
                          }
                          className={`group rounded-md border px-1.5 py-0.5 flex items-center gap-1 shadow-md shadow-black/65 transition-all ${
                            !actUnlocked
                              ? 'bg-[#0C1018]/72 border-[#273145]/60 text-[#64748B] cursor-not-allowed'
                              : 'bg-[#0E131D]/84 hover:bg-[#161D2C]/96 border-[#B0894D]/35 hover:border-[#E5C17B] text-[#D8CFC0] hover:text-[#F7F1E5] cursor-pointer'
                          }`}
                        >
                          <span className="font-mono-tabular text-[10px] font-semibold leading-none">
                            {stage.code}
                          </span>
                          {stageCleared ? (
                            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-300 shrink-0" />
                          ) : stage.isBossStage ? (
                            <Crown className="w-2.5 h-2.5 text-rose-300/80 shrink-0" />
                          ) : !stageUnlocked ? (
                            <Lock className="w-2.5 h-2.5 text-[#64748B] shrink-0" />
                          ) : null}
                          <span
                            className={`hidden md:inline-flex items-center text-[10px] leading-none ${
                              actUnlocked
                                ? ITEM_ICON_META[stage.dropBias].colorClass
                                : 'opacity-45'
                            }`}
                          >
                            <span className="font-mono-tabular font-bold mr-0.5">+</span>
                            <ItemTypeIcon
                              type={stage.dropBias}
                              className="w-2.5 h-2.5"
                              inheritColor={!actUnlocked}
                            />
                          </span>
                        </button>

                        {isHovered && (
                          <div
                            className={`pointer-events-none hidden sm:block absolute w-[225px] rounded-lg bg-[#090D16]/96 border border-[#C69E5A]/55 px-2.5 py-2 text-[11px] text-[#E7DEC9] shadow-xl shadow-black/85 leading-snug ${
                              layout.tierIndex === 0 ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
                            } ${
                              stageIdx === 3
                                ? 'right-0'
                                : stageIdx === 0
                                  ? 'left-0'
                                  : 'left-1/2 -translate-x-1/2'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 font-semibold text-[#F7F1E5] mb-1">
                              <span>
                                {stage.code} · {stage.name}
                              </span>
                              <span className="font-mono-tabular text-[10px] text-[#9AA5B8]">
                                Lv {stage.areaLevel}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px]">
                              <ItemTypeIcon
                                type={stage.dropBias}
                                className="w-3.5 h-3.5"
                              />
                              <span className={ITEM_ICON_META[stage.dropBias].colorClass}>
                                {stage.dropBiasDetail}
                              </span>
                            </div>
                            {devHoverInfo && (
                              <div className="mt-1.5 pt-1.5 border-t border-sky-400/35 font-mono-tabular text-[10px] text-sky-200/95 space-y-0.5">
                                <div className="uppercase tracking-wider text-[9px] font-bold text-sky-400">
                                  Dev Inspector
                                </div>
                                {devLines.map((line) => (
                                  <div key={line}>{line}</div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  }

                  // Selected Act: Full Cartographic Stage Plaques (Code + Name + Extra Drop +Icon)
                  return (
                    <div
                      key={stage.id}
                      style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                        isHovered ? 'z-40' : isSelectedStage ? 'z-30' : 'z-20'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectStage(stage.id)}
                        onDoubleClick={() => {
                          if (stageUnlocked) onLaunchStage(stage);
                        }}
                        onMouseEnter={() => setHoveredStageId(stage.id)}
                        onMouseLeave={() =>
                          setHoveredStageId((cur) => (cur === stage.id ? null : cur))
                        }
                        className={`text-left rounded-lg border transition-all duration-150 cursor-pointer shadow-lg shadow-black/75 backdrop-blur-[2px] px-2 py-1 sm:px-2.5 sm:py-1.5 sm:w-[130px] md:w-[144px] ${
                          highlightFarmingNode
                            ? 'bg-[#0C1D2E]/96 border-sky-400 ring-2 ring-sky-400/55'
                            : isSelectedStage
                              ? `${layout.activeBgClass} ${layout.activeBorderClass} ring-2 ${layout.ringClass} scale-[1.03]`
                              : stageUnlocked
                                ? 'bg-[#0E131D]/92 border-[#C29A56]/55 hover:border-[#F0CE86] hover:bg-[#151C2B]/96'
                                : 'bg-[#0C1018]/86 border-[#2A3448] opacity-75 hover:opacity-95'
                        }`}
                      >
                        {/* Top Micro-Row: Stage Code + Status + Extra Drop Shorthand (+Icon) */}
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1 min-w-0">
                            <span
                              className={`font-mono-tabular text-[10px] sm:text-[11px] font-bold leading-none ${
                                isSelectedStage
                                  ? layout.textAccentClass
                                  : 'text-[#C8BCA6]'
                              }`}
                            >
                              {stage.code}
                            </span>
                            {stageCleared ? (
                              <CheckCircle2
                                className="w-3 h-3 text-emerald-300 shrink-0"
                                aria-label="Cleared"
                              />
                            ) : stageUnlocked ? (
                              stage.isBossStage ? (
                                <Crown
                                  className="w-3 h-3 text-rose-300 shrink-0"
                                  aria-label="Boss stage"
                                />
                              ) : (
                                <Play
                                  className={`w-2.5 h-2.5 fill-current shrink-0 ${layout.textAccentClass}`}
                                  aria-label="Ready"
                                />
                              )
                            ) : (
                              <Lock
                                className="w-2.5 h-2.5 text-[#64748B] shrink-0"
                                aria-label="Locked"
                              />
                            )}
                          </div>

                          {/* Extra Drop Bonus Shorthand (+Icon) */}
                          <span
                            className={`inline-flex items-center gap-0.5 font-mono-tabular text-[10px] font-bold leading-none px-1 py-0.5 rounded bg-[#070A10]/75 border border-white/10 ${ITEM_ICON_META[stage.dropBias].colorClass}`}
                          >
                            <span>+</span>
                            <ItemTypeIcon
                              type={stage.dropBias}
                              className="w-3 h-3"
                            />
                          </span>
                        </div>

                        {/* Stage Name (visible sm+, shown in clean mobile strip below on phones) */}
                        <div className="hidden sm:block mt-1 font-display text-[11px] md:text-xs font-bold text-[#F7F1E5] leading-tight truncate">
                          {stage.name}
                        </div>

                        {/* Compact Drop Bonus Label + Lv */}
                        <div className="hidden md:flex items-center justify-between gap-1 mt-0.5 text-[10px] leading-tight">
                          <span
                            className={`truncate font-medium ${ITEM_ICON_META[stage.dropBias].colorClass}`}
                          >
                            {stage.dropBiasLabel}
                          </span>
                          <span className="font-mono-tabular text-[9px] text-[#9AA5B8] shrink-0">
                            Lv{stage.areaLevel}
                          </span>
                        </div>
                      </button>

                      {/* Crisp Stage Hover Tooltip (Brief hint by default + Dev Inspector when toggled ON) */}
                      {isHovered && (
                        <div
                          className={`pointer-events-none hidden sm:block absolute w-[240px] rounded-lg bg-[#090D16]/97 border border-[#C69E5A]/60 px-3 py-2 text-[11px] text-[#E7DEC9] shadow-xl shadow-black/90 leading-snug ${
                            layout.tierIndex === 0
                              ? 'top-full mt-1.5'
                              : 'bottom-full mb-1.5'
                          } ${
                            stageIdx === 3
                              ? 'right-0'
                              : stageIdx === 0
                                ? 'left-0'
                                : 'left-1/2 -translate-x-1/2'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-semibold text-[#F7F1E5] mb-1">
                            <span>
                              {stage.code} · {stage.name}
                            </span>
                            <span className="font-mono-tabular text-[10px] text-[#9AA5B8]">
                              Lv {stage.areaLevel}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <ItemTypeIcon
                              type={stage.dropBias}
                              className="w-3.5 h-3.5"
                            />
                            <span className={ITEM_ICON_META[stage.dropBias].colorClass}>
                              {stage.dropBiasDetail}
                            </span>
                          </div>

                          {devHoverInfo && (
                            <div className="mt-2 pt-1.5 border-t border-sky-400/35 font-mono-tabular text-[10px] text-sky-200/95 space-y-0.5">
                              <div className="uppercase tracking-wider text-[9px] font-bold text-sky-400">
                                Dev Inspector
                              </div>
                              {devLines.map((line) => (
                                <div key={line}>{line}</div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* INTEGRATED EXPEDITION LAUNCH BAR (merged directly inside the map frame) */}
        <DescentLaunchBar
          layout={activeEntry.layout}
          selectedStage={selectedStage}
          selectedUnlocked={selectedUnlocked}
          selectedCleared={selectedCleared}
          equippedWeapon={equippedWeapon}
          castPlan={castPlan}
          defenseProfile={defenseProfile}
          devHoverInfo={devHoverInfo}
          onLaunchStage={onLaunchStage}
        />
      </div>

      {/* MOBILE STAGE LIST (< 640px) so stage names & drop bonuses stay effortlessly tappable on phones */}
      <DescentMobileStageGrid
        act={activeEntry.act}
        layout={activeEntry.layout}
        highestUnlockedAct={highestUnlockedAct}
        clearedStageIds={clearedStageIds}
        selectedStageId={selectedStage.id}
        onSelectStage={onSelectStage}
      />
    </div>
  );
}
