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
  MawProgressState,
  WeaponItem,
} from '../game/types';
import { BountySealIcon } from './BountySealIcon';
import { AbyssalShardIcon } from './FinalMawModal';
import {
  DescentLaunchBar,
  DescentMobileStageGrid,
} from './campaign/DescentLaunchBar';
import {
  buildCurvedSegment,
  buildEndlessDarkLayoutForStratum,
  DESCENT_MAP_IMAGE_URL,
  getDarkStratumVisual,
  getVisibleDarkStageCount,
  type Point,
  STRATA_LAYOUTS,
  type StratumLayout,
  toSvgX,
  toSvgY,
} from './campaign/descentMapLayout';
import { EldritchMawStratumBackdrop } from './campaign/EldritchMawMapBackdrop';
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
  showExtraDetails?: boolean;
  focusStageRequest?: { stageId: string; nonce: number } | null;
  finalMawUnlocked?: boolean;
  mawProgress?: MawProgressState;
  onOpenFinalMaw?: () => void;
  onSelectAct: (actNumber: number) => void;
  onSelectStage: (stageId: string) => void;
  onLaunchStage: (stage: StageConfig) => void;
}

const ROMAN_FORMS = ['', 'I', 'II', 'III', 'IV', 'V'] as const;

interface InlineStageStartButtonProps {
  stage: StageConfig;
  unlocked: boolean;
  bounty: BountyContract | null;
  ctaButtonClass: string;
  onLaunchStage: (stage: StageConfig) => void;
}

