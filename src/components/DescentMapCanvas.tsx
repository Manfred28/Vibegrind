import {
  CheckCircle2,
  Compass,
  Crown,
  Lock,
  Play,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BOUNTY_MUTATORS,
  BOUNTY_VARIANT_LABELS,
} from '../game/bounties';
import {
  ActConfig,
  ENDLESS_DARK_MAX_STAGE,
  ENDLESS_DARK_STRATA,
  formatDevStageHoverLines,
  getActConfig,
  getEndlessDarkStageConfig,
  getHighestUnlockedDarkStage,
  getLatestAccessibleStage,
  getStageById,
  isEndlessDarkUnlocked,
  isStageUnlocked,
  StageConfig,
} from '../game/campaign';
import {
  BountyContract,
  CastPlan,
  CompiledDefenseProfile,
  WeaponItem,
} from '../game/types';
import { BountySealIcon } from './BountySealIcon';
import {
  DescentLaunchBar,
  DescentMobileStageGrid,
} from './campaign/DescentLaunchBar';
import {
  buildCurvedSegment,
  DESCENT_MAP_IMAGE_URL,
  ENDLESS_DARK_LAYOUT,
  ENDLESS_DARK_MAP_IMAGE_URL,
  getVisibleDarkStageCount,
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
  activeBounties: BountyContract[];
  equippedWeapon: WeaponItem;
  castPlan: CastPlan;
  defenseProfile: CompiledDefenseProfile;
  showFarmingTip?: boolean;
  devHoverInfo?: boolean;
  onSelectAct: (actNumber: number) => void;
  onSelectStage: (stageId: string) => void;
  onLaunchStage: (stage: StageConfig) => void;
}

const ROMAN_FORMS = ['', 'I', 'II', 'III', 'IV', 'V'] as const;

export function DescentMapCanvas({
  highestUnlockedAct,
  clearedStageIds,
  selectedAct,
  selectedStage,
  activeBounties,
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
  const [bountyJumpCursor, setBountyJumpCursor] = useState(0);

  const bountyByStageId = useMemo(() => {
    const map = new Map<string, BountyContract>();
    for (const b of activeBounties) {
      map.set(b.stageId, b);
    }
    return map;
  }, [activeBounties]);

  const selectedBounty = bountyByStageId.get(selectedStage.id) ?? null;

  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const actsTopRef = useRef<HTMLDivElement | null>(null);
  const darkStratumRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const lastAutoScrollKeyRef = useRef<string>('');

  const stratumActs: { layout: StratumLayout; act: ActConfig }[] = useMemo(
    () =>
      STRATA_LAYOUTS.map((layout, idx) => ({
        layout,
        act: getActConfig(idx + 1),
      })),
    []
  );

  const darkUnlocked = isEndlessDarkUnlocked(clearedStageIds);
  const highestDarkStage = getHighestUnlockedDarkStage(clearedStageIds);
  const visibleDarkCount = getVisibleDarkStageCount(highestDarkStage);
  const frontierStage = useMemo(
    () => getLatestAccessibleStage(highestUnlockedAct, clearedStageIds),
    [highestUnlockedAct, clearedStageIds]
  );

  const visibleDarkStages = useMemo(() => {
    const out: StageConfig[] = [];
    for (let d = 1; d <= visibleDarkCount; d += 1) {
      out.push(getEndlessDarkStageConfig(d));
    }
    return out;
  }, [visibleDarkCount]);

  // Group visible Endless Dark stages into Strata (10 stages each) and 5-stage rows
  const visibleDarkStrataGroups = useMemo(() => {
    if (visibleDarkStages.length === 0) return [];
    return ENDLESS_DARK_STRATA.map((meta) => {
      const stages = visibleDarkStages.filter(
        (s) =>
          (s.endlessDepth ?? 0) >= meta.depthStart &&
          (s.endlessDepth ?? 0) <= meta.depthEnd
      );
      if (stages.length === 0) return null;
      const rows: StageConfig[][] = [];
      for (let i = 0; i < stages.length; i += 5) {
        rows.push(stages.slice(i, i + 5));
      }
      return { meta, stages, rows };
    }).filter((g): g is NonNullable<typeof g> => g !== null);
  }, [visibleDarkStages]);

  const isEndlessSelected = Boolean(selectedStage.isEndlessDark);
  const activeEntry =
    stratumActs.find((entry) => entry.act.actNumber === selectedAct) ?? stratumActs[0];
  const activeLayout = isEndlessSelected ? ENDLESS_DARK_LAYOUT : activeEntry.layout;

  const selectedUnlocked = isStageUnlocked(
    selectedStage,
    highestUnlockedAct,
    clearedStageIds
  );
  const selectedCleared = clearedStageIds.includes(selectedStage.id);

  // Mobile stage grid shows either the selected Act's 4 stages or the active 5-stage Endless Dark band
  const mobileStages = useMemo(() => {
    if (!isEndlessSelected || !selectedStage.endlessDepth) {
      return activeEntry.act.stages;
    }
    const bandStart = Math.floor((selectedStage.endlessDepth - 1) / 5) * 5 + 1;
    const bandEnd = Math.min(visibleDarkCount || ENDLESS_DARK_MAX_STAGE, bandStart + 4);
    const list: StageConfig[] = [];
    for (let d = bandStart; d <= bandEnd; d += 1) {
      list.push(getEndlessDarkStageConfig(d));
    }
    return list;
  }, [activeEntry.act.stages, isEndlessSelected, selectedStage.endlessDepth, visibleDarkCount]);

  const scrollNodeIntoCenter = useCallback((stageId: string, instant = false) => {
    const container = scrollViewportRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(
      `[data-stage-id="${stageId}"]`
    );
    if (!target) return;
    const containerRect = container.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const targetCenterInContainer =
      targetRect.top - containerRect.top + container.scrollTop + targetRect.height / 2;
    const desiredScrollTop = Math.max(
      0,
      targetCenterInContainer - container.clientHeight * 0.52
    );
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    container.scrollTo({
      top: desiredScrollTop,
      behavior: instant || prefersReduced ? 'auto' : 'smooth',
    });
  }, []);

  const scrollToElement = useCallback((el: HTMLElement | null) => {
    const container = scrollViewportRef.current;
    if (!container || !el) return;
    const containerRect = container.getBoundingClientRect();
    const targetRect = el.getBoundingClientRect();
    const desiredTop = Math.max(
      0,
      targetRect.top - containerRect.top + container.scrollTop - 16
    );
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    container.scrollTo({
      top: desiredTop,
      behavior: prefersReduced ? 'auto' : 'smooth',
    });
  }, []);

  // Auto-scroll to the latest accessible frontier stage on initial mount & whenever deeper stages unlock
  useEffect(() => {
    const key = `${frontierStage.id}:${visibleDarkCount}:${highestUnlockedAct}`;
    if (lastAutoScrollKeyRef.current === key) return;
    const isInitial = lastAutoScrollKeyRef.current === '';
    lastAutoScrollKeyRef.current = key;
    const raf = window.requestAnimationFrame(() => {
      scrollNodeIntoCenter(frontierStage.id, isInitial);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [frontierStage.id, highestUnlockedAct, scrollNodeIntoCenter, visibleDarkCount]);

  return (
    <div className="flex flex-col gap-2.5">
      {/* Unified Illustrated Parchment Map + Downward Endless Dark Scrollable Extension + Pinned Launch Bar */}
      <div className="relative rounded-xl border border-[#B99252]/55 bg-[#0C0F18] shadow-2xl shadow-black/75 overflow-hidden">
        {/* Subtle inner antique-brass hairline inset */}
        <div className="pointer-events-none absolute inset-[3px] rounded-[9px] border border-[#DFC088]/16 z-30" />

        {/* TOP STICKY CARTOGRAPHIC HEADER + QUICK-JUMP DEPTH BAR */}
        <div className="relative z-30 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-[#0C101A]/95 border-b border-[#C69E5A]/35">
          <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono-tabular uppercase tracking-wider text-[#E7D4AF]">
            <Compass className="w-3.5 h-3.5 text-[#D4A048] shrink-0" aria-hidden="true" />
            <span>
              Descent Chart
              {darkUnlocked ? ` · Sky to Depth ${highestDarkStage}` : ' · Sky to Sanctum'}
            </span>
          </div>

          {/* Single-line Quick-Jump Depth Strip */}
          <div className="flex items-center gap-1 overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => scrollToElement(actsTopRef.current)}
              className={`px-2 py-1 rounded font-mono-tabular text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                !isEndlessSelected
                  ? 'bg-[#D4A048] text-[#0B101B]'
                  : 'text-[#C8BCA6] hover:text-[#F7F1E5] hover:bg-white/10'
              }`}
            >
              Acts 1–4
            </button>

            {visibleDarkStrataGroups.map(({ meta }) => {
              const isActiveStratum =
                isEndlessSelected && selectedStage.darkStratum === meta.stratum;
              return (
                <button
                  key={`jump-stratum-${meta.stratum}`}
                  type="button"
                  onClick={() =>
                    scrollToElement(darkStratumRefs.current[meta.stratum])
                  }
                  className={`px-2 py-1 rounded font-mono-tabular text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActiveStratum
                      ? 'bg-[#C084FC] text-[#0B101B]'
                      : 'text-[#C8BCA6] hover:text-[#E9D5FF] hover:bg-white/10'
                  }`}
                >
                  D{meta.depthStart}–{meta.depthEnd}
                </button>
              );
            })}

            {activeBounties.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const idx = bountyJumpCursor % activeBounties.length;
                  const targetBounty = activeBounties[idx];
                  setBountyJumpCursor((prev) => prev + 1);
                  const stageCfg = getStageById(targetBounty.stageId);
                  if (!stageCfg.isEndlessDark) {
                    onSelectAct(stageCfg.actNumber);
                  }
                  onSelectStage(stageCfg.id);
                  window.requestAnimationFrame(() => {
                    scrollNodeIntoCenter(stageCfg.id);
                  });
                }}
                className="ml-0.5 px-2 py-1 rounded border border-rose-500/70 bg-[#23101B] hover:bg-[#321524] font-mono-tabular text-[10px] font-semibold text-rose-200 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <BountySealIcon
                  variant={activeBounties[bountyJumpCursor % activeBounties.length].variant}
                  className="w-3.5 h-3.5 shrink-0"
                />
                <span>
                  Bounty{activeBounties.length > 1 ? ` (${activeBounties.length})` : ''}
                </span>
              </button>
            )}

            {darkUnlocked && (
              <button
                type="button"
                onClick={() => {
                  onSelectStage(frontierStage.id);
                  scrollNodeIntoCenter(frontierStage.id);
                }}
                className="ml-0.5 px-2 py-1 rounded border border-[#D4A048]/55 bg-[#1B1710] hover:bg-[#272013] font-mono-tabular text-[10px] font-semibold text-[#F5B041] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Frontier {frontierStage.code}
              </button>
            )}
          </div>
        </div>

        {/* VERTICALLY SCROLLABLE DESCENT VIEWPORT (Acts 1–4 Chart -> Downward Endless Dark) */}
        <div
          ref={scrollViewportRef}
          className="relative w-full max-h-[540px] sm:max-h-[600px] overflow-y-auto overflow-x-hidden bg-[#0A0C16]"
        >
          {/* ================= TOP: ILLUSTRATED 4:3 CAMPAIGN CHART (ACTS 1–4) ================= */}
          <div
            ref={actsTopRef}
            className="relative w-full aspect-[4/3] bg-[#14110F] overflow-hidden"
          >
            <img
              src={DESCENT_MAP_IMAGE_URL}
              alt="Vertical descent cartography chart showing Twilight Airspace, Cinder Caverns, The Molten Core, and The Ashen Sanctum"
              className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
              draggable={false}
            />

            {/* Subtle dark parchment vignette for crisp marker legibility */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at 54% 48%, rgba(10, 12, 18, 0.14) 0%, rgba(10, 12, 18, 0.34) 74%, rgba(9, 10, 15, 0.56) 100%)',
              }}
            />

            {/* Seamless bottom abyss fade bridging Act 4 into The Endless Dark */}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-14 z-10"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(8, 10, 20, 0) 0%, rgba(8, 10, 20, 0.92) 100%)',
              }}
            />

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
                <marker
                  id="descent-arrow-void"
                  viewBox="0 0 10 10"
                  refX="6"
                  refY="5"
                  markerWidth="5.5"
                  markerHeight="5.5"
                  orient="auto"
                >
                  <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#C084FC" />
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

              {/* Continuation Spine from Act 4 downwards into The Endless Dark */}
              <g>
                <path
                  d={`M ${toSvgX(STRATA_LAYOUTS[3].anchor.x)} ${toSvgY(STRATA_LAYOUTS[3].anchor.y) + 28} L ${toSvgX(STRATA_LAYOUTS[3].anchor.x)} 742`}
                  fill="none"
                  stroke="rgba(8, 10, 16, 0.78)"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />
                <path
                  d={`M ${toSvgX(STRATA_LAYOUTS[3].anchor.x)} ${toSvgY(STRATA_LAYOUTS[3].anchor.y) + 28} L ${toSvgX(STRATA_LAYOUTS[3].anchor.x)} 742`}
                  fill="none"
                  stroke={darkUnlocked ? '#C084FC' : 'rgba(148, 163, 184, 0.35)'}
                  strokeWidth={darkUnlocked ? '2.6' : '1.8'}
                  strokeDasharray="6 6"
                  strokeLinecap="round"
                  markerEnd={
                    darkUnlocked
                      ? 'url(#descent-arrow-void)'
                      : 'url(#descent-arrow-locked)'
                  }
                />
              </g>

              {/* Horizontal Local Stage Routes per Stratum */}
              {stratumActs.map(({ layout, act }) => {
                const isSelectedAct = !isEndlessSelected && act.actNumber === selectedAct;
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
              const isSelectedAct = !isEndlessSelected && act.actNumber === selectedAct;
              const isActHovered = hoveredActNumber === act.actNumber;
              const clearedCount = act.stages.filter((s) =>
                clearedStageIds.includes(s.id)
              ).length;

              return (
                <div key={`stratum-${act.actNumber}`}>
                  {/* Interactive Brass Landmark Medallion + Hover Drop-Pool Popover */}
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
                          <span>{layout.roman}</span>
                        )}
                      </div>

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
                    const stageBounty = bountyByStageId.get(stage.id) ?? null;

                    if (!isSelectedAct) {
                      return (
                        <div
                          key={stage.id}
                          style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                          className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                            isHovered ? 'z-40' : stageBounty ? 'z-25' : 'z-20'
                          }`}
                        >
                          <button
                            type="button"
                            data-stage-id={stage.id}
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
                                : stageBounty
                                  ? stageBounty.variant === 'baron_ambush'
                                    ? 'bg-[#261A0C]/95 border-amber-400 text-amber-100 ring-1 ring-amber-400/60 shadow-[0_0_12px_rgba(245,158,11,0.45)] cursor-pointer'
                                    : stageBounty.variant === 'double_boss'
                                      ? 'bg-[#21112E]/95 border-purple-400 text-purple-100 ring-1 ring-purple-400/60 shadow-[0_0_12px_rgba(192,132,252,0.45)] cursor-pointer'
                                      : 'bg-[#26101B]/95 border-rose-500 text-rose-100 ring-1 ring-rose-500/60 shadow-[0_0_12px_rgba(225,29,72,0.45)] cursor-pointer'
                                  : 'bg-[#0E131D]/84 hover:bg-[#161D2C]/96 border-[#B0894D]/35 hover:border-[#E5C17B] text-[#D8CFC0] hover:text-[#F7F1E5] cursor-pointer'
                            }`}
                          >
                            {stageBounty && (
                              <BountySealIcon
                                variant={stageBounty.variant}
                                className="w-3.5 h-3.5 shrink-0"
                              />
                            )}
                            <span className="font-mono-tabular text-[10px] font-semibold leading-none">
                              {stage.code}
                            </span>
                            {stageBounty ? null : stageCleared ? (
                              <CheckCircle2 className="w-2.5 h-2.5 text-emerald-300 shrink-0" />
                            ) : stage.isBossStage ? (
                              <Crown className="w-2.5 h-2.5 text-rose-300/80 shrink-0" />
                            ) : !stageUnlocked ? (
                              <Lock className="w-2.5 h-2.5 text-[#64748B] shrink-0" />
                            ) : null}
                            {!stageBounty && (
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
                            )}
                          </button>

                          {isHovered && (
                            <div
                              className={`pointer-events-none hidden sm:block absolute w-[225px] rounded-lg bg-[#090D16]/96 border px-2.5 py-2 text-[11px] text-[#E7DEC9] shadow-xl shadow-black/85 leading-snug ${
                                stageBounty ? 'border-rose-500/70' : 'border-[#C69E5A]/55'
                              } ${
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
                              {stageBounty ? (
                                <div className="space-y-0.5 text-[11px]">
                                  <div
                                    className="font-semibold flex items-center gap-1.5"
                                    style={{
                                      color: BOUNTY_VARIANT_LABELS[stageBounty.variant].accentHex,
                                    }}
                                  >
                                    <BountySealIcon
                                      variant={stageBounty.variant}
                                      className="w-3.5 h-3.5 shrink-0"
                                    />
                                    <span>
                                      {BOUNTY_VARIANT_LABELS[stageBounty.variant].title}
                                    </span>
                                  </div>
                                  <div className="text-[10.5px] text-rose-200/85">
                                    Locked Loadout · Escrow Loot · One Attempt
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1.5 text-[11px]">
                                  <ItemTypeIcon
                                    type={stage.dropBias}
                                    className="w-3.5 h-3.5"
                                  />
                                  <span className={ITEM_ICON_META[stage.dropBias].colorClass}>
                                    {stage.dropBiasDetail}
                                  </span>
                                </div>
                              )}
                              {devHoverInfo && (
                                <div className="mt-1.5 pt-1.5 border-t border-sky-400/35 font-mono-tabular text-[10px] text-sky-200/95 space-y-0.5">
                                  <div className="uppercase tracking-wider text-[9px] font-bold text-sky-400">
                                    Dev Inspector
                                  </div>
                                  {stageBounty && (
                                    <div>
                                      Bounty: {BOUNTY_MUTATORS[stageBounty.mutatorId].name} ({stageBounty.source})
                                    </div>
                                  )}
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
                          data-stage-id={stage.id}
                          onClick={() => onSelectStage(stage.id)}
                          onDoubleClick={() => {
                            if (stageUnlocked) onLaunchStage(stage);
                          }}
                          onMouseEnter={() => setHoveredStageId(stage.id)}
                          onMouseLeave={() =>
                            setHoveredStageId((cur) => (cur === stage.id ? null : cur))
                          }
                          className={`text-left rounded-lg border transition-all duration-150 cursor-pointer shadow-lg shadow-black/75 backdrop-blur-[2px] px-2 py-1 sm:px-2.5 sm:py-1.5 sm:w-[130px] md:w-[144px] ${
                            stageBounty
                              ? stageBounty.variant === 'baron_ambush'
                                ? `bg-[#24170B]/96 border-amber-400 ${
                                    isSelectedStage
                                      ? 'ring-2 ring-amber-300/75 scale-[1.03]'
                                      : 'ring-1 ring-amber-400/50 hover:border-amber-300'
                                  } shadow-[0_0_16px_rgba(245,158,11,0.35)]`
                                : stageBounty.variant === 'double_boss'
                                  ? `bg-[#1F102B]/96 border-purple-400 ${
                                      isSelectedStage
                                        ? 'ring-2 ring-purple-300/75 scale-[1.03]'
                                        : 'ring-1 ring-purple-400/50 hover:border-purple-300'
                                    } shadow-[0_0_16px_rgba(192,132,252,0.35)]`
                                  : `bg-[#230F1A]/96 border-rose-500 ${
                                      isSelectedStage
                                        ? 'ring-2 ring-rose-400/75 scale-[1.03]'
                                        : 'ring-1 ring-rose-500/50 hover:border-rose-400'
                                    } shadow-[0_0_16px_rgba(225,29,72,0.38)]`
                              : highlightFarmingNode
                                ? 'bg-[#0C1D2E]/96 border-sky-400 ring-2 ring-sky-400/55'
                                : isSelectedStage
                                  ? `${layout.activeBgClass} ${layout.activeBorderClass} ring-2 ${layout.ringClass} scale-[1.03]`
                                  : stageUnlocked
                                    ? 'bg-[#0E131D]/92 border-[#C29A56]/55 hover:border-[#F0CE86] hover:bg-[#151C2B]/96'
                                    : 'bg-[#0C1018]/86 border-[#2A3448] opacity-75 hover:opacity-95'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1 min-w-0">
                              <span
                                className={`font-mono-tabular text-[10px] sm:text-[11px] font-bold leading-none ${
                                  stageBounty
                                    ? 'text-[#FFFBEB]'
                                    : isSelectedStage
                                      ? layout.textAccentClass
                                      : 'text-[#C8BCA6]'
                                }`}
                              >
                                {stage.code}
                              </span>
                              {stageBounty ? (
                                <BountySealIcon
                                  variant={stageBounty.variant}
                                  className="w-3.5 h-3.5 shrink-0"
                                />
                              ) : stageCleared ? (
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

                            {stageBounty ? (
                              <span
                                className="font-mono-tabular text-[9px] font-bold uppercase tracking-wide leading-none px-1 py-0.5 rounded bg-[#0A0810]/85 border border-white/15"
                                style={{
                                  color: BOUNTY_VARIANT_LABELS[stageBounty.variant].accentHex,
                                }}
                              >
                                {BOUNTY_VARIANT_LABELS[stageBounty.variant].badge}
                              </span>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-0.5 font-mono-tabular text-[10px] font-bold leading-none px-1 py-0.5 rounded bg-[#070A10]/75 border border-white/10 ${ITEM_ICON_META[stage.dropBias].colorClass}`}
                              >
                                <span>+</span>
                                <ItemTypeIcon
                                  type={stage.dropBias}
                                  className="w-3 h-3"
                                />
                              </span>
                            )}
                          </div>

                          <div className="hidden sm:block mt-1 font-display text-[11px] md:text-xs font-bold text-[#F7F1E5] leading-tight truncate">
                            {stage.name}
                          </div>

                          <div className="hidden md:flex items-center justify-between gap-1 mt-0.5 text-[10px] leading-tight">
                            {stageBounty ? (
                              <span
                                className="truncate font-semibold"
                                style={{
                                  color: BOUNTY_VARIANT_LABELS[stageBounty.variant].accentHex,
                                }}
                              >
                                {BOUNTY_VARIANT_LABELS[stageBounty.variant].title}
                              </span>
                            ) : (
                              <>
                                <span
                                  className={`truncate font-medium ${ITEM_ICON_META[stage.dropBias].colorClass}`}
                                >
                                  {stage.dropBiasLabel}
                                </span>
                                <span className="font-mono-tabular text-[9px] text-[#9AA5B8] shrink-0">
                                  Lv{stage.areaLevel}
                                </span>
                              </>
                            )}
                          </div>
                        </button>

                        {isHovered && (
                          <div
                            className={`pointer-events-none hidden sm:block absolute w-[240px] rounded-lg bg-[#090D16]/97 border px-3 py-2 text-[11px] text-[#E7DEC9] shadow-xl shadow-black/90 leading-snug ${
                              stageBounty ? 'border-rose-500/75' : 'border-[#C69E5A]/60'
                            } ${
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
                              {!stageBounty && (
                                <span className="font-mono-tabular text-[10px] text-[#9AA5B8]">
                                  Lv {stage.areaLevel}
                                </span>
                              )}
                            </div>
                            {stageBounty ? (
                              <div className="space-y-0.5">
                                <div
                                  className="flex items-center gap-1.5 font-semibold"
                                  style={{
                                    color: BOUNTY_VARIANT_LABELS[stageBounty.variant].accentHex,
                                  }}
                                >
                                  <BountySealIcon
                                    variant={stageBounty.variant}
                                    className="w-3.5 h-3.5 shrink-0"
                                  />
                                  <span>
                                    {BOUNTY_VARIANT_LABELS[stageBounty.variant].title}
                                  </span>
                                </div>
                                <div className="text-[10.5px] text-rose-200/85">
                                  Locked Loadout · Escrow Loot · One Attempt
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 text-[11px]">
                                <ItemTypeIcon
                                  type={stage.dropBias}
                                  className="w-3.5 h-3.5"
                                />
                                <span className={ITEM_ICON_META[stage.dropBias].colorClass}>
                                  {stage.dropBiasDetail}
                                </span>
                              </div>
                            )}

                            {devHoverInfo && (
                              <div className="mt-2 pt-1.5 border-t border-sky-400/35 font-mono-tabular text-[10px] text-sky-200/95 space-y-0.5">
                                <div className="uppercase tracking-wider text-[9px] font-bold text-sky-400">
                                  Dev Inspector
                                </div>
                                {stageBounty && (
                                  <div>
                                    Bounty: {BOUNTY_MUTATORS[stageBounty.mutatorId].name} ({stageBounty.source})
                                  </div>
                                )}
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

          {/* ================= DOWNWARD EXTENSION: THE ENDLESS DARK (STAGES 1–50) ================= */}
          <div className="relative bg-[#080A15] border-t border-[#C084FC]/35 overflow-hidden">
            {/* Calm painted void chart backdrop */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <img
                src={ENDLESS_DARK_MAP_IMAGE_URL}
                alt=""
                aria-hidden="true"
                className="w-full h-full object-cover opacity-26 select-none"
                draggable={false}
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(to bottom, rgba(8, 10, 20, 0.84) 0%, rgba(9, 10, 22, 0.72) 22%, rgba(7, 8, 18, 0.86) 100%)',
                }}
              />
            </div>

            {/* Subtle vintage brass astrolabe meridian arcs */}
            <svg
              viewBox="0 0 1000 320"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-x-0 top-0 w-full h-64 opacity-20"
              aria-hidden="true"
            >
              <circle
                cx="500"
                cy="-90"
                r="260"
                fill="none"
                stroke="#D4A048"
                strokeWidth="1"
                strokeDasharray="6 8"
              />
              <circle
                cx="500"
                cy="-90"
                r="360"
                fill="none"
                stroke="#C084FC"
                strokeWidth="0.9"
                strokeDasharray="3 9"
              />
            </svg>

            <div className="relative z-10 px-4 sm:px-6 py-5 space-y-5">
              {/* Endless Dark Rift Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#C084FC]/25">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full border border-[#C084FC]/65 bg-[#161028] flex items-center justify-center text-[#D8B4FE] shadow-md shadow-black/60 shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <h3 className="font-display text-base sm:text-lg font-bold text-[#F4EFE6]">
                        The Endless Dark
                      </h3>
                      <span className="font-mono-tabular text-[11px] text-[#D8B4FE]">
                        Depths 1–50 · Area Lv 41–90
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9AA5B8]">
                      {darkUnlocked
                        ? `Unfurled ${visibleDarkCount} of ${ENDLESS_DARK_MAX_STAGE} stages · Arch-Baroness Nyx evolves every 10th depth`
                        : 'Abyssal Rift Sealed · Defeat Lord Purr-dition (4-4) to descend beneath the Sanctum'}
                    </p>
                  </div>
                </div>

                {darkUnlocked && (
                  <div className="font-mono-tabular text-[11px] text-[#E7D4AF]">
                    Deepest Unlocked:{' '}
                    <span className="font-bold text-[#D8B4FE]">
                      D-{highestDarkStage} (Lv {40 + highestDarkStage})
                    </span>
                  </div>
                )}
              </div>

              {!darkUnlocked ? (
                /* Sealed Abyss Footer before Act 4-4 is cleared */
                <div className="rounded-lg border border-[#2C2544] bg-[#0D1020]/85 px-4 py-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Lock className="w-4 h-4 text-[#94A3B8] shrink-0" />
                    <div className="text-xs text-[#CBD5E1]">
                      Clear <strong className="text-rose-300">Stage 4-4 Throne of Purr-dition</strong> to crack open the astrolabe abyss and chart Depths 1–50.
                    </div>
                  </div>
                  <span className="hidden sm:inline font-mono-tabular text-[10px] uppercase tracking-wider text-[#94A3B8] whitespace-nowrap">
                    -4,500m to -12,000m
                  </span>
                </div>
              ) : (
                /* Unfurled Endless Dark Strata (5-stage horizontal bands extending downwards) */
                <div className="space-y-6">
                  {visibleDarkStrataGroups.map(({ meta, rows }) => (
                    <div
                      key={`dark-stratum-${meta.stratum}`}
                      ref={(el) => {
                        darkStratumRefs.current[meta.stratum] = el;
                      }}
                      className="space-y-3"
                    >
                      {/* Stratum Brass Rule Divider */}
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-[#D8B4FE]">
                            Stratum {meta.roman} · {meta.name}
                          </span>
                          <span className="font-mono-tabular text-[10px] text-[#9AA5B8]">
                            {meta.depthMetersLabel} · Lv {meta.minLevel}–{meta.maxLevel}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#9AA5B8]">
                          {meta.subtitle}
                        </span>
                      </div>

                      {/* 5-stage Cartographic Bands */}
                      <div className="space-y-3">
                        {rows.map((rowStages, rowIdx) => (
                          <div
                            key={`dark-row-${meta.stratum}-${rowIdx}`}
                            className="relative"
                          >
                            {/* Horizontal dashed connector behind the 5 stage nodes */}
                            <div
                              aria-hidden="true"
                              className="hidden sm:block pointer-events-none absolute left-6 right-6 top-1/2 -translate-y-1/2 border-t border-dashed border-[#C084FC]/35"
                            />

                            <div className="relative z-10 grid grid-cols-2 sm:grid-cols-5 gap-2">
                              {rowStages.map((stage, colIdx) => {
                                const stageUnlocked = isStageUnlocked(
                                  stage,
                                  highestUnlockedAct,
                                  clearedStageIds
                                );
                                const stageCleared = clearedStageIds.includes(stage.id);
                                const isSelectedStage = stage.id === selectedStage.id;
                                const isFrontier = stage.id === frontierStage.id;
                                const isHovered = hoveredStageId === stage.id;
                                const hasT2Pack = Boolean(stage.tier2PackLabel);
                                const stageBounty = bountyByStageId.get(stage.id) ?? null;
                                const devLines = devHoverInfo
                                  ? formatDevStageHoverLines(stage)
                                  : [];

                                return (
                                  <div
                                    key={stage.id}
                                    className={`relative ${
                                      isHovered ? 'z-40' : isSelectedStage ? 'z-20' : 'z-10'
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      data-stage-id={stage.id}
                                      onClick={() => onSelectStage(stage.id)}
                                      onDoubleClick={() => {
                                        if (stageUnlocked) onLaunchStage(stage);
                                      }}
                                      onMouseEnter={() => setHoveredStageId(stage.id)}
                                      onMouseLeave={() =>
                                        setHoveredStageId((cur) =>
                                          cur === stage.id ? null : cur
                                        )
                                      }
                                      className={`w-full text-left rounded-lg border px-2.5 py-2 transition-all duration-150 cursor-pointer shadow-md shadow-black/70 ${
                                        stageBounty
                                          ? stageBounty.variant === 'baron_ambush'
                                            ? `bg-[#24170B]/96 border-amber-400 ${
                                                isSelectedStage
                                                  ? 'ring-2 ring-amber-300/75 scale-[1.02]'
                                                  : 'ring-1 ring-amber-400/50 hover:border-amber-300'
                                              }`
                                            : stageBounty.variant === 'double_boss'
                                              ? `bg-[#211030]/96 border-purple-400 ${
                                                  isSelectedStage
                                                    ? 'ring-2 ring-purple-300/75 scale-[1.02]'
                                                    : 'ring-1 ring-purple-400/50 hover:border-purple-300'
                                                }`
                                              : `bg-[#240F1B]/96 border-rose-500 ${
                                                  isSelectedStage
                                                    ? 'ring-2 ring-rose-400/75 scale-[1.02]'
                                                    : 'ring-1 ring-rose-500/50 hover:border-rose-400'
                                                }`
                                          : stage.isBossStage
                                            ? isSelectedStage
                                              ? 'bg-[#221232]/96 border-[#F5B041] ring-2 ring-[#F5B041]/55 scale-[1.02]'
                                              : stageUnlocked
                                                ? 'bg-[#1A1029]/94 border-[#D4A048]/70 hover:border-[#F5B041]'
                                                : 'bg-[#100D1C]/86 border-[#352C4F] opacity-70 hover:opacity-90'
                                            : isSelectedStage
                                              ? 'bg-[#1A1330]/96 border-[#C084FC] ring-2 ring-[#C084FC]/55 scale-[1.02]'
                                              : isFrontier
                                                ? 'bg-[#151128]/95 border-[#D4A048]/75 hover:border-[#F5B041]'
                                                : stageUnlocked
                                                  ? 'bg-[#0F1221]/92 border-[#C084FC]/35 hover:border-[#D8B4FE] hover:bg-[#171830]/96'
                                                  : 'bg-[#0B0E19]/85 border-[#22283C] opacity-65 hover:opacity-90'
                                      }`}
                                    >
                                      {/* Top micro-row: Depth Code + Status + Bounty or Drop Bias */}
                                      <div className="flex items-center justify-between gap-1">
                                        <div className="flex items-center gap-1 min-w-0">
                                          <span
                                            className={`font-mono-tabular text-[11px] font-bold leading-none ${
                                              stageBounty
                                                ? 'text-[#FFFBEB]'
                                                : stage.isBossStage
                                                  ? 'text-[#F5B041]'
                                                  : isSelectedStage
                                                    ? 'text-[#E9D5FF]'
                                                    : 'text-[#D8CFC0]'
                                            }`}
                                          >
                                            {stage.code}
                                          </span>
                                          {stageBounty ? (
                                            <BountySealIcon
                                              variant={stageBounty.variant}
                                              className="w-3.5 h-3.5 shrink-0"
                                            />
                                          ) : stageCleared ? (
                                            <CheckCircle2
                                              className="w-3 h-3 text-emerald-300 shrink-0"
                                              aria-label="Cleared"
                                            />
                                          ) : stageUnlocked ? (
                                            stage.isBossStage ? (
                                              <Crown
                                                className="w-3 h-3 text-[#F5B041] shrink-0"
                                                aria-label="Nyx Boss Stage"
                                              />
                                            ) : (
                                              <Play
                                                className="w-2.5 h-2.5 fill-current text-[#D8B4FE] shrink-0"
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

                                        {stageBounty ? (
                                          <span
                                            className="font-mono-tabular text-[9px] font-bold uppercase leading-none px-1 py-0.5 rounded bg-[#0A0810]/85 border border-white/15"
                                            style={{
                                              color:
                                                BOUNTY_VARIANT_LABELS[stageBounty.variant]
                                                  .accentHex,
                                            }}
                                          >
                                            {BOUNTY_VARIANT_LABELS[stageBounty.variant].badge}
                                          </span>
                                        ) : (
                                          <span
                                            className={`inline-flex items-center gap-0.5 font-mono-tabular text-[10px] font-bold leading-none px-1 py-0.5 rounded bg-[#070912]/80 border border-white/10 ${ITEM_ICON_META[stage.dropBias].colorClass}`}
                                          >
                                            <span>+</span>
                                            <ItemTypeIcon
                                              type={stage.dropBias}
                                              className="w-2.5 h-2.5"
                                            />
                                          </span>
                                        )}
                                      </div>

                                      {/* Stage Name / Boss Form */}
                                      <div className="mt-1 font-display text-[11px] font-bold text-[#F7F1E5] leading-tight truncate">
                                        {stage.isBossStage && stage.bossEvolutionTier
                                          ? `Nyx · Form ${ROMAN_FORMS[stage.bossEvolutionTier]}`
                                          : stage.name}
                                      </div>

                                      {/* Bottom micro-row: Bounty or Drop Bias / T2 Marker + Area Lv */}
                                      <div className="mt-0.5 flex items-center justify-between gap-1 text-[10px] leading-tight">
                                        {stageBounty ? (
                                          <span
                                            className="truncate font-semibold"
                                            style={{
                                              color:
                                                BOUNTY_VARIANT_LABELS[stageBounty.variant]
                                                  .accentHex,
                                            }}
                                          >
                                            {BOUNTY_VARIANT_LABELS[stageBounty.variant].title}
                                          </span>
                                        ) : (
                                          <>
                                            <span
                                              className={`truncate font-medium ${
                                                stage.isBossStage
                                                  ? 'text-[#F5B041]'
                                                  : ITEM_ICON_META[stage.dropBias].colorClass
                                              }`}
                                            >
                                              {stage.isBossStage
                                                ? 'Void Boss'
                                                : hasT2Pack
                                                  ? `${stage.dropBiasLabel} · T2`
                                                  : stage.dropBiasLabel}
                                            </span>
                                            <span className="font-mono-tabular text-[9px] text-[#9AA5B8] shrink-0">
                                              Lv{stage.areaLevel}
                                            </span>
                                          </>
                                        )}
                                      </div>
                                    </button>

                                    {/* Crisp Hover Tooltip */}
                                    {isHovered && (
                                      <div
                                        className={`pointer-events-none hidden sm:block absolute bottom-full mb-1.5 w-[245px] rounded-lg bg-[#090C18]/98 border px-3 py-2 text-[11px] text-[#E7DEC9] shadow-xl shadow-black/90 leading-snug ${
                                          stageBounty
                                            ? 'border-rose-500/75'
                                            : 'border-[#C084FC]/60'
                                        } ${
                                          colIdx === 4
                                            ? 'right-0'
                                            : colIdx === 0
                                              ? 'left-0'
                                              : 'left-1/2 -translate-x-1/2'
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-2 font-semibold text-[#F7F1E5] mb-1">
                                          <span>
                                            {stage.code} · {stage.name}
                                          </span>
                                          {!stageBounty && (
                                            <span className="font-mono-tabular text-[10px] text-[#D8B4FE] shrink-0">
                                              Lv {stage.areaLevel}
                                            </span>
                                          )}
                                        </div>
                                        {stageBounty ? (
                                          <div className="space-y-0.5">
                                            <div
                                              className="flex items-center gap-1.5 font-semibold"
                                              style={{
                                                color:
                                                  BOUNTY_VARIANT_LABELS[stageBounty.variant]
                                                    .accentHex,
                                              }}
                                            >
                                              <BountySealIcon
                                                variant={stageBounty.variant}
                                                className="w-3.5 h-3.5 shrink-0"
                                              />
                                              <span>
                                                {BOUNTY_VARIANT_LABELS[stageBounty.variant].title}
                                              </span>
                                            </div>
                                            <div className="text-[10.5px] text-rose-200/85">
                                              Locked Loadout · Escrow Loot · One Attempt
                                            </div>
                                          </div>
                                        ) : (
                                          <>
                                            <div className="flex items-center gap-1.5 text-[11px]">
                                              <ItemTypeIcon
                                                type={stage.dropBias}
                                                className="w-3.5 h-3.5"
                                              />
                                              <span className={ITEM_ICON_META[stage.dropBias].colorClass}>
                                                {stage.dropBiasDetail}
                                              </span>
                                            </div>
                                            {stage.tier2PackLabel && (
                                              <div className="mt-1 font-mono-tabular text-[10px] text-[#E5C17B]">
                                                Fixed Guest Pack: {stage.tier2PackLabel}
                                              </div>
                                            )}
                                          </>
                                        )}
                                        {devHoverInfo && (
                                          <div className="mt-1.5 pt-1.5 border-t border-sky-400/35 font-mono-tabular text-[10px] text-sky-200/95 space-y-0.5">
                                            <div className="uppercase tracking-wider text-[9px] font-bold text-sky-400">
                                              Dev Inspector
                                            </div>
                                            {stageBounty && (
                                              <div>
                                                Bounty: {BOUNTY_MUTATORS[stageBounty.mutatorId].name} ({stageBounty.source})
                                              </div>
                                            )}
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
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}

                  {visibleDarkCount < ENDLESS_DARK_MAX_STAGE && (
                    <div className="pt-2 border-t border-[#C084FC]/20 flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-[#94A3B8]">
                      <span>
                        Clear Depth D-{visibleDarkCount} to chart the next 5 abyssal nodes
                      </span>
                      <span className="text-[#C084FC] whitespace-nowrap">
                        {visibleDarkCount} / {ENDLESS_DARK_MAX_STAGE} Charted
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* PINNED EXPEDITION LAUNCH BAR (always visible below the scrollable descent map) */}
        <DescentLaunchBar
          layout={activeLayout}
          selectedStage={selectedStage}
          selectedUnlocked={selectedUnlocked}
          selectedCleared={selectedCleared}
          activeBounty={selectedBounty}
          equippedWeapon={equippedWeapon}
          castPlan={castPlan}
          defenseProfile={defenseProfile}
          devHoverInfo={devHoverInfo}
          onLaunchStage={onLaunchStage}
        />
      </div>

      {/* MOBILE STAGE LIST (< 640px) */}
      <DescentMobileStageGrid
        stages={mobileStages}
        layout={activeLayout}
        highestUnlockedAct={highestUnlockedAct}
        clearedStageIds={clearedStageIds}
        selectedStageId={selectedStage.id}
        bountyByStageId={bountyByStageId}
        onSelectStage={onSelectStage}
      />
    </div>
  );
}