function InlineStageStartButton({
  stage,
  unlocked,
  bounty,
  ctaButtonClass,
  onLaunchStage,
}: InlineStageStartButtonProps) {
  const bountyBtnClass =
    bounty?.variant === 'double_boss'
      ? 'bg-purple-400 hover:bg-purple-300 text-[#0A0816] ring-1 ring-purple-200/75'
      : 'bg-rose-500 hover:bg-rose-400 text-[#FFFBEB] ring-1 ring-rose-200/60';

  if (!unlocked) {
    return (
      <div className="pointer-events-none absolute top-full left-1/2 -translate-x-1/2 mt-1.5 z-40 px-2.5 py-1 rounded-md bg-[#0B0F1A]/95 border border-[#2C364D] text-[10px] font-mono-tabular font-semibold text-[#8B98AE] flex items-center gap-1 shadow-lg shadow-black/80 whitespace-nowrap">
        <Lock className="w-2.5 h-2.5 shrink-0" />
        <span>Locked</span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onLaunchStage(stage);
      }}
      className={`absolute top-full left-1/2 -translate-x-1/2 mt-1.5 z-40 min-h-[30px] px-3.5 py-1 rounded-md text-[11px] font-bold tracking-wide flex items-center justify-center gap-1.5 shadow-xl shadow-black/90 transition-all duration-150 hover:scale-[1.03] active:scale-[0.98] cursor-pointer whitespace-nowrap ${
        bounty ? bountyBtnClass : `${ctaButtonClass} ring-1 ring-white/25`
      }`}
    >
      {bounty ? (
        <BountySealIcon variant={bounty.variant} className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <Play className="w-3 h-3 fill-current shrink-0" />
      )}
      <span>{bounty ? 'Start Bounty' : 'Start'}</span>
    </button>
  );
}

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
  showExtraDetails = false,
  focusStageRequest = null,
  finalMawUnlocked = false,
  mawProgress,
  onOpenFinalMaw,
  onSelectAct,
  onSelectStage,
  onLaunchStage,
}: DescentMapCanvasProps) {
  const [hoveredStageId, setHoveredStageId] = useState<string | null>(null);
  const [hoveredActNumber, setHoveredActNumber] = useState<number | null>(null);
  const [hoveredDarkStratum, setHoveredDarkStratum] = useState<number | null>(null);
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
  const lastCenteredStageRef = useRef<string>(selectedStage.id);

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

  // Group visible Endless Dark stages into illustrated Strata (up to 10 stages each, unfolding 5 at a time)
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
      return {
        meta,
        visual: getDarkStratumVisual(meta.stratum),
        stages,
        rows,
      };
    }).filter((g): g is NonNullable<typeof g> => g !== null);
  }, [visibleDarkStages]);

  const isEndlessSelected = Boolean(selectedStage.isEndlessDark);
  const activeEntry =
    stratumActs.find((entry) => entry.act.actNumber === selectedAct) ?? stratumActs[0];
  const activeLayout = isEndlessSelected
    ? buildEndlessDarkLayoutForStratum(selectedStage.darkStratum ?? 1)
    : activeEntry.layout;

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

  const scrollNodeIntoCenter = useCallback(
    (stageId: string, instant = false, onlyIfOutOfView = false) => {
      const container = scrollViewportRef.current;
      if (!container) return;
      const target = container.querySelector<HTMLElement>(
        `[data-stage-id="${stageId}"]`
      );
      if (!target) return;
      const containerRect = container.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      if (onlyIfOutOfView) {
        const margin = 28;
        const fullyVisible =
          targetRect.top >= containerRect.top + margin &&
          targetRect.bottom <= containerRect.bottom - margin;
        if (fullyVisible) return;
      }
      const targetCenterInContainer =
        targetRect.top - containerRect.top + container.scrollTop + targetRect.height / 2;
      const maxScrollTop = Math.max(0, container.scrollHeight - container.clientHeight);
      const desiredScrollTop = Math.max(
        0,
        Math.min(maxScrollTop, targetCenterInContainer - container.clientHeight * 0.48)
      );
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      container.scrollTo({
        top: desiredScrollTop,
        behavior: instant || prefersReduced ? 'auto' : 'smooth',
      });
    },
    []
  );

  const scrollToElement = useCallback((el: HTMLElement | null) => {
    const container = scrollViewportRef.current;
    if (!container || !el) return;
    const containerRect = container.getBoundingClientRect();
    const targetRect = el.getBoundingClientRect();
    const maxScrollTop = Math.max(0, container.scrollHeight - container.clientHeight);
    const desiredTop = Math.max(
      0,
      Math.min(maxScrollTop, targetRect.top - containerRect.top + container.scrollTop - 8)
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

  // Center the currently selected stage on mount (returning from a stage) & whenever deeper strata unlock.
  // Uses double-rAF + short settle timer so mobile aspect-ratio & image layout finish before measuring.
  useEffect(() => {
    const key = `${frontierStage.id}:${visibleDarkCount}:${highestUnlockedAct}`;
    if (lastAutoScrollKeyRef.current === key) return;
    const isInitial = lastAutoScrollKeyRef.current === '';
    lastAutoScrollKeyRef.current = key;
    const targetId = isInitial ? selectedStage.id : frontierStage.id;
    lastCenteredStageRef.current = targetId;
    let innerRaf = 0;
    const outerRaf = window.requestAnimationFrame(() => {
      innerRaf = window.requestAnimationFrame(() => {
        scrollNodeIntoCenter(targetId, isInitial);
      });
    });
    const settleTimer = window.setTimeout(() => {
      scrollNodeIntoCenter(targetId, isInitial);
    }, 160);
    return () => {
      window.cancelAnimationFrame(outerRaf);
      window.cancelAnimationFrame(innerRaf);
      window.clearTimeout(settleTimer);
    };
  }, [
    frontierStage.id,
    highestUnlockedAct,
    scrollNodeIntoCenter,
    selectedStage.id,
    visibleDarkCount,
  ]);

  // Keep selected node inside the map viewport when selection changes (e.g. via mobile grid or act controls)
  useEffect(() => {
    if (lastCenteredStageRef.current === selectedStage.id) return;
    lastCenteredStageRef.current = selectedStage.id;
    const raf = window.requestAnimationFrame(() => {
      scrollNodeIntoCenter(selectedStage.id, false, true);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [scrollNodeIntoCenter, selectedStage.id]);

  // Explicit scroll-to-center when player clicks an Active Bounty Banner item
  useEffect(() => {
    if (!focusStageRequest) return;
    lastCenteredStageRef.current = focusStageRequest.stageId;
    const raf = window.requestAnimationFrame(() => {
      scrollNodeIntoCenter(focusStageRequest.stageId, false, false);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [focusStageRequest, scrollNodeIntoCenter]);

  return (
    <div className="flex flex-col gap-2.5">
      {/* Unified Illustrated Parchment Map + Seamless Abyssal Endless Dark Extension + Briefing Bar */}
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
              className={`hidden sm:inline-flex px-2 py-1 rounded font-mono-tabular text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                !isEndlessSelected
                  ? 'bg-[#D4A048] text-[#0B101B]'
                  : 'text-[#C8BCA6] hover:text-[#F7F1E5] hover:bg-white/10'
              }`}
            >
              Acts 1–4
            </button>

            {visibleDarkStrataGroups.map(({ meta, visual, stages }) => {
              const isActiveStratum =
                isEndlessSelected && selectedStage.darkStratum === meta.stratum;
              const lastAvailableDepth =
                stages[stages.length - 1]?.endlessDepth ?? meta.depthStart;
              const depthChipLabel =
                lastAvailableDepth === meta.depthStart
                  ? `D${meta.depthStart}`
                  : `D${meta.depthStart}–${lastAvailableDepth}`;
              return (
                <button
                  key={`jump-stratum-${meta.stratum}`}
                  type="button"
                  onClick={() =>
                    scrollToElement(darkStratumRefs.current[meta.stratum])
                  }
                  className={`hidden sm:inline-flex px-2 py-1 rounded font-mono-tabular text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActiveStratum
                      ? visual.medallionActiveClass
                      : 'text-[#C8BCA6] hover:text-[#F7F1E5] hover:bg-white/10'
                  }`}
                >
                  {depthChipLabel}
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

            {(darkUnlocked || selectedStage.id !== frontierStage.id) && (
              <button
                type="button"
                onClick={() => {
                  if (!frontierStage.isEndlessDark) {
                    onSelectAct(frontierStage.actNumber);
                  }
                  onSelectStage(frontierStage.id);
                  window.requestAnimationFrame(() => {
                    scrollNodeIntoCenter(frontierStage.id);
                  });
                }}
                className="ml-0.5 px-2 py-1 rounded border border-[#D4A048]/55 bg-[#1B1710] hover:bg-[#272013] font-mono-tabular text-[10px] font-semibold text-[#F5B041] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Frontier {frontierStage.code}
              </button>
            )}

            {finalMawUnlocked && onOpenFinalMaw && (
              <button
                type="button"
                onClick={onOpenFinalMaw}
                className="ml-0.5 px-2 py-1 rounded border border-teal-400/70 bg-[#0B2028] hover:bg-[#11313D] font-mono-tabular text-[10px] font-semibold text-teal-200 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <AbyssalShardIcon className="w-3 h-3 shrink-0" />
                <span>Final Maw</span>
              </button>
            )}
          </div>
        </div>

        {/* MOBILE ACT & STAGE NAVIGATOR (< 640px — replaces cramped pin canvas for clean >= 44px touch targets) */}
        <DescentMobileStageGrid
          stratumActs={stratumActs}
          selectedAct={selectedAct}
          isEndlessSelected={isEndlessSelected}
          darkStrataTabs={visibleDarkStrataGroups.map(({ meta, visual, stages }) => {
            const lastAvailableDepth =
              stages[stages.length - 1]?.endlessDepth ?? meta.depthStart;
            const chipLabel =
              lastAvailableDepth === meta.depthStart
                ? `D${meta.depthStart}`
                : `D${meta.depthStart}–${lastAvailableDepth}`;
            return {
              stratum: meta.stratum,
              roman: meta.roman,
              chipLabel,
              firstStageId: stages[0]?.id ?? `dark-${meta.depthStart}`,
              medallionActiveClass: visual.medallionActiveClass,
              isActive: isEndlessSelected && selectedStage.darkStratum === meta.stratum,
            };
          })}
          stages={mobileStages}
          layout={activeLayout}
          highestUnlockedAct={highestUnlockedAct}
          clearedStageIds={clearedStageIds}
          selectedStageId={selectedStage.id}
          frontierStageId={frontierStage.id}
          bountyByStageId={bountyByStageId}
          onSelectAct={onSelectAct}
          onSelectStage={onSelectStage}
          onLaunchStage={onLaunchStage}
        />

        {/* VERTICALLY SCROLLABLE DESCENT VIEWPORT (Desktop/Tablet >= 640px: Acts 1–4 Chart -> Seamless Illustrated Endless Dark) */}
        <div
          ref={scrollViewportRef}
          className="hidden sm:block relative w-full sm:min-h-[260px] sm:max-h-[min(620px,calc(100dvh-216px))] overflow-y-auto overflow-x-hidden touch-pan-y overscroll-y-contain bg-[#070A16]"
        >
          {/* ================= TOP: ILLUSTRATED 4:3 CAMPAIGN CHART (ACTS 1–4) ================= */}
          <div
            ref={actsTopRef}
            className="relative w-full aspect-[4/3] bg-[#14110F] overflow-hidden"
          >
            <img
              src={DESCENT_MAP_IMAGE_URL}
              alt="Vertical descent cartography chart showing Twilight Airspace, Cinder Caverns, The Molten Core, and The Ashen Sanctum"
              referrerPolicy="no-referrer"
              loading="eager"
              className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
              draggable={false}
              onLoad={() => {
                scrollNodeIntoCenter(lastCenteredStageRef.current, true);
              }}
            />

            {/* Subtle dark parchment vignette for crisp marker legibility */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at 54% 48%, rgba(10, 12, 18, 0.14) 0%, rgba(10, 12, 18, 0.34) 74%, rgba(9, 10, 15, 0.56) 100%)',
              }}
            />

            {/* Seamless abyssal seam bridging Act 4 into The Endless Dark Stratum I */}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-14 z-10"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(7, 10, 22, 0) 0%, rgba(7, 10, 22, 0.94) 100%)',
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
                  <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#A5B4FC" />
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

              {/* Continuation Spine from Act 4 downwards into Endless Dark Stratum I */}
              <g>
                <path
                  d={`M ${toSvgX(STRATA_LAYOUTS[3].anchor.x)} ${toSvgY(STRATA_LAYOUTS[3].anchor.y) + 28} Q ${toSvgX(12.2)} 695 ${toSvgX(11.2)} 746`}
                  fill="none"
                  stroke="rgba(8, 10, 16, 0.8)"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />
                <path
                  d={`M ${toSvgX(STRATA_LAYOUTS[3].anchor.x)} ${toSvgY(STRATA_LAYOUTS[3].anchor.y) + 28} Q ${toSvgX(12.2)} 695 ${toSvgX(11.2)} 746`}
                  fill="none"
                  stroke={darkUnlocked ? '#A5B4FC' : 'rgba(148, 163, 184, 0.35)'}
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
                                  : 'Gilded Baron'}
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
                                  ? stageBounty.variant === 'double_boss'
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
                                <div className="space-y-1 text-[11px]">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <BountySealIcon
                                      variant={stageBounty.variant}
                                      className="w-3.5 h-3.5 shrink-0"
                                    />
                                    <span
                                      className="font-mono-tabular text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#1D0C17] border border-rose-400/55"
                                      style={{
                                        color: BOUNTY_VARIANT_LABELS[stageBounty.variant].accentHex,
                                      }}
                                    >
                                      BOUNTY
                                    </span>
                                    {stageBounty.variant === 'double_boss' && (
                                      <span className="font-mono-tabular text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-purple-950/80 border border-purple-400/55 text-purple-200">
                                        2× BOSS
                                      </span>
                                    )}
                                  </div>
                                  <div className="leading-snug">
                                    <span
                                      className="font-semibold"
                                      style={{
                                        color: BOUNTY_MUTATORS[stageBounty.mutatorId].accentHex,
                                      }}
                                    >
                                      {BOUNTY_MUTATORS[stageBounty.mutatorId].name}
                                    </span>
                                    <div className="text-[10px] text-[#CBD5E1]">
                                      {BOUNTY_MUTATORS[stageBounty.mutatorId].shortRule}
                                    </div>
                                  </div>
                                  <div className="text-[10px] text-rose-200/85">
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
                                      Source: {stageBounty.source}
                                      {stageBounty.companionBossKind
                                        ? ` · +${stageBounty.companionBossKind}`
                                        : ''}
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

                    // Tooltip placement: never obstruct the Start button below a selected stage
                    const tooltipPosClass =
                      layout.tierIndex === 0
                        ? isSelectedStage
                          ? stageIdx >= 2
                            ? 'right-full mr-2 top-0'
                            : 'left-full ml-2 top-0'
                          : `top-full mt-1.5 ${
                              stageIdx === 3
                                ? 'right-0'
                                : stageIdx === 0
                                  ? 'left-0'
                                  : 'left-1/2 -translate-x-1/2'
                            }`
                        : `bottom-full mb-1.5 ${
                            stageIdx === 3
                              ? 'right-0'
                              : stageIdx === 0
                                ? 'left-0'
                                : 'left-1/2 -translate-x-1/2'
                          }`;

                    return (
                      <div
                        key={stage.id}
                        style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                          isHovered ? 'z-50' : isSelectedStage ? 'z-30' : 'z-20'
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
                          className={`text-left rounded-lg border transition-all duration-150 cursor-pointer shadow-lg shadow-black/75 backdrop-blur-[2px] px-2 py-1 sm:px-2 sm:py-1.5 sm:w-[148px] md:w-[162px] ${
                            stageBounty
                              ? stageBounty.variant === 'double_boss'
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

                          <div
                            title={stage.name}
                            className="hidden sm:block mt-1 font-display text-[11px] md:text-[11.5px] font-bold text-[#F7F1E5] leading-tight whitespace-normal"
                          >
                            {stage.name}
                          </div>

                          <div className="hidden md:flex items-center justify-between gap-1 mt-0.5 text-[10px] leading-tight">
                            {stageBounty ? (
                              <span
                                className="truncate font-semibold"
                                style={{
                                  color: BOUNTY_MUTATORS[stageBounty.mutatorId].accentHex,
                                }}
                              >
                                {BOUNTY_MUTATORS[stageBounty.mutatorId].name}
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

                        {/* Inline Start Button directly below the selected stage */}
                        {isSelectedStage && (
                          <InlineStageStartButton
                            stage={stage}
                            unlocked={stageUnlocked}
                            bounty={stageBounty}
                            ctaButtonClass={layout.ctaButtonClass}
                            onLaunchStage={onLaunchStage}
                          />
                        )}

                        {isHovered && (
                          <div
                            className={`pointer-events-none hidden sm:block absolute w-[240px] rounded-lg bg-[#090D16]/97 border px-3 py-2 text-[11px] text-[#E7DEC9] shadow-xl shadow-black/90 leading-snug z-50 ${
                              stageBounty ? 'border-rose-500/75' : 'border-[#C69E5A]/60'
                            } ${tooltipPosClass}`}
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
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <BountySealIcon
                                    variant={stageBounty.variant}
                                    className="w-3.5 h-3.5 shrink-0"
                                  />
                                  <span
                                    className="font-mono-tabular text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#1D0C17] border border-rose-400/55"
                                    style={{
                                      color: BOUNTY_VARIANT_LABELS[stageBounty.variant].accentHex,
                                    }}
                                  >
                                    BOUNTY
                                  </span>
                                  {stageBounty.variant === 'double_boss' && (
                                    <span className="font-mono-tabular text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-purple-950/80 border border-purple-400/55 text-purple-200">
                                      2× BOSS
                                    </span>
                                  )}
                                </div>
                                <div className="leading-snug">
                                  <span
                                    className="font-semibold"
                                    style={{
                                      color: BOUNTY_MUTATORS[stageBounty.mutatorId].accentHex,
                                    }}
                                  >
                                    {BOUNTY_MUTATORS[stageBounty.mutatorId].name}
                                  </span>
                                  <div className="text-[10px] text-[#CBD5E1]">
                                    {BOUNTY_MUTATORS[stageBounty.mutatorId].shortRule}
                                  </div>
                                </div>
                                <div className="text-[10px] text-rose-200/85">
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
                                    Source: {stageBounty.source}
                                    {stageBounty.companionBossKind
                                      ? ` · +${stageBounty.companionBossKind}`
                                      : ''}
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

          {/* ================= SEAMLESS ILLUSTRATED ABYSSAL EXTENSION: THE ENDLESS DARK ================= */}
          {!darkUnlocked ? (
            /* Sealed Minimalist Obsidian Rift directly beneath Act 4 before 4-4 is cleared */
            <div className="relative bg-[#05060C] overflow-hidden">
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse at 50% 110%, rgba(148, 163, 214, 0.08) 0%, rgba(5, 6, 12, 0.92) 64%, #04050A 100%)',
                }}
              />
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#574147]/55 to-transparent" />

              <div className="relative z-10 px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full border border-[#475569]/70 bg-[#101423]/92 flex items-center justify-center text-[#94A3B8] shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-baseline gap-2">
                      <h3 className="font-display text-sm sm:text-base font-bold text-[#E7DEC9]">
                        The Endless Dark
                      </h3>
                      <span className="font-mono-tabular text-[10px] text-[#94A3B8]">
                        -4,500m to -12,000m · Sealed Rift
                      </span>
                    </div>
                    <p className="text-xs text-[#9AA5B8] mt-0.5">
                      Clear <strong className="text-rose-300">Stage 4-4 Throne of Purr-dition</strong> to breach the abyssal floor and chart Depths 1–50.
                    </p>
                  </div>
                </div>
                <span className="hidden sm:inline-flex items-center gap-1.5 font-mono-tabular text-[10px] uppercase tracking-wider text-[#9AA5B8]">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-300/70" />
                  <span>Unfolds Progressively</span>
                </span>
              </div>
            </div>
          ) : (
            /* Progressively Unfolding Illustrated Abyssal Cross-Section Strata (Strata I–V) */
            <div className="relative flex flex-col">
              {visibleDarkStrataGroups.map(({ meta, visual, stages, rows }, groupIdx) => {
                const hasRow2 = rows.length > 1;
                const isLastVisibleStratum = groupIdx === visibleDarkStrataGroups.length - 1;
                const hasStratumBelow = !isLastVisibleStratum;
                const svgHeight = hasRow2 ? 440 : 265;
                const row1BaseY = hasRow2 ? 25 : 41;
                const row2BaseY = 67;
                const anchorPt: Point = {
                  x: visual.anchorX,
                  y: hasRow2 ? 27 : 41,
                };
                const row2AnchorPt: Point = {
                  x: visual.anchorX,
                  y: row2BaseY,
                };

                const isSelectedStratum =
                  isEndlessSelected && selectedStage.darkStratum === meta.stratum;
                const isMedallionHovered = hoveredDarkStratum === meta.stratum;
                const clearedInStratum = stages.filter((s) =>
                  clearedStageIds.includes(s.id)
                ).length;

                const row1Points: Point[] = rows[0].map((_, idx) => ({
                  x: visual.rowX[idx],
                  y: row1BaseY + visual.row1YOffset[idx],
                }));
                const row2Points: Point[] = hasRow2
                  ? rows[1].map((_, idx) => ({
                      x: visual.rowX[idx],
                      y: row2BaseY + visual.row2YOffset[idx],
                    }))
                  : [];

                const nextGroupVisual = hasStratumBelow
                  ? visibleDarkStrataGroups[groupIdx + 1].visual
                  : null;

                return (
                  <div
                    key={`dark-stratum-${meta.stratum}`}
                    ref={(el) => {
                      darkStratumRefs.current[meta.stratum] = el;
                    }}
                    className={`relative w-full overflow-hidden ${
                      hasRow2 ? 'h-[405px] sm:h-[440px]' : 'h-[240px] sm:h-[265px]'
                    }`}
                    style={{ backgroundColor: visual.seamBgHex }}
                  >
                    {/* Minimalist Obsidian Void -> Progressive Eldritch Maw Outline (10-level tiers I–V) */}
                    <EldritchMawStratumBackdrop stratum={meta.stratum} hasRow2={hasRow2} />

                    {/* Gentle top feather only on Stratum I to bridge Act 4's stone floor cleanly into the dark */}
                    {meta.stratum === 1 && (
                      <div
                        className="pointer-events-none absolute inset-x-0 top-0 h-6 z-10"
                        style={{
                          background:
                            'linear-gradient(to bottom, rgba(12, 8, 10, 0.72) 0%, rgba(5, 6, 12, 0) 100%)',
                        }}
                      />
                    )}

                    {/* Subtle Cartographic Stratum Watermark Caption (top-right, quiet unboxed ink typography) */}
                    <div className="pointer-events-none absolute top-2.5 right-4 z-10 hidden sm:flex items-center gap-2 text-[10px] font-mono-tabular text-[#D8CFC0]/75">
                      <span className={`font-semibold ${visual.textAccentClass}`}>
                        {meta.name}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{meta.depthMetersLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>Lv {meta.minLevel}–{meta.maxLevel}</span>
                    </div>

                    {/* SVG CARTOGRAPHIC ROUTES (Vertical Descent Spine + Organic Winding Stage Trails) */}
                    <svg
                      viewBox={`0 0 1000 ${svgHeight}`}
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-0 w-full h-full z-10"
                      aria-hidden="true"
                    >
                      <defs>
                        <marker
                          id={visual.arrowId}
                          viewBox="0 0 10 10"
                          refX="6"
                          refY="5"
                          markerWidth="5.5"
                          markerHeight="5.5"
                          orient="auto"
                        >
                          <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill={visual.strokeHex} />
                        </marker>
                      </defs>

                      {/* Incoming vertical spine from top seam into this Stratum's Medallion */}
                      <g>
                        <path
                          d={`M ${toSvgX(visual.anchorX)} 0 L ${toSvgX(anchorPt.x)} ${toSvgY(anchorPt.y, svgHeight) - 24}`}
                          fill="none"
                          stroke="rgba(6, 8, 16, 0.78)"
                          strokeWidth="5"
                          strokeLinecap="round"
                        />
                        <path
                          d={`M ${toSvgX(visual.anchorX)} 0 L ${toSvgX(anchorPt.x)} ${toSvgY(anchorPt.y, svgHeight) - 24}`}
                          fill="none"
                          stroke={visual.strokeHex}
                          strokeWidth="2.4"
                          strokeDasharray="6 6"
                          strokeLinecap="round"
                        />
                      </g>

                      {/* Row 1 Route: Stratum Medallion -> Stages 1..5 */}
                      {[anchorPt, ...row1Points].slice(0, -1).map((fromPt, segIdx) => {
                        const toPt = row1Points[segIdx];
                        const targetStage = rows[0][segIdx];
                        const segUnlocked = isStageUnlocked(
                          targetStage,
                          highestUnlockedAct,
                          clearedStageIds
                        );
                        const curveY = segIdx % 2 === 0 ? -12 : 12;
                        const pathD = buildCurvedSegment(fromPt, toPt, curveY, svgHeight);
                        return (
                          <g key={`d-r1-${meta.stratum}-${segIdx}`}>
                            <path
                              d={pathD}
                              fill="none"
                              stroke="rgba(6, 8, 16, 0.8)"
                              strokeWidth="5"
                              strokeLinecap="round"
                            />
                            <path
                              d={pathD}
                              fill="none"
                              stroke={
                                segUnlocked
                                  ? visual.strokeHex
                                  : 'rgba(148, 163, 184, 0.36)'
                              }
                              strokeWidth={segUnlocked ? '2.4' : '1.7'}
                              strokeDasharray={segUnlocked ? '7 5' : '4 6'}
                              strokeLinecap="round"
                            />
                          </g>
                        );
                      })}

                      {/* Row 2 Branch & Route (when Stages 6–10 of this Stratum have unfolded) */}
                      {hasRow2 && (
                        <g>
                          {/* Vertical descent branch down the left spine from Medallion to Row 2 */}
                          <path
                            d={`M ${toSvgX(anchorPt.x)} ${toSvgY(anchorPt.y, svgHeight) + 28} Q ${toSvgX(anchorPt.x - 1.2)} ${toSvgY((anchorPt.y + row2AnchorPt.y) / 2, svgHeight)} ${toSvgX(row2AnchorPt.x)} ${toSvgY(row2AnchorPt.y, svgHeight)}`}
                            fill="none"
                            stroke="rgba(6, 8, 16, 0.78)"
                            strokeWidth="5"
                            strokeLinecap="round"
                          />
                          <path
                            d={`M ${toSvgX(anchorPt.x)} ${toSvgY(anchorPt.y, svgHeight) + 28} Q ${toSvgX(anchorPt.x - 1.2)} ${toSvgY((anchorPt.y + row2AnchorPt.y) / 2, svgHeight)} ${toSvgX(row2AnchorPt.x)} ${toSvgY(row2AnchorPt.y, svgHeight)}`}
                            fill="none"
                            stroke={visual.strokeHex}
                            strokeWidth="2.4"
                            strokeDasharray="6 6"
                            strokeLinecap="round"
                          />

                          {/* Row 2 horizontal winding trail: Spine elbow -> Stages 6..10 (Nyx Boss) */}
                          {[row2AnchorPt, ...row2Points].slice(0, -1).map((fromPt, segIdx) => {
                            const toPt = row2Points[segIdx];
                            const targetStage = rows[1][segIdx];
                            const segUnlocked = isStageUnlocked(
                              targetStage,
                              highestUnlockedAct,
                              clearedStageIds
                            );
                            const curveY = segIdx % 2 === 0 ? 12 : -12;
                            const pathD = buildCurvedSegment(fromPt, toPt, curveY, svgHeight);
                            return (
                              <g key={`d-r2-${meta.stratum}-${segIdx}`}>
                                <path
                                  d={pathD}
                                  fill="none"
                                  stroke="rgba(6, 8, 16, 0.8)"
                                  strokeWidth="5"
                                  strokeLinecap="round"
                                />
                                <path
                                  d={pathD}
                                  fill="none"
                                  stroke={
                                    segUnlocked
                                      ? visual.strokeHex
                                      : 'rgba(148, 163, 184, 0.36)'
                                  }
                                  strokeWidth={segUnlocked ? '2.4' : '1.7'}
                                  strokeDasharray={segUnlocked ? '7 5' : '4 6'}
                                  strokeLinecap="round"
                                />
                              </g>
                            );
                          })}
                        </g>
                      )}

                      {/* Outgoing descent spine continuing into the next unfolded Stratum below */}
                      {hasStratumBelow && nextGroupVisual && (
                        <g>
                          <path
                            d={`M ${toSvgX(visual.anchorX)} ${toSvgY(row2AnchorPt.y, svgHeight) + 8} Q ${toSvgX((visual.anchorX + nextGroupVisual.anchorX) / 2)} ${svgHeight - 36} ${toSvgX(nextGroupVisual.anchorX)} ${svgHeight - 4}`}
                            fill="none"
                            stroke="rgba(6, 8, 16, 0.8)"
                            strokeWidth="5"
                            strokeLinecap="round"
                          />
                          <path
                            d={`M ${toSvgX(visual.anchorX)} ${toSvgY(row2AnchorPt.y, svgHeight) + 8} Q ${toSvgX((visual.anchorX + nextGroupVisual.anchorX) / 2)} ${svgHeight - 36} ${toSvgX(nextGroupVisual.anchorX)} ${svgHeight - 4}`}
                            fill="none"
                            stroke={nextGroupVisual.strokeHex}
                            strokeWidth="2.4"
                            strokeDasharray="6 6"
                            strokeLinecap="round"
                            markerEnd={`url(#${visual.arrowId})`}
                          />
                        </g>
                      )}
                    </svg>

                    {/* LEFT STRATUM LANDMARK MEDALLION (mirrors Acts 1–4 medallions) */}
                    <div
                      style={{ left: `${anchorPt.x}%`, top: `${anchorPt.y}%` }}
                      onMouseEnter={() => setHoveredDarkStratum(meta.stratum)}
                      onMouseLeave={() =>
                        setHoveredDarkStratum((cur) =>
                          cur === meta.stratum ? null : cur
                        )
                      }
                      className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                        isMedallionHovered ? 'z-50' : 'z-20'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectStage(stages[0].id)}
                        onFocus={() => setHoveredDarkStratum(meta.stratum)}
                        onBlur={() =>
                          setHoveredDarkStratum((cur) =>
                            cur === meta.stratum ? null : cur
                          )
                        }
                        className="group flex flex-col items-center focus:outline-none cursor-pointer"
                      >
                        <div
                          className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full border-2 flex items-center justify-center font-display text-xs sm:text-sm font-bold shadow-lg shadow-black/80 transition-transform duration-150 ${
                            isSelectedStratum
                              ? `${visual.medallionActiveClass} scale-105 ring-2 ${visual.ringClass}`
                              : 'bg-[#121423]/94 border-[#B89252]/75 text-[#F4EFE6] group-hover:scale-105 group-hover:border-[#F5D28A]'
                          }`}
                        >
                          <span>{meta.roman}</span>
                        </div>

                        <div
                          className={`mt-1 px-2 py-0.5 rounded-md border text-center shadow-md shadow-black/80 transition-colors whitespace-nowrap ${
                            isSelectedStratum
                              ? `${visual.activeBgClass} ${visual.activeBorderClass} text-[#F7F1E5]`
                              : 'bg-[#0C101B]/92 border-[#B89252]/40 text-[#E7DEC9] group-hover:border-[#E5C17B]'
                          }`}
                        >
                          <div className="text-[10px] sm:text-[11px] font-bold leading-tight flex items-center justify-center gap-1">
                            <span>Abyss {meta.roman}</span>
                          </div>
                          <div className="hidden sm:block text-[9px] font-mono-tabular leading-tight opacity-85">
                            Lv {meta.minLevel}–{meta.maxLevel} · {clearedInStratum}/{stages.length}
                          </div>
                        </div>
                      </button>

                      {/* Stratum Hover Lore / Mechanics Popover */}
                      {isMedallionHovered && (
                        <div className="pointer-events-none hidden sm:block absolute left-full ml-3 top-0 w-[280px] rounded-lg bg-[#090C18]/97 border border-[#C69E5A]/60 p-3 text-xs shadow-2xl shadow-black/90 z-50">
                          <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-[#222C40]">
                            <span className={`font-display text-sm font-bold ${visual.textAccentClass}`}>
                              Stratum {meta.roman}: {meta.name}
                            </span>
                            <span className="font-mono-tabular text-[10px] text-[#9AA5B8] shrink-0">
                              {meta.depthMetersLabel}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11px] text-[#CBD5E1] leading-snug">
                            {meta.subtitle}
                          </p>
                          <div className="mt-2 pt-1.5 border-t border-[#1D2536] space-y-1 text-[10.5px]">
                            <div className="text-[#E7D4AF]">
                              <span className="text-[#9AA5B8]">Apex Boss: </span>
                              <span className="font-semibold text-[#F5B041]">
                                {meta.nyxTitle}
                              </span>
                            </div>
                            <div className="font-mono-tabular text-[#9AA5B8]">
                              Depths D-{meta.depthStart} to D-{meta.depthEnd} · Area Lv {meta.minLevel}–{meta.maxLevel}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* ORGANIC WAYPOINT NODES FOR ROW 1 AND (IF UNFOLDED) ROW 2 */}
                    {rows.map((rowStages, rowIdx) => {
                      const rowPts = rowIdx === 0 ? row1Points : row2Points;
                      return rowStages.map((stage, colIdx) => {
                        const pt = rowPts[colIdx];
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

                        // Tooltip placement: side on Row 0 (avoids top clip & Start button below), above on Row 1
                        const tooltipPosClass =
                          rowIdx === 0
                            ? colIdx >= 3
                              ? 'right-full mr-2 top-0'
                              : 'left-full ml-2 top-0'
                            : `bottom-full mb-1.5 ${
                                colIdx === 4
                                  ? 'right-0'
                                  : colIdx === 0
                                    ? 'left-0'
                                    : 'left-1/2 -translate-x-1/2'
                              }`;

                        return (
                          <div
                            key={stage.id}
                            style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
                            className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                              isHovered ? 'z-50' : isSelectedStage ? 'z-30' : 'z-20'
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
                              className={`relative text-left rounded-lg border px-1.5 py-1 sm:px-2.5 sm:py-1.5 min-w-[54px] sm:w-[106px] md:w-[122px] lg:w-[134px] transition-all duration-150 cursor-pointer shadow-lg shadow-black/80 backdrop-blur-[2px] ${
                                stageBounty
                                  ? stageBounty.variant === 'double_boss'
                                    ? `bg-[#211030]/96 border-purple-400 ${
                                        isSelectedStage
                                          ? 'ring-2 ring-purple-300/75 scale-[1.03]'
                                          : 'ring-1 ring-purple-400/50 hover:border-purple-300'
                                      }`
                                    : `bg-[#240F1B]/96 border-rose-500 ${
                                        isSelectedStage
                                          ? 'ring-2 ring-rose-400/75 scale-[1.03]'
                                          : 'ring-1 ring-rose-500/50 hover:border-rose-400'
                                      }`
                                  : stage.isBossStage
                                    ? isSelectedStage
                                      ? 'bg-[#21142E]/96 border-[#F5B041] ring-2 ring-[#F5B041]/70 scale-[1.03]'
                                      : isFrontier && !stageCleared
                                        ? 'bg-[#21162B]/96 border-[#F5B041] ring-2 ring-[#F5B041]/60'
                                        : stageUnlocked
                                          ? 'bg-[#181024]/94 border-[#D4A048]/75 hover:border-[#F5B041]'
                                          : 'bg-[#0E0D19]/88 border-[#342E4C] opacity-70 hover:opacity-90'
                                    : isSelectedStage
                                      ? `${visual.activeBgClass} ${visual.activeBorderClass} ring-2 ${visual.ringClass} scale-[1.03]`
                                      : isFrontier && !stageCleared
                                        ? 'bg-[#1C1710]/96 border-[#F5B041] ring-2 ring-[#F5B041]/60 hover:border-[#FCD34D]'
                                        : stageUnlocked
                                          ? 'bg-[#0C101E]/92 border-[#B89252]/45 hover:border-[#F0CE86] hover:bg-[#14192C]/96'
                                          : 'bg-[#090C16]/84 border-[#232A3E] opacity-65 hover:opacity-90'
                              }`}
                            >
                              {isFrontier && !stageCleared && !stageBounty && (
                                <span className="pointer-events-none absolute -top-2.5 right-1 px-1 py-[1px] rounded bg-[#F5B041] text-[#090B14] font-mono-tabular text-[8px] font-extrabold uppercase tracking-wider shadow">
                                  NEXT
                                </span>
                              )}
                              {/* Top micro-row: Depth Code + Status + Bounty or Drop Bias */}
                              <div className="flex items-center justify-between gap-1">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span
                                    className={`font-mono-tabular text-[10px] sm:text-[11px] font-bold leading-none ${
                                      stageBounty
                                        ? 'text-[#FFFBEB]'
                                        : stage.isBossStage || (isFrontier && !stageCleared)
                                          ? 'text-[#F5B041]'
                                          : isSelectedStage
                                            ? visual.textAccentClass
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
                                        className={`w-2.5 h-2.5 fill-current shrink-0 ${
                                          isFrontier ? 'text-[#F5B041]' : visual.textAccentClass
                                        }`}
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
                                    className="hidden sm:inline-block font-mono-tabular text-[8.5px] font-bold uppercase leading-none px-1 py-0.5 rounded bg-[#0A0810]/85 border border-white/15"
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
                                    className={`hidden sm:inline-flex items-center gap-0.5 font-mono-tabular text-[9.5px] font-bold leading-none px-1 py-0.5 rounded bg-[#070912]/80 border border-white/10 ${ITEM_ICON_META[stage.dropBias].colorClass}`}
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
                              <div className="hidden sm:block mt-1 font-display text-[10.5px] md:text-[11px] font-bold text-[#F7F1E5] leading-tight truncate">
                                {stage.isBossStage && stage.bossEvolutionTier
                                  ? `Nyx · Form ${ROMAN_FORMS[stage.bossEvolutionTier]}`
                                  : stage.isBossStage && stage.isTier2Boss
                                    ? stage.finaleName.replace(/^Void-Touched\s+/, 'Void ')
                                    : stage.name}
                              </div>

                              {/* Bottom micro-row: Bounty or Drop Bias / T2 Marker + Area Lv */}
                              <div className="hidden md:flex mt-0.5 items-center justify-between gap-1 text-[9.5px] leading-tight">
                                {stageBounty ? (
                                  <span
                                    className="truncate font-semibold"
                                    style={{
                                      color:
                                        BOUNTY_MUTATORS[stageBounty.mutatorId].accentHex,
                                    }}
                                  >
                                    {BOUNTY_MUTATORS[stageBounty.mutatorId].name}
                                  </span>
                                ) : (
                                  <>
                                    <span
                                      className={`truncate font-medium ${
                                        stage.isBossStage
                                          ? stage.isTier2Boss
                                            ? 'text-purple-300'
                                            : 'text-[#F5B041]'
                                          : ITEM_ICON_META[stage.dropBias].colorClass
                                      }`}
                                    >
                                      {stage.isBossStage
                                        ? stage.isTier2Boss
                                          ? 'T2 Void Boss'
                                          : 'Void Boss'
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

                            {/* Inline Start Button directly below the selected stage */}
                            {isSelectedStage && (
                              <InlineStageStartButton
                                stage={stage}
                                unlocked={stageUnlocked}
                                bounty={stageBounty}
                                ctaButtonClass={
                                  stage.isBossStage
                                    ? 'bg-[#D4A048] hover:bg-[#E2B25C] text-[#090B14]'
                                    : visual.ctaButtonClass
                                }
                                onLaunchStage={onLaunchStage}
                              />
                            )}

                            {/* Crisp Hover Tooltip */}
                            {isHovered && (
                              <div
                                className={`pointer-events-none hidden sm:block absolute w-[240px] rounded-lg bg-[#090C18]/98 border px-3 py-2 text-[11px] text-[#E7DEC9] shadow-xl shadow-black/90 leading-snug z-50 ${
                                  stageBounty
                                    ? 'border-rose-500/75'
                                    : 'border-[#C69E5A]/60'
                                } ${tooltipPosClass}`}
                              >
                                <div className="flex items-center justify-between gap-2 font-semibold text-[#F7F1E5] mb-1">
                                  <span>
                                    {stage.code} · {stage.name}
                                  </span>
                                  {!stageBounty && (
                                    <span className={`font-mono-tabular text-[10px] shrink-0 ${visual.textAccentClass}`}>
                                      Lv {stage.areaLevel}
                                    </span>
                                  )}
                                </div>
                                {stageBounty ? (
                                  <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <BountySealIcon
                                        variant={stageBounty.variant}
                                        className="w-3.5 h-3.5 shrink-0"
                                      />
                                      <span
                                        className="font-mono-tabular text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#1D0C17] border border-rose-400/55"
                                        style={{
                                          color:
                                            BOUNTY_VARIANT_LABELS[stageBounty.variant]
                                              .accentHex,
                                        }}
                                      >
                                        BOUNTY
                                      </span>
                                      {stageBounty.variant === 'double_boss' && (
                                        <span className="font-mono-tabular text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-purple-950/80 border border-purple-400/55 text-purple-200">
                                          2× BOSS
                                        </span>
                                      )}
                                    </div>
                                    <div className="leading-snug">
                                      <span
                                        className="font-semibold"
                                        style={{
                                          color:
                                            BOUNTY_MUTATORS[stageBounty.mutatorId]
                                              .accentHex,
                                        }}
                                      >
                                        {BOUNTY_MUTATORS[stageBounty.mutatorId].name}
                                      </span>
                                      <div className="text-[10px] text-[#CBD5E1]">
                                        {BOUNTY_MUTATORS[stageBounty.mutatorId].shortRule}
                                      </div>
                                    </div>
                                    <div className="text-[10px] text-rose-200/85">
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
                                        Source: {stageBounty.source}
                                        {stageBounty.companionBossKind
                                          ? ` · +${stageBounty.companionBossKind}`
                                          : ''}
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
                      });
                    })}
                  </div>
                );
              })}

              {/* Uncharted Abyssal Mist Frontier Edge (when more Endless Dark depths remain to be charted) */}
              {highestDarkStage < ENDLESS_DARK_MAX_STAGE && (
                <div className="relative bg-[#050712] border-t border-[#252D45]/60 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular text-[#8E9BB2]">
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-300/75 shrink-0" />
                    <span>
                      Uncharted Abyss below · Clear Depth D-{highestDarkStage} to chart Depth D-{highestDarkStage + 1}
                    </span>
                  </span>
                  <span className="text-[#C8BCA6] whitespace-nowrap">
                    {highestDarkStage} / {ENDLESS_DARK_MAX_STAGE} Charted
                  </span>
                </div>
              )}

              {/* THE FINAL MAW TRENCH PORTAL (Unlocked after clearing D-50, or Locked preview below Endless Dark) */}
              <div
                className={`relative border-t px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 ${
                  finalMawUnlocked
                    ? 'bg-gradient-to-b from-[#07131C] to-[#050A12] border-teal-400/50'
                    : 'bg-[#04060E] border-[#1F273B]/70'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                      finalMawUnlocked
                        ? 'bg-[#0D242E] border-teal-400/65 shadow-[0_0_16px_rgba(45,212,191,0.28)]'
                        : 'bg-[#0C101B] border-[#283247]'
                    }`}
                  >
                    {finalMawUnlocked ? (
                      <AbyssalShardIcon className="w-5 h-5" />
                    ) : (
                      <Lock className="w-4 h-4 text-[#64748B]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-display text-sm sm:text-base font-bold ${
                          finalMawUnlocked ? 'text-[#FAF2E2]' : 'text-[#8B98AE]'
                        }`}
                      >
                        The Final Maw · Abyssal Trench
                      </span>
                      <span className="font-mono-tabular text-[10.5px] text-teal-300">
                        Area Lv 91+
                      </span>
                    </div>
                    <p className="text-xs text-[#9AA5B8] mt-0.5 leading-snug">
                      {finalMawUnlocked
                        ? `Endless Abyssal Shard descent & Leviathan-Cat Charybdis chase bosses · Best ${
                            mawProgress && mawProgress.bestClearedDepth > 0
                              ? `M-${mawProgress.bestClearedDepth}`
                              : 'Uncharted'
                          } · ${(mawProgress?.abyssalShards ?? 0).toLocaleString()} Shards`
                        : 'Clear Endless Dark Depth D-50 (Arch-Baroness Nyx · Form V) to breach the Abyssal Trench.'}
                    </p>
                  </div>
                </div>
                {finalMawUnlocked && onOpenFinalMaw && (
                  <button
                    type="button"
                    onClick={onOpenFinalMaw}
                    className="wh-btn-brass min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <AbyssalShardIcon className="w-3.5 h-3.5" />
                    <span>Enter Final Maw</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Modest bottom scroll clearance only when Endless Dark nodes are unlocked */}
          {darkUnlocked && (
            <div aria-hidden="true" className="h-12 sm:h-14 bg-[#050712]" />
          )}
        </div>

        {/* PINNED SELECTED-STAGE BRIEFING & LOADOUT BAR */}
        <DescentLaunchBar
          layout={activeLayout}
          selectedStage={selectedStage}
          selectedUnlocked={selectedUnlocked}
          selectedCleared={selectedCleared}
          activeBounty={selectedBounty}
          maxBountyAttempts={1 + (mawProgress?.upgrades.bounty_second_wind ?? 0)}
          equippedWeapon={equippedWeapon}
          castPlan={castPlan}
          defenseProfile={defenseProfile}
          devHoverInfo={devHoverInfo}
          showExtraDetails={showExtraDetails}
          onLaunchStage={onLaunchStage}
        />
      </div>
    </div>
  );
}
